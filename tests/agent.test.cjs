const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
global.WebSocket = require("ws");
const io = require("../public/vendor/socket.io.min.js");
const { LadderEngine } = require("../public/ladder-engine");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const port = 31240 + Math.floor(Math.random() * 1000),
  url = `http://127.0.0.1:${port}`;
let output = "";
const agent = spawn(
  process.execPath,
  [
    "--require",
    path.join(__dirname, "mock-serialport.cjs"),
    "--require",
    path.join(__dirname, "mock-arduino-provisioner.cjs"),
    "server.js",
  ],
  {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: String(port) },
  },
);
agent.stdout.on("data", (data) => (output += data.toString()));
agent.stderr.on("data", (data) => (output += data.toString()));
const connect = () =>
  new Promise((resolve, reject) => {
    const client = io(url, { reconnection: false, transports: ["websocket"] });
    client.once("connect", () => resolve(client));
    client.once("connect_error", reject);
  });
const rpc = (client, event, data = {}) =>
  new Promise((resolve, reject) =>
    client
      .timeout(1500)
      .emit(event, data, (error, result) =>
        error ? reject(error) : resolve(result),
      ),
  );
test("agente: enumeración de clones, handshake, mapeo, propiedad exclusiva, entradas y watchdog", async (t) => {
  t.after(() => agent.kill("SIGTERM"));
  for (let i = 0; i < 80 && !output.includes("Agente USB listo"); i++)
    await delay(50);
  assert.match(output, /Agente USB listo/);
  const a = await connect(),
    b = await connect();
  t.after(() => {
    a.disconnect();
    b.disconnect();
  });
  const ports = await rpc(a, "listarPuertos");
  assert.equal(ports.ports[0].vendorId, "1a86");
  assert.equal(
    (
      await rpc(a, "conectarPlaca", {
        path: "/not-listed",
        baudRate: 57600,
        board: "uno",
      })
    ).ok,
    false,
  );
  assert.equal(
    (
      await rpc(a, "conectarPlaca", {
        path: "/mock/CH340",
        baudRate: 57600,
        board: "uno",
      })
    ).ok,
    true,
  );
  assert.equal(
    (
      await rpc(b, "conectarPlaca", {
        path: "/mock/CH340",
        baudRate: 57600,
        board: "uno",
      })
    ).ok,
    false,
  );
  const project = {
    ...JSON.parse(new LadderEngine().exportarJSON()),
    board: "uno",
  };
  assert.equal((await rpc(b, "sincronizarLadder", project)).ok, false);
  const input = new Promise((resolve) => a.once("estadoPlanta", resolve));
  assert.equal((await rpc(a, "sincronizarLadder", project)).ok, true);
  const report = await input;
  assert.equal(report.entradas["%I0.0"], false); // raw HIGH = released with pull-up
  assert.equal(report.reports["%I0.0"].raw, true);
  a.emit("escribirSalidas", { salidas: { "%Q0.0": true } });
  await delay(100);
  assert.match(output, /PIN_WRITE \[145,32,0\]/);
  const feedback = await rpc(a, "comprobarPlaca");
  assert.equal(feedback.ok, true);
  assert.equal(feedback.verification.states[13].value, 1);
  assert.equal(feedback.verification.states[13].mode, 1);
  const diagnostic = await rpc(a, "diagnosticarHardware");
  assert.equal(diagnostic.ok, true);
  assert.equal(diagnostic.status, "ready");
  assert.equal(diagnostic.device.path, "/mock/CH340");
  assert.equal(diagnostic.baudRate, 57600);
  assert.equal(diagnostic.mapping, 6);
  assert.match(diagnostic.bridgeHash, /^[0-9a-f]{64}$/);
  const analogProject = structuredClone(project);
  analogProject.tablaMapeo['%Q0.0'].pin = 14;
  const unsupported = await rpc(a, 'sincronizarLadder', analogProject);
  assert.equal(unsupported.ok, false);
  assert.equal(unsupported.code, 'FIRMWARE_PIN_UNSUPPORTED');
  assert.match(unsupported.error, /A0 \(D14\)/);
  assert.equal(unsupported.details.unsupported[0].pin, 14);
  a.emit("detener");
  await delay(40);
  assert.equal(
    (await rpc(a, "comprobarPlaca")).ok,
    true,
    "Stop retains connection and modes",
  );
  const remapped = structuredClone(project);
  remapped.tablaMapeo["%I0.0"].pin=7;
  remapped.board="nano";
  const remapReply=await rpc(a,"sincronizarLadder",remapped);
  assert.equal(remapReply.ok,true);
  assert.equal(remapReply.verification.states[7].mode,11);
  assert.equal((await rpc(a,"comprobarPlaca")).ok,true,"Mapping and profile changes retain the same connection");
  assert.equal((await rpc(a,"sincronizarLadder",project)).ok,true);
  const invalid = structuredClone(project);
  invalid.tablaMapeo["%Q0.0"].pin = 2;
  assert.equal((await rpc(a, "sincronizarLadder", invalid)).ok, false);
  output = "";
  b.emit("escribirSalidas", { salidas: { "%Q0.0": true } });
  await delay(100);
  assert.equal(output.includes("PIN_WRITE"), false);
  await delay(2500);
  assert.match(output, /PIN_WRITE \[145,0,0\]/);
  assert.equal((await rpc(a, "desconectarPlaca")).ok, true);
  const mismatch = await rpc(a, 'prepararPlaca', {
    path: '/mock/CH340', board: 'uno', firmwareHash: 'outdated',
  });
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.error, /No se ha grabado/);
  const provisioningProgress = new Promise((resolve) =>
    a.once("preparacionArduino", resolve),
  );
  const prepared = await rpc(a, "prepararPlaca", {
    path: "/mock/CH340",
    board: "uno",
    firmwareHash: diagnostic.bridgeHash,
  });
  assert.equal(prepared.ok, true);
  assert.equal(prepared.path, "/mock/CH340");
  assert.equal(prepared.fqbn, "test:uno");
  assert.equal((await provisioningProgress).phase, "compile");
  assert.equal(
    (
      await rpc(b, "conectarPlaca", {
        path: "/mock/CH340",
        baudRate: 57600,
        board: "nano",
      })
    ).ok,
    true,
  );
  const health = await (await fetch(url + "/api/health")).json();
  assert.equal(health.ok, true);
  assert.equal((await rpc(b, 'sincronizarLadder', analogProject)).ok, true,
    'updated bridge accepts A0 without remapping the project');
  const analogFeedback = await rpc(b, 'comprobarPlaca');
  assert.equal(analogFeedback.verification.states[14].mode, 1);
});
