/* Guía visual de una práctica.
   - Historieta: carrusel compacto y manual; cada cambio de escena es una decisión del alumno.
   - Modelo 3D: visor técnico independiente construido por industrial-3d.js con la planta real. */
(function (root) {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const KIND = {
    escena: { label: "LA ESCENA" }, uso: { label: "ASÍ SE USA" }, maquina: { label: "LA MÁQUINA" },
    peligro: { label: "¡CUIDADO!" }, meta: { label: "LA META" },
  };

  function mount(host, lesson) {
    host.replaceChildren();
    if (!lesson?.story?.length || !root.ComicScene || !root.PracticePlant?.recording) return { destroy() {}, ready: Promise.resolve() };
    const specs = lesson.story.map((v) => root.ComicScene.decorate(v, lesson.world));
    const total = specs.length;
    let currentIndex = 0, activeTab = "comic", isoMounted = false, isoScene = null;

    host.innerHTML = `<section class="sb" aria-label="Historia y modelo técnico 3D de esta práctica">
      <header class="sb-head">
        <div>
          <h3 class="sb-title">Entiende la máquina antes de programarla</h3>
          <p class="sb-desc">Empieza por la secuencia ilustrada. La planta 3D es una vista experimental para reconocer la posición de los equipos.</p>
        </div>
        <div class="sb-tabs" role="tablist" aria-label="Modo de visualización">
          <button type="button" class="sb-tab is-active" data-tab="comic" role="tab" aria-selected="true">
            <svg viewBox="0 0 24 24" class="sb-tab-icon" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 6h10M6 10h10M6 14h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            Contexto ilustrado
          </button>
          <button type="button" class="sb-tab" data-tab="iso" role="tab" aria-selected="false">
            <svg viewBox="0 0 24 24" class="sb-tab-icon" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
            Planta 3D <span class="sb-experimental-badge">Experimental</span>
          </button>
        </div>
      </header>

      <div class="sb-comic-view" data-panel="comic">
        <div class="sb-toolbar">
          <label class="sb-scene-picker"><span>Escena</span><select class="sb-scene-select" aria-label="Elegir escena de la historia">
            ${specs.map((v, i) => `<option value="${i}">${String(i + 1).padStart(2, "0")} · ${esc(v.title)}</option>`).join("")}
          </select></label>
          <div class="sb-nav-actions">
            <button type="button" class="sb-nav-btn sb-prev" aria-label="Escena anterior" title="Escena anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <span class="sb-counter"><b class="sb-cur">1</b> / ${total}</span>
            <button type="button" class="sb-nav-btn sb-next" aria-label="Siguiente escena" title="Siguiente escena"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          </div>
        </div>
        <div class="sb-carousel-viewport" tabindex="0" aria-label="Historieta; usa las flechas izquierda y derecha para cambiar de escena">
          <div class="sb-carousel-track">
            ${specs.map((v, i) => {
              const k = KIND[v.kind] || KIND.escena;
              const focus = new Set([...(v.tag || []), ...(v.focus || [])]);
              const visibleSignals = (lesson.signals || []).filter((signal) => focus.has(signal.name)).slice(0, 4);
              return `<article class="sb-slide is-${esc(v.kind)}" data-index="${i}" aria-hidden="${i ? "true" : "false"}">
                <div class="sb-art">
                  <div class="sb-plant" data-index="${i}" role="img" aria-label="${esc(v.title)}"></div>
                  <span class="sb-num" aria-hidden="true">${i + 1}</span><span class="sb-kind">${esc(k.label)}</span>
                  ${v.boom ? `<span class="sb-boom" aria-hidden="true">${esc(v.boom)}</span>` : ""}
                </div>
                <div class="sb-caption"><h4>${esc(v.title)}</h4><p>${esc(v.text)}</p>${visibleSignals.length ? `<div class="sb-caption-signals" aria-label="Señales de esta escena">${visibleSignals.map((signal) => `<span class="${/^%I/.test(signal.address) ? "in" : "out"}"><b>${esc(signal.address)}</b>${esc(signal.name)}</span>`).join("")}</div>` : ""}</div>
              </article>`;
            }).join("")}
          </div>
        </div>
      </div>

      <div class="sb-iso-view" data-panel="iso" hidden>
        <p class="sb-experimental-note" role="note"><strong>3D experimental.</strong> Esta vista sigue en desarrollo y puede simplificar formas o movimientos. Para entender el ciclo usa Contexto ilustrado.</p>
        <div class="sb-iso-toolbar">
          <div><strong>Ubicación espacial de los equipos</strong><span>Esta vista sirve para orientarte en la planta. La secuencia completa se explica en Contexto ilustrado.</span></div>
          <div class="sb-view-actions" aria-label="Vistas de cámara">
            <button type="button" class="sb-view-btn is-active" data-view="perspective">Perspectiva</button>
            <button type="button" class="sb-view-btn" data-view="front">Frente</button>
            <button type="button" class="sb-view-btn" data-view="side">Lateral</button>
            <button type="button" class="sb-view-btn" data-view="top">Planta</button>
          </div>
        </div>
        <div class="sb-iso-art-wrap"><div class="sb-iso-stage" role="img" aria-label="Modelo 3D orbital de los equipos de esta práctica"></div></div>
        <section class="sb-iso-info" aria-labelledby="sb-signals-title">
          <div class="sb-iso-info-head"><div><h4 id="sb-signals-title">Localiza una entrada o salida</h4><p>Selecciona una señal para iluminar su equipo. Los nombres permanecen fuera de la escena para no tapar la maquinaria.</p></div>
            <div class="sb-signal-legend"><span><i class="in"></i>%I Entrada</span><span><i class="out"></i>%Q Salida</span></div>
          </div>
          <div class="sb-iso-signals-grid">
            ${(lesson.signals || []).map((s) => {
              const isIn = s.kind === "Entrada" || /^%I/.test(s.address);
              return `<button type="button" class="sb-sig-card ${isIn ? "is-in" : "is-out"}" data-address="${esc(s.address)}">
                <span class="sb-sig-marker" aria-hidden="true">${isIn ? "I" : "Q"}</span><span class="sb-sig-copy"><span class="sb-sig-top"><span class="sb-sig-badge ${isIn ? "in" : "out"}">${esc(s.address)}</span><strong class="sb-sig-name">${esc(s.name)}</strong></span>
                <span class="sb-sig-role">${esc(s.role || s.meaning || (isIn ? "Señal de entrada" : "Salida a actuador"))}</span></span>
              </button>`;
            }).join("")}
          </div>
        </section>
      </div>
    </section>`;

    const track = host.querySelector(".sb-carousel-track");
    const select = host.querySelector(".sb-scene-select");
    const curLabel = host.querySelector(".sb-cur");
    const scenes = [], pending = [];
    const recordingReady = root.PracticePlant.recording(lesson.demoFile);

    function updateSlide(nextIndex) {
      currentIndex = (nextIndex + total) % total;
      track.style.transform = `translateX(-${currentIndex * 100}%)`;
      if (select) select.value = String(currentIndex);
      if (curLabel) curLabel.textContent = String(currentIndex + 1);
      host.querySelectorAll(".sb-slide").forEach((slide, i) => slide.setAttribute("aria-hidden", String(i !== currentIndex)));
      const current = host.querySelector(`.sb-slide[data-index="${currentIndex}"] .sb-plant`);
      if (current && !current.dataset.mounted) mountPanel(current);
      const next = host.querySelector(`.sb-slide[data-index="${(currentIndex + 1) % total}"] .sb-plant`);
      if (next && !next.dataset.mounted) mountPanel(next);
    }

    const mountPanel = (el) => {
      if (el.dataset.mounted) return;
      el.dataset.mounted = "true";
      const index = Number(el.dataset.index), spec = specs[index];
      const job = recordingReady.then((data) => {
        const frame = data.frames[root.PracticePlant.frameAt(data, spec.at)];
        const scene = root.ComicScene.mount(el, spec, { plant: data.plant, frame, names: (a) => data.signals?.[a] || "" }, { aspect: root.matchMedia?.("(max-width: 700px)").matches ? 1.55 : 1.85, tags: false, balloon: false });
        scenes.push(scene); return scene.ready;
      }).catch((error) => console.warn("Error montando viñeta:", error));
      pending.push(job);
    };

    function mountIsometric() {
      if (isoMounted) return;
      const stage = host.querySelector(".sb-iso-stage");
      if (!stage || !root.Industrial3D) return;
      isoMounted = true;
      const job = recordingReady.then((data) => {
        isoScene = root.Industrial3D.mount(stage, data, { signals: lesson.signals || [] });
        return isoScene.ready;
      }).catch((error) => console.warn("Error montando modelo 3D:", error));
      pending.push(job);
    }

    host.addEventListener("click", (event) => {
      const tab = event.target.closest(".sb-tab");
      if (tab) {
        activeTab = tab.dataset.tab;
        host.querySelectorAll(".sb-tab").forEach((button) => { const on = button === tab; button.classList.toggle("is-active", on); button.setAttribute("aria-selected", String(on)); });
        host.querySelector('[data-panel="comic"]').hidden = activeTab !== "comic";
        host.querySelector('[data-panel="iso"]').hidden = activeTab !== "iso";
        if (activeTab === "iso") mountIsometric();
        return;
      }
      if (event.target.closest(".sb-prev")) { updateSlide(currentIndex - 1); return; }
      if (event.target.closest(".sb-next")) { updateSlide(currentIndex + 1); return; }
      const view = event.target.closest(".sb-view-btn");
      if (view) { host.querySelectorAll(".sb-view-btn").forEach((b) => b.classList.toggle("is-active", b === view)); isoScene?.setView(view.dataset.view); return; }
      const signal = event.target.closest(".sb-sig-card");
      if (signal) { host.querySelectorAll(".sb-sig-card").forEach((card) => card.classList.toggle("is-active", card === signal)); isoScene?.focusAddress(signal.dataset.address); }
    });
    select?.addEventListener("change", () => updateSlide(Number(select.value)));
    host.querySelector(".sb-carousel-viewport")?.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); updateSlide(currentIndex - 1); }
      if (event.key === "ArrowRight") { event.preventDefault(); updateSlide(currentIndex + 1); }
    });
    host.querySelector(".sb-iso-signals-grid")?.addEventListener("pointerover", (event) => { const card = event.target.closest(".sb-sig-card"); if (card) isoScene?.focusAddress(card.dataset.address); });

    updateSlide(0);
    return {
      get ready() { return Promise.allSettled(pending); },
      destroy() { scenes.forEach((scene) => scene.destroy()); isoScene?.destroy(); host.replaceChildren(); },
    };
  }

  root.Storyboard = Object.freeze({ mount });
})(typeof window !== "undefined" ? window : globalThis);
