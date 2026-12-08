// @ts-check
// Three 1-bit WebGL2 3D Frozen Death-Moment Tableaux (v2 — Full Interior Architecture + Clean Obra Dinn Lighting)
// for 《送终 · The Last Trade》:
//   - cg_corpse_zhou : 理发铺 · 老周 (ceiling beams, unlit fluorescent fixture, plumbing pipes, impact halo, red/blue sweep)
//   - cg_corpse_li   : 磨刀铺 · 老李 (timber coffin shed, plank ceiling + 5 rafters, paper-sealed door & window, stove uplight, 17 guillotine cleavers)
//   - cg_corpse_chen : 煤球店 · 老陈 (sloped brick shed ceiling + joists, bolted back door, 228 12-hole coal briquettes, swinging bulb, feathered 1-bit blood, 90° razor-wipe twist)

import { createObraDinnEngine, INTERNAL_W, INTERNAL_H } from './tableau3d_engine.js';

const SURNAMES_17 = ['王', '张', '赵', '刘', '孙', '陈', '周', '李', '杨', '黄', '吴', '徐', '马', '胡', '郭', '何', '林'];

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Hand-authored crooked ink-brush stroke polylines for diegetic Chinese handwriting
 * (ZERO ctx.fillText computer fonts!). Reuses CHALK_GLYPHS for shared chars ('周','李','五','里').
 */
const HAND_INK_GLYPHS = {
  // --- 15 additional neighbor surnames for Scene 2 Old Li's 17 cleavers ---
  '王': [
    [[0.16, 0.17], [0.52, 0.14], [0.84, 0.11]],
    [[0.22, 0.50], [0.51, 0.47], [0.78, 0.44]],
    [[0.50, 0.15], [0.49, 0.85]],
    [[0.09, 0.86], [0.50, 0.83], [0.92, 0.80]],
  ],
  '张': [
    [[0.10, 0.18], [0.38, 0.14], [0.35, 0.36]],
    [[0.12, 0.38], [0.36, 0.35]],
    [[0.15, 0.37], [0.10, 0.60], [0.37, 0.56], [0.33, 0.86], [0.25, 0.91], [0.16, 0.83]],
    [[0.82, 0.13], [0.66, 0.28], [0.50, 0.40]],
    [[0.43, 0.49], [0.68, 0.45], [0.92, 0.41]],
    [[0.56, 0.11], [0.55, 0.86], [0.71, 0.72]],
    [[0.61, 0.49], [0.76, 0.72], [0.94, 0.89]],
  ],
  '赵': [
    [[0.12, 0.27], [0.46, 0.22]],
    [[0.29, 0.09], [0.29, 0.44]],
    [[0.07, 0.46], [0.50, 0.40]],
    [[0.30, 0.43], [0.30, 0.78]],
    [[0.31, 0.60], [0.47, 0.57]],
    [[0.17, 0.57], [0.12, 0.77], [0.05, 0.91]],
    [[0.15, 0.71], [0.44, 0.85], [0.78, 0.90], [0.95, 0.89]],
    [[0.84, 0.19], [0.70, 0.50], [0.53, 0.74]],
    [[0.55, 0.27], [0.71, 0.52], [0.89, 0.74]],
  ],
  '刘': [
    [[0.27, 0.11], [0.35, 0.24]],
    [[0.08, 0.34], [0.53, 0.28]],
    [[0.42, 0.31], [0.31, 0.61], [0.10, 0.86]],
    [[0.16, 0.44], [0.33, 0.63], [0.49, 0.79]],
    [[0.66, 0.24], [0.66, 0.66]],
    [[0.85, 0.09], [0.86, 0.88], [0.79, 0.93], [0.68, 0.83]],
  ],
  '孙': [
    [[0.10, 0.19], [0.39, 0.15], [0.26, 0.35]],
    [[0.26, 0.35], [0.31, 0.62], [0.29, 0.88], [0.22, 0.92], [0.13, 0.84]],
    [[0.06, 0.59], [0.41, 0.45]],
    [[0.68, 0.11], [0.69, 0.87], [0.61, 0.92], [0.51, 0.82]],
    [[0.54, 0.38], [0.48, 0.58], [0.41, 0.72]],
    [[0.80, 0.38], [0.88, 0.58], [0.94, 0.73]],
  ],
  '陈': [
    [[0.11, 0.17], [0.33, 0.13], [0.22, 0.39], [0.34, 0.57], [0.27, 0.69], [0.18, 0.63]],
    [[0.12, 0.17], [0.12, 0.91]],
    [[0.40, 0.29], [0.89, 0.22]],
    [[0.62, 0.11], [0.51, 0.41], [0.42, 0.57], [0.85, 0.51]],
    [[0.66, 0.33], [0.67, 0.88], [0.60, 0.92], [0.50, 0.83]],
    [[0.52, 0.63], [0.42, 0.77], [0.33, 0.85]],
    [[0.77, 0.62], [0.87, 0.76], [0.95, 0.85]],
  ],
  '杨': [
    [[0.06, 0.35], [0.38, 0.29]],
    [[0.23, 0.10], [0.22, 0.91]],
    [[0.22, 0.33], [0.13, 0.59], [0.05, 0.76]],
    [[0.24, 0.44], [0.36, 0.58]],
    [[0.45, 0.21], [0.81, 0.15], [0.46, 0.47], [0.91, 0.40], [0.86, 0.84], [0.78, 0.91], [0.67, 0.82]],
    [[0.61, 0.45], [0.51, 0.65], [0.39, 0.79]],
    [[0.75, 0.43], [0.64, 0.70], [0.48, 0.89]],
  ],
  '黄': [
    [[0.12, 0.19], [0.88, 0.14]],
    [[0.34, 0.06], [0.35, 0.29]],
    [[0.65, 0.05], [0.63, 0.28]],
    [[0.08, 0.34], [0.92, 0.29]],
    [[0.21, 0.44], [0.24, 0.73]],
    [[0.22, 0.44], [0.79, 0.40], [0.76, 0.71]],
    [[0.24, 0.58], [0.76, 0.55]],
    [[0.25, 0.72], [0.75, 0.69]],
    [[0.49, 0.33], [0.49, 0.70]],
    [[0.37, 0.78], [0.24, 0.87], [0.11, 0.94]],
    [[0.61, 0.77], [0.76, 0.87], [0.90, 0.94]],
  ],
  '吴': [
    [[0.25, 0.14], [0.28, 0.38]],
    [[0.26, 0.14], [0.74, 0.10], [0.71, 0.35]],
    [[0.29, 0.36], [0.71, 0.33]],
    [[0.20, 0.49], [0.80, 0.44]],
    [[0.09, 0.65], [0.91, 0.60]],
    [[0.49, 0.48], [0.46, 0.68], [0.30, 0.83], [0.11, 0.93]],
    [[0.51, 0.64], [0.69, 0.81], [0.91, 0.93]],
  ],
  '徐': [
    [[0.30, 0.12], [0.19, 0.27], [0.08, 0.38]],
    [[0.32, 0.32], [0.20, 0.51], [0.06, 0.66]],
    [[0.21, 0.49], [0.21, 0.91]],
    [[0.63, 0.10], [0.49, 0.31], [0.35, 0.47]],
    [[0.63, 0.13], [0.78, 0.31], [0.95, 0.44]],
    [[0.46, 0.43], [0.79, 0.39]],
    [[0.38, 0.60], [0.89, 0.55]],
    [[0.63, 0.42], [0.64, 0.88], [0.57, 0.93], [0.48, 0.84]],
    [[0.49, 0.69], [0.40, 0.80], [0.32, 0.87]],
    [[0.76, 0.68], [0.86, 0.80], [0.94, 0.88]],
  ],
  '马': [
    [[0.18, 0.17], [0.76, 0.13], [0.71, 0.46]],
    [[0.28, 0.26], [0.22, 0.54], [0.84, 0.48], [0.79, 0.86], [0.70, 0.92], [0.57, 0.82]],
    [[0.09, 0.71], [0.48, 0.67], [0.81, 0.64]],
  ],
  '胡': [
    [[0.07, 0.34], [0.48, 0.28]],
    [[0.27, 0.12], [0.27, 0.53]],
    [[0.13, 0.54], [0.16, 0.81]],
    [[0.14, 0.54], [0.44, 0.50], [0.41, 0.78]],
    [[0.17, 0.79], [0.42, 0.76]],
    [[0.58, 0.15], [0.57, 0.58], [0.52, 0.81], [0.44, 0.92]],
    [[0.58, 0.15], [0.86, 0.11], [0.87, 0.87], [0.80, 0.93], [0.70, 0.84]],
    [[0.59, 0.39], [0.85, 0.36]],
    [[0.58, 0.60], [0.85, 0.57]],
  ],
  '郭': [
    [[0.28, 0.06], [0.35, 0.15]],
    [[0.07, 0.21], [0.54, 0.16]],
    [[0.16, 0.30], [0.19, 0.46]],
    [[0.17, 0.30], [0.47, 0.26], [0.45, 0.43]],
    [[0.20, 0.45], [0.45, 0.42]],
    [[0.16, 0.55], [0.46, 0.51], [0.32, 0.63]],
    [[0.32, 0.62], [0.36, 0.77], [0.33, 0.90], [0.24, 0.92], [0.16, 0.85]],
    [[0.06, 0.75], [0.52, 0.66]],
    [[0.64, 0.16], [0.89, 0.12], [0.76, 0.41], [0.90, 0.61], [0.82, 0.73], [0.71, 0.66]],
    [[0.64, 0.16], [0.64, 0.93]],
  ],
  '何': [
    [[0.30, 0.11], [0.18, 0.35], [0.06, 0.54]],
    [[0.21, 0.33], [0.21, 0.91]],
    [[0.35, 0.21], [0.92, 0.15]],
    [[0.40, 0.41], [0.43, 0.68]],
    [[0.41, 0.41], [0.67, 0.38], [0.64, 0.65]],
    [[0.44, 0.66], [0.65, 0.63]],
    [[0.81, 0.18], [0.82, 0.87], [0.75, 0.93], [0.64, 0.83]],
  ],
  '林': [
    [[0.06, 0.37], [0.44, 0.31]],
    [[0.26, 0.11], [0.25, 0.91]],
    [[0.25, 0.35], [0.15, 0.61], [0.05, 0.79]],
    [[0.27, 0.46], [0.40, 0.60]],
    [[0.50, 0.34], [0.92, 0.28]],
    [[0.70, 0.10], [0.70, 0.91]],
    [[0.69, 0.33], [0.57, 0.61], [0.43, 0.81]],
    [[0.71, 0.37], [0.82, 0.64], [0.95, 0.84]],
  ],
  // --- Barbershop price list plaque glyphs ('理发价目 一元刮脸角洗头八') ---
  '理': [
    [[0.08, 0.23], [0.39, 0.19]],
    [[0.10, 0.49], [0.37, 0.45]],
    [[0.23, 0.22], [0.23, 0.77]],
    [[0.06, 0.83], [0.41, 0.68]],
    [[0.46, 0.17], [0.49, 0.51]],
    [[0.47, 0.17], [0.89, 0.13], [0.86, 0.48]],
    [[0.49, 0.34], [0.86, 0.31]],
    [[0.50, 0.50], [0.85, 0.47]],
    [[0.67, 0.16], [0.67, 0.84]],
    [[0.46, 0.68], [0.87, 0.64]],
    [[0.36, 0.87], [0.94, 0.83]],
  ],
  '发': [
    [[0.29, 0.16], [0.20, 0.39], [0.86, 0.33]],
    [[0.50, 0.08], [0.44, 0.44], [0.29, 0.72], [0.09, 0.90]],
    [[0.40, 0.52], [0.77, 0.47], [0.62, 0.72], [0.33, 0.91]],
    [[0.42, 0.56], [0.63, 0.77], [0.92, 0.91]],
    [[0.69, 0.11], [0.81, 0.22]],
  ],
  '价': [
    [[0.31, 0.12], [0.19, 0.36], [0.07, 0.54]],
    [[0.22, 0.33], [0.22, 0.91]],
    [[0.62, 0.11], [0.47, 0.36], [0.33, 0.53]],
    [[0.62, 0.14], [0.79, 0.35], [0.95, 0.49]],
    [[0.52, 0.45], [0.50, 0.71], [0.38, 0.90]],
    [[0.75, 0.44], [0.75, 0.91]],
  ],
  '目': [
    [[0.23, 0.14], [0.23, 0.88]],
    [[0.24, 0.14], [0.77, 0.11], [0.77, 0.88]],
    [[0.25, 0.39], [0.75, 0.36]],
    [[0.25, 0.62], [0.75, 0.59]],
    [[0.24, 0.86], [0.76, 0.84]],
  ],
  '一': [
    [[0.10, 0.52], [0.52, 0.48], [0.90, 0.46]],
  ],
  '元': [
    [[0.21, 0.21], [0.79, 0.16]],
    [[0.10, 0.46], [0.90, 0.41]],
    [[0.38, 0.46], [0.32, 0.71], [0.12, 0.90]],
    [[0.59, 0.44], [0.58, 0.79], [0.66, 0.89], [0.87, 0.88], [0.92, 0.75]],
  ],
  '刮': [
    [[0.46, 0.14], [0.29, 0.22], [0.11, 0.26]],
    [[0.07, 0.44], [0.54, 0.38]],
    [[0.31, 0.22], [0.31, 0.57]],
    [[0.14, 0.58], [0.17, 0.84]],
    [[0.15, 0.58], [0.49, 0.54], [0.46, 0.81]],
    [[0.18, 0.82], [0.47, 0.79]],
    [[0.66, 0.25], [0.66, 0.66]],
    [[0.85, 0.10], [0.86, 0.88], [0.79, 0.93], [0.68, 0.83]],
  ],
  '脸': [
    [[0.12, 0.16], [0.12, 0.62], [0.07, 0.88]],
    [[0.13, 0.16], [0.35, 0.13], [0.35, 0.87], [0.29, 0.91], [0.22, 0.83]],
    [[0.14, 0.39], [0.33, 0.36]],
    [[0.14, 0.59], [0.33, 0.57]],
    [[0.65, 0.10], [0.51, 0.34], [0.39, 0.50]],
    [[0.65, 0.14], [0.81, 0.33], [0.95, 0.46]],
    [[0.49, 0.45], [0.82, 0.41]],
    [[0.47, 0.57], [0.52, 0.73]],
    [[0.61, 0.55], [0.66, 0.71]],
    [[0.84, 0.53], [0.77, 0.77]],
    [[0.41, 0.85], [0.93, 0.81]],
  ],
  '角': [
    [[0.40, 0.08], [0.27, 0.22], [0.13, 0.32]],
    [[0.36, 0.16], [0.68, 0.13], [0.53, 0.30]],
    [[0.22, 0.32], [0.22, 0.66], [0.15, 0.85], [0.09, 0.93]],
    [[0.23, 0.32], [0.81, 0.28], [0.81, 0.87], [0.74, 0.93], [0.63, 0.84]],
    [[0.24, 0.52], [0.79, 0.49]],
    [[0.24, 0.71], [0.79, 0.68]],
    [[0.51, 0.31], [0.51, 0.69]],
  ],
  '洗': [
    [[0.12, 0.17], [0.24, 0.27]],
    [[0.07, 0.44], [0.21, 0.52]],
    [[0.08, 0.86], [0.24, 0.65]],
    [[0.45, 0.18], [0.39, 0.34], [0.33, 0.44]],
    [[0.42, 0.33], [0.85, 0.28]],
    [[0.61, 0.10], [0.61, 0.51]],
    [[0.31, 0.54], [0.91, 0.49]],
    [[0.51, 0.54], [0.44, 0.75], [0.26, 0.91]],
    [[0.68, 0.53], [0.67, 0.82], [0.74, 0.89], [0.90, 0.88], [0.94, 0.75]],
  ],
  '头': [
    [[0.27, 0.14], [0.40, 0.28]],
    [[0.16, 0.34], [0.31, 0.46]],
    [[0.08, 0.60], [0.92, 0.54]],
    [[0.58, 0.10], [0.55, 0.54], [0.38, 0.78], [0.12, 0.92]],
    [[0.57, 0.64], [0.76, 0.79], [0.93, 0.91]],
  ],
  '八': [
    [[0.39, 0.20], [0.29, 0.58], [0.10, 0.88]],
    [[0.56, 0.16], [0.69, 0.59], [0.92, 0.88]],
  ],
};

/** Stamp one rough, crooked, ink-brush glyph straight into a 1-bit white/black ImageData buffer. */
function drawInkGlyph(d, W, H, strokes, cx, cy, szX, szY, baseRad, rng, opts = {}) {
  const rot = (rng() - 0.5) * (opts.rotAmp ?? 0.18);
  const shear = (rng() - 0.5) * (opts.shearAmp ?? 0.16) + (opts.shearBias ?? 0.04);
  const wobAmp = opts.wobAmp ?? 0.72;
  const jitter = opts.jitter ?? 1.25;
  const dryTail = opts.dryTail ?? 0.76;
  const cosr = Math.cos(rot), sinr = Math.sin(rot);
  for (const st of strokes) {
    const sox = (rng() - 0.5) * jitter * 1.4;
    const soy = (rng() - 0.5) * jitter * 1.4;
    const pts = st.map(([u, v]) => {
      const lx = (u - 0.5) * szX + (v - 0.5) * szY * shear;
      const ly = (v - 0.5) * szY;
      return [
        cx + lx * cosr - ly * sinr + sox + (rng() - 0.5) * jitter,
        cy + lx * sinr + ly * cosr + soy + (rng() - 0.5) * jitter,
      ];
    });
    const totalSegs = Math.max(1, pts.length - 1);
    for (let si = 0; si < pts.length - 1; si++) {
      const [x1, y1] = pts[si];
      const [x2, y2] = pts[si + 1];
      const dist = Math.max(1.0, Math.hypot(x2 - x1, y2 - y1));
      const steps = Math.ceil(dist * 1.9) + 1;
      const phase = rng() * 6.283;
      const nx = -(y2 - y1) / dist;
      const ny = (x2 - x1) / dist;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const gt = (si + t) / totalSegs;
        const wob = Math.sin(t * 6.8 + phase) * wobAmp;
        const xx = x1 + (x2 - x1) * t + nx * wob;
        const yy = y1 + (y2 - y1) * t + ny * wob;
        const press = (gt < 0.16 ? 0.32 : 0.0) + (si > 0 && t < 0.14 ? 0.22 : 0.0) - (0.38 * Math.max(0, (gt - 0.70) / 0.30));
        const rad = Math.max(0.85, baseRad * (1.0 + press + (rng() - 0.5) * 0.22));
        const dens = gt > 0.80 ? dryTail : 0.96;
        const ir = Math.ceil(rad);
        for (let dy = -ir; dy <= ir; dy++) {
          for (let dx = -ir; dx <= ir; dx++) {
            const d2 = dx * dx + dy * dy;
            if (d2 > rad * rad) continue;
            const ix = Math.round(xx + dx);
            const iy = Math.round(yy + dy);
            if (ix < 0 || ix >= W || iy < 0 || iy >= H) continue;
            if (rng() < dens * (1.0 - (Math.sqrt(d2) / Math.max(0.6, rad)) * 0.18)) {
              const idx = (iy * W + ix) * 4;
              d[idx] = d[idx + 1] = d[idx + 2] = 0;
              d[idx + 3] = 255;
            }
          }
        }
      }
    }
  }
}

/** Rough hand-drawn polyline rule/border helper on white 1-bit canvas. */
function drawInkRule(d, W, H, x1, y1, x2, y2, rad, rng, wobAmp = 0.65) {
  const dist = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
  const steps = Math.ceil(dist * 1.8);
  const nx = -(y2 - y1) / dist, ny = (x2 - x1) / dist;
  const ph = rng() * 6.283;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const wob = Math.sin(t * 9.0 + ph) * wobAmp;
    const xx = x1 + (x2 - x1) * t + nx * wob;
    const yy = y1 + (y2 - y1) * t + ny * wob;
    const r = Math.max(0.7, rad + (rng() - 0.5) * 0.45);
    const ir = Math.ceil(r);
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const ix = Math.round(xx + dx), iy = Math.round(yy + dy);
        if (ix < 0 || ix >= W || iy < 0 || iy >= H) continue;
        if (rng() < 0.92) {
          const idx = (iy * W + ix) * 4;
          d[idx] = d[idx + 1] = d[idx + 2] = 0;
          d[idx + 3] = 255;
        }
      }
    }
  }
}

/** Crooked hand-scrawled 1-bit ink-brush surname tag pinned to Old Li's 17 cleavers (ZERO fillText!). */
function makeSurnameTexture(THREE, ch, idxSeed = 0) {
  const W = 64, H = 76;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = 255;
  }
  const rng = makeRng(31993 + idxSeed * 7919 + ch.charCodeAt(0) * 131);

  // Uneven hand-torn/inked border + top twine pinhole mark
  drawInkRule(d, W, H, 5, 5, W - 5, 6, 1.25, rng, 0.55);
  drawInkRule(d, W, H, W - 5, 5, W - 6, H - 5, 1.25, rng, 0.55);
  drawInkRule(d, W, H, W - 5, H - 5, 5, H - 6, 1.25, rng, 0.55);
  drawInkRule(d, W, H, 6, H - 5, 5, 5, 1.25, rng, 0.55);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dy * dy <= 4) {
        const p = ((11 + dy) * W + (32 + dx)) * 4;
        d[p] = d[p + 1] = d[p + 2] = 0;
      }
    }
  }

  const strokes = HAND_INK_GLYPHS[ch] || CHALK_GLYPHS[ch];
  if (strokes) {
    const complex = strokes.length >= 9;
    drawInkGlyph(
      d, W, H, strokes,
      W * 0.5 + (rng() - 0.5) * 3.0,
      H * 0.55 + (rng() - 0.5) * 3.0,
      (complex ? 41 : 38) * (0.92 + rng() * 0.14),
      (complex ? 45 : 42) * (0.92 + rng() * 0.14),
      complex ? 2.05 : 2.45,
      rng,
      { rotAmp: 0.22, shearAmp: 0.18, wobAmp: 0.65, jitter: 0.95, dryTail: 0.78 }
    );
  }
  // Tiny stray ink-smudge specks from calloused fingers
  for (let s = 0; s < 14; s++) {
    const sx = Math.floor(8 + rng() * (W - 16));
    const sy = Math.floor(8 + rng() * (H - 16));
    if (rng() < 0.35) {
      const p = (sy * W + sx) * 4;
      d[p] = d[p + 1] = d[p + 2] = 0;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  // prop_cleaver_wrapped_* mat_tag uses glTF top-down V orientation -> flipY = false (no horizontal mirror!)
  tex.flipY = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Authentic 1990s hand-written barbershop price-list plaque on paper (ZERO ctx.fillText!). */
function makeBarberPriceTexture(THREE) {
  const W = 256, H = 352;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = 255;
  }
  const rng = makeRng(199301);

  // Hand-drawn slightly crooked double ink border frame
  drawInkRule(d, W, H, 12, 12, W - 12, 14, 2.2, rng, 0.7);
  drawInkRule(d, W, H, W - 12, 13, W - 13, H - 12, 2.2, rng, 0.7);
  drawInkRule(d, W, H, W - 12, H - 12, 12, H - 13, 2.2, rng, 0.7);
  drawInkRule(d, W, H, 13, H - 12, 12, 12, 2.2, rng, 0.7);
  drawInkRule(d, W, H, 19, 19, W - 19, 20, 1.0, rng, 0.5);
  drawInkRule(d, W, H, W - 19, 20, W - 20, H - 19, 1.0, rng, 0.5);
  drawInkRule(d, W, H, W - 19, H - 19, 19, H - 20, 1.0, rng, 0.5);
  drawInkRule(d, W, H, 20, H - 19, 19, 19, 1.0, rng, 0.5);

  const drawRow = (chars, xPositions, yBase, szX, szY, rad) => {
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const strokes = HAND_INK_GLYPHS[ch] || CHALK_GLYPHS[ch];
      if (!strokes) continue;
      const sx = szX * (0.90 + rng() * 0.16);
      const sy = szY * (0.90 + rng() * 0.16);
      const yy = yBase + i * 1.1 + (rng() - 0.5) * 4.2;
      drawInkGlyph(d, W, H, strokes, xPositions[i], yy, sx, sy, rad, rng, {
        rotAmp: 0.15, shearAmp: 0.14, shearBias: 0.04, wobAmp: 0.65, jitter: 1.05, dryTail: 0.74,
      });
    }
  };

  // Header: 理 发 价 目 + rough double divider line
  drawRow(['理', '发', '价', '目'], [54, 102, 154, 202], 66, 40, 44, 2.45);
  drawInkRule(d, W, H, 28, 104, W - 28, 106, 1.85, rng, 0.85);
  drawInkRule(d, W, H, 32, 111, W - 32, 112, 0.95, rng, 0.65);

  // Price rows: 理发 一元 / 刮脸 五角 / 洗头 八角
  const rows = [
    { left: ['理', '发'], right: ['一', '元'], y: 158 },
    { left: ['刮', '脸'], right: ['五', '角'], y: 226 },
    { left: ['洗', '头'], right: ['八', '角'], y: 294 },
  ];
  for (const r of rows) {
    drawRow(r.left, [56, 98], r.y, 34, 38, 2.05);
    // Short dashed brush dots connecting service -> price
    for (const dx of [126, 138]) {
      drawInkRule(d, W, H, dx - 2, r.y + (rng() - 0.5) * 3, dx + 2, r.y + (rng() - 0.5) * 3, 1.35, rng, 0.3);
    }
    drawRow(r.right, [166, 204], r.y, 33, 37, 2.05);
    if (r.y < 290) {
      drawInkRule(d, W, H, 36, r.y + 34, W - 36, r.y + 35, 0.85, rng, 0.6);
    }
  }

  // Subtle aging paper dust specks along margins
  for (let s = 0; s < 55; s++) {
    const sx = Math.floor(14 + rng() * (W - 28));
    const sy = Math.floor(14 + rng() * (H - 28));
    const p = (sy * W + sx) * 4;
    d[p] = d[p + 1] = d[p + 2] = 0;
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Authentic hand-scrawled, crooked, dry-chalk wall handwriting (ZERO computer font, ZERO sticker outline!).
 * Widened '槛' (+14%) for comfortable readability; includes natural rightward baseline droop,
 * uneven folk proportions, pressure tapering, and horizontal brick-mortar dry-chalk skipping.
 */
const CHALK_GLYPHS = {
  '老': [
    [[0.20, 0.24], [0.50, 0.21], [0.72, 0.18]],
    [[0.45, 0.06], [0.44, 0.22], [0.43, 0.42]],
    [[0.07, 0.46], [0.48, 0.41], [0.89, 0.36]],
    [[0.78, 0.11], [0.54, 0.40], [0.28, 0.62], [0.06, 0.77]],
    [[0.75, 0.56], [0.55, 0.65], [0.37, 0.72]],
    [[0.34, 0.55], [0.33, 0.80], [0.41, 0.89], [0.76, 0.89], [0.85, 0.84], [0.83, 0.70]],
  ],
  '周': [
    [[0.18, 0.14], [0.17, 0.54], [0.13, 0.82], [0.07, 0.94]],
    [[0.18, 0.15], [0.52, 0.11], [0.84, 0.09], [0.86, 0.55], [0.86, 0.91], [0.79, 0.94], [0.69, 0.87]],
    [[0.29, 0.32], [0.52, 0.30], [0.71, 0.27]],
    [[0.50, 0.18], [0.49, 0.46]],
    [[0.25, 0.49], [0.52, 0.46], [0.76, 0.43]],
    [[0.33, 0.61], [0.35, 0.81]],
    [[0.33, 0.61], [0.65, 0.58], [0.67, 0.77]],
    [[0.36, 0.79], [0.68, 0.76]],
  ],
  '李': [
    [[0.14, 0.27], [0.50, 0.24], [0.86, 0.20]],
    [[0.49, 0.06], [0.48, 0.49]],
    [[0.47, 0.25], [0.29, 0.41], [0.10, 0.52]],
    [[0.51, 0.26], [0.71, 0.39], [0.90, 0.49]],
    [[0.28, 0.55], [0.68, 0.51], [0.50, 0.63]],
    [[0.49, 0.62], [0.53, 0.76], [0.51, 0.92], [0.44, 0.94], [0.35, 0.87]],
    [[0.12, 0.73], [0.52, 0.70], [0.89, 0.67]],
  ],
  '五': [
    [[0.16, 0.18], [0.52, 0.15], [0.83, 0.12]],
    [[0.48, 0.17], [0.41, 0.52], [0.35, 0.84]],
    [[0.24, 0.50], [0.71, 0.45], [0.67, 0.82]],
    [[0.08, 0.87], [0.50, 0.84], [0.92, 0.81]],
  ],
  '块': [
    [[0.07, 0.41], [0.34, 0.36]],
    [[0.21, 0.16], [0.20, 0.71]],
    [[0.06, 0.77], [0.34, 0.62]],
    [[0.44, 0.37], [0.80, 0.31], [0.77, 0.57]],
    [[0.37, 0.61], [0.65, 0.58], [0.90, 0.54]],
    [[0.59, 0.11], [0.59, 0.49], [0.51, 0.74], [0.35, 0.91]],
    [[0.59, 0.59], [0.74, 0.78], [0.93, 0.91]],
  ],
  '放': [
    [[0.22, 0.11], [0.29, 0.22]],
    [[0.06, 0.31], [0.42, 0.25]],
    [[0.25, 0.47], [0.40, 0.45], [0.38, 0.78], [0.32, 0.90], [0.24, 0.82]],
    [[0.25, 0.29], [0.19, 0.58], [0.08, 0.84]],
    [[0.61, 0.10], [0.54, 0.34], [0.46, 0.49]],
    [[0.55, 0.33], [0.89, 0.26]],
    [[0.78, 0.30], [0.71, 0.60], [0.56, 0.80], [0.42, 0.91]],
    [[0.54, 0.47], [0.69, 0.71], [0.91, 0.91]],
  ],
  '门': [
    [[0.21, 0.10], [0.31, 0.23]],
    [[0.15, 0.28], [0.14, 0.62], [0.13, 0.91]],
    [[0.43, 0.18], [0.81, 0.13], [0.83, 0.55], [0.83, 0.89], [0.76, 0.93], [0.64, 0.84]],
  ],
  '槛': [
    [[0.03, 0.36], [0.27, 0.31]],
    [[0.16, 0.10], [0.15, 0.91]],
    [[0.15, 0.34], [0.08, 0.59], [0.02, 0.74]],
    [[0.17, 0.44], [0.26, 0.56]],
    [[0.36, 0.20], [0.36, 0.50]],
    [[0.48, 0.12], [0.48, 0.57]],
    [[0.66, 0.10], [0.61, 0.28], [0.56, 0.40]],
    [[0.63, 0.28], [0.93, 0.23]],
    [[0.67, 0.39], [0.83, 0.50]],
    [[0.36, 0.65], [0.39, 0.87]],
    [[0.37, 0.65], [0.89, 0.61], [0.87, 0.85]],
    [[0.54, 0.64], [0.54, 0.86]],
    [[0.71, 0.63], [0.70, 0.85]],
    [[0.28, 0.89], [0.63, 0.87], [0.97, 0.85]],
  ],
  '内': [
    [[0.16, 0.28], [0.15, 0.62], [0.14, 0.91]],
    [[0.16, 0.29], [0.52, 0.25], [0.83, 0.23], [0.85, 0.60], [0.84, 0.90], [0.77, 0.93], [0.66, 0.84]],
    [[0.49, 0.10], [0.48, 0.45], [0.37, 0.68], [0.24, 0.80]],
    [[0.48, 0.49], [0.64, 0.66], [0.74, 0.78]],
  ],
  '夜': [
    [[0.44, 0.06], [0.51, 0.15]],
    [[0.12, 0.23], [0.52, 0.19], [0.88, 0.16]],
    [[0.34, 0.28], [0.21, 0.51], [0.09, 0.66]],
    [[0.24, 0.49], [0.24, 0.90]],
    [[0.59, 0.27], [0.50, 0.44], [0.39, 0.58]],
    [[0.57, 0.38], [0.81, 0.34], [0.67, 0.64], [0.48, 0.81], [0.34, 0.89]],
    [[0.54, 0.49], [0.64, 0.57]],
    [[0.46, 0.55], [0.66, 0.76], [0.91, 0.91]],
  ],
  '里': [
    [[0.21, 0.14], [0.24, 0.51]],
    [[0.22, 0.14], [0.78, 0.10], [0.75, 0.48]],
    [[0.25, 0.32], [0.74, 0.28]],
    [[0.26, 0.49], [0.74, 0.46]],
    [[0.49, 0.13], [0.49, 0.84]],
    [[0.23, 0.68], [0.76, 0.64]],
    [[0.09, 0.88], [0.50, 0.85], [0.91, 0.83]],
  ],
  '别': [
    [[0.14, 0.17], [0.17, 0.39]],
    [[0.15, 0.17], [0.49, 0.13], [0.47, 0.35]],
    [[0.18, 0.37], [0.47, 0.34]],
    [[0.29, 0.52], [0.51, 0.49], [0.48, 0.81], [0.41, 0.90], [0.33, 0.82]],
    [[0.31, 0.38], [0.25, 0.66], [0.11, 0.87]],
    [[0.66, 0.26], [0.66, 0.64]],
    [[0.84, 0.10], [0.85, 0.88], [0.79, 0.93], [0.68, 0.84]],
  ],
  '封': [
    [[0.12, 0.28], [0.45, 0.23]],
    [[0.29, 0.10], [0.28, 0.45]],
    [[0.07, 0.48], [0.49, 0.42]],
    [[0.13, 0.67], [0.45, 0.62]],
    [[0.29, 0.48], [0.28, 0.82]],
    [[0.08, 0.87], [0.47, 0.76]],
    [[0.52, 0.38], [0.92, 0.32]],
    [[0.77, 0.10], [0.78, 0.88], [0.71, 0.93], [0.60, 0.84]],
    [[0.57, 0.54], [0.67, 0.66]],
  ],
  '死': [
    [[0.10, 0.18], [0.52, 0.15], [0.89, 0.11]],
    [[0.32, 0.18], [0.22, 0.42], [0.09, 0.60]],
    [[0.26, 0.39], [0.45, 0.36], [0.34, 0.67], [0.12, 0.89]],
    [[0.21, 0.52], [0.32, 0.61]],
    [[0.86, 0.39], [0.69, 0.51], [0.58, 0.57]],
    [[0.56, 0.24], [0.55, 0.77], [0.62, 0.87], [0.86, 0.87], [0.92, 0.81], [0.91, 0.65]],
  ],
  '，': [
    [[0.34, 0.64], [0.44, 0.74], [0.28, 0.90]],
  ],
};

function makeChalkWallTexture(THREE) {
  const W = 640, H = 224;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const rng = makeRng(199311);

  const drawChalkLine = (text, x0, y0, baseSz) => {
    let cx = x0;
    for (let ci = 0; ci < text.length; ci++) {
      const ch = text[ci];
      const strokes = CHALK_GLYPHS[ch];
      if (!strokes) continue;
      const isPunc = ch === '，';
      const wideBoost = ch === '槛' ? 1.15 : 1.0;
      const szX = baseSz * (isPunc ? 0.42 : (0.86 + rng() * 0.24) * wideBoost);
      const szY = baseSz * (0.88 + rng() * 0.22);
      const rot = (rng() - 0.5) * 0.22 + (ci % 3 === 0 ? 0.03 : -0.02);
      const shear = (rng() - 0.5) * 0.20 + 0.06;
      const by = y0 + ci * 1.45 + (rng() - 0.5) * 9.0;
      const cosr = Math.cos(rot), sinr = Math.sin(rot);

      for (const st of strokes) {
        const sox = (rng() - 0.5) * 3.0;
        const soy = (rng() - 0.5) * 3.0;
        const pts = st.map(([u, v]) => {
          const lx = (u - 0.5) * szX + (v - 0.5) * szY * shear;
          const ly = (v - 0.5) * szY;
          return [
            cx + szX * 0.5 + lx * cosr - ly * sinr + sox + (rng() - 0.5) * 1.7,
            by + szY * 0.5 + lx * sinr + ly * cosr + soy + (rng() - 0.5) * 1.7,
          ];
        });
        const totalSegs = Math.max(1, pts.length - 1);
        for (let si = 0; si < pts.length - 1; si++) {
          const [x1, y1] = pts[si];
          const [x2, y2] = pts[si + 1];
          const dist = Math.max(1.0, Math.hypot(x2 - x1, y2 - y1));
          const steps = Math.floor(dist * 1.6) + 1;
          const phase = rng() * 6.283;
          const nx = -(y2 - y1) / dist;
          const ny = (x2 - x1) / dist;
          for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            const gt = (si + t) / totalSegs;
            const wob = Math.sin(t * 7.5 + phase) * 0.82;
            const xx = x1 + (x2 - x1) * t + nx * wob;
            const yy = y1 + (y2 - y1) * t + ny * wob;
            const rad = 2.05 + (gt < 0.15 ? 0.88 : 0.0) - (0.72 * Math.max(0, (gt - 0.72) / 0.28)) + (rng() - 0.5) * 0.45;
            // Dry chalk skips organically across horizontal brick mortar recesses (~46px pitch)
            const my = ((yy % 44.0) + 44.0) % 44.0;
            const mortarGap = my < 2.2 || my > 41.8;
            const density = mortarGap ? 0.20 : (gt > 0.78 ? 0.68 : 0.88);
            const ir = Math.ceil(rad);
            for (let dy = -ir; dy <= ir; dy++) {
              for (let dx = -ir; dx <= ir; dx++) {
                const d2 = dx * dx + dy * dy;
                if (d2 > rad * rad) continue;
                const ix = Math.round(xx + dx);
                const iy = Math.round(yy + dy);
                if (ix < 0 || ix >= W || iy < 0 || iy >= H) continue;
                const edgeF = 1.0 - (Math.sqrt(d2) / Math.max(0.5, rad)) * 0.40;
                if (rng() < density * edgeF) {
                  const idx = (iy * W + ix) * 4;
                  d[idx] = d[idx + 1] = d[idx + 2] = 255;
                  d[idx + 3] = 255;
                }
              }
            }
          }
        }
      }
      cx += szX + (isPunc ? 0 : 3.2 + rng() * 7.2);
    }
  };

  drawChalkLine('老周，五块，放门槛内', 26, 30, 50);
  drawChalkLine('老李，五块，夜里别封死', 20, 118, 48);

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Build a merged InstancedMesh from a single-material loaded GLB prop (e.g. 12-hole coal briquette). */
function buildInstancedFromGLB(THREE, group, material, matrices, castShadow = true) {
  let geom = null;
  group.updateMatrixWorld(true);
  group.traverse((ch) => {
    if (ch.isMesh && !geom) {
      geom = ch.geometry.clone();
      geom.applyMatrix4(ch.matrixWorld);
    }
  });
  if (!geom || !matrices.length) return null;
  const im = new THREE.InstancedMesh(geom, material, matrices.length);
  for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  im.userData.castShadow = castShadow;
  return im;
}

/**
 * Radial vertex-colored organic patch (center = 1.0 -> mid ring = 0.85 -> outer rim = 0.0)
 * so MRT_FRAG `uFeather` dissolves its outer boundary into authentic 1-bit Blue-Noise stipple dots!
 */
function makeFeatheredPatch(THREE, radiusX, radiusZ, y, lobes, seed, mat, segs = 36, coreFrac = 0.56) {
  const rng = makeRng(seed);
  const phases = Array.from({ length: lobes }, () => rng() * Math.PI * 2);
  const ringR = [0.0, coreFrac, 0.82, 1.0];
  const ringC = [1.0, 0.96, 0.42, 0.0];

  const pos = [];
  const norm = [];
  const col = [];
  const idx = [];

  const sampleMod = (a) => {
    let m = 1.0;
    for (let k = 0; k < lobes; k++) {
      m += Math.sin(a * (k + 2) + phases[k]) * (0.16 / (k + 1));
    }
    return m;
  };

  // Vertex 0: center
  pos.push(0, 0, 0); norm.push(0, 1, 0); col.push(ringC[0], ringC[0], ringC[0]);

  for (let ri = 1; ri < ringR.length; ri++) {
    const rf = ringR[ri];
    const cf = ringC[ri];
    for (let si = 0; si < segs; si++) {
      const a = (si / segs) * Math.PI * 2;
      const mod = sampleMod(a);
      pos.push(Math.cos(a) * radiusX * mod * rf, 0, Math.sin(a) * radiusZ * mod * rf);
      norm.push(0, 1, 0);
      col.push(cf, cf, cf);
    }
  }

  // Center fan
  for (let si = 0; si < segs; si++) {
    const sn = (si + 1) % segs;
    idx.push(0, 1 + sn, 1 + si);
  }
  // Outer rings
  for (let ri = 1; ri < ringR.length - 1; ri++) {
    const b0 = 1 + (ri - 1) * segs;
    const b1 = 1 + ri * segs;
    for (let si = 0; si < segs; si++) {
      const sn = (si + 1) % segs;
      idx.push(b0 + si, b0 + sn, b1 + sn);
      idx.push(b0 + si, b1 + sn, b1 + si);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, mat);
  m.position.y = y;
  m.userData.castShadow = false;
  return m;
}

/** Tapered feathered rectangular ribbon (for Old Chen's cotton trouser flat razor wipe smear!). */
function makeFeatheredRibbon(THREE, width, length, mat) {
  const g = new THREE.PlaneGeometry(width, length, 6, 12);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = Math.abs(p.getX(i)) / (width * 0.5);   // 0 center .. 1 side edge
    const v = (p.getZ(i) / length) + 0.5;            // 0 back (heavy) .. 1 front (wiped thin tail)
    const sideFade = Math.max(0, 1 - Math.pow(u, 1.8));
    const endFade = Math.min(1, v * 4.5) * Math.max(0, 1 - Math.pow(Math.max(0, v - 0.55) / 0.45, 1.4));
    const c = Math.max(0, Math.min(1, sideFade * endFade * 1.12));
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, mat);
  m.userData.castShadow = false;
  return m;
}

function addBox(THREE, parent, size, pos, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  m.userData.castShadow = opts.castShadow !== false;
  parent.add(m);
  return m;
}

function addCyl(THREE, parent, rTop, rBot, h, segs, pos, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  m.userData.castShadow = opts.castShadow !== false;
  parent.add(m);
  return m;
}

function place(parent, obj, pos, rotY = 0, scale = 1, rotXYZ = null) {
  obj.position.set(pos[0], pos[1], pos[2]);
  if (rotXYZ) obj.rotation.set(rotXYZ[0], rotXYZ[1], rotXYZ[2]);
  else obj.rotation.y = rotY;
  if (Array.isArray(scale)) obj.scale.set(scale[0], scale[1], scale[2]);
  else obj.scale.setScalar(scale);
  parent.add(obj);
  return obj;
}

// ==============================================================================
// SCENE 1: 理发铺 · 老周 (cg_corpse_zhou) — HIGH-CRAFT 1990s BARBERSHOP (4-COLOR 1-BIT)
// ==============================================================================
async function buildSceneZhou(eng) {
  const { THREE, loadGLB, makeMat, stylizeGroup } = eng;
  const scene = new THREE.Scene();
  const cutawayWalls = [];

  const names = [
    'char_zhou', 'prop_whetstone', 'prop_towel_folded', 'prop_barber_mirror',
    'prop_barber_pole', 'prop_clipper_manual', 'prop_clipper_electric',
    'prop_razor_rack', 'prop_shaving_set', 'cc0_barber_chair', 'cc0_barber_cabinet',
    'cc0_barber_drawer', 'cc0_sink', 'cc0_towel_stack', 'cc0_scissors',
    'cc0_shave_brush', 'cc0_soap_dish', 'cc0_wood_bench', 'cc0_broom',
    // High-craft 1990s northern-Chinese barbershop detail pack (9 GLBs) + period-accurate reused props
    'barber_kettle', 'barber_steamer_pot', 'barber_bottles', 'barber_dryer',
    'barber_basin_stand', 'barber_radiator', 'barber_fusebox', 'barber_hanging_cape',
    'barber_hair_tuft', 'coal_wall_wiring', 'coal_wall_calendar', 'coal_thermos', 'coal_dustpan',
  ];
  const loaded = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadGLB(n)])));

  // Calibrated for tightened 720p Obra Dinn contrast ramp (blackCut=0.19, whiteCut=0.59) -> ~43% clean bone white!
  const W = 3.3, D = 3.8, H = 2.48;
  const mTileFloor = makeMat('mat_tile', { albedo: 0.84, pattern: 1, patternScale: 4.0, id: 245 });
  const mTileWall  = makeMat('mat_tile', { albedo: 0.78, pattern: 1, patternScale: 4.0, id: 247 });
  const mPlaster   = makeMat('mat_stone', { albedo: 0.68, id: 249 });
  const mCeiling   = makeMat('mat_wood_dark', { albedo: 0.34, id: 250 });
  const mBeam      = makeMat('mat_wood_dark', { albedo: 0.14, id: 88 });
  const mTrim      = makeMat('mat_wood_dark', { albedo: 0.10, id: 90 });
  const mPipe      = makeMat('mat_metal_dark', { albedo: 0.16, id: 108 });
  const mFrame     = makeMat('mat_wood', { albedo: 0.38, id: 84 });

  // Grounded ceramic tile floor
  addBox(THREE, scene, [W + 0.16, 0.08, D + 0.16], [0, -0.04, 0], mTileFloor, { castShadow: false });

  // Subtle feathered melted-snow threshold puddle right inside the storefront door + damp sink drip patch
  const mWetFloor = makeMat('mat_stone', {
    albedo: 0.30, spec: 0.55, shininess: 32, id: 244, edgeBoost: 0.0, vertexColors: true, feather: true,
  });
  const doorPuddle = makeFeatheredPatch(THREE, 0.46, 0.28, 0.003, 7, 451, mWetFloor, 32, 0.42);
  doorPuddle.position.set(0.46, 0.003, -1.56);
  doorPuddle.rotation.y = 0.14;
  scene.add(doorPuddle);
  const sinkDrip = makeFeatheredPatch(THREE, 0.24, 0.18, 0.003, 5, 457, mWetFloor, 22, 0.36);
  sinkDrip.position.set(-0.92, 0.003, -1.24);
  scene.add(sinkDrip);

  // Subtle winter snow drift tracked across the outer threshold edge
  const mSnowTrack = makeMat('mat_snow', {
    albedo: 0.98, emissive: 0.14, id: 243, edgeBoost: 0.0, vertexColors: true, feather: true,
  });
  const snowThresh = makeFeatheredPatch(THREE, 0.34, 0.16, 0.0036, 6, 463, mSnowTrack, 24, 0.44);
  snowThresh.position.set(0.62, 0.0036, -1.73);
  scene.add(snowThresh);

  // 4 Structural corner pilasters anchoring walls & ceiling cleanly
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(THREE, scene, [0.11, H, 0.11], [sx * (W / 2 - 0.045), H * 0.5, sz * (D / 2 - 0.045)], mBeam, { castShadow: false });
    }
  }

  // CLOSED CEILING SLAB + 3 TRANSVERSE CONCRETE BEAMS + UNLIT DUAL FLUORESCENT LAMP FIXTURE ("屋里没开顶灯")
  const ceiling = new THREE.Group();
  addBox(THREE, ceiling, [W + 0.16, 0.08, D + 0.16], [0, H + 0.04, 0], mCeiling);
  for (const bz of [-1.15, 0.0, 1.15]) {
    addBox(THREE, ceiling, [W, 0.14, 0.13], [0, H - 0.07, bz], mBeam);
  }
  addBox(THREE, ceiling, [W, 0.06, 0.05], [0, H - 0.03, -D / 2 + 0.025], mTrim);
  addBox(THREE, ceiling, [W, 0.06, 0.05], [0, H - 0.03,  D / 2 - 0.025], mTrim);
  addBox(THREE, ceiling, [0.05, 0.06, D], [-W / 2 + 0.025, H - 0.03, 0], mTrim);
  addBox(THREE, ceiling, [0.05, 0.06, D], [ W / 2 - 0.025, H - 0.03, 0], mTrim);
  // Hanging unlit vintage dual-tube fluorescent ceiling fixture + pull-chain housing
  addBox(THREE, ceiling, [0.02, 0.24, 0.02], [-0.45, H - 0.18, -0.10], mPipe, { castShadow: false });
  addBox(THREE, ceiling, [0.02, 0.24, 0.02], [ 0.45, H - 0.18, -0.10], mPipe, { castShadow: false });
  addBox(THREE, ceiling, [1.22, 0.05, 0.14], [0, H - 0.30, -0.10], mPipe, { castShadow: false });
  addCyl(THREE, ceiling, 0.015, 0.015, 1.16, 8, [0, H - 0.34, -0.135], makeMat('mat_ceramic', { albedo: 0.52, id: 141 }), { rot: [0, 0, Math.PI / 2], castShadow: false });
  addCyl(THREE, ceiling, 0.015, 0.015, 1.16, 8, [0, H - 0.34, -0.065], makeMat('mat_ceramic', { albedo: 0.52, id: 142 }), { rot: [0, 0, Math.PI / 2], castShadow: false });
  scene.add(ceiling);
  cutawayWalls.push({ mesh: ceiling, outward: new THREE.Vector3(0, 1, 0), center: new THREE.Vector3(0, H, 0), thresh: 0.48 });

  // LEFT WALL (x = -W/2) — clean glazed vanity tiles, plaster, HAND-SCRAWLED PRICE PLAQUE, wiring, wide towel shelf
  const wallL = new THREE.Group();
  addBox(THREE, wallL, [0.08, 1.32, D], [-W / 2 - 0.04, 0.66, 0], mTileWall);
  addBox(THREE, wallL, [0.08, H - 1.32, D], [-W / 2 - 0.04, 1.32 + (H - 1.32) * 0.5, 0], mPlaster);
  addBox(THREE, wallL, [0.04, 0.08, D], [-W / 2 + 0.02, 0.04, 0], mTrim);
  addBox(THREE, wallL, [0.04, 0.055, D], [-W / 2 + 0.02, 1.32, 0], mTrim);
  // Vintage framed hand-scrawled price-list plaque ("理发价目: 理发一元 / 刮脸五角 / 洗头八角", ZERO fillText!)
  // Lifted to y = 1.78 so kettle bail handle has crisp breathing room beneath the frame!
  addBox(THREE, wallL, [0.026, 0.50, 0.37], [-W / 2 + 0.014, 1.78, 0.72], mTrim, { castShadow: false });
  addBox(THREE, wallL, [0.018, 0.44, 0.31], [-W / 2 + 0.022, 1.78, 0.72], mFrame, { castShadow: false });
  const priceTex = makeBarberPriceTexture(THREE);
  const priceMat = makeMat('mat_paper', { albedo: 0.96, spec: 0.0, emissive: 0.08, map: priceTex, id: 163, edgeBoost: 0.0 });
  const pricePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.40), priceMat);
  pricePlane.position.set(-W / 2 + 0.033, 1.78, 0.72);
  pricePlane.rotation.y = Math.PI * 0.5;
  pricePlane.userData.castShadow = false;
  wallL.add(pricePlane);
  // Exposed 1990s ceramic knob-and-tube electrical wiring + pull switch between mirror & price plaque (Blender +Y -> -PI/2 faces +X)
  const wireL = stylizeGroup(loaded.coal_wall_wiring, {
    idOffset: 132,
    castShadow: false,
    overrides: { mat_dark_plastic: { albedo: 0.06 }, mat_ceramic: { albedo: 0.96, emissive: 0.08 }, mat_paper: { albedo: 0.90 }, mat_wood: { albedo: 0.38 } },
  });
  place(wallL, wireL, [-W / 2 + 0.004, 1.28, 0.34], -Math.PI * 0.5, 0.96);
  // Wide sturdy wooden towel/kettle shelf above side drawer (top y = 1.194)
  addBox(THREE, wallL, [0.28, 0.028, 0.88], [-W / 2 + 0.14, 1.18, 0.74], mFrame);
  for (const bz of [0.42, 1.06]) {
    addBox(THREE, wallL, [0.22, 0.032, 0.036], [-W / 2 + 0.11, 1.08, bz], mTrim, { rot: [0, 0, -0.62], castShadow: false });
  }
  scene.add(wallL);
  cutawayWalls.push({ mesh: wallL, outward: new THREE.Vector3(-1, 0, 0), center: new THREE.Vector3(-W / 2, 1.0, 0), thresh: 0.20 });

  // RIGHT WALL (x = +W/2) — tiled wainscoting, dado rail, wooden peg rail + 2 HANGING BARBER CAPES!
  const wallR = new THREE.Group();
  addBox(THREE, wallR, [0.08, 1.32, D], [W / 2 + 0.04, 0.66, 0], mTileWall);
  addBox(THREE, wallR, [0.08, H - 1.32, D], [W / 2 + 0.04, 1.32 + (H - 1.32) * 0.5, 0], mPlaster);
  addBox(THREE, wallR, [0.04, 0.08, D], [W / 2 - 0.02, 0.04, 0], mTrim);
  addBox(THREE, wallR, [0.04, 0.055, D], [W / 2 - 0.02, 1.32, 0], mTrim);
  addBox(THREE, wallR, [0.03, 0.08, 1.15], [W / 2 - 0.015, 1.68, 0.52], mFrame, { castShadow: false });
  for (let i = 0; i < 5; i++) {
    addCyl(THREE, wallR, 0.008, 0.010, 0.06, 6, [W / 2 - 0.045, 1.68, 0.08 + i * 0.22], mPipe, { rot: [0, 0, Math.PI / 2], castShadow: false });
  }
  // 2 Hanging pleated cloth barber capes on peg hooks (Blender +Y -> +PI/2 faces -X into room!)
  const capeA = stylizeGroup(loaded.barber_hanging_cape.clone(true), {
    idOffset: 136,
    overrides: { mat_fabric: { albedo: 0.80 } },
  });
  place(wallR, capeA, [W / 2 - 0.026, 1.67, 0.30], Math.PI * 0.5, [1.0, 1.0, 1.0]);
  const capeB = stylizeGroup(loaded.barber_hanging_cape.clone(true), {
    idOffset: 139,
    overrides: { mat_fabric: { albedo: 0.34 } },
  });
  place(wallR, capeB, [W / 2 - 0.026, 1.67, 0.74], Math.PI * 0.5 + 0.06, [0.92, 0.88, 0.92]);
  scene.add(wallR);
  cutawayWalls.push({ mesh: wallR, outward: new THREE.Vector3(1, 0, 0), center: new THREE.Vector3(W / 2, 1.0, 0), thresh: 0.20 });

  // BACK WALL (z = -D/2): Recessed storefront glass door + transom mullions + sink pipes + fusebox + tear-off calendar!
  const wallB = new THREE.Group();
  addBox(THREE, wallB, [1.46, 1.32, 0.12], [-0.92, 0.66, -D / 2 - 0.06], mTileWall);
  addBox(THREE, wallB, [1.46, H - 1.32, 0.12], [-0.92, 1.32 + (H - 1.32) * 0.5, -D / 2 - 0.06], mPlaster);
  addBox(THREE, wallB, [1.46, 0.08, 0.04], [-0.92, 0.04, -D / 2 + 0.02], mTrim);
  addBox(THREE, wallB, [1.46, 0.055, 0.04], [-0.92, 1.32, -D / 2 + 0.02], mTrim);
  // Exposed vertical cast-iron cold/drain water pipes + iron clamp straps behind shampoo sink
  addCyl(THREE, wallB, 0.028, 0.028, H, 10, [-1.42, H * 0.5, -D / 2 + 0.055], mPipe, { castShadow: false });
  addCyl(THREE, wallB, 0.014, 0.014, H, 8,  [-1.33, H * 0.5, -D / 2 + 0.045], mPipe, { castShadow: false });
  for (const cy of [0.58, 1.48, 2.12]) {
    addBox(THREE, wallB, [0.16, 0.024, 0.075], [-1.375, cy, -D / 2 + 0.038], mTrim, { castShadow: false });
  }
  addBox(THREE, wallB, [0.46, 0.025, 0.14], [-0.92, 1.24, -D / 2 + 0.07], mFrame, { castShadow: false });
  // Vintage electric meter & porcelain knife-switch fusebox + steel conduit to ceiling (Blender +Y -> PI faces +Z)
  const fusebox = stylizeGroup(loaded.barber_fusebox, {
    idOffset: 142,
    castShadow: false,
    overrides: {
      mat_wood_dark: { albedo: 0.14 }, mat_dark_plastic: { albedo: 0.06 },
      mat_ceramic: { albedo: 0.94 }, mat_paper: { albedo: 0.96 }, mat_metal: { albedo: 0.84 }, mat_metal_dark: { albedo: 0.12 },
    },
  });
  place(wallB, fusebox, [-0.42, 1.62, -D / 2 + 0.004], Math.PI, 0.98);
  // Classic 1990s tear-off wall calendar above the shampoo sink
  const calB = stylizeGroup(loaded.coal_wall_calendar, {
    idOffset: 146,
    castShadow: false,
    overrides: { mat_wood_dark: { albedo: 0.12 }, mat_paper: { albedo: 0.94 }, mat_metal_dark: { albedo: 0.08 } },
  });
  place(wallB, calB, [-0.92, 1.68, -D / 2 + 0.004], Math.PI, 1.06);
  // Right pier + upper transom header
  addBox(THREE, wallB, [0.44, H, 0.12], [1.43, H * 0.5, -D / 2 - 0.06], mPlaster);
  addBox(THREE, wallB, [1.42, 0.34, 0.12], [0.51, H - 0.17, -D / 2 - 0.06], mPlaster);
  // Recessed wooden storefront doorframe & mullions (x = -0.19 .. +1.21)
  addBox(THREE, wallB, [0.08, 2.16, 0.14], [-0.19, 1.08, -D / 2 - 0.05], mTrim);
  addBox(THREE, wallB, [0.08, 2.16, 0.14], [ 1.21, 1.08, -D / 2 - 0.05], mTrim);
  addBox(THREE, wallB, [1.48, 0.09, 0.16], [ 0.51, 2.13, -D / 2 - 0.05], mTrim);
  addBox(THREE, wallB, [1.40, 0.42, 0.07], [ 0.51, 0.21, -D / 2 - 0.05], mTrim);
  addBox(THREE, wallB, [0.045, 1.72, 0.06], [0.51, 1.27, -D / 2 - 0.05], mTrim);
  addBox(THREE, wallB, [1.34, 0.045, 0.06], [0.51, 1.66, -D / 2 - 0.05], mTrim);
  addBox(THREE, wallB, [1.34, 0.035, 0.05], [0.51, 1.06, -D / 2 - 0.05], mTrim);
  addBox(THREE, wallB, [1.36, 0.08, 0.18],  [0.51, 0.04, -D / 2 + 0.04], mTrim);
  addCyl(THREE, wallB, 0.010, 0.010, 0.22, 8, [0.42, 0.98, -D / 2 + 0.01], makeMat('mat_metal', { id: 103 }), { castShadow: false });
  scene.add(wallB);
  cutawayWalls.push({ mesh: wallB, outward: new THREE.Vector3(0, 0, -1), center: new THREE.Vector3(0, 1.0, -D / 2), thresh: 0.24 });

  // FRONT WALL (z = +D/2) — enclosed for shadows, hidden on normal front orbit
  const wallF = new THREE.Group();
  addBox(THREE, wallF, [W, 1.32, 0.08], [0, 0.66, D / 2 + 0.04], mTileWall);
  addBox(THREE, wallF, [W, H - 1.32, 0.08], [0, 1.32 + (H - 1.32) * 0.5, D / 2 + 0.04], mPlaster);
  addBox(THREE, wallF, [W, 0.08, 0.04], [0, 0.04, D / 2 - 0.02], mTrim);
  scene.add(wallF);
  cutawayWalls.push({ mesh: wallF, outward: new THREE.Vector3(0, 0, 1), center: new THREE.Vector3(0, 1.0, D / 2), thresh: 0.08 });

  // HERO: High-res Old Zhou supine flat on cold tile floor (31k tris, sculpted sleeve/shirt/trouser folds + fold AO!)
  const zhou = stylizeGroup(loaded.char_zhou, {
    idOffset: 0,
    overrides: {
      mat_skin:  { albedo: 0.94 },
      mat_shirt: { albedo: 0.66 },
      mat_pants: { albedo: 0.065 },
      mat_hair:  { albedo: 0.055 },
      mat_shoes: { albedo: 0.045 },
      mat_wound: { albedo: 0.015, spec: 0.52, accent: 0, edgeBoost: 0.0 },
      mat_stain: { albedo: 0.025, spec: 0.30, accent: 0, edgeBoost: 0.0 },
    },
  });
  place(scene, zhou, [0.16, 0.0, 0.04], 0);

  // Four-folded thick grey terry towel right under Zhou's head
  place(scene, stylizeGroup(loaded.prop_towel_folded, {
    idOffset: 17,
    overrides: { mat_fabric: { albedo: 0.80, id: 185 } },
  }), [0.16, 0.001, -0.60], 0.06, 1.06);

  // Feathered 1-bit stipple-rimmed dark frozen blood pool — stops cleanly ~0.5m short of barber chair pedestal
  const mBloodDark = makeMat('mat_wound', {
    albedo: 0.015, spec: 0.24, accent: 0, id: 73, edgeBoost: 0.0, vertexColors: true, feather: true,
  });
  const pool = makeFeatheredPatch(THREE, 0.38, 0.33, 0.004, 6, 401, mBloodDark, 38, 0.56);
  pool.position.set(0.14, 0.004, -0.64);
  scene.add(pool);
  const subPool = makeFeatheredPatch(THREE, 0.16, 0.13, 0.0045, 5, 409, mBloodDark, 26, 0.44);
  subPool.position.set(0.44, 0.0045, -0.51);
  scene.add(subPool);
  const microPool = makeFeatheredPatch(THREE, 0.09, 0.075, 0.0045, 5, 417, mBloodDark, 20, 0.34);
  microPool.position.set(-0.18, 0.0045, -0.78);
  scene.add(microPool);

  // HERO IMPACT: Coarse concave whetstone frozen mid-crash against Zhou's forehead
  const stone = stylizeGroup(loaded.prop_whetstone, {
    idOffset: 31,
    overrides: {
      mat_stone: { albedo: 0.78, id: 135 },
      mat_wound: { albedo: 0.015, accent: 0, id: 71, edgeBoost: 0.0 },
      mat_stain: { albedo: 0.035, accent: 0, id: 72, edgeBoost: 0.0 },
    },
  });
  place(scene, stone, [0.14, 0.258, -0.615], 0, 1.08, [0.16, 0.14, -0.24]);

  // REFINED FROZEN 3D IMPACT BURST (`edgeBoost: 0.0` -> crisp fine ink beads, zero noisy sticker halos!)
  const rng = makeRng(202601);
  const dummy = new THREE.Object3D();
  const impCenter = new THREE.Vector3(0.14, 0.28, -0.615);
  const dropGeo = new THREE.IcosahedronGeometry(1.0, 0);
  const mDrop = makeMat('mat_wound', { albedo: 0.015, spec: 0.0, accent: 0, id: 76, edgeBoost: 0.0 });
  const dropCount = 148;
  const dropIM = new THREE.InstancedMesh(dropGeo, mDrop, dropCount);
  dropIM.userData.castShadow = false;
  for (let i = 0; i < dropCount; i++) {
    const ang = rng() * Math.PI * 2;
    const elev = 0.16 + rng() * 0.92;
    const rad = 0.16 + Math.pow(rng(), 0.78) * 0.38;
    const dir = new THREE.Vector3(Math.cos(ang) * Math.cos(elev), Math.sin(elev), Math.sin(ang) * Math.cos(elev)).normalize();
    dummy.position.copy(impCenter).addScaledVector(dir, rad);
    if (dummy.position.y < 0.03) dummy.position.y = 0.03 + rng() * 0.08;
    dummy.lookAt(dummy.position.clone().add(dir));
    const r = 0.0028 + Math.pow(rng(), 2.3) * 0.0072;
    dummy.scale.set(r, r, r * (1.2 + rng() * 2.4));
    dummy.updateMatrix();
    dropIM.setMatrixAt(i, dummy.matrix);
  }
  dropIM.instanceMatrix.needsUpdate = true;
  scene.add(dropIM);

  // Fine bone-white stone grit specks
  const mChip = makeMat('mat_foam', { albedo: 1.0, emissive: 0.95, id: 212, edgeBoost: 0.0 });
  const chipIM = new THREE.InstancedMesh(dropGeo, mChip, 44);
  chipIM.userData.castShadow = false;
  for (let i = 0; i < 44; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.17 + rng() * 0.42;
    dummy.position.set(impCenter.x + Math.cos(a) * r, impCenter.y + 0.04 + rng() * 0.34, impCenter.z + Math.sin(a) * r);
    dummy.scale.setScalar(0.0024 + rng() * 0.0036);
    dummy.updateMatrix();
    chipIM.setMatrixAt(i, dummy.matrix);
  }
  chipIM.instanceMatrix.needsUpdate = true;
  scene.add(chipIM);

  // SPOTLESS VINTAGE BARBER CHAIR (bold solid-ink leather + gleaming bone chrome!)
  place(scene, stylizeGroup(loaded.cc0_barber_chair, {
    idOffset: 43,
    overrides: {
      mat_metal:   { albedo: 0.88, spec: 0.68, id: 105 },
      mat_leather: { albedo: 0.055, spec: 0.22, id: 223 },
    },
  }), [-0.66, 0, -0.05], 1.18, 1.04);

  // LEFT WALL VANITY STATION (dynamic Box3 seating so zero bottles/dryer overhang!)
  const cabObj = place(scene, stylizeGroup(loaded.cc0_barber_cabinet, {
    idOffset: 51,
    overrides: { mat_wood: { albedo: 0.54 }, mat_wood_dark: { albedo: 0.14 } },
  }), [-1.34, 0, -0.18], Math.PI / 2, 1.0);
  const drwObj = place(scene, stylizeGroup(loaded.cc0_barber_drawer, {
    idOffset: 57,
    overrides: { mat_wood_dark: { albedo: 0.34 }, mat_wood: { albedo: 0.48 } },
  }), [-1.34, 0, 0.72], Math.PI / 2, 1.0);
  cabObj.updateMatrixWorld(true);
  drwObj.updateMatrixWorld(true);
  const cabBox = new THREE.Box3().setFromObject(cabObj);
  const drwBox = new THREE.Box3().setFromObject(drwObj);
  const cabY = 0.91;
  const drwY = drwBox.max.y;

  place(scene, stylizeGroup(loaded.prop_barber_mirror, { idOffset: 63 }), [-1.54, 0.98, -0.18], Math.PI / 2, 1.06);

  // HERO FORENSIC CLUE: Empty #5 slot wooden straight-razor rack + barber tools (clean spacing!)
  place(scene, stylizeGroup(loaded.prop_razor_rack, { idOffset: 69 }), [-1.29, cabY, -0.46], Math.PI / 2 - 0.18, 1.08);
  place(scene, stylizeGroup(loaded.prop_shaving_set, { idOffset: 81 }), [-1.23, cabY, -0.27], 0.9, 1.0);
  place(scene, stylizeGroup(loaded.cc0_shave_brush, { idOffset: 85 }), [-1.18, cabY, -0.35], 0.2, 1.05);
  place(scene, stylizeGroup(loaded.prop_clipper_manual, { idOffset: 73 }), [-1.23, cabY, -0.12], 0.45, 1.15);
  place(scene, stylizeGroup(loaded.cc0_scissors, { idOffset: 89 }), [-1.19, cabY + 0.005, 0.01], 0, 1.05, [Math.PI / 2, 0.0, 0.65]);
  place(scene, stylizeGroup(loaded.prop_clipper_electric, { idOffset: 77 }), [-1.22, cabY, 0.13], -0.62, 1.06);

  // Vintage vanity bottles cluster (hair tonic, talcum tin, bulb spray atomizer, comb cup + 3 combs) tucked along back-right of cabinet
  const bottlesZ = Math.min(0.22, cabBox.max.z - 0.17);
  place(scene, stylizeGroup(loaded.barber_bottles, {
    idOffset: 150,
    overrides: {
      mat_glass: { albedo: 0.10, spec: 0.55 }, mat_ceramic: { albedo: 0.94 },
      mat_metal: { albedo: 0.86 }, mat_metal_dark: { albedo: 0.12 }, mat_dark_plastic: { albedo: 0.05 },
    },
  }), [-1.37, cabY, bottlesZ], Math.PI * 0.5 - 0.08, 0.98);

  // Side drawer top: stacked white terry towels + vintage 1980s chrome hair dryer w/ coiled black cord
  const drwMidZ = (drwBox.min.z + drwBox.max.z) * 0.5;
  place(scene, stylizeGroup(loaded.cc0_towel_stack, {
    idOffset: 93,
    overrides: { mat_fabric: { albedo: 0.86 } },
  }), [-1.32, drwY, Math.max(drwBox.min.z + 0.16, drwMidZ - 0.14)], 0.14, 1.04);
  place(scene, stylizeGroup(loaded.barber_dryer, {
    idOffset: 154,
    overrides: { mat_metal: { albedo: 0.88, spec: 0.65 }, mat_dark_plastic: { albedo: 0.05 } },
  }), [-1.30, drwY, Math.min(drwBox.max.z - 0.16, drwMidZ + 0.15)], -0.45, 0.96);

  // Upper wall towel shelf (top y = 1.194): aluminum hot-water kettle + 1990s vacuum thermos flask!
  place(scene, stylizeGroup(loaded.barber_kettle, {
    idOffset: 158,
    overrides: { mat_metal: { albedo: 0.84, spec: 0.55 }, mat_metal_dark: { albedo: 0.12 }, mat_dark_plastic: { albedo: 0.05 } },
  }), [-1.48, 1.194, 0.56], 0.36, 0.94);
  place(scene, stylizeGroup(loaded.coal_thermos, {
    idOffset: 162,
    overrides: { mat_paper: { albedo: 0.88 }, mat_metal: { albedo: 0.84 }, mat_metal_dark: { albedo: 0.10 }, mat_dark_plastic: { albedo: 0.06 } },
  }), [-1.49, 1.194, 0.96], 0.88, 0.98);

  // Vintage wooden washbasin stand w/ white enamel basin & draped terry towel tucked cleanly between sink & vanity!
  // (Back rail is at Blender -Y -> Three.js +Z, so rotY = -PI/2 seats it flush against wallL!)
  place(scene, stylizeGroup(loaded.barber_basin_stand, {
    idOffset: 166,
    overrides: { mat_wood_dark: { albedo: 0.16 }, mat_wood: { albedo: 0.48 }, mat_ceramic: { albedo: 0.96 }, mat_fabric: { albedo: 0.84 } },
  }), [-1.36, 0, -1.14], -Math.PI * 0.5 + 0.06, 0.98);

  // Shampoo sink + soap dish + low slatted wooden utility stand holding hot-towel sterilizer pot!
  place(scene, stylizeGroup(loaded.cc0_sink, { idOffset: 97 }), [-0.92, 0, -1.58], 0.0, 1.02);
  place(scene, stylizeGroup(loaded.cc0_soap_dish, { idOffset: 101 }), [-0.74, 0.81, -1.62], 0.3, 1.0);
  // Slatted wooden stand right beside sink under fusebox
  addBox(THREE, scene, [0.34, 0.028, 0.34], [-0.48, 0.426, -1.62], mFrame);
  for (const sx of [-0.14, 0.14]) {
    for (const sz of [-0.14, 0.14]) {
      addBox(THREE, scene, [0.032, 0.42, 0.032], [-0.48 + sx, 0.21, -1.62 + sz], mTrim);
    }
  }
  addBox(THREE, scene, [0.30, 0.020, 0.30], [-0.48, 0.14, -1.62], mTrim, { castShadow: false });
  place(scene, stylizeGroup(loaded.barber_steamer_pot, {
    idOffset: 170,
    overrides: { mat_metal: { albedo: 0.84, spec: 0.52 }, mat_dark_plastic: { albedo: 0.06 }, mat_fabric: { albedo: 0.92 } },
  }), [-0.48, 0.44, -1.62], -0.42, 1.02);

  // RIGHT WALL: 7-section cast-iron steam heating radiator + waiting bench + leaning broom + sheet-iron dustpan!
  place(scene, stylizeGroup(loaded.barber_radiator, {
    idOffset: 174,
    overrides: { mat_metal_dark: { albedo: 0.16, spec: 0.30 }, mat_metal: { albedo: 0.84 } },
  }), [1.51, 0, -0.68], -Math.PI * 0.5, 1.0);
  place(scene, stylizeGroup(loaded.cc0_wood_bench, { idOffset: 107, overrides: { mat_wood: { albedo: 0.44 } } }), [1.30, 0, 0.56], -Math.PI / 2, 0.98);
  place(scene, stylizeGroup(loaded.cc0_broom, { idOffset: 113 }), [1.46, 0, -1.42], 0, 1.0, [0.12, 0.2, -0.14]);
  place(scene, stylizeGroup(loaded.coal_dustpan, {
    idOffset: 178,
    overrides: { mat_metal_dark: { albedo: 0.14 }, mat_metal: { albedo: 0.78 }, mat_wood: { albedo: 0.48 }, mat_coal: { albedo: 0.04 } },
  }), [1.24, 0, -1.30], 0.62, 0.92);

  // 145 INSTANCED CLIPPED DARK HAIR TUFTS swept around barber chair pedestal, vanity skirting & broom/dustpan!
  const hairMats = [];
  const hairClusters = [
    [-0.66, -0.05, 0.48, 68], // around barber chair pedestal
    [-0.98, -0.18, 0.30, 26], // vanity skirting edge
    [ 1.28, -1.24, 0.24, 34], // swept pile near broom & dustpan
    [-0.36,  0.42, 0.32, 17], // stray tufts kicked across cold tiles
  ];
  for (const [hx, hz, hrad, hcnt] of hairClusters) {
    for (let i = 0; i < hcnt; i++) {
      const a = rng() * Math.PI * 2;
      const r = (hx < -0.5 && hz < 0.0 ? 0.18 : 0.02) + Math.pow(rng(), 0.75) * hrad;
      const sc = 0.65 + rng() * 1.15;
      dummy.position.set(hx + Math.cos(a) * r, 0.001, hz + Math.sin(a) * r);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(sc, 1.0, sc * (0.75 + rng() * 0.55));
      dummy.updateMatrix();
      hairMats.push(dummy.matrix.clone());
    }
  }
  const mHairTuft = makeMat('mat_hair', { albedo: 0.04, spec: 0.02, id: 29, edgeBoost: 0.0 });
  const hairIM = buildInstancedFromGLB(THREE, loaded.barber_hair_tuft, mHairTuft, hairMats, false);
  if (hairIM) scene.add(hairIM);

  // OUTSIDE STOREFRONT: FULL SPINNING 3D RED/BLUE BARBER POLE centered cleanly inside glass window pane
  const polePivot = new THREE.Group();
  polePivot.position.set(0.24, 0.80, -2.06);
  const poleMesh = stylizeGroup(loaded.prop_barber_pole, {
    idOffset: 121,
    castShadow: false,
    overrides: {
      mat_accent_red:  { accent: 1, albedo: 0.84, emissive: 0.72, id: 230 },
      mat_accent_blue: { accent: 2, albedo: 0.84, emissive: 0.72, id: 234 },
      mat_ceramic:     { albedo: 0.98, emissive: 0.94, id: 236 },
    },
  });
  poleMesh.position.set(0, -0.32, 0);
  poleMesh.scale.setScalar(1.10);
  polePivot.userData.dynamic = true;
  polePivot.add(poleMesh);
  scene.add(polePivot);

  const shadowPos = new THREE.Vector3(0.45, 1.56, -1.65);
  const shadowTgt = new THREE.Vector3(0.05, 0.22, -0.36);
  eng.prepareScene(scene);

  return {
    id: 'cg_corpse_zhou',
    scene,
    cutawayWalls,
    cameraDef: {
      fov: 47,
      yaw: 0.66,
      pitch: 0.36,
      dist: 2.22,
      target: new THREE.Vector3(-0.04, 0.48, -0.36),
      minDist: 0.82,
      maxDist: 3.40,
      minPitch: 0.05,
      maxPitch: 1.28,
    },
    hintText: '环视现场',
    update(t, shared) {
      polePivot.rotation.y = t * 1.65;
      const brownout = (Math.sin(t * 17.3) > 0.89 && Math.sin(t * 6.4) > 0.1) ? 0.62 : 1.0;

      // Balanced storefront winter key -> serene bone-white tiled pools vs crisp solid-ink shadows
      shared.uLightPos.value[0].set(0.45, 1.56, -1.65);
      shared.uLightParams.value[0].set(3.30 * brownout, 6.6, -2.0, -2.0);
      shared.uLightAccent.value[0] = 0;

      // Sweeping quantized RED barber beam (eaten into 128x128 Blue Noise matrix!)
      const sweep = t * 0.92;
      const rx = Math.sin(sweep) * 1.15;
      const rz = -0.34 + Math.cos(sweep) * 0.72;
      shared.uLightPos.value[1].set(0.32, 1.24, -1.78);
      shared.uLightDir.value[1].set(rx - 0.32, 0.14 - 1.24, rz - (-1.78)).normalize();
      shared.uLightParams.value[1].set(3.45 * brownout, 6.0, Math.cos(0.56), Math.cos(0.18));
      shared.uLightAccent.value[1] = 1;

      // Opposing quantized BLUE barber beam (180° offset)
      const bx = Math.sin(sweep + Math.PI) * 1.15;
      const bz = -0.34 + Math.cos(sweep + Math.PI) * 0.72;
      shared.uLightPos.value[2].set(0.32, 1.14, -1.78);
      shared.uLightDir.value[2].set(bx - 0.32, 0.18 - 1.14, bz - (-1.78)).normalize();
      shared.uLightParams.value[2].set(3.35 * brownout, 6.0, Math.cos(0.56), Math.cos(0.18));
      shared.uLightAccent.value[2] = 2;

      // Gentle vanity bounce so empty #5 razor rack, bottles & hand-scrawled price plaque read razor-clean
      shared.uLightPos.value[3].set(-0.62, 1.58, 0.28);
      shared.uLightParams.value[3].set(1.42, 4.2, -2.0, -2.0);
      shared.uLightAccent.value[3] = 0;

      shared.uLightCount.value = 4;
      shared.uAmbLow.value = 0.125;
      shared.uAmbHigh.value = 0.255;
      shared.uRimDir.value.set(0.3, 0.9, -0.4).normalize();
      shared.uRimStrength.value = 0.08;
      shared.uFogStart.value = 4.2;
      shared.uFogEnd.value = 9.4;

      return {
        shadow: { pos: shadowPos, target: shadowTgt, fov: 88, near: 0.15, far: 7.2, bias: 0.0028, lightIdx: 0, static: true },
      };
    },
  };
}

// ==============================================================================
// SCENE 2: 磨刀铺 · 老李 (cg_corpse_li) — HIGH-CRAFT TIMBER COFFIN SHED (STRICT 2-COLOR)
// ==============================================================================
async function buildSceneLi(eng) {
  const { THREE, loadGLB, makeMat, stylizeGroup } = eng;
  const scene = new THREE.Scene();
  const cutawayWalls = [];

  const names = [
    'char_li', 'char_li_blood', 'prop_cleaver_wrapped_a', 'prop_cleaver_wrapped_b', 'prop_cleaver_wrapped_c',
    'prop_cleaver_bare', 'prop_cleaver_rail', 'prop_sharpen_slot_board', 'prop_coal_stove',
    'prop_spittoon', 'prop_sealed_window', 'prop_coal_tongs', 'prop_enamel_mug',
    'prop_briquette_a', 'prop_briquette_c', 'cc0_chinese_stool', 'cc0_wood_stool',
    'cc0_ceramic_pot', 'cc0_oil_tin', 'cc0_bench_vice', 'cc0_hacksaw',
    // High-craft 1990s northern-Chinese sharpener shed detail pack (9 GLBs) + reused coal rubble/wiring/bucket
    'sharp_door_sealed', 'sharp_cotton_curtain', 'sharp_stovepipe_rag', 'sharp_wood_bucket',
    'sharp_tool_rack', 'sharp_bellows', 'sharp_stone_stubs', 'sharp_news_bundle',
    'sharp_hanging_apron', 'coal_wall_wiring', 'coal_broken_briq', 'coal_chunk', 'coal_ash_bucket',
  ];
  const loaded = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadGLB(n)])));

  // Calibrated for strict 2-color (#0f1012 + #e2e5e0) tightened ramp (blackCut=0.19, whiteCut=0.57)
  // Low coal stove uplight targets ~38-44% ash white w/ dramatic expressionist shadow across 17 hanging cleavers!
  const W = 2.52, D = 2.74, H = 2.24, CZ = 0.16;
  const mPlankWall  = makeMat('mat_wood_dark', { albedo: 0.41, pattern: 2, patternScale: 5.8, id: 245 });
  const mPlankRel   = makeMat('mat_wood', { albedo: 0.31, id: 244 });
  const mPlankFloor = makeMat('mat_wood_dark', { albedo: 0.37, pattern: 2, patternScale: 4.8, id: 247 });
  const mCeilDeck   = makeMat('mat_wood_dark', { albedo: 0.20, pattern: 2, patternScale: 5.2, id: 249 });
  const mPost       = makeMat('mat_wood_dark', { albedo: 0.10, id: 91 });
  const mPaperSeal  = makeMat('mat_paper', { albedo: 0.94, id: 165 });

  // Grounded timber plank floor + dark feathered ash/coal-dust halo beneath dying coal stove
  addBox(THREE, scene, [W + 0.16, 0.08, D + 0.16], [0, -0.04, CZ], mPlankFloor, { castShadow: false });
  const mAshFloor = makeMat('mat_coal', {
    albedo: 0.09, spec: 0.02, id: 246, edgeBoost: 0.0, vertexColors: true, feather: true,
  });
  const stoveScorch = makeFeatheredPatch(THREE, 0.36, 0.32, 0.003, 7, 511, mAshFloor, 30, 0.45);
  stoveScorch.position.set(0.02, 0.003, 0.44);
  scene.add(stoveScorch);
  const benchSplash = makeFeatheredPatch(THREE, 0.32, 0.28, 0.003, 6, 519, mAshFloor, 26, 0.40);
  benchSplash.position.set(-0.78, 0.003, -0.22);
  scene.add(benchSplash);

  // 4 Corner structural vertical timber posts anchoring the coffin shed
  for (const sx of [-1, 1]) {
    for (const pz of [-0.79, 1.48]) {
      addBox(THREE, scene, [0.10, H, 0.10], [sx * (W / 2 - 0.045), H * 0.5, pz], mPost, { castShadow: false });
    }
  }

  // REAL CLOSED PLANK CEILING + 5 HEAVY EXPOSED TRANSVERSE RAFTERS + RIDGE BEAM + DIAGONAL KNEE BRACES
  const roof = new THREE.Group();
  addBox(THREE, roof, [W + 0.16, 0.07, D + 0.16], [0, H + 0.035, CZ], mCeilDeck);
  addBox(THREE, roof, [0.11, 0.14, D], [0, H - 0.07, CZ], mPost);
  for (const rz of [-0.66, -0.18, 0.30, 0.78, 1.26]) {
    addBox(THREE, roof, [W, 0.11, 0.085], [0, H - 0.055, rz], mPost);
  }
  for (const sx of [-1, 1]) {
    addBox(THREE, roof, [0.06, 0.42, 0.06], [sx * (W / 2 - 0.18), H - 0.22, -0.76], mPost, { rot: [0, 0, sx * 0.78], castShadow: false });
    addBox(THREE, roof, [0.06, 0.42, 0.06], [sx * (W / 2 - 0.06), H - 0.22, 0.30], mPost, { rot: [0.78, 0, 0], castShadow: false });
  }
  scene.add(roof);
  cutawayWalls.push({ mesh: roof, outward: new THREE.Vector3(0, 1, 0), center: new THREE.Vector3(0, H, CZ), thresh: 0.46 });

  // BACK WALL (z = -0.84) — cuts away on 180° orbit behind Old Li while the 17 CLEAVERS remain suspended as foreground guillotines!
  const wallB = new THREE.Group();
  addBox(THREE, wallB, [W, H, 0.08], [0, H * 0.5, -0.88], mPlankWall);
  addBox(THREE, wallB, [W, 0.09, 0.04], [0, 0.045, -0.82], mPost);
  addBox(THREE, wallB, [W, 0.08, 0.05], [0, 1.02, -0.82], mPost);
  addBox(THREE, wallB, [W, 0.09, 0.06], [0, H - 0.045, -0.81], mPost);
  // Subtle protruding vertical patch battens & pasted newspaper draft strips across old plank cracks
  for (const [bx, by, bh] of [[-0.86, 0.56, 0.78], [0.72, 0.62, 0.72], [-0.24, 1.88, 0.48], [0.54, 1.86, 0.50]]) {
    addBox(THREE, wallB, [0.11, bh, 0.012], [bx, by, -0.834], mPlankRel, { castShadow: false });
  }
  for (const [sx, sy, sh, rz] of [[-0.56, 0.62, 0.32, 0.05], [0.92, 0.52, 0.28, -0.06], [0.18, 0.48, 0.26, 0.04]]) {
    addBox(THREE, wallB, [0.055, sh, 0.006], [sx, sy, -0.836], mPaperSeal, { rot: [0, 0, rz], castShadow: false });
  }
  scene.add(wallB);
  cutawayWalls.push({ mesh: wallB, outward: new THREE.Vector3(0, 0, -1), center: new THREE.Vector3(0, 1.0, -0.84), thresh: 0.06 });

  // LEFT WALL (x = -W/2) — tool shelf + HANGING TOOL RACK + DETAILED NEWSPAPER-SEALED DOOR + TIED COTTON CURTAIN!
  const wallL = new THREE.Group();
  addBox(THREE, wallL, [0.08, H, D], [-W / 2 - 0.04, H * 0.5, CZ], mPlankWall);
  addBox(THREE, wallL, [0.04, 0.09, D], [-W / 2 + 0.02, 0.045, CZ], mPost);
  addBox(THREE, wallL, [0.06, 0.08, D], [-W / 2 + 0.03, H - 0.04, CZ], mPost);
  // Wall tool shelf over sharpening bench (top y = 1.295)
  addBox(THREE, wallL, [0.24, 0.03, 0.96], [-W / 2 + 0.12, 1.28, -0.10], makeMat('mat_wood', { albedo: 0.56, id: 86 }));
  addBox(THREE, wallL, [0.18, 0.06, 0.032], [-W / 2 + 0.09, 1.22, -0.46], mPost, { castShadow: false });
  addBox(THREE, wallL, [0.18, 0.06, 0.032], [-W / 2 + 0.09, 1.22,  0.26], mPost, { castShadow: false });
  // Hanging wall sharpening tool rack (3 files, blacksmith pincers, wooden mallet, emery roll; Blender +Y -> -PI/2 faces +X)
  const toolRack = stylizeGroup(loaded.sharp_tool_rack, {
    idOffset: 132,
    castShadow: false,
    overrides: {
      mat_wood_dark: { albedo: 0.14 }, mat_wood: { albedo: 0.54 },
      mat_metal: { albedo: 0.86 }, mat_metal_dark: { albedo: 0.10 }, mat_paper: { albedo: 0.90 },
    },
  });
  place(wallL, toolRack, [-W / 2 + 0.005, 0.98, -0.08], -Math.PI * 0.5, 1.0);
  // High-craft V-groove timber shed door sealed shut with crooked torn newspaper strips & stuffed bottom rags (faces +X!)
  const sealedDoor = stylizeGroup(loaded.sharp_door_sealed, {
    idOffset: 136,
    castShadow: false,
    overrides: {
      mat_wood: { albedo: 0.44 }, mat_wood_dark: { albedo: 0.11 },
      mat_metal_dark: { albedo: 0.08 }, mat_metal: { albedo: 0.86 }, mat_paper: { albedo: 0.96 },
    },
  });
  place(wallL, sealedDoor, [-W / 2 + 0.002, 0.0, 0.98], 0, 1.0);
  // Quilted padded northern winter cotton door curtain tied aside on door jamb (faces +X, covers z in [0.22..0.64])
  const curtain = stylizeGroup(loaded.sharp_cotton_curtain, {
    idOffset: 140,
    castShadow: false,
    overrides: { mat_fabric: { albedo: 0.22 }, mat_twine: { albedo: 0.10 }, mat_wood_dark: { albedo: 0.10 } },
  });
  place(wallL, curtain, [-W / 2 + 0.036, 0.0, 0.64], 0, 1.0);
  scene.add(wallL);
  cutawayWalls.push({ mesh: wallL, outward: new THREE.Vector3(-1, 0, 0), center: new THREE.Vector3(-W / 2, 1.0, CZ), thresh: 0.14 });

  // RIGHT WALL (x = +W/2) + SEALED 6-PANE WINDOW + STUFFED WALL FLUE HOLE + HANGING APRON + CERAMIC WIRING!
  const wallR = new THREE.Group();
  addBox(THREE, wallR, [0.08, H, D], [W / 2 + 0.04, H * 0.5, CZ], mPlankWall);
  addBox(THREE, wallR, [0.04, 0.09, D], [W / 2 - 0.02, 0.045, CZ], mPost);
  addBox(THREE, wallR, [0.06, 0.08, D], [W / 2 - 0.03, H - 0.04, CZ], mPost);
  const sw = stylizeGroup(loaded.prop_sealed_window, {
    idOffset: 111,
    overrides: {
      mat_paper:     { albedo: 0.94, id: 164 },
      mat_wood_dark: { albedo: 0.10, id: 95 },
      mat_glass:     { albedo: 0.04, id: 155 },
    },
  });
  place(wallR, sw, [W / 2 - 0.02, 0.74, 0.18], -Math.PI / 2, 1.02);
  // High round wall chimney flue collar where the stovepipe used to exit — stuffed tight with crumpled rag!
  addCyl(THREE, wallR, 0.072, 0.072, 0.045, 14, [W / 2 - 0.022, 1.72, 0.86], makeMat('mat_metal_dark', { albedo: 0.08, id: 113 }), { rot: [0, 0, Math.PI * 0.5], castShadow: false });
  addCyl(THREE, wallR, 0.056, 0.050, 0.055, 12, [W / 2 - 0.044, 1.72, 0.86], makeMat('mat_fabric', { albedo: 0.86, id: 186 }), { rot: [0.18, 0.12, Math.PI * 0.5], castShadow: false });
  // Stiff canvas knife-sharpener apron hanging on nail behind window (Blender +Y -> +PI/2 faces -X)
  const apron = stylizeGroup(loaded.sharp_hanging_apron, {
    idOffset: 144,
    castShadow: false,
    overrides: { mat_wood: { albedo: 0.36 }, mat_wood_dark: { albedo: 0.11 }, mat_twine: { albedo: 0.14 } },
  });
  place(wallR, apron, [W / 2 - 0.008, 1.48, -0.46], Math.PI * 0.5, 1.0);
  // Exposed ceramic knob-and-tube electrical wiring beside flue hole
  const wireR = stylizeGroup(loaded.coal_wall_wiring, {
    idOffset: 148,
    castShadow: false,
    overrides: { mat_dark_plastic: { albedo: 0.06 }, mat_ceramic: { albedo: 0.96, emissive: 0.08 }, mat_paper: { albedo: 0.92 }, mat_wood: { albedo: 0.42 } },
  });
  place(wallR, wireR, [W / 2 - 0.004, 1.18, 1.08], Math.PI * 0.5, 0.92);
  scene.add(wallR);
  cutawayWalls.push({ mesh: wallR, outward: new THREE.Vector3(1, 0, 0), center: new THREE.Vector3(W / 2, 1.0, CZ), thresh: 0.14 });

  // FRONT WALL (z = +1.53)
  const wallF = new THREE.Group();
  addBox(THREE, wallF, [W, H, 0.08], [0, H * 0.5, 1.57], mPlankWall);
  addBox(THREE, wallF, [W, 0.09, 0.04], [0, 0.045, 1.51], mPost);
  scene.add(wallF);
  cutawayWalls.push({ mesh: wallF, outward: new THREE.Vector3(0, 0, 1), center: new THREE.Vector3(0, 1.0, 1.53), thresh: 0.06 });

  // HERO: High-res Old Li deeply hunched on Chinese wooden stool (23k tris, sculpted cotton folds + fold AO!)
  place(scene, stylizeGroup(loaded.char_li, {
    idOffset: 0,
    overrides: {
      mat_skin:  { albedo: 0.78 },
      mat_coat:  { albedo: 0.05 },
      mat_shirt: { albedo: 0.74 },
      mat_pants: { albedo: 0.075 },
      mat_hair:  { albedo: 0.26 },
      mat_stain: { albedo: 0.015, spec: 0.18, accent: 0, id: 74, edgeBoost: 0.0 },
    },
  }), [0, 0, 0], 0);

  // SKIN-TIGHT VERTEX-FEATHERED HEMOPTYSIS BLOOD SHELL (11k tris, zero coarse quad-face cutoff, strict 2-color dark ink stipple!)
  place(scene, stylizeGroup(loaded.char_li_blood, {
    idOffset: 4,
    castShadow: false,
    overrides: {
      mat_stain: {
        albedo: 0.015, spec: 0.16, accent: 0, id: 74,
        edgeBoost: 0.0, feather: true, doubleSide: true,
      },
    },
  }), [0, 0, 0], 0);

  place(scene, stylizeGroup(loaded.cc0_chinese_stool, {
    idOffset: 19,
    overrides: { mat_wood: { albedo: 0.42 }, mat_wood_dark: { albedo: 0.12 } },
  }), [0, 0, -0.04], 0.05, [1.05, 0.96, 1.05]);

  // HERO LIGHT SOURCE: Cylindrical sheet-metal honeycomb coal stove between his cloth shoes!
  place(scene, stylizeGroup(loaded.prop_coal_stove, {
    idOffset: 29,
    castShadow: false,
    overrides: {
      mat_metal_dark: { albedo: 0.10, id: 112 },
      mat_metal:      { albedo: 0.78, id: 104 },
      mat_ash:        { albedo: 0.94, emissive: 0.44, id: 199 },
      mat_ember:      { albedo: 1.0,  emissive: 1.0,  id: 205, edgeBoost: 0.0 },
    },
  }), [0.0, 0.0, 0.43], 0.18, 1.02);

  // THE 17 HANGING PAPER-WRAPPED GUILLOTINE CLEAVERS w/ CROOKED HAND-SCRAWLED SURNAME TAGS (ZERO fillText!)
  // Mounted on `scene` (outside `wallB`) so they remain suspended as foreground guillotines on 180° orbit!
  place(scene, stylizeGroup(loaded.prop_cleaver_rail, { idOffset: 37 }), [0.0, 1.50, -0.78], 0, 1.06);
  const cVariants = [loaded.prop_cleaver_wrapped_a, loaded.prop_cleaver_wrapped_b, loaded.prop_cleaver_wrapped_c];
  const rng = makeRng(199302);
  for (let i = 0; i < 17; i++) {
    const nx = (-0.96 + i * (1.92 / 16.0)) * 1.06;
    const tagTex = makeSurnameTexture(THREE, SURNAMES_17[i], i);
    const cl = stylizeGroup(cVariants[i % 3].clone(true), {
      idOffset: 41 + (i % 7) * 3,
      doubleSide: true,
      overrides: {
        mat_paper: { albedo: 0.90, id: 160 + (i % 3) },
        mat_blade: { albedo: 0.96, spec: 0.85, emissive: 0.16, id: 118 },
        mat_wood:  { albedo: 0.28, id: 85 },
        mat_tag:   { albedo: 0.98, spec: 0.0, emissive: 0.20, map: tagTex, id: 169 },
      },
    });
    place(scene, cl, [nx, 1.535, -0.735], (rng() - 0.5) * 0.14, 1.08, [0.02, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.07]);
  }

  // ETHEREAL BLUE-NOISE STIPPLED COAL SMOKE WISPS (drifting gracefully rightward clear of Li's face & chest!)
  const dummy = new THREE.Object3D();
  const sphereGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const mSmoke = makeMat('mat_smoke', { albedo: 0.02, emissive: 0.44, id: 241, edgeBoost: 0.0, receiveShadow: false });
  const mSmokeThin = makeMat('mat_smoke', { albedo: 0.01, emissive: 0.31, id: 242, edgeBoost: 0.0, receiveShadow: false });
  const smokeCore = new THREE.InstancedMesh(sphereGeo, mSmoke, 46);
  const smokeHalo = new THREE.InstancedMesh(sphereGeo, mSmokeThin, 56);
  smokeCore.userData.castShadow = false;
  smokeHalo.userData.castShadow = false;
  for (let i = 0; i < 46; i++) {
    const t = i / 45.0;
    const y = 0.42 + t * 1.48;
    const helix = t * Math.PI * 3.0;
    const spread = 0.016 + Math.pow(t, 1.35) * 0.11;
    const dx = 0.06 + 0.42 * Math.pow(t, 0.72) + Math.sin(helix) * spread + (rng() - 0.5) * 0.04 * t;
    const dz = 0.43 - 0.18 * t + Math.cos(helix) * spread * 0.65 + (rng() - 0.5) * 0.04 * t;
    dummy.position.set(dx, y, dz);
    const r = (0.007 + rng() * 0.012) * (0.65 + 0.85 * Math.sin(t * Math.PI));
    dummy.scale.set(r * (0.8 + rng() * 0.5), r * (1.2 + rng() * 0.7), r * (0.8 + rng() * 0.5));
    dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
    dummy.updateMatrix();
    smokeCore.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 56; i++) {
    const t = Math.pow(rng(), 0.82);
    const y = 0.46 + t * 1.56;
    const helix = t * Math.PI * 3.0 + (rng() - 0.5) * 1.5;
    const spread = 0.025 + Math.pow(t, 1.15) * 0.18;
    dummy.position.set(
      0.06 + 0.42 * Math.pow(t, 0.72) + Math.sin(helix) * spread + (rng() - 0.5) * 0.09 * t,
      y,
      0.43 - 0.18 * t + Math.cos(helix) * spread * 0.8 + (rng() - 0.5) * 0.08 * t
    );
    const r = 0.008 + rng() * 0.019 * (0.35 + t);
    dummy.scale.set(r, r * 1.2, r);
    dummy.updateMatrix();
    smokeHalo.setMatrixAt(i, dummy.matrix);
  }
  smokeCore.instanceMatrix.needsUpdate = true;
  smokeHalo.instanceMatrix.needsUpdate = true;
  scene.add(smokeCore);
  scene.add(smokeHalo);

  // REFINED SOLID-INK FROZEN HEMOPTYSIS MIST DROPLETS (`edgeBoost: 0.0` -> crisp pinpoint ink spray, zero halos!)
  const dropGeo = new THREE.IcosahedronGeometry(1.0, 0);
  const mouth = new THREE.Vector3(-0.08, 0.84, 0.39);
  const mMist = makeMat('mat_wound', { albedo: 0.01, spec: 0.0, accent: 0, id: 75, edgeBoost: 0.0 });
  const mistCount = 175;
  const mistIM = new THREE.InstancedMesh(dropGeo, mMist, mistCount);
  mistIM.userData.castShadow = false;
  for (let i = 0; i < mistCount; i++) {
    const u = 0.08 + Math.pow(rng(), 0.78) * 0.92;
    const cone = 0.022 + u * 0.26;
    const a = rng() * Math.PI * 2;
    const dx = -0.25 * u + Math.cos(a) * cone * 0.48;
    const dy = -0.22 * u - 0.26 * u * u + Math.sin(a) * cone * 0.34;
    const dz = 0.40 * u + (rng() - 0.5) * 0.06 * u;
    dummy.position.set(mouth.x + dx, Math.max(0.36, mouth.y + dy), mouth.z + dz);
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    dummy.lookAt(dummy.position.clone().add(dir));
    const s = 0.0024 + Math.pow(rng(), 2.2) * 0.0068;
    dummy.scale.set(s, s, s * (1.2 + rng() * 2.3));
    dummy.updateMatrix();
    mistIM.setMatrixAt(i, dummy.matrix);
  }
  mistIM.instanceMatrix.needsUpdate = true;
  scene.add(mistIM);

  // LEFT SHARPENING STATION: bench + IRON-HOOPED WOODEN WATER BUCKET (w/ ice & tin ladle) + EMPTY WIPED-CLEAN SLOT!
  place(scene, stylizeGroup(loaded.cc0_wood_stool, {
    idOffset: 61,
    overrides: { mat_wood: { albedo: 0.52 }, mat_wood_dark: { albedo: 0.16 } },
  }), [-0.82, 0, 0.16], Math.PI / 2, [1.35, 1.18, 1.25]);
  place(scene, stylizeGroup(loaded.sharp_wood_bucket, {
    idOffset: 67,
    overrides: {
      mat_wood: { albedo: 0.54 }, mat_wood_dark: { albedo: 0.14 },
      mat_metal_dark: { albedo: 0.09 }, mat_metal: { albedo: 0.86 }, mat_mirror: { albedo: 0.86, spec: 0.8 },
    },
  }), [-0.78, 0, -0.34], -0.45, 1.04);
  place(scene, stylizeGroup(loaded.prop_sharpen_slot_board, { idOffset: 73, overrides: { mat_wood: { albedo: 0.72 } } }), [-0.82, 0.372, 0.14], Math.PI / 2 - 0.06, 1.02);
  place(scene, stylizeGroup(loaded.prop_cleaver_bare, { idOffset: 79 }), [-0.79, 0.405, 0.44], 0.55, 1.0);
  place(scene, stylizeGroup(loaded.cc0_oil_tin, { idOffset: 83 }), [-1.02, 0.0, 0.52], -0.45, 1.05);
  place(scene, stylizeGroup(loaded.cc0_bench_vice, { idOffset: 89 }), [-0.86, 0.372, -0.14], 0.2, 0.85);
  place(scene, stylizeGroup(loaded.cc0_hacksaw, { idOffset: 93 }), [-1.14, 0.0, 0.18], 0, 1.0, [0, 0.15, 0.24]);
  // Wall tool shelf items: enamel mug + worn whetstone stubs & damp wiping rag
  place(scene, stylizeGroup(loaded.prop_enamel_mug, { idOffset: 97, overrides: { mat_ceramic: { albedo: 0.94 } } }), [-1.12, 1.295, -0.28], 0.8, 1.05);
  place(scene, stylizeGroup(loaded.sharp_stone_stubs.clone(true), {
    idOffset: 152,
    overrides: { mat_stone: { albedo: 0.62 }, mat_fabric: { albedo: 0.82 }, mat_wood_dark: { albedo: 0.14 } },
  }), [-1.11, 1.295, 0.12], 0.42, 0.95);
  // Second worn stone stub + rag cluster on floor right by sharpening bench
  place(scene, stylizeGroup(loaded.sharp_stone_stubs.clone(true), {
    idOffset: 155,
    overrides: { mat_stone: { albedo: 0.56 }, mat_fabric: { albedo: 0.78 }, mat_wood_dark: { albedo: 0.14 } },
  }), [-0.54, 0.0, -0.06], -1.15, 1.02);
  // Twine-tied stack of old newspapers + loose jagged torn draft strips right beside the sealed door!
  place(scene, stylizeGroup(loaded.sharp_news_bundle.clone(true), {
    idOffset: 158,
    overrides: { mat_paper: { albedo: 0.94 }, mat_twine: { albedo: 0.10 } },
  }), [-0.86, 0.0, 1.02], 0.28, 1.0);

  // RIGHT SIDE: SPITTOON + COAL TONGS + WOODEN BELLOWS + DISCONNECTED RAG-STUFFED STOVEPIPE + ASH BUCKET + BRIQUETTES!
  place(scene, stylizeGroup(loaded.prop_spittoon, {
    idOffset: 103,
    overrides: { mat_stain: { albedo: 0.015, accent: 0, id: 77, edgeBoost: 0.0 }, mat_ceramic: { albedo: 0.94 } },
  }), [0.42, 0, 0.36], 0.2, 1.04);
  place(scene, stylizeGroup(loaded.prop_coal_tongs, { idOffset: 109 }), [0.22, 0, 0.50], 0, 1.0, [0.24, -0.4, -0.18]);
  // Classic northern wooden box stove bellows (nozzle aims back-left toward dying honeycomb stove!)
  place(scene, stylizeGroup(loaded.sharp_bellows, {
    idOffset: 162,
    overrides: { mat_wood: { albedo: 0.54 }, mat_wood_dark: { albedo: 0.13 }, mat_metal_dark: { albedo: 0.09 } },
  }), [0.52, 0.0, 0.88], 0.52, 0.96);
  // Devastating CO clue: disconnected 90° iron stovepipe elbow stuffed with crumpled rag right beneath sealed window!
  place(scene, stylizeGroup(loaded.sharp_stovepipe_rag, {
    idOffset: 166,
    overrides: { mat_metal_dark: { albedo: 0.12 }, mat_metal: { albedo: 0.84 }, mat_fabric: { albedo: 0.92 } },
  }), [0.92, 0.0, 0.22], 0.42, 1.04);
  // Smaller torn newspaper scrap stack near sealed right window
  place(scene, stylizeGroup(loaded.sharp_news_bundle.clone(true), {
    idOffset: 170,
    overrides: { mat_paper: { albedo: 0.92 }, mat_twine: { albedo: 0.10 } },
  }), [0.96, 0.0, 1.12], -1.18, 0.78);
  // Earthen jar + battered ash bucket + stacked briquettes
  place(scene, stylizeGroup(loaded.cc0_ceramic_pot, { idOffset: 115, overrides: { mat_stone: { albedo: 0.42 } } }), [0.90, 0, -0.48], 0.3, 1.12);
  place(scene, stylizeGroup(loaded.coal_ash_bucket, {
    idOffset: 174,
    overrides: { mat_metal: { albedo: 0.70 }, mat_metal_dark: { albedo: 0.10 }, mat_ash: { albedo: 0.92 }, mat_coal: { albedo: 0.05 } },
  }), [0.92, 0.0, -0.16], 1.1, 0.94);
  place(scene, stylizeGroup(loaded.prop_briquette_a, { idOffset: 121 }), [0.56, 0, -0.04], 0.1, 1.0);
  place(scene, stylizeGroup(loaded.prop_briquette_a.clone(true), { idOffset: 122 }), [0.70, 0, -0.08], 0.8, 1.0);
  place(scene, stylizeGroup(loaded.prop_briquette_c, { idOffset: 123, overrides: { mat_ash: { albedo: 0.90 } } }), [0.62, 0.094, -0.06], 0.4, 1.0);
  place(scene, stylizeGroup(loaded.prop_briquette_c.clone(true), { idOffset: 124, overrides: { mat_ash: { albedo: 0.90 } } }), [0.43, 0, 0.04], 1.2, 1.0);

  // 4 SHATTERED HALF-BRIQUETTES + 48 INSTANCED COAL RUBBLE SHARDS around dying stove, briquettes & ash bucket
  for (const [bx, bz, bry, tip] of [
    [0.24, 0.24, 0.7, false], [0.48, -0.22, 2.2, true], [-0.26, 0.56, 1.4, false], [0.76, -0.32, 0.3, true],
  ]) {
    const br = stylizeGroup(loaded.coal_broken_briq.clone(true), {
      idOffset: 178,
      overrides: { mat_coal: { albedo: 0.05 }, mat_ash: { albedo: 0.88 } },
    });
    place(scene, br, [bx, tip ? 0.045 : 0.0, bz], 0, 0.94, [tip ? 1.12 : 0, bry, tip ? 0.32 : 0]);
  }
  const liChunkMats = [];
  for (const [cx, cz, rad, cnt] of [
    [0.02, 0.44, 0.34, 18], [0.60, -0.06, 0.32, 18], [0.84, -0.20, 0.26, 12],
  ]) {
    for (let i = 0; i < cnt; i++) {
      const a = rng() * Math.PI * 2;
      const r = 0.08 + Math.pow(rng(), 0.72) * rad;
      const sc = 0.42 + Math.pow(rng(), 1.5) * 0.98;
      dummy.position.set(cx + Math.cos(a) * r, 0.0, cz + Math.sin(a) * r);
      dummy.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI * 2, (rng() - 0.5) * 0.35);
      dummy.scale.set(sc, sc * (0.65 + rng() * 0.5), sc);
      dummy.updateMatrix();
      liChunkMats.push(dummy.matrix.clone());
    }
  }
  const mLiCoal = makeMat('mat_coal', { albedo: 0.045, spec: 0.16, id: 191, edgeBoost: 0.0 });
  const liChunkIM = buildInstancedFromGLB(THREE, loaded.coal_chunk, mLiCoal, liChunkMats, false);
  if (liChunkIM) scene.add(liChunkIM);

  const shadowPos = new THREE.Vector3(0.0, 0.44, 0.45);
  const shadowTgt = new THREE.Vector3(-0.02, 1.12, -0.78);
  eng.prepareScene(scene);

  return {
    id: 'cg_corpse_li',
    scene,
    cutawayWalls,
    idleFps: 12,
    cameraDef: {
      fov: 49,
      yaw: -0.38,
      pitch: 0.20,
      dist: 1.98,
      target: new THREE.Vector3(-0.02, 0.82, 0.02),
      minDist: 0.78,
      maxDist: 3.15,
      minPitch: 0.03,
      maxPitch: 1.18,
    },
    hintText: '环视现场',
    update(t, shared) {
      const pulse = 1.0 + Math.sin(t * 3.8) * 0.055 + Math.sin(t * 9.7) * 0.025;

      // EXTREME SINGLE LOW STOVE UPLIGHT -> towering solid-ink shadow onto 17 hanging cleavers + crisp ash-white relief!
      shared.uLightPos.value[0].set(0.0, 0.44, 0.45);
      shared.uLightParams.value[0].set(3.25 * pulse, 5.2, -2.0, -2.0);
      shared.uLightAccent.value[0] = 0;

      // Focused tight graze onto the 17 hanging paper-wrapped cleavers so hand-scrawled surname tags gleam!
      shared.uLightPos.value[1].set(0.0, 1.28, -0.04);
      shared.uLightDir.value[1].set(0.0, 0.18, -0.98).normalize();
      shared.uLightParams.value[1].set(1.40 * pulse, 3.5, Math.cos(1.10), Math.cos(0.42));
      shared.uLightAccent.value[1] = 0;

      // Localized bounce onto left sharpening bench, wiped-clean empty slot, tool rack & wood bucket
      shared.uLightPos.value[2].set(-0.66, 1.10, 0.16);
      shared.uLightParams.value[2].set(0.66, 2.5, -2.0, -2.0);
      shared.uLightAccent.value[2] = 0;

      // Gentle dim bounce near sealed door / bellows / rag-stuffed stovepipe so forensic props stay legible
      shared.uLightPos.value[3].set(0.18, 1.12, 0.92);
      shared.uLightParams.value[3].set(0.38, 2.3, -2.0, -2.0);
      shared.uLightAccent.value[3] = 0;

      shared.uLightCount.value = 4;
      shared.uAmbLow.value = 0.036;
      shared.uAmbHigh.value = 0.088;
      shared.uRimDir.value.set(0.0, 0.9, -0.4).normalize();
      shared.uRimStrength.value = 0.05;
      shared.uFogStart.value = 3.0;
      shared.uFogEnd.value = 7.0;

      return {
        shadow: { pos: shadowPos, target: shadowTgt, fov: 108, near: 0.10, far: 5.5, bias: 0.0032, lightIdx: 0, static: true },
      };
    },
  };
}

// ==============================================================================
// SCENE 3: 煤球店 · 老陈 (cg_corpse_chen) — FULL SLOPED BRICK COAL SHED + DITHERED BLOOD
// ==============================================================================
async function buildSceneChen(eng) {
  const { THREE, loadGLB, makeMat, stylizeGroup } = eng;
  const scene = new THREE.Scene();
  const cutawayWalls = [];

  const names = [
    'char_chen', 'char_chen_blood', 'prop_razor_open', 'prop_iron_scale',
    'prop_briquette_a', 'prop_briquette_b', 'prop_briquette_c',
    'prop_coal_tongs', 'prop_enamel_mug', 'prop_cash_ledger',
    'cc0_wood_table', 'cc0_lightbulb', 'cc0_light_socket',
    'cc0_spade', 'cc0_broom', 'cc0_trash_can', 'cc0_wood_stool',
    // High-craft 1990s northern-Chinese coal shop detail pack (16 Draco GLBs, 107 KB total!)
    'coal_crate_slatted', 'coal_burlap_sack', 'coal_burlap_drape',
    'coal_abacus', 'coal_thermos', 'coal_dustpan', 'coal_wire_basket',
    'coal_ash_bucket', 'coal_desk_clutter', 'coal_wall_calendar',
    'coal_broken_briq', 'coal_chunk', 'coal_door_heavy',
    'coal_vent_window', 'coal_wall_wiring', 'coal_scale_weight',
  ];
  const loaded = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadGLB(n)])));
  const rng = makeRng(199303);

  // Calibrated for tight Obra Dinn contrast ramp (blackCut=0.20, whiteCut=0.58) -> ~45% clean paper white + bold ink corners!
  const W = 3.6, D = 3.8, H = 2.52;
  const mBrick  = makeMat('mat_brick', { albedo: 0.65, pattern: 3, id: 245 });
  const mBrickRel = makeMat('mat_brick', { albedo: 0.56, id: 244 });
  const mPlaster = makeMat('mat_stone', { albedo: 0.74, id: 242 });
  const mFloor  = makeMat('mat_stone', { albedo: 0.50, pattern: 4, id: 247 });
  const mCeil   = makeMat('mat_wood_dark', { albedo: 0.28, pattern: 2, patternScale: 5.5, id: 249 });
  const mBeam   = makeMat('mat_wood_dark', { albedo: 0.12, id: 92 });
  const mPier   = makeMat('mat_brick', { albedo: 0.30, id: 94 });
  const mIron   = makeMat('mat_metal_dark', { albedo: 0.12, id: 112 });
  const mPallet = makeMat('mat_wood_dark', { albedo: 0.20, pattern: 2, patternScale: 8.0, id: 88 });

  // Clean wide-slab concrete coal-yard floor
  addBox(THREE, scene, [W + 0.2, 0.08, D + 0.2], [0, -0.04, 0.0], mFloor, { castShadow: false });

  // 4 Protruding brick corner pilasters grounding all interior corners!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(THREE, scene, [0.16, H + 0.12, 0.16], [sx * (W / 2 - 0.07), (H + 0.12) * 0.5, sz * (D / 2 - 0.07)], mPier, { castShadow: false });
    }
  }

  // REAL GENTLY SLOPED PLANK SHED ROOF DECK + 4 HEAVY ROUGH TIMBER JOISTS + RIDGE PURLIN + CORNER STRUTS!
  const roof = new THREE.Group();
  addBox(THREE, roof, [W + 0.24, 0.08, D + 0.24], [0, H + 0.02, 0.0], mCeil, { rot: [0.06, 0, 0] });
  addBox(THREE, roof, [0.13, 0.15, D], [0, H - 0.11, 0.0], mBeam, { rot: [0.06, 0, 0] });
  for (const rz of [-1.25, -0.35, 0.55, 1.40]) {
    const ry = H - 0.08 - rz * 0.06;
    addBox(THREE, roof, [W, 0.12, 0.11], [0, ry, rz], mBeam);
  }
  for (const sx of [-1, 1]) {
    addBox(THREE, roof, [0.08, 0.52, 0.08], [sx * (W / 2 - 0.26), H - 0.28, -1.25], mBeam, { rot: [0, 0, sx * 0.78], castShadow: false });
    addBox(THREE, roof, [0.08, 0.52, 0.08], [sx * (W / 2 - 0.26), H - 0.28,  0.55], mBeam, { rot: [0, 0, sx * 0.78], castShadow: false });
  }
  scene.add(roof);
  cutawayWalls.push({ mesh: roof, outward: new THREE.Vector3(0, 1, 0), center: new THREE.Vector3(0, H, 0), thresh: 0.48 });

  // BACK RED-BRICK WALL (z = -1.58) + 3D RELIEF BRICKS + VENT WINDOW + CERAMIC WIRING + HAND-WIPED SOOT + CROOKED CHALK!
  const wallB = new THREE.Group();
  addBox(THREE, wallB, [W, H + 0.16, 0.12], [0, (H + 0.16) * 0.5, -1.64], mBrick);
  addBox(THREE, wallB, [W, 0.15, 0.055], [0, 0.075, -1.558], mPier); // low concrete skirting plinth
  addBox(THREE, wallB, [W, 0.10, 0.085], [0, H + 0.01, -1.54], mBeam); // top timber wall plate
  // Mid vertical brick pier dividing storage zone & chalk ledger bay
  addBox(THREE, wallB, [0.15, H, 0.09], [-0.46, H * 0.5, -1.555], mPier, { castShadow: false });

  // 3D protruding weathered relief bricks & chipped plaster patches along back wall for real SSAO masonry bite!
  const reliefBack = [
    [-1.42, 1.56, 0.24, 0.085, 0.018], [-1.18, 1.48, 0.22, 0.082, 0.015], [-0.72, 1.66, 0.23, 0.084, 0.016],
    [-0.64, 1.24, 0.21, 0.082, 0.015], [-0.88, 1.32, 0.25, 0.084, 0.018], [-1.52, 1.18, 0.24, 0.085, 0.017],
    [-0.18, 1.72, 0.23, 0.082, 0.016], [ 0.06, 1.80, 0.24, 0.084, 0.015], [ 0.72, 1.76, 0.22, 0.084, 0.017],
    [ 1.24, 1.70, 0.25, 0.085, 0.016], [ 1.54, 1.12, 0.22, 0.084, 0.018], [ 1.30, 0.96, 0.24, 0.082, 0.014],
    [-0.12, 0.90, 0.23, 0.084, 0.015], [ 0.88, 0.88, 0.22, 0.082, 0.015], [ 1.48, 1.52, 0.23, 0.084, 0.016],
  ];
  for (const [bx, by, bw, bh, bd] of reliefBack) {
    addBox(THREE, wallB, [bw, bh, bd], [bx, by, -1.58 + bd * 0.45], mBrickRel, { castShadow: false });
  }
  // Peeling lower wall cement plaster patches
  addBox(THREE, wallB, [0.58, 0.26, 0.012], [0.55, 0.28, -1.574], mPlaster, { rot: [0, 0, -0.02], castShadow: false });
  addBox(THREE, wallB, [0.42, 0.22, 0.012], [-0.86, 0.30, -1.574], mPlaster, { rot: [0, 0, 0.03], castShadow: false });

  // High barred shed vent window on upper-left back brick wall (Blender +Y -> rotate PI to face +Z!)
  const ventWin = stylizeGroup(loaded.coal_vent_window, {
    idOffset: 108,
    castShadow: false,
    overrides: {
      mat_wood_dark: { albedo: 0.14 },
      mat_wood: { albedo: 0.44 },
      mat_metal_dark: { albedo: 0.08 },
      mat_glass: { albedo: 0.04 },
      mat_snow: { albedo: 0.98, emissive: 0.18, edgeBoost: 0.0 },
    },
  });
  place(wallB, ventWin, [-1.12, 1.94, -1.578], Math.PI, 1.0);

  // Exposed 1990s ceramic knob-and-tube electrical wiring + Bakelite pull-cord switch right beside brick pier!
  const wallWire = stylizeGroup(loaded.coal_wall_wiring, {
    idOffset: 112,
    castShadow: false,
    overrides: {
      mat_dark_plastic: { albedo: 0.06 },
      mat_ceramic: { albedo: 0.96, emissive: 0.10 },
      mat_paper: { albedo: 0.90 },
      mat_wood: { albedo: 0.36 },
    },
  });
  place(wallB, wallWire, [-0.28, 1.24, -1.578], Math.PI, 1.0);

  // Organic irregular hand-wiped dark coal-soot rub behind chalk (covers full '老周'..'死' with mortar visible inside!)
  const mSootRub = makeMat('mat_coal', {
    albedo: 0.045, spec: 0.01, pattern: 3, id: 245, edgeBoost: 0.0, vertexColors: true, feather: true, receiveShadow: false,
  });
  const sootA = makeFeatheredPatch(THREE, 0.88, 0.31, 0, 8, 812, mSootRub, 44, 0.72);
  sootA.rotation.x = Math.PI * 0.5;
  sootA.position.set(0.42, 1.21, -1.572);
  wallB.add(sootA);
  const sootB = makeFeatheredPatch(THREE, 0.64, 0.25, 0, 7, 819, mSootRub, 36, 0.62);
  sootB.rotation.x = Math.PI * 0.5;
  sootB.position.set(0.64, 1.16, -1.571);
  wallB.add(sootB);
  const sootC = makeFeatheredPatch(THREE, 0.44, 0.24, 0, 6, 827, mSootRub, 32, 0.68);
  sootC.rotation.x = Math.PI * 0.5;
  sootC.position.set(0.06, 1.27, -1.571);
  wallB.add(sootC);

  // Pure un-outlined crooked hand-scrawled white chalk ledger directly over the feathered coal-soot brick!
  const chalkTex = makeChalkWallTexture(THREE);
  const chalkMat = makeMat('mat_chalk', { map: chalkTex, cutout: true, emissive: 1.0, id: 253, edgeBoost: 0.0, receiveShadow: false });
  const chalkPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.48), chalkMat);
  chalkPlane.position.set(0.49, 1.19, -1.559);
  chalkPlane.userData.castShadow = false;
  wallB.add(chalkPlane);

  // Classic 1990s tear-off daily wall calendar hung on back brick wall above account desk!
  const wallCal = stylizeGroup(loaded.coal_wall_calendar, {
    idOffset: 116,
    castShadow: false,
    overrides: {
      mat_wood_dark: { albedo: 0.12 },
      mat_paper: { albedo: 0.92 },
      mat_metal_dark: { albedo: 0.08 },
    },
  });
  place(wallB, wallCal, [1.46, 1.26, -1.576], Math.PI, 1.08);

  scene.add(wallB);
  cutawayWalls.push({ mesh: wallB, outward: new THREE.Vector3(0, 0, -1), center: new THREE.Vector3(0, 1.0, -1.58), thresh: 0.16 });

  // LEFT RED-BRICK WALL (x = -W/2) — with heavy detailed Z-brace timber back alley door + relief bricks!
  const wallL = new THREE.Group();
  addBox(THREE, wallL, [0.12, H + 0.16, D], [-W / 2 - 0.06, (H + 0.16) * 0.5, 0], mBrick);
  addBox(THREE, wallL, [0.055, 0.15, D], [-W / 2 + 0.026, 0.075, 0], mPier);
  addBox(THREE, wallL, [0.085, 0.10, D], [-W / 2 + 0.04, H - 0.04, 0], mBeam);
  // Heavy Z-brace timber back door (`coal_door_heavy` faces +X directly in Three.js!)
  const heavyDoor = stylizeGroup(loaded.coal_door_heavy, {
    idOffset: 120,
    castShadow: false,
    overrides: {
      mat_wood: { albedo: 0.44 },
      mat_wood_dark: { albedo: 0.11 },
      mat_brick: { albedo: 0.46 },
      mat_metal_dark: { albedo: 0.07 },
      mat_metal: { albedo: 0.86, spec: 0.65 },
      mat_paper: { albedo: 0.90 },
    },
  });
  place(wallL, heavyDoor, [-W / 2 + 0.002, 0.0, 0.22], 0, 1.0);
  // 3D relief bricks flanking doorway
  for (const [bz, by, bw, bd] of [
    [-0.95, 1.48, 0.23, 0.017], [-0.72, 1.38, 0.21, 0.015], [-0.55, 0.92, 0.24, 0.016],
    [-1.18, 1.12, 0.22, 0.018], [-0.46, 1.72, 0.23, 0.015], [ 0.92, 1.36, 0.24, 0.016],
    [ 1.12, 0.84, 0.22, 0.017], [-0.90, 0.54, 0.24, 0.015],
  ]) {
    addBox(THREE, wallL, [bd, 0.084, bw], [-W / 2 + bd * 0.45, by, bz], mBrickRel, { castShadow: false });
  }
  scene.add(wallL);
  cutawayWalls.push({ mesh: wallL, outward: new THREE.Vector3(-1, 0, 0), center: new THREE.Vector3(-W / 2, 1.0, 0), thresh: 0.06 });

  // RIGHT BRICK WALL (x = +W/2) + high storage shelf w/ stacked boxes
  const wallR = new THREE.Group();
  addBox(THREE, wallR, [0.12, H + 0.16, D], [W / 2 + 0.06, (H + 0.16) * 0.5, 0], mBrick);
  addBox(THREE, wallR, [0.055, 0.15, D], [W / 2 - 0.026, 0.075, 0], mPier);
  addBox(THREE, wallR, [0.085, 0.10, D], [W / 2 - 0.04, H - 0.04, 0], mBeam);
  addBox(THREE, wallR, [0.26, 0.036, 1.36], [W / 2 - 0.13, 1.62, -0.55], mBeam);
  for (const sz of [-1.05, -0.55, -0.05]) {
    addBox(THREE, wallR, [0.22, 0.032, 0.04], [W / 2 - 0.11, 1.52, sz], mBeam, { rot: [0, 0, 0.65], castShadow: false });
  }
  // Relief bricks on right wall
  for (const [bz, by] of [[-0.95, 1.24], [-0.42, 1.08], [0.22, 1.44], [0.68, 1.18], [-0.15, 0.72]]) {
    addBox(THREE, wallR, [0.016, 0.084, 0.23], [W / 2 - 0.008, by, bz], mBrickRel, { castShadow: false });
  }
  scene.add(wallR);
  cutawayWalls.push({ mesh: wallR, outward: new THREE.Vector3(1, 0, 0), center: new THREE.Vector3(W / 2, 1.0, 0), thresh: 0.14 });

  // FRONT WALL (z = +D/2)
  const wallF = new THREE.Group();
  addBox(THREE, wallF, [W, H + 0.16, 0.12], [0, (H + 0.16) * 0.5, D / 2 + 0.06], mBrick);
  scene.add(wallF);
  cutawayWalls.push({ mesh: wallF, outward: new THREE.Vector3(0, 0, 1), center: new THREE.Vector3(0, 1.0, D / 2), thresh: 0.08 });

  // Always-visible overhead central hanging timber beam supporting the swinging bulb & hanging scale!
  addBox(THREE, scene, [W, 0.11, 0.11], [0, 2.38, 0.14], mBeam, { castShadow: false });

  // FEATHERED 1-BIT STIPPLE-RIMMED SNOW DRIFTS (remnant patches around body + wind-blown draft under back door!)
  const mSnow = makeMat('mat_snow', {
    albedo: 0.98, emissive: 0.16, id: 243, edgeBoost: 0.0, vertexColors: true, feather: true,
  });
  const snowMain = makeFeatheredPatch(THREE, 0.94, 0.68, 0.004, 7, 701, mSnow, 40, 0.54);
  snowMain.position.set(0.16, 0.004, 0.44);
  scene.add(snowMain);
  const snowSide = makeFeatheredPatch(THREE, 0.46, 0.34, 0.004, 5, 709, mSnow, 28, 0.48);
  snowSide.position.set(-0.46, 0.004, 0.72);
  scene.add(snowSide);
  // Diagonal winter snow drift swept inside beneath the bolted back door threshold!
  const snowDoor = makeFeatheredPatch(THREE, 0.56, 0.34, 0.0045, 7, 715, mSnow, 32, 0.46);
  snowDoor.position.set(-1.34, 0.0045, 0.28);
  snowDoor.rotation.y = -0.28;
  scene.add(snowDoor);

  // Subtle dark coal-soot bootprints trailing inward from the bolted back door toward the center
  const mBoot = makeMat('mat_coal', { albedo: 0.08, id: 247, edgeBoost: 0.0, vertexColors: true, feather: true });
  for (const [bx, bz, byaw] of [
    [-1.28, 0.30, 0.35], [-1.02, 0.42, 0.22], [-0.74, 0.34, 0.38], [-0.48, 0.48, 0.18], [-0.26, 0.62, -0.10],
  ]) {
    const sole = makeFeatheredPatch(THREE, 0.095, 0.044, 0.006, 4, Math.floor((bx + 4) * 97), mBoot, 14, 0.55);
    sole.position.set(bx, 0.006, bz);
    sole.rotation.y = byaw;
    scene.add(sole);
  }

  // FEATHERED 1-BIT INTERLOCKED CRIMSON BLOOD POOLS biting organically into concrete & snow!
  const mCrimsonPool = makeMat('mat_wound', {
    albedo: 0.36, spec: 0.35, shininess: 26, accent: 3, id: 70, edgeBoost: 0.0, vertexColors: true, feather: true,
  });
  const bp1 = makeFeatheredPatch(THREE, 0.29, 0.25, 0.0085, 7, 721, mCrimsonPool, 36, 0.40);
  bp1.position.set(0.02, 0.0085, 0.10);
  scene.add(bp1);
  const bp2 = makeFeatheredPatch(THREE, 0.14, 0.11, 0.009, 5, 727, mCrimsonPool, 24, 0.32);
  bp2.position.set(0.24, 0.009, 0.32);
  scene.add(bp2);
  const bp3 = makeFeatheredPatch(THREE, 0.10, 0.085, 0.009, 5, 733, mCrimsonPool, 20, 0.28);
  bp3.position.set(-0.18, 0.009, 0.38);
  scene.add(bp3);

  // HERO: High-res Old Chen (24,500 tris, sculpted cotton jacket & knee-crease trouser folds + fold AO vertex colors!)
  place(scene, stylizeGroup(loaded.char_chen, {
    idOffset: 0,
    overrides: {
      mat_skin:  { albedo: 0.94 },
      mat_coat:  { albedo: 0.05 },
      mat_shirt: { albedo: 0.44 },
      mat_pants: { albedo: 0.78, id: 58 }, // bright creased coarse cotton trousers -> crisp contrast for razor + feathered blood wipe!
      mat_hair:  { albedo: 0.04 },
      mat_shoes: { albedo: 0.04 },
      mat_wound: { albedo: 0.34, spec: 0.42, accent: 3, id: 70, edgeBoost: 0.0 },
      mat_stain: { albedo: 0.34, spec: 0.22, accent: 3, id: 72, edgeBoost: 0.0, streak: true },
    },
  }), [0, 0, 0], 0);

  // SKIN-TIGHT ORGANIC VERTEX-FEATHERED BLOOD SHELL (5,058 tris: gravity throat rivulets + dry-brush right-thigh razor wipe!)
  // Zero coarse quad-face "red bib" cutoff — every single edge dissolves straight into 128x128 1-bit Blue Noise dots!
  place(scene, stylizeGroup(loaded.char_chen_blood, {
    idOffset: 4,
    castShadow: false,
    overrides: {
      mat_stain: {
        albedo: 0.38, spec: 0.26, shininess: 24, accent: 3, id: 72,
        edgeBoost: 0.0, feather: true, streak: true, doubleSide: true,
      },
    },
  }), [0, 0, 0], 0);

  // ROUGH SLATTED 1990s NORTHERN-CHINESE WOODEN SHIPPING CRATES (real plank gaps, Z-braces, iron corner straps!)
  const makeCrate = (idOff) => stylizeGroup(loaded.coal_crate_slatted.clone(true), {
    idOffset: idOff,
    overrides: {
      mat_wood: { albedo: 0.56 },
      mat_wood_dark: { albedo: 0.13 },
      mat_metal_dark: { albedo: 0.07 },
    },
  });
  place(scene, makeCrate(21), [0.0, 0.0, -0.50], 0.03, [1.06, 1.06, 1.08]);
  place(scene, makeCrate(24), [-0.02, 0.422, -0.52], -0.04, [1.02, 1.02, 1.04]);
  place(scene, makeCrate(28), [0.68, 0.0, -0.54], 1.46, [0.96, 1.04, 1.02]);

  // Folded coarse weathered burlap hemp cloth draped naturally over the upper-right shoulder corner of Old Chen's top crate!
  const drape = stylizeGroup(loaded.coal_burlap_drape, {
    idOffset: 31,
    overrides: { mat_fabric: { albedo: 0.34 } },
  });
  place(scene, drape, [0.22, 0.838, -0.282], Math.PI - 0.14, 0.96);

  // HERO TWIST CLUE: OPEN #5 BLACK-HORN STRAIGHT RAZOR gripped cleanly beneath Old Chen's raised right hand ([-0.207, 0.267, 0.204])!
  const razor = stylizeGroup(loaded.prop_razor_open, {
    idOffset: 35,
    overrides: {
      mat_blade: { albedo: 1.0, spec: 0.95, emissive: 0.36, id: 119 },
      mat_horn:  { albedo: 0.035, spec: 0.48, id: 125 },
      mat_wound: { albedo: 0.40, accent: 3, id: 71, edgeBoost: 0.0 },
    },
  });
  place(scene, razor, [-0.220, 0.256, 0.258], 0, 1.44, [0.14, 0.72, -0.26]);

  // Delicate feathered dry-brush elliptical razor-wipe streak connecting cuff to the wiped #5 blade edge!
  const mThighWipe = makeMat('mat_stain', {
    albedo: 0.44, spec: 0.18, accent: 3, id: 73, edgeBoost: 0.0, vertexColors: true, feather: true, streak: true, doubleSide: true,
  });
  const thighWipe = makeFeatheredPatch(THREE, 0.038, 0.105, 0, 6, 749, mThighWipe, 28, 0.28);
  thighWipe.position.set(-0.206, 0.246, 0.214);
  thighWipe.rotation.set(0.28, -0.18, 0.48);
  scene.add(thighWipe);

  // 3-CHAIN HANGING IRON SCALE PAN — loaded with 3刚称好的 honeycomb briquettes + cast-iron scale weight (铁秤砣)!
  const scalePivot = new THREE.Group();
  scalePivot.position.set(-0.66, 2.34, -0.26);
  addBox(THREE, scalePivot, [0.006, 1.38, 0.006], [0, -0.69, 0], mIron, { castShadow: false });
  const scaleObj = stylizeGroup(loaded.prop_iron_scale, {
    idOffset: 41,
    overrides: { mat_metal: { albedo: 0.86, spec: 0.65, id: 106 } },
  });
  scaleObj.position.set(0, -1.96, 0);
  scaleObj.scale.setScalar(1.08);
  scalePivot.add(scaleObj);
  scalePivot.updateMatrixWorld(true);
  const panBox = new THREE.Box3().setFromObject(scaleObj);
  const panBottomLocalY = panBox.min.y - scalePivot.position.y + 0.016;
  const mPanCoal = makeMat('mat_coal', { albedo: 0.05, spec: 0.18, shininess: 22, id: 191 });
  for (const [px, py, pz, pry] of [
    [-0.048, panBottomLocalY, -0.020, 0.3],
    [ 0.052, panBottomLocalY,  0.012, 1.4],
    [ 0.002, panBottomLocalY + 0.088, -0.004, 2.2],
  ]) {
    const cb = loaded.prop_briquette_a.clone(true);
    cb.traverse((c) => { if (c.isMesh) { c.material = mPanCoal; c.userData.castShadow = true; } });
    cb.position.set(px, py, pz);
    cb.rotation.y = pry;
    cb.scale.setScalar(0.82);
    scalePivot.add(cb);
  }
  const sWeight = stylizeGroup(loaded.coal_scale_weight, {
    idOffset: 44,
    overrides: { mat_metal_dark: { albedo: 0.08, spec: 0.32 } },
  });
  sWeight.position.set(0.11, -1.38, 0.02);
  sWeight.scale.setScalar(1.05);
  scalePivot.add(sWeight);
  addBox(THREE, scalePivot, [0.004, 0.14, 0.004], [0.11, -1.26, 0.02], mIron, { castShadow: false });
  scalePivot.userData.dynamic = true;
  scene.add(scalePivot);

  // MOISTURE-BARRIER TIMBER PALLET PLANKS & RED BRICK RISERS under coal stacks (authentic lived-in storage!)
  const palH = 0.056;
  // Left-back stack pallet
  for (const rx of [-1.52, -1.06, -0.62]) {
    addBox(THREE, scene, [0.11, 0.034, 0.44], [rx, 0.017, -1.22], mPier, { castShadow: false });
  }
  for (const pz of [-1.36, -1.22, -1.08]) {
    addBox(THREE, scene, [1.06, 0.022, 0.115], [-1.07, 0.045, pz], mPallet, { rot: [0, (rng() - 0.5) * 0.02, 0] });
  }
  // Right-front stack pallet
  for (const rz of [-0.04, 0.34, 0.68]) {
    addBox(THREE, scene, [0.58, 0.034, 0.11], [1.28, 0.017, rz], mPier, { castShadow: false });
  }
  for (const px of [1.10, 1.28, 1.46]) {
    addBox(THREE, scene, [0.14, 0.022, 0.86], [px, 0.045, 0.32], mPallet, { rot: [0, (rng() - 0.5) * 0.02, 0] });
  }

  // NATURAL LIVED-IN STACKS OF TRUE 12-HOLE HONEYCOMB COAL BRIQUETTES
  // Exposed top & loose/tipped briquettes keep full 624-tri 12-hole honeycomb GLBs;
  // covered lower stack briquettes (top holes occluded by briquette above) use exact-dimension 16-sided cylinders!
  const dummy = new THREE.Object3D();
  const stackRecords = [];
  const occupied = new Set();
  const allBriqMats = [];
  const matsA = [], matsB = [], matsC = [];
  const matsACov = [], matsBCov = [];
  const pushBriq = (x, y, z, rx = 0, ry = 0, rz = 0, forceC = false, cellKey = null, aboveKey = null, hero = false) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();
    const r = rng();
    const kind = forceC ? 'C' : (r < 0.24 ? 'B' : 'A');
    allBriqMats.push(mat);
    if (cellKey) {
      occupied.add(cellKey);
      stackRecords.push({ mat, kind, aboveKey, hero });
    } else if (kind === 'C') matsC.push(mat);
    else if (kind === 'B') matsB.push(mat);
    else matsA.push(mat);
  };

  const sp = 0.132, bh = 0.094;
  // Back-left stack seated ON timber pallet (y starts at palH!)
  for (let row = 0; row < 10; row++) {
    for (let iz = 0; iz < 3; iz++) {
      for (let ix = 0; ix < 7; ix++) {
        // Stepped "taken-from" silhouette on inner-right side
        if (row > 5 + (6 - ix) * 0.7 && rng() < 0.65) continue;
        if (row > 7 && iz === 2 && ix > 3) continue;
        if (row > 8 && (ix === 0 || ix >= 4) && rng() < 0.70) continue;
        const bx = -1.48 + ix * sp + (row % 2) * 0.018 + (rng() - 0.5) * 0.014;
        const bz = -1.36 + iz * sp + (rng() - 0.5) * 0.014;
        const leanX = (rng() - 0.5) * 0.045;
        const leanZ = (rng() - 0.5) * 0.045;
        pushBriq(bx, palH + row * bh, bz, leanX, rng() * Math.PI * 2, leanZ, false, `L:${row}:${iz}:${ix}`, `L:${row + 1}:${iz}:${ix}`, false);
      }
    }
  }
  // Front-right stack seated ON timber pallet
  for (let row = 0; row < 8; row++) {
    for (let iz = 0; iz < 6; iz++) {
      for (let ix = 0; ix < 4; ix++) {
        if (row > 3 + ix * 1.15 && rng() < 0.68) continue;
        if (row > 5 && iz === 5) continue;
        const bx = 1.07 + ix * sp + (rng() - 0.5) * 0.014;
        const bz = -0.02 + iz * sp + (rng() - 0.5) * 0.014;
        const isHeroTop = iz >= 2 && ix <= 1 && row <= 5;
        pushBriq(bx, palH + row * bh, bz, (rng() - 0.5) * 0.04, rng() * Math.PI * 2, (rng() - 0.5) * 0.04, false, `R:${row}:${iz}:${ix}`, `R:${row + 1}:${iz}:${ix}`, isHeroTop);
      }
    }
  }
  const matsATop = [], matsBTop = [];
  for (const rec of stackRecords) {
    const covered = occupied.has(rec.aboveKey);
    if (covered) {
      (rec.kind === 'B' ? matsBCov : matsACov).push(rec.mat);
    } else if (rec.hero) {
      (rec.kind === 'B' ? matsB : matsA).push(rec.mat);
    } else {
      (rec.kind === 'B' ? matsBTop : matsATop).push(rec.mat);
    }
  }
  // Scattered loose & tipped briquettes (keeping -X twist corridor strictly clear!)
  for (let i = 0; i < 14; i++) {
    const side = i < 8 ? -1 : 1;
    const tx = side * (0.64 + rng() * 0.68);
    const tz = -0.68 + rng() * 1.15;
    if (side < 0 && tz > -0.22 && tx > -0.94) continue;
    const tipped = rng() < 0.56;
    pushBriq(tx, tipped ? 0.062 : 0.0, tz, tipped ? Math.PI * 0.5 : 0, rng() * Math.PI * 2, tipped ? rng() * 0.4 : 0, rng() < 0.36);
  }
  pushBriq(-0.82, 0.062, 0.66, Math.PI * 0.5, 0.45, 0, true);
  pushBriq( 0.74, 0.0,   0.64, 0, 0.8, 0, true);
  pushBriq( 0.88, 0.062, 0.74, Math.PI * 0.5, -0.52, 0, true);

  const bBox = new THREE.Box3().setFromObject(loaded.prop_briquette_a);
  const bSize = new THREE.Vector3();
  const bCenter = new THREE.Vector3();
  bBox.getSize(bSize);
  bBox.getCenter(bCenter);
  const bRad = Math.max(0.04, (bSize.x + bSize.z) * 0.25);
  const bHgt = Math.max(0.06, bSize.y);

  const covGeo = new THREE.CylinderGeometry(bRad, bRad, bHgt, 16, 1, false);
  covGeo.translate(bCenter.x, bCenter.y, bCenter.z);
  const shProxyGeo = new THREE.CylinderGeometry(bRad, bRad, bHgt, 10, 1, false);
  shProxyGeo.translate(bCenter.x, bCenter.y, bCenter.z);

  // Crisp 128x128 12-hole honeycomb top-cap texture matching Obra Dinn inverted-white hole rings (64 tris vs 624 tris!)
  const capCv = document.createElement('canvas');
  capCv.width = 128; capCv.height = 128;
  const capCtx = capCv.getContext('2d');
  capCtx.fillStyle = '#000000';
  capCtx.fillRect(0, 0, 128, 128);
  capCtx.strokeStyle = '#ffffff';
  capCtx.lineWidth = 2.6;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.35;
    capCtx.beginPath();
    capCtx.arc(64 + Math.cos(a) * 19, 64 + Math.sin(a) * 19, 5.8, 0, Math.PI * 2);
    capCtx.stroke();
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    capCtx.beginPath();
    capCtx.arc(64 + Math.cos(a) * 41, 64 + Math.sin(a) * 41, 6.2, 0, Math.PI * 2);
    capCtx.stroke();
  }
  const capTex = new THREE.CanvasTexture(capCv);
  capTex.minFilter = THREE.NearestFilter;
  capTex.magFilter = THREE.NearestFilter;
  capTex.generateMipmaps = false;

  const makeCovInst = (mat, arr) => {
    if (!arr.length) return null;
    const im = new THREE.InstancedMesh(covGeo, mat, arr.length);
    for (let i = 0; i < arr.length; i++) im.setMatrixAt(i, arr[i]);
    im.instanceMatrix.needsUpdate = true;
    im.userData.hideInShadow = true;
    return im;
  };

  const mCoalA = makeMat('mat_coal', { albedo: 0.05, spec: 0.16, shininess: 22, id: 190 });
  const mCoalB = makeMat('mat_coal', { albedo: 0.075, spec: 0.14, shininess: 18, id: 192 });
  const mCoalATop = makeMat('mat_coal', { albedo: 0.92, emissive: 0.85, spec: 0.0, id: 190, map: capTex });
  const mCoalBTop = makeMat('mat_coal', { albedo: 0.92, emissive: 0.85, spec: 0.0, id: 192, map: capTex });
  const mAshC  = makeMat('mat_ash',  { albedo: 0.88, id: 198 });
  const imA = buildInstancedFromGLB(THREE, loaded.prop_briquette_a, mCoalA, matsA, true);
  const imB = buildInstancedFromGLB(THREE, loaded.prop_briquette_b, mCoalB, matsB, true);
  const imC = buildInstancedFromGLB(THREE, loaded.prop_briquette_c, mAshC,  matsC, true);
  for (const im of [imA, imB, imC]) {
    if (!im) continue;
    im.traverse((o) => { if (o.isMesh) o.userData.hideInShadow = true; });
    scene.add(im);
  }
  const imATop = makeCovInst([mCoalA, mCoalATop, mCoalA], matsATop);
  const imBTop = makeCovInst([mCoalB, mCoalBTop, mCoalB], matsBTop);
  if (imATop) scene.add(imATop);
  if (imBTop) scene.add(imBTop);
  const imACov = makeCovInst(mCoalA, matsACov);
  const imBCov = makeCovInst(mCoalB, matsBCov);
  if (imACov) scene.add(imACov);
  if (imBCov) scene.add(imBCov);

  if (allBriqMats.length) {
    const shProxy = new THREE.InstancedMesh(shProxyGeo, mCoalA, allBriqMats.length);
    for (let i = 0; i < allBriqMats.length; i++) shProxy.setMatrixAt(i, allBriqMats[i]);
    shProxy.instanceMatrix.needsUpdate = true;
    shProxy.userData.shadowProxy = true;
    scene.add(shProxy);
  }

  // 7 SHATTERED EXPOSED-FLUE HALF-BRIQUETTES breaking up clean geometry around stacks & floor!
  for (const [bx, bz, bry, tip] of [
    [-0.94, -0.88, 0.6, false], [-0.58, -0.92, 2.1, true], [-0.98, 0.56, 1.3, false],
    [ 0.86,  0.44, 0.4, false], [ 0.94, -0.18, 2.7, true], [-1.30, -0.26, 1.9, false],
    [ 0.56,  0.76, 0.9, true],
  ]) {
    const br = stylizeGroup(loaded.coal_broken_briq.clone(true), {
      idOffset: 132,
      overrides: { mat_coal: { albedo: 0.055 }, mat_ash: { albedo: 0.84 } },
    });
    place(scene, br, [bx, tip ? 0.048 : 0.0, bz], 0, 1.0, [tip ? 1.15 : 0, bry, tip ? 0.35 : 0]);
  }

  // 78 INSTANCED IRREGULAR SHARP COAL RUBBLE SHARDS spilling around pallets, sacks, shovel & doorway!
  const chunkMats = [];
  const scatterClusters = [
    [-1.08, -0.86, 0.48, 24],
    [ 0.96,  0.34, 0.40, 20],
    [-0.84,  0.74, 0.36, 14],
    [-1.38,  0.22, 0.32, 10],
    [ 0.58,  0.66, 0.30, 10],
  ];
  for (const [cx, cz, rad, cnt] of scatterClusters) {
    for (let i = 0; i < cnt; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.pow(rng(), 0.7) * rad;
      const sc = 0.45 + Math.pow(rng(), 1.4) * 1.15;
      dummy.position.set(cx + Math.cos(a) * r, 0.0, cz + Math.sin(a) * r);
      dummy.rotation.set((rng() - 0.5) * 0.4, rng() * Math.PI * 2, (rng() - 0.5) * 0.4);
      dummy.scale.set(sc, sc * (0.65 + rng() * 0.55), sc);
      dummy.updateMatrix();
      chunkMats.push(dummy.matrix.clone());
    }
  }
  const chunkIM = buildInstancedFromGLB(THREE, loaded.coal_chunk, mCoalA, chunkMats, false);
  if (chunkIM) scene.add(chunkIM);

  // 3 SLUMPED OPEN-MOUTH BURLAP COAL SACKS stuffed with jagged raw black coal chunks!
  const makeSack = (idOff) => stylizeGroup(loaded.coal_burlap_sack.clone(true), {
    idOffset: idOff,
    overrides: {
      mat_fabric: { albedo: 0.50 },
      mat_twine: { albedo: 0.14 },
      mat_coal: { albedo: 0.045, spec: 0.22 },
    },
  });
  place(scene, makeSack(138), [-1.42, 0, -0.62], 0.45, [1.06, 1.02, 1.04]);
  place(scene, makeSack(141), [-1.18, 0, -0.78], 2.15, [0.92, 0.88, 0.95]);
  place(scene, makeSack(144), [ 1.46, 0, -0.22], -0.85, [1.02, 0.96, 1.02]);

  // RIVETED SHEET-IRON COAL DUSTPAN (铁皮煤簸箕), WIRE CARRIER BASKET (铁丝提篮) & BATTERED ASH BUCKET!
  place(scene, stylizeGroup(loaded.coal_dustpan, {
    idOffset: 148,
    overrides: { mat_metal_dark: { albedo: 0.12 }, mat_metal: { albedo: 0.72 }, mat_wood: { albedo: 0.46 }, mat_coal: { albedo: 0.045 } },
  }), [-0.66, 0, 0.92], 0.58, 1.06);

  place(scene, stylizeGroup(loaded.coal_wire_basket, {
    idOffset: 152,
    overrides: { mat_metal_dark: { albedo: 0.09 }, mat_wood: { albedo: 0.48 }, mat_coal: { albedo: 0.045 } },
  }), [0.76, 0, 0.08], -0.42, 1.04);

  place(scene, stylizeGroup(loaded.coal_ash_bucket, {
    idOffset: 156,
    overrides: { mat_metal: { albedo: 0.64 }, mat_metal_dark: { albedo: 0.10 }, mat_ash: { albedo: 0.88 }, mat_coal: { albedo: 0.05 } },
  }), [1.26, 0, -0.78], 0.85, 1.04);

  // Old worn wooden stool tucked beside desk
  place(scene, stylizeGroup(loaded.cc0_wood_stool, {
    idOffset: 160,
    overrides: { mat_wood: { albedo: 0.36 }, mat_wood_dark: { albedo: 0.14 } },
  }), [0.88, 0, -0.96], 0.38, 0.92);

  // RICHLY DRESSED 1990s ACCOUNT DESK (`cc0_wood_table`, surface y = 0.765)!
  place(scene, stylizeGroup(loaded.cc0_wood_table, { idOffset: 55, overrides: { mat_wood: { albedo: 0.54 } } }), [1.14, 0, -0.92], 0.04, [0.95, 0.92, 0.85]);
  place(scene, stylizeGroup(loaded.prop_cash_ledger, { idOffset: 61, overrides: { mat_paper: { albedo: 0.90 }, mat_wood_dark: { albedo: 0.12 } } }), [0.85, 0.765, -0.84], -0.18, 1.02);
  place(scene, stylizeGroup(loaded.prop_enamel_mug, { idOffset: 65, overrides: { mat_ceramic: { albedo: 0.94 } } }), [1.49, 0.765, -0.74], 0.9, 1.04);
  // Classic Chinese 2+5 wooden suanpan abacus (老式算盘) cleanly separated from cash box
  place(scene, stylizeGroup(loaded.coal_abacus, {
    idOffset: 164,
    overrides: { mat_wood_dark: { albedo: 0.10 }, mat_wood: { albedo: 0.62 }, mat_metal: { albedo: 0.88 } },
  }), [1.26, 0.765, -0.72], 0.14, 0.98);
  // Classic 1990s vacuum thermos flask + tilted drinking-cup lid (老式暖水瓶)
  place(scene, stylizeGroup(loaded.coal_thermos, {
    idOffset: 168,
    overrides: { mat_paper: { albedo: 0.86 }, mat_metal: { albedo: 0.82 }, mat_metal_dark: { albedo: 0.08 }, mat_dark_plastic: { albedo: 0.06 } },
  }), [1.44, 0.765, -1.04], -0.68, 1.02);
  // Open chalk tin + stubby white chalk sticks + pencil + paperweight debt slips + coal-sooted quilted cotton work gloves!
  place(scene, stylizeGroup(loaded.coal_desk_clutter, {
    idOffset: 172,
    overrides: {
      mat_metal_dark: { albedo: 0.09 }, mat_metal: { albedo: 0.78 }, mat_chalk: { albedo: 0.98, emissive: 0.18 },
      mat_paper: { albedo: 0.92 }, mat_stone: { albedo: 0.32 }, mat_wood_dark: { albedo: 0.11 }, mat_fabric: { albedo: 0.56 },
    },
  }), [1.14, 0.765, -1.02], 0.08, 1.04);

  // Leaning tools against brick wall & coal stack
  place(scene, stylizeGroup(loaded.cc0_spade, { idOffset: 71 }), [-1.14, 0, -0.96], 0, 1.05, [-0.22, 0.48, 0.12]);
  place(scene, stylizeGroup(loaded.prop_coal_tongs, { idOffset: 75 }), [-0.60, 0, -0.72], 0, 1.05, [0.22, 0.6, -0.18]);
  place(scene, stylizeGroup(loaded.cc0_broom, { idOffset: 81 }), [1.58, 0, -1.36], 0, 1.02, [0.14, -0.3, -0.12]);
  place(scene, stylizeGroup(loaded.cc0_trash_can, { idOffset: 87 }), [-1.42, 0, 0.96], 0.7, 0.98);

  // Loose spare scrap timber strips & stack of 4 red bricks by doorway
  addBox(THREE, scene, [0.06, 0.03, 0.68], [-1.52, 0.015, -0.22], mPallet, { rot: [0, 0.14, 0], castShadow: false });
  addBox(THREE, scene, [0.22, 0.055, 0.11], [-1.48, 0.028, 0.68], mBrickRel, { rot: [0, 0.18, 0], castShadow: false });
  addBox(THREE, scene, [0.22, 0.055, 0.11], [-1.47, 0.083, 0.67], mBrickRel, { rot: [0, -0.08, 0], castShadow: false });

  // FROZEN 3D BLOOD SPRAY (fine restrained 1-bit shadow-interlocked crimson beads — zero white sticker halos!)
  const throat = new THREE.Vector3(-0.012, 0.635, -0.11);
  const dropGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const mCrimsonDrop = makeMat('mat_wound', { albedo: 0.40, spec: 0.42, shininess: 28, accent: 3, id: 70, edgeBoost: 0.0 });
  const dropCount = 220;
  const bloodIM = new THREE.InstancedMesh(dropGeo, mCrimsonDrop, dropCount);
  bloodIM.userData.castShadow = false;
  for (let i = 0; i < dropCount; i++) {
    if (i < 120) {
      const u = Math.pow(rng(), 0.80);
      const fanX = (rng() - 0.5) * (0.09 + u * 0.34);
      const fwdZ = 0.05 + u * 0.42 + (rng() - 0.5) * 0.05;
      const arcY = 0.05 * u - 0.55 * u * u + (rng() - 0.5) * 0.04;
      dummy.position.set(throat.x + fanX, Math.max(0.03, throat.y + arcY), throat.z + fwdZ);
      const vel = new THREE.Vector3(fanX * 0.55, 0.05 - 1.10 * u, 0.52).normalize();
      dummy.lookAt(dummy.position.clone().add(vel));
      const r = 0.0020 + Math.pow(rng(), 2.2) * 0.0044;
      dummy.scale.set(r, r, r * (1.35 + rng() * 2.1));
    } else if (i < 198) {
      const dx = (rng() - 0.5) * 0.32;
      const dz = -0.06 + rng() * 0.46;
      const dy = 0.02 + rng() * 0.46;
      dummy.position.set(dx, dy, dz);
      dummy.rotation.set(0, 0, 0);
      const r = 0.0019 + Math.pow(rng(), 2.1) * 0.0036;
      dummy.scale.set(r, r * (1.4 + rng() * 1.7), r);
    } else {
      const t = (i - 198) / 22.0;
      dummy.position.set(-0.205 + (rng() - 0.5) * 0.05, 0.246 + rng() * 0.034, 0.15 + t * 0.14);
      const r = 0.0017 + rng() * 0.0026;
      dummy.scale.set(r, r * 1.2, r * 1.4);
      dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    }
    dummy.updateMatrix();
    bloodIM.setMatrixAt(i, dummy.matrix);
  }
  bloodIM.instanceMatrix.needsUpdate = true;
  scene.add(bloodIM);

  // SWINGING OVERHEAD TUNGSTEN BULB PENDULUM!
  const bulbPivot = new THREE.Group();
  bulbPivot.position.set(0.06, 2.38, 0.14);
  addBox(THREE, bulbPivot, [0.008, 0.64, 0.008], [0, -0.32, 0], makeMat('mat_dark_plastic', { id: 217 }), { castShadow: false });
  const sock = stylizeGroup(loaded.cc0_light_socket, { idOffset: 95, castShadow: false });
  sock.position.set(0, -0.71, 0);
  sock.rotation.x = Math.PI;
  bulbPivot.add(sock);
  const bulb = stylizeGroup(loaded.cc0_lightbulb, {
    idOffset: 99,
    castShadow: false,
    overrides: { mat_ember: { albedo: 1.0, emissive: 1.0, id: 206, edgeBoost: 0.0 } },
  });
  bulb.position.set(0, -0.82, 0);
  bulb.rotation.x = Math.PI;
  bulbPivot.userData.dynamic = true;
  bulbPivot.add(bulb);
  scene.add(bulbPivot);

  const bulbWorld = new THREE.Vector3();
  const shadowTgt = new THREE.Vector3(-0.02, 0.30, -0.18);
  eng.prepareScene(scene);

  return {
    id: 'cg_corpse_chen',
    scene,
    cutawayWalls,
    cameraDef: {
      fov: 46,
      yaw: 0.24,
      pitch: 0.24,
      dist: 1.82,
      target: new THREE.Vector3(-0.02, 0.48, -0.04),
      minDist: 0.72,
      maxDist: 3.35,
      minPitch: 0.04,
      maxPitch: 1.24,
    },
    twistClue: {
      id: 'chen_razor_wipe',
      label: '擦刀血痕',
      worldPos: new THREE.Vector3(-0.218, 0.262, 0.258),
      minYaw: -2.45,
      maxYaw: -0.78,
      idealCam: { yaw: -1.16, pitch: 0.38, dist: 1.12, target: new THREE.Vector3(-0.20, 0.24, 0.20) },
    },
    hintText: '环视现场',
    update(t, shared) {
      const swZ = Math.sin(t * 1.18) * 0.18;
      const swX = Math.cos(t * 0.84) * 0.06;
      bulbPivot.rotation.set(swX, 0, swZ);
      bulbPivot.updateMatrixWorld(true);
      bulbWorld.set(0, -0.86, 0).applyMatrix4(bulbPivot.matrixWorld);
      scalePivot.rotation.set(Math.sin(t * 0.92 + 0.8) * 0.032, 0, Math.cos(t * 0.78) * 0.036);

      const hum = 1.0 + (Math.sin(t * 21.0) > 0.93 ? -0.14 : 0.0);

      // Strong overhead swinging bulb key light paired with tight Obra Dinn blackCut/whiteCut (0.20..0.58)
      // -> serene clean solid paper-white lit center planes + bold solid-ink outer shadows + silky SSAO!
      shared.uLightPos.value[0].copy(bulbWorld);
      shared.uLightParams.value[0].set(2.68 * hum, 6.5, -2.0, -2.0);
      shared.uLightAccent.value[0] = 0;

      // Soft right-side kicker sculpting Old Chen's creased cotton right trouser thigh & #5 black-horn razor
      shared.uLightPos.value[1].set(-1.05, 0.78, 0.62);
      shared.uLightDir.value[1].set(0.74, -0.46, -0.34).normalize();
      shared.uLightParams.value[1].set(0.95, 3.2, Math.cos(0.74), Math.cos(0.32));
      shared.uLightAccent.value[1] = 0;

      // Cool snow-floor upward bounce illuminating chin, folded trousers & lower slats
      shared.uLightPos.value[2].set(0.22, 0.24, 1.32);
      shared.uLightParams.value[2].set(0.38, 3.4, -2.0, -2.0);
      shared.uLightAccent.value[2] = 0;

      shared.uLightParams.value[3].set(0.0, 1.0, -2.0, -2.0);

      shared.uLightCount.value = 3;
      shared.uAmbLow.value = 0.095;
      shared.uAmbHigh.value = 0.20;
      shared.uRimDir.value.set(-0.6, 0.75, 0.35).normalize();
      shared.uRimStrength.value = 0.055;
      shared.uFogStart.value = 3.4;
      shared.uFogEnd.value = 7.8;

      return {
        shadow: { pos: bulbWorld, target: shadowTgt, fov: 94, near: 0.14, far: 6.8, bias: 0.0024, lightIdx: 0 },
      };
    },
  };
}

// ==============================================================================
// HIGH-LEVEL INTERACTIVE 3D TABLEAU CONTROLLER
// ==============================================================================
const BUILDERS = {
  cg_corpse_zhou: buildSceneZhou,
  cg_corpse_li: buildSceneLi,
  cg_corpse_chen: buildSceneChen,
};

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createTableau3DController(opts) {
  let eng = null;
  let initError = null;
  let initAttempted = false;
  let listenersAttached = false;
  let pendingMono = true;
  let pendingDebugPass = 0;
  let camera = null;
  let supported = typeof WebGL2RenderingContext !== 'undefined';
  const orbit = {
    yaw: 0, pitch: 0.3, dist: 2.0,
    tyaw: 0, tpitch: 0.3, tdist: 2.0,
    target: null,
    ttarget: null,
    glide: null,
  };

  function ensureEngine() {
    if (eng) return eng;
    if (initAttempted) return null;
    initAttempted = true;
    try {
      eng = createObraDinnEngine(opts.canvas, {
        preserveDrawingBuffer: Boolean(opts.preserveDrawingBuffer),
      });
      eng.setMonochrome(pendingMono);
      eng.setDebugPass(pendingDebugPass);
      camera = new eng.THREE.PerspectiveCamera(45, INTERNAL_W / INTERNAL_H, 0.04, 14.0);
      orbit.target = new eng.THREE.Vector3();
      orbit.ttarget = new eng.THREE.Vector3();
      if (!listenersAttached) {
        listenersAttached = true;
        setCanvasListeners();
      }
      supported = true;
    } catch (e) {
      initError = e;
      supported = false;
      console.warn('[tableau3d] WebGL2 init failed, falling back to 2D CG:', e);
    }
    return eng;
  }

  /** @type {Map<string, Promise<any>>} */
  const sceneCache = new Map();
  let activeId = null;
  let activeRec = null;
  let loadToken = 0;
  let ready = false;
  let time = 0;
  let collapseTimer = 0;
  const COLLAPSE_DUR = 0.62;
  let staticPreview = false;
  let twistLocked = false;
  let twistSolved = false;
  let requireTwistHint = false;
  let dirty = true;
  let idleAccum = 0;

  const pointers = new Map();
  let dragMoved = 0;
  let downX = 0, downY = 0;
  let lastX = 0, lastY = 0;
  let pinchDist0 = 0, pinchTdist0 = 2.0;
  let btnSpinDir = 0;

  function applyOrbitToCamera(dt) {
    if (!camera || !activeRec) return;
    const def = activeRec.cameraDef;

    if (orbit.glide) {
      const g = orbit.glide;
      g.t = Math.min(1, g.t + dt / Math.max(0.05, g.dur));
      const e = 1 - Math.pow(1 - g.t, 3);
      orbit.tyaw = g.yaw0 + wrapAngle(g.yaw1 - g.yaw0) * e;
      orbit.tpitch = g.pitch0 + (g.pitch1 - g.pitch0) * e;
      orbit.tdist = g.dist0 + (g.dist1 - g.dist0) * e;
      orbit.ttarget.lerpVectors(g.tgt0, g.tgt1, e);
      if (g.t >= 1) orbit.glide = null;
    }

    orbit.tpitch = Math.max(def.minPitch, Math.min(def.maxPitch, orbit.tpitch));
    orbit.tdist = Math.max(def.minDist, Math.min(def.maxDist, orbit.tdist));

    const k = staticPreview ? 1.0 : Math.min(1.0, dt * 11.0);
    orbit.yaw += (orbit.tyaw - orbit.yaw) * k;
    orbit.pitch += (orbit.tpitch - orbit.pitch) * k;
    orbit.dist += (orbit.tdist - orbit.dist) * k;
    orbit.target.lerp(orbit.ttarget, k);

    const driftY = staticPreview ? 0 : Math.sin(time * 0.55) * 0.008;
    const driftP = staticPreview ? 0 : Math.cos(time * 0.41) * 0.004;
    const y = orbit.yaw + driftY;
    const p = orbit.pitch + driftP;
    const cp = Math.cos(p);
    camera.position.set(
      orbit.target.x + Math.sin(y) * cp * orbit.dist,
      orbit.target.y + Math.sin(p) * orbit.dist,
      orbit.target.z + Math.cos(y) * cp * orbit.dist
    );
    camera.lookAt(orbit.target);
    camera.updateMatrixWorld(true);
  }

  function updateReticle() {
    const el = opts.reticleEl;
    if (!el || !camera || !activeRec || !activeRec.twistClue || twistSolved) {
      if (el) el.classList.remove('show', 'locked');
      twistLocked = false;
      return;
    }
    const clue = activeRec.twistClue;
    const wy = wrapAngle(orbit.yaw);
    const inArc = wy >= clue.minYaw && wy <= clue.maxYaw;
    const proj = clue.worldPos.clone().project(camera);
    const inFront = proj.z >= -1 && proj.z <= 1;
    const u = (proj.x * 0.5 + 0.5) * 100;
    const v = (-proj.y * 0.5 + 0.5) * 100;
    const onScreen = inFront && u > 6 && u < 94 && v > 12 && v < 90;

    twistLocked = inArc && onScreen;
    if (twistLocked) {
      el.style.left = `${u.toFixed(2)}%`;
      el.style.top = `${v.toFixed(2)}%`;
      const lbl = el.querySelector('.ret-lbl');
      if (lbl) lbl.textContent = clue.label;
      el.classList.add('show', 'locked');
    } else {
      el.classList.remove('show', 'locked');
    }
  }

  function setCanvasListeners() {
    const cv = opts.canvas;
    cv.addEventListener('pointerdown', (e) => {
      if (!activeId) return;
      e.stopPropagation();
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      orbit.glide = null;
      if (pointers.size === 1) {
        dragMoved = 0;
        downX = lastX = e.clientX;
        downY = lastY = e.clientY;
      } else if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        pinchDist0 = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        pinchTdist0 = orbit.tdist;
        dragMoved = 999;
      }
    });

    cv.addEventListener('pointermove', (e) => {
      if (!activeId || !pointers.has(e.pointerId)) return;
      e.stopPropagation();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - downX, e.clientY - downY));
        orbit.tyaw -= dx * 0.0072;
        orbit.tpitch += dy * 0.0056;
      } else if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        orbit.tdist = pinchTdist0 * (pinchDist0 / d);
      }
    });

    const endPtr = (e) => {
      if (!pointers.has(e.pointerId)) return;
      e.stopPropagation();
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (wasSingle && dragMoved <= 7 && activeId) {
        opts.onTapCanvas?.();
      }
    };
    cv.addEventListener('pointerup', endPtr);
    cv.addEventListener('pointercancel', endPtr);

    cv.addEventListener('wheel', (e) => {
      if (!activeId) return;
      e.preventDefault();
      e.stopPropagation();
      orbit.glide = null;
      orbit.tdist *= (e.deltaY > 0 ? 1.09 : 0.91);
    }, { passive: false });

    const bindBtn = (btn, dir) => {
      if (!btn) return;
      const start = (e) => { e.stopPropagation(); e.preventDefault(); orbit.glide = null; btnSpinDir = dir; };
      const stop = (e) => { e.stopPropagation(); if (btnSpinDir === dir) btnSpinDir = 0; };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    };
    bindBtn(opts.btnLeft, -1);
    bindBtn(opts.btnRight, 1);

    opts.reticleEl?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (twistLocked && activeRec?.twistClue) {
        opts.onTriggerClue?.(activeRec.twistClue.id);
      }
    });
  }

  function ensureScene(sceneId) {
    const e = ensureEngine();
    if (!e || !BUILDERS[sceneId]) return Promise.resolve(null);
    if (!sceneCache.has(sceneId)) {
      sceneCache.set(sceneId, BUILDERS[sceneId](e).catch((err) => {
        console.error(`[tableau3d] Failed building ${sceneId}:`, err);
        sceneCache.delete(sceneId);
        return null;
      }));
    }
    return sceneCache.get(sceneId);
  }

  function show(sceneId, showOpts = {}) {
    const e = ensureEngine();
    if (!e || !BUILDERS[sceneId]) return false;
    const isSame = activeId === sceneId && activeRec;
    activeId = sceneId;
    staticPreview = Boolean(showOpts.preview);
    requireTwistHint = Boolean(showOpts.twistMode);
    if (showOpts.resetTwist) twistSolved = false;
    if (showOpts.withCollapse && !isSame && !staticPreview) {
      collapseTimer = COLLAPSE_DUR;
    } else if (staticPreview) {
      collapseTimer = 0;
    }
    if (showOpts.time != null) time = showOpts.time;
    dirty = true;
    idleAccum = 0;

    const tok = ++loadToken;
    opts.canvas.classList.add('loading');
    ensureScene(sceneId).then((rec) => {
      if (!rec || tok !== loadToken || activeId !== sceneId) return;
      activeRec = rec;
      ready = true;
      dirty = true;
      idleAccum = 0;
      e.applyPalette(sceneId);
      camera.fov = rec.cameraDef.fov;
      camera.updateProjectionMatrix();

      if (!isSame || showOpts.resetCamera) {
        const d = rec.cameraDef;
        orbit.yaw = orbit.tyaw = showOpts.yaw != null ? showOpts.yaw : d.yaw;
        orbit.pitch = orbit.tpitch = showOpts.pitch != null ? showOpts.pitch : d.pitch;
        orbit.dist = orbit.tdist = showOpts.dist != null ? showOpts.dist : d.dist;
        orbit.target.copy(showOpts.target || d.target);
        orbit.ttarget.copy(orbit.target);
        orbit.glide = null;
      }

      if (opts.hintEl) {
        opts.hintEl.textContent = requireTwistHint
          ? '绕至右侧'
          : rec.hintText;
      }
      document.body.classList.add('tableau3d-active');
      opts.canvas.classList.remove('loading');
      opts.canvas.classList.add('show');
      opts.hudEl?.classList.toggle('show', !staticPreview);
      opts.hudEl?.classList.toggle('twist-prompt', requireTwistHint);

      step(0.016, 0, true);
      opts.onReady?.(sceneId);
    });
    return true;
  }

  function hide() {
    loadToken++;
    activeId = null;
    activeRec = null;
    ready = false;
    btnSpinDir = 0;
    pointers.clear();
    twistLocked = false;
    requireTwistHint = false;
    dirty = true;
    document.body.classList.remove('tableau3d-active');
    opts.canvas.classList.remove('show', 'loading');
    opts.hudEl?.classList.remove('show', 'twist-prompt');
    opts.reticleEl?.classList.remove('show', 'locked');
  }

  function setTwistSolved(v) {
    twistSolved = Boolean(v);
    requireTwistHint = false;
    opts.hudEl?.classList.remove('twist-prompt');
    if (opts.hintEl && activeRec) opts.hintEl.textContent = activeRec.hintText;
    updateReticle();
    dirty = true;
  }

  function setTwistPrompt(v) {
    requireTwistHint = Boolean(v);
    opts.hudEl?.classList.toggle('twist-prompt', requireTwistHint);
    if (opts.hintEl && activeRec) {
      opts.hintEl.textContent = requireTwistHint
        ? '绕至右侧'
        : activeRec.hintText;
    }
    dirty = true;
  }

  function glideToTwist(dur = 1.25) {
    if (!activeRec?.twistClue) return;
    const ic = activeRec.twistClue.idealCam;
    orbit.glide = {
      t: 0,
      dur,
      yaw0: orbit.tyaw, yaw1: ic.yaw,
      pitch0: orbit.tpitch, pitch1: ic.pitch,
      dist0: orbit.tdist, dist1: ic.dist,
      tgt0: orbit.ttarget.clone(), tgt1: ic.target.clone(),
    };
    dirty = true;
  }

  function setOrbitView(yaw, pitch, dist, targetArr, tOverride) {
    if (!activeRec) return;
    orbit.glide = null;
    if (yaw != null && Number.isFinite(yaw)) orbit.yaw = orbit.tyaw = yaw;
    if (pitch != null && Number.isFinite(pitch)) orbit.pitch = orbit.tpitch = pitch;
    if (dist != null && Number.isFinite(dist)) orbit.dist = orbit.tdist = dist;
    if (targetArr && targetArr.length === 3) {
      orbit.target.set(targetArr[0], targetArr[1], targetArr[2]);
      orbit.ttarget.copy(orbit.target);
    }
    if (tOverride != null && Number.isFinite(tOverride)) time = tOverride;
    dirty = true;
  }

  function step(dt, keyDir = 0, forceRender = false) {
    if (!eng || !activeRec || !activeId) return false;
    const spin = keyDir + btnSpinDir;
    const camMoving = (
      spin !== 0 ||
      pointers.size > 0 ||
      Boolean(orbit.glide) ||
      collapseTimer > 0 ||
      Math.abs(orbit.tyaw - orbit.yaw) > 0.0005 ||
      Math.abs(orbit.tpitch - orbit.pitch) > 0.0005 ||
      Math.abs(orbit.tdist - orbit.dist) > 0.0005 ||
      orbit.target.distanceToSquared(orbit.ttarget) > 1e-6
    );
    if (!staticPreview) {
      time += dt;
      if (collapseTimer > 0) collapseTimer = Math.max(0, collapseTimer - dt);
    }
    if (spin !== 0) {
      orbit.glide = null;
      orbit.tyaw -= spin * dt * 1.45;
    }
    // Skip redundant static preview RAF re-renders unless dirty/forced/moving
    if (staticPreview && !forceRender && !dirty && !camMoving && dt > 0) {
      return false;
    }
    // In live reading mode (camera hands-off), smoothly pace ambient animation to save GPU/battery
    if (!staticPreview && !forceRender && !dirty && !camMoving && dt > 0) {
      const targetInterval = 1.0 / (activeRec.idleFps || 24);
      idleAccum += dt;
      if (idleAccum < targetInterval) return false;
      idleAccum %= targetInterval;
    } else {
      idleAccum = 0;
    }
    dirty = false;

    applyOrbitToCamera(dt);
    const frameCfg = activeRec.update(time, eng.sharedUniforms) || {};
    eng.renderFrame(activeRec.scene, camera, {
      cutawayWalls: activeRec.cutawayWalls,
      shadow: frameCfg.shadow,
      collapse: collapseTimer / COLLAPSE_DUR,
      time,
    });
    updateReticle();
    opts.onViewUpdate?.(activeId);
    return true;
  }

  let _projVec = null;
  function projectWorldPoint(x, y, z) {
    if (!camera || !eng) return null;
    if (!_projVec) _projVec = new eng.THREE.Vector3();
    _projVec.set(x, y, z).project(camera);
    if (_projVec.z < -1 || _projVec.z > 1) return null;
    return {
      u: (_projVec.x * 0.5 + 0.5) * 100,
      v: (-_projVec.y * 0.5 + 0.5) * 100,
      z: _projVec.z,
    };
  }

  function prewarm(sceneId) {
    if (!supported || !BUILDERS[sceneId]) return;
    ensureScene(sceneId);
  }

  let _snapCanvas = null;
  let _snapCtx = null;
  /** Capture a crisp cropped 16:9 forensic thumbnail around projected screen (uPct, vPct) without permanent preserveDrawingBuffer overhead. */
  function captureSnapshot(uPct = 50, vPct = 50, outW = 320, outH = 180) {
    const cvs = opts.canvas;
    if (!activeId || !ready || !activeRec || !eng || !camera || !cvs) return '';
    try {
      applyOrbitToCamera(0);
      const frameCfg = activeRec.update(time || 0, eng.sharedUniforms) || {};
      // Always render fully settled (collapse: 0) so notebook thumbnails stay crisp even mid-entry flash/dissolve.
      eng.renderFrame(activeRec.scene, camera, {
        cutawayWalls: activeRec.cutawayWalls,
        shadow: frameCfg.shadow,
        collapse: 0,
        time: time || 0,
      });
      const cw = cvs.width;
      const ch = cvs.height;
      if (cw < 4 || ch < 4) return '';
      if (!_snapCanvas) {
        _snapCanvas = document.createElement('canvas');
        _snapCtx = _snapCanvas.getContext('2d');
      }
      _snapCanvas.width = outW;
      _snapCanvas.height = outH;
      const targetRatio = outW / outH;
      let cropW = Math.min(cw, Math.round(cw * 0.56));
      let cropH = Math.round(cropW / targetRatio);
      if (cropH > ch) {
        cropH = ch;
        cropW = Math.min(cw, Math.round(cropH * targetRatio));
      }
      const cx = (uPct / 100) * cw;
      const cy = (vPct / 100) * ch;
      const sx = Math.max(0, Math.min(cw - cropW, Math.round(cx - cropW * 0.5)));
      const sy = Math.max(0, Math.min(ch - cropH, Math.round(cy - cropH * 0.5)));
      _snapCtx.imageSmoothingEnabled = true;
      _snapCtx.drawImage(cvs, sx, sy, cropW, cropH, 0, 0, outW, outH);
      const dataUrl = _snapCanvas.toDataURL('image/png');
      if (collapseTimer > 0) {
        eng.renderFrame(activeRec.scene, camera, {
          cutawayWalls: activeRec.cutawayWalls,
          shadow: frameCfg.shadow,
          collapse: collapseTimer / COLLAPSE_DUR,
          time: time || 0,
        });
        dirty = true;
      }
      return dataUrl;
    } catch {
      return '';
    }
  }

  return {
    get supported() { return supported; },
    get initError() { return initError; },
    isActive: () => Boolean(activeId),
    isReady: () => Boolean(activeId && ready),
    getActiveId: () => activeId,
    isTwistLocked: () => twistLocked,
    show,
    hide,
    step,
    prewarm,
    projectWorldPoint,
    captureSnapshot,
    glideToTwist,
    setOrbitView,
    setTwistSolved,
    setTwistPrompt,
    setMonochrome: (v) => { pendingMono = Boolean(v); dirty = true; if (eng) eng.setMonochrome(pendingMono); },
    getMonochrome: () => (eng ? eng.getMonochrome() : pendingMono),
    setDebugPass: (p) => { pendingDebugPass = Math.max(0, Math.min(6, Number(p) || 0)); dirty = true; if (eng) eng.setDebugPass(pendingDebugPass); },
    getDebugPass: () => (eng ? eng.getDebugPass() : pendingDebugPass),
    getStats: () => (eng ? eng.getStats() : null),
  };
}
