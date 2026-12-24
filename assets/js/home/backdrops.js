const GALAXIES = [
  // Lower-left warm-core spiral.
  { u: .13, v: .83, radius: .06875, tilt: .60, squash: 2.2, spin: -.07, phase: .55,
    twist: 3.15, gain: 1.08, size: 288, noiseSeed: 19.7 },
  // Mid-right on desktop, upper-right in portrait.
  { u: .86, v: .50, pv: .17, radius: .056, tilt: -.34, squash: 2.25, spin: .065, phase: 2.1,
    twist: -3.25, gain: 1.02, size: 288, noiseSeed: 73.1 },
  // Smaller, distant upper-left spiral.
  { u: .45, v: .10, pu: .44, pv: .10, radius: .038, tilt: 0, squash: 2.65, spin: .045, phase: 1.15,
    twist: -3.4, gain: .74, size: 200, noiseSeed: 129.4 }
];

// Pure procedural deep-space nebulae, dust rifts, distant micro-galaxy & star dust for Dark + Light themes (baked once, zero images).
export function createDeepSpaceBackdrops() {
  const bgW = 960, bgH = 540;
  const darkCache = document.createElement("canvas");
  const lightCache = document.createElement("canvas");
  darkCache.width = lightCache.width = bgW;
  darkCache.height = lightCache.height = bgH;
  const darkCtx = darkCache.getContext("2d");
  const lightCtx = lightCache.getContext("2d");
  if (!darkCtx || !lightCtx) return null;

  const galaxies = GALAXIES.map((spec) => {
    const dark = document.createElement("canvas");
    const light = document.createElement("canvas");
    dark.width = dark.height = light.width = light.height = spec.size;
    return { ...spec, dark, light };
  });

  // Pack the nebula and transparent galaxy sprites into one copy per theme.
  const galaxyRowHeight = Math.max(...galaxies.map(({ size }) => size));
  const atlasW = Math.max(bgW, galaxies.reduce((sum, { size }) => sum + size, 0));
  const atlasH = bgH + galaxyRowHeight;
  let baked = false;
  const glCanvas = document.createElement("canvas");
  glCanvas.width = atlasW;
  glCanvas.height = atlasH;
  const gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (gl) {
    const vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;
    const fsSrc = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
      varying vec2 vUv;
      uniform float uLight;
      // Spiral twist, exposure, noise seed and sprite size (0 selects the nebula).
      uniform vec4 uGalaxy;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = vec2(p.x * 1.62 - p.y * 1.24 + 13.7, p.x * 1.24 + p.y * 1.62 + 7.3);
          a *= 0.5;
        }
        return v;
      }

      float gauss(vec2 d, float k) {
        return exp(-dot(d, d) * k);
      }

      float galaxyHash(vec2 p) {
        vec3 h = fract(vec3(p.xyx) * vec3(0.1031, 0.1137, 0.1379) + uGalaxy.z * 0.1067);
        h += dot(h, h.yzx + 3.33);
        return fract((h.x + h.y) * h.z);
      }

      float galaxyFbm(vec2 p) {
        float value = 0.0;
        float amplitude = 0.5;
        for (int octave = 0; octave < 4; octave++) {
          vec2 cell = floor(p);
          vec2 f = fract(p);
          vec2 w = f * f * (3.0 - 2.0 * f);
          float bottom = mix(galaxyHash(cell), galaxyHash(cell + vec2(1.0, 0.0)), w.x);
          float top = mix(galaxyHash(cell + vec2(0.0, 1.0)), galaxyHash(cell + 1.0), w.x);
          value += amplitude * mix(bottom, top, w.y);
          p = vec2(p.x * 1.66 - p.y * 1.20 + 6.7, p.x * 1.20 + p.y * 1.66 - 3.9);
          amplitude *= 0.5;
        }
        return value;
      }

      // Stretch the noise along the logarithmic spiral for feathery gas and dust.
      float spiralFbm(float psi, float logR, float across, float along, vec2 seed) {
        vec2 direction = vec2(cos(psi), sin(psi));
        vec2 crossDirection = vec2(-direction.y, direction.x);
        float a = galaxyFbm(direction * across + logR * along * vec2(1.0, -0.72) + seed);
        float b = galaxyFbm(crossDirection * across * 1.28 + logR * along * vec2(-1.12, 0.88) + vec2(-seed.y, seed.x));
        return a * 0.56 + b * 0.44;
      }

      // One jittered star per cell at most. Keep the halo inside its cell so no
      // neighbour lookup is needed. Screen by spiral phase to trace the arms.
      vec4 addGalaxyStars(vec4 base, vec2 uv, float grid, bool dust) {
        vec2 cell = floor(uv * grid);
        vec2 jitter = vec2(galaxyHash(cell + vec2(15.0, 28.0)), galaxyHash(cell + vec2(41.0, 8.0)));
        vec2 center = mix(vec2(0.23), vec2(0.77), jitter);
        float pixelDistance = length(fract(uv * grid) - center) * uGalaxy.w / grid;
        float radial = length((cell + center) * (2.0 / grid) - 1.0);
        float maxHalo = min(dust ? 1.35 : 1.60, 0.23 * uGalaxy.w / grid);
        if (pixelDistance >= maxHalo || radial >= 0.96) return base;

        vec2 p = (cell + center) * (2.0 / grid) - 1.0;
        float psi = atan(p.y, p.x) - uGalaxy.x * log(radial + 0.068);
        float arm = 0.5 + 0.5 * cos(2.0 * psi);
        float chance = (dust ? 0.07 : 0.035) + 0.30 * pow(arm, 1.6);
        chance *= 1.0 - smoothstep(0.76, 0.98, radial) * 0.72;
        float pick = galaxyHash(cell + vec2(grid, 19.0));
        if (pick >= chance || (uLight > 0.5 && pick > chance * 0.55)) return base;

        float brightness = galaxyHash(cell + vec2(8.0, grid));
        float halo = maxHalo * mix(0.55, 1.0, brightness);
        float falloff = max(0.0, 1.0 - pixelDistance / halo);
        float core = 1.0 - smoothstep(0.12, 0.60, pixelDistance);
        float alpha = max(falloff * mix(0.38, 0.86, brightness), core * brightness);
        bool warm = radial < 0.38;
        vec3 tint = warm ? vec3(1.0, 0.91, 0.81) : vec3(0.81, 0.90, 1.0);
        if (uLight > 0.5) {
          tint = (warm ? vec3(118.0, 84.0, 58.0) : vec3(52.0, 78.0, 132.0)) / 255.0;
          alpha *= 0.54;
        } else {
          tint = mix(tint, vec3(1.0), core);
        }
        return vec4(tint * alpha, alpha) + base * (1.0 - alpha);
      }

      vec4 spiralGalaxy(vec2 uv) {
        vec2 p = uv * 2.0 - 1.0;
        float r = length(p);
        if (r >= 1.0) return vec4(0.0);

        float logR = log(r + 0.068);
        float macroCloud = galaxyFbm(p * 3.1 + vec2(3.1, -1.9));
        float cloud = galaxyFbm(p * 8.4 + vec2(-4.2, 2.7) + macroCloud * vec2(1.4, -1.2));
        float billow = galaxyFbm(p * 16.0 + cloud * vec2(2.1, -1.8));
        float warp = (macroCloud - 0.5) * 1.05 + (cloud - 0.5) * 0.32;
        float psi = atan(p.y, p.x) - uGalaxy.x * logR + warp;

        float arm2 = 0.5 + 0.5 * cos(2.0 * psi);
        float arm3 = 0.5 + 0.5 * cos(3.0 * psi + 1.60);
        float arm4 = 0.5 + 0.5 * cos(4.0 * psi + 0.85);
        float armRidge = pow(arm2, 1.65) * 0.78 + pow(arm4, 2.1) * 0.20 + pow(arm3, 2.3) * 0.16;
        float coarse = spiralFbm(psi, logR, 2.2, 2.8, vec2(2.3, -4.1));
        float fine = spiralFbm(psi + 0.4, logR, 4.1, 4.6, vec2(-5.8, 3.4));
        float starClouds = 0.26 + 1.08 * pow(coarse * 0.42 + fine * 0.26 + cloud * 0.20 + billow * 0.12, 1.12);

        float dustZone = smoothstep(0.11, 0.25, r) * (1.0 - smoothstep(0.72, 0.96, r));
        float dustField1 = spiralFbm(psi + 0.65, logR, 2.7, 3.4, vec2(9.2, -2.7));
        float dustField2 = spiralFbm(psi + 1.40, logR, 4.8, 5.2, vec2(-3.4, 8.1));
        float dustInner = pow(0.5 + 0.5 * cos(2.0 * psi + 1.38 + (dustField1 - 0.5) * 1.55), 2.1);
        float dustSpur = pow(max(0.0, 1.0 - abs((dustField2 * 0.68 + cloud * 0.32) * 2.0 - 1.0) * 2.1), 2.0);
        float dust = dustZone * min(1.0, (dustInner * (0.42 + 0.78 * dustField1) + dustSpur * 0.56) * (0.55 + 0.75 * cloud));
        float dustTransmission = 1.0 - 0.86 * dust;

        float rimFade = (1.0 - smoothstep(0.58, 0.995, r)) * pow(max(0.0, 1.0 - r), 0.38);
        float diskEnvelope = exp(-r * 0.56) * rimFade;
        float nucleus = exp(-r * r * 190.0);
        float bulge = exp(-r * 6.4) * 0.72 + exp(-r * 15.0) * 0.42;
        float cloudPuff = smoothstep(0.34, 0.74, coarse * 0.45 + cloud * 0.35 + billow * 0.20);
        float brightArc = smoothstep(0.24, 0.62, r) * rimFade * arm2 * arm2 * cloudPuff * dustTransmission;
        float diskLight = diskEnvelope * (0.10 + 1.02 * armRidge * starClouds) * dustTransmission;
        float cool = smoothstep(0.24, 0.56, r);

        vec4 color = vec4(0.0);
        if (uLight < 0.5) {
          float coreWeight = (nucleus * 0.96 + bulge * 0.74) * uGalaxy.y;
          float armWeight = diskLight * 0.86 * uGalaxy.y;
          float arcWeight = brightArc * 0.64 * uGalaxy.y;
          float dustWeight = dust * diskEnvelope * 0.58;
          float weight = coreWeight + armWeight + arcWeight + dustWeight;
          vec3 warmArm = vec3(216.0, 190.0, 168.0) - dust * vec3(26.0, 32.0, 30.0);
          vec3 coolArm = vec3(164.0, 182.0, 214.0) - smoothstep(0.52, 0.94, r) * vec3(28.0, 24.0, 16.0);
          vec3 coreColor = mix(vec3(238.0, 214.0, 192.0), vec3(255.0, 249.0, 242.0), nucleus);
          vec3 pigment = (coreWeight * coreColor + armWeight * mix(warmArm, coolArm, cool)
            + arcWeight * vec3(226.0, 235.0, 250.0) + dustWeight * vec3(34.0, 25.0, 22.0)) / 255.0;
          if (weight > 0.003) color = vec4(pigment / max(1.0, weight), min(1.0, weight));
        } else {
          float coreWeight = (nucleus * 0.42 + bulge * 0.36) * uGalaxy.y;
          float armWeight = (diskLight * 0.60 + brightArc * 0.36) * uGalaxy.y;
          float weight = coreWeight + armWeight;
          vec3 armColor = mix(vec3(122.0, 94.0, 74.0), vec3(60.0, 84.0, 134.0), cool);
          if (weight > 0.003) {
            vec3 pigment = (coreWeight * vec3(110.0, 82.0, 62.0) + armWeight * armColor) / (255.0 * weight);
            float alpha = min(0.78, 1.0 - exp(-weight * 1.3));
            color = vec4(pigment * alpha, alpha);
          }
        }

        color = addGalaxyStars(color, uv, 32.0, false);
        return addGalaxyStars(color, uv, 54.0, true);
      }

      void main() {
        vec2 uv = vec2(vUv.x * 0.5 + 0.5, 0.5 - vUv.y * 0.5);
        if (uGalaxy.w > 0.0) {
          gl_FragColor = spiralGalaxy(uv);
          return;
        }
        const float asp = 1.7777778;
        vec2 ap = vec2((uv.x - 0.5) * asp, uv.y - 0.5);

        // 5-octave domain-warped organic cosmic gas, filamentous ionization fronts & spectral color field.
        vec2 q = vec2(fbm(ap * 2.2 + vec2(1.4, -0.8)), fbm(ap * 2.2 + vec2(5.2, 1.3)));
        float f1 = fbm(ap * 2.6 + q * 2.1);
        float f2 = fbm(ap * 4.6 + vec2(-q.y * 1.85 + 4.1, q.x * 1.85 - 2.3));
        float hueField = fbm(ap * 2.1 + vec2(q.y * 1.5 - 3.4, -q.x * 1.5 + 2.8));
        float ridge = pow(max(0.0001, 1.0 - abs(f2 * 2.0 - 1.0)), 3.5);

        float diag = ap.x * 0.50 + ap.y * 0.86;
        float bandMask = exp(-diag * diag * 7.4);

        float maskUL = gauss(vec2((uv.x - 0.16) * 1.38, (uv.y - 0.18) * 1.56), 4.9);
        float maskLR = gauss(vec2((uv.x - 0.84) * 1.32, (uv.y - 0.82) * 1.48), 4.5);
        float maskUR = gauss(vec2((uv.x - 0.84) * 1.44, (uv.y - 0.17) * 1.66), 5.9);
        float maskLL = gauss(vec2((uv.x - 0.14) * 1.48, (uv.y - 0.85) * 1.68), 6.8);

        // Dark absorption dust rifts carving identical crisp voids in both Dark (#000000) and Light (#ffffff).
        float dust = fbm(ap * 3.8 + vec2(9.2, -4.7));
        float dustRift = clamp(1.0 - 0.88 * pow(max(0.0001, (dust - 0.37) * 2.0), 1.65), 0.0, 1.0);

        float edge = length(vec2((uv.x - 0.5) * 1.85, (uv.y - 0.5) * 1.95));

        // Organic spectral blend weights (H-alpha rose, [O III] teal, star-forming amber dust).
        float wRose = smoothstep(0.36, 0.66, hueField);
        float wTeal = smoothstep(0.36, 0.66, f2);
        float wGold = smoothstep(0.42, 0.72, hueField) * smoothstep(0.38, 0.66, f1);

        // Shared sculpted multi-spectral nebula ribbons & filaments (1-to-1 identical geometry across Dark & Light).
        float centerAbyss = smoothstep(0.20, 0.58, length(vec2((uv.x - 0.5) * 1.28, uv.y - 0.5)));
        float body1 = pow(max(0.0001, f1 - 0.38), 1.82) * dustRift;
        float body2 = pow(max(0.0001, f2 - 0.41), 1.86) * dustRift;

        float goldPocket = gauss(vec2((uv.x - 0.72) * 2.15, (uv.y - 0.24) * 2.35), 3.9)
          + gauss(vec2((uv.x - 0.22) * 2.35, (uv.y - 0.29) * 2.45), 4.5) * 0.72;

        float nViolet = body1 * (maskUL * (1.28 - 0.40 * wRose) + maskUR * 0.58 + bandMask * 0.10) * (0.38 + 0.62 * centerAbyss);
        float nRose = (body1 * 0.62 + body2 * 0.48) * (maskUL * (0.40 + 0.72 * wRose) + maskUR * (0.50 + 0.46 * wRose)) * centerAbyss;
        float nBlue = body1 * (maskLR * 1.20 + maskLL * 0.54 + bandMask * 0.10) * (0.42 + 0.58 * centerAbyss);
        float nTeal = (body1 * 0.50 + body2 * 0.72) * (maskLR * (0.56 + 0.82 * wTeal) + maskLL * 0.56 + maskUL * 0.26 * (1.0 - wRose)) * centerAbyss;
        float nGold = (body1 * 0.44 + ridge * 0.38) * (goldPocket * (0.58 + 0.68 * wGold) + maskUR * 0.32 * wGold) * dustRift * centerAbyss;

        float wispViolet = ridge * (maskUL * 0.50 + maskUR * 0.28) * dustRift * (0.42 + 0.58 * centerAbyss);
        float wispRose = ridge * (maskUL * 0.34 * wRose + maskUR * 0.32) * dustRift * centerAbyss;
        float wispCyan = ridge * (maskLR * 0.54 + maskLL * 0.30) * dustRift * centerAbyss;
        float wispGold = ridge * goldPocket * 0.36 * dustRift * centerAbyss;
        float vig = clamp(1.0 - 0.62 * pow(max(0.0001, edge - 0.55), 1.8), 0.0, 1.0);

        if (uLight < 0.5) {
          // Dark theme: pure #000000 void + luminous multi-spectral nebula ribbons.
          vec3 neb = nViolet * vec3(92.0, 36.0, 176.0)
            + nRose * vec3(148.0, 40.0, 108.0)
            + nBlue * vec3(22.0, 68.0, 168.0)
            + nTeal * vec3(20.0, 124.0, 156.0)
            + nGold * vec3(212.0, 124.0, 54.0)
            + wispViolet * vec3(82.0, 48.0, 148.0)
            + wispRose * vec3(134.0, 50.0, 110.0)
            + wispCyan * vec3(34.0, 114.0, 156.0)
            + wispGold * vec3(198.0, 124.0, 62.0);
          vec3 col = neb * 0.50;
          gl_FragColor = vec4(clamp((col * vig) / 255.0, 0.0, 1.0), 1.0);
        } else {
          // Refined Porcelain Observatory Light theme: ~80% pure #ffffff space + delicate marbled mineral-watercolor corners.
          float fFine = fbm(ap * 7.8 + vec2(q.x * 2.4 - 1.7, -q.y * 2.4 + 3.1));
          float ridgeFine = pow(max(0.0001, 1.0 - abs(fFine * 2.0 - 1.0)), 3.1);

          float mUL = gauss(vec2((uv.x - 0.09) * 1.52, (uv.y - 0.17) * 1.62), 4.9);
          float mUR = gauss(vec2((uv.x - 0.92) * 1.68, (uv.y - 0.12) * 1.78), 5.4);
          float mLR = gauss(vec2((uv.x - 0.91) * 1.52, (uv.y - 0.87) * 1.62), 4.5);
          float mLL = gauss(vec2((uv.x - 0.06) * 2.25, (uv.y - 0.93) * 2.35), 7.8) * 0.42;
          float cornerField = mUL + mUR + mLR + mLL;

          float centerKeep = smoothstep(0.35, 0.65, length(vec2((uv.x - 0.5) * 1.18, (uv.y - 0.5) * 1.12)));

          float mistBody = pow(max(0.0001, f1 - 0.35), 1.60) * 1.45 * dustRift;
          float silkVein = (ridge * 0.78 + ridgeFine * 0.54) * smoothstep(0.28, 0.64, f1) * dustRift;
          float rawDensity = (mistBody + silkVein * 1.25) * cornerField * centerKeep;
          float density = 0.50 * (1.0 - exp(-rawDensity * 2.75));

          float lRose = smoothstep(0.38, 0.70, hueField);
          float lTeal = smoothstep(0.36, 0.68, f2);
          float lSand = smoothstep(0.50, 0.78, hueField) * smoothstep(0.42, 0.72, f1);
          float wtIndigo = 0.25 + mUL * (1.05 - 0.45 * lRose) + mLR * 0.65 + mLL * 0.9;
          float wtPlum = mUL * (0.45 + 0.55 * lRose) + mUR * 0.65 + mLR * 0.20;
          float wtRose = (mUR * 0.92 + mUL * 0.45) * (0.28 + 0.85 * lRose);
          float wtSand = (mUR * 0.68 + mUL * 0.42) * lSand;
          float wtTeal = (mLR * 1.15 + mUR * 0.20 + mUL * 0.18 * (1.0 - lRose)) * (0.35 + 0.85 * lTeal);
          float wtSum = wtIndigo + wtPlum + wtRose + wtSand + wtTeal;

          // Muted fine-art mineral pigments (slate-indigo, smoky amethyst, antique mauve-rose, warm sand, mineral teal).
          vec3 ink = (wtIndigo * vec3(92.0, 108.0, 168.0)
            + wtPlum * vec3(124.0, 98.0, 166.0)
            + wtRose * vec3(176.0, 116.0, 136.0)
            + wtSand * vec3(196.0, 148.0, 106.0)
            + wtTeal * vec3(72.0, 138.0, 162.0)) / wtSum;

          float veinDeep = clamp(silkVein * cornerField * centerKeep * 26.0, 0.0, 22.0);
          vec3 col = mix(vec3(255.0, 255.0, 255.0), ink, density)
            - vec3(veinDeep * 0.80, veinDeep * 0.78, veinDeep * 0.34);
          gl_FragColor = vec4(clamp(col / 255.0, 0.0, 1.0), 1.0);
        }
      }
    `;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    const prog = vs && fs && gl.createProgram();
    if (prog) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      const vbo = gl.getProgramParameter(prog, gl.LINK_STATUS) && gl.createBuffer();
      const atlas = document.createElement("canvas");
      atlas.width = atlasW;
      atlas.height = atlasH;
      const atlasCtx = atlas.getContext("2d");
      if (vbo && atlasCtx) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(prog, "aPos");
        const uLight = gl.getUniformLocation(prog, "uLight");
        const uGalaxy = gl.getUniformLocation(prog, "uGalaxy");
        gl.useProgram(prog);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        atlasCtx.globalCompositeOperation = "copy";

        for (const [theme, bgCtx] of [["dark", darkCtx], ["light", lightCtx]]) {
          gl.uniform1f(uLight, theme === "light" ? 1 : 0);
          gl.uniform4f(uGalaxy, 0, 0, 0, 0);
          gl.viewport(0, galaxyRowHeight, bgW, bgH);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

          let atlasX = 0;
          for (const { size, twist, gain, noiseSeed } of galaxies) {
            gl.uniform4f(uGalaxy, twist, gain, noiseSeed, size);
            gl.viewport(atlasX, galaxyRowHeight - size, size, size);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            atlasX += size;
          }

          atlasCtx.drawImage(glCanvas, 0, 0);
          bgCtx.drawImage(atlas, 0, 0, bgW, bgH, 0, 0, bgW, bgH);
          atlasX = 0;
          for (const galaxy of galaxies) {
            const { size } = galaxy;
            galaxy[theme].getContext("2d")?.drawImage(atlas, atlasX, bgH, size, size, 0, 0, size, size);
            atlasX += size;
          }
        }
        baked = !gl.isContextLost();
      }
      if (vbo) gl.deleteBuffer(vbo);
      gl.deleteProgram(prog);
    }
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  if (!baked) {
    darkCtx.fillStyle = "#000000";
    darkCtx.fillRect(0, 0, bgW, bgH);
    lightCtx.fillStyle = "#ffffff";
    lightCtx.fillRect(0, 0, bgW, bgH);
    for (const galaxy of galaxies) {
      drawFallbackGalaxy(galaxy.dark, galaxy, false);
      drawFallbackGalaxy(galaxy.light, galaxy, true);
    }
  }

  return { dark: darkCache, light: lightCache, galaxies };
}

// Keep recognizable spirals without reintroducing a per-pixel CPU bake when
// WebGL is unavailable. Use two gradients and two arm strokes per sprite.
function drawFallbackGalaxy(canvas, { size, twist, gain }, light) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  const half = size / 2;
  ctx.globalAlpha = Math.min(1, gain);

  const bulge = ctx.createRadialGradient(half, half, 0, half, half, half);
  bulge.addColorStop(0, light ? "rgb(110 82 62 / .75)" : "rgb(255 249 242)");
  bulge.addColorStop(.18, light ? "rgb(122 94 74 / .35)" : "rgb(238 214 192 / .55)");
  bulge.addColorStop(.55, light ? "rgb(60 84 134 / .09)" : "rgb(164 182 214 / .14)");
  bulge.addColorStop(1, "transparent");
  ctx.fillStyle = bulge;
  ctx.fillRect(0, 0, size, size);

  const arms = ctx.createRadialGradient(half, half, 0, half, half, half);
  arms.addColorStop(.12, light ? "rgb(122 94 74 / .42)" : "rgb(216 190 168 / .52)");
  arms.addColorStop(.46, light ? "rgb(60 84 134 / .32)" : "rgb(164 182 214 / .48)");
  arms.addColorStop(.94, "transparent");
  ctx.strokeStyle = arms;
  ctx.lineWidth = size * .08;
  ctx.lineCap = "round";
  for (const phase of [0, Math.PI]) {
    ctx.beginPath();
    for (let step = 0; step <= 36; step++) {
      const r = .12 + step * .022;
      const angle = twist * Math.log(r + .068) + phase;
      const x = half + Math.cos(angle) * r * half;
      const y = half + Math.sin(angle) * r * half;
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
