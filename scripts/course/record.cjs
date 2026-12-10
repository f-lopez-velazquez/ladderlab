/* Graba la demostración de una práctica con los motores reales: el programa de referencia (privado) gobierna la planta y «un alumno»
   sigue el guion de El Supervisor. Sólo se guardan estados y subtítulos; nunca el programa. Formato 3: cuadros con cambios (delta). */
const P = require('../../public/plant-engine');
const V = require('../../public/plant-visuals');
const { build, simulate } = require('./runner.cjs');

const round = (n, k = 1000) => Math.round(n * k) / k;
const GESTURE = { press: 'press', hold: 'press', toggle: 'toggle', toggleOff: 'toggle', release: 'release' };
// Claves de estado que necesita el dibujo de la demostración (mismos nombres que el estado vivo del motor).
const KEYS = ['x', 'y', 'rotation', 'position', 'volume', 'pressed', 'latched', 'discarded', 'flow', 'removed', 'beltDistance', 'shaftAngle', 'flowDistance',
  'temperature', 'overheated', 'burned', 'runningDry', 'fault', 'fluidColor', 'inflow', 'inflowPort', 'inflowColor', 'draining', 'blockedDrain', 'outflow', 'drainColor',
  'stirred', 'stirring', 'dry', 'spilled', 'spillRate', 'spillColor', 'reading', 'readingColor', 'detected', 'doorPosition', 'hazard', 'jammed', 'tripped', 'active', 'mix'];

function sampler(project, registry = new Map(project.plant.map((o) => [o.id, o]))) {
  return (model, engine, now) => {
    // Los dispensadores crean cajas durante la simulación. Antes se recorría
    // project.plant (sólo los equipos iniciales), de modo que la demostración
    // omitía precisamente las piezas que el alumno debía observar. Conservamos
    // cada objeto que exista alguna vez para poder reproducir su ciclo completo.
    for (const o of model.objects) if (!registry.has(o.id)) registry.set(o.id, { ...o });
    const live = new Map(model.objects.map((o) => [o.id, o]));
    const states = {};
    for (const o of registry.values()) {
      const s = live.has(o.id) ? model.state(o.id) : null, f = {};
      if (!s) f.removed = true;
      else {
      for (const k of KEYS) if (s[k] != null && s[k] !== '') f[k] = typeof s[k] === 'number' ? round(s[k]) : s[k];
      if (o.type === 'tank') Object.assign(f, V.compactView(o, s));
      if (s.stored) f.stored = s.stored.length;
      if (s.holder) f.holder = s.holder;
      if (o.type === 'score_display') f.count = engine.contadores?.[o.address]?.valor || 0;
      }
      states[o.id] = f;
    }
    return { at: Math.round(now * 1000), on: Object.keys(project.tablaMapeo).filter((a) => /^%[IQ]/.test(a) && engine.leerValor(a)), states };
  };
}
// Sólo los cambios entre cuadros consecutivos (el visor reconstruye los estados completos).
function delta(frames) {
  let prev = {};
  return frames.map((f, i) => {
    const d = {};
    for (const [id, s] of Object.entries(f.states)) {
      const before = prev[id] || {}, change = {};
      for (const [k, v] of Object.entries(s)) if (JSON.stringify(before[k]) !== JSON.stringify(v)) change[k] = v;
      for (const k of Object.keys(before)) if (!(k in s)) change[k] = null;
      if (Object.keys(change).length) d[id] = change;
    }
    prev = f.states;
    return i ? { at: f.at, on: f.on, d } : { at: f.at, on: f.on, d: f.states };
  });
}
const { expand } = require('../../public/practice-timeline.js');

function record(def, variant) {
  const { starter, full } = build(def, variant);
  const spec = def.supervisor;
  const registry = new Map(full.plant.map((o) => [o.id, o]));
  const sample = sampler(full, registry);
  const run = simulate(full, spec, { frames: sample, frameEvery: 0.1, maxTime: 240, human: 1 });
  const byRef = (ref) => run.brain.find(String(ref).split('.')[0]);
  const quant = (t) => Math.ceil(t * 10 - 1e-9) * 100;
  const cues = [{ at: 0, gesture: 'observe', targetId: null, title: 'Así comienza la escena', action: spec.intro, expected: def.startState || 'Todo parte apagado y en reposo.', why: 'Los mandos cambian las entradas; la máquina responde según su programa. El cursor es una demostración, no tu ratón.', avoid: 'Nada debe moverse ni encenderse antes de que alguien dé una orden.', mood: 'idle', phase: 'instruction' }];
  let lastAt = 0;
  const push = (c) => { c.at = Math.max(c.at, lastAt + 100); lastAt = c.at; cues.push(c); };
  const steps = spec.steps || [];
  const byStep = new Map();
  for (const c of run.cues) if (c.step !== undefined || c.event?.index !== undefined) {
    const i = c.step ?? c.event.index;
    (byStep.get(i) || byStep.set(i, []).get(i)).push(c);
  }
  steps.forEach((st, i) => {
    const list = byStep.get(i) || [];
    const instruct = list.find((c) => c.kind === 'instruct');
    const acts = list.filter((c) => c.kind === 'act' || c.kind === 'release');
    const okEvent = run.cues.find((c) => c.kind === 'ok' && c.event.id === st.id);
    if (!instruct) return;
    const label = (act) => { const ref = act.press ?? act.release ?? act.toggle ?? act.toggleOff ?? act.hold; return byRef(ref)?.label || ref; };
    const lead = Math.max(0, ...acts.map((c) => c.at)) ;
    const quick = okEvent && okEvent.at - lead < 0.6;
    if (!acts.length) {
      const targetId = byRef(st.look || '')?.id || null;
      // Un paso de observación puede tardar varios segundos en cumplirse. Antes
      // se congelaba en el instante de la instrucción pero ya afirmaba el
      // resultado; la planta podía decir «caja detectada» cuando la tolva aún
      // no la había emitido. Separamos con claridad lo que hay que mirar del
      // cuadro donde el motor real confirma que ocurrió.
      const delayed = okEvent && okEvent.at - instruct.at >= 0.6;
      push({
        at: quant(instruct.at), gesture: 'observe', targetId,
        title: st.title || `Observar: ${st.id}`, action: st.say,
        expected: delayed ? 'El proceso está en curso. Reproduce este paso y sigue la pieza o el equipo señalado.' : st.ok,
        why: st.note, avoid: st.avoid, mood: 'point', stepId: st.id,
        phase: delayed ? 'instruction' : 'result',
      });
      if (delayed) push({
        at: quant(okEvent.at), gesture: 'observe', targetId,
        title: `Resultado · ${st.title || st.id}`, action: st.say,
        expected: st.ok, why: st.note, avoid: st.avoid,
        mood: 'happy', stepId: st.id, phase: 'result',
      });
      return;
    }
    acts.forEach((c, k) => {
      const g = c.kind === 'release' ? 'release' : GESTURE[Object.keys(c.act).find((x) => GESTURE[x])];
      const obj = byRef(c.act.press ?? c.act.release ?? c.act.toggle ?? c.act.toggleOff ?? c.act.hold);
      const first = k === 0;
      push({ at: quant(c.at), gesture: g, targetId: obj?.id || null, title: first ? (st.title || `${g === 'toggle' ? 'Cambiar' : 'Accionar'} ${label(c.act)}`) : g === 'release' ? `Soltar ${label(c.act)}` : `Accionar ${label(c.act)}`, action: first ? st.say : g === 'release' ? 'Se suelta el mando.' : 'Al mismo tiempo se acciona otro mando.', expected: first && quick ? st.ok : first ? 'Observa qué hace la máquina.' : 'El Supervisor mira el resultado.', why: first ? st.note : 'Sigue observando la planta.', avoid: first ? st.avoid : 'No toques otros mandos mientras observas.', mood: 'point', stepId: st.id, phase: first && quick ? 'result' : 'instruction' });
    });
    if (okEvent && !quick) push({ at: quant(okEvent.at), gesture: 'observe', targetId: byRef(st.look || '')?.id || cues.at(-1).targetId, title: `Resultado · ${st.title || st.id}`, action: st.say, expected: st.ok, why: st.note, avoid: st.avoid, mood: 'happy', stepId: st.id, phase: 'result' });
  });
  for (const c of run.cues.filter((x) => x.kind === 'shout')) push({ at: quant(c.at), gesture: 'observe', targetId: c.event.target, title: '¡El Supervisor grita!', action: c.event.text, expected: 'Esto es lo que NO debe pasar en tu máquina.', why: 'Averías, derrames y desperdicios se pagan en el mundo real.', avoid: 'Corrige tu máquina para que el Supervisor no tenga motivo para gritar.', mood: c.event.mood, shout: true });
  cues.sort((a, b) => a.at - b.at);
  for (let k = 1; k < cues.length; k++) if (cues[k].at <= cues[k - 1].at) cues[k].at = cues[k - 1].at + 100;
  const duration = Math.ceil(run.duration * 10) * 100 + 600;
  const endState = run.final?.text || 'Prueba terminada.';
  cues.push({ at: duration, gesture: 'observe', targetId: null, title: 'Así debe quedar al terminar', action: endState, expected: def.endState || 'La planta queda en reposo y sin averías.', why: 'Compara las señales con el estado final.', avoid: 'No deben quedar equipos averiados, derrames ni desperdicios.', mood: run.approved ? 'cheer' : 'sad', phase: 'result', ending: true });
  // Cuadros hasta el final
  const frames = run.frames;
  const model = run.model, engine = run.engine;
  let t = frames.at(-1).at;
  while (t < duration) { t += 100; model.tick(0.1, (a) => engine.leerValor(a)); const f = sample(model, engine, t / 1000); f.at = t; frames.push(f); }
  const plant = [...registry.values()];
  const initialIds = new Set(full.plant.map((o) => o.id));
  // Los objetos descubiertos a mitad del ciclo también forman parte de `plant`
  // para crear su nodo visual. En los cuadros anteriores a su nacimiento deben
  // quedar explícitamente ocultos, no aparecer desde el segundo cero.
  for (const o of plant) if (!initialIds.has(o.id)) {
    let appeared = false;
    for (const f of frames) {
      if (Object.hasOwn(f.states, o.id)) appeared = true;
      else f.states[o.id] = { removed: !appeared };
    }
  }
  for (const f of frames) f.signalsOn = undefined;
  // Señales que cambian en cada subtítulo
  const bySig = (at) => frames.find((f) => f.at >= at) || frames.at(-1);
  cues.forEach((c, i) => {
    const now = new Set(bySig(c.at).on), before = new Set(i ? bySig(cues[i - 1].at).on : []);
    c.signals = Object.keys(full.tablaMapeo).filter((a) => /^%[IQ]/.test(a) && now.has(a) !== before.has(a));
  });
  return {
    version: 3, id: String(def.id).padStart(2, '0'), duration, approved: run.approved, shouts: run.shouts.length,
    plant, recreation: null,
    signals: Object.fromEntries(Object.entries(full.tablaMapeo).filter(([a]) => /^%[IQ]/.test(a)).map(([a, s]) => [a, s.nombre])),
    cues, frames: delta(frames),
  };
}
module.exports = { record, expand, delta, sampler };
