// 새가족 — 화면의 순수 규칙·말(2026-10-07 · 설계 v2 성경암송 docs/superpowers/specs/2026-10-07-newfamily-design.md §6)
//   화면(cards.js·board.js·staff.js·card-form.js)과 시험(tests/nf-logic.test.mjs)이 같은 파일을 읽는다 — document·window 를 만지지 않는다.
//   ⚠️ 막는 것은 서버다(nf-db.ts). 여기는 「무엇을 보일지」와 「서버에 보낼 꼴」만.

export const KIND_LABEL = { greeter: "영접팀", lead: "정착팀 총무", helper: "섬김이", pastor: "새가족 목사님" };
export const KIND_OPTIONS = [
  { value: "greeter", label: "영접팀", hint: "카드 넣기 · 사진" },
  { value: "lead", label: "정착팀 총무", hint: "섬김이 배정" },
  { value: "helper", label: "섬김이", hint: "맡은 새가족 · 교육 체크는 성경암송 앱에서" },
  { value: "pastor", label: "새가족 목사님", hint: "교육 상태 확인 · 교구 배정" },
];
export const SERVICES = ["1부", "2부", "3부", "찬양", "수요", "그 밖"];
export const BAPTIZED_LABEL = { yes: "받음", no: "안 받음", unknown: "모름" };
// 현황 화면의 묶음 차례 — 누군가 할 일이 있는 단계가 위로
export const STAGE_ORDER = ["before", "learning", "class", "complete", "stopped", "info"];
export const STAGE_HINT = {
  before: "섬김이를 정하고, 앱에서 「교육중」을 체크해요", learning: "섬김이 교육 중", class: "통합교육(목사님 교육)",
  complete: "교구를 정하고 환영식에 모셔요", stopped: "교육을 멈춘 분", info: "수료 대상이 아닌 분(정보만)",
};

const WORDS = {
  "not-assigned": "맡은 일이 아니에요",
  "chief-only": "새가족 운영팀만 할 수 있어요",
  "no-consent": "카드 아래 「개인정보 제공에 동의합니다」에 체크하셨는지 보고 표시해 주세요",
  "bad-date": "날짜를 다시 골라 주세요 (앞날은 안 돼요)",
  "bad-service": "예배를 다시 골라 주세요",
  "no-name": "이름을 적어 주세요",
  "bad-name": "이름·목장에는 \" \\ , ( ) | 를 쓸 수 없어요",
  "no-target": "수료 대상인지 「예 / 아니오」를 사람마다 골라 주세요",
  "bad-gender": "성별을 다시 골라 주세요",
  "bad-birth": "생년월일을 다시 적어 주세요 (예: 19591015)",
  "bad-phone": "전화번호를 다시 적어 주세요",
  "bad-baptized": "세례를 다시 골라 주세요",
  "too-long": "글이 너무 길어요",
  "too-many": "한 카드에 사람은 8분, 인도자는 2분까지예요",
  "self-and-guide": "「스스로 오심」이면 인도자를 비워 주세요",
  changed: "그사이 다른 분이 고쳤어요 — 새로 불러올게요",
  "has-progress": "섬김이가 배정됐거나 교육 체크가 있는 분은 카드에서 뺄 수 없어요",
  "not-target": "수료 대상이 아닌 분이에요",
  stopped: "교육중단한 분이에요 — 먼저 중단을 풀어 주세요",
  resting: "쉬는 중인 섬김이예요",
  "helper-taken": "그 섬김이 줄은 다른 계정과 이어져 있어요",
  "no-kind": "하는 일을 하나 이상 골라 주세요",
  "bad-kind": "하는 일을 다시 골라 주세요",
  "not-team": "새가족 섬김 역할이 없는 분이에요 — 새로 불러와 주세요",
  "bad-photo": "사진 파일을 읽지 못했어요 — 다시 찍어 주세요",
  "too-big": "사진이 너무 커요 — 다시 찍어 주세요",
  "no-photo": "아직 사진이 없어요",
  "bad-which": "잘못된 요청이에요",
  confirmed: "수료번호를 드린 분은 바꿀 수 없어요",
  "bad-id": "잘못된 요청이에요 — 새로 불러와 주세요",
  already: "이미 확정한 등록식이에요 — 새로 불러와 주세요",
  empty: "참석으로 표시한 분이 없어요",
  "bad-input": "잘못된 요청이에요 — 새로 불러와 주세요",
  "not-ready": "수료완료한 분부터 교구를 정할 수 있어요", "in-ceremony": "환영식 명단에서 먼저 빼 주세요",
  finished: "수료완료한 분은 섬김이를 바꿀 수 없어요",
  "has-checks": "교육 체크가 있는 분이에요",
  "bad-parish": "교구를 목록에서 골라 주세요 (예: 믿음-35)",
};
export const nfWord = (code) => WORDS[code] || "";

// ── 생년월일 ─────────────────────────────────────────────────────────────
// 손으로 친 것 → "YYYY-MM-DD". 빈칸은 "" · 못 읽으면 null. 여덟 자리(19591015)·여섯 자리(591015)·구분 글자(59.10.15 · 1959-10-15)를 받는다.
//   두 자리 해는 올해 두 자리보다 크면 1900년대(종이 카드에 「59년」으로 적는다).
export function birthIn(text, todayYear) {
  const raw = String(text ?? "").trim();
  if (!raw) return "";
  let parts = raw.split(/[^0-9]+/).filter(Boolean);
  if (parts.length === 1) {
    const d = parts[0];
    if (d.length === 8) parts = [d.slice(0, 4), d.slice(4, 6), d.slice(6)];
    else if (d.length === 6) parts = [d.slice(0, 2), d.slice(2, 4), d.slice(4)];
    else return null;
  }
  if (parts.length !== 3) return null;
  let [y, m, d] = parts.map(Number);
  if (parts[0].length <= 2) y += y > todayYear % 100 ? 1900 : 2000;
  const s = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const t = new Date(s + "T00:00:00Z");
  return !isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s ? s : null;
}
export const birthText = (s) => (s ? s.replace(/-/g, ".") : "");

// ── 카드 폼 ──────────────────────────────────────────────────────────────
export const blankPerson = (first) => ({ id: "", relation: first ? "본인" : "", name: "", gender: "", birth: "", birthLunar: false, phone: "", tel: "", baptized: "unknown", target: null });
export const blankGuide = () => ({ name: "", mok: "", phone: "" });

// nfCardGet 의 답 → 폼 값(없으면 새 카드)
export function cardToForm(r, today) {
  if (!r) return { cardId: "", base: "", regDate: today, service: "", helperId: "", address: "", carNo: "", note: "", selfCome: false, draft: false,
    consent: false, people: [blankPerson(true)], guides: [blankGuide(), blankGuide()] };
  const c = r.card || {};
  const guides = (r.guides || []).map((g) => ({ name: g.name || "", mok: g.mok || "", phone: g.phone || "" }));
  while (guides.length < 2) guides.push(blankGuide());
  return {
    cardId: c.id || "", base: c.updatedAt || "", regDate: c.regDate || today, service: c.service || "", helperId: "",
    address: c.address || "", carNo: c.carNo || "", note: c.note || "", selfCome: c.selfCome === true, draft: c.draft === true, consent: true,
    people: (r.people || []).map((p) => ({ id: p.id, relation: p.relation || "", name: p.name || "", gender: p.gender || "", birth: birthText(p.birth),
      birthLunar: p.birthLunar === true, phone: p.phone || "", tel: p.tel || "", baptized: p.baptized || "unknown", target: p.target === true })),
    guides,
  };
}

// 폼 값 → 서버 몸통. 틀리면 { error: 한국말 }(서버에 보내기 전에 잡는 것 — 서버가 같은 것을 다시 본다).
export function formToCard(f, todayYear) {
  if (!f.consent) return { error: nfWord("no-consent") };
  const people = [];
  for (let i = 0; i < f.people.length; i++) {
    const p = f.people[i];
    const name = String(p.name || "").trim();
    if (!name) {
      if (i === 0) return { error: "새가족의 이름을 적어 주세요" };
      continue;                                   // 이름 없는 가족 줄은 빈 줄로 보고 건너뛴다
    }
    const birth = birthIn(p.birth, todayYear);
    if (birth === null) return { error: `${name} 님의 ${nfWord("bad-birth")}` };
    if (typeof p.target !== "boolean") return { error: `${name} 님이 ${nfWord("no-target")}` };
    people.push({ ...(p.id ? { id: p.id } : {}), relation: i === 0 ? "본인" : String(p.relation || "").trim(), name, gender: p.gender || "",
      birth, birth_lunar: !!birth && p.birthLunar === true, phone: p.phone || "", tel: p.tel || "", baptized: p.baptized || "unknown", target: p.target });
  }
  const guides = f.selfCome ? [] : f.guides.filter((g) => String(g.name || "").trim())
    .map((g) => ({ name: String(g.name).trim(), mok: String(g.mok || "").trim(), phone: g.phone || "" }));
  return { body: {
    ...(f.cardId ? { card_id: f.cardId, base: f.base } : {}),
    consent: true, reg_date: f.regDate, service: f.service || "", ...(f.helperId ? { helper_id: f.helperId } : {}), address: f.address || "", car_no: f.carNo || "",
    note: f.note || "", self_come: f.selfCome === true, draft: f.draft === true, people, guides,
  } };
}

// ── 명단 ─────────────────────────────────────────────────────────────────
// 한 분의 둘째 줄 — 「여 · 60대 · 3부 · 10.04 등록」
export function personLine(p) {
  const reg = p.regDate ? `${Number(p.regDate.slice(5, 7))}.${p.regDate.slice(8, 10)} 등록` : "";
  return [p.relation && p.relation !== "본인" ? p.relation : "", p.gender, p.ageBand, p.service, reg].filter(Boolean).join(" · ");
}
// 카드 목록의 전화 — 휴대전화 · 집 전화(있는 것만 · 같으면 한 번)
export const phonesOf = (p) => [...new Set([p.phone, p.tel].filter(Boolean))];
export const guideLine = (p) => ((p.guides || []).length ? "인도 " + p.guides.map((g) => (g.mok ? `${g.name}(${g.mok})` : g.name)).join(", ") : "");
export const stageText = (p) => p.stageLabel || "";

// 앱에서 체크한 것 — 「통합교육 10.09 · 수료완료 10.12」
const CHECK_NAMES = [["learningOn", "교육중"], ["classOn", "통합교육"], ["doneOn", "수료완료"], ["stoppedOn", "교육중단"]];
export const checkLine = (p) => CHECK_NAMES.filter(([k]) => p.checks?.[k])
  .map(([k, name]) => `${name} ${p.checks[k].slice(5, 7)}.${p.checks[k].slice(8, 10)}`).join(" · ");

// 단계별 묶음 — STAGE_ORDER 차례 · 비어 있는 단계는 뺀다 · 이름 찾기(q) · 수료완료는 교구를 정할 분 → 환영식 기다리는 분 → 마친 분
const waitRank = (p) => (p.certNo ? 2 : p.parish ? 1 : 0);
export function groupByStage(people, q = "") {
  const k = String(q || "").trim();
  const list = (people || []).filter((p) => !k || String(p.name || "").includes(k));
  return STAGE_ORDER.map((stage) => {
    const ps = list.filter((p) => p.stage === stage);
    if (stage === "complete") ps.sort((a, b) => waitRank(a) - waitRank(b));
    return { stage, label: ps[0]?.stageLabel || stage, hint: STAGE_HINT[stage] || "", people: ps };
  }).filter((g) => g.people.length);
}

// 카드별 묶음(새가족 카드 메뉴) — 카드 정보(cards)에 그 카드의 사람들을 붙인다 · 등록일 늦은 것부터
export function groupByCard(cards, people) {
  const by = new Map();
  for (const p of people || []) by.set(p.cardId, [...(by.get(p.cardId) || []), p]);
  return (cards || []).map((c) => ({ ...c, people: (by.get(c.id) || []).sort((a, b) => (a.relation === "본인" ? -1 : b.relation === "본인" ? 1 : 0)) }))
    .sort((a, b) => (a.regDate < b.regDate ? 1 : a.regDate > b.regDate ? -1 : 0));
}

// 새가족 카드의 거르기 — 이름 셋(새가족 name · 섬김이 helper · 전도자=인도자 guide)은 적은 것이 모두 맞아야 · 띄어쓰기 무시
//   기간(from·to "YYYY-MM-DD" · 양 끝 포함)은 카드의 등록일. 받는 카드는 groupByCard 의 것 + guides
export function filterCards(cards, { name = "", helper = "", guide = "", from = "", to = "" } = {}) {
  const flat = (v) => String(v || "").replace(/\s+/g, "");
  const has = (list, q) => !flat(q) || list.some((v) => flat(v).includes(flat(q)));
  return (cards || []).filter((c) => has(c.people.map((p) => p.name), name) && has(c.people.map((p) => p.helperName), helper)
    && has((c.guides || []).map((g) => g.name), guide)
    && (!from || (!!c.regDate && c.regDate >= from)) && (!to || (!!c.regDate && c.regDate <= to)));
}
export const PERIODS = [{ key: "all", label: "전체" }, { key: "month", label: "이번 달" }, { key: "last", label: "지난달" }, { key: "year", label: "올해" }];
export function periodRange(key, today) {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  const day = (yy, mm, dd) => new Date(Date.UTC(yy, mm - 1, dd)).toISOString().slice(0, 10);   // 0일 = 앞 달의 끝날
  if (key === "month") return { from: day(y, m, 1), to: day(y, m + 1, 0) };
  if (key === "last") return { from: day(y, m - 1, 1), to: day(y, m, 0) };
  if (key === "year") return { from: `${y}-01-01`, to: `${y}-12-31` };
  return { from: "", to: "" };
}

// PC 표의 머리글 정렬 — 카드 단위(가족은 함께 움직인다). 이름·상태·전화는 첫 분(본인), 섬김이·전도자는 적힌 첫 분.
//   상태는 단계 차례(STAGE_ORDER) · 빈칸은 어느 방향이든 맨 아래 · 같으면 등록일 늦은 것부터
const SORT_VALUE = {
  date: (c) => c.regDate || "",
  name: (c) => c.people[0]?.name || "",
  stage: (c) => { const i = STAGE_ORDER.indexOf(c.people[0]?.stage); return i < 0 ? "" : String(i); },
  phone: (c) => (c.people[0] ? phonesOf(c.people[0])[0] || "" : ""),
  helper: (c) => c.people.find((p) => p.helperName)?.helperName || "",
  guide: (c) => c.guides?.[0]?.name || "",
};
export function sortCards(cards, { key = "date", dir = "desc" } = {}) {
  const value = SORT_VALUE[key] || SORT_VALUE.date, sign = dir === "asc" ? 1 : -1;
  return [...(cards || [])].sort((a, b) => {
    const x = value(a), y = value(b);
    if (!x !== !y) return x ? -1 : 1;
    return sign * x.localeCompare(y, "ko") || String(b.regDate || "").localeCompare(String(a.regDate || ""));
  });
}

// 「🗑 카드 지우기」 확인 창 — 수료번호를 드린 분이 있으면 blocked(서버도 confirmed 로 막는다)
export function cardDeleteAsk(card) {
  const people = card?.people || [];
  const done = people.filter((p) => p.certNo);
  if (done.length) return { blocked: true, title: "지울 수 없는 카드예요",
    text: `${done.map((p) => p.name).join(", ")} 님은 수료번호를 드린 분이라 이 카드는 지울 수 없어요.` };
  return { blocked: false, title: "이 카드를 지울까요?",
    text: `${people.map((p) => p.name).join(", ")} — ${people.length}분의 기록과 인도자 · 교육 체크 · 사진이 모두 지워지고 되돌릴 수 없어요.` };
}

// 카드 창의 「담당 섬김이」 — got = nfCardGet 의 답(새 카드는 null). open = 아직 정할 분이 있다 · names = 이미 정해진 섬김이
//   누가 실제로 배정되는지(수료 대상·교육 상태)는 서버가 본다. 이미 정한 분은 카드에서 바꾸지 않는다(「새가족 현황」에서).
export function cardHelpers(got) {
  const people = got?.people || [];
  return { open: !got || people.some((p) => !p.helperId), names: [...new Set(people.map((p) => p.helperName).filter(Boolean))] };
}

// 섬김이 고르기 — 쉬는 중인 분은 뺀다 · 「이섬김 · 3부 · 지금 2분」 · 맡은 수가 적은 분부터
export function helperOptions(helpers, { withClear = false } = {}) {
  const opts = (helpers || []).filter((h) => !h.resting).sort((a, b) => a.load - b.load || a.name.localeCompare(b.name, "ko"))
    .map((h) => ({ value: h.id, label: [h.name, h.services, `지금 ${h.load}분`].filter(Boolean).join(" · ") }));
  return withClear ? [...opts, { value: "", label: "배정 풀기" }] : opts;
}

// 명부에서 찾은 분 → 고르기 줄 · 목장 글자(교적 목장이 있으면 그것, 없으면 소속-세부)
export const foundMok = (p) => p.church_mok || [p.group, p.sub].filter(Boolean).join("-");
export const foundOptions = (people) => (people || []).map((p, i) => ({ value: String(i), label: [p.name, foundMok(p), p.position].filter(Boolean).join(" · ") }));

// ── 사진 줄이기 ──────────────────────────────────────────────────────────
// 긴 변을 max 로 — 작으면 그대로
export function shrinkSize(w, h, max = 1600) {
  const long = Math.max(w, h);
  if (!(long > max)) return { w, h };
  const k = max / long;
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

// ── 등록식 ───────────────────────────────────────────────────────────────
// 「교구 배정 뒤 12일째」 — 후보가 얼마나 기다리셨는지(교구를 정한 날부터 · 한국 날짜)
export function waitDays(parishAt, today) {
  if (!parishAt || !today) return "";
  const from = new Date(new Date(parishAt).getTime() + 9 * 3600000).toISOString().slice(0, 10);
  const n = Math.round((Date.parse(today + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000);
  return n <= 0 ? "오늘 교구 배정" : `교구 배정 뒤 ${n}일`;
}
// 후보 고르기 줄 — 「김하늘 · 믿음-35 · 섬김이 이섬김」 · 사정을 적어 둔 분은 오른쪽에
export const candOptions = (cands) => (cands || []).map((p) => ({ value: p.id,
  label: [p.name, p.parish, p.helperName ? "섬김이 " + p.helperName : ""].filter(Boolean).join(" · "), hint: p.waitNote ? "사정 있음" : "" }));
export const exportName = (heldOn) => `새가족_등록식_명단_${String(heldOn || "").replace(/-/g, "")}.xlsx`;
// 확정 확인 창의 글 — 몇 분께 몇 번부터 · 못 오시는 분은 후보로 · 되돌릴 수 없음
export function confirmText({ count, away, nextNo }) {
  const out = [`참석으로 표시한 ${count}분께 수료번호를 ${nextNo}번부터 이름순으로 드려요.`];
  if (away > 0) out.push(`「못 오심」 ${away}분은 번호 없이 후보로 돌아가요.`);
  out.push("확정한 뒤에는 되돌릴 수 없어요 — 번호를 이미 드린 것이 되기 때문이에요.");
  return out;
}

// ── 통계 ─────────────────────────────────────────────────────────────────
// 「등록」을 세는 기준 날짜 — 서버 nf-rules.ts NF_BASES 와 같은 값(시험이 본다)
export const BASIS_OPTIONS = [
  { value: "registered", label: "수료완료를 체크한 날", hint: "그해에 앱에서 수료완료를 체크한 분" },
  { value: "card", label: "카드를 쓴 날", hint: "그해에 오신 분 가운데 몇 분이 수료완료까지 가셨는지" },
  { value: "parish", label: "교구가 배정된 날", hint: "그해에 교구를 배정한 분" },
  { value: "ceremony", label: "등록식 날", hint: "그해 등록식에서 수료번호를 받은 분" },
];
// 표의 「등록」 칸 이름 — 기준에 따라
export const DONE_LABEL = { registered: "수료완료", card: "수료완료", parish: "교구 배정", ceremony: "등록식" };
// 「63%」 — 수료 대상이 없으면 빈칸
export const rateText = (done, target) => (target > 0 ? `${Math.round((done / target) * 100)}%` : "");
// 해 고르기 — 숫자가 있는 해 + 지금 보는 해 + 올해 · 늦은 해부터
export function yearOptions(years, cur, thisYear) {
  const set = new Set([...(years || []).map((y) => y.year), cur, thisYear].filter(Boolean));
  return [...set].sort((a, b) => b - a).map((y) => ({ value: String(y), label: `${y}년` }));
}
// 엑셀 한 장 — 맨 위에 기준을 적는다(기준이 다른 두 숫자를 나란히 놓고 헷갈리지 않게)
export function statsSheet(d) {
  const done = DONE_LABEL[d.basis] || "등록";
  const rows = [["새가족 통계"], [`세는 기준: ${d.basisLabel} · 받은 날 ${d.today}`], [],
    ["해", "오신 분", "수료 대상", done], ...d.years.map((y) => [`${y.year}년`, y.came, y.target, y.done]), [],
    [`${d.year}년`, "오신 분", "수료 대상", done], ...d.months.map((m) => [`${Number(m.ym.slice(5))}월`, m.came, m.target, m.done])];
  return { name: `새가족_통계_${d.basis}_${String(d.today || "").replace(/-/g, "")}.xlsx`, rows };
}
