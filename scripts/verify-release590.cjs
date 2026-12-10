// Verificación de sólo lectura tras publicar: el precaché del service worker, el portal y los materiales publicados deben coincidir byte a byte
// con lo que se construyó, y las soluciones privadas deben seguir ausentes (404).
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { version } = require('../package.json');
const roots = [
  ['https://study-do.web.app/', 'public'],
  ['https://zolvek.com.mx/productos/codego-industrial/app/', '../zolvek-mx/stitch/site/productos/codego-industrial/app'],
];
// Los recursos que el service worker precachea son los que el alumno necesita sin conexión.
const sw = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
const assets = new Function(`return ${sw.slice(sw.indexOf('const ASSETS = [') + 15, sw.indexOf('];', sw.indexOf('const ASSETS = [')) + 1)}`)()
  .map((a) => a.replace(/\?v=.*$/, '').replace(/^\//, ''));
const files = [...new Set([...assets.map((a) => (a === '' ? 'index.html' : a.endsWith('/') ? a + 'index.html' : a)), 'sw.js', 'pwa.js'])];
const privateFiles = ['private/PalmBeat-1Jugador.ladder','private/PalmBeat-2Jugadores.ladder','private/PalmBeat-Propietario.ladder', 'scripts/palm-beat-owner.cjs', 'PalmBeat-Propietario.ladder', 'private/carrera-cuatro-caballos.ladder', 'private/cruce-cuatro-semaforos.ladder', 'tmp/arcade556/horses.ladder', 'scripts/course/practices/p01.cjs'];
(async () => {
  assert.match(sw, new RegExp(`ladderlab-${version.replace(/\./g, '\\.')}`), 'el caché del service worker no lleva la versión del paquete');
  for (const [base, root] of roots) {
    for (const file of files) {
      const r = await fetch(new URL(file === 'index.html' ? '' : file.replace(/index\.html$/, ''), base));
      assert.equal(r.status, 200, base + file);
      assert.ok(Buffer.from(await r.arrayBuffer()).equals(fs.readFileSync(path.join(root, file))), `recurso desactualizado: ${base + file}`);
    }
    for (const file of privateFiles) {
      const r = await fetch(new URL(file, base));
      assert.notEqual(r.status, 200, `recurso privado expuesto: ${base + file}`);
    }
    console.log(JSON.stringify({ base, matchingFiles: files.length, version, privateNotPublished: privateFiles.length }));
  }
  const home = await fetch('https://zolvek.com.mx/');
  assert.equal(home.status, 200);
  console.log('Zolvek home: HTTP 200');
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
