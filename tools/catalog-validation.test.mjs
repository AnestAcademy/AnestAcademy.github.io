import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { EXAM_COUNTS } from "../assets/js/home/exam-counts.js";
import { EXAM_CATALOG, EXAMS, COSMIC_PLANETS } from "../assets/js/home/catalog.js";

import {
  checkCatalogAndHtml,
  checkExamHtmlContent,
  formatExamCounts
} from "./validate-data.js";

const root = path.resolve(import.meta.dirname, "..");
const dataDir = path.join(root, "data");

function loadRealBanks() {
  const banks = new Map();
  for (const name of fs.readdirSync(dataDir).filter(f => f.endsWith(".json") && f !== "exam.schema.json").sort()) {
    const bank = JSON.parse(fs.readFileSync(path.join(dataDir, name), "utf8"));
    banks.set(bank.meta.code, bank);
  }
  return banks;
}

function makeHtml(code, overrides = {}) {
  const titleCode = overrides.titleCode ?? code;
  const storageKey = overrides.storageKey ?? `examtrainer.${code}`;
  const dataExam = overrides.dataExam ?? code;
  const loader = overrides.omitLoader ? "" : `<script defer src="./assets/js/data-loader.js" data-exam="${dataExam}"></script>`;
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <title>${titleCode} · Sample Title</title>
  <script>localStorage.getItem("${storageKey}");</script>
  ${loader}
</head>
<body></body>
</html>`;
}

function withTempWorkspace(setup, fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "anest-validate-"));
  try {
    fs.mkdirSync(path.join(tmp, "assets", "images"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "assets", "images", "p.jpg"), "");
    setup(tmp);
    fn(tmp);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function makeFixture(code = "EX-100", qCount = 5, overrides = {}) {
  const bank = {
    meta: {
      code,
      vendor: overrides.vendor ?? "Microsoft",
      level: overrides.level ?? "Associate",
      title: "Sample Exam"
    },
    questions: Array.from({ length: qCount }, (_, i) => ({ id: "q" + i }))
  };
  const banks = new Map([[code, bank]]);
  const rawEntry = {
    id: code,
    ...(overrides.page ? { page: overrides.page } : {}),
    vendor: overrides.catVendor ?? bank.meta.vendor,
    name: overrides.catName ?? "Sample Exam",
    level: overrides.catLevel ?? bank.meta.level,
    planetSrc: overrides.planetSrc ?? "./assets/images/p.jpg",
    orbitPlanetSrc: overrides.orbitPlanetSrc ?? "./assets/images/p.jpg",
    ...(overrides.disabled ? { disabled: true } : {}),
    ...(overrides.hardcodedQuestions !== undefined ? { questions: overrides.hardcodedQuestions } : {})
  };
  const counts = overrides.counts ?? { [code]: qCount };
  const exams = [{ ...rawEntry, questions: overrides.examQuestions ?? (counts[code] ?? 0) }];
  return {
    banks,
    countsModule: { EXAM_COUNTS: counts },
    catalogModule: {
      EXAM_CATALOG: [rawEntry],
      EXAMS: exams,
      COSMIC_PLANETS: overrides.cosmicPlanets ?? []
    }
  };
}

test("catalog derives questions from EXAM_COUNTS without hardcoding them", () => {
  const banks = loadRealBanks();
  for (const raw of EXAM_CATALOG) {
    assert.equal(Object.hasOwn(raw, "questions"), false, `EXAM_CATALOG[${raw.id}] must not hardcode questions`);
  }
  for (const exam of EXAMS) {
    assert.equal(exam.questions, banks.get(exam.id).questions.length);
  }
  const committed = fs.readFileSync(path.join(root, "assets", "js", "home", "exam-counts.js"), "utf8");
  const eol = committed.includes("\r\n") ? "\r\n" : "\n";
  assert.equal(committed, formatExamCounts(banks, eol));
});

test("real workspace passes full catalog and HTML cross-validation", () => {
  const banks = loadRealBanks();
  assert.doesNotThrow(() => checkCatalogAndHtml(banks, {
    rootDir: root,
    full: true,
    countsModule: { EXAM_COUNTS },
    catalogModule: { EXAM_CATALOG, EXAMS, COSMIC_PLANETS }
  }));
});

test("rejects stale or unknown EXAM_COUNTS entries", () => {
  withTempWorkspace(tmp => {
    fs.writeFileSync(path.join(tmp, "EX-100.html"), makeHtml("EX-100"));
  }, tmp => {
    const stale = makeFixture("EX-100", 5, { counts: { "EX-100": 4 } });
    assert.throws(
      () => checkCatalogAndHtml(stale.banks, { rootDir: tmp, full: true, ...stale }),
      /EXAM_COUNTS\[EX-100\] is 4, expected 5/
    );

    const extra = makeFixture("EX-100", 5, { counts: { "EX-100": 5, "OLD-999": 10 } });
    assert.throws(
      () => checkCatalogAndHtml(extra.banks, { rootDir: tmp, full: true, ...extra }),
      /unknown exam OLD-999/
    );
  });
});

test("rejects hardcoded questions and metadata mismatches in catalog.js", () => {
  withTempWorkspace(tmp => {
    fs.writeFileSync(path.join(tmp, "EX-100.html"), makeHtml("EX-100"));
  }, tmp => {
    const hardcoded = makeFixture("EX-100", 5, { hardcodedQuestions: 5 });
    assert.throws(
      () => checkCatalogAndHtml(hardcoded.banks, { rootDir: tmp, full: true, ...hardcoded }),
      /do not hardcode "questions"/
    );

    const badVendor = makeFixture("EX-100", 5, { catVendor: "Anthropic" });
    assert.throws(
      () => checkCatalogAndHtml(badVendor.banks, { rootDir: tmp, full: true, ...badVendor }),
      /vendor "Anthropic" !== "Microsoft"/
    );

    const badLevel = makeFixture("EX-100", 5, { catLevel: "Expert" });
    assert.throws(
      () => checkCatalogAndHtml(badLevel.banks, { rootDir: tmp, full: true, ...badLevel }),
      /level "Expert" !== "Associate"/
    );
  });
});

test("enforces HTML shell existence, uniqueness, and active vs disabled state", () => {
  withTempWorkspace(tmp => {
    fs.writeFileSync(path.join(tmp, "__EX-100.html"), makeHtml("EX-100"));
  }, tmp => {
    const activeNeedsPublished = makeFixture("EX-100", 5, { disabled: false });
    assert.throws(
      () => checkCatalogAndHtml(activeNeedsPublished.banks, { rootDir: tmp, full: true, ...activeNeedsPublished }),
      /active exam requires published EX-100\.html/
    );

    const disabledAllowsDraft = makeFixture("EX-100", 5, { disabled: true });
    assert.doesNotThrow(
      () => checkCatalogAndHtml(disabledAllowsDraft.banks, { rootDir: tmp, full: true, ...disabledAllowsDraft })
    );
  });

  withTempWorkspace(tmp => {
    fs.writeFileSync(path.join(tmp, "EX-100.html"), makeHtml("EX-100"));
    fs.writeFileSync(path.join(tmp, "__EX-100.html"), makeHtml("EX-100"));
  }, tmp => {
    const dup = makeFixture("EX-100", 5);
    assert.throws(
      () => checkCatalogAndHtml(dup.banks, { rootDir: tmp, full: true, ...dup }),
      /Duplicate HTML shells for EX-100/
    );
  });

  withTempWorkspace(tmp => {
    fs.writeFileSync(path.join(tmp, "EX-100.html"), makeHtml("EX-100"));
    fs.writeFileSync(path.join(tmp, "FOO-999.html"), makeHtml("FOO-999"));
  }, tmp => {
    const orphan = makeFixture("EX-100", 5);
    assert.throws(
      () => checkCatalogAndHtml(orphan.banks, { rootDir: tmp, full: true, ...orphan }),
      /FOO-999\.html: missing data\/FOO-999\.json/
    );
  });

  withTempWorkspace(() => {}, tmp => {
    const missingHtml = makeFixture("EX-100", 5);
    assert.throws(
      () => checkCatalogAndHtml(missingHtml.banks, { rootDir: tmp, full: true, ...missingHtml }),
      /Missing HTML shell for EX-100/
    );
  });

  withTempWorkspace(tmp => {
    fs.writeFileSync(path.join(tmp, "EX-100-192.html"), makeHtml("EX-100"));
  }, tmp => {
    const customPage = makeFixture("EX-100", 5, { page: "EX-100-192.html" });
    assert.doesNotThrow(
      () => checkCatalogAndHtml(customPage.banks, { rootDir: tmp, full: true, ...customPage })
    );
  });

  withTempWorkspace(tmp => {
    fs.writeFileSync(path.join(tmp, "EX-100.html"), makeHtml("EX-100"));
    fs.writeFileSync(path.join(tmp, "EX-100-192.html"), makeHtml("EX-100"));
  }, tmp => {
    const dupCustom = makeFixture("EX-100", 5, { page: "EX-100-192.html" });
    assert.throws(
      () => checkCatalogAndHtml(dupCustom.banks, { rootDir: tmp, full: true, ...dupCustom }),
      /Duplicate HTML shells for EX-100/
    );
  });
});

test("catches copy-paste mismatches inside exam HTML shells", () => {
  assert.throws(
    () => checkExamHtmlContent("EX-100.html", makeHtml("EX-100", { dataExam: "AB-620" }), "EX-100"),
    /data-exam="AB-620" does not match EX-100/
  );
  assert.throws(
    () => checkExamHtmlContent("EX-100.html", makeHtml("EX-100", { storageKey: "examtrainer.AB-620" }), "EX-100"),
    /missing examtrainer\.EX-100 storage key/
  );
  assert.throws(
    () => checkExamHtmlContent("EX-100.html", makeHtml("EX-100", { titleCode: "AB-620" }), "EX-100"),
    /<title> must start with "EX-100 · "/
  );
  assert.throws(
    () => checkExamHtmlContent("EX-100.html", makeHtml("EX-100", { omitLoader: true }), "EX-100"),
    /missing \.\/assets\/js\/data-loader\.js script/
  );
  assert.throws(
    () => checkExamHtmlContent("EX-100.html", makeHtml("EX-100").replace("</head>", '<link rel="stylesheet" href="./assets/css/exam.css"></head>'), "EX-100"),
    /instead of \.\/assets\/css\/exam\.css/
  );
});
