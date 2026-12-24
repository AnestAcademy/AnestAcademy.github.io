import { COSMIC_PLANETS } from "./catalog.js";

const themeKey = "examtrainer.theme";

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "light" ? "#ffffff" : "#000000";
}

function readStoredTheme() {
  try {
    const saved = localStorage.getItem(themeKey) || localStorage.getItem("examtrainer.index.theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* The switch still works without storage. */ }
  return null;
}

export function mountControls(plotApi) {
  const themeSwitch = document.getElementById("themeSwitch");
  const markerSwitch = document.getElementById("markerSwitch");
  const labelSwitch = document.getElementById("labelSwitch");
  const speedSwitch = document.getElementById("speedSwitch");
  const speedPanel = document.getElementById("speedPanel");
  const speedSlider = document.getElementById("speedSlider");
  const speedValue = document.getElementById("speedValue");
  const speedPresets = [...speedPanel.querySelectorAll(".speed-preset")];
  const planetSettingsSwitch = document.getElementById("planetSettingsSwitch");
  const planetDrawer = document.getElementById("planetDrawer");
  const planetDrawerBackdrop = document.getElementById("planetDrawerBackdrop");
  const planetDrawerClose = document.getElementById("planetDrawerClose");
  const planetDrawerList = document.getElementById("planetDrawerList");
  const planetDrawerCount = document.getElementById("planetDrawerCount");
  const planetToggleAll = document.getElementById("planetToggleAll");
  const plotEl = document.getElementById("plot");
  const markerModeKey = "examtrainer.markerMode";
  const labelModeKey = "examtrainer.showLabels";
  const starSpeedKey = "examtrainer.starSpeed";
  const cosmicPlanetsKey = "examtrainer.cosmicPlanets";

  function readStoredMarkerMode() {
    try {
      const saved = localStorage.getItem(markerModeKey);
      if (saved === "stars" || saved === "planets") return saved;
    } catch { /* Session-only preference. */ }
    return "stars";
  }

  function applyMarkerMode(mode) {
    const next = mode === "planets" ? "planets" : "stars";
    plotApi.setMarkerMode(next);
    markerSwitch.dataset.mode = next;
    markerSwitch.setAttribute("aria-pressed", String(next === "planets"));
    const label = next === "planets" ? "Switch exams to stars" : "Switch exams to planets";
    markerSwitch.setAttribute("aria-label", label);
    markerSwitch.title = label;
  }

  function readStoredShowLabels() {
    try {
      const saved = localStorage.getItem(labelModeKey);
      if (saved === "true" || saved === "false") return saved === "true";
    } catch { /* Session-only preference. */ }
    return false;
  }

  function applyShowLabels(show) {
    const state = show ? "shown" : "hidden";
    plotEl.dataset.labels = state;
    labelSwitch.dataset.labels = state;
    labelSwitch.setAttribute("aria-pressed", String(show));
    const label = show ? "Hide exam labels" : "Show exam labels";
    labelSwitch.setAttribute("aria-label", label);
    labelSwitch.title = label;
  }

  function readStoredStarSpeed() {
    try {
      const saved = parseFloat(localStorage.getItem(starSpeedKey));
      if (Number.isFinite(saved) && saved >= .2 && saved <= 4) return Math.round(saved * 10) / 10;
    } catch { /* Session-only preference. */ }
    return 1;
  }

  function applyStarSpeed(raw) {
    const min = parseFloat(speedSlider.min) || .2;
    const max = parseFloat(speedSlider.max) || 4;
    const val = Math.round(Math.min(max, Math.max(min, Number(raw) || 1)) * 10) / 10;
    plotApi.setStarSpeed(val);
    speedSlider.value = String(val);
    const ratio = (val - min) / (max - min);
    speedSlider.style.setProperty("--speed-p", ratio.toFixed(6));
    speedValue.textContent = val.toFixed(1) + "x";
    for (const btn of speedPresets) {
      const preset = parseFloat(btn.dataset.speed);
      const match = Math.abs(preset - val) < .05;
      btn.setAttribute("aria-current", match ? "true" : "false");
    }
  }

  function setSpeedPanelOpen(open) {
    if (open && planetDrawer.classList.contains("is-open")) setPlanetDrawerOpen(false);
    speedPanel.hidden = !open;
    speedSwitch.setAttribute("aria-expanded", String(open));
  }

  function readStoredCosmicPlanets() {
    const state = Object.fromEntries(COSMIC_PLANETS.map(p => [p.id, p.defaultVisible]));
    try {
      const raw = localStorage.getItem(cosmicPlanetsKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          for (const planet of COSMIC_PLANETS) {
            if (typeof parsed[planet.id] === "boolean") state[planet.id] = parsed[planet.id];
          }
        }
      }
    } catch { /* Session-only preference. */ }
    return state;
  }

  function saveCosmicPlanets(state) {
    try { localStorage.setItem(cosmicPlanetsKey, JSON.stringify(state)); } catch { /* Session-only preference. */ }
  }

  let cosmicPlanetState = readStoredCosmicPlanets();
  const planetRowControls = new Map();

  function syncPlanetDrawerUI() {
    let activeCount = 0;
    for (const planet of COSMIC_PLANETS) {
      const on = Boolean(cosmicPlanetState[planet.id]);
      if (on) activeCount++;
      const ctrl = planetRowControls.get(planet.id);
      if (ctrl) {
        ctrl.row.dataset.enabled = String(on);
        ctrl.toggle.setAttribute("aria-checked", String(on));
      }
    }
    planetDrawerCount.textContent = activeCount + "/" + COSMIC_PLANETS.length;
    planetToggleAll.textContent = activeCount > 0 ? "Hide all" : "Show all";
  }

  function applyCosmicPlanets(nextState, persist = false) {
    cosmicPlanetState = { ...cosmicPlanetState, ...nextState };
    plotApi.setCosmicPlanets(cosmicPlanetState);
    syncPlanetDrawerUI();
    if (persist) saveCosmicPlanets(cosmicPlanetState);
  }

  function setPlanetDrawerOpen(open) {
    if (open && !speedPanel.hidden) setSpeedPanelOpen(false);
    planetDrawer.classList.toggle("is-open", open);
    planetDrawerBackdrop.classList.toggle("is-open", open);
    planetDrawer.setAttribute("aria-hidden", String(!open));
    planetSettingsSwitch.setAttribute("aria-expanded", String(open));
    if (open) plotApi.syncCosmicPortraits();
  }

  for (const planet of COSMIC_PLANETS) {
    const row = document.createElement("li");
    row.className = "planet-row";
    row.dataset.enabled = "true";

    const info = document.createElement("div");
    info.className = "planet-row-info";

    const swatch = document.createElement("span");
    swatch.className = "planet-swatch";
    swatch.setAttribute("aria-hidden", "true");
    if (planet.swatchGlow) swatch.style.setProperty("--swatch-glow", planet.swatchGlow);

    const spinner = document.createElement("span");
    spinner.className = "planet-swatch-spinner";
    let thumbImg = null;
    if (planet.thumbSrc) {
      thumbImg = document.createElement("img");
      thumbImg.alt = "";
      thumbImg.width = 160;
      thumbImg.height = 160;
      if (!planet.live3d) {
        thumbImg.loading = "lazy";
        thumbImg.src = planet.thumbSrc;
      }
      spinner.appendChild(thumbImg);
    }
    if (planet.live3d) {
      const pCanvas = document.createElement("canvas");
      pCanvas.width = 160;
      pCanvas.height = 160;
      pCanvas.setAttribute("aria-hidden", "true");
      spinner.appendChild(pCanvas);
      plotApi.registerCosmicPortrait(planet.id, pCanvas, swatch, thumbImg, planet.thumbSrc);
    }

    const lighting = document.createElement("span");
    lighting.className = "planet-swatch-lighting";
    swatch.append(spinner, lighting);

    const meta = document.createElement("div");
    meta.className = "planet-meta";
    const nameEl = document.createElement("span");
    nameEl.className = "planet-name";
    nameEl.id = "planet-name-" + planet.id;
    nameEl.textContent = planet.name;
    meta.append(nameEl);
    info.append(swatch, meta);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "planet-toggle";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", "true");
    toggle.setAttribute("aria-labelledby", nameEl.id);
    toggle.addEventListener("click", () => {
      applyCosmicPlanets({ [planet.id]: !cosmicPlanetState[planet.id] }, true);
    });

    row.append(info, toggle);
    planetDrawerList.appendChild(row);
    planetRowControls.set(planet.id, { row, toggle });
  }

  planetSettingsSwitch.hidden = false;
  applyCosmicPlanets(cosmicPlanetState, false);
  planetSettingsSwitch.addEventListener("click", event => {
    event.stopPropagation();
    setPlanetDrawerOpen(!planetDrawer.classList.contains("is-open"));
  });
  planetDrawerClose.addEventListener("click", () => {
    setPlanetDrawerOpen(false);
    planetSettingsSwitch.focus({ preventScroll: true });
  });
  planetDrawerBackdrop.addEventListener("click", () => setPlanetDrawerOpen(false));
  planetToggleAll.addEventListener("click", () => {
    const anyVisible = COSMIC_PLANETS.some(p => cosmicPlanetState[p.id]);
    const next = Object.fromEntries(COSMIC_PLANETS.map(p => [p.id, !anyVisible]));
    applyCosmicPlanets(next, true);
  });

  {
    const min = parseFloat(speedSlider.min) || .2;
    const max = parseFloat(speedSlider.max) || 4;
    for (const btn of speedPresets) {
      const ratio = (parseFloat(btn.dataset.speed) - min) / (max - min);
      btn.style.setProperty("--p", ratio.toFixed(6));
    }
  }

  speedSwitch.hidden = false;
  applyStarSpeed(readStoredStarSpeed());
  speedSwitch.addEventListener("click", event => {
    event.stopPropagation();
    setSpeedPanelOpen(speedPanel.hidden);
  });
  speedSlider.addEventListener("input", () => {
    const val = parseFloat(speedSlider.value);
    applyStarSpeed(val);
    try { localStorage.setItem(starSpeedKey, String(val)); } catch { /* Session-only preference. */ }
  });
  speedValue.addEventListener("click", () => {
    applyStarSpeed(1);
    try { localStorage.setItem(starSpeedKey, "1"); } catch { /* Session-only preference. */ }
  });
  for (const btn of speedPresets) {
    btn.addEventListener("click", () => {
      const val = parseFloat(btn.dataset.speed);
      applyStarSpeed(val);
      try { localStorage.setItem(starSpeedKey, String(val)); } catch { /* Session-only preference. */ }
    });
  }
  document.addEventListener("click", event => {
    if (!speedPanel.hidden && !event.target.closest("#speedPanel, #speedSwitch")) setSpeedPanelOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && planetDrawer.classList.contains("is-open")) {
      event.preventDefault();
      setPlanetDrawerOpen(false);
      planetSettingsSwitch.focus({ preventScroll: true });
      return;
    }
    if (event.key === "Escape" && !speedPanel.hidden) {
      event.preventDefault();
      setSpeedPanelOpen(false);
      speedSwitch.focus({ preventScroll: true });
    }
  });

  markerSwitch.hidden = false;
  applyMarkerMode(readStoredMarkerMode());
  markerSwitch.addEventListener("pointerenter", () => plotApi.warmOrbitImages?.(), { once: true });
  markerSwitch.addEventListener("focus", () => plotApi.warmOrbitImages?.(), { once: true });
  markerSwitch.addEventListener("click", () => {
    const next = markerSwitch.dataset.mode === "planets" ? "stars" : "planets";
    applyMarkerMode(next);
    try { localStorage.setItem(markerModeKey, next); } catch { /* Session-only preference. */ }
  });

  labelSwitch.hidden = false;
  applyShowLabels(readStoredShowLabels());
  labelSwitch.addEventListener("click", () => {
    const show = labelSwitch.dataset.labels === "hidden";
    applyShowLabels(show);
    try { localStorage.setItem(labelModeKey, String(show)); } catch { /* Session-only preference. */ }
  });

  function updateThemeLabel() {
    const action = document.documentElement.dataset.theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
    themeSwitch.setAttribute("aria-label", action);
    themeSwitch.title = action;
  }

  function syncSharedTheme(theme) {
    if ((theme !== "light" && theme !== "dark") || theme === document.documentElement.dataset.theme) return;
    applyTheme(theme);
    updateThemeLabel();
    plotApi.repaint();
  }

  themeSwitch.hidden = false;
  updateThemeLabel();
  themeSwitch.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    syncSharedTheme(theme);
    try { localStorage.setItem(themeKey, theme); } catch { /* Session-only preference. */ }
  });
  window.addEventListener("storage", event => {
    if (event.key === themeKey) syncSharedTheme(event.newValue);
    if (event.key === markerModeKey) applyMarkerMode(event.newValue);
    if (event.key === labelModeKey) applyShowLabels(event.newValue === "true");
    if (event.key === starSpeedKey) applyStarSpeed(event.newValue);
    if (event.key === cosmicPlanetsKey) applyCosmicPlanets(readStoredCosmicPlanets(), false);
  });
  window.addEventListener("pageshow", () => {
    syncSharedTheme(readStoredTheme());
    applyMarkerMode(readStoredMarkerMode());
    applyShowLabels(readStoredShowLabels());
    applyStarSpeed(readStoredStarSpeed());
    applyCosmicPlanets(readStoredCosmicPlanets(), false);
  });
}
