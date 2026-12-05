// 🎉 임명현황 — 임명이 끝난 명단을 부서별·교구별·사람별로 본다.
// 성경암송 admin-stats.html 의 renderMinistryAppointed 를 옮겨 왔다(2026-09-28 · 옛 화면은 얼린 채 둔다).
// ⚠️ 사람은 「김세웅-화평20」 한 가지 꼴로만 — 번호는 싣지 않는다(서버도 주지 않는다). 직분은 2026-10-25 부터 보인다(신청에 든 것 → 없으면 교적의 직분 · 서버가 같은 소속 한 분일 때만 준다).
// ⚠️ 상태는 임명확정만 — 서버(ministryAppointed)가 그것만 준다. 신청·접수는 현황 화면(3단계)이 맡는다.
// ⚠️ 내려받기는 지금 화면에 보이는 것만(찾기가 걸려 있으면 그것만) — 화면과 파일이 달라지면 안 된다.
// 사람 칩을 누르면 교적 창(2026-09-30) — 칩 모양 그대로 단추(person-link.js · 열쇠 = 받은 줄의 자리). 번호가 없어 이름·소속으로만 찾는다.
import { esc, toast, errorText, busy } from "../../core/ui.js";
import { loadXlsx } from "../../core/xlsx.js";
import { openChurchPerson } from "../bibleevent/person-popup.js";
import { PERSON_ACTION, personLinkHtml, rowAsk } from "./person-link.js";
import { posOf } from "./status-logic.js";

// 성경암송 앱(app.js GU_LIST)과 같게 — 교구 차례
const GU_LIST = ["믿음", "소망", "사랑", "섬김", "은혜", "화평", "기쁨", "새가족"];
const TITLE = `<h2 class="page-title">🎉 임명현황</h2>`;
const VIEWS = [["dept", "부서별"], ["gu", "교구별"], ["person", "사람별"]];

// 보기·찾기는 메뉴를 옮겨 다녀도 남는다(옛 화면과 같게)
let view = "dept";
let q = "";

export const whoShort = (w) => String(w || "").replace(/\s+/g, "").replace(/목장$/, "");
export const label = (r) => (r.name || "이름 없음") + "-" + whoShort(r.who);
export const guOf = (r) => String(r.who || "").trim().split(/\s+/)[0] || "그 밖";
export const mokOf = (r) => { const m = /(\d+)/.exec(String(r.who || "")); return m ? Number(m[1]) : 9999; };

export function filterRows(rows, query) {
  const s = String(query || "").trim().toLowerCase();
  if (!s) return rows;
  return rows.filter((r) => [r.name, r.who, r.team, r.committee, label(r), posOf(r)]
    .some((v) => String(v || "").toLowerCase().includes(s)));
}

const byKo = (a, b) => String(a).localeCompare(String(b), "ko");
const kstDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
};
// 엑셀 임명일은 「(12/19)」 꼴(친구 2026-12-05) — 한국 날짜의 월/일 · 앞 0 없음. CSV 는 「2026-12-19」 그대로.
const kstMonthDay = (iso) => {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(kstDate(iso));
  return m ? `(${Number(m[1])}/${Number(m[2])})` : "";
};

// 📊 엑셀(xlsx · 친구 2026-11-30) — 부서 · 팀명 · 이름 · 직분 · 교구 · 목장 · 임명일. CSV 와 같은 차례(부서 → 팀 → 이름) · 같은 줄(화면에 보이는 것).
//   임명일은 「(12/19)」 꼴(친구 2026-12-05 · kstMonthDay).
//   목장은 「교구-두 자리」(「화평 1목장」 → 화평-01 · 친구 2026-11-30 — 글자로 줄 세워도 차례가 맞게) · 남성 목장은 화평-남성 · 소망-남성1. 번호는 싣지 않는다.
export const XLSX_HEAD = ["부서", "팀명", "이름", "직분", "교구", "목장", "임명일"];
export function mokCell(who) {
  const parts = String(who || "").trim().split(/\s+/);
  const gu = parts[0] || "", rest = parts.slice(1).join(" ");
  if (!gu || !rest) return "";
  const m = /^(\d+)\s*목장$/.exec(rest);
  return gu + "-" + (m ? m[1].padStart(2, "0") : rest.replace(/목장$/, ""));
}
export function xlsxAoa(rows) {
  const body = [...rows]
    .sort((a, b) => byKo(a.committee, b.committee) || byKo(a.team, b.team) || byKo(a.name, b.name))
    .map((r) => [r.committee || "", r.team || "", r.name || "", posOf(r), String(r.who || "").trim().split(/\s+/)[0] || "",
      mokCell(r.who), kstMonthDay(r.decided_at)]);
  return [XLSX_HEAD, ...body];
}

// 엑셀에서 바로 열리게 CSV(BOM). 부서 → 사역팀 → 이름 차례.
export function csvText(rows) {
  const cell = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const head = ["표시", "이름", "소속", "직분", "교구", "부서", "사역팀", "하위 선택", "신청일", "임명일", "들어온 길"];
  const body = [...rows]
    .sort((a, b) => byKo(a.committee, b.committee) || byKo(a.team, b.team) || byKo(a.name, b.name))
    .map((r) => [label(r), r.name, r.who, posOf(r), guOf(r), r.committee, r.team, r.option, r.at, kstDate(r.decided_at),
      r.source === "paper" ? "종이" : "앱"]);
  return "﻿" + [head, ...body].map((row) => row.map(cell).join(",")).join("\r\n");
}

// xlsx 내려받기 — SheetJS 는 처음 누를 때 받는다(js/core/xlsx.js loadXlsx · 받는 동안 단추를 잠근다)
async function downloadXlsx(aoa, year, root) {
  try {
    const XLSX = await busy(root, () => loadXlsx());
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 16 }, { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 9 }];
    ws["!autofilter"] = { ref: "A1:G" + aoa.length };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `${year} 사역신청`);
    const t = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, "");
    XLSX.writeFile(wb, `${year}_사역신청명단_${t}.xlsx`);
  } catch { toast("엑셀 파일을 만들지 못했어요"); }
}

function download(text, year) {
  const t = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, "");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${year}_임명현황_${t}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// keyOf(r) = 그 줄의 열쇠(render 가 받은 줄의 자리로 준다) — 누르면 그 자리의 줄로 교적 창
const chip = (r, keyOf, posBy) => {
  const pos = posBy ? posBy.get(label(r)) : posOf(r);
  return personLinkHtml(keyOf(r), r.name, { text: label(r), chip: true }) +
    (pos ? `<em class="mn-pos"${r.position ? "" : ' title="교적의 직분"'}>${esc(pos)}</em>` : "");
};

function listHtml(rows, keyOf, posBy) {
  if (view === "dept") {   // 부서 → 사역팀(하위 선택) → 사람
    const byCom = new Map();
    for (const r of rows) {
      if (!byCom.has(r.committee)) byCom.set(r.committee, new Map());
      const teams = byCom.get(r.committee);
      const k = r.team + (r.option ? " (" + r.option + ")" : "");
      if (!teams.has(k)) teams.set(k, []);
      teams.get(k).push(r);
    }
    return [...byCom.entries()].sort((a, b) => byKo(a[0], b[0])).map(([com, teams]) => {
      const n = [...teams.values()].reduce((s, l) => s + l.length, 0);
      return `<div class="ap-g"><div class="ap-h"><b>${esc(com || "부서 없음")}</b><em>${n}명</em></div>` +
        [...teams.entries()].sort((a, b) => byKo(a[0], b[0])).map(([team, list]) =>
          `<div class="ap-t"><div class="ap-tn">${esc(team)} <i>${list.length}</i></div>` +
          `<div class="ap-ps">${list.sort((a, b) => byKo(a.name, b.name)).map((x) => chip(x, keyOf, posBy)).join("")}</div></div>`).join("") +
        `</div>`;
    }).join("");
  }
  if (view === "gu") {     // 교구(차례) → 사람(목장 차례) · 한 사람은 한 번
    const byGu = new Map();
    for (const r of rows) { const g = guOf(r); if (!byGu.has(g)) byGu.set(g, []); byGu.get(g).push(r); }
    const rank = (g) => { const i = GU_LIST.indexOf(g); return i < 0 ? 99 : i; };
    return [...byGu.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || byKo(a[0], b[0])).map(([gu, list]) => {
      const seen = new Map();
      for (const r of list) if (!seen.has(label(r))) seen.set(label(r), r);
      const ones = [...seen.values()].sort((a, b) => mokOf(a) - mokOf(b) || byKo(a.name, b.name));
      return `<div class="ap-g"><div class="ap-h"><b>${esc(gu)}</b><em>${ones.length}명</em></div>` +
        `<div class="ap-ps">${ones.map((x) => chip(x, keyOf, posBy)).join("")}</div></div>`;
    }).join("");
  }
  const byP = new Map();   // 사람 → 그분이 임명된 사역들
  for (const r of rows) { const k = label(r); if (!byP.has(k)) byP.set(k, []); byP.get(k).push(r); }
  return `<div class="ap-g">` + [...byP.entries()].sort((a, b) => byKo(a[0], b[0])).map(([lb, list]) =>
    `<div class="ap-one">${chip(list[0], keyOf, posBy)}` +
    `<span class="ap-tm">${list.map((r) => esc(r.team)).join(" · ")}</span></div>`).join("") + `</div>`;
}

export async function render(el, { call }) {
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  const r = await call("ministryAppointed");
  if (!r.ok) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(r))}</p>`; return; }
  const all = r.rows;
  const slot = new Map(all.map((x, i) => [x, i]));   // 줄 → 자리(이름 단추의 열쇠 · 거르기·묶기는 같은 줄 객체를 쓴다)
  const keyOf = (x) => slot.get(x);
  const posBy = new Map();   // 사람(label) → 직분 — 그 사람의 줄 가운데 처음 있는 것
  for (const x of all) { const k = label(x); if (!posBy.get(k) && posOf(x)) posBy.set(k, posOf(x)); }
  el.innerHTML = `<h2 class="page-title">🎉 임명현황 <span class="muted">${esc(r.year)}년</span></h2>
    <div class="acts" style="margin-bottom:10px">
      <button type="button" class="btn" data-act="xlsx">📊 엑셀로 내려받기</button>
      <button type="button" class="btn" data-act="csv">⬇️ 내려받기</button>
      <button type="button" class="btn" data-act="reload">↻ 새로 불러오기</button>
    </div>
    <input type="search" class="search" placeholder="🔍 이름 · 소속 · 사역팀 · 부서" autocomplete="off" aria-label="찾기">
    <div class="tabs" role="tablist">${VIEWS.map(([v, t]) =>
      `<button type="button" role="tab" data-v="${v}">${t} <em data-vn="${v}">0</em></button>`).join("")}</div>
    <p class="muted ap-sum"></p>
    <div class="ap-list"></div>`;
  const input = el.querySelector(".search");
  input.value = q;

  const draw = () => {
    const rows = filterRows(all, q);
    const people = new Set(rows.map(label));
    const vn = { dept: new Set(rows.map((x) => x.committee)).size, gu: new Set(rows.map(guOf)).size, person: people.size };
    el.querySelectorAll("[data-vn]").forEach((e) => { e.textContent = vn[e.dataset.vn]; });
    el.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.v === view));
    el.querySelector(".ap-sum").innerHTML = `임명 <b>${rows.length}건</b> · <b>${people.size}명</b>` +
      (q ? ` <i>(‘${esc(q)}’로 찾은 것 · 전체 ${all.length}건)</i>` : "");
    el.querySelector(".ap-list").innerHTML = rows.length ? listHtml(rows, keyOf, posBy)
      : `<p class="empty">${q ? `‘${esc(q)}’에 맞는 임명이 없어요` : "임명된 신청이 아직 없어요"}</p>`;
  };

  input.addEventListener("input", () => { q = input.value.trim(); draw(); });
  el.addEventListener("click", (e) => {
    // 사람 칩 → 교적 창 — 단추엔 줄의 자리만 있다. 보낼 것(이름·소속)은 받은 줄에서 꺼낸다
    const nb = e.target.closest("[data-person]");
    if (nb) {
      const x = all[Number(nb.dataset.person)];
      if (x) openChurchPerson({ call, action: PERSON_ACTION, ...rowAsk(x), anchor: nb });
      return;
    }
    const tab = e.target.closest(".tabs button");
    if (tab) { view = tab.dataset.v; draw(); return; }
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    // 새로 불러오기는 새 <section> 에 — 같은 el 에 다시 그리면 이 click 처리가 겹쳐 쌓인다
    if (b.dataset.act === "reload") { const fresh = document.createElement("section"); el.replaceWith(fresh); render(fresh, { call }); return; }
    if (b.dataset.act === "xlsx") {
      const rows = filterRows(all, q);
      if (!rows.length) { toast("내려받을 임명이 없어요"); return; }
      downloadXlsx(xlsxAoa(rows), r.year, el);
      return;
    }
    if (b.dataset.act === "csv") {
      const rows = filterRows(all, q);
      if (!rows.length) { toast("내려받을 임명이 없어요"); return; }
      download(csvText(rows), r.year);
    }
  });
  draw();
}
