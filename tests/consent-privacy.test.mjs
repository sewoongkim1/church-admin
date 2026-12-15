// 📝 헌금내역조회동의서 — 교회 어드민 개인정보 안내(6절 쓰는 곳 · 12절)(2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §7)
//   node --experimental-strip-types --test tests/consent-privacy.test.mjs
// ⚠️ 「제출 취소」는 없다(친구 2026-12-11) — 지우는 길은 선거관리위원회·교회 사무실 → 담당자 「빼기」(기록도 함께 지워진다).
// 성경암송 쪽 세 자리(공개 방침 · renderPrivacyInfo · renderHelp)는 그 저장소 tests/offering-consent-privacy.test.cjs 가 본다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pv = readFileSync(new URL("../privacy.html", import.meta.url), "utf8");

test("6절 — 교인명부를 헌금내역조회동의서 번호 대조에 쓰는 것을 적는다(12번)", () => {
  const s6 = pv.indexOf("<h3>6. "), s7 = pv.indexOf("<h3>7. ");
  assert.ok(s6 > 0 && s7 > s6, "6절·7절 머리를 못 찾았다 — 이 검사가 낡았다");
  assert.ok(pv.slice(s6, s7).includes("헌금내역조회동의서에 입력하신 번호가 교적 번호와 같은지 맞대 보고"), "6절에 12번(번호 대조)이 없다");
});

test("12절 — 제 카드 · 담는 것(누가 냈나) · 보는 사람 · 교적 번호·앱 계정 · 기록 · 엑셀 · 선거가 끝나면 지움 · 지우는 길", () => {
  const s11 = pv.indexOf("<h3>11. "), s12 = pv.indexOf("<h3>12. 헌금내역조회동의서(성경암송 앱)</h3>");
  assert.ok(s12 > 0, "12절이 없다");
  assert.ok(s11 > 0 && s11 < s12 && pv.slice(s11, s12).includes('<div class="card">'), "12절이 11절 카드 안에 들어갔다 — 절마다 카드 하나");
  const p12 = pv.slice(s12, pv.indexOf("</div>", s12));
  for (const w of ["선거관리위원회", "총괄 관리자", "낸 계정의 이름·소속", "표시한 담당자 이름", "앱 계정 번호는 담지 않아요",
                   "교적의 번호 자체는", "앱 계정이 있는지", "기록:", "엑셀", "내려받은 엑셀 파일도", "항존직 선거가 끝나면",
                   "기록 모두 지우기", "명단에서 빼면"]) {
    assert.ok(p12.includes(w), "12절에 「" + w + "」가 없다");
  }
  assert.ok(p12.includes("연락드릴 수 있어요") && p12.includes("앱 계정 수"), "12절에 번호가 다르면 연락·앱 계정 수가 없다");
  assert.ok(p12.includes("동의 취소"), "12절에 「동의 취소」(담당자가 앱 기록만 지움)가 없다");
  assert.ok(!p12.includes("제출 취소"), "12절 — 「제출 취소」는 없다(친구 2026-12-11)");
});

test("12절 — 📋 앱에서 현황을 볼 분(2026-12-12): 담는 것 · 보는 사람(정한 분은 앱에서 이름·소속·동의일·동의한 곳만 · 번호 안 보임) · 기록 · 지우기에 볼 분도", () => {
  const s12 = pv.indexOf("<h3>12. 헌금내역조회동의서(성경암송 앱)</h3>");
  const p12 = pv.slice(s12, pv.indexOf("</div>", s12));
  for (const w of ["앱에서 현황을 볼 분(이름·교구·목장)", "「헌금내역조회동의서 현황」", "동의한 곳(앱·종이·아직)·동의일", "휴대폰 번호·교적 대조·앱 계정은 보이지 않아요",
                   "볼 분을 더하고 빼고", "명단·동의 기록·받는 기간·앱에서 현황을 볼 분을 함께 지워요"]) {
    assert.ok(p12.includes(w), "12절에 「" + w + "」가 없다");
  }
});

test("6절 · 12절 — 현황에 직분(2026-12-12 친구 「교인명부에서 저절로」): 교인명부를 쓰는 곳에 · 정한 분이 보는 것에", () => {
  const s6 = pv.indexOf("<h3>6. 교인 정보(교인명부)</h3>");
  const p6 = pv.slice(s6, pv.indexOf("담는 것:", s6));
  assert.ok(p6.includes("「헌금내역조회동의서 현황」에 명단에 있는 분의 직분을 붙이고 성별로 걸러 보는 데(12번)"), "6절 쓰는 곳에 현황 직분이 없다");
  const s12 = pv.indexOf("<h3>12. 헌금내역조회동의서(성경암송 앱)</h3>");
  const p12 = pv.slice(s12, pv.indexOf("</div>", s12));
  assert.ok(p12.includes("이름·교구·목장·직분(후보 명단에서, 없으면 교인명부에서)·성별(후보 명단의 구분, 없으면 교인명부에서)·생년(후보 명단에서)과 동의한 곳(앱·종이·아직)·동의일"), "12절 현황 문장에 직분이 없다");
  assert.ok(!p12.includes("안수집사만"), "12절 — 목록에는 교인명부 직분을 그대로 보인다(친구 「2」) · 넷만이 아니다");
});
