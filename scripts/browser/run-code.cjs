/* Ejecuta con Chromium propio un verificador en formato «async (page) => {…}» (los antiguos de scripts/browser/*.cjs).
   Uso: NODE_PATH=…/playwright-core node scripts/browser/run-code.cjs scripts/browser/verify-arcade556.cjs [url]
   Abre un perfil desechable (con service workers permitidos), va a la URL (por omisión el servidor local) y ejecuta la función. */
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const [file, url = 'http://localhost:3100/'] = process.argv.slice(2);
if (!file) { console.error('Falta el archivo del verificador.'); process.exit(2); }
(async () => {
  const fn = (0, eval)(fs.readFileSync(file, 'utf8'));
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await context.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const page = await context.newPage();
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.plantEditor || document.readyState === 'complete', null, { timeout: 15000 });
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    const result = await fn(page);
    console.log('OK', file, typeof result === 'string' ? result : JSON.stringify(result));
  } catch (e) { console.error('FALLO', file, e.message); process.exitCode = 1; }
  await browser.close();
})();
