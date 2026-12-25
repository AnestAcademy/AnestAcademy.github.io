import { T, t, getLang } from "../languages.js";
import { pct, statsOf, viewStats } from "../statistics.js";
import { $, $$, esc, ICON, pad2 } from "./utils.js";
import {
  ALL, BY_ID, TOPICS, CASE_TOPICS, CATEGORY_FILTERS, TYPES, TYPE_INFO,
  S, store, defaultExam, rec, ansOf, typeOf, matchesCategory, ownsExam
} from "./state.js";
import {
  answeredCount, totalParts, isComplete, isCorrect, answerFeedback,
  bodyHTML, revealHTML, typeTag, scenarioBlocksHTML, scenarioHTML,
  isSplitCase, promptHTML
} from "./question.js";
import { editStudy } from "./storage.js";
import {
  categorySelectHTML, discardButton, viewExam, viewHistoryAttempt,
  renderExamClock, syncExamTimer
} from "./mock-exam.js";

/* ---------- mobile drawers ---------- */
let drawerLayout = null;
let drawers = null;
let drawerBackground = [];

export function initDrawers() {
  drawerLayout = window.matchMedia("screen and (max-width: 899px)");
  drawers = {
    filters: { toggle: $("#railToggle"), panel: $("#filterPanel"), close: $("#railClose") },
    progress: { toggle: $("#progressToggle"), panel: $("#progressPanel"), close: $("#progressClose") }
  };
  drawerBackground = $$(".top, .main");
  setDrawer();
  drawerLayout.addEventListener("change", () => setDrawer());
  for (const [name, { toggle, close }] of Object.entries(drawers)) {
    toggle.addEventListener("click", () => setDrawer(name));
    close.addEventListener("click", () => setDrawer());
  }
  $("#drawerBackdrop").addEventListener("click", () => setDrawer());
}

export function setDrawer(name) {
  if (!drawerLayout || !drawers) return;
  const mobile = drawerLayout.matches;
  const previous = drawers[document.body.dataset.drawer];
  const current = mobile ? drawers[name] : null;
  if (current) document.body.dataset.drawer = name;
  else delete document.body.dataset.drawer;
  drawerBackground.forEach(el => { el.inert = Boolean(current); });

  for (const drawer of Object.values(drawers)) {
    const open = drawer === current;
    const { toggle, panel } = drawer;
    toggle.setAttribute("aria-expanded", String(open));
    panel.inert = mobile && !open;
    if (open) {
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", toggle.getAttribute("aria-label"));
    } else {
      panel.removeAttribute("role");
      panel.removeAttribute("aria-modal");
      panel.removeAttribute("aria-label");
    }
  }

  if (current) current.close.focus({ preventScroll: true });
  else if (mobile) previous?.toggle.focus({ preventScroll: true });
}

/* ---------- lọc ---------- */
const canOpenCaseModal = () => S.mode === "study" && S.exam?.phase !== "run";

function caseInProgress(q) {
  return S.exam?.phase === "run" && CASE_TOPICS.has(q.topic) && S.exam.list.some(item => item.id === q.id);
}

export function matchesStudyFilters(q) {
  if (S.f.topic !== "all" && q.topic !== +S.f.topic) return false;
  if (S.f.type !== "all" && typeOf(q) !== S.f.type) return false;
  if (!matchesCategory(q, S.f.category)) return false;
  const r = S.p[q.id];
  switch (S.f.status) {
    case "todo": return !r?.done;
    case "right": return r?.ok === true;
    case "wrong": return r?.ok === false;
    case "revealed": return r?.revealed === true;
    case "flag": return !!r?.flag;
    default: return true;
  }
}

export function setStudyFilter(key, value) {
  S.studyHold = null;
  S.f[key] = value;
  if (S.cur && !matchesStudyFilters(BY_ID[S.cur])) S.cur = null;
  renderRail();
  renderMain();
  renderAside();
  const palette = $("#studyPalette");
  const firstMatch = palette?.querySelector(".is-filter-match");
  if (firstMatch && palette.clientHeight && palette.scrollHeight > palette.clientHeight) {
    const pane = palette.getBoundingClientRect();
    const button = firstMatch.getBoundingClientRect();
    if (button.top < pane.top || button.bottom > pane.bottom) {
      palette.scrollTop += button.top - pane.top;
    }
  }
  if (document.body.dataset.drawer) setDrawer();
}

/* ============================================================
   RENDER
   ============================================================ */
export function renderAll() {
  renderRail();
  renderMain();
  renderAside();
  if (S.caseModal) renderCaseModal();
  applyI18n();
}

export function updateStoreNote() {
  $("#btnRestore").classList.toggle("hide", !store.value.backup);
  $("#btnReset").disabled = S.exam?.phase === "run" && !ownsExam();
  const note = $("#storeNote");
  note.hidden = store.ok;
  note.textContent = store.ok ? "" : t("noStore");
  // Keep the warning visible even when the mobile filter panel is closed.
  if (!store.ok && note.closest(".rail")) $("#view").before(note);
}

export function applyI18n() {
  const L = getLang();
  document.documentElement.lang = L;
  $$("[data-t]").forEach(el => { const v = T[L][el.dataset.t]; if (typeof v === "string") el.textContent = v; });
  $$("[data-t-ph]").forEach(el => { const v = T[L][el.dataset.tPh]; if (typeof v === "string") el.placeholder = v; });
  updateStoreNote();
  $$("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === L));
  $$("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === S.mode));
  $$("[data-study-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.studyView === S.studyView));
  const viewSeg = $("#studyViewSeg");
  if (viewSeg) {
    viewSeg.setAttribute("aria-label", t("studyViewLabel"));
    viewSeg.classList.toggle("hide", S.mode !== "study");
  }
}

export function renderRail() {
  // một hàm dựng hàng dùng chung cho MỌI danh sách lọc — thêm bộ lọc mới thì
  // gọi lại nó, đừng đẻ ra kiểu hiển thị thứ hai.
  const listRow = (key, cur, v, lab, count, mark) =>
    `<button class="srow" data-f-key="${key}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">
  <span class="dot ${mark || ""}"></span><span class="nm">${esc(lab)}</span><span class="ct">${count}</span>
</button>`;

  // ----- trạng thái -----
  const counts = (() => {
    let todo = 0, right = 0, wrong = 0, revealed = 0, flag = 0;
    ALL.forEach(q => {
      const r = S.p[q.id];
      if (!r || !r.done) todo++;
      if (r && r.ok === true) right++;
      if (r && r.ok === false) wrong++;
      if (r?.revealed) revealed++;
      if (r && r.flag) flag++;
    });
    return { all: ALL.length, todo, right, wrong, revealed, flag };
  })();
  $("#fStatus").innerHTML = [
    ["all", t("sAll"), ""], ["todo", t("sTodo"), ""], ["right", t("sRight"), "g"],
    ["wrong", t("sWrong"), "r"], ["revealed", t("verdictNone"), ""], ["flag", t("sFlag"), "f"]
  ].map(([v, lab, mk]) => listRow("status", S.f.status, v, lab, counts[v], mk)).join("");

  // ----- dạng câu: chỉ hiện khi đề có từ hai dạng trở lên -----
  const typeBlock = $("#fTypeBlk");
  if (TYPES.length < 2) typeBlock.classList.add("hide");
  else {
    typeBlock.classList.remove("hide");
    const tc = Object.fromEntries(TYPES.map(x => [x, ALL.filter(q => typeOf(q) === x).length]));
    $("#fType").innerHTML = listRow("type", S.f.type, "all", t("kAll"), ALL.length, "")
      + TYPES.map(type => listRow("type", S.f.type, type, t(TYPE_INFO[type].label), tc[type], TYPE_INFO[type].mark)).join("");
  }
  const categoryBlock = $("#fCategoryBlk");
  categoryBlock.classList.toggle("hide", !CATEGORY_FILTERS.length);
  if (CATEGORY_FILTERS.length) {
    categoryBlock.innerHTML = categorySelectHTML(S.f.category, "data-study-category");
  }

  const row = (v, name, list) => {
    const s = statsOf(list, S.p);
    const locked = CASE_TOPICS.has(v) && !canOpenCaseModal();
    return `<button class="trow" data-f-key="topic" data-v="${v}" aria-pressed="${String(v) === String(S.f.topic)}"
  ${locked ? `disabled title="${esc(t("caseStudyOnly"))}"` : ""}>
  <span class="nm">${esc(name)}</span><span class="ct">${s.done}/${s.total}</span>
  <span class="meter"><i class="g" style="width:${pct(s.right, s.total)}%"></i><i class="r" style="width:${pct(s.done - s.right, s.total)}%"></i></span>
</button>`;
  };
  $("#fTopics").innerHTML = row("all", t("sAll"), ALL) +
    TOPICS.map(n => row(n, t("topicN", n), ALL.filter(q => q.topic === n))).join("");
  syncPalScroll();
}

export function syncPalScroll() {
  $$(".aside .pal, .rail-in > .stack").forEach(el => {
    el.classList.remove("has-scroll");
    const sb = el.offsetWidth - el.clientWidth;
    if (el.scrollHeight > el.clientHeight && sb > 0) {
      el.style.setProperty("--pal-sb", Math.min(sb, 12) + "px");
      el.classList.add("has-scroll");
    } else {
      el.style.removeProperty("--pal-sb");
    }
  });
}

export function renderAside() {
  const box = $("#asideBody");
  const prevPal = box.querySelector(".pal");
  const prevScroll = prevPal?.scrollTop || 0;
  const inExam = S.mode === "exam" && S.exam?.phase === "run";
  box.innerHTML = inExam ? asideExam() : asideStudy();
  if (inExam) renderExamClock();
  const label = inExam ? t("palette") : `${t("progress")} · ${t("palette")}`;
  const toggle = $("#progressToggle");
  toggle.title = label;
  toggle.setAttribute("aria-label", label);
  if (document.body.dataset.drawer === "progress") $("#progressPanel").setAttribute("aria-label", label);
  const nextPal = box.querySelector(".pal");
  if (prevScroll && nextPal?.id === prevPal.id) nextPal.scrollTop = prevScroll;
  syncPalScroll();
}

export function paletteHTML(id, buttons, count, studyProgress = "") {
  const study = id === "studyPalette";
  const states = [
    ["", study ? "sTodo" : "paletteIncomplete"],
    ["is-ans", study ? "paletteUngraded" : "answeredN"],
    ...(study ? [["is-ok", "sRight"], ["is-bad", "sWrong"]] : []),
    ["is-cur", "paletteCurrent"],
    ["is-flag", "flagged"],
    ...(study ? [["is-filter-match", "paletteMatch"], ["is-filter-outside", "paletteOutside"]] : [])
  ];
  const legend = states.map(([state, label]) => `<tr>
  <td><span class="pd palette-swatch ${state}" aria-hidden="true"></span></td>
  <td>${t(label)}</td>
</tr>`).join("");
  return `${studyProgress}
  <div class="blk palette-box">
<div class="palette-heading">
  <span class="lbl">${t("palette")}</span><span class="ct">${count}</span>
</div>
<div class="pal" id="${id}" role="group" aria-label="${t("palette")}">${buttons}</div>
  </div>
  <div class="blk palette-legend-box">
<table class="palette-legend">
  <caption class="lbl">${t("paletteLegend")}</caption>
  <tbody>${legend}</tbody>
</table>
  </div>`;
}

export function asideStudy() {
  const s = statsOf(ALL, S.p);
  const filtering = Object.values(S.f).some(value => value !== "all");
  const pal = ALL.map(q => {
    const r = S.p[q.id];
    const cls = ["pd"];
    if (r && r.ok === true) cls.push("is-ok");
    else if (r && r.ok === false) cls.push("is-bad");
    else if (r && (r.done || answeredCount(q, r.a) > 0)) cls.push("is-ans");
    if (r && r.flag) cls.push("is-flag");
    if (S.cur === q.id) cls.push("is-cur");
    let title = t("qN", q.n);
    if (filtering) {
      const matches = matchesStudyFilters(q);
      cls.push(matches ? "is-filter-match" : "is-filter-outside");
      title += " · " + t(matches ? "paletteMatch" : "paletteOutside");
    }
    return `<button class="${cls.join(" ")}" data-jump="${q.id}" title="${esc(title)}" aria-label="${esc(title)}">${q.n}</button>`;
  }).join("");
  const progress = `<div class="blk aside-progress" id="studyProgress">
<span class="lbl">${t("progress")}</span>
<div class="bigbar"><i style="width:${pct(s.right, s.total)}%;background:var(--ok)"></i><i style="width:${pct(s.done - s.right, s.total)}%;background:var(--bad)"></i></div>
<div class="kv"><span>${t("attempted")}</span><b>${s.done}/${s.total}</b></div>
<div class="kv"><span>${t("accuracy")}</span><b>${s.done ? pct(s.right, s.done) + "%" : "—"}</b></div>
<div class="kv"><span>${t("flagged")}</span><b>${s.flag}</b></div>
  </div>`;
  return paletteHTML("studyPalette", pal, ALL.length, progress);
}

export function asideExam() {
  const e = S.exam;
  const viewer = !ownsExam();
  const ans = e.list.filter((q, i) => isComplete(q, e.answers[i])).length;
  const pal = e.list.map((q, i) => `<button class="pd ${isComplete(q, e.answers[i]) ? "is-ans" : ""} ${e.flags[i] ? "is-flag" : ""} ${i === e.pos ? "is-cur" : ""}" data-go="${i}" ${viewer ? "disabled" : ""}>${i + 1}</button>`).join("");
  return `<div class="blk">
<span class="lbl">${t("timeLeft")}</span>
<div class="exam-time-row">
  <div class="timer" id="timerOut"></div>
  ${discardButton()}
</div>
  </div>
  <div class="blk">
<span class="lbl">${t("answeredN")}</span>
<div class="bigbar"><i style="width:${pct(ans, e.list.length)}%;background:var(--pick)"></i></div>
<div class="kv"><span>${t("answeredN")}</span><b>${ans}/${e.list.length}</b></div>
  </div>
  ${paletteHTML("examPalette", pal, e.list.length)}`;
}

/* ---------- vùng chính ---------- */
export function renderMain() {
  const v = $("#view");
  const positions = new Map(Array.from(v.querySelectorAll("[data-case-scroll]"),
    pane => [pane.dataset.caseScroll, pane.scrollTop]));
  if (S.mode === "study") v.innerHTML = viewStudy();
  else if (S.mode === "stats") v.innerHTML = S.historyIndex === null
    ? viewStats(ALL, S.p, S.history) : viewHistoryAttempt();
  else {
    v.innerHTML = viewExam();
    renderExamClock();
  }
  for (const pane of v.querySelectorAll("[data-case-scroll]")) {
    const previous = positions.get(pane.dataset.caseScroll);
    if (previous !== undefined) pane.scrollTop = previous;
  }
}

export function studyShownQuestions() {
  return S.studyHold
    ? ALL.filter(q => q.id === S.studyHold || matchesStudyFilters(q))
    : ALL.filter(matchesStudyFilters);
}

export function stepFocus(delta) {
  const shown = studyShownQuestions();
  if (!shown.length) return;
  const pos = shown.findIndex(q => q.id === S.cur);
  const next = shown[(pos < 0 ? 0 : pos) + delta];
  if (!next) return;
  S.studyHold = null;
  S.cur = next.id;
  renderMain();
  syncPalCur();
  window.scrollTo({ top: 0 });
}

export function viewStudy() {
  const list = ALL.filter(matchesStudyFilters);
  const focus = S.studyView === "focus";
  const head = focus ? "" : `<header class="head">
  <div><h2 tabindex="-1">${t("studyTitle")}</h2><p>${t("studyLead", list.length)}</p></div></header>`;
  const shown = S.studyHold ? ALL.filter(q => q.id === S.studyHold || matchesStudyFilters(q)) : list;
  if (!shown.length) return head + studyEmptyHTML();
  const flatAll = S.f.topic === "all";
  if (!focus) {
    return head + (flatAll
      ? shown.map(q => recordHTML(q, { inlineScenario: true })).join("")
      : renderCaseGroups(shown.map(q => ({ q, html: recordHTML(q) })), "study"));
  }
  let pos = shown.findIndex(q => q.id === S.cur);
  if (pos < 0) { pos = 0; S.cur = shown[0].id; }
  const q = shown[pos];
  const recHtml = recordHTML(q, { focusShown: shown, focusPos: pos, inlineScenario: flatAll });
  return (!flatAll && isSplitCase(q)) ? caseStudyHTML(q, recHtml, "study") : recHtml;
}

export function studyEmptyHTML() {
  return `<div class="empty" tabindex="-1"><b>${t("emptyT")}</b>${t("emptyD")}</div>`;
}

export function releaseStudyHold() {
  const id = S.studyHold;
  S.studyHold = null;
  if (!id || matchesStudyFilters(BY_ID[id])) return;
  const record = document.getElementById("rec-" + id);
  const group = record?.closest(".case-study");
  record?.remove();
  if (group && !group.querySelector(".rec")) group.remove();
  if (!$("#view .rec")) $("#view").insertAdjacentHTML("beforeend", studyEmptyHTML());
}

export function selectStudyRecord(node) {
  const id = node.dataset.id;
  if (id === S.cur) return;
  releaseStudyHold();
  document.getElementById("rec-" + S.cur)?.classList.remove("cur");
  S.cur = id;
  node.classList.add("cur");
  syncPalCur();
}

export function caseStudyHTML(q, questions, mode) {
  const referenceKey = mode + "-" + (mode === "exam" ? q.scenarioId || q.id : q.id);
  const title = t("topicN", q.topic);
  const openBtn = mode === "study" && canOpenCaseModal()
    ? `<div class="case-bar"><span class="case-bar-title">${esc(title)}</span><button type="button" class="btn sm" data-case-open="${q.topic}" data-case-q="${q.id}">${t("caseOpen")}</button></div>`
    : "";
  return `<section class="case-study">
  ${openBtn}
  <div class="case-pane case-reference" data-case-scroll="${esc(referenceKey)}-reference" role="region" aria-label="${esc(title)}" tabindex="0">
    ${scenarioHTML(q, referenceKey, title)}
  </div>
  <div class="case-pane case-questions" data-case-scroll="${mode}-${esc(q.id)}-questions" role="region" aria-label="${t("caseQuestions")}" tabindex="0">
    ${questions}
  </div>
</section>`;
}

export function openCaseModal(topic, qId = null) {
  if (!canOpenCaseModal() || !CASE_TOPICS.has(topic)) return;
  const list = ALL.filter(q => q.topic === topic);
  if (!list.length) return;
  const initial = (qId && list.find(q => q.id === qId)) || list.find(q => !S.p[q.id]?.done) || list[0];
  S.caseModal = { topic, qId: initial.id, prevScenarioId: null, trigger: document.activeElement };
  document.body.classList.add("has-case-modal");
  if (document.body.dataset.drawer) setDrawer();
  renderCaseModal();
  $("#caseModal [data-case-close]")?.focus({ preventScroll: true });
}

export function closeCaseModal() {
  if (!S.caseModal) return;
  const { topic, trigger } = S.caseModal;
  S.caseModal = null;
  document.body.classList.remove("has-case-modal");
  const dlg = $("#caseModal");
  if (dlg) {
    if (dlg.open) dlg.close();
    dlg.remove();
  }
  if (trigger && trigger.isConnected && !trigger.closest?.("[inert]") && typeof trigger.focus === "function") {
    trigger.focus({ preventScroll: true });
  } else {
    $(`#fTopics [data-f-key="topic"][data-v="${topic}"]`)?.focus({ preventScroll: true });
  }
}

export function renderCaseModal(focusSel) {
  if (!S.caseModal) return;
  if (!canOpenCaseModal()) { closeCaseModal(); return; }
  const list = ALL.filter(q => q.topic === S.caseModal.topic);
  if (!list.length) { closeCaseModal(); return; }
  const pos = Math.max(0, list.findIndex(q => q.id === S.caseModal.qId));
  const q = list[pos];
  S.caseModal.qId = q.id;
  const s = statsOf(list, S.p);
  const title = t("topicN", S.caseModal.topic);
  const scenarioKey = q.scenarioId || q.id;

  let ov = $("#caseModal");
  const prevRefScroll = ov && S.caseModal.prevScenarioId === scenarioKey
    ? ($("#caseModal .case-modal-ref-scroll")?.scrollTop || 0) : 0;
  const prevQScroll = ov && focusSel ? ($("#caseModal .case-modal-q")?.scrollTop || 0) : 0;
  S.caseModal.prevScenarioId = scenarioKey;

  if (!ov) {
    ov = document.createElement("dialog");
    ov.id = "caseModal";
    ov.className = "case-modal-dialog";
    ov.setAttribute("aria-labelledby", "caseModalTitle");
    ov.addEventListener("pointerdown", ev => { ov._pressInside = ev.target !== ov; });
    ov.addEventListener("close", () => { if (S.caseModal) closeCaseModal(); });
    document.body.appendChild(ov);
  }

  const pills = list.map((item, idx) => {
    const r = S.p[item.id];
    const cls = ["pd"];
    if (r && r.ok === true) cls.push("is-ok");
    else if (r && r.ok === false) cls.push("is-bad");
    else if (r && (r.done || answeredCount(item, r.a) > 0)) cls.push("is-ans");
    if (r && r.flag) cls.push("is-flag");
    if (item.id === q.id) cls.push("is-cur");
    return `<button type="button" class="${cls.join(" ")}" data-case-go="${item.id}" title="${esc(t("qN", item.n))}" aria-label="${esc(t("qN", item.n))}">${idx + 1}</button>`;
  }).join("");

  const statTxt = t("caseProgress", s.done, s.total) + (s.done ? ` · ${pct(s.right, s.done)}%` : "");
  ov.innerHTML = `<div class="case-modal">
  <header class="case-modal-head">
    <div class="case-modal-meta">
      <h2 class="case-modal-title" id="caseModalTitle">${esc(title)}</h2>
    </div>
    <span class="case-modal-stat">${esc(statTxt)}</span>
    <div class="case-modal-nav" role="group" aria-label="${esc(t("palette"))}">${pills}</div>
    <button type="button" class="icb" data-case-close title="${esc(t("close"))}" aria-label="${esc(t("close"))}">×</button>
  </header>
  <div class="case-modal-body">
    <section class="case-modal-ref" role="region" aria-label="${esc(t("caseExhibit"))}">
      <div class="case-modal-ref-scroll" tabindex="0">
        <div class="case-modal-ref-head">${esc(t("caseExhibit"))}</div>
        ${scenarioBlocksHTML(q)}
      </div>
    </section>
    <section class="case-modal-q" role="region" aria-label="${esc(t("caseQuestions"))}" tabindex="0">
      ${recordHTML(q, { inModal: true, nav: { pos, total: list.length, attr: "data-case-step" } })}
    </section>
  </div>
</div>`;

  if (!ov.open) ov.showModal();
  const refPane = ov.querySelector(".case-modal-ref-scroll");
  if (refPane && prevRefScroll) refPane.scrollTop = prevRefScroll;
  const qPane = ov.querySelector(".case-modal-q");
  if (qPane && prevQScroll) qPane.scrollTop = prevQScroll;
  if (focusSel) ov.querySelector(focusSel)?.focus({ preventScroll: true });
}

export function renderCaseGroups(items, mode) {
  const groups = [];
  for (const { q, html } of items) {
    const key = isSplitCase(q) ? q.topic + ":" + (q.scenarioId || q.id) : null;
    const previous = groups.at(-1);
    if (key && previous?.key === key) previous.cards.push(html);
    else groups.push({ q, key, cards: [html] });
  }
  return groups.map(({ q, key, cards }) =>
    key ? caseStudyHTML(q, cards.join(""), mode) : cards[0]).join("");
}

export function recordHTML(q, opts = {}) {
  const inModal = !!opts.inModal;
  const locked = caseInProgress(q);
  const r = rec(q.id), a = ansOf(q);
  const showSolution = r.revealed === true && q.type === "dropdown";
  const shownAnswers = showSolution ? q.blanks.map(blank => blank.a) : a;
  const { tone, label } = answerFeedback(q, a, r.ok);
  const tags = [`<span class="tag">${esc(t("topicN", q.topic))}</span>`, typeTag(q)];
  tags.push(`<button class="flagbtn" data-act="flag" aria-pressed="${!!r.flag}"
  title="${esc(r.flag ? t("unflag") : t("flag"))}" aria-label="${esc(r.flag ? t("unflag") : t("flag"))}">${ICON.flag}</button>`);

  const n = answeredCount(q, a), total = totalParts(q);
  const verdict = `<span class="${tone ? "verdict " + tone : "note"}">${label}</span>`;
  const statusNote = n > 0 ? `<span class="note">${n >= total ? t("answered") : t("partial", n, total)}</span>` : "";
  const bar = r.done
    ? `<button class="btn" data-act="again">${t("again")}</button>${verdict}`
    : `<button class="btn solid" data-act="check" ${isComplete(q, a) ? "" : "disabled"}>${t("check")}</button>
   <button class="btn" data-act="reveal">${t("reveal")}</button>${statusNote}`;

  let nav = opts.nav || null;
  if (!nav && !inModal && S.mode === "study" && S.studyView === "focus") {
    const shown = opts.focusShown || studyShownQuestions();
    const pos = opts.focusPos ?? shown.findIndex(item => item.id === q.id);
    if (pos >= 0) nav = { pos, total: shown.length, attr: "data-focus-step" };
  }
  const focusNav = nav ? `<div class="focus-nav">
  <span class="note">${t("qPos", nav.pos + 1, nav.total)}</span>
  <button type="button" class="btn" ${nav.attr}="-1" ${nav.pos ? "" : "disabled"}>← ${t("prev")}</button>
  <button type="button" class="btn" ${nav.attr}="1" ${nav.pos < nav.total - 1 ? "" : "disabled"}>${t("next")} →</button>
</div>` : "";

  const domId = inModal ? `case-rec-${q.id}` : `rec-${q.id}`;
  return `<article class="rec ${!inModal && S.cur === q.id ? "cur" : ""}" id="${esc(domId)}" data-id="${esc(q.id)}" data-done="${r.done ? 1 : 0}">
<div class="rechead"><span class="idx">${pad2(q.idx)}</span><div class="tags">${tags.join("")}</div></div>
${promptHTML(q, { inlineScenario: !!opts.inlineScenario && !inModal })}
${locked ? "" : `<div class="qbody">${bodyHTML(q, shownAnswers, r.done, "ans")}</div>`}
<div class="bar">${locked ? `<span class="note">${t("caseInExam")}</span>` : bar}${focusNav}</div>
${!locked && r.done ? revealHTML(q, "", { showStamp: !showSolution, lazyDetails: true }) : ""}
  </article>`;
}

export function syncPalItem(id) {
  const b = $(`#studyPalette [data-jump="${id}"]`);
  const q = BY_ID[id];
  if (!b || !q) return;
  const r = S.p[id];
  b.classList.toggle("is-ok", !!(r && r.ok === true));
  b.classList.toggle("is-bad", !!(r && r.ok === false));
  b.classList.toggle("is-ans", !!(r && r.ok !== true && r.ok !== false && (r.done || answeredCount(q, r.a) > 0)));
  b.classList.toggle("is-flag", !!(r && r.flag));
  b.classList.toggle("is-cur", S.cur === id);
}

export function syncPalCur() {
  $$("#studyPalette .pd").forEach(b => b.classList.toggle("is-cur", b.dataset.jump === S.cur));
}

export function refreshRecord(id, focusSel) {
  const q = BY_ID[id];
  if (!q) return;
  const inCaseModal = S.caseModal?.qId === id;
  if (inCaseModal) renderCaseModal(focusSel);
  let node = document.getElementById("rec-" + id);
  if (!node) { syncPalItem(id); return; }
  if (!inCaseModal && id !== S.studyHold && !matchesStudyFilters(q)) {
    const hadFocus = node.contains(document.activeElement);
    let adjacent;
    if (S.studyView === "focus") {
      const nextList = studyShownQuestions();
      const oldIdx = ALL.findIndex(item => item.id === id);
      const nextItem = nextList.find(item => ALL.indexOf(item) > oldIdx) || nextList[nextList.length - 1];
      adjacent = nextItem?.id;
    } else {
      const records = $$("#view .rec[data-id]");
      const i = records.indexOf(node);
      adjacent = (records[i + 1] || records[i - 1])?.dataset.id;
    }
    if (S.cur === id) S.cur = adjacent || null;
    renderMain();
    if (S.studyView === "focus") syncPalCur();
    if (hadFocus) (document.getElementById("rec-" + adjacent)?.querySelector(".flagbtn") || $("#view h2") || $("#view .empty"))?.focus();
    return;
  }
  const inlineScenario = !node.closest(".case-study");
  node.outerHTML = recordHTML(q, { inlineScenario });
  node = document.getElementById("rec-" + id);
  if (!inCaseModal && node && focusSel) { const n = node.querySelector(focusSel); if (n) n.focus(); }
  syncPalItem(id);
}

export function checkRecord(id, revealOnly) {
  return editStudy(id, () => gradeRecord(id, revealOnly));
}

function gradeRecord(id, revealOnly) {
  const q = BY_ID[id];
  if (S.mode !== "study" || caseInProgress(q)) return false;
  const r = rec(id), a = ansOf(q);
  if (r.done || (!revealOnly && !isComplete(q, a))) return false;
  r.done = 1;
  if (revealOnly) {
    r.revealed = true;
    r.ok = null;
  } else {
    r.ok = isCorrect(q, a);
    r.n = (r.n || 0) + 1;
  }
  if (!matchesStudyFilters(q)) S.studyHold = id;
  refreshRecord(id, '[data-act="again"]');
  renderRail();
  renderAside();
}

export function setMode(m) {
  if (m !== S.mode) {
    S.studyHold = null;
    if (S.historyIndex !== null) S.reviewWrongOnly = false;
    S.historyIndex = null;
  }
  S.mode = m;
  if (m === "exam" && !S.exam) S.exam = defaultExam();
  if (m === "exam") syncExamTimer();
  renderAll();
  window.scrollTo({ top: 0 });
}
