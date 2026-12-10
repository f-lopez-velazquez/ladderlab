/* Topo Loco 7.18.0 — the Arduino path through the REAL Web Serial adapter and the REAL Firmata client, with simulated electricity (no physical board is opened):
   a fake Uno answers the protocol and holds the level of every pin. The eight push-buttons are D2–D9 to GND (INPUT_PULLUP, pressed = LOW); the eight LEDs are D10–D13 and A0–A3
   (A0 = D14); the vibrator driver is A4 (D18). The app connects through its own UI, verifies the pin modes, and a perfect bot plays a whole match by pulling the pins low.
   Checked: pin modes; every button reaches the Ladder; each LED shows its own mole (never two), goes dark with it; the vibrator pulses once per hit; a learner coil takes an LED over
   from the automatic mirror; pause and the end of the match darken every output; stopping the engine writes all-off. Usage: PORT=3100 node server.js & ;
   NODE_PATH=…/playwright-core CODEGO_BROWSER=/opt/google/chrome/chrome node scripts/browser/verify-topo-usb.cjs [url]   (CODEGO_VERIFY_LABEL names the artifacts) */
const { chromium } = require('playwright-core'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Owner = require('../palm-beat-owner.cjs'), T = require('../../public/topo-model.js'), Project = require('../../public/project.js'), { Ladder } = require('../course/kit.cjs');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', label = process.env.CODEGO_VERIFY_LABEL || 'local';
const artifact = name => path.join('output/playwright', `topo7180-usb-${label}-${name}`);

const solved = (extra = () => {}) => { const p = Ladder(Project.normalizeProject(require('../../public/arcade-model.js').make('topo'))); for (let i = 0; i < 8; i++) p.coil(T.HAMMERS[i], [T.BUTTONS[i], T.MOLES[i]]); extra(p); const out = Project.normalizeProject(p.build()); delete out.huella; return out; };
const withSettings = project => { project.recreation.topo = T.normalizeSettings({ ...project.recreation.topo, inputMode: 'usb', goalMode: 'hits', levels: project.recreation.topo.levels.map(l => ({ ...l, goal: 8 })) }); return project; };

async function session(browser, name, project, { checks, level = 0 }) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' }), errors = [];
  await context.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Arduino QA', equipo: 'Equipo QA' });
  const page = await context.newPage(); page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU|WebGL/.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.TopoUI && window.CODEGO_BRIDGE && window.DialogKit); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 60000 });
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  assert.equal(await page.evaluate(p => CODEGO_BRIDGE.cargarProgramaLadder(p), project), true);
  // the fake Uno: Firmata over a Web Serial port; the level of a pin is what the electricity says (inputs) or what the board was told (outputs)
  await page.evaluate(() => {
    const mock = window.__uno = { writes: [], modes: {}, out: { 0: 0, 1: 0, 2: 0 }, inp: { 0: 0xfc, 1: 0x03, 2: 0 }, controller: null, mask: 0, samples: [] };
    mock.level = pin => (mock.modes[pin] === 1 ? (mock.out[pin >> 3] >> (pin & 7)) & 1 : (mock.inp[pin >> 3] >> (pin & 7)) & 1);
    mock.report = port => { const v = mock.inp[port] || 0; mock.controller?.enqueue(new Uint8Array([0x90 | port, v & 0x7f, (v >> 7) & 0x7f])); };
    // button i is pin i+2 to GND: pressed = LOW
    mock.press = mask => { mock.mask = mask; for (let i = 0; i < 8; i++) { const pin = i + 2, port = pin >> 3, bit = 1 << (pin & 7); if (mask & (1 << i)) mock.inp[port] &= ~bit; else mock.inp[port] |= bit; } mock.report(0); mock.report(1); };
    const port = { getInfo: () => ({ usbVendorId: 0x2341, usbProductId: 0x0043 }), async open() {
      this.readable = new ReadableStream({ start(c) { mock.controller = c; } });
      this.writable = new WritableStream({ write(raw) { const b = [...raw], reply = bytes => mock.controller.enqueue(new Uint8Array(bytes)); mock.writes.push({ t: performance.now(), b });
        if (b[0] === 0xf9) reply([0xf9, 2, 5]);
        if (b[0] === 0xf0 && b[1] === 0x6b) reply([0xf0, 0x6c, ...Array.from({ length: 20 }, () => [0, 1, 1, 1, 11, 1, 127]).flat(), 0xf7]);
        if (b[0] === 0xf4) mock.modes[b[1]] = b[2];
        if ((b[0] & 0xf0) === 0x90) mock.out[b[0] & 15] = b[1] | (b[2] << 7);
        if (b[0] === 0xf0 && b[1] === 0x6d) { const pin = b[2]; reply([0xf0, 0x6e, pin, mock.modes[pin] || 0, mock.level(pin), 0xf7]); }
        if ((b[0] & 0xf0) === 0xd0 && b[1] === 1) mock.report(b[0] & 15);
      } });
    }, async close() {} };
    Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async () => port, getPorts: async () => [port], addEventListener() {} } });
  });
  await page.evaluate(() => { TopoUI.ensureConfig(); TopoUI.open('connection', 'cabinet'); }); await page.waitForFunction(() => document.querySelector('#topo')?.open && document.querySelector('#topo').dataset.tab === 'connection');
  // the wiring page tells the truth about the pins before anything is connected
  const wiring = await page.locator('.tp-connect').innerText(); assert.match(wiring, /D2/); assert.match(wiring, /D9/); assert.match(wiring, /A0/); assert.match(wiring, /A4/); assert.equal(await page.locator('.tp-wiring').count(), 1, 'the wiring diagram is drawn');
  await page.screenshot({ path: artifact(`${name}-wiring.png`) });
  await page.locator('#tp-open-hardware').click(); await page.locator('[name=transport][value=serial]').check(); await page.locator('#start-connection').click();
  await page.waitForFunction(() => connected && hardwareSynced && document.querySelector('#hardware-status').textContent.includes('Placa lista'), null, { timeout: 30000 }); await page.locator('#hardware-dialog [data-close]').click();
  const modes = await page.evaluate(() => __uno.modes); for (let pin = 2; pin <= 9; pin++) assert.equal(modes[pin], 11, `D${pin} is INPUT_PULLUP (a push-button to GND)`); for (let pin = 10; pin <= 18; pin++) assert.equal(modes[pin], 1, `pin ${pin} is an OUTPUT (LED / vibrator driver)`);
  assert.equal(await page.evaluate(() => TopoUI.usesHardwareIndicators), true, 'the cabinet knows the board is connected');
  // electricity reaches the Ladder: every button, alone, goes low and the app reads it as the right PULSADOR_n
  for (let i = 0; i < 8; i++) { await page.evaluate(m => __uno.press(m), 1 << i); await page.waitForFunction(i => TopoGame.BUTTONS.every((a, k) => !!physicalInputs[a] === (k === i)), i, { timeout: 4000 }); } await page.evaluate(() => __uno.press(0)); await page.waitForFunction(() => TopoGame.BUTTONS.every(a => !physicalInputs[a]), null, { timeout: 4000 });
  await page.evaluate(() => { TopoUI.open('home', 'cabinet'); }); await page.waitForFunction(() => document.querySelector('#topo').dataset.tab === 'home');
  if (level) {
    await page.locator(`#topo [data-level="${level}"]`).click();
    await page.evaluate(() => {
      const Game = TopoGame.Game;
      TopoGame.Game = class extends Game {
        constructor(config, levelIndex) { super({ ...config, runSeed: 7 }, levelIndex); }
      };
    });
  }
  await page.locator('#tp-play').click(); await page.waitForFunction(() => TopoUI.game && ['countdown', 'playing'].includes(TopoUI.game.state), null, { timeout: 30000 });
  await checks.beforeBot?.(page);
  // the perfect bot pulls the pins; the sampler watches the electricity on the output pins
  await page.evaluate(() => {
    const g0 = () => TopoUI.game, bot = window.__bot = { done: new Set(), hole: -1, until: 0, presses: 0 }, mock = window.__uno; window.__samples = [];
    window.__botTimer = setInterval(() => { const g = g0(); if (!g || g.state !== 'playing') return; const now = performance.now(), m = g.mole;
      if (bot.hole >= 0 && now >= bot.until) { mock.press(0); bot.hole = -1; }
      if (bot.hole < 0 && m && m.status === 'pending' && g.time(now) - m.appearAt >= 220 && !bot.done.has(m.id)) { bot.done.add(m.id); bot.hole = m.hole; bot.until = now + 110; bot.presses++; mock.press(1 << m.hole); } }, 6);
    window.__sampler = setInterval(() => { const g = g0(); if (!g) return; let led = 0; for (let i = 0; i < 8; i++) led |= mock.level(10 + i) << i; const hole = g.state === 'playing' && g.mole && g.mole.status === 'pending' && g.signals[TopoGame.MOLES[g.mole.hole]] ? g.mole.hole : -1; window.__samples.push({ t: performance.now(), hole, led, vib: mock.level(18), state: g.state }); }, 4);
  });
  await checks.during?.(page);
  await page.waitForFunction(() => ['complete', 'gameover'].includes(TopoUI.game?.state), null, { timeout: 120000, polling: 100 }); await page.evaluate(() => { clearInterval(__botTimer); __uno.press(0); }); await page.waitForTimeout(500);
  const end = await page.evaluate(() => { const g = TopoUI.game, s = window.__samples; clearInterval(__sampler); return { state: g.state, hits: g.stats.hits, misses: g.stats.misses, presses: __bot.presses, samples: s, ledNow: [...Array(8)].map((_, i) => __uno.level(10 + i)), vibNow: __uno.level(18), writes: __uno.writes.length }; });
  assert.equal(end.state, 'complete'); assert.equal(end.misses, 0, 'a perfect match through the electrical path'); assert.equal(end.hits, 8);
  assert.deepEqual(end.ledNow, Array(8).fill(0), 'every LED is dark when the match ends'); assert.equal(end.vibNow, 0, 'the vibrator driver is off when the match ends');
  const result = await checks.after(page, end); await page.screenshot({ path: artifact(`${name}-end.png`) });
  // stopping the engine writes all-off
  await page.evaluate(() => CodeGO.stopSimulation()); await page.waitForTimeout(400); const off = await page.evaluate(() => [...Array(9)].map((_, i) => __uno.level(10 + i))); assert.deepEqual(off, Array(9).fill(0), 'stopping the simulation leaves every output low');
  assert.deepEqual(errors, [], `${name}: console`); await context.close(); return { ...result, hits: end.hits, presses: end.presses, writes: end.writes };
}

// Folds the 4 ms samples into runs and checks the electricity against the game: a mole up for ≥ 150 ms lights exactly its LED, no mole for ≥ 150 ms lights none.
function judgeLeds(samples, { skipHole = -1 } = {}) {
  let bad = 0, checked = 0, runStart = 0, lastKey = null; const lines = [];
  samples.forEach((s, i) => { const key = s.hole; if (key !== lastKey) { lastKey = key; runStart = s.t; } if (s.state !== 'playing') return; if (s.t - runStart < 150) return;
    if (skipHole >= 0 && s.hole === skipHole) return; checked++; const expected = s.hole >= 0 ? 1 << s.hole : 0, ledsOnly = skipHole >= 0 ? s.led & ~(1 << skipHole) : s.led; if (ledsOnly !== (skipHole >= 0 ? expected & ~(1 << skipHole) : expected)) { bad++; if (lines.length < 3) lines.push(s); } });
  return { checked, bad, lines };
}
const vibEdges = samples => { let edges = 0, prev = 0; for (const s of samples) { if (s.vib && !prev) edges++; prev = s.vib; } return edges; };

(async () => {
  fs.mkdirSync('output/playwright', { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CODEGO_BROWSER || '/usr/bin/chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] }), report = { url, sessions: [] };
  try {
    if (process.env.ONLY === 'groups') {
      const grouped = await session(browser, 'groups', withSettings(solved()), { level: 2, checks: {
        beforeBot: async page => {
          await page.waitForFunction(() => TopoUI.game.moles.length === 3 && TopoUI.game.moles.every(({ hole }) => __uno.level(10 + hole) === 1));
          const holes = await page.evaluate(() => TopoUI.game.moles.map(mole => mole.hole));
          const sensors = await page.evaluate(() => TopoGame.MOLES.flatMap((a, i) => engine.leerValor(a) ? [i] : []));
          assert.deepEqual(sensors, [...holes].sort((a, b) => a - b));
          assert.match(await page.locator('#tp-live').textContent(), /3 topos/);
          await page.screenshot({ path: artifact('groups-playing.png') });
          await page.evaluate(holes => __uno.press((1 << holes[0]) | (1 << holes[1])), holes);
          await page.waitForFunction(holes => TopoUI.game.stats.hits === 2 && TopoUI.game.moles[0]?.hole === holes[2]
            && holes.slice(0, 2).every(hole => engine.leerValor(TopoGame.HITS[hole])), holes);
          await page.waitForFunction(last => __uno.level(10 + last) === 1
            && Array.from({ length: 8 }, (_, hole) => hole === last || __uno.level(10 + hole) === 0).every(Boolean), holes[2]);
          await page.evaluate(() => __uno.press(0));
        },
        after: async () => ({ triple: true, independentHits: true, remainingLed: true }),
      } });
      report.sessions.push({ name: 'groups', ...grouped }); console.log('OK groups', JSON.stringify(grouped));
      return;
    }
    // 1. the automatic indicators: each LED mirrors its own mole, the vibrator pulses once per hit
    const auto = await session(browser, 'automatic', withSettings(solved()), { checks: { after: async (page, end) => {
      const j = judgeLeds(end.samples), census = { total: end.samples.length, playing: end.samples.filter(x => x.state === 'playing').length, withMole: end.samples.filter(x => x.hole >= 0).length, ledNonZero: end.samples.filter(x => x.led).length }; assert.ok(j.checked > 400, `enough LED samples (${j.checked}) ${JSON.stringify(census)}`); assert.equal(j.bad, 0, `LEDs follow the moles through the pins: ${JSON.stringify(j.lines)}`);
      const edges = vibEdges(end.samples); assert.equal(edges, end.hits, `the vibrator pulses once per hit (${edges}/${end.hits})`);
      const lit = new Set(end.samples.filter(s => s.led).map(s => s.led)); assert.ok([...lit].every(v => (v & (v - 1)) === 0), 'never two LEDs at once (one mole at a time)'); assert.ok(lit.size >= 4, `several different LEDs lit during the match (${[...lit]})`);
      return { ledSamples: j.checked, vibratorPulses: edges, distinctLeds: lit.size };
    } } }); report.sessions.push({ name: 'automatic', ...auto }); console.log('OK automatic', JSON.stringify(auto));
    // 2. a learner coil takes LED 8 over from the automatic mirror: ACIERTO (%Q3.2) → LED_TOPO_8 lights for every hit, whatever mole is up; the other seven keep following their moles
    const owned = await session(browser, 'learner-led', withSettings(solved(L => L.coil(T.LEDS[7], [T.RESULTS[2]]))), { checks: { after: async (page, end) => {
      const own = await page.evaluate(() => TopoGame.programmedOutputs(CODEGO_BRIDGE.obtenerEstado().project).has('%Q1.7')); assert.equal(own, true);
      const j = judgeLeds(end.samples, { skipHole: 7 }); assert.ok(j.checked > 300 && j.bad === 0, `the other seven LEDs still follow their moles: ${JSON.stringify(j)}`);
      let pulses = 0, prev = 0, whileMole8 = 0; for (const s of end.samples) { const on = (s.led >> 7) & 1; if (on && !prev) pulses++; prev = on; if (s.hole === 7 && on && s.state === 'playing') whileMole8++; }
      assert.ok(pulses >= end.hits - 1 && pulses <= end.hits + 1, `LED 8 flashes with ACIERTO (${pulses} flashes, ${end.hits} hits)`); return { led8Flashes: pulses };
    } } }); report.sessions.push({ name: 'learner-led', ...owned }); console.log('OK learner-led', JSON.stringify(owned));
    // 3. pause darkens the outputs at once
    const paused = await session(browser, 'pause', withSettings(solved()), { checks: { during: async page => {
      await page.waitForFunction(() => __uno.samples.length >= 0 && TopoUI.game.state === 'playing' && TopoUI.game.stats.hits >= 2, null, { timeout: 60000 });
      await page.waitForFunction(() => TopoUI.game.mole && TopoUI.game.mole.status === 'pending' && __uno.level(10 + TopoUI.game.mole.hole) === 1, null, { timeout: 20000, polling: 10 });
      await page.evaluate(() => clearInterval(__botTimer)); await page.keyboard.press('Escape'); await page.waitForFunction(() => TopoUI.game.state === 'paused'); await page.waitForTimeout(350);
      const dark = await page.evaluate(() => [...Array(9)].map((_, i) => __uno.level(10 + i))); assert.deepEqual(dark, Array(9).fill(0), 'pausing darkens every LED and the vibrator');
      await page.keyboard.press('Escape'); await page.waitForFunction(() => TopoUI.game.state === 'playing');
      await page.evaluate(() => { const bot = window.__bot; window.__botTimer = setInterval(() => { const g = TopoUI.game, mock = __uno; if (!g || g.state !== 'playing') return; const now = performance.now(), m = g.mole; if (bot.hole >= 0 && now >= bot.until) { mock.press(0); bot.hole = -1; } if (bot.hole < 0 && m && m.status === 'pending' && g.time(now) - m.appearAt >= 220 && !bot.done.has(m.id)) { bot.done.add(m.id); bot.hole = m.hole; bot.until = now + 110; bot.presses++; mock.press(1 << m.hole); } }, 6); });
    }, after: async () => ({ paused: true }) } }); report.sessions.push({ name: 'pause', ...paused }); console.log('OK pause', JSON.stringify(paused));
  } finally { await browser.close(); }
  fs.writeFileSync(artifact('report.json'), JSON.stringify(report, null, 2) + '\n'); console.log(`OK ${report.sessions.length} sessions`);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
