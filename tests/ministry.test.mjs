import { test } from "node:test";
import assert from "node:assert/strict";
import { MINISTRY_STATUS, statusPatch } from "../supabase/functions/church-admin/ministry.ts";

const NOW = "2026-09-28T01:00:00.000Z";

test("상태는 넷 — 미채택·모르는 값은 막는다", () => {
  assert.deepEqual(MINISTRY_STATUS, ["신청완료", "접수완료", "임명확정", "취소"]);
  assert.deepEqual(statusPatch("신청완료", "미채택", undefined, NOW), { ok: false, error: "invalid-status" });
  assert.deepEqual(statusPatch("신청완료", "", undefined, NOW), { ok: false, error: "invalid-status" });
  assert.deepEqual(statusPatch("신청완료", 3, undefined, NOW), { ok: false, error: "invalid-status" });
});

test("접수 — 결정이 아니라 번호·결정일을 건드리지 않는다", () => {
  const r = statusPatch("신청완료", "접수완료", undefined, NOW);
  assert.deepEqual(r, { ok: true, patch: { status: "접수완료", updated_at: NOW }, notify: false });
});

test("임명 — 결정일을 찍고 알림을 요청 · 번호는 남긴다(2026-10-01 · 단추·180일로 지운다)", () => {
  const r = statusPatch("접수완료", "임명확정", undefined, NOW);
  assert.deepEqual(r, { ok: true, patch: { status: "임명확정", updated_at: NOW, decided_at: NOW }, notify: true });
});

test("이미 임명인데 다시 임명 — 알림 판단은 서버(api)가 한 사람 한 해 한 번으로 거른다", () => {
  assert.equal(statusPatch("임명확정", "임명확정", undefined, NOW).notify, true);
});

test("취소는 사유가 있어야 — 공백만은 없는 것", () => {
  assert.deepEqual(statusPatch("신청완료", "취소", undefined, NOW), { ok: false, error: "cancel-note-required" });
  assert.deepEqual(statusPatch("신청완료", "취소", "   ", NOW), { ok: false, error: "cancel-note-required" });
  const r = statusPatch("신청완료", "취소", "  부서장 요청  ", NOW);
  assert.deepEqual(r, { ok: true, patch: { status: "취소", updated_at: NOW, decided_at: NOW, note: "부서장 요청" }, notify: false });
});

test("임명에서 물러나면 알림 기록을 지운다(다시 임명하면 다시 보낼 수 있게)", () => {
  const r = statusPatch("임명확정", "접수완료", undefined, NOW);
  assert.deepEqual(r.patch, { status: "접수완료", updated_at: NOW, notified_at: null });
});

test("메모는 보내온 때만 고친다 · 500자까지", () => {
  assert.equal("note" in statusPatch("신청완료", "접수완료", undefined, NOW).patch, false);
  assert.equal(statusPatch("신청완료", "접수완료", "", NOW).patch.note, "");
  assert.deepEqual(statusPatch("신청완료", "취소", "가".repeat(501), NOW), { ok: false, error: "note-too-long" });
});

test("DECIDED — 결정 상태 셋(번호 지우기 단추·180일 작업이 같은 목록을 쓴다)", async () => {
  const { DECIDED } = await import("../supabase/functions/church-admin/ministry.ts");
  assert.deepEqual(DECIDED, ["임명확정", "미채택", "취소"]);
  for (const st of ["임명확정", "취소"]) assert.equal("phone" in statusPatch("접수완료", st, "사유", NOW).patch, false, st);
});

// 2026-10-02 가지 마지막 검토 — 결정에서 접수·신청으로 되돌려도 decided_at 은 남는다(statusPatch 가 지우지 않는다).
// 그래서 180일 자동 지우기(SQL 007)도 상태를 봐야 단추(ministryPhoneClear · DECIDED)와 같은 셈이 된다.
test("SQL 007 — 180일 자동 지우기는 지금도 결정 상태인 줄만(DECIDED 와 같은 목록 · 되돌린 줄은 decided_at 이 남아도 아니다)", async () => {
  const { readFileSync } = await import("node:fs");
  const { DECIDED } = await import("../supabase/functions/church-admin/ministry.ts");
  assert.equal("decided_at" in statusPatch("임명확정", "접수완료", undefined, NOW).patch, false, "되돌려도 decided_at 은 그대로 남는다");
  const sql = readFileSync(new URL("../supabase/sql/007_ministry_phone_expire.sql", import.meta.url), "utf8")
    .split(/\r?\n/).map((l) => l.replace(/--.*$/, "")).join("\n");          // 주석은 빼고 본다
  const upd = sql.match(/update\s+ministry_orders\s+set\s+phone\s*=\s*null[\s\S]*?;/i);
  assert.ok(upd, "번호를 지우는 update 한 줄");
  const st = upd[0].match(/status\s+in\s*\(([^)]*)\)/i);
  assert.ok(st, "WHERE 에 status in (…)");
  assert.deepEqual(st[1].split(",").map((x) => x.trim().replace(/^'|'$/g, "")), DECIDED);
  assert.match(upd[0], /decided_at\s*<\s*now\(\)\s*-\s*interval\s*'180 days'/i);
  assert.match(upd[0], /phone\s+is\s+not\s+null/i);
});

import { ORDER_NOT_LIVE, orderIsLive } from "../supabase/functions/church-admin/ministry.ts";

test("살아 있는 신청서 — 취소·미채택이 아닌 것(종이 명단 3개 상한·임명직 바꾸기 확인이 같은 목록을 쓴다)", () => {
  assert.deepEqual(ORDER_NOT_LIVE, ["미채택", "취소"]);
  for (const st of ["신청완료", "접수완료", "임명확정"]) assert.equal(orderIsLive(st), true, st);
  for (const st of ["미채택", "취소"]) assert.equal(orderIsLive(st), false, st);
});
