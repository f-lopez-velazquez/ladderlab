/* Une los lotes de scripts/lessons/batches/*.js en public/component-lessons.js (archivo generado: no editar a mano). */
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, 'batches');
const parts = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort().map((f) => `  /* ── ${f} ── */\n` + fs.readFileSync(path.join(dir, f), 'utf8').split('\n').map((l) => (l ? '  ' + l : l)).join('\n'));
const out = `/* Lecciones de la ayuda «i» (una por componente de planta y por instrucción Ladder). ARCHIVO GENERADO por scripts/lessons/build.cjs
   desde scripts/lessons/batches/*.js. Datos puros: sin código ejecutable propio, sin DOM. Formato: scripts/lessons/FORMAT.md. */
(function (root) {
  'use strict';
  const plant = {}, ladder = {};
${parts.join('\n')}
  root.ComponentLessons = { plant, ladder };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ComponentLessons;
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
fs.writeFileSync(path.join(__dirname, '../../public/component-lessons.js'), out);
console.log('component-lessons.js generado con', parts.length, 'lotes');
