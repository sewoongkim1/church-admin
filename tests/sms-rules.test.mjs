// 문자 보내기(2026-12-15 · 설계·계획 성경암송 docs/superpowers/ 2026-12-15-church-sms) — 번호는 꾸민 값만.
import { test } from "node:test";
import assert from "node:assert/strict";
import { smsBytes, smsType, cleanPhone, estimateWon, parseList, dedupe, isNight } from "../supabase/functions/church-admin/sms-rules.ts";

test("바이트·종류", () => {
  assert.equal(smsBytes("가a "), 4);
  assert.equal(smsType("가".repeat(45)), "SMS");
  assert.equal(smsType("가".repeat(45) + "a"), "LMS");
  assert.equal(smsType("가".repeat(1001)), null);
  assert.equal(smsType("   "), null);
});
test("번호", () => {
  assert.equal(cleanPhone("010-0000-0001"), "01000000001");
  for (const v of ["02-000-0000", "010-1234", "", null]) assert.equal(cleanPhone(v), "");
});
test("요금(부가세 포함)", () => { assert.equal(estimateWon("SMS", 100), 1980); assert.equal(estimateWon("LMS", 10), 495); });
test("붙여넣기", () => {
  const r = parseList("홍길동 믿음 99\n010-0000-0002\n\n이상한 줄");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99", phone: "" }, { name: "", gu: "", mok: "", phone: "01000000002" }]);
  assert.deepEqual(r.bad, ["이상한 줄"]);
});
test("같은 번호는 한 번 · 번호 없는 줄은 남긴다", () => {
  assert.equal(dedupe([{ phone: "01000000001" }, { phone: "01000000001" }, { phone: "" }, { phone: "" }]).length, 3);
});
test("밤(KST 21~08)", () => {
  assert.equal(isNight(new Date("2026-12-15T12:00:00Z")), true);   // 21:00
  assert.equal(isNight(new Date("2026-12-14T23:00:00Z")), false);  // 08:00
});
