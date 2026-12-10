(() => {
  const held = new Map();
  const editOnly =
    '#new-project,#open-project,#undo,#redo,#project-name,#add-rung,.ladder-tools button:not(#ladder-zoom-in):not(#ladder-zoom-out):not(#ladder-fit):not(#validate-program),#plant-image-add,#plant-image-file,#plant-reset,#load-demo,#preset-select,#plant-background,#clear-background,label[for="plant-background"],#plant-grid,#plant-snap,.plant-library-item,.palette-item,#apply-mapping,#show-board,#input-source,#hardware-dialog input,#hardware-dialog select,#open-arduino,#hardware-mapping,#element-form,#scene-props,#inspector-content button,#inspector-content input,#inspector-content select';
  function lock() {
    for (const node of document.querySelectorAll(editOnly))
      node.disabled = running;
    if (running)
      for (const d of document.querySelectorAll(
        "dialog[open]:not(#palm-beat):not(#topo):not(#hardware-dialog)",
      ))
        d.close();
    window.ladderStudio?.cancel();
    plantEditor.mode(running ? "operate" : "edit");
    if (!running) {
      held.clear();
      plantEditor.release();
    }
    $("plant-edit").hidden = true;
    $("plant-operate").hidden = true;
    $("scene-mode-label").textContent = running
      ? "SIMULACIÓN · controles activos"
      : "EDICIÓN · arrastra para organizar";
  }
  window.addEventListener("simulation-mode", lock);
  document.addEventListener(
    "click",
    (e) => {
      if (running && e.target.closest(editOnly)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        notify("Vuelve a Editar para modificar el proyecto.");
      }
    },
    true,
  );
  function press(address, down, nc = false) {
    if (!running || !address.startsWith("%I")) return;
    if (connected && !window.virtualInputsEnabled && !window.mixedInputsEnabled)
      return notify(
        "La fuente de entradas está en Placa. Selecciona Planta → salidas físicas en Opciones para usar los mandos de pantalla.",
      );
    const controlled = plantEditor.controlAddress(address, down);
    if (!controlled) {
      const sensor = project.plant.some(
        (o) =>
          o.address === address ||
          LadderPlant.INPUT_FIELDS.some((k) => o[k] === address),
      );
      if (sensor)
        return notify(
          "Esta entrada pertenece a un sensor del proceso. Actúa sobre el proceso para cambiarla.",
        );
      if (down)
        held.set(address, { value: true, rest: engine.leerValor(address) });
      else {
        const v = held.get(address);
        held.delete(address);
        if (v) engine.forzarEntrada(address, v.rest);
      }
    }
    window.SimulationInputs.apply();
    updateLive();
  }
  window.SimulationInputs = {
    press,
    apply: () => {
      for (const [a, s] of held) engine.forzarEntrada(a, s.value);
    },
  };
  const latched=new Set(),keyboardHeld=new Map();let latchMode=false;
  const latchButton=document.createElement('button');latchButton.id='sim-hold-buttons';
  latchButton.textContent='Multimando';latchButton.setAttribute('aria-pressed','false');
  latchButton.title='Simulación: fija varios pulsadores para probarlos juntos. Pulsa de nuevo para soltarlos.';
  document.querySelector('#plant-reset').after(latchButton);
  function clearManual(){for(const a of new Set([...latched,...keyboardHeld.values()]))press(a,false);latched.clear();keyboardHeld.clear();latchMode=false;latchButton.setAttribute('aria-pressed','false');latchButton.textContent='Multimando';}
  Object.defineProperty(window.SimulationInputs,'latchMode',{get:()=>latchMode});
  window.SimulationInputs.toggleLatch=address=>{if(!running)return;if(latched.has(address)){latched.delete(address);press(address,false);}else{latched.add(address);press(address,true);}latchButton.textContent=latched.size?`Soltar ${latched.size}`:'Multimando';};
  latchButton.onclick=()=>{if(!running)return notify('Pulsa Simular para probar los mandos.');if(latchMode){clearManual();latchButton.textContent='Multimando';}else{latchMode=true;latchButton.setAttribute('aria-pressed','true');notify('Pulsa varios mandos para mantenerlos juntos. Vuelve a este botón para soltarlos.');}};
  window.addEventListener('simulation-mode',()=>{if(!running)clearManual();latchButton.disabled=!running;});
  const manualKeys=()=>project.plant.filter(o=>['button_no','button_nc'].includes(o.type)&&o.address).slice(0,9);
  document.addEventListener('keydown',e=>{
    if(!running||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||document.querySelector('dialog[open]:not([data-docked=true])')||document.querySelector('#palm-beat[open]:not([data-docked=true])')||document.querySelector('#topo[open]:not([data-docked=true])')||e.target.closest?.('#palm-beat')||e.target.closest?.('#topo'))return;
    const index=Number(e.key)-1,button=manualKeys()[index];if(!button)return;
    e.preventDefault();keyboardHeld.set(e.code,button.address);press(button.address,true);
  });
  document.addEventListener('keyup',e=>{const a=keyboardHeld.get(e.code);if(a){keyboardHeld.delete(e.code);if(!latched.has(a))press(a,false);}});
  window.addEventListener('blur',()=>{clearManual();plantEditor.release();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearManual();plantEditor.release();}});
  latchButton.disabled=!running;
  const host = $("rungs-container");
  function node(event) {
    const el = event.target.closest("[data-node]");
    return (
      el && project.rungs[0]?.elementos.find((n) => n.id === el.dataset.node)
    );
  }
  host.addEventListener("pointerdown", (e) => {
    if (!running) return;
    const n = node(e);
    if (!n || !isContact(n.tipo)) return;
    e.preventDefault();
    const el = e.target.closest("[data-node]");
    el.setPointerCapture(e.pointerId);
    press(n.direccion, true, n.tipo === "contacto_nc");
    const release = () => {
      press(n.direccion, false, n.tipo === "contacto_nc");
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointercancel", release);
      el.removeEventListener("lostpointercapture", release);
    };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
  });
  host.addEventListener("keydown", (e) => {
    if (running && [" ", "Enter"].includes(e.key) && !e.repeat) {
      const n = node(e);
      if (n) {
        e.preventDefault();
        press(n.direccion, true, n.tipo === "contacto_nc");
      }
    }
  });
  host.addEventListener("keyup", (e) => {
    if (running && [" ", "Enter"].includes(e.key)) {
      const n = node(e);
      if (n) {
        e.preventDefault();
        press(n.direccion, false, n.tipo === "contacto_nc");
      }
    }
  });
  window.addEventListener("blur", () => {
    for (const [a, v] of held) engine.forzarEntrada(a, v.rest);
    held.clear();
  });
  lock();
})();
