/* Carga una práctica con todo lo que la acompaña: su módulo (`practices/pNN.cjs`), el mundo de su historieta (`worlds.cjs`, o el `world` de la
   práctica), su historieta (`stories/pNN.json`, o el `story` de la práctica) y las pruebas extra de su revisión (`reviews/pNN.json`, que genera
   `harden.cjs`). Así los textos largos de la historieta y las pruebas a fondo viven aparte del módulo de la práctica. */
const fs = require('node:fs'), path = require('node:path');
const dir = __dirname;
const worlds = require('./worlds.cjs');

// Mezcla las pruebas extra en el guion de El Supervisor: pasos (antes de un paso, al inicio o al final) y vigilancia propia.
// Los pasos originales quedan en «Prueba guiada» (el último, el cierre, en «Cierre»); los nuevos forman fases propias.
function mergeReview(spec, review) {
  if (!review?.extra?.length) return spec;
  const steps = spec.steps.map((s, i) => ({ ...s, phase: s.phase || (i === spec.steps.length - 1 ? 'Cierre' : 'Prueba guiada') }));
  const rules = [...(spec.rules || [])];
  for (const g of review.extra) {
    const at = g.before === 'start' ? 0 : g.before === 'end' ? steps.length : Math.max(0, steps.findIndex((s) => s.id === g.before));
    const phase = g.phase || (g.before === 'start' ? 'Comprobación previa' : 'Pruebas a fondo');
    steps.splice(at, 0, ...g.steps.map((s) => {
      const say = s.say && s.say.length > 140 ? s.say.replace(/el paro de emergencia /g, '').slice(0, 140) : s.say;
      return { ...s, within: s.within !== undefined ? s.within : 3, say, phase: s.phase || phase };
    }));
    rules.push(...(g.rules || []));
  }
  return { ...spec, steps, rules };
}

// PRACTICE_DIR permite validar borradores (scripts/course/drafts) sin mezclarlos con las prácticas publicadas.
const practicesDir = () => (process.env.PRACTICE_DIR ? path.resolve(process.env.PRACTICE_DIR) : path.join(dir, 'practices'));
function loadPractice(n, { review = true } = {}) {
  const id = String(n).padStart(2, '0'), file = path.join(practicesDir(), `p${id}.cjs`);
  const def = { ...require(file) };
  def.world ||= worlds[Number(n)];
  const story = path.join(dir, 'stories', `p${id}.json`);
  if (!def.story && fs.existsSync(story)) def.story = JSON.parse(fs.readFileSync(story, 'utf8'));
  const extra = path.join(dir, 'reviews', `p${id}.json`);
  if (review && fs.existsSync(extra)) def.supervisor = mergeReview(def.supervisor, JSON.parse(fs.readFileSync(extra, 'utf8')));
  return def;
}
const ids = () => fs.readdirSync(practicesDir()).filter((f) => /^p\d+\.cjs$/.test(f)).sort().map((f) => Number(f.slice(1, -4)));
const loadAll = () => ids().map((n) => loadPractice(n));

module.exports = { loadPractice, loadAll, ids, mergeReview };
