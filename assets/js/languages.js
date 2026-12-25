import { safeHTML } from "./exam/utils.js";

/* ---------- i18n giao diện ---------- */
let examData = null;
let fromPracticeCert = false;
let currentLang = "vi";

export const T = {
  vi: {
    mStudy: "Ôn tập", mExam: "Thi thử", mStats: "Thống kê",
    lStatus: "Trạng thái", lType: "Dạng câu", lTopics: "Chủ đề & mức thuộc bài", lData: "Dữ liệu học",
    lCategories: "Lĩnh vực kiến thức", allCategories: "Tất cả lĩnh vực", caseQuestions: "Câu hỏi tình huống",
    caseOpen: "Mở popup học Case Study", caseExhibit: "Tài liệu tình huống", caseProgress: (d, n) => `${d}/${n} đã chấm`,
    caseStudyOnly: "Chỉ mở Case Study trong Ôn tập khi không có bài thi đang làm.",
    caseInExam: "Câu này thuộc bài thi đang làm. Nộp hoặc bỏ bài để xem đáp án trong Ôn tập.",
    paletteMatch: "Khớp bộ lọc", paletteOutside: "Ngoài bộ lọc",
    paletteLegend: "Chú giải màu", paletteCurrent: "Câu đang mở",
    paletteUngraded: "Đã chọn hoặc xem, chưa chấm", paletteIncomplete: "Chưa trả lời đủ",
    bExport: "Xuất tiến độ", bImport: "Nhập tiến độ", bReset: "Xoá hết",
    sAll: "Tất cả", sTodo: "Chưa làm", sRight: "Đã đúng", sWrong: "Đã sai", sFlag: "Đánh dấu",
    kAll: "Tất cả", kMcq: "Chọn phương án", kYesno: "Có / Không", kDrop: "Từ danh sách", kDrag: "Kéo thả",
    studyTitle: "Ôn tập", studyViewLabel: "Chế độ hiển thị", viewList: "Danh sách", viewFocus: "Tập trung", scenario: "Tình huống", dragOptions: "Lựa chọn",
    dragTag: "Kéo thả", dragEmpty: "Thả đáp án", dragSequence: "Thứ tự hành động",
    dragSlot: n => `Ô trả lời ${n}`, dragClear: n => `Xóa đáp án ô ${n}`,
    studyLead: n => fromPracticeCert
      ? `${n} câu khớp bộ lọc. Câu hỏi gốc từ Practice Cert.`
      : `${n} câu khớp bộ lọc.` + (examData?.meta.languages?.includes("vi")
        ? " Đề gốc tiếng Anh, phần phân tích viết bằng tiếng Việt." : ""),
    check: "Kiểm tra", reveal: "Xem đáp án", again: "Làm lại", flag: "Đánh dấu", unflag: "Bỏ đánh dấu",
    answered: "Đã trả lời", partial: (a, b) => `Đã trả lời ${a}/${b}`,
    markYou: "Bạn chọn", markOk: "Đáp án",
    yes: "Có", no: "Không",
    ansTitle: "Đáp án đúng", verdictOk: "Chính xác", verdictBad: "Chưa đúng", verdictNone: "Chỉ xem đáp án",
    verdictParts: (correct, total) => `${correct}/${total} đúng`,
    secKey: "Phân tích từ khóa", secElim: "Phương pháp loại trừ",
    secExp: () => fromPracticeCert ? "Đáp án từ Practice Cert" : "Giải thích",
    secTip: "MẸO NHỚ", secAsk: "ĐỀ HỎI GÌ", secRelated: "KIẾN THỨC LIÊN QUAN", recLabel: "Khuyến nghị:",
    showDetails: "Hiện chi tiết", hideDetails: "Ẩn chi tiết",
    source: "Nguồn",
    questionSource: "Câu hỏi gốc",
    multi: n => `Chọn ${n}`, topicN: n => { const tp = examData?.topics.find(x => x.n === n); return (tp && tp.title && tp.title.vi) ? tp.title.vi : `Chủ đề ${n}`; }, qN: n => `Câu ${n}`,
    tYesno: "Có / Không", tDrop: "Chọn từ danh sách", dropPlaceholder: "— Chọn đáp án —",
    emptyT: "Không có câu nào khớp", emptyD: "Bỏ bớt bộ lọc ở cột trái để xem thêm câu hỏi.",
    progress: "Tiến độ ôn tập", attempted: "Đã chấm", accuracy: "Độ chính xác", flagged: "Đã đánh dấu",
    keysTitle: "Phím tắt",
    examSetup: "Thiết lập bài thi", examLead: "Đề được trộn ngẫu nhiên. Hết giờ sẽ tự nộp bài.",
    fCount: "Số câu", fTime: "Thời gian · phút", fScope: "Phạm vi", fShuffle: "Trộn thứ tự phương án",
    fSource: "Nguồn câu hỏi", srcAll: "Toàn bộ ngân hàng", srcWrong: "Chỉ câu từng làm sai", srcFlag: "Chỉ câu đã đánh dấu",
    optYes: "Có", optNo: "Không", allTopics: "Tất cả chủ đề",
    poolInfo: (n, c) => `Khả dụng ${n} câu · sẽ lấy ${c} câu · để 0 phút nếu không muốn giới hạn giờ`, notEnough: "Nguồn câu hỏi đang trống. Chọn phạm vi hoặc nguồn khác.",
    start: "Bắt đầu làm bài", discard: "Bỏ bài",
    confirmDiscardT: "Bỏ bài thi đang làm?",
    confirmDiscardD: "Các câu trả lời của lượt này sẽ bị xoá và bài thi sẽ không được chấm. Tiến độ ôn tập và lịch sử thi vẫn được giữ nguyên.",
    examRun: "Đang làm bài", qPos: (a, b) => `Câu ${a}/${b}`,
    prev: "Câu trước", next: "Câu sau", submit: "Nộp bài", timeLeft: "Thời gian còn lại", palette: "Bảng câu",
    answeredN: "Đã trả lời",
    confirmSubmitT: "Nộp bài?", confirmSubmitD: n => `Còn ${n} câu chưa trả lời đầy đủ. Các câu này không được tính điểm.`,
    confirmSubmitD0: "Bạn đã trả lời hết. Nộp bài để xem kết quả.",
    incompleteMultiT: "Chưa chọn đủ đáp án",
    incompleteMultiD: (picked, need) => picked > 0
      ? `Câu này yêu cầu chọn ${need} đáp án, bạn mới chọn ${picked}/${need}. Các câu chưa chọn đủ sẽ không được tính điểm.`
      : `Câu này yêu cầu chọn ${need} đáp án, bạn chưa chọn đáp án nào. Bạn vẫn muốn chuyển sang câu sau?`,
    incompletePartD: (picked, need) => `Câu này có ${need} phần cần trả lời, bạn mới hoàn thành ${picked}/${need}. Các câu chưa trả lời đủ sẽ không được tính điểm.`,
    stayHere: "Ở lại chọn thêm", continueNext: "Vẫn chuyển câu",
    cancel: "Huỷ", confirm: "Nộp bài", timeUp: "Hết giờ — bài thi đã được nộp tự động.",
    resultTitle: "Kết quả", passed: "Đạt", failed: "Chưa đạt", passNote: p => `Ngưỡng đạt ${p}%`,
    fCorrect: "Câu đúng", fWrong: "Câu sai", fBlank: "Bỏ trống", fTime2: "Thời gian",
    byTopic: "Kết quả theo chủ đề", byCategory: "Kết quả theo lĩnh vực kiến thức", reviewAll: "Xem lại tất cả", reviewWrong: "Câu sai hoặc bỏ trống", retry: "Làm bài mới",
    scoreLbl: "điểm",
    statsTitle: "Thống kê", statsLead: "Số liệu lưu trên máy bạn, không gửi đi đâu cả.",
    colTopic: "Chủ đề", colCategory: "Lĩnh vực", colDone: "Đã chấm", colRight: "Đúng", colAcc: "Chính xác",
    histTitle: "Lịch sử thi thử", histEmpty: "Chưa có lần thi nào.",
    histReview: "Xem lại", histOpen: "Xem bài", histSummaryOnly: "Chỉ có điểm",
    histUnavailable: "Không thể mở chi tiết vì dữ liệu câu hỏi của lượt thi này không còn tương thích.",
    colWhen: "Thời điểm", colScope: "Phạm vi", colScore: "Điểm", colDetail: "Đúng/Tổng", colDur: "Thời gian",
    noStore: "Thay đổi mới chỉ lưu trong phiên này. Dùng “Xuất tiến độ” trước khi đóng trang. File xuất không bao gồm bài thi chưa nộp.",
    invalidExam: "Không thể khôi phục bài thi đang làm. Tiến độ ôn tập và lịch sử thi không bị xóa.",
    resetT: "Xoá toàn bộ tiến độ?", resetD: "Câu trả lời, đánh dấu, lịch sử thi và bản sao lưu sẽ mất. Không khôi phục được.",
    bRestore: "Khôi phục bản sao", restoreTitle: "Khôi phục tiến độ", restore: "Khôi phục",
    currentData: "Hiện có", fileData: "Trong tệp", backupData: "Bản sao",
    importMode: "Cách nhập", mergeData: "Hợp nhất", replaceData: "Thay thế",
    mergeHint: "Giữ câu trả lời hiện có, gộp đánh dấu và bỏ các lượt thi trùng.",
    replaceHint: "Tiến độ hiện tại sẽ được lưu thành bản sao trước khi thay thế. Chỉ giữ bản sao gần nhất.",
    noHistory: "Tệp không có mục lịch sử. Lịch sử thi hiện tại sẽ được giữ lại.",
    keepExam: "Bài thi đang làm không thay đổi.",
    restored: "Đã khôi phục tiến độ từ bản sao.",
    saveFailed: "Không thể lưu thay đổi. Dữ liệu cũ vẫn còn. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.",
    progressChanged: "Tiến độ đã thay đổi. Hãy kiểm tra dữ liệu mới và thử lại.",
    otherTab: "Bài thi đã mở ở tab khác. Nếu tiếp tục tại đây, tab kia sẽ chuyển sang chế độ chỉ xem.",
    viewOnlyNotice: "Chỉ xem · Bài thi được điều khiển từ tab khác.",
    viewOnly: "Chỉ xem", takeOver: "Tiếp tục tại đây",
    del: "Xoá hết", exported: "Đã tải file tiến độ", imported: "Đã nhập tiến độ", badFile: "File không hợp lệ hoặc không đọc được",
    wrongCode: (got, want) => `Sai mã đề: file thuộc ${got}, không phải ${want}`,
    kPick: "Chọn phương án A–E", kCheck: "Kiểm tra / xem đáp án", kFlag: "Đánh dấu câu",
    kNav: "Câu trước / câu sau", kHelp: "Bảng phím tắt", kEsc: "Đóng hộp thoại",
    examTipBtn: "Mẹo ôn & thi", examTipClose: "Đã hiểu",
    close: "Đóng"
  },
  en: {
    mStudy: "Study", mExam: "Mock exam", mStats: "Stats",
    lStatus: "Status", lType: "Question type", lTopics: "Topics & mastery", lData: "Your data",
    lCategories: "Knowledge domain", allCategories: "All domains", caseQuestions: "Case study questions",
    caseOpen: "Open Case Study popup", caseExhibit: "Case study exhibit", caseProgress: (d, n) => `${d}/${n} graded`,
    caseStudyOnly: "Case studies open in Study when no mock exam is in progress.",
    caseInExam: "This question is in your current exam. Submit or discard the exam to review it in Study.",
    paletteMatch: "Matches filters", paletteOutside: "Outside filters",
    paletteLegend: "Color legend", paletteCurrent: "Current question",
    paletteUngraded: "Selected or revealed, not graded", paletteIncomplete: "Not fully answered",
    bExport: "Export", bImport: "Import", bReset: "Erase all",
    sAll: "All", sTodo: "Not done", sRight: "Correct", sWrong: "Wrong", sFlag: "Flagged",
    kAll: "All", kMcq: "Multiple choice", kYesno: "Yes / No", kDrop: "Drop-down", kDrag: "Drag and drop",
    studyTitle: "Study", studyViewLabel: "View mode", viewList: "List View", viewFocus: "Focus Mode", scenario: "Scenario", dragOptions: "Options",
    dragTag: "Drag and drop", dragEmpty: "Drop answer", dragSequence: "Action order",
    dragSlot: n => `Answer slot ${n}`, dragClear: n => `Clear slot ${n}`,
    studyLead: n => fromPracticeCert
      ? `${n} questions match. Questions from Practice Cert.`
      : `${n} questions match.` + (examData?.meta.languages?.includes("vi")
        ? " Stems are in English; the analysis is written in Vietnamese." : ""),
    check: "Check", reveal: "Show answer", again: "Try again", flag: "Flag", unflag: "Unflag",
    answered: "Answered", partial: (a, b) => `Answered ${a}/${b}`,
    markYou: "You picked", markOk: "Answer",
    yes: "Yes", no: "No",
    ansTitle: "Correct answer", verdictOk: "Correct", verdictBad: "Not quite", verdictNone: "Answer shown",
    verdictParts: (correct, total) => `${correct}/${total} correct`,
    secKey: "Keyword analysis", secElim: "Ruling out the rest",
    secExp: () => fromPracticeCert ? "Practice Cert answer key" : "Explanation",
    secTip: "MEMORY TIP", secAsk: "WHAT IS ASKED", secRelated: "RELATED CONCEPTS", recLabel: "Recommendation:",
    showDetails: "Show details", hideDetails: "Hide details",
    source: "Source",
    questionSource: "Original question",
    multi: n => `Choose ${n}`, topicN: n => { const tp = examData?.topics.find(x => x.n === n); return (tp && tp.title && tp.title.en) ? tp.title.en : `Topic ${n}`; }, qN: n => `Q${n}`,
    tYesno: "Yes / No", tDrop: "Drop-down", dropPlaceholder: "— Select an answer —",
    emptyT: "Nothing matches", emptyD: "Try clearing a filter on the left.",
    progress: "Study progress", attempted: "Graded", accuracy: "Accuracy", flagged: "Flagged",
    keysTitle: "Keyboard",
    examSetup: "Set up the exam", examLead: "Questions are shuffled. The paper is submitted automatically when time runs out.",
    fCount: "Questions", fTime: "Time · minutes", fScope: "Scope", fShuffle: "Shuffle options",
    fSource: "Draw from", srcAll: "Whole bank", srcWrong: "Only ones I got wrong", srcFlag: "Only flagged ones",
    optYes: "Yes", optNo: "No", allTopics: "All topics",
    poolInfo: (n, c) => `${n} available · drawing ${c} · set 0 minutes for no time limit`, notEnough: "That source is empty. Pick another scope or source.",
    start: "Start", discard: "Discard exam",
    confirmDiscardT: "Discard this exam?",
    confirmDiscardD: "This attempt’s answers will be deleted without grading. Your study progress and exam history will stay unchanged.",
    examRun: "In progress", qPos: (a, b) => `Question ${a}/${b}`,
    prev: "Previous", next: "Next", submit: "Submit", timeLeft: "Time left", palette: "Questions",
    answeredN: "Answered",
    confirmSubmitT: "Submit now?", confirmSubmitD: n => `Not fully answered: ${n}. These questions earn no credit.`,
    confirmSubmitD0: "Everything is answered. Submit to see your result.",
    incompleteMultiT: "Not enough answers selected",
    incompleteMultiD: (picked, need) => picked > 0
      ? `This question requires ${need} answers, and you have selected ${picked}/${need}. Incomplete questions earn no credit.`
      : `This question requires ${need} answers, and none are selected yet. Move to the next question anyway?`,
    incompletePartD: (picked, need) => `This question has ${need} parts, and you have completed ${picked}/${need}. Incomplete questions earn no credit.`,
    stayHere: "Stay here", continueNext: "Next anyway",
    cancel: "Cancel", confirm: "Submit", timeUp: "Time is up — your paper was submitted automatically.",
    resultTitle: "Result", passed: "Passed", failed: "Not yet", passNote: p => `Pass mark ${p}%`,
    fCorrect: "Correct", fWrong: "Wrong", fBlank: "Blank", fTime2: "Time",
    byTopic: "Breakdown by topic", byCategory: "Breakdown by knowledge domain", reviewAll: "Review everything", reviewWrong: "Wrong or blank", retry: "New attempt",
    scoreLbl: "score",
    statsTitle: "Stats", statsLead: "Everything is stored on your own machine and never sent anywhere.",
    colTopic: "Topic", colCategory: "Domain", colDone: "Graded", colRight: "Correct", colAcc: "Accuracy",
    histTitle: "Mock exam history", histEmpty: "No attempts yet.",
    histReview: "Review", histOpen: "Review attempt", histSummaryOnly: "Score only",
    histUnavailable: "This attempt cannot be reviewed because its question data is no longer compatible.",
    colWhen: "When", colScope: "Scope", colScore: "Score", colDetail: "Correct/Total", colDur: "Time",
    noStore: "New changes last only for this session. Export your progress before closing the page. The export does not include an unfinished exam.",
    invalidExam: "Your unfinished exam could not be restored. Your study progress and exam history have not been erased.",
    resetT: "Erase all progress?", resetD: "Answers, flags, exam history and the backup will be gone for good.",
    bRestore: "Restore backup", restoreTitle: "Restore progress", restore: "Restore",
    currentData: "Current", fileData: "File", backupData: "Backup",
    importMode: "Import method", mergeData: "Merge", replaceData: "Replace",
    mergeHint: "Keep existing answers, combine flags and skip duplicate attempts.",
    replaceHint: "Your current progress will be backed up before replacement. Only the latest backup is kept.",
    noHistory: "The file has no history section. Your current exam history will be kept.",
    keepExam: "Your unfinished exam will not change.",
    restored: "Progress restored from backup.",
    saveFailed: "Could not save changes. Your previous data is intact. Check your browser storage.",
    progressChanged: "Progress changed. Review the latest data and try again.",
    otherTab: "This exam was opened in another tab. Continuing here switches that tab to view only.",
    viewOnlyNotice: "View only · Another tab controls this exam.",
    viewOnly: "View only", takeOver: "Continue here",
    del: "Erase", exported: "Progress file downloaded", imported: "Progress imported", badFile: "Invalid or unreadable progress file",
    wrongCode: (got, want) => `Wrong exam file: expected ${want}, got ${got}`,
    kPick: "Pick option A–E", kCheck: "Check / show answer", kFlag: "Flag question",
    kNav: "Previous / next question", kHelp: "Keyboard shortcuts", kEsc: "Close dialog",
    examTipBtn: "Study & exam tip", examTipClose: "Got it",
    close: "Close"
  }
};

export function initLanguages(data) {
  examData = data;
  fromPracticeCert = data.meta.source === "Practice Cert";
}

export function isFromPracticeCert() {
  return fromPracticeCert;
}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  currentLang = Object.hasOwn(T, lang) ? lang : "vi";
}

export function t(key, ...args) {
  const value = T[currentLang][key];
  return typeof value === "function" ? value(...args) : value;
}

// Always show the original English text, plus a translation if available.
export function tx(text) {
  if (!text) return "";
  const en = safeHTML(text.en);
  if (currentLang === "en" || !text[currentLang]) return en;
  return en + `<span class="gloss">${safeHTML(text[currentLang])}</span>`;
}

const CCDV_PICK_KEYWORDS = [
  ["limits", 6], ["stratified", 5], ["overload", 5], ["managed settings", 4],
  ["single / one user message", 3], ["cached prefix", 3], ["injected instructions", 3],
  ["durable", 3], ["rubric", 3], ["transcripts", 3], ["managed configuration", 2],
  ["bounded queue", 2], ["adaptive thinking", 2], ["agentic search", 2], ["noise band", 2],
  ["headers", 2], ["citations", 2], ["approved hosts", 2], ["tool name", 2], ["port", 2],
  ["independent", 2], ["blind", 2], ["frozen", 2], ["replays", 2], ["its traces", 2]
];

const CCDV_SKIP_KEYWORDS = [
  ["tier", 24], ["so that", 15], ["raise", 13], ["jobs", 11], ["more", 10],
  ["again", 9], ["endpoint", 9], ["suite", 9], ["week", 9], ["ask", 8],
  ["month", 8], ["nightly", 8], ["replace", 8], ["smaller", 7], ["twice", 7],
  ["increase", 6], ["jitter", 6], ["lower", 6], ["remove", 6], ["static", 6]
];

const CCAR_PICK_KEYWORDS = [
  ["return structured", 7], ["explanation", 6], ["location", 5], ["field-level", 4],
  ["cross-file", 4], ["spawn subagents", 4], ["structured data", 4], ["root cause", 4],
  ["claim-source", 3], ["customer-friendly", 3], ["isRetryable", 3], ["labeled validation", 3],
  ["calibrate", 3], ["invalidation", 3], ["hierarchies", 3], ["redesign", 3],
  ["investigate", 3], ["actionable", 3], ["separately", 3], ["fixtures", 3],
  ["mappings", 3], ["catalog", 3], ["focused", 3], ["subsequent turns", 3], ["separate branch", 3]
];

const CCAR_SKIP_KEYWORDS = [
  ["more", 24], ["the most", 20], ["retry logic", 15], ["need", 15], ["always", 14],
  ["post-processing", 14], ["workflow", 14], ["since", 13], ["common", 12], ["increase", 12],
  ["all three", 12], ["tier", 12], ["entire", 10], ["pipeline", 10], ["most recent", 10],
  ["re-read", 9], ["historical", 9], ["entirely", 9], ["manually", 8], ["sequentially", 8],
  ["comprehensive", 8], ["natural language", 8], ["PreToolUse hook", 8], ["lower", 8]
];

const CCARP_OPEN1_PICK = [
  ["Restrict", 2], ["Resume", 2], ["Search", 2], ["Convert", 1], ["Deny", 1],
  ["Export", 1], ["Fetch", 1], ["Intake", 1], ["Narrow", 1], ["Pin", 1],
  ["planning", 1], ["Pool", 1], ["Programmatic", 1], ["Rescore", 1], ["Rescreen", 1],
  ["Return", 1], ["Stream", 1], ["Supply", 1], ["Write", 1]
];

const CCARP_OPEN1_SKIP = [
  ["Put", 5], ["Raise", 5], ["Mirrored", 4], ["Plain", 4], ["Resend", 4],
  ["Delete", 3], ["Drop", 3], ["Increase", 3], ["Insert", 3], ["Issue", 3],
  ["Rely", 3], ["Two", 3]
];

const CCARP_OPEN2_PICK = [
  ["A tools", 2], ["An endpoint-managed", 2], ["Append the", 2], ["Place a", 2],
  ["A memory", 1], ["A workspace", 1], ["Claims traffic", 1], ["Compare each", 1],
  ["Configure autoUpdate", 1], ["Disable the", 1], ["Enable citations", 1], ["Enable strict", 1],
  ["Give Claude", 1], ["Grade only", 1], ["Inspect outgoing", 1], ["Log cache_read_input_tokens", 1],
  ["Log each", 1], ["Move both", 1], ["Move lookups", 1], ["Move retrieval", 1],
  ["Pass transcript", 1], ["Place both", 1], ["Preload the", 1], ["Price input_tokens", 1],
  ["Record cache_read_input_tokens", 1], ["Regrade the", 1], ["Rerun every", 1], ["Score only", 1],
  ["Screen replies", 1], ["Select Opus", 1], ["Send each", 1], ["Set autoUpdate", 1],
  ["Store each", 1], ["Switch failover", 1], ["The current", 1], ["The existing", 1],
  ["The external", 1], ["The gateway", 1], ["The vendor-operated", 1], ["Use Opus", 1]
];

const CCARP_OPEN2_SKIP = [
  ["Leave the", 5], ["A pooled", 4], ["An extraKnownMarketplaces", 4], ["Claude Managed", 4],
  ["Keep failover", 4], ["Retry the", 4], ["The gate", 4], ["Add the", 3],
  ["An agent", 3], ["Attach the", 3], ["Have a", 3], ["Leave all", 3],
  ["Move every", 3], ["Place the", 3]
];

const CCARP_OPEN3_PICK = [
  ["auto mode for", 2], ["A dedicated memory", 1], ["Add a cache_control", 1],
  ["Add a PreToolUse", 1], ["Add a required", 1], ["Attach a client", 1],
  ["Change the second", 1], ["Claude investigates every", 1], ["Defer the compliance", 1],
  ["Defer the policy", 1], ["Gate each subagent", 1], ["Give the drafting", 1],
  ["Give the usage-reporter", 1], ["Have Claude request", 1], ["Have each drafting", 1],
  ["Have the model", 1], ["Hold each issue_refund", 1], ["Intercept each subagent", 1],
  ["Keep the partial", 1], ["Keep the stable-block", 1], ["Limit the refund", 1],
  ["Limit the workspace", 1], ["Load the every-review", 1], ["Move the timestamp", 1],
  ["Move to Google", 1], ["Package the checklist", 1], ["Reduce the effort", 1],
  ["Relocate the breakpoint", 1], ["Route each refusal", 1], ["Route the marked", 1],
  ["Run the collection", 1], ["Send every refusal", 1], ["Send the tagged", 1],
  ["Sonnet with the", 1], ["Store the bearer", 1], ["The subagent replayed", 1],
  ["Treat the Env2", 1], ["Turn on citations", 1], ["Turn on strict", 1],
  ["Update the project-root", 1], ["Upload the checklist", 1]
];

const CCARP_OPEN3_SKIP = [
  ["At least 90", 4]
];

const EXAM_TIPS = {
  "AB-731": {
    vi: {
      title: "Mẹo ôn & thi AB-731",
      points: [
        {
          badge: "Bộ đề 1 – 5",
          heading: "Ưu tiên học kỹ và hiểu bản chất (91 câu)",
          body: "Gồm toàn bộ câu Có/Không, chọn từ danh sách, kéo thả và các câu chọn phương án có độ dài cân bằng. Hãy tập trung nắm vững kiến thức cốt lõi và đọc kỹ phần giải thích."
        },
        {
          badge: "Bộ đề 6",
          heading: "Ưu tiên kiểm tra phương án dài nhất (19 câu)",
          body: "Toàn bộ 19 câu ở bộ này (18 câu chọn 1 và 1 câu chọn 2) đều có đáp án đúng là phương án dài nhất. Hãy kiểm tra đáp án dài nhất trước để tiết kiệm thời gian."
        },
        {
          badge: "Lưu ý · Đạt 70%",
          heading: "Đối chiếu lại logic khi vào phòng thi",
          body: "Mẹo độ dài giúp rút gọn thời gian ôn tập trên bộ đề này, nhưng khi đi thi thật vẫn cần đối chiếu yêu cầu đề bài để tránh bẫy."
        }
      ]
    },
    en: {
      title: "AB-731 Study & Exam Strategy",
      points: [
        {
          badge: "Sets 1 – 5",
          heading: "Focus deeply on core concepts (91 questions)",
          body: "Covers all Yes/No, drop-down, drag-and-drop, and balanced multiple-choice questions. Prioritize understanding core concepts and reviewing explanations."
        },
        {
          badge: "Set 6",
          heading: "Check the longest option first (19 questions)",
          body: "All 19 questions here (18 single-choice and 1 multi-select) have the longest option(s) as the correct answer. Start with the longest choice to save time."
        },
        {
          badge: "Note · 70% Pass",
          heading: "Verify against exam logic on test day",
          body: "Length signals speed up practice review, but always confirm choices against the question requirements on the real exam."
        }
      ]
    }
  },
  "CCAR-F": {
    vi: {
      title: "Mẹo ôn & thi CCAR-F",
      leftTitle: "Chiến lược theo bộ đề",
      points: [
        {
          badge: "Bộ đề 1 – 10",
          heading: "Ưu tiên học kỹ và hiểu bản chất (198 câu)",
          body: "Gồm 182 câu chọn 1 có độ dài cân bằng/nhiều nhiễu và 16 câu chọn nhiều. Hãy tập trung nắm vững kiến thức cốt lõi và đọc kỹ phần giải thích."
        },
        {
          badge: "Bộ đề 11 – 17",
          heading: "Ưu tiên kiểm tra phương án dài nhất (140 câu)",
          body: "Toàn bộ 140 câu chọn 1 ở nhóm này có đáp án đúng là phương án diễn đạt đầy đủ và dài nhất. Hãy kiểm tra đáp án dài nhất trước để tiết kiệm thời gian."
        },
        {
          badge: "Lưu ý · Đạt 72%",
          heading: "Đối chiếu lại logic khi vào phòng thi",
          body: "Mẹo độ dài và từ khóa giúp ôn nhanh trên bộ đề này, nhưng khi đi thi thật vẫn cần đối chiếu yêu cầu đề bài để tránh bẫy."
        }
      ],
      rightTitle: "Dấu hiệu từ khóa trong đáp án",
      keywordGroups: [
        {
          tone: "ok",
          heading: "Thấy ở đáp án → ưu tiên chọn",
          meta: "100% đúng · 0 lần sai",
          items: CCAR_PICK_KEYWORDS,
          note: "Lưu ý đúng dạng số ít explanation (khác explanations: 0 đúng / 2 sai); áp dụng theo từ tiếng Anh gốc trong phương án."
        },
        {
          tone: "bad",
          heading: "Thấy ở đáp án → loại luôn",
          meta: "0 lần đúng · số phương án sai",
          items: CCAR_SKIP_KEYWORDS,
          note: "Tính theo số phương án sai chứa cụm từ độc lập; workflow kể cả số nhiều workflows cũng chưa lần nào đúng."
        }
      ]
    },
    en: {
      title: "CCAR-F Study & Exam Strategy",
      leftTitle: "Strategy by practice set",
      points: [
        {
          badge: "Sets 1 – 10",
          heading: "Focus deeply on core concepts (198 questions)",
          body: "Includes 182 balanced single-choice questions and 16 multiple-choice questions. Prioritize understanding core concepts and reviewing explanations."
        },
        {
          badge: "Sets 11 – 17",
          heading: "Check the longest option first (140 questions)",
          body: "All 140 single-choice questions in these sets have the most complete, longest option as the correct answer. Start with the longest choice to save time."
        },
        {
          badge: "Note · 72% Pass",
          heading: "Verify against exam logic on test day",
          body: "Length and keyword signals speed up practice review, but always confirm choices against the question requirements on the real exam."
        }
      ],
      rightTitle: "Answer keyword signals",
      keywordGroups: [
        {
          tone: "ok",
          heading: "Seen in option → strong pick",
          meta: "100% correct · 0 wrong",
          items: CCAR_PICK_KEYWORDS,
          note: "Watch for exact singular explanation (explanations appears in 2 distractors); matches standalone English words in options."
        },
        {
          tone: "bad",
          heading: "Seen in option → rule out",
          meta: "0 correct · distractor count",
          items: CCAR_SKIP_KEYWORDS,
          note: "Counts standalone distractor occurrences; workflow (including plural workflows) never appears in a correct answer."
        }
      ]
    }
  },
  "CCAR-P": {
    vi: {
      title: "Mẹo ôn & thi CCAR-P",
      columns: [
        {
          title: "Từ mở đầu đáp án (1 từ)",
          keywordGroups: [
            {
              tone: "ok",
              heading: "100% đúng · 0 lần sai",
              meta: "19 từ · 22 câu",
              items: CCARP_OPEN1_PICK,
              note: "3 từ đầu xuất hiện 2/2 lần; 16 từ còn lại 1/1 lần."
            },
            {
              tone: "bad",
              heading: "0% đúng · loại luôn",
              meta: "12 từ · ≥ 3 lần",
              items: CCARP_OPEN1_SKIP,
              note: "Lưu ý \"Keep\" mở đầu 60 phương án nhưng sai 55/60 lần (91,7%)."
            }
          ]
        },
        {
          title: "Từ mở đầu đáp án (2 từ)",
          keywordGroups: [
            {
              tone: "ok",
              heading: "100% đúng · 0 lần sai",
              meta: "40 cụm · 44 câu",
              items: CCARP_OPEN2_PICK,
              note: "Đã lọc bỏ cụm trùng tiền tố cột 1 (4 cụm 2/2; 36 cụm 1/1)."
            },
            {
              tone: "bad",
              heading: "0% đúng · loại luôn",
              meta: "14 cụm · ≥ 3 lần",
              items: CCARP_OPEN2_SKIP
            }
          ]
        },
        {
          title: "Từ mở đầu đáp án (3 từ)",
          keywordGroups: [
            {
              tone: "ok",
              heading: "100% đúng · 0 lần sai",
              meta: "41 cụm · 42 câu",
              items: CCARP_OPEN3_PICK,
              note: "Đã lọc bỏ cụm trùng tiền tố cột 1 & 2 (1 cụm 2/2; 40 cụm 1/1)."
            },
            {
              tone: "bad",
              heading: "0% đúng · loại luôn",
              meta: "1 cụm · ≥ 3 lần",
              items: CCARP_OPEN3_SKIP
            }
          ]
        }
      ]
    },
    en: {
      title: "CCAR-P Study & Exam Strategy",
      columns: [
        {
          title: "Opening words (1 word)",
          keywordGroups: [
            {
              tone: "ok",
              heading: "100% correct · 0 wrong",
              meta: "19 words · 22 Qs",
              items: CCARP_OPEN1_PICK,
              note: "First 3 appear 2/2 times; remaining 16 appear 1/1 time."
            },
            {
              tone: "bad",
              heading: "0% correct · rule out",
              meta: "12 words · ≥ 3×",
              items: CCARP_OPEN1_SKIP,
              note: "\"Keep\" starts 60 options but is wrong 55/60 times (91.7%)."
            }
          ]
        },
        {
          title: "Opening words (2 words)",
          keywordGroups: [
            {
              tone: "ok",
              heading: "100% correct · 0 wrong",
              meta: "40 phrases · 44 Qs",
              items: CCARP_OPEN2_PICK,
              note: "Excludes prefixes already covered in column 1 (4 at 2/2; 36 at 1/1)."
            },
            {
              tone: "bad",
              heading: "0% correct · rule out",
              meta: "14 phrases · ≥ 3×",
              items: CCARP_OPEN2_SKIP
            }
          ]
        },
        {
          title: "Opening words (3 words)",
          keywordGroups: [
            {
              tone: "ok",
              heading: "100% correct · 0 wrong",
              meta: "41 phrases · 42 Qs",
              items: CCARP_OPEN3_PICK,
              note: "Excludes prefixes already covered in columns 1 & 2 (1 at 2/2; 40 at 1/1)."
            },
            {
              tone: "bad",
              heading: "0% correct · rule out",
              meta: "1 phrase · ≥ 3×",
              items: CCARP_OPEN3_SKIP
            }
          ]
        }
      ]
    }
  },
  "CCDV-P": {
    vi: {
      title: "Mẹo ôn & thi CCDV-P",
      leftTitle: "Chiến lược theo bộ đề",
      points: [
        {
          badge: "Bộ đề 1 – 4",
          heading: "Ưu tiên học kỹ và hiểu bản chất (83 câu)",
          body: "Độ dài các phương án cân bằng và nhiều nhiễu. Hãy tập trung nắm vững kiến thức cốt lõi và đọc kỹ phần giải thích."
        },
        {
          badge: "Bộ đề 5 – 9",
          heading: "Ưu tiên kiểm tra phương án dài nhất (89 câu)",
          body: "Đáp án đúng ở nhóm này luôn là phương án diễn đạt đầy đủ và dài nhất. Hãy kiểm tra đáp án dài nhất trước để tiết kiệm thời gian."
        },
        {
          badge: "Lưu ý · Đạt 72%",
          heading: "Đối chiếu lại logic khi vào phòng thi",
          body: "Mẹo độ dài và từ khóa giúp ôn nhanh trên bộ đề này, nhưng khi đi thi thật vẫn cần đối chiếu yêu cầu đề bài để tránh bẫy."
        }
      ],
      rightTitle: "Dấu hiệu từ khóa trong đáp án",
      keywordGroups: [
        {
          tone: "ok",
          heading: "Thấy ở đáp án → ưu tiên chọn",
          meta: "100% đúng · 0 lần sai",
          items: CCDV_PICK_KEYWORDS,
          note: "Lưu ý đúng dạng số nhiều có \"s\" với limits, transcripts, citations, replays (dạng số ít thường nằm ở đáp án sai)."
        },
        {
          tone: "bad",
          heading: "Thấy ở đáp án → loại luôn",
          meta: "0 lần đúng · số phương án sai",
          items: CCDV_SKIP_KEYWORDS,
          note: "Tính theo từ độc lập: month khác monthly (1 lần đúng); tier kể cả từ ghép (haiku-tier, opus-tier) đều sai."
        }
      ]
    },
    en: {
      title: "CCDV-P Study & Exam Strategy",
      leftTitle: "Strategy by practice set",
      points: [
        {
          badge: "Sets 1 – 4",
          heading: "Focus deeply on core concepts (83 questions)",
          body: "Options have balanced lengths and stronger distractors. Prioritize understanding core concepts and reviewing explanations."
        },
        {
          badge: "Sets 5 – 9",
          heading: "Check the longest option first (89 questions)",
          body: "The correct choice is consistently the most complete, longest option. Start with the longest answer to save time."
        },
        {
          badge: "Note · 72% Pass",
          heading: "Verify against exam logic on test day",
          body: "Length and keyword signals speed up practice review, but always confirm choices against the question requirements on the real exam."
        }
      ],
      rightTitle: "Answer keyword signals",
      keywordGroups: [
        {
          tone: "ok",
          heading: "Seen in option → strong pick",
          meta: "100% correct · 0 wrong",
          items: CCDV_PICK_KEYWORDS,
          note: "Watch for the exact plural \"s\" in limits, transcripts, citations, and replays (singular forms appear in distractors)."
        },
        {
          tone: "bad",
          heading: "Seen in option → rule out",
          meta: "0 correct · distractor count",
          items: CCDV_SKIP_KEYWORDS,
          note: "Matches standalone words: distinguish month from monthly (1 correct); tier compounds (haiku-tier, opus-tier) are also wrong."
        }
      ]
    }
  }
};

export function getExamTip(code) {
  const tip = EXAM_TIPS[code];
  return tip ? (tip[currentLang] || tip.vi) : null;
}
