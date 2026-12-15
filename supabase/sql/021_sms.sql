-- 교회 어드민 — 문자 보내기 (2026-12-15 · 설계 성경암송 docs/superpowers/specs/2026-12-15-church-sms-design.md §6)
-- ⚠️ 개발(ktpwthwqzgcqcrmsafdo) 먼저, 그다음 운영(xnomlgydifiqiybervtf). 여러 번 돌려도 안전하다.
-- ⚠️ 서버(church-admin 함수의 service role)만 읽고 쓴다 — RLS 를 켜고 정책을 두지 않으며 anon·authenticated 권한을 뺀다.
--    번호가 든 sms_recipients.phone 은 90일 뒤 sms_purge() 가 비운다(크론은 022).
begin;

insert into admin_roles (id, label, description) values
  ('sms', '문자', '안내 문자 보내기 · 보낸 기록')
on conflict (id) do nothing;

create table if not exists sms_batches (
  id         bigserial primary key,
  member_id  uuid references admin_members(id) on delete set null,
  body       text not null,
  type       text not null check (type in ('SMS', 'LMS')),
  total      int  not null default 0,
  sent       int  not null default 0,
  failed     int  not null default 0,
  status     text not null default 'sending' check (status in ('sending', 'done', 'failed', 'unknown')),
  req_key    text not null unique,                 -- 두 번 눌러도 한 번만
  created_at timestamptz not null default now()
);

create table if not exists sms_recipients (
  id        bigserial primary key,
  batch_id  bigint not null references sms_batches(id) on delete cascade,
  person_id int,
  name      text not null default '',
  so        text not null default '',
  phone     text not null default '',
  ok        boolean,                               -- null = 아직/모름
  code      text not null default ''
);
create index if not exists sms_recipients_batch_idx on sms_recipients (batch_id);

create table if not exists sms_optout (
  phone      text primary key check (phone ~ '^01[016789][0-9]{7,8}$'),
  created_at timestamptz not null default now()
);

alter table sms_batches    enable row level security;
alter table sms_recipients enable row level security;
alter table sms_optout     enable row level security;
revoke all on sms_batches    from anon, authenticated;
revoke all on sms_recipients from anon, authenticated;
revoke all on sms_optout     from anon, authenticated;
revoke all on sequence sms_batches_id_seq    from anon, authenticated;
revoke all on sequence sms_recipients_id_seq from anon, authenticated;

create or replace function sms_today_count() returns int language sql stable security invoker set search_path = public as $$
  select coalesce(sum(total), 0)::int from sms_batches
  where (created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date and status <> 'failed';
$$;

create or replace function sms_purge() returns int language sql security invoker set search_path = public as $$
  with u as (
    update sms_recipients r set phone = '' from sms_batches b
    where b.id = r.batch_id and r.phone <> '' and b.created_at < now() - interval '90 days'
    returning 1
  ) select count(*)::int from u;
$$;

revoke all on function sms_today_count() from public, anon, authenticated;
revoke all on function sms_purge()       from public, anon, authenticated;
grant execute on function sms_today_count() to service_role;
grant execute on function sms_purge()       to service_role;

commit;

select bool_and(ok) as all_ok, count(*) as n from (
  select exists(select 1 from admin_roles where id = 'sms') as ok
  union all select relrowsecurity from pg_class where oid in ('sms_batches'::regclass, 'sms_recipients'::regclass, 'sms_optout'::regclass)
  union all select not has_table_privilege(r, t, 'select') from unnest(array['anon','authenticated']) r, unnest(array['sms_batches','sms_recipients','sms_optout']) t
  union all select not has_function_privilege(r, f, 'execute') from unnest(array['anon','authenticated']) r, unnest(array['sms_today_count()','sms_purge()']) f
) x;
