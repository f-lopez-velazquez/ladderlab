#!/usr/bin/env node
/* Revisión administrativa de incidencias CodeGO. Usa la sesión local de Firebase CLI;
   el token nunca se imprime ni se guarda en el repositorio. */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const PROJECT = "study-do";
const COLLECTION = "codegoIncidents";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const [command = "list", id = "", ...rest] = process.argv.slice(2);

function fail(message) { console.error(message); process.exit(1); }
function credentials() {
  spawnSync("npx", ["--yes", "firebase-tools", "projects:list", "--json"], { stdio: "ignore" });
  const configRoot = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  const file = path.join(configRoot, "configstore", "firebase-tools.json");
  let token = "";
  try { token = JSON.parse(fs.readFileSync(file, "utf8")).tokens?.access_token || ""; } catch {}
  if (!token) fail("Inicia sesión primero con Firebase CLI: npx firebase-tools login");
  return token;
}
function decode(value) {
  if (!value || typeof value !== "object") return null;
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, entry]) => [key, decode(entry)]));
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decode);
  return null;
}
function documentOf(raw) {
  return { id: raw.name.split("/").pop(), ...Object.fromEntries(Object.entries(raw.fields || {}).map(([key, value]) => [key, decode(value)])) };
}
async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { Authorization: `Bearer ${credentials()}`, "Content-Type": "application/json", ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) fail(data.error?.message || `Firestore respondió ${response.status}`);
  return data;
}
async function list() {
  const data = await request(`${BASE}:runQuery`, {
    method: "POST",
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: COLLECTION }], orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit: 50 } }),
  });
  const rows = data.filter((entry) => entry.document).map((entry) => documentOf(entry.document));
  const listArgs = [id, ...rest].filter(Boolean);
  const wanted = listArgs.includes("--all") ? "" : listArgs.find((value) => ["new", "reviewing", "resolved", "closed"].includes(value)) || "new";
  const visible = wanted ? rows.filter((row) => row.status === wanted) : rows;
  if (!visible.length) return console.log(`No hay incidencias ${wanted ? `con estado ${wanted}` : "registradas"}.`);
  console.table(visible.map((row) => ({ id: row.id, estado: row.status, tipo: row.category, versión: row.version, práctica: row.context?.practice || "—", resumen: row.title, fecha: row.createdAt })));
  console.log(`\n${visible.length} incidencia(s). Usa: node scripts/incidents.cjs show ID`);
}
async function show() {
  if (!/^CG-[0-9]{8}-[A-Z0-9]{12}$/.test(id)) fail("Indica una referencia válida CG-AAAAMMDD-XXXXXXXXXXXX.");
  const row = documentOf(await request(`${BASE}/${COLLECTION}/${id}`));
  console.log(JSON.stringify(row, null, 2));
}
async function update() {
  const next = rest.shift();
  if (!/^CG-[0-9]{8}-[A-Z0-9]{12}$/.test(id)) fail("Indica una referencia válida.");
  if (!["new", "reviewing", "resolved", "closed"].includes(next)) fail("Estado permitido: new, reviewing, resolved o closed.");
  const note = rest.join(" ").trim().slice(0, 1000);
  const masks = ["status", "adminNote", "updatedAt"].map((field) => `updateMask.fieldPaths=${encodeURIComponent(field)}`).join("&");
  await request(`${BASE}/${COLLECTION}/${id}?${masks}`, {
    method: "PATCH",
    body: JSON.stringify({ fields: { status: { stringValue: next }, adminNote: { stringValue: note }, updatedAt: { timestampValue: new Date().toISOString() } } }),
  });
  console.log(`${id}: ${next}${note ? ` · ${note}` : ""}`);
}
async function remove() {
  if (!/^CG-[0-9]{8}-[A-Z0-9]{12}$/.test(id) || rest[0] !== "--confirm") fail("Para borrar: node scripts/incidents.cjs delete ID --confirm");
  await request(`${BASE}/${COLLECTION}/${id}`, { method: "DELETE" });
  console.log(`${id}: eliminado.`);
}

({ list, show, update, delete: remove }[command] || (() => fail("Uso: incidents.cjs list [new|reviewing|resolved|closed|--all] | show ID | update ID ESTADO [nota] | delete ID --confirm")))().catch((error) => fail(error.stack || error.message));
