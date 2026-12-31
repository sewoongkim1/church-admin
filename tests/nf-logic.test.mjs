import { test } from "node:test";
import assert from "node:assert/strict";
import { birthIn, birthText, cardToForm, formToCard, blankPerson, personLine, guideLine, stageText, groupByStage, groupByCard,
  helperOptions, foundMok, foundOptions, shrinkSize, nfWord, KIND_OPTIONS, KIND_LABEL, STAGE_ORDER, STAGE_HINT, checkLine, waitDays, candOptions, exportName, confirmText, BASIS_OPTIONS, DONE_LABEL, rateText, yearOptions, statsSheet, cardDeleteAsk, cardHelpers, phonesOf, filterCards, periodRange, sortCards }
  from "../js/menus/newfamily/nf-logic.js";
import { NF_KINDS, NF_STAGES, NF_SERVICES, NF_BASES, NF_BASIS_LABEL } from "../supabase/functions/church-admin/nf-rules.ts";
import { SERVICES } from "../js/menus/newfamily/nf-logic.js";

test("화면과 서버의 목록이 같다 — 하는 일·단계·예배", () => {
  assert.deepEqual(KIND_OPTIONS.map((o) => o.value), [...NF_KINDS]);
  assert.deepEqual(Object.keys(KIND_LABEL).sort(), [...NF_KINDS].sort());
  assert.deepEqual([...STAGE_ORDER].sort(), [...NF_STAGES].sort());
  for (const s of NF_STAGES) assert.ok(STAGE_HINT[s], s);
  assert.deepEqual(SERVICES, [...NF_SERVICES]);
});

test("birthIn — 여덟 자리·여섯 자리·구분 글자", () => {
  assert.equal(birthIn("19591015", 2026), "1959-10-15");
  assert.equal(birthIn("591015", 2026), "1959-10-15");
  assert.equal(birthIn("180301", 2026), "2018-03-01");
  assert.equal(birthIn("59.10.15", 2026), "1959-10-15");
  assert.equal(birthIn("1959-10-15", 2026), "1959-10-15");
  assert.equal(birthIn("59년 10월 15일", 2026), "1959-10-15");
  assert.equal(birthIn("", 2026), "");
  assert.equal(birthIn("  ", 2026), "");
  assert.equal(birthIn("1959", 2026), null);
  assert.equal(birthIn("19591315", 2026), null);
  assert.equal(birthIn("19590231", 2026), null);
  assert.equal(birthText("1959-10-15"), "1959.10.15");
  assert.equal(birthText(null), "");
});

test("cardToForm — 새 카드는 오늘·본인 한 줄·인도자 두 칸", () => {
  const f = cardToForm(null, "2026-10-11");
  assert.equal(f.regDate, "2026-10-11");
  assert.equal(f.consent, true);   // 새 카드는 체크된 채로(2026-12-31)
  assert.equal(f.people.length, 1);
  assert.equal(f.people[0].relation, "본인");
  assert.equal(f.people[0].target, null);   // 예/아니오를 골라야 한다
  assert.equal(f.guides.length, 2);
});

test("cardToForm → formToCard — 고칠 때 번호·때(base)가 실린다", () => {
  const r = { card: { id: "c1", updatedAt: "t1", regDate: "2026-10-04", service: "3부", address: "주소", selfCome: false, draft: true },
    guides: [{ seq: 1, name: "박인도", mok: "기쁨-25", phone: "010-1111-2222" }],
    people: [{ id: "p1", relation: "본인", name: "김하늘", gender: "여", birth: "1959-10-15", birthLunar: true, phone: "010-1234-5678", tel: "", baptized: "yes", target: true },
      { id: "p2", relation: "자녀", name: "김바다", gender: "", birth: null, phone: "", tel: "", baptized: "unknown", target: false }] };
  const f = cardToForm(r, "2026-10-11");
  assert.equal(f.people[0].birth, "1959.10.15");
  assert.equal(f.consent, true);
  const { body } = formToCard(f, 2026);
  assert.equal(body.card_id, "c1");
  assert.equal(body.base, "t1");
  assert.equal(body.draft, true);
  assert.deepEqual(body.people[0], { id: "p1", relation: "본인", name: "김하늘", gender: "여", birth: "1959-10-15", birth_lunar: true,
    phone: "010-1234-5678", tel: "", baptized: "yes", target: true });
  assert.equal(body.people[1].birth, "");
  assert.equal(body.people[1].target, false);
  assert.deepEqual(body.guides, [{ name: "박인도", mok: "기쁨-25", phone: "010-1111-2222" }]);
});

test("formToCard — 보내기 전에 잡는 것", () => {
  const base = () => ({ ...cardToForm(null, "2026-10-11"), consent: true });
  assert.equal(formToCard({ ...base(), consent: false }, 2026).error, nfWord("no-consent"));
  assert.match(formToCard(base(), 2026).error, /이름/);
  const f = base();
  f.people[0] = { ...blankPerson(true), name: "김하늘" };
  assert.match(formToCard(f, 2026).error, /예 \/ 아니오/);
  f.people[0].target = true;
  f.people[0].birth = "1959";
  assert.match(formToCard(f, 2026).error, /생년월일/);
  f.people[0].birth = "";
  // 이름 없는 가족 줄은 건너뛴다 · 스스로 오심이면 인도자를 보내지 않는다
  f.people.push(blankPerson(false));
  f.guides[0].name = "박인도";
  f.selfCome = true;
  const { body } = formToCard(f, 2026);
  assert.equal(body.people.length, 1);
  assert.deepEqual(body.guides, []);
  assert.equal(body.self_come, true);
  assert.equal("card_id" in body, false);
});

test("명단의 글 — 둘째 줄·인도자·단계", () => {
  assert.equal(personLine({ relation: "본인", gender: "여", ageBand: "60대", service: "3부", regDate: "2026-10-04" }), "여 · 60대 · 3부 · 10.04 등록");
  assert.equal(personLine({ relation: "자녀", gender: "", ageBand: "미취학" }), "자녀 · 미취학");
  assert.equal(guideLine({ guides: [{ name: "박인도", mok: "기쁨-25" }, { name: "최인도", mok: "" }] }), "인도 박인도(기쁨-25), 최인도");
  assert.equal(guideLine({ guides: [] }), "");
  assert.equal(stageText({ stage: "learning", stageLabel: "교육중" }), "교육중");
  assert.equal(stageText({ stage: "wait_helper", stageLabel: "배정 기다림" }), "배정 기다림");
});

test("groupByStage — 흐름 차례 · 이름 찾기 · 수료완료는 교구를 정할 분이 위로", () => {
  const people = [
    { id: 1, name: "가나", stage: "info", stageLabel: "정보만" },
    { id: 2, name: "다라", stage: "complete", stageLabel: "수료완료", parish: "믿음-35", certNo: "26-201" },
    { id: 3, name: "마바", stage: "complete", stageLabel: "수료완료", parish: "" },
    { id: 4, name: "사아", stage: "complete", stageLabel: "수료완료", parish: "소망-07" },
    { id: 5, name: "자차", stage: "before", stageLabel: "교육전" },
  ];
  const g = groupByStage(people);
  assert.deepEqual(g.map((x) => x.stage), ["before", "complete", "info"]);
  assert.deepEqual(g[1].people.map((p) => p.id), [3, 4, 2]);
  assert.deepEqual(groupByStage(people, "마").map((x) => x.people.length), [1]);
  assert.deepEqual(groupByStage([], ""), []);
});

test("groupByCard — 본인이 먼저 · 등록일 늦은 카드부터", () => {
  const cards = [{ id: "a", regDate: "2026-10-04" }, { id: "b", regDate: "2026-10-11" }];
  const people = [{ id: 1, cardId: "a", relation: "자녀" }, { id: 2, cardId: "a", relation: "본인" }, { id: 3, cardId: "b", relation: "본인" }];
  const g = groupByCard(cards, people);
  assert.deepEqual(g.map((c) => c.id), ["b", "a"]);
  assert.deepEqual(g[1].people.map((p) => p.id), [2, 1]);
});

test("helperOptions — 쉬는 분은 빠지고 맡은 수가 적은 분부터", () => {
  const hs = [{ id: "1", name: "나섬김", services: "3부", load: 2, resting: false }, { id: "2", name: "가섬김", services: "", load: 0, resting: false },
    { id: "3", name: "쉬는분", services: "", load: 0, resting: true }];
  assert.deepEqual(helperOptions(hs), [{ value: "2", label: "가섬김 · 지금 0분" }, { value: "1", label: "나섬김 · 3부 · 지금 2분" }]);
  assert.equal(helperOptions(hs, { withClear: true }).at(-1).label, "배정 풀기");
});

test("명부에서 찾은 분 — 목장 글자", () => {
  assert.equal(foundMok({ church_mok: "기쁨-25", group: "기쁨", sub: "25" }), "기쁨-25");
  assert.equal(foundMok({ church_mok: "", group: "기쁨", sub: "25" }), "기쁨-25");
  assert.deepEqual(foundOptions([{ name: "박인도", church_mok: "기쁨-25", position: "집사" }]), [{ value: "0", label: "박인도 · 기쁨-25 · 집사" }]);
});

test("shrinkSize — 긴 변 1600", () => {
  assert.deepEqual(shrinkSize(4000, 3000), { w: 1600, h: 1200 });
  assert.deepEqual(shrinkSize(3000, 4000), { w: 1200, h: 1600 });
  assert.deepEqual(shrinkSize(800, 600), { w: 800, h: 600 });
});

test("checkLine — 앱에서 체크한 것과 날짜", () => {
  assert.equal(checkLine({ checks: { learningOn: null, doneOn: "2026-10-12", classOn: "2026-10-09" } }), "통합교육 10.09 · 수료완료 10.12");
  assert.equal(checkLine({ checks: { learningOn: "2026-10-04", stoppedOn: "2026-10-20" } }), "교육중 10.04 · 교육중단 10.20");
  assert.equal(checkLine({}), "");
});

test("서버가 돌려주는 오류마다 한국말이 있다", () => {
  for (const c of ["not-ready", "bad-parish", "finished", "stopped", "not-target", "has-progress"]) assert.ok(nfWord(c), c);
});

test("등록식 — 기다린 날 수 · 후보 줄 · 파일 이름 · 확정 글", () => {
  assert.equal(waitDays("2026-10-01T03:00:00Z", "2026-10-11"), "교구 배정 뒤 10일");
  assert.equal(waitDays("2026-10-10T16:00:00Z", "2026-10-11"), "오늘 교구 배정");   // 한국 날짜로는 11일
  assert.equal(waitDays(null, "2026-10-11"), "");
  assert.deepEqual(candOptions([{ id: "a", name: "김하늘", parish: "믿음-35", helperName: "이섬김", waitNote: "출장" }, { id: "b", name: "박바다", parish: "소망-07", helperName: "" }]),
    [{ value: "a", label: "김하늘 · 믿음-35 · 섬김이 이섬김", hint: "사정 있음" }, { value: "b", label: "박바다 · 소망-07", hint: "" }]);
  assert.equal(exportName("2026-10-25"), "새가족_등록식_명단_20261025.xlsx");
  const t = confirmText({ count: 3, away: 1, nextNo: "26-201" });
  assert.equal(t.length, 3);
  assert.match(t[0], /3분.*26-201/);
  assert.match(t[1], /못 오심.*1분/);
  assert.equal(confirmText({ count: 2, away: 0, nextNo: "27-001" }).length, 2);
  for (const c of ["already", "empty", "confirmed", "changed"]) assert.ok(nfWord(c), c);
});

test("통계 — 기준은 서버와 같다 · 비율 · 해 고르기 · 엑셀 맨 위에 기준", () => {
  assert.deepEqual(BASIS_OPTIONS.map((o) => o.value), [...NF_BASES]);
  for (const o of BASIS_OPTIONS) { assert.equal(o.label, NF_BASIS_LABEL[o.value]); assert.ok(DONE_LABEL[o.value]); }
  assert.equal(rateText(106, 168), "63%");
  assert.equal(rateText(0, 0), "");
  assert.deepEqual(yearOptions([{ year: 2026 }, { year: 2027 }], 2026, 2027).map((o) => o.value), ["2027", "2026"]);
  assert.deepEqual(yearOptions([], 2026, 2026).map((o) => o.label), ["2026년"]);
  const sh = statsSheet({ basis: "parish", basisLabel: "교구가 배정된 날", today: "2026-10-11", year: 2026,
    years: [{ year: 2026, came: 10, target: 8, done: 5 }], months: [{ ym: "2026-10", came: 10, target: 8, done: 5 }] });
  assert.equal(sh.name, "새가족_통계_parish_20261011.xlsx");
  assert.match(sh.rows[1][0], /세는 기준: 교구가 배정된 날/);
  assert.deepEqual(sh.rows[3], ["해", "오신 분", "수료 대상", "교구 배정"]);
  assert.deepEqual(sh.rows.at(-1), ["10월", 10, 8, 5]);
});

test("cardDeleteAsk — 누구의 카드인지 이름을 보여 주고, 되돌릴 수 없다고 말한다", () => {
  const a = cardDeleteAsk({ people: [{ name: "시험가", certNo: "" }, { name: "시험나", certNo: "" }] });
  assert.equal(a.blocked, false);
  assert.equal(a.title, "이 카드를 지울까요?");
  assert.ok(a.text.includes("시험가, 시험나"), a.text);
  assert.ok(a.text.includes("2분"), a.text);
  assert.ok(a.text.includes("되돌릴 수 없"), a.text);
});

test("cardDeleteAsk — 수료번호를 드린 분이 있으면 지우지 못한다", () => {
  const a = cardDeleteAsk({ people: [{ name: "시험가", certNo: "26-201" }, { name: "시험나" }] });
  assert.equal(a.blocked, true);
  assert.ok(a.text.includes("시험가"), a.text);
  assert.ok(!a.text.includes("시험나"), a.text);
  assert.ok(a.text.includes("수료번호"), a.text);
});

test("카드의 담당 섬김이 — 고른 때만 helper_id 를 보내고, 담당 교역자(pastor)는 없다", () => {
  const f = cardToForm(null, "2026-12-30");
  assert.equal(f.helperId, "");
  assert.ok(!("pastor" in f));
  const filled = { ...f, consent: true, people: [{ ...f.people[0], name: "시험가", target: true }] };
  const a = formToCard(filled, 2026).body;
  assert.ok(!("helper_id" in a) && !("pastor" in a));
  assert.equal(formToCard({ ...filled, helperId: "h1" }, 2026).body.helper_id, "h1");
});

test("cardHelpers — 아직 정할 분이 있는지와, 이미 정해진 섬김이 이름", () => {
  assert.deepEqual(cardHelpers(null), { open: true, names: [] });
  assert.deepEqual(cardHelpers({ people: [{ helperId: "h1", helperName: "섬김갑" }, { helperId: "h1", helperName: "섬김갑" }] }), { open: false, names: ["섬김갑"] });
  assert.deepEqual(cardHelpers({ people: [{ helperId: "h1", helperName: "섬김갑" }, { helperId: "", helperName: "" }] }), { open: true, names: ["섬김갑"] });
});

test("phonesOf — 휴대전화와 집 전화를 있는 것만, 같은 번호는 한 번", () => {
  assert.deepEqual(phonesOf({ phone: "010-0000-0001", tel: "02-000-0000" }), ["010-0000-0001", "02-000-0000"]);
  assert.deepEqual(phonesOf({ phone: "", tel: "02-000-0000" }), ["02-000-0000"]);
  assert.deepEqual(phonesOf({ phone: "010-0000-0001", tel: "010-0000-0001" }), ["010-0000-0001"]);
  assert.deepEqual(phonesOf({}), []);
});

const FC = [
  { id: "a", regDate: "2026-12-28", people: [{ name: "김새롬", helperName: "이섬김" }, { name: "박가족", helperName: "" }], guides: [{ name: "최전도" }] },
  { id: "b", regDate: "2026-11-30", people: [{ name: "정하늘", helperName: "한도움" }], guides: [] },
  { id: "c", regDate: "", people: [], guides: [{ name: "최전도" }] },
];
const ids = (f) => filterCards(FC, f).map((c) => c.id).join("");

test("filterCards — 이름 셋은 모두 맞아야 · 가족 이름도 · 띄어쓰기 무시", () => {
  assert.equal(ids({}), "abc");
  assert.equal(ids({ name: "가족" }), "a");
  assert.equal(ids({ name: " 정 하늘 " }), "b");
  assert.equal(ids({ helper: "도움" }), "b");
  assert.equal(ids({ guide: "최전" }), "ac");
  assert.equal(ids({ guide: "최전", name: "새롬" }), "a");
  assert.equal(ids({ helper: "이섬김", name: "정" }), "");
});

test("filterCards — 기간은 등록일 · 양 끝 포함 · 기간을 고르면 날짜 없는 카드는 뺀다", () => {
  assert.equal(ids({ from: "2026-12-28", to: "2026-12-28" }), "a");
  assert.equal(ids({ from: "2026-11-30" }), "ab");
  assert.equal(ids({ to: "2026-11-30" }), "b");
});

test("periodRange — 전체·이번 달·지난달·올해(해가 바뀌는 1월도)", () => {
  assert.deepEqual(periodRange("all", "2026-12-30"), { from: "", to: "" });
  assert.deepEqual(periodRange("month", "2026-12-30"), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(periodRange("last", "2027-01-05"), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(periodRange("last", "2028-03-01"), { from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual(periodRange("year", "2026-12-30"), { from: "2026-01-01", to: "2026-12-31" });
});

const SC = [
  { id: "a", regDate: "2026-12-06", people: [{ name: "하늘", stage: "class", helperName: "" }], guides: [{ name: "나" }] },
  { id: "b", regDate: "2026-12-27", people: [{ name: "가람", stage: "before", helperName: "다" }], guides: [] },
  { id: "c", regDate: "2026-12-13", people: [{ name: "나래", stage: "info", helperName: "" }, { name: "x", helperName: "가" }], guides: [{ name: "가" }] },
];
const sorted = (key, dir) => sortCards(SC, { key, dir }).map((c) => c.id).join("");

test("sortCards — 카드 단위 · 이름은 본인 · 상태는 단계 차례", () => {
  assert.equal(sorted("date", "asc"), "acb");
  assert.equal(sorted("date", "desc"), "bca");
  assert.equal(sorted("name", "asc"), "bca");
  assert.equal(sorted("name", "desc"), "acb");
  assert.equal(sorted("stage", "asc"), "bac");
});

test("sortCards — 빈칸은 어느 방향이든 맨 아래 · 원래 배열은 그대로", () => {
  assert.equal(sorted("helper", "asc"), "cba");
  assert.equal(sorted("helper", "desc"), "bca");
  assert.equal(sorted("guide", "asc"), "cab");
  assert.equal(sorted("guide", "desc"), "acb");
  assert.equal(SC.map((c) => c.id).join(""), "abc");
});
