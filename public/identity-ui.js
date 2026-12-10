/* Huella de autoría · interfaz. Pide el nombre del alumno, su equipo (marca y modelo) y su clave personal al crear un archivo, empezar una
   práctica o abrir un archivo sin dueño; sella el equipo (sistema, modelo, navegador, tarjeta gráfica), firma cada bloque de la cadena con
   la clave de esta instalación, anota guardados, sesiones, aperturas en otros equipos, pegados y revisiones del Supervisor, esconde marcas de
   linaje en el programa y avisa si el archivo es de otra persona. Todo queda dentro del .ladder: nada se envía por Internet.
   La lógica criptográfica y de verificación está en identity.js. */
(function () {
  "use strict";
  const APP = "7.22.0";
  const STORE = { last: "codego-student-v1", students: "codego-students-v1", install: "codego-install-v1", pinOk: "codego-pin-ok" };
  const SESSION_GAP = 10 * 60 * 1000, ACTIVE_CAP = 60, PIN_TRIES = 5, PIN_MEMORY = 30 * 60 * 1000;
  const I = window.Identity, Kit = window.DialogKit;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // Las pruebas automáticas fijan `window.__codegoAutomation` antes de cargar: sin cuadros de diálogo y con el equipo marcado como automatizado.
  const api = { automation: window.__codegoAutomation || null };
  const readJson = (key, fallback = null) => { try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; } };
  const writeJson = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const norm = (s) => I.norm(s);
  const notify = (m) => window.notify?.(m);
  const current = () => (typeof project !== "undefined" ? project : null);

  // ── Almacén local de la instalación: identificador, clave de firma (no exportable) y libro de lo que se ha visto ─────────
  let dbp = null;
  function db() {
    dbp ||= new Promise((resolve, reject) => {
      const request = indexedDB.open("codego-identity", 2);
      request.onupgradeneeded = () => { for (const name of ["kv", "keys", "ledger"]) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return dbp;
  }
  const idb = {
    get: (store, key) => db().then((d) => new Promise((res, rej) => { const q = d.transaction(store).objectStore(store).get(key); q.onsuccess = () => res(q.result ?? null); q.onerror = () => rej(q.error); })),
    put: (store, key, value) => db().then((d) => new Promise((res, rej) => { const t = d.transaction(store, "readwrite"); t.objectStore(store).put(value, key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); })),
  };
  let installPromise = null;
  function installId() {
    installPromise ||= (async () => {
      let fromLs = null;
      try { fromLs = localStorage.getItem(STORE.install); } catch {}
      const fromCookie = (document.cookie.match(/(?:^|;\s*)codego_install=([\w-]+)/) || [])[1] || null;
      const fromIdb = await idb.get("kv", "install").catch(() => null);
      const id = fromLs || fromCookie || fromIdb || window.crypto?.randomUUID?.() || `i-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      try { localStorage.setItem(STORE.install, id); } catch {}
      try { document.cookie = `codego_install=${id}; max-age=63072000; path=/; SameSite=Lax`; } catch {}
      idb.put("kv", "install", id).catch(() => {});
      return id;
    })();
    return installPromise;
  }
  // Clave de firma de esta instalación: se crea una vez y no se puede exportar (sólo firmar).
  let keyPromise = null;
  function keyRef() {
    keyPromise ||= (async () => {
      try {
        let rec = await idb.get("keys", "active").catch(() => null);
        if (!rec?.privateKey) {
          const fresh = await I.generateKey();
          if (!fresh) return null;
          rec = { kid: fresh.kid, jwk: fresh.jwk, privateKey: fresh.privateKey, creada: fresh.creada };
          await idb.put("keys", "active", rec).catch(() => {});
        }
        return { kid: rec.kid, jwk: rec.jwk, privateKey: rec.privateKey };
      } catch { return null; }
    })();
    return keyPromise;
  }

  // ── Datos del equipo: sistema, modelo, marca, navegador, pantalla, procesador, tarjeta gráfica ───────────────────────
  const MODEL_BRANDS = [[/^(SM-|GT-|SCH-|SGH-)/, "Samsung"], [/^Pixel/i, "Google"], [/^(Redmi|POCO|M\d{4}|2\d{3}[A-Z]{2,}|MI )/i, "Xiaomi"], [/^(CPH|PHB|PGT|PCS)/, "OPPO"], [/^RMX/, "realme"], [/^(V\d{4}|vivo)/i, "vivo"], [/^(moto|XT\d)/i, "Motorola"], [/^(LM-|LG-)/, "LG"], [/^(iPhone|iPad)/, "Apple"], [/^KF/, "Amazon"], [/^(HUAWEI|ANE-|ELE-|VOG-)/i, "Huawei"], [/^(TB-|Lenovo)/i, "Lenovo"]];
  const osVendor = (platform) => (/windows/i.test(platform) ? "Microsoft" : /mac|ios|iphone|ipad/i.test(platform) ? "Apple" : /android|chrome ?os|cros/i.test(platform) ? "Google" : /linux/i.test(platform) ? "Linux" : "");
  async function collectDevice() {
    const nav = navigator, uad = nav.userAgentData;
    let high = {};
    try { high = (await uad?.getHighEntropyValues?.(["platformVersion", "architecture", "bitness", "model", "fullVersionList"])) || {}; } catch {}
    let gpu = "", glHash = "";
    try {
      const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl"), ext = gl?.getExtension("WEBGL_debug_renderer_info");
      if (ext) gpu = `${gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)} / ${gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}`.slice(0, 140);
      if (gl) glHash = I.sha256([gl.getParameter(gl.VERSION), gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_VERTEX_ATTRIBS), gl.getSupportedExtensions()?.join(",")].join("|")).slice(0, 12);
    } catch {}
    let canvasHash = "";
    try {
      const c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = 220; c.height = 40;
      g.textBaseline = "top"; g.font = "16px Arial"; g.fillStyle = "#e23"; g.fillRect(8, 6, 90, 22); g.fillStyle = "#145"; g.fillText("CodeGO ✓ Industrial Ωñ", 4, 8);
      canvasHash = I.sha256(c.toDataURL()).slice(0, 12);
    } catch {}
    const plataforma = [uad?.platform || nav.platform || "", high.platformVersion || ""].join(" ").trim();
    const modelo = high.model || "";
    return {
      plataforma, fabricanteSO: osVendor(plataforma || nav.userAgent), arquitectura: [high.architecture, high.bitness].filter(Boolean).join("-"),
      modelo, marca: MODEL_BRANDS.find(([re]) => re.test(modelo))?.[1] || "",
      navegador: (high.fullVersionList || uad?.brands || []).filter((b) => !/not.?a.?brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`).slice(0, 3).join(", ") || String(nav.userAgent).slice(0, 120),
      agente: String(nav.userAgent).slice(0, 220), idioma: nav.language || "", zona: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      pantalla: `${screen.width}x${screen.height}@${window.devicePixelRatio || 1}`, nucleos: nav.hardwareConcurrency || 0, memoriaGB: nav.deviceMemory || 0, tactil: nav.maxTouchPoints || 0,
      gpu, huellaGrafica: [glHash, canvasHash].filter(Boolean).join("-"),
      automatizado: Boolean(nav.webdriver), instalada: matchMedia("(display-mode: standalone)").matches, app: APP, sitio: location.host,
    };
  }
  const short = (text, n) => (String(text).length > n ? `${String(text).slice(0, n - 1).trim()}…` : String(text));
  const describeDevice = (e = {}, declared = "") => [declared, [e.marca, e.modelo].filter(Boolean).join(" "), e.plataforma, e.navegador && short(String(e.navegador).split(",")[0], 28), e.gpu && short(String(e.gpu).split("/").pop().replace(/^ANGLE \(/, "").trim(), 34)].filter(Boolean).join(" · ");

  // ── Reloj del servidor (si hay Internet): delata relojes cambiados a mano ───────────────────────────────────────────
  let skewCache = { at: 0, value: null };
  async function skew() {
    if (!navigator.onLine || api.automation) return null;
    if (Date.now() - skewCache.at < SESSION_GAP) return skewCache.value;
    skewCache.at = Date.now();
    try {
      const t0 = Date.now(), res = await fetch(location.pathname, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout?.(2500) });
      const date = res.headers.get("date");
      skewCache.value = date ? Math.round((new Date(date).getTime() - (t0 + Date.now()) / 2) / 1000) : null;
    } catch { skewCache.value = null; }
    return skewCache.value;
  }

  // ── Alumno: nombre, equipo y clave personal ─────────────────────────────────────────────────────────────────────────
  const registry = () => readJson(STORE.students, {});
  const remembered = () => readJson(STORE.last, {});
  const PRIVACY = `<details class="kit-details"><summary>¿Qué se guarda en el archivo y para qué?</summary><ul class="kit-list">
    <li>Tu nombre (y matrícula y grupo, si los escribes) y la marca y modelo del equipo que declaras.</li>
    <li>Datos que lee el navegador: sistema operativo, modelo, navegador, idioma, zona horaria, tamaño de pantalla, procesador y tarjeta gráfica.</li>
    <li>Un identificador anónimo de esta instalación y una clave de firma que no sale de este navegador.</li>
    <li>Una prueba de tu clave personal (nunca la clave) y la fecha de creación, de cada guardado, de cada sesión y de cada revisión con El Supervisor.</li></ul>
    <p>Todo queda <strong>dentro del archivo .ladder</strong>, en este equipo. <strong>Nada se envía por Internet.</strong> Sirve para que tu docente compruebe la autoría de las entregas y para que tu trabajo sea reconocido como tuyo. Si compartes el archivo, la huella viaja con él.</p></details>`;
  let autoPin = null;
  const automationPin = () => (autoPin ||= I.pinProof("prueba-automatica", { iterations: 1000 }));
  const rememberStudent = (who) => {
    writeJson(STORE.students, { ...registry(), [norm(who.nombre)]: { nombre: who.nombre, matricula: who.matricula || "", grupo: who.grupo || "", equipo: who.equipo || "", pin: who.pin } });
    writeJson(STORE.last, { nombre: who.nombre, matricula: who.matricula || "", grupo: who.grupo || "", equipo: who.equipo || "" });
    try { sessionStorage.setItem(STORE.pinOk, JSON.stringify({ n: norm(who.nombre), t: Date.now() })); } catch {}
  };
  const pinRecent = (name) => { try { const r = JSON.parse(sessionStorage.getItem(STORE.pinOk) || "null"); return Boolean(r && r.n === norm(name) && Date.now() - r.t < PIN_MEMORY); } catch { return false; } };

  const askPin = ({ title, message, repeat = false, eyebrow = "CLAVE PERSONAL", cancel = "Cancelar", warning = "" }) => Kit.open({
    id: "pin-dialog", eyebrow, title, message, html: warning ? `<p class="kit-error-line" role="alert">${esc(warning)}</p>` : "",
    fields: [
      { name: "clave", label: "Clave personal", type: "password", required: true, autocomplete: repeat ? "new-password" : "current-password", maxLength: 64, validate: repeat ? I.checkPin : undefined },
      ...(repeat ? [{ name: "repite", label: "Repite la clave", type: "password", required: true, autocomplete: "new-password", maxLength: 64, validate: (v, all) => (v === all.clave ? "" : "Las dos claves no coinciden.") }] : []),
    ],
    ok: "Continuar", cancel, dismissible: Boolean(cancel),
  });
  // Pide la clave y la comprueba contra una prueba guardada; devuelve true / false (cancelado o demasiados intentos).
  async function proveKey(proof, { title, message, cancel = "Cancelar" }) {
    for (let attempt = 0; attempt < PIN_TRIES; attempt++) {
      const got = await askPin({ title, message, cancel, warning: attempt ? `Clave incorrecta. Te quedan ${PIN_TRIES - attempt} intento${PIN_TRIES - attempt === 1 ? "" : "s"}.` : "" });
      if (!got) return false;
      if (await I.pinCheck(got.clave, proof)) return true;
    }
    return false;
  }

  async function askStudent({ reason = "", allowCancel = true, title = "¿Quién va a trabajar en este archivo?" } = {}) {
    if (api.automation) {
      const who = { nombre: api.automation.nombre, matricula: api.automation.matricula || "", grupo: api.automation.grupo || "", equipo: api.automation.equipo || "Equipo de pruebas automáticas", pin: await automationPin() };
      rememberStudent(who);
      return who;
    }
    const last = remembered();
    let detectedEquipo = "";
    try {
      const dev = await collectDevice();
      const parts = [
        [dev.marca, dev.modelo].filter(Boolean).join(" "),
        dev.plataforma && !dev.modelo?.includes(dev.plataforma) ? dev.plataforma : "",
        dev.navegador ? String(dev.navegador).split(",")[0].trim() : "",
        dev.gpu ? String(dev.gpu).split("/").pop().replace(/^ANGLE \(/, "").replace(/\)$/, "").trim().slice(0, 24) : ""
      ].filter(Boolean);
      detectedEquipo = parts.join(" · ").slice(0, 78);
    } catch {}
    for (;;) {
      const who = await Kit.open({
        id: "student-dialog", eyebrow: "IDENTIFICACIÓN DEL ARCHIVO", title,
        message: reason || "Cada archivo lleva el nombre de quien lo creó y el equipo donde se hizo. Escribe tu nombre completo, como aparece en la lista de tu grupo.",
        html: PRIVACY,
        fields: [
          { name: "nombre", label: "Nombre completo", value: last.nombre || "", required: true, autocomplete: "name", validate: (v) => I.checkName(v) },
          { name: "matricula", label: "Matrícula (opcional)", value: last.matricula || "", maxLength: 30 },
          { name: "grupo", label: "Grupo (opcional)", value: last.grupo || "", maxLength: 30 },
          { name: "equipo", label: "Equipo: marca y modelo", value: last.equipo || detectedEquipo || "", placeholder: "Lenovo IdeaPad 3, MacBook Air M1, Samsung Galaxy Tab…", required: true, maxLength: 80, validate: (v) => I.checkEquipment(v) },
        ],
        ok: "Continuar", cancel: allowCancel ? "Cancelar" : "", dismissible: allowCancel,
      });
      if (!who) return null;
      const known = registry()[norm(who.nombre)];
      let pin;
      if (known) {
        // Ese nombre ya trabajó en este equipo: se pide su clave (evita que alguien se haga pasar por otra persona).
        if (pinRecent(who.nombre) || await proveKey(known.pin, { title: `Clave de ${who.nombre.split(" ")[0]}`, message: `${who.nombre} ya trabajó en este equipo. Escribe su clave personal para continuar. Si no eres esa persona, vuelve y escribe tu propio nombre.`, cancel: "Volver" })) pin = known.pin;
        else continue;
      } else {
        const created = await askPin({ title: "Crea tu clave personal", message: "Sirve para demostrar que eres tú si abres tu archivo en otro equipo. Usa al menos 8 caracteres con letras y números (o una frase larga) y anótala: no se puede recuperar. No se envía a ningún lado.", repeat: true, cancel: "Volver" });
        if (!created) continue;
        pin = await I.pinProof(created.clave);
      }
      const done = { ...who, pin };
      rememberStudent(done);
      return done;
    }
  }

  // ── Cadena: añadir bloques, firmarlos, marcar el programa y guardar ─────────────────────────────────────────────────
  let queue = Promise.resolve(), lastTokens = null;
  const serial = (fn) => { const run = queue.then(fn, fn); queue = run.catch(() => {}); return run; };
  const persist = () => { try { window.storeProject?.(); } catch {} };
  async function ledgerPut(huella) {
    try { await idb.put("ledger", huella.archivo, { n: huella.cadena.at(-1).n, h: huella.cadena.at(-1).h, t: Date.now(), tokens: lastTokens ? [...lastTokens] : null }); } catch {}
  }
  // Añade un bloque a la huella del proyecto, lo firma con la clave de esta instalación y renueva las marcas ocultas.
  function commit(target, ev, d = {}, { coalesce = false } = {}) {
    return serial(async () => {
      if (!target?.huella) return false;
      const key = await keyRef(), llave = key && { kid: key.kid, jwk: key.jwk };
      const next = I.record(target.huella, ev, { ...d, inst: d.inst || key?.kid || await installId() }, I.contentHash(target), { llave, coalesce });
      if (key) await I.sign(next, key);
      target.huella = next;
      I.embedMarks(target, next);
      paint(target);
      persist();
      ledgerPut(next);
      return true;
    });
  }

  // ── Sellar un proyecto con su dueño ─────────────────────────────────────────────────────────────────────────────────
  async function stamp(target, { tipo = "proyecto", practica = null, titulo = "", ancestro = null, procedencia = null, reason = "", allowCancel = true } = {}) {
    const who = await askStudent({ reason, allowCancel });
    if (!who) return false;
    const [instalacion, equipo, key] = await Promise.all([installId(), collectDevice(), keyRef()]);
    if (api.automation) equipo.automatizado = true;
    I.stripAllMarks(target);
    const huella = I.create({
      nombre: who.nombre, matricula: who.matricula, grupo: who.grupo, tipo, practica, titulo: titulo || target.nombre, inicio: tipo === "practica" ? I.contentHash(target) : "",
      equipo, declarado: who.equipo, instalacion, contenido: I.contentHash(target), pin: who.pin, llave: key && { kid: key.kid, jwk: key.jwk }, ancestro, procedencia,
    });
    if (key) await I.sign(huella, key);
    target.huella = huella;
    I.embedMarks(target, huella);
    fresh(target);
    paint(target);
    persist();
    ledgerPut(huella);
    return true;
  }

  // ── Actividad: se anota por sesiones (no por cada cambio) ───────────────────────────────────────────────────────────
  let session = { desde: Date.now(), ediciones: 0, seg: 0, ultima: 0, flushed: Date.now() };
  const counters = { p: 0, k: 0, a: 0 };
  let downAt = null;
  document.addEventListener("pointerdown", (e) => { if (e.isTrusted && e.target.closest?.(".workbench, .workspace-tabs")) { counters.p++; downAt = { x: e.clientX, y: e.clientY }; } }, true);
  document.addEventListener("pointerup", (e) => { if (e.isTrusted && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) counters.a++; downAt = null; }, true);
  document.addEventListener("keydown", (e) => { if (e.isTrusted && !e.repeat) counters.k++; }, true);
  // Punto de partida de las cuentas de trabajo: el programa tal como está ahora.
  function fresh(target) {
    lastTokens = I.tokens(target);
    session = { desde: Date.now(), ediciones: 0, seg: 0, ultima: 0, flushed: Date.now() };
    counters.p = counters.k = counters.a = 0;
  }
  function flushSession(target, force = false) {
    if (!target?.huella || !session.ediciones) return Promise.resolve();
    if (!force && Date.now() - session.flushed < SESSION_GAP) return Promise.resolve();
    const snapshot = { ...session }, act = { ...counters };
    session = { desde: Date.now(), ediciones: 0, seg: 0, ultima: 0, flushed: Date.now() };
    counters.p = counters.k = counters.a = 0;
    return skew().then((offset) => {
      const { mas, menos, tokens } = I.delta(lastTokens, target);
      lastTokens = tokens;
      return commit(target, "sesion", { ediciones: snapshot.ediciones, seg: Math.round(snapshot.seg), act, mas, menos, desde: new Date(snapshot.desde).toISOString(), ...(offset !== null && Math.abs(offset) > 2 ? { desfase: offset } : {}) }, { coalesce: true });
    });
  }
  // Se llama tras cada cambio hecho por el alumno; si el proyecto aún no tiene dueño lo pide en ese momento.
  async function edited(target) {
    if (!target.huella) {
      await stamp(target, { tipo: "proyecto", reason: "Este proyecto todavía no tiene dueño. Antes de seguir, escribe tu nombre y el equipo en que trabajas: quedarán sellados en el archivo.", allowCancel: false });
      return;
    }
    const now = Date.now();
    session.ediciones++;
    if (session.ultima) session.seg += Math.min(ACTIVE_CAP, (now - session.ultima) / 1000);
    session.ultima = now;
    flushSession(target).catch(() => {});
  }
  // Elementos pegados de otro archivo (el portapapeles recuerda de qué archivo vienen).
  function pasted(target, { desde, n = 1 }) {
    if (!target?.huella) return;
    commit(target, "pegado", { desde: String(desde || "").slice(0, 36), n });
  }
  // Tras abrir un proyecto: punto de partida de las cuentas y aviso si este equipo ya había guardado una versión más nueva.
  async function loaded(target) {
    fresh(target);
    const h = target.huella;
    paint(target);
    if (!h) return;
    const head = h.cadena.at(-1), seen = await idb.get("ledger", h.archivo).catch(() => null);
    if (seen && (seen.n > head.n || (seen.n === head.n && seen.h !== head.h))) notify(seen.n > head.n ? "Este archivo es una versión anterior a la que guardaste en este equipo." : "Este archivo se bifurcó de la versión que guardaste en este equipo.");
    else if (seen?.h === head.h && seen.tokens) lastTokens = new Map(seen.tokens);
  }

  // ── Al abrir un proyecto: comprobar la huella y decidir de quién es ─────────────────────────────────────────────────
  const originOf = (h, altered = false) => ({ archivo: h.archivo, alumno: h.alumno.nombre, sello: h.cadena.at(-1)?.h || "", n: h.cadena.at(-1)?.n ?? -1, alterada: altered });
  const asCopy = (parsed, h, reason, altered = false) => stamp(parsed, { tipo: "importado", practica: h.origen?.practica || null, titulo: h.origen?.titulo || parsed.nombre, ancestro: altered ? null : h, procedencia: originOf(h, altered), reason, allowCancel: true });
  // Devuelve false si el alumno cancela (no se abre nada).
  async function adopt(parsed, options = {}) {
    const h = parsed.huella;
    if (!h) {
      const marks = I.scanMarks(parsed);
      if (marks.total) {
        const origin = marks.archivos[0];
        const go = await Kit.confirm({
          id: "marks-dialog", eyebrow: "HUELLA ELIMINADA", tone: "danger", title: "Este archivo perdió su huella",
          message: `Alguien borró la huella de autoría de este archivo, pero el programa conserva marcas ocultas de un archivo anterior (código ${origin.archivo.slice(0, 8)}${origin.dueno ? `, dueño ${origin.dueno}` : ""}). Se abrirá como copia de ese archivo: tu nombre, tu equipo y tu clave quedan registrados y la procedencia queda anotada.`,
          ok: "Abrir como copia", cancel: "No abrir",
        });
        if (!go) return false;
        return stamp(parsed, { tipo: "importado", titulo: parsed.nombre, procedencia: { archivo: origin.archivo, alumno: "", sello: "", n: -1, reconstruida: true, alterada: false }, reason: "Vas a crear tu copia del archivo del que viene este programa. Escribe tus datos.", allowCancel: true });
      }
      return stamp(parsed, { tipo: options.tipo || "importado", titulo: parsed.nombre, reason: options.tipo === "recreativo" ? "Cada archivo lleva el nombre de quien lo trabaja. Escribe tus datos para empezar este recreativo." : "Este archivo no tiene dueño registrado (es anterior a esta versión, viene de otra fuente o se le quitó la huella). Escribe tus datos para abrirlo como tu copia.", allowCancel: true });
    }
    const check = await I.verifyAll(parsed), me = remembered();
    const install = await installId(), key = await keyRef();
    const altered = check.estado === "alterada";
    const sameName = Boolean(me.nombre && norm(me.nombre) === norm(h.alumno.nombre));
    const trusted = Boolean(key && h.llaves?.[key.kid]) || h.instalacion === install;
    // Ya es suyo y este equipo ya lo ha escrito antes: seguir sin preguntar.
    if (!altered && sameName && trusted) {
      if (check.estado === "editado-fuera" && !options.trusted) {
        notify("El programa de este archivo cambió fuera de CodeGO desde su último guardado. Queda anotado en la huella.");
        await commit(parsed, "externo", { antes: h.cadena.at(-1).c });
      }
      return true;
    }
    // Mismo nombre pero en otro equipo, o archivo de otra persona: se puede continuar sólo demostrando la clave del dueño.
    const continueAsOwner = async () => {
      const proven = api.automation ? norm(api.automation.nombre) === norm(h.alumno.nombre) : await proveKey(h.pin, { title: `Clave de ${h.alumno.nombre.split(" ")[0]}`, message: `Para seguir con el archivo de ${h.alumno.nombre} en este equipo, escribe su clave personal. Si no la recuerdas o no eres esa persona, crea tu propia copia.`, cancel: "Volver" });
      if (!proven) return false;
      const equipo = await collectDevice();
      if (api.automation) equipo.automatizado = true;
      let declared = sameName ? me.equipo || "" : "";
      if (!declared && !api.automation) {
        const autoEquipo = [[equipo.marca, equipo.modelo].filter(Boolean).join(" "), equipo.plataforma && !equipo.modelo?.includes(equipo.plataforma) ? equipo.plataforma : "", equipo.navegador ? String(equipo.navegador).split(",")[0].trim() : ""].filter(Boolean).join(" · ").slice(0, 78);
        declared = (await Kit.ask({ id: "device-dialog", eyebrow: "NUEVO EQUIPO", title: "¿En qué equipo estás ahora?", message: "Este archivo se creó en otro equipo. Escribe la marca y el modelo de este para anotarlo.", field: { label: "Equipo: marca y modelo", value: autoEquipo, required: true, maxLength: 80, validate: I.checkEquipment }, ok: "Continuar", cancel: "", dismissible: false })) || "";
      }
      rememberStudent({ nombre: h.alumno.nombre, matricula: h.alumno.matricula, grupo: h.alumno.grupo, equipo: declared || "Equipo de pruebas automáticas", pin: h.pin });
      await commit(parsed, "abrir", { como: "mio", clave: true, equipo, declarado: declared });
      return true;
    };
    const choice = await Kit.open({
      id: "owner-dialog", eyebrow: altered ? "HUELLA ALTERADA" : "ARCHIVO DE OTRA PERSONA O EQUIPO", tone: altered ? "danger" : "",
      title: altered ? "La huella de este archivo no es válida" : sameName ? `Este archivo de ${h.alumno.nombre} se creó en otro equipo` : `Este archivo es de ${h.alumno.nombre}`,
      message: altered
        ? `La huella de autoría fue modificada fuera de CodeGO (${check.problemas[0]}). Puedes abrirlo como tu copia: se anotará de dónde viene.`
        : `Lo creó «${h.alumno.nombre}»${h.alumno.grupo ? ` (grupo ${h.alumno.grupo})` : ""} el ${new Date(h.creado).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" })} en ${describeDevice(h.equipo, h.declarado?.equipo) || "otro equipo"}.${me.nombre && !sameName ? ` En este equipo trabaja ${me.nombre}.` : ""}\n\nSi eres ${h.alumno.nombre.split(" ")[0]}, demuestra tu clave personal para continuar. Si no, crea tu propia copia: se guarda tu nombre y se conserva, firmada, la cadena completa de quién viene.`,
      actions: [
        { id: "copy", label: "Crear mi copia con mi nombre", kind: "primary" },
        ...(altered ? [] : [{ id: "mine", label: `Soy ${h.alumno.nombre.split(" ")[0]}: continuar con mi clave` }]),
        { id: "cancel", label: "No abrir" },
      ],
      dismissible: true,
    });
    if (!choice || choice === "cancel") return false;
    if (choice === "mine") {
      if (await continueAsOwner()) return true;
      notify("No se pudo demostrar la clave del dueño. Puedes crear tu propia copia.");
      return adopt(parsed, options);
    }
    return asCopy(parsed, h, `Vas a crear tu copia del archivo de ${h.alumno.nombre}. Escribe tus datos: el archivo original queda anotado y firmado como procedencia.`, altered);
  }

  // ── Guardados y revisiones ──────────────────────────────────────────────────────────────────────────────────────────
  async function recordSave(target) {
    if (!target.huella && !(await stamp(target, { tipo: "proyecto", reason: "Antes de guardar el archivo necesita su dueño: escribe tus datos.", allowCancel: true }))) return false;
    await flushSession(target, true);
    const { mas, menos, tokens } = I.delta(lastTokens, target);
    lastTokens = tokens;
    const offset = await skew();
    await commit(target, "guardar", { mas, menos, bytes: JSON.stringify(target).length, pantalla: `${screen.width}x${screen.height}`, ...(offset !== null && Math.abs(offset) > 2 ? { desfase: offset } : {}) });
    return true;
  }
  // Resultado de una revisión del Supervisor: queda firmado y ligado al programa exacto que se revisó (el bloque lleva su huella de contenido).
  async function recordReview(target, result) {
    if (!target?.huella) return;
    await flushSession(target, true);
    const previous = I.summary(target.huella).revisiones.filter((r) => r.practica === result.practica).length;
    const log = Array.isArray(result.registro) ? result.registro.slice(0, 120) : [];
    const sustos = result.sustos ?? 0, de = result.de ?? result.pasos ?? 0;
    await commit(target, "revision", {
      practica: result.practica, ok: Boolean(result.ok), sustos, seg: result.seg ?? 0, pasos: result.pasos ?? 0, de, perfecta: Boolean(result.ok && sustos === 0 && (result.pasos ?? de) >= de),
      intento: previous + 1, registro: log, evidencia: I.sha256(`${I.canonical(log)}|${I.contentHash(target)}|${result.practica}`),
    });
  }

  // ── Insignia, panel y marca de agua ─────────────────────────────────────────────────────────────────────────────────
  function paint(target) {
    const badge = document.getElementById("identity-badge"), h = target?.huella;
    const owner = document.getElementById("workspace-content");
    if (!badge) return;
    badge.hidden = !h;
    if (owner) owner.dataset.owner = h ? `${h.alumno.nombre} · ${h.archivo.slice(0, 6)}${h.origen?.practica ? ` · P${h.origen.practica}` : ""}` : "";
    if (!h) return;
    const sup = I.summary(h, target).supervisor;
    badge.dataset.supervisor = sup.perfecta ? (sup.vigente ? "perfecta" : "cambiada") : sup.intentos ? "intentos" : "pendiente";
    badge.querySelector("span").textContent = `${h.alumno.nombre.split(" ")[0]}${sup.perfecta && sup.vigente ? " · 100 %" : ""}`;
    badge.title = `Archivo de ${h.alumno.nombre} · ${h.archivo.slice(0, 8)}. ${sup.perfecta ? (sup.vigente ? "El Supervisor lo aprobó al 100 %." : "Aprobó al 100 %, pero el programa cambió después.") : "Aún sin aprobar al 100 % con El Supervisor."} Clic para ver su huella de autoría.`;
  }
  const verdictText = {
    integra: ["ok", "Huella íntegra: la cadena de bloques, las firmas y el programa coinciden."],
    "editado-fuera": ["warn", "El programa cambió fuera de CodeGO desde el último bloque sellado."],
    alterada: ["bad", "Huella alterada: algún dato fue modificado fuera de CodeGO."],
    "sin-huella": ["warn", "El archivo no tiene huella."],
  };
  async function report(target) {
    const h = target.huella, s = I.summary(h, target), v = await I.verifyAll(target);
    const date = (t) => new Date(t).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" });
    const sup = s.supervisor;
    const text = [
      `Archivo: ${target.nombre} (${h.archivo})`,
      `Alumno: ${h.alumno.nombre}${h.alumno.matricula ? ` · matrícula ${h.alumno.matricula}` : ""}${h.alumno.grupo ? ` · grupo ${h.alumno.grupo}` : ""}`,
      `Equipo de creación: ${describeDevice(h.equipo, h.declarado?.equipo)}`,
      `Origen: ${h.origen.tipo}${h.origen.practica ? ` · práctica ${h.origen.practica}` : ""}${h.origen.titulo ? ` · ${h.origen.titulo}` : ""}`,
      `Creado: ${h.creado} · última actividad: ${s.ultima}`,
      `Equipos: ${s.equipos.length} · guardados: ${s.guardados} · sesiones: ${s.sesiones} · tiempo activo: ${Math.round(s.segundos / 60)} min · bloques: ${s.eventos}`,
      `Supervisor: ${sup.perfecta ? `100 % aprobado (${sup.pasos}/${sup.de} pasos, ${sup.sustos} sustos)${sup.vigente ? ", vigente para el programa actual" : ", pero el programa cambió después"}` : sup.intentos ? `${sup.intentos} intento(s), sin aprobar al 100 %` : "sin revisar"}`,
      s.procedencia ? `Procedencia: copia del archivo ${s.procedencia.archivo || "?"} de «${s.procedencia.alumno || "?"}»` : "",
      `Integridad: ${v.estado}${v.firmada ? " · firmada" : " · sin todas las firmas"}${v.problemas.length ? ` · ${v.problemas.join(" | ")}` : ""}`,
      `Sello final: ${h.cadena.at(-1).h}`,
    ].filter(Boolean).join("\n");
    return { h, s, v, date, sup, text };
  }
  async function showPanel() {
    const target = current();
    if (!target?.huella) return;
    await flushSession(target, true);
    const r = await report(target);
    const [tone, label] = r.v.ok ? (r.v.coincide ? verdictText.integra : ["ok", "Huella íntegra. Hay cambios recientes que se sellarán al guardar el archivo."]) : verdictText.alterada;
    const supText = r.sup.perfecta
      ? `<strong>✔ Aprobado al 100 %</strong> · ${r.sup.pasos}/${r.sup.de} pasos · ${r.sup.sustos} sustos · ${esc(r.date(r.sup.cuando))}${r.sup.vigente ? " · <em>corresponde al programa actual</em>" : ' · <strong class="identity-warn">el programa cambió después de aprobar</strong>'}`
      : r.sup.intentos ? `${r.sup.intentos} revisión(es) sin llegar al 100 % (mejor: ${r.sup.mejorSustos} sustos)` : "Todavía sin revisar con El Supervisor";
    const rows = [
      ["Alumno", `${esc(r.h.alumno.nombre)}${r.h.alumno.matricula ? ` · ${esc(r.h.alumno.matricula)}` : ""}${r.h.alumno.grupo ? ` · grupo ${esc(r.h.alumno.grupo)}` : ""}`],
      ["Archivo", `<code>${esc(r.h.archivo.slice(0, 8))}</code> · creado ${esc(r.date(r.h.creado))}`],
      ["Equipo", esc(describeDevice(r.h.equipo, r.h.declarado?.equipo) || "—")],
      ["Origen", `${esc({ practica: "Práctica", proyecto: "Proyecto nuevo", recreativo: "Recreativo", importado: "Copia importada" }[r.h.origen.tipo] || r.h.origen.tipo)}${r.h.origen.practica ? ` ${esc(r.h.origen.practica)}` : ""}${r.h.origen.titulo ? ` · ${esc(r.h.origen.titulo)}` : ""}`],
      ["Supervisor", supText],
      ["Actividad", `${r.s.equipos.length} equipo${r.s.equipos.length === 1 ? "" : "s"} · ${r.s.guardados} guardado${r.s.guardados === 1 ? "" : "s"} · ${Math.max(0, Math.round(r.s.segundos / 60))} min activos · ${r.s.eventos} bloques ${r.v.firmada ? "firmados" : "(sin todas las firmas)"}`],
      ...(r.s.equipos.length > 1 ? [["Otros equipos", r.s.equipos.slice(1).map((e) => esc([e.declarado, e.plataforma, e.navegador].filter(Boolean).join(" · ") || e.k)).join("<br>")]] : []),
      ...(r.s.linaje.length ? [["Linaje", r.s.linaje.map((a) => `Copia de ${esc(a.alumno || "?")} (<code>${esc(a.archivo.slice(0, 8))}</code>)`).join("<br>")]] : []),
    ];
    const action = await Kit.open({
      id: "identity-dialog", eyebrow: "HUELLA DE AUTORÍA", title: "Quién hizo este archivo", wide: true,
      html: `<p class="identity-state is-${tone}">${esc(label)}</p>${r.v.problemas.length ? `<ul class="kit-list">${r.v.problemas.slice(0, 4).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}${r.v.avisos.length ? `<ul class="kit-list identity-notes">${r.v.avisos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}<dl class="identity-grid">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>${PRIVACY}<p class="kit-note">Docentes: el <a href="verificador/" target="_blank" rel="noopener">verificador de entregas</a> revisa varios archivos a la vez, sin Internet.</p>`,
      actions: [{ id: "copy", label: "Copiar informe" }, { id: "fork", label: "Crear copia con mi nombre" }, { id: "close", label: "Cerrar", kind: "primary" }],
    });
    if (action === "copy") {
      try { await navigator.clipboard.writeText(r.text); notify("Informe copiado."); } catch { notify("No se pudo copiar automáticamente."); }
    } else if (action === "fork") {
      const copy = JSON.parse(JSON.stringify(target)), original = target.huella;
      delete copy.huella;
      if (await stamp(copy, { tipo: "importado", practica: original.origen.practica, titulo: original.origen.titulo || target.nombre, ancestro: original, procedencia: originOf(original), reason: "Crear tu copia: escribe tus datos. El archivo original queda anotado y firmado como procedencia.", allowCancel: true })) {
        target.huella = copy.huella;
        I.embedMarks(target, copy.huella);
        persist();
        paint(target);
        notify("Copia creada con tu nombre. El archivo original queda anotado como procedencia.");
      }
    }
  }

  // ── Constancia de revisión aprobada (imprimible; la verifica el docente con el archivo .ladder) ────────────────────────
  function certificateHtml(target, result, practice, title, r) {
    const h = target.huella, when = new Date().toLocaleString("es", { dateStyle: "long", timeStyle: "short" }), perfect = r.sup.perfecta && r.sup.vigente;
    return `<article class="constancia" aria-label="Constancia de revisión">
      <p class="constancia-kicker">CodeGO Industrial · Laboratorio de automatización</p>
      <h3>Constancia de revisión</h3>
      <p class="constancia-lead">El Supervisor revisó la máquina de <strong>${esc(h.alumno.nombre)}</strong>${h.alumno.matricula ? ` (matrícula ${esc(h.alumno.matricula)})` : ""}${h.alumno.grupo ? `, grupo ${esc(h.alumno.grupo)}` : ""}, y el resultado fue:</p>
      <p class="constancia-result ${result.approved ? "is-ok" : "is-bad"}">${result.approved ? (perfect ? "REVISIÓN APROBADA AL 100 %" : "REVISIÓN APROBADA") : "REVISIÓN NO SUPERADA"}</p>
      <dl class="identity-grid">
        <dt>Práctica</dt><dd>${esc(practice)} · ${esc(title)}</dd>
        <dt>Pasos de la revisión</dt><dd>${r.sup.pasos || result.steps} de ${r.sup.de || result.steps}</dd>
        <dt>Sustos y desperdicios</dt><dd>${result.incidents}</dd>
        <dt>Duración de la prueba</dt><dd>${result.seconds} s simulados</dd>
        <dt>Fecha</dt><dd>${esc(when)}</dd>
        <dt>Equipo</dt><dd>${esc(describeDevice(h.equipo, h.declarado?.equipo) || "—")}</dd>
        <dt>Archivo</dt><dd><code>${esc(h.archivo.slice(0, 8))}</code> · programa <code>${esc(h.cadena.at(-1).c.slice(0, 12))}</code> · sello <code>${esc(h.cadena.at(-1).h.slice(0, 16))}</code></dd>
        <dt>Integridad</dt><dd>${r.v.ok ? "Cadena de bloques íntegra" : "Huella con problemas"}${r.v.firmada ? " y firmada digitalmente" : ""}</dd>
        <dt>Revisiones del archivo</dt><dd>${r.s.revisiones.length} (${r.s.revisiones.filter((x) => x.perfecta).length} al 100 %)</dd>
      </dl>
      <p class="constancia-note">La revisión se hizo con el simulador del navegador. Es un ejercicio didáctico: no certifica seguridad industrial. Tu docente puede comprobar este resultado abriendo tu archivo .ladder en el verificador de entregas: la revisión queda firmada y ligada al programa exacto que se revisó.</p>
    </article>`;
  }
  async function certificate(result, practice) {
    const target = current();
    if (!target?.huella || !result) return;
    const item = (await window.ensureCatalogData?.())?.find((x) => x.id === String(practice).padStart(2, "0"));
    const r = await report(target);
    const html = certificateHtml(target, result, practice, item?.title || target.huella.origen?.titulo || `Práctica ${practice}`, r);
    await Kit.open({
      id: "certificate-dialog", eyebrow: "CONSTANCIA", title: "Constancia de revisión", wide: true, html,
      actions: [
        { id: "print", label: "Imprimir o guardar PDF", kind: "primary", keepOpen: true },
        { id: "html", label: "Descargar .html", keepOpen: true },
        { id: "close", label: "Cerrar" },
      ],
      onAction(id) {
        if (id === "print") window.print();
        if (id === "html") {
          const page = `<!doctype html><meta charset="utf-8"><title>Constancia P${esc(practice)} · ${esc(target.huella.alumno.nombre)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:32px auto;padding:0 20px;color:#101b30}h3{font-size:28px;margin:.2em 0}.constancia-kicker{font:700 12px/1 monospace;letter-spacing:.12em;color:#4a5a78}.constancia-result{font-weight:800;font-size:22px;padding:10px 14px;border-radius:8px}.is-ok{background:#d9f4e5;color:#0d6b3e}.is-bad{background:#fde8e6;color:#9b1c12}dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 18px}dt{color:#4a5a78;font-weight:600}dd{margin:0}.constancia-note{font-size:13px;color:#4a5a78;border-top:1px solid #d3dae6;padding-top:12px}</style>${html}`;
          const url = URL.createObjectURL(new Blob([page], { type: "text/html" }));
          const a = document.createElement("a");
          a.href = url;
          a.download = `constancia-P${practice}-${target.huella.alumno.nombre.replace(/[^\p{L}\d]+/gu, "_")}.html`;
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      },
    });
  }

  document.addEventListener("click", (event) => { if (event.target.closest("#identity-badge")) showPanel(); });
  document.addEventListener("visibilitychange", () => { const t = current(); if (document.hidden && t) flushSession(t, true).then(() => window.Autosave?.flush()).catch(() => {}); });
  document.addEventListener("DOMContentLoaded", () => { const t = current(); if (t) { fresh(t); paint(t); } });

  Object.assign(api, { installId, keyRef, collectDevice, describeDevice, askStudent, stamp, adopt, loaded, edited, pasted, recordSave, recordReview, flush: (t) => flushSession(t, true), paint, showPanel, report, remembered, certificate, normalizeName: norm });
  window.IdentityUI = api;
})();
