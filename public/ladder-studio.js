/* A single expanding electrical plane. Networks are topology, never layout containers. */
(() => {
  const G = LadderGeometry,
    host = $("rungs-container"),
    view = $("ladder-sheet");
  let zoom = 1,
    wiring = null,
    selectedWire = null,
    extraHeight = 800,
    extraWidth = 1000;
  function plane() {
    project.version = "4.0.0";
    if (project.rungs.length !== 1 || !project.rungs[0].freeLayout) {
      project.rungs = [G.continuous(project.rungs)];
      bindEngine();
    }
    selectedRung = project.rungs[0].id;
    return project.rungs[0];
  }
  const railDialog = document.createElement("dialog");
  railDialog.innerHTML =
    '<form method="dialog"><div class="dialog-heading"><h2>Posición de los rieles</h2><button aria-label="Cerrar">'+ico("x")+'</button></div><p>Las conexiones siguen a los rieles. Los componentes conservan su posición.</p><label>Alimentación · X<input id="rail-left" type="number" min="12" max="19968" required></label><label>Retorno · X<input id="rail-right" type="number" min="44" max="20000" required></label><button id="rail-apply" class="primary">Aplicar</button></form>';
  document.body.append(railDialog);
  $("rail-apply").onclick = (event) => {
    event.preventDefault();
    const left = Number($("rail-left").value),
      right = Number($("rail-right").value);
    if (left < 12 || right > 20000 || right - left < 32)
      return notify("Deja al menos 32 px entre rieles, dentro del plano.");
    mutate(() => (project.rails = { left, right }));
    railDialog.close();
  };
  const railButton = document.createElement("button");
  railButton.textContent = "Rieles";
  railButton.title = "Ajustar posición de alimentación y retorno";
  railButton.onclick = () => {
    if (running) return;
    $("rail-left").value = rails().left;
    $("rail-right").value = rails().right;
    railDialog.showModal();
  };
  document.querySelector(".ladder-tools").append(railButton);
  function rails() {
    return {
      left: project.rails?.left ?? 24,
      right: project.rails?.right ?? 976,
    };
  }
  function setRail(key, value) {
    project.rails = { ...rails() };
    project.rails[key] =
      key === "left"
        ? Math.max(12, Math.min(value, project.rails.right - 32))
        : Math.min(20000, Math.max(value, project.rails.left + 32));
  }

  function validPlacement(moved) {
    return G.validMove(plane().elementos,moved);
  }
  function size() {
    const r = plane();
    return {
      width: Math.max(
        project.workspace?.ladderWidth || extraWidth,
        rails().right + 30,
        ...r.elementos.map((n) => n.x + 200),
      ),
      height: Math.max(
        project.workspace?.ladderHeight || extraHeight,
        ...r.elementos.map((n) => n.y + 240),
      ),
    };
  }
  function point(id, side, y = 76) {
    const d = size();
    if (id === "L") return { x: rails().left, y };
    if (id === "R") return { x: rails().right, y };
    const n = plane().elementos.find((n) => n.id === id);
    return { x: n.x + (side === "out" ? 100 : 0), y: n.y + 36 };
  }
  function path(e) {
    const a = point(e.from, "out", e.to === "R" ? 76 : point(e.to, "in").y),
      b = point(e.to, "in", a.y);
    return G.route(a, b);
  }
  function diagnose(open = false) {
    const issues = LadderDiagnostics.validate(project);
    const unprogrammed = project.rungs.every(r => !r.elementos.length && !r.ramaParalela.length && !(r.connections || []).length);
    const displayed=issues.map(i=>unprogrammed&&/por programar|Añade instrucciones/.test(i.message)?{...i,level:'info'}:i);
    const errors=displayed.filter(i=>i.level==='error').length,warnings=displayed.filter(i=>i.level==='warning').length;
    const pending = unprogrammed && !errors && !warnings;
    $("diagnostics-summary").textContent = pending ? "Ladder por programar" : errors
      ? `${errors} errores`
      : warnings
        ? `${warnings} avisos`
        : "Programa válido";
    $("diagnostics-panel").classList.toggle("has-errors", !!errors && !pending);
    $("diagnostics-list").innerHTML = '<div class="diagnostics-heading"><strong>Diagnóstico</strong><button type="button" data-dismiss-diagnostics aria-label="Cerrar diagnóstico" title="Cerrar diagnóstico">'+ico("x")+'</button></div>'+ (displayed.length
      ? displayed
          .map(
            (i) => `<div class="diagnostic ${i.level}"><strong>${esc(i.source || "Programa")}</strong><span>${esc(i.message)}</span>${i.solution ? `<small>Solución: ${esc(i.solution)}</small>` : ""}</div>`,
          )
          .join("")
      : "<p>Todos los terminales conectados. Sin errores de sintaxis.</p>");
    if (open) {
      $("diagnostics-panel").open = true;
      if (errors) $("diagnostics-summary").focus();
    }
    return issues;
  }
  $("diagnostics-list").addEventListener('click',event=>{
    if(event.target.closest('[data-dismiss-diagnostics]')){$("diagnostics-panel").open=false;$("diagnostics-summary").focus();}
  });
  $("diagnostics-list").addEventListener('keydown',event=>{if(event.key==='Escape'){$("diagnostics-panel").open=false;$("diagnostics-summary").focus();event.stopPropagation();}});
  function cancel() {
    const was = wiring;
    wiring = null;
    pointer = null;
    cancelAnimationFrame(wireFrame);
    document.removeEventListener("pointermove", track, true);
    host.classList.remove("is-wiring");
    host.querySelector(".wire-preview")?.remove();
    host
      .querySelectorAll(".armed,.snap-target,.snap-invalid,.wire-candidate")
      .forEach((p) => p.classList.remove("armed", "snap-target", "snap-invalid", "wire-candidate"));
    if (was) $("sheet-count").textContent = `${plane().elementos.length} instrucciones · plano continuo`;
  }
  function remove(ids) {
    cancel();
    selectedWire = null;
    selection = null;
    mutate(() => {
      const r = plane();
      r.elementos = r.elementos.filter((n) => !ids.has(n.id));
      r.connections = r.connections.filter(
        (e) => !ids.has(e.from) && !ids.has(e.to),
      );
    }, `${ids.size} instrucciones eliminadas.`);
  }
  function move() {
    const d = size();
    host.style.width = d.width + "px";
    host.style.height = d.height + "px";
    const svg = host.querySelector("svg.graph-wires");
    svg.setAttribute("width", d.width);
    svg.setAttribute("height", d.height);
    host
      .querySelector(".graph-rail")
      .setAttribute(
        "d",
        `M${rails().left} 0V${d.height}M${rails().right} 0V${d.height}`,
      );
    for (const id of ["L", "R"]) {
      const x = id === "L" ? rails().left : rails().right;
      const strip = host.querySelector(`[data-port="${id}"]`);
      const handle = host.querySelector(`[data-rail="${id}"]`);
      if (strip) {
        strip.style.left = x - 7 + "px";
        strip.style.height = d.height + "px";
      }
      if (handle) handle.style.left = x - 15 + "px";
    }
    for (const n of plane().elementos) {
      const el = host.querySelector(`[data-node="${n.id}"]`);
      if (el) {
        el.style.left = n.x + "px";
        el.style.top = n.y + "px";
      }
    }
    host
      .querySelectorAll("[data-wire],[data-hit]")
      .forEach((w) =>
        w.setAttribute(
          "d",
          path(plane().connections[Number(w.dataset.wire ?? w.dataset.hit)]),
        ),
      );
  }
  const multi = new CanvasSelection(host, {
    selector: "[data-node]",
    open: (n) => {
      selection = { kind: "element", id: n.id };
      window.workbench?.openProperties();
    },
    id: (el) => el.dataset.node,
    items: () => plane().elementos,
    zoom: () => zoom,
    viewport: view,
    minX: 40,
    valid: validPlacement,
    invalid: () =>
      notify(
        "Los símbolos eléctricos no se superponen. Se restauró la posición.",
      ),
    enabled: () => !running,
    bounds: (n) => ({ x: n.x, y: n.y, width: 100, height: 72 }),
    begin: () => {
      cancel();
      checkpoint();
    },
    moving: move,
    commit: () => changed(),
    remove,
    selected: (ids) => {
      selection = ids.length ? { kind: "element", id: ids[0] } : null;
      host.dataset.selected = ids.length;
      $("sheet-count").textContent = ids.length
        ? `${ids.length} seleccionados · Supr elimina`
        : `${plane().elementos.length} instrucciones · plano continuo`;
      renderInspector();
    },
  });
  function render() {
    const r = plane(),
      d = size();
    cancel();
    host.className = "graph-board continuous-board";
    host.style.width = d.width + "px";
    host.style.height = d.height + "px";
    host.style.zoom = zoom;
    host.style.backgroundImage = project.ladderBackground
      ? `linear-gradient(#ffffffd9,#ffffffd9), url("${project.ladderBackground}")`
      : "";
    host.style.backgroundSize = project.ladderBackground ? "cover" : "";
    host.innerHTML = `<svg class="graph-wires" width="${d.width}" height="${d.height}"><path class="graph-rail" d="M${rails().left} 0V${d.height}M${rails().right} 0V${d.height}"/>${r.connections.map((e, i) => `<path class="wire" data-wire="${i}" data-from="${e.from}" d="${path(e)}"/><path class="wire-hit" data-hit="${i}" d="${path(e)}"/>`).join("")}</svg>${["L", "R"].map((id) => `<button class="rail-strip port" style="left:${(id === "L" ? rails().left : rails().right) - 7}px;height:${d.height}px" data-port="${id}" data-side="${id === "L" ? "out" : "in"}" aria-label="${id === "L" ? "Alimentación" : "Retorno"}: conecta en cualquier altura"></button><button class="rail-handle" data-rail="${id}" style="left:${(id === "L" ? rails().left : rails().right) - 15}px" title="Arrastra para mover el riel" aria-label="Mover riel ${id}">${id === "L" ? "L" : "N"}</button>`).join("")}${r.elementos.map((n) => `<div class="graph-node" data-node="${n.id}" style="left:${n.x}px;top:${n.y}px">${cellHTML(n)}<button class="port input-port" data-port="${n.id}" data-side="in" aria-label="Entrada ${esc(n.tag)}"></button><button class="port output-port" data-port="${n.id}" data-side="out" aria-label="Salida ${esc(n.tag)}"></button></div>`).join("")}`;
    host.querySelectorAll("[data-rail]").forEach((handle) => {
      handle.ondblclick = () => {
        if (running) return;
        railDialog.showModal();
        $("rail-left").value = rails().left;
        $("rail-right").value = rails().right;
      };
      handle.onpointerdown = (e) => {
        if (running) return;
        e.preventDefault();
        e.stopPropagation();
        checkpoint();
        cancel();
        const rail = handle.dataset.rail,
          x = e.clientX,
          startX = rail === "L" ? rails().left : rails().right;
        handle.setPointerCapture(e.pointerId);
        handle.onpointermove = (v) => {
          setRail(
            rail === "L" ? "left" : "right",
            Math.round(startX + (v.clientX - x) / zoom),
          );
          move();
          const pos = project.rails[rail === "L" ? "left" : "right"];
          handle.style.left = pos - 15 + "px";
          host.querySelector(`[data-port="${rail}"]`).style.left =
            pos - 7 + "px";
        };
        handle.onpointerup = handle.onpointercancel = () => {
          handle.onpointermove = null;
          changed("Riel reposicionado.");
        };
      };
      handle.onkeydown = (e) => {
        if (!running && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          mutate(() => {
            project.rails ||= { ...rails() };
            const key = handle.dataset.rail === "L" ? "left" : "right";
            setRail(
              key,
              project.rails[key] + (e.key === "ArrowRight" ? 10 : -10),
            );
          });
        }
      };
    });
    host.querySelectorAll(".ladder-cell").forEach((cell) => {
      cell.draggable = false;
      cell.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          multi.set([cell.dataset.element]);
          window.workbench?.openProperties();
        }
      };
      cell.ondblclick = () => {
        multi.set([cell.dataset.element]);
        window.workbench?.openProperties();
      };
    });
    host.querySelectorAll("[data-hit]").forEach(
      (p) =>
        (p.onclick = () => {
          cancel();
          multi.set([]);
          selectedWire = Number(p.dataset.hit);
          host
            .querySelectorAll(".selected-wire")
            .forEach((w) => w.classList.remove("selected-wire"));
          host
            .querySelector(`[data-wire="${selectedWire}"]`)
            .classList.add("selected-wire");
          host.focus();
          notify("Cable seleccionado · Supr para eliminar.");
        }),
    );
    host.querySelectorAll(".port").forEach((p) => {
      // Teclado (Intro o Espacio sobre un terminal): el primero arma el cable y el segundo lo conecta.
      p.onclick = (e) => {
        if (e.detail !== 0) return;
        if (p.classList.contains("rail-strip")) p.dataset.y = (e.clientY - host.getBoundingClientRect().top) / zoom || 0;
        if (wiring && wiring.side !== p.dataset.side) finish(p);
        else if (!wiring || wiring.id !== p.dataset.port) start(p);
      };
      p.onpointerdown = (e) => {
        if (running) return;
        e.stopPropagation();
        if (p.classList.contains("rail-strip")) p.dataset.y = hostPoint(e).y;
        // Con un cable ya armado, tocar un terminal del lado contrario lo conecta.
        if (wiring && wiring.side !== p.dataset.side) return finish(p);
        start(p, e);
        const origin = { x: e.clientX, y: e.clientY };
        let moved = false;
        const watch = (v) => { if (Math.hypot(v.clientX - origin.x, v.clientY - origin.y) > 4) moved = true; };
        document.addEventListener("pointermove", watch, true);
        document.addEventListener("pointerup", (v) => {
          document.removeEventListener("pointermove", watch, true);
          if (!wiring || !moved) return; // un toque sin arrastre deja el cable armado: se conecta con el siguiente toque
          const target = resolve(v);
          if (target) finish(target);
          else cancel();
        }, { once: true, capture: true });
      };
    });
    $("rung-total").textContent = `${r.elementos.length} instrucciones`;
    $("sheet-count").textContent =
      `${r.elementos.length} instrucciones · plano continuo`;
    $("add-rung-bottom").hidden = true;
    multi.refresh();
    updateLive();
  }
  host.addEventListener("pointerdown", () => {
    window.codegoClipboardTarget = "ladder";
  });
  // ── Cableado: arrastrar o tocar, con imán, destinos resaltados, soltar sobre el componente o el cable y autodesplazamiento ──
  let pointer = null, wireFrame = 0;
  const snapRadius = () => (matchMedia("(pointer: coarse)").matches ? 64 : 44);
  const hostPoint = (e) => {
    const rect = host.getBoundingClientRect();
    return { x: (e.clientX - rect.x) / zoom, y: (e.clientY - rect.y) / zoom };
  };
  const portFor = (id, side, y) => {
    const el = host.querySelector(`[data-port="${id}"][data-side="${side}"]`);
    if (el && y != null && el.classList.contains("rail-strip")) el.dataset.y = y;
    return el;
  };
  // Motivo por el que un cable no se puede tender entre el terminal armado y `target` ("" si se puede).
  function issueFor(w, target) {
    const from = w.side === "out" ? w.id : target.dataset.port,
      to = w.side === "in" ? w.id : target.dataset.port;
    if (from === to) return "mismo";
    const r = plane();
    if (r.connections.some((e) => e.from === from && e.to === to)) return "repetido";
    return LadderDiagnostics.graphIssues({ ...r, connections: [...r.connections, { from, to }] }).find((x) => /ciclo|riel derecho|salida debe|terminal inválido/.test(x)) || "";
  }
  function start(p, e) {
    if (running) return;
    cancel();
    selectedWire = null;
    wiring = { id: p.dataset.port, side: p.dataset.side, y: Number(p.dataset.y) || 0 };
    p.classList.add("armed");
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    el.classList.add("wire-preview");
    host.querySelector("svg").append(el);
    // Se resaltan los terminales a los que sí se puede llegar; el resto se apaga.
    host.classList.add("is-wiring");
    const wanted = wiring.side === "out" ? "in" : "out";
    host.querySelectorAll(`[data-side="${wanted}"]`).forEach((t) => { if (!issueFor(wiring, t)) t.classList.add("wire-candidate"); });
    $("sheet-count").textContent = "Cable en curso · suelta sobre un componente, un terminal o un cable · Esc cancela";
    if (e) pointer = { clientX: e.clientX, clientY: e.clientY };
    document.addEventListener("pointermove", track, true);
    wireFrame = requestAnimationFrame(loop);
  }
  function nearest(e, side) {
    let result = null,
      dist = snapRadius();
    host.querySelectorAll(`[data-side="${side}"]`).forEach((p) => {
      const r = p.getBoundingClientRect(),
        d = p.classList.contains("rail-strip")
          ? Math.abs(e.clientX - r.x - r.width / 2)
          : Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
      if (d < dist) {
        dist = d;
        result = p;
      }
    });
    return result;
  }
  // Terminal al que se conectaría el cable soltado en este punto: el terminal exacto, el cuerpo del componente, un cable (su otro extremo) o el más cercano.
  function resolve(e) {
    if (!wiring) return null;
    const side = wiring.side === "out" ? "in" : "out";
    const under = document.elementFromPoint(e.clientX, e.clientY);
    let port = under?.closest?.(".port");
    if (port && port.dataset.side !== side) port = null;
    if (!port) {
      const node = under?.closest?.("[data-node]");
      if (node && node.dataset.node !== wiring.id) port = portFor(node.dataset.node, side);
    }
    if (!port) {
      const hit = under?.closest?.("[data-hit],[data-wire]");
      const edge = hit && plane().connections[Number(hit.dataset.hit ?? hit.dataset.wire)];
      if (edge) {
        const id = side === "in" ? edge.to : edge.from;
        if (id !== wiring.id) port = portFor(id, side, hostPoint(e).y);
      }
    }
    port ||= nearest(e, side);
    if (port?.classList.contains("rail-strip")) port.dataset.y = hostPoint(e).y;
    return port;
  }
  function finish(p) {
    if (running) return;
    if (!wiring || wiring.side === p.dataset.side) return;
    const issue = issueFor(wiring, p);
    const from = wiring.side === "out" ? wiring.id : p.dataset.port,
      to = wiring.side === "in" ? wiring.id : p.dataset.port;
    cancel();
    if (issue === "mismo") return;
    if (issue === "repetido") return notify("Esos terminales ya están conectados.");
    if (issue) return notify(issue);
    mutate(() => plane().connections.push({ from, to }), "Terminales conectados.");
  }
  function paintWire() {
    if (!wiring || !pointer) return;
    const near = resolve(pointer);
    host.querySelectorAll(".snap-target,.snap-invalid").forEach((p) => p.classList.remove("snap-target", "snap-invalid"));
    if (near) near.classList.add(issueFor(wiring, near) ? "snap-invalid" : "snap-target");
    const a = point(wiring.id, wiring.side, wiring.y),
      b = near ? point(near.dataset.port, near.dataset.side, Number(near.dataset.y) || 0) : hostPoint(pointer);
    host.querySelector(".wire-preview")?.setAttribute("d", wiring.side === "out" ? G.route(a, b) : G.route(b, a));
  }
  function track(e) {
    pointer = { clientX: e.clientX, clientY: e.clientY };
    paintWire();
  }
  // Mientras hay un cable en curso, acercarse a un borde de la hoja la desplaza (los peldaños lejanos se alcanzan sin soltar).
  function loop() {
    if (!wiring) return;
    if (pointer) {
      const box = view.getBoundingClientRect(), edge = 72, speed = 24;
      const push = (value, low, high) => (value > high - edge ? Math.min(1, (value - (high - edge)) / edge) : value < low + edge ? -Math.min(1, (low + edge - value) / edge) : 0);
      const dx = Math.round(push(pointer.clientX, box.left, box.right) * speed), dy = Math.round(push(pointer.clientY, box.top, box.bottom) * speed);
      if (dx || dy) {
        view.scrollLeft += dx;
        view.scrollTop += dy;
        paintWire();
      }
    }
    wireFrame = requestAnimationFrame(loop);
  }
  // Con el cable armado (toque sin arrastre), tocar un componente o un cable lo conecta; tocar el fondo lo cancela.
  document.addEventListener("pointerdown", (e) => {
    if (!wiring || !host.contains(e.target) || e.target.closest(".port")) return;
    const target = resolve(e);
    if (target) {
      e.stopPropagation();
      e.preventDefault();
      finish(target);
    } else cancel();
  }, true);
  host.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cancel();
    if (!running && e.key === "Delete" && selectedWire != null) {
      e.preventDefault();
      e.stopPropagation();
      mutate(
        () => plane().connections.splice(selectedWire, 1),
        "Cable eliminado.",
      );
      selectedWire = null;
    }
  });
  function add(item, p, wire) {
    if (running) return;
    const r = plane();
    if (r.elementos.length >= 1024)
      return notify("Máximo 1024 instrucciones en el plano.");
    const n = item.copy ? { ...item.copy, id: uid() } : makeElement(item.type);
    if (!n) return;
    p ||= {
      x: (view.scrollLeft + view.clientWidth / 2) / zoom,
      y: (view.scrollTop + view.clientHeight / 2) / zoom,
    };
    n.x = Math.max(40, Math.round((p.x - 50) / 10) * 10);
    n.y = Math.max(0, Math.round((p.y - 36) / 10) * 10);
    mutate(() => {
      while (
        r.elementos.some(
          (a) => G.overlaps(a,n),
        )
      )
        n.y += 90;
      r.elementos.push(n);
      if (wire != null && isContact(n.tipo)) {
        const e = r.connections[wire];
        r.connections.splice(
          wire,
          1,
          { from: e.from, to: n.id },
          { from: n.id, to: e.to },
        );
      }
    }, "Instrucción añadida. Conecta sus terminales.");
    multi.set([n.id]);
  }
  function paste(element) {
    if (running || !element) return;
    window.codegoClipboardTarget = "ladder";
    const selected =
      selection?.kind === "element" ? findElement(selection.id)?.element : null;
    const position = selected
      ? { x: (selected.x || 40) + 140, y: selected.y || 40 }
      : undefined;
    add({ copy: structuredClone(element) }, position);
    notify("Instrucción pegada en Ladder.");
  }
  host.ondragover = (e) => e.preventDefault();
  host.ondrop = (e) => {
    e.preventDefault();
    try {
      const item =
        dragItem || JSON.parse(e.dataTransfer.getData("application/ladder"));
      const rect = host.getBoundingClientRect(),
        wire = e.target.closest("[data-hit],[data-wire]");
      add(
        item,
        { x: (e.clientX - rect.x) / zoom, y: (e.clientY - rect.y) / zoom },
        wire ? Number(wire.dataset.hit ?? wire.dataset.wire) : null,
      );
    } catch {
      notify("Arrastra una instrucción Ladder.");
    }
    endDrag();
  };
  function addCircuit() {
    if (running) return;
    const r = plane(),
      y = r.elementos.length
        ? Math.max(...r.elementos.map((n) => n.y)) + 140
        : 40;
    const a = makeElement("contacto_no"),
      b = makeElement("bobina");
    Object.assign(a, { x: 100, y });
    Object.assign(b, { x: 520, y });
    mutate(() => {
      r.elementos.push(a, b);
      r.connections.push(
        { from: "L", to: a.id },
        { from: a.id, to: b.id },
        { from: b.id, to: "R" },
      );
    });
    multi.set([a.id, b.id]);
    view.scrollTop = Math.max(0, y * zoom - 80);
  }
  function insertMenu() {
    if (running) return;
    const allowed = project.recreation
      ? LadderArcade.GAMES[project.recreation.game]?.allowed || LadderArcade.BASIC
      : null;
    $("insert-options").innerHTML = Object.entries(TYPES)
      .filter(([type]) => !allowed || allowed.includes(type))
      .map(
        ([type, [name]]) =>
          `<button data-insert="${type}"><span class="library-symbol">${G.symbolSvg(type)}</span>${name}</button>`,
      )
      .join("");
    $("insert-options")
      .querySelectorAll("button")
      .forEach(
        (b) =>
          (b.onclick = () => {
            $("insert-dialog").close();
            add({ type: b.dataset.insert });
          }),
      );
    $("insert-dialog").showModal();
  }
  function setZoom(z) {
    zoom = Math.max(0.2, Math.min(2, z));
    host.style.zoom = zoom;
    $("ladder-zoom-label").textContent = Math.round(zoom * 100) + "%";
    cancel();
  }
  function fit() {
    const width = size().width;
    extraWidth = width;
    setZoom(Math.min(1, (view.clientWidth - 24) / width));
    render();
  }
  function updateLive() {
    host
      .querySelectorAll("[data-wire]")
      .forEach((w) =>
        w.classList.toggle(
          "live",
          Boolean(
            engine.trace?.L &&
              (w.dataset.from === "L" || engine.trace[w.dataset.from]),
          ),
        ),
      );
  }
  $("ladder-zoom-in").onclick = () => setZoom(zoom + 0.1);
  $("ladder-zoom-out").onclick = () => setZoom(zoom - 0.1);
  $("ladder-fit").onclick = fit;
  $("validate-program").onclick = () => diagnose(true);
  $("add-rung-bottom").onclick = () => {
    extraHeight += 600;
    render();
  };
  const toolbar = document.querySelector(".ladder-tools");
  const addButton = document.createElement("button");
  addButton.textContent = "+ Elemento";
  addButton.onclick = insertMenu;
  toolbar.prepend(addButton);
  const expand = document.createElement("button");
  expand.textContent = "Área +";
  expand.title = "Extender el plano 600 px hacia abajo y 300 px a la derecha";
  expand.onclick = () =>
    mutate(() => {
      project.workspace ||= {};
      project.workspace.ladderHeight = Math.min(20000, size().height + 600);
      project.workspace.ladderWidth = Math.min(20000, size().width + 300);
    }, "Plano ampliado.");
  toolbar.append(expand);
  const background = document.createElement("button"),
    file = document.createElement("input"),
    clear = document.createElement("button");
  background.textContent = "Fondo";
  background.title = "Importar un fondo decorativo para Ladder";
  file.type = "file";
  file.accept = "image/png,image/jpeg,image/webp";
  file.hidden = true;
  background.onclick = () => {
    if (!running) file.click();
  };
  clear.textContent = "Quitar fondo";
  clear.onclick = () => mutate(() => (project.ladderBackground = ""));
  file.onchange = async () => {
    const f = file.files[0];
    file.value = "";
    if (!f || running) return;
    const owner = project;
    try {
      const { data } = await readProjectImage(f);
      if (owner !== project || running) return notify("Importación cancelada: cambió el proyecto o comenzó la simulación.");
      mutate(() => (project.ladderBackground = data));
    } catch (error) { notify(error.message); }
  };
  const appearance = document.createElement("details");
  appearance.className = "tool-menu";
  const summary = document.createElement("summary");
  summary.textContent = "Fondo";
  const popover = document.createElement("div");
  popover.className = "tool-popover";
  popover.append(background, clear, file);
  appearance.append(summary, popover);
  toolbar.append(appearance);
  window.ladderStudio = {
    continuous: true,
    render,
    fit,
    add,
    paste,
    addCircuit,
    insertMenu,
    diagnose,
    updateLive,
    cancel,
    selection: multi,
    ensureGraph: (r) => {
      if (!r.connections) Object.assign(r, G.asGraph(r));
    },
  };
  render();
  diagnose();
})();
