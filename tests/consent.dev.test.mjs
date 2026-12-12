// 헌금내역조회동의서(2026-12-11) — 개발 서버에 대고 도는 시험. 네트워크와 개발 비밀 키가 필요해 preflight 에는 넣지 않는다(이름의 .dev.).
//   set -a; . ~/.church-admin/dev.env; set +a
//   node --experimental-strip-types --test tests/consent.dev.test.mjs
// 하는 일: 선거관리위원회(election) 한 분 · 총괄(super) 한 분 · 역할 없는 분 한 분(이메일 로그인 ca-test-oc-…@example.test)을 만들고
//   ① 문(역할 없는 분 403 · election 은 다섯만 · ocWipe 는 election 403 · 총괄만 need-confirm 까지)
//   ② 더하기→목록→종이로 받음→풀기→앱으로 낸 줄은 app-done→빼기 한 바퀴 ③ 기간 저장(다른 키는 그대로) ④ 응답에 user_id 글자 없음.
//   끝나면(실패해도) 시험 줄(이름 ca-oc-…)·기간(원래 값으로)·시험 담당자의 바꾼 기록(admin_audit)·역할·담당자·auth 사용자를 지운다. ocWipe 는 진짜로 부르지 않는다(개발 명단 전체가 지워진다).
// ⚠️ 키·비밀번호를 찍지 않는다. 개발(ktpwthwqzgcqcrmsafdo)에만 돈다. 성경암송 supabase/offering_consent.sql · SQL 020 이 개발에 들어가 있어야 한다.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const URL_ = process.env.DEV_URL, ANON = process.env.DEV_ANON, SERVICE = process.env.DEV_SERVICE_KEY;
if (!URL_ || !URL_.includes("ktpwthwqzgcqcrmsafdo")) throw new Error("개발 프로젝트(ktpwthwqzgcqcrmsafdo)에만 돌린다 — dev.env 를 확인할 것");
if (!ANON || !SERVICE) throw new Error("DEV_ANON·DEV_SERVICE_KEY 가 없다");

const FN = URL_ + "/functions/v1/church-admin";
const svc = { apikey: SERVICE, "Content-Type": "application/json",
  ...(SERVICE.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + SERVICE }) };
const STAMP = Date.now();
const TAG = "ca-test-oc-";
const NAME = "ca-oc-" + STAMP;     // 시험 줄 이름 앞

async function body(res) { const t = await res.text(); try { return JSON.parse(t); } catch { return { raw: t.slice(0, 200) }; } }
async function rest(path, method = "GET", data, prefer = "return=representation") {
  const r = await fetch(URL_ + "/rest/v1/" + path, { method, headers: { ...svc, Prefer: prefer }, body: data ? JSON.stringify(data) : undefined });
  const x = await body(r);
  assert.ok(r.ok, path + " " + r.status + " " + JSON.stringify(x).slice(0, 200));
  return x;
}
const made = { users: [], members: [] };
async function makeUser(label, roles) {
  const email = `${TAG}${label}-${STAMP}@example.test`, password = "T" + STAMP + "!x";
  const u = await body(await fetch(URL_ + "/auth/v1/admin/users", { method: "POST", headers: svc, body: JSON.stringify({ email, password, email_confirm: true }) }));
  assert.ok(u.id, "사용자 만들기 실패");
  made.users.push(u.id);
  const s = await body(await fetch(URL_ + "/auth/v1/token?grant_type=password", { method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }));
  assert.ok(s.access_token, "로그인 실패");
  const [m] = await rest("admin_members", "POST", { auth_user_id: u.id, name: `시험-${label}`, gu: "사랑", mok: "1", status: "active" });
  made.members.push(m.id);
  for (const role_id of roles) await rest("admin_role_grants", "POST", { member_id: m.id, role_id });
  return s.access_token;
}
async function call(token, action, extra = {}) {
  const r = await fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + token },
    body: JSON.stringify({ ...extra, action }) });
  return { status: r.status, body: await body(r) };
}

const who = {};
let oldPeriod;   // undefined = 시험 전에 없었다
before(async () => {
  who.election = await makeUser("el", ["election"]);
  who.super = await makeUser("su", ["super"]);
  who.none = await makeUser("none", []);
  const cfg = await rest("app_config?key=eq.offeringConsent&select=value");
  oldPeriod = cfg.length ? cfg[0].value : undefined;
});
after(async () => {
  // 시험 줄 전부(ca-oc-…) — 이번 실행 것만 지우면 중간에 끊긴 앞선 실행이 남긴 줄이 개발 명단에 쌓인다(2026-12-11 두 줄이 남았다). 시험 이름 앞(ca-oc-)은 이 시험만 쓴다.
  await rest(`offering_consent_roster?name=like.ca-oc-*`, "DELETE", undefined, "return=minimal");   // 기록은 cascade
  await rest(`offering_consent_viewers?name=like.ca-oc-*`, "DELETE", undefined, "return=minimal");  // 📋 볼 분(2026-12-12)
  if (oldPeriod === undefined) await rest("app_config?key=eq.offeringConsent", "DELETE", undefined, "return=minimal");
  else await rest("app_config?on_conflict=key", "POST", { key: "offeringConsent", value: oldPeriod }, "resolution=merge-duplicates,return=minimal");
  if (made.members.length) {
    const ids = made.members.join(",");
    // 바꾼 기록(oc.*)을 먼저 — admin_audit.member_id 는 on delete set null 이라 담당자를 먼저 지우면 주인 없는 줄이 개발에 쌓인다
    await rest(`admin_audit?member_id=in.(${ids})`, "DELETE", undefined, "return=minimal");
    await rest(`admin_role_grants?member_id=in.(${ids})`, "DELETE", undefined, "return=minimal");
    await rest(`admin_members?id=in.(${ids})`, "DELETE", undefined, "return=minimal");
  }
  for (const id of made.users) await fetch(URL_ + "/auth/v1/admin/users/" + id, { method: "DELETE", headers: svc });
});

test("문 — 역할 없는 분은 막히고 election 은 다섯을 본다 · ocWipe 는 election 도 403", async () => {
  for (const a of ["ocList", "ocAdd", "ocRemove", "ocPaper", "ocPaperBulk", "ocPeriod", "ocWipe", "ocViewerAdd", "ocViewerRemove"]) {
    const r = await call(who.none, a, {});
    assert.deepEqual([r.status, r.body.error], [403, "forbidden"], a);
  }
  const ok = await call(who.election, "ocList");
  assert.equal(ok.status, 200, JSON.stringify(ok.body).slice(0, 200));
  assert.equal(ok.body.ok, true);
  const wipe = await call(who.election, "ocWipe", { confirm: "지움" });
  assert.deepEqual([wipe.status, wipe.body.error], [403, "forbidden"]);        // 「지움」을 쳐도 election 만으로는 안 된다
  const sw = await call(who.super, "ocWipe", { confirm: "" });                 // 총괄은 문을 지나고 확인 글에서 멈춘다 — 지우지 않는다
  assert.deepEqual([sw.status, sw.body.ok, sw.body.error], [200, false, "need-confirm"]);
});

test("한 바퀴 — 더하기 → 목록 → 종이로 받음 → 풀기 → 앱으로 낸 줄은 app-done → 빼기", async () => {
  const text = `성명\t교구\t목장\n${NAME}가\t믿음교구\t99목장\n${NAME}나\t믿음\t98\n${NAME}가\t믿음\t099\n나쁜줄\t믿음`;
  const add = await call(who.election, "ocAdd", { text });
  assert.equal(add.status, 200, JSON.stringify(add.body).slice(0, 200));
  assert.deepEqual([add.body.added, add.body.skipped, add.body.bad.length], [2, 1, 1]);
  assert.deepEqual(add.body.skippedRows.map((x) => x.why), ["repeat"]);                  // 같은 글 안에서 또 나온 줄
  const again = await call(who.election, "ocAdd", { text: `${NAME}나\t믿음교구\t098목장` });   // 이미 명단에 있던 줄(oc_key 로 같음) → listed
  assert.deepEqual([again.body.added, again.body.skipped, again.body.skippedRows.map((x) => x.why)], [0, 1, ["listed"]]);   // 「믿음교구/99목장」 = 「믿음/099」 → 같은 줄(oc_key)

  const list = await call(who.election, "ocList");
  const mine = list.body.rows.filter((r) => r.name.startsWith(NAME));
  assert.equal(mine.length, 2);
  assert.ok(mine.every((r) => r.state === "none" && r.at === "" && typeof r.hasApp === "boolean"));
  assert.ok(!/user_id/.test(JSON.stringify(list.body)));
  assert.equal(list.body.counts.all, list.body.counts.app + list.body.counts.paper + list.body.counts.none);
  const [a, b] = mine;

  assert.deepEqual((await call(who.election, "ocPaper", { id: a.id, on: true })).body, { ok: true });
  const after1 = (await call(who.election, "ocList")).body.rows.find((r) => r.id === a.id);
  assert.equal(after1.state, "paper");
  assert.ok(after1.at);
  assert.deepEqual((await call(who.election, "ocPaper", { id: a.id, on: false })).body, { ok: true });
  assert.equal((await call(who.election, "ocList")).body.rows.find((r) => r.id === a.id).state, "none");

  // 앱으로 낸 줄은(서비스 키로 한 줄 만들어) 종이 표시·풀기가 안 된다
  await rest("offering_consent_records", "POST", { roster_id: b.id, via: "app", phone: "010-1234-5678", form_ver: "test", by_key: "ca-oc-test" }, "return=minimal");
  const appRow = (await call(who.election, "ocList")).body.rows.find((r) => r.id === b.id);
  assert.deepEqual([appRow.state, appRow.phone], ["app", "010-1234-5678"]);
  assert.ok(["same", "diff", "none"].includes(appRow.phoneCheck));
  assert.equal((await call(who.election, "ocPaper", { id: b.id, on: true })).body.error, "app-done");
  assert.equal((await call(who.election, "ocPaper", { id: b.id, on: false })).body.error, "app-done");

  // 동의 취소 — 앱 기록만 지우고 명단 줄은 그대로
  assert.deepEqual((await call(who.election, "ocRevoke", { id: b.id })).body, { ok: true });
  assert.equal((await rest(`offering_consent_records?roster_id=eq.${b.id}&select=roster_id`)).length, 0);
  assert.equal((await call(who.election, "ocList")).body.rows.find((r) => r.id === b.id).state, "none");
  assert.equal((await call(who.election, "ocRevoke", { id: b.id })).body.error, "no-record");
  assert.equal((await call(who.election, "ocRevoke", { id: 0 })).body.error, "bad-id");

  assert.deepEqual((await call(who.election, "ocRemove", { id: b.id })).body, { ok: true });
  assert.equal((await call(who.election, "ocList")).body.rows.some((r) => r.id === b.id), false);
  const rec = await rest(`offering_consent_records?roster_id=eq.${b.id}&select=roster_id`);
  assert.equal(rec.length, 0);                                                   // 기록도 함께(cascade)
  assert.equal((await call(who.election, "ocRemove", { id: 0 })).body.error, "bad-id");
});

test("종이 일괄 등록 — 표시됨 · 앱으로 낸 줄은 그대로 · 명단에 없는 줄은 notListed", async () => {
  const add = await call(who.election, "ocAdd", { text: `${NAME}다\t믿음\t97\n${NAME}라\t믿음\t96` });
  assert.deepEqual([add.status, add.body.added], [200, 2]);
  const mine = (await call(who.election, "ocList")).body.rows.filter((r) => r.name === `${NAME}다` || r.name === `${NAME}라`);
  const da = mine.find((r) => r.name === `${NAME}다`), ra = mine.find((r) => r.name === `${NAME}라`);
  await rest("offering_consent_records", "POST", { roster_id: ra.id, via: "app", phone: "010-1234-5678", form_ver: "test", by_key: "ca-oc-test" }, "return=minimal");
  const text = `${NAME}다\t믿음교구\t97목장\n${NAME}라\t믿음\t96\n${NAME}없음\t믿음\t95`;
  const r = await call(who.election, "ocPaperBulk", { text });
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 200));
  assert.deepEqual([r.body.ok, r.body.marked, r.body.already, r.body.appDone, r.body.notListed.length], [true, 1, 0, 1, 1]);
  assert.equal(r.body.notListed[0].name, `${NAME}없음`);
  assert.ok(!/user_id/.test(JSON.stringify(r.body)));
  const after = (await call(who.election, "ocList")).body.rows;
  assert.equal(after.find((x) => x.id === da.id).state, "paper");
  const appRow = after.find((x) => x.id === ra.id);
  assert.deepEqual([appRow.state, appRow.phone], ["app", "010-1234-5678"]);     // 앱 기록은 그대로
  const again = await call(who.election, "ocPaperBulk", { text });              // 다시 붙이면 이미 종이로
  assert.deepEqual([again.body.marked, again.body.already, again.body.appDone], [0, 1, 1]);
});

test("📋 앱에서 현황을 볼 분 — 더하기 → 목록(앱 계정 수) → 같은 분 viewer-listed → 빼기 · 빈 칸 bad-viewer", async () => {
  const add = await call(who.election, "ocViewerAdd", { name: `${NAME}마`, gu: "믿음교구", mok: "099목장" });
  assert.deepEqual([add.status, add.body], [200, { ok: true }], JSON.stringify(add.body).slice(0, 200));
  const list = (await call(who.election, "ocList")).body;
  const v = (list.viewers || []).find((x) => x.name === `${NAME}마`);
  assert.ok(v, "볼 분 목록에 없다");
  assert.equal(v.appAccounts, 0);                                                  // 시험 이름의 앱 계정은 없다
  assert.equal((await call(who.election, "ocViewerAdd", { name: `${NAME}마`, gu: "믿음", mok: "99" })).body.error, "viewer-listed");   // oc_key 로 같은 분
  assert.equal((await call(who.election, "ocViewerAdd", { name: `${NAME}마`, gu: "", mok: "99" })).body.error, "bad-viewer");
  assert.deepEqual((await call(who.election, "ocViewerRemove", { id: v.id })).body, { ok: true });
  assert.equal(((await call(who.election, "ocList")).body.viewers || []).some((x) => x.id === v.id), false);
  assert.equal((await call(who.election, "ocViewerRemove", { id: 0 })).body.error, "bad-id");
});

test("받는 기간 — 틀리면 bad-period · 맞으면 목록에 · 다른 키는 그대로", async () => {
  assert.equal((await call(who.election, "ocPeriod", { open: "2026-12-31", close: "2026-12-14" })).body.error, "bad-period");
  assert.deepEqual((await call(who.election, "ocPeriod", { open: "2026-12-14", close: "2026-12-31" })).body, { ok: true });
  assert.deepEqual((await call(who.election, "ocList")).body.period, { open: "2026-12-14", close: "2026-12-31" });
  const row = await rest("app_config?key=eq.offeringConsent&select=value");
  assert.equal(row[0].value.open, "2026-12-14");
});

test("바꾼 기록 — 이번 시험 담당자의 oc.* 이 남고 이름·번호가 없다", async () => {
  const rows = await rest(`admin_audit?member_id=in.(${made.members.join(",")})&action=like.oc.*&order=at.desc&limit=20&select=action,target,detail`);
  assert.ok(rows.some((r) => r.action === "oc.add"));
  assert.ok(rows.some((r) => r.action === "oc.paper"));
  assert.ok(rows.some((r) => r.action === "oc.period"));
  assert.ok(rows.some((r) => r.action === "oc.viewerAdd") && rows.some((r) => r.action === "oc.viewerRemove"));
  assert.ok(!JSON.stringify(rows).includes(NAME), "기록에 이름이 들어갔다");
  assert.ok(!/010-/.test(JSON.stringify(rows)));
});
