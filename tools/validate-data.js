// node tools/validate-data.js [data/EXAM.json ...]
const fs = require("node:fs");
const path = require("node:path");
const Ajv = require("ajv/dist/2020");
const { prepareExam } = require("../assets/js/data-loader.js");

const root = path.resolve(__dirname, "..");
const directory = path.join(root, "data");
const schema = require("../data/exam.schema.json");
const validate = new Ajv({ strict: true, strictRequired: false }).compile(schema);

function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function unique(items, field, name) {
  const ids = new Set();
  for (const item of items) {
    requireValid(!ids.has(item[field]), `${name}: duplicate ${field} ${item[field]}`);
    ids.add(item[field]);
  }
  return ids;
}

function checkReferences(bank) {
  const topics = unique(bank.topics, "id", "topics");
  const categories = unique(bank.categories, "id", "categories");
  const scenarios = unique(bank.scenarios, "id", "scenarios");
  unique(bank.questions, "id", "questions");
  unique(bank.questions, "number", "questions");
  for (const [key, file] of Object.entries(bank.assets)) {
    requireValid(fs.existsSync(path.join(root, file)), `Missing image ${key}: ${file}`);
  }
  function checkImage(block) {
    requireValid(Object.hasOwn(bank.assets, block.asset_id), "Unknown image " + block.asset_id);
  }
  for (const scenario of bank.scenarios) {
    scenario.blocks.filter(block => block.type === "image").forEach(checkImage);
  }

  for (const q of bank.questions) {
    const check = (ok, message) => requireValid(ok, `Q${q.number} (${q.id}): ${message}`);
    check(topics.has(q.topic_id), "unknown topic");
    if (q.category_id) check(categories.has(q.category_id), "unknown category");
    if (q.scenario_id) check(scenarios.has(q.scenario_id), "unknown scenario");
    q.images?.forEach(checkImage);
    const options = unique(q.options || [], "id", q.id + " options");
    const rows = unique(q.rows || [], "id", q.id + " rows");
    for (const id of [...(q.correct_answers || []), ...(q.source?.original_answers || [])]) {
      check(options.has(id), "unknown answer " + id);
    }
    const originalRows = q.source?.original_row_answers;
    if (originalRows) {
      check(Object.keys(originalRows).length === rows.size, "wrong number of source answers");
    }
    for (const row of q.rows || []) {
      let choices = options;
      if (row.options) choices = unique(row.options, "id", q.id + "/" + row.id);
      if (q.type === "yes_no") choices = new Set(["yes", "no"]);
      check(choices.has(row.correct_answer), "unknown answer for " + row.id);
      if (originalRows) check(choices.has(originalRows[row.id]), "invalid source answer for " + row.id);
      if (q.layout === "matching" || q.layout === "standard") check(row.label, "missing label for " + row.id);
      if (row.legacy_order) {
        check(row.legacy_order.length === options.size && row.legacy_order.every(key => options.has(key)),
          "invalid legacy option order for " + row.id);
      }
    }
    if (q.type === "drag_drop" && !q.allow_reuse) {
      unique(q.rows, "correct_answer", q.id + " (allow_reuse=false)");
    }
    if (q.template) {
      const slots = unique(q.template.filter(part => typeof part !== "string"), "slot_id", q.id);
      check(slots.size === rows.size && [...slots].every(id => rows.has(id)), "template slots must match rows");
    }
    const analysis = q.explanation;
    for (const item of analysis.option_analysis || []) {
      check(options.has(item.option_id), "unknown option in explanation: " + item.option_id);
    }
    const explainedRows = unique(analysis.row_analysis || [], "row_id", q.id + " explanation");
    for (const id of explainedRows) check(rows.has(id), "unknown row in explanation: " + id);
    for (const link of analysis.references || []) {
      check(URL.canParse(link.url), "invalid URL: " + link.url);
    }
  }
}

function readBank(file) {
  const bank = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!validate(bank)) {
    const errors = validate.errors.map(error => error.instancePath + " " + error.message);
    throw new Error(errors.join("\n"));
  }
  const code = path.basename(file, ".json");
  requireValid(code === bank.meta.code, "Filename does not match exam code " + bank.meta.code);
  checkReferences(bank);
  prepareExam(bank, code);
  return bank;
}

function main(paths) {
  const files = paths.length ? paths.map(file => path.resolve(file)) :
    fs.readdirSync(directory).filter(name => name.endsWith(".json") && name !== "exam.schema.json")
      .map(name => path.join(directory, name));
  requireValid(files.length, "No exam banks found");
  for (const file of files) {
    try {
      const bank = readBank(file);
      console.log(bank.meta.code + ": " + bank.questions.length + " questions");
    } catch (error) {
      console.error(path.relative(root, file) + ": " + error.message);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log("Validated " + files.length + " banks.");
}

main(process.argv.slice(2));
