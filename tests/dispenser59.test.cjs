const { test } = require("node:test"), assert = require("node:assert/strict");
const P = require("../public/plant-engine");

const setup = (patch = {}) => {
  const belt = P.create("conveyor", { x: 100, y: 200, width: 700, height: 100, speed: 90, address: "%Q0.0" });
  const dispenser = P.create("dispenser", { x: 120, y: 50, width: 140, height: 140, dispenseInterval: 3.5, ...patch });
  const m = new P.PlantEngine([belt, dispenser]);
  let on = false;
  const run = (seconds, belt_on) => {
    on = belt_on;
    for (let i = 0; i < Math.round(seconds / 0.02); i++) m.tick(0.02, (a) => a === "%Q0.0" && on);
  };
  const boxes = () => m.objects.filter((o) => o.type === "cargo").map((o) => m.state(o.id).x).sort((a, b) => b - a);
  return { m, run, boxes, dispenser };
};

test("la primera caja cae por reloj aunque la banda esté detenida", () => {
  const { run, boxes } = setup();
  run(3, false);
  assert.equal(boxes().length, 0);
  run(1, false);
  assert.equal(boxes().length, 1);
});

test("con la banda detenida la tolva espera el avance: no amontona cajas detrás de la que espera", () => {
  const { m, run, boxes, dispenser } = setup();
  run(4, false);
  run(2, true); // la caja sale de la boca y la banda se detiene (como frente a un sensor)
  run(30, false);
  assert.equal(boxes().length, 1, "una banda detenida no recibe más cajas");
  assert.equal(m.state(dispenser.id).waitingBelt, true);
});

test("cada caja nueva cae tras avanzar la banda lo que marca la cadencia (intervalo × velocidad)", () => {
  const { m, run, dispenser } = setup();
  const belt = m.objects.find((o) => o.type === "conveyor");
  const drops = [];
  let seen = 0;
  const watch = (seconds, on) => {
    for (let n = 0; n < Math.round(seconds / 0.02); n++) {
      run(0.02, on);
      const total = m.state(dispenser.id).totalDispensed || 0;
      if (total !== seen) { seen = total; drops.push(m.state(belt.id).beltDistance); }
    }
  };
  watch(4, false);
  watch(25, true);
  assert.ok(drops.length >= 6, `esperaba varias cajas, hay ${drops.length}`);
  for (let i = 1; i < drops.length; i++) assert.ok(drops[i] - drops[i - 1] >= 90 * 3.5 - 2, `la caja ${i + 1} cayó tras ${(drops[i] - drops[i - 1]).toFixed(0)} px de banda`);
});

test("el límite de piezas se respeta y la tolva sin banda sigue funcionando por reloj", () => {
  const { m, boxes } = setup({ dispenseLimit: 3 });
  m.objects.splice(0, 1); // sin banda: las cajas caen al piso, el reloj manda
  for (let i = 0; i < 1000; i++) m.tick(0.02, () => false);
  assert.ok(boxes().length <= 3);
});
