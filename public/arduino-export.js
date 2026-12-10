(function (root) {
  const timerSlot = (address) => {
    const canonical = /^T([1-8])\.([0-7])$/.exec(address);
    if (canonical)
      return (Number(canonical[1]) - 1) * 8 + Number(canonical[2]);
    return Number(address.slice(1));
  };
  const timerAddresses = (project) =>
    [
      ...new Set(
        project.rungs.flatMap((rung) =>
          [...rung.elementos, ...rung.ramaParalela]
            .flatMap((element) => [element.direccion, element.resetAddress])
            .filter(
              (address) =>
                typeof address === "string" && address.startsWith("T"),
            ),
        ),
      ),
    ].sort((a, b) => timerSlot(a) - timerSlot(b));
  const counterAddresses = (project) =>
    [
      ...new Set(
        project.rungs.flatMap((rung) =>
          [...rung.elementos, ...rung.ramaParalela]
            .flatMap((element) => [element.direccion, element.resetAddress])
            .filter(
              (address) =>
                typeof address === "string" && /^C\d+$/.test(address),
            ),
        ),
      ),
    ].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  function projectSchema() {
    return typeof module !== "undefined" && module.exports
      ? require("./project.js")
      : root.LadderProject;
  }
  function analyze(project) {
    const p = projectSchema().normalizeProject(project),
      timers = timerAddresses(p),
      counters = counterAddresses(p),
      boardRam = projectSchema().BOARDS[p.board].ram ||
        {
          uno: 2048,
          nano: 2048,
          leonardo: 2560,
          mega: 8192,
          esp32: 327680,
          pico: 270336,
        }[p.board] || 2048,
      // Estimación conservadora; las bibliotecas y la pila se suman al compilar.
      staticBytes =
        384 + Math.max(1, timers.length) * 12 + Math.max(1, counters.length) * 8;
    return {
      timers,
      counters,
      timerCount: timers.length,
      counterCount: counters.length,
      allocatedTimers: Math.max(1, timers.length),
      allocatedCounters: Math.max(1, counters.length),
      staticBytes,
      boardRam,
      percent: Math.round((staticBytes / boardRam) * 100),
      healthy: staticBytes < boardRam * 0.65,
    };
  }
  function generate(project) {
    const diag =
      typeof module !== "undefined" && module.exports
        ? require("./diagnostics.js")
        : root.LadderDiagnostics;
    const p = projectSchema().normalizeProject(project),
      error = diag.validate(p, false).find((i) => i.level === "error");
    if (error) throw new Error(error.message);
    if(projectSchema().devicesOf(p).length>1)throw new Error("Este proyecto usa varias placas USB. El Ladder se ejecuta en la computadora y cada placa lleva el puente CodeGO. Abre Conectar placas; no se puede exportar como un único firmware autónomo.");
    const resources = analyze(p),
      timerSlots = new Map(
        resources.timers.map((address, index) => [address, index]),
      ),
      counterSlots = new Map(
        resources.counters.map((address, index) => [address, index]),
      ),
      analogOnlyPin = (pin) =>
        p.board === "nano" && Number.isInteger(Number(pin)) && Number(pin) >= 20 && Number(pin) <= 21,
      pinExpression = pin => p.board==='nano_esp32' ? projectSchema().pinLabel(p.board,pin) : String(pin),
      ref = (address) =>
        address.startsWith("C")
          ? `counters[${counterSlots.get(address)}].q`
          : address.startsWith("T")
            ? `timers[${timerSlots.get(address)}].q`
            : (() => { const match = /^%([IQM])(\d+)\.(\d+)$/.exec(address); return `${match[1]}[${Number(match[2]) * 8 + Number(match[3])}]`; })(),
      a = p.arduino,
      includes = a.includes
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    if (
      includes.some(
        (s) =>
          !/^[a-zA-Z0-9_./-]+\.h$/.test(s) ||
          s.includes("..") ||
          s.startsWith("/"),
      )
    )
      throw new Error(
        "Escribe nombres de cabeceras, por ejemplo Servo.h, uno por línea.",
      );
    const contact = (e) =>
      (e.tipo === "contacto_nc" ? "!" : "") + ref(e.direccion);
    function output(e, flow) {
      if (e.tipo.startsWith("contador"))
        return `runCounter(${counterSlots.get(e.direccion)}, ${e.tipo === "contador_ctd" ? "true" : "false"}, ${flow}, ${e.presetCount}, ${e.resetAddress ? ref(e.resetAddress) : "false"});`;
      if (e.tipo.startsWith("temporizador"))
        return `runTimer(${timerSlots.get(e.direccion)}, ${["temporizador_ton", "temporizador_tof", "temporizador_tp"].indexOf(e.tipo)}, ${flow}, ${e.presetMs}UL, now);`;
      if (e.tipo === "bobina") return `${ref(e.direccion)} = ${flow};`;
      return `if (${flow}) ${ref(e.direccion)} = ${e.tipo === "bobina_set" ? "true" : "false"};`;
    }
    const program = p.rungs
      .map((r, i) => {
        const lines = [
          `  // ${r.freeLayout ? "Plano continuo" : "Circuito " + (i + 1)}`,
          "  {",
        ];
        if (r.connections) {
          const done = new Map([["L", "true"]]);
          const visit = (id) => {
            if (done.has(id)) return done.get(id);
            const e = r.elementos.find((n) => n.id === id);
            const inputs = r.connections
              .filter((c) => c.to === id)
              .map((c) => visit(c.from));
            const name = `n${r.elementos.indexOf(e)}`,
              flow = inputs.length ? inputs.join(" || ") : "false";
            lines.push(
              `    bool ${name} = (${flow})${e.tipo.startsWith("contacto") ? " && (" + contact(e) + ")" : ""};`,
            );
            if (!e.tipo.startsWith("contacto")) {
              lines.push("    " + output(e, name));
              if (
                e.tipo.startsWith("temporizador") ||
                e.tipo.startsWith("contador")
              )
                lines.push(`    ${name} = ${ref(e.direccion)};`);
            }
            done.set(id, name);
            return name;
          };
          projectSchema().graphPlan(r).ordered.forEach((n) => visit(n.id));
        } else {
          lines.push("    bool flow = true;");
          r.elementos.forEach((e, index) => {
            if (e.tipo.startsWith("contacto")) {
              let expr = contact(e);
              if (index === 0 && r.ramaParalela.length)
                expr = `(${expr} || (${r.ramaParalela.map(contact).join(" && ")}))`;
              lines.push(`    flow = flow && (${expr});`);
            } else {
              lines.push("    " + output(e, "flow"));
              if (
                e.tipo.startsWith("temporizador") ||
                e.tipo.startsWith("contador")
              )
                lines.push(`    flow = ${ref(e.direccion)};`);
            }
          });
        }
        lines.push("  }");
        return lines.join("\n");
      })
      .join("\n");
    const physical = Object.entries(p.tablaMapeo).filter(
      ([, s]) => s.pin != null,
    );
    let hash = 2166136261;
    for (const c of JSON.stringify([program, physical, p.board, a]))
      hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
    const signature = hash.toString(16).padStart(8, "0");
    // El firmware exportado también lleva a su autor: la huella sobrevive aunque el .ladder no se comparta.
    const owner = p.huella ? `// Autor: ${String(p.huella.alumno.nombre).replace(/[\r\n]+/g, " ")} · archivo ${String(p.huella.archivo).slice(0, 8)} · creado ${String(p.huella.creado).slice(0, 10)}\n` : "";
    return `// CodeGO Industrial 5.9.0 — firmware autónomo. Sustituye a StandardFirmata.\n${owner}// I/Q/M: byte * 8 + bit; p. ej. %Q0.1 = Q[1].\n#include <Arduino.h>\n${includes.map((h) => "#include <" + h + ">").join("\n")}\nbool I[128] = {}, Q[128] = {}, M[128] = {};\nstruct Timer { bool active=false, q=false, prev=false; unsigned long start=0, elapsed=0; };\nTimer timers[64];\nstruct Counter { bool initialized=false, prev=false, q=false; unsigned int value=0; };\nCounter counters[64];\nvoid runCounter(int id, bool down, bool in, unsigned int preset, bool reset) {\n Counter &c = counters[id];\n if(!c.initialized) { c.value=down ? preset : 0; c.initialized=true; }\n if(reset) c.value=down ? preset : 0;\n else if(in && !c.prev) { if(down) { if(c.value>0)c.value--; } else if(c.value<65535)c.value++; }\n c.prev=in; c.q=down ? c.value==0 : c.value>=preset;\n}\n${a.declarations}\nvoid runTimer(int id, int mode, bool in, unsigned long pt, unsigned long now) {\n  Timer &t = timers[id];\n  if (mode == 0) {\n    if (in && !t.active) t.start=now;\n    t.active=in; t.elapsed=in ? min(pt, (unsigned long)(now-t.start)) : 0;\n    t.q=in && t.elapsed>=pt;\n  } else if (mode == 1) {\n    if (in) { t.q=true; t.active=false; t.elapsed=0; }\n    else if (t.q) {\n      if (!t.active) { t.start=now; t.active=true; }\n      t.elapsed=min(pt, (unsigned long)(now-t.start));\n      if (t.elapsed>=pt) { t.q=false; t.active=false; }\n    }\n  } else {\n    if (in && !t.prev && !t.active) { t.active=true; t.start=now; }\n    if (t.active) { t.elapsed=min(pt, (unsigned long)(now-t.start)); if(t.elapsed>=pt) t.active=false; }\n    t.q=t.active; t.prev=in; if(!in && !t.active)t.elapsed=0;\n  }\n}\nvoid setup() {\n  Serial.begin(57600);\n${physical.map(([addr, s]) => `  pinMode(${pinExpression(s.pin)}, ${addr.startsWith("%I") ? (projectSchema().inputWiring(s.wiring).pullup ? "INPUT_PULLUP" : "INPUT") : "OUTPUT"});${addr.startsWith("%Q") ? ` digitalWrite(${pinExpression(s.pin)}, LOW);` : ""}`).join("\n")}\n${a.setup}\n}\nvoid loop() {\n  const unsigned long now = millis();\n  static unsigned long announced=0;\n  if(now-announced>=1000) { announced=now; Serial.println(F("LADDERLAB_PROGRAM:${signature}")); }\n${physical
      .filter(([addr]) => addr.startsWith("%I"))
      .map(
          ([addr, s]) =>
          analogOnlyPin(s.pin)
            ? `  ${ref(addr)} = analogRead(${pinExpression(s.pin)}) ${projectSchema().inputWiring(s.wiring).activeLow ? "<" : ">="} 512;`
            : `  ${ref(addr)} = digitalRead(${pinExpression(s.pin)}) == ${projectSchema().inputWiring(s.wiring).activeLow ? "LOW" : "HIGH"};`,
      )
      .join("\n")}\n${program}\n${physical
      .filter(([addr]) => addr.startsWith("%Q"))
      .map(
        ([addr, s]) => `  digitalWrite(${pinExpression(s.pin)}, ${ref(addr)} ? HIGH : LOW);`,
      )
      .join(
        "\n",
      )}\n  // Extensiones: evita delay(); el Ladder necesita ciclos continuos.\n${a.loop}\n}\n`
      .replace(
        "// I/Q/M: byte * 8 + bit; p. ej. %Q0.1 = Q[1].",
        `// I/Q/M: byte * 8 + bit; p. ej. %Q0.1 = Q[1].\n// RAM optimizada: ${resources.timerCount} temporizador(es) y ${resources.counterCount} contador(es) usados.`,
      )
      .replace("Timer timers[64];", `Timer timers[${resources.allocatedTimers}];`)
      // Nano A6/A7 have no digital GPIO registers: do not call pinMode on them.
      .replace(/  pinMode\((20|21), INPUT\);/g, (line) => p.board === "nano" ? "" : line)
      .replace(
        "Counter counters[64];",
        `Counter counters[${resources.allocatedCounters}];`,
      );
  }
  const api = {
    generate,
    analyze,
    signature: (p) => generate(p).match(/LADDERLAB_PROGRAM:([0-9a-f]{8})/)[1],
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    return;
  }
  root.LadderArduino = api;
  const dialog = document.createElement("dialog");
  dialog.className = "arduino-dialog";
  dialog.id = "arduino-dialog";
  dialog.innerHTML = `<div class="dialog-heading"><h2>Arduino · firmware y bibliotecas</h2><button id="close-arduino" aria-label="Cerrar">${ico("x")}</button></div><p>Exporta el Ladder como un programa autónomo. Compila y carga el archivo en Arduino IDE o Arduino CLI. Después de cargar, pulsa USB → Conectar y verificar: la placa anuncia la firma del programa y la app comprueba si coincide. Esta comprobación no habilita control en vivo; para eso vuelve a cargar Firmata. La exportación utiliza Serial a 57600 para identificar el programa; reserva ese puerto. Las bibliotecas se ejecutan en la placa; la simulación del navegador utiliza los componentes de planta.</p><div class="arduino-columns"><div><label>Bibliotecas · una cabecera por línea<textarea id="arduino-includes" placeholder="Servo.h" maxlength="2000"></textarea></label><label>Declaraciones globales<textarea id="arduino-declarations" placeholder="Servo compuerta;" maxlength="20000"></textarea></label></div><div><label>Inicialización · setup()<textarea id="arduino-setup" placeholder="compuerta.attach(9);" maxlength="20000"></textarea></label><label>Al final de cada ciclo · loop()<textarea id="arduino-loop" placeholder="compuerta.write(Q[0] ? 90 : 0);" maxlength="20000"></textarea></label></div></div><p>Usa <code>I[0]</code>, <code>Q[0]</code>, <code>M[0]</code> para %I0.0, %Q0.0 y %M0.0; <code>timers[0].q</code> para T1.0. Reserva los pines que utilice tu biblioteca dejándolos sin asignar en el mapeo. Las entradas respetan el cableado elegido en E/S: INPUT_PULLUP o INPUT con resistencia externa. Los contadores exponen counters[0].value y counters[0].q.</p><button id="arduino-servo-example">Ejemplo: servo con Q0.0</button><p id="arduino-error" class="error" role="alert"></p><details><summary>Vista previa del firmware</summary><pre id="arduino-preview"></pre></details><div class="dialog-actions"><button id="arduino-save">Guardar configuración</button><button id="arduino-download" class="primary">Descargar .ino</button></div>`;
  document.body.append(dialog);
  const live=document.createElement('button');live.type='button';live.textContent='Conectar prácticas y juegos por USB';
  live.onclick=()=>{dialog.close();$('connect-board').click();};dialog.querySelector('.arduino-columns').before(live);
  const health = document.createElement("div");
  health.id = "arduino-health";
  health.className = "connection-notice";
  dialog.querySelector(".arduino-columns").before(health);
  dialog.querySelector(".arduino-columns + p").innerHTML =
    "Usa <code>I[0]</code>, <code>Q[0]</code> y <code>M[0]</code> para %I0.0, %Q0.0 y %M0.0. El generador reserva sólo los temporizadores y contadores usados; la vista previa muestra sus índices compactos en <code>timers[]</code> y <code>counters[]</code>. Deja sin asignar los pines de bibliotecas externas.";
  const fields = ["includes", "declarations", "setup", "loop"];
  const read = () =>
    Object.fromEntries(fields.map((k) => [k, $("arduino-" + k).value]));
  function preview() {
    try {
      const candidate = {
        ...project,
        arduino: read(),
      };
      $("arduino-preview").textContent = generate(candidate);
      const report = analyze(candidate);
      health.textContent = `Diagnóstico de RAM base: ${report.staticBytes} de ${report.boardRam} bytes · ${report.timerCount} temporizador(es) y ${report.counterCount} contador(es) usados. Las bibliotecas externas se suman al compilar.`;
      health.dataset.state = report.healthy ? "success" : "error";
      $("arduino-error").textContent = "";
      return true;
    } catch (e) {
      $("arduino-error").textContent = e.message;
      $("arduino-preview").textContent = "";
      return false;
    }
  }
  $("open-arduino").onclick = () => {
    if(window.RecreationGames?.isEngine(project)||projectSchema().devicesOf(project).length>1){$('connect-board').click();return;}
    fields.forEach(
      (k) => ($("arduino-" + k).value = project.arduino?.[k] || ""),
    );
    preview();
    dialog.showModal();
  };
  $("close-arduino").onclick = () => dialog.close();
  fields.forEach((k) => ($("arduino-" + k).oninput = preview));
  $("arduino-servo-example").onclick = () => {
    $("arduino-includes").value = "Servo.h";
    $("arduino-declarations").value = "Servo compuerta;";
    $("arduino-setup").value = "compuerta.attach(9);";
    $("arduino-loop").value = "compuerta.write(Q[0] ? 90 : 0);";
    preview();
  };
  $("arduino-save").onclick = () => {
    if (!preview()) return;
    mutate(
      () => (project.arduino = read()),
      "Configuración Arduino guardada en el proyecto.",
    );
  };
  $("arduino-download").onclick = () => {
    if (!preview()) return;
    const code = generate({ ...project, arduino: read() });
    mutate(() => (project.arduino = read()));
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain" })),
      link = document.createElement("a");
    link.href = url;
    link.download = "LadderLab.ino";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(
      "Firmware exportado. Instala las bibliotecas elegidas y compila en Arduino IDE.",
    );
  };
})(globalThis);
