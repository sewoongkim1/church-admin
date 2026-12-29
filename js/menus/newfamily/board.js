// 👣 새가족 현황 — 한 분마다 지금 몇째 걸음인지 · 섬김이 배정 · 교구 배정(새가족 · 2026-10-07 · 설계 v2 §3·§6)
//   서버: nfList(하는 일에 따라 칸이 다르다) · nfAssign(운영팀·정착팀 총무) · nfPersonSet(운영팀 — 수료 대상·교육중단) · nfParishSet(목사님·운영팀).
//   섬김이에게는 자기에게 배정된 분만 온다(이름·전화·인도자·체크). 규칙·말은 nf-logic.js(시험).
//   교육 상태는 성경암송 앱 「새가족 → 교육현황」의 체크를 보여 주기만 한다(친구 2026-12-29). 상태: 교육전 · 교육중 · 통합교육 · 수료완료 · 교육중단. 교구 배정 · 환영식은 수료완료 뒤의 처리.
// ⚠️ 서버 글자는 모두 esc. 전화는 눌러서 걸리게(숫자만 tel: 로).
import { esc, toast, busy, dialog, errorText } from "../../core/ui.js";
import { openForm } from "../../core/modal.js";
import { pickOne } from "../../core/picker.js";
import { checkLine, groupByStage, guideLine, helperOptions, nfWord, personLine, stageText } from "./nf-logic.js";
import { pickParish } from "./parish.js";

const TITLE = `<h2 class="page-title">👣 새가족 현황</h2>`;
const failText = (r) => nfWord(r?.error) || errorText(r);
const tel = (p) => (p ? `<a class="nf-tel" href="tel:${esc(p.replace(/\D/g, ""))}">${esc(p)}</a>` : "");
// 섬김이를 정하거나 바꿀 수 있는 단계 — 수료완료 전까지 · 교구는 수료완료한 분부터 수료번호를 드리기 전까지
const ASSIGNABLE = new Set(["before", "learning", "class"]);

function personHtml(p, d) {
  const sub = [personLine(p), guideLine(p)].filter(Boolean).join(" · ");
  const checks = checkLine(p);
  const acts = [];
  if (d.canPastor && p.stage === "complete" && !p.certNo) acts.push(`<button type="button" class="btn${p.parish ? "" : " primary"}" data-act="parish">${p.parish ? "교구 바꾸기" : "🏠 교구 정하기"}</button>`);
  if (d.canAssign && ASSIGNABLE.has(p.stage)) acts.push(`<button type="button" class="btn" data-act="assign">${p.helperId ? "섬김이 바꾸기" : "섬김이 정하기"}</button>`);
  if (d.chief && !p.certNo && p.stage !== "info" && p.stage !== "stopped") acts.push(p.stage === "complete"
    ? `<button type="button" class="btn" data-act="complete">수료완료 취소</button>`
    : `<button type="button" class="btn primary" data-act="complete">✅ 수료완료</button>`);
  if (d.chief && !p.certNo) acts.push(`<button type="button" class="btn" data-act="more">더 보기</button>`);
  return `<div class="card nf-row" data-id="${esc(p.id)}">
    <div class="nf-row-h"><b>${esc(p.name)}</b> <span class="badge${p.stage === "info" || p.stage === "stopped" ? "" : " ok"}">${esc(stageText(p))}</span></div>
    ${sub ? `<p class="nf-sub">${esc(sub)}</p>` : ""}
    ${checks ? `<p class="nf-sub">${esc(checks)}</p>` : ""}
    ${p.phone ? `<p class="nf-sub">${tel(p.phone)}</p>` : ""}
    ${p.helperName ? `<p class="nf-sub">섬김이 <b>${esc(p.helperName)}</b></p>` : ""}
    ${p.parish ? `<p class="nf-sub">편성 교구 <b>${esc(p.parish)}</b></p>` : ""}
    ${p.certNo ? `<p class="nf-sub">환영식 마침 · 수료번호 <b>${esc(p.certNo)}</b></p>` : ""}
    ${p.stage === "stopped" && p.stopReason ? `<p class="nf-sub">중단 까닭: ${esc(p.stopReason)}</p>` : ""}
    ${acts.length ? `<div class="acts">${acts.join("")}</div>` : ""}
  </div>`;
}

export async function render(el, { call }) {
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  let data = null, q = "";
  const shut = new Set(["info"]);   // 접어 두는 묶음(정보만)

  const load = async () => {
    const r = await call("nfList", {});
    if (!r.ok) { el.innerHTML = TITLE + `<p class="empty">${esc(failText(r))}</p>`; return false; }
    data = r;
    return true;
  };
  const listHtml = () => {
    const groups = groupByStage(data.people, q);
    if (!groups.length) return `<p class="empty">${q ? "그 이름의 분이 없어요" : data.scope === "mine" ? "아직 배정된 새가족이 없어요" : "아직 새가족이 없어요 — 「🌱 새가족 카드」에서 넣어 주세요"}</p>`;
    return groups.map((g) => `<details class="nf-group" data-stage="${esc(g.stage)}" ${shut.has(g.stage) && !q ? "" : "open"}>
      <summary><b>${esc(g.label)}</b> <span class="nf-count">${g.people.length}</span> <small class="muted">${esc(g.hint)}</small></summary>
      ${g.people.map((p) => personHtml(p, data)).join("")}</details>`).join("");
  };
  const draw = () => {
    if (data.scope === "none") {
      el.innerHTML = TITLE + `<p class="empty">아직 하는 일이 정해지지 않았어요.<br>새가족 운영팀이 「함께 쓰는 분」에서 정해 드리면 여기에 보여요.</p>`;
      return;
    }
    el.innerHTML = TITLE +
      (data.scope === "mine" ? `<p class="be-note">내게 배정된 새가족이에요. 교육 상태는 성경암송 앱 「새가족 → 교육현황」에서 골라 주세요. 수료완료는 운영팀이 여기에서 해요.</p>` : "") +
      (data.people.length > 8 ? `<label class="field"><span>이름으로 찾기</span><input data-q value="${esc(q)}" autocomplete="off" placeholder="이름"></label>` : "") +
      `<div data-list>${listHtml()}</div>`;
  };
  const reload = async () => { if (await load()) draw(); };

  if (!(await load())) return;
  draw();

  el.addEventListener("input", (e) => {
    if (!e.target.matches("[data-q]")) return;
    q = e.target.value;
    el.querySelector("[data-list]").innerHTML = listHtml();
  });
  el.addEventListener("toggle", (e) => {
    const d = e.target.closest?.("[data-stage]");
    if (d && !q) { if (d.open) shut.delete(d.dataset.stage); else shut.add(d.dataset.stage); }
  }, true);

  const open = new Set();
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const id = b.closest("[data-id]")?.dataset.id || "";
    const p = data.people.find((x) => x.id === id);
    if (!p || open.has(id)) return;
    open.add(id);
    let done = false;
    try {
      if (b.dataset.act === "parish") {
        done = await pickParish({ call, anchor: b, personId: id, name: p.name, current: p.parish });
      } else if (b.dataset.act === "complete") {
        const on = p.stage !== "complete";
        if (!(await dialog({ title: on ? `${p.name} 님 — 수료완료` : `${p.name} 님의 수료완료를 취소할까요?`,
          text: on ? "교육을 마친 것으로 두고, 교구를 정할 수 있게 해요." : "수료완료한 날이 지워지고 그 앞 단계로 돌아가요.", ok: on ? "수료완료" : "취소하기", danger: !on }))) return;
        const r = await call("nfPersonSet", { person_id: id, base: p.updatedAt, completed: on });
        done = true;
        toast(r.ok ? (on ? "수료완료로 두었어요" : "수료완료를 취소했어요") : failText(r));
      } else if (b.dataset.act === "assign") {
        const opts = helperOptions(data.helpers, { withClear: !!p.helperId });
        if (!opts.length) { await dialog({ text: "배정할 섬김이가 없어요 — 새가족 운영팀이 「함께 쓰는 분」에서 섬김이를 먼저 넣어 주세요", cancel: null }); return; }
        const pick = await pickOne({ anchor: b, title: `${p.name} 님의 섬김이`, options: opts, value: p.helperId || "", wrap: true });
        if (pick === null || pick === (p.helperId || "")) return;
        const r = await call("nfAssign", { person_id: id, helper_id: pick });
        done = true;
        toast(r.ok ? (pick ? "섬김이를 정했어요" : "배정을 풀었어요") : failText(r));
      } else if (b.dataset.act === "more") {
        const opts = [];
        if (p.stoppedAt) opts.push({ value: "resume", label: "교육중단 풀기", hint: "다시 오셨어요" });
        else if (p.target && p.stage !== "stopped") opts.push({ value: "stop", label: "교육중단으로 두기", hint: "이사 · 연락 안 됨 · 다른 교회 등" });
        opts.push(p.target ? { value: "untarget", label: "수료 대상 아님으로", hint: "정보만 남겨요" } : { value: "target", label: "수료 대상으로", hint: "교육을 받고 등록식에 서실 분" });
        opts.push({ value: "delete", label: "이분의 기록 지우기", hint: "본인이 지워 달라고 하셨을 때" });
        const pick = await pickOne({ anchor: b, title: p.name + " 님", options: opts, value: "", wrap: true });
        if (!pick) return;
        const send = async (body) => call("nfPersonSet", { person_id: id, base: p.updatedAt, ...body });
        let r = null;
        if (pick === "delete") {
          if (!(await dialog({ title: `${p.name} 님의 기록을 지울까요?`, text: "카드에 적은 것과 교육 체크가 모두 지워지고 되돌릴 수 없어요. 카드에 이분만 계시면 카드와 사진도 함께 지워져요.", ok: "지우기", danger: true }))) return;
          r = await call("nfPersonDelete", { person_id: id, base: p.updatedAt });
          done = true;
          toast(r.ok ? "지웠어요" : failText(r));
          return;
        }
        if (pick === "resume") r = await send({ stopped: false });
        else if (pick === "target") r = await send({ target: true });
        else if (pick === "untarget") {
          r = await send({ target: false });
          if (!r.ok && r.error === "has-checks") {
            if (!(await dialog({ title: "교육 체크가 있는 분이에요", text: "수료 대상이 아닌 분으로 바꾸면 현황에서 「정보만」으로 내려가요. 앱에서 한 체크는 지워지지 않아요.", ok: "바꾸기", danger: true }))) return;
            r = await send({ target: false, force: true });
          }
        } else if (pick === "stop") {
          const got = await openForm({
            title: `${p.name} 님 — 교육중단`, okLabel: "교육중단으로 두기",
            html: `<label class="field"><span>까닭 <small>(운영팀·목사님만 봐요)</small></span><input data-f="reason" maxlength="120" placeholder="예: 이사 · 연락이 닿지 않음"></label>`,
            onSubmit: async (root) => {
              const x = await send({ stopped: true, reason: root.querySelector('[data-f="reason"]').value.trim() });
              return x.ok ? { ok: true } : x.error === "changed" ? { ok: true, value: "stale" } : { ok: false, message: failText(x) };
            },
          });
          if (!got) return;
          done = true;
          toast(got === "stale" ? nfWord("changed") : "교육중단으로 두었어요");
          return;
        }
        done = true;
        toast(r.ok ? "바꿨어요" : failText(r));
      }
    } finally {
      open.delete(id);
      if (done) await busy(el, reload);
    }
  });
}
