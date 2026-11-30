// 📈 2027 신청 분석(2026-11-30) — 세는 규칙 · 명단 고르기(apply-stats.ts · 순수) · preflight 가 돈다.
//   설계 성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §2·§4. 재료는 손으로 만든 가짜(이름은 「교인1」·「가」 꼴).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApplyStats, pickApplyPeople, peopleReqError, teamKey, ageKey, sexKey, AGE_KEYS, NO_GU, BASE_LABEL, regKey, NO_REG } from "../supabase/functions/church-admin/apply-stats.ts";

const P = (id, o = {}) => ({ person_id: id, name: "교인" + id, position: "", position_detail: "", gender: "", age: 50, kind2: "장년",
  mok1: "화평", mok3: "화평-20", ...o });
const O = (id, o = {}) => ({ id, status: "신청완료", source: "app", created_at: "2026-12-03T01:00:00Z", committee: "예배위원회", team: "찬양팀",
  name: "신청" + id, who: "화평 20목장", tester: false, person_id: null, ...o });
const T = (committee, team, kind = "apply", o = {}) => ({ committee, group_name: "", team, kind, capacity_note: "", ...o });
const base = (o = {}) => ({ year: 2027, orders: [], people: [], served2026: [], catalog: [], sourceDate: "2026-11-30", now: "2026-12-05T00:00:00Z", ...o });

test("신청한 분은 사람 기준 — 취소·미채택·시험 참여자는 빼고, 상태는 건 기준으로 따로", () => {
  const d = buildApplyStats(base({
    people: [P(1), P(2)],
    orders: [O(1, { person_id: 1 }), O(2, { person_id: 1, team: "성가대", status: "접수완료" }), O(3, { person_id: 2, status: "임명확정" }),
      O(4, { person_id: 2, status: "취소" }), O(5, { status: "미채택" }), O(6, { person_id: 2, tester: true }),
      O(7, { name: "못맞춤", who: "기쁨 3목장" }), O(8, { name: "못맞춤", who: "기쁨 3목장", team: "성가대" })],
  }));
  assert.equal(d.summary.applicants, 3);          // 교인1 · 교인2 · 못맞춤 한 분
  assert.equal(d.summary.rows, 5);                // 1·2·3·7·8
  assert.deepEqual(d.summary.status, { apply: 3, accept: 1, appoint: 1 });
  assert.equal(d.summary.unlinked, 1);
  assert.equal(d.summary.unlinkedRows, 2);
  assert.equal(d.summary.dropped, 2);
  assert.equal(d.summary.testerRows, 1);
});

test("분모는 장년 — 교회학교·학생은 빼고, 그 신청은 분모 밖으로 센다 · 직분은 큰 묶음 › 세부", () => {
  const d = buildApplyStats(base({
    people: [P(1, { position: "권사", position_detail: "시무권사" }), P(2, { position: "권사", position_detail: "은퇴권사" }),
      P(3, { kind2: "교회학교" }), P(4, { position: "-" })],
    orders: [O(1, { person_id: 1 }), O(2, { person_id: 3 })],
  }));
  assert.equal(d.summary.base, 3);
  assert.equal(d.summary.outsideBase, 1);
  assert.equal(d.baseLabel, BASE_LABEL);
  const kw = d.positions.find((g) => g.key === "권사");
  assert.deepEqual([kw.base, kw.applied], [2, 1]);
  assert.deepEqual(kw.details.map((c) => [c.key, c.base, c.applied]), [["시무권사", 1, 1], ["은퇴권사", 1, 0]]);
  assert.deepEqual(d.positions.map((g) => g.key), ["권사", "직분 없음"]);   // 사람 없는 묶음은 빼고, 정한 차례로
});

test("연령대·성별·교구 — 경계와 차례", () => {
  assert.deepEqual([29, 30, 39.5, 79, 80, null, -1, ""].map(ageKey),
    ["20대 이하", "30대", "30대", "70대", "80대 이상", "나이 모름", "나이 모름", "나이 모름"]);
  assert.deepEqual(["남", "남자", "여", "여자", "", "?"].map(sexKey), ["남", "남", "여", "여", "모름", "모름"]);
  assert.equal(AGE_KEYS.length, 8);
  const d = buildApplyStats(base({
    people: [P(1, { mok1: "기쁨" }), P(2, { mok1: "믿음" }), P(3, { mok1: "" }), P(4, { mok1: "청년" }), P(5, { mok1: "청년" })],
    orders: [O(1, { person_id: 2 })],
  }));
  assert.deepEqual(d.gus.map((c) => c.key), ["믿음", "기쁨", "청년", NO_GU]);   // 교회 정한 차례 → 그 밖(많은 순) → 교구 없음
  assert.deepEqual(d.gus[0], { key: "믿음", base: 1, applied: 1, served: 0 });
  assert.deepEqual(d.ages.map((c) => c.key), ["50대"]);
  assert.deepEqual(d.sexes.map((c) => c.key), ["모름"]);
});

test("2026 이어 섬김 — 명부에 있는 분만 · 사람 기준 · 직분 칸에도", () => {
  const d = buildApplyStats(base({
    people: [P(1, { position: "안수집사", position_detail: "시무안수집사" }), P(2, { position: "안수집사", position_detail: "시무안수집사" }), P(3)],
    served2026: [{ person_id: 1, committee: "a", team: "x" }, { person_id: 1, committee: "a", team: "y" },
      { person_id: 2, committee: "a", team: "x" }, { person_id: 99, committee: "a", team: "x" }],
    orders: [O(1, { person_id: 1 })],
  }));
  assert.deepEqual(d.summary.carry, { served: 2, applied: 1, notyet: 1 });
  assert.equal(d.positions.find((x) => x.key === "안수집사").served, 2);
});

test("사역별 — 카탈로그 차례 · 빈자리는 신청직만 · 목록에 없는 팀 · 몰린 팀", () => {
  const d = buildApplyStats(base({
    catalog: [T("예배위원회", "찬양팀"), T("예배위원회", "안내팀"), T("교육위원회", "교사", "appoint", { capacity_note: "열 명" })],
    orders: [O(1), O(2, { status: "접수완료" }), O(3, { team: "없는팀" })],
  }));
  assert.deepEqual(d.teams.committees.map((g) => [g.committee, g.teams.map((x) => [x.team, x.total, x.empty, x.kind])]),
    [["예배위원회", [["찬양팀", 2, false, "apply"], ["안내팀", 0, true, "apply"]]], ["교육위원회", [["교사", 0, false, "appoint"]]]]);
  assert.equal(d.teams.committees[1].teams[0].capacity, "열 명");
  assert.equal(buildApplyStats(base({ catalog: [T("교육위원회", "교사", "appoint", { capacity_note: "열 명<br>이상" })] })).teams.committees[0].teams[0].capacity, "열 명 이상");
  assert.equal(d.teams.emptyCount, 1);
  assert.deepEqual(d.teams.unknown.map((x) => [x.committee, x.team, x.total]), [["예배위원회", "없는팀", 1]]);
  assert.deepEqual(d.teams.top.map((x) => [x.team, x.total]), [["찬양팀", 2], ["없는팀", 1]]);
  const ch = d.teams.committees[0].teams[0];
  assert.deepEqual([ch.apply, ch.accept, ch.appoint], [1, 1, 0]);
});

test("날짜별 — 한국 날짜 · 앱/종이 · 누적", () => {
  const d = buildApplyStats(base({ orders: [
    O(1, { created_at: "2026-12-02T16:00:00Z" }),                    // 한국 12-03 01:00
    O(2, { created_at: "2026-12-03T14:59:00Z", source: "paper" }),   // 한국 12-03 23:59
    O(3, { created_at: "2026-12-04T00:00:00Z" }),                    // 한국 12-04 09:00
  ] }));
  assert.deepEqual(d.days, [{ day: "2026-12-03", app: 1, paper: 1, cumApp: 1, cumPaper: 1 },
    { day: "2026-12-04", app: 1, paper: 0, cumApp: 2, cumPaper: 1 }]);
});

test("교인명부가 없으면 직분·교구·나이·성별·2026 은 null — 사역·날짜·상태는 그대로", () => {
  const d = buildApplyStats(base({ people: null, orders: [O(1, { person_id: 5 })], catalog: [T("예배위원회", "찬양팀")] }));
  assert.equal(d.positions, null); assert.equal(d.gus, null); assert.equal(d.ages, null); assert.equal(d.sexes, null);
  assert.equal(d.summary.base, null); assert.equal(d.summary.outsideBase, null); assert.equal(d.summary.carry, null);
  assert.equal(d.teams.committees[0].teams[0].total, 1);
  assert.equal(d.summary.applicants, 1);
});

test("수만 — 응답 어디에도 이름·교인ID 가 없다", () => {
  const d = buildApplyStats(base({ people: [P(4321, { name: "가나다" })], orders: [O(1, { person_id: 4321, name: "가나다" })],
    served2026: [{ person_id: 4321, committee: "a", team: "b" }] }));
  const s = JSON.stringify(d);
  assert.ok(!s.includes("가나다"));
  assert.ok(!s.includes("4321"));
});

const world = () => base({
  people: [P(1, { name: "가", position: "권사", position_detail: "시무권사" }),
    P(2, { name: "나", position: "권사", position_detail: "시무권사", mok1: "기쁨", mok3: "기쁨-3" }),
    P(3, { name: "다", kind2: "학생", position: "권사", position_detail: "시무권사" })],
  orders: [O(1, { person_id: 1, team: "찬양팀" }), O(2, { person_id: 1, team: "성가대", status: "임명확정" }),
    O(3, { name: "라", who: "소망 2목장", team: "찬양팀" })],
  served2026: [{ person_id: 2, committee: "예배위원회", team: "안내팀" }, { person_id: 2, committee: "예배위원회", team: "안내팀" },
    { person_id: 1, committee: "x", team: "y" }],
});

test("명단 — 신청한 분(사역 담당자도) · 칸 지도 밖의 값은 없다", () => {
  const r = pickApplyPeople(world(), { axis: "posDetail", value: "시무권사", which: "applied" }, false);
  assert.deepEqual(r, { ok: true, list: [{ name: "가", who: "화평 20목장", posDetail: "시무권사",
    teams: [{ committee: "예배위원회", team: "찬양팀", status: "신청완료" }, { committee: "예배위원회", team: "성가대", status: "임명확정" }] }] });
});

test("명단 — 아직 안 한 분은 총괄만(super-only) · 아이는 분모 밖이라 안 나온다", () => {
  assert.deepEqual(pickApplyPeople(world(), { axis: "pos", value: "권사", which: "notyet" }, false), { ok: false, error: "super-only" });
  assert.deepEqual(pickApplyPeople(world(), { axis: "pos", value: "권사", which: "notyet" }, true),
    { ok: true, list: [{ name: "나", who: "기쁨 3목장", posDetail: "시무권사" }] });
});

test("명단 — 2026 섬김 · 아직 안 함은 사역 담당자도 · 2026 사역은 겹치지 않게", () => {
  assert.deepEqual(pickApplyPeople(world(), { axis: "carry2026", value: "", which: "notyet" }, false),
    { ok: true, list: [{ name: "나", who: "기쁨 3목장", served: [{ committee: "예배위원회", team: "안내팀" }] }] });
});

test("명단 — 팀: 교적과 안 이어진 신청도 신청서의 이름·소속으로 · who → 이름 차례", () => {
  const r = pickApplyPeople(world(), { axis: "team", value: teamKey("예배위원회", "찬양팀"), which: "applied" }, false);
  assert.deepEqual(r.list.map((x) => [x.name, x.who, x.posDetail]), [["라", "소망 2목장", ""], ["가", "화평 20목장", "시무권사"]]);
});

test("명단 — 잘못된 요청 · 명부 없음 · 응답에 교인ID 없음", () => {
  const q = (req, s = true) => peopleReqError(req, s);
  assert.equal(q({ axis: "nope", value: "x", which: "applied" }), "bad-request");
  assert.equal(q({ axis: "team", value: "a|b", which: "notyet" }), "bad-request");
  assert.equal(q({ axis: "carry2026", value: "", which: "applied" }), "bad-request");
  assert.equal(q({ axis: "pos", value: "", which: "applied" }), "bad-request");
  assert.equal(q({ axis: "pos", value: "x".repeat(201), which: "applied" }), "bad-request");
  assert.equal(q({ axis: "gu", value: "화평", which: "notyet" }, false), "super-only");
  assert.equal(q({ axis: "carry2026", value: "", which: "notyet" }, false), null);
  assert.equal(q({ axis: "age", value: "50대", which: "applied" }, false), "super-only");
  assert.equal(q({ axis: "sex", value: "남", which: "applied" }, false), "super-only");
  assert.equal(q({ axis: "age", value: "50대", which: "notyet" }, false), "super-only");
  assert.equal(q({ axis: "age", value: "50대", which: "applied" }, true), null);
  assert.equal(q({ axis: "sex", value: "남", which: "applied" }, true), null);
  assert.equal(q({ axis: "pos", value: "권사", which: " notyet " }, false), "super-only");
  assert.equal(q({ axis: "pos", value: "권사", which: "NOTYET" }, false), "bad-request");
  const noDir = { ...world(), people: null };
  assert.deepEqual(pickApplyPeople(noDir, { axis: "pos", value: "권사", which: "applied" }, true), { ok: false, error: "no-directory" });
  assert.equal(pickApplyPeople(noDir, { axis: "team", value: teamKey("예배위원회", "찬양팀"), which: "applied" }, false).ok, true);
  const all = JSON.stringify([
    pickApplyPeople(world(), { axis: "pos", value: "권사", which: "applied" }, true),
    pickApplyPeople(world(), { axis: "pos", value: "권사", which: "notyet" }, true),
    pickApplyPeople(world(), { axis: "carry2026", value: "", which: "notyet" }, true)]);
  assert.ok(!/person_id|user_id|phone|birth/.test(all));
});

test("시험 참여자 — 앱으로 낸 시험 신청만 빼고, 종이 명단 줄은 진짜 임명이라 센다(친구 2026-11-30 · 23건이 모두 종이였다)", () => {
  const d = buildApplyStats(base({
    people: [P(1), P(2)],
    orders: [O(1, { person_id: 1, tester: true, source: "paper", status: "임명확정" }), O(2, { person_id: 2, tester: true, source: "app" })],
  }));
  assert.equal(d.summary.applicants, 1);
  assert.equal(d.summary.rows, 1);
  assert.deepEqual(d.summary.status, { apply: 0, accept: 0, appoint: 1 });
  assert.equal(d.summary.testerRows, 1);
});

test("등록년 — 2019년 이전은 하나로 · 그 뒤는 해마다 최근이 위 · 등록일 없으면 맨 끝 · 명단은 총괄만", () => {
  assert.deepEqual([2026, 2020, 2019, 1995, null, "", 0].map(regKey), ["2026년", "2020년", "2019년 이전", "2019년 이전", NO_REG, NO_REG, NO_REG]);
  const d = buildApplyStats(base({
    people: [P(1, { reg_year: 2024 }), P(2, { reg_year: 2026 }), P(3, { reg_year: 2005 }), P(4), P(5, { reg_year: 2024 })],
    orders: [O(1, { person_id: 1 }), O(2, { person_id: 3 })],
  }));
  assert.deepEqual(d.regs.map((c) => [c.key, c.base, c.applied]), [["2026년", 1, 0], ["2024년", 2, 1], ["2019년 이전", 1, 1], [NO_REG, 1, 0]]);
  assert.equal(peopleReqError({ axis: "reg", value: "2024년", which: "applied" }, false), "super-only");
  assert.equal(peopleReqError({ axis: "reg", value: "2024년", which: "applied" }, true), null);
  const r = pickApplyPeople(base({ people: [P(1, { reg_year: 2024 }), P(2, { reg_year: 2026 })], orders: [O(1, { person_id: 1 })] }),
    { axis: "reg", value: "2024년", which: "applied" }, true);
  assert.equal(r.ok, true); assert.deepEqual(r.list.map((x) => x.name), ["교인1"]);
  assert.equal(buildApplyStats(base({ people: null })).regs, null);
});
