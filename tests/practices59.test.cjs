const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { checkPractice, CODE_TALK } = require('../scripts/course/check-practice.cjs');
const { record } = require('../scripts/course/record.cjs');
const T = require('../public/practice-timeline.js');
const dir = path.join(__dirname, '../scripts/course/practices');
const defs = require('../scripts/course/load.cjs').loadAll();

test('el curso tiene 40 prácticas numeradas 1–40 con dificultad creciente', () => {
  assert.deepEqual(defs.map((d) => d.id), Array.from({ length: 40 }, (_, i) => i + 1));
  const order = ['Básico', 'Intermedio', 'Avanzado', 'Experto', 'Maestría'];
  for (let i = 1; i < defs.length; i++) assert.ok(order.indexOf(defs[i].level) >= order.indexOf(defs[i - 1].level) - 0, `P${i + 1} no baja de nivel`);
  assert.equal(defs.filter((d) => d.level === 'Maestría').length >= 15, true);
});

for (const def of defs) {
  const n = String(def.id).padStart(2, '0');
  test(`P${n}: ${def.title} · se resuelve con los motores reales y El Supervisor la aprueba sin gritar; las variantes saboteadas hacen gritar`, () => {
    assert.deepEqual(checkPractice(def), []);
  });
  test(`P${n}: la demostración se graba completa, con cuadros finitos y una línea de tiempo válida`, () => {
    const r = record(def), t = T.create({ ...r, frames: T.expand(r.frames) });
    assert.equal(r.version, 3); assert.ok(r.approved); assert.equal(r.shouts, 0);
    assert.ok(r.cues.at(-1).ending); assert.equal(r.cues.at(-1).at, r.duration);
    const full = T.expand(r.frames);
    assert.equal(full.length, r.duration / 100 + 1);
    for (const f of full) for (const s of Object.values(f.states)) for (const v of Object.values(s)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
    for (const [i, c] of r.cues.entries()) {
      assert.ok(i === 0 || c.at > r.cues[i - 1].at, `cue ${i} crece`);
      for (const key of ['title', 'action', 'expected', 'why', 'avoid']) assert.ok(c[key]?.length > 5, `${n} cue ${i} ${key}`);
      assert.ok(['instruction', 'result'].includes(c.phase) || c.shout, `${n} cue ${i}: distingue instrucción de resultado`);
      if (c.gesture !== 'observe') { assert.ok(c.targetId && r.plant.some((o) => o.id === c.targetId)); assert.ok(full[c.at / 100], 'hay cuadro'); }
    }
    for (const step of def.supervisor.steps) {
      assert.ok(r.cues.some((cue) => cue.stepId === step.id && cue.phase === 'result'), `${n} ${step.id}: muestra el resultado ya comprobado, no antes`);
    }
    assert.equal(T.create({ ...r, frames: full }).steps.length, r.cues.length);
    assert.ok(JSON.stringify(r).length < 600000, 'el JSON de la demostración se mantiene ligero');
    assert.doesNotMatch(JSON.stringify(r), /"(?:rungs|elementos|connections|tablaMapeo|expression)":/, 'la demostración no incluye el programa');
    const hasDispenser = r.plant.some((o) => o.type === 'dispenser');
    if (hasDispenser) {
      const cargo = r.plant.filter((o) => o.type === 'cargo' && o.spawned);
      assert.ok(cargo.length > 0, `${n}: el dispensador debe producir piezas visibles en la demostración`);
      assert.ok(cargo.some((o) => full.some((f) => f.states[o.id]?.removed !== true)), `${n}: alguna pieza emitida debe aparecer`);
      assert.ok(cargo.some((o) => new Set(full.filter((f) => f.states[o.id]?.removed !== true).map((f) => `${f.states[o.id]?.x},${f.states[o.id]?.y}`)).size > 1), `${n}: alguna pieza emitida debe moverse`);
    }
  });
}

test('P02 no afirma que detectó una caja hasta que la caja ya es visible en la fotocélula', () => {
  const r = record(defs.find((def) => def.id === 2));
  const full = T.expand(r.frames);
  const instruction = r.cues.find((cue) => cue.stepId === 'llegada-caja1' && cue.phase === 'instruction');
  const result = r.cues.find((cue) => cue.stepId === 'llegada-caja1' && cue.phase === 'result');
  assert.ok(instruction && result && result.at > instruction.at, 'separa la indicación del resultado real');
  const cargo = r.plant.filter((o) => o.type === 'cargo' && o.spawned);
  assert.equal(cargo.some((o) => full[instruction.at / 100].states[o.id]?.removed !== true), false, 'al indicar qué observar la tolva aún no ha emitido la caja');
  assert.equal(cargo.some((o) => full[result.at / 100].states[o.id]?.removed !== true), true, 'al confirmar la detección la caja ya está dibujada');
  assert.match(result.title, /^Resultado/);
});

test('P14 muestra la caja desde la banda A, sujeta por el brazo y almacenada en el rack', () => {
  const r = record(defs.find((def) => def.id === 14));
  const full = T.expand(r.frames), cargo = r.plant.filter((o) => o.type === 'cargo' && o.spawned);
  assert.ok(cargo.length >= 2, 'el ciclo continuo genera al menos dos cajas');
  assert.ok(cargo.some((o) => full.some((f) => f.states[o.id]?.holder)), 'una caja queda sujeta por el brazo');
  assert.ok(full.some((f) => Object.values(f.states).some((s) => s.holder)), 'la grabación conserva quién transporta la pieza');
  const rack = r.plant.find((o) => o.type === 'rack');
  assert.ok(full.some((f) => f.states[rack.id]?.stored >= 1), 'el rack recibe una caja');
});

test('lo publicado en public/practicas coincide con las prácticas y no contiene soluciones', () => {
  const dirPub = path.join(__dirname, '../public/practicas');
  const catalog = JSON.parse(fs.readFileSync(path.join(dirPub, 'catalogo.json'), 'utf8'));
  assert.equal(catalog.length, defs.length);
  for (const item of catalog) {
    const start = JSON.parse(fs.readFileSync(path.join(dirPub, item.file), 'utf8'));
    assert.equal(start.rungs.length, 0, `${item.id}: el inicio no trae Ladder`);
    assert.ok(Object.values(start.tablaMapeo).every((s) => s.pin === null));
    for (const s of item.signals) assert.ok(s.role.length >= 12, `${item.id} ${s.name}`);
    assert.equal(item.hints.length, 3);
    assert.ok(item.objective.length >= 30 && item.objective.length <= 150);
    const demo = JSON.parse(fs.readFileSync(path.join(dirPub, item.demoFile), 'utf8'));
    assert.equal(demo.version, 3);
    assert.doesNotMatch(JSON.stringify(item), /"(?:rungs|elementos|connections)":/);
    const lines = [item.supervisor.intro, item.supervisor.ready, ...item.supervisor.steps.flatMap((x) => [x.say, x.ok, x.fail, x.nag || '']), ...(item.supervisor.rules || []).flatMap((r) => [].concat(r.say))];
    for (const line of lines) assert.doesNotMatch(line, CODE_TALK, `${item.id}: «${line}» habla de programación`);
  }
  assert.ok(fs.existsSync(path.join(dirPub, `Cuaderno_${catalog.length}_practicas_CodeGO_Industrial.pdf`)));
  assert.ok(fs.existsSync(path.join(dirPub, `Materiales_${catalog.length}_practicas.zip`)));
  const portal = fs.readFileSync(path.join(dirPub, 'index.html'), 'utf8');
  assert.doesNotMatch(portal, /<script\s*>|onclick=/);
  assert.equal(fs.readFileSync(path.join(dirPub, 'portal.js'), 'utf8'), fs.readFileSync(path.join(__dirname, '../scripts/course/portal.js'), 'utf8'));
});

// ── 6.0: cada señal dice qué es físicamente y cada práctica dice con qué piezas del Ladder se resuelve ───────────────────────
test('catálogo 6.0: cada señal explica qué es y cuándo vale 1; cada práctica lista las piezas de Ladder necesarias', () => {
  const catalog = require('../public/practicas/catalogo.json');
  assert.equal(catalog.length >= 25, true);
  const allowed = ['contacto_no', 'contacto_nc', 'bobina', 'bobina_set', 'bobina_reset', 'temporizador_ton', 'temporizador_tof', 'temporizador_tp', 'contador_ctu', 'contador_ctd'];
  for (const p of catalog) {
    assert.ok(p.ladderMin.length >= 2 && p.ladderMin.every((m) => allowed.includes(m.type) && m.name && m.para), `P${p.id}: piezas de Ladder`);
    assert.ok(p.ladderMin.some((m) => m.type.startsWith('bobina')), `P${p.id}: toda solución escribe en una salida`);
    assert.deepEqual(Object.keys(p.ladderMin[0]).sort(), ['name', 'para', 'type'], `P${p.id}: de la solución sólo salen los tipos`);
    for (const s of p.signals) {
      assert.ok(s.meaning && /\b[01]\b|muestra/.test(s.meaning), `P${p.id} ${s.name}: falta explicar qué es y cuándo vale 1`);
      assert.ok(['Mando', 'Sensor', 'Actuador', 'Señal'].includes(s.category) && s.device, `P${p.id} ${s.name}: clase y equipo`);
    }
  }
  // El caso que motivó el cambio: el final de carrera «cerrado» del portón de la práctica 4 dice que detecta que ya llegó hasta abajo.
  const fc = catalog.find((p) => p.id === '04').signals.find((s) => s.name === 'FC_CERRADO');
  assert.match(fc.meaning, /Final de carrera inferior.*ya llegó hasta abajo/);
  assert.ok(catalog.find((p) => p.id === '14').terms.some((entry) => entry.term === 'Paletizado' && entry.definition.length > 40));
  assert.ok(catalog.find((p) => p.id === '02').terms.some((entry) => entry.term === 'Fotocélula'));
});
