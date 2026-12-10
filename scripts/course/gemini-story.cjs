/* Pide a Gemini la historieta (viñetas) de una o varias prácticas, la guarda en stories/pNN.json, la valida con los motores reales y le devuelve
   los errores hasta que pase. Sólo redacta texto y composición de escenas: el arte lo dibujan illustration.js, scenery.js y comic-scene.js.
   Uso: node scripts/course/gemini-story.cjs --ids 1,2,3 [--model m] [--rounds 4] [--finalModel m2] */
const fs = require('node:fs'), path = require('node:path');
const { ask, codeOf, repo } = require('../gemini/ask.cjs');
const { loadPractice } = require('./load.cjs');
const { checkStory } = require('./check-practice.cjs');
const { build } = require('./runner.cjs');
const P = require('../../public/plant-engine');
const Illustration = require('../../public/illustration.js');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []));
const ids = String(args.ids || args.id || '').split(',').filter(Boolean).map(Number);
const model = args.model || 'gemini-3.8-flash-medium', finalModel = args.finalModel || model, rounds = Number(args.rounds || 4);
if (!ids.length) { console.error('Uso: --ids 1,2,3'); process.exit(2); }

const WHO = {
  sup: 'El Supervisor: jefe de planta con casco amarillo, chaleco naranja y bigote; sólo da indicaciones de operador y grita ante peligros.',
  chuy: 'Don Chuy: operador veterano de taller, gorra roja, overol azul, bigote canoso, llave inglesa.',
  rosa: 'Doña Rosa: cocinera de una fonda, redecilla, mandil naranja.',
  lupita: 'Lupita: ingeniera joven, casco blanco, chaleco amarillo, lentes, tablet.',
  beto: 'Beto: muchacho de bodega, gorra azul, playera gris.',
  tono: 'Toño: chofer de camión, gorra verde, camisa de cuadros, barba.',
  paty: 'Paty: gerente de supermercado, pelo rojizo largo, lentes, blusa morada.',
  ramirez: 'Ing. Ramírez: jefe de mantenimiento, camisa blanca y corbata roja, lentes, canoso.',
  mari: 'Doña Mari: señora mayor con bolsa del mandado, lentes, pelo blanco.',
  kevin: 'Kevin: niño con mochila y gorra naranja.',
  pepe: 'Don Pepe: jardinero con sombrero de paja y overol verde, bigote.',
  lety: 'Maestra Lety: técnica de laboratorio con bata blanca y redecilla.',
  memo: 'Memo: técnico con casco rojo, chaleco amarillo y barba.',
};

function summary(def) {
  const { starter } = build(def);
  const equipment = starter.plant.filter((o) => !['label', 'image', 'cargo'].includes(o.type)).map((o) => {
    const addresses = Object.entries(o).filter(([k, v]) => v && (k === 'address' || /Address$/.test(k)) && /^(%[IQ]|[CT]\d)/.test(String(v))).map(([k, v]) => `${k.replace('Address', '') || 'dir'}=${v}`);
    return `- ${o.label} (${P.CATALOG[o.type]?.name || o.type}${addresses.length ? '; ' + addresses.join(', ') : ''})`;
  }).join('\n');
  const roles = Object.entries(def.roles || {}).map(([k, v]) => `- ${k}: ${v}`).join('\n');
  const steps = (def.supervisor.steps || []).map((s) => `- ${s.id}: ${s.title} — ${s.say}`).join('\n');
  const rules = (def.supervisor.rules || []).map((r) => `- ${r.id} (${r.severity}): ${Array.isArray(r.say) ? r.say[0] : r.say}`).join('\n') || '(ninguna)';
  const variants = Object.entries(def.variants || {}).map(([name, v]) => `- ${name} → ${v.expectShout ? 'El Supervisor grita «' + v.expectShout + '»' : 'El Supervisor no aprueba'}`).join('\n') || '(ninguna)';
  return { equipment, roles, steps, rules, variants };
}

const example = fs.readFileSync(path.join(__dirname, 'stories/p05.json'), 'utf8');
const format = fs.readFileSync(path.join(__dirname, 'FORMAT.md'), 'utf8').split('## story')[1] || '';
const header = `Eres guionista de historietas didácticas de automatización industrial para el simulador CodeGO Industrial (español de México, alumnos de bachillerato técnico). Trabajas en SOLO LECTURA: no edites archivos; entrega el resultado como UN ÚNICO bloque \`\`\`json con un arreglo de viñetas y nada más fuera del bloque.

La historieta se dibuja sola con arte real de la planta, un escenario en perspectiva, personajes y efectos; tú sólo decides QUÉ pasa en cada viñeta y escribes sus textos. Cuenta el DÍA A DÍA de la máquina: cómo se usa cada equipo, qué casi-accidente pasa si algo se hace mal y cuál es la meta. Tono coloquial, cercano y con humor de taller (como un maestro que cuenta una anécdota), claro para quien nunca ha visto la máquina. NADA de gore: los accidentes son casi-accidentes de caricatura (humo, chispas, derrames, sustos), siempre con la consecuencia real explicada en una frase.
PROHIBIDO en cualquier texto (título, texto, say, boom): hablar de programación. No uses las palabras: ladder, contacto(s), bobina(s), peldaño(s), programa/programar, código, instrucción, temporizador(es), contador(es), marca(s), flanco(s), set, reset, ton, tof, ctu, ctd, lógica. Habla de la máquina, de lo que se ve y de lo que hace la gente.

FORMATO (obligatorio, lo valida un programa):
${format}

Reparto disponible (usa las claves exactas en cast[].who):
${Object.entries(WHO).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
Gestos de la cara (cast[].mood): ${Illustration.MOODS.join(', ')}. Gestos del cuerpo (cast[].pose): ${Illustration.POSES.join(', ')}. Lados (cast[].side): left, right, center, front. Efectos (fx): ${Object.keys(Illustration.FX).join(', ')}. Peligros (peligro): quemado, derrame, seco, atasco, choque, caida, puerta, general.
Reglas de composición:
- Entre 6 y 8 viñetas. Orden: 1 «escena» (cam wide, el lugar y el problema, con el protagonista y quizá otro personaje), 1–2 «uso» (cómo se usa un mando o equipo clave: el protagonista junto a él, pose press o point; focus de 1 a 2 equipos), 1–2 «maquina» (cómo se comporta o quién manda sobre quién), 2 «peligro» (los errores típicos de esta práctica, con la causa real y su consecuencia) y la «meta» al final.
- focus: de 1 a 4 etiquetas EXACTAS de la lista de equipos (los equipos protagonistas; con pocos equipos la viñeta se ve más cerca). tag: de ellos, los 1–2 cuyas señales se etiquetan.
- at: id de un paso del guion (de la lista) para tomar la foto de la planta en ese momento; con «:press» al final (p. ej. «arranque:press») toma el instante en que se acciona el mando. Elige pasos donde el equipo del focus esté en el estado que cuentas.
- Si la viñeta debe mostrar un ESTADO EQUIVOCADO (por ejemplo dos luces contradictorias o un motor que sigue girando con la seta apretada), usa force: { on: ["%Q0.1"] } (direcciones que se muestran encendidas) y/o states: { ETIQUETA: { latched: true } } (sólo para equipos del focus). Si no hace falta, no los pongas.
- say: lo que dice un personaje (≤ 110 caracteres, con sabor); speaker: índice (0 = primero del cast) de quien lo dice si no es el primero.
- Los textos no repiten el título. text: de 60 a 360 caracteres, 2–3 frases: qué pasa, por qué importa y, en peligros, el daño real. Nada de instrucciones de cómo programar.
- El protagonista de esta práctica es el primero del reparto sugerido; úsalo en casi todas las viñetas y suma otros personajes cuando tenga sentido (el Supervisor «sup» comenta, los demás reaccionan).`;

for (const id of ids) {
  const n = String(id).padStart(2, '0'), def = loadPractice(id), s = summary(def), target = path.join(__dirname, 'stories', `p${n}.json`);
  if (fs.existsSync(target) && !args.force) { console.log(`P${n} ya tiene historieta (usa --force para rehacerla)`); continue; }
  const world = def.world;
  const spec = `PRÁCTICA ${id}: «${def.title}» (nivel ${def.level}).
Escenario: ${def.scenario}
Objetivo: ${def.objective}
Metas:
${def.goals.map((g) => `- ${g}`).join('\n')}
Mundo de la historieta: escenario «${world.set}», hora «${world.time}», protagonista «${world.hero}» (${WHO[world.hero]}).
Equipos de la planta (usa estas etiquetas exactas):
${s.equipment}
Función de cada señal:
${s.roles}
Pasos del guion de prueba (ids para el campo «at»):
${s.steps}
Vigilancia propia (desperdicios y riesgos de esta práctica):
${s.rules}
Errores típicos (programas saboteados) que ilustran los peligros:
${s.variants}

Ejemplo del formato y del tono (práctica 5, «Torreta de estado de una máquina»):
\`\`\`json
${example.trim()}
\`\`\``;
  let prompt = `${header}\n\n${spec}\n\nEntrega ahora la historieta de esta práctica como un arreglo JSON.`;
  let problems = [];
  for (let round = 1; round <= rounds; round++) {
    const m = round === rounds ? finalModel : model;
    const run = ask(prompt, { model: m, name: `story${n}.r${round}`, minutes: 10 });
    const raw = codeOf(run.text, ['json', '']);
    let story = null;
    try { story = JSON.parse(raw); } catch (e) { problems = [`La respuesta no es JSON válido: ${String(e.message).slice(0, 200)}`]; }
    if (story) {
      if (!Array.isArray(story)) problems = ['La respuesta debe ser un arreglo de viñetas.'];
      else { problems = checkStory({ ...def, story }); if (!problems.length) fs.writeFileSync(target, JSON.stringify(story, null, 2) + '\n'); else fs.writeFileSync(path.join(repo, 'tmp/gemini', `story${n}.draft.json`), JSON.stringify(story, null, 2) + '\n'); }
    }
    console.log(`P${n} historieta ronda ${round} (${m}): ${problems.length ? problems.length + ' problemas' : 'OK'} · ${run.seconds}s`);
    if (!problems.length) break;
    prompt = `${header}\n\n${spec}\n\nCorrige tu historieta anterior. Esta es tu respuesta previa:\n\`\`\`json\n${raw}\n\`\`\`\n\nProblemas del validador (corrígelos TODOS; conserva lo que estaba bien):\n${problems.map((p) => `- ${p}`).join('\n')}\n\nEntrega el arreglo JSON completo y corregido.`;
  }
  if (problems.length) console.log(`P${n} PENDIENTE:\n` + problems.slice(0, 8).join('\n')); else console.log(`P${n} OK`);
}
