import { esc, clock } from "./exam/utils.js";
import { t, getLang } from "./languages.js";

// Scoring, study progress and the statistics view for the current question bank.
let examData = null;
let passScore = 70;

export function initStatistics(data) {
  examData = data;
  passScore = data.meta.pass_score;
}

export const getPassScore = () => passScore;
export const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
export const isPass = (c, total) => total > 0 && c * 100 >= passScore * total;

export function scorePctText(c, total) {
  if (!total) return "0";
  const raw = (c / total) * 100;
  if (c * 100 === passScore * total) return String(passScore);
  if (Math.abs(raw - passScore) < 1) {
    let s = raw.toFixed(1);
    if ((c * 100 < passScore * total && +s >= passScore) || (c * 100 > passScore * total && +s <= passScore)) {
      s = raw.toFixed(2);
      if (c * 100 < passScore * total && +s >= passScore) s = (Math.floor(raw * 100) / 100).toFixed(2);
    }
    return s;
  }
  return String(Math.round(raw));
}

export function statsOf(list, progress) {
  let done = 0, right = 0, flag = 0;
  list.forEach(q => {
    const r = progress[q.id];
    if (!r) return;
    if (r.ok === true || r.ok === false) { done++; if (r.ok) right++; }
    if (r.flag) flag++;
  });
  return { done, right, flag, total: list.length };
}

export function historyDate(at) {
  return new Date(at).toLocaleString(getLang() === "vi" ? "vi-VN" : "en-GB");
}

export function viewStats(questions, progress, history) {
  const L = getLang();
  const s = statsOf(questions, progress);
  const categoryRows = (examData.categories || []).map(cat => {
    const list = questions.filter(q => q.category === cat.id);
    if (!list.length) return "";
    const st = statsOf(list, progress);
    const title = cat.title[L] || cat.title.en;
    return `<tr><td>${esc(title)}</td><td class="num">${st.done}/${st.total}</td>
  <td class="num">${st.right}</td><td class="num">${st.done ? pct(st.right, st.done) + "%" : "—"}</td>
  <td><span class="sbar"><i style="width:${pct(st.right, st.total)}%;background:var(--ok)"></i><i style="width:${pct(st.done - st.right, st.total)}%;background:var(--bad)"></i></span></td></tr>`;
  }).join("");
  const rows = examData.topics.map(({ n, questions: topicQuestions }) => {
    const st = statsOf(topicQuestions, progress);
    return `<tr><td>${esc(t("topicN", n))}</td><td class="num">${st.done}/${st.total}</td>
  <td class="num">${st.right}</td><td class="num">${st.done ? pct(st.right, st.done) + "%" : "—"}</td>
  <td><span class="sbar"><i style="width:${pct(st.right, st.total)}%;background:var(--ok)"></i><i style="width:${pct(st.done - st.right, st.total)}%;background:var(--bad)"></i></span></td></tr>`;
  }).join("");
  const hist = history.length ? history.map((h, index) => {
    const when = historyDate(h.at);
    const review = h.detail?.length
      ? `<button type="button" class="btn sm" data-act="history-open" data-attempt="${index}"
          aria-label="${esc(t("histOpen") + " · " + when)}">${t("histOpen")}</button>`
      : `<span class="note">${t("histSummaryOnly")}</span>`;
    const c = Number.isFinite(+h.c) ? Math.max(0, Math.trunc(+h.c)) : 0;
    const tot = Number.isFinite(+h.t) ? Math.max(0, Math.trunc(+h.t)) : 0;
    const scoreTxt = tot > 0 ? scorePctText(c, tot) : (Number.isFinite(+h.pct) ? String(+h.pct) : "0");
    const secs = Number.isFinite(+h.secs) && +h.secs >= 0 ? Math.floor(+h.secs) : 0;
    return `<tr><td>${esc(when)}</td><td class="history-review">${review}</td>
   <td class="num">${esc(scoreTxt)}%</td><td class="num">${esc(`${c}/${tot}`)}</td><td class="num">${esc(clock(secs))}</td>
   <td class="history-scope">${esc(h.scope)}</td></tr>`;
  }).reverse().join("")
    : `<tr><td colspan="6" class="table-empty">${t("histEmpty")}</td></tr>`;

  return `<header class="head"><div><h2>${t("statsTitle")}</h2><p>${t("statsLead")}</p></div></header>
  <div class="panel"><div class="figs">
<div class="fig"><b>${s.done}/${s.total}</b><span class="lbl">${t("attempted")}</span></div>
<div class="fig"><b style="color:var(--ok)">${s.done ? pct(s.right, s.done) : 0}%</b><span class="lbl">${t("accuracy")}</span></div>
<div class="fig"><b style="color:var(--flag)">${s.flag}</b><span class="lbl">${t("flagged")}</span></div>
<div class="fig"><b>${history.length}</b><span class="lbl">${t("histTitle")}</span></div>
  </div></div>
  <div class="panel"><span class="lbl">${t("histTitle")}</span><div class="tw"><table><thead><tr>
<th>${t("colWhen")}</th><th>${t("histReview")}</th><th class="num">${t("colScore")}</th>
<th class="num">${t("colDetail")}</th><th class="num">${t("colDur")}</th><th class="history-scope">${t("colScope")}</th></tr></thead><tbody>${hist}</tbody></table></div></div>
  ${categoryRows ? `<div class="panel"><span class="lbl">${t("byCategory")}</span><div class="tw"><table><thead><tr>
<th>${t("colCategory")}</th><th class="num">${t("colDone")}</th><th class="num">${t("colRight")}</th>
<th class="num">${t("colAcc")}</th><th></th></tr></thead><tbody>${categoryRows}</tbody></table></div></div>` : ""}
  <div class="panel"><span class="lbl">${t("byTopic")}</span><div class="tw"><table><thead><tr>
<th>${t("colTopic")}</th><th class="num">${t("colDone")}</th><th class="num">${t("colRight")}</th>
<th class="num">${t("colAcc")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
