import { t } from "../languages.js";
import { statsOf, historyDate } from "../statistics.js";
import { esc, toast } from "./utils.js";
import { ALL, DATA, S, store } from "./state.js";
import { applyImport, parseImportPayload, syncProgress } from "./storage.js";

function summary({ p, history, hasHistory = true }) {
  const stats = statsOf(ALL, p);
  return [stats.done, stats.right, stats.done - stats.right, stats.flag, hasHistory ? history.length : "—"];
}

function preview(payload, restoring = false) {
  const parsed = parseImportPayload(payload);
  const baseline = store.value;
  const current = summary(S), incoming = summary(parsed);
  const labels = ["attempted", "sRight", "sWrong", "flagged", "histTitle"];
  const dialog = document.createElement("dialog");
  dialog.className = "progress-dialog";
  dialog.setAttribute("aria-labelledby", "importTitle");
  dialog.innerHTML = `<form>
    <h3 id="importTitle">${t(restoring ? "restoreTitle" : "bImport")} · ${esc(DATA.meta.code)}</h3>
    ${restoring ? `<small>${esc(historyDate(payload.exportedAt))}</small>` : ""}
    <table>
      <thead><tr><th scope="col">${t("lData")}</th>
        <th scope="col" class="num">${t("currentData")}</th>
        <th scope="col" class="num">${t(restoring ? "backupData" : "fileData")}</th></tr></thead>
      <tbody>${labels.map((key, i) => `<tr><th scope="row">${t(key)}</th>
        <td class="num">${current[i]}</td><td class="num">${incoming[i]}</td></tr>`).join("")}</tbody>
    </table>
    ${restoring ? "" : `<fieldset>
      <legend class="sr">${t("importMode")}</legend>
      <label><input name="method" type="radio" value="merge" checked>${t("mergeData")}</label>
      <label><input name="method" type="radio" value="replace">${t("replaceData")}</label>
    </fieldset>`}
    <p role="status"></p>
    ${parsed.hasHistory ? "" : `<p>${t("noHistory")}</p>`}
    ${S.exam?.phase === "run" ? `<p>${t("keepExam")}</p>` : ""}
    <div class="act">
      <button type="button" class="btn" data-no>${t("cancel")}</button>
      <button type="submit" class="btn" data-yes></button>
    </div>
  </form>`;
  const method = () => restoring ? "restore" : dialog.querySelector("input:checked").value;
  function showMethod() {
    const replace = method() !== "merge";
    const hint = dialog.querySelector('[role="status"]');
    hint.textContent = t(replace ? "replaceHint" : "mergeHint");
    hint.classList.toggle("warning", replace);
    const submit = dialog.querySelector("[data-yes]");
    submit.textContent = t(restoring ? "restore" : replace ? "replaceData" : "mergeData");
    submit.className = replace ? "btn danger" : "btn solid";
  }
  showMethod();
  dialog.addEventListener("change", showMethod);
  dialog.querySelector("[data-no]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.addEventListener("submit", event => {
    event.preventDefault();
    const choice = method();
    dialog.close();
    applyImport(parsed, choice, baseline);
  });
  document.body.append(dialog);
  dialog.showModal();
}

export async function importData(file) {
  try {
    const payload = JSON.parse(await file.text());
    syncProgress();
    preview(payload);
  } catch (err) {
    toast(err?.kind === "code" ? t("wrongCode", err.got, DATA.meta.code) : t("badFile"));
  }
}

export function restoreBackup() {
  syncProgress();
  try { preview(store.value.backup, true); }
  catch { toast(t("badFile")); }
}
