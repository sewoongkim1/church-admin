# 📝 헌금내역조회동의서 (2026-12 · 묶음 「선거」)

성경암송 앱으로 받는 항존직 선거 「개인정보(헌금내역)조회 동의서」의 명단·현황. 표·SQL 함수는 **성경암송 저장소 `supabase/offering_consent.sql` 의 것** — 여기서 칸·RLS 를 바꾸지 않는다. 자세한 것은 성경암송 `docs/notes/offering-consent.md`. 운영 반영 2026-12-11(명단이 빈 채).

- 액션(`consent-db.ts` · 규칙 `consent-rules.ts`): `ocList` · `ocAdd` · `ocRemove` · `ocRevoke`(동의 취소 — 2026-12-11) · `ocPaper` · `ocPaperBulk`(종이 일괄 등록) · `ocPeriod` — 역할 `election` · `ocWipe`(기록 모두 지우기)만 `super`.
- 화면 `js/menus/election/consent.js`(순수 `consent-logic.js`) — 상태 칸 이름 「동의한 곳」(앱 · 종이 · 아직) · 「낸 시각」은 날짜와 시·분(KST) · 앱 계정 칸 「없음 / 있음 / 있음 · 계정 N」 · 「기록 모두 지우기」 단추는 총괄일 때만 그린다(서버도 막는다).
- ⚠️ 명단 넣기는 `name, gu, mok` 만 — `key` 는 트리거가 `oc_key` 로 채운다(여기서 줄이지 말 것). 여러 줄 맞대기는 SQL `oc_roster_find_many(jsonb)`(명단 더하기의 「이미 있음」 · 종이 일괄 등록).
- ⚠️ 명단 더하기에서 건너뛴 줄은 **모두** 보인다(`skippedRows` — `listed` 이미 명단에 있음 · `repeat` 붙여 넣은 글 안에서 겹침). 같은 이름·교구·목장의 다른 분(동명이인)은 앱에서 가를 수 없다 — 줄을 빼고 이름 뒤에 표시를 붙여(예: 홍길동(권사)) 다시 올리고 두 분 모두 종이로.
- ⚠️ 종이 일괄 등록은 **앱으로 낸 기록을 덮어쓰지 않는다**(ON CONFLICT DO NOTHING 뒤 다시 읽어 센다 — 표시함 · 이미 종이 · 앱으로 동의해 그대로 둠 · 명단에 없음(모두 목록) · 틀린 줄).
- ⚠️ 교적 번호는 응답에 싣지 않는다 — `oc_roster_list()` 의 `phone_check`(`same` 같음 · `diff` 다름 · `none` 교적에서 확인 못 함 — 교적에 없거나 번호가 없음 · `''`)만. 앱 계정은 `has_app`·`app_accounts`(수)만.
- ⚠️ 받는 기간은 `app_config.offeringConsent` — 저장 직전 다시 읽고 이 키만. 「기간 저장」으로는 비울 수 없다(비우는 길은 「기록 모두 지우기」). 고르던 날짜는 다른 일 뒤에도 지킨다(`draftTouched`).
- 성도님 앱에는 「제출 취소」가 없다 — 동의를 거두거나 번호를 고치는 길은 담당자의 **「동의 취소」**(앱으로 낸 기록만 지운다 · 명단 줄은 그대로 → 그분 앱에 다시 빈 동의서 · 친구 2026-12-11) 또는 「빼기」(명단 줄째 · 기록 cascade). 종이 표시는 「종이 풀기」. 삭제 요청은 「빼기」.
- 📋 **앱에서 현황을 볼 분**(2026-12-12 · 성경암송 설계서 §11): `ocViewerAdd` · `ocViewerRemove`(election) · `ocList.viewers`(앱 계정 수 · 볼 분 함수를 못 부르면 `null`). 표 `offering_consent_viewers`(성경암송 `supabase/offering_consent_viewers.sql`). 볼 분은 성경암송 앱에서 명단의 이름·교구-목장·직분·동의일·동의한 곳만 본다(번호·교적 대조·앱 계정은 이 화면에만). **직분(2026-12-12)은 성경암송 SQL `oc_view_list` 가 교인명부(`church_people` · mok3 열쇠)에서 저절로 붙인다** — 목록에는 교인명부 직분 그대로(장로 · 목사 …도 · 친구 「2」) · 앱의 고르기 칩만 성도·집사·권사·안수집사 넷 · 이 저장소 코드는 안 바뀜 · 방침 6절(교인명부를 쓰는 곳)과 12절에 적었다. `ocWipe` 가 볼 분도 지운다.
- 감사 기록: `oc.add`(줄 수만) · `oc.remove` · `oc.revoke` · `oc.paper` · `oc.paperBulk`(수만) · `oc.period` · `oc.viewerAdd` · `oc.viewerRemove` · `oc.wipe`(지운 수 · 볼 분 수) — 이름·번호는 남기지 않는다.
- 개인정보 안내 `privacy.html` 6절·12절 — 담는 것·보이는 것을 바꾸면 그 절과 성경암송 쪽 세 자리를 함께(`tests/consent-privacy.test.mjs`).
- 운영 배포 차례: 배포 가드 때문에 main 푸시가 함수보다 먼저다 — 푸시 **바로 뒤** `python tools/deploy-fn.py church-admin --prod`(Pages 보다 먼저 서게). 성경암송 SQL 이 운영에 먼저 있어야 한다.
