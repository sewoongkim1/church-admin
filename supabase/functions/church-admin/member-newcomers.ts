// 👤 성도 계정 「새가족에서 옮길 분」(2026-12-28) — 앱 계정은 아직 `새가족` 교구인데 교인명부에는 교구가 있는 분.
//   순수 판정만(시험 tests/member-newcomers.test.mjs 가 같은 파일을 읽는다). 읽기·옮기기는 index.ts.
// ⚠️ 앱 계정에는 전화번호가 없어 **이름으로만** 맞댄다 — 저절로 옮기지 않는다(담당자가 한 분씩 확인).
//    옮긴 뒤 옛 열쇠 「새가족|99|이름」은 별칭으로 남는다 — 잘못 옮기면 남의 기록이 넘어간다.
import { identityKey, norm } from "./authz.ts";
import { KID_KIND2, mokNumber, nameKey } from "./people-match.ts";
import { CARD_GU } from "./people-query.ts";

// 명부 등록일과 앱 처음 로그인한 날이 이만큼 넘게 벌어지면 「다른 분일 수 있어요」
export const FAR_DAYS = 183;

export type Choice = { gu: string; mok: string; key: string; registered: string | null; far: boolean; taken: boolean };
export type Item = { user_id: string; identity_key: string; name: string; mok: string; created_at: string; last_seen_at: string | null; choices: Choice[] };

// 「홍길동B」처럼 동명이인 가름 글자를 뗀 이름(한글 뒤의 영문 한 글자만)
const bare = (key: string): string => key.replace(/(?<=[가-힣])[A-Za-z]$/, "");

export function lookupNames(users: any[]): string[] {
  const out = new Set<string>();
  for (const u of users) {
    const k = nameKey(u.name);
    if (k) { out.add(k); out.add(bare(k)); }
  }
  return [...out];
}

// 명부 목장 칸 → 앱이 받는 목장(숫자 · 「남성」 · 모르면 빈 값). 「사랑-03목장」→「3」
function appMok(mok3: string): string {
  if (/남성/.test(mok3)) return "남성";
  const n = mokNumber(mok3);
  return n === null || n === 0 ? "" : String(n);
}

export function newcomerItems(users: any[], people: any[]): Item[] {
  const idx = new Map<string, any[]>();
  for (const p of people) {
    if (!CARD_GU.includes(norm(p.mok1)) || KID_KIND2.includes(norm(p.kind2))) continue;
    if (!idx.has(p.name_key)) idx.set(p.name_key, []);
    idx.get(p.name_key)!.push(p);
  }
  const out: Item[] = [];
  for (const u of users) {
    const k = nameKey(u.name);
    const found = idx.get(k) ?? idx.get(bare(k)) ?? [];
    if (!found.length) continue;
    const byPlace = new Map<string, Choice>();
    for (const p of found) {
      const gu = norm(p.mok1), mok = appMok(norm(p.mok3)), registered = p.registered_date ?? null;
      const days = registered ? Math.abs(Date.parse(u.created_at) - Date.parse(registered)) / 86400000 : 0;
      const choice: Choice = { gu, mok, registered, far: days > FAR_DAYS, taken: false,
        key: identityKey({ type: "교구", gu, mok, bu: "", grade: "", name: u.name } as any) };
      const had = byPlace.get(choice.key);
      if (!had || (had.far && !choice.far)) byPlace.set(choice.key, choice);
    }
    out.push({ user_id: u.id, identity_key: u.identity_key, name: u.name, mok: norm(u.mok), created_at: u.created_at,
      last_seen_at: u.last_seen_at ?? null,
      choices: [...byPlace.values()].sort((a, b) => a.key.localeCompare(b.key, "ko", { numeric: true })) });
  }
  return out;
}

// 새 소속의 열쇠를 다른 계정(지금 열쇠 · 옛 열쇠)이 쓰고 있으면 옮기기 대신 합치기다
export function markTaken(items: Item[], holders: Map<string, string>): Item[] {
  return items.map((it) => ({ ...it, choices: it.choices.map((c) => ({ ...c, taken: !!c.mok && holders.has(c.key) && holders.get(c.key) !== it.user_id })) }));
}
