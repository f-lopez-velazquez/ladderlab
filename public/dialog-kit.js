/* Diálogos propios: confirmar, preguntar (uno o varios campos), avisar y mostrar paneles con acciones. Sustituyen a confirm()/prompt() del
   navegador, que en una app instalada se ven fuera de lugar, congelan el simulador y no se pueden probar. Cada llamada devuelve una
   promesa; Esc o un clic fuera cancelan, salvo que el diálogo sea obligatorio (`dismissible: false`). Sin red, sin dependencias. */
(() => {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let seq = 0;

  function bodyHtml({ message, list, html }) {
    const paragraphs = String(message || "").split(/\n{2,}/).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
    const items = Array.isArray(list) && list.length ? `<ul class="kit-list">${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
    return paragraphs + items + (html || "");
  }
  const fieldHtml = (f, id) => `<label class="kit-field"><span>${esc(f.label)}</span><input name="${esc(f.name)}" type="${esc(f.type || "text")}" autocomplete="${esc(f.autocomplete || "off")}" maxlength="${Number(f.maxLength) || 80}" value="${esc(f.value || "")}" placeholder="${esc(f.placeholder || "")}" ${f.inputmode ? `inputmode="${esc(f.inputmode)}"` : ""} /><small class="kit-error" role="alert"></small></label>`;

  // Resuelve con `true` (aceptar), el texto (un campo), un objeto {nombre: valor} (varios campos), el id de una acción, o `null` (cancelar).
  function open(options) {
    const { eyebrow = "", title = "", ok = "Aceptar", cancel = "Cancelar", tone = "", dismissible = true, id: given = "", actions = null } = options;
    const single = options.field ? [{ name: "v", ...options.field }] : null;
    const fields = options.fields || single || [];
    return new Promise((resolve) => {
      const id = given || `kit-${++seq}`;
      document.getElementById(id)?.remove();
      const dlg = document.createElement("dialog");
      dlg.id = id;
      dlg.className = `kit-dialog${tone ? ` is-${tone}` : ""}${options.wide ? " is-wide" : ""}`;
      dlg.setAttribute("aria-labelledby", `${id}-title`);
      const buttons = actions
        ? actions.map((a) => `<button type="${a.kind === "primary" ? "submit" : "button"}" class="${a.kind === "primary" ? "primary" : a.kind === "danger" ? "danger" : ""}" data-kit-action="${esc(a.id)}"${a.keepOpen ? " data-keep" : ""}>${esc(a.label)}</button>`).join("")
        : `${cancel ? `<button type="button" data-kit="cancel">${esc(cancel)}</button>` : ""}<button type="submit" class="${tone === "danger" ? "danger" : "primary"}" data-kit="ok">${esc(ok)}</button>`;
      dlg.innerHTML = `<form method="dialog" novalidate>
        <div class="dialog-heading"><div>${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ""}<h2 id="${id}-title">${esc(title)}</h2></div></div>
        <div class="kit-body">${bodyHtml(options)}</div>
        ${fields.map((f) => fieldHtml(f, id)).join("")}
        <div class="dialog-actions">${buttons}</div>
      </form>`;
      document.body.append(dlg);
      const form = dlg.querySelector("form"), inputs = [...dlg.querySelectorAll("input[name]")];
      let done = false, chosen = null;
      const finish = (value) => {
        if (done) return;
        done = true;
        try { dlg.close(); } catch {}
        dlg.remove();
        resolve(value);
      };
      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        if (actions) {
          const primary = actions.find((a) => a.kind === "primary");
          return finish(chosen || primary?.id || null);
        }
        if (!fields.length) return finish(true);
        const values = Object.fromEntries(inputs.map((i) => [i.name, i.value.trim()]));
        let first = null;
        for (const f of fields) {
          const input = inputs.find((i) => i.name === f.name), box = input.closest(".kit-field").querySelector(".kit-error");
          const problem = (f.required && !values[f.name] && "Este dato es obligatorio.") || (values[f.name] || f.required ? f.validate?.(values[f.name], values) : "") || "";
          box.textContent = problem;
          input.toggleAttribute("aria-invalid", Boolean(problem));
          if (problem && !first) first = input;
        }
        if (first) return first.focus();
        finish(single ? values.v : values);
      });
      inputs.forEach((input) => input.addEventListener("input", () => { input.closest(".kit-field").querySelector(".kit-error").textContent = ""; input.removeAttribute("aria-invalid"); }));
      dlg.addEventListener("click", (ev) => {
        const action = ev.target.closest("[data-kit-action]");
        if (action?.hasAttribute("data-keep")) { ev.preventDefault(); options.onAction?.(action.dataset.kitAction, dlg); return; }
        if (action) { chosen = action.dataset.kitAction; if (action.type !== "submit") finish(chosen); return; }
        if (ev.target.closest("[data-kit=cancel]")) return finish(null);
        if (dismissible && ev.target === dlg) finish(null);
      });
      dlg.addEventListener("cancel", (ev) => { ev.preventDefault(); if (dismissible) finish(null); });
      // Si otra parte de la app cierra el diálogo (p. ej. al empezar a simular), se interpreta como cancelar.
      dlg.addEventListener("close", () => finish(null));
      dlg.showModal();
      const focus = inputs[0] || (tone === "danger" ? dlg.querySelector("[data-kit=cancel]") : dlg.querySelector("[type=submit]"));
      focus?.focus();
      if (focus?.select && focus.tagName === "INPUT") focus.select();
    });
  }

  window.DialogKit = {
    open,
    confirm: (options) => open(options).then((r) => r === true),
    ask: (options) => open({ ...options, field: options.field || { label: options.label || "Valor" } }),
    notice: (options) => open({ ok: "Entendido", ...options, cancel: "" }).then(() => true),
  };
})();
