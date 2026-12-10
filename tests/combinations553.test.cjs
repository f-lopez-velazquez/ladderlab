const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const P = require('../public/plant-engine');
const S = require('../public/project');
const D = require('../public/diagnostics');
const G = require('../public/ladder-geometry');
const { LadderEngine } = require('../public/ladder-engine');
const types = Object.keys(P.CATALOG);
const angles = [-180, -90, -45, 0, 30, 90, 135, 180];
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
function finite(value, path = '') {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), path);
  else if (value && typeof value === 'object')
    for (const [key, v] of Object.entries(value)) finite(v, path + '.' + key);
}

test('37 tipos × 8 giros: coordenadas inversas, límites, resize anclado y reapertura', () => {
  for (const type of types) for (const rotation of angles) {
    const o = P.create(type, { x: 900, y: 900, rotation });
    for (const [x, y] of [[0, 0], [o.width, o.height], [o.width / 2, o.height / 2]]) {
      const p = P.toWorld(o, x, y), local = P.toLocal(o, p.x, p.y), box = P.bounds(o);
      close(local.x, x); close(local.y, y);
      assert.ok(p.x >= box.x - 1e-7 && p.x <= box.x + box.width + 1e-7);
      assert.ok(p.y >= box.y - 1e-7 && p.y <= box.y + box.height + 1e-7);
    }
    for (const [dx, dy] of [[70, -30], [-2000, 3000], [0, 0]]) {
      const resized = { ...o, ...P.resized(o, dx, dy, 10) };
      const a = P.toWorld(o, 0, 0), b = P.toWorld(resized, 0, 0);
      close(a.x, b.x); close(a.y, b.y); finite(resized);
      assert.ok(resized.width >= 32 && resized.width <= 1200);
      assert.ok(resized.height >= 28 && resized.height <= 900);
    }
    const [reopened] = P.normalize(JSON.parse(JSON.stringify([o])));
    assert.equal(reopened.rotation, rotation);
    assert.equal(reopened.type, type);
  }
});

test('1.369 pares de tipos × 4 rotaciones × 4 estados de E/S: modelo finito y reiniciable', () => {
  let cases = 0;
  for (const a of types) for (const b of types) for (const rotation of [0, 45, 90, 180]) {
    const objects = [P.create(a, { x: 400, y: 400, rotation }), P.create(b, { x: 450, y: 400, rotation: -rotation })];
    const model = new P.PlantEngine(objects);
    assert.equal(P.overlaps(...objects), P.overlaps(...objects.slice().reverse()));
    for (let mask = 0; mask < 4; mask++) {
      for (const o of objects) model.interact(o.id, mask & 1 ? 'press' : 'release');
      for (let scan = 0; scan < 4; scan++) model.tick(.02, address => mask & 2 ? true : address === '%Q0.1');
      for (const [id, state] of model.states) finite(state, `${a}/${b}/${rotation}/${mask}/${id}`);
      for (const value of Object.values(model.inputs())) assert.equal(typeof value, 'boolean');
      cases++;
    }
    model.release(); model.reset(objects); model.tick(.02, () => false);
    for (const state of model.states.values()) finite(state);
  }
  assert.equal(cases, types.length ** 2 * 16);
});

test('piezas montadas conservan posición relativa al mover, girar y redimensionar su cinta', () => {
  for (const from of angles) for (const to of angles) {
    const belt = P.create('conveyor', { x: 900, y: 900, rotation: from });
    const cargo = P.create('cargo', { x: 1000, y: 900 });
    P.attach(cargo, belt);
    const before = P.toLocal(belt, cargo.x + cargo.width / 2, cargo.y + cargo.height / 2);
    const after = { ...belt, x: 1000, y: 1100, rotation: to, width: belt.width * 1.25 };
    P.transformMounted(cargo, belt, after);
    const local = P.toLocal(after, cargo.x + cargo.width / 2, cargo.y + cargo.height / 2);
    close(local.x / after.width, before.x / belt.width);
    close(local.y, -cargo.height / 2);
    assert.equal(cargo.rotation, to);
  }
});

test('todos los efectos de imagen se conservan al guardar y abrir, incluidos giro y ambos', () => {
  for (const imageEffect of ['none', 'glow', 'fade', 'rotate', 'both']) {
    const image = P.create('image', { interactive: true, address: '%Q0.0', imageEffect });
    assert.equal(P.normalize([image])[0].imageEffect, imageEffect);
  }
});

test('todas las entradas internas validan rango y detectan fuentes duplicadas', () => {
  for (const field of P.INPUT_FIELDS) {
    for (const bad of ['%I99.9', '%Q0.0', 42])
      assert.throws(() => P.normalize([P.create('elevator', { [field]: bad })]), /sensor interno/);
    const a = P.create('elevator', { [field]: '%I0.0' }), b = P.create('elevator', { [field]: '%I0.0' });
    assert.ok(D.validate({ rungs: [], plant: [a, b] }, false).some(i => /dos fuentes/.test(i.message)), field);
  }
  assert.throws(() => P.normalize([P.create('sensor', {address:'%Q0.0'})]), /incompatible/);
});

test('acoples de materiales y fluidos coinciden en sus puertos con 64 pares de giros y ambos sentidos de arrastre', () => {
  const pairs = [['conveyor','conveyor'], ['conveyor','chute'], ['conveyor','diverter'],
    ['diverter','rack'], ['diverter','pallet_lift'], ['diverter','conveyor'],
    ['water_source','pump'], ['tank','pump'], ['pump','pipe'], ['pipe','pipe_elbow'],
    ['pipe_elbow','valve'], ['valve','tank']];
  for (const [a, b] of pairs) for (const ra of angles) for (const rb of angles) for (const reverse of [false,true]) {
    const source = P.create(a, { x: 3000, y: 3000, rotation: ra });
    const dest = P.create(b, { x: 3300, y: 3000, rotation: rb });
    const out = P.dockPort(source, a === 'diverter' ? 'out_a' : 'out'), input = P.dockPort(dest, 'in');
    dest.x += out.x - input.x + 3; dest.y += out.y - input.y + 2;
    const moving = reverse ? source : dest;
    const found = P.magneticSnap(moving, moving.x, moving.y, [source,dest]);
    assert.ok(found, `${a}/${b}/${ra}/${rb}`);
    Object.assign(moving, { x: found.x, y: found.y }); found.apply();
    const from = P.dockPort(moving, found.fromPort), to = P.dockPort(found.target, found.toPort);
    close(from.x, to.x); close(from.y, to.y);
    assert.ok([source.destinationId, source.alternateId, source.targetId, source.sourceId].includes(dest.id) ||
      [dest.destinationId, dest.alternateId, dest.targetId, dest.sourceId].includes(source.id), `${a}/${b}/${ra}/${rb}/${reverse}`);
  }
});

test('las prácticas vacías diagnostican falta de programa sin inventar instrucciones desconectadas', () => {
  const catalog = JSON.parse(fs.readFileSync('public/practicas/catalogo.json'));
  assert.ok(catalog.length >= 2);
  for (const item of catalog) {
    const p = S.normalizeProject(JSON.parse(fs.readFileSync(`public/practicas/${item.file}`)));
    p.rungs = [G.continuous(p.rungs)];
    const issues = D.validate(p, false);
    assert.ok(issues.some(i => /por programar/.test(i.message)), item.id);
    assert.ok(!issues.some(i => /sin camino/.test(i.message)), item.id);
  }
});

test('NA/NC × TON/TOF/TP/CTU/CTD × contactos de memoria: reapertura y orden del grafo', () => {
  const blocks = Object.keys(S.TYPES).filter(t => /^(temporizador|contador)_/.test(t));
  for (const block of blocks) {
    for (const contact of ['contacto_no', 'contacto_nc']) for (const memory of ['contacto_no', 'contacto_nc']) {
      const timer = block.startsWith('temporizador');
      const rung = G.asGraph({ id: 'r', ramaParalela: [], elementos: [
        { id: 'i', tipo: contact, direccion: '%I0.0' },
        { id: 'm', tipo: memory, direccion: '%M0.0' },
        { id: 't', tipo: block, direccion: timer ? 'T1.0' : 'C0', presetMs: 60, preset: 2 },
        { id: 'q', tipo: 'bobina', direccion: '%Q0.0' }
      ] });
      const a = new LadderEngine(), b = new LadderEngine();
      a.rungs = [rung]; b.rungs = [JSON.parse(JSON.stringify({ ...rung, elementos: [...rung.elementos].reverse() }))];
      for (let scan = 0; scan < 120; scan++) {
        for (const engine of [a, b]) {
          engine.forzarEntrada('%I0.0', scan % 15 < 8);
          engine.memorias['%M0.0'] = scan % 31 < 16;
          engine.ejecutarCiclo(scan * 20);
        }
        assert.equal(a.leerValor('%Q0.0'), b.leerValor('%Q0.0'), `${block}/${contact}/${memory}/${scan}`);
      }
    }
  }
});
