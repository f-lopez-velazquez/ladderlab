/* Palm Beat preview lab: draws the Recreativo menu card previews (PalmBeatStage.drawEditionPreview) of every version, one and two players,
   active and at rest, and saves one PNG so the cards can be reviewed together.
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core node scripts/browser/preview-lab.cjs [url]   Env: IDS=drums,mole  OUT=output/playwright  T=1250 */
const { chromium } = require('playwright-core'), fs = require('node:fs'), path = require('node:path');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', OUT = process.env.OUT || 'output/playwright', IDS = (process.env.IDS || 'classic,spiderman,mario,pinata,santa,martial,plush,drums,mole').split(',');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true }), page = await browser.newPage({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' }), errors = [];
  page.on('pageerror', e => errors.push(e.message)); await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Vista QA', equipo: 'QA' });
  await page.goto(url); await page.waitForFunction(() => window.PalmBeatStage); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  const data = await page.evaluate(({ ids, T }) => {
    const rows = []; for (const id of ids) for (const players of (['drums', 'mole'].includes(id) ? [1, 2] : [1])) for (const active of [false, true]) rows.push({ id, players, active });
    const cw = 260, ch = 140, cols = 4, sheet = document.createElement('canvas'); sheet.width = cols * (cw + 8); sheet.height = Math.ceil(rows.length / cols) * (ch + 8); const g = sheet.getContext('2d'); g.fillStyle = '#10151c'; g.fillRect(0, 0, sheet.width, sheet.height);
    rows.forEach((r, i) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; PalmBeatStage.drawEditionPreview(c.getContext('2d'), cw, ch, r.id, Number(T), r.active, false, r.players); g.drawImage(c, (i % cols) * (cw + 8), Math.floor(i / cols) * (ch + 8)); });
    return { url: sheet.toDataURL('image/png'), rows: rows.length };
  }, { ids: IDS, T: process.env.T || 1250 });
  const file = path.join(OUT, 'previews.png'); fs.writeFileSync(file, Buffer.from(data.url.split(',')[1], 'base64')); console.log(data.rows, 'cards ->', file, 'errors', JSON.stringify(errors)); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
