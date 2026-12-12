// 헌금내역조회동의서(2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6) — 순수 규칙.
//   서버(Deno, consent-db.ts)와 시험(Node)이 같은 파일을 읽는다.
//   ⚠️ Deno 전용 API·원격 import 를 쓰지 않는다 — node --experimental-strip-types 가 그대로 읽어야 한다(authz.ts 와 같은 규칙).
//   ⚠️ 이름·교구·목장을 여기서 「줄이지」 않는다 — 맞대기 열쇠는 SQL oc_key 한 곳이다(두 저장소에 두 벌이면 갈라진다).

/** 한 번에 더할 수 있는 줄 수 */
export const OC_MAX_ADD = 500;
/** 칸 하나의 글자 수 상한 */
export const OC_CELL_MAX = 30;
/** 머리글 줄의 첫 칸 — 칸 안 띄어쓰기를 뺀 글자가 이것과 **정확히** 같을 때만 건너뛴다(「성명시험」는 이름이다) */
const HEADER_FIRST = new Set(["성명", "이름"]);

export type PasteRow = { name: string; gu: string; mok: string };
export type PasteBad = { line: number; reason: string };

/**
 * 붙여 넣은 글을 줄로 나눈다 — 탭으로 나뉜 세 칸(성명 · 교구 · 목장).
 * 빈 줄과 머리글 줄(첫 칸이 정확히 「성명」이나 「이름」)은 건너뛴다 — 「성명시험」처럼 그 글자로 시작하는 이름은 줄로 받는다.
 * 칸이 셋이 아니거나 빈 칸·너무 긴 칸이 있으면 bad(줄 번호는 1부터).
 * 엑셀에서 세 칸을 복사해 붙이면 칸 사이가 탭이다.
 */
export function parsePaste(text: string): { rows: PasteRow[]; bad: PasteBad[] } {
  const rows: PasteRow[] = [];
  const bad: PasteBad[] = [];
  const lines = String(text ?? "").split(/\r\n|\n|\r/);
  lines.forEach((raw, i) => {
    const line = i + 1;
    if (!raw.trim()) return;
    const cells = raw.split("\t").map((c) => c.trim());
    if (HEADER_FIRST.has(cells[0].replace(/\s+/g, ""))) return;   // 머리글 줄만 — 「성명시험」 같은 이름은 건너뛰지 않는다(첫 칸 전체가 같을 때만)
    if (cells.length !== 3) {
      bad.push({ line, reason: "칸이 셋(성명·교구·목장)이 아니에요 — 칸 사이는 탭이에요" });
      return;
    }
    if (cells.some((c) => !c)) {
      bad.push({ line, reason: "빈 칸이 있어요" });
      return;
    }
    if (cells.some((c) => c.length > OC_CELL_MAX)) {
      bad.push({ line, reason: `칸이 너무 길어요(${OC_CELL_MAX}자까지)` });
      return;
    }
    rows.push({ name: cells[0], gu: cells[1], mok: cells[2] });
  });
  return { rows, bad };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function realDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 받는 기간 — 실제 있는 날 둘(YYYY-MM-DD)이고 시작 ≤ 마감(같은 날 가능) */
export function periodOk(open: string, close: string): boolean {
  if (typeof open !== "string" || typeof close !== "string") return false;
  return realDate(open) && realDate(close) && open <= close;
}

/** 📋 앱에서 현황을 볼 분 한 분 — 세 칸(성명 · 교구 · 목장)이 모두 글자이고 앞뒤 빈칸을 뗀 뒤 1~OC_CELL_MAX 자. 아니면 null.
 *  여기서 「교구」·「목장」을 떼거나 줄이지 않는다 — 맞대기는 SQL oc_key 한 곳(명단과 같은 트리거). */
export function viewerCells(b: unknown): PasteRow | null {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  const cells = [o.name, o.gu, o.mok].map((v) => (typeof v === "string" ? v.trim() : ""));
  if (cells.some((c) => !c || c.length > OC_CELL_MAX)) return null;
  return { name: cells[0], gu: cells[1], mok: cells[2] };
}
