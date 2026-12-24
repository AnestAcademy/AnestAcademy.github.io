import { getLang } from "../languages.js";
import { blankAnswer } from "./question.js";
import { createStore } from "./progress-store.js";

export const THEME_KEY = "examtrainer.theme";
export const PROGRESS_VERSION = 4;

export const TYPE_INFO = {
  mcq: { label: "kMcq", mark: "m-mcq" },
  yesno: { label: "kYesno", mark: "m-yesno" },
  dropdown: { label: "kDrop", mark: "m-drop" },
  drag: { label: "kDrag", mark: "m-drag" }
};

export const EXAM_STATUSES = ["wrong", "flag"];

export const typeOf = q => (q.type === "dropdown" && q.dragAnswer) ? "drag" : q.type;
export const categoryTitle = category => category.title[getLang()] || category.title.en;
export const matchesCategory = (q, category) => !category || category === "all" || q.category === category;

export const defaultStudyFilters = () => ({ topic: "all", status: "all", type: "all", category: "all" });

export const scenarioClosed = new Set();

export const S = {
  mode: "study",
  studyView: "list",
  f: defaultStudyFilters(),
  p: {},
  history: [],
  cur: null,
  studyHold: null,
  exam: null,
  historyIndex: null,
  reviewWrongOnly: false,
  caseModal: null
};

export let DATA = null;
export let ALL = [];
export let BY_ID = Object.create(null);
export let TOPICS = [];
export let CATEGORY_FILTERS = [];
export let CASE_TOPICS = new Set();
export let TYPES = [];
export let SOURCES = [];
export let store = null;

export const defaultExam = () => ({
  phase: "setup",
  cfg: { count: ALL.length, mins: 45, topic: "all", category: "all", shuffle: "yes", source: [] }
});

export const rec = id => (S.p[id] ||= { a: null, done: 0, ok: null, flag: 0, note: "", n: 0 });
export const ansOf = q => { const r = rec(q.id); if (!r.a) r.a = blankAnswer(q); return r.a; };

export const ownsExam = () => S.exam?.phase === "run" && S.exam.owner === store.tabId;

function initialTheme() {
  try {
    const shared = localStorage.getItem(THEME_KEY) || localStorage.getItem("examtrainer.index.theme");
    if (shared === "light" || shared === "dark") return shared;
    const saved = store.value.theme;
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Storage may be blocked or contain invalid progress. */ }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function initState(data) {
  DATA = data;
  store = createStore("examtrainer." + DATA.meta.code);

  ALL = [];
  BY_ID = Object.create(null);
  DATA.topics.forEach(tp => tp.questions.forEach(q => {
    q.idx = ALL.length + 1;
    ALL.push(q);
    BY_ID[q.id] = q;
  }));

  TOPICS = DATA.topics.map(d => d.n);
  CATEGORY_FILTERS = DATA.categories || [];
  CASE_TOPICS = new Set(DATA.topics.filter(topic => topic.kind === "case_study").map(topic => topic.n));
  TYPES = Object.keys(TYPE_INFO).filter(k => ALL.some(q => typeOf(q) === k));
  SOURCES = [...EXAM_STATUSES, ...TYPES];

  Object.assign(S, {
    mode: "study",
    studyView: "list",
    f: defaultStudyFilters(),
    p: {},
    history: [],
    cur: null,
    studyHold: null,
    exam: null,
    historyIndex: null,
    reviewWrongOnly: false,
    caseModal: null
  });
  scenarioClosed.clear();

  document.documentElement.dataset.theme = initialTheme();
  document.documentElement.dataset.exam = DATA.meta.code;
  document.getElementById("appBoot")?.remove();
}

export function mountShell() {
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
          <button class="vrow tip-trigger hide" id="btnExamTip" type="button"><span class="ic" data-icon="bulb"></span><span data-t="examTipBtn">Mẹo ôn &amp; thi</span></button>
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
              <button class="vrow hide" id="btnRestore"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 7a6 6 0 1 1 1 5M2 2v5h5M8 4v4l3 2"/></svg><span data-t="bRestore"></span></button>
              <button class="vrow danger" id="btnReset"><span class="ic" data-icon="trash"></span><span
                  data-t="bReset">Xoá hết</span></button>
            </div>
            <p class="note" id="storeNote" role="status" style="margin-top:8px" hidden></p>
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
}
