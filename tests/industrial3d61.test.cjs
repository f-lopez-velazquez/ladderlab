const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const I3D = require('../public/industrial-3d.js');
const { loadAll } = require('../scripts/course/load.cjs');
const { build } = require('../scripts/course/runner.cjs');

test('las 40 prácticas producen una maqueta 3D finita con sus equipos señalados', () => {
  for (const def of loadAll()) {
    const { starter } = build(def);
    const signals = Object.entries(starter.tablaMapeo).map(([address, value]) => ({ address, name: value.nombre }));
    const model = I3D.sceneModel(starter.plant, signals);
    assert.ok(model.devices.length > 0, `P${def.id}: equipos`);
    assert.ok(model.signalDevices.length > 0, `P${def.id}: marcadores`);
    const mapped = new Set(model.signalDevices.flatMap((device) => device.addresses));
    for (const signal of signals) assert.ok(mapped.has(signal.address), `P${def.id}: la señal ${signal.address} no tiene equipo 3D`);
    assert.ok(model.floor.w > 0 && model.floor.d > 0, `P${def.id}: piso`);
    for (const device of model.devices) {
      for (const value of [device.x, device.z, device.w, device.d, device.h]) assert.ok(Number.isFinite(value), `P${def.id}: geometría finita`);
      assert.ok(device.w > 0 && device.d > 0 && device.h > 0, `P${def.id}: volumen visible`);
    }
    for (const view of ['perspective', 'front', 'side', 'top']) {
      const projection = I3D.projector(880, 420, model, I3D.cameraFor(view));
      for (const device of model.devices) {
        const p = projection.project(device.x, device.h, device.z);
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.depth), `P${def.id}: cámara ${view}`);
      }
    }
  }
});

test('el distribuidor de marcadores evita que dos etiquetas compactas se tapen', () => {
  const raw = Array.from({ length: 24 }, (_, index) => ({ x: 220 + index % 3, y: 130 + index % 4, index }));
  const placed = I3D.layoutMarkers(raw, 640, 360, 10);
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
    const a = placed[i], b = placed[j];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 20, `marcadores ${i}/${j}`);
  }
});

test('el visor 3D es independiente de la escenografía y el carrusel cambia de escena manualmente', () => {
  const source = fs.readFileSync(require.resolve('../public/storyboard.js'), 'utf8');
  assert.match(source, /Industrial3D\.mount/);
  assert.match(source, /activeTab = "comic"/);
  assert.match(source, /Contexto ilustrado/);
  assert.match(source, /balloon: false/);
  assert.match(source, /Siguiente escena/);
  assert.doesNotMatch(source, /setInterval|startAuto|sb-play-toggle/);
  const isoBlock = source.slice(source.indexOf('function mountIsometric'), source.indexOf('host.addEventListener'));
  assert.doesNotMatch(isoBlock, /ComicScene\.mount/);
  const viewer = fs.readFileSync(require.resolve('../public/industrial-3d.js'), 'utf8');
  assert.match(viewer, /vendor\/three\.module\.js/, 'el visor carga Three.js localmente y sin depender de un CDN');
  assert.match(viewer, /source\.frames/, 'el 3D consume la grabación completa, no sólo una imagen inicial');
  assert.match(viewer, /i3d-play-label">Reproducir/);
  for (const file of ['three.module.js', 'three.core.js', 'three.LICENSE.txt']) assert.ok(fs.existsSync(require.resolve(`../public/vendor/${file}`)), `${file} está publicado`);
});
