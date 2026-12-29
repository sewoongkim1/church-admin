import { test } from "node:test";
import assert from "node:assert/strict";
import { stageOf, checkCard, parishGate, phoneOf, dupKey, certNo, ageBand, personOut, checkKinds, listScope, canCardRead, canCardWrite, canAssign, canPastor,
  canSeePerson, hasCheck, isStopped, completedOn, NF_STAGES, NF_STAGE_LABEL, NF_STAGE_TURN, buildStats, kstDay, parishGroup, NF_BASES, NF_BASIS_LABEL }
  from "../supabase/functions/church-admin/nf-rules.ts";

const TODAY = "2026-10-11";
const view = (chief, kinds = [], helperId = null) => ({ chief, kinds, helperId });
const card = (over = {}) => ({
  consent: true, reg_date: "2026-10-04", service: "3부",
  people: [{ name: " 김 하늘 ", gender: "여", birth: "1959-10-15", phone: "01012345678", target: true }],
  ...over,
});

test("stageOf — 교육전 · 교육중 · 통합교육 · 수료완료 · 교육중단 (교구·환영식은 상태가 아니다)", () => {
  const p = { target: true, helper_id: "h" };
  assert.equal(stageOf({ target: false, helper_id: "h", parish: "믿음-35" }, { done_on: "d" }), "info");
  assert.equal(stageOf({ target: true }), "before");
  assert.equal(stageOf(p), "before");
  assert.equal(stageOf(p, { learning_on: "d" }), "learning");
  assert.equal(stageOf(p, { learning_on: "d", class_on: "d" }), "class");
  assert.equal(stageOf(p, { class_on: "d", done_on: "d" }), "complete");
  assert.equal(stageOf(p, { registered_on: "d" }), "complete");                       // 예전 「등록완료」 줄
  assert.equal(stageOf({ ...p, parish: "믿음-35", cert_no: "26-201" }, { done_on: "d" }), "complete");
  assert.equal(stageOf({ ...p, cert_no: "26-201" }), "complete");                     // 수료번호를 드린 분
  assert.equal(stageOf({ ...p, parish: "믿음-35" }), "before");
  assert.equal(stageOf({ ...p, stopped_at: "2026-10-20T00:00:00Z" }, { done_on: "d" }), "stopped");
  assert.equal(stageOf(p, { done_on: "d", stopped_on: "d" }), "stopped");
  assert.equal(isStopped(p, { stopped_on: "d" }), true);
  assert.equal(isStopped(p, {}), false);
  assert.equal(completedOn({ done_on: "2026-10-01", registered_on: "2026-11-01" }), "2026-10-01");
  assert.equal(completedOn({ registered_on: "2026-11-01" }), "2026-11-01");
  assert.equal(completedOn(undefined), "");
  // 옛 교육 줄·목사님 교육·보고서 칸은 보지 않는다
  assert.equal(stageOf({ ...p, pastor_class_on: "d", report_sent_at: "x" }), "before");
});

test("hasCheck — 날짜가 하나라도 있으면 그분의 기록이 있다", () => {
  assert.equal(hasCheck(undefined), false);
  assert.equal(hasCheck({ learning_on: null, done_on: null, class_on: null, registered_on: null }), false);
  for (const k of ["learning_on", "done_on", "class_on", "registered_on", "stopped_on"]) assert.equal(hasCheck({ [k]: "2026-10-04" }), true, k);
});

test("단계마다 이름과 다음 차례가 있다", () => {
  for (const s of NF_STAGES) {
    assert.ok(NF_STAGE_LABEL[s], s);
    assert.ok(s in NF_STAGE_TURN, s);
  }
  assert.equal(NF_STAGE_TURN.before, "helper");
  assert.equal(NF_STAGE_TURN.complete, "pastor");
  assert.deepEqual(["before", "learning", "class", "complete", "stopped"].map((s) => NF_STAGE_LABEL[s]),
    ["교육전", "교육중", "통합교육", "수료완료", "교육중단"]);
  assert.equal(NF_STAGES.length, 6);
});

test("phoneOf — 붙임표로 다듬기", () => {
  assert.equal(phoneOf("010 1234 5678"), "010-1234-5678");
  assert.equal(phoneOf("02-2686-5871"), "02-2686-5871");
  assert.equal(phoneOf("0226865871"), "02-2686-5871");
  assert.equal(phoneOf("031-123-4567"), "031-123-4567");
  assert.equal(phoneOf("02-123-4567"), "02-123-4567");
  assert.equal(phoneOf(""), "");
  assert.equal(phoneOf(null), "");
  assert.equal(phoneOf("1234"), null);
  assert.equal(phoneOf("010-12345-67890"), null);
});

test("checkCard — 다듬기와 기본값", () => {
  const r = checkCard(card(), TODAY);
  assert.equal(r.ok, true);
  assert.equal(r.card.reg_date, "2026-10-04");
  assert.equal(r.card.self_come, false);
  assert.equal(r.card.draft, false);
  assert.deepEqual(r.people[0], { relation: "본인", name: "김 하늘", gender: "여", birth: "1959-10-15", birth_lunar: false,
    phone: "010-1234-5678", tel: "", baptized: "unknown", target: true });
  assert.deepEqual(r.guides, []);
});

test("checkCard — 꼭 있어야 하는 것 넷", () => {
  assert.equal(checkCard(card({ consent: false }), TODAY).error, "no-consent");
  assert.equal(checkCard(card({ consent: "true" }), TODAY).error, "no-consent");
  assert.equal(checkCard(card({ reg_date: "" }), TODAY).error, "bad-date");
  assert.equal(checkCard(card({ reg_date: "2026-10-12" }), TODAY).error, "bad-date");   // 앞날
  assert.equal(checkCard(card({ people: [] }), TODAY).error, "no-name");
  assert.equal(checkCard(card({ people: [{ name: " ", target: true }] }), TODAY).error, "no-name");
  assert.equal(checkCard(card({ people: [{ name: "김하늘" }] }), TODAY).error, "no-target");
  assert.equal(checkCard(card({ people: [{ name: "김하늘", target: "yes" }] }), TODAY).error, "no-target");
});

test("checkCard — 마저 채울 카드는 이름·등록일·수료 대상·동의만으로", () => {
  const r = checkCard({ consent: true, reg_date: TODAY, draft: true, people: [{ name: "김하늘", target: false }] }, TODAY);
  assert.equal(r.ok, true);
  assert.equal(r.card.draft, true);
  assert.equal(r.card.service, "");
  assert.equal(r.people[0].birth, null);
});

test("checkCard — 틀린 값", () => {
  const p = (over) => card({ people: [{ name: "김하늘", target: true, ...over }] });
  assert.equal(checkCard(card({ service: "4부" }), TODAY).error, "bad-service");
  assert.equal(checkCard(p({ gender: "x" }), TODAY).error, "bad-gender");
  assert.equal(checkCard(p({ birth: "1959-13-01" }), TODAY).error, "bad-birth");
  assert.equal(checkCard(p({ birth: "2027-01-01" }), TODAY).error, "bad-birth");
  assert.equal(checkCard(p({ phone: "123" }), TODAY).error, "bad-phone");
  assert.equal(checkCard(p({ baptized: "maybe" }), TODAY).error, "bad-baptized");
  assert.equal(checkCard(p({ name: "김(하늘)" }), TODAY).error, "bad-name");
  assert.equal(checkCard(p({ name: "가".repeat(21) }), TODAY).error, "too-long");
  assert.equal(checkCard(card({ address: "가".repeat(121) }), TODAY).error, "too-long");
  assert.equal(checkCard(card({ people: Array.from({ length: 9 }, () => ({ name: "김하늘", target: true })) }), TODAY).error, "too-many");
});

test("checkCard — 가족은 줄마다 한 사람 · 첫 줄은 늘 본인 · 음력은 생일이 있을 때만", () => {
  const r = checkCard(card({ people: [
    { name: "김하늘", relation: "배우자", target: true, birth: "1960-01-02", birth_lunar: true },
    { name: "김바다", relation: " 자녀 ", target: false, birth_lunar: true, id: " p2 " },
  ] }), TODAY);
  assert.equal(r.people[0].relation, "본인");
  assert.equal(r.people[0].birth_lunar, true);
  assert.equal(r.people[1].relation, "자녀");
  assert.equal(r.people[1].birth_lunar, false);
  assert.equal(r.people[1].target, false);
  assert.equal(r.people[1].id, "p2");
});

test("checkCard — 인도자 두 분까지 · 스스로 오심과 함께 쓸 수 없다", () => {
  const g = [{ name: "박인도", mok: "기쁨-25", phone: "010-8432-0000", pick: "k1" }, { name: "" }, { name: "최인도" }];
  const r = checkCard(card({ guides: g }), TODAY);
  assert.deepEqual(r.guides, [
    { seq: 1, name: "박인도", mok: "기쁨-25", phone: "010-8432-0000", pick: "k1" },
    { seq: 2, name: "최인도", mok: "", phone: "", pick: null },
  ]);
  assert.equal(checkCard(card({ self_come: true, guides: g }), TODAY).error, "self-and-guide");
  assert.equal(checkCard(card({ self_come: true }), TODAY).card.self_come, true);
  assert.equal(checkCard(card({ guides: [{ name: "a" }, { name: "b" }, { name: "c" }] }), TODAY).error, "too-many");
  assert.equal(checkCard(card({ guides: [{ name: "박인도", phone: "12" }] }), TODAY).error, "bad-phone");
});

test("dupKey — 이름 + 전화 뒷자리 4 · 전화가 없으면 묻지 않는다", () => {
  assert.equal(dupKey(" 김 하늘 ", "010-1234-5678"), "김하늘|5678");
  assert.equal(dupKey("김하늘", ""), "");
  assert.equal(dupKey("", "010-1234-5678"), "");
});

test("parishGate — 수료완료한 분부터 · 수료번호 뒤에는 못 바꾼다", () => {
  const p = { target: true };
  assert.equal(parishGate(p), "not-ready");
  assert.equal(parishGate(p, { learning_on: "d" }), "not-ready");
  assert.equal(parishGate(p, { done_on: "d" }), null);
  assert.equal(parishGate(p, { registered_on: "d" }), null);
  assert.equal(parishGate({ target: true, parish: "믿음-35" }), null);          // 이미 정한 것은 바꿀 수 있다
  assert.equal(parishGate({ target: true, cert_no: "26-201" }, { done_on: "d" }), "confirmed");
  assert.equal(parishGate({ target: false }, { done_on: "d" }), "not-target");
});

test("certNo — 연도 두 자리 + 세 자리", () => {
  assert.equal(certNo(2026, 201), "26-201");
  assert.equal(certNo(2027, 1), "27-001");
  assert.equal(certNo(2026, 1000), "26-1000");
});

test("ageBand", () => {
  assert.equal(ageBand("1959-10-15", TODAY), "60대");
  assert.equal(ageBand("2020-01-01", TODAY), "미취학");
  assert.equal(ageBand("2010-01-01", TODAY), "10대 이하");
  assert.equal(ageBand("1940-01-01", TODAY), "80대 이상");
  assert.equal(ageBand(null, TODAY), "");
});

test("checkKinds — 모르는 값은 통째로 거절 · 겹침은 하나로", () => {
  assert.deepEqual(checkKinds(["helper", "lead", "helper"]), ["helper", "lead"]);
  assert.deepEqual(checkKinds([]), []);
  assert.equal(checkKinds(["helper", "super"]), null);
  assert.equal(checkKinds("helper"), null);
});

test("누가 무엇을 — 하는 일마다", () => {
  const chief = view(true), greeter = view(false, ["greeter"]), lead = view(false, ["lead"]),
    pastor = view(false, ["pastor"]), helper = view(false, ["helper"], "h1"), nobody = view(false, []),
    unlinked = view(false, ["helper"], null);
  const mine = { helper_id: "h1" }, other = { helper_id: "h2" };

  assert.deepEqual([chief, greeter, lead, pastor, helper, nobody].map(canCardRead), [true, true, true, true, false, false]);
  assert.deepEqual([chief, greeter, lead, pastor, helper].map(canCardWrite), [true, true, false, false, false]);
  assert.deepEqual([chief, greeter, lead, pastor, helper].map(canAssign), [true, false, true, false, false]);
  assert.deepEqual([chief, greeter, lead, pastor, helper].map(canPastor), [true, false, false, true, false]);

  assert.deepEqual([chief, greeter, lead, pastor, helper, unlinked, nobody].map(listScope), ["all", "all", "all", "all", "mine", "none", "none"]);
  assert.equal(canSeePerson(helper, mine), true);
  assert.equal(canSeePerson(helper, other), false);
  assert.equal(canSeePerson(lead, other), true);
});

test("personOut — 섬김이에게는 주소·생일·가족 칸이 없다", () => {
  const p = { id: "p1", card_id: "c1", relation: "본인", name: "김하늘", gender: "여", birth: "1959-10-15", birth_lunar: true,
    phone: "010-1234-5678", tel: "02-123-4567", baptized: "yes", target: true, helper_id: "h1", assigned_at: "2026-10-05T00:00:00Z",
    member_id: "m1", auth_user_id: "a1" };
  const extra = { check: { learning_on: "2026-10-08", class_on: "2026-10-09" }, helperName: "이섬김", guides: [{ name: "박인도", mok: "기쁨-25", phone: "010-0000-0000", person_id: 77 }],
    card: { reg_date: "2026-10-04", service: "3부", address: "서울 구로구 어딘가", car_no: "12가3456" } };

  const forHelper = personOut(p, view(false, ["helper"], "h1"), extra, TODAY);
  assert.equal(forHelper.name, "김하늘");
  assert.equal(forHelper.phone, "010-1234-5678");
  assert.equal(forHelper.stage, "class");
  assert.deepEqual(forHelper.checks, { learningOn: "2026-10-08", doneOn: null, classOn: "2026-10-09", stoppedOn: null });
  for (const k of ["lessons", "quiet", "pastorClassOn", "reportSentAt"]) assert.equal(k in forHelper, false, k);
  assert.equal(forHelper.ageBand, "60대");
  for (const k of ["address", "birth", "tel", "baptized", "service"]) assert.equal(k in forHelper, false, k);

  const forLead = personOut(p, view(false, ["lead"]), extra, TODAY);
  assert.equal(forLead.address, "서울 구로구 어딘가");
  assert.equal(forLead.birth, "1959-10-15");
  assert.equal(forLead.birthLunar, true);

  // 어느 쪽에도 계정 번호·교인ID·인도자 전화가 실리지 않는다
  for (const out of [forHelper, forLead]) {
    const s = JSON.stringify(out);
    for (const bad of ["m1", "a1", "010-0000-0000", "person_id", "member_id", "12가3456"]) assert.equal(s.includes(bad), false, bad);
    assert.deepEqual(out.guides, [{ name: "박인도", mok: "기쁨-25" }]);
  }
});

test("kstDay · parishGroup", () => {
  assert.equal(kstDay("2026-12-31T16:00:00Z"), "2027-01-01");   // 한국은 이미 새해
  assert.equal(kstDay(null), "");
  assert.equal(parishGroup("믿음-35"), "믿음");
  assert.equal(parishGroup("소망-남성1"), "소망");
  assert.equal(parishGroup(""), "");
  for (const b of NF_BASES) assert.ok(NF_BASIS_LABEL[b], b);
});

test("buildStats — 「등록」을 세는 날이 기준에 따라 달라진다 · 오신 분·수료 대상은 늘 카드를 쓴 날", () => {
  const cards = new Map([["c1", { reg_date: "2026-12-20", self_come: false }], ["c2", { reg_date: "2026-11-01", self_come: true }]]);
  const people = [
    // 12월에 카드 → 이듬해 1월에 교구 배정 → 2월 등록식
    { id: "a", card_id: "c1", target: true, helper_id: "h1", pastor_class_on: "2027-01-10", report_sent_at: "x", parish: "믿음-35", parish_at: "2027-01-11T03:00:00Z", ceremony_id: "e1", cert_no: "27-001" },   // 1월에 등록완료 체크
    { id: "b", card_id: "c1", target: false },                                        // 아이 — 정보만
    { id: "c", card_id: "c2", target: true, helper_id: "h1" },                        // 교육 중(두 번)
    { id: "d", card_id: "c2", target: true, helper_id: "h2", stopped_at: "2026-11-20T00:00:00Z" },   // 멈춤
  ];
  const d = { people, cards, guides: new Map([["c1", [{ mok: "기쁨-25" }, { mok: "소망-07" }]]]), ceremonies: new Map([["e1", "2027-02-07"]]),
    checks: new Map([["a", { done_on: "2027-01-20" }], ["c", { learning_on: "2026-12-01" }]]), helpers: new Map([["h1", "이섬김"], ["h2", "박섬김"]]) };

  const byCard = buildStats(d, "card", 2026);
  assert.deepEqual(byCard.years, [{ year: 2026, came: 4, target: 3, done: 1 }]);
  assert.deepEqual(byCard.months, [{ ym: "2026-11", came: 2, target: 2, done: 0 }, { ym: "2026-12", came: 2, target: 1, done: 1 }]);
  assert.deepEqual(byCard.byParish, [{ name: "믿음", n: 1 }]);

  const byParish = buildStats(d, "parish", 2026);
  assert.deepEqual(byParish.years, [{ year: 2026, came: 4, target: 3, done: 0 }, { year: 2027, came: 0, target: 0, done: 1 }]);
  assert.deepEqual(byParish.byParish, []);                      // 2026년에 교구가 배정된 분은 없다
  assert.deepEqual(buildStats(d, "parish", 2027).months, [{ ym: "2027-01", came: 0, target: 0, done: 1 }]);

  const byCer = buildStats(d, "ceremony", 2027);
  assert.deepEqual(byCer.months, [{ ym: "2027-02", came: 0, target: 0, done: 1 }]);
  assert.equal(byCer.basisLabel, "등록식 날");

  // 지금 단계 · 전도 교구(인도자 둘이면 반씩 · 스스로) · 섬김이(등록완료한 분 수)
  assert.deepEqual(byCard.stages, { complete: 1, info: 1, learning: 1, stopped: 1 });
  assert.equal("stopAt" in byCard, false);
  assert.deepEqual(byCard.byGuide, [{ name: "스스로", n: 2 }, { name: "기쁨", n: 0.5 }, { name: "소망", n: 0.5 }]);
  assert.deepEqual(byCard.helpers, [{ name: "이섬김", assigned: 2, done: 1 }, { name: "박섬김", assigned: 1, done: 0 }]);
  // 앱의 등록완료를 체크한 날로 세기 — 기본 기준
  const byReg = buildStats(d, "registered", 2027);
  assert.equal(byReg.basisLabel, "수료완료를 체크한 날");
  assert.deepEqual(byReg.months, [{ ym: "2027-01", came: 0, target: 0, done: 1 }]);
  // 모르는 기준은 registered 로
  assert.equal(buildStats(d, "x", 2026).basis, "registered");
  // 새가족의 이름·번호는 어디에도 없다
  assert.equal(JSON.stringify(byCard).includes("27-001"), false);
});
