/* Resiliencia 6.0 en navegador real (Chromium propio, perfiles desechables con almacenamiento que SÍ persiste entre aperturas):
   autoguardado, recuperación tras cierre brusco, copia dañada o sin espacio, enlace de práctica que no pisa el trabajo, historial de
   versiones, errores contenidos en el ciclo de simulación, errores globales y actualización sin recarga forzada (con y sin Internet).
   Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-resilience60.cjs [url] [--only R1,R5] */
const { chromium, fs, path, assert, arg, base, root, reference } = require('./lib60.cjs');
const http = require('node:http');
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const log = (...a) => console.log(...a);
const profiles = path.join(root, 'tmp/h/profiles');
fs.mkdirSync(profiles, { recursive: true });
const makeProfile = () => fs.mkdtempSync(path.join(profiles, 'res-'));
const starter = (id) => fs.readFileSync(path.join(root, `public/practicas/P${id}-inicio.ladder`), 'utf8');
const ignorable = /Failed to load resource|favicon|ERR_|boom|prueba de error/;

async function launch(dir, { sw = 'block', url = base, viewport = { width: 1500, height: 950 }, auto = true } = {}) {
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: '/usr/bin/chromium', headless: true, viewport, serviceWorkers: sw });
  if (auto) await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const page = ctx.pages()[0] || await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !ignorable.test(m.text())) errors.push(m.text()); });
  await page.goto(url);
  await ready(page);
  return { ctx, page, errors };
}
const ready = async (page, { closeDialogs = true } = {}) => {
  await page.waitForFunction(() => window.plantEditor && window.PracticeSupervisor && window.CODEGO_BRIDGE && window.Autosave && window.DialogKit && window.IdentityUI);
  if (closeDialogs) await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
};
const saved = (page) => page.waitForFunction(() => { const s = Autosave.status(); return s.state === 'saved' && s.t > 0; }, null, { timeout: 8000 });
const rename = async (page, name) => {
  await page.evaluate((n) => mutate(() => { project.nombre = n; }, 'cambio'), name);
  await page.waitForFunction((n) => { const s = Autosave.status(); return s.state === 'saved' && localStorage.getItem('ladderlab-project-v3')?.includes(`"nombre":"${n}"`); }, name, { timeout: 8000 });
};
const toast = (page) => page.evaluate(() => document.getElementById('toast')?.hidden === false ? document.getElementById('toast').textContent : '');
const click = (page, sel) => page.evaluate((s) => { const n = document.querySelector(s); if (!n) throw new Error(`no existe ${s}`); n.click(); }, sel);
const projectName = (page) => page.evaluate(() => project.nombre);
// Espera una condición en la página y, si no llega, dice cuál era.
const until = (page, label, fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).catch(() => { throw new Error(`no ocurrió: ${label}`); });

const tests = {
  async R1(shared) {
    // Autoguardado, cierre brusco y continuación de sesión.
    let s = await launch(shared.dir);
    await s.page.evaluate((t) => CODEGO_BRIDGE.cargarProgramaLadder(t), starter('05'));
    await s.page.evaluate(() => setActivePractice('05'));
    await s.page.evaluate(() => setView('split'));
    await rename(s.page, 'Mi práctica A');
    const chip = await s.page.evaluate(() => ({ text: document.getElementById('save-state').textContent, state: document.getElementById('save-state').dataset.state }));
    assert(chip.state === 'saved' && /^Guardado \d/.test(chip.text), `el indicador debe mostrar la hora del guardado: ${JSON.stringify(chip)}`);
    const hist = await s.page.evaluate(() => Autosave.history().then((h) => h.length));
    assert(hist >= 1, 'el historial de recuperación debe tener versiones');
    await s.ctx.close();
    s = await launch(shared.dir);
    assert(await projectName(s.page) === 'Mi práctica A', 'tras cerrar y abrir debe continuar el mismo proyecto');
    await s.page.waitForFunction(() => PracticeSupervisor.active === '05', null, { timeout: 8000 });
    assert(await s.page.evaluate(() => document.getElementById('workspace-content').dataset.view) === 'split', 'debe volver la misma vista');
    assert(await s.page.evaluate(() => !document.getElementById('practice-bar').hidden), 'la barra del Supervisor debe volver con la práctica');
    // Un cierre brusco (sin pagehide) se avisa al volver.
    await s.page.evaluate(() => localStorage.setItem('codego-alive-v1', JSON.stringify({ tab: 'otra', t: Date.now() - 90000, clean: false })));
    await s.ctx.close();
    s = await launch(shared.dir);
    await s.page.waitForTimeout(400);
    assert(/cerró de forma inesperada/.test(await toast(s.page)), `debía avisar del cierre brusco: «${await toast(s.page)}»`);
    assert(await projectName(s.page) === 'Mi práctica A', 'el trabajo debe seguir ahí tras el cierre brusco');
    assert(!s.errors.length, `errores: ${s.errors.join(' | ')}`);
    shared.session = s;
    log('  ✓ R1 autoguardado, cierre brusco y continuación (proyecto, vista y práctica con su Supervisor)');
  },

  async R2(shared) {
    // Historial de versiones: restaurar una versión anterior y volver con Deshacer.
    const { page, errors } = shared.session;
    await rename(page, 'Mi práctica B');
    await click(page, '#open-project');
    await page.waitForFunction(() => document.querySelectorAll('#recovery-list [data-version]').length >= 2, null, { timeout: 8000 });
    const items = await page.evaluate(() => [...document.querySelectorAll('#recovery-list [data-version]')].map((b) => b.querySelector('span').textContent));
    assert(items.length >= 2, `el historial debe listar versiones: ${items}`);
    // La segunda de la lista es la versión anterior (A).
    await click(page, '#recovery-list [data-version]:nth-of-type(2)');
    await page.waitForSelector('dialog.kit-dialog[open]');
    assert(/Restaurar esta versión/.test(await page.textContent('dialog.kit-dialog[open] h2')), 'restaurar pide confirmación');
    await click(page, 'dialog.kit-dialog[open] [data-kit=ok]');
    await page.waitForFunction(() => project.nombre === 'Mi práctica A', null, { timeout: 8000 });
    await page.evaluate(() => undo());
    assert(await projectName(page) === 'Mi práctica B', 'Deshacer debe volver a la versión que se tenía antes de restaurar');
    assert(!errors.length, `errores: ${errors.join(' | ')}`);
    log('  ✓ R2 historial de recuperación: restaurar una versión anterior y deshacer');
  },

  async R3(shared) {
    // Copia local dañada → se recupera la versión más reciente del historial.
    const { page, ctx } = shared.session;
    await saved(page);
    await page.evaluate(() => { localStorage.setItem('ladderlab-project-v3', '{esto no es json'); localStorage.setItem('codego-alive-v1', JSON.stringify({ tab: 'x', t: Date.now(), clean: true })); });
    await ctx.close();
    const s = await launch(shared.dir);
    await s.page.waitForFunction(() => project.nombre === 'Mi práctica B', null, { timeout: 8000 });
    assert(/dañada/.test(await toast(s.page)), `debía explicar la recuperación: «${await toast(s.page)}»`);
    shared.session = s;
    log('  ✓ R3 copia local dañada: se recupera la versión anterior más reciente');
  },

  async R4(shared) {
    // Sin espacio en localStorage: sigue guardando en el historial y se recupera aunque falte el espejo.
    const { page, ctx } = shared.session;
    await page.evaluate(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'ladderlab-project-v3') throw new DOMException('cuota', 'QuotaExceededError'); return set.call(this, k, v); };
    });
    await page.evaluate(() => mutate(() => { project.nombre = 'Mi práctica C'; }, 'cambio'));
    await page.waitForFunction(() => { const s = Autosave.status(); return s.state === 'saved' && s.mirror === false && s.idb === true; }, null, { timeout: 8000 });
    assert(await page.evaluate(() => document.getElementById('save-state').dataset.state) === 'saved', 'con el historial funcionando no debe alarmar');
    await ctx.close();
    // Sin el espejo en absoluto, el historial sigue ahí.
    const s = await launch(shared.dir);
    await s.page.evaluate(() => { localStorage.removeItem('ladderlab-project-v3'); localStorage.removeItem('ladderlab-project-v3-meta'); });
    await s.ctx.close();
    const t = await launch(shared.dir);
    await t.page.waitForFunction(() => project.nombre === 'Mi práctica C', null, { timeout: 8000 });
    shared.session = t;
    log('  ✓ R4 sin espacio en el espejo y sin espejo: el historial recupera el último cambio');
  },

  async R5(shared) {
    // Un enlace de práctica no pisa el trabajo (ni al recargar ni al abrirlo otra vez); otra práctica pide confirmación.
    const { page } = shared.session;
    await page.evaluate((t) => CODEGO_BRIDGE.cargarProgramaLadder(t), starter('05'));
    await page.evaluate(() => setActivePractice('05'));
    await rename(page, 'Mi práctica D');
    await page.goto(`${base}?practica=05`);
    await ready(page);
    await page.waitForTimeout(1200);
    assert(await projectName(page) === 'Mi práctica D', 'abrir el enlace de la misma práctica no debe pisar el trabajo');
    assert(!/practica=/.test(page.url()), 'el parámetro del enlace debe retirarse de la dirección');
    // Con programa y otra práctica: pregunta.
    await page.evaluate(() => mutate(() => {
      const r = project.rungs[0] || (project.rungs.push({ id: 'rx', elementos: [], ramaParalela: [], connections: [] }), project.rungs[0]);
      r.elementos.push({ id: 'ex', tipo: 'contacto_no', direccion: '%I0.0', x: 80, y: 0 });
    }, 'cambio'));
    await page.goto(`${base}?practica=06`);
    await ready(page, { closeDialogs: false });
    await page.waitForSelector('dialog.kit-dialog[open]', { timeout: 8000 });
    assert(/Reemplazar tu proyecto/.test(await page.textContent('dialog.kit-dialog[open] h2')), 'debía preguntar antes de reemplazar');
    await click(page, 'dialog.kit-dialog[open] [data-kit=cancel]');
    await page.waitForTimeout(500);
    assert(await projectName(page) === 'Mi práctica D', 'al conservar el trabajo no debe cambiar nada');
    log('  ✓ R5 enlaces de práctica: no pisan el trabajo y preguntan antes de reemplazarlo');
  },
};

// Pruebas que no necesitan perfil persistente.
const standalone = {
  async R6() {
    // Ciclo de simulación aislado: un fallo de la planta o del Ladder no congela ni obliga a recargar.
    const dir = makeProfile();
    const s = await launch(dir);
    try {
      const { page } = s;
      await page.evaluate((t) => CODEGO_BRIDGE.cargarProgramaLadder(t), reference('01'));
      await page.evaluate(() => { window.__marker = 'sigo-aqui'; });
      await click(page, '#toggle-run');
      await until(page, 'la simulación arranca', () => CodeGO.running);
      // 1 · La planta falla: se reinicia y la simulación continúa.
      await page.evaluate(() => { window.__tick = plantEditor.tick; plantEditor.tick = () => { throw new Error('boom planta'); }; });
      await until(page, 'aviso de planta reiniciada', () => /planta se reinició/.test(document.getElementById('toast').textContent));
      assert(await page.evaluate(() => CodeGO.running), 'la simulación debe seguir tras reiniciar la planta');
      await page.evaluate(() => { plantEditor.tick = window.__tick; });
      // 2 · El Ladder falla: la simulación se detiene con aviso, sin recargar, y se puede volver a simular.
      await page.evaluate(() => { window.__ciclo = engine.ejecutarCiclo; engine.ejecutarCiclo = () => { throw new Error('boom ladder'); }; });
      await until(page, 'la simulación se detiene por el fallo del Ladder', () => !CodeGO.running);
      assert(/error interno del Ladder/.test(await toast(page)), `aviso al detener: «${await toast(page)}»`);
      await page.evaluate(() => { engine.ejecutarCiclo = window.__ciclo; });
      await click(page, '#toggle-run');
      await until(page, 'vuelve a simular tras el fallo', () => CodeGO.running);
      assert(await page.evaluate(() => window.__marker) === 'sigo-aqui', 'nada de esto debe recargar la página');
      // 3 · Error global suelto: se registra, avisa y la aplicación sigue respondiendo.
      await page.evaluate(() => setTimeout(() => { throw new Error('prueba de error global'); }, 0));
      await until(page, 'el error global se registra', () => Resilience.incidents().some((i) => /prueba de error global/.test(i.message)));
      await click(page, '#toggle-run');
      await until(page, 'la simulación se detiene', () => !CodeGO.running);
      log('  ✓ R6 ciclo aislado: planta que falla se reinicia, Ladder que falla se detiene, error global contenido; sin recargar');
    } finally { await s.ctx.close(); }
  },

  async R7() {
    // Actualización: con Internet aparece un aviso (no recarga sola); «Más tarde» lo cierra; «Actualizar ahora» guarda y recarga; sin Internet todo sigue.
    const dir = makeProfile();
    let version = 0;
    const server = http.createServer(async (req, res) => {
      try {
        const r = await fetch(`http://127.0.0.1:${new URL(base).port || 80}${req.url}`);
        let body = Buffer.from(await r.arrayBuffer());
        if (req.url.split('?')[0] === '/sw.js' && version) body = Buffer.concat([body, Buffer.from(`\n// actualización ${version}\n`)]);
        const headers = {};
        r.headers.forEach((v, k) => { if (!['content-encoding', 'transfer-encoding', 'content-length', 'connection'].includes(k)) headers[k] = v; });
        res.writeHead(r.status, { ...headers, 'content-length': body.length });
        res.end(body);
      } catch { res.writeHead(502); res.end(); }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = `http://localhost:${server.address().port}/`;
    const s = await launch(dir, { sw: 'allow', url });
    try {
      const { page, ctx } = s;
      await page.waitForFunction(async () => { const r = await navigator.serviceWorker.ready; return Boolean(navigator.serviceWorker.controller) || (await r.update().then(() => false)); }, null, { timeout: 60000 }).catch(() => {});
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 60000 }).catch(async () => { await page.reload(); await ready(page); });
      await page.waitForFunction(async () => (await caches.keys()).length > 0 && (await (await caches.open((await caches.keys())[0])).keys()).length > 90, null, { timeout: 60000 });
      assert(!(await page.evaluate(() => Boolean(document.getElementById('update-banner')))), 'en la primera instalación no debe haber aviso de actualización');
      await rename(page, 'Mi práctica S');
      await page.evaluate(() => { window.__marker = 'sigo-aqui'; });
      // Versión nueva en el servidor.
      version = 1;
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
      await page.waitForSelector('#update-banner', { timeout: 20000 });
      await page.waitForTimeout(1500);
      assert(await page.evaluate(() => window.__marker) === 'sigo-aqui', 'la versión nueva no debe recargar la página sola');
      assert(/versión nueva/i.test(await page.textContent('#update-banner')), 'texto del aviso');
      await click(page, '#update-banner button:not(.primary)');
      assert(await page.evaluate(() => !document.getElementById('update-banner')), '«Más tarde» debe cerrar el aviso');
      // Sin Internet: todo sigue funcionando y se guarda.
      await ctx.setOffline(true);
      await page.reload();
      await ready(page);
      assert(await projectName(page) === 'Mi práctica S', 'sin Internet debe abrir con el proyecto de antes');
      await rename(page, 'Mi práctica S offline');
      await click(page, '#toggle-run');
      await page.waitForFunction(() => CodeGO.running);
      await click(page, '#toggle-run');
      await ctx.setOffline(false);
      // Otra versión → «Actualizar ahora».
      version = 2;
      await page.evaluate(() => { window.__marker = 'antes'; navigator.serviceWorker.getRegistration().then((r) => r.update()); });
      await page.waitForSelector('#update-banner', { timeout: 20000 });
      await click(page, '#update-banner button.primary');
      await page.waitForFunction(() => window.__marker !== 'antes', null, { timeout: 20000 });
      await ready(page);
      assert(await projectName(page) === 'Mi práctica S offline', 'tras actualizar el proyecto debe seguir igual');
      log('  ✓ R7 actualización sin recarga forzada, «más tarde», sin Internet con guardado y «actualizar ahora»');
    } finally { await s.ctx.close(); server.close(); }
  },
};

(async () => {
  let failed = 0;
  const shared = { dir: makeProfile() };
  const run = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    try { await fn(shared); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
  };
  try {
    for (const [name, fn] of Object.entries(tests)) await run(name, fn);
    await shared.session?.ctx.close().catch(() => {});
    for (const [name, fn] of Object.entries(standalone)) await run(name, fn);
  } finally {
    fs.rmSync(profiles, { recursive: true, force: true });
  }
  if (failed) { console.error(`FALLÓ verify-resilience60 (${failed})`); process.exit(1); }
  log('OK verify-resilience60');
})();
