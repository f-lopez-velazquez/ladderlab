const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Illustration = require('../public/illustration.js');
const Scenery = require('../public/scenery.js');
const Director = require('../public/comic-director.js');
const P = require('../public/plant-engine');
const Sup = require('../public/supervisor');
const { LadderEngine } = require('../public/ladder-engine');
const { build } = require('../scripts/course/runner.cjs');
const { CODE_TALK } = require('../scripts/course/check-practice.cjs');

const practice = (n) => require('../scripts/course/load.cjs').loadPractice(n);

// Simula una práctica con los motores reales, un alumno que acciona los mandos que se le piden y el director de la historieta mirando.
function run(def, variant, script, seconds = 20) {
  const { full } = build(def, variant), engine = new LadderEngine();
  engine.detener(); engine.rungs = full.rungs; engine.tablaMapeo = full.tablaMapeo;
  const model = new P.PlantEngine(full.plant), plant = model.objects, panels = [];
  const host = { plant: () => model.objects, state: (id) => model.state(id), read: (a) => engine.leerValor(a), count: (a) => engine.contadores?.[a]?.valor || 0 };
  const director = Director.create({ host, world: def.world, emit: (p) => panels.push(p) });
  const brain = Sup.create({ ...def.supervisor, steps: [], rules: def.supervisor.rules }, host, { mode: 'watch' });
  const dt = 0.02, jobs = script.map(([at, act]) => ({ at, act })).sort((a, b) => a.at - b.at);
  for (let now = 0; now < seconds; now += dt) {
    for (const j of jobs.filter((x) => now >= x.at)) { Sup.perform(model, plant, j.act); if (j.act.press !== undefined) jobs.push({ at: now + 0.25, act: { release: j.act.press }, done: true }); jobs.splice(jobs.indexOf(j), 1); }
    for (const [a, v] of Object.entries(model.inputs())) engine.forzarEntrada(a, v);
    engine.ejecutarCiclo(Math.round(now * 1000));
    model.tick(dt, (a) => engine.leerValor(a));
    director.tick(dt);
    for (const e of brain.tick(dt)) if (e.type === 'shout') director.hazard(e);
  }
  return { panels, model, plant, director };
}

test('el elenco, los escenarios y los efectos están completos y son consistentes', () => {
  assert.ok(Object.keys(Illustration.CAST).length >= 12);
  for (const [who, c] of Object.entries(Illustration.CAST)) {
    const html = Illustration.person(who, { mood: 'shock', pose: 'press', flip: true });
    assert.match(html, /<svg viewBox="0 0 160 200"/, who);
    assert.ok(html.includes('data-mood="shock"') && html.includes('scaleX(-1)'));
    assert.ok(c.name && c.top && c.head, `${who}: faltan datos`);
  }
  for (const set of Scenery.names()) for (const time of ['manana', 'dia', 'tarde', 'noche']) {
    const svg = Scenery.backdrop(set, { w: 640, h: 360, horizon: 0.6, time });
    assert.match(svg, /^<svg class="scenery" viewBox="0 0 640 360"/, `${set}/${time}`);
    assert.ok(!/NaN|undefined|Infinity/.test(svg), `${set}/${time}: coordenadas inválidas`);
  }
  const box = { x: 100, y: 100, w: 120, h: 90 };
  for (const name of Object.keys(Illustration.FX)) {
    const html = Illustration.fx(name, box, { color: '#3b9ddd' });
    assert.ok(html.includes(`ill-fx-${name}`) && !/NaN|undefined/.test(html), name);
  }
});

test('los escenarios aceptan cualquier proporción y altura de piso sin romperse', () => {
  for (const [w, h, hz] of [[300, 400, 0.4], [1200, 300, 0.85], [90, 90, 0.5], [900, 450, 0.31], [250, 143, 0.34], [224, 128, 0.4], [120, 70, 0.5]]) {
    for (const set of Scenery.names()) {
      const svg = Scenery.backdrop(set, { w, h, horizon: hz });
      assert.ok(!/NaN|Infinity/.test(svg), `${set} ${w}x${h}@${hz}`);
      assert.ok(!/(?:width|height|rx|ry|r|font-size)="-[0-9.]+"/.test(svg), `${set} ${w}x${h}@${hz}: medida negativa`);
    }
  }
});

test('el director no menciona programación en ninguno de sus textos', () => {
  for (const [type, t] of Object.entries(Director.TYPES)) for (const text of [t.noun, t.daily]) assert.ok(!CODE_TALK.test(text), `${type}: «${text.match(CODE_TALK)?.[0]}» en «${text}»`);
  for (const [id, h] of Object.entries(Director.HAZARD)) {
    for (const text of [h.title('el motor', 'M1'), h.text, h.say]) assert.ok(!CODE_TALK.test(text), `${id}: «${text.match(CODE_TALK)?.[0]}» en «${text}»`);
    assert.ok(h.title('el motor', 'M1').length <= 70 && h.text.length <= 260, `${id}: textos demasiado largos`);
  }
});

test('P05 correcta: un toque en ARRANQUE cuenta una viñeta de uso con el motor que arranca y la torreta; sin sustos', () => {
  const def = practice(5);
  const { panels } = run(def, null, [[1, { toggle: 'QF1' }], [2, { press: 'ARRANQUE' }], [8, { press: 'PARO' }]], 14);
  const uso = panels.find((p) => p.kind === 'uso' && /ARRANQUE/.test(p.title));
  assert.ok(uso, `debía haber una viñeta de uso de ARRANQUE: ${JSON.stringify(panels.map((p) => p.title))}`);
  assert.equal(uso.cast[0].pose, 'press');
  assert.ok(uso.focus.includes('ARRANQUE') && uso.focus.length <= 3 && uso.tag.length <= 2);
  assert.ok(/pulsador se aprieta y se suelta/.test(panels.map((p) => p.text).join(' ')), 'la primera vez se cuenta cómo se usa un pulsador');
  assert.ok(panels.some((p) => /M1/.test(p.title + p.text) && /arranca/.test(p.title + p.text)), 'el arranque del motor se cuenta');
  assert.equal(panels.filter((p) => p.kind === 'peligro').length, 0, 'sin errores no hay peligros');
  const times = panels.map((p) => p.t);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 1.4, 'las viñetas no se amontonan');
  for (const p of panels) assert.ok(p.title.length <= 70 && p.text.length <= 360 && !CODE_TALK.test(p.title + ' ' + p.text), `viñeta mal formada: ${p.title}`);
});

test('P05 con la emergencia ignorada: el Supervisor grita y el director cuenta el casi-accidente con su explicación', () => {
  const def = practice(5);
  const { panels } = run(def, 'ignora-emergencia', [[1, { toggle: 'QF1' }], [2, { press: 'ARRANQUE' }], [5, { toggle: 'E1' }]], 12);
  const danger = panels.find((p) => p.kind === 'peligro');
  assert.ok(danger, `debía contar el peligro: ${JSON.stringify(panels.map((p) => [p.kind, p.title]))}`);
  assert.equal(danger.peligro, 'choque');
  assert.match(danger.title, /emergencia/i);
  assert.ok(danger.text.length > 80 && danger.say.length > 5);
  assert.deepEqual(danger.cast.map((c) => c.who), ['chuy', 'sup']);
  assert.equal(panels.filter((p) => p.kind === 'peligro' && p.title === danger.title).length, 1, 'un mismo peligro no se repite en seguida');
});

test('las viñetas llevan el mundo de la práctica (escenario, hora y protagonista)', () => {
  const def = practice(5);
  assert.deepEqual(def.world, { set: 'taller', time: 'manana', hero: 'chuy' });
  const { panels } = run(def, null, [[1, { toggle: 'QF1' }]], 4);
  for (const p of panels) assert.equal(p.set, 'taller');
});

test('los eventos del guion de El Supervisor se cuentan: paso, acierto, fallo y resultado', () => {
  const def = practice(5), d = Director.create({ host: { plant: () => [], state: () => ({}), read: () => false }, world: def.world, emit: (p) => emitted.push(p) }), emitted = [];
  const step = def.supervisor.steps[1];
  d.supervisor({ type: 'step', index: 1, id: step.id }, step);
  d.supervisor({ type: 'ok', text: '¡Arrancó!' });
  d.supervisor({ type: 'fail', id: step.id, target: null }, step);
  d.supervisor({ type: 'approved', ok: true, text: 'Prueba superada' });
  d.supervisor({ type: 'approved', ok: false, text: 'No se completó' });
  assert.deepEqual(emitted.map((p) => p.kind), ['maquina', 'meta', 'peligro', 'meta', 'peligro']);
  assert.match(emitted[0].title, /^Paso 2:/);
  assert.match(emitted[2].text, /Esto era lo esperado/);
});

test('el mapa de mundos cubre las 40 prácticas con escenarios y protagonistas que existen', () => {
  const worlds = require('../scripts/course/worlds.cjs');
  assert.deepEqual(Object.keys(worlds).map(Number), Array.from({ length: 40 }, (_, i) => i + 1));
  for (const [id, w] of Object.entries(worlds)) {
    assert.ok(Scenery.names().includes(w.set), `P${id}: escenario «${w.set}»`);
    assert.ok(Illustration.CAST[w.hero], `P${id}: protagonista «${w.hero}»`);
    assert.ok(['manana', 'dia', 'tarde', 'noche'].includes(w.time), `P${id}: hora «${w.time}»`);
  }
});
