/* Exporta el programa de referencia PRIVADO de una práctica para probarlo en el navegador (nunca va a public/).
   Uso: node export-reference.cjs NN salida.ladder [variante]  (con variante exporta el programa saboteado de esa variante) */
const fs = require('node:fs'), path = require('node:path');
const { build } = require('./runner.cjs');
const n = String(process.argv[2] || '01').padStart(2, '0');
const def = require('./load.cjs').loadPractice(n);
const variant = process.argv[4];
const { full } = variant ? build({ ...def, variants: { [variant]: def.variants[variant].program } }, variant) : build(def);
full.nombre = `P${n} · ${variant ? 'variante ' + variant : 'referencia privada'}`;
fs.writeFileSync(process.argv[3] || `tmp/ref-p${n}.ladder`, JSON.stringify(full));
console.log('referencia exportada:', process.argv[3] || `tmp/ref-p${n}.ladder`);
