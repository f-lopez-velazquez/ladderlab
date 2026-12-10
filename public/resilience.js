/* Resiliencia: ningún error inesperado debe obligar al alumno a recargar. Contiene los errores globales, deja un registro de incidentes
   (para soporte) y ofrece `guard` para las tareas periódicas (escaneo, dibujo): tras fallos repetidos avisan y se recuperan en lugar de
   repetir el mismo error cada 20 ms. Carga antes que el resto de la aplicación. Sin red, sin dependencias. */
(function (root) {
  "use strict";
  const LOG_MAX = 60, TOAST_EVERY = 20000;
  const incidents = [];
  let lastToast = 0;
  // Avisos del navegador que no son fallos de la aplicación.
  const BENIGN = /ResizeObserver loop|^Script error\.?$|The play\(\) request was interrupted|AbortError|NotAllowedError: play/i;
  const text = (e) => String(e?.message || e || "Error desconocido").slice(0, 300);

  function record(kind, error, where = "") {
    incidents.push({ t: Date.now(), kind, where, message: text(error), stack: String(error?.stack || "").split("\n").slice(0, 4).join("\n") });
    if (incidents.length > LOG_MAX) incidents.shift();
  }
  // Un aviso discreto, a lo sumo cada 20 s: avisa sin interrumpir ni asustar.
  function tell(message) {
    const now = Date.now();
    if (now - lastToast < TOAST_EVERY) return;
    lastToast = now;
    try { root.notify?.(message); } catch {}
  }
  function contain(kind, error, where = "") {
    if (BENIGN.test(text(error))) return;
    record(kind, error, where);
    tell("Se contuvo un error interno. Tu trabajo está a salvo; si algo no responde, vuelve a intentarlo.");
  }

  // Envuelve una tarea periódica o un manejador: nunca lanza. Tras `limit` fallos seguidos llama a `onGiveUp` (detener, reiniciar…).
  function guard(label, fn, { limit = 3, onGiveUp = null, quiet = false } = {}) {
    let streak = 0, total = 0;
    const wrapped = (...args) => {
      try {
        const result = fn(...args);
        streak = 0;
        return result;
      } catch (error) {
        total++;
        streak++;
        record("guard", error, label);
        if (!quiet && total <= 3) console.error(`[${label}]`, error);
        if (streak >= limit) {
          streak = 0;
          try { onGiveUp?.(error, total); } catch (inner) { record("guard", inner, `${label}/onGiveUp`); }
        }
        return undefined;
      }
    };
    wrapped.stats = () => ({ label, streak, total });
    return wrapped;
  }

  const storage = { persisted: null, usage: 0, quota: 0 };
  async function refreshStorage() {
    try {
      if (navigator.storage?.persisted) storage.persisted = await navigator.storage.persisted();
      if (navigator.storage?.estimate) Object.assign(storage, await navigator.storage.estimate().then((e) => ({ usage: e.usage || 0, quota: e.quota || 0 })));
    } catch {}
    return { ...storage };
  }
  // Pide al navegador que no borre los datos del sitio por falta de espacio (sin ventanas: lo concede según el uso y la instalación).
  async function requestPersistence() {
    try {
      if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
    } catch {}
    return refreshStorage();
  }

  if (typeof window !== "undefined" && root.addEventListener) {
    root.addEventListener("error", (ev) => contain("error", ev.error || ev.message, `${String(ev.filename || "").split("/").pop()}:${ev.lineno || 0}`));
    root.addEventListener("unhandledrejection", (ev) => contain("rejection", ev.reason));
    root.addEventListener("load", () => setTimeout(requestPersistence, 1500));
  }

  const api = { guard, contain, record, tell, requestPersistence, refreshStorage, storage, incidents: () => incidents.slice() };
  root.Resilience = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
