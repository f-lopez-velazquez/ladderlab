"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const CLI_VERSION = "1.5.1";
const ESP32_INDEX =
  "https://espressif.github.io/arduino-esp32/package_esp32_index.json";
const BOARD_TARGETS = Object.freeze({
  uno_r4_wifi: {core:"arduino:renesas_uno",variants:["arduino:renesas_uno:unor4wifi"]},
  nano_esp32: {core:"arduino:esp32",variants:["arduino:esp32:nano_nora:PinNumbers=default,USBMode=default"]},
  nano_every: {core:"arduino:megaavr",variants:["arduino:megaavr:nona4809:mode=off"]},
  nano_33_iot: {core:"arduino:samd",variants:["arduino:samd:nano_33_iot"]},
  nano_rp2040_connect: {core:"arduino:mbed_nano",variants:["arduino:mbed_nano:nanorp2040connect"]},
  mkr_wifi_1010: {core:"arduino:samd",variants:["arduino:samd:mkrwifi1010"]},
  uno: {
    core: "arduino:avr",
    variants: ["arduino:avr:uno"],
  },
  nano: {
    core: "arduino:avr",
    variants: [
      "arduino:avr:nano:cpu=atmega328",
      "arduino:avr:nano:cpu=atmega328old",
    ],
  },
  mega: {
    core: "arduino:avr",
    variants: ["arduino:avr:mega:cpu=atmega2560"],
  },
  leonardo: {
    core: "arduino:avr",
    variants: ["arduino:avr:leonardo"],
  },
  esp32: {
    core: "esp32:esp32",
    variants: ["esp32:esp32:esp32"],
    additionalUrl: ESP32_INDEX,
  },
  pico: {
    core: "arduino:mbed_rp2040",
    variants: ["arduino:mbed_rp2040:pico"],
  },
});

function defaultToolRoot() {
  if (process.env.CODEGO_TOOL_DIR)
    return path.resolve(process.env.CODEGO_TOOL_DIR);
  const base =
    process.platform === "win32"
      ? process.env.LOCALAPPDATA || os.tmpdir()
      : process.platform === "darwin"
        ? path.join(os.homedir(), "Library", "Caches")
        : process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
  return path.join(base, "codego-industrial", "arduino");
}

function distribution(platform = process.platform, arch = process.arch) {
  const cpu = {
    x64: "64bit",
    ia32: "32bit",
    arm64: "ARM64",
    arm: "ARMv7",
  }[arch];
  const system = { linux: "Linux", darwin: "macOS", win32: "Windows" }[
    platform
  ];
  if (!cpu || !system)
    throw new Error(
      `Arduino CLI no ofrece una descarga automática para ${platform}/${arch}. Instálalo manualmente y define CODEGO_ARDUINO_CLI.`,
    );
  const extension = platform === "win32" ? ".zip" : ".tar.gz";
  return {
    filename: `arduino-cli_${CLI_VERSION}_${system}_${cpu}${extension}`,
    executable: platform === "win32" ? "arduino-cli.exe" : "arduino-cli",
    extension,
  };
}

function cleanOutput(value) {
  return String(value || "")
    .replace(/[\u001b\u009b][[\]()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, "")
    .replace(/(?:[A-Za-z]:)?[^\s:'\"]*(?:codego-industrial|arduino)[^\s:'\"]*/gi, "carpeta de herramientas")
    .trim()
    .slice(-3000);
}

function run(executable, args, options = {}) {
  const timeout = options.timeout || 10 * 60_000;
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd: options.cwd,
      env: {
        ...process.env,
        ARDUINO_UPDATER_ENABLE_NOTIFICATION: "false",
        ...options.env,
      },
      windowsHide: true,
      shell: false,
    });
    let stdout = "",
      stderr = "";
    const collect = (kind, chunk) => {
      const text = chunk.toString();
      if (kind === "stdout") stdout = (stdout + text).slice(-20_000);
      else stderr = (stderr + text).slice(-20_000);
      options.onOutput?.(cleanOutput(text));
    };
    child.stdout.on("data", (chunk) => collect("stdout", chunk));
    child.stderr.on("data", (chunk) => collect("stderr", chunk));
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("La operación de Arduino excedió el tiempo permitido."));
    }, timeout);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve({ stdout, stderr });
      const detail = cleanOutput(stderr || stdout);
      const error = new Error(
        detail || `Arduino CLI terminó con código ${code}.`,
      );
      error.code = code;
      reject(error);
    });
  });
}

async function download(url, destination, maxBytes = 120 * 1024 * 1024) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok)
    throw new Error(`No se pudo descargar la herramienta oficial (${response.status}).`);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > maxBytes)
    throw new Error("La descarga oficial supera el tamaño esperado.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > maxBytes)
    throw new Error("La descarga oficial está vacía o supera el tamaño esperado.");
  await fs.writeFile(destination, bytes, { mode: 0o600 });
  return bytes;
}

async function installCli(toolRoot, emit) {
  const dist = distribution(),
    binDir = path.join(toolRoot, "bin"),
    cliPath = path.join(binDir, dist.executable);
  try {
    await fs.access(cliPath);
    await run(cliPath, ["version"], { timeout: 15_000 });
    return cliPath;
  } catch {}
  await fs.mkdir(binDir, { recursive: true });
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "codego-cli-"));
  try {
    emit("tool", "Descargando Arduino CLI oficial…", 8);
    const release = `https://github.com/arduino/arduino-cli/releases/download/v${CLI_VERSION}`;
    const archive = path.join(temp, dist.filename),
      checksumFile = path.join(temp, "checksums.txt");
    const [archiveBytes, checksumBytes] = await Promise.all([
      download(`${release}/${dist.filename}`, archive),
      download(`${release}/${CLI_VERSION}-checksums.txt`, checksumFile, 64 * 1024),
    ]);
    const checksumText = checksumBytes.toString("utf8"),
      line = checksumText
        .split(/\r?\n/)
        .find((entry) => entry.trim().endsWith(dist.filename)),
      expected = line?.trim().split(/\s+/)[0]?.toLowerCase(),
      actual = crypto.createHash("sha256").update(archiveBytes).digest("hex");
    if (!expected || !/^[0-9a-f]{64}$/.test(expected) || actual !== expected)
      throw new Error(
        "La firma SHA-256 de Arduino CLI no coincide; se canceló la instalación.",
      );
    emit("tool", "Descarga oficial verificada. Instalando la herramienta privada…", 14);
    if (dist.extension === ".zip") {
      await run(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "Expand-Archive -LiteralPath $args[0] -DestinationPath $args[1] -Force",
          archive,
          binDir,
        ],
        { timeout: 60_000 },
      );
    } else {
      await run("tar", ["-xzf", archive, "-C", binDir], { timeout: 60_000 });
    }
    await fs.chmod(cliPath, 0o755).catch(() => null);
    await run(cliPath, ["version"], { timeout: 15_000 });
    return cliPath;
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

async function findCli(toolRoot, emit) {
  const configured = process.env.CODEGO_ARDUINO_CLI;
  if (configured) {
    const resolved = path.resolve(configured);
    await run(resolved, ["version"], { timeout: 15_000 });
    return resolved;
  }
  try {
    await run("arduino-cli", ["version"], { timeout: 15_000 });
    return "arduino-cli";
  } catch {
    return installCli(toolRoot, emit);
  }
}

async function configureCli(cli, toolRoot, additionalUrl) {
  const configDir = path.join(toolRoot, "config"),
    configFile = path.join(configDir, "arduino-cli.yaml"),
    dataDir = path.join(toolRoot, "data"),
    downloadsDir = path.join(toolRoot, "downloads"),
    userDir = path.join(toolRoot, "user");
  await Promise.all(
    [configDir, dataDir, downloadsDir, userDir].map((dir) =>
      fs.mkdir(dir, { recursive: true }),
    ),
  );
  try {
    await fs.access(configFile);
  } catch {
    await run(cli, ["config", "init", "--overwrite", "--dest-dir", configDir]);
  }
  const base = ["--config-file", configFile, "config", "set"];
  await run(cli, [...base, "directories.data", dataDir]);
  await run(cli, [...base, "directories.downloads", downloadsDir]);
  await run(cli, [...base, "directories.user", userDir]);
  await run(cli, [...base, "updater.enable_notification", "false"]);
  if (additionalUrl)
    await run(cli, [
      "--config-file",
      configFile,
      "config",
      "add",
      "board_manager.additional_urls",
      additionalUrl,
    ]).catch(async (error) => {
      if (!/already|duplicate|ya existe/i.test(error.message)) throw error;
    });
  return configFile;
}

function cliArgs(configFile, args) {
  return ["--config-file", configFile, "--no-color", ...args];
}

async function prepareSketch(bridgePath,board,role) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "codego-bridge-")),
    sketchDir = path.join(temp, "LadderLabBridge");
  await fs.mkdir(sketchDir);
  const prefix=require("../public/project").firmwarePrefix(board,role||{role:"usb"});
  await fs.writeFile(path.join(sketchDir,"LadderLabBridge.ino"),prefix+await fs.readFile(bridgePath,"utf8"));
  return { temp, sketchDir };
}

async function provision(options) {
  require("../public/project").firmwarePrefix(options.board,options.networkRole||{role:"usb"});
  const target = BOARD_TARGETS[options.board];
  if (!target) throw new Error("Selecciona un perfil de placa compatible.");
  if (!options.port || typeof options.port !== "string")
    throw new Error("Selecciona el puerto USB de la placa.");
  let lastDetailAt = 0;
  const emit = (phase, message, percent, detail = "") => {
    if (detail && Date.now() - lastDetailAt < 250) return;
    if (detail) lastDetailAt = Date.now();
    options.onProgress?.({ phase, message, percent, detail: cleanOutput(detail) });
  };
  const toolRoot = options.toolRoot || defaultToolRoot();
  emit("tool", "Comprobando las herramientas de preparación…", 3);
  const cli = await findCli(toolRoot, emit),
    configFile = await configureCli(cli, toolRoot, target.additionalUrl);
  emit("core", `Preparando el soporte ${target.core}…`, 20);
  await run(cli, cliArgs(configFile, ["core", "update-index"]), {
    timeout: 5 * 60_000,
    onOutput: (line) => line && emit("core", "Actualizando catálogo de placas…", 25, line),
  });
  let installed = "";
  try {
    installed = (
      await run(cli, cliArgs(configFile, ["core", "list"]))
    ).stdout;
  } catch {}
  if (
    !installed
      .split(/\r?\n/)
      .some((line) => line.trim().startsWith(target.core + " "))
  ) {
    emit("core", `Instalando ${target.core}; la primera vez puede tardar…`, 30);
    await run(cli, cliArgs(configFile, ["core", "install", target.core]), {
      timeout: 20 * 60_000,
      onOutput: (line) => line && emit("core", `Instalando ${target.core}…`, 38, line),
    });
  }
  const { temp, sketchDir } = await prepareSketch(options.bridgePath,options.board,options.networkRole);
  let lastError;
  try {
    for (const [index, fqbn] of target.variants.entries()) {
      try {
        emit(
          "compile",
          index ? "Probando el bootloader antiguo de Nano…" : "Compilando el puente CodeGO…",
          54,
        );
        await run(cli, cliArgs(configFile, ["compile", "--fqbn", fqbn, sketchDir]), {
          timeout: 10 * 60_000,
          onOutput: (line) => line && emit("compile", "Compilando el puente CodeGO…", 64, line),
        });
        emit("upload", "Cargando y verificando el firmware en la placa…", 76);
        await run(
          cli,
          cliArgs(configFile, [
            "upload",
            "--verify",
            "--port",
            options.port,
            "--fqbn",
            fqbn,
            sketchDir,
          ]),
          {
            timeout: 2 * 60_000,
            onOutput: (line) => line && emit("upload", "Cargando firmware en la placa…", 86, line),
          },
        );
        emit("reconnect", "Firmware cargado. Esperando que la placa reinicie…", 94);
        return { cliVersion: CLI_VERSION, core: target.core, fqbn };
      } catch (error) {
        lastError = error;
        if (index === target.variants.length - 1) throw error;
      }
    }
    throw lastError;
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

module.exports = {
  BOARD_TARGETS,
  CLI_VERSION,
  cleanOutput,
  defaultToolRoot,
  distribution,
  provision,
};
