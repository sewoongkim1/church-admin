import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lengthText, confirmText, resultText, ERRORS } from "../js/menus/sms/sms-logic.js";

test("길이 글", () => {
  assert.equal(lengthText("가나"), "단문(SMS) 4/90바이트");
  assert.match(lengthText("가".repeat(46)), /^장문\(LMS\) 92/);
  assert.match(lengthText("가".repeat(1001)), /너무 길어요/);
});
test("서버가 주는 거절 코드마다 글이 있다", () => {
  const src = readFileSync(new URL("../supabase/functions/church-admin/sms-db.ts", import.meta.url), "utf8");
  const codes = new Set([...src.matchAll(/error: (?:g === "test" \? )?"([a-z-]+)"(?: : "([a-z-]+)")?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean));
  for (const c of [...codes, "wrong-region", "no-key", "overseas", "vendor", "unknown", "test-only", "closed"]) assert.ok(ERRORS[c], c);
});
test("확인·결과 글", () => {
  assert.match(confirmText({ send: 3 }, 59), /3명.*59원/);
  assert.match(resultText({ sent: 1, failed: 0, unsent: 2, stopped: "unknown" }), /갔는지 모릅니다/);
});
