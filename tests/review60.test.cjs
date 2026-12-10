const { test } = require('node:test');
const assert = require('node:assert/strict');
const Sup = require('../public/supervisor');
const { mergeReview, loadPractice } = require('../scripts/course/load.cjs');
const { analyze } = require('../scripts/course/mutate.cjs');

// Anfitrión mínimo: señales por dirección que la prueba cambia a mano.
function host(values) { return { plant: () => [], state: () => ({}), read: (a) => Boolean(values[a]) }; }
function run(spec, values, seconds, onTick) {
  const brain = Sup.create(spec, host(values)), events = [];
  for (let t = 0; t < seconds; t += 0.02) { onTick?.(t, values); for (const e of brain.tick(0.02)) events.push(e); }
  return { events, brain };
}

test('«keep»: lo que no debe romperse mientras se observa hace fallar el paso aunque dure un instante', () => {
  const spec = { steps: [{ id: 'mira', act: { none: true }, keep: { sig: '%Q0.0', is: false }, settle: 1, within: 3, ok: 'Bien', fail: 'Se encendió' }] };
  const good = run(spec, { '%Q0.0': 0 }, 3);
  assert.ok(good.events.some((e) => e.type === 'approved' && e.ok), 'sin pico, la prueba pasa');
  const pulse = run(spec, { '%Q0.0': 0 }, 3, (t, v) => { v['%Q0.0'] = t > 0.4 && t < 0.46 ? 1 : 0; });
  assert.ok(pulse.events.some((e) => e.type === 'fail' && e.id === 'mira'), 'un pico de 60 ms ya es una falla');
  assert.ok(!pulse.events.some((e) => e.type === 'approved' && e.ok));
});

test('las reglas de vigilancia gritan al cumplirse su condición y no repiten sin salir de ella', () => {
  const spec = { steps: [], rules: [{ id: 'auto-1-1', when: { all: [{ sig: '%I0.1', is: false }, { sig: '%Q0.0', is: true }] }, for: 0.06, say: ['¡Alto!'], severity: 'danger' }] };
  const values = { '%I0.1': 1, '%Q0.0': 0 };
  const { events } = run(spec, values, 4, (t, v) => { v['%I0.1'] = t > 1 && t < 3 ? 0 : 1; v['%Q0.0'] = t > 1.5 && t < 2.5 ? 1 : 0; });
  const shouts = events.filter((e) => e.type === 'shout' && e.severity === 'danger');
  assert.equal(shouts.length, 1);
  assert.match(shouts[0].id, /^rule:auto-1-1/);
});

test('mergeReview inserta pasos y vigilancia sin tocar el guion original y ordena las fases', () => {
  const spec = { intro: 'x', steps: [{ id: 'a' }, { id: 'b' }, { id: 'cierre' }], rules: [{ id: 'propia' }] };
  const review = { extra: [{ before: 'cierre', steps: [{ id: 'p1' }, { id: 'p2' }], rules: [{ id: 'auto-1-1' }] }, { before: 'start', steps: [{ id: 'previa' }] }] };
  const merged = mergeReview(spec, review);
  assert.deepEqual(merged.steps.map((s) => s.id), ['previa', 'a', 'b', 'p1', 'p2', 'cierre']);
  assert.deepEqual(merged.steps.map((s) => s.phase), ['Comprobación previa', 'Prueba guiada', 'Prueba guiada', 'Pruebas a fondo', 'Pruebas a fondo', 'Cierre']);
  assert.deepEqual(merged.rules.map((r) => r.id), ['propia', 'auto-1-1']);
  assert.deepEqual(spec.steps.map((s) => s.id), ['a', 'b', 'cierre'], 'el original no se modifica');
  assert.equal(mergeReview(spec, null), spec);
  assert.equal(mergeReview(spec, { extra: [] }), spec);
});

test('P04 y P07 no llevan revisión extra (ya las hicieron alumnos)', () => {
  for (const n of [4, 7]) {
    const def = loadPractice(n), raw = loadPractice(n, { review: false });
    assert.deepEqual(def.supervisor.steps.map((s) => s.id), raw.supervisor.steps.map((s) => s.id));
    assert.ok(!def.supervisor.steps.some((s) => s.phase), `P0${n} conserva su guion sin fases`);
    assert.ok(!(def.supervisor.rules || []).some((r) => /^auto-/.test(r.id)));
  }
});

test('P01 endurecida: ningún error típico de alumno sobrevive a su revisión', () => {
  const report = analyze(1);
  assert.equal(report.survivors.length, 0, JSON.stringify(report.survivors.map((s) => s.desc)));
  assert.ok(report.score >= 99);
});
