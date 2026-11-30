// 📈 2027 신청 분석 — 화면 논리(순수 · DOM 없음 · 2026-11-30). tests/apply-stats-logic.test.mjs 가 같은 파일을 읽는다.
//   수는 서버(apply-stats.ts buildApplyStats)가 센 그대로 — 여기서는 글 · 차례 · 막대 폭만.
//   ⚠️ 세는 법이 바뀌면 howLines 글과 설계(성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §2)도 함께.
export const TABS = [["pos", "직분"], ["gu", "교구"], ["team", "사역"], ["demo", "나이·성별·등록년"], ["day", "날짜"]];
export const INSIGHT_MIN = 30;   // 「한눈에」에서 신청률을 견줄 때 분모가 이보다 작은 칸은 뺀다(몇 분뿐인 칸이 0%로 맨 위에 오지 않게)
export const NO_DIR = "교인명부가 없어 나눌 수 없어요";
export const NO_GU = "교구 없음";   // 서버 apply-stats.ts NO_GU 와 같은 글자(시험이 맞댄다)
const STATUS_SHORT = { "신청완료": "신청", "접수완료": "접수", "임명확정": "임명" };

const num = (n) => Number(n || 0).toLocaleString("ko-KR");
export const pct = (n, d) => (d > 0 ? Math.round((n * 1000) / d) / 10 : null);
export const pctText = (n, d) => { const p = pct(n, d); return p === null ? "—" : p + "%"; };
export const barWidth = (n, d) => { const p = pct(n, d); return p === null ? 0 : Math.max(0, Math.min(100, p)); };
export const statusShort = (s) => STATUS_SHORT[s] || s;
const kstTime = (iso) => {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ") : "";
};

const CARRY_TITLE = "2026 섬김 · 2027 아직 신청 안 함";
export function summaryCards(d) {
  const s = d.summary, c = s.carry;
  return [
    { key: "applicants", title: "신청한 분", value: num(s.applicants) + "분", sub: "건수 " + num(s.rows) + "건" },
    { key: "status", title: "상태(건)", value: `신청 ${num(s.status.apply)} · 접수 ${num(s.status.accept)} · 임명 ${num(s.status.appoint)}`, sub: "취소·미채택·시험 참여자의 앱 신청은 빼고" },
    { key: "unlinked", title: "교적 못 맞춤", value: num(s.unlinked) + "분", sub: "직분·교구로 나뉘지 않아요" },
    c ? { key: "carry", title: CARRY_TITLE, value: num(c.notyet) + "분", sub: c.served ? `2026에 섬기신 ${num(c.served)}분 중 ${pctText(c.notyet, c.served)}` : "2026에 섬기신 분이 없어요", act: c.notyet > 0 }
      : { key: "carry", title: CARRY_TITLE, value: "—", sub: NO_DIR },
  ];
}
export function carryNote(d) {
  const s = d.summary;
  return s.carry && s.unlinkedRows > 0 ? `교적 못 맞춘 신청 ${num(s.unlinkedRows)}건이 있어 이 수가 실제보다 많을 수 있어요` : "";
}

// 「한눈에」 — 규칙으로 뽑는 문장(AI 아님). 동률이면 앞 차례(서버가 정한 차례)가 이긴다.
const ratio = (c) => c.applied / c.base;   // 견줄 때는 반올림한 pct 가 아니라 정확한 비율로
export function insightLines(d) {
  const out = [];
  if (d.positions) {
    const det = d.positions.flatMap((g) => g.details).filter((c) => c.key !== "직분 없음" && c.base >= INSIGHT_MIN);
    if (det.length) {
      const low = det.reduce((a, c) => (ratio(c) < ratio(a) ? c : a));
      out.push(`신청률이 가장 낮은 직분: ${low.key} ${pctText(low.applied, low.base)} (${num(low.applied)}/${num(low.base)}분)`);
    }
  }
  if (d.teams.emptyCount > 0) out.push(`아직 신청이 없는 팀: ${num(d.teams.emptyCount)}곳`);
  if (d.gus) {
    const gs = d.gus.filter((c) => c.key !== NO_GU && c.base >= INSIGHT_MIN);
    if (gs.length) {
      const hi = gs.reduce((a, c) => (ratio(c) > ratio(a) ? c : a));
      out.push(`신청률이 가장 높은 교구: ${hi.key} ${pctText(hi.applied, hi.base)}`);
    }
  }
  return out;
}

// 「셈」 — 첫 줄(분모)은 화면에 늘 보이고, 나머지는 접어 둔다
export function howLines(d) {
  const s = d.summary, out = [];
  out.push(s.base === null ? "분모: " + NO_DIR : `분모: ${d.baseLabel} ${num(s.base)}분 — 신청률 = 그 칸에서 신청한 분 ÷ 그 칸의 교인 수`);
  if (d.sourceDate) out.push("교인명부 기준일 " + d.sourceDate);
  out.push("「신청한 분」은 사람 기준 — 신청·접수·임명(앱과 종이 명단 모두)");
  out.push(`뺀 것: 취소·미채택 ${num(s.dropped)}건 · 🧪 시험 참여자의 앱 신청 ${num(s.testerRows)}건(종이 명단 줄은 셈)`);
  if (s.outsideBase) out.push(`분모 밖(교회학교·학생 또는 명부에 없음) 신청 ${num(s.outsideBase)}분은 직분·교구·나이·등록년 칸에서 뺐어요`);
  out.push("2026 섬김 카드는 2026에 섬긴 교인명부 전체(교회학교·학생 포함)를 세고, 직분 표의 「2026 섬김」 칸은 분모 안의 분만 세어서 표의 합이 카드와 다를 수 있어요");
  out.push("등록년은 교인명부의 등록일 해 — 2019년 이전은 하나로 묶고, 등록일이 없는 분은 「등록일 모름」");
  out.push("종이 명단은 실제 신청일이 아니라 올린 날로 잡혀요");
  out.push("2026 비교는 2026 사역 이력 가운데 교적과 이어진 줄만 써요(그 앞 해는 쓰지 않아요)");
  const t = kstTime(d.now);
  if (t) out.push("기준 시각 " + t + " (한국 시각)");
  return out;
}

export function dayRows(days) {
  const max = Math.max(1, ...days.map((x) => x.cumApp + x.cumPaper));
  const w = (n) => Math.round((n * 1000) / max) / 10;
  return days.map((x) => ({ day: x.day.slice(5).replace("-", "/"), add: x.app + x.paper, app: x.app, paper: x.paper,
    cum: x.cumApp + x.cumPaper, wApp: w(x.cumApp), wPaper: w(x.cumPaper) }));
}
export const teamBadge = (x) => (x.kind === "appoint" ? "임명직" : x.empty ? "빈자리" : "");
const AXIS_LABEL = { pos: "직분", posDetail: "직분", gu: "교구", age: "연령대", sex: "성별", reg: "등록년", team: "팀" };
export function cellTitle(axis, value) {
  const v = axis === "team" ? String(value).slice(String(value).indexOf("|") + 1) : String(value);
  return `${AXIS_LABEL[axis] || ""} · ${v}`;
}
export function peopleLine(r) {
  const sub = [r.who, r.posDetail].filter(Boolean).join(" · ");
  const extra = r.teams && r.teams.length ? r.teams.map((x) => `${x.team}(${statusShort(x.status)})`).join(" · ")
    : r.served && r.served.length ? "2026: " + r.served.map((x) => x.team).join(" · ") : "";
  return { sub, extra };
}
