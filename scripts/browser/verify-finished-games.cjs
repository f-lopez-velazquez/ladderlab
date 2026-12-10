/* Juegos terminados (privados): abre cada .ladder REAL de private/ en la aplicación LOCAL y lo gana con un jugador perfecto
   que usa el teclado real. Comprueba que el archivo carga tal como se guardó, que fija su modalidad, que GANAR (%Q3.0) se
   activa al cumplir la meta sin un solo fallo y que, sin su programa, la app se niega a empezar (control negativo).
   Las soluciones son privadas: este script NUNCA las carga en un sitio publicado y sólo acepta localhost.
   Uso: PORT=3100 node server.js &  ;  NODE_PATH=…/playwright-core node scripts/browser/verify-finished-games.cjs [http://localhost:3100/]
   Variables: FINISHED_DIR (por defecto la carpeta de la versión), ONLY=PalmBeat-SpiderBeat-1Jugador.ladder,… para un subconjunto.
   7.18.0: además del Palm Beat (16 archivos) abre TopoLoco-8Madrigueras.ladder (juego aparte: ocho madrigueras, un topo al azar) y lo gana con un bot de teclado. */
const { chromium } = require('playwright-core'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Owner = require('../palm-beat-owner.cjs');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', dir = process.env.FINISHED_DIR || Owner.FINISHED_DIR;
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) throw new Error('Las soluciones privadas sólo se prueban en la aplicación local; nunca se cargan en un sitio publicado.');
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

async function open(browser, entry, { emptyProgram = false } = {}) {
  const project = JSON.parse(fs.readFileSync(path.join(dir, entry.file), 'utf8'));
  if (emptyProgram) project.rungs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 800 }, serviceWorkers: 'block' }), errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU|WebGL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Automática QA', equipo: 'Equipo QA' });
  await page.goto(url); await page.waitForFunction(() => window.PalmBeatUI && window.CODEGO_BRIDGE); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await page.evaluate(p => CODEGO_BRIDGE.cargarProgramaLadder(p), project), true, entry.file + ': la app no pudo abrir el archivo');
  await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); PalmBeatUI.ensureConfig(); PalmBeatUI.open('home', 'cabinet'); });
  return { page, errors, project };
}

async function winIt(browser, entry) {
  const { page, errors, project } = await open(browser, entry), cfg = project.recreation.palmBeat;
  const loaded = await page.evaluate(() => ({
    game: project.recreation.game, edition: project.recreation.palmBeat.edition, players: PalmBeatUI.config.players, locked: PalmBeatUI.config.playersLocked,
    elements: project.rungs.reduce((n, r) => n + r.elementos.length + (r.ramaParalela || []).length, 0), lockedLabel: document.querySelector('#palm-beat .pb-locked-mode')?.textContent || '',
    pins: ['%I0.0', '%I0.1', '%I0.2', '%I0.3', '%Q1.0', '%Q1.1', '%Q1.2', '%Q1.3'].map(a => project.tablaMapeo[a]?.pin).join(','),
  }));
  assert.equal(loaded.game, 'palmbeat'); assert.equal(loaded.edition, cfg.edition); assert.equal(loaded.players, entry.players, 'modalidad'); assert.equal(loaded.locked, true, 'la modalidad debe quedar fija');
  assert.equal(loaded.elements, entry.players * 6, 'tamaño del programa'); assert.equal(loaded.pins, '2,3,4,5,8,9,10,11', 'mapa Arduino Uno guardado');
  assert.match(loaded.lockedLabel, entry.players === 1 ? /^1 jugador/ : /^2 jugadores/, 'la pantalla de inicio muestra la modalidad fija');
  // Jugador perfecto por el teclado real (misma técnica que verify-palm7150.cjs).
  await page.evaluate(() => {
    window.__held = null; const original = PalmBeat.Game.prototype.beforeScan;
    PalmBeat.Game.prototype.beforeScan = function (now, raw) {
      if (this.state === 'playing' && !window.__held) {
        const t = this.time(now), note = this.notes.find(n => n.status === 'pending' && n.at - t < 55 && n.at - t > -20);
        if (note) { window.__held = note.id; const keys = note.lanes.map(l => PalmBeatUI.config.keys[l]), send = type => keys.forEach(key => document.querySelector('#palm-beat').dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })));
          send('keydown'); setTimeout(() => { send('keyup'); setTimeout(() => { window.__held = null; }, 120); }, 130); }
      }
      return original.call(this, now, raw);
    };
  });
  await page.locator('#pb-play').click();
  await page.waitForFunction(() => PalmBeatUI.game && ['countdown', 'playing'].includes(PalmBeatUI.game.state), null, { timeout: 20000 });
  await page.waitForFunction(() => ['complete', 'gameover'].includes(PalmBeatUI.game.state), null, { timeout: 150000, polling: 500 });
  const result = await page.evaluate(() => { const g = PalmBeatUI.game; return { state: g.state, perfect: g.stats.perfect, target: g.level.perfectTarget, hits: g.stats.hits, misses: g.stats.misses, stage: g.stats.stage, win: !!engine.leerValor('%Q3.0'), lose: !!engine.leerValor('%Q3.1'), error: g.lastError }; });
  await page.close();
  assert.deepEqual(errors, [], entry.file + ' consola');
  assert.equal(result.state, 'complete', `${entry.file}: ${JSON.stringify(result)}`); assert.equal(result.misses, 0); assert.ok(result.perfect >= result.target); assert.equal(result.win, true, 'GANAR %Q3.0'); assert.equal(result.lose, false, 'PERDER %Q3.1');
  return { file: entry.file, players: loaded.players, edition: loaded.edition, elements: loaded.elements, ...result };
}

// ── Topo Loco (7.18.0) ───────────────────────────────────────────────────────────────────────────────────────
async function openTopo(browser, entry, { emptyProgram = false } = {}) {
  const project = JSON.parse(fs.readFileSync(path.join(dir, entry.file), 'utf8'));
  if (emptyProgram) project.rungs = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 800 }, serviceWorkers: 'block' }), errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU|WebGL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Automática QA', equipo: 'Equipo QA' });
  await page.goto(url); await page.waitForFunction(() => window.TopoUI && window.CODEGO_BRIDGE); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await page.evaluate(p => CODEGO_BRIDGE.cargarProgramaLadder(p), project), true, entry.file + ': la app no pudo abrir el archivo');
  await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); TopoUI.ensureConfig(); TopoUI.open('home', 'cabinet'); });
  await page.waitForFunction(() => document.querySelector('#topo')?.open);
  return { page, errors, project };
}
async function winTopo(browser, entry) {
  const { page, errors } = await openTopo(browser, entry);
  const loaded = await page.evaluate(() => ({ game: project.recreation.game, title: TopoUI.config.title, keys: TopoUI.config.keys.join(''), elements: project.rungs.reduce((n, r) => n + r.elementos.length + (r.ramaParalela || []).length, 0), plant: project.plant.length,
    pins: [...TopoGame.BUTTONS, ...TopoGame.LEDS, TopoGame.VIBRATOR].map(a => project.tablaMapeo[a]?.pin).join(','), virtual: [...TopoGame.MOLES, ...TopoGame.HAMMERS, ...TopoGame.ALL_RESULTS].every(a => project.tablaMapeo[a]?.pin == null) }));
  assert.equal(loaded.game, 'topo'); assert.equal(loaded.title, 'TOPO LOCO'); assert.equal(loaded.elements, 24, 'tamaño del programa: 8 circuitos × 3'); assert.equal(loaded.pins, '2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18', 'mapa Arduino Uno guardado'); assert.equal(loaded.virtual, true, 'topos, martillos y resultados siguen virtuales');
  await page.evaluate(() => {
    const b = window.__bot = { done: new Set(), hole: -1, until: 0 };
    window.__botTimer = setInterval(() => { const g = TopoUI.game; if (!g || g.state !== 'playing') return; const now = performance.now(), m = g.mole, key = h => TopoUI.config.keys[h], send = (type, h) => document.querySelector('#topo').dispatchEvent(new KeyboardEvent(type, { key: key(h), bubbles: true }));
      if (b.hole >= 0 && now >= b.until) { send('keyup', b.hole); b.hole = -1; }
      if (b.hole < 0 && m && m.status === 'pending' && g.time(now) - m.appearAt >= 220 && !b.done.has(m.id)) { b.done.add(m.id); b.hole = m.hole; b.until = now + 110; send('keydown', m.hole); } }, 6);
  });
  await page.locator('#tp-play').click(); await page.waitForFunction(() => TopoUI.game && ['countdown', 'playing'].includes(TopoUI.game.state), null, { timeout: 20000 });
  await page.waitForFunction(() => ['complete', 'gameover'].includes(TopoUI.game.state), null, { timeout: 120000, polling: 250 });
  const result = await page.evaluate(() => { const g = TopoUI.game; return { state: g.state, hits: g.stats.hits, goal: g.level.goal, misses: g.stats.misses, perfect: g.stats.perfect, win: !!engine.leerValor('%Q3.0'), lose: !!engine.leerValor('%Q3.1'), error: g.lastError }; });
  await page.close();
  assert.deepEqual(errors, [], entry.file + ' consola');
  assert.equal(result.state, 'complete', `${entry.file}: ${JSON.stringify(result)}`); assert.equal(result.misses, 0); assert.equal(result.hits, result.goal); assert.equal(result.win, true, 'GANAR %Q3.0'); assert.equal(result.lose, false, 'PERDER %Q3.1');
  return { file: entry.file, game: 'topo', elements: loaded.elements, ...result };
}
async function controlTopo(browser, entry) {
  const { page, errors } = await openTopo(browser, entry, { emptyProgram: true });
  await page.locator('#tp-play').click(); await page.locator('#tp-test-results').waitFor({ timeout: 20000 });
  const text = await page.locator('#tp-test-results').textContent(), running = await page.evaluate(() => running), started = await page.evaluate(() => !!TopoUI.game && ['countdown', 'playing'].includes(TopoUI.game.state));
  await page.close();
  assert.equal((text.match(/REVISAR/g) || []).length, 8); assert.equal(running, false); assert.equal(started, false); assert.deepEqual(errors, []);
  return { control: 'sin programa, la app no empieza', file: entry.file, avisos: 8 };
}

async function control(browser, entry) {
  const { page, errors } = await open(browser, entry, { emptyProgram: true });
  await page.locator('#pb-play').click(); await page.locator('#pb-test-results').waitFor({ timeout: 20000 });
  const text = await page.locator('#pb-test-results').textContent(), running = await page.evaluate(() => running), started = await page.evaluate(() => !!PalmBeatUI.game && ['countdown', 'playing'].includes(PalmBeatUI.game.state));
  await page.close();
  assert.match(text, /REVISAR/); assert.equal(running, false); assert.equal(started, false); assert.deepEqual(errors, []);
  return { control: 'sin programa, la app no empieza', file: entry.file, avisos: (text.match(/REVISAR/g) || []).length };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CODEGO_BROWSER || '/usr/bin/chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] }), entries = Owner.FINISHED.filter(e => !only || only.has(e.file)), report = [];
  try {
    for (const entry of entries) { const r = entry.topo ? await winTopo(browser, entry) : await winIt(browser, entry); report.push(r); console.log('OK', JSON.stringify(r)); }
    const palm = entries.find(e => !e.topo), topo = entries.find(e => e.topo);
    if (palm) console.log('OK', JSON.stringify(await control(browser, palm)));
    if (topo) console.log('OK', JSON.stringify(await controlTopo(browser, topo)));
  } finally { await browser.close(); }
  console.log(`OK ${report.length} juegos terminados ganados con 0 fallos en la aplicación`);
})().catch(e => { console.error(e); process.exit(1); });
