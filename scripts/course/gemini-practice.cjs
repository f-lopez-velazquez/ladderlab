/* Pide a Gemini el módulo completo de una práctica, lo valida con los motores reales y le devuelve los errores hasta que pase.
   Uso: node scripts/course/gemini-practice.cjs --id 2 [--model m] [--rounds 4] [--finalModel m2] */
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { ask, codeOf, repo } = require('../gemini/ask.cjs');
const briefs = require('./briefs.cjs');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []));
const id = Number(args.id), model = args.model || 'gemini-3.8-flash-high', finalModel = args.finalModel || 'gemini-4-argon-medium', rounds = Number(args.rounds || 6);
const n = String(id).padStart(2, '0'), brief = briefs.find((b) => b.id === id);
if (!brief) throw new Error('sin resumen para la práctica ' + id);
const drafts = path.join(repo, 'scripts/course/drafts'), target = path.join(drafts, `p${n}.cjs`), final = path.join(repo, `scripts/course/practices/p${n}.cjs`);
fs.mkdirSync(drafts, { recursive: true });
let best = Infinity;

const header = `Eres autor de prácticas didácticas de automatización industrial para el simulador CodeGO Industrial (español de México, bachillerato técnico). Trabajas en SOLO LECTURA: no edites archivos; entrega el resultado como UN ÚNICO bloque de código.
Lee SOLO estos archivos del repositorio (jamás private/, tmp/ ni .env*):
  - scripts/course/FORMAT.md  (formato completo, límites y reglas de El Supervisor: cúmplelos al pie de la letra)
  - scripts/course/practices/p01.cjs  (práctica modelo) y p22.cjs / p25.cjs (prácticas complejas con bandas, brazo, elevador y fluidos: estilo, acoplamientos y límites de referencia)
  - scripts/course/kit.cjs  (herramientas S de la planta y DSL L del programa de referencia)
  - public/plant-engine.js  (CATALOG, create(), PORT_DEFS, LINK_RULES, FLUIDS y la física real de PlantEngine: no inventes propiedades ni puertos)
  - public/supervisor.js  (cómo se evalúan actos, condiciones y reglas)
Importante: la práctica debe PASAR la validación con los motores reales: tu programa de referencia (privado) debe hacer que El Supervisor apruebe TODO el guion sin gritar, en menos de 150 s simulados.
La validación se ejecuta con: node scripts/course/check-practice.cjs ${n}
`;
const tail = `
FORMATO DE SALIDA: un único bloque \`\`\`js con el archivo completo ${`p${n}.cjs`} (module.exports = {...}) y nada más fuera del bloque. Incluye \`variants\` con al menos una variante saboteada (expectShout con el id del grito esperado, o expectFail:true).
Las prácticas de nivel «Maestría» (P26–P40) duran entre 120 y 180 min, su guion tiene entre 10 y 20 pasos, la prueba completa debe terminar en menos de 240 s simulados y al menos TRES pasos deben probar casos difíciles (prioridades, simultaneidad, falla, paro de emergencia, cancelar a medias, rearme). NO escribas el campo «story» todavía (se hará en otra pasada).
Recuerda: objetivo claro y breve, metas observables, pistas conceptuales sin dar el Ladder, y un Supervisor que sólo da indicaciones de operador y jamás habla de código.
Estilo del archivo: SIN comentarios con rutas:línea ni explicaciones largas (como mucho una línea de comentario por bloque). Las 3 pistas NO llevan prefijo «Entender/Organizar/Comprobar» (la interfaz ya los pone). Las frases del Supervisor son cortas, con humor de taller mexicano y sin groserías.
Cada paso del guion debe cumplirse con tu referencia dentro de su \`within\`; usa \`act:{wait:n}\` para pausas y \`act:{none:true}\` para observar procesos largos.
Cuida los puertos: acopla con S.dock los equipos de bandas y de fluidos para que las uniones queden bien.
`;
const spec = `Práctica ${id}: «${brief.title}» (nivel ${brief.level}, ${brief.time} min).\n${brief.brief.trim()}\n`;
let prompt = `${header}\n${spec}${tail}`;
let problems = [];
const validate = () => {
  try { execFileSync('node', ['scripts/course/check-practice.cjs', n, '--json'], { cwd: repo, encoding: 'utf8', timeout: 300000, env: { ...process.env, PRACTICE_DIR: drafts } }); return []; }
  catch (e) { const text = String(e.stdout || '').trim().split('\n').pop(); try { return JSON.parse(text); } catch { return [`Error al cargar/validar: ${String(e.stderr || e.message).slice(0, 900)}`]; } }
};
const fixPrompt = (code, list) => `${header}\n${spec}\nCorrige tu práctica anterior. Esta es tu respuesta previa:\n\`\`\`js\n${code}\n\`\`\`\n\nProblemas del validador (corrígelos TODOS; conserva lo que ya estaba bien; los mensajes describen lo que ocurrió al simular con los motores reales):\n${list.slice(0, 20).join('\n')}\n\nDevuelve el archivo COMPLETO corregido.\n${tail}`;
// Siempre se corrige el MEJOR borrador (el de menos problemas): una ronda que empeora no arrastra a las siguientes.
let bestCode = null, bestProblems = null;
// --resume: continúa un borrador existente (drafts/pNN.cjs o pNN.best.cjs) en lugar de pedirlo desde cero.
if (args.resume && (fs.existsSync(path.join(drafts, `p${n}.best.cjs`)) || fs.existsSync(target))) {
  const file = fs.existsSync(path.join(drafts, `p${n}.best.cjs`)) ? path.join(drafts, `p${n}.best.cjs`) : target;
  fs.copyFileSync(file, target);
  bestCode = fs.readFileSync(file, 'utf8'); bestProblems = validate();
  if (!bestProblems.length) { fs.copyFileSync(target, final); console.log(`P${n} OK (ya válida)`); process.exit(0); }
  console.log(`P${n} reanuda con ${bestProblems.length} problemas`);
  prompt = fixPrompt(bestCode, bestProblems);
}
for (let round = 1; round <= rounds; round++) {
  const m = round > rounds - 2 ? finalModel : model;
  const run = ask(prompt, { model: m, name: `p${n}.r${round}`, minutes: 12 });
  const code = codeOf(run.text);
  fs.writeFileSync(target, code);
  problems = code.length > 2000 ? validate() : ['La respuesta no trae el archivo completo.'];
  console.log(`P${n} ronda ${round} (${m}): ${problems.length ? problems.length + ' problemas' : 'OK'} · ${run.seconds}s`);
  if (!problems.length) { fs.copyFileSync(target, final); break; }
  if (code.length > 2000 && (bestProblems === null || problems.length <= bestProblems.length)) { bestCode = code; bestProblems = problems; fs.writeFileSync(path.join(drafts, `p${n}.best.cjs`), code); }
  prompt = bestCode ? fixPrompt(bestCode, bestProblems) : `${header}\n${spec}${tail}\n\nTu respuesta anterior no sirvió (${problems[0]}). Entrega el archivo completo.`;
}
if (problems.length && bestCode) { fs.writeFileSync(target, bestCode); problems = bestProblems; }
fs.writeFileSync(path.join(repo, 'tmp/gemini', `p${n}.result.txt`), problems.length ? problems.join('\n') : 'OK');
console.log(problems.length ? `P${n} PENDIENTE:\n` + problems.slice(0, 10).join('\n') : `P${n} OK`);
process.exit(problems.length ? 1 : 0);
