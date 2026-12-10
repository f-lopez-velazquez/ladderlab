const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("node:vm"),
  fs = require("node:fs");
const P = require("../public/project"),
  Plant = require("../public/plant-engine"),
  G = require("../public/ladder-geometry"),
  D = require("../public/diagnostics"),
  { LadderEngine } = require("../public/ladder-engine"),
  { FirmataSession } = require("../public/firmata"),
  { generate } = require("../public/arduino-export");
const context = { LadderProject: P, LadderPlant: Plant };
vm.createContext(context);
vm.runInContext(fs.readFileSync("public/scenes.js", "utf8"), context);
function scene(kind) {
  return P.normalizeProject(context.LadderScenes.make(kind));
}
function setup(kind) {
  const p = scene(kind),
    e = new LadderEngine();
  e.rungs = [G.continuous(p.rungs)];
  e.tablaMapeo = p.tablaMapeo;
  const model = new Plant.PlantEngine(p.plant);
  const scan = () => {
    Object.entries(model.inputs()).forEach(([a, v]) => e.forzarEntrada(a, v));
    e.ejecutarCiclo();
  };
  const press = (i) => {
    const o = p.plant.find(
      (o) => o.address === `%I${Math.floor(i / 8)}.${i % 8}`,
    );
    model.interact(o.id, "press");
    scan();
    model.interact(o.id, "release");
    scan();
  };
  scan();
  return { p, e, model, scan, press };
}
test("pull-up D2 to GND: mode 11, raw levels and logical inversion through same codec", async () => {
  const writes = [],
    reports = [];
  const f = new FirmataSession(
    (b) => {
      writes.push(b);
      if (b[1] === 0x6d)
        queueMicrotask(() => f.receive([0xf0, 0x6e, 2, 11, 1, 0xf7]));
    },
    (a, v, r) => reports.push({ a, v, ...r }),
  );
  f.capabilities = Array.from({ length: 14 }, () => [0, 1, 11]);
  f.configure({ "%I0.0": { pin: 2 } });
  assert.ok(writes.some((b) => b[0] === 0xf4 && b[1] === 2 && b[2] === 11));
  assert.equal((await f.verify(50)).states[2].mode, 11);
  f.receive([0x90, 4, 0]);
  f.receive([0x90, 0, 0]);
  f.receive([0x90, 4, 0]);
  assert.deepEqual(
    reports.map((r) => r.v),
    [false, true, false],
  );
  assert.deepEqual(
    reports.map((r) => r.raw),
    [true, false, true],
  );
  assert.ok(reports.every((r) => r.at > 0));
  f.stop();
  assert.equal(f.mapping["%I0.0"].pin, 2);
  assert.equal((await f.verify(50)).pins, 1);
});
test("CTU/CTD count only rising edges, reset priority, saturation, stopping clears state", () => {
  for (const type of ["contador_ctu", "contador_ctd"]) {
    const e = new LadderEngine(),
      n = {
        tipo: type,
        direccion: "C0",
        presetCount: 2,
        resetAddress: "%I0.1",
      };
    const run = (v) => e.aplicarSalida(n, v);
    run(false);
    assert.equal(e.contadores.C0.valor, type.endsWith("ctd") ? 2 : 0);
    run(true);
    for (let i = 0; i < 30; i++) run(true);
    assert.equal(e.contadores.C0.valor, 1);
    run(false);
    run(true);
    assert.equal(e.leerValor("C0"), true);
    e.forzarEntrada("%I0.1", true);
    run(true);
    assert.equal(e.leerValor("C0"), false);
    e.forzarEntrada("%I0.1", false);
    run(true);
    assert.equal(e.contadores.C0.valor, type.endsWith("ctd") ? 2 : 0);
    e.detener();
    assert.equal(e.contadores.C0.initialized, false);
  }
  const e = new LadderEngine();
  e.contadores.C0 = { initialized: true, valor: 65535, prev: false };
  e.aplicarSalida(
    { tipo: "contador_ctu", direccion: "C0", presetCount: 5 },
    true,
  );
  assert.equal(e.contadores.C0.valor, 65535);
});
test("counters validate, export, and compact rail coordinates survive roundtrip", () => {
  const p = scene("counter");
  p.rails = { left: 410, right: 460 };
  assert.deepEqual(P.normalizeProject(p).rails, p.rails);
  const code = generate(p);
  assert.match(code, /pinMode\(2, INPUT_PULLUP\)/);
  assert.match(code, /digitalRead\(2\) == LOW/);
  assert.match(code, /runCounter\(0, false/);
  assert.match(code, /counters\[1\]/);
  const n = p.rungs[1].elementos.at(-1);
  n.presetCount = 0;
  assert.throws(() => P.normalizeProject(p), /cuenta objetivo/);
  n.presetCount = 5;
  n.direccion = "T0";
  assert.throws(() => P.normalizeProject(p), /contador necesita/);
});
test("ESP32 input-only pins never silently receive an unsupported pull-up", () => {
  const p = {
    board: "esp32",
    rungs: [],
    tablaMapeo: { "%I0.0": { pin: 34, nombre: "sensor" } },
  };
  assert.equal(
    P.normalizeProject(p).tablaMapeo["%I0.0"].wiring,
    "external-high",
  );
  p.tablaMapeo["%I0.0"].wiring = "pullup-low";
  assert.throws(() => P.normalizeProject(p), /no tiene pull-up/);
});
test("all recreational scenes validate and generate autonomous code", () => {
  for (const kind of ["counter", "simon", "tictactoe"]) {
    const p = scene(kind);
    assert.deepEqual(
      D.validate(p).filter((i) => i.level === "error"),
      [],
    );
    assert.match(generate(p), /void loop/);
    assert.ok(p.plant.every((o) => Plant.CATALOG[o.type].description));
  }
});
test("tic-tac-toe alternates turns, rejects occupied/simultaneous cells, detects wins and resets", () => {
  const { p, e, model, scan, press } = setup("tictactoe");
  press(0);
  assert.equal(e.salidas["%Q0.0"], true);
  assert.equal(e.memorias["%M0.1"], true);
  press(0);
  assert.equal(e.memorias["%M0.1"], true);
  press(3);
  press(1);
  press(4);
  press(2);
  assert.equal(e.memorias["%M0.5"], true);
  press(8);
  assert.equal(e.salidas["%Q1.0"], false);
  assert.equal(e.contadores.C0.valor, 5);
  press(63);
  assert.equal(e.contadores.C0.valor, 0);
  assert.equal(e.salidas["%Q0.0"], false);
  const cells = p.plant.filter((o) => o.type === "game_cell");
  model.interact(cells[0].id, "press");
  model.interact(cells[1].id, "press");
  scan();
  assert.equal(e.salidas["%Q0.0"], false);
  assert.equal(e.salidas["%Q0.1"], false);
});
test("fixed color sequence accepts four colors, wrong key resets progress, display count persists until reset", () => {
  const { e, press } = setup("simon");
  press(0);
  assert.equal(e.memorias["%M0.0"], true);
  press(2);
  assert.equal(e.memorias["%M0.0"], false);
  for (const i of [0, 1, 2, 3]) press(i);
  assert.equal(e.memorias["%M0.3"], true);
  assert.equal(e.contadores.C0.valor, 5);
  press(63);
  assert.equal(e.contadores.C0.valor, 0);
  assert.equal(e.memorias["%M0.3"], false);
});
