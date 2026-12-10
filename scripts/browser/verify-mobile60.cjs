/* Verificación del teléfono (6.0): carcasa móvil, barra inferior, hoja «Más», biblioteca como hoja, pellizco y arrastre con dedos reales (CDP),
   Ladder con toques, Supervisor plegable y la revisión completa de una práctica con la pantalla táctil. También revisa que ninguna pantalla se
   desborde a lo ancho en varios tamaños. Uso: PORT=3100 node scripts/server...; node scripts/browser/verify-mobile60.cjs [url] */
const L = require('./lib60.cjs');
const { chromium, assert, base } = L;
const results = [];
const ok = (name) => { results.push(name); console.log('  ✔', name); };

// ── Dedos reales por CDP ────────────────────────────────────────────────────────────────────────────────────────────
async function fingers(page) {
  const client = await page.context().newCDPSession(page);
  const send = (type, pts) => client.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1 })) });
  return {
    async swipe(a, b, steps = 8) { await send('touchStart', [a]); for (let i = 1; i <= steps; i++) await send('touchMove', [{ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }]); await send('touchEnd', []); },
    async pinch(cx, cy, from, to, steps = 10) {
      const at = (r) => [{ x: cx - r, y: cy }, { x: cx + r, y: cy }];
      await send('touchStart', at(from));
      for (let i = 1; i <= steps; i++) await send('touchMove', at(from + ((to - from) * i) / steps));
      await send('touchEnd', []);
    },
  };
}
const box = async (page, sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
const center = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const settle = (page, ms = 350) => page.waitForTimeout(ms);

async function layoutAt(browser, w, h, label) {
  const { ctx, page, errors } = await L.open(browser, { viewport: { width: w, height: h }, touch: true, fake: false });
  await settle(page, 500);
  const info = await page.evaluate(() => ({ mobile: document.documentElement.classList.contains('is-mobile'), over: document.documentElement.scrollWidth - innerWidth, bar: Boolean(document.querySelector('#mobile-bar')), tabsHidden: getComputedStyle(document.querySelector('.workspace-tabs')).display === 'none' }));
  const phone = info.mobile;
  if (w <= 760 || h <= 500) assert(info.mobile && info.bar && info.tabsHidden, `${label}: carcasa móvil activa (${JSON.stringify(info)})`);
  else assert(!info.mobile, `${label}: no debe activarse la carcasa móvil`);
  assert(info.over <= 0, `${label}: desborde horizontal de ${info.over}px`);
  for (const view of ['plant', 'ladder']) {
    if (phone) await page.tap(`[data-tab=${view}]`); else await page.click(`[data-view=${view}]`);
    await settle(page, 250);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(over <= 0, `${label}/${view}: desborde horizontal de ${over}px`);
  }
  if (phone) {
    // Ningún control principal queda tapado por la barra inferior.
    const bar = await box(page, '#mobile-bar');
    const content = await page.evaluate(() => { const r = document.querySelector('.workbench').getBoundingClientRect(); return { b: r.bottom, r: r.right }; });
    if (h > 500) assert(content.b <= bar.y + 1, `${label}: el contenido (${content.b}) pasa bajo la barra (${bar.y})`);
    for (const b of await page.$$eval('#mobile-bar .mb-item', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.tab, r.width, r.height]; }))) assert(b[1] >= 44 && b[2] >= 40, `${label}: objetivo táctil pequeño en ${b[0]} (${b[1]}×${b[2]})`);
    await page.tap('[data-tab=practices]');
    await page.waitForFunction((width) => { const d = document.querySelector('#practices-dialog'); return d.open && d.getBoundingClientRect().width >= width - 1; }, w, { timeout: 3000 }).catch(() => {});
    const dlg = await page.evaluate(() => { const d = document.querySelector('#practices-dialog'); const r = d.getBoundingClientRect(); return { open: d.open, w: r.width, h: r.height, over: d.scrollWidth - d.clientWidth }; });
    assert(dlg.open && dlg.w >= w - 1 && dlg.over <= 0, `${label}: el diálogo de prácticas debe ocupar la pantalla sin desborde (${JSON.stringify(dlg)})`);
    await page.evaluate(() => document.querySelector('#practices-dialog').close());
  }
  assert(!errors.length, `${label}: errores de página ${errors.slice(0, 2)}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    console.log('Tamaños de pantalla');
    for (const [w, h, label] of [[360, 740, 'Android chico 360×740'], [390, 844, 'iPhone 390×844'], [430, 932, 'iPhone Max 430×932'], [320, 568, 'Mínimo 320×568'], [844, 390, 'Horizontal 844×390'], [768, 1024, 'Tableta 768×1024']]) { await layoutAt(browser, w, h, label); ok(label); }

    console.log('Barra inferior, hoja «Más» y simulación');
    const { ctx, page, errors } = await L.open(browser, { viewport: { width: 390, height: 844 }, touch: true, fake: false });
    await settle(page, 600);
    await page.tap('[data-tab=ladder]'); await settle(page);
    assert(await page.evaluate(() => document.getElementById('workspace-content').dataset.view) === 'ladder', 'la barra cambia a Ladder');
    assert(await page.evaluate(() => document.querySelector('[data-tab=ladder]').getAttribute('aria-pressed')) === 'true', 'Ladder queda marcado');
    await page.tap('[data-tab=plant]'); await settle(page);
    assert(await page.evaluate(() => document.getElementById('workspace-content').dataset.view) === 'plant', 'la barra vuelve a Planta');
    ok('cambiar de vista con la barra');
    await page.tap('[data-tab=run]'); await settle(page, 600);
    assert(await page.evaluate(() => document.documentElement.classList.contains('is-running')), 'Simular arranca la simulación');
    assert(/detener/i.test(await page.textContent('[data-tab=run] .mb-label')), 'el botón central pasa a Detener');
    await page.tap('[data-tab=run]'); await settle(page, 500);
    assert(!(await page.evaluate(() => document.documentElement.classList.contains('is-running'))), 'Detener la detiene');
    ok('simular y detener desde el pulgar');
    await page.tap('[data-tab=more]'); await settle(page, 400);
    const items = await page.$$eval('.ms-item', (els) => els.map((e) => e.textContent.trim()));
    for (const must of ['Nuevo', 'Abrir', 'Guardar', 'Deshacer', 'Rehacer', 'Componentes', 'Entradas y salidas', 'Arduino', 'Recreativos']) assert(items.includes(must), `la hoja «Más» debe ofrecer «${must}» (${items})`);
    assert((await box(page, '#mobile-sheet')).b <= 845, 'la hoja cabe en la pantalla');
    await page.tap('.ms-item[data-target=toggle-library]'); await settle(page, 600);
    assert(await page.evaluate(() => document.documentElement.classList.contains('library-open')), 'Componentes abre la biblioteca');
    const lib = await box(page, '.sidebar');
    assert(lib && lib.y > 150 && lib.b <= 790 && lib.w >= 388, `la biblioteca es una hoja inferior (${JSON.stringify(lib)})`);
    const n0 = await page.evaluate(() => project.plant.length);
    await page.tap('.plant-library-item >> nth=1'); await settle(page, 700);
    const n1 = await page.evaluate(() => project.plant.length);
    assert(n1 === n0 + 1, `un toque añade el componente (${n0}→${n1})`);
    assert(!(await page.evaluate(() => document.documentElement.classList.contains('library-open'))), 'la biblioteca se cierra tras añadir');
    await page.tap('[data-tab=more]'); await settle(page); await page.tap('.ms-item[data-target=undo]'); await settle(page, 400);
    assert(await page.evaluate(() => project.plant.length) === n0, 'Deshacer desde «Más» revierte');
    ok('hoja Más, biblioteca como hoja y deshacer');

    console.log('Dedos: pellizco y arrastre sobre la planta');
    await L.load(page, L.reference(5)); await settle(page, 600);
    const vp = await box(page, '#plant-viewport');
    const z0 = await page.evaluate(() => plantEditor.zoomValue());
    const f = await fingers(page);
    await f.pinch(vp.x + vp.w / 2, vp.y + vp.h / 2 - 60, 30, 130); await settle(page, 300);
    const z1 = await page.evaluate(() => plantEditor.zoomValue());
    assert(z1 > z0 * 1.6, `pellizco hacia afuera acerca (${z0.toFixed(2)}→${z1.toFixed(2)})`);
    await f.pinch(vp.x + vp.w / 2, vp.y + vp.h / 2 - 60, 130, 40); await settle(page, 300);
    const z2 = await page.evaluate(() => plantEditor.zoomValue());
    assert(z2 < z1 * 0.6, `pellizco hacia adentro aleja (${z1.toFixed(2)}→${z2.toFixed(2)})`);
    await page.evaluate(() => plantEditor.zoomAt(1.1, 200, 400));
    const s0 = await page.evaluate(() => [document.getElementById('plant-viewport').scrollLeft, document.getElementById('plant-viewport').scrollTop]);
    // Se arrastra desde un punto vacío del lienzo (sin equipos debajo), hacia donde todavía hay por recorrer.
    const spot = await page.evaluate(() => {
      const v = document.getElementById('plant-viewport').getBoundingClientRect();
      for (let y = v.bottom - 30; y > v.top + 30; y -= 24) for (let x = v.left + 40; x < v.right - 40; x += 24) { const t = document.elementFromPoint(x, y); if (t && !t.closest('[data-object], button, input, select') && t.closest('#plant-viewport')) return { x, y }; }
      return null;
    });
    assert(spot, 'debe haber un punto vacío en el lienzo');
    await f.swipe(spot, { x: spot.x < vp.w / 2 ? spot.x + 150 : spot.x - 150, y: spot.y - 40 });
    const s1 = await page.evaluate(() => [document.getElementById('plant-viewport').scrollLeft, document.getElementById('plant-viewport').scrollTop]);
    assert(Math.abs(s1[0] - s0[0]) > 80 || Math.abs(s1[1] - s0[1]) > 40, `un dedo desplaza la planta (${s0}→${s1})`);
    ok('pellizco para acercar/alejar y un dedo para desplazar');

    console.log('Supervisor plegable y revisión con la pantalla táctil');
    await page.evaluate(() => plantEditor.fit()); await settle(page, 300);
    await L.load(page, L.reference(1), 1); await settle(page, 800);
    const closed = await box(page, '#practice-bar');
    assert(closed.h <= 80, `el Supervisor plegado es bajo (${closed.h}px)`);
    await page.tap('#practice-bar .pb-main'); await settle(page, 400);
    const open = await box(page, '#practice-bar');
    assert(open.h > closed.h + 40, `al tocarlo se despliega (${closed.h}→${open.h})`);
    const review = await box(page, '#practice-bar .pb-review');
    assert(review && review.h >= 44 && review.w > 250, `«Revisar con el Supervisor» es grande (${JSON.stringify(review)})`);
    ok('Supervisor plegable');

    console.log('Ladder con toques: insertar, conectar, seleccionar y borrar');
    await L.load(page, L.fs.readFileSync(L.path.join(L.root, 'public/practicas/P01-inicio.ladder'), 'utf8')); await settle(page, 500);
    await page.tap('[data-tab=ladder]'); await settle(page, 400);
    assert(!(await page.evaluate(() => document.getElementById('diagnostics-panel').open)), 'el diagnóstico no debe abrirse solo en el teléfono');
    const addEl = async (type) => { await page.evaluate(() => [...document.querySelectorAll('.ladder-tools button')].find((b) => /Elemento/.test(b.textContent))?.click()); await settle(page, 300); await page.tap(`#insert-options button[data-insert="${type}"]`); await settle(page, 400); };
    await addEl('contacto_no'); await addEl('bobina');
    assert(await page.evaluate(() => document.querySelectorAll('.ladder-cell').length) === 2, 'dos instrucciones añadidas con toques');
    await page.evaluate(() => document.getElementById('ladder-fit').click()); await settle(page, 500);
    const ports = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.port')].map((p) => { const r = p.getBoundingClientRect(); return [`${p.dataset.port.slice(0, 4)}/${p.dataset.side}`, { x: r.x + r.width / 2, y: r.y + r.height / 2 }]; })));
    let P = await ports();
    const cells = [...new Set(Object.keys(P).filter((k) => !/^[LR]\//.test(k)).map((k) => k.split('/')[0]))];
    const tap = async (pt) => { await page.touchscreen.tap(pt.x, pt.y); await settle(page, 220); };
    const wires = () => page.evaluate(() => document.querySelectorAll('[data-wire]').length);
    await tap({ x: P['L/out'].x, y: P[cells[0] + '/in'].y }); await tap(P[cells[0] + '/in']);
    await tap(P[cells[0] + '/out']); await tap(P[cells[1] + '/in']);
    P = await ports();
    await tap(P[cells[1] + '/out']); await tap({ x: P['R/in'].x, y: P[cells[1] + '/out'].y });
    assert(await wires() === 3, `tres cables conectados con toques (hay ${await wires()})`);
    await page.evaluate(() => document.getElementById('ladder-zoom-label') && [...Array(7)].forEach(() => document.getElementById('ladder-zoom-in').click())); await settle(page, 400);
    const c0 = await page.evaluate(() => { const r = document.querySelector('.ladder-cell').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await tap(c0);
    assert(!(await page.evaluate(() => document.getElementById('mobile-selbar').hidden)), 'al tocar una instrucción aparece la barra de acciones');
    await page.tap('#mobile-selbar [data-sel=delete]'); await settle(page, 400);
    assert(await page.evaluate(() => document.querySelectorAll('.ladder-cell').length) === 1, 'Eliminar quita la instrucción seleccionada');
    assert(await wires() < 3, 'sus cables se van con ella');
    assert(await page.evaluate(() => document.getElementById('mobile-selbar').hidden), 'la barra de acciones se oculta sin selección');
    ok('Ladder con toques (insertar, conectar tres cables, seleccionar y eliminar)');

    console.log('Planta con toques: seleccionar, girar, duplicar, eliminar');
    await page.tap('[data-tab=plant]'); await settle(page, 400);
    await L.load(page, L.reference(5)); await settle(page, 500);
    const motor = await page.evaluate(() => { const o = project.plant.find((x) => x.type === 'motor'); const r = document.querySelector(`.scene-object[data-object="${o.id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: o.id }; });
    await page.touchscreen.tap(motor.x, motor.y); await settle(page, 300);
    assert(!(await page.evaluate(() => document.getElementById('mobile-selbar').hidden)), 'tocar un equipo muestra la barra de acciones');
    const rot0 = await page.evaluate((id) => project.plant.find((o) => o.id === id).rotation || 0, motor.id);
    await page.tap('#mobile-selbar [data-sel=rotate]'); await settle(page, 300);
    const rot1 = await page.evaluate((id) => project.plant.find((o) => o.id === id).rotation || 0, motor.id);
    assert(rot1 !== rot0, `Girar cambia la rotación (${rot0}→${rot1})`);
    const count = await page.evaluate(() => project.plant.length);
    await page.tap('#mobile-selbar [data-sel=duplicate]'); await settle(page, 300);
    assert(await page.evaluate(() => project.plant.length) === count + 1, 'Duplicar crea una copia');
    await page.tap('#mobile-selbar [data-sel=delete]'); await settle(page, 300);
    assert(await page.evaluate(() => project.plant.length) === count, 'Eliminar quita la copia seleccionada');
    ok('acciones de selección en la planta');

    assert(!errors.length, `errores de página: ${errors.slice(0, 3)}`);
    await ctx.close();

    console.log('Revisión completa con El Supervisor en el teléfono');
    for (const id of ['01', '05']) {
      const t = await L.open(browser, { viewport: { width: 390, height: 844 }, touch: true });
      await L.load(t.page, L.reference(id), id);
      await t.page.clock.pauseAt(Date.now() + 3000);
      const run = L.clock(t.page);
      await t.page.tap('#practice-bar .pb-main'); await t.page.waitForTimeout(100);
      await t.page.tap('#practice-bar .pb-review'); await t.page.waitForSelector('dialog.kit-dialog[open]', { timeout: 3000 });
      const okBtn = await box(t.page, 'dialog.kit-dialog[open] [data-kit=ok]');
      assert(okBtn && okBtn.h >= 44 && okBtn.b <= 845 && okBtn.r <= 391, `P${id}: el botón del cuadro de confirmación se alcanza con el pulgar (${JSON.stringify(okBtn)})`);
      await t.page.tap('dialog.kit-dialog[open] [data-kit=ok]');
      await run(400);
      let last = null, performed = -1, simulated = 0, phases = new Set();
      for (;;) {
        last = await t.page.evaluate(() => { const v = PracticeSupervisor.view(); return v && { phase: v.phase, index: v.index, total: v.total, act: v.step?.act ?? null, approved: v.approved, name: v.phaseName, incidents: v.incidents }; });
        assert(last, `P${id}: no hay prueba del Supervisor`);
        if (last.name) phases.add(last.name);
        if (['done', 'failed'].includes(last.phase)) break;
        if (last.phase === 'instruct' && last.index !== performed) { performed = last.index; await L.perform(t.page, last.act, async (ms) => { await run(ms); simulated += ms; }); }
        await run(200); simulated += 200;
        assert(simulated < 420000, `P${id}: la revisión no terminó (${JSON.stringify(last)})`);
      }
      assert(last.approved, `P${id}: la revisión debe aprobarse con la referencia (fase ${last.phase})`);
      assert(!last.incidents.danger, `P${id}: sin sustos`);
      const where = await t.page.evaluate(() => ({ cls: document.getElementById('practice-bar').className, h: document.getElementById('practice-bar').getBoundingClientRect().height, over: document.documentElement.scrollWidth - innerWidth }));
      assert(where.over <= 0, `P${id}: sin desborde tras la revisión`);
      assert(!t.errors.length, `P${id}: errores ${t.errors.slice(0, 2)}`);
      console.log(`    P${id}: aprobada en ${(simulated / 1000).toFixed(0)} s simulados · fases: ${[...phases].join(' → ')}`);
      await t.ctx.close();
    }
    ok('revisión estricta completa en pantalla táctil (P01 y P05)');
    console.log(`\nMÓVIL 6.0: ${results.length} bloques verificados`);
  } finally { await browser.close(); }
})().catch((e) => { console.error('✖', e.message); process.exit(1); });
