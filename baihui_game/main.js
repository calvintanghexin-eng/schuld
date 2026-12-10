// @ts-check
// 《送终 · The Last Trade》— v2 实机主控（100% 逐字同步《文案修正.txt》）
// 特性：完全无序三连铺 + 河滩后院自由探索 / 怀表 1-bit 旋转扫描线转场 / 3D 可点击亮点与无提示真结局隐藏点 /
//       多段 F 敲门 + 25s 卡关提醒 / 常驻长按 B 结束勘查（真/普通/零勘察三结局）/ 21 个实机彩蛋 /
//       默认严格黑白艺术节模式（发现尸体瞬间强制闪红）+ F9/五连点 Debug 全彩与 6 通道 MRT。

import {
  createApp, bakeScene, layerStack, Z,
  hexToLinear, makeStyle,
  createWind, createParticles, clamp,
} from './engine/pixelcore.js';
import {
  initPalette,
  SKY, STONE, TILE, WOOD, COAL, ASH, BLOOD, PAPER, LAMP, STEEL, FLUOR, SLOP,
  BARBER_RED, BARBER_BLUE, BULLDOZER, INK,
} from './palette.js';
import {
  W, H, ROOM_GROUND, SCENE_SIZES,
  makeArchiveStages, makeStreetGateStages, makeStreetShopsStages,
  makeBarberStages, makeSharpenerStages, makeCoalStages,
  makeBackyardStages, makeTrashStages,
} from './scenes_art.js';
import { CG_DEFS, getCgBaked } from './cgs_art.js';
import { createProtagonistActor, createRookieActor, createInterrogatorActor } from './actors_rig.js';
import { SCRIPT, HOTSPOTS_3D, INSPECTS, DOOR_TEXTS } from './story_data.js';
import { createSoundscape } from './audio_fx.js';
import { createTableau3DController } from './tableau3d_scenes.js';
import { createTypewriterController } from './ui_typewriter.js';
import { createStageUI, CORPSE_CGS } from './ui_layout.js';

initPalette();

const urlParams = new URLSearchParams(window.location.search);
const PREVIEW_ID = urlParams.get('preview') || '';

// ---- Layer Stacks ----
const STACK_OUT = layerStack({
  sky: true,
  planes: 5,
  near: 1,
  haze: { color: SKY[3], from: 0.08, to: 0.56 },
});
const STACK_IN = layerStack({
  sky: false,
  planes: 1,
  near: 0,
  haze: { color: INK, from: 0.04, to: 0.1 },
});

// Precomputed linear RGB light colors (zero per-frame allocations)
const LIN_FLUOR5 = hexToLinear(FLUOR[5]);
const LIN_LAMP3 = hexToLinear(LAMP[3]);
const LIN_SKY5 = hexToLinear(SKY[5]);
const LIN_BRED3 = hexToLinear(BARBER_RED[3]);
const LIN_BBLUE3 = hexToLinear(BARBER_BLUE[3]);
const LIN_SHARP_WIN = hexToLinear(0xe2eef8);
const LIN_SHARP_FILL = hexToLinear(0xd0dce8);
const LIN_SHARP_ICE = hexToLinear(0xeaf4ff);
const LIN_SPARK = hexToLinear(0xf2f6ff);

// ---- Per-Scene Deferred Light Environments ----
const ENV = {
  archive: STACK_IN.apply({
    palette: 'baihui',
    ambient: { near: [0.11, 0.13, 0.13], far: [0.12, 0.14, 0.14] },
    sun: { dir: [0.05, 0.99], color: LIN_FLUOR5, intensity: 0.58, wrap: 0.35, cast: { floor: 0.2, floorFar: 0.4 } },
    gi: { sky: [0.05, 0.07, 0.07], emissiveGain: 1.7, cadenceFrom: 1 },
    bloom: { threshold: 0.86, intensity: 1.15, radius: 8, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.76, emissiveGain: 0.5, lights: { dither: 0.02, stride: 4 },
  }),
  street_gate: STACK_OUT.apply({
    palette: 'baihui',
    ambient: { near: [0.16, 0.18, 0.23], far: [0.31, 0.35, 0.41] },
    sun: { dir: [0.55, 0.84], color: hexToLinear(0xd0deec), intensity: 1.04, wrap: 0.45, cast: { floor: 0.24, floorFar: 0.5 } },
    gi: { sky: [0.10, 0.12, 0.16], emissiveGain: 1.5, cadenceFrom: 1 },
    fog: { near: hexToLinear(SKY[3]), far: hexToLinear(SKY[4]), start: 0.56 },
    bloom: { threshold: 0.88, intensity: 1.05, radius: 7, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.76, emissiveGain: 0.45, lights: { dither: 0.02, stride: 4 },
  }),
  street_shops: STACK_OUT.apply({
    palette: 'baihui',
    ambient: { near: [0.15, 0.17, 0.22], far: [0.30, 0.34, 0.40] },
    sun: { dir: [0.55, 0.84], color: hexToLinear(0xcfdceb), intensity: 0.98, wrap: 0.45, cast: { floor: 0.24, floorFar: 0.5 } },
    gi: { sky: [0.10, 0.12, 0.15], emissiveGain: 1.55, cadenceFrom: 1 },
    fog: { near: hexToLinear(SKY[3]), far: hexToLinear(SKY[4]), start: 0.56 },
    bloom: { threshold: 0.87, intensity: 1.12, radius: 7, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.76, emissiveGain: 0.45, lights: { dither: 0.02, stride: 4 },
  }),
  barber: STACK_IN.apply({
    palette: 'baihui',
    ambient: { near: [0.075, 0.085, 0.11], far: [0.075, 0.085, 0.11] },
    sun: { dir: [0.74, 0.67], color: hexToLinear(0x9ab2ca), intensity: 0.40, wrap: 0.32, cast: { floor: 0.16, floorFar: 0.3 } },
    gi: { sky: [0.05, 0.06, 0.08], emissiveGain: 1.65, cadenceFrom: 1 },
    bloom: { threshold: 0.86, intensity: 1.2, radius: 8, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.75, emissiveGain: 0.5, lights: { dither: 0.02, stride: 4 },
  }),
  sharpenerDark: STACK_IN.apply({
    palette: 'baihui',
    ambient: { near: [0.028, 0.032, 0.042], far: [0.028, 0.032, 0.042] },
    sun: { dir: [0.62, 0.78], color: hexToLinear(0x8896a6), intensity: 0.08, wrap: 0.22, cast: { floor: 0.08, floorFar: 0.2 } },
    gi: { sky: [0.02, 0.024, 0.032], emissiveGain: 1.25, cadenceFrom: 1 },
    bloom: { threshold: 0.88, intensity: 1.0, radius: 7, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.70, emissiveGain: 0.45, lights: { dither: 0.02, stride: 4 },
  }),
  sharpenerLit: STACK_IN.apply({
    palette: 'baihui',
    ambient: { near: [0.075, 0.082, 0.098], far: [0.075, 0.082, 0.098] },
    sun: { dir: [0.68, 0.73], color: hexToLinear(0xdce8f4), intensity: 0.76, wrap: 0.35, cast: { floor: 0.18, floorFar: 0.35 } },
    gi: { sky: [0.05, 0.06, 0.08], emissiveGain: 1.5, cadenceFrom: 1 },
    bloom: { threshold: 0.86, intensity: 1.15, radius: 8, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.78, emissiveGain: 0.45, lights: { dither: 0.02, stride: 4 },
  }),
  coal: STACK_IN.apply({
    palette: 'baihui',
    ambient: { near: [0.05, 0.045, 0.05], far: [0.05, 0.045, 0.05] },
    sun: { dir: [0.5, 0.86], color: hexToLinear(0x8a92a0), intensity: 0.15, wrap: 0.25, cast: { floor: 0.1, floorFar: 0.2 } },
    gi: { sky: [0.03, 0.03, 0.04], emissiveGain: 1.8, cadenceFrom: 1 },
    bloom: { threshold: 0.85, intensity: 1.3, radius: 8, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.74, emissiveGain: 0.5, lights: { dither: 0.02, stride: 4 },
  }),
  backyard: STACK_OUT.apply({
    palette: 'baihui',
    ambient: { near: [0.18, 0.20, 0.25], far: [0.35, 0.38, 0.43] },
    sun: { dir: [0.5, 0.86], color: hexToLinear(0xdce6f0), intensity: 1.12, wrap: 0.45, cast: { floor: 0.28, floorFar: 0.52 } },
    gi: { sky: [0.12, 0.14, 0.18], emissiveGain: 1.4, cadenceFrom: 1 },
    fog: { near: hexToLinear(SKY[3]), far: hexToLinear(SKY[4]), start: 0.6 },
    bloom: { threshold: 0.9, intensity: 0.95, radius: 6, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.76, emissiveGain: 0.4, lights: { dither: 0.02, stride: 4 },
  }),
  trash: STACK_OUT.apply({
    palette: 'baihui',
    ambient: { near: [0.16, 0.18, 0.21], far: [0.33, 0.35, 0.39] },
    sun: { dir: [0.45, 0.89], color: hexToLinear(0xd8e0e8), intensity: 1.04, wrap: 0.45, cast: { floor: 0.25, floorFar: 0.5 } },
    gi: { sky: [0.10, 0.12, 0.15], emissiveGain: 1.4, cadenceFrom: 1 },
    fog: { near: hexToLinear(SKY[3]), far: hexToLinear(SKY[4]), start: 0.6 },
    bloom: { threshold: 0.9, intensity: 0.9, radius: 6, halo: 0 },
    grade: { dither: 0.02, ditherFar: 0 },
    frame: hexToLinear(INK), litClamp: 0.75, emissiveGain: 0.4, lights: { dither: 0.02, stride: 4 },
  }),
};

// ---- Lazy Scene Baker Registry ----
/** @type {Record<string, { out: boolean, seed: number, make: () => any[] }>} */
const SCENE_BUILDERS = {
  archive: { out: false, seed: 10, make: makeArchiveStages },
  street_gate: { out: true, seed: 15, make: makeStreetGateStages },
  street_shops: { out: true, seed: 20, make: makeStreetShopsStages },
  barber: { out: false, seed: 30, make: makeBarberStages },
  sharpener: { out: false, seed: 40, make: makeSharpenerStages },
  coal: { out: false, seed: 50, make: makeCoalStages },
  backyard: { out: true, seed: 60, make: makeBackyardStages },
  trash: { out: true, seed: 70, make: makeTrashStages },
};

/** @type {Record<string, any>} */
const BAKED = {};

function getSceneBaked(name) {
  if (!SCENE_BUILDERS[name]) return null;
  if (!BAKED[name]) {
    const def = SCENE_BUILDERS[name];
    const stack = def.out ? STACK_OUT : STACK_IN;
    BAKED[name] = bakeScene({
      seed: def.seed,
      view: [W, H],
      size: SCENE_SIZES[name],
      layers: stack.layers,
      stages: def.make(),
    });
  }
  return BAKED[name];
}

const PREWARM_ORDER = [
  'cg:cg_opening_fly', 'scene:archive', 'cg:cg_archive_photos',
  'scene:street_gate', 'cg:cg_wrist_watch', 'scene:street_shops', 'cg:cg_barber_pole',
  'scene:barber', 'cg:cg_barber_mirror', 'cg:cg_rookie_snow',
  'scene:sharpener', 'cg:cg_sharpener_knives',
  'scene:coal', 'cg:cg_coal_chalk',
  'scene:backyard', 'cg:cg_backyard_footprints', 'cg:cg_backyard_table',
  'cg:cg_deduction_crate', 'cg:cg_silent_trade', 'cg:cg_archive_stamp',
  'scene:trash', 'cg:cg_trash_slop',
];
let prewarmIdx = 0;
let prewarmScheduled = false;
function schedulePrewarm(isContinuation = false) {
  if (PREVIEW_ID || prewarmIdx >= PREWARM_ORDER.length) return;
  if (!isContinuation && prewarmScheduled) return;
  prewarmScheduled = true;
  const runNext = () => {
    while (prewarmIdx < PREWARM_ORDER.length) {
      const item = PREWARM_ORDER[prewarmIdx++];
      if (!item) continue;
      const [kind, id] = item.split(':');
      if (kind === 'cg' && CORPSE_CGS.has(id) && tableau3d.supported) continue;
      if (kind === 'scene') getSceneBaked(id);
      else getCgBaked(id);
      break;
    }
    schedulePrewarm(true);
  };
  const ric = /** @type {any} */ (window).requestIdleCallback;
  if (typeof ric === 'function') setTimeout(() => ric(runNext, { timeout: 1200 }), 260);
  else setTimeout(runNext, 380);
}

// ---- DOM refs ----
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const titleEl = /** @type {HTMLElement} */ (document.getElementById('title-screen'));
const openStageEl = /** @type {HTMLElement} */ (document.getElementById('opening-stage'));
const openLineEl = /** @type {HTMLElement} */ (document.getElementById('opening-line'));
const subEl = /** @type {HTMLElement} */ (document.getElementById('sub-text'));
const dotEl = /** @type {HTMLElement} */ (document.getElementById('next-dot'));
const hintEl = /** @type {HTMLElement} */ (document.getElementById('act-hint'));
const veilEl = /** @type {HTMLElement} */ (document.getElementById('scene-veil'));
const vigEl = /** @type {HTMLElement} */ (document.getElementById('fx-vignette'));
const flashEl = /** @type {HTMLElement} */ (document.getElementById('fx-flash'));
const redStrobeEl = /** @type {HTMLElement} */ (document.getElementById('fx-red-strobe'));
const endEl = /** @type {HTMLElement} */ (document.getElementById('end-curtain'));
const endStampEl = /** @type {HTMLElement | null} */ (document.getElementById('end-stamp'));
const watchCanvas = /** @type {HTMLCanvasElement | null} */ (document.getElementById('fx-watch'));
const watchCtx = watchCanvas ? watchCanvas.getContext('2d') : null;
const timeCardEl = /** @type {HTMLElement | null} */ (document.getElementById('time-card'));
const t3dPinsEl = /** @type {HTMLElement | null} */ (document.getElementById('t3d-pins'));
const t3dExitEl = /** @type {HTMLElement | null} */ (document.getElementById('t3d-exit'));
const holdBBtn = /** @type {HTMLElement | null} */ (document.getElementById('hold-b-btn'));
const holdBFill = /** @type {HTMLElement | null} */ (document.getElementById('hold-b-fill'));
const toastEl = /** @type {HTMLElement | null} */ (document.getElementById('toast-line'));
const warnScreenEl = /** @type {HTMLElement | null} */ (document.getElementById('warn-screen'));
const warnStatusEl = /** @type {HTMLElement | null} */ (document.getElementById('warn-status'));
const warnAckBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById('warn-ack'));
const nbBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById('nb-btn'));
const nbCountEl = /** @type {HTMLElement | null} */ (document.getElementById('nb-count'));
const nbOverlayEl = /** @type {HTMLElement | null} */ (document.getElementById('nb-overlay'));
const nbCloseBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById('nb-close'));
const nbTabsEl = /** @type {HTMLElement | null} */ (document.getElementById('nb-tabs'));
const nbBodyEl = /** @type {HTMLElement | null} */ (document.getElementById('nb-body'));
const nbLightboxEl = /** @type {HTMLElement | null} */ (document.getElementById('nb-lightbox'));
const nbLightboxImg = /** @type {HTMLImageElement | null} */ (document.getElementById('nb-lightbox-img'));
const nbLightboxCap = /** @type {HTMLElement | null} */ (document.getElementById('nb-lightbox-cap'));

// Skip pre-load warning gate during automated ?preview=... captures (unless explicitly previewing warn_screen)
let warnOpen = !PREVIEW_ID || PREVIEW_ID === 'warn_screen';
if (!warnOpen && warnScreenEl) warnScreenEl.classList.add('gone');

function dismissWarningScreen() {
  if (!warnOpen || PREVIEW_ID === 'warn_screen') return;
  warnOpen = false;
  sound.unlock();
  if (warnScreenEl) {
    warnScreenEl.classList.add('hide');
    setTimeout(() => { warnScreenEl.classList.add('gone'); }, 480);
  }
  schedulePrewarm();
}
warnAckBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  dismissWarningScreen();
});
warnScreenEl?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
});

// ---- Evidence Notebook (ONLY discovered clues shown — ZERO placeholders / question marks!) ----
const NOTEBOOK_GROUPS = [
  { id: 'street', label: '百汇巷 · 外景' },
  { id: 'barber', label: '老周理发铺' },
  { id: 'sharpener', label: '老李磨刀铺' },
  { id: 'coal', label: '老陈煤球店' },
  { id: 'backyard', label: '后院 · 河滩' },
];

/** @type {Record<string, { group: string, title: string, is3d?: boolean }>} */
const NOTEBOOK_META = {
  gate_pipe: { group: 'street', title: '干瘪的水管' },
  gate_wire: { group: 'street', title: '耷拉的电线' },
  shops_pole: { group: 'street', title: '红蓝转灯' },
  rookie_snow: { group: 'street', title: '雪堆旁的协勤' },
  barber_sink: { group: 'barber', title: '洗手池' },
  barber_rack: { group: 'barber', title: '镜台刀架' },
  barber_drawer: { group: 'barber', title: '镜台抽屉' },
  z3_forehead: { group: 'barber', title: '老周 · 额头', is3d: true },
  z3_stone: { group: 'barber', title: '老周 · 磨刀石', is3d: true },
  z3_towel: { group: 'barber', title: '老周 · 灰毛巾', is3d: true },
  z3_chair: { group: 'barber', title: '老周 · 理发椅', is3d: true },
  sharp_window: { group: 'sharpener', title: '糊窗的旧报纸' },
  sharp_basin: { group: 'sharpener', title: '木水盆' },
  sharp_bench: { group: 'sharpener', title: '磨刀长凳' },
  sharp_knives: { group: 'sharpener', title: '后墙菜刀' },
  sharp_slot_hidden: { group: 'sharpener', title: '长凳上的凹槽' },
  l3_chest: { group: 'sharpener', title: '老李 · 胸口', is3d: true },
  l3_stove: { group: 'sharpener', title: '老李 · 煤炉', is3d: true },
  l3_chin: { group: 'sharpener', title: '老李 · 下巴', is3d: true },
  coal_chalk: { group: 'coal', title: '红砖墙上的粉笔字' },
  coal_bulb: { group: 'coal', title: '头顶的灯泡' },
  coal_snow_blood: { group: 'coal', title: '柜台根下的残雪' },
  c3_neck: { group: 'coal', title: '老陈 · 颈部', is3d: true },
  c3_chin: { group: 'coal', title: '老陈 · 下巴', is3d: true },
  c3_scale: { group: 'coal', title: '老陈 · 铁秤盘', is3d: true },
  c3_pants: { group: 'coal', title: '老陈 · 裤腿', is3d: true },
  by_prints: { group: 'backyard', title: '雪地上的脚印' },
  by_table: { group: 'backyard', title: '石桌桌面' },
};

/** @type {Array<{ id: string, group: string, title: string, texts: string[], img: string, imgPrio: number, is3d: boolean }>} */
const notebookEntries = [];
let notebookOpen = false;
let notebookFilter = 'all';
/** @type {Array<{ id: string, cg: string|null, wx: number|null, wy: number|null, wait: number, prio: number }>} */
const pendingSnaps2d = [];
/** @type {HTMLCanvasElement | null} */
let _snap2dCvs = null;
/** @type {CanvasRenderingContext2D | null} */
let _snap2dCtx = null;
let _nbPulseTimer = 0;

function syncNotebookButton() {
  if (!nbBtn) return;
  const allowShow = (
    !warnOpen &&
    G.phase === 'play' &&
    (!PREVIEW_ID || urlParams.get('hud') === '1' || PREVIEW_ID === 'notebook_demo')
  );
  nbBtn.classList.toggle('show', allowShow);
  if (nbCountEl) nbCountEl.textContent = notebookEntries.length > 0 ? String(notebookEntries.length) : '';
}

function pulseNotebookButton() {
  if (!nbBtn) return;
  nbBtn.classList.remove('pulse');
  void nbBtn.offsetWidth;
  nbBtn.classList.add('pulse');
  clearTimeout(_nbPulseTimer);
  _nbPulseTimer = window.setTimeout(() => nbBtn.classList.remove('pulse'), 1550);
}

/** Resolve exact rendered 16:9 stage rectangle inside WebGL2 backing store (zero letterbox bars on portrait phones!). */
function getStageBackingRect() {
  const cw = canvas.width;
  const ch = canvas.height;
  const L = appRef?.renderer?.layout;
  if (L && L.w > 0 && L.h > 0 && L.canvasW > 0 && L.canvasH > 0) {
    const rx = cw / L.canvasW;
    const ry = ch / L.canvasH;
    return { x: L.x * rx, y: L.y * ry, w: L.w * rx, h: L.h * ry };
  }
  const fit = Math.min(cw / W, ch / H);
  const w = W * fit;
  const h = H * fit;
  const x = (cw - w) * 0.5;
  const y = ch > cw * 1.15 ? (ch - h) * 0.36 : (ch - h) * 0.5;
  return { x, y, w, h };
}

/** Capture cropped crisp true-color 16:9 2D thumbnail right after renderer.end() in the same rAF turn. */
function flushPending2dSnapshots() {
  if (!pendingSnaps2d.length || !canvas || canvas.width < 4 || canvas.height < 4) return;
  const stage = getStageBackingRect();
  if (stage.w < 4 || stage.h < 4) return;

  for (let i = pendingSnaps2d.length - 1; i >= 0; i--) {
    const job = pendingSnaps2d[i];
    if (job.cg && G.activeCg !== job.cg) {
      if (--job.wait < -18) pendingSnaps2d.splice(i, 1);
      continue;
    }
    if (job.wait > 0) { job.wait--; continue; }
    pendingSnaps2d.splice(i, 1);
    const entry = notebookEntries.find((e) => e.id === job.id);
    if (!entry || (entry.img && entry.imgPrio > job.prio)) continue;
    try {
      if (!_snap2dCvs) {
        _snap2dCvs = document.createElement('canvas');
        _snap2dCtx = _snap2dCvs.getContext('2d');
      }
      const outW = 320;
      const outH = 180;
      _snap2dCvs.width = outW;
      _snap2dCvs.height = outH;
      if (!_snap2dCtx) continue;
      _snap2dCtx.imageSmoothingEnabled = false;
      if (job.cg || job.wx == null || job.wy == null) {
        _snap2dCtx.drawImage(canvas, stage.x, stage.y, stage.w, stage.h, 0, 0, outW, outH);
      } else {
        const vx = job.wx - G.camX;
        const vy = job.wy;
        // Exact 16:9 crop (240x135 virtual px out of 480x270) clamped inside rendered stage
        const cropVW = 240;
        const cropVH = 135;
        const cx0 = clamp(vx - cropVW * 0.5, 0, W - cropVW);
        const cy0 = clamp(vy - cropVH * 0.5, 0, H - cropVH);
        const sx = stage.x + (cx0 / W) * stage.w;
        const sy = stage.y + (cy0 / H) * stage.h;
        const sw = (cropVW / W) * stage.w;
        const sh = (cropVH / H) * stage.h;
        _snap2dCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, outW, outH);
      }
      entry.img = _snap2dCvs.toDataURL('image/png');
      entry.imgPrio = job.prio;
      if (notebookOpen) renderNotebook();
    } catch {}
  }
}

/**
 * Objectively record an inspected observation into the detective's loose-leaf notebook.
 * Uninspected entries are never created or shown with placeholders.
 */
function recordNotebookEntry(id, text, opts = {}) {
  const meta = NOTEBOOK_META[id];
  if (!meta) return;
  const cleanText = String(text || '').trim();
  let entry = notebookEntries.find((e) => e.id === id);
  let changed = false;
  if (!entry) {
    entry = {
      id,
      group: meta.group,
      title: meta.title,
      texts: [],
      img: '',
      imgPrio: 0,
      is3d: Boolean(meta.is3d || opts.is3d),
    };
    notebookEntries.push(entry);
    changed = true;
  }
  if (cleanText) {
    const repIdx = opts.replaceText ? entry.texts.indexOf(opts.replaceText) : -1;
    if (repIdx >= 0 && !entry.texts.includes(cleanText)) {
      entry.texts[repIdx] = cleanText;
      changed = true;
    } else if (!entry.texts.includes(cleanText)) {
      entry.texts.push(cleanText);
      changed = true;
    }
  }
  if (entry.is3d) {
    if (!entry.img || opts.forceSnap) {
      const snap = tableau3d.captureSnapshot(opts.u ?? 50, opts.v ?? 50, 320, 180);
      if (snap) { entry.img = snap; entry.imgPrio = 3; }
    }
  } else {
    const cg = opts.cg || null;
    const prio = cg ? 2 : 1;
    if (!entry.img || prio > entry.imgPrio) {
      pendingSnaps2d.push({
        id,
        cg,
        wx: opts.wx ?? null,
        wy: opts.wy ?? null,
        wait: cg ? 2 : 0,
        prio,
      });
    }
  }
  syncNotebookButton();
  if (changed) pulseNotebookButton();
  if (notebookOpen) renderNotebook();
}

function openNotebookLightbox(src, title, isPx) {
  if (!nbLightboxEl || !nbLightboxImg || !src) return;
  nbLightboxImg.src = src;
  nbLightboxImg.classList.toggle('px', Boolean(isPx));
  if (nbLightboxCap) nbLightboxCap.textContent = `${title} · 点击任意处关闭`;
  nbLightboxEl.classList.add('open');
  nbLightboxEl.setAttribute('aria-hidden', 'false');
}

function closeNotebookLightbox() {
  if (!nbLightboxEl) return;
  nbLightboxEl.classList.remove('open');
  nbLightboxEl.setAttribute('aria-hidden', 'true');
}

function renderNotebook() {
  if (!nbBodyEl || !nbTabsEl) return;
  const sub = document.getElementById('nb-sub');
  if (sub) {
    sub.textContent = notebookEntries.length > 0
      ? `199X年 11月27日 · 已记录 ${notebookEntries.length} 条`
      : '199X年 11月27日 · 随身记录';
  }
  // Present ONLY groups that already have >= 1 recorded entry (zero empty tabs / zero placeholders!)
  const activeGroups = NOTEBOOK_GROUPS.filter((g) => notebookEntries.some((e) => e.group === g.id));
  if (notebookFilter !== 'all' && !activeGroups.some((g) => g.id === notebookFilter)) {
    notebookFilter = 'all';
  }

  nbTabsEl.innerHTML = '';
  if (activeGroups.length >= 2) {
    const makeTab = (id, label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `nb-tab${notebookFilter === id ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', notebookFilter === id ? 'true' : 'false');
      btn.textContent = label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        notebookFilter = id;
        renderNotebook();
      });
      nbTabsEl.appendChild(btn);
    };
    makeTab('all', `全部 (${notebookEntries.length})`);
    for (const g of activeGroups) {
      const cnt = notebookEntries.filter((e) => e.group === g.id).length;
      makeTab(g.id, `${g.label} (${cnt})`);
    }
  }

  nbBodyEl.innerHTML = '';
  if (notebookEntries.length === 0) {
    const p = document.createElement('div');
    p.id = 'nb-empty';
    p.textContent = '空白页。前往现场勘查后，已查看的画面与文字记录会自动收在这里。';
    nbBodyEl.appendChild(p);
    return;
  }

  const visibleGroups = notebookFilter === 'all'
    ? activeGroups
    : activeGroups.filter((g) => g.id === notebookFilter);

  for (const g of visibleGroups) {
    const items = notebookEntries.filter((e) => e.group === g.id);
    if (!items.length) continue;
    const sec = document.createElement('section');
    sec.className = 'nb-group';
    const h = document.createElement('h3');
    h.className = 'nb-group-h';
    h.innerHTML = `<span>${g.label}</span><span>${items.length} 条</span>`;
    sec.appendChild(h);

    const grid = document.createElement('div');
    grid.className = 'nb-grid';
    for (const item of items) {
      const card = document.createElement('article');
      card.className = 'nb-card';
      if (item.img) {
        const pw = document.createElement('div');
        pw.className = 'nb-photo-wrap';
        const img = document.createElement('img');
        img.className = `nb-photo${item.is3d ? '' : ' px'}`;
        img.src = item.img;
        img.alt = item.title;
        pw.appendChild(img);
        pw.addEventListener('click', (e) => {
          e.stopPropagation();
          openNotebookLightbox(item.img, item.title, !item.is3d);
        });
        card.appendChild(pw);
      }
      const hd = document.createElement('div');
      hd.className = 'nb-card-hd';
      const ttl = document.createElement('span');
      ttl.className = 'nb-card-title';
      ttl.textContent = item.title;
      hd.appendChild(ttl);
      card.appendChild(hd);

      const qBox = document.createElement('div');
      qBox.className = 'nb-quotes';
      for (const qt of item.texts) {
        const qp = document.createElement('p');
        qp.textContent = qt;
        qBox.appendChild(qp);
      }
      card.appendChild(qBox);
      grid.appendChild(card);
    }
    sec.appendChild(grid);
    nbBodyEl.appendChild(sec);
  }
}

function setNotebookOpen(nextOpen) {
  const want = Boolean(nextOpen) && !warnOpen && G.phase === 'play';
  if (want === notebookOpen) return;
  notebookOpen = want;
  if (!want) closeNotebookLightbox();
  if (nbOverlayEl) nbOverlayEl.classList.toggle('open', want);
  if (want) {
    keys.left = false;
    keys.right = false;
    pointerHoldDir = 0;
    G.holdBKey = false;
    G.holdBPtr = false;
    G.holdBTime = 0;
    if (holdBFill) holdBFill.style.width = '0%';
    holdBBtn?.classList.remove('holding');
    renderNotebook();
    sound.play('paper_pick');
  }
}

nbBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
nbBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  setNotebookOpen(!notebookOpen);
});
nbCloseBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  setNotebookOpen(false);
});
nbOverlayEl?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (e.target === nbOverlayEl) setNotebookOpen(false);
});
nbLightboxEl?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  closeNotebookLightbox();
});

const sound = createSoundscape();
/** @type {any} */
let appRef = null;
/** @type {any} */
let ctrlRef = null;
function syncCameraForView() {
  if (!ctrlRef) return;
  ctrlRef.camera.x = (G.activeCg && CG_DEFS[G.activeCg]) ? 0 : Math.round(G.camX);
  ctrlRef.camera.y = 0;
}
const typewriter = createTypewriterController(sound);
const stageUI = createStageUI({
  canvas,
  redStrobeEl,
  width: W,
  height: H,
  getLayout: () => appRef?.renderer?.layout,
  onShake: (dur, amp) => {
    G.shakeTimer = Math.max(G.shakeTimer, dur);
    G.shakeAmp = Math.max(G.shakeAmp, amp);
  },
});

const view3dCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view3d'));
const t3dHudEl = document.getElementById('t3d-hud');
const t3dReticleEl = document.getElementById('t3d-reticle');
const t3dHintEl = document.getElementById('t3d-hint');
const t3dLeftBtn = document.getElementById('t3d-left');
const t3dRightBtn = document.getElementById('t3d-right');

// ---- Brief non-blocking edge toast ----
let toastTimer = 0;
function showToast(text, dur = 2.6) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.add('show');
  toastTimer = dur;
}

// ---- Obra Dinn 1-bit Pocket-Watch Radial Scanline Transition ----
const watchFx = {
  active: false,
  elapsed: 0,
  dur: 0.92,
  dir: -1, // -1 rewind (counterclockwise), +1 forward (clockwise)
  swapped: false,
  onMid: /** @type {(() => void) | null} */ (null),
  onDone: /** @type {(() => void) | null} */ (null),
};

function drawPocketWatchFrame(u, dir) {
  if (!watchCtx || !watchCanvas) return;
  const cw = watchCanvas.width;
  const ch = watchCanvas.height;
  const cx = cw * 0.5;
  const cy = ch * 0.5;
  const maxR = Math.hypot(cx, cy) + 8;
  watchCtx.clearRect(0, 0, cw, ch);

  // Rotating 1-bit radial sweep closing to solid #0e0e0e at u=0.5, opening back out after u=0.5
  const sweepFrac = u < 0.5 ? Math.min(1, u / 0.46) : Math.max(0, 1 - (u - 0.54) / 0.46);
  const baseAng = -Math.PI * 0.5 + dir * u * Math.PI * 2.4;

  if (sweepFrac >= 0.995) {
    watchCtx.fillStyle = '#0e0e0e';
    watchCtx.fillRect(0, 0, cw, ch);
  } else if (sweepFrac > 0.005) {
    watchCtx.fillStyle = '#0e0e0e';
    watchCtx.beginPath();
    watchCtx.moveTo(cx, cy);
    const a0 = u < 0.5 ? baseAng : baseAng + dir * (1 - sweepFrac) * Math.PI * 2;
    const a1 = a0 + dir * sweepFrac * Math.PI * 2;
    watchCtx.arc(cx, cy, maxR, a0, a1, dir < 0);
    watchCtx.closePath();
    watchCtx.fill();

    // Crisp 1-bit white engraving scanline leading beam + stippled trailing rays
    watchCtx.strokeStyle = '#e6e6e6';
    watchCtx.lineWidth = 2;
    for (const ang of [a0, a1]) {
      watchCtx.beginPath();
      watchCtx.moveTo(cx, cy);
      watchCtx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
      watchCtx.stroke();
    }
    watchCtx.fillStyle = '#e6e6e6';
    for (let k = 0; k < 28; k++) {
      const ra = a1 - dir * (k * 0.022);
      const rr = 52 + ((k * 37) % Math.floor(maxR - 58));
      watchCtx.fillRect(Math.round(cx + Math.cos(ra) * rr), Math.round(cy + Math.sin(ra) * rr), 2, 2);
    }
  }

  // Concentric pixel pocket-watch dial visible across center peak
  const dialVis = u < 0.14 ? u / 0.14 : (u > 0.86 ? (1 - u) / 0.14 : 1);
  if (dialVis > 0.05) {
    const r = Math.round(44 * (0.84 + 0.16 * dialVis));
    // Crown loop at top
    watchCtx.strokeStyle = '#e6e6e6';
    watchCtx.lineWidth = 2;
    watchCtx.beginPath();
    watchCtx.arc(cx, cy - r - 9, 6, 0, Math.PI * 2);
    watchCtx.stroke();
    watchCtx.fillStyle = '#e6e6e6';
    watchCtx.fillRect(Math.round(cx - 4), Math.round(cy - r - 4), 8, 5);
    // Double-ring ink/paper bezel
    watchCtx.fillStyle = '#0e0e0e';
    watchCtx.beginPath();
    watchCtx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    watchCtx.fill();
    watchCtx.strokeStyle = '#e6e6e6';
    watchCtx.lineWidth = 2;
    watchCtx.beginPath();
    watchCtx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    watchCtx.stroke();
    watchCtx.lineWidth = 1;
    watchCtx.beginPath();
    watchCtx.arc(cx, cy, r - 3, 0, Math.PI * 2);
    watchCtx.stroke();
    // 12 crisp radial ticks (heavier at 12/3/6/9)
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
      const major = h % 3 === 0;
      const r0 = r - (major ? 12 : 8);
      const r1 = r - 4;
      watchCtx.lineWidth = major ? 2 : 1;
      watchCtx.beginPath();
      watchCtx.moveTo(Math.round(cx + Math.cos(a) * r0), Math.round(cy + Math.sin(a) * r0));
      watchCtx.lineTo(Math.round(cx + Math.cos(a) * r1), Math.round(cy + Math.sin(a) * r1));
      watchCtx.stroke();
    }
    // Wildly spinning minute & hour hands
    const minAng = -Math.PI * 0.5 + dir * (u * u * 16 + u * 6) * Math.PI;
    const hrAng = -Math.PI * 0.5 + dir * (u * 3.8) * Math.PI + 3.4;
    watchCtx.lineWidth = 2.5;
    watchCtx.beginPath();
    watchCtx.moveTo(cx, cy);
    watchCtx.lineTo(Math.round(cx + Math.cos(hrAng) * (r * 0.48)), Math.round(cy + Math.sin(hrAng) * (r * 0.48)));
    watchCtx.stroke();
    watchCtx.lineWidth = 1.5;
    watchCtx.beginPath();
    watchCtx.moveTo(cx, cy);
    watchCtx.lineTo(Math.round(cx + Math.cos(minAng) * (r * 0.72)), Math.round(cy + Math.sin(minAng) * (r * 0.72)));
    watchCtx.stroke();
    watchCtx.fillStyle = '#e6e6e6';
    watchCtx.fillRect(cx - 2, cy - 2, 4, 4);
  }
}

function playWatchTransition(direction, onMid, onDone = null, dur = 0.96) {
  if (!watchCanvas || !watchCtx || PREVIEW_ID) {
    onMid?.();
    onDone?.();
    return;
  }
  G.transitioning = true;
  watchFx.active = true;
  watchFx.elapsed = 0;
  watchFx.dur = dur;
  watchFx.dir = direction === 'forward' ? 1 : -1;
  watchFx.swapped = false;
  watchFx.onMid = onMid;
  watchFx.onDone = onDone;
  watchCanvas.classList.add('active');
  sound.play(direction === 'forward' ? 'watch_forward' : 'watch_rewind');
  drawPocketWatchFrame(0, watchFx.dir);
}

// ---- 3D Projected Hotspot Pin Overlay ----
/** @type {Array<{ def: any, btn: HTMLButtonElement }>} */
let active3dPins = [];
let built3dPinScene = '';

function clear3dPins() {
  if (t3dPinsEl) t3dPinsEl.innerHTML = '';
  active3dPins = [];
  built3dPinScene = '';
  t3dExitEl?.classList.remove('show');
}

function countRevealedCorpses() {
  return (
    (G.corpseRevealed.barber ? 1 : 0) +
    (G.corpseRevealed.sharpener ? 1 : 0) +
    (G.corpseRevealed.coal ? 1 : 0)
  );
}

function knowsZhouMissingRazor() {
  return Boolean((G.clicks.barber_rack || 0) >= 2 || G.drawerOpen);
}

function trigger3dHotspot(def) {
  if (G.inDialogue || G.transitioning) return;
  const count = G.clicks[def.id] || 0;
  let idx = Math.min(count, def.clicks.length - 1);
  let lineText = def.clicks[idx];
  let replaceText = null;
  let bonusIdentify = false;
  if (def.id === 'c3_scale' && def.clicksBeforeBarber) {
    const knows = knowsZhouMissingRazor();
    if (count === 0) {
      if (knows) {
        G.scaleIdentified = true;
      } else {
        lineText = def.clicksBeforeBarber;
      }
    } else if (knows && !G.scaleIdentified) {
      idx = 0;
      lineText = def.clicks[0];
      replaceText = def.clicksBeforeBarber;
      G.scaleIdentified = true;
      bonusIdentify = true;
    }
  }
  if (!bonusIdentify) G.clicks[def.id] = count + 1;
  G.seen3d.add(def.id);
  if (def.secretKey) {
    G.secrets.add(def.secretKey);
    sound.play('clue_lock');
  } else {
    sound.play('clue_focus');
  }
  sync3dPinClasses();
  const proj = def.world ? tableau3d.projectWorldPoint(def.world[0], def.world[1], def.world[2]) : null;
  recordNotebookEntry(def.id, lineText, {
    is3d: true,
    u: proj ? proj.u : 50,
    v: proj ? proj.v : 50,
    replaceText,
  });
  const isDrip = def.id === 'c3_neck' && idx === 1;
  playDialogue([{ text: lineText, sfx: isDrip ? 'blood_drip' : undefined, tense: def.secretKey ? 1 : 0 }], () => {
    // Stay inside 3D scene so player can keep inspecting other points!
    checkAllInvestigated();
  });
}

function sync3dPinClasses() {
  for (const item of active3dPins) {
    if (item.def.hidden) continue;
    const cnt = G.clicks[item.def.id] || 0;
    const needsIdentify = item.def.id === 'c3_scale' && knowsZhouMissingRazor() && !G.scaleIdentified;
    item.btn.classList.toggle('seen', cnt >= item.def.clicks.length && !needsIdentify);
  }
}

function ensure3dPins(sceneId) {
  if (!t3dPinsEl) return;
  // Hide pins & exit button on static visual QA captures unless ?hud=1
  if (PREVIEW_ID && urlParams.get('hud') !== '1') {
    clear3dPins();
    return;
  }
  if (built3dPinScene === sceneId) {
    sync3dPinClasses();
    t3dExitEl?.classList.add('show');
    return;
  }
  clear3dPins();
  const list = HOTSPOTS_3D[sceneId] || [];
  built3dPinScene = sceneId;
  for (const def of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = def.hidden ? 't3d-pin secret' : 't3d-pin';
    btn.dataset.id = def.id;
    btn.style.width = `${def.rPx * 2}px`;
    btn.style.height = `${def.rPx * 2}px`;
    btn.setAttribute('aria-label', def.hidden ? '检视' : def.label);
    if (!def.hidden) {
      btn.innerHTML = `<span class="t3d-pin-lbl">${def.label}</span><span class="t3d-pin-dia"></span>`;
    }
    btn.addEventListener('pointerdown', (e) => {
      // Let drags rotate? Stop propagation only on click so users can still inspect cleanly
      e.stopPropagation();
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.unlock();
      trigger3dHotspot(def);
    });
    t3dPinsEl.appendChild(btn);
    active3dPins.push({ def, btn });
  }
  sync3dPinClasses();
  t3dExitEl?.classList.add('show');
}

function update3dPinPositions(sceneId) {
  if (!sceneId || !tableau3d.isReady()) return;
  if (PREVIEW_ID && urlParams.get('hud') !== '1') return;
  if (built3dPinScene !== sceneId) ensure3dPins(sceneId);
  for (const { def, btn } of active3dPins) {
    const p = tableau3d.projectWorldPoint(def.world[0], def.world[1], def.world[2]);
    if (!p || p.u < 2 || p.u > 98 || p.v < 4 || p.v > 94) {
      btn.style.display = 'none';
    } else {
      btn.style.display = 'flex';
      btn.style.left = `${p.u.toFixed(2)}%`;
      btn.style.top = `${p.v.toFixed(2)}%`;
    }
  }
}

function exit3dTableau() {
  if (!G.in3dMode || G.inDialogue || G.transitioning) return;
  G.in3dMode = false;
  G.interactiveCg = null;
  clear3dPins();
  setCgSmooth(null);
  checkAllInvestigated();
}

t3dExitEl?.addEventListener('pointerdown', (e) => e.stopPropagation());
t3dExitEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  exit3dTableau();
});

const tableau3d = createTableau3DController({
  canvas: view3dCanvas,
  preserveDrawingBuffer: Boolean(PREVIEW_ID || urlParams.get('qa') === '1'),
  hudEl: t3dHudEl,
  reticleEl: t3dReticleEl,
  hintEl: t3dHintEl,
  btnLeft: t3dLeftBtn,
  btnRight: t3dRightBtn,
  onTapCanvas: () => {
    sound.unlock();
    if (G.inDialogue) {
      advanceDialogue();
    }
  },
  onTriggerClue: () => {},
  onViewUpdate: (sceneId) => {
    if (G.in3dMode && sceneId) update3dPinPositions(sceneId);
  },
  onReady: (sceneId) => {
    /** @type {any} */ (window).__tableau3dReady = sceneId;
    if (G.in3dMode) {
      ensure3dPins(sceneId);
      update3dPinPositions(sceneId);
    }
    if (PREVIEW_ID && urlParams.get('hud') === '1') {
      t3dHudEl?.classList.add('show');
    }
  },
});
/** @type {any} */ (window).__tableau3d = tableau3d;

// ---- Exhibition Monochrome Default & Debug Full-Color / MRT Pipeline Controller ----
const debugBarEl = document.getElementById('debug-bar');
const DEBUG_PASS_MAP = /** @type {Record<string, number>} */ ({
  color: 0, mono: 0, lit: 1, ssao: 2, normals: 3, depth: 4, edges: 5, accent: 6,
});
const DEBUG_KEY_MODES = ['color', 'mono', 'lit', 'ssao', 'normals', 'depth', 'edges', 'accent'];
const debugState = { open: false, color: false, pass: 0 };

function applyDebugMode(open, opts = {}) {
  const nextOpen = Boolean(open);
  debugState.open = nextOpen;
  if (nextOpen) {
    if (opts.pass !== undefined) {
      debugState.pass = typeof opts.pass === 'string'
        ? (DEBUG_PASS_MAP[opts.pass] ?? 0)
        : clamp(Number(opts.pass) || 0, 0, 6);
    }
    if (opts.color !== undefined) debugState.color = Boolean(opts.color);
    else if (opts.pass === 'mono') debugState.color = false;
    else debugState.color = true;
  } else {
    debugState.color = opts.keepColor ? Boolean(opts.color ?? debugState.color) : false;
    debugState.pass = 0;
  }

  document.body.classList.toggle('debug-open', debugState.open);
  document.body.classList.toggle('debug-color', debugState.color);
  tableau3d.setMonochrome(!debugState.color);
  tableau3d.setDebugPass(debugState.pass);
  // 2D scenes and CGs remain full true-color; only 3D corpse scenes use monochrome 1-bit rendering!
  appRef?.renderer?.setMonochrome?.(false);

  if (debugBarEl) {
    const activeKey = debugState.pass === 0
      ? (debugState.color ? 'color' : 'mono')
      : (DEBUG_KEY_MODES[debugState.pass + 1] || 'color');
    debugBarEl.querySelectorAll('button[data-dbg]').forEach((btn) => {
      btn.classList.toggle('on', btn.getAttribute('data-dbg') === activeKey);
    });
  }
  if (PREVIEW_ID && tableau3d.isReady()) {
    tableau3d.step(0, 0, true);
  }
}

function selectDebugAction(mode) {
  if (mode === 'close') applyDebugMode(false);
  else if (mode === 'color') applyDebugMode(true, { color: true, pass: 0 });
  else if (mode === 'mono') applyDebugMode(true, { color: false, pass: 0 });
  else if (mode in DEBUG_PASS_MAP) applyDebugMode(true, { color: true, pass: DEBUG_PASS_MAP[mode] });
}

if (debugBarEl) {
  debugBarEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  debugBarEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = /** @type {HTMLElement | null} */ (e.target)?.closest?.('button[data-dbg]');
    const mode = btn?.getAttribute('data-dbg');
    if (mode) selectDebugAction(mode);
  });
}

{
  const rawPass = (urlParams.get('pass') || '').toLowerCase();
  if (urlParams.get('debug') === '1') {
    applyDebugMode(true, {
      color: rawPass !== 'mono',
      pass: rawPass in DEBUG_PASS_MAP ? DEBUG_PASS_MAP[rawPass] : 0,
    });
  } else if (urlParams.get('color') === '1') {
    applyDebugMode(false, { keepColor: true, color: true });
  } else {
    applyDebugMode(false);
  }
}
/** @type {any} */ (window).__setDebugMode = applyDebugMode;
/** @type {any} */ (window).__getDebugMode = () => ({ ...debugState });

function getPreview3DOpts() {
  if (!PREVIEW_ID) return {};
  const num = (k) => (urlParams.has(k) ? Number(urlParams.get(k)) : undefined);
  const tx = num('tx'), ty = num('ty'), tz = num('tz');
  const out = {
    preview: true,
    resetCamera: true,
    yaw: num('yaw'),
    pitch: num('pitch'),
    dist: num('dist'),
    time: num('t') ?? 0.65,
    twistMode: urlParams.get('twist') === '1',
    resetTwist: true,
  };
  if (tx != null && ty != null && tz != null && Number.isFinite(tx + ty + tz)) {
    out.target = { x: tx, y: ty, z: tz };
  }
  return out;
}

// ---- Global Game State ----
const TOTAL_EASTER_EGGS = 21; // exact count of unique egg keys in INSPECTS for discreet Cast archival seal
const G = {
  phase: 'title', // title | opening | play | ending_walk | ended
  scene: 'archive',
  activeCg: /** @type {string | null} */ ('cg_title'),
  interactiveCg: /** @type {string | null} */ (null),
  in3dMode: false,
  openingIdx: 0,
  openingElapsed: 0,

  // Story progression
  archivePhase: 0, // 0: intro talk, 1: free-walk archive before watch, 2: ending interrogation
  inPast: false,   // true while investigating street/rooms/backyard (shows persistent Hold B!)
  gateArriveDone: false,
  gateMidDone: false,
  photosShown: false,
  stamped: false,

  // Dynamic room entry order (ONLY records rooms actually pushed open & entered!)
  visitedOrder: /** @type {string[]} */ ([]),
  rookieVomited: false,
  vomitRoom: /** @type {string | null} */ (null),

  // Multi-step F door states & 25-second stuck reminder
  doorStage: { barber: 0, sharpener: 0, coal: 0, coal_back: 0 },
  doorOpened: { barber: false, sharpener: false, coal: false, coal_back: false },
  lastKnockedDoor: /** @type {'barber'|'sharpener'|'coal'|null} */ (null),
  lastKnockedX: 0,
  doorLeaveNoted: new Set(),
  doorWaitTimer: 0,
  doorWaitHintShown: false,

  // Per-room corpse & puzzle state
  corpseRevealed: { barber: false, sharpener: false, coal: false },
  drawerOpen: false,
  scaleIdentified: false,
  windowStage: 0, // 0: untouched, 1: inspected, 2: torn open
  windowTorn: false,
  basinStage: 0,  // 0: untouched, 1: inspected, 2: pushed into light
  icePushed: false,
  backyardEntered: false,
  allDoneNotified: false,

  // True ending 3 unmarked secrets: 'chair' (3D Zhou), 'slot' (2D Sharpener), 'pants' (3D Chen)
  secrets: new Set(),
  seen3d: new Set(),
  seenCore: new Set(),
  eggsFound: new Set(),
  /** @type {Record<string, number>} */
  clicks: {},
  rookieSnowClicks: 0,

  // Ending & Trash
  endingType: /** @type {'true'|'normal'|'zero'} */ ('normal'),
  crateClicked: new Set(),
  trashLidOpen: false,
  slopDumped: false,

  // Persistent Hold-B close investigation progress (0..0.85s)
  holdBKey: false,
  holdBPtr: false,
  holdBTime: 0,

  // Interactive visual FX state
  bulbBoost: 0,
  crowState: 'perched', // perched | flying | gone
  crowX: 564,
  crowY: 132,
  crowCubeDropped: false,
  /** @type {Array<{ x: number, age: number, scene: string }>} */
  footprints: [],
  lastPrintX: -999,
  sparkTimer: 0,
  nauseaTimer: 0,
  shakeTimer: 0,
  shakeAmp: 0,
  endingWalkTimer: 0,

  // Dialogue
  queue: /** @type {Array<any>} */ ([]),
  queueIdx: 0,
  onQueueDone: /** @type {(() => void) | null} */ (null),
  inDialogue: false,
  transitioning: false,

  // Navigation
  minX: 52,
  maxX: 508,
  camX: 0,
  walkTarget: /** @type {any} */ (null),
  walkDestX: /** @type {number | null} */ (null),
  hoverId: /** @type {string | null} */ (null),
  mouseWorldX: -999,
  mouseWorldY: -999,
  mouseViewX: -999,
  mouseViewY: -999,
  stepTimer: 0,
  poleTimer: 2.2,
  dozerX: 196,
};

const protagonist = createProtagonistActor();
const rookie = createRookieActor();
const interrogator = createInterrogatorActor();

function recordRoomVisit(roomId) {
  if (!G.visitedOrder.includes(roomId)) {
    G.visitedOrder.push(roomId);
  }
}

function isAllInvestigated() {
  return (
    G.corpseRevealed.barber &&
    G.corpseRevealed.sharpener &&
    G.corpseRevealed.coal &&
    G.backyardEntered &&
    G.seenCore.has('by_prints') &&
    G.seenCore.has('by_table')
  );
}

function syncHoldBVisibility() {
  if (!holdBBtn) return;
  const show = G.phase === 'play' && G.inPast && !PREVIEW_ID;
  holdBBtn.classList.toggle('show', show);
  holdBBtn.classList.toggle('ready', isAllInvestigated());
}

function checkAllInvestigated() {
  syncHoldBVisibility();
  if (!G.allDoneNotified && isAllInvestigated() && !G.inDialogue && !G.in3dMode && !G.activeCg) {
    G.allDoneNotified = true;
    playDialogue(SCRIPT.rookieAllDone);
  }
}

function applyVisualTarget(cgId) {
  syncNotebookButton();
  const prevCg = G.activeCg;
  G.activeCg = cgId || null;
  syncCameraForView();
  const isCorpseCg = stageUI.applyCorpseClasses(G.activeCg);

  const r = appRef?.renderer;
  if (G.activeCg && CG_DEFS[G.activeCg]) {
    document.body.classList.add('cg-mode');
    const use3D = isCorpseCg && tableau3d.supported;
    const def = CG_DEFS[G.activeCg];
    if (use3D) {
      if (r) {
        r.setPassEnabled('sun', false);
        r.setPassEnabled('gi', false);
        r.setPassEnabled('shafts', false);
        r.setPassEnabled('bloom', false);
      }
      const enteringNew = prevCg !== G.activeCg;
      const showOpts = PREVIEW_ID
        ? getPreview3DOpts()
        : {
            preview: false,
            withCollapse: enteringNew,
            twistMode: false, // Free full-scene 3D hotspot inspection!
            resetCamera: enteringNew,
          };
      tableau3d.show(G.activeCg, showOpts);
      if (enteringNew && !PREVIEW_ID) {
        flashEl.classList.add('on');
        setTimeout(() => flashEl.classList.remove('on'), 110);
        sound.play('flash_timestop');
        sound.setTimeStop(true);
      }
    } else {
      if (tableau3d.isActive()) {
        tableau3d.hide();
        clear3dPins();
        sound.setTimeStop(false);
      }
      const baked = getCgBaked(G.activeCg);
      if (baked && appRef) {
        const litOn = !def.traced;
        if (r) {
          r.setPassEnabled('sun', litOn);
          r.setPassEnabled('gi', litOn);
          r.setPassEnabled('shafts', false);
          r.setPassEnabled('bloom', litOn);
        }
        appRef.setLayers(baked.layers);
        r?.setEnvironment(def.env);
      }
    }
  } else {
    document.body.classList.remove('cg-mode');
    if (tableau3d.isActive()) {
      tableau3d.hide();
      clear3dPins();
      sound.setTimeStop(false);
    }
    const baked = getSceneBaked(G.scene);
    if (baked && appRef) {
      if (r) {
        r.setPassEnabled('sun', true);
        r.setPassEnabled('gi', true);
        r.setPassEnabled('shafts', false);
        r.setPassEnabled('bloom', true);
      }
      appRef.setLayers(baked.layers);
      const envKey = G.scene === 'sharpener' ? (G.windowTorn ? 'sharpenerLit' : 'sharpenerDark') : G.scene;
      r?.setEnvironment(ENV[envKey]);
    }
    if (!PREVIEW_ID && tableau3d.supported) {
      if (G.scene === 'barber') tableau3d.prewarm('cg_corpse_zhou');
      else if (G.scene === 'sharpener') tableau3d.prewarm('cg_corpse_li');
      else if (G.scene === 'coal') tableau3d.prewarm('cg_corpse_chen');
    }
  }
  syncHoldBVisibility();
}

function setCgSmooth(nextCg) {
  const target = nextCg || null;
  if (G.activeCg === target) return;
  veilEl.classList.add('fast');
  veilEl.classList.remove('clear');
  setTimeout(() => {
    applyVisualTarget(target);
    veilEl.classList.add('clear');
    setTimeout(() => veilEl.classList.remove('fast'), 280);
  }, 180);
}

function openCorpse3D(cgId, introLines) {
  if (G.transitioning) return;
  playWatchTransition('rewind', () => {
    G.in3dMode = true;
    G.interactiveCg = cgId;
    applyVisualTarget(cgId);
    ensure3dPins(cgId);
  }, () => {
    if (tableau3d.isReady()) update3dPinPositions(cgId);
    if (introLines && introLines.length) {
      playDialogue(introLines, () => {
        // Remain inside interactive 3D inspection until player presses ESC / Exit!
        if (tableau3d.isReady()) update3dPinPositions(cgId);
      });
    }
  }, 0.78);
}

function triggerEffect(fx) {
  if (!fx) return;
  if (fx === 'show_photos') G.photosShown = true;
  if (fx === 'open_drawer') G.drawerOpen = true;
  if (fx === 'open_lid') G.trashLidOpen = true;
  if (fx === 'nausea_hit') {
    G.nauseaTimer = 3.0;
    vigEl.classList.add('nausea');
  }
  if (fx === 'corpse_shock') {
    G.nauseaTimer = 2.8;
    vigEl.classList.add('nausea');
    // Forced instant crimson red flash even in default monochrome mode (user decision A2!)
    stageUI.triggerCorpseRedStrobe(true);
  }
  if (fx === 'shaft_flash') {
    G.windowTorn = true;
    G.windowStage = 2;
    flashEl.classList.add('on');
    setTimeout(() => flashEl.classList.remove('on'), 95);
    if (!G.activeCg) appRef?.renderer?.setEnvironment(ENV.sharpenerLit);
  }
  if (fx === 'ice_reflect') {
    G.icePushed = true;
    G.basinStage = 2;
  }
  if (fx === 'stamp_shake') {
    G.stamped = true;
    G.shakeTimer = 0.32;
    G.shakeAmp = 4.5;
  }
  if (fx === 'dump_slop') {
    G.slopDumped = true;
    G.shakeTimer = 0.38;
    G.shakeAmp = 3.5;
  }
  if (fx === 'walk_back_inside') {
    protagonist.act('carry_empty', 4.0);
  }
}

function showCurrentLine() {
  const item = G.queue[G.queueIdx];
  if (!item) return;

  const cuttingCg = ('cg' in item) && ((item.cg || null) !== G.activeCg);
  if ('cg' in item && !G.in3dMode) {
    setCgSmooth(item.cg);
  }
  if (item.pose) {
    protagonist.act(item.pose, item.pose === 'carry_full' || item.pose === 'carry_empty' ? 999 : 3.0);
  }
  if (item.rookie) {
    if (item.rookie === 'vomit') {
      G.rookieVomited = true;
      G.vomitRoom = G.scene;
    }
    rookie.setMode(item.rookie);
  }
  if (item.interrogator) {
    interrogator.st.mode = item.interrogator;
  }
  if (item.sfx) sound.play(item.sfx);
  if (item.effect) triggerEffect(item.effect);

  subEl.classList.add('show');
  document.body.classList.add('sub-open');
  dotEl.classList.remove('show');
  hintEl.classList.remove('show');

  typewriter.start(subEl, item.text, {
    tense: item.tense ?? 0,
    startDelay: cuttingCg ? 200 : 25,
    onDone: () => {
      if (G.inDialogue) dotEl.classList.add('show');
    },
  });
}

function playDialogue(lines, onDone = null) {
  G.queue = lines;
  G.queueIdx = 0;
  G.onQueueDone = onDone;
  G.inDialogue = true;
  G.walkTarget = null;
  G.walkDestX = null;
  keys.left = false;
  keys.right = false;
  pointerHoldDir = 0;
  showCurrentLine();
}

function advanceDialogue() {
  if (!G.inDialogue || G.transitioning) return;
  if (typewriter.isActive()) {
    typewriter.finish();
    return;
  }
  G.queueIdx++;
  if (G.queueIdx < G.queue.length) {
    showCurrentLine();
  } else {
    typewriter.stop();
    G.inDialogue = false;
    subEl.classList.remove('show', 'tense-1', 'tense-2');
    document.body.classList.remove('sub-open');
    dotEl.classList.remove('show');
    const cb = G.onQueueDone;
    G.onQueueDone = null;
    if (cb) {
      cb();
    } else if (G.activeCg && !G.interactiveCg && !G.in3dMode) {
      setCgSmooth(null);
    }
  }
}

function switchScene(name, setupFn, fast = false) {
  if (G.transitioning) return;
  typewriter.stop();
  G.transitioning = true;
  G.walkTarget = null;
  G.walkDestX = null;
  G.interactiveCg = null;
  G.in3dMode = false;
  clear3dPins();
  subEl.classList.remove('show', 'tense-1', 'tense-2');
  document.body.classList.remove('sub-open');
  dotEl.classList.remove('show');
  hintEl.classList.remove('show');
  veilEl.classList.toggle('fast', fast);
  veilEl.classList.remove('clear');

  setTimeout(() => {
    G.scene = name;
    G.activeCg = null;
    G.lastPrintX = -999;
    if (setupFn) setupFn();
    const sw = SCENE_SIZES[name]?.[0] ?? W;
    G.camX = sw > W ? clamp(protagonist.st.x - W * 0.45, 0, sw - W) : 0;
    applyVisualTarget(G.activeCg);
    G.transitioning = false;
    veilEl.classList.add('clear');
    syncHoldBVisibility();
  }, fast ? 260 : 560);
}

// Configure rookie position & pose on street_shops based on dynamic visitedOrder
function setupStreetShopsRookie() {
  if (!G.rookieVomited) {
    rookie.setMode('follow', clamp(protagonist.st.x - 42, 42, 990), ROOM_GROUND, 1);
  } else if (G.visitedOrder.length <= 1) {
    rookie.setMode('eat_snow', 214, ROOM_GROUND, 1);
  } else {
    rookie.setMode('shiver_far', 626, ROOM_GROUND, -1);
  }
}

// Enter street_gate with pocket-watch rewind + "199X年 11月27日 · 清晨 06:40" black card
function beginFlashbackWithWatch() {
  if (G.transitioning || G.inDialogue) return;
  playWatchTransition('rewind', () => {
    G.inPast = true;
    G.scene = 'street_gate';
    G.activeCg = null;
    G.minX = 48;
    G.maxX = 924;
    protagonist.reset(242, ROOM_GROUND, 1, 'normal');
    rookie.setMode('follow', 198, ROOM_GROUND, 1);
    G.camX = clamp(protagonist.st.x - W * 0.45, 0, SCENE_SIZES.street_gate[0] - W);
    sound.setAmbience(0.14, 340);
    applyVisualTarget(null);
    timeCardEl?.classList.add('show');
  }, () => {
    setTimeout(() => {
      timeCardEl?.classList.remove('show');
      if (!G.gateArriveDone) {
        G.gateArriveDone = true;
        playDialogue(SCRIPT.streetGateArrive);
      }
      syncHoldBVisibility();
    }, 1550);
  }, 1.05);
}

// Finish investigation via persistent Hold B -> clockwise pocket-watch return to Archive!
function finishInvestigationToArchive() {
  if (!G.inPast || G.transitioning || G.in3dMode) return;
  G.holdBKey = false;
  G.holdBPtr = false;
  G.holdBTime = 0;
  if (holdBFill) holdBFill.style.width = '0%';
  holdBBtn?.classList.remove('holding');

  const isZero = G.visitedOrder.length === 0;
  const isTrue = G.secrets.has('chair') && G.secrets.has('slot') && G.secrets.has('pants');
  G.endingType = isZero ? 'zero' : (isTrue ? 'true' : 'normal');

  playWatchTransition('forward', () => {
    typewriter.stop();
    G.inDialogue = false;
    G.queue = [];
    G.queueIdx = 0;
    G.onQueueDone = null;
    subEl.classList.remove('show');
    G.inPast = false;
    G.scene = 'archive';
    G.archivePhase = 2;
    G.activeCg = null;
    G.interactiveCg = null;
    G.photosShown = !isZero;
    G.minX = 52;
    G.maxX = 508;
    protagonist.reset(268, ROOM_GROUND, 1, 'normal');
    rookie.setMode('hidden');
    interrogator.st.mode = 'read';
    G.camX = clamp(268 - W * 0.45, 0, SCENE_SIZES.archive[0] - W);
    sound.setAmbience(0.035, 180);
    applyVisualTarget(null);
  }, () => {
    if (G.endingType === 'zero') {
      // 零勘察路线：跳过倒垃圾桶，直接黑屏片名 + Cast！
      playDialogue(SCRIPT.archiveZeroEnding, () => {
        showEndCurtain('零勘察结局 · 径直归档');
      });
    } else if (G.endingType === 'true') {
      playDialogue(SCRIPT.archiveEndingAsk, () => {
        G.interactiveCg = 'cg_deduction_crate';
        applyVisualTarget('cg_deduction_crate');
      });
    } else {
      playDialogue([
        ...SCRIPT.archiveEndingAsk,
        ...SCRIPT.archiveNormalAnswer,
        ...SCRIPT.archiveEndingTail,
      ], enterTrashEpilogue);
    }
  }, 1.05);
}

function enterTrashEpilogue() {
  switchScene('trash', () => {
    G.minX = 68;
    G.maxX = 646;
    G.trashLidOpen = false;
    G.slopDumped = false;
    protagonist.reset(116, ROOM_GROUND, 1, 'carry_full');
    rookie.setMode('hidden');
    sound.setAmbience(0.11, 300);
    playDialogue(SCRIPT.trashApproach);
  });
}

function showEndCurtain(sealLabel) {
  setNotebookOpen(false);
  sound.fadeOutAll();
  if (endStampEl) {
    const eggTxt = G.eggsFound.size > 0 ? ` · 彩蛋 ${G.eggsFound.size}/${TOTAL_EASTER_EGGS}` : '';
    const secTxt = G.endingType === 'true' ? ' · 隐藏线索 3/3' : '';
    endStampEl.textContent = `${sealLabel}${secTxt}${eggTxt}`;
  }
  G.phase = 'ended';
  syncNotebookButton();
  endEl.classList.add('show');
}

function checkCrateDeductionComplete() {
  if (G.crateClicked.size >= 3) {
    G.interactiveCg = null;
    playDialogue([
      ...SCRIPT.archiveTrueAnswer,
      ...SCRIPT.archiveEndingTail,
    ], enterTrashEpilogue);
  }
}

// ---- Cold Open ----
function startColdOpenFromTitle() {
  if (G.phase !== 'title' || G.transitioning) return;
  sound.unlock();
  G.transitioning = true;
  titleEl.classList.add('hide');
  veilEl.classList.remove('clear');
  setTimeout(() => {
    G.phase = 'opening';
    G.openingIdx = 0;
    G.openingElapsed = 0;
    applyVisualTarget('cg_opening_fly');
    sound.setAmbience(0.035, 220);
    G.transitioning = false;
    veilEl.classList.add('clear');
    openStageEl.classList.add('show');
    showOpeningBeat(0);
  }, 820);
}

function showOpeningBeat(idx) {
  const entry = SCRIPT.opening[idx];
  if (!entry) return;
  typewriter.stop();
  openLineEl.classList.add('show');
  if (entry.sfx) sound.play(entry.sfx);
  typewriter.start(openLineEl, entry.text, {
    tense: entry.tense ?? 0,
    baseMs: 62,
    startDelay: idx === 0 ? 180 : 240,
  });
}

function advanceOpeningBeat() {
  if (G.phase !== 'opening' || G.transitioning) return;
  if (typewriter.isActive()) {
    typewriter.finish();
    return;
  }
  if (G.openingIdx + 1 < SCRIPT.opening.length) {
    G.openingIdx++;
    showOpeningBeat(G.openingIdx);
  } else {
    typewriter.stop();
    openLineEl.classList.remove('show');
    openStageEl.classList.remove('show');
    G.phase = 'play';
    switchScene('archive', () => {
      G.archivePhase = 0;
      G.minX = 52;
      G.maxX = 508;
      protagonist.reset(268, ROOM_GROUND, 1, 'normal');
      interrogator.st.mode = 'read';
      rookie.setMode('archive_stand', 84, ROOM_GROUND, 1);
      sound.setAmbience(0.035, 180);
      playDialogue(SCRIPT.archiveIntro, () => {
        // Allow player to briefly browse Archive easter eggs (files + typewriter) or press F on the watch!
        G.archivePhase = 1;
        showToast('按 F 掏出怀表回忆现场（也可先四处看看）', 3.4);
      });
    });
  }
}

// ---- Multi-click generic inspect helper ----
function runInspect(id, onAfter = null) {
  const def = INSPECTS[id];
  if (!def) return;
  const c = G.clicks[id] || 0;
  const idx = Math.min(c, def.clicks.length - 1);
  G.clicks[id] = c + 1;
  if (def.egg) G.eggsFound.add(def.egg);
  if (def.secretKey) {
    G.secrets.add(def.secretKey);
    sound.play('clue_lock');
  }
  if (id === 'by_prints' || id === 'by_table') G.seenCore.add(id);

  let sfx = def.sfx;
  if (id === 'coal_snow_blood' && idx === 1) sfx = 'blood_drip';
  if (id === 'coal_radio') sfx = idx === 0 ? 'radio_static' : 'radio_festival';
  if (id === 'coal_bulb') G.bulbBoost = Math.min(1.8, G.bulbBoost + 0.65);
  if (id === 'by_crow' && idx === 2 && G.crowState === 'perched') {
    G.crowState = 'flying';
    G.crowCubeDropped = true;
  }

  if (!(id === 'sharp_knives' && idx === 2)) {
    const hsObj = getHotspots().find((h) => h.id === id);
    recordNotebookEntry(id, def.clicks[idx], {
      cg: def.cg || null,
      wx: hsObj?.x ?? null,
      wy: hsObj?.y ?? null,
    });
  }

  const line = /** @type {any} */ ({ text: def.clicks[idx] });
  if (sfx) line.sfx = sfx;
  if (def.cg) line.cg = def.cg;
  if (id === 'barber_drawer') line.effect = 'open_drawer';

  playDialogue([line], () => {
    if (def.cg) setCgSmooth(null);
    onAfter?.();
    checkAllInvestigated();
  });
}

// ============================================================================
// INTERACTIVE HOTSPOTS (All 8 Scenes + Unmarked True-Ending Groove + 21 Eggs)
// ============================================================================
/**
 * @typedef {{
 *   id: string, x: number, y: number, r: number, label: string,
 *   kind: 'clue'|'exit'|'cg_action'|'env'|'hidden',
 *   seen?: boolean
 * }} Hotspot
 */
/** @returns {Hotspot[]} */
function getHotspots() {
  if (G.phase !== 'play' || G.in3dMode) return [];

  // Interactive Close-Up CG (True Ending 3-item evidence crate)
  if (G.interactiveCg === 'cg_deduction_crate') {
    return [
      { id: 'crate_stone', x: 142, y: 130, r: 46, label: '染血的粗砂磨刀石', kind: 'cg_action', seen: G.crateClicked.has('stone') },
      { id: 'crate_stove', x: 250, y: 130, r: 46, label: '烧成死白灰的铁皮煤炉', kind: 'cg_action', seen: G.crateClicked.has('stove') },
      { id: 'crate_razor', x: 352, y: 132, r: 44, label: '擦亮的黑牛角剃刀', kind: 'cg_action', seen: G.crateClicked.has('razor') },
    ];
  }

  if (G.scene === 'archive' && G.archivePhase === 1) {
    return [
      { id: 'arc_files', x: 118, y: 196, r: 34, label: '旧卷宗堆', kind: 'env', seen: (G.clicks.arc_files || 0) >= 2 },
      { id: 'arc_typewriter', x: 222, y: 158, r: 30, label: '老式打字机', kind: 'env', seen: (G.clicks.arc_typewriter || 0) >= 2 },
      { id: 'arc_watch', x: 296, y: 158, r: 42, label: '掏出怀表 · 回忆现场', kind: 'exit' },
    ];
  }

  if (G.scene === 'street_gate') {
    const hs = /** @type {Hotspot[]} */ ([
      { id: 'gate_fog', x: 54, y: 184, r: 30, label: '巷子尽头的白雾', kind: 'env', seen: (G.clicks.gate_fog || 0) >= 3 },
      { id: 'gate_dozer', x: 156, y: 182, r: 46, label: '停在街口的推土机', kind: 'env', seen: (G.clicks.gate_dozer || 0) >= 3 },
      { id: 'gate_cig', x: 366, y: 218, r: 24, label: '半截烟头', kind: 'env', seen: (G.clicks.gate_cig || 0) >= 3 },
      { id: 'gate_pipe', x: 578, y: 196, r: 28, label: '干瘪的水管', kind: 'env', seen: (G.clicks.gate_pipe || 0) >= 1 },
      { id: 'gate_wire', x: 642, y: 126, r: 34, label: '耷拉的电线', kind: 'env', seen: (G.clicks.gate_wire || 0) >= 2 },
      { id: 'gate_houses', x: 742, y: 178, r: 42, label: '搬空的旧房屋', kind: 'env', seen: (G.clicks.gate_houses || 0) >= 2 },
      { id: 'go_street_shops', x: 916, y: 182, r: 40, label: '走向三家铺子', kind: 'exit' },
    ]);
    if (!G.rookieVomited) {
      hs.push({ id: 'rookie_idle', x: Math.round(rookie.st.x), y: 196, r: 26, label: '年轻的协勤', kind: 'env', seen: (G.clicks.rookie_idle || 0) >= 3 });
    }
    return hs;
  }

  if (G.scene === 'street_shops') {
    const hs = /** @type {Hotspot[]} */ ([
      { id: 'go_street_gate', x: 44, y: 182, r: 34, label: '返回拆迁街口', kind: 'exit' },
      { id: 'shops_flyer', x: 108, y: 166, r: 28, label: '电线杆上的小广告', kind: 'env', seen: (G.clicks.shops_flyer || 0) >= 3 },
      { id: 'shops_pole', x: 188, y: 164, r: 26, label: '红蓝转灯', kind: 'env', seen: (G.clicks.shops_pole || 0) >= 2 },
      // Do NOT spoil secondary push-open action in label before opening!
      { id: 'door_barber', x: 254, y: 182, r: 34, label: G.doorOpened.barber ? '进入理发铺' : '理发铺木门', kind: 'exit' },
      { id: 'shops_plant', x: 328, y: 206, r: 26, label: '冻蔫的绿色盆栽', kind: 'env', seen: (G.clicks.shops_plant || 0) >= 2 },
      { id: 'door_sharpener', x: 478, y: 182, r: 34, label: G.doorOpened.sharpener ? '进入磨刀铺' : '磨刀铺木门', kind: 'exit' },
      { id: 'shops_ladder', x: 592, y: 190, r: 28, label: '靠墙的破木梯', kind: 'env', seen: (G.clicks.shops_ladder || 0) >= 3 },
      { id: 'door_coal', x: 742, y: 182, r: 36, label: G.doorOpened.coal ? '进入煤球店' : '煤球店木门', kind: 'exit' },
      { id: 'shops_tv', x: 844, y: 204, r: 28, label: '废弃的黑白电视机', kind: 'env', seen: (G.clicks.shops_tv || 0) >= 3 },
      { id: 'go_backyard_alley', x: 966, y: 182, r: 36, label: '侧边暗巷（通后院）', kind: 'exit' },
    ]);
    if (!G.rookieVomited) {
      hs.push({ id: 'rookie_idle', x: Math.round(rookie.st.x), y: 196, r: 26, label: '年轻的协勤', kind: 'env', seen: (G.clicks.rookie_idle || 0) >= 3 });
    } else if (G.visitedOrder.length <= 1) {
      hs.push({ id: 'rookie_snow', x: 214, y: 204, r: 28, label: '雪堆旁的年轻协勤', kind: 'clue', seen: G.rookieSnowClicks >= 2 });
    } else {
      hs.push({ id: 'rookie_far', x: 626, y: 196, r: 28, label: '发抖的协勤', kind: 'env', seen: (G.clicks.rookie_far || 0) >= 1 });
    }
    return hs;
  }

  if (G.scene === 'barber') {
    return [
      { id: 'exit_barber_front', x: 74, y: 182, r: 30, label: '走出理发铺', kind: 'exit' },
      { id: 'barber_switch', x: 104, y: 146, r: 22, label: '断电的拉线开关', kind: 'env', seen: (G.clicks.barber_switch || 0) >= 4 },
      { id: 'barber_mirror', x: 166, y: 118, r: 26, label: '发花的水银镜面', kind: 'env', seen: (G.clicks.barber_mirror || 0) >= 2 },
      { id: 'barber_sink', x: 166, y: 158, r: 24, label: '检查洗手池', kind: 'clue', seen: (G.clicks.barber_sink || 0) >= 2 },
      { id: 'barber_drain', x: 142, y: 182, r: 20, label: '堵死的下水口', kind: 'env', seen: (G.clicks.barber_drain || 0) >= 3 },
      { id: 'barber_rack', x: 206, y: 140, r: 22, label: '检查镜台刀架', kind: 'clue', seen: (G.clicks.barber_rack || 0) >= 2 },
      { id: 'barber_drawer', x: 206, y: 176, r: 24, label: '镜台抽屉', kind: 'clue', seen: G.drawerOpen },
      { id: 'barber_corpse_3d', x: 378, y: 200, r: 38, label: '检视老周（3D）', kind: 'clue', seen: G.seen3d.has('z3_forehead') && G.seen3d.has('z3_stone') && G.seen3d.has('z3_towel') },
      { id: 'exit_barber_back', x: 446, y: 180, r: 30, label: '后门（通河滩）', kind: 'exit' },
    ];
  }

  if (G.scene === 'sharpener') {
    if (!G.windowTorn) {
      return [
        { id: 'exit_sharpener_front', x: 82, y: 182, r: 28, label: '走出磨刀铺', kind: 'exit' },
        { id: 'sharp_window', x: 102, y: 118, r: 36, label: '糊窗的旧报纸', kind: 'clue' },
        { id: 'sharp_shadow_dark', x: 338, y: 196, r: 42, label: '墙角黑影', kind: 'env' },
        { id: 'exit_sharpener_back', x: 396, y: 180, r: 28, label: '后门（通河滩）', kind: 'exit' },
      ];
    }
    const hs = /** @type {Hotspot[]} */ ([
      { id: 'exit_sharpener_front', x: 82, y: 182, r: 28, label: '走出磨刀铺', kind: 'exit' },
      { id: 'sharp_paper_scrap', x: 142, y: 218, r: 22, label: '地上的碎报纸角', kind: 'env', seen: (G.clicks.sharp_paper_scrap || 0) >= 3 },
      { id: 'sharp_basin', x: 194, y: 178, r: 24, label: '木水盆', kind: 'clue', seen: G.icePushed },
      { id: 'sharp_bench', x: 222, y: 202, r: 24, label: '磨刀长凳', kind: 'clue', seen: (G.clicks.sharp_bench || 0) >= 1 },
      // ★ Unmarked hidden true-ending hotspot: NO diamond, NO hover label!
      { id: 'sharp_slot_hidden', x: 248, y: 182, r: 20, label: '', kind: 'hidden', seen: G.secrets.has('slot') },
      { id: 'sharp_corpse_3d', x: 338, y: 196, r: 36, label: '检视老李（3D）', kind: 'clue', seen: G.seen3d.has('l3_chest') && G.seen3d.has('l3_stove') && G.seen3d.has('l3_chin') },
      { id: 'exit_sharpener_back', x: 396, y: 180, r: 28, label: '后门（通河滩）', kind: 'exit' },
    ]);
    if (G.icePushed) {
      hs.push({ id: 'sharp_knives', x: 256, y: 108, r: 42, label: '被照亮的后墙', kind: 'clue', seen: (G.clicks.sharp_knives || 0) >= 2 });
    }
    return hs;
  }

  if (G.scene === 'coal') {
    return [
      { id: 'exit_coal_front', x: 74, y: 182, r: 30, label: '走出煤球店', kind: 'exit' },
      { id: 'coal_heap', x: 130, y: 170, r: 34, label: '黑煤垛', kind: 'env', seen: (G.clicks.coal_heap || 0) >= 4 },
      { id: 'coal_chalk', x: 148, y: 104, r: 34, label: '红砖墙上的粉笔字', kind: 'clue', seen: (G.clicks.coal_chalk || 0) >= 2 },
      { id: 'coal_radio', x: 212, y: 168, r: 24, label: '破旧的收音机', kind: 'env', seen: (G.clicks.coal_radio || 0) >= 2 },
      { id: 'coal_bulb', x: 256, y: 92, r: 28, label: '头顶的灯泡', kind: 'env', seen: (G.clicks.coal_bulb || 0) >= 1 },
      { id: 'coal_snow_blood', x: 298, y: 204, r: 28, label: '柜台根下的残雪', kind: 'clue', seen: (G.clicks.coal_snow_blood || 0) >= 2 },
      {
        id: 'coal_corpse_3d',
        x: 364,
        y: 188,
        r: 36,
        label: G.corpseRevealed.coal ? '检视老陈（3D）' : '越过柜台往里看',
        kind: 'clue',
        seen: G.seen3d.has('c3_neck') && G.seen3d.has('c3_chin') && G.seen3d.has('c3_scale'),
      },
      { id: 'exit_coal_back', x: 444, y: 178, r: 30, label: G.doorOpened.coal_back ? '后门（通河滩）' : '煤球店后门', kind: 'exit' },
    ];
  }

  if (G.scene === 'backyard') {
    const hs = /** @type {Hotspot[]} */ ([
      { id: 'by_go_alley', x: 64, y: 182, r: 34, label: '侧边暗巷（回老街）', kind: 'exit' },
      { id: 'by_door_barber', x: 168, y: 168, r: 28, label: '理发铺后门', kind: 'exit' },
      { id: 'by_door_sharpener', x: 312, y: 168, r: 28, label: '磨刀铺后门', kind: 'exit' },
      { id: 'by_door_coal', x: 462, y: 168, r: 28, label: '煤球店后门', kind: 'exit' },
      { id: 'by_prints', x: 276, y: 214, r: 34, label: '雪地上的脚印', kind: 'clue', seen: (G.clicks.by_prints || 0) >= 2 },
      { id: 'by_table', x: 366, y: 192, r: 34, label: '石桌桌面', kind: 'clue', seen: (G.clicks.by_table || 0) >= 2 },
      { id: 'by_cap', x: 428, y: 220, r: 22, label: '汽水瓶盖', kind: 'env', seen: (G.clicks.by_cap || 0) >= 3 },
      { id: 'by_river', x: 688, y: 166, r: 52, label: '结冰的河面', kind: 'env', seen: (G.clicks.by_river || 0) >= 3 },
      { id: 'by_fog', x: 808, y: 182, r: 30, label: '河滩尽头的白雾', kind: 'env', seen: (G.clicks.by_fog || 0) >= 3 },
    ]);
    if (G.crowState === 'perched') {
      hs.push({ id: 'by_crow', x: 564, y: 132, r: 28, label: '墙头的乌鸦', kind: 'env' });
    }
    return hs;
  }

  if (G.scene === 'trash' && !G.slopDumped) {
    return [
      { id: 'dump_trash', x: 548, y: 166, r: 48, label: G.trashLidOpen ? '倾倒证物' : '铁皮垃圾桶', kind: 'clue' },
    ];
  }
  return [];
}

function enterBarberScene(spawnX = 94, facing = 1) {
  G.doorOpened.barber = true;
  G.lastKnockedDoor = null;
  G.doorWaitTimer = 0;
  const firstVisit = !G.visitedOrder.includes('barber');
  recordRoomVisit('barber');
  switchScene('barber', () => {
    G.minX = 66; G.maxX = 454;
    protagonist.reset(spawnX, ROOM_GROUND, facing, 'normal');
    const isFirstEver = !G.rookieVomited;
    rookie.setMode(isFirstEver ? 'follow' : 'hidden', 66, ROOM_GROUND, 1);
    sound.setAmbience(0.05, 190);
    if (firstVisit && !G.corpseRevealed.barber) {
      G.corpseRevealed.barber = true;
      const reaction = isFirstEver ? SCRIPT.rookieFirstVomit : SCRIPT.subsequentNausea;
      playDialogue([...SCRIPT.barberEnterPre, ...reaction], () => {
        openCorpse3D('cg_corpse_zhou', SCRIPT.barber3dIntro);
      });
    }
  }, true);
}

function enterSharpenerScene(spawnX = 96, facing = 1) {
  G.doorOpened.sharpener = true;
  G.lastKnockedDoor = null;
  G.doorWaitTimer = 0;
  const firstVisit = !G.visitedOrder.includes('sharpener');
  const isFirstEverRoom = G.visitedOrder.length === 0;
  recordRoomVisit('sharpener');
  switchScene('sharpener', () => {
    G.minX = 78; G.maxX = 404;
    protagonist.reset(spawnX, ROOM_GROUND, facing, 'normal');
    rookie.setMode(!G.rookieVomited ? 'follow' : 'hidden', 72, ROOM_GROUND, 1);
    sound.setAmbience(0.035, 140);
    if (firstVisit && !G.windowTorn) {
      playDialogue(isFirstEverRoom ? SCRIPT.sharpenerEnterDarkFirst : SCRIPT.sharpenerEnterDarkLater);
    }
  }, true);
}

function enterCoalScene(spawnX = 92, facing = 1) {
  G.doorOpened.coal = true;
  G.lastKnockedDoor = null;
  G.doorWaitTimer = 0;
  const firstVisit = !G.visitedOrder.includes('coal');
  recordRoomVisit('coal');
  switchScene('coal', () => {
    G.minX = 66; G.maxX = 454;
    protagonist.reset(spawnX, ROOM_GROUND, facing, 'normal');
    rookie.setMode(!G.rookieVomited ? 'follow' : 'hidden', 64, ROOM_GROUND, 1);
    sound.setAmbience(0.05, 180);
    if (firstVisit) {
      playDialogue(SCRIPT.coalEnter);
    }
  }, true);
}

function enterBackyardScene(spawnX = 462, facing = -1) {
  const first = !G.backyardEntered;
  G.backyardEntered = true;
  switchScene('backyard', () => {
    G.minX = 48; G.maxX = 816;
    protagonist.reset(spawnX, ROOM_GROUND, facing, 'normal');
    rookie.setMode('hidden');
    sound.setAmbience(0.16, 390);
    if (first) {
      playDialogue(SCRIPT.backyardEnter);
    }
  }, true);
}

function triggerHotspot(hs) {
  if (!hs || G.inDialogue || G.transitioning) return;

  // Generic table-driven inspects & easter eggs
  if (hs.id in INSPECTS) {
    if (hs.id === 'barber_drawer') G.drawerOpen = true;
    runInspect(hs.id);
    return;
  }

  sound.play('clue_focus');

  // Evidence crate 3 items (True Ending)
  if (hs.id === 'crate_stone') { G.crateClicked.add('stone'); playDialogue(SCRIPT.crateStone, checkCrateDeductionComplete); return; }
  if (hs.id === 'crate_stove') { G.crateClicked.add('stove'); playDialogue(SCRIPT.crateStove, checkCrateDeductionComplete); return; }
  if (hs.id === 'crate_razor') { G.crateClicked.add('razor'); playDialogue(SCRIPT.crateRazor, checkCrateDeductionComplete); return; }

  // Archive pocket watch -> past!
  if (hs.id === 'arc_watch') { beginFlashbackWithWatch(); return; }

  // Street navigation
  if (hs.id === 'go_street_shops') {
    switchScene('street_shops', () => {
      G.minX = 38; G.maxX = 1004;
      protagonist.reset(74, ROOM_GROUND, 1, 'normal');
      setupStreetShopsRookie();
      sound.setAmbience(0.14, 340);
    }, true);
    return;
  }
  if (hs.id === 'go_street_gate') {
    switchScene('street_gate', () => {
      G.minX = 48; G.maxX = 924;
      protagonist.reset(878, ROOM_GROUND, -1, 'normal');
      rookie.setMode(!G.rookieVomited ? 'follow' : 'hidden', 912, ROOM_GROUND, -1);
      sound.setAmbience(0.14, 340);
    }, true);
    return;
  }
  if (hs.id === 'go_backyard_alley') { enterBackyardScene(96, 1); return; }
  if (hs.id === 'by_go_alley') {
    switchScene('street_shops', () => {
      G.minX = 38; G.maxX = 1004;
      protagonist.reset(934, ROOM_GROUND, -1, 'normal');
      setupStreetShopsRookie();
      sound.setAmbience(0.14, 340);
    }, true);
    return;
  }

  // Dynamic Rookie dialogues on street_shops
  if (hs.id === 'rookie_snow') {
    const firstRoom = G.visitedOrder[0] || 'barber';
    if (G.rookieSnowClicks === 0) {
      G.rookieSnowClicks = 1;
      const t = SCRIPT.rookieSnowByFirst[firstRoom];
      recordNotebookEntry('rookie_snow', t, { cg: 'cg_rookie_snow', wx: hs.x, wy: hs.y });
      playDialogue([{ text: t, cg: 'cg_rookie_snow', tense: 1 }], () => setCgSmooth(null));
    } else {
      G.rookieSnowClicks = 2;
      recordNotebookEntry('rookie_snow', SCRIPT.rookieSnowSecond, { cg: 'cg_rookie_snow', wx: hs.x, wy: hs.y });
      playDialogue([{ text: SCRIPT.rookieSnowSecond, cg: 'cg_rookie_snow' }], () => setCgSmooth(null));
    }
    return;
  }
  if (hs.id === 'rookie_far') {
    G.clicks.rookie_far = (G.clicks.rookie_far || 0) + 1;
    playDialogue([{ text: SCRIPT.rookieFarShiver, tense: 1 }]);
    return;
  }

  // Multi-step F front doors
  if (hs.id === 'door_barber') {
    if (G.doorOpened.barber) { sound.play('door_creak'); enterBarberScene(94, 1); return; }
    if (G.doorStage.barber === 0) {
      G.doorStage.barber = 1;
      G.lastKnockedDoor = 'barber';
      G.lastKnockedX = hs.x;
      G.doorWaitTimer = 0;
      protagonist.act('reach', 0.8);
      playDialogue([{ text: DOOR_TEXTS.barber.knock1, sfx: 'knock' }]);
    } else {
      protagonist.act('reach', 0.9);
      playDialogue([{ text: DOOR_TEXTS.barber.open, sfx: 'door_creak' }], () => enterBarberScene(94, 1));
    }
    return;
  }
  if (hs.id === 'door_sharpener') {
    if (G.doorOpened.sharpener) { sound.play('door_creak'); enterSharpenerScene(96, 1); return; }
    if (G.doorStage.sharpener === 0) {
      G.doorStage.sharpener = 1;
      G.lastKnockedDoor = 'sharpener';
      G.lastKnockedX = hs.x;
      G.doorWaitTimer = 0;
      protagonist.act('reach', 0.8);
      playDialogue([{ text: DOOR_TEXTS.sharpener.knock1, sfx: 'knock' }]);
    } else if (G.doorStage.sharpener === 1) {
      G.doorStage.sharpener = 2;
      G.doorWaitTimer = 0;
      playDialogue([{ text: DOOR_TEXTS.sharpener.knock2 }]);
    } else {
      protagonist.act('reach', 1.1);
      playDialogue([{ text: DOOR_TEXTS.sharpener.open, sfx: 'paper_pick' }], () => enterSharpenerScene(96, 1));
    }
    return;
  }
  if (hs.id === 'door_coal') {
    if (G.doorOpened.coal) { sound.play('door_creak'); enterCoalScene(92, 1); return; }
    if (G.doorStage.coal === 0) {
      G.doorStage.coal = 1;
      G.lastKnockedDoor = 'coal';
      G.lastKnockedX = hs.x;
      G.doorWaitTimer = 0;
      protagonist.act('reach', 0.8);
      playDialogue([{ text: DOOR_TEXTS.coal.knock1, sfx: 'knock' }]);
    } else {
      protagonist.act('reach', 1.0);
      playDialogue([{ text: DOOR_TEXTS.coal.open, sfx: 'door_creak' }], () => enterCoalScene(92, 1));
    }
    return;
  }

  // Room exits (front -> street_shops, back -> backyard)
  if (hs.id === 'exit_barber_front') {
    sound.play('door_creak');
    switchScene('street_shops', () => {
      G.minX = 38; G.maxX = 1004;
      protagonist.reset(254, ROOM_GROUND, 1, 'normal');
      setupStreetShopsRookie();
      sound.setAmbience(0.14, 340);
    }, true);
    return;
  }
  if (hs.id === 'exit_sharpener_front') {
    sound.play('door_creak');
    switchScene('street_shops', () => {
      G.minX = 38; G.maxX = 1004;
      protagonist.reset(478, ROOM_GROUND, 1, 'normal');
      setupStreetShopsRookie();
      sound.setAmbience(0.14, 340);
    }, true);
    return;
  }
  if (hs.id === 'exit_coal_front') {
    sound.play('door_creak');
    switchScene('street_shops', () => {
      G.minX = 38; G.maxX = 1004;
      protagonist.reset(742, ROOM_GROUND, 1, 'normal');
      setupStreetShopsRookie();
      sound.setAmbience(0.14, 340);
    }, true);
    return;
  }
  if (hs.id === 'exit_barber_back') { sound.play('bolt_open'); enterBackyardScene(168, 1); return; }
  if (hs.id === 'exit_sharpener_back') { sound.play('bolt_open'); enterBackyardScene(312, 1); return; }
  if (hs.id === 'exit_coal_back') {
    if (G.doorOpened.coal_back) { sound.play('door_creak'); enterBackyardScene(462, -1); return; }
    if (G.doorStage.coal_back === 0) {
      G.doorStage.coal_back = 1;
      playDialogue([{ text: DOOR_TEXTS.coal_back.bolt1 }]);
    } else {
      G.doorOpened.coal_back = true;
      protagonist.act('reach', 1.0);
      playDialogue([{ text: DOOR_TEXTS.coal_back.open, sfx: 'bolt_open' }], () => enterBackyardScene(462, -1));
    }
    return;
  }

  // Backyard -> 3 rear doors (open free exploration!)
  if (hs.id === 'by_door_barber') { sound.play('door_creak'); enterBarberScene(424, -1); return; }
  if (hs.id === 'by_door_sharpener') { sound.play('door_creak'); enterSharpenerScene(374, -1); return; }
  if (hs.id === 'by_door_coal') { G.doorOpened.coal_back = true; sound.play('door_creak'); enterCoalScene(422, -1); return; }

  // Sharpener 2-click newspaper window + reveal
  if (hs.id === 'sharp_window') {
    if (G.windowStage === 0) {
      G.windowStage = 1;
      const t = '玻璃上糊满了旧报纸，把外面的光全挡住了。';
      recordNotebookEntry('sharp_window', t, { wx: hs.x, wy: hs.y });
      playDialogue([{ text: t }]);
    } else {
      const prevCorpses = countRevealedCorpses();
      G.corpseRevealed.sharpener = true;
      const isFirstEver = !G.rookieVomited;
      const revealLines = prevCorpses === 0 ? SCRIPT.sharpenerTearRevealFirst : SCRIPT.sharpenerTearReveal;
      const reaction = isFirstEver ? SCRIPT.rookieFirstVomit : SCRIPT.sharpenerSubsequentNausea;
      const revealTxt = revealLines.map((l) => l.text).join(' ');
      recordNotebookEntry('sharp_window', revealTxt, { wx: hs.x, wy: hs.y });
      playDialogue([...revealLines, ...reaction], () => {
        openCorpse3D('cg_corpse_li', SCRIPT.sharpener3dIntro);
      });
    }
    return;
  }

  // Sharpener 2-click ice basin push
  if (hs.id === 'sharp_basin') {
    if (G.basinStage === 0) {
      G.basinStage = 1;
      const t = '磨刀长凳上的木水盆结了一层薄冰。';
      recordNotebookEntry('sharp_basin', t, { wx: hs.x, wy: hs.y });
      playDialogue([{ text: t }]);
    } else {
      G.basinStage = 2;
      G.icePushed = true;
      protagonist.act('reach', 0.9);
      const t = '我把结冰的水盆往光柱底下推了半寸。冰面把惨白的天光折射到阴暗的后墙上。';
      recordNotebookEntry('sharp_basin', t, { wx: hs.x, wy: hs.y });
      playDialogue([{
        text: t,
        sfx: 'ice_slide',
        effect: 'ice_reflect',
      }]);
    }
    return;
  }

  // 3D corpse entrances / re-entries
  if (hs.id === 'barber_corpse_3d') {
    openCorpse3D('cg_corpse_zhou', null);
    return;
  }
  if (hs.id === 'sharp_corpse_3d') {
    openCorpse3D('cg_corpse_li', null);
    return;
  }
  if (hs.id === 'coal_corpse_3d') {
    if (!G.corpseRevealed.coal) {
      const prevCorpses = countRevealedCorpses();
      G.corpseRevealed.coal = true;
      const isFirstEver = !G.rookieVomited;
      const head = prevCorpses === 0
        ? SCRIPT.coalOverCounterFirst
        : (prevCorpses === 1 ? SCRIPT.coalOverCounterSecond : SCRIPT.coalOverCounter);
      const reaction = isFirstEver ? SCRIPT.rookieFirstVomit : SCRIPT.subsequentNausea;
      playDialogue([...head, ...reaction], () => {
        openCorpse3D('cg_corpse_chen', SCRIPT.coal3dIntro);
      });
    } else {
      openCorpse3D('cg_corpse_chen', null);
    }
    return;
  }

  // Epilogue Trash Drum (2-step F: lift lid -> dump!)
  if (hs.id === 'dump_trash') {
    if (!G.trashLidOpen) {
      protagonist.act('reach', 0.9);
      playDialogue(SCRIPT.trashOpenLid);
    } else {
      playDialogue(SCRIPT.trashDump, () => {
        G.phase = 'ending_walk';
        G.endingWalkTimer = 2.6;
        protagonist.st.facing = -1;
        protagonist.act('back_leave', 999);
        const seal = G.endingType === 'true' ? '真结局 · 自杀结案' : '普通结局 · 排除他杀';
        setTimeout(() => showEndCurtain(seal), 2100);
      });
    }
  }
}

// ============================================================================
// INPUT HANDLING (F / Space / Click + Hold B + Esc Exit 3D)
// ============================================================================
const keys = { left: false, right: false };
let pointerHoldDir = 0;
let activeHotspot = /** @type {Hotspot | null} */ (null);

if (holdBBtn) {
  const startHold = (e) => {
    e.stopPropagation();
    sound.unlock();
    if (!G.inPast || G.transitioning || G.inDialogue || G.in3dMode) return;
    G.holdBPtr = true;
    holdBBtn.classList.add('holding');
  };
  const stopHold = (e) => {
    if (e) e.stopPropagation();
    G.holdBPtr = false;
    holdBBtn.classList.remove('holding');
  };
  holdBBtn.addEventListener('pointerdown', startHold);
  holdBBtn.addEventListener('pointerup', stopHold);
  holdBBtn.addEventListener('pointerleave', stopHold);
  holdBBtn.addEventListener('pointercancel', stopHold);
}

function clientToGameCoords(clientX, clientY) {
  if (appRef?.renderer?.clientToView) {
    const v = appRef.renderer.clientToView(clientX, clientY);
    return { vx: v.x, vy: v.y, wx: v.x + (G.activeCg ? 0 : G.camX), wy: v.y };
  }
  const vx = (clientX / Math.max(1, window.innerWidth)) * W;
  const vy = (clientY / Math.max(1, window.innerHeight)) * H;
  return { vx, vy, wx: vx + (G.activeCg ? 0 : G.camX), wy: vy };
}

function handlePrimaryKey() {
  sound.unlock();
  if (warnOpen) { dismissWarningScreen(); return; }
  if (notebookOpen) return;
  if (G.phase === 'title') { startColdOpenFromTitle(); return; }
  if (G.phase === 'opening') { advanceOpeningBeat(); return; }
  if (G.inDialogue) { advanceDialogue(); return; }
  if (G.in3dMode) return;
  if (G.interactiveCg === 'cg_deduction_crate') {
    const hsList = getHotspots();
    const nextUnseen = hsList.find((h) => !h.seen) || hsList[0];
    if (nextUnseen) triggerHotspot(nextUnseen);
    return;
  }
  if (activeHotspot && activeHotspot.kind !== 'hidden') {
    triggerHotspot(activeHotspot);
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'F9' || (e.code === 'KeyD' && (e.ctrlKey || e.metaKey) && e.shiftKey)) {
    e.preventDefault();
    applyDebugMode(!debugState.open);
    return;
  }
  if (debugState.open && e.code.startsWith('Digit') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const idx = Number(e.code.slice(5)) - 1;
    if (idx >= 0 && idx < DEBUG_KEY_MODES.length) {
      e.preventDefault();
      selectDebugAction(DEBUG_KEY_MODES[idx]);
      return;
    }
  }
  sound.unlock();
  if (warnOpen) {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
      e.preventDefault();
      dismissWarningScreen();
    }
    return;
  }
  if ((e.code === 'KeyN' || e.code === 'Tab') && G.phase === 'play' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    setNotebookOpen(!notebookOpen);
    return;
  }
  if (e.code === 'Escape') {
    if (nbLightboxEl?.classList.contains('open')) {
      e.preventDefault();
      closeNotebookLightbox();
      return;
    }
    if (notebookOpen) {
      e.preventDefault();
      setNotebookOpen(false);
      return;
    }
    if (G.in3dMode && !G.inDialogue) {
      e.preventDefault();
      exit3dTableau();
      return;
    }
  }
  if (notebookOpen) return;
  if (e.code === 'KeyB' && G.inPast && !G.inDialogue && !G.in3dMode && !G.transitioning) {
    G.holdBKey = true;
    holdBBtn?.classList.add('holding');
    return;
  }
  if (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
    e.preventDefault();
    handlePrimaryKey();
    return;
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = true; G.walkTarget = null; G.walkDestX = null;
  }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = true; G.walkTarget = null; G.walkDestX = null;
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyB') {
    G.holdBKey = false;
    holdBBtn?.classList.remove('holding');
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

window.addEventListener('pointermove', (e) => {
  const c = clientToGameCoords(e.clientX, e.clientY);
  G.mouseViewX = c.vx;
  G.mouseViewY = c.vy;
  G.mouseWorldX = c.wx;
  G.mouseWorldY = c.wy;
});

// Discreet mobile 5-tap top-right corner debug toggle (ignores Notebook button & overlays)
let _dbgCornerTaps = 0;
let _dbgCornerStart = 0;
window.addEventListener('pointerdown', (e) => {
  const target = /** @type {HTMLElement | null} */ (e.target);
  if (target?.closest?.('#debug-bar, #nb-btn, #nb-overlay, #nb-lightbox, #warn-screen')) return;
  if (e.clientX >= window.innerWidth - 64 && e.clientY <= 64) {
    const now = performance.now();
    if (now - _dbgCornerStart > 1800) {
      _dbgCornerTaps = 1;
      _dbgCornerStart = now;
    } else if (++_dbgCornerTaps >= 5) {
      _dbgCornerTaps = 0;
      _dbgCornerStart = 0;
      applyDebugMode(!debugState.open);
    }
  } else {
    _dbgCornerTaps = 0;
  }
}, true);

window.addEventListener('pointerdown', (e) => {
  const target = /** @type {HTMLElement | null} */ (e.target);
  if (target?.closest?.('#debug-bar, #hold-b-btn, #nb-btn, #nb-overlay, #nb-lightbox, #warn-screen, #t3d-exit, .t3d-pin')) return;
  if (warnOpen || notebookOpen) return;
  sound.unlock();
  if (G.phase === 'title') { startColdOpenFromTitle(); return; }
  if (G.phase === 'opening') { advanceOpeningBeat(); return; }
  if (G.inDialogue) { advanceDialogue(); return; }
  if (G.phase !== 'play' || G.transitioning || G.in3dMode) return;

  const c = clientToGameCoords(e.clientX, e.clientY);
  const hsList = getHotspots();
  const touchBonus = e.pointerType === 'touch' ? 14 : 0;

  if (G.interactiveCg) {
    let clicked = null; let bestD = 9999;
    for (const h of hsList) {
      const d = Math.hypot(c.vx - h.x, c.vy - h.y);
      if (d <= h.r + touchBonus && d < bestD) { bestD = d; clicked = h; }
    }
    if (clicked) triggerHotspot(clicked);
    return;
  }

  // Click directly on any hotspot (including unmarked hidden slot on Sharpener bench!)
  let clickedHs = null; let bestDist = 9999;
  for (const h of hsList) {
    const hitR = h.kind === 'hidden' ? (h.r + touchBonus * 0.8) : (Math.max(22, h.r * 0.9) + touchBonus);
    const d = Math.hypot(c.wx - h.x, c.wy - h.y);
    if (d <= hitR && d < bestDist) {
      // Prefer hidden groove when player clicks directly on it over nearby bench
      if (clickedHs && clickedHs.kind === 'hidden' && h.kind !== 'hidden' && bestDist < 16) continue;
      bestDist = d;
      clickedHs = h;
    }
  }
  if (clickedHs) {
    if (Math.abs(protagonist.st.x - clickedHs.x) <= Math.max(clickedHs.r, 42)) {
      protagonist.st.facing = clickedHs.x >= protagonist.st.x ? 1 : -1;
      triggerHotspot(clickedHs);
    } else {
      G.walkTarget = clickedHs;
      G.walkDestX = clamp(clickedHs.x, G.minX, G.maxX);
    }
    return;
  }

  G.walkTarget = null;
  const destX = clamp(c.wx, G.minX, G.maxX);
  if (Math.abs(destX - protagonist.st.x) > 8) {
    G.walkDestX = destX;
    pointerHoldDir = destX < protagonist.st.x ? -1 : 1;
  }
});

window.addEventListener('pointerup', () => { pointerHoldDir = 0; });
window.addEventListener('pointercancel', () => { pointerHoldDir = 0; });

// ============================================================================
// RESTRAINED SPATIAL MARKER RENDERER (◇ Core/Exit · Subtle dot Env · Hidden=none)
// ============================================================================
const S_PROP_LIVE = makeStyle({ z: Z.PROP - 0.022, occ: 0, shade: 'flat' });
const S_BULB_LIVE = makeStyle({ z: Z.PROP - 0.025, occ: 0, emis: 132, shade: 'flat' });
const S_DOZER_LIVE = makeStyle({ z: Z.WALL - 0.002, occ: 0, shade: 'flat' });

function drawHotspotMarkers(r, t) {
  if (G.inDialogue || G.transitioning || G.phase !== 'play' || G.in3dMode) return;
  const hsList = getHotspots();
  if (!hsList.length) return;

  const breath = 0.55 + 0.45 * Math.sin(t * 3.4);
  for (const h of hsList) {
    if (h.kind === 'hidden') continue; // Strictly invisible true-ending trigger!
    const isFocused = (activeHotspot && activeHotspot.id === h.id) || G.hoverId === h.id;
    const x = Math.round(h.x);
    const y = Math.round(h.y + (h.kind === 'env' ? 0 : Math.sin(t * 2.6 + h.x * 0.05) * 1.3));

    // Environment & easter-egg hotspots: ultra-discreet 2px dot unless hovered/near!
    if (h.kind === 'env' && !isFocused) {
      const a = h.seen ? 0.34 : 0.62;
      r.fx.rect(x - 2, y - 2, 4, 4, INK, a);
      r.fx.rect(x - 1, y - 1, 2, 2, h.seen ? STONE[4] : TILE[5], a);
      continue;
    }

    if (h.seen && !isFocused && h.kind !== 'cg_action' && h.kind !== 'exit') {
      r.fx.rect(x - 2, y - 2, 4, 4, INK, 0.7);
      r.fx.rect(x - 1, y - 1, 2, 2, STONE[4], 0.65);
      continue;
    }

    const rad = isFocused ? 5 : (h.kind === 'env' ? 3 : 4);
    r.fx.poly([x, y - rad - 2, x + rad + 2, y, x, y + rad + 2, x - rad - 2, y], INK, 0.78);
    const col = h.kind === 'exit' ? SKY[6] : (h.kind === 'env' ? TILE[5] : LAMP[4]);
    const alpha = isFocused ? 0.96 : (0.68 + breath * 0.25);

    r.fx.line(x, y - rad, x + rad, y, 1, col, alpha);
    r.fx.line(x + rad, y, x, y + rad, 1, col, alpha);
    r.fx.line(x, y + rad, x - rad, y, 1, col, alpha);
    r.fx.line(x - rad, y, x, y - rad, 1, col, alpha);
    r.fx.rect(x, y, 1, 1, TILE[6], alpha);

    if (isFocused) {
      const bk = 8; const ln = 3;
      r.fx.rect(x - bk, y - bk, ln, 1, TILE[6], 0.9);
      r.fx.rect(x - bk, y - bk, 1, ln, TILE[6], 0.9);
      r.fx.rect(x + bk - ln + 1, y - bk, ln, 1, TILE[6], 0.9);
      r.fx.rect(x + bk, y - bk, 1, ln, TILE[6], 0.9);
      r.fx.rect(x - bk, y + bk, ln, 1, TILE[6], 0.9);
      r.fx.rect(x - bk, y + bk - ln + 1, 1, ln, TILE[6], 0.9);
      r.fx.rect(x + bk - ln + 1, y + bk, ln, 1, TILE[6], 0.9);
      r.fx.rect(x + bk, y + bk - ln + 1, 1, ln, TILE[6], 0.9);
    }
  }
}

// Expose read-only inspection handle for automated QA verification
/** @type {any} */ (window).__game = {
  state: () => ({
    phase: G.phase,
    scene: G.scene,
    activeCg: G.activeCg,
    in3dMode: G.in3dMode,
    inPast: G.inPast,
    inDialogue: G.inDialogue,
    visitedOrder: [...G.visitedOrder],
    rookieVomited: G.rookieVomited,
    secrets: [...G.secrets],
    eggsFound: [...G.eggsFound],
    endingType: G.endingType,
    doorStage: { ...G.doorStage },
    doorOpened: { ...G.doorOpened },
    crowState: G.crowState,
    windowTorn: G.windowTorn,
    icePushed: G.icePushed,
    trashLidOpen: G.trashLidOpen,
    slopDumped: G.slopDumped,
    hotspotCount: getHotspots().length,
    warnOpen,
    notebookOpen,
    notebookCount: notebookEntries.length,
  }),
  getHotspots,
  triggerHotspot,
  trigger3dById: (id) => {
    const item = active3dPins.find((p) => p.def.id === id);
    if (item) trigger3dHotspot(item.def);
  },
  exit3d: exit3dTableau,
  finishPast: finishInvestigationToArchive,
  advance: () => handlePrimaryKey(),
  setDoorWait: (s) => { G.doorWaitTimer = s; },
  dismissWarning: dismissWarningScreen,
  setNotebookOpen,
  getNotebook: () => notebookEntries.map((e) => ({
    id: e.id, group: e.group, title: e.title, is3d: e.is3d,
    texts: [...e.texts], imgLen: e.img ? e.img.length : 0,
  })),
};

// ============================================================================
// MAIN PIXELCORE SCENE CONTROLLER
// ============================================================================
function createMainController(app) {
  appRef = app;

  const wind = createWind({ x: -10, gust: -14, seed: 5 });
  const snow = createParticles({ capacity: 80, seed: 12 });
  const SNOW_DEF = snow.define({ burst: 1, speed: [8, 16], life: [3.2, 5.5], colors: [ASH[4], TILE[6]], size: [1, 2] });
  const dust = createParticles({ capacity: 56, seed: 13 });
  const DUST_DEF = dust.define({ burst: 1, speed: [2, 6], life: [3.0, 6.0], colors: [TILE[5], ASH[4]], size: [1, 1] });
  const smoke = createParticles({ capacity: 48, seed: 14 });
  const SMOKE_DEF = smoke.define({ burst: 2, speed: [6, 14], life: [1.6, 3.0], colors: [COAL[1], COAL[2], STONE[2]], size: [2, 3] });

  let bloodDropY = 204;
  let lastCanvasTf = '';
  let lastHintText = '';
  const setHint = (text, show) => {
    const wantShow = Boolean(show) && Boolean(text);
    if (wantShow && text !== lastHintText) {
      lastHintText = text;
      hintEl.textContent = text;
    }
    if (wantShow !== hintEl.classList.contains('show')) {
      hintEl.classList.toggle('show', wantShow);
    }
  };

  const ctrl = {
    camera: { x: 0, y: 0 },

    enter() {
      ctrlRef = ctrl;
      // 2D Pixelcore world stays true-color; ONLY 3D corpse tableaux remain monochrome B&W by default!
      app.renderer?.setMonochrome?.(false);
      if (app.renderer && typeof app.renderer.end === 'function' && !app.renderer.__nbWrapped) {
        const origEnd = app.renderer.end.bind(app.renderer);
        app.renderer.end = () => {
          const out = origEnd();
          flushPending2dSnapshots();
          return out;
        };
        app.renderer.__nbWrapped = true;
      }
      if (warnStatusEl) warnStatusEl.textContent = '档案已就绪 · 轻触按钮或按空格继续';
      // Default stays on 'low' (initialized via rendererOptions) so Windows ANGLE/D3D11 FXC never freezes
      // compiling BFIX GI_CASCADE or rays=2 sun shaders at boot or on the 20s governor upgrade probe.
      const qParam = urlParams.get('q');
      if (qParam === 'low' || qParam === 'med' || qParam === 'high') {
        app.renderer?.setQuality?.(qParam);
      }
      stageUI.sync();
      requestAnimationFrame(stageUI.sync);

      if (PREVIEW_ID) {
        app.renderer?.preloadPalette('baihui');
        veilEl.classList.add('clear');
        if (PREVIEW_ID === 'warn_screen') {
          G.phase = 'title';
          applyVisualTarget('cg_title');
          return;
        }
        if (PREVIEW_ID === 'title_screen') {
          G.phase = 'title';
          applyVisualTarget('cg_title');
          return;
        }
        if (PREVIEW_ID === 'opening_stage') {
          titleEl.style.display = 'none';
          G.phase = 'opening';
          G.openingElapsed = 1.4;
          applyVisualTarget('cg_opening_fly');
          openStageEl.classList.add('show');
          openLineEl.classList.add('show');
          typewriter.start(openLineEl, SCRIPT.opening[0].text, {
            tense: SCRIPT.opening[0].tense ?? 0,
            instant: urlParams.get('live') !== '1',
            partial: urlParams.has('partial') ? Number(urlParams.get('partial')) : 1,
          });
          return;
        }
        if (PREVIEW_ID === 'end_cast') {
          titleEl.style.display = 'none';
          openStageEl.style.display = 'none';
          G.phase = 'ended';
          endEl.classList.add('instant', 'show');
          return;
        }
        titleEl.style.display = 'none';
        openStageEl.style.display = 'none';
        G.phase = 'play';
        if (urlParams.get('lit') === '1') { G.windowTorn = true; G.windowStage = 2; }
        if (urlParams.get('open') === '1') G.drawerOpen = true;
        if (urlParams.get('pushed') === '1') { G.icePushed = true; G.basinStage = 2; }
        if (urlParams.get('photos') === '1') G.photosShown = true;
        if (urlParams.get('dumped') === '1') { G.trashLidOpen = true; G.slopDumped = true; }

        if (CG_DEFS[PREVIEW_ID]) {
          if (CORPSE_CGS.has(PREVIEW_ID) && urlParams.get('hud') === '1') G.in3dMode = true;
          applyVisualTarget(PREVIEW_ID);
        } else {
          G.scene = PREVIEW_ID;
          const sw = SCENE_SIZES[PREVIEW_ID]?.[0] ?? W;
          const camParam = Number(urlParams.get('cam') ?? 0);
          G.camX = clamp(camParam, 0, Math.max(0, sw - W));
          ctrl.camera.x = G.camX;
          protagonist.reset(G.camX + 128, ROOM_GROUND, 1, PREVIEW_ID === 'trash' ? 'carry_full' : 'normal');
          if (PREVIEW_ID === 'archive') {
            G.archivePhase = 1;
            protagonist.reset(268, ROOM_GROUND, 1, 'normal');
            rookie.setMode('archive_stand', 84, ROOM_GROUND, 1);
          } else if (PREVIEW_ID === 'street_gate') {
            rookie.setMode('follow', G.camX + 86, ROOM_GROUND, 1);
          } else if (PREVIEW_ID === 'street_shops') {
            rookie.setMode('eat_snow', 214, ROOM_GROUND, 1);
          } else if (PREVIEW_ID === 'barber') {
            rookie.setMode('vomit', 74, ROOM_GROUND, 1);
          } else {
            rookie.setMode('hidden');
          }
          applyVisualTarget(null);
        }
        const subPreview = urlParams.get('sub');
        if (subPreview) {
          const sampleMap = {
            street_gate: SCRIPT.streetGateArrive[0],
            cg_corpse_zhou: { text: HOTSPOTS_3D.cg_corpse_zhou[0].clicks[1], tense: 2 },
            cg_corpse_li: SCRIPT.sharpener3dIntro[0],
            cg_corpse_chen: SCRIPT.coal3dIntro[0],
            archive: SCRIPT.archiveIntro[6],
            barber: SCRIPT.barberEnterPre[1],
          };
          const sample = sampleMap[PREVIEW_ID] || SCRIPT.barber3dIntro[0];
          subEl.classList.add('show');
          document.body.classList.add('sub-open');
          typewriter.start(subEl, sample.text, {
            tense: sample.tense ?? 0,
            instant: urlParams.get('live') !== '1',
            partial: urlParams.has('partial') ? Number(urlParams.get('partial')) : 1,
            onDone: () => dotEl.classList.add('show'),
          });
        }
        const hintPreview = urlParams.get('hint');
        if (hintPreview) {
          hintEl.textContent = hintPreview === '1' ? '检视' : hintPreview;
          hintEl.classList.add('show');
        }
        return;
      }

      // Standard boot
      app.renderer?.preloadPalette('baihui', { async: true });
      G.phase = 'title';
      applyVisualTarget('cg_title');
      setTimeout(() => veilEl.classList.add('clear'), 120);
      if (!warnOpen) schedulePrewarm();
    },

    update(dt) {
      stageUI.sync();

      // Advance pocket-watch 1-bit radial sweep overlay
      if (watchFx.active) {
        watchFx.elapsed += dt;
        const u = Math.min(1, watchFx.elapsed / watchFx.dur);
        if (!watchFx.swapped && u >= 0.5) {
          watchFx.swapped = true;
          watchFx.onMid?.();
          syncCameraForView();
        }
        drawPocketWatchFrame(u, watchFx.dir);
        if (u >= 1) {
          watchFx.active = false;
          watchCanvas?.classList.remove('active');
          G.transitioning = false;
          const done = watchFx.onDone;
          watchFx.onMid = null;
          watchFx.onDone = null;
          done?.();
        }
        return;
      }

      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) toastEl?.classList.remove('show');
      }

      if (tableau3d.isActive()) {
        const spinDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        tableau3d.step(dt, spinDir);
      }

      if (G.phase === 'opening') {
        G.openingElapsed += dt;
      }

      // Persistent Hold-B close investigation progress
      if (G.phase === 'play' && G.inPast && !G.inDialogue && !G.in3dMode && !G.transitioning) {
        const holding = G.holdBKey || G.holdBPtr;
        if (holding) {
          G.holdBTime += dt;
          const pct = Math.min(100, (G.holdBTime / 0.85) * 100);
          if (holdBFill) holdBFill.style.width = `${pct.toFixed(1)}%`;
          if (G.holdBTime >= 0.85) {
            finishInvestigationToArchive();
            return;
          }
        } else if (G.holdBTime > 0) {
          G.holdBTime = Math.max(0, G.holdBTime - dt * 2.5);
          if (holdBFill) holdBFill.style.width = `${((G.holdBTime / 0.85) * 100).toFixed(1)}%`;
        }
      }

      // Screen FX transform (write only on change!)
      let nextTf = '';
      if (G.nauseaTimer > 0) {
        G.nauseaTimer -= dt;
        if (G.nauseaTimer <= 0) vigEl.classList.remove('nausea');
      }
      if (G.shakeTimer > 0) {
        G.shakeTimer -= dt;
        nextTf = `translate(${((Math.random() - 0.5) * 2 * G.shakeAmp).toFixed(1)}px, ${((Math.random() - 0.5) * 2 * G.shakeAmp).toFixed(1)}px)`;
      } else if ((G.scene === 'trash' || G.scene === 'street_gate') && !G.activeCg) {
        const ox = Math.sin(performance.now() * 0.045) * 0.55;
        const oy = Math.cos(performance.now() * 0.065) * 0.4;
        nextTf = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
      } else if (G.nauseaTimer > 0) {
        nextTf = `translate(${(Math.sin(performance.now() * 0.004) * 1.8).toFixed(1)}px, 0px)`;
      }
      if (nextTf !== lastCanvasTf) {
        lastCanvasTf = nextTf;
        canvas.style.transform = nextTf;
      }

      // Ending walk-away sequence
      if (G.phase === 'ending_walk') {
        G.endingWalkTimer -= dt;
        protagonist.st.vx = protagonist.st.x > 78 ? -30 : 0;
        protagonist.st.x = Math.max(76, protagonist.st.x + protagonist.st.vx * dt);
        protagonist.update(dt, { outdoors: true, windX: -8 });
        if (G.endingWalkTimer <= 0) G.phase = 'ended';
        return;
      }

      if (G.phase !== 'play') return;

      // Ambient foley & dynamic props
      if (G.scene === 'street_shops' && !G.activeCg) {
        G.poleTimer -= dt;
        if (G.poleTimer <= 0) {
          G.poleTimer = 4.2;
          sound.play('barber_pole');
        }
      }
      if (G.scene === 'coal' && !G.activeCg) {
        bloodDropY += dt * 34;
        if (bloodDropY >= ROOM_GROUND - 1) {
          bloodDropY = 208;
          sound.play('blood_drip');
        }
        G.bulbBoost = Math.max(0, G.bulbBoost - dt * 0.35);
      }
      if (G.scene === 'street_gate' && !G.activeCg) {
        G.sparkTimer -= dt;
        if (G.sparkTimer <= 0) G.sparkTimer = 1.4 + Math.random() * 2.2;
      }
      if (G.scene === 'backyard' && G.crowState === 'flying') {
        G.crowX += dt * 92;
        G.crowY -= dt * 38;
        if (G.crowX > SCENE_SIZES.backyard[0] + 40 || G.crowY < -24) {
          G.crowState = 'gone';
        }
      }

      // Fade outdoor snow footprints gently
      for (let i = G.footprints.length - 1; i >= 0; i--) {
        G.footprints[i].age += dt;
        if (G.footprints[i].age > 8.5) G.footprints.splice(i, 1);
      }

      const isOutdoor = G.scene === 'street_gate' || G.scene === 'street_shops' || G.scene === 'backyard' || G.scene === 'trash';
      const sw = SCENE_SIZES[G.scene]?.[0] ?? W;

      if (isOutdoor && !G.activeCg && Math.random() < dt * 8) {
        snow.burst(SNOW_DEF, G.camX + Math.random() * W, 2);
      }
      snow.update(dt);

      if (G.scene === 'street_gate' && !G.activeCg && Math.random() < dt * 7) {
        smoke.burst(SMOKE_DEF, 186, 126);
      }
      if (G.scene === 'trash' && !G.activeCg) {
        G.dozerX = 216 + Math.sin(performance.now() * 0.0004) * 28;
        if (Math.random() < dt * 9) smoke.burst(SMOKE_DEF, G.dozerX + 38, 148);
      }
      smoke.update(dt);

      if (G.scene === 'sharpener' && G.windowTorn && !G.activeCg && Math.random() < dt * 11) {
        dust.burst(DUST_DEF, 96 + Math.random() * 175, 84 + Math.random() * 118);
      }
      dust.update(dt);

      if (G.scene === 'archive') {
        interrogator.update(dt);
        if (G.archivePhase === 0) {
          rookie.update(dt, 120, false);
          return;
        }
      }

      if (G.activeCg) {
        if (G.in3dMode) { setHint('', false); return; }
        const hsList = getHotspots();
        let hov = null;
        for (const h of hsList) {
          if (Math.hypot(G.mouseViewX - h.x, G.mouseViewY - h.y) <= h.r) { hov = h; break; }
        }
        G.hoverId = hov ? hov.id : null;
        setHint(hov && !G.inDialogue ? hov.label : '', Boolean(hov && !G.inDialogue));
        return;
      }

      // 25-second stuck reminder after knocking once on an unopened door (user decision A1!)
      if (!PREVIEW_ID && G.scene === 'street_shops' && !G.inDialogue && G.lastKnockedDoor && !G.doorOpened[G.lastKnockedDoor] && !G.doorWaitHintShown && !G.rookieVomited) {
        G.doorWaitTimer += dt;
        if (G.doorWaitTimer >= 25.0) {
          G.doorWaitHintShown = true;
          playDialogue(SCRIPT.doorWaitHint);
          return;
        }
      }

      if (G.inDialogue || G.transitioning || warnOpen || notebookOpen) {
        protagonist.st.vx = 0;
        protagonist.update(dt, { outdoors: isOutdoor, windX: -10 });
        if (G.scene !== 'archive') rookie.update(dt, protagonist.st.x, isOutdoor);
        else rookie.update(dt, 120, false);
        setHint('', false);
        return;
      }

      let dir = 0;
      if (keys.left) dir -= 1;
      if (keys.right) dir += 1;
      if (dir === 0 && pointerHoldDir !== 0) dir = pointerHoldDir;

      if (dir === 0 && G.walkDestX !== null) {
        const dx = G.walkDestX - protagonist.st.x;
        const stopTol = G.walkTarget ? Math.min(28, Math.max(14, G.walkTarget.r * 0.7)) : 4;
        if (Math.abs(dx) <= stopTol) {
          G.walkDestX = null;
          if (G.walkTarget) {
            const targetHs = G.walkTarget;
            G.walkTarget = null;
            protagonist.st.vx = 0;
            protagonist.st.facing = targetHs.x >= protagonist.st.x ? 1 : -1;
            triggerHotspot(targetHs);
            return;
          }
        } else {
          dir = Math.sign(dx);
        }
      }

      const SPEED = 58;
      protagonist.st.vx += (dir * SPEED - protagonist.st.vx) * Math.min(1, dt * 11);
      if (Math.abs(protagonist.st.vx) < 1 && dir === 0) protagonist.st.vx = 0;
      protagonist.st.x = clamp(protagonist.st.x + protagonist.st.vx * dt, G.minX, G.maxX);
      if (dir !== 0) protagonist.st.facing = dir;

      // Record snow footprints outdoors
      if (isOutdoor && Math.abs(protagonist.st.x - G.lastPrintX) >= 13) {
        G.lastPrintX = protagonist.st.x;
        G.footprints.push({ x: Math.round(protagonist.st.x), age: 0, scene: G.scene });
        if (G.footprints.length > 28) G.footprints.shift();
      }

      // Check walking away from a knocked-but-unopened door -> verbatim leave toast!
      if (!PREVIEW_ID && G.scene === 'street_shops' && G.lastKnockedDoor && !G.doorOpened[G.lastKnockedDoor]) {
        if (Math.abs(protagonist.st.x - G.lastKnockedX) > 105 && !G.doorLeaveNoted.has(G.lastKnockedDoor)) {
          G.doorLeaveNoted.add(G.lastKnockedDoor);
          showToast(DOOR_TEXTS[G.lastKnockedDoor].leave, 2.8);
        }
      }

      // Smooth scrolling camera (always pinned to x=0 while displaying a 480×270 2D CG!)
      if (!PREVIEW_ID) {
        const targetCam = sw > W ? clamp(protagonist.st.x - W * 0.45, 0, sw - W) : 0;
        G.camX += (targetCam - G.camX) * Math.min(1, dt * 8);
        syncCameraForView();
      }

      protagonist.update(dt, { outdoors: isOutdoor, windX: wind.at(protagonist.st.x, ROOM_GROUND) * -10 });
      if (G.scene !== 'archive') rookie.update(dt, protagonist.st.x, isOutdoor);
      else rookie.update(dt, 120, false);

      if (Math.abs(protagonist.st.vx) > 8) {
        G.stepTimer += dt;
        if (G.stepTimer >= 0.34) {
          G.stepTimer = 0;
          sound.step(!isOutdoor);
        }
      } else {
        G.stepTimer = 0.17;
      }

      // Mid-street story trigger + wristwatch CG (once)
      if (!PREVIEW_ID && G.scene === 'street_gate' && !G.gateMidDone && protagonist.st.x >= 530) {
        G.gateMidDone = true;
        playDialogue(SCRIPT.streetGateMid, () => setCgSmooth(null));
        return;
      }

      // Nearest + Hovered Hotspot detection (hidden unmarked triggers never show prompt!)
      const hsList = getHotspots();
      let nearHs = null; let bestNear = 9999;
      let hovHs = null;
      for (const h of hsList) {
        if (h.kind === 'hidden') continue;
        const dx = Math.abs(protagonist.st.x - h.x);
        if (dx <= h.r && dx < bestNear) { bestNear = dx; nearHs = h; }
        if (Math.hypot(G.mouseWorldX - h.x, G.mouseWorldY - h.y) <= Math.max(22, h.r * 0.85)) {
          hovHs = h;
        }
      }
      activeHotspot = nearHs;
      G.hoverId = hovHs ? hovHs.id : null;

      const shown = hovHs || nearHs;
      setHint(shown ? shown.label : '', Boolean(shown));
    },

    skipRender: () => tableau3d.isActive() || (warnOpen && PREVIEW_ID !== 'warn_screen'),

    render(r) {
      const t = r.time;
      const t20 = Math.floor(t * 20) * 0.05;
      const b = r.batch;

      if (G.activeCg && CG_DEFS[G.activeCg]) {
        if (tableau3d.isReady()) return;
        CG_DEFS[G.activeCg].render?.(r, t, G);
        if (G.interactiveCg === G.activeCg) drawHotspotMarkers(r, t);
        return;
      }

      // Outdoor fresh snow footprints
      for (const fp of G.footprints) {
        if (fp.scene !== G.scene) continue;
        const a = Math.max(0, 1 - fp.age / 8.5) * 0.5;
        r.fx.rect(fp.x - 2, ROOM_GROUND + 1, 5, 2, COAL[0], a);
      }

      // ---- 1. ARCHIVE ----
      if (G.scene === 'archive') {
        const flicker = Math.sin(t20 * 23) > 0.96 ? 0.74 : 1.0;
        r.addLight({ x: 274, y: 42, color: LIN_FLUOR5, intensity: 1.12 * flicker, radius: 260, soft: true, kind: 'point' });
        interrogator.draw(r);
        rookie.draw(r);
        if (G.photosShown) {
          b.style(S_PROP_LIVE);
          for (let i = 0; i < 3; i++) {
            const px = 248 + i * 20;
            b.rect(px, 162, 15, 5, TILE[6]);
            b.rect(px + 2, 163, 11, 3, COAL[2]);
            b.rect(px + 5, 163, 4, 2, BLOOD[3]);
          }
        }
        if (G.archivePhase === 1) {
          // Subtle brass pocket-watch glint on desk
          const gA = 0.55 + 0.4 * Math.sin(t20 * 4.5);
          b.style(S_BULB_LIVE);
          b.rect(294, 160, 5, 4, LAMP[4]);
          r.fx.rect(295, 159, 2, 1, TILE[6], gA);
          protagonist.draw(r, ctrl.camera.x);
          drawHotspotMarkers(r, t);
        }
        if (G.stamped) {
          b.style(S_PROP_LIVE);
          b.rect(210, 163, 7, 4, BLOOD[5]);
        }
        return;
      }

      // ---- 2A. STREET GATE ----
      if (G.scene === 'street_gate') {
        for (const vx of [348, 438, 528]) {
          r.addLight({ x: vx, y: 206, color: LIN_LAMP3, intensity: 0.42, radius: 48, soft: true, kind: 'point' });
        }
        // Electric wire sparks at x=642, y=126
        if (G.sparkTimer < 0.16) {
          b.style(S_BULB_LIVE);
          b.rect(641, 125, 3, 3, TILE[6]);
          r.fx.rect(637 + ((t20 * 40) | 0) % 9, 128 + ((t20 * 60) | 0) % 8, 2, 2, LAMP[4], 0.9);
          r.fx.rect(639 + ((t20 * 55) | 0) % 7, 132 + ((t20 * 45) | 0) % 9, 1, 2, TILE[6], 0.85);
          r.addLight({ x: 642, y: 126, color: LIN_SPARK, intensity: 0.72, radius: 52, soft: true, kind: 'point' });
        }
        smoke.draw((x, y, size, color, alpha) => r.fx.rect(x | 0, (y - 12) | 0, size, size, color, alpha * 0.55));
        snow.draw((x, y, size, color, alpha) => r.fx.rect(x | 0, y | 0, size, size, color, alpha));
      }

      // ---- 2B. STREET SHOPS ----
      if (G.scene === 'street_shops') {
        const brownout = (Math.sin(t20 * 16) > 0.86 || Math.sin(t20 * 6.7) < -0.8) ? 0.34 : 0.96;
        const phase = Math.floor(t20 * 3.5) % 6;
        b.style(S_BULB_LIVE);
        for (let py = 146; py < 180; py += 6) {
          const isRed = ((py + phase * 2) % 12) < 6;
          b.rect(184, py, 8, 3, isRed ? BARBER_RED[3] : BARBER_BLUE[3]);
        }
        const redPhase = Math.sin(t20 * 2.2) >= 0;
        const poleCol = redPhase ? BARBER_RED[3] : BARBER_BLUE[3];
        r.addLight({
          x: 188, y: 164,
          color: redPhase ? LIN_BRED3 : LIN_BBLUE3,
          intensity: 1.06 * brownout, radius: 98, soft: true, kind: 'point',
        });
        // Wet slush reflection streak under barber pole
        r.fx.streak(188, ROOM_GROUND + 3, 28, 6, poleCol, 0.36 * brownout, 3, Math.floor(t20 * 4));
        // Dark interior cue if sharpener window torn
        if (G.windowTorn) {
          b.style(S_PROP_LIVE);
          b.rect(522, 148, 34, 28, COAL[1]);
        }
        snow.draw((x, y, size, color, alpha) => r.fx.rect(x | 0, y | 0, size, size, color, alpha));
      }

      // ---- 3. BARBER ----
      if (G.scene === 'barber') {
        const cycle = (t20 * 0.58) % 1;
        const isRed = cycle < 0.66;
        const brownout = (Math.sin(t20 * 22.3) > 0.79 && Math.sin(t20 * 8.9) > 0.05) ? 0.16 : 1.0;
        const surge = (isRed && Math.sin(t20 * 35.7) > 0.85) ? 1.32 : 1.0;
        const sweep = 0.5 + 0.5 * Math.sin(t20 * 1.9);
        const lx = Math.round(92 + sweep * 290);
        r.addLight({
          x: lx, y: 124,
          color: isRed ? LIN_BRED3 : LIN_BBLUE3,
          intensity: (isRed ? 1.24 : 0.92) * brownout * surge,
          radius: 230, soft: true, kind: 'point',
        });
        r.addLight({ x: 70, y: 152, color: LIN_SKY5, intensity: 0.42, radius: 120, soft: true, kind: 'point' });
        // Live protagonist faint silhouette reflection inside cracked mercury mirror (x: 132..200, y: 92..144)
        const px = Math.round(protagonist.st.x);
        if (px >= 122 && px <= 212) {
          const rx = clamp(px, 138, 194);
          r.fx.rect(rx - 4, 114, 8, 9, COAL[1], 0.32);
          r.fx.rect(rx - 6, 123, 12, 20, COAL[0], 0.28);
        }
        if (isRed && brownout > 0.5) {
          const pulse = (0.28 + 0.36 * Math.sin((cycle / 0.66) * Math.PI)) * surge;
          r.fx.style({ blend: 'add', gain: 1.4 });
          r.fx.glow(378, 202, 74, BARBER_RED[3], pulse * 0.48, 1.85);
          r.fx.style({ blend: 'alpha', gain: 1 });
        }
        if (G.vomitRoom === 'barber') {
          b.style(S_PROP_LIVE);
          b.rect(74, ROOM_GROUND - 3, 14, 3, SLOP[3]);
          b.rect(78, ROOM_GROUND - 1, 9, 2, SLOP[2]);
        }
        if (G.drawerOpen) {
          b.style(S_PROP_LIVE);
          b.rect(188, 168, 36, 11, WOOD[2]);
          b.rect(192, 171, 28, 6, BLOOD[1]);
        }
      }

      // ---- 4. SHARPENER ----
      if (G.scene === 'sharpener') {
        b.style(S_PROP_LIVE);
        const basinX = G.icePushed ? 180 : 192;
        b.rect(basinX, 179, 22, 11, WOOD[2]);
        b.rect(basinX + 2, 180, 18, 4, G.icePushed ? TILE[6] : TILE[4]);

        if (!G.windowTorn) {
          b.rect(76, 82, 38, 64, PAPER[2]);
          b.rect(79, 94, 32, 2, PAPER[1]);
          b.rect(79, 120, 32, 2, PAPER[1]);
          // Subtle daylight hairline leaks around glued newspaper edges
          r.fx.rect(76, 82, 1, 64, TILE[6], 0.52);
          r.fx.rect(113, 86, 1, 56, TILE[6], 0.42);
          r.addLight({ x: 95, y: 114, color: LIN_SKY5, intensity: 0.36, radius: 60, soft: true, kind: 'point' });
        } else {
          r.addLight({ x: 142, y: 126, color: LIN_SHARP_WIN, intensity: 1.28, radius: 190, soft: true, kind: 'point' });
          r.addLight({ x: 338, y: 186, color: LIN_SHARP_FILL, intensity: 0.68, radius: 135, soft: true, kind: 'point' });
          r.fx.band(82, 92, 344, 222, 28, 78, TILE[5], 0.055);
          dust.draw((x, y, size, color, alpha) => r.fx.rect(x | 0, y | 0, size, size, color, alpha * 0.72));
          if (G.icePushed) {
            r.addLight({ x: 256, y: 110, color: LIN_SHARP_ICE, intensity: 1.24, radius: 150, soft: true, kind: 'point' });
            r.fx.band(basinX + 11, 181, 256, 108, 16, 118, TILE[6], 0.052);
          }
        }
        if (G.vomitRoom === 'sharpener') {
          b.style(S_PROP_LIVE);
          b.rect(82, ROOM_GROUND - 3, 14, 3, SLOP[3]);
        }
      }

      // ---- 5. COAL ----
      if (G.scene === 'coal') {
        const amp = 24 + G.bulbBoost * 24;
        const swing = Math.sin(t20 * (2.1 + G.bulbBoost * 0.7)) * amp;
        const bx = Math.round(256 + swing);
        const by = Math.round(74 + Math.abs(swing) * 0.14);
        b.style(S_PROP_LIVE);
        b.line(256, 32, bx, by, 1, INK);
        b.style(S_BULB_LIVE);
        b.rect(bx - 2, by, 5, 5, LAMP[4]);
        r.addLight({ x: bx, y: by + 4, color: LIN_LAMP3, intensity: 1.44, radius: 235, soft: true, kind: 'point' });
        b.style(S_PROP_LIVE);
        b.rect(318, Math.round(bloodDropY), 2, 3, BLOOD[4]);
        if (G.vomitRoom === 'coal') {
          b.rect(74, ROOM_GROUND - 3, 14, 3, SLOP[3]);
        }
      }

      // ---- 6. BACKYARD ----
      if (G.scene === 'backyard') {
        // Rusty Lake crow on wall + black cube coal cinder!
        if (G.crowState === 'perched') {
          b.style(S_PROP_LIVE);
          const tilt = Math.sin(t20 * 1.4) > 0.85 ? 1 : 0;
          b.rect(559, 128, 10, 6, INK);
          b.rect(565, 123 + tilt, 5, 5, INK);
          b.rect(570, 125 + tilt, 3, 2, STONE[4]); // beak
          if (Math.sin(t20 * 0.9) > -0.92) b.rect(568, 124 + tilt, 1, 1, TILE[6]); // glinting eye
          b.rect(556, 132, 4, 3, INK); // tail
        } else if (G.crowState === 'flying') {
          b.style(S_PROP_LIVE);
          const cx = Math.round(G.crowX);
          const cy = Math.round(G.crowY);
          const flap = Math.sin(t * 16) > 0 ? -4 : 4;
          b.rect(cx - 4, cy, 9, 4, INK);
          b.line(cx - 8, cy + flap, cx, cy + 1, 2, INK);
          b.line(cx + 9, cy + flap, cx + 2, cy + 1, 2, INK);
        }
        if (G.crowCubeDropped) {
          // Iconic Rusty Lake tiny black cube coal cinder on snow below wall!
          b.style(S_PROP_LIVE);
          b.rect(562, ROOM_GROUND - 5, 6, 6, INK);
          b.rect(563, ROOM_GROUND - 4, 2, 1, STONE[4]);
        }
        snow.draw((x, y, size, color, alpha) => r.fx.rect(x | 0, y | 0, size, size, color, alpha));
      }

      // ---- 7. TRASH ----
      if (G.scene === 'trash') {
        const dzX = Math.round(G.dozerX);
        b.style(S_DOZER_LIVE);
        b.rect(dzX - 1, 165, 58, 38, INK);
        b.rect(dzX, 166, 56, 36, BULLDOZER[2]);
        b.rect(dzX + 7, 143, 36, 25, INK);
        b.rect(dzX + 8, 144, 34, 23, BULLDOZER[1]);
        b.rect(dzX + 12, 148, 24, 13, COAL[0]); // cab dark glass for crisp B&W read
        b.rect(dzX + 46, 145, 4, 21, COAL[0]);  // exhaust chimney
        b.rect(dzX + 56, 176, 15, 30, INK);
        b.rect(dzX + 57, 177, 13, 28, STEEL[3]);
        b.rect(dzX - 4, 199, 68, 19, COAL[0]);
        for (let wx = 4; wx <= 52; wx += 12) b.rect(dzX + wx, 205, 6, 6, STONE[3]);
        smoke.draw((x, y, size, color, alpha) => r.fx.rect(x | 0, (y - 16) | 0, size, size, color, alpha * 0.58));

        b.style(S_PROP_LIVE);
        if (!G.trashLidOpen && !G.slopDumped) {
          b.rect(498, 130, 100, 6, STEEL[3]);
          b.rect(538, 124, 20, 6, STEEL[2]);
        } else if (G.trashLidOpen && !G.slopDumped) {
          b.rect(598, 146, 8, 82, STEEL[2]);
          b.rect(504, 136, 88, 10, SLOP[2]);
          b.rect(514, 138, 24, 5, SLOP[3]);
        } else {
          b.rect(598, 146, 8, 82, STEEL[2]);
          b.rect(518, 136, 18, 8, STONE[3]);
          b.rect(518, 136, 6, 4, BLOOD[3]);
          b.rect(542, 130, 20, 16, COAL[2]);
          b.rect(566, 139, 14, 4, COAL[0]);
          b.rect(564, 138, 10, 5, SLOP[3]);
        }
        snow.draw((x, y, size, color, alpha) => r.fx.rect(x | 0, y | 0, size, size, color, alpha));
      }

      rookie.draw(r);
      protagonist.draw(r, ctrl.camera.x);
      drawHotspotMarkers(r, t);
    },
  };

  return ctrl;
}

const app = await createApp({
  canvas,
  width: W,
  height: H,
  seed: 108,
  rendererOptions: { quality: 'low', nopasses: 'shafts' },
  scenes: { main: createMainController },
  initial: 'main',
});
app.start();
