/* TOPO LOCO audio (7.18.0): a fairground polka that follows the match, and the sound of every action.
   `Music` is pure and deterministic (testable in Node): bar by bar it returns the notes of an «oom-pah» polka in G major whose
   arrangement builds with the player's combo and whose key lifts a whole tone every sixteen bars. `TopoAudio` plays it with
   Palm Beat's real mixer (PalmBeatMedia.Audio: limiter, reverb, buses), its `fair` drum kit and its `fair` voice bank.
   Whacking the mole of a hole plays that hole's note of the same scale (G A B D E over two octaves), so the player's actions
   are part of the tune. No samples, no network, nothing to download. */
(function (root) {
  'use strict';
  const Model = typeof module !== 'undefined' && module.exports ? require('./topo-model') : root.TopoGame;
  const BANK = 'fair', PENT = [0, 2, 4, 7, 9]; // major pentatonic: with G as the tonic G A B D E
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const degreeSemis = d => PENT[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
  const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
  const G4 = 67, G2 = 43, G3 = 55;
  // Chord of each bar in an eight-bar cycle (I I IV I V V I V): semitones above G.
  const PROGRESSION = [0, 0, 5, 0, 7, 7, 0, 7];
  const TRANSPOSE = [0, 2, 4]; // G, A, B major: a whole tone higher every sixteen bars
  const RHYTHMS = [
    [[0, 2], [2, 1], [3, 1], [4, 2], [6, 2], [8, 2], [10, 1], [11, 1], [12, 4]],
    [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 1], [9, 1], [10, 2], [12, 2], [14, 2]],
    [[0, 3], [3, 1], [4, 3], [7, 1], [8, 3], [11, 1], [12, 2], [14, 2]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 2], [8, 1], [9, 1], [10, 1], [11, 1], [12, 4]],
  ];
  const mixSeed = (seed, n) => { let h = (seed ^ Math.imul(n + 1, 0x9E3779B1)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85EBCA6B) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
  const rngOf = seed => Model.randomFor(seed);
  const bpmFor = speed => Math.round(112 + 0.4 * clamp(Number(speed) || 0, 0, 100));
  // 0 intro, 1 oom-pah, 2 + melody, 3 + echo and snare run: it climbs with the combo and never drops below 1 after the intro.
  const energyFor = (bar, combo) => bar < 2 ? 0 : clamp(1 + Math.floor((Number(combo) || 0) / 5), 1, 3);
  const liftFor = bar => TRANSPOSE[Math.floor(bar / 16) % TRANSPOSE.length];

  // The two-bar melodic phrase of a four-bar group: «question» hangs on the dominant side, «answer» lands on the tonic.
  function phrase(seed, group, answer) {
    const rng = rngOf(mixSeed(seed, group)), rhythm = RHYTHMS[Math.floor(rng() * RHYTHMS.length)];
    let degree = [0, 2, 4, 5][Math.floor(rng() * 4)]; const notes = [];
    rhythm.forEach(([slot, dur], i) => { if (i) degree = clamp(degree + [-2, -1, -1, 0, 1, 1, 2][Math.floor(rng() * 7)], 0, 7); notes.push({ slot, dur, degree }); });
    const last = notes[notes.length - 1], before = notes[notes.length - 2];
    if (answer) { last.degree = last.degree >= 3 ? 5 : 0; if (before) before.degree = last.degree === 5 ? 4 : 1; }
    else { last.degree = last.degree <= 2 ? 3 : 2; if (before) before.degree = last.degree === 3 ? 4 : 1; }
    return notes;
  }

  // Everything that plays in one bar of 4/4 (eight eighth-note slots), as plain events:
  // { slot, drum|voice, midi?, dur (eighths), vel, role }. `lift` is already applied to every pitch.
  function bar(index, energy = 1, seed = 1) {
    const n = Math.max(0, Math.floor(index)), lift = liftFor(n), chord = PROGRESSION[n % PROGRESSION.length], e = clamp(Math.floor(energy), 0, 3), events = [];
    const root = G2 + chord + lift, tones = [G3 + chord + lift + 4, G3 + chord + lift + 7, G3 + chord + lift + 12];
    // «Oom»: the tuba on beats 1 and 3 (root, fifth); kick with it; hi-hat on every off-beat eighth.
    events.push({ slot: 0, voice: 'tuba', midi: root, dur: 1.6, vel: 0.072, role: 'bass' }, { slot: 4, voice: 'tuba', midi: root + 7, dur: 1.6, vel: 0.064, role: 'bass' });
    events.push({ slot: 0, drum: 'kick', vel: 0.5, role: 'drum' }, { slot: 4, drum: 'kick', vel: 0.44, role: 'drum' });
    for (const slot of [1, 3, 5, 7]) events.push({ slot, drum: 'hihat', vel: 0.16, role: 'drum' });
    // «Pah»: chord stabs on beats 2 and 4 (calliope) with a woodblock-like snare.
    if (e >= 1) for (const slot of [2, 6]) { events.push({ slot, drum: 'snare', vel: 0.2, role: 'drum' }); tones.forEach((m, i) => events.push({ slot, voice: 'calliope', midi: m, dur: 1.4, vel: 0.032, role: 'comp', strum: i * 0.012 })); }
    if (n % 8 === 0 && e >= 1) events.push({ slot: 0, drum: 'crash', vel: 0.3, role: 'drum' });
    if (n % 4 === 3 && e >= 2) events.push({ slot: 6, drum: 'tom-high', vel: 0.36, role: 'drum' }, { slot: 7, drum: 'tom-low', vel: 0.4, role: 'drum' });
    if (e >= 2) {
      const group = Math.floor(n / 4), answer = (n % 4) >= 2, half = n % 2, notes = phrase(seed, group, answer);
      for (const note of notes) if (note.slot >= half * 8 && note.slot < half * 8 + 8) {
        const midi = G4 + lift + degreeSemis(note.degree);
        events.push({ slot: note.slot - half * 8, voice: 'xylo', midi, dur: note.dur * 0.9, vel: note.slot % 4 === 0 ? 0.075 : 0.06, role: 'melody' });
        if (e >= 3 && note.slot - half * 8 + 1 < 8) events.push({ slot: note.slot - half * 8 + 1, voice: 'glock', midi: midi + 12, dur: 0.8, vel: 0.028, role: 'echo' });
      }
    }
    if (e >= 3) for (const slot of [5, 7]) events.push({ slot, drum: 'snare', vel: 0.14, role: 'drum' });
    return { index: n, lift, chord, events };
  }

  // The note a hole plays when its mole is whacked: G A B D E G A B in the key of the moment.
  const holeMidi = (hole, bar = 0) => G4 + liftFor(Math.max(0, Math.floor(bar))) + degreeSemis(clamp(Math.floor(hole), 0, 7));
  const holeHz = (hole, bar) => midiHz(holeMidi(hole, bar));
  const musicApi = { bar, phrase, holeMidi, holeHz, midiHz, bpmFor, energyFor, liftFor, degreeSemis, PROGRESSION, TRANSPOSE, PENT, BANK, G4, G2, G3 };

  // ── Playback with Palm Beat's mixer ──────────────────────────────────────────────────────────────
  class TopoAudio {
    constructor(M = root.PalmBeatMedia, Identity = root.PalmBeatIdentity) { this.M = M; this.Identity = Identity; this.audio = null; this.playing = false; this.bars = []; this.bar = 0; this.nextTime = 0; this.seed = 1; this.mix = { music: 40, sfx: 70 }; }
    get context() { return this.audio?.context || null; }
    async unlock() {
      if (!this.audio) this.audio = new this.M.Audio();
      await this.audio.unlock(); this.audio.setIdentity(this.Identity?.get?.('mole') || null); this.volumes(); return this.audio;
    }
    clock() { return this.audio ? this.audio.clock() : performance.now(); }
    volumes(values) { if (values) { for (const k of ['music', 'sfx']) if (Number.isFinite(values[k])) this.mix[k] = clamp(values[k], 0, 100); } this.audio?.volumes({ music: this.mix.music, sfx: this.mix.sfx, voice: this.mix.sfx }); }
    ready() { return !!this.context && this.context.state === 'running'; }
    pan(hole) { const col = hole % 4; return [-0.55, -0.2, 0.2, 0.55][col]; }
    // ── the tune ──
    start(seed = 1) { this.seed = seed >>> 0 || 1; this.bar = 0; this.bars = []; this.playing = true; this.nextTime = (this.context?.currentTime || 0) + 0.12; }
    stopMusic() { this.playing = false; this.audio?.pause(); this.bars = []; }
    pauseMusic() { this.playing = false; this.audio?.pause(); }
    resumeMusic() { if (!this.context) return; this.bars = []; this.playing = true; this.nextTime = this.context.currentTime + 0.12; }
    // Called every scan: keeps 1.2 s of the tune scheduled on the audio clock, whatever the frame rate.
    pump(stats) {
      if (!this.playing || !this.ready()) return;
      const ctx = this.context, horizon = ctx.currentTime + 1.2;
      if (this.nextTime < ctx.currentTime - 0.05) this.nextTime = ctx.currentTime + 0.05;
      while (this.nextTime < horizon) {
        const bpm = bpmFor(stats?.speed), spb = 60 / bpm, eighth = spb / 2, plan = bar(this.bar, energyFor(this.bar, stats?.combo), this.seed);
        for (const e of plan.events) this._play(e, this.nextTime + e.slot * eighth + (e.strum || 0), eighth);
        this.bars.push({ index: this.bar, t0: this.nextTime, spb }); if (this.bars.length > 6) this.bars.shift();
        this.nextTime += 4 * spb; this.bar++;
      }
    }
    _play(e, at, eighth) {
      const a = this.audio; if (e.drum) { a.drum(e.drum, at, e.vel, 'music'); return; }
      a.musicalVoice({ voice: e.voice, bank: BANK, frequency: midiHz(e.midi), duration: Math.max(0.06, e.dur * eighth), velocity: e.vel }, at, 'music');
    }
    // The next sixteenth of the tune when it is close (the note lands on the beat), otherwise now.
    snap(maxDelay = 0.08) {
      const ctx = this.context, now = ctx.currentTime, b = this.bars.findLast?.(x => x.t0 <= now) || [...this.bars].reverse().find(x => x.t0 <= now);
      if (!b) return now; const step = b.spb / 4, next = b.t0 + Math.ceil((now - b.t0) / step - 1e-9) * step; return next - now <= maxDelay ? Math.max(now, next) : now;
    }
    // ── actions ──
    fx(name, velocity = 0.7, pan = 0, rate = 1, delay = 0) { if (this.ready()) this.audio.fx(name, this.context.currentTime + delay, velocity, 'sfx', pan, rate); }
    press(hole) { this.fx('mallet-swing', 0.38, this.pan(hole), 1 + ((hole * 7) % 5 - 2) * 0.014); }
    pop(hole) { this.fx('slide-up', 0.18, this.pan(hole), 1.15 + (hole % 4) * 0.04); }
    hit(hole, { grade = 'good', combo = 1 } = {}) {
      if (!this.ready()) return;
      const ctx = this.context, pan = this.pan(hole), barNow = this.bars.length ? this.bars[this.bars.length - 1].index : 0;
      this.audio.fx(grade === 'perfect' ? 'bonk-star' : 'bonk', ctx.currentTime, grade === 'perfect' ? 0.75 : 0.62, 'sfx', pan, 1 + (hole - 3.5) * 0.012);
      const at = this.snap(), hz = holeHz(hole, barNow);
      this.audio.musicalVoice({ voice: 'marimba', bank: BANK, frequency: hz, duration: 0.42, velocity: grade === 'perfect' ? 0.13 : 0.1, pan }, at, 'music');
      if (grade === 'perfect') this.audio.musicalVoice({ voice: 'glock', bank: BANK, frequency: hz * 2, duration: 0.3, velocity: 0.035, pan }, at + 0.03, 'music');
      if (combo > 0 && combo % 10 === 0) this.fx('carnival-bell', 0.5, 0, 1, 0.04);
      else if (combo > 0 && combo % 5 === 0) this.fx('slide-up', 0.34, 0, 1, 0.05);
    }
    escape(hole) { this.fx('slide-down', 0.52, this.pan(hole)); this._dip(); }
    wrong(hole) {
      if (!this.ready()) return; const t = this.context.currentTime;
      this.audio.drum('tom-low', t, 0.5, 'sfx'); this.audio.tone(118, t, 0.16, 'sawtooth', 0.09, 'sfx'); this.audio.tone(92, t + 0.07, 0.2, 'triangle', 0.1, 'sfx'); this._dip();
    }
    // The band stumbles: the tune's tone closes at once and reopens, like the other versions.
    _dip() {
      const a = this.audio, tone = a?.musicTone; if (!tone || !this.context) return; const t = this.context.currentTime, f = tone.frequency;
      try { f.cancelScheduledValues(t); f.setValueAtTime(Math.max(200, f.value || a.openTone), t); f.exponentialRampToValueAtTime(700, t + 0.04); f.exponentialRampToValueAtTime(a.openTone, t + 0.9); } catch { /* old engines */ }
    }
    countdown(n) { if (!this.ready()) return; const t = this.context.currentTime; this.audio.tone(n === 1 ? 659.25 : 523.25, t, 0.16, 'triangle', 0.16, 'voice'); this.audio.drum('hihat', t, 0.4, 'voice'); }
    go() { if (!this.ready()) return; if (!this.audio.jingle?.('start')) this.fx('carnival-bell', 0.6); }
    goal() { this.fx('riser-fair', 0.45); }
    win() { this.audio?.jingle?.('win') || this.audio?.effect('complete'); }
    lose() { this.audio?.jingle?.('gameover') || this.audio?.effect('gameover'); }
    record() { this.audio?.effect('record'); }
    select() { this.audio?.effect('select'); }
    menu() { this.audio?.effect('menu'); }
    levels() { return this.audio?.levels?.() || null; }
    async destroy() { this.playing = false; const a = this.audio; this.audio = null; try { await a?.destroy(); } catch { /* closed already */ } }
  }

  const api = { Music: musicApi, TopoAudio, bar, holeMidi, holeHz, bpmFor, energyFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TopoSound = api;
})(typeof window === 'undefined' ? globalThis : window);
