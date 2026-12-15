// ✉️ 문자 보내기(2026-12-15 · 설계 성경암송 2026-12-15-church-sms-design.md) — 서버 smsPreview·smsTest·smsSend·smsHistory·smsOptout(역할 sms).
// ⚠️ 막는 것은 서버다. 번호는 뒤 네 자리만 온다. 서버 글자는 모두 esc. 확인은 dialog, 저장 중엔 busy.
import { esc, toast, dialog, busy, errorText, kstTime } from "../../core/ui.js";
import { aTitle } from "../../core/icons.js";
import { GU_LIST, POSITION_LIST, lengthText, countText, confirmText, resultText, ERRORS, STATUS } from "./sms-logic.js";

const TITLE = aTitle("message", "문자 보내기");
const msg = (r) => ERRORS[r && r.error] || errorText(r);

export async function render(el, { call }) {
  const st = { gu: [], position: [], gender: "", mok: "", text: "", body: "[고척교회] ", to: "", exclude: [], preview: null, testKey: "", reqKey: "", history: null };
  const filter = () => ({ gu: st.gu, position: st.position, gender: st.gender, mok: st.mok });
  const payload = () => ({ filter: filter(), text: st.text, body: st.body, exclude: st.exclude });
  // 글·명단을 바꾸면 미리보기와 「나에게 먼저」가 무효
  const dirty = (keepPreview) => { st.testKey = ""; if (!keepPreview) st.preview = null; };

  const checks = (key, list) => list.map((v) =>
    `<label class="sms-chk"><input type="checkbox" data-k="${key}" value="${esc(v)}"${st[key].includes(v) ? " checked" : ""}> ${esc(v)}</label>`).join("");

  function previewHtml() {
    const p = st.preview;
    if (!p) return `<p class="muted">「받는 분 확인」을 누르면 여기에 보여요.</p>`;
    const bad = p.bad.length ? `<p class="oc-warn">읽지 못한 줄 ${p.bad.length}개: ${p.bad.slice(0, 5).map(esc).join(" / ")}</p>` : "";
    const rows = p.rows.slice(0, 1000).map((r) => `<li class="sms-row"><span><b>${esc(r.name || "(번호만)")}</b> <span class="muted">${esc([r.so, r.position].filter(Boolean).join(" · "))}</span></span>
      <span class="muted">${r.tail ? "··" + esc(r.tail) : "번호 없음"}</span><button type="button" class="btn" data-act="exclude" data-key="${esc(r.key)}">빼기</button></li>`).join("");
    return `<p><b>${esc(countText(p.counts))}</b> · 예상 ${p.won.toLocaleString("ko-KR")}원</p>
      <p class="muted">오늘 ${p.today}통 보냄 · 하루 ${p.limit.day} · 한 번 ${p.limit.batch}</p>${bad}<ul class="sms-list">${rows}</ul>`;
  }
  function historyHtml() {
    const h = st.history;
    if (!h) return `<p class="muted">불러오는 중…</p>`;
    if (!h.rows.length) return `<p class="empty">아직 보낸 문자가 없어요</p>`;
    return `<ul class="sms-list">${h.rows.map((r) => `<li class="sms-hist"><p class="muted">${esc(kstTime(r.at))} · ${esc(r.by)} · ${esc(r.type)} · ${esc(STATUS[r.status] || r.status)} · ${r.total}명(보냄 ${r.sent} · 실패 ${r.failed})</p><p class="sms-body">${esc(r.body)}</p></li>`).join("")}</ul>`;
  }
  function draw() {
    const p = st.preview;
    el.innerHTML = TITLE + `
      <div class="card"><h3 class="sec-title">① 받는 분</h3>
        <p class="muted">교인명부에서 고르거나, 아래에 붙여 넣어요. 둘 다 쓰면 합쳐요.</p>
        <div class="sms-chks"><b>교구</b>${checks("gu", GU_LIST)}</div>
        <div class="sms-chks"><b>직분</b>${checks("position", POSITION_LIST)}</div>
        <div class="sms-chks"><b>성별</b>${["", "남", "여"].map((g) => `<label class="sms-chk"><input type="radio" name="sms-g" data-k="gender" value="${g}"${st.gender === g ? " checked" : ""}> ${g || "모두"}</label>`).join("")}</div>
        <input type="text" class="sms-mok" data-k="mok" placeholder="목장 하나만(예: 화평-20)" value="${esc(st.mok)}" maxlength="20">
        <textarea class="sms-paste" data-k="text" rows="4" placeholder="한 줄에 「홍길동 믿음 99」 또는 휴대폰 번호">${esc(st.text)}</textarea>
        <div class="acts"><button type="button" class="btn primary" data-act="preview">받는 분 확인</button></div>
        ${previewHtml()}</div>
      <div class="card"><h3 class="sec-title">② 글</h3>
        <textarea class="sms-bodytext" data-k="body" rows="5">${esc(st.body)}</textarea>
        <p class="muted" data-len>${esc(lengthText(st.body))}</p></div>
      <div class="card"><h3 class="sec-title">③ 보내기</h3>
        <p class="muted">먼저 내 휴대폰으로 한 통 보내 보면 「보내기」가 켜져요.</p>
        <input type="tel" class="sms-to" data-k="to" placeholder="내 휴대폰 번호" value="${esc(st.to)}" maxlength="20">
        <div class="acts"><button type="button" class="btn" data-act="test">나에게 먼저</button>
          <button type="button" class="btn primary" data-act="send"${st.testKey && p && p.counts.send && p.open === "on" ? "" : " disabled"}>보내기</button></div>
        ${p && p.open !== "on" ? `<p class="oc-warn">${esc(ERRORS[p.open === "test" ? "test-only" : "closed"])}</p>` : ""}</div>
      <div class="card"><h3 class="sec-title">받지 않는 번호${st.history ? ` (${st.history.optout})` : ""}</h3>
        <input type="tel" class="sms-opt" placeholder="휴대폰 번호" maxlength="20">
        <div class="acts"><button type="button" class="btn" data-act="opt-on">넣기</button><button type="button" class="btn" data-act="opt-off">풀기</button></div></div>
      <div class="card"><h3 class="sec-title">보낸 기록</h3>${historyHtml()}</div>`;
  }
  const loadHistory = async () => { const r = await call("smsHistory"); st.history = r && r.ok ? r : { rows: [], optout: 0 }; if (el.isConnected) draw(); };
  const preview = async () => {
    const r = await call("smsPreview", payload());
    if (!r || !r.ok) { toast(msg(r)); return false; }
    st.preview = r; return true;
  };

  el.oninput = (e) => {
    const k = e.target.dataset && e.target.dataset.k;
    if (!k) return;
    if (k === "gu" || k === "position") st[k] = [...el.querySelectorAll(`input[data-k="${k}"]:checked`)].map((x) => x.value);
    else st[k] = e.target.value;
    if (k === "to") return;
    if (k === "body") {
      el.querySelector("[data-len]").textContent = lengthText(st.body);
      dirty(true);
      el.querySelector('[data-act="send"]').disabled = true;
      return;
    }
    st.exclude = []; dirty(false);
    el.querySelector('[data-act="send"]').disabled = true;
  };
  el.onclick = async (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b || !el.contains(b)) return;
    const act = b.dataset.act;
    if (act === "preview") return busy(el, async () => { if (await preview()) draw(); });
    if (act === "exclude") { st.exclude.push(b.dataset.key); dirty(true); return busy(el, async () => { if (await preview()) draw(); }); }
    if (act === "test") {
      return busy(el, async () => {
        const r = await call("smsTest", { ...payload(), to: st.to });
        if (!r || !r.ok) { toast(msg(r)); return; }
        if (!(await preview())) return;
        st.testKey = r.testKey; st.reqKey = crypto.randomUUID();
        draw(); toast("내 번호로 보냈어요 — 받은 글을 확인해 주세요");
      });
    }
    if (act === "send") {
      const p = st.preview;
      if (!p || !st.testKey) return;
      if (!(await dialog({ title: "문자를 보낼까요?", text: confirmText(p.counts, p.won), ok: "보내기", cancel: "그만두기" }))) return;
      if (p.night && !(await dialog({ title: "밤 시간이에요", text: "밤 9시~아침 8시예요. 그래도 지금 보낼까요?", ok: "지금 보내기", cancel: "그만두기", danger: true }))) return;
      return busy(el, async () => {
        const r = await call("smsSend", { ...payload(), expect: p.counts.send, testKey: st.testKey, reqKey: st.reqKey, nightOk: p.night });
        if (!r || !r.ok) { toast(msg(r)); if (r && r.error === "changed") { dirty(false); draw(); } return; }
        dirty(false);
        await dialog({ title: "보냈어요", text: resultText(r), cancel: null });
        await loadHistory();
      });
    }
    if (act === "opt-on" || act === "opt-off") {
      const phone = el.querySelector(".sms-opt").value;
      return busy(el, async () => {
        const r = await call("smsOptout", { phone, on: act === "opt-on" });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast(act === "opt-on" ? "받지 않는 번호에 넣었어요" : "풀었어요");
        dirty(false); await loadHistory();
      });
    }
  };
  draw();
  await loadHistory();
}
