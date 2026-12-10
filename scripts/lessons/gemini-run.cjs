/* Pide a Gemini un lote de lecciones, lo valida con los motores reales y le devuelve los errores hasta que pase (o se acaben las rondas).
   Uso: node scripts/lessons/gemini-run.cjs --name 10-mandos --kind plant --types button_no,switch [--model m] [--rounds 3] */
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { ask, codeOf, repo } = require('../gemini/ask.cjs');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []));
const { name, kind = 'plant', types, model = 'gemini-3.8-flash-medium', rounds = 3 } = args;
const list = types.split(',');
const batch = path.join(repo, 'scripts/lessons/batches', name + '.js');
const rel = (p) => path.relative(repo, p);

const header = `Eres redactor técnico y animador didáctico del simulador educativo CodeGO Industrial (español de México, alumnado de bachillerato técnico).
Tu tarea: escribir lecciones de la ayuda «i». Trabajas en SOLO LECTURA: no edites archivos; entrega el resultado como un único bloque de código.
Lee SOLO estos archivos del repositorio (no leas nada más, y jamás private/, tmp/ ni .env*):
  - scripts/lessons/FORMAT.md  (formato, límites y reglas: cúmplelos al pie de la letra)
  - scripts/lessons/batches/00-core.js  (dos lecciones modelo: plant.tank y ladder.contacto_no)
  - public/plant-engine.js  (solo CATALOG, create(), PORT_DEFS, LINK_RULES, FLUIDS y la física de PlantEngine para no inventar propiedades)
  - public/component-help.js  (cómo se reproduce una lección: actos permitidos, claves de checks)
`;
const tail = `
FORMATO DE SALIDA: un único bloque \`\`\`js con una asignación por lección, exactamente así: ${kind === 'plant' ? 'plant.<tipo> = {...};' : 'ladder.<instruccion> = {...};'}
Sin texto fuera del bloque. Sin comentarios largos. Cada lección debe pasar el validador (geometría dentro de 600×270, checks verdaderos, sin averías).
`;
let prompt = `${header}\nEscribe las lecciones de estos ${kind === 'plant' ? 'componentes de planta' : 'instrucciones Ladder'}: ${list.join(', ')}.\n${tail}`;
let problems = [];
for (let round = 1; round <= Number(rounds); round++) {
  const run = ask(prompt, { model, name: `${name}.r${round}` });
  const code = codeOf(run.text);
  fs.writeFileSync(batch, `// Lote generado con Gemini (${model}); validado por scripts/lessons/validate.cjs.\n${code}`);
  fs.writeFileSync(path.join(repo, 'tmp/gemini', `${name}.current.js`), code);
  let built = true;
  try { execFileSync('node', ['scripts/lessons/build.cjs'], { cwd: repo, stdio: 'pipe' }); } catch (e) { built = false; problems = [`El archivo no se pudo construir: ${String(e.stderr || e.message).slice(0, 600)}`]; }
  if (built) {
    try {
      const out = execFileSync('node', ['-e', `const v=require('./scripts/lessons/validate.cjs');const L=require('./public/component-lessons.js');const types=${JSON.stringify(list)};const out=[];for(const t of types){const l=L['${kind}'][t];if(!l)out.push('${kind}.'+t+': falta la lección');else out.push(...v.validateLesson('${kind}',t,l));}console.log(JSON.stringify(out));`], { cwd: repo, encoding: 'utf8' });
      problems = JSON.parse(out.trim().split('\n').pop());
    } catch (e) { problems = [`Error al cargar/validar: ${String(e.stderr || e.message).slice(0, 800)}`]; }
  }
  console.log(`ronda ${round}: ${problems.length ? problems.length + ' problemas' : 'OK'} (${run.seconds}s, estado ${run.status})`);
  if (!problems.length) break;
  const errFile = path.join(repo, 'tmp/gemini', `${name}.errors.txt`);
  fs.writeFileSync(errFile, problems.join('\n'));
  prompt = `${header}\nCorrige tu lote anterior. Aquí está tu respuesta previa:\n\`\`\`js\n${code}\n\`\`\`\n\nErrores del validador (corrígelos todos; conserva lo que ya estaba bien):\n${problems.join('\n')}\n\nDevuelve el lote COMPLETO corregido con el mismo formato.\n${tail}`;
}
fs.writeFileSync(path.join(repo, 'tmp/gemini', `${name}.result.txt`), problems.length ? problems.join('\n') : 'OK');
console.log(problems.length ? 'PENDIENTES:\n' + problems.slice(0, 12).join('\n') : 'LOTE OK: ' + list.join(', '));
process.exit(problems.length ? 1 : 0);
