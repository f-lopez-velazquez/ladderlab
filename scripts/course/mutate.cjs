/* Pruebas de mutación de la revisión de El Supervisor. Toma el programa de referencia (privado) de una práctica, le inyecta errores típicos de
   alumno (condición olvidada, contacto invertido o equivocado, rama de memoria borrada, tiempo cambiado, salidas cruzadas…) y comprueba que la
   revisión estricta los detecte. Un mutante que cambia el comportamiento de la máquina (lo prueba un recorrido aleatorio de mandos contra la
   referencia) y que la revisión aprueba sin gritar es un HUECO de la revisión: falta un paso que lo pruebe.
   Uso: node scripts/course/mutate.cjs --id 5 [--max 120] [--seed 1] [--json]   (escribe tmp/mutants/pNN.json) */
const fs = require('node:fs'), path = require('node:path');
const { loadPractice } = require('./load.cjs');
const { build, simulate } = require('./runner.cjs');
const { Ladder } = require('./kit.cjs');
const P = require('../../public/plant-engine');
const { LadderEngine } = require('../../public/ladder-engine');

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const nameOf = (t) => String(t).replace(/^!/, '').replace(/^@/, '');
const clone = (x) => JSON.parse(JSON.stringify(x));

function rebuild(starter, rules) {
  const L = Ladder(starter);
  for (const r of rules) L.rule(clone(r.terms), r.out, r.type, clone(r.extra));
  return L.build();
}

// ── Operadores de mutación ──────────────────────────────────────────────────────────────────────────────────────────────
function mutants(rules, starter) {
  const out = [], names = new Map(Object.entries(starter.tablaMapeo).map(([a, s]) => [a, s.nombre]));
  const label = (token) => { const n = nameOf(token); return names.get(n) || n; };
  const inputs = Object.keys(starter.tablaMapeo).filter((a) => /^%I/.test(a)), outputs = Object.keys(starter.tablaMapeo).filter((a) => /^%Q/.test(a));
  const add = (op, desc, mutate) => { const r = clone(rules); mutate(r); out.push({ id: `${op}:${out.length}`, op, desc, rules: r }); };
  const addrOf = (token) => (String(token).startsWith('@') || String(token).startsWith('!@') ? null : nameOf(token));
  const resolve = (token) => { const n = nameOf(token); if (String(token).replace(/^!/, '').startsWith('@')) { for (const [a, s] of Object.entries(starter.tablaMapeo)) if (s.nombre === n) return a; } return n; };
  rules.forEach((r, ri) => {
    const outName = label(r.out);
    r.terms.forEach((term, ti) => {
      term.forEach((tok, k) => {
        const t0 = String(tok);
        if (term.length > 1) add('quitar-condicion', `Se quitó la condición «${label(tok)}» de la red de «${outName}»`, (m) => { m[ri].terms[ti].splice(k, 1); });
        add('invertir-contacto', `Se invirtió el contacto «${label(tok)}» en la red de «${outName}» (NA ↔ NC)`, (m) => { m[ri].terms[ti][k] = t0.startsWith('!') ? t0.slice(1) : `!${t0}`; });
        const a = resolve(tok);
        if (/^%I/.test(a)) {
          const i = inputs.indexOf(a), alt = inputs[(i + 1) % inputs.length];
          if (alt && alt !== a) add('contacto-equivocado', `En la red de «${outName}» se usó «${names.get(alt)}» en lugar de «${label(tok)}»`, (m) => { m[ri].terms[ti][k] = (t0.startsWith('!') ? '!' : '') + alt; });
        }
      });
      if (r.terms.length > 1) add('quitar-rama', `Se borró una rama paralela de la red de «${outName}» (${term.map(label).join(' y ')})`, (m) => { m[ri].terms.splice(ti, 1); });
    });
    if (r.type === 'bobina_set') add('set-a-bobina', `La memoria (SET) de «${outName}» se cambió por una salida normal`, (m) => { m[ri].type = 'bobina'; });
    if (r.type === 'bobina_reset') add('quitar-reset', `Se borró la red que apaga la memoria de «${outName}»`, (m) => { m.splice(ri, 1); });
    if (r.type === 'bobina') add('borrar-red', `Se borró la red de «${outName}»`, (m) => { m.splice(ri, 1); });
    if (/temporizador/.test(r.type)) {
      add('tiempo-corto', `El tiempo de «${outName}» se redujo a la mitad`, (m) => { m[ri].extra.presetMs = Math.max(100, Math.round(r.extra.presetMs / 2)); });
      add('tiempo-largo', `El tiempo de «${outName}» se duplicó`, (m) => { m[ri].extra.presetMs = r.extra.presetMs * 2; });
    }
    if (/contador/.test(r.type)) {
      add('cuenta-menos', `El contador «${outName}» cuenta una pieza de menos`, (m) => { m[ri].extra.presetCount = Math.max(1, r.extra.presetCount - 1); });
      add('cuenta-mas', `El contador «${outName}» cuenta una pieza de más`, (m) => { m[ri].extra.presetCount = r.extra.presetCount + 1; });
    }
  });
  // Salidas cruzadas: dos redes de salida normal intercambian su destino (luces o motores cambiados).
  const plain = rules.map((r, i) => [r, i]).filter(([r]) => r.type === 'bobina' && outputs.includes(resolve(r.out)));
  for (let a = 0; a < plain.length; a++) for (let b = a + 1; b < plain.length; b++) {
    if (plain[a][0].out === plain[b][0].out || b - a > 3) continue;
    add('salidas-cruzadas', `Se cruzaron las salidas «${label(plain[a][0].out)}» y «${label(plain[b][0].out)}»`, (m) => { const t = m[plain[a][1]].out; m[plain[a][1]].out = m[plain[b][1]].out; m[plain[b][1]].out = t; });
  }
  return out;
}

// ── Recorridos de mandos: se generan como una lista de operaciones y se reproducen sobre cualquier programa ─────────────────
const CONTROLS = ['button_no', 'button_nc', 'switch', 'emergency', 'breaker'];
// Operaciones aleatorias del «alumno»: {t, kind: press|toggle|hall|car, label, hold, floor}.
function genOps(plant, seed, seconds = 60) {
  const rnd = mulberry(seed), controls = plant.filter((o) => CONTROLS.includes(o.type)), elevators = plant.filter((o) => o.type === 'elevator');
  const pool = [...controls.filter((o) => o.type !== 'emergency' && o.type !== 'breaker'), ...controls.filter((o) => o.type === 'emergency').slice(0, 1), ...elevators];
  const ops = [];
  for (let t = 0.6; t < seconds; t += 0.4 + rnd() * 3.2) {
    const o = pool[Math.floor(rnd() * pool.length)] ?? null;
    if (!o) continue;
    if (o.type === 'elevator') ops.push({ t, kind: rnd() > 0.5 ? 'hall' : 'car', label: o.label, floor: Math.floor(rnd() * 3) });
    else if (o.type === 'button_no' || o.type === 'button_nc') ops.push({ t, kind: 'press', label: o.label, hold: 0.15 + rnd() * 1.6 });
    else if (rnd() > (o.type === 'emergency' ? 0.55 : 0)) ops.push({ t, kind: 'toggle', label: o.label });
  }
  return ops;
}

// Sesión de simulación (planta + Ladder) de un proyecto; `advance` la hace avanzar aplicando las operaciones que vencen.
function session(project) {
  const engine = new LadderEngine();
  engine.detener(); engine.rungs = project.rungs; engine.tablaMapeo = project.tablaMapeo;
  const model = new P.PlantEngine(clone(project.plant));
  const outs = Object.keys(project.tablaMapeo).filter((a) => /^%Q/.test(a));
  return { engine, model, outs, names: outs.map((a) => project.tablaMapeo[a].nombre), now: 0, cursor: 0, releases: [] };
}
const snapshot = (s) => s.outs.map((a) => (s.engine.leerValor(a) ? 1 : 0)).join('');
const snapshotIn = (s) => (s.ins ||= Object.keys(s.engine.tablaMapeo).filter((a) => /^%I/.test(a))).map((a) => (s.engine.leerValor(a) ? 1 : 0)).join('');
// Los identificadores de la planta cambian en cada construcción: las operaciones apuntan al mando por su etiqueta.
function apply(s, op) {
  const id = (s.byLabel ||= new Map(s.model.objects.map((o) => [o.label, o.id]))).get(op.label);
  if (!id) return;
  if (op.kind === 'press') { s.model.interact(id, 'press'); s.releases.push({ at: s.now + op.hold, id }); }
  else if (op.kind === 'toggle') s.model.interact(id, 'toggle');
  else s.model.interact(id, op.kind === 'hall' ? 'hall_call' : 'car_call', op.floor);
}
function advance(s, ops, until, onSample, every = 0.1, onTick = null) {
  const dt = 0.02;
  if (s.nextSample === undefined) s.nextSample = s.now;
  for (; s.now < until - 1e-9; s.now += dt) {
    while (s.cursor < ops.length && ops[s.cursor].t <= s.now + 1e-9) apply(s, ops[s.cursor++]);
    for (const j of s.releases.filter((x) => s.now >= x.at)) { s.model.interact(j.id, 'release'); s.releases.splice(s.releases.indexOf(j), 1); }
    for (const [a, v] of Object.entries(s.model.inputs())) s.engine.forzarEntrada(a, v);
    s.engine.ejecutarCiclo(Math.round(s.now * 1000));
    s.model.tick(dt, (a) => s.engine.leerValor(a));
    onTick?.(s, dt);
    if (s.now >= s.nextSample - 1e-9) { s.nextSample += every; onSample?.(snapshot(s), s.now); }
  }
}
function fuzzTrace(project, seed, seconds = 60, ops = null) {
  const s = session(project), list = ops || genOps(project.plant, seed, seconds), trace = [];
  advance(s, list, seconds, (x) => trace.push(x));
  return { trace, ops: list, outs: s.names };
}
// Reproduce las mismas operaciones sobre dos programas a la vez y dice en qué muestra (0.1 s) se separan; `from` evita mirar antes.
function diffRun(refProject, mutProject, ops, seconds) {
  const a = session(refProject), b = session(mutProject), ra = [], rb = [], ia = [];
  advance(a, ops, seconds, (x) => { ra.push(x); ia.push(snapshotIn(a)); }); advance(b, ops, seconds, (x) => rb.push(x));
  let first = -1; for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) { first = i; break; }
  return { first, ref: ra, mut: rb, ins: ia, outs: a.names, inAddrs: a.ins };
}
const differs = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i; return -1; };

// Todos los mutantes de una práctica que la revisión (`spec`) aprueba sin gritar y que sí cambian el comportamiento: los HUECOS.
function survivorsOf(def, spec, { max = 120, seed = 1, seeds = 4, seconds = 60, verbose = false } = {}) {
  const { starter, full, rules } = build(def);
  const base = Array.from({ length: seeds }, (_, i) => fuzzTrace(full, 100 + i, seconds));
  let all = mutants(rules, starter);
  // Si son demasiados, se toma una muestra repartida entre todos los operadores.
  if (all.length > max) { const rnd = mulberry(seed), byOp = new Map(); for (const m of all) (byOp.get(m.op) || byOp.set(m.op, []).get(m.op)).push(m); const picked = []; while (picked.length < max && [...byOp.values()].some((l) => l.length)) for (const l of byOp.values()) if (l.length && picked.length < max) picked.push(l.splice(Math.floor(rnd() * l.length), 1)[0]); all = picked; }
  const report = { id: def.id, title: def.title, total: all.length, invalid: 0, equivalent: 0, killed: 0, survivors: [], killedBy: {} };
  const alive = [];
  for (const m of all) {
    let project;
    try { project = rebuild(starter, m.rules); } catch { report.invalid++; continue; }
    // ¿Cambia algo en la máquina?
    let diff = -1, which = -1, seen = null;
    for (let k = 0; k < seeds && diff < 0; k++) { const t = fuzzTrace(project, 100 + k, seconds, base[k].ops); diff = differs(base[k].trace, t.trace); which = k; seen = t; }
    if (diff < 0) { report.equivalent++; continue; }
    let result;
    try { result = simulate(project, spec, { maxTime: 300 }); } catch { report.invalid++; continue; }
    const killed = !result.approved || result.shouts.length > 0;
    if (killed) { report.killed++; report.killedBy[m.op] = (report.killedBy[m.op] || 0) + 1; }
    else {
      const ref = base[which], at = diff / 10, differing = [];
      for (let j = 0; j < ref.outs.length; j++) if (ref.trace[diff][j] !== seen.trace[diff][j]) differing.push({ senal: ref.outs[j], referencia: Number(ref.trace[diff][j]), mutante: Number(seen.trace[diff][j]) });
      const evidence = { en: Number(at.toFixed(1)), antes: ref.ops.filter((o) => o.t >= at - 14 && o.t <= at + 0.1).map((o) => `${o.t.toFixed(1)} s: ${o.kind === 'press' ? `aprieta ${o.label} durante ${o.hold.toFixed(1)} s` : o.kind === 'toggle' ? `cambia ${o.label}` : `${o.kind === 'hall' ? 'llama al elevador' : 'pide en la cabina'} ${o.label} (piso ${o.floor + 1})`}`), diferencias: differing };
      const sv = { op: m.op, desc: m.desc, firstDifference: `${(diff / 10).toFixed(1)} s (recorrido ${which + 1})`, evidence };
      report.survivors.push(sv);
      alive.push({ ...sv, project, seed: 100 + which, at: diff, ops: ref.ops });
    }
    if (verbose) console.log(`${killed ? '✔' : '✖'} ${m.op}: ${m.desc}`);
  }
  report.score = report.total - report.invalid - report.equivalent ? Math.round((report.killed / (report.total - report.invalid - report.equivalent)) * 100) : 100;
  return { report, alive, reference: full, starter };
}
function analyze(id, opts = {}) {
  const def = loadPractice(id);
  return survivorsOf(def, def.supervisor, opts).report;
}

module.exports = { analyze, survivorsOf, mutants, rebuild, fuzzTrace, genOps, session, advance, snapshot, snapshotIn, diffRun, differs, mulberry, clone };
if (require.main === module) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]?.startsWith('--') ? 'true' : all[i + 1]]] : a), []));
  const id = Number(args.id), started = Date.now();
  const report = analyze(id, { max: Number(args.max || 120), seed: Number(args.seed || 1), seeds: Number(args.seeds || 4), seconds: Number(args.seconds || 60), verbose: args.verbose === 'true' });
  report.seconds = Math.round((Date.now() - started) / 1000);
  fs.mkdirSync(path.join(__dirname, '../../tmp/mutants'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '../../tmp/mutants', `p${String(id).padStart(2, '0')}.json`), JSON.stringify(report, null, 2));
  console.log(`P${String(id).padStart(2, '0')}: ${report.killed} detectados · ${report.survivors.length} huecos · ${report.equivalent} equivalentes · ${report.invalid} inválidos de ${report.total} (${report.score}%) en ${report.seconds} s`);
  for (const s of report.survivors.slice(0, 12)) console.log(`   ✖ [${s.op}] ${s.desc} (difiere a los ${s.firstDifference})`);
}
