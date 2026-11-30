// 📈 2027 신청 분석 — 올해 사역신청을 직분·교구·사역·나이·성별·날짜로 · 칸을 누르면 명단 (2026-11-30)
//   설계 성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §3. 서버: ministryApplyStats(수만) · ministryApplyPeople(명단).
//   「아직 안 한 분」 탭은 총괄에게만 그린다 — 서버도 super-only 로 막는다(화면을 믿지 않는다).
// ⚠️ 탭은 .tabs 단추(시스템 select 금지) · 서버 글자는 모두 esc · 이벤트는 route() 가 만든 이 화면의 el(명단 창은 그 창) 안에만.
import { esc, dialog, errorText } from "../../core/ui.js";
import { openChurchPerson } from "../bibleevent/person-popup.js";
import { PERSON_ACTION, personLinkHtml } from "./person-link.js";
import { TABS, NO_DIR, summaryCards, carryNote, insightLines, howLines, pctText, barWidth, dayRows, teamBadge, cellTitle, peopleLine }
  from "./apply-stats-logic.js";

const TITLE = `<h2 class="page-title">📈 2027 신청 분석</h2>`;
let lastTab = "pos";   // 메뉴를 나갔다 와도 보던 탭(모듈 안)
let peopleOpen = false; // 명단 창이 떠 있는 동안 두 번째 창을 열지 않는다

const tabBtn = (k, label, on, attr = "data-tab") =>
  `<button type="button" class="${on ? "on" : ""}" ${attr}="${esc(k)}" aria-pressed="${on ? "true" : "false"}">${esc(label)}</button>`;
const bar = (n, d) => `<span class="aps-bar" aria-hidden="true"><i style="width:${barWidth(n, d)}%"></i></span>`;
const nums = (c, served) => `<td>${esc(c.base)}</td><td>${esc(c.applied)}</td>` +
  `<td class="aps-rate">${bar(c.applied, c.base)}<span>${esc(pctText(c.applied, c.base))}</span></td>` + (served ? `<td>${esc(c.served)}</td>` : "");
const cellBtn = (axis, value, label) =>
  `<button type="button" class="aps-cell" data-axis="${esc(axis)}" data-value="${esc(value)}">${esc(label)}</button>`;
const table = (head, body) => `<div class="aps-tw"><table class="aps-t"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
const th = (xs) => xs.map((x) => `<th scope="col">${esc(x)}</th>`).join("");

function cardsHtml(d) {
  const note = carryNote(d);
  return `<ul class="aps-cards">` + summaryCards(d).map((c) => {
    const inner = `<span class="aps-ct">${esc(c.title)}</span><b>${esc(c.value)}</b><small>${esc(c.sub)}</small>`;
    return `<li class="card aps-card` + (c.key === "carry" ? ` aps-carry` : ``) + (c.key === "status" ? ` aps-status` : ``) + `">` +
      (c.act ? `<button type="button" class="aps-cardbtn" data-carry="1">${inner}<span class="aps-more">명단 보기 ›</span></button>` : inner) + `</li>`;
  }).join("") + `</ul>` + (note ? `<p class="aps-note">${esc(note)}</p>` : "");
}
const insightHtml = (d) => { const xs = insightLines(d); return xs.length ? `<ul class="aps-insight">${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""; };

function posHtml(d, open) {
  if (!d.positions) return `<p class="empty">${esc(NO_DIR)}</p>`;
  const body = d.positions.map((g) => {
    // 세부가 묶음과 같은 이름 하나뿐이면(「직분 없음」) 둘째 단계를 그리지 않는다 — 같은 줄이 두 번 보인다
    const solo = g.details.length === 1 && g.details[0].key === g.key;
    const on = !solo && open.has(g.key);
    const tg = solo ? `<span class="aps-tg" aria-hidden="true"></span>` :
      `<button type="button" class="aps-tg" data-toggle="${esc(g.key)}" aria-expanded="${on}" ` +
      `aria-label="${esc(g.key)} 세부 직분 ${on ? "접기" : "펼치기"}">${on ? "▾" : "▸"}</button>`;
    const row = `<tr class="aps-grp"><th scope="row">${tg}${cellBtn("pos", g.key, g.key)}</th>${nums(g, true)}</tr>`;
    const subs = on ? g.details.map((c) => `<tr class="aps-sub"><th scope="row">${cellBtn("posDetail", c.key, c.key)}</th>${nums(c, true)}</tr>`).join("") : "";
    return row + subs;
  }).join("");
  return table(th(["직분", "교인", "신청", "신청률", "2026 섬김"]), body);
}
function cellsHtml(axis, label, cells, clickable = true) {
  if (!cells) return `<p class="empty">${esc(NO_DIR)}</p>`;
  return table(th([label, "교인", "신청", "신청률"]), cells.map((c) => `<tr><th scope="row">${clickable ? cellBtn(axis, c.key, c.key) : esc(c.key)}</th>${nums(c, false)}</tr>`).join(""));
}
function teamRow(x, withCommittee) {
  const badge = teamBadge(x);
  return `<tr><th scope="row">${cellBtn("team", x.key, withCommittee ? `${x.committee} · ${x.team}` : x.team)}` +
    (badge ? ` <span class="aps-badge${x.empty ? " aps-empty" : ""}">${esc(badge)}</span>` : "") +
    (x.capacity ? ` <small class="muted">인원 ${esc(x.capacity)}</small>` : "") +
    `</th><td>${esc(x.apply)}</td><td>${esc(x.accept)}</td><td>${esc(x.appoint)}</td><td>${esc(x.total)}</td></tr>`;
}
function teamHtml(d) {
  const tm = d.teams, head = th(["팀", "신청", "접수", "임명", "모두"]);
  const top = tm.top.length ? `<p class="aps-top"><b>신청이 몰린 팀</b> ${tm.top.map((x) => `${esc(x.team)} ${esc(x.total)}`).join(" · ")}</p>` : "";
  const empty = `<p class="aps-top"><b>빈자리</b> 신청을 받는 팀 가운데 아직 0건인 팀 ${esc(tm.emptyCount)}곳</p>`;
  const groups = tm.committees.map((g) => `<details class="aps-com" open><summary>${esc(g.committee || "(위원회 없음)")} ` +
    `<small class="muted">${esc(g.teams.reduce((a, x) => a + x.total, 0))}건</small></summary>${table(head, g.teams.map((x) => teamRow(x, false)).join(""))}</details>`).join("");
  const unk = tm.unknown.length ? `<details class="aps-com"><summary>목록에 없는 팀 <small class="muted">사역팀 정보에 없는 이름으로 들어온 신청</small></summary>` +
    table(head, tm.unknown.map((x) => teamRow(x, true)).join("")) + `</details>` : "";
  return top + empty + groups + unk;
}
function dayHtml(d) {
  if (!d.days.length) return `<p class="empty">아직 신청이 없어요</p>`;
  return `<p class="aps-legend"><span class="aps-key aps-app"></span>앱 <span class="aps-key aps-paper"></span>종이 명단(올린 날) · 막대는 그날까지 쌓인 수</p>` +
    table(th(["날짜", "그날", "누적"]), dayRows(d.days).map((r) => `<tr><th scope="row">${esc(r.day)}</th>` +
      `<td>${esc(r.add)} <small class="muted">앱 ${esc(r.app)} · 종이 ${esc(r.paper)}</small></td>` +
      `<td class="aps-rate"><span class="aps-stack" aria-hidden="true"><i class="aps-app" style="width:${r.wApp}%"></i>` +
      `<i class="aps-paper" style="width:${r.wPaper}%"></i></span><span>${esc(r.cum)}</span></td></tr>`).join(""));
}
function bodyHtml(d, tab, open, isSuper) {
  if (tab === "gu") return cellsHtml("gu", "교구", d.gus);
  if (tab === "team") return teamHtml(d);
  if (tab === "demo") return cellsHtml("age", "연령대", d.ages, isSuper) + cellsHtml("sex", "성별", d.sexes, isSuper) + cellsHtml("reg", "등록년", d.regs, isSuper);
  if (tab === "day") return dayHtml(d);
  return posHtml(d, open);
}

// 명단 창 — 탭(신청한 분 / 아직 안 한 분)을 바꿀 때마다 서버에 다시 묻는다. 이름을 누르면 교적 창(신청 현황과 같은 것).
async function openPeople(call, me, axis, value, title) {
  if (peopleOpen) return;
  peopleOpen = true;
  const isSuper = !!(me && Array.isArray(me.roles) && me.roles.includes("super"));
  const views = axis === "carry2026" ? [["notyet", "2026 섬김 · 아직 신청 안 함"]]
    : axis === "team" ? [["applied", "신청한 분"]]
    : [["applied", "신청한 분"], ...(isSuper ? [["notyet", "아직 안 한 분"]] : [])];
  let which = views[0][0], rows = [];
  const closed = dialog({ title, html: `<div class="aps-pop"></div>`, ok: "닫기", cancel: "", cls: "aps-dlg" });
  const box = document.body.lastElementChild?.querySelector(".aps-pop");
  if (!box) { peopleOpen = false; return closed; }
  closed.finally(() => { peopleOpen = false; });
  const tabs = () => views.length < 2 ? "" :
    `<div class="tabs aps-ptabs" role="group" aria-label="명단">${views.map(([k, l]) => tabBtn(k, l, k === which, "data-which")).join("")}</div>`;
  const list = () => !rows.length ? `<p class="empty">${which === "applied" ? "이 칸에 신청한 분이 없어요" : "이 칸에 아직 안 한 분이 없어요"}</p>` :
    `<p class="muted aps-count">${esc(rows.length)}분</p><ul class="aps-people">` + rows.map((r, i) => {
      const x = peopleLine(r);
      return `<li>${personLinkHtml(String(i), r.name)} <small class="muted">${esc(x.sub)}</small>${x.extra ? `<div class="aps-extra">${esc(x.extra)}</div>` : ""}</li>`;
    }).join("") + `</ul>`;
  const load = async () => {
    const want = which;
    box.innerHTML = tabs() + `<p class="empty">불러오는 중…</p>`;
    const r = await call("ministryApplyPeople", { axis, value, which: want });
    if (!box.isConnected || want !== which) return;
    if (!r.ok) { box.innerHTML = tabs() + `<p class="empty">${esc(errorText(r))}</p>`; return; }
    rows = r.list || [];
    box.innerHTML = tabs() + list();
  };
  box.addEventListener("click", (e) => {
    const nb = e.target.closest("[data-person]");
    if (nb) {
      const x = rows[Number(nb.dataset.person)];
      if (x) openChurchPerson({ call, action: PERSON_ACTION, name: x.name, who: x.who, anchor: nb });
      return;
    }
    const tb = e.target.closest("[data-which]");
    if (tb && tb.dataset.which !== which) { which = tb.dataset.which; load(); }
  });
  await load();
  return closed;
}

export async function render(el, { me, call }) {
  el.classList.add("aps-page");   // PC 에서 읽기 좋은 폭(css .aps-page)
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  const r = await call("ministryApplyStats", {});
  if (!el.isConnected) return;
  if (!r.ok) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(r))}</p>`; return; }
  const d = r;
  const isSuper = !!(me && Array.isArray(me.roles) && me.roles.includes("super"));
  let tab = TABS.some(([k]) => k === lastTab) ? lastTab : "pos";
  const open = new Set((d.positions || []).map((g) => g.key));   // 직분 › 세부 직분 두 단계를 처음부터 펼쳐 둔다(친구 2026-11-30) — ▾ 로 접는다
  const draw = () => {
    const how = howLines(d);
    el.innerHTML = TITLE + `<p class="muted aps-year">${esc(d.year)}년 사역신청</p>` + cardsHtml(d) + insightHtml(d) +
      `<div class="tabs aps-tabs" role="group" aria-label="나눠 보기">${TABS.map(([k, l]) => tabBtn(k, l, k === tab)).join("")}</div>` +
      `<div class="aps-body">${bodyHtml(d, tab, open, isSuper)}</div>` +
      `<p class="aps-base">${esc(how[0])}</p><details class="aps-how"><summary>셈</summary><ul>${how.slice(1).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`;
  };
  draw();
  el.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b || !el.contains(b) || b.disabled) return;
    if (b.dataset.tab) {
      if (b.dataset.tab === tab) return;
      tab = b.dataset.tab; lastTab = tab; draw();
      el.querySelector(".aps-tabs button.on")?.focus({ preventScroll: true });
      return;
    }
    if (b.dataset.toggle) {
      const k = b.dataset.toggle;
      if (open.has(k)) open.delete(k); else open.add(k);
      draw();
      el.querySelector(`[data-toggle="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (b.dataset.carry) { await openPeople(call, me, "carry2026", "", "2026에 섬기신 분 · 2027 아직 신청 안 함"); return; }
    if (b.dataset.axis) await openPeople(call, me, b.dataset.axis, b.dataset.value, cellTitle(b.dataset.axis, b.dataset.value));
  });
}
