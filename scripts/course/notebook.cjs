/* Cuaderno de prácticas en PDF (blanco y negro): se imprime con Chromium desde public/practicas/catalogo.json. Uso: node notebook.cjs salida.pdf */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), cp = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'public/practicas/catalogo.json'), 'utf8'));
const { version } = require(path.join(root, 'package.json'));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const font = 'file://' + path.join(root, 'public/assets/fonts/manrope-latin.woff2');
const lines = (n) => Array.from({ length: n }, () => '<div class="line"></div>').join('');
const practice = (p) => `
<section class="practice">
  <header><span class="pid">P${p.id}</span><span class="meta">${esc(p.level)} · ${p.time} min</span></header>
  <h2>${esc(p.title)}</h2>
  <p class="scenario">${esc(p.scenario)}</p>
  <div class="objective"><b>OBJETIVO</b><p>${esc(p.objective)}</p></div>
  <h3>Tu máquina debe lograr</h3>
  <ul>${p.goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
  ${(p.ladderMin || []).length ? `<h3>Piezas del Ladder que vas a necesitar</h3><ul class="cols">${p.ladderMin.map((m) => `<li><b>${esc(m.name)}</b> · ${esc(m.para)}</li>`).join('')}</ul>` : ''}
  <h3>Equipos de la planta</h3>
  <ul class="cols">${p.equipment.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
  <h3>Señales</h3>
  <table><thead><tr><th>Dirección</th><th>Nombre</th><th>Función</th></tr></thead><tbody>${p.signals.map((s) => `<tr><td><code>${esc(s.address)}</code></td><td>${esc(s.name)}${s.category ? `<br><small>${esc(s.category)}</small>` : ''}</td><td>${esc(s.role)}${s.meaning ? `<br><small>${esc(s.meaning)}</small>` : ''}</td></tr>`).join('')}</tbody></table>
  <h3>Preguntas para tu cuaderno</h3>
  <ol>${p.questions.map((q) => `<li>${esc(q)}<div class="answer">${lines(3)}</div></li>`).join('')}</ol>
  <h3>Observaciones de la prueba con El Supervisor</h3>
  <div class="answer">${lines(5)}</div>
</section>`;
const html = `<!doctype html><html lang="es-MX"><meta charset="utf-8"><style>
@font-face{font-family:Manrope;src:url("${font}") format("woff2");font-weight:200 800}
@page{size:A4;margin:16mm 15mm 18mm}
*{box-sizing:border-box}body{font:10.5pt/1.45 Manrope,Arial,sans-serif;color:#111;-webkit-print-color-adjust:exact}
.cover{height:255mm;display:flex;flex-direction:column;justify-content:center;border:2px solid #111;padding:24mm}
.cover h1{font-size:30pt;line-height:1.1;margin:0 0 8mm}.cover p{font-size:12pt;max-width:130mm}
.cover small{margin-top:auto;font-size:9pt}
.how{page-break-before:always}.how li{margin:2mm 0}
.practice{page-break-before:always}
.practice header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #111;padding-bottom:2mm;margin-bottom:4mm}
.pid{font:800 18pt Manrope;letter-spacing:.04em}.meta{font-size:9pt}
h2{font-size:17pt;margin:0 0 2mm}h3{font-size:10pt;text-transform:uppercase;letter-spacing:.07em;margin:5mm 0 1.5mm;border-bottom:1px solid #777;padding-bottom:1mm}
.scenario{margin:0 0 3mm;color:#333;font-style:italic}.objective{border:2px solid #111;padding:3mm 4mm;margin:3mm 0}.objective b{font-size:8.5pt;letter-spacing:.1em}.objective p{margin:1mm 0 0;font-size:11.5pt;font-weight:700}
ul,ol{margin:0;padding-left:5mm}li{margin:1mm 0;break-inside:avoid}.cols{columns:2;column-gap:8mm}
table{width:100%;border-collapse:collapse;font-size:9pt}th,td{border:1px solid #555;padding:1mm 2mm;text-align:left;vertical-align:top}th{background:#ddd}code{font:8.5pt monospace}
.line{height:6mm;border-bottom:1px solid #888}.answer{margin-top:1mm}
</style><body>
<section class="cover"><div><h1>CodeGO Industrial<br>Cuaderno de ${catalog.length} prácticas guiadas</h1><p>Situaciones reales de industria y comercio, de un ventilador a una planta completa. Programa tu máquina en Ladder y deja que El Supervisor la pruebe.</p></div><small>Versión ${esc(version)} · zolvek.com.mx · Los ejercicios no certifican un control de seguridad para máquinas reales.</small></section>
<section class="how"><h2>Cómo trabajar</h2><ol>
<li>Lee el <b>objetivo</b> y lo que tu máquina debe lograr.</li>
<li>Abre la práctica en el simulador (archivo Pxx-inicio.ladder): la planta está armada y el Ladder en blanco.</li>
<li>Programa, valida y pulsa <b>Simular</b>. El Supervisor te pedirá apretar botones y observar.</li>
<li>Si algo se quema, se derrama o se desperdicia, El Supervisor lo grita: corrige y repite.</li>
<li>Responde las preguntas y anota lo que observaste.</li></ol>
<h3>Ruta de prácticas</h3><table><thead><tr><th>#</th><th>Práctica</th><th>Nivel</th><th>min</th></tr></thead><tbody>${catalog.map((p) => `<tr><td>P${p.id}</td><td>${esc(p.title)}</td><td>${esc(p.level)}</td><td>${p.time}</td></tr>`).join('')}</tbody></table></section>
${catalog.map(practice).join('')}
</body></html>`;

(async () => {
  const destPdf = process.argv[2];
  if (!destPdf) {
    console.error('Uso: node notebook.cjs salida.pdf');
    process.exit(1);
  }
  let generated = false;
  try {
    const { chromium } = require('playwright-core');
    const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({ path: destPdf, format: 'A4', printBackground: true, preferCSSPageSize: true });
    await browser.close();
    generated = true;
  } catch (err) {
    // Fallback directly to chromium CLI
    const tmpHtml = path.join(os.tmpdir(), `cuaderno-${Date.now()}.html`);
    fs.writeFileSync(tmpHtml, html, 'utf8');
    try {
      cp.execFileSync('/usr/bin/chromium', [
        '--headless',
        '--disable-gpu',
        '--no-pdf-header-footer',
        '--run-all-compositor-stages-before-draw',
        '--print-to-pdf=' + destPdf,
        tmpHtml
      ], { stdio: 'pipe' });
      generated = true;
    } finally {
      try { fs.unlinkSync(tmpHtml); } catch {}
    }
  }
  if (generated && fs.existsSync(destPdf)) {
    console.log('Cuaderno PDF:', destPdf, (fs.statSync(destPdf).size / 1024).toFixed(0) + ' KB');
  } else {
    console.error('Error generando cuaderno PDF');
    process.exit(1);
  }
})();
