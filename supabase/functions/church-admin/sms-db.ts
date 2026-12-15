// 문자 보내기(2026-12-15 · 설계 성경암송 2026-12-15-church-sms-design.md) — smsPreview · smsTest · smsSend · smsHistory · smsOptout (역할 sms).
// ⚠️ 전화번호는 여기 밖으로 나가지 않는다(화면에는 뒤 네 자리) · audit detail 에 이름·번호·본문을 싣지 않는다.
// ⚠️ 보냈는지 모를 때(unknown)는 다시 보내지 않는다. 한 번의 보내기는 req_key(unique)로 한 번만.
// ⚠️ npm import 를 두지 않는다 — db · send 를 받아 쓴다(Node 시험이 이 파일을 import 할 수 있게).
import { cleanPhone, dedupe, estimateWon, isNight, parseList, smsBytes, smsType } from "./sms-rules.ts";

type Db = any;
type Audit = (ctx: any, action: string, target: string, detail?: Record<string, unknown>) => Promise<void>;
type Msg = { to: string; text: string };
type SendOut = { ok: boolean; error?: string; results: { to: string; ok: boolean; code: string }[] };
export type SmsDeps = {
  allRows: (build: () => any) => Promise<any[]>;
  send: (cfg: { key: string; secret: string; from: string }, messages: Msg[]) => Promise<SendOut>;
  env: (name: string) => string;
  now?: () => Date;
};
export const LIMIT_DEFAULT = { batch: 500, day: 1000 };
const CHUNK = 100;
const PEOPLE_COLS = "person_id,name,kind2,mok1,mok3,position,gender,phone1,phone2";
type Target = { key: string; personId: number | null; name: string; kind: string; so: string; position: string; phone: string };

const str = (v: unknown, max = 40) => String(v ?? "").normalize("NFC").trim().slice(0, max);
const strList = (v: unknown) => (Array.isArray(v) ? v.slice(0, 60).map((x) => str(x, 20)).filter(Boolean) : []);
// 교적 목장 칸(「화평-20목장」·「믿음-남성」)과 붙여넣은 「화평 20」을 같은 꼴로
const mokKey = (v: string) => v.replace(/\s|교구|목장/g, "").replace(/-0+(?=\d)/, "-").replace(/-+/g, "-");

export function makeSms(db: Db, audit: Audit, deps: SmsDeps) {
  const now = () => (deps.now ? deps.now() : new Date());

  async function config(key: string): Promise<any> {
    const { data, error } = await db.from("app_config").select("value").eq("key", key).maybeSingle();
    if (error) throw error;
    return data ? data.value : null;
  }
  async function limit() {
    const v = await config("smsLimit");
    const ok = (n: unknown) => Number.isInteger(n) && (n as number) > 0;
    return { batch: ok(v?.batch) ? v.batch : LIMIT_DEFAULT.batch, day: ok(v?.day) ? v.day : LIMIT_DEFAULT.day };
  }
  async function todayCount(): Promise<number> {
    const { data, error } = await db.rpc("sms_today_count");
    if (error) throw error;
    return Number(data) || 0;
  }

  // 받는 분 만들기 — 미리보기와 보내기가 같은 길(수가 갈리면 보내지 않는다)
  async function collect(b: any) {
    const f = b?.filter && typeof b.filter === "object" ? b.filter : null;
    const gu = strList(f?.gu), position = strList(f?.position);
    const gender = f?.gender === "남" || f?.gender === "여" ? f.gender : "";
    const mok = mokKey(str(f?.mok, 20));
    const pasted = parseList(String(b?.text ?? "").slice(0, 40000));
    const useFilter = !!(gu.length || position.length || gender || mok);
    const people = useFilter || pasted.rows.some((r) => r.name)
      ? await deps.allRows(() => db.from("church_people").select(PEOPLE_COLS).order("person_id")) : [];
    const target = (p: any): Target => ({ key: "p" + p.person_id, personId: p.person_id, name: p.name, kind: p.kind2 ?? "",
      so: p.mok3 || p.mok1 || "", position: p.position ?? "", phone: cleanPhone(p.phone1) || cleanPhone(p.phone2) });
    const out: Target[] = [];
    if (useFilter) {
      for (const p of people) {
        if (gu.length && !gu.includes(p.mok1)) continue;
        if (position.length && !position.includes(p.position)) continue;
        if (gender && p.gender !== gender) continue;
        if (mok && mokKey(p.mok3 ?? "") !== mok) continue;
        out.push(target(p));
      }
    }
    pasted.rows.forEach((r, i) => {
      if (!r.name) { out.push({ key: "t" + i, personId: null, name: "", kind: "", so: "", position: "", phone: r.phone }); return; }
      const want = mokKey(r.gu + "-" + r.mok);
      const hit = people.filter((p) => p.name === r.name && mokKey(p.mok3 ?? "") === want);
      // 꼭 한 분일 때만 번호를 쓴다 — 아니면 「번호 없음」
      out.push(hit.length === 1 ? target(hit[0]) : { key: "t" + i, personId: null, name: r.name, kind: "", so: r.gu + " " + r.mok, position: "", phone: "" });
    });
    const exclude = new Set(Array.isArray(b?.exclude) ? b.exclude.map(String) : []);
    const seen = new Set<string>();
    const rows = dedupe(out.filter((r) => !exclude.has(r.key) && !seen.has(r.key) && !!seen.add(r.key)));
    const { data: outs, error } = await db.from("sms_optout").select("phone");
    if (error) throw error;
    const opt = new Set((outs ?? []).map((x: any) => x.phone));
    const send = rows.filter((r) => r.phone && !opt.has(r.phone));
    const noPhone = rows.filter((r) => !r.phone).length;
    return { rows, send, bad: pasted.bad, counts: { send: send.length, noPhone, optout: rows.length - noPhone - send.length } };
  }

  // 명단 조건 + 본문의 지문 — 「나에게 먼저」를 거친 것과 같은 것인지
  async function fingerprint(b: any): Promise<string> {
    const raw = JSON.stringify([String(b?.body ?? ""), b?.filter ?? null, String(b?.text ?? ""), b?.exclude ?? []]);
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
    return [...h].map((x) => x.toString(16).padStart(2, "0")).join("");
  }

  async function deliver(messages: Msg[]): Promise<SendOut> {
    if (deps.env("SMS_FAKE") === "on") return { ok: true, results: messages.map((m) => ({ to: m.to, ok: true, code: "fake" })) };
    return deps.send({ key: deps.env("SOLAPI_KEY"), secret: deps.env("SOLAPI_SECRET"), from: deps.env("SMS_FROM") }, messages);
  }
  function ready(): string {
    if (deps.env("SMS_FAKE") === "on") return "";
    if (deps.env("SB_REGION") !== "ap-northeast-2") return "wrong-region";
    return deps.env("SOLAPI_KEY") && deps.env("SOLAPI_SECRET") && cleanPhone(deps.env("SMS_FROM")) ? "" : "no-key";
  }
  async function gate(): Promise<"" | "test" | "on"> {
    const v = await config("smsOpen");
    return v === "test" || v === "on" ? v : "";
  }

  async function smsPreview(_ctx: any, b: any) {
    const c = await collect(b);
    const body = String(b?.body ?? "");
    const type = smsType(body);
    return {
      ok: true,
      rows: c.rows.map((r) => ({ key: r.key, name: r.name, kind: r.kind, so: r.so, position: r.position, tail: r.phone.slice(-4) })),
      counts: c.counts, bad: c.bad, type, bytes: smsBytes(body), won: type ? estimateWon(type, c.counts.send) : 0,
      night: isNight(now()), today: await todayCount(), limit: await limit(), open: await gate(),
    };
  }

  async function smsTest(ctx: any, b: any) {
    const body = String(b?.body ?? "");
    if (!smsType(body)) return { ok: false, error: "bad-body" };
    const to = cleanPhone(b?.to);
    if (!to) return { ok: false, error: "bad-phone" };
    if (!(await gate())) return { ok: false, error: "closed" };
    const no = ready();
    if (no) return { ok: false, error: no };
    if (await todayCount() + 1 > (await limit()).day) return { ok: false, error: "over-day" };
    const r = await deliver([{ to, text: body }]);
    const okOne = !!r.results[0]?.ok;
    // 시험 한 통도 기록에 남긴다(하루 한도에 든다) — 번호는 남기지 않는다
    const { error } = await db.from("sms_batches").insert({ member_id: ctx.member?.id ?? null, body, type: smsType(body), total: 1,
      sent: okOne ? 1 : 0, failed: okOne ? 0 : 1, status: okOne ? "done" : r.error === "unknown" ? "unknown" : "failed", req_key: "test-" + crypto.randomUUID() });
    if (error) throw error;
    await audit(ctx, "sms.test", "", { ok: okOne });
    return okOne ? { ok: true, testKey: await fingerprint(b) } : { ok: false, error: r.error || "vendor", code: r.results[0]?.code ?? "" };
  }

  async function smsSend(ctx: any, b: any) {
    const g = await gate();
    if (g !== "on") return { ok: false, error: g === "test" ? "test-only" : "closed" };
    const no = ready();
    if (no) return { ok: false, error: no };
    const body = String(b?.body ?? ""), type = smsType(body);
    if (!type) return { ok: false, error: "bad-body" };
    const reqKey = str(b?.reqKey, 80);
    if (reqKey.length < 8 || reqKey.startsWith("test-")) return { ok: false, error: "bad-key" };
    if (b?.testKey !== await fingerprint(b)) return { ok: false, error: "need-test" };
    if (isNight(now()) && b?.nightOk !== true) return { ok: false, error: "night" };
    const c = await collect(b);
    const n = c.send.length;
    if (!n) return { ok: false, error: "empty" };
    if (n !== b?.expect) return { ok: false, error: "changed", count: n };
    const lim = await limit();
    if (n > lim.batch) return { ok: false, error: "over-batch" };
    if (await todayCount() + n > lim.day) return { ok: false, error: "over-day" };
    const ins = await db.from("sms_batches").insert({ member_id: ctx.member?.id ?? null, body, type, total: n, req_key: reqKey }).select("id").maybeSingle();
    if (ins.error) { if (ins.error.code === "23505") return { ok: false, error: "duplicate" }; throw ins.error; }
    const batchId = ins.data.id;
    const rec = await db.from("sms_recipients").insert(c.send.map((r) => ({ batch_id: batchId, person_id: r.personId, name: r.name, so: r.so, phone: r.phone }))).select("id,phone");
    if (rec.error) throw rec.error;
    let sent = 0, failed = 0, unsent = 0, stop = "";
    for (let i = 0; i < n; i += CHUNK) {
      const part = c.send.slice(i, i + CHUNK);
      if (stop) { unsent += part.length; continue; }
      const r = await deliver(part.map((x) => ({ to: x.phone, text: body })));
      if (r.error === "unknown") { stop = "unknown"; unsent += part.length; continue; }   // 갔는지 모른다 — ok 를 비워 둔다
      const good = r.results.filter((x) => x.ok).map((x) => x.to), badTo = r.results.filter((x) => !x.ok);
      sent += good.length; failed += badTo.length;
      if (good.length) { const u = await db.from("sms_recipients").update({ ok: true }).eq("batch_id", batchId).in("phone", good); if (u.error) throw u.error; }
      for (const x of badTo) { const u = await db.from("sms_recipients").update({ ok: false, code: x.code }).eq("batch_id", batchId).eq("phone", x.to); if (u.error) throw u.error; }
      if (r.error) stop = r.error;   // 업체가 통째로 거절 — 남은 묶음을 보내지 않는다
    }
    const status = stop === "unknown" ? "unknown" : sent ? "done" : "failed";
    const up = await db.from("sms_batches").update({ sent, failed, status }).eq("id", batchId);
    if (up.error) throw up.error;
    await audit(ctx, "sms.send", String(batchId), { total: n, sent, failed });
    return { ok: true, batchId, sent, failed, unsent, stopped: stop };
  }

  async function smsHistory(_ctx: any, _b: any) {
    const { data, error } = await db.from("sms_batches").select("id,member_id,body,type,total,sent,failed,status,created_at").order("id", { ascending: false }).limit(50);
    if (error) throw error;
    const m = await db.from("admin_members").select("id,name");
    if (m.error) throw m.error;
    const names = new Map((m.data ?? []).map((x: any) => [x.id, x.name]));
    const o = await db.from("sms_optout").select("phone");
    if (o.error) throw o.error;
    return { ok: true, rows: (data ?? []).map((r: any) => ({ id: r.id, by: names.get(r.member_id) ?? "", body: r.body, type: r.type,
      total: r.total, sent: r.sent, failed: r.failed, status: r.status, at: r.created_at })), optout: (o.data ?? []).length };
  }

  async function smsOptout(ctx: any, b: any) {
    const phone = cleanPhone(b?.phone);
    if (!phone || typeof b?.on !== "boolean") return { ok: false, error: "bad-phone" };
    const q = b.on ? await db.from("sms_optout").upsert({ phone }, { onConflict: "phone", ignoreDuplicates: true })
      : await db.from("sms_optout").delete().eq("phone", phone);
    if (q.error) throw q.error;
    await audit(ctx, "sms.optout", "", { on: b.on });
    return { ok: true };
  }

  return { smsPreview, smsTest, smsSend, smsHistory, smsOptout };
}
