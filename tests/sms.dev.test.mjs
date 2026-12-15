// 문자 보내기 — 개발 서버에 대고(가짜 보내기 SMS_FAKE=on). 실제 문자는 나가지 않는다. preflight 에는 안 든다(.dev.).
//   set -a; . ~/.church-admin/dev.env; set +a; node --experimental-strip-types --test tests/sms.dev.test.mjs
// 시험 담당자 둘(sms 역할 · 역할 없음)을 만들고 끝나면 보낸 줄·담당자·auth 사용자를 지운다. 번호는 꾸민 값(010-0000-…)만.
import { test, after } from "node:test";
import assert from "node:assert/strict";

const URL_ = process.env.DEV_URL, ANON = process.env.DEV_ANON, SERVICE = process.env.DEV_SERVICE_KEY;
if (!URL_ || !URL_.includes("ktpwthwqzgcqcrmsafdo")) throw new Error("개발 프로젝트에만 돌린다");
const svc = { apikey: SERVICE, "Content-Type": "application/json", ...(SERVICE.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + SERVICE }) };
const STAMP = Date.now();
const made = { users: [], members: [] };
const rest = async (path, method = "GET", data) => {
  const r = await fetch(URL_ + "/rest/v1/" + path, { method, headers: { ...svc, Prefer: "return=representation" }, body: data ? JSON.stringify(data) : undefined });
  const t = await r.text(); assert.ok(r.ok, path + " " + r.status + " " + t.slice(0, 200)); return t ? JSON.parse(t) : null;
};
async function makeUser(label, roles) {
  const email = `ca-test-sms-${label}-${STAMP}@example.test`, password = "T" + STAMP + "!x";
  const u = await (await fetch(URL_ + "/auth/v1/admin/users", { method: "POST", headers: svc, body: JSON.stringify({ email, password, email_confirm: true }) })).json();
  made.users.push(u.id);
  const s = await (await fetch(URL_ + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) })).json();
  const [m] = await rest("admin_members", "POST", { auth_user_id: u.id, name: `시험-${label}`, gu: "사랑", mok: "1", status: "active" });
  made.members.push(m.id);
  for (const role_id of roles) await rest("admin_role_grants", "POST", { member_id: m.id, role_id });
  return s.access_token;
}
const call = async (token, action, payload = {}) => {
  const r = await fetch(URL_ + "/functions/v1/church-admin", { method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json", Authorization: "Bearer " + token, "x-region": "ap-northeast-2" }, body: JSON.stringify({ ...payload, action }) });
  return { status: r.status, body: await r.json() };
};
after(async () => {
  for (const id of made.members) {
    await rest(`sms_batches?member_id=eq.${id}`, "DELETE");
    await rest(`admin_audit?member_id=eq.${id}`, "DELETE");
    await rest(`admin_role_grants?member_id=eq.${id}`, "DELETE");
    await rest(`admin_members?id=eq.${id}`, "DELETE");
  }
  await rest("sms_optout?phone=eq.01000000009", "DELETE");
  for (const id of made.users) await fetch(URL_ + "/auth/v1/admin/users/" + id, { method: "DELETE", headers: svc });
});

test("문 · 미리보기 · 나에게 먼저 · 보내기 · 중복 · 기록 · 수신거부", async () => {
  const none = await makeUser("none", []), sms = await makeUser("sms", ["sms"]);
  assert.equal((await call(none, "smsPreview")).status, 403);
  const req = { filter: {}, text: "010-0000-0001\n010-0000-0002\n010-0000-0009", body: "[시험] 문자", exclude: [] };
  assert.equal((await call(sms, "smsOptout", { phone: "010-0000-0009", on: true })).body.ok, true);
  const p = (await call(sms, "smsPreview", req)).body;
  assert.deepEqual(p.counts, { send: 2, noPhone: 0, optout: 1 });
  assert.ok(!/010\d{8}/.test(JSON.stringify(p)), "번호가 그대로 나가면 안 된다");
  const t = (await call(sms, "smsTest", { ...req, to: "010-0000-0000" })).body;
  assert.equal(t.ok, true, JSON.stringify(t));
  const send = { ...req, testKey: t.testKey, expect: 2, reqKey: "dev-" + STAMP, nightOk: true };
  const s = (await call(sms, "smsSend", send)).body;
  assert.deepEqual([s.ok, s.sent, s.failed], [true, 2, 0], JSON.stringify(s));
  assert.equal((await call(sms, "smsSend", send)).body.error, "duplicate");
  const h = (await call(sms, "smsHistory")).body;
  assert.equal(h.rows[0].status, "done");
  const big = (await call(sms, "smsPreview", { filter: { gu: ["믿음"] }, body: "a" })).body;
  assert.equal(big.ok, true, "교인명부 조건 읽기");
});
