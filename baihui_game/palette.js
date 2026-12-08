// @ts-check
// 《送终 · The Last Trade》Palette — cold northern winter dawn, damp concrete fluorescent,
// sweeping barber crimson/cobalt on moldy porcelain, swinging tungsten over matte coal & brick,
// livor-mortis pallor, coagulated blood, dead white honeycomb ash, gleaming steel, and canteen slop.
import {
  rampFrom, buildPalette, registerPalette, paletteBudget,
  planeTones, litRamp, mixRamps, hexToLinear, Z,
} from './engine/pixelcore.js';

// Core architectural & atmospheric material ramps (dark -> light)
export const SKY = rampFrom([0x161c24, 0x2a3442, 0x465364, 0x6d7b8c, 0x9aa6b4, 0xc3ccd4, 0xdfe5ea], 7);
export const STONE = rampFrom([0x0d1016, 0x1e242e, 0x363e4a, 0x555f6d, 0x7b8592, 0xa7b0ba, 0xd4dade], 7);
export const TILE = rampFrom([0x141a20, 0x2c3640, 0x4e5c68, 0x788894, 0xa6b4be, 0xcfd8de, 0xe8eef0], 7);
export const WOOD = rampFrom([0x0f0c0b, 0x241b17, 0x403128, 0x624c3d, 0x886d58, 0xaf947c], 6);
export const BRICK = rampFrom([0x120d0f, 0x2b1c1e, 0x4c2f30, 0x6f4644, 0x94655f, 0xb58880], 6);
export const COAL = rampFrom([0x07080b, 0x11141a, 0x1f242e, 0x333a46, 0x4f5866, 0x727c8c], 6);
export const ASH = rampFrom([0x1b1d22, 0x3b3f46, 0x656b73, 0x949a9f, 0xc4c9cc, 0xe8ecee], 6);

// Forensic, blood, paper, metal & light ramps
export const BLOOD = rampFrom([0x120507, 0x290a0e, 0x4a1117, 0x6f1a21, 0x94262e, 0xb83840], 6);
export const PAPER = rampFrom([0x2d2821, 0x574e40, 0x877b66, 0xb5a88f, 0xd8ccb4], 5);
export const LAMP = rampFrom([0x4d2c16, 0x8e562c, 0xc88e4e, 0xebc284, 0xfbe6be], 5);
export const SKIN = rampFrom([0x241916, 0x4e3931, 0x7f6255, 0xad8f7f, 0xd2b8a8], 5);
export const CORPSE_SKIN = rampFrom([0x16171d, 0x2d3038, 0x4c515b, 0x727882, 0x9ba1a8, 0xc2c7cb], 6);
export const COAT = rampFrom([0x0c0f15, 0x1b222d, 0x303a49, 0x4b586b, 0x6b7a8f], 5);
export const ROOKIE_COAT = rampFrom([0x121924, 0x243346, 0x3c526c, 0x5c7694, 0x849eb8], 5);
export const HAIR = rampFrom([0x15171c, 0x3e434c, 0x747b85, 0xaeb5bd, 0xd8dde2], 5);
export const STEEL = rampFrom([0x14181f, 0x313946, 0x586475, 0x8a97a8, 0xc2cdd8, 0xf0f5f8], 6);

// Practical colored light & environment ramps
export const FLUOR = rampFrom([0x101716, 0x23312f, 0x3f5450, 0x68827d, 0x9ab3ad, 0xcfe2dd], 6);
export const SLOP = rampFrom([0x1a1d10, 0x383f1d, 0x5d642b, 0x86833c, 0xab9e52], 5);
export const BARBER_RED = rampFrom([0x260b0f, 0x5e1820, 0x9e2b34, 0xd94e56, 0xf4888c], 5);
export const BARBER_BLUE = rampFrom([0x0b1628, 0x19345c, 0x305b94, 0x5b8ec8, 0x94c0ec], 5);
export const BULLDOZER = rampFrom([0x241a0c, 0x523b16, 0x8a6422, 0xbe8e32], 4);

export const INK = 0x07090d;
export const HAZE = SKY[4];

export const FAR = planeTones(STONE, Z.BG3, HAZE, 4, { from: 0.25, to: 0.85 });
export const MID = planeTones(STONE, Z.BG2, HAZE, 4, { from: 0.16, to: 0.76 });

function buildSpec() {
  const fluorLight = hexToLinear(0xbfe0d8).map((c) => c * 2.2);
  const redSweep = hexToLinear(0xe24a54).map((c) => c * 2.4);
  const blueSweep = hexToLinear(0x4b86d4).map((c) => c * 2.4);
  const warmBulb = hexToLinear(0xebb670).map((c) => c * 2.8);
  const coldShaft = hexToLinear(0xdce8f4).map((c) => c * 2.4);

  const litRamps = [
    // Archive fluorescent smooth wall/desk pools (eliminates hard rings)
    litRamp(FLUOR, fluorLight, { fill: [0.10, 0.13, 0.13], steps: 7, litClamp: 0.76 }),
    litRamp(STONE, fluorLight, { fill: [0.10, 0.12, 0.13], steps: 6, litClamp: 0.76 }),
    // Barber red & blue sweeping light across white tiles & corpse pallor
    ...mixRamps([TILE, CORPSE_SKIN], [redSweep, blueSweep], { fill: [0.07, 0.08, 0.11], steps: 6, litClamp: 0.74 }),
    // Coal shop swinging warm yellow bulb across brick, wood & coal
    ...mixRamps([BRICK, WOOD, COAL], [warmBulb], { fill: [0.05, 0.04, 0.05], steps: 6, litClamp: 0.72 }),
    // Sharpener harsh cold daylight shaft across wood, ash & corpse pallor
    ...mixRamps([WOOD, ASH, CORPSE_SKIN], [coldShaft], { fill: [0.06, 0.07, 0.09], steps: 5, litClamp: 0.78 }),
  ];

  return {
    ramps: [
      SKY, STONE, TILE, WOOD, BRICK, COAL, ASH,
      BLOOD, PAPER, LAMP, SKIN, CORPSE_SKIN, COAT, ROOKIE_COAT,
      HAIR, STEEL, FLUOR, SLOP, BARBER_RED, BARBER_BLUE, BULLDOZER,
      FAR, MID,
      ...litRamps,
    ],
    colors: [INK, 0xb82424, 0xd89c3e, 0xf6f8fa],
  };
}

export function checkPaletteBudget() {
  return paletteBudget(buildSpec());
}

export function initPalette() {
  const pal = buildPalette(buildSpec());
  registerPalette('baihui', pal);
  return pal;
}
