/* Flujo de reporte breve y contextual. Envía sólo lo que se muestra en el resumen técnico; nunca adjunta el proyecto completo. */
(function () {
  "use strict";
  const model = window.IncidentReportModel;
  if (!model) return;
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const ico = (name) => window.ico?.(name) || `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const COOLDOWN = 90_000;
  const LAST_SENT = "codego-incident-last-sent";

  function template() {
    const dialog = document.createElement("dialog");
    dialog.id = "incident-report-dialog";
    dialog.className = "incident-dialog";
    dialog.setAttribute("aria-labelledby", "incident-report-title");
    dialog.innerHTML = `<form id="incident-report-form" novalidate>
      <header class="incident-head">
        <div class="incident-mark" aria-hidden="true">${ico("flag")}</div>
        <div><span class="eyebrow">AYÚDANOS A ENCONTRARLO</span><h2 id="incident-report-title">Reportar una incidencia</h2><p>Describe el problema mientras está a la vista. La app agregará el contexto técnico necesario.</p></div>
        <button type="button" class="incident-close" data-close aria-label="Cerrar reporte">${ico("x")}</button>
      </header>
      <div class="incident-progress" aria-label="Paso del reporte"><span class="is-active" data-progress="1">1. Problema</span><i></i><span data-progress="2">2. Detalles</span></div>
      <div class="incident-body">
        <section class="incident-step is-active" data-step="1">
          <fieldset class="incident-categories"><legend>¿Qué tipo de problema encontraste?</legend>
            <div>${model.CATEGORIES.map(([id, label], index) => `<label><input type="radio" name="category" value="${id}" ${index === 0 ? "checked" : ""}><span>${esc(label)}</span></label>`).join("")}</div>
            <small class="incident-error" data-error="category" role="alert"></small>
          </fieldset>
          <label class="incident-field"><span>Resumen corto <b>Obligatorio</b></span><input name="title" maxlength="100" autocomplete="off" placeholder="Ej. La caja no aparece al iniciar la práctica 2"><small class="incident-error" data-error="title" role="alert"></small></label>
          <label class="incident-field"><span>¿Qué ocurrió? <b>Obligatorio</b></span><textarea name="observed" maxlength="1200" rows="4" placeholder="Cuenta qué viste, qué control pulsaste y en qué momento falló."></textarea><small class="incident-error" data-error="observed" role="alert"></small></label>
        </section>
        <section class="incident-step" data-step="2" hidden>
          <label class="incident-field"><span>¿Qué esperabas que ocurriera? <b>Obligatorio</b></span><textarea name="expected" maxlength="1000" rows="3" placeholder="Ej. Esperaba ver salir una caja y detenerse frente a la fotocélula."></textarea><small class="incident-error" data-error="expected" role="alert"></small></label>
          <label class="incident-field"><span>¿Cómo podemos repetirlo? <em>Opcional</em></span><textarea name="steps" maxlength="1200" rows="3" placeholder="1. Abrí la práctica…  2. Pulsé Simular…  3. Activé…"></textarea></label>
          <label class="incident-field"><span>Correo para responderte <em>Opcional</em></span><input name="contact" type="email" maxlength="180" autocomplete="email" placeholder="tu@correo.com"><small class="incident-error" data-error="contact" role="alert"></small></label>
          <label class="incident-consent"><input name="includeDiagnostics" type="checkbox" checked><span><strong>Incluir diagnóstico técnico</strong><small>Versión, pantalla, navegador, práctica activa, cantidades de elementos y los últimos errores internos. No se envía tu archivo <code>.ladder</code>, imágenes ni datos de Arduino.</small></span></label>
          <details class="incident-tech"><summary>Ver exactamente qué contexto se enviará</summary><pre></pre></details>
          <input class="incident-trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        </section>
        <div class="incident-status" role="status" aria-live="polite" hidden></div>
      </div>
      <footer class="incident-actions"><button type="button" data-back hidden>Volver</button><span></span><button type="button" data-cancel>Cancelar</button><button type="button" class="primary" data-next>Continuar</button><button type="submit" class="primary" data-send hidden>${ico("flag")}Enviar reporte</button></footer>
    </form>`;
    document.body.append(dialog);
    return dialog;
  }

  const dialog = template();
  const form = $("form", dialog);
  const step1 = $("[data-step='1']", dialog), step2 = $("[data-step='2']", dialog);
  const next = $("[data-next]", dialog), back = $("[data-back]", dialog), send = $("[data-send]", dialog);
  const cancel = $("[data-cancel]", dialog), status = $(".incident-status", dialog);
  let step = 1, returnFocus = null;

  function values() {
    const data = new FormData(form);
    return Object.fromEntries(["category", "title", "observed", "expected", "steps", "contact"].map((key) => [key, data.get(key) || ""]));
  }
  function diagnosticsText() {
    const data = model.technicalContext({ includeDiagnostics: form.includeDiagnostics.checked });
    const lines = [
      `CodeGO ${model.APP_VERSION} · ${data.origin}`,
      `Vista: ${data.context.view} · Práctica: ${data.context.practice || "ninguna"} · Simulando: ${data.context.running ? "sí" : "no"}`,
      `Pantalla: ${data.environment.viewport} · ${data.environment.displayMode} · ${data.environment.online ? "en línea" : "sin conexión"}`,
    ];
    if (form.includeDiagnostics.checked) lines.push(`Ladder: ${data.diagnostics.instructionCount} instrucciones · Planta: ${data.diagnostics.plantCount} equipos`, `Navegador: ${data.environment.userAgent}`);
    else lines.push("Diagnóstico adicional desactivado.");
    return lines.join("\n");
  }
  function paintDiagnostics() { $(".incident-tech pre", dialog).textContent = diagnosticsText(); }
  function clearErrors() {
    dialog.querySelectorAll("[data-error]").forEach((node) => { node.textContent = ""; });
    dialog.querySelectorAll("[aria-invalid]").forEach((node) => node.removeAttribute("aria-invalid"));
  }
  function showErrors(errors) {
    clearErrors();
    let first = null;
    for (const [name, message] of Object.entries(errors)) {
      const input = form.elements[name], box = $(`[data-error="${name}"]`, dialog);
      if (box) box.textContent = message;
      input?.setAttribute?.("aria-invalid", "true");
      first ||= input;
    }
    first?.focus();
  }
  function setStep(number) {
    step = number;
    step1.hidden = number !== 1; step2.hidden = number !== 2;
    step1.classList.toggle("is-active", number === 1); step2.classList.toggle("is-active", number === 2);
    dialog.querySelectorAll("[data-progress]").forEach((node) => node.classList.toggle("is-active", Number(node.dataset.progress) <= number));
    back.hidden = number === 1; next.hidden = number === 2; send.hidden = number !== 2;
    if (number === 2) paintDiagnostics();
    (number === 1 ? form.title : form.expected).focus();
  }
  function reset() {
    form.reset();
    form.category[0].checked = true;
    form.includeDiagnostics.checked = true;
    clearErrors();
    status.hidden = true; status.className = "incident-status"; status.textContent = "";
    cancel.hidden = false; cancel.textContent = "Cancelar"; back.hidden = true; next.hidden = false; send.hidden = true; send.disabled = false;
    setStep(1);
  }
  function open() {
    returnFocus = document.activeElement;
    reset();
    dialog.showModal();
    requestAnimationFrame(() => form.title.focus());
  }
  function close() {
    dialog.close();
    returnFocus?.focus?.();
  }
  function validateStep(number) {
    const checked = model.validate(values());
    const names = number === 1 ? ["category", "title", "observed"] : ["expected", "contact"];
    const errors = Object.fromEntries(Object.entries(checked.errors).filter(([name]) => names.includes(name)));
    if (Object.keys(errors).length) { showErrors(errors); return false; }
    clearErrors();
    return true;
  }
  function lastSent() { try { return Number(localStorage.getItem(LAST_SENT) || 0); } catch { return 0; } }
  function rememberSent() { try { localStorage.setItem(LAST_SENT, String(Date.now())); } catch {} }

  next.addEventListener("click", () => { if (validateStep(1)) setStep(2); });
  back.addEventListener("click", () => setStep(1));
  cancel.addEventListener("click", close);
  $("[data-close]", dialog).addEventListener("click", close);
  form.includeDiagnostics.addEventListener("change", paintDiagnostics);
  form.addEventListener("input", (event) => { const box = $(`[data-error="${event.target.name}"]`, dialog); if (box) box.textContent = ""; event.target.removeAttribute("aria-invalid"); });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateStep(2)) return;
    if (form.website.value) return close();
    if (!navigator.onLine) {
      status.hidden = false; status.className = "incident-status is-error"; status.textContent = "Necesitas conexión a Internet para enviar el reporte. Tu texto sigue aquí para intentarlo de nuevo.";
      return;
    }
    const wait = COOLDOWN - (Date.now() - lastSent());
    if (wait > 0) {
      status.hidden = false; status.className = "incident-status is-error"; status.textContent = `Espera ${Math.ceil(wait / 1000)} segundos antes de enviar otro reporte.`;
      return;
    }
    send.disabled = true; cancel.hidden = true; back.hidden = true;
    status.hidden = false; status.className = "incident-status is-sending"; status.textContent = "Enviando el reporte de forma segura…";
    try {
      const result = await model.submit(values(), { includeDiagnostics: form.includeDiagnostics.checked });
      rememberSent();
      status.className = "incident-status is-success";
      status.innerHTML = `${ico("check")}<div><strong>Reporte recibido</strong><span>Guarda esta referencia: <code>${esc(result.id)}</code></span><small>Ya podemos localizar exactamente esta incidencia. Puedes cerrar esta ventana.</small></div>`;
      send.hidden = true; cancel.hidden = false; cancel.textContent = "Cerrar";
      window.notify?.(`Reporte ${result.id} recibido. Gracias por ayudarnos a mejorar CodeGO.`);
    } catch (error) {
      send.disabled = false; cancel.hidden = false; back.hidden = false;
      status.className = "incident-status is-error";
      status.textContent = error.status === 403
        ? "El buzón no aceptó el reporte. La incidencia no se perdió: copia el texto e inténtalo nuevamente más tarde."
        : "No pudimos enviar el reporte. Revisa tu conexión e inténtalo nuevamente; tus respuestas siguen en el formulario.";
      window.Resilience?.record?.("incident-report", error, "Firestore");
    }
  });

  document.getElementById("report-incident")?.addEventListener("click", open);
  window.IncidentReporter = Object.freeze({ open, close, dialog, values });
})();
