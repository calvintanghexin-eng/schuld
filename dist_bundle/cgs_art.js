// @ts-check
// 《送终 · The Last Trade》— 17 Full-Screen 480×270 Deferred-Lit Dynamic Cutscene & Forensic CGs
// Every CG uses real Pixelcore G-buffer normals, depth, AO, reflections, and per-frame live lighting/motion.
// Corpse CGs follow restrained high-impact visual direction: stark composition, unmistakable human form,
// clear bleeding site & blood contrast, zero noisy gore clutter.
import {
  Z, OCC_CAST, bakeScene, layerStack, hexToLinear, makeStyle,
  shapeRect, shapeEllipse, shapePoly, shapeBlob,
  formFlat, formPlane, patternOf, paintSurface,
  createBiped, VIEWS, cable, hash2, skyGradient,
} from './engine/pixelcore.js';
import {
  SKY, STONE, TILE, WOOD, BRICK, COAL, ASH, BLOOD, PAPER, LAMP,
  SKIN, CORPSE_SKIN, COAT, ROOKIE_COAT, HAIR, STEEL, FLUOR, SLOP,
  BARBER_RED, BARBER_BLUE, INK,
} from './palette.js';
import {
  putBox, paintMass, paintSlab, paintRound, paintTilted,
  finishLayerAO, finishPlanarReflection,
} from './paint_kit.js';
import { stampTracedPlate, stampTracedThumb } from './cg_plates_data.js';

const W = 480;
const H = 270;

const CG_STACK = layerStack({ sky: false, planes: 1, near: 0, haze: { color: INK, from: 0.02, to: 0.06 } });
const CG_SKY_STACK = layerStack({ sky: true, planes: 1, near: 0, haze: { color: SKY[3], from: 0.15, to: 0.55 } });

const S_LIVE = makeStyle({ z: Z.ACTOR - 0.02, occ: 0, shade: 'flat' });
const S_EMIS = makeStyle({ z: Z.ACTOR - 0.03, occ: 0, emis: 128, shade: 'flat' });

function makeCgEnv(o) {
  const stack = o.sky ? CG_SKY_STACK : CG_STACK;
  return stack.apply({
    palette: o.traced ? null : 'baihui',
    ambient: o.ambient ?? { near: [0.08, 0.09, 0.11], far: [0.08, 0.09, 0.11] },
    sun: {
      dir: o.sunDir ?? [0.45, 0.88],
      color: hexToLinear(o.sunColor ?? 0xd0dce8),
      intensity: o.sunIntensity ?? 0.65,
      wrap: o.wrap ?? 0.35,
      cast: { floor: 0.18, floorFar: 0.35 },
    },
    gi: { sky: o.giSky ?? [0.04, 0.05, 0.06], emissiveGain: o.emissiveGain ?? 1.6 },
    bloom: { threshold: o.traced ? 0.96 : 0.86, intensity: o.bloom ?? (o.traced ? 0.45 : 1.15), radius: 8, halo: 0 },
    grade: { dither: o.traced ? 0 : 0.02, ditherFar: 0 },
    frame: hexToLinear(INK),
    litClamp: o.litClamp ?? 0.75,
    emissiveGain: 0.48,
    lights: { dither: 0.02 },
  });
}

// Lazy cache for CG baked layers + silent flashback bipeds
/** @type {Record<string, any>} */
const CG_CACHE = {};
let flashbackRigs = /** @type {any[] | null} */ (null);
let snowEatRig = /** @type {any | null} */ (null);

function getFlashbackRigs() {
  if (flashbackRigs) return flashbackRigs;
  const zhou = createBiped({ H: 52, head: 0.25, build: 0.95, hem: 0.3, skin: CORPSE_SKIN, top: TILE, legs: COAT, hair: HAIR, outline: INK, shadow: true, z: Z.ACTOR });
  const li = createBiped({ H: 50, head: 0.26, build: 0.9, hem: 0.34, skin: CORPSE_SKIN, top: COAT, legs: COAL, hair: HAIR, outline: INK, shadow: true, z: Z.ACTOR });
  const chen = createBiped({ H: 54, head: 0.25, build: 1.08, hem: 0.32, skin: CORPSE_SKIN, top: COAL, legs: COAL, hair: HAIR, outline: INK, shadow: true, z: Z.ACTOR });
  flashbackRigs = [zhou, li, chen];
  return flashbackRigs;
}

function getSnowEatRig() {
  if (snowEatRig) return snowEatRig;
  snowEatRig = createBiped({
    H: 78, head: 0.26, build: 0.94, hem: 0.36, folds: 3,
    skin: CORPSE_SKIN, top: ROOKIE_COAT, legs: COAT, hair: COAL,
    outline: INK, face: true, shadow: true, z: Z.ACTOR,
  });
  return snowEatRig;
}

// ============================================================================
// CG DEFINITIONS (17 Full-Screen 480×270 Pixelcore Cutscene & Inspection CGs)
// ============================================================================
export const CG_DEFS = {
  // 1. Title Still-Life: Snow-covered stone tabletop with the 3 old tools in pre-dawn twilight
  cg_title: {
    sky: true,
    env: makeCgEnv({ sky: true, ambient: { near: [0.10, 0.12, 0.16], far: [0.18, 0.22, 0.28] }, sunDir: [0.55, 0.82], sunColor: 0xb8cade, sunIntensity: 0.72 }),
    stages: () => [
      {
        name: 'sky',
        paint(ctx) {
          const S = ctx.layers.sky.brush({ z: Z.SKY, occ: 0 });
          skyGradient(S, 0, 0, W, H, [SKY[0], SKY[1], SKY[2], SKY[3]], { seam: 5, warp: 4, seed: 901 });
        },
      },
      {
        name: 'fg',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Frost-covered stone table slab across lower third
          paintTilted(P, shapePoly([48, 198, 432, 198, 468, 270, 12, 270]), STONE, 2, {
            z: Z.PROP, pitch: 66, patternKind: 'grain', cell: 12, occ: OCC_CAST, seed: 902,
          });
          paintMass(P, shapeBlob(240, 202, 190, 9, { amp: 0.16, lobes: 7, seed: 903 }), ASH, 4, { z: Z.PROP - 0.004, round: 4 });
          // Three silent silhouettes resting on the snowy stone: whetstone, iron ash stove, folded horn razor
          paintSlab(P, shapePoly([128, 210, 178, 208, 182, 224, 124, 226]), STONE, 2, { z: Z.PROP - 0.01, bevel: 3, occ: OCC_CAST });
          paintRound(P, 'cylinder', [220, 168, 42, 54], COAL, 2, { z: Z.PROP - 0.012, occ: OCC_CAST, light: { gloss: 0.35 } });
          paintMass(P, shapeBlob(241, 167, 18, 6, { amp: 0.2, lobes: 5, seed: 904 }), ASH, 5, { z: Z.PROP - 0.015, round: 3 });
          paintSlab(P, shapePoly([308, 216, 358, 213, 360, 221, 306, 223]), COAL, 0, { z: Z.PROP - 0.012, bevel: 2, occ: OCC_CAST });
          putBox(P, 314, 212, 36, 2, STEEL[4], Z.PROP - 0.015);
          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t) {
      r.addLight({ x: 241, y: 162, color: hexToLinear(0x9fb8d4), intensity: 0.65, radius: 160, soft: true, kind: 'point' });
      // Gentle falling snow across title composition
      for (let i = 0; i < 38; i++) {
        const sx = Math.round((i * 73 + t * (8 + (i % 5) * 2)) % W);
        const sy = Math.round((i * 47 + t * (14 + (i % 4) * 3)) % H);
        r.fx.rect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1, ASH[5], 0.55);
      }
    },
  },

  // 2. Standalone Opening CG: Cracked frosted grime window + dying blowfly slamming glass
  cg_opening_fly: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.10, 0.12, 0.16], far: [0.10, 0.12, 0.16] }, sunDir: [0.35, 0.92], sunColor: 0xaec6de, sunIntensity: 0.62 }),
    stages: () => [
      {
        name: 'window_macro',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Left pane: dark grime-filmed interior negative space for standalone cold-open typography
          paintSurface(P, shapeRect(0, 0, 336, H), formFlat(), {
            ramp: SKY, body: 1,
            pattern: patternOf('streaks', { along: 'v', cell: 20, amount: 0.25, seed: 910 }),
            wear: 0.25,
          }, { z: Z.WALL });
          // Right pane: cold pale winter morning sky glowing through frosted glass
          P.brush({ z: Z.WALL, occ: 0 });
          skyGradient(P, 336, 20, W - 366, H - 46, [SKY[2], SKY[3], SKY[4], SKY[5]], { seam: 5, warp: 4, seed: 913 });
          // Subtle soft silhouette of distant winter eaves & bare branch outside right pane
          paintSlab(P, shapePoly([336, 204, 408, 188, 450, 200, 450, 246, 336, 246]), SKY, 1, { z: Z.WALL - 0.002, bevel: 1 });
          paintSlab(P, shapePoly([338, 128, 376, 108, 412, 92, 415, 96, 378, 114, 340, 134]), COAL, 1, { z: Z.WALL - 0.003, bevel: 1 });
          paintSlab(P, shapePoly([374, 110, 402, 74, 406, 76, 378, 113]), COAL, 1, { z: Z.WALL - 0.003, bevel: 1 });

          // Ice frost creeping inward from bottom window corners
          paintMass(P, shapeBlob(54, 244, 96, 32, { amp: 0.22, lobes: 7, seed: 911 }), TILE, 4, { z: Z.PROP - 0.004, round: 5 });
          paintMass(P, shapeBlob(426, 244, 92, 30, { amp: 0.22, lobes: 7, seed: 912 }), TILE, 5, { z: Z.PROP - 0.004, round: 5 });
          // Heavy weathered wooden window frame & vertical muntin bar
          paintSlab(P, shapeRect(0, 0, 32, H), COAL, 0, { z: Z.NEAR + 0.02, bevel: 4, occ: 255 });
          paintSlab(P, shapeRect(W - 32, 0, 32, H), COAL, 0, { z: Z.NEAR + 0.02, bevel: 4, occ: 255 });
          paintSlab(P, shapeRect(0, 0, W, 22), COAL, 0, { z: Z.NEAR + 0.02, bevel: 3, occ: 255 });
          paintSlab(P, shapeRect(0, H - 26, W, 26), WOOD, 1, { z: Z.NEAR + 0.02, bevel: 4, occ: 255 });
          paintSlab(P, shapeRect(326, 0, 14, H), WOOD, 0, { z: Z.PROP - 0.01, bevel: 3, occ: OCC_CAST });
          // Subtle diagonal frost crack on right pane
          cable(P, 340, 88, 418, 168, { color: TILE[6], sag: 3, z: Z.PROP - 0.015 });
          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t, G) {
      // Soft atmospheric winter glow through frosted right pane (no concentric bullseye!)
      r.fx.style({ blend: 'add' });
      r.fx.glow(396, 118, 92, TILE[5], 0.08, 2.2);
      r.fx.style({ blend: 'alpha' });
      const b = r.batch;
      // Dying blowfly on right glass pane: buzzes wildly for first 0.68s, slams glass, then slides slowly down!
      const localT = G.openingElapsed ?? t;
      let fx = 388;
      let fy = 128;
      if (localT < 0.68) {
        const k = localT / 0.68;
        fx = Math.round(426 - k * 38 + Math.sin(localT * 55) * 6);
        fy = Math.round(164 - k * 36 + Math.cos(localT * 48) * 5);
      } else {
        const slide = Math.min(54, (localT - 0.68) * 5.5);
        fx = 388 + (Math.sin(localT * 18) > 0.92 ? 1 : 0);
        fy = Math.round(128 + slide);
        r.fx.rect(387, 126, 5, Math.max(2, Math.round(slide * 0.4)), COAL[1], 0.25);
      }
      // Detailed silhouette of blowfly (thorax, abdomen, twitching legs, translucent wings)
      b.style(S_LIVE);
      b.rect(fx - 3, fy - 4, 6, 8, COAL[0]);
      b.rect(fx - 2, fy - 6, 4, 3, BLOOD[1]);
      b.line(fx - 3, fy - 2, fx - 7, fy - 5, 1, INK);
      b.line(fx + 3, fy - 2, fx + 7, fy - 5, 1, INK);
      b.line(fx - 3, fy + 1, fx - 8, fy + 2, 1, INK);
      b.line(fx + 3, fy + 1, fx + 8, fy + 2, 1, INK);
      b.line(fx - 2, fy + 4, fx - 6, fy + 8, 1, INK);
      b.line(fx + 2, fy + 4, fx + 6, fy + 8, 1, INK);
      const wingSpread = localT < 0.68 ? (Math.sin(localT * 90) > 0 ? 5 : 2) : 4;
      r.fx.poly([fx - 1, fy - 2, fx - 3 - wingSpread, fy + 6, fx - 1, fy + 7], TILE[6], 0.48);
      r.fx.poly([fx + 1, fy - 2, fx + 3 + wingSpread, fy + 6, fx + 1, fy + 7], TILE[6], 0.48);
    },
  },

  // 3. Archive Desk Overhead Close-Up: 3 Mismatched Crime-Scene Photos + Evidence Crate
  cg_archive_photos: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.11, 0.14, 0.14], far: [0.11, 0.14, 0.14] }, sunDir: [0.1, 0.98], sunColor: FLUOR[5], sunIntensity: 0.72 }),
    stages: () => [
      {
        name: 'photos_desk',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Scarred matte dark steel tabletop (low gloss so no radial hot-spot!)
          paintSurface(P, shapeRect(0, 0, W, H), formFlat(), {
            ramp: STEEL, body: 1,
            pattern: patternOf('streaks', { along: 'u', cell: 26, amount: 0.25, seed: 920 }),
            wear: 0.35, light: { gloss: 0.06 },
          }, { z: Z.WALL });

          // Open yellowed case dossier on upper-left
          paintSlab(P, shapePoly([18, 18, 168, 14, 174, 108, 22, 112]), PAPER, 2, { z: Z.PROP, bevel: 2, occ: OCC_CAST });
          paintSlab(P, shapeRect(28, 24, 134, 78), PAPER, 4, { z: Z.PROP - 0.008, bevel: 1 });
          // Crisp dark dossier text lines & red case stamp well above paper bevel
          putBox(P, 38, 32, 62, 3, COAL[1], Z.PROP - 0.032);
          for (let ly = 44; ly < 94; ly += 9) {
            putBox(P, 38, ly, 102 - ((ly * 7) % 28), 2, COAL[2], Z.PROP - 0.032);
          }
          putBox(P, 126, 78, 20, 14, BLOOD[3], Z.PROP - 0.034);

          // ---- THREE LARGE CRIME-SCENE PHOTOGRAPHS WITH ACTUAL TRACED SCENE THUMBNAILS ----
          // Photo 1: Barber Zhou
          paintSlab(P, shapeRect(24, 126, 98, 76), TILE, 6, { z: Z.PROP - 0.01, bevel: 1, occ: OCC_CAST });
          stampTracedThumb(P, 'zhou', 30, 132, 86, 54, Z.PROP - 0.04);

          // Photo 2: Sharpener Li
          paintSlab(P, shapeRect(128, 114, 98, 76), TILE, 6, { z: Z.PROP - 0.014, bevel: 1, occ: OCC_CAST });
          stampTracedThumb(P, 'li', 134, 120, 86, 54, Z.PROP - 0.044);

          // Photo 3: Coal Seller Chen
          paintSlab(P, shapeRect(232, 130, 98, 76), TILE, 6, { z: Z.PROP - 0.018, bevel: 1, occ: OCC_CAST });
          stampTracedThumb(P, 'chen', 238, 136, 86, 54, Z.PROP - 0.048);

          // Superior's hand resting on top edge, pulling back from spreading the photos
          paintMass(P, [196, 0, 234, 0, 228, 52, 192, 48], COAT, 1, { z: Z.PROP - 0.025, round: 5, occ: OCC_CAST });
          paintMass(P, [198, 46, 224, 48, 222, 76, 194, 72], SKIN, 3, { z: Z.PROP - 0.026, round: 4 });

          // ---- Blue Plastic Evidence Crate on Right Side (x: 342..468) ----
          paintSlab(P, shapeRect(342, 26, 126, 194), BARBER_BLUE, 1, {
            z: Z.PROP - 0.022, bevel: 5, occ: OCC_CAST, seed: 925,
          });
          paintSlab(P, shapeRect(354, 38, 102, 170), STEEL, 0, { z: Z.PROP - 0.024, bevel: 2, profile: 'groove' });
          // Bloodied whetstone inside crate
          paintSlab(P, shapePoly([364, 52, 434, 48, 438, 78, 362, 82]), STONE, 3, { z: Z.PROP - 0.028, bevel: 3 });
          paintMass(P, shapePoly([364, 52, 396, 50, 392, 76, 362, 78]), BLOOD, 3, { z: Z.PROP - 0.036, round: 2, edge: false });
          // Crushed iron stove with white ash inside crate
          paintRound(P, 'cylinder', [372, 96, 62, 56], COAL, 2, { z: Z.PROP - 0.028, light: { gloss: 0.35 } });
          paintMass(P, shapeBlob(403, 98, 24, 8, { amp: 0.2, lobes: 5, seed: 926 }), ASH, 5, { z: Z.PROP - 0.038, round: 3 });
          // Clean black-horn razor inside crate (crisp silver steel blade clearly lifted above horn handle!)
          paintSlab(P, shapePoly([366, 172, 440, 166, 442, 179, 364, 185]), COAL, 1, { z: Z.PROP - 0.028, bevel: 2 });
          putBox(P, 374, 168, 54, 4, STEEL[5], Z.PROP - 0.044, 0, 70);

          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t) {
      const flk = Math.sin(t * 21) > 0.96 ? 0.82 : 1.0;
      r.addLight({ x: 240, y: 20, color: hexToLinear(FLUOR[5]), intensity: 0.85 * flk, radius: 360, soft: true, kind: 'point' });
    },
  },

  // 4. Barber Pole Voltage-Flicker Close-Up & Pushing Unlatched Door
  cg_barber_pole: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.07, 0.08, 0.11], far: [0.09, 0.11, 0.15] }, sunDir: [0.6, 0.8], sunColor: 0x9ab0c8, sunIntensity: 0.45 }),
    stages: () => [
      {
        name: 'pole_door',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Peeling frosted ceramic tile shopfront wall
          paintSurface(P, shapeRect(0, 0, W, H), formFlat(), {
            ramp: TILE, body: 2,
            pattern: patternOf('tiles', { cell: [24, 24], seed: 930 }),
            wear: 0.45,
          }, { z: Z.WALL });
          // Sagging low-voltage power cord feeding straight into top of barber pole ("只剩一根还没剪断的老电线")
          cable(P, 0, 18, 128, 44, { color: INK, sag: 16, z: Z.PROP - 0.01 });

          // Macro Vintage Barber Pole on Left (x: 84..172)
          paintSlab(P, shapeRect(78, 44, 100, 12), STEEL, 3, { z: Z.PROP - 0.012, bevel: 3, occ: OCC_CAST });
          paintRound(P, 'dome', [86, 22, 84, 24], STEEL, 4, { z: Z.PROP - 0.014, light: { gloss: 0.85 } });
          paintRound(P, 'cylinder', [90, 56, 76, 156], TILE, 5, {
            z: Z.PROP - 0.01, occ: OCC_CAST, light: { gloss: 0.85, receive: 0.5 },
          });
          paintSlab(P, shapeRect(78, 212, 100, 14), STEEL, 3, { z: Z.PROP - 0.012, bevel: 3, occ: OCC_CAST });

          // Unlatched weathered timber door ajar on Right (x: 236..456), pitch-dark interior gap
          putBox(P, 236, 18, 220, 252, INK, Z.WALL - 0.005);
          paintSlab(P, shapePoly([274, 18, 462, 8, 462, 270, 274, 270]), WOOD, 2, {
            z: Z.PROP - 0.008, bevel: 4, patternKind: 'boards', cell: [26, 90], wear: 0.45, occ: OCC_CAST,
          });
          // Rusted unlatched iron hasp hanging loose
          paintSlab(P, shapeRect(278, 148, 28, 8), STEEL, 2, { z: Z.PROP - 0.014, bevel: 1 });

          // Protagonist's dark-coated forearm & bare hand pushing the door inward
          paintMass(P, [196, 270, 272, 166, 304, 182, 242, 270], COAT, 2, { z: Z.NEAR + 0.03, round: 8, occ: OCC_CAST });
          paintMass(P, [268, 152, 306, 148, 310, 178, 270, 176], SKIN, 3, { z: Z.NEAR + 0.022, round: 5 });

          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t) {
      // Unstable brownout voltage flicker ("电压不稳，光线一明一暗") + jerky rotating diagonal red/blue bands
      const brownout = (Math.sin(t * 17) > 0.85 || Math.sin(t * 7.3) < -0.78) ? 0.38 : (0.82 + 0.18 * Math.sin(t * 3.1));
      const shift = Math.floor(t * 10) % 36;
      const b = r.batch;
      b.style(S_EMIS);
      for (let y = 60; y < 208; y += 3) {
        const band = ((y + shift) % 36);
        if (band < 11) b.rect(96, y, 64, 3, BARBER_RED[3]);
        else if (band >= 18 && band < 29) b.rect(96, y, 64, 3, BARBER_BLUE[3]);
      }
      // Vertical glass highlight bar
      r.fx.rect(108, 58, 8, 150, TILE[6], 0.22 * brownout);
      const isRed = Math.sin(t * 2.2) >= 0;
      r.addLight({
        x: 132, y: 134,
        color: hexToLinear(isRed ? BARBER_RED[3] : BARBER_BLUE[3]),
        intensity: 1.35 * brownout, radius: 240, soft: true, kind: 'point',
      });
      r.addLight({
        x: 288, y: 164,
        color: hexToLinear(isRed ? BARBER_RED[3] : 0xb8cade),
        intensity: 0.55 * brownout, radius: 95, soft: true, kind: 'point',
      });
    },
  },

  // 5. 【TRACED PIXEL-ART CORPSE CG 1】剃头匠老周 — Folded Towel, Whetstone, Spotless Chair & Live Red/Blue Neon
  cg_corpse_zhou: {
    sky: false,
    traced: true,
    env: makeCgEnv({ traced: true }),
    stages: () => [
      {
        name: 'corpse_zhou_traced',
        paint(ctx) {
          stampTracedPlate(ctx.layers.surface, 'zhou', Z.WALL);
        },
      },
    ],
    render(r, t) {
      // Classic unstable red/blue barber-pole strobe sweeping across the moldy white tiles,
      // chrome chair, blood pool, and Old Zhou's corpse with erratic voltage brownouts!
      const cycle = (t * 0.58) % 1; // ~1.72s rotation, red-dominant
      const isRed = cycle < 0.68;
      // Sharp faulty-starter voltage stutter + sudden crimson surge spikes
      const blackout = (Math.sin(t * 23.7) > 0.78 && Math.sin(t * 9.3) > 0.05) ? 0.08 : 1.0;
      const spike = (Math.sin(t * 37.1) > 0.85) ? 1.32 : 1.0;
      const wave = isRed
        ? Math.pow(Math.sin((cycle / 0.68) * Math.PI), 0.60)
        : Math.pow(Math.sin(((cycle - 0.68) / 0.32) * Math.PI), 0.78);

      if (isRed) {
        const redPower = Math.min(1.20, (0.34 + 0.74 * wave) * blackout * spike);
        r.fx.style({ blend: 'add', gain: 1.55 });
        // Blazing faulty crimson neon cylinder inside right glass doorway
        r.fx.glow(411, 56, 86, 0xf0242c, redPower * 0.68, 1.7);
        // Diagonal red light cone flooding across chrome chair & doorway frame
        r.fx.glow(334, 118, 128, 0xdc1c24, redPower * 0.36, 1.9);
        // Wet ceramic floor tile crimson reflection pool
        r.fx.glow(356, 202, 134, 0xd01822, redPower * 0.44, 1.8);
        // Soft directional red bounce reaching Old Zhou & bloodied towel without washing out dark details
        r.fx.glow(178, 194, 150, 0xb8141c, redPower * 0.14, 2.0);
        // Full-frame arterial crimson strobe wash so the flicker visibly flashes every tile and shadow!
        r.fx.rect(0, 0, W, H, 0x981018, redPower * 0.14);
        r.fx.style({ blend: 'alpha', gain: 1 });
      } else {
        // Brief cold blue-steel sweep from rotating barber pole (creates stark contrast before next red flash!)
        const bluePower = Math.min(0.85, (0.24 + 0.58 * wave) * blackout);
        r.fx.style({ blend: 'add', gain: 1.35 });
        r.fx.glow(411, 56, 72, BARBER_BLUE[3], bluePower * 0.56, 1.85);
        r.fx.glow(338, 136, 98, BARBER_BLUE[3], bluePower * 0.28, 2.0);
        r.fx.glow(364, 202, 108, BARBER_BLUE[3], bluePower * 0.32, 2.0);
        r.fx.style({ blend: 'alpha', gain: 1 });
      }
    },
  },

  // 6. 【INTERACTIVE PUZZLE CG】Barber Mercury Mirror, Beard Stubble, 5-Slot Rack & Hidden Catch Drawer
  cg_barber_mirror: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.09, 0.10, 0.13], far: [0.09, 0.10, 0.13] }, sunDir: [0.65, 0.75], sunColor: 0xaec4da, sunIntensity: 0.58 }),
    stages: () => [
      {
        name: 'mirror_cg',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Moldy tiled wall background
          paintSurface(P, shapeRect(0, 0, W, H), formFlat(), {
            ramp: TILE, body: 2, pattern: patternOf('tiles', { cell: [20, 20], seed: 960 }), wear: 0.35,
          }, { z: Z.WALL });

          // Tarnished Mercury Mirror in wooden frame (upper half x: 48..432, y: 8..140)
          paintSlab(P, shapeRect(48, 8, 384, 132), WOOD, 2, { z: Z.PROP, bevel: 4, occ: OCC_CAST });
          // Glass sits cleanly in front of frame bevel!
          paintSurface(P, shapeRect(60, 18, 360, 112), formFlat(), {
            ramp: STEEL, body: 3,
            pattern: patternOf('streaks', { along: 'v', cell: 16, amount: 0.25, seed: 961 }),
            light: { reflect: 0.55, gloss: 0.22, receive: 0.55 },
          }, { z: Z.PROP - 0.025 });
          // Subtle diagonal tarnished-silver reflection sheen
          putBox(P, 88, 22, 4, 102, TILE[5], Z.PROP - 0.026);
          putBox(P, 96, 22, 2, 102, TILE[4], Z.PROP - 0.026);
          // Shadowed reflection of the protagonist standing in the mirror!
          paintMass(P, [196, 48, 284, 48, 302, 130, 178, 130], COAT, 0, { z: Z.PROP - 0.029, round: 6 });
          paintRound(P, 'sphere', [222, 24, 34, 28], SKIN, 1, { z: Z.PROP - 0.031 });
          // Mercury silvering corrosion spots around mirror corners
          paintMass(P, shapeBlob(76, 118, 22, 10, { amp: 0.22, lobes: 5, seed: 962 }), COAL, 1, { z: Z.PROP - 0.033, round: 2 });
          paintMass(P, shapeBlob(402, 30, 18, 9, { amp: 0.22, lobes: 5, seed: 963 }), COAL, 1, { z: Z.PROP - 0.033, round: 2 });

          // Wooden vanity counter slab (y: 140..158) & lower cabinet (y: 158..270)
          paintSlab(P, shapeRect(24, 140, 432, 16), WOOD, 3, { z: Z.PROP - 0.036, bevel: 3, occ: OCC_CAST });
          paintSlab(P, shapeRect(36, 156, 408, 114), WOOD, 1, { z: Z.PROP - 0.012, bevel: 3, patternKind: 'panels', cell: [90, 60] });

          // ---- Left: Porcelain Basin with Grey-White Beard Stubble + Aluminum Soap-Foam Bowl ----
          paintRound(P, 'dome', [48, 118, 126, 30], TILE, 5, { z: Z.PROP - 0.04, occ: OCC_CAST, light: { gloss: 0.5 } });
          paintSurface(P, shapeEllipse(111, 132, 48, 10), formFlat(), {
            ramp: SKY, body: 3, light: { gloss: 0.6 },
          }, { z: Z.PROP - 0.052 });
          // Sunken grey-and-white beard clippings at bottom of basin ("水盆底沉着一撮刚刮下来的花白胡茬")
          for (let s = 0; s < 22; s++) {
            putBox(P, 92 + ((s * 13) % 38), 130 + ((s * 7) % 7), 3, 1, s % 2 ? HAIR[4] : HAIR[1], Z.PROP - 0.055);
          }
          // Aluminum lather bowl with leftover soap foam + shaving brush
          paintRound(P, 'cylinder', [184, 116, 42, 26], STEEL, 4, { z: Z.PROP - 0.042, occ: OCC_CAST, light: { gloss: 0.65 } });
          paintMass(P, shapeBlob(205, 114, 18, 7, { amp: 0.2, lobes: 5, seed: 964 }), TILE, 6, { z: Z.PROP - 0.052, round: 3 });

          // ---- Right: 5-Slot Wooden Razor Rack (Slots 1..4 Oiled Razors, 5th Slot Starkly Empty!) ----
          paintSlab(P, shapeRect(256, 116, 174, 26), WOOD, 2, { z: Z.PROP - 0.04, bevel: 2, occ: OCC_CAST });
          for (let i = 0; i < 5; i++) {
            const sx = 270 + i * 32;
            putBox(P, sx - 2, 116, 12, 8, COAL[0], Z.PROP - 0.048);
            if (i < 4) {
              paintSlab(P, shapeRect(sx, 86, 8, 36), COAL, 0, { z: Z.PROP - 0.046, bevel: 1 });
              putBox(P, sx + 2, 82, 4, 12, STEEL[5], Z.PROP - 0.055, 0, 60);
              putBox(P, sx + 2, 94, 4, 3, 0xd89c3e, Z.PROP - 0.055);
            }
          }

          // Jammed drawer face under counter + hidden catch shadow under washbasin
          paintSlab(P, shapeRect(228, 168, 184, 52), WOOD, 2, { z: Z.PROP - 0.03, bevel: 2, profile: 'groove' });
          putBox(P, 118, 166, 22, 10, COAL[0], Z.PROP - 0.036); // under-sink shadow recess with hidden catch

          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t, G) {
      const isRed = Math.sin(t * 1.9) >= 0;
      r.addLight({
        x: 160 + Math.sin(t * 1.9) * 110, y: 84,
        color: hexToLinear(isRed ? BARBER_RED[3] : BARBER_BLUE[3]),
        intensity: 0.78, radius: 240, soft: true, kind: 'point',
      });
      r.addLight({ x: 250, y: 120, color: hexToLinear(0xd0e0f0), intensity: 0.65, radius: 220, soft: true, kind: 'point' });

      // Dynamic open drawer state when player unlatches the hidden catch!
      if (G.drawerOpen) {
        const b = r.batch;
        b.style(S_LIVE);
        b.rect(220, 174, 196, 74, WOOD[2]);
        b.rect(226, 180, 184, 62, COAL[0]);
        b.rect(254, 188, 128, 44, BLOOD[1]);
        b.rect(260, 192, 116, 16, PAPER[3]);
        for (let px = 272; px < 358; px += 9) {
          b.rect(px, 198 + (px % 2), 6, 2, COAL[2]);
        }
        b.rect(268, 214, 98, 10, BLOOD[0]);
      }
    },
  },

  // 7. Street Transition CG: Pale Trembling Rookie Kneeling & Stuffing Snow into Mouth + Newspaper-Sealed Door
  cg_rookie_snow: {
    sky: true,
    env: makeCgEnv({ sky: true, ambient: { near: [0.14, 0.16, 0.21], far: [0.28, 0.32, 0.38] }, sunDir: [0.55, 0.84], sunColor: 0xd4e2ef, sunIntensity: 0.95 }),
    stages: () => [
      {
        name: 'sky',
        paint(ctx) {
          const S = ctx.layers.sky.brush({ z: Z.SKY, occ: 0 });
          skyGradient(S, 0, 0, W, H, [SKY[1], SKY[2], SKY[3], SKY[5]], { seam: 4, warp: 4, seed: 970 });
        },
      },
      {
        name: 'rookie_snow_scene',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Dirty snow & slush ground behind the foreground snowbank!
          paintSlab(P, shapeRect(0, 196, W, 74), STONE, 2, { z: Z.WALL + 0.02, bevel: 1, occ: 0 });
          // Large dirty snowbank on left where rookie kneels & scoops snow
          paintMass(P, shapeBlob(112, 224, 92, 28, { amp: 0.2, lobes: 6, seed: 971 }), ASH, 5, { z: Z.PROP, round: 7, occ: OCC_CAST });

          // Background-Right: Sharpener Shop Plank Door Jammed Tightly with Yellowed Newspaper Strips!
          paintSlab(P, shapeRect(244, 24, 236, 196), WOOD, 2, {
            z: Z.WALL, bevel: 3, patternKind: 'boards', cell: [18, 80], seed: 972,
          });
          paintSlab(P, shapeRect(298, 48, 118, 172), WOOD, 1, {
            z: Z.WALL - 0.012, bevel: 2, patternKind: 'boards', cell: [22, 80], seed: 973,
          });
          // Thick strips of yellowed newspaper wedged airtight into every single door & window crack!
          putBox(P, 294, 44, 7, 176, PAPER[3], Z.PROP - 0.02);
          putBox(P, 413, 44, 7, 176, PAPER[3], Z.PROP - 0.02);
          putBox(P, 294, 44, 126, 7, PAPER[3], Z.PROP - 0.02);
          putBox(P, 354, 50, 6, 168, PAPER[2], Z.PROP - 0.02);

          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t) {
      // Animated large-scale Rookie rig kneeling & scooping snow into his mouth!
      const rig = getSnowEatRig();
      const P = rig.pose;
      P.legs = 'kneel';
      P.turn = 0.86;
      const raw = 0.5 + 0.5 * Math.sin(t * 2.4);
      const lift = raw * raw * (3 - 2 * raw);
      P.bow = 0.48 - lift * 0.24;
      P.nod = 0.36 - lift * 0.24;
      P.hands[0] = 16 - lift * 9;
      P.hands[1] = 12 + lift * 40;
      P.hands[2] = 8; P.hands[3] = 22;
      rig.build();
      const jit = Math.round(Math.sin(t * 16) * 0.5);
      rig.draw(r, 138 + jit, 236, Z.ACTOR, 'rookie_cg');
      // Handful of white snow at hand/mouth + white breath vapor
      if (lift > 0.65) r.fx.rect(152, 184, 6, 5, TILE[6], 0.9);
      r.fx.rect(158 + Math.round((t * 8) % 12), 178 - Math.round((t * 6) % 10), 4, 3, TILE[6], 0.35);
    },
  },

  // 8. 【TRACED PIXEL-ART CORPSE CG 2】磨刀匠老李 — Diagonal Sunbeam + Dead White Ash Stove + Live Swirling Dust
  cg_corpse_li: {
    sky: false,
    traced: true,
    env: makeCgEnv({ traced: true }),
    stages: () => [
      {
        name: 'corpse_li_traced',
        paint(ctx) {
          stampTracedPlate(ctx.layers.surface, 'li', Z.WALL);
        },
      },
    ],
    render(r, t) {
      // Soft breathing morning window shimmer + restrained classic horror crimson flicker over the slumped corpse
      const beamBreath = 0.05 + 0.025 * Math.sin(t * 1.4);
      const hbCycle = (t * 0.45) % 1;
      const hb1 = Math.exp(-Math.pow((hbCycle - 0.14) / 0.045, 2));
      const hb2 = Math.exp(-Math.pow((hbCycle - 0.28) / 0.055, 2)) * 1.15;
      const redBlink = Math.min(1.0, (hb1 + hb2) * (Math.sin(t * 29) > 0.88 ? 1.3 : 1.0));
      r.fx.style({ blend: 'add', gain: 1.3 });
      r.fx.glow(72, 66, 68, TILE[5], beamBreath, 2.3);
      r.fx.glow(204, 146, 58, TILE[5], beamBreath * 0.65, 2.4);
      if (redBlink > 0.06) {
        r.fx.glow(364, 142, 132, 0xa8121a, redBlink * 0.14, 2.1);
        r.fx.rect(0, 0, W, H, 0x860c12, redBlink * 0.11);
      }
      r.fx.style({ blend: 'alpha', gain: 1 });
      for (let i = 0; i < 42; i++) {
        const u = ((i * 23 + t * (5 + (i % 5) * 1.8)) % 200) / 200;
        const spread = (hash2(i, 7, 980) - 0.5) * (24 + u * 44);
        const mx = Math.round(74 + u * 188 + Math.sin(t * 1.6 + i) * 5 + spread * 0.45);
        const my = Math.round(52 + u * 140 + Math.cos(t * 1.4 + i) * 4 + spread * 0.55);
        const alpha = Math.sin(u * Math.PI) * 0.72;
        if (alpha > 0.08) {
          r.fx.rect(mx, my, i % 6 === 0 ? 2 : 1, 1, TILE[6], alpha);
        }
      }
    },
  },

  // 9. 【INTERACTIVE PUZZLE CG】Sharpener Wiped Mortise + Sliding Iced Basin Refracting onto 17 Wrapped Cleavers
  cg_sharpener_knives: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.04, 0.045, 0.055], far: [0.04, 0.045, 0.055] }, sunDir: [0.65, 0.75], sunColor: 0xdce8f4, sunIntensity: 0.45 }),
    stages: () => [
      {
        name: 'sharpener_knives_cg',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Dark plank back wall (upper 2/3)
          paintSurface(P, shapeRect(0, 0, W, 196), formFlat(), {
            ramp: WOOD, body: 1, pattern: patternOf('boards', { cell: [20, 70], seed: 990 }), wear: 0.35,
          }, { z: Z.WALL });

          // ---- 17 Old Kitchen Cleavers Wrapped in Yellowed Newspaper with Neighbor Surnames (x: 42..438) ----
          paintSlab(P, shapeRect(32, 34, 416, 10), WOOD, 3, { z: Z.PROP, bevel: 2, occ: OCC_CAST });
          for (let k = 0; k < 17; k++) {
            const kx = 40 + k * 23;
            const ky = 46 + (k % 2) * 4;
            // Wooden cleaver handle hanging from iron nail
            putBox(P, kx + 7, 36, 2, 4, STEEL[4], Z.PROP - 0.004);
            paintRound(P, 'cylinder', [kx + 5, ky - 18, 6, 18], WOOD, 2, { z: Z.PROP - 0.006 });
            // Newspaper-wrapped broad rectangular cleaver blade
            paintSlab(P, shapeRect(kx, ky, 17, 46), PAPER, 3 - (k % 2), {
              z: Z.PROP - 0.008, bevel: 1, chip: 1, occ: OCC_CAST, seed: 1000 + k,
            });
            // Hemp twine binding + dark ink brushed surname characters ("写着半年前搬走的街坊的姓")
            putBox(P, kx, ky + 10, 17, 2, WOOD[2], Z.PROP - 0.01);
            putBox(P, kx + 5, ky + 18, 6, 3, COAL[0], Z.PROP - 0.012);
            putBox(P, kx + 6, ky + 23, 4, 7, COAL[1], Z.PROP - 0.012);
            putBox(P, kx + 4, ky + 32, 8, 2, COAL[1], Z.PROP - 0.012);
          }

          // ---- Foreground Scarred Sharpening Bench & Spotlessly Wiped Empty Whetstone Mortise (y: 184..270) ----
          paintTilted(P, shapePoly([16, 188, 464, 188, 480, 232, 0, 232]), WOOD, 3, {
            z: Z.PROP - 0.016, pitch: 62, patternKind: 'boards', cell: [36, 10], occ: OCC_CAST,
          });
          paintSlab(P, shapeRect(0, 232, W, 38), WOOD, 1, { z: Z.PROP - 0.018, bevel: 3, occ: 255 });
          // Spotlessly wiped rectangular wooden mortise where the whetstone sat ("被人拿抹布擦得干干净净")
          paintSlab(P, shapeRect(246, 196, 98, 22), WOOD, 4, {
            z: Z.PROP - 0.02, bevel: 3, profile: 'groove',
          });

          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t, G) {
      const pushed = !!G.icePushed;
      const b = r.batch;
      // Incoming diagonal sunbeam on lower-left of bench
      r.addLight({ x: 118, y: 196, color: hexToLinear(0xe2eef8), intensity: 1.15, radius: 145, soft: true, kind: 'point' });
      r.fx.band(18, 80, 152, 216, 26, 46, TILE[5], 0.10);

      // Movable Wooden Water Basin with Cracked Thin Ice (slides right into beam when pushed!)
      const bx = pushed ? 106 : 74;
      b.style(S_LIVE);
      b.rect(bx, 166, 86, 34, WOOD[2]);
      b.rect(bx + 4, 170, 78, 16, pushed ? TILE[6] : TILE[4]);
      b.line(bx + 14, 174, bx + 68, 182, 1, STEEL[5]); // ice crack line

      if (pushed) {
        // Bright cold refracted caustic light flooding the 17 newspaper-wrapped cleavers on the dark back wall!
        r.addLight({
          x: 240 + Math.sin(t * 2.5) * 8, y: 76,
          color: hexToLinear(0xeaf4ff), intensity: 1.45, radius: 265, soft: true, kind: 'point',
        });
        r.fx.band(bx + 42, 174, 240, 56, 38, 290, TILE[6], 0.11);
      }
    },
  },

  // 10. 【TRACED PIXEL-ART CORPSE CG 3】卖煤人老陈 — Foreground Scale Razor + Flickering Bulb + Live Blood Drip
  cg_corpse_chen: {
    sky: false,
    traced: true,
    env: makeCgEnv({ traced: true }),
    stages: () => [
      {
        name: 'corpse_chen_traced',
        paint(ctx) {
          stampTracedPlate(ctx.layers.surface, 'chen', Z.WALL);
        },
      },
    ],
    render(r, t) {
      // Unstable low-voltage tungsten bulb pulse ("电压低得发飘") + classic arterial-crimson dread flicker on dips!
      const voltageDip = (Math.sin(t * 17.3) > 0.84) || (Math.sin(t * 7.9) < -0.82);
      const pulse = voltageDip ? 0.04 : (0.12 + 0.045 * Math.sin(t * 3.1));
      const hbCycle = (t * 0.42) % 1;
      const hb = Math.exp(-Math.pow((hbCycle - 0.16) / 0.05, 2)) + Math.exp(-Math.pow((hbCycle - 0.30) / 0.055, 2));
      const redFlicker = Math.min(1.0, (voltageDip ? 0.85 : 0) + hb * 0.55);

      r.fx.style({ blend: 'add', gain: 1.35 });
      r.fx.glow(233, 52, 54, LAMP[3], pulse, 2.2);
      r.fx.glow(233, 52, 16, LAMP[4], pulse * 1.4, 2.0);
      if (redFlicker > 0.08) {
        // Arterial crimson surge illuminating Old Chen's slit throat, blood-soaked coat & frame edges
        r.fx.glow(364, 154, 136, 0xb8121a, redFlicker * 0.16, 2.05);
        r.fx.rect(0, 0, W, H, 0x8e0e15, redFlicker * 0.12);
      }
      r.fx.style({ blend: 'alpha', gain: 1 });

      // Crisp cold steel glint gliding softly along the immaculately wiped #5 razor blade in foreground scale pan!
      const gx = Math.round(112 + Math.sin(t * 1.3) * 34);
      const gy = Math.round(189 + (gx - 112) * 0.14);
      r.fx.star(gx, gy, 5, TILE[6], 0.55 + 0.35 * Math.abs(Math.sin(t * 2.4)), 1);

      // Live falling dark-crimson blood drop detaching from Old Chen's limp hand / crate edge onto the snow!
      const dropPhase = (t * 0.62) % 1;
      const dy = Math.round(218 + dropPhase * 28);
      r.fx.rect(383, dy, 2, 3, BLOOD[4], 0.92);
      if (dropPhase > 0.92) {
        r.fx.rect(381, 246, 6, 2, BLOOD[3], 0.65);
      }
    },
  },

  // 11. Coal Shop Brick Wall Chalk Notes Close-Up ("老周，五块，放门槛内 / 老李，五块，夜里别封死")
  cg_coal_chalk: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.04, 0.035, 0.04], far: [0.04, 0.035, 0.04] }, sunDir: [0.5, 0.85], sunColor: LAMP[2], sunIntensity: 0.2 }),
    stages: () => [
      {
        name: 'coal_chalk_cg',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Damp soot-darkened red-brick courses in close-up
          paintSurface(P, shapeRect(0, 0, W, H), formFlat(), {
            ramp: BRICK, body: 2,
            pattern: patternOf('courses', { cell: [44, 20], jitter: 0.2, seed: 1030 }),
            wear: 0.5,
          }, { z: Z.WALL });

          // Faint, half-erased white chalk handwriting strokes across two brick courses ("老周，五块，放门槛内 / 老李，五块，夜里别封死")
          const rowYs = [66, 102];
          const glyphPatterns = [
            [[0,0,10,2],[4,-3,2,9],[1,6,9,2],[7,3,2,6]],       // 老
            [[1,-2,2,10],[1,-2,10,2],[10,-2,2,10],[3,2,6,2],[4,5,5,2]], // 周
            [[1,-1,10,2],[5,-1,2,8],[2,3,8,2],[0,7,12,2]],     // 五
            [[0,1,4,2],[2,-2,2,9],[6,-2,5,2],[8,-3,2,10],[5,4,7,2]], // 块
            [[1,-2,2,10],[1,1,4,2],[6,-2,2,6],[6,1,5,2],[8,3,2,6]], // 放
            [[1,-3,2,11],[9,-3,2,11],[3,-2,6,2]],              // 门
            [[0,0,4,2],[2,-3,2,11],[5,-1,6,2],[6,3,5,2],[9,1,2,7]], // 槛
            [[1,-2,2,10],[1,-2,10,2],[10,-2,2,10],[5,-4,2,8]], // 内
            [[1,-2,10,2],[5,-4,2,7],[2,3,8,2],[5,3,2,6],[2,7,8,2]], // 李
          ];
          for (let r = 0; r < 2; r++) {
            const ry = rowYs[r];
            for (let g = 0; g < 9; g++) {
              const gx = 82 + g * 34;
              const pat = glyphPatterns[(g + r * 3) % glyphPatterns.length];
              for (let s = 0; s < pat.length; s++) {
                const [ox, oy, sw, sh] = pat[s];
                const col = hash2(g * 5 + s, r, 1031) > 0.35 ? ASH[4] : ASH[3];
                putBox(P, gx + ox, ry + oy, sw, sh, col, Z.WALL - 0.006);
              }
              if (g === 1 || g === 3) {
                // Comma-like chalk pause dot
                putBox(P, gx + 15, ry + 7, 3, 3, ASH[3], Z.WALL - 0.006);
              }
            }
          }

          // Towering mountain of honeycomb coal briquettes rising across the entire lower half ("而煤块已经堆积如山")
          for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 11; col++) {
              const cx = 14 + col * 42 + (row % 2) * 18;
              const cy = 236 - row * 22 + Math.round(hash2(col, row, 1035) * 6);
              paintRound(P, 'cylinder', [cx, cy, 38, 34], COAL, 1 + ((col + row) % 2), {
                z: Z.PROP - row * 0.003, occ: OCC_CAST, light: { gloss: 0.42 }, seed: 1040 + row * 12 + col,
              });
              // Honeycomb holes on top face
              for (let h = 0; h < 4; h++) {
                putBox(P, cx + 8 + h * 6, cy + 3, 3, 2, INK, Z.PROP - 0.036);
              }
            }
          }
          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t) {
      const lx = 240 + Math.sin(t * 1.9) * 76;
      r.addLight({ x: lx, y: 24, color: hexToLinear(LAMP[3]), intensity: 1.05, radius: 340, soft: true, kind: 'point' });
    },
  },

  // 12. High Bird's-Eye CG: Three Diverging Solitary Footprint Trails in Unbroken Backyard Snow
  cg_backyard_footprints: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.22, 0.25, 0.30], far: [0.24, 0.27, 0.32] }, sunDir: [0.5, 0.86], sunColor: 0xdce6f0, sunIntensity: 0.95 }),
    stages: () => [
      {
        name: 'footprints_overhead',
        paint(ctx) {
          const P = ctx.layers.surface;
          // High-angle unbroken pale snowfield filling frame
          paintSurface(P, shapeRect(0, 0, W, H), formFlat(), {
            ramp: ASH, body: 4,
            pattern: patternOf('grain', { cell: 16, seed: 1050 }),
            wear: 0.15,
          }, { z: Z.WALL });

          // Top edge: Rear thresholds & three closed narrow wooden back doors of the 3 shops!
          paintSlab(P, shapeRect(18, 0, 132, 38), TILE, 2, { z: Z.PROP, bevel: 2, occ: OCC_CAST });
          paintSlab(P, shapeRect(66, 14, 36, 26), WOOD, 1, { z: Z.PROP - 0.012, bevel: 2 }); // Barber door (x=84)

          paintSlab(P, shapeRect(174, 0, 132, 38), WOOD, 2, { z: Z.PROP, bevel: 2, occ: OCC_CAST });
          paintSlab(P, shapeRect(222, 14, 36, 26), WOOD, 0, { z: Z.PROP - 0.012, bevel: 2 }); // Sharpener door (x=240)

          paintSlab(P, shapeRect(330, 0, 132, 38), BRICK, 2, { z: Z.PROP, bevel: 2, occ: OCC_CAST });
          paintSlab(P, shapeRect(378, 14, 36, 26), WOOD, 1, { z: Z.PROP - 0.012, bevel: 2 }); // Coal door (x=396)

          // Bottom-Center: Overhead view of the round stone table & 3 stone stools!
          paintRound(P, 'sphere', [168, 206, 26, 26], STONE, 2, { z: Z.PROP - 0.004, occ: OCC_CAST });
          paintRound(P, 'sphere', [286, 206, 26, 26], STONE, 2, { z: Z.PROP - 0.004, occ: OCC_CAST });
          paintRound(P, 'sphere', [227, 238, 26, 26], STONE, 2, { z: Z.PROP - 0.004, occ: OCC_CAST });
          paintRound(P, 'sphere', [198, 178, 84, 68], STONE, 3, { z: Z.PROP - 0.01, occ: OCC_CAST });
          paintMass(P, shapeBlob(240, 208, 34, 24, { amp: 0.2, lobes: 6, seed: 1051 }), ASH, 5, { z: Z.PROP - 0.016, round: 3 });
          // 3 tiny inverted white enamel mugs clearly visible on top of snow-dusted stone table!
          for (const [mx, my] of [[218, 194], [250, 192], [235, 214]]) {
            paintRound(P, 'sphere', [mx, my, 12, 12], TILE, 6, { z: Z.PROP - 0.044 });
            putBox(P, mx + 2, my + 10, 8, 2, BLOOD[3], Z.PROP - 0.048);
          }

          // ---- THREE SOLITARY, DEEP FOOTPRINT TRAILS — ZERO INTERSECTION! ----
          const routes = [
            { sx: 184, sy: 198, tx: 84, ty: 44 },
            { sx: 240, sy: 174, tx: 240, ty: 44 },
            { sx: 296, sy: 198, tx: 396, ty: 44 },
          ];
          for (const rt of routes) {
            for (let i = 0; i <= 15; i++) {
              const f = i / 15;
              const gait = (i % 2 === 0 ? -4 : 4);
              const px = Math.round(rt.sx + (rt.tx - rt.sx) * f + gait);
              const py = Math.round(rt.sy + (rt.ty - rt.sy) * f);
              paintSlab(P, shapeEllipse(px, py, 3.5, 5.5), STONE, 2, {
                z: Z.PROP - 0.003, bevel: 1, profile: 'groove',
              });
            }
          }

          finishLayerAO(P, 5);
        },
      },
    ],
    render(r, t) {
      for (let i = 0; i < 30; i++) {
        const sx = Math.round((i * 83 + t * 12) % W);
        const sy = Math.round((i * 59 + t * 16) % H);
        r.fx.rect(sx, sy, 2, 2, TILE[6], 0.5);
      }
    },
  },

  // 13. Macro Stone Table CG ("The Last Trade"): 3 Snow-Dusted Inverted Enamel Mugs & 3 Tool Imprints
  cg_backyard_table: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.18, 0.21, 0.26], far: [0.20, 0.23, 0.28] }, sunDir: [0.55, 0.82], sunColor: 0xe2ecf6, sunIntensity: 0.92 }),
    stages: () => [
      {
        name: 'stone_table_macro',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Macro frost-bitten granite tabletop filling frame
          paintSurface(P, shapeRect(0, 0, W, H), formPlane({
            origin: [240, H], horizon: -80, pitch: 54,
          }), {
            ramp: STONE, body: 3,
            pattern: patternOf('grain', { cell: 10, seed: 1060 }),
            wear: 0.4,
          }, { z: Z.WALL });
          // Thin blanket of overnight snow across tabletop
          const snowBlanket = shapeEllipse(240, 142, 220, 112);
          paintSlab(P, snowBlanket, ASH, 5, { z: Z.PROP, bevel: 5, profile: 'round', patternKind: 'grain', cell: 12 });

          // ---- Three Upside-Down Chipped White-and-Red Enamel Tea Mugs ----
          const mugPos = [[96, 62], [216, 44], [336, 66]];
          for (let m = 0; m < 3; m++) {
            const [mx, my] = mugPos[m];
            paintRound(P, 'cylinder', [mx, my, 52, 58], TILE, 5, {
              z: Z.PROP - 0.02, occ: OCC_CAST, wear: 0.35, light: { gloss: 0.45 }, seed: 1065 + m,
            });
            // Faded crimson enamel rim at bottom & chipped black iron spot well in front of cylinder dome!
            putBox(P, mx, my + 53, 52, 4, BLOOD[3], Z.PROP - 0.048);
            putBox(P, mx + 12 + m * 8, my + 38, 7, 4, COAL[1], Z.PROP - 0.048);
            // Mug handle on side + dusting of snow on upturned base
            paintSlab(P, shapeRect(mx + 50, my + 14, 11, 28), TILE, 4, { z: Z.PROP - 0.018, bevel: 2 });
            paintMass(P, shapeBlob(mx + 26, my + 2, 22, 6, { amp: 0.18, lobes: 5, seed: 1070 + m }), TILE, 6, { z: Z.PROP - 0.045, round: 3 });
          }

          // ---- THE THREE IMPRINTS LEFT FROM THEIR FINAL TRADE (lifted cleanly above snowBlanket bevel!) ----
          // 1. Rectangular crushed-snow & frost indentation of Old Li's heavy whetstone (lower-left)
          paintSlab(P, shapePoly([84, 168, 178, 160, 184, 198, 88, 206]), STONE, 2, {
            z: Z.PROP - 0.026, bevel: 3, profile: 'groove',
          });
          // 2. Circular black coal-soot & grey-ash ring of Old Chen's iron stove base (lower-center)
          paintSurface(P, shapeEllipse(248, 192, 42, 24), formFlat(), { ramp: COAL, body: 0 }, { z: Z.PROP - 0.036 });
          paintSurface(P, shapeEllipse(248, 192, 30, 16), formFlat(), { ramp: ASH, body: 3 }, { z: Z.PROP - 0.038 });
          // 3. Single translucent amber bead of Old Zhou's anti-rust lard oil from the razor pivot (lower-right)
          paintRound(P, 'sphere', [356, 178, 14, 10], LAMP, 2, {
            z: Z.PROP - 0.036, light: { gloss: 0.9 },
          });

          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t) {
      r.fx.star(361, 181, 4, LAMP[4], 0.75 + 0.2 * Math.sin(t * 3), 1);
      for (let i = 0; i < 24; i++) {
        const sx = Math.round((i * 97 + t * 9) % W);
        const sy = Math.round((i * 61 + t * 14) % H);
        r.fx.rect(sx, sy, 1, 1, TILE[6], 0.5);
      }
    },
  },

  // 14. 【INTERACTIVE FINALE DEDUCTION CG】Looking Down into the Blue Plastic Evidence Crate
  // Player clicks the 3 tools to recall each old craftsman's spotless pride before answering the superior.
  cg_deduction_crate: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.08, 0.11, 0.11], far: [0.08, 0.11, 0.11] }, sunDir: [0.0, 0.98], sunColor: FLUOR[5], sunIntensity: 0.65 }),
    stages: () => [
      {
        name: 'deduction_crate_cg',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Dark steel tabletop around crate
          paintSurface(P, shapeRect(0, 0, W, H), formFlat(), { ramp: COAL, body: 1, wear: 0.3 }, { z: Z.WALL });
          // Large macro Blue Plastic Evidence Crate centered in frame (x: 56..424, y: 24..246)
          paintSlab(P, shapeRect(56, 22, 368, 226), BARBER_BLUE, 1, {
            z: Z.PROP, bevel: 7, patternKind: 'panels', cell: [24, 18], occ: OCC_CAST,
          });
          // Dark navy-slate crate floor so the black-horn razor stands out crisply!
          paintSlab(P, shapeRect(78, 42, 324, 186), STEEL, 0, {
            z: Z.PROP - 0.008, bevel: 3, profile: 'groove',
          });

          // Item 1 (Left, x: 96..186): Blood-stained coarse whetstone
          paintSlab(P, shapePoly([96, 86, 184, 78, 190, 174, 102, 182]), STONE, 3, {
            z: Z.PROP - 0.02, bevel: 4, patternKind: 'grain', cell: 7, occ: OCC_CAST,
          });
          paintMass(P, shapePoly([96, 86, 146, 82, 140, 132, 99, 136]), BLOOD, 3, {
            z: Z.PROP - 0.036, round: 4, edge: false,
          });

          // Item 2 (Center, x: 204..296): Burned-out dented iron honeycomb stove rimmed in white ash
          paintRound(P, 'cylinder', [206, 74, 88, 114], COAL, 2, {
            z: Z.PROP - 0.02, occ: OCC_CAST, wear: 0.45, light: { gloss: 0.3 },
          });
          paintSurface(P, shapeEllipse(250, 82, 36, 12), formFlat(), { ramp: COAL, body: 0 }, { z: Z.PROP - 0.044 });
          paintMass(P, shapeBlob(250, 80, 32, 10, { amp: 0.2, lobes: 6, seed: 1080 }), ASH, 5, {
            z: Z.PROP - 0.048, round: 4,
          });

          // Item 3 (Right, x: 316..386): Immaculately wiped #5 black-horn straight razor (crisp steel spine + horn grip!)
          paintSlab(P, shapePoly([326, 70, 354, 68, 372, 196, 344, 198]), COAL, 2, {
            z: Z.PROP - 0.024, bevel: 3, occ: OCC_CAST, light: { gloss: 0.5 },
          });
          // Gleaming silver steel blade partially folded out beside dark horn scales
          paintSlab(P, shapePoly([346, 76, 362, 74, 374, 176, 358, 178]), STEEL, 5, {
            z: Z.PROP - 0.042, bevel: 1, light: { gloss: 0.75 },
          });
          putBox(P, 354, 82, 3, 88, TILE[6], Z.PROP - 0.048, 0, 80);
          putBox(P, 340, 182, 6, 6, LAMP[3], Z.PROP - 0.048); // oiled brass pivot pin!

          finishLayerAO(P, 7);
        },
      },
    ],
    render(r, t, G) {
      r.addLight({ x: 240, y: 18, color: hexToLinear(FLUOR[5]), intensity: 0.95, radius: 340, soft: true, kind: 'point' });
      // Highlight gleams on inspected items
      if (G.crateClicked?.has('stone')) r.fx.glow(142, 130, 44, BARBER_RED[3], 0.16);
      if (G.crateClicked?.has('stove')) r.fx.glow(250, 130, 46, TILE[6], 0.16);
      if (G.crateClicked?.has('razor')) {
        r.fx.glow(350, 134, 42, LAMP[3], 0.16);
        r.fx.star(356, 118, 5, TILE[6], 0.85, 1);
      }
      void t;
    },
  },

  // 15. 【WORDLESS FLASHBACK CG】Midnight Backyard Snow — Three Old Craftsmen Trading Their Tools ("送终 / The Last Trade")
  cg_silent_trade: {
    sky: true,
    env: makeCgEnv({ sky: true, ambient: { near: [0.11, 0.13, 0.18], far: [0.14, 0.16, 0.22] }, sunDir: [0.2, 0.95], sunColor: 0x8ea8ca, sunIntensity: 0.56, bloom: 1.25 }),
    stages: () => [
      {
        name: 'sky',
        paint(ctx) {
          const S = ctx.layers.sky.brush({ z: Z.SKY, occ: 0 });
          skyGradient(S, 0, 0, W, H, [SKY[0], SKY[1], SKY[2], SKY[3]], { seam: 5, warp: 4, seed: 1090 });
        },
      },
      {
        name: 'midnight_yard',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Three pitched dark winter shop-roof silhouettes across the horizon
          paintSlab(P, shapePoly([16, 118, 92, 86, 166, 118, 166, 170, 16, 170]), COAL, 1, { z: Z.WALL + 0.04, bevel: 1 });
          paintSlab(P, shapePoly([172, 122, 240, 96, 308, 122, 308, 170, 172, 170]), COAL, 1, { z: Z.WALL + 0.04, bevel: 1 });
          paintSlab(P, shapePoly([314, 116, 392, 88, 464, 116, 464, 170, 314, 170]), COAL, 1, { z: Z.WALL + 0.04, bevel: 1 });
          // Snow-dusted roof ridges
          cable(P, 16, 118, 92, 86, { color: ASH[4], sag: 0, z: Z.WALL + 0.032 });
          cable(P, 92, 86, 166, 118, { color: ASH[3], sag: 0, z: Z.WALL + 0.032 });
          cable(P, 172, 122, 240, 96, { color: ASH[4], sag: 0, z: Z.WALL + 0.032 });
          cable(P, 240, 96, 308, 122, { color: ASH[3], sag: 0, z: Z.WALL + 0.032 });
          cable(P, 314, 116, 392, 88, { color: ASH[4], sag: 0, z: Z.WALL + 0.032 });
          cable(P, 392, 88, 464, 116, { color: ASH[3], sag: 0, z: Z.WALL + 0.032 });

          // Snow-dusted midnight courtyard ground well behind props & all 3 seated craftsmen!
          paintSurface(P, shapeRect(0, 168, W, 102), formPlane({
            origin: [240, H], horizon: 132, pitch: 64,
          }), {
            ramp: STONE, body: 3,
            pattern: patternOf('grain', { cell: 12, seed: 1091 }),
            wear: 0.25, occ: 0,
          }, { z: Z.WALL + 0.02 });
          // Stone stools & stone table in center
          paintRound(P, 'cylinder', [148, 200, 22, 24], STONE, 2, { z: Z.PROP });
          paintRound(P, 'cylinder', [310, 200, 22, 24], STONE, 2, { z: Z.PROP });
          paintSlab(P, shapeRect(184, 188, 112, 12), STONE, 3, { z: Z.PROP - 0.015, bevel: 2, occ: OCC_CAST });
          // Live glowing iron coal stove on the center of the stone table warming their last night!
          paintRound(P, 'cylinder', [228, 164, 24, 24], COAL, 2, { z: Z.PROP - 0.025, occ: OCC_CAST });
          putBox(P, 232, 161, 16, 4, LAMP[4], Z.PROP - 0.036, 0, 145);
          // 3 tiny upright enamel mugs beside the glowing stove
          putBox(P, 198, 180, 6, 7, TILE[5], Z.PROP - 0.03);
          putBox(P, 276, 180, 6, 7, TILE[5], Z.PROP - 0.03);
          finishLayerAO(P, 6);
        },
      },
    ],
    render(r, t) {
      // Warm stove light illuminating all three old craftsmen's faces & hands in the dark snow
      const flk = 1.45 + 0.15 * Math.sin(t * 7.2);
      r.addLight({ x: 240, y: 164, color: hexToLinear(LAMP[3]), intensity: flk, radius: 245, soft: true, kind: 'point' });
      const [zhou, li, chen] = getFlashbackRigs();
      const slide = Math.min(1, (t % 6) / 4);

      // Left: Old Zhou sliding razor toward center
      zhou.pose.legs = 'sit'; zhou.pose.turn = 0.9; zhou.pose.bow = 0.22;
      zhou.pose.hands[0] = 10 + slide * 8; zhou.pose.hands[1] = 26;
      zhou.build(); zhou.draw(r, 158, 224, Z.ACTOR, 'zhou_fb');

      // Center behind table: Old Li clearly visible above table rim (z: Z.ACTOR + 0.012, behind stove Z.PROP-0.025? No: Z.ACTOR=0.38 < Z.PROP=0.45, so Z.PROP - 0.005 = 0.445 is behind table & in front of ground Z.WALL+0.02=0.52!)
      li.pose.legs = 'sit'; li.pose.yaw = VIEWS.front; li.pose.nod = 0.16;
      li.pose.hands[0] = 8; li.pose.hands[1] = 28;
      li.build(); li.draw(r, 240, 194, Z.PROP + 0.006, 'li_fb');

      // Right: Old Chen across table
      chen.pose.legs = 'sit'; chen.pose.turn = -0.9; chen.pose.bow = 0.22;
      chen.pose.hands[0] = 10 + slide * 8; chen.pose.hands[1] = 26;
      chen.build(); chen.draw(r, 322, 224, Z.ACTOR, 'chen_fb');

      for (let i = 0; i < 42; i++) {
        const sx = Math.round((i * 67 + t * 7) % W);
        const sy = Math.round((i * 53 + t * 15) % H);
        r.fx.rect(sx, sy, 1, 1, TILE[6], 0.6);
      }
    },
  },

  // 16. Official Case-Closure Red Stamp Smash-Cut CG ("在结案单上「啪」地盖了个红印")
  cg_archive_stamp: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.12, 0.15, 0.15], far: [0.12, 0.15, 0.15] }, sunDir: [0.1, 0.98], sunColor: FLUOR[5], sunIntensity: 0.72 }),
    stages: () => [
      {
        name: 'stamp_cg',
        paint(ctx) {
          const P = ctx.layers.surface;
          paintSurface(P, shapeRect(0, 0, W, H), formFlat(), { ramp: STEEL, body: 1, wear: 0.35, light: { gloss: 0.05 } }, { z: Z.WALL });
          paintSlab(P, shapePoly([68, 16, 416, 28, 398, 258, 50, 246]), PAPER, 4, {
            z: Z.PROP, bevel: 2, occ: OCC_CAST,
          });
          // Printed case-closure form header, grid rules & filled text rows well in front of paper bevel!
          putBox(P, 152, 36, 152, 6, COAL[1], Z.PROP - 0.032);
          for (let ly = 60; ly <= 204; ly += 24) {
            putBox(P, 86, ly, 282, 1, COAL[2], Z.PROP - 0.032);
            if (ly < 180) {
              putBox(P, 94, ly - 10, 42, 3, COAL[1], Z.PROP - 0.032);
              putBox(P, 148, ly - 10, 140 - ((ly * 3) % 52), 3, COAL[2], Z.PROP - 0.032);
            }
          }
          // Vertical table divider
          putBox(P, 142, 60, 1, 144, COAL[2], Z.PROP - 0.032);

          // Vivid circular red official closure seal stamped squarely at lower-right!
          const sealOuter = shapeEllipse(284, 178, 44, 42);
          const sealInner = shapeEllipse(284, 178, 37, 35);
          paintSurface(P, sealOuter, formFlat(), { ramp: BLOOD, body: 5 }, { z: Z.PROP - 0.036 });
          paintSurface(P, sealInner, formFlat(), { ramp: PAPER, body: 4 }, { z: Z.PROP - 0.038 });
          // Red 5-pointed star & curved official seal characters inside ring
          paintSlab(P, shapePoly([284, 162, 289, 174, 301, 174, 291, 181, 295, 192, 284, 185, 273, 192, 277, 181, 267, 174, 279, 174]), BLOOD, 5, {
            z: Z.PROP - 0.042, bevel: 1,
          });
          putBox(P, 260, 151, 48, 4, BLOOD[5], Z.PROP - 0.042);
          putBox(P, 264, 199, 40, 4, BLOOD[5], Z.PROP - 0.042);

          // Wooden round-knobbed rubber stamp resting beside fresh red seal
          paintRound(P, 'cylinder', [354, 118, 46, 54], WOOD, 2, { z: Z.PROP - 0.025, occ: OCC_CAST });
          paintRound(P, 'sphere', [358, 86, 38, 38], WOOD, 3, { z: Z.PROP - 0.03, occ: OCC_CAST });
          putBox(P, 354, 168, 46, 5, BLOOD[4], Z.PROP - 0.045);

          finishLayerAO(P, 6);
        },
      },
    ],
    render(r) {
      r.addLight({ x: 240, y: 12, color: hexToLinear(FLUOR[5]), intensity: 0.78, radius: 380, soft: true, kind: 'point' });
    },
  },

  // 17. 【FINALE GUT-PUNCH CG】Three Tools Dumped into Greasy Canteen Slop & Rotten Cabbage Leaves!
  cg_trash_slop: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.16, 0.18, 0.16], far: [0.16, 0.18, 0.16] }, sunDir: [0.45, 0.88], sunColor: 0xd8e0e4, sunIntensity: 0.92 }),
    stages: () => [
      {
        name: 'trash_slop_cg',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Looking straight down into the rusted circular mouth of the galvanized iron slop drum
          paintSlab(P, shapeRect(0, 0, W, H), STONE, 1, { z: Z.WALL, bevel: 2 });
          paintRound(P, 'sphere', [34, -18, 412, 306], STEEL, 2, { z: Z.PROP, wear: 0.45 });
          paintSurface(P, shapeEllipse(240, 138, 184, 122), formFlat(), {
            ramp: SLOP, body: 1,
            pattern: patternOf('clumps', { cell: 14, seed: 1100 }),
          }, { z: Z.PROP - 0.022 });

          // Greasy olive-yellow canteen soup oil slicks & floating food waste
          const slopSlick = shapeEllipse(228, 144, 140, 80);
          paintSlab(P, slopSlick, SLOP, 2, {
            z: Z.PROP - 0.024, bevel: 3, profile: 'round', patternKind: 'clumps', cell: 12,
          });

          // 1. Half-submerged bloodied whetstone sinking on left
          paintSlab(P, shapePoly([96, 118, 188, 106, 196, 152, 102, 164]), STONE, 2, {
            z: Z.PROP - 0.032, bevel: 3, occ: OCC_CAST,
          });
          paintSlab(P, shapePoly([96, 118, 138, 112, 134, 144, 100, 148]), BLOOD, 2, {
            z: Z.PROP - 0.044, bevel: 1,
          });

          // 2. Crushed iron honeycomb coal stove half-drowned in swill at upper-right (curved iron rim + dark firepit + spilled white ash!)
          paintRound(P, 'cylinder', [262, 62, 92, 76], COAL, 2, {
            z: Z.PROP - 0.03, occ: OCC_CAST, wear: 0.45,
          });
          paintSurface(P, shapeEllipse(308, 72, 42, 14), formFlat(), { ramp: STEEL, body: 2 }, { z: Z.PROP - 0.048 });
          paintSurface(P, shapeEllipse(308, 72, 34, 10), formFlat(), { ramp: COAL, body: 0 }, { z: Z.PROP - 0.05 });
          paintSlab(P, shapeBlob(308, 74, 28, 9, { amp: 0.2, lobes: 5, seed: 1102 }), ASH, 5, {
            z: Z.PROP - 0.052, bevel: 2, profile: 'round',
          });
          // Spilled streak of white ash drifting out into greasy swill
          paintSlab(P, shapeBlob(274, 96, 22, 8, { amp: 0.24, lobes: 5, seed: 1105 }), ASH, 4, {
            z: Z.PROP - 0.048, bevel: 1, profile: 'round',
          });

          // 3. Center Focus: The #5 Black-Horn Razor — Rotten Cabbage Leaves & Yellow Swill Plastered Over Its Clean Handle!
          paintSlab(P, shapePoly([168, 174, 344, 154, 348, 176, 172, 196]), COAL, 0, {
            z: Z.PROP - 0.034, bevel: 3, occ: OCC_CAST,
          });
          putBox(P, 182, 168, 56, 5, STEEL[5], Z.PROP - 0.052, 0, 75);

          // Slimy wilted rotten cabbage leaves & greasy swill plastered squarely over the horn handle!
          paintSlab(P, shapeBlob(286, 172, 46, 20, { amp: 0.24, lobes: 6, seed: 1103 }), SLOP, 3, {
            z: Z.PROP - 0.046, bevel: 3, profile: 'round',
          });
          paintSlab(P, shapeBlob(264, 166, 24, 12, { amp: 0.22, lobes: 5, seed: 1104 }), SLOP, 4, {
            z: Z.PROP - 0.054, bevel: 2, profile: 'round',
          });
          for (let i = 0; i < 18; i++) {
            putBox(P, 242 + ((i * 19) % 86), 156 + ((i * 11) % 32), 4, 2, PAPER[4], Z.PROP - 0.06);
          }

          finishLayerAO(P, 7);
        },
      },
    ],
    render(r, t) {
      // Gentle overhead winter daylight (no harsh central hot spot) + two circling blowflies
      const b = r.batch;
      b.style(S_LIVE);
      for (let f = 0; f < 2; f++) {
        const fx = Math.round(274 + Math.cos(t * (2.6 + f * 0.9) + f * 3) * (36 + f * 18));
        const fy = Math.round(158 + Math.sin(t * (3.4 + f * 0.7) + f * 2) * 18);
        b.rect(fx, fy, 3, 2, INK);
        r.fx.rect(fx - 1, fy - 1, 2, 1, TILE[6], 0.5);
      }
    },
  },

  // 【街景特写 CG】抬腕看手表（06:42，距离早八点推土机进场不到一小时二十分钟）
  cg_wrist_watch: {
    sky: false,
    env: makeCgEnv({ ambient: { near: [0.16, 0.19, 0.23], far: [0.16, 0.19, 0.23] }, sunDir: [0.42, 0.88], sunColor: 0xdce6f2, sunIntensity: 0.98 }),
    stages: () => [
      {
        name: 'wrist_watch_cg',
        paint(ctx) {
          const P = ctx.layers.surface;
          // Painter's-order decal helper so micro-details atop beveled/rounded Pixelcore slabs never z-cull
          const over = (x, y, w, h, col, z, occ = 0, emis = 0) => {
            const prev = P.ztest;
            P.ztest = false;
            P.brush({ z, occ, emis, nx: 0, ny: 0, mat: 0 });
            P.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h), col);
            P.brush({ emis: 0 });
            P.ztest = prev;
          };
          const seg = (x0, y0, x1, y1, col, z, th = 1) => {
            const dx = x1 - x0; const dy = y1 - y0;
            const n = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
            const prev = P.ztest;
            P.ztest = false;
            P.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0, mat: 0 });
            for (let i = 0; i <= n; i++) {
              const t = i / n;
              P.rect(Math.round(x0 + dx * t), Math.round(y0 + dy * t), th, th, col);
            }
            P.ztest = prev;
          };
          const polyOver = (pts, ramp, body, z, o = {}) => {
            const prev = P.ztest;
            P.ztest = false;
            paintMass(P, pts, ramp, body, { z, edge: false, round: o.round ?? 5, depth: 1, pattern: null, wear: o.wear ?? 0.14, vary: o.vary ?? 0.12, seed: o.seed ?? 910 });
            P.ztest = prev;
          };
          const fillDisk = (ox, oy, rx, ry, col, z) => {
            const prev = P.ztest;
            P.ztest = false;
            P.brush({ z, occ: 0, emis: 0, nx: 0, ny: 0, mat: 0 });
            for (let dy = -ry; dy <= ry; dy++) {
              const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
              if (span > 0) P.rect(Math.round(ox) - span, Math.round(oy) + dy, span * 2 + 1, 1, col);
            }
            P.ztest = prev;
          };
          const drawFinger = (baseX, baseY, midX, midY, tipX, tipY, r0, r1, z, seed, hasNail = true) => {
            // Soft outer dark contour outline for clean finger separation
            const ptsOut = [
              baseX - 2, baseY - r0 - 1,
              midX, midY - (r0 + r1) * 0.5 - 1,
              tipX + 2, tipY - r1,
              tipX + 5, tipY,
              tipX + 2, tipY + r1 + 1,
              midX, midY + (r0 + r1) * 0.5 + 1,
              baseX - 2, baseY + r0 + 1,
            ];
            polyOver(ptsOut, SKIN, 0, z, { round: 2, wear: 0.04, vary: 0.04, seed });
            // Main sculpted warm-cold skin shaft (clean smooth winter skin, minimal speckle)
            const ptsBody = [
              baseX, baseY - r0,
              midX, midY - (r0 + r1) * 0.5,
              tipX + 1, tipY - r1 + 1,
              tipX + 3, tipY,
              tipX + 1, tipY + r1,
              midX, midY + (r0 + r1) * 0.5,
              baseX, baseY + r0,
            ];
            polyOver(ptsBody, SKIN, 3, z, { round: 5, wear: 0.04, vary: 0.05, seed: seed + 1 });
            // Cool shaded underside along lower phalanx edge
            seg(baseX + 2, baseY + r0 - 2, midX, midY + (r0 + r1) * 0.5 - 2, SKIN[1], z, 3);
            seg(midX, midY + (r0 + r1) * 0.5 - 2, tipX, tipY + r1 - 2, SKIN[1], z, 2);
            seg(baseX + 2, baseY + r0 - 4, midX, midY + (r0 + r1) * 0.5 - 4, SKIN[2], z, 2);
            // Bright cold dawn catchlight along upper dorsal ridge
            seg(baseX + 4, baseY - r0 + 2, midX - 2, midY - (r0 + r1) * 0.5 + 2, SKIN[4], z, 2);
            seg(midX + 4, midY - (r0 + r1) * 0.5 + 2, tipX - 6, tipY - r1 + 2, SKIN[4], z, 2);
            // Soft rounded PIP joint tone + subtle vertical skin crease ticks (no boxy rects!)
            fillDisk(midX, midY, 4, Math.max(3, Math.round((r0 + r1) * 0.28)), SKIN[2], z);
            fillDisk(midX - 1, midY - 1, 2, Math.max(2, Math.round((r0 + r1) * 0.18)), SKIN[4], z);
            over(midX, midY - Math.round((r0 + r1) * 0.28), 1, Math.round((r0 + r1) * 0.54), SKIN[1], z);
            over(midX + 2, midY - Math.round((r0 + r1) * 0.2), 1, Math.round((r0 + r1) * 0.38), SKIN[2], z);
            const dipX = Math.round(midX + (tipX - midX) * 0.56);
            const dipY = Math.round(midY + (tipY - midY) * 0.56);
            over(dipX, dipY - Math.max(2, r1 - 3), 1, Math.max(4, r1 * 2 - 6), SKIN[2], z);
            // Clipped natural rounded pale fingernail plate
            if (hasNail) {
              const nw = Math.max(6, Math.round(r1 * 1.1));
              const nh = Math.max(5, Math.round(r1 * 1.15));
              fillDisk(tipX - (nw >> 1) + 1, tipY, (nw >> 1) + 1, (nh >> 1), SKIN[2], z);
              fillDisk(tipX - (nw >> 1) + 1, tipY, Math.max(2, (nw >> 1)), Math.max(2, (nh >> 1) - 1), PAPER[4], z);
              over(tipX - 1, tipY - (nh >> 1) + 2, 2, Math.max(2, nh - 4), TILE[6], z);
              over(tipX - nw + 2, tipY - (nh >> 1) + 2, 2, Math.max(2, nh - 4), SKIN[3], z);
            }
          };

          // ---- 1. Out-of-focus cold northern winter dawn alley backdrop ----
          skyGradient(P.brush({ z: Z.WALL, occ: 0 }), 0, 0, W, 118, [SKY[0], SKY[1], SKY[2], SKY[3]], { seam: 4, warp: 3, seed: 901 });
          // Distant blurred courtyard wall & snow ridge behind raised forearm
          over(0, 74, W, 52, STONE[1], Z.WALL - 0.002);
          over(0, 71, W, 5, ASH[3], Z.WALL - 0.003);
          over(28, 42, 72, 32, SKY[1], Z.WALL - 0.002);
          over(326, 34, 112, 40, SKY[1], Z.WALL - 0.002);
          over(322, 68, 120, 4, ASH[4], Z.WALL - 0.003);
          // 3 soft distant pale-amber minivan headlights positioned clearly ABOVE coat/wrist silhouette (zero finger tangents!)
          for (const hx of [76, 128, 180]) {
            over(hx - 4, 58, 8, 4, LAMP[1], Z.WALL - 0.004, 0, 14);
            over(hx - 2, 59, 4, 2, LAMP[2], Z.WALL - 0.004, 0, 22);
          }
          // Wet dark winter cobblestone & slush street floor (y=124..270)
          paintSurface(P, shapeRect(0, 124, W, H - 124), formPlane({ origin: [W / 2, H], horizon: 68, vanish: W / 2, pitch: 66 }), {
            ramp: STONE, body: 1,
            pattern: patternOf('courses', { cell: [26, 11], jitter: 0.4, seed: 903 }),
            wear: 0.55, vary: 0.35, seed: 903,
          }, { z: Z.WALL - 0.006 });
          for (let i = 0; i < 16; i++) {
            const sx = Math.round(hash2(i, 1, 904) * (W - 40));
            const sy = 132 + Math.round(hash2(i, 2, 904) * 124);
            const sw = 28 + Math.round(hash2(i, 3, 904) * 58);
            over(sx, sy, sw, 4, i % 3 === 0 ? ASH[3] : COAL[0], Z.WALL - 0.007);
          }

          // Soft ambient drop shadow behind raised forearm & hand
          polyOver([
            0, 148, 164, 126, 272, 126, 364, 112, 444, 146, 434, 198, 366, 232, 274, 214, 166, 224, 0, 268,
          ], COAL, 0, Z.WALL - 0.010, { round: 6, wear: 0.05, seed: 905 });

          // ---- 2. Anatomically accurate LEFT HAND (dorsal view: pinky top -> index lower -> thumb bottom!) ----
          const HZ = Z.PROP - 0.018; // unified hand depth avoids artificial AO ring artifacts on skin seams!
          // Outer silhouette outline behind fingers + palm + thumb painted first so hand is ONE seamless organic unit!
          drawFinger(330, 107, 375, 100, 411, 105, 8, 6, HZ, 920, true);
          drawFinger(340, 127, 392, 122, 434, 127, 9, 7, HZ, 925, true);
          drawFinger(344, 151, 402, 148, 448, 153, 10, 8, HZ, 930, true);
          drawFinger(336, 175, 390, 175, 434, 180, 10, 7, HZ, 935, true);

          // Relaxed left THUMB branching smoothly downward-right from lower palm heel
          polyOver([
            258, 180, 304, 184, 342, 198, 374, 212, 378, 224, 366, 234, 330, 228, 286, 214, 248, 198,
          ], SKIN, 0, HZ, { round: 3, wear: 0.04, seed: 940 });
          polyOver([
            258, 182, 302, 186, 340, 200, 371, 213, 375, 223, 364, 231, 330, 225, 286, 212, 250, 196,
          ], SKIN, 3, HZ, { round: 5, wear: 0.04, vary: 0.05, seed: 941 });
          seg(262, 198, 332, 224, SKIN[1], HZ, 4);
          seg(332, 224, 366, 229, SKIN[1], HZ, 3);
          seg(288, 189, 344, 205, SKIN[4], HZ, 2);
          fillDisk(332, 210, 4, 5, SKIN[2], HZ); // soft rounded thumb IP knuckle shade
          seg(334, 204, 329, 216, SKIN[1], HZ, 1);
          polyOver([354, 211, 370, 216, 368, 224, 352, 219], PAPER, 4, HZ, { round: 1, wear: 0.02, seed: 942 });
          seg(367, 216, 369, 223, TILE[6], HZ, 1);

          // ---- 3. Wrist & Dorsal Back of Left Hand (seamless join into all 4 fingers & thumb!) ----
          // Top & bottom outer contour lines only (NO dark vertical seam slicing across finger roots!)
          seg(160, 108, 252, 109, SKIN[0], HZ, 2);
          seg(252, 109, 332, 98, SKIN[0], HZ, 2);
          seg(160, 201, 252, 197, SKIN[0], HZ, 2);
          // Continuous wrist & palm back body
          polyOver([
            162, 110, 252, 111, 294, 104, 335, 99, 346, 119, 348, 154, 338, 184, 304, 192, 252, 196, 162, 200,
          ], SKIN, 3, HZ, { round: 6, wear: 0.04, vary: 0.05, seed: 951 });
          // Smooth skin bridges connecting palm seamlessly into every finger root & thumb pad!
          for (const [bx, by, br] of [[334, 107, 7], [342, 127, 8], [346, 151, 9], [338, 175, 8]]) {
            fillDisk(bx + 3, by, 7, br - 1, SKIN[3], HZ);
          }
          fillDisk(292, 189, 18, 8, SKIN[3], HZ); // smooth thumb heel blend
          // Soft curved web-space shadow line between thumb & index
          seg(312, 186, 336, 184, SKIN[1], HZ, 2);
          seg(316, 189, 332, 188, SKIN[2], HZ, 1);
          // Upper dorsal catchlight across wrist & hand back
          seg(168, 114, 326, 104, SKIN[4], HZ, 4);
          seg(254, 118, 330, 111, SKIN[4], HZ, 3);
          // Cool shaded underside along lower wrist & palm edge
          seg(168, 195, 290, 189, SKIN[1], HZ, 5);
          seg(256, 188, 324, 182, SKIN[2], HZ, 3);
          // Subtle ulnar styloid wrist-bone bump near upper edge right of strap
          fillDisk(264, 121, 9, 5, SKIN[4], HZ);
          fillDisk(265, 125, 8, 2, SKIN[2], HZ);
          // Subtle delicate dorsal hand tendons (thin fading 1px catchlights, never harsh stripes!)
          for (const [ky, ky0] of [[109, 131], [128, 143], [151, 155], [171, 167]]) {
            seg(276, ky0, 324, ky, SKIN[4], HZ, 1);
            seg(278, ky0 + 1, 322, ky + 2, SKIN[2], HZ, 1);
          }
          // Soft organic rounded MCP knuckle mounds (zero square boxes!)
          for (const [kx, ky, kr] of [[332, 107, 6], [340, 127, 7], [343, 151, 7], [336, 174, 7]]) {
            fillDisk(kx, ky + 1, kr, Math.max(4, kr - 1), SKIN[2], HZ);
            fillDisk(kx - 1, ky - 1, Math.max(3, kr - 2), Math.max(2, kr - 3), SKIN[4], HZ);
            fillDisk(kx + 2, ky, 2, Math.max(2, kr - 3), BRICK[4], HZ); // faint cold-wind rosy tint
            over(kx + 1, ky - 2, 1, 4, SKIN[1], HZ);
          }
          // Tiny crisp dark webbing cleft notches strictly between adjacent fingers
          seg(341, 116, 354, 115, SKIN[0], HZ, 2);
          seg(347, 138, 360, 137, SKIN[0], HZ, 2);
          seg(344, 163, 357, 163, SKIN[0], HZ, 2);
          // Soft cast shadow dropped by watch case & shirt cuff onto wrist skin
          over(246, 114, 12, 78, SKIN[2], HZ);
          over(246, 120, 6, 66, SKIN[1], HZ);
          over(162, 111, 10, 88, SKIN[1], HZ);

          // ---- 4. Heavy 1990s Police Winter Wool Coat Sleeve + Inner Flannel Shirt Cuff (Left) ----
          polyOver([148, 103, 169, 106, 171, 204, 150, 207], TILE, 0, Z.PROP - 0.024, { round: 2, seed: 954 });
          polyOver([150, 105, 167, 108, 169, 202, 152, 205], TILE, 4, Z.PROP - 0.025, { round: 3, seed: 955 });
          over(160, 109, 6, 38, TILE[6], Z.PROP - 0.025);
          over(156, 172, 12, 30, STONE[3], Z.PROP - 0.025);
          seg(163, 108, 165, 202, STONE[2], Z.PROP - 0.025, 1);
          // Heavy dark navy-charcoal wool overcoat sleeve entering diagonally from lower-left
          polyOver([0, 116, 158, 92, 162, 218, 0, 258], COAL, 0, Z.PROP - 0.026, { round: 3, seed: 958 });
          paintSlab(P, shapePoly([0, 118, 155, 95, 159, 215, 0, 254]), COAT, 1, {
            z: Z.PROP - 0.028, depth: 2, bevel: 4, patternKind: 'grain', cell: 7, wear: 0.22, vary: 0.18, occ: OCC_CAST, seed: 959,
          });
          // Soft broad wool compression folds curving across bent forearm sleeve
          seg(0, 122, 152, 99, COAT[3], Z.PROP - 0.029, 4);
          seg(10, 154, 130, 139, COAT[2], Z.PROP - 0.029, 3);
          seg(14, 158, 128, 144, COAL[0], Z.PROP - 0.029, 2);
          seg(4, 193, 122, 179, COAT[2], Z.PROP - 0.029, 3);
          seg(8, 198, 120, 184, COAL[0], Z.PROP - 0.029, 2);
          seg(0, 238, 154, 209, COAL[0], Z.PROP - 0.029, 6);
          // Turned wool cuff seam & 2 gunmetal overcoat cuff buttons
          seg(132, 99, 136, 212, COAL[0], Z.PROP - 0.029, 2);
          seg(134, 99, 138, 212, COAT[3], Z.PROP - 0.029, 1);
          for (const [bx, by] of [[104, 196], [122, 193]]) {
            fillDisk(bx, by, 5, 5, INK, Z.PROP - 0.029);
            fillDisk(bx, by, 4, 4, COAL[2], Z.PROP - 0.029);
            over(bx - 2, by - 2, 3, 2, STEEL[4], Z.PROP - 0.029);
            over(bx - 1, by, 1, 1, INK, Z.PROP - 0.029);
            over(bx + 1, by + 1, 1, 1, INK, Z.PROP - 0.029);
          }
          // Subtle irregular snowflakes clinging to dark wool sleeve (no repetitive identical ovals)
          for (const [sx, sy, sw, sh] of [[18, 117, 7, 2], [46, 112, 4, 2], [72, 108, 11, 2], [108, 102, 5, 2], [139, 98, 6, 2], [62, 126, 2, 2], [96, 121, 2, 1], [121, 115, 2, 2]]) {
            over(sx, sy, sw, sh, ASH[5], Z.PROP - 0.029);
          }

          // ---- 5. Wrist-Hugging Worn Black Leather Watch Strap ----
          polyOver([192, 104, 238, 104, 236, 203, 190, 203], INK, 0, Z.PROP - 0.032, { round: 2, seed: 960 });
          polyOver([194, 106, 236, 106, 234, 201, 192, 201], COAL, 1, Z.PROP - 0.032, { round: 3, seed: 961 });
          over(194, 106, 42, 4, COAL[3], Z.PROP - 0.032);
          over(192, 196, 42, 4, COAL[0], Z.PROP - 0.032);
          for (const sy of [109, 114, 188, 193, 198]) {
            over(197, sy, 2, 3, PAPER[3], Z.PROP - 0.032);
            over(230, sy, 2, 3, PAPER[3], Z.PROP - 0.032);
          }
          for (const [lx, ly] of [[186, 111], [234, 111], [185, 181], [233, 181]]) {
            over(lx - 1, ly - 1, 10, 14, INK, Z.PROP - 0.033);
            over(lx, ly, 8, 12, STEEL[3], Z.PROP - 0.033);
            over(lx + 1, ly + 1, 3, 10, STEEL[5], Z.PROP - 0.033);
          }

          // ---- 6. Vintage 1990s Mechanical Stainless-Steel Wristwatch (center 214, 152, R=43px) ----
          const cx = 214; const cy = 152;
          const DZ = Z.PROP - 0.042; // unified flat dial z prevents finishLayerAO flower halos around hands/glare!
          // Knurled winding crown at 3 o'clock (pointing right toward hand!)
          over(cx + 41, cy - 8, 10, 16, INK, Z.PROP - 0.036);
          over(cx + 42, cy - 7, 8, 14, STEEL[3], Z.PROP - 0.036);
          for (let ky = cy - 6; ky <= cy + 5; ky += 3) {
            over(cx + 43, ky, 6, 1, STEEL[5], Z.PROP - 0.036);
            over(cx + 43, ky + 1, 6, 1, COAL[2], Z.PROP - 0.036);
          }
          fillDisk(cx, cy, 44, 44, INK, Z.PROP - 0.038);
          fillDisk(cx, cy, 42, 42, STEEL[3], Z.PROP - 0.039);
          fillDisk(cx - 1, cy - 1, 40, 40, STEEL[4], Z.PROP - 0.039);
          for (let i = 0; i < 40; i++) {
            const a = Math.PI * 0.9 + (i / 40) * Math.PI * 0.65;
            over(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, 2, 2, STEEL[5], Z.PROP - 0.039);
          }
          fillDisk(cx, cy, 37, 37, COAL[1], DZ);
          fillDisk(cx, cy, 35, 35, PAPER[4], DZ);
          // Subtle aged vignette ring & minute dots on flat dial depth DZ
          for (let i = 0; i < 96; i++) {
            const a = (i / 96) * Math.PI * 2;
            over(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 1, 1, PAPER[3], DZ);
            if (i % 6 === 0) over(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32, 1, 1, COAL[2], DZ);
          }
          // Subtle crosshair & vintage brand bar below 12
          over(cx, cy - 22, 1, 44, PAPER[3], DZ);
          over(cx - 22, cy, 44, 1, PAPER[3], DZ);
          over(cx - 8, cy - 16, 16, 2, COAL[2], DZ);
          over(cx - 5, cy - 13, 10, 1, STONE[3], DZ);
          // Soft translucent diagonal crystal reflection behind hands (clean flat DZ — zero AO rings!)
          seg(cx - 22, cy - 14, cx - 8, cy - 25, TILE[6], DZ, 2);
          seg(cx - 17, cy - 10, cx - 4, cy - 20, TILE[6], DZ, 1);

          // 12 crisp hour baton markers
          for (let h = 0; h < 12; h++) {
            const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
            if (h === 0) {
              over(cx - 2, cy - 32, 2, 8, INK, DZ);
              over(cx + 1, cy - 32, 2, 8, INK, DZ);
              continue;
            }
            if (h === 3) continue;
            const major = (h % 3 === 0);
            const r0 = major ? 24 : 27;
            const r1 = 32;
            seg(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, INK, DZ, major ? 2 : 1);
          }
          // Crimson 08:00 demolition deadline dot
          const a8 = (8 / 12) * Math.PI * 2 - Math.PI * 0.5;
          over(cx + Math.cos(a8) * 23 - 1, cy + Math.sin(a8) * 23 - 1, 3, 3, BARBER_RED[3], DZ);

          // Crisp date window "27" at 3 o'clock (zero fillText!)
          over(cx + 15, cy - 5, 16, 10, COAL[1], DZ);
          over(cx + 16, cy - 4, 14, 8, TILE[6], DZ);
          over(cx + 18, cy - 3, 4, 1, INK, DZ);
          over(cx + 21, cy - 2, 1, 2, INK, DZ);
          over(cx + 18, cy, 4, 1, INK, DZ);
          over(cx + 18, cy + 1, 1, 1, INK, DZ);
          over(cx + 18, cy + 2, 4, 1, INK, DZ);
          over(cx + 24, cy - 3, 4, 1, INK, DZ);
          over(cx + 27, cy - 2, 1, 2, INK, DZ);
          over(cx + 26, cy, 1, 3, INK, DZ);

          // Tapered blackened steel HOUR hand (06:42 -> 6.7h) & MINUTE hand (42m)
          const ah = (6.7 / 12) * Math.PI * 2 - Math.PI * 0.5;
          seg(cx - Math.cos(ah) * 4, cy - Math.sin(ah) * 4, cx + Math.cos(ah) * 19, cy + Math.sin(ah) * 19, INK, DZ, 3);
          seg(cx, cy, cx + Math.cos(ah) * 17, cy + Math.sin(ah) * 17, STEEL[4], DZ, 1);
          const am = (42 / 60) * Math.PI * 2 - Math.PI * 0.5;
          seg(cx - Math.cos(am) * 5, cy - Math.sin(am) * 5, cx + Math.cos(am) * 28, cy + Math.sin(am) * 28, INK, DZ, 2);
          seg(cx, cy, cx + Math.cos(am) * 25, cy + Math.sin(am) * 25, STEEL[4], DZ, 1);
          over(cx - 2, cy - 2, 5, 5, INK, DZ);
          over(cx - 1, cy - 1, 3, 3, STEEL[5], DZ);

          finishLayerAO(P, 5);
        },
      },
    ],
    render(r, t) {
      // Live ticking mechanical crimson second hand (discrete 1Hz step, center 214, 152)
      const cx = 214; const cy = 152;
      const sec = Math.floor(t) % 60;
      const a = (sec / 60) * Math.PI * 2 - Math.PI * 0.5;
      const b = r.batch;
      b.style(S_LIVE);
      b.line(Math.round(cx - Math.cos(a) * 8), Math.round(cy - Math.sin(a) * 8), Math.round(cx + Math.cos(a) * 31), Math.round(cy + Math.sin(a) * 31), 1, BARBER_RED[3]);
      b.rect(cx - 1, cy - 1, 2, 2, BARBER_RED[4]);
      // Gentle falling winter snowflakes drifting across foreground
      for (let i = 0; i < 12; i++) {
        const sx = (i * 67 + Math.floor(t * (10 + (i % 4) * 4))) % W;
        const sy = (i * 39 + Math.floor(t * (14 + (i % 3) * 5))) % H;
        r.fx.rect(sx, sy, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, TILE[6], 0.42 + (i % 3) * 0.14);
      }
    },
  },
};

export function getCgBaked(id) {
  const def = CG_DEFS[id];
  if (!def) return null;
  if (!CG_CACHE[id]) {
    const stack = def.sky ? CG_SKY_STACK : CG_STACK;
    CG_CACHE[id] = bakeScene({
      seed: 900,
      view: [W, H],
      size: [W, H],
      layers: stack.layers,
      stages: def.stages(),
    });
  }
  return CG_CACHE[id];
}
