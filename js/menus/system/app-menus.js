// 🔐 앱 메뉴 권한 — 성경암송 앱의 🔒 메뉴를 누가 쓰나. 총괄만. 미리 넣은 분에게만 메뉴가 보인다.
import { esc, kstTime, toast, dialog, busy, errorText } from "../../core/ui.js";

const TITLE = `<h2 class="page-title">🔐 앱 메뉴 권한</h2>`;
const ERR = { "no-name": "이름을 적어 주세요.", already: "이미 넣은 분이에요.", "not-found": "찾지 못했어요. 다시 불러와 주세요." };
const say = (d) => toast(ERR[d.error] || errorText(d));
const btn = (act, text, primary) => `<button type="button" class="btn${primary ? " primary" : ""}" data-act="${act}">${text}</button>`;

function card(r) {
  return `<div class="card" data-id="${r.id}">
    <div><b>${esc(r.name)}</b> <span class="muted">${esc(r.who)}</span></div>
    <div class="muted">${r.linkedAt ? "카카오 연결 " + esc(kstTime(r.linkedAt)) : "아직 들어오지 않았어요"}</div>
    <div class="acts">${r.linkedAt ? btn("unlink", "연결 풀기") : ""}${btn("remove", "빼기")}</div></div>`;
}

export async function render(el, { call }) {
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  const r = await call("appMenuList");
  if (!r.ok) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(r))}</p>`; return; }
  const again = () => render(el, { call });
  el.innerHTML = TITLE
    + `<p class="muted">여기서 넣은 분에게만 앱에 메뉴가 보여요. 처음 들어올 때 확인 번호와 카카오 확인을 해요.<br>
       ⚠️ 연결한 때가 본인 말과 다르면 <b>연결 풀기</b>를 눌러 주세요.</p>`
    + r.menus.map((m) => `<section class="am-sec" data-menu="${esc(m.key)}"><h3>🔒 ${esc(m.label)}</h3>`
      + `<form class="acts am-find"><input type="search" class="search" name="q" placeholder="이름으로 찾아 넣기" maxlength="40" aria-label="${esc(m.label)}에 넣을 분 이름" />
         <button type="submit" class="btn">찾기</button></form><div class="am-found" data-found></div>`
      + (m.rows.length ? m.rows.map(card).join("") : `<p class="empty">아직 넣은 분이 없어요.</p>`)
      + `</section>`).join("");

  el.querySelectorAll(".card [data-act]").forEach((b) => b.addEventListener("click", async () => {
    const wrap = b.closest(".card"), id = Number(wrap.dataset.id), name = wrap.querySelector("b").textContent, act = b.dataset.act;
    const ok = await dialog({
      title: act === "unlink" ? "연결을 풀까요?" : "뺄까요?",
      text: act === "unlink" ? `${name} 님은 다음에 들어올 때 다시 확인해요.` : name,
      ok: "네", cancel: "그만두기",
    });
    if (!ok) return;
    await busy(el, async () => {
      const d = await call(act === "unlink" ? "appMenuUnlink" : "appMenuRemove", { id });
      if (!d.ok) return say(d);
      toast("처리했어요.");
      await again();
    });
  }));

  el.querySelectorAll("section[data-menu]").forEach((sec) => sec.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const found = sec.querySelector("[data-found]"), menu = sec.dataset.menu, label = sec.querySelector("h3").textContent;
    const d = await call("appMenuFind", { name: e.target.q.value });
    if (!d.ok) return say(d);
    found.innerHTML = d.users.length
      ? d.users.map((u, i) => `<div class="card"><div><b>${esc(u.name)}</b> <span class="muted">${esc(u.who)}</span></div>
          <div class="muted">${u.last_seen_at ? "마지막 접속 " + esc(kstTime(u.last_seen_at)) : ""}</div>
          <div class="acts"><button type="button" class="btn primary" data-i="${i}">넣기</button></div></div>`).join("")
        + (d.more ? `<p class="muted">더 있어요. 이름을 더 자세히 적어 주세요.</p>` : "")
      : `<p class="empty">앱에 로그인한 적이 있는 분 중에는 없어요.</p>`;
    found.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", async () => {
      const u = d.users[Number(b.dataset.i)];
      if (!await dialog({ title: "넣을까요?", text: `${u.name} (${u.who}) 님 — ${label}`, ok: "넣기", cancel: "그만두기" })) return;
      await busy(el, async () => {
        const a = await call("appMenuAdd", { menu, key: u.key });
        if (!a.ok) return say(a);
        toast("넣었어요.");
        await again();
      });
    }));
  }));
}
