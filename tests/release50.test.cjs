"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const Project = require("../public/project.js");
const Diagnostics = require("../public/diagnostics.js");
const Arduino = require("../public/arduino-export.js");
const { LadderEngine } = require("../public/ladder-engine.js");
const Plant = require("../public/plant-engine.js");

const base = (rungs, tablaMapeo = {}) => ({
  version: "4.0.0",
  nombre: "Verificación 5.0",
  board: "uno",
  tablaMapeo,
  rungs,
  plant: [],
});

test("5.0 admite 64 contadores C0–C63 en esquema, motor y firmware compacto", () => {
  assert.equal(Project.MAX_COUNTERS, 64);
  assert.equal(Project.addressOK("C0"), true);
  assert.equal(Project.addressOK("C63"), true);
  assert.equal(Project.addressOK("C64"), false);
  const engine = new LadderEngine();
  assert.equal(Object.keys(engine.contadores).length, 64);
  const project = Project.normalizeProject(
    base([
      {
        id: "writer",
        elementos: [
          { id: "in", tipo: "contacto_no", direccion: "%I0.0" },
          {
            id: "count",
            tipo: "contador_ctu",
            direccion: "C63",
            presetCount: 2,
          },
        ],
        ramaParalela: [],
      },
      {
        id: "reader",
        elementos: [
          { id: "done", tipo: "contacto_no", direccion: "C63" },
          { id: "out", tipo: "bobina", direccion: "%Q0.0" },
        ],
        ramaParalela: [],
      },
    ]),
  );
  assert.deepEqual(
    Diagnostics.validate(project, false).filter((issue) => issue.level === "error"),
    [],
  );
  const report = Arduino.analyze(project);
  assert.equal(report.counterCount, 1);
  assert.equal(report.allocatedCounters, 1);
  const firmware = Arduino.generate(project);
  assert.match(firmware, /Counter counters\[1\]/);
  assert.match(firmware, /runCounter\(0, false/);
  assert.doesNotMatch(firmware, /counters\[63\]/);
});

test("Planta comparte el límite de 500 objetos y admite referencias C63", () => {
  assert.equal(Plant.MAX_PLANT_OBJECTS, 500);
  const objects = Array.from({ length: Plant.MAX_PLANT_OBJECTS }, (_, index) =>
    Plant.create("lamp", {
      id: `lamp-${index}`,
      address: index === 0 ? "C63" : "%Q0.0",
    }),
  );
  const normalized = Plant.normalize(objects);
  assert.equal(normalized.length, Plant.MAX_PLANT_OBJECTS);
  assert.equal(normalized[0].address, "C63");
  assert.throws(
    () => Plant.normalize([...objects, Plant.create("lamp")]),
    /hasta 500 objetos/,
  );
});

test("TON, TOF y TP se apagan y se rearman durante ciclos repetidos", () => {
  const cases = [
    {
      type: "temporizador_ton",
      expected: [false, false, true, false, false, false, true, false, false],
    },
    {
      type: "temporizador_tof",
      expected: [false, true, true, true, false, true, true, true, false],
    },
    {
      type: "temporizador_tp",
      expected: [false, true, false, false, false, true, false, false, false],
    },
  ];
  const samples = [
    [0, false],
    [10, true],
    [110, true],
    [120, false],
    [220, false],
    [230, true],
    [330, true],
    [340, false],
    [440, false],
  ];
  for (const { type, expected } of cases) {
    const engine = new LadderEngine();
    const timer = { tipo: type, direccion: "T8.7", presetMs: 100 };
    const actual = samples.map(([now, input]) => {
      engine.aplicarSalida(timer, input, now);
      return engine.leerValor("T8.7");
    });
    assert.deepEqual(actual, expected, type);
  }
});

test("CTU y CTD C63 cuentan por flanco, respetan reset y repiten el ciclo", () => {
  for (const type of ["contador_ctu", "contador_ctd"]) {
    const engine = new LadderEngine();
    const counter = {
      tipo: type,
      direccion: "C63",
      presetCount: 2,
      resetAddress: "%I0.1",
    };
    const pulse = () => {
      engine.aplicarSalida(counter, false);
      engine.aplicarSalida(counter, true);
    };
    pulse();
    assert.equal(engine.leerValor("C63"), false);
    pulse();
    assert.equal(engine.leerValor("C63"), true);
    engine.forzarEntrada("%I0.1", true);
    engine.aplicarSalida(counter, true);
    assert.equal(engine.leerValor("C63"), false);
    engine.forzarEntrada("%I0.1", false);
    engine.aplicarSalida(counter, false);
    pulse();
    pulse();
    assert.equal(engine.leerValor("C63"), true);
  }
});

test("una referencia comparte nombre entre contactos y bobina; alias ambiguos se explican", () => {
  const valid = Project.normalizeProject(
    base(
      [
        {
          id: "write",
          elementos: [
            { id: "input", tipo: "contacto_no", direccion: "%I0.0" },
            { id: "memory", tipo: "bobina", direccion: "%M0.0" },
          ],
          ramaParalela: [],
        },
        {
          id: "read",
          elementos: [
            { id: "memory-contact", tipo: "contacto_no", direccion: "%M0.0" },
            { id: "output", tipo: "bobina", direccion: "%Q0.0" },
          ],
          ramaParalela: [],
        },
      ],
      {
        "%I0.0": { nombre: "ORDEN", pin: null },
        "%M0.0": { nombre: "CICLO", pin: null },
        "%Q0.0": { nombre: "PILOTO", pin: null },
      },
    ),
  );
  assert.equal(
    valid.rungs.flatMap((rung) => rung.elementos).filter((e) => e.direccion === "%M0.0").every((e) => e.tag === "CICLO"),
    true,
  );
  assert.throws(
    () =>
      Project.normalizeProject(
        base([], {
          T0: { nombre: "ANTIGUO", pin: null },
          "T1.0": { nombre: "NUEVO", pin: null },
        }),
      ),
    /misma referencia T1\.0/,
  );
});

test("SET y RESET repetidos son válidos; mezclar bobina normal se avisa", () => {
  const project = Project.normalizeProject(
    base([
      {
        id: "set",
        elementos: [
          { id: "a", tipo: "contacto_no", direccion: "%I0.0" },
          { id: "s", tipo: "bobina_set", direccion: "%M0.0" },
        ],
        ramaParalela: [],
      },
      {
        id: "reset",
        elementos: [
          { id: "b", tipo: "contacto_no", direccion: "%I0.1" },
          { id: "r", tipo: "bobina_reset", direccion: "%M0.0" },
        ],
        ramaParalela: [],
      },
    ]),
  );
  assert.equal(
    Diagnostics.validate(project, false).some((issue) => issue.message.includes("bobina")),
    false,
  );
  project.rungs.push({
    id: "duplicate",
    elementos: [{ id: "normal", tipo: "bobina", direccion: "%M0.0" }],
    ramaParalela: [],
  });
  assert.equal(
    Diagnostics.validate(project, false).some((issue) => issue.message.includes("más de una bobina escritora")),
    true,
  );
});
