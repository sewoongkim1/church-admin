-- 교회 어드민 — 선거관리위원회 역할 (2026-12-11 · 헌금내역조회동의서 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6)
-- ⚠️ 개발(ktpwthwqzgcqcrmsafdo) 먼저, 그다음 운영(xnomlgydifiqiybervtf).
-- 여기서는 역할 한 줄뿐 — 명단·동의 기록 표와 SQL 함수는 성경암송 supabase/offering_consent.sql 의 것이다.
-- 「기록 모두 지우기」는 이 역할이 아니라 총괄(super)만 된다(서버 authz.ts ocWipe).
-- 여러 번 돌려도 안전하다(on conflict do nothing). 역할을 받을 분은 교회 어드민 「🔑 담당자·역할」에서 총괄이 준다.
begin;

insert into admin_roles (id, label, description) values
  ('election', '선거관리위원회', '헌금내역조회동의서 명단·현황')
on conflict (id) do nothing;

commit;

select 'role election' as t, count(*) from admin_roles where id = 'election'
union all select 'label 선거관리위원회', count(*) from admin_roles where id = 'election' and label = '선거관리위원회';
