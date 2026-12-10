"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const Project = require("../public/project.js");
const Diagnostics = require("../public/diagnostics.js");
const { LadderEngine } = require("../public/ladder-engine.js");

const graph = (timerType, coilType = "bobina") => ({
  version: "4.0.0",
  nombre: "Semántica 5.0.1",
  board: "uno",
  tablaMapeo: {
    "%I0.0": { nombre: "MANDO", pin: null },
    "%Q0.0": { nombre: "SALIDA", pin: null },
    "T1.0": { nombre: "TIEMPO", pin: null },
  },
  plant: [],
  rungs: [
    {
      id: "r",
      freeLayout: true,
      elementos: [
        { id: "in", tipo: "contacto_no", direccion: "%I0.0", x: 100, y: 100 },
        { id: "timer", tipo: timerType, direccion: "T1.0", presetMs: 100, x: 300, y: 100 },
        { id: "coil", tipo: coilType, direccion: "%Q0.0", x: 500, y: 100 },
      ],
      ramaParalela: [],
      connections: [
        { from: "L", to: "in" },
        { from: "in", to: "timer" },
        { from: "timer", to: "coil" },
        { from: "coil", to: "R" },
      ],
    },
  ],
});

function run(project) {
  const engine = new LadderEngine();
  engine.rungs = project.rungs;
  engine.tablaMapeo = project.tablaMapeo;
  engine.detener();
  return engine;
}

test("T0.0 se migra a T1.0 y nunca permanece como referencia visible", () => {
  const source = graph("temporizador_ton");
  source.tablaMapeo["T0.0"] = source.tablaMapeo["T1.0"];
  delete source.tablaMapeo["T1.0"];
  source.rungs[0].elementos[1].direccion = "T0.0";
  const project = Project.normalizeProject(source);
  assert.equal(project.rungs[0].elementos[1].direccion, "T1.0");
  assert.ok(project.tablaMapeo["T1.0"]);
  assert.equal(project.tablaMapeo["T0.0"], undefined);
});

test("TON, TOF y TP apagan una bobina normal según su naturaleza", () => {
  for (const type of ["temporizador_ton", "temporizador_tof", "temporizador_tp"]) {
    const project = Project.normalizeProject(graph(type));
    const engine = run(project);
    engine.forzarEntrada("%I0.0", true);
    engine.ejecutarCiclo(0);
    engine.ejecutarCiclo(110);
    if (type === "temporizador_ton") assert.equal(engine.leerValor("%Q0.0"), true);
    if (type === "temporizador_tof") assert.equal(engine.leerValor("%Q0.0"), true);
    if (type === "temporizador_tp") assert.equal(engine.leerValor("%Q0.0"), false);
    engine.forzarEntrada("%I0.0", false);
    engine.ejecutarCiclo(120);
    engine.ejecutarCiclo(230);
    assert.equal(engine.leerValor("T1.0"), false, `${type}: Q del timer`);
    assert.equal(engine.leerValor("%Q0.0"), false, `${type}: bobina normal`);
  }
});

test("SET conserva la salida sin fingir flujo y el diagnóstico exige intención", () => {
  const project = Project.normalizeProject(graph("temporizador_tof", "bobina_set"));
  const warning = Diagnostics.validate(project, false).find((issue) =>
    issue.message.includes("usa SET después de T1.0"),
  );
  assert.ok(warning);
  assert.match(warning.solution, /Bobina normal|RESET/);

  const engine = run(project);
  engine.forzarEntrada("%I0.0", true);
  engine.ejecutarCiclo(0);
  assert.equal(engine.leerValor("%Q0.0"), true);
  engine.forzarEntrada("%I0.0", false);
  engine.ejecutarCiclo(10);
  engine.ejecutarCiclo(120);
  assert.equal(engine.leerValor("T1.0"), false);
  assert.equal(engine.leerValor("%Q0.0"), true, "SET es retentiva por definición");
  const set = project.rungs[0].elementos[2];
  assert.equal(engine.inputTrace[set.id], false, "la bobina ya no recibe flujo");
  assert.equal(engine.trace[set.id], false, "el cable derecho no finge flujo del timer");
  engine.aplicarSalida({ tipo: "bobina_reset", direccion: "%Q0.0" }, true);
  assert.equal(engine.leerValor("%Q0.0"), false);
});
