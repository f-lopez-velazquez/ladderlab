/* Ayuda para delegar redacción a Gemini con `agy-ask` (cuota del plan Google AI Pro; nunca API de pago).
   agy-ask no escribe archivos: su respuesta sale por stdout; aquí se guarda en tmp/gemini y NO se imprime, para no gastar contexto de Claude. */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const repo = path.resolve(__dirname, '../..');
const logDir = path.join(repo, 'tmp/gemini');
fs.mkdirSync(logDir, { recursive: true });

function ask(prompt, { model = 'gemini-3.8-flash-medium', minutes = 10, name = 'ask' } = {}) {
  const started = Date.now();
  const r = spawnSync('agy-ask', ['-m', model, '-t', String(minutes), '-C', repo], { input: prompt, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: (minutes + 1) * 60000 });
  fs.writeFileSync(path.join(logDir, `${name}.prompt.txt`), prompt);
  fs.writeFileSync(path.join(logDir, `${name}.answer.md`), r.stdout || '');
  fs.writeFileSync(path.join(logDir, `${name}.stderr.txt`), r.stderr || '');
  return { text: r.stdout || '', stderr: r.stderr || '', status: r.status, seconds: Math.round((Date.now() - started) / 1000) };
}
// Devuelve el bloque de código más largo de la respuesta (```js / ```javascript / ```), o el texto completo si no hay bloques.
function codeOf(text, langs = ['js', 'javascript', 'json', 'cjs', '']) {
  const blocks = [...text.matchAll(/```([a-z]*)\n([\s\S]*?)```/g)].filter((m) => langs.includes(m[1]));
  if (!blocks.length) return text.trim();
  return blocks.map((m) => m[2]).sort((a, b) => b.length - a.length)[0].trim() + '\n';
}
module.exports = { ask, codeOf, repo, logDir };
