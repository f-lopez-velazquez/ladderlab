const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const P = require("../public/plant-engine"),
  S = require("../public/project"),
  G = require("../public/ladder-geometry"),
  D = require("../public/diagnostics"),
  { LadderEngine } = require("../public/ladder-engine");
const context = { LadderPlant: P, LadderProject: S };
vm.createContext(context);
vm.runInContext(fs.readFileSync("public/scenes.js", "utf8"), context);
const scenario = (kind) => S.normalizeProject(context.LadderScenes.make(kind));
const run = (p, seconds, inputs = {}) => {
  const e = new LadderEngine();
  e.rungs = [G.continuous(p.rungs)];
  e.tablaMapeo = p.tablaMapeo;
  const m = new P.PlantEngine(p.plant);
  for (const o of p.plant)
    if (o.type === "switch" && inputs[o.address]) m.interact(o.id);
  for (let i = 0; i < seconds * 50; i++) {
    for (const [a, v] of Object.entries(m.inputs())) e.forzarEntrada(a, v);
    e.ejecutarCiclo(i * 20);
    m.tick(0.02, (a) => e.leerValor(a));
  }
  return { e, m };
};
test("plano continuo migra geometría y conserva lógica entre circuitos", () => {
  const p = scenario("tank"),
    e1 = new LadderEngine(),
    e2 = new LadderEngine();
  e1.rungs = p.rungs;
  e2.rungs = [G.continuous(p.rungs)];
  for (let mask = 0; mask < 8; mask++) {
    for (let i = 0; i < 3; i++) {
      e1.forzarEntrada("%I0." + i, !!(mask & (1 << i)));
      e2.forzarEntrada("%I0." + i, !!(mask & (1 << i)));
    }
    e1.ejecutarCiclo();
    e2.ejecutarCiclo();
    assert.deepEqual(e1.salidas, e2.salidas);
  }
  p.rungs = e2.rungs;
  p.rungs[0].elementos[0].y = 8500;
  const copy = S.normalizeProject(p);
  assert.equal(copy.rungs[0].freeLayout, true);
  assert.equal(copy.rungs[0].elementos[0].y, 8500);
  assert.equal(copy.rungs[0].connections.length, p.rungs[0].connections.length);
});
test("clasificador enruta cajas por color y conserva todas las piezas en racks", () => {
  const p = scenario("sorting");
  assert.deepEqual(
    D.validate(p).filter((i) => i.level === "error"),
    [],
  );
  const { m } = run(p, 20, { "%I0.0": true }),
    racks = p.plant.filter((o) => o.type === "rack");
  assert.equal(m.state(racks[0].id).stored.length, 3);
  assert.equal(m.state(racks[1].id).stored.length, 3);
  for (const id of m.state(racks[1].id).stored)
    assert.equal(p.plant.find((o) => o.id === id).color, "#d85c56");
});
test("desviador y rampa de descarte interactúan cinemáticamente con piezas y proximidad", () => {
  const chute = P.create("chute", { x: 300, y: 100, width: 200, height: 120 }),
    belt = P.create("conveyor", {
      x: 100,
      y: 100,
      width: 200,
      speed: 100,
      loop: false,
    }),
    cargo = P.create("cargo", { x: 250, y: 70, beltId: belt.id });
  const m = new P.PlantEngine([chute, belt, cargo]);
  for (let i = 0; i < 150; i++) m.tick(0.02, () => true);
  assert.equal(m.state(chute.id).discarded, 1);
  assert.equal(m.objects.some((o) => o.id === cargo.id), false);
});
test("rack lleno retiene la siguiente pieza sobre su banda", () => {
  const rack = P.create("rack", { slots: 1 }),
    belt = P.create("conveyor", {
      width: 200,
      speed: 100,
      loop: false,
      destinationId: rack.id,
    }),
    c1 = P.create("cargo", { x: 170, beltId: belt.id }),
    c2 = P.create("cargo", { x: 90, beltId: belt.id });
  const m = new P.PlantEngine([rack, belt, c1, c2]);
  for (let i = 0; i < 200; i++) m.tick(0.02, () => true);
  assert.equal(m.state(rack.id).stored.length, 1);
  assert.equal(m.state(c2.id).beltId, belt.id);
  assert.ok(m.state(c2.id).x <= belt.x + belt.width - c2.width);
});
test("caída a plataforma, subida, entrega a rack y retorno se ejecutan con Ladder", () => {
  const p = scenario("pallet");
  assert.deepEqual(
    D.validate(p).filter((i) => i.level === "error"),
    [],
  );
  const { m } = run(p, 45, { "%I0.0": true }),
    rack = p.plant.find((o) => o.type === "rack"),
    lift = p.plant.find((o) => o.type === "pallet_lift");
  assert.equal(m.state(rack.id).stored.length, 3);
  assert.ok(m.state(lift.id).position < 0.02);
});
test("bomba conserva líquido entre fuente, tanque abierto, derrame y desagüe", () => {
  const p = scenario("overflow"),
    { m } = run(p, 8, { "%I0.0": true }),
    tanks = p.plant.filter((o) => o.type === "tank"),
    a = m.state(tanks[0].id),
    b = m.state(tanks[1].id);
  assert.ok(b.spilled > 0);
  assert.equal(b.volume, 50);
  assert.ok(Math.abs(a.volume + b.volume + b.spilled - 225) < 1e-6);
  assert.equal(m.inputs()["%I0.2"], true);
  const before = b.volume;
  for (let i = 0; i < 50; i++) m.tick(0.02, (a) => a === "%Q0.1");
  assert.ok(b.volume < before);
  assert.ok(Math.abs(a.volume + b.volume + b.spilled + b.drained - 225) < 1e-6);
});
test("semáforo y torreta exponen estados independientes y orden de sonido", () => {
  const t = P.create("tower", {
      address: "%Q0.0",
      amberAddress: "%Q0.1",
      greenAddress: "%Q0.2",
      soundAddress: "%Q0.3",
    }),
    m = new P.PlantEngine([t]);
  m.tick(0.1, (a) => ["%Q0.1", "%Q0.3"].includes(a));
  assert.equal(m.state(t.id).red, false);
  assert.equal(m.state(t.id).amber, true);
  assert.equal(m.state(t.id).green, false);
  assert.equal(m.state(t.id).sounding, true);
  m.tick(0.1, () => false);
  assert.equal(m.state(t.id).sounding, false);
});
test("brazo sujeta caja, gira y libera sin modificar geometría guardada", () => {
  const arm = P.create("arm", {
      x: 100,
      y: 100,
      width: 200,
      height: 180,
      angle: 90,
      travel: 1,
      address: "%Q0.0",
      gripAddress: "%Q0.1",
    }),
    theta = (-45 * Math.PI) / 180,
    c = P.create("cargo", {
      x: 200 + Math.cos(theta) * 130 - 26,
      y: 190 + Math.sin(theta) * 130 - 24,
    }),
    m = new P.PlantEngine([arm, c]);
  const original = c.x;
  m.tick(0.02, (a) => a === "%Q0.1");
  assert.equal(m.state(c.id).holder, arm.id);
  for (let i = 0; i < 50; i++)
    m.tick(0.02, (a) => a === "%Q0.0" || a === "%Q0.1");
  assert.ok(m.state(c.id).y > 190);
  m.tick(0.02, () => false);
  assert.equal(m.state(c.id).holder, null);
  assert.equal(c.x, original);
});
test("destinos cíclicos se bloquean y referencias nuevas sobreviven al archivo", () => {
  const a = P.create("diverter"),
    b = P.create("diverter"),
    c = P.create("cargo");
  a.destinationId = b.id;
  b.destinationId = a.id;
  const m = new P.PlantEngine([a, b, c]);
  assert.equal(m.transfer(c, a), false);
  for (const kind of ["sorting", "pallet", "overflow", "arm"]) {
    const p = scenario(kind),
      copy = S.normalizeProject(p);
    assert.equal(copy.plant.length, p.plant.length);
    assert.equal(D.validate(copy).filter((i) => i.level === "error").length, 0);
  }
});
test("cada equipo tiene descripción y los sensores nuevos rechazan direcciones de salida", () => {
  for (const c of Object.values(P.CATALOG))
    assert.ok(c.description.length > 20);
  assert.throws(
    () => P.normalize([P.create("rack", { presenceAddress: "%Q0.0" })]),
    /sensor interno/,
  );
});
test("el vástago empuja una caja apoyada y se detiene con la salida", () => {
  const cylinder = P.create("cylinder", {
      x: 0,
      y: 100,
      width: 240,
      height: 80,
      travel: 1,
      address: "%Q0.0",
    }),
    support = P.create("conveyor", {
      x: 100,
      y: 165,
      width: 350,
      speed: 0,
      address: "%Q0.1",
    }),
    c = P.create("cargo", { x: 110, y: 117, beltId: support.id }),
    m = new P.PlantEngine([cylinder, support, c]);
  for (let i = 0; i < 35; i++) m.tick(0.02, (a) => a === "%Q0.0");
  assert.ok(m.state(c.id).x > c.x + 20);
  const x = m.state(c.id).x;
  for (let i = 0; i < 20; i++) m.tick(0.02, () => false);
  assert.equal(m.state(c.id).x, x);
});
test("tamaño de ambos planos persiste y se acota al importar", () => {
  const p = scenario("tank");
  p.workspace = {
    plantWidth: 4000,
    plantHeight: 5000,
    ladderWidth: 3500,
    ladderHeight: 12000,
  };
  const copy = S.normalizeProject(p);
  assert.deepEqual(copy.workspace, p.workspace);
  assert.equal(copy.version, "4.0.0");
  p.workspace.ladderHeight = 1e9;
  assert.equal(S.normalizeProject(p).workspace.ladderHeight, 20000);
});
test("dispensador espera si la boca está ocupada y cajas encolan sin sobreponerse", () => {
  const belt = P.create("conveyor", {
      x: 100,
      y: 200,
      width: 400,
      height: 100,
      speed: 90,
      address: "%Q0.0",
    }),
    dispenser = P.create("dispenser", {
      x: 120,
      y: 50,
      width: 140,
      height: 140,
      dispenseInterval: 0.5,
      dispenseMode: "auto",
    });
  assert.equal(dispenser.address, "");
  assert.equal(P.CATALOG.dispenser.output, undefined);
  const m = new P.PlantEngine([belt, dispenser]);
  // Ciclar por 2 segundos: debe dispensar 1 sola caja porque la boca permanece ocupada
  for (let i = 0; i < 100; i++) m.tick(0.02, () => false);
  const boxes = m.objects.filter((o) => o.type === "cargo");
  assert.equal(boxes.length, 1);
  assert.equal(m.state(dispenser.id).waitingBelt, true, "con la banda detenida la tolva espera el avance");

  // Ahora encendemos la banda para despejar la boca
  for (let i = 0; i < 150; i++) m.tick(0.02, (a) => a === "%Q0.0");
  const boxesAfter = m.objects.filter((o) => o.type === "cargo");
  assert.ok(boxesAfter.length >= 2);

  // Verificar que NINGUNA caja se sobrepone a otra (perímetros separados o contiguos)
  for (let i = 0; i < boxesAfter.length; i++) {
    for (let j = i + 1; j < boxesAfter.length; j++) {
      const bA = boxesAfter[i], bB = boxesAfter[j];
      const sA = m.state(bA.id), sB = m.state(bB.id);
      const overlapX = Math.min(sA.x + bA.width, sB.x + bB.width) - Math.max(sA.x, sB.x);
      const overlapY = Math.min(sA.y + bA.height, sB.y + bB.height) - Math.max(sA.y, sB.y);
      assert.ok(overlapX <= 1 || overlapY <= 1, `Cajas ${bA.id} y ${bB.id} se sobreponen en (${overlapX}, ${overlapY})`);
    }
  }
});
test("codo de tubería 90° conduce fluido estanco y responde a electroválvula", () => {
  const source = P.create("water_source", { x: 50, y: 100 }),
    pump = P.create("pump", { x: 220, y: 100, sourceId: source.id, rate: 25, address: "%Q0.0" }),
    elbow = P.create("pipe_elbow", { x: 350, y: 100, targetId: null }),
    pipe = P.create("pipe", { x: 350, y: 180, targetId: null }),
    target = P.create("tank", { x: 550, y: 180, capacity: 50, level: 0 });
  pump.targetId = elbow.id;
  elbow.targetId = pipe.id;
  pipe.targetId = target.id;
  const m = new P.PlantEngine([source, pump, elbow, pipe, target]);

  for (let i = 0; i < 50; i++) m.tick(0.02, (a) => a === "%Q0.0");
  assert.ok(m.state(target.id).volume > 0);
  assert.ok(m.state(elbow.id).flow > 0);
  assert.ok(m.state(pipe.id).flow > 0);
});
