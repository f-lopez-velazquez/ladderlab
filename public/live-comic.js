/* Historieta en vivo: una bandeja bajo la planta que cuenta, como viñetas ilustradas, lo que hace TU máquina mientras simulas: quién acciona
   cada mando, qué equipo arranca, qué sensor ve una pieza y, sobre todo, los casi-accidentes que causan los errores de tu programa, con su
   explicación. Cada viñeta es una foto de tu propia planta en ese instante (comic-scene.js) y la bandeja no estorba: se puede plegar.
   No modifica el proyecto, no escribe en Arduino y no evalúa el Ladder: sólo mira señales y estados. */
(function () {
  "use strict";
  const KEY = "codego-comic-collapsed", KEEP_DOM = 14, KEEP_DATA = 60;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const KIND = { escena: "LA ESCENA", uso: "ASÍ SE USA", maquina: "LA MÁQUINA", peligro: "¡CUIDADO!", meta: "¡BIEN!" };
  let tray = null, strip = null, current = null, running = false, collapsed = readCollapsed(), dialog = null;

  // Por omisión la bandeja va plegada en pantallas chicas o bajas, donde le quitaría demasiado espacio a la planta.
  function readCollapsed() { const small = matchMedia("(max-width: 700px)").matches || innerHeight < 780; try { const v = localStorage.getItem(KEY); return v === null ? small : v === "1"; } catch { return small; } }
  function writeCollapsed(v) { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch {} }
  const $ = (s) => tray?.querySelector(s);

  // ── Datos vivos ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const objects = () => window.plantEditor?.objects?.() || project.plant;
  const stateOf = (id) => window.plantEditor?.state(id);
  const onList = () => Object.keys(project.tablaMapeo).filter((a) => /^%[IQ]/.test(a) && engine.leerValor(a));
  function snapshot() {
    const plant = objects().map((o) => ({ ...o }));
    const counts = {};
    for (const o of plant) if (o.type === "score_display") counts[o.address] = engine.contadores?.[o.address]?.valor || 0;
    return { plant, frame: window.ComicScene.liveFrame(plant, (id) => ({ ...stateOf(id) }), onList(), counts), onSet: new Set(onList()) };
  }
  const names = (a) => project.tablaMapeo[a]?.nombre || "";

  // ── Bandeja ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  function paintHead() {
    if (!tray) return;
    tray.classList.toggle("is-collapsed", collapsed);
    const toggle = $('[data-act="toggle"]');
    toggle.textContent = collapsed ? "Mostrar" : "Plegar";
    toggle.setAttribute("aria-expanded", String(!collapsed));
    const n = current?.history.length || 0, bad = current?.history.filter((p) => p.kind === "peligro").length || 0;
    $(".lc-count").textContent = n ? `${n} viñeta${n === 1 ? "" : "s"}${bad ? ` · ${bad} casi-accidente${bad === 1 ? "" : "s"}` : ""}` : "";
    $(".lc-count").classList.toggle("is-bad", bad > 0);
    const empty = $(".lc-empty");
    if (empty) empty.hidden = n > 0;
  }
  function emptyHtml() {
    return `<div class="lc-empty"><div class="lc-empty-art" aria-hidden="true"></div><p><b>${running ? "Esperando acción…" : "Aquí se escribe la historia de tu máquina"}</b><span>${running ? "Acciona un mando de la planta: cada cosa que haga tu máquina aparecerá aquí como una viñeta." : "Pulsa SIMULAR: cada mando que aprietes y cada equipo que arranque se cuentan aquí. Si algo sale mal, verás el casi-accidente y qué revisar."}</span></p></div>`;
  }
  function panelHtml(p) {
    return `<article class="lc-panel is-${esc(p.kind)}" data-id="${esc(p.id)}" role="listitem" tabindex="0" aria-label="${esc(p.title)}">
      <div class="lc-art"><span class="lc-kind">${esc(KIND[p.kind] || "")}</span></div>
      <div class="lc-caption"><b>${esc(p.title)}</b><span>${esc(p.text)}</span><time>t = ${p.t} s</time></div>
    </article>`;
  }
  // Monta la escena de una viñeta (foto de la planta en ese instante) dentro de `art`.
  function mountScene(art, p, aspect) {
    const spec = window.ComicScene.decorate(p, current?.world);
    const scene = window.ComicScene.mount(art, spec, { plant: p.source.plant, frame: p.source.frame, names, read: (a) => p.source.onSet.has(a) }, { aspect, tilt: false });
    return scene;
  }

  function addPanel(p) {
    const snap = snapshot();
    p.source = snap;
    current.history.push(p);
    if (current.history.length > KEEP_DATA) current.history.shift();
    strip.querySelector(".lc-empty")?.remove();
    strip.insertAdjacentHTML("beforeend", panelHtml(p));
    const el = strip.lastElementChild;
    el.classList.add("is-new");
    setTimeout(() => el.classList.remove("is-new"), 3200);
    const scene = mountScene(el.querySelector(".lc-art"), p, matchMedia("(max-width: 700px)").matches ? 1.5 : 1.75);
    current.scenes.set(p.id, scene);
    el.addEventListener("click", () => openDialog(p.id));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDialog(p.id); } });
    // Sólo las últimas viñetas viven en la bandeja; el resto sigue en el historial (Ver todo).
    while (strip.children.length > KEEP_DOM) { const old = strip.firstElementChild; current.scenes.get(old.dataset.id)?.destroy(); current.scenes.delete(old.dataset.id); old.remove(); }
    if (!strip.matches(":hover") || p.kind === "peligro") strip.scrollTo({ left: strip.scrollWidth, behavior: reduced() ? "auto" : "smooth" });
    // Un casi-accidente despliega la bandeja aunque esté plegada (que no pase inadvertido).
    if (p.kind === "peligro" && collapsed) { collapsed = false; writeCollapsed(false); }
    paintHead();
    window.dispatchEvent(new CustomEvent("live-comic", { detail: { kind: p.kind, title: p.title } }));
  }

  // ── Visor de toda la corrida ────────────────────────────────────────────────────────────────────────────────────────
  function openDialog(focusId) {
    if (!current?.history.length) return;
    dialog ||= (() => {
      const d = document.createElement("dialog");
      d.id = "live-comic-dialog"; d.className = "live-comic-dialog"; d.setAttribute("aria-labelledby", "lcd-title");
      d.innerHTML = `<div class="dialog-heading"><div><span class="eyebrow">HISTORIETA EN VIVO</span><h2 id="lcd-title">La historia de tu máquina</h2></div><button type="button" data-close aria-label="Cerrar"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div><div class="lcd-body"></div>`;
      document.body.append(d);
      d.addEventListener("close", () => { dialogScenes.forEach((s) => s.destroy()); dialogScenes.length = 0; });
      return d;
    })();
    const body = dialog.querySelector(".lcd-body"), scenes = dialogScenes;
    scenes.forEach((s) => s.destroy()); scenes.length = 0;
    body.innerHTML = `<p class="lcd-intro">Cada viñeta es una foto de tu planta en ese momento. Las de <b>¡CUIDADO!</b> cuentan qué casi-accidente provocó tu programa y qué conviene revisar.</p><ol class="sb-grid lcd-grid">${current.history.map((p, i) => `<li class="sb-panel is-${esc(p.kind)}" data-id="${esc(p.id)}"><div class="sb-art"><div class="sb-plant"></div><span class="sb-num">${i + 1}</span><span class="sb-kind">${esc(KIND[p.kind] || "")}</span></div><div class="sb-caption"><h4>${esc(p.title)}</h4><p>${esc(p.text)}</p><small class="lcd-time">t = ${p.t} s de simulación</small></div></li>`).join("")}</ol>`;
    const mount = (li) => { const p = current.history.find((x) => x.id === li.dataset.id), el = li.querySelector(".sb-plant"); if (p && !el.shadowRoot) { li.classList.add("is-in"); scenes.push(mountScene(el, p, matchMedia("(max-width: 700px)").matches ? 1.5 : 2)); } };
    const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); mount(e.target); } }, { root: dialog, rootMargin: "300px 0px" }) : null;
    body.querySelectorAll(".sb-panel").forEach((li) => (io ? io.observe(li) : mount(li)));
    if (!dialog.open) dialog.showModal();
    const target = focusId && body.querySelector(`[data-id="${CSS.escape(focusId)}"]`);
    if (target) target.scrollIntoView({ block: "center" });
  }
  const dialogScenes = [];

  // ── Ciclo de vida ───────────────────────────────────────────────────────────────────────────────────────────────────
  function reset() {
    if (!current) return;
    current.scenes.forEach((s) => s.destroy()); current.scenes.clear();
    current.history.length = 0; current.director.reset(); current.brain?.reset();
    if (strip) strip.innerHTML = emptyHtml();
    paintHead();
  }
  function attach(item) {
    detach();
    tray ||= document.getElementById("live-comic");
    if (!tray || !window.ComicScene || !window.ComicDirector || !window.Illustration) return;
    strip = tray.querySelector(".lc-strip");
    const host = { plant: objects, state: stateOf, read: (a) => engine.leerValor(a), count: (a) => engine.contadores?.[a]?.valor || 0 };
    const world = item.world || { set: "taller", time: "dia", hero: "chuy" };
    const brain = window.Supervisor?.create({ ...(item.supervisor || {}), steps: [], intro: item.supervisor?.intro || "" }, host, { mode: "watch" }) || null;
    current = { item, world, steps: item.supervisor?.steps || [], history: [], scenes: new Map(), brain, director: null };
    current.director = window.ComicDirector.create({ host, world, emit: (p) => { try { addPanel(p); } catch (e) { console.warn("Historieta en vivo:", e); } } });
    tray.hidden = false;
    strip.innerHTML = emptyHtml();
    paintHead();
  }
  function detach() {
    if (current) { current.scenes.forEach((s) => s.destroy()); current.scenes.clear(); }
    current = null;
    dialog?.open && dialog.close();
    if (tray) { tray.hidden = true; if (strip) strip.innerHTML = ""; }
  }
  function run(on) {
    if (!current || on === running) return;
    running = on;
    if (on) reset();
    else if (strip && !current.history.length) strip.innerHTML = emptyHtml();
    paintHead();
  }
  function tick(dt) {
    if (!current || !running) return;
    try {
      current.director.tick(dt);
      if (current.brain) for (const e of current.brain.tick(dt)) if (e.type === "shout") current.director.hazard(e);
    } catch (e) { console.warn("Historieta en vivo:", e); }
  }
  // Eventos del guion de El Supervisor (paso, acierto, fallo, resultado) cuando se pide la revisión estricta.
  function supervisor(e) {
    if (!current || !running) return;
    try {
      if (!["step", "ok", "fail", "approved"].includes(e.type)) return;
      const step = current.steps.find((s) => s.id === e.id) || current.steps[e.index];
      current.director.supervisor(e, step);
    } catch (err) { console.warn("Historieta en vivo:", err); }
  }

  document.addEventListener("click", (e) => {
    const act = e.target.closest?.("#live-comic [data-act]")?.dataset.act;
    if (!act) return;
    if (act === "toggle") { collapsed = !collapsed; writeCollapsed(collapsed); paintHead(); }
    else if (act === "clear") reset();
    else if (act === "all") openDialog();
  });
  window.LiveComic = { attach, detach, run, tick, supervisor, openDialog, get history() { return current?.history || []; }, get active() { return Boolean(current); }, get collapsed() { return collapsed; } };
})();
