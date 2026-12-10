/* PALM BEAT sound design: original synthesized kits, pitched voices and the identity arrangement generator.
   Everything is rendered from formulas (no samples, network or licences) and scheduled on the shared beat grid. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const Identity = typeof module !== 'undefined' && module.exports ? require('./palm-beat-identity') : root.PalmBeatIdentity;
  // The songbook is resolved when used so the browser's script order never matters.
  let songsRef = null; const songsApi = () => songsRef || (songsRef = (typeof module !== 'undefined' && module.exports ? require('./palm-beat-songs') : root.PalmBeatSongs) || null);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ── PCM recipes ────────────────────────────────────────────────────────────────────────────────
  const sw = (f0, f1, k, d, a = 1, w = 'sine', at = 0) => ({ t: 'sweep', f0, f1, k, d, a, w, at });
  const tn = (f, d, a = 1, w = 'sine', at = 0, vib) => ({ t: 'tone', f, d, a, w, at, vib });
  const nz = (d, a = 1, o = {}) => ({ t: 'noise', d, a, ...o });
  const mt = (f, d, a = 0.1, at = 0) => ({ t: 'metal', f, d, a: a * 5, at });
  const fm = (f, r, i, d, a = 1, id = 8, at = 0) => ({ t: 'fm', f, r, i, d, a, id, at });
  // 808-style metal: six square waves in inharmonic ratios (the ratios published in Tone.js MetalSynth, MIT; the code is original)
  // summed and high-passed, which gives the bright, gritty sizzle that a bank of sines cannot.
  const RATIOS_808 = [1, 1.483, 1.932, 2.546, 2.63, 3.897];
  const h8 = (f, d, a = 0.5, at = 0, k = 0.3) => ({ t: 'h808', f, d, a, at, k });
  const R = (dur, layers, o = {}) => ({ dur, layers, ...o });
  const run = (notes, step, make) => notes.map((f, i) => make(f, i * step, i));
  const osc = (w, ph) => {
    if (w === 'tri') return (2 / Math.PI) * Math.asin(Math.sin(ph));
    if (w === 'sq') return Math.sin(ph) >= 0 ? 0.6 : -0.6;
    if (w === 'saw') return ((ph / TAU) % 1) * 1.2 - 0.6;
    return Math.sin(ph);
  };
  function renderRecipe(recipe, rate = 44100) {
    const dur = recipe.dur || 0.3, n = Math.max(8, Math.ceil(rate * dur)), out = new Float32Array(n), layers = recipe.layers || [];
    const state = layers.map((_, k) => ({ ph: 0, prev: 0, lp: 0, hv: 0, seed: (7411 + k * 9973) >>> 0 }));
    const levels = recipe.bits ? Math.pow(2, recipe.bits - 1) : 0, drive = recipe.drive || 1.3;
    for (let i = 0; i < n; i++) {
      const t = i / rate; let v = 0;
      for (let k = 0; k < layers.length; k++) {
        const L = layers[k], s = state[k], lt = t - (L.at || 0);
        if (lt < 0) continue;
        let x = 0, env = Math.exp(-lt * (L.d || 10));
        if (L.t === 'sweep') { s.ph += TAU * (L.f1 + (L.f0 - L.f1) * Math.exp(-lt * (L.k || 30))) / rate; x = osc(L.w, s.ph); }
        else if (L.t === 'tone') { s.ph += TAU * L.f * (1 + (L.vib ? Math.sin(TAU * L.vib[0] * lt) * L.vib[1] : 0)) / rate; x = osc(L.w, s.ph); }
        else if (L.t === 'noise') {
          s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
          let r = s.seed / 2147483648 - 1;
          if (L.hold > 1) { if (i % L.hold === 0) s.hv = r; r = s.hv; }
          if (L.lp) { s.lp += L.lp * (r - s.lp); r = s.lp; }
          if (L.hp) { const y = r - s.prev; s.prev = r; r = y * (L.hp === true ? 1 : L.hp); }
          x = r;
          if (L.b) { env = 0; for (const b of L.b) if (lt >= b) env += Math.exp(-(lt - b) * (L.d || 10)); }
        } else if (L.t === 'metal') { for (const f of L.f) x += Math.sin(TAU * f * lt); x /= Math.sqrt(L.f.length); }
        else if (L.t === 'h808') { let sum = 0; for (const r of RATIOS_808) sum += Math.sin(TAU * L.f * r * lt) >= 0 ? 1 : -1; sum /= RATIOS_808.length; s.hv += L.k * (sum - s.hv); x = sum - s.hv; }
        else if (L.t === 'fm') { x = Math.sin(TAU * L.f * lt + L.i * Math.exp(-lt * (L.id || 8)) * Math.sin(TAU * L.f * (L.r || 2) * lt)); }
        v += x * (L.a ?? 1) * env * (L.atk ? Math.min(1, lt / L.atk) : 1);
      }
      v = Math.tanh(v * drive);
      if (levels) v = Math.round(v * levels) / levels;
      out[i] = v * Math.min(1, t * 2400) * Math.min(1, (dur - t) * 150);
    }
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
    const gain = peak > 1e-6 ? (recipe.peak || 0.85) / peak : 0;
    for (let i = 0; i < n; i++) out[i] *= gain;
    return out;
  }

  // Shared accents available to every kit (kits may override any name).
  const COMMON = {
    tick: R(0.05, [tn(1800, 90, 0.6), nz(200, 0.3, { hp: 1 })], { peak: 0.55 }),
    clap: R(0.22, [nz(19, 0.7, { hp: 1, b: [0, 0.011, 0.022] }), nz(14, 0.4, { lp: 0.5, at: 0.028 }), tn(1140, 40, 0.15)], { peak: 0.7 }),
    anvil: R(0.24, [mt([622, 1244, 1866, 2490, 3110], 14, 0.2), nz(160, 0.3, { hp: 1 }), tn(311, 18, 0.4)], { peak: 0.65 }),
    'conga-hi': R(0.22, [sw(400, 305, 40, 14, 0.8), nz(220, 0.2, { hp: 1 })], { peak: 0.75 }),
    'conga-lo': R(0.3, [sw(250, 175, 34, 10, 0.85), nz(200, 0.15, { hp: 1 })], { peak: 0.8 }),
    cowbell: R(0.26, [tn(562, 14, 0.5, 'sq'), tn(845, 16, 0.4, 'sq')], { peak: 0.55 }),
    woodblock: R(0.09, [tn(1100, 60, 0.6), tn(1650, 80, 0.3), nz(220, 0.2, { hp: 1 })], { peak: 0.6 }),
    shaker: R(0.14, [nz(40, 0.5, { hp: 1, b: [0, 0.045] })], { peak: 0.4 }),
    'zap-up': R(0.36, [sw(260, 1900, 9, 7, 0.45, 'saw'), nz(40, 0.18, { hp: 1 }), fm(2400, 3, 2, 12, 0.2)], { peak: 0.7 }),
    'riser-factory': R(1.0, [sw(90, 1100, 3.2, 1.2, 0.35, 'saw'), nz(1.6, 0.5, { hp: 1, atk: 0.9 }), mt([830, 1250, 1660], 2.4, 0.06)], { peak: 0.6 }),
    'servo-extend': R(0.26, [sw(180, 760, 10, 9, 0.4, 'saw'), tn(2200, 60, 0.15), nz(70, 0.25, { hp: 1, b: [0, 0.2] })], { peak: 0.62 }),
    'twin-beam': R(0.28, [sw(880, 1760, 10, 10, 0.4), sw(1320, 2640, 12, 12, 0.3, 'sine', 0.03), nz(60, 0.15, { hp: 1 })], { peak: 0.62 }),
    'riser-generic': R(1.0, [sw(120, 1400, 3, 1.4, 0.3, 'tri'), nz(1.8, 0.45, { hp: 1, atk: 0.9 })], { peak: 0.55 }),
  };
  const KITS = {
    spider: {
      kick: R(0.38, [sw(125, 47, 38, 8.5, 0.95), nz(220, 0.2, { hp: 1 }), sw(250, 90, 40, 30, 0.25, 'tri')], { peak: 0.95 }),
      snare: R(0.26, [tn(185, 24, 0.38), tn(330, 30, 0.2), nz(15, 0.6, { hp: 1, lp: 0.7 })], { peak: 0.82 }),
      'tom-low': R(0.4, [sw(135, 78, 18, 9, 0.85), nz(120, 0.12, { hp: 1 })], { peak: 0.8 }),
      'tom-high': R(0.3, [sw(240, 150, 20, 11, 0.85), nz(130, 0.1, { hp: 1 })], { peak: 0.8 }),
      hihat: R(0.07, [nz(62, 0.35, { hp: 1 }), h8(330, 58, 0.55)], { peak: 0.5 }),
      'open-hat': R(0.4, [nz(11, 0.3, { hp: 1 }), h8(330, 11, 0.55)], { peak: 0.5 }),
      ride: R(1.0, [mt([2480, 3330, 4210, 5280, 6120], 3.4, 0.06), tn(5200, 14, 0.16), nz(30, 0.1, { hp: 1 })], { peak: 0.5 }),
      crash: R(1.5, [nz(2.8, 0.5, { hp: 1 }), mt([3000, 4400, 6000, 7300], 2.5, 0.06)], { peak: 0.62 }),
      splash: R(0.6, [nz(8, 0.5, { hp: 1 }), mt([4200, 6100, 8000], 7, 0.06)], { peak: 0.55 }),
      'web-thwip': R(0.22, [sw(2200, 420, 28, 14, 0.5, 'tri'), nz(40, 0.35, { hp: 1 }), tn(880, 22, 0.25)], { peak: 0.7 }),
      'web-zing': R(0.34, [sw(700, 3600, 16, 9, 0.4), fm(2600, 3.01, 2, 12, 0.3), tn(5200, 18, 0.12, 'sine', 0.04)], { peak: 0.68 }),
      'web-snap': R(0.3, [nz(36, 0.7, { hp: 1 }), sw(150, 52, 30, 12, 0.7), tn(520, 12, 0.3, 'tri')], { peak: 0.8 }),
      'web-tear': R(0.4, [nz(9, 0.55, { lp: 0.5, hold: 3 }), sw(420, 90, 14, 8, 0.5, 'saw')], { peak: 0.75 }),
      'spidey-sense': R(0.46, [...run([1976, 1976, 2349], 0.075, (f, at) => tn(f, 22, 0.35, 'sine', at)), fm(1760, 1.5, 4, 6, 0.18)], { peak: 0.6 }),
      'web-shoot': R(0.2, [sw(3200, 900, 30, 12, 0.5, 'tri'), nz(60, 0.35, { hp: 1 }), sw(1400, 2400, 18, 16, 0.25, 'sine', 0.02)], { peak: 0.66 }),
      'riser-city': R(1.0, [sw(160, 2000, 3, 1.3, 0.3, 'saw'), nz(1.7, 0.5, { hp: 1, atk: 0.9 }), tn(2637, 3, 0.1, 'sine', 0.55)], { peak: 0.6 }),
    },
    chip: {
      kick: R(0.25, [sw(190, 46, 42, 10, 0.9, 'tri'), nz(200, 0.25, { hold: 2 })], { peak: 0.9, bits: 6 }),
      snare: R(0.2, [nz(17, 0.6, { hold: 2 }), tn(220, 30, 0.3, 'sq')], { peak: 0.75, bits: 6 }),
      'tom-low': R(0.3, [sw(130, 82, 14, 10, 0.7, 'sq')], { peak: 0.7, bits: 6 }),
      'tom-high': R(0.24, [sw(250, 170, 16, 11, 0.7, 'sq')], { peak: 0.7, bits: 6 }),
      hihat: R(0.05, [nz(80, 0.6, { hold: 1, hp: 1 })], { peak: 0.45, bits: 5 }),
      'open-hat': R(0.3, [nz(14, 0.5, { hold: 1, hp: 1 })], { peak: 0.45, bits: 5 }),
      ride: R(0.5, [tn(1318, 8, 0.4, 'sq'), tn(1976, 9, 0.25, 'sq', 0.05)], { peak: 0.5, bits: 6 }),
      crash: R(1.0, [nz(3.5, 0.5, { hold: 2 })], { peak: 0.55, bits: 5 }),
      splash: R(0.4, [nz(9, 0.5, { hold: 2 })], { peak: 0.5, bits: 5 }),
      blip: R(0.08, [tn(1976, 40, 0.5, 'sq')], { peak: 0.5, bits: 6 }),
      'coin-ding': R(0.34, [tn(988, 9, 0.5, 'sq'), tn(1319, 10, 0.5, 'sq', 0.068)], { peak: 0.6, bits: 6 }),
      'coin-double': R(0.42, [tn(988, 12, 0.45, 'sq'), tn(1319, 12, 0.45, 'sq', 0.06), tn(1976, 9, 0.45, 'sq', 0.12)], { peak: 0.62, bits: 6 }),
      'power-blip': R(0.32, [...run([523, 659, 784, 1047], 0.05, (f, at) => tn(f, 14, 0.4, 'sq', at))], { peak: 0.6, bits: 6 }),
      bonk: R(0.3, [sw(320, 90, 20, 12, 0.7, 'sq'), nz(30, 0.3, { hold: 3 })], { peak: 0.75, bits: 5 }),
      'power-up': R(0.62, [...run([392, 494, 587, 740, 784, 988, 1175, 1568], 0.05, (f, at) => tn(f, 12, 0.36, 'sq', at))], { peak: 0.66, bits: 6 }),
      fireball: R(0.26, [sw(1400, 300, 14, 9, 0.5, 'sq'), sw(900, 1800, 22, 14, 0.25, 'sq', 0.05)], { peak: 0.6, bits: 6 }),
      'riser-chip': R(0.9, [sw(200, 2200, 3, 1.4, 0.35, 'sq'), nz(2, 0.35, { hold: 2, atk: 0.8 })], { peak: 0.6, bits: 5 }),
    },
    latin: {
      kick: R(0.35, [sw(130, 58, 28, 8, 0.9), nz(200, 0.15, { hp: 1 })], { peak: 0.92 }),
      snare: R(0.22, [tn(220, 20, 0.35), tn(1900, 60, 0.28), nz(16, 0.5, { hp: 1, lp: 0.6 })], { peak: 0.78 }),
      'tom-low': R(0.34, [sw(172, 118, 26, 10, 0.85), nz(200, 0.15, { hp: 1 })], { peak: 0.82 }),
      'tom-high': R(0.24, [sw(262, 208, 30, 14, 0.85), nz(220, 0.15, { hp: 1 })], { peak: 0.8 }),
      hihat: R(0.08, [nz(45, 0.3, { hp: 1, b: [0, 0.02] }), h8(300, 50, 0.5)], { peak: 0.42 }),
      'open-hat': R(0.28, [nz(12, 0.3, { hp: 1 }), h8(300, 12, 0.5)], { peak: 0.42 }),
      ride: R(0.6, [tn(562, 8, 0.5, 'sq'), tn(845, 9, 0.4, 'sq')], { peak: 0.5 }),
      crash: R(1.3, [nz(3, 0.5, { hp: 1 }), mt([2700, 3900, 5200], 3, 0.05)], { peak: 0.6 }),
      splash: R(0.5, [nz(9, 0.5, { hp: 1 })], { peak: 0.5 }),
      guiro: R(0.17, [nz(110, 0.45, { hp: 1, b: [0, 0.025, 0.05, 0.075, 0.1] })], { peak: 0.5 }),
      clave: R(0.09, [tn(2500, 60, 0.5), tn(1700, 40, 0.3)], { peak: 0.6 }),
      'maraca-shake': R(0.22, [nz(36, 0.55, { hp: 1, b: [0, 0.05, 0.1] })], { peak: 0.55 }),
      'candy-rain': R(0.7, [...run([2093, 2637, 3136, 2349, 3520, 2794, 3951], 0.07, (f, at, i) => fm(f, 3.1, 1.2, 12, 0.28 - i * 0.015, 10, at))], { peak: 0.6 }),
      'trumpet-fail': R(0.55, [sw(330, 250, 6, 5, 0.4, 'saw'), sw(270, 165, 6, 5, 0.4, 'saw', 0.24), nz(14, 0.1, { lp: 0.3 })], { peak: 0.7 }),
      'fiesta-horn': R(0.55, [tn(392, 6, 0.3, 'saw'), tn(494, 6, 0.28, 'saw'), tn(587, 6, 0.26, 'saw'), nz(40, 0.2, { lp: 0.5 })], { peak: 0.7 }),
      'stick-swish': R(0.22, [nz(8, 0.45, { lp: 0.15, atk: 0.06 }), nz(20, 0.4, { lp: 0.5, at: 0.07 }), tn(2200, 70, 0.2, 'sine', 0.14), sw(700, 180, 18, 12, 0.25)], { peak: 0.62 }),
      'riser-latin': R(1.0, [...run(Array.from({ length: 14 }, (_, i) => 300 + i * 12), 0.07, (f, at, i) => sw(f * 1.1, f * 0.8, 30, 16, 0.2 + i * 0.03, 'sine', at)), nz(1.8, 0.35, { hp: 1, atk: 0.9 })], { peak: 0.6 }),
    },
    sleigh: {
      kick: R(0.4, [sw(105, 55, 22, 8, 0.9), tn(110, 14, 0.2)], { peak: 0.88 }),
      snare: R(0.25, [nz(13, 0.5, { lp: 0.55 }), tn(200, 25, 0.3), nz(45, 0.2, { hp: 1 })], { peak: 0.7 }),
      'tom-low': R(0.32, [sw(150, 108, 22, 12, 0.8), tn(300, 30, 0.15)], { peak: 0.78 }),
      'tom-high': R(0.25, [sw(285, 215, 26, 14, 0.8), tn(570, 40, 0.15)], { peak: 0.75 }),
      hihat: R(0.08, [h8(300, 48, 0.5, 0, 0.26), nz(80, 0.12, { hp: 1 })], { peak: 0.4 }),
      'open-hat': R(0.36, [h8(300, 10, 0.5, 0, 0.26), nz(20, 0.08, { hp: 1 })], { peak: 0.42 }),
      ride: R(0.8, [fm(1568, 3.5, 1.2, 6, 0.4, 7), tn(3136, 9, 0.1)], { peak: 0.5 }),
      crash: R(1.4, [mt([2600, 3400, 4100, 5300, 6400, 7300], 3.5, 0.05), nz(5, 0.2, { hp: 1 })], { peak: 0.58 }),
      splash: R(0.5, [mt([3300, 4200, 5200, 6600], 8, 0.06)], { peak: 0.5 }),
      sleigh: R(0.26, [mt([4200, 5600, 6300, 7500], 22, 0.08), nz(60, 0.25, { hp: 1, b: [0, 0.05, 0.1] })], { peak: 0.5 }),
      woodblock: R(0.09, [tn(900, 55, 0.6), tn(1350, 70, 0.3), nz(220, 0.2, { hp: 1 })], { peak: 0.6 }),
      'sleigh-jingle': R(0.36, [mt([2637, 3136, 3951, 4698, 5274], 14, 0.09), nz(30, 0.2, { hp: 1, b: [0, 0.055, 0.11] })], { peak: 0.6 }),
      'glock-run': R(0.44, [...run([1047, 1319, 1568, 2093], 0.05, (f, at) => fm(f, 3.5, 1.1, 9, 0.35, 9, at))], { peak: 0.62 }),
      'bell-cluster': R(0.55, [...[1047, 1319, 1568, 1976].map((f, i) => fm(f, 3.5, 1.2, 7, 0.28, 8, i * 0.012)), mt([3136, 4698], 10, 0.05)], { peak: 0.66 }),
      'coal-clunk': R(0.36, [sw(120, 62, 14, 10, 0.8), nz(20, 0.35, { lp: 0.3 }), tn(90, 12, 0.3, 'saw')], { peak: 0.8 }),
      'ho-ho-ho': R(0.7, [...[0, 0.2, 0.4].map((at, i) => sw(190 - i * 14, 118 - i * 8, 14, 7, 0.5, 'saw', at)), ...[0, 0.2, 0.4].map(at => tn(95, 7, 0.28, 'sine', at))], { peak: 0.75, drive: 1.1 }),
      'cane-twang': R(0.32, [fm(1760, 3.5, 1.1, 7, 0.4, 7), mt([2637, 3951, 5274], 18, 0.1), sw(500, 1300, 14, 14, 0.2)], { peak: 0.64 }),
      'riser-bells': R(1.0, [...run(Array.from({ length: 12 }, (_, i) => 1047 * Math.pow(1.122, i)), 0.075, (f, at, i) => fm(f, 3.5, 1, 9, 0.2 + i * 0.02, 9, at)), nz(1.8, 0.2, { hp: 1, atk: 0.9 })], { peak: 0.6 }),
    },
    taiko: {
      kick: R(0.9, [sw(92, 38, 12, 4.2, 0.95), nz(30, 0.3, { lp: 0.3 }), tn(76, 5, 0.25)], { peak: 0.98, drive: 1.5 }),
      snare: R(0.22, [tn(520, 22, 0.35), nz(24, 0.55, { hp: 1 }), sw(380, 300, 25, 25, 0.3)], { peak: 0.8 }),
      'tom-low': R(0.5, [sw(150, 80, 16, 7, 0.85), nz(40, 0.25, { lp: 0.4 })], { peak: 0.88 }),
      'tom-high': R(0.3, [sw(300, 210, 22, 14, 0.8), nz(60, 0.2, { lp: 0.5 })], { peak: 0.8 }),
      hihat: R(0.05, [nz(90, 0.4, { hp: 1 }), tn(3200, 70, 0.3)], { peak: 0.4 }),
      'open-hat': R(0.4, [mt([5200, 6700, 7800], 14, 0.08), nz(30, 0.1, { hp: 1 })], { peak: 0.42 }),
      ride: R(0.1, [tn(1500, 70, 0.5), nz(80, 0.4, { hp: 1 }), tn(900, 60, 0.3)], { peak: 0.65 }),
      crash: R(2.2, [mt([160, 243, 331, 482, 612], 1.8, 0.18), nz(8, 0.15, { lp: 0.3 }), mt([1200, 1900], 2.4, 0.05)], { peak: 0.62 }),
      splash: R(1.0, [mt([2200, 3100, 4300], 5, 0.07)], { peak: 0.45 }),
      woodblock: R(0.1, [tn(1500, 70, 0.5), nz(80, 0.4, { hp: 1 }), tn(900, 60, 0.3)], { peak: 0.65 }),
      gong: R(2.2, [mt([160, 243, 331, 482, 612], 1.8, 0.18), nz(8, 0.15, { lp: 0.3 })], { peak: 0.62 }),
      kiai: R(0.36, [nz(6, 0.7, { lp: 0.35 }), sw(190, 140, 8, 5, 0.4, 'saw'), tn(700, 6, 0.14), tn(1100, 7, 0.1)], { peak: 0.75 }),
      'wood-clap': R(0.14, [tn(1400, 55, 0.5), nz(60, 0.5, { hp: 1 }), tn(2100, 70, 0.2)], { peak: 0.75 }),
      'gong-low': R(1.3, [sw(72, 60, 3, 2.2, 0.7), mt([120, 182, 249, 361], 2.2, 0.16)], { peak: 0.72 }),
      'taiko-roll': R(0.5, [...Array.from({ length: 8 }, (_, i) => sw(150, 85, 16, 10, 0.4 + i * 0.07, 'sine', i * 0.05))], { peak: 0.85 }),
      'fist-whoosh': R(0.24, [nz(9, 0.6, { lp: 0.2, atk: 0.05 }), sw(420, 90, 16, 10, 0.45), nz(30, 0.3, { hp: 1, at: 0.1 })], { peak: 0.7 }),
      'riser-taiko': R(1.0, [...Array.from({ length: 14 }, (_, i) => sw(140, 80, 16, 9, 0.25 + i * 0.05, 'sine', i * (0.12 - i * 0.004))), nz(1.8, 0.3, { lp: 0.4, atk: 0.9 })], { peak: 0.75 }),
    },
    // Turno nocturno: a steel mill. Punchy kick with a metallic ring, clanking snare, pipe toms, 808-style hats, anvil and horn accents.
    factory: {
      kick: R(0.36, [sw(160, 46, 34, 9, 0.95), tn(66, 12, 0.22), nz(240, 0.28, { hp: 1 })], { peak: 0.95, drive: 1.5 }),
      snare: R(0.26, [tn(196, 22, 0.3), mt([740, 1110, 1480, 2210], 24, 0.07), nz(14, 0.6, { hp: 1, lp: 0.8 })], { peak: 0.82 }),
      'tom-low': R(0.4, [sw(140, 70, 16, 8, 0.85), mt([420, 630], 14, 0.06)], { peak: 0.82 }),
      'tom-high': R(0.3, [sw(250, 150, 20, 11, 0.85), mt([780, 1170], 18, 0.06)], { peak: 0.8 }),
      hihat: R(0.06, [nz(70, 0.3, { hp: 1 }), h8(340, 60, 0.55)], { peak: 0.5 }),
      'open-hat': R(0.34, [nz(12, 0.28, { hp: 1 }), h8(340, 12, 0.55)], { peak: 0.5 }),
      ride: R(0.9, [mt([1480, 2230, 3140, 4380, 5620], 4.2, 0.07), nz(36, 0.1, { hp: 1 })], { peak: 0.5 }),
      crash: R(1.7, [mt([2600, 3500, 4700, 6100, 7400], 2.2, 0.06), nz(2.6, 0.5, { hp: 1 }), sw(160, 90, 3, 2.5, 0.25)], { peak: 0.62 }),
      splash: R(0.55, [nz(9, 0.4, { hp: 1 }), mt([3600, 5200, 7000], 8, 0.06)], { peak: 0.5 }),
      anvil: R(0.3, [mt([622, 1244, 1866, 2490, 3110], 11, 0.2), nz(140, 0.3, { hp: 1 }), tn(311, 14, 0.4)], { peak: 0.68 }),
      'steel-hit': R(0.2, [sw(560, 190, 30, 20, 0.5, 'tri'), mt([1180, 1770, 2360], 26, 0.1), nz(90, 0.28, { hp: 1 })], { peak: 0.66 }),
      'spark-ping': R(0.34, [tn(2093, 18, 0.35), fm(3136, 3.5, 1.2, 14, 0.28, 12, 0.01), nz(120, 0.18, { hp: 1 })], { peak: 0.62 }),
      'clank-pair': R(0.36, [nz(26, 0.55, { hp: 1, b: [0, 0.012, 0.024] }), mt([660, 990, 1480], 13, 0.1), sw(160, 62, 30, 12, 0.55)], { peak: 0.76 }),
      'start-horn': R(0.7, [tn(165, 4.5, 0.3, 'saw'), tn(247, 4.5, 0.3, 'saw'), tn(330, 4.5, 0.28, 'saw', 0.18), nz(40, 0.12, { lp: 0.4 })], { peak: 0.72 }),
    },
    // Doble turno: two analogue voices. A long 808 boom, snappy snare, tuned toms, metal hats and twin-tone accents.
    duo: {
      kick: R(0.5, [sw(105, 42, 12, 5, 0.95), nz(300, 0.18, { hp: 1 })], { peak: 0.95, drive: 1.4 }),
      snare: R(0.24, [tn(180, 22, 0.35), tn(330, 28, 0.2), nz(15, 0.6, { hp: 1, lp: 0.75 })], { peak: 0.8 }),
      'tom-low': R(0.45, [sw(120, 62, 12, 7, 0.9)], { peak: 0.85 }),
      'tom-high': R(0.34, [sw(210, 120, 14, 9, 0.88)], { peak: 0.82 }),
      hihat: R(0.06, [h8(380, 62, 0.55, 0, 0.3), nz(90, 0.12, { hp: 1 })], { peak: 0.5 }),
      'open-hat': R(0.34, [h8(380, 11, 0.55, 0, 0.3), nz(14, 0.12, { hp: 1 })], { peak: 0.5 }),
      ride: R(0.7, [fm(2349, 3.4, 1.1, 7, 0.4, 8), tn(4698, 12, 0.09)], { peak: 0.45 }),
      crash: R(1.4, [nz(3, 0.5, { hp: 1 }), mt([2800, 4200, 5600, 7200], 3, 0.05)], { peak: 0.6 }),
      splash: R(0.5, [nz(9, 0.45, { hp: 1 }), mt([3400, 5000], 8, 0.05)], { peak: 0.5 }),
      'twin-ping': R(0.24, [tn(1568, 20, 0.38), tn(2349, 24, 0.3, 'sine', 0.05), nz(150, 0.14, { hp: 1 })], { peak: 0.6 }),
      'duo-chime': R(0.4, [fm(2093, 3.5, 1.1, 12, 0.3, 9), fm(2794, 3.5, 1, 12, 0.25, 9, 0.07)], { peak: 0.62 }),
      'duo-clap': R(0.3, [nz(22, 0.6, { hp: 1, b: [0, 0.012, 0.026] }), tn(660, 24, 0.3), tn(990, 26, 0.25, 'sine', 0.03)], { peak: 0.74 }),
      'riser-duo': R(1.0, [sw(150, 1800, 3, 1.3, 0.3, 'saw'), sw(220, 2600, 3, 1.3, 0.25, 'tri', 0.1), nz(1.7, 0.45, { hp: 1, atk: 0.9 })], { peak: 0.6 }),
      'twin-horn': R(0.6, [tn(220, 5, 0.3, 'saw'), tn(330, 5, 0.28, 'saw', 0.12), tn(440, 5, 0.26, 'saw', 0.24), nz(40, 0.1, { lp: 0.4 })], { peak: 0.7 }),
    },
    // Drum Session: a real-sounding rock kit. Punch + low thump + beater click on the kick, body + wires on the snare, tuned toms, metal cymbals.
    rock: {
      kick: R(0.42, [sw(150, 48, 30, 9, 0.95), sw(62, 42, 10, 5, 0.55), nz(260, 0.32, { hp: 1 })], { peak: 0.97, drive: 1.5 }),
      snare: R(0.3, [tn(190, 20, 0.35), tn(330, 26, 0.2), nz(13, 0.65, { hp: 1, lp: 0.85 }), nz(60, 0.22, { hp: 1 })], { peak: 0.86 }),
      'tom-low': R(0.5, [sw(128, 70, 14, 7, 0.9), nz(120, 0.12, { hp: 1 })], { peak: 0.86 }),
      'tom-high': R(0.38, [sw(210, 130, 16, 9, 0.88), nz(130, 0.12, { hp: 1 })], { peak: 0.84 }),
      hihat: R(0.06, [nz(70, 0.45, { hp: 1 }), mt([6200, 7600, 9000, 10400], 70, 0.05)], { peak: 0.5 }),
      'open-hat': R(0.45, [nz(9, 0.4, { hp: 1 }), mt([5600, 7000, 8400, 9800], 9, 0.07)], { peak: 0.5 }),
      ride: R(1.1, [mt([2480, 3330, 4210, 5280, 6120], 3, 0.06), tn(5200, 12, 0.14), nz(28, 0.1, { hp: 1 })], { peak: 0.5 }),
      crash: R(1.8, [nz(2.2, 0.55, { hp: 1 }), mt([3000, 4400, 6000, 7300], 2, 0.06)], { peak: 0.64 }),
      splash: R(0.7, [nz(7, 0.5, { hp: 1 }), mt([4200, 6100, 8000], 6, 0.06)], { peak: 0.55 }),
      'stick-tap': R(0.1, [tn(1800, 70, 0.4), nz(150, 0.4, { hp: 1 }), tn(900, 60, 0.25)], { peak: 0.6 }),
      rimshot: R(0.2, [tn(420, 30, 0.4), tn(1650, 60, 0.35), nz(40, 0.6, { hp: 1 })], { peak: 0.78 }),
      'crash-hit': R(1.0, [nz(3, 0.5, { hp: 1 }), mt([3000, 4400, 6000], 3, 0.06), sw(150, 50, 26, 9, 0.7)], { peak: 0.78 }),
      'stick-drop': R(0.4, [...run([1500, 1700, 1300], 0.07, (f, at) => tn(f, 50, 0.4, 'sine', at)), nz(60, 0.3, { hp: 1, b: [0, 0.07, 0.14, 0.21] })], { peak: 0.7 }),
      'snare-roll': R(0.5, [nz(26, 0.5, { hp: 1, lp: 0.8, b: Array.from({ length: 10 }, (_, i) => i * 0.045) }), tn(190, 20, 0.2)], { peak: 0.7 }),
      'riser-drums': R(1.0, [nz(20, 0.5, { hp: 1, lp: 0.8, b: Array.from({ length: 18 }, (_, i) => i * (0.085 - i * 0.0036)) }), nz(1.8, 0.3, { hp: 1, atk: 0.9 }), sw(120, 600, 3, 1.4, 0.2, 'tri')], { peak: 0.65 }),
      'count-stick': R(0.12, [tn(2000, 80, 0.5), nz(200, 0.4, { hp: 1 }), tn(1100, 70, 0.3)], { peak: 0.65 }),
      'stick-whoosh': R(0.2, [nz(10, 0.45, { lp: 0.2, atk: 0.06 }), sw(500, 120, 16, 10, 0.3), nz(40, 0.25, { hp: 1, at: 0.08 })], { peak: 0.55 }),
    },
    // Topo Loco: a fairground. Wooden toms and mallets, a soft thumping bass drum, slide whistles and a calliope run.
    fair: {
      kick: R(0.32, [sw(120, 55, 20, 9, 0.9), tn(110, 14, 0.2)], { peak: 0.88 }),
      snare: R(0.18, [tn(900, 60, 0.3), nz(34, 0.5, { hp: 1 }), tn(450, 40, 0.2)], { peak: 0.7 }),
      'tom-low': R(0.3, [sw(180, 120, 20, 14, 0.8, 'tri'), tn(360, 30, 0.2)], { peak: 0.8 }),
      'tom-high': R(0.24, [sw(300, 220, 24, 16, 0.8, 'tri'), tn(600, 40, 0.2)], { peak: 0.78 }),
      hihat: R(0.05, [nz(80, 0.45, { hp: 1 })], { peak: 0.4 }),
      'open-hat': R(0.25, [nz(14, 0.35, { hp: 1 })], { peak: 0.4 }),
      ride: R(0.7, [fm(1760, 3.5, 1.1, 7, 0.4, 7), tn(3520, 10, 0.1)], { peak: 0.45 }),
      crash: R(1.2, [nz(3.5, 0.4, { hp: 1 }), mt([2800, 3800, 5200], 3.5, 0.05)], { peak: 0.55 }),
      splash: R(0.5, [mt([3300, 4200, 5200, 6600], 8, 0.06)], { peak: 0.5 }),
      bonk: R(0.24, [sw(520, 190, 28, 18, 0.6, 'tri'), tn(180, 26, 0.35), nz(120, 0.25, { hp: 1 })], { peak: 0.72 }),
      'bonk-star': R(0.42, [sw(520, 190, 28, 18, 0.6, 'tri'), tn(180, 26, 0.3), fm(2349, 3.1, 1, 12, 0.25, 10, 0.05), fm(3136, 3.1, 1, 12, 0.2, 10, 0.1)], { peak: 0.7 }),
      'double-bonk': R(0.34, [sw(520, 190, 28, 18, 0.55, 'tri'), sw(430, 160, 28, 18, 0.55, 'tri', 0.07), tn(180, 26, 0.3), tn(150, 26, 0.3, 'sine', 0.07)], { peak: 0.74 }),
      'slide-down': R(0.5, [sw(1500, 300, 6, 5, 0.5), tn(900, 10, 0.1, 'sine', 0, [6, 0.03])], { peak: 0.62 }),
      'slide-up': R(0.45, [sw(400, 2000, 5, 5, 0.5)], { peak: 0.62 }),
      'riser-fair': R(1.0, [...run(Array.from({ length: 14 }, (_, i) => 523 * Math.pow(1.09, i)), 0.06, (f, at, i) => tn(f, 9, 0.18 + i * 0.015, 'sq', at)), nz(1.8, 0.2, { hp: 1, atk: 0.9 })], { peak: 0.55 }),
      'carnival-bell': R(0.6, [fm(1568, 3.5, 1.1, 6, 0.4, 8), fm(2093, 3.5, 1, 6, 0.3, 8, 0.12), mt([3136, 4698], 12, 0.05)], { peak: 0.6 }),
      'mallet-swing': R(0.2, [nz(9, 0.4, { lp: 0.2, atk: 0.06 }), sw(600, 150, 16, 10, 0.3)], { peak: 0.55 }),
    },
    soft: {
      kick: R(0.4, [sw(110, 50, 20, 8, 0.8)], { peak: 0.85, drive: 1.1 }),
      snare: R(0.2, [nz(20, 0.45, { hp: 1, lp: 0.6 }), tn(300, 30, 0.25)], { peak: 0.65 }),
      'tom-low': R(0.34, [sw(140, 110, 18, 12, 0.75)], { peak: 0.7 }),
      'tom-high': R(0.28, [sw(300, 250, 20, 14, 0.7)], { peak: 0.68 }),
      hihat: R(0.06, [nz(60, 0.25, { hp: 1, lp: 0.7 }), h8(360, 62, 0.4, 0, 0.22)], { peak: 0.5 }),
      'open-hat': R(0.3, [nz(10, 0.22, { hp: 1, lp: 0.7 }), h8(360, 10, 0.4, 0, 0.22)], { peak: 0.5 }),
      ride: R(0.7, [fm(2093, 3.1, 1, 7, 0.4, 8), tn(4186, 12, 0.08)], { peak: 0.45 }),
      crash: R(1.2, [nz(3, 0.25, { hp: 1, lp: 0.6 }), mt([3000, 4500, 6000], 3, 0.04)], { peak: 0.5 }),
      splash: R(0.5, [fm(3136, 2.1, 1.5, 6, 0.3, 6), nz(9, 0.15, { hp: 1 })], { peak: 0.4 }),
      snap: R(0.1, [nz(70, 0.6, { hp: 1, lp: 0.6 }), tn(1800, 90, 0.2)], { peak: 0.6 }),
      shaker: R(0.14, [nz(45, 0.35, { hp: 1, lp: 0.6, b: [0, 0.045] })], { peak: 0.45 }),
      'pop-sparkle': R(0.36, [sw(500, 1800, 20, 22, 0.4), fm(2637, 3, 1.2, 12, 0.22, 9, 0.04), fm(3520, 3, 1, 14, 0.15, 9, 0.09)], { peak: 0.62 }),
      boing: R(0.46, [sw(180, 430, 10, 6, 0.55), tn(360, 6, 0.2, 'sine', 0, [7, 0.03])], { peak: 0.7 }),
      'squeak-down': R(0.32, [sw(1150, 320, 10, 9, 0.5, 'sine', 0), tn(1000, 12, 0.1, 'sine', 0, [14, 0.04])], { peak: 0.62 }),
      'star-chime': R(0.95, [...run([1319, 1568, 1976, 2637], 0.09, (f, at) => fm(f, 3.1, 0.8, 5, 0.3, 6, at))], { peak: 0.6 }),
      'boing-arm': R(0.36, [sw(160, 520, 9, 6, 0.5), tn(330, 5, 0.2, 'sine', 0, [8, 0.05]), fm(1400, 2, 0.8, 10, 0.12, 10, 0.1)], { peak: 0.66 }),
      'riser-dream': R(1.0, [sw(200, 1600, 3, 1.4, 0.2, 'tri'), nz(1.8, 0.25, { hp: 1, lp: 0.6, atk: 0.9 }), fm(2093, 3.1, 1, 3, 0.1, 3, 0.6)], { peak: 0.5 }),
    },
  };
  KITS.bongo = {
    ...KITS.latin,
    'stick-drop': KITS.rock['stick-drop'],
    'riser-drums': KITS.rock['riser-drums'],
    'bongo-low': R(0.29, [
      sw(264, 192, 58, 13, 0.85), tn(324, 31, 0.36), tn(512, 67, 0.23),
      tn(900, 113, 0.14), nz(215, 0.26, { lp: 0.36 }),
    ], { peak: 0.87, drive: 1.04 }),
    'bongo-high': R(0.23, [
      sw(415, 309, 68, 20, 0.8), tn(496, 44, 0.39), tn(828, 83, 0.25),
      tn(1310, 140, 0.16), nz(275, 0.29, { lp: 0.49 }),
    ], { peak: 0.85, drive: 1.06 }),
    'bongo-muted': R(0.10, [
      sw(390, 288, 80, 83, 0.5), tn(694, 116, 0.32), nz(145, 0.57, { lp: 0.37 }),
    ], { peak: 0.63, drive: 1.1 }),
    'deep-kick': R(0.46, [
      sw(123, 47, 47, 8.8, 1), sw(215, 94, 56, 24, 0.29),
      tn(151, 33, 0.1), nz(235, 0.16, { lp: 0.46 }),
    ], { peak: 0.97, drive: 1.36 }),
  };
  // Aliases: effect names used by identities that live in the legacy fxPCM table (pinata-whack, plush-squish, pad-punch,
  // sleigh-jingle, web-thwip, coin-ding...) simply fall back to it when a kit has no override.
  function recipeFor(kitId, kind) { return KITS[kitId]?.[kind] || COMMON[kind] || null; }
  function kitPCM(kitId, kind, rate = 44100) { const r = recipeFor(kitId, kind); return r ? renderRecipe(r, rate) : null; }
  const kitNames = kitId => KITS[kitId] ? [...new Set([...Object.keys(KITS[kitId]), ...Object.keys(COMMON)])] : [];

  // ── Pitched voices (single-cycle wavetables + envelope, filter sweep and vibrato) ────────────
  const harm = (w, n = 12, duty = 0.5) => {
    if (Array.isArray(w)) return w;
    return Array.from({ length: n }, (_, k) => {
      const h = k + 1;
      if (w === 'saw') return 1 / h;
      if (w === 'sq') return h % 2 ? 1 / h : 0;
      if (w === 'tri') return h % 2 ? ((h - 1) / 2 % 2 ? -1 : 1) / (h * h) : 0;
      if (w === 'pulse') return Math.sin(h * Math.PI * duty) / h;
      return h === 1 ? 1 : 0;
    });
  };
  function wavePCM(spec, size = 1024) {
    const h = harm(spec.h || spec.w || 'sine', spec.n || 12, spec.duty), data = new Float32Array(size), norm = h.reduce((a, b) => a + Math.abs(b), 0) || 1;
    for (let i = 0; i < size; i++) { let v = 0; for (let k = 0; k < h.length; k++) if (h[k]) v += Math.sin(TAU * i / size * (k + 1)) * h[k]; data[i] = v / norm; }
    return data;
  }
  // a: attack s, d: decay s, s: sustain ratio, lp: [startK, endK, seconds, Q] relative to the note frequency, vib: [cents, Hz, delay s].
  const V = (w, o) => ({ w, n: 12, a: 0.004, d: 0.12, s: 0.5, g: 1, ...o });
  const BANKS = {
    classic: {
      stab: V('saw', { n: 10, d: 0.08, s: 0.3, lp: [6, 1.4, 0.14, 1.4], g: 1.6 }), clav: V('pulse', { duty: 0.2, n: 14, a: 0.002, d: 0.07, s: 0.12, lp: [5, 1.5, 0.08, 1], g: 1.7 }),
      lead: V('sq', { n: 10, d: 0.16, s: 0.35, lp: [4, 1.8, 0.18, 1], g: 1.5 }), pluck: V('sine', { h: [1, 0.42, 0.2, 0.09, 0.045], d: 0.1, s: 0.4 }),
    },
    spider: {
      bass: V('saw', { n: 10, a: 0.003, d: 0.14, s: 0.55, lp: [5, 1.3, 0.2, 2], g: 2.4 }), stab: V('saw', { n: 12, a: 0.004, d: 0.09, s: 0.25, lp: [6, 1.2, 0.16, 1.6], vib: [10, 6, 0.1], g: 1.8 }),
      lead: V([1, 0, 0, 0.3, 0, 0, 0.1], { a: 0.004, d: 0.32, s: 0.4, vib: [14, 5.5, 0.12], g: 1.6 }), pluck: V([1, 0, 0, 0.3, 0, 0, 0.1], { a: 0.003, d: 0.24, s: 0.2, vib: [10, 5.5, 0.1], g: 1.6 }),
      pad: V('saw', { n: 6, a: 0.16, d: 0.4, s: 0.7, lp: [2.5, 1.5, 0.6, 0.8], g: 2 }),
    },
    chip: {
      bass: V('tri', { n: 11, a: 0.002, d: 0.1, s: 0.6, g: 2.4 }), lead: V('pulse', { duty: 0.25, n: 18, a: 0.002, d: 0.09, s: 0.6, vib: [18, 6.5, 0.18], g: 1.4 }),
      arp: V('pulse', { duty: 0.125, n: 18, a: 0.002, d: 0.05, s: 0.4, g: 1.3 }), pluck: V('sq', { n: 12, a: 0.002, d: 0.07, s: 0.5, g: 1.4 }),
    },
    latin: {
      bass: V([1, 0.45, 0.2, 0.08], { a: 0.004, d: 0.14, s: 0.5, g: 2.4 }), accordion: V([1, 0.7, 0.55, 0.4, 0.3, 0.2, 0.12], { a: 0.02, d: 0.2, s: 0.8, vib: [12, 5.5, 0.05], g: 1.5 }),
      lead: V([1, 0, 0, 0.35, 0, 0, 0, 0.12], { a: 0.002, d: 0.2, s: 0.12, g: 1.7 }), brass: V('saw', { n: 10, a: 0.02, d: 0.18, s: 0.7, lp: [3, 1.6, 0.12, 1.2], g: 1.7 }),
      pluck: V([1, 0, 0, 0.35, 0, 0, 0, 0.12], { a: 0.002, d: 0.16, s: 0.1, g: 1.7 }),
    },
    sleigh: {
      bass: V([1, 0.35, 0.12], { a: 0.004, d: 0.14, s: 0.5, g: 2.4 }), lead: V([1, 0, 0, 0, 0.25, 0, 0.12], { a: 0.002, d: 0.3, s: 0.2, g: 1.7 }),
      celesta: V([1, 0.12, 0, 0.2, 0, 0.05], { a: 0.002, d: 0.22, s: 0.1, g: 1.6 }), strings: V('saw', { n: 6, a: 0.25, d: 0.5, s: 0.8, lp: [2, 1.2, 0.6, 0.7], vib: [10, 5, 0.3], g: 1.9 }),
      pluck: V([1, 0, 0, 0, 0.25, 0, 0.12], { a: 0.002, d: 0.22, s: 0.15, g: 1.7 }), pad: V('tri', { n: 9, a: 0.2, d: 0.4, s: 0.7, g: 1.9 }),
    },
    taiko: {
      bass: V([1, 0.3, 0.05], { a: 0.006, d: 0.3, s: 0.6, g: 2.4 }), drone: V([1, 0.5, 0.1, 0, 0.15], { a: 0.25, d: 0.6, s: 0.85, vib: [6, 4, 0.4], g: 1.9 }),
      koto: V([1, 0.6, 0.4, 0.3, 0.2, 0.1], { a: 0.002, d: 0.2, s: 0.03, lp: [8, 2, 0.1, 1], g: 1.6 }),
      lead: V([1, 0.15, 0.05], { a: 0.06, d: 0.3, s: 0.7, vib: [22, 5, 0.2], g: 2 }), pluck: V([1, 0.6, 0.4, 0.3, 0.2, 0.1], { a: 0.002, d: 0.16, s: 0.03, lp: [8, 2, 0.1, 1], g: 1.6 }),
    },
    factory: {
      acid: V('saw', { n: 10, a: 0.003, d: 0.14, s: 0.45, lp: [8, 1.4, 0.1, 5], g: 1.8 }), bell: V([1, 0, 0, 0.5, 0, 0.3, 0, 0.18], { a: 0.002, d: 0.3, s: 0.05, g: 1.6 }),
      bass: V('saw', { n: 8, a: 0.003, d: 0.12, s: 0.5, lp: [6, 1.3, 0.08, 3], g: 2.2 }), stab: V('saw', { n: 10, d: 0.08, s: 0.2, lp: [6, 1.3, 0.1, 1.6], g: 1.6 }),
      pad: V('saw', { n: 6, a: 0.2, d: 0.4, s: 0.7, lp: [2.2, 1.2, 0.6, 0.8], g: 1.9 }), arp: V('pulse', { duty: 0.125, n: 16, a: 0.002, d: 0.05, s: 0.3, g: 1.3 }),
      pluck: V([1, 0.5, 0.3, 0.15], { a: 0.002, d: 0.14, s: 0.05, g: 1.7 }), lead: V('sq', { n: 10, d: 0.18, s: 0.4, lp: [6, 2, 0.14, 1.5], g: 1.5 }),
    },
    duo: {
      clav: V('pulse', { duty: 0.2, n: 14, a: 0.002, d: 0.08, s: 0.1, lp: [5, 1.5, 0.08, 1], g: 1.7 }), pluck: V([1, 0.42, 0.2, 0.09], { a: 0.002, d: 0.12, s: 0.05, g: 1.7 }),
      lead: V('sq', { n: 10, d: 0.2, s: 0.4, lp: [5, 2, 0.15, 1.5], g: 1.5 }), bell: V([1, 0, 0, 0.5, 0, 0.3], { a: 0.002, d: 0.3, s: 0.05, g: 1.6 }),
      bass: V([1, 0.5, 0.25, 0.1], { a: 0.004, d: 0.14, s: 0.5, g: 2.4 }), stab: V('saw', { n: 10, a: 0.01, d: 0.1, s: 0.4, lp: [3, 2, 0.1, 1.2], g: 1.6 }),
      pad: V('tri', { n: 9, a: 0.2, d: 0.4, s: 0.7, g: 1.9 }), arp: V('pulse', { duty: 0.25, n: 14, a: 0.002, d: 0.06, s: 0.3, g: 1.3 }),
    },
    rock: {
      bass: V([1, 0.45, 0.2, 0.08], { a: 0.004, d: 0.16, s: 0.5, g: 2.4 }), chug: V('saw', { n: 8, a: 0.002, d: 0.08, s: 0.1, lp: [6, 1.5, 0.05, 1.2], g: 1.6 }),
      guitar: V('saw', { n: 10, a: 0.003, d: 0.4, s: 0.4, lp: [5, 1.4, 0.2, 1], g: 1.6 }), organ: V([1, 0.4, 0, 0.2], { a: 0.03, d: 0.1, s: 0.85, g: 1.8 }),
      lead: V('saw', { n: 10, a: 0.006, d: 0.2, s: 0.5, lp: [5, 2.5, 0.12, 1.4], g: 1.5 }),
    },
    fair: {
      tuba: V('saw', { n: 8, a: 0.012, d: 0.12, s: 0.6, lp: [3, 1.2, 0.1, 1.5], g: 2.4 }), bass: V('saw', { n: 8, a: 0.012, d: 0.12, s: 0.6, lp: [3, 1.2, 0.1, 1.5], g: 2.4 }),
      marimba: V([1, 0, 0, 0.4], { a: 0.002, d: 0.3, s: 0.02, g: 1.7 }), xylo: V([1, 0, 0.5, 0, 0.2], { a: 0.001, d: 0.15, s: 0.02, g: 1.7 }),
      glock: V([1, 0.12, 0, 0.2, 0, 0.05], { a: 0.002, d: 0.3, s: 0.05, g: 1.6 }), calliope: V('pulse', { duty: 0.25, n: 14, a: 0.01, d: 0.1, s: 0.8, g: 1.3 }),
      pluck: V([1, 0.4, 0.2, 0.1], { a: 0.002, d: 0.12, s: 0.05, g: 1.7 }), stab: V('pulse', { duty: 0.25, n: 14, a: 0.01, d: 0.1, s: 0.6, g: 1.3 }),
    },
    soft: {
      bass: V([1, 0.2], { a: 0.008, d: 0.2, s: 0.7, g: 2.6 }), epiano: V([1, 0, 0.12, 0, 0.35, 0, 0.05], { a: 0.003, d: 0.4, s: 0.25, vib: [5, 4.5, 0.2], g: 1.8 }),
      lead: V([1, 0, 0.45, 0, 0, 0.12], { a: 0.002, d: 0.3, s: 0.1, g: 1.8 }), pad: V('tri', { n: 9, a: 0.22, d: 0.5, s: 0.8, lp: [3, 2, 0.5, 0.6], g: 1.9 }),
      musicbox: V([1, 0, 0.25, 0, 0, 0.2], { a: 0.002, d: 0.2, s: 0.05, g: 1.6 }), pluck: V([1, 0, 0.25, 0, 0, 0.2], { a: 0.002, d: 0.2, s: 0.05, g: 1.6 }),
    },
  };
  const voiceSpec = (bank, name) => BANKS[bank]?.[name] || BANKS[bank]?.pluck || null;
  const voiceKey = spec => `${spec.w}|${spec.n}|${spec.duty || ''}|${Array.isArray(spec.h) ? spec.h.join(',') : ''}`;

  // ── Identity arrangement ───────────────────────────────────────────────────────────────────────
  const CHORD_ROOT_HZ = 130.81278265; // C3
  function frameFor(identity, at, phase, seed) {
    const songs = songsApi(); if (songs && songs.songOf(identity)) return songs.frameAt(identity, at, phase);
    const sc = identity.score, beatMs = phase.beatMs || 500, start = phase.stageStartMs || 0;
    const sw = identity.feel?.swing || 0;
    const beat = Math.max(0, (at - start) / beatMs), bar = Math.floor((beat + 1e-7) / 4);
    const stage = Math.max(1, phase.stage || 1), prog = sc.prog[((seed >>> 0) + stage - 1) % sc.prog.length];
    const index = Math.floor((bar + 4 * (stage - 1)) / (sc.chordBars || 2)) % prog.length;
    const root = CHORD_ROOT_HZ * Math.pow(2, sc.rootSemi / 12);
    return { beatMs, start, beat, bar, root, sw, chord: prog[index], hz: s => root * Math.pow(2, s / 12) };
  }
  // Nearest chord tone (any octave) to a scale note: strong steps never clash with the harmony.
  function snapToChord(semi, chord) {
    let best = semi, bestDistance = Infinity;
    for (const tone of chord) for (let o = -2; o <= 2; o++) { const c = tone + 12 * o, d = Math.abs(c - semi); if (d < bestDistance || (d === bestDistance && c > best)) { best = c; bestDistance = d; } }
    return best;
  }
  const stepVelocity = Identity?.stepVelocity || (ch => (ch >= '1' && ch <= '9') ? (ch.charCodeAt(0) - 48) / 9 : 0);
  function phaseEnergy(phase, heat = 0) { return Math.min(4, (phase.learning ? 0 : Math.min(3, Math.floor((phase.stage || 1) / 2))) + (heat >= 2 ? 1 : 0)); }
  const ROLE_GAIN = { kick: 0.6, snare: 0.6, hat: 0.65, tom: 0.6, cym: 0.55, perc: 0.65, bass: 1.2, comp: 4.6, pad: 3, arp: 1.9, lead: 1 };
  // Pure: events in [from, to). `heat(phase, bar)` lets the live combo lift the arrangement one bar at a time.
  function identityEvents({ identity, from = 0, to = 1000, seed = 0, phases = [], notes = [], heat = 0 } = {}) {
    const sc = identity?.score; if (!sc) return [];
    const song = songsApi()?.songOf(identity) ? songsApi() : null, groove = song?.songOf(identity)?.kind === 'groove';
    const lanes = identity.sound?.lanes || ['kick', 'snare', 'tom-high', 'ride'], bank = identity.sound?.voices || 'classic', sw = identity.feel?.swing || 0;
    const nearby = notes.filter(n => n.at >= from - 600 && n.at < to + 600), events = [], heatOf = typeof heat === 'function' ? heat : () => heat;
    for (const phase of phases) {
      const start = phase.stageStartMs || 0, end = Math.min(to, phase.nextStageAt ?? Infinity), beatMs = phase.beatMs || 500, hole = beatMs / 8;
      const total = phase.nextStageAt != null && Number.isFinite(phase.nextStageAt) ? phase.nextStageAt : null;
      for (let tick = Math.max(0, Math.floor((from - start) / beatMs * 4) - 2); ; tick++) {
        const at = start + Identity.swingBeat(tick / 4, sw) * beatMs;
        if (at >= end) break;
        if (at < from) continue;
        const slot = tick % 16, bar = Math.floor(tick / 16), fillBar = bar % 4 === 3, odd = bar % 2 === 1, step = beatMs / 4000;
        const energy = song ? song.energyOf(identity, phase, bar, heatOf(phase, bar)) : phaseEnergy(phase, heatOf(phase, bar)), frame = frameFor(identity, at, phase, seed), target = nearby.find(n => Math.abs(n.at - at) < beatMs / 8);
        // Songs balance the band by role (measured with scripts/browser/render-palm-audio.cjs stems): melody and harmony must be audible.
        const mix = role => (song ? song.moodMix(frame.mood, role, frame.song) * (ROLE_GAIN[role] || 1) : 1);
        const add = (key, e) => events.push({ id: `i:${identity.id}:${start}:${tick}:${key}`, at, layer: key, ...e });
        const isHole = drum => nearby.some(n => Math.abs(n.at - at) < hole && (n.gesture === 'pair' ? drum === 'snare' : n.lanes.some(l => lanes[l] === drum)));
        const pick = L => { const pat = fillBar && L.f ? L.f : odd && L.q ? L.q : L.p; return pat ? stepVelocity(pat[slot]) : 0; };
        const gate = L => (L.min || 0) <= energy && (L.max ?? 9) >= energy;
        // Drums and percussion.
        for (const L of sc.drums || []) {
          if (!gate(L) || (L.bars && (bar % L.bars) !== 0)) continue;
          const level = mix(song ? song.roleOf(L.d) : ''), v = pick(L) * level; if (v < 0.04 || (!L.fx && isHole(L.d))) continue;
          add('d:' + L.d, { drum: L.d, ...(L.fx ? { fx: true } : {}), velocity: Math.round(v * 0.86 * 100) / 100 });
        }
        // Bass riff relative to the chord root.
        const B = sc.bass;
        if (B && (B.min || 0) <= energy && mix('bass') >= 0.04) {
          const riff = (fillBar || odd) && B.b ? B.b : B.a;
          for (const [s, interval, len, vel] of riff) if (s === slot) add('b:' + s, { voice: 'bass', bank, frequency: frame.hz(frame.chord[0] + interval + (B.oct ?? -12) - (B.fold != null && frame.chord[0] > B.fold ? 12 : 0)), duration: Math.min(0.7, len * step * 0.96), velocity: Math.round(vel / 9 * 0.17 * (target ? 1.12 : 1) * mix('bass') * 1000) / 1000 });
        }
        // Chord hits (comp and stab share the representation).
        for (const key of ['comp', 'stab']) {
          const C = sc[key]; if (!C || (C.min || 0) > energy) continue;
          const v = pick(C) * mix('comp'); if (v < 0.04) continue;
          (C.pick ? C.pick.map(k => frame.chord[k]).filter(n => n != null) : frame.chord).forEach((n, i) => add(`${key}:${i}`, { voice: C.v, bank, frequency: frame.hz(n + (C.oct || 0)), duration: Math.min(0.5, (C.len || 1) * step), velocity: Math.round(v * C.vel * 1000) / 1000, delay: (C.strum || 0) * i / 1000 }));
        }
        // Pad: one sustained chord per chord change.
        const P = sc.pad;
        const chordBars = song ? 1 : (sc.chordBars || 2);
        if (P && energy >= (P.min || 0) && slot === 0 && bar % chordBars === 0 && mix('pad') >= 0.04) frame.chord.forEach((n, i) => add('pad:' + i, { voice: P.v, bank, frequency: frame.hz(n), duration: Math.min(3.2, beatMs * 4 * chordBars / 1000 * 0.96), velocity: P.vel * mix('pad') }));
        // Arpeggio.
        const A = sc.arp;
        if (A && energy >= (A.min || 0) && slot % (A.rate || 1) === 0 && mix('arp') >= 0.04) {
          const idx = Math.floor(slot / (A.rate || 1)) + bar * 8, tone = frame.chord[A.shape[idx % A.shape.length] % frame.chord.length];
          add('arp', { voice: A.v, bank, frequency: frame.hz(tone + (A.oct ?? 12)), duration: Math.min(0.4, (A.rate || 1) * step * 0.92), velocity: A.vel * (target ? 0.6 : 1) * mix('arp') });
        }
        // Hook: scale degrees snapped to the chord on strong steps; the answer bar changes the contour.
        const Hk = song && !groove ? null : sc.hook; // a pitched song plays its riff (below) instead of one repeating bar; a groove song keeps its guitar riff
        if (Hk && energy >= (Hk.min || 0)) {
          const deg = (odd ? Hk.b : Hk.a)[slot];
          if (deg != null) {
            let semi = Identity.scaleSemitone(sc.scale, deg);
            if ((Hk.snap || []).includes(slot)) semi = snapToChord(semi, frame.chord);
            add('hook', { voice: Hk.v, bank, frequency: frame.hz(semi + (Hk.oct ?? 12)), duration: Math.min(0.6, (Hk.len || 1.5) * step), velocity: Hk.vel * (target ? 0.5 : 1), ...(Hk.alt ? { pan: odd ? 0.42 : -0.42 } : {}) });
          }
        }
        // Section marks and the build into the next stage.
        const M = sc.marks;
        if (M && slot === 0 && energy >= 1 && (bar % (M.every || 4) === 0)) add('mark', { drum: M.d, velocity: M.vel });
        if (sc.build && energy >= 1 && total != null) {
          const left = total - at;
          if (left > 0 && left <= beatMs * 2 && slot % 2 === 0) add('build', { drum: sc.build.drum, velocity: Math.round((0.28 + 0.5 * (1 - left / (beatMs * 2))) * 100) / 100, ...(sc.build.drum === 'conga-hi' || sc.build.drum === 'clap' ? { fx: true } : {}) });
          if (left > beatMs * 1.75 && left <= beatMs * 2 + 1e-6 && slot % 2 === 0 && sc.build.fx) add('riser', { drum: sc.build.fx, fx: true, velocity: 0.5 });
        }
        // A pre-chorus ends in its own roll and riser even inside an eight-bar stage, so the drop is announced.
        if (song && sc.build && frame.mood === 'pre' && energy >= 1) {
          const cellEnd = start + (Math.floor(tick / 64) + 1) * 16 * beatMs, left = cellEnd - at;
          if (cellEnd < (total ?? Infinity) - 1 && left > 0 && left <= beatMs * 2) {
            if (slot % 2 === 0) add('cbuild', { drum: sc.build.drum, velocity: Math.round((0.3 + 0.5 * (1 - left / (beatMs * 2))) * 100) / 100, ...(sc.build.drum === 'conga-hi' || sc.build.drum === 'clap' ? { fx: true } : {}) });
            if (left > beatMs * 1.75 && slot % 2 === 0 && sc.build.fx) add('criser', { drum: sc.build.fx, fx: true, velocity: 0.5 });
          }
        }
      }
    }
    // The song's riff: every note the chart leaves to the band, on the same grid and chord as the chart.
    if (song) for (const e of song.ghostEvents({ identity, from, to, phases, notes, heat })) events.push(e);
    return events;
  }

  const api = { renderRecipe, kitPCM, kitNames, recipeFor, KITS, COMMON, BANKS, voiceSpec, voiceKey, wavePCM, harm, identityEvents, snapToChord, frameFor, phaseEnergy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatSound = api;
})(typeof window === 'undefined' ? globalThis : window);
