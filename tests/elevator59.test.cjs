const { test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/plant-engine');

function rig(patch = {}) {
  const el = P.create('elevator', { manualDoor: true, address: '%Q0.0', reverseAddress: '%Q0.1', doorOpenAddress: '%Q0.2', doorCloseAddress: '%Q0.3', doorClosedAddress: '%I0.9', doorAddress: '%I0.8', travel: 4, ...patch });
  const m = new P.PlantEngine([el]), s = m.state(el.id);
  let on = new Set();
  return { m, s, el, set: (...a) => (on = new Set(a)), run: (sec) => { for (let i = 0; i < sec * 50; i++) m.tick(0.02, (a) => on.has(a)); } };
}

test('puertas por mando: la cabina sólo se mueve con la puerta cerrada y los sensores de puerta reflejan su posición', () => {
  const r = rig();
  r.set('%Q0.0'); r.run(2);
  assert.ok(Math.abs(r.s.position - 0.5) < 0.01);
  assert.equal(r.s.hazard, '');
  r.set(); r.run(0.2);
  r.set('%Q0.2'); r.run(1);
  assert.equal(r.s.doorPosition, 1);
  assert.equal(r.m.inputs()['%I0.8'], true);
  assert.equal(r.m.inputs()['%I0.9'], false);
  r.set('%Q0.0', '%Q0.2'); r.run(0.3);
  assert.equal(r.s.hazard, 'move-door-open');
  assert.match(r.s.fault, /Enclavamiento/);
  const before = r.s.position;
  r.run(0.3); assert.equal(r.s.position, before, 'el enclavamiento impide salir');
  r.set('%Q0.3'); r.run(1.5);
  assert.equal(r.m.inputs()['%I0.9'], true);
  assert.equal(r.s.fault, '');
});

test('abrir la puerta con la cabina en marcha dispara el freno de emergencia y es una falla de seguridad', () => {
  const r = rig();
  r.set('%Q0.0'); r.run(0.5);
  r.set('%Q0.0', '%Q0.2'); r.run(0.1);
  assert.equal(r.s.hazard, 'door-moving');
  assert.match(r.s.fault, /Freno de emergencia/);
  r.set('%Q0.0'); r.run(0.5);
  assert.equal(r.s.carMoving, false, 'la cabina queda frenada');
  r.set(); r.run(3.5);
  assert.equal(r.s.fault, '');
});

test('abrir y cerrar la puerta a la vez es un conflicto que no mueve la puerta', () => {
  const r = rig();
  r.set('%Q0.2', '%Q0.3'); r.run(0.5);
  assert.equal(r.s.hazard, 'door-conflict');
  assert.equal(r.s.doorPosition, 0);
});

test('sin puertas por mando el elevador conserva su comportamiento automático', () => {
  const r = rig({ manualDoor: false });
  r.s.doorPosition = 1;
  r.set('%Q0.0'); r.run(0.1);
  assert.ok(r.s.doorPosition < 1, 'cierra sola antes de salir');
  r.run(3);
  assert.ok(r.s.position > 0.5);
});
