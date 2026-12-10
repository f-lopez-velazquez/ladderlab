'use strict';
// Palm Beat 7.16.0: composed songs, the chart performed from the riff, the band that plays what the player does not,
// and the instruments that voice it. Pure Node (no browser); the audio graph is checked against a recording Web Audio double.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Ident = require('../public/palm-beat-identity.js');
const Songs = require('../public/palm-beat-songs.js');
const Voices = require('../public/palm-beat-voices.js');
const Sound = require('../public/palm-beat-sound.js');
const Media = require('../public/palm-beat-media.js');
const Palm = require('../public/palm-beat-model.js');

const EDITIONS = ['spiderman', 'mario', 'pinata', 'santa', 'martial', 'plush', 'mole']; // pitched songs for one or two players (Drum Session is a groove song: tests/palm-beat-drums7170.test.cjs)
const CLASSICS = ['classic1', 'classic2'];                                       // Classic (7.17.0): one song per player count
const SONG_IDS = [...CLASSICS, ...EDITIONS];
const cfgOf = (id, players) => (id === 'classic' ? { edition: 'classic', players } : id.startsWith('classic') ? { edition: 'classic', players: Number(id.slice(-1)) } : { edition: id, players });
const playersOf = id => (id.startsWith('classic') ? [Number(id.slice(-1))] : [1, 2]);
const mod12 = n => ((Math.round(n) % 12) + 12) % 12;
const inChord = (semi, chord) => chord.some(t => mod12(t) === mod12(semi));
// Charts are generated progressively because the endless generator forgets stages it has passed.
function play(edition, players, level = 0, seconds = 260, extra = {}) {
  const cfg = Palm.normalizeSettings({ ...cfgOf(edition, players), goalMode: 'infinite', endless: true, ...extra }), game = new Palm.Game({ ...cfg, runSeed: 7 }, level); game.start(0);
  const notes = new Map(), phases = new Map();
  for (let t = 0; t <= seconds * 1000; t += 1500) { game._ensureEndless(t); for (const n of game.notes) if (!notes.has(n.id)) notes.set(n.id, { ...n }); for (const p of game._phases) if (!phases.has(p.stage)) phases.set(p.stage, { ...p }); }
  return { game, notes: [...notes.values()].sort((a, b) => a.at - b.at), phases: [...phases.values()].sort((a, b) => a.stage - b.stage) };
}

test('Every edition has a song whose riffs sit on their chords, with four distinct pillars to teach four lanes', () => {
  assert.deepEqual(Object.keys(Songs.SONGS).sort(), [...SONG_IDS, 'drums'].sort());
  for (const id of SONG_IDS) {
    const identity = Ident.get(id), song = Songs.SONGS[id];
    assert.ok(Songs.TEMPLATES[song.tpl], `${id} template`); assert.ok(song.lifts.length >= 2 && song.loopFrom >= 1 && song.loopFrom < song.cells.length, `${id} loop`);
    assert.ok(song.cells.length >= 8, `${id} has a full form (intro, verse, pre-chorus, chorus, bridge)`);
    assert.deepEqual([...new Set(song.cells.map(c => c.m))].sort(), ['bridge', 'chorus', 'intro', 'pre', 'verse'], `${id} sections`);
    for (const [name, pillars] of Object.entries(song.riffs)) { assert.equal(pillars.length, 4, `${id}.${name}`); assert.equal(new Set(pillars).size, 4, `${id}.${name} pillars are distinct`); assert.ok(pillars.every(p => p >= 5 && p <= 36), `${id}.${name} range`); }
    for (const [i, c] of song.cells.entries()) {
      assert.equal(c.chords.length, 4, `${id} cell ${i}`); assert.ok(Songs.MOODS[c.m], `${id} mood`);
      for (let rep = 0; rep < 2; rep++) {
        const chords = c.chords.slice(rep * 2, rep * 2 + 2), { events, pillars } = Songs.expandRep(song, c, rep, chords);
        pillars.forEach((p, k) => assert.ok(inChord(p, chords[k >= 2 ? 1 : 0]), `${id} cell ${i} rep ${rep}: pillar ${k} (${p}) belongs to its chord`));
        const tier0 = events.filter(e => e.tier === 0 && e.kind === 'P'); assert.deepEqual(tier0.map(e => e.beat), [0, 2, 4, 6], `${id} the first stage plays on the pillars`);
        for (const e of events) if (e.kind !== 'C') assert.ok(Number.isFinite(e.semi) && e.semi >= -2 && e.semi <= 48, `${id} pitch ${e.semi}`);
        // Melodic sanity: pickups step from a pillar, harmony sits a third or more below it and belongs to the chord.
        for (const e of events.filter(x => x.kind === 'S' || x.kind === 'N')) assert.ok(Math.min(...pillars.map(p => Math.abs(p - e.semi))) <= 12, `${id} ${e.kind} stays near the riff`);
        for (const e of events.filter(x => x.kind === 'H')) { const pillar = pillars[e.i], below = pillar - e.semi; assert.ok(below >= 2 && below <= 24, `${id} harmony ${below} below`); }
      }
      for (const lane of song.voices[1].concat(song.voices[2])) assert.ok(Voices.patch(identity.sound.voices, lane), `${id} lane voice ${lane} exists in bank ${identity.sound.voices}`);
    }
    assert.equal(song.voices[1].length, 2); assert.equal(song.voices[2].length, 4);
  }
});

test('Charts are performed from the riff: playable spacing, all lanes taught from stage one, tiers add gestures, deterministic', () => {
  for (const edition of SONG_IDS) for (const players of playersOf(edition)) for (const level of [0, 1, 2]) {
    const a = play(edition, players, level), b = play(edition, players, level), count = players * 2, label = `${edition} ${players}P L${level}`;
    assert.deepEqual(a.notes.map(n => [n.at, n.lanes, n.gesture, n.p]), b.notes.map(n => [n.at, n.lanes, n.gesture, n.p]), `${label} deterministic`);
    assert.ok(a.phases.length >= 9, `${label} reaches late stages`);
    const lanes = new Set(), perStage = {};
    a.notes.forEach((n, i) => {
      if (i) assert.ok(n.at - a.notes[i - 1].at >= 340 - 1e-6, `${label} ${n.id} keeps the 340 ms floor`);
      assert.ok(n.lanes.length && n.lanes.every(l => l >= 0 && l < count), `${label} lanes`); assert.ok(n.windowMs >= 60, `${label} window`);
      if (n.gesture === 'pair') assert.ok(n.stage >= (edition === 'pinata' && players === 1 ? 2 : 3) || level > 0, `${label} combined notes follow the opening lesson`); else assert.ok(Array.isArray(n.p) && n.p.length >= 1 && n.p.every(x => x.length === 3 && Number.isFinite(x[0]) && x[1] >= 0 && x[1] < count), `${label} ${n.id} carries its pitches`);
      n.lanes.forEach(l => lanes.add(l)); (perStage[n.stage] ||= new Set()); n.lanes.forEach(l => perStage[n.stage].add(l));
    });
    assert.equal(lanes.size, count, `${label} uses every lane`);
    if (level === 0) assert.equal(perStage[1].size, count, `${label} stage one teaches every lane`);
    // The chart is a subset of the song: every pitch it asks for exists in the riff of that repetition.
    const song = Songs.SONGS[edition];
    for (const phase of a.phases.slice(0, 8)) {
      const reps = Math.round(phase.totalBeats / 8), pitches = new Set();
      for (let r = 0; r < reps; r++) { const { cell: c } = Songs.cellAt(song, phase.cell0 + Math.floor(r / 2)), { events } = Songs.expandRep(song, c, r % 2, c.chords.slice((r % 2) * 2, (r % 2) * 2 + 2)); events.forEach(e => e.semi != null && pitches.add(Math.round(e.semi))); }
      for (const n of a.notes.filter(x => x.stage === phase.stage && x.gesture !== 'pair')) for (const [semi] of n.p) assert.ok(pitches.has(semi), `${label} stage ${phase.stage}: pitch ${semi} belongs to the song`);
    }
  }
});

test('Songs are sectioned and loop with a key lift; stages consume four-bar cells and every edition keeps its own rhythm signature', () => {
  const counts = {};
  for (const edition of SONG_IDS) {
    const g = play(edition, playersOf(edition).at(-1), 0), perStage = g.notes.reduce((m, n) => ((m[n.stage] = (m[n.stage] || 0) + 1), m), {});
    const sections = g.phases.map(p => p.section); assert.ok(['intro', 'verse', 'pre', 'chorus'].every(s => sections.includes(s)), `${edition} ${sections}`);
    let expected = 0; for (const p of g.phases) { assert.equal(p.cell0, expected, `${edition} stage ${p.stage} follows the previous cell`); expected += Songs.cellsPerStage(p.totalBeats, p.beatsPerBar); }
    counts[edition] = perStage[4];
    const frame = Songs.frameAt(Ident.get(edition), g.phases.at(-1).stageStartMs + 10, g.phases.at(-1)); assert.ok(frame.loop >= 1 && frame.lift >= 0, `${edition} loops with a lift`);
  }
  assert.ok(new Set(Object.values(counts)).size >= 3, `editions differ in density: ${JSON.stringify(counts)}`);
  for (const [tpl, spec] of Object.entries(Songs.RHYTHM)) if (spec) assert.ok(Songs.TEMPLATES[tpl], tpl);
});

test('The band plays every riff note the chart does not hold, never doubles the player and leaves the lane instrument open', () => {
  for (const edition of SONG_IDS) for (const players of playersOf(edition)) {
    const identity = Ident.get(edition), { notes, phases } = play(edition, players, 0, 120), to = phases.at(-2).nextStageAt;
    const all = Sound.identityEvents({ identity, from: 0, to, seed: 5, phases, notes, heat: 0 }), ghosts = all.filter(e => e.layer === 'ghost');
    assert.ok(ghosts.length > 40, `${edition} ${players}P ghosts ${ghosts.length}`);
    assert.equal(new Set(all.map(e => e.id)).size, all.length, `${edition} unique ids`);
    for (const e of ghosts) assert.ok(e.frequency > 40 && e.frequency < 4200 && e.duration > 0 && e.velocity > 0 && Voices.patch(e.bank, e.voice), `${edition} ghost ${e.id}`);
    // A ghost never sounds on top of a chart note carrying the same pitch (the player completes that note).
    for (const n of notes.filter(x => x.p?.length)) {
      const phase = phases.find(p => n.at >= p.stageStartMs && n.at < p.nextStageAt); if (!phase || n.at > to) continue;
      const frame = Songs.frameAt(identity, n.at, phase), near = ghosts.filter(e => Math.abs(e.at - n.at) < phase.beatMs / 8);
      for (const [semi, , kind] of n.p) { const hz = frame.hz(kind ? Songs.snapToChord(semi, frame.chord) : semi); assert.ok(!near.some(e => Math.abs(e.frequency / hz - 1) < 0.002), `${edition} ${n.id} ${semi} not doubled`); }
    }
    const split = [...Sound.identityEvents({ identity, from: 0, to: 9001, seed: 5, phases, notes }), ...Sound.identityEvents({ identity, from: 9001, to, seed: 5, phases, notes })];
    assert.deepEqual(split.map(e => e.id).sort(), all.map(e => e.id).sort(), `${edition} window boundaries lose and repeat nothing`);
  }
});

test('Accepted notes sound the riff pitch on the instrument of their lane, in the chord, with a stab for claps', () => {
  for (const edition of SONG_IDS) {
    const identity = Ident.get(edition), { notes, phases } = play(edition, playersOf(edition).at(-1), 0, 150);
    for (const n of notes.slice(0, 120)) {
      const phase = phases.find(p => n.at >= p.stageStartMs && n.at < p.nextStageAt); if (!phase) continue;
      const r = Songs.hitEvents({ identity, note: n, phase, grade: 'perfect', combo: 9 });
      assert.ok(r.notes.length >= 1, `${edition} ${n.id}`);
      for (const ev of r.notes) {
        assert.ok(Voices.patch(ev.bank, ev.voice) && ev.frequency > 60 && ev.frequency < 3200 && ev.velocity > 0 && ev.duration > 0.1, `${edition} ${n.id}`);
        if (ev.kind === 1) assert.ok(inChord(12 * Math.log2(ev.frequency / r.frame.root), r.frame.chord), `${edition} strong note sits in the chord`);
      }
      if (n.gesture === 'pair') assert.equal(r.notes.length, n.lanes.length, 'a clap is a stab on both gloves');
    }
  }
});

test('Classic with songs off is untouched: no song, no chart payload, its own overlay, byte-identical generators (see the 7.15 snapshot test)', () => {
  for (const players of [1, 2]) {
    const g = play('classic', players, 0, 120, { songs: false });
    assert.ok(g.phases.every(p => p.cell0 === undefined && p.song === undefined && p.tier === undefined), 'classic phases carry no song fields');
    assert.ok(g.notes.every(n => n.p === undefined), 'classic notes carry no pitches');
    const identity = Ident.resolve({ edition: 'classic', players, songs: false });
    assert.equal(identity.legacy, true); assert.equal(identity.score.mode, 'overlay'); assert.equal(Songs.songOf(identity), null);
    const song = play('classic', players, 0, 120); // the default: the version's own song
    assert.ok(song.phases.every(p => p.song === `classic${players}`) && song.notes.every(n => n.gesture === 'pair' || n.p?.length), 'default Classic plays its song');
    assert.equal(Ident.resolve({ edition: 'classic', players }).id, `classic${players}`); assert.notEqual(Ident.resolve({ edition: 'classic', players }), identity);
  }
  assert.equal(Songs.songOf(Ident.get('classic1')) !== null, true); assert.equal(Songs.songOf(Ident.getLegacy('classic1')), null); assert.equal(Songs.songOf(Ident.getLegacy('classic2')), null);
});

test('Karplus-Strong strings are in tune, bounded, decay and differ per pitch; every patch is well formed and has a loudness trim', () => {
  for (const f of [55, 110, 196, 261.63, 440, 880, 1318.5]) {
    const { pcm, hz } = Voices.ksPCM(f, { decay: 0.995, damp: 0.5, bright: 0.8, pick: 0.2, dur: 0.8 }, 44100);
    assert.ok(Math.abs(hz / f - 1) < 0.012, `${f} Hz tuned to ${hz}`); let peak = 0, head = 0, tail = 0;
    pcm.forEach((v, i) => { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); if (i < 4410) head += v * v; else if (i > pcm.length - 4410 - 1500 && i < pcm.length - 1500) tail += v * v; });
    assert.ok(peak > 0.8 && peak <= 0.91, `${f} peak ${peak}`); assert.ok(tail < head, `${f} decays`);
  }
  for (const [bank, patches] of Object.entries(Voices.PATCHES)) for (const [name, spec] of Object.entries(patches)) {
    assert.ok(['sub', 'fm', 'ks'].includes(spec.k) && spec.g > 0 && Array.isArray(spec.amp), `${bank}.${name}`);
    if (spec.k === 'sub') assert.ok(spec.osc.length >= 1 && spec.osc.every(o => o.length === 4 && o[3] > 0), `${bank}.${name} oscillators`);
    assert.ok(Number.isFinite(Voices.TRIM[`${bank}.${name}`]), `${bank}.${name} has a measured loudness trim`);
  }
});

// ── A recording Web Audio double ─────────────────────────────────────────────────────────────────────
class RecordingContext {
  constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 44100; this.destination = { kind: 'destination' }; this.nodes = []; this.sources = []; }
  param(v = 0) { const p = { value: v, calls: [], setValueAtTime(x, t) { this.calls.push(['set', x, t]); }, linearRampToValueAtTime(x, t) { this.calls.push(['lin', x, t]); }, exponentialRampToValueAtTime(x, t) { this.calls.push(['exp', x, t]); }, setTargetAtTime(x, t) { this.calls.push(['target', x, t]); }, cancelScheduledValues(t) { this.calls.push(['cancel', t]); }, setValueCurveAtTime() {} }; return p; }
  node(kind, extra = {}) { const n = { kind, connect(t) { (this.out ||= []).push(t); return t; }, disconnect() {}, ...extra }; this.nodes.push(n); return n; }
  createGain() { return this.node('gain', { gain: this.param(1) }); }
  createOscillator() { const o = this.node('osc', { type: 'sine', frequency: this.param(440), detune: this.param(0), start(t) { this.at = t; }, stop(t) { this.until = t; }, setPeriodicWave() { this.wave = true; } }); this.sources.push(o); return o; }
  createBufferSource() { const s = this.node('source', { playbackRate: this.param(1), detune: this.param(0), loop: false, start(t) { this.at = t; }, stop(t) { this.until = t; } }); this.sources.push(s); return s; }
  createBuffer(ch, n, rate) { return { length: n, duration: n / rate, copyToChannel() {} }; }
  createPeriodicWave() { return { wave: true }; }
  createBiquadFilter() { return this.node('filter', { type: '', Q: { value: 1 }, frequency: this.param(1000), gain: this.param(0) }); }
  createStereoPanner() { return this.node('pan', { pan: { value: 0 } }); }
  createWaveShaper() { return this.node('shaper', { curve: null }); }
  createConvolver() { return this.node('convolver', { buffer: null }); }
  createDelay() { return this.node('delay', { delayTime: { value: 0 } }); }
  createAnalyser() { return this.node('analyser', { fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 512, getByteFrequencyData(a) { a.fill(90); } }); }
  createDynamicsCompressor() { return this.node('comp', { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } }); }
  async close() { this.state = 'closed'; }
}
function audioFor(id, players = 2) {
  const a = new Media.Audio(); a.context = new RecordingContext(); a.createMixer(); a.volumes({ music: 45, sfx: 65, voice: 60 }); a.players = players; a.setIdentity(Ident.get(id)); return a;
}

test('Patch voices build a bounded graph on the audio clock, release cleanly and fall back on minimal Web Audio', () => {
  for (const [bank, patches] of Object.entries(Voices.PATCHES)) for (const name of Object.keys(patches)) {
    const a = audioFor(bank === 'classic' ? 'classic1' : bank === 'factory' ? 'classic1' : bank === 'duo' ? 'classic2' : bank === 'spider' ? 'spiderman' : bank === 'chip' ? 'mario' : bank === 'latin' ? 'pinata' : bank === 'sleigh' ? 'santa' : bank === 'taiko' ? 'martial' : 'plush'), ctx = a.context, before = ctx.nodes.length;
    const result = a.musicalVoice({ voice: name, bank, frequency: 440, duration: 0.4, velocity: 0.08, lane: 1 }, 1.25, 'music');
    assert.ok(result, `${bank}.${name} plays`); const made = ctx.nodes.length - before; assert.ok(made >= 3 && made <= 24, `${bank}.${name} builds ${made} nodes`);
    const sources = ctx.sources.filter(s => s.at !== undefined); assert.ok(sources.length >= 1 && sources.every(s => Math.abs(s.at - 1.25) < 1e-9 && s.until > 1.25 && s.until < 4), `${bank}.${name} starts on the clock and stops`);
  }
  // A context with no filters or oscillators cannot host a patch: the wavetable voice answers instead of throwing.
  const poor = new Media.Audio(); poor.context = { currentTime: 0, state: 'running', sampleRate: 44100, createGain: () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }), createBuffer: () => ({ length: 4, copyToChannel() {} }), createBufferSource: () => ({ playbackRate: { setValueAtTime() {} }, connect() {}, disconnect() {}, start() {}, stop() {} }), destination: {} };
  poor.musicBus = poor.context.createGain(); poor.sfxBus = poor.musicBus; poor.voiceBus = poor.musicBus; poor.harmonicBus = poor.musicBus;
  assert.doesNotThrow(() => poor.musicalVoice({ voice: 'pluck', bank: 'spider', frequency: 330, duration: 0.2, velocity: 0.05 }, 0, 'music'));
});

test('An accepted riff note sounds on the beat grid when the press was early, at once when late, and a mistake dulls the band', () => {
  const song = play('spiderman', 2, 0, 80), phase = song.phases[1], note = song.notes.find(n => n.stage === 2 && n.p?.length), audio = audioFor('spiderman');
  const base = () => audio.context.currentTime; audio.context.currentTime = 10;
  const spans = [];
  const original = audio.musicalVoice.bind(audio); audio.musicalVoice = (ev, start, bus) => { spans.push({ start, bus, voice: ev.voice, lane: ev.lane }); return original(ev, start, bus); };
  audio.hitFX({ lanes: note.lanes, gesture: note.gesture, grade: 'perfect', combo: 3, noteAtMs: note.at + 60, gameTimeMs: note.at, songNote: note, songPhase: phase, edition: 'spiderman', phaseStartMs: phase.stageStartMs, stage: phase.stage, bpm: phase.bpm });
  assert.ok(spans.length >= 1 && spans.every(s => Math.abs(s.start - (base() + 0.06)) < 1e-6 && s.bus === 'music'), 'an early press is delayed onto the grid (60 ms)');
  spans.length = 0;
  audio.hitFX({ lanes: note.lanes, gesture: note.gesture, grade: 'good', combo: 3, noteAtMs: note.at - 40, gameTimeMs: note.at, songNote: note, songPhase: phase, edition: 'spiderman', phaseStartMs: phase.stageStartMs, stage: phase.stage, bpm: phase.bpm });
  assert.ok(spans.every(s => Math.abs(s.start - base()) < 1e-6), 'a late press sounds at once');
  spans.length = 0;
  audio.hitFX({ lanes: note.lanes, gesture: note.gesture, grade: 'perfect', combo: 3, noteAtMs: note.at + 400, gameTimeMs: note.at, songNote: note, songPhase: phase, edition: 'spiderman', phaseStartMs: phase.stageStartMs, stage: phase.stage, bpm: phase.bpm });
  assert.ok(spans.every(s => s.start - base() <= 0.09 + 1e-6), 'the grid snap never exceeds 90 ms');
  const tone = audio.musicTone.frequency; tone.calls.length = 0; audio.missFX({ jammed: 4, maxLives: 5, bpm: 60, gameTimeMs: 0, phaseStartMs: 0 });
  assert.ok(tone.calls.some(c => c[0] === 'exp' && c[1] === 700) && tone.calls.some(c => c[0] === 'exp' && c[1] === 5200), 'the band stumbles and stays dull while one error from losing');
  tone.calls.length = 0; audio.hitFX({ lanes: note.lanes, gesture: note.gesture, grade: 'perfect', combo: 6, noteAtMs: note.at, gameTimeMs: note.at, songNote: note, songPhase: phase, edition: 'spiderman', phaseStartMs: phase.stageStartMs, stage: phase.stage, bpm: phase.bpm });
  assert.ok(audio.musicTone, 'tone filter exists');
});

test('The mixer ends in a limiter and the new modules are loaded, ordered and precached', () => {
  const a = audioFor('mario'); assert.ok(a.context.nodes.filter(n => n.kind === 'comp').length >= 2, 'glue compressor and limiter');
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
  const at = name => html.indexOf(`src="${name}?v=`), order = ['palm-beat-identity.js', 'palm-beat-songs.js', 'palm-beat-voices.js', 'palm-beat-sound.js', 'palm-beat-media.js'];
  order.forEach((n, i) => { assert.ok(at(n) > 0, n); if (i) assert.ok(at(order[i - 1]) < at(n), `${order[i - 1]} before ${n}`); });
  for (const n of ['palm-beat-songs.js', 'palm-beat-voices.js']) assert.match(sw, new RegExp(`/${n}\\?v=`), `${n} precached`);
  const model = fs.readFileSync(path.join(__dirname, '../public/palm-beat-model.js'), 'utf8');
  assert.doesNotMatch(model, /const Ident = typeof module/, 'the model resolves its siblings lazily: the browser loads it before the identity module');
});

test('Pickups never land a semitone from their chord, and the ranking category only changes for editions with a song', () => {
  for (const id of SONG_IDS) {
    const song = Songs.SONGS[id];
    for (const [i, c] of song.cells.entries()) for (let rep = 0; rep < 2; rep++) {
      const chords = c.chords.slice(rep * 2, rep * 2 + 2), { events } = Songs.expandRep(song, c, rep, chords);
      for (const e of events.filter(x => x.kind === 'S' || x.kind === 'N')) assert.ok(!Songs.clashes(e.semi, chords[e.beat >= 4 ? 1 : 0]), `${id} cell ${i} rep ${rep} beat ${e.beat}: ${e.semi} clashes with its chord`);
    }
  }
  assert.deepEqual(Songs.categoryExtras({ edition: 'classic', players: 1, songs: false }), {}, 'Classic\'s random partitura keeps its ranking category');
  assert.deepEqual(Songs.categoryExtras({ edition: 'classic', players: 2 }), { edition: 'classic', songs: Songs.VERSION }, 'Classic with its song has its own ranking');
  assert.deepEqual(Songs.categoryExtras({}), {});
  for (const edition of EDITIONS) assert.deepEqual(Songs.categoryExtras({ edition, players: 2 }), { edition, songs: Songs.VERSION });
  const ui = fs.readFileSync(path.join(__dirname, '../public/palm-beat-ui.js'), 'utf8');
  assert.match(ui, /categoryExtras/, 'the ranking hash includes the song');
});

test('The two lead-in beats carry the groove only: the song starts with stage one, not twice', () => {
  const identity = Ident.get('spiderman'), { phases, notes } = play('spiderman', 1, 0, 40);
  const pre = { ...phases[0], stageStartMs: 0, nextStageAt: phases[0].stageStartMs, learning: true, preroll: true }, unmarked = { ...pre, preroll: undefined };
  const lead = Sound.identityEvents({ identity, from: 0, to: phases[0].stageStartMs, seed: 1, phases: [pre, phases[0]], notes });
  assert.ok(lead.some(e => e.drum), 'the groove still plays in the lead-in');
  assert.ok(!lead.some(e => e.layer === 'ghost'), 'no melody before stage one');
  // Without the mark the lead-in copy would replay the first beats of the riff just before stage one starts it.
  assert.ok(Sound.identityEvents({ identity, from: 0, to: phases[0].stageStartMs, seed: 1, phases: [unmarked, phases[0]], notes }).some(e => e.layer === 'ghost'), 'the mark is what silences it');
  const audio = audioFor('spiderman', 1); assert.equal(audio.liveVoices ?? 0, 0);
  audio.musicalVoice({ voice: 'twang', bank: 'spider', frequency: 440, duration: 0.3, velocity: 0.05, layer: 'ghost', lane: 1 }, 1, 'music');
  assert.equal(audio.liveVoices, 1, 'a patch voice is counted while it sounds');
  audio.liveVoices = 41; const crowded = audio.context.nodes.length;
  assert.equal(audio.musicalVoice({ voice: 'strings', bank: 'sleigh', frequency: 440, duration: 0.3, velocity: 0.05, layer: 'pad:0', lane: 0 }, 1, 'music'), null, 'decoration yields on a crowded mix');
  assert.equal(audio.context.nodes.length, crowded, 'and builds nothing');
  assert.ok(audio.musicalVoice({ voice: 'twang', bank: 'spider', frequency: 440, duration: 0.3, velocity: 0.05, layer: 'ghost', lane: 1 }, 1, 'music'), 'the melody never yields');
});
