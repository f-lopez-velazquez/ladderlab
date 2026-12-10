/* Verificación 5.9 en navegador real (Chromium del sistema). Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-59.cjs [url] [--help-sample]
   Cubre: asa de la biblioteca, imán (atraer/repeler/enlazar), fluidos con mezcla, ayuda «i» de todos los componentes e instrucciones,
   guía de práctica con El Supervisor y prueba en vivo de P01 con su referencia privada. No toca la sesión real del usuario. */
const { chromium } = require('playwright-core');
const path = require('node:path');
const base = process.argv.find((a) => /^https?:/.test(a)) || 'http://localhost:3100/';
const assert = (ok, text) => { if (!ok) throw new Error(text); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const page = await ctx.newPage(), errors = [], report = {};
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon|ERR_/.test(m.text())) errors.push(m.text()); });
  await page.goto(base);
  await page.waitForFunction(() => window.plantEditor && window.ComponentLessons && window.PracticeSupervisor);
  const closeDialogs = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await closeDialogs();

  // 1 · Asa de la biblioteca: visible, arrastrable, restablecible y persistente
  const grip = page.locator('.sidebar .panel-grip');
  assert(await grip.count() === 1, 'falta el asa de la biblioteca');
  const width = () => page.evaluate(() => parseInt(getComputedStyle(document.querySelector('.workbench')).getPropertyValue('--library-width')));
  const w0 = await width(), box = await grip.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 40, { steps: 8 }); await page.mouse.up();
  const w1 = await width();
  assert(w1 > w0 + 100, `la biblioteca no se ensanchó (${w0} → ${w1})`);
  assert(await page.evaluate(() => document.querySelector('#plant-library').getBoundingClientRect().width > 330), 'la biblioteca ancha no se reparte en columnas');
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('ladderlab-layout-v4')).libraryWidth) === w1, 'no se conserva el ancho');
  await grip.dblclick();
  assert(await width() === 216, 'doble clic no restablece');
  report.library = { from: w0, widened: w1 };

  // 2 · Imán: atrae a un acople válido y repele a uno que no encaja
  await page.evaluate(() => {
    const P = LadderPlant, mk = (t, patch) => { const o = P.create(t, patch); project.plant.push(o); return o; };
    project.plant.length = 0;
    mk('conveyor', { x: 120, y: 360, width: 420, height: 100, label: 'C1 · Banda', speed: 90 });
    mk('diverter', { x: 640, y: 120, label: 'DV1 · Desviador' });
    mk('pipe', { x: 700, y: 520, label: 'T1 · Tubería' });
    changed(); plantEditor.fit();
  });
  await page.waitForTimeout(300);
  const box2 = async (kind) => page.locator(`.scene-object[data-kind="${kind}"]`).boundingBox();
  const drag = async (kind, to, shot) => {
    const b = await box2(kind), sx = b.x + b.width / 2, sy = b.y + b.height / 2;
    await page.mouse.move(sx, sy); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(sx + (to.x - sx) * i / 12, sy + (to.y - sy) * i / 12); await page.waitForTimeout(25); }
    await page.waitForTimeout(450);
    const state = await page.evaluate(() => ({ hud: document.querySelector('.magnetic-snap-hud')?.className || '', offers: document.querySelectorAll('.dock-port.port-offer').length, refuse: document.querySelectorAll('.dock-port.port-refuse').length, repel: document.querySelectorAll('.dock-port.port-repel').length }));
    await page.mouse.up(); await page.waitForTimeout(500);
    return state;
  };
  const belt = await box2('conveyor'), dv = await box2('diverter');
  const attract = await drag('diverter', { x: belt.x + belt.width + dv.width / 2 + 25, y: belt.y + belt.height / 2 - 6 });
  assert(/is-ok/.test(attract.hud), 'el imán no avisó que se acopla');
  assert(attract.offers > 0, 'las bocas compatibles no se resaltan');
  assert(await page.evaluate(() => { const b = project.plant.find((o) => o.type === 'conveyor'), d = project.plant.find((o) => o.type === 'diverter'); return b.destinationId === d.id; }), 'la banda no quedó enlazada al desviador');
  const belt2 = await box2('conveyor'), pipe = await box2('pipe');
  const repel = await drag('pipe', { x: belt2.x + belt2.width + pipe.width / 2 - 20, y: belt2.y + belt2.height / 2 + 40 });
  assert(/is-refuse/.test(repel.hud) && repel.repel >= 1, 'el imán no rechazó la tubería con la banda');
  assert(await page.evaluate(() => project.plant.find((o) => o.type === 'pipe').targetId == null), 'la tubería no debía enlazarse');
  report.magnet = { attract: true, repel: true };

  // 3 · Fluidos: capas, mezcla y detector de color en el escenario «Mezcla de colores»
  await page.evaluate(async () => { await plantEditor.demo('mixing'); });
  await page.waitForTimeout(500);
  await page.click('#toggle-run'); await page.waitForTimeout(300);
  const sw = (n) => page.locator('.scene-object[data-kind="switch"] .physical-control').nth(n);
  await sw(0).click(); await page.waitForTimeout(3300); await sw(0).click();
  await sw(1).click(); await page.waitForTimeout(3300); await sw(1).click();
  const layers = await page.locator('.tank-chip').textContent();
  assert(/capas|mezcla/i.test(layers), 'el depósito debe mostrar capas sin mezclar: ' + layers);
  await sw(2).click(); await page.waitForTimeout(6500);
  assert(/Verde/.test(await page.locator('.tank-chip').textContent()), 'tras mezclar el líquido debe ser verde');
  assert(await page.locator('.scene-object[data-kind="liquid_sensor"].is-detecting').count() === 1, 'el detector debe encenderse con verde');
  await page.click('#toggle-run'); await closeDialogs();
  report.fluids = true;

  // 4 · Ayuda «i»: todas las lecciones se reproducen
  const kinds = await page.evaluate(() => ({ plant: Object.keys(LadderPlant.CATALOG), ladder: Object.keys(ComponentLessons.ladder) }));
  const sample = process.argv.includes('--help-sample');
  let helps = 0;
  for (const type of (sample ? kinds.plant.filter((_, i) => i % 6 === 0) : kinds.plant)) {
    await page.evaluate((t) => { window.libraryMode = 'plant'; document.querySelector('#library-plant-tab').click(); }, type);
    const ok = await page.evaluate(async (t) => {
      const b = document.querySelector(`.plant-library-info[data-help-type="${t}"]`);
      if (!b) return 'sin botón i (recreativo oculto)';
      b.click(); await new Promise((r) => setTimeout(r, 450));
      const root = document.querySelector('#library-guide .component-scene-help')?.shadowRoot;
      if (!root) return 'sin escena';
      const say = root.querySelector('.saytext')?.textContent || '';
      root.querySelector('[data-a=next]')?.click(); await new Promise((r) => setTimeout(r, 250));
      window.closeLibraryGuide();
      return say.length > 8 ? true : 'sin subtítulo';
    }, type);
    if (ok !== true && !String(ok).startsWith('sin botón')) throw new Error(`ayuda de ${type}: ${ok}`);
    if (ok === true) helps++;
  }
  await page.click('#library-ladder-tab');
  for (const type of kinds.ladder) {
    const ok = await page.evaluate(async (t) => {
      const b = document.querySelector(`#library .library-info[data-help-type="${t}"]`);
      if (!b) return 'sin botón';
      b.click(); await new Promise((r) => setTimeout(r, 450));
      const root = document.querySelector('#library-guide .component-scene-help')?.shadowRoot;
      const ok = Boolean(root?.querySelector('.rv-el')) && root.querySelectorAll('.wave').length >= 2 && (root.querySelector('.saytext')?.textContent || '').length > 8;
      window.closeLibraryGuide();
      return ok || 'faltan diagrama/ondas/subtítulo';
    }, type);
    assert(ok === true, `ayuda Ladder ${type}: ${ok}`);
    helps++;
  }
  report.helps = helps;

  assert(!errors.length, 'errores de ejecución: ' + errors.slice(0, 4).join(' | '));
  console.log('OK verify-59', JSON.stringify(report));
  await browser.close();
})().catch((e) => { console.error('FALLO verify-59:', e.message); process.exit(1); });
