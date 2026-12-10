/* Validador de lecciones de la ayuda «i»: formato, límites de texto, geometría visible y simulación completa con los motores reales. */
const root = '../../public/';
globalThis.LadderPlant = require(root + 'plant-engine.js');
globalThis.LadderEngine = require(root + 'ladder-engine.js').LadderEngine;
const Lessons = require(root + 'component-lessons.js');
const Help = require(root + 'component-help.js');
const P = globalThis.LadderPlant;

const CODE_WORDS = /\b(emoji)\b/i;
const ACT_KEYS = ['press', 'release', 'toggle', 'toggleOff', 'hold'];
const LADDER_TYPES = ['contacto_no', 'contacto_nc', 'bobina', 'bobina_set', 'bobina_reset', 'temporizador_ton', 'temporizador_tof', 'temporizador_tp', 'contador_ctu', 'contador_ctd'];

function validateLesson(kind, type, l) {
  const out = [], bad = (m) => out.push(`${kind}.${type}: ${m}`);
  const len = (v, max, label, min = 1) => { if (typeof v !== 'string' || v.trim().length < min || v.length > max) bad(`${label} debe tener entre ${min} y ${max} caracteres (tiene ${v?.length ?? 0})`); };
  len(l.title, 56, 'title', 6); len(l.what, 170, 'what', 20);
  if (!Array.isArray(l.how) || l.how.length < 3 || l.how.length > 4) bad('how necesita 3 o 4 viñetas');
  else l.how.forEach((t, i) => len(t, 130, `how[${i}]`, 12));
  if (l.warn !== undefined) { if (!Array.isArray(l.warn) || l.warn.length > 2) bad('warn admite hasta 2 viñetas'); else l.warn.forEach((t, i) => len(t, 130, `warn[${i}]`, 12)); }
  if (!(l.duration >= 8 && l.duration <= 30)) bad('duration debe estar entre 8 y 30 s');
  if (!Array.isArray(l.scene) || !l.scene.length) { bad('scene vacía'); return out; }
  const ids = new Set(), types = Object.keys(P.CATALOG);
  for (const o of l.scene) {
    if (!o.id || ids.has(o.id)) bad(`id repetido o vacío: ${o.id}`);
    ids.add(o.id);
    if (!types.includes(o.type)) bad(`tipo de planta desconocido: ${o.type}`);
  }
  if (kind === 'plant' && !l.scene.some((o) => o.type === type) && !['image', 'label'].includes(type)) bad(`la escena debe contener un ${type}`);
  const tl = l.timeline || [];
  if (tl.length < (kind === 'plant' ? 4 : 3) || tl.length > 9) bad('timeline necesita 4–9 subtítulos (3–9 en Ladder)');
  let last = -1;
  tl.forEach((c, i) => {
    if (i === 0 && c.at !== 0) bad('el primer subtítulo debe estar en at:0');
    if (!(c.at > last) && i) bad(`timeline[${i}].at debe crecer`);
    last = c.at;
    if (c.say) len(c.say, 150, `timeline[${i}].say`, 12);
    if (c.focus && !ids.has(c.focus)) bad(`timeline[${i}].focus apunta a un id inexistente: ${c.focus}`);
    for (const a of [c.act, ...(c.acts || [])].filter(Boolean)) {
      const k = ACT_KEYS.find((x) => a[x] !== undefined);
      if (!k) bad(`timeline[${i}] acto sin ${ACT_KEYS.join('/')}`);
      else if (!ids.has(a[k])) bad(`timeline[${i}] acto sobre un id inexistente: ${a[k]}`);
    }
    if (c.at > l.duration - 1.5) bad(`timeline[${i}].at debe ser menor que duration - 1.5`);
  });
  if (!l.checks?.length) bad('checks necesita al menos una comprobación');
  if (kind === 'ladder' && !(l.watch?.length >= 2)) bad('las lecciones Ladder necesitan watch con 2 o más señales');
  if (out.length) return out;
  let runner;
  try { runner = Help.simulate(l, kind); } catch (e) { bad(`la simulación falló: ${e.message}`); return out; }
  for (const o of runner.objects) {
    if (o.type === 'cargo') continue;
    const b = P.bounds(o);
    if (b.x < -12 || b.y < -34 || b.x + b.width > 612 || b.y + b.height > 280) bad(`${o.label} queda fuera de la escena de 600×270 (${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)})`);
  }
  if (runner.faults.length) bad(`falla no permitida en: ${runner.faults.join(', ')} (usa allowFault:true sólo en lecciones de avería)`);
  for (const c of runner.failedChecks) bad(`comprobación falsa a t=${c.at}: ${JSON.stringify(c)}`);
  return out;
}

function validateAll() {
  const out = [];
  for (const type of Object.keys(P.CATALOG)) {
    const l = Lessons.plant[type];
    if (!l) out.push(`plant.${type}: falta la lección`);
    else out.push(...validateLesson('plant', type, l));
  }
  for (const type of LADDER_TYPES) {
    const l = Lessons.ladder[type];
    if (!l) out.push(`ladder.${type}: falta la lección`);
    else out.push(...validateLesson('ladder', type, l));
  }
  return out;
}
module.exports = { validateLesson, validateAll, LADDER_TYPES };
if (require.main === module) {
  const only = process.argv[2];
  const problems = only ? validateAll().filter((p) => p.startsWith(only)) : validateAll();
  console.log(problems.length ? problems.join('\n') : 'OK');
  process.exit(problems.length ? 1 : 0);
}
