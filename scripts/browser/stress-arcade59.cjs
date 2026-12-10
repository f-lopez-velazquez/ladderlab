/* Prueba de robustez de los recreativos: cada juego con su programa privado de prueba (tmp/arcade556, nunca se publica) recibe pulsaciones
   aleatorias durante 90 s simulados con reloj falso. Debe seguir funcionando: sin errores, sin valores no numéricos y con el ciclo de scan vivo.
   Uso: NODE_PATH=…/playwright-core node scripts/browser/stress-arcade59.cjs [url] [--seconds 90] */
const { chromium } = require('playwright-core');
const fs = require('node:fs'), path = require('node:path');
const base = process.argv.find((a) => /^https?:/.test(a)) || 'http://localhost:3100/';
const seconds = Number(process.argv[process.argv.indexOf('--seconds') + 1]) || 90;
const dir = path.join(__dirname, '../../tmp/arcade556');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ladder')).sort();
const assert = (ok, text) => { if (!ok) throw new Error(text); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const report = [];
  try {
    for (const file of files) {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
      await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon|ERR_/.test(m.text())) errors.push(m.text()); });
      await page.clock.install({ time: Date.now() });
      await page.goto(base);
      await page.waitForFunction(() => window.plantEditor && window.CODEGO_BRIDGE);
      await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      assert(await page.evaluate((t) => CODEGO_BRIDGE.cargarProgramaLadder(t), raw), `${file}: no abrió`);
      const inputs = await page.evaluate(() => Object.entries(project.tablaMapeo).filter(([a]) => a.startsWith('%I')).map(([a]) => a));
      assert(inputs.length >= 2, `${file}: sin entradas`);
      await page.clock.pauseAt(Date.now() + 3000);
      await page.evaluate(() => document.getElementById('toggle-run').click());
      let seed = 12345 + file.length;
      const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
      for (let t = 0; t < seconds * 1000; t += 250) {
        const a = inputs[Math.floor(rnd() * inputs.length)];
        await page.evaluate(([addr, down]) => window.plantEditor.controlAddress(addr, down), [a, rnd() < 0.6]);
        if (rnd() < 0.3) await page.evaluate((addr) => window.plantEditor.controlAddress(addr, false), inputs[Math.floor(rnd() * inputs.length)]);
        await page.clock.runFor(250);
      }
      const health = await page.evaluate(() => {
        const st = window.plantEditor.snapshot();
        let bad = 0, count = 0;
        for (const s of Object.values(st.objects)) for (const v of Object.values(s)) if (typeof v === 'number') { count++; if (!Number.isFinite(v)) bad++; }
        return { elapsed: st.elapsed, bad, count, running: typeof running !== 'undefined' && running, scan: document.getElementById('scan-time')?.textContent || '' };
      });
      assert(health.running && health.elapsed > seconds * 0.8, `${file}: el simulador no siguió corriendo (${JSON.stringify(health)})`);
      assert(health.bad === 0, `${file}: ${health.bad} valores no numéricos`);
      assert(!errors.length, `${file}: errores ${errors.slice(0, 2).join(' | ')}`);
      report.push(`${file.replace('.ladder', '')}: ok (${Math.round(health.elapsed)} s, ${health.count} valores)`);
      await ctx.close();
    }
    console.log('OK stress-arcade59\n  ' + report.join('\n  '));
  } catch (e) { console.error('FALLO stress-arcade59:', e.message); process.exitCode = 1; }
  await browser.close();
})();
