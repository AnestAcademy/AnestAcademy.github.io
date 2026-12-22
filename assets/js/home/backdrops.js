import { TAU as tau } from "./catalog.js";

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

  let baked = false;
  const glCanvas = document.createElement("canvas");
  glCanvas.width = bgW;
  glCanvas.height = bgH;
  const gl = glCanvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false });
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

      void main() {
        vec2 uv = vec2(vUv.x * 0.5 + 0.5, 0.5 - vUv.y * 0.5);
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
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(prog, "aPos");
        const uLight = gl.getUniformLocation(prog, "uLight");
        gl.useProgram(prog);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        gl.viewport(0, 0, bgW, bgH);
        gl.uniform1f(uLight, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        darkCtx.drawImage(glCanvas, 0, 0);
        gl.uniform1f(uLight, 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        lightCtx.drawImage(glCanvas, 0, 0);
        baked = true;
      }
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  if (!baked) {
    darkCtx.fillStyle = "#000000";
    darkCtx.fillRect(0, 0, bgW, bgH);
    lightCtx.fillStyle = "#ffffff";
    lightCtx.fillRect(0, 0, bgW, bgH);
  }
  // Bake a photorealistic grand-design spiral galaxy (warm luminous bulge, braided silky dust filaments, sweeping silver-blue outer arms & pinpoint stars).
  function bakeGrandSpiralGalaxy(spec) {
    const gSize = spec.size ?? 288;
    const dark = document.createElement("canvas");
    const light = document.createElement("canvas");
    dark.width = dark.height = gSize;
    light.width = light.height = gSize;
    const gdCtx = dark.getContext("2d");
    const glgCtx = light.getContext("2d");
    if (gdCtx && glgCtx) {
      const dImg = gdCtx.createImageData(gSize, gSize);
      const lImg = glgCtx.createImageData(gSize, gSize);
      const half = gSize / 2;
      const gain = spec.gain ?? 1;
      const twist = spec.twist ?? 3.15;
      const noiseSeed = spec.noiseSeed ?? 19.7;

      const smoothstep = (e0, e1, x) => {
        const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
      };
      const hash2 = (ix, iy) => {
        const s = Math.sin(ix * 127.1 + iy * 311.7 + noiseSeed) * 43758.5453;
        return s - Math.floor(s);
      };
      const vnoise = (x, y) => {
        const ix = Math.floor(x), iy = Math.floor(y);
        const fx = x - ix, fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        const a = hash2(ix, iy), b = hash2(ix + 1, iy);
        const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
      };
      const fbm = (x, y) => {
        let v = 0, a = .5;
        for (let i = 0; i < 4; i++) {
          v += a * vnoise(x, y);
          const nx = x * 1.66 - y * 1.20 + 6.7;
          const ny = x * 1.20 + y * 1.66 - 3.9;
          x = nx; y = ny; a *= .5;
        }
        return v;
      };
      // Seamless anisotropic spiral-cloud noise (~4:1 shear along logarithmic arms for fluffy feathery gas & dust).
      const spiralFbm = (psi, logR, scalePerp, scaleAlong, seedX, seedY) => {
        const c = Math.cos(psi), s = Math.sin(psi);
        const a = fbm(c * scalePerp + logR * scaleAlong + seedX, s * scalePerp - logR * scaleAlong * .72 + seedY);
        const c2 = Math.cos(psi + 1.57), s2 = Math.sin(psi + 1.57);
        const b = fbm(c2 * scalePerp * 1.28 - logR * scaleAlong * 1.12 - seedY, s2 * scalePerp * 1.28 + logR * scaleAlong * .88 + seedX);
        return a * .56 + b * .44;
      };

      for (let py = 0; py < gSize; py++) {
        const dy = (py + .5 - half) / half;
        for (let px = 0; px < gSize; px++) {
          const dx = (px + .5 - half) / half;
          const r = Math.hypot(dx, dy);
          if (r >= 1) continue;

          const ga = Math.atan2(dy, dx);
          const logR = Math.log(r + .068);
          const nMacro = fbm(dx * 3.1 + 3.1, dy * 3.1 - 1.9);
          const nCloud = fbm(dx * 8.4 - 4.2 + nMacro * 1.4, dy * 8.4 + 2.7 - nMacro * 1.2);
          const nBillow = fbm(dx * 16.0 + nCloud * 2.1, dy * 16.0 - nCloud * 1.8);
          const warp = (nMacro - .5) * 1.05 + (nCloud - .5) * .32;
          const psi = ga - twist * logR + warp;

          // Two bold grand-design spiral arms + feathery secondary spurs with dramatic dark inter-arm valleys.
          const arm2 = .5 + .5 * Math.cos(2 * psi);
          const arm3 = .5 + .5 * Math.cos(3 * psi + 1.6);
          const arm4 = .5 + .5 * Math.cos(4 * psi + .85);
          const armRidge = Math.pow(arm2, 1.65) * .78 + Math.pow(arm4, 2.1) * .20 + Math.pow(arm3, 2.3) * .16;

          // Fluffy spiral-sheared starlight clouds (blending sheared filaments with cloudy billow texture).
          const filCoarse = spiralFbm(psi, logR, 2.2, 2.8, 2.3, -4.1);
          const filFine = spiralFbm(psi + .4, logR, 4.1, 4.6, -5.8, 3.4);
          const starClouds = .26 + 1.08 * Math.pow(filCoarse * .42 + filFine * .26 + nCloud * .20 + nBillow * .12, 1.12);

          // Dramatic branching dark cocoa-charcoal dust lanes tucked inside the spiral arms.
          const dustZone = smoothstep(.11, .25, r) * (1 - smoothstep(.72, .96, r));
          const dField1 = spiralFbm(psi + .65, logR, 2.7, 3.4, 9.2, -2.7);
          const dField2 = spiralFbm(psi + 1.40, logR, 4.8, 5.2, -3.4, 8.1);
          const dInner = Math.pow(.5 + .5 * Math.cos(2 * psi + 1.38 + (dField1 - .5) * 1.55), 2.1);
          const dSpur = Math.pow(Math.max(0, 1 - Math.abs((dField2 * .68 + nCloud * .32) * 2 - 1) * 2.1), 2.0);
          const dustAmt = dustZone * Math.min(1, (dInner * (.42 + .78 * dField1) + dSpur * .56) * (.55 + .75 * nCloud));
          const dustTrans = 1 - .86 * dustAmt;

          // Bright sweeping disk envelope fading gently at the outer rim.
          const rimFade = (1 - smoothstep(.58, .995, r)) * Math.pow(Math.max(0, 1 - r), .38);
          const diskEnv = Math.exp(-r * .56) * rimFade;
          const nucleus = Math.exp(-r * r * 190);
          const bulge = Math.exp(-r * 6.4) * .72 + Math.exp(-r * 15.0) * .42;

          // Luminous bright star-forming arcs (silvery-white / ice-blue puffs along the main sweeping arms).
          const cloudPuff = smoothstep(.34, .74, filCoarse * .45 + nCloud * .35 + nBillow * .20);
          const brightArc = smoothstep(.24, .62, r) * rimFade * Math.pow(arm2, 2.0) * cloudPuff * dustTrans;
          const diskLight = diskEnv * (.10 + 1.02 * armRidge * starClouds) * dustTrans;

          // Photographic Hubble palette: warm cream-peach bulge -> warm dusty taupe-brown inner arms -> bright pearly silver-blue outer arms.
          const coolT = smoothstep(.24, .56, r);
          const outerT = smoothstep(.52, .94, r);
          const idx = (py * gSize + px) * 4;

          // Dark theme
          const dwCore = (nucleus * .96 + bulge * .74) * gain;
          const dwArm = (diskLight * .86 + brightArc * .64) * gain;
          const dwDust = dustAmt * diskEnv * .58;
          const dAlpha = Math.min(1, dwCore + dwArm + dwDust);
          if (dAlpha > .003) {
            const warmR = 216 - 26 * dustAmt, warmG = 190 - 32 * dustAmt, warmB = 168 - 30 * dustAmt;
            const coolR = 164 - 28 * outerT, coolG = 182 - 24 * outerT, coolB = 214 - 16 * outerT;
            const armR = warmR * (1 - coolT) + coolR * coolT;
            const armG = warmG * (1 - coolT) + coolG * coolT;
            const armB = warmB * (1 - coolT) + coolB * coolT;
            const coreR = 255 * nucleus + 238 * (1 - nucleus);
            const coreG = 249 * nucleus + 214 * (1 - nucleus);
            const coreB = 242 * nucleus + 192 * (1 - nucleus);
            const arcW = brightArc * .64 * gain;
            const wSum = dwCore + dwArm + dwDust;
            const rCol = (dwCore * coreR + (dwArm - arcW) * armR + arcW * 226 + dwDust * 34) / wSum;
            const gCol = (dwCore * coreG + (dwArm - arcW) * armG + arcW * 235 + dwDust * 25) / wSum;
            const bCol = (dwCore * coreB + (dwArm - arcW) * armB + arcW * 250 + dwDust * 22) / wSum;
            dImg.data[idx] = Math.max(0, Math.min(255, Math.round(rCol)));
            dImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(gCol)));
            dImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(bCol)));
            dImg.data[idx + 3] = Math.round(dAlpha * 255);
          }

          // Light theme (Porcelain Observatory mineral ink: warm antique sepia core + misty slate-blue spiral arms)
          const lwCore = (nucleus * .42 + bulge * .36) * gain;
          const lwArm = (diskLight * .60 + brightArc * .36) * gain;
          const lSum = lwCore + lwArm;
          if (lSum > .003) {
            const lArmR = 122 * (1 - coolT) + 60 * coolT;
            const lArmG = 94 * (1 - coolT) + 84 * coolT;
            const lArmB = 74 * (1 - coolT) + 134 * coolT;
            lImg.data[idx] = Math.round((lwCore * 110 + lwArm * lArmR) / lSum);
            lImg.data[idx + 1] = Math.round((lwCore * 82 + lwArm * lArmG) / lSum);
            lImg.data[idx + 2] = Math.round((lwCore * 62 + lwArm * lArmB) / lSum);
            lImg.data[idx + 3] = Math.round(Math.min(.78, 1 - Math.exp(-lSum * 1.3)) * 255);
          }
        }
      }
      gdCtx.putImageData(dImg, 0, 0);
      glgCtx.putImageData(lImg, 0, 0);

      // Sprinkle fine crisp starlight pinpoints along the arms and outer halo.
      let seed = spec.seed ?? 812493;
      const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < 140; i++) {
        const crisp = i < 28;
        const onArm = i < 112;
        const armIdx = i % 2;
        const r = onArm ? (.16 + Math.pow(next(), .76) * .74) : (.54 + next() * .42);
        const baseA = twist * Math.log(r + .068) + armIdx * Math.PI;
        const spread = crisp ? .34 : .52;
        const a = onArm ? (baseA + (next() - .5) * spread) : (next() * tau);
        const sx = half + Math.cos(a) * r * half;
        const sy = half + Math.sin(a) * r * half;

        const warm = r < .38 || (!onArm && next() < .22);
        const tint = warm ? "255 234 206" : "206 228 255";
        const haloR = crisp ? (1.15 + next() * .45) : (.75 + next() * .60);
        const alpha = crisp ? (.72 + next() * .24) : (.34 + next() * .38);

        const dg = gdCtx.createRadialGradient(sx, sy, 0, sx, sy, haloR);
        dg.addColorStop(0, `rgb(255 254 255 / ${Math.min(1, alpha).toFixed(2)})`);
        dg.addColorStop(.38, `rgb(${tint} / ${(alpha * .52).toFixed(2)})`);
        dg.addColorStop(1, `rgb(${tint} / 0)`);
        gdCtx.fillStyle = dg;
        gdCtx.beginPath();
        gdCtx.arc(sx, sy, haloR, 0, tau);
        gdCtx.fill();

        if (crisp) {
          gdCtx.fillStyle = `rgb(255 254 255 / ${Math.min(1, alpha * 1.05).toFixed(2)})`;
          gdCtx.beginPath();
          gdCtx.arc(sx, sy, .42 + next() * .18, 0, tau);
          gdCtx.fill();
        }

        if (crisp || i < 84) {
          const lTint = warm ? "118 84 58" : "52 78 132";
          const lAlpha = alpha * (crisp ? .52 : .38);
          const lg = glgCtx.createRadialGradient(sx, sy, 0, sx, sy, haloR * .80);
          lg.addColorStop(0, `rgb(${lTint} / ${lAlpha.toFixed(2)})`);
          lg.addColorStop(1, `rgb(${lTint} / 0)`);
          glgCtx.fillStyle = lg;
          glgCtx.beginPath();
          glgCtx.arc(sx, sy, haloR * .80, 0, tau);
          glgCtx.fill();
        }
      }

      // Dense ultra-fine sparkling star dust radiating outward from the luminous core along the arms and disk.
      for (let i = 0; i < 360; i++) {
        const radial = Math.pow(next(), 1.38);
        const r = .04 + radial * .90;
        const followArm = i % 10 < 7;
        const armIdx = i % 2;
        const baseA = twist * Math.log(r + .068) + armIdx * Math.PI;
        const scatter = .34 + (1 - radial) * .95;
        const a = followArm ? (baseA + (next() - .5) * scatter) : (next() * tau);
        const sx = half + Math.cos(a) * r * half;
        const sy = half + Math.sin(a) * r * half;

        const dustR = .32 + Math.pow(next(), 1.9) * .46;
        const fadeOut = 1 - Math.pow(r, 1.9) * .55;
        const dAlpha = (.24 + next() * .56) * fadeOut;
        const warmDust = r < .36 || next() < .25;
        const dRgb = r < .22 ? "255 248 232" : (warmDust ? "255 236 210" : "216 234 255");

        const ddg = gdCtx.createRadialGradient(sx, sy, 0, sx, sy, dustR * 1.75);
        ddg.addColorStop(0, `rgb(255 253 255 / ${Math.min(1, dAlpha).toFixed(2)})`);
        ddg.addColorStop(.45, `rgb(${dRgb} / ${(dAlpha * .48).toFixed(2)})`);
        ddg.addColorStop(1, `rgb(${dRgb} / 0)`);
        gdCtx.fillStyle = ddg;
        gdCtx.beginPath();
        gdCtx.arc(sx, sy, dustR * 1.75, 0, tau);
        gdCtx.fill();

        if (i < 180) {
          const lRgb = warmDust ? "122 88 60" : "58 84 136";
          const lAlpha = dAlpha * .42;
          glgCtx.fillStyle = `rgb(${lRgb} / ${lAlpha.toFixed(2)})`;
          glgCtx.beginPath();
          glgCtx.arc(sx, sy, dustR * .80, 0, tau);
          glgCtx.fill();
        }
      }
    }
    return { ...spec, dark, light };
  }

  const galaxies = [
    // Lower-left (8 o'clock) grand-design warm-core / silver-blue spiral galaxy with braided dust lanes
    bakeGrandSpiralGalaxy({
      u: .13, v: .83, radius: .06875, tilt: .60, squash: 2.2, spin: -.07, phase: .55,
      twist: 3.15, gain: 1.08
    }),
    // Mid-right (3 o'clock on desktop, upper-right on portrait mobile) grand-design spiral galaxy
    bakeGrandSpiralGalaxy({
      u: .86, v: .50, pv: .17, radius: .056, tilt: -.34, squash: 2.25, spin: .065, phase: 2.1,
      twist: -3.25, gain: 1.02, noiseSeed: 73.1, seed: 394817
    }),
    // Upper-left (11 o'clock) small distant grand-design spiral galaxy for subtle asymmetric depth
    bakeGrandSpiralGalaxy({
      u: .45, v: .10, pu: .44, pv: .10, radius: .038, tilt: 0, squash: 2.65, spin: .045, phase: 1.15,
      twist: -3.4, gain: .74, size: 200, noiseSeed: 129.4, seed: 641209
    })
  ];

  return { dark: darkCache, light: lightCache, galaxies };
}
