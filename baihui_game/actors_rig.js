// @ts-check
// 《送终 · The Last Trade》Articulated Multi-Pose Character Rigs (createBiped IK + Cloth + Breath)
// Powers:
//   1. Protagonist (老警员) — walk, idle+breath, kneel_inspect, reach, cover_nose, wave_out,
//      carry_full, carry_empty, walk_away_back (VIEWS.back)
//   2. Deputy / Young Rookie (年轻协勤) — AI follow, nervous_idle, rub_hands, shock_back,
//      vomit_doorframe, stumble_out, kneel_eat_snow, shiver_far
//   3. Archive Superior (审卷上级) — desk_read, spread_photos, look_up, tap_table, slam_stamp, toss_file
import {
  createBiped, createClothTail, VIEWS, Z, makeStyle, clamp, stridePhase,
} from './engine/pixelcore.js';
import {
  SKIN, CORPSE_SKIN, COAT, ROOKIE_COAT, COAL, STONE, TILE, BLOOD, BARBER_BLUE, INK,
} from './palette.js';

const S_PROP_FRONT = makeStyle({ z: Z.HERO - 0.012, occ: 0, shade: 'flat' });
const S_BREATH = makeStyle({ z: Z.HERO - 0.015, occ: 0, shade: 'flat' });

/**
 * Create the Protagonist (veteran officer in knee-length dark winter coat + grey scarf).
 */
export function createProtagonistActor() {
  const rig = createBiped({
    H: 38,
    head: 0.27,
    build: 1.08,
    hem: 0.24, // long winter overcoat
    folds: 3,
    belt: true,
    skin: SKIN,
    top: COAT,
    legs: COAL,
    shoes: COAL,
    hair: COAL,
    brow: COAL[0],
    outline: INK,
    face: true,
    z: Z.HERO,
    name: 'protagonist',
  });

  const scarf = createClothTail({
    n: 5,
    step: 2.2,
    width: [3, 2],
    ramp: STONE,
    z: Z.HERO - 0.004,
    gravity: 22,
    drag: 0.12,
  });

  const st = {
    x: 96,
    y: 228,
    vx: 0,
    facing: 1,
    turn: 0.88,
    poseMode: 'normal', // normal | kneel | reach | cover_nose | wave_out | carry_full | carry_empty | back_leave
    poseTimer: 0,
    phase: 0,
    t: 0,
    breathPuffs: /** @type {Array<{x:number, y:number, life:number, max:number}>} */ ([]),
    breathCooldown: 1.4,
  };

  function reset(x, y, facing = 1, mode = 'normal') {
    st.x = x;
    st.y = y;
    st.vx = 0;
    st.facing = facing;
    st.turn = facing * 0.88;
    st.phase = 0;
    st.poseMode = mode;
    st.poseTimer = 0;
    rig.pose.yaw = NaN;
    rig.pose.turn = st.turn;
    rig.pose.legs = 'stand';
    rig.build();
    scarf.reset(rig, x, y);
  }

  function act(mode, duration = 1.6) {
    st.poseMode = mode;
    st.poseTimer = duration;
  }

  function update(dt, opts = {}) {
    st.t += dt;
    const outdoors = !!opts.outdoors;
    if (st.poseTimer > 0 && st.poseMode !== 'carry_full' && st.poseMode !== 'carry_empty' && st.poseMode !== 'back_leave') {
      st.poseTimer -= dt;
      if (st.poseTimer <= 0) st.poseMode = 'normal';
    }

    const P = rig.pose;
    const speed = Math.abs(st.vx);
    const moving = speed > 5;
    const walkK = clamp(speed / 44, 0, 1);
    const targetTurn = (st.poseMode === 'wave_out' ? -1 : st.facing) * 0.88;
    st.turn += (targetTurn - st.turn) * Math.min(1, dt * 14);

    // Reset defaults
    P.yaw = NaN;
    P.turn = st.turn;
    P.crouch = 0;
    P.bow = 0;
    P.lean = clamp(st.vx / 260, -0.09, 0.09);
    P.nod = 0.05;
    P.blink = (Math.sin(st.t * 1.7) > 0.97) ? 1 : 0;
    P.breath = Math.sin(st.t * 2.1) * 1.1;
    P.swing = 0.25 * walkK;
    P.hands[0] = NaN; P.hands[1] = NaN; P.hands[2] = NaN; P.hands[3] = NaN;
    P.feet[0] = NaN; P.feet[1] = NaN; P.feet[2] = NaN; P.feet[3] = NaN;

    if (st.poseMode === 'back_leave') {
      P.yaw = VIEWS.back;
      P.legs = moving ? 'walk' : 'stand';
      if (moving) st.phase = stridePhase(st.phase, speed * dt, 36);
      P.stride = st.phase;
      P.halfStride = 2.0 + 4.0 * walkK;
      P.hands[0] = -4; P.hands[1] = 20;
    } else if (moving) {
      P.legs = 'walk';
      // 3-arg stridePhase(phase, movedPx, cycleLen): ~1.4 calm heavy-overcoat cycles/sec at 54 px/s
      st.phase = stridePhase(st.phase, speed * dt, 38);
      P.stride = st.phase;
      P.halfStride = 2.0 + 4.4 * walkK;
      if (st.poseMode === 'carry_full') {
        P.hands[0] = 9; P.hands[1] = 20;
        P.hands[2] = 8; P.hands[3] = 19;
        P.bow = 0.08;
      } else if (st.poseMode === 'carry_empty') {
        P.hands[0] = 3; P.hands[1] = 21;
      }
    } else {
      P.legs = 'stand';
      if (st.poseMode === 'kneel') {
        P.legs = 'kneel';
        P.bow = 0.48;
        P.nod = 0.36;
        P.hands[0] = 7; P.hands[1] = 10;
      } else if (st.poseMode === 'reach') {
        P.bow = 0.16;
        P.hands[0] = 12; P.hands[1] = 23 + Math.sin(st.t * 4.5) * 1.1;
      } else if (st.poseMode === 'cover_nose') {
        // Hand raised to cover mouth & nose against stench ("我用手背掩住口鼻")
        P.bow = 0.12;
        P.nod = 0.18;
        P.hands[0] = 5; P.hands[1] = 30;
      } else if (st.poseMode === 'wave_out') {
        const wv = Math.sin(st.t * 7.5) * 2.6;
        P.hands[0] = 11 + wv; P.hands[1] = 25;
      } else if (st.poseMode === 'carry_full') {
        P.hands[0] = 9; P.hands[1] = 20;
        P.hands[2] = 8; P.hands[3] = 19;
        P.bow = 0.06;
      } else if (st.poseMode === 'carry_empty') {
        // Empty crate tucked under arm + patting dust off hands
        const pat = Math.abs(Math.sin(st.t * 6.5)) * 2.2;
        P.hands[0] = 6; P.hands[1] = 20 + pat;
        P.hands[2] = 5; P.hands[3] = 20;
      }
    }

    rig.build();
    scarf.follow(rig, st.x, st.y, dt, st.vx + (opts.windX ?? -6), 0);

    // Cold winter breath vapor puffs outdoors
    if (outdoors) {
      st.breathCooldown -= dt;
      if (st.breathCooldown <= 0) {
        st.breathCooldown = 2.6;
        st.breathPuffs.push({
          x: st.x + st.facing * 6,
          y: st.y - (P.legs === 'kneel' ? 24 : 32),
          life: 0,
          max: 1.15,
        });
      }
    }
    for (let i = st.breathPuffs.length - 1; i >= 0; i--) {
      const bp = st.breathPuffs[i];
      bp.life += dt;
      bp.x += st.facing * dt * 5;
      bp.y -= dt * 6;
      if (bp.life >= bp.max) st.breathPuffs.splice(i, 1);
    }
  }

  function draw(r, camX = 0) {
    scarf.draw(r);
    rig.draw(r, Math.round(st.x), Math.round(st.y), Z.HERO, 'protagonist');
    const b = r.batch;

    // Draw carried blue plastic evidence crate in hands / under arm
    if (st.poseMode === 'carry_full') {
      b.style(S_PROP_FRONT);
      const cx = Math.round(st.x + st.facing * 8) - 8;
      const cy = Math.round(st.y - 23);
      b.rect(cx, cy, 17, 9, BARBER_BLUE[1]);
      b.rect(cx + 1, cy + 1, 15, 3, BARBER_BLUE[2]);
      // 3 tools peeking above crate rim: bloodied stone, ash stove, black-horn razor
      b.rect(cx + 2, cy - 2, 5, 3, STONE[3]);
      b.rect(cx + 2, cy - 2, 2, 2, BLOOD[3]);
      b.rect(cx + 8, cy - 3, 5, 4, COAL[2]);
      b.rect(cx + 9, cy - 4, 3, 1, TILE[6]);
      b.rect(cx + 13, cy - 1, 3, 2, COAL[0]);
    } else if (st.poseMode === 'carry_empty' || st.poseMode === 'back_leave') {
      b.style(S_PROP_FRONT);
      const cx = Math.round(st.x - st.facing * 3) - 6;
      const cy = Math.round(st.y - 22);
      b.rect(cx, cy, 12, 8, BARBER_BLUE[1]);
      b.rect(cx + 1, cy + 1, 10, 2, BARBER_BLUE[2]);
    }

    // Draw cold breath vapor
    if (st.breathPuffs.length) {
      b.style(S_BREATH);
      for (const bp of st.breathPuffs) {
        const k = bp.life / bp.max;
        if (k < 0.75) {
          r.fx.rect(Math.round(bp.x), Math.round(bp.y), k > 0.35 ? 3 : 2, 2, TILE[5], (1 - k) * 0.42);
        }
      }
    }
    void camX;
  }

  return { st, rig, reset, act, update, draw };
}

/**
 * Create the Young Deputy / Rookie Auxiliary Officer (年轻协勤).
 * Present in Archive, follows protagonist on Street, enters Barber & vomits convulsively,
 * stumbles out, kneels eating snow outside Barber, and shivers 3m away outside Coal shop!
 */
export function createRookieActor() {
  const rig = createBiped({
    H: 35,
    head: 0.28,
    build: 0.92, // younger, thinner frame
    hem: 0.36,   // padded auxiliary-police jacket
    folds: 2,
    belt: true,
    skin: CORPSE_SKIN, // pale cold face ("脸白得像纸")
    top: ROOKIE_COAT,
    legs: COAT,
    shoes: COAL,
    hair: COAL,
    brow: COAL[0],
    outline: INK,
    face: true,
    z: Z.ACTOR,
    name: 'rookie',
    parts: {
      cap: { ramp: ROOKIE_COAT, layer: 'head' },
    },
    add(fig, J, layer) {
      if (layer !== 'head') return;
      const cid = fig.part.cap;
      // Winter police cap crown & visor
      fig.ellipse(J.headU, J.headV + J.headR * 0.55, J.headR * 1.15, J.headR * 0.65, cid);
      fig.capsule(J.headU + J.headR * 0.4, J.headV + J.headR * 0.32, J.headU + J.headR * 1.45, J.headV + J.headR * 0.28, 1.3, 1.0, cid);
    },
  });

  const st = {
    visible: true,
    x: 56,
    y: 228,
    vx: 0,
    facing: 1,
    turn: 0.84,
    following: false,
    mode: 'follow', // archive_stand | follow | shock | vomit | stumble_out | eat_snow | shiver_far | hidden
    phase: 0,
    t: 0,
    breathTimer: 1.9,
    puffs: /** @type {Array<{x:number,y:number,life:number}>} */ ([]),
  };

  function setMode(mode, x, y, facing = 1) {
    st.mode = mode;
    st.visible = mode !== 'hidden';
    if (x !== undefined) st.x = x;
    if (y !== undefined) st.y = y;
    st.facing = facing;
    st.turn = facing * 0.84;
    st.vx = 0;
    st.phase = 0;
    st.following = false;
  }

  function update(dt, leaderX = 120, outdoors = false) {
    st.t += dt;
    if (!st.visible || st.mode === 'hidden') return;

    const P = rig.pose;
    P.yaw = NaN;
    P.crouch = 0;
    P.bow = 0;
    P.lean = 0;
    P.nod = 0.06;
    P.blink = (Math.sin(st.t * 2.3 + 1) > 0.96) ? 1 : 0;
    P.breath = Math.sin(st.t * 2.8) * 1.1;
    P.swing = 0.24;
    P.hands[0] = NaN; P.hands[1] = NaN; P.hands[2] = NaN; P.hands[3] = NaN;

    if (st.mode === 'follow') {
      const targetX = leaderX - 38;
      const diff = targetX - st.x;
      // Clean hysteresis so rookie never oscillates when catching up to leader
      if (!st.following && Math.abs(diff) > 12) st.following = true;
      if (st.following && Math.abs(diff) < 5) st.following = false;
      if (st.following) {
        const dir = Math.sign(diff);
        st.vx += (dir * 48 - st.vx) * Math.min(1, dt * 8);
        st.facing = dir;
      } else {
        st.vx *= Math.max(0, 1 - dt * 12);
        if (Math.abs(st.vx) < 1) st.vx = 0;
      }
      st.x += st.vx * dt;
      const spd = Math.abs(st.vx);
      st.turn += (st.facing * 0.84 - st.turn) * Math.min(1, dt * 12);
      P.turn = st.turn;
      if (spd > 5) {
        const walkK = clamp(spd / 40, 0, 1);
        st.phase = stridePhase(st.phase, spd * dt, 34);
        P.legs = 'walk';
        P.stride = st.phase;
        P.halfStride = 1.8 + 4.0 * walkK;
        P.swing = 0.24 * walkK;
        P.lean = clamp(st.vx / 260, -0.08, 0.08);
      } else {
        P.legs = 'stand';
        // Rubbing freezing hands nervously while waiting in the demolished street
        const rub = Math.sin(st.t * 5.2) * 1.2;
        P.hands[0] = 5; P.hands[1] = 20 + rub;
        P.hands[2] = 5; P.hands[3] = 20 - rub;
        P.bow = 0.08;
      }
    } else if (st.mode === 'archive_stand') {
      P.legs = 'stand';
      P.turn = 0.75;
      P.nod = 0.14;
      P.hands[0] = 2; P.hands[1] = 16;
    } else if (st.mode === 'shock') {
      // Frozen in horror seeing Old Zhou's corpse
      P.legs = 'stand';
      P.turn = 0.9;
      P.crouch = 2;
      P.bow = -0.08;
      P.hands[0] = 4; P.hands[1] = 27; // hand over mouth in shock
    } else if (st.mode === 'vomit') {
      // Bent double clutching doorframe, shoulders convulsing ("扶着门框剧烈地呕吐起来")
      P.legs = 'stand';
      P.turn = 0.92;
      P.crouch = 4;
      const heave = Math.max(0, Math.sin(st.t * 5.8));
      P.bow = 0.78 + heave * 0.18;
      P.nod = 0.55 + heave * 0.16;
      P.hands[0] = 11; P.hands[1] = 22; // clutching wooden doorframe
      P.hands[2] = 4; P.hands[3] = 16;  // holding stomach
    } else if (st.mode === 'stumble_out') {
      // Waved out by protagonist -> stumbles left out through the doorway!
      st.facing = -1;
      st.vx = -34;
      st.x += st.vx * dt;
      st.phase = stridePhase(st.phase, Math.abs(st.vx) * dt, 30);
      P.legs = 'walk';
      P.stride = st.phase;
      P.halfStride = 5.0;
      P.turn = -0.88;
      P.bow = 0.36;
      P.hands[0] = 5; P.hands[1] = 26; // covering mouth as he flees outside
      if (st.x < 34) {
        st.mode = 'hidden';
        st.visible = false;
      }
    } else if (st.mode === 'eat_snow') {
      // Kneeling beside snowbank stuffing snow into his mouth ("蹲在雪堆旁抓着雪往嘴里塞")
      P.legs = 'kneel';
      P.turn = 0.85;
      const raw = 0.5 + 0.5 * Math.sin(st.t * 2.4);
      const lift = raw * raw * (3 - 2 * raw);
      P.bow = 0.46 - lift * 0.20;
      P.nod = 0.34 - lift * 0.22;
      P.hands[0] = 10 - lift * 5;
      P.hands[1] = 6 + lift * 17;
    } else if (st.mode === 'shiver_far') {
      // Standing 3 meters away trembling violently ("站在三米外的雪地里发抖")
      P.legs = 'stand';
      P.turn = 0.78;
      P.crouch = 1;
      P.bow = 0.16;
      P.nod = 0.2;
      P.hands[0] = 3; P.hands[1] = 21;
      P.hands[2] = 3; P.hands[3] = 20;
    }

    rig.build();

    if (outdoors && st.visible) {
      st.breathTimer -= dt;
      if (st.breathTimer <= 0) {
        st.breathTimer = 2.1;
        st.puffs.push({ x: st.x + st.facing * 5, y: st.y - (P.legs === 'kneel' ? 21 : 29), life: 0 });
      }
    }
    for (let i = st.puffs.length - 1; i >= 0; i--) {
      st.puffs[i].life += dt;
      st.puffs[i].y -= dt * 5;
      if (st.puffs[i].life > 1.0) st.puffs.splice(i, 1);
    }
  }

  function draw(r) {
    if (!st.visible || st.mode === 'hidden') return;
    const jit = (st.mode === 'shiver_far')
      ? Math.round(Math.sin(st.t * 18) * 0.55)
      : 0;
    rig.draw(r, Math.round(st.x) + jit, Math.round(st.y), Z.ACTOR, 'rookie');
    for (const p of st.puffs) {
      r.fx.rect(Math.round(p.x), Math.round(p.y), 2, 2, TILE[5], (1 - p.life) * 0.4);
    }
  }

  return { st, rig, setMode, update, draw };
}

/**
 * Create the Archive Superior / Interrogator seated behind the steel evidence table.
 */
export function createInterrogatorActor() {
  const rig = createBiped({
    H: 40,
    head: 0.27,
    build: 1.12,
    hem: 0.38,
    folds: 2,
    skin: SKIN,
    top: COAT,
    legs: COAL,
    hair: COAL,
    brow: COAL[0],
    outline: INK,
    face: true,
    shadow: false,
    z: Z.PROP + 0.004,
    name: 'interrogator',
  });

  const st = {
    x: 272,
    y: 176,
    mode: 'read', // read | spread_photos | look_up | tap_table | stamp | toss
    t: 0,
  };

  function update(dt) {
    st.t += dt;
    const P = rig.pose;
    P.legs = 'none'; // seated behind the steel desk
    P.yaw = VIEWS.front;
    P.breath = Math.sin(st.t * 1.8) * 0.9;
    P.blink = (Math.sin(st.t * 1.5 + 2) > 0.96) ? 1 : 0;
    P.bow = 0.1;
    P.nod = 0.22; // head down reading dossier ("头也没抬")
    P.hands[0] = 6; P.hands[1] = 16;
    P.hands[2] = -5; P.hands[3] = 16;

    if (st.mode === 'read') {
      // Subtle page-turning motion
      P.hands[0] = 5 + Math.sin(st.t * 2.4) * 2;
      P.hands[1] = 16;
    } else if (st.mode === 'spread_photos') {
      P.nod = 0.16;
      P.hands[0] = 10; P.hands[1] = 15;
      P.hands[2] = 2; P.hands[3] = 15;
    } else if (st.mode === 'look_up') {
      P.nod = -0.02; // lifts eyes to look at protagonist ("他抬起眼皮看我")
    } else if (st.mode === 'tap_table') {
      P.nod = 0.02;
      const tap = Math.abs(Math.sin(st.t * 9)) * 2.5;
      P.hands[0] = 8; P.hands[1] = 15 + tap;
    } else if (st.mode === 'stamp') {
      P.bow = 0.18;
      P.hands[0] = -8; P.hands[1] = 16;
    } else if (st.mode === 'toss') {
      P.hands[2] = -14; P.hands[3] = 19;
    }

    rig.build();
  }

  function draw(r) {
    rig.draw(r, st.x, st.y, Z.PROP + 0.004, 'interrogator');
  }

  return { st, rig, update, draw };
}
