/* Modelo seguro del buzón de incidencias. No depende del DOM ni del SDK de Firebase:
   construye un documento acotado y lo envía por la API REST oficial de Firestore. */
(function (root) {
  "use strict";

  const APP_VERSION = "7.22.0";
  const PROJECT_ID = "study-do";
  const API_KEY = "AIzaSyDbXG0pydkcy71qF3QFNzSLdXUoGxPsrWM";
  const COLLECTION = "codegoIncidents";
  const CATEGORIES = Object.freeze([
    ["functionality", "Algo no funciona"],
    ["practice", "Una práctica"],
    ["visual", "Interfaz o animación"],
    ["hardware", "Arduino o conexión USB"],
    ["content", "Explicación o contenido"],
    ["other", "Otro problema"],
  ]);
  const categoryIds = new Set(CATEGORIES.map(([id]) => id));
  const clean = (value, max) => String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);

  function makeId(now = new Date(), bytes) {
    const source = bytes || (() => {
      const out = new Uint8Array(7);
      root.crypto?.getRandomValues?.(out);
      if (!out.some(Boolean)) for (let i = 0; i < out.length; i++) out[i] = Math.floor(Math.random() * 256);
      return out;
    })();
    const date = [now.getUTCFullYear(), String(now.getUTCMonth() + 1).padStart(2, "0"), String(now.getUTCDate()).padStart(2, "0")].join("");
    const token = Array.from(source, (value) => value.toString(36).padStart(2, "0")).join("").toUpperCase().slice(0, 12);
    return `CG-${date}-${token}`;
  }

  function validate(input) {
    const report = {
      category: clean(input.category, 20),
      title: clean(input.title, 100),
      observed: clean(input.observed, 1200),
      expected: clean(input.expected, 1000),
      steps: clean(input.steps, 1200),
      contact: clean(input.contact, 180).toLowerCase(),
    };
    const errors = {};
    if (!categoryIds.has(report.category)) errors.category = "Elige el tipo de problema.";
    if (report.title.length < 8) errors.title = "Resume el problema en al menos 8 caracteres.";
    if (report.observed.length < 15) errors.observed = "Cuéntanos qué ocurrió con un poco más de detalle.";
    if (report.expected.length < 10) errors.expected = "Indica qué esperabas que ocurriera.";
    if (report.contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(report.contact)) errors.contact = "Escribe un correo válido o deja el campo vacío.";
    return { ok: !Object.keys(errors).length, errors, report };
  }

  function originFor(hostname) {
    if (hostname === "study-do.web.app" || hostname === "study-do.firebaseapp.com") return "study-do";
    if (hostname === "zolvek.com.mx" || hostname.endsWith(".zolvek.com.mx")) return "zolvek";
    if (["localhost", "127.0.0.1", "[::1]"].includes(hostname)) return "localhost";
    return "other";
  }

  function technicalContext({ includeDiagnostics = true } = {}) {
    let state = null;
    try { state = root.CODEGO_BRIDGE?.obtenerEstado?.(); } catch {}
    const project = state?.project || {};
    const rungs = Array.isArray(project.rungs) ? project.rungs : [];
    const plant = Array.isArray(project.plant) ? project.plant : [];
    const instructions = rungs.flatMap((rung) => [...(rung.elementos || []), ...(rung.ramaParalela || [])]);
    const supervisor = root.PracticeSupervisor?.view?.() || null;
    const errors = includeDiagnostics
      ? (root.Resilience?.incidents?.() || []).slice(-5).map((item) => `${clean(item.kind, 20)} · ${clean(item.where, 80)} · ${clean(item.message, 220)}`).join("\n")
      : "";
    const types = includeDiagnostics ? [...new Set(plant.map((item) => clean(item.type, 40)).filter(Boolean))].sort().join(",") : "";
    const viewport = typeof innerWidth === "number" ? `${innerWidth}x${innerHeight}` : "unknown";
    const screenSize = root.screen ? `${root.screen.width}x${root.screen.height}` : "unknown";
    return {
      origin: originFor(root.location?.hostname || ""),
      path: clean(root.location?.pathname || "/", 180),
      context: {
        view: clean(root.document?.getElementById?.("workspace-content")?.dataset.view || "unknown", 16),
        practice: clean(root.PracticeSupervisor?.active || "", 4),
        supervisorPhase: clean(supervisor?.phaseName || supervisor?.phase || "", 60),
        supervisorStep: clean(supervisor?.step?.id || "", 60),
        running: Boolean(state?.running),
        connected: Boolean(state?.connected),
      },
      environment: {
        userAgent: clean(root.navigator?.userAgent || "unknown", 300),
        language: clean(root.navigator?.language || "unknown", 16),
        viewport,
        screen: screenSize,
        displayMode: root.matchMedia?.("(display-mode: standalone)")?.matches ? "standalone" : "browser",
        online: root.navigator?.onLine !== false,
        touch: Number(root.navigator?.maxTouchPoints || 0) > 0,
      },
      diagnostics: {
        rungCount: includeDiagnostics ? Math.min(rungs.length, 1024) : 0,
        instructionCount: includeDiagnostics ? Math.min(instructions.length, 4096) : 0,
        plantCount: includeDiagnostics ? Math.min(plant.length, 500) : 0,
        mappingCount: includeDiagnostics ? Math.min(Object.keys(project.tablaMapeo || {}).length, 512) : 0,
        componentTypes: clean(types, 600),
        recentErrors: clean(errors, 1800),
      },
    };
  }

  function firestoreValue(value) {
    if (typeof value === "string") return { stringValue: value };
    if (typeof value === "boolean") return { booleanValue: value };
    if (Number.isInteger(value)) return { integerValue: String(value) };
    if (typeof value === "number" && Number.isFinite(value)) return { doubleValue: value };
    if (Array.isArray(value)) return { arrayValue: { values: value.map(firestoreValue) } };
    if (value && typeof value === "object") return { mapValue: { fields: firestoreFields(value) } };
    return { nullValue: null };
  }
  function firestoreFields(object) {
    return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, firestoreValue(value)]));
  }

  function buildDocument(input, options = {}) {
    const checked = validate(input);
    if (!checked.ok) {
      const error = new Error("El reporte todavía tiene campos por completar.");
      error.validation = checked.errors;
      throw error;
    }
    const publicId = options.publicId || makeId();
    return {
      publicId,
      app: "codego-industrial",
      version: APP_VERSION,
      status: "new",
      ...checked.report,
      consentDiagnostics: options.includeDiagnostics !== false,
      ...technicalContext({ includeDiagnostics: options.includeDiagnostics !== false }),
    };
  }

  async function submit(input, options = {}) {
    const document = buildDocument(input, options);
    const name = `projects/${PROJECT_ID}/databases/(default)/documents/${COLLECTION}/${document.publicId}`;
    const response = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit?key=${encodeURIComponent(API_KEY)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        writes: [{
          update: { name, fields: firestoreFields(document) },
          updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
          currentDocument: { exists: false },
        }],
      }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      const error = new Error(payload.error?.message || `No se pudo enviar el reporte (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return { id: document.publicId, document, response: await response.json() };
  }

  const api = Object.freeze({ APP_VERSION, CATEGORIES, makeId, validate, technicalContext, buildDocument, firestoreFields, submit });
  root.IncidentReportModel = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
