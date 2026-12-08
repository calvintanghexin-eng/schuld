// @ts-check
// Modular zero-reflow literary per-character typewriter engine for 《送终 · The Last Trade》
// Features:
//   - Pre-laid-out per-character spans (0px horizontal/vertical reflow while typing)
//   - CJK kinsoku punctuation grouping (避头尾规则: prevents orphan 。，！？」 at line starts)
//   - 3-tier suspense pacing (normal / tense-1 slow + light shiver / tense-2 dread slow + micro-tremor)
//   - Race-free startDelay & click/Space instant-finish-first ergonomics

import { clamp } from './engine/pixelcore.js';

const CJK_NO_START = new Set(['，', '。', '、', '！', '？', '：', '；', '」', '』', '）', '》', '…', '—']);
const CJK_NO_END = new Set(['「', '『', '（', '《']);

/**
 * Create a reusable typewriter controller bound to the game's procedural soundscape.
 * @param {{ tick?: (tense?: number) => void }} sound
 */
export function createTypewriterController(sound) {
  const st = {
    active: false,
    timer: /** @type {number | null} */ (null),
    /** @type {HTMLElement[]} */
    nodes: [],
    /** @type {number[]} */
    delays: [],
    /** @type {number[]} */
    tenseAt: [],
    idx: 0,
    onComplete: /** @type {(() => void) | null} */ (null),
  };

  function stop() {
    if (st.timer !== null) {
      clearTimeout(st.timer);
      st.timer = null;
    }
    st.active = false;
    st.nodes = [];
    st.delays = [];
    st.tenseAt = [];
    st.idx = 0;
    st.onComplete = null;
  }

  function finish() {
    if (!st.active) return false;
    if (st.timer !== null) {
      clearTimeout(st.timer);
      st.timer = null;
    }
    for (let i = st.idx; i < st.nodes.length; i++) {
      st.nodes[i].classList.add('on');
    }
    st.idx = st.nodes.length;
    st.active = false;
    const cb = st.onComplete;
    st.onComplete = null;
    if (cb) cb();
    return true;
  }

  /**
   * @param {HTMLElement} el
   * @param {string} text
   * @param {{ tense?: number, baseMs?: number, startDelay?: number, instant?: boolean, partial?: number, onDone?: () => void }} [opts]
   */
  function start(el, text, opts = {}) {
    stop();
    const tense = opts.tense ?? 0;
    const instant = !!opts.instant;
    const partial = opts.partial ?? 1;
    const escalateIdx = tense >= 2 ? text.indexOf('——\n——') : -1;

    el.classList.toggle('tense-1', tense === 1);
    el.classList.toggle('tense-2', tense >= 2);
    el.textContent = '';

    /** @type {HTMLElement[]} */
    const nodes = [];
    /** @type {number[]} */
    const delays = [];
    /** @type {number[]} */
    const tenseAt = [];

    const frag = document.createDocumentFragment();
    const lines = text.split('\n');
    let globalOffset = 0;
    let seq = 0;

    for (let li = 0; li < lines.length; li++) {
      if (li > 0) {
        frag.appendChild(document.createElement('br'));
        globalOffset += 1;
      }
      const chars = Array.from(lines[li]);
      let ci = 0;
      while (ci < chars.length) {
        const grpStart = ci;
        while (ci < chars.length && CJK_NO_END.has(chars[ci])) ci++;
        if (ci < chars.length) ci++;
        while (ci < chars.length && CJK_NO_START.has(chars[ci])) ci++;

        const useGroup = (ci - grpStart) > 1;
        const host = useGroup ? document.createElement('span') : frag;
        if (useGroup) {
          /** @type {HTMLElement} */ (host).className = 'ch-grp';
          frag.appendChild(host);
        }

        for (let k = grpStart; k < ci; k++) {
          const ch = chars[k];
          const pos = globalOffset + k;
          const localTense = (escalateIdx >= 0 && pos < escalateIdx)
            ? 1
            : (opts.baseMs && tense === 1 && li === 0 && lines.length > 1 ? 0 : tense);

          const outer = document.createElement('span');
          outer.className = ch === ' ' ? 'ch sp' : 'ch';

          if (localTense > 0 && ch.trim().length > 0) {
            const inner = document.createElement('span');
            inner.className = localTense >= 2 ? 'ch-t t2' : 'ch-t t1';
            // Deterministic per-character phase & cadence stagger so characters tremble organically
            const dur = (localTense >= 2 ? 0.145 : 0.205) + ((seq * 37) % 7) * 0.011;
            const del = -(((seq * 73 + k * 19) % 41) * 0.01);
            inner.style.setProperty('--td', `${dur.toFixed(3)}s`);
            inner.style.setProperty('--tl', `${del.toFixed(2)}s`);
            inner.textContent = ch;
            outer.appendChild(inner);
          } else {
            outer.textContent = ch;
          }

          host.appendChild(outer);
          nodes.push(outer);
          tenseAt.push(localTense);

          let stepMs = opts.baseMs
            ? (localTense >= 1 ? opts.baseMs * 1.25 : opts.baseMs)
            : (localTense >= 2 ? 96 : (localTense === 1 ? 66 : 36));
          if (ch === '、' || ch === ',') stepMs += localTense >= 2 ? 130 : 75;
          else if (ch === '，' || ch === '；' || ch === '：') stepMs += localTense >= 2 ? 210 : (localTense === 1 ? 155 : 120);
          else if (ch === '。' || ch === '？' || ch === '！') stepMs += localTense >= 2 ? 300 : (localTense === 1 ? 235 : 195);
          else if (ch === '—' || ch === '…') stepMs += localTense >= 2 ? 160 : 105;
          if (k === chars.length - 1 && li < lines.length - 1) {
            stepMs += localTense >= 2 ? 320 : (localTense === 1 ? 240 : 190);
          }
          delays.push(stepMs);
          seq++;
        }
      }
      globalOffset += chars.length;
    }

    el.appendChild(frag);

    if (instant) {
      const showCount = Math.max(1, Math.round(nodes.length * clamp(partial, 0, 1)));
      for (let i = 0; i < showCount; i++) nodes[i].classList.add('on');
      if (opts.onDone && showCount >= nodes.length) opts.onDone();
      return;
    }

    st.active = true;
    st.nodes = nodes;
    st.delays = delays;
    st.tenseAt = tenseAt;
    st.idx = 0;
    st.onComplete = opts.onDone || null;

    const step = () => {
      if (!st.active) return;
      if (st.idx >= st.nodes.length) {
        st.active = false;
        st.timer = null;
        const cb = st.onComplete;
        st.onComplete = null;
        if (cb) cb();
        return;
      }
      const i = st.idx++;
      const node = st.nodes[i];
      node.classList.add('on');
      const lt = st.tenseAt[i];
      const ch = node.textContent || '';
      if (ch.trim() && !CJK_NO_START.has(ch) && (lt >= 2 || (i & 1) === 0)) {
        sound.tick?.(lt);
      }
      if (st.idx >= st.nodes.length) {
        st.timer = window.setTimeout(() => {
          st.active = false;
          st.timer = null;
          const cb = st.onComplete;
          st.onComplete = null;
          if (cb) cb();
        }, 90);
      } else {
        st.timer = window.setTimeout(step, st.delays[i]);
      }
    };
    st.timer = window.setTimeout(step, opts.startDelay ?? 30);
  }

  return {
    start,
    finish,
    stop,
    isActive: () => st.active,
  };
}
