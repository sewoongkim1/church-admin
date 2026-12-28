// 👤 성도 계정 — 앱 계정(users) 찾기 · 이름/소속 변경 · 변경 이력 · 합치기(총괄만).
//   성경암송 admin-members 를 옮겨 왔다(2026-10-09). 합치기 로직(RPC)은 성경암송에 그대로 두고 서버가 부른다.
//   역할 members: 찾기·변경·이력. super: 합치기 패널 전체(미리보기+실행).
//   ⚠️ 응답에 user_id 가 담기지만(수정·이력용) 화면에만 쓰고 어디에도 내보내지 않는다.
//   스타일은 church-admin 표준(.card·.field·.search·.acts·.btn) + css/admin.css 의 「.ma-*」 섹션.
import { esc, toast, dialog, busy, errorText } from "../../core/ui.js";
import { aTitle, lineSvg } from "../../core/icons.js";

const TITLE = aTitle("user", "성도 계정");   // 성경앱 스타일 머리(2026-10-17)
const norm = (v) => String(v || "").trim().replace(/\s+/g, " ");
const label = (u) => u.type === "교구"
  ? `${u.name} · ${u.gu}교구 ${u.mok}목장`
  : `${u.name} · ${u.bu} ${u.grade || ""}`;
const day = (v) => v ? new Date(v).toLocaleDateString("ko-KR") : "없음";
const COUNT_LABELS = { challenge_log: "암송·도전", progress: "진도", reviews: "복습", passage_progress: "긴 본문",
  board_posts: "게시글", board_replies: "답글", event_entries: "이벤트 참여", pilsa_orders: "필사 신청",
  ministry_orders: "사역 신청", event_signups: "상세 이벤트 신청", push_subscriptions: "알림 기기" };

export async function render(el, { me, call }) {
  const isSuper = !!(me && Array.isArray(me.roles) && me.roles.includes("super"));
  el.innerHTML = TITLE + `
    <p class="muted">앱에 로그인하는 성도 계정이에요. 교적(교인명부)과는 다른 자료예요.</p>
    <form id="ma-search" autocomplete="off">
      <input id="ma-q" type="search" class="search a-search" placeholder="이름으로 찾기" maxlength="80" aria-label="이름으로 찾기">
      <div class="acts"><button class="btn primary" type="submit">찾기</button></div>
    </form>
    <div id="ma-new"></div>
    <p id="ma-sstatus" class="muted"></p>
    <div id="ma-results"></div>
    <div id="ma-editor"></div>`;

  const $ = (id) => el.querySelector("#" + id);
  let selected = null, saving = false;
  const setStatus = (id, text) => { const n = $(id); if (n) n.textContent = text || ""; };

  async function search(q) {
    selected = null; $("ma-editor").innerHTML = ""; $("ma-results").innerHTML = "";
    setStatus("ma-sstatus", "찾는 중…");
    const d = await call("memberFind", { query: q });
    if (!d.ok) { setStatus("ma-sstatus", errorText(d)); return; }
    setStatus("ma-sstatus", d.more ? "50명까지만 보여요 — 이름을 더 좁혀 주세요." : `${d.users.length}명`);
    // 찾은 계정 — 흰 카드 한 장 안의 줄(성경앱 스타일 · 2026-10-17): [사람 칸] 이름 · 소속 / 등록 · 최근 [수정]
    $("ma-results").innerHTML = d.users.length ? `<div class="ma-list">` + d.users.map((u) =>
      `<div class="ma-res" data-u='${esc(JSON.stringify(u))}'><span class="a-ic" aria-hidden="true">${lineSvg("user")}</span>
        <div><b>${esc(label(u))}</b><div class="muted"><span class="ma-dt">등록 ${day(u.created_at)}</span> · <span class="ma-dt">최근 ${day(u.last_seen_at)}</span></div></div>
        <button type="button" class="btn" data-act="edit">수정</button>
      </div>`).join("") + `</div>` : "";
    $("ma-results").querySelectorAll('[data-act="edit"]').forEach((btn) =>
      btn.addEventListener("click", () => openEdit(JSON.parse(btn.closest(".ma-res").dataset.u))));
  }

  function openEdit(u) {
    selected = u;
    const district = u.type === "교구";
    $("ma-editor").innerHTML = `
      <div class="card ma-edit">
        <div class="ma-sel"><span class="a-ic" aria-hidden="true">${lineSvg("pen")}</span><div><small class="muted">고치는 계정</small><b>${esc(label(u))}</b></div></div>
        <form id="ma-edit" autocomplete="off">
          <div class="ma-grid">
            <label class="field"><span>구분</span><select id="ma-type"><option value="교구"${district ? " selected" : ""}>교구</option><option value="교회학교"${!district ? " selected" : ""}>교회학교</option></select></label>
            <label class="field"><span>이름</span><input id="ma-name" maxlength="80" value="${esc(u.name || "")}"></label>
            <label class="field ma-d"><span>교구</span><input id="ma-gu" maxlength="80" value="${esc(u.gu || "")}"></label>
            <label class="field ma-d"><span>목장</span><input id="ma-mok" maxlength="80" value="${esc(u.mok || "")}" placeholder="숫자 또는 남성"></label>
            <label class="field ma-s"><span>부서</span><input id="ma-bu" maxlength="80" value="${esc(u.bu || "")}"></label>
            <label class="field ma-s"><span>학년</span><input id="ma-grade" maxlength="80" value="${esc(u.grade || "")}"></label>
            <label class="field ma-wide"><span>변경 사유</span><input id="ma-reason" maxlength="300" placeholder="바꾸는 까닭"></label>
          </div>
          <button class="btn primary wide ma-save" type="submit">저장</button>
        </form>
        <p id="ma-estatus" class="muted"></p>
        <div id="ma-history" class="ma-hist"></div>
      </div>`;
    const toggle = () => {
      const d = $("ma-type").value === "교구";
      el.querySelectorAll(".ma-d").forEach((n) => { n.hidden = !d; });
      el.querySelectorAll(".ma-s").forEach((n) => { n.hidden = d; });
    };
    $("ma-type").addEventListener("change", toggle); toggle();
    $("ma-edit").addEventListener("submit", onSave);
    loadHistory(u.id);
  }

  function formProfile() {
    const type = $("ma-type").value;
    const pr = { type, name: norm($("ma-name").value) };
    if (type === "교구") { pr.gu = norm($("ma-gu").value); pr.mok = norm($("ma-mok").value); pr.bu = null; pr.grade = null; }
    else { pr.bu = norm($("ma-bu").value); pr.grade = norm($("ma-grade").value); pr.gu = null; pr.mok = null; }
    return pr;
  }

  async function onSave(e) {
    e.preventDefault(); if (!selected || saving) return;
    const profile = formProfile(), reason = norm($("ma-reason").value);
    if (!profile.name || !reason ||
        (profile.type === "교구" ? (!profile.gu || !/^(\d+|남성)$/.test(profile.mok)) : (!profile.bu || !profile.grade))) {
      setStatus("ma-estatus", "이름·소속과 변경 사유를 확인해 주세요 (목장은 숫자 또는 남성)."); return;
    }
    const pending = { user_id: selected.id, expected_key: selected.identity_key, profile, reason };
    const go = await dialog({ title: "이렇게 바꿀까요?",
      text: `${label(selected)}\n→ ${label(profile)}\n사유: ${reason}`, ok: "저장", cancel: "그만두기" });
    if (!go) return;
    saving = true;
    await busy($("ma-editor"), async () => {
      const r = await call("memberUpdate", pending);
      if (r.ok) { toast("바꿨어요."); selected = r.user; loadHistory(r.user.id); setStatus("ma-estatus", "저장했어요 — 다시 찾아 확인해 주세요."); }
      else if (r.error === "identity-conflict") { await onConflict(pending); }
      else setStatus("ma-estatus", errorText(r));
    });
    saving = false;
  }

  // 소속 충돌 — super 면 합치기 패널, 아니면 안내만(합치기는 총괄만)
  async function onConflict(pending) {
    if (!isSuper) {
      setStatus("ma-estatus", "이 소속은 다른 계정이 쓰는 중이에요 — 총괄에게 계정 합치기를 요청하세요.");
      return;
    }
    const d = await call("memberMergePreview", pending);
    if (!d.ok) { setStatus("ma-estatus", errorText(d)); return; }
    const counts = (side) => Object.entries(COUNT_LABELS)
      .filter(([k]) => d[side + "_counts"][k] !== undefined)
      .map(([k, t]) => `${t} ${Number(d[side + "_counts"][k]).toLocaleString("ko-KR")}건`).join(" · ");
    const go = await dialog({ title: "두 계정을 합칠까요?", danger: true,
      text: `새 소속이 이미 다른 계정에 있어요. 같은 분이면 합칩니다(되돌릴 수 없어요).\n\n`
        + `원래: ${label(d.source)}\n  ${counts("source")}\n\n남길 쪽: ${label(d.target)}\n  ${counts("target")}`,
      ok: "같은 분 — 합치기", cancel: "그만두기" });
    if (!go) return;
    const r = await call("memberMerge", { source_id: d.source.id, target_id: d.target.id,
      source_key: d.source.identity_key, target_key: d.target.identity_key, reason: pending.reason, confirm_same_person: true });
    if (r.ok) { toast("합쳤어요."); selected = r.user; loadHistory(r.user.id); setStatus("ma-estatus", "두 기록을 합쳤어요."); }
    else setStatus("ma-estatus", errorText(r));
  }

  async function loadHistory(userId) {
    const h = $("ma-history"); if (!h) return;
    h.innerHTML = `<h3>변경 이력</h3><p class="muted">불러오는 중…</p>`;
    const r = await call("memberHistory", { user_id: userId });
    if (!r.ok) { h.innerHTML = `<h3>변경 이력</h3><p class="muted">${esc(errorText(r))}</p>`; return; }
    h.innerHTML = `<h3>변경 이력</h3>` + (r.history.length
      ? r.history.map((x) => `<div class="ma-hist-item"><small>${esc(new Date(x.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }))}</small>
          <div class="chg">${esc(label(x.before_profile))} → ${esc(label(x.after_profile))}</div><div class="muted">사유: ${esc(x.reason)}</div></div>`).join("")
      : `<p class="muted">변경 이력이 없어요.</p>`);
  }

  // 새가족에서 옮길 분(2026-12-28) — 앱 계정은 「새가족」인데 교인명부에는 교구가 있는 분.
  //   이름으로만 맞대므로 저절로 옮기지 않는다 — 한 분씩 확인 창을 거쳐 memberUpdate.
  async function loadNewcomers() {
    const box = $("ma-new"); if (!box) return;
    box.innerHTML = `<p class="muted">새가족에서 옮길 분을 찾는 중…</p>`;
    const d = await call("memberNewcomers");
    if (!box.isConnected) return;
    if (!d.ok) { box.innerHTML = `<p class="muted">새가족에서 옮길 분 — ${esc(errorText(d))}</p>`; return; }
    if (!d.source) { box.innerHTML = ""; return; }
    const open = box.querySelector("details")?.open;
    box.innerHTML = `<details class="card ma-newbox"${open ? " open" : ""}>
      <summary><b>새가족에서 옮길 분 ${d.items.length}명</b></summary>
      <p class="muted">앱 계정은 「새가족」인데 교인명부(${esc(d.source.source_date)} 기준)에는 교구가 있는 분이에요. 이름으로만 맞췄으니 같은 분인지 확인하고 옮겨 주세요.</p>
      ${d.items.map((it, i) => `<div class="ma-new" data-i="${i}">
        <div><b>${esc(it.name)}</b> <span class="muted">새가족 ${esc(it.mok)} · 앱 처음 ${day(it.created_at)} · 최근 ${day(it.last_seen_at)}</span></div>
        ${it.choices.map((c, j) => `<div class="ma-to">
          <div>→ <b>${esc(c.gu)}교구 ${c.mok ? esc(c.mok) + (c.mok === "남성" ? " 목장" : "목장") : "(목장 배정 전)"}</b>
            <span class="muted">명부 등록 ${c.registered ? day(c.registered) : "날짜 없음"}</span>
            ${c.far ? `<span class="ma-warn">다른 분일 수 있어요</span>` : ""}
            ${c.taken ? `<span class="ma-warn">이 소속의 계정이 이미 있어요${isSuper ? "" : " — 총괄에게 합치기를 요청하세요"}</span>` : ""}</div>
          ${c.mok && (!c.taken || isSuper) ? `<button type="button" class="btn" data-j="${j}">${c.taken ? "합치기" : "옮기기"}</button>` : ""}
        </div>`).join("")}
      </div>`).join("") || `<p class="muted">지금은 옮길 분이 없어요.</p>`}
    </details>`;
    box.querySelectorAll("button[data-j]").forEach((btn) => btn.addEventListener("click", () => {
      const it = d.items[Number(btn.closest(".ma-new").dataset.i)];
      move(it, it.choices[Number(btn.dataset.j)]);
    }));
  }

  async function move(it, c) {
    if (saving) return;
    const before = { type: "교구", gu: "새가족", mok: it.mok, name: it.name };
    const profile = { type: "교구", gu: c.gu, mok: c.mok, bu: null, grade: null, name: it.name };
    const pending = { user_id: it.user_id, expected_key: it.identity_key, profile, reason: "새가족 → 교구 배정(교인명부)" };
    const warn = (it.choices.length > 1 ? "\n\n⚠️ 명부에 같은 이름이 여러 곳에 있어요." : "")
      + (c.far ? "\n\n⚠️ 명부 등록일과 앱을 처음 쓴 날이 많이 달라요. 다른 분일 수 있어요." : "");
    selected = null; $("ma-editor").innerHTML = `<p id="ma-estatus" class="muted"></p><div id="ma-history" class="ma-hist"></div>`;
    saving = true;
    if (c.taken) await busy($("ma-new"), () => onConflict(pending));   // 합치기 확인 창이 두 기록 수를 보여 준다
    else if (await dialog({ title: "같은 분이 맞나요?", text: `${label(before)}\n→ ${label(profile)}${warn}`, ok: "옮기기", cancel: "그만두기" })) {
      await busy($("ma-new"), async () => {
        const r = await call("memberUpdate", pending);
        if (r.ok) toast("옮겼어요.");
        else if (r.error === "identity-conflict") await onConflict(pending);
        else setStatus("ma-estatus", errorText(r));
      });
    }
    saving = false;
    loadNewcomers();
  }

  loadNewcomers();

  $("ma-search").addEventListener("submit", (e) => {
    e.preventDefault(); const q = norm($("ma-q").value); if (q) search(q);
  });
}
