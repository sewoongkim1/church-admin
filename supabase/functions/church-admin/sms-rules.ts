// 문자 규칙(순수 함수) — 바이트·번호·요금·붙여넣기. 설계 성경암송 2026-12-15-church-sms-design.md
export type Row = { name: string; gu: string; mok: string; phone: string };
export const smsBytes = (t: string): number => { let n = 0; for (const c of t) n += c.codePointAt(0)! > 0x7f ? 2 : 1; return n; };
export function smsType(t: string): "SMS" | "LMS" | null {
  if (!t.trim()) return null;
  const n = smsBytes(t);
  return n <= 90 ? "SMS" : n <= 2000 ? "LMS" : null;
}
export function cleanPhone(v: unknown): string {
  const d = String(v ?? "").replace(/[^0-9]/g, "");
  return /^01[016789]\d{7,8}$/.test(d) ? d : "";
}
export const estimateWon = (type: "SMS" | "LMS", n: number): number => Math.round((type === "SMS" ? 18 : 45) * n * 11 / 10);
export function parseList(text: string): { rows: Row[]; bad: string[] } {
  const rows: Row[] = [], bad: string[] = [];
  for (const line of String(text).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const phone = cleanPhone(line);
    if (phone && /^[\d\s-]+$/.test(line)) { rows.push({ name: "", gu: "", mok: "", phone }); continue; }
    const p = line.split(/[\s,\t]+/);
    if (p.length === 3 && /^[가-힣A-Za-z]{2,}$/.test(p[0]) && /\d|남성/.test(p[2])) rows.push({ name: p[0], gu: p[1], mok: p[2], phone: "" });
    else bad.push(line);
  }
  return { rows, bad };
}
export function dedupe<T extends { phone: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => !r.phone || (!seen.has(r.phone) && !!seen.add(r.phone)));
}
export function isNight(d: Date): boolean { const h = (d.getUTCHours() + 9) % 24; return h >= 21 || h < 8; }
