const { test } = require("node:test");
const assert = require("node:assert/strict");
const { LadderEngine } = require("../public/ladder-engine");
const { normalizeProject, validateMapping } = require("../public/project");
const { FirmataSession } = require("../public/firmata");
const LadderArduino = require("../public/arduino-export");
const LadderDiagnostics = require("../public/diagnostics");
const example = () => ({
  version: "3.0.0",
  board: "uno",
  nombre: "Ensayo",
  ...JSON.parse(new LadderEngine().exportarJSON()),
});

test("arranque, enclavamiento y paro conservan la lógica de la rama", () => {
  const e = new LadderEngine();
  e.ejecutarCiclo();
  assert.equal(e.leerValor("%Q0.0"), false);
  e.forzarEntrada("%I0.0", true);
  e.ejecutarCiclo();
  assert.equal(e.leerValor("%Q0.0"), true);
  assert.equal(e.leerValor("%Q0.1"), true);
  e.forzarEntrada("%I0.0", false);
  e.ejecutarCiclo();
  assert.equal(e.leerValor("%Q0.0"), true);
  e.forzarEntrada("%I0.1", true);
  e.ejecutarCiclo();
  assert.equal(e.leerValor("%Q0.0"), false);
  assert.equal(e.leerValor("%Q0.1"), false);
});
test("todos los contactos de una rama paralela deben conducir", () => {
  const e = new LadderEngine();
  e.rungs[0].ramaParalela = [
    { tipo: "contacto_no", direccion: "%I0.2" },
    { tipo: "contacto_nc", direccion: "%I0.3" },
  ];
  e.forzarEntrada("%I0.2", true);
  e.forzarEntrada("%I0.3", true);
  e.ejecutarCiclo();
  assert.equal(e.leerValor("%Q0.0"), false);
  e.forzarEntrada("%I0.3", false);
  e.ejecutarCiclo();
  assert.equal(e.leerValor("%Q0.0"), true);
});
test("una bobina sola conduce y STOP borra todas las salidas, memorias y timers", () => {
  const e = new LadderEngine();
  e.rungs = [
    { elementos: [{ tipo: "bobina", direccion: "%Q7.7" }], ramaParalela: [] },
  ];
  e.ejecutarCiclo();
  assert.equal(e.leerValor("%Q7.7"), true);
  e.escribirValor("%M7.7", true);
  e.temporizadores["T1.0"].completado = true;
  e.detener();
  assert.equal(e.leerValor("%Q7.7"), false);
  assert.equal(e.leerValor("%M7.7"), false);
  assert.equal(e.leerValor("T0"), false);
});
test("TON usa el preset, reinicia y completa en el ciclo correcto", () => {
  const e = new LadderEngine(),
    timer = { tipo: "temporizador_ton", direccion: "T1.0", presetMs: 100 };
  e.aplicarSalida(timer, true, 1000);
  e.aplicarSalida(timer, true, 1099);
  assert.equal(e.leerValor("T0"), false);
  e.aplicarSalida(timer, true, 1100);
  assert.equal(e.leerValor("T0"), true);
  e.aplicarSalida(timer, false, 1101);
  assert.equal(e.leerValor("T0"), false);
  assert.equal(e.temporizadores["T1.0"].acumuladoMs, 0);
});
test("TOF retarda la desconexión y se rearma al recuperar entrada", () => {
  const e = new LadderEngine(),
    timer = { tipo: "temporizador_tof", direccion: "T1.1", presetMs: 100 };
  e.aplicarSalida(timer, true, 1000);
  assert.equal(e.leerValor("T1"), true);
  e.aplicarSalida(timer, false, 1100);
  e.aplicarSalida(timer, false, 1199);
  assert.equal(e.leerValor("T1"), true);
  e.aplicarSalida(timer, false, 1200);
  assert.equal(e.leerValor("T1"), false);
  e.aplicarSalida(timer, true, 1250);
  assert.equal(e.leerValor("T1"), true);
});
test("admite y ejecuta 64 temporizadores independientes T1.0–T8.7", () => {
  const e = new LadderEngine(),
    timer = { tipo: "temporizador_ton", direccion: "T8.7", presetMs: 25 };
  assert.equal(Object.keys(e.temporizadores).length, 64);
  e.aplicarSalida(timer, true, 100);
  e.aplicarSalida(timer, true, 125);
  assert.equal(e.leerValor("T8.7"), true);
  const project = example();
  project.rungs = [
    {
      elementos: [timer],
      ramaParalela: [],
    },
  ];
  assert.equal(normalizeProject(project).rungs[0].elementos[0].direccion, "T8.7");
  assert.match(LadderArduino.generate(project), /Timer timers\[1\]/);
  assert.match(LadderArduino.generate(project), /runTimer\(0,/);
  assert.equal(LadderArduino.analyze(project).timerCount, 1);
  project.rungs[0].elementos[0].direccion = "T9.0";
  assert.throws(() => normalizeProject(project), /dirección Ladder/);
});
test("firmware autónomo reserva RAM sólo para timers usados", () => {
  const project = example();
  project.rungs = [
    {
      elementos: [
        { tipo: "temporizador_ton", direccion: "T1.0", presetMs: 100 },
        { tipo: "temporizador_tp", direccion: "T8.7", presetMs: 200 },
      ],
      ramaParalela: [],
    },
  ];
  const code = LadderArduino.generate(project),
    report = LadderArduino.analyze(project);
  assert.match(code, /Timer timers\[2\]/);
  assert.match(code, /runTimer\(0,/);
  assert.match(code, /runTimer\(1,/);
  assert.doesNotMatch(code, /Timer timers\[64\]/);
  assert.deepEqual(report.timers, ["T1.0", "T8.7"]);
  assert.equal(report.allocatedTimers, 2);
  assert.ok(report.staticBytes >= 384 && report.staticBytes < 600);
});
test("migra timers antiguos y permite reutilizar su salida en varios contactos", () => {
  const project = example();
  project.rungs = [
    {
      id: "timer",
      elementos: [
        { id: "in", tipo: "contacto_no", direccion: "%I0.0" },
        { id: "timer-block", tipo: "temporizador_ton", direccion: "T0", presetMs: 100 },
      ],
      ramaParalela: [],
    },
    {
      id: "reader-a",
      elementos: [
        { id: "ta", tipo: "contacto_no", direccion: "T0" },
        { id: "qa", tipo: "bobina", direccion: "%Q0.0" },
      ],
      ramaParalela: [],
    },
    {
      id: "reader-b",
      elementos: [
        { id: "tb", tipo: "contacto_nc", direccion: "T1.0" },
        { id: "qb", tipo: "bobina", direccion: "%Q0.1" },
      ],
      ramaParalela: [],
    },
  ];
  const restored = normalizeProject(project);
  assert.deepEqual(
    restored.rungs.flatMap((r) => r.elementos).filter((e) => e.direccion.startsWith("T")).map((e) => e.direccion),
    ["T1.0", "T1.0", "T1.0"],
  );
  assert.deepEqual(
    LadderDiagnostics.validate(restored).filter((issue) => issue.level === "error"),
    [],
  );
});
test("explica con precisión bloques temporizadores faltantes y duplicados", () => {
  const missing = example();
  missing.rungs = [
    {
      id: "reader",
      elementos: [
        { id: "contact", tipo: "contacto_no", direccion: "T1.0" },
        { id: "coil", tipo: "bobina", direccion: "%Q0.0" },
      ],
      ramaParalela: [],
    },
  ];
  assert.match(
    LadderDiagnostics.validate(missing).find((issue) => issue.level === "error").message,
    /falta su bloque TON\/TOF\/TP.*una sola vez.*reutiliza su contacto/,
  );

  const duplicate = example();
  duplicate.rungs = [
    {
      id: "timer-a",
      elementos: [
        { id: "a", tipo: "temporizador_ton", direccion: "T1.0", presetMs: 100 },
      ],
      ramaParalela: [],
    },
    {
      id: "timer-b",
      elementos: [
        { id: "b", tipo: "temporizador_tof", direccion: "T1.0", presetMs: 200 },
      ],
      ramaParalela: [],
    },
  ];
  assert.match(
    LadderDiagnostics.validate(duplicate).find((issue) =>
      issue.message.includes("dos bloques temporizadores"),
    ).message,
    /Conserva un solo bloque.*reutiliza T1\.0.*contactos NA\/NC/,
  );
});
test("SET retiene su estado hasta RESET", () => {
  const e = new LadderEngine();
  e.aplicarSalida({ tipo: "bobina_set", direccion: "%M0.0" }, true);
  e.aplicarSalida({ tipo: "bobina_set", direccion: "%M0.0" }, false);
  assert.equal(e.leerValor("%M0.0"), true);
  e.aplicarSalida({ tipo: "bobina_reset", direccion: "%M0.0" }, true);
  assert.equal(e.leerValor("%M0.0"), false);
});
test("el proyecto completo conserva placa, mapeo, planta y temporizadores al reabrir", () => {
  const p = example();
  p.board = "mega";
  p.tablaMapeo["%Q0.0"].pin = 53;
  p.plant = [{ type: "motor", address: "%Q0.0", label: "Motor", x: 44, y: 83 }];
  const restored = normalizeProject(JSON.parse(JSON.stringify(p)));
  assert.equal(restored.board, "mega");
  assert.equal(restored.tablaMapeo["%Q0.0"].pin, 53);
  assert.equal(restored.plant[0].x, 44);
  assert.equal(restored.rungs.length, 2);
});
test("migra el formato ramas/tablaSimbolos documentado en v2", () => {
  const p = example();
  p.tablaSimbolos = p.tablaMapeo;
  delete p.tablaMapeo;
  p.rungs = p.rungs.map((r) => ({ ramas: [r.elementos, r.ramaParalela] }));
  const restored = normalizeProject(p);
  assert.equal(restored.rungs[0].ramaParalela.length, 1);
  assert.equal(restored.tablaMapeo["%I0.0"].pin, 2);
});
test("rechaza versiones desconocidas y archivos sin AST sin modificar el motor", () => {
  assert.throws(
    () => normalizeProject({ version: "99", rungs: [] }),
    /Versión/,
  );
  assert.throws(() => normalizeProject({}), /peldaños/);
  const e = new LadderEngine(),
    previous = e.exportarJSON();
  const original = console.error;
  console.error = () => {};
  try {
    assert.equal(e.cargarJSON('{"rungs":[{}]}'), false);
  } finally {
    console.error = original;
  }
  assert.equal(e.exportarJSON(), previous);
});
test("validación de pines rechaza duplicados, puerto serie, pin fuera de rango y memorias físicas", () => {
  assert.throws(
    () =>
      validateMapping(
        { "%I0.0": { nombre: "A", pin: 2 }, "%Q0.0": { nombre: "B", pin: 2 } },
        "uno",
      ),
    /más de una/,
  );
  for (const pin of [0, 1, 20, -1, 2.5])
    assert.throws(() =>
      validateMapping({ "%Q0.0": { nombre: "A", pin } }, "uno"),
    );
  assert.throws(
    () => validateMapping({ "%M0.0": { nombre: "A", pin: 2 } }, "uno"),
    /interna/,
  );
  validateMapping({ "%Q0.0": { nombre: "A", pin: 53 } }, "mega");
});
test("rechaza bobinas en entradas, salidas intermedias y ramas con efectos", () => {
  for (const elements of [
    [{ tipo: "bobina", direccion: "%I0.0" }],
    [
      { tipo: "bobina", direccion: "%Q0.0" },
      { tipo: "contacto_no", direccion: "%I0.0" },
    ],
  ])
    assert.throws(() =>
      normalizeProject({ ...example(), rungs: [{ elementos: elements }] }),
    );
  const p = example();
  p.rungs[0].ramaParalela = [{ tipo: "bobina", direccion: "%Q0.0" }];
  assert.throws(() => normalizeProject(p), /solo admite/);
});
test("Firmata reconstruye mensajes fragmentados y no interpreta sysex como entradas", () => {
  const writes = [],
    inputs = [],
    f = new FirmataSession(
      (b) => writes.push(b),
      (a, v) => inputs.push([a, v]),
    );
  f.configure({
    "%I0.0": { pin: 2, wiring: "external-high" },
    "%I0.1": { pin: 3, wiring: "external-high" },
  });
  f.receive([0x90, 4]);
  assert.equal(inputs.length, 0);
  f.receive([0]);
  assert.deepEqual(inputs, [
    ["%I0.0", true],
    ["%I0.1", false],
  ]);
  f.receive([0xf0, 0x90, 0, 0, 0xf7]);
  assert.equal(inputs.length, 2);
});
test("Firmata confirma versión antes de listo, una sola vez", () => {
  let ready = 0;
  const f = new FirmataSession(
    () => {},
    () => {},
    () => ready++,
  );
  f.receive([0x90, 4, 0]);
  assert.equal(ready, 0);
  f.receive([0xf9, 2]);
  assert.equal(ready, 0);
  f.receive([5, 0xf9, 2, 5]);
  assert.equal(ready, 0);
  f.receive([0xf0, 0x6c, 0, 1, 1, 1, 0x7f, 0xf7]);
  assert.equal(ready, 1);
  f.receive([0xf9, 2, 5]);
  assert.equal(ready, 1);
});
test("Firmata preserva otros bits, aplica mapeo y apaga salidas al cambiarlo", () => {
  const writes = [],
    f = new FirmataSession((b) => writes.push(b));
  f.configure({ "%Q0.0": { pin: 13 }, "%Q0.1": { pin: 12 } });
  f.outputs({ "%Q0.0": true, "%Q0.1": true });
  assert.deepEqual(writes.at(-1), [0x91, 48, 0]);
  f.output(12, false);
  assert.deepEqual(writes.at(-1), [0x91, 32, 0]);
  f.configure({ "%Q0.0": { pin: 4 } });
  assert.equal(
    writes.some((b) => b[0] === 0x91 && b[1] === 0),
    true,
  );
  f.outputs({ "%Q0.0": true });
  assert.deepEqual(writes.at(-1), [0x90, 16, 0]);
  f.stop();
  assert.deepEqual(writes.at(-1), [0x90, 0, 0]);
});

test("Firmata rechaza mapeo que el hardware no soporta sin tocar la configuración activa", () => {
  const writes = [],
    f = new FirmataSession((b) => writes.push(b));
  f.receive([
    0xf0,
    0x6c,
    ...Array.from({ length: 14 }, () => [0, 1, 1, 1, 0x7f]).flat(),
    0xf7,
  ]);
  f.configure({ "%Q0.0": { pin: 13 } });
  const count = writes.length;
  assert.throws(() => f.configure({ "%Q0.0": { pin: 53 } }), /no admite D53/);
  assert.equal(writes.length, count);
  assert.equal(f.mapping["%Q0.0"].pin, 13);
});
