/* PALM BEAT identities: one data-driven personality per playable version (Clásico 1P/2P + six editions).
   Pure data and tiny helpers; no DOM, audio nodes or canvas. Music, sound design and visual effects read it. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Scales in semitones from the key root. Hooks address them by degree (any integer, octaves wrap).
  const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10], minpent: [0, 3, 5, 7, 10], major: [0, 2, 4, 5, 7, 9, 11], majpent: [0, 2, 4, 7, 9],
    dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], hira: [0, 2, 3, 7, 8], insen: [0, 1, 5, 7, 10],
  };
  const scaleSemitone = (scale, degree) => {
    const s = SCALES[scale] || scale, n = s.length, o = Math.floor(degree / n);
    return s[((degree % n) + n) % n] + 12 * o;
  };
  // A swung grid keeps charts, backing and visuals on the same subdivisions: the "and" of each beat is delayed by
  // s beats (0 = straight, 1/6 = triplet). Pure, monotonic and the identity for s = 0.
  function swingBeat(beat, s) {
    if (!s) return beat;
    const whole = Math.floor(beat + 1e-9), f = beat - whole, d = clamp(s, 0, 0.2);
    return whole + (f < 0.5 ? f * (0.5 + d) / 0.5 : 0.5 + d + (f - 0.5) * (0.5 - d) / 0.5);
  }
  // Pattern notation: 16 characters per bar of sixteenth notes; '.' rest, digits 1-9 velocity (v/9).
  const stepVelocity = ch => (ch >= '1' && ch <= '9') ? (ch.charCodeAt(0) - 48) / 9 : 0;

  const words = (perfect, good, miss, combo, stage, go, sections) => ({ perfect, good, miss, combo, stage, go, ...(sections ? { sections } : {}) });

  // Classic as it was before the songbook (7.15.0), kept verbatim: it drives the optional random partitura (`songs: false`).
  // Its generators, groove and ranking category are byte-identical to 7.14.0 (guarded by tests/palm-beat-identity7150.test.cjs).
  const LEGACY_CLASSIC = {
    classic1: {
      id: 'classic1', legacy: true, edition: 'classic', players: 1, name: 'Turno nocturno', tagline: 'Un operador. Una línea. Cero errores.',
      palette: { accent: '#58f0c9', accent2: '#ffb95c', dark: '#07131c', glow: '#7ce8ff' },
      feel: { swing: 0, bpmStep: 7, bpmMax: 220, sync: 0 },
      words: words(['¡PERFECTO!', '¡ENCAJA!', 'SYNC'], ['¡BIEN!', 'OK'], ['ATASCO', 'ERROR'],
        { 8: 'LÍNEA ESTABLE', 16: 'PRODUCCIÓN ÓPTIMA', 24: 'TURNO PERFECTO', 32: 'MODO MÁQUINA' }, 'NUEVO LOTE', '¡EN MARCHA!'),
      fx: { ambient: 'factory', burst: 'sparks', action: 'claw', shake: 1, punch: 0.012, flash: 0.1, text: 'mono' },
      sound: {
        kit: 'classic', voices: 'classic', space: { reverb: 0.1, delay: 0, delayBeats: 0.75, pump: 0.34 }, mix: 1,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'pneumatic', perfect: 'spark', pair: 'handclap', miss: 'jam-crunch', combo: 'zap-up', stage: 'riser-factory', go: 'stick', press: 'servo-extend' },
      },
      score: {
        mode: 'overlay', rootSemi: 9, scale: 'minor', chordBars: 2,
        prog: [[[0, 3, 7, 10], [8, 12, 15], [10, 14, 17], [0, 3, 7, 10]], [[0, 3, 7, 10], [5, 8, 12], [8, 12, 15], [10, 14, 17]]],
        drums: [
          { d: 'anvil', fx: true, p: '..5...5...5...5.', q: '..5...5...5.5...', min: 2 },
          { d: 'clap', fx: true, p: '....6.......6...', f: '....6...6.6.6.99', min: 2 },
          { d: 'open-hat', p: '..4...4...4...4.', min: 3 },
        ],
        comp: { v: 'stab', p: '9..6..9...6.9...', len: 1.4, min: 3, vel: 0.04 },
        hook: { v: 'lead', a: [0, null, null, 2, null, null, 4, null, 3, null, 2, null, 0, null, null, null], b: [4, null, 3, null, 2, null, null, 0, null, 2, null, 3, null, null, 4, null], min: 4, snap: [0, 8], len: 2.2, vel: 0.034 },
        build: { drum: 'snare', fx: 'riser-factory' },
      },
    },
    classic2: {
      id: 'classic2', legacy: true, edition: 'classic', players: 2, name: 'Doble turno', tagline: 'Dos operadores. Una sola máquina.',
      palette: { accent: '#7ce8ff', accent2: '#ff6bd6', dark: '#0b1020', glow: '#c8a8ff' },
      feel: { swing: 0, bpmStep: 7, bpmMax: 220, sync: 0 },
      words: words(['¡EN SYNC!', '¡A DOS!', '¡DÚO!'], ['¡BIEN!', 'OK'], ['FUERA DE SYNC', 'ATASCO'],
        { 8: 'DÚO AFINADO', 16: 'EQUIPO IMPARABLE', 24: 'DOBLE TURNO', 32: 'SINCRONÍA TOTAL' }, 'NUEVO LOTE', '¡A DOS!'),
      fx: { ambient: 'duo', burst: 'duo', action: 'beams', shake: 1, punch: 0.012, flash: 0.1, text: 'mono' },
      sound: {
        kit: 'classic', voices: 'classic', space: { reverb: 0.12, delay: 0.1, delayBeats: 0.75, pump: 0.34 }, mix: 1,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'pneumatic', perfect: 'spark', pair: 'handclap', miss: 'jam-crunch', combo: 'zap-up', stage: 'riser-factory', go: 'stick', press: 'twin-beam' },
      },
      score: {
        mode: 'overlay', rootSemi: 2, scale: 'dorian', chordBars: 2,
        prog: [[[0, 3, 7, 10], [5, 9, 12, 15], [0, 3, 7, 10], [10, 14, 17]], [[0, 3, 7, 10], [7, 10, 14], [5, 9, 12, 15], [0, 3, 7, 10]]],
        drums: [
          { d: 'conga-hi', fx: true, p: '..6.5...6...5.6.', q: '..5...6.5.6...5.', min: 2 },
          { d: 'clap', fx: true, p: '....7.......7...', f: '....7.......7.79', min: 2 },
          { d: 'cowbell', fx: true, p: '4...4...4...4...', min: 4 },
        ],
        comp: { v: 'clav', p: '9.6.9..6.9.6.9..', len: 1, min: 2, vel: 0.04 },
        hook: { v: 'lead', a: [4, null, 4, 2, null, 0, null, 2, 3, null, null, 2, null, 0, null, null], b: [0, null, 2, null, 3, null, 4, null, 3, 2, null, null, 0, null, null, null], min: 3, snap: [0, 8], len: 1.6, vel: 0.034, alt: true },
        build: { drum: 'snare', fx: 'riser-factory' },
      },
    },
  };

  const IDENTITIES = {
    // Turno nocturno (7.17.0): the night shift on a steel line. Straight, relentless electro; acid and bells; the chorus is the line at full load.
    classic1: {
      id: 'classic1', edition: 'classic', players: 1, name: 'Turno nocturno', tagline: 'Un operador. Una línea. Cero errores.',
      palette: { accent: '#58f0c9', accent2: '#ffb95c', dark: '#07131c', glow: '#7ce8ff' },
      feel: { swing: 0, bpmStep: 6, bpmMax: 200, sync: 0 },
      words: words(['¡PERFECTO!', '¡ENCAJA!', 'SYNC'], ['¡BIEN!', 'OK'], ['ATASCO', 'ERROR'],
        { 8: 'LÍNEA ESTABLE', 16: 'PRODUCCIÓN ÓPTIMA', 24: 'TURNO PERFECTO', 32: 'MODO MÁQUINA' }, 'NUEVO LOTE', '¡EN MARCHA!',
        { intro: 'INICIA EL TURNO', verse: 'LÍNEA EN MARCHA', pre: '¡SOBRECARGA!', chorus: '¡PRODUCCIÓN MÁXIMA!', bridge: 'MANTENIMIENTO' }),
      fx: { ambient: 'factory', burst: 'sparks', action: 'claw', shake: 1.1, punch: 0.014, flash: 0.12, text: 'mono' },
      sound: {
        kit: 'factory', voices: 'factory', space: { reverb: 0.14, delay: 0.08, delayBeats: 0.75, pump: 0.38 }, mix: 0.88,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'steel-hit', perfect: 'spark-ping', pair: 'clank-pair', miss: 'jam-crunch', combo: 'zap-up', stage: 'riser-factory', go: 'start-horn', press: 'servo-extend' },
      },
      score: {
        mode: 'full', rootSemi: 9, scale: 'minor', chordBars: 2,
        prog: LEGACY_CLASSIC.classic1.score.prog,
        drums: [
          { d: 'kick', p: '9...9...9...9...', q: '9...9...9...9.6.', f: '9...9...9.9.9.99', min: 0 },
          { d: 'snare', p: '....9.......9...', q: '....9.....3.9...', f: '....9...9.9.9.99', min: 1 },
          { d: 'hihat', p: '4.3.4.3.4.3.4.3.', q: '4.3.4.34.3.4.3.4', min: 0 },
          { d: 'anvil', fx: true, p: '..5...5...5...5.', q: '..5...5...5.5...', min: 1 },
          { d: 'open-hat', p: '..4...4...4...4.', min: 3 },
          { d: 'tom-low', p: '................', f: '........6.6.7.8.', min: 2 },
          { d: 'tick', fx: true, p: '3.3.3.3.3.3.3.3.', min: 2 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, fold: 6, a: [[0, 0, 2, 9], [2, 0, 2, 6], [4, 0, 2, 8], [6, 0, 2, 6], [8, 0, 2, 9], [10, 0, 2, 6], [12, 0, 2, 8], [14, 12, 2, 6]], b: [[0, 0, 2, 9], [2, 0, 2, 6], [4, 0, 2, 8], [6, 7, 2, 6], [8, 0, 2, 9], [10, 0, 2, 6], [12, 0, 2, 8], [14, 7, 2, 6]] },
        comp: { v: 'stab', p: '..9...6...9...6.', q: '..9...6...9..66.', len: 1.2, min: 2, vel: 0.034, strum: 6 },
        pad: { v: 'pad', min: 1, vel: 0.028 },
        arp: { v: 'arp', min: 2, rate: 1, shape: [0, 1, 2, 3, 2, 1], oct: 12, vel: 0.016 },
        build: { drum: 'snare', fx: 'riser-factory' }, marks: { d: 'crash', every: 4, vel: 0.3 },
      },
    },
    // Doble turno (7.17.0): two operators, one machine. Electro-funk where the phrase is passed from one person to the other.
    classic2: {
      id: 'classic2', edition: 'classic', players: 2, name: 'Doble turno', tagline: 'Dos operadores. Una sola máquina.',
      palette: { accent: '#7ce8ff', accent2: '#ff6bd6', dark: '#0b1020', glow: '#c8a8ff' },
      feel: { swing: 0.05, bpmStep: 6, bpmMax: 200, sync: 0 },
      words: words(['¡EN SYNC!', '¡A DOS!', '¡DÚO!'], ['¡BIEN!', 'OK'], ['FUERA DE SYNC', 'ATASCO'],
        { 8: 'DÚO AFINADO', 16: 'EQUIPO IMPARABLE', 24: 'DOBLE TURNO', 32: 'SINCRONÍA TOTAL' }, 'NUEVO LOTE', '¡A DOS!',
        { intro: 'CAMBIO DE TURNO', verse: 'TÚ Y YO', pre: 'AL UNÍSONO', chorus: '¡DOBLE TURNO!', bridge: 'RELEVO' }),
      fx: { ambient: 'duo', burst: 'duo', action: 'beams', shake: 1.1, punch: 0.014, flash: 0.12, text: 'mono' },
      sound: {
        kit: 'duo', voices: 'duo', space: { reverb: 0.14, delay: 0.12, delayBeats: 0.75, pump: 0.32 }, mix: 0.78,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'twin-ping', perfect: 'duo-chime', pair: 'duo-clap', miss: 'jam-crunch', combo: 'zap-up', stage: 'riser-duo', go: 'twin-horn', press: 'twin-beam' },
      },
      score: {
        mode: 'full', rootSemi: 2, scale: 'dorian', chordBars: 2,
        prog: LEGACY_CLASSIC.classic2.score.prog,
        drums: [
          { d: 'kick', p: '9.....6...9...6.', q: '9.....6...9.6...', f: '9...6...9.6.9.9.', min: 0 },
          { d: 'clap', fx: true, p: '....9.......9...', q: '....9.......9..4', f: '....9...9.9.9.99', min: 1 },
          { d: 'hihat', p: '4.2.4.2.4.2.4.2.', q: '4.2.4.24.2.4.2.4', min: 0 },
          { d: 'open-hat', p: '..4...4...4...4.', min: 2 },
          { d: 'conga-hi', fx: true, p: '..6.5...6...5.6.', q: '..5...6.5.6...5.', min: 2 },
          { d: 'cowbell', fx: true, p: '5...5...5...5...', min: 3 },
          { d: 'tom-high', p: '................', f: '........6.6.7.8.', min: 2 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 3, 9], [3, 0, 1, 5], [6, 12, 2, 7], [8, 0, 2, 8], [10, 7, 2, 6], [12, 0, 2, 8], [14, 12, 1, 5]], b: [[0, 0, 2, 9], [3, 12, 1, 5], [4, 0, 2, 7], [8, 7, 3, 8], [12, 0, 2, 7], [14, 7, 2, 6]] },
        comp: { v: 'clav', p: '9.6.9..6.9.6.9..', q: '9.6.9..6.9.6..9.', len: 1, min: 1, vel: 0.032 },
        pad: { v: 'pad', min: 2, vel: 0.026 },
        arp: { v: 'arp', min: 3, rate: 2, shape: [0, 2, 1, 3], oct: 12, vel: 0.02 },
        stab: { v: 'stab', p: '................', f: '..........7.7.7.', min: 3, vel: 0.04 },
        build: { drum: 'clap', fx: 'riser-duo' }, marks: { d: 'crash', every: 4, vel: 0.3 },
      },
    },
    spiderman: {
      id: 'spiderman', edition: 'spiderman', players: 1, name: 'Spider-Beat', tagline: 'Telarañas urbanas al ritmo de la ciudad.',
      palette: { accent: '#ff3b4e', accent2: '#48b8ff', dark: '#0a0f24', glow: '#ffffff' },
      feel: { swing: 0.07, bpmStep: 8, bpmMax: 200, sync: 0.55 },
      words: words(['¡THWIP!', '¡POW!', '¡ZAP!', '¡BAM!'], ['¡THWAP!', '¡BIEN!'], ['¡ZZZT!', '¡OUCH!'],
        { 8: '¡SENTIDO ARÁCNIDO!', 16: '¡RED DE TELARAÑAS!', 24: '¡SUPERHÉROE!', 32: '¡LEYENDA URBANA!' }, '¡NUEVO BARRIO!', '¡THWIP!', { intro: '¡A PATRULLAR!', verse: '¡NUEVO BARRIO!', pre: '¡SENTIDO ARÁCNIDO!', chorus: '¡A TODA TELARAÑA!', bridge: '¡SILENCIO EN LA CIUDAD!' }),
      fx: { ambient: 'city', burst: 'web', action: 'web', shake: 1.15, punch: 0.016, flash: 0.14, text: 'comic' },
      sound: {
        kit: 'spider', voices: 'spider', space: { reverb: 0.16, delay: 0.16, delayBeats: 0.75, pump: 0.3 }, mix: 1,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'web-thwip', perfect: 'web-zing', pair: 'web-snap', miss: 'web-tear', combo: 'spidey-sense', stage: 'riser-city', go: 'web-thwip', press: 'web-shoot' },
      },
      score: {
        mode: 'full', rootSemi: 4, scale: 'minpent', chordBars: 2,
        prog: [[[0, 3, 7, 10], [8, 12, 15], [5, 8, 12, 15], [7, 11, 14, 17]], [[0, 3, 7, 10], [10, 14, 17], [8, 12, 15], [7, 11, 14, 17]], [[0, 3, 7, 10], [3, 7, 10, 14], [5, 8, 12, 15], [7, 11, 14]]],
        drums: [
          { d: 'kick', p: '9..6.....9.6....', q: '9..6..6..9.6..6.', f: '9..6.....9.69.99', min: 0 },
          { d: 'snare', p: '....9.......9...', q: '....9..2....9..3', f: '....9.......9999', min: 1 },
          { d: 'hihat', p: '5.3.5.3.5.3.5.3.', q: '5.3.5.35.3.5.3.5', min: 0 },
          { d: 'open-hat', p: '..............5.', q: '..........5...5.', min: 2 },
          { d: 'ride', p: '4.....4.4.....4.', min: 3 },
          { d: 'tom-low', p: '................', f: '........6.6.6...', min: 2 },
          { d: 'tom-high', p: '................', f: '............6.8.', min: 2 },
          { d: 'tick', fx: true, p: '..3...3...3...3.', min: 2 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 3, 9], [3, 0, 1, 5], [6, 7, 2, 7], [8, 0, 2, 8], [11, 12, 1, 5], [12, 10, 2, 7], [14, 7, 2, 6]], b: [[0, 0, 2, 9], [3, 12, 1, 5], [4, 10, 2, 7], [8, 7, 3, 8], [12, 5, 2, 6], [14, 7, 2, 7]] },
        comp: { v: 'stab', p: '..9...6...9..6..', q: '..9..6....9...6.', len: 1.2, min: 2, vel: 0.034, strum: 8 },
        pad: { v: 'pad', min: 1, vel: 0.03 },
        hook: { v: 'lead', a: [0, null, null, 2, null, 3, null, null, 2, null, 0, null, null, null, null, null], b: [3, null, 2, null, 0, null, null, 2, null, 3, null, 4, null, null, 3, null], min: 3, snap: [0, 8], oct: 12, len: 1.8, vel: 0.036 },
        build: { drum: 'snare', fx: 'riser-city' }, marks: { d: 'crash', every: 4, vel: 0.3 },
      },
    },
    mario: {
      id: 'mario', edition: 'mario', players: 1, name: 'Super Bloques', tagline: 'Saltos, monedas y bloques sorpresa.',
      palette: { accent: '#ffd45c', accent2: '#5ec8ff', dark: '#10244a', glow: '#fff3a8' },
      feel: { swing: 0, bpmStep: 6, bpmMax: 200, sync: 0.35 },
      words: words(['¡MONEDA!', '¡SÚPER!', '¡BLOQUE!', '¡CLING!'], ['¡BIEN!', '¡SALTO!'], ['¡UPS!', '¡BONK!'],
        { 8: '¡POWER UP!', 16: '¡ESTRELLA!', 24: '¡1UP!', 32: '¡NIVEL COMPLETO!' }, '¡NUEVO MUNDO!', '¡VAMOS!', { intro: '¡MUNDO 1!', verse: '¡NUEVO MUNDO!', pre: '¡ESTRELLA A LA VISTA!', chorus: '¡NIVEL ESTRELLA!', bridge: '¡ZONA SUBTERRÁNEA!' }),
      fx: { ambient: 'world', burst: 'coins', action: 'orb', shake: 0.55, punch: 0.01, flash: 0.1, text: 'pixel' },
      sound: {
        kit: 'chip', voices: 'chip', space: { reverb: 0.04, delay: 0.08, delayBeats: 0.5, pump: 0.18 }, mix: 0.8, lift: 24,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'coin-ding', perfect: 'coin-double', pair: 'power-blip', miss: 'bonk', combo: 'power-up', stage: 'riser-chip', go: 'power-blip', press: 'fireball' },
      },
      score: {
        mode: 'full', rootSemi: 0, scale: 'major', chordBars: 2,
        prog: [[[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]]],
        drums: [
          { d: 'kick', p: '9...9...9..69...', q: '9...9..69...9.6.', f: '9...9...9.9.9.9.', min: 0 },
          { d: 'snare', p: '....7.......7...', q: '....7.....3.7...', f: '....7...7.7.7.77', min: 1 },
          { d: 'hihat', p: '4.4.4.4.4.4.4.4.', q: '4.4.4.4.4.4.4.44', min: 0 },
          { d: 'open-hat', p: '..............4.', min: 2 },
          { d: 'tom-high', p: '................', f: '............6.7.', min: 2 },
          { d: 'blip', fx: true, p: '......3.......3.', min: 3 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 1, 9], [2, 12, 1, 6], [4, 7, 1, 8], [6, 12, 1, 6], [8, 0, 1, 9], [10, 12, 1, 6], [12, 7, 1, 8], [14, 5, 1, 6]], b: [[0, 0, 1, 9], [2, 0, 1, 6], [4, 7, 1, 8], [6, 7, 1, 6], [8, 5, 1, 9], [10, 5, 1, 6], [12, 7, 1, 8], [14, 12, 1, 7]] },
        arp: { v: 'arp', min: 2, rate: 1, shape: [0, 1, 2, 1], oct: 12, vel: 0.022 },
        hook: { v: 'lead', a: [4, null, 4, null, null, 4, null, 2, 4, null, null, 6, null, null, 2, null], b: [2, null, 4, null, 5, null, 4, null, 2, null, 1, null, 0, null, null, null], min: 3, snap: [0, 8], oct: 12, len: 1.5, vel: 0.034 },
        build: { drum: 'snare', fx: 'riser-chip' }, marks: { d: 'crash', every: 4, vel: 0.22 },
      },
    },
    pinata: {
      id: 'pinata', edition: 'pinata', players: 1, name: 'Fiesta Piñata', tagline: 'Dulces, confeti y cumbia en cada golpe.',
      palette: { accent: '#ff5982', accent2: '#ffe047', dark: '#1c0f28', glow: '#ff8fe0' },
      feel: { swing: 0.05, bpmStep: 6, bpmMax: 200, sync: 0.8 },
      words: words(['¡DALE!', '¡ÓRALE!', '¡OLÉ!', '¡PIÑATAZO!'], ['¡ÁNDALE!', '¡BIEN!'], ['¡AY!', '¡FALLÓ!'],
        { 8: '¡FIESTA!', 16: '¡LLUVIA DE DULCES!', 24: '¡QUÉ FIESTÓN!', 32: '¡REY DE LA PIÑATA!' }, '¡OTRA RONDA!', '¡DALE, DALE!', { intro: '¡QUE EMPIECE!', verse: '¡OTRA RONDA!', pre: '¡YA CASI REVIENTA!', chorus: '¡PIÑATAZO!', bridge: '¡EL CORRIDO!' }),
      fx: { ambient: 'fiesta', burst: 'candy', action: 'stick', shake: 0.9, punch: 0.014, flash: 0.13, text: 'fiesta' },
      sound: {
        kit: 'latin', voices: 'latin', space: { reverb: 0.14, delay: 0.1, delayBeats: 0.75, pump: 0.2 }, mix: 0.92,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'pinata-whack', perfect: 'candy-rain', pair: 'maraca-shake', miss: 'trumpet-fail', combo: 'fiesta-horn', stage: 'riser-latin', go: 'cowbell', press: 'stick-swish' },
      },
      score: {
        mode: 'full', rootSemi: 7, scale: 'major', chordBars: 2,
        prog: [[[0, 4, 7], [5, 9, 12], [7, 11, 14, 17], [0, 4, 7]], [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14, 17]], [[0, 4, 7], [7, 11, 14], [5, 9, 12], [7, 11, 14, 17]]],
        drums: [
          { d: 'kick', p: '9.....9...9.....', q: '9.....9...9...6.', f: '9.....9.9.9.9.9.', min: 0 },
          { d: 'snare', p: '....5.......5..4', q: '....5..4....5...', f: '....5...5.5.7799', min: 1 },
          { d: 'guiro', fx: true, p: '7.4.7.4.7.4.7.4.', q: '7.4.7.47.4.7.4.7', min: 0 },
          { d: 'conga-lo', fx: true, p: '......7.....7.9.', q: '......7...9.7...', min: 1 },
          { d: 'conga-hi', fx: true, p: '..6.....6.6.....', min: 2 },
          { d: 'cowbell', fx: true, p: '5...5...5...5...', min: 3 },
          { d: 'clave', fx: true, p: '9.....9.....9...', q: '....9...9.......', min: 2 },
          { d: 'open-hat', p: '..4...4...4...4.', min: 2 },
          { d: 'tom-high', p: '................', f: '........6.6.7.8.', min: 1 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 3, 8], [6, 0, 2, 7], [8, 7, 2, 8], [12, 0, 2, 7], [14, 7, 2, 6]], b: [[0, 0, 3, 8], [6, 7, 1, 6], [8, 0, 3, 8], [12, 5, 2, 7], [14, 7, 2, 7]] },
        comp: { v: 'accordion', p: '..6...6...6...6.', q: '..6...6...6..66.', len: 2, min: 1, vel: 0.03, strum: 6 },
        hook: { v: 'lead', a: [4, null, 5, null, 4, 2, null, null, 4, null, 5, null, 7, null, 5, null], b: [2, null, 4, null, 2, 0, null, null, 2, 3, 4, null, 2, null, null, null], min: 3, snap: [0, 8], oct: 12, len: 1.6, vel: 0.036, echo: true },
        stab: { v: 'brass', p: '................', f: '..........7.7.7.', min: 3, vel: 0.04 },
        build: { drum: 'conga-hi', fx: 'riser-latin' }, marks: { d: 'splash', every: 4, vel: 0.3 },
      },
    },
    santa: {
      id: 'santa', edition: 'santa', players: 1, name: 'Santa Express', tagline: 'Cascabeles, nieve y regalos al compás.',
      palette: { accent: '#ff425a', accent2: '#9ee8ff', dark: '#081a28', glow: '#ffffff' },
      feel: { swing: 0.07, bpmStep: 5, bpmMax: 180, sync: 0.2 },
      words: words(['¡JO JO JO!', '¡CLING!', '¡REGALO!'], ['¡DING!', '¡BIEN!'], ['¡OH OH!', '¡CARBÓN!'],
        { 8: '¡TRINEO EN MARCHA!', 16: '¡FELIZ NAVIDAD!', 24: '¡NOCHE DE MILAGROS!', 32: '¡MAGIA POLAR!' }, '¡OTRA ENTREGA!', '¡A REPARTIR!', { intro: '¡A CARGAR EL TRINEO!', verse: '¡OTRA ENTREGA!', pre: '¡CAMPANAS EN EL AIRE!', chorus: '¡FELIZ NAVIDAD!', bridge: '¡NOCHE DE PAZ!' }),
      fx: { ambient: 'snow', burst: 'snow', action: 'cane', shake: 0.6, punch: 0.01, flash: 0.1, text: 'festive' },
      sound: {
        kit: 'sleigh', voices: 'sleigh', space: { reverb: 0.22, delay: 0.08, delayBeats: 0.75, pump: 0.16 }, mix: 1.12, lift: 24,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'sleigh-jingle', perfect: 'glock-run', pair: 'bell-cluster', miss: 'coal-clunk', combo: 'ho-ho-ho', stage: 'riser-bells', go: 'sleigh-jingle', press: 'cane-twang' },
      },
      score: {
        mode: 'full', rootSemi: 5, scale: 'major', chordBars: 2,
        prog: [[[0, 4, 7], [5, 9, 12], [7, 11, 14, 17], [0, 4, 7]], [[0, 4, 7], [9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], [[0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14, 17]]],
        drums: [
          { d: 'kick', p: '9.......6.......', q: '9.......6.....3.', f: '9...6...9...6.6.', min: 0 },
          { d: 'snare', p: '........5.......', q: '....3...5...3...', f: '........5...5.55', min: 1 },
          { d: 'sleigh', fx: true, p: '6.4.6.4.6.4.6.4.', q: '6.4.6.46.4.6.4.6', min: 0 },
          { d: 'woodblock', fx: true, p: '5..45..45..45..4', min: 1 },
          { d: 'hihat', p: '..3...3...3...3.', min: 2 },
          { d: 'tom-high', p: '................', f: '............5.7.', min: 1 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 3, 9], [4, 7, 1, 5], [8, 0, 3, 8], [12, 7, 1, 5], [14, 12, 1, 4]], b: [[0, 0, 3, 9], [4, 7, 1, 5], [8, 5, 3, 8], [12, 7, 1, 5], [14, 4, 1, 4]] },
        pad: { v: 'strings', min: 1, vel: 0.032 },
        hook: { v: 'lead', a: [4, null, 4, null, 4, null, null, null, 4, null, 4, null, 4, null, null, null], b: [4, null, 6, null, 2, null, 3, null, 4, null, null, null, null, null, null, null], min: 2, snap: [0, 8], oct: 12, len: 1.7, vel: 0.04 },
        arp: { v: 'celesta', min: 2, rate: 2, shape: [0, 1, 2, 3, 2, 1], oct: 24, vel: 0.02 },
        build: { drum: 'snare', fx: 'riser-bells' }, marks: { d: 'crash', every: 4, vel: 0.22 },
      },
    },
    martial: {
      id: 'martial', edition: 'martial', players: 1, name: 'Dojo Impact', tagline: 'Taiko, kiai y golpes que hacen temblar el tatami.',
      palette: { accent: '#ff9642', accent2: '#ffd45c', dark: '#1c120d', glow: '#ffcf8a' },
      feel: { swing: 0, bpmStep: 5, bpmMax: 180, sync: 0.3 },
      words: words(['¡KIAI!', '¡IPPON!', '¡HAI!'], ['¡OSS!', '¡BIEN!'], ['¡GUARDIA!', '¡FALLÓ!'],
        { 8: '¡RACHA!', 16: '¡COMBO DORADO!', 24: '¡MAESTRO!', 32: '¡LEYENDA DEL DOJO!' }, '¡SIGUIENTE KATA!', '¡HAJIME!', { intro: '¡HAJIME!', verse: '¡SIGUIENTE KATA!', pre: '¡EL TAMBOR LLAMA!', chorus: '¡KIAI!', bridge: '¡CALMA EN EL DOJO!' }),
      fx: { ambient: 'dojo', burst: 'impact', action: 'fist', shake: 1.6, punch: 0.022, flash: 0.18, text: 'brush' },
      sound: {
        kit: 'taiko', voices: 'taiko', space: { reverb: 0.2, delay: 0.05, delayBeats: 0.5, pump: 0.28 }, mix: 0.8,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'pad-punch', perfect: 'kiai', pair: 'wood-clap', miss: 'gong-low', combo: 'taiko-roll', stage: 'riser-taiko', go: 'wood-clap', press: 'fist-whoosh' },
      },
      score: {
        mode: 'full', rootSemi: 2, scale: 'insen', chordBars: 2,
        prog: [[[0, 7, 12], [1, 8, 13], [0, 7, 12], [10, 17, 22]], [[0, 7, 12], [10, 17, 22], [8, 15, 20], [7, 14, 19]], [[0, 7, 12], [3, 10, 15], [1, 8, 13], [0, 7, 12]]],
        drums: [
          { d: 'kick', p: '9.......9...9...', q: '9.......9..69...', f: '9...9...9.9.9999', min: 0 },
          { d: 'tom-low', p: '....6...........', q: '....6.......6...', f: '....6...6.6.9999', min: 1 },
          { d: 'snare', p: '..4...4...4...4.', q: '..4...4.4.4...4.', f: '..4.4.4.4.6.6.77', min: 1 },
          { d: 'woodblock', fx: true, p: '9...............', q: '9.......9.......', min: 1 },
          { d: 'hihat', p: '3...3...3...3...', min: 2 },
          { d: 'gong', fx: true, p: '9...............', min: 3, bars: 4 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 4, 9], [8, 0, 3, 8], [12, 7, 2, 6]], b: [[0, 0, 4, 9], [8, 7, 3, 8], [12, 0, 2, 7]] },
        pad: { v: 'drone', min: 1, vel: 0.038 },
        hook: { v: 'lead', a: [0, null, null, null, 2, null, null, 3, null, null, 2, null, 0, null, null, null], b: [4, null, null, 3, null, 2, null, null, 0, null, null, null, 2, null, 3, null], min: 3, snap: [0, 8], oct: 12, len: 2.4, vel: 0.04 },
        arp: { v: 'koto', min: 2, rate: 2, shape: [0, 2, 1, 3], oct: 12, vel: 0.022 },
        build: { drum: 'tom-low', fx: 'riser-taiko' }, marks: { d: 'crash', every: 4, vel: 0.3 },
      },
    },
    plush: {
      id: 'plush', edition: 'plush', players: 1, name: 'Squishy Beat', tagline: 'Ternura que rebota, brilla y hace pop.',
      palette: { accent: '#ff9ec8', accent2: '#b8e8ff', dark: '#1d152b', glow: '#fff0f8' },
      feel: { swing: 0.1, bpmStep: 4, bpmMax: 160, sync: 0.4 },
      words: words(['¡KAWAII!', '¡SQUISH!', '¡POYO!', '¡POP!'], ['¡UWU!', '¡BIEN!'], ['¡BUAA!', '¡OOPS!'],
        { 8: '¡ADORABLE!', 16: '¡SÚPER SQUISH!', 24: '¡ARCOÍRIS!', 32: '¡MÁXIMA TERNURA!' }, '¡SIGUIENTE NUBE!', '¡A REBOTAR!', { intro: '¡HOLA, NUBE!', verse: '¡SIGUIENTE NUBE!', pre: '¡SE VIENE EL POP!', chorus: '¡SÚPER SQUISH!', bridge: '¡HORA DE LA SIESTA!' }),
      fx: { ambient: 'dream', burst: 'hearts', action: 'arm', shake: 0.3, punch: 0.008, flash: 0.08, text: 'bubble' },
      sound: {
        kit: 'soft', voices: 'soft', space: { reverb: 0.3, delay: 0.14, delayBeats: 0.75, pump: 0.22 }, mix: 1, lift: 24,
        lanes: ['kick', 'snare', 'tom-high', 'ride'],
        sfx: { hit: 'plush-squish', perfect: 'pop-sparkle', pair: 'boing', miss: 'squeak-down', combo: 'star-chime', stage: 'riser-dream', go: 'pop-sparkle', press: 'boing-arm' },
      },
      score: {
        mode: 'full', rootSemi: 5, scale: 'majpent', chordBars: 2,
        prog: [[[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], [[0, 4, 7, 11], [4, 7, 11, 14], [9, 12, 16, 19], [5, 9, 12, 16]], [[5, 9, 12, 16], [7, 11, 14, 17], [4, 7, 11, 14], [9, 12, 16, 19]]],
        drums: [
          { d: 'kick', p: '9.....6...6.....', q: '9.....6...6...3.', f: '9.....6.9.6.....', min: 0 },
          { d: 'snare', p: '........6.......', q: '....2...6...2...', f: '........6...6.66', min: 1 },
          { d: 'snap', fx: true, p: '....6.......6...', min: 2 },
          { d: 'hihat', p: '4.2.4.2.4.2.4.2.', q: '4.2.4.24.2.4.2.4', min: 0 },
          { d: 'shaker', fx: true, p: '..3...3...3...3.', min: 1 },
          { d: 'tom-high', p: '................', f: '............4.5.', min: 2 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 4, 8], [6, 0, 2, 5], [10, 7, 2, 6], [14, 12, 1, 4]], b: [[0, 0, 4, 8], [6, 7, 2, 5], [10, 0, 2, 6], [14, 5, 1, 4]] },
        comp: { v: 'epiano', p: '9.....6.....6...', q: '9.....6...6...6.', len: 3, min: 1, vel: 0.03, strum: 14 },
        pad: { v: 'pad', min: 1, vel: 0.026 },
        hook: { v: 'lead', a: [4, null, null, 2, null, 4, null, null, 5, null, 4, null, 2, null, null, null], b: [2, null, 0, null, 2, null, 4, null, null, 5, null, null, 4, null, 2, null], min: 2, snap: [0, 8], oct: 12, len: 2.2, vel: 0.034, echo: true },
        arp: { v: 'musicbox', min: 2, rate: 2, shape: [0, 1, 2, 3, 2, 1], oct: 24, vel: 0.018 },
        build: { drum: 'snare', fx: 'riser-dream' }, marks: { d: 'splash', every: 4, vel: 0.2 },
      },
    },
    drums: {
      id: 'drums', edition: 'drums', players: 1, name: 'Drum Session', tagline: 'Dos bongós, un bombo profundo y una banda que sigue el compás.',
      palette: { accent: '#ff9a2e', accent2: '#8b6cff', dark: '#0b0a14', glow: '#ffd7a0' },
      feel: { swing: 0.04, bpmStep: 5, bpmMax: 156, sync: 0 },
      words: words(['¡TUM!', '¡TA!', '¡BOMBO!', '¡EN CLAVE!'], ['¡BIEN!', '¡AL PULSO!'], ['¡FUERA DE TIEMPO!', '¡VUELVE AL PULSO!'],
        { 8: '¡EN CLAVE!', 16: '¡REDOBLE!', 24: '¡SOLO DE BONGÓ!', 32: '¡TODO AL COMPÁS!' }, '¡NUEVO COMPÁS!', '¡1, 2, 3, 4!',
        { intro: '¡1, 2, 3, 4!', verse: '¡ENTRA EL BONGÓ!', pre: '¡REDOBLE!', chorus: '¡TODA LA BANDA!', bridge: '¡SOLO DE BONGÓ!' }),
      fx: { ambient: 'stage', burst: 'drums', action: 'sticks', shake: 1.3, punch: 0.018, flash: 0.15, text: 'rock' },
      sound: {
        kit: 'bongo', voices: 'latin', space: { reverb: 0.075, delay: 0.02, delayBeats: 0.75, pump: 0.13 }, mix: 0.73,
        lanes: ['bongo-low', 'bongo-high', 'kick', 'hihat'],
        pairDrum: 'deep-kick',
        sfx: { hit: 'bongo-muted', perfect: 'clave', pair: 'deep-kick', miss: 'stick-drop', combo: 'clave', stage: 'riser-drums', go: 'clave', press: 'bongo-muted' },
      },
      score: {
        mode: 'full', rootSemi: 9, scale: 'minor', chordBars: 2,
        prog: [
          [[0, 3, 7, 10], [5, 8, 12, 15], [8, 12, 15, 19], [7, 11, 14, 17]],
          [[0, 3, 7, 10], [10, 14, 17], [8, 12, 15, 19], [7, 11, 14, 17]],
        ],
        drums: [],
        bass: { v: 'bass', min: 0, oct: -12, fold: 5, a: [[0, 0, 3, 7], [6, 0, 3, 8], [10, 7, 2, 6], [14, 0, 2, 9]], b: [[2, 0, 3, 7], [6, 7, 2, 7], [10, 0, 3, 8], [14, 7, 2, 8]] },
        comp: { v: 'pluck', pick: [1, 2, 3], p: '..8.5.9...6.8...', q: '8..5..8.6.7..8..', len: 1.3, min: 0, vel: 0.049, strum: 4 },
        stab: { v: 'brass', pick: [1, 2], p: '.....6.......7..', q: '..8.......6.....', len: 2, min: 3, vel: 0.062, strum: 6 },
        pad: { v: 'accordion', min: 2, vel: 0.019 },
        hook: { v: 'pluck', alt: true, a: [null, null, 2, null, null, 4, null, null, 3, null, 2, null, null, 1, null, null], b: [4, null, null, 3, null, null, 2, null, null, 0, null, 1, null, null, null, null], min: 3, snap: [0, 8], oct: 12, len: 1.7, vel: 0.132 },
      },
    },
    // Topo Loco (7.17.0): whack-a-mole at a fairground. Every lane is a hole and a xylophone bar, so whacking moles plays the carnival tune.
    mole: {
      id: 'mole', edition: 'mole', players: 1, name: 'Topo Loco', tagline: 'Pégale al topo antes de que se esconda.',
      palette: { accent: '#7bd86a', accent2: '#ffcf4a', dark: '#1b1208', glow: '#ffe9a8' },
      feel: { swing: 0.04, bpmStep: 6, bpmMax: 170, sync: 0.4 },
      words: words(['¡TOC!', '¡PAF!', '¡BONK!', '¡TOPAZO!'], ['¡BIEN!', '¡ZAS!'], ['¡SE ESCAPÓ!', '¡FALLASTE!'],
        { 8: '¡QUÉ PUNTERÍA!', 16: '¡FIEBRE DE TOPOS!', 24: '¡REY DEL MAZO!', 32: '¡LEYENDA DE LA FERIA!' }, '¡OTRA RONDA!', '¡A GOLPEAR!',
        { intro: '¡ABRE LA FERIA!', verse: '¡OTRA RONDA!', pre: '¡SALEN MÁS TOPOS!', chorus: '¡LLUVIA DE TOPOS!', bridge: '¡RESPIRA, MAZO!' }),
      fx: { ambient: 'garden', burst: 'dirt', action: 'mallet', shake: 1.1, punch: 0.014, flash: 0.12, text: 'cartoon' },
      sound: {
        kit: 'fair', voices: 'fair', space: { reverb: 0.1, delay: 0.1, delayBeats: 0.75, pump: 0.16 }, mix: 1.1,
        lanes: ['tom-low', 'tom-high', 'tom-low', 'tom-high'],
        sfx: { hit: 'bonk', perfect: 'bonk-star', pair: 'double-bonk', miss: 'slide-down', combo: 'slide-up', stage: 'riser-fair', go: 'carnival-bell', press: 'mallet-swing' },
      },
      score: {
        mode: 'full', rootSemi: 7, scale: 'major', chordBars: 2,
        prog: [[[0, 4, 7], [5, 9, 12], [7, 11, 14, 17], [0, 4, 7]], [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14, 17]]],
        drums: [
          { d: 'kick', p: '9.......7.......', q: '9.......7.....4.', f: '9...5...9...5.6.', min: 0 },
          { d: 'woodblock', fx: true, p: '....7.......7...', q: '....7...4...7...', min: 1 },
          { d: 'shaker', fx: true, p: '4.3.4.3.4.3.4.3.', min: 0 },
          { d: 'cowbell', fx: true, p: '..4...4...4...4.', min: 3 },
          { d: 'tom-high', p: '................', f: '............4.6.', min: 2 },
        ],
        bass: { v: 'bass', min: 0, oct: -12, a: [[0, 0, 3, 9], [8, 7, 3, 8], [12, 7, 1, 5]], b: [[0, 0, 3, 9], [8, 7, 3, 8], [12, 12, 1, 5], [14, 7, 1, 5]] },
        comp: { v: 'calliope', p: '....8.......8...', q: '....8...5...8...', len: 2.4, min: 0, vel: 0.03, strum: 5 },
        arp: { v: 'glock', min: 2, rate: 2, shape: [0, 1, 2, 1], oct: 24, vel: 0.016 },
        build: { drum: 'snare', fx: 'riser-fair' }, marks: { d: 'crash', every: 4, vel: 0.24 },
      },
    },
  };

  // Resolve a normalized Palm Beat configuration (edition + players) to an identity record. Classic plays its own song unless the
  // configuration asks for the original random partitura (`songs: false`), which resolves to the 7.15.0 identity.
  function resolve(cfg) {
    const edition = cfg?.edition && cfg.edition !== 'classic' ? cfg.edition : 'classic';
    if (edition === 'classic') { const id = cfg?.players === 2 ? 'classic2' : 'classic1'; return cfg?.songs === false ? LEGACY_CLASSIC[id] : IDENTITIES[id]; }
    return IDENTITIES[edition] || IDENTITIES.classic1;
  }
  const get = id => IDENTITIES[id] || null;
  const getLegacy = id => LEGACY_CLASSIC[id] || null;
  const list = () => Object.values(IDENTITIES);
  // Word choice is deterministic per event so that replays and tests are stable.
  const pickWord = (list, key) => list.length ? list[Math.abs(Math.floor(key)) % list.length] : '';
  const milestoneWord = (identity, combo) => {
    const table = identity?.words?.combo || {};
    const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
    let best = null; for (const k of keys) if (combo >= k) best = k;
    return best == null ? '' : table[best];
  };
  const api = { IDENTITIES, LEGACY_CLASSIC, getLegacy, SCALES, scaleSemitone, swingBeat, stepVelocity, resolve, get, list, pickWord, milestoneWord };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatIdentity = api;
})(typeof window === 'undefined' ? globalThis : window);
