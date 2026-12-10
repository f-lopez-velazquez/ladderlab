/* Cada equipo cuya señal cambia en la demostración de una práctica debe CAMBIAR VISUALMENTE (clases o variables de estilo) entre sus estados.
   Detecta animaciones que faltan (p. ej. un semáforo que no enciende sus luces). Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-animations59.cjs [url] [--only 04,10] */
const { chromium } = require('playwright-core');
const fs = require('node:fs'), path = require('node:path');
const base = process.argv.find((a) => /^https?:/.test(a)) || 'http://localhost:3100/';
const only = (process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '').split(',').filter(Boolean);
const root = path.join(__dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'public/practicas/catalogo.json'), 'utf8')).filter((c) => !only.length || only.includes(c.id));
const ADDRESS_FIELDS = ['address', 'reverseAddress', 'amberAddress', 'greenAddress', 'soundAddress', 'gripAddress', 'lightAddress', 'xAddress', 'oAddress'];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [], problems = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`${base}practicas/`);
    await page.waitForSelector('.practice-card');
    for (const item of catalog) {
      const demo = JSON.parse(fs.readFileSync(path.join(root, 'public/practicas', item.demoFile), 'utf8'));
      // ¿Qué equipos de salida cambian de valor durante la demostración?
      const frames = []; let on = new Set();
      for (const f of demo.frames) { on = new Set(f.on); frames.push(on); }
      const changing = demo.plant.filter((o) => ['lamp', 'tower', 'traffic', 'buzzer', 'motor', 'pump', 'valve', 'conveyor', 'diverter', 'cylinder', 'garage', 'elevator', 'pallet_lift', 'arm', 'mixer'].includes(o.type)).filter((o) => ADDRESS_FIELDS.some((k) => o[k] && frames.some((s) => s.has(o[k])) && frames.some((s) => !s.has(o[k]))));
      if (!changing.length) continue;
      await page.locator(`[data-open="${item.id}"]`).click();
      await page.waitForSelector('#portal-guide [data-demo=next]');
      const seen = new Map(changing.map((o) => [o.id, new Set()]));
      // Se recorre toda la línea de tiempo con la barra de la demostración (no sólo el inicio de cada paso): así se ven los estados intermedios.
      const slider = () => document.querySelector('#portal-guide .pg-plant').shadowRoot.querySelector('input[type=range]');
      const max = Number(await page.evaluate(() => document.querySelector('#portal-guide .pg-plant').shadowRoot.querySelector('input[type=range]').max));
      const sample = () => page.evaluate((ids) => {
        const root = document.querySelector('#portal-guide .pg-plant').shadowRoot, out = {};
        for (const id of ids) {
          const el = root.getElementById('demo-' + id); if (!el) continue;
          const cls = [...el.classList].filter((c) => /^(is-|light-|sounding|has-flow|gripping|rack-|dispensing|animacion)/.test(c)).sort().join(' ');
          const vars = ['--travel-position', '--door-pos', '--shaft-angle', '--arm-angle', '--belt-offset', '--motor-direction'].map((v) => el.style.getPropertyValue(v)).join('|');
          out[id] = cls + '#' + vars + '#' + (el.querySelector('.pilot-state')?.textContent || '') + (el.querySelector('.scene-rotor')?.className.baseVal ?? el.querySelector('.scene-rotor')?.className ?? '');
        }
        return out;
      }, changing.map((o) => o.id));
      for (let i = 0; i <= 150; i++) {
        await page.evaluate((v) => { const r = document.querySelector('#portal-guide .pg-plant').shadowRoot.querySelector('input[type=range]'); r.value = String(v); r.dispatchEvent(new Event('input', { bubbles: true })); }, Math.round((max * i) / 150));
        for (const [id, sig] of Object.entries(await sample())) seen.get(id).add(sig);
      }
      for (const o of changing) if (seen.get(o.id).size < 2) problems.push(`P${item.id}: «${o.label}» (${o.type}) cambia de señal pero se ve igual en toda la demostración`);
      await page.locator('.modal-close-btn').click();
    }
    if (errors.length) problems.push('errores de ejecución: ' + errors.slice(0, 3).join(' | '));
    if (problems.length) throw new Error(problems.join('\n'));
    console.log('OK verify-animations59', JSON.stringify({ practices: catalog.length }));
  } catch (e) { console.error('FALLO verify-animations59:\n' + e.message); process.exitCode = 1; }
  await browser.close();
})();
