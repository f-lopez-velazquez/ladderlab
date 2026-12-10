/* Endurece la revisión de El Supervisor de una práctica con pruebas de mutación: busca los errores típicos de alumno (mutantes del programa
   de referencia) que la revisión aprueba, encuentra para cada uno la secuencia mínima de mandos que lo delata y la convierte en pasos extra
   de la revisión y en vigilancia propia (con voz de operador, nunca de programación). Escribe `reviews/pNN.json`, que `load.cjs` mezcla con el guion.
   Cada pieza nueva se prueba con los motores reales: la referencia debe pasar limpia (también en recorridos aleatorios) y la pieza debe delatar
   al menos un mutante.
   Uso: node scripts/course/harden.cjs --id 5 [--rounds 8] [--max 140] [--write] */
const fs = require('node:fs'), path = require('node:path');
const { loadPractice, mergeReview } = require('./load.cjs');
const { simulate } = require('./runner.cjs');
const { CODE_TALK } = require('./check-practice.cjs');
const M = require('./mutate.cjs');
const Sup = require('../../public/supervisor');

const CAP = 215;                  // segundos máximos de la revisión completa
const FROZEN = new Set([4, 7]);   // prácticas que ya hicieron los alumnos: la revisión no cambia
const num = (v, d = 1) => Number(v.toFixed(d));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ── Búsqueda del escenario mínimo que separa a un mutante de la referencia ───────────────────────────────────────────
const longestRun = (res) => { let best = { start: -1, len: 0 }, cur = 0; for (let i = 0; i <= res.ref.length; i++) { if (i < res.ref.length && res.ref[i] !== res.mut[i]) cur++; else { if (cur > best.len) best = { start: i - cur, len: cur }; cur = 0; } } return best; };

function shrink(ref, mut, ops, horizon) {
  const works = (arr) => M.diffRun(ref, mut, arr, horizon).first >= 0;
  let cur = ops.slice(), n = 2;
  // ddmin por bloques (descarta mitades, cuartos…) y luego una a una; los selectores se descartan también por PARES (conserva la paridad).
  while (cur.length >= 4) {
    const size = Math.ceil(cur.length / n);
    let reduced = false;
    for (let i = 0; i < cur.length && !reduced; i += size) {
      const trial = cur.filter((_, k) => k < i || k >= i + size);
      if (trial.length && works(trial)) { cur = trial; n = Math.max(n - 1, 2); reduced = true; }
    }
    if (!reduced) { if (n >= cur.length) break; n = Math.min(cur.length, n * 2); }
  }
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < cur.length; i++) {
      const trial = cur.filter((_, k) => k !== i);
      if (works(trial)) { cur = trial; changed = true; i--; }
    }
    for (let i = 0; i < cur.length && !changed; i++) for (let j = i + 1; j < cur.length && !changed; j++) {
      if (cur[i].kind !== 'toggle' || cur[j].kind !== 'toggle' || cur[i].label !== cur[j].label) continue;
      const trial = cur.filter((_, k) => k !== i && k !== j);
      if (works(trial)) { cur = trial; changed = true; }
    }
  }
  return cur;
}
// Acerca las operaciones entre sí (menos espera en la revisión) mientras el mutante siga delatándose.
function tighten(ref, mut, ops, horizon0) {
  let cur = ops.map((o) => ({ ...o }));
  // Al acercar las maniobras se conserva el tiempo que pasaba desde la última hasta que apareció la diferencia (temporizadores, procesos).
  const lastEnd = (list2) => (list2.length ? Math.max(...list2.map((o) => o.t + (o.kind === 'press' ? o.hold : 0))) : 0);
  const tail = Math.max(8, horizon0 - lastEnd(ops) + 1);
  const horizon = () => lastEnd(cur) + tail;
  for (let i = 0; i < cur.length; i++) {
    const prev = i ? cur[i - 1].t : 0, gap = cur[i].t - prev;
    for (const g of i ? [0.6, 1.2, 2.5, 5] : [0.6]) {
      if (g >= gap - 0.05) break;
      const shift = gap - g, trial = cur.map((o, k) => (k >= i ? { ...o, t: o.t - shift } : o));
      if (M.diffRun(ref, mut, trial, lastEnd(trial) + tail).first >= 0) { cur = trial; break; }
    }
  }
  return { ops: cur, horizon: horizon() };
}
// Los toques largos se redondean a duraciones «de operador» (medio segundo, uno, dos…) si la diferencia sigue apareciendo.
function roundHolds(ref, mut, ops, horizon) {
  let cur = ops.map((o) => ({ ...o }));
  cur.forEach((o, i) => {
    if (o.kind !== 'press') return;
    const choices = o.hold < 0.45 ? [0.3] : [0.5, 1, 1.5, 2, 3].filter((v) => v >= o.hold - 0.05);
    for (const hold of choices.slice(0, 2)) {
      const trial = cur.map((x, k) => (k === i ? { ...x, hold } : x));
      if (M.diffRun(ref, mut, trial, horizon).first >= 0) { cur = trial; break; }
    }
  });
  return cur;
}
function scenarioFor(ref, sv) {
  const T = sv.at / 10 + 0.3;
  let ops = sv.ops.filter((o) => o.t <= T);
  ops = shrink(ref, sv.project, ops, T + 3);
  if (M.diffRun(ref, sv.project, ops, T + 3).first < 0) return null;
  const tight = tighten(ref, sv.project, ops, T + 3);
  tight.ops = roundHolds(ref, sv.project, tight.ops, tight.horizon);
  const res = M.diffRun(ref, sv.project, tight.ops, tight.horizon);
  if (res.first < 0) return null;
  return { ops: tight.ops, horizon: tight.horizon, win: longestRun(res), first: res.first, ref: res.ref, mut: res.mut, ins: res.ins, inAddrs: res.inAddrs, outs: res.outs };
}
const sigOf = (sc) => sc.ops.map((o) => `${o.label}:${o.kind}:${num(o.t)}:${num(o.hold || 0)}:${o.floor ?? ''}`).join('|');

// ── Vocabulario de operador ──────────────────────────────────────────────────────────────────────────────────────────────
const DEVICE = { button_no: 'el botón', button_nc: 'el botón', switch: 'el selector', emergency: 'el paro de emergencia', breaker: 'el interruptor' };
const NC = new Set(['button_nc', 'emergency']);
const ACTUATORS = new Set(['motor', 'pump', 'conveyor', 'cylinder', 'elevator', 'garage', 'pallet_lift', 'arm', 'mixer', 'valve', 'diverter']);
// [sustantivo, encendido, apagado] por tipo y campo de dirección: las palabras ya concuerdan con el sustantivo.
const LAMP = (color) => [`la luz ${color} de {l}`, 'encendida', 'apagada'];
const OUT = {
  motor: { address: ['el motor {l}', 'girando', 'detenido'], reverseAddress: ['el giro inverso del motor {l}', 'activo', 'apagado'] },
  pump: { address: ['la bomba {l}', 'trabajando', 'parada'] },
  conveyor: { address: ['la banda {l}', 'avanzando', 'detenida'], reverseAddress: ['el retroceso de la banda {l}', 'activo', 'apagado'] },
  valve: { address: ['la válvula {l}', 'abierta', 'cerrada'] },
  lamp: { address: ['la luz {l}', 'encendida', 'apagada'] },
  buzzer: { address: ['la sirena {l}', 'sonando', 'callada'] },
  tower: { address: LAMP('roja'), amberAddress: LAMP('ámbar'), greenAddress: LAMP('verde'), soundAddress: ['la sirena de {l}', 'sonando', 'callada'] },
  traffic: { address: LAMP('roja'), amberAddress: LAMP('ámbar'), greenAddress: LAMP('verde') },
  cylinder: { address: ['el avance del cilindro {l}', 'activo', 'apagado'], reverseAddress: ['el retorno del cilindro {l}', 'activo', 'apagado'] },
  garage: { address: ['la orden de abrir de {l}', 'activa', 'apagada'], reverseAddress: ['la orden de cerrar de {l}', 'activa', 'apagada'] },
  pallet_lift: { address: ['la subida de {l}', 'activa', 'apagada'], reverseAddress: ['la bajada de {l}', 'activa', 'apagada'] },
  arm: { address: ['el giro del brazo {l}', 'activo', 'apagado'], reverseAddress: ['el regreso del brazo {l}', 'activo', 'apagado'], gripAddress: ['la pinza de {l}', 'cerrada', 'abierta'] },
  elevator: { address: ['la subida de {l}', 'activa', 'apagada'], reverseAddress: ['la bajada de {l}', 'activa', 'apagada'], doorOpenAddress: ['la apertura de la puerta de {l}', 'activa', 'apagada'], doorCloseAddress: ['el cierre de la puerta de {l}', 'activo', 'apagado'] },
  diverter: { address: ['el desviador {l}', 'desviando', 'en recto'] },
  mixer: { address: ['la mezcladora {l}', 'mezclando', 'detenida'] },
  dispenser: { address: ['el dispensador {l}', 'soltando cajas', 'en pausa'] },
};
function ownerOf(plant, address) {
  for (const o of plant) for (const [k, v] of Object.entries(o)) if (v === address && (k === 'address' || /Address$/.test(k))) return { o, key: k };
  return null;
}
const entry = (plant, address) => { const w = ownerOf(plant, address); return w && (OUT[w.o.type]?.[w.key] || null) && { w, e: OUT[w.o.type][w.key] }; };
// «el motor M1» / «la luz verde de AUTOS»
function thing(plant, address, fallback) {
  const hit = entry(plant, address);
  if (hit) return hit.e[0].replace('{l}', hit.w.o.label);
  const w = ownerOf(plant, address);
  return w ? `la salida ${w.key === 'address' ? w.o.label : `${w.key.replace(/Address$/, '')} de ${w.o.label}`}` : `la señal ${fallback || address}`;
}
function stateWord(plant, address, on) {
  const hit = entry(plant, address);
  return hit ? hit.e[on ? 1 : 2] : on ? 'activada' : 'apagada';
}
const fix = (t, word) => word;
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const dev = (plant, label) => DEVICE[plant.find((p) => p.label === label)?.type] || 'el mando';

// ── Invariantes: «con esto accionado, esta salida NUNCA debe estar encendida» ────────────────────────────────────────────
function collectStates(reference, seeds = 8, seconds = 80) {
  const states = [];
  for (let k = 0; k < seeds; k++) {
    const s = M.session(reference), ops = M.genOps(reference.plant, 100 + k, seconds);
    M.advance(s, ops, seconds, (outs) => states.push({ ins: M.snapshotIn(s), outs }));
  }
  return states;
}
// Antecedente mínimo (entradas) que, en todo recorrido de la referencia, nunca coincide con la salida encendida.
function mineAntecedent(ctx, vec, inAddrs, j) {
  let lits = inAddrs.map((a, k) => ({ k, a, v: vec[k] === '1' }));
  const bad = (set) => ctx.states.some((st) => st.outs[j] === '1' && set.every((l) => (st.ins[l.k] === '1') === l.v));
  const support = (set) => ctx.states.filter((st) => set.every((l) => (st.ins[l.k] === '1') === l.v)).length;
  if (bad(lits)) return null;
  // Primero se descartan los «sin accionar» (poco informativos) y luego el resto, mientras no aparezca un contraejemplo.
  const order = [...lits].sort((x, y) => Number(x.v) - Number(y.v));
  for (const l of order) {
    const trial = lits.filter((x) => x !== l);
    if (!bad(trial)) lits = trial;
  }
  if (!lits.length || lits.length > 3) return null;
  return support(lits) >= 25 ? lits : null;
}
function ctxText(plant, lit, names) {
  const o = plant.find((p) => p.address === lit.a);
  if (!o || !DEVICE[o.type]) return `${names[lit.a] || lit.a} ${lit.v ? 'activo' : 'inactivo'}`;
  const operated = NC.has(o.type) ? !lit.v : lit.v;
  if (o.type === 'switch') return `el selector ${o.label} ${operated ? 'en 1' : 'en 0'}`;
  if (o.type === 'emergency') return `el paro de emergencia ${o.label} ${operated ? 'pulsado' : 'liberado'}`;
  return `${DEVICE[o.type]} ${o.label} ${operated ? 'apretado' : 'sin apretar'}`;
}
function ruleFor(ctx, lits, address, name, tag, n) {
  const subject = thing(ctx.plant, address, name), word = fix(subject, stateWord(ctx.plant, address, true));
  const owner = ownerOf(ctx.plant, address);
  const names = Object.fromEntries(Object.entries(ctx.reference.tablaMapeo).map(([a, s]) => [a, s.nombre]));
  const when = lits.map((l) => {
    const o = ctx.plant.find((p) => p.address === l.a);
    return { sig: l.a, is: l.v, _text: ctxText(ctx.plant, l, names), _ctl: Boolean(o) };
  });
  const context = list(when.map((w) => w._text));
  return {
    id: `auto-${tag}-${n}`,
    when: { all: [...when.map(({ sig, is }) => ({ sig, is })), { sig: address, is: true }] },
    for: 0.06,
    say: [`¡Alto! ${cap(subject)} está ${word} con ${context}. ¡Eso no debe pasar!`, `¡Oye! ${cap(subject)} no debe estar ${word} con ${context}.`],
    severity: owner && ACTUATORS.has(owner.o.type) ? 'danger' : 'warn',
    target: owner?.o.label,
  };
}

// ── Del escenario a pasos de la revisión ────────────────────────────────────────────────────────────────────────────
// Convierte las operaciones mínimas en pasos de operador (sin expectativas: esas se aprenden de la referencia al correr la revisión).
function actsFor(sc, ctx, tag) {
  const { plant } = ctx;
  const latched = new Map(), ops = sc.ops.map((o) => { if (o.kind !== 'toggle') return o; const v = !latched.get(o.label); latched.set(o.label, v); return { ...o, on: v }; });
  const end = (o) => o.t + (o.kind === 'press' ? o.hold : 0);
  const steps = [];
  let prevEnd = 0;
  const wait = (gap) => ({ say: `Espera ${num(Math.max(1, gap), 0)} segundos sin tocar nada y observa.`, act: { wait: num(Math.max(1, gap), 0) } });
  const phrase = (o, how) => {
    const d = `${dev(plant, o.label)} ${o.label}`, emerg = plant.find((p) => p.label === o.label)?.type === 'emergency';
    if (o.kind === 'press') return how === 'hold' ? `mantén apretado ${d}` : o.hold >= 0.5 ? `mantén apretado ${d} ${num(Math.max(1, o.hold))} ${Math.max(1, o.hold) === 1 ? 'segundo' : 'segundos'} y suéltalo` : `aprieta ${d} y suéltalo`;
    if (o.kind === 'toggle') return o.on ? (emerg ? `pulsa ${d}` : `gira ${d} a 1`) : (emerg ? `libera ${d}` : `regresa ${d} a 0`);
    return o.kind === 'hall' ? `llama al elevador ${o.label} desde el piso ${o.floor + 1}` : `en la cabina de ${o.label} pide el piso ${o.floor + 1}`;
  };
  const simple = (o) => {
    if (o.kind === 'press') return o.hold >= 0.5 ? { hold: o.label, s: num(Math.max(1, o.hold)) } : { press: o.label };
    if (o.kind === 'toggle') return o.on ? { toggle: o.label } : { toggleOff: o.label };
    return { press: `${o.label}.${o.kind === 'hall' ? 'call' : 'car'}${o.floor + 1}Address` };
  };
  // Las operaciones cercanas en el tiempo forman UNA maniobra (un solo paso con los retrasos entre cada mando); si hay una pausa larga se parte.
  const groups = [];
  for (const o of ops) {
    const g = groups.at(-1);
    if (g && o.t - Math.max(...g.map(end)) <= 4) g.push(o); else groups.push([o]);
  }
  const maneuver = (g) => {
    const t0 = g[0].t;
    // Un mando que sigue apretado cuando llega la siguiente operación se mantiene hasta que ésta termina (así el orden de soltar no importa).
    const hold = g.map((o, i) => {
      if (o.kind !== 'press') return 0;
      const later = g.slice(i + 1).filter((x) => x.t < end(o) + 0.4);
      return later.length ? Math.max(2.5, Math.max(...later.map(end)) - o.t + 1.5) : 0;
    });
    const act = g.map((o, i) => {
      const base = o.kind === 'press' ? (hold[i] ? { hold: o.label, s: num(hold[i]) } : simple(o)) : simple(o);
      return o.t > t0 ? { ...base, after: num(o.t - t0) } : base;
    });
    let say = '';
    g.forEach((o, i) => {
      const how = hold[i] ? 'hold' : 'press';
      if (!i) { say = cap(phrase(o, how)); return; }
      const prev = g[i - 1], gap = o.t - end(prev), overlaps = hold[i - 1];
      say += overlaps ? ` y, sin soltarlo, ${phrase(o, how)}` : gap < 0.8 ? ` y enseguida ${phrase(o, how)}` : `; ${gap < 1.5 ? 'un segundo' : num(gap, 0) + ' segundos'} después, ${phrase(o, how)}`;
    });
    return { say: `${say}.`, act: act.length === 1 ? act[0] : { all: act } };
  };
  groups.forEach((g, gi) => {
    const first = g[0];
    if (gi && first.t - prevEnd > 1.4) steps.push(wait(first.t - prevEnd - 0.3));
    steps.push(maneuver(g));
    prevEnd = Math.max(...g.map(end));
  });
  const group = groups.at(-1) || [];
  const restore = [];
  for (const [label, on] of latched) {
    if (!on) continue;
    const emerg = plant.find((p) => p.label === label)?.type === 'emergency';
    restore.push({ say: emerg ? `Libera el paro de emergencia ${label}.` : `Regresa el selector ${label} a 0.`, act: { toggleOff: label } });
  }
  return { steps, restore, words: group.length ? list(group.map((o) => o.label)) : '', tag };
}

// ── Registro de la revisión corrida con los motores reales ────────────────────────────────────────────────────────────
function record(project, spec) {
  const outs = Object.keys(project.tablaMapeo).filter((a) => /^%Q/.test(a)), ins = Object.keys(project.tablaMapeo).filter((a) => /^%I/.test(a));
  const rows = [];
  const res = simulate(project, spec, { maxTime: 330, onTick: (now, model, engine, brain) => {
    const v = brain.view();
    rows.push({ idx: v.index, o: outs.map((a) => (engine.leerValor(a) ? 1 : 0)).join(''), i: ins.map((a) => (engine.leerValor(a) ? 1 : 0)).join('') });
  } });
  return { res, rows, outs, ins };
}
const TICK = 0.02;
// Compara referencia y mutante desde la maniobra: ¿hay una diferencia de ESTADO (persiste), un PICO, o aparece DESPUÉS?
function classify(ref, mut, jManeuver, jObs) {
  const from = (rec, idx) => rec.rows.findIndex((r) => r.idx === idx);
  const a = from(ref, jManeuver), b = from(mut, jManeuver);
  if (a < 0 || b < 0) return null;
  const A = ref.rows.slice(a), B = mut.rows.slice(b), n = Math.min(A.length, B.length);
  const nObs = A.findIndex((r) => r.idx === jObs);
  if (nObs < 0) return null;
  const d = (k) => A[k].o !== B[k].o;
  const run = (k) => { let c = 0; while (k + c < n && d(k + c)) c++; return c; };
  const first = (lo, hi) => { for (let k = lo; k < Math.min(hi, n); k++) if (d(k)) return k; return -1; };
  const at = nObs + 15;
  let kind, k0;
  if (at < n && d(at) && run(at) >= 50) { kind = 'state'; k0 = at + 10; }
  else if ((k0 = first(0, at)) >= 0) kind = 'pulse';
  else if ((k0 = first(at, n)) >= 0) { kind = 'delayed'; k0 += 3; }
  else return null;
  const bits = [];
  for (let j = 0; j < ref.outs.length; j++) {
    if (A[k0].o[j] === B[k0].o[j]) continue;
    const on = A[k0].o[j] === '1';
    // Tramo continuo (en la referencia) en que esa salida tiene su valor: cuánto dura encendida, o cuándo se enciende la próxima vez.
    let lo = k0, hi = k0;
    while (lo > 0 && A[lo - 1].o[j] === A[k0].o[j]) lo--;
    while (hi < n - 1 && A[hi + 1].o[j] === A[k0].o[j]) hi++;
    bits.push({ j, address: ref.outs[j], on, run: (hi - lo + 1) * TICK, toEnd: (hi - k0) * TICK, closed: hi < n - 1 });
  }
  // Tramo en que TODAS las salidas que deben estar encendidas lo están a la vez (la condición del paso las pide juntas).
  const pos = bits.filter((b) => b.on).map((b) => b.j), allOn = (k) => pos.every((j) => A[k].o[j] === '1');
  let lo = k0, hi = k0;
  if (pos.length) { while (lo > nObs && allOn(lo - 1)) lo--; while (hi < n - 1 && allOn(hi + 1)) hi++; }   // sólo cuenta lo que queda por observar
  return { kind, bits, vec: A[k0].i, inAddrs: ref.ins, delay: kind === 'delayed' ? (k0 - nObs) * TICK : 0, together: (hi - lo + 1) * TICK };
}

// Texto del veredicto a partir de las salidas que se separan.
function phrases(plant, bits, names) {
  const t = (b) => thing(plant, b.address, names[b.address]);
  const is = (bs) => list(bs.map((b) => `${t(b)} está ${fix(t(b), stateWord(plant, b.address, b.on))}`));
  const must = (bs) => list(bs.map((b) => `${t(b)} debe estar ${fix(t(b), stateWord(plant, b.address, b.on))}`));
  const not = (bs) => list(bs.map((b) => `${t(b)} ${fix(t(b), stateWord(plant, b.address, !b.on))}`));
  return { is: is(bits), must: must(bits), not: not(bits) };
}

// Arma el trozo de revisión de un escenario en una posición y lo prueba EN VIVO contra la referencia y el mutante que lo originó.
function build(ctx, base, acts, where, sv, tag, sc) {
  const names = Object.fromEntries(Object.entries(ctx.reference.tablaMapeo).map(([a, x]) => [a, x.nombre]));
  // La observación provisional cubre hasta el instante en que el recorrido aleatorio vio la diferencia (hay procesos de decenas de segundos).
  const lastEnd = sc?.ops.length ? Math.max(...sc.ops.map((o) => o.t + (o.kind === 'press' ? o.hold : 0))) : 0;
  const span = Math.min(75, Math.max(8, Math.ceil((sc?.first ?? 0) / 10 - lastEnd + 4)));
  const obs = { say: 'Suelta todo y observa la máquina un momento.', act: { none: true }, settle: span, within: span + 4 };
  const mk = (pieces) => withExtra(base, [{ ...where, steps: pieces.steps, rules: pieces.rules || [] }]);
  const withIds = (list2) => list2.map((s, i) => ({ ...s, id: `prueba-${tag}-${i + 1}`, auto: true }));
  const provisional = withIds([...acts.steps, obs, ...acts.restore]);
  const spec0 = mk({ steps: provisional });
  const iObs = spec0.steps.findIndex((s) => s.id === `prueba-${tag}-${acts.steps.length + 1}`), iMan = acts.steps.length ? iObs - 1 : iObs;
  let ref, mut;
  try { ref = record(ctx.reference, spec0); mut = record(sv.project, spec0); } catch { return null; }
  if (!ref.res.approved) return null;
  const c = classify(ref, mut, iMan, iObs);
  if (!c || !c.bits.length) return null;
  const positive = c.bits.filter((b) => b.on), negative = c.bits.filter((b) => !b.on);
  const ph = phrases(ctx.plant, c.bits, names);
  const words = acts.words || 'el estado de reposo';
  const rules = [];
  const man = acts.steps.length ? { ...acts.steps.at(-1) } : null;
  const judged = { ...obs };
  let steps = [...acts.steps];
  const expectOf = (xs) => (xs.length > 1 ? { all: xs } : xs[0]);
  if (c.kind === 'pulse') {
    // Un pico durante la maniobra: lo que no debía encenderse se vigila; lo que debía mantenerse encendido no se puede juzgar así.
    if (positive.length || !negative.length) return null;
    for (const b of negative.map((x) => ({ ...x, j: ctx.addrs.indexOf(x.address) }))) {
      const lits = mineAntecedent(ctx, c.vec, c.inAddrs, b.j);
      if (!lits) return null;
      rules.push(ruleFor(ctx, lits, b.address, names[b.address], tag, rules.length + 1));
    }
    if (!steps.length) return null;
    steps = withIds([...acts.steps, ...acts.restore]);
    Object.assign(steps[acts.steps.length - 1], { title: `Prueba a fondo: ${words}`.slice(0, 50), ok: 'Bien: la máquina se portó como debe en esa situación.', fail: 'Eso no es lo que esperaba de la máquina.', note: 'Estoy vigilando que la máquina no haga nada indebido mientras haces esto: si algo se enciende cuando no debe, te lo voy a gritar.', avoid: `No debe pasar: ${ph.not}.` });
  } else {
    // Un tiempo que sale distinto (más corto o más largo) se delata exigiendo que la salida DURE lo que dura en la referencia, o que NO esté todavía.
    const lastOn = positive.length ? c.together : 0;
    const dur = (extra) => Math.min(8, Math.max(extra, lastOn - 0.5));
    if (c.kind === 'state') { Object.assign(judged, { settle: positive.length ? dur(0.8) : 0.8, within: positive.length ? dur(0.8) + 2.5 : 3, say: acts.steps.length ? 'Suelta todo, no toques nada y observa la máquina.' : where.before === 'start' ? 'Antes de tocar nada, observa la planta en reposo.' : 'Sin tocar nada, observa un momento cómo está la máquina.', expect: expectOf(c.bits.map((b) => ({ sig: b.address, is: b.on }))) }); }
    else {
      // La ventana de observación llega hasta poco después del instante en que debía cambiar, sin pasar de cuando la referencia misma cambia la salida.
      const early = negative.length ? Math.min(...negative.map((b) => (b.closed ? b.toEnd - 0.3 : 99))) : 99;
      let until = num(c.delay + 1.0, 1);
      if (negative.length && early < until) until = num(Math.max(c.delay + 0.35, early), 1);
      if (negative.length && c.delay + 0.3 > early) return null;
      Object.assign(judged, { say: `Ahora no toques nada y observa ${num(until, 0)} segundos la máquina.`, within: num(positive.length ? c.delay + dur(0.25) + 1.0 : until + 1.5, 1) });
      if (positive.length) { judged.expect = expectOf(positive.map((b) => ({ sig: b.address, is: true }))); judged.settle = num(dur(0.25), 1); }
      if (negative.length) { judged.keep = expectOf(negative.map((b) => ({ sig: b.address, is: false }))); if (!positive.length) judged.settle = until; }
    }
    Object.assign(judged, { title: acts.steps.length ? `Prueba a fondo: ${words}`.slice(0, 50) : where.before === 'start' ? 'La planta en reposo' : 'Estado de la máquina', ok: `Así es: ${ph.is}.`, fail: `No es lo que esperaba: ${ph.must}.`, note: `En esta situación ${ph.must}. Si no es así, algo falta en cómo se decide esa salida.`, avoid: `No debe pasar lo contrario: ${ph.not}.` });
    steps = withIds([...acts.steps, judged, ...acts.restore]);
  }
  steps.forEach((s) => { s.title ||= `Preparación de la prueba ${tag}`; s.ok ||= 'Listo, sigamos.'; s.fail ||= 'Eso no era lo que pedí; vuelve a intentarlo.'; s.note ||= 'Es un paso de preparación: deja la máquina como la necesita la prueba siguiente.'; s.avoid ||= 'No toques nada más de lo que te pido.'; });
  return { steps, rules, kind: c.kind };
}

// ── Mezcla de pasos y vigilancia extra en el guion: la misma que usa load.cjs ─────────────────────────────────────────────
const withExtra = (spec, groups) => mergeReview(spec, { extra: groups });
// La referencia no debe gritar por una regla nueva en recorridos aleatorios (otros seeds que los usados para minarlas).
function fuzzClean(reference, spec, seeds = [300, 301, 302, 303, 304, 305], seconds = 70) {
  for (const seed of seeds) {
    const s = M.session(reference), ops = M.genOps(reference.plant, seed, seconds);
    const brain = Sup.create({ ...spec, steps: [] }, { plant: () => s.model.objects, state: (id) => s.model.state(id), read: (a) => s.engine.leerValor(a) }, { mode: 'watch' });
    let bad = null;
    M.advance(s, ops, seconds, null, 0.1, (x, dt) => { for (const e of brain.tick(dt)) if (e.type === 'shout' && String(e.id).startsWith('rule:auto-')) bad ||= e; });
    if (bad) return bad;
  }
  return null;
}
const clean = (r) => r.approved && r.shouts.length === 0 && r.duration <= CAP;
const killed = (r) => !r.approved || r.shouts.length > 0;

function harden(id, { rounds = 8, max = 140, verbose = true } = {}) {
  const def = loadPractice(id, { review: false }), base = def.supervisor;
  let groups = [], tag = 0, spec = base;
  const log = (m) => verbose && console.log(`P${String(id).padStart(2, '0')} ${m}`);
  const first = M.survivorsOf(def, spec, { max });
  const { reference } = first, plant = reference.plant;
  const ctx = { reference, plant, addrs: Object.keys(reference.tablaMapeo).filter((a) => /^%Q/.test(a)), states: collectStates(reference) };
  const before = first.report.score, startCount = first.alive.length;
  let alive = first.alive;
  log(`inicio: ${before}% · ${alive.length} huecos`);
  const failedSignatures = new Set();
  for (let round = 0; round < rounds && alive.length; round++) {
    // Escenarios candidatos: uno por hueco (sin repetir) y a cuántos huecos delata cada uno.
    const seen = new Map();
    for (const sv of alive) {
      if (seen.size >= 14) break;
      let sc = null;
      try { sc = scenarioFor(reference, sv); } catch (e) { log(`  escenario falló: ${e.message}`); }
      if (!sc) continue;
      const key = sigOf(sc);
      if (!seen.has(key) && !failedSignatures.has(key)) seen.set(key, { sc, sv });
    }
    const ranked = [...seen.entries()].map(([key, { sc, sv }]) => ({ key, sc, sv, cover: alive.filter((x) => M.diffRun(reference, x.project, sc.ops, sc.horizon).first >= 0).length })).sort((a, b) => b.cover - a.cover);
    let accepted = false;
    for (const cand of ranked) {
      tag += 1;
      const acts = actsFor(cand.sc, ctx, tag);
      const positions = [{ before: base.steps.at(-1).id }, { before: 'end' }, { before: 'start' }];
      for (const where of positions) {
        const piece = build(ctx, spec, acts, where, cand.sv, tag, cand.sc);
        if (!piece) continue;
        // Si la vigilancia sola ya delata (porque los pasos de la guía llevan la máquina a esa situación), no se repite la maniobra.
        const options = piece.rules.length ? [{ where: { before: 'end' }, piece: { steps: [], rules: piece.rules } }, { where, piece }] : [{ where, piece }];
        for (const opt of options) {
          const trial = [...groups, { ...opt.where, ...opt.piece }], try1 = withExtra(base, trial);
          let ref;
          try { ref = simulate(reference, try1, { maxTime: 330 }); } catch { continue; }
          if (!clean(ref)) continue;
          if (![.35,1.8].every(human=>{try{return clean(simulate(reference,try1,{maxTime:330,human}));}catch{return false;}})) continue;
          if (opt.piece.rules.length && fuzzClean(reference, try1)) continue;
          const dead = alive.filter((x) => { try { return killed(simulate(x.project, try1, { maxTime: 330 })); } catch { return true; } });
          if (!dead.length) continue;
          groups = trial; spec = try1; accepted = true;
          alive = alive.filter((x) => !dead.includes(x));
          log(`  + prueba ${tag} (${piece.kind}${!opt.piece.steps.length ? ', sólo vigilancia' : opt.where.before === 'start' ? ', al inicio' : opt.where.before === 'end' ? ', al final' : ', antes del cierre'}${opt.piece.rules.length ? `, ${opt.piece.rules.length} vigilancia` : ''}): delata ${dead.length}; quedan ${alive.length}; duración ${num(ref.duration, 0)} s`);
          break;
        }
        if (accepted) break;
      }
      if (accepted) break;
      failedSignatures.add(cand.key); tag -= 1;
    }
    if (!accepted) { log('  sin más pruebas útiles'); break; }
  }
  return { groups, spec, remaining: alive.length, start: startCount, before };
}

module.exports = { harden, scenarioFor, actsFor, build, record, classify, withExtra, collectStates, fuzzClean, FROZEN };
if (require.main === module) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'true' : all[i + 1]]] : a), []));
  const id = Number(args.id);
  if (FROZEN.has(id)) { console.log(`P${id}: congelada (no se toca)`); process.exit(0); }
  const out = harden(id, { rounds: Number(args.rounds || 8), max: Number(args.max || 140) });
  const texts = out.groups.flatMap((g) => [...g.steps.flatMap((s) => [s.say, s.ok, s.fail, s.note, s.avoid, s.title]), ...(g.rules || []).flatMap((r) => r.say)]).filter(Boolean);
  const bad = texts.filter((t) => CODE_TALK.test(t));
  if (bad.length) console.log('  ⚠ textos con palabras de programación:', bad.slice(0, 3));
  console.log(`P${String(id).padStart(2, '0')}: ${out.groups.length} pruebas nuevas · huecos ${out.start} → ${out.remaining}`);
  if (args.write === 'true') {
    const dir = path.join(__dirname, 'reviews');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `p${String(id).padStart(2, '0')}.json`), JSON.stringify({ id, extra: out.groups }, null, 2) + '\n');
  }
}
