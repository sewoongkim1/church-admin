# 📈 2027 신청 분석 (교회 어드민 · 2026-11-30)

> **언제 읽나:** 「📈 2027 신청 분석」 메뉴(`js/menus/ministry/apply-stats.js` · `apply-stats-logic.js`) · 서버 `ministryApplyStats` · `ministryApplyPeople` · 순수 파일 `supabase/functions/church-admin/apply-stats.ts` 를 손볼 때.
> 설계 성경암송 `docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md` · 계획 `docs/superpowers/plans/2026-11-30-ministry-2027-apply-stats.md`.

## 무엇
올해(`app_config.ministry.year`) 사역신청을 직분(큰 묶음 › 세부 직분) · 교구 · 사역(위원회 › 팀) · 연령대 · 성별 · 날짜로 나눠 본다. 칸을 누르면 명단.
요약 카드 넷 — 신청한 분(사람 기준) · 상태(건) · 교적 못 맞춤 · **2026에 섬기신 분 중 2027 아직 신청 안 하신 분**(친구 2026-11-30).

## ⚠️ 지킬 것
- 🧪 시험 참여자는 **앱으로 낸 시험 신청만** 뺀다 — 종이 명단 줄은 진짜 임명이라 센다(친구 2026-11-30 · 운영 23건이 모두 종이 임명이라 친구 본인의 새가족부 운영이 0으로 보였다).
- 세는 규칙은 `apply-stats.ts` 한 곳. 세는 법을 바꾸면 화면 `howLines` 글과 설계 §2 도 함께.
- **분모는 열린 결정**(친구 2026-11-30 「결과를 보고 정한다」) — 지금 「장년(교회학교·학생 제외)」. 바꿀 곳은 `inBase` + `BASE_LABEL` 둘.
  2026 카드(`carry`)는 명부의 모든 분을 세고, 직분 표의 2026 칸은 분모 안의 분만 센다(「셈」 줄이 알린다) — 분모를 정할 때 carry 도 `inBase` 로 맞출지 함께 정한다.
- `ministryApplyStats` 는 수만(시험이 이름·교인ID 가 없는지 본다). 명단은 칸 지도(`name` · `who` · `posDetail` · `teams` · `served`)로만.
- **누가 어떤 명단을 보나 — 서버 `peopleReqError` 가 정한다**(화면은 단추를 숨길 뿐):
  | 명단 | 사역 담당자 | 총괄 |
  |---|---|---|
  | 직분 · 교구 · 팀의 신청한 분 | ✓ | ✓ |
  | 연령대 · 성별의 명단(신청한 분 · 안 한 분 모두) | ✗ `super-only` — 표의 수만 | ✓ |
  | 직분 · 교구의 아직 안 한 분 | ✗ `super-only` | ✓ |
  | 2026 섬김 · 아직 신청 안 함(`carry2026`) | ✓(이름은 📜 사역 이력에 이미 있다) | ✓ |
  연령대·성별을 총괄만으로 둔 까닭(친구 2026-11-30 · 마지막 검토 I-1): 교회 어드민 `privacy.html` 6번이 사역 담당자에게 교인명부에서 「이름·구분·소속·세부·직분」만 보인다고 적고 있다.
- 「아직 안 한 분」 명단(`which:"notyet"` · carry2026 포함)을 열면 바꾼 기록 `people.applylist` 를 남긴다(이름 없이 칸·값·수 · 친구 2026-11-30) — `privacy.html` 기록 목록에도 적었다.
- `ministry_history` 는 **2026 년만** 읽는다(그 앞 해 자료는 친구가 믿지 않는다).
- 신청 현황처럼 열 때마다 교적 잇기(`linkOrders` — 자동 줄만)를 한 번 한다. 그래서 「읽기만」이지만 `people_links` 에 자동 줄이 생길 수 있다(신청 현황을 연 것과 같다). 명단을 누를 때도 재료를 통째로 다시 읽는다 — 운영에서 3초가 넘으면 읽기를 `Promise.all` 로 묶는다.
- 2027 신청이 교적과 안 이어진 분은 실제로 신청했어도 「2026 섬김 · 아직 안 함」에 든다 — 카드 아래 한 줄이 그 수를 알린다.
- 종이 명단 줄의 날짜는 **올린 날**이다(날짜 탭이 알린다).
- 「한눈에」의 가장 낮은/높은 칸은 분모 30 이상(`INSIGHT_MIN`)만, 정확한 비율로 견준다. 운영에서는 은퇴 직분이 「가장 낮은 직분」으로 뽑힐 수 있다 — 결과를 보고 친구가 정할 일.
- 메뉴 이름 · 카드 글에 2027/2026 이 박혀 있다(세기는 `ministryYear()`). 해가 바뀌면 걷거나 일반화한다.

## 시험
`tests/apply-stats.test.mjs`(세는 규칙 · 명단 · 문) · `tests/apply-stats-logic.test.mjs`(화면 글 — 진짜 `buildApplyStats` 결과로) · `tests/authz.test.mjs` · `tests/server.dev.test.mjs`(PROBE 둘 + 「📈 2027 신청 분석」 시험 — super-only).
⚠️ 개발 서버 시험 「역할이 필요한 액션마다 PROBE」는 이 일 전부터 `memberFind` 가 PROBE 에 없어 실패한다(2026-11-30 확인 · 이 일 밖).
