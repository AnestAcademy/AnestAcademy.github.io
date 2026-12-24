import { T, t, getLang, setLang } from "../languages.js";
import { scorePctText } from "../statistics.js";
import { $, isPlainObj, toast } from "./utils.js";
import {
  DATA, ALL, BY_ID, CATEGORY_FILTERS, SOURCES,
  PROGRESS_VERSION, THEME_KEY, S, store, defaultExam, ownsExam
} from "./state.js";
import { answeredCount, isCorrect } from "./question.js";
import { examTopics, examSources, submitIfExpired, syncExamTimer } from "./mock-exam.js";
import { renderAll, updateStoreNote, closeCaseModal } from "./study.js";
import { mergeProgress } from "./progress-store.js";

export function isValidAnswer(q, a) {
  if (!Array.isArray(a)) return false;
  if (q.type === "mcq")
    return a.length <= q.answer.length && new Set(a).size === a.length &&
      a.every(key => q.options.some(option => option.k === key));
  if (q.type === "yesno")
    return a.length === q.rows.length && a.every(v => v === null || v === "Y" || v === "N");
  return a.length === q.blanks.length && a.every((v, i) =>
    v === null || (typeof v === "string" && Object.hasOwn(q.blanks[i].opts, v)));
}

// Since version 3, choices and multi-part rows are saved by ID.
// Older exports used letters for MCQs and per-row indices for drop-downs.
export function legacyOption(index, row) {
  if (!Number.isSafeInteger(index) || index < 0) return undefined;
  return row?.legacyOrder ? row.legacyOrder[index] : "opt_" + (index + 1);
}

export function legacyLetter(key) {
  return typeof key === "string" && /^[A-Z]$/.test(key) ? legacyOption(key.charCodeAt(0) - 65) : undefined;
}

export function valuesByRow(q, values) {
  return Object.fromEntries((q.rows || q.blanks).map((row, i) => [row.id, values[i]]));
}

export function readByRow(q, saved) {
  const rows = q.rows || q.blanks;
  if (!isPlainObj(saved) || Object.keys(saved).length !== rows.length) return null;
  return rows.map(row => saved[row.id]);
}

export function encodeAnswer(q, answer) {
  return answer == null || q.type === "mcq" ? answer : valuesByRow(q, answer);
}

export function decodeAnswer(q, answer, version) {
  if (version >= 3) return q.type === "mcq" ? answer : readByRow(q, answer);
  if (!Array.isArray(answer)) return null;
  if (q.type === "mcq") return answer.map(legacyLetter);
  if (q.type === "yesno") return answer;
  return answer.map((value, i) => value === null ? null : legacyOption(value, q.blanks[i]));
}

export function savedProgress(progress = S.p) {
  return Object.fromEntries(Object.entries(progress)
    .filter(([id, r]) => r.done || r.n || r.flag || r.note || answeredCount(BY_ID[id], r.a))
    .map(([id, r]) => [id, { ...r, a: encodeAnswer(BY_ID[id], r.a) }]));
}

export function parseProgress(raw, strict, version) {
  if (!isPlainObj(raw)) { if (strict) throw new Error("bad_p"); return {}; }
  const out = {};
  for (const [id, r] of Object.entries(raw)) {
    if (!Object.prototype.hasOwnProperty.call(BY_ID, id)) {
      if (strict) throw new Error("unknown_id");
      continue;
    }
    if (!isPlainObj(r)) {
      if (strict) throw new Error("bad_rec");
      continue;
    }
    const q = BY_ID[id];
    const doneValid = r.done === undefined || typeof r.done === "boolean" || r.done === 0 || r.done === 1;
    const okValid = r.ok === undefined || r.ok === null || typeof r.ok === "boolean";
    const flagValid = r.flag === undefined || typeof r.flag === "boolean" || r.flag === 0 || r.flag === 1;
    const noteValid = r.note === undefined || typeof r.note === "string";
    const nValid = r.n === undefined || (Number.isInteger(r.n) && r.n >= 0);
    const revealedValid = r.revealed === undefined || typeof r.revealed === "boolean";
    if (strict && !(doneValid && okValid && flagValid && noteValid && nValid && revealedValid)) throw new Error("bad_fields");

    const answer = decodeAnswer(q, r.a, version);
    const answerValid = r.a == null || isValidAnswer(q, answer);
    if (strict && !answerValid) throw new Error("bad_answer");
    const a = answerValid && Array.isArray(answer) ? answer.slice() : null;
    const done = doneValid && r.done && answerValid ? 1 : 0;
    const graded = done && answeredCount(q, a) > 0 ? isCorrect(q, a) : null;
    // Older drop-down reveals could include a verdict for the user's partial answer.
    const revealed = done && (r.revealed === true || graded === null);
    const ok = revealed ? null : graded;
    const legacyReveal = version !== PROGRESS_VERSION && revealed && r.ok === graded;
    if (strict && r.ok !== undefined && r.ok !== ok && !legacyReveal) throw new Error("bad_verdict");
    out[id] = {
      a, done, ok,
      ...(revealed ? { revealed: true } : {}),
      flag: flagValid && r.flag ? 1 : 0,
      note: typeof r.note === "string" ? r.note : "",
      n: Number.isInteger(r.n) && r.n >= 0 ? r.n : 0
    };
  }
  return out;
}

export function parseHistory(raw, strict) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) { if (strict) throw new Error("bad_history"); return []; }
  const out = [];
  for (const h of raw) {
    if (!isPlainObj(h)) { if (strict) throw new Error("bad_history_item"); continue; }
    const dt = typeof h.at === "string" ? new Date(h.at) : null;
    const atValid = !!dt && !Number.isNaN(dt.getTime());
    const cValid = Number.isInteger(h.c) && h.c >= 0;
    const tValid = Number.isInteger(h.t) && h.t > 0 && cValid && h.c <= h.t;
    const secsValid = typeof h.secs === "number" && Number.isFinite(h.secs) && h.secs >= 0;
    const pctValid = h.pct === undefined || (typeof h.pct === "number" && Number.isFinite(h.pct) && h.pct >= 0 && h.pct <= 100);
    const scopeValid = typeof h.scope === "string";
    if (!(atValid && cValid && tValid && secsValid && pctValid && scopeValid)) {
      if (strict) throw new Error("bad_history_fields");
      continue;
    }
    const detail = h.detail;
    const detailValid = Array.isArray(detail) && detail.length === h.t &&
      detail.every(item => isPlainObj(item) && typeof item.id === "string" &&
        typeof item.ok === "boolean" && Object.hasOwn(item, "given") && Object.hasOwn(item, "key")) &&
      new Set(detail.map(item => item.id)).size === h.t;
    if (strict && detail !== undefined && !detailValid) throw new Error("bad_history_detail");
    out.push({
      at: dt.toISOString(),
      pct: +scorePctText(h.c, h.t),
      c: h.c,
      t: h.t,
      secs: Math.floor(h.secs),
      scope: h.scope,
      ...(detailValid ? { detail } : {})
    });
  }
  return out;
}

export function parseImportPayload(d) {
  if (!isPlainObj(d)) throw { kind: "bad" };
  if (d.v !== undefined && ![1, 2, 3, PROGRESS_VERSION].includes(d.v)) throw { kind: "bad" };
  if (typeof d.code !== "string" || !d.code.trim()) throw { kind: "bad" };
  if (d.code !== DATA.meta.code) throw { kind: "code", got: d.code };
  const p = parseProgress(d.p, true, d.v);
  const history = parseHistory(d.history, true);
  return { p, history, hasHistory: d.history !== undefined };
}

function savedExam(e) {
  if (e?.phase === "run" && e.owner && e.owner !== store.tabId) return store.value.exam;
  return e?.phase === "run" ? {
    owner: e.owner, ids: e.list.map(x => x.id), order: e.order, flags: e.flags,
    answers: Object.fromEntries(Object.entries(e.answers).map(([i, answer]) =>
      [i, encodeAnswer(e.list[i], answer)])),
    pos: e.pos, started: e.started, duration: e.duration, cfg: e.cfg
  } : null;
}

export function savePreferences() {
  store.setPreferences({ lang: getLang(), studyView: S.studyView });
}

function save({ p = S.p, history = S.history, exam = S.exam, backup = store.value.backup } = {}, strict = false) {
  const wasPersistent = store.ok;
  const status = store.write({
    v: PROGRESS_VERSION, p: savedProgress(p), history, exam: savedExam(exam), backup
  }, { requireStorage: strict });
  if (status === "conflict") {
    syncProgress(true);
    toast(t("progressChanged"));
    return false;
  }
  if (status === "failed") {
    toast(t("saveFailed"));
    return false;
  }
  if (wasPersistent && !store.ok) {
    updateStoreNote();
    toast(t("noStore"));
  }
  return true;
}

export function isPermutation(order, choices) {
  return Array.isArray(order) && order.length === choices.length &&
    new Set(order).size === choices.length && order.every(value => choices.includes(value));
}

export function upgradeOrder(q, order) {
  if (!Array.isArray(order)) return undefined;
  if (q.type === "mcq") return order.map(legacyLetter);
  if (q.dragAnswer) return order.map(text => q.legacyDragKeys.get(text));
  if (q.blanks && order.length === q.blanks.length && order.every(Array.isArray)) {
    return valuesByRow(q, order.map((row, rowIndex) => row.map(index => legacyOption(index, q.blanks[rowIndex]))));
  }
}

export function restoreQuestionOrder(q, order) {
  if (q.type === "mcq" && isPermutation(order, q.options.map(o => o.k)))
    return { ...q, options: order.map(key => q.options.find(o => o.k === key)) };
  if (q.dragAnswer && isPermutation(order, q.dragAnswer)) return { ...q, dragAnswer: order };
  if (q.type === "dropdown" && !q.dragAnswer && isPlainObj(order) &&
      q.blanks.every(blank => isPermutation(order[blank.id], blank.order))) {
    return { ...q, blanks: q.blanks.map(blank => ({ ...blank, order: order[blank.id] })) };
  }
  return q;
}

export function restoreExam(raw, version) {
  if (!isPlainObj(raw) || !Array.isArray(raw.ids)) return null;
  const { ids, started, duration, pos = 0 } = raw;
  if (!ids.length || ids.length > ALL.length || new Set(ids).size !== ids.length ||
      !ids.every(id => typeof id === "string" && Object.hasOwn(BY_ID, id))) return null;
  if (!Number.isInteger(pos) || pos < 0 || pos >= ids.length ||
      !Number.isSafeInteger(started) || started < 0 || !Number.isFinite(duration) || duration < 0) return null;

  const order = {}, answers = {}, flags = {};
  const list = ids.map((id, i) => {
    const savedOrder = raw.order?.[id];
    const keys = version >= 3 ? savedOrder : upgradeOrder(BY_ID[id], savedOrder);
    const q = restoreQuestionOrder(BY_ID[id], keys);
    if (q !== BY_ID[id]) order[id] = keys;
    const answer = decodeAnswer(q, raw.answers?.[i], version);
    if (isValidAnswer(q, answer)) answers[i] = answer.slice();
    if (raw.flags?.[i] === true || raw.flags?.[i] === 1) flags[i] = true;
    return q;
  });
  const settings = isPlainObj(raw.cfg) ? raw.cfg : {};
  const count = typeof settings.count === "string" ? Number(settings.count) : settings.count;
  const cfg = {
    count: Number.isSafeInteger(count) && count > 0 ? count : list.length,
    mins: duration / 60,
    topic: settings.topic == null || settings.topic === "all" ? "all" : examTopics(settings),
    category: CATEGORY_FILTERS.some(category => category.id === settings.category) ? settings.category : "all",
    shuffle: settings.shuffle === "no" ? "no" : "yes",
    source: version !== PROGRESS_VERSION && Array.isArray(settings.source) &&
      examSources(settings).length === SOURCES.length ? [] : examSources(settings)
  };
  const owner = typeof raw.owner === "string" ? raw.owner : null;
  return { phase: "run", owner, list, order, answers, flags, pos, started, duration, cfg, timer: null };
}

function readProgress(d) {
  S.p = parseProgress(d.p, false, d.v);
  S.history = parseHistory(d.history, false);
  S.historyIndex = null;
  S.studyHold = null;
}

export function load() {
  const d = store.value, prefs = store.preferences;
  readProgress(d);
  setLang(typeof prefs.lang === "string" && Object.hasOwn(T, prefs.lang) ? prefs.lang : "vi");
  S.studyView = prefs.studyView === "focus" ? "focus" : "list";
  if (d.lang || d.studyView) savePreferences();
  if (d.theme === "light" || d.theme === "dark") {
    try {
      if (!localStorage.getItem(THEME_KEY)) localStorage.setItem(THEME_KEY, document.documentElement.dataset.theme);
    } catch { /* Use the theme already applied in memory. */ }
  }
  if (d.exam != null) {
    S.mode = "exam";
    S.exam = restoreExam(d.exam, d.v);
    if (!S.exam) {
      S.exam = defaultExam();
      toast(t("invalidExam"));
    } else if (!S.exam.owner) takeOverExam(); // Pre-ownership v1–4 snapshots.
  }
}

export function syncProgress(force = false) {
  const previous = store.value;
  const wasPersistent = store.ok;
  if (!store.pull() && !force) {
    if (wasPersistent && !store.ok) updateStoreNote();
    return;
  }
  const d = store.value;
  const wasRunning = S.exam?.phase === "run";
  const studyChanged = force || JSON.stringify(previous.p) !== JSON.stringify(d.p) ||
    JSON.stringify(previous.history) !== JSON.stringify(d.history);
  if (studyChanged) readProgress(d);
  if (force || JSON.stringify(previous.exam ?? null) !== JSON.stringify(d.exam ?? null)) {
    const lostControl = ownsExam() && d.exam && d.exam.owner !== store.tabId;
    const viewOnly = S.exam?.viewOnly && S.exam.started === d.exam?.started;
    clearInterval(S.exam?.timer);
    const prompt = $("dialog[data-exam-action]");
    if (prompt) {
      prompt.dataset.silentClose = "1";
      if (prompt.open) prompt.close();
      prompt.remove();
    }
    S.exam = restoreExam(d.exam, d.v) || defaultExam();
    if (viewOnly) S.exam.viewOnly = true;
    if (lostControl) toast(t("viewOnlyNotice"));
    syncExamTimer();
  }
  if (studyChanged || S.mode === "exam" || wasRunning !== (S.exam?.phase === "run")) renderAll();
  else updateStoreNote();
}

// Re-read inside the lock: storage events may still be queued or the page may
// have just returned from the back/forward cache.
function withLatest(action) {
  return store.run(() => {
    syncProgress();
    return action();
  });
}

export function editStudy(id, action) {
  const baseline = store.value;
  const before = JSON.stringify(baseline.p?.[id]);
  return withLatest(() => {
    if (baseline !== store.value && store.value.tabId !== store.tabId &&
        before !== JSON.stringify(store.value.p?.[id])) {
      toast(t("progressChanged"));
      return;
    }
    if (action() !== false) save();
  });
}

export function editExam(action, { finishing = false } = {}) {
  const paper = S.exam;
  const phase = paper?.phase;
  if (paper?.phase === "run" && !ownsExam()) return;
  return withLatest(() => {
    if (S.exam !== paper || phase !== paper?.phase || (phase === "run" && !ownsExam())) return;
    if (!finishing && submitIfExpired()) return;
    if (action() !== false) save();
  });
}

export function discardExam(paper) {
  return withLatest(() => {
    // The exam may have expired or moved to another tab while confirmation was open.
    if (S.exam !== paper || !ownsExam() || submitIfExpired()) return false;
    if (!save({ exam: null }, store.ok)) return false;
    clearInterval(paper.timer);
    S.exam = { phase: "setup", cfg: paper.cfg };
    return true;
  });
}

export function takeOverExam() {
  const paper = S.exam;
  if (paper?.phase !== "run") return;
  return withLatest(() => {
    const e = S.exam;
    if (e?.phase !== "run" || e.started !== paper.started || e.owner !== paper.owner) return;
    if (!save({ exam: { ...e, owner: store.tabId } }, !!e.owner)) return;
    e.owner = store.tabId;
    syncExamTimer();
    renderAll();
  });
}

export function resetProgress(baseline) {
  return withLatest(() => {
    if (baseline !== store.value || (S.exam?.phase === "run" && !ownsExam())) {
      toast(t("progressChanged"));
      return;
    }
    if (!save({ p: {}, history: [], exam: null, backup: null }, store.ok)) return;
    closeCaseModal();
    clearInterval(S.exam?.timer);
    S.exam = defaultExam();
    S.cur = null;
    readProgress(store.value);
    renderAll();
    toast(t("del"));
  });
}

/* ---------- xuất / nhập ---------- */
function exportSnapshot() {
  return {
    v: PROGRESS_VERSION, code: DATA.meta.code, exportedAt: new Date().toISOString(),
    p: savedProgress(), history: S.history
  };
}

export function exportData() {
  syncProgress();
  const blob = new Blob([JSON.stringify(exportSnapshot(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${DATA.meta.code.toLowerCase()}-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast(t("exported"));
}

export function prepareImport(parsed, replace) {
  if (!replace) return mergeProgress(S, parsed);
  return { p: parsed.p, history: parsed.hasHistory ? parsed.history : S.history, backup: exportSnapshot() };
}

export function applyImport(parsed, method, baseline) {
  return withLatest(() => {
    if (baseline !== store.value) {
      toast(t("progressChanged"));
      return;
    }
    // A single setItem commits both the new data and the undo snapshot.
    // Quota failure leaves the previous record (including its backup) intact.
    if (!save(prepareImport(parsed, method === "replace" || method === "restore"), true)) return;
    readProgress(store.value);
    renderAll();
    toast(t(method === "restore" ? "restored" : "imported"));
  });
}
