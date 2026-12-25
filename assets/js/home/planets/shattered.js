import { createFullscreenQuadProgram } from "../webgl-utils.js";

// Real-time 3D WebGL ray-marched Shattered Planet (Kaelus-X) for CCAR-P: crisp cratered granite slabs, electric violet plasma core & radiating energy beams.
export function createShatteredPlanet() {
  const glSize = 192;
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

      // Volumetric orchid-violet energy rays radiating radially outward through the open chasms.
      vec3 rayDir = pClosest / max(dRayCore, 0.001);
      float rayNoise = ridge3(rayDir * 5.5 + vec3(uTime * 0.18, -uTime * 0.12, 0.0));
      float rayFall = exp(-max(dRayCore - 0.50, 0.0) * 3.1);
      float rayBeam = rayFall * (0.48 + 0.72 * rayNoise);
      float rayTintMix = smoothstep(0.45, 0.92, dRayCore);
      vec3 outCol = mix(vec3(0.86, 0.46, 1.00), vec3(0.56, 0.22, 1.00), rayTintMix) * rayBeam * 0.72;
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

        // Blazing swirling orchid-lavender & deep electric-violet plasma energy core.
        if (discC > 0.0 && tCore < hitT) {
          vec3 nC = normalize(ro + rd * tCore);
          float ndvC = max(dot(nC, -rd), 0.0);
          float pN1 = fbm3(nC * 3.4 + vec3(uTime * 0.30, -uTime * 0.22, 0.0));
          float pN2 = ridge3(nC * 5.6 + vec3(-uTime * 0.36 + pN1 * 1.4, pN1 * 1.4, uTime * 0.24));
          float pN3 = ridge3(nC * 8.8 + vec3(uTime * 0.26, -pN1 * 1.6, -uTime * 0.32));

          float vMix = smoothstep(0.24, 0.76, pN1);
          float brightArc = pow(max(clamp(pN2, 0.0, 1.0), 0.0001), 1.85);
          float violetArc = pow(max(clamp(pN3, 0.0, 1.0), 0.0001), 1.75);
          float hotHeart = pow(max(ndvC, 0.0001), 2.4) * 0.65;
          float rimViolet = pow(max(1.0 - ndvC, 0.0001), 1.8) * 0.85;
          float corePulse = 0.92 + 0.08 * sin(uTime * 2.6);

          vec3 plasmaCol = (
            mix(vec3(0.62, 0.24, 1.00), vec3(0.44, 0.14, 0.92), vMix) * 0.78
            + vec3(0.92, 0.54, 1.00) * brightArc
            + vec3(0.72, 0.22, 0.96) * violetArc
            + vec3(0.58, 0.20, 0.92) * rimViolet
            + vec3(0.96, 0.82, 1.00) * hotHeart
          ) * corePulse;
          float ca = smoothstep(0.0, 0.035, discC);
          outCol = plasmaCol * ca + outCol * (1.0 - ca);
          outAlpha = ca + outAlpha * (1.0 - ca);
        }

        // Front shattered granite slabs with craters, chiseled rock relief & glowing violet cliff bounce.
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
          vec3 coreTint = mix(vec3(0.92, 0.48, 1.18), vec3(0.64, 0.24, 1.15), violetShift);
          outCol = vec3(alb * 1.00, alb * 0.98, alb * 1.05) * (0.085 + 1.24 * ndl * dayMask)
            + coreTint * coreLight
            + vec3(0.76, 0.42, 1.00) * hair;
          outAlpha = 1.0;
        } else if (hit && discC <= 0.0) {
          // Far-side fractured crust visible through open chasms behind glowing violet plasma rays.
          vec3 p = ro + rd * hitT;
          vec3 n = calcNormal(p);
          float rP = length(p);
          vec3 pDir = p / max(rP, 0.001);
          float rTex = ridge3(p * 11.5);
          float coreFace = max(dot(n, -pDir) * 0.80 + 0.20, 0.0);
          float coreLight = coreFace * exp(-max(rP - 0.70, 0.0) * 2.8) * 1.25;
          float alb = mix(0.14, 0.38, rTex);
          outCol = vec3(alb) * 0.14 + vec3(0.72, 0.34, 1.12) * coreLight + outCol * 0.85;
          outAlpha = 1.0;
        }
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
