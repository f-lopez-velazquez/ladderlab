/* Valida una práctica completa: esquema, textos, planta, Ladder de referencia y prueba con El Supervisor usando los motores reales.
   Uso: node scripts/course/check-practice.cjs NN [--json]   |   como módulo: checkPractice(def) → lista de problemas. */
const fs = require('node:fs'), path = require('node:path');
const P = require('../../public/plant-engine');
const D = require('../../public/diagnostics');
const { build, simulate } = require('./runner.cjs');

const ALLOWED = ['contacto_no', 'contacto_nc', 'bobina', 'bobina_set', 'bobina_reset', 'temporizador_ton', 'temporizador_tof', 'temporizador_tp', 'contador_ctu', 'contador_ctd'];
const LEVELS = ['Básico', 'Intermedio', 'Avanzado', 'Experto', 'Maestría'];
// Historieta de la práctica (6.0): obligatoria cuando REQUIRE_STORY=1 (se activa al terminar de escribir las 40).
const STORY_KINDS = ['escena', 'uso', 'maquina', 'peligro', 'meta'], HAZARDS = ['quemado', 'derrame', 'seco', 'atasco', 'choque', 'caida', 'puerta', 'general'];
const Illustration = require('../../public/illustration.js'), Scenery = require('../../public/scenery.js');
const TIMES = ['manana', 'dia', 'tarde', 'noche'], CAMS = ['wide', 'medium', 'close'], SIDES = ['left', 'right', 'center', 'front'];
// El Supervisor nunca habla de programación.
const CODE_TALK = /\b(ladder|contactos?|bobinas?|pelda[ñn]os?|programa(?:r|ci[oó]n|s)?|c[oó]digo|instrucci[oó]n(?:es)?|temporizador(?:es)?|contador(?:es)?|marcas?|flancos?|set|reset|ton|tof|ctu|ctd|rung|l[oó]gica)\b/i;

// Mundo e historieta de la práctica: viñetas con escena, uso, peligros y meta. `bad` recibe cada problema.
function storyProblems(def, spec, bad, starter = null) {
  const len = (v, min, max, label) => { if (typeof v !== 'string' || v.trim().length < min || v.length > max) bad(`${label}: debe tener entre ${min} y ${max} caracteres (tiene ${v?.length ?? 0})`); };
  if (def.world !== undefined) {
    const wd = def.world || {};
    if (!Scenery.names().includes(wd.set)) bad(`world.set: uno de ${Scenery.names().join(', ')}`);
    if (wd.time !== undefined && !TIMES.includes(wd.time)) bad(`world.time: uno de ${TIMES.join(', ')}`);
    if (!Illustration.CAST[wd.hero]) bad(`world.hero: «${wd.hero}» no existe en el reparto`);
  }
  // Historieta: viñetas con la escena, la máquina, lo que NO debe pasar y la meta. Los equipos citados deben existir en la planta (se comprueba abajo).
  if (def.story !== undefined || process.env.REQUIRE_STORY) {
    const story = def.story;
    if (!Array.isArray(story) || story.length < 4 || story.length > 8) bad('story: necesita entre 4 y 8 viñetas');
    else {
      story.forEach((v, i) => {
        const w = `story[${i}]`;
        if (v.set !== undefined && !Scenery.names().includes(v.set)) bad(`${w}.set: uno de ${Scenery.names().join(', ')}`);
        if (v.time !== undefined && !TIMES.includes(v.time)) bad(`${w}.time: uno de ${TIMES.join(', ')}`);
        if (v.cam !== undefined && !CAMS.includes(v.cam)) bad(`${w}.cam: uno de ${CAMS.join(', ')}`);
        if (v.speaker !== undefined && !(Number.isInteger(v.speaker) && v.speaker >= 0 && v.speaker < (v.cast?.length || 1))) bad(`${w}.speaker: índice del reparto de la viñeta`);
        (v.cast || []).forEach((c, k) => {
          const who = typeof c === 'string' ? c : c.who, o = typeof c === 'string' ? {} : c;
          if (!Illustration.CAST[who]) bad(`${w}.cast[${k}].who: «${who}» no existe (${Object.keys(Illustration.CAST).join(', ')})`);
          if (o.mood && !Illustration.MOODS.includes(o.mood)) bad(`${w}.cast[${k}].mood: uno de ${Illustration.MOODS.join(', ')}`);
          if (o.pose && !Illustration.POSES.includes(o.pose)) bad(`${w}.cast[${k}].pose: uno de ${Illustration.POSES.join(', ')}`);
          if (o.side && !SIDES.includes(o.side)) bad(`${w}.cast[${k}].side: uno de ${SIDES.join(', ')}`);
        });
        for (const e of v.fx || []) { const name = typeof e === 'string' ? e : e.name; if (!Illustration.FX[name]) bad(`${w}.fx: «${name}» no existe (${Object.keys(Illustration.FX).join(', ')})`); }
        if (!STORY_KINDS.includes(v.kind)) bad(`${w}.kind: uno de ${STORY_KINDS.join(', ')}`);
        len(v.title, 6, 52, `${w}.title`); len(v.text, 60, 360, `${w}.text`);
        if (v.say !== undefined) len(v.say, 6, 110, `${w}.say`);
        if (v.boom !== undefined) len(v.boom, 2, 16, `${w}.boom`);
        if (v.kind === 'peligro' && !HAZARDS.includes(v.peligro)) bad(`${w}.peligro: uno de ${HAZARDS.join(', ')}`);
        if (!Array.isArray(v.focus) || !v.focus.length || v.focus.length > 4) bad(`${w}.focus: de 1 a 4 equipos (por su etiqueta)`);
        for (const label of v.tag || []) if (!(v.focus || []).includes(label)) bad(`${w}.tag: «${label}» debe estar en focus`);
        for (const a of [...(v.force?.on || []), ...(v.force?.off || [])]) if (!/^%[IQM]\d+\.\d$|^[TC]\d+(?:\.\d)?$/.test(a)) bad(`${w}.force: «${a}» no es una dirección (usa %Q0.1, %I0.2…)`);
        for (const label of Object.keys(v.states || {})) if (!(v.focus || []).includes(label)) bad(`${w}.states: «${label}» debe estar en focus`);
        for (const k of ['title', 'text', 'say', 'boom']) if (v[k] && CODE_TALK.test(v[k])) bad(`${w}.${k}: la historieta no habla de programación («${v[k].match(CODE_TALK)[0]}»)`);
      });
      if (story[0]?.kind !== 'escena') bad('story[0] debe ser la viñeta «escena» que presenta el lugar y el problema');
      if (!story.some((v) => v.kind === 'peligro')) bad('story: falta al menos una viñeta «peligro» (qué sale mal si se hace mal)');
      if (story.at(-1)?.kind !== 'meta') bad('story: la última viñeta debe ser la «meta»');
      const stepIds = new Set((spec.steps || []).map((st) => st.id));
      story.forEach((v, i) => { const id = String(v.at).split(':')[0]; if (v.at !== undefined && id !== 'inicio' && !stepIds.has(id)) bad(`story[${i}].at: «${v.at}» no es un paso del guion de El Supervisor (puede llevar «:press» al final)`); });
    }
  }
  if (starter) for (const [i, v] of (def.story || []).entries()) for (const label of v.focus || []) if (!starter.plant.some((o) => o.label === label)) bad(`story[${i}].focus: «${label}» no existe en la planta (usa la etiqueta exacta del equipo)`);
}

function checkPractice(def, { sabotage = true } = {}) {
  const out = [], bad = (m) => out.push(m);
  const len = (v, min, max, label) => { if (typeof v !== 'string' || v.trim().length < min || v.length > max) bad(`${label}: debe tener entre ${min} y ${max} caracteres (tiene ${v?.length ?? 0})`); };
  const list = (v, min, max, label, lmin, lmax) => {
    if (!Array.isArray(v) || v.length < min || v.length > max) return bad(`${label}: necesita entre ${min} y ${max} elementos`);
    v.forEach((t, i) => len(t, lmin, lmax, `${label}[${i}]`));
  };
  if (!Number.isInteger(def.id) || def.id < 1 || def.id > 40) bad('id: entero 1–40');
  len(def.title, 10, 70, 'title');
  if (!LEVELS.includes(def.level)) bad(`level: uno de ${LEVELS.join(', ')}`);
  if (!(def.time >= 30 && def.time <= 180)) bad('time: 30–180 minutos');
  len(def.scenario, 40, 220, 'scenario');
  len(def.objective, 30, 150, 'objective');
  list(def.goals, 3, 6, 'goals', 20, 170);
  list(def.concepts, 2, 4, 'concepts', 4, 60);
  list(def.hints, 3, 3, 'hints', 30, 260);
  list(def.trouble, 2, 4, 'trouble', 20, 200);
  list(def.questions, 2, 3, 'questions', 20, 220);
  if (typeof def.scene !== 'function' || typeof def.reference !== 'function') return [...out, 'scene y reference deben ser funciones'];
  const spec = def.supervisor || {};
  len(spec.intro, 20, 200, 'supervisor.intro');
  len(spec.ready, 20, 160, 'supervisor.ready');
  if (!Array.isArray(spec.steps) || spec.steps.length < 7 || spec.steps.length > 45) bad('supervisor.steps: necesita entre 7 y 45 pasos (con las pruebas a fondo de reviews/pNN.json)');
  const ids = new Set();
  (spec.steps || []).forEach((st, i) => {
    const w = `steps[${i}]`;
    if (!st.id || ids.has(st.id)) bad(`${w}.id repetido o vacío`);
    ids.add(st.id);
    len(st.title, 6, 50, `${w}.title`); len(st.say, 12, 140, `${w}.say`); len(st.ok, 6, 130, `${w}.ok`); len(st.fail, 10, 150, `${w}.fail`); len(st.note, 20, 260, `${w}.note`); len(st.avoid, 12, 220, `${w}.avoid`);
    if (!st.act) bad(`${w}.act falta`);
    if (st.expect === undefined && !st.act?.none && !st.auto) bad(`${w}.expect falta (usa una condición)`);
    if (!(st.within > 0 && st.within <= 40)) bad(`${w}.within: 0–40 s`);
    for (const k of ['say', 'ok', 'fail', 'nag']) if (st[k] && CODE_TALK.test(st[k])) bad(`${w}.${k}: El Supervisor no habla de programación («${st[k].match(CODE_TALK)[0]}»)`);
    for (const k of ['title', 'note', 'avoid']) if (st[k] && CODE_TALK.test(st[k])) bad(`${w}.${k}: la demostración no menciona programación («${st[k].match(CODE_TALK)[0]}»)`);
  });
  for (const k of ['intro', 'ready']) if (CODE_TALK.test(spec[k] || '')) bad(`supervisor.${k}: El Supervisor no habla de programación («${spec[k].match(CODE_TALK)[0]}»)`);
  for (const r of spec.rules || []) { if (!r.id || !r.when || !r.say || !['danger', 'waste', 'warn'].includes(r.severity)) bad(`regla ${r.id}: necesita id, when, say y severity`); else if (CODE_TALK.test(Array.isArray(r.say) ? r.say.join(' ') : r.say)) bad(`regla ${r.id}: El Supervisor no habla de programación`); }
  storyProblems(def, spec, bad);
  if (out.length) return out;

  let built;
  try { built = build(def); } catch (e) { return [...out, `scene/reference falló: ${e.message}`]; }
  const { starter, full } = built;
  if (starter.rungs.length) bad('la planta de inicio NO debe traer Ladder');
  if (!Object.values(starter.tablaMapeo).every((s) => s.pin === null)) bad('los pines deben empezar sin asignar');
  for (const [i, v] of (def.story || []).entries()) for (const label of v.focus || []) if (!starter.plant.some((o) => o.label === label)) bad(`story[${i}].focus: «${label}» no existe en la planta (usa la etiqueta exacta del equipo)`);
  const names = starter.plant.filter((o) => o.address).map((o) => o.label);
  if (new Set(names).size !== names.length) bad('los nombres de las señales deben ser únicos');
  for (const [address, s] of Object.entries(starter.tablaMapeo)) {
    if (!/^(%[IQ]|[CT]\d)/.test(address)) continue;
    if (!def.roles?.[s.nombre] || def.roles[s.nombre].length < 12) bad(`roles.${s.nombre}: falta descripción (≥ 12 caracteres)`);
  }
  for (const k of Object.keys(def.roles || {})) if (!Object.values(starter.tablaMapeo).some((s) => s.nombre === k)) bad(`roles.${k}: no existe esa señal`);
  for (const o of starter.plant) { const b = P.bounds(o); if (b.x < 0 || b.y < 0 || b.x + b.width > 1600 || b.y + b.height > 950) bad(`${o.label} queda fuera de la planta (${Math.round(b.x)},${Math.round(b.y)})`); }
  const errors = D.validate(full).filter((i) => i.level === 'error').map((i) => i.message);
  if (errors.length) bad(`el Ladder de referencia tiene errores de validación: ${errors.slice(0, 4).join(' | ')}`);
  // Toda referencia del guion (señales, objetos, mandos) debe resolver a un objeto de la planta o a una dirección: si no, la prueba nunca se cumpliría.
  const refs = [];
  const walkCond = (c) => {
    if (!c || typeof c !== 'object') return;
    c.all?.forEach(walkCond); c.any?.forEach(walkCond); if (c.not) walkCond(c.not);
    if (c.sig !== undefined) refs.push(['sig', c.sig]);
    if (c.obj !== undefined) refs.push(['obj', c.obj]);
    if (c.holds) refs.push(['obj', c.holds.ref]);
  };
  const walkAct = (a) => { if (!a) return; a.all?.forEach(walkAct); for (const k of ['press', 'release', 'toggle', 'toggleOff', 'hold']) if (a[k] !== undefined) refs.push(['act', a[k]]); };
  (spec.steps || []).forEach((st) => { walkAct(st.act); walkCond(st.expect); if (st.look) refs.push(['obj', st.look]); });
  (spec.rules || []).forEach((r) => { walkCond(r.when); if (r.target) refs.push(['obj', r.target]); });
  const resolves = (kind, ref) => {
    if (/^%[IQM]\d+\.\d$|^[TC]\d+(?:\.\d)?$/.test(ref)) return true;
    const [label, field] = String(ref).split('.'), o = starter.plant.find((p) => p.label === label || (!field && p.address === label));
    if (!o) return false;
    if (field) return typeof o[field] === 'string' && o[field] !== '';
    return kind === 'obj' || Boolean(o.address);
  };
  const seen = new Set();
  for (const [kind, ref] of refs) {
    if (seen.has(kind + ref) || resolves(kind, ref)) continue;
    seen.add(kind + ref);
    bad(`el guion usa «${ref}», que no existe en la planta: usa la etiqueta exacta del objeto (p. ej. TORRE.greenAddress, RACK_A.fullAddress)`);
  }
  const types = new Set(full.rungs.flatMap((r) => r.elementos.map((e) => e.tipo)));
  for (const t of types) if (!ALLOWED.includes(t)) bad(`instrucción no permitida en la referencia: ${t}`);
  if (out.length) return out;

  let run;
  try { run = simulate(full, spec, { maxTime: 300 }); } catch (e) { return [...out, `la simulación falló: ${e.message}`]; }
  if (!run.approved) {
    const last = run.events.filter((e) => ['fail', 'step', 'approved'].includes(e.type)).slice(-3).map((e) => `${e.type}:${e.id || ''} ${e.text}`).join(' || ');
    bad(`con tu referencia El Supervisor NO aprueba (t=${run.duration.toFixed(1)} s): ${last}`);
  }
  if (run.shouts.length) bad(`con tu referencia El Supervisor GRITÓ: ${run.shouts.map((s) => `${s.id} «${s.text}»`).slice(0, 4).join(' | ')}`);
  const maxDemo = def.level === 'Maestría' ? 260 : 215;
  if (run.duration > maxDemo) bad(`la prueba dura ${run.duration.toFixed(0)} s (máximo ${maxDemo} s): recorta tiempos de espera`);
  if (sabotage) for (const [name, v] of Object.entries(def.variants || {})) {
    const expect = v.expectShout || v.expectFail;
    if (!expect) { bad(`variants.${name}: falta expectShout (id del grito esperado) o expectFail:true`); continue; }
    try {
      const b = build({ ...def, variants: { [name]: v.program } }, name);
      const r = simulate(b.full, spec, { maxTime: 200 });
      const ok = v.expectFail ? !r.approved : r.shouts.some((s) => String(s.id).includes(v.expectShout));
      if (!ok) bad(`variants.${name}: se esperaba ${v.expectFail ? 'que El Supervisor desaprobara' : 'un grito «' + v.expectShout + '»'}; gritos: ${r.shouts.map((s) => s.id).join(', ') || 'ninguno'}; aprobado=${r.approved}`);
    } catch (e) { bad(`variants.${name}: falló: ${e.message}`); }
  }
  return out;
}

// Valida sólo el mundo y la historieta (rápido: no simula). Sirve al redactor de historietas y a las pruebas.
function checkStory(def) {
  const out = [], bad = (m) => out.push(m);
  let starter;
  try { starter = build(def).starter; } catch (e) { return [`scene falló: ${e.message}`]; }
  storyProblems(def, def.supervisor || {}, bad, starter);
  return out;
}

module.exports = { checkPractice, checkStory, CODE_TALK, ALLOWED };
if (require.main === module) {
  const n = String(process.argv[2] || '01').padStart(2, '0');
  const def = require('./load.cjs').loadPractice(n);
  const problems = process.argv.includes('--story') ? checkStory(def) : checkPractice(def);
  console.log(process.argv.includes('--json') ? JSON.stringify(problems) : problems.length ? problems.join('\n') : `P${n}: OK`);
  process.exit(problems.length ? 1 : 0);
}
