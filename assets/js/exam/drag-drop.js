import { t, tx } from "../languages.js";
import { $, esc, ICON, strip, safeHTML } from "./utils.js";
import { DATA, BY_ID, S, rec, ansOf, ownsExam } from "./state.js";
import { blankAnswer, codeFrameHTML } from "./question.js";
import { editExam, editStudy } from "./storage.js";
import { renderMain, renderAside, refreshRecord } from "./study.js";
import { submitIfExpired } from "./mock-exam.js";

export function dragBoardHTML(q, answers, done, action) {
  const slotNumber = slot => `<span class="gh-slot-number" aria-hidden="true">[${slot + 1}]</span>`;
  const hasSlotLabels = q.layout === "matching";
  const renderSlot = (blank, slot) => {
    const value = answers?.[slot], filled = value != null;
    const answer = filled ? blank.opts[value]?.en : null;
    const slotAria = hasSlotLabels && blank.label?.en ? strip(blank.label.en) : t("dragSlot", slot + 1);
    const ariaLabel = answer ? `${slotAria} ${strip(answer)}` : slotAria;
    return `<span class="gh-drop-group" ${done ? `data-right="${value === blank.a ? 1 : 0}"` : ""}>
  <button type="button" class="gh-drop${filled ? "" : " is-empty"}" data-gh-slot="${slot}" ${done ? "disabled" : ""}
    aria-label="${esc(ariaLabel)}">${q.code ? slotNumber(slot) : ""}${answer ? safeHTML(answer) : esc(t("dragEmpty"))}</button>${filled && !done
        ? `<button type="button" class="gh-drop-clear" data-gh-clear="${slot}" aria-label="${esc(t("dragClear", slot + 1))}">×</button>` : ""}</span>`;
  };
  const renderRow = (blank, slot) => {
    if (!hasSlotLabels) return `<li>${slotNumber(slot)}${renderSlot(blank, slot)}</li>`;
    return `<li><div class="gh-slot-head">${slotNumber(slot)}${renderSlot(blank, slot)}</div><div class="gh-slot-label">${tx(blank.label)}</div></li>`;
  };
  const slots = q.code ? codeFrameHTML(q, renderSlot) : `<ol class="gh-sequence-slots${hasSlotLabels ? " gh-labeled-slots" : ""}" aria-label="${esc(t("dragSequence"))}">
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
  return `<div class="gh-code-frame gh-drag-board${q.code ? "" : " gh-drag-sequence"}" data-gh-drag-id="${esc(q.id)}" data-gh-action="${esc(action || "")}">
<ul class="gh-drag-bank" aria-label="${esc(t("dragOptions"))}">${bank}</ul>${slots}
  </div>`;
}

const getDragType = () => "application/x-" + DATA.meta.code.replaceAll("-", "").toLowerCase() + "-answer";

export function selectDragOption(board, selected) {
  board.querySelectorAll("[data-gh-option]").forEach(option =>
    option.setAttribute("aria-pressed", String(option === selected)));
}

export function selectedDragOption(board) {
  return board.querySelector('[data-gh-option][aria-pressed="true"]:not(:disabled)');
}

export function putDragAnswer(board, slot, choice) {
  const exam = board.dataset.ghAction === "eans", paper = S.exam;
  if (exam && (!ownsExam() || submitIfExpired() || paper.list[paper.pos]?.id !== board.dataset.ghDragId)) return;
  const q = exam ? paper.list[paper.pos] : BY_ID[board.dataset.ghDragId];
  const blank = q?.blanks[slot];
  if (!blank) return;
  const option = choice === null ? null : q.dragAnswer[choice];
  if (option === undefined) return;
  function place() {
    if (exam ? paper.phase !== "run" || paper.list[paper.pos] !== q : rec(q.id).done) return false;
    const answers = exam ? (paper.answers[paper.pos] ||= blankAnswer(q)) : ansOf(q);
    if (!q.allowReuse && option !== null && answers.includes(option)) return false;
    answers[slot] = option;
    const focus = `[data-gh-slot="${slot}"]`;
    if (exam) {
      renderMain();
      renderAside();
      $("#view").querySelector(focus)?.focus({ preventScroll: true });
    } else {
      refreshRecord(q.id, focus);
    }
  }
  if (exam) editExam(place);
  else editStudy(q.id, place);
}

export function useDragButton(event) {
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

export function bindDragEvents() {
  const dragType = getDragType();
  let activeDrag = null;
  const dragEl = target => typeof target?.closest === "function" ? target : target?.parentElement || null;
  const dragSlotFrom = target => {
    const group = dragEl(target)?.closest(".gh-drag-board .gh-drop-group");
    return group ? group.querySelector("[data-gh-slot]") : null;
  };
  const isOurDrag = (event, board) => {
    if (activeDrag && activeDrag.board === board) return true;
    const types = event.dataTransfer?.types;
    return !!(types && Array.from(types).includes(dragType) && selectedDragOption(board));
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
    transfer.setData(dragType, option.dataset.ghOption);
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
      : Number(event.dataTransfer?.getData(dragType));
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
}
