// ⛪ 설교·찬양 ① 구절 — 짧은 이름 → 긴 이름 · 두 이름이 서로 맞는지(순수 · 시험 tests/verse-ref-logic.test.mjs).
//   2026-12-08 친구 「짧은 걸 넣으면 긴 걸 알아서」 — 12-05 49번이 「고전 13:4」 / 「고린도전서 13장 14절」로 저장돼
//   성도님 앨범·첫 화면에 14절로 보였다(긴 이름은 담당자가 손으로 따로 쳤다).
//   꼴은 운영 verses 1~49 에 적어 온 그대로: 「고린도전서 13장 4절」 · 시편은 「시편 119편 105절」 · 범위 「5장 16-18절」.
//   줄임말 표는 성경암송 앱 js/pray-share.js BIBLE_ABBR 와 같다(개역개정 원문 파일이 쓰는 66권 줄임말).

const BOOKS = { "창세기": "창", "출애굽기": "출", "레위기": "레", "민수기": "민", "신명기": "신", "여호수아": "수", "사사기": "삿", "룻기": "룻",
  "사무엘상": "삼상", "사무엘하": "삼하", "열왕기상": "왕상", "열왕기하": "왕하", "역대상": "대상", "역대하": "대하", "에스라": "스", "느헤미야": "느",
  "에스더": "에", "욥기": "욥", "시편": "시", "잠언": "잠", "전도서": "전", "아가": "아", "이사야": "사", "예레미야": "렘", "예레미야애가": "애",
  "에스겔": "겔", "다니엘": "단", "호세아": "호", "요엘": "욜", "아모스": "암", "오바댜": "옵", "요나": "욘", "미가": "미", "나훔": "나",
  "하박국": "합", "스바냐": "습", "학개": "학", "스가랴": "슥", "말라기": "말", "마태복음": "마", "마가복음": "막", "누가복음": "눅",
  "요한복음": "요", "사도행전": "행", "로마서": "롬", "고린도전서": "고전", "고린도후서": "고후", "갈라디아서": "갈", "에베소서": "엡",
  "빌립보서": "빌", "골로새서": "골", "데살로니가전서": "살전", "데살로니가후서": "살후", "디모데전서": "딤전", "디모데후서": "딤후",
  "디도서": "딛", "빌레몬서": "몬", "히브리서": "히", "야고보서": "약", "베드로전서": "벧전", "베드로후서": "벧후", "요한일서": "요일",
  "요한이서": "요이", "요한삼서": "요삼", "유다서": "유", "요한계시록": "계" };
const FULL_OF = new Map();
for (const [full, abbr] of Object.entries(BOOKS)) { FULL_OF.set(full, full); FULL_OF.set(abbr, full); }

// 책 · 장 · 절 [- [장] 절] — 「고전 13:4」 · 「고린도전서 13장 4절」 · 「요 3:16-4:2」 · 「요한복음 3장 16절-4장 2절」.
//   책 이름 끝은 숫자가 아니다(「요한2서」 처럼 가운데 숫자는 된다). 장 구분은 「:」·「장」·「편」.
const RE = /^(\S*?[^\d\s])\s*(\d+)\s*(?:[:：]|장|편)\s*(\d+)\s*절?(?:\s*-\s*(?:(\d+)\s*(?:[:：]|장|편)\s*)?(\d+)\s*절?)?$/;

function parse(ref) {
  const s = String(ref ?? "").normalize("NFC").replace(/[~～–—]/g, "-").replace(/\s+/g, " ").trim();
  const m = RE.exec(s);
  if (!m) return null;
  const [ch, v, ch2, v2] = [m[2], m[3], m[4], m[5]].map((x) => (x == null ? null : Number(x)));
  if ([ch, v, ch2, v2].some((n) => n === 0)) return null;
  return { book: m[1], ch, v, ch2: ch2 === ch ? null : ch2, v2 };
}

// 짧은 이름 → 긴 이름. 못 알아들으면 ""(화면은 긴 칸을 건드리지 않는다).
export function refFullOf(ref) {
  const p = parse(ref);
  const full = p && FULL_OF.get(p.book);
  if (!full) return "";
  const u = full === "시편" ? "편" : "장";
  const head = `${full} ${p.ch}${u} ${p.v}`;
  if (p.v2 == null) return head + "절";
  return p.ch2 == null ? `${head}-${p.v2}절` : `${head}절-${p.ch2}${u} ${p.v2}절`;
}

// 장·절 숫자만 — 「13:4」 · 「5:16-18」 · 「3:16-4:2」. 책 이름은 몰라도 된다. 못 읽으면 "".
export function refNums(ref) {
  const p = parse(ref);
  if (!p) return "";
  return `${p.ch}:${p.v}` + (p.v2 == null ? "" : "-" + (p.ch2 == null ? "" : p.ch2 + ":") + p.v2);
}

// 짧은 이름과 긴 이름이 서로 다른가 — 장·절이 다르거나, 두 책 이름을 다 아는데 다를 때만 true.
//   한쪽이 비었거나 못 읽으면 false(말하지 않는다 — 담당자가 일부러 적은 특별한 이름일 수 있다).
export function refMismatch(short, full) {
  const a = parse(short), b = parse(full);
  if (!a || !b) return false;
  if (refNums(short) !== refNums(full)) return true;
  const fa = FULL_OF.get(a.book), fb = FULL_OF.get(b.book);
  return !!(fa && fb && fa !== fb);
}
