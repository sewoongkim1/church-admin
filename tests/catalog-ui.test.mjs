// 🗂️ 사역팀 정보의 화면 조각(js/menus/ministry/catalog-ui.js) — 팀 이름·신청직/임명직 바꾸기(2026-11-22)와
// 임명직 팀도 설명 칸이 열리는지. 창을 여닫는 동작·확인 창은 브라우저에서 본다. 이름은 가짜만.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formHtml, readHtml, cardHtml, mcIdentityPatch, mcAppointConfirmText, mcEmpty, tabsHtml } from "../js/menus/ministry/catalog-ui.js";

const row = (over = {}) => ({
  id: 7, committee: "시험부", group: "", team: "주차 <안내>", appoint: false, kind: "apply",
  orig: { team: "주차 <안내>", kind: "apply" },
  sched: "", desc: "", capacity: "", members: "", leader: "",
  sun: false, fri: false, sat: false, week: false, weekly: false, biweekly: false, monthly: false, adhoc: false,
  from: "", to: "", ...over,
});
const FIELDS = ["team", "kind", "sched", "desc", "capacity", "leader", "members", "sun", "weekly", "from", "to"];

test("임명직 팀도 신청직과 같은 입력 칸이 모두 열린다 · 「임명직이라 성도님이 신청할 수 없습니다」 안내는 남는다", () => {
  const html = formHtml(row({ appoint: true, kind: "appoint", orig: { team: "주차 <안내>", kind: "appoint" } }));
  for (const f of FIELDS) assert.ok(html.includes(`data-f="${f}" data-id="7"`), "칸이 없음: " + f);
  assert.ok(html.includes("data-save=\"7\""));
  assert.match(html, /임명직이라 성도님이 신청할 수 없습니다/);
  assert.doesNotMatch(html, /지명/);   // 친구 2026-11-30 「지명 -> 임명직」
  const apply = formHtml(row());
  for (const f of FIELDS) assert.ok(apply.includes(`data-f="${f}" data-id="7"`), "칸이 없음(신청직): " + f);
});

test("팀 이름 칸은 esc · 구분 단추는 지금 값이 눌려 있다", () => {
  const html = formHtml(row());
  assert.ok(html.includes('value="주차 &lt;안내&gt;"'), "팀 이름이 esc 되지 않았다");
  assert.ok(!html.includes("<안내>"));
  assert.match(html, /<input type="hidden" data-f="kind" data-id="7" value="apply">/);
  assert.match(html, /data-kind="apply"[^>]*aria-pressed="true"/);
  assert.match(html, /data-kind="appoint"[^>]*aria-pressed="false"/);
  assert.match(html, /신청으로 받음/);
  assert.match(html, />임명직</);
  const ap = formHtml(row({ kind: "appoint" }));
  assert.match(ap, /data-kind="appoint"[^>]*aria-pressed="true"/);
});

test("읽기 모양에 구분 줄 · 임명직 카드에 「임명직」 표 · 설명이 비어도 「설명 없음」이 아니다", () => {
  const r = row({ appoint: true, kind: "appoint" });
  assert.match(readHtml(r, { canOrder: false, isFirst: true, isLast: true }), /임명직 — 성도님이 신청할 수 없습니다/);
  assert.match(readHtml(row(), { canOrder: false, isFirst: true, isLast: true }), /신청으로 받음/);
  const card = cardHtml(r, { open: false, edit: false, canOrder: false, isFirst: true, isLast: true });
  assert.match(card, /mc-tag">임명직</);
  assert.ok(!card.includes("설명 없음"));
  assert.equal(mcEmpty(r), false);
  // 「설명 필요」 집계(부서 단추의 N/M)는 지금처럼 신청직만 센다
  assert.match(tabsHtml([r, row({ id: 8 })], ""), /전체 <em>0\/1<\/em>/);
});

test("mcIdentityPatch — 불러온 값(orig)과 다를 때만 team·kind 를 보낸다", () => {
  const o = { team: "주차 안내", kind: "apply" };
  assert.deepEqual(mcIdentityPatch(o, "주차 안내", "apply"), {});
  assert.deepEqual(mcIdentityPatch(o, "  주차 안내 ", "apply"), {});       // 앞뒤 공백만 다르면 그대로
  assert.deepEqual(mcIdentityPatch(o, "주차 안내팀", "apply"), { team: "주차 안내팀" });
  assert.deepEqual(mcIdentityPatch(o, "주차 안내", "appoint"), { kind: "appoint" });
  assert.deepEqual(mcIdentityPatch(o, "", "apply"), { team: "" });          // 비우면 서버가 까닭과 함께 거절한다
  assert.deepEqual(mcIdentityPatch(o, "주차 안내", "이상한 값"), {});       // 모르는 값은 보내지 않는다
});

test("mcAppointConfirmText — 신청서 수를 넣은 확인 문구", () => {
  assert.equal(mcAppointConfirmText(3),
    "이 팀에 신청서 3건이 있습니다. 임명직으로 바꿔도 낸 신청은 그대로 남고, 성도님은 이 팀을 더 신청할 수 없습니다.");
});
