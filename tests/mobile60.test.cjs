const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('la carcasa móvil se carga, se precachea y no afecta al escritorio', () => {
  const html = read('public/index.html'), sw = read('public/sw.js'), css = read('public/mobile.css');
  assert.match(html, /<link rel="stylesheet" href="mobile\.css\?v=[\d.]+"/);
  assert.ok(html.indexOf('mobile.css') > html.indexOf('skin.css'), 'mobile.css va después de skin.css (última capa)');
  assert.match(html, /<script defer src="mobile\.js\?v=[\d.]+"/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(sw, /\/mobile\.css\?v=/); assert.match(sw, /\/mobile\.js\?v=/);
  // Todo lo que cambia el diseño lleva html.is-mobile; fuera de él sólo se ocultan los elementos del móvil.
  const outside = css.split('\n').filter((l) => /\{/.test(l) && !/^\s*(html\.is-|html\.is-short|@media|\/\*|\.ms-|\.mb-|\.mobile-|\.library-|\}|from|to)/.test(l) && !/^\s+/.test(l));
  assert.deepEqual(outside.map((l) => l.slice(0, 60)), [], 'reglas de móvil fuera de html.is-mobile');
});

test('la carcasa móvil sólo apoya acciones que existen en la interfaz', () => {
  const js = read('public/mobile.js'), html = read('public/index.html');
  const more = js.slice(js.indexOf('const MORE = ['), js.indexOf('const usable'));
  for (const m of more.matchAll(/\["([a-z-]+)", "[a-z-]+", "[^"]+"\]/g)) {
    const id = m[1];
    // Algunos botones los crean otros módulos al arrancar (Audio, Instalar, huella).
    if (['ui-feedback-toggle', 'app-install', 'identity-badge', 'active-practice-pill'].includes(id)) continue;
    assert.ok(html.includes(`id="${id}"`), `mobile.js apunta a #${id}, que no existe en index.html`);
  }
});
