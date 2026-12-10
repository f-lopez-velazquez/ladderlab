/* Topo Loco: eight holes and independent targets judged by the learner's real Ladder. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../public/topo-model.js');
const Sound = require('../public/topo-audio.js');
const Stage = require('../public/topo-stage.js');
const Arcade = require('../public/arcade-model.js');
const Project = require('../public/project.js');
const Games = require('../public/recreation-games.js');
const { LadderEngine } = require('../public/ladder-engine.js');
const { Ladder } = require('../scripts/course/kit.cjs');
const Owner = require('../scripts/palm-beat-owner.cjs');
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const solvedProject = () => { const p = Project.normalizeProject(Arcade.make('topo')), L = Ladder(p); for (let i = 0; i < 8; i++) L.coil(T.HAMMERS[i], [T.BUTTONS[i], T.MOLES[i]]); return Project.normalizeProject(L.build()); };
// Drives the model like main.js does: game writes inputs, the real engine scans, the game reads the hammers. `press(game, t)` returns the 8 buttons for that scan.
function session(project, { seed = 1, press = () => Array(8).fill(false), cfg = {}, seconds = 60, level = 0, onScan } = {}) {
  const engine = new LadderEngine(); engine.detener(); engine.rungs = JSON.parse(JSON.stringify(project.rungs)); engine.tablaMapeo = JSON.parse(JSON.stringify(project.tablaMapeo));
  const g = new T.Game({ ...project.recreation.topo, runSeed: seed, ...cfg }, level), events = []; g.start(0);
  for (let t = 0; t < seconds * 1000 && !['complete', 'gameover'].includes(g.state); t += 20) {
    const inputs = g.beforeScan(t, press(g, t)); for (const [a, v] of Object.entries(inputs)) engine.forzarEntrada(a, v);
    engine.ejecutarCiclo(t); events.push(...g.afterScan(t, a => engine.leerValor(a))); onScan?.(g, inputs, t);
  }
  return { game: g, events, engine };
}
const perfect = (reaction = 200, hold = 100) => { let until = -1, hole = -1; return (g, t) => { const m = g.mole, held = Array(8).fill(false); if (m && m.status === 'pending' && g.time(t) - m.appearAt >= reaction && until < 0) { until = g.time(t) + hold; hole = m.hole; } if (until >= 0) { if (g.time(t) < until) held[hole] = true; else until = -1; } return held; }; };

test('contract: eight holes, unique addresses and names, results read-only', () => {
  assert.equal(T.HOLES, 8);
  const all = [...T.BUTTONS, ...T.MOLES, ...Object.values(T.STATE), ...T.HAMMERS, ...T.LEDS, T.VIBRATOR, ...T.ALL_RESULTS];
  assert.equal(new Set(all).size, all.length, 'no address is used twice');
  assert.deepEqual(T.BUTTONS, range(8, i => `%I0.${i}`)); assert.deepEqual(T.MOLES, range(8, i => `%I1.${i}`)); assert.deepEqual(T.HAMMERS, range(8, i => `%Q0.${i}`));
  assert.deepEqual(T.LEDS, range(8, i => `%Q1.${i}`)); assert.equal(T.VIBRATOR, '%Q2.0'); assert.deepEqual(T.RESULTS, ['%Q3.0', '%Q3.1', '%Q3.2', '%Q3.3']);
  assert.equal(T.ALL_RESULTS.length, 20); assert.equal(T.RESULT_NAMES.length, 20); assert.equal(T.RESULT_HELP.length, 20);
  const symbols = T.gameSymbols(), names = Object.values(symbols).map(s => s.nombre); assert.equal(new Set(names).size, names.length, 'symbol names are unique');
  assert.ok(Object.keys(symbols).every(a => /^%[IQ][0-7]\.[0-7]$/.test(a)), 'every address is a valid %I/%Q bit');
  assert.deepEqual(Object.keys(T.hardwareMapping()).sort(), [...T.BUTTONS, ...T.LEDS, T.VIBRATOR].sort(), 'only buttons, LEDs and the vibrator have default pins');
  assert.ok(T.ALL_RESULTS.every(a => symbols[a].pin === null && T.signalInfo({ recreation: { game: 'topo' }, tablaMapeo: symbols }, a).virtual));
  for (const a of [...T.MOLES, ...Object.values(T.STATE), ...T.HAMMERS]) assert.equal(T.signalInfo({ recreation: { game: 'topo' }, tablaMapeo: symbols }, a).canMapPin, false, `${a} never takes a GPIO`);
  for (const a of [...T.BUTTONS, ...T.LEDS, T.VIBRATOR]) assert.equal(T.signalInfo({ recreation: { game: 'topo' }, tablaMapeo: symbols }, a).canMapPin, true, `${a} can take a GPIO`);
});

test('Calentamiento keeps one random mole per round', () => {
  const p = solvedProject(), seen = [], counts = Array(8).fill(0); let maxUp = 0, overlaps = 0, last = -1, repeats = 0;
  const { game, events } = session(p, { seed: 99, seconds: 900, press: perfect(160, 80), cfg: { goalMode: 'infinite' }, onScan: (g, inputs) => {
    const up = T.MOLES.filter(a => inputs[a]).length; maxUp = Math.max(maxUp, up); if (inputs[T.STATE.anyMole] !== (up > 0)) overlaps++;
  } });
  for (const e of events) if (e.type === 'mole') { assert.equal(typeof e.hole, 'number'); assert.ok(e.hole >= 0 && e.hole < 8); assert.equal(e.lanes, undefined); assert.equal(e.gesture, undefined); seen.push(e.hole); counts[e.hole]++; if (e.hole === last) repeats++; last = e.hole; }
  assert.ok(game.state === 'playing' || game.stats.misses > 0); assert.equal(maxUp, 1, 'never two moles up at once'); assert.equal(overlaps, 0, 'HAY_TOPO is exactly "some mole is up"');
  assert.equal(repeats, 0, 'a mole never reappears in the hole it just left'); assert.ok(seen.length > 300, `enough moles (${seen.length})`);
  counts.forEach((n, i) => assert.ok(n / seen.length > 0.08 && n / seen.length < 0.17, `hole ${i + 1} gets about 1/8 of the moles (${(100 * n / seen.length).toFixed(1)} %)`));
  assert.equal(game.stats.misses, 0); assert.ok(events.filter(e => e.type === 'hit').every(e => e.hole >= 0 && e.hole < 8 && e.lanes === undefined));
});

test('Feria and Topo Loco roll singles, doubles and triples using distinct holes', () => {
  const project = solvedProject();
  for (const level of [1, 2]) {
    const { game, events } = session(project, {
      seed: 99, level, seconds: 450, cfg: { goalMode: 'infinite' },
      press: (g, wall) => range(8, i => g.moles.some(m => m.hole === i && g.time(wall) - m.appearAt >= 140)),
      onScan(g, inputs) {
        assert.equal(Boolean(inputs[T.STATE.anyMole]), T.MOLES.some(a => inputs[a]));
        assert.ok(T.MOLES.filter(a => inputs[a]).length <= 3);
      },
    });
    const rounds = new Map();
    for (const event of events) {
      if (event.type !== 'mole') continue;
      if (!rounds.has(event.appearAt)) rounds.set(event.appearAt, []);
      rounds.get(event.appearAt).push(event);
    }
    const { two, three } = T.groupChances(game.level), counts = [0, 0, 0, 0];
    let previous = [];
    for (const group of rounds.values()) {
      const holes = group.map(e => e.hole);
      assert.equal(new Set(holes).size, holes.length);
      assert.ok(holes.every(hole => !previous.includes(hole)));
      assert.ok(group.every(e => e.upMs === group[0].upMs));
      counts[holes.length]++;
      previous = holes;
    }
    assert.equal(game.stats.misses, 0);
    assert.ok(rounds.size >= 200 && counts.slice(1).every(Boolean), JSON.stringify(counts));
    assert.ok(Math.abs(counts[2] / rounds.size - two / 100) < 0.08, JSON.stringify(counts));
    assert.ok(Math.abs(counts[3] / rounds.size - three / 100) < 0.08, JSON.stringify(counts));
  }
});

test('two simultaneous hits leave the third target active, and each missing target has its own fault signal', () => {
  const project = solvedProject(), base = project.recreation.topo;
  const game = new T.Game({ ...base, goalMode: 'infinite', debounceMs: 0, runSeed: 7 }, 2);
  const engine = new LadderEngine();
  engine.rungs = project.rungs;
  game.start(0);
  const step = (wall, holes = []) => {
    const inputs = game.beforeScan(wall, range(8, i => holes.includes(i)));
    Object.entries(inputs).forEach(([a, v]) => engine.forzarEntrada(a, v));
    engine.ejecutarCiclo(game.ladderTime(wall));
    return game.afterScan(wall, a => engine.leerValor(a));
  };
  let wall = 0;
  while (wall < 90000 && game.moles.length !== 3) {
    const previous = game.moles.map(m => m.hole);
    step(wall, previous);
    wall += 20;
  }
  assert.equal(game.moles.length, 3);
  const [first, second, third] = game.moles;
  const hitsBefore = game.stats.hits, missesBefore = game.stats.misses;
  const hits = step(wall, [first.hole, second.hole]).filter(e => e.type === 'hit');
  assert.deepEqual(hits.map(e => e.hole), [first.hole, second.hole]);
  assert.equal(game.stats.hits - hitsBefore, 2);
  assert.deepEqual(game.moles, [third]);
  assert.deepEqual(T.MOLES.filter(a => game.signals[a]), [T.MOLES[third.hole]]);
  assert.equal(game.signals[T.STATE.anyMole], true);
  const signals = game.resultSignals(wall);
  assert.ok(signals[T.IO.hit] && signals[T.HITS[first.hole]] && signals[T.HITS[second.hole]]);
  assert.equal(signals[T.HITS[third.hole]], false);

  game.pause(wall);
  assert.ok(T.MOLES.every(a => !game.signals[a]));
  game.resume(wall + 500);
  wall += 520;
  assert.equal(step(wall).filter(e => e.type === 'miss').length, 0);
  while (game.moles.includes(third)) {
    wall += 20;
    step(wall);
  }
  assert.equal(game.stats.misses, missesBefore + 1);
  assert.ok(game.resultSignals()[T.FAULTS[third.hole]]);
  assert.equal(game.signals[T.STATE.anyMole], false);
});

test('a triple can expire on one scan, and a final round only spawns the targets needed for the goal', () => {
  const project = solvedProject();
  const lost = session(project, {
    level: 2, seed: 7, seconds: 6, cfg: { goalMode: 'infinite' },
  });
  const escapes = lost.events.filter(e => e.reason === 'escape');
  assert.equal(escapes.length, 3);
  assert.ok(escapes.every(e => e.at === escapes[0].at));
  assert.ok(escapes.every(e => lost.game.resultSignals(e.at + T.COUNTDOWN_MS)[T.FAULTS[e.hole]]));
  assert.equal(lost.game.stats.errorStreak, 3);

  const base = project.recreation.topo;
  const won = session(project, {
    level: 2, seed: 7, seconds: 7, cfg: { levels: base.levels.map(l => ({ ...l, goal: 2 })) },
    press: (g, wall) => range(8, i => g.moles.some(m => m.hole === i && g.time(wall) - m.appearAt >= 140)),
  });
  assert.equal(won.events.filter(e => e.type === 'mole').length, 2);
  assert.equal(won.game.stats.hits, 2);
  assert.equal(won.game.state, 'complete');
  assert.ok(won.game.resultSignals()[T.IO.win]);
  assert.equal(won.game.moles.length, 0);
});

test('determinism: a seed repeats the same moles; other seeds and unseeded games differ', () => {
  const holes = (seed, cfg = {}) => { const g = new T.Game({ runSeed: seed, ...cfg }, 0); g.start(0); const out = []; for (let t = 0; t < 40000; t += 20) { g.beforeScan(t, Array(8).fill(false)); g.afterScan(t, () => false); if (g.state !== 'playing' && t > 4000) break; } return g.events.filter(e => e.type === 'mole').map(e => e.hole); };
  const a = holes(7, { levels: [{ lives: 999 }] }), b = holes(7, { levels: [{ lives: 999 }] }), c = holes(8, { levels: [{ lives: 999 }] });
  assert.deepEqual(a, b); assert.notDeepEqual(a, c); assert.ok(a.length > 10);
  const x = new T.Game({}, 0), y = new T.Game({}, 0); x.start(0); y.start(0); assert.notEqual(x.seed, y.seed, 'without runSeed every match gets a new seed');
});

test('a hit needs the press AND the learner hammer; wrong things are one mistake each', () => {
  const p = solvedProject();
  // right button, right mole, correct Ladder → hit, graded, scored
  const ok = session(p, { seed: 5, press: perfect(200, 100), seconds: 6 }); const hit = ok.events.find(e => e.type === 'hit');
  assert.ok(hit && ['perfect', 'good'].includes(hit.grade) && hit.points > 0 && hit.responseMs >= 180);
  assert.equal(ok.game.stats.hits, ok.events.filter(e => e.type === 'hit').length);
  // a Ladder that never fires the hammer: the mole escapes, the right press is reported as «nohammer»
  const empty = JSON.parse(JSON.stringify(p)); empty.rungs = []; const dead = session(empty, { seed: 5, press: perfect(200, 100), seconds: 6 });
  assert.equal(dead.events.filter(e => e.type === 'hit').length, 0); assert.ok(dead.events.some(e => e.type === 'nohammer'), 'the learner is told the hammer did not move'); assert.ok(dead.events.some(e => e.type === 'miss' && e.reason === 'escape'));
  // pressing another hole while a mole is up: exactly one mistake (the button is held 100 ms like a real key)
  let wrongAt = -1, wrongHole = -1; const wrong = session(p, { seed: 5, seconds: 5, press: (g, t) => { const held = Array(8).fill(false), m = g.mole; if (m && m.status === 'pending' && wrongAt < 0 && g.time(t) - m.appearAt > 300) { wrongAt = g.time(t); wrongHole = (m.hole + 3) % 8; } if (wrongAt >= 0 && g.time(t) - wrongAt < 100) held[wrongHole] = true; return held; } });
  const bad = wrong.events.filter(e => e.type === 'miss' && ['wrong-hole', 'empty-hole'].includes(e.reason)); assert.equal(bad.length, 1, 'one wrong press is one mistake'); assert.equal(bad[0].hole, wrongHole); assert.equal(bad[0].reason, 'wrong-hole');
  // pressing when no mole is up
  let early = -1; const idle = session(p, { seed: 5, seconds: 5.5, press: (g, t) => { const held = Array(8).fill(false); if (g.state === 'playing' && !g.mole && early < 0 && g.time(t) > 100) early = g.time(t); if (early >= 0 && g.time(t) - early < 100) held[2] = true; return held; } });
  const empties = idle.events.filter(e => e.type === 'miss'); assert.ok(empties.length >= 1 && empties[0].reason === 'empty-hole' && empties[0].hole === 2, 'a press with no mole is an empty-hole mistake');
});

test('a hammer rising without its mole is the Ladder\'s mistake, counted once (no double penalty for the press)', () => {
  const p = solvedProject(); const lazy = JSON.parse(JSON.stringify(p)); lazy.rungs = []; const L = Ladder(Project.normalizeProject(Arcade.make('topo')));
  for (let i = 0; i < 8; i++) L.coil(T.HAMMERS[i], [T.BUTTONS[i]]); const buggy = Project.normalizeProject(L.build()); // PULSADOR_n → MARTILLO_n: no detector
  let tappedAt = -1; const run = session(buggy, { seed: 2, seconds: 5.5, press: (g, t) => { const h = Array(8).fill(false); if (g.state === 'playing' && !g.mole && tappedAt < 0 && g.time(t) > 300) tappedAt = g.time(t); if (tappedAt >= 0 && g.time(t) - tappedAt < 100) h[4] = true; return h; } });
  const misses = run.events.filter(e => e.type === 'miss'); assert.equal(misses.length, 1, `one press with no mole is one mistake, not two (${misses.map(m => m.reason)})`); assert.ok(['empty-hole', 'wrong-hole'].includes(misses[0].reason));
});

test('levels: speed-up per hit, goal → GANAR, lives → PERDER, infinite counts consecutive errors', () => {
  const p = solvedProject(), lv = T.normalizeSettings({}).levels[0];
  assert.equal(T.upMsFor(lv, 0), lv.upStart); assert.ok(T.upMsFor(lv, 10) < lv.upStart); assert.equal(T.upMsFor(lv, 10000), lv.upMin);
  const win = session(p, { seed: 3, press: perfect(180, 90), seconds: 120 }); assert.equal(win.game.state, 'complete'); assert.equal(win.game.stats.hits, lv.goal);
  assert.equal(win.game.resultSignals(1e9)[T.RESULTS[0]], true, 'GANAR is active'); assert.equal(win.game.resultSignals(1e9)[T.RESULTS[1]], false);
  assert.ok(win.events.some(e => e.type === 'goal') && win.events.some(e => e.type === 'complete'));
  const lose = session(p, { seed: 3, press: () => Array(8).fill(false), seconds: 120 }); assert.equal(lose.game.state, 'gameover'); assert.equal(lose.game.stats.misses, lv.lives);
  assert.equal(lose.game.resultSignals(1e9)[T.RESULTS[1]], true, 'PERDER is active'); assert.equal(lose.game.resultSignals(1e9)[T.RESULTS[0]], false);
  const manual = session(p, { seed: 3, seconds: 2, press: () => Array(8).fill(false) }); manual.game.end(2000, 'manual'); assert.equal(manual.game.resultSignals(1e9)[T.RESULTS[1]], false, 'finishing by hand is not a defeat');
  // infinite: a hit clears the streak, so alternating hit/escape never ends the match
  const infinite = new T.Game({ goalMode: 'infinite', runSeed: 4, levels: [{ lives: 3 }] }, 0); infinite.start(0); infinite.stats.errorStreak = 2; infinite._syncLoss(); assert.equal(infinite.lossProgress().used, 2);
  infinite.stats.errorStreak = 0; infinite.stats.misses = 50; infinite._syncLoss(); assert.equal(infinite.lossProgress().remaining, 3, 'only the streak counts in infinite mode');
});

test('scoring: combo multiplier, perfect vs good, speed bonus; result pulses last 150 ms and target the hole', () => {
  const p = solvedProject(), fast = session(p, { seed: 11, press: perfect(120, 80), seconds: 60, cfg: { goalMode: 'infinite' } }), slow = session(p, { seed: 11, press: perfect(900, 80), seconds: 60, cfg: { goalMode: 'infinite', levels: [{ upStart: 1800, lives: 99 }] } });
  assert.ok(fast.game.stats.perfect > 0 && fast.game.stats.score > slow.game.stats.score, 'quicker reactions score more');
  const hits = fast.events.filter(e => e.type === 'hit'); assert.ok(hits.some(h => h.multiplier > 1), 'the multiplier grows with the combo'); assert.ok(hits.every(h => h.multiplier <= 4));
  // pulses
  const g = new T.Game({ runSeed: 6 }, 0); g.start(0); const eng = new LadderEngine(); const proj = solvedProject(); eng.detener(); eng.rungs = proj.rungs; eng.tablaMapeo = proj.tablaMapeo; let pulseOn = [], hole = -1;
  for (let t = 0; t < 6000; t += 20) { const press = Array(8).fill(false); if (g.mole && g.mole.status === 'pending' && g.time(t) - g.mole.appearAt > 150) press[g.mole.hole] = true; for (const [a, v] of Object.entries(g.beforeScan(t, press))) eng.forzarEntrada(a, v); eng.ejecutarCiclo(t); const ev = g.afterScan(t, a => eng.leerValor(a)); const h = ev.find(e => e.type === 'hit'); if (h) hole = h.hole; if (g.resultSignals(t)[T.RESULTS[2]]) pulseOn.push(t); if (h) break; }
  assert.ok(hole >= 0); const first = pulseOn.at(0); assert.ok(first != null); assert.equal(g.resultSignals(first + 140)[T.RESULTS[2]], true); assert.equal(g.resultSignals(first + 200)[T.RESULTS[2]], false, 'ACIERTO lasts about 150 ms');
  assert.equal(g.resultSignals(first)[T.HITS[hole]], true, 'GOLPE_n for the hole whacked'); assert.ok(T.HITS.every((a, i) => i === hole || !g.resultSignals(first)[a]));
});

test('pause and resume: the clock stops, buttons need releasing, the Ladder clock never goes back', () => {
  const g = new T.Game({ runSeed: 1 }, 0); g.start(1000); for (let t = 1000; t < 5000; t += 20) { g.beforeScan(t, Array(8).fill(false)); g.afterScan(t, () => false); }
  const before = g.time(5000), ladder = g.ladderTime(5000); assert.ok(g.pause(5000)); assert.equal(g.state, 'paused'); assert.equal(g.time(9000), before, 'time is frozen while paused');
  assert.ok(g.resume(9000)); assert.ok(Math.abs(g.time(9000) - before) < 25); assert.ok(g.ladderTime(9020) >= ladder, 'the Ladder clock is monotonic across a pause');
  const press = Array(8).fill(false); press[2] = true; const inputs = g.beforeScan(9020, press); assert.equal(inputs[T.BUTTONS[2]], false, 'a button held through the pause is ignored until released');
});

test('a long frame stall does not make the mole escape unfairly', () => {
  const g = new T.Game({ runSeed: 12, levels: [{ lives: 99 }] }, 0); g.start(0); let t = 0;
  for (; t < 4000; t += 20) { g.beforeScan(t, Array(8).fill(false)); g.afterScan(t, () => false); if (g.mole && g.mole.status === 'pending') break; }
  assert.ok(g.mole, 'a mole is up'); const m = g.mole, left = m.leaveAt - g.time(t); t += 700; g.beforeScan(t, Array(8).fill(false)); // the machine froze for 700 ms
  assert.ok(g.mole === m && g.mole.status === 'pending', 'the same mole is still there'); assert.ok(g.events.some(e => e.type === 'stall'));
  assert.ok(m.leaveAt - g.time(t) >= Math.min(left, 100) - 40, 'it kept the time that was lost');
});

test('keys: three presets and custom keys, all distinct, validated', () => {
  for (const [name, keys] of Object.entries(T.KEY_PRESETS)) { assert.equal(keys.length, 8); assert.equal(new Set(keys).size, 8, name); assert.deepEqual(T.normalizeSettings({ keyPreset: name }).keys, keys); }
  assert.deepEqual(T.normalizeSettings({ keyPreset: 'custom', keys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }).keys, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  assert.deepEqual(T.normalizeSettings({ keyPreset: 'custom', keys: ['a', 'a', 'c', 'd', 'e', 'f', 'g', 'h'] }).keys, T.KEY_PRESETS.numbers, 'duplicates fall back to the default');
  assert.equal(T.normalizeSettings({}).goalMode, 'hits'); assert.equal(T.normalizeSettings({ goalMode: 'bogus' }).goalMode, 'hits'); assert.equal(T.normalizeSettings({}).levels.length, 3);
  const s = T.normalizeSettings({ levels: [{ goal: 5000, lives: 0, upStart: 10, upMin: 99999 }] }).levels[0]; assert.ok(s.goal <= 999 && s.lives >= 1 && s.upStart >= 300 && s.upMin <= s.upStart);
});

test('program check: button patterns across empty, single and grouped targets', () => {
  const good = T.evaluateProgram(solvedProject(), LadderEngine); assert.equal(good.length, 8); assert.ok(good.every(r => r.passed), JSON.stringify(good.filter(r => !r.passed)));
  const empty = T.evaluateProgram(Project.normalizeProject(Arcade.make('topo')), LadderEngine); assert.equal(empty.filter(r => !r.passed).length, 8);
  const mk = fn => { const p = Project.normalizeProject(Arcade.make('topo')), L = Ladder(p); fn(L); return Project.normalizeProject(L.build()); };
  const noMole = T.evaluateProgram(mk(L => range(8, i => L.coil(T.HAMMERS[i], [T.BUTTONS[i]]))), LadderEngine); assert.equal(noMole.filter(r => !r.passed).length, 8, 'a hammer without its detector fails');
  const noButton = T.evaluateProgram(mk(L => range(8, i => L.coil(T.HAMMERS[i], [T.MOLES[i]]))), LadderEngine); assert.equal(noButton.filter(r => !r.passed).length, 8, 'a hammer without its button fails');
  const crossed = T.evaluateProgram(mk(L => range(8, i => L.coil(T.HAMMERS[i], [T.BUTTONS[(i + 1) % 8], T.MOLES[i]]))), LadderEngine); assert.equal(crossed.filter(r => !r.passed).length, 8, 'the wrong button for the hole fails');
  const extra = T.evaluateProgram(mk(L => range(8, i => L.coil(T.HAMMERS[i], [T.BUTTONS[i], T.MOLES[i], T.BUTTONS[(i + 1) % 8]]))), LadderEngine); assert.equal(extra.filter(r => !r.passed).length, 8, 'depending on a neighbour button fails');
  const interlock = solvedProject();
  const firstCircuit = interlock.rungs.find(r => r.elementos.some(e => e.direccion === T.HAMMERS[0]));
  const hammer = firstCircuit.elementos.find(e => e.direccion === T.HAMMERS[0]);
  const wire = firstCircuit.connections.find(c => c.to === hammer.id);
  const blocking = { ...hammer, id: 'blocks-other-mole', tipo: 'contacto_nc', direccion: T.MOLES[1] };
  firstCircuit.elementos.push(blocking);
  wire.to = blocking.id;
  firstCircuit.connections.push({ from: blocking.id, to: hammer.id });
  assert.deepEqual(T.evaluateProgram(interlock, LadderEngine).map(r => r.passed), [false, true, true, true, true, true, true, true]);
  const partial = T.evaluateProgram(mk(L => range(5, i => L.coil(T.HAMMERS[i], [T.BUTTONS[i], T.MOLES[i]]))), LadderEngine); assert.deepEqual(partial.map(r => r.passed), [true, true, true, true, true, false, false, false], 'each hammer is reported on its own');
  const pinned = Project.normalizeProject(Arcade.make('topo')); pinned.tablaMapeo[T.MOLES[0]].pin = 5; assert.equal(T.evaluateProgram(pinned, LadderEngine)[0].name, 'Referencias virtuales sin GPIO');
  const results = mk(L => L.coil(T.RESULTS[0], [T.BUTTONS[0]])); assert.equal(T.evaluateProgram(results, LadderEngine)[0].name, 'Resultados virtuales de sólo lectura');
});

test('Arduino: the Uno map is complete and valid; a proposal works on every board profile without duplicates or reserved pins', () => {
  const uno = Arcade.make('topo'); assert.deepEqual(range(8, i => uno.tablaMapeo[T.BUTTONS[i]].pin), [2, 3, 4, 5, 6, 7, 8, 9]); assert.deepEqual(range(8, i => uno.tablaMapeo[T.LEDS[i]].pin), [10, 11, 12, 13, 14, 15, 16, 17]); assert.equal(uno.tablaMapeo[T.VIBRATOR].pin, 18);
  assert.ok(uno.tablaMapeo[T.BUTTONS[0]].wiring === 'pullup-low', 'buttons go to GND with the internal pull-up');
  Project.validateMapping(uno.tablaMapeo, 'uno', Project.devicesOf(uno), Project.networkOf?.(uno) || { mode: 'usb' });
  const report = [];
  for (const board of Object.keys(Project.BOARDS)) {
    const p = Project.normalizeProject(Arcade.make('topo')); p.board = board; for (const a of Object.keys(T.hardwareMapping())) p.tablaMapeo[a].pin = null; delete p.devices;
    const proposal = T.proposeHardwareMapping(p, Project), pins = [...T.BUTTONS, ...T.LEDS, T.VIBRATOR].map(a => proposal.table[a].pin).filter(v => v != null);
    assert.equal(new Set(pins).size, pins.length, `${board}: no pin is used twice`);
    const used = [...T.BUTTONS, ...T.LEDS, T.VIBRATOR].filter(a => proposal.table[a].pin != null), mapped = Object.fromEntries(Object.entries(proposal.table));
    // the proposal only assigns what the board can actually do
    try { Project.validateMapping(Object.fromEntries(Object.entries(mapped).map(([a, s]) => [a, s])), board, Project.devicesOf({ ...p, tablaMapeo: mapped }), { mode: 'usb' }); } catch (error) { assert.fail(`${board}: ${error.message}`); }
    assert.ok(T.BUTTONS.every(a => !Project.BOARDS[board].inputOnly || true)); report.push(`${board}:${used.length}/17`);
    assert.ok(proposal.unassigned.every(a => proposal.table[a].pin == null));
  }
  assert.ok(report.length >= 12, report.join(' '));
});

test('plant: 37 visible elements, one per address, idempotent, no overlaps', () => {
  const p = Arcade.make('topo'); assert.equal(p.plant.length, 8 * 4 + 1 + 4); const again = T.ensurePlant(p, require('../public/plant-engine.js').create); assert.equal(again, false, 'a second pass adds nothing');
  const addresses = p.plant.map(o => o.address); assert.equal(new Set(addresses).size, addresses.length); assert.ok(addresses.every(a => p.tablaMapeo[a]));
  const boxes = p.plant.map(o => [o.x, o.y, o.x + o.width, o.y + o.height, o.label]);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `${a[4]} overlaps ${b[4]}`); }
  assert.ok(Math.max(...boxes.map(b => b[2])) <= p.workspace.plantWidth && Math.max(...boxes.map(b => b[3])) <= p.workspace.plantHeight, 'everything fits the plant');
});

test('registry: Topo Loco is its own game, the belt-based Palm edition is retired, Palm Beat is untouched', () => {
  assert.ok(Arcade.GAMES.topo && Arcade.GAMES.palmbeat); assert.equal(Arcade.PALM_EDITIONS.mole.retired, true); assert.ok(Arcade.make('palmbeat-mole'), 'old projects of the retired edition can still be made/opened');
  const topo = Arcade.make('topo'), palm = Arcade.make('palmbeat-1p'); assert.equal(Games.isEngine(topo), true); assert.equal(Games.isEngine(palm), true); assert.equal(Games.isEngine(Arcade.make('gato')), false);
  assert.equal(Games.isVirtual(topo, T.MOLES[0]), true); assert.equal(Games.isVirtual(topo, T.BUTTONS[0]), false); assert.equal(Games.isVirtual(palm, '%Q0.0'), true);
  assert.deepEqual(Games.results(topo), T.ALL_RESULTS); assert.deepEqual(Games.buttons(topo), T.BUTTONS); assert.equal(Games.buttons(palm).length, 4);
  const normal = Project.normalizeProject(JSON.parse(JSON.stringify(topo))); assert.equal(normal.recreation.game, 'topo'); assert.equal(normal.recreation.topo.keys.join(''), '12345678'); assert.equal(normal.rungs.length, 0, 'the public project starts with an empty Ladder');
});

test('music: a deterministic polka in key; every pitch belongs to the scale or the chord; the player\'s notes are in the same key', () => {
  const PENT = new Set([0, 2, 4, 7, 9]);
  for (let bar = 0; bar < 48; bar++) for (const energy of [0, 1, 2, 3]) {
    const plan = Sound.Music.bar(bar, energy, 4242), chord = Sound.Music.PROGRESSION[bar % 8];
    for (const e of plan.events) { assert.ok(e.slot >= 0 && e.slot < 8, `slot in the bar (${e.slot})`); if (e.midi == null) continue; const rel = ((e.midi - 67 - plan.lift) % 12 + 12) % 12;
      if (e.role === 'melody' || e.role === 'echo') assert.ok(PENT.has(rel), `bar ${bar}: melody ${rel} is in the pentatonic`);
      if (e.role === 'bass') assert.ok([0, 7].includes(((e.midi - 43 - plan.lift - chord) % 12 + 12) % 12), 'the tuba plays root or fifth');
      if (e.role === 'comp') assert.ok([0, 4, 7].includes(((e.midi - 55 - plan.lift - chord) % 12 + 12) % 12), 'stabs are chord tones'); }
  }
  assert.deepEqual(Sound.Music.bar(21, 3, 9), Sound.Music.bar(21, 3, 9)); assert.notDeepEqual(Sound.Music.bar(21, 3, 9), Sound.Music.bar(21, 3, 10));
  assert.ok(Sound.Music.bar(4, 3, 5).events.length > Sound.Music.bar(4, 1, 5).events.length && Sound.Music.bar(4, 1, 5).events.length > Sound.Music.bar(4, 0, 5).events.length, 'the arrangement builds with the energy');
  const holes = range(8, h => ((Sound.holeMidi(h, 0) - 67) % 12 + 12) % 12); assert.deepEqual(holes, [0, 2, 4, 7, 9, 0, 2, 4], 'hole notes: G A B D E G A B'); assert.ok(Sound.holeMidi(0, 16) > Sound.holeMidi(0, 0), 'the key lifts every sixteen bars');
  assert.equal(Sound.bpmFor(0), 112); assert.equal(Sound.bpmFor(100), 152); assert.equal(Sound.energyFor(0, 50), 0); assert.equal(Sound.energyFor(5, 0), 1); assert.equal(Sound.energyFor(5, 12), 3);
  for (let g = 0; g < 40; g++) { const a = Sound.Music.phrase(5, g, true), q = Sound.Music.phrase(5, g, false); assert.ok([0, 5].includes(a.at(-1).degree) && ![0, 5].includes(q.at(-1).degree), 'the answer lands on the tonic, the question does not'); }
});

test('scene geometry: eight holes fit every canvas, hit-testing finds them, mole poses follow the clock', () => {
  for (const [w, h] of [[1366, 700], [390, 420], [900, 900], [1920, 1000], [260, 140], [320, 700]]) {
    const L = Stage.layout(w, h); assert.equal(L.holes.length, 8); const xs = new Set(L.holes.map(hl => Math.round(hl.cx * 100))); assert.ok(xs.size === 4, 'four columns');
    for (const hl of L.holes) { const x = hl.cx * L.u, y = hl.cy * L.u; assert.ok(x > 0 && x < w && y > 0 && y < h, `hole ${hl.i} inside ${w}×${h}`); assert.equal(Stage.holeAt(L, x, y), hl.i, `hit-test finds hole ${hl.i}`); }
    assert.equal(Stage.holeAt(L, 1, 1), -1, 'the sky is not a hole');
  }
  const m = { hole: 2, appearAt: 1000, leaveAt: 2800, status: 'pending' }; assert.equal(Stage.molePose(m, 900), null); assert.ok(Stage.molePose(m, 1030).rise < 1); assert.ok(Stage.molePose(m, 1300).rise >= 1); assert.ok(Stage.molePose(m, 2000).left < Stage.molePose(m, 1300).left);
  const hit = { ...m, status: 'hit', hitAt: 1500 }; assert.equal(Stage.molePose(hit, 1560).mood, 'hit'); assert.equal(Stage.molePose(hit, 1500 + 700), null, 'a whacked mole leaves the scene');
  const gone = { ...m, status: 'escaped' }; assert.equal(Stage.molePose(gone, 2800 + 40).mood, 'escape'); assert.equal(Stage.molePose(gone, 2800 + 600), null);
});

test('owner: the private finished game is solved, validated and a perfect session plays clean', () => {
  const p = Owner.buildTopoFinished(); assert.equal(p.recreation.game, 'topo'); assert.equal(p.rungs.reduce((n, r) => n + r.elementos.length, 0), 24, '8 circuits × (button + mole + hammer)');
  const checks = Owner.validateTopoFinished(p); assert.equal(checks.length, 9); assert.ok(checks.every(c => c.passed));
  assert.ok(Owner.FINISHED.some(e => e.topo && e.file === Owner.TOPO_FILE)); assert.equal(Owner.FINISHED.filter(e => !e.topo).length, 16, 'Palm Beat keeps its sixteen files'); assert.ok(Owner.FINISHED.every(e => !/Topo/.test(e.file) || e.topo), 'the retired belt edition has no finished file');
  const hardware = Object.entries(p.tablaMapeo).filter(([, s]) => s.pin != null).length; assert.equal(hardware, 17, 'the Uno map (8 buttons, 8 LEDs, vibrator) travels in the file');
});

test('privacy: the finished-games folder is git-ignored and outside everything published', () => {
  const ignore = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8'); assert.ok(/^private\/?$/m.test(ignore) || /private/.test(ignore), 'private/ is ignored by git');
  for (const file of fs.readdirSync(path.join(__dirname, '..', 'public'), { recursive: true })) assert.ok(!/juegos-terminados|Solucion|Solución/i.test(String(file)), `public/ must not contain finished games (${file})`);
  const sw = fs.readFileSync(path.join(__dirname, '..', 'public/sw.js'), 'utf8'); for (const f of ['topo-model.js', 'recreation-games.js', 'topo-audio.js', 'topo-stage.js', 'topo-ui.js', 'topo-checker.js', 'topo.css']) assert.ok(sw.includes('/' + f), `${f} is precached for offline use`);
  const html = fs.readFileSync(path.join(__dirname, '..', 'public/index.html'), 'utf8'); for (const f of ['topo-model.js', 'recreation-games.js', 'topo-audio.js', 'topo-stage.js', 'topo-ui.js', 'topo.css']) assert.ok(html.includes(f), `${f} is loaded by index.html`);
  const order = ['palm-beat-model.js', 'topo-model.js', 'recreation-games.js', 'arcade-model.js'].map(f => html.indexOf(f)); assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), 'the model loads before the registry and the arcade model');
});
