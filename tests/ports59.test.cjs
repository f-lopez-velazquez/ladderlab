const { test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/plant-engine');
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('cada puerto declarado tiene medio, rol y boca y su posición gira con el objeto', () => {
  let ports = 0;
  for (const type of Object.keys(P.CATALOG)) for (const rotation of [0, 90, 180, 270]) {
    const o = P.create(type, { x: 100, y: 100, rotation });
    for (const [name, d] of Object.entries(P.portDefs(o))) {
      assert.ok(['cargo', 'liquid'].includes(d.medium), `${type}.${name} medio`);
      assert.ok(['in', 'out', 'mount', 'surface', 'sense', 'wall'].includes(d.role), `${type}.${name} rol`);
      assert.ok(['l', 'r', 'u', 'd'].includes(d.dir), `${type}.${name} boca`);
      assert.ok(d.label && d.hint.length > 12, `${type}.${name} texto`);
      const w = P.dockPort(o, name), back = P.toLocal(o, w.x, w.y);
      near(back.x, d.x); near(back.y, d.y);
      const dir = P.portDir(o, name);
      near(Math.hypot(...dir), 1);
      ports++;
    }
  }
  assert.ok(ports > 80);
});

test('una banda se acopla a un desviador: atrae, enlaza y orienta la pieza que se gira', () => {
  const belt = P.create('conveyor', { x: 200, y: 400, width: 400, height: 100 });
  const div = P.create('diverter', { x: 630, y: 340 });
  const probe = P.magneticProbe(div, 630, 340, [belt]);
  assert.ok(probe.snap);
  assert.equal(probe.snap.fromPort, 'in'); assert.equal(probe.snap.toPort, 'out');
  Object.assign(div, { x: probe.snap.x, y: probe.snap.y }); probe.snap.apply();
  assert.equal(belt.destinationId, div.id);
  const a = P.dockPort(belt, 'out'), b = P.dockPort(div, 'in');
  near(a.x, b.x); near(a.y, b.y);
  div.rotation = 90; // el imán la devuelve a la orientación correcta
  const again = P.magneticProbe(div, 640, 330, [belt]);
  assert.ok(again.snap); assert.equal(again.snap.rotation, 0);
});

test('lo que no encaja se rechaza con un motivo en español: tubería con banda, salida con salida', () => {
  const belt = P.create('conveyor', { x: 200, y: 400, width: 400, height: 100 });
  const pipe = P.create('pipe', { x: 610, y: 400 });
  const r = P.magneticProbe(pipe, 610, 400, [belt]);
  assert.equal(r.snap, null); assert.ok(r.repel);
  assert.match(r.repel.reason, /líquido/); assert.match(r.repel.reason, /piezas/);
  assert.ok(Math.hypot(r.repel.push.x, r.repel.push.y) > 0.99);
  const other = P.create('conveyor', { x: 600, y: 400, width: 300, height: 100, rotation: 180 });
  const rr = P.magneticProbe(other, 605, 400, [belt]);
  assert.match(rr.repel.reason, /dos salidas|Dos salidas/i);
});

test('mezcladora y detector se acoplan a la tapa y a las paredes del depósito (con giro automático a 180°)', () => {
  const tank = P.create('tank', { x: 800, y: 200 });
  const mixer = P.create('mixer', { x: 850, y: 100 }), f = P.dockPort(mixer, 'mount'), top = P.dockPort(tank, 'top');
  mixer.x += top.x - f.x + 12; mixer.y += top.y - f.y - 20;
  const m = P.magneticProbe(mixer, mixer.x, mixer.y, [tank]);
  assert.equal(m.snap.toPort, 'top'); assert.equal(m.snap.kind, 'mount'); assert.equal(m.snap.rotation, 0);
  m.snap.apply(); assert.equal(mixer.targetId, tank.id);
  const sensor = P.create('liquid_sensor', { x: 1030, y: 330 });
  const s = P.magneticProbe(sensor, 1030, 330, [tank]);
  assert.equal(s.snap.toPort, 'wallR'); assert.equal(s.snap.rotation, 180);
  const left = P.magneticProbe(P.create('liquid_sensor', { x: 700, y: 330 }), 700, 330, [tank]);
  assert.equal(left.snap.toPort, 'wallL'); assert.equal(left.snap.rotation, 0);
});

test('el codo entra por la tapa del depósito y la lista de enlaces expone las dos bocas con su holgura', () => {
  const tank = P.create('tank', { x: 800, y: 200 }), el = P.create('pipe_elbow', { x: 700, y: 100 });
  const out = P.dockPort(el, 'out'), top = P.dockPort(tank, 'in_top');
  el.x += top.x - out.x + 10; el.y += top.y - out.y - 30;
  const c = P.magneticProbe(el, el.x, el.y, [tank]).snap;
  assert.equal(c.toPort, 'in_top');
  Object.assign(el, { x: c.x, y: c.y }); c.apply();
  const [link] = P.links([el, tank]);
  assert.equal(link.kind, 'liquid'); assert.equal(link.toPort, 'in_top'); assert.ok(link.gap < 1e-6);
  assert.equal(P.looseLinks(el, [el, tank], 90).length, 0);
  el.x += 400;
  assert.equal(P.looseLinks(el, [el, tank], 90).length, 1);
});

test('las ofertas de acople marcan qué puertos aceptan la pieza que se arrastra', () => {
  const belt = P.create('conveyor'), tank = P.create('tank'), pipe = P.create('pipe');
  const offers = P.dockOffers(pipe, [belt, tank]);
  const get = (id, port) => offers.find((o) => o.id === id && o.port === port);
  assert.equal(get(tank.id, 'in').ok, true);
  assert.equal(get(tank.id, 'in_top').ok, true);
  assert.equal(get(tank.id, 'out').ok, true);
  assert.equal(get(belt.id, 'in').ok, false);
  assert.match(get(belt.id, 'in').reason, /líquido/);
  assert.equal(get(tank.id, 'top').ok, false);
});

test('reglas de acople simétricas: arrastrar cualquiera de los dos extremos encuentra el mismo par de puertos', () => {
  const pairs = [['water_source', 'pump'], ['tank', 'pump'], ['pump', 'valve'], ['valve', 'tank'], ['pipe_elbow', 'tank'], ['conveyor', 'rack'], ['pallet_lift', 'conveyor'], ['diverter', 'chute']];
  for (const [a, b] of pairs) {
    const found = [];
    for (const reverse of [false, true]) {
      const A = P.create(a, { x: 1500, y: 1500 }), B = P.create(b, { x: 1500 + P.CATALOG[a].w + 60, y: 1500 });
      const moving = reverse ? A : B, fixed = reverse ? B : A;
      const hit = P.magneticSnap(moving, moving.x, moving.y, [fixed], 400);
      assert.ok(hit, `${a}/${b}/${reverse}`);
      found.push([reverse ? hit.fromPort : hit.toPort, reverse ? hit.toPort : hit.fromPort].join('>'));
    }
    assert.equal(found[0], found[1], `${a}/${b}: ${found.join(' vs ')}`);
  }
});
