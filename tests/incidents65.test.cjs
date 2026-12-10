const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const model = require("../public/incident-report-model.js");

const valid = {
  category: "practice",
  title: "La caja no aparece en la práctica 2",
  observed: "La banda se mueve, pero no aparece ninguna caja frente al sensor.",
  expected: "Esperaba ver salir una caja y detenerse ante la fotocélula.",
  steps: "Cargar P02, pulsar Simular y activar LINEA.",
  contact: "",
};

test("la referencia es legible, fechada y suficientemente aleatoria", () => {
  const id = model.makeId(new Date("2026-10-24T05:00:00Z"), Uint8Array.from([1, 2, 3, 4, 5, 6, 7]));
  assert.match(id, /^CG-20261024-[A-Z0-9]{12}$/);
});

test("el reporte exige problema observado y resultado esperado", () => {
  assert.equal(model.validate(valid).ok, true);
  const invalid = model.validate({ ...valid, title: "caja", observed: "no", expected: "nada" });
  assert.equal(invalid.ok, false);
  assert.deepEqual(Object.keys(invalid.errors).sort(), ["expected", "observed", "title"]);
});

test("el documento no adjunta el proyecto ni medios del alumno", () => {
  const document = model.buildDocument(valid, { publicId: "CG-20261024-ABCDEFGHIJKL", includeDiagnostics: false });
  assert.equal(document.publicId, "CG-20261024-ABCDEFGHIJKL");
  assert.equal(document.status, "new");
  assert.equal(document.consentDiagnostics, false);
  assert.equal(document.diagnostics.instructionCount, 0);
  assert.equal("project" in document, false);
  assert.equal("rungs" in document, false);
  assert.equal("images" in document, false);
});

test("reglas y Hosting incluyen el buzón sin permitir lectura pública", () => {
  const root = path.join(__dirname, "..");
  const rules = fs.readFileSync(path.join(root, "firestore.rules"), "utf8");
  const firebase = JSON.parse(fs.readFileSync(path.join(root, "firebase.json"), "utf8"));
  const sw = fs.readFileSync(path.join(root, "public/sw.js"), "utf8");
  assert.match(rules, /match \/codegoIncidents\/\{incidentId\}/);
  assert.match(rules, /allow create: if validIncident\(incidentId\)/);
  assert.match(rules, /allow get, list, update, delete: if false/);
  assert.equal(firebase.firestore.rules, "firestore.rules");
  assert.match(sw, /incident-report\.js/);
  assert.match(sw, /incident-report-model\.js/);
});
