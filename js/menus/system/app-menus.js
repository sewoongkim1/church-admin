// 🔐 앱 메뉴 권한 — 성경암송 앱의 🔒 메뉴를 누가 쓰나. 총괄만.
import { esc, kstTime, toast, dialog, busy, errorText } from "../../core/ui.js";

const TITLE = `<h2 class="page-title">🔐 앱 메뉴 권한</h2>`;
const LABEL = { pending: "요청", active: "사용 중", rejected: "거절" };
const btn = (act, text, primary) => `<button type="button" class="btn${primary ? " primary" : ""}" data-act="${act}">${text}</button>`;

function card(r) {
  const acts = r.status === "pending" ? btn("active", "승인", true) + btn("rejected", "거절") : btn("remove", r.status === "active" ? "빼기" : "줄 지우기");
  return `<div class="card" data-id="${r.id}">
    <div><b>${esc(r.name)}</b> <span class="muted">${esc(r.who)}</span> · ${LABEL[r.status] || ""}</div>
    <div class="muted">요청 ${esc(kstTime(r.at))}</div>
    <div class="acts">${acts}</div></div>`;
}

export async function render(el, { call }) {
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  const r = await call("appMenuList");
  if (!r.ok) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(r))}</p>`; return; }
  const order = { pending: 0, active: 1, rejected: 2 };
  el.innerHTML = TITLE
    + `<p class="muted">⚠️ 이름은 앱 계정의 것이에요. <b>본인이 요청했는지 직접 확인하고</b> 승인해 주세요.</p>`
    + r.menus.map((m) => `<h3>🔒 ${esc(m.label)}</h3>`
      + (m.rows.length ? m.rows.sort((a, b) => order[a.status] - order[b.status]).map(card).join("") : `<p class="empty">아직 요청이 없어요.</p>`)).join("");
  el.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", async () => {
    const wrap = b.closest(".card"), id = Number(wrap.dataset.id), name = wrap.querySelector("b").textContent, act = b.dataset.act;
    const ok = await dialog({
      title: act === "active" ? "승인할까요?" : act === "rejected" ? "거절할까요?" : "뺄까요?",
      text: act === "active" ? `${name} 본인이 요청한 것을 확인하셨나요?` : `${name}`,
      ok: "네", cancel: "그만두기",
    });
    if (!ok) return;
    await busy(el, async () => {
      const d = act === "remove" ? await call("appMenuRemove", { id }) : await call("appMenuDecide", { id, decision: act });
      if (!d.ok) return toast(errorText(d));
      toast("처리했어요.");
      await render(el, { call });
    });
  }));
}
