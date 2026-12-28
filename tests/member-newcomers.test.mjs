// 성도 계정 「새가족에서 옮길 분」 — 순수 판정(member-newcomers.ts). 이름·자료는 모두 지어낸 것.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lookupNames, newcomerItems, markTaken, FAR_DAYS } from "../supabase/functions/church-admin/member-newcomers.ts";

const user = (o = {}) => ({ id: "u1", type: "교구", gu: "새가족", mok: "99", bu: null, grade: null, name: "가나다",
  identity_key: "교구|새가족|99|||가나다", created_at: "2026-12-01T00:00:00Z", last_seen_at: null, ...o });
const person = (o = {}) => ({ person_id: 1, name_key: "가나다", mok1: "사랑", mok3: "사랑-03목장", kind2: "장년",
  registered_date: "2026-11-29", ...o });

test("명부에 한 분이면 그 교구·목장(앞 0 뗀 수)을 내민다", () => {
  const [it] = newcomerItems([user()], [person()]);
  assert.deepEqual(it.choices.map((c) => [c.gu, c.mok, c.registered, c.far]), [["사랑", "3", "2026-11-29", false]]);
  assert.equal(it.identity_key, "교구|새가족|99|||가나다");
});

test("남성 목장은 「남성」 · 목장이 없으면 빈 값(옮기기 단추가 없다)", () => {
  assert.equal(newcomerItems([user()], [person({ mok3: "소망-남성1", mok1: "소망" })])[0].choices[0].mok, "남성");
  assert.equal(newcomerItems([user()], [person({ mok3: "" })])[0].choices[0].mok, "");
});

test("명부에 없거나 새가족·교회학교 아이뿐이면 목록에 없다", () => {
  assert.deepEqual(newcomerItems([user()], []), []);
  assert.deepEqual(newcomerItems([user()], [person({ mok1: "새가족", mok3: "12월" })]), []);
  assert.deepEqual(newcomerItems([user()], [person({ kind2: "학생" })]), []);
});

test("동명이인은 후보 여럿 — 같은 교구·목장은 한 번만", () => {
  const [it] = newcomerItems([user()], [person(), person({ person_id: 2 }), person({ person_id: 3, mok1: "믿음", mok3: "믿음-12목장" })]);
  assert.deepEqual(it.choices.map((c) => `${c.gu}-${c.mok}`), ["믿음-12", "사랑-3"]);
});

test("등록일과 앱 처음 로그인한 날이 멀면 far", () => {
  assert.ok(FAR_DAYS >= 180);
  const [it] = newcomerItems([user()], [person({ registered_date: "2019-01-06" })]);
  assert.equal(it.choices[0].far, true);
  const [none] = newcomerItems([user()], [person({ registered_date: null })]);
  assert.equal(none.choices[0].far, false);
});

test("이름 뒤에 붙인 A·B 는 떼고도 찾는다 — 그대로 맞는 분이 있으면 그쪽만", () => {
  const u = user({ name: "가나다B" });
  assert.deepEqual(lookupNames([u]).sort(), ["가나다", "가나다B"]);
  assert.equal(newcomerItems([u], [person()])[0].choices.length, 1);
  const exact = newcomerItems([u], [person(), person({ person_id: 9, name_key: "가나다B", mok1: "화평", mok3: "화평-01목장" })]);
  assert.deepEqual(exact[0].choices.map((c) => c.gu), ["화평"]);
});

test("새 소속을 다른 계정(별칭 포함)이 쓰면 taken — 내 것이면 아니다", () => {
  const items = newcomerItems([user()], [person()]);
  const key = items[0].choices[0].key;
  assert.equal(key, "교구|사랑|3|||가나다");
  assert.equal(markTaken(items, new Map([[key, "other"]]))[0].choices[0].taken, true);
  assert.equal(markTaken(items, new Map([[key, "u1"]]))[0].choices[0].taken, false);
  assert.equal(markTaken(items, new Map())[0].choices[0].taken, false);
});
