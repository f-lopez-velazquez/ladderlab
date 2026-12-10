/* La historieta 6.0 en navegador real: viñetas ilustradas de la ficha de una práctica (diorama, personajes, globos, etiquetas) y la bandeja
   «Historieta en vivo» que cuenta lo que hace TU máquina mientras simulas: uso de mandos, arranques, casi-accidentes, revisión del Supervisor,
   aislamiento de errores y celular. Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-comic60.cjs [url] [--shots DIR] [--only a,b] */
const { chromium, fs, path, assert, arg, base, open, load, reference, perform } = require('./lib60.cjs');
const shots = arg('--shots', '') ? path.resolve(arg('--shots')) : '';
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const log = (...a) => console.log(...a);
const shot = async (page, name, selector) => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); const el = selector && await page.$(selector); await (el || page).screenshot({ path: path.join(shots, `${name}.png`) }); };
const click = (page, sel) => page.evaluate((s) => { const n = document.querySelector(s); if (!n) throw new Error(`no existe ${s}`); n.click(); }, sel);
const run = (page) => async (ms) => { await page.clock.runFor(ms); };
const history = (page) => page.evaluate(() => LiveComic.history.map((p) => ({ kind: p.kind, title: p.title, text: p.text, peligro: p.peligro, focus: p.focus, set: p.set, t: p.t })));
const until = (page, label, fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).catch(() => { throw new Error(`no ocurrió: ${label}`); });

async function simulate(page, acts, { after = 3000 } = {}) {
  const go = run(page);
  await page.clock.pauseAt(Date.now() + 3000);
  await click(page, '#toggle-run');
  await go(500);
  for (const [kind, ref] of acts) {
    if (kind === 'press') { await page.evaluate((r) => __v.down(r), ref); await go(300); await page.evaluate((r) => __v.up(r), ref); }
    else await page.evaluate((r) => __v.toggle(r), ref);
    await go(2400);
  }
  await go(after);
  await page.waitForTimeout(900);
}
const scenes = (page, selector) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((host) => {
  const r = host.shadowRoot, cm = r?.querySelector('.cm');
  return cm && { danger: cm.classList.contains('is-danger'), bg: Boolean(r.querySelector('.cm-bg svg.scenery')), people: r.querySelectorAll('.ill-person').length, objects: r.querySelectorAll('.scene-object').length, tags: [...r.querySelectorAll('.cm-tag')].map((t) => t.textContent.trim()), balloon: r.querySelector('.cm-balloon')?.textContent.trim() || '', fx: [...r.querySelectorAll('.ill-fx')].map((f) => f.className.replace(/.*ill-fx-/, '')), w: host.clientWidth, h: host.clientHeight };
}), selector);

const tests = {
  async staticStory(browser) {
    const { ctx, page, errors } = await open(browser, { fake: false, viewport: { width: 1280, height: 900 } });
    try {
      await page.evaluate(() => openPracticeDetailModal('05'));
      await page.waitForSelector('#sim-p-story .sb-panel');
      const height = await page.evaluate(() => document.querySelector('#practice-detail-dialog .practice-detail-scroll').scrollHeight);
      for (let y = 0; y < height; y += 350) { await page.evaluate((v) => { document.querySelector('#practice-detail-dialog .practice-detail-scroll').scrollTop = v; }, y); await page.waitForTimeout(220); }
      await page.waitForFunction(() => [...document.querySelectorAll('#sim-p-story .sb-plant')].every((h) => h.shadowRoot?.querySelector('.cm-bg svg')), null, { timeout: 15000 });
      const panels = await scenes(page, '#sim-p-story .sb-plant');
      assert(panels.length === 6, `la historieta de P05 debe tener 6 viñetas: ${panels.length}`);
      assert(panels.every((p) => p.bg && p.objects >= 2 && p.people >= 1 && p.w > 300), `cada viñeta lleva escenario, equipos y personajes: ${JSON.stringify(panels.map((p) => [p.bg, p.objects, p.people, p.w]))}`);
      assert(panels[0].people === 2 && panels[0].tags.length >= 1 && /mensajes/.test(panels[0].balloon), `viñeta 1: reparto, etiquetas y globo: ${JSON.stringify(panels[0])}`);
      assert(panels.filter((p) => p.danger).length === 2 && panels[3].fx.includes('warn') && panels[4].fx.includes('sparks'), `viñetas de peligro con sus efectos: ${JSON.stringify(panels.map((p) => [p.danger, p.fx]))}`);
      assert(panels[1].tags.some((t) => /I0\.2.*ARRANQUE/.test(t)), `la viñeta de uso etiqueta la entrada de ARRANQUE: ${JSON.stringify(panels[1].tags)}`);
      const overflow = await page.evaluate(() => { const d = document.getElementById('practice-detail-dialog'); return d.scrollWidth > d.clientWidth + 1; });
      assert(!overflow, 'la ficha no debe desbordar');
      // Efecto 3D: con el puntero encima, las capas se inclinan.
      const box = await page.evaluate(() => { const r = document.querySelector('#sim-p-story .sb-plant').getBoundingClientRect(); document.querySelector('#sim-p-story .sb-plant').scrollIntoView({ block: 'center' }); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      const rect = await page.evaluate(() => { const r = document.querySelector('#sim-p-story .sb-plant').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      await page.mouse.move(rect.x + rect.w * 0.85, rect.y + rect.h * 0.25, { steps: 6 });
      await page.waitForTimeout(500);
      const tilt = await page.evaluate(() => document.querySelector('#sim-p-story .sb-plant').shadowRoot.querySelector('.cm').style.getPropertyValue('--ry'));
      assert(tilt && parseFloat(tilt) > 1, `el puntero inclina la escena (efecto 3D): --ry=${tilt}`);
      void box;
      await shot(page, 'story-dialog');
      assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
      log('  ✓ historieta estática: 6 viñetas con escenario en perspectiva, equipos reales, personajes, globos, etiquetas I/Q, efectos de peligro y efecto 3D');
    } finally { await ctx.close(); }
  },

  async liveNormal(browser) {
    const { ctx, page, errors } = await open(browser);
    try {
      await load(page, reference('05'), '05');
      assert(await page.evaluate(() => !document.getElementById('live-comic').hidden), 'la bandeja aparece con una práctica activa');
      assert((await page.textContent('#live-comic .lc-empty')).includes('Aquí se escribe la historia'), 'antes de simular invita a simular');
      await simulate(page, [['toggle', 'QF1'], ['press', 'ARRANQUE'], ['press', 'PARO']]);
      const list = await history(page);
      assert(list.length >= 2 && list.every((p) => p.set === 'taller'), `viñetas de la corrida: ${JSON.stringify(list.map((p) => p.title))}`);
      assert(list.some((p) => p.kind === 'uso' && /ARRANQUE/.test(p.title)) && list.some((p) => /PARO/.test(p.title)), 'se cuenta el uso de ARRANQUE y de PARO');
      assert(list.some((p) => /M1/.test(p.title + p.text) && /arranca/.test(p.title + p.text)), 'se cuenta que el motor arranca');
      assert(list.some((p) => /pulsador se aprieta y se suelta/.test(p.text)), 'la primera vez se cuenta cómo se usa un pulsador');
      assert(!list.some((p) => p.kind === 'peligro'), 'una máquina bien programada no provoca casi-accidentes');
      await until(page, 'las escenas de la bandeja se montan', () => [...document.querySelectorAll('#live-comic .lc-art')].every((h) => h.shadowRoot?.querySelector('.cm-bg svg')));
      const mounted = await scenes(page, '#live-comic .lc-art');
      assert(mounted.every((m) => m.bg && m.people >= 1 && m.objects >= 1), `cada viñeta de la bandeja es un diorama: ${JSON.stringify(mounted.map((m) => [m.bg, m.people, m.objects]))}`);
      const head = await page.textContent('#live-comic .lc-count');
      assert(/\d+ viñetas?/.test(head) && !/casi-accidente/.test(head), `contador: ${head}`);
      await shot(page, 'live-normal');
      // La bandeja se pliega y recuerda su estado tras recargar.
      await click(page, '#live-comic [data-act=toggle]');
      assert(await page.evaluate(() => document.getElementById('live-comic').classList.contains('is-collapsed') && localStorage.getItem('codego-comic-collapsed') === '1'), 'plegar guarda la preferencia');
      await click(page, '#live-comic [data-act=toggle]');
      // Ver todo y abrir una viñeta concreta.
      await click(page, '#live-comic [data-act=all]');
      await page.waitForSelector('#live-comic-dialog[open] .sb-panel');
      await until(page, 'el visor monta sus escenas', () => [...document.querySelectorAll('#live-comic-dialog .sb-plant')].slice(0, 2).every((h) => h.shadowRoot?.querySelector('.cm-bg svg')));
      const total = await page.evaluate(() => document.querySelectorAll('#live-comic-dialog .sb-panel').length);
      assert(total === list.length, `el visor muestra todas las viñetas: ${total} / ${list.length}`);
      await shot(page, 'live-dialog');
      await page.keyboard.press('Escape');
      await click(page, '#live-comic .lc-panel');
      await page.waitForSelector('#live-comic-dialog[open]');
      await page.keyboard.press('Escape');
      // Limpiar
      await click(page, '#live-comic [data-act=clear]');
      assert(await page.evaluate(() => LiveComic.history.length === 0 && Boolean(document.querySelector('#live-comic .lc-empty'))), 'limpiar borra las viñetas');
      assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
      log(`  ✓ historieta en vivo: ${list.length} viñetas (uso de mandos, arranques, cómo se usa cada equipo), plegar con memoria, ver todo, abrir una viñeta y limpiar`);
    } finally { await ctx.close(); }
  },

  async liveHazard(browser) {
    const { ctx, page, errors } = await open(browser);
    try {
      await ctx.addInitScript(() => { try { localStorage.setItem('codego-comic-collapsed', '1'); } catch {} });
      await page.reload();
      await page.waitForFunction(() => window.plantEditor && window.CODEGO_BRIDGE && window.LiveComic);
      await load(page, reference('05', 'ignora-emergencia'), '05');
      assert(await page.evaluate(() => LiveComic.collapsed), 'precondición: la bandeja empieza plegada');
      await simulate(page, [['toggle', 'QF1'], ['press', 'ARRANQUE'], ['toggle', 'E1']]);
      const list = await history(page);
      const danger = list.find((p) => p.kind === 'peligro');
      assert(danger && danger.peligro === 'choque' && /emergencia/i.test(danger.title), `se cuenta el casi-accidente: ${JSON.stringify(list.map((p) => p.title))}`);
      assert(danger.text.length > 80 && /raz|revis|manda|accidente/i.test(danger.text), 'explica la consecuencia y qué revisar');
      assert(await page.evaluate(() => !LiveComic.collapsed && !document.getElementById('live-comic').classList.contains('is-collapsed')), 'un casi-accidente despliega la bandeja plegada');
      await until(page, 'la escena del peligro se monta', () => document.querySelector('#live-comic .lc-panel.is-peligro .lc-art')?.shadowRoot?.querySelector('.cm-bg svg'));
      const [scene] = await scenes(page, '#live-comic .lc-panel.is-peligro .lc-art');
      assert(scene.danger && scene.fx.includes('sparks') && scene.people === 2 && scene.balloon.length > 4, `escena de peligro: ${JSON.stringify(scene)}`);
      assert(await page.evaluate(() => document.querySelector('#live-comic .lc-count').classList.contains('is-bad')), 'el contador resalta los casi-accidentes');
      await shot(page, 'live-hazard');
      assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
      log('  ✓ casi-accidente en vivo: la emergencia ignorada se cuenta con chispas, personajes y qué revisar; despliega la bandeja plegada');
    } finally { await ctx.close(); }
  },

  async reviewStory(browser) {
    const { ctx, page, errors } = await open(browser);
    try {
      await load(page, reference('01'), '01');
      await page.clock.pauseAt(Date.now() + 3000);
      const go = run(page);
      assert(await page.evaluate(() => PracticeSupervisor.review({ confirm: false })), 'la revisión no empezó');
      await go(300);
      for (let guard = 0; guard < 400; guard++) {
        const v = await page.evaluate(() => { const x = PracticeSupervisor.view(); return x && { phase: x.phase, index: x.index, act: x.step?.act ?? null }; });
        if (!v || ['done', 'failed'].includes(v.phase)) break;
        if (v.phase === 'instruct') { await perform(page, v.act, go); }
        await go(200);
      }
      await page.waitForTimeout(500);
      const list = await history(page);
      assert(list.some((p) => /^Paso 1:/.test(p.title)) && list.some((p) => p.kind === 'meta'), `la revisión se cuenta paso a paso y termina bien: ${JSON.stringify(list.map((p) => p.title))}`);
      assert(list.filter((p) => p.kind === 'peligro').length === 0, 'una revisión limpia no cuenta peligros');
      assert(list[0].set === 'cocina', 'P01 ocurre en la cocina');
      await shot(page, 'live-review');
      assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
      log(`  ✓ revisión con el Supervisor: ${list.length} viñetas (pasos, aciertos y resultado) en el escenario de la práctica`);
    } finally { await ctx.close(); }
  },

  async isolation(browser) {
    const { ctx, page, errors } = await open(browser);
    try {
      await load(page, reference('05'), '05');
      await page.evaluate(() => { ComicDirector.create = () => ({ tick() { throw new Error('boom del director'); }, hazard() { throw new Error('boom'); }, supervisor() { throw new Error('boom'); }, reset() {} }); });
      await page.evaluate(() => PracticeSupervisor.attach('05'));
      await simulate(page, [['toggle', 'QF1'], ['press', 'ARRANQUE']], { after: 1500 });
      assert(await page.evaluate(() => engine.leerValor('%Q0.0') !== undefined && CodeGO.running), 'la simulación sigue viva aunque falle la historieta');
      assert(!errors.some((e) => /boom/.test(e)), 'el fallo no llega a la página como error');
      log('  ✓ aislamiento: si la historieta falla, la simulación sigue');
    } finally { await ctx.close(); }
  },

  async noPractice(browser) {
    const { ctx, page } = await open(browser);
    try {
      assert(await page.evaluate(() => document.getElementById('live-comic').hidden), 'sin práctica activa no hay bandeja');
      await load(page, reference('05'), '05');
      assert(await page.evaluate(() => !document.getElementById('live-comic').hidden), 'con práctica aparece');
      await page.evaluate(() => PracticeSupervisor.detach());
      assert(await page.evaluate(() => document.getElementById('live-comic').hidden), 'al salir de la práctica se oculta');
      log('  ✓ la bandeja sólo aparece con una práctica activa');
    } finally { await ctx.close(); }
  },

  async mobile(browser) {
    const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, touch: true });
    try {
      await load(page, reference('05', 'ignora-emergencia'), '05');
      assert(await page.evaluate(() => LiveComic.collapsed), 'en celular la bandeja empieza plegada');
      await simulate(page, [['toggle', 'QF1'], ['press', 'ARRANQUE'], ['toggle', 'E1']]);
      assert(await page.evaluate(() => !LiveComic.collapsed), 'el casi-accidente la despliega en celular');
      await until(page, 'escena del peligro en celular', () => document.querySelector('#live-comic .lc-panel.is-peligro .lc-art')?.shadowRoot?.querySelector('.cm-bg svg'));
      const m = await page.evaluate(() => { const p = document.querySelector('#live-comic .lc-panel'); return { w: Math.round(p.getBoundingClientRect().width), tray: Math.round(document.getElementById('live-comic').getBoundingClientRect().height), overflow: document.documentElement.scrollWidth - innerWidth }; });
      assert(m.w <= 240 && m.tray <= 300 && m.overflow <= 0, `bandeja compacta en celular: ${JSON.stringify(m)}`);
      await shot(page, 'live-mobile');
      assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
      log(`  ✓ celular 390 px: bandeja de ${m.tray} px, viñetas de ${m.w} px, sin desbordes`);
    } finally { await ctx.close(); }
  },
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  let failed = 0;
  try {
    for (const [name, fn] of Object.entries(tests)) {
      if (only.length && !only.includes(name)) continue;
      try { await fn(browser); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
    }
  } finally { await browser.close(); }
  if (failed) { console.error(`FALLÓ verify-comic60 (${failed})`); process.exit(1); }
  log('OK verify-comic60');
})();
