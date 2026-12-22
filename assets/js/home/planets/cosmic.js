import { TAU as tau } from "../catalog.js";
import { createFullscreenQuadProgram } from "../webgl-utils.js";

// Real-time 3D WebGL evaporating hot Jupiter (WASP-107b style) with unified curved volumetric aurora-smoke gas tail.
function createEvaporatingPlanet() {
  const glW = 400, glH = 212;

  function createWebGL() {
        const fsSrc = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
      varying vec2 vUv;
      uniform float uTime;
      uniform float uTailLen;
      uniform float uMidOff;
      uniform float uLightTheme;
      uniform float uShowTail;
      uniform vec2 uLightXY;

      float hash2(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(1.62, 1.18, -1.18, 1.62);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p + vec2(7.3, -4.1);
          a *= 0.5;
        }
        return v;
      }

      float ridge2(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        float w = 1.0;
        mat2 rot = mat2(1.66, 1.16, -1.16, 1.66);
        for (int i = 0; i < 4; i++) {
          float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
          n = n * n * w;
          w = clamp(n * 1.9, 0.0, 1.0);
          v += n * a;
          p = rot * p + vec2(5.7, -3.9);
          a *= 0.5;
        }
        return v;
      }

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(11.3, -6.9, 4.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Quad spans 10.0 x 5.3 planet radii; planet center sits at (sx=0, sy=0).
        float sx = -1.55 + vUv.x * 10.0;
        float sy = -2.65 + vUv.y * 5.3 + uMidOff * 0.42;

        float r2 = sx * sx + sy * sy;
        float d = sqrt(r2);

        vec3 outCol = vec3(0.0);
        float outAlpha = 0.0;
        float wispCyan = 0.0;
        float wispViolet = 0.0;
        float fineStrands = 0.0;

        if (uShowTail > 0.5) {
          // Parabolic centerline following the curved elliptical orbit chord (0,0) -> (uTailLen/2, uMidOff) -> (uTailLen, 0).
          float sc = clamp(sx, 0.0, uTailLen);
          float uArc = sc / max(uTailLen, 0.5);
          float yCurve = 4.0 * uMidOff * uArc * (1.0 - uArc) + min(sx, 0.0) * (4.0 * uMidOff / max(uTailLen, 0.5));
          float slope = (4.0 * uMidOff / max(uTailLen, 0.5)) * (1.0 - 2.0 * uArc);
          float invSlope = inversesqrt(1.0 + slope * slope);
          float tx = sx;
          float ty = (sy - yCurve) * invSlope;

          // Volumetric turbulent cyan-violet aurora-smoke plume tapering smoothly to a pointed wispy tip.
          float uTail = clamp((tx + 0.42) / (uTailLen + 0.42), 0.0, 1.0);
          float taper = mix(1.08, 0.14, pow(max(uTail, 0.0001), 0.85));
          float yNorm = ty / taper;
          float flowTaper = mix(1.06, 0.46, uTail);
          float yConverge = ty / flowTaper;

          // Smooth potential-flow deflection around the planet's limbs (continuous through y=0).
          float lArg = (tx + 0.04) / 0.95;
          float limbWrap = exp(-lArg * lArg);
          float smoothSign = yConverge * inversesqrt(yConverge * yConverge + 0.14);
          float yFlow = yConverge - smoothSign * 0.15 * limbWrap * exp(-abs(yConverge) * 1.35);

          vec2 fp = vec2(tx * 0.46 - uTime * 0.62, yFlow * 1.42);
          vec2 q = vec2(
            fbm2(fp * 1.12 + vec2(1.7, 3.2)) - 0.5,
            fbm2(fp * 1.12 + vec2(-2.4, 5.1)) - 0.5
          );
          vec2 r = vec2(
            fbm2(fp * 2.02 + q * 1.90 + vec2(-uTime * 0.18, 4.3)) - 0.5,
            fbm2(fp * 2.02 + q * 1.90 + vec2(3.1, -1.9 - uTime * 0.14)) - 0.5
          );

          // Organic tapered silhouette narrowing cleanly to a pointed, feathery smoky tip.
          float edgeWarp = (q.x * 0.44 + r.y * 0.34) * (0.28 + 0.52 * uTail);
          float radialEnv = 1.0 - smoothstep(0.24, 1.16, abs(yNorm + edgeWarp));
          float startLine = -0.72 + 0.42 * exp(-ty * ty * 2.2);
          float headIn = smoothstep(startLine, startLine + 0.68, tx);
          float tipNoise = (fbm2(vec2(fp.x * 1.5 + 8.1, fp.y * 2.1 - 3.4)) - 0.5) * 0.28;
          float tailFade = clamp(1.0 - smoothstep(0.28, 0.99 + tipNoise, uTail), 0.0, 1.0);
          float tailOut = pow(max(tailFade, 0.0001), 1.15) * step(0.0001, tailFade);
          float boxFade = smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(0.90, 1.0, vUv.x))
            * smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
          float env = radialEnv * headIn * tailOut * boxFade;

          float ridgeA = ridge2(vec2(fp.x * 1.32, fp.y * 2.30) + r * 1.60);
          float ridgeB = ridge2(vec2(fp.x * 1.12 + 6.4 - uTime * 0.12, fp.y * 2.05 - 2.8) + vec2(-r.y, r.x) * 1.50);
          float fine = ridge2(vec2(fp.x * 2.50 - 3.2, fp.y * 4.05 + 7.1) + r * 1.95);
          float mistN = fbm2(vec2(fp.x * 0.92 + 2.1, fp.y * 1.32 - 1.4) + q * 1.25);

          wispCyan = pow(max(clamp(ridgeA, 0.0, 1.0), 0.0001), 2.15) * (0.68 + 0.58 * fine);
          wispViolet = pow(max(clamp(ridgeB, 0.0, 1.0), 0.0001), 2.05) * (0.62 + 0.56 * mistN);
          fineStrands = pow(max(clamp(fine, 0.0, 1.0), 0.0001), 2.90);
          float mist = smoothstep(0.20, 0.82, mistN) * 0.46;

          float lbArg = (abs(yNorm) - 0.70) / 0.42;
          float limbBoost = 0.84 + 0.48 * exp(-lbArg * lbArg) * (1.0 - uTail * 0.50);

          float dCyan = (wispCyan * 1.22 + fineStrands * 0.52 + mist * 0.45) * env * limbBoost;
          float dViolet = (wispViolet * 1.18 + fineStrands * 0.34 + mist * 0.56) * env * (0.78 + 0.48 * smoothstep(0.06, 0.62, uTail));
          float coreVal = clamp(wispCyan * wispViolet * 2.7 + fineStrands * wispCyan * 1.1, 0.0, 1.0);
          float dCore = pow(max(coreVal, 0.0001), 1.30) * step(0.0001, coreVal) * env;

          // Dark-theme luminous plasma vs Light-theme rich translucent watercolor-ink smoke.
          vec3 darkCol = vec3(0.22, 0.92, 1.00) * dCyan + vec3(0.72, 0.38, 1.00) * dViolet + vec3(0.88, 0.95, 1.00) * dCore;
          float darkA = clamp(max(dCyan * 0.82 + dViolet * 0.78 + dCore * 0.68, max(darkCol.r, max(darkCol.g, darkCol.b)) * 0.92), 0.0, 0.96);

          float lightA = clamp((dCyan * 0.88 + dViolet * 0.86 + dCore * 0.55) * 0.92, 0.0, 0.88);
          vec3 lightInk = (vec3(0.05, 0.48, 0.70) * dCyan + vec3(0.42, 0.18, 0.78) * dViolet + vec3(0.24, 0.44, 0.86) * dCore) / (dCyan + dViolet + dCore + 0.0001);
          vec3 lightCol = lightInk * lightA;

          outCol = mix(darkCol, lightCol, uLightTheme);
          outAlpha = mix(darkA, lightA, uLightTheme);
        }

        // Soft escaping-atmosphere halo tightly hugging the planet.
        float hDist = max(d - 0.97, 0.0) / 0.25;
        float haloBias = mix(0.62, 0.30 + 0.70 * smoothstep(-0.4, 0.9, sx / max(d, 0.001)), uShowTail);
        float halo = exp(-hDist * hDist) * mix(0.34, 0.26, uLightTheme) * haloBias;
        vec3 haloCol = mix(vec3(0.26, 0.86, 1.00), vec3(0.08, 0.48, 0.72), uLightTheme) * halo;
        outCol += haloCol;
        outAlpha = clamp(outAlpha + halo * (1.0 - outAlpha), 0.0, 1.0);

        // 3D rotating hot Jupiter sphere centered at (0, 0) with radius 1.
        float sphereAlpha = 1.0 - smoothstep(0.965, 1.015, d);
        if (sphereAlpha > 0.001) {
          float z = sqrt(max(1.0 - min(r2, 0.9999), 0.0));
          vec3 n = normalize(vec3(sx, sy, z));

          // Slight axial tilt (~18 deg) for dramatic swirling storm bands.
          float cT = 0.951, sT = 0.309;
          vec3 q3 = vec3(n.x * cT - n.y * sT, n.x * sT + n.y * cT, n.z);
          float lat = q3.y;
          float lon = atan(q3.z, q3.x) - uTime * (0.275 + 0.07 * cos(lat * 3.14159));
          vec3 sp = vec3(cos(lon), lat * 1.35, sin(lon));

          float w1 = fbm3(sp * 2.5 + vec3(0.0, lat * 4.2, 0.0));
          float w2 = fbm3(sp * 5.2 + vec3(w1 * 1.45, lat * 7.8 - 1.3, -w1 * 1.25));
          float band = 0.5 + 0.5 * sin(lat * 11.5 + (w1 - 0.5) * 3.0 + (w2 - 0.5) * 1.1);
          float fineB = 0.5 + 0.5 * sin(lat * 23.0 + (w2 - 0.5) * 2.6);

          vec3 indigo = vec3(0.10, 0.07, 0.24);
          vec3 violet = vec3(0.36, 0.24, 0.54);
          vec3 silver = vec3(0.88, 0.82, 0.96);
          vec3 albedo = mix(indigo, violet, smoothstep(0.18, 0.82, band));
          albedo = mix(albedo, silver, smoothstep(0.54, 0.94, band * 0.72 + fineB * 0.28) * 0.80);

          // Thin, sharp glowing molten amber-gold atmospheric heat veins.
          float rCrack = 1.0 - abs(w2 * 2.0 - 1.0);
          float crack = pow(max((rCrack - 0.72) / 0.28, 0.0001), 2.6) * step(0.72, rCrack) * smoothstep(0.32, 0.72, w1);
          float pulse = 0.86 + 0.14 * sin(uTime * 3.0 + lon * 3.0);
          vec3 lava = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.86, 0.38), smoothstep(0.22, 0.82, crack)) * crack * 2.1 * pulse;

          // Screen-anchored upper-left sunlight + pearly crescent rim + trailing cyan-violet plasma sheath.
          vec3 L = normalize(vec3(uLightXY, 0.66));
          float wrapDiff = smoothstep(-0.24, 0.90, dot(n, L));
          float ndv = max(n.z, 0.0);
          float limb = pow(max(ndv, 0.0001), 0.26);
          float fres = pow(max(1.0 - ndv, 0.0001), 2.6);
          float tailRim = smoothstep(-0.15, 0.88, n.x);

          vec3 lit = albedo * (vec3(0.11, 0.08, 0.20) + vec3(1.15, 1.06, 1.12) * wrapDiff * limb)
            + lava * (0.65 + 0.55 * (1.0 - wrapDiff))
            + vec3(0.96, 0.90, 1.00) * pow(max(1.0 - ndv, 0.0001), 3.2) * wrapDiff * 0.75
            + vec3(0.32, 0.78, 1.00) * fres * (0.18 + 0.85 * tailRim);

          outCol = lit * sphereAlpha + outCol * (1.0 - sphereAlpha);
          outAlpha = sphereAlpha + outAlpha * (1.0 - sphereAlpha);

          // Translucent gossamer smoke veil peeling directly across the dark trailing hemisphere.
          if (uShowTail > 0.5) {
            float frontMask = smoothstep(-0.38, 0.78, sx) * (0.48 + 0.52 * smoothstep(0.22, 0.98, d)) * sphereAlpha;
            float fCyan = (wispCyan * 1.15 + fineStrands * 0.55) * frontMask * 0.95;
            float fViolet = (wispViolet * 1.05 + fineStrands * 0.32) * frontMask * 0.90;
            vec3 darkVeil = outCol + vec3(0.24, 0.92, 1.00) * fCyan + vec3(0.72, 0.42, 1.00) * fViolet;
            float fa = clamp((fCyan + fViolet) * 0.45, 0.0, 0.55);
            vec3 lightVeil = mix(outCol, vec3(0.22, 0.54, 0.82), fa);
            outCol = mix(darkVeil, lightVeil, uLightTheme);
          }
        }

        outCol = clamp(outCol, 0.0, 1.0);
        outAlpha = clamp(max(outAlpha, max(outCol.r, max(outCol.g, outCol.b))), 0.0, 1.0);
        gl_FragColor = vec4(outCol, outAlpha);
      }
    `;

    const quad = createFullscreenQuadProgram(glW, fsSrc, { height: glH, normalizedUv: true });
    if (!quad) return null;
    const { canvas, gl, prog } = quad;

    const timeLoc = gl.getUniformLocation(prog, "uTime");
    const tailLenLoc = gl.getUniformLocation(prog, "uTailLen");
    const midOffLoc = gl.getUniformLocation(prog, "uMidOff");
    const lightThemeLoc = gl.getUniformLocation(prog, "uLightTheme");
    const showTailLoc = gl.getUniformLocation(prog, "uShowTail");
    const lightXYLoc = gl.getUniformLocation(prog, "uLightXY");
    return {
      canvas,
      update(t, tailLen, midOff, lightTheme, showTail, lx, ly) {
        gl.useProgram(prog);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(timeLoc, t);
        gl.uniform1f(tailLenLoc, tailLen);
        gl.uniform1f(midOffLoc, midOff);
        gl.uniform1f(lightThemeLoc, lightTheme ? 1.0 : 0.0);
        gl.uniform1f(showTailLoc, showTail ? 1.0 : 0.0);
        gl.uniform2f(lightXYLoc, lx, ly);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  const glEngine = createWebGL();
  let lastT = NaN, lastMid = NaN, lastLen = NaN, lastTheme = null, lastAngle = NaN, lastShowTail = null;
  return {
    hasWebGL: Boolean(glEngine),
    draw(targetCtx, headX, headY, radius, time, chordAngle, tailLenR, midOffR, lightTheme, showTail = true) {
      if (radius <= 1) return;
      const clampedLen = Math.max(4.2, Math.min(7.3, tailLenR));
      const clampedMid = Math.max(-1.35, Math.min(1.35, midOffR));
      if (glEngine) {
        if (
          time !== lastT ||
          lightTheme !== lastTheme ||
          showTail !== lastShowTail ||
          Math.abs(clampedMid - lastMid) > 0.005 ||
          Math.abs(clampedLen - lastLen) > 0.01 ||
          Math.abs(chordAngle - lastAngle) > 0.005
        ) {
          // Rotate fixed screen upper-left sunlight (-0.60, -0.44 in Canvas 2D) into shader local frame.
          const ux = Math.cos(chordAngle), uy = Math.sin(chordAngle);
          const lx = -0.60 * ux - 0.44 * uy;
          const ly = -0.60 * uy + 0.44 * ux;
          glEngine.update(time, clampedLen, clampedMid, lightTheme, showTail, lx, ly);
          lastT = time;
          lastMid = clampedMid;
          lastLen = clampedLen;
          lastTheme = lightTheme;
          lastAngle = chordAngle;
          lastShowTail = showTail;
        }
        const dw = 10.0 * radius;
        const dh = 5.3 * radius;
        const dx = -1.55 * radius;
        const dy = -(2.65 + clampedMid * 0.42) * radius;
        targetCtx.save();
        targetCtx.translate(headX, headY);
        targetCtx.rotate(chordAngle);
        targetCtx.globalAlpha = 1;
        targetCtx.imageSmoothingEnabled = true;
        targetCtx.drawImage(glEngine.canvas, dx, dy, dw, dh);
        targetCtx.restore();
        return;
      }
      // Crisp 2D fallback sphere + soft plume if WebGL is unavailable.
      targetCtx.save();
      targetCtx.translate(headX, headY);
      targetCtx.rotate(chordAngle);
      if (showTail) {
        const plume = targetCtx.createLinearGradient(0, 0, clampedLen * radius, 0);
        plume.addColorStop(0, lightTheme ? "rgba(24, 128, 174, 0.48)" : "rgba(74, 224, 255, 0.55)");
        plume.addColorStop(.55, lightTheme ? "rgba(108, 56, 194, 0.24)" : "rgba(166, 108, 255, 0.30)");
        plume.addColorStop(1, "rgba(166, 108, 255, 0)");
        targetCtx.fillStyle = plume;
        targetCtx.beginPath();
        targetCtx.ellipse(clampedLen * radius * .45, -clampedMid * radius * .35, clampedLen * radius * .55, radius * 1.15, 0, 0, tau);
        targetCtx.fill();
      }
      const g = targetCtx.createRadialGradient(-radius * .32, -radius * .32, radius * .08, 0, 0, radius);
      g.addColorStop(0, lightTheme ? "#c4b6ea" : "#ebe4ff");
      g.addColorStop(.45, lightTheme ? "#563b8e" : "#5e4296");
      g.addColorStop(.82, "#241646");
      g.addColorStop(1, lightTheme ? "#22789a" : "#3ad8ff");
      targetCtx.fillStyle = g;
      targetCtx.beginPath();
      targetCtx.arc(0, 0, radius, 0, tau);
      targetCtx.fill();
      targetCtx.restore();
    },
    blitPortrait(targetCanvas, time) {
      if (!targetCanvas) return;
      const pCtx = targetCanvas.getContext("2d");
      if (!pCtx) return;
      const w = targetCanvas.width, h = targetCanvas.height;
      pCtx.clearRect(0, 0, w, h);
      this.draw(pCtx, w * .5, h * .5, w * .355, time, 0, 5.0, 0, false, false);
    }
  };
}

// Real-time 3D WebGL Cracked Lava World (Ignis-55e) with sculptural charcoal-basalt continents, volcanic craters & razor-sharp magma rifts.
function createLavaPlanet() {
  const glSize = 192;

  function createWebGL() {
        const fsSrc = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
      varying vec2 vUv;
      uniform float uTime;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      vec3 hash3v(vec3 p) {
        return vec3(
          hash3(p),
          hash3(p + vec3(19.1, 7.3, 31.7)),
          hash3(p + vec3(41.3, 53.9, 11.2))
        );
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(11.3, -6.9, 4.7);
          a *= 0.5;
        }
        return v;
      }

      float ridge3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        float w = 1.0;
        for (int i = 0; i < 4; i++) {
          float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
          n = n * n * w;
          w = clamp(n * 1.85, 0.0, 1.0);
          v += n * a;
          p = p * 2.08 + vec3(7.1, -4.3, 5.9);
          a *= 0.5;
        }
        return v;
      }

      // 3D Voronoi volcanic tectonic plates: returns (edge F2-F1, tripleJunction F3-F1, d1, seed1) + outV1.
      vec4 voronoiPlates(vec3 q, float scale, out vec3 outV1) {
        vec3 p = q * scale;
        vec3 ip = floor(p);
        vec3 fp = fract(p);
        float d1 = 9.0, d2 = 9.0, d3 = 9.0;
        float seed1 = 0.0;
        outV1 = vec3(0.0);
        for (int dz = -1; dz <= 1; dz++) {
          for (int dy = -1; dy <= 1; dy++) {
            for (int dx = -1; dx <= 1; dx++) {
              vec3 off = vec3(float(dx), float(dy), float(dz));
              vec3 h = hash3v(ip + off);
              vec3 r = off + h - fp;
              float d = length(r);
              if (d < d1) {
                d3 = d2; d2 = d1; d1 = d;
                seed1 = h.x;
                outV1 = r;
              } else if (d < d2) {
                d3 = d2; d2 = d;
              } else if (d < d3) {
                d3 = d;
              }
            }
          }
        }
        return vec4(d2 - d1, d3 - d1, d1, seed1);
      }

      void main() {
        const float R = 0.80;
        vec2 p = vUv / R;
        float r2 = dot(p, p);
        float d = sqrt(r2);

        // Tight smoldering amber-crimson atmospheric limb halo.
        float hArg = max(d - 0.97, 0.0) / 0.11;
        float halo = exp(-hArg * hArg) * 0.30;
        vec3 outCol = vec3(0.90, 0.30, 0.08) * halo;
        float outAlpha = halo;

        float sphereAlpha = 1.0 - smoothstep(0.965, 1.015, d);
        if (sphereAlpha > 0.001) {
          float z = sqrt(max(1.0 - min(r2, 0.9999), 0.0));
          vec3 n0 = normalize(vec3(p.x, p.y, z));

          // Slight axial tilt (~15 deg) + steady slow volcanic rotation.
          float cT = 0.9659, sT = 0.2588;
          vec3 qt = vec3(n0.x * cT - n0.y * sT, n0.x * sT + n0.y * cT, n0.z);
          float spin = uTime * 0.19;
          float cs = cos(spin), ss = sin(spin);
          vec3 q = vec3(qt.x * cs - qt.z * ss, qt.y, qt.x * ss + qt.z * cs);

          // Fine jagged domain warp for natural branching lightning-like tectonic cracks.
          float w1 = fbm3(q * 3.0 + vec3(2.1, -4.7, 1.8));
          float w2 = fbm3(q * 3.0 + vec3(-3.9, 2.5, -5.1));
          float wFine = fbm3(q * 9.0 + vec3(w1 * 1.8, w2 * 1.8, -w1 * 1.4));
          vec3 qw = q + vec3(
            (w1 - 0.5) * 0.30 + (wFine - 0.5) * 0.075,
            (w2 - 0.5) * 0.30 - (wFine - 0.5) * 0.075,
            (w1 - w2) * 0.22 + (wFine - 0.5) * 0.05
          );

          // Large sculptural basalt continents (scale 1.88) + sparse secondary hairline veins near major rifts.
          vec3 vBig, vSub, vCrat;
          vec4 pBig = voronoiPlates(qw, 1.88, vBig);
          vec4 pSub = voronoiPlates(qw + vec3(4.7, -2.9, 1.6), 4.6, vSub);

          float mainW = 0.015 + 0.020 * smoothstep(0.35, 0.85, w1);
          float mArg = max(pBig.x / mainW, 0.0001);
          float mainCore = exp(-pow(mArg, 1.85));
          float mgArg = max(pBig.x / (mainW * 3.4), 0.0001);
          float mainGlow = exp(-pow(mgArg, 1.35)) * 0.42;

          float jArg = max(pBig.y / 0.14, 0.0001);
          float nexus = exp(-pow(jArg, 2.2)) * smoothstep(0.35, 0.78, w2) * 0.95;

          float nearRift = 1.0 - smoothstep(0.06, 0.36, pBig.x);
          float sArg = max(pSub.x / 0.018, 0.0001);
          float subCore = exp(-pow(sArg, 1.8)) * (0.14 + 0.76 * nearRift) * smoothstep(0.32, 0.75, wFine);

          // Sculptural volcanic impact craters with crisp sunlit rims & rare pinpoint caldera glow.
          vec4 cVor = voronoiPlates(q, 3.1, vCrat);
          float cRad = 0.22 + 0.16 * fract(cVor.w * 8.71);
          vec3 cGrad = vec3(0.0);
          float cBowl = 0.0;
          float calderaGlow = 0.0;
          if (cVor.w > 0.56 && cVor.z < cRad * 1.32 && cVor.z > 0.0001) {
            float u = cVor.z / cRad;
            float dBowl = (u < 1.0) ? (2.0 * u * 0.65 * smoothstep(0.25, 0.95, u)) : 0.0;
            float rm = (u - 0.97) / 0.12;
            float dRim = -2.0 * rm * exp(-rm * rm) * (0.32 / 0.12);
            float slope = (dBowl + dRim) * (1.0 - smoothstep(1.10, 1.32, u));
            cGrad = (-vCrat / cVor.z) * slope;
            cBowl = (u < 1.0) ? (1.0 - smoothstep(0.75, 1.0, u)) : 0.0;
            if (cVor.w > 0.76) {
              float cu = max(u / 0.34, 0.0001);
              calderaGlow = exp(-pow(cu, 2.2)) * (0.45 + 0.55 * wFine) * 0.85;
            }
          }

          // Crisp ridged basalt mountain relief bump mapping.
          vec3 up = (abs(q.y) < 0.95) ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 tanV = normalize(cross(up, q));
          vec3 bitV = cross(q, tanV);
          float eps = 0.015;
          float h0 = ridge3(q * 7.2) * 0.65 + fbm3(q * 16.0) * 0.35;
          float hx = ridge3((q + tanV * eps) * 7.2) * 0.65 + fbm3((q + tanV * eps) * 16.0) * 0.35;
          float hy = ridge3((q + bitV * eps) * 7.2) * 0.65 + fbm3((q + bitV * eps) * 16.0) * 0.35;
          vec3 bq = normalize(q - cGrad * 0.22 - (tanV * (hx - h0) + bitV * (hy - h0)) * (0.048 / eps));
          vec3 bqt = vec3(bq.x * cs + bq.z * ss, bq.y, -bq.x * ss + bq.z * cs);
          vec3 n = normalize(vec3(bqt.x * cT + bqt.y * sT, -bqt.x * sT + bqt.y * cT, bqt.z));

          vec3 L = normalize(vec3(-0.72, 0.42, 0.56));
          float ndl = max(dot(n, L), 0.0);
          float dayMask = smoothstep(-0.18, 0.36, dot(n0, L));
          float ndv = max(n0.z, 0.0);
          float fres = pow(max(1.0 - ndv, 0.0001), 3.0);

          // High-contrast charcoal-basalt crust + subtle volcanic ash wisps.
          float rockBase = mix(0.11, 0.38, smoothstep(0.16, 0.84, h0)) * (1.0 - cBowl * 0.38);
          float litDiff = 0.065 + 1.18 * ndl * dayMask;
          vec3 rockCol = vec3(1.04, 0.96, 0.95) * rockBase * litDiff;
          float smoke = smoothstep(0.66, 0.88, fbm3(vec3(q.x * 6.5 - uTime * 0.05, q.y * 6.5, q.z * 6.5))) * 0.24 * (0.30 + 0.70 * dayMask);

          float pulse = 0.88 + 0.12 * sin(uTime * 2.1 + pBig.w * 10.0 + w1 * 5.0);
          float sharpMagma = clamp((mainCore * 1.15 + subCore * 0.82 + nexus + calderaGlow) * pulse, 0.0, 1.40);
          float spillGlow = clamp((mainGlow + nexus * 0.65 + subCore * 0.35 + calderaGlow * 0.50) * pulse, 0.0, 1.0);

          // Fiery crimson-orange bounce glow illuminating cliff edges next to molten fissures.
          rockCol += vec3(0.55, 0.14, 0.02) * spillGlow;

          // Razor-sharp blackbody magma core ramp: deep fiery red -> molten orange -> white-hot gold.
          vec3 magCol = mix(vec3(0.0), vec3(0.95, 0.24, 0.02), smoothstep(0.05, 0.38, sharpMagma));
          magCol = mix(magCol, vec3(1.00, 0.68, 0.14), smoothstep(0.36, 0.82, sharpMagma));
          magCol = mix(magCol, vec3(1.00, 0.96, 0.72), smoothstep(0.80, 1.25, sharpMagma));
          float nightBoost = 0.95 + 0.35 * (1.0 - dayMask);
          float rockMask = 1.0 - smoothstep(0.32, 0.78, sharpMagma);

          vec3 lit = mix(rockCol * rockMask + magCol * nightBoost, vec3(0.44, 0.38, 0.36) * dayMask, smoke)
            + vec3(0.86, 0.34, 0.14) * fres * (vec3(0.24, 0.20, 0.16) + vec3(0.36, 0.28, 0.24) * dayMask);

          outCol = lit * sphereAlpha + outCol * (1.0 - sphereAlpha);
          outAlpha = sphereAlpha + outAlpha * (1.0 - sphereAlpha);
        }

        outCol = clamp(outCol, 0.0, 1.0);
        outAlpha = clamp(max(outAlpha, max(outCol.r, max(outCol.g, outCol.b))), 0.0, 1.0);
        gl_FragColor = vec4(outCol, outAlpha);
      }
    `;

    const quad = createFullscreenQuadProgram(glSize, fsSrc);
    if (!quad) return null;
    const { canvas, gl, prog } = quad;

    const timeLoc = gl.getUniformLocation(prog, "uTime");
    return {
      canvas,
      update(t) {
        gl.useProgram(prog);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(timeLoc, t);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  const glEngine = createWebGL();
  let lastT = NaN;
  return {
    hasWebGL: Boolean(glEngine),
    draw(targetCtx, x, y, radius, time, lightTheme) {
      if (radius <= 1) return;
      if (glEngine) {
        if (time !== lastT) {
          glEngine.update(time);
          lastT = time;
        }
        const drawR = radius / .80;
        targetCtx.save();
        targetCtx.globalAlpha = 1;
        targetCtx.imageSmoothingEnabled = true;
        targetCtx.drawImage(glEngine.canvas, x - drawR, y - drawR, drawR * 2, drawR * 2);
        targetCtx.restore();
        return;
      }
      // Crisp 2D fallback sphere if WebGL is unavailable.
      targetCtx.save();
      targetCtx.globalAlpha = 1;
      const g = targetCtx.createRadialGradient(x - radius * .32, y - radius * .32, radius * .08, x, y, radius);
      g.addColorStop(0, "#5a4844");
      g.addColorStop(.52, "#24191a");
      g.addColorStop(.86, "#140b0c");
      g.addColorStop(1, lightTheme ? "#c4420e" : "#ff6414");
      targetCtx.fillStyle = g;
      targetCtx.beginPath();
      targetCtx.arc(x, y, radius, 0, tau);
      targetCtx.fill();
      targetCtx.restore();
    },
    blitPortrait(targetCanvas, time) {
      if (!targetCanvas) return;
      const pCtx = targetCanvas.getContext("2d");
      if (!pCtx) return;
      const w = targetCanvas.width, h = targetCanvas.height;
      pCtx.clearRect(0, 0, w, h);
      this.draw(pCtx, w * .5, h * .5, w * .355, time, false);
    }
  };
}

// Real-time 3D WebGL Ecumenopolis (Aurelia Prime — Coruscant style) with metallic day megacity & glowing golden/cyan night city-webs.
function createEcumenopolisPlanet() {
  const glSize = 160;

  function createWebGL() {
        const fsSrc = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
      varying vec2 vUv;
      uniform float uTime;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      vec3 hash3v(vec3 p) {
        return vec3(
          hash3(p),
          hash3(p + vec3(19.1, 7.3, 31.7)),
          hash3(p + vec3(41.3, 53.9, 11.2))
        );
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(11.3, -6.9, 4.7);
          a *= 0.5;
        }
        return v;
      }

      vec4 cityVoronoi(vec3 q, float scale, out vec3 outV1) {
        vec3 p = q * scale;
        vec3 ip = floor(p);
        vec3 fp = fract(p);
        float d1 = 9.0, d2 = 9.0;
        float seed = 0.0;
        outV1 = vec3(0.0);
        for (int dz = -1; dz <= 1; dz++) {
          for (int dy = -1; dy <= 1; dy++) {
            for (int dx = -1; dx <= 1; dx++) {
              vec3 off = vec3(float(dx), float(dy), float(dz));
              vec3 h = hash3v(ip + off);
              vec3 r = off + h - fp;
              float d = length(r);
              if (d < d1) {
                d2 = d1; d1 = d; seed = h.x; outV1 = r;
              } else if (d < d2) {
                d2 = d;
              }
            }
          }
        }
        return vec4(d1, d2 - d1, seed, 0.0);
      }

      void main() {
        const float R = 0.80;
        vec2 p = vUv / R;
        float r2 = dot(p, p);
        float d = sqrt(r2);

        float hArg = max(d - 0.97, 0.0) / 0.14;
        float halo = exp(-hArg * hArg) * 0.28;
        vec3 outCol = vec3(0.46, 0.74, 1.00) * halo;
        float outAlpha = halo;

        float sa = 1.0 - smoothstep(0.965, 1.015, d);
        if (sa > 0.001) {
          float z = sqrt(max(1.0 - min(r2, 0.9999), 0.0));
          vec3 n0 = normalize(vec3(p.x, p.y, z));

          float cT = 0.9659, sT = 0.2588;
          vec3 qt = vec3(n0.x * cT - n0.y * sT, n0.x * sT + n0.y * cT, n0.z);
          float spin = uTime * 0.36;
          float cs = cos(spin), ss = sin(spin);
          vec3 q = vec3(qt.x * cs - qt.z * ss, qt.y, qt.x * ss + qt.z * cs);

          vec3 cvV1;
          vec4 cv = cityVoronoi(q, 2.05, cvV1);
          float ringWave = 0.5 + 0.5 * sin(cv.x * 42.0);
          float ringFine = 0.5 + 0.5 * sin(cv.x * 96.0);
          float hubAng = atan(cvV1.y + cvV1.z * 0.5, cvV1.x - cvV1.z * 0.35);
          float spokes = 0.5 + 0.5 * cos(hubAng * (10.0 + floor(cv.z * 6.0) * 2.0));

          float lat = asin(clamp(q.y, -1.0, 1.0));
          float lon = atan(q.z, q.x);
          float g1 = max(abs(sin(lat * 40.0)), abs(sin(lon * 40.0 * max(cos(lat), 0.2))));
          float greeble = hash3(floor(q * 32.0));
          float density = fbm3(q * 3.4 + vec3(1.2, -2.8, 3.4));
          float sectorTone = smoothstep(0.26, 0.74, density);

          float streetLine = smoothstep(0.82, 0.97, ringWave) * 0.75 + smoothstep(0.86, 0.99, spokes) * 0.60;
          float hubCore = exp(-cv.x * cv.x * 18.0);
          float highways = 1.0 - smoothstep(0.0, 0.042, cv.y);
          float blocks = smoothstep(0.28, 0.84, greeble) * (0.5 + 0.5 * ringFine);
          float clouds = smoothstep(0.54, 0.80, fbm3(vec3(q.x * 4.4 - uTime * 0.06, q.y * 6.2, q.z * 4.4))) * 0.52;

          vec3 L = normalize(vec3(-0.80, 0.36, 0.48));
          float ndl0 = dot(n0, L);
          float dayMask = smoothstep(-0.14, 0.34, ndl0);
          float nightMask = 1.0 - smoothstep(-0.22, 0.34, ndl0);
          float ndv = max(n0.z, 0.0);
          float fres = pow(max(1.0 - ndv, 0.0001), 3.0);

          // High-contrast metallic districts + etched megacity ring avenues & bright sunlit hub citadels so axial spin reads unmistakably.
          float metal = mix(0.18, 0.84, clamp(sectorTone * 0.62 + blocks * 0.30 + hubCore * 0.42 + (1.0 - g1) * 0.14 - highways * 0.42 - streetLine * 0.26, 0.0, 1.0));
          vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
          float spec = pow(max(dot(n0, H), 0.0001), 16.0) * step(0.0001, dot(n0, H)) * (0.28 + 0.72 * sectorTone) * dayMask * 0.48;
          vec3 dayCol = mix(vec3(0.82, 0.88, 0.98), vec3(1.02, 1.00, 0.96), hubCore) * metal * (0.08 + 1.08 * max(ndl0, 0.0) * dayMask) + vec3(1.0, 1.0, 1.05) * spec;
          dayCol = mix(dayCol, vec3(0.92, 0.96, 1.00) * dayMask, clouds);

          // Dazzling golden-amber & electric-cyan city-light webs lighting up as districts rotate across the twilight terminator.
          float ringLights = smoothstep(0.80, 0.97, ringWave) * exp(-cv.x * 2.0) * (0.45 + 0.55 * density);
          float spokeLights = smoothstep(0.86, 0.99, spokes) * exp(-cv.x * 2.3) * 0.80;
          float blockSpark = smoothstep(0.70, 0.95, greeble) * smoothstep(0.38, 0.76, density) * 0.88;
          float goldPower = (hubCore * 1.75 + ringLights * 1.25 + spokeLights * 1.00 + highways * 1.05 + blockSpark * 0.76) * nightMask * (1.0 - clouds * 0.50);
          float cyanSector = smoothstep(0.60, 0.80, fbm3(q * 5.6 + vec3(-5.1, 4.3, -1.9)));
          float cyanPower = (ringLights * 0.90 + blockSpark * 1.20) * cyanSector * nightMask * (1.0 - clouds * 0.50);

          vec3 lit = dayCol
            + vec3(1.00, 0.72, 0.28) * goldPower
            + vec3(0.24, 0.86, 1.00) * cyanPower
            + vec3(0.46, 0.74, 1.00) * fres * (0.22 + 0.65 * dayMask);

          outCol = lit * sa + outCol * (1.0 - sa);
          outAlpha = sa + outAlpha * (1.0 - sa);
        }

        outCol = clamp(outCol, 0.0, 1.0);
        outAlpha = clamp(max(outAlpha, max(outCol.r, max(outCol.g, outCol.b))), 0.0, 1.0);
        gl_FragColor = vec4(outCol, outAlpha);
      }
    `;

    const quad = createFullscreenQuadProgram(glSize, fsSrc);
    if (!quad) return null;
    const { canvas, gl, prog } = quad;

    const timeLoc = gl.getUniformLocation(prog, "uTime");
    return {
      canvas,
      update(t) {
        gl.useProgram(prog);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(timeLoc, t);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  const glEngine = createWebGL();
  let lastT = NaN;
  return {
    hasWebGL: Boolean(glEngine),
    draw(targetCtx, x, y, radius, time) {
      if (radius <= 1) return;
      if (glEngine) {
        if (time !== lastT) {
          glEngine.update(time);
          lastT = time;
        }
        const drawR = radius / .80;
        targetCtx.save();
        targetCtx.globalAlpha = 1;
        targetCtx.imageSmoothingEnabled = true;
        targetCtx.drawImage(glEngine.canvas, x - drawR, y - drawR, drawR * 2, drawR * 2);
        targetCtx.restore();
        return;
      }
      targetCtx.save();
      targetCtx.globalAlpha = 1;
      const g = targetCtx.createRadialGradient(x - radius * .32, y - radius * .32, radius * .08, x, y, radius);
      g.addColorStop(0, "#cfd8e6");
      g.addColorStop(.52, "#4a566a");
      g.addColorStop(.86, "#141824");
      g.addColorStop(1, "#ffbc52");
      targetCtx.fillStyle = g;
      targetCtx.beginPath();
      targetCtx.arc(x, y, radius, 0, tau);
      targetCtx.fill();
      targetCtx.restore();
    },
    blitPortrait(targetCanvas, time) {
      if (!targetCanvas) return;
      const pCtx = targetCanvas.getContext("2d");
      if (!pCtx) return;
      const w = targetCanvas.width, h = targetCanvas.height;
      pCtx.clearRect(0, 0, w, h);
      this.draw(pCtx, w * .5, h * .5, w * .355, time);
    }
  };
}

// Real-time 3D WebGL ray-marched Shattered Planet (Kaelus-X) with crisp cratered granite slabs, violet-cyan plasma core & radiating energy beams.
function createShatteredPlanet() {
  const glSize = 192;

  function createWebGL() {
        const fsSrc = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
      varying vec2 vUv;
      uniform float uTime;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      vec3 hash3v(vec3 p) {
        return vec3(
          hash3(p),
          hash3(p + vec3(19.1, 7.3, 31.7)),
          hash3(p + vec3(41.3, 53.9, 11.2))
        );
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(11.3, -6.9, 4.7);
          a *= 0.5;
        }
        return v;
      }

      float ridge3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        float w = 1.0;
        for (int i = 0; i < 4; i++) {
          float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
          n = n * n * w;
          w = clamp(n * 1.9, 0.0, 1.0);
          v += n * a;
          p = p * 2.06 + vec3(7.3, -4.1, 5.7);
          a *= 0.5;
        }
        return v;
      }

      // Angular 3D Voronoi slabs returning vec4(edge F2-F1, d1, seed, 0) + outV1.
      vec4 slabVoronoi(vec3 dir, float scale, out vec3 outV1) {
        vec3 p = dir * scale;
        vec3 ip = floor(p);
        vec3 fp = fract(p);
        float d1 = 9.0, d2 = 9.0;
        float seed = 0.0;
        outV1 = vec3(0.0);
        for (int dz = -1; dz <= 1; dz++) {
          for (int dy = -1; dy <= 1; dy++) {
            for (int dx = -1; dx <= 1; dx++) {
              vec3 off = vec3(float(dx), float(dy), float(dz));
              vec3 h = hash3v(ip + off);
              vec3 r = off + h - fp;
              float d = length(r);
              if (d < d1) { d2 = d1; d1 = d; seed = h.x; outV1 = r; }
              else if (d < d2) { d2 = d; }
            }
          }
        }
        return vec4(d2 - d1, d1, seed, 0.0);
      }

      // 3D Signed Distance Function for the crisp shattered granite shell + jagged drifting debris chips.
      float crustSDF(vec3 p) {
        float r = length(p);
        if (r < 0.001) return 1.0;
        float dCrust = 1e5;
        if (r > 0.68 && r < 1.16) {
          vec3 dir = p / r;
          float jag1 = fbm3(dir * 6.8 + vec3(1.3, -2.1, 3.4));
          float jag2 = fbm3(dir * 12.5 + vec3(-3.1, 4.7, -1.9));
          vec3 wdir = normalize(dir + vec3((jag1 - 0.5) * 0.24 + (jag2 - 0.5) * 0.07, (jag2 - 0.5) * 0.22, (jag1 - jag2) * 0.16));
          vec3 svV;
          vec4 sv = slabVoronoi(wdir, 1.62, svV);

          float drift = 0.045 * sv.z + 0.015 * sin(uTime * 1.0 + sv.z * 6.283);
          float rOuter = 1.00 + drift - (jag2 - 0.5) * 0.022;
          float rInner = 0.77 + drift + (jag1 - 0.5) * 0.04;
          float dShell = max(r - rOuter, rInner - r);
          float canyonW = 0.175 + 0.095 * (jag1 - 0.5) + 0.05 * (jag2 - 0.5);
          float dCanyon = (canyonW - sv.x) * 0.45;
          dCrust = max(dShell, dCanyon);
        } else {
          dCrust = (r >= 1.16) ? (r - 1.12) : (0.72 - r);
        }

        // 8 angular floating rock debris shards hovering in the chasms & outer rim.
        float dDebris = 1e5;
        float chip = (ridge3(p * 18.0) - 0.45) * 0.028;
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          float a1 = fi * 0.7854 + 0.25 + uTime * (0.06 + mod(fi, 3.0) * 0.025);
          float el = sin(fi * 1.9 + 0.4) * 0.78;
          float dr = (mod(fi, 3.0) < 0.5 ? 1.12 : (mod(fi, 3.0) < 1.5 ? 0.90 : 0.72)) + 0.025 * sin(uTime * 1.3 + fi);
          vec3 sp = vec3(cos(a1) * cos(el), sin(el), sin(a1) * cos(el)) * dr;
          float sRad = 0.024 + mod(fi, 4.0) * 0.011;
          dDebris = min(dDebris, length(p - sp) - sRad + chip);
        }
        return min(dCrust, dDebris);
      }

      vec3 calcNormal(vec3 p) {
        const float e = 0.008;
        return normalize(vec3(
          crustSDF(p + vec3(e, 0.0, 0.0)) - crustSDF(p - vec3(e, 0.0, 0.0)),
          crustSDF(p + vec3(0.0, e, 0.0)) - crustSDF(p - vec3(0.0, e, 0.0)),
          crustSDF(p + vec3(0.0, 0.0, e)) - crustSDF(p - vec3(0.0, 0.0, e))
        ));
      }

      void main() {
        float spin = uTime * 0.18;
        float cs = cos(spin), ss = sin(spin);
        vec3 roW = vec3(0.0, 0.0, 3.40);
        vec3 rdW = normalize(vec3(vUv / 2.04, -1.0));
        vec3 LW = normalize(vec3(-0.72, 0.46, 0.52));

        vec3 ro = vec3(roW.x * cs - roW.z * ss, roW.y, roW.x * ss + roW.z * cs);
        vec3 rd = vec3(rdW.x * cs - rdW.z * ss, rdW.y, rdW.x * ss + rdW.z * cs);
        vec3 L = vec3(LW.x * cs - LW.z * ss, LW.y, LW.x * ss + LW.z * cs);

        float bB = dot(ro, rd);
        float cB = dot(ro, ro) - 1.24 * 1.24;
        float discB = bB * bB - cB;

        float cC = dot(ro, ro) - 0.56 * 0.56;
        float discC = bB * bB - cC;
        float tCore = (discC > 0.0) ? (-bB - sqrt(discC)) : 1e6;

        float tClosest = max(-bB, 0.0);
        vec3 pClosest = ro + rd * tClosest;
        float dRayCore = length(pClosest);

        // Volumetric cyan-violet energy rays radiating radially outward through the open chasms.
        vec3 rayDir = pClosest / max(dRayCore, 0.001);
        float rayNoise = ridge3(rayDir * 5.5 + vec3(uTime * 0.18, -uTime * 0.12, 0.0));
        float rayFall = exp(-max(dRayCore - 0.50, 0.0) * 3.1);
        float rayBeam = rayFall * (0.48 + 0.72 * rayNoise);
        float rayTintMix = smoothstep(0.45, 0.92, dRayCore);
        vec3 outCol = mix(vec3(0.24, 0.84, 1.00), vec3(0.68, 0.28, 1.00), rayTintMix) * rayBeam * 0.68;
        float outAlpha = clamp(rayBeam * 0.62, 0.0, 0.92);

        if (discB > 0.0) {
          float tStart = max(0.0, -bB - sqrt(discB));
          float tEnd = -bB + sqrt(discB);

          float t = tStart, prevT = tStart;
          bool hit = false;
          float hitT = 1e6;
          for (int i = 0; i < 42; i++) {
            if (t > tEnd) break;
            float d = crustSDF(ro + rd * t);
            if (d < 0.006) {
              // 4-step binary refinement for razor-crisp jagged rock silhouette edges.
              float lo = prevT, hi = t;
              for (int k = 0; k < 4; k++) {
                float mid = (lo + hi) * 0.5;
                if (crustSDF(ro + rd * mid) < 0.0) hi = mid;
                else lo = mid;
              }
              hit = true;
              hitT = hi;
              break;
            }
            prevT = t;
            t += max(d * 0.74, 0.017);
          }

          // Blazing swirling turquoise-cyan & rich electric-violet plasma energy core.
          if (discC > 0.0 && tCore < hitT) {
            vec3 nC = normalize(ro + rd * tCore);
            float ndvC = max(dot(nC, -rd), 0.0);
            float pN1 = fbm3(nC * 3.4 + vec3(uTime * 0.30, -uTime * 0.22, 0.0));
            float pN2 = ridge3(nC * 5.6 + vec3(-uTime * 0.36 + pN1 * 1.4, pN1 * 1.4, uTime * 0.24));
            float pN3 = ridge3(nC * 8.8 + vec3(uTime * 0.26, -pN1 * 1.6, -uTime * 0.32));

            float vMix = smoothstep(0.24, 0.76, pN1);
            float cyanArc = pow(max(clamp(pN2, 0.0, 1.0), 0.0001), 1.85);
            float violetArc = pow(max(clamp(pN3, 0.0, 1.0), 0.0001), 1.75);
            float hotHeart = pow(max(ndvC, 0.0001), 2.4) * 0.65;
            float rimViolet = pow(max(1.0 - ndvC, 0.0001), 1.8) * 0.85;
            float corePulse = 0.92 + 0.08 * sin(uTime * 2.6);

            vec3 plasmaCol = (
              mix(vec3(0.10, 0.76, 0.98), vec3(0.58, 0.22, 0.98), vMix) * 0.78
              + vec3(0.42, 0.92, 0.45) * cyanArc
              + vec3(0.68, 0.24, 0.55) * violetArc
              + vec3(0.62, 0.28, 0.85) * rimViolet
              + vec3(0.78, 0.96, 0.50) * hotHeart
            ) * corePulse;
            float ca = smoothstep(0.0, 0.035, discC);
            outCol = plasmaCol * ca + outCol * (1.0 - ca);
            outAlpha = ca + outAlpha * (1.0 - ca);
          }

          // Front shattered granite slabs with craters, chiseled rock relief & glowing cyan-violet cliff bounce.
          if (hit && hitT < tCore) {
            vec3 p = ro + rd * hitT;
            vec3 nBase = calcNormal(p);
            float rP = length(p);
            vec3 pDir = p / max(rP, 0.001);
            float isOuter = smoothstep(0.92, 1.01, rP);

            vec3 cV1;
            vec4 crat = slabVoronoi(pDir, 4.2, cV1);
            float cRad = 0.22 + 0.16 * fract(crat.z * 7.91);
            vec3 cGrad = vec3(0.0);
            float cShade = 0.0;
            if (isOuter > 0.05 && crat.z > 0.52 && crat.y < cRad * 1.32 && crat.y > 0.0001) {
              float u = crat.y / cRad;
              float dBowl = (u < 1.0) ? (2.0 * u * 0.70) : 0.0;
              float rm = (u - 0.96) / 0.13;
              float dRim = -2.0 * rm * exp(-rm * rm) * (0.30 / 0.13);
              float slope = (dBowl + dRim) * (1.0 - smoothstep(1.10, 1.32, u)) * isOuter;
              cGrad = (-cV1 / crat.y) * slope;
              cShade = (u < 1.0) ? ((1.0 - smoothstep(0.75, 1.0, u)) * isOuter) : 0.0;
            }

            float rTex = ridge3(p * 11.5);
            float mTex = fbm3(p * 24.0 + vec3(3.1, -1.7, 4.2));
            vec3 up = (abs(nBase.y) < 0.95) ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
            vec3 tanV = normalize(cross(up, nBase));
            vec3 bitV = cross(nBase, tanV);
            const float eps = 0.012;
            float rx = ridge3((p + tanV * eps) * 11.5);
            float ry = ridge3((p + bitV * eps) * 11.5);
            vec3 n = normalize(nBase - cGrad * 0.22 - (tanV * (rx - rTex) + bitV * (ry - rTex)) * (0.036 / eps));

            float hair = (1.0 - smoothstep(0.0, 0.025, crat.x)) * smoothstep(0.55, 0.85, mTex) * isOuter;
            float ndl = max(dot(n, L), 0.0);
            float dayMask = smoothstep(-0.24, 0.34, dot(pDir, L));
            float coreFace = max(dot(n, -pDir) * 0.78 + 0.22, 0.0);
            float cliffMask = 1.0 - smoothstep(0.90, 1.02, rP);
            float coreLight = coreFace * exp(-max(rP - 0.70, 0.0) * 3.0) * (0.28 + 1.55 * cliffMask);
            float violetShift = smoothstep(0.28, 0.76, rTex);

            float alb = mix(0.18, 0.56, smoothstep(0.15, 0.85, rTex * 0.62 + mTex * 0.38)) * (1.0 - cShade * 0.32);
            vec3 coreTint = mix(vec3(0.22, 0.84, 1.15), vec3(0.74, 0.30, 1.15), violetShift);
            outCol = vec3(alb * 0.98, alb, alb * 1.05) * (0.085 + 1.24 * ndl * dayMask)
              + coreTint * coreLight
              + vec3(0.52, 0.36, 0.96) * hair;
            outAlpha = 1.0;
          } else if (hit && discC <= 0.0) {
            // Far-side fractured crust visible through open chasms behind glowing violet-cyan plasma rays.
            vec3 p = ro + rd * hitT;
            vec3 n = calcNormal(p);
            float rP = length(p);
            vec3 pDir = p / max(rP, 0.001);
            float rTex = ridge3(p * 11.5);
            float coreFace = max(dot(n, -pDir) * 0.80 + 0.20, 0.0);
            float coreLight = coreFace * exp(-max(rP - 0.70, 0.0) * 2.8) * 1.25;
            float alb = mix(0.14, 0.38, rTex);
            outCol = vec3(alb) * 0.14 + vec3(0.42, 0.62, 1.12) * coreLight + outCol * 0.85;
            outAlpha = 1.0;
          }
        }

        outCol = clamp(outCol, 0.0, 1.0);
        outAlpha = clamp(max(outAlpha, max(outCol.r, max(outCol.g, outCol.b))), 0.0, 1.0);
        gl_FragColor = vec4(outCol, outAlpha);
      }
    `;

    const quad = createFullscreenQuadProgram(glSize, fsSrc);
    if (!quad) return null;
    const { canvas, gl, prog } = quad;

    const timeLoc = gl.getUniformLocation(prog, "uTime");
    return {
      canvas,
      update(t) {
        gl.useProgram(prog);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(timeLoc, t);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  const glEngine = createWebGL();
  let lastT = NaN;
  return {
    hasWebGL: Boolean(glEngine),
    draw(targetCtx, x, y, radius, time) {
      if (radius <= 1) return;
      if (glEngine) {
        if (time !== lastT) {
          glEngine.update(time);
          lastT = time;
        }
        const drawR = radius / .62;
        targetCtx.save();
        targetCtx.globalAlpha = 1;
        targetCtx.imageSmoothingEnabled = true;
        targetCtx.drawImage(glEngine.canvas, x - drawR, y - drawR, drawR * 2, drawR * 2);
        targetCtx.restore();
        return;
      }
      targetCtx.save();
      targetCtx.globalAlpha = 1;
      const g = targetCtx.createRadialGradient(x, y, radius * .08, x, y, radius);
      g.addColorStop(0, "#9ef6ff");
      g.addColorStop(.42, "#6c48e8");
      g.addColorStop(.78, "#2c2c34");
      g.addColorStop(1, "#14141a");
      targetCtx.fillStyle = g;
      targetCtx.beginPath();
      targetCtx.arc(x, y, radius, 0, tau);
      targetCtx.fill();
      targetCtx.restore();
    },
    blitPortrait(targetCanvas, time) {
      if (!targetCanvas) return;
      const pCtx = targetCanvas.getContext("2d");
      if (!pCtx) return;
      const w = targetCanvas.width, h = targetCanvas.height;
      pCtx.clearRect(0, 0, w, h);
      this.draw(pCtx, w * .5, h * .5, w * .355, time);
    }
  };
}


export function createCosmicPlanetEngines() {
  return {
    "vespera-107b": createEvaporatingPlanet(),
    "ignis-55e": createLavaPlanet(),
    "aurelia-prime": createEcumenopolisPlanet(),
    "kaelus-x": createShatteredPlanet()
  };
}
