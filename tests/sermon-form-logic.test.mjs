import test from "node:test";
import assert from "node:assert/strict";
import { looksLikeUrl, sermonDateOf, metaPayload } from "../js/menus/memorize/sermon-form-logic.js";

test("설교 구절 칸 — 주소는 막고 구절·빈칸은 그대로", () => {
  for (const u of ["https://www.youtube.com/watch?v=W8J7SBF-SWo", " HTTP://a.b/c", "youtu.be/W8J7SBF-SWo", "www.youtube.com/live/x", "m.youtube.com/watch?v=x"])
    assert.equal(looksLikeUrl(u), true, u);
  for (const r of ["", null, "누가복음 2:25-35", "시편 40편 1-3절", "고전 13:4, 요 3:16", "요한복음 3장 16절 (NIV)"])
    assert.equal(looksLikeUrl(r), false, String(r));
});

test("예배일 — 서버 목록은 date 로 준다", () => {
  assert.equal(sermonDateOf({ date: "2026-12-27" }), "2026-12-27");
  assert.equal(sermonDateOf({}), "");
});

test("고치기 저장 — 서버(sermonStaffSave)가 읽는 이름 date 로 보낸다(svc_date 로 보내면 예배일이 지워진다)", () => {
  const p = metaPayload("W8J7SBF-SWo", { title: "T", date: "2026-12-27", category: "주일설교", preacher: "P", hidden: "", scripture: "누가복음 2:25-35" });
  assert.deepEqual(p, { id: "W8J7SBF-SWo", title: "T", date: "2026-12-27", category: "주일설교", preacher: "P", hidden: false, scripture: "누가복음 2:25-35" });
});
