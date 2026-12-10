/* Enlace entre el simulador y El Supervisor. Al cargar una práctica aparece la barra de práctica con tres modos que el alumno cambia
   cuando quiere, sin recargar nunca: «Sin supervisor», «Vigilar» (sólo peligros y desperdicios) y la revisión estricta que se pide con
   «Revisar con el Supervisor». No modifica el proyecto, no escribe en Arduino y no evalúa el Ladder: sólo mira señales y estados. */
(function () {
  "use strict";
  const MODE_KEY = "codego-supervisor-mode";
  let live = null, current = null, suppress = false;
  // `running` es una variable global del simulador (no una propiedad de window).
  const isRunning = () => typeof running !== "undefined" && Boolean(running);
  const preferred = () => {
    try { return localStorage.getItem(MODE_KEY) === "off" ? "off" : "watch"; } catch { return "watch"; }
  };
  const remember = (mode) => {
    try { localStorage.setItem(MODE_KEY, mode); } catch {}
  };
  const notify = (message) => window.notify?.(message);

  // Lo que impide revisar: un Ladder vacío o con errores que el simulador tampoco ejecutaría.
  function blockers() {
    const out = [];
    const count = (project.rungs || []).reduce((n, r) => n + (r.elementos?.length || 0) + (r.ramaParalela?.length || 0), 0);
    if (!count) return ["Tu Ladder está vacío: arma primero tu programa en el plano de control."];
    try {
      for (const p of window.LadderDiagnostics?.validate(project) || []) if (p.level === "error" && !p.source && !out.includes(p.message)) out.push(p.message);
    } catch {}
    return out.slice(0, 4);
  }

  // Detiene, devuelve la planta a su escena inicial y vuelve a simular, sin que el cambio de modo de simulación interrumpa la revisión.
  async function freshRun() {
    if (!window.CodeGO) return false;
    suppress = true;
    try { return await window.CodeGO.restartSimulation(); } finally { suppress = false; }
  }
  function showPlant() {
    const view = document.getElementById("workspace-content")?.dataset.view;
    if (view === "ladder") window.setView?.("split");
  }

  async function requestReview({ confirm = true } = {}) {
    if (!live) return false;
    const problems = blockers();
    if (problems.length) {
      await window.DialogKit?.notice({
        eyebrow: "REVISAR CON EL SUPERVISOR",
        title: "Aún no se puede revisar",
        message: "El Supervisor revisa máquinas completas. Corrige esto y vuelve a pedir la revisión:",
        list: problems,
      });
      return false;
    }
    if (confirm) {
      const ok = await window.DialogKit?.confirm({
        eyebrow: "REVISAR CON EL SUPERVISOR",
        title: "¿Empezamos la revisión?",
        message: "El Supervisor probará tu máquina paso a paso, en orden y sin saltarse nada: te pedirá accionar mandos y comprobará que la planta responda. Para dos pulsadores juntos: usa dos dedos, mantén sus teclas 1–9 (consulta el botón), o activa Multimando en la barra de planta y pulsa ambos. Vuelve a Multimando para soltarlos.\n\nAntes de empezar reinicio la planta. Tu programa no se modifica. Si algo falla te diré qué corregir y podrás repetir la revisión las veces que quieras.",
        ok: "Empezar la revisión",
        cancel: "Todavía no",
      });
      if (!ok) return false;
    }
    if (!(await freshRun()) || !live) return false;
    showPlant();
    live.run(true);
    live.beginReview();
    return true;
  }

  async function restart() {
    if (!live) return;
    const review = live.mode === "review" && !live.report();
    if (!(await freshRun()) || !live) return;
    live.run(true);
    live.reset();
    if (review) live.beginReview();
  }

  function edit() {
    window.CodeGO?.stopSimulation();
    if (document.getElementById("workspace-content")?.dataset.view === "plant") window.setView?.("split");
  }

  async function attach(id) {
    detach();
    const catalog = await window.ensureCatalogData?.();
    const item = catalog?.find((x) => x.id === String(id).padStart(2, "0"));
    if (!item?.supervisor || !window.SupervisorUI) return;
    current = item.id;
    live = window.SupervisorUI.live(item.supervisor, {
      stage: document.getElementById("plant-stage"),
      container: document.getElementById("workspace-content"),
      bar: document.getElementById("practice-bar"),
      plant: () => window.plantEditor?.objects?.() ?? project.plant,
      state: (objectId) => window.plantEditor?.state(objectId),
      read: (address) => engine.leerValor(address),
      mode: preferred(),
      preferredMode: preferred,
      onMode: (mode, options) => { if (!options?.silent) remember(mode); },
      requestReview: () => requestReview(),
      restart,
      edit,
      notify,
      // El resultado de cada revisión queda sellado en la huella del archivo y, si se aprobó, se puede imprimir como constancia.
      onEvent: (e) => window.LiveComic?.supervisor(e),
      onReview: (r) => window.IdentityUI?.recordReview(project, { practica: item.id, ok: r.approved, sustos: r.incidents, seg: r.seconds, pasos: r.passed, de: r.steps, registro: r.log }),
      certificate: window.IdentityUI ? (r) => window.IdentityUI.certificate(r, item.id) : null,
    });
    live.run(isRunning());
    window.LiveComic?.attach(item);
    window.LiveComic?.run(isRunning());
  }
  function detach() {
    window.LiveComic?.detach();
    live?.destroy();
    live = null;
    current = null;
  }
  window.PracticeSupervisor = {
    attach,
    detach,
    // Un fallo del Supervisor nunca debe llegar al ciclo de la planta.
    tick: (dt) => { try { live?.tick(dt); } catch {} },
    // Estado de la prueba en curso (fase, paso, incidentes); las pruebas de navegador lo leen para hacer de alumno.
    view: () => live?.view() ?? null,
    review: (options) => requestReview(options),
    setMode: (mode) => live?.setMode(mode, { persist: true }),
    get mode() { return live?.mode ?? null; },
    get report() { return live?.report() ?? null; },
    get active() { return current; },
  };
  window.addEventListener("simulation-mode", () => {
    if (!suppress) live?.run(isRunning());
    window.LiveComic?.run(isRunning());
  });
})();
