import { initLanguages, setLang, t, getExamTip } from "../languages.js";
import { initStatistics } from "../statistics.js";
import { $, $$, ICON, dialog, helpDialog, examTipDialog, zoom } from "./utils.js";
import {
  DATA, ALL, BY_ID, TOPICS, CASE_TOPICS, SOURCES, THEME_KEY,
  S, store, defaultExam, defaultStudyFilters, rec, ansOf, ownsExam,
  initState, mountShell, scenarioClosed
} from "./state.js";
import { blankAnswer, answeredCount, totalParts, isComplete, applyAnswer, answerDetailsBodyHTML } from "./question.js";
import {
  editStudy, editExam, savePreferences, load, exportData, resetProgress, syncProgress, takeOverExam, discardExam
} from "./storage.js";
import { importData, restoreBackup } from "./progress-dialog.js";
import { useDragButton, bindDragEvents } from "./drag-drop.js";
import {
  initDrawers, setDrawer, matchesStudyFilters, setStudyFilter,
  renderAll, renderRail, renderAside, renderMain, applyI18n,
  syncPalScroll, syncPalCur, stepFocus, selectStudyRecord,
  openCaseModal, closeCaseModal, renderCaseModal,
  refreshRecord, checkRecord, setMode
} from "./study.js";
import {
  examTopics, examSources, examPool,
  startExam, submitIfExpired, syncExamTimer, gradeExam
} from "./mock-exam.js";

function stepRecord(d) {
  const list = $$(".rec");
  const i = list.findIndex(n => n.dataset.id === S.cur);
  const next = list[Math.max(0, Math.min(list.length - 1, i + d))];
  if (next) {
    const b = next.querySelector('.opt, .ynb input:not(:disabled), select:not(:disabled), .gh-bank-option:not(:disabled), .gh-drop:not(:disabled), [data-act="again"], .flagbtn');
    if (b) b.focus();
    next.scrollIntoView({ block: "nearest" });
  }
}

function selectAnswer(q, a, el) {
  if (q.type === "mcq" && q.answer.length === 1 && a[0] === el.dataset.k) el.dataset.was = "1";
  applyAnswer(q, a, el);
}

function answerStudy(id, el) {
  editStudy(id, () => {
    if (rec(id).done) return false;
    const q = BY_ID[id];
    selectAnswer(q, ansOf(q), el);
    const key = q.type === "mcq" ? `[data-k="${el.dataset.k}"]` : `[data-i="${el.dataset.i}"]`;
    const radio = el.dataset.v ? `[data-v="${el.dataset.v}"]` : "";
    refreshRecord(id, `[data-act="ans"]${key}${radio}`);
  });
}

function updatePaper(action) {
  if (!ownsExam()) return;
  const pos = S.exam.pos;
  editExam(() => {
    const e = S.exam;
    if (e.phase !== "run" || e.pos !== pos) return false;
    action(e);
    renderMain();
    renderAside();
  });
}

function answerExam(el) {
  updatePaper(e => {
    const q = e.list[e.pos];
    selectAnswer(q, e.answers[e.pos] ||= blankAnswer(q), el);
    if (el.type === "radio") {
      queueMicrotask(() => $("#view").querySelector(`[data-act="eans"][data-i="${el.dataset.i}"][data-v="${el.dataset.v}"]`)?.focus({ preventScroll: true }));
    }
  });
}

function goToQuestion(pos) {
  updatePaper(e => {
    e.pos = Math.max(0, Math.min(e.list.length - 1, pos));
    window.scrollTo({ top: 0 });
  });
}

function nextExamQuestion() {
  const e = S.exam;
  if (!ownsExam() || e?.phase !== "run" || e.pos >= e.list.length - 1) return;
  const pos = e.pos;
  const q = e.list[pos];
  const picked = answeredCount(q, e.answers[pos]);
  const need = totalParts(q);
  const warnMulti = q.type === "mcq" && q.multi && picked < need;
  const warnPartial = !warnMulti && need > 1 && picked > 0 && picked < need;
  if (warnMulti || warnPartial) {
    const body = warnMulti ? t("incompleteMultiD", picked, need) : t("incompletePartD", picked, need);
    const prompt = dialog(t("incompleteMultiT"), body, t("continueNext"), () => {
      if (S.exam === e && e.phase === "run" && e.pos === pos && ownsExam() && !submitIfExpired()) {
        goToQuestion(pos + 1);
      }
    });
    prompt.dataset.examAction = "next";
    const stayBtn = prompt.querySelector("[data-no]");
    stayBtn.textContent = t("stayHere");
    stayBtn.focus();
    return;
  }
  goToQuestion(pos + 1);
}

function toggleExamFlag() {
  updatePaper(e => { e.flags[e.pos] = !e.flags[e.pos]; });
}

function bindEvents() {
  let keyboardModality = false;
  let lastLetterRecord = null;

  // Native details toggles do not bubble.
  document.addEventListener("toggle", ev => {
    const details = ev.target;
    if (!details.open || !details.isConnected || !details.matches("details[data-lazy-answer]")) return;
    const q = BY_ID[details.closest(".rec")?.dataset.id];
    if (!q) return;
    details.insertAdjacentHTML("beforeend", answerDetailsBodyHTML(q));
    details.removeAttribute("data-lazy-answer");
  }, true);

  document.addEventListener("keydown", ev => {
    if (!ev.metaKey && !ev.ctrlKey && !ev.altKey) keyboardModality = true;
  }, true);
  document.addEventListener("pointerdown", () => {
    keyboardModality = false;
    lastLetterRecord = null;
  }, true);

  document.addEventListener("click", ev => {
    if (ev.target.id === "caseModal") {
      const ignore = ev.target._pressInside;
      ev.target._pressInside = false;
      if (!ignore) closeCaseModal();
      return;
    }
    const studyRecord = S.mode === "study" && !ev.target.closest("#caseModal") && ev.target.closest(".rec[data-id]");
    if (studyRecord) selectStudyRecord(studyRecord);
    if (useDragButton(ev)) return;
    if (ev.target.matches("[data-zoom]")) { zoom(ev.target.src); return; }

    const caseBtn = ev.target.closest("[data-case-open],[data-case-close],[data-case-go],[data-case-step]");
    if (caseBtn) {
      if (caseBtn.dataset.caseOpen !== undefined) {
        openCaseModal(+caseBtn.dataset.caseOpen, caseBtn.dataset.caseQ || null);
      } else if (caseBtn.dataset.caseClose !== undefined) {
        closeCaseModal();
      } else if (caseBtn.dataset.caseGo !== undefined && S.caseModal) {
        S.caseModal.qId = caseBtn.dataset.caseGo;
        renderCaseModal();
      } else if (caseBtn.dataset.caseStep !== undefined && S.caseModal) {
        const list = ALL.filter(q => q.topic === S.caseModal.topic);
        const pos = list.findIndex(q => q.id === S.caseModal.qId);
        const next = list[pos + Number(caseBtn.dataset.caseStep)];
        if (next) { S.caseModal.qId = next.id; renderCaseModal(); }
      }
      return;
    }

    const scenBtn = ev.target.closest("[data-scenario-toggle]");
    if (scenBtn) {
      const box = scenBtn.closest(".gh-scenario");
      const id = scenBtn.dataset.scenarioToggle;
      if (box && id) {
        const nextOpen = box.dataset.open !== "1";
        box.dataset.open = nextOpen ? "1" : "0";
        scenBtn.setAttribute("aria-expanded", String(nextOpen));
        const panel = box.querySelector(".gh-scenario-panel");
        if (panel) panel.inert = !nextOpen;
        if (nextOpen) scenarioClosed.delete(id);
        else scenarioClosed.add(id);
      }
      return;
    }

    // <select> và <input> do bộ lắng nghe "change" lo. Nếu để lọt vào đây, việc vẽ lại bản
    // ghi sẽ thay thế chính phần tử đang tương tác.
    if (ev.target.tagName === "SELECT" || ev.target.tagName === "INPUT") return;
    const el = ev.target.closest("[data-mode],[data-lang],[data-f-key],[data-act],[data-jump],[data-go],[data-study-view],[data-focus-step]");
    if (!el) return;

    if (el.dataset.mode) { setMode(el.dataset.mode); return; }
    if (el.dataset.lang) { setLang(el.dataset.lang); savePreferences(); renderAll(); return; }
    if (el.dataset.studyView) {
      const nextView = el.dataset.studyView === "focus" ? "focus" : "list";
      if (S.studyView !== nextView) {
        S.studyView = nextView;
        S.studyHold = null;
        savePreferences();
        renderMain();
        renderAside();
        applyI18n();
        if (nextView === "list" && S.cur) {
          const curNode = document.getElementById("rec-" + S.cur);
          if (curNode) curNode.scrollIntoView({ behavior: "auto", block: "start" });
        } else {
          window.scrollTo({ top: 0 });
        }
      }
      return;
    }
    if (el.dataset.focusStep) { stepFocus(Number(el.dataset.focusStep)); return; }
    if (el.dataset.fKey) {
      if (el.dataset.fKey === "topic" && CASE_TOPICS.has(+el.dataset.v)) {
        openCaseModal(+el.dataset.v);
        return;
      }
      setStudyFilter(el.dataset.fKey, el.dataset.v);
      return;
    }
    if (el.dataset.jump) {
      const id = el.dataset.jump;
      if (S.studyView === "focus") {
        const wasStudy = S.mode === "study";
        S.mode = "study";
        S.studyHold = null;
        S.historyIndex = null;
        S.cur = id;
        const needReset = !matchesStudyFilters(BY_ID[id]);
        if (needReset) S.f = defaultStudyFilters();
        if (!wasStudy || needReset) renderAll();
        else { renderMain(); syncPalCur(); }
        if (document.body.dataset.drawer) setDrawer();
        window.scrollTo({ top: 0 });
        return;
      }
      let n = S.mode === "study" ? document.getElementById("rec-" + id) : null;
      if (!n) {
        if (S.mode !== "study") S.mode = "study";
        S.studyHold = null;
        S.historyIndex = null;
        S.cur = id;
        S.f = defaultStudyFilters();
        renderAll();
        n = document.getElementById("rec-" + id);
      } else {
        selectStudyRecord(n);
      }
      if (document.body.dataset.drawer) setDrawer();
      if (n) n.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start"
      });
      return;
    }
    if (el.dataset.act === "takeover") { takeOverExam(); return; }
    if (el.dataset.act === "view-only") { S.exam.viewOnly = true; renderMain(); return; }
    if (S.mode === "exam" && S.exam?.phase === "run" && (!ownsExam() || submitIfExpired())) return;
    if (el.dataset.go !== undefined && S.exam && S.exam.phase === "run") {
      if (document.body.dataset.drawer) setDrawer();
      goToQuestion(+el.dataset.go);
      return;
    }

    const recEl = el.closest(".rec"), id = recEl && recEl.dataset.id, act = el.dataset.act;
    switch (act) {
      case "ans": if (id) answerStudy(id, el); break;
      case "check": if (id) checkRecord(id, false); break;
      case "reveal": if (id) checkRecord(id, true); break;
      case "again": if (id) editStudy(id, () => {
        const r = rec(id);
        r.a = blankAnswer(BY_ID[id]);
        r.done = 0;
        r.ok = null;
        delete r.revealed;
        if (S.studyHold === id) S.studyHold = null;
        refreshRecord(id, '[data-act="check"]');
        renderRail();
        renderAside();
      }); break;
      case "flag": if (id) editStudy(id, () => {
        const r = rec(id);
        r.flag = r.flag ? 0 : 1;
        refreshRecord(id, ".flagbtn");
        renderRail();
        renderAside();
      }); break;
      case "start": startExam(); break;
      case "discard": {
        const paper = S.exam;
        const prompt = dialog(t("confirmDiscardT"), t("confirmDiscardD"), t("discard"), async () => {
          if (!await discardExam(paper)) return;
          renderAll();
          window.scrollTo({ top: 0 });
        }, true);
        prompt.dataset.examAction = "discard";
        prompt.querySelector("[data-no]").focus();
        break;
      }
      case "eans": answerExam(el); break;
      case "eprev": goToQuestion(S.exam.pos - 1); break;
      case "enext": nextExamQuestion(); break;
      case "eflag": toggleExamFlag(); break;
      case "esubmit": {
        const e = S.exam;
        const incomplete = e.list.filter((q, i) => !isComplete(q, e.answers[i])).length;
        const prompt = incomplete ? t("confirmSubmitD", incomplete) : t("confirmSubmitD0");
        dialog(t("confirmSubmitT"), prompt, t("confirm"), gradeExam).dataset.examAction = "submit";
        break;
      }
      case "newexam":
        if (S.exam) clearInterval(S.exam.timer);
        S.exam = { phase: "setup", cfg: (S.exam && S.exam.cfg) || defaultExam().cfg };
        renderAll();
        window.scrollTo({ top: 0 });
        break;
      case "togglewrong": S.reviewWrongOnly = !S.reviewWrongOnly; renderMain(); break;
      case "history-open": {
        const index = Number(el.dataset.attempt);
        if (S.mode !== "stats" || !S.history[index]?.detail) break;
        S.historyIndex = index;
        S.reviewWrongOnly = false;
        renderMain();
        window.scrollTo({ top: 0 });
        $("#view h2")?.focus({ preventScroll: true });
        break;
      }
      case "history-back": {
        const index = S.historyIndex;
        S.historyIndex = null;
        S.reviewWrongOnly = false;
        renderMain();
        $(`[data-act="history-open"][data-attempt="${index}"]`)?.focus();
        break;
      }
    }
  });

  document.addEventListener("input", ev => {
    const el = ev.target;
    if (el.dataset.cfg && S.exam && el.tagName === "INPUT") {
      S.exam.cfg[el.dataset.cfg] = el.value;
      const info = $("#poolInfo"), n = examPool(S.exam.cfg).length;
      if (info) info.textContent = n ? t("poolInfo", n, Math.max(1, Math.min(+S.exam.cfg.count || 1, n))) : t("notEnough");
    }
  });

  document.addEventListener("change", ev => {
    const el = ev.target;
    if (el.dataset.studyCategory !== undefined) {
      const drawerOpen = !!document.body.dataset.drawer;
      setStudyFilter("category", el.value);
      if (!drawerOpen && keyboardModality) $("[data-study-category]")?.focus();
      return;
    }
    if (S.exam && (el.dataset.examSourceAll !== undefined || el.dataset.examSource !== undefined)) {
      const cfg = S.exam.cfg;
      if (el.dataset.examSourceAll !== undefined) {
        cfg.source = [];
      } else {
        const selected = new Set(examSources(cfg));
        const value = el.dataset.examSource;
        if (el.checked) selected.add(value);
        else selected.delete(value);
        cfg.source = SOURCES.filter(s => selected.has(s));
      }
      const n = examPool(cfg).length;
      if (n) cfg.count = n;
      const selector = el.dataset.examSourceAll !== undefined ? "[data-exam-source-all]"
        : `[data-exam-source="${el.dataset.examSource}"]`;
      renderMain();
      document.querySelector(selector)?.focus();
      return;
    }

    if (S.exam && (el.dataset.examAll !== undefined || el.dataset.examTopic !== undefined)) {
      const cfg = S.exam.cfg;
      if (el.dataset.examAll !== undefined) {
        cfg.topic = el.checked ? "all" : [];
      } else {
        const selected = new Set(examTopics(cfg));
        const number = Number(el.dataset.examTopic);
        if (el.checked) selected.add(number);
        else selected.delete(number);
        cfg.topic = TOPICS.filter(n => selected.has(n));
      }
      const n = examPool(cfg).length;
      if (n) cfg.count = n;
      const selector = el.dataset.examAll !== undefined ? "[data-exam-all]"
        : `[data-exam-topic="${el.dataset.examTopic}"]`;
      renderMain();
      document.querySelector(selector)?.focus();
      return;
    }

    if (el.dataset.cfg && S.exam) {
      const key = el.dataset.cfg;
      if (el.tagName === "INPUT") {
        const n = examPool(S.exam.cfg).length;
        const clamped = key === "count"
          ? Math.max(1, Math.min(+el.value || 1, Math.max(1, n)))
          : Math.max(0, +el.value || 0);
        S.exam.cfg[key] = clamped;
        el.value = clamped;
        const info = $("#poolInfo");
        if (info) info.textContent = n ? t("poolInfo", n, Math.max(1, Math.min(+S.exam.cfg.count || 1, n))) : t("notEnough");
      } else {
        S.exam.cfg[key] = el.value;
        if (key === "category") {
          const n = examPool(S.exam.cfg).length;
          if (n) S.exam.cfg.count = n;
        }
        renderMain();
        if (keyboardModality) $(`[data-cfg="${key}"]`)?.focus({ preventScroll: true });
      }
      return;
    }
    if (el.dataset.act === "ans") {
      answerStudy(el.closest(".rec").dataset.id, el);
      return;
    }
    if (el.dataset.act === "eans") {
      answerExam(el);
      return;
    }
    if (el.id === "fileIn" && el.files && el.files[0]) { importData(el.files[0]); el.value = ""; }
  });

  window.addEventListener("resize", syncPalScroll);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { syncProgress(); syncExamTimer(); }
  });

  document.addEventListener("focusin", ev => {
    const r = S.mode === "study" && !ev.target.closest?.("#caseModal") && ev.target.closest?.(".rec[data-id]");
    if (r) selectStudyRecord(r);
  });

  $("#themeBtn").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { }
  });
  window.addEventListener("storage", ev => {
    if (ev.key === store.key || ev.key === null) syncProgress();
    if (ev.key === THEME_KEY && (ev.newValue === "light" || ev.newValue === "dark"))
      document.documentElement.dataset.theme = ev.newValue;
  });
  window.addEventListener("pageshow", () => {
    syncProgress();
    try {
      const shared = localStorage.getItem(THEME_KEY);
      if (shared === "light" || shared === "dark") document.documentElement.dataset.theme = shared;
    } catch (e) { }
  });
  $("#helpBtn").addEventListener("click", helpDialog);
  const tipBtn = $("#btnExamTip");
  if (tipBtn && getExamTip(DATA.meta.code)) {
    tipBtn.classList.remove("hide");
    tipBtn.addEventListener("click", () => {
      if (document.body.dataset.drawer) setDrawer();
      examTipDialog(getExamTip(DATA.meta.code));
    });
  }
  $("#btnExport").addEventListener("click", exportData);
  $("#btnImport").addEventListener("click", () => $("#fileIn").click());
  $("#btnRestore").addEventListener("click", restoreBackup);
  $("#btnReset").addEventListener("click", () => {
    const baseline = store.value;
    dialog(t("resetT"), t("resetD"), t("del"), () => resetProgress(baseline), true);
  });

  document.addEventListener("keydown", ev => {
    const previousPick = lastLetterRecord;
    lastLetterRecord = null;
    if ($("dialog[open]:not(#caseModal)")) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tag = (ev.target.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select";
    if (ev.key === "Escape") {
      if (S.caseModal) closeCaseModal();
      else if (document.body.dataset.drawer) setDrawer();
      if (typing) ev.target.blur();
      return;
    }
    if (document.body.dataset.drawer) return;
    if (typing || ev.target.isContentEditable) return;
    if (ev.target.closest?.(".case-reference, .case-modal-ref") || ev.target.matches?.(".case-pane")) return;
    if (ev.key === "?") { ev.preventDefault(); helpDialog(); return; }

    const node = S.mode === "study" && (S.caseModal ? $("#caseModal .rec")
      : S.cur && document.getElementById("rec-" + S.cur));
    // A letter selects an option and the re-render focuses it. Only the next
    // Enter for that record is a shortcut; Tab and pointer input cancel it.
    if (node && ev.key === "Enter" && previousPick === node.id) {
      ev.preventDefault();
      checkRecord(node.dataset.id, false);
      return;
    }
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest?.("button, summary, a[href]")) return;
    if (node && /^[a-e]$/i.test(ev.key)) {
      const option = node.querySelector(`[data-act="ans"][data-dk="${ev.key.toUpperCase()}"]`);
      if (option && node.dataset.done !== "1") {
        ev.preventDefault();
        lastLetterRecord = node.id;
        if (!ev.repeat) option.click();
      }
      return;
    }
    if (node && ev.key === "Enter") {
      const action = node.querySelector('[data-act="check"]:enabled, [data-act="reveal"]');
      if (action) { ev.preventDefault(); action.click(); }
      return;
    }
    if (node && ev.key.toLowerCase() === "f") {
      node.querySelector('[data-act="flag"]')?.click();
      return;
    }

    if (S.caseModal) {
      const list = ALL.filter(q => q.topic === S.caseModal.topic);
      const pos = list.findIndex(q => q.id === S.caseModal.qId);
      if (ev.key === "ArrowLeft" && pos > 0) { ev.preventDefault(); S.caseModal.qId = list[pos - 1].id; renderCaseModal(); return; }
      if (ev.key === "ArrowRight" && pos >= 0 && pos < list.length - 1) { ev.preventDefault(); S.caseModal.qId = list[pos + 1].id; renderCaseModal(); return; }
      return;
    }

    const e = S.exam, inExam = S.mode === "exam" && e && e.phase === "run";
    if (inExam) {
      if (!ownsExam() || submitIfExpired()) return;
      if (ev.key === "ArrowLeft" && e.pos > 0) { goToQuestion(e.pos - 1); return; }
      if (ev.key === "ArrowRight" && e.pos < e.list.length - 1) { ev.preventDefault(); nextExamQuestion(); return; }
      if (/^[a-fA-F]$/.test(ev.key) && ev.key.toLowerCase() !== "f") {
        const b = document.querySelector(`[data-act="eans"][data-dk="${ev.key.toUpperCase()}"]`);
        if (b) b.click();
        return;
      }
      if (ev.key.toLowerCase() === "f") { toggleExamFlag(); return; }
      return;
    }
    if (node) {
      if (S.studyView === "focus") {
        if (ev.key === "ArrowRight") { ev.preventDefault(); stepFocus(1); return; }
        if (ev.key === "ArrowLeft") { ev.preventDefault(); stepFocus(-1); return; }
      } else {
        if (ev.key === "ArrowDown" || ev.key === "ArrowRight") { ev.preventDefault(); stepRecord(1); return; }
        if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") { ev.preventDefault(); stepRecord(-1); return; }
      }
    }
  });
}

export function initExam(data) {
  initLanguages(data);
  initStatistics(data);
  initState(data);
  mountShell();
  initDrawers();
  bindDragEvents();
  bindEvents();
  $("#markCode").textContent = DATA.meta.code;
  $$("[data-icon]").forEach(el => { el.outerHTML = ICON[el.dataset.icon]; });
  load();
  syncExamTimer();
  renderAll();
}
