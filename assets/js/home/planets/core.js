import { TAU as tau } from "../catalog.js";
import { createFullscreenQuadProgram } from "../webgl-utils.js";

// 3D raymarched sculptural dark obsidian-chrome dimpled liquid core (WebGL 192x192 with 2D fallback).
export function createLiquidCore() {
  const glSize = 192;
  const frameStep = 1 / 30;

  function createWebGLRenderer() {
        const fsSrc = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
      varying vec2 vUv;
      uniform float uTime;
      uniform float uLight;
      uniform vec2 uRot;
      uniform vec2 uTilt;

      float sdf(vec3 p) {
        float x1 = p.x * uRot.x - p.z * uRot.y;
        float z1 = p.x * uRot.y + p.z * uRot.x;
        vec3 q = vec3(x1, p.y * uTilt.x - z1 * uTilt.y, p.y * uTilt.y + z1 * uTilt.x);
        float r = length(q);
        if (r < 0.0001) return -0.75;
        vec3 u = q / r;

        // Gentle 3D fluid domain warp for organic shifting dimples & swells.
        vec3 w = u + 0.19 * vec3(
          sin(u.y * 2.6 + u.z * 2.1 + uTime * 0.92),
          sin(u.z * 2.8 - u.x * 2.3 - uTime * 0.85),
          sin(u.x * 2.5 + u.y * 2.5 + uTime * 1.02)
        );

        float d1 = sin(w.x * 3.0 + w.y * 2.0 - w.z * 1.8 + uTime * 1.32) * cos(w.y * 2.3 - w.z * 2.1 - uTime * 0.92);
        float d2 = sin(-w.x * 2.3 + w.y * 3.4 + w.z * 2.5 - uTime * 1.58) * cos(w.z * 2.6 + w.x * 1.9 + uTime * 1.06);
        float d3 = sin(w.x * 4.1 - w.y * 3.1 + w.z * 3.6 + uTime * 1.95);
        float d4 = sin(-w.x * 2.0 - w.y * 1.7 + w.z * 2.2 - uTime * 1.02);
        float d5 = sin(w.x * 5.2 + w.y * 4.8 - w.z * 4.5 - uTime * 2.45);

        float disp = d1 * 0.072 + d2 * 0.062 + d3 * 0.028 + d4 * 0.036 + d5 * 0.009;
        return r - (0.76 + disp);
      }

      vec3 calcNormal(vec3 p) {
        const float e = 0.009;
        const vec2 k = vec2(1.0, -1.0);
        return normalize(
          k.xyy * sdf(p + k.xyy * e) +
          k.yyx * sdf(p + k.yyx * e) +
          k.yxy * sdf(p + k.yxy * e) +
          k.xxx * sdf(p + k.xxx * e)
        );
      }

      void main() {
        // Flip Y so canvas top-left matches upper-left key lighting.
        vec2 xy = vec2(vUv.x, -vUv.y) * 1.06;
        float r2 = dot(xy, xy);
        const float RMAX2 = 1.0816;
        if (r2 >= RMAX2) {
          gl_FragColor = vec4(0.0);
          return;
        }
        float zStart = sqrt(RMAX2 - r2);
        float z = zStart;
        bool hit = false;
        float minD = 9.0;
        float bestZ = z;

        for (int step = 0; step < 44; step++) {
          float d = sdf(vec3(xy, z));
          if (d < minD) { minD = d; bestZ = z; }
          if (d < 0.0012) { hit = true; break; }
          z -= d * 0.42;
          if (z < -zStart) break;
        }

        const float aaWidth = 0.016;
        if (!hit && minD >= aaWidth) {
          gl_FragColor = vec4(0.0);
          return;
        }

        float alpha = 1.0;
        if (!hit) {
          alpha = 1.0 - minD / aaWidth;
          alpha = alpha * alpha * (3.0 - 2.0 * alpha);
          z = bestZ;
        }

        vec3 pos = vec3(xy, z);
        vec3 n = calcNormal(pos);
        float ndv = max(n.z, 0.0);
        float fres = pow(max(1.0 - ndv, 0.0001), 2.65);
        float rimSharp = pow(max(1.0 - ndv, 0.0001), 5.2);

        // Liquid black-chrome / obsidian studio reflection ribbons.
        vec2 refXY = 2.0 * ndv * n.xy;
        float skyTop = pow(max(0.0001, -refXY.y * 0.78 - refXY.x * 0.45 + 0.25), 2.4);
        float band1 = pow(max(0.0001, 1.0 - abs(refXY.y * 0.84 + refXY.x * 0.54 + 0.56) * 3.1), 3.4);
        float band2 = pow(max(0.0001, 1.0 - abs(refXY.y - 0.14 * sin(refXY.x * 2.6 + uTime * 0.5)) * 4.2), 3.2);
        float band3 = pow(max(0.0001, 1.0 - abs(refXY.y * 0.65 - refXY.x * 0.76 - 0.68) * 3.0), 3.0);

        vec3 h1 = normalize(vec3(-0.34, -0.44, 0.831));
        vec3 h2 = normalize(vec3(0.48, 0.36, 0.800));
        vec3 l1 = normalize(vec3(-0.52, -0.62, 0.587));
        float nh1 = max(dot(n, h1), 0.0001);
        float nh2 = max(dot(n, h2), 0.0001);
        float diff = max(dot(n, l1), 0.0);
        float specSharp = pow(nh1, 96.0);
        float specWet = pow(nh1, 18.0);
        float specBack = pow(nh2, 22.0);

        // Subtle ambient occlusion inside concave liquid dimples.
        float ao = clamp((length(pos) - 0.58) / 0.25, 0.26, 1.0);

        // Dark liquid obsidian-chrome with a very subtle smoky-violet sheen.
        vec3 darkBody = vec3(7.0, 5.0, 11.0)
          + diff * vec3(23.0, 19.0, 30.0)
          + skyTop * vec3(60.0, 53.0, 75.0)
          + band1 * vec3(128.0, 116.0, 150.0)
          + band2 * vec3(53.0, 46.0, 69.0)
          + band3 * vec3(49.0, 42.0, 69.0)
          + specWet * vec3(81.0, 74.0, 98.0)
          + specBack * vec3(57.0, 50.0, 75.0);
        vec3 darkCol = darkBody * ao
          + fres * vec3(74.0, 61.0, 100.0)
          + rimSharp * vec3(104.0, 92.0, 135.0)
          + specSharp * vec3(246.0, 241.0, 255.0);

        vec3 lightBody = vec3(5.0, 5.0, 9.0)
          + diff * vec3(20.0, 18.0, 28.0)
          + skyTop * vec3(64.0, 60.0, 80.0)
          + band1 * vec3(134.0, 126.0, 156.0)
          + band2 * vec3(50.0, 46.0, 68.0)
          + band3 * vec3(44.0, 40.0, 64.0)
          + specWet * vec3(92.0, 88.0, 110.0)
          + specBack * vec3(54.0, 50.0, 74.0);
        vec3 lightCol = lightBody * ao
          + fres * vec3(46.0, 40.0, 72.0)
          + rimSharp * vec3(58.0, 52.0, 88.0)
          + specSharp * vec3(250.0, 248.0, 255.0);

        vec3 col = clamp(mix(darkCol, lightCol, uLight) / 255.0, 0.0, 1.0);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `;

    return createFullscreenQuadProgram(glSize, fsSrc, (gl, program) => {
      const locs = {
        time: gl.getUniformLocation(program, "uTime"),
        light: gl.getUniformLocation(program, "uLight"),
        rot: gl.getUniformLocation(program, "uRot"),
        tilt: gl.getUniformLocation(program, "uTilt")
      };
      return (t, lightTheme) => {
        gl.uniform1f(locs.time, t);
        gl.uniform1f(locs.light, lightTheme ? 1 : 0);
        gl.uniform2f(locs.rot, Math.cos(t * .28), Math.sin(t * .28));
        gl.uniform2f(locs.tilt, Math.cos(t * .19), Math.sin(t * .19));
      };
    });
  }

  function createFallbackRenderer() {
    const size = 96;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const art = canvas.getContext("2d");
    if (!art) return null;
    const image = art.createImageData(size, size);
    const data = image.data;
    const half = size / 2;
    const invR = 1.06 / half;
    const RMAX2 = 1.0816;
    const pixList = [], dxList = [], dyList = [], z0List = [];
    for (let y = 0; y < size; y++) {
      const dy = (y + .5 - half) * invR;
      for (let x = 0; x < size; x++) {
        const dx = (x + .5 - half) * invR;
        const r2 = dx * dx + dy * dy;
        if (r2 < RMAX2) {
          pixList.push((y * size + x) * 4);
          dxList.push(dx);
          dyList.push(dy);
          z0List.push(Math.sqrt(RMAX2 - r2));
        }
      }
    }
    const pixIdx = new Int32Array(pixList);
    const dxA = new Float32Array(dxList);
    const dyA = new Float32Array(dyList);
    const z0A = new Float32Array(z0List);
    const count = pixIdx.length;
    let cRot, sRot, cTilt, sTilt, tVal;
    function sdf(x, y, z) {
      const x1 = x * cRot - z * sRot, z1 = x * sRot + z * cRot;
      const y2 = y * cTilt - z1 * sTilt, z2 = y * sTilt + z1 * cTilt;
      const r = Math.hypot(x1, y2, z2);
      if (r < .0001) return -.75;
      const inv = 1 / r, ux = x1 * inv, uy = y2 * inv, uz = z2 * inv;
      const wx = ux + .19 * Math.sin(uy * 2.6 + uz * 2.1 + tVal * .92);
      const wy = uy + .19 * Math.sin(uz * 2.8 - ux * 2.3 - tVal * .85);
      const wz = uz + .19 * Math.sin(ux * 2.5 + uy * 2.5 + tVal * 1.02);
      const d1 = Math.sin(wx * 3.0 + wy * 2.0 - wz * 1.8 + tVal * 1.32) * Math.cos(wy * 2.3 - wz * 2.1 - tVal * .92);
      const d2 = Math.sin(-wx * 2.3 + wy * 3.4 + wz * 2.5 - tVal * 1.58) * Math.cos(wz * 2.6 + wx * 1.9 + tVal * 1.06);
      const d3 = Math.sin(wx * 4.1 - wy * 3.1 + wz * 3.6 + tVal * 1.95);
      const d4 = Math.sin(-wx * 2.0 - wy * 1.7 + wz * 2.2 - tVal * 1.02);
      return r - (.76 + d1 * .072 + d2 * .062 + d3 * .028 + d4 * .036);
    }
    return {
      canvas,
      update(t, lightTheme) {
        tVal = t;
        cRot = Math.cos(t * .28); sRot = Math.sin(t * .28);
        cTilt = Math.cos(t * .19); sTilt = Math.sin(t * .19);
        const eps = .014, aaWidth = .024;
        for (let i = 0; i < count; i++) {
          const p = pixIdx[i];
          const dx = dxA[i], dy = dyA[i], zStart = z0A[i];
          let z = zStart, hit = false, minD = 9, bestZ = z;
          for (let step = 0; step < 26; step++) {
            const d = sdf(dx, dy, z);
            if (d < minD) { minD = d; bestZ = z; }
            if (d < .0024) { hit = true; break; }
            z -= d * .48;
            if (z < -zStart) break;
          }
          if (!hit && minD >= aaWidth) { data[p + 3] = 0; continue; }
          let alpha = 1;
          if (!hit) { alpha = 1 - minD / aaWidth; alpha = alpha * alpha * (3 - 2 * alpha); z = bestZ; }
          const d0 = sdf(dx + eps, dy - eps, z - eps), d1 = sdf(dx - eps, dy - eps, z + eps);
          const d2 = sdf(dx - eps, dy + eps, z - eps), d3 = sdf(dx + eps, dy + eps, z + eps);
          let nx = d0 - d1 - d2 + d3, ny = -d0 - d1 + d2 + d3, nz = -d0 + d1 - d2 + d3;
          const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
          nx *= inv; ny *= inv; nz *= inv;
          const ndv = Math.max(0, nz);
          const fres = Math.pow(1 - ndv, 2.65), rimSharp = Math.pow(1 - ndv, 5.2);
          const refX = 2 * ndv * nx, refY = 2 * ndv * ny;
          const skyTop = Math.pow(Math.max(0, -refY * .78 - refX * .45 + .25), 2.4);
          const band1 = Math.pow(Math.max(0, 1 - Math.abs(refY * .84 + refX * .54 + .56) * 3.1), 3.4);
          const band2 = Math.pow(Math.max(0, 1 - Math.abs(refY - .14 * Math.sin(refX * 2.6 + t * .5)) * 4.2), 3.2);
          const nh1 = Math.max(0, nx * -.34 + ny * -.44 + nz * .831);
          const specSharp = Math.pow(nh1, 96), specWet = Math.pow(nh1, 18);
          const ao = Math.max(.26, Math.min(1, (Math.hypot(dx, dy, z) - .58) / .25));
          const base = lightTheme ? 5 : 7;
          const R = (base + skyTop * 64 + band1 * 132 + band2 * 53 + specWet * 86) * ao + fres * 68 + rimSharp * 92 + specSharp * 246;
          const G = (base - 2 + skyTop * 57 + band1 * 120 + band2 * 46 + specWet * 78) * ao + fres * 55 + rimSharp * 80 + specSharp * 241;
          const B = (base + 4 + skyTop * 79 + band1 * 154 + band2 * 69 + specWet * 102) * ao + fres * 92 + rimSharp * 122 + specSharp * 255;
          data[p] = R > 255 ? 255 : R;
          data[p + 1] = G > 255 ? 255 : G;
          data[p + 2] = B > 255 ? 255 : B;
          data[p + 3] = (alpha * 255 + .5) | 0;
        }
        art.putImageData(image, 0, 0);
      }
    };
  }

  const webGL = createWebGLRenderer();
  let fallback = null;
  let lastTime = NaN, lastTheme = null;
  let fallbackTime = NaN, fallbackTheme = null;
  let cachedAura = null, cachedAuraCtx = null, cachedAuraKey = "";

  return {
    draw(targetCtx, radius, time, lightTheme, force = false) {
      if (radius <= 1) return;
      const needWebGL = force || Number.isNaN(lastTime) || lightTheme !== lastTheme || Math.abs(time - lastTime) >= frameStep;
      if (needWebGL && webGL?.render(time, lightTheme)) {
        lastTime = time;
        lastTheme = lightTheme;
      }
      if (!webGL?.hasFrame) {
        const needFallback = force || Number.isNaN(fallbackTime) || lightTheme !== fallbackTheme || Math.abs(time - fallbackTime) >= frameStep;
        if (needFallback) {
          fallback ??= createFallbackRenderer();
          fallback?.update(time, lightTheme);
          fallbackTime = time;
          fallbackTheme = lightTheme;
        }
      }

      const canvas = webGL?.hasFrame ? webGL.canvas : fallback?.canvas;
      if (!canvas) return;
      const auraR = radius * 1.45;
      const auraKey = (Math.round(radius * 4)) + ":" + (lightTheme ? 1 : 0);
      if (cachedAuraCtx !== targetCtx || cachedAuraKey !== auraKey) {
        const aura = targetCtx.createRadialGradient(0, 0, radius * .35, 0, 0, auraR);
        if (!lightTheme) {
          aura.addColorStop(0, "rgb(132 116 186 / .18)");
          aura.addColorStop(.55, "rgb(92 80 142 / .07)");
          aura.addColorStop(1, "rgb(64 56 108 / 0)");
        } else {
          aura.addColorStop(0, "rgb(96 86 142 / .13)");
          aura.addColorStop(.55, "rgb(106 96 152 / .05)");
          aura.addColorStop(1, "rgb(106 96 152 / 0)");
        }
        cachedAura = aura;
        cachedAuraCtx = targetCtx;
        cachedAuraKey = auraKey;
      }
      targetCtx.globalAlpha = 1;
      targetCtx.fillStyle = cachedAura;
      targetCtx.beginPath();
      targetCtx.arc(0, 0, auraR, 0, tau);
      targetCtx.fill();

      const drawR = radius * 1.06;
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.drawImage(canvas, -drawR, -drawR, drawR * 2, drawR * 2);
    }
  };
}

