/* Autoguardado siempre activo, sin Internet. Cada cambio se guarda dos veces en este equipo: un espejo síncrono en localStorage (lo que
   sobrevive a un cierre brusco) y un historial de recuperación en IndexedDB (versiones anteriores, aunque el espejo falle por espacio).
   Al abrir la aplicación se continúa exactamente donde se quedó el alumno. No envía nada a ningún servidor. */
(function (root) {
  "use strict";
  const DB_NAME = "codego-autosave", DB_VERSION = 1;
  const MIRROR = "ladderlab-project-v3", MIRROR_META = "ladderlab-project-v3-meta";
  const ALIVE = "codego-alive-v1", SESSION = "codego-session-v1";
  // Política de retención del historial: las más recientes, una cada 15 min durante 24 h y un tope de espacio.
  const LIMITS = { recent: 20, window: 24 * 3600 * 1000, bucket: 15 * 60 * 1000, bytes: 96 * 1024 * 1024, minKeep: 4 };

  // Huella rápida (FNV-1a) para no guardar dos veces lo mismo; no es criptográfica.
  function fnv(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return `${(h >>> 0).toString(16)}-${text.length}`;
  }

  // Qué versiones del historial se borran: entradas [{id, t, bytes}] → lista de ids.
  function retention(entries, now = Date.now(), limits = LIMITS) {
    const sorted = [...entries].sort((a, b) => b.t - a.t), keep = new Set(), buckets = new Set();
    for (const e of sorted.slice(0, limits.recent)) keep.add(e.id);
    for (const e of sorted) {
      if (keep.has(e.id) || now - e.t > limits.window) continue;
      const bucket = Math.floor(e.t / limits.bucket);
      if (!buckets.has(bucket)) { buckets.add(bucket); keep.add(e.id); }
    }
    const drop = sorted.filter((e) => !keep.has(e.id)).map((e) => e.id);
    const kept = sorted.filter((e) => keep.has(e.id));
    let bytes = kept.reduce((n, e) => n + (e.bytes || 0), 0);
    for (let i = kept.length - 1; i >= limits.minKeep && bytes > limits.bytes; i--) { bytes -= kept[i].bytes || 0; drop.push(kept[i].id); }
    return drop;
  }

  const api = { fnv, retention, LIMITS };
  root.Autosave = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window === "undefined" || !root.indexedDB && !root.localStorage) return;

  // ── IndexedDB mínima con promesas ───────────────────────────────────────────────────────────────────────────────
  let dbPromise = null, lastId = 0;
  function db() {
    if (!root.indexedDB) return Promise.reject(new Error("IndexedDB no disponible"));
    dbPromise ||= new Promise((resolve, reject) => {
      let request;
      try { request = root.indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { return reject(e); }
      request.onupgradeneeded = () => { for (const name of ["snaps", "index", "kv"]) request.result.createObjectStore(name); };
      request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); dbPromise = null; }; resolve(request.result); };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("IndexedDB bloqueada por otra pestaña"));
    }).catch((e) => { dbPromise = null; throw e; });
    return dbPromise;
  }
  const done = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  function tx(stores, mode, work) {
    return db().then((d) => new Promise((resolve, reject) => {
      const t = d.transaction(stores, mode);
      let out;
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error("Transacción cancelada"));
      out = work(t);
    }));
  }
  const nextId = () => (lastId = Math.max(lastId + 1, Date.now()));

  async function prune(force = false) {
    const [keys, values] = await tx(["index"], "readonly", (t) => { const s = t.objectStore("index"); return Promise.all([done(s.getAllKeys()), done(s.getAll())]); });
    const entries = keys.map((id, i) => ({ id, ...values[i] }));
    const drop = retention(entries, Date.now(), force ? { ...LIMITS, recent: 3, minKeep: 2, bytes: 8 * 1024 * 1024 } : LIMITS);
    if (drop.length) await tx(["snaps", "index"], "readwrite", (t) => { for (const id of drop) { t.objectStore("snaps").delete(id); t.objectStore("index").delete(id); } });
  }
  async function writeSnapshot(json, meta) {
    const attempt = () => {
      const id = nextId();
      return tx(["snaps", "index"], "readwrite", (t) => {
        t.objectStore("snaps").put(json, id);
        t.objectStore("index").put({ t: Date.now(), name: meta.name || "", bytes: json.length, hash: meta.hash, reason: meta.reason || "cambio" }, id);
      });
    };
    try { await attempt(); } catch (e) {
      // Sin espacio: se libera historial antiguo y se reintenta una vez.
      if (/quota/i.test(`${e?.name} ${e?.message}`)) { await prune(true); await attempt(); } else throw e;
    }
    prune().catch(() => {});
  }
  async function latest() {
    const keys = await tx(["index"], "readonly", (t) => done(t.objectStore("index").getAllKeys()));
    if (!keys.length) return null;
    const id = Math.max(...keys);
    const [json, meta] = await tx(["snaps", "index"], "readonly", (t) => Promise.all([done(t.objectStore("snaps").get(id)), done(t.objectStore("index").get(id))]));
    return json ? { id, json, ...meta } : null;
  }
  async function history() {
    const [keys, values] = await tx(["index"], "readonly", (t) => { const s = t.objectStore("index"); return Promise.all([done(s.getAllKeys()), done(s.getAll())]); });
    return keys.map((id, i) => ({ id, ...values[i] })).sort((a, b) => b.t - a.t);
  }
  const restore = (id) => tx(["snaps"], "readonly", (t) => done(t.objectStore("snaps").get(id)));

  // ── Guardado con espera corta y huella ──────────────────────────────────────────────────────────────────────────
  const status = { state: "idle", t: 0, bytes: 0, mirror: true, idb: null, error: "" };
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => { try { fn({ ...status }); } catch {} });
  let pending = null, timer = 0, lastHash = "", seenHash = "";
  try { lastHash = seenHash = JSON.parse(root.localStorage.getItem(MIRROR_META) || "null")?.hash || ""; } catch {}

  async function flush() {
    clearTimeout(timer);
    if (!pending) return;
    const job = pending;
    pending = null;
    let json;
    try { json = job.getJson(); } catch (e) { Object.assign(status, { state: "error", error: "No se pudo preparar el guardado" }); return emit(); }
    const hash = fnv(json);
    // 1 · Espejo síncrono: es lo único que se alcanza a escribir si la pestaña se cierra en este instante.
    try {
      root.localStorage.setItem(MIRROR, json);
      root.localStorage.setItem(MIRROR_META, JSON.stringify({ t: Date.now(), hash, bytes: json.length, name: job.name }));
      status.mirror = true;
    } catch { status.mirror = false; }
    // 2 · Historial de recuperación (sólo si cambió).
    if (hash !== lastHash) {
      try { await writeSnapshot(json, { name: job.name, hash, reason: job.reason }); lastHash = hash; status.idb = true; status.error = ""; } catch (e) { status.idb = false; status.error = String(e?.message || e); }
    }
    seenHash = hash;
    Object.assign(status, { state: status.mirror || status.idb ? "saved" : "error", t: Date.now(), bytes: json.length });
    emit();
  }
  // `getJson` se evalúa al guardar (no en cada cambio): varias ediciones seguidas cuestan un solo guardado.
  function save(getJson, { name = "", reason = "cambio", delay = 350 } = {}) {
    pending = { getJson, name, reason };
    status.state = "saving";
    emit();
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }
  // Revisión periódica: si algo cambió sin pasar por `save` (arrastres, ajustes), se guarda también.
  function check(getJson, meta) {
    let json;
    try { json = getJson(); } catch { return; }
    if (fnv(json) !== (seenHash || lastHash)) save(() => json, { ...meta, reason: "automático" });
  }
  const now = () => flush();

  // ── Sesión: qué estaba abierto, y si la última vez se cerró bien ────────────────────────────────────────────────
  const tab = Math.random().toString(36).slice(2, 10);
  const beat = (clean = false) => { try { root.localStorage.setItem(ALIVE, JSON.stringify({ tab, t: Date.now(), clean })); } catch {} };
  let previous = null;
  try { previous = JSON.parse(root.localStorage.getItem(ALIVE) || "null"); } catch {}
  const age = previous ? Date.now() - previous.t : 0;
  const boot = {
    crashed: Boolean(previous && !previous.clean && age > 20000),
    otherTab: Boolean(previous && !previous.clean && previous.tab !== tab && age < 12000),
    previousAgeSeconds: previous ? Math.round(age / 1000) : null,
  };
  beat();
  setInterval(() => { if (!root.document?.hidden) beat(); }, 5000);
  root.document?.addEventListener("visibilitychange", () => {
    if (root.document.hidden) { now(); beat(true); } else beat(false);
  });
  root.addEventListener("pagehide", () => { now(); beat(true); });
  root.addEventListener("freeze", () => { now(); beat(true); });

  const session = {
    load() { try { return JSON.parse(root.localStorage.getItem(SESSION) || "null") || {}; } catch { return {}; } },
    patch(values) { try { root.localStorage.setItem(SESSION, JSON.stringify({ ...session.load(), ...values, t: Date.now() })); } catch {} },
  };

  // Lee lo guardado: devuelve la versión más reciente entre el espejo y el historial.
  async function recover() {
    let mirror = null;
    try {
      const json = root.localStorage.getItem(MIRROR), meta = JSON.parse(root.localStorage.getItem(MIRROR_META) || "null");
      if (json) mirror = { json, t: meta?.t || 0, name: meta?.name || "", hash: meta?.hash || fnv(json), source: "espejo" };
    } catch {}
    let snap = null;
    try { snap = await latest(); } catch {}
    if (snap && (!mirror || snap.t > mirror.t + 2000) && snap.hash !== mirror?.hash) return { ...snap, source: "historial" };
    return mirror;
  }

  Object.assign(api, {
    save, flush: now, check, latest, history, restore, recover, prune,
    status: () => ({ ...status }),
    onStatus: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    boot, session, tab,
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
