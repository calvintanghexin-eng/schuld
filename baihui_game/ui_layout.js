// @ts-check
// Modular responsive stage layout & crimson horror overlay controller for 《送终 · The Last Trade》
// Syncs CSS --stage-x/y/w/h custom properties and portrait/compact-landscape classes to
// the exact rendered 16:9 WebGL2 canvas rect, and drives corpse reveal red strobe effects.

export const CORPSE_CGS = new Set(['cg_corpse_zhou', 'cg_corpse_li', 'cg_corpse_chen']);

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   redStrobeEl: HTMLElement | null,
 *   width: number,
 *   height: number,
 *   getLayout: () => any,
 *   onShake?: (duration: number, amp: number) => void,
 * }} opts
 */
export function createStageUI({ canvas, redStrobeEl, width, height, getLayout, onShake }) {
  let lastLayoutSig = '';
  let lastWinSig = '';

  function sync(force = false) {
    const L = getLayout();
    const winSig = `${window.innerWidth}|${window.innerHeight}|${canvas.width}|${canvas.height}|${L ? `${L.x}|${L.y}|${L.w}|${L.h}|${L.canvasW}|${L.canvasH}` : '0'}`;
    if (!force && winSig === lastWinSig && lastLayoutSig) return;
    lastWinSig = winSig;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    let x = 0, y = 0, w = rect.width, h = rect.height;
    if (L && L.canvasW > 0 && L.canvasH > 0 && canvas.width > 0 && canvas.height > 0) {
      const sx = rect.width / canvas.width;
      const sy = rect.height / canvas.height;
      x = L.x * sx;
      y = L.y * sy;
      w = L.w * sx;
      h = L.h * sy;
    } else {
      // Immediate pre-frame fallback matching present.js math so frame 0 has zero layout jump
      const fit = Math.min(rect.width / width, rect.height / height);
      w = width * fit;
      h = height * fit;
      x = (rect.width - w) * 0.5;
      y = rect.height > rect.width * 1.15 ? (rect.height - h) * 0.36 : (rect.height - h) * 0.5;
    }
    const portrait = rect.height > rect.width * 1.08;
    const compactLandscape = !portrait && (rect.height <= 500 || h <= 420);
    const sig = `${x.toFixed(1)}|${y.toFixed(1)}|${w.toFixed(1)}|${h.toFixed(1)}|${portrait ? 1 : 0}|${compactLandscape ? 1 : 0}`;
    if (sig === lastLayoutSig) return;
    lastLayoutSig = sig;
    const root = document.documentElement.style;
    root.setProperty('--stage-x', `${x.toFixed(2)}px`);
    root.setProperty('--stage-y', `${y.toFixed(2)}px`);
    root.setProperty('--stage-w', `${w.toFixed(2)}px`);
    root.setProperty('--stage-h', `${h.toFixed(2)}px`);
    document.body.classList.toggle('portrait', portrait);
    document.body.classList.toggle('compact-landscape', compactLandscape);
  }

  function triggerCorpseRedStrobe(withShake = true) {
    if (!redStrobeEl) return;
    redStrobeEl.classList.remove('shock');
    // Force reflow so consecutive corpse cuts cleanly re-fire the classic crimson strobe
    void redStrobeEl.offsetWidth;
    redStrobeEl.classList.add('shock');
    if (withShake && onShake) onShake(0.28, 3.0);
  }

  function applyCorpseClasses(cgId) {
    const isCorpseCg = !!(cgId && CORPSE_CGS.has(cgId));
    document.body.classList.toggle('corpse-cg', isCorpseCg);
    document.body.classList.toggle('corpse-zhou', cgId === 'cg_corpse_zhou');
    document.body.classList.toggle('corpse-li', cgId === 'cg_corpse_li');
    document.body.classList.toggle('corpse-chen', cgId === 'cg_corpse_chen');
    return isCorpseCg;
  }

  window.addEventListener('resize', () => {
    lastLayoutSig = '';
    sync();
    requestAnimationFrame(sync);
  });
  window.addEventListener('orientationchange', () => {
    lastLayoutSig = '';
    setTimeout(sync, 60);
    setTimeout(sync, 260);
  });
  sync();

  return { sync, triggerCorpseRedStrobe, applyCorpseClasses };
}
