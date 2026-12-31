// 바꾼 기록 — 총괄 관리자(super)만. 최근 100건.
// 「교인명부 기록」(people.*)은 따로 본다 — 찾기·보기가 많아 바꾼 일을 덮지 않게(서버 auditList 의 kind · 2026-09-29).
// 성경필사(암송): event.* 는 「바꾼 기록」, people.lookup·people.fill 은 people.* 라 「교인명부 기록」으로 간다.
// people.lookup 은 다섯 곳이 남긴다 — 성경필사 evPeopleLookup·evPerson(detail 에 from 없음) · 사역신청·담당자 ministryPerson
// (from:"ministry" · 2026-09-30 검토 5) · 사역 이력 줄 창(from:"history") · 사역 이력 올리기 살펴보기(from:"history-check" · 2026-10-01)
// · 사역 이력 고치기(from:"history-edit" · 후보에 영향 줄 칸을 고쳐 다시 맞췄을 때 · 2026-10-01 최종 검토).
// · 교육신청 대신 등록(from:"education") · 봉사 당번 대신 넣기(from:"duty" · 2026-10-06).
// 이름은 labelOf 가 detail 을 보고 가른다(LABEL 만 보면 사역신청 열람이 「성경필사」로 찍힌다).
import { esc, kstTime, errorText } from "../../core/ui.js";

const TITLE = `<h2 class="page-title">📜 바꾼 기록</h2>`;
// 시험(tests/audit.test.mjs)이 읽으려고 내보낸다 — 화면 동작은 그대로
export const LABEL = {
  register: "승인 요청", "register.update": "요청 고침",
  "members.approve": "승인", "members.roles": "역할 바꿈", "members.status": "상태 바꿈",
  "ministry.status": "사역 상태 바꿈", "ministry.delete": "사역 신청 삭제",
  "ministry.catalog": "사역팀 정보 고침", "ministry.order": "사역팀 차례 바꿈",
  "ministry.paper": "종이 명단 넣음",
  "ministry.tester": "사역 시험 참여자",
  "ministry.phoneclear": "사역 번호 지움",
  "history.request": "사역 이력 정정 신청 처리", "history.request.delete": "사역 이력 정정 신청 삭제",
  "people.search": "명부 찾기", "people.view": "교인 보기", "people.export": "명부 내려받기", "people.import": "명부 올림",
  "people.linksync": "기록 잇기 맞추기",
  "people.link": "교적 잇기",
  // 🤖 성도 묻기(시험판 · 2026-10-15) — detail {q(질문 앞 120자), status, total, error?} · 다시 세기 {status, total, dropped}
  "people.ask": "성도 묻기(AI)", "people.ask.run": "성도 묻기(조건 고쳐 다시)",
  // 🏠 심방 준비 한 장(2026-10-15) — detail {name}(people.view 와 같은 꼴)
  "people.visit": "심방 준비 봄",
  // 성경필사(암송) — detail 모양은 서버 index.ts 의 audit() 호출과 한 벌(tests/audit.test.mjs 가 못 박는다)
  "event.create": "성경필사 회차 만듦", "event.settings": "성경필사 회차 설정 바꿈",
  "event.add": "성경필사 명단 더함", "event.edit": "성경필사 명단 고침", "event.delete": "성경필사 명단 뺌",
  "event.upload": "성경필사 명단 올림",
  "people.applylist": "📈 신청 분석 · 아직 안 한 분 명단", "people.lookup": "명부 찾기(성경필사)", "people.fill": "명부로 빈칸 채움(성경필사)",
  // 사역 이력(2026-10-01) — detail 모양은 서버 history-db.ts 의 audit() 호출과 한 벌(tests/audit.test.mjs 가 못 박는다)
  "history.upload": "사역 이력 올림", "history.add": "사역 이력 줄 더함", "history.edit": "사역 이력 줄 고침",
  "history.delete": "사역 이력 줄 뺌", "history.link": "사역 이력 교적 잇기", "history.rematch": "사역 이력 다시 맞춤",
  "history.export": "사역 이력 내려받음",
  // 교육신청(2026-10-05) — detail 은 서버 edu-db.ts 의 audit() 호출과 한 벌(이름 없이 id·수만)
  "edu.course.save": "강좌 저장(교육)", "edu.course.copy": "강좌 복사(교육)", "edu.sessions": "회차 저장(교육)",
  "edu.enroll.set": "신청 상태 바꿈(교육)", "edu.enroll.add": "대신 등록(교육)", "edu.enroll.fee": "교재비·메모 고침(교육)",
  "edu.export": "신청 명단 내려받음(교육)",
  // 강좌별 담당자(2026-10-05) — detail {course, count}(이름 없음 · target 도 강좌 id) · 강사 지정이면 kind:'teacher' 가 더 붙는다
  "edu.staff.set": "강좌 담당자 지정(교육)",
  // 출석부(2단계 · 2026-10-05) — detail 은 서버 edu-db.ts 의 audit() 호출과 한 벌(id·수만 · 이름·상태 없음)
  //   set {course, session, no, enrollment} · bulk {course, session, no, count} · export {course, count, sessions}
  "edu.attend.set": "출석 체크(교육)", "edu.attend.bulk": "출석 한꺼번에 체크(교육)", "edu.attend.export": "출석 현황 내려받음(교육)",
  // 수료(3단계 · 2026-10-05) — detail 은 서버 edu-db.ts 의 audit() 호출과 한 벌(id·수·칸 이름만 · 이름·번호·이미지 없음)
  //   check {enrollment, done} · issue {course, count, fresh, restored, ids} · revoke {enrollment} · print {course, count} · settings {fields}
  "edu.cert.check": "수료 확인 체크(교육)", "edu.cert.issue": "수료 확정(교육)", "edu.cert.revoke": "수료 취소(교육)",
  "edu.cert.print": "수료증 인쇄(교육)", "edu.cert.settings": "수료증 설정 바꿈(교육)",
  // 봉사 당번(2026-10-06) — detail 은 서버 duty-db.ts 의 audit() 호출과 한 벌(이름 없이 id·수·날짜만 · target 은 당번 id)
  //   board.save {status, created?, was?} · staff.set {count} · line.save {line, created, kept, updated, made} · line.remove {line, deleted, kept} ·
  //   date.add {date, made, existed} · day.set {date, op, active?} · days.off {from, to, off, days, active} · slot.set {slot, capacity?, off?, active} ·
  //   slot.delete {slot} · sign.add {slot, signup, app, revived, force, locked} · sign.remove {signup, date, locked} ·
  //   sign.move {signup, from, to, slot, force} · sign.note {signup, has} · sign.askclear {signup} · export {from, to, count} ·
  //   sign.restore {signup, date, force, locked}. 거절된 명부 고르기는 people.lookup {q, count, from:"duty", pick:true}(아래 detailText).
  "duty.board.save": "당번 저장(봉사 당번)", "duty.staff.set": "당번 담당자 지정(봉사 당번)",
  "duty.line.save": "자리 틀 저장(봉사 당번)", "duty.line.remove": "자리 틀 뺌(봉사 당번)", "duty.date.add": "날짜 더함(봉사 당번)",
  "duty.day.set": "날짜 확정·메모(봉사 당번)", "duty.days.off": "쉬는 날 바꿈(봉사 당번)",
  "duty.slot.set": "자리 고침(봉사 당번)", "duty.slot.delete": "자리 지움(봉사 당번)",
  "duty.sign.add": "대신 넣음(봉사 당번)", "duty.sign.remove": "당번에서 뺌(봉사 당번)", "duty.sign.move": "자리 옮김(봉사 당번)",
  "duty.sign.restore": "빠진 분 다시 넣음(봉사 당번)",
  "duty.sign.note": "담당자 메모 고침(봉사 당번)", "duty.sign.askclear": "못 온다는 표시 거둠(봉사 당번)",
  "duty.export": "당번 명단 내려받음(봉사 당번)",
  // 👥 봉사자 엑셀(2026-10-07) — detail {year, count, boards}(이름 없음) · target 은 좁힌 당번 id(볼 수 있는 당번 모두면 빈 글).
  //   내려가는 것은 이름·소속이 든 명단이라 「명단」이라고 적는다(독립 검토 반영 — 「수」만 받은 것처럼 읽히지 않게)
  "duty.people.export": "봉사자 명단 내려받음(봉사 당번)",
};
// 봉사 당번 기록 줄의 말(상태·날짜 op)
const DUTY_STATUS = { draft: "준비 중", open: "받는 중", closed: "지원 멈춤", archived: "보관" };   // 서버 duty-rules.ts DUTY_STATUS_LABEL 과 같다
const DUTY_DAY_OP = { confirm: "확정", unconfirm: "확정 풂", note: "메모 고침" };
// 수료증 설정 칸 이름(edu.cert.settings 의 fields)
const CERT_FIELD = { issuer: "발급 명의", body: "문안", seal: "직인" };
// detail 로 가르는 이름 — 같은 action 을 여러 화면이 남길 때(칸 이름·값은 서버 events-person.ts ministryLookupLog 와 한 벌)
export const LOOKUP_MINISTRY = "명부 찾기(사역신청·담당자)";
export const LOOKUP_HISTORY = "명부 찾기(사역 이력)";
// 사역 이력 올리기 살펴보기 — 새 줄을 교인명부에 맞춰 본 것(이어진 수가 명부의 답이다 · 2026-10-01 최종 검토)
export const LOOKUP_HISTORY_CHECK = "명부 찾기(사역 이력 살펴보기)";
// 사역 이력 고치기 — 줄 창에서 후보에 영향 줄 칸(이름·직분·목장·팀·해·신규유지)을 고쳐 다시 맞춘 것(이름 떠보기 흔적)
export const LOOKUP_HISTORY_EDIT = "명부 찾기(사역 이력 고치기)";
// 교육신청 대신 등록 — 교인명부에서 이름으로 찾은 것(from:"education")
export const LOOKUP_EDUCATION = "명부 찾기(교육신청)";
// 봉사 당번 대신 넣기 — 교인명부에서 이름으로 찾은 것(from:"duty")
export const LOOKUP_DUTY = "명부 찾기(봉사 당번)";
// 새가족 카드의 인도자를 고르며 그분 전화를 가져간 것(from:"newfamily" · phone)
export const LOOKUP_NF_PHONE = "명부에서 전화 가져옴(새가족 인도자)";
export function labelOf(r) {
  const a = (r && r.action) || "";
  if (a === "people.lookup" && r.detail && r.detail.from === "ministry") return LOOKUP_MINISTRY;
  if (a === "people.lookup" && r.detail && r.detail.from === "history") return LOOKUP_HISTORY;
  if (a === "people.lookup" && r.detail && r.detail.from === "history-check") return LOOKUP_HISTORY_CHECK;
  if (a === "people.lookup" && r.detail && r.detail.from === "history-edit") return LOOKUP_HISTORY_EDIT;
  if (a === "people.lookup" && r.detail && r.detail.from === "newfamily" && r.detail.phone) return LOOKUP_NF_PHONE;
  if (a === "people.lookup" && r.detail && r.detail.from === "education") return LOOKUP_EDUCATION;
  if (a === "people.lookup" && r.detail && r.detail.from === "duty") return LOOKUP_DUTY;
  return LABEL[a] || a;
}
const STATUS = { pending: "대기", active: "사용", disabled: "정지" };
const KINDS = [["", "바꾼 기록"], ["people", "교인명부 기록"]];

// 거르기 — 여러 개(배열)는 「기쁨·소망」으로 잇는다. 문자열 하나(2026-09-29 전 옛 기록)도 그대로 받는다.
const filtersText = (f) => Object.entries(f || {})
  .map(([k, v]) => (k === "noPhoto" ? "사진 없음" : k === "household" ? `가족(세대주 ${v})`
    : Array.isArray(v) ? v.join("·") : v)).join(" · ");

// ---- 성경필사(암송) 기록 줄 ----
// 칸 이름은 서버 index.ts 의 audit() 호출 그대로다 — event.create·settings(Task 6) · event.add·edit·delete(Task 7) ·
// event.upload·people.lookup·people.fill(Task 8 · CONTRACT 5 「기록 모양」: upload 는 납작하게, lookup 은 {q, count} ·
// fill 은 {rows, names, asked, askedNames} — asked·askedNames 는 2026-09-30 SEC-2 부터).
// ⚠️ 칸 이름을 바꾸면 여기와 tests/audit.test.mjs 를 함께 — 안 고치면 기록 줄이 오류 없이 0·빈칸으로 보인다.
const EV_STATUS = { draft: "준비 중", open: "열림", closed: "마감", archived: "보관" };   // 📋 회차·명단의 상태 이름과 같다
const EV_FIELD = { title: "이름", short_title: "짧은 이름", subtitle: "부제", season: "묶음",
  opens_on: "시작일", closes_on: "마감일", status: "상태", list_until: "공개 종료일", sort_order: "차례" };
const ROW_FIELD = { who_type: "구분", group: "소속", sub: "세부", name: "이름", position: "직분" };
const SRC = { app: "📱 앱", import: "📋 이관" };                                           // 📋 회차·명단의 출처 표시와 같다
const LINK_KIND = { order: "사역신청", signup: "성경필사", history: "사역 이력" };
const LINK_HOW = { manual: "이분 것", none: "이분 아님", auto: "잇기 풀기" };
const joinDot = (...parts) => parts.filter(Boolean).join(" · ");
const ASK_STATUS = { ok: "찾음", partial: "못 하는 조건 섞임", none: "찾을 조건 없음" };
// 정정 신청 종류(requests-logic.js KIND_TEXT 와 같은 글자 · 이 파일은 그 메뉴를 import 하지 않는다)
const REQ_KIND = { not_mine: "내 것이 아니에요", wrong_team: "팀·부서가 틀려요", other: "그 밖에", missing: "빠진 사역", find_me: "내 기록 찾아 주세요" };
const HIST_FIELD = { year: "해", committee: "부서", team: "팀명", role_title: "직책", name: "이름", position: "직분", mok: "목장",
  renewal: "신규/유지", src_note: "원본 메모" };
// 교인명부 세션(자세히 창 「이분 것」)은 op 대신 how(link_how 값 manual·none·auto)를 남길 수 있다 — 둘 다 읽는다
const HIST_OP = { pick: "이분으로 이음", manual: "이분으로 이음", none: "이분 아님", auto: "자동으로 되돌림" };
const HIST_ONLY = { none: "못 맞춘 줄만", weak: "근거 약한 줄만" };
const evVal = (k, v) => (v == null || v === "") ? (k === "list_until" ? "기한 없음" : "(없음)")
  : k === "status" ? (EV_STATUS[v] || String(v)) : String(v);
const rowVal = (v) => (v == null || v === "") ? "(없음)" : String(v);
// 「화평 20목장」·「소망 남성」·「청년부」·「중등부 2」 — 서버 evWho 와 같은 꼴(교구 줄의 숫자 목장에만 「목장」)
function rowWho(w) {
  const g = String((w && w.group) || ""), s = String((w && w.sub) || "");
  const sub = w && w.who_type === "교구" && /^\d+$/.test(s) ? s + "목장" : s;
  return [g, sub].filter(Boolean).join(" ");
}
const evChanges = (b, a) => Object.keys(a || {})
  .map((k) => `${EV_FIELD[k] || k} ${evVal(k, (b || {})[k])} → ${evVal(k, a[k])}`);
// 물은·채운 분 이름 — 스무 분까지 적고 나머지는 수로(한 번에 600줄까지 올릴 수 있다)
const someNames = (names, max = 20) => {
  const n = Array.isArray(names) ? names : [];
  return n.slice(0, max).join(", ") + (n.length > max ? ` 외 ${n.length - max}명` : "");
};

export function detailText(r) {
  const d = r.detail || {};
  if (r.action === "members.approve") return "역할: " + (d.roles || []).join(", ");
  if (r.action === "members.roles") return (d.before || []).join(", ") + " → " + (d.after || []).join(", ");
  if (r.action === "members.status") return (STATUS[d.before] || d.before || "") + " → " + (STATUS[d.after] || d.after || "");
  if (r.action.startsWith("register")) return [d.gu, d.mok, d.bu, d.grade].filter(Boolean).join(" ");
  if (r.action === "ministry.status") return `${d.name || ""} · ${d.team || ""} · ${d.before || ""} → ${d.after || ""}${d.note ? " · 사유: " + d.note : ""}`;
  if (r.action === "ministry.delete") return `${d.name || ""} · ${d.who || ""} · ${d.committee || ""} ${d.team || ""} (${d.status || ""})`;
  // 2026-11-22 — 이름을 바꾸면 from(옛 이름) · 받는 방법을 바꾸면 kind · 같은 해 신청서 이름을 맞췄으면 orders(건수)
  if (r.action === "ministry.catalog") return `${d.from ? d.from + " → " : ""}${d.team || ""} · ${(d.fields || []).join(", ")}` +
    (d.kind ? (d.kind === "appoint" ? " · 임명직으로" : " · 신청직으로") : "") + (d.orders ? ` · 신청서 ${d.orders}건 이름 맞춤` : "");
  if (r.action === "ministry.order") return `${(d.ids || []).length}팀`;
  if (r.action === "ministry.paper") return `저장 ${d.saved} · 새 계정 ${d.created} · 그대로 ${d.same} · 오류 ${d.errors}`;
  if (r.action === "ministry.tester") return [d.op === "add" ? "더함" : "뺌", d.name, d.who].filter(Boolean).join(" · ");
  if (r.action === "ministry.phoneclear") return `결정된 신청 ${d.count ?? 0}건의 번호`;
  if (r.action === "edu.staff.set") {
    const who = d.kind === "teacher" ? "강사" : "담당";
    return (d.count ?? 0) > 0 ? `${who} ${d.count}분` : `${who} 없음`;
  }
  if (r.action === "edu.attend.set") return joinDot(d.no != null ? `${d.no}회차` : "", d.enrollment != null ? `신청 #${d.enrollment}` : "");
  if (r.action === "edu.attend.bulk") return joinDot(d.no != null ? `${d.no}회차` : "", `${d.count ?? 0}분`);
  if (r.action === "edu.attend.export") return joinDot(`${d.count ?? 0}분`, `회차 ${d.sessions ?? 0}`);
  if (r.action === "edu.cert.check") return joinDot(d.enrollment != null ? `신청 #${d.enrollment}` : "", d.done === false ? "체크 풂" : "체크");
  if (r.action === "edu.cert.issue") return joinDot(`${d.count ?? 0}분`, d.restored ? `되살림 ${d.restored}` : "");
  if (r.action === "edu.cert.revoke") return d.enrollment != null ? `신청 #${d.enrollment}` : "";
  if (r.action === "edu.cert.print") return `${d.count ?? 0}분`;
  if (r.action === "edu.cert.settings") return (Array.isArray(d.fields) ? d.fields : []).map((f) => CERT_FIELD[f] || f).join("·");
  // 봉사 당번(2026-10-06) — 이름은 싣지 않는다(지원 번호·자리 번호·날짜·수만)
  if (r.action === "duty.board.save") return joinDot(d.created ? "새 당번" : "", DUTY_STATUS[d.status] || d.status || "", d.was ? `(${DUTY_STATUS[d.was] || d.was}에서)` : "");
  if (r.action === "duty.staff.set") return (d.count ?? 0) > 0 ? `담당 ${d.count}분` : "담당 없음";
  if (r.action === "duty.line.save") return joinDot(`틀 #${d.line ?? ""}`, d.created ? "새 틀" : "고침", d.made ? `자리 ${d.made}개 만듦` : "",
    d.updated ? `정원 바꾼 자리 ${d.updated}` : "", d.kept ? `지원이 있어 남긴 자리 ${d.kept}` : "");
  if (r.action === "duty.line.remove") return joinDot(`틀 #${d.line ?? ""}`, d.deleted ? "지움" : "남김(자리가 있음)", d.kept ? `앞날 자리 ${d.kept}개 남음` : "");
  if (r.action === "duty.date.add") return joinDot(d.date || "", `자리 ${d.made ?? 0}개 만듦`, d.reopened ? `남은 자리 ${d.reopened}개 다시 엶` : "",
    d.existed ? `이미 있음 ${d.existed}` : "");
  if (r.action === "duty.day.set") return joinDot(d.date || "", DUTY_DAY_OP[d.op] || d.op || "", d.op === "confirm" ? `선 분 ${d.active ?? 0}` : "");
  if (r.action === "duty.days.off") return joinDot(d.from === d.to ? d.from || "" : `${d.from || ""} ~ ${d.to || ""}`, d.off ? "쉬는 날로" : "다시 엶",
    `${d.days ?? 0}일`, `선 분 ${d.active ?? 0}`);
  if (r.action === "duty.slot.set") return joinDot(`자리 #${d.slot ?? ""}`, d.capacity != null ? `정원 ${d.capacity}` : "",
    d.off === true ? "이 자리만 쉼" : d.off === false ? "다시 엶" : "");
  if (r.action === "duty.slot.delete") return `자리 #${d.slot ?? ""}`;
  if (r.action === "duty.sign.add") return joinDot(`지원 #${d.signup ?? ""}`, d.app ? "앱 계정에" : "앱 없음", d.linked ? "서 있던 줄에 앱 계정 이음" : "", d.revived ? "되살림" : "",
    d.force ? "정원·겹침 넘김" : "", d.locked ? "잠긴 날" : "");
  if (r.action === "duty.sign.remove") return joinDot(`지원 #${d.signup ?? ""}`, d.date || "", d.locked ? "잠긴 날" : "");
  if (r.action === "duty.sign.restore") return joinDot(`지원 #${d.signup ?? ""}`, d.date || "", d.force ? "정원·겹침 넘김" : "", d.locked ? "잠긴 날" : "");
  if (r.action === "duty.sign.move") return joinDot(`지원 #${d.signup ?? ""}`, d.from === d.to ? d.to || "" : `${d.from || ""} → ${d.to || ""}`,
    d.force ? "정원·겹침 넘김" : "");
  if (r.action === "duty.sign.note") return joinDot(`지원 #${d.signup ?? ""}`, d.has ? "메모 적음" : "메모 지움");
  if (r.action === "duty.sign.askclear") return `지원 #${d.signup ?? ""}`;
  if (r.action === "duty.export") return joinDot(`${d.from || ""} ~ ${d.to || ""}`, `${d.count ?? 0}줄`);
  if (r.action === "duty.people.export") return joinDot(`${d.year ?? ""}년 횟수`, `${d.count ?? 0}분`,
    r.target ? "당번 하나" : d.boards != null ? `볼 수 있는 당번 ${d.boards}개` : "볼 수 있는 당번 모두");
  if (r.action === "history.request") {
    return [`#${d.id ?? r.target}`, REQ_KIND[d.kind] || d.kind || "", `${d.from || ""} → ${d.to || ""}`, d.verified ? "본인 확인" : ""].filter(Boolean).join(" · ");
  }
  // 신청 삭제(2026-10-02) — 번호·종류·지운 때의 상태만(이름·글·답은 남기지 않는다)
  if (r.action === "history.request.delete") {
    return [`#${d.id ?? r.target}`, REQ_KIND[d.kind] || d.kind || "", d.status || ""].filter(Boolean).join(" · ");
  }
  if (r.action === "people.search") {
    const f = filtersText(d.filters);
    return `${d.q ? `‘${d.q}’` : "(검색어 없음)"}${f ? " · " + f : ""} · ${d.total}명${d.page ? ` · ${d.page + 1}쪽` : ""}`;
  }
  if (r.action === "people.view" || r.action === "people.visit") return d.name || "";
  if (r.action === "people.export") {
    const f = filtersText(d.filters);
    return `${d.count}명${d.q ? ` · ‘${d.q}’` : ""}${f ? " · " + f : ""}`;
  }
  if (r.action === "people.import") return `기준일 ${d.source_date} · 전체 ${d.total} · 새로 ${d.added} · 바뀜 ${d.changed} · 빠짐 ${d.removed} · 사진 ${d.photos}`;
  if (r.action === "people.linksync") return joinDot(`사역신청 ${d.orders ?? 0}줄`, `성경필사 ${d.signups ?? 0}줄`,
    `새로 이음 ${d.added ?? 0}`, `바뀜 ${d.changed ?? 0}`, `못 맞춤 ${d.unmatched ?? 0}`);
  if (r.action === "people.ask") return joinDot(d.q ? `‘${d.q}’` : "", d.error ? `실패 ${d.error}` : ASK_STATUS[d.status] || "",
    d.total !== null && d.total !== undefined ? `${d.total}명` : "");
  if (r.action === "people.ask.run") return joinDot(ASK_STATUS[d.status] || "", `${d.total ?? 0}명`, d.dropped ? `뺀 조건 ${d.dropped}` : "");
  if (r.action === "people.link") return joinDot(`${LINK_KIND[d.kind] || d.kind || ""} 줄 ${d.row ?? ""}`, LINK_HOW[d.how] || d.how || "");
  if (r.action === "event.create") {
    const a = d.after || {};
    return joinDot(`‘${d.title || a.title || ""}’`, `${a.opens_on || ""} ~ ${a.closes_on || ""}`,
      evVal("status", a.status), `명단 공개 종료 ${evVal("list_until", a.list_until)}`);
  }
  if (r.action === "event.settings") return joinDot(`‘${d.title || ""}’`, ...evChanges(d.before, d.after));
  if (r.action === "event.add") {
    const w = d.row || {};
    return joinDot(d.name, rowWho(w), w.position, `회차 ${d.event_id || ""}`, d.linked ? "앱 계정 이음" : "");
  }
  if (r.action === "event.edit") {
    const b = d.before || {}, a = d.after || {};
    const parts = Object.keys(a).filter((k) => k !== "note")
      .map((k) => `${ROW_FIELD[k] || k} ${rowVal(b[k])} → ${rowVal(a[k])}`);
    return joinDot(d.name, `회차 ${d.event_id || ""}`, ...parts, "note" in a ? "메모 고침" : "");
  }
  if (r.action === "event.delete") {
    const w = d.row || {};
    return joinDot(d.name, rowWho(w), w.position, `회차 ${d.event_id || ""}`, SRC[w.source] || w.source,
      w.hasUser ? "계정 이어짐" : "");
  }
  // 올리기는 건수만 — 이름을 싣지 않는다(설계 §2 기록 표). 서버는 납작하게 남긴다(counts 로 싸지 않는다 · failed 는 개수).
  if (r.action === "event.upload") {
    return joinDot(`올린 줄 ${d.rows ?? 0}`, `넣음 ${d.saved ?? 0}`, `이미 있음 ${d.same ?? 0}`, `빈칸 ${d.blank ?? 0}`,
      `틀림 ${d.bad ?? 0}`, d.fillOn ? `교인명부로 채움 ${d.fill ?? 0}` : "", d.sameName ? `동명이인 ${d.sameName}` : "",
      d.oddPosition ? `목록 밖 직분 ${d.oddPosition}` : "", d.failed ? `실패 ${d.failed}` : "");
  }
  // 사역 이력(2026-10-01) — 이름·교인ID 는 싣지 않는다(줄 id 는 target · 해·수만)
  if (r.action === "history.upload") {
    return joinDot(`${(d.years || []).join("·")}년`, `올린 줄 ${d.rows ?? 0}`, `넣음 ${d.saved ?? 0}`, `이미 있음 ${d.same ?? 0}`,
      d.deleted ? `빼 둔 줄과 같음 ${d.deleted}` : "", d.dup ? `파일 안 겹침 ${d.dup}` : "", d.bad ? `틀림 ${d.bad}` : "",
      d.linked != null ? `교적 이어짐 ${d.linked}` : "", d.unlinked != null ? `못 맞춤 ${d.unlinked}` : "", d.failed ? `실패 ${d.failed}` : "");
  }
  // erased — 지워 달라는 요청으로 이름까지 지운 줄(CLAUDE.md 비상 절차 ②-1 · SQL 로 남긴다)
  if (r.action === "history.delete" && d.erased === true) return "지워 달라는 요청 — 이름까지 지움";
  // 「📮 정정 신청」의 빠진 사역을 「반영」해 더한 줄 · 되살린 줄(restored) · 고친 줄(history.edit) · 반영을 되돌려 뺀 줄 ·
  //   신청을 지워 뺀 줄(why:"request-deleted") — from:"request" · request = 신청 번호(2026-10-01 · 2026-10-02)
  if ((r.action === "history.add" || r.action === "history.delete" || r.action === "history.edit") && d.from === "request") {
    return joinDot(d.year ? `${d.year}년` : "", d.request != null ? `정정 신청 #${d.request}` : "정정 신청",
      r.action === "history.edit" ? (d.fields || []).map((k) => HIST_FIELD[k] || k).join("·") : "",
      r.action === "history.add" && d.restored === true ? "되살림" : "",
      r.action === "history.delete" && d.why === "request-deleted" ? "신청 삭제로 뺌" : "");
  }
  if (r.action === "history.add" || r.action === "history.delete") return d.year ? `${d.year}년` : "";
  if (r.action === "history.edit") return joinDot(`${d.year ?? ""}년`, (d.fields || []).map((k) => HIST_FIELD[k] || k).join("·"));
  if (r.action === "history.link") {
    const op = d.op ?? d.how;
    return joinDot(d.year ? `${d.year}년` : "", HIST_OP[op] || op, d.by === "directory" ? "교적 창에서" : "");
  }
  if (r.action === "history.rematch") {
    if (d.failed === true) return "다시 맞추기 실패";
    return joinDot(`바뀐 줄 ${d.changed ?? 0}`, `교적 이어짐 ${d.linked ?? 0}/${d.total ?? 0}`);
  }
  if (r.action === "history.export") {
    return joinDot(`${d.count ?? 0}줄`, (d.years || []).length ? `${d.years.join("·")}년` : "모든 해", HIST_ONLY[d.only] || "",
      d.search === true ? "찾기로 거름" : "");
  }
  // 📈 2027 신청 분석 「아직 안 한 분」 명단(2026-11-30) — 어떤 칸으로 몇 분(이름은 안 남긴다 · privacy.html 기록 목록과 같은 말)
  if (r.action === "people.applylist") {
    const AX = { pos: "직분", posDetail: "직분", gu: "교구", age: "연령대", sex: "성별" };
    return joinDot(d.axis === "carry2026" ? "2026 섬김" : `${AX[d.axis] || d.axis || ""} ${d.value || ""}`.trim(), `${d.count ?? 0}분`);
  }
  // 사역 이력 올리기 살펴보기(from:"history-check") — 물은 이름(중복 뺀 이름 전부 실린다 · 화면은 someNames 로 스무 분까지만 적는다)과 이어진 수
  if (r.action === "people.lookup" && d.from === "history-check") {
    return joinDot(`물은 이름 ${d.asked ?? 0}(${someNames(d.askedNames)})`, `이어짐 ${d.count ?? 0}`);
  }
  // 사역신청·담당자 화면이 명부 번호로 한 분을 가렸으면 byPhone(번호 자체는 서버가 싣지 않는다)
  // 사역 이력 줄 창이 지금 이어진 분(다른 이름 · 오타 규칙 등)을 끝에 더해 보였으면 extra:1
  // 사역 이력 고치기(from:"history-edit")도 이 줄에서 그대로 「‘q’ · N명」으로 나온다(q 는 고친 뒤 이름)
  if (r.action === "people.lookup") {
    // 봉사 당번 대신 넣기에서 명부의 한 분을 골랐는데 넣기가 거절된 것(pick:true · count 1 = 명부와 맞음 · 0 = 그사이 바뀜)
    return `‘${d.q || ""}’ · ${d.count ?? 0}명${d.byPhone === true ? " · 번호로 고름" : ""}${d.extra === 1 ? " · 지금 이어진 분 함께" : ""}${d.pick === true ? " · 넣기는 안 됨" : ""}`;
  }
  // people.fill — 2026-09-30 부터 명부에 물은 이름(asked·askedNames)도 남는다(SEC-2 · 채운 것이 없어도 한 줄). 그 전 기록은 옛 모양 그대로.
  if (r.action === "people.fill") {
    if (d.asked == null) return joinDot(`채운 줄 ${d.rows ?? 0}`, someNames(d.names));
    const filled = someNames(d.names);
    return joinDot(`물은 이름 ${d.asked}(${someNames(d.askedNames)})`, `채운 줄 ${d.rows ?? 0}${filled ? `(${filled})` : ""}`);
  }
  return "";
}

export async function render(el, { call, query }) {
  const kind = query && query.kind === "people" ? "people" : "";
  const tabs = `<div class="acts" style="margin-bottom:10px">${KINDS.map(([k, t]) =>
    `<a class="btn${k === kind ? " primary" : ""}" href="#/audit${k ? "?kind=" + k : ""}">${t}</a>`).join("")}</div>`;
  el.innerHTML = TITLE + tabs + `<p class="empty">불러오는 중…</p>`;
  const r = await call("auditList", { limit: 100, kind });
  if (!r.ok) { el.innerHTML = TITLE + tabs + `<p class="empty">${esc(errorText(r))}</p>`; return; }
  el.innerHTML = TITLE + tabs + `<p class="muted" style="margin-bottom:10px">최근 ${r.rows.length}건</p>` +
    (r.rows.length ? r.rows.map((x) => {
      const dt = detailText(x);
      const who = x.who || (x.action === "people.import" ? "(올리기 스크립트)" : "(지워진 분)");
      return `<div class="card">
      <div><b>${esc(labelOf(x))}</b>${x.target ? ` · ${esc(x.target)}` : ""}</div>
      <div class="muted">${esc(kstTime(x.at))} · ${esc(who)}</div>
      ${dt ? `<div style="margin-top:4px;font-size:14px">${esc(dt)}</div>` : ""}
    </div>`;
    }).join("") : `<p class="empty">아직 기록이 없어요</p>`);
}
