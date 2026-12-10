/* PALM BEAT songbook (7.16.0): one composed song per edition.
   A song is a form of four-bar cells (intro, verse, pre-chorus, chorus, bridge). Each cell has a chord per bar and two
   two-bar riffs. A riff is four chord-tone "pillars" plus a rhythm template: the template adds stepwise pickups, syncopated
   notes, harmony and band-only ornaments. The chart the player performs (palm-beat-model.js) is selected from the SAME
   riff by difficulty tier, lanes follow pitch height, and the band plays every note the chart does not contain.
   Pure and deterministic: no DOM, audio nodes, canvas or randomness. Pitches are semitones above the key root. */
(function (root) {
  'use strict';
  const Identity = typeof module !== 'undefined' && module.exports ? require('./palm-beat-identity') : root.PalmBeatIdentity;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const VERSION = 'palm-songs-v1';
  const C3_HZ = 130.81278265;
  const MIN_GAP_MS = 340; // the model never places two objects closer than this

  // ── Chords ───────────────────────────────────────────────────────────────────────────────────────
  const CHORDS = {
    M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], d7: [0, 4, 7, 10], M6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
    p5: [0, 7, 12], s4: [0, 5, 7], M9: [0, 4, 7, 14], m9: [0, 3, 7, 14],
  };
  // "0m7 8M7" -> one chord (array of semitones above the key root) per token.
  function parseChords(source) {
    return String(source).trim().split(/\s+/).map(token => {
      const m = /^(\d+)([A-Za-z0-9]+)$/.exec(token), shape = m && CHORDS[m[2]];
      if (!shape) throw new Error('Unknown chord ' + token);
      return shape.map(n => Number(m[1]) + n);
    });
  }

  // ── Rhythm templates ─────────────────────────────────────────────────────────────────────────────
  // [beat within the two-bar riff, minimum tier, kind, ...args]. Tiers: 0 pillars, 1 harmony, 2/3 claps, 3 pickups on every
  // beat, 4 syncopations (+ triads), 5 quad hits, 9 band-only ornaments that never enter the chart.
  //  P i        pillar i                      S i j n   n scale steps from pillar i towards pillar j (4 = next riff start)
  //  N i n      n scale steps from pillar i   O i s     chromatic neighbour (semitones from pillar i)
  //  H i k      k-th chord tone below pillar i C        clap (two gloves together)
  const PILLARS = [[0, 0, 'P', 0], [2, 0, 'P', 1], [4, 0, 'P', 2], [6, 0, 'P', 3]];
  const TAIL = [[4, 1, 'H', 2, 1], [6, 1, 'H', 3, 1], [6, 2, 'C'], [4, 3, 'C'], [6, 4, 'H', 3, 2], [6, 5, 'H', 3, 3]];
  const TEMPLATES = {
    // Funk / swing: off-beat pickups and chromatic crawls.
    funk: [...PILLARS, [0.75, 9, 'O', 0, 2], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'S', 0, 1, 2], [1.75, 9, 'O', 1, -1], [3, 3, 'S', 1, 2, 1], [3.5, 4, 'N', 1, -1],
      [5, 3, 'S', 2, 3, 1], [5.5, 4, 'S', 2, 3, 2], [7, 3, 'S', 3, 4, 1], [7.5, 9, 'O', 3, -1], ...TAIL],
    // Bounce: straight eighths, octave and arpeggio jumps.
    bounce: [...PILLARS, [0.5, 9, 'N', 0, 7], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'N', 0, 2], [3, 3, 'S', 1, 2, 1], [3.5, 4, 'N', 1, -1], [4.5, 9, 'N', 2, 7],
      [5, 3, 'S', 2, 3, 1], [5.5, 4, 'N', 2, 2], [7, 3, 'S', 3, 4, 1], [7.5, 9, 'N', 3, -2], ...TAIL],
    // Latin: syncopated "and of two", turns before the pillars.
    latin: [...PILLARS, [0.5, 9, 'N', 0, 1], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'R', 0], [2.5, 9, 'N', 1, 1], [3, 3, 'S', 1, 2, 1], [3.5, 4, 'N', 1, 1],
      [4.5, 9, 'N', 2, 1], [5, 3, 'S', 2, 3, 1], [5.5, 4, 'R', 2], [6.75, 9, 'N', 3, -1], [7, 3, 'S', 3, 4, 1], [7.5, 4, 'N', 3, 1], ...TAIL],
    // Carol: dotted figures and bell-like repeated notes.
    carol: [...PILLARS, [0.75, 9, 'N', 0, 1], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'R', 0], [2.75, 9, 'N', 1, -1], [3, 3, 'S', 1, 2, 1], [3.5, 4, 'N', 1, 1],
      [4.75, 9, 'N', 2, 1], [5, 3, 'S', 2, 3, 1], [5.5, 4, 'R', 2], [6.5, 9, 'N', 3, 1], [7, 3, 'S', 3, 4, 1], [7.5, 9, 'O', 3, -1], ...TAIL],
    // Ma: breathing room, long notes, a late echo.
    ma: [...PILLARS, [1, 3, 'S', 0, 1, 1], [1.5, 9, 'O', 0, 1], [3, 3, 'S', 1, 2, 1], [3.5, 9, 'N', 1, -1], [5, 3, 'S', 2, 3, 1], [5.5, 4, 'N', 2, 1],
      [7, 3, 'S', 3, 4, 1], [7.5, 9, 'O', 3, -1], ...TAIL],
    // Machine (Turno nocturno): a step-sequencer. Repeated notes like pistons on the off-beats; the band pings a fifth below in between.
    machine: [...PILLARS, [0.5, 9, 'N', 0, -4], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'R', 0], [2.5, 9, 'N', 1, -4], [3, 3, 'S', 1, 2, 1], [3.5, 4, 'R', 1],
      [4.5, 9, 'N', 2, -4], [5, 3, 'S', 2, 3, 1], [5.5, 4, 'R', 2], [6.5, 9, 'N', 3, -4], [7, 3, 'S', 3, 4, 1], [7.5, 4, 'R', 3], ...TAIL],
    // Duet (Doble turno): two operators trade phrases, each answer arriving on the up-beat.
    duet: [...PILLARS, [0.5, 9, 'N', 0, 2], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'N', 0, 1], [2.5, 9, 'N', 1, 2], [3, 3, 'S', 1, 2, 1], [3.5, 4, 'R', 1],
      [4.5, 9, 'N', 2, 2], [5, 3, 'S', 2, 3, 1], [5.5, 4, 'N', 2, 1], [6.5, 9, 'N', 3, 2], [7, 3, 'S', 3, 4, 1], [7.5, 4, 'R', 3], ...TAIL],
    // Hop (Topo Loco): staccato pairs, like a mole popping up twice. A grace note a sixteenth before each pillar, repeats after it.
    hop: [...PILLARS, [1.75, 9, 'N', 1, -1], [3.75, 9, 'N', 2, -1], [5.75, 9, 'N', 3, -1], [7.75, 9, 'N', 0, -1], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'R', 0],
      [3, 3, 'S', 1, 2, 1], [3.5, 4, 'N', 1, 2], [5, 3, 'S', 2, 3, 1], [5.5, 4, 'R', 2], [7, 3, 'S', 3, 4, 1], [7.5, 4, 'N', 3, -1], ...TAIL],
    // Sparkle: bright chirps and echoed bells.
    sparkle: [...PILLARS, [0.5, 9, 'N', 0, 2], [1, 3, 'S', 0, 1, 1], [1.5, 4, 'N', 0, 1], [2.5, 9, 'N', 1, 2], [3, 3, 'S', 1, 2, 1], [3.5, 4, 'N', 1, 1],
      [4.5, 9, 'N', 2, 2], [5, 3, 'S', 2, 3, 1], [5.5, 4, 'N', 2, -1], [6.5, 9, 'N', 3, 2], [7, 3, 'S', 3, 4, 1], [7.5, 4, 'R', 3], ...TAIL],
  };

  // Rhythm signatures from tier 3 (an object on every beat): `swap` moves the whole group of a beat earlier (an anticipation),
  // `drop` removes pickups from the chart (they stay in the band). Gaps always remain at or above the model's 340 ms floor.
  const RHYTHM = {
    funk: { swap: [[2, 1.5]], drop: [1] },            // push the second pillar: the funk "and"
    latin: { swap: [[2, 1.5], [6, 5.5]], drop: [1, 5] }, // tresillo 3-3-2
    carol: { swap: [[6, 5.5]], drop: [5] },           // dotted lilt into the last pillar
    ma: { drop: [3, 7] },                             // rests: the silence is part of the phrase
    hop: null,
    machine: { swap: [[6, 5.75]] },                   // the last pillar pushes a sixteenth into the next riff: the line "hiccups" like a stamping press
    duet: { swap: [[2, 1.75], [6, 5.75]] },           // each operator's second note arrives a sixteenth early: the funk "ta-ka"
    bounce: null, sparkle: null,
  };
  const moveBeats = (events, tier, tpl) => {
    const swap = tier >= 3 && RHYTHM[tpl]?.swap; if (!swap) return events;
    const to = new Map(swap);
    return dedupeRef(events.map(e => (to.has(e.beat) ? { ...e, beat: to.get(e.beat) } : e)));
  };
  let dedupeRef = events => events; // bound below, once dedupe exists

  // ── Songs ────────────────────────────────────────────────────────────────────────────────────────
  // riffs: four pillars (beats 0, 2, 4 and 6). cells: m mood, ch chord per bar, r riffs for the two repetitions (a '+n' suffix
  // transposes), sc optional scale for steps. The first three cells are played once; the rest loop (each loop lifts the key).
  const cell = (m, ch, r, extra = {}) => ({ m, ch, r, ...extra });
  const SONGS = {
    spiderman: {
      scale: 'minor', tpl: 'funk', lifts: [0, 2, 4, 2], loopFrom: 3,
      voices: { 1: ['pluck', 'twang'], 2: ['pluck', 'vibes', 'brass', 'twang'] },
      riffs: { V1: [12, 19, 15, 24], V2: [12, 19, 14, 23], P1: [17, 20, 24, 27], P2: [19, 23, 26, 29], C1: [19, 24, 20, 27], C2: [26, 22, 23, 19], B1: [19, 15, 14, 22], B2: [17, 12, 14, 23] },
      cells: [
        cell('intro', '0m7 0m7 0m7 7d7', ['V1', 'V2']), cell('verse', '0m7 0m7 8M7 7d7', ['V1', 'V2']), cell('pre', '5m7 8M7 7d7 7d7', ['P1', 'P2']),
        cell('chorus', '0m 8M 10M 7d7', ['C1', 'C2']), cell('chorus', '0m 8M 10M 7d7', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0m7 8M7 0m7 7d7', ['V1', 'V2']), cell('pre', '5m7 8M7 7d7 7d7', ['P1', 'P2']),
        cell('chorus', '0m 8M 10M 7d7', ['C1', 'C2'], { e: 1 }), cell('bridge', '8M7 7m7 5m7 7d7', ['B1', 'B2']),
      ],
    },
    mario: {
      scale: 'major', tpl: 'bounce', lifts: [0, 2, 5, 2], loopFrom: 3,
      voices: { 1: ['bass', 'lead'], 2: ['bass', 'pluck', 'lead', 'arp'] },
      riffs: { V1: [12, 24, 19, 23], V2: [21, 16, 17, 24], P1: [16, 21, 17, 24], P2: [19, 23, 26, 31], C1: [24, 19, 22, 26], C2: [29, 24, 26, 31], B1: [12, 19, 20, 24], B2: [22, 26, 23, 19] },
      cells: [
        cell('intro', '0M 7M 9m 5M', ['V1', 'V2']), cell('verse', '0M 7M 9m 5M', ['V1', 'V2']), cell('pre', '9m 5M 7M 7M', ['P1', 'P2']),
        cell('chorus', '0M 10M 5M 7M', ['C1', 'C2']), cell('chorus', '0M 10M 5M 7M', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0M 7M 9m 5M', ['V1', 'V2'], { e: 1 }), cell('pre', '9m 5M 7M 7M', ['P1', 'P2']),
        cell('chorus', '0M 10M 5M 7M', ['C1', 'C2'], { e: 1 }), cell('bridge', '0m 8M 10M 7M', ['B1', 'B2'], { sc: 'minor' }),
      ],
    },
    pinata: {
      scale: 'major', tpl: 'latin', lifts: [0, 2, 4, 2], loopFrom: 3,
      soloPairIntro: true,
      voices: { 1: ['pluck', 'lead'], 2: ['pluck', 'accordion', 'brass', 'lead'] },
      riffs: { V1: [12, 19, 16, 24], V2: [17, 21, 19, 23], P1: [16, 21, 17, 26], P2: [19, 23, 26, 29], C1: [24, 19, 25, 28], C2: [21, 17, 26, 23], B1: [17, 24, 19, 16], B2: [21, 17, 26, 23] },
      cells: [
        cell('intro', '0M 0M 5M 7d7', ['V1', 'V2']), cell('verse', '0M 0M 5M 7d7', ['V1', 'V2']), cell('pre', '9m 2m 7d7 7d7', ['P1', 'P2']),
        cell('chorus', '0M 9d7 2m 7d7', ['C1', 'C2']), cell('chorus', '0M 9d7 2m 7d7', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0M 0M 5M 7d7', ['V1', 'V2'], { e: 1 }), cell('pre', '9m 2m 7d7 7d7', ['P1', 'P2']),
        cell('chorus', '0M 9d7 2m 7d7', ['C1', 'C2'], { e: 1 }), cell('bridge', '5M 0M 2m 7d7', ['B1', 'B2']),
      ],
    },
    santa: {
      scale: 'major', tpl: 'carol', lifts: [0, 2, 3, 5], loopFrom: 3,
      voices: { 1: ['pluck', 'celesta'], 2: ['pluck', 'strings', 'lead', 'celesta'] },
      riffs: { V1: [19, 16, 24, 21], V2: [17, 21, 19, 23], P1: [21, 24, 20, 26], P2: [24, 19, 23, 26], C1: [24, 19, 21, 17], C2: [26, 23, 24, 21], B1: [19, 23, 25, 28], B2: [17, 21, 19, 23] },
      cells: [
        cell('intro', '0M6 9m7 2m7 7d7', ['V1', 'V2']), cell('verse', '0M6 9m7 2m7 7d7', ['V1', 'V2']), cell('pre', '5M7 5m6 0M 7d7', ['P1', 'P2']),
        cell('chorus', '0M 5M 7d7 0M6', ['C1', 'C2']), cell('chorus', '0M 5M 7d7 0M6', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0M6 9m7 2m7 7d7', ['V1', 'V2']), cell('pre', '5M7 5m6 0M 7d7', ['P1', 'P2']),
        cell('chorus', '0M 5M 7d7 0M6', ['C1', 'C2'], { e: 1 }), cell('bridge', '4m7 9d7 2m7 7d7', ['B1', 'B2']),
      ],
    },
    martial: {
      scale: 'insen', tpl: 'ma', lifts: [0, 2, 5, 7], loopFrom: 3,
      voices: { 1: ['koto', 'shaku'], 2: ['koto', 'shaku', 'koto', 'bell'] },
      riffs: { V1: [19, 12, 24, 31], V2: [20, 13, 12, 19], P1: [19, 12, 17, 24], P2: [22, 29, 19, 26], C1: [24, 19, 22, 29], C2: [24, 17, 26, 19], B1: [25, 20, 13, 32], B2: [31, 24, 19, 12] },
      cells: [
        cell('intro', '0p5 0p5 1p5 0p5', ['V1', 'V2']), cell('verse', '0p5 0p5 1p5 0p5', ['V1', 'V2']), cell('pre', '0p5 5p5 10p5 7p5', ['P1', 'P2']),
        cell('chorus', '0p5 10p5 5p5 7p5', ['C1', 'C2']), cell('chorus', '0p5 10p5 5p5 7p5', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0p5 0p5 1p5 0p5', ['V1', 'V2']), cell('pre', '0p5 5p5 10p5 7p5', ['P1', 'P2']),
        cell('chorus', '0p5 10p5 5p5 7p5', ['C1', 'C2'], { e: 1 }), cell('bridge', '1p5 1p5 0p5 0p5', ['B1', 'B2']),
      ],
    },
    // Turno nocturno (Clásico 1P): A minor, industrial electro. The riff is a zig-zag between the two gloves (acid below, bell above);
    // the pre-chorus climbs a staircase E-G-A-C-G-B-D-E and the chorus falls down a cascade before it lifts again.
    classic1: {
      scale: 'minor', tpl: 'machine', lifts: [0, 3, 5, 2], loopFrom: 3,
      voices: { 1: ['acid', 'bell'], 2: ['acid', 'bell', 'pluck', 'lead'] },
      riffs: { V1: [15, 24, 19, 27], V2: [24, 15, 26, 17], P1: [19, 22, 24, 27], P2: [22, 26, 29, 31], C1: [31, 27, 24, 20], C2: [27, 31, 29, 34], B1: [19, 27, 22, 26], B2: [26, 29, 23, 31] },
      cells: [
        cell('intro', '0m 0m 0m 10M', ['V1', 'V2']), cell('verse', '0m 0m 8M 10M', ['V1', 'V2']), cell('pre', '3M 8M 10M 7d7', ['P1', 'P2']),
        cell('chorus', '0m 8M 3M 10M', ['C1', 'C2']), cell('chorus', '0m 8M 3M 10M', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0m 0m 8M 10M', ['V1', 'V2'], { e: 1 }), cell('pre', '3M 8M 10M 7d7', ['P1', 'P2']),
        cell('chorus', '0m 8M 3M 10M', ['C1', 'C2'], { e: 1 }), cell('bridge', '8M7 3M7 10M 7d7', ['B1', 'B2']),
      ],
    },
    // Doble turno (Clásico 2P): D dorian, electro-funk. The riffs are written for two people: in the verse the phrase passes from one
    // operator to the other (rising, then falling), the pre-chorus climbs together and the chorus is a ping-pong (one note each, every beat).
    classic2: {
      scale: 'dorian', tpl: 'duet', lifts: [0, 2, 5, 3], loopFrom: 3,
      voices: { 1: ['clav', 'lead'], 2: ['clav', 'pluck', 'lead', 'bell'] },
      riffs: { V1: [12, 19, 27, 29], V2: [24, 22, 21, 17], P1: [14, 17, 21, 24], P2: [19, 22, 26, 29], C1: [24, 19, 27, 22], C2: [29, 21, 31, 22], B1: [14, 21, 26, 29], B2: [24, 21, 23, 26] },
      cells: [
        cell('intro', '0m7 5d7 0m7 5d7', ['V1', 'V2']), cell('verse', '0m7 5d7 0m7 5d7', ['V1', 'V2']), cell('pre', '10M7 5d7 7m7 7d7', ['P1', 'P2']),
        cell('chorus', '0m7 3M7 5d7 7m7', ['C1', 'C2']), cell('chorus', '0m7 3M7 5d7 7m7', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0m7 5d7 0m7 5d7', ['V1', 'V2'], { e: 1 }), cell('pre', '10M7 5d7 7m7 7d7', ['P1', 'P2']),
        cell('chorus', '0m7 3M7 5d7 7m7', ['C1', 'C2'], { e: 1 }), cell('bridge', '2m7 2m7 5d7 7d7', ['B1', 'B2']),
      ],
    },
    plush: {
      scale: 'majpent', tpl: 'sparkle', lifts: [0, 2, 4, 2], loopFrom: 3,
      voices: { 1: ['pluck', 'musicbox'], 2: ['pluck', 'epiano', 'lead', 'musicbox'] },
      riffs: { V1: [19, 16, 23, 26], V2: [24, 21, 28, 17], P1: [21, 28, 23, 26], P2: [19, 23, 24, 28], C1: [28, 24, 26, 31], C2: [31, 28, 33, 24], B1: [24, 21, 17, 28], B2: [23, 19, 26, 29] },
      cells: [
        cell('intro', '0M7 7M 9m7 5M7', ['V1', 'V2']), cell('verse', '0M7 7M 9m7 5M7', ['V1', 'V2']), cell('pre', '5M7 7M 4m7 9m7', ['P1', 'P2']),
        cell('chorus', '5M7 7M 4m7 9m7', ['C1', 'C2']), cell('chorus', '5M7 7M 4m7 9m7', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0M7 7M 9m7 5M7', ['V1', 'V2']), cell('pre', '5M7 7M 4m7 9m7', ['P1', 'P2']),
        cell('chorus', '5M7 7M 4m7 9m7', ['C1', 'C2'], { e: 1 }), cell('bridge', '9m7 5M7 0M7 7d7', ['B1', 'B2']),
      ],
    },
    // Drum Session. Open bongó strokes carry the melody of the percussion; dry fingers, clave and bell answer.
    drums: {
      kind: 'groove', scale: 'minor', lifts: [0, 0, 2, 0, 5, 2], loopFrom: 1,
      lanes: { 'bongo-low': 0, 'bongo-high': 1, kick: 2, hihat: 3 },
      voices: { 1: ['pluck', 'brass'], 2: ['pluck', 'pluck', 'brass', 'lead'] },
      pairDrum: 'deep-kick',
      moods: {
        intro: { e: 0, mix: { kick: 0.8, hat: 0.56, perc: 0.95, tom: 1, bass: 0.8, comp: 0.84, lead: 0 } },
        pre: { e: 2, mix: { kick: 0.87, hat: 0.76, perc: 1.06, tom: 1, bass: 0.88, pad: 0.6 } },
        chorus: { e: 3, mix: { kick: 0.96, hat: 0.83, perc: 1.12, tom: 1.05, bass: 1, comp: 1.1, lead: 1 } },
        bridge: { e: 2, mix: { kick: 0.33, hat: 0.35, tom: 0.67, perc: 0.46, bass: 0.44, comp: 0.54, pad: 0.82, lead: 0.28 } },
      },
      grooves: {
        // Each row is two bars of sixteenths. A digit is when the stroke becomes playable; 9 is the band.
        H: { low: '0... .... .... 0... | .... ..1. .... ....', high: '.... .... 0... .... | .... .... 0... ....',
             kick:'.... 0... .... .... | 0... .... .... ..9.', hat: '9.9. 9.9. 9.9. 9.9. | 9.9. 0.9. 9.9. 0...',
             pair:'.... .... .... .... | .... .... .... 0...',
             mute:'..9. 9..9 9.9. ..9. | 9.9. 9... ..9. 9..9', clave:'9... ..9. .... 9... | .... 9... 9... ....' },
        V: { low: '0... .... .... ..0. | .... .... .... ..2.', high: '.... ..0. .... .... | .... ..1. 0... ....',
             kick:'.... 0... .... .... | 0... .... ..2. ....', hat: '9.9. 9.9. ..0. 9.9. | 9.9. 9.9. 9.9. ..0.',
             pair:'.... .... .... .... | .... .... ..1. ....',
             mute:'..9. 9..9 9.9. 9... | 9.9. 9... ..9. 9...', clave:'9... ..9. .... 9... | .... 9... 9... ....',
             open:'.... .... .... ..9. | .... .... .... ....' },
        P: { low: '0... .... ..2. .... | .... 1... .... 2...', high: '.... 0... .... 1... | ..2. 1... 0... ..4.',
             kick:'0... .... 0... .... | 0... .... .... 1...', hat:'9.9. ..0. 9.9. ..0. | 9.9. 9.9. ..0. 9...',
             pair:'2... .... .... .... | .... .... .... ....',
             mute:'..9. ..9. 9... ..9. | 9... ..9. ..9. .9.9', clave:'.... 9... 9... .... | 9... ..9. .... 9...' },
        F: { low: '.... .... ..2. 1... | .... ..1. .... 1...', high: '.... 0... .... .... | .... ..1. 0... ..4.',
             kick:'0... .... 0... .... | 0... .... ..1. ....', hat:'1.9. 9.9. 1.9. 9.9. | 1.9. 9.9. 9.9. ..1.',
             pair:'3... .... .... .... | .... .... .... ....', open:'.... .... .... ..9. | .... .... .... ....',
             mute:'..9. ..9. 9... ..9. | 9.9. 9... ..9. .9.9', bell:'9... ..9. 9... ..9. | 9... ..9. 9... ..9.' },
        G: { low: '.... .... ..1. 1... | .... .... ..2. 1...', high: '.... 0... .... ..4. | .... 0... ..2. ....',
             kick:'0... .... 0... .... | 0... .... .... 1...', hat:'1.9. 9.9. 1.9. 9.9. | 1.9. 9.9. 9.9. ..1.',
             pair:'3... .... .... .... | .... .... ..4. ....', open:'.... .... .... .... | .... .... .... ..9.',
             mute:'..9. ..9. 9... ..9. | ..9. ..9. 9... .9.9', bell:'9... ..9. 9... ..9. | 9... ..9. 9... ....' },
        S: { low: '0... .... 0... .... | .... ..0. .... 0...', high: '.... ..0. .... ..1. | 0... .... 0... ....',
             kick:'.... .... 2... .... | .... .... 2... ....', hat:'.... 1... .... .... | .... .... .... ..1.',
             mute:'..9. 9... ..9. 9... | ..9. 9... ..9. ..9.', clave:'.... 9... 9... .... | 9... .... ..9. ....' },
        T: { low: '0... .... .... 0... | .... ..1. .... ..3.', high: '.... ..0. .3.. .... | 0... .... 0... ....',
             kick:'.... .... 2... .... | .... .... 2... 3...', hat:'.... 1... .... .... | .... .... 1... ....',
             pair:'.... .... .... .... | .... .... .... ..4.',
             mute:'..9. 9... ..9. ..9. | ..9. 9... ..9. 9...', bell:'9... .... ..9. .... | .... 9... .... ....' },
      },
      soloPair: { H: '1... .... .... .... | .... .... .... ....', V: '1... .... .... .... | .... ..3. .... ....' },
      cells: [
        cell('intro', '0m7 0m7 5m7 7d7', ['H', 'H']),
        cell('verse', '0m7 5m7 8M7 7d7', ['H', 'V']),
        cell('pre', '8M7 10M 2m7 7d7', ['P', 'V']),
        cell('chorus', '0m7 10M 8M7 7d7', ['F', 'G']),
        cell('chorus', '5m7 7d7 0m7 7d7', ['G', 'F'], { e: 1 }),
        cell('chorus', '0m7 10M 8M7 7d7', ['F', 'G']),
        cell('bridge', '0m7 0m7 2m7 7d7', ['S', 'T']),
        cell('verse', '0m7 5m7 8M7 7d7', ['V', 'H']),
        cell('pre', '8M7 10M 2m7 7d7', ['V', 'P']),
        cell('chorus', '0m7 10M 8M7 7d7', ['G', 'G'], { e: 1 }),
      ],
    },
    // Topo Loco (the mole, 1P/2P): G major carnival "oom-pah". Each lane is a hole and a xylophone bar: whacking a mole plays the tune.
    mole: {
      scale: 'major', tpl: 'hop', lifts: [0, 2, 5, 2], loopFrom: 3,
      voices: { 1: ['marimba', 'xylo'], 2: ['tuba', 'marimba', 'xylo', 'glock'] },
      riffs: { V1: [12, 16, 19, 24], V2: [17, 21, 23, 26], P1: [21, 24, 26, 29], P2: [23, 26, 29, 31], C1: [24, 19, 21, 29], C2: [26, 23, 28, 31], B1: [24, 21, 19, 16], B2: [21, 17, 23, 19] },
      cells: [
        cell('intro', '0M 0M 5M 7d7', ['V1', 'V2']), cell('verse', '0M 0M 5M 7d7', ['V1', 'V2']), cell('pre', '9m 2m 7d7 7d7', ['P1', 'P2']),
        cell('chorus', '0M 5M 7d7 0M', ['C1', 'C2']), cell('chorus', '0M 5M 7d7 0M', ['C1', 'C2'], { e: 1 }),
        cell('verse', '0M 0M 5M 7d7', ['V1', 'V2'], { e: 1 }), cell('pre', '9m 2m 7d7 7d7', ['P1', 'P2']),
        cell('chorus', '0M 5M 7d7 0M', ['C1', 'C2'], { e: 1 }), cell('bridge', '5M 0M 2m 7d7', ['B1', 'B2']),
      ],
    },
  };
  for (const song of Object.values(SONGS)) for (const c of song.cells) c.chords = parseChords(c.ch);

  // Section moods: base energy (0-4) and how loud each role is. The bridge is a breakdown, the chorus is the drop.
  const MOODS = {
    intro: { e: 0, mix: { kick: 0.8, snare: 0.6, hat: 0.9, tom: 0.6, cym: 0.5, perc: 0.8, bass: 0.7, comp: 0.6, pad: 1, arp: 0.7, lead: 1 } },
    verse: { e: 1, mix: {} },
    pre: { e: 2, mix: { kick: 0.9, snare: 1.1, hat: 1, pad: 1.15, arp: 1.1 } },
    chorus: { e: 3, mix: { kick: 1, snare: 1, hat: 1.05, cym: 1.2, comp: 1.1, pad: 1.1, arp: 1.1, lead: 1.1 } },
    bridge: { e: 1, mix: { kick: 0, snare: 0.25, tom: 0.5, hat: 0.8, bass: 0.55, comp: 0.6, pad: 1.6, arp: 1.4, lead: 0.9 } },
  };
  const ROLE = { kick: 'kick', 'deep-kick': 'kick', 'bongo-low': 'tom', 'bongo-high': 'tom', 'bongo-muted': 'perc', snare: 'snare', clap: 'snare', snap: 'snare', woodblock: 'snare', hihat: 'hat', 'open-hat': 'hat', ride: 'hat', shaker: 'hat', sleigh: 'hat', guiro: 'hat',
    'tom-low': 'tom', 'tom-high': 'tom', crash: 'cym', splash: 'cym', gong: 'cym' };
  const roleOf = name => ROLE[name] || 'perc';

  // ── Scale helpers ────────────────────────────────────────────────────────────────────────────────
  const scaleTones = name => {
    const base = Identity.SCALES[name] || Identity.SCALES.major, tones = [];
    for (let o = -3; o <= 5; o++) for (const s of base) tones.push(s + 12 * o);
    return tones.sort((a, b) => a - b);
  };
  const SCALE_CACHE = {};
  const tonesOf = name => SCALE_CACHE[name] || (SCALE_CACHE[name] = scaleTones(name));
  // n scale steps from pitch (negative = down). A pitch between two scale tones counts as standing on the lower one for
  // upward steps and just above it for downward steps, so one step always reaches a neighbouring scale tone.
  function stepScale(pitch, n, scale) {
    const tones = tonesOf(scale);
    let low = 0;
    for (let k = 0; k < tones.length; k++) if (tones[k] <= pitch) low = k;
    const exact = tones[low] === pitch;
    return tones[clamp(low + n + (!exact && n < 0 ? 1 : 0), 0, tones.length - 1)];
  }
  const mod12 = n => ((Math.round(n) % 12) + 12) % 12;
  // A scale step that lands a semitone from a chord tone (minor second or major seventh) sounds like a mistake on a pickup:
  // keep walking the scale in the same direction until it does not.
  const clashes = (semi, chord) => chord.some(t => { const d = mod12(semi - t); return d === 1 || d === 11; });
  function settle(semi, dir, chord, scale) { let s = semi; for (let k = 0; k < 3 && clashes(s, chord); k++) s = stepScale(s, dir, scale); return s; }
  // The k-th chord tone (any octave) at least a minor third below a pitch, nearest first: harmony never stacks a second on the melody.
  function chordBelow(pitch, chord, k) {
    const found = new Set();
    for (let o = -2; o <= 3; o++) for (const tone of chord) { const c = tone + 12 * o; if (c <= pitch - 3) found.add(c); }
    const ordered = [...found].sort((a, b) => b - a);
    return ordered[clamp(k - 1, 0, ordered.length - 1)] ?? pitch - 4;
  }
  // Nearest chord tone (any octave); ties resolve upwards. Strong notes never clash with the harmony.
  function snapToChord(semi, chord) {
    let best = semi, bestDistance = Infinity;
    for (const tone of chord) for (let o = -3; o <= 4; o++) { const c = tone + 12 * o, d = Math.abs(c - semi); if (d < bestDistance || (d === bestDistance && c > best)) { best = c; bestDistance = d; } }
    return best;
  }

  // ── Song structure ───────────────────────────────────────────────────────────────────────────────
  const songOf = identity => (identity && !identity.legacy && SONGS[identity.id]) || null;
  // Cell index -> { cell, loop } using the intro cells once and the rest in a loop.
  function cellAt(song, index) {
    const n = song.cells.length, from = song.loopFrom ?? 0, loopLen = n - from;
    if (index < from) return { cell: song.cells[index], loop: 0, index };
    const k = index - from;
    return { cell: song.cells[from + (k % loopLen)], loop: Math.floor(k / loopLen), index };
  }
  const liftOf = (song, loop) => song.lifts[loop % song.lifts.length] || 0;
  function riffRef(song, ref) {
    const m = /^([A-Z]\d)([+-]\d+)?$/.exec(ref), pillars = song.riffs[m[1]], shift = Number(m[2] || 0);
    return pillars.map(p => p + shift);
  }
  // Number of four-bar cells a stage consumes: eight-bar stages (tier 3 and up) use two.
  const cellsPerStage = (totalBeats, beatsPerBar = 4) => Math.max(1, Math.round(totalBeats / (beatsPerBar * 4)));

  // Musical frame for any moment: key, lift, chord, mood. Same shape as palm-beat-sound's frameFor plus song fields.
  function frameAt(identity, at, phase) {
    const song = songOf(identity), sw = identity.feel?.swing || 0, beatMs = phase.beatMs || 500, start = phase.stageStartMs || 0;
    const beat = Math.max(0, (at - start) / beatMs), bar = Math.floor((beat + 1e-7) / 4);
    const { cell: c, loop, index } = cellAt(song, (phase.cell0 || 0) + Math.floor(bar / 4));
    const lift = liftOf(song, loop), rootSemi = (identity.score.rootSemi + lift) % 12, root = C3_HZ * Math.pow(2, rootSemi / 12);
    const chord = c.chords[bar % 4];
    return { beatMs, start, beat, bar, sw, root, rootSemi, chord, hz: s => root * Math.pow(2, s / 12), cell: c, mood: c.m, loop, lift, cellIndex: index, barInCell: bar % 4, song };
  }
  function energyOf(identity, phase, bar, heat = 0) {
    const song = songOf(identity), c = cellAt(song, (phase.cell0 || 0) + Math.floor(bar / 4)).cell, mood = song.moods?.[c.m] || MOODS[c.m] || MOODS.verse;
    if (phase.learning) return Math.min(1, mood.e) + (heat >= 2 ? 1 : 0);
    return clamp(mood.e + (c.e || 0) + ((phase.stage || 1) >= 6 ? 1 : 0) + (heat >= 2 ? 1 : 0), 0, 4);
  }
  const moodMix = (mood, role, song) => ((song?.moods?.[mood] || MOODS[mood])?.mix?.[role]) ?? 1;

  // ── Riff expansion ───────────────────────────────────────────────────────────────────────────────
  // Events of one two-bar repetition: { beat, semi, tier, kind, i }. `chords` are the two bars' chords.
  function expandRep(song, cellDef, rep, chords) {
    const pillars = riffRef(song, cellDef.r[rep]), scale = cellDef.sc || song.scale, tpl = TEMPLATES[song.tpl];
    const chordAtBeat = b => chords[b >= 4 ? 1 : 0];
    const events = [];
    for (const [beat, tier, kind, a, b, c] of tpl) {
      if (kind === 'C') { events.push({ beat, semi: null, tier, kind: 'C' }); continue; }
      const chord = chordAtBeat(beat);
      let semi;
      if (kind === 'P') semi = pillars[a];
      else if (kind === 'S') { const from = pillars[a], to = pillars[b % 4], dir = to >= from ? 1 : -1; semi = settle(stepScale(from, dir * c, scale), dir, chord, scale); }
      else if (kind === 'N') semi = settle(stepScale(pillars[a], b, scale), Math.sign(b) || 1, chord, scale);
      else if (kind === 'O') semi = pillars[a] + b;
      else if (kind === 'R') semi = pillars[a];
      else if (kind === 'H') { semi = chordBelow(snapToChord(pillars[a], chord), chord, b); if (semi < 3) continue; } // no stacks below the instruments' range
      else continue;
      events.push({ beat, semi, tier, kind, i: a });
    }
    return { events: dedupe(events), pillars };
  }
  // Two voices on the same beat and pitch are one voice (the lowest tier wins).
  function dedupe(events) {
    const seen = new Map();
    for (const e of events) { const key = e.kind === 'C' ? `${e.beat}|C` : `${e.beat}|${Math.round(e.semi)}`, old = seen.get(key); if (!old || e.tier < old.tier) seen.set(key, e); }
    return [...seen.values()];
  }

  dedupeRef = dedupe;

  // Lane of a pitch: each pillar owns a lane (two lanes: split at the median pillar).
  function laneMap(pillars, count) {
    const sorted = [...pillars].sort((a, b) => a - b);
    if (count <= 1) return () => 0;
    if (count === 2) { const t = (sorted[1] + sorted[2]) / 2; return s => (s > t ? 1 : 0); }
    const t = [(sorted[0] + sorted[1]) / 2, (sorted[1] + sorted[2]) / 2, (sorted[2] + sorted[3]) / 2];
    return s => (s > t[0] ? 1 : 0) + (s > t[1] ? 1 : 0) + (s > t[2] ? 1 : 0);
  }
  const swung = (beat, sw) => Identity.swingBeat(beat, sw);

  // Chart groups for a tier: greedy by priority so the model's minimum spacing never drops a pillar.
  function selectGroups(events, tier, count, beatMs, sw, tpl) {
    const drop = new Set(tier >= 3 ? RHYTHM[tpl]?.drop || [] : []), byBeat = new Map();
    for (const e of events) { if (drop.has(e.beat)) continue; if (!byBeat.has(e.beat)) byBeat.set(e.beat, []); byBeat.get(e.beat).push(e); }
    const groups = [];
    for (const [beat, list] of byBeat) {
      // Triads and quad hits need four lanes; with two lanes the band plays those extra voices.
      const notes = list.filter(e => e.kind !== 'C' && e.tier <= tier && (count === 4 || e.tier < 4 || e.kind !== 'H'));
      // From tier 4 a four-lane group of three or more voices replaces the clap, as the model's cooperative triads always did.
      const clap = list.find(e => e.kind === 'C' && e.tier <= tier && !(count === 4 && tier >= 4 && notes.length >= 3));
      if (!clap && !notes.length) continue;
      groups.push({ beat, clap: !!clap, notes, priority: Math.min(clap ? clap.tier : 9, ...notes.map(n => n.tier)) });
    }
    groups.sort((a, b) => a.priority - b.priority || a.beat - b.beat);
    const motifBeats = 8, accepted = [];
    const circular = (a, b) => { const d = Math.abs(swung(a, sw) - swung(b, sw)); return Math.min(d, motifBeats - d); };
    for (const g of groups) if (accepted.every(o => circular(g.beat, o.beat) * beatMs >= MIN_GAP_MS - 1e-6)) accepted.push(g);
    return accepted.sort((a, b) => a.beat - b.beat);
  }

  // ── Groove songs (Drum Session) ────────────────────────────────────────────────────────────────
  // song.kind === 'groove': the chart IS the drum part. A groove is a two-bar (eight beat) pattern with one 32-step string per drum
  // (sixteenth notes; spaces and bars are ignored). A digit is the lowest tier at which that hit enters the player's chart and '9'
  // keeps it for the band (ghost notes, open hats, fills). A drum with a lane for this player count is the player's. Every hit the
  // chart does not hold is played by the band, so the groove is always complete and a missed hit is heard as a gap.
  const DRUM_OF = { kick: 'kick', low: 'bongo-low', high: 'bongo-high', mute: 'bongo-muted', hat: 'hihat', open: 'open-hat', pair: 'deep-kick', clave: 'clave', bell: 'cowbell' };
  const KIT_DRUMS = new Set(['kick', 'deep-kick', 'bongo-low', 'bongo-high', 'bongo-muted', 'hihat', 'open-hat']);
  const GROOVE_VELOCITY = { kick: 0.76, 'deep-kick': 0.95, 'bongo-low': 0.91, 'bongo-high': 0.88, 'bongo-muted': 0.43, hihat: 0.55, 'open-hat': 0.52, clave: 0.45, cowbell: 0.38 };
  const stepsOf = source => String(source).replace(/[\s|]/g, '');
  const grooveCache = new WeakMap();
  function grooveEvents(song, name, count) {
    let byName = grooveCache.get(song); if (!byName) grooveCache.set(song, byName = {});
    const soloPair = count === 2 && song.soloPair?.[name], key = soloPair ? name + '1' : name;
    if (byName[key]) return byName[key];
    const groove = soloPair ? { ...song.grooves[name], pair: soloPair } : song.grooves[name], out = [];
    if (!groove) throw new Error('Unknown groove ' + name);
    for (const [key, source] of Object.entries(groove)) {
      const drum = DRUM_OF[key] || key, steps = stepsOf(source);
      for (let i = 0; i < steps.length; i++) if (steps[i] !== '.') out.push({ beat: i / 4, tier: Number(steps[i]), kind: key === 'pair' ? 'C' : 'D', drum, step: i });
    }
    return (byName[key] = out);
  }
  const laneOfDrum = (song, drum, count) => { const lane = song.lanes?.[drum]; return lane != null && lane < count ? lane : -1; };
  const drumOfLane = (song, lane) => Object.keys(song.lanes).find(d => song.lanes[d] === lane) || 'snare';
  function grooveMotif({ identity, song, stage, tier, cell0, reps, count, beatMs, pairs }) {
    const sw = identity.feel?.swing || 0, out = [];
    for (let r = 0; r < reps; r++) {
      const { cell: c } = cellAt(song, cell0 + Math.floor(r / 2)), rep = r % 2;
      const events = grooveEvents(song, c.r[rep], count).flatMap(e => { if (e.kind === 'C') return [e]; const lane = laneOfDrum(song, e.drum, count); return lane >= 0 ? [{ ...e, lane }] : []; });
      out.push(selectGroups(events, tier, count, beatMs, sw, null).map(g => {
        if (g.clap) { const options = pairs.length ? pairs : [[0, 1]], pair = options[(stage + Math.floor(g.beat) + r) % options.length]; return { beat: g.beat, lanes: [...pair], gesture: 'pair', pairIndex: undefined, p: [] }; }
        const p = g.notes.map(n => [0, n.lane, 1]);
        return { beat: g.beat, lanes: [...new Set(p.map(x => x[1]))].sort(), gesture: 'clap', p };
      }));
    }
    return { reps: out, cells: cellsPerStage(reps * 8) };
  }
  function grooveGhosts({ identity, song, from, to, phases, notes, heat }) {
    const events = [], sw = identity.feel?.swing || 0, nearby = notes.filter(n => n.at >= from - 800 && n.at < to + 800);
    for (const phase of phases) {
      if (phase.preroll) continue;
      const start = phase.stageStartMs || 0, beatMs = phase.beatMs || 500, end = Math.min(to, phase.nextStageAt ?? Infinity), count = phase.count || 2, reps = Math.round((phase.totalBeats || 16) / 8);
      for (let r = 0; r < reps; r++) {
        const repStart = start + r * 8 * beatMs; if (repStart > to + 8 * beatMs || repStart + 8 * beatMs < from - 1) continue;
        const { cell: c, loop } = cellAt(song, (phase.cell0 || 0) + Math.floor(r / 2)), rep = r % 2, energy = energyOf(identity, phase, r * 2, typeof heat === 'function' ? heat(phase, r * 2) : heat);
        const groove = grooveEvents(song, c.r[rep], count);
        for (const e of groove) {
          const at = start + swung(r * 8 + e.beat, sw) * beatMs; if (at < from || at >= end) continue;
          const lane = laneOfDrum(song, e.drum, count), near = nearby.filter(n => Math.abs(n.at - at) < beatMs / 8);
          const combined = near.some(n => n.gesture === 'pair');
          if (combined && (e.kind === 'C' || e.drum === 'kick')) continue;
          if (lane >= 0 && near.some(n => n.lanes?.includes(lane))) continue;
          // A band accent takes over the regular kick only when nobody owns that kick.
          if (e.kind === 'C' && near.some(n => n.lanes?.includes(song.lanes.kick))) continue;
          if (e.drum === 'kick' && groove.some(hit => hit.kind === 'C' && hit.step === e.step) && !near.some(n => n.lanes?.includes(song.lanes.kick))) continue;
          const accent = e.step % 4 === 0 ? 1 : e.step % 2 === 0 ? 0.82 : 0.62, velocity = Math.round(GROOVE_VELOCITY[e.drum] * accent * moodMix(c.m, roleOf(e.drum), song) * 0.7 * 100) / 100;
          if (velocity < 0.04) continue;
          events.push({ id: `g:${identity.id}:${start}:${r}:${e.step}:${e.drum}`, at, layer: 'd:' + e.drum, drum: e.drum, ...(KIT_DRUMS.has(e.drum) ? {} : { fx: true }), velocity, lane: Math.max(0, lane), loop, energy });
        }
      }
    }
    return events;
  }

  // Chart rows of a stage: one array per repetition. Each row carries `p` (pitch, lane, kind) triples for the audio.
  function motif({ identity, stage = 0, tier = 0, cell0 = 0, reps = 2, count = 2, beatMs = 500, pairs = [[0, 1]] }) {
    const song = songOf(identity); if (!song) return null;
    if (song.kind === 'groove') return grooveMotif({ identity, song, stage, tier, cell0, reps, count, beatMs, pairs });
    const sw = identity.feel?.swing || 0, out = [];
    for (let r = 0; r < reps; r++) {
      const idx = cell0 + Math.floor(r / 2), { cell: c } = cellAt(song, idx), rep = r % 2;
      const chords = c.chords.slice(rep * 2, rep * 2 + 2), expanded = expandRep(song, c, rep, chords), pillars = expanded.pillars, laneOf = laneMap(pillars, count);
      const events = moveBeats(expanded.events, tier, song.tpl);
      if (song.soloPairIntro && count === 2 && tier === 1) events.push({ beat: 0, tier: 1, kind: 'C' });
      const rows = selectGroups(events, tier, count, beatMs, sw, song.tpl).map(g => {
        if (g.clap) {
          const options = pairs.length ? pairs : [[0, 1]], pair = options[(stage + Math.floor(g.beat) + r) % options.length];
          return { beat: g.beat, lanes: [...pair], gesture: 'pair', pairIndex: undefined, p: [] };
        }
        const p = g.notes.map(n => [Math.round(n.semi), laneOf(n.semi), n.kind === 'P' ? 1 : n.kind === 'H' ? 2 : 0]);
        return { beat: g.beat, lanes: [...new Set(p.map(x => x[1]))].sort(), gesture: 'clap', p };
      });
      out.push(rows);
    }
    return { reps: out, cells: cellsPerStage(reps * 8) };
  }

  // ── Band: every riff note the chart does not hold (the player completes the song) ──────────────────
  function voiceFor(identity, count, lane) {
    const song = songOf(identity), list = song.voices[count === 2 ? 1 : 2] || song.voices[2];
    return list[Math.min(list.length - 1, lane)];
  }
  const PAN = { 1: [-0.35, 0.35], 2: [-0.48, -0.18, 0.18, 0.48] };
  const panOf = (count, lane) => (PAN[count === 2 ? 1 : 2][lane] || 0);
  const VELOCITY = { 0: 1, 1: 0.85, 2: 0.85, 3: 0.72, 4: 0.66, 5: 0.8, 9: 0.5 };

  function ghostEvents({ identity, from = 0, to = 1000, phases = [], notes = [], heat = 0 } = {}) {
    const song = songOf(identity); if (!song) return [];
    if (song.kind === 'groove') return grooveGhosts({ identity, song, from, to, phases, notes, heat });
    const events = [], sw = identity.feel?.swing || 0, nearby = notes.filter(n => n.at >= from - 800 && n.at < to + 800);
    for (const phase of phases) {
      if (phase.preroll) continue; // the two beats before stage one carry the groove only; the song starts with the stage
      const start = phase.stageStartMs || 0, beatMs = phase.beatMs || 500, end = Math.min(to, phase.nextStageAt ?? Infinity);
      const count = phase.count || 2, reps = Math.round((phase.totalBeats || 16) / 8), tier = phase.tier ?? 0;
      for (let r = 0; r < reps; r++) {
        const repStart = start + r * 8 * beatMs;
        if (repStart > to + 8 * beatMs || repStart + 8 * beatMs < from - 1) continue;
        const { cell: c, loop } = cellAt(song, (phase.cell0 || 0) + Math.floor(r / 2)), rep = r % 2;
        const chords = c.chords.slice(rep * 2, rep * 2 + 2), expanded = expandRep(song, c, rep, chords), pillars = expanded.pillars, list = moveBeats(expanded.events, tier, song.tpl), laneOf = laneMap(pillars, count);
        const energy = energyOf(identity, phase, r * 2, typeof heat === 'function' ? heat(phase, r * 2) : heat), mood = c.m;
        if (energy < 0) continue;
        for (const e of list) {
          if (e.kind === 'C') continue;
          const at = start + (swung(r * 8 + e.beat, sw)) * beatMs;
          if (at < from || at >= end) continue;
          const lane = laneOf(e.semi);
          const held = nearby.some(n => Math.abs(n.at - at) < beatMs / 8 && n.p?.some(x => x[0] === Math.round(e.semi)));
          if (held) continue;
          const frame = frameAt(identity, at, { ...phase, count });
          const strong = e.kind === 'P' || e.kind === 'H';
          const semi = strong ? snapToChord(e.semi, frame.chord) : e.semi;
          const covers = e.tier <= tier;
          const velocity = (covers ? 0.8 : e.tier === 9 ? 0.5 : 0.62) * (moodMix(mood, 'lead') || 0);
          if (velocity < 0.05) continue;
          events.push({ id: `s:${identity.id}:${start}:${r}:${e.beat}:${Math.round(e.semi)}`, at, layer: 'ghost', voice: voiceFor(identity, count, lane), bank: identity.sound.voices,
            frequency: frame.hz(semi), duration: Math.min(1.1, beatMs / 1000 * (e.tier === 9 ? 0.18 : e.beat % 1 ? 0.45 : e.kind === 'P' ? 0.95 : 0.55)),
            velocity: Math.round(velocity * 0.15 * 1000) / 1000, pan: panOf(count, lane), lane, loop, energy });
        }
      }
    }
    return events;
  }

  // The player's note: one pitched voice per pitch on the instrument of its lane. A clap is a chord stab on the two gloves' instruments.
  function hitEvents({ identity, note, phase, grade = 'good', combo = 0 } = {}) {
    const song = songOf(identity); if (!song || !note || !phase) return null;
    const count = phase.count || 2, frame = frameAt(identity, note.at, { ...phase, count }), perfect = grade === 'perfect', beatMs = phase.beatMs || 500;
    if (song.kind === 'groove') {
      const lanes = note.lanes || [], base = perfect ? 0.78 : 0.65;
      const drums = note.gesture === 'pair'
        ? [{ drum: song.pairDrum, lane: -1, velocity: perfect ? 0.98 : 0.84 }]
        : lanes.map(lane => ({ drum: drumOfLane(song, lane), lane, velocity: base / Math.sqrt(lanes.length) }));
      return { frame, notes: [], drums };
    }
    const heat = 1 + Math.min(0.25, combo / 120), out = [], duration = clamp(beatMs / 1000 * 0.9, 0.22, 1.1), bank = identity.sound.voices;
    const level = (perfect ? 0.11 : 0.085) * heat;
    if (note.gesture === 'pair') {
      const tones = [frame.chord[0] + 12, frame.chord[Math.min(2, frame.chord.length - 1)] + 12];
      (note.lanes || [0, 1]).forEach((lane, i) => out.push({ voice: voiceFor(identity, count, lane), bank, lane, frequency: frame.hz(tones[i % 2]), duration, velocity: Math.round(level * 0.8 * 1000) / 1000, kind: 3 }));
    } else {
      const gain = 1 / Math.sqrt(Math.max(1, note.p?.length || 1));
      for (const [semi, lane, kind] of note.p || []) out.push({ voice: voiceFor(identity, count, lane), bank, lane, frequency: frame.hz(kind ? snapToChord(semi, frame.chord) : semi), duration, velocity: Math.round(level * gain * 1000) / 1000, kind });
    }
    return { frame, notes: out };
  }

  // Ranking category: a version with a song only competes against the same song. Classic's random partitura (songs: false) keeps the
  // category it always had, so its old records stay comparable.
  const categoryExtras = config => {
    if (!config?.edition) return {};
    const identity = Identity.resolve(config);
    const version = config.edition === 'drums' ? 'palm-bongo-v1' : config.edition === 'pinata' && config.players === 1 ? 'palm-songs-v2' : VERSION;
    return songOf(identity) ? { edition: config.edition, songs: version } : {};
  };

  const api = {
    categoryExtras, clashes,
    VERSION, SONGS, TEMPLATES, RHYTHM, CHORDS, MOODS, parseChords, songOf, cellAt, liftOf, riffRef, cellsPerStage, frameAt, energyOf, moodMix, roleOf,
    expandRep, laneMap, selectGroups, motif, ghostEvents, hitEvents, voiceFor, panOf, stepScale, chordBelow, snapToChord, MIN_GAP_MS,
    grooveEvents, laneOfDrum, drumOfLane, DRUM_OF, KIT_DRUMS,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatSongs = api;
})(typeof window === 'undefined' ? globalThis : window);
