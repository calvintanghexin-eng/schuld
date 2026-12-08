// @ts-check
// 《送终 · The Last Trade》Procedural Pixelcore Architectural, Prop & Silhouette Kit
// Built strictly on Pixelcore's SHAPE × FORM × MATERIAL + createRoom + bakeOcclusion + bakeReflection.
import {
  Z, OCC_CAST, OCC_COVER,
  shapeRect, shapeEllipse, shapePoly, shapeBlob, shapeEdge,
  formFlat, formPlane, formRound, formRelief, formBevel, formRidged,
  patternOf, patternSum, paintSurface,
  createRoom, SURF,
  bakeOcclusion, bakeReflection,
  hash2, mixHex, cable,
} from './engine/pixelcore.js';
import {
  STONE, TILE, WOOD, BRICK, COAL, ASH, BLOOD, PAPER,
  CORPSE_SKIN, COAT, HAIR, STEEL, FLUOR, INK,
} from './palette.js';

/**
 * Paint a crisp architectural or prop rect with explicit z, occ, emis, normal, and optional light props.
 */
export function putBox(pb, x, y, w, h, color, z = Z.PROP, occ = 0, emis = 0, nx = 0, ny = 0, mat = 0) {
  pb.brush({ z, occ, emis, nx, ny, mat: /** @type {any} */ (mat) });
  pb.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h), color);
  pb.brush({ mat: 0, emis: 0, nx: 0, ny: 0 });
}

/**
 * Paint a polygon or blob as a 3D faceted organic relief mass (coats, bodies, towels, snowdrifts, coal heaps).
 */
export function paintMass(pb, ptsOrShape, ramp, body, o = {}) {
  let sh = Array.isArray(ptsOrShape) ? shapePoly(ptsOrShape) : ptsOrShape;
  if (o.edge !== false) {
    sh = shapeEdge(sh, {
      kind: o.edgeKind ?? 'wobble',
      amp: o.amp ?? 1.4,
      cell: o.edgeCell ?? 7,
      seed: o.seed ?? 11,
    });
  }
  const form = formRelief({
    shape: sh,
    round: o.round ?? 7,
    bumps: o.bumps ?? [[0.055, 3.8], [0.14, 1.4]],
    depth: o.depth ?? 4,
    seed: o.seed ?? 11,
  });
  const pat = o.pattern === null
    ? null
    : (o.pattern ?? patternOf('grain', { cell: o.cell ?? 8, seed: o.seed ?? 11 }));
  return paintSurface(pb, sh, form, {
    ramp,
    body: body ?? (ramp.length >> 1),
    pattern: pat,
    wear: o.wear ?? 0.2,
    vary: o.vary ?? 0.25,
    occ: o.occ ?? 0,
    emis: o.emis ?? 0,
    light: o.light,
    seed: o.seed ?? 11,
  }, { z: o.z ?? Z.PROP, origin: o.origin ?? [sh.x, sh.y] });
}

/**
 * Paint a beveled / grooved rigid slab (steel cabinets, tables, whetstones, doors, wooden benches, razor handles).
 */
export function paintSlab(pb, shape, ramp, body, o = {}) {
  const sh = o.chip ? shapeEdge(shape, { kind: 'chip', amp: o.chip, cell: 9, seed: o.seed ?? 5 }) : shape;
  const form = formBevel(sh, {
    width: o.bevel ?? 2,
    profile: o.profile ?? 'bevel',
    tilt: o.tilt ?? 0.72,
    depth: o.depth ?? 3,
  });
  const pat = o.patternKind ? patternOf(o.patternKind, { cell: o.cell ?? [14, 8], seed: o.seed ?? 5 }) : (o.pattern ?? null);
  return paintSurface(pb, sh, form, {
    ramp,
    body: body ?? (ramp.length >> 1),
    pattern: pat,
    wear: o.wear ?? 0.22,
    vary: o.vary ?? 0.25,
    occ: o.occ ?? 0,
    emis: o.emis ?? 0,
    light: o.light,
    seed: o.seed ?? 5,
  }, { z: o.z ?? Z.PROP, origin: o.origin ?? [sh.x, sh.y] });
}

/**
 * Paint a cylindrical, spherical, dome, or conical 3D form (stoves, mugs, pipes, skulls, barber pole, drums).
 */
export function paintRound(pb, of, box, ramp, body, o = {}) {
  const [x, y, w, h] = box;
  const sh = (of === 'sphere' || of === 'dome')
    ? shapeEllipse(x + w / 2, of === 'dome' ? y + h : y + h / 2, w / 2, of === 'dome' ? h : h / 2)
    : shapeRect(x, y, w, h);
  const form = formRound({
    of,
    box,
    bands: o.bands ?? 0,
    light: o.lightDir ?? [-0.55, -0.85],
    tilt: o.tilt ?? [0.75, -0.45],
    depth: o.depth ?? 4,
  });
  const pat = o.patternKind ? patternOf(o.patternKind, { cell: o.cell ?? 8, seed: o.seed ?? 7 }) : (o.pattern ?? null);
  return paintSurface(pb, sh, form, {
    ramp,
    body: body ?? (ramp.length >> 1),
    pattern: pat,
    wear: o.wear ?? 0.15,
    occ: o.occ ?? 0,
    emis: o.emis ?? 0,
    light: o.light,
    seed: o.seed ?? 7,
  }, { z: o.z ?? Z.PROP });
}

/**
 * Paint a tilted / foreshortened plane (roofs, tabletops in perspective, angled blood pools, slanted boards).
 */
export function paintTilted(pb, shape, ramp, body, o = {}) {
  const form = o.ridged
    ? formRidged(formPlane({
      origin: o.origin ?? [shape.x, shape.y],
      pitch: o.pitch ?? 0,
      yaw: o.yaw ?? 0,
      roll: o.roll ?? 0,
      horizon: o.horizon,
      vanish: o.vanish,
    }), o.ridged)
    : formPlane({
      origin: o.origin ?? [shape.x, shape.y],
      pitch: o.pitch ?? 0,
      yaw: o.yaw ?? 0,
      roll: o.roll ?? 0,
      horizon: o.horizon,
      vanish: o.vanish,
    });
  const pat = o.patternKind ? patternOf(o.patternKind, { cell: o.cell ?? [16, 10], seed: o.seed ?? 9 }) : (o.pattern ?? null);
  return paintSurface(pb, shape, form, {
    ramp,
    body: body ?? (ramp.length >> 1),
    pattern: pat,
    wear: o.wear ?? 0.2,
    vary: o.vary ?? 0.28,
    occ: o.occ ?? 0,
    emis: o.emis ?? 0,
    light: o.light,
    seed: o.seed ?? 9,
  }, { z: o.z ?? Z.WALL });
}

/**
 * Build and paint a 1-point perspective interior shell with receding walls, floor, ceiling joists, damp stains & framing.
 */
export function buildInteriorShell(pb, cfg) {
  const W = cfg.w ?? 480;
  const H = cfg.h ?? 270;
  const room = createRoom({
    view: [W, H],
    back: cfg.back,
    vp: cfg.vp,
    focal: cfg.focal ?? W * 0.68,
    zBack: cfg.zBack ?? Z.WALL,
    zNear: cfg.zNear ?? 0.29,
    slant: cfg.slant ?? 0.72,
  });

  const wallMat = {
    ramp: cfg.wallRamp ?? STONE,
    body: cfg.wallBody ?? 2,
    pattern: patternSum(
      patternOf(cfg.wallPattern ?? 'courses', { cell: cfg.wallCell ?? [22, 11], jitter: 0.2, seed: cfg.seed ?? 11 }),
      patternOf('streaks', { along: 'v', cell: 9, amount: 0.3, seed: (cfg.seed ?? 11) + 3 }),
    ),
    wear: cfg.wallWear ?? 0.35,
    vary: 0.32,
    occ: 0,
    seed: cfg.seed ?? 11,
  };

  const floorMat = {
    ramp: cfg.floorRamp ?? STONE,
    body: cfg.floorBody ?? 2,
    pattern: patternOf(cfg.floorPattern ?? 'tiles', { cell: cfg.floorCell ?? [18, 18], seed: (cfg.seed ?? 11) + 7 }),
    wear: cfg.floorWear ?? 0.35,
    vary: 0.28,
    occ: 0,
    light: cfg.floorLight,
    seed: (cfg.seed ?? 11) + 7,
  };

  const ceilMat = {
    ramp: cfg.ceilRamp ?? COAL,
    body: cfg.ceilBody ?? 2,
    pattern: patternOf(cfg.ceilPattern ?? 'boards', { cell: cfg.ceilCell ?? [28, 12], seed: (cfg.seed ?? 11) + 13 }),
    wear: 0.25,
    vary: 0.22,
    occ: 0,
    seed: (cfg.seed ?? 11) + 13,
  };

  paintSurface(pb, room.shape(SURF.BACK), room.form(SURF.BACK), wallMat, { z: Z.WALL });
  paintSurface(pb, room.shape(SURF.LEFT), room.form(SURF.LEFT, { yaw: 56 }), wallMat, { z: Z.WALL - 0.03 });
  paintSurface(pb, room.shape(SURF.RIGHT), room.form(SURF.RIGHT, { yaw: 56 }), wallMat, { z: Z.WALL - 0.03 });
  paintSurface(pb, room.shape(SURF.CEIL), room.form(SURF.CEIL, { pitch: 62 }), ceilMat, { z: Z.WALL - 0.04 });
  paintSurface(pb, room.shape(SURF.FLOOR), room.form(SURF.FLOOR, { pitch: 64 }), floorMat, { z: Z.SURFACE + 0.02 });

  // Solid ground collision/shadow receiver strip under walkable floor
  const [bx0, by0, bx1, by1] = cfg.back;
  putBox(pb, 0, by1, W, 2, cfg.wallRamp ? cfg.wallRamp[1] : COAL[1], Z.WALL - 0.003, 0, 0, 0, -0.5);

  // Damp water-seepage & corner grime along upper wall joints
  const stainRamp = cfg.stainRamp ?? FLUOR;
  for (let i = 0; i < 24; i++) {
    const sx = bx0 + 6 + Math.round(hash2(i, 1, cfg.seed ?? 11) * Math.max(12, bx1 - bx0 - 20));
    const sh = 6 + Math.round(hash2(i, 2, cfg.seed ?? 11) * 22);
    const sw = 3 + Math.round(hash2(i, 3, cfg.seed ?? 11) * 5);
    putBox(pb, sx, by0, sw, sh, stainRamp[1], Z.WALL - 0.002, 0);
  }

  // Ceiling rafters / concrete ribs in depth
  const beamRamp = cfg.beamRamp ?? WOOD;
  for (const frac of [0.22, 0.55, 0.85]) {
    const yCeil = Math.round(by0 * frac);
    const xL = Math.round(bx0 * frac);
    const xR = Math.round(W - (W - bx1) * frac);
    putBox(pb, xL, yCeil, xR - xL, Math.max(3, Math.round(7 * (1 - frac * 0.5))), beamRamp[1], Z.PROP - 0.03, OCC_COVER, 0, 0, 0.6);
  }

  // Dark foreground framing jambs on extreme left/right to reinforce claustrophobia
  const frameW = cfg.frameW ?? 22;
  if (frameW > 0) {
    paintSlab(pb, shapeRect(0, 0, frameW, H), COAL, 0, { z: Z.NEAR + 0.04, bevel: 3, occ: 255, seed: 91 });
    paintSlab(pb, shapeRect(W - frameW, 0, frameW, H), COAL, 0, { z: Z.NEAR + 0.04, bevel: 3, occ: 255, seed: 92 });
    paintSlab(pb, shapeRect(0, 0, W, cfg.topFrameH ?? 14), COAL, 0, { z: Z.NEAR + 0.04, bevel: 2, occ: 255, seed: 93 });
  }

  return room;
}

/**
 * Bake rich contact & crevice ambient occlusion across a finished layer.
 */
export function finishLayerAO(pb, reach = 5) {
  bakeOcclusion(pb, { reach, gap: 3, levels: 3 });
}

/**
 * Bake subtle planar reflection on wet tiles, mirrors, puddles, or frozen river ice.
 */
export function finishPlanarReflection(pb, lineY, o = {}) {
  bakeReflection(pb, pb, {
    axis: o.axis ?? 'y',
    line: lineY,
    onMat: o.onMat ?? true,
    stretch: o.stretch ?? 1.2,
    gap: o.gap ?? 0.35,
    jitter: o.jitter ?? 1,
    tone: (c, under, refl) => mixHex(under, c, Math.min(0.65, refl * (o.gain ?? 0.75))),
  });
}

// ============================================================================
// RESTRAINED, CLEAR HUMAN-SILHOUETTE ROOM CORPSES
// ("尸体不要太详细，能看出人形，出血位置和血，构图有冲击力就行")
// ============================================================================

/**
 * Room-scale Corpse 1: Old Zhou lying supine on white tiles, head on 4-fold grey towel,
 * stark dark blood at caved forehead & pooling into towel, coarse whetstone beside hand.
 */
export function paintRoomCorpseZhou(pb, x, y, z = Z.PROP - 0.02) {
  // Congealed dark crimson blood pool stopping cleanly on the right of the folded towel
  const pool = shapeBlob(x + 20, y + 3, 28, 6, { amp: 0.22, lobes: 5, seed: 301 });
  paintSurface(pb, pool, formFlat(), {
    ramp: BLOOD, body: 2,
    light: { gloss: 0.55, receive: 0.6 },
  }, { z: z + 0.008 });
  const innerPool = shapeBlob(x + 18, y + 2, 16, 4, { amp: 0.18, lobes: 4, seed: 302 });
  paintSurface(pb, innerPool, formFlat(), {
    ramp: BLOOD, body: 3,
    light: { gloss: 0.75, receive: 0.6 },
  }, { z: z + 0.006 });

  // Neat 4-fold thick grey towel tucked beneath his head
  paintSlab(pb, shapeRect(x + 2, y - 4, 22, 7), STONE, 4, {
    z: z + 0.004, bevel: 2, patternKind: 'weave', cell: 4, seed: 303,
  });
  // Blood soaked into the inner edge of the grey towel
  putBox(pb, x + 10, y - 3, 12, 4, BLOOD[2], z + 0.003);

  // Clear human supine silhouette: head (tilted slightly), pale barber smock torso, arms, dark trousers, cloth shoes
  // Head & grey hair
  paintRound(pb, 'sphere', [x + 6, y - 15, 14, 12], CORPSE_SKIN, 3, { z, tilt: [0.6, -0.35] });
  putBox(pb, x + 5, y - 13, 5, 8, HAIR[2], z - 0.002);
  // Stark bleeding site on forehead/brow (caved-in shadow + crimson blood)
  paintMass(pb, shapePoly([x + 11, y - 15, x + 19, y - 14, x + 18, y - 9, x + 12, y - 10]), BLOOD, 3, {
    z: z - 0.003, round: 3, seed: 304, edge: false,
  });
  // Supine ribcage & pale smock torso
  paintMass(pb, [
    x + 20, y - 13, x + 52, y - 11, x + 56, y - 2, x + 19, y - 1,
  ], TILE, 3, { z, round: 6, occ: OCC_CAST, seed: 305 });
  // Both arms relaxed outward after releasing the heavy stone from overhead
  paintMass(pb, [
    x + 22, y - 10, x + 36, y - 3, x + 38, y + 2, x + 20, y - 4,
  ], TILE, 2, { z: z - 0.004, round: 3, seed: 306 });
  putBox(pb, x + 36, y - 1, 5, 4, CORPSE_SKIN[3], z - 0.005);
  // Trousers & two cloth shoes angled outward in death
  paintMass(pb, [
    x + 53, y - 10, x + 82, y - 7, x + 84, y - 1, x + 52, y - 1,
  ], COAT, 1, { z, round: 5, seed: 307 });
  paintSlab(pb, shapePoly([x + 81, y - 11, x + 88, y - 13, x + 89, y - 1, x + 81, y - 1]), COAL, 1, { z: z - 0.002, bevel: 1 });
  paintSlab(pb, shapePoly([x + 77, y - 9, x + 83, y - 12, x + 84, y - 2, x + 77, y - 2]), COAL, 0, { z: z + 0.002, bevel: 1 });

  // Heavy coarse whetstone slipped right beside his right shoulder ("就滑落在他右肩边")
  paintSlab(pb, shapePoly([x + 17, y + 0, x + 37, y - 1, x + 39, y + 7, x + 16, y + 8]), STONE, 3, {
    z: z - 0.008, bevel: 2, patternKind: 'grain', occ: OCC_CAST, seed: 308,
  });
  paintMass(pb, shapePoly([x + 17, y + 0, x + 26, y - 1, x + 25, y + 6, x + 16, y + 6]), BLOOD, 3, {
    z: z - 0.01, round: 2, edge: false, seed: 309,
  });
}

/**
 * Room-scale Corpse 2: Old Li seated rigid against right plank wall on a low wooden stump,
 * head crooked sideways, dark coughed blood crusted down mouth & open jacket, dead-white-ash stove between feet.
 */
export function paintRoomCorpseLi(pb, x, y, z = Z.PROP - 0.02) {
  // Low wooden stump stool
  paintRound(pb, 'cylinder', [x + 18, y - 20, 24, 20], WOOD, 2, {
    z: z + 0.004, patternKind: 'boards', cell: 5, occ: OCC_CAST, seed: 401,
  });

  // Slumped seated torso in dark padded cotton jacket
  paintMass(pb, [
    x + 12, y - 48, x + 38, y - 46, x + 42, y - 18, x + 10, y - 18,
  ], COAT, 1, { z, round: 6, occ: OCC_CAST, seed: 402 });

  // Head tilted sharply to one side against the wall
  paintRound(pb, 'sphere', [x + 16, y - 62, 14, 14], CORPSE_SKIN, 2, { z: z - 0.002, tilt: [0.65, -0.4] });
  putBox(pb, x + 17, y - 64, 12, 5, HAIR[2], z - 0.004);

  // Unmistakable bleeding: dark coughed-up blood from mouth crusted down chin & open chest front
  paintMass(pb, [
    x + 17, y - 52, x + 23, y - 51, x + 27, y - 28, x + 15, y - 29,
  ], BLOOD, 1, { z: z - 0.005, round: 3, seed: 403 });
  putBox(pb, x + 18, y - 53, 4, 4, BLOOD[2], z - 0.006);

  // Bent legs & two worn cloth shoes flanking the stove
  paintMass(pb, [x + 2, y - 22, x + 20, y - 22, x + 14, y - 2, x - 4, y - 2], COAT, 0, { z: z - 0.002, round: 4, seed: 404 });
  paintMass(pb, [x + 24, y - 22, x + 40, y - 20, x + 36, y - 2, x + 24, y - 2], COAT, 0, { z: z + 0.002, round: 4, seed: 405 });
  putBox(pb, x - 8, y - 5, 11, 5, COAL[0], z - 0.004);
  putBox(pb, x + 26, y - 5, 11, 5, COAL[0], z - 0.001);

  // Iron honeycomb coal stove between his feet + collapsed mound of DEAD WHITE ASH ("白灰")
  paintRound(pb, 'cylinder', [x + 4, y - 28, 22, 27], COAL, 2, {
    z: z - 0.008, occ: OCC_CAST, light: { gloss: 0.35 }, seed: 406,
  });
  putBox(pb, x + 9, y - 8, 8, 5, COAL[0], z - 0.01); // draft vent door
  // Stark mound of dead white ash crowning the stove rim
  paintMass(pb, shapeBlob(x + 15, y - 29, 10, 5, { amp: 0.2, lobes: 5, seed: 407 }), ASH, 5, {
    z: z - 0.012, round: 4, seed: 407,
  });
  // Spilled white ash dust around stove base
  paintSurface(pb, shapeEllipse(x + 15, y - 1, 15, 3), formFlat(), { ramp: ASH, body: 4 }, { z: z - 0.006 });
}

/**
 * Room-scale Corpse 3: Old Chen slumped backward against rough timber crate behind counter,
 * upturned chin, stark slashed throat soaking black coat & dripping onto residual snow, horizontal blood wipe on thigh.
 */
export function paintRoomCorpseChen(pb, x, y, z = Z.PROP - 0.02) {
  // Residual wind-blown snow patch under the crate & counter edge catching the dripping blood!
  paintMass(pb, shapeBlob(x + 18, y + 2, 22, 4, { amp: 0.2, lobes: 5, seed: 500 }), ASH, 5, {
    z: z + 0.006, round: 2,
  });

  // Rough timber coal crate behind him
  paintSlab(pb, shapeRect(x - 8, y - 54, 38, 54), WOOD, 2, {
    z: z + 0.005, bevel: 2, patternKind: 'boards', cell: [22, 7], occ: OCC_CAST, seed: 501,
  });

  // Slumped black-coated torso leaning back
  paintMass(pb, [
    x + 8, y - 44, x + 36, y - 40, x + 40, y - 10, x + 10, y - 10,
  ], COAL, 0, { z, round: 6, occ: OCC_CAST, seed: 502 });

  // Upturned head resting back on crate top edge (clean-shaven jaw facing up)
  paintRound(pb, 'sphere', [x + 10, y - 57, 14, 13], CORPSE_SKIN, 3, { z: z - 0.002, tilt: [0.7, -0.35] });
  putBox(pb, x + 7, y - 58, 9, 6, HAIR[2], z - 0.003);

  // Stark gaping throat slash & saturated dark-red blood soaking down coat front & crate edge to snow
  putBox(pb, x + 16, y - 46, 10, 4, BLOOD[4], z - 0.006);
  paintMass(pb, [
    x + 14, y - 44, x + 28, y - 42, x + 30, y - 8, x + 16, y - 8,
  ], BLOOD, 2, { z: z - 0.004, round: 4, seed: 503 });

  // Dark red blood stain spreading across the blown snow beneath his coat hem & crate edge!
  paintSurface(pb, shapeBlob(x + 22, y + 2, 13, 3.5, { amp: 0.2, lobes: 4, seed: 504 }), formFlat(), {
    ramp: BLOOD, body: 3, light: { gloss: 0.5 },
  }, { z: z + 0.004 });

  // Outstretched legs in cotton trousers + unmistakable straight crimson razor-wipe across right thigh!
  paintMass(pb, [
    x + 30, y - 18, x + 66, y - 14, x + 70, y - 2, x + 28, y - 2,
  ], COAL, 1, { z: z - 0.002, round: 5, seed: 505 });
  putBox(pb, x + 42, y - 12, 18, 4, BLOOD[3], z - 0.006); // flat deliberate blood wipe on thigh!
  // Limp coal-darkened right arm & hand hanging just above the thigh wipe
  paintMass(pb, [x + 26, y - 34, x + 36, y - 32, x + 42, y - 13, x + 34, y - 13], COAL, 0, {
    z: z - 0.005, round: 3, seed: 506,
  });
  putBox(pb, x + 37, y - 15, 5, 5, CORPSE_SKIN[2], z - 0.007);
  putBox(pb, x + 66, y - 8, 9, 8, COAL[0], z - 0.003); // cloth shoe

  void cable;
}
