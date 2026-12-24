import { t } from "../languages.js";
import { pct, getPassScore, isPass, scorePctText, historyDate } from "../statistics.js";
import { $, esc, pad2, clock, shuffle, toast } from "./utils.js";
import {
  ALL, BY_ID, TOPICS, CATEGORY_FILTERS, TYPES, TYPE_INFO,
  EXAM_STATUSES, SOURCES, PROGRESS_VERSION, S,
  defaultExam, rec, typeOf, categoryTitle, matchesCategory, store, ownsExam
} from "./state.js";
import {
  blankAnswer, answeredCount, isComplete, isCorrect, correctAnswer,
  answerFeedback, bodyHTML, revealHTML, typeTag, isSplitCase, promptHTML
} from "./question.js";
import {
  isValidAnswer, valuesByRow, encodeAnswer, decodeAnswer,
  restoreQuestionOrder, editExam
} from "./storage.js";
import { renderAll, caseStudyHTML, renderCaseGroups, setDrawer } from "./study.js";

/* ============================================================
   THI THỬ
   ============================================================ */
export function examTopics(cfg) {
  const chosen = cfg.topic == null || cfg.topic === "all" ? TOPICS
    : Array.isArray(cfg.topic) ? cfg.topic : [cfg.topic];
  return TOPICS.filter(n => chosen.some(value => value === n || (typeof value === "string" && Number(value) === n)));
}

export function examScopeHTML(cfg) {
  const selected = examTopics(cfg);
  const all = selected.length === TOPICS.length;
  return `<fieldset class="exam-scope"><legend class="lbl">${t("fScope")}</legend>
<label class="scope-choice"><input type="checkbox" data-exam-all ${all ? "checked" : ""}>
  <span>${t("allTopics")}</span></label>
<div class="scope-options">${TOPICS.map(n => `<label class="scope-choice">
  <input type="checkbox" data-exam-topic="${n}" ${selected.includes(n) ? "checked" : ""}>
  <span>${esc(t("topicN", n))}</span><span class="count">${ALL.filter(q => q.topic === n).length}</span>
</label>`).join("")}</div>
  </fieldset>`;
}

export function matchesExamSource(q, src) {
  if (src === "wrong") return S.p[q.id]?.ok === false;
  if (src === "flag") return !!S.p[q.id]?.flag;
  return typeOf(q) === src;
}

export function examSources(cfg) {
  const chosen = Array.isArray(cfg.source) ? cfg.source : [cfg.source];
  return SOURCES.filter(s => chosen.includes(s));
}

export function examCriteria(cfg) {
  const selected = examSources(cfg);
  return {
    selected,
    statuses: EXAM_STATUSES.filter(status => selected.includes(status)),
    types: TYPES.filter(type => selected.includes(type))
  };
}

export function examSourceHTML(cfg) {
  const { selected, statuses, types } = examCriteria(cfg);
  const topics = examTopics(cfg);
  const inTopics = ALL.filter(q => topics.includes(q.topic) && matchesCategory(q, cfg.category));
  const statusPool = inTopics.filter(q => !types.length || types.includes(typeOf(q)));
  const typePool = inTopics.filter(q => !statuses.length || statuses.some(s => matchesExamSource(q, s)));
  const option = (value, label, pool) => `<label class="scope-choice">
  <input type="checkbox" data-exam-source="${value}" ${selected.includes(value) ? "checked" : ""}>
  <span>${esc(label)}</span><span class="count">${pool.filter(q => matchesExamSource(q, value)).length}</span>
</label>`;
  return `<fieldset class="exam-scope"><legend class="lbl">${t("fSource")}</legend>
<label class="scope-choice"><input type="checkbox" data-exam-source-all ${selected.length ? "" : "checked"}>
  <span>${t("srcAll")}</span><span class="count">${inTopics.length}</span></label>
<div class="scope-options">
  <span class="lbl">${t("lStatus")}</span>
  ${option("wrong", t("srcWrong"), statusPool)}${option("flag", t("srcFlag"), statusPool)}
  <span class="lbl">${t("lType")}</span>
  ${TYPES.map(type => option(type, t(TYPE_INFO[type].label), typePool)).join("")}
</div>
  </fieldset>`;
}

export function examPool(cfg) {
  const topics = examTopics(cfg);
  const { statuses, types } = examCriteria(cfg);
  return ALL.filter(q => topics.includes(q.topic) &&
    matchesCategory(q, cfg.category) &&
    (!statuses.length || statuses.some(status => matchesExamSource(q, status))) &&
    (!types.length || types.includes(typeOf(q))));
}

export function viewExam() {
  const e = S.exam;
  if (!e || e.phase === "setup") return examSetup();
  if (e.phase === "run") return examRun();
  return examResult(e.result);
}

export function selectHTML(name, cur, opts, attribute = `data-cfg="${opts.key}"`) {
  return `<label class="fldw"><span class="lbl">${name}</span>
<span class="sel"><select ${attribute}>${opts.items.map(([v, lab]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(lab)}</option>`).join("")
    }</select><span class="cap"></span></span></label>`;
}

export function categorySelectHTML(current, attribute) {
  return selectHTML(t("lCategories"), current, {
    key: "category",
    items: [["all", t("allCategories")], ...CATEGORY_FILTERS.map(category => [category.id, categoryTitle(category)])]
  }, attribute);
}

export function examSetup() {
  if (!S.exam) S.exam = defaultExam();
  const cfg = S.exam.cfg;
  const n = examPool(cfg).length;
  const drawn = n ? Math.max(1, Math.min(+cfg.count || 1, n)) : 0;
  return `<header class="head"><div><h2>${t("examSetup")}</h2><p>${t("examLead")}</p></div></header>
  <div class="panel">
<div class="grid2">
  ${examSourceHTML(cfg)}
  ${examScopeHTML(cfg)}
  ${CATEGORY_FILTERS.length ? categorySelectHTML(cfg.category) : ""}
  <label class="fldw"><span class="lbl">${t("fCount")}</span>
    <input class="fld" type="number" data-cfg="count" min="1" max="${Math.max(1, n)}" value="${drawn || 1}"></label>
  <label class="fldw"><span class="lbl">${t("fTime")}</span>
    <input class="fld" type="number" data-cfg="mins" min="0" value="${cfg.mins}"></label>
  ${selectHTML(t("fShuffle"), cfg.shuffle, { key: "shuffle", items: [["yes", t("optYes")], ["no", t("optNo")]] })}
</div>
<p class="note" id="poolInfo">${n ? t("poolInfo", n, drawn) : t("notEnough")}</p>
<button class="btn solid" data-act="start" ${n ? "" : "disabled"}>${t("start")}</button>
  </div>`;
}

export function discardButton() {
  return ownsExam() ? `<button type="button" class="btn danger" data-act="discard">${t("discard")}</button>` : "";
}

export function examRun() {
  const e = S.exam, q = e.list[e.pos];
  const a = e.answers[e.pos] || blankAnswer(q);
  const card = `<article class="rec" data-done="0">
<div class="rechead"><span class="idx">${pad2(e.pos + 1)}</span>
  <div class="tags"><span class="tag">${esc(t("topicN", q.topic))}</span>${typeTag(q)}${e.flags[e.pos] ? `<span class="tag flag">${t("flag")}</span>` : ""}</div></div>
${promptHTML(q)}
<div class="qbody">${bodyHTML(q, a, false, "eans")}</div>
<div class="bar">
  <button class="btn" data-act="eprev" ${e.pos ? "" : "disabled"}>← ${t("prev")}</button>
  <button class="btn" data-act="enext" ${e.pos < e.list.length - 1 ? "" : "disabled"}>${t("next")} →</button>
  <span class="grow"></span>
  <button class="btn" data-act="eflag">${e.flags[e.pos] ? t("unflag") : t("flag")}</button>
  <button class="btn solid" data-act="esubmit">${t("submit")}</button>
</div>
  </article>`;
  const paper = isSplitCase(q) ? caseStudyHTML(q, card, "exam") : card;
  const viewer = !ownsExam();
  return `<header class="head exam-head">
  <div class="exam-position"><h2>${t("examRun")}</h2><p>${t("qPos", e.pos + 1, e.list.length)}</p></div>
  <div class="exam-actions">
    <span class="btn exam-clock">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5"/><path d="M8 4v4l2.5 1.5"/>
      </svg>
      <span class="timer" id="timerHead" role="timer" aria-label="${t("timeLeft")}"></span>
    </span>
    ${discardButton()}
  </div>
</header>
${viewer ? `<div class="panel exam-viewer">
  <p role="status">${t(e.viewOnly ? "viewOnlyNotice" : "otherTab")}</p>
  <div class="act"><button class="btn solid" data-act="takeover">${t("takeOver")}</button>
  ${e.viewOnly ? "" : `<button class="btn" data-act="view-only">${t("viewOnly")}</button>`}</div>
</div><fieldset class="readonly-paper" disabled>${paper}</fieldset>` : paper}`;
}

export function historyBackButton() {
  return `<button class="btn" data-act="history-back">← ${t("histTitle")}</button>`;
}

export function examResult(R, attempt = null) {
  const total = R.detail.length;
  const p = isPass(R.correct, total), C = 2 * Math.PI * 58;
  const rawPct = total ? (R.correct / total) * 100 : 0;
  const pctTxt = scorePctText(R.correct, total);
  const rows = TOPICS.map(n => {
    const d = R.detail.filter(x => x.q.topic === n);
    if (!d.length) return "";
    const c = d.filter(x => x.ok).length;
    return `<tr><td>${esc(t("topicN", n))}</td><td class="num">${d.length}</td><td class="num">${c}</td>
  <td class="num">${pct(c, d.length)}%</td>
  <td><span class="sbar"><i style="width:${pct(c, d.length)}%;background:var(--ok)"></i><i style="width:${pct(d.length - c, d.length)}%;background:var(--bad)"></i></span></td></tr>`;
  }).join("");
  const categoryRows = CATEGORY_FILTERS.map(cat => {
    const d = R.detail.filter(x => x.q.category === cat.id);
    if (!d.length) return "";
    const c = d.filter(x => x.ok).length;
    return `<tr><td>${esc(categoryTitle(cat))}</td><td class="num">${d.length}</td><td class="num">${c}</td>
  <td class="num">${pct(c, d.length)}%</td>
  <td><span class="sbar"><i style="width:${pct(c, d.length)}%;background:var(--ok)"></i><i style="width:${pct(d.length - c, d.length)}%;background:var(--bad)"></i></span></td></tr>`;
  }).join("");

  const shown = S.reviewWrongOnly ? R.detail.filter(x => !x.ok) : R.detail;
  const review = renderCaseGroups(shown.map(d => {
    const q = d.q;
    const { tone, label } = answerFeedback(q, d.given, d.ok);
    const verdict = `<span class="${tone ? "verdict " + tone : "note"}">${label}</span>`;
    const html = `<article class="rec" data-done="1">
  <div class="rechead"><span class="idx">${pad2(R.detail.indexOf(d) + 1)}</span>
    <div class="tags"><span class="tag">${esc(t("topicN", q.topic))}</span>${typeTag(q)}${d.flag ? `<span class="tag flag">${t("flagged")}</span>` : ""}</div></div>
  ${promptHTML(q)}
  <div class="qbody">${bodyHTML(q, d.given, true, null)}</div>
  ${revealHTML(q, verdict)}
</article>`;
    return { q, html };
  }), "review");

  const subtitle = attempt ? esc(historyDate(attempt.at)) + " · " : "";
  return `<header class="head"><div><h2 tabindex="-1">${t("resultTitle")}</h2><p>${subtitle}${t("passNote", getPassScore())}</p></div></header>
  <div class="panel"><div class="score">
<div class="ring"><svg width="132" height="132" viewBox="0 0 132 132">
  <circle cx="66" cy="66" r="58" fill="none" stroke="var(--rule)" stroke-width="9"/>
  <circle cx="66" cy="66" r="58" fill="none" stroke="${p ? "var(--ok)" : "var(--flag)"}" stroke-width="9"
          stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - rawPct / 100)}"/></svg>
  <div class="n"><b${pctTxt.includes(".") ? ' class="dec"' : ""}>${esc(pctTxt)}%</b><span>${t("scoreLbl")}</span></div></div>
<div class="score-details">
  <div class="result-h ${p ? "ok" : "bad"}">${p ? t("passed") : t("failed")}</div>
  <div class="figs">
    <div class="fig"><b style="color:var(--ok)">${R.correct}</b><span class="lbl">${t("fCorrect")}</span></div>
    <div class="fig"><b style="color:var(--bad)">${R.wrong}</b><span class="lbl">${t("fWrong")}</span></div>
    <div class="fig"><b>${R.blank}</b><span class="lbl">${t("fBlank")}</span></div>
    <div class="fig"><b>${clock(R.secs)}</b><span class="lbl">${t("fTime2")}</span></div>
  </div>
  <div class="act" style="margin-top:18px">
    ${attempt ? historyBackButton() : `<button class="btn solid" data-act="newexam">${t("retry")}</button>`}
    <button class="btn" data-act="togglewrong">${S.reviewWrongOnly ? t("reviewAll") : t("reviewWrong")}</button>
  </div></div></div></div>
  ${categoryRows ? `<div class="panel"><span class="lbl">${t("byCategory")}</span>
<div class="tw"><table><thead><tr><th>${t("colCategory")}</th><th class="num">${t("colDone")}</th>
<th class="num">${t("colRight")}</th><th class="num">${t("colAcc")}</th><th></th></tr></thead>
<tbody>${categoryRows}</tbody></table></div></div>` : ""}
  <div class="panel"><span class="lbl">${t("byTopic")}</span>
<div class="tw"><table><thead><tr><th>${t("colTopic")}</th><th class="num">${t("colDone")}</th>
<th class="num">${t("colRight")}</th><th class="num">${t("colAcc")}</th><th></th></tr></thead>
<tbody>${rows}</tbody></table></div></div>
  ${review}`;
}

export function buildExamResult(detail, secs) {
  const correct = detail.filter(item => item.ok).length;
  const blank = detail.filter(item => !answeredCount(item.q, item.given)).length;
  return { detail, correct, blank, wrong: detail.length - correct - blank, secs };
}

export function restoreHistoryQuestion(item) {
  const original = BY_ID[item.id];
  if (!original) return null;
  let q = restoreQuestionOrder(original, item.order);
  if (item.order !== undefined && q === original) return null;
  const key = decodeAnswer(q, item.key, PROGRESS_VERSION);
  if (q.type === "mcq" && Array.isArray(key) && key.length) q = { ...q, answer: key, multi: key.length > 1 };
  if (!isValidAnswer(q, key) || !isComplete(q, key)) return null;
  if (q.type === "yesno") q = { ...q, rows: q.rows.map((row, i) => ({ ...row, a: key[i] })) };
  if (q.type === "dropdown") q = { ...q, blanks: q.blanks.map((row, i) => ({ ...row, a: key[i] })) };
  const given = decodeAnswer(q, item.given, PROGRESS_VERSION);
  if (!isValidAnswer(q, given) || isCorrect(q, given) !== item.ok) return null;
  return { q, given, ok: item.ok, flag: item.flag === true };
}

export function viewHistoryAttempt() {
  const attempt = S.history[S.historyIndex];
  const detail = attempt?.detail?.map(restoreHistoryQuestion);
  if (detail?.every(Boolean)) {
    const R = buildExamResult(detail, attempt.secs);
    if (R.correct === attempt.c) return examResult(R, attempt);
  }
  return `<header class="head"><div><h2 tabindex="-1">${t("histTitle")}</h2></div></header>
  <div class="panel"><p class="note">${t("histUnavailable")}</p>${historyBackButton()}</div>`;
}

export function startExam() {
  if (S.exam?.phase !== "setup") return;
  return editExam(beginExam);
}

function beginExam() {
  const cfg = S.exam.cfg, pool = examPool(cfg);
  if (!pool.length) return false;
  const count = Math.max(1, Math.min(+cfg.count || 1, pool.length));
  const picked = shuffle(pool).slice(0, count);
  const order = {};
  const list = picked.map(q => {
    if (cfg.shuffle === "yes") {
      if (q.options) {
        const opts = shuffle(q.options);
        order[q.id] = opts.map(o => o.k);
        return Object.assign({}, q, { options: opts });
      }
      if (q.dragAnswer) {
        const dragAnswer = shuffle(q.dragAnswer);
        order[q.id] = dragAnswer;
        return Object.assign({}, q, { dragAnswer });
      }
      if (q.type === "dropdown") {
        const blankOrders = q.blanks.map(b => shuffle(b.order));
        order[q.id] = valuesByRow(q, blankOrders);
        return Object.assign({}, q, {
          blanks: q.blanks.map((b, bi) => Object.assign({}, b, { order: blankOrders[bi] }))
        });
      }
    }
    return q;
  });
  clearInterval(S.exam.timer);
  S.exam = {
    phase: "run", owner: store.tabId, list, order, answers: {}, flags: {}, pos: 0, started: Date.now(),
    duration: (+cfg.mins || 0) * 60, cfg, timer: null
  };
  syncExamTimer();
  renderAll();
  window.scrollTo({ top: 0 });
}

export function secondsLeft(e) {
  if (!e.duration) return null;
  const elapsed = Math.max(0, Date.now() - e.started) / 1000;
  return Math.max(0, Math.ceil(e.duration - elapsed));
}

export function submitIfExpired() {
  if (!ownsExam() || secondsLeft(S.exam) !== 0) return false;
  gradeExam(true);
  return true;
}

export function syncExamTimer() {
  const e = S.exam;
  if (e?.phase !== "run" || !e.duration || submitIfExpired()) return;
  renderExamClock();
  if (e.timer === null) e.timer = setInterval(tickTimer, 1000);
}

export function tickTimer() {
  const e = S.exam;
  if (e?.phase !== "run" || !e.duration || submitIfExpired()) return;
  renderExamClock();
}

export function renderExamClock() {
  if (S.mode !== "exam" || S.exam?.phase !== "run") return;
  const left = secondsLeft(S.exam);
  const txt = left === null ? "∞" : clock(left);
  ["timerOut", "timerHead"].forEach(id => {
    const n = document.getElementById(id);
    if (n) { n.textContent = txt; n.classList.toggle("low", left !== null && left < 60); }
  });
}

export function gradeExam(expired = false) {
  if (!ownsExam()) return;
  return editExam(() => {
    if (!ownsExam()) return false;
    finishExam();
    if (expired) toast(t("timeUp"));
  }, { finishing: true });
}

function finishExam() {
  const e = S.exam;
  if (!e || e.phase !== "run") return;
  clearInterval(e.timer);
  e.timer = null;
  const prompt = $("dialog[data-exam-action]");
  if (prompt) {
    prompt.dataset.silentClose = "1";
    if (prompt.open) prompt.close();
    prompt.remove();
  }
  const now = Date.now();
  const ended = e.duration ? Math.min(now, e.started + e.duration * 1000) : now;
  const secs = Math.max(0, Math.floor((ended - e.started) / 1000));
  const detail = e.list.map((q, i) => {
    const given = (e.answers[i] || blankAnswer(q)).slice();
    const filled = answeredCount(q, given) > 0;
    const ok = filled && isCorrect(q, given);
    const flag = !!e.flags[i];
    const r = rec(q.id);
    if (filled) {
      r.a = given.slice();
      r.done = 1;
      r.ok = ok;
      r.n = (r.n || 0) + 1;
      delete r.revealed;
    }
    if (flag) r.flag = 1;
    return { q, given, ok, flag };
  });
  const topics = examTopics(e.cfg);
  const topicScope = topics.length === TOPICS.length ? t("allTopics")
    : topics.map(n => t("topicN", n)).join(", ");
  const category = CATEGORY_FILTERS.find(category => category.id === e.cfg.category);
  const scope = category ? topicScope + " · " + categoryTitle(category) : topicScope;
  const total = e.list.length;
  e.result = buildExamResult(detail, secs);
  e.phase = "result";
  S.mode = "exam";
  S.reviewWrongOnly = false;
  if (document.body.dataset.drawer === "progress") setDrawer();
  S.history.push({
    at: new Date(ended).toISOString(), pct: +scorePctText(e.result.correct, total),
    c: e.result.correct, t: total, secs, scope,
    detail: detail.map(({ q, given, ok, flag }) => ({
      id: q.id, given: encodeAnswer(q, given), key: encodeAnswer(q, correctAnswer(q)),
      ok, ...(flag ? { flag } : {}), ...(e.order[q.id] ? { order: e.order[q.id] } : {})
    }))
  });
  renderAll();
  window.scrollTo({ top: 0 });
}
