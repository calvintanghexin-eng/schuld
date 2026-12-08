// @ts-check
// 《送终 · The Last Trade》v2 — 8 High-Craft Deferred-Lit Pixelcore Scenes
//   1. archive       (560×270)  1-pt perspective damp basement vault + dossiers + typewriter + watch + lockers
//   2. street_gate   (960×270)  5-plane parallax demolition entrance: bulldozer, 3 minivans, cig, pipe, wire, empty houses
//   3. street_shops  (1040×270) 5-plane parallax deep alley: Barber, Sharpener, Coal + flyer, plant, ladder, TV, side alley
//   4. barber        (520×270)  moldy white-tile parlor + pull-cord switch + mercury mirror + drain + rack + spotless chair + Zhou
//   5. sharpener     (480×270)  coffin-narrow dark timber shack + newspaper window + paper scrap + bench + clean recessed slot + 17 cleavers + Li
//   6. coal          (520×270)  soot-dark brick coal shop + chest-high coal mountain + chalk scrawls + radio + snow blood + Chen
//   7. backyard      (860×270)  3 aligned rear facades + 3 diverging footprints + stone table + bottle cap + crow wall + frozen river & Obra... wreck
//   8. trash         (760×270)  compound yard + iron bar gate (live bulldozer behind) + bike shed + galvanized canteen-slop drum
import {
  Z, OCC_CAST, OCC_COVER, Plate, skyGradient, cloudField, skyline, ridgeline,
  shapeRect, shapeEllipse, shapePoly, shapeBlob,
  formFlat, formPlane, patternOf, patternSum, paintSurface,
  buildWall, buildRoof, buildTruss, cable, hash2, mixHex,
} from './engine/pixelcore.js';
import {
  SKY, STONE, TILE, WOOD, BRICK, COAL, ASH, BLOOD, PAPER, LAMP,
  STEEL, FLUOR, SLOP, BARBER_RED, BARBER_BLUE, BULLDOZER, INK, FAR, MID,
} from './palette.js';
import {
  putBox as _putBox, paintMass, paintSlab, paintRound, paintTilted,
  buildInteriorShell, finishLayerAO, finishPlanarReflection,
  paintRoomCorpseZhou, paintRoomCorpseLi, paintRoomCorpseChen,
} from './paint_kit.js';

export const W = 480;
export const H = 270;
export const ROOM_GROUND = 228;

/** @type {Record<string, [number, number]>} */
export const SCENE_SIZES = {
  archive: [560, 270],
  street_gate: [960, 270],
  street_shops: [1040, 270],
  barber: [520, 270],
  sharpener: [480, 270],
  coal: [520, 270],
  backyard: [860, 270],
  trash: [760, 270],
};

// Shared material presets — keeps total GPU material rows well below 32!
const MAT_ROAD = { reflect: 0.36, gloss: 0.34, receive: 0.65 };
const MAT_PUDDLE = { reflect: 0.72, gloss: 0.78, receive: 0.40 };
const MAT_ICE = { reflect: 0.62, gloss: 0.68, receive: 0.55 };
const MAT_TILE = { reflect: 0.32, gloss: 0.34, receive: 0.70 };
const MAT_METAL = { gloss: 0.44, receive: 0.72 };
const MAT_GLASS = { reflect: 0.68, gloss: 0.80, receive: 0.48 };
const MAT_BLOOD = { gloss: 0.62, receive: 0.58 };
const MAT_SNOW = { gloss: 0.14, receive: 0.86 };

// ============================================================================
// DETERMINISTIC PIXEL ART & HAND-BRUSHED GLYPH HELPERS (Zero Math.random, Zero fillText)
// ============================================================================

/** Painter's-order box decal so crisp details placed atop formBevel/formRound slabs never z-cull. */
function putBox(pb, x, y, w, h, color, z = Z.PROP, occ = 0, emis = 0, nx = 0, ny = 0, mat = 0) {
  const prev = pb.ztest;
  pb.ztest = false;
  pb.brush({ z, occ, emis, nx, ny, mat: /** @type {any} */ (mat) });
  pb.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h), color);
  pb.brush({ mat: 0, emis: 0, nx: 0, ny: 0 });
  pb.ztest = prev;
}

function drawSeg(pb, x0, y0, x1, y1, color, z, thick = 1, seed = 0, chipRate = 0) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  const prev = pb.ztest;
  pb.ztest = false;
  pb.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0, mat: 0 });
  for (let i = 0; i <= steps; i++) {
    if (chipRate > 0 && hash2(i + x0, y0 + seed, seed + 17) < chipRate) continue;
    const t = i / steps;
    const px = Math.round(x0 + dx * t);
    const py = Math.round(y0 + dy * t);
    pb.rect(px, py, thick, thick, color);
  }
  pb.ztest = prev;
}

/** Paint organic soft-stippled horizontal winter fog bank fading smoothly into scene edges. */
function paintSoftFogBank(pb, xStart, xEnd, yTop, yBot, fromLeft, z, seed = 900) {
  const span = Math.max(1, xEnd - xStart);
  const prev = pb.ztest;
  pb.ztest = false;
  pb.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0, mat: 0 });
  for (let y = yTop; y < yBot; y += 2) {
    const vFade = Math.min(1, (y - yTop) / 48); // wisps thicken gently lower toward frozen ground
    const wisp = Math.sin(y * 0.11 + seed) * 14 + (hash2(y, 1, seed) - 0.5) * 12;
    for (let x = xStart; x < xEnd; x += 2) {
      const t = fromLeft ? (1 - (x - xStart + wisp) / span) : ((x - xStart + wisp) / span);
      const d = Math.max(0, Math.min(1, t)) * (0.35 + 0.65 * vFade);
      if (d <= 0.08) continue;
      const r = hash2(x >> 1, y >> 1, seed + 7);
      if (r < d * d * 1.15) {
        pb.rect(x, y, 2, 2, d > 0.62 ? SKY[6] : (d > 0.36 ? SKY[5] : SKY[4]));
      }
    }
  }
  pb.ztest = prev;
}

/** Paint a crumbling 1990s hand-brushed circular demolition mark "拆". */
function paintChaiMark(pb, cx, cy, r, color, z, seed = 71) {
  // Irregular chipped outer brush circle
  const steps = 42;
  pb.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0, mat: 0 });
  for (let i = 0; i < steps; i++) {
    if (hash2(i, cx, seed) < 0.14) continue;
    const a = (i / steps) * Math.PI * 2;
    const wob = (hash2(i, cy, seed + 3) - 0.5) * 2.0;
    const px = Math.round(cx + Math.cos(a) * (r + wob));
    const py = Math.round(cy + Math.sin(a) * (r + wob * 0.9));
    pb.rect(px - 1, py - 1, 2, 2, color);
  }
  const s = r / 13;
  // Left radical 扌 (slightly raw & tilted like lime-brush graffiti)
  drawSeg(pb, cx - 8 * s, cy - 3 * s, cx - 2 * s, cy - 4 * s, color, z, 2, seed + 1, 0.08);
  drawSeg(pb, cx - 5 * s, cy - 9 * s, cx - 5 * s, cy + 8 * s, color, z, 2, seed + 2, 0.08);
  drawSeg(pb, cx - 5 * s, cy + 8 * s, cx - 8 * s, cy + 6 * s, color, z, 1, seed + 3, 0.05);
  drawSeg(pb, cx - 9 * s, cy + 3 * s, cx - 2 * s, cy - 0.5 * s, color, z, 2, seed + 4, 0.1);
  // Right radical 斥 (top撇, left撇, horizontal, vertical, diagonal dot)
  drawSeg(pb, cx + 6 * s, cy - 9 * s, cx + 1 * s, cy - 6 * s, color, z, 2, seed + 5, 0.08);
  drawSeg(pb, cx + 1 * s, cy - 6 * s, cx + 0 * s, cy + 7 * s, color, z, 2, seed + 6, 0.08);
  drawSeg(pb, cx + 1 * s, cy - 2 * s, cx + 9 * s, cy - 3 * s, color, z, 2, seed + 7, 0.1);
  drawSeg(pb, cx + 5.5 * s, cy - 2 * s, cx + 5.5 * s, cy + 8.5 * s, color, z, 2, seed + 8, 0.08);
  drawSeg(pb, cx + 2.5 * s, cy + 1 * s, cx + 8 * s, cy + 5.5 * s, color, z, 2, seed + 9, 0.12);
}

/** Paint tiny weathered hand-painted bitmap Chinese glyphs (8×8 stroke specs, zero fillText). */
const GLYPH_STROKES = {
  理: [
    [0,1,3,1],[1,1,1,7],[0,4,3,4],[0,7,3,6],
    [4,0,8,0],[4,0,4,4],[8,0,8,4],[4,2,8,2],[4,4,8,4],[6,0,6,7],[4,6,8,6],[3,7,8,7],
  ],
  发: [
    [1,2,7,2],[3,0,2,4],[2,4,0,7],[4,3,7,3],[7,3,3,7],[3,4,8,7],[6,0,7,1],
  ],
  磨: [
    [4,0,4,1],[0,1,8,1],[1,1,1,7],
    [2,3,4,3],[3,2,3,4],[5,3,8,3],[6,2,6,4],
    [2,5,8,5],[4,5,2,7],[4,6,7,6],[4,6,4,7],[7,6,7,7],[4,7,7,7],
  ],
  刀: [
    [1,1,7,1],[7,1,6,7],[6,7,4,6],[4,1,2,6],[2,6,0,7],
  ],
  蜂: [
    [0,2,3,2],[0,2,0,5],[3,2,3,5],[0,5,3,5],[1,0,1,7],[0,7,3,6],
    [5,0,4,2],[5,1,8,1],[8,1,4,3],[4,2,8,3],
    [4,4,8,4],[4,5,8,5],[4,6,8,6],[6,3,6,7],
  ],
  窝: [
    [4,0,4,1],[0,1,8,1],[0,1,0,2],[8,1,8,2],[2,2,1,3],[6,2,7,3],
    [1,4,7,4],[1,4,1,7],[7,4,7,7],[3,4,3,5],[5,4,5,5],[3,6,5,6],
  ],
  煤: [
    [0,3,0,5],[2,0,2,5],[2,5,0,7],[2,5,3,7],[3,2,2,4],
    [4,1,8,1],[5,0,5,4],[7,0,7,4],[5,2,7,2],[5,4,7,4],[4,5,8,5],[6,4,6,7],[6,5,4,7],[6,5,8,7],
  ],
  公: [
    [3,1,1,4],[5,1,7,4],[4,3,2,7],[2,7,7,7],[6,5,7,7],
  ],
  安: [
    [4,0,4,1],[0,1,8,1],[0,1,0,2],[8,1,8,2],[4,2,2,5],[2,5,7,7],[6,3,2,7],[1,4,7,4],
  ],
};

function paintGlyphWord(pb, word, x, y, color, z, step = 11, seed = 1, chip = 0.08) {
  let ox = x;
  for (let i = 0; i < word.length; i++) {
    const strokes = GLYPH_STROKES[word[i]];
    if (strokes) {
      for (let s = 0; s < strokes.length; s++) {
        const [x0, y0, x1, y1] = strokes[s];
        drawSeg(pb, ox + x0, y + y0, ox + x1, y + y1, color, z, 1, seed + i * 19 + s, chip);
      }
    }
    ox += step;
  }
}

/** Paint a bare winter northern poplar / elm tree with deterministic branching twigs & snow dust. */
function paintBareTree(pb, x, baseY, h, color, snowCol, z, seed = 1) {
  const trunkW = Math.max(2, Math.round(h / 18));
  const lean = Math.round((hash2(x, 1, seed) - 0.5) * 6);
  // Tapered main trunk
  const steps = Math.max(4, Math.round(h / 3));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const py = Math.round(baseY - t * h);
    const px = Math.round(x + lean * t + Math.sin(t * 4 + seed) * 1.2);
    const w = Math.max(1, Math.round(trunkW * (1 - t * 0.72)));
    putBox(pb, px - (w >> 1), py, w, 4, color, z);
  }
  // Primary and secondary jagged limbs
  const limbCount = 5 + Math.floor(hash2(x, 2, seed) * 4);
  for (let b = 0; b < limbCount; b++) {
    const frac = 0.36 + (b / limbCount) * 0.54;
    const sx = Math.round(x + lean * frac);
    const sy = Math.round(baseY - h * frac);
    const dir = (b % 2 === 0 ? -1 : 1);
    const len = h * (0.20 + hash2(b, 3, seed) * 0.24) * (1.15 - frac * 0.55);
    const ang = -Math.PI * 0.5 + dir * (0.36 + hash2(b, 4, seed) * 0.45);
    const ex = Math.round(sx + Math.cos(ang) * len);
    const ey = Math.round(sy + Math.sin(ang) * len);
    drawSeg(pb, sx, sy, ex, ey, color, z, frac < 0.58 ? 2 : 1, seed + b);
    if (snowCol && frac > 0.42) {
      drawSeg(pb, sx, sy - 1, Math.round((sx + ex) * 0.5), Math.round((sy + ey) * 0.5) - 1, snowCol, z - 0.001, 1, seed + b + 30, 0.35);
    }
    // Twigs
    for (let tw = 0; tw < 2; tw++) {
      const mx = Math.round(sx + (ex - sx) * (0.45 + tw * 0.35));
      const my = Math.round(sy + (ey - sy) * (0.45 + tw * 0.35));
      const tang = ang + (tw === 0 ? -0.45 : 0.42);
      const tlen = len * 0.45;
      drawSeg(pb, mx, my, Math.round(mx + Math.cos(tang) * tlen), Math.round(my + Math.sin(tang) * tlen), color, z, 1, seed + b * 7 + tw);
    }
  }
}

/** Paint thick sculpted snow eave + crisp hanging icicles across any roof edge. */
function paintSnowEave(pb, x, y, w, h, z, seed = 10, icicleStep = 14) {
  const pts = [x - 2, y + h];
  const segs = Math.max(4, Math.round(w / 14));
  for (let i = 0; i <= segs; i++) {
    const px = x - 2 + (w + 4) * (i / segs);
    const py = y - Math.round(hash2(i, 1, seed) * 3.5);
    pts.push(px, py);
  }
  pts.push(x + w + 2, y + h);
  paintMass(pb, pts, ASH, 5, {
    z, round: 3, amp: 1.0, edgeCell: 6, occ: OCC_COVER, light: MAT_SNOW, seed,
  });
  // Underside cool shadow lip so eave pops against white/grey walls in B&W
  putBox(pb, x - 1, y + h, w + 2, 2, STONE[1], z + 0.002, OCC_COVER);
  // Crisp tapered icicles
  if (icicleStep > 0) {
    for (let ix = x + 6; ix < x + w - 6; ix += icicleStep) {
      const r = hash2(ix, 5, seed);
      if (r < 0.32) continue;
      const len = 4 + Math.round(r * 9);
      const ox = Math.round((hash2(ix, 8, seed) - 0.5) * 5);
      putBox(pb, ix + ox, y + h + 1, 2, Math.max(2, len >> 1), TILE[5], z - 0.002);
      putBox(pb, ix + ox, y + h + 1 + (len >> 1), 1, len - (len >> 1), TILE[6], z - 0.002);
    }
  }
}

function wallCourse(pb, x, y, w, h, o) {
  pb.brush({ z: o.z ?? Z.WALL, occ: 0, emis: 0, nx: 0, ny: 0, mat: 0 });
  buildWall(pb, x, y, w, h, o);
}

/** Paint a sculpted northern tiled roof with deep ridge beam, chimney & snow blanket. */
function paintTiledShopRoof(pb, x, y, w, h, z, seed = 20, snowCover = 0.72) {
  pb.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0, mat: 0 });
  buildRoof(pb, {
    x, y, w, h,
    kind: 'slope',
    rows: 'shingle',
    ramp: COAL,
    body: 2,
    pitch: 4,
    tab: 7,
    seed,
  });
  // Dark roof ridge beam & end caps
  paintSlab(pb, shapeRect(x - 2, y - 3, w + 4, 4), STONE, 1, { z: z - 0.004, bevel: 1, seed: seed + 2 });
  // Vertical corrugated tile ribs for crisp B&W woodcut rhythm
  for (let rx = x + 4; rx < x + w - 2; rx += 7) {
    putBox(pb, rx, y + 1, 1, h - 2, COAL[0], z - 0.001);
    putBox(pb, rx + 2, y + 1, 1, h - 2, STONE[3], z - 0.001);
  }
  // Irregular wind-swept snow blanket patches clinging to upper slope
  const patches = Math.max(3, Math.round(w / 32));
  for (let p = 0; p < patches; p++) {
    if (hash2(p, 2, seed) > snowCover) continue;
    const px = x + Math.round((p / patches) * w) + Math.round(hash2(p, 3, seed) * 10);
    const pw = 24 + Math.round(hash2(p, 4, seed) * 34);
    const ph = Math.max(6, Math.round(h * (0.36 + hash2(p, 5, seed) * 0.32)));
    paintMass(pb, shapePoly([
      px, y - 2,
      Math.min(x + w, px + pw), y - 2,
      Math.min(x + w, px + pw - 3), y + ph,
      px + 2, y + ph - 2,
    ]), ASH, 5, { z: z - 0.005, round: 3, amp: 1.2, light: MAT_SNOW, seed: seed + 10 + p });
  }
  paintSnowEave(pb, x, y + h - 5, w, 6, z - 0.008, seed + 40, 15);
}

/** Paint a deep-set recessed wooden northern shop door with header lintel, frame, threshold & snow fillet. */
function paintNorthernDoor(pb, cx, baseY, dw, dh, o = {}) {
  const x = Math.round(cx - dw / 2);
  const y = Math.round(baseY - dh);
  const z = o.z ?? (Z.WALL - 0.012);
  const ramp = o.ramp ?? WOOD;
  const seed = o.seed ?? 50;

  // Stone lintel & side piers
  paintSlab(pb, shapeRect(x - 5, y - 6, dw + 10, 6), STONE, 2, { z: z - 0.003, bevel: 1, occ: OCC_COVER, seed });
  paintSlab(pb, shapeRect(x - 4, y, 4, dh), ramp, 1, { z: z - 0.002, bevel: 1, seed: seed + 1 });
  paintSlab(pb, shapeRect(x + dw, y, 4, dh), ramp, 1, { z: z - 0.002, bevel: 1, seed: seed + 2 });

  // Deep shadow recess
  putBox(pb, x, y, dw, dh, INK, z);

  // Double or single wood panel leaf
  const gap = o.halfOpen ? 10 : 0;
  if (o.double) {
    const lw = (dw >> 1) - 1;
    paintSlab(pb, shapeRect(x + 1, y + 1, lw - (gap >> 1), dh - 2), ramp, o.body ?? 2, {
      z: z - 0.001, bevel: 1, patternKind: 'boards', cell: [5, 22], occ: 0, seed: seed + 3,
    });
    paintSlab(pb, shapeRect(x + lw + 2 + (gap >> 1), y + 1, lw - (gap >> 1), dh - 2), ramp, o.body ?? 2, {
      z: z - 0.001, bevel: 1, patternKind: 'boards', cell: [5, 22], occ: 0, seed: seed + 4,
    });
    // Vertical seam & dark recessed lower kickboards
    putBox(pb, x + lw + 1, y + 1, 1, dh - 2, INK, z - 0.003);
    putBox(pb, x + 4, y + dh - 22, lw - 6, 16, ramp[1], z - 0.002);
    putBox(pb, x + lw + 5, y + dh - 22, lw - 6, 16, ramp[1], z - 0.002);
  } else {
    paintSlab(pb, shapeRect(x + 1, y + 1, dw - 2 - gap, dh - 2), ramp, o.body ?? 2, {
      z: z - 0.001, bevel: 1, patternKind: 'boards', cell: [6, 20], occ: 0, seed: seed + 3,
    });
    putBox(pb, x + 5, y + dh - 22, dw - 10 - gap, 16, ramp[1], z - 0.002);
  }

  // Optional transom fanlight above door (classic 1990s northern shopfront)
  if (o.transom) {
    putBox(pb, x + 2, y + 3, dw - 4, 11, o.glassCol ?? COAL[1], z - 0.003, 0, 0, 0, 0, MAT_GLASS);
    for (let mx = x + 9; mx < x + dw - 4; mx += 8) {
      putBox(pb, mx, y + 3, 1, 11, ramp[2], z - 0.004);
    }
    putBox(pb, x + 2, y + 14, dw - 4, 2, ramp[1], z - 0.004);
  }

  // Optional upper glass panes inside door leaf
  if (o.glassPane) {
    const pw = Math.max(8, dw - 12);
    putBox(pb, x + 6, y + 19, pw, 16, o.glassCol ?? SKY[1], z - 0.003, 0, 0, 0, 0, MAT_GLASS);
    putBox(pb, x + (dw >> 1), y + 19, 1, 16, ramp[2], z - 0.004);
    putBox(pb, x + 6, y + 27, pw, 1, ramp[2], z - 0.004);
    // Faint frost diagonal streak
    drawSeg(pb, x + 8, y + 32, x + 13, y + 21, TILE[4], z - 0.004, 1);
  }

  // Optional yellowed newspaper seal strips (sharpener shop!)
  if (o.newspaperSeal) {
    for (let sy = y + 4; sy < y + dh - 4; sy += 9) {
      putBox(pb, x - 2, sy, 4, 6, PAPER[3], z - 0.005);
      putBox(pb, x + dw - 2, sy + 2, 4, 6, PAPER[2], z - 0.005);
      putBox(pb, x + (dw >> 1) - 1, sy + 1, 3, 7, PAPER[3], z - 0.005);
    }
    putBox(pb, x + 3, y + 1, dw - 6, 3, PAPER[2], z - 0.005);
  }

  // Iron latch / handle / padlock loop
  if (o.bolted) {
    paintSlab(pb, shapeRect(x + 4, y + (dh >> 1) - 2, dw - 8, 4), STEEL, 2, { z: z - 0.006, bevel: 1, light: MAT_METAL });
    putBox(pb, x + (dw >> 1) - 2, y + (dh >> 1) + 2, 4, 5, COAL[1], z - 0.007);
  } else {
    putBox(pb, x + (o.double ? (dw >> 1) - 4 : dw - 7), y + (dh >> 1) + 1, 3, 7, STEEL[4], z - 0.005);
    if (o.double) putBox(pb, x + (dw >> 1) + 2, y + (dh >> 1) + 1, 3, 7, STEEL[4], z - 0.005);
  }

  // Worn stone threshold step + thin snow dusting on corners
  paintSlab(pb, shapeRect(x - 5, baseY - 3, dw + 10, 4), STONE, 3, { z: z - 0.004, bevel: 1, seed: seed + 9 });
  if (o.snowStep !== false) {
    putBox(pb, x - 5, baseY - 4, 7, 2, ASH[5], z - 0.005);
    putBox(pb, x + dw - 2, baseY - 4, 7, 2, ASH[5], z - 0.005);
  }
}

/** Paint a classic 5-plane winter northern pre-dawn exterior backdrop. */
function makeWinterExteriorBackdrop(seedBase, opts = {}) {
  const isRiver = Boolean(opts.river);
  const cranes = opts.cranes !== false;
  const factory = opts.factory !== false;
  const nearPoles = opts.nearPoles !== false;
  const farMist = [SKY[4], SKY[3], SKY[2], SKY[5]];

  return [
    {
      name: 'sky',
      paint(ctx) {
        const S = ctx.layers.sky.brush({ z: Z.SKY, occ: 0 });
        skyGradient(S, 0, 0, S.w, S.h, [SKY[0], SKY[1], SKY[2], SKY[3], SKY[5], SKY[6]], {
          seam: 5, warp: 4, seed: seedBase + 1,
        });
        // Subtle pale pre-dawn light slit near horizon for dramatic silhouette separation
        for (let y = 112; y < 156; y += 2) {
          const d = Math.abs(y - 134) / 22;
          if (d < 0.7) putBox(S, 0, y, S.w, 2, d < 0.35 ? SKY[6] : SKY[5], Z.SKY);
        }
        const P = new Plate(S.w, S.h);
        cloudField(P, {
          top: 8, bottom: 102, cover: 0.56, cell: [88, 16],
          tones: { shade: 1, body: 2, lit: 3, rim: 4 },
          light: [-0.7, -0.5], seed: seedBase + 2,
        });
        P.flush(S, [SKY[1], SKY[2], SKY[4], SKY[6]]);
      },
    },
    {
      name: 'bg5',
      paint(ctx) {
        const L = ctx.layers.bg5;
        const P = new Plate(L.w, L.h);
        ridgeline(P, { base: isRiver ? 0.56 : 0.62, amp: 0.045, freq: 0.005, tone: 1, lit: 2, seed: seedBase + 10 });
        P.flush(L.brush({ z: 0.92, occ: 0 }), farMist);
        if (factory) {
          // Distant industrial smokestacks & drifted coal-smoke plumes
          for (const fx of [0.16, 0.44, 0.78]) {
            const cx = Math.round(L.w * fx);
            putBox(L, cx, 78, 5, 92, SKY[3], 0.918);
            putBox(L, cx - 1, 76, 7, 3, SKY[3], 0.918);
            // Slanted pale steam ribbon drifting right
            for (let s = 0; s < 14; s++) {
              putBox(L, cx + 3 + s * 3, 73 - Math.round(s * 0.9), 4 + (s >> 1), 3, SKY[5], 0.919);
            }
          }
        }
      },
    },
    {
      name: 'bg4',
      paint(ctx) {
        const L = ctx.layers.bg4;
        const P = new Plate(L.w, L.h);
        skyline(P, {
          base: isRiver ? 0.61 : 0.74,
          tone: 1, edge: 2,
          minW: isRiver ? 26 : 30,
          maxW: isRiver ? 54 : 62,
          minH: isRiver ? 18 : 42,
          maxH: isRiver ? 44 : 88,
          gap: isRiver ? 0.55 : 0.28,
          seed: seedBase + 20,
        });
        P.flush(L.brush({ z: 0.86, occ: 0 }), FAR);
        // Tiny dim dark window grids on distant 1990s panel blocks (筒子楼)
        if (!isRiver) {
          for (let wx = 12; wx < L.w - 12; wx += 22) {
            if (hash2(wx, 1, seedBase + 21) < 0.35) continue;
            const topY = 114 + Math.round(hash2(wx, 2, seedBase + 21) * 32);
            for (let wy = topY; wy < 176; wy += 9) {
              putBox(L, wx, wy, 3, 4, FAR[0], 0.858);
              putBox(L, wx + 6, wy, 3, 4, FAR[0], 0.858);
            }
          }
        }
      },
    },
    {
      name: 'bg3',
      paint(ctx) {
        const L = ctx.layers.bg3;
        if (cranes) {
          L.brush({ z: 0.80, occ: 0 });
          const cSpots = isRiver ? [0.22] : [0.22, 0.58, 0.84];
          for (let i = 0; i < cSpots.length; i++) {
            const cx = Math.round(L.w * cSpots[i]);
            const topY = 30 + (i % 2) * 16;
            buildTruss(L, cx, 178, cx, topY, 6, { ramp: FAR, bay: 8, pattern: 'x' });
            buildTruss(L, cx - 32, topY + 7, cx + 66, topY + 7, 4, { ramp: FAR, bay: 8, pattern: 'x' });
            // Counterweight block & hanging crane hook cable
            putBox(L, cx - 30, topY + 10, 10, 7, FAR[0], 0.798);
            cable(L, cx + 44, topY + 10, cx + 44, topY + 54, { color: FAR[0], sag: 0, z: 0.798 });
            cable(L, cx, topY, cx + 56, topY + 6, { color: FAR[1], sag: 0, z: 0.798 });
            cable(L, cx, topY, cx - 28, topY + 6, { color: FAR[1], sag: 0, z: 0.798 });
          }
        }
        // Classic riveted northern water tower silhouette
        if (!isRiver) {
          const tx = Math.round(L.w * 0.40);
          putBox(L, tx - 8, 92, 16, 14, MID[1], 0.80);
          paintMass(L, shapePoly([tx - 10, 92, tx, 84, tx + 10, 92]), MID, 0, { z: 0.799, edge: false, round: 2 });
          putBox(L, tx - 4, 106, 8, 70, MID[1], 0.80);
        }
      },
    },
    {
      name: 'bg2',
      paint(ctx) {
        const L = ctx.layers.bg2;
        if (isRiver) {
          // Far misty opposite-bank dike & distant bare willow row (keeps river wide & desolate!)
          const shoreY = 136;
          putBox(L, 0, shoreY, L.w, 12, MID[2], 0.74);
          putBox(L, 0, shoreY, L.w, 2, ASH[4], 0.738);
          for (let tx = 28; tx < L.w - 20; tx += 52) {
            if (hash2(tx, 1, seedBase + 32) < 0.28) continue;
            paintBareTree(L, tx, shoreY + 1, 22 + Math.round(hash2(tx, 2, seedBase + 32) * 18), MID[1], ASH[4], 0.735, seedBase + tx);
          }
          return;
        }
        const P = new Plate(L.w, L.h);
        skyline(P, {
          base: 0.85, tone: 1, edge: 2,
          minW: 40, maxW: 84, minH: 40, maxH: 88, gap: 0.24, seed: seedBase + 30,
        });
        P.flush(L.brush({ z: 0.74, occ: 0 }), MID);
        // Pitched snow-edged gable hints & squat chimneys
        for (let gx = 20; gx < L.w - 40; gx += 68) {
          const gy = 132 + Math.round(hash2(gx, 3, seedBase + 31) * 26);
          putBox(L, gx + 12, gy - 12, 6, 14, MID[0], 0.738);
          putBox(L, gx, gy, 44, 2, ASH[3], 0.736);
        }
      },
    },
    {
      name: 'bg1',
      paint(ctx) {
        const L = ctx.layers.bg1;
        // Bare northern winter poplars rising behind alley roofs
        const step = isRiver ? 110 : 94;
        const limitW = isRiver ? Math.round(L.w * 0.62) : L.w;
        for (let tx = 36; tx < limitW - 18; tx += step) {
          const jitter = Math.round((hash2(tx, 1, seedBase + 41) - 0.5) * 32);
          const th = 72 + Math.round(hash2(tx, 2, seedBase + 41) * 44);
          paintBareTree(L, tx + jitter, 198, th, STONE[1], ASH[4], 0.68, seedBase + tx);
        }
        if (nearPoles) {
          const pxs = [];
          for (let px = 64; px < limitW; px += 188) {
            pxs.push(px);
            putBox(L, px, 64, 4, 140, STONE[1], 0.678);
            putBox(L, px - 10, 74, 24, 2, STONE[0], 0.676);
            putBox(L, px - 8, 84, 20, 2, STONE[0], 0.676);
            // Tiny white ceramic insulators
            for (const ix of [-8, 0, 8]) putBox(L, px + ix, 72, 2, 2, ASH[5], 0.675);
          }
          for (let i = 0; i < pxs.length - 1; i++) {
            cable(L, pxs[i] - 8, 74, pxs[i + 1] - 8, 74, { color: STONE[1], sag: 12, z: 0.677 });
            cable(L, pxs[i] + 8, 84, pxs[i + 1] + 8, 84, { color: STONE[2], sag: 16, z: 0.677 });
          }
        }
      },
    },
    {
      name: 'fore',
      paint(ctx) {
        const F = ctx.layers.fore;
        // Restrained bottom-edge frosted snow-berm hints (never blocks walkable ground at y=228!)
        for (let fx = 0; fx < F.w; fx += 140) {
          const bw = 46 + Math.round(hash2(fx, 1, seedBase + 90) * 52);
          const bh = 5 + Math.round(hash2(fx, 2, seedBase + 90) * 5);
          paintMass(F, shapePoly([fx, H, fx + 8, H - bh, fx + bw - 8, H - bh + 1, fx + bw, H]), COAL, 0, {
            z: Z.FORE, round: 2, amp: 0.9, seed: seedBase + fx,
          });
          putBox(F, fx + 9, H - bh, Math.max(6, bw - 18), 1, STONE[3], Z.FORE - 0.001);
        }
        // Upper corner sagging winter wire silhouettes for depth framing
        if (!isRiver) {
          cable(F, 0, 12, 130, 0, { color: INK, sag: 9, z: Z.FORE });
          cable(F, F.w - 150, 0, F.w, 14, { color: INK, sag: 10, z: Z.FORE });
        }
      },
    },
  ];
}

/** Shared high-craft wet cobblestone, trampled snow curb, wheel ruts & mirror puddles. */
function paintSlushStreetRoad(P, totalW, seed, opts = {}) {
  // Raised icy granite curb separating building plinth from road
  paintSlab(P, shapeRect(0, ROOM_GROUND - 7, totalW, 5), STONE, 3, {
    z: Z.SURFACE + 0.002, bevel: 1, patternKind: 'courses', cell: [26, 5], occ: 255, seed: seed + 1,
  });
  for (let x = 0; x < totalW; x += 26) {
    putBox(P, x, ROOM_GROUND - 7, 1, 5, COAL[1], Z.SURFACE + 0.001);
    if (hash2(x, 2, seed) > 0.35) {
      putBox(P, x + 2, ROOM_GROUND - 8, 12 + Math.round(hash2(x, 3, seed) * 11), 2, ASH[5], Z.SURFACE);
    }
  }

  // Perspective cobblestone / broken asphalt road bed
  const roadShape = shapeRect(0, ROOM_GROUND - 2, totalW, H - ROOM_GROUND + 2);
  paintSurface(P, roadShape, formPlane({
    origin: [totalW / 2, H], horizon: 128, vanish: totalW / 2, pitch: 66,
  }), {
    ramp: STONE,
    body: 2,
    pattern: patternSum(
      patternOf('courses', { cell: [18, 7], jitter: 0.35, seed }),
      patternOf('grain', { cell: 9, seed: seed + 5 }),
    ),
    wear: 0.48,
    vary: 0.32,
    occ: 255,
    light: MAT_ROAD,
    seed,
  }, { z: Z.SURFACE });

  // Twin muddy vehicle tire ruts running along the alley
  if (opts.ruts !== false) {
    for (const ry of [ROOM_GROUND + 10, ROOM_GROUND + 21]) {
      for (let x = 0; x < totalW; x += 3) {
        const wob = Math.round(Math.sin(x * 0.015 + seed) * 1.4);
        const h = hash2(x, ry, seed);
        if (h < 0.78) {
          putBox(P, x, ry + wob, 3, 2, h < 0.4 ? COAL[0] : COAL[1], Z.SURFACE - 0.002, 0, 0, 0, -0.85, MAT_PUDDLE);
        }
        if (h > 0.58) {
          putBox(P, x, ry + wob - 1, 2, 1, ASH[4], Z.SURFACE - 0.003);
        }
      }
    }
  }

  // Dirty trampled snowdrifts against curb + crisp dark glossy meltwater puddles
  for (let x = 0; x < totalW; x += 4) {
    const h = hash2(x, 7, seed);
    if (h > 0.64) {
      const sw = 8 + Math.round(hash2(x, 8, seed) * 16);
      const sh = 2 + Math.round(hash2(x, 9, seed) * 3);
      putBox(P, x, ROOM_GROUND - 3, sw, sh, ASH[5], Z.SURFACE - 0.003, 0, 0, 0, -0.8, MAT_SNOW);
      putBox(P, x + 1, ROOM_GROUND - 1, sw - 2, 1, STONE[3], Z.SURFACE - 0.002);
    }
    if (hash2(x, 12, seed) < 0.14) {
      const pw = 18 + Math.round(hash2(x, 13, seed) * 28);
      const ph = 4 + Math.round(hash2(x, 14, seed) * 5);
      const py = ROOM_GROUND + 5 + Math.round(hash2(x, 15, seed) * 20);
      const puddle = shapeBlob(x + pw / 2, py, pw / 2, ph / 2, { amp: 0.25, lobes: 5, seed: seed + x });
      paintSurface(P, puddle, formFlat(), {
        ramp: COAL, body: 1, light: MAT_PUDDLE,
      }, { z: Z.SURFACE - 0.004 });
      // Crisp bright ice rim around puddle edge for B&W pop
      putBox(P, x + 3, py - (ph >> 1), Math.max(4, pw - 8), 1, ASH[4], Z.SURFACE - 0.004);
    }
  }
}

/** Paint a parked 1990s white Changan/Songhuajiang boxy welfare-home minivan. */
function paintWhiteMinivan(pb, x, baseY, seed = 200) {
  const z = Z.PROP - 0.008;
  // Grounded deep undercarriage shadow
  putBox(pb, x + 2, baseY - 3, 74, 5, INK, Z.SURFACE - 0.005);
  // Boxy van body (bright white/silver reads vividly against dark empty alley in B&W!)
  paintSlab(pb, shapePoly([
    x + 2, baseY - 37,
    x + 64, baseY - 37,
    x + 74, baseY - 24,
    x + 76, baseY - 9,
    x + 2, baseY - 9,
  ]), TILE, 5, { z, bevel: 2, occ: OCC_CAST, light: MAT_METAL, seed });
  // Lower dark mud-splatter rocker strip & blue-grey waist stripe (1990s institutional van)
  putBox(pb, x + 2, baseY - 14, 73, 4, STONE[2], z - 0.002);
  putBox(pb, x + 3, baseY - 21, 69, 2, BARBER_BLUE[2], z - 0.002);
  // Roof snow cap + drip gutter
  paintMass(pb, shapePoly([x + 3, baseY - 40, x + 62, baseY - 40, x + 65, baseY - 36, x + 2, baseY - 36]), ASH, 5, {
    z: z - 0.004, round: 2, light: MAT_SNOW, seed: seed + 1,
  });
  // Side glass windows & windshield (dark reflective with frosted edge)
  const wins = [[6, 15], [24, 16], [43, 14]];
  for (const [wx, ww] of wins) {
    putBox(pb, x + wx, baseY - 34, ww, 11, COAL[1], z - 0.003, 0, 0, 0, 0, MAT_GLASS);
    drawSeg(pb, x + wx + 2, baseY - 25, x + wx + 6, baseY - 32, TILE[4], z - 0.004, 1);
  }
  // Windshield angled right
  paintMass(pb, shapePoly([x + 60, baseY - 34, x + 66, baseY - 34, x + 72, baseY - 23, x + 60, baseY - 23]), COAL, 1, {
    z: z - 0.024, edge: false, round: 1, light: MAT_GLASS,
  });
  // Sliding door vertical tracks & chrome door handles
  putBox(pb, x + 22, baseY - 35, 1, 24, STONE[2], z - 0.004);
  putBox(pb, x + 41, baseY - 35, 1, 24, STONE[2], z - 0.004);
  putBox(pb, x + 58, baseY - 35, 1, 24, STONE[2], z - 0.004);
  putBox(pb, x + 37, baseY - 19, 3, 1, COAL[0], z - 0.004);
  putBox(pb, x + 59, baseY - 19, 3, 1, COAL[0], z - 0.004);
  // Headlight facing right (matches main.js point lights at x=348, 438, 528, y=206!)
  putBox(pb, x + 72, baseY - 21, 4, 6, LAMP[4], z - 0.006, 0, 118);
  putBox(pb, x + 73, baseY - 12, 4, 3, COAL[0], z - 0.005); // front bumper
  putBox(pb, x + 1, baseY - 19, 2, 7, BLOOD[4], z - 0.005); // rear taillight
  putBox(pb, x + 0, baseY - 12, 3, 3, COAL[0], z - 0.005); // rear bumper
  // Wheels with wheel wells & steel hubcaps
  for (const wx of [15, 59]) {
    putBox(pb, x + wx - 6, baseY - 13, 14, 7, INK, z - 0.003);
    paintRound(pb, 'sphere', [x + wx - 5, baseY - 12, 12, 12], COAL, 0, { z: z - 0.005 });
    paintRound(pb, 'sphere', [x + wx - 2, baseY - 9, 6, 6], STEEL, 3, { z: z - 0.007 });
    // Snow packed inside tread
    putBox(pb, x + wx - 3, baseY - 1, 7, 1, ASH[4], z - 0.008);
  }
}

// ============================================================================
// SCENE 1: 地下物证室 / 档案室 (Archive / Evidence Vault — 560×270)
// ============================================================================
export function makeArchiveStages() {
  const SW = SCENE_SIZES.archive[0]; // 560
  return [
    {
      name: 'archive_room',
      paint(ctx) {
        const P = ctx.layers.surface;
        buildInteriorShell(P, {
          w: SW, h: H,
          back: [76, 44, SW - 64, 212],
          vp: [274, 126],
          wallRamp: FLUOR, wallBody: 2, wallPattern: 'courses', wallCell: [26, 13],
          floorRamp: COAL, floorBody: 2, floorPattern: 'tiles', floorCell: [24, 22],
          floorLight: MAT_TILE,
          ceilRamp: COAL, ceilBody: 1,
          stainRamp: FLUOR, beamRamp: STONE,
          frameW: 20, topFrameH: 12,
          seed: 101,
        });

        // Lower dark damp concrete wainscot dado stripe (classic 1990s precinct basement)
        paintSlab(P, shapeRect(76, 134, SW - 140, 78), STONE, 1, {
          z: Z.WALL - 0.002, bevel: 0, patternKind: 'grain', cell: 10, wear: 0.42, seed: 102,
        });
        putBox(P, 76, 133, SW - 140, 2, FLUOR[3], Z.WALL - 0.003);

        // High barred basement frosted ventilation window (left-center upper wall)
        putBox(P, 152, 54, 48, 20, COAL[0], Z.WALL - 0.005);
        putBox(P, 155, 57, 42, 14, SKY[3], Z.WALL - 0.006, 0, 26, 0, 0, MAT_GLASS);
        for (let bx = 162; bx < 194; bx += 8) putBox(P, bx, 55, 2, 18, COAL[0], Z.WALL - 0.008);

        // Overhead rusted basement steam pipes, brackets & shutoff valve wheel
        paintRound(P, 'cylinderX', [24, 28, SW - 48, 7], STONE, 2, { z: Z.PROP - 0.01, seed: 103 });
        paintRound(P, 'cylinderX', [40, 38, SW - 80, 4], COAL, 2, { z: Z.PROP - 0.008, seed: 104 });
        for (let bx = 92; bx < SW - 80; bx += 96) {
          putBox(P, bx, 12, 3, 29, COAL[1], Z.PROP - 0.012);
        }
        paintRound(P, 'sphere', [144, 31, 11, 11], BLOOD, 2, { z: Z.PROP - 0.015 });
        putBox(P, 148, 35, 3, 3, STEEL[4], Z.PROP - 0.016);

        // Chain-hung twin-tube cold fluorescent fixture centered at x=274 (matches main.js light!)
        cable(P, 218, 12, 218, 25, { color: COAL[3], sag: 0, z: Z.PROP - 0.01 });
        cable(P, 330, 12, 330, 25, { color: COAL[3], sag: 0, z: Z.PROP - 0.01 });
        paintSlab(P, shapeRect(204, 24, 140, 7), STEEL, 2, { z: Z.PROP - 0.014, bevel: 2, occ: OCC_COVER, light: MAT_METAL });
        putBox(P, 210, 30, 128, 4, FLUOR[5], Z.PROP - 0.018, 0, 126);

        // Left wall (x=42..76): Breaker box, conduit, vertical steam pipe & pressure gauge (x=72)
        paintSlab(P, shapeRect(38, 92, 24, 36), STEEL, 2, { z: Z.PROP - 0.006, bevel: 2, light: MAT_METAL, seed: 105 });
        putBox(P, 42, 98, 16, 20, COAL[2], Z.PROP - 0.007);
        putBox(P, 45, 102, 4, 3, BLOOD[4], Z.PROP - 0.009, 0, 78);
        putBox(P, 50, 44, 2, 48, COAL[2], Z.PROP - 0.005);
        paintRound(P, 'cylinder', [69, 42, 6, 174], STONE, 2, { z: Z.WALL - 0.01, seed: 106 });
        paintRound(P, 'sphere', [66, 116, 12, 12], TILE, 4, { z: Z.WALL - 0.014 });
        drawSeg(P, 72, 122, 75, 118, BLOOD[4], Z.WALL - 0.016, 1);

        // Left-back framed precinct notice board & faded "公安" seal wall panel behind desk
        paintSlab(P, shapeRect(236, 62, 76, 46), WOOD, 2, { z: Z.WALL - 0.008, bevel: 2, seed: 107 });
        putBox(P, 240, 66, 68, 38, STONE[2], Z.WALL - 0.009);
        // Pinned curling paper notices & red-string clue pin hint
        putBox(P, 244, 70, 14, 17, PAPER[3], Z.WALL - 0.011);
        putBox(P, 261, 72, 18, 14, PAPER[2], Z.WALL - 0.011);
        putBox(P, 283, 69, 20, 22, PAPER[4], Z.WALL - 0.011);
        putBox(P, 247, 90, 22, 11, PAPER[2], Z.WALL - 0.011);
        for (let ly = 73; ly < 84; ly += 3) putBox(P, 246, ly, 10, 1, COAL[2], Z.WALL - 0.012);
        for (let ly = 73; ly < 88; ly += 3) putBox(P, 286, ly, 14, 1, COAL[2], Z.WALL - 0.012);
        paintGlyphWord(P, '公安', 262, 75, COAL[1], Z.WALL - 0.012, 9, 108, 0.12);

        // Wall clock stopped at 07:52 (x=422, y=72 — demolition at 08:00!)
        paintRound(P, 'sphere', [411, 61, 22, 22], COAL, 1, { z: Z.WALL - 0.012 });
        paintRound(P, 'sphere', [413, 63, 18, 18], TILE, 5, { z: Z.WALL - 0.014 });
        // Hour ticks (12, 3, 6, 9)
        putBox(P, 422, 64, 1, 2, INK, Z.WALL - 0.016);
        putBox(P, 429, 72, 2, 1, INK, Z.WALL - 0.016);
        putBox(P, 422, 79, 1, 2, INK, Z.WALL - 0.016);
        putBox(P, 414, 72, 2, 1, INK, Z.WALL - 0.016);
        // Hands: ~07:52 (hour toward 8 bottom-left, minute near 10:24 upper-left)
        drawSeg(P, 422, 72, 417, 74, INK, Z.WALL - 0.017, 2);
        drawSeg(P, 422, 72, 416, 68, INK, Z.WALL - 0.017, 1);

        // Tall numbered beveled steel evidence lockers (left bay + 3 right bays x=378..516)
        const cabXs = [108, 378, 424, 470];
        for (let idx = 0; idx < cabXs.length; idx++) {
          const cx = cabXs[idx];
          const topY = idx === 1 ? 92 : 66; // leave clear wall above bay 1 for the 07:52 clock at x=422, y=72!
          const ch = 212 - topY;
          paintSlab(P, shapeRect(cx, topY, 42, ch), COAL, 2, {
            z: Z.WALL - 0.012, bevel: 2, occ: 0, light: MAT_METAL, seed: 110 + idx,
          });
          for (let dy = topY + 8; dy < 200; dy += 24) {
            paintSlab(P, shapeRect(cx + 4, dy, 34, 20), COAL, 3, {
              z: Z.WALL - 0.015, bevel: 1, profile: 'groove', seed: 120 + dy + idx,
            });
            putBox(P, cx + 15, dy + 4, 12, 3, PAPER[3], Z.WALL - 0.018);
            putBox(P, cx + 17, dy + 11, 8, 2, STEEL[4], Z.WALL - 0.018);
          }
          // Stacked archive cardboard boxes on top of cabinets (except under clock)
          if (idx !== 1) {
            paintSlab(P, shapeRect(cx + 3, topY - 13, 24, 13), PAPER, 1, { z: Z.WALL - 0.014, bevel: 1, seed: 140 + idx });
            putBox(P, cx + 4, topY - 10, 22, 2, PAPER[3], Z.WALL - 0.016);
            if (idx === 2) {
              paintSlab(P, shapeRect(cx + 12, topY - 23, 22, 10), PAPER, 2, { z: Z.WALL - 0.015, bevel: 1, seed: 146 });
            }
          }
        }

        // ★ Hotspot: 旧卷宗堆 (arc_files @ x=118, y=196) — wire basket + leaning tied dossier towers
        paintSlab(P, shapeRect(96, 188, 28, 34), STEEL, 2, {
          z: Z.PROP - 0.008, bevel: 2, patternKind: 'weave', cell: 4, occ: OCC_CAST, light: MAT_METAL, seed: 150,
        });
        // Crumpled protruding reports in basket
        paintSlab(P, shapePoly([99, 179, 119, 182, 117, 191, 97, 189]), PAPER, 3, { z: Z.PROP - 0.010, bevel: 1 });
        // Tall crooked stack of yellowing manila case folders tied with string
        const stackY = [214, 206, 198, 190, 183, 176];
        for (let i = 0; i < stackY.length; i++) {
          const ox = Math.round(Math.sin(i * 1.9) * 3);
          const col = i % 2 === 0 ? 2 : 3;
          paintSlab(P, shapeRect(114 + ox, stackY[i], 30, 8), PAPER, col, {
            z: Z.PROP - 0.011 - i * 0.0005, bevel: 1, occ: OCC_CAST, seed: 151 + i,
          });
          putBox(P, 126 + ox, stackY[i], 2, 8, WOOD[2], Z.PROP - 0.015); // twine
          if (i % 2 === 1) putBox(P, 141 + ox, stackY[i] + 2, 4, 2, BLOOD[3], Z.PROP - 0.015); // red tab
        }

        // Steel interrogation chair silhouette behind desk (interrogator draws at x=272, y=176, Z.PROP + 0.004)
        paintSlab(P, shapeRect(256, 146, 32, 18), COAL, 1, { z: Z.PROP + 0.008, bevel: 1 });

        // Heavy scarred steel interrogation / evidence desk (x=196..350, tabletop y=160..171)
        // Z MUST be < Z.PROP + 0.004 (occludes seated interrogator's waist) AND > Z.PROP - 0.022 (under S_PROP_LIVE photos/watch/stamp!)
        paintSlab(P, shapeRect(198, 170, 148, 52), COAL, 1, {
          z: Z.PROP - 0.008, bevel: 2, occ: OCC_CAST, light: MAT_METAL, seed: 160,
        });
        // Left & right recessed drawer pedestals with chrome pulls
        for (const px of [203, 315]) {
          for (let py = 175; py <= 207; py += 16) {
            paintSlab(P, shapeRect(px, py, 28, 13), COAL, 2, { z: Z.PROP - 0.010, bevel: 1, profile: 'groove' });
            putBox(P, px + 10, py + 5, 8, 2, STEEL[4], Z.PROP - 0.012);
          }
        }
        // Center knee-well shadow
        putBox(P, 236, 174, 74, 46, INK, Z.PROP - 0.009);
        // Desk beveled top slab (slight perspective lip)
        paintSlab(P, shapePoly([192, 159, 354, 159, 350, 171, 196, 171]), STEEL, 2, {
          z: Z.PROP - 0.012, bevel: 2, occ: OCC_COVER, light: MAT_METAL, seed: 161,
        });
        // Open case dossier folder on desk (leaves x=248..303 flat for live photos & x=294 for watch!)
        paintSlab(P, shapePoly([244, 160, 308, 160, 311, 168, 241, 168]), PAPER, 2, {
          z: Z.PROP - 0.014, bevel: 1,
        });
        // Red inkpad & wooden seal near left edge (x=210, y=163)
        putBox(P, 200, 161, 8, 5, COAL[0], Z.PROP - 0.014);
        putBox(P, 201, 162, 6, 3, BLOOD[4], Z.PROP - 0.015);
        // Enamel thermos mug & ashtray
        paintRound(P, 'cylinder', [308, 152, 8, 9], TILE, 4, { z: Z.PROP - 0.015 });
        putBox(P, 309, 154, 6, 2, BLOOD[3], Z.PROP - 0.016);

        // ★ Hotspot: 老式打字机 (arc_typewriter @ x=222, y=158) — heavy cast-iron carriage typewriter w/ crisp white sheet!
        paintSlab(P, shapeRect(212, 153, 22, 10), COAL, 0, { z: Z.PROP - 0.015, bevel: 1, light: MAT_METAL });
        paintSlab(P, shapeRect(210, 149, 26, 4), STEEL, 3, { z: Z.PROP - 0.016, bevel: 1 }); // roller carriage
        putBox(P, 206, 148, 4, 2, STEEL[5], Z.PROP - 0.017); // return lever
        putBox(P, 216, 140, 14, 10, PAPER[4], Z.PROP - 0.016); // rolled white paper sheet!
        putBox(P, 218, 143, 9, 1, COAL[1], Z.PROP - 0.017);
        putBox(P, 218, 146, 6, 1, COAL[1], Z.PROP - 0.017);
        // Tiny chrome key dots
        for (let kx = 214; kx < 232; kx += 3) {
          putBox(P, kx, 158, 2, 1, TILE[5], Z.PROP - 0.017);
          putBox(P, kx + 1, 160, 2, 1, TILE[4], Z.PROP - 0.017);
        }

        // Open wooden evidence crate on right end of desk (x=318..348) holding hints of the 3 tools
        paintSlab(P, shapeRect(318, 149, 30, 14), WOOD, 2, {
          z: Z.PROP - 0.014, bevel: 1, patternKind: 'boards', cell: [14, 5], seed: 165,
        });
        putBox(P, 321, 145, 9, 5, STONE[4], Z.PROP - 0.015); // whetstone corner
        putBox(P, 331, 144, 8, 6, COAL[2], Z.PROP - 0.015);  // coal stove rim
        putBox(P, 340, 146, 5, 4, ASH[5], Z.PROP - 0.015);   // cloth/razor wrap

        // Subtle overhead fluorescent reflections on damp basement concrete floor
        paintSurface(P, shapeEllipse(274, 236, 98, 14), formFlat(), {
          ramp: FLUOR, body: 2, light: MAT_PUDDLE,
        }, { z: Z.SURFACE + 0.002 });

        finishLayerAO(P, 6);
        finishPlanarReflection(P, 214, { gain: 0.42, stretch: 1.15 });
      },
    },
  ];
}

// ============================================================================
// SCENE 2: 拆迁街口 (Demolition Alley Entrance — 960×270)
// ============================================================================
export function makeStreetGateStages() {
  const SW = SCENE_SIZES.street_gate[0]; // 960
  return [
    ...makeWinterExteriorBackdrop(200, { cranes: true, factory: true, nearPoles: true }),
    {
      name: 'street_gate_main',
      paint(ctx) {
        const P = ctx.layers.surface;
        paintSlushStreetRoad(P, SW, 210);

        // ---- Left air-wall (x=0..72): Heavy white winter demolition fog & knocked-down barricade ----
        paintSoftFogBank(P, 0, 92, 48, ROOM_GROUND + 6, true, Z.WALL - 0.002, 209);
        // Striped demolition sawhorse barrier emerging from fog at x=54
        paintSlab(P, shapeRect(34, 198, 38, 7), BULLDOZER, 2, { z: Z.PROP - 0.006, bevel: 1 });
        for (let sx = 36; sx < 68; sx += 9) putBox(P, sx, 198, 4, 7, COAL[0], Z.PROP - 0.007);
        drawSeg(P, 38, 205, 34, ROOM_GROUND - 2, WOOD[2], Z.PROP - 0.005, 2);
        drawSeg(P, 66, 205, 70, ROOM_GROUND - 2, WOOD[2], Z.PROP - 0.005, 2);

        // Background low brick demolition wall running behind bulldozer & minivans (x=68..556)
        wallCourse(P, 68, 148, 488, ROOM_GROUND - 152, {
          ramp: BRICK, body: 2, courses: 'block', pitch: 6, vary: 0.38, seed: 212,
        });
        // Broken jagged wall breaches exposing distant rubble heaps
        for (const [bx, bw, bh] of [[116, 48, 24], [308, 64, 28], [462, 54, 20]]) {
          paintMass(P, shapePoly([bx, 146, bx + bw, 146, bx + bw - 8, 146 + bh, bx + 10, 146 + bh - 4]), SKY, 4, {
            z: Z.WALL + 0.002, round: 2, seed: 213 + bx,
          });
        }
        // Snow crest along intact wall top
        paintSnowEave(P, 68, 145, 488, 5, Z.WALL - 0.004, 215, 0);
        // Rubble & broken brick mound beside bulldozer blade (x=222..268)
        paintMass(P, shapePoly([218, ROOM_GROUND - 4, 232, 202, 250, 196, 266, 208, 274, ROOM_GROUND - 4]), STONE, 2, {
          z: Z.PROP - 0.002, round: 4, occ: OCC_CAST, seed: 216,
        });
        paintMass(P, shapePoly([228, 202, 248, 195, 262, 205, 236, 208]), ASH, 5, {
          z: Z.PROP - 0.004, round: 2, light: MAT_SNOW, seed: 217,
        });

        // ★ Hotspot: 停在街口的推土机 (gate_dozer @ x=156, y=182; exhaust chimney @ x=186, y=126!)
        // Grounded deep shadow
        putBox(P, 88, ROOM_GROUND - 4, 134, 6, INK, Z.SURFACE - 0.005);
        // Heavy steel caterpillar track assembly
        paintSlab(P, shapePoly([92, 200, 198, 200, 204, 212, 196, 224, 94, 224, 86, 212]), COAL, 0, {
          z: Z.PROP - 0.009, bevel: 2, occ: OCC_CAST, light: MAT_METAL, seed: 220,
        });
        for (let wx = 100; wx <= 190; wx += 18) {
          paintRound(P, 'sphere', [wx - 6, 206, 13, 13], STONE, 2, { z: Z.PROP - 0.011 });
          putBox(P, wx - 2, 210, 4, 4, COAL[0], Z.PROP - 0.012);
        }
        for (let tx = 92; tx <= 196; tx += 6) {
          putBox(P, tx, 200, 2, 2, STEEL[4], Z.PROP - 0.011);
          putBox(P, tx, 222, 2, 2, ASH[4], Z.PROP - 0.011); // snow stuck to cleats
        }
        // Engine hood & radiator grille (facing right)
        paintSlab(P, shapeRect(146, 158, 52, 42), BULLDOZER, 2, {
          z: Z.PROP - 0.008, bevel: 2, occ: OCC_CAST, light: MAT_METAL, seed: 221,
        });
        for (let gy = 164; gy < 194; gy += 4) putBox(P, 192, gy, 5, 2, COAL[0], Z.PROP - 0.010);
        // Side louvered engine panel
        paintSlab(P, shapeRect(156, 166, 28, 22), BULLDOZER, 1, { z: Z.PROP - 0.009, bevel: 1 });
        for (let lx = 160; lx < 182; lx += 4) putBox(P, lx, 170, 2, 14, COAL[1], Z.PROP - 0.010);
        // Exhaust chimney stack at EXACT x=186, y=126 (matches main.js smoke.burst(186, 126)!)
        paintRound(P, 'cylinder', [183, 127, 6, 33], COAL, 1, { z: Z.PROP - 0.010, light: MAT_METAL });
        putBox(P, 182, 125, 8, 3, STEEL[3], Z.PROP - 0.011); // angled rain flap
        // Operator cab (x=104..152, y=132..198)
        paintSlab(P, shapeRect(102, 134, 48, 66), BULLDOZER, 2, {
          z: Z.PROP - 0.008, bevel: 2, occ: OCC_CAST, light: MAT_METAL, seed: 222,
        });
        putBox(P, 108, 140, 36, 26, COAL[1], Z.PROP - 0.010, 0, 0, 0, 0, MAT_GLASS);
        putBox(P, 125, 140, 2, 26, BULLDOZER[1], Z.PROP - 0.011);
        drawSeg(P, 111, 162, 119, 144, TILE[4], Z.PROP - 0.011, 1);
        paintSnowEave(P, 100, 130, 52, 4, Z.PROP - 0.012, 223, 0);
        // Hydraulic push arm & massive curved steel bulldozer blade facing right (x=200..226)
        drawSeg(P, 154, 192, 212, 206, STEEL[2], Z.PROP - 0.012, 5);
        drawSeg(P, 166, 176, 208, 188, STEEL[4], Z.PROP - 0.012, 3);
        paintSlab(P, shapePoly([206, 168, 224, 164, 228, 223, 206, 224, 212, 196]), STEEL, 3, {
          z: Z.PROP - 0.013, bevel: 2, occ: OCC_CAST, light: MAT_METAL, seed: 224,
        });
        // Bright scraped steel cutting edge & snow scoop on blade
        putBox(P, 224, 168, 3, 52, STEEL[5], Z.PROP - 0.014);
        paintMass(P, shapePoly([212, 210, 228, 204, 232, 224, 210, 224]), ASH, 5, {
          z: Z.PROP - 0.014, round: 2, light: MAT_SNOW, seed: 225,
        });

        // ---- Three Welfare-Home White Minivans (headlights @ x=348, 438, 528, y=206!) ----
        paintWhiteMinivan(P, 274, ROOM_GROUND - 1, 230); // headlight at 274+74 = 348!
        paintWhiteMinivan(P, 364, ROOM_GROUND - 1, 235); // headlight at 364+74 = 438!
        paintWhiteMinivan(P, 454, ROOM_GROUND - 1, 240); // headlight at 454+74 = 528!

        // ★ Hotspot: 冻在雪泥里的半截烟头 (gate_cig @ x=366, y=218) — crisp high-contrast micro-prop on foreground slush!
        paintMass(P, shapeEllipse(366, 221, 9, 3), ASH, 5, { z: Z.SURFACE - 0.005, round: 1, edge: false });
        putBox(P, 362, 219, 4, 2, BULLDOZER[3], Z.SURFACE - 0.006); // tan filter
        putBox(P, 366, 219, 4, 2, TILE[6], Z.SURFACE - 0.006);      // paper stub
        putBox(P, 370, 219, 2, 2, COAL[0], Z.SURFACE - 0.006);      // charred ash tip

        // ---- Empty Demolished / Vacated Alley Houses (x=560..898, gate_houses @ x=742, y=178) ----
        // House A (x=562..724) — squat grey-brick northern bungalow stripped of doors & windows
        wallCourse(P, 562, 114, 162, ROOM_GROUND - 118, {
          ramp: STONE, body: 2, courses: 'block', pitch: 6, vary: 0.34, seed: 250,
        });
        paintTiledShopRoof(P, 556, 82, 174, 34, Z.WALL - 0.010, 251, 0.78);
        // Dark gaping doorless/windowless sockets with exposed crooked lintels
        putBox(P, 608, 152, 34, 72, INK, Z.WALL - 0.006);
        paintSlab(P, shapeRect(604, 147, 42, 5), STONE, 1, { z: Z.WALL - 0.008, bevel: 1 });
        putBox(P, 662, 146, 38, 34, INK, Z.WALL - 0.006);
        paintSlab(P, shapeRect(659, 142, 44, 4), STONE, 1, { z: Z.WALL - 0.008, bevel: 1 });
        paintSlab(P, shapeRect(659, 180, 44, 4), ASH, 5, { z: Z.WALL - 0.008, bevel: 1 }); // snow sill
        // Hanging broken wooden shutter shard
        paintMass(P, shapePoly([662, 148, 670, 148, 666, 178, 660, 176]), WOOD, 1, { z: Z.WALL - 0.007, edge: false, round: 1 });
        // Hand-brushed circular "拆" mark on House A
        paintChaiMark(P, 646, 130, 12, BLOOD[4], Z.WALL - 0.009, 252);

        // House B (x=726..898) — taller weathered red-brick facade w/ big crumbling "拆" circle
        wallCourse(P, 726, 98, 172, ROOM_GROUND - 102, {
          ramp: BRICK, body: 2, courses: 'block', pitch: 6, vary: 0.36, seed: 255,
        });
        // Peeling lime-plaster stucco patches
        paintMass(P, shapeBlob(764, 154, 24, 22, { amp: 0.3, lobes: 6, seed: 256 }), PAPER, 2, {
          z: Z.WALL - 0.003, round: 2, wear: 0.4, seed: 256,
        });
        paintMass(P, shapeBlob(852, 132, 22, 18, { amp: 0.3, lobes: 5, seed: 257 }), PAPER, 1, {
          z: Z.WALL - 0.003, round: 2, wear: 0.4, seed: 257,
        });
        paintTiledShopRoof(P, 720, 66, 184, 34, Z.WALL - 0.010, 258, 0.70);
        // Brick chimney w/ snow cap
        paintSlab(P, shapeRect(854, 44, 14, 26), BRICK, 1, { z: Z.WALL - 0.006, bevel: 1, patternKind: 'courses', cell: [7, 4] });
        putBox(P, 853, 42, 16, 3, ASH[5], Z.WALL - 0.008);
        // Empty doorway + ripped-out twin window sockets
        putBox(P, 792, 146, 38, 78, INK, Z.WALL - 0.006);
        paintSlab(P, shapeRect(788, 141, 46, 5), STONE, 2, { z: Z.WALL - 0.008, bevel: 1 });
        putBox(P, 848, 144, 34, 36, INK, Z.WALL - 0.006);
        putBox(P, 846, 180, 38, 3, ASH[5], Z.WALL - 0.008);
        // Big unmistakable hand-brushed "拆" at x=758, y=156 (hero focal mark of gate_houses!)
        paintChaiMark(P, 758, 156, 17, ASH[5], Z.WALL - 0.009, 260);
        paintChaiMark(P, 759, 156, 16, BLOOD[4], Z.WALL - 0.010, 261);
        // Discarded wooden door frame & broken stool leaning against House B plinth
        paintSlab(P, shapePoly([732, 224, 742, 192, 748, 193, 738, 224]), WOOD, 2, { z: Z.PROP - 0.006, bevel: 1 });
        paintSlab(P, shapeRect(834, 212, 16, 12), WOOD, 1, { z: Z.PROP - 0.006, bevel: 1 });

        // ★ Hotspot: 干瘪的水管 (gate_pipe @ x=578, y=196) — straw-rope wrapped frozen communal standpipe + icicle!
        paintRound(P, 'cylinder', [575, 166, 7, 58], STONE, 2, { z: Z.PROP - 0.008, occ: OCC_CAST });
        // Twisting yellowed straw-rope insulation wraps
        for (let wy = 172; wy < 218; wy += 4) {
          putBox(P, 574, wy, 9, 2, wy % 8 === 0 ? PAPER[2] : PAPER[1], Z.PROP - 0.010);
        }
        // Rusty brass spigot + long gleaming frozen icicle beard
        putBox(P, 581, 188, 7, 3, STEEL[3], Z.PROP - 0.011);
        putBox(P, 586, 191, 2, 13, TILE[6], Z.PROP - 0.012);
        putBox(P, 586, 204, 1, 7, TILE[5], Z.PROP - 0.012);
        // Frozen grey-white ice puddle dish around standpipe base
        paintSurface(P, shapeEllipse(582, 224, 14, 4), formFlat(), { ramp: TILE, body: 4, light: MAT_ICE }, { z: Z.SURFACE - 0.004 });

        // ★ Hotspot: 耷拉在房檐上的电线 (gate_wire @ x=642, y=126) — sagging jury-rigged cable snapping right at (642, 126)!
        // Wooden wall insulator bracket on House A corner
        putBox(P, 594, 108, 6, 4, COAL[1], Z.PROP - 0.012);
        putBox(P, 598, 106, 3, 3, TILE[6], Z.PROP - 0.013);
        putBox(P, 694, 106, 6, 4, COAL[1], Z.PROP - 0.012);
        putBox(P, 695, 104, 3, 3, TILE[6], Z.PROP - 0.013);
        // Main sagging cables & snapped dangling loose wire ends hovering over (642, 126)
        cable(P, 598, 108, 696, 106, { color: INK, sag: 19, thick: 2, z: Z.PROP - 0.012 });
        cable(P, 598, 109, 642, 126, { color: COAL[0], sag: 8, thick: 2, z: Z.PROP - 0.013 });
        drawSeg(P, 642, 126, 646, 134, STEEL[5], Z.PROP - 0.014, 1); // bare copper/steel exposed tip!
        cable(P, 648, 122, 696, 107, { color: COAL[0], sag: 5, thick: 1, z: Z.PROP - 0.013 });

        // Right alley exit signpost / dark receding corner framing transition to street_shops (x=904..960)
        putBox(P, 906, 118, 6, 106, STONE[1], Z.WALL - 0.008);
        paintSlab(P, shapeRect(900, 126, 22, 10), BARBER_BLUE, 2, { z: Z.WALL - 0.010, bevel: 1 });
        putBox(P, 904, 130, 14, 2, TILE[6], Z.WALL - 0.011);

        finishLayerAO(P, 5);
        finishPlanarReflection(P, ROOM_GROUND + 2, { gain: 0.48, stretch: 1.25 });
      },
    },
  ];
}

// ============================================================================
// SCENE 3: 百汇巷三家铺子 (Deep Alley: 3 Shops — 1040×270)
// ============================================================================
export function makeStreetShopsStages() {
  const SW = SCENE_SIZES.street_shops[0]; // 1040
  return [
    ...makeWinterExteriorBackdrop(300, { cranes: true, factory: true, nearPoles: true }),
    {
      name: 'street_shops_main',
      paint(ctx) {
        const P = ctx.layers.surface;
        paintSlushStreetRoad(P, SW, 310);

        // Overhead sagging communal power wires linking all three shops
        cable(P, 24, 96, 108, 76, { color: INK, sag: 11, z: Z.PROP - 0.015 });
        cable(P, 108, 76, 368, 92, { color: INK, sag: 18, z: Z.PROP - 0.015 });
        cable(P, 108, 84, 412, 106, { color: COAL[1], sag: 22, z: Z.PROP - 0.015 });
        cable(P, 368, 92, 660, 88, { color: INK, sag: 16, z: Z.PROP - 0.015 });
        cable(P, 660, 88, 920, 78, { color: INK, sag: 14, z: Z.PROP - 0.015 });

        // Left framing empty corner wall edge (x=0..82) connecting visually back to street_gate
        wallCourse(P, 0, 118, 76, ROOM_GROUND - 122, {
          ramp: STONE, body: 1, courses: 'block', pitch: 6, seed: 311,
        });
        paintSnowEave(P, 0, 115, 78, 5, Z.WALL - 0.008, 312, 20);

        // ★ Hotspot: 电线杆上的小广告 (shops_flyer @ x=108, y=166) — thick northern concrete utility pole plastered with layered flyers!
        paintRound(P, 'cylinder', [103, 56, 11, 168], STONE, 3, {
          z: Z.PROP - 0.008, occ: OCC_CAST, seed: 314,
        });
        // Crossarm & white porcelain insulators
        paintSlab(P, shapeRect(90, 72, 36, 4), COAL, 1, { z: Z.PROP - 0.010, bevel: 1 });
        for (const ix of [94, 104, 112, 122]) putBox(P, ix, 69, 3, 3, TILE[6], Z.PROP - 0.011);
        // Layered overlapping peeling paper flyers (bright crisp white/yellow patchwork!)
        const flyers = [
          [101, 148, 12, 10, PAPER[4]],
          [104, 155, 11, 12, TILE[6]],
          [100, 163, 13, 11, PAPER[3]],
          [105, 171, 10, 12, PAPER[4]],
          [102, 180, 12, 8, TILE[5]],
        ];
        for (const [fx, fy, fw, fh, fc] of flyers) {
          putBox(P, fx, fy, fw, fh, fc, Z.PROP - 0.012);
          putBox(P, fx + 2, fy + 2, fw - 4, 1, COAL[1], Z.PROP - 0.013);
          putBox(P, fx + 2, fy + 5, fw - 5, 1, COAL[2], Z.PROP - 0.013);
        }
        // Subtle red stamp corner on middle flyer
        putBox(P, 108, 166, 3, 3, BLOOD[4], Z.PROP - 0.013);

        // ============================================================
        // SHOP 1: 老周理发铺 (x=148..372) — whitewashed tile/plaster facade
        // ============================================================
        wallCourse(P, 148, 108, 224, ROOM_GROUND - 112, {
          ramp: TILE, body: 3, courses: 'block', pitch: 7, vary: 0.25, seed: 320,
        });
        // Lower dark grey stone plinth
        paintSlab(P, shapeRect(148, 198, 224, 24), STONE, 2, {
          z: Z.WALL - 0.002, bevel: 1, patternKind: 'courses', cell: [18, 7], seed: 321,
        });
        // Weather damp streaks under eaves
        for (let sx = 158; sx < 362; sx += 19) {
          const sh = 8 + Math.round(hash2(sx, 2, 322) * 20);
          putBox(P, sx, 112, 3, sh, STONE[3], Z.WALL - 0.003);
        }
        paintTiledShopRoof(P, 140, 72, 240, 38, Z.WALL - 0.012, 323, 0.80);

        // Weathered wooden "理发" signboard centered above door (x=218..290, y=116..134)
        paintSlab(P, shapeRect(218, 116, 72, 18), BARBER_BLUE, 1, {
          z: Z.WALL - 0.010, bevel: 2, occ: OCC_COVER, seed: 324,
        });
        putBox(P, 221, 119, 66, 12, COAL[1], Z.WALL - 0.011);
        paintGlyphWord(P, '理发', 238, 121, TILE[6], Z.WALL - 0.013, 22, 325, 0.07);
        putBox(P, 224, 124, 8, 2, BARBER_RED[4], Z.WALL - 0.012);
        putBox(P, 276, 124, 8, 2, BARBER_RED[4], Z.WALL - 0.012);

        // ★ Hotspot: 红蓝转灯 housing (shops_pole @ x=184..192, y=146..180 — live animated stripes draw on top!)
        putBox(P, 178, 144, 6, 3, COAL[1], Z.PROP - 0.008); // top wall bracket
        putBox(P, 178, 180, 6, 3, COAL[1], Z.PROP - 0.008); // bottom wall bracket
        paintRound(P, 'dome', [182, 138, 12, 8], STEEL, 4, { z: Z.PROP - 0.010, light: MAT_METAL });
        paintRound(P, 'cylinder', [183, 146, 10, 34], TILE, 5, { z: Z.PROP - 0.009, light: MAT_GLASS });
        paintSlab(P, shapeRect(182, 180, 12, 6), STEEL, 3, { z: Z.PROP - 0.010, bevel: 1, light: MAT_METAL });
        putBox(P, 186, 186, 4, 3, STEEL[4], Z.PROP - 0.010);

        // Barber shop front double door (door_barber @ x=254, y=182)
        paintNorthernDoor(P, 254, ROOM_GROUND - 4, 44, 78, {
          ramp: WOOD, body: 2, double: true, transom: true, glassPane: true, seed: 326,
        });

        // Large wide frosted barber storefront window to the right (x=296..356, y=146..186)
        paintSlab(P, shapeRect(293, 143, 66, 46), WOOD, 2, { z: Z.WALL - 0.008, bevel: 2, occ: OCC_COVER });
        putBox(P, 297, 147, 58, 38, COAL[1], Z.WALL - 0.009, 0, 0, 0, 0, MAT_GLASS);
        // Subtle chair silhouette glimpse & diagonal frost reflection inside glass
        putBox(P, 322, 166, 12, 18, STONE[1], Z.WALL - 0.010);
        putBox(P, 316, 147, 2, 38, WOOD[3], Z.WALL - 0.011);
        putBox(P, 336, 147, 2, 38, WOOD[3], Z.WALL - 0.011);
        putBox(P, 297, 166, 58, 2, WOOD[3], Z.WALL - 0.011);
        drawSeg(P, 300, 162, 311, 150, TILE[5], Z.WALL - 0.011, 1);
        drawSeg(P, 340, 181, 351, 169, TILE[5], Z.WALL - 0.011, 1);
        paintSlab(P, shapeRect(291, 189, 70, 4), ASH, 5, { z: Z.WALL - 0.010, bevel: 1, light: MAT_SNOW });

        // Clean snowbank pile at x=214, y=224 (where rookie crouches eating snow!)
        paintMass(P, shapePoly([194, ROOM_GROUND - 2, 204, 211, 218, 208, 230, 215, 236, ROOM_GROUND - 2]), ASH, 5, {
          z: Z.PROP - 0.004, round: 4, light: MAT_SNOW, seed: 327,
        });

        // ★ Hotspot: 冻蔫的绿色盆栽 (shops_plant @ x=328, y=206) — ceramic pot + drooping frost-bitten green herb!
        paintSlab(P, shapePoly([321, 211, 335, 211, 333, 224, 323, 224]), BRICK, 3, {
          z: Z.PROP - 0.009, bevel: 1, occ: OCC_CAST, seed: 328,
        });
        putBox(P, 320, 209, 16, 3, BRICK[4], Z.PROP - 0.010);
        putBox(P, 322, 208, 12, 2, ASH[5], Z.PROP - 0.010); // frost on soil
        // Drooping herb stems & wilted leaves (SLOP/FLUOR green pops in Debug color & crisp silhouette in B&W!)
        drawSeg(P, 328, 208, 324, 198, FLUOR[3], Z.PROP - 0.011, 2);
        drawSeg(P, 328, 208, 332, 196, FLUOR[4], Z.PROP - 0.011, 2);
        drawSeg(P, 328, 208, 328, 193, SLOP[3], Z.PROP - 0.011, 1);
        putBox(P, 319, 199, 5, 3, FLUOR[3], Z.PROP - 0.012);
        putBox(P, 332, 197, 5, 3, SLOP[3], Z.PROP - 0.012);
        putBox(P, 325, 191, 6, 3, FLUOR[4], Z.PROP - 0.012);
        putBox(P, 326, 191, 3, 1, ASH[5], Z.PROP - 0.013); // frost rim

        // Narrow dark gap between Shop 1 & Shop 2 (x=372..402)
        putBox(P, 372, 134, 30, ROOM_GROUND - 138, COAL[0], Z.WALL + 0.002);
        putBox(P, 378, 166, 4, 58, STONE[1], Z.WALL); // drainpipe

        // ============================================================
        // SHOP 2: 老李磨刀铺 (x=402..618) — sunken, narrow dark timber & weathered brick shack
        // ============================================================
        wallCourse(P, 402, 122, 216, ROOM_GROUND - 126, {
          ramp: WOOD, body: 1, courses: 'plank', pitch: 5, vary: 0.42, seed: 330,
        });
        // Lower damp mossy brick foundation
        wallCourse(P, 402, 188, 216, ROOM_GROUND - 192, {
          ramp: STONE, body: 1, courses: 'block', pitch: 6, seed: 331,
        });
        paintTiledShopRoof(P, 396, 92, 228, 32, Z.WALL - 0.012, 332, 0.85);
        // Crooked tin stove-pipe flue poking out upper right of roof (cold, NO smoke!)
        paintRound(P, 'cylinder', [566, 68, 7, 28], COAL, 1, { z: Z.WALL - 0.008, light: MAT_METAL });
        paintSlab(P, shapeRect(563, 66, 13, 3), COAL, 2, { z: Z.WALL - 0.009, bevel: 1 });
        putBox(P, 564, 65, 11, 2, ASH[5], Z.WALL - 0.010); // snow piled on COLD chimney!

        // Faded narrow wooden "磨刀" plaque (x=450..506, y=128..143)
        paintSlab(P, shapeRect(450, 128, 56, 15), WOOD, 2, { z: Z.WALL - 0.010, bevel: 1, seed: 333 });
        putBox(P, 452, 130, 52, 11, COAL[0], Z.WALL - 0.011);
        paintGlyphWord(P, '磨刀', 462, 132, PAPER[4], Z.WALL - 0.013, 20, 334, 0.14);

        // Old iron grindstone display bracket & hanging rusted sign left of door
        paintRound(P, 'cylinder', [422, 206, 22, 16], STONE, 2, { z: Z.PROP - 0.006, occ: OCC_CAST });
        putBox(P, 424, 204, 18, 2, ASH[5], Z.PROP - 0.007);

        // Sharpener front door (door_sharpener @ x=478, y=182) — sealed tightly with yellowed newspaper strips!
        paintNorthernDoor(P, 478, ROOM_GROUND - 4, 38, 74, {
          ramp: WOOD, body: 1, double: false, newspaperSeal: true, seed: 335,
        });

        // Newspaper-sealed window (EXACT x=522..556, y=148..176 — matches main.js torn-window live dark rect!)
        paintSlab(P, shapeRect(519, 145, 40, 34), WOOD, 2, { z: Z.WALL - 0.008, bevel: 2 });
        putBox(P, 522, 148, 34, 28, PAPER[3], Z.WALL - 0.009);
        putBox(P, 524, 154, 30, 1, PAPER[1], Z.WALL - 0.010);
        putBox(P, 524, 160, 14, 1, PAPER[1], Z.WALL - 0.010);
        putBox(P, 540, 162, 14, 1, PAPER[1], Z.WALL - 0.010);
        putBox(P, 524, 168, 28, 1, PAPER[1], Z.WALL - 0.010);
        putBox(P, 538, 148, 2, 28, WOOD[1], Z.WALL - 0.011);
        putBox(P, 522, 161, 34, 2, WOOD[1], Z.WALL - 0.011);
        putBox(P, 518, 179, 42, 3, ASH[5], Z.WALL - 0.010);

        // ★ Hotspot: 靠墙的破木梯 (shops_ladder @ x=592, y=190) — classic Ace Attorney A-frame wooden stepladder ("是人字梯！")
        drawSeg(P, 581, 224, 591, 162, WOOD[4], Z.PROP - 0.009, 2); // left front rail
        drawSeg(P, 593, 224, 596, 162, WOOD[3], Z.PROP - 0.009, 2); // right front rail
        drawSeg(P, 595, 162, 606, 224, WOOD[2], Z.PROP - 0.008, 2); // back A-frame leg!
        drawSeg(P, 588, 196, 601, 196, STEEL[3], Z.PROP - 0.008, 1); // spreader hinge bar
        putBox(P, 589, 160, 9, 3, WOOD[4], Z.PROP - 0.010); // top cap
        putBox(P, 590, 159, 7, 1, ASH[5], Z.PROP - 0.011);  // snow dusting
        for (let ry = 171; ry <= 215; ry += 11) {
          const t = (ry - 162) / 62;
          const lx = Math.round(591 - t * 10);
          const rx = Math.round(596 - t * 3);
          putBox(P, lx, ry, Math.max(5, rx - lx + 3), 2, WOOD[4], Z.PROP - 0.010);
        }

        // Narrow snowy gap between Shop 2 & Shop 3 (x=618..654) — rookie shivers at x=626 later!
        putBox(P, 618, 138, 36, ROOM_GROUND - 142, COAL[0], Z.WALL + 0.003);
        // Distant low brick yard wall peeking through gap
        wallCourse(P, 622, 168, 28, ROOM_GROUND - 172, { ramp: STONE, body: 1, courses: 'block', pitch: 6, seed: 339 });
        putBox(P, 622, 166, 28, 3, ASH[5], Z.WALL + 0.001);

        // ============================================================
        // SHOP 3: 老陈煤球店 (x=654..894) — soot-darkened red-brick front + coal mound
        // ============================================================
        wallCourse(P, 654, 102, 240, ROOM_GROUND - 106, {
          ramp: BRICK, body: 2, courses: 'block', pitch: 6, vary: 0.38, seed: 340,
        });
        // Heavy coal-soot darkening along lower wall (authentic briquette shop!)
        paintSurface(P, shapeRect(654, 174, 240, 48), formFlat(), {
          ramp: COAL, body: 1, pattern: patternOf('grain', { cell: 7, seed: 341 }), wear: 0.55, seed: 341,
        }, { z: Z.WALL - 0.002 });
        paintTiledShopRoof(P, 646, 68, 256, 36, Z.WALL - 0.012, 342, 0.72);
        // Heavy brick chimney on left ridge
        paintSlab(P, shapeRect(682, 42, 16, 28), BRICK, 1, { z: Z.WALL - 0.007, bevel: 1, patternKind: 'courses', cell: [8, 4] });
        putBox(P, 680, 40, 20, 3, ASH[5], Z.WALL - 0.009);

        // Heavy weathered wooden signboard "蜂窝煤" (x=698..786, y=112..130)
        paintSlab(P, shapeRect(698, 112, 88, 18), COAL, 0, {
          z: Z.WALL - 0.010, bevel: 2, occ: OCC_COVER, seed: 343,
        });
        putBox(P, 701, 115, 82, 12, BRICK[1], Z.WALL - 0.011);
        paintGlyphWord(P, '蜂窝煤', 716, 117, ASH[5], Z.WALL - 0.013, 20, 344, 0.1);

        // Outdoor tarp-draped honeycomb coal pile on left front (x=660..708)
        paintMass(P, shapePoly([658, ROOM_GROUND - 4, 668, 186, 694, 182, 708, 202, 712, ROOM_GROUND - 4]), COAL, 0, {
          z: Z.PROP - 0.007, round: 4, occ: OCC_CAST, seed: 345,
        });
        // Stacked individual honeycomb briquette drums peeking below tarp edge
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 3; col++) {
            const bx = 666 + col * 11;
            const by = 200 + row * 7;
            putBox(P, bx, by, 9, 6, COAL[2], Z.PROP - 0.009);
            putBox(P, bx + 2, by + 1, 1, 1, INK, Z.PROP - 0.010);
            putBox(P, bx + 5, by + 1, 1, 1, INK, Z.PROP - 0.010);
          }
        }
        // Snow-covered canvas tarp corner
        paintMass(P, shapePoly([666, 186, 694, 181, 705, 198, 672, 196]), ASH, 4, {
          z: Z.PROP - 0.010, round: 3, light: MAT_SNOW, seed: 346,
        });

        // Coal shop heavy double wooden door (door_coal @ x=742, y=182)
        paintNorthernDoor(P, 742, ROOM_GROUND - 4, 48, 80, {
          ramp: WOOD, body: 1, double: true, transom: true, seed: 347,
        });

        // Small high coal-dusty barred storefront window (x=786..824, y=144..172)
        paintSlab(P, shapeRect(784, 142, 42, 32), WOOD, 1, { z: Z.WALL - 0.008, bevel: 1 });
        putBox(P, 787, 145, 36, 26, COAL[0], Z.WALL - 0.009);
        for (let bx = 795; bx < 820; bx += 9) putBox(P, bx, 145, 2, 26, STEEL[2], Z.WALL - 0.010);
        // Subtle warm faint tungsten glow hint inside coal shop window!
        putBox(P, 797, 149, 14, 10, LAMP[1], Z.WALL - 0.009, 0, 22);
        putBox(P, 783, 174, 44, 3, ASH[5], Z.WALL - 0.010);

        // ★ Hotspot: 废弃的黑白电视机空壳 (shops_tv @ x=844, y=204) — HOLLOW frame showing flat red brick right behind!
        // Resting on two broken bricks
        putBox(P, 830, 220, 8, 4, BRICK[2], Z.PROP - 0.008);
        putBox(P, 850, 220, 8, 4, BRICK[2], Z.PROP - 0.008);
        // TV outer plastic/wood cabinet shell (hollow screen cavity!)
        paintSlab(P, shapeRect(828, 194, 32, 26), STONE, 2, {
          z: Z.PROP - 0.009, bevel: 2, occ: OCC_CAST, seed: 348,
        });
        // Hollow interior cutout revealing brick masonry courses right through the missing CRT tube!
        putBox(P, 832, 198, 19, 18, BRICK[1], Z.PROP - 0.010);
        putBox(P, 832, 203, 19, 1, COAL[0], Z.PROP - 0.011);
        putBox(P, 832, 209, 19, 1, COAL[0], Z.PROP - 0.011);
        putBox(P, 841, 198, 1, 5, COAL[0], Z.PROP - 0.011);
        putBox(P, 837, 204, 1, 5, COAL[0], Z.PROP - 0.011);
        putBox(P, 845, 210, 1, 6, COAL[0], Z.PROP - 0.011);
        // Right control panel w/ missing rotary dials & speaker grille
        putBox(P, 853, 198, 5, 18, COAL[1], Z.PROP - 0.011);
        putBox(P, 854, 200, 3, 3, STEEL[4], Z.PROP - 0.012);
        putBox(P, 854, 205, 3, 3, INK, Z.PROP - 0.012);
        // Snapped bent V rabbit-ear antenna on top + snow puff
        drawSeg(P, 842, 194, 834, 182, STEEL[4], Z.PROP - 0.011, 1);
        drawSeg(P, 844, 194, 850, 186, STEEL[4], Z.PROP - 0.011, 1);
        putBox(P, 831, 192, 24, 2, ASH[5], Z.PROP - 0.011);

        // ============================================================
        // RIGHT SIDE ALLEY -> BACKYARD (x=894..1040, go_backyard_alley @ x=966, y=182)
        // Open snowy passage receding toward frozen riverbank mist!
        // ============================================================
        // Side perspective wall edge of Coal Shop receding inward
        paintTilted(P, shapePoly([894, 102, 932, 134, 932, 214, 894, ROOM_GROUND - 4]), BRICK, 1, {
          z: Z.WALL - 0.004, yaw: 62, patternKind: 'courses', cell: [14, 6], seed: 350,
        });
        // Far right bordering courtyard wall
        wallCourse(P, 1006, 118, 34, ROOM_GROUND - 122, {
          ramp: STONE, body: 1, courses: 'block', pitch: 6, seed: 351,
        });
        paintSnowEave(P, 1004, 115, 36, 5, Z.WALL - 0.008, 352, 0);
        // Bright open snowy path funneling into white river mist so players instantly read it as a walkable alley!
        paintMass(P, shapePoly([922, ROOM_GROUND - 2, 944, 188, 992, 188, 1008, ROOM_GROUND - 2]), ASH, 5, {
          z: Z.SURFACE + 0.003, edge: false, round: 2, light: MAT_SNOW,
        });
        // Faint misty horizon band in alley mouth
        putBox(P, 932, 146, 74, 44, SKY[5], Z.WALL + 0.006);
        // Subtle trail of snow prints beckoning down the alley
        for (let i = 0; i < 4; i++) {
          putBox(P, 962 + (i % 2) * 5, 218 - i * 8, 4, 2, STONE[2], Z.SURFACE + 0.001);
        }

        finishLayerAO(P, 5);
        finishPlanarReflection(P, ROOM_GROUND + 2, { gain: 0.50, stretch: 1.25 });
      },
    },
  ];
}

// ============================================================================
// SCENE 4: 老周理发铺内景 (Old Zhou's Barber Shop — 520×270)
// ============================================================================
export function makeBarberStages() {
  const SW = SCENE_SIZES.barber[0]; // 520
  return [
    {
      name: 'barber_room',
      paint(ctx) {
        const P = ctx.layers.surface;
        buildInteriorShell(P, {
          w: SW, h: H,
          back: [54, 42, SW - 54, 214],
          vp: [260, 128],
          wallRamp: TILE, wallBody: 4, wallPattern: 'tiles', wallCell: [15, 15],
          wallWear: 0.34,
          floorRamp: TILE, floorBody: 3, floorPattern: 'tiles', floorCell: [19, 19],
          floorWear: 0.36, floorLight: MAT_TILE,
          ceilRamp: STONE, ceilBody: 2,
          stainRamp: FLUOR, beamRamp: WOOD,
          frameW: 18, topFrameH: 12,
          seed: 401,
        });

        // Subtle checkerboard floor grout accent tiles (classic 1990s barber parlor)
        for (let fx = 64; fx < SW - 64; fx += 38) {
          putBox(P, fx, 216, 18, 6, STONE[2], Z.SURFACE + 0.015);
          putBox(P, fx + 19, 223, 18, 6, STONE[2], Z.SURFACE + 0.015);
        }

        // Upper green-grey mold seepage & damp cracked plaster above tile dado line (y=42..80)
        paintSlab(P, shapeRect(54, 42, SW - 108, 36), STONE, 4, {
          z: Z.WALL - 0.002, bevel: 0, patternKind: 'grain', cell: 9, wear: 0.45, seed: 402,
        });
        putBox(P, 54, 78, SW - 108, 2, STONE[2], Z.WALL - 0.003);
        for (let mx = 68; mx < SW - 68; mx += 26) {
          const mw = 10 + Math.round(hash2(mx, 1, 403) * 14);
          const mh = 8 + Math.round(hash2(mx, 2, 403) * 20);
          paintMass(P, shapeBlob(mx, 50 + (mh >> 1), mw >> 1, mh >> 1, { amp: 0.35, lobes: 5, seed: 403 + mx }), FLUOR, 2, {
            z: Z.WALL - 0.003, round: 2, seed: 403 + mx,
          });
        }

        // Overhead dead fluorescent bar & ceiling fan rod (power cut!)
        paintSlab(P, shapeRect(202, 22, 116, 6), STEEL, 2, { z: Z.PROP - 0.010, bevel: 1 });
        putBox(P, 208, 28, 104, 3, TILE[4], Z.PROP - 0.011);

        // Left street doorway (exit_barber_front @ x=74, y=182) — ajar revealing cold snowy dawn + faint barber pole strip!
        paintSlab(P, shapeRect(54, 112, 38, 102), WOOD, 2, { z: Z.WALL - 0.008, bevel: 2 });
        putBox(P, 58, 116, 30, 96, SKY[4], Z.WALL - 0.009, 0, 28); // cold winter daylight crack
        // Ajar wooden door leaf angled open
        paintSlab(P, shapeRect(68, 116, 20, 96), WOOD, 2, {
          z: Z.WALL - 0.011, bevel: 1, patternKind: 'boards', cell: [5, 22], occ: 0,
        });
        putBox(P, 72, 126, 12, 24, BARBER_RED[2], Z.WALL - 0.012, 0, 20); // faint pole glow through pane!

        // ★ Hotspot: 断电的拉线开关 (barber_switch @ x=104, y=146) — classic 1990s white Bakelite pull-cord switch box!
        putBox(P, 103, 78, 2, 54, COAL[1], Z.WALL - 0.006); // surface-mounted wire
        paintSlab(P, shapeRect(99, 130, 10, 12), TILE, 5, { z: Z.WALL - 0.010, bevel: 1, occ: 0 });
        putBox(P, 102, 134, 4, 4, STONE[2], Z.WALL - 0.011);
        drawSeg(P, 104, 142, 104, 162, PAPER[4], Z.WALL - 0.012, 1); // braided cotton pull-cord!
        putBox(P, 102, 161, 4, 4, BLOOD[3], Z.WALL - 0.013);         // red plastic tassel drop!

        // ★ Hotspot: 发花的水银镜面 (barber_mirror @ x=132..200, y=92..144 — live protagonist reflection draws at 132..200, 114..143!)
        paintSlab(P, shapeRect(128, 88, 76, 60), WOOD, 2, {
          z: Z.WALL - 0.010, bevel: 2, occ: OCC_COVER, seed: 410,
        });
        paintSlab(P, shapeRect(132, 92, 68, 52), STEEL, 4, {
          z: Z.WALL - 0.012, bevel: 1, light: MAT_GLASS, seed: 411,
        });
        // Mercury-silver oxidation blotches around outer edges (leaving center clear for live reflection!)
        for (const [bx, by, br] of [[136, 98, 5], [194, 100, 6], [137, 138, 6], [193, 136, 5], [166, 95, 4]]) {
          paintMass(P, shapeBlob(bx, by, br, br * 0.75, { amp: 0.35, lobes: 5, seed: 412 + bx }), COAL, 2, {
            z: Z.WALL - 0.013, round: 1, edge: false,
          });
        }
        // Subtle diagonal hairline crack in upper right of mirror
        drawSeg(P, 184, 93, 198, 112, COAL[0], Z.WALL - 0.014, 1);
        drawSeg(P, 190, 101, 198, 104, COAL[1], Z.WALL - 0.014, 1);

        // Vanity shelf + porcelain sink + wooden drawer cabinet (x=126..230, y=150..214)
        paintSlab(P, shapeRect(124, 150, 108, 6), WOOD, 3, {
          z: Z.PROP - 0.008, bevel: 1, occ: OCC_COVER, seed: 415,
        });
        // ★ Hotspot: 洗手池 (barber_sink @ x=166, y=158) — stained porcelain basin + faucet + aluminum foam bowl
        paintSlab(P, shapeRect(146, 152, 38, 18), TILE, 5, {
          z: Z.PROP - 0.009, bevel: 2, light: MAT_TILE, seed: 416,
        });
        putBox(P, 151, 155, 28, 7, STONE[3], Z.PROP - 0.010);
        putBox(P, 164, 145, 3, 9, STEEL[4], Z.PROP - 0.011); // gooseneck faucet
        putBox(P, 161, 145, 5, 2, STEEL[5], Z.PROP - 0.011);
        // Aluminum shaving bowl w/ white soap foam & brush on left ledge
        paintRound(P, 'cylinder', [132, 144, 11, 6], STEEL, 4, { z: Z.PROP - 0.011, light: MAT_METAL });
        putBox(P, 133, 142, 9, 3, TILE[6], Z.PROP - 0.012);
        // ★ Hotspot: 堵死的下水口 (barber_drain @ x=142, y=182) — exposed S-trap pipe & dark matted floor drain grate!
        paintRound(P, 'cylinder', [161, 170, 5, 24], STEEL, 2, { z: Z.PROP - 0.006 });
        drawSeg(P, 163, 192, 142, 192, STEEL[2], Z.PROP - 0.006, 4);
        paintRound(P, 'cylinder', [140, 190, 5, 24], STEEL, 2, { z: Z.PROP - 0.006 });
        // Clogged floor drain grate w/ dark hair-clump puddle below
        paintSurface(P, shapeEllipse(142, 214, 11, 3), formFlat(), { ramp: COAL, body: 0, light: MAT_PUDDLE }, { z: Z.SURFACE - 0.002 });
        putBox(P, 137, 212, 10, 4, STEEL[2], Z.SURFACE - 0.003);
        putBox(P, 139, 213, 6, 2, INK, Z.SURFACE - 0.004);
        // Also dark rusted access trap cover right at x=142, y=182 on wall
        paintSlab(P, shapeRect(136, 177, 12, 10), COAL, 1, { z: Z.PROP - 0.007, bevel: 1 });
        putBox(P, 138, 179, 8, 6, INK, Z.PROP - 0.008);

        // ★ Hotspot: 镜台刀架 (barber_rack @ x=206, y=140) — 5-slot wooden rack: 4 folded razors + EMPTY 5th slot!
        paintSlab(P, shapeRect(190, 133, 34, 16), WOOD, 2, { z: Z.PROP - 0.009, bevel: 1, seed: 417 });
        for (let i = 0; i < 5; i++) {
          const rx = 193 + i * 6;
          putBox(P, rx, 136, 4, 11, INK, Z.PROP - 0.010);
          if (i < 4) {
            // Razor handle + bright steel spine
            putBox(P, rx + 1, 135, 2, 10, i % 2 === 0 ? COAL[0] : WOOD[4], Z.PROP - 0.011);
            putBox(P, rx + 2, 135, 1, 7, STEEL[5], Z.PROP - 0.012);
          } else {
            // Empty 5th slot — pale dust outline showing where the missing razor sat!
            putBox(P, rx + 1, 137, 2, 9, TILE[4], Z.PROP - 0.010);
          }
        }

        // ★ Hotspot: 镜台抽屉 (barber_drawer @ x=206, y=176; live open drawer renders at 188..224, 168..179 at Z.PROP - 0.022!)
        paintSlab(P, shapeRect(186, 156, 42, 58), WOOD, 2, {
          z: Z.PROP - 0.008, bevel: 2, occ: OCC_CAST, seed: 418,
        });
        for (const dy of [162, 179, 196]) {
          paintSlab(P, shapeRect(190, dy, 34, 13), WOOD, 3, { z: Z.PROP - 0.010, bevel: 1, profile: 'groove' });
          putBox(P, 203, dy + 5, 8, 2, STEEL[4], Z.PROP - 0.011);
        }

        // Framed 1990s faded barber price board & vintage towel rack on middle back wall (x=248..326)
        paintSlab(P, shapeRect(256, 88, 56, 38), WOOD, 2, { z: Z.WALL - 0.008, bevel: 1 });
        putBox(P, 260, 92, 48, 30, PAPER[4], Z.WALL - 0.009);
        paintGlyphWord(P, '理发', 270, 95, COAL[1], Z.WALL - 0.010, 14, 420, 0.06);
        for (let py = 107; py <= 116; py += 4) {
          putBox(P, 266, py, 20, 1, COAL[2], Z.WALL - 0.010);
          putBox(P, 294, py, 8, 1, BLOOD[3], Z.WALL - 0.010);
        }
        // Wall hot-towel cabinet & hanging neat grey towels (x=330..366)
        paintSlab(P, shapeRect(334, 102, 28, 34), TILE, 5, { z: Z.WALL - 0.008, bevel: 1, light: MAT_METAL });
        putBox(P, 338, 106, 20, 22, COAL[1], Z.WALL - 0.009);
        putBox(P, 340, 110, 16, 4, STONE[4], Z.WALL - 0.010);
        putBox(P, 340, 117, 16, 4, STONE[4], Z.WALL - 0.010);
        putBox(P, 340, 123, 16, 3, STONE[3], Z.WALL - 0.010);

        // ---- CENTERPIECE: Spotless Vintage Cast-Iron Barber Chair (x=286, y=176) ----
        // Circular cast-iron chrome hydraulic base + footrest
        paintSurface(P, shapeEllipse(286, 219, 22, 5), formFlat(), { ramp: COAL, body: 1, light: MAT_METAL }, { z: Z.PROP - 0.005 });
        paintRound(P, 'cylinder', [279, 194, 14, 24], STEEL, 4, { z: Z.PROP - 0.007, occ: OCC_CAST, light: MAT_METAL });
        // Padded leather seat cushion (spotlessly clean, crisp specular highlight!)
        paintSlab(P, shapeRect(262, 182, 48, 13), BLOOD, 1, { z: Z.PROP - 0.009, bevel: 2, occ: OCC_CAST, seed: 425 });
        // Angled cushioned backrest + raised oval headrest
        paintSlab(P, shapePoly([266, 146, 306, 146, 308, 182, 264, 182]), BLOOD, 2, {
          z: Z.PROP - 0.008, bevel: 2, occ: OCC_CAST, seed: 426,
        });
        paintSlab(P, shapeRect(277, 131, 18, 12), BLOOD, 2, { z: Z.PROP - 0.009, bevel: 2 });
        putBox(P, 284, 143, 4, 4, STEEL[5], Z.PROP - 0.009);
        // Gleaming tubular chrome armrests & reclining lever
        paintSlab(P, shapeRect(256, 166, 8, 22), STEEL, 4, { z: Z.PROP - 0.010, bevel: 1, light: MAT_METAL });
        paintSlab(P, shapeRect(308, 166, 8, 22), STEEL, 4, { z: Z.PROP - 0.010, bevel: 1, light: MAT_METAL });
        putBox(P, 254, 165, 12, 3, STEEL[5], Z.PROP - 0.011);
        putBox(P, 306, 165, 12, 3, STEEL[5], Z.PROP - 0.011);
        // Curved chrome footrest bar
        paintSlab(P, shapeRect(268, 207, 36, 4), STEEL, 4, { z: Z.PROP - 0.010, bevel: 1, light: MAT_METAL });
        // Spotless folded white cape draped cleanly over armrest
        paintMass(P, shapePoly([255, 168, 265, 168, 263, 188, 254, 186]), TILE, 6, { z: Z.PROP - 0.012, round: 2 });

        // Old radiator under right wall
        paintSlab(P, shapeRect(374, 156, 42, 34), STEEL, 3, { z: Z.WALL - 0.008, bevel: 1 });
        for (let rx = 378; rx < 412; rx += 5) putBox(P, rx, 158, 2, 30, COAL[1], Z.WALL - 0.009);

        // ★ Right Rear Door -> Backyard (exit_barber_back @ x=446, y=180)
        paintNorthernDoor(P, 446, 214, 34, 82, {
          ramp: WOOD, body: 2, double: false, snowStep: false, seed: 428,
        });

        // ★ Hotspot: Old Zhou supine corpse silhouette (barber_corpse_3d @ x=378, y=200)
        paintRoomCorpseZhou(P, 336, 219, Z.SURFACE - 0.012);

        finishLayerAO(P, 5);
        finishPlanarReflection(P, 215, { gain: 0.36, stretch: 1.15 });
      },
    },
  ];
}

// ============================================================================
// SCENE 5: 老李磨刀铺内景 (Old Li's Sharpener Shack — 480×270)
// ============================================================================
export function makeSharpenerStages() {
  const SW = SCENE_SIZES.sharpener[0]; // 480
  return [
    {
      name: 'sharpener_room',
      paint(ctx) {
        const P = ctx.layers.surface;
        // Coffin-narrow claustrophobic dark timber walls (wide heavy foreground framing jambs!)
        buildInteriorShell(P, {
          w: SW, h: H,
          back: [70, 50, SW - 70, 214],
          vp: [240, 134],
          wallRamp: WOOD, wallBody: 1, wallPattern: 'boards', wallCell: [11, 46],
          wallWear: 0.48,
          floorRamp: COAL, floorBody: 1, floorPattern: 'boards', floorCell: [26, 10],
          floorWear: 0.52,
          ceilRamp: COAL, ceilBody: 0,
          stainRamp: COAL, beamRamp: WOOD,
          frameW: 42, topFrameH: 18,
          seed: 501,
        });

        // Heavy vertical timber wall studs reinforcing coffin-box rhythm
        for (const sx of [70, 128, 174, 340, 408]) {
          paintSlab(P, shapeRect(sx, 50, 7, 164), WOOD, 0, { z: Z.WALL - 0.004, bevel: 1, occ: 0 });
        }
        // Horizontal wooden knife rail across back wall (x=172..342, y=86)
        paintSlab(P, shapeRect(172, 84, 170, 6), WOOD, 2, { z: Z.WALL - 0.008, bevel: 1, occ: OCC_COVER });
        paintSlab(P, shapeRect(172, 136, 170, 5), WOOD, 2, { z: Z.WALL - 0.008, bevel: 1 }); // lower ledger shelf

        // Left Front Door -> Street (exit_sharpener_front @ x=82, y=182)
        paintNorthernDoor(P, 76, 214, 24, 68, {
          ramp: WOOD, body: 1, double: false, snowStep: false, seed: 502,
        });

        // ★ Hotspot: 糊窗的旧报纸 window recess (EXACT x=76..114, y=82..146 — live newspaper covers when !G.windowTorn!)
        paintSlab(P, shapeRect(72, 78, 46, 72), WOOD, 2, { z: Z.WALL - 0.006, bevel: 2, occ: OCC_COVER });
        // Cold winter daylight sky visible once newspaper is torn off!
        putBox(P, 76, 82, 38, 64, SKY[5], Z.WALL - 0.007, 0, 64);
        putBox(P, 76, 82, 38, 26, SKY[6], Z.WALL - 0.008, 0, 72);
        // Distant frosty alley roof edge glimpsed outside window
        putBox(P, 76, 128, 38, 18, STONE[2], Z.WALL - 0.008);
        putBox(P, 76, 126, 38, 3, ASH[5], Z.WALL - 0.009);
        // Wooden muntin crossbars
        putBox(P, 94, 82, 2, 64, WOOD[1], Z.WALL - 0.010);
        putBox(P, 76, 112, 38, 2, WOOD[1], Z.WALL - 0.010);
        // Torn yellow newspaper glue remnants clinging to frame perimeter
        putBox(P, 76, 82, 5, 8, PAPER[3], Z.WALL - 0.011);
        putBox(P, 108, 134, 6, 12, PAPER[2], Z.WALL - 0.011);

        // ★ Hotspot: 17 把旧报纸包菜刀 (sharp_knives @ x=176..336, y=88..132, center 256, 108)
        // Literally 17 distinct cleavers neatly hung side-by-side on nails, wrapped in yellowed newspaper with twine & surnames!
        for (let k = 0; k < 17; k++) {
          const kx = 177 + k * 9 + (k > 8 ? 2 : 0);
          const tilt = (k % 3 === 1) ? 1 : 0;
          const kh = 24 + ((k * 5) % 6);
          // Iron nail & dark hemp string loop
          putBox(P, kx + 3, 86, 2, 2, STEEL[4], Z.WALL - 0.011);
          putBox(P, kx + 3, 88, 1, 5, PAPER[1], Z.WALL - 0.010);
          // Wooden cylindrical cleaver handle sticking upward
          putBox(P, kx + 2, 92 + tilt, 3, 8, WOOD[3], Z.WALL - 0.011);
          // Rectangular cleaver blade wrapped neatly in folded newspaper!
          const pTone = k % 3 === 0 ? PAPER[3] : (k % 3 === 1 ? PAPER[4] : PAPER[2]);
          putBox(P, kx, 100 + tilt, 7, kh, pTone, Z.WALL - 0.011);
          putBox(P, kx + 6, 100 + tilt, 1, kh, PAPER[1], Z.WALL - 0.012); // crisp shadow edge
          // Twine band & tiny dark ink surname smudge in middle
          putBox(P, kx, 108 + tilt, 7, 1, WOOD[1], Z.WALL - 0.012);
          putBox(P, kx + 2, 112 + tilt, 3, 4, COAL[1], Z.WALL - 0.012);
          // Occasional glinting steel corner peeking out bottom of newspaper!
          if (k % 4 === 0) putBox(P, kx + 1, 100 + tilt + kh, 4, 2, STEEL[5], Z.WALL - 0.012);
        }

        // Stacked spare fine whetstones, oil can & rag jars on lower wall shelf (y=141)
        putBox(P, 184, 129, 14, 7, STONE[3], Z.WALL - 0.010);
        putBox(P, 202, 130, 12, 6, STONE[4], Z.WALL - 0.010);
        paintRound(P, 'cylinder', [298, 124, 9, 12], STEEL, 3, { z: Z.WALL - 0.010 });
        putBox(P, 314, 126, 14, 10, PAPER[2], Z.WALL - 0.010);

        // ★ Hotspot: 地上的碎报纸角 (sharp_paper_scrap @ x=142, y=218) — crisp pale triangular torn scraps on dark floor!
        paintMass(P, shapePoly([133, 222, 144, 214, 152, 221, 141, 226]), PAPER, 4, {
          z: Z.SURFACE - 0.002, edge: false, round: 1,
        });
        putBox(P, 139, 218, 7, 1, COAL[2], Z.SURFACE - 0.003);
        putBox(P, 141, 221, 5, 1, COAL[2], Z.SURFACE - 0.003);
        paintMass(P, shapePoly([150, 224, 156, 220, 160, 225]), PAPER, 3, {
          z: Z.SURFACE - 0.002, edge: false, round: 1,
        });

        // ★ Hotspot: 磨刀长凳 (sharp_bench @ x=222, y=202; live ice basin at x=180/192, y=179!)
        // Heavy splayed mortise-and-tenon wooden legs
        paintSlab(P, shapePoly([182, 197, 192, 197, 186, 224, 176, 224]), WOOD, 1, { z: Z.PROP - 0.008, bevel: 1, occ: OCC_CAST });
        paintSlab(P, shapePoly([258, 197, 268, 197, 274, 224, 264, 224]), WOOD, 1, { z: Z.PROP - 0.008, bevel: 1, occ: OCC_CAST });
        // Horizontal tie stretcher & dark steel bucket beneath bench
        putBox(P, 184, 211, 82, 4, WOOD[1], Z.PROP - 0.007);
        paintRound(P, 'cylinder', [216, 206, 16, 18], STEEL, 2, { z: Z.PROP - 0.006 });
        // Thick grease-blackened long bench plank (x=172..278, y=185..198)
        paintSlab(P, shapeRect(172, 185, 106, 13), WOOD, 2, {
          z: Z.PROP - 0.010, bevel: 2, patternKind: 'boards', cell: [28, 5], occ: OCC_CAST, seed: 510,
        });
        // Dark oil/grit slurry grime staining the top face everywhere EXCEPT the missing stone slot!
        putBox(P, 174, 186, 59, 6, COAL[1], Z.PROP - 0.011);
        putBox(P, 263, 186, 13, 6, COAL[1], Z.PROP - 0.011);

        // ★★★ UNMARKED TRUE-ENDING HOTSPOT: 干净木槽 (sharp_slot_hidden @ x=248, y=182)!
        // NO HUD diamond! Visually unmistakable clean pale raw-wood rectangular notch where the coarse stone was lifted out!
        putBox(P, 234, 182, 28, 9, WOOD[0], Z.PROP - 0.012);        // dark recessed collar rim
        paintSlab(P, shapeRect(236, 183, 24, 6), PAPER, 4, {       // strikingly clean bright raw-wood depression!
          z: Z.PROP - 0.013, bevel: 1, profile: 'groove',
        });
        putBox(P, 237, 185, 22, 2, WOOD[5], Z.PROP - 0.014);       // fresh dry pale timber sheen
        // Tiny wooden stop-cleats flanking the empty stone slot
        putBox(P, 232, 181, 3, 7, WOOD[3], Z.PROP - 0.014);
        putBox(P, 261, 181, 3, 7, WOOD[3], Z.PROP - 0.014);

        // Right Rear Door -> Backyard (exit_sharpener_back @ x=396, y=180)
        paintNorthernDoor(P, 396, 214, 28, 78, {
          ramp: WOOD, body: 1, double: false, snowStep: false, seed: 515,
        });
        // Newspaper strips stuffed around rear door seam
        putBox(P, 381, 142, 3, 68, PAPER[2], Z.WALL - 0.014);
        putBox(P, 409, 146, 3, 64, PAPER[2], Z.WALL - 0.014);

        // ★ Hotspot: Old Li hunched corpse silhouette + dead white-ash stove (sharp_corpse_3d @ x=338, y=196)
        paintRoomCorpseLi(P, 318, 220, Z.SURFACE - 0.012);

        // Cold disconnected stove flue climbing above Old Li into the ceiling (taped with rag)
        paintRound(P, 'cylinder', [352, 52, 8, 98], COAL, 1, { z: Z.WALL - 0.010, light: MAT_METAL });
        putBox(P, 350, 96, 12, 6, PAPER[2], Z.WALL - 0.011);

        finishLayerAO(P, 6);
      },
    },
  ];
}

// ============================================================================
// SCENE 6: 老陈煤球店内景 (Old Chen's Coal Shop — 520×270)
// ============================================================================
export function makeCoalStages() {
  const SW = SCENE_SIZES.coal[0]; // 520
  return [
    {
      name: 'coal_room',
      paint(ctx) {
        const P = ctx.layers.surface;
        buildInteriorShell(P, {
          w: SW, h: H,
          back: [54, 42, SW - 54, 214],
          vp: [260, 128],
          wallRamp: BRICK, wallBody: 2, wallPattern: 'courses', wallCell: [18, 8],
          wallWear: 0.44,
          floorRamp: COAL, floorBody: 1, floorPattern: 'grain', floorCell: 9,
          floorWear: 0.56,
          ceilRamp: COAL, ceilBody: 0,
          stainRamp: COAL, beamRamp: WOOD,
          frameW: 18, topFrameH: 12,
          seed: 601,
        });

        // Exposed heavy ceiling ridge beam + porcelain ceiling rosette at EXACT x=256, y=32 (bulb cord anchor!)
        paintSlab(P, shapeRect(54, 26, SW - 108, 7), WOOD, 1, { z: Z.PROP - 0.010, bevel: 1, occ: OCC_COVER });
        paintRound(P, 'sphere', [252, 29, 8, 6], TILE, 5, { z: Z.PROP - 0.012 });

        // High soot-darkened cobweb window frame on upper right wall
        paintSlab(P, shapeRect(318, 60, 44, 28), WOOD, 1, { z: Z.WALL - 0.008, bevel: 1 });
        putBox(P, 321, 63, 38, 22, SKY[1], Z.WALL - 0.009, 0, 14);
        putBox(P, 339, 63, 2, 22, WOOD[1], Z.WALL - 0.010);

        // Left Front Door -> Street (exit_coal_front @ x=74, y=182)
        paintNorthernDoor(P, 74, 214, 34, 80, {
          ramp: WOOD, body: 1, double: false, snowStep: false, seed: 602,
        });

        // ★ Hotspot: 红砖墙上的粉笔字 (coal_chalk @ x=114..186, y=86..122, center 148, 104)
        // Soot-darkened red brick patch w/ ugly, raw, crooked hand-scrawled chalk tally/character strokes (ZERO fillText!)
        paintMass(P, shapeBlob(150, 104, 39, 20, { amp: 0.22, lobes: 6, seed: 604 }), BRICK, 1, {
          z: Z.WALL - 0.004, round: 2, wear: 0.4, seed: 604,
        });
        // Two crooked rows of raw hand-scrawled chalk glyph-like marks & tally ticks (intentionally rough & ugly!)
        const chalkRows = [
          [120, 93, 127, 94], [123, 91, 122, 100], [120, 99, 128, 98],
          [133, 92, 140, 91], [134, 92, 133, 99], [139, 92, 138, 100], [134, 96, 139, 96],
          [145, 94, 154, 93], [148, 90, 147, 101], [146, 98, 153, 100],
          [160, 92, 168, 93], [164, 92, 162, 100], [168, 96, 174, 98],
          // Second row: slanted jagged tally marks & crossed-out debt lines ("正" tally vibe)
          [124, 108, 133, 107], [128, 108, 128, 116], [128, 112, 133, 112], [125, 111, 125, 116], [122, 116, 134, 115],
          [140, 107, 149, 108], [144, 108, 143, 116], [141, 115, 150, 115],
          [156, 109, 164, 108], [159, 107, 160, 116], [168, 108, 176, 114], [176, 108, 167, 115],
        ];
        for (let i = 0; i < chalkRows.length; i++) {
          const [x0, y0, x1, y1] = chalkRows[i];
          drawSeg(P, x0, y0, x1, y1, ASH[5], Z.WALL - 0.009, 1, 610 + i, 0.22);
        }
        // Stray horizontal chalk strikeout smudge
        drawSeg(P, 120, 103, 174, 104, ASH[3], Z.WALL - 0.008, 1, 640, 0.45);

        // ★ Hotspot: 齐胸高黑煤垛 (coal_heap @ x=92..172, y=132..224, center 130, 170)
        // Stepped monumental stacks of cylindrical 12-hole northern honeycomb coal briquettes (蜂窝煤)!
        paintMass(P, shapePoly([90, 224, 94, 148, 116, 132, 148, 134, 168, 154, 176, 224]), COAL, 0, {
          z: Z.PROP - 0.006, round: 4, occ: OCC_CAST, seed: 615,
        });
        // Individual neatly tiered cylindrical briquettes with crisp rim highlights & iconic 2px hole dots!
        const tiers = [
          { y: 138, x0: 112, count: 4 },
          { y: 149, x0: 102, count: 6 },
          { y: 160, x0: 96, count: 7 },
          { y: 171, x0: 94, count: 8 },
          { y: 182, x0: 93, count: 8 },
          { y: 193, x0: 92, count: 8 },
          { y: 204, x0: 92, count: 8 },
          { y: 215, x0: 92, count: 8 },
        ];
        for (let r = 0; r < tiers.length; r++) {
          const t = tiers[r];
          for (let c = 0; c < t.count; c++) {
            const bx = t.x0 + c * 10 + (r % 2) * 2;
            const shade = ((r + c) % 3 === 0) ? 2 : 1;
            putBox(P, bx, t.y, 9, 10, COAL[shade], Z.PROP - 0.008);
            putBox(P, bx, t.y, 9, 1, STONE[3], Z.PROP - 0.009);       // crisp top rim catchlight for B&W pop!
            putBox(P, bx + 8, t.y, 1, 10, INK, Z.PROP - 0.009);      // seam shadow
            // Signature honeycomb hole dots (2×2 crisp black pinholes)
            putBox(P, bx + 2, t.y + 3, 2, 2, INK, Z.PROP - 0.010);
            putBox(P, bx + 5, t.y + 3, 2, 2, INK, Z.PROP - 0.010);
            putBox(P, bx + 3, t.y + 6, 2, 2, INK, Z.PROP - 0.010);
          }
        }
        // Long steel coal tongs leaning against right flank of stack
        drawSeg(P, 174, 223, 166, 178, STEEL[3], Z.PROP - 0.011, 2);
        // Loose crushed coal crumbs spilling onto floor
        for (let i = 0; i < 14; i++) {
          const cx = 94 + Math.round(hash2(i, 1, 619) * 86);
          const cy = 221 + Math.round(hash2(i, 2, 619) * 6);
          putBox(P, cx, cy, 3, 2, i % 3 === 0 ? COAL[3] : COAL[0], Z.SURFACE - 0.002);
        }

        // ---- Heavy Scarred Wooden Counter / Shop Desk (x=196..304, y=170..226) ----
        paintSlab(P, shapeRect(198, 176, 104, 48), WOOD, 1, {
          z: Z.PROP - 0.009, bevel: 2, patternKind: 'boards', cell: [9, 24], occ: OCC_CAST, seed: 620,
        });
        // Coal dust smudging lower apron
        putBox(P, 198, 210, 104, 14, COAL[1], Z.PROP - 0.010);
        // Overhanging beveled wooden counter top
        paintSlab(P, shapeRect(194, 170, 112, 8), WOOD, 3, {
          z: Z.PROP - 0.012, bevel: 2, occ: OCC_COVER, seed: 621,
        });
        // Open account ledger book & abacus on right half of counter
        paintSlab(P, shapeRect(246, 166, 26, 5), PAPER, 3, { z: Z.PROP - 0.013, bevel: 1 });
        paintSlab(P, shapeRect(276, 167, 18, 4), WOOD, 2, { z: Z.PROP - 0.013, bevel: 1 });
        for (let ax = 278; ax < 292; ax += 3) putBox(P, ax, 168, 2, 2, COAL[0], Z.PROP - 0.014);

        // ★ Hotspot: 破旧的收音机 (coal_radio @ x=212, y=168) — classic 1990s transistor cassette radio w/ dial & tilted antenna!
        paintSlab(P, shapeRect(202, 155, 22, 15), COAL, 2, {
          z: Z.PROP - 0.014, bevel: 1, occ: OCC_CAST, light: MAT_METAL, seed: 624,
        });
        // Speaker grille (left) + glowing faint amber tuning dial scale (right)
        putBox(P, 204, 158, 10, 9, COAL[0], Z.PROP - 0.015);
        for (let gy = 159; gy <= 165; gy += 2) putBox(P, 205, gy, 8, 1, STEEL[3], Z.PROP - 0.016);
        putBox(P, 215, 158, 7, 4, LAMP[3], Z.PROP - 0.015, 0, 35); // warm frequency dial
        putBox(P, 218, 158, 1, 4, BLOOD[5], Z.PROP - 0.016);       // tuning needle
        putBox(P, 216, 164, 2, 2, STEEL[5], Z.PROP - 0.016);       // volume knob
        putBox(P, 220, 164, 2, 2, STEEL[5], Z.PROP - 0.016);       // tuner knob
        // Wire carry handle & slanted telescoping steel antenna
        putBox(P, 206, 152, 14, 2, STEEL[3], Z.PROP - 0.015);
        drawSeg(P, 221, 155, 232, 141, STEEL[5], Z.PROP - 0.015, 1);

        // ★ Hotspot: 柜台根下的残雪与暗红血印 (coal_snow_blood @ x=298, y=204; live blood drop falls at x=318, y=208..228!)
        paintMass(P, shapeBlob(308, 224, 24, 5, { amp: 0.25, lobes: 6, seed: 626 }), ASH, 5, {
          z: Z.SURFACE - 0.002, round: 2, light: MAT_SNOW, seed: 626,
        });
        paintSurface(P, shapeBlob(314, 225, 12, 3.5, { amp: 0.22, lobes: 5, seed: 627 }), formFlat(), {
          ramp: BLOOD, body: 3, light: MAT_BLOOD,
        }, { z: Z.SURFACE - 0.004 });
        // Blood overhang lip at crate/counter drip point (x=318, y=206)
        putBox(P, 304, 174, 18, 34, WOOD[1], Z.PROP - 0.007);
        paintSlab(P, shapeRect(302, 186, 20, 22), WOOD, 2, { z: Z.PROP - 0.009, bevel: 1 });
        putBox(P, 315, 204, 6, 4, BLOOD[3], Z.PROP - 0.012);

        // Hanging iron beam-scale pan (杆秤 / 铁秤盘) right beside Old Chen — gleaming razor glint resting on pan!
        cable(P, 358, 42, 358, 126, { color: COAL[3], sag: 0, z: Z.PROP - 0.010 });
        putBox(P, 340, 124, 38, 2, STEEL[4], Z.PROP - 0.012); // scale beam
        drawSeg(P, 346, 126, 338, 144, STEEL[3], Z.PROP - 0.011, 1);
        drawSeg(P, 346, 126, 354, 144, STEEL[3], Z.PROP - 0.011, 1);
        paintSlab(P, shapePoly([334, 144, 358, 144, 354, 149, 338, 149]), STEEL, 3, {
          z: Z.PROP - 0.012, bevel: 1, light: MAT_METAL,
        });
        putBox(P, 341, 142, 9, 2, COAL[0], Z.PROP - 0.013);  // black horn handle
        putBox(P, 344, 141, 6, 1, STEEL[5], Z.PROP - 0.014); // gleaming steel razor blade!
        // Iron counterweight hanging from right end of beam
        cable(P, 372, 126, 372, 138, { color: STEEL[3], sag: 0, z: Z.PROP - 0.011 });
        putBox(P, 369, 138, 6, 7, COAL[1], Z.PROP - 0.012);

        // ★ Hotspot: Old Chen slumped backward against rough timber crate behind counter (coal_corpse_3d @ x=364, y=188)
        paintRoomCorpseChen(P, 332, 221, Z.SURFACE - 0.012);

        // ★ Heavy Bolted Rear Door -> Backyard (exit_coal_back @ x=444, y=178)
        paintNorthernDoor(P, 444, 214, 38, 84, {
          ramp: WOOD, body: 1, double: false, bolted: true, snowStep: false, seed: 632,
        });
        // Wind-blown white snow wedge drifted under bottom gap of rear door!
        paintMass(P, shapePoly([424, 214, 464, 214, 456, 222, 430, 221]), ASH, 5, {
          z: Z.SURFACE - 0.002, round: 2, light: MAT_SNOW, seed: 633,
        });

        finishLayerAO(P, 6);
      },
    },
  ];
}

// ============================================================================
// SCENE 7: 后院与冰封河滩 (Backyard & Frozen Riverbank — 860×270)
// ============================================================================
export function makeBackyardStages() {
  const SW = SCENE_SIZES.backyard[0]; // 860
  return [
    ...makeWinterExteriorBackdrop(700, { river: true, cranes: true, factory: false, nearPoles: false }),
    {
      name: 'backyard_main',
      paint(ctx) {
        const P = ctx.layers.surface;

        // ---- Left Snowy Alley Return Mouth (x=0..100, by_go_alley @ x=64, y=182) ----
        wallCourse(P, 0, 108, 38, ROOM_GROUND - 112, { ramp: STONE, body: 1, courses: 'block', pitch: 6, seed: 701 });
        paintSnowEave(P, 0, 105, 40, 5, Z.WALL - 0.008, 702, 0);
        // Side alley recess leading back to street_shops
        putBox(P, 38, 128, 64, 72, SKY[4], Z.WALL + 0.004);
        paintTilted(P, shapePoly([38, 112, 62, 134, 62, 198, 38, 212]), STONE, 1, {
          z: Z.WALL + 0.002, yaw: 60, patternKind: 'courses', cell: [12, 6],
        });

        // ---- Three Distinct Rear Shop Facades Aligned to Doors (168, 312, 462)! ----
        // 1. Barber Shop Rear (x=102..242, door @ x=168) — weathered whitewashed tile/plaster
        wallCourse(P, 102, 106, 140, 94, { ramp: TILE, body: 3, courses: 'block', pitch: 7, vary: 0.28, seed: 710 });
        paintTiledShopRoof(P, 98, 76, 148, 32, Z.WALL - 0.010, 711, 0.84);
        paintNorthernDoor(P, 168, 200, 32, 64, { ramp: WOOD, body: 2, seed: 712 });
        // Rear hanging clothesline w/ two stiff frozen grey towels!
        cable(P, 108, 148, 148, 150, { color: COAL[1], sag: 3, z: Z.WALL - 0.010 });
        putBox(P, 114, 150, 9, 14, STONE[4], Z.WALL - 0.011);
        putBox(P, 128, 151, 9, 13, TILE[5], Z.WALL - 0.011);
        // Small frosted rear transom window
        putBox(P, 200, 144, 24, 18, COAL[1], Z.WALL - 0.008);
        putBox(P, 211, 144, 2, 18, WOOD[2], Z.WALL - 0.009);
        putBox(P, 199, 162, 26, 2, ASH[5], Z.WALL - 0.009);

        // 2. Sharpener Shop Rear (x=244..382, door @ x=312) — sunken dark timber plank shack
        wallCourse(P, 244, 118, 138, 82, { ramp: WOOD, body: 1, courses: 'plank', pitch: 5, vary: 0.42, seed: 715 });
        paintTiledShopRoof(P, 240, 90, 146, 30, Z.WALL - 0.010, 716, 0.88);
        paintNorthernDoor(P, 312, 200, 30, 62, { ramp: WOOD, body: 1, newspaperSeal: true, seed: 717 });
        // Stacked split firewood tucked under eaves
        for (let fy = 182; fy < 199; fy += 5) {
          for (let fx = 254; fx < 286; fx += 6) {
            putBox(P, fx, fy, 5, 4, (fx + fy) % 2 === 0 ? WOOD[2] : WOOD[3], Z.WALL - 0.008);
          }
        }
        putBox(P, 253, 180, 34, 2, ASH[5], Z.WALL - 0.009);

        // 3. Coal Shop Rear (x=384..528, door @ x=462) — soot-darkened red brick
        wallCourse(P, 384, 100, 144, 100, { ramp: BRICK, body: 2, courses: 'block', pitch: 6, vary: 0.36, seed: 720 });
        paintTiledShopRoof(P, 380, 70, 152, 32, Z.WALL - 0.010, 721, 0.76);
        paintNorthernDoor(P, 462, 200, 34, 66, { ramp: WOOD, body: 1, bolted: true, seed: 722 });
        // Spare honeycomb coal rack beside coal back door
        paintMass(P, shapePoly([494, 200, 498, 174, 520, 176, 524, 200]), COAL, 0, { z: Z.WALL - 0.008, round: 3, seed: 723 });
        putBox(P, 497, 173, 22, 3, ASH[5], Z.WALL - 0.009);

        // ---- Open Frozen River & Distant Misty Wreck (x=528..860, by_river @ x=688, y=166) ----
        // Wide pale-silver frozen river surface extending smoothly from distant dike (y=146) to snowbank edge (y=204)
        paintSurface(P, shapeRect(528, 146, SW - 528, 62), formPlane({
          origin: [700, 210], horizon: 138, vanish: 720, pitch: 72,
        }), {
          ramp: TILE,
          body: 4,
          pattern: patternOf('streaks', { along: 'h', cell: 7, amount: 0.28, seed: 730 }),
          wear: 0.25,
          light: MAT_ICE,
          seed: 730,
        }, { z: Z.SURFACE + 0.006 });

        // Crisp pressure-crack lines fanning across frozen ice sheet (signature B&W graphic texture!)
        drawSeg(P, 578, 198, 646, 176, STONE[1], Z.SURFACE + 0.004, 1, 731);
        drawSeg(P, 646, 176, 688, 171, STONE[2], Z.SURFACE + 0.004, 1, 732);
        drawSeg(P, 646, 176, 670, 192, STONE[1], Z.SURFACE + 0.004, 1, 733);
        drawSeg(P, 722, 188, 782, 168, STONE[2], Z.SURFACE + 0.004, 1, 734);
        drawSeg(P, 580, 199, 644, 178, TILE[6], Z.SURFACE + 0.003, 1, 735, 0.3); // bright fracture catchlight
        // Wind-blown snow ribbons drifted across river ice
        for (const [sx, sy, sw] of [[604, 188, 36], [662, 182, 48], [734, 175, 42], [620, 164, 28]]) {
          paintMass(P, shapeEllipse(sx, sy, sw / 2, 2.5), ASH, 5, { z: Z.SURFACE + 0.003, edge: false, round: 1 });
        }

        // ★ Easter Egg: Return of the Obra Dinn! Half-sunk wooden ship wreck in river mist (x=668..748, y=118..164)!
        // Tilted ghostly wooden hull trapped in frozen ice
        paintSlab(P, shapePoly([
          668, 146, 742, 140, 748, 154, 732, 162, 678, 162, 666, 155,
        ]), WOOD, 1, { z: Z.WALL - 0.004, bevel: 1, patternKind: 'boards', cell: [16, 4], seed: 738 });
        // Raised stern quarterdeck + gunwale snow ridge
        paintSlab(P, shapePoly([718, 133, 744, 130, 746, 141, 718, 142]), WOOD, 1, { z: Z.WALL - 0.005, bevel: 1 });
        drawSeg(P, 668, 145, 743, 139, ASH[5], Z.WALL - 0.006, 2, 739, 0.25);
        // Two snapped leaning masts + ragged yardarm & frozen rigging cables
        drawSeg(P, 694, 144, 688, 108, COAL[1], Z.WALL - 0.005, 2);
        drawSeg(P, 719, 138, 715, 114, COAL[1], Z.WALL - 0.005, 2);
        drawSeg(P, 678, 120, 702, 117, COAL[2], Z.WALL - 0.005, 1);
        cable(P, 688, 110, 668, 145, { color: STONE[2], sag: 3, z: Z.WALL - 0.004 });
        cable(P, 688, 112, 716, 118, { color: STONE[2], sag: 4, z: Z.WALL - 0.004 });
        // Tiny faded pixel-art hull lettering "OBRA..." (zero fillText!)
        const lx = 682; const ly = 150;
        // O
        putBox(P, lx, ly, 4, 5, PAPER[4], Z.WALL - 0.007); putBox(P, lx + 1, ly + 1, 2, 3, WOOD[1], Z.WALL - 0.008);
        // b
        putBox(P, lx + 6, ly - 1, 1, 6, PAPER[4], Z.WALL - 0.007); putBox(P, lx + 7, ly + 2, 2, 3, PAPER[4], Z.WALL - 0.007); putBox(P, lx + 7, ly + 3, 1, 1, WOOD[1], Z.WALL - 0.008);
        // r
        putBox(P, lx + 11, ly + 2, 1, 3, PAPER[4], Z.WALL - 0.007); putBox(P, lx + 12, ly + 2, 2, 1, PAPER[4], Z.WALL - 0.007);
        // a
        putBox(P, lx + 15, ly + 2, 3, 3, PAPER[4], Z.WALL - 0.007); putBox(P, lx + 16, ly + 3, 1, 1, WOOD[1], Z.WALL - 0.008);
        // fading chips "..."
        putBox(P, lx + 20, ly + 4, 1, 1, PAPER[3], Z.WALL - 0.007);
        putBox(P, lx + 23, ly + 4, 1, 1, PAPER[2], Z.WALL - 0.007);
        // Ice-rim collar fused around wreck waterline
        paintMass(P, shapePoly([664, 161, 742, 160, 746, 165, 662, 165]), ASH, 5, { z: Z.WALL - 0.007, round: 1, edge: false });

        // ---- Untouched Blanketing Snow Yard Ground (y=198..270) ----
        const snowYard = shapeRect(0, 198, SW, H - 198);
        paintSurface(P, snowYard, formPlane({
          origin: [SW / 2, H], horizon: 130, vanish: SW / 2, pitch: 68,
        }), {
          ramp: ASH,
          body: 5,
          pattern: patternOf('grain', { cell: 11, seed: 740 }),
          wear: 0.16,
          vary: 0.14,
          occ: 255,
          light: MAT_SNOW,
          seed: 740,
        }, { z: Z.SURFACE });
        // Jagged frosty embankment edge dropping onto frozen river (x=528..860)
        for (let rx = 528; rx < SW; rx += 8) {
          const drop = Math.round(hash2(rx, 1, 741) * 5);
          putBox(P, rx, 197 + drop, 9, 4, STONE[2], Z.SURFACE - 0.001);
          putBox(P, rx, 196 + drop, 9, 2, ASH[5], Z.SURFACE - 0.002);
        }
        // Subtle gentle snowdrift shadow contours across foreground
        for (const [dx, dy, dw] of [[140, 242, 90], [340, 250, 110], [540, 246, 100], [720, 240, 95]]) {
          paintMass(P, shapeEllipse(dx, dy, dw / 2, 5), STONE, 5, { z: Z.SURFACE - 0.001, edge: false, round: 2 });
        }

        // ★ Hotspot: 雪地上的三行脚印 (by_prints @ x=276, y=214)
        // Diverging straight from round stone table (366, 214) to the 3 rear doors (168, 200), (312, 200), (462, 200)!
        const tracks = [
          { x0: 348, y0: 218, x1: 168, y1: 202, steps: 14 }, // to Barber rear door
          { x0: 360, y0: 214, x1: 312, y1: 202, steps: 7 },  // to Sharpener rear door
          { x0: 386, y0: 216, x1: 462, y1: 202, steps: 9 },  // to Coal rear door
        ];
        for (const tr of tracks) {
          for (let i = 0; i <= tr.steps; i++) {
            const t = i / tr.steps;
            const fx = Math.round(tr.x0 + (tr.x1 - tr.x0) * t);
            const fy = Math.round(tr.y0 + (tr.y1 - tr.y0) * t + ((i % 2 === 0) ? -2 : 2));
            putBox(P, fx - 2, fy, 5, 2, STONE[1], Z.SURFACE - 0.004);
            putBox(P, fx - 1, fy + 2, 4, 1, STONE[3], Z.SURFACE - 0.003);
          }
        }

        // ★ Hotspot: 石桌桌面 (by_table @ x=366, y=192) — round stone table, 3 stools, 3 overturned enamel mugs!
        // Ground shadow under table & stools
        paintSurface(P, shapeEllipse(366, 222, 34, 6), formFlat(), { ramp: STONE, body: 3 }, { z: Z.SURFACE - 0.003 });
        // 3 round stone stools flanking table (Z.SURFACE - 0.012 sits cleanly ON TOP of snow yard Z.SURFACE=0.42 & BEHIND actor Z.ACTOR=0.38!)
        for (const [sx, sy] of [[332, 210], [400, 210], [366, 216]]) {
          paintRound(P, 'cylinder', [sx - 7, sy, 14, 11], STONE, 2, { z: Z.SURFACE - 0.012, depth: 1, occ: OCC_CAST });
          putBox(P, sx - 8, sy - 1, 16, 3, ASH[5], Z.SURFACE - 0.014); // snow seat cap
        }
        // Central stone pedestal & thick granite tabletop slab
        paintRound(P, 'cylinder', [357, 198, 18, 22], STONE, 2, { z: Z.SURFACE - 0.014, depth: 1, occ: OCC_CAST });
        paintSlab(P, shapePoly([340, 190, 392, 190, 396, 199, 336, 199]), STONE, 4, {
          z: Z.SURFACE - 0.018, depth: 1, bevel: 2, occ: OCC_COVER, seed: 745,
        });
        putBox(P, 341, 189, 50, 2, ASH[5], Z.SURFACE - 0.019); // frost dusting
        // 3 faint tool-mark hints on tabletop (stone dent, coal-ash ring, oil glint)
        putBox(P, 348, 192, 5, 2, STONE[2], Z.SURFACE - 0.020);
        putBox(P, 364, 191, 6, 3, COAL[0], Z.SURFACE - 0.020);
        putBox(P, 378, 192, 5, 2, LAMP[3], Z.SURFACE - 0.020);
        // 3 overturned snow-dusted white enamel mugs
        for (const mx of [350, 365, 381]) {
          paintRound(P, 'cylinder', [mx - 3, 184, 6, 6], TILE, 5, { z: Z.SURFACE - 0.021, depth: 1 });
          putBox(P, mx - 3, 189, 6, 1, BARBER_BLUE[2], Z.SURFACE - 0.022); // blue rim upside down
          putBox(P, mx - 2, 183, 4, 1, ASH[5], Z.SURFACE - 0.022);         // snow hat on mug bottom
        }

        // ★ Hotspot: 半埋在土里的汽水瓶盖 (by_cap @ x=428, y=220) — tiny Fallout bottle cap in thawed dirt patch!
        paintMass(P, shapeEllipse(428, 222, 8, 3), WOOD, 1, { z: Z.SURFACE - 0.003, edge: false, round: 1 });
        paintRound(P, 'sphere', [425, 219, 6, 5], BLOOD, 4, { z: Z.SURFACE - 0.005 });
        putBox(P, 426, 220, 3, 1, STEEL[5], Z.SURFACE - 0.006); // bright crimped metallic glint!

        // ★ Low Crumbling Courtyard Brick Wall (x=526..602, EXACT TOP AT y=134 for live Rusty Lake crow @ x=564, y=132!)
        wallCourse(P, 526, 136, 76, ROOM_GROUND - 136, {
          ramp: BRICK, body: 2, courses: 'block', pitch: 6, vary: 0.42, seed: 750,
        });
        // Flat weathered concrete coping ledge at EXACT y=134..137 right beneath crow's feet (559..572)
        paintSlab(P, shapeRect(524, 134, 72, 4), STONE, 3, {
          z: Z.WALL - 0.009, bevel: 1, occ: OCC_COVER,
        });
        putBox(P, 525, 133, 28, 2, ASH[5], Z.WALL - 0.010); // snow left of crow
        putBox(P, 576, 133, 18, 2, ASH[5], Z.WALL - 0.010); // snow right of crow
        // Crumbling stepped right end of wall + fallen bricks in snow
        putBox(P, 594, 134, 10, 18, SKY[5], Z.WALL - 0.002);
        putBox(P, 602, 220, 6, 4, BRICK[2], Z.PROP - 0.005);
        putBox(P, 610, 223, 5, 3, BRICK[1], Z.PROP - 0.005);

        // Withered winter river reeds swaying along snowy shoreline (x=616..796)
        for (let rx = 618; rx < 792; rx += 9) {
          if (hash2(rx, 1, 760) < 0.35) continue;
          const rh = 14 + Math.round(hash2(rx, 2, 760) * 18);
          const lean = 3 + Math.round(hash2(rx, 3, 760) * 5);
          drawSeg(P, rx, 204, rx + lean, 204 - rh, PAPER[1], Z.PROP - 0.006, 1);
          putBox(P, rx + lean - 1, 204 - rh - 2, 2, 4, PAPER[3], Z.PROP - 0.007); // feathery reed plume
        }

        // ---- Right air-wall (x=766..860, by_fog @ x=808, y=182): Thick soft-drifting winter river fog ----
        paintSoftFogBank(P, 764, SW, 64, ROOM_GROUND + 4, false, Z.PROP - 0.014, 777);
        // Half-buried tilted wooden mooring post emerging from right fog
        paintSlab(P, shapePoly([792, 186, 798, 187, 795, 218, 789, 218]), WOOD, 1, { z: Z.PROP - 0.015, bevel: 1 });
        putBox(P, 792, 185, 6, 2, ASH[5], Z.PROP - 0.016);

        finishLayerAO(P, 5);
        finishPlanarReflection(P, 196, { gain: 0.44, stretch: 1.2 });
      },
    },
  ];
}

// ============================================================================
// SCENE 8: 派出所后院垃圾桶 (Precinct Compound Yard & Slop Drum — 760×270)
// ============================================================================
export function makeTrashStages() {
  const SW = SCENE_SIZES.trash[0]; // 760
  return [
    ...makeWinterExteriorBackdrop(800, { cranes: true, factory: true, nearPoles: true }),
    {
      name: 'trash_main',
      paint(ctx) {
        const P = ctx.layers.surface;
        paintSlushStreetRoad(P, SW, 810, { ruts: false });

        // ---- Left Precinct Rear Brick Building & Door (x=0..168, protagonist walks back to x=76!) ----
        wallCourse(P, 0, 74, 166, ROOM_GROUND - 78, {
          ramp: STONE, body: 2, courses: 'block', pitch: 6, vary: 0.28, seed: 811,
        });
        paintSlab(P, shapeRect(0, 68, 172, 8), STONE, 3, { z: Z.WALL - 0.008, bevel: 2, occ: OCC_COVER });
        paintSnowEave(P, 0, 64, 172, 5, Z.WALL - 0.010, 812, 18);
        // Precinct rear door (x=82)
        paintNorthernDoor(P, 82, ROOM_GROUND - 4, 42, 82, {
          ramp: COAL, body: 2, double: false, transom: true, seed: 813,
        });
        // Small enamel doorway shield lamp & weathered plaque beside door
        paintSlab(P, shapeRect(110, 148, 10, 26), TILE, 5, { z: Z.WALL - 0.010, bevel: 1 });
        paintGlyphWord(P, '公', 111, 152, COAL[0], Z.WALL - 0.011, 8, 814, 0.06);
        paintGlyphWord(P, '安', 111, 162, COAL[0], Z.WALL - 0.011, 8, 815, 0.06);
        putBox(P, 78, 128, 8, 5, LAMP[3], Z.WALL - 0.012, 0, 56);
        // High barred precinct office window
        putBox(P, 126, 98, 28, 28, COAL[1], Z.WALL - 0.008);
        for (let bx = 132; bx < 152; bx += 6) putBox(P, bx, 98, 2, 28, STEEL[3], Z.WALL - 0.009);
        putBox(P, 125, 126, 30, 3, ASH[5], Z.WALL - 0.009);

        // ---- Iron-Bar Compound Gate (EXACT x=168..372 — live yellow bulldozer drives BEHIND bars at Z.WALL - 0.002!) ----
        // Brick gate piers flanking x=166 and x=372
        for (const px of [158, 370]) {
          paintSlab(P, shapeRect(px, 84, 18, ROOM_GROUND - 88), BRICK, 2, {
            z: Z.WALL - 0.014, bevel: 2, patternKind: 'courses', cell: [9, 5], occ: OCC_CAST, seed: 820 + px,
          });
          paintSlab(P, shapeRect(px - 3, 79, 24, 6), STONE, 3, { z: Z.WALL - 0.016, bevel: 1 });
          putBox(P, px - 2, 77, 22, 3, ASH[5], Z.WALL - 0.017);
        }
        // Horizontal iron gate crossrails (Z.WALL - 0.016 strictly IN FRONT of live bulldozer Z.WALL - 0.002!)
        putBox(P, 174, 96, 198, 4, COAL[0], Z.WALL - 0.016);
        putBox(P, 174, 160, 198, 3, COAL[0], Z.WALL - 0.016);
        putBox(P, 174, 212, 198, 4, COAL[0], Z.WALL - 0.016);
        // Vertical iron bars with pointed spear finials
        for (let gx = 182; gx <= 364; gx += 13) {
          putBox(P, gx, 94, 3, 126, COAL[0], Z.WALL - 0.016);
          putBox(P, gx, 94, 1, 126, STEEL[2], Z.WALL - 0.017); // crisp cold rim
          putBox(P, gx + 1, 89, 1, 5, STEEL[3], Z.WALL - 0.017); // finial spike
        }
        // Distant snowy demolition street strip behind gate (stays depth-tested at Z.WALL + 0.004 behind bars & bulldozer!)
        _putBox(P, 174, 208, 198, 16, ASH[4], Z.WALL + 0.004);

        // ---- Right Brick Compound Wall w/ Peeling Warning Stripe & Slanted Bike Shed (x=388..760) ----
        wallCourse(P, 388, 92, SW - 388, ROOM_GROUND - 96, {
          ramp: BRICK, body: 2, courses: 'block', pitch: 6, vary: 0.36, seed: 825,
        });
        paintSnowEave(P, 386, 89, SW - 386, 5, Z.WALL - 0.008, 826, 22);
        // Peeling painted white/red institutional slogan band (abstract worn paint blocks, zero fillText!)
        paintSlab(P, shapeRect(408, 114, 176, 14), BLOOD, 1, { z: Z.WALL - 0.004, bevel: 0, wear: 0.5, seed: 827 });
        for (let sx = 418; sx < 576; sx += 18) {
          if (hash2(sx, 1, 828) < 0.2) continue;
          putBox(P, sx, 118, 10, 6, PAPER[3], Z.WALL - 0.005);
          putBox(P, sx + 2, 120, 6, 2, BLOOD[1], Z.WALL - 0.006);
        }

        // Stacked discarded old iron coal stoves & wooden crates near wall (x=402..474)
        paintRound(P, 'cylinder', [406, 192, 22, 30], COAL, 1, { z: Z.PROP - 0.006, occ: OCC_CAST });
        putBox(P, 408, 190, 18, 2, ASH[5], Z.PROP - 0.007);
        paintRound(P, 'cylinder', [432, 198, 20, 24], STONE, 2, { z: Z.PROP - 0.006, occ: OCC_CAST });
        paintSlab(P, shapeRect(454, 188, 26, 34), WOOD, 2, {
          z: Z.PROP - 0.006, bevel: 1, patternKind: 'boards', cell: [12, 6], occ: OCC_CAST,
        });
        putBox(P, 455, 186, 24, 2, ASH[5], Z.PROP - 0.007);

        // ★ Hotspot: 镀锌铁皮馊水桶 (dump_trash @ x=548, y=166; body EXACT x=500..596, y=136..228!)
        // Live closed lid draws at x=498..598, y=130..136; open lid leans at x=598..606, y=146..228!
        // Dark frozen grease-slop spill puddle around base of drum
        paintSurface(P, shapeEllipse(548, 228, 64, 7), formFlat(), {
          ramp: SLOP, body: 1, light: MAT_PUDDLE,
        }, { z: Z.SURFACE - 0.004 });
        // Massive ribbed galvanized steel canteen-slop drum
        paintRound(P, 'cylinder', [500, 136, 96, 91], STEEL, 3, {
          z: Z.PROP - 0.006, depth: 1, occ: OCC_CAST, light: MAT_METAL, seed: 830,
        });
        // Horizontal rolled reinforcing barrel ribs
        for (const ry of [140, 166, 194, 221]) {
          paintSlab(P, shapeRect(498, ry, 100, 5), STEEL, 4, {
            z: Z.PROP - 0.016, depth: 1, bevel: 1, light: MAT_METAL,
          });
          putBox(P, 499, ry + 5, 98, 2, COAL[1], Z.PROP - 0.017);
        }
        // Dents, dried grease drips & rust streaks streaking down from the top rim
        for (let dx = 508; dx < 588; dx += 11) {
          const dh = 10 + Math.round(hash2(dx, 2, 832) * 34);
          putBox(P, dx, 138, 3, dh, SLOP[1], Z.PROP - 0.011);
          if (hash2(dx, 4, 832) > 0.5) putBox(P, dx + 1, 138, 1, dh - 4, SLOP[2], Z.PROP - 0.012);
        }
        // Heavy riveted iron side carry handles
        paintSlab(P, shapeRect(493, 152, 7, 16), COAL, 1, { z: Z.PROP - 0.013, bevel: 1 });
        paintSlab(P, shapeRect(596, 152, 7, 16), COAL, 1, { z: Z.PROP - 0.013, bevel: 1 });
        // Dark interior slop rim shadow (visible under live lid)
        putBox(P, 504, 136, 88, 6, SLOP[0], Z.PROP - 0.011);

        // ---- Slanted Corrugated Rusty Bicycle Shed on Far Right (x=622..756) ----
        paintTilted(P, shapePoly([620, 138, 756, 122, 756, 132, 620, 148]), STEEL, 2, {
          z: Z.PROP - 0.008, pitch: 28, light: MAT_METAL, seed: 840,
        });
        paintSnowEave(P, 620, 134, 136, 4, Z.PROP - 0.009, 841, 18);
        putBox(P, 628, 146, 5, 78, COAL[1], Z.PROP - 0.007);
        putBox(P, 694, 139, 5, 85, COAL[1], Z.PROP - 0.007);
        putBox(P, 748, 132, 5, 92, COAL[1], Z.PROP - 0.007);
        // Silhouettes of two snow-dusted 1990s "28大杠" bicycles parked inside shed
        for (const bx of [652, 714]) {
          paintRound(P, 'sphere', [bx - 16, 200, 18, 18], COAL, 0, { z: Z.PROP - 0.006 });
          paintRound(P, 'sphere', [bx - 13, 203, 12, 12], BRICK, 1, { z: Z.PROP - 0.006 });
          paintRound(P, 'sphere', [bx + 8, 200, 18, 18], COAL, 0, { z: Z.PROP - 0.006 });
          paintRound(P, 'sphere', [bx + 11, 203, 12, 12], BRICK, 1, { z: Z.PROP - 0.006 });
          drawSeg(P, bx - 7, 209, bx + 4, 193, COAL[0], Z.PROP - 0.007, 2);
          drawSeg(P, bx - 6, 194, bx + 15, 194, COAL[0], Z.PROP - 0.007, 2);
          drawSeg(P, bx + 14, 186, bx + 17, 209, STEEL[3], Z.PROP - 0.007, 2);
          putBox(P, bx - 10, 191, 8, 3, COAL[0], Z.PROP - 0.008); // saddle
          putBox(P, bx - 9, 190, 6, 1, ASH[5], Z.PROP - 0.008);   // snow on saddle
        }

        finishLayerAO(P, 5);
        finishPlanarReflection(P, ROOM_GROUND + 2, { gain: 0.45, stretch: 1.2 });
      },
    },
  ];
}
