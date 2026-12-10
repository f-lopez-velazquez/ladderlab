/* PALM BEAT instruments (7.16.0): original synthesized voices for every sound world.
   Four engines, all rendered from formulas (no samples, network or licences):
     sub      detuned oscillators through a filter envelope (brass, leads, basses, pads, reeds, breath)
     fm       two-operator frequency modulation (bells, tines, marimbas, vibraphone)
     ks       Karplus-Strong plucked string pre-rendered per pitch (guitar, koto, harp, upright bass)
     formant  a saw stack through vowel resonators (choir)
   `play` builds a short Web Audio graph per note on the audio clock; `ksPCM` is pure and testable. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ── Karplus-Strong ───────────────────────────────────────────────────────────────────────────────
  // decay: loop gain, damp: 0.5 = classic averaging (darker as it rises), bright: excitation tone, pick: pick position (comb).
  function ksPCM(freq, o = {}, rate = 44100) {
    const N = Math.max(4, Math.round(rate / freq - 0.5)), actual = rate / (N + 0.5), len = Math.max(N * 3, Math.ceil((o.dur || 0.8) * rate));
    const out = new Float32Array(len), decay = o.decay ?? 0.996, damp = clamp(o.damp ?? 0.5, 0.05, 0.95), bright = clamp(o.bright ?? 0.6, 0.05, 1), pick = clamp(o.pick ?? 0.3, 0.02, 0.9);
    let seed = (Math.imul(N, 2654435761) ^ 0x9E3779B9) >>> 0, lp = 0;
    for (let i = 0; i < N; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const r = seed / 2147483648 - 1; lp += bright * (r - lp); out[i] = lp; }
    const p = Math.max(1, Math.floor(pick * N)); // pick position: removing the comb makes the string sound plucked, not hit
    for (let i = N - 1; i >= p; i--) out[i] -= out[i - p] * 0.55;
    let mean = 0; for (let i = 0; i < N; i++) mean += out[i]; mean /= N; for (let i = 0; i < N; i++) out[i] -= mean;
    for (let n = N; n < len; n++) out[n] = decay * ((1 - damp) * out[n - N] + damp * (n - N - 1 >= 0 ? out[n - N - 1] : out[N - 1]));
    let peak = 1e-9; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
    const fade = Math.floor(rate * 0.03); for (let i = 0; i < len; i++) out[i] = out[i] / peak * 0.9 * (i > len - fade ? (len - i) / fade : 1);
    return { pcm: out, hz: actual, period: N };
  }

  // ── Patches ──────────────────────────────────────────────────────────────────────────────────────
  // sub:  osc [[wave, freq multiple, cents, gain]], amp [attack, decay, sustain, release] seconds / level, lp/bp [start, end multiples
  //       of the note, time constant s, Q], vib [cents, Hz, delay s], scoop [semitones, s], noise [gain, band multiple, Q], g output gain.
  // fm:   c carrier multiple, m modulator multiple, idx modulation index (x frequency), tau index decay s, amp as above (perc: decays ignoring the gate).
  // ks:   decay, damp, bright, pick, dur seconds, lp [multiple] plus amp [attack, hold release].
  const sub = (osc, o) => ({ k: 'sub', osc, amp: [0.004, 0.12, 0.6, 0.08], g: 1, ...o });
  const fm = (o) => ({ k: 'fm', c: 1, m: 2, idx: 2, tau: 0.15, amp: [0.002, 0.4, 0, 0.1], perc: true, g: 1, ...o });
  const ks = (o) => ({ k: 'ks', amp: [0.002, 0.9, 0.12], g: 1, ...o });
  const PATCHES = {
    classic: {
      stab: sub([['sawtooth', 1, -7, 0.5], ['sawtooth', 1, 7, 0.5], ['square', 0.5, 0, 0.3]], { amp: [0.003, 0.09, 0.3, 0.05], lp: [7, 1.3, 0.07, 3], g: 1.5 }),
      clav: sub([['pulse20', 1, 0, 1]], { amp: [0.002, 0.07, 0.1, 0.03], lp: [5, 1.5, 0.05, 1.5], g: 1.8 }),
      lead: sub([['square', 1, -5, 0.5], ['sawtooth', 1, 5, 0.4]], { amp: [0.004, 0.16, 0.4, 0.08], lp: [6, 2, 0.12, 2], vib: [10, 5.5, 0.15], g: 1.4 }),
      pluck: sub([['sawtooth', 1, 0, 0.7], ['triangle', 2, 0, 0.3]], { amp: [0.002, 0.14, 0.04, 0.05], lp: [6, 1.2, 0.05, 1], g: 1.7 }),
      bass: sub([['sawtooth', 1, 0, 0.55], ['sine', 0.5, 0, 0.8]], { amp: [0.004, 0.16, 0.5, 0.06], lp: [6, 1.5, 0.08, 4], g: 2 }),
    },
    spider: {
      bass: sub([['sawtooth', 1, 0, 0.6], ['square', 0.5, 0, 0.5]], { amp: [0.003, 0.18, 0.45, 0.07], lp: [7, 1.5, 0.07, 3], sat: 0.2, g: 2.1 }),
      stab: sub([['sawtooth', 1, -8, 0.5], ['sawtooth', 1, 8, 0.5]], { amp: [0.004, 0.1, 0.3, 0.05], lp: [5.5, 1.3, 0.12, 1.6], vib: [10, 6, 0.1], g: 1.5 }),
      pad: sub([['sawtooth', 1, -9, 0.4], ['sawtooth', 1, 0, 0.4], ['sawtooth', 1, 9, 0.4]], { amp: [0.2, 0.4, 0.7, 0.5], lp: [2.6, 1.2, 0.5, 0.7], g: 1.3 }),
      pluck: ks({ decay: 0.986, damp: 0.5, bright: 0.55, pick: 0.3, dur: 0.55, amp: [0.002, 0.45, 0.06], g: 1.5 }),
      twang: ks({ decay: 0.996, damp: 0.42, bright: 0.85, pick: 0.14, dur: 0.95, amp: [0.002, 0.8, 0.12], vib: [14, 5.5, 0.22], g: 1.6 }),
      vibes: fm({ c: 1, m: 4, idx: 1.4, tau: 0.09, amp: [0.002, 1.1, 0, 0.3], trem: [0.22, 5.2], g: 1.4 }),
      brass: sub([['sawtooth', 1, -8, 0.5], ['sawtooth', 1, 0, 0.45], ['sawtooth', 1, 8, 0.5]], { amp: [0.02, 0.09, 0.8, 0.1], lp: [1.8, 6, 0.06, 1.2], scoop: [-0.9, 0.05], vib: [12, 5.5, 0.15], g: 1.2 }),
      lead: sub([['sawtooth', 1, -6, 0.5], ['square', 1, 6, 0.35]], { amp: [0.004, 0.2, 0.45, 0.1], lp: [6, 2.5, 0.1, 2], vib: [14, 5.5, 0.12], g: 1.3 }),
    },
    chip: {
      bass: sub([['triangle', 1, 0, 1]], { amp: [0.001, 0.1, 0.65, 0.03], g: 2.2 }),
      lead: sub([['pulse25', 1, 0, 0.7], ['pulse12', 1, 5, 0.35]], { amp: [0.001, 0.07, 0.55, 0.03], vib: [14, 6.2, 0.12], scoop: [-0.5, 0.025], g: 1.2 }),
      arp: sub([['pulse12', 1, 0, 1]], { amp: [0.001, 0.05, 0.4, 0.02], g: 1.1 }),
      pluck: sub([['square', 1, 0, 1]], { amp: [0.001, 0.09, 0, 0.02], g: 1.1 }),
    },
    latin: {
      bass: ks({ decay: 0.992, damp: 0.62, bright: 0.35, pick: 0.5, dur: 0.6, amp: [0.003, 0.5, 0.08], g: 2.4 }),
      accordion: sub([['sawtooth', 1, -9, 0.4], ['sawtooth', 1, 0, 0.3], ['square', 1, 9, 0.3]], { amp: [0.03, 0.1, 0.85, 0.08], lp: [4, 3, 0.1, 0.8], vib: [8, 5.5, 0.1], trem: [0.14, 6], g: 1.2 }),
      brass: sub([['sawtooth', 1, -6, 0.5], ['sawtooth', 1, 6, 0.5]], { amp: [0.014, 0.07, 0.75, 0.07], lp: [2, 7.5, 0.04, 2], scoop: [-0.8, 0.04], vib: [14, 5.5, 0.12], g: 1.3 }),
      lead: sub([['sawtooth', 1, -5, 0.5], ['square', 1, 5, 0.4]], { amp: [0.01, 0.08, 0.7, 0.08], lp: [2.4, 8, 0.04, 2.4], scoop: [-1, 0.045], vib: [16, 5.7, 0.1], g: 1.25 }),
      pluck: ks({ decay: 0.992, damp: 0.5, bright: 0.7, pick: 0.35, dur: 0.55, amp: [0.002, 0.45, 0.06], g: 1.5 }),
    },
    sleigh: {
      bass: ks({ decay: 0.993, damp: 0.68, bright: 0.3, pick: 0.6, dur: 0.7, amp: [0.004, 0.6, 0.1], g: 2.4 }),
      lead: sub([['sawtooth', 1, -4, 0.4], ['triangle', 1, 4, 0.7]], { amp: [0.03, 0.12, 0.7, 0.12], lp: [2, 4, 0.08, 1], vib: [10, 5, 0.2], g: 1.4 }),
      celesta: fm({ c: 1, m: 4, idx: 1.1, tau: 0.07, amp: [0.002, 0.8, 0, 0.3], g: 1.5 }),
      strings: sub([['sawtooth', 1, -12, 0.35], ['sawtooth', 1, 0, 0.35], ['sawtooth', 1, 12, 0.35]], { amp: [0.25, 0.3, 0.85, 0.4], lp: [2.6, 1.8, 0.5, 0.7], vib: [8, 5, 0.3], g: 1.2 }),
      pluck: ks({ decay: 0.997, damp: 0.45, bright: 0.9, pick: 0.2, dur: 1.1, amp: [0.002, 1, 0.14], g: 1.5 }),
      pad: sub([['triangle', 1, -6, 0.5], ['triangle', 1, 6, 0.5]], { amp: [0.2, 0.4, 0.7, 0.4], g: 1.6 }),
    },
    taiko: {
      bass: sub([['sine', 1, 0, 0.9], ['triangle', 1, 0, 0.4]], { amp: [0.006, 0.5, 0.05, 0.2], scoop: [2.5, 0.05], g: 2.6, perc: true }),
      drone: sub([['sawtooth', 1, -10, 0.35], ['sawtooth', 1, 10, 0.35], ['sine', 0.5, 0, 0.6]], { amp: [0.5, 0.6, 0.9, 0.8], lp: [1.8, 1.3, 0.8, 0.9], vib: [6, 4, 0.4], g: 1.2 }),
      koto: ks({ decay: 0.994, damp: 0.52, bright: 0.92, pick: 0.12, dur: 1, amp: [0.002, 0.85, 0.12], g: 1.6 }),
      shaku: sub([['sine', 1, 0, 0.9], ['sine', 2, 0, 0.16], ['sine', 3, 0, 0.06]], { amp: [0.09, 0.15, 0.85, 0.22], vib: [30, 5, 0.14], scoop: [-1.6, 0.09], noise: [0.5, 3, 1.6], g: 1.8 }),
      bell: fm({ c: 1, m: 2.76, idx: 2.2, tau: 0.5, amp: [0.002, 1.6, 0, 0.4], g: 1.2 }),
      lead: sub([['sine', 1, 0, 0.9], ['sine', 2, 0, 0.16]], { amp: [0.09, 0.15, 0.85, 0.22], vib: [30, 5, 0.14], scoop: [-1.6, 0.09], noise: [0.5, 3, 1.6], g: 1.8 }),
      pluck: ks({ decay: 0.994, damp: 0.52, bright: 0.92, pick: 0.12, dur: 1, amp: [0.002, 0.85, 0.12], g: 1.6 }),
    },
    // Turno nocturno: acid line, steel bells, a gritty bass and a sawtooth pad: the night shift at full load.
    factory: {
      acid: sub([['sawtooth', 1, 0, 0.9]], { amp: [0.003, 0.14, 0.45, 0.05], lp: [9, 1.2, 0.12, 7], sat: 0.15, g: 0.7 }),
      bell: fm({ c: 1, m: 3.5, idx: 1.6, tau: 0.35, amp: [0.002, 0.9, 0, 0.25], g: 1.3 }),
      bass: sub([['sawtooth', 1, 0, 0.6], ['square', 0.5, 0, 0.55]], { amp: [0.003, 0.14, 0.5, 0.06], lp: [5, 1.4, 0.07, 3], sat: 0.25, g: 0.9 }),
      stab: sub([['sawtooth', 1, -9, 0.5], ['sawtooth', 1, 9, 0.5]], { amp: [0.004, 0.1, 0.25, 0.05], lp: [6, 1.2, 0.12, 2], g: 1.5 }),
      pad: sub([['sawtooth', 1, -11, 0.4], ['sawtooth', 1, 0, 0.4], ['sawtooth', 1, 11, 0.4]], { amp: [0.22, 0.4, 0.7, 0.5], lp: [2.4, 1.2, 0.5, 0.8], g: 1.3 }),
      arp: sub([['pulse12', 1, 0, 1]], { amp: [0.001, 0.05, 0.35, 0.02], g: 1.1 }),
      pluck: ks({ decay: 0.99, damp: 0.5, bright: 0.7, pick: 0.25, dur: 0.5, amp: [0.002, 0.4, 0.06], g: 1.5 }),
      lead: sub([['square', 1, -6, 0.5], ['sawtooth', 1, 6, 0.4]], { amp: [0.004, 0.18, 0.45, 0.08], lp: [6, 2.2, 0.1, 2], vib: [12, 5.5, 0.12], g: 1.3 }),
    },
    // Doble turno: a round electro-funk bass, clavinet, two-voice lead and glass bells.
    duo: {
      clav: sub([['pulse20', 1, 0, 1]], { amp: [0.002, 0.07, 0.1, 0.03], lp: [5, 1.5, 0.05, 1.5], g: 1.8 }),
      lead: sub([['sawtooth', 1, -5, 0.5], ['square', 1, 5, 0.4]], { amp: [0.006, 0.16, 0.5, 0.1], lp: [4, 2.5, 0.1, 2], vib: [10, 5.5, 0.14], g: 1.35 }),
      pluck: ks({ decay: 0.992, damp: 0.5, bright: 0.65, pick: 0.3, dur: 0.5, amp: [0.002, 0.4, 0.06], g: 1.5 }),
      bell: fm({ c: 1, m: 2, idx: 1, tau: 0.25, amp: [0.002, 0.8, 0, 0.25], g: 1.4 }),
      bass: sub([['sine', 1, 0, 0.9], ['sawtooth', 1, 0, 0.3]], { amp: [0.004, 0.2, 0.55, 0.08], lp: [4, 2, 0.1, 1.5], g: 2.3 }),
      stab: sub([['sawtooth', 1, -7, 0.5], ['sawtooth', 1, 7, 0.5]], { amp: [0.006, 0.1, 0.35, 0.06], lp: [3, 2, 0.1, 1.2], g: 1.5 }),
      pad: sub([['triangle', 1, -8, 0.4], ['triangle', 1, 0, 0.4], ['triangle', 1, 8, 0.4]], { amp: [0.22, 0.5, 0.8, 0.5], lp: [3, 2, 0.5, 0.6], g: 1.5 }),
      arp: sub([['pulse25', 1, 0, 1]], { amp: [0.001, 0.06, 0.3, 0.02], g: 1.1 }),
    },
    // Drum Session: an overdriven rock band. Picked bass, palm-muted and open power chords (plucked string through a saturator), organ, lead.
    rock: {
      bass: ks({ decay: 0.994, damp: 0.6, bright: 0.4, pick: 0.45, dur: 0.6, amp: [0.003, 0.5, 0.08], sat: 0.15, g: 1.0 }),
      chug: ks({ decay: 0.97, damp: 0.7, bright: 0.85, pick: 0.2, dur: 0.22, amp: [0.002, 0.18, 0.04], sat: 0.55, g: 0.5 }),
      guitar: ks({ decay: 0.996, damp: 0.5, bright: 0.9, pick: 0.15, dur: 0.9, amp: [0.002, 0.8, 0.12], sat: 0.5, g: 0.45 }),
      organ: sub([['sine', 1, 0, 0.7], ['sine', 2, 0, 0.4], ['sine', 4, 0, 0.2], ['square', 1, 0, 0.15]], { amp: [0.03, 0.1, 0.85, 0.12], vib: [6, 6, 0.1], trem: [0.18, 6.5], g: 1.2 }),
      lead: sub([['sawtooth', 1, -8, 0.5], ['sawtooth', 1, 8, 0.5]], { amp: [0.006, 0.2, 0.5, 0.1], lp: [5, 2.5, 0.12, 1.4], vib: [14, 5.5, 0.14], sat: 0.35, g: 0.5 }),
    },
    // Topo Loco: carnival. Oom-pah tuba, a calliope, wooden xylophone bars and a glockenspiel.
    fair: {
      tuba: sub([['sawtooth', 1, 0, 0.7], ['square', 0.5, 0, 0.45]], { amp: [0.012, 0.12, 0.6, 0.07], lp: [3, 1.2, 0.1, 1.5], g: 2.3 }),
      bass: sub([['sawtooth', 1, 0, 0.7], ['square', 0.5, 0, 0.45]], { amp: [0.012, 0.12, 0.6, 0.07], lp: [3, 1.2, 0.1, 1.5], g: 2.3 }),
      marimba: fm({ c: 1, m: 4, idx: 0.9, tau: 0.05, amp: [0.002, 0.55, 0, 0.15], g: 1.7 }),
      xylo: fm({ c: 1, m: 3, idx: 1.3, tau: 0.04, amp: [0.001, 0.28, 0, 0.1], g: 1.7 }),
      glock: fm({ c: 1, m: 3.5, idx: 1.1, tau: 0.2, amp: [0.002, 0.9, 0, 0.3], g: 1.5 }),
      calliope: sub([['pulse25', 1, 0, 0.7], ['square', 2, 0, 0.2]], { amp: [0.01, 0.1, 0.8, 0.08], vib: [10, 6, 0.1], trem: [0.1, 6], g: 1.2 }),
      pluck: ks({ decay: 0.99, damp: 0.4, bright: 0.9, pick: 0.12, dur: 0.5, amp: [0.002, 0.4, 0.08], g: 1.6 }),
      stab: sub([['pulse25', 1, 0, 0.7], ['square', 2, 0, 0.2]], { amp: [0.01, 0.1, 0.6, 0.06], g: 1.2 }),
    },
    soft: {
      bass: sub([['sine', 1, 0, 0.9], ['sawtooth', 1, 0, 0.18]], { amp: [0.008, 0.2, 0.6, 0.1], lp: [4, 2, 0.1, 1], g: 2.5 }),
      epiano: fm({ c: 1, m: 14, idx: 0.5, tau: 0.04, amp: [0.003, 0.7, 0.1, 0.25], trem: [0.1, 4.5], g: 1.7, perc: false }),
      lead: sub([['sawtooth', 1, -11, 0.4], ['sawtooth', 1, 0, 0.3], ['sawtooth', 1, 11, 0.4]], { amp: [0.004, 0.18, 0.4, 0.1], lp: [6, 3, 0.15, 1.2], vib: [12, 5.5, 0.18], g: 1.2 }),
      pad: sub([['triangle', 1, -8, 0.4], ['triangle', 1, 0, 0.4], ['triangle', 1, 8, 0.4]], { amp: [0.22, 0.5, 0.8, 0.5], lp: [3, 2, 0.5, 0.6], g: 1.5 }),
      musicbox: fm({ c: 1, m: 5.01, idx: 0.8, tau: 0.05, amp: [0.002, 0.55, 0, 0.2], g: 1.5 }),
      pluck: sub([['sine', 1, 0, 0.85], ['sine', 4, 0, 0.24]], { amp: [0.002, 0.28, 0, 0.05], scoop: [1.5, 0.02], g: 1.8, perc: true }),
    },
  };
  const patch = (bank, name) => PATCHES[bank]?.[name] || null;
  // Loudness trims in dB (K-weighted, measured by scripts/browser/measure-voices.cjs) so every patch sounds equally loud at equal velocity.
  const TRIM = {/*trim:start*/ 'classic.stab': -2.9, 'classic.clav': 5.3, 'classic.lead': -5.2, 'classic.pluck': 3.9, 'classic.bass': -8.6, 'spider.bass': -17.4, 'spider.stab': -1.3, 'spider.pad': -3.4, 'spider.pluck': 0.1, 'spider.twang': -2, 'spider.vibes': -8.6, 'spider.brass': -5.8, 'spider.lead': -4, 'chip.bass': -11.1, 'chip.lead': 1.9, 'chip.arp': 3.7, 'chip.pluck': 4.4, 'latin.bass': -9.6, 'latin.accordion': -4.8, 'latin.brass': -5.3, 'latin.lead': -5.9, 'latin.pluck': -1.9, 'sleigh.bass': -9.4, 'sleigh.lead': -7.2, 'sleigh.celesta': -7.1, 'sleigh.strings': 0.5, 'sleigh.pluck': -2.7, 'sleigh.pad': -6.9, 'taiko.bass': -10.1, 'taiko.drone': -2.3, 'taiko.koto': -1.4, 'taiko.shaku': -13.6, 'taiko.bell': -9, 'taiko.lead': -13.6, 'taiko.pluck': -1.4, 'factory.acid': -10.3, 'factory.bell': -8.4, 'factory.bass': -14.1, 'factory.stab': -1.7, 'factory.pad': -2.7, 'factory.arp': 3.5, 'factory.pluck': -1.4, 'factory.lead': -6.5, 'duo.clav': 4.2, 'duo.lead': -6.1, 'duo.pluck': -2, 'duo.bell': -8, 'duo.bass': -15.5, 'duo.stab': -3, 'duo.pad': -9.2, 'duo.arp': 3.8, 'rock.bass': -12.4, 'rock.chug': -8.3, 'rock.guitar': -9.6, 'rock.organ': -11.7, 'rock.lead': -10.2, 'fair.tuba': -12.4, 'fair.bass': -10.6, 'fair.marimba': -7.2, 'fair.xylo': -4.8, 'fair.glock': -8.9, 'fair.calliope': -4.9, 'fair.pluck': -1.9, 'fair.stab': -2.7, 'soft.bass': -14.9, 'soft.epiano': -9.5, 'soft.lead': -1, 'soft.pad': -8.1, 'soft.musicbox': -5.4, 'soft.pluck': -2.1 /*trim:end*/};
  const trimOf = (bank, name) => (api.trimEnabled === false ? 1 : Math.pow(10, (TRIM[bank + '.' + name] || 0) / 20));

  // ── Web Audio rendering ──────────────────────────────────────────────────────────────────────────
  const CTX = new WeakMap();
  const store = ctx => { let s = CTX.get(ctx); if (!s) { s = { waves: new Map(), ks: new Map(), noise: null }; CTX.set(ctx, s); } return s; };
  const auto = (param, method, ...args) => { try { param?.[method]?.(...args); } catch { /* automation is best effort on minimal implementations */ } };
  function pulseWave(ctx, name) {
    const s = store(ctx); if (s.waves.has(name)) return s.waves.get(name);
    const duty = Number(name.replace('pulse', '')) / 100 || 0.25, n = 48, real = new Float32Array(n + 1), imag = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    const wave = ctx.createPeriodicWave?.(real, imag) || null; s.waves.set(name, wave); return wave;
  }
  const noiseBuffer = ctx => {
    const s = store(ctx); if (s.noise) return s.noise;
    const n = Math.floor(ctx.sampleRate * 1.5), buffer = ctx.createBuffer(1, n, ctx.sampleRate), data = new Float32Array(n);
    let seed = 91823; for (let i = 0; i < n; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; data[i] = seed / 2147483648 - 1; }
    buffer.copyToChannel(data, 0); s.noise = buffer; return buffer;
  };
  function ksBuffer(ctx, key, freq, p) {
    const s = store(ctx), N = Math.max(4, Math.round(ctx.sampleRate / freq - 0.5)), id = `${key}|${N}`;
    if (!s.ks.has(id)) {
      const r = ksPCM(freq, p, ctx.sampleRate), buffer = ctx.createBuffer(1, r.pcm.length, ctx.sampleRate); buffer.copyToChannel(r.pcm, 0);
      s.ks.set(id, { buffer, hz: r.hz });
      if (s.ks.size > 160) s.ks.delete(s.ks.keys().next().value);
    }
    return s.ks.get(id);
  }
  // Amplitude envelope on a gain param. Returns the time the sound has fully released.
  function envelope(gain, t0, peak, [a, d, s, r], dur, perc) {
    const top = Math.max(1e-4, peak), end = t0 + Math.max(dur, a + 0.01), g = gain.gain;
    auto(g, 'setValueAtTime', 1e-4, t0); auto(g, 'linearRampToValueAtTime', top, t0 + a);
    if (perc) { auto(g, 'exponentialRampToValueAtTime', 1e-4, t0 + a + d + r); return t0 + a + d + r; }
    const hold = Math.min(t0 + a + d, end);
    auto(g, 'exponentialRampToValueAtTime', Math.max(1e-4, top * Math.max(s, 0.001)), hold);
    auto(g, 'setValueAtTime', Math.max(1e-4, top * Math.max(s, 0.001)), end);
    auto(g, 'exponentialRampToValueAtTime', 1e-4, end + r); return end + r;
  }

  // Builds and starts one note. Returns { stopAt } or null when the context cannot host the graph (callers fall back).
  function play(audio, spec, event, start, bus) {
    const ctx = audio.context;
    if (!ctx?.createGain || !ctx.createOscillator || !ctx.createBiquadFilter) return null;
    const f = clamp(event.frequency, 24, ctx.sampleRate * 0.45), vel = Math.max(0, event.velocity ?? 0.06), dur = Math.max(0.04, event.duration ?? 0.25);
    const dest = event.pan ? audio.routePan(bus, event.pan, true) : audio.route(bus, event.lane, true), free = [], sources = [];
    const out = ctx.createGain(); free.push(out);
    let tail = out, ends, trem = null;
    const track = node => { free.push(node); return node; };
    const tremolo = amount => { // slow amplitude wobble: a gain stage in series (multiplies the envelope) driven by a low-frequency oscillator
      if (!amount) return;
      trem = track(ctx.createGain()); trem.gain.value = 1;
      const lfo = ctx.createOscillator(), depth = track(ctx.createGain()); lfo.frequency.value = amount[1]; depth.gain.value = amount[0];
      lfo.connect(depth); depth.connect(trem.gain); lfo.start(start); sources.push(lfo);
    };
    const vibrato = (targets, vib) => {
      if (!vib || !ctx.createOscillator || !targets.length) return;
      const lfo = ctx.createOscillator(), depth = track(ctx.createGain()); lfo.frequency.value = vib[1];
      auto(depth.gain, 'setValueAtTime', 0, start); auto(depth.gain, 'linearRampToValueAtTime', vib[0], start + (vib[2] || 0) + 0.18);
      lfo.connect(depth); for (const t of targets) if (t) depth.connect(t); lfo.start(start); sources.push(lfo);
    };
    if (spec.k === 'sub') {
      const bus0 = track(ctx.createGain()), targets = [];
      let filter = null;
      if (spec.lp) {
        filter = track(ctx.createBiquadFilter()); filter.type = 'lowpass'; filter.Q.value = spec.lp[3] || 1;
        auto(filter.frequency, 'setValueAtTime', clamp(f * spec.lp[0], 60, ctx.sampleRate * 0.45), start); auto(filter.frequency, 'setTargetAtTime', clamp(f * spec.lp[1], 60, ctx.sampleRate * 0.45), start, spec.lp[2] || 0.1);
        bus0.connect(filter); filter.connect(out);
      } else bus0.connect(out);
      for (const [wave, mult, cents, gain] of spec.osc) {
        const osc = ctx.createOscillator();
        if (wave.startsWith('pulse')) { const w = pulseWave(ctx, wave); if (w && osc.setPeriodicWave) osc.setPeriodicWave(w); else osc.type = 'square'; } else osc.type = wave;
        const hz = f * mult;
        if (spec.scoop) { auto(osc.frequency, 'setValueAtTime', hz * Math.pow(2, spec.scoop[0] / 12), start); auto(osc.frequency, 'exponentialRampToValueAtTime', hz, start + spec.scoop[1]); } else osc.frequency.value = hz;
        if (cents && osc.detune) osc.detune.value = cents;
        if (gain !== 1) { const node = track(ctx.createGain()); node.gain.value = gain; osc.connect(node); node.connect(bus0); } else osc.connect(bus0);
        osc.start(start); sources.push(osc); targets.push(osc.detune);
      }
      if (spec.noise && ctx.createBufferSource) {
        const n = ctx.createBufferSource(), band = track(ctx.createBiquadFilter()), level = track(ctx.createGain());
        n.buffer = noiseBuffer(ctx); n.loop = true; band.type = 'bandpass'; band.frequency.value = clamp(f * spec.noise[1], 200, ctx.sampleRate * 0.45); band.Q.value = spec.noise[2] || 1; level.gain.value = spec.noise[0];
        n.connect(band); band.connect(level); level.connect(bus0); n.start(start, (Math.floor(f * 7) % 10) * 0.1); sources.push(n);
      }
      vibrato(targets, spec.vib); tremolo(spec.trem);
    } else if (spec.k === 'fm') {
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), depth = track(ctx.createGain());
      car.type = 'sine'; mod.type = 'sine'; car.frequency.value = f * spec.c; mod.frequency.value = f * spec.m;
      const top = f * spec.m * spec.idx; // modulation index = frequency deviation / modulator frequency
      auto(depth.gain, 'setValueAtTime', top, start); auto(depth.gain, 'exponentialRampToValueAtTime', Math.max(1, top * 0.04), start + spec.tau * 4);
      mod.connect(depth); depth.connect(car.frequency); car.connect(out); car.start(start); mod.start(start); sources.push(car, mod);
      vibrato([car.detune], spec.vib); tremolo(spec.trem);
    } else if (spec.k === 'ks') {
      if (!ctx.createBufferSource) return null;
      const entry = ksBuffer(ctx, spec.id || spec.decay + '|' + spec.bright + '|' + spec.damp + '|' + spec.pick, f, spec), src = ctx.createBufferSource();
      src.buffer = entry.buffer; auto(src.playbackRate, 'setValueAtTime', f / entry.hz, start);
      if (spec.lp) { const filter = track(ctx.createBiquadFilter()); filter.type = 'lowpass'; filter.frequency.value = f * spec.lp[0]; filter.Q.value = 0.7; src.connect(filter); filter.connect(out); } else src.connect(out);
      src.start(start); sources.push(src); vibrato([src.detune], spec.vib);
    } else return null;
    // Output stage: envelope, soft saturation, destination.
    const peak = vel * (spec.g || 1) * trimOf(event.bank, event.voice);
    if (spec.k === 'ks') {
      // The string rings by itself; the gate only decides when it is damped (never before the pluck has spoken).
      const [a, ring, release] = spec.amp, end = start + Math.min(ring, Math.max(dur * 1.5, a + 0.06));
      auto(out.gain, 'setValueAtTime', 1e-4, start); auto(out.gain, 'linearRampToValueAtTime', Math.max(1e-4, peak), start + a);
      auto(out.gain, 'setValueAtTime', Math.max(1e-4, peak), end); auto(out.gain, 'exponentialRampToValueAtTime', 1e-4, end + release); ends = end + release;
    } else ends = envelope(out, start, peak, spec.amp, dur, spec.perc);
    if (spec.sat && ctx.createWaveShaper) {
      const shaper = track(ctx.createWaveShaper()), curve = new Float32Array(257), k = spec.sat * 12 + 1;
      for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * k) / Math.tanh(k); }
      shaper.curve = curve; out.connect(shaper); tail = shaper;
    }
    if (trem) { tail.connect(trem); trem.connect(dest); } else tail.connect(dest);
    const stopAt = ends + 0.03;
    audio.liveVoices = (audio.liveVoices || 0) + 1;
    sources.forEach((s, i) => { try { s.stop(stopAt); } catch { /* already stopped */ } audio.nodes?.add(s); if (bus === 'music') audio.musicNodes?.add(s); if (i === 0) s.onended = () => { audio.liveVoices = Math.max(0, (audio.liveVoices || 1) - 1); for (const n of free) try { n.disconnect(); } catch { /* released */ } for (const x of sources) { audio.nodes?.delete(x); audio.musicNodes?.delete(x); } }; });
    return { stopAt };
  }

  const api = { PATCHES, TRIM, patch, ksPCM, play, envelope, trimEnabled: true };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatVoices = api;
})(typeof window === 'undefined' ? globalThis : window);
