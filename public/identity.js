/* Huella de autoría de los archivos .ladder · núcleo (lógica pura, sin DOM ni red; lo usan la aplicación, el verificador del docente y las pruebas).
   Cada archivo lleva una cadena de bloques firmada desde su creación: quién lo creó, en qué equipo (sistema, marca/modelo, navegador, tarjeta
   gráfica), cada guardado, cada sesión de trabajo y cada revisión con El Supervisor. Cada bloque enlaza con el anterior (SHA-256) y lo firma la
   instalación que lo escribió (ECDSA P-256, clave no exportable). Una copia hereda la cadena completa de su origen. Además, marcas invisibles
   repartidas por el programa conservan el linaje aunque alguien borre el bloque de huella.
   Es trazabilidad, no un candado: todo ocurre sin servidor y sin enviar nada. Delata ediciones, copias y derivados; no puede impedir que
   alguien rehaga el programa a mano desde cero. */
(function (root) {
  "use strict";
  const VERSION = 2, CHAIN_MAX = 1500, ANCESTORS_MAX = 2, SESSION_COALESCE_MS = 10 * 60 * 1000;
  const PEPPER = "codego-industrial/huella/v2";
  const subtle = root.crypto?.subtle || null;

  // ── SHA-256 (FIPS 180-4): funciona también sin HTTPS, donde crypto.subtle no existe ──────────────────────────────────
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  function sha256Bytes(input) {
    const data = typeof input === "string" ? new TextEncoder().encode(input) : input;
    const len = data.length, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
    padded.set(data);
    padded[len] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 8, Math.floor(len / 0x20000000));
    view.setUint32(padded.length - 4, (len << 3) >>> 0);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        w[i] = (w[i - 16] + (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + w[i - 7] + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10))) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
        const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    const out = new Uint8Array(32), dv = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((x, i) => dv.setUint32(i * 4, x));
    return out;
  }
  const toHex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
  const sha256 = (input) => toHex(sha256Bytes(input));

  // base64url sin relleno (firmas y sales).
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function b64u(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "") + (i + 2 < bytes.length ? B64[n & 63] : "");
    }
    return out;
  }
  function unb64u(text) {
    const clean = String(text || "").replace(/[^A-Za-z0-9_-]/g, ""), out = [];
    let acc = 0, bits = 0;
    for (const ch of clean) { acc = (acc << 6) | B64.indexOf(ch); bits += 6; if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); } }
    return new Uint8Array(out);
  }
  const randomBytes = (n) => { const b = new Uint8Array(n); (root.crypto || require("node:crypto").webcrypto).getRandomValues(b); return b; };

  // JSON canónico: claves ordenadas, sin `undefined`. Es lo que se sella.
  function canonical(v) {
    if (v === null || v === undefined) return "null";
    if (typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  }
  const clip = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const uuid = () => root.crypto?.randomUUID?.() || `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const iso = (t) => new Date(t ?? Date.now()).toISOString();
  const norm = (t) => String(t || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

  // ── Contenido del programa, sin lo que cambia en cada carga (ids al azar, vista, medios, textos con marcas) ─────────
  function structure(project) {
    const rungs = (project?.rungs || []).map((r) => {
      const all = [...(r.elementos || []).map((e) => ({ e, branch: 0 })), ...(r.ramaParalela || []).map((e) => ({ e, branch: 1 }))];
      const order = [...all].sort((a, b) => a.branch - b.branch || (a.e.y || 0) - (b.e.y || 0) || (a.e.x || 0) - (b.e.x || 0) || String(a.e.tipo).localeCompare(String(b.e.tipo)) || String(a.e.direccion).localeCompare(String(b.e.direccion)));
      const index = new Map(order.map((o, k) => [o.e.id, k]));
      const node = (id) => (id === "L" || id === "R" ? id : index.get(id) ?? -1);
      return {
        e: order.map(({ e, branch }) => [branch, e.tipo, e.direccion, Math.round(e.x || 0), Math.round(e.y || 0), e.presetMs ?? null, e.presetCount ?? null, e.resetAddress || "", e.tag || ""]),
        w: (r.connections || []).map((c) => [node(c.from), node(c.to), c.fromPort ?? null, c.toPort ?? null]).sort((a, b) => canonical(a).localeCompare(canonical(b))),
      };
    });
    // Los rótulos de texto no son lógica de la máquina (y llevan marcas invisibles): no cuentan para el contenido.
    const plant = (project?.plant || []).filter((o) => o.type !== "label").map(({ id, ...rest }) => Object.fromEntries(Object.entries(rest).filter(([k]) => !/Id$|^holder$|^spawned$/.test(k)))).map((o) => canonical(o)).sort();
    const tabla = Object.fromEntries(Object.entries(project?.tablaMapeo || {}).map(([a, s]) => [a, { n: s.nombre, p: s.pin ?? null }]));
    return { board: project?.board || "", tabla, rungs, plant };
  }
  const contentHash = (project) => sha256(canonical(structure(project)));

  // ── Marcas invisibles de linaje ─────────────────────────────────────────────────────────────────────────────────────
  /* El linaje (id de archivo, dueño y archivo padre) se reparte, en caracteres invisibles, por varios textos del programa: comentarios de
     peldaños, comentarios de variables y rótulos de la planta. Si alguien borra el bloque de huella, estas marcas siguen delatando de dónde
     viene el archivo. No cambian lo que se ve ni cómo funciona el programa. */
  const ZW = ["​", "‌", "‍", "⁠"], MARK_START = "⁣", MARK_END = "⁤";
  const MARK_RE = new RegExp(`${MARK_START}[${ZW.join("")}]*${MARK_END}`, "g");
  function crc16(bytes) {
    let crc = 0xffff;
    for (const b of bytes) { crc ^= b << 8; for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff; }
    return crc;
  }
  const uuidToBytes = (id) => { const hex = String(id).replace(/[^0-9a-f]/gi, "").padEnd(32, "0").slice(0, 32); return Uint8Array.from(hex.match(/../g).map((x) => parseInt(x, 16))); };
  const bytesToUuid = (b) => { const h = toHex(b); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };
  const ownerTag = (name) => sha256Bytes(norm(name)).slice(0, 4);
  function markPayload({ archivo, alumno, padre }) {
    const out = new Uint8Array(16 + 4 + 8);
    out.set(uuidToBytes(archivo), 0);
    out.set(ownerTag(alumno || ""), 16);
    if (padre) out.set(uuidToBytes(padre).slice(0, 8), 20);
    return out;
  }
  function markEncode(payload) {
    const body = new Uint8Array(payload.length + 2);
    body.set(payload);
    const crc = crc16(payload);
    body[payload.length] = crc >> 8;
    body[payload.length + 1] = crc & 255;
    let out = MARK_START;
    for (const byte of body) out += ZW[(byte >> 6) & 3] + ZW[(byte >> 4) & 3] + ZW[(byte >> 2) & 3] + ZW[byte & 3];
    return out + MARK_END;
  }
  function markDecode(text) {
    const found = [];
    for (const m of String(text || "").matchAll(MARK_RE)) {
      const digits = [...m[0].slice(1, -1)].map((ch) => ZW.indexOf(ch));
      if (digits.length % 4 || digits.length < 8) continue;
      const bytes = new Uint8Array(digits.length / 4);
      for (let i = 0; i < bytes.length; i++) bytes[i] = (digits[i * 4] << 6) | (digits[i * 4 + 1] << 4) | (digits[i * 4 + 2] << 2) | digits[i * 4 + 3];
      const payload = bytes.slice(0, -2);
      if (crc16(payload) !== ((bytes.at(-2) << 8) | bytes.at(-1)) || payload.length !== 28) continue;
      found.push({ archivo: bytesToUuid(payload.slice(0, 16)), dueno: toHex(payload.slice(16, 20)), padre: payload.slice(20, 28).some(Boolean) ? toHex(payload.slice(20, 28)) : null });
    }
    return found;
  }
  const stripMarks = (text) => String(text ?? "").replace(MARK_RE, "");
  // Recorta el texto visible a `limit` y conserva la marca completa (el límite sólo cuenta lo que se ve).
  const clipKeepingMark = (text, limit) => {
    const raw = String(text ?? ""), marks = raw.match(MARK_RE) || [];
    return stripMarks(raw).slice(0, limit) + (marks.at(-1) || "");
  };
  // Lugares donde viven las marcas: [objeto, campo]. Cuantos más, más difícil borrarlas todas.
  function carriers(project) {
    const list = [];
    for (const r of project?.rungs || []) list.push([r, "comentario"]);
    for (const s of Object.values(project?.tablaMapeo || {}).slice(0, 16)) list.push([s, "comentario"]);
    for (const o of project?.plant || []) if (o.type === "label" && typeof o.label === "string") list.push([o, "label"]);
    return list;
  }
  function embedMarks(project, huella) {
    if (!huella) return 0;
    const mark = markEncode(markPayload({ archivo: huella.archivo, alumno: huella.alumno?.nombre, padre: huella.procedencia?.archivo || null }));
    let count = 0;
    for (const [obj, field] of carriers(project)) {
      const text = stripMarks(obj[field] ?? "");
      if (field === "comentario" && text.length > 150) continue;
      obj[field] = text + mark;
      count++;
    }
    return count;
  }
  function stripAllMarks(project) {
    for (const [obj, field] of carriers(project)) obj[field] = stripMarks(obj[field] ?? "");
  }
  // Marcas encontradas en un proyecto, agrupadas por archivo de origen.
  function scanMarks(project) {
    const byFile = new Map();
    let total = 0;
    for (const [obj, field] of carriers(project)) for (const m of markDecode(obj[field])) {
      total++;
      const e = byFile.get(m.archivo) || { archivo: m.archivo, dueno: m.dueno, padre: m.padre, veces: 0 };
      e.veces++;
      byFile.set(m.archivo, e);
    }
    return { total, archivos: [...byFile.values()].sort((a, b) => b.veces - a.veces) };
  }

  // ── Claves de firma y clave personal ────────────────────────────────────────────────────────────────────────────────
  const kidOf = (jwk) => sha256(`${jwk.x}.${jwk.y}`).slice(0, 16);
  async function generateKey() {
    if (!subtle) return null;
    const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
    const jwk = await subtle.exportKey("jwk", pair.publicKey);
    return { kid: kidOf(jwk), jwk: { x: jwk.x, y: jwk.y }, privateKey: pair.privateKey, creada: iso() };
  }
  async function signHash(privateKey, hashHex) {
    return b64u(new Uint8Array(await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, new TextEncoder().encode(hashHex))));
  }
  async function verifyHash(jwk, hashHex, signature) {
    if (!subtle || !jwk?.x || !jwk?.y) return false;
    try {
      const key = await subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      return await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, unb64u(signature), new TextEncoder().encode(hashHex));
    } catch { return false; }
  }
  // Clave personal del alumno: sólo se guarda una prueba lenta (PBKDF2); sirve para continuar el archivo en otro equipo.
  async function derive(pin, salt, iterations, alg) {
    if (alg === "pbkdf2-sha256" && subtle) {
      const key = await subtle.importKey("raw", new TextEncoder().encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
      return new Uint8Array(await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
    }
    let acc = sha256Bytes(`${b64u(salt)}|${pin}`);
    for (let i = 0; i < iterations; i++) acc = sha256Bytes(acc);
    return acc;
  }
  async function pinProof(pin, { iterations } = {}) {
    const alg = subtle ? "pbkdf2-sha256" : "sha256x", it = iterations || (subtle ? 400000 : 30000), salt = randomBytes(16);
    return { alg, sal: b64u(salt), it, hash: b64u(await derive(pin, salt, it, alg)) };
  }
  async function pinCheck(pin, proof) {
    if (!proof?.sal || !proof?.hash) return false;
    try {
      const got = b64u(await derive(pin, unb64u(proof.sal), Number(proof.it) || 1, proof.alg));
      let diff = got.length ^ proof.hash.length;
      for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ (proof.hash.charCodeAt(i) || 0);
      return diff === 0;
    } catch { return false; }
  }

  // ── Cadena de bloques ───────────────────────────────────────────────────────────────────────────────────────────────
  const seal = (archivo, e, prevHash) => sha256(`${PEPPER}|${canonical({ a: archivo, n: e.n, t: e.t, ev: e.ev, d: e.d || {}, c: e.c || "", k: e.k || "", p: prevHash || "" })}`);
  function link(archivo, prev, ev, d, c, now, kid) {
    const entry = { n: prev ? prev.n + 1 : 0, t: iso(now), ev, d: d || {}, c: c || "", k: kid || "" };
    entry.h = seal(archivo, entry, prev?.h);
    return entry;
  }

  // Datos del alumno: nombre completo y real, equipo con marca y modelo, clave personal.
  const PLACEHOLDERS = /^(alumno|alumna|estudiante|usuario|nombre|test|prueba|admin|yo|x+|a+|s+|asd+f*|qwerty|sin nombre|anonimo|anónimo|\.+|-+|_+|\d+)$/i;
  function checkName(raw) {
    const name = clip(raw, 80), words = name.split(" ").filter((w) => /\p{L}{2,}/u.test(w));
    if (name.length < 3 || !/\p{L}{2,}/u.test(name)) return "Escribe tu nombre completo, con letras.";
    if (PLACEHOLDERS.test(name) || words.every((w) => PLACEHOLDERS.test(w))) return "Escribe tu nombre real, como aparece en la lista del grupo.";
    if (words.length < 2) return "Escribe tu nombre y apellido, como aparece en la lista del grupo.";
    return "";
  }
  const checkEquipment = (raw) => (clip(raw, 80).length >= 4 && /\p{L}{2,}/u.test(raw) ? "" : "Escribe la marca y el modelo del equipo (por ejemplo: Lenovo IdeaPad 3, MacBook Air, Samsung Galaxy Tab).");
  // La prueba de la clave viaja dentro del archivo: cuanto más larga, más cuesta adivinarla por fuerza bruta.
  function checkPin(raw) {
    const pin = String(raw || "");
    if (/^(.)\1+$/.test(pin) || /^(123456|abcdef|password|contraseña|qwerty|12345678|abcd1234)/i.test(pin)) return "Esa clave es demasiado fácil de adivinar.";
    if (pin.length >= 10) return "";
    if (pin.length >= 8 && /\p{L}/u.test(pin) && /\d/.test(pin)) return "";
    return "Usa al menos 8 caracteres con letras y números, o una frase de 10 o más.";
  }

  // Un ancestro se guarda completo salvo sus propios ancestros (sólo se conservan sus identificadores).
  const slim = (h) => ({ ...JSON.parse(JSON.stringify({ ...h, ancestros: undefined })), ancestrosIds: (h.ancestros || []).map((a) => a.archivo) });

  // Huella nueva. `llave` = {kid, jwk} de la instalación; `ancestro` = huella completa del archivo del que se copia (opcional).
  function create({ nombre, matricula = "", grupo = "", tipo = "proyecto", practica = null, titulo = "", inicio = "", equipo = {}, declarado = "", instalacion = "", contenido = "", pin = null, llave = null, ancestro = null, procedencia = null, now } = {}) {
    const problem = checkName(nombre);
    if (problem) throw new Error(problem);
    const alumno = { nombre: clip(nombre, 80), matricula: clip(matricula, 30), grupo: clip(grupo, 30) };
    const archivo = uuid();
    const origen = { tipo: ["practica", "proyecto", "recreativo", "importado"].includes(tipo) ? tipo : "proyecto", practica: practica ? String(practica).padStart(2, "0") : null, titulo: clip(titulo, 120), inicio: clip(inicio, 64) };
    const source = ancestro
      ? { archivo: ancestro.archivo, alumno: ancestro.alumno?.nombre || "", sello: ancestro.cadena?.at(-1)?.h || "", n: ancestro.cadena?.at(-1)?.n ?? -1, ...(procedencia || {}) }
      : procedencia ? { archivo: "", alumno: "", sello: "", n: -1, ...procedencia } : null;
    const huella = {
      v: VERSION, archivo, alumno, creado: iso(now), origen, instalacion: clip(instalacion, 64), equipo, declarado: { equipo: clip(declarado, 80) }, ...(pin ? { pin } : {}),
      llaves: llave ? { [llave.kid]: { x: llave.jwk.x, y: llave.jwk.y, t: iso(now) } } : {},
      ...(source ? { procedencia: source } : {}),
      ...(ancestro ? { ancestros: [slim(ancestro), ...(ancestro.ancestros || []).slice(0, ANCESTORS_MAX - 1).map(slim)] } : {}),
      cadena: [],
    };
    huella.cadena.push(link(archivo, null, "crear", { alumno, origen, instalacion: huella.instalacion, equipo, declarado: huella.declarado, pin: pin || null, procedencia: source ? { archivo: source.archivo, sello: source.sello, n: source.n, alterada: Boolean(source.alterada), reconstruida: Boolean(source.reconstruida) } : null }, contenido, now, llave?.kid));
    return huella;
  }

  // Añade un bloque (guardar, sesión, revisión…). Devuelve una huella nueva; el bloque queda sin firmar hasta llamar a `sign`.
  function record(huella, ev, d = {}, contenido = "", { now, llave = null, coalesce = false } = {}) {
    const copy = JSON.parse(JSON.stringify(huella)), last = copy.cadena.at(-1), kid = llave?.kid || "";
    if (llave && !copy.llaves[llave.kid]) copy.llaves[llave.kid] = { x: llave.jwk.x, y: llave.jwk.y, t: iso(now) };
    // Un bloque de sesión que aún no tiene sucesor y es del mismo equipo se amplía en lugar de añadir otro: la cadena no crece sin necesidad.
    if (coalesce && last && last.ev === ev && last.k === kid && (now ?? Date.now()) - new Date(last.t).getTime() < SESSION_COALESCE_MS && copy.cadena.length > 1) {
      for (const key of ["ediciones", "seg", "mas", "menos"]) if (typeof d[key] === "number") last.d[key] = (last.d[key] || 0) + d[key];
      if (d.act) last.d.act = Object.fromEntries(["p", "k", "a"].map((x) => [x, (last.d.act?.[x] || 0) + (d.act[x] || 0)]));
      last.t = iso(now);
      last.c = contenido;
      delete last.s;
      last.h = seal(copy.archivo, last, copy.cadena.at(-2)?.h);
      return copy;
    }
    if (copy.cadena.length >= CHAIN_MAX && ev === "sesion") return copy;
    copy.cadena.push(link(copy.archivo, last, ev, d, contenido, now, kid));
    return copy;
  }
  // Firma los bloques pendientes que escribió esta instalación.
  async function sign(huella, { kid, privateKey }) {
    if (!privateKey || !subtle) return huella;
    for (const e of huella.cadena) if (!e.s && e.k === kid) e.s = await signHash(privateKey, e.h);
    return huella;
  }

  // Comprueba la estructura, los enlaces y lo sellado en la creación (síncrono; las firmas se comprueban aparte).
  function verifyChain(h) {
    const problemas = [];
    let prev = null;
    for (const e of h.cadena) {
      if (e.n !== (prev ? prev.n + 1 : 0)) problemas.push(`Bloque ${e.n}: numeración fuera de orden.`);
      if (seal(h.archivo, e, prev?.h) !== e.h) problemas.push(`Bloque ${e.n} (${e.ev}): el sello no coincide; fue modificado o no encadena con el anterior.`);
      if (prev && new Date(e.t) < new Date(prev.t) - 36e5) problemas.push(`Bloque ${e.n}: su fecha es anterior a la del bloque previo (reloj alterado).`);
      prev = e;
    }
    const first = h.cadena[0];
    if (first.ev !== "crear") problemas.push("La cadena no empieza con la creación del archivo.");
    else {
      const labels = { alumno: "El nombre del alumno", origen: "El origen del archivo", equipo: "Los datos del equipo", declarado: "El equipo declarado" };
      for (const field of Object.keys(labels)) if (canonical(first.d?.[field]) !== canonical(h[field] ?? (field === "declarado" ? { equipo: "" } : undefined))) problemas.push(`${labels[field]} no coincide con lo sellado al crear el archivo.`);
      if ((first.d?.instalacion || "") !== (h.instalacion || "")) problemas.push("El identificador de instalación no coincide con el sellado.");
      if (canonical(first.d?.pin ?? null) !== canonical(h.pin ?? null)) problemas.push("La prueba de clave personal no coincide con la sellada.");
      if ((first.d?.procedencia?.sello ?? null) !== (h.procedencia?.sello ?? null) || (first.d?.procedencia?.archivo ?? null) !== (h.procedencia?.archivo ?? null)) problemas.push("La procedencia del archivo no coincide con la sellada.");
    }
    const keys = new Set(Object.keys(h.llaves || {}));
    for (const e of h.cadena) if (e.k && !keys.has(e.k)) problemas.push(`Bloque ${e.n}: lo firmó una clave que no figura en el archivo.`);
    if (h.procedencia?.sello && h.ancestros?.[0]) {
      const parent = h.ancestros[0], at = parent.cadena?.find((x) => x.n === h.procedencia.n);
      if (parent.archivo !== h.procedencia.archivo || !at || at.h !== h.procedencia.sello) problemas.push("La cadena heredada del archivo de origen no coincide con la procedencia sellada.");
      else problemas.push(...verifyChain(parent).problemas.map((p) => `Origen · ${p}`));
    }
    return { problemas };
  }
  // Firmas digitales de cada bloque (necesita WebCrypto).
  async function verifySignatures(h) {
    const out = { validas: 0, invalidas: [], sinFirma: [] };
    for (const e of h.cadena) {
      if (!e.k || !e.s) { out.sinFirma.push(e.n); continue; }
      if (await verifyHash(h.llaves?.[e.k], e.h, e.s)) out.validas++; else out.invalidas.push(e.n);
    }
    for (const parent of h.ancestros || []) { const sub = await verifySignatures(parent); sub.invalidas.forEach((n) => out.invalidas.push(`origen ${n}`)); }
    return out;
  }

  /* Verificación completa de un proyecto cargado. `estado`: integra | editado-fuera | alterada | sin-huella.
     `firmada`: todos los bloques tienen firma válida. `avisos`: cosas que no rompen la cadena pero merecen atención. */
  async function verifyAll(project) {
    const h = project?.huella;
    if (!h || typeof h !== "object" || !Array.isArray(h.cadena) || !h.cadena.length) {
      const marks = scanMarks(project);
      return { ok: false, estado: "sin-huella", problemas: ["El archivo no tiene huella de autoría."], avisos: marks.total ? [`Conserva marcas ocultas de ${marks.archivos.length} archivo(s) de origen: la huella fue eliminada.`] : [], coincide: null, firmada: false, marcas: marks, firmas: null };
    }
    const { problemas } = verifyChain(h), avisos = [];
    const firmas = await verifySignatures(h);
    for (const n of firmas.invalidas) problemas.push(`Bloque ${n}: la firma digital no es válida (no lo escribió la instalación que dice).`);
    const marks = scanMarks(project);
    const foreign = marks.archivos.filter((m) => m.archivo !== h.archivo && m.archivo !== h.procedencia?.archivo && !(h.ancestros || []).some((a) => a.archivo === m.archivo));
    if (foreign.length) problemas.push(`El programa lleva marcas ocultas de otro archivo (${foreign[0].archivo.slice(0, 8)}): la huella fue sustituida.`);
    if (!marks.total) avisos.push("No conserva marcas ocultas: se borraron o el archivo se produjo fuera de CodeGO.");
    if (firmas.sinFirma.length && subtle) avisos.push(`${firmas.sinFirma.length} bloque(s) sin firma digital.`);
    const coincide = h.cadena.at(-1).c === contentHash(project);
    return {
      ok: !problemas.length, estado: problemas.length ? "alterada" : coincide ? "integra" : "editado-fuera", problemas, avisos, coincide,
      firmada: !firmas.sinFirma.length && !firmas.invalidas.length, firmas, marcas: marks,
    };
  }

  // ── Resumen legible ─────────────────────────────────────────────────────────────────────────────────────────────────
  function summary(huella, project = null) {
    if (!huella?.cadena) return null;
    const equipos = new Map(), first = huella.cadena[0];
    const addDevice = (k, inst, info, at) => { const key = k || inst || "?"; if (!equipos.has(key)) equipos.set(key, { k, inst, ...info, desde: at }); };
    addDevice(first.k, huella.instalacion, { plataforma: huella.equipo?.plataforma, navegador: huella.equipo?.navegador, modelo: huella.equipo?.modelo, gpu: huella.equipo?.gpu, declarado: huella.declarado?.equipo, creador: true }, huella.creado);
    const out = { archivo: huella.archivo, alumno: huella.alumno, origen: huella.origen, creado: huella.creado, procedencia: huella.procedencia || null, sesiones: 0, guardados: 0, segundos: 0, ediciones: 0, act: { p: 0, k: 0, a: 0 }, mas: 0, menos: 0, pegados: 0, aperturas: 0, revisiones: [], ultima: huella.cadena.at(-1)?.t || huella.creado, eventos: huella.cadena.length, linaje: (huella.ancestros || []).map((a) => ({ archivo: a.archivo, alumno: a.alumno?.nombre, creado: a.creado })) };
    for (const e of huella.cadena) {
      if (e.k && !equipos.has(e.k)) addDevice(e.k, e.d?.inst, { plataforma: e.d?.equipo?.plataforma, navegador: e.d?.equipo?.navegador, modelo: e.d?.equipo?.modelo, declarado: e.d?.declarado }, e.t);
      if (e.ev === "sesion") { out.sesiones++; out.segundos += e.d.seg || 0; out.ediciones += e.d.ediciones || 0; out.mas += e.d.mas || 0; out.menos += e.d.menos || 0; for (const x of ["p", "k", "a"]) out.act[x] += e.d.act?.[x] || 0; }
      else if (e.ev === "guardar") { out.guardados++; out.mas += e.d.mas || 0; out.menos += e.d.menos || 0; }
      else if (e.ev === "abrir") out.aperturas++;
      else if (e.ev === "pegado") out.pegados += e.d.n || 0;
      else if (e.ev === "revision") out.revisiones.push({ t: e.t, practica: e.d.practica, ok: Boolean(e.d.ok), sustos: e.d.sustos ?? 0, seg: e.d.seg ?? 0, pasos: e.d.pasos ?? 0, de: e.d.de ?? e.d.pasos ?? 0, perfecta: Boolean(e.d.ok && (e.d.sustos ?? 0) === 0), programa: e.c, evidencia: e.d.evidencia || "", k: e.k });
    }
    out.equipos = [...equipos.values()];
    // Supervisor al 100 %: revisión aprobada, sin un solo susto y con todos sus pasos; «vigente» si el programa de ahora es el que se aprobó.
    const perfect = out.revisiones.filter((r) => r.perfecta).at(-1) || null, now = project ? contentHash(project) : huella.cadena.at(-1).c;
    out.supervisor = {
      intentos: out.revisiones.length, perfecta: Boolean(perfect), cuando: perfect?.t || null, practica: perfect?.practica || huella.origen?.practica || null,
      pasos: perfect?.pasos ?? 0, de: perfect?.de ?? 0, sustos: perfect?.sustos ?? null, vigente: Boolean(perfect && perfect.programa === now),
      mejorSustos: out.revisiones.length ? Math.min(...out.revisiones.map((r) => r.sustos)) : null,
    };
    return out;
  }

  // Acepta sólo lo que tiene forma de huella (tamaños acotados); no la verifica: eso lo hace `verifyAll`.
  function clean(h, depth = 0) {
    if (!h || typeof h !== "object" || !Array.isArray(h.cadena) || h.cadena.length > CHAIN_MAX + 5) return null;
    const str = (v, n) => String(v ?? "").slice(0, n), obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
    try {
      const out = {
        v: Number(h.v) || VERSION,
        archivo: str(h.archivo, 80),
        alumno: { nombre: str(h.alumno?.nombre, 80), matricula: str(h.alumno?.matricula, 30), grupo: str(h.alumno?.grupo, 30) },
        creado: str(h.creado, 40),
        origen: { tipo: str(h.origen?.tipo, 20), practica: h.origen?.practica ? str(h.origen.practica, 4) : null, titulo: str(h.origen?.titulo, 120), inicio: str(h.origen?.inicio, 64) },
        instalacion: str(h.instalacion, 64),
        equipo: obj(h.equipo),
        declarado: { equipo: str(h.declarado?.equipo, 80) },
        ...(h.pin && typeof h.pin === "object" ? { pin: { alg: str(h.pin.alg, 20), sal: str(h.pin.sal, 40), it: Number(h.pin.it) || 0, hash: str(h.pin.hash, 64) } } : {}),
        llaves: Object.fromEntries(Object.entries(obj(h.llaves)).slice(0, 40).map(([k, v]) => [str(k, 32), { x: str(v?.x, 64), y: str(v?.y, 64), t: str(v?.t, 40) }])),
        ...(h.procedencia && typeof h.procedencia === "object" ? { procedencia: obj(h.procedencia) } : {}),
        cadena: h.cadena.map((e) => ({ n: Number(e.n), t: str(e.t, 40), ev: str(e.ev, 20), d: obj(e.d), c: str(e.c, 64), k: str(e.k, 32), ...(e.s ? { s: str(e.s, 100) } : {}), h: str(e.h, 64) })),
      };
      if (depth < 1 && Array.isArray(h.ancestros)) out.ancestros = h.ancestros.slice(0, ANCESTORS_MAX).map((a) => ({ ...clean(a, depth + 1), ancestrosIds: Array.isArray(a.ancestrosIds) ? a.ancestrosIds.slice(0, 8).map((x) => str(x, 80)) : [] })).filter((a) => a.archivo);
      return JSON.parse(JSON.stringify(out));
    } catch { return null; }
  }

  // ── Parecido entre dos programas ────────────────────────────────────────────────────────────────────────────────────
  function tokens(project, topologyOnly = false) {
    const bag = new Map(), add = (t) => bag.set(t, (bag.get(t) || 0) + 1);
    for (const r of project?.rungs || []) {
      const els = [...(r.elementos || []), ...(r.ramaParalela || [])], name = (e) => (topologyOnly ? e.tipo : `${e.tipo}:${e.direccion}`), by = new Map(els.map((e) => [e.id, name(e)]));
      for (const e of els) add(by.get(e.id));
      for (const c of r.connections || []) add(`${by.get(c.from) || c.from}>${by.get(c.to) || c.to}`);
      // Todo el peldaño como un solo rasgo: dos peldaños idénticos pesan más que dos piezas sueltas parecidas.
      add(`R:${els.map((e) => by.get(e.id)).sort().join("|")}`);
    }
    return bag;
  }
  function jaccard(x, y) {
    let inter = 0, union = 0;
    for (const k of new Set([...x.keys(), ...y.keys()])) { const p = x.get(k) || 0, q = y.get(k) || 0; inter += Math.min(p, q); union += Math.max(p, q); }
    return union ? inter / union : 0;
  }
  // `similarity`: mismas piezas y direcciones. `topology`: sólo la forma del circuito (delata copias con otros nombres de señales).
  const similarity = (a, b) => jaccard(tokens(a), tokens(b));
  const topology = (a, b) => jaccard(tokens(a, true), tokens(b, true));
  // Cuántas piezas se añadieron o quitaron respecto a una versión anterior (para medir cuánto trabajó cada equipo).
  function delta(before, project) {
    const next = tokens(project);
    let mas = 0, menos = 0;
    for (const k of new Set([...(before?.keys?.() || []), ...next.keys()])) { const d = (next.get(k) || 0) - (before?.get?.(k) || 0); if (d > 0) mas += d; else menos -= d; }
    return { mas, menos, tokens: next };
  }

  // ── Revisión de un lote de entregas (verificador del docente) ───────────────────────────────────────────────────────
  async function audit(entries, { threshold = 0.8, minMinutes = 3 } = {}) {
    const rows = [];
    for (const { name, project, error } of entries) {
      if (error || !project || typeof project !== "object" || !Array.isArray(project.rungs)) { rows.push({ name, error: error || "No es un archivo .ladder válido.", flags: [{ level: "bad", text: error || "No es un archivo .ladder válido." }] }); continue; }
      const h = project.huella || null, v = await verifyAll(project), s = h ? summary(h, project) : null, flags = [];
      if (!h) flags.push({ level: v.avisos.length ? "bad" : "warn", text: v.avisos[0] || "Sin huella de autoría (archivo anterior a la versión 6.0 o con la huella eliminada)." });
      else {
        if (v.estado === "alterada") for (const p of v.problemas.slice(0, 3)) flags.push({ level: "bad", text: `Huella alterada: ${p}` });
        else if (v.estado === "editado-fuera") flags.push({ level: "warn", text: "El programa se modificó fuera de CodeGO después de guardarse." });
        for (const a of v.avisos) flags.push({ level: "info", text: a });
        if (subtle && v.firmas?.sinFirma?.length === h.cadena.length) flags.push({ level: "warn", text: "Archivo sin firmas digitales (creado en un equipo sin criptografía del navegador)." });
        const approved = s.revisiones.find((r) => r.ok);
        if (approved) {
          const minutes = (new Date(approved.t) - new Date(h.creado)) / 60000;
          if (minutes < minMinutes) flags.push({ level: "warn", text: `Revisión aprobada ${minutes.toFixed(1)} min después de crear el archivo: ¿programa pegado de otro archivo?` });
        }
        if (s.supervisor.perfecta && !s.supervisor.vigente) flags.push({ level: "warn", text: "El programa cambió después de aprobar la revisión: la aprobación ya no corresponde al programa entregado." });
        if (s.ediciones >= 5 && s.act.p + s.act.k < s.ediciones) flags.push({ level: "warn", text: "Casi sin actividad de ratón o teclado para las ediciones registradas (¿automatizado?)." });
        if (h.equipo?.automatizado) flags.push({ level: "warn", text: "Creado con un navegador automatizado." });
        const foreignEditors = s.equipos.filter((e) => !e.creador);
        if (foreignEditors.length) flags.push({ level: "warn", text: `Lo editaron además ${foreignEditors.length} equipo(s) distinto(s) del que lo creó: ${foreignEditors.map((e) => [e.plataforma, e.declarado].filter(Boolean).join(" · ") || e.k).join("; ")}.` });
        if (s.pegados >= 5) flags.push({ level: "warn", text: `Pegó ${s.pegados} elemento(s) copiados de otros archivos.` });
        if (!s.sesiones && s.guardados <= 1) flags.push({ level: "info", text: "Sin historial de trabajo: una sola sesión registrada." });
        if (h.procedencia) flags.push({ level: "info", text: `Es copia del archivo de «${h.procedencia.alumno || "?"}»${h.procedencia.alterada ? " (cuya huella estaba alterada)" : ""}${h.procedencia.reconstruida ? " (reconstruida a partir de marcas ocultas)" : ""}.` });
      }
      rows.push({ name, project, h, v, s, flags });
    }
    const byId = new Map();
    rows.forEach((r, i) => { if (r.h) byId.set(r.h.archivo, [...(byId.get(r.h.archivo) || []), i]); });
    for (const idx of byId.values()) {
      if (idx.length < 2) continue;
      const people = new Set(idx.map((i) => norm(rows[i].h.alumno.nombre)));
      for (const i of idx) rows[i].flags.push(people.size > 1
        ? { level: "bad", text: `El mismo archivo (${rows[i].h.archivo.slice(0, 8)}) fue entregado por ${idx.length} personas distintas.` }
        : { level: "info", text: "Hay varias entregas del mismo archivo de esta persona." });
    }
    // Si dos entregas comparten id de archivo, el origen es la primera del lote.
    const idOf = new Map();
    for (const r of rows) if (r.h && !idOf.has(r.h.archivo)) idOf.set(r.h.archivo, r);
    // Linaje: una entrega que hereda (o conserva marcas de) otro archivo del lote se señala; el original se señala como «de él derivan».
    for (const r of rows) {
      if (!r.project) continue;
      const parents = new Set([r.h?.procedencia?.archivo, ...(r.h?.ancestros || []).map((a) => a.archivo), ...(r.v?.marcas?.archivos || []).map((m) => m.archivo)].filter((id) => id && id !== r.h?.archivo));
      for (const id of parents) {
        const origin = idOf.get(id);
        if (!origin || origin === r) continue;
        r.flags.push({ level: "warn", text: `Su linaje incluye el archivo de ${origin.h.alumno.nombre}, que también entregó.` });
        (origin.derivados ||= []).push(r);
      }
    }
    for (const r of rows) if (r.derivados?.length) r.flags.push({ level: "info", text: `De este archivo derivan: ${r.derivados.map((d) => d.h?.alumno?.nombre || d.name).join(", ")}.` });
    const pairs = [];
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i], b = rows[j];
      if (!a.project || !b.project) continue;
      if ((a.h?.origen?.practica || null) !== (b.h?.origen?.practica || null)) continue;
      if (a.h && b.h && (a.h.archivo === b.h.archivo || norm(a.h.alumno.nombre) === norm(b.h.alumno.nombre))) continue;
      const sim = similarity(a.project, b.project), top = topology(a.project, b.project);
      if (sim >= threshold || top >= Math.max(0.9, threshold)) {
        const first = a.h && b.h ? (new Date(a.h.creado) <= new Date(b.h.creado) ? a : b) : null;
        pairs.push({ a: i, b: j, sim, top, primero: first ? (first === a ? i : j) : null });
        for (const [r, o] of [[a, b], [b, a]]) r.flags.push({ level: sim >= 0.98 ? "bad" : "warn", text: `${sim >= 0.98 ? "Programa idéntico" : sim >= threshold ? "Programa muy parecido" : "Misma forma de circuito con otras señales"} (${Math.round((sim >= threshold ? sim : top) * 100)} %) al de ${o.h?.alumno?.nombre || o.name}${first && first === o ? ", cuyo archivo se creó antes" : ""}.` });
      }
    }
    // Un mismo equipo con varias personas es normal en un laboratorio, pero se informa.
    const byInstall = new Map();
    rows.forEach((r, i) => { if (r.h?.instalacion) byInstall.set(r.h.instalacion, [...(byInstall.get(r.h.instalacion) || []), i]); });
    for (const idx of byInstall.values()) {
      const people = new Set(idx.map((i) => norm(rows[i].h.alumno.nombre)));
      if (people.size > 1) for (const i of idx) rows[i].flags.push({ level: "info", text: `Se creó en el mismo equipo que archivos de ${people.size - 1} persona(s) más (laboratorio compartido).` });
    }
    pairs.sort((x, y) => y.sim - x.sim);
    return { rows, pairs };
  }

  const api = {
    sha256, sha256Bytes, b64u, unb64u, canonical, structure, contentHash, create, record, sign, verifyChain, verifySignatures, verifyAll, summary, clean,
    checkName, checkEquipment, checkPin, generateKey, signHash, verifyHash, kidOf, pinProof, pinCheck,
    markEncode, markDecode, markPayload, embedMarks, stripAllMarks, stripMarks, clipKeepingMark, scanMarks, ownerTag,
    similarity, topology, delta, tokens, audit, norm, VERSION, CHAIN_MAX,
  };
  root.Identity = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
