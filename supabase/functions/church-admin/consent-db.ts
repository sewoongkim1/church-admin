// 헌금내역조회동의서(2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6) — 명단·현황 액션 여섯.
//   📋 앱에서 현황을 볼 분(2026-12-12 · 설계서 §11) — ocViewerAdd · ocViewerRemove(election) · ocList 의 viewers. 표 offering_consent_viewers(성경암송 supabase/offering_consent_viewers.sql).
//      볼 분은 성경암송 앱에서 명단의 이름 · 교구-목장 · 동의일 · 동의한 곳만 본다(전화번호 · 교적 대조는 이 화면에만). 열쇠는 명단과 같은 트리거(oc_key).
//   규칙(붙여넣기 나누기·기간 검사)은 consent-rules.ts(순수). index.ts 의 switch 가 makeConsent(...) 의 함수를 부른다.
// ⚠️ 표·SQL 함수는 성경암송 supabase/offering_consent.sql 의 것 — 여기서 칸·제약·RLS 를 바꾸지 않는다(서비스 키로 읽고 쓴다).
//    명단에 넣을 때 name·gu·mok 만 준다 — key 는 DB 트리거(oc_roster_set_key)가 oc_key 로 채운다(여기서 줄이지 않는다 · 같은 key 는 23505 → 건너뜀).
// ⚠️ 응답에 user_id·교적 번호를 싣지 않는다 — 교적 대조는 SQL oc_roster_list() 가 'same'/'diff'/'none' 글자만 준다.
// ⚠️ 기록(audit) detail 에 이름·번호를 싣지 않는다(줄 id·수만).
// ⚠️ npm import 를 두지 않는다 — db(supabase 클라이언트)를 받아 쓴다(Node 시험이 이 파일을 import 할 수 있게).
// ⚠️ 문(authz.ts): 다섯은 election · ocWipe 만 super. 여기서도 ocWipe 는 한 번 더 확인 글(「지움」)을 본다.
// ⚠️ oc_roster_list() 는 deps.allRows(index.ts — 1000줄씩 .range 로 끝까지 · id 차례)로 받는다. PostgREST 는 max_rows(1000)를 넘는 줄을
//    오류 없이 잘라 버린다(.limit 을 크게 줘도 못 막는다) — 명단이 1000명을 넘으면 셈·엑셀에서 사람이 조용히 빠진다.
// ⚠️ ocPaper 는 앱으로 낸 기록을 덮어쓰지 않는다 — 넣기는 ON CONFLICT DO NOTHING(ignoreDuplicates) 뒤 다시 읽어 앱이면 app-done · 풀기는 via='paper' 줄만 지운다.
import { OC_MAX_ADD, parsePaste, periodOk, viewerCells } from "./consent-rules.ts";

type Db = any;
type Audit = (ctx: any, action: string, target: string, detail?: Record<string, unknown>) => Promise<void>;
type Fail = { ok: false; error: string };

const CFG_KEY = "offeringConsent";
const BAD_ID: Fail = { ok: false, error: "bad-id" };
const APP_DONE: Fail = { ok: false, error: "app-done" };
const WIPE_WORD = "지움";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const idOf = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};

// deps — allRows: 1,000줄 쪽 넘기기(index.ts · nf-db.ts 와 같은 꼴)
export function makeConsent(db: Db, audit: Audit, deps: { allRows: (build: () => any) => Promise<any[]> }) {
  // 저장된 기간 — 꼴이 이상하면 null(「모름」과 같이 취급 · 화면은 기간 없음으로 그린다)
  async function readPeriodRaw(): Promise<any | null> {
    const { data, error } = await db.from("app_config").select("value").eq("key", CFG_KEY).maybeSingle();
    if (error) throw error;
    return data ? data.value : null;
  }
  const periodOf = (v: any): { open: string; close: string } | null =>
    v && typeof v === "object" && typeof v.open === "string" && typeof v.close === "string" && DATE_RE.test(v.open) && DATE_RE.test(v.close) && periodOk(v.open, v.close)
      ? { open: v.open, close: v.close } : null;

  // ---------- 읽기 ----------
  async function ocList(_ctx: any, _b: any) {
    // 명단이 1000줄을 넘어도 모두 — max_rows 에서 조용히 잘리지 않게 쪽 넘기기(쪽 사이 차례가 흔들리지 않게 id 순)
    const data = await deps.allRows(() => db.rpc("oc_roster_list").order("id", { ascending: true }));
    const rows = data.map((r: any) => ({
      id: r.id, name: r.name, gu: r.gu, mok: r.mok,
      state: r.via === "app" ? "app" : r.via === "paper" ? "paper" : "none",
      at: r.submitted_at ?? "",
      phone: r.via === "app" ? (r.phone ?? "") : "",
      phoneCheck: r.via === "app" && ["same", "diff", "none"].includes(r.phone_check) ? r.phone_check : "",
      hasApp: !!r.has_app,
      appAccounts: Number(r.app_accounts ?? (r.has_app ? 1 : 0)) || 0,
    }));
    const counts = { all: rows.length, app: 0, paper: 0, none: 0 };
    for (const r of rows) counts[r.state as "app" | "paper" | "none"]++;
    return { ok: true, period: periodOf(await readPeriodRaw()), rows, counts, viewers: await readViewers() };
  }

  // 📋 볼 분 — 몇 분뿐이라 쪽 넘기기 없이. 볼 분 함수를 못 부르면(SQL 을 아직 안 넣음 등) null — 화면은 「불러오지 못했어요」 · 현황은 그대로
  async function readViewers(): Promise<{ id: number; name: string; gu: string; mok: string; appAccounts: number }[] | null> {
    const { data, error } = await db.rpc("oc_viewer_list");
    if (error) return null;
    return (data ?? []).map((v: any) => ({ id: v.id, name: v.name, gu: v.gu, mok: v.mok, appAccounts: Number(v.app_accounts ?? 0) || 0 }));
  }

  // ---------- 📋 앱에서 현황을 볼 분 더하기 · 빼기 — 기록(audit)에 이름을 싣지 않는다 ----------
  async function ocViewerAdd(ctx: any, b: any) {
    const v = viewerCells(b);
    if (!v) return { ok: false, error: "bad-viewer" };
    const { error } = await db.from("offering_consent_viewers").insert(v);   // key 는 DB 트리거(oc_key) — 같은 분은 23505
    if (error) { if (error.code === "23505") return { ok: false, error: "viewer-listed" }; throw error; }
    await audit(ctx, "oc.viewerAdd", "", {});
    return { ok: true };
  }
  async function ocViewerRemove(ctx: any, b: any) {
    const id = idOf(b?.id);
    if (!id) return BAD_ID;
    const { error } = await db.from("offering_consent_viewers").delete().eq("id", id);
    if (error) throw error;
    await audit(ctx, "oc.viewerRemove", String(id), {});
    return { ok: true };
  }

  // ---------- 명단에 더하기 ----------
  async function ocAdd(ctx: any, b: any) {
    const { rows, bad } = parsePaste(String(b?.text ?? ""));
    if (rows.length > OC_MAX_ADD) return { ok: false, error: "too-many" };
    if (!rows.length) { if (bad.length) await audit(ctx, "oc.add", "", { added: 0, skipped: 0, bad: bad.length }); return { ok: true, added: 0, skipped: 0, skippedRows: [], bad }; }
    // 먼저 이미 명단에 있는 줄을 가린다 — 맞대기는 SQL oc_key 한 곳(여기서 이름·소속을 줄이지 않는다)
    const { data: found, error: e0 } = await db.rpc("oc_roster_find_many", { p_rows: rows.map((r) => ({ name: r.name, gu: r.gu, mok: r.mok })) });
    if (e0) throw e0;
    const idAt = new Map<number, number | null>((found ?? []).map((f: any) => [f.i, f.id ?? null]));
    const skippedRows: { name: string; gu: string; mok: string; why: "listed" | "repeat" }[] = [];
    const todo: { name: string; gu: string; mok: string }[] = [];
    rows.forEach((r, i) => {
      if (idAt.get(i) != null) skippedRows.push({ name: r.name, gu: r.gu, mok: r.mok, why: "listed" });
      else todo.push(r);
    });
    let added = 0;
    // 같은 열쇠(oc_key)는 unique 위반(23505) → 건너뜀(붙여 넣은 글 안의 겹침 · 그사이 다른 분이 올림). 20줄씩 나란히 넣는다.
    for (let i = 0; i < todo.length; i += 20) {
      const part = todo.slice(i, i + 20);
      const res = await Promise.all(part.map((r) => db.from("offering_consent_roster").insert({ name: r.name, gu: r.gu, mok: r.mok })));
      res.forEach((x, k) => {
        if (!x.error) added++;
        else if (x.error.code === "23505") skippedRows.push({ name: part[k].name, gu: part[k].gu, mok: part[k].mok, why: "repeat" });
        else throw x.error;
      });
    }
    const skipped = skippedRows.length;
    await audit(ctx, "oc.add", "", { added, skipped, bad: bad.length });
    return { ok: true, added, skipped, skippedRows, bad };
  }

  // ---------- 한 줄 빼기 — 동의 기록은 cascade 로 함께 ----------
  async function ocRemove(ctx: any, b: any) {
    const id = idOf(b?.id);
    if (!id) return BAD_ID;
    const { error } = await db.from("offering_consent_roster").delete().eq("id", id);
    if (error) throw error;
    await audit(ctx, "oc.remove", String(id), {});
    return { ok: true };
  }

  // ---------- 동의 취소 — 앱으로 낸 동의 기록만 지운다(명단 줄은 그대로 → 그분 앱에 다시 빈 동의서 · 번호를 고칠 때도) · 친구 2026-12-11 ----------
  //   종이 표시는 여기서 안 지운다(「종이 풀기」) · 기록이 없으면 no-record
  async function ocRevoke(ctx: any, b: any) {
    const id = idOf(b?.id);
    if (!id) return BAD_ID;
    const { data: rec, error: e1 } = await db.from("offering_consent_records").select("via").eq("roster_id", id);
    if (e1) throw e1;
    if (!rec || !rec.length) return { ok: false, error: "no-record" };
    if (!rec.some((r: any) => r.via === "app")) return { ok: false, error: "paper-done" };
    const { error } = await db.from("offering_consent_records").delete().eq("roster_id", id).eq("via", "app");
    if (error) throw error;
    await audit(ctx, "oc.revoke", String(id), {});
    return { ok: true };
  }

  // ---------- 종이로 받음 표시 · 풀기 — 앱으로 낸 줄에는 안 된다 ----------
  async function ocPaper(ctx: any, b: any) {
    const id = idOf(b?.id);
    if (!id) return BAD_ID;
    const on = b?.on === true;
    const { data: ro, error: e1 } = await db.from("offering_consent_roster").select("id").eq("id", id);
    if (e1) throw e1;
    if (!ro || !ro.length) return { ok: false, error: "not-found" };
    const { data: rec, error: e2 } = await db.from("offering_consent_records").select("via").eq("roster_id", id);
    if (e2) throw e2;
    if (rec && rec.some((r: any) => r.via === "app")) return APP_DONE;
    if (on) {
      const { error } = await db.from("offering_consent_records").upsert(
        { roster_id: id, via: "paper", phone: "", form_ver: "paper", by_key: String(ctx?.member?.name ?? "").slice(0, 30), submitted_at: new Date().toISOString() },
        { onConflict: "roster_id", ignoreDuplicates: true });   // ON CONFLICT DO NOTHING — 위에서 읽은 뒤 그 사이 앱으로 낸 기록이 생겨도 덮어쓰지 않는다(이미 종이면 처음 표시 그대로)
      if (error) throw error;
      const { data: now, error: e3 } = await db.from("offering_consent_records").select("via").eq("roster_id", id);
      if (e3) throw e3;
      if (now && now.some((r: any) => r.via === "app")) return APP_DONE;   // 그 사이 앱으로 냈다 — 바꾼 것이 없으니 기록도 안 남긴다
    } else {
      // 종이 표시만 지운다(via='paper') — 앱 기록은 이 줄로 지워지지 않는다
      const { error } = await db.from("offering_consent_records").delete().eq("roster_id", id).eq("via", "paper");
      if (error) throw error;
    }
    await audit(ctx, "oc.paper", String(id), { on });
    return { ok: true };
  }

  // ---------- 종이 일괄 등록 — 붙여 넣은 분들을 한 번에 「종이」로 · 앱으로 낸 기록은 덮어쓰지 않는다 ----------
  async function ocPaperBulk(ctx: any, b: any) {
    const { rows, bad } = parsePaste(String(b?.text ?? ""));
    if (rows.length > OC_MAX_ADD) return { ok: false, error: "too-many" };
    if (!rows.length) return { ok: true, marked: 0, already: 0, appDone: 0, notListed: [], bad };
    // 맞대기는 SQL oc_key 한 곳(여기서 이름·소속을 줄이지 않는다)
    const { data: found, error: e0 } = await db.rpc("oc_roster_find_many", { p_rows: rows.map((r) => ({ name: r.name, gu: r.gu, mok: r.mok })) });
    if (e0) throw e0;
    const idAt = new Map<number, number | null>((found ?? []).map((f: any) => [f.i, f.id ?? null]));
    const notListed: { name: string; gu: string; mok: string }[] = [];
    const ids: number[] = [];
    rows.forEach((r, i) => {
      const id = idAt.get(i);
      if (id == null) notListed.push({ name: r.name, gu: r.gu, mok: r.mok });
      else if (!ids.includes(id)) ids.push(id);          // 같은 사람이 두 번이어도 한 번
    });
    const readVia = async (): Promise<Map<number, string>> => {
      const m = new Map<number, string>();
      for (let i = 0; i < ids.length; i += 200) {
        const { data, error } = await db.from("offering_consent_records").select("roster_id,via").in("roster_id", ids.slice(i, i + 200));
        if (error) throw error;
        for (const r of data ?? []) m.set(r.roster_id, r.via);
      }
      return m;
    };
    const before = await readVia();
    const todo = ids.filter((id) => !before.has(id));
    const by = String(ctx?.member?.name ?? "").slice(0, 30), now = new Date().toISOString();
    for (let i = 0; i < todo.length; i += 100) {
      const part = todo.slice(i, i + 100).map((id) => ({ roster_id: id, via: "paper", phone: "", form_ver: "paper", by_key: by, submitted_at: now }));
      const { error } = await db.from("offering_consent_records").upsert(part, { onConflict: "roster_id", ignoreDuplicates: true });   // ON CONFLICT DO NOTHING — 앱 기록 불변
      if (error) throw error;
    }
    const after = await readVia();                       // 다시 읽어 센다 — 그 사이 앱으로 낸 분도 바르게
    let marked = 0, already = 0, appDone = 0;
    for (const id of ids) {
      if (after.get(id) === "app") appDone++;
      else if (before.has(id)) already++;
      else marked++;
    }
    await audit(ctx, "oc.paperBulk", "", { marked, already, appDone, notListed: notListed.length, bad: bad.length });
    return { ok: true, marked, already, appDone, notListed, bad };
  }

  // ---------- 받는 기간 — 저장 직전 다시 읽고 이 키만(남의 값은 그대로) ----------
  async function ocPeriod(ctx: any, b: any) {
    const open = typeof b?.open === "string" ? b.open : "";
    const close = typeof b?.close === "string" ? b.close : "";
    if (!periodOk(open, close)) return { ok: false, error: "bad-period" };
    const old = await readPeriodRaw();
    const base = old && typeof old === "object" && !Array.isArray(old) ? old : {};
    const { error } = await db.from("app_config").upsert(
      { key: CFG_KEY, value: { ...base, open, close }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw error;
    await audit(ctx, "oc.period", "", { open, close });
    return { ok: true };
  }

  // ---------- 기록 모두 지우기 — 총괄만(authz.ts) · 「지움」을 쳐야 ----------
  async function ocWipe(ctx: any, b: any) {
    if (b?.confirm !== WIPE_WORD) return { ok: false, error: "need-confirm" };
    const { error, count } = await db.from("offering_consent_roster").delete({ count: "exact" }).gte("id", 0);
    if (error) throw error;
    const { error: e3, count: vCount } = await db.from("offering_consent_viewers").delete({ count: "exact" }).gte("id", 0);   // 📋 볼 분도 — 선거가 끝나면 앱에서 현황이 사라진다
    if (e3) throw e3;
    const { error: e2 } = await db.from("app_config").delete().eq("key", CFG_KEY);
    if (e2) throw e2;
    const removed = count ?? 0;
    await audit(ctx, "oc.wipe", "", { removed, viewers: vCount ?? 0 });
    return { ok: true, removed };
  }

  return { ocList, ocAdd, ocRemove, ocRevoke, ocPaper, ocPaperBulk, ocPeriod, ocWipe, ocViewerAdd, ocViewerRemove };
}
