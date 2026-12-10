const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm");
const P = require("../public/plant-engine"),
  Schema = require("../public/project"),
  { LadderEngine } = require("../public/ladder-engine"),
  D = require("../public/diagnostics"),
  A = require("../public/arduino-export");
const context = { LadderPlant: P, LadderProject: Schema };
vm.createContext(context);
vm.runInContext(
  fs.readFileSync(require.resolve("../public/scenes"), "utf8"),
  context,
);
const scene = (kind) =>
  Schema.normalizeProject(context.LadderScenes.make(kind));
const e = (tipo, direccion, id) => ({
  id,
  tipo,
  direccion,
  tag: direccion,
  presetMs: 100,
});
function rig(kind) {
  const p = scene(kind),
    pl = new P.PlantEngine(p.plant),
    ld = new LadderEngine();
  ld.detener();
  ld.rungs = p.rungs;
  ld.tablaMapeo = p.tablaMapeo;
  return {
    p,
    pl,
    ld,
    scan(dt = 0.02, now = 0) {
      Object.entries(pl.inputs()).forEach(([a, v]) => ld.forzarEntrada(a, v));
      ld.ejecutarCiclo(now);
      pl.tick(dt, (a) => ld.leerValor(a));
    },
  };
}
test("NA, NC, emergencia enclavada y disparo/rearme de protección", () => {
  const objects = ["button_no", "button_nc", "emergency", "breaker"].map(
      (t, i) => P.create(t, { address: `%I0.${i}` }),
    ),
    m = new P.PlantEngine(objects);
  assert.deepEqual(m.inputs(), {
    "%I0.0": false,
    "%I0.1": true,
    "%I0.2": true,
    "%I0.3": true,
  });
  m.interact(objects[0].id, "press");
  m.interact(objects[1].id, "press");
  m.interact(objects[2].id);
  m.interact(objects[3].id, "trip");
  assert.deepEqual(m.inputs(), {
    "%I0.0": true,
    "%I0.1": false,
    "%I0.2": false,
    "%I0.3": false,
  });
  m.release();
  m.interact(objects[2].id);
  m.interact(objects[3].id);
  assert.deepEqual(m.inputs(), {
    "%I0.0": false,
    "%I0.1": true,
    "%I0.2": true,
    "%I0.3": true,
  });
});
test("caja avanza, activa sensor, se detiene y conserva geometría guardada", () => {
  const b = P.create("conveyor", {
      x: 0,
      y: 100,
      width: 500,
      height: 100,
      speed: 100,
      loop: false,
    }),
    c = P.create("cargo", { x: 50, y: 120, beltId: b.id }),
    s = P.create("sensor", {
      x: 150,
      y: 90,
      width: 70,
      height: 120,
      address: "%I0.1",
    }),
    m = new P.PlantEngine([b, c, s]);
  for (let i = 0; i < 50; i++) m.tick(0.02, () => true);
  assert.equal(m.state(c.id).x, 150);
  assert.equal(c.x, 50);
  assert.equal(m.inputs()["%I0.1"], true);
  m.tick(0.1, () => false);
  assert.equal(m.state(c.id).x, 150);
  for (let i = 0; i < 1000; i++) m.tick(0.02, () => true);
  assert.equal(m.state(c.id).beltId, null);
  assert.ok(m.state(c.id).x >= 500);
  assert.ok(m.state(c.id).y > b.y);
});
test("banda rotada y en reversa mueve sobre su eje y recircula", () => {
  const b = P.create("conveyor", {
      rotation: 90,
      speed: -100,
      width: 300,
      height: 100,
    }),
    c = P.create("cargo", { x: 200, y: 100 });
  P.attach(c, b);
  const m = new P.PlantEngine([b, c]),
    start = m.state(c.id).y;
  for (let i = 0; i < 5; i++) m.tick(0.02, () => true);
  assert.ok(m.state(c.id).y < start);
  for (let i = 0; i < 400; i++) m.tick(0.02, () => true);
  assert.ok(m.state(c.id).passes > 0);
});
test("circuito bomba→tubería→válvula→tanque conserva masa y respeta cierre/capacidad", () => {
  const source = P.create("tank", { capacity: 100, level: 50 }),
    target = P.create("tank", { capacity: 25, level: 0 }),
    valve = P.create("valve", { targetId: target.id, address: "%Q0.1" }),
    pipe = P.create("pipe", { targetId: valve.id }),
    pump = P.create("pump", {
      sourceId: source.id,
      targetId: pipe.id,
      rate: 20,
    }),
    m = new P.PlantEngine([source, target, valve, pipe, pump]);
  m.tick(0.1, (a) => a === "%Q0.0");
  assert.equal(m.state(target.id).volume, 0);
  for (let i = 0; i < 200; i++) m.tick(0.02, () => true);
  assert.equal(m.state(target.id).volume, 25);
  assert.ok(Math.abs(m.state(source.id).volume - 25) < 1e-8);
  assert.equal(m.state(pump.id).flow, 0);
  m.state(source.id).volume = 0;
  m.state(target.id).volume = 0;
  m.tick(0.1, () => true);
  assert.equal(m.state(target.id).volume, 0);
});
test("ciclos hidráulicos se bloquean sin bucles infinitos", () => {
  const a = P.create("pipe"),
    b = P.create("pipe", { targetId: a.id }),
    p = P.create("pump", { targetId: b.id });
  a.targetId = b.id;
  const m = new P.PlantEngine([a, b, p]);
  m.tick(0.1, () => true);
  assert.equal(m.state(p.id).flow, 0);
});
test("depósito prearmado ejecuta varios ciclos completos de llenado y vaciado", () => {
  const { p, pl, ld, scan } = rig("tank");
  assert.equal(D.validate(p).filter((e) => e.level === "error").length, 0);
  pl.interact(p.plant.find((o) => o.type === "switch").id);
  let fills = 0,
    drains = 0,
    prev = false;
  for (let i = 0; i < 2500; i++) {
    scan();
    const drain = ld.leerValor("%Q0.2");
    if (drain && !prev) drains++;
    if (!drain && prev) fills++;
    prev = drain;
    const volume = pl.state(p.plant.find((o) => o.type === "tank").id).volume;
    assert.ok(volume >= 0 && volume <= 100);
  }
  assert.ok(fills >= 3 && drains >= 3);
});
test("elevador detecta plantas, limita recorrido y enclava órdenes opuestas", () => {
  const { p, pl, ld, scan } = rig("elevator"),
    lift = p.plant.find((o) => o.type === "elevator"),
    [up, down] = p.plant.filter((o) => o.type === "button_no");
  pl.interact(up.id, "press");
  let middle = false;
  for (let i = 0; i < 400; i++) {
    scan();
    middle ||= ld.leerValor("%I0.3");
  }
  assert.ok(middle);
  assert.ok(pl.state(lift.id).position >= 0.985);
  assert.equal(ld.leerValor("%Q0.0"), false);
  pl.interact(down.id, "press");
  scan();
  assert.equal(ld.leerValor("%Q0.0"), false);
  assert.equal(ld.leerValor("%Q0.1"), false);
  pl.release();
  pl.interact(down.id, "press");
  for (let i = 0; i < 400; i++) scan();
  assert.ok(pl.state(lift.id).position <= 0.015);
  assert.equal(ld.leerValor("%Q0.1"), false);
});
test("actuador con ambas salidas activas detiene movimiento y señala conflicto", () => {
  const o = P.create("cylinder", { reverseAddress: "%Q0.1" }),
    m = new P.PlantEngine([o]);
  m.tick(0.1, () => true);
  assert.equal(m.state(o.id).position, 0);
  assert.match(m.state(o.id).fault, /opuestas/);
});
test("proyecto preserva referencias hidráulicas y sensores al exportar/importar", () => {
  const p = scene("tank"),
    p2 = Schema.normalizeProject(JSON.parse(JSON.stringify(p)));
  const pump = p2.plant.find((o) => o.type === "pump"),
    pipe = p2.plant.find((o) => o.type === "pipe");
  assert.equal(pump.targetId, pipe.id);
  assert.equal(p2.plant.find((o) => o.type === "tank").highAddress, "%I0.2");
  assert.notEqual(pump.id, p.plant.find((o) => o.type === "pump").id);
});
test("sensores de planta duplicados impiden simulación", () => {
  const p = scene("tank");
  p.plant.push(P.create("sensor", { address: "%I0.1" }));
  assert.ok(
    D.validate(p).some(
      (e) => e.level === "error" && e.message.includes("dos fuentes"),
    ),
  );
});
test("TON/TOF/TP: tiempos 0, 1, 100 y 3600000 ms en límites y reinicio", () => {
  for (const preset of [0, 1, 100, 3600000])
    for (const type of ["ton", "tof", "tp"]) {
      const ld = new LadderEngine(),
        timer = e("temporizador_" + type, "T0", "t");
      timer.presetMs = preset;
      ld.aplicarSalida(timer, false, 0);
      ld.aplicarSalida(timer, true, 10);
      if (type === "ton") {
        assert.equal(ld.leerValor("T0"), preset === 0);
        ld.aplicarSalida(timer, true, 10 + preset);
        assert.equal(ld.leerValor("T0"), true);
        ld.aplicarSalida(timer, false, 11 + preset);
        assert.equal(ld.leerValor("T0"), false);
      }
      if (type === "tof") {
        assert.equal(ld.leerValor("T0"), true);
        ld.aplicarSalida(timer, false, 20);
        assert.equal(ld.leerValor("T0"), preset > 0);
        ld.aplicarSalida(timer, false, 20 + preset);
        assert.equal(ld.leerValor("T0"), false);
      }
      if (type === "tp") {
        assert.equal(ld.leerValor("T0"), preset > 0);
        ld.aplicarSalida(timer, true, 10 + preset);
        assert.equal(ld.leerValor("T0"), false);
        ld.aplicarSalida(timer, true, 20 + preset);
        assert.equal(ld.leerValor("T0"), false);
        ld.aplicarSalida(timer, false, 21 + preset);
        ld.aplicarSalida(timer, true, 22 + preset);
        assert.equal(ld.leerValor("T0"), preset > 0);
      }
      ld.detener();
      assert.equal(ld.leerValor("T0"), false);
    }
});
function graphProject() {
  return {
    version: "3.1.0",
    board: "uno",
    tablaMapeo: {},
    plant: [],
    rungs: [
      {
        id: "r",
        ramaParalela: [],
        elementos: [
          e("contacto_no", "%I0.0", "a"),
          e("contacto_nc", "%I0.1", "b"),
          e("contacto_no", "%I0.2", "c"),
          e("bobina", "%Q0.0", "q"),
        ],
        connections: [
          { from: "L", to: "a" },
          { from: "L", to: "b" },
          { from: "a", to: "c" },
          { from: "b", to: "c" },
          { from: "c", to: "q" },
          { from: "q", to: "R" },
        ],
      },
    ],
  };
}
test("cableado OR/AND/NC: todas las ocho combinaciones de entradas", () => {
  const p = graphProject(),
    ld = new LadderEngine();
  ld.rungs = p.rungs;
  assert.equal(D.validate(p).filter((i) => i.level === "error").length, 0);
  for (let mask = 0; mask < 8; mask++) {
    for (let i = 0; i < 3; i++)
      ld.forzarEntrada(`%I0.${i}`, !!(mask & (1 << i)));
    ld.ejecutarCiclo();
    assert.equal(
      ld.leerValor("%Q0.0"),
      (!!(mask & 1) || !(mask & 2)) && !!(mask & 4),
    );
  }
  const imported = Schema.normalizeProject(p);
  ld.rungs = imported.rungs;
  assert.equal(
    D.validate(imported).filter((i) => i.level === "error").length,
    0,
  );
});
test("diagnóstico detecta terminal abierto, ciclo y salida intermedia", () => {
  for (const change of [
    (r) => r.connections.shift(),
    (r) => r.connections.push({ from: "c", to: "a" }),
    (r) => r.connections.push({ from: "q", to: "a" }),
  ]) {
    const p = graphProject();
    change(p.rungs[0]);
    assert.ok(D.validate(p).some((i) => i.level === "error"));
    assert.throws(() => A.generate(p));
  }
});
test("normalización rechaza identificadores ambiguos y grafos con ramas implícitas", () => {
  const p = graphProject();
  p.rungs[0].elementos[1].id = "a";
  assert.throws(() => Schema.normalizeProject(p), /repetido/);
  const other = graphProject();
  other.rungs[0].ramaParalela = [e("contacto_no", "%M0.0", "extra")];
  assert.throws(() => Schema.normalizeProject(other), /implícita/);
});
test("firmware incluye mapeo, temporizadores y extensiones sin ejecutar C++ en navegador", () => {
  const p = graphProject();
  p.tablaMapeo = { "%Q0.0": { nombre: "MOTOR", pin: 13 } };
  p.arduino = {
    includes: "Servo.h",
    declarations: "Servo motor;",
    setup: "motor.attach(9);",
    loop: "motor.write(Q[0] ? 90 : 0);",
  };
  const source = A.generate(p);
  assert.match(source, /#include <Servo.h>/);
  assert.match(source, /digitalWrite\(13, Q\[0\]/);
  assert.match(source, /motor.write/);
  assert.match(source, /bool n2 = \(n0 \|\| n1\)/);
  p.arduino.includes = "../private.h";
  assert.throws(() => A.generate(p), /cabeceras/);
});
test("sensor rotado detecta su área real y no solo el rectángulo original", () => {
  const sensor = { x: 100, y: 100, width: 200, height: 20, rotation: 90 };
  assert.equal(
    P.overlaps(sensor, { x: 190, y: 30, width: 20, height: 20, rotation: 0 }),
    true,
  );
  assert.equal(
    P.overlaps(sensor, { x: 110, y: 100, width: 20, height: 20, rotation: 0 }),
    false,
  );
});
