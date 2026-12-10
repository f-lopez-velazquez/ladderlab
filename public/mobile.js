/* Carcasa móvil 6.0: en pantallas de teléfono la barra de herramientas de escritorio se reemplaza por una barra inferior de pulgar (Planta, Ladder,
   Simular, Prácticas y Más), una hoja «Más» con el resto de las acciones, un Supervisor plegable y la biblioteca como hoja inferior. Todo se apoya en los
   botones y paneles existentes (se les pulsa por detrás): no hay lógica nueva de simulación ni de archivos, así que el escritorio no cambia. */
(function () {
  "use strict";
  const root = document.documentElement;
  const mq = matchMedia("(max-width: 760px), (max-height: 500px) and (pointer: coarse)");
  const short = matchMedia("(max-height: 500px)");
  const $ = (id) => document.getElementById(id);
  const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  let bar = null, sheet = null, scrim = null, built = false;

  const view = (name) => document.querySelector(`.view-tabs [data-view="${name}"]`)?.click();
  const currentView = () => document.getElementById("workspace-content")?.dataset.view || "plant";

  // ── Barra inferior ──────────────────────────────────────────────────────────────────────────────────────────────────
  const TABS = [
    { id: "plant", label: "Planta", icon: "grid", go: () => view("plant") },
    { id: "ladder", label: "Ladder", icon: "rungs", go: () => view("ladder") },
    { id: "run", label: "Simular", icon: "play", go: () => {const state=window.PalmBeatUI?.game?.state;(['playing','countdown','paused'].includes(state)&&document.querySelector('#palm-beat[open], #topo[open]')?document.querySelector('#palm-beat[open] #pb-pause, #topo[open] #tp-pause'):$('toggle-run'))?.click();}, center: true },
    { id: "practices", label: "Prácticas", icon: "book", go: () => $("open-practices")?.click() },
    { id: "more", label: "Más", icon: "sliders", go: () => openSheet() },
  ];
  function buildBar() {
    bar = document.createElement("nav");
    bar.id = "mobile-bar"; bar.className = "mobile-bar"; bar.setAttribute("aria-label", "Navegación principal");
    bar.innerHTML = TABS.map((t) => `<button type="button" class="mb-item${t.center ? " mb-run" : ""}" data-tab="${t.id}" ${t.id === "plant" || t.id === "ladder" ? 'aria-pressed="false"' : ""}><span class="mb-ico">${icon(t.icon)}</span><span class="mb-label">${t.label}</span></button>`).join("");
    bar.addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) TABS.find((t) => t.id === b.dataset.tab)?.go(); });
    document.body.append(bar);
  }
  // Estado de la barra: vista activa, simulación en curso y práctica abierta.
  function refreshBar() {
    if (!bar) return;
    const v = currentView(),palm=document.body.classList.contains('palm-project')||document.body.classList.contains('topo-project'),picker=[$('palm-workspace-view'),$('topo-workspace-view')].find(el=>el&&!el.hidden)||$('palm-workspace-view'),tabs=document.querySelector('.view-tabs');
    bar.classList.toggle('mobile-palm',palm);
    const parent=palm&&root.classList.contains('is-mobile')?bar:tabs;if(picker&&parent&&picker.parentElement!==parent)parent.prepend(picker);
    bar.querySelectorAll('[data-tab="plant"],[data-tab="ladder"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === v)));
    const run = bar.querySelector('[data-tab="run"]'), running = /simulaci/i.test($("run-state")?.textContent || "");
    run.classList.toggle("is-running", running);
    run.querySelector(".mb-label").textContent = running ? "Detener" : "Simular";
    run.querySelector(".mb-ico").innerHTML = icon(running ? "stop" : "play");
    const game=window.PalmBeatUI?.game;
    if(palm&&game&&['playing','countdown','paused'].includes(game.state)&&document.querySelector('#palm-beat[open], #topo[open]')){run.querySelector('.mb-label').textContent=game.state==='paused'?'Reanudar':'Pausar';run.querySelector('.mb-ico').innerHTML=game.state==='paused'?icon('play'):'<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4v12M13 4v12" stroke="currentColor" stroke-width="3"/></svg>';}
    const unread=$("open-release-notes")?.classList.contains("has-unread");
    bar.querySelector('[data-tab="more"]')?.classList.toggle("has-unread",!!unread);
    root.classList.toggle("is-running", running);
    root.classList.toggle("has-practice", Boolean($("practice-bar") && !$("practice-bar").hidden));
  }

  // ── Hoja «Más» ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const MORE = [
    ["Archivo", [["new-project", "doc-plus", "Nuevo"], ["open-project", "folder", "Abrir"], ["save-project", "save", "Guardar"]]],
    ["Edición", [["undo", "undo", "Deshacer"], ["redo", "redo", "Rehacer"], ["step", "step", "Un ciclo"]]],
    ["Ver", [["toggle-library", "panel", "Componentes"], ["toggle-inspector", "sliders", "Propiedades"], ["active-practice-pill", "book", "Mi misión"]]],
    ["Placa y equipo", [["show-board", "chip", "Entradas y salidas"], ["open-arduino", "download", "Arduino"], ["connect-board", "plug", "Conectar USB"]]],
    ["Otros", [["open-arcade", "gamepad", "Recreativos"], ["report-incident", "flag", "Reportar incidencia"], ["ui-feedback-toggle", "volume", "Sonido y avisos"], ["app-install", "download", "Instalar la app"], ["open-release-notes", "info", "Novedades"], ["identity-badge", "shield", "Huella del archivo"]]],
  ];
  const usable = (id) => { const el = $(id); return el && !el.hidden && el.style.display !== "none" && !el.disabled; };
  function buildSheet() {
    scrim = document.createElement("div"); scrim.className = "mobile-scrim"; scrim.hidden = true;
    sheet = document.createElement("section");
    sheet.id = "mobile-sheet"; sheet.className = "mobile-sheet"; sheet.hidden = true; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", "Más opciones");
    sheet.innerHTML = `<div class="ms-head"><span class="ms-grip" aria-hidden="true"></span><h2>Más opciones</h2><button type="button" class="ms-close" aria-label="Cerrar">${icon("x")}</button></div><div class="ms-body"></div>`;
    document.body.append(scrim, sheet);
    scrim.addEventListener("click", closeSheet);
    sheet.querySelector(".ms-close").addEventListener("click", closeSheet);
    sheet.addEventListener("click", (e) => {
      const b = e.target.closest("[data-target]");
      if (!b) return;
      closeSheet();
      // Se pulsa después de cerrar la hoja para que los diálogos nativos se abran sobre la pantalla limpia.
      setTimeout(() => $(b.dataset.target)?.click(), 60);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) closeSheet(); });
  }
  function openSheet() {
    if (!sheet) return;
    sheet.querySelector(".ms-body").innerHTML = MORE.map(([title, items]) => {
      const rows = items.filter(([id]) => usable(id)).map(([id, ico, label]) => `<button type="button" class="ms-item ${id==='open-release-notes'&&$(id)?.classList.contains('has-unread')?'has-unread':''}" data-target="${id}">${icon(ico)}<span>${label}</span></button>`).join("");
      return rows ? `<div class="ms-group"><h3>${title}</h3><div class="ms-grid">${rows}</div></div>` : "";
    }).join("");
    scrim.hidden = false; sheet.hidden = false;
    requestAnimationFrame(() => { scrim.classList.add("is-in"); sheet.classList.add("is-in"); sheet.querySelector(".ms-item, .ms-close")?.focus({ preventScroll: true }); });
    bar?.querySelector('[data-tab="more"]')?.setAttribute("aria-expanded", "true");
  }
  function closeSheet() {
    if (!sheet || sheet.hidden) return;
    scrim.classList.remove("is-in"); sheet.classList.remove("is-in");
    bar?.querySelector('[data-tab="more"]')?.setAttribute("aria-expanded", "false");
    setTimeout(() => { sheet.hidden = true; scrim.hidden = true; }, 180);
  }

  // ── Supervisor plegable (se despliega al tocarlo) ──────────────────────────────────────────────────────────────────
  document.addEventListener("click", (e) => {
    if (!root.classList.contains("is-mobile")) return;
    const pb = e.target.closest?.("#practice-bar");
    if (!pb || e.target.closest("button, a, input, select, summary")) return;
    if (e.target.closest(".pb-face, .pb-main")) pb.classList.toggle("is-expanded");
  });
  // Un grito o un resultado de la revisión lo despliega para que nadie lo pierda.
  window.addEventListener("supervisor-ui", (e) => { if (["shout", "fail", "approved"].includes(e.detail?.type)) $("practice-bar")?.classList.add("is-expanded"); });

  // ── Biblioteca como hoja inferior ──────────────────────────────────────────────────────────────────────────────────
  function watchLibrary() {
    const sidebar = document.querySelector(".sidebar");
    if (!sidebar) return;
    const sync = () => { root.classList.toggle("library-open", root.classList.contains("is-mobile") && !sidebar.hidden); };
    new MutationObserver(sync).observe(sidebar, { attributes: true, attributeFilter: ["hidden"] });
    sync();
    document.addEventListener("click", (e) => { if (e.target.closest?.(".library-scrim")) $("toggle-library")?.click(); });
    const scrimEl = document.createElement("div"); scrimEl.className = "library-scrim"; document.body.append(scrimEl);
  }

  // Al añadir un componente desde la biblioteca, la hoja se cierra para ver dónde quedó.
  document.addEventListener("click", (e) => {
    if (!root.classList.contains("is-mobile") || !root.classList.contains("library-open")) return;
    if (e.target.closest?.(".plant-library-item, #library [data-element], #library button:not(.library-info)") && !e.target.closest(".plant-library-info")) setTimeout(() => { if (root.classList.contains("library-open")) $("toggle-library")?.click(); }, 120);
  });

  // ── Pellizco para acercar la planta o el Ladder ────────────────────────────────────────────────────────────────────
  function pinch(el, { start, move }) {
    const pts = new Map();
    let base = null;
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" || !root.classList.contains("is-mobile")) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, node: e.target.closest?.(".scene-object") });
      if (pts.size === 2) {
        // El segundo dedo convierte el gesto en pellizco: se cancela lo que hacía el primero (arrastre de objeto o desplazamiento).
        e.stopImmediatePropagation(); e.preventDefault();
        el.onpointermove = null;
        for (const [id, p] of pts) p.node?.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: id }));
        base = { d: dist(), v: start() };
      }
    }, true);
    el.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.get(e.pointerId).x = e.clientX; pts.get(e.pointerId).y = e.clientY;
      if (pts.size === 2 && base) { e.stopImmediatePropagation(); const m = mid(); move(base.v * (dist() / base.d), m.x, m.y); }
    }, true);
    // Los «pointercancel» sintéticos que se mandan a los objetos al empezar el pellizco no deben contarse como dedos que se levantan.
    const up = (e) => { if (!e.isTrusted) return; pts.delete(e.pointerId); if (pts.size < 2) base = null; };
    el.addEventListener("pointerup", up, true); el.addEventListener("pointercancel", up, true);
  }
  function gestures() {
    const plant = $("plant-viewport"), ladder = $("ladder-sheet");
    if (plant && window.plantEditor?.zoomAt) pinch(plant, { start: () => window.plantEditor.zoomValue(), move: (v, x, y) => window.plantEditor.zoomAt(v, x, y) });
    if (ladder) {
      // El Ladder se acerca por pasos del 10 % con sus propios botones.
      const current = () => (parseInt($("ladder-zoom-label")?.textContent, 10) || 100) / 100;
      pinch(ladder, { start: current, move: (v) => { for (let n = 0; n < 12 && Math.abs(v - current()) >= 0.1; n++) $(v > current() ? "ladder-zoom-in" : "ladder-zoom-out")?.click(); } });
    }
  }

  // ── «Seleccionar»: con él, arrastrar sobre el lienzo vacío dibuja el recuadro en lugar de desplazar ─────────────────────
  function selectToggle() {
    for (const host of [document.querySelector(".plant-toolbar"), document.querySelector(".ladder-tools")]) {
      if (!host || host.querySelector(".mobile-select")) continue;
      const b = document.createElement("button");
      b.type = "button"; b.className = "mobile-select"; b.setAttribute("aria-pressed", "false"); b.title = "Seleccionar varios: arrastra un recuadro sobre el lienzo";
      b.innerHTML = `${icon("layers")}<span>Seleccionar</span>`;
      b.addEventListener("click", () => { const on = root.classList.toggle("select-mode"); document.querySelectorAll(".mobile-select").forEach((x) => x.setAttribute("aria-pressed", String(on))); });
      host.prepend(b);
    }
  }

  // ── Acciones de la selección (sin teclado no hay Supr, R ni Ctrl C/V) ─────────────────────────────────────────────────
  let selbar = null;
  const key = (host, k, extra = {}) => { host?.focus?.({ preventScroll: true }); host?.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...extra })); };
  function buildSelbar() {
    selbar = document.createElement("div");
    selbar.id = "mobile-selbar"; selbar.className = "mobile-selbar"; selbar.hidden = true; selbar.setAttribute("role", "toolbar"); selbar.setAttribute("aria-label", "Acciones de la selección");
    selbar.innerHTML = [["rotate", "rotate-cw", "Girar"], ["duplicate", "copy", "Duplicar"], ["props", "sliders", "Propiedades"], ["delete", "trash", "Eliminar"], ["clear", "x", "Listo"]]
      .map(([act, ico, label]) => `<button type="button" data-sel="${act}" aria-label="${label}">${icon(ico)}<span>${label}</span></button>`).join("");
    selbar.addEventListener("click", (e) => {
      const act = e.target.closest("[data-sel]")?.dataset.sel;
      if (!act) return;
      const ladder = currentView() === "ladder", board = ladder ? $("rungs-container") : $("plant-stage");
      if (act === "delete") key(board, "Delete");
      else if (act === "clear") { key(board, "Escape"); document.querySelectorAll(".selected-wire").forEach((w) => w.classList.remove("selected-wire")); }
      else if (act === "rotate") key(board, "r");
      else if (act === "duplicate") window.plantEditor?.duplicate?.();
      else if (act === "props") window.workbench?.openProperties?.();
      setTimeout(refreshSelbar, 80);
    });
    document.body.append(selbar);
  }
  function refreshSelbar() {
    if (!selbar) return;
    const editing = !/simulaci/i.test($("run-state")?.textContent || "");
    const view = currentView();
    const picked = view === "ladder" ? document.querySelectorAll(".ladder-cell.selected, .selected-wire").length : document.querySelectorAll("#plant-stage .scene-object.selected").length;
    const onlyWire = view === "ladder" && !document.querySelector(".ladder-cell.selected") && document.querySelector(".selected-wire");
    selbar.hidden = !(root.classList.contains("is-mobile") && editing && picked && !document.querySelector("dialog[open]") && !(sheet && !sheet.hidden));
    selbar.dataset.kind = view === "ladder" ? (onlyWire ? "wire" : "ladder") : "plant";
  }

  // El diagnóstico se abre sólo cuando el alumno lo pide (resumen de la barra de estado o «Validar»): en el teléfono taparía la mitad del lienzo.
  function calmDiagnostics() {
    const panel = $("diagnostics-panel");
    if (!panel) return;
    let asked = 0;
    for (const sel of ["#diagnostics-summary", "#validate-program"]) document.addEventListener("pointerdown", (e) => { if (e.target.closest?.(sel)) asked = Date.now(); }, true);
    new MutationObserver(() => { if (panel.open && root.classList.contains("is-mobile") && Date.now() - asked > 1500) panel.open = false; }).observe(panel, { attributes: true, attributeFilter: ["open"] });
  }

  // ── Ciclo de vida ───────────────────────────────────────────────────────────────────────────────────────────────────
  function apply() {
    const on = mq.matches;
    root.classList.toggle("is-mobile", on);
    root.classList.toggle("is-short", on && short.matches);
    if (on && !built) {
      built = true; buildBar(); buildSheet(); watchLibrary(); gestures(); selectToggle(); buildSelbar(); calmDiagnostics();
      const tabs = document.querySelector(".view-tabs");
      if (tabs) new MutationObserver(refreshBar).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["class"] });
      const run = $("toggle-run"), state = $("run-state");
      for (const el of [run, state, $("practice-bar")]) if (el) new MutationObserver(refreshBar).observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
      // La barra de acciones sigue a la selección de la planta y del Ladder (clases «selected» y cable resaltado).
      for (const el of [$("plant-stage"), $("rungs-container")]) if (el) new MutationObserver(() => refreshSelbar()).observe(el, { attributes: true, subtree: true, attributeFilter: ["class"], childList: true });
      new MutationObserver(refreshSelbar).observe($("workspace-content"), { attributes: true, attributeFilter: ["data-view"] });
      if (state) new MutationObserver(refreshSelbar).observe(state, { childList: true, characterData: true, subtree: true });
    }
    // En el teléfono no hay vista dividida: Ladder y planta se alternan con la barra inferior.
    if (on && currentView() === "split" && !document.body.classList.contains("palm-project") && !document.body.classList.contains("topo-project")) view("plant");
    // La biblioteca empieza cerrada en el teléfono (en horizontal el escritorio la abriría y taparía la planta).
    if (on && !root.dataset.libraryChecked) { root.dataset.libraryChecked = "1"; const sb = document.querySelector(".sidebar"); if (sb && !sb.hidden) $("toggle-library")?.click(); }
    refreshBar();
  }
  mq.addEventListener("change", apply);
  short.addEventListener("change", apply);
  // Ajusta el alto útil a la barra de direcciones del navegador móvil.
  const vh = () => root.style.setProperty("--vh", `${(window.visualViewport?.height || innerHeight) * 0.01}px`);
  vh(); window.visualViewport?.addEventListener("resize", vh); addEventListener("resize", vh);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply); else apply();
  window.MobileShell = { openSheet, closeSheet, refresh: refreshBar, get active() { return root.classList.contains("is-mobile"); } };
})();
