/* Verificación de las 40 prácticas en navegador real (Chromium del sistema, sin tocar la sesión del usuario).
   Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-practices59.cjs [url] [--only 01,05] [--skip-live] [--skip-ui] [--skip-portal] [--jobs 4]
   · live:   exporta a tmp/ el programa de referencia PRIVADO de cada práctica (nunca a public/), lo carga en el simulador real,
             adjunta a El Supervisor y hace de alumno con un reloj falso (rápido y determinista): debe aprobar sin gritar y sin errores.
   · --variants: cada variante saboteada (programa con un error típico) debe hacer gritar a El Supervisor en el simulador real;
             con --shots DIR guarda una captura del primer grito.
   · ui:     ventana de prácticas del simulador (tarjetas, detalle, cargar, Ladder vacío y mismo escenario que la referencia), ?practica=NN.
   · portal: portal público con la demostración de cada práctica recorrida paso a paso. */
const { chromium } = require('playwright-core');
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process'), assertDeep = require('node:assert/strict');
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : fallback; };
const flag = (name) => process.argv.includes(name);
const base = process.argv.find((a) => /^https?:/.test(a)) || 'http://localhost:3100/';
const root = path.join(__dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'public/practicas/catalogo.json'), 'utf8'));
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const items = catalog.filter((c) => !only.length || only.includes(c.id));
const jobs = Number(arg('--jobs', 4));
const shotsDir = arg('--shots', '') ? path.resolve(arg('--shots')) : '';
const assert = (ok, text) => { if (!ok) throw new Error(text); };
const ignorable = /Failed to load resource|favicon|ERR_/;

// Los identificadores de objeto se generan al azar en cada compilación: se comparan por posición en la lista.
const stable = (plant) => {
  const ids = new Map(plant.map((o, i) => [o.id, `#${i}`]));
  return JSON.parse(JSON.stringify(plant, (key, value) => (typeof value === 'string' && ids.has(value) ? ids.get(value) : value)));
};

async function watch(ctx) {
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !ignorable.test(m.text())) errors.push(m.text()); });
  return { page, errors };
}

// ── Ayudas dentro de la página: operan los mandos como lo haría el alumno (sin depender de la geometría ni del puntero) ────
function installHelpers() {
  const MOMENTARY = ['button_no', 'button_nc', 'game_pad', 'game_cell'], LATCHING = ['switch', 'breaker', 'emergency'];
  const find = (ref) => {
    const [label, field] = String(ref).split('.');
    const o = project.plant.find((p) => p.label === label || (!field && p.address === label));
    if (!o) throw new Error(`no existe el mando «${ref}»`);
    return { o, field, node: document.querySelector(`.scene-object[data-object="${o.id}"]`) };
  };
  const control = ({ o, node }) => {
    const c = node?.querySelector('.physical-control');
    if (!c) throw new Error(`«${o.label}» no tiene mando físico`);
    return c;
  };
  const set = (ref, want) => {
    const f = find(ref);
    if (Boolean(plantEditor.state(f.o.id).latched) !== want) control(f).click();
  };
  const key = (ref, type) => control(find(ref)).dispatchEvent(new KeyboardEvent(type, { key: ' ', bubbles: true }));
  // Registra el último globo de grito que se mostró (aunque ya haya vuelto a la instrucción cuando la prueba lo consulte).
  new MutationObserver(() => { const b = document.querySelector('.sup-bubble.is-shout'); if (b) window.__shout = b.textContent; })
    .observe(document.body, { subtree: true, attributes: true, childList: true, characterData: true });
  window.__v = {
    down(ref) {
      const f = find(ref);
      if (f.field) {
        const m = /^(call|car)(\d)Address$/.exec(f.field);
        f.node.querySelector(m[1] === 'call' ? `.hall-call-btn[data-call-floor="${m[2]}"]` : `.cop-btn[data-car-btn="${m[2]}"]`).click();
      } else if (MOMENTARY.includes(f.o.type)) key(ref, 'keydown');
      else set(ref, true);
    },
    up(ref) { const f = find(ref); if (!f.field && MOMENTARY.includes(f.o.type)) key(ref, 'keyup'); },
    toggle(ref) { set(ref, true); },
    toggleOff(ref) { set(ref, false); },
    release(ref) { const f = find(ref); if (LATCHING.includes(f.o.type)) set(ref, false); else key(ref, 'keyup'); },
  };
}

async function perform(page, act, run) {
  if (!act || act.none) return;
  if (act.wait !== undefined) { for (let left = act.wait * 1000; left > 0; left -= 500) await run(Math.min(500, left)); return; }
  const events = [];
  for (const a of act.all || [act]) {
    const at = (a.after || 0) * 1000, k = ['press', 'release', 'toggle', 'toggleOff', 'hold'].find((x) => a[x] !== undefined);
    if (!k) continue;
    // Mantener hasta que El Supervisor alcance a confirmar el resultado. La
    // duración indicada prueba el mando; este margen cubre la estabilización
    // visual/PLC antes de soltar, igual que haría un alumno al esperar el OK.
    if (k === 'hold') events.push({ at, kind: 'down', ref: a.hold }, { at: at + (a.s || 2) * 1000 + 500, kind: 'up', ref: a.hold });
    else if (k === 'press') events.push({ at, kind: 'down', ref: a.press }, { at: at + 250, kind: 'up', ref: a.press });
    else events.push({ at, kind: k, ref: a[k] });
  }
  events.sort((a, b) => a.at - b.at);
  let now = 0;
  for (const e of events) {
    if (e.at > now) { await run(e.at - now); now = e.at; }
    await page.evaluate(({ kind, ref }) => window.__v[kind](ref), e);
  }
}

// ── 1 · Referencia privada en el simulador real con El Supervisor ────────────────────────────────────────────────────────
async function live(browser, item, variant = '') {
  const id = item.id, started = Date.now(), file = path.join(root, 'tmp', variant ? `var-p${id}-${variant}.ladder` : `ref-p${id}.ladder`);
  cp.execFileSync('node', [path.join(root, 'scripts/course/export-reference.cjs'), id, file, ...(variant ? [variant] : [])], { cwd: root, stdio: 'pipe' });
  const raw = fs.readFileSync(file, 'utf8');
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const { page, errors } = await watch(ctx);
  try {
    await page.clock.install({ time: Date.now() });
    await page.goto(base);
    await page.waitForFunction(() => window.plantEditor && window.PracticeSupervisor && window.CODEGO_BRIDGE);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    assert(await page.evaluate((text) => CODEGO_BRIDGE.cargarProgramaLadder(text), raw), `P${id}: la referencia no se pudo abrir`);
    await page.evaluate((n) => PracticeSupervisor.attach(n), id);
    assert(await page.evaluate(() => PracticeSupervisor.active) === id, `P${id}: El Supervisor no se adjuntó`);
    await page.evaluate(installHelpers);
    await page.evaluate(() => plantEditor.fit());
    await page.clock.pauseAt(Date.now() + 3000);
    let simulated = 0;
    const run = async (ms) => { await page.clock.runFor(ms); simulated += ms; };
    // La revisión estricta se pide como lo haría el alumno con «Revisar con el Supervisor» (sin el cuadro de confirmación).
    assert(await page.evaluate(() => PracticeSupervisor.review({ confirm: false })), `P${id}: no se pudo iniciar la revisión`);
    await run(300);
    let performed = -1, last = null;
    for (;;) {
      last = await page.evaluate(() => {
        const v = PracticeSupervisor.view();
        return v && { phase: v.phase, index: v.index, total: v.total, incidents: v.incidents, approved: v.approved, step: v.step?.id, act: v.step?.act ?? null, say: v.line.text };
      });
      assert(last, `P${id}: no hay prueba del Supervisor`);
      const bad = last.incidents.danger + last.incidents.waste + last.incidents.warn;
      if (variant) {
        if (bad || last.phase === 'failed') {
          await run(900);
          const shown = await page.evaluate(() => document.querySelector('.sup-bubble')?.textContent || document.querySelector('.sup-panel')?.textContent || '');
          // El grito debe seguir en pantalla casi un segundo después (no lo tapa el mensaje del siguiente paso).
          if (bad) assert(await page.evaluate(() => Boolean(window.__shout)), `P${id} [${variant}]: el grito nunca se mostró en el globo: «${shown.slice(0, 80)}»`);
          if (shotsDir && bad) { fs.mkdirSync(shotsDir, { recursive: true }); await page.screenshot({ path: path.join(shotsDir, `P${id}-${variant}.png`) }); }
          return { id, variant, shout: last.say, simulated: Math.round(simulated / 1000), seconds: Math.round((Date.now() - started) / 1000), shown: shown.slice(0, 60) };
        }
        if (last.phase === 'done') throw new Error(`P${id} [${variant}]: El Supervisor aprobó un programa saboteado sin gritar`);
      } else {
        assert(!bad, `P${id}: El Supervisor gritó en «${last.step}» a los ${(simulated / 1000).toFixed(1)} s: ${last.say}`);
      }
      if (last.phase === 'failed' && !variant) {
        const dump = flag('--debug') ? '\n' + JSON.stringify(await page.evaluate(() => Object.fromEntries(project.plant.filter((o) => o.type !== 'label').map((o) => { const s = plantEditor.state(o.id) || {}; return [o.label || o.type, { type: o.type, on: o.address ? engine.leerValor(o.address) : undefined, x: Math.round(s.x ?? o.x), y: Math.round(s.y ?? o.y), pos: s.position, stored: s.stored?.length ?? s.stored, vol: s.volume, holder: s.holder, transit: s.transit, belt: s.beltId ? 1 : 0, flow: s.flow }]; })))) : '';
        throw new Error(`P${id}: falló el paso «${last.step}» (${last.index + 1}/${last.total}) a los ${(simulated / 1000).toFixed(1)} s: ${last.say}${dump}`);
      }
      if (flag('--trace') && simulated / 1000 >= Number(arg('--from', 0)) && simulated / 1000 <= Number(arg('--to', 999))) {
        const t = await page.evaluate(() => ({ on: Object.entries(project.tablaMapeo).filter(([a]) => engine.leerValor(a)).map(([, s]) => s.nombre).join(' '), cargo: plantEditor.objects().filter((o) => o.type === 'cargo').slice(0, 8).map((o) => { const st = plantEditor.state(o.id) || {}; return `${(o.color || '').slice(1, 4)}@${Math.round(st.x)}${st.holder ? 'H' : ''}${st.beltId ? 'b' : ''}`; }).join(' ') }));
        console.log((simulated / 1000).toFixed(1).padStart(6), String(last.step).padEnd(18), 'ON:', t.on, '| cargo:', t.cargo);
      }
      if (last.phase === 'done') break;
      if (last.phase === 'instruct' && last.index !== performed) { performed = last.index; await perform(page, last.act, run); }
      await run(200);
      assert(simulated < 600000, `P${id}: la prueba no terminó en 600 s simulados (paso «${last.step}»)`);
    }
    assert(last.approved, `P${id}: no quedó aprobada: ${last.say}`);
    assert(!errors.length, `P${id}: errores de ejecución: ${errors.slice(0, 3).join(' | ')}`);
    return { id, steps: last.total, simulated: Math.round(simulated / 1000), seconds: Math.round((Date.now() - started) / 1000) };
  } finally { await ctx.close(); }
}

// ── 2 · Ventana de prácticas del simulador ──────────────────────────────────────────────────────────────────────────────
async function ui(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const { page, errors } = await watch(ctx), report = { cards: 0, loaded: 0 };
  try {
    await page.goto(base);
    await page.waitForFunction(() => window.plantEditor && window.PracticeSupervisor && window.PracticeGuide);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#open-practices');
    await page.waitForSelector('#practices-list .practice-card');
    assert(await page.locator('#practices-list .practice-card').count() === catalog.length, `la ventana debe listar ${catalog.length} prácticas`);
    assert(new RegExp(`^${catalog.length} Prácticas`).test(await page.locator('#practices-title').textContent()), 'el título no indica el total de prácticas');
    report.cards = catalog.length;
    for (const item of items) {
      await page.click(`#practices-list .button-practice-mission[data-id="${item.id}"]`);
      await page.click('#practice-detail-dialog .practice-guide-tabs [data-guide-tab="process"]');
      await page.waitForSelector('#practice-detail-dialog[open] #sim-p-guide .pg-plant');
      const detail = await page.evaluate(() => {
        const t = (id) => document.getElementById(id)?.textContent.trim() || '';
        const n = (sel) => document.querySelectorAll(sel).length;
        const d = document.getElementById('practice-detail-dialog'), scroll = d.querySelector('.practice-detail-scroll') || d;
        return { title: t('sim-p-title'), mission: t('sim-p-mission'), scenario: t('sim-p-scenario'), goals: n('#sim-p-requirements li'), setup: n('#sim-p-setup li'), signals: n('#sim-p-signals tr'), questions: n('#sim-p-questions li'),
          hints: n('#sim-p-guide details'), overflow: d.scrollWidth > d.clientWidth + 1 || scroll.scrollWidth > scroll.clientWidth + 1 };
      });
      assert(detail.title && detail.mission.length > 20 && detail.scenario.length > 20, `P${item.id}: faltan título, objetivo o escenario`);
      assert(detail.goals >= 3 && detail.setup >= 2 && detail.signals >= 4 && detail.questions >= 2, `P${item.id}: la ficha está incompleta ${JSON.stringify(detail)}`);
      assert(detail.hints >= 3, `P${item.id}: faltan pistas`);
      const extra = await page.evaluate(() => ({ pieces: document.querySelectorAll('#sim-p-laddermin li').length, meanings: document.querySelectorAll('#sim-p-signals .signal-meaning').length, rows: document.querySelectorAll('#sim-p-signals tr').length, devices: document.querySelectorAll('#sim-p-signals .signal-device').length }));
      assert(extra.pieces >= 2 && extra.meanings === extra.rows && extra.devices === extra.rows, `P${item.id}: la ficha debe mostrar las piezas del Ladder y qué es cada señal ${JSON.stringify(extra)}`);
      assert(!detail.overflow, `P${item.id}: la ficha desborda`);
      assert(!/ladder|bobina|contacto|temporizador|contador|peldaño/i.test(detail.mission), `P${item.id}: el objetivo menciona código`);
      await page.waitForFunction(() => document.querySelector('#sim-p-guide .pg-plant')?.shadowRoot?.querySelectorAll('.scene-object').length > 0);
      await page.click('#sim-p-footer-load-btn');
      await page.waitForFunction((n) => window.PracticeSupervisor.active === n, item.id);
      const loaded = await page.evaluate(() => ({ rungs: project.rungs.reduce((n, r) => n + (r.elementos?.length || 0) + (r.ramaParalela?.length || 0), 0), objects: project.plant.length, panel: Boolean(document.querySelector('.sup-panel')), project: JSON.parse(JSON.stringify(project)) }));
      assert(loaded.rungs === 0 && loaded.objects > 0 && loaded.panel, `P${item.id}: debe cargar la planta con el Ladder sin elementos y El Supervisor ${JSON.stringify({ ...loaded, project: undefined })}`);
      // El alumno parte del mismo escenario que se probó con la referencia privada.
      const ref = JSON.parse(fs.readFileSync(path.join(root, 'tmp', `ref-p${item.id}.ladder`), 'utf8'));
      const starter = JSON.parse(fs.readFileSync(path.join(root, 'public/practicas', item.file), 'utf8'));
      assertDeep.deepEqual(stable(starter.plant), stable(ref.plant), `P${item.id}: la planta del inicio difiere de la referencia`);
      const io = (table) => Object.fromEntries(Object.entries(table).filter(([address]) => /^%[IQ]/.test(address)));
      assertDeep.deepEqual(io(starter.tablaMapeo), io(ref.tablaMapeo), `P${item.id}: los símbolos de E/S del inicio difieren de la referencia`);
      assert(!starter.rungs.length, `P${item.id}: el archivo de inicio publica Ladder`);
      report.loaded++;
      await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      await page.click('#open-practices');
      await page.waitForSelector('#practices-list .practice-card');
    }
    // Enlace directo desde el portal
    const last = items.at(-1).id;
    await page.goto(`${base}?practica=${last}`);
    await page.waitForFunction((n) => window.PracticeSupervisor?.active === n && document.getElementById('practice-detail-dialog')?.open, last);
    report.deepLink = last;
    // Responsivo: la ficha no desborda en teléfono
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: 860 });
      const overflow = await page.evaluate(() => { const d = document.getElementById('practice-detail-dialog'); return d.scrollWidth > d.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1; });
      assert(!overflow, `la ficha desborda a ${width} px`);
    }
    assert(!errors.length, 'errores de ejecución: ' + errors.slice(0, 3).join(' | '));
    return report;
  } finally { await ctx.close(); }
}

// ── 3 · Portal público: cada demostración se recorre paso a paso ───────────────────────────────────────────────────────
async function portal(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  const { page, errors } = await watch(ctx), report = { demos: 0, steps: 0 };
  try {
    await page.goto(`${base}practicas/`);
    await page.waitForSelector('.practice-card');
    assert(await page.locator('.practice-card').count() === catalog.length, `el portal debe mostrar ${catalog.length} prácticas`);
    for (const item of items) {
      await page.locator(`[data-open="${item.id}"]`).click();
      await page.locator('#practice-detail-dialog .practice-guide-tabs [data-guide-tab="process"]').click();
      await page.waitForSelector('#practice-detail-dialog[open] #portal-guide [data-demo=next]');
      const total = Number((await page.locator('#portal-guide .demo-step-title').textContent()).match(/\/\s*(\d+)/)[1]);
      assert(total >= 6, `P${item.id}: la demostración tiene muy pocos pasos (${total})`);
      for (let i = 1; i < total; i++) {
        await page.locator('#portal-guide [data-demo=next]').click();
        const title = await page.locator('#portal-guide .demo-step-title').textContent();
        assert(title.startsWith(`${i + 1} /`), `P${item.id}: el paso ${i + 1} no avanzó (${title})`);
        report.steps++;
      }
      assert(await page.locator('#portal-guide .demo-current-step').count() >= 1, `P${item.id}: la demostración no muestra el paso actual`);
      const text = await page.locator('#portal-guide .demo-action').textContent();
      assert(text.trim().length > 5 && !/ladder|bobina|contacto|temporizador|peldaño/i.test(text), `P${item.id}: narración del paso inválida: ${text}`);
      await page.locator('.modal-close-btn').click();
      report.demos++;
    }
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: 860 });
      await page.locator(`[data-open="${items[0].id}"]`).click();
      await page.locator('#practice-detail-dialog .practice-guide-tabs [data-guide-tab="process"]').click();
      const overflow = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return document.documentElement.scrollWidth > innerWidth + 1 || d.scrollWidth > d.clientWidth + 1; });
      assert(!overflow, `el portal desborda a ${width} px`);
      await page.locator('.modal-close-btn').click();
    }
    assert(!errors.length, 'errores de ejecución: ' + errors.slice(0, 3).join(' | '));
    return report;
  } finally { await ctx.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const result = {};
  try {
    if (flag('--variants')) {
      const queue = [];
      for (const item of items) {
        const def = require(path.join(root, 'scripts/course/practices', `p${item.id}.cjs`));
        for (const name of Object.keys(def.variants || {})) queue.push([item, name]);
      }
      const fails = [];
      await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
        for (let job = queue.shift(); job; job = queue.shift()) {
          try { const r = await live(browser, job[0], job[1]); console.log(`  P${r.id} [${r.variant}] grita a los ${r.simulated} s: ${r.shout}`); }
          catch (e) { fails.push(e.message); console.log('  ✗ ' + e.message); }
        }
      }));
      assert(!fails.length, `${fails.length} variante(s) no hicieron gritar:\n- ` + fails.join('\n- '));
      result.variants = true;
    }
    if (!flag('--skip-live') && !flag('--variants')) {
      const queue = [...items], done = [], fails = [];
      await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
        for (let item = queue.shift(); item; item = queue.shift()) {
          try { const r = await live(browser, item); done.push(r); console.log(`  P${r.id} ✓ ${r.steps} pasos · ${r.simulated} s simulados · ${r.seconds} s reales`); }
          catch (e) { fails.push(e.message); console.log('  ✗ ' + e.message); }
        }
      }));
      assert(!fails.length, `${fails.length} práctica(s) fallaron en vivo:\n- ` + fails.join('\n- '));
      result.live = done.length;
    }
    if (!flag('--skip-ui') && !flag('--variants')) result.ui = await ui(browser);
    if (!flag('--skip-portal') && !flag('--variants')) result.portal = await portal(browser);
    console.log('OK verify-practices59', JSON.stringify(result));
  } catch (e) { console.error('FALLO verify-practices59:', e.message); process.exitCode = 1; }
  await browser.close();
})();
