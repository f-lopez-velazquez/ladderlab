/* Corre una práctica con los motores reales como lo haría el alumno guiado por El Supervisor: el programa de referencia (privado)
   gobierna la planta, un «alumno» ejecuta cada acto del guion y se registran eventos, cuadros y gritos. Sólo pruebas y grabación. */
const { LadderEngine } = require('../../public/ladder-engine');
const P = require('../../public/plant-engine');
const Sup = require('../../public/supervisor');
const { Scene, Ladder } = require('./kit.cjs');

// Construye planta de inicio (sin Ladder) y proyecto resuelto con un programa (referencia o variante saboteada).
function build(def, variant) {
  const scene = Scene(def.title);
  def.scene(scene);
  const starter = scene.project();
  const L = Ladder(starter);
  const v = variant ? def.variants?.[variant] : null, program = variant ? (typeof v === 'function' ? v : v?.program) : def.reference;
  if (!program) throw new Error(`P${def.id}: no existe ${variant || 'reference'}`);
  program(L);
  return { starter, full: L.build(), rules: L.log };
}

const ACT_KEYS = ['press', 'release', 'toggle', 'toggleOff', 'hold'];
const actOf = (step) => step.act?.all ? 'all' : ACT_KEYS.find((k) => step.act?.[k] !== undefined);
// Un acto compuesto se reparte en actos simples con su retraso propio.
const flat = (act, base = 0) => act.all ? act.all.flatMap((a) => flat(a, base + (a.after || 0))) : [{ act, at: base }];

function simulate(project, spec, opts = {}) {
  const dt = opts.dt || 0.02, maxTime = opts.maxTime || 240, human = opts.human ?? 0.9;
  const engine = new LadderEngine();
  engine.detener();
  engine.rungs = project.rungs;
  engine.tablaMapeo = project.tablaMapeo;
  const model = new P.PlantEngine(project.plant);
  const plant = model.objects;
  const brain = Sup.create(spec, { plant: () => model.objects, state: (id) => model.state(id), read: (a) => engine.leerValor(a) });
  const events = [], cues = [], frames = [];
  let now = 0, pending = [], release = [], step = null, nextFrame = 0;
  const log = { shouts: [], steps: [], approved: null };
  const find = (ref) => brain.find(ref);
  const scan = () => {
    for (const [a, v] of Object.entries(model.inputs())) engine.forzarEntrada(a, v);
    engine.ejecutarCiclo(Math.round(now * 1000));
    model.tick(dt, (a) => engine.leerValor(a));
  };
  scan();
  const sample = () => {
    if (!opts.frames) return;
    frames.push(opts.frames(model, engine, now));
  };
  let phaseDone = false;
  while (now < maxTime && !phaseDone) {
    // Mandos programados del alumno
    for (const job of pending.filter((j) => now >= j.at)) {
      Sup.perform(model, plant, job.act);
      cues.push({ at: now, kind: 'act', act: job.act, step: job.step });
      if (job.act.press !== undefined) release.push({ at: now + 0.2, act: job.act });
      if (job.act.hold !== undefined) release.push({ at: now + (job.act.s || 2) + 0.3, act: { press: job.act.hold } });
      pending = pending.filter((j) => j !== job);
    }
    for (const job of release.filter((j) => now >= j.at)) {
      Sup.releaseAfter(model, plant, job.act);
      cues.push({ at: now, kind: 'release', act: job.act });
      release = release.filter((j) => j !== job);
    }
    now += dt;
    scan();
    for (const e of brain.tick(dt)) {
      events.push({ ...e, at: now });
      if (e.type === 'step') {
        step = steps(spec)[e.index];
        log.steps.push({ id: e.id, at: now });
        cues.push({ at: now, kind: 'instruct', step: e.index, event: e });
        if (actOf(step)) pending = flat(step.act).filter((j) => !j.act.none && j.act.wait === undefined).map((j) => ({ at: now + human + j.at, act: j.act, step: e.index }));
      }
      if (e.type === 'ok') cues.push({ at: now, kind: 'ok', event: e });
      if (e.type === 'shout') { log.shouts.push(e); cues.push({ at: now, kind: 'shout', event: e }); }
      if (e.type === 'fail') cues.push({ at: now, kind: 'fail', event: e });
      if (e.type === 'approved') { log.approved = e; phaseDone = true; }
    }
    if (opts.frames && now >= nextFrame) { sample(); nextFrame += opts.frameEvery || 0.1; }
    opts.onTick?.(now, model, engine, brain);
  }
  return { approved: log.approved?.ok === true, final: log.approved, shouts: log.shouts, events, cues, frames, duration: now, model, engine, brain, project };
}
const steps = (spec) => spec.steps || [];

module.exports = { build, simulate, actOf };
