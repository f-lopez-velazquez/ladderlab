/* TOPO LOCO: whack-a-mole with eight holes and up to three independent targets in a round.
   The browser runs the game (schedule, judging, score); the learner's Ladder decides each hammer:  PULSADOR_i + TOPO_i_ARRIBA -> MARTILLO_i.
   Contract `topo-whack-v1` (same spirit as Palm Beat's palm-sorter-v4, eight lanes instead of four, no clap):
     %I0.0-7  PULSADOR_1..8      physical buttons (Arduino D2-D9, to GND with the internal pull-up)
     %I1.0-7  TOPO_1..8_ARRIBA   virtual detectors written by the game: 1 while the mole of that hole is up
     %I2.0-2  HAY_TOPO, PARTIDA_ACTIVA, CUENTA_ATRAS   virtual game state
     %Q0.0-7  MARTILLO_1..8      the learner's hammers (virtual, no pin): the game judges the hit from them
     %Q1.0-7  LED_TOPO_1..8      physical LEDs (D10-D13, A0-A3): mirror TOPO_i_ARRIBA unless the learner writes that coil
     %Q2.0    VIBRADOR           physical vibrator driver (A4): pulses on a hit unless the learner writes that coil
     %Q3.0-3  GANAR, PERDER, ACIERTO, ERROR      read-only results (ACIERTO/ERROR are 150 ms pulses)
     %Q4.0-7  GOLPE_1..8         read-only 150 ms pulse: mole of that hole whacked
     %Q5.0-7  FALLO_1..8         read-only 150 ms pulse: mole of that hole escaped, or a wrong press on that hole
   Pure and deterministic given a seed: no DOM, audio or canvas. */
(function (root) {
  'use strict';
  const VERSION = 'topo-whack-v1', HOLES = 8, COUNTDOWN_MS = 3000, FIRST_DELAY_MS = 900, PULSE_MS = 150, PULSE_GAP_MS = 40, PERFECT_FRACTION = 0.45;
  const HAMMER_GRACE_MS = 120, SCAN_MS = 20, STALL_MS = 120, STALL_CAP_MS = 1500, GRACE_MS = 150; // a frame stall longer than STALL_MS moves the mole's deadline by the lost time; a press at a hole this soon after its mole left is not a second mistake
  const MOLE_RISE_MS = 140, MOLE_FALL_MS = 170; // visual only: the detector is up for the whole `upMs`
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const BUTTONS = range(HOLES, i => `%I0.${i}`), MOLES = range(HOLES, i => `%I1.${i}`), HAMMERS = range(HOLES, i => `%Q0.${i}`), LEDS = range(HOLES, i => `%Q1.${i}`);
  const VIBRATOR = '%Q2.0', STATE = { anyMole: '%I2.0', active: '%I2.1', countdown: '%I2.2' };
  const RESULTS = ['%Q3.0', '%Q3.1', '%Q3.2', '%Q3.3'], HITS = range(HOLES, i => `%Q4.${i}`), FAULTS = range(HOLES, i => `%Q5.${i}`);
  const ALL_RESULTS = [...RESULTS, ...HITS, ...FAULTS];
  const IO = { buttons: BUTTONS, moles: MOLES, hammers: HAMMERS, leds: LEDS, vibrator: VIBRATOR, state: STATE, results: ALL_RESULTS, win: RESULTS[0], lose: RESULTS[1], hit: RESULTS[2], error: RESULTS[3], hits: HITS, faults: FAULTS,
    anyMole: STATE.anyMole, active: STATE.active, countdown: STATE.countdown };
  const RESULT_NAMES = ['GANAR', 'PERDER', 'ACIERTO', 'ERROR', ...range(HOLES, i => `GOLPE_${i + 1}`), ...range(HOLES, i => `FALLO_${i + 1}`)];
  const RESULT_HELP = [
    'Queda en 1 al alcanzar la meta de topos golpeados. En modo infinito no hay victoria final. Reiniciar o parar lo borra.',
    'Queda en 1 al agotar los fallos permitidos. Terminar manualmente no es derrota. Reiniciar lo borra.',
    'Pulso de 150 ms cuando hay un acierto. Los golpes del mismo ciclo comparten el pulso. Usa GOLPE_n para distinguir cada madriguera.',
    'Pulso de 150 ms cuando hay un fallo. Usa FALLO_n para distinguir fallos en varias madrigueras en el mismo ciclo.',
    ...range(HOLES, i => `Pulso de 150 ms cuando se golpea el topo de la madriguera ${i + 1}. Sólo lectura, sin GPIO.`),
    ...range(HOLES, i => `Pulso de 150 ms por un fallo en la madriguera ${i + 1}: el topo se escapó o pulsaste ahí sin topo. Sólo lectura, sin GPIO.`),
  ];
  // Eight hole colours (hard hat, button, key cap). Distinct for colour-blind players: they also carry a number and a key.
  const HOLE_COLORS = ['#ffd45c', '#ff5b6e', '#49dda5', '#6ec8ff', '#ff9a3c', '#c58bff', '#ff8ccf', '#e8eef7'];
  const COLOR_NAMES = ['Dorado', 'Rojo', 'Verde', 'Azul', 'Naranja', 'Morado', 'Rosa', 'Blanco'];
  // G major pentatonic across the eight holes: whacking a mole plays its note (semitones above G3).
  const HOLE_SEMITONES = [12, 14, 16, 19, 21, 24, 26, 28];
  const KEY_PRESETS = {
    numbers: ['1', '2', '3', '4', '5', '6', '7', '8'],
    blocks: ['q', 'w', 'e', 'r', 'a', 's', 'd', 'f'],     // the same 4 x 2 block as the holes on screen
    hands: ['a', 's', 'd', 'f', 'j', 'k', 'l', 'ñ'],      // home row, four fingers on each hand
  };
  const KEY_PRESET_NAMES = { numbers: 'Números 1–8', blocks: 'Bloque Q W E R / A S D F (igual que la pantalla)', hands: 'Dos manos: A S D F · J K L Ñ', custom: 'Personalizadas' };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const finite = (value, fallback, low, high) => Number.isFinite(Number(value)) ? clamp(Number(value), low, high) : fallback;
  const pick = (value, list, fallback) => list.includes(value) ? value : fallback;
  const text = (value, fallback, max) => { const s = String(value ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); return s || fallback; };
  const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value).toLowerCase() : fallback;
  const asset = value => /^[0-9a-f]{64}$/i.test(String(value || '')) ? String(value).toLowerCase() : '';

  // ── Levels ───────────────────────────────────────────────────────────────────────────────────────
  // A mole stays up `upStart` ms and every whacked mole multiplies that by `speedup` down to `upMin`; the rest between moles is random in [gapMin, gapMax].
  const DEFAULT_LEVELS = [
    { id: 'facil', name: '01 · Calentamiento', upStart: 1800, upMin: 1000, gapMin: 600, gapMax: 1400, speedup: 0.96, goal: 12, lives: 5 },
    { id: 'medio', name: '02 · Feria', upStart: 1400, upMin: 700, gapMin: 450, gapMax: 1100, speedup: 0.95, goal: 20, lives: 5 },
    { id: 'dificil', name: '03 · Topo loco', upStart: 1000, upMin: 520, gapMin: 300, gapMax: 900, speedup: 0.94, goal: 30, lives: 5 },
  ];
  const GROUP_CHANCES = { medio: { two: 25, three: 10 }, dificil: { two: 40, three: 25 } };
  const groupChances = level => Object.hasOwn(GROUP_CHANCES, level?.id) ? { ...GROUP_CHANCES[level.id] } : null;
  const WELCOME = 'Los topos asoman al azar en ocho madrigueras. Tu Ladder acciona el martillo de cada topo.';
  function normalizeLevel(raw, index = 0, sharedLives) {
    const d = DEFAULT_LEVELS[Math.min(index, DEFAULT_LEVELS.length - 1)], v = raw && typeof raw === 'object' ? raw : {};
    const upStart = Math.round(finite(v.upStart, d.upStart, 300, 6000)), gapMin = Math.round(finite(v.gapMin, d.gapMin, 150, 6000));
    return {
      id: text(v.id, d.id, 24), name: text(v.name, d.name, 60), upStart, upMin: Math.round(finite(v.upMin, d.upMin, 250, upStart)),
      gapMin, gapMax: Math.round(finite(v.gapMax, d.gapMax, gapMin, 8000)), speedup: finite(v.speedup, d.speedup, 0.8, 1),
      goal: Math.round(finite(v.goal ?? v.perfectTarget, d.goal, 1, 999)), lives: Math.round(finite(v.lives ?? sharedLives, d.lives, 1, 999)),
    };
  }
  const upMsFor = (level, hits) => Math.max(level.upMin, Math.round(level.upStart * Math.pow(level.speedup, Math.max(0, hits))));

  function normalizeSettings(raw = {}) {
    const v = raw && typeof raw === 'object' ? raw : {};
    let preset = pick(v.keyPreset, [...Object.keys(KEY_PRESETS), 'custom'], 'numbers'), keys = KEY_PRESETS[preset];
    if (preset === 'custom') {
      const custom = range(HOLES, i => text(v.keys?.[i], KEY_PRESETS.numbers[i], 1).toLowerCase());
      if (new Set(custom).size === HOLES && custom.every(k => /[a-z0-9ñ]/.test(k))) keys = custom; else { preset = 'numbers'; keys = KEY_PRESETS.numbers; }
    }
    const sharedLives = Number.isFinite(Number(v.lives)) ? Math.round(finite(v.lives, 5, 1, 999)) : undefined;
    return {
      game: 'topo', version: VERSION, title: text(v.title, 'TOPO LOCO', 60), subtitle: text(v.subtitle, 'Pega al topo antes de que se esconda', 100),
      welcome: text(v.welcome === 'Un topo asoma al azar en una de ocho madrigueras. Tu Ladder acciona el martillo del topo correcto.' ? WELCOME : v.welcome, WELCOME, 220),
      goalMode: pick(v.goalMode, ['hits', 'infinite'], 'hits'), inputMode: pick(v.inputMode, ['keyboard', 'touch', 'usb', 'mixed'], 'keyboard'),
      theme: pick(v.theme, ['day', 'night'], 'day'), keyPreset: preset, keys,
      levels: (Array.isArray(v.levels) && v.levels.length ? v.levels : DEFAULT_LEVELS).slice(0, 12).map((l, i) => normalizeLevel(l, i, sharedLives)),
      holeColors: range(HOLES, i => color(v.holeColors?.[i], HOLE_COLORS[i])),
      effects: v.effects !== false, motion: v.motion !== false, muted: v.muted === true,
      musicVolume: finite(v.musicVolume, 0.4, 0, 1), sfxVolume: finite(v.sfxVolume, 0.7, 0, 1),
      latencyMs: finite(v.latencyMs, 0, -250, 250), debounceMs: finite(v.debounceMs, 18, 0, 80),
      scoring: { hit: Math.round(finite(v.scoring?.hit, 100, 1, 10000)), perfect: Math.round(finite(v.scoring?.perfect, 150, 1, 10000)), speed: Math.round(finite(v.scoring?.speed, 50, 0, 10000)), comboStep: Math.round(finite(v.scoring?.comboStep, 5, 1, 100)) },
      playerNames: [text(v.playerNames?.[0], 'Jugador 1', 60)], team: text(v.team, '', 80), group: text(v.group, '', 50),
      logoId: asset(v.logoId),
    };
  }

  // ── Seeds ────────────────────────────────────────────────────────────────────────────────────────
  const seedValue = value => typeof value === 'number' && Number.isFinite(value) ? value >>> 0 : null;
  function newSeed() { const c = root.crypto; if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0]; return Math.floor(Math.random() * 4294967296) >>> 0; }
  function randomFor(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ── The game ─────────────────────────────────────────────────────────────────────────────────────
  class Game {
    constructor(config, levelIndex = 0) {
      this.config = normalizeSettings(config); this._fixedSeed = seedValue(config?.runSeed ?? config?.seed); this.seed = this._fixedSeed ?? newSeed();
      this.levelIndex = clamp(Math.floor(levelIndex) || 0, 0, this.config.levels.length - 1); this.level = this.config.levels[this.levelIndex];
      this.state = 'idle'; this.events = []; this._pending = []; this._wall = 0; this._initialize();
    }
    _initialize() {
      this._rng = randomFor(this.seed); this._serial = 0; this.moles = []; this.history = []; this._lastHoles = []; this._nextAt = FIRST_DELAY_MS; this._lastCountdown = null;
      this._groupChances = groupChances(this.level);
      this.buttons = Array(HOLES).fill(false); this._raw = Array(HOLES).fill(false); this._rawAt = Array(HOLES).fill(-Infinity); this._rose = Array(HOLES).fill(-Infinity);
      this._lastOut = Array(HOLES).fill(false); this._pulses = {}; this._goalAnnounced = false; this._releaseGate = true;
      this._lastScanWall = null; this._grace = Array(HOLES).fill(-Infinity); this._penalized = new Set();
      this._pausedAt = null; this._pausedState = null; this._endedAt = null; this._finishedWall = null; this._endReason = null; this._t = -COUNTDOWN_MS; this.lastError = ''; this.responseMs = null;
      this.stats = { score: 0, combo: 0, maxCombo: 0, hits: 0, perfect: 0, good: 0, misses: 0, escapes: 0, wrongPresses: 0, errorStreak: 0, lives: this.level.lives, maxLives: this.level.lives, precision: 0, elapsedMs: 0, speed: 0, avgReactionMs: 0, bestReactionMs: 0, perHole: Array(HOLES).fill(0) };
      this._reactionSum = 0; this._clearSignals(); this._syncLoss();
    }
    get mole() { return this.moles[0] || null; }
    _clearSignals() { this.signals = Object.fromEntries([...BUTTONS, ...MOLES, ...Object.values(STATE)].map(a => [a, false])); }
    _emit(type, extra = {}) { const e = { type, at: this._t ?? 0, ...extra }; this.events.push(e); if (this.events.length > 128) this.events.shift(); this._pending.push(e); return e; }
    start(now = 0) {
      this.seed = this._fixedSeed ?? newSeed(); this.events = []; this._pending = []; this.state = 'idle'; this._initialize(); this._wall = Number(now) || 0;
      this._origin = this._wall + COUNTDOWN_MS; this.state = 'countdown'; this._emit('start'); return this;
    }
    time(now) { const wall = Number.isFinite(Number(now)) ? Math.max(this._wall, Number(now)) : this._wall; return this._origin === undefined ? 0 : (this.state === 'paused' ? this._pausedAt : this._endedAt ?? wall) - this._origin; }
    // Ladder timers run on this clock: monotonic from the first countdown tick and still running after the match ends.
    ladderTime(now) { return Math.max(0, this.time(now) + COUNTDOWN_MS + (this._finishedWall != null ? Math.max(0, now - this._finishedWall) : 0)); }
    goalReached() { return this.config.goalMode === 'hits' && this.stats.hits >= this.level.goal; }
    lossProgress() { const limit = this.level.lives, used = Math.min(limit, this.config.goalMode === 'infinite' ? this.stats.errorStreak : this.stats.misses), remaining = Math.max(0, limit - used); return { mode: 'lives', limit, used, remaining, percent: 100 * remaining / limit, unit: 'fallos', perError: 1 }; }
    _syncLoss() { const p = this.lossProgress(); this.stats.lives = p.remaining; this.stats.maxLives = p.limit; }
    _precision() { const n = this.stats.hits + this.stats.misses; this.stats.precision = n ? 100 * this.stats.hits / n : 0; }
    _pulse(address) {
      const old = this._pulses[address];
      if (old?.scan === this._wall) return;
      const start = this._wall + (old && this._wall < old.end ? PULSE_GAP_MS : 0);
      this._pulses[address] = { start, end: start + PULSE_MS, scan: this._wall };
    }
    resultSignals(now = this._wall) {
      const enabled = !['paused', 'idle'].includes(this.state), out = {};
      out[IO.win] = this.state !== 'idle' && this.goalReached(); out[IO.lose] = enabled && this.state === 'gameover' && this._endReason !== 'manual';
      for (const a of [IO.hit, IO.error, ...HITS, ...FAULTS]) { const p = this._pulses[a]; out[a] = !!(enabled && p && now >= p.start && now < p.end); }
      return out;
    }
    releaseControls() { this.buttons.fill(false); this._raw.fill(false); this._rawAt.fill(-Infinity); this._rose.fill(-Infinity); this._releaseGate = true; this._lastOut.fill(false); for (const mole of this.moles) mole.pressedAt = null; this._clearSignals(); }
    pause(now) {
      if (!['playing', 'countdown'].includes(this.state)) return false;
      this._pausedAt = Math.max(this._wall, Number(now) || 0); this._pausedState = this.state; this._t = this.time(now); this.state = 'paused'; this._pulses = {}; this._lastScanWall = null; this.releaseControls(); this._emit('pause'); return true;
    }
    resume(now) {
      if (this.state !== 'paused') return false;
      const wall = Math.max(this._wall, Number(now) || 0); this._origin += wall - this._pausedAt; this._wall = wall; this.state = this._pausedState; this._pausedAt = null; this._lastScanWall = null; this._emit('resume'); return true;
    }
    stop() { this.state = 'idle'; this.releaseControls(); this.moles = []; this._emit('stop'); }
    end(now = this._wall, reason = 'manual') {
      if (!['playing', 'countdown', 'paused'].includes(this.state)) return false;
      this._wall = Math.max(this._wall, Number(now) || 0); this._t = this.time(this._wall); this.stats.elapsedMs = Math.max(0, this._t); this._finish(reason); return true;
    }
    _finish(reason) {
      const pass = !reason && this.goalReached();
      this.state = pass ? 'complete' : 'gameover'; this._endedAt = this._origin + this._t; this._finishedWall = this._wall; this._endReason = reason || 'finished'; this.moles = []; this.releaseControls();
      this._emit(pass ? 'complete' : 'gameover', { message: pass ? 'NIVEL COMPLETO' : 'FIN DEL JUEGO', passed: pass, reason: reason || 'finished' });
    }
    _spawn(appearAt) {
      let count = 1;
      if (this._groupChances) {
        const roll = this._rng() * 100, { two, three } = this._groupChances;
        count = roll < three ? 3 : roll < two + three ? 2 : 1;
      }
      if (this.config.goalMode === 'hits') count = Math.min(count, this.level.goal - this.stats.hits);
      const up = upMsFor(this.level, this.stats.hits) + (count - 1) * 220;
      // Sample without replacement, skipping all holes used by the previous group.
      const free = range(HOLES, i => i).filter(i => !this._lastHoles.includes(i));
      this.moles = range(count, () => {
        const [hole] = free.splice(Math.floor(this._rng() * free.length), 1);
        return { id: ++this._serial, hole, appearAt, upMs: up, leaveAt: appearAt + up, status: 'pending', pressedAt: null };
      });
      this._lastHoles = this.moles.map(mole => mole.hole);
      for (const mole of this.moles) this._emit('mole', { moleId: mole.id, hole: mole.hole, appearAt, upMs: up });
    }
    _resolve(mole, at) {
      this.history.push({ ...mole }); if (this.history.length > 24) this.history.shift();
      this.moles = this.moles.filter(m => m !== mole); this._grace[mole.hole] = at;
      this.signals[MOLES[mole.hole]] = false; this.signals[STATE.anyMole] = this.moles.length > 0;
      if (!this.moles.length) {
        const span = this.level.gapMax - this.level.gapMin; this._nextAt = at + Math.round(this.level.gapMin + this._rng() * span);
      }
    }
    _fail(reason, hole, message, mole = null) {
      this.lastError = message; this.stats.combo = 0; this.stats.misses++; this.stats.errorStreak++;
      if (reason === 'escape') this.stats.escapes++; else this.stats.wrongPresses++;
      this._pulse(IO.error); if (Number.isInteger(hole) && hole >= 0 && hole < HOLES) this._pulse(FAULTS[hole]);
      this._syncLoss(); this._precision(); this._emit('miss', { reason, hole, message, moleId: mole?.id, misses: this.stats.misses, lives: this.stats.lives, maxLives: this.stats.maxLives, loss: this.lossProgress() });
      if (this.stats.lives === 0) {
        this.lastError = `Sin fallos disponibles: agotaste los ${this.level.lives} permitidos (${message}).`; this.state = 'gameover'; this._endedAt = this._wall; this._finishedWall = this._wall; this._endReason = 'lives'; this.moles = []; this.releaseControls();
        this._emit('gameover', { message: 'FIN DEL JUEGO', passed: false, reason: 'lives' });
      }
    }
    beforeScan(now, raw = []) {
      this._wall = Math.max(this._wall, Number(now) || 0); this._t = this.time(this._wall); this._clearSignals(); this._penalized.clear();
      if (!['countdown', 'playing'].includes(this.state)) return { ...this.signals };
      // Extend every visible target by the time lost in a long frame.
      if (this.state === 'playing' && this._lastScanWall != null) { const gap = this._wall - this._lastScanWall; if (gap > STALL_MS) { const lost = Math.min(STALL_CAP_MS, gap - SCAN_MS); this._nextAt += lost; for (const mole of this.moles) mole.leaveAt += lost; this._emit('stall', { ms: Math.round(lost) }); } }
      this._lastScanWall = this._wall;
      this.stats.elapsedMs = Math.max(0, this._t);
      const source = range(HOLES, i => Boolean(Array.isArray(raw) ? raw[i] : raw?.buttons?.[i]));
      if (this._releaseGate) { if (source.every(v => !v)) this._releaseGate = false; source.fill(false); }
      const rises = [];
      source.forEach((value, i) => {
        if (value !== this._raw[i]) { this._raw[i] = value; this._rawAt[i] = this._t; }
        if (value !== this.buttons[i] && this._t - this._rawAt[i] >= this.config.debounceMs) { this.buttons[i] = value; if (value) { this._rose[i] = this._t; rises.push(i); } }
        this.signals[BUTTONS[i]] = this.buttons[i];
      });
      if (this._t < 0) {
        this.signals[STATE.countdown] = true; const number = Math.max(1, Math.ceil(-this._t / 1000));
        if (number !== this._lastCountdown) { this._lastCountdown = number; this._emit('countdown', { number, message: String(number) }); }
        return { ...this.signals };
      }
      if (this.state === 'countdown') { this.state = 'playing'; this._emit('go', { message: '¡YA!' }); }
      this.signals[STATE.active] = true;
      const judged = this._t - this.config.latencyMs;
      if (!this.moles.length && judged >= this._nextAt) this._spawn(judged);
      for (const mole of this.moles) {
        if (judged <= mole.leaveAt) continue;
        mole.status = 'escaped'; this._fail('escape', mole.hole, `¡Se escapó el topo ${mole.hole + 1}! Usa su pulsador para accionar el martillo.`, mole);
        if (this.state === 'gameover') return { ...this.signals };
        this._resolve(mole, judged);
      }
      const visible = this.moles.filter(mole => judged >= mole.appearAt);
      for (const mole of visible) this.signals[MOLES[mole.hole]] = true;
      this.signals[STATE.anyMole] = visible.length > 0;
      // Every fresh press at a visible hole is eligible for its own hammer.
      let wrong = -1;
      for (const i of rises) {
        this._emit('press', { hole: i });
        const mole = visible.find(m => m.hole === i);
        if (mole) mole.pressedAt = judged;
        else if (wrong < 0 && judged - this._grace[i] > GRACE_MS) wrong = i;
      }
      if (wrong >= 0 && this.state === 'playing') {
        this._penalized.add(wrong);
        const holes = visible.map(mole => mole.hole + 1);
        this._fail(holes.length ? 'wrong-hole' : 'empty-hole', wrong, holes.length ? `¡Ahí no hay topo! Madrigueras activas: ${holes.join(', ')}.` : 'Pulsación sin topo: espera a que asome.');
      }
      return { ...this.signals };
    }
    afterScan(now, read) {
      if (this.state === 'playing') {
        const out = HAMMERS.map(a => Boolean(read(a))), rising = out.map((on, i) => on && !this._lastOut[i]);
        const stray = rising.findIndex((on, i) => on && !this.signals[MOLES[i]] && !this._penalized.has(i));
        if (stray >= 0) this._fail('wrong-output', stray, `Martillo ${stray + 1} activado sin su topo: tu Ladder debe exigir PULSADOR_${stray + 1} y TOPO_${stray + 1}_ARRIBA.`, null);
        for (const mole of this.moles) {
          if (this.state !== 'playing') break;
          if (mole.pressedAt == null) continue;
          if (out[mole.hole]) this._hit(mole);
          else if (!mole.noHammer && this._t - this.config.latencyMs - mole.pressedAt >= HAMMER_GRACE_MS) {
            mole.noHammer = true; this._emit('nohammer', { hole: mole.hole, moleId: mole.id });
          }
        }
        if (this.state === 'playing') this._lastOut = out;
      } else this._lastOut.fill(false);
      return this._pending.splice(0);
    }
    _hit(m) {
      const judged = this._t - this.config.latencyMs, reaction = Math.max(0, m.pressedAt - m.appearAt), perfect = reaction <= PERFECT_FRACTION * m.upMs, s = this.stats, sc = this.config.scoring;
      m.status = 'hit'; m.hitAt = judged; m.reactionMs = reaction; s.hits++; perfect ? s.perfect++ : s.good++; s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo); s.errorStreak = 0; this._syncLoss(); s.perHole[m.hole]++;
      const multiplier = Math.min(4, 1 + Math.floor((s.combo - 1) / sc.comboStep) * 0.5), points = Math.round((sc.hit + (perfect ? sc.perfect - sc.hit : 0) + sc.speed * (1 - Math.min(1, reaction / m.upMs))) * multiplier);
      s.score += points; this._reactionSum += reaction; s.avgReactionMs = Math.round(this._reactionSum / s.hits); s.bestReactionMs = s.bestReactionMs ? Math.min(s.bestReactionMs, Math.round(reaction)) : Math.round(reaction);
      s.speed = Math.round(100 * (1 - upMsFor(this.level, s.hits) / this.level.upStart)); this.responseMs = Math.round(reaction); this._precision();
      this._pulse(IO.hit); this._pulse(HITS[m.hole]);
      this._emit('hit', { hole: m.hole, moleId: m.id, grade: perfect ? 'perfect' : 'good', responseMs: Math.round(reaction), points, combo: s.combo, multiplier });
      if (s.combo > 0 && s.combo % sc.comboStep === 0) this._emit('combo', { combo: s.combo });
      this._resolve(m, judged);
      if (this.goalReached() && !this._goalAnnounced) {
        this._goalAnnounced = true; this._emit('goal', { target: this.level.goal, mode: 'hits' });
        if (this.config.goalMode === 'hits') this._finish();
      }
    }
  }

  // ── Signals, symbols and the Arduino map ─────────────────────────────────────────────────────────
  const programmedOutputs = project => new Set((project?.rungs || []).flatMap(r => [...(r.elementos || []), ...(r.ramaParalela || [])]).filter(e => e.tipo?.startsWith('bobina')).map(e => e.direccion));
  const resultSymbols = () => Object.fromEntries(ALL_RESULTS.map((a, i) => [a, { nombre: RESULT_NAMES[i], pin: null, tipo: 'DO', comentario: RESULT_HELP[i] }]));
  const stateSymbols = () => ({
    [STATE.anyMole]: { nombre: 'HAY_TOPO', pin: null, tipo: 'DI', comentario: 'Sensor virtual: 1 mientras hay un topo arriba en cualquier madriguera. Sin GPIO.' },
    [STATE.active]: { nombre: 'PARTIDA_ACTIVA', pin: null, tipo: 'DI', comentario: 'Estado virtual: 1 mientras se juega (no durante la cuenta atrás, la pausa ni el final). Sin GPIO.' },
    [STATE.countdown]: { nombre: 'CUENTA_ATRAS', pin: null, tipo: 'DI', comentario: 'Estado virtual: 1 durante la cuenta atrás 3-2-1. Sin GPIO.' },
  });
  // Default Uno/Nano wiring: eight buttons D2-D9 to GND, eight LEDs D10-D13 and A0-A3, vibrator driver on A4 (D18).
  function hardwareMapping() {
    return Object.fromEntries([
      ...BUTTONS.map((a, i) => [a, { nombre: `PULSADOR_${i + 1}`, tipo: 'DI', pin: i + 2, wiring: 'pullup-low', comentario: `Pulsador de la madriguera ${i + 1}, entre el pin y GND (pull-up interno)` }]),
      ...LEDS.map((a, i) => [a, { nombre: `LED_TOPO_${i + 1}`, tipo: 'DO', pin: i + 10, comentario: `LED de la madriguera ${i + 1}: por defecto se enciende mientras su topo está arriba. Resistencia de 330 Ω en serie` }]),
      [VIBRATOR, { nombre: 'VIBRADOR', tipo: 'DO', pin: 18, comentario: 'Pulso háptico al golpear un topo: driver de motor ERM, alimentación adecuada y GND común; nunca directo al GPIO' }],
    ]);
  }
  const gameSymbols = () => ({
    ...hardwareMapping(),
    ...Object.fromEntries(MOLES.map((a, i) => [a, { nombre: `TOPO_${i + 1}_ARRIBA`, pin: null, tipo: 'DI', comentario: `Sensor virtual: el topo de la madriguera ${i + 1} está arriba. Sin GPIO: léelo como contacto.` }])),
    ...stateSymbols(),
    ...Object.fromEntries(HAMMERS.map((a, i) => [a, { nombre: `MARTILLO_${i + 1}`, pin: null, tipo: 'DO', comentario: `Bobina virtual del alumno: PULSADOR_${i + 1} + TOPO_${i + 1}_ARRIBA → MARTILLO_${i + 1}. No ocupa GPIO.` }])),
    ...resultSymbols(),
  });
  // A proposal only fills unassigned physical signals; existing learner wiring wins. Falls back to any compatible free pin when a board lacks the suggested one.
  function proposeHardwareMapping(project, schema) {
    const table = JSON.parse(JSON.stringify(project.tablaMapeo)), defaults = hardwareMapping();
    for (const [a, s] of Object.entries(defaults)) table[a] = { ...s, ...table[a] };
    for (const [a, s] of Object.entries(defaults)) if (table[a].pin == null && schema.availablePins(table, project.board, a, project.devices, schema.deviceId(table[a]), project.network).includes(s.pin)) table[a].pin = s.pin;
    for (const a of Object.keys(defaults)) if (table[a].pin == null) {
      const preferred = schema.deviceId(table[a]), devices = schema.devicesOf(project).sort((x, y) => (x.id === preferred ? -1 : y.id === preferred ? 1 : 0));
      for (const d of devices) {
        const pin = schema.availablePins(table, project.board, a, project.devices, d.id, project.network).find(p => !schema.BOARDS[d.board].inputOnly?.includes(p));
        if (pin != null) { table[a].pin = pin; if (d.id !== 'main') table[a].device = d.id; else delete table[a].device; break; }
      }
    }
    return { table, unassigned: Object.keys(defaults).filter(a => table[a].pin == null) };
  }
  // Classify by the game contract, not by the I/Q prefix or an absent pin.
  function signalInfo(project, address) {
    const pin = project?.tablaMapeo?.[address]?.pin ?? null;
    const result = (kind, label, description, reserved = false, canMapPin = kind.startsWith('physical')) => ({ kind, label, description, reserved, pin, canMapPin, direction: address?.startsWith('%I') ? 'input' : address?.startsWith('%Q') ? 'output' : 'internal', physical: kind.startsWith('physical'), virtual: kind.startsWith('virtual') });
    if (project?.recreation?.game === 'topo') {
      if (BUTTONS.includes(address)) return result('physical-input', 'Entrada Arduino · pulsador', 'Pulsador real a GND. Con Arduino lee su GPIO; teclado y pantalla lo simulan.');
      if (MOLES.includes(address)) return result('virtual-input', 'Entrada virtual · topo arriba', 'Lo escribe el juego: vale 1 mientras el topo de esa madriguera está arriba. Sin GPIO: léelo como contacto.');
      if (Object.values(STATE).includes(address)) return result('virtual-input', 'Entrada virtual · estado del juego', stateSymbols()[address].comentario, true);
      if (HAMMERS.includes(address)) return result('virtual-output', 'Salida virtual · martillo', 'Bobina del alumno: el juego golpea el topo cuando el martillo de su madriguera está activo. Para un actuador real, crea otra salida %Q con un pin libre.');
      if (ALL_RESULTS.includes(address)) return result('virtual-output', 'Salida virtual · sólo lectura', RESULT_HELP[ALL_RESULTS.indexOf(address)], true);
      if (LEDS.includes(address)) return result('physical-output', 'Salida Arduino · LED', 'Por defecto se enciende mientras su topo está arriba. Si le asignas una bobina, lo controla tu Ladder.');
      if (address === VIBRATOR) return result('physical-output', 'Salida Arduino · vibrador', 'Driver ERM: pulso automático al golpear un topo. Con una bobina propia, lo controla tu Ladder y tus timers. Pausa y paro lo apagan.');
    }
    if (/^%M/.test(address)) return result('memory', 'Memoria interna · %M', 'Bit interno del programa. No es una entrada ni una salida Arduino.');
    if (/^T/.test(address)) return result('timer', 'Temporizador interno', 'Estado y tiempo del programa; sin conexión física.');
    if (/^C/.test(address)) return result('counter', 'Contador interno', 'Cuenta del programa; sin conexión física.');
    if (pin != null && /^%[IQ]/.test(address)) return result(address.startsWith('%I') ? 'physical-input' : 'physical-output', address.startsWith('%I') ? 'Entrada Arduino' : 'Salida Arduino', 'Señal conectada al pin elegido en esta tabla.');
    if (/^%[IQ]/.test(address)) return result(address.startsWith('%I') ? 'virtual-input' : 'virtual-output', address.startsWith('%I') ? 'Entrada %I · sin pin' : 'Salida %Q · sin pin', address.startsWith('%I') ? 'Entrada del alumno: asigna un pin libre para leer un pulsador o sensor real, o déjala sin pin para simularla en planta.' : 'Salida del alumno: asigna un pin libre para un LED, vibrador o actuador. Puedes activarla con contactos del juego y tus temporizadores.', false, true);
    return result('virtual-reference', 'Referencia virtual · sin pin', 'Señal del simulador, sin pin físico asignado. Una memoria se identifica con %M.');
  }

  // ── Plant: the visible counterparts of the contract (no change to the learner's circuits or GPIO) ──
  function ensurePlant(project, create) {
    if (project?.recreation?.game !== 'topo') return false;
    const colors = project.recreation.topo?.holeColors || HOLE_COLORS; let changed = false;
    const add = (type, address, label, x, y, width, height, tint) => {
      if (project.plant.some(o => o.address === address)) return;
      project.plant.push(create(type, { address, label: project.tablaMapeo[address]?.nombre || label, x, y, width, height, color: tint, detectColor: tint })); changed = true;
    };
    range(HOLES, i => {
      const x = 60 + (i % 4) * 290, base = 40 + Math.floor(i / 4) * 470, c = colors[i];
      add('button_no', BUTTONS[i], `PULSADOR_${i + 1}`, x, base, 230, 90, c);
      add('cylinder', HAMMERS[i], `MARTILLO_${i + 1}`, x, base + 130, 230, 90, c);
      add('color_sensor', MOLES[i], `TOPO_${i + 1}_ARRIBA`, x, base + 270, 110, 90, c);
      add('lamp', LEDS[i], `LED_TOPO_${i + 1}`, x + 150, base + 280, 80, 65, c);
    });
    add('vibration_motor', VIBRATOR, 'VIBRADOR', 60, 990, 130, 95, '#9bd4f5');
    RESULTS.forEach((a, i) => add('lamp', a, RESULT_NAMES[i], 300 + i * 220, 1010, 160, 90, ['#49dda5', '#ff586c', '#72e7f4', '#ffb95c'][i]));
    if (changed) { project.workspace ||= {}; project.workspace.plantWidth = Math.max(project.workspace.plantWidth || 0, 1300); project.workspace.plantHeight = Math.max(project.workspace.plantHeight || 0, 1160); }
    return changed;
  }

  // ── Program check: the real engine against every button combination and every state of the eight detectors ──
  // MARTILLO_i must equal PULSADOR_i AND TOPO_i_ARRIBA with singles and groups.
  function evaluateProgram(project, Engine) {
    if (typeof Engine !== 'function') throw new TypeError('Se necesita el LadderEngine real.');
    const mappedVirtual = Object.keys(project?.tablaMapeo || {}).filter(a => project.tablaMapeo[a].pin != null && signalInfo(project, a).virtual);
    if (mappedVirtual.length) return [{ name: 'Referencias virtuales sin GPIO', passed: false, detail: 'Retira el pin físico de ' + mappedVirtual.join(', ') + '. Los sensores de topo, los martillos y los resultados pertenecen al juego.' }];
    if (ALL_RESULTS.some(a => programmedOutputs(project).has(a))) return [{ name: 'Resultados virtuales de sólo lectura', passed: false, detail: 'GANAR, PERDER, ACIERTO, ERROR, GOLPE_n y FALLO_n son salidas del juego. Úsalas como contactos; escribe en tus LED, vibrador o memorias.' }];
    const engine = new Engine(); engine.detener(); engine.rungs = JSON.parse(JSON.stringify(project?.rungs || [])); engine.tablaMapeo = JSON.parse(JSON.stringify(project?.tablaMapeo || {}));
    const failures = Array(HOLES).fill(0); let scans = 0;
    const reset = () => { for (const a of [...BUTTONS, ...MOLES, ...Object.values(STATE)]) engine.forzarEntrada(a, false); engine.forzarEntrada(STATE.active, true); engine.ejecutarCiclo(scans++ * 20); };
    const all = (1 << HOLES) - 1, individual = range(HOLES, i => 1 << i);
    const check = (up, buttons) => {
      reset();
      BUTTONS.forEach((a, i) => engine.forzarEntrada(a, !!(buttons & (1 << i))));
      MOLES.forEach((a, i) => engine.forzarEntrada(a, !!(up & (1 << i))));
      engine.forzarEntrada(STATE.anyMole, up !== 0);
      engine.ejecutarCiclo(scans++ * 20);
      HAMMERS.forEach((a, i) => { if (Boolean(engine.leerValor(a)) !== !!(up & buttons & (1 << i))) failures[i]++; });
    };
    try {
      for (const up of [0, ...individual]) for (let buttons = 0; buttons <= all; buttons++) check(up, buttons);
      for (let up = 1; up <= all; up++) {
        const lit = individual.filter(bit => bit & up);
        if (lit.length < 2 || lit.length > 3) continue;
        // Press subsets of the visible targets, plus inactive buttons alone and with all targets.
        const combinations = new Set([0, all, all ^ up, ...individual, ...individual.map(bit => up | bit)]);
        for (let subset = up; subset; subset = (subset - 1) & up) combinations.add(subset);
        for (const buttons of combinations) check(up, buttons);
      }
      return failures.map((n, i) => ({ name: `Martillo ${i + 1}`, passed: !n, detail: n ? `${n} casos por revisar: debe activarse sólo con PULSADOR_${i + 1} y TOPO_${i + 1}_ARRIBA.` : `PULSADOR_${i + 1} + TOPO_${i + 1}_ARRIBA correctos, sin activación cuando no hay topo.` }));
    } catch (error) { return [{ name: 'Ejecución del programa', passed: false, detail: String(error.message || error) }]; }
  }

  const keyLabel = key => String(key || '').toUpperCase();
  const api = { VERSION, HOLES, COUNTDOWN_MS, FIRST_DELAY_MS, MOLE_RISE_MS, MOLE_FALL_MS, PERFECT_FRACTION, IO, BUTTONS, MOLES, HAMMERS, LEDS, VIBRATOR, STATE, RESULTS, HITS, FAULTS, ALL_RESULTS, RESULT_NAMES, RESULT_HELP, groupChances,
    HOLE_COLORS, COLOR_NAMES, HOLE_SEMITONES, KEY_PRESETS, KEY_PRESET_NAMES, DEFAULT_LEVELS, DEFAULTS: normalizeSettings(), normalizeSettings, normalizeLevel, upMsFor, Game, randomFor,
    programmedOutputs, resultSymbols, stateSymbols, gameSymbols, hardwareMapping, proposeHardwareMapping, signalInfo, ensurePlant, evaluateProgram, keyLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TopoGame = api;
})(typeof window === 'undefined' ? globalThis : window);
