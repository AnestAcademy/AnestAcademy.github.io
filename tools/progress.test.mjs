import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createStore, mergeProgress } from "../assets/js/exam/progress-store.js";
import { initState, S, store, ownsExam, THEME_KEY } from "../assets/js/exam/state.js";
import {
  discardExam, editExam, editStudy, load, parseImportPayload, prepareImport, restoreExam, savedProgress, savePreferences
} from "../assets/js/exam/storage.js";
import { gradeExam, renderExamClock, submitIfExpired, viewExam, viewHistoryAttempt } from "../assets/js/exam/mock-exam.js";
import { asideExam, caseStudyHTML, checkRecord, closeCaseModal, openCaseModal, recordHTML, renderCaseModal, viewStudy } from "../assets/js/exam/study.js";
import { answerText, bodyHTML, dropdownHTML, promptHTML, revealHTML, stampHTML } from "../assets/js/exam/question.js";
import { dragBoardHTML } from "../assets/js/exam/drag-drop.js";
import { dialog, esc, examTipDialog, helpDialog, safeHTML, strip, zoom } from "../assets/js/exam/utils.js";
import { getLang, initLanguages, setLang, tx } from "../assets/js/languages.js";
import { initStatistics, viewStats } from "../assets/js/statistics.js";
import { prepareExam } from "../assets/js/exam/prepare-exam.js";
import ab620Bank from "../data/AB-620.json" with { type: "json" };
import ccdvBank from "../data/CCDV-P.json" with { type: "json" };

const code = "AB-620", key = "examtrainer." + code;
const data = prepareExam(ab620Bank, code);
const id = data.topics[0].questions[0].id;
const graded = { a: ["opt_4", "opt_5"], done: 1, ok: true, n: 1, flag: 0, note: "" };
const attempt = { at: "2026-12-01T02:00:00.000Z", c: 1, t: 1, pct: 100, secs: 10, scope: "all" };
const paper = { ids: [id], answers: { 0: ["opt_4"] }, flags: {}, order: {}, pos: 0,
  started: 1000, duration: 60, owner: "other-tab" };

function memoryStorage() {
  const items = new Map();
  return {
    getItem: k => items.get(k) ?? null,
    setItem: (k, value) => items.set(k, String(value)),
    removeItem: k => items.delete(k)
  };
}

beforeEach(() => {
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(globalThis, name, { configurable: true, value: memoryStorage() });
  }
  globalThis.document = { documentElement: { dataset: {} }, getElementById: () => null };
  localStorage.setItem(THEME_KEY, "dark");
  initState(data);
});

test("a stale tab changing preferences cannot delete the current paper or history", () => {
  const owner = createStore(key, paper.owner);
  owner.write({ v: 4, p: { [id]: graded }, history: [attempt], exam: paper });
  const before = localStorage.getItem(key);
  setLang("en");
  S.studyView = "focus";
  savePreferences();
  assert.equal(localStorage.getItem(key), before);
  assert.deepEqual(store.preferences, { lang: "en", studyView: "focus" });
  assert.equal(store.write({ exam: null }), "conflict");
  assert.equal(localStorage.getItem(key), before);
  assert.ok(store.pull());
  assert.equal(store.value.revision, 1);
  assert.deepEqual(store.value.exam, paper);
});

test("only the owner may answer, grade or auto-submit; studying preserves the paper", async () => {
  localStorage.setItem(key, JSON.stringify({ v: 4, exam: paper, p: {}, history: [] }));
  initState(data);
  load();
  assert.equal(ownsExam(), false);
  assert.match(viewExam(), /id="timerHead" role="timer"/);
  assert.doesNotMatch(viewExam(), /data-act="discard"/);
  assert.doesNotMatch(asideExam(), /data-act="discard"/);
  assert.equal(await discardExam(S.exam), false);
  assert.equal(submitIfExpired(), false);
  await gradeExam();
  await editExam(() => assert.fail("viewer mutated the exam"));
  assert.deepEqual(S.history, []);
  await editStudy(id, () => { S.p[id] = { ...graded, flag: 1 }; });
  assert.deepEqual(store.value.exam, paper);
  assert.equal(store.value.p[id].flag, 1);
  assert.equal(store.value.tabId, store.tabId);
  assert.notEqual(store.value.exam.owner, store.value.tabId);
});

test("the header and palette show the same remaining time, warning and untimed state", context => {
  const timers = {};
  for (const name of ["timerHead", "timerOut"]) {
    timers[name] = { classList: { toggle: (cls, on) => { timers[name][cls] = on; } } };
  }
  document.getElementById = name => timers[name];
  S.mode = "exam";
  S.exam = restoreExam(paper, 4);
  let now = paper.started;
  context.mock.method(Date, "now", () => now);
  function check(text, low) {
    renderExamClock();
    for (const timer of Object.values(timers)) {
      assert.equal(timer.textContent, text);
      assert.equal(timer.low, low);
    }
  }
  check("01:00", false);
  now += 1000;
  check("00:59", true);
  S.exam.duration = 0;
  check("∞", false);
});

test("discard only removes the confirmed running paper and keeps the setup and study data", async () => {
  initLanguages(data);
  store.write({ v: 4, exam: { ...paper, owner: store.tabId, duration: 0 },
    p: { [id]: graded }, history: [attempt] });
  load();
  const current = S.exam;
  assert.match(viewExam(), /class="exam-actions">.*?id="timerHead".*?data-act="discard"/s);
  assert.match(asideExam(), /class="exam-time-row">.*?id="timerOut".*?data-act="discard"/s);
  assert.equal(await discardExam({ ...current }), false);
  assert.equal(await discardExam(current), true);
  assert.equal(S.exam.phase, "setup");
  assert.deepEqual(S.exam.cfg, current.cfg);
  assert.doesNotMatch(viewExam(), /data-act="discard"|id="timerHead"/);
  const saved = JSON.parse(localStorage.getItem(key));
  assert.equal(saved.exam, null);
  assert.deepEqual(saved.p, { [id]: graded });
  assert.deepEqual(saved.history, [attempt]);
});

test("restoring the owner's paper does not alias the saved answers", () => {
  const raw = { ...paper, owner: store.tabId };
  S.exam = restoreExam(raw, 4);
  assert.ok(ownsExam());
  S.exam.answers[0].push("opt_5");
  assert.deepEqual(raw.answers[0], ["opt_4"]);
});

test("a live case keeps the exhibit but blocks the study popup and feedback until the exam ends", async () => {
  initLanguages(data);
  const q = data.topics.find(topic => topic.kind === "case_study").questions[0];
  S.exam = restoreExam({ ...paper, ids: [q.id], answers: {}, duration: 0, owner: store.tabId }, 4);
  S.mode = "exam";
  openCaseModal(q.topic);
  assert.equal(S.caseModal, null);
  const exam = viewExam();
  assert.match(exam, /class="gh-scenario"/);
  assert.doesNotMatch(exam, /class="case-study"|data-case-open|data-act="reveal"|class="rev"/);

  S.mode = "study";
  openCaseModal(q.topic);
  assert.equal(S.caseModal, null);
  assert.doesNotMatch(caseStudyHTML(q, recordHTML(q), "study"), /data-case-open|data-act="reveal"|class="rev"/);
  await checkRecord(q.id, true);
  assert.equal(S.p[q.id].done, 0);
  assert.equal(await discardExam(S.exam), true);
  const study = caseStudyHTML(q, recordHTML(q), "study");
  assert.match(study, /data-case-open/);
  assert.match(study, /data-act="reveal"/);
});

test("legacy preferences survive the move out of progress", async () => {
  localStorage.setItem(key, JSON.stringify({ v: 3, lang: "en", studyView: "focus", p: {} }));
  initState(data);
  load();
  await editStudy(id, () => { S.p[id] = graded; });
  assert.equal(store.value.lang, undefined);
  assert.equal(store.value.studyView, undefined);
  initState(data);
  load();
  assert.equal(getLang(), "en");
  assert.equal(S.studyView, "focus");
  assert.deepEqual(S.p[id], graded);
});

test("v1–4 imports validate answers, codes and versions before changing anything", () => {
  for (const v of [1, 2, 3, 4]) {
    const record = { ...graded, a: v < 3 ? ["D", "E"] : graded.a };
    const parsed = parseImportPayload({ v, code, p: { [id]: record } });
    assert.deepEqual(parsed.p[id], graded);
  }
  assert.throws(() => parseImportPayload({ v: 4, code: "GH-600", p: {} }), { kind: "code" });
  assert.throws(() => parseImportPayload({ v: 99, code, p: {} }));
  assert.throws(() => parseImportPayload({ v: 4, code, p: { [id]: { a: ["unknown"] } } }));
  assert.deepEqual(S.p, {});
  assert.equal(localStorage.getItem(key), null);
});

test("merge fills blank records, keeps local answers, combines flags and is idempotent", () => {
  const local = { p: { first: { ...graded, note: "mine" }, blank: { a: [null], flag: 1, n: 0 } },
    history: [attempt] };
  const incoming = { p: { first: { ...graded, a: ["opt_1"], flag: 1 }, blank: graded, extra: graded },
    history: [{ ...attempt, detail: [{ id }] }, { ...attempt, at: "2026-11-01T02:00:00.000Z" }] };
  const merged = mergeProgress(local, incoming);
  assert.deepEqual(merged.p.first, { ...graded, note: "mine", flag: 1 });
  assert.deepEqual(merged.p.blank, { ...graded, flag: 1 });
  assert.deepEqual(merged.p.extra, graded);
  assert.equal(merged.history.length, 2);
  assert.deepEqual(merged.history[1].detail, [{ id }]);
  assert.deepEqual(mergeProgress(merged, incoming), merged);
  assert.equal(local.p.first.flag, 0);
});

test("empty imports are harmless by default; replace distinguishes missing and empty history", () => {
  S.p[id] = graded;
  S.history = [attempt];
  const missing = parseImportPayload({ v: 4, code, p: {} });
  const empty = parseImportPayload({ v: 4, code, p: {}, history: [] });
  assert.deepEqual(prepareImport(empty, false), { p: S.p, history: S.history });
  assert.deepEqual(prepareImport(missing, true).history, S.history);
  const replacement = prepareImport(empty, true);
  assert.deepEqual(replacement.history, []);
  assert.deepEqual(replacement.p, {});
  const restored = parseImportPayload(replacement.backup);
  assert.deepEqual(restored.p, savedProgress());
  assert.deepEqual(restored.history, [attempt]);
  assert.equal(replacement.backup.backup, undefined);
});

test("quota failure leaves both previous progress and previous undo snapshot intact", () => {
  const old = { v: 4, p: { [id]: graded }, history: [attempt], exam: paper, backup: { p: {} } };
  store.write(old);
  const before = localStorage.getItem(key);
  localStorage.setItem = () => { throw new Error("quota"); };
  assert.equal(store.write({ p: {}, backup: old }, { requireStorage: true }), "failed");
  assert.equal(localStorage.getItem(key), before);
  assert.deepEqual(store.value, JSON.parse(before));
  assert.ok(store.ok);
});

test("newest-first review buttons open the original attempt and skip score-only history", () => {
  initLanguages(data);
  initStatistics(data);
  setLang("vi");
  const questions = data.topics.flatMap(topic => topic.questions);
  assert.match(viewStats(questions, {}, []), /colspan="6" class="table-empty"/);
  const correct = { id, given: graded.a, key: graded.a, ok: true };
  S.history = [
    { ...attempt, detail: [correct] },
    { ...attempt, at: "2026-12-02T02:00:00.000Z" },
    { ...attempt, at: "2026-12-03T02:00:00.000Z", c: 0, pct: 0, detail: [{ ...correct, given: [], ok: false }] }
  ];
  const html = viewStats(questions, S.p, S.history);
  const indices = [...html.matchAll(/data-act="history-open" data-attempt="(\d+)"/g)].map(m => Number(m[1]));
  assert.deepEqual(indices, [2, 0]);
  assert.match(html, /Chỉ có điểm/);
  S.historyIndex = indices[0];
  assert.match(viewHistoryAttempt(), /<b>0%<\/b>/);
  S.historyIndex = indices[1];
  const result = viewHistoryAttempt();
  assert.match(result, /<b>100%<\/b>/);
  assert.match(result, /data-act="history-back"/);
});

test("revealHTML localizes explanation section headings and recommendation label", () => {
  const ccdv = prepareExam(ccdvBank, "CCDV-P");
  const tipQ = ccdv.topics.flatMap(tp => tp.questions)
    .find(q => q.explain.memoryTip && q.explain.questionAnalysis && q.explain.relatedKnowledge);
  const recQ = data.topics.flatMap(tp => tp.questions).find(q => q.explain.rec);
  assert.ok(tipQ && recQ);

  initLanguages(ccdv);
  setLang("vi");
  const tipVi = revealHTML(tipQ);
  assert.match(tipVi, /<strong>MẸO NHỚ<\/strong>/);
  assert.match(tipVi, /<strong>ĐỀ HỎI GÌ<\/strong>/);
  assert.match(tipVi, /<strong>KIẾN THỨC LIÊN QUAN<\/strong>/);

  setLang("en");
  const tipEn = revealHTML(tipQ);
  assert.match(tipEn, /<strong>MEMORY TIP<\/strong>/);
  assert.match(tipEn, /<strong>WHAT IS ASKED<\/strong>/);
  assert.match(tipEn, /<strong>RELATED CONCEPTS<\/strong>/);
  assert.doesNotMatch(tipEn, /MẸO NHỚ|ĐỀ HỎI GÌ|KIẾN THỨC LIÊN QUAN/);

  initLanguages(data);
  setLang("vi");
  assert.match(revealHTML(recQ), /<b>Khuyến nghị:<\/b>/);
  setLang("en");
  const recEn = revealHTML(recQ);
  assert.match(recEn, /<b>Recommendation:<\/b>/);
  assert.doesNotMatch(recEn, /Khuyến nghị:/);

  const emptyMcq = { id: "empty-1", type: "mcq", options: [{ k: "opt_1", t: { en: "A" } }], answer: ["opt_1"], explain: {} };
  assert.equal(revealHTML(emptyMcq, ""), "");
  assert.match(revealHTML(emptyMcq, '<span class="verdict ok">Correct</span>'), /class="revtop"/);

  const inlineStemQ = { id: "stem-1", topic: 1, stem: { en: "Use <code>CLAUDE.md</code>?" }, images: [] };
  assert.match(promptHTML(inlineStemQ), /^<p class="stem">Use <code>CLAUDE\.md<\/code>\?<\/p>$/);
  const blockStemQ = { id: "stem-2", topic: 1, stem: { en: "Telemetry:<pre><code>a: 1\nb: 2</code></pre>What next?" }, images: [] };
  assert.match(promptHTML(blockStemQ), /^<div class="stem">Telemetry:<pre><code>a: 1\nb: 2<\/code><\/pre>What next\?<\/div>$/);
});

test("esc, strip, safeHTML and tx preserve formatting/entities while escaping unsafe markup", () => {
  initLanguages(data);
  setLang("vi");
  // Existing entities are decoded before escaping so they never double-escape.
  assert.equal(strip("A prompt to &quot;help&quot; with <code>&lt;tool_use&gt;</code>"), 'A prompt to "help" with <tool_use>');
  assert.equal(esc(strip("A prompt to &quot;help&quot;")), "A prompt to &quot;help&quot;");
  assert.equal(esc(strip("Use <tool_use> and List<String>")), "Use &lt;tool_use&gt; and List&lt;String&gt;");

  // safeHTML keeps whitelisted formatting tags & safe links/entities, escapes XSS and unknown tags.
  assert.equal(
    safeHTML('Use <code>mcp.json</code> &amp; &quot;auto&quot; with <a href="https://example.com" target="_blank">docs</a>'),
    'Use <code>mcp.json</code> &amp; &quot;auto&quot; with <a href="https://example.com" target="_blank" rel="noopener noreferrer">docs</a>'
  );
  const hostile = safeHTML('<tool_use> <script>alert(1)</script><img src=x onerror=alert(1)><b onclick="x">hi</b><a href="javascript:alert(1)">bad</a>');
  assert.doesNotMatch(hostile, /<(?:script|img|b\s|a\s)/i);
  assert.match(hostile, /&lt;tool_use&gt;/);
  assert.match(hostile, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(hostile, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(hostile, /&lt;b onclick=&quot;x&quot;&gt;hi/);
  assert.match(hostile, /&lt;a href=&quot;javascript:alert\(1\)&quot;&gt;bad/);

  assert.equal(
    tx({ en: 'Pick <strong><tool_use></strong>', vi: 'Chọn <img src=x onerror=1>' }),
    'Pick <strong>&lt;tool_use&gt;</strong><span class="gloss">Chọn &lt;img src=x onerror=1&gt;</span>'
  );
});

test("question.js and drag-drop.js escape options, attributes and explanations safely", () => {
  initLanguages(data);
  setLang("vi");
  const dropQ = {
    id: 'q"<1>',
    type: "dropdown",
    blanks: [{
      id: "b1",
      label: { en: 'A &quot;quoted&quot; <label>' },
      a: 'opt"1',
      order: ['opt"1'],
      opts: { 'opt"1': { en: '<code>&lt;prompt&gt;</code> "raw" <script>x</script>', vi: 'mô tả <tool_use>' } }
    }]
  };
  const dropHtml = dropdownHTML(dropQ.blanks[0], 0, 'opt"1', false, 'data-act="ans"', 'Choose <1>');
  assert.match(dropHtml, /aria-label="A &quot;quoted&quot; &lt;label&gt;"/);
  assert.match(dropHtml, /<option value="">Choose &lt;1&gt;<\/option>/);
  assert.match(dropHtml, /<option value="opt&quot;1" selected>&lt;prompt&gt; &quot;raw&quot; &lt;script&gt;x&lt;\/script&gt;<\/option>/);
  assert.doesNotMatch(stampHTML(dropQ), /<script>/);
  assert.match(stampHTML(dropQ), /&lt;prompt&gt; &quot;raw&quot; &lt;script&gt;x&lt;\/script&gt;/);
  assert.match(answerText(dropQ.blanks[0]), /&lt;prompt&gt; &quot;raw&quot; &lt;script&gt;x&lt;\/script&gt; — mô tả &lt;tool_use&gt;/);

  const dragQ = {
    id: 'drag"1',
    type: "dropdown",
    layout: "matching",
    dragAnswer: ["o1"],
    allowReuse: false,
    blanks: [{
      id: "r1",
      label: { en: 'Slot &quot;A&quot; <tag>' },
      a: "o1",
      opts: { o1: { en: 'value="x" <img src=x onerror=1>' } }
    }]
  };
  const board = dragBoardHTML(dragQ, ["o1"], false, "ans");
  assert.match(board, /data-gh-drag-id="drag&quot;1"/);
  assert.match(board, /aria-label="Slot &quot;A&quot; &lt;tag&gt; value=&quot;x&quot; &lt;img src=x onerror=1&gt;"/);
  assert.doesNotMatch(board, /<img\b/i);

  const mcqQ = {
    id: "m1",
    type: "mcq",
    options: [{ k: 'k"1', t: { en: 'Use <tool_use> with <code>json</code>' } }],
    answer: ['k"1'],
    explain: {
      optionAnalysis: [{ option_id: 'k"1', reason: 'Avoid <script>x</script>' }],
      rec: 'Check <system> prompt'
    }
  };
  const mcqHtml = bodyHTML(mcqQ, [], false, "ans");
  assert.match(mcqHtml, /data-k="k&quot;1"/);
  assert.match(mcqHtml, /Use &lt;tool_use&gt; with <code>json<\/code>/);
  const revHtml = revealHTML(mcqQ);
  assert.doesNotMatch(revHtml, /<script>/);
  assert.match(revHtml, /Avoid &lt;script&gt;x&lt;\/script&gt;/);
  assert.match(revHtml, /Check &lt;system&gt; prompt/);
});

test("modals use native <dialog> with showModal(), DOM img.src for zoom, and clean close", () => {
  initLanguages(data);
  setLang("en");
  const bodyChildren = [];
  const makeEl = tag => {
    const listeners = new Map();
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      id: "",
      className: "",
      dataset: {},
      open: false,
      innerHTML: "",
      isConnected: false,
      showModalCalls: 0,
      closeCalls: 0,
      children,
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        contains(c) { return this._set.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      addEventListener(type, fn, opts) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push({ fn, once: Boolean(opts?.once) });
      },
      dispatch(type, ev = {}) {
        const list = (listeners.get(type) || []).slice();
        for (const item of list) {
          if (item.once) listeners.set(type, (listeners.get(type) || []).filter(x => x !== item));
          item.fn(ev);
        }
      },
      appendChild(child) { child.isConnected = true; children.push(child); return child; },
      remove() {
        this.isConnected = false;
        const idx = bodyChildren.indexOf(this);
        if (idx >= 0) bodyChildren.splice(idx, 1);
      },
      showModal() { this.open = true; this.showModalCalls++; },
      close() {
        if (!this.open) return;
        this.open = false;
        this.closeCalls++;
        this.dispatch("close");
      },
      querySelector() { return null; }
    };
    return el;
  };
  let focused = null;
  const triggerBtn = { isConnected: true, closest: () => null, focus() { focused = this; } };
  const body = {
    dataset: {},
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      contains(c) { return this._set.has(c); }
    },
    appendChild(child) { child.isConnected = true; bodyChildren.push(child); return child; }
  };
  globalThis.document = {
    documentElement: { dataset: {} },
    body,
    activeElement: triggerBtn,
    createElement: makeEl,
    getElementById: () => null,
    querySelector: sel => {
      if (sel === "#caseModal") return bodyChildren.find(el => el.id === "caseModal") || null;
      return null;
    }
  };

  let confirmed = false;
  const dlg = dialog("Confirm?", "Proceed", "Yes", () => { confirmed = true; });
  assert.equal(dlg.tagName, "DIALOG");
  assert.equal(dlg.className, "modal-dialog");
  assert.equal(dlg.showModalCalls, 1);
  assert.equal(dlg.open, true);
  assert.doesNotMatch(dlg.innerHTML, /role="dialog"/);
  dlg.close();
  assert.equal(dlg.isConnected, false);
  assert.equal(confirmed, false);
  assert.equal(focused, triggerBtn);

  const help = helpDialog();
  assert.equal(help.tagName, "DIALOG");
  assert.equal(help.showModalCalls, 1);
  help.close();

  const tip = examTipDialog({ title: "Tips", points: [{ badge: "1", heading: "H", body: "B" }] });
  assert.equal(tip.tagName, "DIALOG");
  assert.equal(tip.showModalCalls, 1);
  tip.close();

  const z = zoom('https://example.com/a.png" onerror="alert(1)');
  assert.equal(z.tagName, "DIALOG");
  assert.equal(z.showModalCalls, 1);
  assert.equal(z.children.length, 1);
  assert.equal(z.children[0].tagName, "IMG");
  assert.equal(z.children[0].src, 'https://example.com/a.png" onerror="alert(1)');
  assert.equal(z.innerHTML, "");
  z.close();

  const caseTopic = data.topics.find(tp => tp.kind === "case_study").n;
  S.mode = "study";
  S.exam = null;
  focused = null;
  openCaseModal(caseTopic);
  const caseDlg = bodyChildren.find(el => el.id === "caseModal");
  assert.ok(caseDlg);
  assert.equal(caseDlg.tagName, "DIALOG");
  assert.equal(caseDlg.className, "case-modal-dialog");
  assert.equal(caseDlg.showModalCalls, 1);
  assert.equal(body.classList.contains("has-case-modal"), true);
  assert.doesNotMatch(caseDlg.innerHTML, /role="dialog"/);
  renderCaseModal();
  assert.equal(caseDlg.showModalCalls, 1);
  closeCaseModal();
  assert.equal(S.caseModal, null);
  assert.equal(caseDlg.closeCalls, 1);
  assert.equal(caseDlg.isConnected, false);
  assert.equal(body.classList.contains("has-case-modal"), false);
  assert.equal(focused, triggerBtn);
});

test("study ALL view renders case study questions as normal flat cards with inline scenarios", () => {
  initLanguages(data);
  const caseQ = data.topics.find(tp => tp.kind === "case_study").questions[0];
  S.mode = "study";
  S.f.topic = "all";
  S.studyView = "list";
  const listHtml = viewStudy();
  assert.doesNotMatch(listHtml, /class="case-study"/);
  assert.match(listHtml, new RegExp(`id="rec-${caseQ.id}"[\\s\\S]*?class="gh-scenario"`));

  S.studyView = "focus";
  S.cur = caseQ.id;
  const focusHtml = viewStudy();
  assert.doesNotMatch(focusHtml, /class="case-study"/);
  assert.match(focusHtml, /class="gh-scenario"/);
});
