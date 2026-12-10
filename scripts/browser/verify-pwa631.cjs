/* Verifica la presentación de arranque y los activos instalables de CodeGO 6.5.0. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const base = new URL(process.argv[2] || 'http://127.0.0.1:3000/').href;
const screenshot = process.argv[3] || '';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const errors = [];
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/boot-ui.js*', (route) => route.abort());
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const splash = await page.locator('#app-boot').evaluate((node) => {
      const mark = node.querySelector('.app-boot__mark');
      const rect = node.getBoundingClientRect();
      return {
        visible: getComputedStyle(node).visibility === 'visible',
        width: rect.width,
        height: rect.height,
        markLoaded: mark.complete && mark.naturalWidth > 0,
        title: node.querySelector('.app-boot__name')?.textContent,
        status: node.querySelector('.app-boot__status')?.textContent,
      };
    });
    assert(splash.visible && splash.width === 390 && splash.height === 844, `Portada fuera de pantalla: ${JSON.stringify(splash)}`);
    assert(splash.markLoaded && splash.title === 'CodeGO' && /taller/i.test(splash.status), 'La portada no presenta correctamente la marca');
    if (screenshot) await page.screenshot({ path: screenshot });

    const manifest = await page.evaluate(async () => fetch(document.querySelector('link[rel="manifest"]').href).then((response) => response.json()));
    assert.equal(manifest.name.startsWith('CodeGO Industrial'), true);
    const maskable = manifest.icons.find((icon) => icon.purpose === 'maskable');
    assert(maskable && maskable.sizes === '512x512', 'El manifest no ofrece icono maskable 512');
    const iconResponse = await page.request.get(new URL(maskable.src, base).href);
    assert.equal(iconResponse.status(), 200, 'El icono maskable no está publicado');
    await context.close();

    const readyContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const ready = await readyContext.newPage();
    ready.on('pageerror', (error) => errors.push(error.message));
    await ready.goto(base, { waitUntil: 'domcontentloaded' });
    await ready.locator('#app-boot').waitFor({ state: 'detached', timeout: 1800 });
    assert(await ready.locator('.topbar .codego-brand img').isVisible(), 'La marca no queda visible al terminar el arranque');
    assert.equal(await ready.locator('body').evaluate((body) => body.scrollWidth <= innerWidth + 1), true, 'La portada o la cabecera generan scroll horizontal');
    await readyContext.close();
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ version: '6.5.0', splash: true, manifest: manifest.name, maskable: true, readyUnderMs: 1800, mobile: '390x844' }));
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
