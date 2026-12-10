(() => {
  const defaults = {
    library: innerWidth > 650,
    inspector: false,
    libraryWidth: 216,
    inspectorWidth: 270,
    position: "left",
    direction: "auto",
    ratio: 50,
  };
  let layout = { ...defaults };
  try {
    Object.assign(
      layout,
      JSON.parse(localStorage.getItem("ladderlab-layout-v4") || "{}"),
    );
  } catch {}
  const smallScreen = matchMedia("(max-width: 650px)");
  if (smallScreen.matches) layout.library = false;
  smallScreen.addEventListener("change", (e) => {
    if (e.matches) {
      layout.library = false;
      apply();
    }
  });
  const bench = document.querySelector(".workbench"),
    sidebar = document.querySelector(".sidebar"),
    inspector = document.querySelector(".inspector"),
    content = $("inspector-content"),
    home = content.parentNode,
    next = content.nextSibling;
  function apply() {
    layout.libraryWidth = Math.max(
      150,
      Math.min(720, Number(layout.libraryWidth) || 216),
    );
    layout.inspectorWidth = Math.max(
      240,
      Math.min(560, Number(layout.inspectorWidth) || 270),
    );
    layout.ratio = Math.max(25, Math.min(75, Number(layout.ratio) || 50));
    bench.style.setProperty("--library-width", layout.libraryWidth + "px");
    bench.style.setProperty("--inspector-width", layout.inspectorWidth + "px");
    bench.style.setProperty("--split-ratio", layout.ratio);
    bench.classList.toggle("hide-library", !layout.library);
    bench.classList.toggle("hide-inspector", !layout.inspector);
    bench.classList.toggle("top-library", layout.position === "top");
    bench.dataset.direction =
      layout.direction === "auto"
        ? bench.clientWidth > 900 || innerHeight < 650
          ? "row"
          : "column"
        : layout.direction;
    sidebar.hidden = !layout.library;
    inspector.hidden = !layout.inspector;
    $("show-library-panel").checked = layout.library;
    $("show-inspector-panel").checked = layout.inspector;
    $("library-width").value = layout.libraryWidth;
    sidebar.querySelector('.panel-grip')?.setAttribute('aria-valuenow',String(layout.libraryWidth));
    inspector.querySelector('.panel-grip')?.setAttribute('aria-valuenow',String(layout.inspectorWidth));
    $("inspector-width").value = layout.inspectorWidth;
    $("library-position").value = layout.position;
    $("split-direction").value = layout.direction;
    $("split-ratio").value = layout.ratio;
    try {
      localStorage.setItem("ladderlab-layout-v4", JSON.stringify(layout));
    } catch {}
  }
  const fields = {
    "show-library-panel": "library",
    "show-inspector-panel": "inspector",
    "library-width": "libraryWidth",
    "inspector-width": "inspectorWidth",
    "library-position": "position",
    "split-direction": "direction",
    "split-ratio": "ratio",
  };
  for (const [id, key] of Object.entries(fields))
    $(id).oninput = (e) => {
      layout[key] =
        e.target.type === "checkbox"
          ? e.target.checked
          : e.target.type === "range"
            ? Number(e.target.value)
            : e.target.value;
      apply();
    };
  $("workspace-settings").onclick = () => $("panels-dialog").showModal();
  $("reset-layout").onclick = () => {
    layout = { ...defaults };
    apply();
  };
  function openProperties() {
    if (running) return notify("Vuelve a Editar para cambiar propiedades.");
    renderInspector();
    $("properties-host").append(content);
    $("properties-dialog").showModal();
  }
  $("close-properties").onclick = () => $("properties-dialog").close();
  $("properties-dialog").addEventListener("close", () =>
    home.insertBefore(content, next),
  );
  for (const [el, key, sign] of [
    [sidebar, "libraryWidth", 1],
    [inspector, "inspectorWidth", -1],
  ]) {
    const grip = document.createElement("div");
    const limits = key === "libraryWidth" ? [150, 720] : [240, 560];
    grip.className = "panel-grip";
    grip.tabIndex = 0;
    grip.role = "separator";
    grip.setAttribute("aria-label", key === "libraryWidth" ? "Cambiar ancho de la biblioteca" : "Cambiar ancho del panel de propiedades");
    grip.setAttribute("aria-orientation", "vertical");
    grip.title = "Arrastra para cambiar el ancho · doble clic: tamaño original · flechas del teclado: ±10 (Mayús ±40)";
    grip.setAttribute("aria-valuemin", String(limits[0]));
    grip.setAttribute("aria-valuemax", String(limits[1]));
    grip.setAttribute("aria-valuenow", String(layout[key]));
    el.append(grip);
    grip.onpointerdown = (e) => {
      e.preventDefault();
      const x = e.clientX,
        start = layout[key];
      grip.setPointerCapture(e.pointerId);
      grip.classList.add("is-dragging");
      grip.onpointermove = (ev) => {
        layout[key] = start + (ev.clientX - x) * sign;
        apply();
      };
      grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = () => {
        grip.onpointermove = null;
        grip.classList.remove("is-dragging");
      };
    };
    grip.ondblclick = () => {
      layout[key] = defaults[key];
      apply();
    };
    grip.onkeydown = (e) => {
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        layout[key] += (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 40 : 10) * sign;
        apply();
      } else if (e.key === "Home") {
        e.preventDefault();
        layout[key] = defaults[key];
        apply();
      }
    };
  }
  $("input-source").onchange = () => {
    stop();
    window.virtualInputsEnabled = $("input-source").value === "virtual";
    window.mixedInputsEnabled = $("input-source").value === "mixed";
    engine.inicializarMemoria();
    window.plantEditor?.beforeScan();
    renderMonitor();
    notify(
      window.mixedInputsEnabled
        ? "Entradas físicas y de planta combinadas. Los paros NC y protecciones se cumplen en ambos lados."
        : window.virtualInputsEnabled
          ? "Los mandos de planta alimentan el Ladder; sus salidas se envían a los pines asignados."
          : "Al conectar Arduino se utilizarán sus entradas físicas.",
    );
  };
  window.virtualInputsEnabled = false;
  window.mixedInputsEnabled = true;
  $("input-source").value = "mixed";
  function toggleInspector(force) {
    layout.inspector = force ?? !layout.inspector;
    apply();
  }
  function toggleLibrary(force) {
    layout.library = force ?? !layout.library;
    apply();
  }
  $("toggle-inspector").onclick = () => toggleInspector();
  $("close-inspector").onclick = () => toggleInspector(false);
  $("toggle-library").onclick = () => toggleLibrary();
  const divider = $("canvas-divider");
  divider.onpointerdown = (e) => {
    e.preventDefault();
    divider.setPointerCapture(e.pointerId);
    const bounds = $("workspace-content").getBoundingClientRect(),
      vertical = bench.dataset.direction === "column";
    divider.onpointermove = (ev) => {
      layout.ratio = Math.round(
        (vertical
          ? (ev.clientY - bounds.top) / bounds.height
          : (ev.clientX - bounds.left) / bounds.width) * 100,
      );
      apply();
    };
    divider.onpointerup = divider.onpointercancel = () =>
      (divider.onpointermove = null);
  };
  divider.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      layout.ratio += ["ArrowLeft", "ArrowUp"].includes(e.key) ? -5 : 5;
      apply();
    }
  };
  divider.ondblclick = () => {
    layout.ratio = 50;
    apply();
  };
  document.querySelectorAll("[data-maximize]").forEach(
    (b) =>
      (b.onclick = () => {
        const current = $("workspace-content").dataset.view;
        setView(current === b.dataset.maximize ? "split" : b.dataset.maximize);
        requestAnimationFrame(() => {
          window.plantEditor?.fit();
          window.ladderStudio?.fit();
        });
      }),
  );
  function focus() {
    if(window.RecreationGames?.isEngine(project)&&window.PalmBeatUI)return window.PalmBeatUI.toggleFullscreen();
    document.querySelector(".studio-shell").classList.toggle("focus-mode");
    $("focus-workspace").textContent = document
      .querySelector(".studio-shell")
      .classList.contains("focus-mode")
      ? "Restaurar"
      : "Ampliar";
  }
  $("focus-workspace").onclick = focus;
  document.addEventListener("keydown", (e) => {
    if (e.key === "F8") {
      e.preventDefault();
      focus();
    }
  });
  let directionFrame=0;
  new ResizeObserver(() => {
    cancelAnimationFrame(directionFrame);
    directionFrame=requestAnimationFrame(()=>{
    const direction =
      layout.direction === "auto"
        ? bench.clientWidth > 900 || innerHeight < 650
          ? "row"
          : "column"
        : layout.direction;
    if(bench.dataset.direction!==direction)bench.dataset.direction=direction;
    });
  }).observe(bench);
  document.querySelectorAll(".tool-menu").forEach((d) => {
    document.addEventListener("pointerdown", (e) => {
      if (!d.contains(e.target)) d.open = false;
    });
    d.querySelector("#load-demo")?.addEventListener(
      "click",
      () => (d.open = false),
    );
  });
  window.workbench = { openProperties, toggleInspector, toggleLibrary };
  apply();
})();
