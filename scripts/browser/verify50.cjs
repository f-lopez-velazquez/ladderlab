"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const port = 9325;
const appUrl = process.env.CODEGO_VERIFY_URL || "http://127.0.0.1:3000/";
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "codego-500-chrome-"));
const chromium = spawn(
  process.env.CHROMIUM || "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function targets() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json`);
      if (response.ok) return response.json();
    } catch {}
    await delay(100);
  }
  throw new Error("Chromium no abrió el puerto de verificación.");
}

(async () => {
  const page = (await targets()).find((target) => target.type === "page");
  assert.ok(page?.webSocketDebuggerUrl, "No se encontró una pestaña Chromium");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let request = 0;
  const pending = new Map();
  const exceptions = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    if (message.method === "Runtime.exceptionThrown")
      exceptions.push(message.params.exceptionDetails.text);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++request;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails)
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  try {
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 960,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const targetUrl = new URL(appUrl);
    targetUrl.searchParams.set("verify", "500");
    await send("Page.navigate", { url: targetUrl.href });
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await evaluate("document.readyState === 'complete' && Boolean(window.CODEGO_BRIDGE)")) break;
      await delay(100);
    }
    const project = fs.readFileSync(
      path.resolve(__dirname, "../../private/cruce-cuatro-semaforos.ladder"),
      "utf8",
    );
    assert.equal(
      await evaluate(`CODEGO_BRIDGE.cargarProgramaLadder(${JSON.stringify(project)})`),
      true,
    );
    await evaluate(`document.querySelector('[data-view="ladder"]')?.click()`);
    await delay(100);
    const initialGuide = await evaluate(`(()=>{const guide=document.querySelector('#library-guide');return{hidden:guide.hidden,open:guide.dataset.open||"",selected:document.querySelectorAll('.library-entry.guide-selected').length}})()`);
    assert.equal(initialGuide.hidden, true);
    assert.equal(initialGuide.selected, 0);
    const timer = await evaluate(`(()=>{const e=document.querySelector('.library-tool[data-type="temporizador_ton"]');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await delay(100);
    await send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: timer.x,
      y: timer.y,
    });
    await delay(250);
    assert.equal(
      await evaluate(`document.querySelector('#library-guide').hidden`),
      true,
      "La guía no debe abrirse al pasar el cursor",
    );
    await evaluate(`document.querySelector('.library-info[data-help-type="temporizador_ton"]').click()`);
    await delay(80);
    const desktop = await evaluate(`(()=>{const guide=document.querySelector('#library-guide');return{version:document.querySelector('.app-version')?.textContent,guide:guide?.textContent,visible:guide&&!guide.hidden&&getComputedStyle(guide).display!=='none',waves:guide?.querySelectorAll('.demo-wave').length,scanAnimation:getComputedStyle(guide.querySelector('.demo-scan')).animationName,canvasHelp:document.querySelectorAll('.ladder-cell .element-help').length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,diagnostics:document.querySelector('#diagnostics-summary')?.textContent}})()`);
    assert.equal(desktop.version.trim(), "Versión 5.0");
    assert.match(desktop.guide, /TON.*PT.*Q/s);
    assert.equal(desktop.visible, true);
    assert.equal(desktop.waves, 3);
    assert.equal(desktop.scanAnimation, "component-demo-scan");
    assert.equal(desktop.canvasHelp, 0);
    assert.ok(desktop.overflow <= 1, `Overflow escritorio: ${desktop.overflow}`);
    assert.equal(desktop.diagnostics, "Programa válido");
    const shot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/codego-501-compact-guide.png", shot.data, "base64");
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    const reducedMotion = await evaluate(
      `getComputedStyle(document.querySelector('#library-guide .demo-scan')).animationName`,
    );
    assert.equal(reducedMotion, "none");
    await send("Emulation.setEmulatedMedia", { features: [] });
    await evaluate(`document.querySelector('#library-guide .library-guide-close').click()`);
    assert.deepEqual(
      await evaluate(`(()=>{const guide=document.querySelector('#library-guide');return{hidden:guide.hidden,expanded:document.querySelector('.library-info[data-help-type="temporizador_ton"]').getAttribute('aria-expanded')}})()`),
      { hidden: true, expanded: "false" },
    );
    await evaluate(`document.querySelector('[data-view="plant"]')?.click();document.querySelector('#toggle-run')?.click()`);
    await delay(180);
    await evaluate(`plantEditor.controlAddress('%I0.0',true)`);
    await delay(60);
    await evaluate(`plantEditor.controlAddress('%I0.0',false)`);
    await delay(100);
    const traffic = await evaluate(`(()=>{const state=plantEditor.snapshot().objects;return{running,nsGreen:engine.leerValor('%Q0.2'),ewRed:engine.leerValor('%Q0.3'),signals:project.plant.filter(o=>o.type==='traffic').map(o=>({label:o.label,...state[o.id]}))}})()`);
    assert.equal(traffic.running, true);
    assert.equal(traffic.nsGreen, true);
    assert.equal(traffic.ewRed, true);
    assert.equal(traffic.signals.length, 4);
    assert.equal(traffic.signals.filter((signal) => signal.green).length, 2);
    assert.equal(traffic.signals.filter((signal) => signal.red).length, 2);
    const plantShot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/codego-500-traffic.png", plantShot.data, "base64");
    await evaluate(`document.querySelector('#toggle-run')?.click()`);
    await delay(80);
    const guided = await evaluate(`(()=>{LadderDiagnostics.reportRuntime('verify-guide','Fallo de navegador simulado.','Recarga guiada.','warning');ladderStudio.diagnose(true);const text=document.querySelector('#diagnostics-list').textContent;LadderDiagnostics.clearRuntime('verify-guide');ladderStudio.diagnose();return text})()`);
    assert.match(guided, /Fallo de navegador simulado/);
    assert.match(guided, /Solución: Recarga guiada/);
    const latchCase = {
      version: "4.0.0",
      nombre: "Caso SET después de TOF",
      board: "uno",
      tablaMapeo: {
        "%I0.0": { nombre: "S1_MARCHA", pin: null },
        "%Q0.0": { nombre: "KM1_MOTOR", pin: null },
        "T0.0": { nombre: "RETARDO", pin: null },
      },
      plant: [],
      rungs: [{
        id: "r",
        freeLayout: true,
        elementos: [
          { id: "i", tipo: "contacto_no", direccion: "%I0.0", x: 100, y: 100 },
          { id: "t", tipo: "temporizador_tof", direccion: "T0.0", presetMs: 100, x: 300, y: 100 },
          { id: "s", tipo: "bobina_set", direccion: "%Q0.0", x: 500, y: 100 },
        ],
        ramaParalela: [],
        connections: [
          { from: "L", to: "i" }, { from: "i", to: "t" },
          { from: "t", to: "s" }, { from: "s", to: "R" },
        ],
      }],
    };
    assert.equal(
      await evaluate(`CODEGO_BRIDGE.cargarProgramaLadder(${JSON.stringify(JSON.stringify(latchCase))})`),
      true,
    );
    await evaluate(`document.querySelector('[data-view="ladder"]')?.click()`);
    await delay(80);
    await evaluate(`(()=>{engine.forzarEntrada('%I0.0',true);engine.ejecutarCiclo(0);engine.forzarEntrada('%I0.0',false);engine.ejecutarCiclo(10);engine.ejecutarCiclo(120);updateLive();ladderStudio.updateLive();ladderStudio.diagnose(true)})()`);
    const latch = await evaluate(`(()=>{const p=CODEGO_BRIDGE.obtenerEstado().project;const timer=p.rungs[0].elementos.find(e=>e.tipo.startsWith('temporizador'));const set=p.rungs[0].elementos.find(e=>e.tipo==='bobina_set');const cell=document.querySelector('[data-element="'+set.id+'"]');return{timerAddress:timer.direccion,timerQ:engine.leerValor(timer.direccion),outputQ:engine.leerValor(set.direccion),powered:engine.inputTrace[set.id],wireAfterSet:[...document.querySelectorAll('[data-wire]')].find(w=>w.dataset.from===set.id)?.classList.contains('live'),stored:cell?.classList.contains('stored-on'),active:cell?.classList.contains('activo'),badge:cell?.querySelector('.logic-state')?.textContent,diagnostic:document.querySelector('#diagnostics-list')?.textContent}})()`);
    assert.equal(latch.timerAddress, "T1.0");
    assert.equal(latch.timerQ, false);
    assert.equal(latch.outputQ, true);
    assert.equal(latch.powered, false);
    assert.equal(latch.wireAfterSet, false);
    assert.equal(latch.stored, true);
    assert.equal(latch.active, false);
    assert.match(latch.badge, /MEMORIA.*Q=1/);
    assert.match(latch.diagnostic, /usa SET después de T1\.0/);
    assert.match(latch.diagnostic, /Solución: Cambia SET por Bobina normal/);
    const latchShot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/codego-501-set-memory.png", latchShot.data, "base64");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await delay(100);
    const mobile = await evaluate(`(()=>{const guide=document.querySelector('#library-guide');return{overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,version:document.querySelector('.app-version')?.textContent,errors:document.querySelectorAll('.diagnostic.error').length,guideVisible:guide&&!guide.hidden&&getComputedStyle(guide).display!=='none',guideOverflow:guide.scrollWidth-guide.clientWidth}})()`);
    assert.ok(mobile.overflow <= 1, `Overflow móvil: ${mobile.overflow}`);
    assert.ok(mobile.guideOverflow <= 1, `Overflow de la guía móvil: ${mobile.guideOverflow}`);
    assert.equal(mobile.guideVisible, false);
    assert.equal(mobile.version.trim(), "Versión 5.0");
    assert.equal(exceptions.length, 0, exceptions.join("; "));
    console.log(JSON.stringify({ appUrl: targetUrl.href, initialGuide, desktop, reducedMotion, traffic, latch, mobile, exceptions, screenshots: ["/tmp/codego-501-compact-guide.png", "/tmp/codego-500-traffic.png", "/tmp/codego-501-set-memory.png"] }, null, 2));
  } finally {
    socket.close();
    chromium.kill("SIGTERM");
    await delay(200);
    fs.rmSync(profile, { recursive: true, force: true });
  }
})().catch((error) => {
  chromium.kill("SIGTERM");
  fs.rmSync(profile, { recursive: true, force: true });
  console.error(error);
  process.exitCode = 1;
});
