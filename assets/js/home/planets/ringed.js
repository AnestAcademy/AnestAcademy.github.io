import { createFullscreenQuadProgram } from "../webgl-utils.js";

// Real-time 3D WebGL ringed violet gas giant for AB-731: sphere spins on its tilted polar axis inside fixed rings with mutual shadows.
export function createRingedPlanet() {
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
        p = p * 2.07 + vec3(13.1, -7.7, 5.3);
        a *= 0.5;
      }
      return v;
    }

    // Smooth Saturn-like multi-band ring optical density (silky concentric rings, zero moire at 256px).
    float ringDensity(float r) {
      float outerMask = smoothstep(1.18, 1.24, r) * (1.0 - smoothstep(1.96, 2.04, r));
      float crepe = smoothstep(1.18, 1.26, r) * (1.0 - smoothstep(1.33, 1.40, r)) * 0.36;
      float bRing = smoothstep(1.33, 1.40, r) * (1.0 - smoothstep(1.62, 1.66, r)) * 0.92;
      float aRing = smoothstep(1.66, 1.71, r) * (1.0 - smoothstep(1.95, 2.03, r)) * 0.68;
      float micro = 0.88 + 0.08 * sin(r * 38.0) + 0.04 * cos(r * 64.0 + 1.2);
      float cassini = 1.0 - 0.82 * exp(-pow((r - 1.645) / 0.024, 2.0));
      float encke = 1.0 - 0.56 * exp(-pow((r - 1.855) / 0.013, 2.0));
      return clamp((crepe + bRing + aRing) * micro * cassini * encke * outerMask, 0.0, 0.94);
    }

    vec3 ringColor(float r, float rLon) {
      float t = clamp((r - 1.20) / 0.82, 0.0, 1.0);
      vec3 innerCrepe = vec3(0.48, 0.38, 0.58);
      vec3 brightIvory = vec3(0.87, 0.79, 0.85);
      vec3 dustyMauve = vec3(0.65, 0.55, 0.68);
      vec3 outerViolet = vec3(0.56, 0.49, 0.65);
      float wB = smoothstep(0.16, 0.30, t) * (1.0 - smoothstep(0.45, 0.55, t));
      float wM = smoothstep(0.52, 0.64, t) * (1.0 - smoothstep(0.76, 0.88, t));
      vec3 col = mix(innerCrepe, outerViolet, smoothstep(0.0, 1.0, t));
      col = mix(col, brightIvory, wB * 0.86);
      col = mix(col, dustyMauve, wM * 0.64);
      float fine = 0.94 + 0.04 * sin(r * 46.0) + 0.02 * cos(r * 78.0 + 0.6);
      // Visible sweeping icy-dust shimmer arcs gliding around the fixed equatorial ring plane.
      float arc = 0.85 + 0.15 * sin(rLon * 4.0 + r * 9.0) * (0.65 + 0.35 * cos(rLon * 7.0 - r * 14.0));
      float glint = pow(max(0.5 + 0.5 * sin(rLon * 3.0 - r * 5.0), 0.0), 6.0) * 0.16;
      return col * fine * arc + vec3(0.92, 0.88, 1.0) * glint;
    }

    // Helper for a crisp swirling storm oval placed at (sLon, sLat) in planet-local coordinates.
    float stormOval(float lon, float lat, float sLon, float sLat, float rx, float ry) {
      float dLon = atan(sin(lon - sLon), cos(lon - sLon));
      float dLat = lat - sLat;
      float d = sqrt((dLon / rx) * (dLon / rx) + (dLat / ry) * (dLat / ry));
      return d;
    }

    // Seamless rotating gas giant surface bands with bold storms & swirling eddies so axial spin reads unmistakably.
    vec3 planetAlbedo(vec3 pLocal) {
      float lat = pLocal.y / 0.93;
      float baseLon = atan(pLocal.z, pLocal.x);
      // Clear, majestic differential axial rotation (~10s per full turn at equator).
      float jet = 0.62 + 0.16 * cos(lat * 3.14159);
      float lon = baseLon - uTime * jet;
      vec3 sPos = vec3(cos(lon), lat * 1.35, sin(lon));

      // Bold swirling zonal turbulence with unmistakable longitudinal variation.
      float w1 = fbm3(vec3(sPos.x * 2.2, lat * 5.8, sPos.z * 2.2));
      float w2 = fbm3(vec3(sPos.x * 4.1 + w1 * 1.25, lat * 10.5 - 1.4, sPos.z * 4.1 - w1 * 1.1));
      float bandCoord = lat * 10.2 + (w1 - 0.5) * 2.05 + (w2 - 0.5) * 0.72;

      float bBroad = 0.5 + 0.5 * sin(bandCoord * 1.25 + 0.4);
      float bMid = 0.5 + 0.5 * sin(bandCoord * 2.45 + 1.15 + (w2 - 0.5) * 0.85);
      float bFine = 0.5 + 0.5 * sin(bandCoord * 4.8 + 2.1);
      float northZone = exp(-pow((lat - 0.24) / 0.24, 2.0));
      float eqBelt = exp(-pow((lat + 0.02) / 0.15, 2.0));
      float southZone = exp(-pow((lat + 0.28) / 0.20, 2.0));
      float polar = smoothstep(0.56, 0.98, abs(lat));

      vec3 cream = vec3(0.92, 0.82, 0.86);
      vec3 peach = vec3(0.86, 0.70, 0.78);
      vec3 lilac = vec3(0.65, 0.50, 0.79);
      vec3 mauve = vec3(0.50, 0.36, 0.66);
      vec3 plum = vec3(0.32, 0.19, 0.48);
      vec3 deepPole = vec3(0.19, 0.12, 0.33);

      vec3 col = mix(mauve, lilac, smoothstep(0.14, 0.86, bBroad));
      col = mix(col, peach, smoothstep(0.34, 0.92, bMid) * (0.44 + 0.38 * northZone + 0.22 * southZone));
      col = mix(col, cream, smoothstep(0.56, 0.98, bMid * 0.72 + bFine * 0.28) * (0.36 + 0.44 * northZone));
      col = mix(col, plum, eqBelt * (0.52 + 0.34 * (1.0 - bMid) + 0.24 * w2));

      // Swirling longitudinal cream festoons & dark clouds spaced around 360° for constant spin readability.
      float plume = pow(0.5 + 0.5 * sin(lon * 3.0 + lat * 7.5 + (w1 - 0.5) * 2.4), 3.0) * (1.0 - polar);
      col = mix(col, cream, plume * 0.34);
      float trough = pow(0.5 + 0.5 * sin(lon * 2.0 - lat * 6.0 + 1.8 + (w2 - 0.5) * 2.0), 3.2) * (1.0 - polar);
      col = mix(col, plum * 0.82, trough * 0.46);

      // 3 bold storms spaced ~120° apart so a distinct landmark is always sweeping across the sunlit face.
      float d1 = stormOval(lon, lat, 0.65, 0.22, 0.36, 0.15);
      col = mix(col, vec3(0.28, 0.14, 0.42), smoothstep(1.32, 0.86, d1) * 0.72);
      col = mix(col, vec3(0.95, 0.70, 0.74), smoothstep(0.92, 0.36, d1) * 0.92);
      col = mix(col, vec3(0.99, 0.90, 0.88), smoothstep(0.46, 0.08, d1) * 0.85);

      float d2 = stormOval(lon, lat, 2.75, 0.08, 0.30, 0.13);
      col = mix(col, vec3(0.32, 0.20, 0.50), smoothstep(1.30, 0.85, d2) * 0.68);
      col = mix(col, vec3(0.94, 0.86, 0.96), smoothstep(0.88, 0.24, d2) * 0.90);

      float d3 = stormOval(lon, lat, 4.85, 0.32, 0.34, 0.14);
      col = mix(col, vec3(0.90, 0.80, 0.92), smoothstep(1.28, 0.84, d3) * 0.55);
      col = mix(col, vec3(0.24, 0.14, 0.42), smoothstep(0.84, 0.20, d3) * 0.88);
      col = mix(col, vec3(0.76, 0.56, 0.94), smoothstep(0.38, 0.05, d3) * 0.75);

      col = mix(col, deepPole, polar * 0.74);
      return col;
    }

    void main() {
      // Camera setup: ray down -Z, planet framed so outer ring fills ~93% of canvas cleanly.
      vec3 roView = vec3(0.0, 0.0, 6.2);
      vec3 rdView = normalize(vec3(vUv.x * 0.352, vUv.y * 0.352, -1.0));

      // Fixed axial roll (~-14 deg, gently tilted to the right) with ultra-subtle organic breathing (<1 deg).
      float roll = -0.24 + 0.012 * sin(uTime * 0.52);
      float elev = 0.275 + 0.008 * cos(uTime * 0.44);
      float cR = cos(roll), sR = sin(roll);
      float cE = cos(elev), sE = sin(elev);

      // Transform view-space vectors into planet-local coordinates (equatorial ring lies on y = 0).
      vec3 ro = vec3(
        roView.x * cR + roView.y * sR,
        (-roView.x * sR + roView.y * cR) * cE + roView.z * sE,
        -(-roView.x * sR + roView.y * cR) * sE + roView.z * cE
      );
      vec3 rd = normalize(vec3(
        rdView.x * cR + rdView.y * sR,
        (-rdView.x * sR + rdView.y * cR) * cE + rdView.z * sE,
        -(-rdView.x * sR + rdView.y * cR) * sE + rdView.z * cE
      ));

      // Upper-left key sunlight matching the scene's lighting direction.
      vec3 lView = normalize(vec3(-0.56, 0.44, 0.70));
      vec3 L = normalize(vec3(
        lView.x * cR + lView.y * sR,
        (-lView.x * sR + lView.y * cR) * cE + lView.z * sE,
        -(-lView.x * sR + lView.y * cR) * sE + lView.z * cE
      ));

      // 1. Oblate sphere intersection (polar flatness 0.93 like Saturn).
      const float OB = 0.93;
      vec3 roS = vec3(ro.x, ro.y / OB, ro.z);
      vec3 rdS = vec3(rd.x, rd.y / OB, rd.z);
      float aS = dot(rdS, rdS);
      float bS = dot(roS, rdS);
      float cS = dot(roS, roS) - 1.0;
      float disc = bS * bS - aS * cS;
      float tSphere = 1e6;
      float sphereAlpha = 0.0;
      if (disc > -0.045) {
        float sqrtD = sqrt(max(disc, 0.0));
        tSphere = (-bS - sqrtD) / aS;
        sphereAlpha = smoothstep(-0.022, 0.022, disc);
      }

      // 2. Equatorial ring plane intersection (y = 0).
      float tRing = 1e6;
      float ringAlpha = 0.0;
      vec3 ringCol = vec3(0.0);
      if (abs(rd.y) > 0.0001) {
        float tr = -ro.y / rd.y;
        if (tr > 0.0) {
          vec3 pR = ro + rd * tr;
          float rR = length(pR.xz);
          float dens = ringDensity(rR);
          if (dens > 0.003) {
            tRing = tr;
            float rLon = atan(pR.z, pR.x) - uTime * 0.52;
            vec3 baseR = ringColor(rR, rLon);

            // Accurate planetary shadow cast onto the back side of the ring.
            vec3 pRS = vec3(pR.x, pR.y / OB, pR.z);
            vec3 lSN = normalize(vec3(L.x, L.y / OB, L.z));
            float bSh = dot(pRS, lSN);
            float dSh2 = max(dot(pRS, pRS) - bSh * bSh, 0.0);
            float pShadow = (bSh < 0.0) ? smoothstep(0.95, 1.045, sqrt(dSh2)) : 1.0;
            float litR = mix(0.09, 1.08, pShadow);

            // Subtle silver-violet back/front scattering boost near the bright upper-left rim.
            float phase = 0.90 + 0.14 * max(dot(normalize(pR), L), 0.0);
            ringCol = baseR * litR * phase + vec3(0.10, 0.06, 0.16) * (1.0 - pShadow) * 0.35;
            ringAlpha = dens * mix(0.86, 1.0, pShadow);
          }
        }
      }

      // 3. Shade the rotating gas giant sphere (with soft ring shadow across the sunlit face).
      vec3 planetCol = vec3(0.0);
      if (sphereAlpha > 0.001) {
        vec3 pS = ro + rd * tSphere;
        vec3 n = normalize(vec3(pS.x, pS.y / (OB * OB), pS.z));
        float ndl = max(dot(n, L), 0.0);
        float ndv = max(dot(n, -rd), 0.0);
        float wrapDiff = smoothstep(-0.18, 0.95, dot(n, L));

        // Ring shadow cast onto the planet surface where the sun passes through the ring plane.
        float rShadow = 1.0;
        if (L.y != 0.0) {
          float tSh = -pS.y / L.y;
          if (tSh > 0.0) {
            float rHit = length((pS + L * tSh).xz);
            rShadow = 1.0 - 0.56 * ringDensity(rHit);
          }
        }

        vec3 albedo = planetAlbedo(pS);
        float limb = pow(max(ndv, 0.0001), 0.28);
        float rimFres = pow(max(1.0 - ndv, 0.0001), 3.2) * (0.28 + 0.72 * wrapDiff);
        float spec = pow(max(dot(n, normalize(L - rd)), 0.0), 18.0) * ndl * 0.14;
        vec3 ambient = vec3(0.11, 0.07, 0.18);
        vec3 sunTint = vec3(1.08, 1.00, 1.04);
        planetCol = albedo * (ambient + sunTint * wrapDiff * rShadow * limb)
          + vec3(0.76, 0.62, 1.0) * rimFres * 0.62
          + vec3(1.0, 0.94, 0.98) * spec;
      }

      // Subtle soft lilac atmospheric halo around the planet disk (visible behind gaps & on dark space).
      float dCenter = length(vec2(vUv.x, vUv.y));
      float halo = exp(-pow(max(dCenter - 0.44, 0.0) / 0.16, 2.0)) * 0.20 * (1.0 - sphereAlpha);
      vec3 outCol = vec3(0.68, 0.52, 0.98) * halo;
      float outAlpha = halo;

      // Composite back-to-front using exact ray hit distances (tRing vs tSphere).
      bool ringFront = tRing < tSphere;
      if (!ringFront && ringAlpha > 0.001) {
        outCol = ringCol * ringAlpha + outCol * (1.0 - ringAlpha);
        outAlpha = ringAlpha + outAlpha * (1.0 - ringAlpha);
      }
      if (sphereAlpha > 0.001) {
        outCol = planetCol * sphereAlpha + outCol * (1.0 - sphereAlpha);
        outAlpha = sphereAlpha + outAlpha * (1.0 - sphereAlpha);
      }
      if (ringFront && ringAlpha > 0.001) {
        outCol = ringCol * ringAlpha + outCol * (1.0 - ringAlpha);
        outAlpha = ringAlpha + outAlpha * (1.0 - ringAlpha);
      }

      gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), clamp(outAlpha, 0.0, 1.0));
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

