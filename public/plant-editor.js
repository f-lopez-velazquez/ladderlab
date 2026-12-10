/* Scene editing and operation share a model, but motion never changes saved geometry. */
(function () {
  "use strict";
  const {
    CATALOG,
    MAX_PLANT_OBJECTS,
    create,
    PlantEngine,
    attach,
    toLocal,
  } = LadderPlant;
  const model = new PlantEngine(project.plant);
  let editMode = "edit",
    zoom = 0.8,
    libraryMode = "plant",
    pendingImagePosition = null,
    sceneClipboard = null,
    ladderZoom = 1,
    gestureActive = false;
  const stage = $("plant-stage"),
    viewport = $("plant-viewport"),
    world = { width: 1200, height: 720 };
  let worldMinimum = { width: 1200, height: 720 };
  let multi;
  let motionNodes = new Map(), motionObjects = new Map(), motionFrom = new Map(), motionAt = 0, motionInterval = 20;
  const reducedPlantMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motionKinds = new Set(['cargo','conveyor','arm','pallet_lift','cylinder','elevator','garage','motor','pump','pipe','pipe_elbow','valve']);
  // Presentación entre ciclos (ver plant-motion.js): desfases que decaen, rotación suavizada y trayectorias de transferencia.
  const PM = window.PlantMotion, visual = new Map(), pathCache = new WeakMap();
  let lastFrame = performance.now();
  stage.addEventListener("pointerdown", () => {
    window.codegoClipboardTarget = "plant";
  });
  new MutationObserver((list) => {
    if (!running || reducedPlantMotion.matches) return;
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeType === 1 && n.dataset?.kind === 'cargo' && model.objects.find((o) => o.id === n.dataset.object)?.spawned) restartClass(n, 'pa-pop');
    }
  }).observe(stage, { childList: true });
  function graphic(o) {
    return window.LadderArcade?.graphic(o) || LadderArt.graphic(o);
  }
  function signalName(o) {
    if(window.RecreationGames?.isEngine(project)&&o.address){
      const info=window.RecreationGames.signalInfo(project,o.address),pin=project.tablaMapeo[o.address]?.pin;
      return `${o.address} · ${info?.virtual?'Virtual · juego':pin!=null?LadderProject.pinLabel(project.board,pin):'Arduino · sin pin'}`;
    }
    if (o.type === "dispenser") {
      return `${o.dispenseInterval || 3.5} s · ${o.dispenseEnabled !== false ? "AUTO" : "PAUSA"}`;
    }
    return o.address
      ? `${project.tablaMapeo[o.address]?.nombre || o.address} · ${o.address}${window.RecreationGames?.isVirtual(project,o.address) ? " · Virtual" : project.tablaMapeo[o.address]?.pin != null ? " · " + LadderProject.pinLabel(project.board, project.tablaMapeo[o.address].pin) : ""}`
      : o.type === "cargo" && o.beltId
        ? "SOBRE BANDA"
        : "";
  }
  function render() {
    window.ArcadeUI?.prepare();
    stage.style.backgroundImage = project.background
      ? `url("${project.background}")`
      : "";
    stage.classList.toggle("with-background", Boolean(project.background));
    stage.dataset.mode = editMode;
    const mixed = new Set(project.plant.filter((m) => m.type === "mixer" && m.targetId).map((m) => m.targetId));
    stage.innerHTML = project.plant
      .map(
        (o) =>
          `<div class="scene-object ${selection?.id === o.id ? "selected" : ""} ${o.locked ? "locked" : ""} ${o.hidden ? "object-hidden" : ""} ${mixed.has(o.id) ? "has-mixer" : ""}" data-object="${o.id}" data-kind="${o.type}" role="group" aria-label="${esc(o.label)}" tabindex="0" style="left:${o.x}px;top:${o.y}px;width:${o.width}px;height:${o.height}px;transform:rotate(${o.rotation}deg);z-index:${o.z};--component-color:${esc(o.color)}"><span class="object-caption">${esc(o.label)}</span><div class="scene-graphic">${graphic(o)}</div><span class="object-signal">${esc(signalName(o))}</span><button type="button" class="object-help" aria-label="Cómo funciona ${esc(o.label)}" title="Cómo funciona">${ico("info")}</button><div class="object-rotate-handle" title="Arrastra para rotar · R para +90°">${ico("rotate-cw")}</div><button type="button" class="quick-rotate-btn" title="Girar 90° (Tecla R)">${ico("rotate-cw")}90°</button><button class="object-resize" aria-label="Redimensionar ${esc(o.label)}" title="Arrastra para redimensionar"></button></div>`,
      )
      .join("");
    window.ArcadeUI?.decorate();
    if (!project.plant.length)
      stage.innerHTML =
        '<div class="scene-empty"><span>'+ico('layout')+'</span><h2>Construye tu proceso</h2><p>Arrastra un componente desde la biblioteca.<br>También puedes soltar una imagen aquí.</p><button id="empty-demo" class="primary">Explorar la demo de transporte</button></div>';
    $("empty-demo")?.addEventListener("click", demo);
    stage.querySelectorAll("[data-object]").forEach((el) =>
      wireObject(
        el,
        project.plant.find((o) => o.id === el.dataset.object),
      ),
    );
    syncDynamicObjects();
    layers();
    resizeWorld();
    renderPipes();
    multi?.refresh();
    updateLive();
  }
  // Las tolvas crean piezas dentro del motor, no en el proyecto guardado. La
  // vista debe reflejar esa colección viva o los sensores reaccionan ante una
  // caja que el alumno no puede ver.
  function syncDynamicObjects() {
    const dynamic = model.objects.filter((o) => o.spawned);
    const liveIds = new Set(dynamic.map((o) => o.id));
    stage.querySelectorAll(".dynamic-object").forEach((el) => {
      if (!liveIds.has(el.dataset.object)) el.remove();
    });
    for (const o of dynamic) {
      let el = stage.querySelector(`[data-object="${o.id}"]`);
      let created = false;
      if (!el) {
        created = true;
        el = document.createElement("div");
        el.className = "scene-object dynamic-object";
        el.dataset.object = o.id;
        el.dataset.kind = o.type;
        el.setAttribute("role", "img");
        el.setAttribute("aria-label", `${o.label || "Pieza"} generada durante la simulación`);
        el.innerHTML = `<span class="object-caption">${esc(o.label || "Pieza")}</span><div class="scene-graphic">${graphic(o)}</div>`;
        stage.append(el);
      }
      const s = model.state(o.id);
      el.style.width = `${o.width}px`;
      el.style.height = `${o.height}px`;
      el.style.zIndex = String(Math.max(20, o.z || 0));
      el.style.setProperty("--component-color", o.color || "#c99960");
      if (s && (created || !running || !motionAt)) {
        el.style.left = `${s.x}px`;
        el.style.top = `${s.y}px`;
        el.style.transform = `rotate(${s.rotation || 0}deg)`;
      }
    }
    motionNodes = new Map([...stage.querySelectorAll("[data-object]")].map((el) => [el.dataset.object, el]));
    motionObjects = new Map(model.objects.map((o) => [o.id, o]));
    $("scene-object-count").textContent = `${project.plant.length} equipos · ${model.objects.filter((o) => o.type === "cargo").length} piezas en escena`;
  }
  function renderPipes() {
    stage.querySelector(".process-connections")?.remove();
    const wrap = document.createElement("div");
    wrap.className = "process-connections";
    wrap.innerHTML = `<svg width="${world.width}" height="${world.height}" aria-label="Conexiones entre equipos">${PlantVisuals.overlay(LadderPlant.links(project.plant))}</svg>`;
    stage.prepend(wrap);
  }
  function pick(o) {
    selection = { kind: "plant", id: o.id };
    stage
      .querySelectorAll("[data-object]")
      .forEach((el) =>
        el.classList.toggle("selected", el.dataset.object === o.id),
      );
    renderInspector();
    layers();
  }
  function position(event) {
    const r = stage.getBoundingClientRect();
    return {
      x: (event.clientX - r.left) / zoom,
      y: (event.clientY - r.top) / zoom,
    };
  }
  stage.addEventListener(
    "click",
    (e) => {
      if (!e.altKey || running) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const ids = [
        ...new Set(
          document
            .elementsFromPoint(e.clientX, e.clientY)
            .map((el) => el.closest("[data-object]")?.dataset.object)
            .filter(Boolean),
        ),
      ];
      if (ids.length) {
        const i = ids.indexOf(selection?.id);
        const next = ids[(i + 1) % ids.length];
        pick(project.plant.find((o) => o.id === next));
        multi.set([next]);
        notify(
          "Capa seleccionada · Alt + clic recorre los objetos superpuestos.",
        );
      }
    },
    true,
  );
  const snap = (value) =>
    $("plant-snap").checked ? Math.round(value / 10) * 10 : Math.round(value);
  let activeSnapOverlay = null;
  const sound = (name) => window.PlantAudio?.[name]?.();
  const portEl = (id, port) => stage.querySelector(`[data-object="${id}"] .dock-port[data-port="${port}"]`);
  const PORT_STATES = ["port-offer", "port-refuse", "port-repel", "is-magnet-snapped", "is-docked"];

  function findMagneticSnap(o, x, y) {
    return LadderPlant.magneticSnap(o, x, y, project.plant);
  }

  // Al arrastrar, cada boca de los demás equipos dice si aceptaría la pieza: verde = se acopla, rojo = la rechaza.
  function markOffers(o) {
    for (const offer of LadderPlant.dockOffers(o, project.plant)) {
      const el = portEl(offer.id, offer.port);
      if (!el) continue;
      el.classList.toggle("port-offer", offer.ok);
      el.classList.toggle("port-refuse", !offer.ok && (offer.role === "in" || offer.role === "out"));
      if (!offer.ok && offer.reason) el.dataset.why = offer.reason;
    }
  }
  function clearOffers() {
    stage.querySelectorAll(".dock-port").forEach((p) => p.classList.remove(...PORT_STATES));
  }

  // mode: "ok" (se acopla), "refuse" (se rechaza) o "info" (giro).
  function showMagneticHUD(o, info) {
    hideMagneticHUD();
    const hud = document.createElement("div");
    hud.className = `magnetic-snap-hud is-${info.mode || "info"}`;
    const icon = info.mode === "refuse" ? ico("x") : info.mode === "ok" ? ico("magnet") : ico("rotate-cw");
    hud.innerHTML = `<span class="hud-icon">${icon}</span><span class="hud-text"><b></b><small></small></span>`;
    hud.querySelector("b").textContent = info.title || info.label || "";
    hud.querySelector("small").textContent = info.detail || "";
    hud.style.left = `${o.x + o.width * 0.5}px`;
    hud.style.top = `${o.y}px`;
    stage.appendChild(hud);
    activeSnapOverlay = hud;
  }

  function hideMagneticHUD() {
    activeSnapOverlay?.remove();
    activeSnapOverlay = null;
  }

  // Aplica un acople: vincula, orienta la pieza y gira con ella lo que lleva montado.
  function applySnap(o, info, oldRotation = o.rotation, carryChildren = true) {
    const before = { ...o, x: info.x, y: info.y, rotation: oldRotation };
    o.x = info.x;
    o.y = info.y;
    info.apply();
    if (carryChildren && o.rotation !== oldRotation)
      for (const child of project.plant.filter((c) => c.beltId === o.id)) LadderPlant.transformMounted(child, before, o);
  }
  const describeLink = (o, info) => {
    const [from, to] = info.movingIsFrom ? [o, info.target] : [info.target, o];
    return info.kind === "mount" ? `${from.label} se monta sobre ${to.label}.` : info.kind === "liquid" ? `El líquido va de ${from.label} a ${to.label}.` : `Las piezas van de ${from.label} a ${to.label}.`;
  };
  // Destello en la junta y pequeño «clac» en ambas piezas.
  function celebrate(o, info) {
    const joint = LadderPlant.dockPort(o, info.fromPort);
    const flash = document.createElement("div");
    flash.className = "dock-flash";
    flash.style.left = joint.x + "px";
    flash.style.top = joint.y + "px";
    stage.appendChild(flash);
    setTimeout(() => flash.remove(), 700);
    for (const id of [o.id, info.target.id]) {
      const node = stage.querySelector(`[data-object="${id}"]`);
      if (node) restartClass(node, "just-docked");
    }
    sound("soundMagnet");
  }
  // Un enlace se «despega» si la pieza movida lo dejó más lejos de lo que estaba.
  function linkGaps(o) {
    return new Map(LadderPlant.links(project.plant).filter((l) => [l.owner.id, l.from.id, l.to.id].includes(o.id)).map((l) => [l.owner.id + l.key, l]));
  }
  function breakStretchedLinks(o, before) {
    const names = [];
    for (const [key, link] of linkGaps(o)) {
      const was = before.get(key)?.gap ?? 0;
      if (link.gap > 90 && link.gap > was + 25) {
        link.owner[link.key] = null;
        names.push(`${link.from.label} y ${link.to.label}`);
      }
    }
    if (names.length) {
      sound("soundUnlink");
      notify(`Se desconectaron ${names.join("; ")}: quedaron demasiado lejos para estar acoplados.`);
    }
    return names.length;
  }
  function autoSnap(o) {
    if (!o) return false;
    const candidate = findMagneticSnap(o, o.x, o.y);
    if (candidate) {
      applySnap(o, candidate);
      celebrate(o, candidate);
      notify(candidate.label);
      renderPipes();
      return true;
    }
    renderPipes();
    return false;
  }
  function placeCargo(o) {
    if (o.type !== "cargo") return;
    o.spawned = false;
    const belt = [...project.plant]
      .filter((b) => b.type === "conveyor")
      .sort((a, b) => b.z - a.z)
      .find((b) => {
        const p = toLocal(b, o.x + o.width / 2, o.y + o.height / 2);
        return (
          p.x >= 0 && p.x <= b.width && p.y >= -o.height && p.y <= b.height
        );
      });
    attach(o, belt);
    const s = model.state(o.id);
    if (s) {
      s.x = o.x;
      s.y = o.y;
      s.velocity = 0;
      s.holder = null;
      s.beltId = o.beltId;
    }
  }
  function wireObject(el, o) {
    const help = el.querySelector(".object-help");
    if (help) {
      help.onpointerdown = (event) => event.stopPropagation();
      help.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        pick(o);
        window.workbench?.toggleLibrary(true);
        requestAnimationFrame(() => window.showPlantLibraryGuide?.(o.type));
      };
    }
    el.ondblclick = () => {
      pick(o);
      window.workbench?.openProperties();
    };
    el.onpointerdown = (event) => {
      if (event.button !== 0 || event.altKey) return;
      if (
        event.target.closest(
          ".physical-control,.trip-control,.hall-call-btn,.cop-btn,.repair-btn,.object-help"
        )
      )
        return;
      if (editMode !== "edit") {
        pick(o);
        return;
      }
      event.stopPropagation();
      event.preventDefault();
      pick(o);
      if (o.locked) return;
      const resize = Boolean(event.target.closest(".object-resize"));
      const initial = { ...o },
        start = position(event),
        children = project.plant
          .filter((c) => c.beltId === o.id)
          .map((c) => ({ c, x: c.x, y: c.y }));
      let moved = false;
      gestureActive = true;
      el.setPointerCapture(event.pointerId);
      el.onpointermove = (e) => {
        const point = position(e),
          dx = point.x - start.x,
          dy = point.y - start.y;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        if (!moved) {
          checkpoint();
          moved = true;
          stage.classList.add("dragging-object");
        }
        if (!resize) return;
        Object.assign(o, LadderPlant.resized(initial, dx, dy, $("plant-snap").checked ? 10 : 1));
        el.style.left = o.x + "px";
        el.style.top = o.y + "px";
        el.style.width = o.width + "px";
        el.style.height = o.height + "px";
      };
      const finish = () => {
        gestureActive = false;
        stage.classList.remove("dragging-object");
        el.onpointermove = null;
        el.onpointerup = null;
        el.onpointercancel = null;
        if (moved) {
          if (resize) for (const child of children) {
            child.c.x = child.x;
            child.c.y = child.y;
            LadderPlant.transformMounted(child.c, initial, o);
          }
          placeCargo(o);
          renderPipes();
          changed();
        } else renderInspector();
      };
      el.onpointerup = finish;
      el.onpointercancel = finish;
    };

    // Manecilla interactiva de rotación continua y botón de giro rápido
    const rotHandle = el.querySelector(".object-rotate-handle");
    if (rotHandle) {
      rotHandle.onpointerdown = (ev) => {
        if (ev.button !== 0 || o.locked || editMode !== "edit") return;
        ev.stopPropagation();
        ev.preventDefault();
        pick(o);
        rotHandle.setPointerCapture(ev.pointerId);
        checkpoint();
        const initial = { ...o };
        const mounted = project.plant.filter(c => c.beltId === o.id).map(c => ({ c, before: { ...c } }));
        gestureActive = true;
        stage.classList.add("rotating-object");
        const center = {
          x: o.x + o.width / 2,
          y: o.y + o.height / 2,
        };
        let lastNotch = o.rotation || 0;
        rotHandle.onpointermove = (moveEv) => {
          const pt = position(moveEv);
          const rad = Math.atan2(pt.y - center.y, pt.x - center.x);
          let deg = Math.round((rad * 180) / Math.PI) + 90;
          if (!moveEv.shiftKey) {
            deg = Math.round(deg / 15) * 15;
          }
          while (deg > 180) deg -= 360;
          while (deg <= -180) deg += 360;
          o.rotation = deg;
          for (const child of mounted) {
            Object.assign(child.c, { x: child.before.x, y: child.before.y });
            LadderPlant.transformMounted(child.c, initial, o);
            const node = stage.querySelector(`[data-object="${child.c.id}"]`);
            if (node) Object.assign(node.style, { left: child.c.x + "px", top: child.c.y + "px", transform: `rotate(${child.c.rotation}deg)` });
          }
          el.style.transform = `rotate(${deg}deg)`;
          if (Math.abs(deg - lastNotch) >= 15) {
            (window.PlantAudio?.soundClick || window.PlantAudio?.soundDock)?.();
            lastNotch = deg;
          }
          showMagneticHUD(o, { label: `Rotación: ${deg}° (Shift = libre)` });
        };
        const endRot = () => {
          gestureActive = false;
          stage.classList.remove("rotating-object");
          hideMagneticHUD();
          rotHandle.onpointermove = null;
          rotHandle.onpointerup = null;
          rotHandle.onpointercancel = null;
          renderPipes();
          renderInspector();
          changed();
        };
        rotHandle.onpointerup = endRot;
        rotHandle.onpointercancel = endRot;
      };
    }
    const quickRotBtn = el.querySelector(".quick-rotate-btn");
    if (quickRotBtn) {
      quickRotBtn.onpointerdown = (ev) => ev.stopPropagation();
      quickRotBtn.onclick = (ev) => {
        ev.stopPropagation();
        rotateObject(o, 90);
      };
    }
    el.onkeydown = (event) => {
      if ((event.key === "r" || event.key === "R") && !event.ctrlKey && !event.metaKey && editMode === "edit" && !o.locked) {
        event.preventDefault();
        rotateObject(o, event.shiftKey ? -90 : 90);
        return;
      }
      if (
        event.target.closest(
          ".physical-control,.trip-control,.hall-call-btn,.cop-btn,.repair-btn"
        )
      )
        return;
      if (event.key === "Enter") {
        event.preventDefault();
        multi?.set([o.id]);
        pick(o);
        window.workbench?.openProperties();
        return;
      }
      const d = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[event.key];
      if (d && editMode === "edit" && !o.locked) {
        event.preventDefault();
        const amount = event.shiftKey ? 1 : 10;
        mutate(() => {
          o.x = Math.max(0, o.x + d[0] * amount);
          o.y = Math.max(0, o.y + d[1] * amount);
          autoSnap(o);
          placeCargo(o);
        });
        stage.querySelector(`[data-object="${o.id}"]`)?.focus();
      }
    };
    const control = el.querySelector(".physical-control");
    if (control) {
      const momentary = [
        "button_no",
        "button_nc",
        "game_pad",
        "game_cell",
      ].includes(o.type);
      const operate = (action) => {
        if (!running || editMode !== "operate") {
          pick(o);
          return;
        }
        if (
          connected &&
          !window.virtualInputsEnabled &&
          !window.mixedInputsEnabled
        )
          return notify(
            "Selecciona «Planta → salidas físicas» para usar estos mandos con Arduino.",
          );
        model.interact(o.id, action);
        beforeScan();
        updateLive();
      };
      if (momentary) {
        const pointers=new Set();let keyboard=false;
        const sync=()=>operate(pointers.size||keyboard?'press':'release');
        control.style.touchAction='none';
        if(['button_no','button_nc'].includes(o.type)){const n=project.plant.filter(p=>['button_no','button_nc'].includes(p.type)&&p.address).findIndex(p=>p.id===o.id);if(n>=0&&n<9){control.title=(control.title?control.title+' · ':'')+'Mantén tecla '+(n+1)+'; se pueden combinar';control.setAttribute('aria-keyshortcuts',String(n+1));}}
        control.onpointerdown=e=>{
          if(!running||editMode!=='operate')return;
          e.preventDefault();e.stopPropagation();
          if(window.SimulationInputs?.latchMode){window.SimulationInputs.toggleLatch(o.address);return;}
          pointers.add(e.pointerId);control.setPointerCapture(e.pointerId);sync();
        };
        const up=e=>{if(!pointers.delete(e.pointerId))return;sync();};
        control.onpointerup=up;control.onpointercancel=up;control.onlostpointercapture=up;
        control.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();keyboard=true;sync();}};
        control.onkeyup=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();keyboard=false;sync();}};
        // Moving focus to a second finger/control must not release the first pointer.
        control.onblur=()=>{if(keyboard){keyboard=false;sync();}};
      } else
        control.onclick = (e) => {
          e.stopPropagation();
          operate("toggle");
        };
      const trip = el.querySelector(".trip-control");
      if (trip)
        trip.onclick = (e) => {
          e.stopPropagation();
          operate("trip");
        };
    }

    // Botones de llamada exterior del ascensor en cada planta
    el.querySelectorAll(".hall-call-btn").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const floor = Number(btn.dataset.callFloor);
        model.interact(o.id, "hall_call", floor);
        window.PlantAudio?.soundClick?.();
        beforeScan();
        updateLive();
      };
    });

    // Botonera de cabina interior del ascensor (COP)
    el.querySelectorAll(".cop-btn").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const b = btn.dataset.carBtn;
        if (b === "alarm") {
          window.PlantAudio?.soundAlarm?.();
          notify("Alarma de cabina de ascensor accionada.");
        } else {
          model.interact(o.id, "car_call", Number(b));
          window.PlantAudio?.soundClick?.();
        }
        beforeScan();
        updateLive();
      };
    });

    // Botones de reparación y rearme para motores y bombas averiados
    el.querySelectorAll(".repair-btn").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        model.interact(o.id, "repair");
        window.PlantAudio?.soundClick?.();
        notify(`${o.label}: Reparado, enfriado y rearmado.`);
        updateLive();
      };
    });

    // Pulsar tolva dosificadora para dispensar manualmente en modo operación
    const dispenserMachine = el.querySelector(".dispenser-machine");
    if (dispenserMachine) {
      dispenserMachine.onclick = (e) => {
        if (!running || editMode !== "operate") return;
        e.stopPropagation();
        model.interact(o.id, "dispense");
        updateLive();
      };
    }
  }
  function allocate(type) {
    if (type === "score_display") return "C0";
    const prefix = CATALOG[type]?.input
      ? "%I"
      : CATALOG[type]?.output
        ? "%Q"
        : null;
    if (!prefix) return "";
    const occupied = new Set(
      project.plant.flatMap((o) => [
        o.address,
        o.reverseAddress,
        o.lowAddress,
        o.highAddress,
        o.middleAddress,
        o.presenceAddress,
        o.fullAddress,
        o.spillAddress,
        o.faultAddress,
        o.call0Address,
        o.call1Address,
        o.call2Address,
        o.car0Address,
        o.car1Address,
        o.car2Address,
        o.doorAddress,
        o.doorOpenAddress,
        o.doorCloseAddress,
        o.doorClosedAddress,
        o.amberAddress,
        o.greenAddress,
        o.soundAddress,
        o.gripAddress,
        o.lightAddress,
        o.xAddress,
        o.oAddress,
      ]),
    );
    for (let i = 0; i < 64; i++) {
      const a = `${prefix}${Math.floor(i / 8)}.${i % 8}`;
      if (!occupied.has(a)) {
        project.tablaMapeo[a] ||= {
          nombre: `${type.toUpperCase()}_${i}`,
          pin: null,
          tipo: prefix === "%I" ? "DI" : "DO",
          comentario: "",
        };
        return a;
      }
    }
    throw new Error("No hay direcciones libres de este tipo.");
  }
  function rotateObject(o, delta = 90) {
    rotateObjects([o], delta);
  }
  function rotateObjects(objects, delta = 90) {
    objects = objects.filter(o => o && !o.locked);
    if (!objects.length || editMode !== "edit") return;
    const ids = new Set(objects.map(o => o.id));
    mutate(() => {
      for (const o of objects) {
        if (o.beltId && ids.has(o.beltId)) continue;
        const initial = { ...o };
        let deg = (Math.round((o.rotation || 0) / 90) * 90 + delta) % 360;
        while (deg > 180) deg -= 360;
        while (deg <= -180) deg += 360;
        o.rotation = deg;
        for (const child of project.plant.filter(c => c.beltId === o.id))
          LadderPlant.transformMounted(child, initial, o);
        const el = stage.querySelector(`[data-object="${o.id}"]`);
        if (el) el.style.transform = `rotate(${deg}deg)`;
      }
      (window.PlantAudio?.soundDock || window.PlantAudio?.soundClick)?.();
      notify(`${objects.length} elemento(s) girados ${delta}°.`);
      renderPipes();
      renderInspector();
    });
  }
  function add(type, point, image = "") {
    if (running) return notify("Vuelve a Editar para añadir objetos.");
    if (project.plant.length >= MAX_PLANT_OBJECTS)
      return notify(`El escenario admite hasta ${MAX_PLANT_OBJECTS} objetos.`);
    if (type === "image" && !image) {
      pendingImagePosition = point || null;
      $("plant-image-file").click();
      return;
    }
    setView("plant");
    mode("edit");
    const p = point || {
      x: (viewport.scrollLeft + viewport.clientWidth / 2) / zoom,
      y: (viewport.scrollTop + viewport.clientHeight / 2) / zoom,
    };
    try {
      mutate(() => {
        const o = create(type, {
          x: Math.max(0, snap(p.x - CATALOG[type].w / 2)),
          y: Math.max(30, snap(p.y - CATALOG[type].h / 2)),
          address: allocate(type),
          image,
        });
        if (type === "image")
          o.z = Math.min(99, Math.max(3, ...project.plant.map((n) => n.z)) + 1);
        project.plant.push(o);
        if (project.recreation && type === "game_pad") o.arcadeSkin = "pad";
        if (project.recreation && type === "game_cell") o.arcadeSkin = "cell";
        if (["game_track", "game_gate"].includes(type)) {
          o.lowAddress = allocate("sensor"); o.highAddress = allocate("sensor");
          if (type === "game_track") o.reverseAddress = allocate("lamp");
        }
        if (type === "game_pad") o.lightAddress = allocate("lamp");
        if (type === "game_cell") {
          o.xAddress = allocate("lamp");
          o.oAddress = allocate("lamp");
        }
        if (
          [
            "tank",
            "elevator",
            "cylinder",
            "garage",
            "pallet_lift",
            "arm",
          ].includes(type)
        ) {
          o.lowAddress = allocate("sensor");
          o.highAddress = allocate("sensor");
          if (type === "elevator") {
            o.middleAddress = allocate("sensor");
            o.call0Address = allocate("sensor");
            o.call1Address = allocate("sensor");
            o.call2Address = allocate("sensor");
            o.car0Address = allocate("sensor");
            o.car1Address = allocate("sensor");
            o.car2Address = allocate("sensor");
            o.doorAddress = allocate("sensor");
          }
          if (type === "arm") o.gripAddress = allocate("motor");
          if (type === "pallet_lift") o.presenceAddress = allocate("sensor");
          if (type !== "tank") o.reverseAddress = allocate("motor");
        }
        if (["motor", "pump"].includes(type)) {
          o.faultAddress = allocate("sensor");
        }
        if (["tower", "traffic"].includes(type)) {
          o.amberAddress = allocate("motor");
          o.greenAddress = allocate("motor");
          if (type === "tower") o.soundAddress = allocate("motor");
        }
        if (type === "rack") {
          o.presenceAddress = allocate("sensor");
          o.fullAddress = allocate("sensor");
        }

        placeCargo(o);
        selection = { kind: "plant", id: o.id };
      }, "Componente añadido. Arrástralo o ajusta sus propiedades.");
    } catch (error) {
      notify(error.message);
    }
  }
  function library(kind = libraryMode) {
    libraryMode = kind;
    $("library").hidden = kind !== "ladder";
    const openGuide = $("library-guide");
    if (openGuide?.dataset.open === "true" && openGuide.dataset.kind !== kind)
      window.closeLibraryGuide?.();
    $("plant-library").hidden = kind !== "plant";
    $("library-plant-tab").textContent = "Planta";
    $("library-plant-tab").classList.toggle("active", kind === "plant");
    $("library-ladder-tab").classList.toggle("active", kind === "ladder");
    const term = $("component-search").value.toLowerCase();
    if (kind === "ladder") {
      $("library")
        .querySelectorAll(".library-entry")
        .forEach(
          (entry) => {
            const type = entry.dataset.libraryType;
            const allowed = project.recreation
              ? LadderArcade.GAMES[project.recreation.game]?.allowed || LadderArcade.BASIC
              : null;
            entry.hidden =
              !entry.textContent.toLowerCase().includes(term) ||
              Boolean(allowed && !allowed.includes(type));
          },
        );
      return;
    }
    let group = "";
    // Un solo encabezado por grupo, aunque el catálogo los intercale (orden estable dentro de cada grupo).
    const groups = [...new Set(Object.values(CATALOG).map((d) => d.group))];
    $("plant-library").innerHTML = Object.entries(CATALOG)
      .filter(([, d]) => project.recreation || d.group !== "Recreativo")
      .filter(([, d]) => `${d.name} ${d.group} ${d.description || ""}`.toLowerCase().includes(term))
      .sort(([, a], [, b]) => groups.indexOf(a.group) - groups.indexOf(b.group))
      .map(([type, d]) => {
        const heading =
          d.group !== group
            ? `<div class="component-group">${d.group}</div>`
            : "";
        group = d.group;
        return `${heading}<div class="plant-library-entry" data-library-type="${type}"><button class="plant-library-item" draggable="true" data-component="${type}" title="Arrastrar o añadir ${esc(d.name)}"><span class="component-icon" style="color:${d.color}">${LadderArt.icon(type)}</span><span>${d.name}<small>${esc(d.description)}</small></span><span class="drag-grip">⠿</span></button><button type="button" class="plant-library-info library-info" data-help-type="${type}" aria-label="Ver guía de ${esc(d.name)}" aria-controls="library-guide" aria-expanded="false" title="Qué hace este componente">${ico("info")}</button></div>`;
      })
      .join("");
    $("plant-library")
      .querySelectorAll("[data-component]")
      .forEach((b) => {
        b.onclick = () => add(b.dataset.component);
        b.ondragstart = (e) => {
          e.dataTransfer.setData(
            "application/plant-component",
            b.dataset.component,
          );
          e.dataTransfer.effectAllowed = "copy";
        };
      });
    $("plant-library")
      .querySelectorAll(".plant-library-info")
      .forEach((button) => {
        button.onclick = (event) => {
          event.preventDefault();
          event.stopPropagation();
          window.showPlantLibraryGuide?.(button.dataset.helpType);
        };
      });
  }
  function layers() {
    $("scene-layers").innerHTML = [...project.plant]
      .sort((a, b) => b.z - a.z)
      .map(
        (o) =>
          `<div class="layer-row ${selection?.id === o.id ? "active" : ""}"><button data-layer="${o.id}" class="layer-select"><span>${CATALOG[o.type].icon}</span><span>${esc(o.label)}</span></button><button data-lock="${o.id}" aria-label="${o.locked ? "Desbloquear" : "Bloquear"} ${esc(o.label)}" title="${o.locked ? "Desbloquear" : "Bloquear"}">${o.locked ? ico("lock") : ico("unlock")}</button></div>`,
      )
      .join("");
    $("scene-layers")
      .querySelectorAll("[data-layer]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            const o = project.plant.find((o) => o.id === b.dataset.layer);
            pick(o);
            setView("plant");
          }),
      );
    $("scene-layers")
      .querySelectorAll("[data-lock]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            mutate(() => {
              const o = project.plant.find((o) => o.id === b.dataset.lock);
              o.locked = !o.locked;
            })),
      );
  }
  function inspect(o, container) {
    const def = CATALOG[o.type],
      input = def.input,
      output = def.output;
    const signals = [
      ...new Set([
        ...Object.keys(project.tablaMapeo),
        ...Array.from({ length: 8 }, (_, i) => `T${i}`),
        ...Array.from({ length: 8 }, (_, i) => `C${i}`),
        ...Array.from(
          { length: 64 },
          (_, i) => `%I${Math.floor(i / 8)}.${i % 8}`,
        ),
        ...Array.from(
          { length: 64 },
          (_, i) => `%Q${Math.floor(i / 8)}.${i % 8}`,
        ),
        ...Array.from(
          { length: 64 },
          (_, i) => `%M${Math.floor(i / 8)}.${i % 8}`,
        ),
      ]),
    ];
    const field = (label, key, value, type = "number", extra = "") =>
      `<label>${label}<input id="obj-${key}" type="${type}" value="${esc(value)}" ${extra}></label>`;
    const signal = (key, label, kind) =>
      `<div class="signal-field" data-signal-key="${key}" data-signal-kind="${kind}" data-signal-label="${esc(label)}">
        <select id="obj-${key}">${key === "address" ? "" : '<option value="">Sin asignar</option>'}${signals
        .filter((a) =>
          kind === "counter"
            ? /^C/.test(a)
            : kind === "in"
              ? a.startsWith("%I")
              : /^%[QM]/.test(a) || (key === "address" && /^[TC]/.test(a)),
        )
        .map(
          (a) =>
            `<option value="${a}" ${o[key] === a ? "selected" : ""}>${a} · ${esc(project.tablaMapeo[a]?.nombre || "Sin nombre")}${project.tablaMapeo[a]?.pin != null ? " · " + LadderProject.pinLabel(project.board, project.tablaMapeo[a].pin) : ""}</option>`,
        )
        .join("")}</select></div>`;
    const link = (key, label, types, empty = "Sin destino") =>
      `<label>${label}<select id="obj-${key}"><option value="">${empty}</option>${project.plant
        .filter((p) => p.id !== o.id && types.includes(p.type))
        .map(
          (p) =>
            `<option value="${p.id}" ${o[key] === p.id ? "selected" : ""}>${esc(p.label)}</option>`,
        )
        .join("")}</select></label>`;
    const check = (key, label) =>
      `<label class="check-label"><input id="obj-${key}" type="checkbox" ${o[key] ? "checked" : ""}>${label}</label>`;
    const fluidSelect = (key, label) =>
      `<label>${label}<select id="obj-${key}">${LadderPlant.FLUID_IDS.map((id) => `<option value="${id}" ${o[key] === id ? "selected" : ""}>${esc(LadderPlant.FLUIDS[id].name)}</option>`).join("")}</select></label>`;
    let io = "",
      behavior = "";
    if (["game_track", "game_gate"].includes(o.type)) {
      io += signal("lowAddress", "Sensor de origen / cerrado", "in") + signal("highAddress", "Sensor de llegada / abierto", "in");
      if (o.type === "game_track") io += signal("reverseAddress", "Reiniciar posición · tiene prioridad", "out");
      if (o.type === "game_track") {
        behavior += check("stepMode", "Avanzar una posición por cada flanco 0→1");
        behavior += o.stepMode
          ? field("Avances hasta la meta · 1 a 1000", "steps", o.steps, "number", 'min="1" max="1000" step="1"')
          : field("Tiempo de recorrido completo · segundos", "travel", o.travel, "number", 'min="0.5" max="30" step="0.1"');
      } else behavior += field("Tiempo de recorrido completo · segundos", "travel", o.travel, "number", 'min="0.5" max="30" step="0.1"');
    }
    if (def.group === "Recreativo" && o.type !== "score_display") {
      const options = (label, key, entries) => `<label>${label}<select id="obj-${key}">${entries.map(([v,n]) => `<option value="${v}" ${o[key] === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
      if (o.type === "game_pad") behavior += options("Tipo de tecla", "arcadeSkin", [["pad","Pulsador"],["simon","Panel Simon"],["target","Objetivo emergente"],["card","Carta de memoria"]]);
      if (o.type === "game_track") behavior += options("Tipo de competidor", "arcadeSkin", [["horse","Caballo"],["track","Nave"]]);
      behavior += options("Figura", "arcadeGlyph", [["circle","Círculo"],["diamond","Diamante"],["bolt","Rayo"],["star","Estrella"],["heart","Corazón"],["cross","Cruz"],["flag","Bandera"]]);
      behavior += `<details class="appearance-options"><summary>Sonido y efectos al activar la salida</summary>${check("arcadeNote", "Emitir una nota al encender")}${field("Frecuencia · Hz", "frequency", o.frequency, "number", 'min="100" max="5000" step="0.01"')}${field("Volumen del elemento · %", "volume", o.volume, "number", 'min="0" max="100"')}${options("Timbre", "arcadeWave", [["sine","Suave"],["triangle","Arcade"],["square","8 bits"]])}${options("Efecto visual", "arcadeEffect", [["pulse","Pulso"],["halo","Halo"],["none","Sin efecto"]])}</details>`;
    }
    if (o.type === "game_pad")
      io += signal("lightAddress", "Luz de la tecla", "out");
    if (o.type === "game_cell")
      io +=
        signal("xAddress", "Mostrar X", "out") +
        signal("oAddress", "Mostrar O", "out");
    if (o.type === "score_display")
      io += signal("address", "Contador que muestra", "counter");
    if (input || output)
      io += signal(
        "address",
        input
          ? o.type === "liquid_sensor" ? "Detección del color" : "Detección / mando"
          : ["tower", "traffic"].includes(o.type)
            ? "Luz roja"
            : o.type === "mixer" ? "Orden de agitación" : "Orden principal",
        input ? "in" : "out",
      );
    if (
      ["elevator", "cylinder", "garage", "pallet_lift", "arm"].includes(o.type)
    ) {
      io +=
        signal(
          "reverseAddress",
          o.type === "arm"
            ? "Girar al origen"
            : o.type === "garage"
              ? "Cerrar"
              : "Retroceder / bajar",
          "out",
        ) +
        signal("lowAddress", "Final de recorrido inicial", "in") +
        signal("highAddress", "Final de recorrido extendido", "in");
      if (o.type === "elevator") {
        io +=
          signal("middleAddress", "Nivel intermedio (Planta 1)", "in") +
          signal("call0Address", "Llamada exterior Planta 0", "in") +
          signal("call1Address", "Llamada exterior Planta 1", "in") +
          signal("call2Address", "Llamada exterior Planta 2", "in") +
          signal("car0Address", "Botonera cabina Planta 0", "in") +
          signal("car1Address", "Botonera cabina Planta 1", "in") +
          signal("car2Address", "Botonera cabina Planta 2", "in") +
          signal("doorAddress", "Sensor puertas abiertas", "in");
        behavior += check("manualDoor", "Puertas por mando: el programa abre y cierra la puerta (la cabina sólo sale con la puerta cerrada)");
        io +=
          signal("doorOpenAddress", "Abrir puerta (sólo con puertas por mando)", "out") +
          signal("doorCloseAddress", "Cerrar puerta (sólo con puertas por mando)", "out") +
          signal("doorClosedAddress", "Sensor puerta cerrada (sólo con puertas por mando)", "in");
      }
      if (o.type === "arm")
        io += signal("gripAddress", "Cerrar pinza / sujetar caja", "out");
      behavior += field(
        "Duración de recorrido · s",
        "travel",
        o.travel,
        "number",
        'min="0.2" max="120" step="0.1"',
      );
      if (o.type === "arm")
        behavior += field(
          "Ángulo de giro · °",
          "angle",
          o.angle,
          "number",
          'min="-180" max="180"',
        );
    }
    if (["motor", "pump"].includes(o.type)) {
      io += signal("faultAddress", "Disparo relé térmico / avería", "in");
      if (o.type === "motor") {
        io += signal("reverseAddress", "Inversión de giro", "out");
      }
    }
    if (["tower", "traffic"].includes(o.type))
      io +=
        signal("amberAddress", "Luz ámbar", "out") +
        signal("greenAddress", "Luz verde", "out");
    if (o.type === "tower") io += signal("soundAddress", "Sirena", "out");
    if (["tower", "buzzer"].includes(o.type))
      behavior += `<div class="property-grid">${field("Frecuencia · Hz", "frequency", o.frequency, "number", 'min="100" max="2000"')}${field("Volumen · %", "volume", o.volume, "number", 'min="0" max="100"')}</div><p class="hint">El audio se habilita al pulsar Simular. Puedes silenciarlo desde la barra de planta.</p>`;
    if (o.type === "tank") {
      io +=
        signal("lowAddress", "Sensor de nivel bajo · mojado", "in") +
        signal("highAddress", "Sensor de nivel alto · mojado", "in") +
        signal("spillAddress", "Detector de derrame", "in") +
        signal("reverseAddress", "Abrir desagüe", "out");
      behavior += `<div class="property-grid">${field("Capacidad · L", "capacity", o.capacity, "number", 'min="1" max="10000"')}${field("Nivel inicial · %", "level", o.level, "number", 'min="0" max="100"')}${field("Umbral bajo · %", "low", o.low, "number", 'min="0" max="99"')}${field("Umbral alto · %", "high", o.high, "number", 'min="1" max="100"')}${field("Vaciado · L/s", "rate", o.rate, "number", 'min="0" max="1000"')}</div>${check("overflow", "Tanque abierto: derramar al superar su capacidad")}${fluidSelect("fluid", "Líquido inicial")}${link("targetId", "Salida inferior · el desagüe entrega a", ["pipe", "pipe_elbow", "valve", "tank"], "Piso (se pierde por el desagüe)")}`;
    }
    if (o.type === "water_source")
      behavior += fluidSelect("fluid", "Líquido que entrega") + link("targetId", "Entrega por presión de red a", ["pipe", "pipe_elbow", "valve"], "Sólo alimenta la aspiración de una bomba") + field("Caudal a presión · L/s", "rate", o.rate, "number", 'min="0" max="1000"');
    if (o.type === "mixer")
      behavior += link("targetId", "Depósito que agita", ["tank"], "Sin depósito") + field("Tiempo de mezcla completa · s", "mixTime", o.mixTime, "number", 'min="0.5" max="120" step="0.5"') + '<p class="hint">Las paletas deben quedar cubiertas por líquido (más del 12 % del depósito); mientras giran, los colores de las capas se igualan.</p>';
    if (o.type === "liquid_sensor")
      behavior += link("targetId", "Lee el líquido de", ["tank", "pipe", "pipe_elbow", "valve"], "Detectar por posición") +
        `<label>Color de líquido que detecta<select id="obj-detectColor">${Object.entries(LadderPlant.FAMILY_SAMPLES).map(([family, hex]) => `<option value="${hex}" ${LadderPlant.familyOfHex(o.detectColor) === family ? "selected" : ""}>${esc(LadderPlant.FAMILY_NAMES[family])}</option>`).join("")}</select></label><p class="hint">En un depósito lee la capa que está a la altura de la sonda; en una tubería, el líquido que circula.</p>`;
    if (["pump", "pipe", "pipe_elbow", "valve"].includes(o.type)) {
      if (o.type === "pump")
        behavior +=
          link(
            "sourceId",
            "Entrada · aspirar desde",
            ["tank", "water_source"],
            "Suministro externo",
          ) +
          field("Caudal · L/s", "rate", o.rate, "number", 'min="0" max="1000"');
      behavior += link("targetId", "Salida · impulsar hacia", [
        "tank",
        "pipe",
        "pipe_elbow",
        "valve",
      ]);
    }
    if (["conveyor", "diverter", "pallet_lift"].includes(o.type))
      behavior += link(
        "destinationId",
        o.type === "diverter"
          ? "Destino A · salida desactivada"
          : "Entregar piezas a",
        ["conveyor", "rack", "pallet_lift", "diverter", "chute"],
        o.type === "conveyor" ? "Caer al final / recircular" : "Sin destino",
      );
    if (o.type === "diverter")
      behavior += link("alternateId", "Destino B · salida activada", [
        "conveyor",
        "rack",
        "pallet_lift",
        "diverter",
        "chute",
      ]);
    if (["pallet_lift", "rack"].includes(o.type))
      io += signal("presenceAddress", "Pieza presente", "in");
    if (o.type === "rack") {
      io += signal("fullAddress", "Rack lleno", "in");
      const incoming = project.plant.filter((p) => p.destinationId === o.id || p.alternateId === o.id);
      const stored = model.state(o.id)?.stored?.length || 0;
      behavior += `<div class="rack-explainer ${incoming.length ? "" : "needs-connection"}">
        <strong>Cómo recibe y confirma las cajas</strong>
        <ol><li>Una banda, desviador o elevador debe tener este Rack como destino.</li><li><b>Pieza presente</b> vale 1 cuando una caja terminó de entrar.</li><li><b>Rack lleno</b> vale 1 al alcanzar la capacidad configurada.</li></ol>
        <p><span>Entrada actual</span><b>${incoming.length ? incoming.map((p) => esc(p.label)).join(", ") : "Sin equipo conectado"}</b></p>
        <p><span>Ocupación ahora</span><b>${stored} de ${o.slots || 6} piezas</b></p>
        ${incoming.length ? "" : "<small>Conecta la salida de una banda, desviador o elevador a este Rack para que pueda almacenar piezas.</small>"}
      </div>` + field(
        "Capacidad · piezas",
        "slots",
        o.slots,
        "number",
        'min="1" max="30"',
      );
    }
    if (o.type === "dispenser") {
      behavior += `
        <div class="dispenser-config-card" style="display:flex;flex-direction:column;gap:10px;padding:12px;background:rgba(245,158,11,0.06);border:1px solid rgba(245,158,11,0.3);border-radius:8px;margin:8px 0;">
          <div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#fbbf24;">
            ${ico("package")} Recurso del Escenario (Sin consumo de %Q)
          </div>
          <p style="font-size:11px;color:var(--text-subtle);margin:0;line-height:1.4;">
            Tolva de piezas ambiental: suministra cajas al proceso industrial como un recurso autónomo. No ocupa salidas PLC %Q y funciona según su cadencia y variedad configurada.
          </p>
          <label>Suministro periódico
            <select id="obj-dispenseEnabled">
              <option value="true" ${o.dispenseEnabled !== false ? "selected" : ""}>Activo (automático en simulación)</option>
              <option value="false" ${o.dispenseEnabled === false ? "selected" : ""}>En pausa (solo manual)</option>
            </select>
          </label>
          ${field("Cadencia / Intervalo · s", "dispenseInterval", o.dispenseInterval || 3.5, "number", 'min="0.5" max="60" step="0.5"')}
          <label>Color y apariencia
            <select id="obj-dispenseColorMode">
              <option value="mixed" ${o.dispenseColorMode === "mixed" || !o.dispenseColorMode ? "selected" : ""}>Mixto variado (Kraft, Rojo, Azul, Verde, Dorado)</option>
              <option value="carton" ${o.dispenseColorMode === "carton" ? "selected" : ""}>Cartón kraft estándar (#c99960)</option>
              <option value="red" ${o.dispenseColorMode === "red" ? "selected" : ""}>Cajas rojas (#e53935)</option>
              <option value="blue" ${o.dispenseColorMode === "blue" ? "selected" : ""}>Cajas azules (#1e88e5)</option>
              <option value="green" ${o.dispenseColorMode === "green" ? "selected" : ""}>Cajas verdes (#43a047)</option>
              <option value="gold" ${o.dispenseColorMode === "gold" ? "selected" : ""}>Cajas amarillas / doradas (#f59e0b)</option>
            </select>
          </label>
          <label>Tamaño de cajas
            <select id="obj-dispenseSize">
              <option value="medium" ${o.dispenseSize === "medium" || !o.dispenseSize ? "selected" : ""}>Mediana estándar (52×48)</option>
              <option value="small" ${o.dispenseSize === "small" ? "selected" : ""}>Compacta (40×36)</option>
              <option value="large" ${o.dispenseSize === "large" ? "selected" : ""}>Grande (64×58)</option>
              <option value="mixed" ${o.dispenseSize === "mixed" ? "selected" : ""}>Variado aleatorio</option>
            </select>
          </label>
          ${field("Límite de cajas (0 = continuo)", "dispenseLimit", o.dispenseLimit || 0, "number", 'min="0" max="200"')}
          <button type="button" id="btn-manual-dispense" class="button" style="margin-top:4px;padding:8px 12px;background:rgba(245,158,11,0.18);border:1px solid #f59e0b;color:#fbbf24;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:6px;cursor:pointer;">
            ${ico("package")} Dispensar 1 caja ahora
          </button>
        </div>
      `;
    }
    if (o.type === "conveyor")
      behavior +=
        field(
          "Velocidad · px/s",
          "speed",
          o.speed,
          "number",
          'min="-400" max="400"',
        ) +
        check(
          "loop",
          "Recircular cuando no hay destino (desactivar para dejar caer)",
        );
    if (o.type === "color_sensor")
      behavior += `
        <div class="color-presets-row">
          <span style="font-size:12px;color:var(--text-subtle);">Color estándar a detectar:</span>
          <div class="color-chip-group" style="display:flex;gap:6px;margin:6px 0 10px;">
            <button type="button" class="color-chip ${o.detectColor === "#e53935" ? "selected" : ""}" data-preset="#e53935" style="width:28px;height:28px;border-radius:4px;border:2px solid ${o.detectColor === "#e53935" ? "#fff" : "#444"};background:#e53935;cursor:pointer;" title="Rojo"></button>
            <button type="button" class="color-chip ${o.detectColor === "#1e88e5" ? "selected" : ""}" data-preset="#1e88e5" style="width:28px;height:28px;border-radius:4px;border:2px solid ${o.detectColor === "#1e88e5" ? "#fff" : "#444"};background:#1e88e5;cursor:pointer;" title="Azul"></button>
            <button type="button" class="color-chip ${o.detectColor === "#43a047" ? "selected" : ""}" data-preset="#43a047" style="width:28px;height:28px;border-radius:4px;border:2px solid ${o.detectColor === "#43a047" ? "#fff" : "#444"};background:#43a047;cursor:pointer;" title="Verde"></button>
            <button type="button" class="color-chip ${o.detectColor === "#fbc02d" ? "selected" : ""}" data-preset="#fbc02d" style="width:28px;height:28px;border-radius:4px;border:2px solid ${o.detectColor === "#fbc02d" ? "#fff" : "#444"};background:#fbc02d;cursor:pointer;" title="Amarillo"></button>
          </div>
        </div>
        ${field("Selector de color", "detectColor", o.detectColor || "#e53935", "color")}
      `;
    if (o.type === "cargo")
      behavior +=
        link("beltId", "Banda inicial", ["conveyor"], "Libre / caer") +
        field("Color de clasificación", "color", o.color, "color");
    if (o.type === "image") {
      behavior += `<fieldset class="image-mode"><legend>Uso de la imagen</legend><label><input type="radio" name="image-mode" value="decorative" ${!o.interactive ? "checked" : ""}> Decoración · sin señales</label><label><input type="radio" name="image-mode" value="active" ${o.interactive ? "checked" : ""}> Interactiva · responde al programa</label></fieldset><div id="image-behavior" ${o.interactive ? "" : "hidden"}><label>Señal que la activa<select id="obj-address">${signals.map((a) => `<option value="${a}" ${o.address === a ? "selected" : ""}>${a} · ${esc(project.tablaMapeo[a]?.nombre || "Sin nombre")}</option>`).join("")}</select></label><label>Respuesta visual<select id="obj-imageEffect">${[
        ["glow", "Iluminar"],
        ["rotate", "Girar"],
        ["both", "Girar e iluminar"],
      ]
        .map(
          ([v, label]) =>
            `<option value="${v}" ${o.imageEffect === v ? "selected" : ""}>${label}</option>`,
        )
        .join(
          "",
        )}</select></label>${field("Giro · grados por segundo", "speed", o.speed, "number", 'min="-400" max="400"')}${field("Color al activar", "color", o.color, "color")}</div>`;
    }
    if (["switch", "breaker", "emergency"].includes(o.type))
      behavior += check("initial", "Iniciar activado / cerrado");
    container.innerHTML = `<div class="component-heading"><div class="component-preview">${LadderArt.icon(o.type)}</div><div><span class="eyebrow">${esc(def.group)}</span><h2>${esc(def.name)}</h2></div><button type="button" id="component-help-trigger" class="component-help-trigger" title="Abrir guía de funcionamiento">${ico("info")}<span>Cómo funciona</span></button></div><div class="quick-rot-bar" style="display:flex;align-items:center;gap:8px;margin:6px 0 10px;padding:6px 8px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:6px;"><span style="font-size:11px;color:var(--text-subtle);flex:1;">Giro rápido (Tecla R):</span><button type="button" id="obj-rot-left" class="button" style="padding:3px 8px;font-size:11px;" title="Girar 90° antihorario">${ico("rotate-ccw")}-90°</button><button type="button" id="obj-rot-right" class="button" style="padding:3px 8px;font-size:11px;" title="Girar 90° horario">${ico("rotate-cw")}+90°</button></div><p class="component-description">${esc(def.description)}</p><form id="scene-props">${field("Nombre del equipo", "label", o.label, "text", 'maxlength="100" required')}${io ? '<h3 class="property-section-title">Señales y referencias</h3><div class="signal-list">' + io + "</div>" : ""}${behavior ? '<h3 class="property-section-title">Funcionamiento</h3>' + behavior : ""}<details class="appearance-options"><summary>Posición, tamaño y apariencia</summary><div class="property-grid">${field("X · px", "x", o.x, "number", 'min="0" max="20000"')}${field("Y · px", "y", o.y, "number", 'min="0" max="20000"')}${field("Ancho · px", "width", o.width, "number", 'min="32" max="1200"')}${field("Alto · px", "height", o.height, "number", 'min="28" max="900"')}${field("Rotación · °", "rotation", o.rotation, "number", 'min="-360" max="360"')}${["cargo", "image"].includes(o.type) ? "" : field("Color", "color", o.color, "color")}</div>${check("locked", "Bloquear posición")}${check("hidden", "Ocultar dibujo (conserva su función)")}<div class="button-row"><button type="button" id="object-back">Al fondo</button><button type="button" id="object-front">Al frente</button></div></details><div class="property-actions"><button type="button" id="object-mapping">Placa y pines</button><button type="submit" class="primary">Guardar cambios</button></div></form><div class="button-row secondary-actions"><button id="object-duplicate">Duplicar equipo</button><button id="object-remove" class="danger">Eliminar</button></div>`;
    $("component-help-trigger")?.addEventListener("click", () => {
      window.workbench?.toggleLibrary(true);
      requestAnimationFrame(() => window.showPlantLibraryGuide?.(o.type));
    });
    $("obj-rot-left")?.addEventListener("click", () => rotateObject(o, -90));
    $("obj-rot-right")?.addEventListener("click", () => rotateObject(o, 90));
    if (o.type === "color_sensor") {
      container.querySelectorAll(".color-chip").forEach((chip) => {
        chip.onclick = () => {
          const col = chip.dataset.preset;
          const input = $("obj-detectColor");
          if (input) input.value = col;
          chip.parentElement.querySelectorAll(".color-chip").forEach((c) => (c.style.border = "2px solid #444"));
          chip.style.border = "2px solid #fff";
        };
      });
    }
    if (o.type === "image")
      container.querySelectorAll('[name="image-mode"]').forEach(
        (r) =>
          (r.onchange = () => {
            $("image-behavior").hidden = r.value !== "active";
          }),
      );
    const manualDispenseBtn = container.querySelector("#btn-manual-dispense");
    if (manualDispenseBtn) {
      manualDispenseBtn.onclick = () => {
        const emitted = model.emitBox(o);
        if (emitted) {
          (window.PlantAudio?.soundClick || window.PlantAudio?.soundDock)?.();
          notify("Pieza suministrada desde el dispensador.");
          syncDynamicObjects();
          updateLive();
        } else {
          notify("La boca de salida está ocupada por otra pieza.");
        }
      };
    }
    $("scene-props").onsubmit = (e) => {
      e.preventDefault();
      const patch = {};
      for (const el of $("scene-props").querySelectorAll(
        'input[id^="obj-"],select[id^="obj-"]',
      )) {
        const key = el.id.slice(4);
        patch[key] =
          el.id === "obj-dispenseEnabled"
            ? el.value === "true"
            : el.type === "checkbox"
              ? el.checked
              : el.type === "number"
                ? Number(el.value)
                : el.value;
        if (key.endsWith("Id") && !patch[key]) patch[key] = null;
      }
      if (o.type === "dispenser") {
        patch.address = "";
        patch.dispenseEnabled = $("obj-dispenseEnabled")?.value === "true";
      }
      if (o.type === "image") {
        patch.interactive =
          container.querySelector('[name="image-mode"]:checked').value ===
          "active";
        if (!patch.interactive) patch.address = "";
      }
      const candidate = structuredClone(project);
      Object.assign(
        candidate.plant.find((p) => p.id === o.id),
        patch,
      );
      try {
        normalizeProject(candidate);
        const error = LadderDiagnostics.validate(candidate).find(
          (i) => i.level === "error" && /fuentes de planta/.test(i.message),
        );
        if (error) throw new Error(error.message);
      } catch (error) {
        return notify(error.message);
      }
      const saved = mutate(() => {
        for (const [key, address] of Object.entries(patch))
          if (
            /address$/i.test(key) &&
            /^%[IQM]/.test(address) &&
            !project.tablaMapeo[address]
          )
            project.tablaMapeo[address] = {
              nombre: (patch.label + " " + key).slice(0, 80),
              pin: null,
              tipo: address.startsWith("%I") ? "DI" : "DO",
              comentario: "",
            };
        const before = { ...o };
        Object.assign(o, patch);
        for (const child of project.plant.filter((p) => p.beltId === o.id)) {
          LadderPlant.transformMounted(child, before, o);
        }
        if (o.type === "cargo" && o.beltId)
          attach(
            o,
            project.plant.find((b) => b.id === o.beltId),
          );
      }, o.type === "rack" ? `Rack guardado · capacidad ${patch.slots} piezas.` : "Configuración guardada.");
      if (!saved) return;
      if ($("properties-dialog")?.open) $("properties-dialog").close();
      window.PlantAudio?.soundSuccess?.();
    };
    $("object-back").onclick = () => reorder(o, false);
    $("object-front").onclick = () => reorder(o, true);
    $("object-duplicate").onclick = duplicate;
    $("object-remove").onclick = remove;
    $("object-mapping").onclick = openMapping;
    window.VariableUI?.enhance?.();
  }
  function reorder(o, front) {
    mutate(() => {
      const ordered = project.plant
        .filter((p) => p.id !== o.id)
        .sort((a, b) => a.z - b.z);
      front ? ordered.push(o) : ordered.unshift(o);
      ordered.forEach((p, i) => (p.z = i));
    });
  }
  function remove() {
    const o = project.plant.find((o) => o.id === selection?.id);
    if (!o) return;
    multi?.set([]);
    mutate(() => {
      project.plant = project.plant.filter((p) => p.id !== o.id);
      for (const p of project.plant)
        for (const key of [
          "beltId",
          "sourceId",
          "targetId",
          "destinationId",
          "alternateId",
        ])
          if (p[key] === o.id) p[key] = null;
      selection = null;
    }, "Objeto eliminado.");
  }
  function duplicate() {
    const o = project.plant.find((o) => o.id === selection?.id);
    if (!o || project.plant.length >= MAX_PLANT_OBJECTS)
      return notify(`Límite de ${MAX_PLANT_OBJECTS} objetos alcanzado.`);
    mutate(() => {
      const copy = {
        ...o,
        id: uid(),
        x: Math.min(20000, o.x + 30),
        y: Math.min(20000, o.y + 30),
        label: o.label + " · copia",
        locked: false,
      };
      if (CATALOG[o.type].input) copy.address = allocate(o.type);
      const sensorKeys = LadderPlant.INPUT_FIELDS.filter((k) => copy[k]);
      for (const k of sensorKeys) copy[k] = "";
      project.plant.push(copy);
      for (const k of sensorKeys) copy[k] = allocate("sensor");
      if (copy.beltId)
        attach(
          copy,
          project.plant.find((b) => b.id === copy.beltId),
        );
      selection = { kind: "plant", id: copy.id };
    });
  }
  function reset() {
    model.reset(project.plant);
    motionFrom.clear();motionAt=0;
    syncDynamicObjects();
    beforeScan();
  }
  function beforeScan() {
    // A stopped PLC clears its input image; Firmata need not repeat an unchanged edge.
    if(connected&&!window.virtualInputsEnabled&&!window.mixedInputsEnabled)
      for(const[a,v]of Object.entries(window.physicalInputs))
        if(project.tablaMapeo[a]?.pin!=null&&!window.PalmBeatUI?.ownsInput(a))engine.forzarEntrada(a,v);
    if (!connected || window.virtualInputsEnabled || window.mixedInputsEnabled)
      for (const [a, v] of Object.entries(
        connected && window.mixedInputsEnabled
          ? LadderPlant.mergeInputs(
              project.plant,
              window.physicalInputs,
              model.inputs(),
            )
          : model.inputs(),
      ))
        if(!window.PalmBeatUI?.ownsInput(a))engine.forzarEntrada(a, v);
    window.SimulationInputs?.apply();
  }
  function restartClass(el, name) {
    el.classList.remove(name);void el.offsetWidth;el.classList.add(name);
    el.addEventListener('animationend',()=>el.classList.remove(name),{once:true});
  }
  // Clasifica lo ocurrido en el ciclo: saltos discretos del motor (se disuelven), aterrizajes y piezas sujetas por el brazo.
  function classify() {
    const live = new Set();
    for (const [id, a] of motionFrom) {
      const el = motionNodes.get(id);
      if (!a || !el || el.dataset.kind !== 'cargo') continue;
      const b = model.state(id);
      if (!b) continue;
      live.add(id);
      let v = visual.get(id);
      if (!v) { v = { ox: 0, oy: 0, rot: null, last: 0, hold: false, pending: null }; visual.set(id, v); }
      const step = Math.hypot(b.x - a.x, b.y - a.y);
      if (!a.transit && !b.transit && PM.isJump(step, v.last)) {
        if (step > 120) restartClass(el, 'pa-pop');
        else { v.hold = true; v.pending = { x: a.x - b.x, y: a.y - b.y }; }
      }
      v.last = step;
      if (b.beltId && !a.beltId && step < 60 && !reducedPlantMotion.matches) restartClass(el, 'pa-land');
      el.classList.toggle('is-held', Boolean(b.holder) && motionObjects.get(b.holder)?.type === 'arm');
    }
    for (const id of visual.keys()) if (!live.has(id)) visual.delete(id);
  }
  const outputRead=a=>window.PalmBeatUI?.outputValue?.(a)??engine.leerValor(a);
  function tick(dt) {
    for (const v of visual.values()) if (v.pending) { v.ox = v.pending.x; v.oy = v.pending.y; v.pending = null; v.hold = false; }
    motionFrom = new Map(model.objects.filter(o=>motionKinds.has(o.type)).map(o=>{
      const s=model.state(o.id);
      if(!s)return [o.id,null];
      const tr=s.transit||null;
      return [o.id,{x:s.x,y:s.y,rotation:s.rotation,position:s.position,beltDistance:s.beltDistance,shaftAngle:s.shaftAngle,flowDistance:s.flowDistance,doorPosition:s.doorPosition,beltId:s.beltId,holder:s.holder,transit:tr,p:tr?tr.elapsed/tr.duration:null}];
    }));
    model.tick(dt, outputRead);
    syncDynamicObjects();
    window.PracticeSupervisor?.tick(dt);
    window.LiveComic?.tick(dt);
    motionAt=performance.now();motionInterval=Math.max(1,Math.min(100,dt*1000));
    classify();
  }
  function release() {
    model.release();
    beforeScan();
  }
  function updateLive() {
    syncDynamicObjects();
    stage.classList.toggle("simulation-running", running);
    window.PlantAudio?.update(
      model.objects,
      model.states,
      model.elapsed,
      running,
    );
    for (const o of model.objects) {
      const el = stage.querySelector(`[data-object="${o.id}"]`),
        s = model.state(o.id);
      if (!el || !s) continue;
      const active = CATALOG[o.type].output
        ? (outputRead(o.address) || (o.type === "motor" && o.reverseAddress && engine.leerValor(o.reverseAddress)))
        : CATALOG[o.type].input
          ? engine.leerValor(o.address)
          : false;
      window.ArcadeUI?.updateObject(o, el, s);
      if (o.type === "game_pad")
        el.classList.toggle(
          "game-lit",
          Boolean(o.lightAddress && engine.leerValor(o.lightAddress)),
        );
      if (o.type === "game_cell") {
        const x = o.xAddress && engine.leerValor(o.xAddress),
          z = o.oAddress && engine.leerValor(o.oAddress);
        const mark = el.querySelector(".game-mark");
        mark.textContent = x && z ? "!" : x ? "×" : z ? "○" : "";
        el.classList.toggle("game-x", !!x);
        el.classList.toggle("game-o", !!z);
      }
      if (o.type === "score_display")
        el.querySelector(".score-value").textContent = String(
          engine.contadores[o.address]?.valor || 0,
        ).padStart(2, "0");
      // Fluidos (depósito, bomba, tuberías, mezcladora, detector): un pintor común con la demostración y la ayuda.
      window.PlantVisuals?.paintFluid(el, o, s, { running });
      if (
        ["elevator", "cylinder", "garage", "pallet_lift", "arm"].includes(
          o.type,
        )
      ) {
        if(window.PalmBeatUI?.mirrorsPiston(o.address)){
          el.style.setProperty("--travel-position", window.PalmBeatUI.pistonPosition(o.address));
          el.querySelector('.limit-switch.low')?.toggleAttribute('hidden',!o.lowAddress);
          el.querySelector('.limit-switch.high')?.toggleAttribute('hidden',!o.highAddress);
        }
        else if(!running||!motionAt)el.style.setProperty("--travel-position", s.position);
        el.querySelector(".actuator-fault").textContent = s.fault;
        if (o.type === "elevator") {
          el.style.setProperty("--door-pos", s.doorPosition || 0);
          const copDisp = el.querySelector(".cop-display");
          if (copDisp)
            copDisp.textContent = `P${s.floorIndicator ?? Math.round(s.position * 2)}`;
          const liftPos = el.querySelector(".lift-position");
          if (liftPos) liftPos.textContent = (s.position * 2).toFixed(1);
          [0, 1, 2].forEach((fl) => {
            const hallBtn = el.querySelector(
              `.hall-station[data-floor="${fl}"] .hall-call-btn`,
            );
            if (hallBtn)
              hallBtn.classList.toggle("called", Boolean(s.hallCalls?.[fl]));
            const carBtn = el.querySelector(`.cop-btn[data-car-btn="${fl}"]`);
            if (carBtn)
              carBtn.classList.toggle("active", Boolean(s.carCalls?.[fl]));
          });
        }
      }
      if (o.type === "motor") {
        el.style.setProperty("--motor-direction", engine.leerValor(o.reverseAddress) ? "reverse" : "normal");
        const badge = el.querySelector(".motor-temp-badge");
        if (badge) badge.textContent = `${Math.round(s.temperature || 25)}°C`;
        el.classList.toggle("is-overheated", Boolean(s.overheated));
        el.classList.toggle("is-burned", Boolean(s.burned));
        const banner = el.querySelector(".motor-burnt-banner");
        if (banner) banner.hidden = !s.burned;
      }
      if (o.type === "conveyor") {
        if(!running||!motionAt){
          el.style.setProperty('--belt-offset', ((s.beltDistance || 0) % 24) + 'px');
          el.style.setProperty('--pulley-angle', ((s.beltDistance || 0) / Math.max(1,o.height*.1935) * 180 / Math.PI) + 'deg');
        }
        el.classList.toggle("is-jammed", Boolean(s.jammed));
        const jam = el.querySelector(".belt-jam-badge");
        if (jam) jam.hidden = !s.jammed;
      }
      if (o.type === "diverter") {
        const wasActive = el.dataset.wasActive === "true";
        if (wasActive !== Boolean(active) && running) {
          window.PlantAudio?.soundPiston?.();
          el.dataset.wasActive = String(Boolean(active));
        }
        el.classList.toggle("is-jammed", Boolean(s.jammed));
        const jam = el.querySelector(".jam-warning");
        if (jam) jam.hidden = !s.jammed;
        const badge = el.querySelector(".diverter-route-badge");
        if (badge)
          badge.textContent = active ? "VÍA B (DESVÍO)" : "VÍA A (DIRECTO)";
      }
      if (o.type === "chute") {
        const badge = el.querySelector(".chute-counter-badge");
        if (badge) badge.textContent = `${s.discarded || 0} desc.`;
      }
      if (o.type === "color_sensor") {
        const detected=window.PalmBeatUI?.ownsInput(o.address)||connected&&project.tablaMapeo[o.address]?.pin!=null
          ?active:Boolean(s.detectedColor);
        const lbl = el.querySelector(".detection-label");
        if (lbl) lbl.textContent = detected ? "DETECTADO" : "";
        el.classList.toggle("is-detecting", detected);
      }
      if (o.type === "dispenser") {
        el.classList.toggle("dispensing", (s.dispenseTimer || 0) > 0);
        el.classList.toggle("mouth-blocked", Boolean(s.blocked));
        const statusTxt = el.querySelector(".gate-status-text");
        if (statusTxt) {
          statusTxt.textContent = s.blocked ? "ESPERANDO DESPEJE" : "LISTO";
        }
      }
      if (o.type === "rack") {
        const count = el.querySelector(".rack-count");
        if (count)
          count.textContent = `${s.stored?.length || 0} / ${o.slots || 6}`;
        const isFull = (s.stored?.length || 0) >= (o.slots || 6);
        el.classList.toggle("rack-full", isFull);
        const indicator=el.querySelector('.rack-full-indicator');
        if(indicator){indicator.textContent=isFull?'LLENO':'LIBRE';indicator.title=isFull?'Rack lleno':'Capacidad disponible';}
        el.querySelectorAll(".rack-cell").forEach((cell, idx) => {
          cell.classList.toggle("filled", idx < (s.stored?.length || 0));
        });
      }
      if (o.type === "arm") {
        if(!running||!motionAt)el.style.setProperty(
          "--arm-angle",
          (s.position - 0.5) * o.angle + "deg",
        );
        el.classList.toggle(
          "gripping",
          !!o.gripAddress && engine.leerValor(o.gripAddress),
        );
      }
      el.classList.toggle("has-flow", running && s.flow > 0);
      el.style.setProperty('--shaft-angle',(s.shaftAngle||0)+'deg');
      el.style.setProperty('--flow-offset',-(s.flowDistance||0));
      el.style.setProperty('--feed-phase',Math.min(1,(s.dispenseTimer||0)*4));
      if (o.type === "image") {
        const on =
          running && o.interactive && Boolean(engine.leerValor(o.address));
        if (on && ["rotate", "both"].includes(o.imageEffect))
          s.imageAngle =
            ((s.imageAngle || 0) +
              (model.elapsed - (s.imageTime || model.elapsed)) * o.speed) %
            360;
        s.imageTime = model.elapsed;
        el.querySelector(".scene-graphic").style.transform =
          `rotate(${s.imageAngle || 0}deg)`;
        el.classList.toggle(
          "image-lit",
          on && ["glow", "both"].includes(o.imageEffect),
        );
      }
      // Estado común a editor, demostraciones y ayudas (activo, palanca del selector, luces de torreta/semáforo, sirena, rotor, piloto).
      // Con una placa conectada y sin entradas virtuales, el pulsador se pinta según la señal real que llega de la placa.
      PlantVisuals.paintSignals(el, o, s, outputRead, {
        running,
        pressed:
          ((window.RecreationGames?.isEngine(project) && window.RecreationGames.buttons(project).includes(o.address)) || connected && !window.virtualInputsEnabled) && ["button_no", "button_nc", "game_pad", "game_cell"].includes(o.type)
            ? o.type === "button_nc" ? !active : active
            : s.pressed,
      });
      const breaker = el.querySelector(".breaker-lever b");
      if (breaker)
        breaker.textContent = s.tripped
          ? "TRIP"
          : active
            ? "I · ON"
            : "O · OFF";
      if (o.type === "cargo" && !gestureActive && (!running || !motionAt)) {
        el.style.left = s.x + "px";
        el.style.top = s.y + "px";
        el.style.transform = `rotate(${s.rotation}deg)`;
      }
      if (o.type === "conveyor") {
        el.style.setProperty(
          "--belt-duration",
          `${Math.max(0.08, 24 / Math.max(1, Math.abs(o.speed)))}s`,
        );
        el.style.setProperty(
          "--belt-direction",
          o.speed < 0 ? "reverse" : "normal",
        );
      }
    }
    PlantVisuals.paintFlows(stage, (id) => model.state(id), running);
    const selected = project.plant.find((o) => o.id === selection?.id);
    if (selected && $("inspector-live"))
      $("inspector-live").textContent = outputRead(selected.address)
        ? "1"
        : "0";
    const secs = Math.floor(model.elapsed);
    $("scene-time").textContent =
      `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")} · ${running ? "en ejecución" : "detenido"}`;
    $("scene-mode-label").textContent = running
      ? "SIMULACIÓN EN VIVO"
      : editMode === "edit"
        ? "EDICIÓN DE PLANTA"
        : "MANDOS DISPONIBLES";
  }
  function mode(value) {
    value = running ? "operate" : "edit";
    editMode = value;
    stage.dataset.mode = value;
    $("plant-edit").classList.toggle("active", value === "edit");
    $("plant-operate").classList.toggle("active", value === "operate");
    $("scene-guide-text").textContent =
      value === "edit"
        ? "Arrastra, redimensiona y organiza. Ctrl + rueda para zoom."
        : "Pulsa Marcha. Los mandos actúan sobre las entradas del programa.";
    updateLive();
  }
  function resizeWorld() {
    worldMinimum = {
      width: project.workspace?.plantWidth || 1200,
      height: project.workspace?.plantHeight || 720,
    };
    const boxes = project.plant.map(LadderPlant.bounds);
    const width = Math.max(
        worldMinimum.width,
        ...boxes.map((o) => o.x + o.width + 100),
      ),
      height = Math.max(
        worldMinimum.height,
        ...boxes.map((o) => o.y + o.height + 100),
      );
    world.width = width;
    world.height = height;
    stage.style.width = width + "px";
    stage.style.height = height + "px";
    stage.style.transform = `scale(${zoom})`;
    $("scene-sizer").style.width = width * zoom + "px";
    $("scene-sizer").style.height = height * zoom + "px";
  }
  let autoFit = true;
  const phone = () => document.documentElement.classList.contains("is-mobile");
  function setZoom(value, automatic = false) {
    autoFit = automatic;
    zoom = Math.max(phone() ? 0.15 : 0.25, Math.min(2, value));
    resizeWorld();
    const select = $("plant-zoom");
    let option = [...select.options].find((o) => Number(o.value) === zoom);
    if (!option) {
      option = new Option(`${Math.round(zoom * 100)}%`, String(zoom));
      select.add(option);
    }
    select.value = String(zoom);
  }
  // En el teléfono «Ajustar» encuadra los EQUIPOS (no todo el lienzo vacío): los mandos quedan lo más grandes posible.
  function fitContent() {
    const boxes = project.plant.map(LadderPlant.bounds), pad = 24;
    const x0 = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad), y0 = Math.max(0, Math.min(...boxes.map((b) => b.y)) - pad);
    const x1 = Math.max(...boxes.map((b) => b.x + b.width)) + pad, y1 = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
    setZoom(Math.min(1.4, (viewport.clientWidth - 8) / (x1 - x0), (viewport.clientHeight - 8) / (y1 - y0)), true);
    viewport.scrollLeft = x0 * zoom;
    viewport.scrollTop = y0 * zoom;
  }
  function fit() {
    resizeWorld();
    if (phone() && project.plant.length && viewport.clientWidth) return fitContent();
    setZoom(
      Math.max(
        0.25,
        Math.min(
          1,
          (viewport.clientWidth - 36) / world.width,
          (viewport.clientHeight - 30) / world.height,
        ),
      ),
      true,
    );
    viewport.scrollLeft = 0;
    viewport.scrollTop = 0;
  }
  async function demo(kind = "transport") {
    if (running) return notify("Vuelve a Editar para cambiar de escenario.");
    if (typeof kind !== "string") kind = "transport";
    archive();
    await disconnectHardware();
    project =
      kind === "transport"
        ? makeProject("Línea de transporte", "uno", true)
        : LadderScenes.make(kind);
    selection = null;
    selectedRung = project.rungs[0]?.id;
    history = [];
    future = [];
    fileHandle = null;
    changed("Escenario listo. Pulsa Simular y usa los mandos del proceso.");
    setView("plant");
    mode("operate");
    requestAnimationFrame(fit);
  }
  async function readImage(file, point) {
    if (!file || running) return;
    const owner = project;
    let image;
    try {
      image = await readProjectImage(file);
    } catch (error) {
      return notify(error.message);
    }
    if (owner !== project || running) return notify("Importación cancelada: cambió el proyecto o comenzó la simulación.");
    if (project.plant.length >= MAX_PLANT_OBJECTS)
      return notify(`El escenario admite hasta ${MAX_PLANT_OBJECTS} objetos.`);
    add("image", point, image.data);
    const o = project.plant.find((o) => o.id === selection?.id);
    if (!o || o.type !== "image") return;
    o.height = Math.max(
      28,
      Math.min(
        900,
        Math.round((o.width * image.height) / image.width),
      ),
    );
    changed();
  }
  stage.ondragover = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    stage.classList.add("drop-ready");
  };
  stage.ondragleave = (e) => {
    if (!stage.contains(e.relatedTarget)) stage.classList.remove("drop-ready");
  };
  stage.ondrop = (e) => {
    e.preventDefault();
    if (running) return;
    stage.classList.remove("drop-ready");
    const point = position(e);
    if (e.dataTransfer.files.length) {
      void readImage(e.dataTransfer.files[0], point).catch(() =>
        notify("No se pudo cargar la imagen."),
      );
      return;
    }
    const type = e.dataTransfer.getData("application/plant-component");
    if (Object.hasOwn(CATALOG, type)) add(type, point);
  };
  viewport.onpointerdown = (e) => {
    if (e.target.closest("[data-object],button,input,select") || e.button !== 0)
      return;
    const startX = e.clientX,
      startY = e.clientY,
      left = viewport.scrollLeft,
      top = viewport.scrollTop;
    viewport.setPointerCapture(e.pointerId);
    viewport.onpointermove = (p) => {
      viewport.scrollLeft = left - p.clientX + startX;
      viewport.scrollTop = top - p.clientY + startY;
    };
    viewport.onpointerup = () => (viewport.onpointermove = null);
    viewport.onpointercancel = () => (viewport.onpointermove = null);
  };
  viewport.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1));
      }
    },
    { passive: false },
  );
  $("plant-edit").onclick = () => mode("edit");
  $("plant-operate").onclick = () => mode("operate");
  $("plant-reset").onclick = () => {
    stop();
    reset();
    render();
    notify("Posiciones y mandos restablecidos.");
  };
  $("plant-fit").onclick = fit;
  $("plant-zoom").onchange = (e) => setZoom(Number(e.target.value));
  $("plant-zoom-out").onclick = () => setZoom(zoom - 0.1);
  $("plant-zoom-in").onclick = () => setZoom(zoom + 0.1);
  $("plant-grid").onchange = (e) =>
    stage.classList.toggle("no-grid", !e.target.checked);
  $("plant-image-add").onclick = () => add("image");
  $("plant-image-file").onchange = (e) => {
    void readImage(e.target.files[0], pendingImagePosition).catch(() =>
      notify("No se pudo cargar la imagen."),
    );
    e.target.value = "";
    pendingImagePosition = null;
  };
  $("load-demo").onclick = () => demo($("preset-select").value);
  $("library-plant-tab").onclick = () => {
    library("plant");
    if(!window.RecreationGames?.isEngine(project))setView("plant");
  };
  $("library-ladder-tab").onclick = () => {
    library("ladder");
    if(!window.RecreationGames?.isEngine(project))setView("ladder");
  };
  $("component-search").oninput = () => library();
  $("component-search").onkeyup = () => library();
  $("component-search").onchange = () => library();
  function zoomLadder(delta) {
    ladderZoom = Math.max(0.5, Math.min(1.5, ladderZoom + delta));
    $("rungs-container").style.zoom = ladderZoom;
    $("ladder-zoom-label").textContent = Math.round(ladderZoom * 100) + "%";
  }
  $("ladder-zoom-out").onclick = () => zoomLadder(-0.1);
  $("ladder-zoom-in").onclick = () => zoomLadder(0.1);
  document.addEventListener("keydown", (e) => {
    if (
      e.target.matches("input,select,textarea") ||
      document.querySelector("dialog[open]")
    )
      return;
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === "c" &&
      selection?.kind === "plant"
    ) {
      sceneClipboard = structuredClone(
        project.plant.find((o) => o.id === selection.id),
      );
      window.codegoClipboardTarget = "plant";
    }
    if ((e.key === "r" || e.key === "R") && !e.ctrlKey && !e.metaKey && selection?.kind === "plant") {
      const targetObj = project.plant.find((o) => o.id === selection.id);
      if (targetObj && editMode === "edit" && !targetObj.locked) {
        e.preventDefault();
        rotateObject(targetObj, e.shiftKey ? -90 : 90);
        return;
      }
    }
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === "v" &&
      sceneClipboard &&
      window.codegoClipboardTarget === "plant"
    ) {
      e.preventDefault();
      if (project.plant.length >= MAX_PLANT_OBJECTS)
        return notify(`Límite de ${MAX_PLANT_OBJECTS} objetos alcanzado.`);
      mutate(() => {
        const o = {
          ...sceneClipboard,
          id: uid(),
          x: Math.min(20000, sceneClipboard.x + 30),
          y: Math.min(20000, sceneClipboard.y + 30),
        };
        if (CATALOG[o.type].input) o.address = allocate(o.type);
        for (const key of ["beltId", "sourceId", "targetId", "destinationId", "alternateId"])
          if (o[key] && !project.plant.some(p => p.id === o[key])) o[key] = null;
        const sensorKeys = LadderPlant.INPUT_FIELDS.filter((key) => o[key]);
        for (const key of sensorKeys) o[key] = "";
        project.plant.push(o);
        for (const key of sensorKeys) o[key] = allocate("sensor");
        selection = { kind: "plant", id: o.id };
      });
    }
  });
  // Sesión de arrastre con imán: una sola pieza; la atracción acerca la pieza a su acople y la repulsión la aparta de los puertos que no encajan.
  let magnet = null;
  function syncDrag() {
    moveMounted();
    for (const o of project.plant) {
      const el = stage.querySelector(`[data-object="${o.id}"]`);
      if (el) {
        el.style.left = o.x + "px";
        el.style.top = o.y + "px";
        if (o.type !== "cargo" || o.beltId) el.style.transform = `rotate(${o.rotation}deg)`;
      }
    }
    resizeWorld();
    renderPipes();
  }
  function startMagnet(o) {
    if (!o || o.locked) return null;
    window.PlantAudio?.wake?.();
    markOffers(o);
    return { o, initialRotation: o.rotation, gaps: linkGaps(o), visual: { x: o.x, y: o.y }, goal: { x: o.x, y: o.y }, raf: 0, snap: null, repel: null };
  }
  function magnetStep(m) {
    m.raf = 0;
    m.visual.x += (m.goal.x - m.visual.x) * 0.32;
    m.visual.y += (m.goal.y - m.visual.y) * 0.32;
    if (Math.hypot(m.goal.x - m.visual.x, m.goal.y - m.visual.y) < 0.4) m.visual = { x: m.goal.x, y: m.goal.y };
    m.o.x = m.visual.x;
    m.o.y = m.visual.y;
    syncDrag();
    if (m.visual.x !== m.goal.x || m.visual.y !== m.goal.y) m.raf = requestAnimationFrame(() => magnetStep(m));
  }
  function magnetMove(m) {
    const o = m.o, rawX = o.x, rawY = o.y, el = stage.querySelector(`[data-object="${o.id}"]`);
    const probe = LadderPlant.magneticProbe(o, rawX, rawY, project.plant, { attract: m.snap ? 112 : 80 });
    stage.querySelectorAll(".port-repel,.is-magnet-snapped,.is-docked").forEach((n) => n.classList.remove("port-repel", "is-magnet-snapped", "is-docked"));
    el?.classList.toggle("is-attracted", Boolean(probe.snap));
    el?.classList.toggle("is-repelled", Boolean(probe.repel));
    let pull = false;
    if (probe.snap) {
      const next = probe.snap;
      if (!m.snap || m.snap.target.id !== next.target.id || m.snap.toPort !== next.toPort) sound("soundAttract");
      m.snap = next;
      m.repel = null;
      o.rotation = next.rotation;
      m.goal = { x: next.x, y: next.y };
      pull = true;
      portEl(o.id, next.fromPort)?.classList.add("is-magnet-snapped");
      portEl(next.target.id, next.toPort)?.classList.add("is-docked");
      showMagneticHUD(o, { mode: "ok", title: `Se acopla: ${o.label} con ${next.target.label}`, detail: `${describeLink(o, next)} Suelta para conectar.` });
    } else if (probe.repel) {
      const r = probe.repel;
      if (!m.repel || m.repel.target.id !== r.target.id || m.repel.toPort !== r.toPort) sound("soundRepel");
      m.snap = null;
      m.repel = r;
      o.rotation = m.initialRotation;
      const push = Math.max(0, 62 - r.dist);
      m.goal = { x: Math.max(0, rawX + r.push.x * push), y: Math.max(0, rawY + r.push.y * push) };
      pull = true;
      portEl(o.id, r.fromPort)?.classList.add("port-repel");
      portEl(r.target.id, r.toPort)?.classList.add("port-repel");
      showMagneticHUD(o, { mode: "refuse", title: "No se pueden conectar", detail: r.reason });
    } else {
      m.snap = null;
      m.repel = null;
      o.rotation = m.initialRotation;
      m.goal = { x: rawX, y: rawY };
      hideMagneticHUD();
    }
    if (pull) {
      o.x = m.visual.x;
      o.y = m.visual.y;
      if (!m.raf) m.raf = requestAnimationFrame(() => magnetStep(m));
    } else {
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      m.visual = { x: rawX, y: rawY };
    }
  }
  // Suelta: aplica el acople, o deja la pieza fuera de los puertos que la rechazan, y despega los enlaces que quedaron estirados.
  function finishMagnet(m) {
    cancelAnimationFrame(m.raf);
    m.raf = 0;
    hideMagneticHUD();
    clearOffers();
    const o = m.o;
    stage.querySelector(`[data-object="${o.id}"]`)?.classList.remove("is-attracted", "is-repelled");
    let done = null;
    if (m.snap) {
      done = m.snap;
      applySnap(o, done, m.initialRotation, false);
      notify(done.label);
    } else if (m.repel) {
      o.x = m.goal.x;
      o.y = m.goal.y;
      notify(m.repel.reason);
    } else {
      o.x = m.goal.x;
      o.y = m.goal.y;
      const candidate = findMagneticSnap(o, o.x, o.y);
      if (candidate) {
        done = candidate;
        applySnap(o, candidate, o.rotation, false);
        notify(candidate.label);
      }
    }
    breakStretchedLinks(o, m.gaps);
    return done;
  }
  let mountedMoves = [];
  function moveMounted() {
    for (const { child, before, belt } of mountedMoves) {
      const current = project.plant.find(o => o.id === belt.id);
      if (!current || !project.plant.includes(child)) continue;
      Object.assign(child, { x: before.x, y: before.y });
      LadderPlant.transformMounted(child, belt, current);
    }
  }
  multi = new CanvasSelection(stage, {
    selector: "[data-object]",
    open: (o) => {
      selection = { kind: "plant", id: o.id };
      window.workbench?.openProperties();
    },
    id: (el) => el.dataset.object,
    items: () => project.plant,
    zoom: () => zoom,
    viewport,
    enabled: () => !running && editMode === "edit",
    bounds: LadderPlant.bounds,
    step: () => ($("plant-snap").checked ? 10 : 1),
    begin: () => {
      gestureActive = true;
      const selected = new Set(multi.get());
      magnet = selected.size === 1 ? startMagnet(project.plant.find((o) => o.id === [...selected][0])) : null;
      mountedMoves = project.plant.filter(c => c.beltId && selected.has(c.beltId) && !selected.has(c.id))
        .map(child => ({ child, before: { ...child }, belt: { ...project.plant.find(o => o.id === child.beltId) } }));
      if (
        [...multi.ids].some(
          (id) => project.plant.find((o) => o.id === id)?.type === "cargo",
        )
      )
        stage
          .querySelectorAll('[data-kind="conveyor"]')
          .forEach((el) => el.classList.add("drop-compatible"));
      checkpoint();
    },
    moving: () => {
      if (magnet) magnetMove(magnet);
      syncDrag();
    },
    commit: () => {
      gestureActive = false;
      let docked = null, moved = null;
      if (magnet) {
        moved = magnet.o;
        docked = finishMagnet(magnet);
        magnet = null;
      } else
        for (const id of multi.get()) {
          const o = project.plant.find((p) => p.id === id);
          if (o) autoSnap(o);
        }
      moveMounted();
      mountedMoves = [];
      for (const o of project.plant.filter((o) => o.type === "cargo"))
        placeCargo(o);
      changed();
      if (docked) requestAnimationFrame(() => celebrate(moved, docked));
    },
    rotate: (ids, delta) => {
      rotateObjects(project.plant.filter(o => ids.has(o.id)), delta);
    },
    selected: (ids) => {
      selection = ids.length ? { kind: "plant", id: ids[0] } : null;
      stage.querySelectorAll("[data-object]").forEach((el) => {
        el.classList.toggle("selected", ids.includes(el.dataset.object));
      });
      renderInspector();
    },
    remove: (ids) =>
      mutate(() => {
        project.plant = project.plant.filter((o) => !ids.has(o.id));
        for (const o of project.plant)
          for (const key of [
            "beltId",
            "sourceId",
            "targetId",
            "destinationId",
            "alternateId",
          ])
            if (ids.has(o[key])) o[key] = null;
        selection = null;
      }, "Selección eliminada."),
  });
  const areaButton = document.createElement("button");
  areaButton.textContent = "Área +";
  areaButton.title = "Ampliar la planta 600 px en ambas direcciones";
  areaButton.onclick = () =>
    mutate(() => {
      project.workspace ||= {};
      project.workspace.plantWidth = Math.min(20000, world.width + 600);
      project.workspace.plantHeight = Math.min(20000, world.height + 600);
    }, "Área de planta ampliada.");
  document.querySelector(".plant-toolbar").append(areaButton);
  // Zoom alrededor de un punto de la pantalla (los dedos de un gesto de pellizco): la planta bajo ellos no se mueve.
  function zoomAt(value, clientX, clientY) {
    const box = viewport.getBoundingClientRect(), before = zoom;
    const wx = (viewport.scrollLeft + clientX - box.left) / before, wy = (viewport.scrollTop + clientY - box.top) / before;
    setZoom(value);
    viewport.scrollLeft = wx * zoom - (clientX - box.left);
    viewport.scrollTop = wy * zoom - (clientY - box.top);
  }
  window.plantEditor = {
    zoomAt,
    zoomValue: () => zoom,
    selection: multi,
    render,
    inspect,
    demo,
    fit,
    reset,
    release,
    beforeScan,
    inputValues:()=>({...model.inputs()}),
    tick,
    updateLive,
    mode,
    library,
    remove,
    duplicate,
    controlAddress: (address, pressed) => {
      const controls = project.plant.filter(
        (o) =>
          o.address === address &&
          [
            "button_no",
            "button_nc",
            "game_pad",
            "game_cell",
            "switch",
            "breaker",
            "emergency",
          ].includes(o.type),
      );
      for (const o of controls) {
        if (
          ["button_no", "button_nc", "game_pad", "game_cell"].includes(o.type)
        )
          model.interact(o.id, pressed ? "press" : "release");
        else if (pressed) model.interact(o.id, "toggle");
      }
      beforeScan();
      updateLive();
      return controls.length > 0;
    },
    state: (id) => model.state(id),
    // Objetos vivos del motor: incluye las cajas que sueltan las tolvas durante la simulación (no están en el proyecto).
    objects: () => model.objects,
    snapshot: () => ({
      elapsed: model.elapsed,
      objects: Object.fromEntries(model.states),
    }),
  };
  reset();
  library();
  render();
  renderInspector();
  setView("plant");
  let resizeFrame;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    if (autoFit && viewport.clientWidth && viewport.clientHeight)
      resizeFrame = requestAnimationFrame(fit);
  }).observe(viewport);
  requestAnimationFrame(fit);
  // Interpolate only presentation between completed scans. No extrapolation,
  // timers, inputs or hardware writes in this loop. Editing always uses exact geometry.
  function paintMotion(now) {
    const frameDt=Math.min(64,Math.max(0,now-lastFrame));lastFrame=now;
    if(running&&!gestureActive&&!document.hidden&&motionAt){
      const reduced=reducedPlantMotion.matches,t=reduced?1:Math.min(1,Math.max(0,(now-motionAt)/motionInterval));
      for(const [id,a] of motionFrom){
        const b=model.state(id),el=motionNodes.get(id);if(!a||!b||!el)continue;
        const kind=el.dataset.kind;
        if(kind!=='cargo'){
          const o=motionObjects.get(id);if(!o)continue;
          if(a.position!=null&&b.position!=null){
            const position=PM.lerp(a.position,b.position,t);
            if(kind==='conveyor'){
              const distance=PM.lerp(a.beltDistance,b.beltDistance,t);
              el.style.setProperty('--belt-offset',(distance%24)+'px');
              el.style.setProperty('--pulley-angle',(distance/Math.max(1,o.height*.1935)*180/Math.PI)+'deg');
            }else if(kind==='arm')el.style.setProperty('--arm-angle',((position-.5)*o.angle)+'deg');
            else el.style.setProperty('--travel-position',window.PalmBeatUI?.pistonPosition(o.address)??position);
          }
          if(a.shaftAngle!=null&&b.shaftAngle!=null)el.style.setProperty('--shaft-angle',PM.angleLerp(a.shaftAngle,b.shaftAngle,t)+'deg');
          if(a.flowDistance!=null&&b.flowDistance!=null)el.style.setProperty('--flow-offset',-PM.angleLerp(a.flowDistance,b.flowDistance,t,120));
          if(a.doorPosition!=null&&b.doorPosition!=null)el.style.setProperty('--door-pos',PM.lerp(a.doorPosition,b.doorPosition,t));
          continue;
        }
        // Piezas: trayectoria suavizada en transferencias; el resto, interpolación entre ciclos.
        const v=visual.get(id);let x,y,rotation;
        if(!reduced&&(a.transit||b.transit)){
          const tr=b.transit||a.transit,p=PM.lerp(a.transit?a.p:0,b.transit?b.transit.elapsed/b.transit.duration:1,t);
          let path=pathCache.get(tr);if(!path){path=PM.buildPath(tr.points);pathCache.set(tr,path);}
          const pose=PM.transitPose(tr.points,p,{path,settle:motionObjects.get(tr.holder)?.type==='rack'});
          x=pose.x;y=pose.y;rotation=pose.rotation;
        }else{
          // Explicit loop/restart discontinuities are not trajectories across the whole scene.
          const u=v?.hold&&!reduced?0:Math.hypot(b.x-a.x,b.y-a.y)>120?1:t;
          x=a.x+(b.x-a.x)*u;y=a.y+(b.y-a.y)*u;
          rotation=a.rotation+(((b.rotation-a.rotation+540)%360)-180)*u;
        }
        if(v&&!reduced){
          v.ox=PM.decay(v.ox,frameDt);v.oy=PM.decay(v.oy,frameDt);x+=v.ox;y+=v.oy;
          v.rot=v.rot==null?rotation:v.rot+(PM.unwrap(v.rot,rotation)-v.rot)*(1-Math.exp(-frameDt/70));rotation=v.rot;
        }
        el.style.left='0px';el.style.top='0px';
        el.style.transform=`translate(${x}px,${y}px) rotate(${rotation}deg)`;
      }
    }
    requestAnimationFrame(paintMotion);
  }
  requestAnimationFrame(paintMotion);
})();
