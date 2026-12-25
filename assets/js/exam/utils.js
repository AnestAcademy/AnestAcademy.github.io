import { t } from "../languages.js";

export const $ = s => document.querySelector(s);
export const $$ = s => Array.from(document.querySelectorAll(s));

const HTML_FORMAT_TAG_RE = /<\/?(?:p|br|hr|b|strong|em|i|code|pre|ul|ol|li|h[1-6]|div|span|table|thead|tbody|tr|th|td|blockquote|sup|sub|a)\b[^>]*>/gi;
const SAFE_TOKEN_RE = /(&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);)|<(br|hr)\s*\/?>|<(\/?)(p|b|strong|em|i|code|pre|ul|ol|li|h[2-6]|blockquote|sup|sub|table|thead|tbody|tr|th|td)\s*>|<a\s+href=(?:"(https?:\/\/[^"<>\s]+)"|'(https?:\/\/[^'<>\s]+)')(?:\s+(?:target=(?:"_blank"|'_blank')|rel=(?:"[^"]*"|'[^']*')))*\s*>|(<\/a\s*>)/gi;

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function decodeEntities(s) {
  return String(s ?? "")
    .replace(/&#x([0-9a-fA-F]+);/g, (m, hex) => {
      const cp = parseInt(hex, 16);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    })
    .replace(/&#(\d+);/g, (m, dec) => {
      const cp = parseInt(dec, 10);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    })
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&");
}

export function strip(s) {
  return decodeEntities(String(s ?? "").replace(HTML_FORMAT_TAG_RE, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function safeHTML(s) {
  const input = String(s ?? "");
  let out = "";
  let last = 0;
  SAFE_TOKEN_RE.lastIndex = 0;
  let match;
  while ((match = SAFE_TOKEN_RE.exec(input)) !== null) {
    if (match.index > last) out += esc(input.slice(last, match.index));
    const [raw, entity, voidTag, slash, tag, hrefD, hrefS, closeA] = match;
    if (entity) out += entity;
    else if (voidTag) out += `<${voidTag.toLowerCase()}>`;
    else if (tag) out += `<${slash}${tag.toLowerCase()}>`;
    else if (hrefD || hrefS) out += `<a href="${esc(decodeEntities(hrefD || hrefS))}" target="_blank" rel="noopener noreferrer">`;
    else if (closeA) out += "</a>";
    else out += esc(raw);
    last = SAFE_TOKEN_RE.lastIndex;
  }
  if (last < input.length) out += esc(input.slice(last));
  return out;
}

export const ICON = {
  flag: '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1.6 1v12M1.6 1.6h8.8l-2 3.2 2 3.2H1.6z" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.5v8m0 0 3-3m-3 3-3-3M1.5 12.5h11" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  up: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 9.5v-8m0 0 3 3m-3-3-3 3M1.5 12.5h11" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  trash: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 3.5h10M5.5 3.5V2h3v1.5M3.2 3.5l.6 9h6.4l.6-9M6 6v4M8 6v4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bulb: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 12h4M6.5 14h3M8 2a4.5 4.5 0 0 0-2.6 8.2c.4.3.6.8.6 1.3v.5h4v-.5c0-.5.2-1 .6-1.3A4.5 4.5 0 0 0 8 2z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grip: '<svg class="gh-drag-grip" viewBox="0 0 10 14" aria-hidden="true"><circle cx="3" cy="3" r="1.15"/><circle cx="7" cy="3" r="1.15"/><circle cx="3" cy="7" r="1.15"/><circle cx="7" cy="7" r="1.15"/><circle cx="3" cy="11" r="1.15"/><circle cx="7" cy="11" r="1.15"/></svg>'
};

export const pad2 = n => String(n).padStart(2, "0");
export const clock = s => `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
export const isPlainObj = v => !!v && typeof v === "object" && !Array.isArray(v);

export function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function openModalDialog(className, { closeOnAnyClick = false } = {}) {
  const trigger = document.activeElement;
  const dlg = document.createElement("dialog");
  dlg.className = className;
  let confirmed = false;
  let pressInside = false;
  if (closeOnAnyClick) {
    dlg.addEventListener("click", () => dlg.close());
  } else {
    dlg.addEventListener("pointerdown", ev => { pressInside = ev.target !== dlg; });
    dlg.addEventListener("click", ev => {
      const ignore = pressInside;
      pressInside = false;
      if (!ignore && ev.target === dlg) dlg.close();
    });
  }
  dlg.addEventListener("close", () => {
    dlg.remove();
    if (!dlg.dataset.silentClose && !confirmed && trigger && trigger.isConnected && typeof trigger.focus === "function") {
      trigger.focus({ preventScroll: true });
    }
  }, { once: true });
  return {
    dlg,
    confirm() { confirmed = true; dlg.close(); }
  };
}

export function dialog(title, body, confirmLabel, onYes, danger) {
  const { dlg, confirm } = openModalDialog("modal-dialog");
  dlg.setAttribute("aria-labelledby", "dlgTitle");
  dlg.innerHTML = `<div class="box"><h3 id="dlgTitle">${esc(title)}</h3><p>${esc(body)}</p>
<div class="act"><button type="button" class="btn" data-no>${esc(t("cancel"))}</button>
${confirmLabel ? `<button type="button" class="btn ${danger ? "danger" : "solid"}" data-yes>${esc(confirmLabel)}</button>` : ""}</div></div>`;
  dlg.addEventListener("click", ev => {
    if (ev.target.closest?.("[data-no]")) dlg.close();
    else if (ev.target.closest?.("[data-yes]")) { confirm(); onYes && onYes(); }
  });
  document.body.appendChild(dlg);
  dlg.showModal();
  (dlg.querySelector("[data-yes]") || dlg.querySelector("[data-no]"))?.focus();
  return dlg;
}

export function helpDialog() {
  const rows = [["A–E", t("kPick")], ["Enter", t("kCheck")], ["F", t("kFlag")], ["← →", t("kNav")], ["?", t("kHelp")], ["Esc", t("kEsc")]];
  const { dlg } = openModalDialog("modal-dialog");
  dlg.setAttribute("aria-labelledby", "helpDlgTitle");
  dlg.innerHTML = `<div class="box"><h3 id="helpDlgTitle">${esc(t("keysTitle"))}</h3>
<div class="keys" style="margin-bottom:16px">${rows.map(([k, d]) => `<div class="keyrow"><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join("")}</div>
<div class="act"><button type="button" class="btn" data-no>${esc(t("close"))}</button></div></div>`;
  dlg.addEventListener("click", ev => { if (ev.target.closest?.("[data-no]")) dlg.close(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  dlg.querySelector("[data-no]")?.focus();
  return dlg;
}

export function examTipDialog(tip) {
  if (!tip) return;
  const renderKwCards = groups => (groups || []).map(({ tone, heading, meta, items: words, note }) => `<div class="tip-kw-card is-${esc(tone)}">
  <div class="tip-kw-head"><strong>${esc(heading)}</strong><span class="tip-kw-meta">${esc(meta)}</span></div>
  <ul class="tip-chips">${words.map(([word, count]) => `<li class="tip-chip"><span>${esc(word)}</span><em>${esc(count)}</em></li>`).join("")}</ul>
  ${note ? `<p class="tip-footnote">${esc(note)}</p>` : ""}
</div>`).join("");

  const hasColumns = Array.isArray(tip.columns) && tip.columns.length > 0;
  let bodyHTML = "";
  let boxMod = "";
  if (hasColumns) {
    boxMod = tip.columns.length >= 3 ? " has-cols has-3cols" : " has-cols";
    bodyHTML = `<div class="tip-grid tip-grid-${tip.columns.length}">
    ${tip.columns.map((col, idx) => `<section class="tip-col${idx > 0 ? " tip-col-right" : ""}">
      ${col.title ? `<h4 class="tip-col-title">${esc(col.title)}</h4>` : ""}
      <div class="tip-kw-stack">${renderKwCards(col.keywordGroups)}</div>
    </section>`).join("")}
  </div>`;
  } else {
    const items = (tip.points || []).map(({ badge, heading, body }) => `<li class="tip-item">
  <span class="tip-badge">${esc(badge)}</span>
  <div><strong>${esc(heading)}</strong><p>${esc(body)}</p></div>
</li>`).join("");
    const keywordSections = renderKwCards(tip.keywordGroups);
    const hasRight = keywordSections.length > 0;
    if (hasRight) boxMod = " has-cols";
    bodyHTML = `<div class="${hasRight ? "tip-grid" : ""}">
    <section class="tip-col">
      ${tip.leftTitle ? `<h4 class="tip-col-title">${esc(tip.leftTitle)}</h4>` : ""}
      ${tip.lead ? `<p class="tip-lead">${esc(tip.lead)}</p>` : ""}
      <ul class="tip-list">${items}</ul>
    </section>
    ${hasRight ? `<section class="tip-col tip-col-right">
      ${tip.rightTitle ? `<h4 class="tip-col-title">${esc(tip.rightTitle)}</h4>` : ""}
      <div class="tip-kw-stack">${keywordSections}</div>
    </section>` : ""}
  </div>`;
  }

  const { dlg } = openModalDialog("modal-dialog");
  dlg.setAttribute("aria-labelledby", "examTipTitle");
  dlg.innerHTML = `<div class="box tip-box${boxMod}">
  <div class="tip-head">
    <span class="tip-icon" aria-hidden="true">${ICON.bulb}</span>
    <h3 id="examTipTitle">${esc(tip.title)}</h3>
    <button type="button" class="icb tip-close" data-no aria-label="${esc(t("close"))}" title="${esc(t("close"))}">×</button>
  </div>
  ${bodyHTML}
  <div class="act tip-act"><button type="button" class="btn solid" data-no>${esc(t("examTipClose"))}</button></div>
</div>`;
  dlg.addEventListener("click", ev => { if (ev.target.closest?.("[data-no]")) dlg.close(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  if (hasColumns && tip.columns.length >= 3) {
    const grid = dlg.querySelector(".tip-grid-3");
    const firstOk = grid?.querySelector(".tip-col:first-child .tip-kw-card.is-ok");
    const syncOkHeight = () => {
      const h = firstOk?.getBoundingClientRect?.().height;
      if (grid && h > 0) grid.style.setProperty("--tip-ok-h", Math.ceil(h) + "px");
    };
    syncOkHeight();
    window.addEventListener?.("resize", syncOkHeight);
    dlg.addEventListener("close", () => window.removeEventListener?.("resize", syncOkHeight), { once: true });
  }
  dlg.querySelector(".tip-act [data-no]")?.focus();
  return dlg;
}

export function zoom(src) {
  const { dlg } = openModalDialog("modal-dialog zoom-dialog", { closeOnAnyClick: true });
  dlg.setAttribute("aria-label", t("close"));
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  dlg.appendChild(img);
  document.body.appendChild(dlg);
  dlg.showModal();
  return dlg;
}

let toastTimer = null;
export function toast(msg) {
  $$(".toast").forEach(n => n.remove());
  const n = document.createElement("div");
  n.className = "toast";
  n.textContent = msg;
  n.setAttribute("role", "status");
  document.body.appendChild(n);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => n.remove(), 2800);
}
