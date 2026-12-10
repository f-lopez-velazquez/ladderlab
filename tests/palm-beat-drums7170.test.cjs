'use strict';
/* Palm Beat 7.17.0: Drum Session (a groove song: the chart is the drum part), Topo Loco, the worlds module, Classic's songs
   and the Recreativo cards for one and two players. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Ident = require('../public/palm-beat-identity.js'), Songs = require('../public/palm-beat-songs.js'), Sound = require('../public/palm-beat-sound.js'), Voices = require('../public/palm-beat-voices.js');
const Media = require('../public/palm-beat-media.js'), Palm = require('../public/palm-beat-model.js'), Art = require('../public/palm-beat-art.js'), Worlds = require('../public/palm-beat-worlds.js'), FX = require('../public/palm-beat-fx.js');
const Arcade = require('../public/arcade-model.js');

// A recording canvas: every drawing call is accepted, gradients exist, nothing is painted.
function canvas() {
  const state = {}, gradient = () => ({ addColorStop() {} });
  return new Proxy(state, { get(t, k) { if (k in t) return t[k]; if (/^create(Linear|Radial)Gradient$/.test(String(k))) return gradient; if (k === 'measureText') return s => ({ width: String(s).length * 6 }); if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1 }); return () => {}; }, set(t, k, v) { t[k] = v; return true; } });
}
function play(edition, players, level = 0, seconds = 200, extra = {}) {
  const cfg = Palm.normalizeSettings({ edition, players, goalMode: 'infinite', endless: true, ...extra }), game = new Palm.Game({ ...cfg, runSeed: 7 }, level); game.start(0);
  const notes = new Map(), phases = new Map();
  for (let t = 0; t <= seconds * 1000; t += 1500) { game._ensureEndless(t); for (const n of game.notes) if (!notes.has(n.id)) notes.set(n.id, { ...n }); for (const p of game._phases) if (!phases.has(p.stage)) phases.set(p.stage, { ...p }); }
  return { game, notes: [...notes.values()].sort((a, b) => a.at - b.at), phases: [...phases.values()].sort((a, b) => a.stage - b.stage) };
}
const drums = Songs.SONGS.drums, LANE_DRUM = ['bongo-low', 'bongo-high', 'kick', 'hihat'];

test('Drum Session is a groove song: complete form, 32-step grooves, every reference resolves', () => {
  assert.equal(drums.kind, 'groove'); assert.deepEqual(drums.lanes, { 'bongo-low': 0, 'bongo-high': 1, kick: 2, hihat: 3 });
  assert.deepEqual([...new Set(drums.cells.map(c => c.m))].sort(), ['bridge', 'chorus', 'intro', 'pre', 'verse']); assert.ok(drums.cells.length >= 8 && drums.loopFrom >= 1 && drums.lifts.length >= 2);
  for (const [name, groove] of Object.entries(drums.grooves)) for (const [key, source] of Object.entries(groove)) {
    const steps = source.replace(/[\s|]/g, ''); assert.equal(steps.length, 32, `${name}.${key} has two bars of sixteenths`); assert.match(steps, /^[.0-9]+$/, `${name}.${key}`);
    assert.ok(Songs.DRUM_OF[key] || Object.values(Songs.DRUM_OF).includes(key), `${name}.${key} names a drum`);
  }
  for (const c of drums.cells) { assert.equal(c.chords.length, 4); assert.equal(c.r.length, 2); for (const g of c.r) assert.ok(drums.grooves[g], `groove ${g}`); }
  const identity = Ident.get('drums'); assert.deepEqual(identity.sound.lanes, LANE_DRUM); assert.equal(identity.score.drums.length, 0, 'the groove is the only drum part: no second copy that could drift');
  for (const name of [...LANE_DRUM, 'bongo-muted', 'deep-kick', 'clave', 'cowbell']) assert.ok(Sound.recipeFor('bongo', name), `percussion kit has ${name}`);
  for (const key of ['hit', 'perfect', 'pair', 'miss', 'combo', 'stage', 'go', 'press']) assert.ok(Sound.recipeFor(identity.sound.kit, identity.sound.sfx[key]), `bongó kit has the ${key} sound ${identity.sound.sfx[key]}`);
  for (const v of [identity.score.comp.v, identity.score.stab.v, identity.score.pad.v, identity.score.hook.v, identity.score.bass.v]) assert.ok(Voices.patch(identity.sound.voices, v), `Latin bank has ${v}`);
});

test('Drum Session charts: the first player has both bongos, the kick and hi-hat exist only with a second player', () => {
  for (const players of [1, 2]) for (const level of [0, 1, 2]) {
    const a = play('drums', players, level), b = play('drums', players, level), count = players * 2, label = `drums ${players}P L${level}`, used = new Set(), first = new Set();
    assert.deepEqual(a.notes.map(n => [n.at, n.lanes, n.gesture, n.p]), b.notes.map(n => [n.at, n.lanes, n.gesture, n.p]), `${label} is deterministic`);
    a.notes.forEach((n, i) => {
      if (i) assert.ok(n.at - a.notes[i - 1].at >= 340 - 1e-6, `${label} ${n.id} keeps the 340 ms floor`);
      assert.ok(n.lanes.length && n.lanes.every(l => l >= 0 && l < count), `${label} lanes`); assert.ok(n.windowMs >= 60, `${label} window`);
      if (n.gesture !== 'pair') assert.ok(n.p.length >= 1 && n.p.every(x => x.length === 3 && n.lanes.includes(x[1])), `${label} ${n.id} knows its drum`); else assert.ok(players === 2 || n.stage >= 2 || level > 0, `${label} solo starts with individual bongó strokes`);
      n.lanes.forEach(l => { used.add(l); if (n.stage === 1) first.add(l); });
    });
    if (level === 0) {
      const firstPair = a.notes.findIndex(n => n.gesture === 'pair');
      assert.ok(firstPair >= 0 && firstPair < Arcade.make('palmbeat-drums').recreation.palmBeat.levels[0].perfectTarget, 'a combined hit is required before the default victory');
      assert.equal(a.notes[firstPair].stage, players === 1 ? 2 : 1);
      if (players === 1) assert.deepEqual(a.notes[firstPair].lanes, [0, 1]);
      else assert.equal(new Set(a.notes.filter(n => n.gesture === 'pair').map(n => n.lanes.join('-'))).size, 6);
    }
    assert.equal(used.size, count, `${label} uses every lane`); if (level === 0) assert.equal(first.size, count, `${label} teaches every drum in the first stage`);
    if (players === 1) assert.ok(![...used].some(l => l >= 2), 'one player has no kick or hi-hat');
    assert.ok(a.phases.length >= 9 && a.phases.every(p => p.song === 'drums' && p.cell0 !== undefined && p.tier !== undefined), `${label} phases carry the song`);
  }
  // Two players: in the choruses the kick and hi-hat (second player) and the bongos (first) trade phrases: a ping-pong, not one player doing everything.
  const g = play('drums', 2, 0, 120), chorus = g.phases.find(p => p.section === 'chorus'), inChorus = g.notes.filter(n => n.stage === chorus.stage && n.gesture !== 'pair');
  const mine = inChorus.filter(n => n.lanes.every(l => l < 2)).length, yours = inChorus.filter(n => n.lanes.every(l => l >= 2)).length; assert.ok(mine >= 8 && yours >= 8 && Math.abs(mine - yours) <= Math.max(8, inChorus.length * 0.45), `balanced: ${mine} vs ${yours}`);
});

test('The band plays every drum hit the chart does not hold: the groove is always complete and a missed hit is heard as a gap', () => {
  for (const players of [1, 2]) {
    const identity = Ident.get('drums'), { notes, phases } = play('drums', players, 0, 120), to = phases.at(-2).nextStageAt;
    const all = Sound.identityEvents({ identity, from: 0, to, seed: 5, phases, notes, heat: 0 }), band = all.filter(e => e.drum && /^d:/.test(e.layer));
    assert.equal(new Set(all.map(e => e.id)).size, all.length, 'unique ids'); assert.ok(band.length > 80, `band drums ${band.length}`);
    for (const e of band) assert.ok(Songs.KIT_DRUMS.has(e.drum) || e.fx, e.drum);
    if (players === 1) { assert.ok(band.some(e => e.drum === 'kick') && band.some(e => e.drum === 'hihat'), 'with one player the band keeps the kick and the hi-hat'); }
    else assert.ok(band.some(e => e.drum === 'open-hat') && band.some(e => e.drum === 'hihat'), 'with two players the band still decorates');
    // never doubles a chart note: no band hit of a lane the player has at that moment
    for (const n of notes.filter(x => x.gesture !== 'pair' && x.at < to)) for (const lane of n.lanes) assert.ok(!band.some(e => e.drum === LANE_DRUM[lane] && Math.abs(e.at - n.at) < 60), `${n.id}: the ${LANE_DRUM[lane]} is the player's`);
    // both bass drums leave room for the scored combined stroke
    for (const n of notes.filter(x => x.gesture === 'pair' && x.at < to)) assert.ok(!band.some(e => ['kick','deep-kick'].includes(e.drum) && Math.abs(e.at - n.at) < 60), `${n.id}: the combined bass drum belongs to the player`);
    const split = [...Sound.identityEvents({ identity, from: 0, to: 9001, seed: 5, phases, notes }), ...Sound.identityEvents({ identity, from: 9001, to, seed: 5, phases, notes })];
    assert.deepEqual(split.map(e => e.id).sort(), all.map(e => e.id).sort(), 'window boundaries lose and repeat nothing');
    assert.ok(all.some(e => e.layer.startsWith('b:')) && all.some(e => e.layer.startsWith('comp')) && all.some(e => e.layer === 'hook'), 'the syncopated bass, chord accents and lead answer the percussion');
  }
  // The bridge is a solo: the band drops back so the player's drums carry it (the stage runs its last chorus and then the bridge).
  const identity = Ident.get('drums'), { notes, phases } = play('drums', 2, 0, 260), phase = phases.find(p => Songs.cellAt(drums, (p.cell0 || 0) + 1).cell.m === 'bridge' && p.totalBeats >= 32); assert.ok(phase, 'the song reaches its bridge');
  const half = phase.stageStartMs + 16 * phase.beatMs, loudness = (from, to) => Sound.identityEvents({ identity, from, to, seed: 5, phases: [phase], notes }).filter(e => e.drum && /^d:/.test(e.layer)).reduce((sum, e) => sum + e.velocity, 0);
  assert.ok(loudness(half, phase.nextStageAt) < loudness(phase.stageStartMs, half) * 0.6, 'the solo is quieter than the chorus before it');
});

test('The combined stroke plays one deep kick and the individual strokes play their lane instruments', () => {
  const identity = Ident.get('drums'), { notes, phases } = play('drums', 2, 0, 150), phase = phases[3];
  for (const n of notes.filter(x => x.at >= phase.stageStartMs && x.at < phase.nextStageAt).slice(0, 40)) {
    const r = Songs.hitEvents({ identity, note: n, phase, grade: 'perfect', combo: 12 }); assert.equal(r.notes.length, 0); assert.ok(r.drums.length >= 1);
    if (n.gesture === 'pair') { assert.deepEqual(r.drums.map(d => [d.drum, d.lane]), [['deep-kick', -1]]); } else assert.deepEqual(r.drums.map(d => d.drum), n.lanes.map(l => LANE_DRUM[l]));
    for (const d of r.drums) assert.ok(d.velocity > 0 && d.velocity <= 1);
  }
  // Through the real audio class: the lane's drum sounds at once and nothing melodic is started.
  const a = new Media.Audio(); a.context = { state: 'running', currentTime: 10 }; a.identity = identity; a.kitId = identity.sound.kit; a.players = 2; const heard = [], voices = [];
  a.drum = (kind, at, vel, bus, lane) => heard.push({ kind, at, vel, lane }); a.fx = () => {}; a.musicalVoice = ev => voices.push(ev); a.pushVisual = () => {}; a.effects = new Map(); a.openTone = null;
  const note = notes.find(n => n.stage === phase.stage && n.gesture !== 'pair' && n.lanes.length === 1 && n.lanes[0] === 2);
  a.hitFX({ lanes: note.lanes, gesture: note.gesture, grade: 'perfect', combo: 3, noteAtMs: note.at, gameTimeMs: note.at, songNote: note, songPhase: phase, edition: 'drums', phaseStartMs: phase.stageStartMs, stage: phase.stage, bpm: phase.bpm });
  assert.deepEqual(heard.map(h => [h.kind, h.lane]), [['kick', 2]]); assert.ok(heard[0].vel >= 0.65, 'the player\'s drum leads the band'); assert.equal(voices.length, 0);
  // A combined hit stays clean and centered, including at score milestones and on custom charts.
  const pair = notes.find(n => n.gesture === 'pair');
  heard.length = 0;
  a.hitFX({ lanes: pair.lanes, gesture: 'pair', grade: 'perfect', combo: 8, noteAtMs: pair.at, gameTimeMs: pair.at - 42 });
  a.milestone({ combo: 8 });
  assert.deepEqual(heard.map(h => [h.kind, h.lane]), [['deep-kick', null]]);
  assert.ok(Math.abs(heard[0].at - 10.042) < 1e-5, 'a close early hit lands on the same grid beat');
  assert.equal(voices.length, 0);
});

test('Topo Loco is a pitched song on the hop template: each hole a xylophone bar', () => {
  const song = Songs.SONGS.mole, identity = Ident.get('mole'); assert.equal(song.tpl, 'hop'); assert.ok(Songs.TEMPLATES.hop);
  assert.deepEqual(song.voices[1], ['marimba', 'xylo']); assert.deepEqual(song.voices[2], ['tuba', 'marimba', 'xylo', 'glock']);
  for (const v of [...song.voices[1], ...song.voices[2], 'calliope', 'glock', 'bass']) assert.ok(Voices.patch('fair', v), `fair bank has ${v}`);
  for (const name of Object.keys(identity.sound.sfx)) assert.ok(Sound.recipeFor('fair', identity.sound.sfx[name]), `fair kit has ${identity.sound.sfx[name]}`);
  for (const players of [1, 2]) { const { notes, phases } = play('mole', players, 0, 150); assert.ok(notes.length > 60 && phases.every(p => p.song === 'mole'));
    assert.ok(notes.every(n => n.gesture === 'pair' || (n.p?.length && n.p.every(x => x[1] < players * 2))), 'every mole carries its pitch'); }
});

test('Classic plays its own songs, in two songbook voices, and keeps the random partitura as an option', () => {
  for (const [id, players, root, scale] of [['classic1', 1, 9, 'minor'], ['classic2', 2, 2, 'dorian']]) {
    const identity = Ident.get(id), song = Songs.SONGS[id]; assert.equal(Songs.songOf(identity), song); assert.equal(identity.score.mode, 'full'); assert.equal(identity.score.rootSemi, root); assert.equal(song.scale, scale);
    assert.equal(Ident.resolve({ edition: 'classic', players }), identity); assert.notEqual(Ident.resolve({ edition: 'classic', players, songs: false }), identity);
    assert.deepEqual(Songs.categoryExtras({ edition: 'classic', players }), { edition: 'classic', songs: Songs.VERSION }); assert.deepEqual(Songs.categoryExtras({ edition: 'classic', players, songs: false }), {});
    for (const v of [...song.voices[1], ...song.voices[2]]) assert.ok(Voices.patch(identity.sound.voices, v), `${id}: ${v}`);
  }
  assert.equal(Palm.normalizeSettings({}).songs, true); assert.equal(Palm.normalizeSettings({ songs: false }).songs, false);
});

test('The worlds module paints every object, prop and move for both versions without failing', () => {
  const c = canvas();
  for (const edition of Worlds.EDITIONS) {
    for (const lane of [0, 1, 2, 3]) for (const col of ['#ffd45c', '#ff3b4e', '#49dda5', '#e5edff']) for (const extra of [{}, { splitColor: '#ff3b4e' }, { squish: 0.5 }, { pop: 0 }, { pop: 0.2 }, { pop: 0.5 }, { pop: 1 }]) Worlds.unit(edition, c, 50, 42, 4, col, { edition, lane, compact: true, ...extra });
    Worlds.scenery(edition, c, { w: 1280, h: 720, u: 1.4, left: 60, right: 1220, center: 300, beltH: 200, floorTop: 460, hit: 700, playing: true }); Worlds.scenery(edition, c, { w: 520, h: 300, u: 0.6, left: 30, right: 490, center: 130, beltH: 90, floorTop: 200, hit: 280, playing: false });
    Worlds.cleat(edition, c, 24, 40); Worlds.hood(edition, c, { left: 60, u: 1.2, hoodY: 190, hoodW: 34, hoodH: 220, sway: 5 });
    Worlds.piston(edition, c, { x: 700, headY: 60, bodyW: 32, bodyH: 70, ext: 40, tipY: 180, shoeW: 40, shoeH: 12, armColor: '#ffd45c', ledOn: true, u: 1.2, stroke: 0.5 });
    for (const xs of [[80, 180], [40, 100, 160, 220]]) Worlds.previewProps(edition, c, { w: 260, h: 140, u: 1, objY: 55, xs, hits: xs.map((_, i) => i % 2 === 0) });
    for (const key of ['bg', 'belt', 'chassis', 'support', 'divider', 'bridge', 'scanner', 'wall', 'previewBg', 'previewBelt', 'header', 'badge']) assert.ok(Worlds.TABLES[edition][key], `${edition}.${key}`);
    for (const lane of [0, 1, 2, 3]) for (const info of [{ n: 2, combined: false }, { n: 4, combined: false }, { n: 4, combined: true }]) assert.equal(Art.bin(edition, c, 150, 90, 1.2, '#ffd45c', lane, info), true);
  }
  for (const id of ['classic1', 'classic2']) assert.equal(Art.bin(id, c, 150, 90, 1.2, '#ffd45c', 0, { n: 2, combined: false }), true, `${id} bin`);
  for (const action of ['sticks', 'mallet']) { assert.ok(FX.ACTIONS[action] && FX.FLIGHT[action] > 50, action);
    for (const ok of [true, false]) for (const age of [0, 40, 80, 140, 400, 900]) FX.ACTIONS[action](c, { u: 1.2, pal: { accent: '#ff9a2e', accent2: '#8b6cff' }, boxSize: 60, time: age, notes: [], fx: {}, cfg: { colors: ['#f5d342', '#ff5a6e', '#49dda5', '#eef4f8'] } }, { at: 0, lane: 1 }, { A: [200, 400], T: [500, 250], age, F: FX.FLIGHT[action], ok, held: false, upAge: -1, u: 1.2, note: null, part: null, col: '#ff5a6e' }); }
  for (const name of ['stage', 'garden']) assert.ok(FX.AMBIENT[name], name);
});

test('Recreativo offers Drum Session and Topo Loco with a one-player and a two-player card', () => {
  for (const [edition, label] of [['drums', 'Drum Session'], ['mole', 'Topo Loco']]) {
    const preset = Arcade.PALM_EDITIONS[edition]; assert.deepEqual(preset.players, [1, 2]); assert.ok(preset.variants[1].name.includes('1 jugador') && preset.variants[2].name.includes('2 jugadores')); assert.ok(preset.variants[1].name.startsWith(label));
    for (const players of [1, 2]) {
      const starter = Arcade.make(players === 2 ? `palmbeat-${edition}-2p` : `palmbeat-${edition}`), cfg = starter.recreation.palmBeat;
      assert.equal(cfg.edition, edition); assert.equal(cfg.players, players); assert.equal(starter.rungs.length, 0, 'the public starter has an empty Ladder'); assert.equal(starter.nombre, preset.variants[players].name);
      assert.equal(starter.plant.filter(o => o.type === 'cylinder').length, 4, 'the plant keeps its four pistons');
    }
  }
  assert.deepEqual(Arcade.PALM_EDITIONS.spiderman.players, undefined, 'the older editions keep their single card');
  const ui = fs.readFileSync(path.join(__dirname, '../public/arcade-ui.js'), 'utf8'); assert.match(ui, /-2p/); assert.match(ui, /data-players/);
});

test('The finished games include Drum Session in one and two players (the retired belt-based Topo Loco has none; the standalone Topo Loco has its own file)', () => {
  const Owner = require('../scripts/palm-beat-owner.cjs'); assert.ok(Owner.GAMES.some(g => g.edition === 'drums')); assert.ok(!Owner.GAMES.some(g => g.edition === 'mole'), 'the retired edition has no finished game'); assert.ok(Owner.FINISHED.some(f => f.topo));
  for (const entry of Owner.FINISHED.filter(f => ['drums'].includes(f.edition))) { const project = Owner.buildFinishedGame(entry), run = Owner.playPerfect(project, entry.players, 100);
    assert.equal(run.state, 'playing', entry.file); assert.equal(run.misses, 0, entry.file); assert.ok(run.hits >= 25, `${entry.file}: ${run.hits} hits`); assert.equal(run.lanes.length, entry.players * 2, `${entry.file} sorts every colour`); }
});
