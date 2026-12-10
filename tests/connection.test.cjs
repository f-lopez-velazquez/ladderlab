const { test } = require("node:test");
const assert = require("node:assert/strict");
const { FirmataSession } = require("../public/firmata");
const {
  BOARDS,
  pinsFor,
  normalizeProject,
  validateMapping,
} = require("../public/project");
const {
  diagnosis,
  selectRecoveryPort,
} = require("../public/hardware-ux");
const { LadderEngine } = require("../public/ladder-engine");
const { generate, signature } = require("../public/arduino-export");
const { create } = require("../public/plant-engine");
const mapping = {
  "%I0.0": { nombre: "Start", pin: 2, wiring: "external-high" },
  "%Q0.0": { nombre: "Motor", pin: 13 },
};
test("feedback requires a fresh pin reply; wrong modes and no reply are failures", async () => {
  let answer = true,
    wrong = false;
  const codec = new FirmataSession((bytes) => {
    if (answer && bytes[1] === 0x6d)
      queueMicrotask(() =>
        codec.receive([
          0xf0,
          0x6e,
          bytes[2],
          wrong ? 4 : bytes[2] === 13 ? 1 : 0,
          1,
          0xf7,
        ]),
      );
  });
  codec.configure(mapping);
  assert.equal((await codec.verify(50)).pins, 2);
  assert.equal(codec.pinStates[13].value, 1);
  wrong = true;
  await assert.rejects(codec.verify(50), /modo/);
  answer = false;
  await assert.rejects(codec.verify(10), /confirmó/);
});
test("empty mapping still requires a new firmware response", async () => {
  const codec = new FirmataSession(() => {});
  codec.version = "2.5";
  codec.replyCount = 1;
  await assert.rejects(codec.verify(10), /confirmó/);
  codec.write = (b) => {
    if (b[0] === 0xf9) queueMicrotask(() => codec.receive([0xf9, 2, 5]));
  };
  assert.equal((await codec.verify(50)).pins, 0);
});
test("autonomous signature is recognized across split serial packets, never reported as Firmata", () => {
  const codec = new FirmataSession(() => {});
  let id;
  codec.onAutonomous = (s) => (id = s);
  codec.receive(Buffer.from("boot\nLADDERLAB_PRO"));
  codec.receive(Buffer.from("GRAM:a1234567\r\n"));
  assert.equal(id, "a1234567");
  assert.equal(codec.ready, false);
});
test("board profiles exclude ESP32 flash, boot and input-only output pins, Pico includes GP0", () => {
  assert.ok(BOARDS.esp32 && BOARDS.pico && BOARDS.leonardo);
  assert.ok(pinsFor("pico").includes(0));
  assert.ok(!pinsFor("esp32", "%Q0.0").includes(34));
  for (const pin of [
    0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 24, 28, 29, 30, 31, 37, 38,
  ])
    assert.ok(!pinsFor("esp32").includes(pin));
  assert.throws(
    () => validateMapping({ "%Q0.0": { nombre: "X", pin: 34 } }, "esp32"),
    /no está disponible/,
  );
  validateMapping({ "%I0.0": { nombre: "X", pin: 34 } }, "esp32");
  validateMapping({ "%Q0.0": { nombre: "X", pin: 0 } }, "pico");
});
test("Arduino analog pins are assignable through Firmata without a new sketch", () => {
  assert.deepEqual(pinsFor("uno").slice(-6), [14, 15, 16, 17, 18, 19]);
  assert.equal(require("../public/project").pinLabel("uno", 14), "A0");
  assert.equal(require("../public/project").pinLabel("mega", 69), "A15");
  assert.equal(require("../public/project").pinLabel("nano", 20), "A6");
  validateMapping({ "%I0.0": { nombre: "A0", pin: 14, wiring: "external-high" } }, "uno");
  validateMapping({ "%Q0.0": { nombre: "A5", pin: 19 } }, "uno");
  validateMapping({ "%I8.0": { nombre: "A10", pin: 64, wiring: "external-high" } }, "mega");
  assert.ok(!pinsFor("nano", "%Q0.0").includes(20));
});
test("Nano A6/A7 use Firmata analog reports as BOOL inputs without a new sketch", () => {
  const writes = [], inputs = [], reports = [],
    codec = new FirmataSession(
      (bytes) => writes.push(bytes),
      (address, value, report) => {
        inputs.push([address, value]);
        reports.push(report);
      },
    );
  codec.capabilities = Array.from({ length: 22 }, () => [0, 1, 11]);
  codec.capabilities[20] = [2];
  codec.capabilities[21] = [2];
  codec.configure({ "%I0.0": { nombre: "A6", pin: 20, wiring: "external-high" } }, "nano");
  assert.ok(writes.some((bytes) => bytes[0] === 0xf4 && bytes[1] === 20 && bytes[2] === 2));
  assert.ok(writes.some((bytes) => bytes[0] === 0xc6 && bytes[1] === 1));
  codec.receive([0xe6, 0, 4]);
  assert.deepEqual(inputs, [["%I0.0", true]]);
  assert.equal(reports.at(-1).rawValue, 512);
  assert.equal(reports.at(-1).mode, 2);
});
test("autonomous export indexes Mega analog pins past the original 64-bit range", () => {
  const p = normalizeProject({
    board: "mega",
    tablaMapeo: {
      "%I8.0": { nombre: "A10", pin: 64, wiring: "external-high" },
      "%Q8.5": { nombre: "A15", pin: 69 },
    },
    rungs: [{ elementos: [
      { tipo: "contacto_no", direccion: "%I8.0" },
      { tipo: "bobina", direccion: "%Q8.5" },
    ], ramaParalela: [] }],
    plant: [],
  });
  const code = generate(p);
  assert.match(code, /I\[64\] =/);
  assert.match(code, /Q\[69\] =/);
  assert.match(code, /digitalRead\(64\)/);
  assert.match(code, /digitalWrite\(69/);
  const nanoCode = generate(normalizeProject({
    board: "nano",
    tablaMapeo: {
      "%I0.0": { nombre: "A6", pin: 20, wiring: "external-high" },
      "%Q0.0": { nombre: "Salida", pin: null },
    },
    rungs: [{ elementos: [
      { tipo: "contacto_no", direccion: "%I0.0" },
      { tipo: "bobina", direccion: "%Q0.0" },
    ], ramaParalela: [] }],
    plant: [],
  }));
  assert.match(nanoCode, /analogRead\(20\) >= 512/);
});
test("export signature is stable after save/reopen and changes with logic", () => {
  const p = { ...JSON.parse(new LadderEngine().exportarJSON()), board: "uno" };
  const code = generate(p),
    sig = signature(p);
  assert.match(code, /Serial.begin\(57600\)/);
  assert.match(code, /LADDERLAB_PROGRAM:/);
  assert.equal(signature(normalizeProject(p)), sig);
  p.rungs[0].elementos[0].tipo = "contacto_nc";
  assert.notEqual(signature(p), sig);
});
test("interactive images and free rail placement survive project files", () => {
  const p = {
    board: "uno",
    rungs: [],
    tablaMapeo: {},
    rails: { left: 45, right: 700 },
    plant: [
      create("image", {
        interactive: true,
        address: "%Q0.2",
        imageEffect: "both",
      }),
    ],
  };
  const result = normalizeProject(p);
  assert.equal(result.rails.right, 700);
  assert.equal(result.plant[0].interactive, true);
  assert.equal(result.plant[0].address, "%Q0.2");
  assert.equal(result.plant[0].imageEffect, "both");
  p.plant[0].address = "invalid";
  assert.throws(() => normalizeProject(p), /imagen interactiva/);
  p.plant[0].interactive = false;
  assert.equal(normalizeProject(p).plant[0].address, "");
});
test("connection errors have specific recovery instructions; permissions are never retried", () => {
  assert.equal(diagnosis(new Error("No responde a Firmata")).retry, true);
  assert.equal(diagnosis(new Error("EACCES permission denied")).retry, false);
  assert.match(diagnosis(new Error("Puerto ocupado")).action, /monitor serie/);
  assert.match(
    diagnosis(new Error("LADDERLAB_PROGRAM:12345678")).title,
    /autónomo/,
  );
});
test("automatic recovery identifies the same Arduino after its serial path changes", () => {
  const ports = [
    {
      path: "/dev/ttyACM1",
      vendorId: "2341",
      productId: "0043",
      serialNumber: "UNO-42",
    },
    { path: "/dev/ttyUSB0", vendorId: "1a86", productId: "7523" },
  ];
  assert.equal(
    selectRecoveryPort(ports, {
      path: "/dev/ttyACM0",
      serialNumber: "UNO-42",
    }).path,
    "/dev/ttyACM1",
  );
  assert.equal(
    selectRecoveryPort([ports[1]], { path: "/dev/ttyUSB9" }).path,
    "/dev/ttyUSB0",
  );
  assert.equal(selectRecoveryPort(ports, { path: "/dev/ttyS9" }), null);
  assert.equal(selectRecoveryPort([{ path: "/dev/ttyS4" }], {}), null);
  assert.equal(
    selectRecoveryPort(
      [{ path: "/dev/ttyS4", vendorId: "8086", productId: "51e3" }],
      {},
    ),
    null,
  );
});
test("Firmata repairs transient pin-state failures without changing the project", async () => {
  let replies = false;
  const codec = new FirmataSession((bytes) => {
    if (bytes[1] === 0x6d && replies)
      queueMicrotask(() =>
        codec.receive([
          0xf0,
          0x6e,
          bytes[2],
          bytes[2] === 13 ? 1 : 0,
          0,
          0xf7,
        ]),
      );
  });
  codec.capabilities = Array.from({ length: 14 }, () => [0, 1, 11]);
  setTimeout(() => (replies = true), 60);
  const result = await codec.repair(mapping, { attempts: 2, timeout: 50 });
  assert.equal(result.pins, 2);
  assert.equal(result.recovery.attempts, 2);
  assert.equal(result.recovery.corrected, true);
});
test("mixed inputs preserve physical stops while both start controls can drive logic", () => {
  const { mergeInputs } = require("../public/plant-engine");
  const objects = [
    create("button_no", { address: "%I0.0" }),
    create("button_nc", { address: "%I0.1" }),
    create("emergency", { address: "%I0.2" }),
  ];
  const result = mergeInputs(
    objects,
    { "%I0.0": false, "%I0.1": false, "%I0.2": true, "%I0.7": true },
    { "%I0.0": true, "%I0.1": true, "%I0.2": false },
  );
  assert.equal(result["%I0.0"], true);
  assert.equal(result["%I0.1"], false);
  assert.equal(result["%I0.2"], false);
  assert.equal(result["%I0.7"], true);
  assert.equal(
    mergeInputs(objects, { "%I0.0": true }, { "%I0.0": false })["%I0.0"],
    true,
  );
});
