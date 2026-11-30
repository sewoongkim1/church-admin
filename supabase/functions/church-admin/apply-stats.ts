// 교회 어드민 — 📈 2027 신청 분석: 세는 규칙 · 명단 고르기(순수 함수 · 2026-11-30)
//   설계 성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §2·§4.
//   서버(Deno, index.ts)와 시험(Node, tests/apply-stats.test.mjs)이 **같은 파일**을 읽는다 — 원격 import·enum·Deno API 금지.
//   ⚠️ buildApplyStats 는 수만 내보낸다(이름·교인ID 없음 — 시험이 지킨다).
//   ⚠️ pickApplyPeople 은 칸 지도(name·who·posDetail·teams·served)로만 — 교인ID·user_id·연락처·생년월일을 싣지 않는다.
//   ⚠️ 세는 법을 바꾸면 화면의 「셈」 글(js/menus/ministry/apply-stats-logic.js howLines)과 설계 §2 도 함께.
import { orderIsLive } from "./ministry.ts";
import { pickPerson, REG_OLD, REG_PICK_FROM } from "./ask-people.ts";
import { KID_KIND2, mokNumber, nameKey } from "./people-match.ts";
import { BE_GU } from "./events-rules.ts";

export type ApplyOrder = { id: number; status: string; source: string; created_at: string; committee: string; team: string;
  name: string; who: string; tester: boolean; person_id: number | null };
export type ApplyPerson = { person_id: number; name: string; position: string; position_detail: string; gender: string;
  age: number | null; kind2: string; mok1: string; mok3: string; reg_year?: number | null };
export type ApplyServed = { person_id: number; committee: string; team: string };
export type ApplyTeam = { committee: string; group_name: string; team: string; kind: string; capacity_note: string };
export type ApplyInput = { year: number; orders: ApplyOrder[]; people: ApplyPerson[] | null; served2026: ApplyServed[];
  catalog: ApplyTeam[]; sourceDate: string | null; now: string };
export type Cell = { key: string; base: number; applied: number; served: number };
type Counts = { apply: number; accept: number; appoint: number; total: number };

export const POS_GROUPS = ["장로", "안수집사", "권사", "집사", "그 밖", "직분 없음"];
export const AGE_KEYS = ["20대 이하", "30대", "40대", "50대", "60대", "70대", "80대 이상", "나이 모름"];
export const SEX_KEYS = ["남", "여", "모름"];
export const NO_REG = "등록일 모름";
export const NO_GU = "교구 없음";
export const TOP_N = 5;

const t = (s: unknown): string => String(s ?? "").normalize("NFC").trim();

// 분모 — ⚠️ 열린 결정(설계 §7 · 친구 2026-11-30 「결과를 보고 정한다」). 바꿀 곳은 이 함수와 BASE_LABEL 둘뿐.
export const BASE_LABEL = "장년(교회학교·학생 제외)";
export const inBase = (p: ApplyPerson): boolean => !KID_KIND2.includes(t(p.kind2));

export function ageKey(age: unknown): string {
  if (age === null || age === undefined || t(age) === "") return "나이 모름";
  const a = Number(age);
  if (!Number.isFinite(a) || a < 0) return "나이 모름";
  if (a < 30) return "20대 이하";
  if (a >= 80) return "80대 이상";
  return Math.floor(a / 10) * 10 + "대";
}
export function sexKey(g: unknown): string {
  const s = t(g);
  return s.startsWith("남") ? "남" : s.startsWith("여") ? "여" : "모름";
}
// 등록년도 — 「2019년 이전은 하나로 · 그 뒤는 해마다」(교인 찾기 등록년도 칸과 같은 묶음 · REG_PICK_FROM) · 등록일이 없으면 「등록일 모름」
export function regKey(y: unknown): string {
  if (y === null || y === undefined || t(y) === "") return NO_REG;
  const n = Number(y);
  if (!Number.isFinite(n) || n < 1900) return NO_REG;
  return n < REG_PICK_FROM ? REG_OLD : n + "년";
}
const regOrder = (keys: string[]): string[] => [...keys.filter((k) => k !== REG_OLD && k !== NO_REG).sort((a, b) => Number.parseInt(b) - Number.parseInt(a)), REG_OLD];
export const guKey = (p: ApplyPerson): string => t(p.mok1) || NO_GU;
export const teamKey = (committee: unknown, team: unknown): string => t(committee) + "|" + t(team);
// 교인명부 소속 → 「화평 20목장」 — 신청 현황 who 와 같은 꼴(교적 창 ministryPerson 이 이 글을 읽는다 · applicantFromWho)
export function whoOf(p: ApplyPerson): string {
  const gu = t(p.mok1), mok = t(p.mok3);
  if (mok.includes("남성")) return [gu, "남성목장"].filter(Boolean).join(" ");
  const n = mokNumber(mok);
  return [gu, n !== null ? n + "목장" : ""].filter(Boolean).join(" ");
}
// 신청 줄의 사람 열쇠 — 교적과 이어졌으면 교인ID, 아니면 이름 + 소속 글자(같은 분이 여러 팀에 내도 한 분)
export const personKeyOf = (o: ApplyOrder): string =>
  o.person_id !== null ? "p:" + o.person_id : "n:" + nameKey(o.name) + "|" + nameKey(o.who);
export function cellOf(axis: string, p: ApplyPerson): string {
  if (axis === "pos") return pickPerson(p).pos;
  if (axis === "posDetail") return pickPerson(p).posDetail;
  if (axis === "gu") return guKey(p);
  if (axis === "age") return ageKey(p.age);
  if (axis === "sex") return sexKey(p.gender);
  if (axis === "reg") return regKey(p.reg_year);
  return "";
}

const STATUS_KEY: Record<string, "apply" | "accept" | "appoint"> = { "신청완료": "apply", "접수완료": "accept", "임명확정": "appoint" };
const zero = (): Counts => ({ apply: 0, accept: 0, appoint: 0, total: 0 });
function addCount(c: Counts, status: string): void {
  const k = STATUS_KEY[t(status)];
  if (k) c[k]++;
  c.total++;
}
const kstDay = (iso: string): string => {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10) : "";
};

export type Prep = { live: ApplyOrder[]; dropped: number; testerRows: number; byId: Map<number, ApplyPerson> | null;
  applied: Set<number>; applicantKeys: Set<string>; unlinkedKeys: Set<string>; served: Set<number> };
// 넣는 줄 = 취소·미채택이 아니고(orderIsLive) 시험 참여자가 아닌 줄 · 사람 묶음 · 2026 섬긴 분(명부에 있는 분만)
export function prep(input: ApplyInput): Prep {
  let dropped = 0, testerRows = 0;
  const live: ApplyOrder[] = [];
  for (const o of input.orders) {
    if (!orderIsLive(o.status)) { dropped++; continue; }
    // 🧪 시험 참여자는 앱으로 낸 시험 신청만 뺀다 — 종이 명단 줄은 담당자가 넣은 진짜 임명이다(친구 2026-11-30 · 운영 23건이 모두 종이였다)
    if (o.tester && o.source !== "paper") { testerRows++; continue; }
    live.push(o);
  }
  const byId = input.people ? new Map(input.people.map((p) => [p.person_id, p] as [number, ApplyPerson])) : null;
  const applied = new Set<number>(), applicantKeys = new Set<string>(), unlinkedKeys = new Set<string>();
  for (const o of live) {
    const k = personKeyOf(o);
    applicantKeys.add(k);
    if (o.person_id !== null) applied.add(o.person_id); else unlinkedKeys.add(k);
  }
  const served = new Set<number>();
  if (byId) for (const h of input.served2026) if (byId.has(h.person_id)) served.add(h.person_id);
  return { live, dropped, testerRows, byId, applied, applicantKeys, unlinkedKeys, served };
}

function cellsBy(people: ApplyPerson[], keyOf: (p: ApplyPerson) => string, pr: Prep): Cell[] {
  const m = new Map<string, Cell>();
  for (const p of people) {
    const k = keyOf(p);
    const c = m.get(k) ?? { key: k, base: 0, applied: 0, served: 0 };
    c.base++;
    if (pr.applied.has(p.person_id)) c.applied++;
    if (pr.served.has(p.person_id)) c.served++;
    m.set(k, c);
  }
  return [...m.values()];
}
// 정한 차례(order)가 먼저 · 그 밖은 교인 많은 순 → 글자 순 · last 는 맨 끝
function sortCells(cells: Cell[], order: string[], last = ""): Cell[] {
  const rank = (k: string) => (k === last ? 2e9 : order.includes(k) ? order.indexOf(k) : 1e9);
  return [...cells].sort((a, b) => rank(a.key) - rank(b.key) || b.base - a.base || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

type TeamRow = { key: string; committee: string; group: string; team: string; kind: "apply" | "appoint"; capacity: string } & Counts & { empty: boolean };
function teamsOf(input: ApplyInput, live: ApplyOrder[]) {
  const n = new Map<string, Counts>();
  for (const o of live) {
    const k = teamKey(o.committee, o.team);
    const c = n.get(k) ?? zero();
    addCount(c, o.status);
    n.set(k, c);
  }
  const seen = new Set<string>();
  const committees: { committee: string; teams: TeamRow[] }[] = [];
  for (const c of input.catalog) {
    const k = teamKey(c.committee, c.team);
    if (seen.has(k)) continue;
    seen.add(k);
    let g = committees.find((x) => x.committee === t(c.committee));
    if (!g) { g = { committee: t(c.committee), teams: [] }; committees.push(g); }
    const cnt = n.get(k) ?? zero();
    const kind = t(c.kind) === "appoint" ? "appoint" : "apply";
    g.teams.push({ key: k, committee: t(c.committee), group: t(c.group_name), team: t(c.team), kind, capacity: t(c.capacity_note).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
      ...cnt, empty: kind === "apply" && cnt.total === 0 });
  }
  const unknown: TeamRow[] = [...n.entries()].filter(([k]) => !seen.has(k)).map(([k, cnt]) => {
    const i = k.indexOf("|");
    return { key: k, committee: k.slice(0, i), group: "", team: k.slice(i + 1), kind: "apply" as const, capacity: "", ...cnt, empty: false };
  }).sort((a, b) => b.total - a.total || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const all = committees.flatMap((g) => g.teams);
  const top = [...all, ...unknown].filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, TOP_N)
    .map((x) => ({ key: x.key, committee: x.committee, team: x.team, total: x.total }));
  return { committees, unknown, emptyCount: all.filter((x) => x.empty).length, top };
}

function daysOf(live: ApplyOrder[]) {
  const m = new Map<string, { app: number; paper: number }>();
  for (const o of live) {
    const d = kstDay(o.created_at);
    if (!d) continue;
    const x = m.get(d) ?? { app: 0, paper: 0 };
    if (o.source === "paper") x.paper++; else x.app++;
    m.set(d, x);
  }
  let ca = 0, cp = 0;
  return [...m.keys()].sort().map((day) => {
    const x = m.get(day)!;
    ca += x.app; cp += x.paper;
    return { day, app: x.app, paper: x.paper, cumApp: ca, cumPaper: cp };
  });
}

export function buildApplyStats(input: ApplyInput) {
  const pr = prep(input);
  const st = zero();
  for (const o of pr.live) addCount(st, o.status);
  const hasDir = !!input.people;
  const base = hasDir ? input.people!.filter(inBase) : [];
  const baseIds = new Set(base.map((p) => p.person_id));
  const positions = hasDir ? sortCells(cellsBy(base, (p) => cellOf("pos", p), pr), POS_GROUPS).map((g) => ({
    ...g, details: sortCells(cellsBy(base.filter((p) => cellOf("pos", p) === g.key), (p) => cellOf("posDetail", p), pr), []),
  })) : null;
  const servedApplied = [...pr.served].filter((id) => pr.applied.has(id)).length;
  return {
    year: input.year, sourceDate: input.sourceDate, now: input.now, baseLabel: BASE_LABEL,
    summary: {
      applicants: pr.applicantKeys.size, rows: pr.live.length,
      status: { apply: st.apply, accept: st.accept, appoint: st.appoint },
      unlinked: pr.unlinkedKeys.size, unlinkedRows: pr.live.filter((o) => o.person_id === null).length,
      dropped: pr.dropped, testerRows: pr.testerRows,
      base: hasDir ? base.length : null,
      outsideBase: hasDir ? [...pr.applied].filter((id) => !baseIds.has(id)).length : null,
      carry: hasDir ? { served: pr.served.size, applied: servedApplied, notyet: pr.served.size - servedApplied } : null,
    },
    positions,
    gus: hasDir ? sortCells(cellsBy(base, guKey, pr), BE_GU, NO_GU) : null,
    ages: hasDir ? sortCells(cellsBy(base, (p) => ageKey(p.age), pr), AGE_KEYS) : null,
    sexes: hasDir ? sortCells(cellsBy(base, (p) => sexKey(p.gender), pr), SEX_KEYS) : null,
    regs: hasDir ? (() => { const cs = cellsBy(base, (p) => regKey(p.reg_year), pr); return sortCells(cs, regOrder(cs.map((c) => c.key)), NO_REG); })() : null,
    teams: teamsOf(input, pr.live),
    days: daysOf(pr.live),
  };
}

// ---------- 명단(ministryApplyPeople) ----------
export const AXES = ["pos", "posDetail", "gu", "age", "sex", "reg", "team", "carry2026"];
export const WHICH = ["applied", "notyet"];
export type PeopleReq = { axis: string; value: string; which: string };
type TeamLine = { committee: string; team: string; status: string };
export type PeopleRow = { name: string; who: string; posDetail?: string; teams?: TeamLine[]; served?: { committee: string; team: string }[] };

// 데이터를 읽기 전에 핸들러가 먼저 부른다. 「아직 안 한 분」(carry2026 빼고)은 총괄만 — 교인명부의 사람을 사역 담당자에게 내보내지 않는다.
//   carry2026 은 2026 사역 이력의 분들이라 사역 담당자도 이미 📜 사역 이력에서 본다(친구 2026-11-30).
export function peopleReqError(req: PeopleReq, isSuper: boolean): string | null {
  const axis = t(req?.axis), value = t(req?.value), which = t(req?.which);
  if (!AXES.includes(axis) || !WHICH.includes(which)) return "bad-request";
  if (value.length > 200) return "bad-request";
  if (axis !== "carry2026" && !value) return "bad-request";
  if (axis === "carry2026" && which !== "notyet") return "bad-request";
  if (axis === "team" && which !== "applied") return "bad-request";
  if (which === "notyet" && axis !== "carry2026" && !isSuper) return "super-only";
  if ((axis === "age" || axis === "sex" || axis === "reg") && !isSuper) return "super-only";   // 나이·성별·등록년 명단은 총괄만(개인정보 안내 6번: 사역 담당자는 이름·구분·소속·세부·직분만)
  return null;
}

export function pickApplyPeople(input: ApplyInput, req: PeopleReq, isSuper: boolean):
  { ok: true; list: PeopleRow[] } | { ok: false; error: string } {
  const err = peopleReqError(req, isSuper);
  if (err) return { ok: false, error: err };
  const axis = t(req.axis), value = t(req.value), which = t(req.which);
  const pr = prep(input);
  const teamsBy = new Map<string, TeamLine[]>();
  for (const o of pr.live) {
    const k = personKeyOf(o);
    const a = teamsBy.get(k) ?? [];
    a.push({ committee: t(o.committee), team: t(o.team), status: t(o.status) });
    teamsBy.set(k, a);
  }
  const order = (a: PeopleRow, b: PeopleRow) => a.who.localeCompare(b.who, "ko") || a.name.localeCompare(b.name, "ko");
  if (axis === "team") {
    const rows = new Map<string, PeopleRow>();
    for (const o of pr.live) {
      if (teamKey(o.committee, o.team) !== value) continue;
      const k = personKeyOf(o);
      if (rows.has(k)) continue;
      const p = o.person_id !== null && pr.byId ? pr.byId.get(o.person_id) : undefined;
      rows.set(k, { name: p ? t(p.name) : t(o.name), who: p ? whoOf(p) : t(o.who), posDetail: p ? cellOf("posDetail", p) : "",
        teams: teamsBy.get(k) ?? [] });
    }
    return { ok: true, list: [...rows.values()].sort(order) };
  }
  if (!pr.byId || !input.people) return { ok: false, error: "no-directory" };
  if (axis === "carry2026") {
    const servedBy = new Map<number, { committee: string; team: string }[]>();
    for (const h of input.served2026) {
      if (!pr.served.has(h.person_id) || pr.applied.has(h.person_id)) continue;
      const a = servedBy.get(h.person_id) ?? [];
      const x = { committee: t(h.committee), team: t(h.team) };
      if (!a.some((y) => y.committee === x.committee && y.team === x.team)) a.push(x);
      servedBy.set(h.person_id, a);
    }
    const list = [...servedBy.entries()].map(([id, served]) => {
      const p = pr.byId!.get(id)!;
      return { name: t(p.name), who: whoOf(p), served };
    });
    return { ok: true, list: list.sort(order) };
  }
  const list: PeopleRow[] = [];
  for (const p of input.people) {
    if (!inBase(p) || cellOf(axis, p) !== value) continue;
    const did = pr.applied.has(p.person_id);
    if ((which === "applied") !== did) continue;
    const row = { name: t(p.name), who: whoOf(p), posDetail: cellOf("posDetail", p) };
    list.push(which === "applied" ? { ...row, teams: teamsBy.get("p:" + p.person_id) ?? [] } : row);
  }
  return { ok: true, list: list.sort(order) };
}
