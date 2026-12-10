const { test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/plant-engine');
const S = require('../public/supervisor');
const { LadderEngine } = require('../public/ladder-engine');

// Planta + programa mínimo + El Supervisor con los motores reales.
function rig(objects, program, spec) {
  const model = new P.PlantEngine(objects), plc = new LadderEngine();
  plc.detener(); plc.rungs = program; plc.tablaMapeo = {};
  const brain = S.create(spec, { plant: () => model.objects, state: (id) => model.state(id), read: (a) => plc.leerValor(a) });
  let now = 0;
  const events = [];
  const rung = (out, terms, type = 'bobina') => {
    const r = { id: 'r' + out, elementos: [], ramaParalela: [], connections: [] };
    terms.forEach((t, j) => { let prev = 'L'; t.forEach((x, i) => { const e = { id: `${r.id}${j}${i}`, tipo: x[0] === '!' ? 'contacto_nc' : 'contacto_no', direccion: x.replace(/^!/, ''), x: 80 + i * 110, y: j * 85 }; r.elementos.push(e); r.connections.push({ from: prev, to: e.id }); prev = e.id; }); r.connections.push({ from: prev, to: `${r.id}q` }); });
    r.elementos.push({ id: `${r.id}q`, tipo: type, direccion: out, presetMs: 1000, x: 900, y: 0 }); r.connections.push({ from: `${r.id}q`, to: 'R' });
    return r;
  };
  const api = {
    model, plc, brain, events, rung,
    program: (list) => { plc.rungs = list.map(([out, terms, type]) => rung(out, terms, type)); },
    run(seconds, act) {
      for (let i = 0; i < seconds / 0.02; i++) {
        act?.(now);
        for (const [a, v] of Object.entries(model.inputs())) plc.forzarEntrada(a, v);
        plc.ejecutarCiclo(Math.round((now += 0.02) * 1000));
        model.tick(0.02, (a) => plc.leerValor(a));
        for (const e of brain.tick(0.02)) events.push(e);
      }
    },
    shouts: () => events.filter((e) => e.type === 'shout'),
  };
  return api;
}
const sw = () => P.create('switch', { label: 'S1', address: '%I0.0' });

test('guion: indica el paso, espera el acto, comprueba lo esperado y aplaude', () => {
  const motor = P.create('motor', { label: 'M1', address: '%Q0.0' });
  const r = rig([sw(), motor], [], { intro: 'Hola', steps: [
    { id: 'a', say: 'Gira S1', act: { toggle: 'S1' }, expect: { sig: 'M1', is: true }, within: 2, ok: 'Bien', fail: 'No' },
    { id: 'b', say: 'Quita S1', act: { toggleOff: 'S1' }, expect: { sig: 'M1', is: false }, within: 2, ok: 'Listo', fail: 'No' },
  ] });
  r.program([['%Q0.0', [['%I0.0']]]]);
  r.run(0.5);
  assert.equal(r.brain.view().line.text, 'Gira S1');
  assert.ok(r.events.some((e) => e.type === 'step' && e.target === r.model.objects[0].id), 'resalta el mando');
  r.run(1, () => S.perform(r.model, r.model.objects, { toggle: 'S1' }));
  r.run(0.6);
  r.run(0.6, () => S.perform(r.model, r.model.objects, { toggleOff: 'S1' }));
  r.run(1);
  assert.equal(r.events.filter((e) => e.type === 'ok').length, 2);
  assert.equal(r.events.at(-1).type, 'approved');
  assert.equal(r.events.at(-1).ok, true);
});

test('guion: si la máquina no hace lo esperado El Supervisor se decepciona y la prueba no se aprueba', () => {
  const motor = P.create('motor', { label: 'M1', address: '%Q0.0' });
  const r = rig([sw(), motor], [], { steps: [{ id: 'a', say: 'Gira S1', act: { toggle: 'S1' }, expect: { sig: 'M1', is: true }, within: 1, ok: 'Bien', fail: 'No arrancó' }] });
  r.run(0.2, () => S.perform(r.model, r.model.objects, { toggle: 'S1' }));
  r.run(2);
  const fail = r.events.find((e) => e.type === 'fail');
  assert.equal(fail.text, 'No arrancó'); assert.equal(fail.mood, 'sad');
  assert.equal(r.events.at(-1).ok, false);
});

test('impaciencia: si nadie actúa en 25 s, El Supervisor lo recuerda', () => {
  const r = rig([sw()], [], { steps: [{ id: 'a', say: 'Gira S1', act: { toggle: 'S1' }, expect: { sig: 'S1', is: true }, within: 2, ok: 'ok', fail: 'no' }] });
  r.run(26);
  assert.ok(r.events.some((e) => e.type === 'nag' && e.mood === 'impatient'));
});

test('pulsadores NC y de emergencia se interpretan por su significado físico', () => {
  const stop = P.create('button_nc', { label: 'PARO', address: '%I0.1' }), e = P.create('emergency', { label: 'EMERG', address: '%I0.2' });
  const r = rig([stop, e], [], { steps: [
    { id: 'p', say: 'Aprieta PARO', act: { press: 'PARO' }, expect: { sig: 'PARO', is: true }, within: 2, ok: 'ok', fail: 'no' },
    { id: 'e', say: 'Pulsa la seta', act: { toggle: 'EMERG' }, expect: { sig: 'EMERG', is: false }, within: 2, ok: 'ok', fail: 'no' },
  ] });
  r.run(0.3);
  r.run(0.3, () => S.perform(r.model, r.model.objects, { press: 'PARO' }));
  r.run(0.3);
  r.run(0.3, () => S.releaseAfter(r.model, r.model.objects, { press: 'PARO' }));
  r.run(0.8);
  assert.ok(r.events.some((x) => x.type === 'ok' && x.id === 'p'));
  r.run(0.3, () => S.perform(r.model, r.model.objects, { toggle: 'EMERG' }));
  r.run(1);
  assert.equal(r.events.at(-1).type, 'approved');
});

test('actos compuestos: mantener un mando y accionar otro con retraso', () => {
  const a = P.create('button_no', { label: 'A', address: '%I0.0' }), b = P.create('button_no', { label: 'B', address: '%I0.1' });
  const r = rig([a, b], [], { steps: [{ id: 'dos', say: 'A y B', act: { all: [{ hold: 'A', s: 1 }, { press: 'B', after: 0.5 }] }, expect: { all: [{ sig: 'A', is: false }, { sig: 'B', is: false }] }, within: 3, ok: 'ok', fail: 'no' }] });
  const once = (fn) => { let done = false; return () => { if (!done) { done = true; fn(); } }; };
  r.run(0.2);
  r.run(0.02, once(() => S.perform(r.model, r.model.objects, { hold: 'A' })));
  r.run(0.5);
  r.run(0.02, once(() => S.perform(r.model, r.model.objects, { press: 'B' })));
  r.run(0.3);
  r.run(0.02, once(() => S.releaseAfter(r.model, r.model.objects, { press: 'B' })));
  r.run(0.8);
  r.run(0.02, once(() => S.releaseAfter(r.model, r.model.objects, { press: 'A' })));
  r.run(1);
  assert.equal(r.events.at(-1).type, 'approved');
  assert.equal(r.events.at(-1).ok, true);
});

test('vigilantes: motor quemado, bomba en seco, derrame, caja caída y paro de emergencia ignorado gritan con humor y sin hablar de código', () => {
  const m = P.create('motor', { label: 'M1', address: '%Q0.0', reverseAddress: '%Q0.1' });
  const r1 = rig([m], [], { steps: [] });
  r1.program([['%Q0.0', [['%M9.0']], 'bobina_set'], ['%Q0.1', [['%M9.0']], 'bobina_set']]);
  r1.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.0' }, true, 0); r1.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.1' }, true, 0);
  r1.plc.rungs = [];
  r1.run(6);
  assert.ok(r1.shouts().some((s) => s.id.startsWith('motor-burned') && s.mood === 'rage'));

  const tank = P.create('tank', { label: 'T', capacity: 50, level: 0, reverseAddress: '' }), dst = P.create('tank', { label: 'D', capacity: 50, level: 0, reverseAddress: '' });
  const pump = P.create('pump', { label: 'B1', address: '%Q0.0', sourceId: tank.id, targetId: dst.id });
  const r2 = rig([tank, dst, pump], [], { steps: [] });
  r2.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.0' }, true, 0);
  r2.run(6);
  const ids = r2.shouts().map((s) => s.id);
  assert.ok(ids.some((i) => i.startsWith('pump-dry')) && ids.some((i) => i.startsWith('pump-burned')));

  const src = P.create('water_source', { label: 'F' }), box = P.create('tank', { label: 'TK', capacity: 10, level: 9, overflow: true, reverseAddress: '' });
  const p3 = P.create('pump', { label: 'B', address: '%Q0.0', sourceId: src.id, targetId: box.id, rate: 8 });
  const r3 = rig([src, box, p3], [], { steps: [] });
  r3.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.0' }, true, 0);
  r3.run(3);
  assert.ok(r3.shouts().some((s) => s.id.startsWith('spill') && /derrame|líquido/i.test(s.text)));

  const emerg = P.create('emergency', { label: 'E', address: '%I0.0' }), mot = P.create('motor', { label: 'M', address: '%Q0.0' });
  const r4 = rig([emerg, mot], [], { steps: [] });
  r4.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.0' }, true, 0);
  r4.model.interact(emerg.id, 'toggle');
  r4.run(3);
  assert.ok(r4.shouts().some((s) => s.id === 'estop'));
  for (const s of [...r1.shouts(), ...r2.shouts(), ...r3.shouts(), ...r4.shouts()]) assert.doesNotMatch(s.text, /ladder|bobina|contacto|programa|código/i, s.text);
});

test('vigilantes del elevador: abrir en marcha y mover con puerta abierta', () => {
  const el = P.create('elevator', { label: 'E1', manualDoor: true, address: '%Q0.0', reverseAddress: '%Q0.1', doorOpenAddress: '%Q0.2', doorCloseAddress: '%Q0.3', travel: 4 });
  const r = rig([el], [], { steps: [] });
  r.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.0' }, true, 0);
  r.run(0.5);
  r.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.2' }, true, 0);
  r.run(1);
  assert.ok(r.shouts().some((s) => s.id.startsWith('elevator-door-moving') && s.mood === 'rage'));
});

test('reglas propias y condiciones: holds, any/not y tiempo mínimo', () => {
  const t = P.create('tank', { label: 'T', capacity: 100, level: 90, reverseAddress: '' }), lamp = P.create('lamp', { label: 'L', address: '%Q0.0' });
  const r = rig([t, lamp], [], { steps: [], rules: [
    { id: 'lleno-y-lampara', when: { all: [{ obj: 'T', key: 'pct', op: '>=', value: 85 }, { sig: 'L', is: true }] }, for: 0.5, say: '¡Desperdicio!', severity: 'waste' },
    { id: 'nunca', when: { not: { obj: 'T', key: 'pct', op: '>=', value: 0 } }, say: 'x', severity: 'warn' },
  ] });
  r.run(1);
  assert.equal(r.shouts().length, 0);
  r.plc.aplicarSalida({ tipo: 'bobina_set', direccion: '%Q0.0' }, true, 0);
  r.run(0.3); assert.equal(r.shouts().length, 0, 'respeta el tiempo mínimo');
  r.run(0.5);
  assert.deepEqual(r.shouts().map((s) => s.id), ['rule:lleno-y-lampara']);
  assert.equal(r.shouts()[0].severity, 'waste');
});

test('el reinicio limpia la prueba y los incidentes', () => {
  const m = P.create('motor', { label: 'M1', address: '%Q0.0', reverseAddress: '%Q0.1' });
  const r = rig([m], [], { intro: 'x', steps: [{ id: 'a', say: 'a', act: { none: true }, expect: { sig: 'M1', is: true }, within: 1, ok: 'o', fail: 'f' }] });
  r.run(1.6);
  assert.equal(r.brain.view().phase, 'failed');
  r.brain.reset();
  assert.equal(r.brain.view().phase, 'intro');
  assert.deepEqual(r.brain.view().incidents, { danger: 0, waste: 0, warn: 0 });
});
