/* Utilidades compartidas de las pruebas de navegador 6.0: abrir la app con reloj falso, cargar un .ladder, operar los mandos de la planta
   como lo haría el alumno (teclas y clics sobre `.physical-control`) y esperar a que algo ocurra. */
const { chromium } = require('playwright-core');
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const root = path.join(__dirname, '../..');
const ignorable = /Failed to load resource|favicon|ERR_/;
const assert = (ok, text) => { if (!ok) throw new Error(text); };
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : fallback; };
const flag = (name) => process.argv.includes(name);
const base = process.argv.find((a) => /^https?:/.test(a)) || 'http://localhost:3100/';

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
    if (k === 'hold') events.push({ at, kind: 'down', ref: a.hold }, { at: at + (a.s || 2) * 1000 + 150, kind: 'up', ref: a.hold });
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


// Exporta el programa de referencia (o una variante saboteada) de una práctica a tmp/ y devuelve su texto.
function reference(id, variant = '') {
  const file = path.join(root, 'tmp', variant ? `var-p${id}-${variant}.ladder` : `ref-p${id}.ladder`);
  cp.execFileSync('node', [path.join(root, 'scripts/course/export-reference.cjs'), id, file, ...(variant ? [variant] : [])], { cwd: root, stdio: 'pipe' });
  return fs.readFileSync(file, 'utf8');
}

// Abre la app en un contexto nuevo, con el reloj falso instalado, y espera a que los módulos estén listos.
async function open(browser, { viewport = { width: 1500, height: 950 }, touch = false, fake = true, url = base, auto = true, student = null } = {}) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', hasTouch: touch, isMobile: touch });
  // Las pruebas no son alumnos: la huella se sella con un nombre de prueba, sin cuadros de diálogo (el equipo queda marcado como automatizado).
  if (auto) await ctx.addInitScript(() => { window.__codegoAutomation = { nombre: 'Prueba Automática', matricula: 'QA-001', grupo: 'QA' }; });
  // Un equipo donde ya trabajó un alumno recuerda su nombre.
  if (student) await ctx.addInitScript((who) => { try { if (!localStorage.getItem('codego-student-v1')) localStorage.setItem('codego-student-v1', JSON.stringify(who)); } catch {} }, student);
  const { page, errors } = await watch(ctx);
  if (fake) await page.clock.install({ time: Date.now() });
  await page.goto(url);
  await page.waitForFunction(() => window.plantEditor && window.PracticeSupervisor && window.CODEGO_BRIDGE && window.DialogKit && window.IdentityUI);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  return { ctx, page, errors };
}

async function load(page, raw, practice) {
  assert(await page.evaluate((text) => CODEGO_BRIDGE.cargarProgramaLadder(text), raw), 'el programa no se pudo abrir');
  if (practice) await page.evaluate((n) => PracticeSupervisor.attach(n), practice);
  await page.evaluate(installHelpers);
  await page.evaluate(() => plantEditor.fit());
}

// Avanza el reloj falso `ms` milisegundos (la simulación corre a 20 ms por ciclo).
const clock = (page) => async (ms) => { await page.clock.runFor(ms); };

module.exports = { chromium, fs, path, cp, root, assert, arg, flag, base, watch, installHelpers, perform, reference, open, load, clock };
