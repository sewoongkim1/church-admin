// 헌금내역조회동의서(2026-12-11) — consent-db.ts 서버 논리를 가짜 db 로 본다(네트워크 없음 · preflight 가능).
//   node --experimental-strip-types --test tests/consent-db.test.mjs
// 이름·소속은 꾸민 값만(홍길동 · 김시험 · 이예시 · 믿음 99) — 공개 저장소다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeConsent } from "../supabase/functions/church-admin/consent-db.ts";

// 아주 작은 가짜 supabase 클라이언트 — 표 셋(roster · records · app_config)과 rpc oc_roster_list 만. 같은 key 를 넣으면 23505.
//   rpc 는 PostgREST 처럼 한 번에 max_rows(1000)줄까지만 준다(.limit 을 크게 줘도 조용히 잘린다) · .range(from, to) 로 쪽을 고른다 · 부른 꼴은 t.rpcCalls 에.
//   records upsert 는 { ignoreDuplicates: true } 면 ON CONFLICT DO NOTHING · t.beforeWrite 는 읽은 뒤·쓰기 전에 끼어드는 일(경합 시험).
function fakeDb(seed = {}) {
  const t = { roster: [...(seed.roster || [])], records: [...(seed.records || [])], cfg: { ...(seed.cfg || {}) }, nextId: 100,
    rpcRows: seed.rpcRows || [], rpcCalls: [], beforeWrite: null,
    viewers: [...(seed.viewers || [])], viewerRows: seed.viewerRows, viewerErr: !!seed.viewerErr };   // 📋 볼 분 표(2026-12-12) — viewerRows 가 없으면 viewers 로 oc_viewer_list 를 만든다
  const keyOf = (r) => `${r.name}|${r.gu}|${r.mok}`;
  const chain = (table) => {
    const st = { filters: [], op: null, payload: null, opts: null };
    const run = () => {
      if (table === "offering_consent_roster") {
        if (st.op === "insert") {
          if (t.roster.some((x) => keyOf(x) === keyOf(st.payload))) return { error: { code: "23505", message: "dup" } };
          t.roster.push({ id: t.nextId++, ...st.payload });
          return { error: null };
        }
        const match = (x) => st.filters.every(([c, v, k]) => (k === "gte" ? x[c] >= v : x[c] === v));
        if (st.op === "delete") {
          const gone = t.roster.filter(match);
          t.roster = t.roster.filter((x) => !match(x));
          t.records = t.records.filter((r) => t.roster.some((x) => x.id === r.roster_id));   // cascade
          return { error: null, count: gone.length };
        }
        if (st.op === "select") return { data: t.roster.filter(match), error: null };
      }
      if (table === "offering_consent_records") {
        const match = (x) => st.filters.every(([c, v, k]) => (k === "in" ? v.includes(x[c]) : x[c] === v));
        if (st.op === "select") return { data: t.records.filter(match), error: null };
        if (st.op === "upsert") {
          if (t.beforeWrite) { const f = t.beforeWrite; t.beforeWrite = null; f(t); }
          for (const one of Array.isArray(st.payload) ? st.payload : [st.payload]) {     // 배열 upsert(종이 일괄 등록) · 한 줄도 같은 길
            const has = t.records.some((r) => r.roster_id === one.roster_id);
            if (has && st.opts && st.opts.ignoreDuplicates) continue;                     // ON CONFLICT DO NOTHING — 있던 줄 그대로
            t.records = t.records.filter((r) => r.roster_id !== one.roster_id);
            t.records.push({ ...one });
          }
          return { error: null };
        }
        if (st.op === "delete") { t.records = t.records.filter((x) => !match(x)); return { error: null }; }
      }
      if (table === "offering_consent_viewers") {
        const match = (x) => st.filters.every(([c, v, k]) => (k === "gte" ? x[c] >= v : x[c] === v));
        if (st.op === "insert") {
          if (t.viewers.some((x) => keyOf(x) === keyOf(st.payload))) return { error: { code: "23505", message: "dup" } };
          t.viewers.push({ id: t.nextId++, ...st.payload });
          return { error: null };
        }
        if (st.op === "delete") { const gone = t.viewers.filter(match); t.viewers = t.viewers.filter((x) => !match(x)); return { error: null, count: gone.length }; }
      }
      if (table === "app_config") {
        const key = (st.filters.find(([c]) => c === "key") || [])[1];
        if (st.op === "select") return { data: key in t.cfg ? { value: t.cfg[key] } : null, error: null };
        if (st.op === "upsert") { t.cfg[st.payload.key] = st.payload.value; return { error: null }; }
        if (st.op === "delete") { delete t.cfg[key]; return { error: null }; }
      }
      throw new Error("가짜 db 가 모르는 호출: " + table + " " + st.op);
    };
    const q = {
      select() { st.op = st.op || "select"; return q; },
      insert(p) { st.op = "insert"; st.payload = p; return q; },
      upsert(p, o) { st.op = "upsert"; st.payload = p; st.opts = o || null; return q; },
      delete(o) { st.op = "delete"; st.opts = o; return q; },
      eq(c, v) { st.filters.push([c, v, "eq"]); return q; },
      gte(c, v) { st.filters.push([c, v, "gte"]); return q; },
      in(c, v) { st.filters.push([c, v, "in"]); return q; },
      maybeSingle() { return Promise.resolve(run()); },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    return q;
  };
  const rpc = (name, args) => {
    const call = { name, args, order: null, range: null };
    t.rpcCalls.push(call);
    const q = {
      order(col) { call.order = col; return q; },
      range(a, b) { call.range = [a, b]; return q; },
      then(res, rej) {
        if (name === "oc_roster_find_many") {     // 한 곳(SQL oc_key)이 맞댄다 — 가짜는 이름·교구·목장이 글자 그대로 같은 줄을 찾는다
          const out = (args.p_rows || []).map((r, i) => ({ i, id: (t.roster.find((x) => keyOf(x) === keyOf(r)) || {}).id ?? null }));
          return Promise.resolve({ data: out, error: null }).then(res, rej);
        }
        if (name === "oc_viewer_list") {
          if (t.viewerErr) return Promise.resolve({ data: null, error: { message: "no fn" } }).then(res, rej);
          const rows = t.viewerRows || t.viewers.map((v) => ({ id: v.id, name: v.name, gu: v.gu, mok: v.mok, app_accounts: v.app_accounts ?? 1 }));
          return Promise.resolve({ data: rows, error: null }).then(res, rej);
        }
        if (name !== "oc_roster_list") return Promise.resolve({ data: null, error: { message: "no rpc" } }).then(res, rej);
        const [a, b] = call.range || [0, Infinity];
        return Promise.resolve({ data: t.rpcRows.slice(a, Math.min(b + 1, a + 1000)), error: null }).then(res, rej);
      },
    };
    return q;
  };
  return { t, from: (table) => chain(table), rpc };
}
// index.ts 의 allRows 와 같은 꼴 — 1000줄씩 .range 로 빈 쪽이 나올 때까지(makeConsent 는 이것을 deps 로 받는다 · nf-db.ts 와 같은 꼴)
const deps = {
  allRows: async (build) => {
    const out = [];
    for (let from = 0, guard = 0; guard < 100; guard++) {
      const { data, error } = await build().range(from, from + 999);
      if (error) throw error;
      const got = data ?? [];
      if (!got.length) return out;
      out.push(...got);
      from += got.length;
    }
    throw new Error("too-many-pages");
  },
};
const logs = [];
const audit = async (ctx, action, target, detail = {}) => { logs.push({ action, target, detail }); };
const ctx = { roles: ["election"], member: { id: "m1", name: "시험담당" } };

test("ocAdd — 머리글·빈 줄은 건너뛰고 더한다 · 같은 줄은 건너뜀으로 센다 · 틀린 줄은 bad", async () => {
  const db = fakeDb(); const c = makeConsent(db, audit, deps);
  const r = await c.ocAdd(ctx, { text: "성명\t교구\t목장\n홍길동\t믿음\t99\n김시험\t믿음\t98\n홍길동\t믿음\t99\n\n나쁜줄\t믿음" });
  assert.deepEqual([r.ok, r.added, r.skipped], [true, 2, 1]);
  assert.deepEqual(r.bad.map((b) => b.line), [6]);
  assert.deepEqual(r.skippedRows, [{ name: "홍길동", gu: "믿음", mok: "99", why: "repeat" }]);   // 같은 글 안에서 두 번 → 하나 added · 하나 repeat
  assert.equal(db.t.roster.length, 2);
  const log = logs.at(-1);
  assert.equal(log.action, "oc.add");
  assert.deepEqual(log.detail, { added: 2, skipped: 1, bad: 1 });   // 이름이 기록에 없다
});

test("ocAdd — 이미 명단에 있던 줄은 listed 로 모두 돌려준다 · 나머지만 더한다", async () => {
  const db = fakeDb(); const c = makeConsent(db, audit, deps);
  await c.ocAdd(ctx, { text: "홍길동\t믿음\t99" });
  const r = await c.ocAdd(ctx, { text: "홍길동\t믿음\t99\n김시험\t믿음\t98" });
  assert.deepEqual([r.added, r.skipped], [1, 1]);
  assert.deepEqual(r.skippedRows, [{ name: "홍길동", gu: "믿음", mok: "99", why: "listed" }]);
  assert.ok(!/user_id/.test(JSON.stringify(r)));
});

test("ocAdd — 500줄을 넘으면 too-many · 아무것도 더하지 않는다", async () => {
  const db = fakeDb(); const c = makeConsent(db, audit, deps);
  const text = Array.from({ length: 501 }, (_, i) => `시험${i}\t믿음\t${i + 1}`).join("\n");
  const r = await c.ocAdd(ctx, { text });
  assert.deepEqual([r.ok, r.error], [false, "too-many"]);
  assert.equal(db.t.roster.length, 0);
});

test("ocAdd — 글이 비었으면 아무것도 안 하고 기록도 안 남긴다", async () => {
  const db = fakeDb(); const c = makeConsent(db, audit, deps); const n = logs.length;
  const r = await c.ocAdd(ctx, { text: "  \n " });
  assert.deepEqual([r.ok, r.added, r.skipped, r.bad], [true, 0, 0, []]);
  assert.equal(logs.length, n);
});

test("ocList — 상태·셈 · 기간 · 응답에 user_id·교적 번호가 없다", async () => {
  const db = fakeDb({
    cfg: { offeringConsent: { open: "2026-12-14", close: "2026-12-31" } },
    rpcRows: [
      { id: 1, name: "홍길동", gu: "믿음", mok: "99", via: "app", phone: "010-1234-5678", submitted_at: "2026-12-15T01:02:03Z", has_app: true, phone_check: "same" },
      { id: 2, name: "김시험", gu: "믿음", mok: "98", via: "paper", phone: "", submitted_at: "2026-12-16T00:00:00Z", has_app: false, phone_check: "" },
      { id: 3, name: "이예시", gu: "믿음", mok: "97", via: null, phone: "", submitted_at: null, has_app: true, phone_check: "" },
    ],
  });
  const r = await makeConsent(db, audit, deps).ocList(ctx, {});
  assert.equal(r.ok, true);
  assert.deepEqual(r.period, { open: "2026-12-14", close: "2026-12-31" });
  assert.deepEqual(r.counts, { all: 3, app: 1, paper: 1, none: 1 });
  assert.deepEqual(r.rows.map((x) => x.state), ["app", "paper", "none"]);
  assert.equal(r.rows[0].phoneCheck, "same");
  assert.equal(r.rows[0].hasApp, true);
  assert.deepEqual(r.rows.map((x) => x.appAccounts), [1, 0, 1]);     // app_accounts 가 없으면 has_app 으로
  assert.equal(r.rows[2].at, "");
  assert.ok(!/user_id|phone_digits|church/.test(JSON.stringify(r)));
});

test("ocList — app_accounts 가 있으면 그 수 그대로(2 이상이면 화면이 「계정 N」)", async () => {
  const db = fakeDb({ rpcRows: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99", via: null, phone: "", submitted_at: null, has_app: true, app_accounts: 2, phone_check: "" }] });
  const r = await makeConsent(db, audit, deps).ocList(ctx, {});
  assert.deepEqual([r.rows[0].hasApp, r.rows[0].appAccounts], [true, 2]);
});

test("ocList — 명단이 1000줄을 넘어도 모두 받는다(PostgREST max_rows 에서 조용히 잘리지 않게 deps.allRows 로 id 차례 쪽 넘기기)", async () => {
  const rpcRows = Array.from({ length: 2345 }, (_, i) => ({ id: i + 1, name: `시험${i}`, gu: "믿음", mok: String(i + 1),
    via: i < 5 ? "paper" : null, phone: "", submitted_at: i < 5 ? "2026-12-16T00:00:00Z" : null, has_app: false, phone_check: "" }));
  const db = fakeDb({ rpcRows });
  const r = await makeConsent(db, audit, deps).ocList(ctx, {});
  assert.equal(r.rows.length, 2345);
  assert.deepEqual(r.counts, { all: 2345, app: 0, paper: 5, none: 2340 });
  assert.equal(r.rows.at(-1).id, 2345);
  assert.deepEqual(db.t.rpcCalls.filter((x) => x.name === "oc_roster_list").map((x) => [x.name, x.order, x.range]), [   // 볼 분 목록(oc_viewer_list) 부름은 빼고 센다
    ["oc_roster_list", "id", [0, 999]], ["oc_roster_list", "id", [1000, 1999]],
    ["oc_roster_list", "id", [2000, 2999]], ["oc_roster_list", "id", [2345, 3344]],
  ]);
});

test("ocList — 기간이 없거나 이상하면 period 는 null", async () => {
  for (const v of [undefined, { open: "x", close: "y" }, "문자열", { open: "2026-12-31", close: "2026-12-14" }]) {
    const db = fakeDb({ cfg: v === undefined ? {} : { offeringConsent: v } });
    assert.equal((await makeConsent(db, audit, deps).ocList(ctx, {})).period, null);
  }
});

test("ocPaper — 종이로 받음 표시 · 풀기 · 앱으로 낸 줄은 app-done", async () => {
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }, { id: 2, name: "김시험", gu: "믿음", mok: "98" }],
    records: [{ roster_id: 2, via: "app", phone: "010-0000-0000", form_ver: "v1", by_key: "x", submitted_at: "t" }] });
  const c = makeConsent(db, audit, deps);
  assert.deepEqual(await c.ocPaper(ctx, { id: 1, on: true }), { ok: true });
  assert.equal(db.t.records.find((r) => r.roster_id === 1).via, "paper");
  assert.equal(db.t.records.find((r) => r.roster_id === 1).form_ver, "paper");
  assert.deepEqual(await c.ocPaper(ctx, { id: 1, on: false }), { ok: true });
  assert.equal(db.t.records.some((r) => r.roster_id === 1), false);
  const app = await c.ocPaper(ctx, { id: 2, on: true });
  assert.deepEqual([app.ok, app.error], [false, "app-done"]);
  const off = await c.ocPaper(ctx, { id: 2, on: false });
  assert.deepEqual([off.ok, off.error], [false, "app-done"]);          // 종이 풀기도 앱으로 낸 줄에는 안 된다
  assert.equal(db.t.records.find((r) => r.roster_id === 2).via, "app");
  assert.equal((await c.ocPaper(ctx, { id: 999, on: true })).error, "not-found");
  assert.equal((await c.ocPaper(ctx, { id: "abc", on: true })).error, "bad-id");
});

test("ocPaper — 읽은 뒤·쓰기 전에 앱으로 낸 기록이 생겨도 덮어쓰지 않는다(ON CONFLICT DO NOTHING 뒤 다시 읽어 app-done · 기록 안 남김)", async () => {
  const appRec = { roster_id: 1, via: "app", phone: "010-1234-5678", form_ver: "2026-12-v1", by_key: "k", submitted_at: "2026-12-15T06:25:00Z" };
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }] });
  db.t.beforeWrite = (t) => t.records.push({ ...appRec });
  const n = logs.length;
  const r = await makeConsent(db, audit, deps).ocPaper(ctx, { id: 1, on: true });
  assert.deepEqual([r.ok, r.error], [false, "app-done"]);
  assert.deepEqual(db.t.records, [appRec]);            // 앱 기록(번호·시각) 그대로
  assert.equal(logs.length, n);                         // 바뀐 것이 없으니 기록도 없다
});

test("ocRemove — 그 줄과 동의 기록(cascade)이 사라진다 · 없는 줄·틀린 id", async () => {
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }], records: [{ roster_id: 1, via: "paper" }] });
  const c = makeConsent(db, audit, deps);
  assert.deepEqual(await c.ocRemove(ctx, { id: 1 }), { ok: true });
  assert.equal(db.t.roster.length, 0); assert.equal(db.t.records.length, 0);
  assert.equal((await c.ocRemove(ctx, { id: 0 })).error, "bad-id");
  assert.equal((await c.ocRemove(ctx, { id: -3 })).error, "bad-id");
});

test("ocRevoke — 앱으로 낸 기록만 지우고 명단 줄은 남는다 · 기록 없음 · 종이는 지우지 않음 · 틀린 id · 감사 기록(이름·번호 없음)", async () => {
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }, { id: 2, name: "김시험", gu: "믿음", mok: "98" }, { id: 3, name: "이예시", gu: "믿음", mok: "97" }],
    records: [{ roster_id: 1, via: "app", phone: "010-1234-5678" }, { roster_id: 2, via: "paper" }] });
  const c = makeConsent(db, audit, deps);
  assert.deepEqual(await c.ocRevoke(ctx, { id: 1 }), { ok: true });
  assert.equal(db.t.roster.length, 3);                                       // 명단 줄은 그대로
  assert.deepEqual(db.t.records.map((r) => r.roster_id), [2]);               // 앱 기록만 사라짐
  const log = logs.at(-1);
  assert.deepEqual([log.action, log.target, log.detail], ["oc.revoke", "1", {}]);
  assert.ok(!/홍길동|010/.test(JSON.stringify(log)));
  assert.equal((await c.ocRevoke(ctx, { id: 3 })).error, "no-record");
  assert.equal((await c.ocRevoke(ctx, { id: 1 })).error, "no-record");
  const n = logs.length;
  assert.equal((await c.ocRevoke(ctx, { id: 2 })).error, "paper-done");
  assert.deepEqual(db.t.records.map((r) => r.roster_id), [2]);               // 종이 표시는 그대로
  assert.equal(logs.length, n);
  assert.equal((await c.ocRevoke(ctx, { id: 0 })).error, "bad-id");
  assert.equal((await c.ocRevoke(ctx, { id: "abc" })).error, "bad-id");
});

test("ocPeriod — 틀린 날짜는 bad-period · 저장은 offeringConsent 키만(다른 칸은 그대로)", async () => {
  const db = fakeDb({ cfg: { offeringConsent: { open: "2026-12-01", close: "2026-12-02", memo: "keep" }, other: { a: 1 } } });
  const c = makeConsent(db, audit, deps);
  assert.equal((await c.ocPeriod(ctx, { open: "2026-12-31", close: "2026-12-14" })).error, "bad-period");
  assert.deepEqual(await c.ocPeriod(ctx, { open: "2026-12-14", close: "2026-12-31" }), { ok: true });
  assert.deepEqual(db.t.cfg.offeringConsent, { open: "2026-12-14", close: "2026-12-31", memo: "keep" });
  assert.deepEqual(db.t.cfg.other, { a: 1 });
});

test("ocWipe — 「지움」이 아니면 need-confirm(아무것도 안 지운다) · 맞으면 명단·기간 모두", async () => {
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }, { id: 2, name: "김시험", gu: "믿음", mok: "98" }],
    records: [{ roster_id: 1, via: "paper" }], cfg: { offeringConsent: { open: "2026-12-14", close: "2026-12-31" }, other: 1 },
    viewers: [{ id: 7, name: "이예시", gu: "믿음", mok: "97" }] });
  const c = makeConsent(db, audit, deps);
  for (const bad of ["", "지워", " 지움 ", undefined, "지움지움"]) {
    const r = await c.ocWipe({ roles: ["super"], member: { id: "m" } }, { confirm: bad });
    assert.deepEqual([r.ok, r.error], [false, "need-confirm"], String(bad));
  }
  assert.equal(db.t.roster.length, 2); assert.equal(db.t.viewers.length, 1);
  const r = await c.ocWipe({ roles: ["super"], member: { id: "m" } }, { confirm: "지움" });
  assert.deepEqual([r.ok, r.removed], [true, 2]);
  assert.equal(db.t.roster.length, 0); assert.equal(db.t.records.length, 0);
  assert.equal(db.t.viewers.length, 0, "📋 앱에서 현황을 볼 분도 함께 지운다(2026-12-12)");
  assert.equal("offeringConsent" in db.t.cfg, false);
  assert.equal(db.t.cfg.other, 1);
  assert.deepEqual(logs.at(-1), { action: "oc.wipe", target: "", detail: { removed: 2, viewers: 1 } });
});

// ---- 종이 일괄 등록(ocPaperBulk) ----
const bulkSeed = () => fakeDb({ roster: [
  { id: 1, name: "홍길동", gu: "믿음", mok: "99" }, { id: 2, name: "김시험", gu: "믿음", mok: "98" },
  { id: 3, name: "이예시", gu: "믿음", mok: "97" }, { id: 4, name: "박표본", gu: "믿음", mok: "96" }] });

test("ocPaperBulk — 표시됨 · 이미 종이 · 앱으로 낸 줄은 그대로 · 명단에 없음 · 틀린 줄", async () => {
  const db = bulkSeed();
  db.t.records.push({ roster_id: 2, via: "paper", phone: "", form_ver: "paper", by_key: "전", submitted_at: "2026-12-01T00:00:00Z" });
  db.t.records.push({ roster_id: 3, via: "app", phone: "010-1234-5678", form_ver: "2026-12-v1", by_key: "x", submitted_at: "2026-12-02T00:00:00Z" });
  const c = makeConsent(db, audit, deps);
  const r = await c.ocPaperBulk(ctx, { text: "성명\t교구\t목장\n홍길동\t믿음\t99\n김시험\t믿음\t98\n이예시\t믿음\t97\n없는분\t믿음\t11\n나쁜줄\t믿음" });
  assert.deepEqual([r.ok, r.marked, r.already, r.appDone], [true, 1, 1, 1]);
  assert.deepEqual(r.notListed, [{ name: "없는분", gu: "믿음", mok: "11" }]);
  assert.deepEqual(r.bad.map((b) => b.line), [6]);
  assert.equal(db.t.records.find((x) => x.roster_id === 1).via, "paper");
  assert.equal(db.t.records.find((x) => x.roster_id === 1).by_key, "시험담당");
  assert.equal(db.t.records.find((x) => x.roster_id === 3).via, "app");              // 앱 기록은 덮어쓰지 않는다
  assert.equal(db.t.records.find((x) => x.roster_id === 3).phone, "010-1234-5678");
  assert.equal(db.t.records.find((x) => x.roster_id === 2).submitted_at, "2026-12-01T00:00:00Z");   // 이미 종이는 처음 그대로
  assert.equal(db.t.records.some((x) => x.roster_id === 4), false);
  assert.ok(!/user_id/.test(JSON.stringify(r)));
  const log = logs.at(-1);
  assert.equal(log.action, "oc.paperBulk");
  assert.deepEqual(log.detail, { marked: 1, already: 1, appDone: 1, notListed: 1, bad: 1 });   // 이름·번호 없이 수만
});

test("ocPaperBulk — 같은 사람이 두 번 붙여져도 한 번으로", async () => {
  const db = bulkSeed(); const c = makeConsent(db, audit, deps);
  const r = await c.ocPaperBulk(ctx, { text: "홍길동\t믿음\t99\n홍길동\t믿음\t99" });
  assert.deepEqual([r.marked, r.already, r.appDone, r.notListed.length], [1, 0, 0, 0]);
  assert.equal(db.t.records.length, 1);
});

test("ocPaperBulk — 501줄은 too-many · 글이 비면 0 · 기록도 안 남긴다", async () => {
  const db = bulkSeed(); const c = makeConsent(db, audit, deps);
  const text = Array.from({ length: 501 }, (_, i) => `시험${i}\t믿음\t${i + 1}`).join("\n");
  const r = await c.ocPaperBulk(ctx, { text });
  assert.deepEqual([r.ok, r.error], [false, "too-many"]);
  const n = logs.length;
  const e = await c.ocPaperBulk(ctx, { text: " \n" });
  assert.deepEqual([e.ok, e.marked, e.already, e.appDone, e.notListed, e.bad], [true, 0, 0, 0, [], []]);
  assert.equal(logs.length, n);
  assert.equal(db.t.records.length, 0);
});

// ---- 📋 앱에서 현황을 볼 분(2026-12-12 친구 「조회할 수 있는 대상자는 어드민에」) ----
test("ocList — viewers(볼 분 · 앱 계정 수) · 볼 분 함수를 못 부르면 viewers 는 null(현황은 그대로)", async () => {
  const db = fakeDb({ viewers: [{ id: 5, name: "이예시", gu: "믿음", mok: "97", app_accounts: 1 }, { id: 6, name: "박표본", gu: "소망", mok: "3", app_accounts: 0 }] });
  const r = await makeConsent(db, audit, deps).ocList(ctx, {});
  assert.deepEqual(r.viewers, [{ id: 5, name: "이예시", gu: "믿음", mok: "97", appAccounts: 1 }, { id: 6, name: "박표본", gu: "소망", mok: "3", appAccounts: 0 }]);
  const r2 = await makeConsent(fakeDb({ viewerErr: true }), audit, deps).ocList(ctx, {});
  assert.equal(r2.ok, true); assert.equal(r2.viewers, null);
});

test("ocViewerAdd — 세 칸(앞뒤 빈칸 뗌) · 같은 분은 viewer-listed · 빈 칸·긴 칸은 bad-viewer · 기록에 이름 없음", async () => {
  const db = fakeDb();
  const c = makeConsent(db, audit, deps);
  assert.deepEqual(await c.ocViewerAdd(ctx, { name: " 이예시 ", gu: "믿음", mok: "97" }), { ok: true });
  assert.deepEqual(db.t.viewers.map((v) => [v.name, v.gu, v.mok]), [["이예시", "믿음", "97"]]);
  assert.deepEqual(logs.at(-1), { action: "oc.viewerAdd", target: "", detail: {} });
  assert.deepEqual(await c.ocViewerAdd(ctx, { name: "이예시", gu: "믿음", mok: "97" }), { ok: false, error: "viewer-listed" });
  for (const bad of [{ name: "", gu: "믿음", mok: "97" }, { name: "가", gu: " ", mok: "97" }, { name: "가", gu: "믿음" }, { name: "가".repeat(31), gu: "믿음", mok: "1" }, { name: 3, gu: "믿음", mok: "1" }, null]) {
    assert.deepEqual(await c.ocViewerAdd(ctx, bad), { ok: false, error: "bad-viewer" }, JSON.stringify(bad));
  }
  assert.equal(db.t.viewers.length, 1);
  assert.ok(!JSON.stringify(logs).includes("이예시"), "기록(audit)에 이름을 싣지 않는다");
});

test("ocViewerRemove — 그 줄만 · 틀린 id 는 bad-id · 기록은 줄 번호만", async () => {
  const db = fakeDb({ viewers: [{ id: 5, name: "이예시", gu: "믿음", mok: "97" }, { id: 6, name: "박표본", gu: "소망", mok: "3" }] });
  const c = makeConsent(db, audit, deps);
  assert.deepEqual(await c.ocViewerRemove(ctx, { id: 5 }), { ok: true });
  assert.deepEqual(db.t.viewers.map((v) => v.id), [6]);
  assert.deepEqual(logs.at(-1), { action: "oc.viewerRemove", target: "5", detail: {} });
  for (const bad of [0, -1, "x", null, 1.5]) assert.deepEqual(await c.ocViewerRemove(ctx, { id: bad }), { ok: false, error: "bad-id" }, String(bad));
  assert.equal(db.t.roster.length, 0, "명단은 건드리지 않는다");
});
