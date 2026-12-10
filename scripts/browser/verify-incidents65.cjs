/* Verifica el flujo visual y el contrato de datos del reporte de incidencias.
   Uso: NODE_PATH=.../node_modules node scripts/browser/verify-incidents65.cjs [url] [--live]
   --live envía un único reporte real para comprobar el buzón desplegado. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const base = process.argv[2] || "http://127.0.0.1:4173/";
const live = process.argv.includes("--live");

async function watch(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !/favicon/i.test(message.text())) errors.push(message.text()); });
  return errors;
}
async function fill(page, prefix = "") {
  await page.locator('[name="title"]').fill(`${prefix}La caja no aparece al iniciar la práctica 2`);
  await page.locator('[name="observed"]').fill("La banda se mueve, pero no aparece una caja frente a la fotocélula.");
  await page.locator("[data-next]").click();
  await page.locator('[name="expected"]').fill("Esperaba ver salir una caja y detenerse frente a la fotocélula.");
  await page.locator('[name="steps"]').fill("Cargar P02, pulsar Simular y activar LINEA.");
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium" });
  try {
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
    const page = await desktop.newPage(), errors = await watch(page);
    let sent = null;
    if (!live) {
      await page.route("**/firestore.googleapis.com/**", async (route) => {
        sent = JSON.parse(route.request().postData() || "{}");
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ writeResults: [{}], commitTime: new Date().toISOString() }) });
      });
    }
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator("#app-boot").waitFor({ state: "detached" });
    assert(await page.locator("#report-incident").isVisible(), "el botón Reportar no está visible en escritorio");
    await page.locator("#report-incident").click();
    assert(await page.locator("#incident-report-dialog").isVisible(), "el diálogo no se abrió");
    await page.locator("[data-next]").click();
    assert.match(await page.locator('[data-error="title"]').textContent(), /Resume el problema/);
    await fill(page);
    const technical = await page.locator(".incident-tech pre").textContent();
    assert.match(technical, /CodeGO 6\.5\.0/);
    assert.doesNotMatch(technical, /project|rungs|tablaMapeo/i, "el resumen no debe revelar el proyecto");
    await page.locator("[data-send]").click();
    await page.locator(".incident-status.is-success").waitFor();
    const createdId = await page.locator(".incident-status code").textContent();
    assert.match(createdId, /^CG-[0-9]{8}-[A-Z0-9]{12}$/);
    if (!live) {
      const wire = JSON.stringify(sent);
      assert.match(wire, /codegoIncidents/);
      assert.doesNotMatch(wire, /"project"|"rungs"|"images"/);
    }
    assert.equal(await page.locator("body").evaluate((body) => body.scrollWidth <= innerWidth + 1), true);
    assert.deepEqual(errors, []);
    await desktop.close();

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
    const phone = await mobile.newPage(), mobileErrors = await watch(phone);
    await phone.goto(base, { waitUntil: "domcontentloaded" });
    await phone.locator("#app-boot").waitFor({ state: "detached" });
    await phone.locator('#mobile-bar [data-tab="more"]').click();
    const mobileAction = phone.locator('[data-target="report-incident"]');
    assert(await mobileAction.isVisible(), "Reportar incidencia no aparece en Más");
    await mobileAction.click();
    const geometry = await phone.locator("#incident-report-dialog").evaluate((node) => {
      const rect = node.getBoundingClientRect();
      return { width: rect.width, height: rect.height, scrollWidth: node.scrollWidth, viewport: [innerWidth, innerHeight] };
    });
    assert(geometry.width <= 390 && geometry.height <= 844 && geometry.scrollWidth <= geometry.width + 1, JSON.stringify(geometry));
    assert.deepEqual(mobileErrors, []);
    await mobile.close();
    console.log(JSON.stringify({ version: "6.5.0", desktop: true, validation: true, payloadPrivate: true, mobile: "390x844", firestoreMock: !live, live, id: createdId }));
  } finally { await browser.close(); }
})().catch((error) => { console.error(error.stack || error); process.exitCode = 1; });
