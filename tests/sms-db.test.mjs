// 문자 보내기 sms-db.ts — 가짜 db · 가짜 보내기(네트워크 없음). 이름·번호는 꾸민 값만.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSms } from "../supabase/functions/church-admin/sms-db.ts";

const PEOPLE = [
  { person_id: 1, name: "홍길동", kind2: "장년", mok1: "믿음", mok3: "믿음-01목장", position: "집사", gender: "남", phone1: "010-0000-0001", phone2: "" },
  { person_id: 2, name: "김시험", kind2: "장년", mok1: "믿음", mok3: "믿음-01목장", position: "권사", gender: "여", phone1: "02-000-0000", phone2: "010-0000-0002" },
  { person_id: 3, name: "이예시", kind2: "장년", mok1: "소망", mok3: "소망-02목장", position: "성도", gender: "여", phone1: "", phone2: "" },
];
function fake({ open = "on", optout = [], today = 0, env = {}, sendImpl, people = PEOPLE } = {}) {
  const t = { church_people: people, sms_optout: optout.map((phone) => ({ phone })), sms_batches: [], sms_recipients: [], admin_members: [], app_config: [{ key: "smsOpen", value: open }] };
  const sentMsgs = [], audits = [];
  let id = 0;
  const q = (name) => {
    const s = { op: "select", f: [], payload: null };
    const match = (r) => s.f.every(([c, v]) => (Array.isArray(v) ? v.includes(r[c]) : r[c] === v));
    const run = () => {
      if (s.op === "insert") {
        const list = (Array.isArray(s.payload) ? s.payload : [s.payload]).map((x) => ({ id: ++id, ...x }));
        if (name === "sms_batches" && list.some((x) => t[name].some((r) => r.req_key === x.req_key))) return { data: null, error: { code: "23505" } };
        t[name].push(...list);
        return { data: s.one ? list[0] : list, error: null };
      }
      if (s.op === "update") { t[name].filter(match).forEach((r) => Object.assign(r, s.payload)); return { error: null }; }
      if (s.op === "upsert") { t[name].push(s.payload); return { error: null }; }
      if (s.op === "delete") { t[name] = t[name].filter((r) => !match(r)); return { error: null }; }
      const rows = t[name].filter(match);
      return { data: s.one ? rows[0] ?? null : rows, error: null };
    };
    const c = {
      select: () => c, order: () => c, limit: () => c, range: () => c,
      insert: (p) => { s.op = "insert"; s.payload = p; return c; }, update: (p) => { s.op = "update"; s.payload = p; return c; },
      upsert: (p) => { s.op = "upsert"; s.payload = p; return c; }, delete: () => { s.op = "delete"; return c; },
      eq: (k, v) => { s.f.push([k, v]); return c; }, in: (k, v) => { s.f.push([k, v]); return c; },
      maybeSingle: () => { s.one = true; return Promise.resolve(run()); },
      then: (a, b) => Promise.resolve(run()).then(a, b),
    };
    return c;
  };
  const db = { from: q, rpc: async () => ({ data: today, error: null }) };
  const ENV = { SB_REGION: "ap-northeast-2", SOLAPI_KEY: "k", SOLAPI_SECRET: "s", SMS_FROM: "01000000000", ...env };
  const api = makeSms(db, async (_c, a, tg, d) => { audits.push([a, tg, d]); }, {
    allRows: async (build) => (await build()).data,
    env: (n) => ENV[n] ?? "",
    now: () => new Date("2026-12-15T03:00:00Z"),
    send: async (_cfg, messages) => { sentMsgs.push(...messages); return sendImpl ? sendImpl(messages) : { ok: true, results: messages.map((m) => ({ to: m.to, ok: true, code: "" })) }; },
  });
  return { api, t, sentMsgs, audits };
}
const CTX = { member: { id: "m1" } };
const REQ = { filter: { gu: ["믿음"] }, text: "", body: "[고척교회] 안내", exclude: [] };
// 「나에게 먼저」를 거친 보내기 입력(시험 통수는 sentMsgs 에서 덜어 낸다)
async function ready(f, req = REQ, expect = 2) {
  const r = await f.api.smsTest(CTX, { ...req, to: "010-0000-0000" });
  assert.equal(r.ok, true, JSON.stringify(r));
  f.sentMsgs.length = 0;
  return { ...req, testKey: r.testKey, expect, reqKey: "req-00000001" };
}

test("미리보기 — 번호는 뒤 네 자리만 · 둘째 번호 · 번호 없음 셈", async () => {
  const f = fake();
  const r = await f.api.smsPreview(CTX, { filter: { gu: ["믿음", "소망"] }, body: "안녕" });
  assert.deepEqual(r.counts, { send: 2, noPhone: 1, optout: 0 });
  assert.deepEqual(r.rows.map((x) => x.tail), ["0001", "0002", ""]);
  assert.ok(!/01[016789]\d{7,8}/.test(JSON.stringify(r)));
});
test("붙여넣기 — 이름·교구·목장이 꼭 한 분일 때만 번호", async () => {
  const f = fake();
  const r = await f.api.smsPreview(CTX, { text: "홍길동 믿음 1\n홍길동 믿음 9\n010-0000-0009", body: "a" });
  assert.deepEqual(r.counts, { send: 2, noPhone: 1, optout: 0 });
});
test("조건도 명단도 없으면 아무도 고르지 않는다", async () => {
  const r = await fake().api.smsPreview(CTX, { filter: {}, body: "a" });
  assert.equal(r.counts.send, 0);
});
test("보내기 — 수신거부는 빼고 · 기록에는 수만", async () => {
  const f = fake({ optout: ["01000000002"] });
  const r = await f.api.smsSend(CTX, await ready(f, REQ, 1));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(f.sentMsgs.map((m) => m.to), ["01000000001"]);
  assert.deepEqual(f.audits.at(-1)[2], { total: 1, sent: 1, failed: 0 });
});
test("수가 다르면 안 보낸다 · 나에게 먼저를 안 했거나 글을 바꾸면 안 보낸다", async () => {
  const f = fake();
  const ok = await ready(f);
  assert.equal((await f.api.smsSend(CTX, { ...ok, expect: 9 })).error, "changed");
  assert.equal((await f.api.smsSend(CTX, { ...ok, testKey: "" })).error, "need-test");
  assert.equal((await f.api.smsSend(CTX, { ...ok, body: "바꾼 글" })).error, "need-test");
  assert.equal(f.sentMsgs.length, 0);
});
test("같은 reqKey 는 한 번만", async () => {
  const f = fake();
  const ok = await ready(f);
  assert.equal((await f.api.smsSend(CTX, ok)).ok, true);
  assert.equal((await f.api.smsSend(CTX, ok)).error, "duplicate");
  assert.equal(f.sentMsgs.length, 2);
});
test("문 — test 면 나에게만 · 닫혀 있으면 둘 다 안 된다", async () => {
  const f = fake({ open: "test" });
  const ok = await ready(f);
  assert.equal((await f.api.smsSend(CTX, ok)).error, "test-only");
  const g = fake({ open: "" });
  assert.equal((await g.api.smsTest(CTX, { ...REQ, to: "01000000000" })).error, "closed");
  assert.equal((await g.api.smsSend(CTX, ok)).error, "closed");
});
test("한도 · 지역 · 키", async () => {
  const many = Array.from({ length: 501 }, (_, i) => ({ ...PEOPLE[0], person_id: i + 1, phone1: "0101" + String(i).padStart(7, "0") }));
  const f = fake({ people: many });
  assert.equal((await f.api.smsSend(CTX, await ready(f, REQ, 501))).error, "over-batch");
  const g = fake({ today: 998 });
  assert.equal((await g.api.smsSend(CTX, await ready(g))).error === undefined, true);
  const h = fake({ today: 999 });
  assert.equal((await h.api.smsSend(CTX, await ready(h))).error, "over-day");
  assert.equal((await fake({ env: { SB_REGION: "us-east-1" } }).api.smsTest(CTX, { ...REQ, to: "01000000000" })).error, "wrong-region");
  assert.equal((await fake({ env: { SOLAPI_KEY: "" } }).api.smsTest(CTX, { ...REQ, to: "01000000000" })).error, "no-key");
});
test("갔는지 모르면 unknown 으로 남기고 다시 보내지 않는다", async () => {
  let n = 0;
  const f = fake({ sendImpl: (m) => (n++ === 0 ? { ok: true, results: m.map((x) => ({ to: x.to, ok: true, code: "" })) } : { ok: false, error: "unknown", results: [] }) });
  const r = await f.api.smsSend(CTX, await ready(f));
  assert.equal(r.stopped, "unknown");
  assert.equal(r.unsent, 2);
  assert.equal(f.t.sms_batches.at(-1).status, "unknown");
});
