// node tools/validate-data.js [--sync] [data/EXAM.json ...]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import Ajv from "ajv/dist/2020.js";
import { prepareExam } from "../assets/js/exam/prepare-exam.js";
import schema from "../data/exam.schema.json" with { type: "json" };

const root = path.resolve(import.meta.dirname, "..");
const directory = path.join(root, "data");
const catalogPath = path.join(root, "assets", "js", "home", "catalog.js");
const examCountsPath = path.join(root, "assets", "js", "home", "exam-counts.js");
const HOME_HTML_FILES = new Set(["index.html", "__index.html", "__home.html"]);
const EXAM_CODE_RE = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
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

function formatExamCounts(banks, eol = "\n") {
  const entries = banks instanceof Map ? [...banks.entries()] : Object.entries(banks);
  const sorted = Object.fromEntries(
    entries
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([code, bankOrCount]) => [
        code,
        typeof bankOrCount === "number" ? bankOrCount : bankOrCount.questions.length
      ])
  );
  const lines = [
    "// Auto-generated from data/*.json by `npm run sync`. Do not edit manually.",
    "export const EXAM_COUNTS = " + JSON.stringify(sorted, null, 2) + ";"
  ];
  return lines.join("\n").replace(/\n/g, eol) + eol;
}

function syncExamCounts(banks) {
  const catalogSource = fs.existsSync(catalogPath) ? fs.readFileSync(catalogPath, "utf8") : "";
  const eol = catalogSource.includes("\r\n") ? "\r\n" : "\n";
  fs.writeFileSync(examCountsPath, formatExamCounts(banks, eol), "utf8");
}

function checkExamHtmlContent(fileName, html, expectedCode) {
  const scripts = html.match(/<script\b[^>]*>/gi) || [];
  const loaderScript = scripts.find(tag => /\bsrc=["']\.\/assets\/js\/data-loader\.js["']/i.test(tag));
  requireValid(Boolean(loaderScript), `${fileName}: missing ./assets/js/data-loader.js script`);
  const examAttr = loaderScript.match(/\bdata-exam=["']([^"']+)["']/i);
  requireValid(examAttr && examAttr[1] === expectedCode,
    `${fileName}: data-exam="${examAttr ? examAttr[1] : ""}" does not match ${expectedCode}`);

  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch ? titleMatch[1].trim() : "";
  requireValid(titleText.startsWith(`${expectedCode} · `),
    `${fileName}: <title> must start with "${expectedCode} · "`);

  const storageKeys = [...html.matchAll(/\bexamtrainer\.([A-Za-z0-9_.-]+)\b/g)]
    .map(match => match[1])
    .filter(key => key !== "theme" && key !== "index.theme");
  requireValid(storageKeys.includes(expectedCode),
    `${fileName}: missing examtrainer.${expectedCode} storage key`);
  for (const key of storageKeys) {
    requireValid(key === expectedCode,
      `${fileName}: unexpected storage key examtrainer.${key} (expected examtrainer.${expectedCode})`);
  }
  requireValid(!/\bhref=["'][^"']*\/exam\.css["']/i.test(html),
    `${fileName}: link ./assets/css/exam/*.css directly instead of ./assets/css/exam.css`);
}

function checkCatalogAndHtml(banks, { rootDir = root, full = true, countsModule, catalogModule }) {
  const { EXAM_COUNTS } = countsModule;
  const { EXAM_CATALOG, EXAMS, COSMIC_PLANETS } = catalogModule;
  requireValid(EXAM_COUNTS && typeof EXAM_COUNTS === "object" && !Array.isArray(EXAM_COUNTS),
    "exam-counts.js: missing EXAM_COUNTS export");
  requireValid(Array.isArray(EXAM_CATALOG) && Array.isArray(EXAMS) && Array.isArray(COSMIC_PLANETS),
    "catalog.js: missing EXAM_CATALOG, EXAMS or COSMIC_PLANETS exports");

  // Map optional custom HTML filenames declared in catalog.js (e.g. page: "CCAR-P-196.html").
  const pageToCode = new Map();
  const codeToPage = new Map();
  for (const raw of EXAM_CATALOG) {
    if (raw.page === undefined) continue;
    requireValid(typeof raw.page === "string" && raw.page.endsWith(".html") && !raw.page.startsWith("__") && !HOME_HTML_FILES.has(raw.page),
      `catalog ${raw.id}: invalid page "${raw.page}"`);
    requireValid(EXAM_CODE_RE.test(raw.page.slice(0, -5)),
      `catalog ${raw.id}: invalid page filename "${raw.page}"`);
    requireValid(!pageToCode.has(raw.page),
      `catalog ${raw.id}: duplicate page "${raw.page}"`);
    pageToCode.set(raw.page, raw.id);
    codeToPage.set(raw.id, raw.page);
  }

  // 1. Cross-check root *.html exam shells against data/*.json banks.
  const htmlByCode = new Map();
  const rootHtmlFiles = fs.readdirSync(rootDir)
    .filter(name => name.endsWith(".html") && !HOME_HTML_FILES.has(name))
    .sort();
  for (const fileName of rootHtmlFiles) {
    const isDraft = fileName.startsWith("__");
    const publishedName = isDraft ? fileName.slice(2) : fileName;
    const stem = publishedName.slice(0, -5);
    requireValid(EXAM_CODE_RE.test(stem), `${fileName}: invalid exam HTML filename`);
    const code = pageToCode.get(publishedName) || stem;
    const entry = htmlByCode.get(code) || { published: false, draft: false, files: [] };
    if (isDraft) entry.draft = true;
    else entry.published = true;
    entry.files.push(fileName);
    htmlByCode.set(code, entry);
    requireValid(entry.files.length === 1,
      `Duplicate HTML shells for ${code}: ${entry.files.join(" and ")}`);
    if (full) {
      requireValid(banks.has(code), `${fileName}: missing data/${code}.json`);
      checkExamHtmlContent(fileName, fs.readFileSync(path.join(rootDir, fileName), "utf8"), code);
    }
  }
  for (const [code] of banks) {
    const expectedPage = codeToPage.get(code) || (code + ".html");
    const entry = htmlByCode.get(code);
    requireValid(entry && (entry.published || entry.draft),
      `Missing HTML shell for ${code}: expected ${expectedPage} or __${expectedPage}`);
    requireValid(entry.files.length === 1,
      `Duplicate HTML shells for ${code}: ${entry.files.join(" and ")}`);
    if (!full) {
      const fileName = entry.files[0];
      checkExamHtmlContent(fileName, fs.readFileSync(path.join(rootDir, fileName), "utf8"), code);
    }
  }

  // 2. Cross-check EXAM_COUNTS against data/*.json question counts.
  for (const [code, bank] of banks) {
    requireValid(Object.hasOwn(EXAM_COUNTS, code) && EXAM_COUNTS[code] === bank.questions.length,
      `exam-counts.js: EXAM_COUNTS[${code}] is ${EXAM_COUNTS[code]}, expected ${bank.questions.length} (run "npm run sync")`);
  }
  if (full) {
    for (const key of Object.keys(EXAM_COUNTS)) {
      requireValid(banks.has(key), `exam-counts.js: unknown exam ${key} (run "npm run sync")`);
    }
  }

  // 3. Cross-check catalog.js against data/*.json, HTML shells and images.
  unique(EXAM_CATALOG, "id", "catalog EXAMS");
  unique(COSMIC_PLANETS, "id", "catalog COSMIC_PLANETS");
  for (const raw of EXAM_CATALOG) {
    requireValid(!Object.hasOwn(raw, "questions"),
      `catalog ${raw.id}: do not hardcode "questions" in catalog.js; counts come from exam-counts.js`);
  }
  for (const exam of EXAMS) {
    if (full) {
      requireValid(banks.has(exam.id), `catalog ${exam.id}: missing data/${exam.id}.json`);
    }
    if (banks.has(exam.id)) {
      const bank = banks.get(exam.id);
      requireValid(exam.questions === bank.questions.length,
        `catalog ${exam.id}: questions ${exam.questions} !== ${bank.questions.length} (run "npm run sync")`);
      requireValid(exam.vendor === bank.meta.vendor,
        `catalog ${exam.id}: vendor "${exam.vendor}" !== "${bank.meta.vendor}"`);
      requireValid(exam.level === bank.meta.level,
        `catalog ${exam.id}: level "${exam.level}" !== "${bank.meta.level}"`);
      requireValid(typeof exam.name === "string" && exam.name.trim().length > 0,
        `catalog ${exam.id}: missing name`);
    }
    if (full || banks.has(exam.id)) {
      requireValid(typeof exam.planetSrc === "string" && fs.existsSync(path.join(rootDir, exam.planetSrc)),
        `catalog ${exam.id}: missing planetSrc ${exam.planetSrc}`);
      requireValid(typeof exam.orbitPlanetSrc === "string" && fs.existsSync(path.join(rootDir, exam.orbitPlanetSrc)),
        `catalog ${exam.id}: missing orbitPlanetSrc ${exam.orbitPlanetSrc}`);
      const expectedPage = exam.page || (exam.id + ".html");
      const hasPublishedHtml = fs.existsSync(path.join(rootDir, expectedPage));
      const hasDraftHtml = fs.existsSync(path.join(rootDir, "__" + expectedPage));
      if (!exam.disabled) {
        requireValid(hasPublishedHtml, `catalog ${exam.id}: active exam requires published ${expectedPage}`);
      } else {
        requireValid(hasPublishedHtml || hasDraftHtml,
          `catalog ${exam.id}: missing ${expectedPage} or __${expectedPage}`);
      }
    }
  }
  if (full) {
    for (const planet of COSMIC_PLANETS) {
      if (planet.thumbSrc) {
        requireValid(fs.existsSync(path.join(rootDir, planet.thumbSrc)),
          `cosmic planet ${planet.id}: missing thumbSrc ${planet.thumbSrc}`);
      }
    }
  }
}

async function main(argv) {
  const sync = argv.includes("--sync");
  const paths = argv.filter(arg => arg !== "--sync");
  requireValid(!sync || !paths.length, "--sync must run against all data/*.json banks");

  const files = paths.length ? paths.map(file => path.resolve(file)) :
    fs.readdirSync(directory).filter(name => name.endsWith(".json") && name !== "exam.schema.json")
      .sort()
      .map(name => path.join(directory, name));
  requireValid(files.length, "No exam banks found");

  const banks = new Map();
  const dataBanks = new Map();
  for (const file of files) {
    try {
      const bank = readBank(file);
      banks.set(bank.meta.code, bank);
      if (path.resolve(path.dirname(file)) === directory) {
        dataBanks.set(bank.meta.code, bank);
      }
      console.log(bank.meta.code + ": " + bank.questions.length + " questions");
    } catch (error) {
      console.error(path.relative(root, file) + ": " + error.message);
      process.exitCode = 1;
    }
  }

  if (!process.exitCode) {
    try {
      if (sync) {
        syncExamCounts(banks);
        console.log("Synced assets/js/home/exam-counts.js.");
      }
      const full = paths.length === 0;
      if (full || dataBanks.size > 0) {
        // Load generated counts and their consumer only after --sync has written the file.
        const [countsModule, catalogModule] = await Promise.all([
          import("../assets/js/home/exam-counts.js"),
          import("../assets/js/home/catalog.js")
        ]);
        checkCatalogAndHtml(full ? banks : dataBanks, { full, countsModule, catalogModule });
      }
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log("Validated " + files.length + " banks.");
}

export {
  readBank,
  checkReferences,
  checkExamHtmlContent,
  checkCatalogAndHtml,
  formatExamCounts
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
