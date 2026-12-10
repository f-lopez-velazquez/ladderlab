/* Verifica en Chromium real las fichas 6.2 de las 40 prácticas.
   Uso: NODE_PATH=.../playwright-core node scripts/browser/verify-storyboard61.cjs [url] [--only 01,40]
   La URL es la raíz de la app; el portal se resuelve como ./practicas/. */
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'public/practicas/catalogo.json'), 'utf8'));
const arg = (name, fallback = '') => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
};
const base = process.argv.find((value) => /^https?:/.test(value)) || 'http://localhost:3100/';
const only = arg('--only').split(',').filter(Boolean).map((id) => id.padStart(2, '0'));
const items = catalog.filter((item) => !only.length || only.includes(item.id));
const portal = new URL('practicas/', base).href;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const ignored = /favicon|Failed to load resource|ERR_/;

async function inspect(page, item) {
  await page.goto(`${portal}#p${item.id}`, { waitUntil: 'domcontentloaded' });
  await page.click('#practice-detail-dialog [data-guide-tab="process"]');
  await page.waitForSelector('#practice-detail-dialog[open] .sb-slide');
  await page.waitForFunction(() => {
    const host = document.querySelector('#portal-story .sb-slide[aria-hidden="false"] .sb-plant');
    return Boolean(host?.shadowRoot?.querySelector('.cm'));
  });

  const story = await page.evaluate(() => {
    const dialog = document.getElementById('practice-detail-dialog');
    const host = document.querySelector('#portal-story .sb-slide[aria-hidden="false"] .sb-plant');
    const root = host?.shadowRoot;
    const track = document.querySelector('#portal-story .sb-carousel-track');
    const before = track?.style.transform;
    document.querySelector('#portal-story .sb-next')?.click();
    return {
      canvasLabels: root?.querySelectorAll('.cm-tag').length ?? -1,
      art: Boolean(root?.querySelector('.cm-bg svg.scenery')),
      slides: document.querySelectorAll('#portal-story .sb-slide').length,
      before,
      after: track?.style.transform,
      overflow: dialog.scrollWidth > dialog.clientWidth + 1,
      hasPicker: Boolean(document.querySelector('#portal-story .sb-scene-select')),
      activeTab: document.querySelector('#portal-story .sb-tab.is-active')?.dataset.tab,
      isoMounted: Boolean(document.querySelector('#portal-story .sb-iso-stage canvas')),
      toolbarHeight: document.querySelector('#portal-story .sb-toolbar')?.getBoundingClientRect().height || 0,
    };
  });
  assert(story.art, `P${item.id}: la historieta no montó su ilustración`);
  assert(story.canvasLabels === 0, `P${item.id}: ${story.canvasLabels} etiquetas cubren la ilustración`);
  assert(story.slides === item.story.length, `P${item.id}: faltan escenas (${story.slides}/${item.story.length})`);
  assert(story.before !== story.after, `P${item.id}: Siguiente escena no cambia el carrusel`);
  assert(story.hasPicker && !story.overflow, `P${item.id}: selector ausente o ficha desbordada`);
  assert(story.activeTab === 'comic' && !story.isoMounted, `P${item.id}: el contexto ilustrado no es la vista inicial`);
  assert(story.toolbarHeight <= 44, `P${item.id}: controles del carrusel demasiado altos (${story.toolbarHeight}px)`);

  await page.click('#portal-story .sb-tab[data-tab="iso"]');
  await page.waitForSelector('#portal-story .sb-iso-stage canvas.i3d-canvas');
  await page.waitForFunction(() => [...document.querySelectorAll('#portal-story .sb-sig-marker')]
    .every((node) => /^(I|Q)$/.test(node.textContent.trim())));

  for (const view of ['front', 'side', 'top', 'perspective']) {
    await page.click(`#portal-story .sb-view-btn[data-view="${view}"]`);
  }
  const model = await page.evaluate(() => {
    const stage = document.querySelector('#portal-story .sb-iso-stage');
    const canvas = stage?.querySelector('canvas.i3d-canvas');
    const dialog = document.getElementById('practice-detail-dialog');
    return {
      width: canvas?.width || 0,
      height: canvas?.height || 0,
      pixels: canvas?.toDataURL('image/png').length || 0,
      comicReuse: Boolean(stage?.shadowRoot?.querySelector('.cm') || stage?.querySelector('.cm')),
      signals: document.querySelectorAll('#portal-story .sb-sig-card').length,
      markers: [...document.querySelectorAll('#portal-story .sb-sig-marker')].map((node) => node.textContent.trim()),
      activeView: document.querySelector('#portal-story .sb-view-btn.is-active')?.dataset.view,
      timeline: Boolean(document.querySelector('#portal-story .i3d-range')),
      play: Boolean(document.querySelector('#portal-story .i3d-play')),
      transportHeight: document.querySelector('#portal-story .i3d-transport')?.getBoundingClientRect().height || 0,
      overflow: dialog.scrollWidth > dialog.clientWidth + 1,
    };
  });
  assert(model.width >= 280 && model.height >= 220 && model.pixels > 3000, `P${item.id}: canvas 3D vacío`);
  assert(!model.comicReuse, `P${item.id}: el modelo 3D reutiliza la historieta`);
  assert(model.signals === item.signals.length, `P${item.id}: señales 3D ${model.signals}/${item.signals.length}`);
  assert(model.markers.every((value) => /^(I|Q)$/.test(value)), `P${item.id}: hay señales sin tipo: ${model.markers.join(',')}`);
  assert(model.timeline && model.play, `P${item.id}: el proceso 3D no tiene reproducción temporal`);
  assert(model.transportHeight <= 50, `P${item.id}: controles 3D demasiado altos (${model.transportHeight}px)`);
  assert(model.activeView === 'perspective' && !model.overflow, `P${item.id}: las vistas o el ancho de la ficha fallan`);

  process.stdout.write(`  ✓ P${item.id} ${item.title} · ${story.slides} escenas · ${model.signals} señales\n`);
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && !ignored.test(message.text())) errors.push(message.text()); });
    for (const item of items) await inspect(page, item);
    await context.close();

    for (const id of ['02', '40'].filter((value) => items.some((item) => item.id === value))) {
      const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      const p = await mobile.newPage();
      await p.goto(`${portal}#p${id}`, { waitUntil: 'domcontentloaded' });
      await p.click('#practice-detail-dialog [data-guide-tab="process"]');
      await p.waitForSelector('#portal-story .sb-slide');
      const initialTab = await p.$eval('#portal-story .sb-tab.is-active', (node) => node.dataset.tab);
      assert(initialTab === 'comic', `P${id}: móvil no inicia con contexto ilustrado`);
      await p.click('#portal-story .sb-tab[data-tab="iso"]');
      await p.waitForSelector('#portal-story .sb-iso-stage canvas.i3d-canvas');
      const layout = await p.evaluate(() => {
        const dialog = document.getElementById('practice-detail-dialog');
        const stage = document.querySelector('#portal-story .sb-iso-stage');
        return { overflow: dialog.scrollWidth > dialog.clientWidth + 1, width: dialog.getBoundingClientRect().width, stageWidth: stage.getBoundingClientRect().width, transportHeight: document.querySelector('#portal-story .i3d-transport')?.getBoundingClientRect().height || 0 };
      });
      assert(!layout.overflow && layout.width <= 390 && layout.stageWidth <= 390, `P${id}: ficha móvil desbordada`);
      assert(layout.transportHeight <= 74, `P${id}: controles 3D móviles demasiado altos (${layout.transportHeight}px)`);
      await mobile.close();
      process.stdout.write(`  ✓ P${id} responsive 390×844\n`);
    }
    assert(!errors.length, `Errores de navegador: ${errors.slice(0, 5).join(' | ')}`);
    console.log(`\nStoryboard 6.5.0: ${items.length}/${items.length} prácticas aprobadas.`);
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
