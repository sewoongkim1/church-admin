// 🏠 교구 정하기 — 새가족 목사님·운영팀(서버 nfParishList·nfParishSet). 교육완료한 분부터(친구 2026-12-29).
//   교육 기록·보고서 창은 없다 — 교육은 성경암송 앱 「새가족 → 교육현황」의 체크가 원본이다.
import { esc, toast, errorText } from "../../core/ui.js";
import { openForm } from "../../core/modal.js";
import { pickOne } from "../../core/picker.js";
import { nfWord } from "./nf-logic.js";

const failText = (r) => nfWord(r?.error) || errorText(r);

// 정했거나 실패해서 명단을 다시 읽어야 하면 true · 고르지 않고 닫으면 false
export async function pickParish({ call, anchor, personId, name, current }) {
  const lr = await call("nfParishList", {});
  if (!lr.ok) { toast(failText(lr)); return false; }
  let pick = null;
  if ((lr.list || []).length) {
    pick = await pickOne({ anchor, title: `${name} 님의 교구`, options: lr.list.map((x) => ({ value: x, label: x })), value: current || "" });
  } else {
    // 교인명부가 없는 곳(개발 등) — 손으로 적는다
    pick = await openForm({ title: "교구 정하기", okLabel: "정하기",
      html: `<label class="field"><span>편성 교구 <small>(예: 믿음-35)</small></span><input data-f="p" maxlength="20" value="${esc(current || "")}" autocomplete="off"></label>`,
      onSubmit: async (box) => ({ ok: true, value: box.querySelector('[data-f="p"]').value.trim() }) });
  }
  if (!pick || pick === current) return false;
  const r = await call("nfParishSet", { person_id: personId, parish: pick });
  toast(r.ok ? `교구를 정했어요 — ${pick}` : failText(r));
  return true;
}
