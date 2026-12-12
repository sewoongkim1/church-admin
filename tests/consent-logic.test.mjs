// 헌금내역조회동의서 화면(2026-12-11) — 글·셈·엑셀 줄·빼기 확인 글·「총괄만 지우기」 판정 (순수 · 네트워크 없음).
//   node --experimental-strip-types --test tests/consent-logic.test.mjs
// 이름·소속은 꾸민 값만(홍길동 · 김시험 · 이예시 · 믿음 99) — 공개 저장소다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLACE_LABEL, stateText, placeText, checkText, appText, appCellText, multiNote, skipLine, SKIP_HELP, countText, periodText, canWipe, addResultText, removeText, revokeText, sheetRows, fileName, paperBulkText, WIPE_WORD, VIEWER_HELP, viewerAppText, viewerRemoveText, WIPE_WHAT }
  from "../js/menus/election/consent-logic.js";

test("동의한 곳 — 칸 이름 「동의한 곳」 · 값 앱 · 종이 · 아직(설계 §3-3 · 친구 2026-12-11)", () => {
  assert.equal(PLACE_LABEL, "동의한 곳");
  assert.equal(stateText("app"), "앱");
  assert.equal(stateText("paper"), "종이");
  assert.equal(stateText("none"), "아직");
  assert.equal(stateText("???"), "아직");
  assert.equal(placeText("app"), "동의한 곳 : 앱");
  assert.equal(placeText("paper"), "동의한 곳 : 종이");
  assert.equal(placeText("none"), "동의한 곳 : 아직");
});

test("교적 대조 글 — 앱으로 낸 줄만 · 같음/다름/못 찾음", () => {
  assert.equal(checkText("same", "app"), "교적 번호와 같음");
  assert.equal(checkText("diff", "app"), "교적 번호와 다름 — 전화로 확인");
  assert.equal(checkText("none", "app"), "교적에서 확인 못 함");
  assert.equal(checkText("same", "paper"), "");
  assert.equal(checkText("", "app"), "");
});

test("앱 계정 글 — 없는 분은 종이로 챙기라는 뜻", () => {
  assert.equal(appText(true), "앱 계정 있음");
  assert.equal(appText(false), "앱 계정 없음 — 종이로 챙겨 주세요");
});

test("셈 글", () => {
  assert.equal(countText({ all: 10, app: 4, paper: 3, none: 3 }), "전체 10 · 앱 4 · 종이 3 · 아직 3");
  assert.equal(countText(null), "");
});

test("기간 글 — 없음 · 전 · 안 · 후(양 끝 포함)", () => {
  const p = { open: "2026-12-14", close: "2026-12-31" };
  assert.equal(periodText(null, "2026-12-11"), "받는 기간을 아직 정하지 않았어요 — 정하기 전에는 앱에 아무에게도 안 보여요");
  assert.match(periodText(p, "2026-12-11"), /아직 시작 전/);
  assert.match(periodText(p, "2026-12-14"), /받는 중/);
  assert.match(periodText(p, "2026-12-31"), /받는 중/);
  assert.match(periodText(p, "2027-01-01"), /끝났어요/);
});

test("기록 모두 지우기는 총괄(super)만 — election 만으로는 단추를 안 보인다", () => {
  assert.equal(canWipe(["super"]), true);
  assert.equal(canWipe(["election", "super"]), true);
  assert.equal(canWipe(["election"]), false);
  assert.equal(canWipe([]), false);
  assert.equal(canWipe(undefined), false);
  assert.equal(WIPE_WORD, "지움");
});

test("더하기 결과 글 — 더함 · 건너뜀 · 틀린 줄", () => {
  assert.equal(addResultText({ added: 3, skipped: 1, bad: [] }), "3줄 더했어요 · 1줄은 건너뛰었어요(아래에서 확인)");
  assert.equal(addResultText({ added: 0, skipped: 0, bad: [{ line: 2, reason: "x" }] }), "더한 줄이 없어요 · 틀린 줄 1개");
  assert.equal(addResultText({ added: 2, skipped: 0, bad: [{ line: 5, reason: "x" }, { line: 6, reason: "y" }] }), "2줄 더했어요 · 틀린 줄 2개");
  assert.equal(addResultText({ added: 0, skipped: 0, bad: [] }), "더할 줄이 없어요");
});

test("빼기 확인 글 — 동의 기록도 함께 지워진다는 말과 그 쓰임(동의 거두기·번호 고치기) · 「제출 취소」라는 말은 없다", () => {
  assert.equal(removeText({ name: "홍길동", gu: "믿음", mok: "99", state: "app" }),
    "홍길동 (믿음 99) — 이분의 동의 기록(동의한 곳 : 앱)도 함께 지워져요(동의를 거두시거나 번호를 고치실 때 이렇게 지운 뒤 다시 더해요). 되돌릴 수 없어요.");
  assert.equal(removeText({ name: "김시험", gu: "믿음", mok: "98", state: "paper" }),
    "김시험 (믿음 98) — 이분의 동의 기록(동의한 곳 : 종이)도 함께 지워져요(동의를 거두시거나 번호를 고치실 때 이렇게 지운 뒤 다시 더해요). 되돌릴 수 없어요.");
  assert.equal(removeText({ name: "이예시", gu: "믿음", mok: "97", state: "none" }), "이예시 (믿음 97) — 아직 낸 동의 기록은 없어요.");
  for (const s of ["app", "paper", "none"]) assert.ok(!/제출 취소/.test(removeText({ name: "홍길동", gu: "믿음", mok: "99", state: s })), s);   // 「제출 취소」는 없다(친구 2026-12-11)
});

test("엑셀 줄 — 머리글 + 이름·소속·동의한 곳·낸 시각(KST 날짜와 시·분)·입력 번호·교적 대조·앱 계정", () => {
  const rows = [
    { id: 1, name: "홍길동", gu: "믿음", mok: "99", state: "app", at: "2026-12-15T06:25:00Z", phone: "010-1234-5678", phoneCheck: "diff", hasApp: true },
    { id: 2, name: "김시험", gu: "믿음", mok: "98", state: "paper", at: "2026-12-16T00:00:00Z", phone: "", phoneCheck: "", hasApp: false },
    { id: 3, name: "이예시", gu: "믿음", mok: "97", state: "none", at: "", phone: "", phoneCheck: "", hasApp: false },
  ];
  const aoa = sheetRows(rows);
  assert.deepEqual(aoa[0], ["이름", "소속", "동의한 곳", "낸 시각", "입력 번호", "교적 대조", "앱 계정"]);
  assert.deepEqual(aoa[1], ["홍길동", "믿음 99", "앱", "2026.12.15 15:25", "010-1234-5678", "교적 번호와 다름 — 전화로 확인", "있음"]);
  assert.deepEqual(aoa[2], ["김시험", "믿음 98", "종이", "2026.12.16 09:00", "", "", "없음"]);
  assert.deepEqual(aoa[3], ["이예시", "믿음 97", "아직", "", "", "", "없음"]);
});

test("앱 계정 칸 글 · 계정 둘 이상 안내 · 건너뛴 줄 글", () => {
  assert.deepEqual([0, 1, 3].map(appCellText), ["없음", "있음", "있음 · 계정 3"]);
  assert.equal(appText(true, 2), "앱 계정 있음 · 계정 2");
  assert.equal(appText(true, 1), "앱 계정 있음");
  assert.equal(multiNote([{ appAccounts: 1 }]), "");
  assert.match(multiNote([{ appAccounts: 1 }, { appAccounts: 2 }]), /「계정 N」/);
  assert.equal(skipLine({ name: "홍길동", gu: "믿음", mok: "99", why: "listed" }), "이미 명단에 있어요 — 홍길동 믿음 99");
  assert.equal(skipLine({ name: "홍길동", gu: "믿음", mok: "99", why: "repeat" }), "붙여 넣은 글 안에 같은 이름·교구·목장이 또 있어요 — 홍길동 믿음 99");
  assert.match(SKIP_HELP, /홍길동\(권사\)/);
  assert.match(addResultText({ added: 1, skipped: 2, bad: [] }), /2줄은 건너뛰었어요\(아래/);
  assert.equal(sheetRows([{ name: "홍길동", gu: "믿음", mok: "99", state: "none", at: "", phone: "", phoneCheck: "", hasApp: true, appAccounts: 2 }])[1][6], "있음 · 계정 2");
});

test("파일 이름", () => {
  assert.equal(fileName("2026-12-20"), "헌금내역조회동의_2026-12-20.xlsx");
});

test("종이 일괄 등록 결과 글", () => {
  const r = { marked: 2, already: 1, appDone: 1, notListed: [{ name: "홍길동", gu: "믿음", mok: "99" }, { name: "김시험", gu: "믿음", mok: "98" }], bad: [{ line: 3 }] };
  assert.equal(paperBulkText(r), "종이로 표시 2 · 이미 종이 1 · 앱으로 동의해 그대로 둠 1 · 명단에 없음 2(홍길동 믿음 99, 김시험 믿음 98) · 틀린 줄 1");
  assert.equal(paperBulkText({ marked: 0, already: 0, appDone: 0, notListed: [], bad: [] }), "종이로 표시 0");
  const many = Array.from({ length: 7 }, (_, i) => ({ name: `가${i}`, gu: "믿음", mok: "1" }));
  assert.match(paperBulkText({ marked: 0, notListed: many }), /명단에 없음 7\(.*가4 믿음 1 외\)/);
});

test("revokeText — 동의 취소 확인 글(명단에는 남고 다시 내실 수 있다 · 번호를 고칠 때도)", () => {
  assert.equal(revokeText({ name: "홍길동", gu: "믿음", mok: "99", state: "app" }),
    "홍길동 (믿음 99) — 앱으로 낸 동의를 취소해요. 명단에는 그대로 남아, 이분 앱에 다시 빈 동의서가 보이고 다시 내실 수 있어요(전화번호를 고치실 때도 이렇게 해요). 되돌릴 수 없어요.");
});

test("📋 앱에서 현황을 볼 분(2026-12-12) — 안내 · 앱 계정 글 · 빼기 확인 글 · 지우기 글에 볼 분도", () => {
  for (const w of ["「📋 헌금내역조회동의서 현황」", "교회 생활 확인 번호", "이름", "교구-목장", "동의일", "동의한 곳", "전화번호", "보이지 않아요", "기록 모두 지우기"]) {
    assert.ok(VIEWER_HELP.includes(w), "안내에 「" + w + "」가 없다");
  }
  assert.equal(viewerAppText(1), "앱 계정 있음");
  assert.equal(viewerAppText(2), "앱 계정 있음 · 계정 2");
  assert.ok(viewerAppText(0).startsWith("앱 계정 없음") && viewerAppText(0).includes("볼 수 없어요"), "계정이 없으면 앱에서 못 본다는 것을 알린다");
  assert.equal(viewerRemoveText({ name: "이예시", gu: "믿음", mok: "97" }), "이예시 (믿음 97) — 이분 앱에서 「📋 헌금내역조회동의서 현황」 단추가 사라져요. 명단과 동의 기록은 그대로예요.");
  assert.equal(WIPE_WHAT, "명단 · 동의 기록 · 받는 기간 · 앱에서 현황을 볼 분");
});
