// Convert the versioned bank into the trainer's view model. Answer keys are IDs,
// independent of display letters, array order, translations and shuffled labels.
let DATA;

function buildExplanation(question) {
  const explanation = question.explanation;
  const keywords = (explanation.keywords || []).map(({ term, meaning }) =>
    `• <b>${term}</b> — ${meaning}`);
  if (explanation.keywords_html) keywords.push(explanation.keywords_html);

  const rows = new Map(explanation.row_analysis?.map(item => [item.row_id, item.reason]));
  const rowText = question.rows?.map(row => rows.get(row.id)).filter(Boolean).join("<br>");
  const sections = [
    explanation.summary, rowText, explanation.details_html,
    explanation.memory_tip && "<strong>MẸO NHỚ</strong><br>" + explanation.memory_tip,
    explanation.question_analysis && "<strong>ĐỀ HỎI GÌ</strong><br>" + explanation.question_analysis,
    explanation.related_knowledge && "<strong>KIẾN THỨC LIÊN QUAN</strong><br>" + explanation.related_knowledge
  ];
  return {
    key: keywords.join("<br>"),
    elim: explanation.elimination_html || [],
    optionAnalysis: explanation.option_analysis || [],
    text: sections.filter(Boolean).join("<br><br>"),
    rec: explanation.recommendation,
    references: explanation.references || [],
    citation: explanation.citation
  };
}

function buildQuestion(question, scenarios) {
  const q = {
    id: question.id,
    n: question.number,
    topic: question.topic_id,
    category: question.category_id,
    layout: question.layout,
    stem: question.question,
    instructions: question.instructions,
    scenarioId: question.scenario_id,
    scenario: question.scenario_id ? scenarios.get(question.scenario_id) : null,
    images: question.images || [],
    explain: buildExplanation(question),
    source: question.source
  };
  if (question.scenario) q.scenario = [{ type: "html", text: question.scenario }];

  if (question.type === "single_choice" || question.type === "multiple_choice") {
    q.type = "mcq";
    q.options = question.options.map(option => ({ k: option.id, t: option.text }));
    q.answer = question.correct_answers;
    q.multi = question.type === "multiple_choice";
    return q;
  }
  if (question.type === "yes_no") {
    q.type = "yesno";
    q.rows = question.rows.map(row => ({
      id: row.id, t: row.text, a: row.correct_answer === "yes" ? "Y" : "N"
    }));
    return q;
  }

  q.type = "dropdown";
  if (question.type === "drag_drop") {
    q.dragAnswer = question.options.map(option => option.id);
    q.allowReuse = question.allow_reuse;
    q.legacyDragKeys = new Map(question.options.map(option => [option.legacy_text || option.text.en, option.id]));
  }
  q.blanks = question.rows.map((row, index) => {
    const options = row.options || question.options;
    return {
      id: row.id,
      label: row.label || { en: "[" + (index + 1) + "]" },
      a: row.correct_answer,
      opts: Object.fromEntries(options.map(option => [option.id, option.text])),
      order: options.map(option => option.id),
      legacyOrder: row.legacy_order
    };
  });
  if (question.template) {
    const slots = new Map(q.blanks.map((blank, index) => [blank.id, index]));
    const content = question.template.map(part => {
      if (typeof part === "string") return part;
      if (!slots.has(part.slot_id)) throw new Error("Unknown slot in " + q.id);
      return slots.get(part.slot_id);
    });
    if (question.layout === "code") q.code = content;
    else q.sentence = content;
  }
  return q;
}

function prepareExam(bank, code) {
  if (bank.schema_version !== 1 || bank.meta.code !== code) {
    throw new Error("Invalid exam or unsupported schema: " + code);
  }
  const scenarios = new Map(bank.scenarios.map(s => [s.id, s.blocks]));
  const topics = bank.topics.map(topic => ({ n: topic.id, title: topic.title, kind: topic.kind, questions: [] }));
  const byTopic = new Map(topics.map(topic => [topic.n, topic]));
  for (const question of bank.questions) {
    byTopic.get(question.topic_id).questions.push(buildQuestion(question, scenarios));
  }
  return {
    meta: bank.meta,
    topics, categories: bank.categories, assets: bank.assets
  };
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    // Load in parallel but execute in order: the engine needs languages and statistics.
    script.async = false;
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Cannot load " + src));
    document.head.append(script);
  });
}

async function loadExam(code) {
  const response = await fetch("./data/" + code + ".json");
  if (!response.ok) throw new Error("HTTP " + response.status + " loading " + code);
  DATA = prepareExam(await response.json(), code);
  await Promise.all(["languages", "statistics", "exam-engine"].map(name =>
    loadScript("./assets/js/" + name + ".js")));
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { prepareExam };
} else {
  const code = document.currentScript.dataset.exam;
  loadExam(code).catch(error => {
    console.error(error);
    const text = location.protocol === "file:"
      ? "Hãy mở trang bằng Live Server hoặc GitHub Pages để tải bộ đề " + code + "."
      : "Không tải được bộ đề " + code + ". Vui lòng kiểm tra tệp dữ liệu và tải lại trang.";
    const boot = document.getElementById("appBoot");
    if (boot) {
      boot.classList.add("is-error");
      boot.setAttribute("role", "alert");
      boot.textContent = text;
    } else {
      const message = document.createElement("p");
      message.setAttribute("role", "alert");
      message.textContent = text;
      document.body.prepend(message);
    }
  });
}
