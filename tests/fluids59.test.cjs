const { test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/plant-engine');

const run = (objects, seconds, read, dt = 0.02) => {
  const m = new P.PlantEngine(objects);
  for (let i = 0; i < seconds / dt; i++) m.tick(dt, read);
  return m;
};
const dyes = (id) => P.FLUIDS[id];

test('mezcla de colorantes: azul+amarillo=verde, rojo+amarillo=naranja, azul+rojo=violeta; el agua sola es incolora', () => {
  assert.equal(P.familyOf({ blue: 1, yellow: 1 }), 'green');
  assert.equal(P.familyOf({ red: 1, yellow: 1 }), 'orange');
  assert.equal(P.familyOf({ blue: 1, red: 1 }), 'violet');
  assert.equal(P.familyOf({ water: 5 }), 'water');
  assert.equal(P.familyOf({ blue: 1, water: 12 }), 'water');
  assert.equal(P.familyOf({ blue: 3 }), 'blue');
  assert.equal(P.familyOf({}), 'none');
  assert.equal(P.familyOfHex(P.FAMILY_SAMPLES.orange), 'orange');
  assert.equal(P.familyOfHex(P.FAMILY_SAMPLES.water), 'water');
  for (const id of Object.keys(P.FLUIDS)) assert.match(P.colorOf({ [id]: 5 }), /^#[0-9a-f]{6}$/);
  assert.equal(Object.keys(P.FLUIDS).length, dyes('water') ? 5 : 0);
});

test('dos colores sin mezclar quedan en capas; las paletas los igualan y el detector lo notifica', () => {
  const blue = P.create('water_source', { fluid: 'blue' }), yellow = P.create('water_source', { fluid: 'yellow' });
  const tank = P.create('tank', { x: 600, y: 100, capacity: 100, level: 0, reverseAddress: '' });
  const pb = P.create('pump', { sourceId: blue.id, targetId: tank.id, address: '%Q0.0', rate: 10 });
  const py = P.create('pump', { sourceId: yellow.id, targetId: tank.id, address: '%Q0.1', rate: 10 });
  const mixer = P.create('mixer', { address: '%Q0.2', mixTime: 4, targetId: tank.id });
  const v = P.tankVessel(tank), at = (f) => tank.y + v.y + v.h * f - 42;
  const low = P.create('liquid_sensor', { x: 500, y: at(0.75), address: '%I0.3', targetId: tank.id, detectColor: P.FAMILY_SAMPLES.blue });
  const top = P.create('liquid_sensor', { x: 500, y: at(0.25), address: '%I0.4', targetId: tank.id, detectColor: P.FAMILY_SAMPLES.yellow });
  const mid = P.create('liquid_sensor', { x: 500, y: at(0.5), address: '%I0.5', targetId: tank.id, detectColor: P.FAMILY_SAMPLES.green });
  const m = new P.PlantEngine([blue, yellow, tank, pb, py, mixer, low, top, mid]);
  let on = new Set(['%Q0.0']);
  const tick = (s) => { for (let i = 0; i < s * 50; i++) m.tick(0.02, (a) => on.has(a)); };
  tick(5); on = new Set(['%Q0.1']); tick(5); on = new Set();
  const ts = m.state(tank.id), inputs = () => m.inputs();
  assert.equal(ts.layers.length, 2);
  assert.equal(P.familyOf(ts.layers[0].comp), 'blue');
  assert.equal(P.familyOf(ts.layers[1].comp), 'yellow');
  assert.ok(Math.abs(ts.volume - 100) < 1e-6);
  assert.equal(inputs()['%I0.3'], true);
  assert.equal(inputs()['%I0.4'], true);
  assert.equal(inputs()['%I0.5'], false);
  on = new Set(['%Q0.2']); tick(5.5);
  assert.equal(ts.layers.length, 1, 'tras mezclar, una sola capa');
  assert.equal(P.familyOf(P.liquidComposition(ts)), 'green');
  assert.equal(ts.mix, 1);
  assert.equal(inputs()['%I0.5'], true);
  assert.equal(inputs()['%I0.3'], false);
  assert.ok(Math.abs(ts.volume - 100) < 1e-6, 'mezclar no crea ni destruye volumen');
});

test('la mezcladora sin líquido sobre las paletas no mezcla y avisa «dry»', () => {
  const tank = P.create('tank', { capacity: 100, level: 5, reverseAddress: '' }), mixer = P.create('mixer', { address: '%Q0.0', targetId: tank.id });
  const m = run([tank, mixer], 1, (a) => a === '%Q0.0');
  assert.equal(m.state(mixer.id).dry, true);
  assert.equal(m.state(mixer.id).stirring, false);
  assert.equal(m.state(tank.id).stirred, false);
});

test('acometida a presión: llena a través de válvula abierta y no con la válvula cerrada', () => {
  const src = P.create('water_source', { fluid: 'red', rate: 10 }), valve = P.create('valve', { address: '%Q0.1' }), pipe = P.create('pipe');
  const tank = P.create('tank', { capacity: 100, level: 0, overflow: false, reverseAddress: '' });
  src.targetId = valve.id; valve.targetId = pipe.id; pipe.targetId = tank.id;
  assert.equal(run([src, valve, pipe, tank], 2, () => false).state(tank.id).volume, 0);
  const m = run([src, valve, pipe, tank], 3, (a) => a === '%Q0.1');
  assert.ok(Math.abs(m.state(tank.id).volume - 30) < 0.01);
  assert.equal(P.familyOf(P.liquidComposition(m.state(tank.id))), 'red');
  assert.equal(m.state(pipe.id).flow, 10);
  assert.match(m.state(pipe.id).fluidColor, /^#[0-9a-f]{6}$/);
});

test('el desagüe con salida enlazada entrega al depósito siguiente (con su color) y sin enlace cae al piso', () => {
  const src = P.create('water_source', { fluid: 'yellow' });
  const t1 = P.create('tank', { capacity: 20, level: 50, overflow: true, reverseAddress: '%Q0.2', rate: 5, fluid: 'blue' }), t2 = P.create('tank', { capacity: 100, level: 0, reverseAddress: '' });
  const pump = P.create('pump', { sourceId: src.id, targetId: t1.id, address: '%Q0.0', rate: 8 }), v = P.create('valve', { address: '%Q0.3' });
  t1.targetId = v.id; v.targetId = t2.id;
  const m = new P.PlantEngine([src, t1, t2, pump, v]), tick = (read, n) => { for (let i = 0; i < n; i++) m.tick(0.02, read); };
  tick((a) => a === '%Q0.0', 150);
  const s1 = m.state(t1.id);
  assert.ok(s1.spilled > 0, 'derrama al rebasar');
  assert.match(s1.spillColor, /^#[0-9a-f]{6}$/);
  assert.ok(Math.abs(s1.volume + s1.spilled - (10 + 24)) < 1e-6, 'conserva el volumen incluido el derrame');
  tick((a) => a === '%Q0.2', 100);
  assert.equal(m.state(t2.id).volume, 0, 'la válvula cerrada bloquea el desagüe enlazado');
  assert.equal(s1.blockedDrain, true);
  tick((a) => a === '%Q0.2' || a === '%Q0.3', 150);
  assert.ok(m.state(t2.id).volume > 10);
  const floor = P.create('tank', { capacity: 100, level: 40, reverseAddress: '%Q0.2', rate: 10 });
  const f = run([floor], 2, (a) => a === '%Q0.2');
  assert.ok(Math.abs(f.state(floor.id).drained - 20) < 1e-6);
});

test('bomba en seco: se calienta, se quema en menos de 5 s y se puede rearmar', () => {
  const t = P.create('tank', { capacity: 50, level: 0, reverseAddress: '' }), dst = P.create('tank', { capacity: 50, level: 0, reverseAddress: '' });
  const pump = P.create('pump', { sourceId: t.id, targetId: dst.id, address: '%Q0.0', rate: 10, faultAddress: '%I0.9' });
  const m = new P.PlantEngine([t, dst, pump]), s = m.state(pump.id);
  let burnedAt = 0;
  for (let i = 0; i < 400 && !burnedAt; i++) { m.tick(0.02, (a) => a === '%Q0.0'); if (s.burned) burnedAt = (i + 1) * 0.02; }
  assert.ok(burnedAt > 2 && burnedAt <= 5);
  assert.match(s.fault, /seco/);
  assert.equal(m.inputs()['%I0.9'], true);
  m.interact(pump.id, 'repair');
  assert.equal(s.burned, false);
  assert.equal(s.temperature, 25);
});

test('el color de un detector acoplado a una tubería sigue el líquido que circula', () => {
  const src = P.create('water_source', { fluid: 'blue', rate: 10 }), valve = P.create('valve', { address: '%Q0.1' }), pipe = P.create('pipe', { x: 300, y: 100 });
  const tank = P.create('tank', { capacity: 100, level: 0, reverseAddress: '' });
  src.targetId = valve.id; valve.targetId = pipe.id; pipe.targetId = tank.id;
  const sense = P.dockPort(pipe, 'sense'), sensor = P.create('liquid_sensor', { address: '%I0.0', targetId: pipe.id, detectColor: P.FAMILY_SAMPLES.blue });
  sensor.x = sense.x - sensor.width / 2; sensor.y = sense.y - sensor.height / 2;
  const m = new P.PlantEngine([src, valve, pipe, tank, sensor]);
  m.tick(0.02, () => false);
  assert.equal(m.inputs()['%I0.0'], false, 'sin flujo no hay lectura');
  for (let i = 0; i < 20; i++) m.tick(0.02, (a) => a === '%Q0.1');
  assert.equal(m.inputs()['%I0.0'], true);
});

test('un depósito de varias capas entrega primero la inferior y la composición viaja con el líquido', () => {
  const s = { volume: 0, layers: [], mix: 1 };
  P.addLiquid(s, { blue: 10 }); P.addLiquid(s, { yellow: 10 });
  assert.equal(s.layers.length, 2);
  const first = P.takeLiquid(s, 6);
  assert.deepEqual(Object.keys(first), ['blue']);
  assert.ok(Math.abs(s.volume - 14) < 1e-9);
  const rest = P.takeLiquid(s, 8);
  assert.ok(rest.blue > 3.99 && rest.yellow > 3.99);
  assert.equal(P.takeLiquid(s, 100).yellow > 5.9, true);
  assert.equal(s.volume, 0);
  assert.equal(s.layers.length, 0);
});
