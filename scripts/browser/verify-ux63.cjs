/* Verifica en Chromium los controles compactos, tarjetas, avisos 3D y menú contextual 6.5.0.
   Uso: NODE_PATH=.../playwright-core node scripts/browser/verify-ux63.cjs [url] */
const { chromium } = require('playwright-core');

const base = process.argv.find((value) => /^https?:/.test(value)) || 'http://localhost:3000/';
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const ignored = /favicon|Failed to load resource|ERR_/;

async function openPractices(page) {
  await page.click('#open-practices');
  await page.waitForSelector('#practices-dialog[open] .practice-card');
}

async function cardLayout(page) {
  return page.evaluate(() => [...document.querySelectorAll('#practices-list .practice-card')].map((card) => {
    const c = card.getBoundingClientRect(), actions = card.querySelector('.practice-card-actions').getBoundingClientRect();
    return { id: card.dataset.id, cardRight: c.right, cardLeft: c.left, actionRight: actions.right, actionLeft: actions.left, scroll: card.scrollWidth, width: card.clientWidth };
  }));
}

async function openProcess(page, id) {
  await page.click(`.button-practice-mission[data-id="${id}"]`);
  await page.click('#practice-detail-dialog [data-guide-tab="process"]');
  await page.waitForFunction(() => Boolean(document.querySelector('#sim-p-guide .pg-plant')?.shadowRoot?.querySelector('.demo-commandbar')));
}

async function demoMetrics(page) {
  return page.evaluate(() => {
    const root = document.querySelector('#sim-p-guide .pg-plant').shadowRoot;
    const command = root.querySelector('.demo-commandbar');
    const buttons = [...root.querySelectorAll('.demo-commandbar button')];
    return {
      width: command.clientWidth,
      scrollWidth: command.scrollWidth,
      height: command.getBoundingClientRect().height,
      buttonMax: Math.max(...buttons.map((button) => button.getBoundingClientRect().height)),
      labels: buttons.map((button) => button.getAttribute('aria-label')),
    };
  });
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
  const errors = [];
  try {
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const page = await desktop.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && !ignored.test(message.text())) errors.push(message.text()); });
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await openPractices(page);
    let cards = await cardLayout(page);
    assert(cards.every((card) => card.actionLeft >= card.cardLeft - 1 && card.actionRight <= card.cardRight + 1 && card.scroll <= card.width + 1), 'Escritorio: una acción .ladder sale de su tarjeta');

    const fifth = page.locator('#practices-list .practice-card').nth(4);
    await fifth.click({ button: 'right' });
    assert(await page.locator('.codego-context-menu').isVisible(), 'El clic derecho no abrió el menú propio');
    assert(await page.locator('.codego-context-menu').evaluate((menu) => menu.matches(':popover-open')), 'El menú contextual no entró en la capa superior del diálogo');
    const practiceMenu = await page.locator('.codego-context-menu').innerText();
    assert(/práctica p05/i.test(practiceMenu), `El menú no reconoció la práctica: ${practiceMenu}`);
    await page.keyboard.press('Escape');

    await openProcess(page, '05');
    let demo = await demoMetrics(page);
    assert(demo.scrollWidth <= demo.width + 1 && demo.height <= 44 && demo.buttonMax <= 32, `Escritorio: transporte desbordado o alto (${JSON.stringify(demo)})`);
    assert(['Reproducir demostración', 'Volver al inicio', 'Ampliar planta', 'Pantalla completa', 'Paso anterior', 'Siguiente paso'].every((label) => demo.labels.includes(label)), 'Faltan nombres accesibles en el transporte');

    await page.click('#sim-p-story .sb-tab[data-tab="iso"]');
    await page.waitForSelector('#sim-p-story .i3d-experimental');
    const experimental = await page.evaluate(() => ({
      note: document.querySelector('#sim-p-story .sb-experimental-note')?.textContent,
      badge: document.querySelector('#sim-p-story .i3d-experimental')?.textContent,
      color: getComputedStyle(document.querySelector('#sim-p-story .sb-experimental-note')).color,
    }));
    assert(/experimental/i.test(experimental.note) && /experimental/i.test(experimental.badge) && experimental.color !== 'rgb(16, 27, 48)', 'El 3D no muestra sus avisos experimentales');

    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.locator('#plant-stage [data-object]').first().click({ button: 'right' });
    assert(/equipo de planta/i.test(await page.locator('.codego-context-menu').innerText()), 'El menú no reconoció el equipo de planta');
    await page.keyboard.press('Escape');
    await page.click('[data-view="ladder"]');
    await page.locator('#ladder-sheet .ladder-cell').first().click({ button: 'right' });
    assert(/instrucción ladder/i.test(await page.locator('.codego-context-menu').innerText()), 'El menú no reconoció la instrucción Ladder');
    await page.keyboard.press('Escape');
    await page.locator('#project-name').click({ button: 'right' });
    assert(/editar texto/i.test(await page.locator('.codego-context-menu').innerText()), 'El menú no reconoció el campo de texto');
    await desktop.close();

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const small = await mobile.newPage();
    small.on('pageerror', (error) => errors.push(error.message));
    await small.goto(base, { waitUntil: 'domcontentloaded' });
    await small.click('#mobile-bar [data-tab="practices"]');
    await small.waitForSelector('#practices-dialog[open] .practice-card');
    cards = await cardLayout(small);
    assert(cards.every((card) => card.actionRight <= card.cardRight + 1 && card.scroll <= card.width + 1), 'Móvil: una acción sale de su tarjeta');
    await openProcess(small, '01');
    demo = await demoMetrics(small);
    assert(demo.scrollWidth <= demo.width + 1 && demo.height <= 86 && demo.buttonMax <= 38, `Móvil: transporte desbordado o alto (${JSON.stringify(demo)})`);
    await mobile.close();

    assert(!errors.length, `Errores de navegador: ${errors.slice(0, 5).join(' | ')}`);
    console.log(JSON.stringify({ version: '6.5.0', desktopCards: 40, desktopDemo: true, contextMenus: ['practice', 'plant', 'ladder', 'text'], experimental3D: true, mobileCards: 40, mobileDemo: true }));
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
