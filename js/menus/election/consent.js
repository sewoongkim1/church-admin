// 📝 헌금내역조회동의서 — 항존직 선거관리위원회 담당자의 명단·현황 화면 (2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6)
//   서버: ocList·ocAdd·ocRemove·ocPaper·ocPeriod(역할 election) · ocWipe(총괄 super 만). 글·셈·엑셀 줄은 consent-logic.js(시험).
// ⚠️ 이 화면은 편의일 뿐 — 막는 것은 서버다. 「기록 모두 지우기」 단추는 총괄(super)에게만 그린다(canWipe).
// ⚠️ 날짜는 picker.js pickDate 만(시스템 날짜 칸 금지) · 확인·알림은 dialog/toast 만 · 저장 중엔 busy · 서버 글자는 모두 esc ·
//    이벤트는 route() 가 만든 이 화면의 el 에만. 교적 번호는 서버가 안 준다(같음/다름/못 찾음 글자뿐).
// ⚠️ 성도님 앱에 「제출 취소」는 없다(친구 2026-12-11) — 동의를 거두시거나 전화번호를 고치실 때는 여기서 「빼기」(기록도 함께 지워짐) 뒤
//    다시 더해 새로 내시게 한다. 확인 창 글(removeText)이 그 쓰임을 알린다. 상태 칸 이름은 「동의한 곳」(앱 · 종이 · 아직).
// 📋 앱에서 현황을 볼 분(2026-12-12) — 받는 기간 카드 아래. ocViewerAdd · ocViewerRemove(election) · 목록은 ocList 의 viewers(null 이면 못 불러옴).
import { esc, toast, dialog, busy, errorText, kstTime } from "../../core/ui.js";
import { pickDate, kstToday } from "../../core/picker.js";
import { loadXlsx } from "../../core/xlsx.js";
import { aTitle, lineSvg } from "../../core/icons.js";
import { placeText, checkText, appText, multiNote, skipLine, SKIP_HELP, countText, periodText, canWipe, addResultText, removeText, revokeText, sheetRows, fileName, paperBulkText, WIPE_WORD, VIEWER_HELP, viewerAppText, viewerRemoveText, WIPE_WHAT } from "./consent-logic.js";

const TITLE = aTitle("doc", "헌금내역조회동의서");
const ERR = {
  "bad-period": "받는 기간이 맞지 않아요 — 시작일이 마감일보다 늦지 않게 골라 주세요",
  "too-many": "한 번에 500줄까지예요 — 나눠서 붙여 넣어 주세요",
  "app-done": "앱으로 낸 줄은 종이로 받음을 바꿀 수 없어요",
  "need-confirm": "「지움」이라고 정확히 쳐야 해요",
  "no-record": "이미 동의 기록이 없어요",
  "paper-done": "종이로 받은 줄은 「종이 풀기」로 풀어 주세요",
  "not-found": "그 줄이 이미 없어요 — 목록을 다시 불러 올게요",
  "viewer-listed": "이미 볼 분에 있어요",
  "bad-viewer": "성명 · 교구 · 목장을 모두 넣어 주세요(칸마다 30자까지)",
};
const msg = (r) => ERR[r && r.error] || errorText(r);

export async function render(el, { me, call }) {
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  let data = null;               // ocList 응답
  let draft = { open: "", close: "" };   // 고치는 중인 기간
  let draftTouched = false;      // 날짜를 골랐나(저장 전) — 참이면 load() 가 서버 값으로 덮지 않는다
  let bulkText = "", bulkMsg = "", bulkBad = [], bulkMissing = [];   // 종이 일괄 등록 칸 · 결과 · 틀린 줄 · 명단에 없는 분(모두)
  let pasteText = "";            // 붙여 넣는 글(다시 그려도 남긴다)
  let addMsg = "";               // 마지막 더하기 결과
  let addBad = [], addSkipped = [];               // 마지막 더하기의 틀린 줄
  let exporting = false, picking = false;
  let vIn = { name: "", gu: "", mok: "" };   // 📋 볼 분 더하기 칸(다시 그려도 남긴다)
  const wipeOk = canWipe(me && me.roles);

  const load = async () => {
    const r = await call("ocList");
    if (!r || !r.ok) { data = null; return r; }
    data = r;
    if (!draftTouched) draft = r.period ? { ...r.period } : (draft.open || draft.close ? draft : { open: "", close: "" });
    return r;
  };

  const dateBtn = (which, label, value) =>
    `<button type="button" class="btn oc-date" data-act="${which}"><small>${label}</small><b>${value ? esc(value) : "고르기"}</b></button>`;

  const rowHtml = (r) => {
    const chk = checkText(r.phoneCheck, r.state);
    const paperBtn = r.state === "app" ? ""
      : `<button type="button" class="btn" data-act="paper" data-id="${r.id}" data-on="${r.state === "paper" ? "0" : "1"}">${r.state === "paper" ? "종이 풀기" : "종이로 받음"}</button>`;
    return `<li class="card oc-row oc-${r.state}" data-id="${r.id}">
      <div class="oc-h"><b>${esc(r.name)}</b> <span class="muted">${esc(r.gu)} ${esc(r.mok)}</span>
        <span class="badge${r.state === "none" ? "" : " ok"}">${esc(placeText(r.state))}</span></div>
      <p class="oc-line muted">낸 시각 ${r.at ? esc(kstTime(r.at)) : "—"}${r.phone ? ` · 입력 번호 ${esc(r.phone)}` : ""}</p>
      ${chk ? `<p class="oc-line${r.phoneCheck === "same" ? "" : " oc-warn"}">${esc(chk)}</p>` : ""}
      <p class="oc-line${r.hasApp ? " muted" : " oc-warn"}">${esc(appText(r.hasApp, r.appAccounts))}</p>
      <div class="acts">${paperBtn}${r.state === "app" ? `<button type="button" class="btn" data-act="revoke" data-id="${r.id}">동의 취소</button>` : ""}<button type="button" class="btn danger" data-act="remove" data-id="${r.id}">빼기</button></div>
    </li>`;
  };

  // 📋 앱에서 현황을 볼 분 카드
  const viewersHtml = () => {
    const vs = data.viewers;
    const list = vs == null ? `<p class="empty">볼 분 목록을 불러오지 못했어요 — 「다시 불러오기」를 눌러 주세요</p>`
      : vs.length ? `<ul class="oc-vlist">${vs.map((v) => `<li class="oc-vrow"><span><b>${esc(v.name)}</b> <span class="muted">${esc(v.gu)} ${esc(v.mok)}</span>
          <small class="${v.appAccounts ? "muted" : "oc-warn"}">${esc(viewerAppText(v.appAccounts))}</small></span>
          <button type="button" class="btn danger" data-act="viewer-remove" data-id="${v.id}">빼기</button></li>`).join("")}</ul>`
      : `<p class="empty">아직 없어요</p>`;
    const inp = (k, ph) => `<input type="text" class="oc-vin" data-k="${k}" placeholder="${ph}" aria-label="${ph}" autocomplete="off" maxlength="30" value="${esc(vIn[k])}">`;
    return `<div class="card oc-viewers"><h3 class="sec-title">앱에서 현황을 볼 분</h3>
      <p class="muted oc-help">${esc(VIEWER_HELP)}</p>${list}
      <div class="oc-vadd">${inp("name", "성명")}${inp("gu", "교구")}${inp("mok", "목장")}
        <button type="button" class="btn primary" data-act="viewer-add">더하기</button></div></div>`;
  };

  const draw = () => {
    if (!data) { el.innerHTML = TITLE + `<p class="empty">불러오지 못했어요</p><div class="acts"><button type="button" class="btn" data-act="reload">다시 불러오기</button></div>`; return; }
    const today = kstToday();
    const dirty = !data.period || data.period.open !== draft.open || data.period.close !== draft.close;
    const canSave = dirty && draft.open && draft.close;
    el.innerHTML = TITLE +
      `<div class="card oc-period"><h3 class="sec-title">받는 기간</h3>
        <p class="be-note">${esc(periodText(data.period, today))}</p>
        <div class="oc-dates">${dateBtn("open", "시작일", draft.open)}<span class="oc-tilde" aria-hidden="true">~</span>${dateBtn("close", "마감일", draft.close)}</div>
        <div class="acts"><button type="button" class="btn primary" data-act="save-period"${canSave ? "" : " disabled"}>기간 저장</button></div></div>` +
      viewersHtml() +
      `<div class="card oc-add"><h3 class="sec-title">명단에 더하기</h3>
        <p class="muted oc-help">엑셀에서 <b>성명 · 교구 · 목장</b> 세 칸을 복사해 붙여 넣으세요(칸 사이는 탭 · 머리글 줄과 빈 줄은 저절로 건너뛰어요 · 한 번에 500줄까지). 이름·교구·목장이 같은 줄은 건너뛰어요.</p>
        <textarea class="oc-paste" rows="5" placeholder="홍길동&#9;믿음교구&#9;99목장" aria-label="붙여 넣기">${esc(pasteText)}</textarea>
        <div class="acts"><button type="button" class="btn primary" data-act="add">명단에 더하기</button></div>
        ${addMsg ? `<p class="be-note oc-result">${esc(addMsg)}</p>` : ""}
        ${addSkipped.length ? `<ul class="oc-bad">${addSkipped.map((x) => `<li>${esc(skipLine(x))}</li>`).join("")}</ul><p class="muted oc-help">${esc(SKIP_HELP)}</p>` : ""}
        ${addBad.length ? `<ul class="oc-bad">${addBad.map((b) => `<li>${esc(String(b.line))}번째 줄 — ${esc(b.reason)}</li>`).join("")}</ul>` : ""}</div>` +
      `<div class="card oc-add oc-bulk"><h3 class="sec-title">종이 일괄 등록</h3>
        <textarea class="oc-bulk-paste" rows="4" placeholder="종이 동의서를 내신 분의 성명 · 교구 · 목장을 붙여 넣으면 한 번에 「종이」로 표시돼요(엑셀 세 칸 — 명단 올리기와 같은 꼴)" aria-label="종이 일괄 등록 붙여 넣기">${esc(bulkText)}</textarea>
        <div class="acts"><button type="button" class="btn primary" data-act="bulk"${bulkText.trim() ? "" : " disabled"}>종이로 표시</button></div>
        ${bulkMsg ? `<p class="be-note oc-result">${esc(bulkMsg)}</p>` : ""}
        ${bulkBad.length ? `<ul class="oc-bad">${bulkBad.map((b) => `<li>${esc(String(b.line))}번째 줄 — ${esc(b.reason)}</li>`).join("")}</ul>` : ""}
        ${bulkMissing.length ? `<ul class="oc-bad">${bulkMissing.map((x) => `<li>명단에 없음 — ${esc(x.name)} ${esc(x.gu)} ${esc(x.mok)}</li>`).join("")}</ul>` : ""}</div>` +
      `<h3 class="sec-title">현황 <small class="muted">${esc(countText(data.counts))}</small></h3>
        <div class="oc-tools"><button type="button" class="btn" data-act="reload">다시 불러오기</button>
          <button type="button" class="btn" data-act="export"${data.rows.length ? "" : " disabled"}>${lineSvg("download", "btn-i")}엑셀로 받기</button></div>` +
      (data.rows.length ? `<ul class="oc-list">${data.rows.map(rowHtml).join("")}</ul>${multiNote(data.rows) ? `<p class="muted oc-help">${esc(multiNote(data.rows))}</p>` : ""}` : `<p class="empty">명단이 비어 있어요 — 위에서 성명·교구·목장을 붙여 넣어 더해 주세요</p>`) +
      (wipeOk ? `<div class="card oc-wipe"><h3 class="sec-title">선거가 끝난 뒤</h3>
        <p class="muted">${esc(WIPE_WHAT)}을 모두 지워요. 되돌릴 수 없어요 — 먼저 엑셀로 받아 두세요.</p>
        <div class="acts"><button type="button" class="btn danger" data-act="wipe">기록 모두 지우기</button></div></div>` : "");
  };

  const first = await load();
  if (!data) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(first))}</p><div class="acts"><button type="button" class="btn" data-act="reload">다시 불러오기</button></div>`; }
  else draw();

  // 붙여 넣는 글은 칸을 떠나도 남기고 다시 그릴 때 되돌려 넣는다
  el.addEventListener("input", (e) => {
    const c = e.target.classList;
    if (!c) return;
    if (c.contains("oc-paste")) pasteText = e.target.value;
    if (c.contains("oc-vin") && e.target.dataset.k in vIn) vIn[e.target.dataset.k] = e.target.value;
    if (c.contains("oc-bulk-paste")) {
      bulkText = e.target.value;
      const btn = el.querySelector('button[data-act="bulk"]');          // 다시 그리지 않고 단추만 켠다(글상자 커서 유지)
      if (btn) btn.disabled = !bulkText.trim();
    }
  });

  async function exportXlsx() {
    if (exporting || !data) return;
    exporting = true;
    try {
      const XLSX = await busy(el, () => loadXlsx());
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheetRows(data.rows)), "헌금내역조회동의");
      XLSX.writeFile(wb, fileName(kstToday()));
    } catch { toast("엑셀 파일을 만들지 못했어요"); } finally { exporting = false; }
  }

  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b || !el.contains(b) || b.disabled || picking) return;
    const act = b.dataset.act;

    if (act === "reload") { await busy(el, async () => { await load(); draw(); }); return; }
    if (!data) return;
    if (act === "export") { await exportXlsx(); return; }

    if (act === "open" || act === "close") {
      picking = true;
      let v;
      try {
        v = await pickDate({ anchor: b, title: act === "open" ? "받기 시작하는 날" : "받기 마감하는 날", value: draft[act],
          min: act === "close" ? draft.open : "", max: act === "open" ? draft.close : "" });
      } finally { picking = false; }
      if (v === null || !el.isConnected) return;
      draft = { ...draft, [act]: v }; draftTouched = true;
      pasteText = (el.querySelector(".oc-paste") || {}).value ?? pasteText;
      bulkText = (el.querySelector(".oc-bulk-paste") || {}).value ?? bulkText;
      draw();
      return;
    }

    if (act === "viewer-add") {
      const v = { name: vIn.name.trim(), gu: vIn.gu.trim(), mok: vIn.mok.trim() };
      if (!v.name || !v.gu || !v.mok) { toast(ERR["bad-viewer"]); return; }
      await busy(el, async () => {
        const r = await call("ocViewerAdd", v);
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast("볼 분을 더했어요");
        vIn = { name: "", gu: "", mok: "" };
        await load(); draw();
      });
      return;
    }

    if (act === "viewer-remove") {
      const id = Number(b.dataset.id);
      const v = (data.viewers || []).find((x) => x.id === id);
      if (!v) return;
      const yes = await dialog({ title: "볼 분에서 뺄까요?", text: viewerRemoveText(v), ok: "빼기", cancel: "그만두기", danger: true });
      if (!yes || !el.isConnected) return;
      await busy(el, async () => {
        const r = await call("ocViewerRemove", { id });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast("볼 분에서 뺐어요");
        await load(); draw();
      });
      return;
    }

    if (act === "save-period") {
      await busy(el, async () => {
        const r = await call("ocPeriod", { open: draft.open, close: draft.close });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast("받는 기간을 저장했어요");
        draftTouched = false;
        await load(); draw();
      });
      return;
    }

    if (act === "add") {
      const text = (el.querySelector(".oc-paste") || {}).value ?? pasteText;
      pasteText = text;
      if (!text.trim()) { toast("붙여 넣은 글이 없어요"); return; }
      await busy(el, async () => {
        const r = await call("ocAdd", { text });
        if (!r || !r.ok) { toast(msg(r)); return; }
        addMsg = addResultText(r); addBad = r.bad || []; addSkipped = r.skippedRows || [];
        if (r.added && !(r.bad || []).length && !r.skipped) pasteText = "";   // 다 들어갔으면 칸을 비운다 · 틀린 줄이 있으면 남겨 고치게
        await load(); draw();
      });
      return;
    }

    if (act === "bulk") {
      const text = (el.querySelector(".oc-bulk-paste") || {}).value ?? bulkText;
      bulkText = text;
      pasteText = (el.querySelector(".oc-paste") || {}).value ?? pasteText;
      if (!text.trim()) { toast("붙여 넣은 글이 없어요"); return; }
      await busy(el, async () => {
        const r = await call("ocPaperBulk", { text });
        if (!r || !r.ok) { toast(msg(r)); return; }
        bulkMsg = paperBulkText(r); bulkBad = r.bad || []; bulkMissing = r.notListed || [];
        // 명단에 없는 분·틀린 줄이 있으면 붙여 넣은 글을 남긴다(다시 보고 고칠 수 있게 · 리뷰 2026-12-11) — 명단에 없는 분은 아래에 모두 보인다
        if (!bulkMissing.length && !bulkBad.length) bulkText = "";
        await load(); draw();
      });
      return;
    }

    if (act === "paper") {
      const id = Number(b.dataset.id), on = b.dataset.on === "1";
      await busy(el, async () => {
        const r = await call("ocPaper", { id, on });
        if (!r || !r.ok) { toast(msg(r)); if (r && (r.error === "app-done" || r.error === "not-found")) { await load(); draw(); } return; }
        toast(on ? "종이로 받음으로 표시했어요" : "종이로 받음을 풀었어요");
        await load(); draw();
      });
      return;
    }

    if (act === "revoke") {
      const id = Number(b.dataset.id);
      const row = data.rows.find((x) => x.id === id);
      if (!row) return;
      const yes = await dialog({ title: "동의를 취소할까요?", text: revokeText(row), ok: "동의 취소", cancel: "그만두기" });
      if (!yes || !el.isConnected) return;
      await busy(el, async () => {
        const r = await call("ocRevoke", { id });
        if (!r || !r.ok) { toast(msg(r)); if (r && (r.error === "no-record" || r.error === "paper-done")) { await load(); draw(); } return; }
        toast("동의를 취소했어요");
        await load(); draw();
      });
      return;
    }

    if (act === "remove") {
      const id = Number(b.dataset.id);
      const row = data.rows.find((x) => x.id === id);
      if (!row) return;
      // 동의를 거두시거나 번호를 고치실 때도 이 길 — 빼고(기록도 함께 지워짐) 다시 더해 새로 내시게. 글은 removeText(시험)
      const yes = await dialog({ title: "이 분을 명단에서 뺄까요?", text: removeText(row),
        ok: "빼기", cancel: "그만두기", danger: true });
      if (!yes || !el.isConnected) return;
      await busy(el, async () => {
        const r = await call("ocRemove", { id });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast("명단에서 뺐어요");
        await load(); draw();
      });
      return;
    }

    if (act === "wipe") {
      if (!wipeOk) return;
      let typed = "";
      const p = dialog({ title: "기록을 모두 지울까요?",
        html: `<p>명단 ${data.rows.length}명 · 동의 기록(앱 ${data.counts.app} · 종이 ${data.counts.paper}) · 받는 기간 · 앱에서 현황을 볼 분 ${(data.viewers || []).length}명을 <b>모두</b> 지워요. 되돌릴 수 없어요.</p>` +
          `<p>계속하려면 아래 칸에 <b>${WIPE_WORD}</b> 라고 쳐 주세요.</p><input type="text" class="oc-wipe-in" autocomplete="off" aria-label="확인 글">`,
        ok: "모두 지우기", cancel: "그만두기", danger: true });
      const inp = document.querySelector(".oc-wipe-in");      // dialog 는 곧바로 화면에 붙는다 — 닫히기 전에 칸을 잡는다
      if (inp) inp.addEventListener("input", () => { typed = inp.value; });
      const yes = await p;
      if (!yes || !el.isConnected) return;
      if (typed !== WIPE_WORD) { toast(ERR["need-confirm"]); return; }
      await busy(el, async () => {
        const r = await call("ocWipe", { confirm: typed });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast(`${r.removed}명의 명단과 기록을 모두 지웠어요`);
        pasteText = ""; addMsg = ""; addBad = []; addSkipped = []; draft = { open: "", close: "" }; draftTouched = false; bulkText = ""; bulkMsg = ""; bulkBad = []; bulkMissing = []; vIn = { name: "", gu: "", mok: "" };
        await load(); draw();
      });
    }
  });
}
