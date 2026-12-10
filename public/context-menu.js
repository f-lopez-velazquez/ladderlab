/* Menú contextual de CodeGO Industrial. Sustituye el menú genérico del navegador
   por acciones que dependen del lugar: Ladder, planta, prácticas, enlaces o texto. */
(function (root) {
  "use strict";

  const menu = document.createElement("div");
  menu.className = "codego-context-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Acciones disponibles");
  menu.setAttribute("popover", "manual");
  menu.hidden = true;
  document.body.append(menu);

  let origin = null;
  const icon = (name) => root.ico ? root.ico(name) : "";
  const findInPath = (path, selector) => {
    for (const node of path) {
      if (!(node instanceof Element)) continue;
      if (node.matches(selector)) return node;
      const match = node.closest?.(selector);
      if (match) return match;
    }
    return null;
  };
  const click = (element) => {
    if (!element || element.disabled) return;
    element.click();
  };
  const shortcut = (key, options = {}) => document.dispatchEvent(new KeyboardEvent("keydown", {
    key, bubbles: true, cancelable: true, ...options,
  }));
  const setLadderSelection = (id) => root.ladderStudio?.selection?.set?.([id]);
  const setPlantSelection = (id) => root.plantEditor?.selection?.set?.([id]);
  const textual = (element) => element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLInputElement && !["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"].includes(element.type)) ||
    element?.isContentEditable;

  function heading(label, tone = "") {
    return { kind: "heading", label, tone };
  }
  function separator() {
    return { kind: "separator" };
  }
  function action(label, iconName, run, options = {}) {
    return { kind: "action", label, iconName, run, ...options };
  }
  function clipboardWrite(value) {
    return navigator.clipboard?.writeText?.(value).catch(() => undefined);
  }
  async function editText(command, target) {
    target.focus({ preventScroll: true });
    if (command === "select") {
      if (target.select) target.select();
      else document.execCommand("selectAll");
      return;
    }
    if (target.isContentEditable) {
      if (command === "paste") {
        const text = await navigator.clipboard?.readText?.();
        if (text != null) document.execCommand("insertText", false, text);
      } else document.execCommand(command);
      return;
    }
    const start = target.selectionStart ?? 0;
    const end = target.selectionEnd ?? start;
    if (command === "copy" || command === "cut") {
      await clipboardWrite(target.value.slice(start, end));
      if (command === "cut" && start !== end) {
        target.setRangeText("", start, end, "end");
        target.dispatchEvent(new Event("input", { bubbles: true }));
      }
    } else if (command === "paste") {
      const text = await navigator.clipboard?.readText?.();
      if (text != null) {
        target.setRangeText(text, start, end, "end");
        target.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  }

  function actionsFor(event) {
    const path = event.composedPath();
    const target = path.find((node) => node instanceof Element) || event.target;
    const input = findInPath(path, "input, textarea, [contenteditable='true']");
    if (textual(input)) return [
      heading("Editar texto"),
      action("Copiar", "copy", () => editText("copy", input), { shortcut: "Ctrl C" }),
      action("Cortar", "pencil", () => editText("cut", input), { shortcut: "Ctrl X" }),
      action("Pegar", "doc", () => editText("paste", input), { shortcut: "Ctrl V" }),
      separator(),
      action("Seleccionar todo", "check", () => editText("select", input), { shortcut: "Ctrl A" }),
    ];

    const ladder = findInPath(path, ".ladder-cell[data-element]");
    if (ladder) {
      const id = ladder.dataset.element;
      setLadderSelection(id);
      return [
        heading("Instrucción Ladder"),
        action("Editar propiedades", "sliders", () => { setLadderSelection(id); root.workbench?.openProperties?.(); }),
        action("Copiar instrucción", "copy", () => { setLadderSelection(id); shortcut("c", { ctrlKey: true }); }, { shortcut: "Ctrl C" }),
        separator(),
        action("Eliminar", "trash", () => { setLadderSelection(id); shortcut("Delete"); }, { danger: true, shortcut: "Supr" }),
      ];
    }

    const plant = findInPath(path, "[data-object]");
    if (plant) {
      const id = plant.dataset.object;
      setPlantSelection(id);
      return [
        heading("Equipo de planta"),
        action("Editar propiedades", "sliders", () => { setPlantSelection(id); root.workbench?.openProperties?.(); }),
        action("Duplicar", "copy", () => { setPlantSelection(id); root.plantEditor?.duplicate?.(); }, { shortcut: "Ctrl D" }),
        action("Girar 90°", "rotate-cw", () => { setPlantSelection(id); const stage = document.querySelector("#plant-stage"); stage?.dispatchEvent(new KeyboardEvent("keydown", { key: "r", bubbles: true, cancelable: true })); }, { shortcut: "R" }),
        action("Cómo funciona", "info", () => root.showPlantLibraryGuide?.(plant.dataset.kind)),
        separator(),
        action("Eliminar", "trash", () => { setPlantSelection(id); root.plantEditor?.remove?.(); }, { danger: true, shortcut: "Supr" }),
      ];
    }

    const threeD = findInPath(path, ".sb-iso-view, .i3d-host");
    if (threeD) {
      const storyboard = threeD.closest?.(".sb") || document.querySelector(".sb");
      return [
        heading("3D experimental", "danger"),
        action("Volver al contexto ilustrado", "book", () => click(storyboard?.querySelector('[data-tab="comic"]'))),
        action("Reproducir o pausar", "play", () => click(threeD.querySelector?.(".i3d-play") || storyboard?.querySelector(".i3d-play"))),
        separator(),
        action("Vista en perspectiva", "layers", () => click(storyboard?.querySelector('[data-view="perspective"]'))),
        action("Vista de planta", "grid", () => click(storyboard?.querySelector('[data-view="top"]'))),
      ];
    }

    const card = findInPath(path, ".practice-card");
    if (card) {
      const guide = card.querySelector(".button-practice-mission, .btn-card-details");
      const load = card.querySelector(".button-load-practice, .btn-direct-sim");
      const download = card.querySelector("a[download], .btn-direct-dl");
      return [
        heading("Práctica " + (card.dataset.id ? `P${String(card.dataset.id).padStart(2, "0")}` : "")),
        action("Abrir guía", "book", () => click(guide || card)),
        action("Cargar en el simulador", "play", () => click(load), { disabled: !load }),
        action("Descargar .ladder", "download", () => click(download), { disabled: !download }),
      ];
    }

    const link = findInPath(path, "a[href]");
    if (link) return [
      heading("Enlace"),
      action("Abrir", "external", () => click(link)),
      action("Abrir en una pestaña nueva", "external", () => root.open(link.href, "_blank", "noopener")),
      action("Copiar enlace", "copy", () => clipboardWrite(link.href)),
    ];

    const ladderArea = findInPath(path, ".ladder-sheet, .continuous-board, .ladder-pane");
    if (ladderArea) return [
      heading("Lienzo Ladder"),
      action("Añadir circuito", "plus", () => root.ladderStudio?.addCircuit?.()),
      action("Pegar instrucción", "doc", () => shortcut("v", { ctrlKey: true }), { shortcut: "Ctrl V" }),
      action("Ajustar a la vista", "fit", () => root.ladderStudio?.fit?.()),
    ];

    const plantArea = findInPath(path, ".plant-viewport, .plant-pane, #plant-stage");
    if (plantArea) return [
      heading("Lienzo de planta"),
      action("Ajustar a la vista", "fit", () => root.plantEditor?.fit?.()),
      action("Abrir biblioteca", "panel", () => click(document.querySelector("#toggle-library"))),
      action("Configurar paneles", "layout", () => click(document.querySelector("#workspace-settings"))),
    ];

    const libraryItem = findInPath(path, ".library-entry, .plant-library-entry");
    if (libraryItem) {
      const add = libraryItem.querySelector(".library-tool, .plant-library-item");
      const help = libraryItem.querySelector(".library-info, .plant-library-info");
      return [
        heading("Biblioteca"),
        action("Añadir al lienzo", "plus", () => click(add)),
        action("Cómo funciona", "info", () => click(help), { disabled: !help }),
      ];
    }

    const undo = document.querySelector("#undo"), redo = document.querySelector("#redo");
    return [
      heading("CodeGO Industrial"),
      action("Deshacer", "undo", () => click(undo), { disabled: !undo || undo.disabled, shortcut: "Ctrl Z" }),
      action("Rehacer", "redo", () => click(redo), { disabled: !redo || redo.disabled, shortcut: "Ctrl ⇧ Z" }),
      separator(),
      action("Guardar proyecto", "save", () => click(document.querySelector("#save-project")), { disabled: !document.querySelector("#save-project"), shortcut: "Ctrl S" }),
      action("Abrir prácticas", "book", () => click(document.querySelector("#open-practices")), { disabled: !document.querySelector("#open-practices") }),
    ];
  }

  function render(items, x, y) {
    menu.replaceChildren();
    for (const item of items) {
      if (item.kind === "separator") {
        const separatorNode = document.createElement("div");
        separatorNode.className = "codego-context-separator";
        separatorNode.setAttribute("role", "separator");
        menu.append(separatorNode);
        continue;
      }
      if (item.kind === "heading") {
        const label = document.createElement("div");
        label.className = "codego-context-heading" + (item.tone ? ` is-${item.tone}` : "");
        label.textContent = item.label;
        menu.append(label);
        continue;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "menuitem");
      button.disabled = Boolean(item.disabled);
      button.className = "codego-context-action" + (item.danger ? " is-danger" : "");
      button.innerHTML = `${icon(item.iconName)}<span>${item.label}</span>${item.shortcut ? `<kbd>${item.shortcut}</kbd>` : ""}`;
      button.addEventListener("click", async () => {
        close();
        await item.run?.();
      });
      menu.append(button);
    }
    menu.hidden = false;
    // Los popovers forman parte de la capa superior y siguen visibles cuando
    // el origen está dentro de un <dialog> modal.
    try { menu.showPopover?.(); } catch (_) {}
    menu.style.left = "0px";
    menu.style.top = "0px";
    const bounds = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - bounds.width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, innerHeight - bounds.height - 8))}px`;
    requestAnimationFrame(() => menu.querySelector("button:not(:disabled)")?.focus({ preventScroll: true }));
  }
  function close() {
    try {
      if (menu.matches(":popover-open")) menu.hidePopover();
    } catch (_) {}
    menu.hidden = true;
    menu.replaceChildren();
    origin = null;
  }

  document.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    origin = event.target;
    render(actionsFor(event), event.clientX, event.clientY);
  }, true);
  document.addEventListener("pointerdown", (event) => {
    if (!menu.hidden && !menu.contains(event.target)) close();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (menu.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      const previousOrigin = origin;
      close();
      if (previousOrigin instanceof HTMLElement) previousOrigin.focus?.({ preventScroll: true });
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...menu.querySelectorAll("button:not(:disabled)")];
    if (!buttons.length) return;
    const current = buttons.indexOf(document.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
      (current + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
  }, true);
  addEventListener("blur", close);
  addEventListener("resize", close);
  document.addEventListener("wheel", close, { capture: true, passive: true });

  root.CodeGOContextMenu = Object.freeze({ close, actionsFor });
})(globalThis);
