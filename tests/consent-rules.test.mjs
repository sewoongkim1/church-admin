// 헌금내역조회동의서(2026-12-11) — 붙여 넣은 명단 나누기 · 받는 기간 검사 (순수 규칙).
//   node --experimental-strip-types --test tests/consent-rules.test.mjs
// 이름·소속은 꾸민 값만(홍길동 · 김시험 · 이예시 · 믿음교구 99목장) — 공개 저장소다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePaste, periodOk, OC_MAX_ADD } from "../supabase/functions/church-admin/consent-rules.ts";

test("탭으로 나뉜 세 칸 — 성명·교구·목장", () => {
  const r = parsePaste("홍길동\t믿음교구\t99목장\n김시험\t믿음\t98");
  assert.deepEqual(r.rows, [
    { name: "홍길동", gu: "믿음교구", mok: "99목장" },
    { name: "김시험", gu: "믿음", mok: "98" },
  ]);
  assert.deepEqual(r.bad, []);
});

test("빈 줄은 건너뛴다 · 줄바꿈이 \\r\\n 이어도 · 칸 앞뒤 띄어쓰기는 뗀다", () => {
  const r = parsePaste("\r\n  홍길동 \t 믿음 \t 99 \r\n\r\n");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99" }]);
  assert.deepEqual(r.bad, []);
});

test("머리글 — 첫 칸이 정확히 「성명」이나 「이름」인 줄만 건너뛴다 · 「성명시험」처럼 그 글자로 시작하는 이름은 줄로 받는다", () => {
  const r = parsePaste("성명\t교구\t목장\n홍길동\t믿음\t99");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99" }]);
  assert.deepEqual(r.bad, []);
  assert.deepEqual(parsePaste(" 이름 \t소속\t목장\n김시험\t믿음\t98").rows, [{ name: "김시험", gu: "믿음", mok: "98" }]);
  assert.deepEqual(parsePaste("성 명\t교 구\t목 장"), { rows: [], bad: [] });       // 칸 안 띄어쓰기는 빼고 견준다
  const lead = parsePaste("성명시험\t믿음\t97");                                      // 「성명」으로 시작하는 꾸민 이름 — 머리글이 아니다(실제 교인 이름을 쓰지 않는다)
  assert.deepEqual(lead.rows, [{ name: "성명시험", gu: "믿음", mok: "97" }]);
  assert.deepEqual(lead.bad, []);
});

test("칸이 셋이 아니면 bad — 줄 번호는 붙여 넣은 글의 1부터(빈 줄도 센다)", () => {
  const r = parsePaste("홍길동\t믿음\t99\n\n김시험\t믿음\n이예시\t믿음\t97\t남는칸\n박예시\t\t96");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99" }]);
  assert.deepEqual(r.bad.map((b) => b.line), [3, 4, 5]);
  assert.ok(r.bad.every((b) => typeof b.reason === "string" && b.reason.length > 0));
});

test("띄어쓰기로만 나뉜 줄(탭이 없다)은 bad — 이름·소속이 섞여 틀리게 들어가지 않게", () => {
  const r = parsePaste("홍길동 믿음 99");
  assert.deepEqual(r.rows, []);
  assert.equal(r.bad.length, 1);
});

test("칸이 너무 길면(30자 넘음) bad", () => {
  const r = parsePaste("가".repeat(31) + "\t믿음\t99");
  assert.deepEqual(r.rows, []);
  assert.equal(r.bad.length, 1);
});

test("OC_MAX_ADD 는 500 · parsePaste 는 줄 수를 자르지 않는다(넘는지는 서버가 본다)", () => {
  assert.equal(OC_MAX_ADD, 500);
  const text = Array.from({ length: 501 }, (_, i) => `시험${i}\t믿음\t${i + 1}`).join("\n");
  assert.equal(parsePaste(text).rows.length, 501);
});

test("받는 기간 — YYYY-MM-DD 두 개 · 실제 있는 날 · 시작 ≤ 마감(같은 날 가능)", () => {
  assert.equal(periodOk("2026-12-14", "2026-12-31"), true);
  assert.equal(periodOk("2026-12-14", "2026-12-14"), true);
  assert.equal(periodOk("2026-12-31", "2026-12-14"), false);
  assert.equal(periodOk("2026-02-30", "2026-03-01"), false);
  assert.equal(periodOk("2026-12-14", ""), false);
  assert.equal(periodOk("", ""), false);
  assert.equal(periodOk("2026-1-4", "2026-12-31"), false);
  assert.equal(periodOk(20261214, "2026-12-31"), false);
});
