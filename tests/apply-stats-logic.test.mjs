// 📈 2027 신청 분석(2026-11-30) — 화면 논리(js/menus/ministry/apply-stats-logic.js · 순수) · preflight 가 돈다.
//   서버 응답은 진짜 buildApplyStats 로 만든다 — 서버와 화면의 칸 이름이 어긋나면 여기서 잡힌다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApplyStats, NO_GU as SERVER_NO_GU, BASE_LABEL } from "../supabase/functions/church-admin/apply-stats.ts";
import { TABS, INSIGHT_MIN, NO_DIR, NO_GU, pctText, barWidth, summaryCards, carryNote, insightLines, howLines, dayRows, teamBadge,
  cellTitle, statusShort, peopleLine } from "../js/menus/ministry/apply-stats-logic.js";

const P = (id, o = {}) => ({ person_id: id, name: "교인" + id, position: "", position_detail: "", gender: "", age: 50, kind2: "장년",
  mok1: "화평", mok3: "화평-20", ...o });
const O = (id, o = {}) => ({ id, status: "신청완료", source: "app", created_at: "2026-12-03T01:00:00Z", committee: "예배위원회", team: "찬양팀",
  name: "신청" + id, who: "화평 20목장", tester: false, person_id: null, ...o });
const IN = (o = {}) => ({ year: 2027, orders: [], people: [], served2026: [], catalog: [], sourceDate: "2026-11-30", now: "2026-12-05T00:00:00Z", ...o });
const many = (n, from, o) => Array.from({ length: n }, (_, i) => P(from + i, o));

test("서버와 같은 글자 · 탭 다섯", () => {
  assert.equal(NO_GU, SERVER_NO_GU);
  assert.deepEqual(TABS.map(([k]) => k), ["pos", "gu", "team", "demo", "day"]);
  assert.equal(INSIGHT_MIN, 30);
});

test("신청률 글 · 막대 폭", () => {
  assert.equal(pctText(1, 3), "33.3%");
  assert.equal(pctText(0, 0), "—");
  assert.equal(barWidth(5, 4), 100);
  assert.equal(barWidth(0, 0), 0);
});

test("요약 카드 — 2026 아직 안 함 카드는 수가 있을 때만 누른다 · 못 맞춘 신청이 있으면 한 줄", () => {
  const d = buildApplyStats(IN({ people: [P(1), P(2)], orders: [O(1, { person_id: 1 }), O(2, { name: "x", who: "y" })],
    served2026: [{ person_id: 1, committee: "a", team: "b" }, { person_id: 2, committee: "a", team: "b" }] }));
  const c = summaryCards(d);
  assert.deepEqual(c.map((x) => x.key), ["applicants", "status", "unlinked", "carry"]);
  assert.deepEqual([c[0].value, c[0].sub], ["2분", "건수 2건"]);
  assert.equal(c[1].value, "신청 2 · 접수 0 · 임명 0");
  assert.deepEqual([c[3].value, c[3].act], ["1분", true]);
  assert.equal(c[3].sub, "2026에 섬기신 2분 중 50%");
  assert.equal(carryNote(d), "교적 못 맞춘 신청 1건이 있어 이 수가 실제보다 많을 수 있어요");
});

test("요약 카드 — 명부가 없으면 2026 칸은 「—」 · 누르지 않는다", () => {
  const d = buildApplyStats(IN({ people: null, orders: [O(1)] }));
  const c = summaryCards(d)[3];
  assert.deepEqual([c.value, c.sub, !!c.act], ["—", NO_DIR, false]);
  assert.equal(carryNote(d), "");
});

test("요약 카드 — 2026 섬긴 분이 0명이면 「없어요」 · 누르지 않는다", () => {
  const d = buildApplyStats(IN({ people: [P(1)], orders: [O(1, { person_id: 1 })], served2026: [] }));
  const c = summaryCards(d)[3];
  assert.deepEqual([c.value, c.sub, c.act], ["0분", "2026에 섬기신 분이 없어요", false]);
});

test("한눈에 — 분모 30 미만 · 직분 없음 · 교구 없음은 빼고, 뽑을 것이 없으면 줄이 없다", () => {
  const people = [...many(30, 1, { position: "안수집사", position_detail: "시무안수집사", mok1: "믿음" }),
    ...many(30, 101, { position: "권사", position_detail: "시무권사", mok1: "소망" }),
    ...many(5, 201, { position: "장로", position_detail: "시무장로", mok1: "사랑" })];
  const d = buildApplyStats(IN({ people, orders: [O(1, { person_id: 101 }), O(2, { person_id: 102 }), O(3, { person_id: 1 })],
    catalog: [{ committee: "예배위원회", group_name: "", team: "안내팀", kind: "apply", capacity_note: "" }] }));
  assert.deepEqual(insightLines(d), ["신청률이 가장 낮은 직분: 시무안수집사 3.3% (1/30분)", "아직 신청이 없는 팀: 1곳",
    "신청률이 가장 높은 교구: 소망 6.7%"]);
  assert.deepEqual(insightLines(buildApplyStats(IN({ people: [P(1)] }))), []);
});

test("한눈에 — 직분 없음 · 교구 없음이 분모가 커도 뽑히지 않는다", () => {
  // 교구 없음(mok1 "")이 가장 높은 신청률(10/30) · 직분 없음은 이름 있는 교구 안에서 0% — 거르지 않으면 맨 위/맨 아래로 뽑힌다
  const people = [...many(30, 1, { position: "", position_detail: "", mok1: "믿음" }),
    ...many(30, 101, { position: "안수집사", position_detail: "시무안수집사", mok1: "" }),
    ...many(30, 201, { position: "권사", position_detail: "시무권사", mok1: "소망" })];
  const d = buildApplyStats(IN({ people, orders: [...Array.from({ length: 10 }, (_, i) => O(i + 1, { person_id: 101 + i })), O(50, { person_id: 201 })] }));
  const lines = insightLines(d);
  assert.ok(lines.length > 0);
  assert.ok(!lines.some((l) => l.includes("직분 없음") || l.includes("교구 없음")), lines.join(" / "));
});

test("한눈에 — 1/30 과 2/61 은 둘 다 3.3% 로 보이지만 가장 낮은 것은 2/61", () => {
  const people = [...many(30, 1, { position: "안수집사", position_detail: "시무안수집사", mok1: "믿음" }),
    ...many(61, 101, { position: "권사", position_detail: "시무권사", mok1: "믿음" })];
  const d = buildApplyStats(IN({ people, orders: [O(1, { person_id: 1 }), O(2, { person_id: 101 }), O(3, { person_id: 102 })] }));
  assert.ok(insightLines(d)[0].startsWith("신청률이 가장 낮은 직분: 시무권사 3.3% (2/61분)"), insightLines(d)[0]);
});

test("셈 — 첫 줄은 분모 · 뺀 것 · 분모 밖은 있을 때만 · 기준 시각은 한국 시각", () => {
  const d = buildApplyStats(IN({ people: [P(1), P(2, { kind2: "학생" })],
    orders: [O(1, { person_id: 2 }), O(2, { status: "취소" }), O(3, { tester: true })] }));
  const h = howLines(d);
  assert.equal(h[0], `분모: ${BASE_LABEL} 1분 — 신청률 = 그 칸에서 신청한 분 ÷ 그 칸의 교인 수`);
  assert.ok(h.includes("뺀 것: 취소·미채택 1건 · 🧪 시험 참여자의 앱 신청 1건(종이 명단 줄은 셈)"));
  assert.ok(h.includes("분모 밖(교회학교·학생 또는 명부에 없음) 신청 1분은 직분·교구·나이·등록년 칸에서 뺐어요"));
  assert.ok(h.includes("교인명부 기준일 2026-11-30"));
  assert.ok(h.some((l) => l.startsWith("2026 섬김 카드는") && l.includes("직분 표의")));
  assert.ok(h.includes("기준 시각 2026-12-05 09:00 (한국 시각)"));
  assert.equal(howLines(buildApplyStats(IN({ people: null })))[0], "분모: " + NO_DIR);
  assert.ok(!howLines(buildApplyStats(IN({ people: [P(1)], now: "x" }))).some((l) => l.startsWith("기준 시각")));
});

test("날짜 줄 · 팀 표시 · 창 제목 · 상태 줄임 · 명단 한 줄", () => {
  assert.deepEqual(dayRows([{ day: "2026-12-03", app: 1, paper: 1, cumApp: 1, cumPaper: 1 }, { day: "2026-12-04", app: 2, paper: 0, cumApp: 3, cumPaper: 1 }]),
    [{ day: "12/03", add: 2, app: 1, paper: 1, cum: 2, wApp: 25, wPaper: 25 }, { day: "12/04", add: 2, app: 2, paper: 0, cum: 4, wApp: 75, wPaper: 25 }]);
  assert.deepEqual(dayRows([]), []);
  assert.equal(teamBadge({ kind: "appoint", empty: false }), "임명직");
  assert.equal(teamBadge({ kind: "apply", empty: true }), "빈자리");
  assert.equal(teamBadge({ kind: "apply", empty: false }), "");
  assert.equal(cellTitle("team", "예배위원회|찬양팀"), "팀 · 찬양팀");
  assert.equal(cellTitle("posDetail", "시무권사"), "직분 · 시무권사");
  assert.equal(cellTitle("age", "50대"), "연령대 · 50대");
  assert.equal(statusShort("임명확정"), "임명");
  assert.deepEqual(peopleLine({ name: "가", who: "화평 20목장", posDetail: "시무권사",
    teams: [{ committee: "a", team: "찬양팀", status: "신청완료" }, { committee: "a", team: "성가대", status: "임명확정" }] }),
    { sub: "화평 20목장 · 시무권사", extra: "찬양팀(신청) · 성가대(임명)" });
  assert.deepEqual(peopleLine({ name: "나", who: "기쁨 3목장", served: [{ committee: "a", team: "안내팀" }] }),
    { sub: "기쁨 3목장", extra: "2026: 안내팀" });
  assert.deepEqual(peopleLine({ name: "다", who: "기쁨 3목장", served: [] }), { sub: "기쁨 3목장", extra: "" });
  assert.deepEqual(peopleLine({ name: "라", who: "기쁨 3목장", teams: [] }), { sub: "기쁨 3목장", extra: "" });
});
