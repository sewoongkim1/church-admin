import { test } from "node:test";
import assert from "node:assert/strict";
import { whoShort, label, guOf, mokOf, filterRows, csvText, XLSX_HEAD, mokCell, xlsxAoa } from "../js/menus/ministry/appointed.js";

const R = (o) => ({ name: "", who: "", committee: "", team: "", option: "", at: "", decided_at: null, source: "app", ...o });

test("사람은 「김세웅-화평20」 한 가지 꼴", () => {
  assert.equal(whoShort("화평 20목장"), "화평20");
  assert.equal(whoShort("유년부 3학년"), "유년부3학년");
  assert.equal(label(R({ name: "김세웅", who: "화평 20목장" })), "김세웅-화평20");
  assert.equal(label(R({ who: "화평 20목장" })), "이름 없음-화평20");
});

test("교구·목장 뽑기", () => {
  assert.equal(guOf(R({ who: "화평 20목장" })), "화평");
  assert.equal(guOf(R({ who: "" })), "그 밖");
  assert.equal(mokOf(R({ who: "화평 20목장" })), 20);
  assert.equal(mokOf(R({ who: "화평 남성목장" })), 9999);
});

test("찾기는 이름·소속·사역팀·부서·표시 어디에 걸려도", () => {
  const rows = [R({ name: "김세웅", who: "화평 20목장", committee: "찬양부", team: "할렐루야찬양대" }),
                R({ name: "이영희", who: "믿음 3목장", committee: "전도부", team: "행복전도대" })];
  assert.equal(filterRows(rows, "").length, 2);
  assert.equal(filterRows(rows, "할렐").length, 1);
  assert.equal(filterRows(rows, "믿음").length, 1);
  assert.equal(filterRows(rows, "김세웅-화평20").length, 1);
  assert.equal(filterRows(rows, "전도").length, 1);
});

test("CSV — BOM · 머리글 · 따옴표 이스케이프 · 부서→사역팀→이름 차례 · 종이/앱", () => {
  const csv = csvText([
    R({ name: "이영희", who: "믿음 3목장", committee: "전도부", team: "행복전도대", at: "2026-09-17", decided_at: "2026-09-18T01:00:00Z", source: "paper" }),
    R({ name: '김"세웅', who: "화평 20목장", committee: "찬양부", team: "할렐루야찬양대", option: "1부", at: "2026-09-16" }),
  ]);
  assert.ok(csv.startsWith("﻿"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines[0], '"표시","이름","소속","직분","교구","부서","사역팀","하위 선택","신청일","임명일","들어온 길"');
  assert.ok(lines[1].startsWith('"이영희-믿음3","이영희"'));          // 가나다: 전도부(ㅈ)가 찬양부(ㅊ)보다 먼저
  assert.ok(lines[1].endsWith('"2026-09-17","2026-09-18","종이"'));   // 임명일은 한국 날짜
  assert.ok(lines[2].startsWith('"김""세웅-화평20","김""세웅"'));     // 따옴표는 두 번
  assert.ok(lines[2].endsWith('"2026-09-16","","앱"'));
});

test("직분(2026-10-25) — CSV 에 한 칸 · 신청에 든 직분이 먼저, 없으면 교적의 직분 · 찾기에도 걸린다", () => {
  const rows = [
    R({ name: "가", who: "화평 20목장", committee: "A", team: "x", position: "집사", churchPosition: "권사" }),
    R({ name: "나", who: "화평 21목장", committee: "A", team: "y", churchPosition: "안수집사" }),
    R({ name: "다", who: "화평 22목장", committee: "A", team: "z" }),
  ];
  const lines = csvText(rows).slice(1).split("\r\n");
  const col = (i) => lines[i].split('","')[3];
  assert.equal(col(1), "집사");      // 신청에 든 것이 먼저
  assert.equal(col(2), "안수집사");  // 없으면 교적의 직분
  assert.equal(col(3), "");          // 둘 다 없으면 빈 칸
  assert.deepEqual(filterRows(rows, "안수집사").map((r) => r.name), ["나"]);
});

test("📊 엑셀(2026-11-30 친구) — 부서·팀명·이름·직분·교구·목장·임명일 · 부서→팀→이름 차례 · 목장은 「교구-두 자리」(화평-01 · 남성 목장은 화평-남성)", () => {
  assert.deepEqual(XLSX_HEAD, ["부서", "팀명", "이름", "직분", "교구", "목장", "임명일"]);
  assert.equal(mokCell("화평 20목장"), "화평-20");
  assert.equal(mokCell("화평 1목장"), "화평-01");
  assert.equal(mokCell("화평 남성목장"), "화평-남성");
  assert.equal(mokCell("소망 남성1"), "소망-남성1");
  assert.equal(mokCell("화평"), "");
  assert.equal(mokCell(""), "");
  const aoa = xlsxAoa([
    R({ name: "나교인", who: "믿음 3목장", committee: "전도부", team: "행복전도대", position: "권사", decided_at: "2026-11-28T16:30:00Z" }),
    R({ name: "가교인", who: "화평 20목장", committee: "전도부", team: "행복전도대", churchPosition: "집사", decided_at: "2026-11-29T01:00:00Z" }),
    R({ name: "다교인", who: "소망 남성1", committee: "감사위원회", team: "감사위원회", decided_at: null }),
  ]);
  assert.deepEqual(aoa[0], XLSX_HEAD);
  assert.deepEqual(aoa.slice(1), [
    ["감사위원회", "감사위원회", "다교인", "", "소망", "소망-남성1", ""],
    ["전도부", "행복전도대", "가교인", "집사", "화평", "화평-20", "(11/29)"],
    ["전도부", "행복전도대", "나교인", "권사", "믿음", "믿음-03", "(11/29)"],
  ]);
});

test("📊 엑셀 임명일은 「(월/일)」 꼴(2026-12-05 친구 「(12/19) 이런 형식으로」) — 한국 날짜 · 앞 0 없음 · 없으면 빈칸", () => {
  const day = (iso) => xlsxAoa([R({ name: "가", decided_at: iso })])[1][6];
  assert.equal(day("2026-12-19T03:00:00Z"), "(12/19)");
  assert.equal(day("2026-12-18T15:00:00Z"), "(12/19)");   // 한국 0시 = 전날 15시(UTC)
  assert.equal(day("2027-01-04T20:00:00Z"), "(1/5)");
  assert.equal(day(null), "");
  assert.equal(day("엉뚱한 값"), "");
});
