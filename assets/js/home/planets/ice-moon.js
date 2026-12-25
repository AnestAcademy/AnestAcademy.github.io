import { createFullscreenQuadProgram } from "../webgl-utils.js";

// Real-time 3D WebGL fractured ice-ocean world + 3D orbiting cratered moonlet (Enceladus/Europa style) for CCDV-P.
export function createIceMoonPlanet() {
  const glSize = 208;
  const frameStep = 1 / 30;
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
        p = p * 2.04 + vec3(9.7, -5.3, 3.1);
        a *= 0.5;
      }
      return v;
    }

    // Single-pass analytical 3D Voronoi crater field returning (gradX, gradY, gradZ, bowlDepth).
    vec4 craterField(vec3 q, float scale) {
      vec3 p = q * scale;
      vec3 ip = floor(p);
      vec3 fp = fract(p);
      float minD = 9.0;
      vec3 bestV = vec3(0.0);
      float seed = 0.0;
      for (int dz = -1; dz <= 1; dz++) {
        for (int dy = -1; dy <= 1; dy++) {
          for (int dx = -1; dx <= 1; dx++) {
            vec3 off = vec3(float(dx), float(dy), float(dz));
            vec3 h = hash3v(ip + off);
            vec3 r = off + h - fp;
            float d = length(r);
            if (d < minD) {
              minD = d;
              bestV = r;
              seed = h.x;
            }
          }
        }
      }
      float rad = 0.16 + 0.28 * fract(seed * 7.31);
      if (seed < 0.32 || minD > rad * 1.38 || minD < 0.0001) return vec4(0.0);
      float u = minD / rad;
      float dBowl = (u < 1.0) ? (2.0 * u * 0.72) : 0.0;
      float rm = (u - 0.96) / 0.15;
      float dRim = -2.0 * rm * exp(-rm * rm) * (0.24 / 0.15);
      float slope = (dBowl + dRim) * (1.0 - smoothstep(1.12, 1.38, u));
      vec3 dir = -bestV / minD;
      float depth = (u < 1.0) ? (1.0 - u * u) : 0.0;
      return vec4(dir * slope, depth);
    }

    // Returns (sharpCrackGlow, wideTrough, wx, wy).
    vec4 iceFissures(vec3 q) {
      float wx = fbm3(q * 2.2 + vec3(3.1, -1.7, 5.2));
      float wy = fbm3(q * 2.2 + vec3(-4.3, 6.1, -2.8));
      vec3 p1 = q * 3.1 + vec3((wx - 0.5) * 1.15, (wy - 0.5) * 1.15, (wx - wy) * 0.85);
      float n1 = fbm3(p1);
      float r1 = 1.0 - abs(n1 * 2.0 - 1.0);
      float n2 = fbm3(p1 * 2.1 + vec3(11.2, -7.4, 4.9));
      float r2 = 1.0 - abs(n2 * 2.0 - 1.0);
      float mainCrack = pow(max((r1 - 0.885) / 0.115, 0.0001), 2.4) * step(0.885, r1);
      float branch = pow(max((r2 - 0.89) / 0.11, 0.0001), 2.5) * step(0.89, r2) * smoothstep(0.62, 0.90, r1);
      float region = smoothstep(-0.35, 0.45, -q.y * 0.65 + q.x * 0.32 + (wx - 0.5) * 0.85);
      float crack = clamp((mainCrack + branch * 0.78) * (0.28 + 0.92 * region), 0.0, 1.0);
      float trough = smoothstep(0.81, 0.95, r1) * (0.28 + 0.92 * region);
      return vec4(crack, trough, wx, wy);
    }

    void main() {
      vec3 L = normalize(vec3(-0.70, 0.36, 0.62));
      vec3 ro = vec3(0.0, 0.0, 3.35);
      vec3 rd = normalize(vec3(vUv / 1.82, -1.0));

      // 1. Main fractured ice-ocean sphere (radius 1.0 at origin).
      float bP = dot(ro, rd);
      float cP = dot(ro, ro) - 1.0;
      float discP = bP * bP - cP;
      float tP = 1e6;
      float aP = 0.0;
      if (discP > -0.024) {
        tP = -bP - sqrt(max(discP, 0.0));
        aP = smoothstep(-0.014, 0.014, discP);
      }

      // 2. Tiny cratered moonlet orbiting on a tilted 3D circular path (passing both in front & behind planet).
      float mA = uTime * 0.48 + 0.46;
      float rOrb = 1.38;
      vec3 m0 = vec3(cos(mA) * rOrb, 0.0, sin(mA) * rOrb);
      float cI = 0.9553, sI = 0.2955;
      vec3 m1 = vec3(m0.x, m0.y * cI - m0.z * sI, m0.y * sI + m0.z * cI);
      float cR = 0.8577, sR = 0.5141;
      vec3 moonPos = vec3(m1.x * cR - m1.y * sR, m1.x * sR + m1.y * cR, m1.z);
      const float rMoon = 0.155;

      vec3 roM = ro - moonPos;
      float bM = dot(roM, rd);
      float cM = dot(roM, roM) - rMoon * rMoon;
      float discM = bM * bM - cM;
      float tM = 1e6;
      float aM = 0.0;
      if (discM > -0.004) {
        tM = -bM - sqrt(max(discM, 0.0));
        aM = smoothstep(-0.0022, 0.0022, discM);
      }

      // Crisp frosty atmospheric rim halo hugging the sunlit glacial limb.
      float dCenter = length(vUv);
      float hArg = max(dCenter - 0.565, 0.0) / 0.088;
      float haloBias = 0.30 + 0.70 * smoothstep(-0.4, 0.85, dot(vUv / max(dCenter, 0.001), normalize(vec2(-0.72, 0.38))));
      float halo = exp(-hArg * hArg) * 0.24 * haloBias;
      vec3 outCol = vec3(0.70, 0.88, 1.00) * halo;
      float outAlpha = halo;

      // Shade main ice planet if hit.
      vec3 planetCol = vec3(0.0);
      if (aP > 0.001) {
        vec3 pS = ro + rd * tP;
        vec3 n0 = normalize(pS);
        float cT = 0.9703, sT = 0.2419;
        vec3 qt = vec3(n0.x * cT - n0.y * sT, n0.x * sT + n0.y * cT, n0.z);
        float spin = uTime * 0.17;
        float cs = cos(spin), ss = sin(spin);
        vec3 q = vec3(qt.x * cs - qt.z * ss, qt.y, qt.x * ss + qt.z * cs);

        vec4 f = iceFissures(q);
        float crack = f.x;
        float trough = f.y;
        float plainMask = smoothstep(-0.30, 0.50, q.y * 0.65 + (f.w - 0.5) * 0.65);

        vec4 c1 = craterField(q, 5.4);
        vec4 c2 = craterField(q + vec3(4.7, -2.9, 1.8), 11.2);
        float cw1 = 0.11 * (0.35 + 0.85 * plainMask);
        float cw2 = 0.065 * (0.45 + 0.75 * plainMask);

        vec3 up = (abs(q.y) < 0.95) ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tanV = normalize(cross(up, q));
        vec3 bitV = cross(q, tanV);
        float eps = 0.015;
        float g0 = fbm3(q * 8.5) * 0.35 - trough * 0.45;
        float gx = fbm3((q + tanV * eps) * 8.5) * 0.35 - iceFissures(q + tanV * eps).y * 0.45;
        float gy = fbm3((q + bitV * eps) * 8.5) * 0.35 - iceFissures(q + bitV * eps).y * 0.45;
        vec3 bq = normalize(q - c1.xyz * cw1 - c2.xyz * cw2 - (tanV * (gx - g0) + bitV * (gy - g0)) * (0.022 / eps));
        vec3 bqt = vec3(bq.x * cs + bq.z * ss, bq.y, -bq.x * ss + bq.z * cs);
        vec3 n = normalize(vec3(bqt.x * cT + bqt.y * sT, -bqt.x * sT + bqt.y * cT, bqt.z));

        float ndl = max(dot(n, L), 0.0);
        float ndl0 = dot(n0, L);
        float dayMask = smoothstep(-0.14, 0.24, ndl0);
        float ndv = max(dot(n0, -rd), 0.0);
        float fres = pow(max(1.0 - ndv, 0.0001), 3.2);

        float patchV = fbm3(q * 2.4 + vec3(1.4, -3.2, 0.8));
        float fineIce = fbm3(q * 12.0);
        vec3 alb = mix(vec3(0.76, 0.81, 0.86), vec3(0.96, 0.96, 0.95), smoothstep(0.20, 0.80, patchV * 0.72 + fineIce * 0.28));
        float cShade = clamp(c1.w * 0.12 + c2.w * 0.08, 0.0, 0.20);
        alb *= vec3(1.0 - cShade, 1.0 - cShade * 0.85, 1.0 - cShade * 0.70);
        alb = mix(alb, vec3(0.26, 0.66, 0.80), clamp(trough * 0.58, 0.0, 1.0));

        float wrapDiff = pow(max(ndl, 0.0001), 0.82) * step(0.0001, ndl) * dayMask;
        vec3 H = normalize(L - rd);
        float spec = pow(max(dot(n, H), 0.0001), 14.0) * step(0.0001, dot(n, H)) * ndl * dayMask * 0.09;

        float shadowSide = 1.0 - smoothstep(-0.16, 0.45, ndl0);
        float glowPulse = 0.90 + 0.10 * sin(uTime * 2.2 + f.z * 8.0);
        float crackGlow = crack * (0.28 + 1.45 * shadowSide) * glowPulse;
        float chasmHalo = trough * trough * shadowSide * 0.42;

        planetCol = alb * (0.038 + vec3(1.04, 1.03, 1.01) * wrapDiff)
          + vec3(0.92, 0.96, 1.00) * spec
          + vec3(0.12, 0.76, 1.00) * crackGlow
          + vec3(0.55, 0.44, 0.25) * (crackGlow * crackGlow)
          + vec3(0.06, 0.52, 0.88) * chasmHalo
          + vec3(0.70, 0.88, 1.00) * fres * (0.10 + 0.42 * dayMask);
      }

      // Shade orbiting cratered moonlet if hit (with eclipse shadow when passing behind the ice planet).
      vec3 moonCol = vec3(0.0);
      if (aM > 0.001) {
        vec3 pM = ro + rd * tM - moonPos;
        vec3 n0 = normalize(pM);
        float spinM = uTime * 0.34;
        float csm = cos(spinM), ssm = sin(spinM);
        vec3 qm = vec3(n0.x * csm - n0.z * ssm, n0.y, n0.x * ssm + n0.z * csm);
        vec4 mc1 = craterField(qm, 3.6);
        vec4 mc2 = craterField(qm + vec3(3.1, -1.7, 2.5), 7.4);
        float grain = fbm3(qm * 7.0);
        vec3 bqm = normalize(qm - mc1.xyz * 0.16 - mc2.xyz * 0.09);
        vec3 nm = normalize(vec3(bqm.x * csm + bqm.z * ssm, bqm.y, -bqm.x * ssm + bqm.z * csm));

        vec3 worldP = moonPos + pM;
        float bSh = dot(worldP, L);
        float dSh2 = max(dot(worldP, worldP) - bSh * bSh, 0.0);
        float eclipse = (bSh < 0.0) ? smoothstep(0.94, 1.06, sqrt(dSh2)) : 1.0;

        float ndlM = max(dot(nm, L), 0.0) * smoothstep(-0.10, 0.20, dot(n0, L)) * eclipse;
        float albM = mix(0.46, 0.90, clamp(0.56 + (grain - 0.5) * 0.48 - mc1.w * 0.18, 0.0, 1.0));
        moonCol = vec3(albM, albM * 1.01, albM * 1.03) * (0.035 + 1.08 * ndlM);
      }

      // Exact 3D depth compositing between main ice planet and orbiting moonlet.
      bool moonFront = tM < tP;
      if (!moonFront && aM > 0.001) {
        outCol = moonCol * aM + outCol * (1.0 - aM);
        outAlpha = aM + outAlpha * (1.0 - aM);
      }
      if (aP > 0.001) {
        outCol = planetCol * aP + outCol * (1.0 - aP);
        outAlpha = aP + outAlpha * (1.0 - aP);
      }
      if (moonFront && aM > 0.001) {
        outCol = moonCol * aM + outCol * (1.0 - aM);
        outAlpha = aM + outAlpha * (1.0 - aM);
      }

      outCol = clamp(outCol, 0.0, 1.0);
      outAlpha = clamp(max(outAlpha, max(outCol.r, max(outCol.g, outCol.b))), 0.0, 1.0);
      gl_FragColor = vec4(outCol, outAlpha);
    }
  `;

  const quad = createFullscreenQuadProgram(glSize, fsSrc, (gl, program) => {
    const timeLoc = gl.getUniformLocation(program, "uTime");
    return t => gl.uniform1f(timeLoc, t);
  });
  if (!quad) return null;
  let lastTime = NaN;

  return {
    update(t, force = false) {
      if (!force && !Number.isNaN(lastTime) && Math.abs(t - lastTime) < frameStep) return false;
      if (quad.render(t)) {
        lastTime = t;
        return true;
      }
      return false;
    },
    blitTo(targetCanvas) {
      if (!targetCanvas) return;
      const tCtx = targetCanvas.getContext("2d");
      if (!tCtx) return;
      tCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      tCtx.drawImage(quad.canvas, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  };
}

