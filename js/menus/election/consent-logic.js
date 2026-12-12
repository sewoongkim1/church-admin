// 📝 헌금내역조회동의서 — 화면의 순수 부분(글 · 셈 · 엑셀 줄 · 「총괄만 지우기」 판정) · 시험 tests/consent-logic.test.mjs
//   (2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6). DOM·네트워크 없음.
import { kstTime } from "../../core/ui.js";

export const WIPE_WORD = "지움";

// 현황·엑셀의 상태 칸 이름은 「동의한 곳」(값 앱 · 종이 · 아직 — 설계 §3-3 · 친구 2026-12-11 · 앱 「동의 확인」 화면의 「동의한 곳 : 앱/종이」와 같은 말)
export const PLACE_LABEL = "동의한 곳";
export const stateText = (s) => (s === "app" ? "앱" : s === "paper" ? "종이" : "아직");
export const placeText = (s) => `${PLACE_LABEL} : ${stateText(s)}`;

// 교적 대조 — 앱으로 낸 줄만 뜻이 있다(교적 번호 자체는 서버가 안 준다 · 같음/다름/확인 못 함 글자만)
export function checkText(phoneCheck, state) {
  if (state !== "app") return "";
  if (phoneCheck === "same") return "교적 번호와 같음";
  if (phoneCheck === "diff") return "교적 번호와 다름 — 전화로 확인";
  if (phoneCheck === "none") return "교적에서 확인 못 함";
  return "";
}

// 앱 계정 칸 글(엑셀도 같은 글) — 없음 · 있음 · 있음 · 계정 N(같은 이름·교구·목장의 계정이 둘 이상)
export const appCellText = (n) => (n >= 2 ? `있음 · 계정 ${n}` : n === 1 ? "있음" : "없음");
export const appText = (hasApp, n) => (hasApp ? `앱 계정 ${appCellText(n >= 2 ? n : 1)}` : "앱 계정 없음 — 종이로 챙겨 주세요");
// 계정이 둘 이상인 줄이 하나라도 있을 때만 현황 아래에 보이는 안내
export const MULTI_NOTE = "「계정 N」 — 같은 이름·교구·목장의 앱 계정이 여럿이에요(띄어쓰기나 목장 앞 0 이 다른 계정 등). 그 줄이 「앱」으로 동의했으면 전화로 한 번 확인해 주세요.";
export const multiNote = (rows) => ((rows || []).some((r) => (r.appAccounts || 0) >= 2) ? MULTI_NOTE : "");
// 건너뛴 줄 한 줄 글 · 동명이인 안내
export const skipLine = (x) => `${x.why === "repeat" ? "붙여 넣은 글 안에 같은 이름·교구·목장이 또 있어요" : "이미 명단에 있어요"} — ${x.name} ${x.gu} ${x.mok}`;
export const SKIP_HELP = "다른 분(동명이인)이면 앱에서는 두 분을 가를 수 없어요 — 이미 올라간 줄을 「빼기」로 빼고, 두 분 이름 뒤에 표시를 붙여(예: 홍길동(권사)) 다시 올린 뒤 두 분 모두 종이로 받아 주세요.";

export const countText = (c) => (c ? `전체 ${c.all} · 앱 ${c.app} · 종이 ${c.paper} · 아직 ${c.none}` : "");

export function periodText(period, today) {
  if (!period) return "받는 기간을 아직 정하지 않았어요 — 정하기 전에는 앱에 아무에게도 안 보여요";
  const range = `${period.open} ~ ${period.close}`;
  if (today < period.open) return `${range} · 아직 시작 전이에요`;
  if (today > period.close) return `${range} · 받는 기간이 끝났어요`;
  return `${range} · 받는 중이에요`;
}

// 기록 모두 지우기 단추는 총괄(super)일 때만(서버 authz.ts ocWipe 도 super — 화면은 편의일 뿐 막는 것은 서버)
export const canWipe = (roles) => Array.isArray(roles) && roles.includes("super");

export function addResultText(r) {
  const bad = Array.isArray(r && r.bad) ? r.bad.length : 0;
  const added = (r && r.added) || 0, skipped = (r && r.skipped) || 0;
  if (!added && !skipped && !bad) return "더할 줄이 없어요";
  const parts = [added ? `${added}줄 더했어요` : "더한 줄이 없어요"];
  if (skipped) parts.push(`${skipped}줄은 건너뛰었어요(아래에서 확인)`);
  if (bad) parts.push(`틀린 줄 ${bad}개`);
  return parts.join(" · ");
}

// 「동의 취소」 확인 글 — 앱으로 낸 기록만 지우고 명단에는 남는다(다시 내실 수 있다 · 번호를 고칠 때도 이 길 · 친구 2026-12-11)
export function revokeText(r) {
  return `${r.name} (${r.gu} ${r.mok}) — 앱으로 낸 동의를 취소해요. 명단에는 그대로 남아, 이분 앱에 다시 빈 동의서가 보이고 다시 내실 수 있어요(전화번호를 고치실 때도 이렇게 해요). 되돌릴 수 없어요.`;
}

// 「빼기」 확인 글 — 동의 기록도 함께 지워진다는 것과 그 쓰임(성도님 앱에 「제출 취소」는 없다 — 동의를 거두시거나 번호를 고치실 때 이 길 · 친구 2026-12-11)
export function removeText(r) {
  const who = `${r.name} (${r.gu} ${r.mok})`;
  if (r.state !== "app" && r.state !== "paper") return `${who} — 아직 낸 동의 기록은 없어요.`;
  return `${who} — 이분의 동의 기록(${placeText(r.state)})도 함께 지워져요(동의를 거두시거나 번호를 고치실 때 이렇게 지운 뒤 다시 더해요). 되돌릴 수 없어요.`;
}

// 엑셀 — 지금 목록 그대로. 칸 머리글은 첫 줄 · 「낸 시각」은 KST 날짜와 시·분(kstTime — 2026.12.15 15:25)
export function sheetRows(rows) {
  const out = [["이름", "소속", PLACE_LABEL, "낸 시각", "입력 번호", "교적 대조", "앱 계정"]];
  for (const r of rows || []) {
    out.push([r.name, `${r.gu} ${r.mok}`, stateText(r.state), r.at ? kstTime(r.at) : "", r.phone || "", checkText(r.phoneCheck, r.state), appCellText(r.appAccounts != null ? r.appAccounts : (r.hasApp ? 1 : 0))]);
  }
  return out;
}

export const fileName = (today) => `헌금내역조회동의_${today}.xlsx`;

// 종이 일괄 등록 결과 한 줄 — 「종이로 표시 2 · 이미 종이 1 · 앱으로 동의해 그대로 둠 1 · 명단에 없음 2(홍길동 믿음 99, 김시험 믿음 98) · 틀린 줄 1」
export function paperBulkText(r) {
  const parts = [`종이로 표시 ${r.marked}`];
  if (r.already) parts.push(`이미 종이 ${r.already}`);
  if (r.appDone) parts.push(`앱으로 동의해 그대로 둠 ${r.appDone}`);
  const nl = r.notListed || [];
  if (nl.length) parts.push(`명단에 없음 ${nl.length}(${nl.slice(0, 5).map((x) => `${x.name} ${x.gu} ${x.mok}`).join(", ")}${nl.length > 5 ? " 외" : ""})`);
  if (r.bad && r.bad.length) parts.push(`틀린 줄 ${r.bad.length}`);
  return parts.join(" · ");
}

// ---- 📋 앱에서 현황을 볼 분(2026-12-12 친구 「조회화면을 앱에 · 조회할 수 있는 대상자는 어드민에」 · 설계 성경암송 §11) ----
export const VIEWER_HELP = "여기 넣은 분은 성경암송 앱 첫 화면 「새 소식」에 「📋 헌금내역조회동의서 현황」이 보여요(교회 생활 확인 번호를 넣은 뒤). " +
  "명단에 있는 분의 이름 · 교구-목장 · 동의일 · 동의한 곳(앱 · 종이 · 아직)만 보이고, 전화번호와 교적 대조는 보이지 않아요. " +
  "이름 · 교구 · 목장이 그분 앱 계정과 같아야 해요. 받는 기간과 상관없이 「기록 모두 지우기」 전까지 보여요.";
export const viewerAppText = (n) => (n >= 2 ? `앱 계정 있음 · 계정 ${n}` : n === 1 ? "앱 계정 있음" : "앱 계정 없음 — 이분은 앱에서 볼 수 없어요(이름 · 교구 · 목장이 앱 계정과 같아야 해요)");
export const viewerRemoveText = (v) => `${v.name} (${v.gu} ${v.mok}) — 이분 앱에서 「📋 헌금내역조회동의서 현황」 단추가 사라져요. 명단과 동의 기록은 그대로예요.`;
// 「기록 모두 지우기」가 지우는 것(카드 글 · 확인 창 · 서버 ocWipe 가 함께 지운다)
export const WIPE_WHAT = "명단 · 동의 기록 · 받는 기간 · 앱에서 현황을 볼 분";
