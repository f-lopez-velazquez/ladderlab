'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const Ident = require('../public/palm-beat-identity.js');
const Sound = require('../public/palm-beat-sound.js');
const Media = require('../public/palm-beat-media.js');
const Palm = require('../public/palm-beat-model.js');
const FX = require('../public/palm-beat-fx.js');
require('../public/palm-beat-worlds.js'); // registers the moves and ambiences of Drum Session and Topo Loco in the shared tables
const Stage = (require('../public/palm-beat-stage.js'), globalThis.PalmBeatStage);

const BASE_DRUMS = Media.DRUMS;
const LEGACY_FX = ['handclap', 'tableslap', 'pneumatic', 'jam-crunch', 'stick', 'impact', 'spark', 'web-thwip', 'coin-ding', 'umpa-stomp', 'pinata-whack', 'sleigh-jingle', 'pad-punch', 'plush-squish'];
const EDITIONS = ['spiderman', 'mario', 'pinata', 'santa', 'martial', 'plush', 'drums', 'mole'];
const ALL = Ident.list();
const phaseOf = (i, beatMs = 500, learning = false) => ({ stage: i + 1, stageStartMs: i * 16 * beatMs, nextStageAt: (i + 1) * 16 * beatMs, beatMs, learning });
const hash = o => crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);
const resolvable = (kit, name) => !!(Sound.recipeFor(kit, name) || LEGACY_FX.includes(name) || BASE_DRUMS.includes(name));

test('Ten identities exist, resolve from edition and player count, and are structurally complete', () => {
  assert.deepEqual(ALL.map(i => i.id).sort(), ['classic1', 'classic2', 'drums', 'martial', 'mario', 'mole', 'pinata', 'plush', 'santa', 'spiderman'].sort());
  assert.equal(Ident.resolve({ edition: 'classic', players: 1 }).id, 'classic1');
  assert.equal(Ident.resolve({ edition: 'classic', players: 2 }).id, 'classic2');
  for (const edition of EDITIONS) { assert.equal(Ident.resolve({ edition, players: 1 }).id, edition); assert.equal(Ident.resolve({ edition, players: 2 }).id, edition); }
  assert.equal(Ident.resolve(undefined).id, 'classic1');
  for (const id of ALL) {
    assert.match(id.name, /\S/); assert.match(id.tagline, /\S/);
    for (const k of ['accent', 'accent2', 'dark', 'glow']) assert.match(id.palette[k], /^#[\da-f]{6}$/i, `${id.id}.${k}`);
    assert.ok(id.words.perfect.length >= 3 && id.words.good.length >= 2 && id.words.miss.length >= 2, id.id);
    assert.deepEqual(Object.keys(id.words.combo).map(Number), [8, 16, 24, 32], id.id);
    assert.ok(id.feel.bpmStep >= 4 && id.feel.bpmStep <= 9 && id.feel.bpmMax >= 150 && id.feel.swing >= 0 && id.feel.swing <= 0.12, id.id);
    assert.ok(Sound.BANKS[id.sound.voices], `${id.id} voice bank`);
    assert.equal(id.sound.lanes.length, 4);
  }
  const edition = new Set(EDITIONS.map(e => Ident.get(e).fx.ambient)); assert.equal(edition.size, EDITIONS.length, 'each edition owns its ambience');
  assert.equal(new Set(ALL.map(i => i.sound.kit + i.score.rootSemi)).size >= 6, true, 'kits/keys are distinct');
});

test('Swing keeps every beat fixed, delays the and, and is monotonic and the identity at zero', () => {
  for (const s of [0, 0.05, 0.1, 0.1667 * 0.5]) {
    let previous = -1;
    for (let b = 0; b <= 16; b += 0.125) {
      const swung = Ident.swingBeat(b, s); assert.ok(swung >= previous - 1e-12 && swung >= b - 1e-9 && swung <= b + s + 1e-9, `b=${b} s=${s}`); previous = swung;
      if (Number.isInteger(b)) assert.equal(swung, b);
    }
    assert.ok(Math.abs(Ident.swingBeat(0.5, s) - (0.5 + s)) < 1e-9);
  }
  assert.equal(Ident.swingBeat(2.75, 0), 2.75);
});

test('Every pattern, hook, riff and recipe referenced by an identity is valid and resolves', () => {
  for (const id of ALL) {
    const sc = id.score, kit = id.sound.kit, bank = Sound.BANKS[id.sound.voices];
    const pats = [];
    for (const L of sc.drums || []) { pats.push(L.p, L.q, L.f); assert.ok(L.fx ? resolvable(kit, L.d) : (BASE_DRUMS.includes(L.d)), `${id.id} drum ${L.d}`); }
    for (const key of ['comp', 'stab']) if (sc[key]) { pats.push(sc[key].p, sc[key].q, sc[key].f); assert.ok(bank[sc[key].v], `${id.id}.${key}.${sc[key].v}`); }
    for (const p of pats.filter(Boolean)) assert.match(p, /^[.1-9]{16}$/, `${id.id}: ${p}`);
    if (sc.hook) { for (const h of [sc.hook.a, sc.hook.b]) { assert.equal(h.length, 16); assert.ok(h.every(d => d === null || Number.isInteger(d))); } assert.ok(bank[sc.hook.v]); }
    if (sc.bass) { for (const r of [sc.bass.a, sc.bass.b]) for (const [step, interval, len, vel] of r) assert.ok(step >= 0 && step < 16 && len >= 1 && vel >= 1 && vel <= 9 && Number.isInteger(interval), id.id); assert.ok(bank[sc.bass.v] || sc.bass.v === 'bass'); }
    for (const key of ['pad', 'arp']) if (sc[key]) assert.ok(bank[sc[key].v], `${id.id}.${key}`);
    if (sc.mode === 'full') {
      assert.ok(sc.prog.length >= 2 && sc.prog.every(p => p.length === 4 && p.every(ch => ch.length >= 3 && ch[0] >= 0)), id.id);
      for (const name of BASE_DRUMS) assert.ok(Sound.recipeFor(kit, name), `${id.id} kit lacks ${name}`);
    }
    if (sc.marks) assert.ok(resolvable(kit, sc.marks.d)); if (sc.build) { assert.ok(resolvable(kit, sc.build.drum)); assert.ok(resolvable(kit, sc.build.fx), `${id.id} riser ${sc.build.fx}`); }
    for (const [slot, name] of Object.entries(id.sound.sfx)) assert.ok(resolvable(kit, name), `${id.id} sfx ${slot}=${name}`);
  }
});

test('Synthesized recipes are finite, audible, bounded and cheap enough to build at game start', () => {
  const started = Date.now(), tested = new Set(); let samples = 0;
  for (const kit of Object.keys(Sound.KITS)) for (const name of Sound.kitNames(kit)) {
    const recipe = Sound.recipeFor(kit, name);
    if (tested.has(recipe)) continue;
    tested.add(recipe);
    const pcm = Sound.kitPCM(kit, name, 22050); samples += pcm.length;
    let peak = 0; for (const v of pcm) { assert.ok(Number.isFinite(v), `${kit}.${name}`); peak = Math.max(peak, Math.abs(v)); }
    assert.ok(peak > 0.2 && peak <= 1, `${kit}.${name} peak ${peak}`);
    assert.ok(Math.abs(pcm[0]) < 0.25 && Math.abs(pcm[pcm.length - 1]) < 0.02, `${kit}.${name} edges are faded`);
  }
  assert.ok(samples > 100000); assert.ok(Date.now() - started < 4000, 'all kits render quickly');
  for (const [bank, voices] of Object.entries(Sound.BANKS)) for (const [name, spec] of Object.entries(voices)) {
    const pcm = Sound.wavePCM(spec, 256); assert.ok(pcm.every(Number.isFinite) && Math.max(...pcm.map(Math.abs)) <= 1.0001 && Math.max(...pcm.map(Math.abs)) > 0.3, `${bank}.${name}`);
    assert.ok(spec.a >= 0.001 && spec.d > 0 && spec.s > 0 && spec.s <= 1);
  }
});

test('Identity arrangements are deterministic, unique, windowed exactly and sit on each identity swung grid', () => {
  for (const id of ALL) {
    let cursor = 0; const phases = [0, 1, 2, 3].map(i => { const beatMs = 480 - i * 20, stageStartMs = cursor; cursor += 16 * beatMs; return { stage: i + 1, stageStartMs, nextStageAt: cursor, beatMs, learning: i === 0 }; }), seed = 11, end = cursor;
    const all = Sound.identityEvents({ identity: id, from: 0, to: end, seed, phases, notes: [], heat: 0 });
    assert.deepEqual(all, Sound.identityEvents({ identity: id, from: 0, to: end, seed, phases, notes: [], heat: 0 }), `${id.id} deterministic`);
    assert.equal(new Set(all.map(e => e.id)).size, all.length, `${id.id} unique ids`);
    const split = [...Sound.identityEvents({ identity: id, from: 0, to: 5000, seed, phases, notes: [], heat: 0 }), ...Sound.identityEvents({ identity: id, from: 5000, to: 11111, seed, phases, notes: [], heat: 0 }), ...Sound.identityEvents({ identity: id, from: 11111, to: end, seed, phases, notes: [], heat: 0 })];
    assert.deepEqual(split.map(e => e.id).sort(), all.map(e => e.id).sort(), `${id.id} window boundaries lose and repeat nothing`);
    for (const e of all) {
      const ph = phases.find(p => e.at >= p.stageStartMs && e.at < p.nextStageAt); assert.ok(ph, `${id.id} event inside a phase`);
      const tick = Math.round(((e.at - ph.stageStartMs) / ph.beatMs) * 4), straight = ph.stageStartMs + Ident.swingBeat(tick / 4, id.feel.swing) * ph.beatMs;
      assert.ok(Math.abs(straight - e.at) < 1e-6, `${id.id} ${e.id} is on the grid`);
      assert.ok(e.velocity > 0 && e.velocity <= 1 || e.voice, e.id);
      if (e.voice) { assert.ok(e.frequency > 30 && e.frequency < 6000 && e.duration > 0 && e.velocity > 0, `${id.id} ${e.id}`); }
    }
  }
});

test('Energy gates layers: learning stays sparse, later stages and live combo add layers, and objects keep their instrument hole', () => {
  const id = Ident.get('spiderman'), p = phaseOf(0), q = { ...phaseOf(5), stageStartMs: 0, nextStageAt: 8000 };
  const layers = ev => new Set(ev.map(e => e.layer.split(':')[0] + (e.layer.startsWith('d:') ? ':' + e.layer.slice(2) : '')));
  const sparse = layers(Sound.identityEvents({ identity: id, from: 0, to: 8000, seed: 1, phases: [{ ...p, learning: true }], notes: [] }));
  const rich = layers(Sound.identityEvents({ identity: id, from: 0, to: 8000, seed: 1, phases: [q], notes: [], heat: 0 }));
  const hot = layers(Sound.identityEvents({ identity: id, from: 0, to: 8000, seed: 1, phases: [{ ...q, stage: 6 }], notes: [], heat: 3 }));
  // 7.16: editions with a composed song play the riff on every layer level (the player completes it); other layers still grow with energy.
  assert.ok(sparse.size < rich.size && rich.size <= hot.size && sparse.has('ghost') && hot.has('ghost') && !hot.has('hook'), [...sparse, '|', ...rich, '|', ...hot].join());
  const classic = layers(Sound.identityEvents({ identity: Ident.getLegacy('classic1'), from: 0, to: 8000, seed: 1, phases: [{ ...q, stage: 6 }], notes: [], heat: 3 }));
  assert.ok(classic.has('hook') && !classic.has('ghost'), 'Classic keeps its one-bar hook overlay');
  const notes = [{ at: 1000, lanes: [0], gesture: 'clap' }, { at: 2000, lanes: [1], gesture: 'clap' }, { at: 3000, lanes: [0, 1], gesture: 'pair' }];
  const withNotes = Sound.identityEvents({ identity: id, from: 0, to: 8000, seed: 1, phases: [q], notes });
  assert.ok(!withNotes.some(e => Math.abs(e.at - 1000) < 1 && e.drum === 'kick'), 'lane 0 instrument is left to the player');
  assert.ok(!withNotes.some(e => Math.abs(e.at - 3000) < 1 && e.drum === 'snare'), 'the clap leaves the snare');
  assert.ok(withNotes.some(e => e.layer === 'build') && withNotes.some(e => e.layer === 'riser'), 'a build leads into the next stage');
});

test('Hooks snap to the chord on strong steps so the melody never clashes with the harmony', () => {
  for (const id of ALL.filter(i => i.score.hook)) {
    const frames = [0, 1, 2, 3].map(bar => Sound.frameFor(id.score.mode === 'full' ? id : { ...id, score: { ...id.score, mode: 'full', prog: [[[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]]], rootSemi: 0, chordBars: 2 } }, bar * 4 * 500, phaseOf(0), 0));
    for (const f of frames) for (const deg of [0, 1, 2, 3, 4, 5, 6]) {
      const semi = Ident.scaleSemitone(id.score.scale, deg), snapped = Sound.snapToChord(semi, f.chord);
      assert.ok(f.chord.some(t => (((snapped - t) % 12) + 12) % 12 === 0), `${id.id}: ${snapped} is a chord tone`);
      assert.ok(Math.abs(snapped - semi) <= 6);
    }
  }
});

test('Classic generators are byte-identical to the 7.14 baseline (charts, phases, groove, arrangement)', () => {
  const snapshot = {};
  for (const players of [1, 2]) {
    const cfg = Palm.normalizeSettings({ players, edition: 'classic', songs: false, runSeed: 1234 }), g = new Palm.Game({ ...cfg, runSeed: 1234 }); g.start(0);
    while (g._nextPhaseAt < 150000) { const ph = g._makePhase(g._nextPhase++, g._nextPhaseAt, -Infinity); g._nextPhaseAt = ph.nextStageAt; }
    snapshot['chart' + players] = hash(g.notes.map(n => [n.at, n.lanes, n.gesture, n.windowMs])); snapshot['phases' + players] = hash(g._phases.map(p => [p.stage, p.bpm, p.stageStartMs, p.nextStageAt]));
    const phases = g._phases.slice(0, 9); snapshot['groove' + players] = hash(Media.grooveEvents({ from: 0, to: 150000, seed: g.seed, phases, edition: 'classic' })); snapshot['arr' + players] = hash(Media.arrangementEvents({ from: 0, to: 150000, seed: g.seed, phases, notes: g.notes, edition: 'classic' }));
  }
  assert.deepEqual(snapshot, { chart1: '27e7d6fdc6db0482', phases1: 'a0cf2aabe5de822a', groove1: 'ebff3495e9685af8', arr1: 'afefc2b600987a94', chart2: 'f75b18085dea81ec', phases2: 'a0cf2aabe5de822a', groove2: 'ebff3495e9685af8', arr2: 'd5a847fc85a5be9b' });
});

test('Each edition owns a rhythm: its own tempo curve, swung grid and late anticipations, always readable', () => {
  const steps = {};
  for (const edition of EDITIONS) {
    const id = Ident.get(edition), cfg = Palm.normalizeSettings({ players: 1, edition, runSeed: 77 }), g = new Palm.Game({ ...cfg, runSeed: 77 }); g.start(0);
    while (g._nextPhaseAt < 200000) { const ph = g._makePhase(g._nextPhase++, g._nextPhaseAt, -Infinity); g._nextPhaseAt = ph.nextStageAt; }
    const base = g.level.bpm; steps[edition] = id.feel.bpmStep;
    g._phases.forEach((ph, i) => assert.equal(ph.bpm, Math.min(id.feel.bpmMax, base + (i === 0 ? 0 : i * id.feel.bpmStep)), `${edition} stage ${i + 1}`));
    const gaps = g.notes.slice(1).map((n, i) => n.at - g.notes[i].at); assert.ok(Math.min(...gaps) >= 340 - 1e-6, `${edition} keeps the 340 ms floor`); assert.ok(gaps.every(x => x > 0));
    assert.ok(g.notes.every(n => n.windowMs > 0));
    let early = 0;
    for (const n of g.notes) {
      const ph = g._phases.find(p => n.at >= p.stageStartMs && n.at < p.nextStageAt), beat = (n.at - ph.stageStartMs) / ph.beatMs;
      // Invert the swing: the straight position must be a sixteenth-note multiple.
      let straight = beat; for (let it = 0; it < 40; it++) straight += beat - Ident.swingBeat(straight, id.feel.swing);
      assert.ok(Math.abs(straight * 4 - Math.round(straight * 4)) < 1e-4, `${edition} note ${n.id} is on the grid (${straight})`);
      if (ph.stage === 1) assert.ok(Math.abs(beat - Math.round(beat)) < 1e-9, `${edition} stage 1 teaches on the beat`); else if (Math.abs(straight - Math.round(straight)) > 0.2) early++;
    }
    if (id.feel.sync >= 0.5) assert.ok(early > 3, `${edition} anticipates (${early})`);
  }
  assert.ok(new Set(Object.values(steps)).size >= 4, 'tempo curves differ between editions');
});

class RichContext {
  constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 12000; this.voices = []; this.buffers = 0; this.destination = {}; this.created = {}; }
  param(v = 0) { return { value: v, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setValueCurveAtTime() {} }; }
  make(kind, extra = {}) { this.created[kind] = (this.created[kind] || 0) + 1; return { connect() {}, disconnect() {}, ...extra }; }
  createGain() { return this.make('gain', { gain: this.param(1) }); }
  createBuffer(ch, size) { this.buffers++; return { duration: size / this.sampleRate, length: size, copyToChannel() {} }; }
  createBufferSource() { const v = this.make('source', { playbackRate: this.param(1), detune: this.param(0), start(t) { this.at = t; }, stop() { this.stopped = true; } }); this.voices.push(v); return v; }
  createOscillator() { const v = this.make('osc', { frequency: this.param(440), start(t) { this.at = t; }, stop() { this.stopped = true; } }); this.voices.push(v); return v; }
  createBiquadFilter() { return this.make('filter', { type: '', Q: { value: 0 }, frequency: this.param(1000) }); }
  createStereoPanner() { return this.make('pan', { pan: { value: 0 } }); }
  createConvolver() { return this.make('convolver', { buffer: null }); }
  createDelay() { return this.make('delay', { delayTime: { value: 0 } }); }
  createAnalyser() { return this.make('analyser', { fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 512, getByteFrequencyData(a) { a.fill(90); } }); }
  createDynamicsCompressor() { return this.make('comp', { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } }); }
  async close() { this.state = 'closed'; }
}
function liveGame(edition, players = 1) {
  const cfg = Palm.normalizeSettings({ players, edition, runSeed: 5 }), g = new Palm.Game({ ...cfg, runSeed: 5 }); g.start(0);
  while (g._nextPhaseAt < 60000) { const ph = g._makePhase(g._nextPhase++, g._nextPhaseAt, -Infinity); g._nextPhaseAt = ph.nextStageAt; }
  g.state = 'playing'; return g;
}

test('Audio switches sound worlds per identity: kit voicing, space sends, scheduling on the audio clock and themed hits', () => {
  for (const id of ALL) {
    const a = new Media.Audio(); a.context = new RichContext(); a.createMixer(); a.volumes({ music: 45, sfx: 60, voice: 60 });
    assert.ok(a.reverb && a.echo && a.analyser, 'space sends exist when the browser offers them');
    a.setIdentity(id);
    for (const kind of BASE_DRUMS) assert.ok(a.kit.has(kind), `${id.id} preloads ${kind}`);
    assert.equal(a.kitId, id.sound.kit);
    if (id.sound.kit !== 'classic') assert.ok(a.fxKit.size >= 14, `${id.id} prebuilds its accents`);
    assert.equal(a.levels().bands.length, 12);
    const g = liveGame(id.edition, id.players); g.config.edition = id.edition; g.level.bpm = 100;
    const origin = 3 * g.beatMs; g.time = () => 8000; a.context.currentTime = 4;
    a.sequence(g, 0); assert.ok(a.context.voices.length >= 3, `${id.id} schedules music (${a.context.voices.length})`);
    for (const v of a.context.voices) assert.ok(v.at >= 4 - 1e-9 && v.at < 4 + 2.2, `${id.id} voice starts ${v.at}`);
    const before = a.context.voices.length; a.sequence(g, 0); assert.equal(a.context.voices.length, before, 'idempotent');
    a.heatMemo.clear(); const heated = liveGame(id.edition, id.players); heated.time = () => 40000; heated.stats.combo = 25; a.sequenceId = null; a.context.currentTime = 40; assert.doesNotThrow(() => a.sequence(heated, 0));
    const fx = []; const f = a.fx.bind(a); a.fx = (kind, ...rest) => { fx.push(kind); return f(kind, ...rest); };
    a.hitFX({ lanes: [0], gesture: 'clap', grade: 'perfect', combo: 8, stage: 2, bpm: 100, gameTimeMs: 8000, noteAtMs: 8000, phaseStartMs: 0, seed: 5 });
    if (id.edition === 'drums') assert.equal(a.context.voices.at(-1).buffer, a.kit.get('bongo-low'));
    else if (id.edition !== 'classic') { assert.ok(fx.includes(id.sound.sfx.hit) && fx.includes(id.sound.sfx.perfect), `${id.id} plays its own hit voice ${fx}`); }
    fx.length = 0; a.hitFX({ lanes: [0, 1], gesture: 'pair', grade: 'good', combo: 3, stage: 2, bpm: 100, gameTimeMs: 9000, noteAtMs: 9000, phaseStartMs: 0, seed: 5 });
    if (id.edition === 'drums') {
      assert.equal(a.context.voices.at(-1).buffer, a.kit.get('deep-kick'));
      assert.equal(fx.length, 0, 'the combined stroke leaves the bass drum clear');
    } else assert.ok(fx.length >= 2);
    fx.length = 0;
    a.milestone({ combo: 16, stage: 2, bpm: 100, gameTimeMs: 9500, noteAtMs: 9500, phaseStartMs: 0, seed: 5 });
    if (id.edition === 'drums') assert.equal(fx.length, 0, 'the arrangement owns the fills');
    else assert.ok(fx.includes(id.sound.sfx.combo), `${id.id} milestone stinger`);
    fx.length = 0; a.missFX({ jammed: 2, maxLives: 5, bpm: 100, gameTimeMs: 10000, phaseStartMs: 0 }); assert.ok(fx.includes(id.edition === 'classic' ? 'jam-crunch' : id.sound.sfx.miss));
    assert.doesNotThrow(() => { a.effect('start'); a.effect('complete'); a.effect('gameover'); a.pause(); });
    assert.equal(a.sequenceKeys.size, 0);
  }
});

test('Identity audio degrades safely on a minimal Web Audio implementation (no filters, panners, convolver, delay or analyser)', () => {
  class Minimal { constructor() { this.currentTime = 4; this.state = 'running'; this.sampleRate = 12000; this.voices = []; }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }; }
    createBuffer(c, n) { return { duration: n / 12000, length: n, copyToChannel() {} }; }
    createBufferSource() { const v = { connect() {}, disconnect() {}, start(t) { this.at = t; }, stop() {} }; this.voices.push(v); return v; }
    createOscillator() { const v = { frequency: { setValueAtTime() {} }, connect() {}, disconnect() {}, start(t) { this.at = t; }, stop() {} }; this.voices.push(v); return v; } }
  for (const id of ALL) {
    const a = new Media.Audio(); a.context = new Minimal(); a.musicBus = a.sfxBus = a.voiceBus = a.context.createGain();
    const g = liveGame(id.edition, id.players); g.time = () => 8000;
    assert.doesNotThrow(() => { a.sequence(g, 0); a.hitFX({ lanes: [1], gesture: 'clap', grade: 'perfect', combo: 8, bpm: 100, gameTimeMs: 8000, phaseStartMs: 0 }); a.milestone({ combo: 8, bpm: 100, gameTimeMs: 8000, phaseStartMs: 0 }); a.missFX({ jammed: 1, maxLives: 5 }); a.jingle('start'); }, id.id);
    assert.equal(a.levels(), null);
  }
});

function recordingContext(w = 1366, h = 768) {
  const counts = { total: 0 }, noop = () => {}, gradient = { addColorStop: noop };
  const handler = { get(target, key) { if (key in target) return target[key]; if (key === 'canvas') return { width: w, height: h }; return (...args) => { counts.total++; if (key.startsWith('create')) return gradient; if (key === 'measureText') return { width: 90 }; }; }, set(target, key, value) { target[key] = value; return true; } };
  const ctx = new Proxy({}, handler); return { ctx, counts };
}
function frameFor(id, time, events, opts = {}) {
  const edition = id.edition, cfg = Palm.normalizeSettings({ players: id.players || 1, edition, runSeed: 9 }), g = liveGame(edition, id.players || 1);
  g.events = events; g.stats.combo = opts.combo ?? 12; g.rhythm = g._phases.find(p => time >= p.stageStartMs && time < p.nextStageAt) || g._phases[0];
  const u = 1.5, layout = { left: 62, right: 1304, center: 300, beltH: 220, depthH: 22, hit: 766, u, trackYs: [230, 300, 370, 440], handY: [230, 300], clapY: 370, bandH: 120, binY: 520 };
  const S = FX.begin({ c: opts.c, w: 1366, h: 768, u, layout, game: g, cfg, motion: opts.motion !== false, time, beatMs: g.rhythm.beatMs, phaseOrigin: g.rhythm.stageStartMs, tiny: false, small: false, notes: g.notes, bands: opts.bands || null, parts: n => (n.gesture === 'pair' ? [{ ...n, y: layout.clapY, combined: true }] : n.lanes.map(l => ({ ...n, lanes: [l], y: layout.handY[l] || 300, combined: false }))) });
  return { S, g, cfg };
}

test('Visual identity renders every ambience, burst, miss, banner and overlay within a bounded draw budget', () => {
  for (const id of ALL) {
    const t = 13250, { ctx, counts } = recordingContext();
    const events = [{ type: 'hit', at: t - 90, lanes: [0], gesture: 'clap', grade: 'perfect' }, { type: 'hit', at: t - 300, lanes: [0, 1], gesture: 'pair', grade: 'good' }, { type: 'hit', at: t - 500, lanes: [1], gesture: 'clap', grade: 'perfect' }, { type: 'miss', at: t - 120, lanes: [1], message: 'x' }, { type: 'combo', at: t - 200, combo: 16 }, { type: 'stage', at: t - 400, stage: 3, bpm: 72 }, { type: 'pattern', at: t - 300, phase: 'surprise', pattern: 'Giro sincopado' }];
    const { S } = frameFor(id, t, events, { c: ctx, bands: { bass: 0.7, bands: Array.from({ length: 12 }, (_, i) => i / 12) } });
    assert.ok(S, id.id); assert.ok(Math.abs(S.shake[0]) <= 8 * 1.5 + 1e-9 && Math.abs(S.shake[1]) <= 8 * 1.5 + 1e-9 && S.punch <= 0.045 && S.flash <= 0.35);
    assert.doesNotThrow(() => { FX.ambient(ctx, S); FX.hits(ctx, S); FX.overlay(ctx, S); }, id.id);
    assert.ok(counts.total > 200 && counts.total < 9000, `${id.id} drew ${counts.total} operations`);
    for (const kind of Object.keys(FX.AMBIENT)) assert.equal(typeof FX.AMBIENT[kind], 'function');
  }
});

test('Reduced motion and disabled effects: no camera, no ambience loop, banners remain; effects off yields no frame state', () => {
  const id = Ident.get('martial'), t = 13250, { ctx } = recordingContext();
  const events = [{ type: 'hit', at: t - 90, lanes: [0], gesture: 'clap', grade: 'perfect' }, { type: 'combo', at: t - 100, combo: 8 }];
  const { S } = frameFor(id, t, events, { c: ctx, motion: false });
  assert.deepEqual(S.shake, [0, 0]); assert.equal(S.punch, 0); assert.equal(S.flash, 0);
  assert.doesNotThrow(() => { FX.ambient(ctx, S); FX.hits(ctx, S); FX.overlay(ctx, S); });
  const cfg = Palm.normalizeSettings({ players: 1, edition: 'martial', effects: false });
  assert.equal(FX.begin({ c: ctx, w: 1366, h: 768, u: 1, layout: { left: 0, right: 1, hit: 1, center: 1, beltH: 1, depthH: 1 }, game: null, cfg, motion: true, time: 0, beatMs: 500, phaseOrigin: 0, parts: () => [] }), null);
});

test('The stage keeps working with identity layers for every version and recovers if a layer faults', () => {
  assert.equal(typeof Stage.draw, 'function');
  for (const id of ALL) {
    const { ctx } = recordingContext(), g = liveGame(id.edition, id.players), cfg = Palm.normalizeSettings({ players: id.players || 1, edition: id.edition });
    g.events = [{ type: 'hit', at: 12900, lanes: [0], gesture: 'clap', grade: 'perfect' }, { type: 'combo', at: 12900, combo: 10 }, { type: 'miss', at: 12950, lanes: [0], message: 'x' }];
    g.rhythm = g._phases[1]; g.stats.combo = 24;
    assert.doesNotThrow(() => Stage.draw(ctx, { w: 1366, h: 768, time: 13000, wall: 13000, notes: g.notes, cfg, level: g.level, game: g, verdict: { text: '¡PERFECTO!', at: 12900, color: '#49dda5' }, reduced: false, pistons: [true, false, false, false], gloveIndicators: [true, false, false, false], audioBands: { bass: 0.5, bands: new Array(12).fill(0.4) } }), id.id);
    assert.doesNotThrow(() => Stage.draw(ctx, { w: 390, h: 844, time: 13000, wall: 13000, notes: g.notes, cfg, level: g.level, game: g, verdict: null, reduced: true }), `${id.id} mobile reduced`);
  }
  const real = globalThis.PalmBeatFX, { ctx } = recordingContext(), cfg = Palm.normalizeSettings({ players: 1, edition: 'mario' }), g = liveGame('mario');
  globalThis.PalmBeatFX = { begin() { throw new Error('boom'); }, ambient() {}, hits() {}, overlay() {}, applyPunch() {} };
  const warn = console.warn; console.warn = () => {};
  try { assert.doesNotThrow(() => Stage.draw(ctx, { w: 1366, h: 768, time: 13000, wall: 13000, notes: g.notes, cfg, level: g.level, game: g, verdict: null, reduced: false })); assert.doesNotThrow(() => Stage.draw(ctx, { w: 1366, h: 768, time: 13016, wall: 13016, notes: g.notes, cfg, level: g.level, game: g, verdict: null, reduced: false })); }
  finally { console.warn = warn; globalThis.PalmBeatFX = real; }
});

test('The app loads the new scripts in dependency order, precaches them offline and ships a skin for every identity', () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8'), css = fs.readFileSync(path.join(__dirname, '../public/palm-beat.css'), 'utf8');
  const order = name => html.indexOf(`src="${name}?v=`); const names = ['palm-beat-model.js', 'palm-beat-identity.js', 'palm-beat-sound.js', 'palm-beat-media.js', 'palm-beat-fx.js', 'palm-beat-worlds.js', 'palm-beat-stage.js', 'palm-beat-ui.js'];
  names.forEach((n, i) => { assert.ok(order(n) > 0, n); if (i) assert.ok(order(names[i - 1]) < order(n), `${names[i - 1]} before ${n}`); });
  for (const n of ['palm-beat-identity.js', 'palm-beat-sound.js', 'palm-beat-fx.js', 'palm-beat-worlds.js']) assert.match(sw, new RegExp(`/${n}\\?v=`), `${n} precached`);
  for (const id of ALL) assert.match(css, new RegExp(`data-edition=${id.id}\\]\\{--pb-accent`), `${id.id} skin`);
});

// ── Signature press moves, in-scene HUD, adaptive quality and the scene-light layer ─────────────────────────────────
const LAYOUT = { left: 62, right: 1304, center: 300, beltH: 220, depthH: 22, hit: 766, u: 1.5, trackYs: [230, 300, 370, 440], handY: [230, 300], clapY: 370, bandH: 120, binY: 520, binStart: 140, binW: 300, binH: 150, gap: 20, binCount: 3, anchors: { xs: [683, 849], y: 560 }, trackH: 60 };
function pressRig(id, notesOverride) {
  const { ctx } = recordingContext(), cfg = Palm.normalizeSettings({ players: id.players || 1, edition: id.edition, runSeed: 9 }), g = liveGame(id.edition, id.players || 1);
  g.rhythm = g._phases[1]; if (notesOverride) g.notes = notesOverride; g.events = [];
  const parts = n => (n.gesture === 'pair' ? [{ ...n, y: LAYOUT.clapY, combined: true }] : n.lanes.map(l => ({ ...n, lanes: [l], y: LAYOUT.handY[l] || 300, combined: false })));
  const step = (time, glove, extra = {}) => FX.begin({ c: ctx, w: 1366, h: 768, u: 1.5, layout: LAYOUT, game: g, cfg, motion: true, time, beatMs: g.rhythm.beatMs, phaseOrigin: g.rhythm.stageStartMs, notes: g.notes, parts, gloveIndicators: glove, boxSize: 90, travel: 2750, ...extra });
  return { ctx, g, cfg, step, parts };
}

test('Every glove press launches the version move at once, targeting the object in its window, holding while down', () => {
  for (const id of ALL) {
    const note = { id: 'n-1', at: 20000, lanes: [0], gesture: 'clap', status: 'pending', windowMs: 180 }, { g, step } = pressRig(id, [note]);
    assert.ok(FX.ACTIONS[id.fx.action] && FX.FLIGHT[id.fx.action] > 50, `${id.id} has the move ${id.fx.action}`);
    assert.deepEqual(step(19900, [false, false, false, false]).actions, [], 'no press, no move');
    const down = step(19990, [true, false, false, false]);
    assert.equal(down.actions.length, 1); assert.equal(down.actions[0].lane, 0); assert.equal(down.actions[0].target.id, 'n-1'); assert.equal(down.actions[0].held, true);
    const hold = step(20100, [true, false, false, false]); assert.equal(hold.actions.length, 1); assert.equal(hold.actions[0].held, true);
    const up = step(20200, [false, false, false, false]); assert.equal(up.actions.length, 1); assert.equal(up.actions[0].held, false); assert.equal(up.actions[0].up, 20200);
    const again = step(20900, [true, false, false, false]); assert.equal(again.actions.filter(a => a.target === null).length, 1, 'a press with nothing in its window whiffs');
    assert.equal(step(23000, [false, false, false, false]).actions.length, 0, 'moves expire');
    const rewound = step(100, [false, false, false, false]); assert.equal(rewound.actions.length, 0, 'a new game forgets old presses');
    g.events = [{ type: 'hit', at: 30000, noteId: 'n-x', lanes: [1], gesture: 'clap', grade: 'perfect' }];
    const synthetic = step(30050, [false, false, false, false]); assert.ok(synthetic.actions.some(a => a.synthetic && a.lane === 1), 'inputs without a glove edge still get their move from the accepted hit');
  }
});

test('Press moves draw for every phase of their life (flight, impact, hold, release, whiff, miss) inside a bounded budget', () => {
  for (const id of ALL) {
    const note = { id: 'n-1', at: 20000, lanes: [0], gesture: 'clap', status: 'pending', windowMs: 180 }, rig = pressRig(id, [note]), { ctx, counts } = recordingContext();
    for (const [status, judged] of [['pending'], ['hit', 20020], ['miss', 20020]]) for (const age of [0, 30, 80, 140, 260, 480, 800]) {
      note.status = status; note.judgedAt = judged;
      rig.step(19980, [false, false, false, false]); rig.step(20000, [true, false, false, false]);
      const S = rig.step(20000 + age, [age < 400, false, false, false]); S.c = ctx;
      for (const a of S.actions) assert.doesNotThrow(() => FX.hits(ctx, { ...S, hits: [], misses: [], actions: [a] }), `${id.id} ${status} age ${age}`);
    }
    assert.ok(counts.total / 21 < 700, `${id.id} a move costs ${Math.round(counts.total / 21)} operations`);
  }
  const rig = pressRig(Ident.get('classic2')), pair = { id: 'p', at: 20000, lanes: [0, 1], gesture: 'pair', status: 'pending', windowMs: 150 };
  rig.g.notes = [pair]; rig.step(19990, [false, false, false, false]); const S = rig.step(20000, [true, true, false, false]);
  assert.equal(S.actions.length, 2); assert.ok(S.actions.every(a => a.target.id === 'p'), 'both gloves converge on the clap object');
});

test('Object trajectories used by the moves match the stage: belt position, bin flight and release', () => {
  const S = { L: LAYOUT, u: 1.5, travel: 2750 }, part = { lanes: [0], y: 230, combined: false };
  const pending = FX.objectAt(S, { status: 'pending', at: 20000 }, part, 19450); assert.ok(Math.abs(pending[0] - (766 + (-550 / 2750) * (766 - 62))) < 1e-9 && pending[1] === 230 - 3);
  const start = FX.objectAt(S, { status: 'hit', at: 20000, judgedAt: 20000 }, part, 20000); assert.ok(Math.abs(start[0] - 766) < 1e-6 && Math.abs(start[1] - 230) < 1e-6);
  const end = FX.objectAt(S, { status: 'hit', at: 20000, judgedAt: 20000 }, part, 20000 + 720), binX = LAYOUT.binStart + LAYOUT.binW / 2; assert.ok(Math.abs(end[0] - binX) < 1e-6 && Math.abs(end[1] - (LAYOUT.binY + LAYOUT.binH * 0.16)) < 1e-6);
  assert.equal(FX.objectAt(S, { status: 'hit', at: 20000, judgedAt: 20000 }, part, 20000 + 800), null);
  const combined = FX.objectAt(S, { status: 'hit', at: 20000, judgedAt: 20000 }, { lanes: [0, 1], y: 370, combined: true }, 20000 + 720); assert.ok(Math.abs(combined[0] - (LAYOUT.binStart + 2 * (LAYOUT.binW + LAYOUT.gap) + LAYOUT.binW / 2)) < 1e-6, 'a clap object goes to the combined bin');
});

test('Glove anchors follow the operator console geometry for one and two players', () => {
  const one = Stage.handAnchors(766, 520, 1.5, 1240, 1), two = Stage.handAnchors(766, 520, 1.5, 1240, 2);
  assert.equal(one.xs.length, 2); assert.equal(two.xs.length, 4); assert.ok(Math.abs((one.xs[0] + one.xs[1]) / 2 - 766) < 1e-9 && one.xs[0] < one.xs[1]);
  assert.ok(two.xs.every((x, i, a) => !i || x > a[i - 1]) && Math.abs((two.xs[0] + two.xs[3]) / 2 - 766) < 1e-9);
  assert.ok(one.y > 520 && two.y > 520);
});

test('The in-scene HUD and title card appear only where they belong: full screen and the countdown', () => {
  const id = Ident.get('martial'), t = 13250, count = (full, time = t) => {
    const saved = globalThis.document; globalThis.document = full ? { fullscreenElement: {} } : undefined;
    try { const { ctx, counts } = recordingContext(); const { S, g } = frameFor(id, time, [], { c: ctx }); S.L = { ...S.L, hudBand: full ? 65 : 0 }; g.lossProgress = () => ({ remaining: 3, limit: 5, mode: 'perfects' }); FX.overlay(ctx, S); return { n: counts.total, full: S.full }; }
    finally { globalThis.document = saved; }
  };
  const normal = count(false), full = count(true); assert.equal(normal.full, false); assert.equal(full.full, true); assert.ok(full.n > normal.n + 30, `HUD adds drawing ${normal.n} → ${full.n}`);
  const early = count(false, -900); assert.ok(early.n > normal.n, 'the countdown shows the title card and cinema bars');
});

test('Adaptive quality sheds decoration on a slow machine and restores it when frames recover, never touching moves', () => {
  const real = globalThis.performance; let now = 0; globalThis.performance = { now: () => now };
  try {
    const id = Ident.get('pinata'), { ctx } = recordingContext(); let S;
    for (let i = 0; i < 120; i++) { now += 16.7; S = frameFor(id, 13000 + i * 16, [], { c: ctx }).S; } assert.equal(S.q, 2);
    for (let i = 0; i < 200; i++) { now += 45; S = frameFor(id, 14000 + i * 16, [], { c: ctx }).S; } assert.ok(S.q <= 1, `slow frames lower quality (${S.q})`);
    const lowOps = (() => { const { ctx: c2, counts } = recordingContext(); FX.ambient(c2, { ...S, c: c2 }); return counts.total; })(); S.q = 2; S.dens = 1; const fullOps = (() => { const { ctx: c2, counts } = recordingContext(); FX.ambient(c2, { ...S, c: c2 }); return counts.total; })(); assert.ok(lowOps < fullOps);
    for (let i = 0; i < 700; i++) { now += 16.7; S = frameFor(id, 20000 + i * 16, [], { c: ctx }).S; } assert.equal(S.q, 2, 'quality comes back');
    const act = pressRig(id, [{ id: 'n', at: 50000, lanes: [0], gesture: 'clap', status: 'pending', windowMs: 180 }]); for (let i = 0; i < 200; i++) { now += 45; act.step(49000 + i * 5, [false, false, false, false]); }
    act.step(49990, [false, false, false, false]); assert.equal(act.step(50000, [true, false, false, false]).actions.length, 1, 'moves survive the lowest quality');
  } finally { globalThis.performance = real; }
});

test('Audio plays the signature press sound immediately, panned per lane, for every identity', () => {
  for (const id of ALL) {
    const a = new Media.Audio(); a.context = new RichContext(); a.createMixer(); a.players = id.players || 1; a.setIdentity(id);
    const calls = []; const f = a.fx.bind(a); a.fx = (kind, start, vel, bus, pan, rate) => { calls.push({ kind, pan, vel, bus }); return f(kind, start, vel, bus, pan, rate); };
    assert.equal(a.press(0), true); assert.equal(calls[0].kind, id.sound.sfx.press); assert.equal(calls[0].bus, 'sfx'); assert.ok(calls[0].pan < 0);
    a.press(a.players === 2 ? 3 : 1); assert.ok(calls[1].pan > 0); assert.equal(Media.Audio.prototype.press.call({ context: null }, 0), false);
  }
});

test('The scene-light layer is a CSS element created once, updated by change, hidden in reduced motion and skinned for full screen', () => {
  const css = fs.readFileSync(path.join(__dirname, '../public/palm-beat.css'), 'utf8');
  for (const rule of ['.pb-fxlayer', '--fx-vig', '--fx-flash', '--fx-fever', '#workspace-content:fullscreen #palm-beat.pb-is-playing .pb-match-top', 'prefers-reduced-motion']) assert.ok(css.includes(rule), rule);
  const writes = []; const style = { setProperty: (k, v) => writes.push([k, v]) };
  const layer = { isConnected: true, style, className: '' }, parent = {}, canvas = { parentElement: parent, style: {}, insertAdjacentElement(_, el) { this.next = el; } };
  const saved = globalThis.document; globalThis.document = { createElement: () => layer, fullscreenElement: null };
  try {
    layer.setAttribute = () => {}; const { ctx } = recordingContext(), id = Ident.get('plush');
    const wrapped = new Proxy(ctx, { get: (t, k) => k === 'canvas' ? canvas : t[k], set: (t, k, v) => { t[k] = v; return true; } });
    const { S } = frameFor(id, 13250, [{ type: 'hit', at: 13200, lanes: [0], gesture: 'clap', grade: 'perfect' }], { c: wrapped });
    FX.overlay(wrapped, S); const first = writes.length; assert.ok(first > 3 && canvas.__pbLayer === layer && canvas.next === layer);
    FX.overlay(wrapped, S); assert.equal(writes.length, first, 'unchanged values are not rewritten');
  } finally { globalThis.document = saved; }
});
