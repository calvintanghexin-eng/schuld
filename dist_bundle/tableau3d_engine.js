// @ts-check
// Authentic WebGL2 MRT 1-bit "Return of the Obra Dinn" Woodcut Rendering Engine (v3 — 720p + GI/SSAO)
// for 《送终 · The Last Trade》 — Internal 1280x720 NearestFilter, Zero CDN.
//
// Core Lucas Pope cleanliness principles:
//   1. Balanced bright/dark woodcut lighting (~42-50% serene paper white, bold solid ink darks)
//      with real-time indoor bounce GI + 12-tap Blue-Noise-rotated dual-radius SSAO corner shading.
//   2. Exact 1:1 sphere-mapped 128x128 Void-and-Cluster Blue Noise (zero rotation shimmer, zero moire).
//   3. Razor-thin 1.0px forward-difference contours (Depth + Sharp Normal Crease + Semantic ID)
//      with adaptive inverted polarity & neighbor edge-suppression gating (no particle halos!).
//   4. Derivative-based `fwidth()` 1.0px engraved architectural seams with automatic distance fade.
//   5. Spot-color 1-bit dithering (S1 red/blue barber light & S3 #8a0b0b crimson blood):
//      strictly eaten into the same luminance + AO Blue-Noise dot matrix with feathered dot rims.

import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';

export const INTERNAL_W = 1280;
export const INTERNAL_H = 720;
const AO_W = INTERNAL_W >> 1;
const AO_H = INTERNAL_H >> 1;
const SHADOW_RES = 1024;
const BN_SIZE = 128;

export const SEMANTIC_MATS = {
  mat_skin:         { albedo: 0.86, spec: 0.08, shininess: 14, id: 12,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_eyes:         { albedo: 0.04, spec: 0.40, shininess: 32, id: 18,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_teeth:        { albedo: 0.92, spec: 0.16, shininess: 22, id: 22,  accent: 0, emissive: 0.0, edgeBoost: 0.8 },
  mat_hair:         { albedo: 0.08, spec: 0.04, shininess: 10, id: 28,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_brows:        { albedo: 0.04, spec: 0.02, shininess: 8,  id: 32,  accent: 0, emissive: 0.0, edgeBoost: 0.9 },
  mat_coat:         { albedo: 0.07, spec: 0.02, shininess: 8,  id: 40,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_shirt:        { albedo: 0.62, spec: 0.03, shininess: 8,  id: 48,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_pants:        { albedo: 0.18, spec: 0.02, shininess: 8,  id: 56,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_shoes:        { albedo: 0.06, spec: 0.08, shininess: 16, id: 62,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_wound:        { albedo: 0.34, spec: 0.45, shininess: 30, id: 70,  accent: 3, emissive: 0.0, edgeBoost: 0.0 },
  mat_stain:        { albedo: 0.38, spec: 0.25, shininess: 20, id: 74,  accent: 3, emissive: 0.0, edgeBoost: 0.0 },
  mat_wood:         { albedo: 0.36, spec: 0.04, shininess: 10, id: 84,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_wood_dark:    { albedo: 0.11, spec: 0.03, shininess: 10, id: 92,  accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_metal:        { albedo: 0.72, spec: 0.50, shininess: 36, id: 102, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_metal_dark:   { albedo: 0.14, spec: 0.30, shininess: 24, id: 110, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_blade:        { albedo: 0.94, spec: 0.75, shininess: 48, id: 118, accent: 0, emissive: 0.16, edgeBoost: 1.0 },
  mat_horn:         { albedo: 0.06, spec: 0.42, shininess: 38, id: 124, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_stone:        { albedo: 0.50, spec: 0.03, shininess: 8,  id: 132, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_ceramic:      { albedo: 0.88, spec: 0.32, shininess: 30, id: 140, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_mirror:       { albedo: 0.90, spec: 0.65, shininess: 48, id: 148, accent: 0, emissive: 0.10, edgeBoost: 1.0 },
  mat_glass:        { albedo: 0.10, spec: 0.40, shininess: 32, id: 154, accent: 0, emissive: 0.0, edgeBoost: 0.8 },
  mat_paper:        { albedo: 0.84, spec: 0.02, shininess: 6,  id: 162, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_tag:          { albedo: 0.94, spec: 0.01, shininess: 6,  id: 168, accent: 0, emissive: 0.10, edgeBoost: 1.0 },
  mat_twine:        { albedo: 0.12, spec: 0.02, shininess: 6,  id: 174, accent: 0, emissive: 0.0, edgeBoost: 0.9 },
  mat_fabric:       { albedo: 0.66, spec: 0.02, shininess: 6,  id: 182, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_coal:         { albedo: 0.07, spec: 0.18, shininess: 18, id: 190, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_ash:          { albedo: 0.80, spec: 0.02, shininess: 6,  id: 198, accent: 0, emissive: 0.08, edgeBoost: 1.0 },
  mat_ember:        { albedo: 1.00, spec: 0.0,  shininess: 8,  id: 204, accent: 0, emissive: 1.0, edgeBoost: 0.0 },
  mat_foam:         { albedo: 0.94, spec: 0.04, shininess: 10, id: 210, accent: 0, emissive: 0.0, edgeBoost: 0.8 },
  mat_dark_plastic: { albedo: 0.08, spec: 0.28, shininess: 26, id: 216, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_leather:      { albedo: 0.08, spec: 0.26, shininess: 24, id: 222, accent: 0, emissive: 0.0, edgeBoost: 1.0 },
  mat_accent_red:   { albedo: 0.72, spec: 0.20, shininess: 24, id: 230, accent: 1, emissive: 0.65, edgeBoost: 1.0 },
  mat_accent_blue:  { albedo: 0.72, spec: 0.20, shininess: 24, id: 234, accent: 2, emissive: 0.65, edgeBoost: 1.0 },
  mat_smoke:        { albedo: 0.90, spec: 0.0,  shininess: 4,  id: 240, accent: 0, emissive: 0.24, edgeBoost: 0.0 },
  mat_snow:         { albedo: 0.96, spec: 0.08, shininess: 14, id: 244, accent: 0, emissive: 0.14, edgeBoost: 0.0 },
  mat_tile:         { albedo: 0.78, spec: 0.14, shininess: 20, id: 248, accent: 0, emissive: 0.0, edgeBoost: 0.9 },
  mat_brick:        { albedo: 0.68, spec: 0.02, shininess: 8,  id: 251, accent: 0, emissive: 0.0, edgeBoost: 0.9 },
  mat_chalk:        { albedo: 1.00, spec: 0.0,  shininess: 4,  id: 253, accent: 0, emissive: 0.98, edgeBoost: 0.0 },
};

function srgbColor(hex) {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Color().setRGB(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, THREE.NoColorSpace);
}

// Bit-exact strictly quantized palettes (per Q2) + balanced Obra Dinn contrast ramp + SSAO strength!
export const SCENE_PALETTES = {
  cg_corpse_zhou: {
    dark: srgbColor('#0d1016'),
    light: srgbColor('#e5e9ec'),
    red: srgbColor('#d62828'),
    blue: srgbColor('#2563eb'),
    crimson: srgbColor('#0d1016'),
    allowPole: true,
    allowCrimson: false,
    edgeInvertMid: 0.38,
    depthThresh: 0.048,
    normThresh: 0.72,
    blackCut: 0.19,
    whiteCut: 0.59,
    aoStrength: 0.88,
  },
  cg_corpse_li: {
    dark: srgbColor('#0f1012'),
    light: srgbColor('#e2e5e0'),
    red: srgbColor('#e2e5e0'),
    blue: srgbColor('#e2e5e0'),
    crimson: srgbColor('#0f1012'),
    allowPole: false,
    allowCrimson: false,
    edgeInvertMid: 0.37,
    depthThresh: 0.048,
    normThresh: 0.72,
    blackCut: 0.19,
    whiteCut: 0.57,
    aoStrength: 0.92,
  },
  cg_corpse_chen: {
    dark: srgbColor('#100d0c'),
    light: srgbColor('#eae3d2'),
    red: srgbColor('#eae3d2'),
    blue: srgbColor('#eae3d2'),
    crimson: srgbColor('#8a0b0b'),
    allowPole: false,
    allowCrimson: true,
    edgeInvertMid: 0.37,
    depthThresh: 0.048,
    normThresh: 0.72,
    blackCut: 0.20,
    whiteCut: 0.58,
    aoStrength: 0.92,
  },
};

/**
 * Fast 128x128 toroidal Void-and-Cluster isotropic Blue Noise texture (~35ms once at boot),
 * matching Lucas Pope's 128x128 blue-noise field with localized +-5 Gaussian kernel + row caches.
 */
function createBlueNoiseTexture() {
  const N = BN_SIZE;
  const SHIFT = Math.round(Math.log2(N));
  const MASK = N - 1;
  const total = N * N;
  const RAD = 5;
  const K = RAD * 2 + 1;
  const kernel = new Float32Array(K * K);
  const inv2s2 = 1.0 / (2.0 * 1.55 * 1.55);
  for (let dy = -RAD; dy <= RAD; dy++) {
    for (let dx = -RAD; dx <= RAD; dx++) {
      kernel[(dy + RAD) * K + (dx + RAD)] = Math.exp(-(dx * dx + dy * dy) * inv2s2);
    }
  }

  const grid = new Uint8Array(total);
  const rank = new Uint16Array(total);
  const energy = new Float32Array(total);
  const rowMaxVal = new Float32Array(N);
  const rowMaxIdx = new Int32Array(N);
  const rowMinVal = new Float32Array(N);
  const rowMinIdx = new Int32Array(N);

  const rebuildRow = (y) => {
    const base = y * N;
    let mxV = -1e9, mxI = -1, mnV = 1e9, mnI = -1;
    for (let x = 0; x < N; x++) {
      const i = base + x;
      const e = energy[i];
      if (grid[i]) {
        if (e > mxV) { mxV = e; mxI = i; }
      } else {
        if (e < mnV) { mnV = e; mnI = i; }
      }
    }
    rowMaxVal[y] = mxV; rowMaxIdx[y] = mxI;
    rowMinVal[y] = mnV; rowMinIdx[y] = mnI;
  };

  const setCell = (idx, on) => {
    grid[idx] = on ? 1 : 0;
    const sign = on ? 1.0 : -1.0;
    const px = idx & MASK;
    const py = idx >> SHIFT;
    for (let dy = -RAD; dy <= RAD; dy++) {
      const y = (py + dy) & MASK;
      const rOff = y * N;
      const kOff = (dy + RAD) * K;
      for (let dx = -RAD; dx <= RAD; dx++) {
        energy[rOff + ((px + dx) & MASK)] += sign * kernel[kOff + dx + RAD];
      }
      rebuildRow(y);
    }
  };

  const findTightest = () => {
    let bestV = -1e9, bestI = -1;
    for (let y = 0; y < N; y++) {
      if (rowMaxIdx[y] >= 0 && rowMaxVal[y] > bestV) {
        bestV = rowMaxVal[y]; bestI = rowMaxIdx[y];
      }
    }
    return bestI;
  };
  const findLargestVoid = () => {
    let bestV = 1e9, bestI = -1;
    for (let y = 0; y < N; y++) {
      if (rowMinIdx[y] >= 0 && rowMinVal[y] < bestV) {
        bestV = rowMinVal[y]; bestI = rowMinIdx[y];
      }
    }
    return bestI;
  };

  for (let y = 0; y < N; y++) rebuildRow(y);

  let seed = 19931127;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const initCount = Math.floor(total * 0.095);
  let placed = 0;
  while (placed < initCount) {
    const k = Math.floor(rand() * total);
    if (!grid[k]) { setCell(k, true); placed++; }
  }
  const swapIters = Math.floor(total * 0.065);
  for (let it = 0; it < swapIters; it++) {
    const c = findTightest();
    setCell(c, false);
    const v = findLargestVoid();
    setCell(v, true);
    if (v === c) break;
  }

  const g0 = grid.slice();
  const e0 = energy.slice();

  for (let r = initCount - 1; r >= 0; r--) {
    const c = findTightest();
    setCell(c, false);
    rank[c] = r;
  }

  grid.set(g0);
  energy.set(e0);
  for (let y = 0; y < N; y++) rebuildRow(y);
  for (let r = initCount; r < total; r++) {
    const v = findLargestVoid();
    setCell(v, true);
    rank[v] = r;
  }

  const rgba = new Uint8Array(total * 4);
  for (let i = 0; i < total; i++) {
    const u = (rank[i] + 0.5) / total;
    const v = Math.floor(u * 255);
    const ang = u * Math.PI * 2.0;
    rgba[i * 4] = v;
    rgba[i * 4 + 1] = Math.max(0, Math.min(255, Math.round((Math.cos(ang) * 0.5 + 0.5) * 255)));
    rgba[i * 4 + 2] = Math.max(0, Math.min(255, Math.round((Math.sin(ang) * 0.5 + 0.5) * 255)));
    rgba[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(rgba, N, N, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

// ==============================================================================
// SHADOW MAP SHADER (24-bit RGB packed linear depth)
// ==============================================================================
const SHADOW_VERT = /* glsl */ `
  out float vDepth;
  uniform float uShadowFar;
  void main() {
    vec4 wp = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
    #endif
    vec4 vp = modelViewMatrix * wp;
    vDepth = clamp(-vp.z / uShadowFar, 0.0, 1.0);
    gl_Position = projectionMatrix * vp;
  }
`;

const SHADOW_FRAG = /* glsl */ `
  precision highp float;
  in float vDepth;
  out vec4 outDepth;
  void main() {
    float d = clamp(vDepth, 0.0, 0.999999);
    float r = floor(d * 255.0);
    float rem = d * 255.0 - r;
    float g = floor(rem * 255.0);
    float b = floor((rem * 255.0 - g) * 255.0);
    outDepth = vec4(r / 255.0, g / 255.0, b / 255.0, 1.0);
  }
`;

// ==============================================================================
// SINGLE-PASS MRT G-BUFFER + LIGHTING + 1PX ENGRAVED ARCHITECTURAL SEAMS
// ==============================================================================
const MRT_VERT = /* glsl */ `
  out vec3 vWorldPos;
  out vec3 vWorldNorm;
  out vec3 vViewNorm;
  out float vViewDepth;
  out vec3 vVertCol;
  out vec2 vUv;
  out vec4 vShadowClip;

  uniform mat4 uShadowProjView;

  void main() {
    vec4 lp = vec4(position, 1.0);
    vec3 ln = normal;
    #ifdef USE_INSTANCING
      lp = instanceMatrix * lp;
      ln = mat3(instanceMatrix) * ln;
    #endif
    vec4 wp = modelMatrix * lp;
    vec4 vp = viewMatrix * wp;
    vWorldPos = wp.xyz;
    vWorldNorm = normalize(mat3(modelMatrix) * ln);
    vViewNorm = normalize(mat3(viewMatrix) * vWorldNorm);
    vViewDepth = -vp.z;
    #if defined(USE_COLOR_ALPHA)
      vVertCol = color.rgb;
    #elif defined(USE_COLOR)
      vVertCol = color;
    #else
      vVertCol = vec3(1.0);
    #endif
    #ifdef USE_MAP_TEX
      vUv = uv;
    #else
      vUv = vec2(0.0);
    #endif
    // For perspective shadowCam, vShadowClip.w == -(uShadowView * wp).z algebraically!
    vShadowClip = uShadowProjView * wp;
    gl_Position = projectionMatrix * vp;
  }
`;

const MRT_FRAG = /* glsl */ `
  precision highp float;

  in vec3 vWorldPos;
  in vec3 vWorldNorm;
  in vec3 vViewNorm;
  in float vViewDepth;
  in vec3 vVertCol;
  in vec2 vUv;
  in vec4 vShadowClip;

  // RT0: r=lit luminance, g=accentCode (0/0.33/0.67/1.0), b=accentStrength (or 1.0 forced white), a=1(geom)
  // RT1: rgb=viewNorm*0.5+0.5, a=edgeControl (0..0.5=no edge, 0.72=normal edge, 1.0=forced 1px engraved seam!)
  // RT2: rg=16bit linearDepth, b=semantic obj/mat ID, a=occluder/pole flag (0=ignore, 0.25=pole, 1=solid)
  layout(location = 0) out vec4 outRT0;
  layout(location = 1) out vec4 outRT1;
  layout(location = 2) out vec4 outRT2;

  uniform float uAlbedo;
  uniform float uSpec;
  uniform float uShininess;
  uniform float uMatId;
  uniform float uAccent;       // 0=none, 1=red, 2=blue, 3=crimson
  uniform float uEmissive;
  uniform float uEdgeBoost;
  uniform float uFeather;      // 1.0 = dissolve outer edges via vVertCol.r & Blue Noise (blood pools/snow!)
  uniform float uStreak;       // 1.0 = add subtle dry-brush cloth wipe streaks inside crimson stain
  uniform int uPattern;        // 0=none, 1=tile, 2=plank, 3=brick, 4=concrete-clean
  uniform float uPatternScale;
  uniform float uFar;
  uniform float uUseMap;
  uniform float uCutout;
  uniform sampler2D uMap;
  uniform sampler2D uBlueNoise;

  uniform vec3 uLightPos[4];
  uniform vec3 uLightDir[4];
  uniform vec4 uLightParams[4];
  uniform float uLightAccent[4];
  uniform int uLightCount;
  uniform float uAmbLow;
  uniform float uAmbHigh;
  uniform vec3 uRimDir;
  uniform float uRimStrength;
  uniform float uFogStart;
  uniform float uFogEnd;
  uniform int uShadowLightIdx;
  uniform float uShadowFar;
  uniform float uShadowBias;
  uniform float uReceiveShadow;
  uniform sampler2D uShadowMap;

  float unpackDepth(vec3 c) {
    return (c.r * 255.0 + c.g + c.b * (1.0 / 255.0)) * (1.0 / 255.0);
  }

  float sampleShadow(float rawNdl) {
    if (uReceiveShadow < 0.5) return 1.0;
    float shZ = vShadowClip.w;
    if (shZ <= 0.02) return 1.0;
    vec2 suv = (vShadowClip.xy / shZ) * 0.5 + 0.5;
    if (suv.x < 0.01 || suv.x > 0.99 || suv.y < 0.01 || suv.y > 0.99) return 1.0;
    float curD = clamp(shZ / uShadowFar, 0.0, 1.0);
    float slope = (1.0 - max(rawNdl, 0.0)) * 0.0032;
    float cmp = curD - (uShadowBias + slope);
    // Pre-packed (cos, sin) rotation in Blue Noise GB channels — zero per-pixel trig!
    vec2 cs = texelFetch(uBlueNoise, ivec2(gl_FragCoord.xy) & (${BN_SIZE} - 1), 0).gb * 2.0 - 1.0;
    vec2 off = cs * (0.68 / ${SHADOW_RES}.0);
    float lit = 0.0;
    lit += (cmp <= unpackDepth(textureLod(uShadowMap, suv + off, 0.0).rgb)) ? 0.5 : 0.0;
    lit += (cmp <= unpackDepth(textureLod(uShadowMap, suv - off, 0.0).rgb)) ? 0.5 : 0.0;
    return lit;
  }

  #ifdef USE_PATTERN
  // Exact 1.0-pixel derivative hairline with automatic distance moire fade (zero dirty checkerboard!)
  float seam1D(float coord, float widthPx) {
    float f = abs(fract(coord - 0.5) - 0.5);
    float fw = max(fwidth(coord), 0.0015);
    float fade = 1.0 - smoothstep(0.16, 0.30, fw);
    return (1.0 - step(fw * widthPx, f)) * fade;
  }
  #endif

  void main() {
    #ifdef USE_ALPHA_DISCARD
    // Organic 1-bit stipple dissolve on outer perimeter of blood pools, smears & snow patches!
    if (uFeather > 0.5) {
      float bnWorld = texelFetch(uBlueNoise, ivec2(gl_FragCoord.xy) & (${BN_SIZE} - 1), 0).r;
      float organic = sin(vWorldPos.x * 34.0 + vWorldPos.z * 21.0) * 0.09
                    + cos(vWorldPos.x * 58.0 - vWorldPos.z * 47.0) * 0.06;
      float mask = clamp(vVertCol.r + organic, 0.0, 1.0);
      if (mask < 0.04 || (mask < 0.96 && mask <= bnWorld)) {
        discard;
      }
    }
    #endif

    vec3 N = normalize(vWorldNorm);
    if (!gl_FrontFacing) N = -N;
    vec3 VN = normalize(vViewNorm);
    if (!gl_FrontFacing) VN = -VN;

    // When uFeather is active, vVertCol holds perimeter fade mask (not wrinkle albedo darkening)
    float vcLum = (uFeather > 0.5) ? 1.0 : clamp(dot(vVertCol, vec3(0.299, 0.587, 0.114)), 0.42, 1.12);
    float albedo = uAlbedo * vcLum;
    float emissive = uEmissive;
    float seam = 0.0;
    bool forceDarkInk = false;

    #ifdef USE_MAP_TEX
    if (uUseMap > 0.5) {
      vec4 tc = textureLod(uMap, vUv, 0.0);
      if (uCutout > 0.5) {
        #ifdef USE_ALPHA_DISCARD
        if (tc.a < 0.42) discard;
        #endif
        if (tc.r < 0.45) {
          albedo = 0.0;
          emissive = 0.0;
          forceDarkInk = true;
        } else {
          albedo = 1.0;
          emissive = 1.0;
        }
      } else {
        if (tc.r < 0.48) {
          albedo = 0.0;
          emissive = 0.0;
        } else {
          albedo = max(albedo, 0.92);
        }
      }
    }
    #endif

    #ifdef USE_PATTERN
    if (uPattern == 1) {
      vec2 tc = (abs(N.y) > 0.7) ? vWorldPos.xz : vec2(abs(N.x) > 0.7 ? vWorldPos.z : vWorldPos.x, vWorldPos.y);
      tc *= uPatternScale;
      seam = max(seam1D(tc.x, 0.52), seam1D(tc.y, 0.52));
    } else if (uPattern == 2) {
      vec2 pc = (abs(N.y) > 0.7) ? vWorldPos.xz : vec2(abs(N.x) > 0.7 ? vWorldPos.z : vWorldPos.x, vWorldPos.y);
      seam = seam1D(pc.x * uPatternScale, 0.55);
      float col = floor(pc.x * uPatternScale);
      seam = max(seam, seam1D(pc.y * 0.65 + col * 0.37, 0.45));
    } else if (uPattern == 3) {
      float horiz = (abs(N.x) > 0.7) ? vWorldPos.z : vWorldPos.x;
      float vy = vWorldPos.y * 10.2;
      float row = floor(vy);
      float vx = horiz * 3.4 + mod(row, 2.0) * 0.5;
      seam = max(seam1D(vy, 0.48), seam1D(vx, 0.44));
    } else if (uPattern == 4) {
      vec2 fc = vWorldPos.xz * 1.15;
      seam = max(seam1D(fc.x, 0.48), seam1D(fc.y, 0.48));
    }
    #endif

    float lum = 0.0;
    float redHit = 0.0;
    float blueHit = 0.0;
    bool skipLight = forceDarkInk || (emissive > 0.92 && uAccent < 0.5);

    if (!skipLight) {
      vec3 V = normalize(cameraPosition - vWorldPos);
      float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
      float wallMid = 1.0 - abs(N.y);
      float amb = mix(uAmbLow, uAmbHigh, hemi) + wallMid * (uAmbHigh * 0.24);
      lum = albedo * amb * mix(0.86, 1.0, smoothstep(0.0, 0.12, vWorldPos.y));

      for (int i = 0; i < 4; i++) {
        if (i >= uLightCount) break;
        float intensity = uLightParams[i].x;
        if (intensity <= 0.001) continue;
        vec3 toL = uLightPos[i] - vWorldPos;
        float range = max(0.1, uLightParams[i].y);
        float distSq = dot(toL, toL);
        if (distSq >= range * range) continue;
        float invDist = inversesqrt(max(distSq, 1e-8));
        float dist = distSq * invDist;
        vec3 L = toL * invDist;
        float rawNdl = dot(N, L);
        // Back-facing pixels away from non-shadow lights contribute 0 diffuse & 0 spec
        if (rawNdl <= -0.14 && i != uShadowLightIdx) continue;

        float spot = 1.0;
        float cosOuter = uLightParams[i].z;
        if (cosOuter > -1.5) {
          float cd = dot(-L, uLightDir[i]);
          if (cd <= cosOuter) continue;
          spot = smoothstep(cosOuter, uLightParams[i].w, cd);
        }

        float att = 1.0 - dist / range;
        att = att * att / (1.0 + 0.12 * distSq);
        float energy = intensity * att * spot;

        // Evaluate rawNdl BEFORE sampling shadow map (skips ~50% of shadow fetches on back faces!)
        if (rawNdl <= -0.14) {
          float bounceWrap = 0.35 + 0.65 * (rawNdl * 0.5 + 0.5);
          lum += albedo * bounceWrap * 0.09 * energy;
          continue;
        }

        float sh = (i == uShadowLightIdx) ? sampleShadow(rawNdl) : 1.0;
        float diff = (rawNdl + 0.14) * (1.0 / 1.14);
        float spec = 0.0;
        if (uSpec > 0.005 && rawNdl > 0.0 && sh > 0.01) {
          vec3 H = normalize(L + V);
          float ndh = dot(N, H);
          if (ndh > 0.22) spec = pow(ndh, uShininess) * uSpec;
        }

        lum += (albedo * diff + spec) * energy * sh;
        if (i == uShadowLightIdx && sh < 0.99) {
          float bounceWrap = 0.35 + 0.65 * (rawNdl * 0.5 + 0.5);
          lum += albedo * bounceWrap * 0.09 * energy * (1.0 - sh);
        }

        float la = uLightAccent[i];
        if (la > 0.5 && sh > 0.01) {
          float hit = (diff * 0.85 + spec * 1.2) * energy * sh;
          if (la < 1.5) redHit += hit;
          else blueHit += hit;
        }
      }

      // Fast Fresnel approximation (x^3.5, zero pow() calls!) on medium/bright surfaces only
      if (uRimStrength > 0.001 && albedo > 0.16) {
        float rimMask = max(dot(N, uRimDir), 0.0);
        if (rimMask > 0.001) {
          float fx = 1.0 - max(dot(N, V), 0.0);
          float fres = (fx * fx) * (fx * sqrt(max(fx, 0.0)));
          lum += fres * uRimStrength * rimMask;
        }
      }
    }

    // Dry-brush razor-wipe & soaked-cloth stipple modulation for crimson stains
    float bloodShade = 0.0;
    if (uAccent > 2.5) {
      float poolFall = (uFeather > 0.5) ? smoothstep(0.0, 0.78, vVertCol.r) : 1.0;
      float clot = sin(vWorldPos.x * 28.0 + vWorldPos.z * 24.0) * 0.12
                 + cos(vWorldPos.y * 36.0 - vWorldPos.x * 32.0) * 0.10;
      float wipeGrain = (uStreak > 0.5) ? sin(vWorldPos.x * 165.0) * 0.16 : 0.0;
      bloodShade = clamp(lum * 1.18 * poolFall + 0.14 * poolFall + clot + wipeGrain, 0.0, 1.0);
    }

    lum = max(lum, emissive);
    float fog = smoothstep(uFogStart, uFogEnd, vViewDepth);
    lum = clamp(lum * (1.0 - fog * 0.85), 0.0, 1.0);

    float accCode = 0.0;
    float accAmt = 0.0;
    if (uAccent > 2.5) {
      accCode = 1.0;
      accAmt = bloodShade;
    } else if (uAccent > 0.5 && uAccent < 1.5) {
      accCode = 0.333;
      accAmt = clamp(lum * 1.15, 0.0, 1.0);
    } else if (uAccent >= 1.5 && uAccent <= 2.5) {
      accCode = 0.667;
      accAmt = clamp(lum * 1.15, 0.0, 1.0);
    } else if (redHit > blueHit + 0.04 && redHit > 0.18) {
      accCode = 0.333;
      accAmt = clamp((redHit - 0.14) * 1.35, 0.0, 1.0);
    } else if (blueHit > redHit + 0.04 && blueHit > 0.18) {
      accCode = 0.667;
      accAmt = clamp((blueHit - 0.14) * 1.35, 0.0, 1.0);
    }

    float ld = clamp(vViewDepth / uFar, 0.0, 0.9999);
    float ld255 = ld * 255.0;
    float dHi = floor(ld255) * (1.0 / 255.0);
    float dLo = fract(ld255);

    float edgeCtrl = (seam > 0.5) ? 1.0 : (uEdgeBoost > 0.3 ? 0.72 : 0.0);
    outRT0 = vec4(lum, accCode, (emissive > 0.92 && accCode < 0.1) ? 1.0 : accAmt, 1.0);
    outRT1 = vec4(VN * 0.5 + 0.5, edgeCtrl);
    float rt2a = (edgeCtrl < 0.45) ? 0.0 : ((uAccent > 0.5 && uAccent < 2.5) ? 0.25 : 1.0);
    outRT2 = vec4(dHi, dLo, uMatId * (1.0 / 255.0), rt2a);
  }
`;

// ==============================================================================
// POST-PROCESS SHADER: ULTRA-CLEAN 1.0PX FORWARD-DIFF EDGES + S-CURVE CRUSH +
// PURE SPHERE-MAPPED 128x128 BLUE NOISE + 1-BIT MONOCHROME / SPOT-COLOR + DEBUG PASSES
// ==============================================================================
const POST_VERT = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Half-resolution (640x360) single-texture 8-tap dual-radius Blue-Noise-rotated SSAO pass.
// Reads ONLY uRT2 per tap (1 fetch vs 3) at 1/4 pixel count = 18x fewer SSAO texture fetches!
const AO_FRAG = /* glsl */ `
  precision highp float;

  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uRT1;
  uniform sampler2D uRT2;
  uniform sampler2D uBlueNoise;
  uniform float uAoStrength;
  uniform float uFar;
  uniform float uTanHalfFov;
  uniform float uAspect;

  vec3 reconstructViewPos(vec2 uv, float linZ, float tanX) {
    vec2 ndc = uv * 2.0 - 1.0;
    return vec3(ndc.x * tanX * linZ, ndc.y * uTanHalfFov * linZ, -linZ);
  }

  void main() {
    if (uAoStrength <= 0.001) { fragColor = vec4(1.0); return; }
    vec4 rt2 = textureLod(uRT2, vUv, 0.0);
    float dNorm = rt2.r + rt2.g * (1.0 / 255.0);
    if (dNorm >= 0.998) { fragColor = vec4(1.0); return; }

    vec3 vn = textureLod(uRT1, vUv, 0.0).rgb * 2.0 - 1.0;
    vec2 cs = texelFetch(uBlueNoise, ivec2(gl_FragCoord.xy) & (${BN_SIZE} - 1), 0).gb * 2.0 - 1.0;
    mat2 rot = mat2(cs.x, -cs.y, cs.y, cs.x);

    float linZ = max(0.05, dNorm * uFar);
    float tanX = uTanHalfFov * uAspect;
    vec3 P = reconstructViewPos(vUv, linZ, tanX);

    const vec2 TAPS[8] = vec2[8](
      vec2( 0.30,  0.04), vec2(-0.34,  0.32), vec2( 0.06, -0.54), vec2( 0.56,  0.42),
      vec2(-0.74, -0.10), vec2( 0.42, -0.76), vec2(-0.48,  0.78), vec2( 0.90,  0.22)
    );

    float projScaleY = 1.0 / (2.0 * max(uTanHalfFov, 0.12) * linZ);
    float projScaleX = projScaleY / max(uAspect, 0.25);
    float occ = 0.0;

    for (int i = 0; i < 8; i++) {
      bool isWide = (i >= 4);
      float worldR = isWide ? 0.56 : 0.21;
      vec2 dir2 = rot * TAPS[i];
      vec2 offUv = vec2(dir2.x * worldR * projScaleX, dir2.y * worldR * projScaleY);
      float maxUv = isWide ? 0.055 : 0.024;
      float offLenSq = dot(offUv, offUv);
      if (offLenSq > maxUv * maxUv) offUv *= (maxUv * inversesqrt(offLenSq));

      vec2 suv = vUv + offUv;
      if (suv.x <= 0.002 || suv.x >= 0.998 || suv.y <= 0.002 || suv.y >= 0.998) continue;
      vec4 st2 = textureLod(uRT2, suv, 0.0);
      if (st2.a < 0.10) continue;
      float sdNorm = st2.r + st2.g * (1.0 / 255.0);
      if (sdNorm >= 0.998) continue;

      vec3 Q = reconstructViewPos(suv, sdNorm * uFar, tanX);
      vec3 diff = Q - P;
      float distSq = dot(diff, diff);
      if (distSq < 0.000064) continue;
      float invDist = inversesqrt(distSq);
      float dist = distSq * invDist;
      float nd = max(dot(vn, diff * invDist) - 0.14, 0.0);
      if (nd <= 0.0) continue;
      float rangeW = smoothstep(worldR * 1.48, worldR * 0.18, dist);
      float w = isWide ? 0.88 : 1.15;
      occ += (nd / (1.0 + distSq * 2.2)) * rangeW * w;
    }

    float rawAo = 1.0 - clamp((occ * (1.0 / 8.0)) * 2.85 * uAoStrength, 0.0, 0.86);
    fragColor = vec4(rawAo, rawAo, rawAo, 1.0);
  }
`;

const POST_FRAG = /* glsl */ `
  precision highp float;

  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uRT0;
  uniform sampler2D uRT1;
  uniform sampler2D uRT2;
  uniform sampler2D uAO;
  uniform sampler2D uBlueNoise;
  uniform vec2 uRes;

  uniform vec3 uColDark;
  uniform vec3 uColLight;
  uniform vec3 uColRed;
  uniform vec3 uColBlue;
  uniform vec3 uColCrimson;
  uniform float uAllowPole;
  uniform float uAllowCrimson;
  uniform float uDebugPass;

  uniform float uEdgeInvertMid;
  uniform float uDepthThresh;
  uniform float uNormThresh;
  uniform float uBlackCut;
  uniform float uWhiteCut;
  uniform float uAoStrength;
  uniform float uFar;
  uniform float uCollapse;

  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamForward;
  uniform float uTanHalfFov;
  uniform float uAspect;

  float unpackD(vec4 t) {
    return t.r + t.g * (1.0 / 255.0);
  }

  void main() {
    ivec2 ipx = ivec2(gl_FragCoord.xy);
    ivec2 maxPx = ivec2(uRes) - 1;
    ivec2 ipxR = min(ipx + ivec2(1, 0), maxPx);
    ivec2 ipxB = min(ipx + ivec2(0, 1), maxPx);

    vec4 rt0 = texelFetch(uRT0, ipx, 0);
    float hasG = rt0.a;

    // Optional Debug Pipeline Visualization Passes (ONLY active in debug mode!)
    if (uDebugPass > 0.5 && uDebugPass < 4.5) {
      if (hasG < 0.5) { fragColor = vec4(0.04, 0.04, 0.05, 1.0); return; }
      if (uDebugPass < 1.5) {
        fragColor = vec4(vec3(rt0.r), 1.0);
        return;
      } else if (uDebugPass < 2.5) {
        float aoDbg = (uAoStrength > 0.001) ? textureLod(uAO, vUv, 0.0).r : 1.0;
        fragColor = vec4(vec3(aoDbg), 1.0);
        return;
      } else if (uDebugPass < 3.5) {
        fragColor = vec4(texelFetch(uRT1, ipx, 0).rgb, 1.0);
        return;
      } else {
        float d0Dbg = unpackD(texelFetch(uRT2, ipx, 0));
        float dv = clamp(1.0 - (d0Dbg * uFar) * (1.0 / 5.5), 0.0, 1.0);
        fragColor = vec4(vec3(dv), 1.0);
        return;
      }
    }
    if (uDebugPass > 5.5) {
      if (hasG < 0.5) { fragColor = vec4(0.04, 0.04, 0.05, 1.0); return; }
      float accCodeD = rt0.g;
      float accAmtD = rt0.b;
      vec3 c = vec3(rt0.r * 0.25);
      if (accCodeD > 0.85) c = mix(vec3(0.10, 0.01, 0.01), vec3(0.85, 0.08, 0.08), accAmtD);
      else if (accCodeD > 0.18 && accCodeD < 0.50) c = mix(c, vec3(0.92, 0.18, 0.18), accAmtD);
      else if (accCodeD >= 0.50 && accCodeD < 0.82) c = mix(c, vec3(0.18, 0.44, 0.96), accAmtD);
      fragColor = vec4(c, 1.0);
      return;
    }

    float hasR = texelFetch(uRT0, ipxR, 0).a;
    float hasB = texelFetch(uRT0, ipxB, 0).a;

    // Early void exit BEFORE sphere-mapped Blue-Noise trigonometry (when not collapsing!)
    if (hasG < 0.5 && uCollapse <= 0.001) {
      if (uDebugPass > 4.5) {
        fragColor = vec4(vec3((hasR > 0.5 || hasB > 0.5) ? 1.0 : 0.04), 1.0);
        return;
      }
      fragColor = vec4((hasR > 0.5 || hasB > 0.5) ? uColLight : uColDark, 1.0);
      return;
    }

    vec4 rt1 = texelFetch(uRT1, ipx, 0);
    vec4 rt2 = texelFetch(uRT2, ipx, 0);
    float accCode = rt0.g;
    float accAmt = rt0.b;

    // Forced crisp pure-white emissives (white chalk writing, naked lightbulb, stove ember core)
    if (uDebugPass < 0.5 && uCollapse <= 0.001 && accCode < 0.1 && accAmt > 0.96 && rt0.r > 0.85) {
      fragColor = vec4(uColLight, 1.0);
      return;
    }

    // Exact 1:1 Lucas Pope Sphere-Mapped 128x128 Blue Noise (1.0 texel == 1.0 screen pixel at 1280x720!)
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 ray = normalize(uCamForward + uCamRight * (ndc.x * uTanHalfFov * uAspect) + uCamUp * (ndc.y * uTanHalfFov));
    float yaw = atan(ray.x, ray.z);
    float pitch = asin(clamp(ray.y, -0.998, 0.998));
    float sphereScale = uRes.y / (2.0 * max(uTanHalfFov, 0.1));
    vec2 spherePx = vec2(yaw, pitch) * sphereScale;
    float poleBlend = smoothstep(0.78, 0.96, abs(ray.y));
    vec2 ditherPx = mix(spherePx, gl_FragCoord.xy, poleBlend);
    float bn = texelFetch(uBlueNoise, ivec2(floor(ditherPx)) & (${BN_SIZE} - 1), 0).r;

    // Cross-dimensional camera flash -> 1-bit Blue-Noise collapse!
    if (uCollapse > 0.001) {
      if (uCollapse > 0.70 || (uCollapse * (1.0 / 0.70)) > bn * 0.94 + 0.03) {
        fragColor = vec4(uColLight, 1.0);
        return;
      }
      if (hasG < 0.5) {
        fragColor = vec4((hasR > 0.5 || hasB > 0.5) ? uColLight : uColDark, 1.0);
        return;
      }
    }

    float d0 = unpackD(rt2);
    vec3 n0 = normalize(rt1.rgb * 2.0 - 1.0);
    float ao = (uAoStrength > 0.001) ? textureLod(uAO, vUv, 0.0).r : 1.0;

    vec2 vc = vUv - 0.5;
    float vig = 1.0 - dot(vc, vc) * 0.18;
    float rawLum = clamp(rt0.r * ao * vig, 0.0, 1.0);

    // 1-BIT BLOOD (Scene 3): debug full-color #8a0b0b vs default glossy archival ink #0e0e0e
    if (uDebugPass < 0.5 && accCode > 0.85) {
      if (uAllowCrimson > 0.5) {
        if (rawLum > 0.78) {
          float sp = smoothstep(0.78, 0.96, rawLum);
          if (sp > bn) { fragColor = vec4(uColLight, 1.0); return; }
        }
        float aoBlood = mix(0.52, 1.0, ao);
        float redDensity = smoothstep(0.12, 0.84, accAmt * aoBlood) * 0.72;
        fragColor = vec4((redDensity > bn) ? uColCrimson : uColDark, 1.0);
        return;
      } else {
        float specDot = (rawLum > 0.68) ? smoothstep(0.68, 0.92, rawLum) * 0.65 : 0.0;
        float ridgeSheen = smoothstep(0.50, 0.94, accAmt * mix(0.55, 1.0, ao)) * 0.18;
        fragColor = vec4((max(specDot, ridgeSheen) > bn) ? uColLight : uColDark, 1.0);
        return;
      }
    }

    // RAZOR-THIN 1.0PX FORWARD-DIFFERENCE ENGRAVING LINES (no particle halos!)
    float edgeCtrl = rt1.a;
    bool isEngravedSeam = (edgeCtrl > 0.90);
    bool voidEdge = (hasR < 0.5 || hasB < 0.5);
    bool isGeomEdge = false;
    bool eDepHit = false;
    bool eNrmHit = false;
    bool eIdHit = false;

    if (edgeCtrl > 0.45) {
      vec4 rt1R = texelFetch(uRT1, ipxR, 0);
      vec4 rt1B = texelFetch(uRT1, ipxB, 0);
      float eR_ctrl = rt1R.a;
      float eB_ctrl = rt1B.a;

      vec4 rt2R = texelFetch(uRT2, ipxR, 0);
      vec4 rt2B = texelFetch(uRT2, ipxB, 0);
      float dR = unpackD(rt2R);
      float dB = unpackD(rt2B);
      float eDepthR = (eR_ctrl > 0.45) ? abs(d0 - dR) / max(0.03, min(d0, dR)) : 0.0;
      float eDepthB = (eB_ctrl > 0.45) ? abs(d0 - dB) / max(0.03, min(d0, dB)) : 0.0;
      float eDepth = max(eDepthR, eDepthB);

      vec3 nR = rt1R.rgb * 2.0 - 1.0;
      vec3 nB = rt1B.rgb * 2.0 - 1.0;
      float eNormR = (eR_ctrl > 0.45) ? length(n0 - nR) : 0.0;
      float eNormB = (eB_ctrl > 0.45) ? length(n0 - nB) : 0.0;
      float eNorm = max(eNormR, eNormB);

      float id0 = rt2.b;
      bool idDiff = ((abs(id0 - rt2R.b) > 0.012 && eR_ctrl > 0.45) ||
                     (abs(id0 - rt2B.b) > 0.012 && eB_ctrl > 0.45));

      eDepHit = (eDepth > uDepthThresh);
      eNrmHit = (eNorm > uNormThresh);
      eIdHit = idDiff;
      isGeomEdge = eDepHit || eNrmHit || eIdHit;
    }

    if (uDebugPass > 4.5 && uDebugPass < 5.5) {
      vec3 ec = vec3(0.04);
      if (isEngravedSeam) ec = vec3(0.45);
      if (voidEdge) ec = vec3(1.0);
      if (eDepHit) ec.r = 1.0;
      if (eNrmHit) ec.g = 1.0;
      if (eIdHit) ec.b = 1.0;
      fragColor = vec4(ec, 1.0);
      return;
    }

    if (voidEdge) {
      fragColor = vec4(uColLight, 1.0);
      return;
    }

    if (isGeomEdge || isEngravedSeam) {
      float lR = texelFetch(uRT0, ipxR, 0).r;
      float lB = texelFetch(uRT0, ipxB, 0).r;
      float lL = texelFetch(uRT0, max(ipx - ivec2(1, 0), ivec2(0)), 0).r;
      float lT = texelFetch(uRT0, max(ipx - ivec2(0, 1), ivec2(0)), 0).r;
      float lAvg = ((rt0.r + lR + lB + lL + lT) * 0.2) * ao * vig;
      bool whiteLine = (lAvg < uEdgeInvertMid);
      if (isEngravedSeam && !isGeomEdge && lAvg > 0.24) {
        whiteLine = false;
      }
      if (uAllowPole > 0.5 && whiteLine && accAmt > 0.48 && accCode > 0.18 && accCode < 0.82) {
        fragColor = vec4(accCode < 0.50 ? uColRed : uColBlue, 1.0);
        return;
      }
      fragColor = vec4(whiteLine ? uColLight : uColDark, 1.0);
      return;
    }

    // BARBER POLE HELIX & SWEEPING LIGHT (Scene 1)
    if (accCode > 0.18 && accCode < 0.82) {
      if (uAllowPole > 0.5) {
        vec3 poleCol = (accCode < 0.50) ? uColRed : uColBlue;
        float tone = smoothstep(0.14, 0.72, accAmt * mix(0.7, 1.0, ao)) * 0.88;
        if (rawLum > 0.80 && smoothstep(0.78, 0.96, rawLum) > bn) {
          fragColor = vec4(uColLight, 1.0);
          return;
        }
        fragColor = vec4((tone > bn) ? poleCol : uColDark, 1.0);
        return;
      } else if (rt2.a > 0.10 && rt2.a < 0.35) {
        float stripeTone = (accCode < 0.50) ? 0.12 : 0.42;
        fragColor = vec4((stripeTone > bn) ? uColLight : uColDark, 1.0);
        return;
      }
    }

    // BALANCED OBRA DINN CONTRAST RAMP -> SERENE WHITE, SOLID INK & SILKY AO!
    float ditherLum = smoothstep(uBlackCut, uWhiteCut, rawLum);
    bool lit = (ditherLum >= 0.995) || (ditherLum > 0.005 && ditherLum > bn);
    fragColor = vec4(lit ? uColLight : uColDark, 1.0);
  }
`;

// ==============================================================================
// ENGINE FACTORY
// ==============================================================================
export function createObraDinnEngine(canvas, engineOpts = {}) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: Boolean(engineOpts.preserveDrawingBuffer),
  });
  if (!gl) {
    throw new Error('WebGL2 unavailable for 3D tableau canvas');
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false });
  renderer.setPixelRatio(1);
  renderer.setSize(INTERNAL_W, INTERNAL_H, false);
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  const mrt = new THREE.WebGLRenderTarget(INTERNAL_W, INTERNAL_H, {
    count: 3,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  // Half-resolution (640x360) SSAO target with LinearFilter (free 2x2 denoising, 4x fewer pixels, L2-friendly!)
  const aoRT = new THREE.WebGLRenderTarget(AO_W, AO_H, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  const shadowRT = new THREE.WebGLRenderTarget(SHADOW_RES, SHADOW_RES, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false,
    generateMipmaps: false,
  });
  const shadowCam = new THREE.PerspectiveCamera(78, 1.0, 0.08, 9.0);
  const shadowMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: SHADOW_VERT,
    fragmentShader: SHADOW_FRAG,
    uniforms: { uShadowFar: { value: 9.0 } },
    side: THREE.DoubleSide,
  });

  const blueNoiseTex = createBlueNoiseTexture();
  const whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  whiteTex.needsUpdate = true;

  const sharedUniforms = {
    uLightPos: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
    uLightDir: { value: [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0)] },
    uLightParams: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uLightAccent: { value: [0, 0, 0, 0] },
    uLightCount: { value: 4 },
    uAmbLow: { value: 0.03 },
    uAmbHigh: { value: 0.08 },
    uRimDir: { value: new THREE.Vector3(-0.6, 0.8, -0.5).normalize() },
    uRimStrength: { value: 0.08 },
    uFogStart: { value: 3.4 },
    uFogEnd: { value: 8.0 },
    uFar: { value: 12.0 },
    uShadowProjView: { value: new THREE.Matrix4() },
    uShadowView: { value: new THREE.Matrix4() },
    uShadowLightIdx: { value: 0 },
    uShadowFar: { value: 9.0 },
    uShadowBias: { value: 0.0028 },
    uShadowMap: { value: shadowRT.texture },
    uBlueNoise: { value: blueNoiseTex },
  };

  const fsQuadGeo = new THREE.PlaneGeometry(2, 2);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const aoScene = new THREE.Scene();
  const aoUniforms = {
    uRT1: { value: mrt.textures[1] },
    uRT2: { value: mrt.textures[2] },
    uBlueNoise: { value: blueNoiseTex },
    uAoStrength: { value: 0.80 },
    uFar: { value: 14.0 },
    uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(44 * 0.5)) },
    uAspect: { value: INTERNAL_W / INTERNAL_H },
  };
  aoScene.add(new THREE.Mesh(fsQuadGeo, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: POST_VERT,
    fragmentShader: AO_FRAG,
    uniforms: aoUniforms,
    depthTest: false,
    depthWrite: false,
  })));

  const postScene = new THREE.Scene();
  const postUniforms = {
    uRT0: { value: mrt.textures[0] },
    uRT1: { value: mrt.textures[1] },
    uRT2: { value: mrt.textures[2] },
    uAO: { value: aoRT.texture },
    uBlueNoise: { value: blueNoiseTex },
    uRes: { value: new THREE.Vector2(INTERNAL_W, INTERNAL_H) },
    uColDark: { value: srgbColor('#0d1016') },
    uColLight: { value: srgbColor('#e5e9ec') },
    uColRed: { value: srgbColor('#d62828') },
    uColBlue: { value: srgbColor('#2563eb') },
    uColCrimson: { value: srgbColor('#8a0b0b') },
    uAllowPole: { value: 0.0 },
    uAllowCrimson: { value: 0.0 },
    uDebugPass: { value: 0.0 },
    uEdgeInvertMid: { value: 0.40 },
    uDepthThresh: { value: 0.048 },
    uNormThresh: { value: 0.72 },
    uBlackCut: { value: 0.14 },
    uWhiteCut: { value: 0.78 },
    uAoStrength: { value: 0.80 },
    uFar: { value: 14.0 },
    uCollapse: { value: 0.0 },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamForward: { value: new THREE.Vector3(0, 0, -1) },
    uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(44 * 0.5)) },
    uAspect: { value: INTERNAL_W / INTERNAL_H },
  };
  const postQuad = new THREE.Mesh(
    fsQuadGeo,
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      uniforms: postUniforms,
      depthTest: false,
      depthWrite: false,
    })
  );
  postScene.add(postQuad);

  const draco = new DRACOLoader();
  draco.setDecoderPath('vendor/draco/');
  const hwThreads = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : 2;
  draco.setWorkerLimit(Math.max(2, Math.min(4, hwThreads)));
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(draco);
  /** @type {Map<string, Promise<THREE.Group>>} */
  const glbCache = new Map();

  function loadGLB(name) {
    if (!glbCache.has(name)) {
      const url = `assets3d/${name}.glb`;
      glbCache.set(name, new Promise((resolve, reject) => {
        gltfLoader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
      }));
    }
    return glbCache.get(name).then((src) => src.clone(true));
  }

  /** Deduplicate identical ShaderMaterial instances to reduce Three.js uniform uploads & state churn */
  /** @type {Map<string, THREE.ShaderMaterial>} */
  const matCache = new Map();

  function makeMat(matKey, opts = {}) {
    const base = SEMANTIC_MATS[matKey] || SEMANTIC_MATS.mat_wood;
    const hasMap = Boolean(opts.map);
    const idVal = opts.id != null ? opts.id : base.id;
    const albedo = opts.albedo != null ? opts.albedo : base.albedo;
    const spec = opts.spec != null ? opts.spec : base.spec;
    const shininess = opts.shininess != null ? opts.shininess : base.shininess;
    const accent = opts.accent != null ? opts.accent : base.accent;
    const emissive = opts.emissive != null ? opts.emissive : base.emissive;
    const edgeBoost = opts.edgeBoost != null ? opts.edgeBoost : base.edgeBoost;
    const feather = opts.feather ? 1 : 0;
    const streak = opts.streak ? 1 : 0;
    const pattern = opts.pattern || 0;
    const patternScale = opts.patternScale || 4.2;
    const cutout = opts.cutout ? 1 : 0;
    const recv = opts.receiveShadow === false ? 0 : 1;
    const vc = opts.vertexColors ? 1 : 0;
    const ds = opts.doubleSide ? 1 : 0;

    const defines = {};
    if (hasMap) defines.USE_MAP_TEX = 1;
    if (feather || (hasMap && cutout)) defines.USE_ALPHA_DISCARD = 1;
    if (pattern > 0) defines.USE_PATTERN = 1;

    if (!hasMap) {
      const key = `${albedo}|${spec}|${shininess}|${idVal}|${accent}|${emissive}|${edgeBoost}|${feather}|${streak}|${pattern}|${patternScale}|${recv}|${vc}|${ds}`;
      const hit = matCache.get(key);
      if (hit) return hit;
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: MRT_VERT,
        fragmentShader: MRT_FRAG,
        vertexColors: Boolean(vc),
        side: ds ? THREE.DoubleSide : THREE.FrontSide,
        defines,
        uniforms: {
          ...sharedUniforms,
          uAlbedo: { value: albedo },
          uSpec: { value: spec },
          uShininess: { value: shininess },
          uMatId: { value: idVal },
          uAccent: { value: accent },
          uEmissive: { value: emissive },
          uEdgeBoost: { value: edgeBoost },
          uFeather: { value: feather },
          uStreak: { value: streak },
          uPattern: { value: pattern },
          uPatternScale: { value: patternScale },
          uUseMap: { value: 0.0 },
          uCutout: { value: 0.0 },
          uMap: { value: whiteTex },
          uReceiveShadow: { value: recv },
        },
      });
      matCache.set(key, mat);
      return mat;
    }

    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: MRT_VERT,
      fragmentShader: MRT_FRAG,
      vertexColors: Boolean(vc),
      side: ds ? THREE.DoubleSide : THREE.FrontSide,
      defines,
      uniforms: {
        ...sharedUniforms,
        uAlbedo: { value: albedo },
        uSpec: { value: spec },
        uShininess: { value: shininess },
        uMatId: { value: idVal },
        uAccent: { value: accent },
        uEmissive: { value: emissive },
        uEdgeBoost: { value: edgeBoost },
        uFeather: { value: feather },
        uStreak: { value: streak },
        uPattern: { value: pattern },
        uPatternScale: { value: patternScale },
        uUseMap: { value: 1.0 },
        uCutout: { value: cutout },
        uMap: { value: opts.map },
        uReceiveShadow: { value: recv },
      },
    });
  }

  function stylizeGroup(group, opts = {}) {
    const idOffset = opts.idOffset || 0;
    const overrides = opts.overrides || {};
    const castShadow = opts.castShadow !== false;
    const receiveShadow = opts.receiveShadow !== false;
    group.traverse((child) => {
      if (!child.isMesh) return;
      child.userData.castShadow = castShadow;
      const hasColor = Boolean(child.geometry.attributes.color);
      const srcMats = Array.isArray(child.material) ? child.material : [child.material];
      const nextMats = srcMats.map((m) => {
        const rawName = (m && m.name ? m.name : 'mat_wood').split('.')[0];
        const ov = overrides[rawName] || {};
        const baseDef = SEMANTIC_MATS[rawName] || SEMANTIC_MATS.mat_wood;
        const shiftedId = ov.id != null ? ov.id : ((baseDef.id + idOffset) % 248) + 2;
        return makeMat(rawName, {
          vertexColors: hasColor,
          receiveShadow,
          doubleSide: Boolean(opts.doubleSide || ov.doubleSide),
          ...ov,
          id: shiftedId,
        });
      });
      child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
    });
    return group;
  }

  /**
   * One-time scene freeze: locks matrixAutoUpdate=false on static objects and caches
   * no-shadow / shadow-proxy mesh lists so renderFrame() performs ZERO traversals per frame!
   * @param {THREE.Scene} scene
   */
  function prepareScene(scene) {
    scene.updateMatrixWorld(true);
    const noCast = [];
    const hideInShadow = [];
    const shadowProxies = [];
    const dynamicRoots = [];

    const markSubtreeDynamic = (obj) => {
      obj.userData._dynSub = true;
      for (const ch of obj.children) markSubtreeDynamic(ch);
    };
    scene.traverse((o) => {
      if (o.userData.dynamic) {
        dynamicRoots.push(o);
        markSubtreeDynamic(o);
      }
    });
    scene.traverse((o) => {
      if (o !== scene && !o.userData._dynSub) {
        o.matrixAutoUpdate = false;
      }
      if (o.isMesh) {
        if (o.userData.shadowProxy) {
          o.visible = false;
          shadowProxies.push(o);
        } else {
          if (o.userData.castShadow === false) noCast.push(o);
          if (o.userData.hideInShadow) hideInShadow.push(o);
          // Early-Z hint: draw large patterned room walls/floors AFTER foreground characters & props
          const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
          if (m0?.defines?.USE_PATTERN && o.renderOrder === 0) o.renderOrder = 2;
          else if (m0?.defines?.USE_ALPHA_DISCARD && o.renderOrder === 0) o.renderOrder = 3;
        }
      }
    });
    scene.matrixWorldAutoUpdate = false;
    scene.userData._perf = { noCast, hideInShadow, shadowProxies, dynamicRoots };
  }

  const MONO_DARK = srgbColor('#0e0e0e');
  const MONO_LIGHT = srgbColor('#e6e6e6');
  let monochrome = true;
  let debugPass = 0;
  let lastSceneId = 'cg_corpse_zhou';

  function applyPalette(sceneId) {
    lastSceneId = sceneId || lastSceneId;
    const p = SCENE_PALETTES[lastSceneId] || SCENE_PALETTES.cg_corpse_zhou;
    if (monochrome) {
      postUniforms.uColDark.value.copy(MONO_DARK);
      postUniforms.uColLight.value.copy(MONO_LIGHT);
      postUniforms.uColRed.value.copy(MONO_LIGHT);
      postUniforms.uColBlue.value.copy(MONO_LIGHT);
      postUniforms.uColCrimson.value.copy(MONO_DARK);
      postUniforms.uAllowPole.value = 0.0;
      postUniforms.uAllowCrimson.value = 0.0;
    } else {
      postUniforms.uColDark.value.copy(p.dark);
      postUniforms.uColLight.value.copy(p.light);
      postUniforms.uColRed.value.copy(p.red);
      postUniforms.uColBlue.value.copy(p.blue);
      postUniforms.uColCrimson.value.copy(p.crimson);
      postUniforms.uAllowPole.value = p.allowPole ? 1.0 : 0.0;
      postUniforms.uAllowCrimson.value = p.allowCrimson ? 1.0 : 0.0;
    }
    postUniforms.uDebugPass.value = debugPass;
    postUniforms.uEdgeInvertMid.value = p.edgeInvertMid;
    postUniforms.uDepthThresh.value = p.depthThresh;
    postUniforms.uNormThresh.value = p.normThresh;
    postUniforms.uBlackCut.value = p.blackCut;
    postUniforms.uWhiteCut.value = p.whiteCut;
    const aoStr = p.aoStrength != null ? p.aoStrength : 0.80;
    postUniforms.uAoStrength.value = aoStr;
    aoUniforms.uAoStrength.value = aoStr;
  }

  function setMonochrome(v) {
    monochrome = Boolean(v);
    applyPalette(lastSceneId);
  }

  function setDebugPass(p) {
    debugPass = Math.max(0, Math.min(6, Number(p) || 0));
    postUniforms.uDebugPass.value = debugPass;
  }

  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _pv = new THREE.Matrix4();
  const _camDir = new THREE.Vector3();
  const _clearRT0 = new Float32Array([0.0, 0.0, 0.0, 0.0]);
  const _clearRT1 = new Float32Array([0.5, 0.5, 1.0, 0.0]);
  const _clearRT2 = new Float32Array([1.0, 1.0, 0.0, 0.0]);
  const _clearDepth = new Float32Array([1.0]);

  // Shadow map cache: skips 100% of shadow renders on static lights (S1 Zhou & S2 Li)
  // and steps moving shadows cleanly when light moves > 2.2cm (S3 Chen swinging bulb)
  let _shScene = null;
  const _shPos = new THREE.Vector3(1e9, 1e9, 1e9);
  const _shTgt = new THREE.Vector3(1e9, 1e9, 1e9);
  let _shFov = -1;
  let _shFar = -1;
  let _shRenders = 0;
  let _shHits = 0;
  const _lastStats = { mrtCalls: 0, mrtTris: 0, shCalls: 0, shTris: 0, shadowHit: false };

  function invalidateShadow() {
    _shScene = null;
  }

  function renderFrame(scene, camera, frameOpts = {}) {
    const walls = frameOpts.cutawayWalls || [];
    const perf = scene.userData._perf;
    if (perf) {
      for (let i = 0; i < perf.dynamicRoots.length; i++) {
        perf.dynamicRoots[i].updateMatrixWorld(true);
      }
    } else {
      scene.updateMatrixWorld(true);
    }

    // 1. CACHED SHADOW PASS (1024x1024; zero redraws when light is static or delta <= 2.2cm!)
    const sh = frameOpts.shadow;
    if (sh) {
      const fov = sh.fov || 80;
      const near = sh.near || 0.08;
      const far = sh.far || 8.0;
      const threshSq = frameOpts.forceShadow ? 0 : (sh.static ? 1e-6 : 0.000484); // 2.2cm^2
      const needShadow = (
        _shScene !== scene ||
        _shFov !== fov ||
        _shFar !== far ||
        _shPos.distanceToSquared(sh.pos) > threshSq ||
        _shTgt.distanceToSquared(sh.target) > threshSq
      );

      sharedUniforms.uShadowBias.value = sh.bias != null ? sh.bias : 0.0028;
      sharedUniforms.uShadowLightIdx.value = sh.lightIdx != null ? sh.lightIdx : 0;

      if (needShadow) {
        _shRenders++;
        _lastStats.shadowHit = false;
        _shScene = scene;
        _shPos.copy(sh.pos);
        _shTgt.copy(sh.target);
        _shFov = fov;
        _shFar = far;

        for (let i = 0; i < walls.length; i++) walls[i].mesh.visible = true;
        shadowCam.fov = fov;
        shadowCam.near = near;
        shadowCam.far = far;
        shadowCam.position.copy(sh.pos);
        shadowCam.lookAt(sh.target);
        shadowCam.updateProjectionMatrix();
        shadowCam.updateMatrixWorld(true);

        shadowMat.uniforms.uShadowFar.value = far;
        sharedUniforms.uShadowFar.value = far;
        sharedUniforms.uShadowView.value.copy(shadowCam.matrixWorldInverse);
        _pv.multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse);
        sharedUniforms.uShadowProjView.value.copy(_pv);

        if (perf) {
          for (let i = 0; i < perf.noCast.length; i++) perf.noCast[i].visible = false;
          for (let i = 0; i < perf.hideInShadow.length; i++) perf.hideInShadow[i].visible = false;
          for (let i = 0; i < perf.shadowProxies.length; i++) perf.shadowProxies[i].visible = true;
        }

        const prevOverride = scene.overrideMaterial;
        scene.overrideMaterial = shadowMat;
        renderer.setRenderTarget(shadowRT);
        renderer.setClearColor(0xffffff, 1);
        renderer.clear(true, true, false);
        renderer.render(scene, shadowCam);
        _lastStats.shCalls = renderer.info.render.calls;
        _lastStats.shTris = renderer.info.render.triangles;
        scene.overrideMaterial = prevOverride;

        if (perf) {
          for (let i = 0; i < perf.noCast.length; i++) perf.noCast[i].visible = true;
          for (let i = 0; i < perf.hideInShadow.length; i++) perf.hideInShadow[i].visible = true;
          for (let i = 0; i < perf.shadowProxies.length; i++) perf.shadowProxies[i].visible = false;
        }
      } else {
        _shHits++;
        _lastStats.shadowHit = true;
        _lastStats.shCalls = 0;
        _lastStats.shTris = 0;
      }
    } else {
      sharedUniforms.uShadowLightIdx.value = -1;
      _lastStats.shadowHit = true;
      _lastStats.shCalls = 0;
      _lastStats.shTris = 0;
    }

    // 2. DIORAMA CUTAWAY: hide walls/roof strictly between camera and interior room center!
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const ref = w.center || w.mesh.position;
      _camDir.subVectors(camera.position, ref).normalize();
      const th = w.thresh != null ? w.thresh : 0.12;
      w.mesh.visible = _camDir.dot(w.outward) < th;
    }

    // 3. SINGLE-PASS MRT G-BUFFER (1280x720)
    sharedUniforms.uFar.value = camera.far;
    renderer.setRenderTarget(mrt);
    gl.clearBufferfv(gl.COLOR, 0, _clearRT0);
    gl.clearBufferfv(gl.COLOR, 1, _clearRT1);
    gl.clearBufferfv(gl.COLOR, 2, _clearRT2);
    gl.clearBufferfv(gl.DEPTH, 0, _clearDepth);
    renderer.render(scene, camera);
    _lastStats.mrtCalls = renderer.info.render.calls;
    _lastStats.mrtTris = renderer.info.render.triangles;

    for (let i = 0; i < walls.length; i++) walls[i].mesh.visible = true;

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const aspect = INTERNAL_W / INTERNAL_H;

    // 4. HALF-RES (640x360) SINGLE-TEXTURE 8-TAP SSAO (skipped for debug passes that don't use AO!)
    const needAO = aoUniforms.uAoStrength.value > 0.001 && (debugPass === 0 || debugPass === 2);
    if (needAO) {
      aoUniforms.uFar.value = camera.far;
      aoUniforms.uTanHalfFov.value = tanHalf;
      aoUniforms.uAspect.value = aspect;
      renderer.setRenderTarget(aoRT);
      renderer.render(aoScene, postCam);
    }

    // 5. FULL-RES (1280x720) SPHERE-MAPPED 1-BIT WOODCUT + 1PX EDGES POST-PROCESS
    camera.matrixWorld.extractBasis(_right, _up, _fwd);
    _fwd.negate();
    postUniforms.uCamRight.value.copy(_right);
    postUniforms.uCamUp.value.copy(_up);
    postUniforms.uCamForward.value.copy(_fwd);
    postUniforms.uTanHalfFov.value = tanHalf;
    postUniforms.uAspect.value = aspect;
    postUniforms.uFar.value = camera.far;
    postUniforms.uCollapse.value = frameOpts.collapse || 0.0;

    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  return {
    THREE,
    renderer,
    sharedUniforms,
    loadGLB,
    makeMat,
    stylizeGroup,
    prepareScene,
    invalidateShadow,
    applyPalette,
    renderFrame,
    setMonochrome,
    getMonochrome: () => monochrome,
    setDebugPass,
    getDebugPass: () => debugPass,
    getStats: () => ({
      ..._lastStats,
      shadowRenders: _shRenders,
      shadowHits: _shHits,
      cachedMats: matCache.size,
      programs: renderer.info.programs ? renderer.info.programs.length : 0,
    }),
  };
}
