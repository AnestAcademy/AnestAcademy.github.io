import { t } from "../languages.js";

export const $ = s => document.querySelector(s);
export const $$ = s => Array.from(document.querySelectorAll(s));
export const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const ICON = {
  flag: '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1.6 1v12M1.6 1.6h8.8l-2 3.2 2 3.2H1.6z" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.5v8m0 0 3-3m-3 3-3-3M1.5 12.5h11" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  up: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 9.5v-8m0 0 3 3m-3-3-3 3M1.5 12.5h11" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  trash: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 3.5h10M5.5 3.5V2h3v1.5M3.2 3.5l.6 9h6.4l.6-9M6 6v4M8 6v4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bulb: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 12h4M6.5 14h3M8 2a4.5 4.5 0 0 0-2.6 8.2c.4.3.6.8.6 1.3v.5h4v-.5c0-.5.2-1 .6-1.3A4.5 4.5 0 0 0 8 2z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grip: '<svg class="gh-drag-grip" viewBox="0 0 10 14" aria-hidden="true"><circle cx="3" cy="3" r="1.15"/><circle cx="7" cy="3" r="1.15"/><circle cx="3" cy="7" r="1.15"/><circle cx="7" cy="7" r="1.15"/><circle cx="3" cy="11" r="1.15"/><circle cx="7" cy="11" r="1.15"/></svg>'
};

export const strip = s => String(s ?? "").replace(/<[^>]+>/g, " ");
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

export function dialog(title, body, confirmLabel, onYes, danger) {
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

export function helpDialog() {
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

export function examTipDialog(tip) {
  if (!tip) return;
  const items = tip.points.map(({ badge, heading, body }) => `<li class="tip-item">
  <span class="tip-badge">${esc(badge)}</span>
  <div><strong>${esc(heading)}</strong><p>${esc(body)}</p></div>
</li>`).join("");
  const keywordSections = (tip.keywordGroups || []).map(({ tone, heading, meta, items: words, note }) => `<div class="tip-kw-card is-${esc(tone)}">
  <div class="tip-kw-head"><strong>${esc(heading)}</strong><span class="tip-kw-meta">${esc(meta)}</span></div>
  <ul class="tip-chips">${words.map(([word, count]) => `<li class="tip-chip"><span>${esc(word)}</span><em>${esc(count)}</em></li>`).join("")}</ul>
  ${note ? `<p class="tip-footnote">${esc(note)}</p>` : ""}
</div>`).join("");
  const hasRight = keywordSections.length > 0;
  const ov = document.createElement("div");
  ov.className = "ov";
  ov.innerHTML = `<div class="box tip-box${hasRight ? " has-cols" : ""}" role="dialog" aria-modal="true" aria-labelledby="examTipTitle">
  <div class="tip-head">
    <span class="tip-icon" aria-hidden="true">${ICON.bulb}</span>
    <h3 id="examTipTitle">${esc(tip.title)}</h3>
    <button type="button" class="icb tip-close" data-no aria-label="${esc(t("close"))}" title="${esc(t("close"))}">×</button>
  </div>
  <div class="${hasRight ? "tip-grid" : ""}">
    <section class="tip-col">
      ${tip.leftTitle ? `<h4 class="tip-col-title">${esc(tip.leftTitle)}</h4>` : ""}
      ${tip.lead ? `<p class="tip-lead">${esc(tip.lead)}</p>` : ""}
      <ul class="tip-list">${items}</ul>
    </section>
    ${hasRight ? `<section class="tip-col tip-col-right">
      ${tip.rightTitle ? `<h4 class="tip-col-title">${esc(tip.rightTitle)}</h4>` : ""}
      <div class="tip-kw-stack">${keywordSections}</div>
    </section>` : ""}
  </div>
  <div class="act tip-act"><button class="btn solid" data-no>${esc(t("examTipClose"))}</button></div>
</div>`;
  document.body.appendChild(ov);
  ov.addEventListener("click", ev => { if (ev.target === ov || ev.target.closest("[data-no]")) ov.remove(); });
  ov.querySelector(".tip-act [data-no]").focus();
}

export function zoom(src) {
  const ov = document.createElement("div");
  ov.className = "ov zoom";
  ov.innerHTML = `<img src="${src}" alt="">`;
  ov.addEventListener("click", () => ov.remove());
  document.body.appendChild(ov);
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
