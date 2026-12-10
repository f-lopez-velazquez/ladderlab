#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const model = require("../public/incident-report-model.js");

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) throw new Error("FIRESTORE_EMULATOR_HOST no está definido.");
const project = "demo-codego-industrial";
const base = `http://${host}/v1/projects/${project}/databases/(default)/documents`;
const id = "CG-20261024-ABCDEFGHIJKL";
const validInput = {
  category: "practice",
  title: "La caja no aparece en la práctica 2",
  observed: "La banda avanza, pero no aparece la caja frente al sensor.",
  expected: "Esperaba que una caja saliera y activara la fotocélula.",
  steps: "Cargar P02, pulsar Simular y activar LINEA.",
  contact: "",
};

function writeFor(document, documentId = id) {
  const name = `projects/${project}/databases/(default)/documents/codegoIncidents/${documentId}`;
  return {
    writes: [{
      update: { name, fields: model.firestoreFields(document) },
      updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: false },
    }],
  };
}
async function commit(body) {
  return fetch(`${base}:commit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

(async () => {
  const document = model.buildDocument(validInput, { publicId: id, includeDiagnostics: false });
  let response = await commit(writeFor(document));
  assert.equal(response.status, 200, await response.text());

  response = await fetch(`${base}/codegoIncidents/${id}`);
  assert.equal(response.status, 403, "un visitante no debe leer un reporte");

  const invalidId = "CG-20261024-BCDEFGHIJKLM";
  response = await commit(writeFor({ ...document, publicId: invalidId, privileged: true }, invalidId));
  assert.equal(response.status, 403, "las reglas deben rechazar campos adicionales");

  response = await fetch(`${base}/codegoIncidents/${id}?updateMask.fieldPaths=status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { status: { stringValue: "resolved" } } }),
  });
  assert.equal(response.status, 403, "un visitante no debe editar el reporte");

  response = await fetch(`${base}/content/example`);
  assert.equal(response.status, 404, "la lectura pública preexistente de content debe conservarse");
  console.log("Reglas de incidencias: crear sí; leer, listar y modificar no; reglas preexistentes conservadas.");
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
