// 문자 보내기(2026-12-15 · 설계·계획 성경암송 docs/superpowers/ 2026-12-15-church-sms) — 번호는 꾸민 값만.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { solapiAuth, sendMany } from "../supabase/functions/church-admin/sms-solapi.ts";

test("인증 머리 — HMAC-SHA256(date+salt)", async () => {
  const sig = createHmac("sha256", "s").update("2026-12-15T00:00:00Zabc").digest("hex");
  assert.equal(await solapiAuth("k", "s", "2026-12-15T00:00:00Z", "abc"),
    `HMAC-SHA256 apiKey=k, date=2026-12-15T00:00:00Z, salt=abc, signature=${sig}`);
});

test("보내기 — 실패한 번호만 ok=false · 국외 IP 는 overseas", async () => {
  const msgs = [{ to: "01000000001", text: "a" }, { to: "01000000002", text: "a" }];
  const some = await sendMany({ key: "k", secret: "s", from: "01000000000",
    fetchFn: async () => new Response(JSON.stringify({ failedMessageList: [{ to: "01000000002", statusCode: "3058" }] })) }, msgs);
  assert.deepEqual(some.results.map((r) => r.ok), [true, false]);
  const blocked = await sendMany({ key: "k", secret: "s", from: "01000000000",
    fetchFn: async () => new Response(JSON.stringify({ errorCode: "OverseasAccessBlocked" }), { status: 403 }) }, msgs);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.error, "overseas");
});
