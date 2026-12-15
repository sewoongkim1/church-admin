// 문자 보내기 SQL 021 — 파일 글로 확인(네트워크 없음): RLS · revoke · 함수는 service_role 만.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const SQL = readFileSync(new URL("../supabase/sql/021_sms.sql", import.meta.url), "utf8");

test("표 셋 — RLS · anon·authenticated revoke · 정책 없음", () => {
  for (const t of ["sms_batches", "sms_recipients", "sms_optout"]) {
    assert.match(SQL, new RegExp(`alter table ${t}\\s+enable row level security`));
    assert.match(SQL, new RegExp(`revoke all on ${t}\\s+from anon, authenticated`));
  }
  assert.ok(!/create policy|to (anon|authenticated)/i.test(SQL));
});
test("함수 — service_role 만 · 역할 sms · 두 번 눌러도 한 번", () => {
  for (const f of ["sms_today_count\\(\\)", "sms_purge\\(\\)"]) {
    assert.match(SQL, new RegExp(`revoke all on function ${f}\\s+from public, anon, authenticated`));
    assert.match(SQL, new RegExp(`grant execute on function ${f}\\s+to service_role`));
  }
  assert.ok(SQL.includes("('sms', '문자'"));
  assert.match(SQL, /req_key\s+text not null unique/);
});
