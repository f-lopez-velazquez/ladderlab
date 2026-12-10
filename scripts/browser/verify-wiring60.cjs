/* Cableado del Ladder 6.0 en navegador real (ratón real, sin reloj falso): arrastrar un cable hasta un componente muy lejano (la hoja se
   desplaza sola), soltar sobre el cuerpo del componente o sobre otro cable, destinos resaltados, tocar-y-tocar, teclado, rechazo de ciclos,
   cancelar con Esc o tocando el fondo, y táctil. Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-wiring60.cjs [url] */
const { chromium, assert, base, arg } = require('./lib60.cjs');
const log = (...a) => console.log(...a);
const only = (arg('--only', '') || '').split(',').filter(Boolean);

// Programa con elementos muy separados en vertical y sin cables: A (arriba), B, C y D lejos de A.
const PROGRAM = {
  board: 'uno', nombre: 'Cableado', tablaMapeo: {}, plant: [],
  rungs: [{ id: 'plano', comentario: 'Plano de control', freeLayout: true, ramaParalela: [], connections: [], elementos: [
    { id: 'A', tipo: 'contacto_no', direccion: '%I0.0', x: 160, y: 60 },
    { id: 'B', tipo: 'contacto_no', direccion: '%I0.1', x: 420, y: 1500 },
    { id: 'C', tipo: 'contacto_nc', direccion: '%I0.2', x: 420, y: 700 },
    { id: 'D', tipo: 'bobina', direccion: '%Q0.0', x: 760, y: 1500 },
    { id: 'E', tipo: 'bobina', direccion: '%Q0.1', x: 760, y: 60 },
  ] }],
};

async function setup(browser, { touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 }, serviceWorkers: 'block', hasTouch: touch, isMobile: false });
  await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon|ERR_/.test(m.text())) errors.push(m.text()); });
  await page.goto(base);
  await page.waitForFunction(() => window.plantEditor && window.CODEGO_BRIDGE && window.IdentityUI);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  assert(await page.evaluate((text) => CODEGO_BRIDGE.cargarProgramaLadder(text), JSON.stringify(PROGRAM)), 'no se pudo cargar el programa');
  await page.evaluate(() => { setView('ladder'); document.getElementById('ladder-sheet').scrollTo(0, 0); });
  await page.waitForSelector('.graph-node');
  return { ctx, page, errors };
}
const nodeIds = (page) => page.evaluate(() => Object.fromEntries(project.rungs[0].elementos.map((e) => [e.tipo + e.direccion, e.id])));
// Los ids de los elementos se regeneran al cargar: se buscan por dirección.
const idOf = (page, address) => page.evaluate((a) => project.rungs[0].elementos.find((e) => e.direccion === a).id, address);
const edges = (page) => page.evaluate(() => project.rungs[0].connections.map((c) => [project.rungs[0].elementos.find((e) => e.id === c.from)?.direccion || c.from, project.rungs[0].elementos.find((e) => e.id === c.to)?.direccion || c.to]));
const portBox = (page, id, side) => page.evaluate(({ id, side }) => { const r = document.querySelector(`[data-port="${id}"][data-side="${side}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, { id, side });
const nodeBox = (page, id) => page.evaluate((id) => { const r = document.querySelector(`[data-node="${id}"] .ladder-cell`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }, id);
const scrollTop = (page) => page.evaluate(() => document.getElementById('ladder-sheet').scrollTop);
const toast = (page) => page.evaluate(() => (document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent));
const scrollTo = (page, y) => page.evaluate((v) => { document.getElementById('ladder-sheet').scrollTop = v; }, y);

const tests = {
  async dragFar(browser) {
    const { ctx, page, errors } = await setup(browser);
    try {
      const A = await idOf(page, '%I0.0'), B = await idOf(page, '%I0.1');
      const from = await portBox(page, A, 'out');
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + 40, from.y + 40, { steps: 4 });
      // Resalta los destinos válidos y apaga el resto.
      const state = await page.evaluate(() => ({ wiring: document.getElementById('rungs-container').classList.contains('is-wiring'), candidates: document.querySelectorAll('.wire-candidate').length, preview: Boolean(document.querySelector('.wire-preview')) }));
      assert(state.wiring && state.preview && state.candidates >= 4, `al arrastrar debe resaltar los destinos: ${JSON.stringify(state)}`);
      // Arrastrar hasta el borde inferior de la hoja desplaza el plano solo, sin soltar.
      const box = await page.evaluate(() => { const r = document.getElementById('ladder-sheet').getBoundingClientRect(); return { x: r.x + r.width / 2, bottom: r.bottom, top: r.top }; });
      await page.mouse.move(box.x + 100, box.bottom - 8, { steps: 6 });
      const before = await scrollTop(page);
      await page.waitForFunction((t) => document.getElementById('ladder-sheet').scrollTop > t + 400, before, { timeout: 8000 });
      // B ya está a la vista: se suelta sobre el CUERPO del componente (no sobre su terminal).
      await page.waitForFunction((id) => { const n = document.querySelector(`[data-node="${id}"] .ladder-cell`); const v = document.getElementById('ladder-sheet').getBoundingClientRect(), r = n.getBoundingClientRect(); return r.top > v.top + 10 && r.bottom < v.bottom - 90; }, B, { timeout: 8000 });
      const target = await nodeBox(page, B);
      await page.mouse.move(target.x, target.y, { steps: 8 });
      const snap = await page.evaluate((id) => document.querySelector(`[data-port="${id}"][data-side="in"]`).classList.contains('snap-target'), B);
      assert(snap, 'sobre el cuerpo del componente se debe ver su terminal de entrada listo para conectar');
      await page.mouse.up();
      await page.waitForFunction(() => project.rungs[0].connections.length === 1, null, { timeout: 5000 });
      assert(JSON.stringify(await edges(page)) === JSON.stringify([['%I0.0', '%I0.1']]), `cable de A a B: ${JSON.stringify(await edges(page))}`);
      assert(await page.evaluate(() => !document.getElementById('rungs-container').classList.contains('is-wiring')), 'al soltar se limpia el modo de cableado');
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ arrastrar hasta un componente lejano: la hoja se desplaza sola, destinos resaltados y se conecta al soltar sobre su cuerpo');
    } finally { await ctx.close(); }
  },

  async tapAndTap(browser) {
    const { ctx, page, errors } = await setup(browser);
    try {
      const A = await idOf(page, '%I0.0'), C = await idOf(page, '%I0.2');
      const from = await portBox(page, A, 'out');
      await page.mouse.click(from.x, from.y);
      const armed = await page.evaluate(() => ({ armed: document.querySelectorAll('.port.armed').length, wiring: document.getElementById('rungs-container').classList.contains('is-wiring'), status: document.getElementById('sheet-count').textContent }));
      assert(armed.armed === 1 && armed.wiring && /Cable en curso/.test(armed.status), `un toque arma el cable: ${JSON.stringify(armed)}`);
      // La hoja se puede desplazar con la rueda mientras el cable está armado.
      await page.mouse.move(700, 450);
      await page.mouse.wheel(0, 500);
      await page.waitForFunction(() => document.getElementById('ladder-sheet').scrollTop > 300, null, { timeout: 5000 });
      await scrollTo(page, 420);
      const target = await nodeBox(page, C);
      await page.mouse.move(target.x, target.y, { steps: 5 });
      assert(await page.evaluate((id) => document.querySelector(`[data-port="${id}"][data-side="in"]`).classList.contains('snap-target'), C), 'el destino debe resaltarse al pasar el ratón por su cuerpo');
      await page.mouse.click(target.x, target.y);
      await page.waitForFunction(() => project.rungs[0].connections.length === 1, null, { timeout: 5000 });
      assert(JSON.stringify(await edges(page)) === JSON.stringify([['%I0.0', '%I0.2']]), `cable de A a C: ${JSON.stringify(await edges(page))}`);
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ tocar y tocar: el cable queda armado, se desplaza la hoja con la rueda y se conecta con un clic en el componente');
    } finally { await ctx.close(); }
  },

  async dropOnWire(browser) {
    const { ctx, page, errors } = await setup(browser);
    try {
      const [A, B, C, E] = await Promise.all(['%I0.0', '%I0.1', '%I0.2', '%Q0.1'].map((a) => idOf(page, a)));
      // Hay un cable C → B; arrastrar desde A y soltar sobre ese cable une A con el destino del cable (B).
      await page.evaluate(([c, b]) => mutate(() => project.rungs[0].connections.push({ from: c, to: b }), 'cable'), [C, B]);
      await page.waitForSelector('[data-hit="0"]');
      await scrollTo(page, 700);
      const wire = await page.evaluate(() => { const path = document.querySelector('[data-hit="0"]'), len = path.getTotalLength(), pt = path.getPointAtLength(len / 2), m = path.getScreenCTM(); return { x: pt.x * m.a + pt.y * m.c + m.e, y: pt.x * m.b + pt.y * m.d + m.f }; });
      // Desde la salida de A (arriba) hasta el cable: A está lejos, se arma con un toque, se desplaza y se toca el cable.
      await scrollTo(page, 0);
      const from = await portBox(page, A, 'out');
      await page.mouse.click(from.x, from.y);
      await scrollTo(page, 700);
      const spot = await page.evaluate(() => { const path = document.querySelector('[data-hit="0"]'), len = path.getTotalLength(), pt = path.getPointAtLength(len * 0.5), m = path.getScreenCTM(); return { x: pt.x * m.a + pt.y * m.c + m.e, y: pt.x * m.b + pt.y * m.d + m.f }; });
      await page.mouse.move(spot.x, spot.y, { steps: 6 });
      assert(await page.evaluate((id) => document.querySelector(`[data-port="${id}"][data-side="in"]`).classList.contains('snap-target'), B), 'sobre el cable se resalta el terminal al que llega');
      await page.mouse.click(spot.x, spot.y);
      await page.waitForFunction(() => project.rungs[0].connections.length === 2, null, { timeout: 5000 });
      const got = await edges(page);
      assert(got.some(([f, t]) => f === '%I0.0' && t === '%I0.1'), `soltar sobre el cable conecta con su destino: ${JSON.stringify(got)}`);
      void wire; void E;
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ soltar sobre un cable existente conecta con el destino de ese cable (unión en paralelo)');
    } finally { await ctx.close(); }
  },

  async rejectsAndCancels(browser) {
    const { ctx, page, errors } = await setup(browser);
    try {
      const [A, E] = await Promise.all(['%I0.0', '%Q0.1'].map((a) => idOf(page, a)));
      await page.evaluate(([a, e]) => mutate(() => project.rungs[0].connections.push({ from: a, to: e }), 'cable'), [A, E]);
      // Un ciclo (E → A, o A consigo mismo) se rechaza con explicación y no crea nada.
      const eOut = await portBox(page, E, 'out');
      await page.mouse.move(eOut.x, eOut.y);
      await page.mouse.down();
      const aBody = await nodeBox(page, A);
      await page.mouse.move(aBody.x, aBody.y, { steps: 10 });
      // Un destino imposible se marca en rojo, no en verde.
      const marks = await page.evaluate((id) => { const p = document.querySelector(`[data-port="${id}"][data-side="in"]`); return { ok: p.classList.contains('snap-target'), bad: p.classList.contains('snap-invalid') }; }, A);
      assert(marks.bad && !marks.ok, `un destino imposible se resalta en rojo: ${JSON.stringify(marks)}`);
      await page.mouse.up();
      await page.waitForTimeout(150);
      assert((await edges(page)).length === 1, 'el ciclo no debe crear cables');
      assert(/riel|ciclo|salida|terminal/i.test(await toast(page)), `debe explicar por qué: «${await toast(page)}»`);
      // Esc cancela un cable armado; tocar el fondo también.
      const from = await portBox(page, A, 'out');
      await page.mouse.click(from.x, from.y);
      assert(await page.evaluate(() => document.querySelectorAll('.port.armed').length === 1), 'cable armado');
      await page.keyboard.press('Escape');
      assert(await page.evaluate(() => document.querySelectorAll('.port.armed').length === 0 && !document.querySelector('.wire-preview')), 'Esc cancela el cable');
      await page.mouse.click(from.x, from.y);
      await page.mouse.click(1100, 600);
      assert(await page.evaluate(() => document.querySelectorAll('.port.armed').length === 0), 'tocar el fondo cancela el cable');
      // Soltar un cable arrastrado en el vacío también lo cancela.
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(1000, 500, { steps: 6 });
      await page.mouse.up();
      assert(await page.evaluate(() => document.querySelectorAll('.port.armed').length === 0 && !document.getElementById('rungs-container').classList.contains('is-wiring')), 'soltar en el vacío cancela');
      assert((await edges(page)).length === 1, 'ninguna cancelación crea cables');
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ ciclos rechazados con explicación y destino en rojo; Esc, tocar el fondo y soltar en el vacío cancelan');
    } finally { await ctx.close(); }
  },

  async keyboardAndRails(browser) {
    const { ctx, page, errors } = await setup(browser);
    try {
      const [A, C] = await Promise.all(['%I0.0', '%I0.2'].map((a) => idOf(page, a)));
      // Teclado: Intro en la salida de A arma el cable; Intro en la entrada de C lo conecta.
      await page.focus(`[data-port="${A}"][data-side="out"]`);
      await page.keyboard.press('Enter');
      assert(await page.evaluate(() => document.querySelectorAll('.port.armed').length === 1), 'Intro arma el cable');
      await page.focus(`[data-port="${C}"][data-side="in"]`);
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => project.rungs[0].connections.length === 1, null, { timeout: 5000 }).catch(async () => { throw new Error(`el teclado no conectó: aristas ${JSON.stringify(await edges(page))}, aviso «${await toast(page)}», armados ${await page.evaluate(() => document.querySelectorAll('.port.armed').length)}`); });
      assert(JSON.stringify(await edges(page)) === JSON.stringify([['%I0.0', '%I0.2']]), 'conectado con el teclado');
      // Riel de alimentación: se conecta a cualquier altura, soltando sobre el cuerpo del componente.
      await scrollTo(page, 0);
      const rail = await page.evaluate(() => { const r = document.querySelector('[data-port="L"][data-side="out"]').getBoundingClientRect(), v = document.getElementById('ladder-sheet').getBoundingClientRect(); return { x: r.x + r.width / 2, y: v.top + 260 }; });
      await page.mouse.move(rail.x, rail.y);
      await page.mouse.down();
      const aBody = await nodeBox(page, A);
      await page.mouse.move(aBody.x, aBody.y, { steps: 10 });
      await page.mouse.up();
      await page.waitForFunction(() => project.rungs[0].connections.some((c) => c.from === 'L'), null, { timeout: 5000 }).catch(async () => { throw new Error(`el riel no conectó: aristas ${JSON.stringify(await edges(page))}, aviso «${await toast(page)}»`); });
      assert((await edges(page)).some(([f, t]) => f === 'L' && t === '%I0.0'), `riel L a A: ${JSON.stringify(await edges(page))}`);
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ teclado (Intro/Intro) y riel de alimentación a cualquier altura');
    } finally { await ctx.close(); }
  },

  async touch(browser) {
    const { ctx, page, errors } = await setup(browser, { touch: true });
    try {
      const A = await idOf(page, '%I0.0'), C = await idOf(page, '%I0.2');
      const from = await portBox(page, A, 'out');
      // Con los dedos el terminal es más grande: un toque ligeramente fuera aún lo arma.
      const sizes = await page.evaluate(() => { const p = document.querySelector('.input-port'), b = getComputedStyle(p, '::before'); return { w: p.getBoundingClientRect().width, hit: parseFloat(b.inset || b.top) }; });
      await page.touchscreen.tap(from.x + 3, from.y + 3);
      assert(await page.evaluate(() => document.querySelectorAll('.port.armed').length === 1), 'un toque arma el cable');
      await scrollTo(page, 420);
      const target = await nodeBox(page, C);
      await page.touchscreen.tap(target.x, target.y);
      await page.waitForFunction(() => project.rungs[0].connections.length === 1, null, { timeout: 5000 });
      assert(JSON.stringify(await edges(page)) === JSON.stringify([['%I0.0', '%I0.2']]), 'conectado con toques');
      assert(sizes.w >= 12, `el terminal táctil no debe ser diminuto: ${JSON.stringify(sizes)}`);
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ táctil: toque en el terminal y toque en el componente');
    } finally { await ctx.close(); }
  },
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  let failed = 0;
  try {
    for (const [name, fn] of Object.entries(tests)) {
      if (only.length && !only.includes(name)) continue;
      try { await fn(browser); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
    }
  } finally { await browser.close(); }
  if (failed) { console.error(`FALLÓ verify-wiring60 (${failed})`); process.exit(1); }
  log('OK verify-wiring60');
})();
