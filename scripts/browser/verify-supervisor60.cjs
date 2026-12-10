/* El Supervisor 6.0 en navegador real: modos (sin supervisor / vigilar / revisión estricta), barra de práctica, revisión que falla y se repite
   sin recargar, aviso previo si el Ladder está vacío, aislamiento de errores, planta limpia en cada simulación y diseño en celular.
   Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-supervisor60.cjs [url] [--shots DIR] */
const { chromium, fs, path, assert, arg, base, installHelpers, perform, reference, open, load, root } = require('./lib60.cjs');
const shots = arg('--shots', '') ? path.resolve(arg('--shots')) : '';
const log = (...a) => console.log(...a);

const pause = (page) => page.clock.pauseAt(Date.now() + 3000);
const runner = (page) => async (ms) => { await page.clock.runFor(ms); };
const click = (page, selector) => page.evaluate((s) => { const n = document.querySelector(s); if (!n) throw new Error(`no existe ${s}`); n.click(); }, selector);
const bar = (page) => page.evaluate(() => {
  const b = document.getElementById('practice-bar'), t = (s) => b.querySelector(s)?.textContent?.trim() || '';
  return { hidden: b.hidden, mode: b.dataset.mode, state: b.dataset.state, where: t('.pb-where'), say: t('.pb-say'), extra: t('.pb-extra'), acts: [...b.querySelectorAll('[data-act]')].map((x) => x.dataset.act), reviewVisible: Boolean(b.querySelector('.pb-review')?.offsetParent), modesVisible: Boolean(b.querySelector('.pb-modes')?.offsetParent), checked: [...b.querySelectorAll('[data-mode][aria-checked=true]')].map((x) => x.dataset.mode) };
});
const panel = (page) => page.evaluate(() => { const p = document.querySelector('.sup-panel'); return p ? { gone: p.classList.contains('is-gone'), shout: Boolean(p.querySelector('.sup-bubble.is-shout')) } : null; });
const shot = async (page, name, clip) => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}.png`), ...(clip ? { clip } : {}) }); };
const dialog = (page) => page.evaluate(() => { const d = document.querySelector('dialog.kit-dialog[open]'); return d ? { title: d.querySelector('h2')?.textContent, text: d.querySelector('.kit-body')?.textContent, ok: d.querySelector('[data-kit=ok]')?.textContent, cancel: d.querySelector('[data-kit=cancel]')?.textContent || null } : null; });
const answer = async (page, ok = true) => { await click(page, `dialog.kit-dialog[open] [data-kit=${ok ? 'ok' : 'cancel'}]`); };

// Hace de alumno: ejecuta cada paso que pide El Supervisor hasta que la revisión termina. Devuelve la última vista.
async function student(page, run, { limit = 400000 } = {}) {
  let simulated = 0, performed = -1, last = null;
  const step = async (ms) => { await run(ms); simulated += ms; };
  for (;;) {
    last = await page.evaluate(() => { const v = PracticeSupervisor.view(); return v && { phase: v.phase, index: v.index, total: v.total, act: v.step?.act ?? null, id: v.step?.id, approved: v.approved }; });
    assert(last, 'no hay prueba del Supervisor');
    if (['done', 'failed'].includes(last.phase)) return { ...last, simulated };
    if (last.phase === 'instruct' && last.index !== performed) { performed = last.index; await perform(page, last.act, step); }
    await step(200);
    assert(simulated < limit, `la revisión no terminó en ${limit / 1000} s simulados`);
  }
}

async function barAndModes(browser) {
  const { ctx, page, errors } = await open(browser);
  try {
    await load(page, reference('05'), '05');
    await pause(page);
    let b = await bar(page);
    assert(!b.hidden && b.mode === 'watch' && b.state === 'watch', `la barra debe aparecer en modo vigilar: ${JSON.stringify(b)}`);
    assert(/LISTO/.test(b.where) && /SIMULAR/.test(b.say), `texto inicial de la barra: ${b.where} / ${b.say}`);
    assert(b.acts.includes('review') && b.checked.join() === 'watch', 'faltan «Revisar con el Supervisor» o el modo vigilar activo');
    await shot(page, 'bar-watch', { x: 0, y: 0, width: 1500, height: 190 });
    await click(page, '#practice-bar [data-mode=off]');
    b = await bar(page);
    assert(b.state === 'off' && b.checked.join() === 'off' && /apagado/i.test(b.say), `modo apagado: ${JSON.stringify(b)}`);
    assert(await page.evaluate(() => PracticeSupervisor.view()) === null, 'apagado no debe tener cerebro');
    assert(await page.evaluate(() => localStorage.getItem('codego-supervisor-mode')) === 'off', 'el modo apagado no se recordó');
    await shot(page, 'bar-off', { x: 0, y: 0, width: 1500, height: 190 });
    // Recargar la página conserva la elección.
    await page.reload();
    await page.waitForFunction(() => window.plantEditor && window.PracticeSupervisor && window.CODEGO_BRIDGE);
    await load(page, reference('05'), '05');
    b = await bar(page);
    assert(b.checked.join() === 'off', `tras recargar debía seguir apagado: ${JSON.stringify(b)}`);
    await click(page, '#practice-bar [data-mode=watch]');
    b = await bar(page);
    assert(b.state === 'watch' && b.checked.join() === 'watch', 'no volvió a vigilar');
    assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
    log('  ✓ barra de práctica y modos (apagar, vigilar, recordar tras recargar)');
  } finally { await ctx.close(); }
}

async function watchMode(browser) {
  const { ctx, page, errors } = await open(browser);
  try {
    await load(page, reference('05', 'ignora-emergencia'), '05');
    await pause(page);
    const run = runner(page);
    await click(page, '#toggle-run');
    await run(500);
    let v = await page.evaluate(() => PracticeSupervisor.view());
    assert(v.phase === 'watch' && v.index === 0, `en modo vigilar no hay guion: ${v.phase}`);
    await page.evaluate(() => { __v.toggle('QF1'); });
    await run(300);
    await page.evaluate(() => __v.down('ARRANQUE'));
    await run(250);
    await page.evaluate(() => __v.up('ARRANQUE'));
    await run(800);
    assert(await page.evaluate(() => engine.leerValor('%Q0.0')), 'el motor debía estar encendido (probando de a poco, sin el guion)');
    v = await page.evaluate(() => PracticeSupervisor.view());
    assert(v.index === 0 && v.phase === 'watch' && v.incidents.danger === 0, 'el modo vigilar no debe avanzar pasos ni regañar sin motivo');
    assert((await panel(page)).gone, 'el personaje no debe estorbar si no hay peligro');
    let b = await bar(page);
    assert(/VIGILANDO/.test(b.where), `barra al simular: ${b.where}`);
    // Peligro real: paro de emergencia accionado y la máquina sigue trabajando → grita aunque sea modo vigilar.
    await page.evaluate(() => __v.toggle('E1'));
    await run(2800);
    v = await page.evaluate(() => PracticeSupervisor.view());
    assert(v.incidents.danger >= 1, 'el Supervisor debía gritar por el paro ignorado');
    const p = await panel(page);
    assert(p && !p.gone && p.shout, `el grito debía verse: ${JSON.stringify(p)}`);
    b = await bar(page);
    assert(/Sustos y desperdicios: [1-9]/.test(b.extra), `la barra debe contar el susto: ${b.extra}`);
    await shot(page, 'shout-watch');
    await run(9000);
    assert((await panel(page)).gone, 'tras unos segundos el personaje debe retirarse solo');
    // Reiniciar la planta en plena simulación: sin recargar, motor apagado y contador de sustos en cero.
    await page.evaluate(() => { window.__marker = 'sigo-aqui'; });
    await click(page, '#practice-bar [data-act=restart]');
    await run(400);
    assert(await page.evaluate(() => window.__marker) === 'sigo-aqui', 'reiniciar la planta no debe recargar la página');
    assert(await page.evaluate(() => CodeGO.running), 'después de reiniciar la planta la simulación debe seguir corriendo');
    assert(!(await page.evaluate(() => engine.leerValor('%Q0.0'))), 'la planta reiniciada debe empezar con el motor apagado');
    v = await page.evaluate(() => PracticeSupervisor.view());
    assert(v.incidents.danger === 0, 'el reinicio debe poner en cero los sustos');
    assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
    log('  ✓ modo vigilar (sin guion, grita ante peligros, se retira, reinicio de planta)');
    // Sin supervisor: el mismo peligro no despierta nada.
    await click(page, '#practice-bar [data-mode=off]');
    await page.evaluate(() => { __v.toggle('QF1'); });
    await run(300);
    await page.evaluate(() => __v.down('ARRANQUE'));
    await run(250);
    await page.evaluate(() => __v.up('ARRANQUE'));
    await run(500);
    await page.evaluate(() => __v.toggle('E1'));
    await run(3000);
    assert(await page.evaluate(() => PracticeSupervisor.view()) === null, 'apagado: ni siquiera debe haber vigilancia');
    assert((await panel(page)).gone, 'apagado: el personaje no debe aparecer');
    log('  ✓ sin supervisor: silencio total aunque haya peligro');
  } finally { await ctx.close(); }
}

async function reviewFlow(browser) {
  const { ctx, page, errors } = await open(browser);
  try {
    await load(page, reference('01', 'paro-sin-prioridad'), '01');
    await pause(page);
    const run = runner(page);
    await page.evaluate(() => { window.__marker = 'sigo-aqui'; });
    // 1 · Pedir la revisión: confirmación, planta reiniciada, modo estricto.
    await click(page, '#practice-bar .pb-review');
    let d = await dialog(page);
    assert(d && /empezamos/i.test(d.title) && d.cancel, `falta el cuadro de confirmación: ${JSON.stringify(d)}`);
    await shot(page, 'review-confirm');
    await answer(page, false);
    assert(!(await page.evaluate(() => CodeGO.running)) && (await bar(page)).state === 'watch', 'cancelar no debe empezar nada');
    await click(page, '#practice-bar .pb-review');
    await answer(page, true);
    await run(400);
    let b = await bar(page);
    assert(b.state === 'review' && /^FASE 1\//.test(b.where), `debía empezar la revisión estricta: ${JSON.stringify(b)}`);
    assert(await page.evaluate(() => CodeGO.running), 'la revisión debe simular');
    assert(!b.reviewVisible && !b.modesVisible && b.acts.includes('hint') && b.acts.includes('exit') && b.acts.includes('restart'), `acciones de la revisión: ${b.acts}`);
    await shot(page, 'bar-review', { x: 0, y: 0, width: 1500, height: 190 });
    // 2 · El alumno obedece; el programa tiene un error → la revisión no se supera.
    const end = await student(page, run);
    assert(end.phase === 'failed', `el programa saboteado no debía aprobar: ${end.phase}`);
    b = await bar(page);
    assert(b.state === 'failed' && /NO SUPERADA/.test(b.where), `estado tras fallar: ${JSON.stringify(b)}`);
    for (const a of ['fix', 'again', 'free']) assert(b.acts.includes(a), `falta el botón ${a}: ${b.acts}`);
    await shot(page, 'bar-failed', { x: 0, y: 0, width: 1500, height: 190 });
    // 3 · Repetir sin recargar.
    await click(page, '#practice-bar [data-act=again]');
    d = await dialog(page);
    assert(d, 'repetir también pide confirmación');
    await answer(page, true);
    await run(400);
    let v = await page.evaluate(() => PracticeSupervisor.view());
    b = await bar(page);
    assert(b.state === 'review' && v.index === 0 && v.phase !== 'failed', `repetir debe volver al primer paso: ${JSON.stringify({ b, v: v.phase, i: v.index })}`);
    assert(await page.evaluate(() => window.__marker) === 'sigo-aqui', 'repetir no debe recargar la página');
    // 4 · Salir a media revisión deja todo libre.
    await click(page, '#practice-bar [data-act=exit]');
    b = await bar(page);
    assert(b.state === 'watch' && (await page.evaluate(() => PracticeSupervisor.mode)) === 'watch', `salir debe volver a vigilar: ${JSON.stringify(b)}`);
    assert(await page.evaluate(() => CodeGO.running), 'salir de la revisión no apaga la simulación');
    // 5 · Fallar de nuevo y elegir «Corregir mi programa» → a edición.
    await click(page, '#practice-bar .pb-review');
    await answer(page, true);
    await run(400);
    const end2 = await student(page, run);
    assert(end2.phase === 'failed', 'la segunda revisión también debía fallar');
    await click(page, '#practice-bar [data-act=fix]');
    await run(200);
    assert(!(await page.evaluate(() => CodeGO.running)), '«Corregir mi programa» debe volver a edición');
    b = await bar(page);
    assert(b.state === 'watch', `después de corregir queda en vigilar: ${b.state}`);
    // 6 · Detener la simulación a media revisión la interrumpe sin dejar nada trabado.
    await click(page, '#practice-bar .pb-review');
    await answer(page, true);
    await run(600);
    assert((await bar(page)).state === 'review', 'tercera revisión en curso');
    await click(page, '#toggle-run');
    await run(200);
    b = await bar(page);
    assert(b.state === 'watch' && /detuvo/.test(b.say), `interrumpir con Editar: ${JSON.stringify(b)}`);
    assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
    log('  ✓ revisión estricta: confirmar, fallar, repetir, salir, corregir e interrumpir sin recargar');
  } finally { await ctx.close(); }
}

async function approveFlow(browser) {
  const { ctx, page, errors } = await open(browser);
  try {
    await load(page, reference('01'), '01');
    await pause(page);
    const run = runner(page);
    assert(await page.evaluate(() => PracticeSupervisor.review({ confirm: false })), 'la revisión no empezó');
    await run(300);
    const end = await student(page, run);
    assert(end.phase === 'done' && end.approved, `la referencia debe aprobar: ${JSON.stringify(end)}`);
    const b = await bar(page);
    assert(b.state === 'approved' && /APROBADA/.test(b.where) && /Sustos y desperdicios: 0/.test(b.extra), `barra aprobada: ${JSON.stringify(b)}`);
    for (const a of ['again', 'free', 'cert']) assert(b.acts.includes(a), `falta el botón ${a}`);
    await shot(page, 'bar-approved', { x: 0, y: 0, width: 1500, height: 190 });
    // El resultado queda sellado en la huella del archivo y la constancia se puede abrir.
    await page.waitForFunction(() => project.huella.cadena.some((e) => e.ev === 'revision'));
    const sealed = await page.evaluate(() => project.huella.cadena.filter((e) => e.ev === 'revision').map((e) => ({ ...e.d, firmado: Boolean(e.s), programa: e.c })));
    assert(sealed.length === 1 && sealed[0].ok === true && sealed[0].practica === '01' && sealed[0].sustos === 0 && sealed[0].perfecta === true, `la revisión debe quedar en la huella: ${JSON.stringify(sealed)}`);
    assert(sealed[0].de >= 5 && sealed[0].pasos === sealed[0].de && sealed[0].firmado && sealed[0].registro.length >= sealed[0].de && sealed[0].evidencia.length === 64, `la revisión lleva pasos, registro, evidencia y firma: ${JSON.stringify({ ...sealed[0], registro: sealed[0].registro?.length })}`);
    const verdict = await page.evaluate(async () => { const v = await Identity.verifyAll(project), s = Identity.summary(project.huella, project); return { ok: v.ok, firmada: v.firmada, sup: s.supervisor }; });
    assert(verdict.ok && verdict.firmada, 'la huella con la revisión sigue siendo íntegra y firmada');
    assert(verdict.sup.perfecta && verdict.sup.vigente && verdict.sup.sustos === 0, `Supervisor al 100 % y vigente: ${JSON.stringify(verdict.sup)}`);
    assert(await page.evaluate(() => document.querySelector('#identity-badge span').textContent.includes('100 %') && document.getElementById('identity-badge').dataset.supervisor === 'perfecta'), 'la insignia debe mostrar el 100 %');
    await click(page, '#practice-bar [data-act=cert]');
    await page.waitForSelector('dialog#certificate-dialog[open]');
    const cert = await page.textContent('#certificate-dialog .constancia');
    assert(/REVISIÓN APROBADA/.test(cert) && cert.includes('Prueba Automática') && /Campana/.test(cert), `constancia: ${cert.replace(/\s+/g, ' ').slice(0, 200)}`);
    await shot(page, 'certificate');
    await click(page, '#certificate-dialog [data-kit-action=close]');
    await click(page, '#practice-bar [data-act=free]');
    assert((await bar(page)).state === 'watch', '«Seguir probando» debe volver a vigilar');
    assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
    log('  ✓ revisión aprobada: constancia de limpieza, repetir y seguir probando');
  } finally { await ctx.close(); }
}

async function preflight(browser) {
  const { ctx, page, errors } = await open(browser);
  try {
    const starter = fs.readFileSync(path.join(root, 'public/practicas/P01-inicio.ladder'), 'utf8');
    await load(page, starter, '01');
    await pause(page);
    await click(page, '#practice-bar .pb-review');
    await page.waitForFunction(() => document.querySelector('dialog.kit-dialog[open]'));
    const d = await dialog(page);
    assert(/Aún no se puede revisar/.test(d.title) && /vacío/.test(d.text), `aviso previo con Ladder vacío: ${JSON.stringify(d)}`);
    await shot(page, 'review-blocked');
    await answer(page, true);
    assert(!(await page.evaluate(() => CodeGO.running)) && (await bar(page)).state === 'watch', 'sin programa no se simula ni se revisa');
    assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
    log('  ✓ revisar con el Ladder vacío avisa qué falta y no arranca nada');
  } finally { await ctx.close(); }
}

async function isolation(browser) {
  const { ctx, page, errors } = await open(browser);
  try {
    await page.evaluate(() => {
      const create = Supervisor.create;
      Supervisor.create = (...args) => { const brain = create(...args); brain.tick = () => { throw new Error('boom del supervisor'); }; return brain; };
    });
    await load(page, reference('01'), '01');
    await pause(page);
    const run = runner(page);
    await click(page, '#toggle-run');
    await run(300);
    await page.evaluate(() => __v.down('S1_MARCHA'));
    await run(250);
    await page.evaluate(() => __v.up('S1_MARCHA'));
    await run(1200);
    assert(await page.evaluate(() => engine.leerValor('%Q0.0')), 'la simulación debe seguir viva aunque el Supervisor falle');
    const b = await bar(page);
    assert(b.state === 'off' && /apart/.test(b.say), `el Supervisor debía apartarse sin estorbar: ${JSON.stringify(b)}`);
    assert(await page.evaluate(() => localStorage.getItem('codego-supervisor-mode')) !== 'off', 'un fallo interno no debe quedar guardado como elección del alumno');
    assert(!errors.length, `un fallo del Supervisor no debe llegar a la consola como error de la página: ${errors.slice(0, 3).join(' | ')}`);
    // Se puede volver a activar sin recargar.
    await page.evaluate(() => { delete Supervisor.create; });
    log('  ✓ aislamiento: si el Supervisor falla, se aparta y la simulación sigue');
  } finally { await ctx.close(); }
}

async function freshStart(browser) {
  const { ctx, page, errors } = await open(browser);
  try {
    await load(page, reference('05'), '05');
    await pause(page);
    const run = runner(page);
    await click(page, '#toggle-run');
    await run(300);
    await page.evaluate(() => { __v.toggle('QF1'); __v.toggle('FALLA_TERMICA'); });
    await run(500);
    await click(page, '#toggle-run');
    await run(100);
    const dirty = await page.evaluate(() => { const o = project.plant.find((p) => p.label === 'FALLA_TERMICA'); return plantEditor.state(o.id).latched; });
    assert(dirty === true, 'precondición: el interruptor quedó activado al terminar la corrida');
    await click(page, '#toggle-run');
    await run(300);
    const clean = await page.evaluate(() => {
      const f = project.plant.find((p) => p.label === 'FALLA_TERMICA'), q = project.plant.find((p) => p.label === 'QF1');
      return { falla: plantEditor.state(f.id).latched, qf1: plantEditor.state(q.id).latched, qf1Initial: Boolean(q.initial) };
    });
    assert(clean.falla === false && clean.qf1 === clean.qf1Initial, `cada simulación debe arrancar de la escena inicial: ${JSON.stringify(clean)}`);
    assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
    log('  ✓ cada simulación arranca limpia (mandos y estados de la corrida anterior no se arrastran)');
  } finally { await ctx.close(); }
}

async function mobile(browser) {
  const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, touch: true });
  try {
    await load(page, reference('05'), '05');
    await pause(page);
    const m = await page.evaluate(() => {
      const b = document.getElementById('practice-bar').getBoundingClientRect();
      const btns = [...document.querySelectorAll('#practice-bar button')].map((x) => Math.round(x.getBoundingClientRect().height));
      return { w: Math.round(b.width), h: Math.round(b.height), btns, overflow: document.documentElement.scrollWidth - innerWidth, coarse: matchMedia('(pointer: coarse)').matches };
    });
    assert(m.overflow <= 0, `no debe haber desplazamiento horizontal: ${m.overflow}px`);
    assert(m.btns.length >= 3 && Math.min(...m.btns) >= 40, `botones táctiles de al menos 40 px: ${m.btns}`);
    assert(m.h <= 190, `la barra no debe comerse la pantalla en celular: ${m.h}px`);
    await shot(page, 'bar-mobile');
    assert(!errors.length, `errores: ${errors.slice(0, 3).join(' | ')}`);
    log(`  ✓ celular 390 px: barra de ${m.h} px, botones ≥ ${Math.min(...m.btns)} px, sin desbordes`);
  } finally { await ctx.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const only = (arg('--only', '') || '').split(',').filter(Boolean);
  const tests = { barAndModes, watchMode, reviewFlow, approveFlow, preflight, isolation, freshStart, mobile };
  let failed = 0;
  try {
    for (const [name, fn] of Object.entries(tests)) {
      if (only.length && !only.includes(name)) continue;
      try { await fn(browser); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
    }
  } finally { await browser.close(); }
  if (failed) { console.error(`FALLÓ verify-supervisor60 (${failed})`); process.exit(1); }
  log('OK verify-supervisor60');
})();
