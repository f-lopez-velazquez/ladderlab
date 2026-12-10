"use strict";
const path = require("node:path");
const http = require("node:http");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const express = require("express");
const { Server } = require("socket.io");
const { SerialPort } = require("serialport");
const { FirmataSession } = require("./public/firmata");
const { normalizeProject, BOARDS, devicesOf } = require("./public/project");
const { provision } = require("./scripts/arduino-provisioner.cjs");
const { AgentGroup } = require("./scripts/multi-board-agent.cjs");
const bridgePath = path.join(__dirname, "public", "firmware", "LadderLabBridge.ino");
const bridgeHash = () => createHash("sha256").update(readFileSync(bridgePath)).digest("hex");

const app = express(),
  server = http.createServer(app);
const PORT = Number(process.env.PORT || 3000),
  HOST = process.env.HOST || "127.0.0.1";
const allowedOrigins = new Set([
  "https://study-do.web.app",
  "https://study-do.firebaseapp.com",
  "https://zolvek.com.mx",
  ...(process.env.ALLOWED_ORIGINS || "").split(",").filter(Boolean),
]);
function originAllowed(origin) {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    return (
      allowedOrigins.has(url.origin) ||
      (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
        url.port === String(PORT))
    );
  } catch {
    return false;
  }
}
const io = new Server(server, {
  maxHttpBufferSize: 5e6,
  cors: { origin: (origin, cb) => cb(null, originAllowed(origin)) },
  allowRequest: (req, cb) => cb(null, originAllowed(req.headers.origin)),
});
app.use(express.static(path.join(__dirname, "public")));
app.get("/api/health", (_req, res) =>
  res.json({
    ok: true,
    service: "LadderLab USB agent",
    version: require("./package.json").version,
    platform: process.platform,
  }),
);
let port = null,
  codec = null,
  owner = null,
  boardId = null,
  deviceInfo = null,
  baudRate = null,
  connected = false,
  mapping = {},
  lastHeartbeat = 0,
  hardwareMisses = 0,
  pendingReject = null;
let closing = null;
let provisioningOwner = null;
const network = new AgentGroup(SerialPort,(owner,event,data)=>io.to(owner).emit(event,data),()=>Boolean(owner||provisioningOwner||closing));
function friendly(error) {
  const message = error?.message || String(error);
  if (/permission|access denied|EACCES/i.test(message))
    return "Sin permiso para abrir el puerto. Cierra Arduino IDE / monitor serie y revisa los permisos USB del sistema.";
  if (/busy|lock|in use/i.test(message))
    return "Puerto ocupado. Cierra el monitor serie u otra aplicación que lo esté utilizando.";
  if (/not found|ENOENT|cannot find/i.test(message))
    return "El puerto ya no existe. Reconecta el USB y vuelve a buscar los puertos.";
  return message;
}
async function closeHardware(reason = "Placa desconectada.") {
  if (closing) return closing;
  closing = (async () => {
    pendingReject?.(new Error(reason));
    pendingReject = null;
    const oldPort = port,
      oldCodec = codec,
      oldOwner = owner;
    connected = false;
    port = null;
    codec = null;
    owner = null;
    mapping = {};
    hardwareMisses = 0;
    boardId = null;
    baudRate = null;
    oldCodec?.stop();
    if (oldPort?.isOpen)
      await new Promise((resolve) =>
        oldPort.drain(() => oldPort.close(() => resolve())),
      );
    if (oldOwner)
      io.to(oldOwner).emit("hardwareEstado", {
        conectada: false,
        mensaje: reason,
      });
  })();
  try {
    await closing;
  } finally {
    closing = null;
  }
}
async function openHardware(socket, data) {
  if(network.owner || network.closing)throw new Error("Hay una red de placas abierta. Desconéctala antes de conectar otra placa.");
  if (owner && owner !== socket.id)
    throw new Error(
      "Otra pestaña está usando la placa. Desconéctala allí antes de continuar.",
    );
  if (
    !Object.hasOwn(BOARDS, data?.board) ||
    ![57600, 115200].includes(data?.baudRate)
  )
    throw new Error("Placa o velocidad no válida.");
  const ports = await SerialPort.list(),
    selected = ports.find((p) => p.path === data.path);
  if (!selected)
    throw new Error(
      "El puerto seleccionado ya no está disponible. Vuelve a buscar los puertos.",
    );
  // Recheck after enumeration: simultaneous clients must not acquire the same port.
  if(network.owner||network.closing)throw new Error("La red de placas está ocupada.");
  if (owner && owner !== socket.id)
    throw new Error("La placa está ocupada por otra pestaña.");
  if (owner)
    throw new Error(
      "Ya hay una conexión abierta o en curso. Desconéctala antes de continuar.",
    );
  if (closing)
    throw new Error(
      "El puerto se está cerrando. Intenta de nuevo en un momento.",
    );
  owner = socket.id;
  boardId = data.board;
  deviceInfo = {
    path: selected.path,
    manufacturer: selected.manufacturer,
    vendorId: selected.vendorId,
    productId: selected.productId,
    serialNumber: selected.serialNumber,
  };
  baudRate = data.baudRate;
  const device = new SerialPort({
    path: data.path,
    baudRate: data.baudRate,
    autoOpen: false,
  });
  port = device;
  device.on("error", (error) => {
    if (port === device) void closeHardware(friendly(error));
  });
  device.on("close", () => {
    if (port === device)
      void closeHardware(
        "USB desconectado. Reconecta la placa y selecciona su puerto.",
      );
  });
  try {
    await new Promise((resolve, reject) =>
      device.open((error) => (error ? reject(error) : resolve())),
    );
    if (port !== device || !socket.connected)
      throw new Error("Conexión cancelada.");
    await new Promise((resolve, reject) => {
      const done = (error) => {
        clearInterval(query);
        clearTimeout(timeout);
        pendingReject = null;
        error ? reject(error) : resolve();
      };
      const protocol = new FirmataSession(
        (bytes) => {
          if (device.isOpen)
            device.write(Buffer.from(bytes), (error) => {
              if (error && port === device) void closeHardware(friendly(error));
            });
        },
        (address, value, report) => {
          if (connected)
            io.to(socket.id).emit("estadoPlanta", {
              placaConectada: true,
              entradas: { [address]: value },
              reports: { [address]: report },
            });
        },
        () => done(),
      );
      protocol.onAutonomous = (id) =>
        done(new Error("LADDERLAB_PROGRAM:" + id));
      codec = protocol;
      device.on("data", (bytes) => protocol.receive(bytes));
      const query = setInterval(() => protocol.query(), 500),
        timeout = setTimeout(
          () =>
            done(
              new Error(
                "El puerto abre, pero la placa no responde a Firmata. Carga StandardFirmata y revisa la velocidad.",
              ),
            ),
          10000,
        );
      pendingReject = done;
      protocol.query();
    });
    connected = true;
    hardwareMisses = 0;
    lastHeartbeat = Date.now();
  } catch (error) {
    await closeHardware(friendly(error));
    if (device.isOpen)
      await new Promise((resolve) => device.close(() => resolve()));
    throw error;
  }
}
function requireOwner(socket) {
  if (!connected || owner !== socket.id)
    throw new Error("Conecta primero una placa desde esta pestaña.");
}
io.on("connection", (socket) => {
  const respond = (event, handler) =>
    socket.on(event, async (data, ack) => {
      if (typeof ack !== "function") return;
      try {
        ack({ ok: true, ...(await handler(data)) });
      } catch (error) {
        ack({ ok: false, error: friendly(error), code: error.code, details: error.details });
      }
    });
  respond("listarPuertos", async () => ({
    ports: (await SerialPort.list()).map(
      ({ path, manufacturer, vendorId, productId, serialNumber }) => ({
        path,
        manufacturer,
        vendorId,
        productId,
        serialNumber,
      }),
    ),
  }));
  respond("conectarPlaca", async (data) => {
    await openHardware(socket, data);
    return {
      conectada: true,
      version: codec.version,
      capabilities: codec.capabilities.length,
    };
  });
  respond("conectarPlacas",async data=>{
    if(owner||provisioningOwner)throw new Error("Desconecta la placa y espera a que termine cualquier preparación antes de abrir la red USB.");
    return network.open(socket.id,data?.project,data?.ports);
  });
  respond("desconectarPlaca", async () => {
    if(network.owner){network.require(socket.id);await network.close();return;}
    if (owner && owner !== socket.id)
      throw new Error("La placa pertenece a otra pestaña.");
    await closeHardware();
  });
  respond("sincronizarLadder", async (data) => {
    if(network.owner===socket.id)return network.configure(socket.id,data);
    requireOwner(socket);
    const program = normalizeProject(data);
    if(devicesOf(program).length>1)throw new Error("Este proyecto usa varias placas. Usa Conectar y verificar todas.");
    // Capabilities validate the selected pins; a profile change need not reopen USB.
    const verification = await codec.repair(program.tablaMapeo, {}, program.board);
    mapping = program.tablaMapeo;
    boardId = program.board;
    lastHeartbeat = Date.now();
    return {
      symbols: Object.keys(mapping).length,
      verification,
    };
  });
  respond("comprobarPlaca", async () => {
    if(network.owner===socket.id)return network.verify(socket.id);
    requireOwner(socket);
    const verification = await codec.verify();
    codec.query();
    hardwareMisses = 0;
    return { verification, version: codec.version, lastReply: codec.lastReply };
  });
  respond("diagnosticarHardware", async () => {
    const ports = (await SerialPort.list()).map(
      ({ path, manufacturer, vendorId, productId, serialNumber }) => ({
        path,
        manufacturer,
        vendorId,
        productId,
        serialNumber,
      }),
    );
    if(network.owner===socket.id){const g=network.group;return {connected:!!g?.ready,status:g?.ready?"ready":"checking",multi:true,multiBoardSupport:true,i2cSupport:true,ports,devices:g?.devices||[],firmware:g?.version||null,mapping:Object.values(g?.mapping||{}).filter(s=>s.pin!=null).length,agentVersion:require("./package.json").version,lastReply:g?.lastReply||0};}
    const visible = deviceInfo
      ? ports.some(
          (candidate) =>
            candidate.path === deviceInfo.path ||
            (deviceInfo.serialNumber &&
              candidate.serialNumber === deviceInfo.serialNumber),
        )
      : false;
    return {
      status: connected
        ? Date.now() - codec.lastReply > 6000
          ? "firmware-silent"
          : "ready"
        : ports.length
          ? "available"
          : "no-port",
      connected,
      visible,
      board: boardId,
      baudRate,
      device: deviceInfo,
      ports,
      firmware: codec?.version || null,
      firmwareIdentity: codec?.firmware || null,
      bridgeHash: bridgeHash(),
      agentVersion: require("./package.json").version,
      multiBoardSupport: true,
      i2cSupport: true,
      lastReply: codec?.lastReply || 0,
      mapping: Object.entries(mapping).filter(
        ([address, symbol]) => /^%[IQ]/.test(address) && symbol.pin != null,
      ).length,
      provisioning: Boolean(provisioningOwner),
    };
  });
  respond("prepararPlaca", async (data) => {
    if(network.owner||network.closing)throw new Error("Desconecta todas las placas de la aplicación antes de preparar una de ellas.");
    if (data?.firmwareHash && data.firmwareHash !== bridgeHash())
      throw new Error("Actualiza y reinicia el agente local: el puente no coincide con la versión de la web. No se ha grabado la placa.");
    if (provisioningOwner)
      throw new Error(
        provisioningOwner === socket.id
          ? "La preparación de esta placa ya está en curso."
          : "Otra pestaña está preparando una placa. Espera a que termine.",
      );
    if (!Object.hasOwn(BOARDS, data?.board))
      throw new Error("Selecciona un perfil de placa compatible.");
    const ports = await SerialPort.list(),
      selected = ports.find((candidate) => candidate.path === data?.path);
    if (!selected)
      throw new Error(
        "El puerto seleccionado ya no está disponible. Reconecta la placa y vuelve a buscar.",
      );
    if(data.serialNumber&&selected.serialNumber!==data.serialNumber)
      throw new Error("La identidad USB de este puerto cambió. Vuelve a seleccionar y localizar la placa antes de prepararla.");
    if (owner && owner !== socket.id)
      throw new Error("Otra pestaña está usando la placa.");
    if(network.owner||network.closing)throw new Error("La red de placas está ocupada. Desconéctala antes de preparar.");
    if (owner === socket.id) await closeHardware("Preparando firmware CodeGO.");
    provisioningOwner = socket.id;
    const progress = (update) =>
      io.to(socket.id).emit("preparacionArduino", {
        ...update,
        active: true,
      });
    try {
      const result = await provision({
        board: data.board,
        port: selected.path,
        bridgePath,
        networkRole:data.networkRole,
        onProgress: progress,
      });
      let available = selected;
      const started = Date.now();
      while (Date.now() - started < 20_000) {
        const current = await SerialPort.list();
        available =
          current.find(
            (candidate) =>
              candidate.path === selected.path ||
              (selected.serialNumber &&
                candidate.serialNumber === selected.serialNumber),
          );
        if (!available && selected.vendorId) {
          const sameUsb = current.filter(
            (candidate) =>
              candidate.vendorId?.toLowerCase() ===
                selected.vendorId.toLowerCase() &&
              candidate.productId?.toLowerCase() ===
                selected.productId?.toLowerCase(),
          );
          if (sameUsb.length === 1) available = sameUsb[0];
        }
        if (available) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      if (!available)
        throw new Error(
          "El firmware se cargó, pero la placa no reapareció como puerto USB. Desconéctala, vuelve a conectarla y pulsa Conectar y verificar.",
        );
      progress({
        phase: "done",
        message: "Placa preparada. Verificando comunicación Firmata…",
        percent: 100,
      });
      return {
        prepared: true,
        path: available.path,
        board: data.board,
        fqbn: result.fqbn,
        core: result.core,
        cliVersion: result.cliVersion,
      };
    } finally {
      provisioningOwner = null;
    }
  });
  socket.on("escribirSalidas", (data) => {
    if(network.owner===socket.id){try{if(data?.salidas&&typeof data.salidas==='object')network.outputs(socket.id,data.salidas);}catch(e){void network.close(e.message);}return;}
    if (
      !connected ||
      owner !== socket.id ||
      !data?.salidas ||
      typeof data.salidas !== "object"
    )
      return;
    const values = {};
    for (const address of Object.keys(mapping))
      if (address.startsWith("%Q"))
        values[address] =
          data.salidas[address] === true || data.salidas[address] === 1;
    codec.outputs(values);
    lastHeartbeat = Date.now();
  });
  socket.on("escribirPin", (data) => {
    if (
      connected &&
      owner === socket.id &&
      Object.entries(mapping).some(
        ([a, s]) => a.startsWith("%Q") && s.pin === data?.pin,
      ) &&
      [0, 1].includes(data?.valor)
    ) {
      codec.output(data.pin, data.valor);
      lastHeartbeat = Date.now();
    }
  });
  socket.on("detener", () => {
    network.stop(socket.id);
    if (owner === socket.id) codec?.stop();
  });
  socket.on("disconnect", () => {
    if(network.owner===socket.id)void network.close("La aplicación cerró la red USB.");
    if (owner === socket.id)
      void closeHardware("La aplicación cerró la conexión.");
  });
});
// A stalled browser must not leave the last requested outputs latched indefinitely.
const watchdog = setInterval(() => {
  network.monitor();
  if (connected && Date.now() - lastHeartbeat > 2000) {
    codec?.stop();
    lastHeartbeat = Date.now();
  }
}, 500);
// The local agent supervises the board independently from browser visibility.
const hardwareMonitor = setInterval(() => {
  if (!connected || !codec) return;
  codec.query();
  if (Date.now() - codec.lastReply <= 6000) {
    hardwareMisses = 0;
    return;
  }
  hardwareMisses++;
  if (hardwareMisses >= 2)
    void closeHardware(
      "La placa dejó de responder al monitor del agente. Salidas detenidas; se iniciará la recuperación.",
    );
}, 2000);
server.listen(PORT, HOST, () =>
  console.log(
    `LadderLab: http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}\nAgente USB listo. Selecciona un puerto desde Conectar Arduino. No se abre hardware automáticamente.`,
  ),
);
async function shutdown() {
  clearInterval(watchdog);
  clearInterval(hardwareMonitor);
  await network.close("Agente detenido.");
  await closeHardware("Agente detenido.");
  io.close();
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
