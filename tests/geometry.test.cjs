const { test } = require("node:test"),
  assert = require("node:assert/strict");
const G = require("../public/ladder-geometry"),
  { LadderEngine } = require("../public/ladder-engine"),
  D = require("../public/diagnostics"),
  S = require("../public/project"),
  P = require("../public/plant-engine");
const element = (id, tipo, direccion) => ({ id, tipo, direccion, tag: id });
test("símbolos, terminales y cables usan el mismo extremo físico", () => {
  const r = {
    elementos: [{ ...element("a", "contacto_no", "%I0.0"), x: 80, y: 20 }],
    connections: [],
    ramaParalela: [],
  };
  assert.deepEqual(G.terminal(r, "a", "in"), { x: 80, y: 56 });
  assert.deepEqual(G.terminal(r, "a", "out"), { x: 180, y: 56 });
  assert.equal(
    G.route({ x: 24, y: 56 }, G.terminal(r, "a", "in")),
    "M24 56H80",
  );
  assert.match(G.symbol("contacto_nc"), /M0 36H40M60 36H100/);
  assert.match(G.symbol("temporizador_ton"), />TON</);
});
test("convertir serie y bypass conserva la tabla de verdad de todas las entradas", () => {
  const r = {
    id: "r",
    elementos: [
      element("a", "contacto_no", "%I0.0"),
      element("b", "contacto_nc", "%I0.1"),
      element("q", "bobina", "%Q0.0"),
    ],
    ramaParalela: [
      element("p", "contacto_no", "%I0.2"),
      element("p2", "contacto_no", "%I0.3"),
    ],
  };
  const graph = G.asGraph(r),
    a = new LadderEngine(),
    b = new LadderEngine();
  a.rungs = [r];
  b.rungs = [graph];
  for (let mask = 0; mask < 16; mask++) {
    for (let bit = 0; bit < 4; bit++) {
      a.forzarEntrada(`%I0.${bit}`, !!(mask & (1 << bit)));
      b.forzarEntrada(`%I0.${bit}`, !!(mask & (1 << bit)));
    }
    a.ejecutarCiclo();
    b.ejecutarCiclo();
    assert.equal(a.leerValor("%Q0.0"), b.leerValor("%Q0.0"));
  }
  assert.equal(D.graphIssues(graph).length, 0);
  assert.equal(graph.ramaParalela.length, 0);
  assert.equal(r.ramaParalela.length, 2);
  assert.ok(
    graph.elementos.find((n) => n.id === "b").x >
      graph.elementos.find((n) => n.id === "p2").x,
  );
});
test("rutas conservan extremos en enlaces rectos, verticales e inversos", () => {
  for (const b of [
    { x: 280, y: 56 },
    { x: 280, y: 150 },
    { x: 40, y: 120 },
  ]) {
    const a = { x: 180, y: 56 },
      path = G.route(a, b);
    assert.ok(path.startsWith("M180 56"));
    assert.ok(path.endsWith("H" + b.x));
    if (a.y !== b.y) assert.ok(path.includes("V" + b.y));
  }
});
test("mover componentes conserva topología después de reabrir el archivo", () => {
  const g = G.asGraph({
    id: "r",
    elementos: [
      element("a", "contacto_no", "%I0.0"),
      element("q", "bobina", "%Q0.0"),
    ],
    ramaParalela: [],
  });
  g.elementos[0].x = 260;
  g.elementos[0].y = 130;
  const p = S.normalizeProject({
    version: "3.1.0",
    board: "uno",
    tablaMapeo: {},
    plant: [],
    rungs: [g],
  });
  assert.equal(p.rungs[0].elementos[0].x, 260);
  assert.equal(D.graphIssues(p.rungs[0]).length, 0);
  assert.equal(p.rungs[0].connections[0].to, p.rungs[0].elementos[0].id);
});
test("traza de potencia no ilumina contactos posteriores sin alimentación", () => {
  const engine = new LadderEngine();
  engine.rungs = [
    G.asGraph({
      id: "r",
      elementos: [
        element("a", "contacto_no", "%I0.0"),
        element("b", "contacto_nc", "%I0.1"),
        element("q", "bobina", "%Q0.0"),
      ],
      ramaParalela: [],
    }),
  ];
  engine.ejecutarCiclo();
  assert.equal(engine.trace.b, false);
  engine.forzarEntrada("%I0.0", true);
  engine.ejecutarCiclo();
  assert.equal(engine.trace.b, true);
  engine.detener();
  assert.deepEqual(engine.trace, {});
});
test("cajas descansan sobre la superficie de la banda, incluida la rotación", () => {
  for (const rotation of [0, 45, 90, -90]) {
    const belt = P.create("conveyor", { x: 100, y: 300, rotation }),
      cargo = P.create("cargo", { x: 200, y: 300 });
    P.attach(cargo, belt);
    const center = P.toLocal(
      belt,
      cargo.x + cargo.width / 2,
      cargo.y + cargo.height / 2,
    );
    assert.ok(Math.abs(center.y + cargo.height / 2) < 1e-6);
    const m = new P.PlantEngine([belt, cargo]);
    m.tick(0.1, () => true);
    const state = m.state(cargo.id),
      moved = P.toLocal(
        belt,
        state.x + cargo.width / 2,
        state.y + cargo.height / 2,
      );
    assert.ok(Math.abs(moved.y + cargo.height / 2) < 1e-6);
  }
});
test("puerta de garaje expone finales y detiene órdenes opuestas", () => {
  const gate = P.create("garage", {
    address: "%Q0.0",
    reverseAddress: "%Q0.1",
    lowAddress: "%I0.0",
    highAddress: "%I0.1",
    travel: 1,
  });
  const m = new P.PlantEngine([gate]);
  assert.equal(m.inputs()["%I0.0"], true);
  for (let i = 0; i < 60; i++) m.tick(0.02, (a) => a === "%Q0.0");
  assert.equal(m.inputs()["%I0.1"], true);
  m.tick(0.1, () => true);
  assert.match(m.state(gate.id).fault, /opuestas/);
  for (let i = 0; i < 60; i++) m.tick(0.02, (a) => a === "%Q0.1");
  assert.equal(m.inputs()["%I0.0"], true);
});
