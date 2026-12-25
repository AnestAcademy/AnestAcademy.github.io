import { EXAMS, COSMIC_PLANETS, TAU as tau } from "./catalog.js";
import { createLiquidCore } from "./planets/core.js";
import { createRingedPlanet } from "./planets/ringed.js";
import { createIceMoonPlanet } from "./planets/ice-moon.js";
import { createShatteredPlanet } from "./planets/shattered.js";
import { createDeepSpaceBackdrops } from "./backdrops.js";
import { onPlanetContextRestored } from "./webgl-utils.js";

function loop(samples, pointAt) {
  return Array.from({ length: samples + 1 }, (_, i) => pointAt(tau * i / samples));
}

// The rotating magnetic torus from the original practice page.
function torusSurface(u, v) {
  const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
  const tube = .846 * (.32 + .035 * Math.cos(3 * u));
  const radius = 1 + tube * cv;
  return {
    x: radius * cu, y: radius * su, z: tube * sv + .18 * Math.sin(2 * u),
    nx: cv * cu, ny: cv * su, nz: sv,
    inner: Math.max(0, -cv)
  };
}

function wovenOrbitPoint(orbit, angle) {
  const x = orbit.rx * Math.cos(angle);
  const across = orbit.ry * Math.sin(angle);
  const y = across * Math.cos(orbit.inclination);
  const c = Math.cos(orbit.heading), s = Math.sin(orbit.heading);
  return {
    x: x * c - y * s,
    y: x * s + y * c,
    z: across * Math.sin(orbit.inclination)
  };
}

// Bake the glow, flare rays and comet ring once, rather than blurring every frame.
function makeOrbitSprite(kind, rgb, lightTheme, twinkles = false) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 96;
  const art = sprite.getContext("2d");
  if (!art) return sprite;
  const ink = alpha => "rgb(" + rgb + " / " + alpha + ")";
  const core = lightTheme ? ink(1) : "#fffcf8";
  const comet = kind === "comet";
  art.translate(48, 48);

  const halo = art.createRadialGradient(0, 0, 0, 0, 0, comet ? 48 : 47);
  if (comet) {
    halo.addColorStop(0, lightTheme ? ink(.98) : "rgb(255 252 255 / .98)");
    halo.addColorStop(.35, ink(.56));
  } else {
    halo.addColorStop(0, ink(lightTheme ? .66 : .92));
    halo.addColorStop(.23, ink(.48));
    halo.addColorStop(.57, ink(.12));
  }
  halo.addColorStop(1, ink(0));
  art.fillStyle = halo;
  art.fillRect(-48, -48, 96, 96);

  if (comet) {
    const ringScale = 48 / 13.5;
    art.strokeStyle = ink(.72);
    art.lineWidth = .9 * ringScale;
    art.beginPath();
    art.arc(0, 0, 5.7 * ringScale, 0, tau);
    art.stroke();
    return sprite;
  }

  if (kind === "flare") {
    for (const [angle, length] of [[0, 42], [tau / 4, 42], [tau / 8, 24], [-tau / 8, 24]]) {
      art.save();
      art.rotate(angle);
      const ray = art.createLinearGradient(-length, 0, length, 0);
      ray.addColorStop(0, ink(0));
      ray.addColorStop(.24, ink(.72));
      ray.addColorStop(.5, core);
      ray.addColorStop(.76, ink(.72));
      ray.addColorStop(1, ink(0));
      art.fillStyle = ray;
      art.beginPath();
      art.moveTo(-length, 0);
      art.lineTo(0, -2.5);
      art.lineTo(length, 0);
      art.lineTo(0, 2.5);
      art.fill();
      art.restore();
    }
  }
  if (!twinkles) {
    art.fillStyle = core;
    art.beginPath();
    art.arc(0, 0, 7.5, 0, tau);
    art.fill();
  }
  return sprite;
}

// Bake reusable radial glow sprites once per theme instead of creating ~120 CanvasGradients per frame.
function makeRadialGlowSprite(rgb, stop0, midPos, stopMid, size = 64) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const art = sprite.getContext("2d");
  if (!art) return sprite;
  const half = size / 2;
  const g = art.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, "rgb(" + rgb + " / " + stop0 + ")");
  g.addColorStop(midPos, "rgb(" + rgb + " / " + stopMid + ")");
  g.addColorStop(1, "rgb(" + rgb + " / 0)");
  art.fillStyle = g;
  art.fillRect(0, 0, size, size);
  return sprite;
}

function makeEdgeRaySprite(rgb, lightTheme) {
  const sprite = document.createElement("canvas");
  sprite.width = 128;
  sprite.height = 16;
  const art = sprite.getContext("2d");
  if (!art) return sprite;
  const coreCol = lightTheme ? "rgb(" + rgb + ")" : "rgb(255 254 255)";
  const g = art.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, "rgb(" + rgb + " / 0)");
  g.addColorStop(.32, "rgb(" + rgb + " / .58)");
  g.addColorStop(.5, coreCol);
  g.addColorStop(.68, "rgb(" + rgb + " / .58)");
  g.addColorStop(1, "rgb(" + rgb + " / 0)");
  art.fillStyle = g;
  art.beginPath();
  art.moveTo(0, 8);
  art.lineTo(64, 0);
  art.lineTo(128, 8);
  art.lineTo(64, 16);
  art.closePath();
  art.fill();
  return sprite;
}

function makeCometHeadSprite(lightTheme) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const art = sprite.getContext("2d");
  if (!art) return sprite;
  const rgb = lightTheme ? "118, 52, 214" : "224, 168, 255";
  const g = art.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, lightTheme ? "rgba(96, 36, 198, 0.98)" : "rgba(255, 252, 255, 0.98)");
  g.addColorStop(.35, `rgba(${rgb}, ${lightTheme ? .62 : .66})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  art.fillStyle = g;
  art.fillRect(0, 0, 64, 64);
  return sprite;
}

// Bake the astrolabe compass star layers once per theme so drawGuideCompassStar avoids per-frame shadowBlur and gradients.
function makeCompassSprites(isLight) {
  const U = 42;
  const ringInk = isLight ? "rgb(14 104 94 / .94)" : "rgb(68 192 172 / .90)";
  const innerRingInk = isLight ? "rgb(20 122 110 / .70)" : "rgb(50 166 148 / .58)";
  const starMid = isLight ? "rgb(18 128 114 / .94)" : "rgb(42 176 154 / .94)";
  const starEdge = isLight ? "rgb(10 86 76 / .98)" : "rgb(14 120 104 / .98)";
  const glowRgb = isLight ? "18, 124, 110" : "28, 164, 144";
  const rayRgb = isLight ? "22, 136, 122" : "72, 198, 178";

  const aura = document.createElement("canvas");
  aura.width = aura.height = 128;
  const aCtx = aura.getContext("2d");
  if (aCtx) {
    const g = aCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${glowRgb}, ${isLight ? .52 : .64})`);
    g.addColorStop(.26, `rgba(${glowRgb}, ${isLight ? .26 : .34})`);
    g.addColorStop(.60, `rgba(${glowRgb}, ${isLight ? .07 : .10})`);
    g.addColorStop(1, `rgba(${glowRgb}, 0)`);
    aCtx.fillStyle = g;
    aCtx.fillRect(0, 0, 128, 128);
  }

  const emblem = document.createElement("canvas");
  emblem.width = emblem.height = 192;
  const eCtx = emblem.getContext("2d");
  if (eCtx) {
    eCtx.translate(96, 96);
    eCtx.shadowColor = `rgba(${glowRgb}, ${isLight ? .36 : .52})`;
    eCtx.shadowBlur = U * (isLight ? .26 : .44);
    eCtx.strokeStyle = ringInk;
    eCtx.lineWidth = U * .072;
    eCtx.beginPath();
    eCtx.arc(0, 0, U, 0, tau);
    eCtx.stroke();

    eCtx.strokeStyle = innerRingInk;
    eCtx.lineWidth = U * .044;
    eCtx.beginPath();
    eCtx.arc(0, 0, U * .76, 0, tau);
    eCtx.stroke();

    const cross = U * 1.28;
    eCtx.strokeStyle = ringInk;
    eCtx.lineCap = "round";
    eCtx.lineWidth = U * .058;
    eCtx.beginPath();
    eCtx.moveTo(-cross, 0);
    eCtx.lineTo(cross, 0);
    eCtx.moveTo(0, -cross);
    eCtx.lineTo(0, cross);
    eCtx.stroke();

    const starFill = eCtx.createRadialGradient(0, 0, 0, 0, 0, U * .88);
    starFill.addColorStop(0, isLight ? "#f4fffd" : "#e4faf6");
    starFill.addColorStop(.24, isLight ? "rgb(164 226 216 / .94)" : "rgb(148 228 214 / .94)");
    starFill.addColorStop(.50, starMid);
    starFill.addColorStop(1, starEdge);
    eCtx.fillStyle = starFill;

    const dTip = U * .50, dBase = U * .20, dHalf = U * .095;
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, py = ca;
      eCtx.beginPath();
      eCtx.moveTo(0, 0);
      eCtx.lineTo(ca * dBase + px * dHalf, sa * dBase + py * dHalf);
      eCtx.lineTo(ca * dTip, sa * dTip);
      eCtx.lineTo(ca * dBase - px * dHalf, sa * dBase - py * dHalf);
      eCtx.closePath();
      eCtx.fill();
    }

    const tip = U * .94, ctrl = U * .04;
    eCtx.beginPath();
    eCtx.moveTo(0, -tip);
    eCtx.quadraticCurveTo(ctrl, -ctrl, tip, 0);
    eCtx.quadraticCurveTo(ctrl, ctrl, 0, tip);
    eCtx.quadraticCurveTo(-ctrl, ctrl, -tip, 0);
    eCtx.quadraticCurveTo(-ctrl, -ctrl, 0, -tip);
    eCtx.closePath();
    eCtx.fill();
  }

  const rays = document.createElement("canvas");
  rays.width = rays.height = 192;
  const rCtx = rays.getContext("2d");
  if (rCtx) {
    rCtx.translate(96, 96);
    const rayCore = isLight ? `rgba(${rayRgb}, 0.94)` : "#d4f7f0";
    for (const [angle, length] of [[0, U * 1.62], [tau / 4, U * 1.62], [tau / 8, U * .94], [-tau / 8, U * .94]]) {
      rCtx.save();
      rCtx.rotate(angle);
      const ray = rCtx.createLinearGradient(-length, 0, length, 0);
      ray.addColorStop(0, `rgba(${rayRgb}, 0)`);
      ray.addColorStop(.24, `rgba(${rayRgb}, ${isLight ? .52 : .62})`);
      ray.addColorStop(.5, rayCore);
      ray.addColorStop(.76, `rgba(${rayRgb}, ${isLight ? .52 : .62})`);
      ray.addColorStop(1, `rgba(${rayRgb}, 0)`);
      rCtx.fillStyle = ray;
      rCtx.beginPath();
      rCtx.moveTo(-length, 0);
      rCtx.lineTo(0, -U * .115);
      rCtx.lineTo(length, 0);
      rCtx.lineTo(0, U * .115);
      rCtx.fill();
      rCtx.restore();
    }
  }

  const core = document.createElement("canvas");
  core.width = core.height = 96;
  const cCtx = core.getContext("2d");
  if (cCtx) {
    cCtx.translate(48, 48);
    const coreR = U * .32;
    const hiX = -coreR * .24, hiY = -coreR * .28;
    const coreGrad = cCtx.createRadialGradient(hiX, hiY, 0, 0, 0, coreR);
    if (!isLight) {
      coreGrad.addColorStop(0, "rgba(240, 255, 252, 0.94)");
      coreGrad.addColorStop(.52, "rgba(54, 196, 172, 0.92)");
      coreGrad.addColorStop(1, "rgba(12, 124, 108, 0.98)");
      cCtx.shadowColor = "rgba(42, 182, 160, 0.56)";
      cCtx.shadowBlur = coreR * 1.35;
    } else {
      coreGrad.addColorStop(0, "#f8fffe");
      coreGrad.addColorStop(.54, "rgba(15, 118, 106, 0.88)");
      coreGrad.addColorStop(1, "rgba(9, 86, 76, 1)");
      cCtx.shadowColor = "rgba(15, 118, 106, 0.58)";
      cCtx.shadowBlur = coreR * 1.55;
    }
    cCtx.fillStyle = coreGrad;
    cCtx.beginPath();
    cCtx.arc(0, 0, coreR, 0, tau);
    cCtx.fill();
  }

  return { aura, emblem, rays, core, unit: U };
}

function makeSegBuf(maxSegs) {
  return { data: new Float32Array(maxSegs * 4), len: 0 };
}

function pushSeg(buf, x0, y0, x1, y1) {
  const i = buf.len;
  const d = buf.data;
  d[i] = x0;
  d[i + 1] = y0;
  d[i + 2] = x1;
  d[i + 3] = y1;
  buf.len = i + 4;
}

function traceSegs(targetCtx, buf) {
  const len = buf.len;
  if (!len) return false;
  const d = buf.data;
  targetCtx.beginPath();
  let lastX = NaN, lastY = NaN;
  for (let i = 0; i < len; i += 4) {
    const x0 = d[i], y0 = d[i + 1], x1 = d[i + 2], y1 = d[i + 3];
    if (x0 !== lastX || y0 !== lastY) targetCtx.moveTo(x0, y0);
    targetCtx.lineTo(x1, y1);
    lastX = x1;
    lastY = y1;
  }
  return true;
}

export function mountFieldPlot() {
  const plot = document.getElementById("plot");
  const canvas = document.getElementById("fieldPlot");
  const frontCanvas = document.getElementById("fieldPlotFront");
  const deepSpaceBackdrops = createDeepSpaceBackdrops();
  const ctx = canvas.getContext("2d");
  const frontCtx = frontCanvas.getContext("2d");
  const card = document.getElementById("destinationCard");
  const leader = document.getElementById("destinationLeader");
  const leaderGlow = document.getElementById("leaderGlow");
  const leaderLine = document.getElementById("leaderLine");
  const leaderStart = document.getElementById("leaderStart");
  const leaderEndHalo = document.getElementById("leaderEndHalo");
  const leaderEnd = document.getElementById("leaderEnd");
  const planetFrame = document.getElementById("planetFrame");
  const planetSpinner = document.getElementById("planetSpinner");
  const starPortraitReticle = document.getElementById("starPortraitReticle");
  const planetGlint = planetFrame.querySelector(".planet-orbit-glint");
  const planetImg = document.getElementById("planetImg");
  const planetCanvas = document.getElementById("planetCanvas");
  const destLink = document.getElementById("destLink");
  const motionButton = document.getElementById("motionSwitch");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const horizontalStretch = 1.0506;
  const systemScale = .9;
  const meshScale = .59213;
  const smallGuide = { rx: 1.60, ry: .68, tilt: -.36, widthStretch: .874, portraitStretch: { angle: -.9251, major: 1.08, minor: .82 } };
  const guideStar = { speed: -.064, phase: 3.72 };
  const goldCosmicPlanets = [
    { id: "ignis-55e", phase: 1.80, radius: 11.4 },
    { id: "aurelia-prime", phase: 4.10, radius: 11.8 }
  ];
  const tracerTrack = { rx: 2.17, ry: .7, tilt: .32, heightStretch: 1.155, portraitStretch: { angle: .7582, major: .855, minor: 1 } };
  const tracerComet = { speed: -.0714, phase: 4.95, tailSteps: 30, tailStep: .022 };
  const evapOrbit = { speed: -.0714, phase: 4.95 + Math.PI, tailRadii: 6.85 };
  const tracerGlowRadius = 6;
  const tracerExtentX = Math.hypot(tracerTrack.rx * Math.cos(tracerTrack.tilt), tracerTrack.ry * Math.sin(tracerTrack.tilt));
  const camDepth = 6.2;
  function orbitZMax(rx, ry) {
    return Math.sqrt(Math.max(0, rx * rx - ry * ry));
  }
  function orbitDepthZoom(zMax, sinA) {
    const z = Math.min(camDepth * .52, Math.max(0, zMax));
    return (camDepth / (camDepth - z * sinA)) * Math.sqrt(1 - (z / camDepth) ** 2);
  }
  const examDepthRange = .32;
  const examOrbits = {
    Anthropic: { rx: 1.2668278, ry: .4760954, tilt: Math.atan(.25 * horizontalStretch), widthStretch: .913, speed: .092, phase: -.78, time: 0 },
    Microsoft: { rx: 1.94, ry: 1.02, tilt: -.25, heightStretch: .98, portraitStretch: { angle: 2.2414, major: 1.28, minor: .76 }, speed: .057, phase: .79, time: 0 }
  };
  const examTracks = Object.values(examOrbits);
  const outerExamRadius = Math.max(...examTracks.map(orbit => orbit.rx));
  const examExtents = examTracks.map(orbit => {
    const c = Math.cos(orbit.tilt), s = Math.sin(orbit.tilt);
    return {
      x: Math.hypot(orbit.rx * c, orbit.ry * s) * horizontalStretch,
      y: Math.hypot(orbit.rx * s, orbit.ry * c)
    };
  });
  const examExtentX = Math.max(...examExtents.map(extent => extent.x));
  const examExtentY = Math.max(...examExtents.map(extent => extent.y));
  const goldOrbit = { speed: .048 };
  const wovenOrbits = [
    goldOrbit,
    { rx: 1.41, ry: 1.03, heading: -.70, inclination: .40, speed: -.1088 },
    { rx: 1.18, ry: .78, heading: .95, inclination: .53, speed: .128 }
  ];
  const orbitLights = [
    { orbit: 0, kind: "flare", tone: "gold", phase: .64, size: 29, twinkles: true, core: "#fffbeb" },
    { orbit: 0, kind: "comet", tone: "amber", phase: 2.96, size: 16, trail: .45 },
    { orbit: 1, kind: "flare", tone: "ice", phase: 2.62, size: 23, speedFactor: .85, twinkles: true, core: "#f0f9ff" },
    { orbit: 1, kind: "bead", tone: "blue", phase: 5.95, size: 9 },
    { orbit: 2, kind: "flare", tone: "violet", phase: 1.95, size: 19, speedFactor: .85 },
    { orbit: 2, kind: "bead", tone: "violet", phase: 5.32, size: 13 }
  ];
  const curves = [
    ...Array.from({ length: 40 }, (_, i) => loop(72, u => torusSurface(u, 2 * u + tau * i / 40))),
    ...Array.from({ length: 44 }, (_, i) => loop(24, v => torusSurface(tau * i / 44, v)))
  ];
  const maxTorusSegs = curves.reduce((sum, curve) => sum + curve.length - 1, 0);
  const torusSegs = {
    farBack: makeSegBuf(maxTorusSegs),
    farFront: makeSegBuf(maxTorusSegs),
    farInner: makeSegBuf(maxTorusSegs),
    farSpec: makeSegBuf(maxTorusSegs),
    nearBack: makeSegBuf(maxTorusSegs),
    nearFront: makeSegBuf(maxTorusSegs),
    nearInner: makeSegBuf(maxTorusSegs),
    nearSpec: makeSegBuf(maxTorusSegs)
  };
  const wovenLights = orbitLights.map(light => ({ light, angle: 0, point: { x: 0, y: 0, depth: 0 } }));
  const heldOrbits = new Set();
  const movingOrbits = new Set();
  const fieldPad = 26;
  const farDustCanvas = document.createElement("canvas");
  const farDustCtx = farDustCanvas.getContext("2d");
  let farDustKey = "";
  const liquidCore = createLiquidCore();
  const ringedPlanet = createRingedPlanet();
  const iceMoonPlanet = createIceMoonPlanet();
  const shatteredPlanet = createShatteredPlanet();
  const live3dPlanets = { ringed: ringedPlanet, iceMoon: iceMoonPlanet, shattered: shatteredPlanet };
  let cosmicPlanetEngines = null;
  let cosmicLoadPromise = null;
  const drawerEl = document.getElementById("planetDrawer");
  const cosmicPlanetVisible = Object.fromEntries(COSMIC_PLANETS.map(p => [p.id, p.defaultVisible]));
  const cosmicPortraitSlots = new Map();

  function ensureCosmicPlanetsLoaded() {
    if (cosmicPlanetEngines) return Promise.resolve(cosmicPlanetEngines);
    if (!cosmicLoadPromise) {
      cosmicLoadPromise = import("./planets/cosmic.js").then(({ createCosmicPlanetEngines }) => {
        cosmicPlanetEngines = createCosmicPlanetEngines();
        for (const [id, slot] of cosmicPortraitSlots) {
          const engine = cosmicPlanetEngines[id];
          if (engine && engine.hasWebGL && slot.swatch) {
            slot.swatch.classList.add("has-3d");
          } else if (slot.fallbackImg && slot.thumbSrc && !slot.fallbackImg.getAttribute("src")) {
            slot.fallbackImg.src = slot.thumbSrc;
          }
        }
        syncCosmicPortraits();
        render();
        return cosmicPlanetEngines;
      }).catch(error => {
        cosmicLoadPromise = null;
        for (const slot of cosmicPortraitSlots.values()) {
          if (slot.fallbackImg && slot.thumbSrc && !slot.fallbackImg.getAttribute("src")) {
            slot.fallbackImg.src = slot.thumbSrc;
          }
        }
        console.error("Failed to load cosmic planets:", error);
        return null;
      });
    }
    return cosmicLoadPromise;
  }

  // Native HiDPI far deep-field dust (batched by tone & brightness tier so every pinpoint renders razor-sharp at native pixelRatio).
  const darkStarTones = ["240 242 255", "180 218 255", "208 190 255", "255 234 196", "255 198 168"];
  const lightStarTones = ["88 78 158", "64 108 168", "118 82 172", "156 112 66", "154 88 108"];
  const farDustBuckets = (() => {
    let seed = 918273;
    const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const buckets = [];
    for (let tone = 0; tone < darkStarTones.length; tone++) {
      for (let tier = 0; tier < 3; tier++) buckets.push({ tone, tier, stars: [] });
    }
    for (let i = 0; i < 1400; i++) {
      const u = next(), v = next();
      const r = .45 + Math.pow(next(), 2.2) * .68;
      const rawA = Math.pow(next(), 2.2);
      const tier = rawA < .22 ? 0 : (rawA < .58 ? 1 : 2);
      const tone = Math.floor(next() * darkStarTones.length);
      buckets[tone * 3 + tier].stars.push({ u, v, r, light: i < 680 });
    }
    return buckets;
  })();

  // 3-tier animated deep-space starfield (far dust, mid spectral stars, near halo stars) with differential drift & parallax.
  const { deepPlainStars, deepBrightStars } = (() => {
    let seed = 20261216;
    const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const plain = [], bright = [];
    const tiers = [
      // Far deep-space dust (dense ultra-tiny twinkling pinpoints drifting in front of the abyss)
      { count: 1400, lightMax: 680, depth: .28, drift: .0020, rMin: .34, rSpan: .36, aMin: .14, aSpan: .26, spdMin: .28, spdSpan: .48, minDist: .04, halo: false, glow: false },
      // Mid spectral starfield
      { count: 560, lightMax: 280, depth: .62, drift: .0042, rMin: .70, rSpan: .54, aMin: .26, aSpan: .38, spdMin: .48, spdSpan: .72, minDist: .08, halo: false, glow: false },
      // Luminous background stars (slightly larger round stars with soft starlight bloom)
      { count: 40, depth: .52, drift: .0034, rMin: 1.05, rSpan: .65, aMin: .36, aSpan: .34, spdMin: .44, spdSpan: .56, minDist: .24, halo: false, glow: true },
      // Mid-bright cross-glint stars (softer mid-depth parallax)
      { count: 18, depth: .82, drift: .0050, rMin: 1.15, rSpan: .43, aMin: .38, aSpan: .30, spdMin: .52, spdSpan: .58, minDist: .26, halo: true, glow: false },
      // Near foreground bright stars (larger crisp core with whisper halo & 4-ray cross glint, strongest parallax)
      { count: 32, depth: 1.15, drift: .0068, rMin: 1.42, rSpan: .76, aMin: .50, aSpan: .34, spdMin: .62, spdSpan: .65, minDist: .32, halo: true, glow: false }
    ];
    for (const tier of tiers) {
      const target = (tier.halo || tier.glow) ? bright : plain;
      for (let i = 0; i < tier.count; i++) {
        const dist = tier.minDist + Math.sqrt(next()) * (1.06 - tier.minDist);
        const angle = (i / tier.count) * tau + (next() - .5) * (tau / tier.count) * .85;
        target.push({
          dist, angle,
          depth: tier.depth,
          drift: tier.drift,
          r: tier.rMin + Math.pow(next(), 1.6) * tier.rSpan,
          alpha: tier.aMin + next() * tier.aSpan,
          phase: next() * tau,
          speed: tier.spdMin + next() * tier.spdSpan,
          tone: Math.floor(next() * darkStarTones.length),
          halo: tier.halo,
          glow: tier.glow,
          darkOnly: tier.lightMax != null && i >= tier.lightMax
        });
      }
    }
    return { deepPlainStars: plain, deepBrightStars: bright };
  })();
  const twinkleBuckets = Array.from({ length: darkStarTones.length * 16 }, () => ({ xs: [], ys: [], rs: [], n: 0 }));
  // 6 refined rim beacon stars with slender tapered diffraction spikes tucked along the outer edges.
  const edgeStars = [
    { u: .08, v: .14, r: 2.25, tone: 1, alpha: .90, phase: .4, speed: 1.25, depth: 1.25, diag: true },
    { u: .05, v: .49, r: 1.85, tone: 2, alpha: .82, phase: 2.1, speed: 1.48, depth: 1.18, diag: false },
    { u: .34, v: .92, r: 1.95, tone: 3, alpha: .86, phase: 3.7, speed: 1.12, depth: 1.20, diag: false },
    { u: .89, v: .87, r: 2.35, tone: 0, alpha: .94, phase: 1.3, speed: 1.34, depth: 1.28, diag: true },
    { u: .68, v: .12, pv: .14, r: 2.05, tone: 4, alpha: .88, phase: 4.9, speed: 1.56, depth: 1.22, diag: true },
    { u: .94, v: .68, r: 1.80, tone: 1, alpha: .80, phase: 5.5, speed: 1.18, depth: 1.15, diag: false }
  ];

  let width, height, cx, cy, inset, markerSize, cardSize;
  let scale, torusScale = 1, examOrbitScale, planetVpScale = 1, portrait = 0, orbitYStretch = 1, pixelRatio, fittedTracerTrack;
  let meshInk, meshCoreInk, meshSpecInk, coreAuraInk, trackInk, nodeInk, trackPaths, goldOrbitPath, orbitArt, skyArt;
  let selected = null, hovered = null, cardSide = null, cardElbowDir = 0, touchSelection = false, switchTimer = 0;
  let motionTime = 0, starTime = 0, starSpeed = 1, lastFrame = null, frame = 0, paused = false;
  let targetParallaxX = 0, targetParallaxY = 0, parallaxX = 0, parallaxY = 0;
  let meteor = null, nextMeteorTime = 4.2;

  function spawnMeteor(nowTime) {
    const baseA = Math.random() * tau;
    const offset = .27 + Math.random() * .17;
    const dirA = baseA + (Math.random() < .5 ? Math.PI / 2 : -Math.PI / 2) + (Math.random() - .5) * .42;
    const duration = 1.0 + Math.random() * .42;
    const span = .26 + Math.random() * .14;
    meteor = { baseA, offset, dirA, start: nowTime, duration, span };
    nextMeteorTime = nowTime + duration + 6.5 + Math.random() * 5.0;
  }

  function holdOnHover(element) {
    element.addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch") hovered = element;
    });
    element.addEventListener("pointerleave", () => {
      if (hovered === element) hovered = null;
    });
  }

  const satellites = EXAMS.map((exam, index) => {
    const disabled = Boolean(exam.disabled);
    const hidden = Boolean(exam.hidden);
    const button = document.createElement(disabled ? "div" : "button");
    button.className = disabled ? "exam-satellite is-static" : "exam-satellite";
    button.dataset.star = exam.star;
    button.hidden = hidden;
    if (disabled) {
      button.setAttribute("aria-hidden", "true");
    } else {
      button.type = "button";
      button.setAttribute("aria-label", exam.id + ": " + exam.name);
      button.setAttribute("aria-controls", card.id);
      button.setAttribute("aria-expanded", "false");
    }

    const marker = document.createElement("span");
    marker.className = "satellite-marker";
    marker.setAttribute("aria-hidden", "true");
    const has3d = Boolean(exam.live3d && live3dPlanets[exam.live3d]);
    marker.innerHTML = `
      <svg class="satellite-reticle" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linecap="round">
        <circle cx="32" cy="32" r="25" stroke-width="1.05" stroke-opacity="0.88"/>
        <circle cx="32" cy="32" r="21" stroke-width="0.95" stroke-dasharray="2.4 3.4" stroke-opacity="0.78"/>
        <path d="M32 -0.5v12M32 52.5v12M-0.5 32h12M52.5 32h12" stroke-width="1.15" stroke-opacity="0.9"/>
      </svg>
      <span class="satellite-planet${has3d ? " has-3d" : ""}" data-ringed="${Boolean(exam.ringed)}" data-live3d="${exam.live3d || ""}">
        ${has3d
          ? '<canvas width="160" height="160" aria-hidden="true"></canvas>'
          : '<img alt="" width="256" height="256" draggable="false">'}
      </span>
    `;
    const spinDurations = [17, 22, 20, 19, 16, 21];
    const spinDuration = spinDurations[index % spinDurations.length];
    const spinDirection = index % 2 === 0 ? "normal" : "reverse";
    const reticle = marker.firstElementChild;
    reticle.style.animationDelay = (-index * 1.5) + "s";
    reticle.style.animationDirection = spinDirection;
    const planetWrap = marker.querySelector(".satellite-planet");
    if (planetWrap) planetWrap.style.setProperty("--planet-size-mult", String(exam.orbitPlanetScale ?? 1));
    const planetImgNode = planetWrap?.querySelector("img") ?? null;
    const planetCanvasNode = planetWrap?.querySelector("canvas") ?? null;
    if (planetImgNode) {
      planetImgNode.style.setProperty("--planet-spin-duration", spinDuration + "s");
      planetImgNode.style.animationDelay = (-index * 4.5) + "s";
      planetImgNode.style.animationDirection = spinDirection;
    }
    if (!disabled) {
      const label = document.createElement("span");
      label.className = "satellite-label";
      label.textContent = exam.id;
      button.append(marker, label);
    } else {
      button.append(marker);
    }
    plot.append(button);

    const orbit = examOrbits[exam.vendor];
    const entry = { exam, button, marker, orbit, phase: orbit.phase, targetPhase: orbit.phase, hidden, spinDirection, spinDuration, planetCanvas: planetCanvasNode, orbitImg: planetImgNode };
    if (!disabled) {
      holdOnHover(button);
      button.addEventListener("click", event => {
        if (selected === entry) closeCard();
        else openCard(entry, event);
      });
    }
    return entry;
  });
  const satelliteByButton = new Map(satellites.map(entry => [entry.button, entry]));

  // Even spacing and a shared speed keep each vendor's visible stars apart on its orbit.
  function syncOrbitPhases(immediate = false) {
    for (const [vendor, orbit] of Object.entries(examOrbits)) {
      const visible = satellites.filter(entry => entry.exam.vendor === vendor && !entry.hidden);
      visible.forEach((entry, idx) => {
        entry.targetPhase = orbit.phase + idx * tau / visible.length;
        if (immediate || entry.justRevealed) {
          entry.phase = entry.targetPhase;
          entry.justRevealed = false;
        }
      });
    }
  }
  syncOrbitPhases(true);

  function orbitPoint(track, angle, orbitScale = scale) {
    const x = track.rx * Math.cos(angle), y = track.ry * Math.sin(angle);
    const c = Math.cos(track.tilt), s = Math.sin(track.tilt);
    let px = (x * c - y * s) * orbitScale * horizontalStretch * (track.widthStretch ?? 1);
    let py = (x * s + y * c) * orbitScale * (track.heightStretch ?? 1) * orbitYStretch;
    if (portrait > 0 && track.portraitStretch) {
      const ps = track.portraitStretch;
      const ca = Math.cos(ps.angle), sa = Math.sin(ps.angle);
      const u = (px * ca + py * sa) * (1 + (ps.major - 1) * portrait);
      const v = (-px * sa + py * ca) * (1 + (ps.minor - 1) * portrait);
      px = u * ca - v * sa;
      py = u * sa + v * ca;
    }
    return { x: px, y: py };
  }

  function orbitHalfPaths(track, orbitScale = scale) {
    const near = new Path2D();
    const far = new Path2D();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const pNear = orbitPoint(track, Math.PI * i / steps, orbitScale);
      if (i === 0) near.moveTo(pNear.x, pNear.y);
      else near.lineTo(pNear.x, pNear.y);
      const pFar = orbitPoint(track, Math.PI + Math.PI * i / steps, orbitScale);
      if (i === 0) far.moveTo(pFar.x, pFar.y);
      else far.lineTo(pFar.x, pFar.y);
    }
    return { near, far };
  }

  function graduatedOrbitPaths(track, orbitScale = scale) {
    const near = { ring: new Path2D(), superMajor: new Path2D(), major: new Path2D(), minor: new Path2D() };
    const far = { ring: new Path2D(), superMajor: new Path2D(), major: new Path2D(), minor: new Path2D() };
    const samples = 720;
    const halfSamples = samples / 2;
    const pts = new Array(samples + 1);
    const cum = new Float64Array(samples + 1);
    for (let k = 0; k <= samples; k++) {
      pts[k] = orbitPoint(track, tau * k / samples, orbitScale);
      if (k > 0) cum[k] = cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
      if (k <= halfSamples) {
        if (k === 0) near.ring.moveTo(pts[k].x, pts[k].y);
        else near.ring.lineTo(pts[k].x, pts[k].y);
      }
      if (k >= halfSamples) {
        if (k === halfSamples) far.ring.moveTo(pts[k].x, pts[k].y);
        else far.ring.lineTo(pts[k].x, pts[k].y);
      }
    }

    // Uniform arc-length ticks split cleanly into front half (0..PI) and far half (PI..2PI) for true 3D occlusion.
    const perimeter = cum[samples];
    const subTicks = 6;
    const majorPerSuper = 4;
    const superCount = perimeter >= 1150 ? 8 : 6;
    const superStep = majorPerSuper * subTicks;
    const count = superCount * superStep;
    const tickScale = Math.min(1.05, Math.max(.72, orbitScale / 230));
    const gap = 4.2 * tickScale;
    const minorLen = 5.2 * tickScale;
    const majorLen = 12.2 * tickScale;
    const crossIn = 13.0 * tickScale;
    const crossOut = 18.5 * tickScale;

    let seg = 0;
    for (let i = 0; i < count; i++) {
      const target = perimeter * i / count;
      while (seg < samples - 1 && cum[seg + 1] < target) seg++;
      const a = pts[seg], b = pts[seg + 1];
      const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
      const t = (target - cum[seg]) / segLen;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      let nx = (b.y - a.y) / segLen;
      let ny = -(b.x - a.x) / segLen;
      if (nx * px + ny * py < 0) { nx = -nx; ny = -ny; }
      const bucket = (seg + t) < halfSamples ? near : far;
      if (i % superStep === 0) {
        bucket.superMajor.moveTo(px - nx * crossIn, py - ny * crossIn);
        bucket.superMajor.lineTo(px + nx * crossOut, py + ny * crossOut);
      } else if (i % subTicks === 0) {
        bucket.major.moveTo(px + nx * gap, py + ny * gap);
        bucket.major.lineTo(px + nx * (gap + majorLen), py + ny * (gap + majorLen));
      } else {
        bucket.minor.moveTo(px + nx * gap, py + ny * gap);
        bucket.minor.lineTo(px + nx * (gap + minorLen), py + ny * (gap + minorLen));
      }
    }
    return { near, far };
  }

  function projectFieldPoint(point, view, projected, fieldScale = scale) {
    const { yawCos, yawSin, pitchCos, pitchSin, rollCos, rollSin } = view;
    const x = yawCos * point.x - yawSin * point.y;
    const y = yawSin * point.x + yawCos * point.y;
    const projectedY = y * pitchCos - point.z * pitchSin;
    const depth = y * pitchSin + point.z * pitchCos;
    const perspective = fieldScale / (1 - .09 * depth);
    projected.x = (x * rollCos - projectedY * rollSin) * perspective * horizontalStretch;
    projected.y = (x * rollSin + projectedY * rollCos) * perspective;
    projected.depth = depth;
    return projected;
  }

  function projectOrbitPoint(orbit, angle, view, point) {
    if (orbit !== goldOrbit) return projectFieldPoint(wovenOrbitPoint(orbit, angle), view, point, scale + (torusScale - scale) * .55);
    const sine = Math.sin(angle);
    const x = goldOrbit.rx * Math.cos(angle), y = goldOrbit.ry * sine;
    const c = Math.cos(goldOrbit.tilt), s = Math.sin(goldOrbit.tilt);
    point.x = x * c - y * s;
    point.y = x * s + y * c;
    point.depth = .75 * sine;
    return point;
  }

  function fitGoldOrbit() {
    const glowPadding = 30 - portrait * 12;
    const effSys = systemScale + portrait * .10;
    const limitX = Math.max(1, (cx - inset.x - glowPadding) * effSys);
    const maxRatio = .68 + portrait * .92;
    const limitY = Math.max(1, Math.min(limitX * maxRatio, (cy - Math.max(inset.top, inset.bottom) - glowPadding) * effSys));
    const minAxis = Math.min(limitX, limitY), maxAxis = Math.max(limitX, limitY);
    goldOrbit.tilt = -Math.min(.14, Math.atan(minAxis / maxAxis) * .5);
    const c2 = Math.cos(goldOrbit.tilt) ** 2, s2 = Math.sin(goldOrbit.tilt) ** 2;
    // Solve the rotated ellipse's axis lengths from its available screen width and height.
    goldOrbit.rx = Math.sqrt(Math.max(1, (limitX ** 2 * c2 - limitY ** 2 * s2) / (c2 - s2)));
    goldOrbit.ry = Math.sqrt(Math.max(1, (limitY ** 2 * c2 - limitX ** 2 * s2) / (c2 - s2)));

    const near = new Path2D(), far = new Path2D();
    near.ellipse(0, 0, goldOrbit.rx, goldOrbit.ry, goldOrbit.tilt, 0, Math.PI);
    far.ellipse(0, 0, goldOrbit.rx, goldOrbit.ry, goldOrbit.tilt, Math.PI, tau);
    return { near, far };
  }

  function drawOrbitTrail(targetCtx, light, angle, view) {
    const orbit = wovenOrbits[light.orbit], direction = Math.sign(orbit.speed);
    const tail = angle - direction * light.trail;
    const point = projectOrbitPoint(orbit, tail, view, {});
    targetCtx.globalAlpha = 1;
    const segments = 15;
    for (let i = 1; i <= segments; i++) {
      const progress = (i - 1) / segments;
      targetCtx.strokeStyle = "rgb(" + orbitArt.inks[light.tone] + " / " + (progress * .58).toFixed(3) + ")";
      targetCtx.lineWidth = .7 + progress * 1.9;
      targetCtx.beginPath();
      targetCtx.moveTo(point.x, point.y);
      projectOrbitPoint(orbit, tail + (angle - tail) * i / segments, view, point);
      targetCtx.lineTo(point.x, point.y);
      targetCtx.stroke();
    }
  }

  function drawWovenLayer(targetCtx, lights, view, near) {
    const isLight = orbitArt.theme === "light";
    targetCtx.strokeStyle = "rgb(" + orbitArt.inks.gold + ")";
    targetCtx.globalAlpha = isLight ? .48 : .24;
    targetCtx.lineWidth = isLight ? .95 : .75;
    targetCtx.setLineDash([5, 6]);
    targetCtx.stroke(near ? goldOrbitPath.near : goldOrbitPath.far);
    targetCtx.setLineDash([]);
    for (const { light, angle, point } of lights) {
      if ((point.depth >= 0) !== near) continue;
      const depthT = Math.tanh(point.depth);
      const opacity = .72 + .17 * depthT;
      const depthScale = 1 + .22 * depthT;
      const pulse = light.twinkles
        ? .72 + .28 * Math.sin(motionTime * 2.1 + light.phase)
        : .92 + .08 * Math.sin(motionTime * 1.55 + light.phase * 2);
      const baseRadius = light.size * Math.min(1, Math.max(.68, torusScale / 124)) * depthScale;
      const radius = baseRadius * (light.twinkles ? .86 + .24 * pulse : 1);
      if (light.trail) drawOrbitTrail(targetCtx, light, angle, view);
      targetCtx.globalAlpha = light.kind === "comet" ? 1 : opacity * pulse;
      targetCtx.drawImage(light.sprite, point.x - radius, point.y - radius, 2 * radius, 2 * radius);
      if (light.twinkles) {
        targetCtx.globalAlpha = opacity;
        targetCtx.fillStyle = orbitArt.theme === "light" ? "rgb(" + orbitArt.inks[light.tone] + ")" : light.core;
        targetCtx.beginPath();
        targetCtx.arc(point.x, point.y, baseRadius * (2.75 / 19), 0, tau);
        targetCtx.fill();
      }
    }
  }

  function strokeOrbitTracks(targetCtx, guideHalf, examsHalf, tracersHalf, isLight) {
    targetCtx.strokeStyle = trackInk;
    targetCtx.lineCap = "butt";
    targetCtx.lineWidth = isLight ? 1.05 : .92;
    targetCtx.globalAlpha = isLight ? .80 : .68;
    targetCtx.stroke(guideHalf.ring);
    targetCtx.lineWidth = isLight ? 1.22 : 1.10;
    targetCtx.globalAlpha = isLight ? .88 : .78;
    targetCtx.stroke(guideHalf.superMajor);
    targetCtx.lineWidth = isLight ? .95 : .85;
    targetCtx.globalAlpha = isLight ? .74 : .62;
    targetCtx.stroke(guideHalf.major);
    targetCtx.lineWidth = isLight ? .82 : .74;
    targetCtx.globalAlpha = isLight ? .56 : .44;
    targetCtx.stroke(guideHalf.minor);
    targetCtx.lineWidth = isLight ? .92 : .85;
    targetCtx.globalAlpha = isLight ? .62 : .48;
    targetCtx.stroke(examsHalf);
    targetCtx.setLineDash([5, 6]);
    targetCtx.globalAlpha = isLight ? .78 : .66;
    targetCtx.stroke(tracersHalf);
    targetCtx.setLineDash([]);
  }

  function drawField(forceWebGL = false) {
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    frontCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    frontCtx.clearRect(0, 0, width, height);

    const isLight = orbitArt?.theme === "light";
    const starPalette = isLight ? lightStarTones : darkStarTones;
    const starScale = isLight ? .56 : .94;
    const skySpan = Math.hypot(width, height) * .54;
    const shiftX = -parallaxX * 24;
    const shiftY = -parallaxY * 18;
    ctx.globalAlpha = 1;
    const pad = 26;
    const bgX = -parallaxX * 8 + Math.sin(motionTime * .08) * 3;
    const bgY = -parallaxY * 6 + Math.cos(motionTime * .06) * 2.5;
    const bgLayer = isLight ? deepSpaceBackdrops?.light : deepSpaceBackdrops?.dark;
    if (bgLayer) {
      const cover = Math.max((width + pad * 2) / bgLayer.width, (height + pad * 2) / bgLayer.height);
      const dw = bgLayer.width * cover;
      const dh = bgLayer.height * cover;
      const bgLeft = (width - dw) / 2 + bgX;
      const bgTop = (height - dh) / 2 + bgY;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bgLayer, bgLeft, bgTop, dw, dh);
      for (const g of deepSpaceBackdrops.galaxies) {
        const sprite = isLight ? g.light : g.dark;
        const gxDesktop = bgLeft + g.u * dw;
        const gyDesktop = bgTop + g.v * dh;
        const gxPortrait = (g.pu ?? g.u) * width + bgX;
        const gyPortrait = (g.pv ?? g.v) * height + bgY;
        const gx = gxDesktop + (gxPortrait - gxDesktop) * portrait;
        const gy = gyDesktop + (gyPortrait - gyDesktop) * portrait;
        const gDrawR = g.radius * (dh + (Math.min(width, height) * 1.18 - dh) * portrait);
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(g.tilt);
        ctx.scale(1, 1 / g.squash);
        ctx.rotate(g.phase + motionTime * g.spin);
        ctx.drawImage(sprite, -gDrawR, -gDrawR, gDrawR * 2, gDrawR * 2);
        ctx.restore();
      }
      if (coreAuraInk) {
        ctx.fillStyle = coreAuraInk;
        ctx.fillRect(0, 0, width, height);
      }
    }
    if (farDustCanvas.width && farDustCanvas.height) {
      ctx.drawImage(farDustCanvas, bgX - pad, bgY - pad, width + pad * 2, height + pad * 2);
    }
    for (let b = 0; b < twinkleBuckets.length; b++) twinkleBuckets[b].n = 0;
    for (const st of deepPlainStars) {
      if (isLight && st.darkOnly) continue;
      const aRot = st.angle + motionTime * st.drift;
      const sx = cx + Math.cos(aRot) * st.dist * skySpan + shiftX * st.depth;
      const sy = cy + Math.sin(aRot) * st.dist * skySpan + shiftY * st.depth;
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
      const tw = .38 + .62 * (.5 + .5 * Math.sin(motionTime * st.speed + st.phase));
      const lv = Math.min(15, Math.max(1, Math.round(st.alpha * tw * starScale * 25)));
      const bucket = twinkleBuckets[st.tone * 16 + lv];
      const k = bucket.n++;
      bucket.xs[k] = sx;
      bucket.ys[k] = sy;
      bucket.rs[k] = st.r;
    }
    for (let tone = 0; tone < starPalette.length; tone++) {
      const rgb = starPalette[tone];
      const base = tone * 16;
      for (let lv = 1; lv < 16; lv++) {
        const bucket = twinkleBuckets[base + lv];
        if (!bucket.n) continue;
        ctx.fillStyle = "rgb(" + rgb + " / " + (lv * .04).toFixed(2) + ")";
        ctx.beginPath();
        for (let k = 0; k < bucket.n; k++) {
          const sx = bucket.xs[k], sy = bucket.ys[k], r = bucket.rs[k];
          if (r <= .80) {
            ctx.rect(sx - r, sy - r, r * 2, r * 2);
          } else {
            ctx.moveTo(sx + r, sy);
            ctx.arc(sx, sy, r, 0, tau);
          }
        }
        ctx.fill();
      }
    }
    const { haloSprites, glowSprites, raySprites, cometHeadSprite, compassSprites } = skyArt;
    for (const st of deepBrightStars) {
      const aRot = st.angle + motionTime * st.drift;
      const sx = cx + Math.cos(aRot) * st.dist * skySpan + shiftX * st.depth;
      const sy = cy + Math.sin(aRot) * st.dist * skySpan + shiftY * st.depth;
      if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
      const tw = .38 + .62 * (.5 + .5 * Math.sin(motionTime * st.speed + st.phase));
      const a = st.alpha * tw * starScale;
      const rgb = starPalette[st.tone];
      if (st.halo) {
        const haloR = st.r * 4.4;
        ctx.globalAlpha = a;
        ctx.drawImage(haloSprites[st.tone], sx - haloR, sy - haloR, haloR * 2, haloR * 2);

        const len = st.r * (2.5 + tw * 1.7);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgb(" + rgb + " / " + (a * .64).toFixed(3) + ")";
        ctx.lineWidth = Math.max(.62, st.r * .40);
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx + len, sy);
        ctx.moveTo(sx, sy - len);
        ctx.lineTo(sx, sy + len);
        ctx.stroke();
      } else if (st.glow) {
        const glowR = st.r * 3.1;
        ctx.globalAlpha = a;
        ctx.drawImage(glowSprites[st.tone], sx - glowR, sy - glowR, glowR * 2, glowR * 2);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgb(" + rgb + " / " + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, tau);
      ctx.fill();
    }
    const edgeScale = Math.min(1, Math.max(.74, Math.min(width, height) / 860));
    for (const es of edgeStars) {
      const vPos = es.v + ((es.pv ?? es.v) - es.v) * portrait;
      const sx = es.u * width + shiftX * es.depth;
      const sy = vPos * height + shiftY * es.depth;
      const w1 = .5 + .5 * Math.sin(motionTime * es.speed + es.phase);
      const w2 = .5 + .5 * Math.sin(motionTime * es.speed * 1.45 + es.phase * 2.3);
      const sparkle = Math.pow(w1 * .82 + w2 * .18, 1.35);
      const tw = .26 + .74 * sparkle;
      const a = es.alpha * tw * (isLight ? .74 : 1);
      const rgb = starPalette[es.tone];
      const r = es.r * edgeScale;
      const haloR = r * (3.6 + tw * 3.0);
      ctx.globalAlpha = a;
      ctx.drawImage(haloSprites[es.tone], sx - haloR, sy - haloR, haloR * 2, haloR * 2);

      const mainLen = r * (3.6 + tw * 6.8);
      const diagLen = mainLen * (.28 + .24 * sparkle);
      const raySprite = raySprites[es.tone];
      const mainHalfW = r * (es.diag ? (.42 + tw * .20) : (.40 + tw * .18));
      ctx.save();
      ctx.translate(sx, sy);
      ctx.drawImage(raySprite, -mainLen, -mainHalfW, mainLen * 2, mainHalfW * 2);
      ctx.rotate(tau / 4);
      ctx.drawImage(raySprite, -mainLen, -mainHalfW, mainLen * 2, mainHalfW * 2);
      if (es.diag) {
        const diagHalfW = r * .32;
        ctx.rotate(-tau / 8);
        ctx.drawImage(raySprite, -diagLen, -diagHalfW, diagLen * 2, diagHalfW * 2);
        ctx.rotate(-tau / 4);
        ctx.drawImage(raySprite, -diagLen, -diagHalfW, diagLen * 2, diagHalfW * 2);
      }
      ctx.restore();

      ctx.globalAlpha = 1;
      const coreCol = isLight ? "rgb(" + rgb + " / " + a.toFixed(3) + ")" : "rgb(255 254 255 / " + Math.min(1, a * 1.08).toFixed(3) + ")";
      ctx.fillStyle = coreCol;
      ctx.beginPath();
      ctx.arc(sx, sy, r * (.68 + tw * .36), 0, tau);
      ctx.fill();
    }

    // Occasional ultra-subtle distant shooting star gliding across the deep background.
    if (motionTime >= nextMeteorTime) spawnMeteor(motionTime);
    if (meteor) {
      const prog = (motionTime - meteor.start) / meteor.duration;
      if (prog >= 1) {
        meteor = null;
      } else if (prog >= 0) {
        const ease = 1 - Math.pow(1 - prog, 1.75);
        const fade = Math.sin(Math.PI * prog);
        const minSide = Math.min(width, height);
        const midX = cx + Math.cos(meteor.baseA) * minSide * meteor.offset + shiftX * .32;
        const midY = cy + Math.sin(meteor.baseA) * minSide * meteor.offset + shiftY * .32;
        const vx = Math.cos(meteor.dirA), vy = Math.sin(meteor.dirA);
        const travel = meteor.span * Math.hypot(width, height);
        const cur = (ease - .5) * travel;
        const hx = midX + vx * cur, hy = midY + vy * cur;
        const tailLen = (72 + 46 * fade) * Math.min(1, Math.hypot(width, height) / 1350);
        const tx = hx - vx * tailLen, ty = hy - vy * tailLen;
        const mAlpha = (isLight ? .34 : .64) * fade;
        const mGrad = ctx.createLinearGradient(tx, ty, hx, hy);
        mGrad.addColorStop(0, isLight ? "rgb(98 86 178 / 0)" : "rgb(176 162 255 / 0)");
        mGrad.addColorStop(1, isLight ? "rgb(98 86 178 / " + mAlpha.toFixed(3) + ")" : "rgb(232 238 255 / " + mAlpha.toFixed(3) + ")");
        ctx.strokeStyle = mGrad;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.fillStyle = isLight ? "rgb(82 68 164 / " + (mAlpha * 1.15).toFixed(3) + ")" : "rgb(255 253 255 / " + (mAlpha * 1.15).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(hx, hy, 1.35, 0, tau);
        ctx.fill();
      }
    }

    ctx.translate(cx, cy);
    frontCtx.translate(cx, cy);

    // Back layer (z-index 1): far halves of all orbits & far woven lights (behind far-half exam satellites and the 3D plot).
    strokeOrbitTracks(ctx, trackPaths.guide.far, trackPaths.examsFar, trackPaths.tracers.far, isLight);

    const yaw = .4 + motionTime * .095, pitch = .91 + .07 * Math.sin(motionTime * .11), roll = -.32;
    const yawCos = Math.cos(yaw), yawSin = Math.sin(yaw), pitchCos = Math.cos(pitch), pitchSin = Math.sin(pitch);
    const rollCos = Math.cos(roll), rollSin = Math.sin(roll);
    const view = { yawCos, yawSin, pitchCos, pitchSin, rollCos, rollSin };
    const point = {};

    for (let i = 0; i < wovenLights.length; i++) {
      const item = wovenLights[i];
      const orbit = wovenOrbits[item.light.orbit];
      item.angle = starTime * orbit.speed * (item.light.speedFactor ?? 1) + item.light.phase;
      projectOrbitPoint(orbit, item.angle, view, item.point);
    }
    drawWovenLayer(ctx, wovenLights, view, false);

    const { farBack, farFront, farInner, farSpec, nearBack, nearFront, nearInner, nearSpec } = torusSegs;
    farBack.len = farFront.len = farInner.len = farSpec.len = 0;
    nearBack.len = nearFront.len = nearInner.len = nearSpec.len = 0;
    for (const curve of curves) {
      let lastX = 0, lastY = 0;
      for (let i = 0; i < curve.length; i++) {
        const p = curve[i];
        projectFieldPoint(p, view, point, torusScale);
        point.x *= meshScale;
        point.y *= meshScale;
        const nrx = yawCos * p.nx - yawSin * p.ny;
        const nry = yawSin * p.nx + yawCos * p.ny;
        const npy = nry * pitchCos - p.nz * pitchSin;
        const normalZ = nry * pitchSin + p.nz * pitchCos;
        const screenNx = nrx * rollCos - npy * rollSin;
        const screenNy = nrx * rollSin + npy * rollCos;
        const isNear = point.depth >= 0;
        const isFront = normalZ > 0;
        const buf = isNear ? (isFront ? nearFront : nearBack) : (isFront ? farFront : farBack);
        // Match the liquid core's top-left key light (-0.52, -0.62, 0.587) + inner-core bounce lighting.
        const keyDot = screenNx * -.52 + screenNy * -.62 + normalZ * .587;
        const innerBuf = isFront && p.inner > .26 ? (isNear ? nearInner : farInner) : null;
        const specBuf = isFront && keyDot > .42 ? (isNear ? nearSpec : farSpec) : null;
        if (i > 0) {
          pushSeg(buf, lastX, lastY, point.x, point.y);
          if (innerBuf) pushSeg(innerBuf, lastX, lastY, point.x, point.y);
          if (specBuf) pushSeg(specBuf, lastX, lastY, point.x, point.y);
        }
        lastX = point.x;
        lastY = point.y;
      }
    }
    // Front layer (z-index 12): 3D torus + liquid core + near orbit halves (occludes far-half satellites cleanly!).
    const strokeTorusHalf = (backBuf, frontBuf, innerBuf, specBuf) => {
      frontCtx.strokeStyle = meshInk;
      if (traceSegs(frontCtx, backBuf)) {
        frontCtx.lineWidth = isLight ? .75 : .68;
        frontCtx.globalAlpha = isLight ? .28 : .18;
        frontCtx.stroke();
      }
      if (traceSegs(frontCtx, frontBuf)) {
        frontCtx.lineWidth = 2.4;
        frontCtx.globalAlpha = isLight ? .07 : .09;
        frontCtx.stroke();
        frontCtx.lineWidth = isLight ? 1.0 : .90;
        frontCtx.globalAlpha = isLight ? .94 : .86;
        frontCtx.stroke();
      }

      // Soft violet bounce glow illuminating the inner torus wall facing the liquid core.
      if (traceSegs(frontCtx, innerBuf)) {
        frontCtx.strokeStyle = meshCoreInk;
        frontCtx.lineWidth = 2.8;
        frontCtx.globalAlpha = isLight ? .06 : .11;
        frontCtx.stroke();
        frontCtx.lineWidth = isLight ? .90 : .95;
        frontCtx.globalAlpha = isLight ? .28 : .48;
        frontCtx.stroke();
      }

      // Directional metallic silver-violet highlight aligned with the liquid core's top-left key light.
      if (traceSegs(frontCtx, specBuf)) {
        frontCtx.strokeStyle = meshSpecInk;
        frontCtx.lineWidth = 2.6;
        frontCtx.globalAlpha = isLight ? .05 : .09;
        frontCtx.stroke();
        frontCtx.lineWidth = isLight ? .86 : .98;
        frontCtx.globalAlpha = isLight ? .24 : .52;
        frontCtx.stroke();
      }
    };
    strokeTorusHalf(farBack, farFront, farInner, farSpec);
    liquidCore.draw(frontCtx, torusScale * .165, motionTime * .96, isLight, forceWebGL);
    strokeTorusHalf(nearBack, nearFront, nearInner, nearSpec);
    strokeOrbitTracks(frontCtx, trackPaths.guide.near, trackPaths.examsNear, trackPaths.tracers.near, isLight);
    drawWovenLayer(frontCtx, wovenLights, view, true);

    // Purple comet gliding along the dashed orbit with per-segment 3D occlusion behind/in front of the torus.
    const cometRgb = isLight ? "118, 52, 214" : "224, 168, 255";
    const headA = starTime * tracerComet.speed + tracerComet.phase;
    const dir = tracerComet.speed >= 0 ? 1 : -1;
    for (let k = tracerComet.tailSteps; k >= 1; k--) {
      const frac = 1 - k / tracerComet.tailSteps;
      const a0 = headA - dir * k * tracerComet.tailStep;
      const a1 = headA - dir * (k - 1) * tracerComet.tailStep;
      const segDepth = Math.sin((a0 + a1) * .5);
      const segZoom = orbitDepthZoom(orbitZMax(fittedTracerTrack.rx, fittedTracerTrack.ry), segDepth);
      const segCtx = segDepth < 0 ? ctx : frontCtx;
      const p0 = orbitPoint(fittedTracerTrack, a0);
      const p1 = orbitPoint(fittedTracerTrack, a1);
      segCtx.globalAlpha = 1;
      segCtx.strokeStyle = `rgba(${cometRgb}, ${(frac * .58).toFixed(3)})`;
      segCtx.lineWidth = (.7 + frac * 1.9) * segZoom;
      segCtx.beginPath();
      segCtx.moveTo(p0.x, p0.y);
      segCtx.lineTo(p1.x, p1.y);
      segCtx.stroke();
    }
    const tracerZMax = orbitZMax(fittedTracerTrack.rx, fittedTracerTrack.ry);
    const cometDepth = Math.sin(headA);
    const cometZoom = orbitDepthZoom(tracerZMax, cometDepth);
    const cometCtx = cometDepth < 0 ? ctx : frontCtx;
    const cometHead = orbitPoint(fittedTracerTrack, headA);
    const cometHeadR = 13.5 * cometZoom;
    cometCtx.globalAlpha = 1;
    cometCtx.drawImage(cometHeadSprite, cometHead.x - cometHeadR, cometHead.y - cometHeadR, cometHeadR * 2, cometHeadR * 2);

    // Evaporating Hot Jupiter with unified volumetric aurora-smoke gas tail gliding opposite the purple comet on the dashed orbit.
    const evapPlanet = cosmicPlanetEngines?.["vespera-107b"];
    if (cosmicPlanetVisible["vespera-107b"] && evapPlanet) {
      const evapHeadA = starTime * evapOrbit.speed + evapOrbit.phase;
      const evapDir = evapOrbit.speed >= 0 ? 1 : -1;
      const evapDepth = Math.sin(evapHeadA);
      const evapZoom = orbitDepthZoom(tracerZMax, evapDepth);
      const evapR = 10.4 * Math.min(1.08, Math.max(.74, torusScale / 215)) * evapZoom;
      const evapHead = orbitPoint(fittedTracerTrack, evapHeadA);
      // Walk backwards along the ellipse by constant screen arc-length so the smoky wake keeps a natural length everywhere.
      const targetArcPx = evapR * evapOrbit.tailRadii;
      const halfArcPx = targetArcPx * .5;
      let walkA = evapHeadA, prevPt = evapHead, accLen = 0;
      let evapMid = evapHead, midFound = false, evapEnd = evapHead;
      for (let step = 0; step < 44; step++) {
        const nextA = walkA - evapDir * .028;
        const nextPt = orbitPoint(fittedTracerTrack, nextA);
        const seg = Math.hypot(nextPt.x - prevPt.x, nextPt.y - prevPt.y);
        if (!midFound && accLen + seg >= halfArcPx && seg > 0) {
          const f = (halfArcPx - accLen) / seg;
          evapMid = { x: prevPt.x + (nextPt.x - prevPt.x) * f, y: prevPt.y + (nextPt.y - prevPt.y) * f };
          midFound = true;
        }
        if (accLen + seg >= targetArcPx && seg > 0) {
          const f = (targetArcPx - accLen) / seg;
          evapEnd = { x: prevPt.x + (nextPt.x - prevPt.x) * f, y: prevPt.y + (nextPt.y - prevPt.y) * f };
          break;
        }
        accLen += seg;
        prevPt = nextPt;
        evapEnd = nextPt;
        walkA = nextA;
      }
      const chx = evapEnd.x - evapHead.x, chy = evapEnd.y - evapHead.y;
      const chordLen = Math.hypot(chx, chy) || 1;
      const chordAngle = Math.atan2(chy, chx);
      const ux = chx / chordLen, uy = chy / chordLen;
      // Midpoint perpendicular offset in shader +sy units (Canvas 2D -Y axis = (uy, -ux)).
      const midOffR = ((evapMid.x - evapHead.x) * uy - (evapMid.y - evapHead.y) * ux) / evapR;
      const tailLenR = chordLen / evapR;
      const evapCtx = evapDepth < 0 ? ctx : frontCtx;
      evapPlanet.draw(evapCtx, evapHead.x, evapHead.y, evapR, motionTime, chordAngle, tailLenR, midOffR, isLight);
    }

    // Astrolabe compass star gliding & self-rotating along the graduated orbit (depth-sorted behind/in front of plot).
    const gsAngle = starTime * guideStar.speed + guideStar.phase;
    const gsSin = Math.sin(gsAngle);
    const gsCtx = gsSin < 0 ? ctx : frontCtx;
    const gsPt = orbitPoint(smallGuide, gsAngle);
    const gsDepth = orbitDepthZoom(orbitZMax(smallGuide.rx, smallGuide.ry), gsSin);
    const gsPulse = .72 + .28 * Math.sin(motionTime * 2.1 + guideStar.phase);
    const gsSpin = starTime * .38;
    const gsR = 13.2 * Math.min(1.06, Math.max(.76, torusScale / 220)) * gsDepth;
    drawGuideCompassStar(gsCtx, gsPt.x, gsPt.y, gsR, compassSprites, gsPulse, gsSpin);

    // Cosmic worlds (Ignis-55e, Aurelia Prime) gliding along the outer dashed gold orbit with true 3D perspective depth scaling.
    const goldPt = {};
    const goldScale = Math.min(1.08, Math.max(.74, torusScale / 215));
    const goldZMax = Math.max(1.25, orbitZMax(goldOrbit.rx / scale, goldOrbit.ry / scale));
    for (const item of goldCosmicPlanets) {
      if (!cosmicPlanetVisible[item.id]) continue;
      const engine = cosmicPlanetEngines?.[item.id];
      if (!engine) continue;
      const angle = starTime * goldOrbit.speed + item.phase;
      projectOrbitPoint(goldOrbit, angle, view, goldPt);
      const targetCtx = goldPt.depth < 0 ? ctx : frontCtx;
      const r = item.radius * goldScale * orbitDepthZoom(goldZMax, Math.sin(angle));
      engine.draw(targetCtx, goldPt.x, goldPt.y, r, motionTime, isLight);
    }
  }

  function drawGuideCompassStar(targetCtx, x, y, r, sprites, pulse, spin) {
    targetCtx.save();
    targetCtx.translate(x, y);

    const rayScale = .84 + .28 * pulse;
    const auraR = r * 2.45 * rayScale;
    targetCtx.globalAlpha = pulse;
    targetCtx.drawImage(sprites.aura, -auraR, -auraR, auraR * 2, auraR * 2);

    const emblemHalf = r * (sprites.emblem.width / (2 * sprites.unit));
    targetCtx.save();
    targetCtx.rotate(spin);
    targetCtx.globalAlpha = 1;
    targetCtx.drawImage(sprites.emblem, -emblemHalf, -emblemHalf, emblemHalf * 2, emblemHalf * 2);
    targetCtx.globalAlpha = pulse;
    const rayHalf = emblemHalf * rayScale;
    targetCtx.drawImage(sprites.rays, -rayHalf, -rayHalf, rayHalf * 2, rayHalf * 2);
    targetCtx.restore();

    const coreHalf = r * (sprites.core.width / (2 * sprites.unit));
    targetCtx.globalAlpha = 1;
    targetCtx.drawImage(sprites.core, -coreHalf, -coreHalf, coreHalf * 2, coreHalf * 2);
    targetCtx.restore();
  }

  function syncRingedPlanet(force = false) {
    const showOrbit3d = plot.dataset.markerMode === "planets";
    const portraitKey = selected && !card.hidden ? selected.exam.live3d : null;
    for (const [key, engine] of Object.entries(live3dPlanets)) {
      if (!engine) continue;
      const needPortrait = portraitKey === key;
      const needOrbit = showOrbit3d && satellites.some(e => !e.hidden && e.exam.live3d === key && e.planetCanvas);
      if (!needPortrait && !needOrbit) continue;
      const updated = engine.update(motionTime, force);
      if (!updated && !force) continue;
      if (needOrbit) {
        for (const entry of satellites) {
          if (!entry.hidden && entry.exam.live3d === key && entry.planetCanvas) engine.blitTo(entry.planetCanvas);
        }
      }
      if (needPortrait) engine.blitTo(planetCanvas);
    }
  }

  function syncCosmicPortraits() {
    if (!drawerEl || !drawerEl.classList.contains("is-open") || !cosmicPlanetEngines) return;
    for (const [id, slot] of cosmicPortraitSlots) {
      const engine = cosmicPlanetEngines[id];
      if (engine && engine.hasWebGL) engine.blitPortrait(slot.canvas, motionTime);
    }
  }

  function render(activeOrbits = null, repositionSelected = true, forceWebGL = false) {
    if (!width || !height) return;
    if (ctx && frontCtx) drawField(forceWebGL);
    syncRingedPlanet(forceWebGL);
    syncCosmicPortraits();
    if (activeOrbits && activeOrbits.size === 0) return;
    for (const entry of satellites) {
      if (entry.hidden) continue;
      const { orbit } = entry;
      if (activeOrbits && !activeOrbits.has(orbit)) continue;
      const angle = orbit.time * orbit.speed + entry.phase;
      const point = orbitPoint(orbit, angle, examOrbitScale);
      const depth = Math.sin(angle);
      const behind = depth < 0;
      // Far half (depth < 0) sits at z-index 2..10 behind #fieldPlotFront (z-index 12);
      // Near half (depth >= 0) sits at z-index 14..22 in front of #fieldPlotFront.
      const layer = behind ? 2 + Math.round((depth + 1) * 8) : 14 + Math.round(depth * 8);
      entry.x = cx + point.x;
      entry.y = cy + point.y;
      const orbitZ = orbitZMax(orbit.rx, orbit.ry) * (examOrbitScale / scale);
      entry.zoom = orbitDepthZoom(orbitZ, depth) * (1 - portrait * .10);
      entry.button.dataset.behind = String(behind);
      entry.button.style.transform = "translate3d(" + entry.x.toFixed(2) + "px, " + entry.y.toFixed(2) +
        "px, 0) scale(" + entry.zoom.toFixed(3) + ")";
      entry.button.style.setProperty("--satellite-layer", String(layer));
    }
    if (selected && repositionSelected) positionCard();
  }

  function positionCard() {
    const { x, y, zoom } = selected;
    const compact = width < 640;
    const gapX = compact ? 28 : 48;
    const gapTop = compact ? 36 : 50;
    const gapBottom = compact ? 24 : 34;
    const maxX = width - inset.x - cardSize.width;
    const maxY = height - inset.bottom - cardSize.height;
    const centeredX = Math.min(maxX, Math.max(inset.x, x - cardSize.width / 2));
    const centeredY = Math.min(maxY, Math.max(inset.top, y - cardSize.height / 2));
    const isPlanet = plot.dataset.markerMode === "planets";
    const planetMult = selected.exam.orbitPlanetScale ?? 1;
    const planetR = selected.exam.ringed ? 41 * planetMult : 21.5 * planetMult + 7.5;
    const rStart = (isPlanet ? planetR * planetVpScale : 32.5) * zoom;
    const invSqrt2 = Math.SQRT1_2;
    const diagRatio = Math.SQRT2 - 1; // Makes 45° diagonal leg and straight landing leg exact equal length.
    const rProj = rStart * invSqrt2;
    const halfWidth = markerSize.halfWidth * zoom;

    // Compute exact cross-axis offset so the 45° leg and landing leg have equal Euclidean length into the card midpoint.
    const sideSpanX = halfWidth + gapX;
    const elbowOffsetY = rProj + Math.max(14, sideSpanX - rProj) * diagRatio;
    const upY = y - elbowOffsetY - cardSize.height / 2;
    const downY = y + elbowOffsetY - cardSize.height / 2;
    const prefDirY = cardElbowDir || -1;
    const firstY = prefDirY < 0 ? upY : downY;
    const altY = prefDirY < 0 ? downY : upY;
    let sideY = centeredY;
    if (firstY >= inset.top && firstY <= maxY) sideY = firstY;
    else if (altY >= inset.top && altY <= maxY) sideY = altY;

    function shiftedVertX(spanY) {
      const offsetX = rProj + Math.max(14, spanY - rProj) * diagRatio;
      const prefDirX = cardElbowDir || (x > cx ? -1 : 1);
      const firstX = x + prefDirX * offsetX - cardSize.width / 2;
      const altX = x - prefDirX * offsetX - cardSize.width / 2;
      if (firstX >= inset.x && firstX <= maxX) return firstX;
      if (altX >= inset.x && altX <= maxX) return altX;
      return centeredX;
    }

    const aboveSpanY = markerSize.top * zoom + gapTop;
    const belowSpanY = markerSize.bottom * zoom + gapBottom;
    const left = { side: "left", x: x - sideSpanX - cardSize.width, y: sideY };
    const right = { side: "right", x: x + sideSpanX, y: sideY };
    const above = { side: "above", x: shiftedVertX(aboveSpanY), y: y - aboveSpanY - cardSize.height };
    const below = { side: "below", x: shiftedVertX(belowSpanY), y: y + belowSpanY };
    const horizontal = x < cx ? [left, right] : [right, left];
    const vertical = y < cy ? [above, below] : [below, above];
    const candidates = [...horizontal, ...vertical];
    const fits = candidates.filter(item => item.x >= inset.x && item.x <= maxX && item.y >= inset.top && item.y <= maxY);
    const clear = fits.filter(item => !satellites.some(entry => {
      if (entry === selected || entry.hidden) return false;
      const halfWidth = markerSize.halfWidth * entry.zoom;
      return item.x < entry.x + halfWidth && item.x + cardSize.width > entry.x - halfWidth &&
        item.y < entry.y + markerSize.bottom * entry.zoom && item.y + cardSize.height > entry.y - markerSize.top * entry.zoom;
    }));
    const choices = clear.length ? clear : fits;
    const placement = choices.find(item => item.side === cardSide) || choices[0] || vertical[0];
    const cardX = Math.min(maxX, Math.max(inset.x, placement.x));
    const cardY = Math.min(maxY, Math.max(inset.top, placement.y));

    cardSide = placement.side;
    card.style.transform = "translate3d(" + cardX.toFixed(2) + "px, " + cardY.toFixed(2) + "px, 0)";

    // Build an astronomical 45° elbow callout path with two equal-length segments anchored dead-center on the card border.
    let sx, sy, kx, ky, ex, ey;

    if (cardSide === "left" || cardSide === "right") {
      const dirX = cardSide === "right" ? 1 : -1;
      ex = cardSide === "right" ? cardX : cardX + cardSize.width;
      ey = cardY + cardSize.height / 2;
      const dyTotal = ey - y;
      const dirY = dyTotal <= 0 ? -1 : 1;
      cardElbowDir = dirY;
      const spanX = (ex - x) * dirX;

      if (spanX <= 16) {
        sx = x; sy = y; kx = ex; ky = ey;
      } else if (Math.abs(dyTotal) < 12) {
        const rEff = Math.min(rStart, Math.max(8, spanX - 12));
        sx = x + dirX * rEff;
        sy = y;
        kx = sx + dirX * ((ex - sx) * dirX * .5);
        ky = ey;
      } else {
        const rEff = Math.min(rStart, Math.max(8, (spanX - 18) / invSqrt2), Math.abs(dyTotal) / invSqrt2);
        sx = x + dirX * rEff * invSqrt2;
        sy = y + dirY * rEff * invSqrt2;
        const remX = Math.max(1, (ex - sx) * dirX);
        const remY = Math.abs(ey - sy);
        // Solve u^2 + remY^2 = (remX - u)^2 so both segments stay equal length (and exact 45° when unclamped).
        const equalU = (remX * remX - remY * remY) / (2 * remX);
        const minLead = Math.min(18, remX * .45);
        const diagX = Math.min(remX - minLead, Math.max(6, equalU));
        kx = sx + dirX * diagX;
        ky = ey;
      }
    } else {
      const dirY = cardSide === "below" ? 1 : -1;
      ex = cardX + cardSize.width / 2;
      ey = cardSide === "below" ? cardY : cardY + cardSize.height;
      const dxTotal = ex - x;
      const dirX = dxTotal <= 0 ? -1 : 1;
      cardElbowDir = dirX;
      const spanY = (ey - y) * dirY;

      if (spanY <= 16) {
        sx = x; sy = y; kx = ex; ky = ey;
      } else if (Math.abs(dxTotal) < 12) {
        const rEff = Math.min(rStart, Math.max(8, spanY - 12));
        sx = x;
        sy = y + dirY * rEff;
        kx = ex;
        ky = sy + dirY * ((ey - sy) * dirY * .5);
      } else {
        const rEff = Math.min(rStart, Math.max(8, (spanY - 18) / invSqrt2), Math.abs(dxTotal) / invSqrt2);
        sx = x + dirX * rEff * invSqrt2;
        sy = y + dirY * rEff * invSqrt2;
        const remY = Math.max(1, (ey - sy) * dirY);
        const remX = Math.abs(ex - sx);
        const equalU = (remY * remY - remX * remX) / (2 * remY);
        const minLead = Math.min(18, remY * .45);
        const diagY = Math.min(remY - minLead, Math.max(6, equalU));
        kx = ex;
        ky = sy + dirY * diagY;
      }
    }

    const pathD = "M" + sx.toFixed(2) + " " + sy.toFixed(2) +
      "L" + kx.toFixed(2) + " " + ky.toFixed(2) +
      "L" + ex.toFixed(2) + " " + ey.toFixed(2);
    leaderGlow.setAttribute("d", pathD);
    leaderLine.setAttribute("d", pathD);
    leaderStart.setAttribute("cx", sx.toFixed(2));
    leaderStart.setAttribute("cy", sy.toFixed(2));
    leaderEndHalo.setAttribute("cx", ex.toFixed(2));
    leaderEndHalo.setAttribute("cy", ey.toFixed(2));
    leaderEnd.setAttribute("cx", ex.toFixed(2));
    leaderEnd.setAttribute("cy", ey.toFixed(2));
  }

  function measureCard() {
    if (!selected) return;
    const rect = card.getBoundingClientRect();
    cardSize = { width: rect.width, height: rect.height };
    positionCard();
  }

  function openCard(entry, event) {
    if (entry.exam.disabled) return;
    const wasOpen = Boolean(selected);
    selected?.button.setAttribute("aria-expanded", "false");
    selected = entry;
    cardSide = null;
    cardElbowDir = 0;
    touchSelection = event.pointerType === "touch" || matchMedia("(hover: none)").matches;

    const { exam } = entry;
    entry.button.setAttribute("aria-expanded", "true");
    document.getElementById("destCode").textContent = exam.id;
    document.getElementById("destVendor").textContent = exam.vendor;
    document.getElementById("destQuestions").textContent = exam.questions ? exam.questions + " questions" : "Coming soon";
    document.getElementById("destName").textContent = exam.name + " · " + exam.level;
    destLink.href = "./" + (exam.page || exam.id + ".html");
    const ink = "var(--planet-" + exam.shape + ")";
    card.style.setProperty("--planet-ink", ink);
    card.style.setProperty("--portrait-glow-rgb", exam.portraitGlow);
    planetFrame.style.setProperty("--planet-scale", String(exam.planetScale ?? 1.02));
    planetSpinner.style.animationDirection = entry.spinDirection;
    planetSpinner.style.animationDuration = entry.spinDuration + "s";
    if (starPortraitReticle) {
      starPortraitReticle.style.animationDirection = entry.spinDirection;
      starPortraitReticle.style.animationDuration = entry.spinDuration + "s";
    }
    if (planetGlint) planetGlint.style.animationDirection = entry.spinDirection;
    leader.style.setProperty("--planet-ink", ink);

    const engine = exam.live3d ? live3dPlanets[exam.live3d] : null;
    const use3d = Boolean(engine);
    const applyPortrait = () => {
      if (!use3d) planetImg.src = exam.planetSrc;
      planetFrame.dataset.star = exam.star;
      planetFrame.dataset.ringed = String(Boolean(exam.ringed));
      planetFrame.dataset.live3d = exam.live3d || "";
      planetFrame.classList.toggle("has-3d", use3d);
      if (use3d) {
        engine.update(motionTime);
        engine.blitTo(planetCanvas);
      }
    };
    clearTimeout(switchTimer);
    const currentPortraitKey = planetFrame.classList.contains("has-3d")
      ? "3d:" + planetFrame.dataset.live3d
      : planetImg.getAttribute("src");
    const nextPortraitKey = use3d ? "3d:" + exam.live3d : exam.planetSrc;
    if (wasOpen && currentPortraitKey !== nextPortraitKey) {
      planetFrame.classList.add("is-switching");
      switchTimer = setTimeout(() => {
        applyPortrait();
        planetFrame.classList.remove("is-switching");
      }, 110);
    } else {
      planetFrame.classList.remove("is-switching");
      applyPortrait();
    }

    // Keep the card directly after its trigger in the keyboard order.
    entry.button.after(card);
    card.hidden = false;
    leader.removeAttribute("hidden");
    measureCard();
    if (event.detail === 0) destLink.focus({ preventScroll: true });
  }

  function closeCard(restoreFocus = false) {
    const { button } = selected;
    button.setAttribute("aria-expanded", "false");
    selected = null;
    touchSelection = false;
    clearTimeout(switchTimer);
    planetFrame.classList.remove("is-switching");
    if (hovered === card) hovered = null;
    card.hidden = true;
    leader.setAttribute("hidden", "");
    if (restoreFocus) button.focus({ preventScroll: true });
  }

  function bakeFarDustLayer(isLight) {
    if (!farDustCtx || !width || !height || !pixelRatio) return;
    const spanW = width + fieldPad * 2;
    const spanH = height + fieldPad * 2;
    const cw = Math.round(spanW * pixelRatio);
    const ch = Math.round(spanH * pixelRatio);
    const key = cw + "x" + ch + ":" + (isLight ? 1 : 0);
    if (key === farDustKey) return;
    farDustKey = key;
    farDustCanvas.width = cw;
    farDustCanvas.height = ch;
    farDustCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    farDustCtx.clearRect(0, 0, spanW, spanH);
    const starPalette = isLight ? lightStarTones : darkStarTones;
    const farAlphas = isLight ? [.10, .18, .28] : [.15, .28, .48];
    for (const bucket of farDustBuckets) {
      farDustCtx.fillStyle = "rgb(" + starPalette[bucket.tone] + " / " + farAlphas[bucket.tier] + ")";
      farDustCtx.beginPath();
      for (const s of bucket.stars) {
        if (isLight && !s.light) continue;
        const sx = s.u * spanW;
        const sy = s.v * spanH;
        farDustCtx.moveTo(sx + s.r, sy);
        farDustCtx.arc(sx, sy, s.r, 0, tau);
      }
      farDustCtx.fill();
    }
  }

  function refreshFieldInk(style = getComputedStyle(plot)) {
    if (!ctx || !frontCtx) return;
    const theme = document.documentElement.dataset.theme;
    const isLightTheme = theme === "light";
    if (orbitArt?.theme !== theme) {
      const inks = Object.fromEntries(["gold", "amber", "blue", "violet", "ice"].map(tone =>
        [tone, style.getPropertyValue("--star-" + tone).trim()]));
      const sprites = new Map();
      for (const light of orbitLights) {
        const key = light.kind + "/" + light.tone + "/" + Boolean(light.twinkles);
        if (!sprites.has(key)) sprites.set(key, makeOrbitSprite(light.kind, inks[light.tone], isLightTheme, light.twinkles));
        light.sprite = sprites.get(key);
      }
      orbitArt = { theme, inks };
    }
    if (skyArt?.theme !== theme) {
      const palette = isLightTheme ? lightStarTones : darkStarTones;
      skyArt = {
        theme,
        haloSprites: palette.map(rgb => makeRadialGlowSprite(rgb, .72, .42, .22, 64)),
        glowSprites: palette.map(rgb => makeRadialGlowSprite(rgb, .54, .45, .15, 64)),
        raySprites: palette.map(rgb => makeEdgeRaySprite(rgb, isLightTheme)),
        cometHeadSprite: makeCometHeadSprite(isLightTheme),
        compassSprites: makeCompassSprites(isLightTheme)
      };
    }
    const coreAuraR = Math.min(width, height) * .40;
    coreAuraInk = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreAuraR);
    if (!isLightTheme) {
      coreAuraInk.addColorStop(0, "rgb(142 102 238 / .14)");
      coreAuraInk.addColorStop(.45, "rgb(98 66 202 / .06)");
      coreAuraInk.addColorStop(1, "rgb(60 36 148 / 0)");
    } else {
      coreAuraInk.addColorStop(0, "rgb(255 255 255 / .52)");
      coreAuraInk.addColorStop(.52, "rgb(248 249 253 / .20)");
      coreAuraInk.addColorStop(1, "rgb(248 249 253 / 0)");
    }
    bakeFarDustLayer(isLightTheme);
    const torusR = torusScale * meshScale * 1.32;
    trackInk = style.getPropertyValue("--rule-2").trim();
    nodeInk = style.getPropertyValue("--mesh-highlight").trim();
    meshInk = frontCtx.createLinearGradient(-torusR * .85, -torusR * .72, torusR * .85, torusR * .72);
    meshInk.addColorStop(0, style.getPropertyValue("--mesh-start").trim());
    meshInk.addColorStop(.5, style.getPropertyValue("--mesh-mid").trim());
    meshInk.addColorStop(1, nodeInk);

    meshCoreInk = frontCtx.createRadialGradient(0, 0, torusScale * .18, 0, 0, torusScale * .76);
    if (!isLightTheme) {
      meshCoreInk.addColorStop(0, "rgb(206 188 248 / .68)");
      meshCoreInk.addColorStop(.52, "rgb(162 136 232 / .36)");
      meshCoreInk.addColorStop(1, "rgb(126 100 208 / 0)");
    } else {
      meshCoreInk.addColorStop(0, "rgb(122 92 206 / .28)");
      meshCoreInk.addColorStop(.55, "rgb(142 114 218 / .11)");
      meshCoreInk.addColorStop(1, "rgb(142 114 218 / 0)");
    }

    meshSpecInk = frontCtx.createLinearGradient(-torusR * .92, -torusR * .78, torusR * .32, torusR * .28);
    if (!isLightTheme) {
      meshSpecInk.addColorStop(0, "rgb(228 218 252 / .76)");
      meshSpecInk.addColorStop(.48, "rgb(186 168 238 / .38)");
      meshSpecInk.addColorStop(1, "rgb(148 126 220 / 0)");
    } else {
      meshSpecInk.addColorStop(0, "rgb(218 206 255 / .44)");
      meshSpecInk.addColorStop(.50, "rgb(184 166 242 / .16)");
      meshSpecInk.addColorStop(1, "rgb(164 144 232 / 0)");
    }
  }

  function resize() {
    width = plot.clientWidth;
    height = plot.clientHeight;
    cx = width / 2;
    cy = height / 2;
    const style = getComputedStyle(plot);
    inset = { x: parseFloat(style.paddingLeft), top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom) };

    const first = satellites.find(entry => !entry.hidden) || satellites[0];
    markerSize = { halfWidth: first.button.offsetWidth / 2, top: first.marker.offsetHeight / 2 };
    markerSize.bottom = first.button.offsetHeight - markerSize.top;
    const aspect = height > 0 ? width / height : 1;
    portrait = Math.max(0, Math.min(1, (.92 - aspect) / .38));
    const effSys = systemScale + portrait * .10;
    const edgeHalfX = markerSize.halfWidth * (1 - portrait * .56);
    const availableX = cx - inset.x - edgeHalfX - 4;
    const availableY = Math.min(cy - inset.top - markerSize.top - 6, cy - inset.bottom - markerSize.bottom - 6);
    // Fit the plot before applying horizontal stretch; on desktop keep 10% breathing space, on portrait phones expand for legibility.
    const baseScale = Math.min(availableX / outerExamRadius, availableY / 1.08, height / 2.85);
    scale = Math.max(1, baseScale * effSys);
    const portraitTorusScale = Math.min(width * .30, height * .20);
    torusScale = Math.max(scale, scale + (portraitTorusScale - scale) * portrait);
    planetVpScale = Math.min(1.06, Math.max(.58, torusScale / 275));
    plot.style.setProperty("--planet-vp-scale", planetVpScale.toFixed(3));
    const nearZoomX = 1 + examDepthRange * .4;
    const nearZoomY = 1 + examDepthRange;
    const examRoomX = cx - inset.x - edgeHalfX * nearZoomX - 4;
    const examRoomY = Math.min(cy - inset.top - markerSize.top * nearZoomY - 6,
      cy - inset.bottom - markerSize.bottom * nearZoomY - 6);
    examOrbitScale = Math.max(1, Math.min(baseScale, examRoomX / examExtentX, examRoomY / examExtentY) * effSys);
    const maxPortraitY = Math.max(1, examRoomY / (examOrbitScale * examExtentY));
    orbitYStretch = 1 + Math.min(1.05, Math.max(0, maxPortraitY - 1) * .72) * portrait;

    if (ctx && frontCtx) {
      pixelRatio = Math.min(devicePixelRatio || 1, 2);
      const cw = Math.round(width * pixelRatio);
      const ch = Math.round(height * pixelRatio);
      canvas.width = frontCanvas.width = cw;
      canvas.height = frontCanvas.height = ch;
      // Leave room for the tracer glow when the wider ellipse approaches the viewport edge.
      const tracerFit = .9215 * Math.min(1, Math.max(1, (cx - tracerGlowRadius) * effSys) / (tracerExtentX * scale * horizontalStretch));
      fittedTracerTrack = { ...tracerTrack, rx: tracerTrack.rx * tracerFit, ry: tracerTrack.ry * tracerFit };
      const examsFar = new Path2D(), examsNear = new Path2D();
      for (const orbit of examTracks) {
        const halves = orbitHalfPaths(orbit, examOrbitScale);
        examsFar.addPath(halves.far);
        examsNear.addPath(halves.near);
      }
      trackPaths = {
        guide: graduatedOrbitPaths(smallGuide),
        tracers: orbitHalfPaths(fittedTracerTrack),
        examsFar,
        examsNear
      };
      goldOrbitPath = fitGoldOrbit();
      refreshFieldInk(style);
    }
    render();
    measureCard();
  }

  function animate(now) {
    const elapsed = lastFrame === null ? 0 : Math.min((now - lastFrame) / 1000, .15);
    lastFrame = now;
    if (elapsed > 0) {
      heldOrbits.clear();
      if (hovered === card) {
        if (selected) heldOrbits.add(selected.orbit);
      } else if (hovered) {
        const hoveredEntry = satelliteByButton.get(hovered);
        if (hoveredEntry) heldOrbits.add(hoveredEntry.orbit);
      }
      const focus = document.activeElement;
      if (focus && plot.contains(focus) && focus.matches(":focus-visible")) {
        if (card.contains(focus)) {
          if (selected) heldOrbits.add(selected.orbit);
        } else {
          const focusedEntry = satelliteByButton.get(focus);
          if (focusedEntry) heldOrbits.add(focusedEntry.orbit);
        }
      }
      if (touchSelection && selected) heldOrbits.add(selected.orbit);

      motionTime += elapsed;
      starTime += elapsed * starSpeed;
      const ease = 1 - Math.exp(-elapsed * 3.8);
      parallaxX += (targetParallaxX - parallaxX) * ease;
      parallaxY += (targetParallaxY - parallaxY) * ease;

      movingOrbits.clear();
      for (const orbit of examTracks) {
        if (!heldOrbits.has(orbit)) {
          orbit.time += elapsed * starSpeed;
          movingOrbits.add(orbit);
        }
      }
      const phaseEase = 1 - Math.exp(-elapsed * 5.2);
      for (const entry of satellites) {
        if (entry.hidden) continue;
        const delta = entry.targetPhase - entry.phase;
        if (Math.abs(delta) > 1e-4) {
          entry.phase += delta * phaseEase;
          movingOrbits.add(entry.orbit);
        } else if (delta !== 0) {
          entry.phase = entry.targetPhase;
          movingOrbits.add(entry.orbit);
        }
      }
      render(movingOrbits, Boolean(selected && movingOrbits.has(selected.orbit)));
    }
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    lastFrame = null;
    motionButton.hidden = reducedMotion.matches;
    motionButton.dataset.paused = String(paused);
    const label = paused ? "Resume motion" : "Pause motion";
    motionButton.setAttribute("aria-label", label);
    motionButton.title = label;
    const running = !paused && !reducedMotion.matches && !document.hidden;
    plot.dataset.motionRunning = String(running);
    if (drawerEl) drawerEl.dataset.motionRunning = String(running);
    if (running) frame = requestAnimationFrame(animate);
  }

  let revealTimer = 0;
  function cancelRevealHold() {
    if (!revealTimer) return;
    clearTimeout(revealTimer);
    revealTimer = 0;
  }
  function revealHiddenExams() {
    revealTimer = 0;
    const newlyShown = satellites.filter(entry => entry.hidden);
    if (!newlyShown.length) return;
    const instant = paused || reducedMotion.matches || document.hidden;
    for (const entry of newlyShown) {
      entry.hidden = false;
      entry.button.hidden = false;
      entry.justRevealed = true;
      if (!reducedMotion.matches) {
        entry.button.classList.add("is-revealing");
        setTimeout(() => entry.button.classList.remove("is-revealing"), 620);
      }
    }
    syncOrbitPhases(instant);
    if (plot.dataset.markerMode === "planets") ensureOrbitPlanetImages();
    render(null, true, true);
  }

  holdOnHover(card);
  document.getElementById("destClose").addEventListener("click", () => closeCard(true));
  plot.addEventListener("click", event => {
    if (selected && !event.target.closest(".destination-card, .exam-satellite")) closeCard();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && selected) {
      event.preventDefault();
      closeCard(card.contains(document.activeElement));
      return;
    }
    if (event.code === "ShiftLeft") {
      if (event.repeat || revealTimer || !satellites.some(entry => entry.hidden)) return;
      revealTimer = setTimeout(revealHiddenExams, 5000);
      return;
    }
    cancelRevealHold();
  });
  document.addEventListener("keyup", event => {
    if (event.code === "ShiftLeft") cancelRevealHold();
  });
  window.addEventListener("blur", cancelRevealHold);
  document.addEventListener("pointermove", event => {
    if (event.pointerType === "touch" || !width || !height) return;
    targetParallaxX = (event.clientX / width - .5) * 2;
    targetParallaxY = (event.clientY / height - .5) * 2;
  }, { passive: true });
  document.addEventListener("pointerleave", () => {
    targetParallaxX = 0;
    targetParallaxY = 0;
  });
  motionButton.addEventListener("click", () => { paused = !paused; syncMotion(); });
  reducedMotion.addEventListener("change", syncMotion);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelRevealHold();
    syncMotion();
  });
  onPlanetContextRestored(() => render(null, true, true));
  new ResizeObserver(resize).observe(plot);
  new ResizeObserver(measureCard).observe(card);
  function ensureOrbitPlanetImages() {
    for (const entry of satellites) {
      if (!entry.hidden && entry.orbitImg && !entry.orbitImg.getAttribute("src")) {
        entry.orbitImg.src = entry.exam.orbitPlanetSrc;
      }
    }
  }

  function preloadActive2dPortraits() {
    for (const exam of EXAMS) {
      if (exam.disabled || exam.hidden || (exam.live3d && live3dPlanets[exam.live3d])) continue;
      new Image().src = exam.planetSrc;
    }
  }

  resize();
  syncMotion();
  if (typeof requestIdleCallback === "function") requestIdleCallback(preloadActive2dPortraits, { timeout: 1500 });
  else setTimeout(preloadActive2dPortraits, 250);
  return {
    repaint() {
      refreshFieldInk();
      render();
    },
    warmOrbitImages: ensureOrbitPlanetImages,
    setMarkerMode(mode) {
      plot.dataset.markerMode = mode;
      if (mode === "planets") ensureOrbitPlanetImages();
      syncRingedPlanet(true);
      if (selected) positionCard();
    },
    setStarSpeed(next) {
      starSpeed = Math.min(4, Math.max(.2, next));
    },
    setCosmicPlanets(visibilityMap) {
      let anyVisible = false;
      for (const planet of COSMIC_PLANETS) {
        if (typeof visibilityMap[planet.id] === "boolean") {
          cosmicPlanetVisible[planet.id] = visibilityMap[planet.id];
        }
        if (cosmicPlanetVisible[planet.id]) anyVisible = true;
      }
      if (anyVisible) ensureCosmicPlanetsLoaded();
      render();
    },
    registerCosmicPortrait(id, canvasEl, swatchEl, fallbackImg = null, thumbSrc = null) {
      if (!canvasEl) return false;
      cosmicPortraitSlots.set(id, { canvas: canvasEl, swatch: swatchEl, fallbackImg, thumbSrc });
      const engine = cosmicPlanetEngines?.[id];
      if (engine && engine.hasWebGL) {
        if (swatchEl) swatchEl.classList.add("has-3d");
        return true;
      }
      return false;
    },
    syncCosmicPortraits() {
      if (!cosmicPlanetEngines) ensureCosmicPlanetsLoaded();
      else syncCosmicPortraits();
    }
  };
}
