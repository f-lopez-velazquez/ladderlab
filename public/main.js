"use strict";
// Sesión anterior (vista y práctica abiertas): se lee antes de que el arranque cambie nada y se aplica al terminar de cargar.
const bootSession = window.Autosave?.session.load() || {};
let sessionLive = false;
const {
  TYPES,
  BOARDS,
  uid,
  isContact,
  addressOK,
  MAX_TIMERS,
  MAX_COUNTERS,
  timerAddress,
  validateMapping,
  normalizeProject,
} = LadderProject;
const $ = (id) => document.getElementById(id);
const esc = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const engine = new LadderEngine();
let project = makeProject("Control de motor", "uno", true);
let selectedRung = project.rungs[0]?.id,
  selection = null,
  running = false,
  fileHandle = null;
let history = [],
  future = [],
  dragItem = null,
  clipboard = null,
  clipboardOrigin = null,
  toastTimer;
let mappingDraft = {},
  mappingBoard = "uno", mappingDevices = [], mappingActiveDevice = "main", mappingNetwork = {mode:"usb"};
let socket = null,
  session = null,
  serialPort = null,
  serialReader = null,
  serialWriter = null,
  serialLoop = null;
let connected = false,
  connecting = false,
  transport = "agent",
  hardwareSynced = false,
  outputSignature = "",
  lastHeartbeat = 0;
let connectionAttempt = 0;
window.physicalInputs = {};
window.physicalReports = {};
let writeQueue = Promise.resolve(),
  scanTimer;
const STORAGE_KEY = "ladderlab-project-v3",
  RECENTS_KEY = "ladderlab-recents-v3";
const TIMER_GUIDE = {
  temporizador_ton:
    "TON: IN debe permanecer en 1 durante PT. Después Q pasa a 1 y permanece así mientras IN siga en 1; IN=0 apaga Q inmediatamente y reinicia el tiempo.",
  temporizador_tof:
    "TOF: IN=1 enciende Q inmediatamente. Cuando IN pasa a 0, Q permanece en 1 durante PT y después se apaga. Si IN nunca baja, Q debe seguir encendida.",
  temporizador_tp:
    "TP: un flanco IN 0→1 enciende Q solamente durante PT. Q se apaga al terminar aunque IN continúe en 1; para otro pulso, IN debe volver primero a 0.",
};
const ELEMENT_HELP = {
  contacto_no: [
    "Contacto normalmente abierto",
    "Conduce cuando la referencia vale 1.",
    "IN 0→1 · abre→cierra",
  ],
  contacto_nc: [
    "Contacto normalmente cerrado",
    "Conduce cuando la referencia vale 0.",
    "IN 0→1 · cierra→abre",
  ],
  bobina: [
    "Bobina normal",
    "Copia el resultado del circuito a una salida %Q o memoria %M.",
    "Flujo 1 · Q=1",
  ],
  bobina_set: [
    "Bobina SET",
    "Un pulso guarda 1; permanece activo hasta un RESET de la misma referencia.",
    "Pulso · M queda en 1",
  ],
  bobina_reset: [
    "Bobina RESET",
    "Un pulso borra la salida o memoria enclavada por SET.",
    "Pulso · M vuelve a 0",
  ],
  temporizador_ton: [
    "TON · retardo a la conexión",
    "Q se enciende al cumplir PT y se apaga inmediatamente cuando IN vuelve a 0.",
    "IN=1 · espera PT · Q=1",
  ],
  temporizador_tof: [
    "TOF · retardo a la desconexión",
    "Q enciende con IN; al caer IN conserva Q durante PT y después lo apaga.",
    "IN=0 · espera PT · Q=0",
  ],
  temporizador_tp: [
    "TP · pulso temporizado",
    "Un flanco 0→1 enciende Q durante PT; después lo apaga aunque IN siga activo.",
    "Flanco · Q=1 durante PT",
  ],
  contador_ctu: [
    "CTU · contador ascendente",
    "Suma una vez por flanco 0→1. Q se activa al alcanzar PV y RESET vuelve a cero.",
    "0 → 1 → 2 → PV",
  ],
  contador_ctd: [
    "CTD · contador descendente",
    "Comienza en PV y resta por flanco 0→1. Q se activa al llegar a cero.",
    "PV → 2 → 1 → 0",
  ],
};
function libraryGuideHTML(type) {
  const help = ELEMENT_HELP[type], lesson = window.ComponentLessons?.ladder?.[type];
  return `${libraryGuideControls()}<span class="library-guide-kicker">GUÍA DE LA INSTRUCCIÓN</span><strong id="library-guide-title">${esc(lesson?.title || help[0])}</strong>`;
}
const GUIDE_SIZES = ["small", "medium", "large"];
let libraryGuideSize = (() => { try { const value = localStorage.getItem("codego-guide-size"); return GUIDE_SIZES.includes(value) ? value : "small"; } catch { return "small"; } })();
function libraryGuideControls() {
  return `<div class="library-guide-controls" role="group" aria-label="Tamaño de la guía"><button type="button" class="library-guide-smaller" aria-label="Reducir guía" title="Reducir">${ico("minus")}</button><button type="button" class="library-guide-larger" aria-label="Aumentar guía" title="Aumentar">${ico("plus")}</button><button type="button" class="library-guide-close" aria-label="Cerrar guía" title="Cerrar">${ico("x")}</button></div>`;
}
function setLibraryGuideSize(step = 0) {
  const guide = $("library-guide"), current = GUIDE_SIZES.indexOf(libraryGuideSize);
  libraryGuideSize = GUIDE_SIZES[Math.max(0, Math.min(GUIDE_SIZES.length - 1, current + step))];
  guide.dataset.size = libraryGuideSize;
  guide.querySelector(".library-guide-smaller")?.toggleAttribute("disabled", libraryGuideSize === "small");
  guide.querySelector(".library-guide-larger")?.toggleAttribute("disabled", libraryGuideSize === "large");
  try { localStorage.setItem("codego-guide-size", libraryGuideSize); } catch {}
}
const GUIDE_BOX_KEY = "codego-guide-box";
function guideBox(value) {
  const guide = $("library-guide");
  if (value === null) {
    guide.style.width = guide.style.height = guide.style.maxHeight = "";
    delete guide.dataset.custom;
    try { localStorage.removeItem(GUIDE_BOX_KEY); } catch {}
    return;
  }
  const w = Math.max(260, Math.min(innerWidth - 40, Math.round(value.w))), h = Math.max(240, Math.min(innerHeight - 90, Math.round(value.h)));
  guide.style.width = w + "px";
  guide.style.height = guide.style.maxHeight = h + "px";
  guide.dataset.custom = "true";
  try { localStorage.setItem(GUIDE_BOX_KEY, JSON.stringify({ w, h })); } catch {}
}
function wireLibraryGuide() {
  const guide = $("library-guide");
  guide.querySelector(".library-guide-close").onclick = closeLibraryGuide;
  guide.querySelector(".library-guide-smaller").onclick = () => { guideBox(null); setLibraryGuideSize(-1); };
  guide.querySelector(".library-guide-larger").onclick = () => { guideBox(null); setLibraryGuideSize(1); };
  setLibraryGuideSize();
  // Asa para ajustar libremente el tamaño de la guía; se recuerda entre aperturas.
  let grip = guide.querySelector(".library-guide-grip");
  if (!grip) {
    grip = document.createElement("div");
    grip.className = "library-guide-grip";
    grip.tabIndex = 0;
    grip.setAttribute("role", "separator");
    grip.setAttribute("aria-label", "Cambiar el tamaño de la guía");
    grip.title = "Arrastra para cambiar el tamaño · doble clic: tamaño automático · flechas: ±20";
    guide.append(grip);
  }
  try {
    const saved = JSON.parse(localStorage.getItem(GUIDE_BOX_KEY) || "null");
    if (saved?.w && saved?.h) guideBox(saved);
  } catch {}
  grip.onpointerdown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const box = guide.getBoundingClientRect(), x = e.clientX, y = e.clientY;
    grip.setPointerCapture(e.pointerId);
    grip.onpointermove = (ev) => guideBox({ w: box.width + ev.clientX - x, h: box.height + ev.clientY - y });
    grip.onpointerup = grip.onpointercancel = () => (grip.onpointermove = null);
  };
  grip.ondblclick = () => guideBox(null);
  grip.onkeydown = (e) => {
    const step = { ArrowRight: [20, 0], ArrowLeft: [-20, 0], ArrowDown: [0, 20], ArrowUp: [0, -20] }[e.key];
    if (!step) return;
    e.preventDefault();
    const box = guide.getBoundingClientRect();
    guideBox({ w: box.width + step[0], h: box.height + step[1] });
  };
}
function makeProject(nombre, board, sample = false) {
  const source = new LadderEngine();
  const p = {
    version: "3.1.0",
    nombre,
    board,
    tablaMapeo: source.tablaMapeo,
    rungs: sample
      ? source.rungs
      : [
          {
            id: uid(),
            comentario: "Nueva lógica de control",
            elementos: [],
            ramaParalela: [],
          },
        ],
    plant: [],
    background: "",
  };
  const compatiblePins = () => {
    for (const [a, s] of Object.entries(p.tablaMapeo))
      if (s.pin != null && !LadderProject.pinsFor(board, a).includes(s.pin))
        s.pin = null;
    return p;
  };
  if (!sample) return compatiblePins();
  p.tablaMapeo["%I0.1"].nombre = "S2_PARO_NC";
  p.tablaMapeo["%I0.3"] = {
    nombre: "QF1_CERRADO",
    pin: 5,
    tipo: "DI",
    comentario: "Estado de la protección",
  };
  p.tablaMapeo["%I0.4"] = {
    nombre: "EMERGENCIA_OK",
    pin: 6,
    tipo: "DI",
    comentario: "Paro de emergencia NC",
  };
  p.rungs[0].comentario = "Marcha con enclavamiento y cadena de paro";
  p.rungs[0].elementos[1].tipo = "contacto_no";
  p.rungs[0].elementos[1].tag = "S2_PARO_NC";
  p.rungs[0].elementos.splice(
    2,
    0,
    { id: uid(), tipo: "contacto_no", direccion: "%I0.3", tag: "QF1_CERRADO" },
    {
      id: uid(),
      tipo: "contacto_no",
      direccion: "%I0.4",
      tag: "EMERGENCIA_OK",
    },
  );
  p.rungs.push({
    id: uid(),
    comentario: "Detección de piezas sobre la banda",
    elementos: [
      {
        id: uid(),
        tipo: "contacto_no",
        direccion: "%I0.2",
        tag: "B1_PRESENCIA",
      },
      { id: uid(), tipo: "bobina", direccion: "%Q0.2", tag: "H2_DETECCION" },
    ],
    ramaParalela: [],
  });
  const create = LadderPlant.create;
  const belt = create("conveyor", {
    label: "C1 · Transporte de piezas",
    address: "%Q0.0",
    x: 140,
    y: 410,
    width: 820,
    height: 112,
    speed: 115,
  });
  p.plant = [
    create("label", {
      label: "01 / LÍNEA DE TRANSPORTE",
      x: 65,
      y: 38,
      width: 520,
      height: 44,
    }),
    create("label", {
      label: "Mando · protección · detección",
      x: 65,
      y: 87,
      width: 470,
      height: 30,
      color: "#5d6e8a",
    }),
    create("button_no", {
      label: "S1 · Marcha",
      address: "%I0.0",
      x: 85,
      y: 173,
    }),
    create("button_nc", {
      label: "S2 · Paro NC",
      address: "%I0.1",
      x: 225,
      y: 173,
    }),
    create("emergency", {
      label: "S0 · Emergencia",
      address: "%I0.4",
      x: 365,
      y: 170,
    }),
    create("breaker", {
      label: "QF1 · Protección",
      address: "%I0.3",
      x: 527,
      y: 148,
    }),
    create("motor", {
      label: "M1 · Motor de banda",
      address: "%Q0.0",
      x: 710,
      y: 175,
    }),
    create("lamp", { label: "H1 · Marcha", address: "%Q0.1", x: 906, y: 178 }),
    belt,
    create("sensor", {
      label: "B1 · Presencia",
      address: "%I0.2",
      x: 755,
      y: 344,
      width: 94,
      height: 220,
      z: 7,
    }),
    ...[230, 440, 630].map((x, i) =>
      create("cargo", {
        label: `Pieza ${i + 1}`,
        x,
        y: 437,
        width: 58,
        height: 54,
        beltId: belt.id,
      }),
    ),
    create("lamp", {
      label: "H2 · Detección",
      address: "%Q0.2",
      x: 1010,
      y: 435,
    }),
    create("label", {
      label:
        "Pulsa Simular, después S1 · Marcha. Las piezas activan B1 al pasar.",
      x: 140,
      y: 590,
      width: 900,
      height: 32,
      color: "#5d6e8a",
    }),
  ];
  for (const o of p.plant)
    if (o.type === "cargo" && o.beltId)
      LadderPlant.attach(
        o,
        p.plant.find((b) => b.id === o.beltId),
      );
  return compatiblePins();
}
function notify(message) {
  const kind = /error|inválid|no se pudo|no puede|necesita|repetido|rechaz|sin conectar|desconectad/i.test(message) ? 'error' : /guardad|conectad|asignad|actualizad|cread|verificad|válido/i.test(message) ? 'success' : 'info';
  $("toast").dataset.tone = kind;
  dispatchEvent(new CustomEvent('studio-notice', {detail:{message,kind}}));
  $("status-message").textContent = message;
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 4500);
}
function bindEngine() {
  engine.rungs = project.rungs;
  engine.tablaMapeo = project.tablaMapeo;
}
// Autoguardado permanente (espejo local + historial de recuperación); el estado visible lo pinta `paintSaveState`.
function storeProject() {
  if (window.Autosave) return window.Autosave.save(() => JSON.stringify(project), { name: project.nombre });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    $("save-state").textContent = "Copia local guardada";
  } catch {
    $("save-state").textContent = "Guarda un archivo";
    notify("No se pudo guardar la copia local. Usa Guardar para descargar tu proyecto.");
  }
}
function paintSaveState(status) {
  const chip = $("save-state"), at = status.t ? new Date(status.t).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }) : "";
  chip.dataset.state = status.state;
  chip.textContent = status.state === "saving" ? "Guardando…" : status.state === "error" ? "Sin guardar · usa Guardar" : at ? `Guardado ${at}` : "Guardado";
  chip.title = status.state === "error"
    ? "No se pudo guardar en este equipo (¿sin espacio?). Usa Guardar para descargar tu archivo .ladder."
    : "Tu proyecto se guarda solo en este equipo, aunque no haya Internet. Si la ventana se cierra por accidente, al abrir la aplicación continúas donde te quedaste. Guardar crea además un archivo .ladder.";
}
function archive() {
  try {
    const items = JSON.parse(localStorage.getItem(RECENTS_KEY) || "[]").filter(
      (i) => i.project.nombre !== project.nombre,
    );
    items.unshift({ date: new Date().toISOString(), project });
    localStorage.setItem(RECENTS_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    notify(
      "No se pudo actualizar el historial local. Guarda un archivo para conservar el proyecto.",
    );
  }
}
function stop() {
  running = false;
  engine.detener();
  window.plantEditor?.release();
  if (connected) {
    if (transport === "agent") socket?.emit("detener");
    else session?.stop();
  }
  outputSignature = "";
  renderRun();
  updateLive();
}
function checkpoint() {
  stop();
  history.push(JSON.stringify(project));
  if (history.length > 60) history.shift();
  future = [];
}
function changed(message) {
  LadderProject.synchronizeSymbols(project);
  window.IdentityUI?.paint(project);
  bindEngine();
  window.plantEditor?.reset();
  hardwareSynced = false;
  storeProject();
  renderAll();
  if (message) notify(message);
}
function mutate(action, message) {
  if (running) return notify("Vuelve a Editar para modificar el proyecto.");
  const synced = hardwareSynced, signature = LadderProject.hardwareSignature(project);
  const previousFuture = future;
  const previousHistory = history.slice();
  checkpoint();
  try {
    action();
  } catch (error) {
    // Allocation/validation failures must not leave half a pasted object behind.
    project = JSON.parse(history.pop());
    history = previousHistory;
    future = previousFuture;
    selection = null;
    changed();
    hardwareSynced = synced;
    notify(`No se aplicó el cambio: ${error.message}`);
    return false;
  }
  changed(message);
  if (connected && synced && signature === LadderProject.hardwareSignature(project)) hardwareSynced = true;
  window.IdentityUI?.edited(project);
  return true;
}
// Pegar en un archivo lo copiado de otro queda anotado en la cadena (la cuenta total la ve el verificador del docente).
function notePaste() {
  if (clipboardOrigin && project.huella && clipboardOrigin !== project.huella.archivo) window.IdentityUI?.pasted(project, { desde: clipboardOrigin, n: 1 });
}
function undo(redo = false) {
  if (running) return;
  const from = redo ? future : history,
    to = redo ? history : future;
  if (!from.length) return;
  stop();
  to.push(JSON.stringify(project));
  project = JSON.parse(from.pop());
  selection = null;
  selectedRung = project.rungs[0]?.id;
  changed(redo ? "Cambio rehecho." : "Cambio deshecho.");
}
function currentRung() {
  return project.rungs.find((r) => r.id === selectedRung) || project.rungs[0];
}
function findElement(id) {
  for (const rung of project.rungs)
    for (const branch of ["elementos", "ramaParalela"]) {
      const index = rung[branch].findIndex((e) => e.id === id);
      if (index >= 0)
        return { rung, branch, index, element: rung[branch][index] };
    }
  return null;
}
function renderAll() {
  $("project-name").value = project.nombre;
  $("board-name").textContent = BOARDS[project.board].name.replace(
    " / compatible",
    "",
  );
  $("rung-total").textContent =
    `${project.rungs.reduce((n, r) => n + r.elementos.length + r.ramaParalela.length, 0)} instrucciones`;
  $("sheet-count").textContent = "PLANO CONTINUO";
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
  renderLadder();
  renderInspector();
  renderMonitor();
  renderPlant();
  renderRun();
  window.ladderStudio?.diagnose();
  updateLive();
}
function cellHTML(e) {
  const symbol = project.tablaMapeo[e.direccion],
    name = symbol?.nombre || e.tag || e.direccion,
    detail = e.tipo.startsWith("temporizador")
      ? `${e.presetMs ?? 3000} ms`
      : e.tipo.startsWith("contador")
        ? `PV ${e.presetCount ?? 5}`
        : symbol?.pin != null
          ? LadderProject.pinBinding(project, e.direccion)
          : "Virtual";
  return `<button class="ladder-cell ${selection?.id === e.id ? "selected" : ""}" draggable="true" data-element="${e.id}" data-timer="${e.tipo.startsWith("temporizador") || e.tipo.startsWith("contador")}" aria-label="${esc(TYPES[e.tipo][0])} ${esc(name)} ${esc(e.direccion)}"><svg class="electrical-symbol" viewBox="0 0 100 72" aria-hidden="true">${LadderGeometry.symbol(e.tipo)}</svg><span class="cell-address">${esc(e.direccion)}</span><span class="cell-tag">${esc(name)}</span><span class="logic-state" aria-hidden="true">OFF</span><span class="cell-pin">${esc(detail)}</span>${e.tipo.startsWith("temporizador") ? '<span class="timer-progress" aria-hidden="true"></span>' : ""}</button>`;
}
function slotHTML(rung, branch, index) {
  return `<button class="drop-slot" data-rung="${rung.id}" data-branch="${branch}" data-index="${index}" aria-label="Insertar en ${branch === "elementos" ? "serie" : "paralelo"}, posición ${index + 1}" title="Suelta aquí · clic para pegar">+</button>`;
}
function circuitHTML(r) {
  if (!r.ramaParalela.length)
    return `<div class="rung-line">${r.elementos.map((e, j) => slotHTML(r, "elementos", j) + cellHTML(e)).join("")}${slotHTML(r, "elementos", r.elementos.length)}${!r.elementos.length ? '<span class="rung-empty">Arrastra aquí tu primer contacto</span>' : ""}</div>`;
  const first = r.elementos[0];
  return `<div class="rung-line has-parallel"><div class="input-branch"><div class="branch-main">${slotHTML(r, "elementos", 0)}${cellHTML(first)}<span class="branch-tail"></span></div><div class="branch-parallel"><div class="branch-path">${r.ramaParalela.map((e, j) => slotHTML(r, "ramaParalela", j) + cellHTML(e)).join("")}${slotHTML(r, "ramaParalela", r.ramaParalela.length)}</div></div></div>${r.elementos
    .slice(1)
    .map((e, j) => slotHTML(r, "elementos", j + 1) + cellHTML(e))
    .join(
      "",
    )}${slotHTML(r, "elementos", r.elementos.length)}</div><div class="parallel-caption">∥ Bypass del primer contacto · unión antes del segundo elemento</div>`;
}
function renderLadder() {
  if (window.ladderStudio?.continuous) {
    window.ladderStudio.render();
    return;
  }
  if (window.ladderStudio)
    for (const r of project.rungs) window.ladderStudio.ensureGraph(r);
  $("rungs-container").innerHTML = project.rungs
    .map(
      (r, i) =>
        `<article class="rung-block ${selectedRung === r.id ? "selected" : ""}" data-rung-card="${r.id}"><header class="rung-header"><span class="rung-number">${String(i + 1).padStart(3, "0")}</span><span class="rung-comment">${esc(r.comentario)}</span><button data-action="parallel" title="Añadir contacto en paralelo">${ico("rungs")}</button><button data-action="up" title="Subir peldaño" ${i === 0 ? "disabled" : ""}>${ico("chevron-up")}</button><button data-action="down" title="Bajar peldaño" ${i === project.rungs.length - 1 ? "disabled" : ""}>${ico("chevron-down")}</button><button data-action="delete" title="Eliminar peldaño">${ico("trash")}</button></header><div class="circuit">${circuitHTML(r)}</div></article>`,
    )
    .join("");
  if (!project.rungs.length)
    $("rungs-container").innerHTML =
      '<div class="empty-state"><h2>Tu programa empieza aquí</h2><p>Añade un peldaño y arrastra contactos desde la biblioteca.</p></div>';
  $("rungs-container")
    .querySelectorAll("[data-rung-card]")
    .forEach((card) => {
      card.addEventListener("click", (event) => {
        if (event.target.closest(".ladder-cell,.drop-slot,button")) return;
        selectedRung = card.dataset.rungCard;
        selection = null;
        renderLadder();
        renderInspector();
      });
      card.querySelectorAll("[data-action]").forEach(
        (button) =>
          (button.onclick = () => {
            selectedRung = card.dataset.rungCard;
            const index = project.rungs.findIndex((r) => r.id === selectedRung),
              rung = project.rungs[index];
            if (button.dataset.action === "parallel") {
              if (!rung.elementos[0] || !isContact(rung.elementos[0].tipo))
                return notify(
                  "Añade primero un contacto principal para crear su rama paralela.",
                );
              insertElement(
                { type: "contacto_no" },
                rung.id,
                "ramaParalela",
                rung.ramaParalela.length,
              );
              return;
            }
            mutate(() => {
              if (button.dataset.action === "delete") {
                project.rungs.splice(index, 1);
                selectedRung = project.rungs[0]?.id;
                selection = null;
              } else {
                const next = index + (button.dataset.action === "up" ? -1 : 1);
                [project.rungs[index], project.rungs[next]] = [
                  project.rungs[next],
                  project.rungs[index],
                ];
              }
            });
          }),
      );
    });
  $("rungs-container")
    .querySelectorAll("[data-element]")
    .forEach((cell) => {
      cell.onclick = () => {
        selection = { kind: "element", id: cell.dataset.element };
        selectedRung = findElement(selection.id).rung.id;
        renderLadder();
        renderInspector();
      };
      cell.ondragstart = (event) =>
        startDrag(event, { id: cell.dataset.element });
      cell.ondragend = endDrag;
    });
  $("rungs-container")
    .querySelectorAll(".drop-slot")
    .forEach((slot) => {
      slot.ondragover = (event) => {
        event.preventDefault();
        slot.classList.add("over");
        event.dataTransfer.dropEffect = dragItem?.id ? "move" : "copy";
      };
      slot.ondragleave = () => slot.classList.remove("over");
      slot.ondrop = (event) => {
        event.preventDefault();
        slot.classList.remove("over");
        try {
          const item =
            dragItem ||
            JSON.parse(event.dataTransfer.getData("application/ladder"));
          insertElement(
            item,
            slot.dataset.rung,
            slot.dataset.branch,
            Number(slot.dataset.index),
          );
        } catch {
          notify("Arrastra un elemento de esta biblioteca.");
        }
        endDrag();
      };
      slot.onclick = () => {
        if (clipboard)
          notePaste(),
          insertElement(
            { copy: clipboard },
            slot.dataset.rung,
            slot.dataset.branch,
            Number(slot.dataset.index),
          );
        else {
          selectedRung = slot.dataset.rung;
          window.ladderStudio?.insertMenu(
            slot.dataset.rung,
            slot.dataset.branch,
            Number(slot.dataset.index),
          );
        }
      };
    });
  window.ladderStudio?.render();
}
function startDrag(event, item) {
  dragItem = item;
  event.dataTransfer.setData("application/ladder", JSON.stringify(item));
  event.dataTransfer.effectAllowed = item.id ? "move" : "copy";
  document.body.classList.add("dragging");
}
function endDrag() {
  dragItem = null;
  document.body.classList.remove("dragging");
}
function makeElement(type) {
  const prefix = isContact(type)
    ? "%I"
    : type.startsWith("contador")
      ? "C"
      : type.startsWith("temporizador")
        ? "T"
        : "%Q";
  const used = new Set(
    project.rungs
      .flatMap((r) => [...r.elementos, ...r.ramaParalela])
      .filter(
        (e) =>
          e.tipo.startsWith("temporizador") || e.tipo.startsWith("contador"),
      )
      .map((e) => e.direccion),
  );
  const address =
    prefix === "T" || prefix === "C"
      ? Array.from(
          { length: prefix === "T" ? MAX_TIMERS : MAX_COUNTERS },
          (_, i) => (prefix === "T" ? timerAddress(i) : `${prefix}${i}`),
        ).find((a) => !used.has(a))
      : Object.keys(project.tablaMapeo).find((a) => a.startsWith(prefix)) ||
        `${prefix}0.0`;
  if (!address) {
    notify(
      prefix === "T"
        ? "Ya están usadas las 64 instancias de temporizador T1.0–T8.7."
        : "Ya están usadas las 64 instancias de contador C0–C63.",
    );
    return null;
  }
  return {
    id: uid(),
    tipo: type,
    direccion: address,
    tag: project.tablaMapeo[address]?.nombre || address,
    presetMs: 3000,
    presetCount: 5,
    resetAddress: "",
  };
}
function insertElement(item, rungId, branch, index) {
  if (window.ladderStudio?.continuous && !item.id)
    return window.ladderStudio.add(item);
  if (!item) return;
  const rung = project.rungs.find((r) => r.id === rungId),
    source = item.id ? findElement(item.id) : null;
  if (
    !rung ||
    !["elementos", "ramaParalela"].includes(branch) ||
    (!source && !item.copy && !Object.hasOwn(TYPES, item.type))
  )
    return;
  const element =
    source?.element ||
    (item.copy ? { ...item.copy, id: uid() } : makeElement(item.type));
  if (!element) return;
  const candidate = structuredClone(project),
    target = candidate.rungs.find((r) => r.id === rungId)[branch];
  if (source) {
    candidate.rungs
      .find((r) => r.id === source.rung.id)
      [source.branch].splice(source.index, 1);
    if (source.rung.connections && source.rung.id !== rungId) {
      const sr = candidate.rungs.find((r) => r.id === source.rung.id);
      sr.connections = sr.connections.filter(
        (c) => c.from !== element.id && c.to !== element.id,
      );
    }
    if (
      source.rung.id === rungId &&
      source.branch === branch &&
      source.index < index
    )
      index--;
  }
  target.splice(index, 0, element);
  if (candidate.rungs.find((r) => r.id === rungId).connections) {
    element.x = 80 + index * 130;
    element.y = 50;
  }
  try {
    normalizeProject(candidate);
  } catch (error) {
    return notify(error.message);
  }
  mutate(
    () => {
      project = candidate;
      selectedRung = rungId;
      selection = { kind: "element", id: element.id };
    },
    source ? "Elemento movido." : "Elemento añadido.",
  );
}
function addRung() {
  if (window.ladderStudio?.continuous) return window.ladderStudio.addCircuit();
  if (project.rungs.length >= 256)
    return notify("El proyecto admite hasta 256 peldaños.");
  mutate(() => {
    const r = {
      id: uid(),
      comentario: "Nueva lógica de control",
      elementos: [makeElement("contacto_no"), makeElement("bobina")],
      ramaParalela: [],
    };
    project.rungs.push(r);
    selectedRung = r.id;
    selection = null;
  });
}
$("library").innerHTML = Object.entries(TYPES)
  .map(
    ([type, [name]]) =>
      `<div class="library-entry" data-library-type="${type}"><button class="library-tool" draggable="true" data-type="${type}" title="Arrastrar o añadir ${name}"><span class="library-symbol">${LadderGeometry.symbolSvg(type)}</span><span>${name.replace("Temporizador", "Retardo")}</span></button><button type="button" class="library-info" data-help-type="${type}" aria-label="Ver guía de ${esc(name)}" aria-controls="library-guide" aria-expanded="false" title="Ver ejemplo">${ico("info")}</button></div>`,
  )
  .join("");
function closeLibraryGuide() {
  window.ComponentHelp?.destroy();
  const guide = $("library-guide");
  guide.hidden = true;
  guide.dataset.open = "false";
  $("library")
    .querySelectorAll(".library-entry")
    .forEach((entry) => entry.classList.remove("guide-selected"));
  $("library")
    .querySelectorAll(".library-info")
    .forEach((button) => button.setAttribute("aria-expanded", "false"));
  $("plant-library")
    .querySelectorAll(".plant-library-entry")
    .forEach((entry) => entry.classList.remove("guide-selected"));
  $("plant-library")
    .querySelectorAll(".plant-library-info")
    .forEach((button) => button.setAttribute("aria-expanded", "false"));
}
function showLibraryGuide(type) {
  if (!ELEMENT_HELP[type]) return;
  const guide = $("library-guide");
  if (guide.dataset.open === "true" && guide.dataset.demo === type) {
    closeLibraryGuide();
    return;
  }
  window.ComponentHelp?.destroy();
  guide.innerHTML = libraryGuideHTML(type);
  guide.dataset.demo = type;
  guide.dataset.kind = "ladder";
  guide.dataset.open = "true";
  guide.hidden = false;
  $("library")
    .querySelectorAll(".library-entry")
    .forEach((entry) =>
      entry.classList.toggle(
        "guide-selected",
        entry.dataset.libraryType === type,
      ),
    );
  $("library")
    .querySelectorAll(".library-info")
    .forEach((button) =>
      button.setAttribute(
        "aria-expanded",
        String(button.dataset.helpType === type),
      ),
    );
  wireLibraryGuide();
  window.ComponentHelp?.mount(guide,type,'ladder');
}
function showPlantLibraryGuide(type) {
  const def = window.LadderPlant?.CATALOG?.[type];
  if (!def) return;
  const guide = $("library-guide");
  if (guide.dataset.open === "true" && guide.dataset.kind === "plant" && guide.dataset.demo === type) return closeLibraryGuide();
  window.ComponentHelp?.destroy();
  guide.innerHTML = `${libraryGuideControls()}<span class="library-guide-kicker">GUÍA DE PLANTA</span><strong id="library-guide-title">${esc(window.ComponentLessons?.plant?.[type]?.title || def.name)}</strong>`;
  guide.dataset.demo = type; guide.dataset.kind = "plant"; guide.dataset.open = "true"; guide.hidden = false;
  $("plant-library").querySelectorAll(".plant-library-entry").forEach(entry => entry.classList.toggle("guide-selected", entry.dataset.libraryType === type));
  $("plant-library").querySelectorAll(".plant-library-info").forEach(button => button.setAttribute("aria-expanded", String(button.dataset.helpType === type)));
  wireLibraryGuide();
  window.ComponentHelp?.mount(guide,type,'plant');
}
window.closeLibraryGuide = closeLibraryGuide;
window.showPlantLibraryGuide = showPlantLibraryGuide;
$("library")
  .querySelectorAll(".library-info")
  .forEach((button) => {
    button.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      showLibraryGuide(button.dataset.helpType);
    };
  });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("library-guide").dataset.open === "true")
    closeLibraryGuide();
});
document.addEventListener("pointerdown", (event) => {
  const guide = $("library-guide");
  if (
    guide.dataset.open === "true" &&
    !guide.contains(event.target) &&
    !event.target.closest?.(".library-info, .plant-library-info, .object-help, .component-help-trigger")
  )
    closeLibraryGuide();
});
$("library")
  .querySelectorAll(".library-tool")
  .forEach((button) => {
    button.ondragstart = (event) => {
      closeLibraryGuide();
      startDrag(event, { type: button.dataset.type });
    };
    button.ondragend = endDrag;
    button.onclick = () => {
      closeLibraryGuide();
      if (!currentRung()) addRung();
      const r = currentRung(),
        last = r.elementos.at(-1),
        contact = isContact(button.dataset.type);
      insertElement(
        { type: button.dataset.type },
        r.id,
        "elementos",
        contact && last && !isContact(last.tipo)
          ? r.elementos.length - 1
          : r.elementos.length,
      );
    };
  });
function addressOptions(selected, type) {
  const addresses = new Set(Object.keys(project.tablaMapeo));
  for (let i = 0; i < Math.max(MAX_TIMERS, MAX_COUNTERS); i++) {
    if (i < MAX_COUNTERS) {
      if (i < 8) addresses.add(`%M0.${i}`);
      addresses.add(`C${i}`);
    }
    if (i < MAX_TIMERS) addresses.add(timerAddress(i));
  }
  addresses.add(selected);
  return [...addresses]
    .filter(
      (a) =>
        isContact(type) ||
        (type.startsWith("temporizador")
          ? a.startsWith("T")
          : type.startsWith("contador")
            ? a.startsWith("C")
            : /^%[QM]/.test(a)),
    )
    .map(
      (a) =>
        `<option value="${esc(a)}" ${a === selected ? "selected" : ""}>${esc(a)} · ${esc(project.tablaMapeo[a]?.nombre || (a.startsWith("T") ? "Temporizador" : a.startsWith("C") ? "Contador" : "Memoria"))}</option>`,
    )
    .join("");
}
function renderInspector() {
  if (running) return;
  const container = $("inspector-content"),
    found = selection?.kind === "element" ? findElement(selection.id) : null;
  const plantObject =
    selection?.kind === "plant"
      ? project.plant.find((o) => o.id === selection.id)
      : null;
  if (found) {
    const e = found.element,
      symbol = project.tablaMapeo[e.direccion];
    const description = isContact(e.tipo)
      ? e.tipo === "contacto_no"
        ? "Deja pasar la señal cuando su referencia vale 1."
        : "Deja pasar la señal cuando su referencia vale 0."
        : e.tipo.startsWith("contador")
          ? "Cuenta flancos: mantener pulsado cuenta una vez. C vale 1 al alcanzar el objetivo (CTU) o cero (CTD). Reiniciar tiene prioridad."
        : e.tipo.startsWith("temporizador")
          ? TIMER_GUIDE[e.tipo]
          : ELEMENT_HELP[e.tipo]?.[1] ||
            "Escribe el resultado del circuito en su salida o marca.";
    container.innerHTML = `<div class="component-heading"><div class="component-preview ladder-preview"><svg viewBox="0 0 100 72">${LadderGeometry.symbol(e.tipo)}</svg></div><div><span class="eyebrow">LADDER · INSTRUCCIÓN</span><h2>${esc(TYPES[e.tipo][0])}</h2></div></div><p class="component-description">${description}</p><form id="element-form"><label>Tipo de instrucción<select id="element-type">${Object.entries(
      TYPES,
    )
      .filter(([t]) => {
        const allowed = project.recreation
          ? LadderArcade.GAMES[project.recreation.game]?.allowed || LadderArcade.BASIC
          : null;
        return !allowed || allowed.includes(t) || t === e.tipo;
      })
      .map(
        ([t, [name]]) =>
          `<option value="${t}" ${e.tipo === t ? "selected" : ""}>${name}</option>`,
      )
      .join(
        "",
      )}</select></label><label>Variable / dirección<select id="element-address">${addressOptions(e.direccion, e.tipo)}</select></label><label>Nombre de variable · compartido<input id="element-tag" maxlength="80" value="${esc(symbol?.nombre || e.tag)}"></label><label id="timer-field" ${e.tipo.startsWith("temporizador") ? "" : "hidden"}>Tiempo (ms)<input id="element-preset" type="number" min="0" max="3600000" step="1" value="${e.presetMs ?? 3000}"></label><div id="counter-fields" ${e.tipo.startsWith("contador") ? "" : "hidden"}><label>Cuenta objetivo<input id="element-count" type="number" min="1" max="65535" value="${e.presetCount ?? 5}"></label><label>Reiniciar cuando esta señal valga 1<select id="element-reset"><option value="">Sin reinicio externo</option>${addressOptions(e.resetAddress || "", "contacto_no")}</select></label></div>${found.rung.connections ? `<details class="appearance-options"><summary>Posición en el plano</summary><div class="property-grid"><label>X · circuito<input id="element-x" type="number" min="40" max="20000" value="${e.x || 40}"></label><label>Y · circuito<input id="element-y" type="number" min="10" max="20000" value="${e.y || 10}"></label></div></details>` : ""}<div class="pin-assignment"><span>PIN FÍSICO</span><strong>${symbol?.pin != null ? LadderProject.pinBinding(project, e.direccion) : "Sin asignar"}</strong></div><button class="primary full-width">Aplicar cambios</button></form><button id="element-mapping" class="full-width">Asignar pines ${ico("external")}</button><div class="button-row"><button id="move-left" title="Mover antes">${ico("arrow-left")}Mover</button><button id="move-right" title="Mover después">Mover ${ico("arrow-right")}</button></div><div class="button-row"><button id="copy-element">Copiar</button><button id="delete-element" class="danger">Eliminar</button></div>`;
    $("element-type").onchange = () => {
      $("element-address").innerHTML = addressOptions(
        e.direccion,
        $("element-type").value,
      );
      $("counter-fields").hidden =
        !$("element-type").value.startsWith("contador");
      $("timer-field").hidden =
        !$("element-type").value.startsWith("temporizador");
    };
    $("element-address").onchange = () =>
      ($("element-tag").value =
        project.tablaMapeo[$("element-address").value]?.nombre ||
        $("element-address").value);
    $("element-form").onsubmit = (event) => {
      event.preventDefault();
      const patch = {
        tipo: $("element-type").value,
        direccion: $("element-address").value,
        tag: $("element-tag").value.trim(),
        presetMs: Number($("element-preset").value),
        presetCount: Number($("element-count").value),
        resetAddress: $("element-reset").value,
        ...(found.rung.connections
          ? { x: Number($("element-x").value), y: Number($("element-y").value) }
          : {}),
      };
      const candidate = structuredClone(project),
        cr = candidate.rungs.find((r) => r.id === found.rung.id);
      Object.assign(cr[found.branch][found.index], patch);
      try {
        LadderProject.renameSymbol(candidate,patch.direccion,patch.tag || patch.direccion);
        normalizeProject(candidate);
      } catch (error) {
        return notify(error.message);
      }
      mutate(() => { Object.assign(e, patch); LadderProject.renameSymbol(project,patch.direccion,patch.tag || patch.direccion); }, "Variable actualizada en todas sus referencias.");
      if ($("properties-dialog")?.open) $("properties-dialog").close();
    };
    $("element-mapping").onclick = openMapping;
    if (window.ladderStudio?.continuous) {
      $("move-left").parentElement.hidden = true;
      const appearance = $("element-form").querySelector(".appearance-options");
      if (appearance)
        $("element-form").insertBefore(
          appearance,
          $("element-form").querySelector("button"),
        );
    }
    $("move-left").disabled = found.index === 0;
    $("move-right").disabled =
      found.index === found.rung[found.branch].length - 1;
    $("move-left").onclick = () =>
      insertElement({ id: e.id }, found.rung.id, found.branch, found.index - 1);
    $("move-right").onclick = () =>
      insertElement({ id: e.id }, found.rung.id, found.branch, found.index + 2);
    $("copy-element").onclick = () => {
      clipboard = structuredClone(e);
      clipboardOrigin = project.huella?.archivo || null;
      window.codegoClipboardTarget = "ladder";
      notify("Instrucción Ladder copiada. Ctrl+V la pega en Ladder.");
    };
    $("delete-element").onclick = deleteSelected;
  } else if (plantObject) {
    window.plantEditor?.inspect(plantObject, container);
  } else {
    const r = currentRung();
    container.innerHTML = `<span class="eyebrow">PROGRAMA PRINCIPAL</span><h2>${r ? "Plano de control" : "Tu espacio de trabajo"}</h2><p class="hint">Construye la condición con contactos y termina la línea con una bobina.</p>${r ? `<label>Comentario<input id="rung-comment" maxlength="240" value="${esc(r.comentario)}"></label><div class="pin-assignment"><span>INSTRUCCIONES</span><strong>${r.elementos.length + r.ramaParalela.length}</strong></div><button id="inspector-parallel" class="full-width">${r.connections ? "+ Instrucción para cablear" : "+ Contacto en paralelo"}</button>` : ""}<button id="inspector-mapping" class="full-width">Configurar placa y variables ${ico("external")}</button>`;
    if (r) {
      $("rung-comment").onchange = (event) => {
        const value = event.target.value;
        mutate(() => (r.comentario = value));
      };
      $("inspector-parallel").onclick = () =>
        r.connections
          ? window.ladderStudio.insertMenu(
              r.id,
              "elementos",
              r.elementos.length,
            )
          : insertElement(
              { type: "contacto_no" },
              r.id,
              "ramaParalela",
              r.ramaParalela.length,
            );
    }
    $("inspector-mapping").onclick = openMapping;
  }
  window.VariableUI?.enhance?.();
}
function deleteSelected() {
  if (selection?.kind !== "element") return;
  const f = findElement(selection.id);
  if (!f) return;
  if (f.branch === "elementos" && f.index === 0 && f.rung.ramaParalela.length)
    return notify("Elimina primero los contactos de la rama paralela.");
  window.ladderStudio?.cancel();
  mutate(() => {
    f.rung[f.branch].splice(f.index, 1);
    if (f.rung.connections)
      f.rung.connections = f.rung.connections.filter(
        (c) => c.from !== f.element.id && c.to !== f.element.id,
      );
    selection = null;
  }, "Elemento eliminado.");
}
function renderMonitor() {
  $("io-monitor").innerHTML = Object.entries(project.tablaMapeo)
    .map(
      ([a, s]) =>
        `<div class="io-row"><span>${esc(s.nombre)}<small>${esc(a)}${s.pin != null ? " → " + esc(LadderProject.pinBinding(project, a)) : " · interno"}</small></span><button class="io-value" data-io="${esc(a)}" aria-label="Cambiar entrada ${esc(a)}" ${!a.startsWith("%I") || connected || project.plant.some((o) => (o.address === a && LadderPlant.CATALOG[o.type].input) || LadderPlant.INPUT_FIELDS.some(key => o[key] === a)) ? "disabled" : ""}>0</button></div>`,
    )
    .join("");
  $("io-monitor")
    .querySelectorAll("[data-io]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          engine.forzarEntrada(b.dataset.io, !engine.leerValor(b.dataset.io));
          updateLive();
        }),
    );
}
function renderRun() {
  const hint=$("sheet-hint")||document.querySelector('.sheet-heading>span:last-child');
  if(hint)hint.textContent=running?'Azul: contacto cerrado · Verde: corriente':'Arrastra para seleccionar · Shift suma · Ctrl A selecciona todo';
  $("toggle-run").innerHTML = running ? `${ico("stop")}<span>Editar</span>` : `${ico("play")}<span>Simular</span>`;
  $("run-state").innerHTML =
    `<i></i> ${running ? (connected ? "EN LÍNEA · RUN" : "SIMULACIÓN · RUN") : "EN EDICIÓN"}`;
  $("run-state").classList.toggle("running", running);
  $("step").hidden = true;
  document.body.classList.toggle("is-simulating", running);
  window.dispatchEvent(new Event("simulation-mode"));
}
function programErrors() {
  const problems = LadderDiagnostics.validate(project);
  return (
    problems.find((p) => p.level === "error" && !p.source)?.message || null
  );
}
async function configureHardware(candidate) {
  if (transport === "agent") {
    const result = await rpc("sincronizarLadder", LadderProject.ioProject(candidate));
    for(const [a,v]of Object.entries(result.entradas||{})){
      window.physicalInputs[a]=!!v;window.physicalReports[a]=result.reports?.[a]||{};
      if(!window.virtualInputsEnabled&&!window.mixedInputsEnabled)engine.forzarEntrada(a,v);
    }
    if (!result.verification)
      throw new Error(
        "Actualiza y reinicia el agente local: esta versión no confirma pines.",
      );
    return result.verification;
  }
  if (session?.repairProject) return session.repairProject(candidate);
  session.configure(candidate.tablaMapeo, candidate.board);
  return await session.verify();
}
async function prepareRun() {
  if(LadderProject.devicesOf(project).length>1&&!connected&&$("input-source").value!=="virtual"){
    notify("Conecta y verifica todas las placas para usar entradas físicas. Para probar sin USB, elige Planta en Fuente de entradas.");
    return false;
  }
  const error = programErrors();
  if (error) {
    notify(error);
    return false;
  }
  if (connected && !hardwareSynced) {
    try {
      await window.HardwareUX.synchronize(() => configureHardware(project));
      window.HardwareUX?.verified();
      hardwareSynced = true;
    } catch (error) {
      notify(error.message);
      return false;
    }
  }
  return true;
}
// Cada simulación arranca de la escena inicial (como encender el tablero): sin motores quemados ni cajas de la corrida anterior.
async function startSimulation() {
  if (running) return true;
  if (!(await prepareRun())) return false;
  window.plantEditor?.reset();
  window.plantEditor?.render();
  running = true;
  window.plantEditor?.mode("operate");
  renderRun();
  return true;
}
function stopSimulation() {
  if (running) stop();
}
async function restartSimulation() {
  stopSimulation();
  return startSimulation();
}
// Puerta de entrada para los módulos que no comparten el ámbito de este archivo (Supervisor, pruebas, futuras funciones).
window.CodeGO = window.CodeGO || {};
Object.assign(window.CodeGO, { startSimulation, stopSimulation, restartSimulation });
Object.defineProperty(window.CodeGO, "running", { get: () => running, configurable: true });
$("toggle-run").onclick = async () => {
  if (running) stop();
  else await startSimulation();
};
$("step").onclick = async () => {
  if (await prepareRun()) {
    window.plantEditor?.beforeScan();
    engine.ejecutarCiclo();
    window.plantEditor?.tick(0.02);
    updateLive();
    sendOutputs();
  }
};
function updateLive() {
  const palmPanels=window.PalmBeatUI?.renderPanels;
  if(palmPanels && !palmPanels.ladder && !palmPanels.plant){
    $("scan-time").textContent=`Ciclo ${engine.ultimoTiempoEscaneo.toFixed(2)} ms`;
    return;
  }
  const liveElements = new Map();
  for (const rung of project.rungs)
    for (const element of [...rung.elementos, ...rung.ramaParalela])
      liveElements.set(element.id, { rung, element });
  (palmPanels?.ladder===false?[]:document.querySelectorAll("[data-element]")).forEach((cell) => {
    const f = liveElements.get(cell.dataset.element);
    if (f?.element.tipo.startsWith("temporizador")) {
      const t = engine.temporizadores[f.element.direccion];
      const pin = cell.querySelector(".cell-pin"),
        bar = cell.querySelector(".timer-progress");
      const preset = f.element.presetMs ?? 3000;
      const elapsed = Math.min(preset, Math.max(0, t?.acumuladoMs || 0));
      const countdown = f.element.tipo !== "temporizador_ton";
      const remaining = t?.completado ? Math.max(0, preset - elapsed) : 0;
      const shown = countdown ? remaining : elapsed;
      const label = countdown ? "Restan" : "Transcurrido";
      const input = Boolean(t?.entrada),
        output = Boolean(t?.completado);
      let status;
      if (f.element.tipo === "temporizador_ton")
        status = !input
          ? "Listo"
          : output
            ? "PT cumplido"
            : `Cuenta ${(elapsed / 1000).toFixed(1)} / ${(preset / 1000).toFixed(1)} s`;
      else if (f.element.tipo === "temporizador_tof")
        status = input
          ? "Espera IN=0"
          : output
            ? `Apaga en ${(remaining / 1000).toFixed(1)} s`
            : "Finalizado";
      else
        status = output
          ? `Pulso · restan ${(remaining / 1000).toFixed(1)} s`
          : input
            ? "Espera nuevo flanco"
            : "Listo";
      if (pin)
        pin.textContent = `${status} · IN ${Number(input)} Q ${Number(output)}`;
      cell.dataset.timing = String(Boolean(t?.activo && (countdown || !t?.completado)));
      cell.dataset.timerInput = input ? "on" : "off";
      cell.dataset.timerOutput = output ? "on" : "off";
      cell.title = `${TYPES[f.element.tipo][0]} · IN=${Number(input)} · Q=${Number(output)} · ${label}: ${Math.round(shown)} ms · PT: ${preset} ms`;
      if (bar) {
        bar.style.setProperty("--timer-progress", `${preset ? Math.min(100, shown / preset * 100) : (t?.completado ? 100 : 0)}%`);
      }
    }
    if (f?.element.tipo.startsWith("contador")) {
      const text = cell.querySelector(".cell-pin");
      if (text)
        text.textContent = `${engine.contadores[f.element.direccion]?.valor || 0} / ${f.element.presetCount ?? 5}`;
    }
    if (f && f.element.direccion.startsWith("%I")) {
      const value = engine.leerValor(f.element.direccion);
      cell.classList.toggle("input-on", value);
      cell.dataset.inputValue = value ? "1" : "0";
      cell.title = `${f.element.direccion} = ${Number(value)} · ${running ? "Pulsa para accionar el mando" : "Entrada en vivo; pulsa Simular para ejecutar salidas"}`;
    }
    if (f) {
      const isCoil = f.element.tipo.startsWith("bobina"),
        output = window.PalmBeatUI?.outputValue(f.element.direccion) ?? engine.leerValor(f.element.direccion),
        powered = Boolean(engine.inputTrace?.[f.element.id]),
        active = isCoil
          ? powered
          : f.rung.connections
            ? Boolean(engine.trace?.[f.element.id])
            : isContact(f.element.tipo)
              ? engine.evaluarElemento(f.element)
              : output;
      if (isContact(f.element.tipo)) {
        const closed = f.element.tipo === 'contacto_nc' ? !output : !!output;
        cell.dataset.contactClosed = String(closed);
        cell.title = `${f.element.direccion} = ${Number(output)} · Contacto ${f.element.tipo === 'contacto_nc' ? 'NC' : 'NA'} ${closed ? 'cerrado' : 'abierto'} · ${active ? 'Con corriente' : 'Sin corriente desde la izquierda'}`;
        cell.setAttribute('aria-label', `${project.tablaMapeo[f.element.direccion]?.nombre || f.element.direccion}: ${cell.title}`);
      }
      cell.classList.toggle("activo", active);
      cell.classList.toggle("stored-on", isCoil && output && !powered);
      if (f.element.tipo === "bobina") {
        cell.classList.toggle("coil-overwritten", powered && !output);
        const label = `${f.element.direccion} · Entrada de la bobina ${Number(powered)} · Q final ${Number(output)}`;
        cell.title = label;
        cell.setAttribute("aria-label", `${project.tablaMapeo[f.element.direccion]?.nombre || f.element.direccion} · ${label}`);
      }
      cell.dataset.logicState = active ? "on" : "off";
      const state = cell.querySelector(".logic-state");
      if (state) {
        state.textContent = f.element.tipo.startsWith("temporizador")
          ? `IN ${Number(Boolean(engine.temporizadores[f.element.direccion]?.entrada))} · Q ${Number(engine.leerValor(f.element.direccion))}`
          : f.element.tipo === "bobina"
            ? `IN ${Number(powered)} · Q ${Number(output)}`
          : f.element.tipo === "bobina_set"
            ? powered
              ? "SET · Q=1"
              : output
                ? "MEMORIA · Q=1"
                : "Q=0"
            : f.element.tipo === "bobina_reset"
              ? powered
                ? "RESET · Q=0"
                : `Q=${Number(output)}`
          : isContact(f.element.tipo)
            ? cell.dataset.contactClosed === 'true' ? 'CERRADO' : 'ABIERTO'
          : active
            ? "ON"
            : "OFF";
      }
      if (f.element.tipo === "bobina_set" && output && !powered)
        cell.title = `${f.element.tag || f.element.direccion}: salida memorizada por SET. Sólo una bobina RESET con la misma referencia la apaga.`;
    }
  });
  document.querySelectorAll("[data-io]").forEach((b) => {
    const v = window.PalmBeatUI?.outputValue(b.dataset.io) ?? engine.leerValor(b.dataset.io);
    b.textContent = v ? "1" : "0";
    b.classList.toggle("on", v);
    b.setAttribute("aria-pressed", String(v));
  });
  if(palmPanels?.ladder!==false) window.ladderStudio?.updateLive();
  if(palmPanels?.plant!==false) window.plantEditor?.updateLive();
  $("scan-time").textContent =
    `Ciclo ${engine.ultimoTiempoEscaneo.toFixed(2)} ms`;
}
function renderPlant() {
  window.plantEditor?.render();
}
// One import contract for plant images and both canvas backgrounds.
async function readProjectImage(file) {
  if (!file || !["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 2000000)
    throw new Error("Elige una imagen PNG, JPEG o WebP de hasta 2 MB.");
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer el archivo de imagen. Vuelve a seleccionarlo."));
    reader.onabort = () => reject(new Error("La lectura de la imagen se canceló."));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = data;
  try { await image.decode(); }
  catch { throw new Error("El archivo no contiene una imagen válida. Elige otro PNG, JPEG o WebP."); }
  if (JSON.stringify(project).length + data.length > 11000000)
    throw new Error("El proyecto supera 11 MB. Reduce las imágenes antes de añadir más.");
  return { data, width: image.naturalWidth, height: image.naturalHeight };
}
$("plant-background").onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file || running) return;
  const owner = project;
  try {
    const { data } = await readProjectImage(file);
    if (owner !== project || running) return notify("Importación cancelada: cambió el proyecto o comenzó la simulación.");
    mutate(() => (project.background = data));
  } catch (error) { notify(error.message); }
};
$("clear-background").onclick = () => mutate(() => (project.background = ""));
function setView(view) {
  if (window.PalmBeatUI?.onWorkspaceView(view)) return;
  if(!window.RecreationGames?.isEngine(project))window.plantEditor?.library(view === "ladder" ? "ladder" : "plant");
  $("workspace-content").dataset.view = view;
  if (sessionLive) window.Autosave?.session.patch({ view });
  document.querySelectorAll("[data-view]").forEach((b) => {
    if (b.tagName === "BUTTON") {
      b.classList.toggle("active", b.dataset.view === view);
      b.setAttribute("aria-pressed", String(b.dataset.view === view));
    }
  });
}
document
  .querySelectorAll("button[data-view]")
  .forEach((b) => (b.onclick = () => setView(b.dataset.view)));
$("show-program").onclick = () => setView("ladder");
$("show-board").onclick = openMapping;
$("add-rung").onclick = addRung;
$("add-rung-bottom").onclick = addRung;
$("undo").onclick = () => undo();
$("redo").onclick = () => undo(true);
$("project-name").onchange = (event) => {
  const name = event.target.value.trim() || "Mi proyecto";
  mutate(() => (project.nombre = name));
};
function fillBoards(select, selected) {
  select.innerHTML = Object.entries(BOARDS)
    .map(
      ([id, b]) =>
        `<option value="${id}" ${id === selected ? "selected" : ""}>${esc(b.name)}</option>`,
    )
    .join("");
}
function openMapping() {
  if(window.MultiHardware?.busy)return notify("Espera a que termine la operación USB o cancela la localización.");
  mappingDraft = structuredClone(project.tablaMapeo);
  mappingBoard = project.board;
  mappingDevices = LadderProject.devicesOf(project); mappingActiveDevice = "main"; mappingNetwork={mode:LadderProject.networkMode(project)};
  fillBoards($("board-select"), mappingBoard);
  renderMapping();
  $("mapping-error").textContent = "";
  const dlg = $("mapping-dialog");
  if (!dlg.open) dlg.showModal();
  window.VariableUI?.decorateMapping();
}
function closeMapping() {
  $("mapping-error").textContent = "";
  mappingDraft = structuredClone(project.tablaMapeo);
  mappingBoard = project.board;
  const dlg = $("mapping-dialog");
  if (dlg?.open) dlg.close();
}
function mappingProject(table=mappingDraft) { return {board:mappingDevices[0]?.board || mappingBoard, devices:mappingDevices.length?mappingDevices:undefined, network:mappingNetwork, tablaMapeo:table, recreation:project.recreation}; }
function mappingDevice(symbol) { return LadderProject.deviceFor(mappingProject(),symbol); }
function readMapping() {
  const draft = {};
  for (const row of $("mapping-body").querySelectorAll("tr")) {
    const address = row
      .querySelector("[data-field=address]")
      .value.trim()
      .toUpperCase();
    if (Object.hasOwn(draft, address))
      throw new Error(`La dirección ${address} está repetida.`);
    draft[address] = {
      nombre: row.querySelector("[data-field=name]").value.trim() || address,
      pin:
        row.querySelector("[data-field=pin]").value === ""
          ? null
          : Number(row.querySelector("[data-field=pin]").value),
      tipo: address.startsWith("%I")
        ? "DI"
        : address.startsWith("%Q")
          ? "DO"
          : "MEM",
      wiring: address.startsWith("%I")
        ? row.querySelector("[data-field=wiring]").value
        : undefined,
      ...(row.querySelector("[data-field=device]")?.value && row.querySelector("[data-field=device]").value!=="main" ? {device:row.querySelector("[data-field=device]").value}:{}),
      comentario: mappingDraft[address]?.comentario || project.tablaMapeo[address]?.comentario || "",
    };
  }
  return draft;
}
function wiringOptions(board, pin, current) {
  const restricted = pin != null && [...(BOARDS[board]?.inputOnly || []), ...(BOARDS[board]?.analogOnly || [])].includes(Number(pin));
  const values = restricted ? ["external-high", "external-low"] : Object.keys(LadderProject.INPUT_WIRING);
  let selected = current || (restricted ? "external-high" : "pullup-low");
  if (restricted && LadderProject.inputWiring(selected)?.pullup)
    selected = LadderProject.inputWiring(selected).activeLow ? "external-low" : "external-high";
  return values.map(value => `<option value="${value}" ${selected === value ? "selected" : ""}>${LadderProject.INPUT_WIRING[value].label}</option>`).join("");
}
function renderMapping() {
  const b = BOARDS[mappingBoard],
    used = new Set(Object.values(mappingDraft).filter(s=>LadderProject.deviceId(s)===mappingActiveDevice).map((s) => s.pin).filter((pin) => pin != null).map(pin=>LadderProject.physicalPin(mappingBoard,pin))),
    availablePins = LadderProject.projectPinsFor(mappingProject(),undefined,mappingActiveDevice),
    shownPins = b.pins
      ? [...new Set(b.pins)]
      : [...new Set([
          ...Array.from({ length: b.digital }, (_, i) => i),
          ...(b.analogPins || []),
        ])];
  $("board-preview").innerHTML =
    `<div class="board-pcb"><h3>${esc(b.name.replace(/^Arduino /, ""))}</h3><p>${new Set(availablePins.map(pin=>LadderProject.physicalPin(mappingBoard,pin))).size} pines físicos asignables · ${b.analog || 0} etiquetas analógicas · ${b.voltage} V</p><div class="board-chip">${b.chip}</div><div class="pin-grid">${shownPins.map((pin) => { const isAvailable = availablePins.includes(pin); const label = LadderProject.pinLabel(mappingBoard, pin); const assigned=used.has(LadderProject.physicalPin(mappingBoard,pin)); const description=`${assigned ? "Asignado" : "Sin asignar"}. ${LadderProject.pinDescription(mappingBoard,pin)}`; return `<span tabindex="0" data-pin="${pin}" class="pin ${assigned ? "used" : ""} ${!isAvailable ? "reserved" : ""}" title="${esc(description)}" aria-label="${esc(label+': '+description)}">${label}</span>`; }).join("")}</div></div>`;
  $("board-docs").href = b.url;
  $("board-note").textContent =
    b.note ||
    "D0/D1 están reservados para serie. A0, A1 y los demás pines analógicos aparecen como E/S digitales mediante Firmata; en Nano A6/A7 son entradas analógicas únicamente. Los clones usan el perfil de la placa que emulan.";
  $("mapping-body").innerHTML = Object.entries(mappingDraft).map(([a,s])=>{
    const d=mappingDevice(s),board=d.board;
    const pins=LadderProject.projectPinsFor(mappingProject(),a,d.id);
    return `<tr><td><input data-field="address" aria-label="Dirección ${esc(a)}" value="${esc(a)}" maxlength="6"></td><td><input data-field="name" aria-label="Nombre ${esc(a)}" value="${esc(s.nombre)}" maxlength="80"></td><td class="mapping-device-cell"><select data-field="device" aria-label="Placa ${esc(a)}" style="border-left:4px solid ${LadderProject.deviceVisual(mappingProject(),d).color}">${mappingDevices.map(device=>`<option value="${device.id}" ${device.id===d.id?'selected':''}>${esc(LadderProject.deviceVisual(mappingProject(),device).label)}</option>`).join('')}</select></td><td><select data-field="pin" aria-label="Pin ${esc(a)}"><option value="">Sin pin</option>${pins.map(pin=>`<option value="${pin}" ${s.pin===pin?'selected':''}>${esc(LadderProject.pinLabel(board,pin))}</option>`).join('')}${s.pin!=null&&!pins.includes(s.pin)?`<option selected value="${s.pin}">${esc(LadderProject.pinLabel(board,s.pin))} (no válido)</option>`:''}</select></td><td>${a.startsWith('%I')?`<select data-field="wiring" aria-label="Cableado ${esc(a)}">${wiringOptions(board,s.pin,s.wiring)}</select>`:'<span class="wiring-na">—</span><input type="hidden" data-field="wiring" value="">'}</td><td><button aria-label="Eliminar variable ${esc(a)}">${ico('x')}</button></td></tr>`;
  }).join('');
  $("mapping-dialog").classList.toggle('multiple-boards',mappingDevices.length>1);
  window.MultiHardware?.renderMappingControls();
  $("mapping-body").querySelectorAll('[data-field=device]').forEach(select=>{
    select.onchange=()=>{const a=select.closest('tr').querySelector('[data-field=address]').value;mappingDraft=readMapping();mappingDraft[a].pin=null;renderMapping();$("mapping-error").textContent='Placa cambiada en el borrador. Elige su pin antes de aplicar.';};
  });
  window.VariableUI?.decorateMapping();
  $("mapping-body")
    .querySelectorAll("tr")
    .forEach(
      (row) => (row.querySelector("button").onclick = () => { if (row.querySelector("button").disabled) return; row.remove(); window.VariableUI?.refreshCapacity(); }),
    );
}
$("board-select").onchange = () => {
  try {
    mappingDraft = readMapping();
    mappingBoard = $("board-select").value;
    mappingDevices.find(d=>d.id===mappingActiveDevice).board=mappingBoard;
    renderMapping();
  } catch (error) {
    $("mapping-error").textContent = error.message;
    $("board-select").value = mappingBoard;
  }
};
$("add-variable").onclick = () => {
  try {
    mappingDraft = readMapping();
    let address;
    for (let i = 0; i < 64; i++) {
      const a = `%M${Math.floor(i / 8)}.${i % 8}`;
      if (!Object.hasOwn(mappingDraft, a)) {
        address = a;
        break;
      }
    }
    if (!address) throw new Error("Ya están creadas las 64 marcas internas.");
    mappingDraft[address] = {
      nombre: "NUEVA_VARIABLE",
      pin: null,
      tipo: "MEM",
      comentario: "",
    };
    renderMapping();
    $("mapping-body").lastElementChild.querySelector("input").focus();
  } catch (error) {
    $("mapping-error").textContent = error.message;
  }
};
let mappingApplying = false;
$("apply-mapping").onclick = async () => {
  const button = $("apply-mapping");
  if (mappingApplying || button.disabled || running) return;
  mappingApplying = true;
  button.disabled = true;
  const previous = {
    ...project,
    tablaMapeo: structuredClone(project.tablaMapeo),
  };
  try {
    const table = readMapping(),
      board = mappingDevices[0].board, network=structuredClone(mappingNetwork), devices=LadderProject.devicesOf({...mappingProject(),network});
    validateMapping(table, board, devices, network);
    if(window.RecreationGames?.isEngine(project))for(const [a,s]of Object.entries(table))if(s.pin!=null&&!window.RecreationGames.signalInfo({recreation:project.recreation,tablaMapeo:table},a).canMapPin)throw new Error(`${a} es una señal virtual del juego. Úsala como contacto y crea otra salida %Q con un pin libre.`);
    LadderProject.validateSymbolNames(table);
    for (const a of LadderProject.referencedAddresses(project)) if (!table[a]) throw new Error(`${a} está en uso. Reasigna sus componentes antes de eliminarla.`);
    const topologyChanged=LadderProject.hardwareSignature({...project,tablaMapeo:{}})!==LadderProject.hardwareSignature({board,devices,network,tablaMapeo:{}});
    if(connected&&topologyChanged)await disconnectHardware();
    const live = connected, wasSynced = hardwareSynced;
    const changedPins = LadderProject.hardwareSignature(previous) !== LadderProject.hardwareSignature({board,devices,network,tablaMapeo:table});
    if (live && (changedPins || !wasSynced)) {
      stop();
      $("mapping-error").textContent =
        "Aplicando pines y verificando la misma conexión USB…";
      await HardwareUX.synchronize(async () => {
        hardwareSynced = false;
        window.physicalInputs = {};
        window.physicalReports = {};
        try {
          await configureHardware({ ...project, tablaMapeo: table, board, devices, network });
        } catch (error) {
          try {
            await configureHardware(previous);
            hardwareSynced = true;
          } catch {
            throw new Error(
              error.message +
                " No se pudo restaurar el mapeo anterior. Programa detenido; revisa USB.",
            );
          }
          throw new Error(
            error.message +
              " Se restauró el mapeo anterior y se conservó el puerto USB.",
          );
        }
      });
    }
    mutate(() => {
      project.tablaMapeo = table;
      project.board = board;
      project.devices = devices;
      project.network = network;
    });
    hardwareSynced = live && connected;
    if (hardwareSynced) HardwareUX.verified();
    $("mapping-dialog").close();
    notify(
      live
        ? "Mapeo verificado. USB sigue conectado; pulsa Simular para continuar."
        : topologyChanged ? "Placas actualizadas. Abre USB y conecta cada placa antes de simular." : "Placa y asignaciones actualizadas.",
    );
  } catch (error) {
    $("mapping-error").textContent = error.message;
  } finally {
    mappingApplying = false;
    button.disabled = false;
  }
};
$("mapping-cancel")?.addEventListener("click", (e) => {
  e.preventDefault();
  closeMapping();
});
$("mapping-dialog")?.addEventListener("close", () => {
  $("mapping-error").textContent = "";
  mappingDraft = structuredClone(project.tablaMapeo);
  mappingBoard = project.board;
});
$("new-project").onclick = () => {
  clearActivePractice();
  fillBoards($("new-board"), project.board);
  const dlg = $("project-dialog");
  if (!dlg.open) dlg.showModal();
};
$("project-form").onsubmit = async (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  const created = makeProject(
    data.get("name").trim() || "Mi proyecto",
    data.get("board"),
    data.get("template") === "motor",
  );
  // El nombre del alumno es obligatorio: si cancela, no se crea nada ni se pierde el proyecto abierto.
  if (window.IdentityUI && !(await window.IdentityUI.stamp(created, { tipo: "proyecto", titulo: created.nombre, reason: "Todo archivo nuevo lleva el nombre de quien lo crea. Escribe el tuyo.", allowCancel: true }))) return;
  archive();
  await disconnectHardware();
  project = created;
  history = [];
  future = [];
  fileHandle = null;
  selectedRung = project.rungs[0]?.id;
  selection = null;
  $("project-dialog").close();
  changed("Proyecto creado. Usa Guardar para crear su archivo.");
};
// Abre un proyecto (texto .ladder u objeto). Antes de reemplazar nada se comprueba su huella de autoría; devuelve false si el alumno cancela.
async function loadProject(raw, options = {}) {
  const parsed = normalizeProject(
    typeof raw === "string" ? JSON.parse(raw) : raw,
  );
  if (window.IdentityUI && (await window.IdentityUI.adopt(parsed, options)) === false) return false;
  clearActivePractice();
  archive();
  await disconnectHardware();
  project = parsed;
  history = [];
  future = [];
  selection = null;
  selectedRung = project.rungs[0]?.id;
  fileHandle = null;
  changed("Proyecto abierto.");
  window.IdentityUI?.loaded(project);
  // Un archivo de práctica reabre a su Supervisor aunque venga de disco.
  if (project.huella?.origen?.practica) setActivePractice(project.huella.origen.practica);
  return true;
}
// Empieza una práctica: el alumno pone su nombre (obligatorio) y el archivo de inicio queda sellado con su huella.
async function openPracticeStarter(id, title, text) {
  const parsed = normalizeProject(JSON.parse(text));
  if (window.IdentityUI && !(await window.IdentityUI.stamp(parsed, {
    tipo: "practica", practica: id, titulo: title,
    reason: `Vas a empezar la práctica ${id}: ${title}. Escribe tu nombre: este archivo llevará tu huella de autoría.`,
    allowCancel: true,
  }))) return false;
  return loadProject(parsed);
}
async function saveProject() {
  // El archivo sale sellado: dueño, equipo y un evento de guardado encadenado a los anteriores.
  if (window.IdentityUI && !(await window.IdentityUI.recordSave(project))) return;
  const json = JSON.stringify(project, null, 2),
    name = project.nombre.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_") + ".ladder";
  try {
    if (window.showSaveFilePicker) {
      fileHandle ||= await window.showSaveFilePicker({
        suggestedName: name,
        types: [
          {
            description: "Proyecto LadderLab",
            accept: { "application/json": [".ladder"] },
          },
        ],
      });
      const writable = await fileHandle.createWritable();
      await writable.write(json);
      await writable.close();
    } else download(json, name);
    archive();
    storeProject();
    notify("Archivo de proyecto guardado.");
  } catch (error) {
    if (error.name === "AbortError") return;
    fileHandle = null;
    download(json, name);
    notify(
      "El navegador no pudo escribir directamente. Se descargó una copia del proyecto.",
    );
  }
}
function download(json, name) {
  const url = URL.createObjectURL(
    new Blob([json], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("save-project").onclick = saveProject;
$("open-project").onclick = () => {
  let items = [];
  try {
    items = JSON.parse(localStorage.getItem(RECENTS_KEY) || "[]");
  } catch {}
  $("recent-list").innerHTML = items.length
    ? items
        .map(
          (item, i) =>
            `<button class="recent-item" data-recent="${i}"><span>${esc(item.project.nombre)}</span><small>${esc(new Date(item.date).toLocaleDateString())}</small></button>`,
        )
        .join("")
    : '<p class="hint">Tus proyectos aparecerán aquí al guardarlos o cambiar de proyecto.</p>';
  $("recent-list")
    .querySelectorAll("button")
    .forEach(
      (b) =>
        (b.onclick = async () => {
          try {
            if ((await loadProject(items[Number(b.dataset.recent)].project, { trusted: true })) !== false) $("recent-dialog").close();
          } catch (error) {
            notify(error.message);
          }
        }),
    );
  fillRecovery();
  const dlg = $("recent-dialog");
  if (!dlg.open) dlg.showModal();
};
// Versiones guardadas automáticamente: se puede volver a cualquiera (la actual queda en «Deshacer»).
const ago = (t) => {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 90) return "hace unos segundos";
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  return new Date(t).toLocaleString("es", { weekday: "short", hour: "2-digit", minute: "2-digit" });
};
function fillRecovery() {
  const list = $("recovery-list");
  if (!list) return;
  list.textContent = "Buscando versiones guardadas…";
  Promise.resolve(window.Autosave?.flush())
    .then(() => (window.Autosave ? window.Autosave.history() : Promise.reject(new Error("sin historial"))))
    .then((items) => {
      list.innerHTML = items.length
        ? items.slice(0, 12).map((v) => `<button class="recent-item" data-version="${v.id}"><span>${esc(v.name || "Proyecto")}</span><small>${esc(ago(v.t))} · ${Math.max(1, Math.round(v.bytes / 1024))} KB</small></button>`).join("")
        : '<p class="hint">Aún no hay versiones guardadas automáticamente.</p>';
      list.querySelectorAll("[data-version]").forEach((b) => (b.onclick = async () => {
        const ok = await window.DialogKit.confirm({ eyebrow: "RECUPERACIÓN AUTOMÁTICA", title: "¿Restaurar esta versión?", message: "El proyecto abierto se reemplaza por esta versión. Con Deshacer (Ctrl Z) puedes volver a lo que tenías ahora.", ok: "Restaurar", cancel: "Cancelar" });
        if (!ok) return;
        try {
          const json = await window.Autosave.restore(Number(b.dataset.version));
          const parsed = normalizeProject(JSON.parse(json));
          stop();
          history.push(JSON.stringify(project));
          project = parsed;
          future = [];
          selection = null;
          selectedRung = project.rungs[0]?.id;
          changed("Versión restaurada. Con Deshacer vuelves a lo anterior.");
          $("recent-dialog").close();
        } catch (error) {
          notify(`No se pudo restaurar esa versión: ${error.message}`);
        }
      }));
    })
    .catch(() => { list.innerHTML = '<p class="hint">El historial automático no está disponible en este navegador.</p>'; });
}
$("open-disk").onclick = () => $("open-file").click();
$("open-file").onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (file.size > 12000000)
      throw new Error("El archivo supera el límite de 12 MB.");
    if ((await loadProject(await file.text())) !== false) $("recent-dialog").close();
  } catch (error) {
    notify("No se abrió el proyecto: " + error.message);
  }
};
let catalogData = null;
let activePracticeId = null;

async function ensureCatalogData() {
  if (catalogData) return catalogData;
  try {
    const res = await fetch("practicas/catalogo.json");
    if (res.ok) catalogData = await res.json();
  } catch (err) {
    console.warn("No se pudo cargar el catálogo de prácticas:", err);
  }
  return catalogData;
}

function clearActivePractice() {
  activePracticeId = null;
  if (sessionLive) window.Autosave?.session.patch({ practice: null });
  const pill = $("active-practice-pill");
  if (pill) pill.style.display = "none";
  window.PracticeSupervisor?.detach();
}
function setActivePractice(id) {
  activePracticeId = String(id).padStart(2, "0");
  if (sessionLive) window.Autosave?.session.patch({ practice: activePracticeId });
  window.PracticeSupervisor?.attach(activePracticeId);
  const pill = $("active-practice-pill");
  if (pill) {
    pill.style.display = "inline-flex";
    pill.innerHTML = `${ico("book")}<span>P${activePracticeId}: Ver misión</span>`;
    pill.title = `Ver qué debes lograr en la Práctica ${activePracticeId}`;
  }
}

async function openPracticeDetailModal(practiceId) {
  const catalog = await ensureCatalogData();
  if (!catalog) return;
  const item = catalog.find(
    (x) => x.id === String(practiceId).padStart(2, "0") || x.id === String(practiceId)
  );
  if (!item) return;

  const dlg = $("practice-detail-dialog");
  if (!dlg) return;

  const bId = $("sim-p-badge-id");
  const bLevel = $("sim-p-badge-level");
  const bTime = $("sim-p-badge-time");
  const title = $("sim-p-title");
  const mission = $("sim-p-mission");
  const setup = $("sim-p-setup");
  const reqs = $("sim-p-requirements");
  const signals = $("sim-p-signals");
  const questions = $("sim-p-questions");
  const loadBtn = $("sim-p-load-btn");
  const footerLoadBtn = $("sim-p-footer-load-btn");
  const dlBtn = $("sim-p-download-btn");
  const webBtn = $("sim-p-web-btn");

  const setGuideTab = (name) => {
    dlg.querySelectorAll("[data-guide-panel]").forEach((panel) => { panel.hidden = panel.dataset.guidePanel !== name; });
    dlg.querySelectorAll(".practice-guide-tabs [data-guide-tab]").forEach((button) => {
      const active = button.dataset.guideTab === name;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    const scroll = dlg.querySelector(".practice-detail-scroll");
    scroll?.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  if (!dlg.dataset.guideTabsBound) {
    dlg.dataset.guideTabsBound = "true";
    dlg.addEventListener("click", (event) => {
      const button = event.target.closest("[data-guide-tab]");
      if (button && dlg.contains(button)) setGuideTab(button.dataset.guideTab);
    });
  }
  setGuideTab("summary");

  if (bId) bId.textContent = `PRÁCTICA ${item.id}`;
  if (bLevel) bLevel.textContent = item.level.toUpperCase();
  if (bTime) bTime.innerHTML = `${ico("clock")}${item.time} MIN`;
  if (title) title.textContent = item.title;
  if (mission) mission.textContent = item.objective || item.mission || item.goal;
  const scenario = $("sim-p-scenario");
  if (scenario) scenario.textContent = item.scenario || "";
  const terms = $("sim-p-terms");
  if (terms) {
    const entries = item.terms || [];
    terms.hidden = !entries.length;
    terms.innerHTML = entries.length ? `<h4>Palabras que conviene conocer</h4><dl>${entries.map((entry) => `<div><dt>${esc(entry.term)}</dt><dd>${esc(entry.definition)}</dd></div>`).join("")}</dl>` : "";
  }
  window.storyboard?.destroy();
  window.storyboard = window.Storyboard?.mount(document.getElementById('sim-p-story'), item) || null;
  window.PracticeGuide?.mount(document.getElementById('sim-p-guide'), item);
  const detailScroll = dlg.querySelector('.practice-detail-scroll');
  if (detailScroll) detailScroll.scrollTo(0, 0);

  if (setup) {
    setup.innerHTML = (item.equipment || item.setup || []).map((s) => `<li>${esc(s)}</li>`).join("");
  }
  if (reqs) {
    reqs.innerHTML = (item.goals || item.requirements || []).map((r) => `<li>${esc(r)}</li>`).join("");
  }
  if (signals) {
    signals.innerHTML = (item.signals || []).map((s) => `
      <tr>
        <td><code>${esc(s.address)}</code></td>
        <td><strong>${esc(s.name)}</strong>${s.device ? `<small class="signal-device">${esc(s.device)}</small>` : ""}</td>
        <td>${s.kind === "Entrada" ? '<span style="color:#0369a1;font-weight:700;">%I Entrada</span>' : '<span style="color:#92400e;font-weight:700;">%Q Salida</span>'}${s.category ? `<small class="signal-class">${esc(s.category)}</small>` : ""}</td>
        <td>${esc(s.role || "Señal de proceso")}${s.meaning ? `<small class="signal-meaning">${esc(s.meaning)}</small>` : ""}</td>
      </tr>
    `).join("");
  }
  const ladderMin = $("sim-p-laddermin");
  if (ladderMin) {
    ladderMin.innerHTML = (item.ladderMin || []).map((m) => `<li><strong>${esc(m.name)}</strong><span>${esc(m.para)}</span></li>`).join("");
    ladderMin.closest(".practice-detail-block").hidden = !(item.ladderMin || []).length;
  }
  if (questions) {
    questions.innerHTML = (item.questions || []).map((q) => `<li>${esc(q)}</li>`).join("");
  }

  const doLoad = async () => {
    try {
      const res = await fetch(`practicas/${item.file}`);
      if (!res.ok) throw new Error("No se pudo descargar el archivo de inicio.");
      const text = await res.text();
      if (!(await openPracticeStarter(item.id, item.title, text))) return;
      setActivePractice(item.id);
      dlg.close();
      const pDlg = $("practices-dialog");
      if (pDlg && pDlg.open) pDlg.close();
      notify(`Práctica ${item.id} cargada. El Supervisor te espera: programa tu máquina y pulsa Simular.`);
    } catch (err) {
      notify(`Error al cargar la práctica: ${err.message}`);
    }
  };

  if (loadBtn) loadBtn.onclick = doLoad;
  if (footerLoadBtn) footerLoadBtn.onclick = doLoad;
  if (dlBtn) {
    dlBtn.href = `practicas/${item.file}`;
    dlBtn.setAttribute("download", item.file);
  }
  if (webBtn) {
    webBtn.href = `practicas/#p${item.id}`;
  }

  if (!dlg.open) dlg.showModal();
}

async function openPracticesModal() {
  const dlg = $("practices-dialog");
  if (!dlg) return;
  const list = $("practices-list");
  const catalog = await ensureCatalogData();
  if (catalog && $("practices-title")) $("practices-title").textContent = `${catalog.length} Prácticas guiadas · CodeGO Industrial`;
  if (list && catalog) {
    list.innerHTML = catalog.map((l) => `
      <div class="practice-card" data-id="${l.id}">
        <div class="practice-card-head">
          <span class="practice-card-num">P${l.id}</span>
          <span class="practice-card-level">${esc(l.level)} · ${l.time} min</span>
        </div>
        <h3 class="practice-card-title">${esc(l.title)}</h3>
        <p class="practice-card-goal">${esc(l.objective || l.goal)}</p>
        <div class="practice-card-actions">
          <button type="button" class="button button-practice-mission" data-id="${l.id}" title="Abrir la guía y ver qué debe lograr la práctica">${ico("book")}Ver guía</button>
          <button type="button" class="button primary button-load-practice" data-file="${esc(l.file)}" data-id="${l.id}">${ico("play")}Cargar</button>
          <a class="button button-secondary button-download-practice" href="practicas/${esc(l.file)}" download="${esc(l.file)}" title="Descargar ${esc(l.file)}" aria-label="Descargar archivo ${esc(l.file)}">${ico("download")}<span>.ladder</span></a>
        </div>
      </div>
    `).join("");

    list.querySelectorAll(".button-practice-mission").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openPracticeDetailModal(btn.dataset.id);
      };
    });

    list.querySelectorAll(".practice-card").forEach((card) => {
      card.onclick = (e) => {
        if (e.target.closest("button, a")) return;
        openPracticeDetailModal(card.dataset.id);
      };
    });

    list.querySelectorAll(".button-load-practice").forEach((btn) => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const file = btn.dataset.file;
        const id = btn.dataset.id;
        try {
          const res = await fetch(`practicas/${file}`);
          if (!res.ok) throw new Error("No se pudo descargar el archivo de inicio.");
          const text = await res.text();
          const title = (catalog.find((x) => x.id === id) || {}).title || `Práctica ${id}`;
          if (!(await openPracticeStarter(id, title, text))) return;
          if (id) setActivePractice(id);
          dlg.close();
          notify("Práctica cargada con éxito. Escenario preparado y Ladder vacío listo para programar.");
        } catch (err) {
          notify(`Error al cargar la práctica: ${err.message}`);
        }
      };
    });
  }
  if (!dlg.open) dlg.showModal();
}

$("open-practices")?.addEventListener("click", openPracticesModal);
// Reading release notes is separate from installing a release. Changes to the notes
// themselves also become unread, even if their version number was not changed.
(() => {
  const button=$("open-release-notes"),dialog=$("release-notes-dialog");
  if(!button||!dialog)return;
  const version=document.querySelector('meta[name="codego-release"]')?.content||"unknown";
  const content=dialog.textContent.replace(/\s+/g," ").trim();let hash=2166136261;
  for(const char of content)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  const revision=version+":"+(hash>>>0).toString(16),key="codego-release-notes-seen";
  let seen="";try{seen=localStorage.getItem(key)||"";}catch{}
  function paint(){const unread=seen!==revision;button.classList.toggle("has-unread",unread);button.setAttribute("aria-label",unread?"Novedades sin leer. Abrir cambios de la versión "+version:"Novedades de la versión "+version);window.MobileShell?.refresh();}
  button.addEventListener("click",()=>{
    if(!dialog.open)dialog.showModal();
    if(dialog.open){seen=revision;try{localStorage.setItem(key,revision);}catch{}paint();}
  });
  window.addEventListener("storage",event=>{if(event.key===key||event.key===null){seen=event.newValue||"";paint();}});
  paint();
})();
$("active-practice-pill")?.addEventListener("click", () => {
  if (activePracticeId) {
    openPracticeDetailModal(activePracticeId);
  } else {
    openPracticesModal();
  }
});

// Check URL params for direct practice loading (?practica=P01 or ?p=01)
(async function checkUrlPracticeParam() {
  const params = new URLSearchParams(window.location.search);
  const pr = params.get("practica") || params.get("p");
  if (!pr) return;
  const match = pr.match(/([0-9]{1,2})/);
  if (match) {
    const id = String(match[1]).padStart(2, "0");
    const file = `P${id}-inicio.ladder`;
    // Recargar la página con el enlace de la práctica nunca debe pisar el trabajo que el alumno ya tiene en ella.
    // Los módulos diferidos (diálogos, Supervisor) terminan de cargar antes del evento `load`.
    if (document.readyState !== "complete") await new Promise((done) => window.addEventListener("load", done, { once: true }));
    try { window.history.replaceState(null, "", location.pathname + location.hash); } catch {}
    // La misma práctica ya está abierta: se muestra su misión, sin tocar el trabajo del alumno.
    if (bootSession.practice === id) return openPracticeDetailModal(id);
    const programmed = project.rungs.some((r) => (r.elementos?.length || 0) + (r.ramaParalela?.length || 0) > 0);
    if (programmed && !(await window.DialogKit.confirm({
      eyebrow: "ENLACE DE PRÁCTICA",
      title: `¿Reemplazar tu proyecto por la práctica ${id}?`,
      message: "Ya tienes un proyecto con programa. Abrir la práctica lo reemplaza por su archivo de inicio (con el Ladder vacío). Tu proyecto actual queda en «Abrir → Recuperación automática».",
      ok: "Abrir la práctica",
      cancel: "Conservar mi trabajo",
    }))) return;
    try {
      const res = await fetch(`practicas/${file}`);
      if (res.ok) {
        const text = await res.text();
        const title = ((await ensureCatalogData())?.find((x) => x.id === id) || {}).title || `Práctica ${id}`;
        if (!(await openPracticeStarter(id, title, text))) return;
        setActivePractice(id);
        await openPracticeDetailModal(id);
        notify(`Práctica ${id} cargada. Consulta la misión didáctica y programa tu Ladder.`);
      }
    } catch (_) {}
  }
})();

// Acceso directo de la app instalada: «?practicas=1» abre la lista de prácticas.
if (new URLSearchParams(window.location.search).has("practicas")) {
  try { window.history.replaceState(null, "", location.pathname + location.hash); } catch {}
  document.addEventListener("DOMContentLoaded", () => openPracticesModal(), { once: true });
}
// Archivos .ladder abiertos desde el sistema con la app instalada: se cargan y «Guardar» escribe en el mismo archivo.
window.launchQueue?.setConsumer(async (launch) => {
  const handle = launch.files?.[0];
  if (!handle) return;
  try {
    await loadProject(await (await handle.getFile()).text());
    fileHandle = handle;
  } catch (error) {
    notify(`No se pudo abrir el archivo: ${error.message}`);
  }
});

// Delegated click handler for closing any dialog via data-close, close buttons, or clicking the backdrop
document.addEventListener("click", (e) => {
  const closeBtn = e.target.closest("[data-close], .arcade-close, .variable-close, .variable-close-btn");
  if (closeBtn) {
    e.preventDefault();
    const dlg = closeBtn.closest("dialog");
    if (dlg && typeof dlg.close === "function" && dlg.open) {
      dlg.close();
      return;
    }
  }

  // Backdrop click on modal dialogs closes the dialog safely
  if (e.target.tagName === "DIALOG" && e.target.open) {
    const rect = e.target.getBoundingClientRect();
    const inside = (
      rect.top <= e.clientY &&
      e.clientY <= rect.bottom &&
      rect.left <= e.clientX &&
      e.clientX <= rect.right
    );
    if (!inside && typeof e.target.close === "function") {
      e.target.close();
    }
  }
});

document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = (e) => {
    e.preventDefault();
    const dlg = b.closest("dialog");
    if (dlg && typeof dlg.close === "function" && dlg.open) dlg.close();
  }));

document.addEventListener("keydown", (event) => {
  // Native dialog cancellation closes only the topmost modal and restores focus.
  if (event.key === "Escape" && document.querySelector('dialog[open]:not([data-docked="true"])')) return;
  const editing = event.target.matches(
      "input,textarea,select,[contenteditable]",
    ),
    modal = document.querySelector('dialog[open]:not([data-docked="true"])');
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    if (!modal) saveProject();
  }
  if (editing || modal || running) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    undo(event.shiftKey);
  }
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "c" &&
    selection?.kind === "element"
  ) {
    const found = findElement(selection.id);
    if (found) {
      event.preventDefault();
      clipboard = structuredClone(found.element);
      clipboardOrigin = project.huella?.archivo || null;
      window.codegoClipboardTarget = "ladder";
      notify("Instrucción Ladder copiada. Ctrl+V la pega en Ladder.");
    }
  }
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "v" &&
    clipboard &&
    window.codegoClipboardTarget === "ladder"
  ) {
    event.preventDefault();
    notePaste();
    window.ladderStudio?.paste(clipboard);
  }
  if (event.key === "Delete") {
    if (selection?.kind === "plant") window.plantEditor?.remove();
    else deleteSelected();
  }
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "d" &&
    selection?.kind === "plant"
  ) {
    event.preventDefault();
    window.plantEditor?.duplicate();
  }
});
function hardwareMessage(message) {
  $("hardware-status").textContent = message;
  window.HardwareUX?.message(message);
}
function connectionState(value, message) {
  if (!value) {
    window.physicalInputs = {};
    window.physicalReports = {};
  }
  connected = value;
  window.HardwareUX?.state(value);
  hardwareSynced = false;
  $("connection-summary").textContent = value
    ? "USB · Firmata conectado"
    : "Sin hardware";
  $("connect-board").textContent = value ? "USB · conectada" : "USB";
  $("connect-board").title = value
    ? "Placa conectada · configurar"
    : "Conectar Arduino";
  hardwareMessage(message);
  renderMonitor();
  renderRun();
}
function rpc(event, data = {}, timeout = 16000) {
  return new Promise((resolve, reject) => {
    if (!socket?.connected)
      return reject(
        new Error(
          "El agente no está conectado. Inícialo con npm start y busca los puertos.",
        ),
      );
    socket.timeout(timeout).emit(event, data, (error, result) => {
      if (error)
        reject(
          new Error(
            "El agente no respondió a tiempo. Revisa el puerto y StandardFirmata.",
          ),
        );
      else if (!result?.ok)
        reject(Object.assign(new Error(result?.error || "El agente rechazó la operación."), {
          code: result?.code, details: result?.details,
        }));
      else resolve(result);
    });
  });
}
async function connectAgent() {
  const url = new URL($("agent-url").value);
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("Usa una dirección HTTP o HTTPS para el agente.");
  if (socket?.connected && socket.io.uri === url.origin) return;
  if (connected) await disconnectHardware();
  socket?.disconnect();
  if (typeof io !== "function")
    throw new Error(
      "No se pudo cargar el cliente del agente. Recarga esta página.",
    );
  socket = io(url.origin, {
    autoConnect: false,
    reconnection: false,
    timeout: 5000,
  });
  socket.on("estadoPlanta", (data) => {
    if (transport !== "agent" || !connected) return;
    if (data.entradas)
      Object.entries(data.entradas).forEach(([a, v]) => {
        if (a.startsWith("%I")) {
          window.physicalInputs[a] = Boolean(v);
          window.physicalReports[a] = data.reports?.[a] || { at: Date.now() };
          window.MultiHardware?.noteInput(a,Boolean(v),window.physicalReports[a]);
          if (!window.virtualInputsEnabled && !window.mixedInputsEnabled)
            engine.forzarEntrada(a, v);
        }
      });
  });
  socket.on("hardwareEstado", (data) => {
    if (transport === "agent" && !data.conectada && (connected||window.MultiHardware?.active)) {
      if(window.MultiHardware?.active){void window.MultiHardware.fail(data.mensaje||"Una placa se desconectó.");return;}
      connectionState(false, data.mensaje || "La placa se desconectó.");
      stop();
      notify(data.mensaje || "La placa se desconectó.");
      window.HardwareUX?.recover(
        data.mensaje || "La placa se desconectó.",
      );
    }
  });
  socket.on("preparacionArduino", (data) => {
    window.HardwareUX?.provisioning(data);
  });
  socket.on("disconnect", () => {
    if (transport === "agent" && (connected||window.MultiHardware?.active)) {
      if(window.MultiHardware?.active){void window.MultiHardware.fail("Se perdió la conexión con el agente; red detenida.");return;}
      connectionState(
        false,
        "Se perdió la conexión con el agente. Vuelve a buscar los puertos.",
      );
      stop();
      notify("Agente desconectado. Simulación detenida.");
      window.HardwareUX?.recover("Se perdió la conexión con el agente.");
    }
  });
  await new Promise((resolve, reject) => {
    const onConnect = () => {
      socket.off("connect_error", onError);
      resolve();
    };
    const onError = () => {
      socket.off("connect", onConnect);
      reject(
        new Error(
          "No se pudo acceder al agente. Comprueba que esté iniciado con npm start y permite el acceso a la red local si el navegador lo solicita. Como alternativa, abre la app desde http://localhost:3000.",
        ),
      );
    };
    socket.once("connect", onConnect);
    socket.once("connect_error", onError);
    socket.connect();
  });
}
$("refresh-ports").onclick = async () => {
  const button = $("refresh-ports");
  button.disabled = true;
  hardwareMessage("Buscando puertos en el equipo del agente…");
  try {
    await connectAgent();
    const result = await rpc("listarPuertos");
    result.ports.sort(
      (a, b) =>
        Number(Boolean(b.vendorId) && !/^\/dev\/ttyS/.test(b.path)) -
        Number(Boolean(a.vendorId) && !/^\/dev\/ttyS/.test(a.path)),
    );
    const usbPorts = result.ports.filter(
      (p) =>
        !/^\/dev\/ttyS/.test(p.path) &&
        (p.vendorId ||
          /(?:tty(?:ACM|USB)|cu\.(?:usb|wch|SLAB)|usbmodem|usbserial)/i.test(
            p.path,
          )),
    );
    $("serial-port").innerHTML =
      '<option value="">Selecciona un puerto</option>' +
      result.ports
        .map(
          (p) =>
            `<option value="${esc(p.path)}">${esc(p.path)} · ${esc({ "1a86": "USB WCH · compatible CH34x", "10c4": "USB Silicon Labs", "0403": "USB FTDI" }[p.vendorId?.toLowerCase()] || p.manufacturer || p.vendorId || "Dispositivo serie")}</option>`,
        )
        .join("");
    if (usbPorts.length === 1) $("serial-port").value = usbPorts[0].path;
    hardwareMessage(
      result.ports.length
        ? `${result.ports.length} puerto(s) encontrado(s). Selecciona el de tu placa y pulsa Conectar.`
        : "El agente funciona, pero no detectó puertos. Comprueba cable USB, controlador y permisos del sistema.",
    );
  } catch (error) {
    hardwareMessage(error.message);
  } finally {
    button.disabled = false;
  }
};
$("connect-board").onclick = () => {
  $("serial-support").textContent = navigator.serial
    ? "Disponible en este navegador"
    : "No disponible; utiliza el agente local";
  if (!navigator.serial)
    document.querySelector("[name=transport][value=serial]").disabled = true;
  const dlg = $("hardware-dialog");
  if (!dlg.open) dlg.showModal();
};
document.querySelectorAll("[name=transport]").forEach(
  (radio) =>
    (radio.onchange = async () => {
      await disconnectHardware();
      transport = radio.value;
      window.MultiHardware?.setTransport(transport);
      $("agent-settings").hidden = transport !== "agent";
      window.MultiHardware?.renderConnection();
      hardwareMessage(
        transport === "agent"
          ? "Busca los puertos del agente local."
          : "Se abrirá el selector USB del navegador, sin filtros de fabricante. La placa debe tener StandardFirmata.",
      );
    }),
);
$("start-connection").onclick = () => window.HardwareUX?.connect();
async function connectSerial(selectedPort, baudRate) {
  if (!navigator.serial)
    throw new Error("USB directo no está disponible. Usa el agente local.");
  serialPort = selectedPort || (await navigator.serial.requestPort());
  await serialPort.open({ baudRate: baudRate || Number($("baud-rate").value) });
  const openedPort=serialPort;
  serialWriter = serialPort.writable.getWriter();
  writeQueue = Promise.resolve();
  serialReader = serialPort.readable.getReader();
  let readyResolve, readyReject;
  const ready = new Promise((resolve, reject) => {
    readyResolve = resolve;
    readyReject = reject;
  });
  let fatalError = false;
  const write = (bytes) => {
    const writer = serialWriter;
    writeQueue = writeQueue
      .then(() => writer?.write(new Uint8Array(bytes)))
      .catch((error) => {
        if (!fatalError && serialPort === openedPort) {
          fatalError = true;
          readyReject(error);
          connectionState(false, "Error de escritura USB.");
          stop();
          void disconnectHardware();
        }
      });
  };
  session = new FirmataSession(
    write,
    (a, v, report) => {
      window.physicalReports[a] = report;
      window.physicalInputs[a] = Boolean(v);
      if (!window.virtualInputsEnabled && !window.mixedInputsEnabled)
        engine.forzarEntrada(a, v);
    },
    readyResolve,
  );
  session.onAutonomous = (id) =>
    readyReject(new Error("LADDERLAB_PROGRAM:" + id));
  const codec = session;
  serialLoop = (async () => {
    try {
      let recoveries=0;
      while(serialPort===openedPort){
        const reader=serialReader,stream=openedPort.readable;
        try{
          while(true){const {value,done}=await reader.read();if(done)return;codec.receive(value);}
        }catch(error){
          if(serialPort!==openedPort||!openedPort.readable||openedPort.readable===stream||!['NetworkError','FramingError','ParityError','BufferOverrunError','BreakError'].includes(error.name)||++recoveries>2)throw error;
          // Chrome renews readable after recoverable UART errors. Discard only the incomplete frame.
          codec.pending=[];codec.command=null;codec.sysex=false;codec.sysexBytes=[];codec.textBuffer='';
        }finally{reader.releaseLock();}
        serialReader=openedPort.readable.getReader();codec.query();
      }
    } catch (error) {
      readyReject(error);
    } finally {
      if (serialPort === openedPort && connected && transport === "serial") {
        connectionState(false, "Se desconectó el puerto USB.");
        stop();
        window.HardwareUX?.recover("Se desconectó el puerto USB.");
      }
      readyReject(new Error("El puerto USB se cerró antes de responder."));
      if (serialPort === openedPort) queueMicrotask(() => {if(serialPort===openedPort)void disconnectHardware();});
    }
  })();
  const query = setInterval(() => codec.query(), 500),
    timeout = setTimeout(
      () =>
        readyReject(
          new Error(
            "El puerto abre, pero no responde al puente de control en vivo. Usa Preparar Uno desde USB o carga StandardFirmata y revisa la velocidad.",
          ),
        ),
      10000,
    );
  try {
    codec.query();
    await ready;
    connectionState(true, "USB directo conectado · Firmata confirmado.");
  } finally {
    clearInterval(query);
    clearTimeout(timeout);
  }
}
async function disconnectHardware() {
  connectionAttempt++;
  stop();
  connected = false;
  hardwareSynced = false;
  if (socket?.connected) {
    try {
      await rpc("desconectarPlaca");
    } catch {}
  }
  if (window.MultiHardware?.active) await window.MultiHardware.close();
  if (serialPort) {
    const port = serialPort;
    serialPort = null;
    session?.stop();
    await writeQueue.catch(() => {});
    try {
      await serialReader?.cancel();
    } catch {}
    try {
      await serialLoop;
    } catch {}
    try {
      serialWriter?.releaseLock();
    } catch {}
    try {
      await port.close();
    } catch {}
    serialReader = null;
    serialWriter = null;
    session = null;
    serialLoop = null;
  }
  connectionState(false, "Sin placa conectada. Puedes trabajar en simulación.");
}
$("disconnect-hardware").onclick = () => {
  window.HardwareUX?.cancelRecovery(true);
  disconnectHardware();
};
function sendOutputs() {
  if (!connected || !hardwareSynced) return;
  const now = Date.now(),
    outputs = Object.fromEntries(
      Object.keys(project.tablaMapeo)
        .filter((a) => a.startsWith("%Q") && !window.RecreationGames?.isVirtual(project,a))
        .map((a) => [a, window.PalmBeatUI?.hardwareValue?.(a) ?? (window.PalmBeatUI?.frozen ? false : engine.leerValor(a))]),
    ),
    signature = JSON.stringify(outputs);
  if (signature === outputSignature && now - lastHeartbeat < 400) return;
  outputSignature = signature;
  lastHeartbeat = now;
  if (transport === "agent")
    socket.emit("escribirSalidas", { salidas: outputs });
  else session?.outputs(outputs);
}
// Stop active outputs on navigation or when the browser suspends the working tab.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && connected) {
    stop();
    notify("Ejecución detenida al ocultar la pestaña.");
  }
});
window.addEventListener("pagehide", () => {
  stop();
  socket?.disconnect();
});
window.addEventListener("blur", () => {
  window.plantEditor?.release();
  updateLive();
});
let bootDamaged = false;
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    project = normalizeProject(JSON.parse(saved));
    selectedRung = project.rungs[0]?.id;
  }
} catch {
  bootDamaged = true;
}
if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))
  $("agent-url").value = location.origin;
bindEngine();
engine.detener();
renderAll();

// ── Al abrir: continuar exactamente donde se quedó el alumno (también tras un cierre brusco) ──────────────────────────
function adoptProject(parsed, message) {
  project = parsed;
  history = [];
  future = [];
  selection = null;
  selectedRung = project.rungs[0]?.id;
  fileHandle = null;
  changed(message);
}
async function recoverNewest(damaged) {
  const Auto = window.Autosave;
  if (!Auto) return;
  const candidates = [];
  try { candidates.push(await Auto.recover()); } catch {}
  if (damaged) { try { candidates.push(await Auto.latest()); } catch {} }
  for (const snap of candidates) {
    // Si el espejo ya se cargó, o el alumno ya empezó a editar, no hay nada que recuperar ni se le pisa nada.
    if (!snap || history.length || (snap.source === "espejo" && !damaged)) continue;
    try {
      adoptProject(normalizeProject(JSON.parse(snap.json)), damaged ? "La copia local estaba dañada: recuperé la versión anterior más reciente." : "Recuperé una versión más reciente de tu trabajo.");
      return;
    } catch {}
  }
  if (damaged) notify("La copia local estaba dañada y no hay versiones anteriores. Se cargó el ejemplo de motor.");
}
window.Autosave?.onStatus(paintSaveState);
paintSaveState(window.Autosave?.status() || { state: "saved", t: 0 });
recoverNewest(bootDamaged);
if (window.Autosave?.boot.otherTab)
  notify("Esta aplicación ya está abierta en otra ventana. Cada ventana guarda por su cuenta: trabaja sólo en una para no perder cambios.");
else if (window.Autosave?.boot.crashed)
  notify(`La sesión anterior se cerró de forma inesperada. Recuperé tu trabajo tal como estaba: «${project.nombre}».`);
// Cambios que no pasan por `changed` (arrastres, ajustes) también se guardan.
setInterval(() => {
  if (!running && !document.hidden) window.Autosave?.check(() => JSON.stringify(project), { name: project.nombre });
}, 4000);
// Vista y práctica activa de la sesión anterior (los módulos diferidos ya están cargados en este punto).
document.addEventListener("DOMContentLoaded", () => {
  if (["ladder", "split", "plant"].includes(bootSession.view)) setView(bootSession.view);
  if (bootSession.practice && !activePracticeId) setActivePractice(bootSession.practice);
  sessionLive = true;
  window.Autosave?.session.patch({ view: $("workspace-content").dataset.view, practice: activePracticeId });
});
let previousScan = performance.now();
let previousPaint = 0, slowScans = 0, actualScanInterval = 20;
let previousPalmSignals = null;
// Cada etapa del ciclo está aislada: un fallo en la planta, la pantalla o las salidas nunca congela el resto ni obliga a recargar.
const guard = window.Resilience?.guard || ((label, fn) => fn);
const scanBefore = guard("preparar entradas", () => window.plantEditor?.beforeScan(), { limit: 5 });
const scanLadder = guard("ciclo Ladder", (now) => engine.ejecutarCiclo(now), {
  limit: 3,
  onGiveUp: () => {
    stop();
    notify("La simulación se detuvo por un error interno del Ladder. Tu proyecto está a salvo: revisa el programa y pulsa Simular otra vez.");
  },
});
const scanPlant = guard("planta", (dt) => window.plantEditor?.tick(dt), {
  limit: 3,
  onGiveUp: () => {
    window.plantEditor?.reset();
    window.plantEditor?.render();
    notify("La planta se reinició por un error interno. La simulación continúa.");
  },
});
const scanOutputs = guard("salidas", () => sendOutputs(), { limit: 5 });
const scanPaint = guard("pantalla", () => updateLive(), { limit: 5 });
scanTimer = setInterval(() => {
  const now = performance.now(),
    dt = (now - previousScan) / 1000;
  previousScan = now;
  scanBefore();
  window.PalmBeatUI?.beforeScan(now);
  if (running) {
    actualScanInterval = dt * 1000;
    slowScans = actualScanInterval > 100 ? slowScans + 1 : 0;
    if (slowScans === 3) LadderDiagnostics.reportRuntime("slow-scan",
      "El navegador está ejecutando ciclos de más de 100 ms; los temporizadores pueden responder tarde.",
      "Mantén esta pestaña visible y cierra tareas pesadas. El tiempo de un timer se comprueba en cada ciclo; la web no es un PLC de tiempo real.", "warning");
    if (!window.PalmBeatUI?.frozen) scanLadder(window.PalmBeatUI?.ladderTime(now) ?? now);
    window.PalmBeatUI?.afterScan(now);
    if (running && !window.PalmBeatUI?.frozen) scanPlant(dt);
    if (running) scanOutputs();
  }
  if(!running&&window.PalmBeatUI?.usesHardwareIndicators)scanOutputs();
  // Rendering a large diagram must not be repeated for every 20 ms scan.
  const palmSignals = window.PalmBeatUI?.liveSignature ?? null;
  const palmChanged = palmSignals !== null && palmSignals !== previousPalmSignals;
  previousPalmSignals = palmSignals;
  if (palmChanged || now - previousPaint >= 50) {
    previousPaint = now;
    scanPaint();
    $("scan-time").title = `Intervalo real entre ciclos: ${actualScanInterval.toFixed(1)} ms · objetivo 20 ms. El valor visible mide sólo el cálculo lógico, no el dibujo ni USB.`;
  }
}, 20);
window.CODEGO_BRIDGE = {
  obtenerEstado: () => ({
    motorActivo: engine.leerValor("%Q0.0"),
    scanTimeMs: engine.ultimoTiempoEscaneo,
    rungs: structuredClone(project.rungs),
    tablaMapeo: structuredClone(project.tablaMapeo),
    project: structuredClone(project),
    plantState: window.plantEditor?.snapshot(),
    timers: structuredClone(engine.temporizadores),
    counters: structuredClone(engine.contadores),
    running,
    connected,
    entradas: { ...engine.entradas },
    salidas: { ...engine.salidas },
  }),
  establecerMotor: (activo) => {
    if (connected) return false;
    if (window.plantEditor) {
      window.plantEditor.controlAddress("%I0.0", Boolean(activo));
      window.plantEditor.controlAddress("%I0.1", !activo);
    } else {
      engine.forzarEntrada("%I0.0", Boolean(activo));
      engine.forzarEntrada("%I0.1", !activo);
    }
    return true;
  },
  cargarProgramaLadder: async (raw) => {
    try {
      await loadProject(raw);
      return true;
    } catch (error) {
      notify(error.message);
      return false;
    }
  },
};
