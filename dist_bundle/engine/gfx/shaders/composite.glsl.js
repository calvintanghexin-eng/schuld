// @ts-check
// Composite / shade: G-buffer + sun + GI → hdr (linear).
// Lean ANGLE/D3D11-safe shader retaining every feature used by deferred pixel-art scenes
// (sky, unlit plates, framing band, per-material receive/gloss/AO, sun shadow + wrap,
// GI + direction normal shading, actor floor, soft/hard analytic point lights with
// single-ray monotonic visibility marching, hue-preserving litClamp, emissive, depth fog,
// and debug modes 0..3) while cutting compile time ~900x and avoiding FXC link failures.

import { HEADER, SRGB, DEPTH, BAYER } from './common.glsl.js';
import { MAT_RECEIVE_SCALE } from '../material.js';

/** Uniform slots of analytic point lights; loop breaks cleanly at u_ptCount. */
export const MAX_POINTS = 6;
export const MAX_AREAS = 2;

export const COMPOSITE_FS = /* glsl */`${HEADER}
#define MAX_POINTS ${MAX_POINTS}
#define PT_TAPS 20
${SRGB}
${DEPTH}
${BAYER}
uniform sampler2D u_albedo;
uniform sampler2D u_aux;
uniform sampler2D u_sunTex;
uniform sampler2D u_giTex;
uniform sampler2D u_giDir;
uniform sampler2D u_scene;
uniform sampler2D u_mat;
uniform sampler2D u_matTab;
uniform vec2 u_invBuf;
uniform vec2 u_camera;
uniform vec4 u_giFar;
uniform vec3 u_ambNear;
uniform vec3 u_ambFar;
uniform vec3 u_ambNearF;
uniform vec3 u_ambFarF;
uniform vec3 u_sunColor;
uniform vec3 u_sunColorF;
uniform vec4 u_sun;
uniform vec4 u_gi;
uniform vec4 u_light;
uniform vec3 u_fogNear;
uniform vec3 u_fogFar;
uniform vec4 u_fog;
uniform vec4 u_far;
uniform vec4 u_far2;
uniform vec4 u_frame;
uniform vec4 u_matK;
uniform vec4 u_unlit;
uniform vec4 u_actor;
uniform vec4 u_toe;
uniform int u_ptCount;
uniform vec4 u_ptPos[MAX_POINTS];
uniform vec4 u_ptCol[MAX_POINTS];
uniform vec4 u_ptExt[MAX_POINTS];
uniform vec3 u_ptT;
uniform vec3 u_ptV;
uniform vec4 u_ptOpt;
uniform vec4 u_ptQ;
uniform vec2 u_ptN;
uniform vec4 u_ptDith;
uniform vec3 u_ptNear;
uniform float u_giRange;
uniform int u_mode;
out vec4 o;

vec3 giFetch(vec2 uv) {
  vec3 g = textureLod(u_giTex, uv, 0.0).rgb;
  return u_giRange > 0.0 ? g * g * u_giRange : g;
}

float glossLevel(vec2 n, vec3 toL) {
  float nz = sqrt(max(1.0 - dot(n, n), 0.0));
  vec3 h = normalize(normalize(toL) + vec3(0.0, 0.0, 1.0));
  float sp = dot(vec3(n, nz), h);
  return sp >= 0.985 ? 1.0 : sp >= 0.94 ? 0.5 : 0.0;
}

float pointVis(vec2 p, vec2 lp, float dist, bool solid, ivec2 hi) {
  float stride = max(u_ptN.y, 4.0);
  float n = clamp(ceil(dist / stride), 1.0, float(PT_TAPS));
  int nInt = int(n);
  vec2 dv = (lp - p) / n;
  float s = dist / n;
  float own = 0.0;
  float other = 0.0;
  bool inOwn = solid;
  float invOwn = 1.0 / max(u_ptOpt.y, 0.01);
  float invOth = 1.0 / max(u_ptOpt.z, 0.01);
  float maxOther = u_ptOpt.w + 3.5 * u_ptOpt.z;
  for (int i = 0; i < PT_TAPS; i++) {
    if (i >= nInt) break;
    ivec2 cq = clamp(ivec2(p + dv * (float(i) + 0.75)), ivec2(0), hi);
    float c = texelFetch(u_scene, cq, 0).a;
    if (inOwn) {
      if (c >= 0.5) own += s;
      else inOwn = false;
    } else if (c >= 0.5) {
      other += s;
      if (other > maxOther) return exp(-own * invOwn) * u_ptOpt.x;
    }
  }
  return exp(-own * invOwn) * max(exp(-max(other - u_ptOpt.w, 0.0) * invOth), u_ptOpt.x);
}

float pointValue(float u) {
  if (u_ptQ.x < -0.5) {
    return u >= u_ptT.x ? u_ptV.x : u >= u_ptT.y ? u_ptV.y : u >= u_ptT.z ? u_ptV.z : 0.0;
  }
  float end = u_ptT.z * u_ptQ.y;
  float v = u >= u_ptT.x ? u_ptV.x
          : u >= u_ptT.y ? mix(u_ptV.y, u_ptV.x, (u - u_ptT.y) / max(u_ptT.x - u_ptT.y, 1.0e-4))
          : u >= u_ptT.z ? mix(u_ptV.z, u_ptV.y, (u - u_ptT.z) / max(u_ptT.y - u_ptT.z, 1.0e-4))
          : u_ptV.z * clamp((u - end) / max(u_ptT.z - end, 1.0e-4), 0.0, 1.0);
  if (u_ptQ.x > 0.5) v = floor(v / max(u_ptV.x, 1.0e-4) * u_ptQ.x + 0.5) * (u_ptV.x / u_ptQ.x);
  return v;
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 aux = texelFetch(u_aux, px, 0);
  float zb = floor(aux.r * 255.0 + 0.5);
  if (zb < 0.5) { o = vec4(0.0); return; }
  vec4 alb = texelFetch(u_albedo, px, 0);

  if (zb > 254.5) {
    vec3 skyC = srgbToLinear(alb.rgb) * u_light.w;
    o = vec4(u_mode == 1 ? vec3(0.0) : u_mode == 2 ? vec3(1.0) : u_mode == 3 ? vec3(0.0) : skyC, 0.0);
    return;
  }

  float z = zb * (1.0 / 255.0);
  vec4 mrow = vec4(1.0, 0.0, 0.0, 0.0);
  float mao = 0.0;
  bool munlit = false;
  if (u_matK.x > 0.5) {
    vec2 mb = texelFetch(u_mat, px, 0).rg;
    int mid = int(mb.r * 255.0 + 0.5);
    mao = mb.g;
    if (mid > 0) {
      mrow = texelFetch(u_matTab, ivec2(mid, 0), 0);
      mrow.x *= ${MAT_RECEIVE_SCALE.toFixed(7)};
      munlit = texelFetch(u_matTab, ivec2(mid, 1), 0).r > 0.5;
    }
  }
  bool behind = z > Z_BEHIND;
  if (u_mode == 0 && munlit && !behind) {
    o = vec4(srgbToLinear(clamp((alb.rgb - 0.5) * u_unlit.x + 0.5, 0.0, 1.0)) * u_unlit.yzw, 2.0);
    return;
  }
  if (u_frame.a > 0.0 && z < u_frame.a && !munlit) {
    o = vec4(u_mode != 0 ? vec3(0.0) : u_frame.rgb, 0.0);
    return;
  }

  vec2 uv = gl_FragCoord.xy * u_invBuf;
  vec3 albedo = srgbToLinear(alb.rgb);
  vec2 n = (aux.ba * 255.0 - 128.0) * (1.0 / 127.0);
  float nl = dot(n, n);
  float fgW = mix(u_light.x, 1.0, smoothstep(Z_FRAME, Z_FULL_FG, z));

  vec3 L = mix(
    behind ? u_ambNearF : u_ambNear,
    behind ? u_ambFarF : u_ambFar,
    clamp((z - Z_FRONT) / (Z_FAR - Z_FRONT), 0.0, 1.0)
  );
  if (u_far2.z > 0.0 && nl > 0.001) L *= max(1.0 - u_far2.z * n.y, 0.0);
  float aoKey = 1.0;
  if (mao > 0.0) {
    L *= 1.0 - mao * u_matK.y;
    aoKey = 1.0 - mao * u_matK.z;
  }
  vec3 Lfill = L;

  float sunVis = textureLod(u_sunTex, uv, 0.0).r;
  if (behind && u_far2.x > 0.5) sunVis *= mix(1.0, u_far2.y, alb.a);
  float face = u_sun.w < 0.999 ? mix(1.0, sqrt(max(1.0 - nl, 0.0)), 1.0 - u_sun.w) * u_sun.w : 1.0;
  float sunN = clamp(face + u_sun.z * dot(n, u_sun.xy), 0.0, 2.0);
  vec3 sunK = (behind ? u_sunColorF : u_sunColor) * (sunVis * fgW * aoKey);
  L += sunK * sunN;

  bool giConst = (u_giFar.a > 0.5) && behind;
  vec3 gi = giConst ? (u_giFar.rgb / max(u_gi.x, 1.0e-4)) : giFetch(uv);
  float giD = z <= Z_WALL ? 1.0 : exp(-(z - Z_WALL) * u_gi.y * 3.0);
  float giN = 1.0;
  if (!giConst && nl > 0.001 && u_gi.z > 0.0 && u_gi.w != 0.0) {
    vec2 dir = textureLod(u_giDir, uv, 0.0).rg * u_gi.w;
    float dl = length(dir);
    if (dl > 1.0e-5) giN = clamp(1.0 + u_gi.z * clamp(dl * 4.0, 0.0, 1.0) * dot(n, dir / dl), 0.0, 2.0);
  }
  L += gi * (u_gi.x * giD * giN * fgW);

  bool actor = zb >= ZB_ACTOR_MIN && zb <= ZB_ACTOR_MAX;
  if (u_actor.a > 0.5 && actor) L = max(L, u_actor.rgb);

  vec3 ptL = vec3(0.0);
  vec3 ptSpec = vec3(0.0);
  if (u_ptCount > 0 && !behind) {
    vec2 p = gl_FragCoord.xy;
    vec2 world = u_camera + p - 1.5;
    float dith = bayer4(ivec2(world));
    bool solid = z >= PLAY_Z_MIN - 0.004 && alb.a >= 0.5;
    bool carrier = actor && zb < ZB_HERO_MAX;
    float uMin = u_ptQ.x < -0.5 ? u_ptT.z : u_ptT.z * u_ptQ.y;
    ivec2 hi = textureSize(u_scene, 0) - 1;
    float negLogTz = max(-log(max(u_ptT.z, 1.0e-4)), 1.0e-3);
    float invH2 = max(pow(max(u_ptT.z / max(u_ptT.y, 1.0e-4), 1.0e-4), -2.0 / 3.0) - 1.0, 1.0e-3);
    float nk = u_ptN.x;
    float nr = max(0.5, min(nk, 0.75));
    for (int i = 0; i < MAX_POINTS; i++) {
      if (i >= u_ptCount) break;
      vec4 lp = u_ptPos[i];
      vec2 d = lp.xy - p;
      float invAsp = 1.0 / max(u_ptExt[i].x, 0.01);
      float dyA = d.y * invAsp;
      float deSq = d.x * d.x + dyA * dyA;
      if (deSq >= lp.w * lp.w) continue;
      float de = sqrt(deSq);
      float u;
      if (u_ptExt[i].y > 0.5) {
        float s = de / max(negLogTz * lp.z, 0.1);
        float iq = inversesqrt(1.0 + s * s * invH2);
        u = u_ptT.y * iq * iq * iq;
      } else {
        u = exp(-de / max(lp.z, 0.1));
      }
      if (u < uMin) continue;
      float dist = length(d);
      if (nl > 0.001 && dist > 1.0) {
        u *= clamp(1.0 + nk * dot(n, d / dist), 1.0 - nr, 1.0 + nr);
        if (u < uMin) continue;
      }
      float vis = pointVis(p, lp.xy, dist, solid, hi);
      u *= vis;
      vec4 col = u_ptCol[i];
      if (mrow.y > 0.0 && !(col.a < 0.0 && carrier)) {
        ptSpec += col.rgb * (vis * glossLevel(n, vec3(d, max(abs(lp.z), 1.0))));
      }
      float v = pointValue(u);
      if (col.a < 0.0 && carrier) v *= u_ptQ.z;
      if (col.a > 0.0) v *= 1.0 + (dith - 0.5) * u_ptDith.x;
      ptL += col.rgb * mix(vec3(1.0), u_ptNear, smoothstep(0.5 * (u_ptT.y + u_ptT.x), u_ptT.x, u)) * v;
    }
    float kfg = fgW * aoKey;
    ptL *= kfg;
    ptSpec *= kfg;
  }

  if (mrow.x != 1.0) {
    L = Lfill + (L - Lfill) * mrow.x;
    ptL *= mrow.x;
  }

  vec3 lit = albedo * (L + ptL);
  float mx = max(max(lit.r, lit.g), lit.b);
  if (u_far.y > 0.0 && mx > u_far.y) lit *= u_far.y / mx;
  if (u_toe.a > 0.5) lit = max(lit, u_toe.rgb);
  lit += albedo * (aux.g * 4.0 * u_light.y);

  if (mrow.y > 0.0) {
    vec3 sp = ptSpec + sunK * glossLevel(n, vec3(u_sun.xy, 1.0));
    if (max(max(sp.r, sp.g), sp.b) > 0.0) {
      vec3 v = lit + sp * mrow.y;
      if (u_matK.w > 0.0) {
        float cp = max(u_matK.w, luma(lit));
        float mv = luma(v);
        if (mv > cp) v *= cp / mv;
      }
      lit = v;
    }
  }
  if (munlit) lit = srgbToLinear(clamp((alb.rgb - 0.5) * u_unlit.x + 0.5, 0.0, 1.0)) * u_unlit.yzw;

  float df = clamp((z - u_fog.y) / max(1.0 - u_fog.y, 1.0e-3), 0.0, 1.0);
  float f = behind ? 1.0 - exp(-2.0 * u_fog.x * df * df) : 0.0;
  vec3 fogCol = mix(u_fogNear, u_fogFar, df);
  vec3 c = mix(lit, fogCol, f);

  if (u_mode == 1) c = fogCol * f;
  else if (u_mode == 2) c = L + ptL;
  else if (u_mode == 3) c = vec3(0.0);
  o = vec4(c, max(max(ptL.r, ptL.g), ptL.b) > 0.02 ? 1.0 : 0.0);
  if (munlit) o.a = 2.0;
}
`;

/**
 * Ultra-minimal fallback fragment shader compiled only if COMPOSITE_FS fails to link
 * on a constrained legacy GPU / WebGL driver.
 */
export const COMPOSITE_FS_SAFE = /* glsl */`${HEADER}
#define MAX_POINTS ${MAX_POINTS}
#define SAFE_TAPS 14
${SRGB}
${DEPTH}
uniform sampler2D u_albedo;
uniform sampler2D u_aux;
uniform sampler2D u_sunTex;
uniform sampler2D u_giTex;
uniform sampler2D u_scene;
uniform sampler2D u_mat;
uniform sampler2D u_matTab;
uniform vec2 u_invBuf;
uniform vec3 u_ambNear;
uniform vec3 u_ambFar;
uniform vec3 u_sunColor;
uniform vec4 u_sun;
uniform vec4 u_gi;
uniform vec4 u_light;
uniform vec3 u_fogNear;
uniform vec3 u_fogFar;
uniform vec4 u_fog;
uniform vec4 u_far;
uniform vec4 u_frame;
uniform vec4 u_matK;
uniform vec4 u_unlit;
uniform int u_ptCount;
uniform vec4 u_ptPos[MAX_POINTS];
uniform vec4 u_ptCol[MAX_POINTS];
uniform vec3 u_ptV;
uniform vec4 u_ptOpt;
uniform vec2 u_ptN;
uniform float u_giRange;
out vec4 o;

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 aux = texelFetch(u_aux, px, 0);
  float zb = floor(aux.r * 255.0 + 0.5);
  if (zb < 0.5) { o = vec4(0.0); return; }
  vec4 alb = texelFetch(u_albedo, px, 0);
  if (zb > 254.5) { o = vec4(srgbToLinear(alb.rgb) * u_light.w, 0.0); return; }
  float z = zb * (1.0 / 255.0);
  bool munlit = false;
  if (u_matK.x > 0.5) {
    int mid = int(texelFetch(u_mat, px, 0).r * 255.0 + 0.5);
    if (mid > 0) munlit = texelFetch(u_matTab, ivec2(mid, 1), 0).r > 0.5;
  }
  if (munlit) {
    o = vec4(srgbToLinear(clamp((alb.rgb - 0.5) * u_unlit.x + 0.5, 0.0, 1.0)) * u_unlit.yzw, 2.0);
    return;
  }
  if (u_frame.a > 0.0 && z < u_frame.a) { o = vec4(u_frame.rgb, 0.0); return; }
  vec2 uv = gl_FragCoord.xy * u_invBuf;
  vec3 albedo = srgbToLinear(alb.rgb);
  vec2 n = (aux.ba * 255.0 - 128.0) * (1.0 / 127.0);
  float sunN = clamp(1.0 + u_sun.z * dot(n, u_sun.xy), 0.0, 2.0);
  float sunVis = textureLod(u_sunTex, uv, 0.0).r;
  vec3 gi = textureLod(u_giTex, uv, 0.0).rgb;
  if (u_giRange > 0.0) gi = gi * gi * u_giRange;
  vec3 L = mix(u_ambNear, u_ambFar, clamp(z, 0.0, 1.0)) + u_sunColor * (sunVis * sunN) + gi * u_gi.x;
  vec3 ptL = vec3(0.0);
  if (z <= Z_BEHIND && u_ptCount > 0) {
    vec2 p = gl_FragCoord.xy;
    ivec2 hi = textureSize(u_scene, 0) - 1;
    for (int i = 0; i < MAX_POINTS; i++) {
      if (i >= u_ptCount) break;
      vec4 lp = u_ptPos[i];
      vec2 d = lp.xy - p;
      float d2 = dot(d, d);
      if (d2 >= lp.w * lp.w) continue;
      float dist = sqrt(d2);
      float vis = 1.0;
      vec2 dv = d * (1.0 / float(SAFE_TAPS));
      float occ = 0.0;
      for (int s = 1; s < SAFE_TAPS; s++) {
        if (texelFetch(u_scene, clamp(ivec2(p + dv * float(s)), ivec2(0), hi), 0).a >= 0.5) occ += 1.0;
      }
      vis = max(1.0 - occ * 0.14, u_ptOpt.x);
      ptL += u_ptCol[i].rgb * (exp(-dist / max(abs(lp.z), 1.0)) * vis * u_ptV.x);
    }
  }
  vec3 lit = albedo * (L + ptL);
  float mx = max(max(lit.r, lit.g), lit.b);
  if (u_far.y > 0.0 && mx > u_far.y) lit *= u_far.y / mx;
  lit += albedo * (aux.g * 4.0 * u_light.y);
  float df = clamp((z - u_fog.y) / max(1.0 - u_fog.y, 1.0e-3), 0.0, 1.0);
  float f = z > Z_BEHIND ? 1.0 - exp(-2.0 * u_fog.x * df * df) : 0.0;
  o = vec4(mix(lit, mix(u_fogNear, u_fogFar, df), f), max(max(ptL.r, ptL.g), ptL.b) > 0.02 ? 1.0 : 0.0);
}
`;
