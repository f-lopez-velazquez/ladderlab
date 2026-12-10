(function (root) {
  const schema =
    typeof module !== "undefined" && module.exports
      ? require("./project.js")
      : root.LadderProject;
  const runtimeIssues = new Map();
  const plant = typeof module !== "undefined" && module.exports
    ? require("./plant-engine.js") : root.LadderPlant;
  function reportRuntime(code, message, solution, level = "error") {
    const old=runtimeIssues.get(code);
    if(old?.message===message&&old?.solution===solution&&old?.level===level)return;
    runtimeIssues.set(code, {
      level,
      source: "Sistema",
      message,
      solution,
    });
    root.ladderStudio?.diagnose?.(true);
  }
  function clearRuntime(code) {
    runtimeIssues.delete(code);
  }
  function graphIssues(r) {
    if (!r.elementos.length && !(r.connections || []).length)
      return ["Ladder por programar: añade instrucciones y conecta sus terminales."];
    const issues = [],
      nodes = r.elementos,
      ids = new Set(["L", "R", ...nodes.map((n) => n.id)]),
      edges = r.connections || [],
      incoming = (id) => edges.filter((e) => e.to === id),
      outgoing = (id) => edges.filter((e) => e.from === id);
    for (const e of edges)
      if (
        !ids.has(e.from) ||
        !ids.has(e.to) ||
        e.to === "L" ||
        e.from === "R" ||
        e.from === e.to
      )
        issues.push("Cable con terminal inválido.");
    const visiting = new Set(),
      done = new Set();
    function visit(id) {
      if (visiting.has(id)) {
        issues.push("Hay un ciclo en el cableado.");
        return;
      }
      if (done.has(id)) return;
      visiting.add(id);
      for (const e of outgoing(id)) visit(e.to);
      visiting.delete(id);
      done.add(id);
    }
    for (const id of ids) visit(id);
    for (const n of nodes) {
      if (!incoming(n.id).length || !outgoing(n.id).length)
        issues.push(
          `${n.tag || n.direccion} (${n.direccion}): conecta sus terminales de entrada y salida.`,
        );
      if (
        n.tipo.startsWith("bobina") &&
        outgoing(n.id).some((e) => e.to !== "R")
      )
        issues.push(
          `${n.tag || n.direccion} (${n.direccion}): una bobina debe terminar en el riel derecho; reutiliza esa variable mediante contactos en otros circuitos.`,
        );
    }
    if (
      edges.some(
        (e) =>
          e.to === "R" &&
          (e.from === "L" ||
            nodes.find((n) => n.id === e.from)?.tipo.startsWith("contacto")),
      )
    )
      issues.push(
        "El riel derecho debe recibir una bobina, temporizador o contador; un contacto no puede finalizar el circuito.",
      );
    const reached = new Set(["L"]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const e of edges)
        if (reached.has(e.from) && !reached.has(e.to)) {
          reached.add(e.to);
          changed = true;
        }
    }
    if (nodes.some((n) => !reached.has(n.id)) || !reached.has("R"))
      issues.push("Hay instrucciones sin camino desde el riel izquierdo.");
    return [...new Set(issues)];
  }
  function validate(project, includeRuntime = true) {
    const out = [],
      push = (level, message, rung = null, solution = "") =>
        out.push({ level, message, rung, solution }),
      timers = new Set(),
      counters = new Set(),
      writers = new Map(),
      setCoils = [];
    if (!project.rungs.length)
      push("error", "Añade instrucciones al plano de control.");
    for (const r of project.rungs) {
      if (r.connections) {
        for (const error of graphIssues(r)) push("error", error, r.id);
      } else if (
        !r.elementos.length ||
        r.elementos.at(-1).tipo.startsWith("contacto")
      )
        push(
          "error",
          "El circuito debe terminar en una bobina, temporizador o contador.",
          r.id,
        );
      for (const e of [...r.elementos, ...r.ramaParalela]) {
        const address = schema.canonicalAddress(e.direccion);
        if (!schema.addressOK(address))
          push(
            "error",
            `${e.tag || "Instrucción"}: dirección ${e.direccion} inválida. Usa %I0.0–%I15.7, %Q0.0–%Q15.7, %M0.0–%M15.7, T1.0–T8.7 o C0–C63.`,
            r.id,
          );
        if (e.tipo.startsWith("temporizador")) {
          if (timers.has(address))
            push(
              "error",
              `${address} tiene dos bloques temporizadores. Conserva un solo bloque para esa instancia y reutiliza ${address} en todos los contactos NA/NC que necesites.`,
              r.id,
            );
          timers.add(address);
          if (!Number.isFinite(e.presetMs ?? 3000) || (e.presetMs ?? 3000) < 0)
            push("error", "Tiempo de temporizador inválido.", r.id);
        }
        if (e.tipo.startsWith("contador")) {
          if (counters.has(e.direccion))
            push(
              "error",
              `${e.direccion} está escrito por más de un contador.`,
              r.id,
            );
          counters.add(e.direccion);
          if (
            !Number.isInteger(e.presetCount ?? 5) ||
            (e.presetCount ?? 5) < 1 ||
            (e.presetCount ?? 5) > 65535
          )
            push("error", "Cuenta objetivo inválida.", r.id);
        }
        if (e.tipo.startsWith("bobina")) {
          const previous = writers.get(e.direccion) || [];
          if (
            (e.tipo === "bobina" && previous.length) ||
            (e.tipo !== "bobina" && previous.includes("bobina"))
          )
            push(
              "warning",
              `${e.direccion} tiene más de una bobina escritora. El último circuito evaluado prevalece; usa una sola bobina normal o un par SET/RESET intencional.`,
              r.id,
            );
          previous.push(e.tipo);
          writers.set(e.direccion, previous);
          if (e.tipo === "bobina_set") {
            const upstream = r.connections
              ? r.connections
                  .filter((connection) => connection.to === e.id)
                  .map((connection) =>
                    r.elementos.find((node) => node.id === connection.from),
                  )
                  .filter(Boolean)
              : [r.elementos[r.elementos.indexOf(e) - 1]].filter(Boolean);
            setCoils.push({ rung: r.id, element: e, upstream });
          }
        }
        if (/^%[IQ]/.test(e.direccion) && !project.tablaMapeo[e.direccion])
          push(
            "warning",
            `${e.direccion} no tiene símbolo ni pin asignado.`,
            r.id,
          );
      }
    }
    const scan = project.rungs.flatMap(r => (r.connections ? schema.graphPlan(r).ordered : [...r.elementos, ...r.ramaParalela]).map(e => ({ e, rung: r.id })));
    const blockPositions = new Map();
    scan.forEach(({e},i) => {
      if (e.tipo.startsWith("temporizador") || e.tipo.startsWith("contador"))
        blockPositions.set(schema.canonicalAddress(e.direccion), i);
    });
    const warned = new Set();
    scan.forEach(({e,rung},i) => {
      if (!e.tipo.startsWith("contacto")) return;
      const address = schema.canonicalAddress(e.direccion);
      if (blockPositions.get(address) > i && !warned.has(address)) {
        warned.add(address);
        push("warning", `${address}: hay un contacto que se lee antes de ejecutar su bloque; usa el valor del ciclo anterior y puede producir un pulso de un ciclo al cambiar de fase.`, rung,
          "En secuencias y semáforos, coloca primero los temporizadores y después los circuitos de luces. Si la realimentación reinicia el ciclo intencionalmente, conserva ese orden y comprueba la transición. El plano se ejecuta por circuitos de arriba abajo, siguiendo sus cables.");
      }
    });
    for (const item of setCoils) {
      const hasReset = (writers.get(item.element.direccion) || []).includes(
        "bobina_reset",
      );
      const timer = item.upstream.find((element) =>
        element.tipo.startsWith("temporizador"),
      );
      if (timer && !hasReset) {
        push(
          "warning",
          `${item.element.tag || item.element.direccion} usa SET después de ${timer.direccion}: cuando el timer apague Q, la salida seguirá memorizada porque no existe una bobina RESET para esa referencia.`,
          item.rung,
          "Cambia SET por Bobina normal, o añade una Bobina RESET con la misma referencia y una condición de desconexión.",
        );
      } else if (!hasReset) {
        push(
          "warning",
          `${item.element.tag || item.element.direccion} se memoriza con SET y no tiene una bobina RESET asociada.`,
          item.rung,
          "Añade RESET con la misma referencia o usa Bobina normal si debe apagarse al perder la condición.",
        );
      }
    }
    for (const r of project.rungs)
      for (const e of [...r.elementos, ...r.ramaParalela])
        if (
          e.tipo.startsWith("contacto") &&
          e.direccion.startsWith("T") &&
          !timers.has(schema.canonicalAddress(e.direccion))
        )
          push(
            "error",
            `${schema.canonicalAddress(e.direccion)} se usa como contacto, pero falta su bloque TON/TOF/TP. Añade el bloque una sola vez y reutiliza su contacto donde lo necesites.`,
            r.id,
          );
    for (const r of project.rungs)
      for (const e of [...r.elementos, ...r.ramaParalela])
        for (const a of [
          e.tipo.startsWith("contacto") ? e.direccion : "",
          e.resetAddress || "",
        ])
          if (a.startsWith("C") && !counters.has(a))
            push(
              "error",
              `${a} se usa como contacto o reinicio, pero falta su bloque CTU/CTD. Añade el bloque una sola vez y reutiliza ${a} donde lo necesites.`,
              r.id,
            );
    const used = new Map();
    for (const o of project.plant || []) {
      const inputs = [];
      if (
        [
          "button",
          "button_no",
          "game_pad",
          "game_cell",
          "button_nc",
          "switch",
          "emergency",
          "breaker",
          "sensor",
          "color_sensor",
          "liquid_sensor",
        ].includes(o.type)
      )
        inputs.push(o.address);
      for (const key of plant.INPUT_FIELDS)
        if (o[key]) inputs.push(o[key]);
      for (const a of inputs) {
        if (used.has(a))
          push(
            "error",
            `${a} tiene dos fuentes de planta: ${used.get(a)} y ${o.label}.`,
          );
        used.set(a, o.label);
      }
      if (o.type === "cargo" && !o.beltId)
        push(
          "warning",
          `${o.label}: caja libre; colócala sobre una banda para transportarla.`,
        );
      if (["pump", "pipe", "valve"].includes(o.type) && !o.targetId)
        push("warning", `${o.label}: salida hidráulica sin conectar.`);
    }
    return includeRuntime ? [...out, ...runtimeIssues.values()] : out;
  }
  const api = {
    validate,
    graphIssues,
    reportRuntime,
    clearRuntime,
    runtime: () => [...runtimeIssues.values()],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else {
    root.LadderDiagnostics = api;
    const short = (value) =>
      String(value || "Error no identificado")
        .replace(/\s+/g, " ")
        .slice(0, 180);
    root.addEventListener("error", (event) => {
      if (/^ResizeObserver loop (?:completed with undelivered notifications\.|limit exceeded\.?)$/.test(event.message || '')) {
        reportRuntime('browser-layout','El navegador aplazó un reajuste de tamaño de la interfaz. No es un fallo del Ladder ni del Arduino.',
          'Puedes cerrar este aviso. Si el tamaño sigue oscilando, cierra la guía o sal de pantalla completa y vuelve a abrirla; no necesitas regrabar la placa.', 'warning');
        return;
      }
      if (event.target && event.target !== root) {
        reportRuntime(
          "browser-resource",
          "El navegador no pudo cargar un recurso necesario de CodeGO.",
          "Comprueba la conexión, pulsa Actualizar app y recarga una vez.",
        );
        return;
      }
      reportRuntime(
        "browser-script",
        `El navegador detuvo una operación: ${short(event.message)}`,
        "Detén la simulación, guarda el proyecto y recarga. Si reaparece, exporta el archivo para conservar el caso.",
      );
    }, true);
    root.addEventListener("unhandledrejection", (event) =>
      reportRuntime(
        "browser-promise",
        `Una operación asíncrona falló: ${short(event.reason?.message || event.reason)}`,
        "Revisa el panel USB si usabas hardware; de lo contrario guarda y vuelve a abrir el proyecto.",
      ),
    );
    try {
      const key = "codego-diagnostic-test";
      localStorage.setItem(key, "1");
      localStorage.removeItem(key);
    } catch {
      reportRuntime(
        "browser-storage",
        "El navegador bloquea el almacenamiento local; la copia automática no puede guardarse.",
        "Permite almacenamiento para este sitio o guarda manualmente un archivo .ladder.",
        "warning",
      );
    }
    if (!root.isSecureContext && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname))
      reportRuntime(
        "browser-context",
        "La página no está en un contexto seguro y el USB directo puede quedar bloqueado.",
        "Abre la versión HTTPS publicada o usa http://localhost:3000 con el agente local.",
        "warning",
      );
  }
})(globalThis);
