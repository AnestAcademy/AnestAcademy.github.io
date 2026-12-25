import { t, tx, getLang, isFromPracticeCert } from "../languages.js";
import { esc, strip, safeHTML } from "./utils.js";
import { DATA, CASE_TOPICS, scenarioClosed } from "./state.js";
import { dragBoardHTML } from "./drag-drop.js";

/* ============================================================
   LOGIC THEO DẠNG CÂU
   ============================================================ */
export function blankAnswer(q) {
  if (q.type === "mcq") return [];
  if (q.type === "yesno") return q.rows.map(() => null);
  return q.blanks.map(() => null);
}

export function answeredCount(q, a) {
  if (q.type === "mcq") return (a || []).length;
  return (a || []).filter(v => v !== null && v !== undefined).length;
}

export function totalParts(q) {
  if (q.type === "mcq") return q.answer.length;
  if (q.type === "yesno") return q.rows.length;
  return q.blanks.length;
}

export function isComplete(q, a) {
  return answeredCount(q, a) >= totalParts(q);
}

export function isCorrect(q, a) {
  if (!a) return false;
  if (q.type === "mcq")
    return a.length === q.answer.length && q.answer.every(id => a.includes(id));
  if (q.type === "yesno") return q.rows.every((r, i) => a[i] === r.a);
  return q.blanks.every((b, i) => a[i] === b.a);
}

export function correctAnswer(q) {
  return q.type === "mcq" ? q.answer : (q.rows || q.blanks).map(row => row.a);
}

export function answerFeedback(q, given, ok) {
  if (ok === null) return { tone: "", label: t("verdictNone") };
  const answered = answeredCount(q, given) > 0;
  const tone = ok ? "ok" : answered ? "bad" : "";
  const total = totalParts(q);
  if (total === 1) {
    return { tone, label: t(ok ? "verdictOk" : answered ? "verdictBad" : "fBlank") };
  }
  const correct = correctAnswer(q).filter((id, i) =>
    q.type === "mcq" ? given?.includes(id) : given?.[i] === id).length;
  return { tone: correct > 0 && correct < total ? "partial" : tone, label: t("verdictParts", correct, total) };
}

export function stampHTML(q) {
  if (q.type === "mcq" || q.type === "yesno") return "";
  const showIdx = q.blanks.length > 1;
  const items = q.blanks.map((b, i) =>
    `<span class="ans-chip">${showIdx ? `<span class="ans-n">[${i + 1}]</span>` : ""}<span class="ans-val">${esc(strip(b.opts[b.a].en))}</span></span>`
  ).join("");
  return `<div class="stamp txt"><span class="t">${t("ansTitle")}</span><span class="v">${items}</span></div>`;
}

/* ---------- thân câu hỏi (dùng chung cho ôn tập / thi / xem lại) ---------- */
export function dropdownHTML(blank, index, value, done, actionAttr, placeholder = "— —") {
  const label = esc(strip(blank.label.en));
  return `<label class="sel ${value != null ? "on" : ""}">
<select ${actionAttr} data-i="${index}" ${done ? "disabled" : ""} aria-label="${label}">
  <option value="">${esc(placeholder)}</option>
  ${blank.order.map(id => `<option value="${esc(id)}" ${value === id ? "selected" : ""}>${esc(strip(blank.opts[id].en))}</option>`).join("")}
</select><span class="cap"></span>
  </label>`;
}

export function codeFrameHTML(q, renderSlot) {
  const code = q.code.map(piece => {
    if (typeof piece === "string") return esc(piece);
    return renderSlot(q.blanks[piece], piece);
  }).join("");
  return `<div class="gh-code-frame"><pre class="gh-code"><code>${code}</code></pre></div>`;
}

export function codeDropdownHTML(q, answers, done, actionAttr) {
  return codeFrameHTML(q, (blank, slot) => {
    const value = answers?.[slot];
    const control = dropdownHTML(blank, slot, value, done, actionAttr, `[${slot + 1}] —`);
    return `<span class="blank gh-code-slot" data-right="${value === blank.a ? 1 : 0}">${control}</span>`;
  });
}

export function sentenceDropdownHTML(q, answers, done, actionAttr) {
  const allRight = q.blanks.every((b, i) => answers?.[i] === b.a);
  const content = q.sentence.map(piece => {
    if (typeof piece === "string") return esc(piece);
    const blank = q.blanks[piece];
    const value = answers?.[piece];
    const right = value !== null && value === blank.a;
    const control = dropdownHTML(blank, piece, value, done, actionAttr, t("dropPlaceholder"));
    return `<span class="blank inline-slot" data-right="${right ? 1 : 0}">${control}</span>`;
  }).join("");
  const ansLines = q.blanks.map((b, i) => {
    const v = answers ? answers[i] : null;
    const right = v !== null && v === b.a;
    if (right) return "";
    return `<span class="ansline bad">${t("ansTitle")}: ${answerText(b)}</span>`;
  }).join("");
  return `<div class="inline-sentence-box" data-right="${allRight ? 1 : 0}"><p class="inline-sentence">${content}</p>${ansLines}</div>`;
}

export function answerText(blank) {
  const answer = blank.opts[blank.a];
  return esc(strip(answer.en)) + (getLang() === "vi" && answer.vi ? ` — ${esc(strip(answer.vi))}` : "");
}

export function optionLetter(index) {
  return String.fromCharCode(65 + index);
}

export function bodyHTML(q, a, done, act) {
  const P = act ? `data-act="${act}"` : "";
  if (q.type === "mcq") {
    return `<ul class="opts">` + q.options.map((o, idx) => {
      const right = q.answer.includes(o.k), pick = (a || []).includes(o.k);
      const dk = optionLetter(idx);
      return `<li><button class="opt" ${P} data-k="${esc(o.k)}" data-dk="${dk}" data-right="${right ? 1 : 0}" data-pick="${pick ? 1 : 0}"
      ${done ? 'aria-disabled="true"' : ""}>
    <span class="k">${dk}</span><span class="tx">${tx(o.t)}</span>
    <span class="mk mk-you">${t("markYou")}</span><span class="mk mk-ok">${t("markOk")}</span>
  </button></li>`;
    }).join("") + `</ul>`;
  }
  if (q.type === "yesno") {
    const grp = act || "rev";
    return `<ul class="ynlist">` + q.rows.map((r, i) => {
      const v = a ? a[i] : null;
      const right = v !== null && v === r.a;
      const nm = esc(`yn-${grp}-${q.id}-${i}`);
      return `<li class="yn" data-right="${right ? 1 : 0}">
    <div class="ynt">${tx(r.t)}</div>
    <div class="ynb" role="radiogroup">
      <label class="ynr" data-correct="${r.a === "Y" ? 1 : 0}" data-pick="${v === "Y" ? 1 : 0}">
        <input type="radio" name="${nm}" ${P} data-i="${i}" data-v="Y" value="Y" ${v === "Y" ? "checked" : ""} ${done ? "disabled" : ""}>
        <span>${t("yes")}</span>
      </label>
      <label class="ynr" data-correct="${r.a === "N" ? 1 : 0}" data-pick="${v === "N" ? 1 : 0}">
        <input type="radio" name="${nm}" ${P} data-i="${i}" data-v="N" value="N" ${v === "N" ? "checked" : ""} ${done ? "disabled" : ""}>
        <span>${t("no")}</span>
      </label>
    </div></li>`;
    }).join("") + `</ul>`;
  }
  if (q.dragAnswer) return dragBoardHTML(q, a, done, act);
  if (q.code) return codeDropdownHTML(q, a, done, P);
  if (q.sentence) return sentenceDropdownHTML(q, a, done, P);
  return `<div class="blanks">` + q.blanks.map((b, i) => {
    const v = a ? a[i] : null;
    const right = v !== null && v === b.a;
    return `<div class="blank" data-right="${right ? 1 : 0}">
  ${b.label ? `<span class="blabel">${tx(b.label)}</span>` : ""}
  ${dropdownHTML(b, i, v, done, P, t("dropPlaceholder"))}
  <span class="ansline ${right ? "ok" : "bad"}">${t("ansTitle")}: ${answerText(b)}</span>
</div>`;
  }).join("") + `</div>`;
}

/* ---------- khối giải thích ---------- */
function hasAnswerDetails(q) {
  const e = q.explain || {};
  return Boolean(q.source?.url || e.key || e.elim?.length || e.text || e.memoryTip ||
    e.questionAnalysis || e.relatedKnowledge || e.rec || e.references?.length || e.citation ||
    e.optionAnalysis?.some(({ option_id }) => q.options?.some(option => option.k === option_id)));
}

export function answerDetailsBodyHTML(q) {
  const fromPracticeCert = isFromPracticeCert();
  const e = q.explain || {};
  const keywords = e.key ? [safeHTML(e.key)] : [];
  const elimination = [];
  const analyses = e.optionAnalysis || [];
  const displayedOptions = q.options || [];
  const useLetters = DATA.meta.code === "CCDV-P";
  const orderedAnalyses = useLetters ? displayedOptions
    .map(option => analyses.find(item => item.option_id === option.k)).filter(Boolean) : analyses;
  for (const { option_id, reason } of orderedAnalyses) {
    const i = displayedOptions.findIndex(option => option.k === option_id);
    if (i < 0) continue;
    const prefix = useLetters ? optionLetter(i) + ". " : "";
    const line = `<strong>${prefix}${safeHTML(displayedOptions[i].t.en)}</strong> — ${safeHTML(reason)}`;
    if (q.answer?.includes(option_id)) keywords.push(line);
    else elimination.push(line);
  }
  elimination.push(...(e.elim || []).map(safeHTML));
  const two = keywords.length > 0 && elimination.length > 0;
  const extraSections = [
    e.memoryTip && `<strong>${t("secTip")}</strong><br>${safeHTML(e.memoryTip)}`,
    e.questionAnalysis && `<strong>${t("secAsk")}</strong><br>${safeHTML(e.questionAnalysis)}`,
    e.relatedKnowledge && `<strong>${t("secRelated")}</strong><br>${safeHTML(e.relatedKnowledge)}`
  ];
  const recommendation = e.rec ? `<b>${t("recLabel")}</b> ${safeHTML(e.rec)}` : "";
  const body = [e.text ? safeHTML(e.text) : "", ...extraSections, fromPracticeCert ? "" : recommendation].filter(Boolean).join("<br><br>");
  const explanation = body
    ? `<div class="explanation-text"><h4 class="sech">${t("secExp")}</h4><p class="prose">${body}</p></div>` : "";
  let secs = fromPracticeCert ? explanation : "";
  if (keywords.length) secs += `<div><h4 class="sech">${t("secKey")}</h4><p class="prose">${keywords.join("<br>")}</p></div>`;
  if (elimination.length)
    secs += `<div><h4 class="sech">${t("secElim")}</h4><ul class="elim">${elimination.map(x => `<li>${x}</li>`).join("")}</ul></div>`;
  if (!fromPracticeCert) secs += explanation;
  if (fromPracticeCert && recommendation) secs += `<div class="explanation-text"><p class="prose">${recommendation}</p></div>`;
  const refs = e.references || [];
  const sourceUrl = q.source?.url;
  const links = (sourceUrl && !refs.some(ref => ref.url === sourceUrl)
    ? [{ url: sourceUrl, title: t("questionSource") }, ...refs] : refs).map(ref =>
    `<a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">${esc(ref.title)}</a>`);
  if (e.citation) links.push(esc(e.citation));
  return `<div class="answer-details-body">
  ${secs ? `<div class="revgrid ${two ? "two" : ""}">${secs}</div>` : ""}
  ${links.length ? `<p class="cite">${t("source")}: ${links.join(" · ")}</p>` : ""}
</div>`;
}

export function revealHTML(q, verdict, { showStamp = true, lazyDetails = false } = {}) {
  const details = hasAnswerDetails(q) ? `<details class="answer-details"${lazyDetails ? " data-lazy-answer" : ""}>
<summary class="btn sm answer-details-toggle">
  <span class="details-show">${t("showDetails")}</span>
  <span class="details-hide">${t("hideDetails")}</span>
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/></svg>
</summary>
${lazyDetails ? "" : answerDetailsBodyHTML(q)}
  </details>` : "";
  const top = `${showStamp ? stampHTML(q) : ""}${verdict || ""}`;
  if (!top && !details) return "";
  return `<div class="rev">
${top ? `<div class="revtop">${top}</div>` : ""}
${details}
  </div>`;
}

/* ---------- ghi nhận câu trả lời ---------- */
export function applyAnswer(q, a, el) {
  if (q.type === "mcq") {
    const k = el.dataset.k;
    if (q.answer.length > 1) {
      const i = a.indexOf(k);
      if (i >= 0) a.splice(i, 1);
      else { if (a.length >= q.answer.length) a.shift(); a.push(k); }
    } else { a.length = 0; if (!el.dataset.was) a.push(k); }
  } else if (q.type === "yesno") {
    const i = +el.dataset.i;
    a[i] = el.dataset.v;
  } else {
    const i = +el.dataset.i;
    a[i] = el.value || null;
  }
}

export function typeTag(q) {
  if (q.type === "yesno") return `<span class="tag multi">${t("tYesno")}</span>`;
  if (q.type === "dropdown") return `<span class="tag multi">${t(q.dragAnswer ? "dragTag" : "tDrop")}</span>`;
  if (q.multi) return `<span class="tag multi">${t("multi", q.answer.length)}</span>`;
  return "";
}

export function questionImageHTML(image) {
  return `<img class="qimg" data-img-key="${esc(image.asset_id)}" src="${esc(DATA.assets[image.asset_id])}" alt="${esc(image.alt)}" loading="lazy" data-zoom>`;
}

const BLOCK_HTML_RE = /<(?:p|h[1-6]|ul|ol|div|pre|table|blockquote|hr)\b/i;

export function scenarioBlocksHTML(q) {
  if (!q.scenario) return "";
  const L = getLang();
  const renderBlock = block => {
    if (block.type === "image") return questionImageHTML(block);
    const html = tx(block.text);
    if (block.type === "heading") return `<div class="gh-scenario-body"><h3>${html}</h3></div>`;
    if (block.type === "code") return `<div class="gh-scenario-body"><pre><code>${esc(block.text[L] || block.text.en)}</code></pre></div>`;
    return BLOCK_HTML_RE.test(html)
      ? `<div class="gh-scenario-body">${html}</div>`
      : `<p class="stem">${html}</p>`;
  };
  return q.scenario.map(renderBlock).join("");
}

export function scenarioHTML(q, key = q.id, title = t("scenario")) {
  if (!q.scenario) return "";
  const isOpen = !scenarioClosed.has(key);
  return `<div class="gh-scenario" data-scenario-id="${esc(key)}" data-open="${isOpen ? 1 : 0}">
<button type="button" class="gh-scenario-toggle" data-scenario-toggle="${esc(key)}" aria-expanded="${isOpen}">
  <span>${esc(title)}</span>
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/></svg>
</button>
<div class="gh-scenario-panel"${isOpen ? "" : " inert"}>
  <div class="gh-scenario-content">
    <div class="gh-scenario-inner">${scenarioBlocksHTML(q)}</div>
  </div>
</div>
  </div>`;
}

export function isSplitCase(q) {
  return CASE_TOPICS.has(q.topic) && !!q.scenario;
}

export function promptHTML(q, { inlineScenario = false } = {}) {
  const scenario = (!inlineScenario && isSplitCase(q)) ? "" : scenarioHTML(q);
  const instructions = q.instructions ? `<p class="note">${tx(q.instructions)}</p>` : "";
  const stem = tx(q.stem);
  const stemTag = BLOCK_HTML_RE.test(stem) ? "div" : "p";
  return `${scenario}<${stemTag} class="stem">${stem}</${stemTag}>${instructions}${q.images.map(questionImageHTML).join("")}`;
}
