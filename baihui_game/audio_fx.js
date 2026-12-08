// @ts-check
// Procedural Web Audio foley & atmosphere for 《送终 · The Last Trade》

export function createSoundscape() {
  /** @type {AudioContext | null} */
  let ctx = null;
  let unlocked = false;
  /** @type {GainNode | null} */
  let bedGain = null;
  /** @type {BiquadFilterNode | null} */
  let bedFilter = null;
  /** @type {GainNode | null} */
  let dieselGain = null;
  let targetBed = 0.04;
  let dieselStarted = false;

  function makeNoiseBuffer(ac, seconds = 2.5) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      d[i] = last * 2.8;
    }
    return buf;
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      unlocked = true;

      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 4);
      src.loop = true;
      bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'bandpass';
      bedFilter.frequency.value = 260;
      bedFilter.Q.value = 2.0;
      bedGain = ctx.createGain();
      bedGain.gain.value = 0.001;
      bedGain.gain.linearRampToValueAtTime(targetBed, ctx.currentTime + 1.2);
      src.connect(bedFilter);
      bedFilter.connect(bedGain);
      bedGain.connect(ctx.destination);
      src.start();
    } catch {
      // ignore
    }
  }

  function setAmbience(level, freq = 300) {
    targetBed = level;
    if (!ctx || !bedGain || !bedFilter) return;
    const t = ctx.currentTime;
    bedGain.gain.cancelScheduledValues(t);
    bedGain.gain.setTargetAtTime(level, t, 0.4);
    bedFilter.frequency.setTargetAtTime(freq, t, 0.5);
  }

  function step(indoors = false) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(ctx, 0.12);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = indoors ? 640 + Math.random() * 120 : 1280 + Math.random() * 240;
    bp.Q.value = indoors ? 2.4 : 1.3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(indoors ? 0.075 : 0.065, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.11);
  }

  function play(kind) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;

    if (kind === 'fly_hit') {
      // 苍蝇撞玻璃 嗡——啪
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(188, t);
      osc.frequency.linearRampToValueAtTime(222, t + 0.65);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 640;
      bp.Q.value = 5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.15);
      g.gain.setValueAtTime(0.065, t + 0.62);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(bp); bp.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.75);

      const tap = ctx.createOscillator();
      tap.type = 'triangle';
      tap.frequency.setValueAtTime(1480, t + 0.67);
      tap.frequency.exponentialRampToValueAtTime(290, t + 0.73);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.16, t + 0.67);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
      tap.connect(tg); tg.connect(ctx.destination);
      tap.start(t + 0.67); tap.stop(t + 0.76);
    } else if (kind === 'barber_pole') {
      // 轴承缺油 吱——嘎——
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.linearRampToValueAtTime(335, t + 0.56);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 980; f.Q.value = 9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.034, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      osc.connect(f); f.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.6);
    } else if (kind === 'vomit') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.55);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.setValueAtTime(390, t); f.frequency.linearRampToValueAtTime(195, t + 0.45);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.52);
    } else if (kind === 'paper_slide') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.28);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass'; hp.frequency.value = 1450; hp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      src.connect(hp); hp.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.26);
    } else if (kind === 'clue_focus') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.1);
    } else if (kind === 'drawer' || kind === 'bolt_open') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.3);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = kind === 'drawer' ? 420 : 880; bp.Q.value = 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.28);
    } else if (kind === 'paper_pick' || kind === 'paper_tear') {
      const dur = kind === 'paper_tear' ? 0.55 : 0.24;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur + 0.05);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = kind === 'paper_tear' ? 1600 : 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(kind === 'paper_tear' ? 0.24 : 0.12, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(hp); hp.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + dur + 0.02);
    } else if (kind === 'ice_slide') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.35);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 540; bp.Q.value = 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.34);
    } else if (kind === 'door_creak') {
      const cr = ctx.createOscillator();
      cr.type = 'sawtooth';
      cr.frequency.setValueAtTime(320, t);
      cr.frequency.linearRampToValueAtTime(205, t + 0.42);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 7;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.045, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      cr.connect(f); f.connect(cg); cg.connect(ctx.destination);
      cr.start(t); cr.stop(t + 0.46);
    } else if (kind === 'blood_drip') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.068, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.08);
    } else if (kind === 'table_tap') {
      for (const dt of [0, 0.16]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, t + dt);
        osc.frequency.exponentialRampToValueAtTime(70, t + dt + 0.05);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.14, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.06);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t + dt); osc.stop(t + dt + 0.07);
      }
    } else if (kind === 'stamp') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.30, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.17);
    } else if (kind === 'trash_dump') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(130, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.25);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.3);

      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.48);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = 1.2;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.19, t + 0.06);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      src.connect(bp); bp.connect(sg); sg.connect(ctx.destination);
      src.start(t + 0.06); src.stop(t + 0.46);
    } else if (kind === 'corpse_shock') {
      // Restrained low sub-bass thump + tense cold metallic shudder on corpse reveal
      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(68, t);
      sub.frequency.exponentialRampToValueAtTime(26, t + 0.44);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.24, t + 0.018);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      sub.connect(sg); sg.connect(ctx.destination);
      sub.start(t); sub.stop(t + 0.50);

      // Subtle double heartbeat pulse + thin dissonant wire hiss
      const hb = ctx.createOscillator();
      hb.type = 'sine';
      hb.frequency.setValueAtTime(52, t + 0.24);
      hb.frequency.exponentialRampToValueAtTime(28, t + 0.46);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.001, t + 0.24);
      hg.gain.linearRampToValueAtTime(0.14, t + 0.26);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      hb.connect(hg); hg.connect(ctx.destination);
      hb.start(t + 0.24); hb.stop(t + 0.50);

      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.42);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, t);
      bp.frequency.linearRampToValueAtTime(210, t + 0.36);
      bp.Q.value = 6.5;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.085, t + 0.025);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      src.connect(bp); bp.connect(ng); ng.connect(ctx.destination);
      src.start(t); src.stop(t + 0.40);
    } else if (kind === 'bulldozer') {
      startBulldozer();
    } else if (kind === 'flash_timestop') {
      // Cross-dimensional tear: vintage flashbulb snap + deep sub thud + restrained tinnitus ring
      const snap = ctx.createBufferSource();
      snap.buffer = makeNoiseBuffer(ctx, 0.24);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1400, t);
      hp.frequency.exponentialRampToValueAtTime(220, t + 0.20);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.24, t + 0.006);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      snap.connect(hp); hp.connect(sg); sg.connect(ctx.destination);
      snap.start(t); snap.stop(t + 0.24);

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.52);
      const subG = ctx.createGain();
      subG.gain.setValueAtTime(0.001, t);
      subG.gain.linearRampToValueAtTime(0.22, t + 0.012);
      subG.gain.exponentialRampToValueAtTime(0.0008, t + 0.56);
      sub.connect(subG); subG.connect(ctx.destination);
      sub.start(t); sub.stop(t + 0.58);

      // Restrained high tinnitus ear-ring (gentle level, slow decay)
      const ring = ctx.createOscillator();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(3680, t);
      ring.frequency.linearRampToValueAtTime(3520, t + 2.6);
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.0005, t);
      rg.gain.linearRampToValueAtTime(0.022, t + 0.06);
      rg.gain.exponentialRampToValueAtTime(0.0004, t + 2.65);
      ring.connect(rg); rg.connect(ctx.destination);
      ring.start(t); ring.stop(t + 2.7);
    } else if (kind === 'clue_lock') {
      const c1 = ctx.createOscillator();
      c1.type = 'triangle';
      c1.frequency.setValueAtTime(740, t);
      c1.frequency.exponentialRampToValueAtTime(420, t + 0.09);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.09, t + 0.008);
      cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.11);
      c1.connect(cg); cg.connect(ctx.destination);
      c1.start(t); c1.stop(t + 0.12);
    } else if (kind === 'knock') {
      // Three hollow wooden door knocks
      for (const dt of [0, 0.14, 0.29]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(165 + Math.random() * 25, t + dt);
        o.frequency.exponentialRampToValueAtTime(58, t + dt + 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t + dt);
        g.gain.linearRampToValueAtTime(0.20, t + dt + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.075);
        o.connect(g); g.connect(ctx.destination);
        o.start(t + dt); o.stop(t + dt + 0.085);
      }
    } else if (kind === 'watch_tick') {
      for (const dt of [0, 0.18]) {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.setValueAtTime(dt === 0 ? 2200 : 1850, t + dt);
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.055, t + dt);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dt + 0.018);
        o.connect(hp); hp.connect(g); g.connect(ctx.destination);
        o.start(t + dt); o.stop(t + dt + 0.022);
      }
    } else if (kind === 'watch_rewind' || kind === 'watch_forward') {
      // Obra Dinn mechanical pocket-watch rapid ratchet spin + resonant bell chime
      const rev = kind === 'watch_rewind';
      const steps = 14;
      for (let i = 0; i < steps; i++) {
        const u = i / steps;
        const dt = u * 0.62;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        const f = rev ? (1900 - u * 780) : (1080 + u * 860);
        o.frequency.setValueAtTime(f, t + dt);
        o.frequency.exponentialRampToValueAtTime(f * 0.55, t + dt + 0.018);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.042 + 0.03 * Math.sin(u * Math.PI), t + dt);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dt + 0.022);
        o.connect(g); g.connect(ctx.destination);
        o.start(t + dt); o.stop(t + dt + 0.026);
      }
      const bell = ctx.createOscillator();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(rev ? 392 : 523, t + 0.60);
      bell.frequency.exponentialRampToValueAtTime(rev ? 196 : 261, t + 1.05);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, t + 0.59);
      bg.gain.linearRampToValueAtTime(0.09, t + 0.61);
      bg.gain.exponentialRampToValueAtTime(0.0005, t + 1.08);
      bell.connect(bg); bg.connect(ctx.destination);
      bell.start(t + 0.59); bell.stop(t + 1.1);
    } else if (kind === 'switch_click') {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(1680, t);
      o.frequency.exponentialRampToValueAtTime(420, t + 0.016);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.022);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.026);
    } else if (kind === 'spark') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.16);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass'; hp.frequency.value = 3400; hp.Q.value = 2.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(hp); hp.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.14);
    } else if (kind === 'crow_caw') {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(590, t);
      o.frequency.linearRampToValueAtTime(710, t + 0.08);
      o.frequency.linearRampToValueAtTime(410, t + 0.34);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1180; bp.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.03);
      g.gain.setValueAtTime(0.095, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
      o.connect(bp); bp.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.40);
    } else if (kind === 'radio_static' || kind === 'radio_festival') {
      const dur = kind === 'radio_festival' ? 0.85 : 0.45;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur + 0.05);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + dur + 0.02);
      if (kind === 'radio_festival') {
        // Brief off-key 4-note vintage broadcast chime cutting out abruptly
        const notes = [523, 659, 587, 466];
        notes.forEach((hz, i) => {
          const o = ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.setValueAtTime(hz * 0.97, t + 0.12 + i * 0.14);
          const f = ctx.createBiquadFilter();
          f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3.5;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.05, t + 0.12 + i * 0.14);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.24 + i * 0.14);
          o.connect(f); f.connect(ng); ng.connect(ctx.destination);
          o.start(t + 0.12 + i * 0.14); o.stop(t + 0.25 + i * 0.14);
        });
      }
    } else if (kind === 'typewriter_key') {
      for (const dt of [0, 0.085]) {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.setValueAtTime(1180 + dt * 1200, t + dt);
        o.frequency.exponentialRampToValueAtTime(220, t + dt + 0.024);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.028);
        o.connect(g); g.connect(ctx.destination);
        o.start(t + dt); o.stop(t + dt + 0.032);
      }
    } else if (kind === 'bottle_cap') {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(2480, t);
      o.frequency.exponentialRampToValueAtTime(1320, t + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.08);
    }
  }

  let savedBedFreq = 260;
  function setTimeStop(on) {
    if (!ctx || !bedGain || !bedFilter) return;
    const t = ctx.currentTime;
    if (on) {
      savedBedFreq = bedFilter.frequency.value || 260;
      bedFilter.frequency.setTargetAtTime(98, t, 0.25);
      bedGain.gain.setTargetAtTime(Math.max(targetBed, 0.055), t, 0.3);
    } else {
      bedFilter.frequency.setTargetAtTime(savedBedFreq, t, 0.35);
      bedGain.gain.setTargetAtTime(targetBed, t, 0.35);
    }
  }

  function startBulldozer() {
    if (!ctx || ctx.state !== 'running' || dieselStarted) return;
    dieselStarted = true;
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth'; osc1.frequency.value = 35;
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle'; osc2.frequency.value = 71;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = 5.6;
    const lfoG = ctx.createGain(); lfoG.gain.value = 20;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 120;
    lfo.connect(lfoG); lfoG.connect(lp.frequency);
    dieselGain = ctx.createGain();
    dieselGain.gain.setValueAtTime(0.001, t);
    dieselGain.gain.linearRampToValueAtTime(0.20, t + 4.5);
    osc1.connect(lp); osc2.connect(lp); lp.connect(dieselGain); dieselGain.connect(ctx.destination);
    osc1.start(t); osc2.start(t); lfo.start(t);
  }

  function tick(tense = 0) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = tense >= 2 ? 'triangle' : 'sine';
    const baseFreq = tense >= 2 ? 145 : (tense === 1 ? 260 : 420);
    const jitter = (Math.random() - 0.5) * (tense >= 2 ? 22 : 48);
    osc.frequency.setValueAtTime(baseFreq + jitter, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(55, baseFreq * 0.45), t + 0.022);
    const g = ctx.createGain();
    const peak = tense >= 2 ? 0.030 : (tense === 1 ? 0.022 : 0.015);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.026);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  function fadeOutAll() {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (bedGain) bedGain.gain.setTargetAtTime(0.0005, t, 1.2);
    if (dieselGain) dieselGain.gain.setTargetAtTime(0.0005, t, 1.8);
  }

  return { unlock, setAmbience, setTimeStop, step, play, tick, startBulldozer, fadeOutAll };
}
