const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const release=require('../package.json').version.replace(/\./g,'\\.');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('la demostración usa una barra compacta con iconos y nombres accesibles', () => {
  const source = read('public/practice-plant.js');
  assert.match(source, /class="demo-commandbar"/);
  assert.match(source, /height:30px;min-height:30px/);
  assert.match(source, /aria-label="Volver al inicio"/);
  assert.match(source, /aria-label="Paso anterior"/);
  assert.doesNotMatch(source, /data-demo="reset">Volver al inicio/);
});

test('toda entrada al visor 3D avisa en rojo que es experimental', () => {
  const storyboard = read('public/storyboard.js');
  const viewer = read('public/industrial-3d.js');
  const css = read('public/storyboard.css');
  assert.match(storyboard, /sb-experimental-badge/);
  assert.match(storyboard, /3D experimental\./);
  assert.match(viewer, /i3d-experimental/);
  assert.match(viewer, /Vista 3D experimental/);
  assert.match(css, /#b42318/);
});

test('las acciones de las tarjetas no pueden salirse de su tarjeta', () => {
  const css = read('public/skin.css');
  const main = read('public/main.js');
  assert.match(css, /\.practice-card \{ min-width: 0; \}/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\) minmax\(72px, \.78fr\) auto/);
  assert.match(main, /Ver guía<\/button>/);
  assert.match(main, /button-download-practice/);
});

test('el clic derecho abre acciones propias según el contexto', () => {
  const menu = read('public/context-menu.js');
  const index = read('public/index.html');
  const sw = read('public/sw.js');
  assert.match(menu, /addEventListener\("contextmenu"/);
  assert.match(menu, /event\.preventDefault\(\)/);
  assert.match(menu, /popover/);
  assert.match(menu, /showPopover/);
  for (const label of ['Instrucción Ladder', 'Equipo de planta', '3D experimental', 'Práctica ', 'Editar texto']) assert.match(menu, new RegExp(label));
  assert.match(index, new RegExp('context-menu\\.js\\?v='+release));
  assert.match(sw, new RegExp('context-menu\\.js\\?v='+release));
});

test('la aplicación instalada conserva marca, icono seguro y arranque propio', () => {
  const html = read('public/index.html');
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  const boot = read('public/boot-ui.js');
  const css = read('public/boot.css');
  const sw = read('public/sw.js');
  assert.match(html, /id="app-boot"/);
  assert.match(html, /apple-mobile-web-app-title/);
  assert.match(boot, /codego-ready/);
  assert.match(css, /prefers-reduced-motion/);
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.sizes === '512x512'));
  assert.match(sw, /icon-maskable-512\.png/);
  assert.match(sw, new RegExp('boot-ui\\.js\\?v='+release));
});
