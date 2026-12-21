// The loader initializes DATA and the shared language and statistics scripts first.
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ICON = {
  flag: '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1.6 1v12M1.6 1.6h8.8l-2 3.2 2 3.2H1.6z" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.5v8m0 0 3-3m-3 3-3-3M1.5 12.5h11" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  up: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 9.5v-8m0 0 3 3m-3-3-3 3M1.5 12.5h11" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  trash: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 3.5h10M5.5 3.5V2h3v1.5M3.2 3.5l.6 9h6.4l.6-9M6 6v4M8 6v4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grip: '<svg class="gh-drag-grip" viewBox="0 0 10 14" aria-hidden="true"><circle cx="3" cy="3" r="1.15"/><circle cx="7" cy="3" r="1.15"/><circle cx="3" cy="7" r="1.15"/><circle cx="7" cy="7" r="1.15"/><circle cx="3" cy="11" r="1.15"/><circle cx="7" cy="11" r="1.15"/></svg>'
};
const strip = s => String(s ?? "").replace(/<[^>]+>/g, " ");
const pad2 = n => String(n).padStart(2, "0");
const clock = s => `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- lưu trữ ---------- */
const KEY = "examtrainer." + DATA.meta.code;
const store = (() => {
  let persistent = true, snapshot = null;
  try {
    // Quota can prevent new writes while the previous progress is still readable.
    snapshot = localStorage.getItem(KEY);
    const probe = KEY + ".probe";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
  } catch { persistent = false; }
  return {
    get ok() { return persistent; },
    get() { return snapshot; },
    set(value) {
      snapshot = value;
      if (!persistent) return;
      try { localStorage.setItem(KEY, value); } catch { persistent = false; }
    },
    clear() {
      snapshot = null;
      try { localStorage.removeItem(KEY); } catch { persistent = false; }
    }
  };
})();

const THEME_KEY = "examtrainer.theme";
function initialTheme() {
  try {
    const shared = localStorage.getItem(THEME_KEY) || localStorage.getItem("examtrainer.index.theme");
    if (shared === "light" || shared === "dark") return shared;
    const saved = JSON.parse(store.get() || "{}").theme;
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Storage may be blocked or contain invalid progress. */ }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

document.documentElement.dataset.theme = initialTheme();
document.documentElement.dataset.exam = DATA.meta.code;
document.getElementById("appBoot")?.remove();

// Shared page shell. Install it before binding controls or restoring a saved exam.
document.body.insertAdjacentHTML("afterbegin", `
  <header class="top">
    <div class="mark">
      <a class="brand" href="./index.html" aria-label="ANEST — về trang chủ" title="Về trang chủ ANEST">
        <span class="brand-mark" aria-hidden="true"></span>
      </a>
      <span class="w" id="markCode">EXAM</span>
    </div>
    <button class="icb railtoggle" id="railToggle" aria-expanded="false" aria-controls="filterPanel" aria-label="Bộ lọc"
      title="Bộ lọc">≡</button>
    <div class="seg" role="group" aria-label="Chế độ">
      <button data-mode="study" aria-pressed="true" data-t="mStudy">Ôn tập</button>
      <button data-mode="exam" aria-pressed="false" data-t="mExam">Thi thử</button>
      <button data-mode="stats" aria-pressed="false" data-t="mStats">Thống kê</button>
    </div>
    <div class="seg top-view-seg" id="studyViewSeg" role="group" aria-label="Chế độ hiển thị">
      <button type="button" data-study-view="list" aria-pressed="true" data-t="viewList">Danh sách</button>
      <button type="button" data-study-view="focus" aria-pressed="false" data-t="viewFocus">Tập trung</button>
    </div>
    <button class="icb progress-toggle" id="progressToggle" type="button" aria-expanded="false"
      aria-controls="progressPanel" aria-label="Tiến độ ôn tập · Bảng câu" title="Tiến độ ôn tập · Bảng câu">
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <rect x="2.5" y="2.5" width="5" height="5" rx="1"></rect>
        <rect x="10.5" y="2.5" width="5" height="5" rx="1"></rect>
        <rect x="2.5" y="10.5" width="5" height="5" rx="1"></rect>
        <rect x="10.5" y="10.5" width="5" height="5" rx="1"></rect>
      </svg>
    </button>
    <span class="grow"></span>
    <div class="right">
      <div class="seg mini" role="group" aria-label="Ngôn ngữ giao diện">
        <button data-lang="vi" aria-pressed="true">VI</button>
        <button data-lang="en" aria-pressed="false">EN</button>
      </div>
      <button class="icb" id="helpBtn" title="Phím tắt" aria-label="Phím tắt">?</button>
      <button class="icb" id="themeBtn" title="Giao diện sáng/tối" aria-label="Giao diện sáng/tối"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 2a6 6 0 0 0 0 12z" fill="currentColor"/></svg></button>
    </div>
  </header>

  <div class="drawer-backdrop" id="drawerBackdrop" aria-hidden="true"></div>
  <div class="app">
    <nav class="rail" aria-label="Bộ lọc">
      <div class="rail-in" id="filterPanel">
        <button class="icb drawer-close" id="railClose" type="button">
          <span aria-hidden="true">×</span><span class="sr" data-t="close">Đóng</span>
        </button>
        <div class="stack">
          <div class="blk">
            <span class="lbl" data-t="lStatus">Trạng thái</span>
            <div class="slist" id="fStatus"></div>
          </div>
          <div class="blk" id="fTypeBlk">
            <span class="lbl" data-t="lType">Dạng câu</span>
            <div class="slist" id="fType"></div>
          </div>
          <div class="blk hide" id="fCategoryBlk"></div>
          <div class="blk">
            <span class="lbl" data-t="lTopics">Chủ đề &amp; mức thuộc bài</span>
            <div class="tlist" id="fTopics"></div>
          </div>
          <div class="blk">
            <span class="lbl" data-t="lData">Dữ liệu học</span>
            <div class="vlist">
              <button class="vrow" id="btnExport"><span class="ic" data-icon="down"></span><span data-t="bExport">Xuất
                  tiến độ</span></button>
              <button class="vrow" id="btnImport"><span class="ic" data-icon="up"></span><span data-t="bImport">Nhập
                  tiến độ</span></button>
              <button class="vrow danger" id="btnReset"><span class="ic" data-icon="trash"></span><span
                  data-t="bReset">Xoá hết</span></button>
            </div>
            <p class="note" id="storeNote" role="status" style="margin-top:8px"></p>
          </div>
        </div>
      </div>
    </nav>

    <aside class="aside" aria-label="Phiên làm bài">
      <div class="aside-in" id="progressPanel">
        <button class="icb drawer-close" id="progressClose" type="button">
          <span aria-hidden="true">×</span><span class="sr" data-t="close">Đóng</span>
        </button>
        <div class="stack" id="asideBody"></div>
      </div>
    </aside>

    <main class="main">
      <div class="paper">
        <div class="sheet" id="view"></div>
      </div>
    </main>
  </div>

  <input type="file" id="fileIn" accept="application/json,.json" class="hide">
`);

/* ---------- dữ liệu phẳng ---------- */
const ALL = [], BY_ID = Object.create(null);
DATA.topics.forEach(tp => tp.questions.forEach(q => {
  q.idx = ALL.length + 1;
  ALL.push(q); BY_ID[q.id] = q;
}));
const TOPICS = DATA.topics.map(d => d.n);
const CATEGORY_FILTERS = DATA.categories || [];
const categoryTitle = category => category.title[L] || category.title.en;
const CASE_TOPICS = new Set(
  DATA.topics.filter(topic => topic.kind === "case_study").map(topic => topic.n));
const typeOf = q => (q.type === "dropdown" && q.dragAnswer) ? "drag" : q.type;
const TYPE_INFO = {
  mcq: { label: "kMcq", mark: "m-mcq" },
  yesno: { label: "kYesno", mark: "m-yesno" },
  dropdown: { label: "kDrop", mark: "m-drop" },
  drag: { label: "kDrag", mark: "m-drag" }
};
const TYPES = Object.keys(TYPE_INFO).filter(k => ALL.some(q => typeOf(q) === k));
/* ============================================================
   LOGIC THEO DẠNG CÂU
   ============================================================ */
function blankAnswer(q) {
  if (q.type === "mcq") return [];
  if (q.type === "yesno") return q.rows.map(() => null);
  return q.blanks.map(() => null);
}
function answeredCount(q, a) {
  if (q.type === "mcq") return (a || []).length;
  return (a || []).filter(v => v !== null && v !== undefined).length;
}
function totalParts(q) {
  if (q.type === "mcq") return q.answer.length;
  if (q.type === "yesno") return q.rows.length;
  return q.blanks.length;
}
function isComplete(q, a) { return answeredCount(q, a) >= totalParts(q); }
function isCorrect(q, a) {
  if (!a) return false;
  if (q.type === "mcq")
    return a.length === q.answer.length && q.answer.every(id => a.includes(id));
  if (q.type === "yesno") return q.rows.every((r, i) => a[i] === r.a);
  return q.blanks.every((b, i) => a[i] === b.a);
}

function correctAnswer(q) {
  return q.type === "mcq" ? q.answer : (q.rows || q.blanks).map(row => row.a);
}

function answerFeedback(q, given, ok) {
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

function stampHTML(q) {
  if (q.type === "mcq" || q.type === "yesno") return "";
  const showIdx = q.blanks.length > 1;
  const items = q.blanks.map((b, i) =>
    `<span class="ans-chip">${showIdx ? `<span class="ans-n">[${i + 1}]</span>` : ""}<span class="ans-val">${strip(b.opts[b.a].en)}</span></span>`
  ).join("");
  return `<div class="stamp txt"><span class="t">${t("ansTitle")}</span><span class="v">${items}</span></div>`;
}

/* ---------- thân câu hỏi (dùng chung cho ôn tập / thi / xem lại) ---------- */
function dropdownHTML(blank, index, value, done, actionAttr, placeholder = "— —") {
  const label = strip(blank.label.en).replace(/"/g, "&quot;");
  return `<label class="sel ${value != null ? "on" : ""}">
<select ${actionAttr} data-i="${index}" ${done ? "disabled" : ""} aria-label="${label}">
  <option value="">${placeholder}</option>
  ${blank.order.map(id => `<option value="${id}" ${value === id ? "selected" : ""}>${blank.opts[id].en}</option>`).join("")}
</select><span class="cap"></span>
  </label>`;
}

function codeFrameHTML(q, renderSlot) {
  const code = q.code.map(piece => {
    if (typeof piece === "string") return esc(piece);
    return renderSlot(q.blanks[piece], piece);
  }).join("");
  return `<div class="gh-code-frame"><pre class="gh-code"><code>${code}</code></pre></div>`;
}

function codeDropdownHTML(q, answers, done, actionAttr) {
  return codeFrameHTML(q, (blank, slot) => {
    const value = answers?.[slot];
    const control = dropdownHTML(blank, slot, value, done, actionAttr, `[${slot + 1}] —`);
    return `<span class="blank gh-code-slot" data-right="${value === blank.a ? 1 : 0}">${control}</span>`;
  });
}

function sentenceDropdownHTML(q, answers, done, actionAttr) {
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

function answerText(blank) {
  const answer = blank.opts[blank.a];
  return strip(answer.en) + (L === "vi" && answer.vi ? ` — ${esc(strip(answer.vi))}` : "");
}

function bodyHTML(q, a, done, act) {
  const P = act ? `data-act="${act}"` : "";
  if (q.type === "mcq") {
    return `<ul class="opts">` + q.options.map((o, idx) => {
      const right = q.answer.includes(o.k), pick = (a || []).includes(o.k);
      const dk = optionLetter(idx);
      return `<li><button class="opt" ${P} data-k="${o.k}" data-dk="${dk}" data-right="${right ? 1 : 0}" data-pick="${pick ? 1 : 0}"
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
      const nm = `yn-${grp}-${q.id}-${i}`;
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
function optionLetter(index) {
  return String.fromCharCode(65 + index);
}

function revealHTML(q, verdict, showStamp = true) {
  const e = q.explain || {};
  const keywords = e.key ? [e.key] : [];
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
    const line = `<strong>${prefix}${displayedOptions[i].t.en}</strong> — ${reason}`;
    if (q.answer?.includes(option_id)) keywords.push(line);
    else elimination.push(line);
  }
  elimination.push(...e.elim || []);
  const two = keywords.length > 0 && elimination.length > 0;
  const recommendation = e.rec ? `<b>Khuyến nghị:</b> ${e.rec}` : "";
  const body = [e.text, fromPracticeCert ? "" : recommendation].filter(Boolean).join("<br><br>");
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
  const details = (secs || links.length) ? `<details class="answer-details">
<summary class="btn sm answer-details-toggle">
  <span class="details-show">${t("showDetails")}</span>
  <span class="details-hide">${t("hideDetails")}</span>
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/></svg>
</summary>
<div class="answer-details-body">
  ${secs ? `<div class="revgrid ${two ? "two" : ""}">${secs}</div>` : ""}
  ${links.length ? `<p class="cite">${t("source")}: ${links.join(" · ")}</p>` : ""}
</div>
  </details>` : "";
  const top = `${showStamp ? stampHTML(q) : ""}${verdict || ""}`;
  return `<div class="rev">
${top ? `<div class="revtop">${top}</div>` : ""}
${details}
  </div>`;
}

/* ============================================================
   TRẠNG THÁI
   ============================================================ */
const defaultExam = () => ({ phase: "setup", cfg: { count: ALL.length, mins: 45, topic: "all", category: "all", shuffle: "yes", source: [] } });
const defaultStudyFilters = () => ({ topic: "all", status: "all", type: "all", category: "all" });
const S = {
  mode: "study", studyView: "list", f: defaultStudyFilters(),
  p: {}, history: [], cur: null, studyHold: null, exam: null, historyIndex: null, reviewWrongOnly: false, caseModal: null
};
const rec = id => (S.p[id] ||= { a: null, done: 0, ok: null, flag: 0, note: "", n: 0 });
const ansOf = q => { const r = rec(q.id); if (!r.a) r.a = blankAnswer(q); return r.a; };
const isPlainObj = v => !!v && typeof v === "object" && !Array.isArray(v);

function isValidAnswer(q, a) {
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
const PROGRESS_VERSION = 4;
function legacyOption(index, row) {
  if (!Number.isSafeInteger(index) || index < 0) return undefined;
  return row?.legacyOrder ? row.legacyOrder[index] : "opt_" + (index + 1);
}
function legacyLetter(key) {
  return typeof key === "string" && /^[A-Z]$/.test(key) ? legacyOption(key.charCodeAt(0) - 65) : undefined;
}

function valuesByRow(q, values) {
  return Object.fromEntries((q.rows || q.blanks).map((row, i) => [row.id, values[i]]));
}
function readByRow(q, saved) {
  const rows = q.rows || q.blanks;
  if (!isPlainObj(saved) || Object.keys(saved).length !== rows.length) return null;
  return rows.map(row => saved[row.id]);
}
function encodeAnswer(q, answer) {
  return answer == null || q.type === "mcq" ? answer : valuesByRow(q, answer);
}
function decodeAnswer(q, answer, version) {
  if (version >= 3) return q.type === "mcq" ? answer : readByRow(q, answer);
  if (!Array.isArray(answer)) return null;
  if (q.type === "mcq") return answer.map(legacyLetter);
  if (q.type === "yesno") return answer;
  return answer.map((value, i) => value === null ? null : legacyOption(value, q.blanks[i]));
}
function savedProgress() {
  return Object.fromEntries(Object.entries(S.p).map(([id, r]) =>
    [id, { ...r, a: encodeAnswer(BY_ID[id], r.a) }]));
}

function parseProgress(raw, strict, version) {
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
function parseHistory(raw, strict) {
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
function parseImportPayload(d) {
  if (!isPlainObj(d)) throw { kind: "bad" };
  if (d.v !== undefined && ![1, 2, 3, PROGRESS_VERSION].includes(d.v)) throw { kind: "bad" };
  if (typeof d.code !== "string" || !d.code.trim()) throw { kind: "bad" };
  if (d.code !== DATA.meta.code) throw { kind: "code", got: d.code };
  const p = parseProgress(d.p, true, d.v);
  const history = parseHistory(d.history, true);
  return { p, history };
}

function save() {
  const e = S.exam;
  const exam = (e && e.phase === "run") ? {
    ids: e.list.map(x => x.id), order: e.order, flags: e.flags,
    answers: Object.fromEntries(Object.entries(e.answers).map(([i, answer]) =>
      [i, encodeAnswer(e.list[i], answer)])),
    pos: e.pos, started: e.started, duration: e.duration, cfg: e.cfg
  } : null;
  const wasPersistent = store.ok;
  store.set(JSON.stringify({
    v: PROGRESS_VERSION, lang: L, theme: document.documentElement.dataset.theme,
    studyView: S.studyView, p: savedProgress(), history: S.history, exam
  }));
  if (wasPersistent && !store.ok) {
    updateStoreNote();
    toast(t("noStore"));
  }
}
function isPermutation(order, choices) {
  return Array.isArray(order) && order.length === choices.length &&
    new Set(order).size === choices.length && order.every(value => choices.includes(value));
}

function upgradeOrder(q, order) {
  if (!Array.isArray(order)) return undefined;
  if (q.type === "mcq") return order.map(legacyLetter);
  if (q.dragAnswer) return order.map(text => q.legacyDragKeys.get(text));
  if (q.blanks && order.length === q.blanks.length && order.every(Array.isArray)) {
    return valuesByRow(q, order.map((row, rowIndex) => row.map(index => legacyOption(index, q.blanks[rowIndex]))));
  }
}

function restoreQuestionOrder(q, order) {
  if (q.type === "mcq" && isPermutation(order, q.options.map(o => o.k)))
    return { ...q, options: order.map(key => q.options.find(o => o.k === key)) };
  if (q.dragAnswer && isPermutation(order, q.dragAnswer)) return { ...q, dragAnswer: order };
  if (q.type === "dropdown" && !q.dragAnswer && isPlainObj(order) &&
      q.blanks.every(blank => isPermutation(order[blank.id], blank.order))) {
    return { ...q, blanks: q.blanks.map(blank => ({ ...blank, order: order[blank.id] })) };
  }
  return q;
}

function restoreExam(raw, version) {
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
    if (isValidAnswer(q, answer)) answers[i] = answer;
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
  return { phase: "run", list, order, answers, flags, pos, started, duration, cfg, timer: null };
}

function load() {
  try {
    const d = JSON.parse(store.get() || "{}");
    if (d.p) S.p = parseProgress(d.p, false, d.v);
    if (Array.isArray(d.history)) S.history = parseHistory(d.history, false);
    L = typeof d.lang === "string" && Object.hasOwn(T, d.lang) ? d.lang : "vi";
    S.studyView = d.studyView === "focus" ? "focus" : "list";
    if (d.exam != null) {
      S.mode = "exam";
      S.exam = restoreExam(d.exam, d.v);
      if (!S.exam) {
        S.exam = defaultExam();
        save();
        toast(t("invalidExam"));
      }
    }
  } catch (e) { }
}

/* ---------- lọc ---------- */
function matchesStudyFilters(q) {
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

function setStudyFilter(key, value) {
  S.studyHold = null;
  S.f[key] = value;
  if (S.cur && !matchesStudyFilters(BY_ID[S.cur])) S.cur = null;
  renderRail(); renderMain(); renderAside();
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
function renderAll() { renderRail(); renderMain(); renderAside(); if (S.caseModal) renderCaseModal(); applyI18n(); }

function updateStoreNote() {
  const note = $("#storeNote");
  note.textContent = t(store.ok ? "okStore" : "noStore");
  // Keep the warning visible even when the mobile filter panel is closed.
  if (!store.ok && note.closest(".rail")) $("#view").before(note);
}

function applyI18n() {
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

function renderRail() {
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
    return `<button class="trow" data-f-key="topic" data-v="${v}" aria-pressed="${String(v) === String(S.f.topic)}">
  <span class="nm">${esc(name)}</span><span class="ct">${s.done}/${s.total}</span>
  <span class="meter"><i class="g" style="width:${pct(s.right, s.total)}%"></i><i class="r" style="width:${pct(s.done - s.right, s.total)}%"></i></span>
</button>`;
  };
  $("#fTopics").innerHTML = row("all", t("sAll"), ALL) +
    TOPICS.map(n => row(n, t("topicN", n), ALL.filter(q => q.topic === n))).join("");
  syncPalScroll();
}

function syncPalScroll() {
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
function renderAside() {
  const box = $("#asideBody");
  const prevPal = box.querySelector(".pal");
  const prevScroll = prevPal?.scrollTop || 0;
  const inExam = S.mode === "exam" && S.exam?.phase === "run";
  box.innerHTML = inExam ? asideExam() : asideStudy();
  const label = inExam ? t("palette") : `${t("progress")} · ${t("palette")}`;
  const toggle = $("#progressToggle");
  toggle.title = label;
  toggle.setAttribute("aria-label", label);
  if (document.body.dataset.drawer === "progress") $("#progressPanel").setAttribute("aria-label", label);
  const nextPal = box.querySelector(".pal");
  if (prevScroll && nextPal?.id === prevPal.id) nextPal.scrollTop = prevScroll;
  syncPalScroll();
}
function paletteHTML(id, buttons, count, studyProgress = "") {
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
function asideStudy() {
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
function asideExam() {
  const e = S.exam;
  const left = secondsLeft(e);
  const ans = e.list.filter((q, i) => isComplete(q, e.answers[i])).length;
  const pal = e.list.map((q, i) => `<button class="pd ${isComplete(q, e.answers[i]) ? "is-ans" : ""} ${e.flags[i] ? "is-flag" : ""} ${i === e.pos ? "is-cur" : ""}" data-go="${i}">${i + 1}</button>`).join("");
  return `<div class="blk">
<span class="lbl">${t("timeLeft")}</span>
<div class="timer ${left !== null && left < 60 ? "low" : ""}" id="timerOut">${left === null ? "∞" : clock(left)}</div>
  </div>
  <div class="blk">
<span class="lbl">${t("answeredN")}</span>
<div class="bigbar"><i style="width:${pct(ans, e.list.length)}%;background:var(--pick)"></i></div>
<div class="kv"><span>${t("answeredN")}</span><b>${ans}/${e.list.length}</b></div>
  </div>
  ${paletteHTML("examPalette", pal, e.list.length)}`;
}

/* ---------- vùng chính ---------- */
function renderMain() {
  const v = $("#view");
  const positions = new Map(Array.from(v.querySelectorAll("[data-case-scroll]"),
    pane => [pane.dataset.caseScroll, pane.scrollTop]));
  if (S.mode === "study") v.innerHTML = viewStudy();
  else if (S.mode === "stats") v.innerHTML = S.historyIndex === null
    ? viewStats(ALL, S.p, S.history) : viewHistoryAttempt();
  else v.innerHTML = viewExam();
  for (const pane of v.querySelectorAll("[data-case-scroll]")) {
    const previous = positions.get(pane.dataset.caseScroll);
    if (previous !== undefined) pane.scrollTop = previous;
  }
}

function studyShownQuestions() {
  return S.studyHold
    ? ALL.filter(q => q.id === S.studyHold || matchesStudyFilters(q))
    : ALL.filter(matchesStudyFilters);
}

function stepFocus(delta) {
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

function viewStudy() {
  const list = ALL.filter(matchesStudyFilters);
  const head = `<header class="head">
  <div><h2 tabindex="-1">${t("studyTitle")}</h2><p>${t("studyLead", list.length)}</p></div></header>`;
  const shown = S.studyHold ? ALL.filter(q => q.id === S.studyHold || matchesStudyFilters(q)) : list;
  if (!shown.length) return head + studyEmptyHTML();
  if (S.studyView !== "focus") return head + renderCaseGroups(shown.map(q => ({ q, html: recordHTML(q) })), "study");
  let pos = shown.findIndex(q => q.id === S.cur);
  if (pos < 0) { pos = 0; S.cur = shown[0].id; }
  const q = shown[pos];
  const recHtml = recordHTML(q, { focusShown: shown, focusPos: pos });
  return head + (isSplitCase(q) ? caseStudyHTML(q, recHtml, "study") : recHtml);
}

function studyEmptyHTML() {
  return `<div class="empty"><b>${t("emptyT")}</b>${t("emptyD")}</div>`;
}

function releaseStudyHold() {
  const id = S.studyHold;
  S.studyHold = null;
  if (!id || matchesStudyFilters(BY_ID[id])) return;
  const record = document.getElementById("rec-" + id);
  const group = record?.closest(".case-study");
  record?.remove();
  if (group && !group.querySelector(".rec")) group.remove();
  if (!$("#view .rec")) $("#view").insertAdjacentHTML("beforeend", studyEmptyHTML());
}

function selectStudyRecord(node) {
  const id = node.dataset.id;
  if (id === S.cur) return;
  releaseStudyHold();
  document.getElementById("rec-" + S.cur)?.classList.remove("cur");
  S.cur = id;
  node.classList.add("cur");
  syncPalCur();
}

function typeTag(q) {
  if (q.type === "yesno") return `<span class="tag multi">${t("tYesno")}</span>`;
  if (q.type === "dropdown") return `<span class="tag multi">${t(q.dragAnswer ? "dragTag" : "tDrop")}</span>`;
  if (q.multi) return `<span class="tag multi">${t("multi", q.answer.length)}</span>`;
  return "";
}

const scenarioClosed = new Set();

function questionImageHTML(image) {
  return `<img class="qimg" data-img-key="${esc(image.asset_id)}" src="${esc(DATA.assets[image.asset_id])}" alt="${esc(image.alt)}" loading="lazy" data-zoom>`;
}

function scenarioBlocksHTML(q) {
  if (!q.scenario) return "";
  const renderBlock = block => {
    if (block.type === "image") return questionImageHTML(block);
    const html = tx(block.text);
    if (block.type === "heading") return `<div class="gh-scenario-body"><h3>${html}</h3></div>`;
    if (block.type === "code") return `<div class="gh-scenario-body"><pre><code>${esc(block.text[L] || block.text.en)}</code></pre></div>`;
    return /<(?:p|h[1-6]|ul|ol|div|pre|table|blockquote|hr)\b/i.test(html)
      ? `<div class="gh-scenario-body">${html}</div>`
      : `<p class="stem">${html}</p>`;
  };
  return q.scenario.map(renderBlock).join("");
}

function scenarioHTML(q, key = q.id, title = t("scenario")) {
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

function isSplitCase(q) {
  return CASE_TOPICS.has(q.topic) && !!q.scenario;
}

function caseStudyHTML(q, questions, mode) {
  const referenceKey = mode + "-" + (mode === "exam" ? q.scenarioId || q.id : q.id);
  const title = t("topicN", q.topic);
  const openBtn = mode === "study"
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

function openCaseModal(topic, qId = null) {
  const list = ALL.filter(q => q.topic === topic);
  if (!list.length) return;
  const initial = (qId && list.find(q => q.id === qId)) || list.find(q => !S.p[q.id]?.done) || list[0];
  S.caseModal = { topic, qId: initial.id, prevScenarioId: null };
  document.body.classList.add("has-case-modal");
  if (document.body.dataset.drawer) setDrawer();
  renderCaseModal();
  $("#caseModal [data-case-close]")?.focus({ preventScroll: true });
}

function closeCaseModal() {
  if (!S.caseModal) return;
  const topic = S.caseModal.topic;
  S.caseModal = null;
  document.body.classList.remove("has-case-modal");
  $("#caseModal")?.remove();
  $(`#fTopics [data-f-key="topic"][data-v="${topic}"]`)?.focus({ preventScroll: true });
}

function renderCaseModal(focusSel) {
  if (!S.caseModal) return;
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
    ov = document.createElement("div");
    ov.id = "caseModal";
    ov.className = "case-modal-ov";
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
  ov.innerHTML = `<div class="case-modal" role="dialog" aria-modal="true" aria-labelledby="caseModalTitle">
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

  const refPane = ov.querySelector(".case-modal-ref-scroll");
  if (refPane && prevRefScroll) refPane.scrollTop = prevRefScroll;
  const qPane = ov.querySelector(".case-modal-q");
  if (qPane && prevQScroll) qPane.scrollTop = prevQScroll;
  if (focusSel) ov.querySelector(focusSel)?.focus({ preventScroll: true });
}

function renderCaseGroups(items, mode) {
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

function promptHTML(q) {
  const scenario = isSplitCase(q) ? "" : scenarioHTML(q);
  const instructions = q.instructions ? `<p class="note">${tx(q.instructions)}</p>` : "";
  return `${scenario}<p class="stem">${tx(q.stem)}</p>${instructions}${q.images.map(questionImageHTML).join("")}`;
}

function recordHTML(q, opts = {}) {
  const inModal = !!opts.inModal;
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
  return `<article class="rec ${!inModal && S.cur === q.id ? "cur" : ""}" id="${domId}" data-id="${q.id}" data-done="${r.done ? 1 : 0}">
<div class="rechead"><span class="idx">${pad2(q.idx)}</span><div class="tags">${tags.join("")}</div></div>
${promptHTML(q)}
<div class="qbody">${bodyHTML(q, shownAnswers, r.done, "ans")}</div>
<div class="bar">${bar}${focusNav}</div>
${revealHTML(q, "", !showSolution)}
  </article>`;
}

function syncPalItem(id) {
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
function refreshRecord(id, focusSel) {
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
    if (hadFocus) (document.getElementById("rec-" + adjacent)?.querySelector(".flagbtn") || $("#view h2")).focus();
    return;
  }
  node.outerHTML = recordHTML(q);
  node = document.getElementById("rec-" + id);
  if (!inCaseModal && node && focusSel) { const n = node.querySelector(focusSel); if (n) n.focus(); }
  syncPalItem(id);
}

/* ---------- ghi nhận câu trả lời ---------- */
function applyAnswer(q, a, el) {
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

/* ============================================================
   THI THỬ
   ============================================================ */
function examTopics(cfg) {
  const chosen = cfg.topic == null || cfg.topic === "all" ? TOPICS
    : Array.isArray(cfg.topic) ? cfg.topic : [cfg.topic];
  return TOPICS.filter(n => chosen.some(value => value === n || (typeof value === "string" && Number(value) === n)));
}
function examScopeHTML(cfg) {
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
const EXAM_STATUSES = ["wrong", "flag"];
const SOURCES = [...EXAM_STATUSES, ...TYPES];
function matchesExamSource(q, src) {
  if (src === "wrong") return S.p[q.id]?.ok === false;
  if (src === "flag") return !!S.p[q.id]?.flag;
  return typeOf(q) === src;
}
function examSources(cfg) {
  const chosen = Array.isArray(cfg.source) ? cfg.source : [cfg.source];
  return SOURCES.filter(s => chosen.includes(s));
}
function examCriteria(cfg) {
  const selected = examSources(cfg);
  return {
    selected,
    statuses: EXAM_STATUSES.filter(status => selected.includes(status)),
    types: TYPES.filter(type => selected.includes(type))
  };
}
function examSourceHTML(cfg) {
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
function examPool(cfg) {
  const topics = examTopics(cfg);
  const { statuses, types } = examCriteria(cfg);
  return ALL.filter(q => topics.includes(q.topic) &&
    matchesCategory(q, cfg.category) &&
    (!statuses.length || statuses.some(status => matchesExamSource(q, status))) &&
    (!types.length || types.includes(typeOf(q))));
}
function viewExam() {
  const e = S.exam;
  if (!e || e.phase === "setup") return examSetup();
  if (e.phase === "run") return examRun();
  return examResult(e.result);
}
function matchesCategory(q, category) {
  return !category || category === "all" || q.category === category;
}
function categorySelectHTML(current, attribute) {
  return selectHTML(t("lCategories"), current, {
    key: "category",
    items: [["all", t("allCategories")], ...CATEGORY_FILTERS.map(category => [category.id, categoryTitle(category)])]
  }, attribute);
}
function selectHTML(name, cur, opts, attribute = `data-cfg="${opts.key}"`) {
  return `<label class="fldw"><span class="lbl">${name}</span>
<span class="sel"><select ${attribute}>${opts.items.map(([v, lab]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(lab)}</option>`).join("")
    }</select><span class="cap"></span></span></label>`;
}
function examSetup() {
  if (!S.exam) S.exam = defaultExam();
  const cfg = S.exam.cfg;
  const n = examPool(cfg).length;
  const resume = S.exam && S.exam.phase === "run";
  const drawn = n ? Math.max(1, Math.min(+cfg.count || 1, n)) : 0;
  return `<header class="head"><div><h2>${t("examSetup")}</h2><p>${t("examLead")}</p></div></header>
  ${resume ? `<div class="panel"><p class="prose" style="margin-bottom:14px">${t("inProgress")}</p>
 <div class="act"><button class="btn solid" data-act="resume">${t("resume")}</button>
 <button class="btn danger" data-act="discard">${t("discard")}</button></div></div>` : ""}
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
function examRun() {
  const e = S.exam, q = e.list[e.pos];
  const a = e.answers[e.pos] || (e.answers[e.pos] = blankAnswer(q));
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
  return `<header class="head">
  <div><h2>${t("examRun")}</h2><p>${t("qPos", e.pos + 1, e.list.length)}</p></div>
</header>
${isSplitCase(q) ? caseStudyHTML(q, card, "exam") : card}`;
}
function examResult(R, attempt = null) {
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
  return `<header class="head"><div><h2 tabindex="-1">${t("resultTitle")}</h2><p>${subtitle}${t("passNote", PASS)}</p></div></header>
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

function historyBackButton() {
  return `<button class="btn" data-act="history-back">← ${t("histTitle")}</button>`;
}

function buildExamResult(detail, secs) {
  const correct = detail.filter(item => item.ok).length;
  const blank = detail.filter(item => !answeredCount(item.q, item.given)).length;
  return { detail, correct, blank, wrong: detail.length - correct - blank, secs };
}

function restoreHistoryQuestion(item) {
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

function viewHistoryAttempt() {
  const attempt = S.history[S.historyIndex];
  const detail = attempt?.detail?.map(restoreHistoryQuestion);
  if (detail?.every(Boolean)) {
    const R = buildExamResult(detail, attempt.secs);
    if (R.correct === attempt.c) return examResult(R, attempt);
  }
  return `<header class="head"><div><h2 tabindex="-1">${t("histTitle")}</h2></div></header>
  <div class="panel"><p class="note">${t("histUnavailable")}</p>${historyBackButton()}</div>`;
}

/* ============================================================
   HÀNH ĐỘNG
   ============================================================ */
function checkRecord(id, revealOnly) {
  const q = BY_ID[id], r = rec(id), a = ansOf(q);
  if (r.done || (!revealOnly && !isComplete(q, a))) return;
  r.done = 1;
  if (revealOnly) {
    r.revealed = true;
    r.ok = null;
  } else {
    r.ok = isCorrect(q, a);
    r.n = (r.n || 0) + 1;
  }
  if (!matchesStudyFilters(q)) S.studyHold = id;
  save(); refreshRecord(id, '[data-act="again"]'); renderRail(); renderAside();
}
function setMode(m) {
  if (m !== S.mode) {
    S.studyHold = null;
    if (S.historyIndex !== null) S.reviewWrongOnly = false;
    S.historyIndex = null;
  }
  S.mode = m;
  if (m === "exam" && !S.exam) S.exam = defaultExam();
  if (m === "exam") syncExamTimer();
  renderAll(); window.scrollTo({ top: 0 });
}
function startExam() {
  if (!S.exam) S.exam = defaultExam();
  const cfg = S.exam.cfg, pool = examPool(cfg);
  if (!pool.length) return;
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
    phase: "run", list, order, answers: {}, flags: {}, pos: 0, started: Date.now(),
    duration: (+cfg.mins || 0) * 60, cfg, timer: null
  };
  syncExamTimer();
  save(); renderAll(); window.scrollTo({ top: 0 });
}
function secondsLeft(e) {
  if (!e.duration) return null;
  const elapsed = Math.max(0, Date.now() - e.started) / 1000;
  return Math.max(0, Math.ceil(e.duration - elapsed));
}
function submitIfExpired() {
  if (S.exam?.phase !== "run" || secondsLeft(S.exam) !== 0) return false;
  gradeExam();
  toast(t("timeUp"));
  return true;
}
function syncExamTimer() {
  const e = S.exam;
  if (e?.phase !== "run" || !e.duration || submitIfExpired()) return;
  if (e.timer === null) e.timer = setInterval(tickTimer, 1000);
}
function tickTimer() {
  const e = S.exam;
  if (e?.phase !== "run" || !e.duration || submitIfExpired()) return;
  const left = secondsLeft(e);
  const txt = clock(left);
  ["timerOut", "timerHead"].forEach(id => {
    const n = document.getElementById(id);
    if (n) { n.textContent = txt; n.classList.toggle("low", left < 60); }
  });
}
function gradeExam() {
  const e = S.exam;
  if (!e || e.phase !== "run") return;
  clearInterval(e.timer); e.timer = null;
  $(".ov[data-exam-submit]")?.remove();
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
  e.phase = "result"; S.mode = "exam"; S.reviewWrongOnly = false;
  if (document.body.dataset.drawer === "progress") setDrawer();
  S.history.push({
    at: new Date(ended).toISOString(), pct: +scorePctText(e.result.correct, total),
    c: e.result.correct, t: total, secs, scope,
    detail: detail.map(({ q, given, ok, flag }) => ({
      id: q.id, given: encodeAnswer(q, given), key: encodeAnswer(q, correctAnswer(q)),
      ok, ...(flag ? { flag } : {}), ...(e.order[q.id] ? { order: e.order[q.id] } : {})
    }))
  });
  save(); renderAll(); window.scrollTo({ top: 0 });
}

/* ---------- hộp thoại ---------- */
function dialog(title, body, confirmLabel, onYes, danger) {
  const ov = document.createElement("div");
  ov.className = "ov";
  ov.innerHTML = `<div class="box" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(body)}</p>
<div class="act"><button class="btn" data-no>${esc(t("cancel"))}</button>
${confirmLabel ? `<button class="btn ${danger ? "danger" : "solid"}" data-yes>${esc(confirmLabel)}</button>` : ""}</div></div>`;
  document.body.appendChild(ov);
  ov.addEventListener("click", ev => {
    if (ev.target === ov || ev.target.hasAttribute("data-no")) ov.remove();
    if (ev.target.hasAttribute("data-yes")) { ov.remove(); onYes && onYes(); }
  });
  (ov.querySelector("[data-yes]") || ov.querySelector("[data-no]")).focus();
  return ov;
}
function helpDialog() {
  const rows = [["A–E", t("kPick")], ["Enter", t("kCheck")], ["F", t("kFlag")], ["← →", t("kNav")], ["?", t("kHelp")], ["Esc", t("kEsc")]];
  const ov = document.createElement("div");
  ov.className = "ov";
  ov.innerHTML = `<div class="box" role="dialog" aria-modal="true"><h3>${esc(t("keysTitle"))}</h3>
<div class="keys" style="margin-bottom:16px">${rows.map(([k, d]) => `<div class="keyrow"><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join("")}</div>
<div class="act"><button class="btn" data-no>${esc(t("close"))}</button></div></div>`;
  document.body.appendChild(ov);
  ov.addEventListener("click", ev => { if (ev.target === ov || ev.target.hasAttribute("data-no")) ov.remove(); });
  ov.querySelector("[data-no]").focus();
}
function zoom(src) {
  const ov = document.createElement("div");
  ov.className = "ov zoom";
  ov.innerHTML = `<img src="${src}" alt="">`;
  ov.addEventListener("click", () => ov.remove());
  document.body.appendChild(ov);
}
let toastTimer = null;
function toast(msg) {
  $$(".toast").forEach(n => n.remove());
  const n = document.createElement("div");
  n.className = "toast"; n.textContent = msg; n.setAttribute("role", "status");
  document.body.appendChild(n);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => n.remove(), 2800);
}

/* ---------- xuất / nhập ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify({
    v: PROGRESS_VERSION, code: DATA.meta.code, exportedAt: new Date().toISOString(),
    p: savedProgress(), history: S.history
  }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${DATA.meta.code.toLowerCase()}-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click(); URL.revokeObjectURL(a.href); toast(t("exported"));
}
function importData(file) {
  const fr = new FileReader();
  fr.onload = () => {
    let parsed;
    try {
      parsed = parseImportPayload(JSON.parse(fr.result));
    } catch (err) {
      toast(err && err.kind === "code" ? t("wrongCode", err.got, DATA.meta.code) : t("badFile"));
      return;
    }
    const prevP = S.p, prevH = S.history, prevIndex = S.historyIndex, prevHold = S.studyHold;
    try {
      S.p = parsed.p;
      S.history = parsed.history;
      S.historyIndex = null;
      S.studyHold = null;
      renderAll();
      save();
      toast(t("imported"));
    } catch (err) {
      S.p = prevP;
      S.history = prevH;
      S.historyIndex = prevIndex;
      S.studyHold = prevHold;
      try { renderAll(); } catch (_) { }
      toast(t("badFile"));
    }
  };
  fr.onerror = () => toast(t("badFile"));
  fr.readAsText(file);
}

/* ============================================================
   SỰ KIỆN
   ============================================================ */
function dragBoardHTML(q, answers, done, action) {
  const slotNumber = slot => `<span class="gh-slot-number" aria-hidden="true">[${slot + 1}]</span>`;
  const hasSlotLabels = q.layout === "matching";
  const renderSlot = (blank, slot) => {
    const value = answers?.[slot], filled = value != null;
    const answer = filled ? blank.opts[value]?.en : null;
    const slotAria = hasSlotLabels && blank.label?.en ? strip(blank.label.en) : t("dragSlot", slot + 1);
    return `<span class="gh-drop-group" ${done ? `data-right="${value === blank.a ? 1 : 0}"` : ""}>
  <button type="button" class="gh-drop${filled ? "" : " is-empty"}" data-gh-slot="${slot}" ${done ? "disabled" : ""}
    aria-label="${esc(slotAria)}${answer ? " " + answer : ""}">${q.code ? slotNumber(slot) : ""}${answer || t("dragEmpty")}</button>${filled && !done
        ? `<button type="button" class="gh-drop-clear" data-gh-clear="${slot}" aria-label="${esc(t("dragClear", slot + 1))}">×</button>` : ""}</span>`;
  };
  const renderRow = (blank, slot) => {
    if (!hasSlotLabels) return `<li>${slotNumber(slot)}${renderSlot(blank, slot)}</li>`;
    return `<li><div class="gh-slot-head">${slotNumber(slot)}${renderSlot(blank, slot)}</div><div class="gh-slot-label">${tx(blank.label)}</div></li>`;
  };
  const slots = q.code ? codeFrameHTML(q, renderSlot) : `<ol class="gh-sequence-slots${hasSlotLabels ? " gh-labeled-slots" : ""}" aria-label="${t("dragSequence")}">
${q.blanks.map(renderRow).join("")}
  </ol>`;
  const used = new Set(done || q.allowReuse ? [] : answers);
  const bank = q.dragAnswer.map((option, index) => {
    const placed = used.has(option);
    const disabled = done || placed;
    return `<li>
<button type="button" class="gh-bank-option${placed ? " is-used" : ""}" data-gh-option="${index}" draggable="${!disabled}" aria-pressed="false" ${disabled ? "disabled" : ""}>${ICON.grip}<span class="gh-bank-text">${tx(q.blanks[0].opts[option])}</span></button>
  </li>`;
  }).join("");
  return `<div class="gh-code-frame gh-drag-board${q.code ? "" : " gh-drag-sequence"}" data-gh-drag-id="${q.id}" data-gh-action="${action || ""}">
<ul class="gh-drag-bank" aria-label="${t("dragOptions")}">${bank}</ul>${slots}
  </div>`;
}

const GH_DRAG_TYPE = "application/x-" + DATA.meta.code.replaceAll("-", "").toLowerCase() + "-answer";

function selectDragOption(board, selected) {
  board.querySelectorAll("[data-gh-option]").forEach(option =>
    option.setAttribute("aria-pressed", String(option === selected)));
}

function selectedDragOption(board) {
  return board.querySelector('[data-gh-option][aria-pressed="true"]:not(:disabled)');
}

function putDragAnswer(board, slot, choice) {
  const exam = board.dataset.ghAction === "eans", paper = S.exam;
  if (exam && (paper?.phase !== "run" || submitIfExpired() || paper.list[paper.pos]?.id !== board.dataset.ghDragId)) return;
  const q = exam ? paper.list[paper.pos] : BY_ID[board.dataset.ghDragId];
  const blank = q?.blanks[slot];
  if (!blank) return;
  const option = choice === null ? null : q.dragAnswer[choice];
  if (option === undefined) return;
  if (!exam && rec(q.id).done) return;
  const answers = exam ? (paper.answers[paper.pos] ||= blankAnswer(q)) : ansOf(q);
  if (!q.allowReuse && option !== null && answers.includes(option)) return;
  answers[slot] = option;
  save();
  const focus = `[data-gh-slot="${slot}"]`;
  if (exam) {
    renderMain(); renderAside();
    $("#view").querySelector(focus)?.focus({ preventScroll: true });
  } else {
    refreshRecord(q.id, focus);
  }
}

function useDragButton(event) {
  const button = event.target.closest(".gh-drag-board button");
  if (!button) return false;
  if (button.disabled) return true;
  const board = button.closest(".gh-drag-board");
  if (button.dataset.ghOption !== undefined) {
    selectDragOption(board, button.getAttribute("aria-pressed") === "true" ? null : button);
  } else if (button.dataset.ghClear !== undefined) {
    putDragAnswer(board, +button.dataset.ghClear, null);
  } else if (button.dataset.ghSlot !== undefined) {
    const slot = +button.dataset.ghSlot, option = selectedDragOption(board);
    if (option) putDragAnswer(board, slot, +option.dataset.ghOption);
    else board.querySelector('[data-gh-option]:not(:disabled)')?.focus();
  }
  return true;
}

let activeDrag = null;
let keyboardModality = false;
document.addEventListener("keydown", ev => {
  if (!ev.metaKey && !ev.ctrlKey && !ev.altKey) keyboardModality = true;
}, true);
document.addEventListener("pointerdown", () => { keyboardModality = false; }, true);
const dragEl = target => typeof target?.closest === "function" ? target : target?.parentElement || null;
const dragSlotFrom = target => {
  const group = dragEl(target)?.closest(".gh-drag-board .gh-drop-group");
  return group ? group.querySelector("[data-gh-slot]") : null;
};
const isOurDrag = (event, board) => {
  if (activeDrag && activeDrag.board === board) return true;
  const types = event.dataTransfer?.types;
  return !!(types && Array.from(types).includes(GH_DRAG_TYPE) && selectedDragOption(board));
};

document.addEventListener("pointerdown", event => {
  const option = dragEl(event.target)?.closest("[data-gh-option]");
  if (option && !option.disabled) {
    const sel = window.getSelection?.();
    if (sel && !sel.isCollapsed) sel.removeAllRanges();
  }
});

document.addEventListener("dragstart", event => {
  const option = dragEl(event.target)?.closest("[data-gh-option]"), transfer = event.dataTransfer;
  if (!option || option.disabled || !transfer) return;
  const board = option.closest(".gh-drag-board");
  if (!board) return;
  activeDrag = { board, choice: +option.dataset.ghOption };
  selectDragOption(board, option);
  transfer.setData(GH_DRAG_TYPE, option.dataset.ghOption);
  transfer.setData("text/plain", option.dataset.ghOption);
  transfer.effectAllowed = "copy";
});

document.addEventListener("dragover", event => {
  const slot = dragSlotFrom(event.target);
  if (!slot || slot.disabled) return;
  const board = slot.closest(".gh-drag-board");
  if (!board || !isOurDrag(event, board)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  slot.closest(".gh-drop-group")?.classList.add("gh-drag-over");
});

document.addEventListener("dragleave", event => {
  const group = dragEl(event.target)?.closest(".gh-drop-group");
  if (group && !group.contains(event.relatedTarget)) group.classList.remove("gh-drag-over");
});

document.addEventListener("drop", event => {
  const slot = dragSlotFrom(event.target);
  if (!slot || slot.disabled) return;
  const board = slot.closest(".gh-drag-board");
  if (!board || !isOurDrag(event, board)) return;
  event.preventDefault();
  slot.closest(".gh-drop-group")?.classList.remove("gh-drag-over");
  const rawChoice = activeDrag && activeDrag.board === board ? activeDrag.choice
    : selectedDragOption(board) ? +selectedDragOption(board).dataset.ghOption
    : Number(event.dataTransfer?.getData(GH_DRAG_TYPE));
  activeDrag = null;
  if (Number.isInteger(rawChoice) && rawChoice >= 0) {
    putDragAnswer(board, +slot.dataset.ghSlot, rawChoice);
  }
});

document.addEventListener("dragend", event => {
  const board = activeDrag?.board || dragEl(event.target)?.closest(".gh-drag-board");
  activeDrag = null;
  if (!board) return;
  selectDragOption(board, null);
  board.querySelectorAll(".gh-drag-over").forEach(slot => slot.classList.remove("gh-drag-over"));
});

document.addEventListener("click", ev => {
  if (ev.target.id === "caseModal") { closeCaseModal(); return; }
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
  if (el.dataset.lang) { L = el.dataset.lang; save(); renderAll(); return; }
  if (el.dataset.studyView) {
    const nextView = el.dataset.studyView === "focus" ? "focus" : "list";
    if (S.studyView !== nextView) {
      S.studyView = nextView;
      S.studyHold = null;
      save();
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
  if (S.mode === "exam" && submitIfExpired()) return;
  if (el.dataset.go !== undefined && S.exam && S.exam.phase === "run") {
    if (document.body.dataset.drawer) setDrawer();
    S.exam.pos = +el.dataset.go; save(); renderMain(); renderAside(); window.scrollTo({ top: 0 }); return;
  }

  const recEl = el.closest(".rec"), id = recEl && recEl.dataset.id, act = el.dataset.act;
  switch (act) {
    case "ans": {
      if (!id) break;
      const q = BY_ID[id], r = rec(id);
      if (r.done) break;
      const a = ansOf(q);
      if (q.type === "mcq" && q.answer.length === 1 && a[0] === el.dataset.k) el.dataset.was = "1";
      applyAnswer(q, a, el);
      save();
      refreshRecord(id, q.type === "mcq" ? `[data-act="ans"][data-k="${el.dataset.k}"]`
        : `[data-act="ans"][data-i="${el.dataset.i}"]`);
      break;
    }
    case "check": if (id) checkRecord(id, false); break;
    case "reveal": if (id) checkRecord(id, true); break;
    case "again": {
      if (!id) break;
      const r = rec(id); r.a = blankAnswer(BY_ID[id]); r.done = 0; r.ok = null;
      delete r.revealed;
      if (S.studyHold === id) S.studyHold = null;
      save(); refreshRecord(id, '[data-act="check"]'); renderRail(); renderAside(); break;
    }
    case "flag": {
      if (!id) break;
      const r = rec(id); r.flag = r.flag ? 0 : 1;
      save(); refreshRecord(id, '.flagbtn'); renderRail(); renderAside(); break;
    }
    case "start": startExam(); break;
    case "resume": S.exam.phase = "run"; renderAll(); break;
    case "discard": if (S.exam) clearInterval(S.exam.timer);
      S.exam = { phase: "setup", cfg: (S.exam && S.exam.cfg) || defaultExam().cfg }; save(); renderAll(); break;
    case "eans": {
      const e = S.exam, q = e.list[e.pos];
      const a = e.answers[e.pos] || (e.answers[e.pos] = blankAnswer(q));
      if (q.type === "mcq" && q.answer.length === 1 && a[0] === el.dataset.k) el.dataset.was = "1";
      applyAnswer(q, a, el);
      save(); renderMain(); renderAside(); break;
    }
    case "eprev": S.exam.pos = Math.max(0, S.exam.pos - 1); save(); renderMain(); renderAside(); window.scrollTo({ top: 0 }); break;
    case "enext": S.exam.pos = Math.min(S.exam.list.length - 1, S.exam.pos + 1); save(); renderMain(); renderAside(); window.scrollTo({ top: 0 }); break;
    case "eflag": S.exam.flags[S.exam.pos] = !S.exam.flags[S.exam.pos]; save(); renderMain(); renderAside(); break;
    case "esubmit": {
      const e = S.exam;
      const incomplete = e.list.filter((q, i) => !isComplete(q, e.answers[i])).length;
      const prompt = incomplete ? t("confirmSubmitD", incomplete) : t("confirmSubmitD0");
      dialog(t("confirmSubmitT"), prompt, t("confirm"), gradeExam).dataset.examSubmit = "";
      break;
    }
    case "newexam": if (S.exam) clearInterval(S.exam.timer);
      S.exam = { phase: "setup", cfg: (S.exam && S.exam.cfg) || defaultExam().cfg }; save(); renderAll(); window.scrollTo({ top: 0 }); break;
    case "togglewrong": S.reviewWrongOnly = !S.reviewWrongOnly; renderMain(); break;
    case "history-open": {
      const index = Number(el.dataset.attempt);
      if (S.mode !== "stats" || !S.history[index]?.detail) break;
      S.historyIndex = index;
      S.reviewWrongOnly = false;
      renderMain(); window.scrollTo({ top: 0 });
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
    const r = el.closest(".rec"), q = BY_ID[r.dataset.id];
    if (rec(q.id).done) return;
    applyAnswer(q, ansOf(q), el);
    const sel = el.dataset.v
      ? `[data-act="ans"][data-i="${el.dataset.i}"][data-v="${el.dataset.v}"]`
      : `[data-act="ans"][data-i="${el.dataset.i}"]`;
    save(); refreshRecord(q.id, sel); return;
  }
  if (el.dataset.act === "eans") {
    if (S.exam?.phase !== "run" || submitIfExpired()) return;
    const e = S.exam, q = e.list[e.pos];
    const a = e.answers[e.pos] || (e.answers[e.pos] = blankAnswer(q));
    applyAnswer(q, a, el); save(); renderMain(); renderAside();
    if (el.type === "radio")
      $("#view").querySelector(`[data-act="eans"][data-i="${el.dataset.i}"][data-v="${el.dataset.v}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (el.id === "fileIn" && el.files && el.files[0]) { importData(el.files[0]); el.value = ""; }
});

function syncPalCur() {
  $$("#studyPalette .pd").forEach(b => b.classList.toggle("is-cur", b.dataset.jump === S.cur));
}

window.addEventListener("resize", syncPalScroll);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncExamTimer();
});

document.addEventListener("focusin", ev => {
  const r = S.mode === "study" && !ev.target.closest?.("#caseModal") && ev.target.closest?.(".rec[data-id]");
  if (r) selectStudyRecord(r);
});

$("#themeBtn").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch (e) { }
  save();
});
window.addEventListener("storage", ev => {
  if (ev.key === THEME_KEY && (ev.newValue === "light" || ev.newValue === "dark"))
    document.documentElement.dataset.theme = ev.newValue;
});
window.addEventListener("pageshow", () => {
  try {
    const shared = localStorage.getItem(THEME_KEY);
    if (shared === "light" || shared === "dark") document.documentElement.dataset.theme = shared;
  } catch (e) { }
});
$("#helpBtn").addEventListener("click", helpDialog);
const drawerLayout = window.matchMedia("screen and (max-width: 899px)");
const drawers = {
  filters: { toggle: $("#railToggle"), panel: $("#filterPanel"), close: $("#railClose") },
  progress: { toggle: $("#progressToggle"), panel: $("#progressPanel"), close: $("#progressClose") }
};
const drawerBackground = $$(".top, .main");

function setDrawer(name) {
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

setDrawer();
drawerLayout.addEventListener("change", () => setDrawer());
for (const [name, { toggle, close }] of Object.entries(drawers)) {
  toggle.addEventListener("click", () => setDrawer(name));
  close.addEventListener("click", () => setDrawer());
}
$("#drawerBackdrop").addEventListener("click", () => setDrawer());
$("#btnExport").addEventListener("click", exportData);
$("#btnImport").addEventListener("click", () => $("#fileIn").click());
$("#btnReset").addEventListener("click", () =>
  dialog(t("resetT"), t("resetD"), t("del"), () => {
    closeCaseModal();
    S.p = {}; S.history = []; S.cur = null;
    S.studyHold = null; S.historyIndex = null;
    if (S.exam) clearInterval(S.exam.timer);
    S.exam = defaultExam();
    store.clear(); save(); renderAll(); toast(t("del"));
  }, true));

document.addEventListener("keydown", ev => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const tag = (ev.target.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea" || tag === "select";
  if (ev.key === "Escape") {
    const dialogs = $$(".ov");
    if (dialogs.length) dialogs.forEach(n => n.remove());
    else if (S.caseModal) closeCaseModal();
    else if (document.body.dataset.drawer) setDrawer();
    if (typing) ev.target.blur();
    return;
  }
  if (document.body.dataset.drawer) return;
  if (typing || ev.target.isContentEditable) return;
  if (ev.target.closest?.(".case-reference, .case-modal-ref") || ev.target.matches?.(".case-pane")) return;
  if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest?.("button, summary, a[href]")) return;
  if (ev.key === "?") { ev.preventDefault(); helpDialog(); return; }
  if (document.querySelector(".ov")) return;

  if (S.caseModal) {
    const list = ALL.filter(q => q.topic === S.caseModal.topic);
    const pos = list.findIndex(q => q.id === S.caseModal.qId);
    if (ev.key === "ArrowLeft" && pos > 0) { ev.preventDefault(); S.caseModal.qId = list[pos - 1].id; renderCaseModal(); return; }
    if (ev.key === "ArrowRight" && pos >= 0 && pos < list.length - 1) { ev.preventDefault(); S.caseModal.qId = list[pos + 1].id; renderCaseModal(); return; }
    const node = $("#caseModal .rec");
    if (!node) return;
    if (/^[a-fA-F]$/.test(ev.key) && ev.key.toLowerCase() !== "f") {
      const b = node.querySelector(`[data-act="ans"][data-dk="${ev.key.toUpperCase()}"]`);
      if (b) b.click(); return;
    }
    if (ev.key === "Enter") {
      const b = node.querySelector('[data-act="check"]:not([disabled])') || node.querySelector('[data-act="reveal"]');
      if (b) { ev.preventDefault(); b.click(); }
      return;
    }
    if (ev.key.toLowerCase() === "f") { const b = node.querySelector('[data-act="flag"]'); if (b) b.click(); return; }
    return;
  }

  const e = S.exam, inExam = S.mode === "exam" && e && e.phase === "run";
  if (inExam) {
    if (submitIfExpired()) return;
    if (ev.key === "ArrowLeft" && e.pos > 0) { e.pos--; save(); renderMain(); renderAside(); window.scrollTo({ top: 0 }); return; }
    if (ev.key === "ArrowRight" && e.pos < e.list.length - 1) { e.pos++; save(); renderMain(); renderAside(); window.scrollTo({ top: 0 }); return; }
    if (/^[a-fA-F]$/.test(ev.key) && ev.key.toLowerCase() !== "f") {
      const b = document.querySelector(`[data-act="eans"][data-dk="${ev.key.toUpperCase()}"]`);
      if (b) b.click(); return;
    }
    if (ev.key.toLowerCase() === "f") { e.flags[e.pos] = !e.flags[e.pos]; save(); renderMain(); renderAside(); return; }
    return;
  }
  if (S.mode === "study" && S.cur) {
    const node = document.getElementById("rec-" + S.cur);
    if (!node) return;
    if (/^[a-fA-F]$/.test(ev.key) && ev.key.toLowerCase() !== "f") {
      const b = node.querySelector(`[data-act="ans"][data-dk="${ev.key.toUpperCase()}"]`);
      if (b) b.click(); return;
    }
    if (ev.key === "Enter") {
      const b = node.querySelector('[data-act="check"]:not([disabled])') || node.querySelector('[data-act="reveal"]');
      if (b) { ev.preventDefault(); b.click(); }
      return;
    }
    if (ev.key.toLowerCase() === "f") { const b = node.querySelector('[data-act="flag"]'); if (b) b.click(); return; }
    if (S.studyView === "focus") {
      if (ev.key === "ArrowRight") { ev.preventDefault(); stepFocus(1); return; }
      if (ev.key === "ArrowLeft") { ev.preventDefault(); stepFocus(-1); return; }
    } else {
      if (ev.key === "ArrowDown" || ev.key === "ArrowRight") { ev.preventDefault(); stepRecord(1); return; }
      if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") { ev.preventDefault(); stepRecord(-1); return; }
    }
  }
});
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

/* ---------- khởi động ---------- */
$("#markCode").textContent = DATA.meta.code;
$$("[data-icon]").forEach(el => el.outerHTML = ICON[el.dataset.icon]);
load();
syncExamTimer();
renderAll();
