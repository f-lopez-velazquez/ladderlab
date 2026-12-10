async (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.evaluate(async () => {
    await CODEGO_BRIDGE.cargarProgramaLadder(LadderScenes.make("counter"));
    let controller;
    window.usbFixture = {
      modes: {},
      bits: {},
      raw: 4,
      reply: true,
      writes: [],
      closed: 0,
    };
    const f = window.usbFixture;
    const emit = (bytes) => controller?.enqueue(new Uint8Array(bytes));
    f.input = (high) => {
      f.raw = high ? 4 : 0;
      emit([0x90, f.raw, 0]);
    };
    const port = {
      async open() {
        this.readable = new ReadableStream({
          start(c) {
            controller = c;
          },
        });
        this.writable = new WritableStream({
          write(b) {
            f.writes.push([...b]);
            if (b[0] === 0xf4) f.modes[b[1]] = b[2];
            if ((b[0] & 0xf0) === 0x90) f.bits[b[0] & 15] = b[1] | (b[2] << 7);
            if (!f.reply) return;
            if (b[0] === 0xf9) emit([0xf9, 2, 5]);
            if (b[0] === 0xf0 && b[1] === 0x6b)
              emit([
                0xf0,
                0x6c,
                ...Array.from({ length: 14 }, () => [
                  0, 1, 1, 1, 11, 1, 127,
                ]).flat(),
                0xf7,
              ]);
            if (b[0] === 0xf0 && b[1] === 0x6d) {
              const p = b[2];
              emit([
                0xf0,
                0x6e,
                p,
                f.modes[p] || 0,
                p === 2
                  ? Number(!!f.raw)
                  : ((f.bits[p >> 3] || 0) >> (p & 7)) & 1,
                0xf7,
              ]);
            }
            if (b[0] === 0xd0 && b[1] === 1) emit([0x90, f.raw, 0]);
          },
        });
      },
      async close() {
        f.closed++;
      },
      getInfo() {
        return { usbVendorId: 0x1a86, usbProductId: 0x7523 };
      },
    };
    Object.defineProperty(navigator, "serial", {
      configurable: true,
      value: {
        requestPort: async () => port,
        addEventListener() {},
        removeEventListener() {},
      },
    });
  });
  await page.locator("#connect-board").click();
  await page.locator("input[name=transport][value=serial]").check();
  await page.locator("#start-connection").click();
  await page.waitForFunction(() => connected && hardwareSynced);
  await page.locator("#hardware-run").click();
  await page.evaluate(() => usbFixture.input(false));
  await page.waitForTimeout(100);
  const physical = await page.evaluate(() => ({
    I: engine.leerValor("%I0.0"),
    Q: engine.leerValor("%Q0.0"),
    pin13: !!(usbFixture.bits[1] & 32),
    count: engine.contadores.C0.valor,
    plant: document
      .querySelector("[data-kind=game_pad]")
      .classList.contains("is-pressed"),
    ladder: document.querySelector('[data-input-value="1"]') !== null,
  }));
  if (!Object.values(physical).every(Boolean))
    throw new Error(
      "Physical synchronization failed: " + JSON.stringify(physical),
    );
  await page.evaluate(() => usbFixture.input(true));
  await page.waitForTimeout(80);
  await page.evaluate(() => setView("split"));
  const contact = page
    .locator("[data-node]")
    .filter({ has: page.locator("[data-input-value]") })
    .first();
  const box = await contact.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(120);
  const virtual = await page.evaluate(() => ({
    I: engine.leerValor("%I0.0"),
    Q: engine.leerValor("%Q0.0"),
    pin13: !!(usbFixture.bits[1] & 32),
    count: engine.contadores.C0.valor,
  }));
  await page.mouse.up();
  if (!virtual.I || !virtual.Q || !virtual.pin13 || virtual.count !== 2)
    throw new Error("Virtual sync failed: " + JSON.stringify(virtual));
  for (let i = 0; i < 3; i++) {
    await page.locator("#toggle-run").click();
    await page.waitForTimeout(80);
    if (!(await page.evaluate(() => connected && hardwareSynced && !running)))
      throw new Error("Stop disconnected USB");
    await page.locator("#toggle-run").click();
  }
  await page.waitForTimeout(3400);
  const retained = await page.evaluate(() => ({
    connected,
    hardwareSynced,
    running,
    closed: usbFixture.closed,
  }));
  if (!retained.connected || retained.closed)
    throw new Error("Connection lost after restarting");
  await page.locator('#toggle-run').click();
  await page.evaluate(()=>openMapping());
  const inputRow=page.locator('#mapping-body tr').filter({has:page.locator('input[data-field=address][value="%I0.0"]')});
  await inputRow.locator('[data-field=name]').fill('MANDO_RENOMBRADO');
  await page.locator('#apply-mapping').click();
  if (!await page.evaluate(() => connected && hardwareSynced && usbFixture.closed === 0 && project.tablaMapeo['%I0.0'].nombre === 'MANDO_RENOMBRADO')) throw Error('Rename lost hardware sync');
  await page.evaluate(() => openMapping());
  await inputRow.locator('[data-field=pin]').selectOption('3');
  await page.locator('#apply-mapping').click();
  await page.waitForFunction(()=>!document.querySelector('#mapping-dialog').open);
  const remapped=await page.evaluate(()=>({connected,hardwareSynced,pin:project.tablaMapeo['%I0.0'].pin,mode:usbFixture.modes[3],closed:usbFixture.closed}));
  if(!remapped.connected||!remapped.hardwareSynced||remapped.pin!==3||remapped.mode!==11||remapped.closed)throw new Error('Remap disconnected USB: '+JSON.stringify(remapped));
  await page.evaluate(()=>openMapping());
  const outputRow=page.locator('#mapping-body tr').filter({has:page.locator('input[data-field=address][value="%Q0.0"]')});
  await outputRow.locator('[data-field=pin]').evaluate(el => { el.value = '3'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.locator('#apply-mapping').click();
  const invalid=await page.locator('#mapping-error').innerText();
  if(!/más de una vez/.test(invalid)||!await page.evaluate(()=>connected))throw new Error('Invalid mapping should retain USB');
  await outputRow.locator('[data-field=pin]').selectOption('13');
  await inputRow.locator('[data-field=pin]').selectOption('2');
  await page.locator('#apply-mapping').click();
  await page.waitForFunction(()=>!document.querySelector('#mapping-dialog').open);
  await page.locator('#toggle-run').click();
  // One missed verification stops outputs, retains the port, and recovers without auto-running.
  await page.evaluate(() => (usbFixture.reply = false));
  await page.waitForFunction(() => !running, {}, { timeout: 8000 });
  const checking = await page.locator("#connect-board").innerText();
  await page.evaluate(() => (usbFixture.reply = true));
  await page.waitForFunction(
    () =>
      document.querySelector("#connect-board").textContent ===
      "USB · conectado",
    {},
    { timeout: 8000 },
  );
  const recovered = await page.evaluate(() => ({
    connected,
    running,
    closed: usbFixture.closed,
  }));
  if (!recovered.connected || recovered.running || recovered.closed)
    throw new Error("Transient recovery failed");
  // Persistent silence must no longer be presented as connected.
  await page.evaluate(() => (usbFixture.reply = false));
  await page.waitForFunction(() => !connected, {}, { timeout: 12000 });
  const disconnected = await page.locator("#connect-board").innerText();
  if (errors.length) throw new Error(errors.join("\n"));
  return {
    physical,
    remapped,
    invalid,
    virtual,
    retained,
    checking,
    recovered,
    disconnected,
    errors,
  };
}
