const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('las cajas creadas durante una simulación tienen un nodo visible y participan en la animación', () => {
  const source = read('public/plant-editor.js');
  assert.match(source, /function syncDynamicObjects\(\)/);
  assert.match(source, /model\.objects\.filter\(\(o\) => o\.spawned\)/);
  assert.match(source, /className = "scene-object dynamic-object"/);
  assert.match(source, /for \(const o of model\.objects\)/);
  assert.match(source, /motionFrom = new Map\(model\.objects/);
});

test('cada equipo de la planta ofrece ayuda contextual desde la propia escena y el inspector', () => {
  const editor = read('public/plant-editor.js');
  const workbench = read('public/workbench.js');
  assert.match(editor, /class="object-help"/);
  assert.match(editor, /id="component-help-trigger"/);
  assert.match(editor, /showPlantLibraryGuide/);
  assert.match(workbench, /function toggleLibrary\(force\)/);
  assert.match(workbench, /toggleInspector, toggleLibrary/);
});

test('el Rack explica su conexión, ocupación y confirma la capacidad guardada', () => {
  const editor = read('public/plant-editor.js');
  assert.match(editor, /class="rack-explainer/);
  assert.match(editor, /Entrada actual/);
  assert.match(editor, /Ocupación ahora/);
  assert.match(editor, /Rack guardado · capacidad \$\{patch\.slots\} piezas/);
});

test('la guía diferencia claramente lo que se observará del resultado ya comprobado', () => {
  const viewer = read('public/practice-plant.js');
  const recorder = read('scripts/course/record.cjs');
  assert.match(viewer, /Qué debes observar ahora/);
  assert.match(viewer, /Resultado comprobado en la planta/);
  assert.match(recorder, /phase: delayed \? 'instruction' : 'result'/);
  assert.match(recorder, /title: `Resultado/);
});
