/* Sin conexión (Chromium propio, perfil desechable): instala el service worker, corta la red y recorre lo que el alumno usa en clase.
   Falla si alguna petición no se atiende desde el caché (recurso fuera del precaché) o si hay errores de ejecución.
   Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-offline59.cjs [url-del-app-con-barra-final] */
const { chromium } = require('playwright-core');
const base = process.argv.find((a) => /^https?:/.test(a)) || 'http://localhost:3100/';
const assert = (ok, text) => { if (!ok) throw new Error(text); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'allow' });
  await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const page = await ctx.newPage(), errors = [], failed = [], report = {};
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon|ERR_/.test(m.text())) errors.push(m.text()); });
  page.on('requestfailed', (r) => failed.push(r.url()));
  try {
    await page.goto(base);
    await page.waitForFunction(() => window.plantEditor && window.PracticeSupervisor);
    // El service worker instala y precachea todo el release.
    // El caché se llama ladderlab-5.9.0 en study-do y codego-industrial-5.9.0 en la copia comercial.
    const NAME = /^(ladderlab|codego-industrial)-5\.9\.0$/.source;
    await page.waitForFunction(async (source) => {
      const reg = await navigator.serviceWorker.ready;
      const names = await caches.keys(), name = names.find((k) => new RegExp(source).test(k));
      if (!name || !navigator.serviceWorker.controller) { await reg.update().catch(() => 0); return false; }
      return (await (await caches.open(name)).keys()).length > 90;
    }, NAME, { timeout: 60000 });
    const cached = await page.evaluate(async (source) => {
      const name = (await caches.keys()).find((k) => new RegExp(source).test(k));
      return (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname);
    }, NAME);
    const root = new URL(base).pathname;
    for (const must of ['', 'component-lessons.js', 'supervisor.js', 'illustration.js?v=5.9.0', 'scenery.js?v=5.9.0', 'comic-scene.js?v=5.9.0', 'comic-director.js?v=5.9.0', 'live-comic.js?v=5.9.0', 'mobile.js?v=5.9.0', 'mobile.css?v=5.9.0', 'storyboard.js?v=5.9.0', 'storyboard.css?v=5.9.0', 'identity.js?v=5.9.0', 'identity-ui.js?v=5.9.0', 'autosave.js?v=5.9.0', 'resilience.js?v=5.9.0', 'dialog-kit.js?v=5.9.0', 'verificador/', 'practicas/', 'practicas/catalogo.json', 'practicas/P25-demo.json', 'practicas/P25-inicio.ladder', 'practicas/Cuaderno_25_practicas_CodeGO_Industrial.pdf', 'practicas/Materiales_25_practicas.zip']) assert(cached.includes(root + must), `falta en el caché: ${root + must}`);
    report.cached = cached.length;

    await ctx.setOffline(true);
    failed.length = 0;
    // Portal: la demostración de la última práctica con El Supervisor.
    await page.goto(base + 'practicas/');
    await page.locator('[data-open="25"]').click();
    await page.waitForSelector('#portal-guide [data-demo=next]');
    for (let i = 0; i < 4; i++) await page.locator('#portal-guide [data-demo=next]').click();
    assert((await page.locator('#portal-guide .demo-step-title').textContent()).startsWith('5 /'), 'la demostración no avanzó sin conexión');
    // Aplicación: ventana de prácticas, cargar una práctica y su Supervisor.
    await page.goto(base);
    await page.waitForFunction(() => window.plantEditor && window.PracticeSupervisor && window.PracticeGuide);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#open-practices');
    await page.waitForSelector('#practices-list .practice-card');
    await page.click('#practices-list .button-load-practice[data-id="25"]');
    await page.waitForFunction(() => window.PracticeSupervisor.active === '25');
    // Ayuda «i» de un equipo con fluidos y de una instrucción.
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.evaluate(async () => {
      document.querySelector('#library-plant-tab')?.click();
      const b = document.querySelector('.plant-library-info[data-help-type="mixer"]');
      b.click(); await new Promise((r) => setTimeout(r, 600));
    });
    const helpShown = await page.evaluate(() => Boolean(document.querySelector('#library-guide .component-scene-help')?.shadowRoot?.querySelector('.saytext')?.textContent.length > 8));
    assert(helpShown, 'la ayuda «i» no se mostró sin conexión');
    // Un recreativo con su guía.
    await page.evaluate(async () => { window.closeLibraryGuide?.(); await loadProject(LadderArcade.make('horses')); });
    assert(failed.length === 0, 'peticiones sin atender sin conexión: ' + failed.slice(0, 5).join(' | '));
    assert(!errors.length, 'errores de ejecución: ' + errors.slice(0, 3).join(' | '));
    report.offline = true;
    console.log('OK verify-offline59', JSON.stringify(report));
  } catch (e) { console.error('FALLO verify-offline59:', e.message, failed.length ? '\n  sin atender: ' + failed.slice(0, 6).join(' | ') : ''); process.exitCode = 1; }
  await ctx.setOffline(false);
  await browser.close();
})();
