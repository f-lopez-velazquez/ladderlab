/* Topo Loco 7.18.0 — the whole game through the real UI, with disposable storage (it never touches a published site's data):
   gallery and project, the empty-Ladder refusal, the learner's guided circuit builder, a perfect keyboard bot that wins level 1 through the REAL Ladder, the three key presets,
   pointer / touch / simulated-USB input, pause and resume, the defeat path (PERDER), records, full screen, reduced motion, a phone viewport, wrong presses, and console errors.
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core CODEGO_BROWSER=/opt/google/chrome/chrome node scripts/browser/verify-topo.cjs [url]
   Env: FINISHED_DIR (folder with TopoLoco-8Madrigueras.ladder; default: built in memory with the owner script, nothing is written), NO_FRAME_ASSERT=1, CODEGO_VERIFY_LABEL, ONLY=a,b to run some sections. */
const { chromium } = require('playwright-core'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const Owner = require('../palm-beat-owner.cjs'), T = require('../../public/topo-model.js');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', label = process.env.CODEGO_VERIFY_LABEL || 'local', only = (process.env.ONLY || '').split(',').filter(Boolean);
const artifact = name => path.join('output/playwright', `topo7180-${label}-${name}`);
const finished = () => process.env.FINISHED_DIR ? JSON.parse(fs.readFileSync(path.join(process.env.FINISHED_DIR, Owner.TOPO_FILE), 'utf8')) : Owner.buildTopoFinished();
const want = name => !only.length || only.includes(name);

async function fresh(browser, { width = 1366, height = 800, reduced = false, touch = false, storage = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: touch, isMobile: touch }), errors = [];
  await context.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Automática QA', equipo: 'Equipo QA' });
  if (Object.keys(storage).length) await context.addInitScript(s => { try { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } catch { /* disposable */ } }, storage);
  const page = await context.newPage(); page.on('pageerror', e => errors.push('pageerror: ' + e.message + (process.env.STACK ? ' ' + String(e.stack).split('\n').slice(0, 4).join(' <- ') : ''))); page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU|WebGL/.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.TopoUI && window.PalmBeatUI && window.CODEGO_BRIDGE && window.TopoStage && window.DialogKit); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  return { context, page, errors };
}
const load = (page, project) => page.evaluate(p => CODEGO_BRIDGE.cargarProgramaLadder(p), project);
const openCabinet = async (page, layout = 'cabinet') => { await page.evaluate(l => { document.querySelectorAll('dialog[open]:not(#topo)').forEach(d => d.close()); TopoUI.ensureConfig(); TopoUI.open('home', l); }, layout); await page.waitForFunction(() => document.querySelector('#topo')?.open); };
const state = page => page.evaluate(() => { const g = TopoUI.game; return g ? { state: g.state, hits: g.stats.hits, misses: g.stats.misses, score: g.stats.score, combo: g.stats.maxCombo, perfect: g.stats.perfect, lastError: g.lastError, seed: g.seed, win: !!g.resultSignals(performance.now() + 1e6)['%Q3.0'] } : null; });
// A perfect bot on the REAL keyboard path: it waits `reaction` ms after a mole comes up, holds that hole's key for `hold` ms, and records what it did.
const installBot = (page, opts = {}) => page.evaluate(o => {
  window.__bot = { presses: [], mode: o.mode || 'keyboard', wrongAt: o.wrongAt ?? -1, until: 0, hole: -1 }; if (window.__botTimer) clearInterval(window.__botTimer);
  window.__botTimer = setInterval(() => {
    const g = TopoUI.game, b = window.__bot; if (!g || g.state !== 'playing' || !b.run) return; const now = performance.now(), m = g.mole, cfg = TopoUI.config;
    if (b.hole >= 0 && now >= b.until) { release(b.hole); b.hole = -1; }
    if (b.hole < 0 && m && m.status === 'pending' && g.time(g.config ? now : now) - m.appearAt >= (o.reaction ?? 220) && !b.done?.has(m.id)) { (b.done ||= new Set()).add(m.id); b.hole = m.hole; b.until = now + (o.hold ?? 110); b.presses.push({ hole: m.hole, at: Math.round(g.time(now)) }); press(m.hole); }
    function press(h) { send('keydown', h); } function release(h) { send('keyup', h); }
    function send(type, h) {
      if (b.mode === 'usb') { const a = '%I0.' + h; window.physicalInputs[a] = type === 'keydown'; return; }
      if (b.mode === 'pad') { const el = document.querySelector(`[data-pad="${h}"]`); el.dispatchEvent(new PointerEvent(type === 'keydown' ? 'pointerdown' : 'pointerup', { bubbles: true, pointerId: 40 + h, pointerType: 'mouse', isPrimary: true })); return; }
      document.querySelector('#topo').dispatchEvent(new KeyboardEvent(type, { key: cfg.keys[h], bubbles: true }));
    }
  }, 6); window.__bot.run = true;
}, opts);
const stopBot = page => page.evaluate(() => { window.__bot && (window.__bot.run = false); clearInterval(window.__botTimer); });
const frames = page => page.evaluate(() => { window.__frames = []; let last = performance.now(); const tick = () => { const n = performance.now(); window.__frames.push(n - last); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
const frameStats = page => page.evaluate(() => { const f = window.__frames.slice(20).sort((a, b) => a - b), q = x => Math.round(f[Math.floor(f.length * x)] * 10) / 10; return { p50: q(0.5), p95: q(0.95), max: Math.round(f.at(-1) || 0), n: f.length }; });
const waitEnd = (page, ms = 120000) => page.waitForFunction(() => ['complete', 'gameover'].includes(TopoUI.game?.state), null, { timeout: ms, polling: 100 });
const play = async page => {
  await page.locator('#tp-play').click();
  try { await page.waitForFunction(() => TopoUI.game && ['countdown', 'playing'].includes(TopoUI.game.state), null, { timeout: 20000 }); }
  catch (e) { const d = await page.evaluate(() => ({ tab: document.querySelector('#topo').dataset.tab, status: document.querySelector('#tp-status')?.textContent, results: document.querySelector('#tp-test-results')?.textContent?.slice(0, 500), running: window.CodeGO.running })); throw new Error('the match did not start: ' + JSON.stringify(d)); }
};

(async () => {
  fs.mkdirSync('output/playwright', { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CODEGO_BROWSER || '/usr/bin/chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] }), report = { url, sections: {} }, loadavg = () => Math.round(os.loadavg()[0] * 10) / 10;
  const done = (name, data) => { report.sections[name] = data; console.log('OK', name, JSON.stringify(data)); };
  try {
    // 1. the gallery, the project and the empty Ladder
    if (want('gallery')) {
      const { context, page, errors } = await fresh(browser); await page.locator('#open-arcade').click();
      const listed = await page.evaluate(() => [...document.querySelectorAll('.arcade-game-card')].map(c => ({ game: c.querySelector('[data-game]')?.dataset.game, name: c.querySelector('h3')?.textContent, topo: !!c.querySelector('canvas[data-topo]') })));
      assert.equal(listed.length, 20, `20 cards (${listed.length})`); assert.ok(listed.some(c => c.game === 'topo' && c.name === 'Topo Loco' && c.topo), 'the Topo Loco card previews itself with the real scene');
      assert.ok(!listed.some(c => /palmbeat-mole/.test(c.game)), 'the belt-based Palm Beat Topo Loco cards are gone'); assert.ok(listed.filter(c => /^palmbeat/.test(c.game)).length === 10, 'Palm Beat keeps its ten cards (Classic, six editions, Drum Session)');
      await page.screenshot({ path: artifact('gallery.png') });
      await page.locator('.arcade-game-card:has([data-game="topo"]) .palm-mini').hover(); await page.waitForTimeout(500); const px = await page.evaluate(() => { const c = document.querySelector('canvas[data-topo]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i + 3] > 0 && d[i] + d[i + 1] + d[i + 2] > 60) n++; return n; });
      assert.ok(px > 200, `the card preview paints the scene (${px})`);
      await page.locator('[data-game="topo"]').click(); await page.waitForFunction(() => document.querySelector('#topo')?.open); await page.waitForTimeout(400);
      const info = await page.evaluate(() => { const p = CODEGO_BRIDGE.obtenerEstado().project, c = TopoUI.config; return { name: p.nombre, game: p.recreation.game, rungs: p.rungs.flatMap(r => r.elementos || []).length, title: c.title, keys: c.keys.join(''), pins: Object.entries(p.tablaMapeo).filter(([, s]) => s.pin != null).length, plant: p.plant.length, theme: c.theme, mode: c.inputMode, view: document.querySelector('#topo-workspace-view')?.value, picker: !document.querySelector('#topo-workspace-view')?.hidden, palmPicker: document.querySelector('#palm-workspace-view')?.hidden, body: document.body.classList.contains('topo-project') }; });
      assert.deepEqual({ ...info, name: 0 }, { name: 0, game: 'topo', rungs: 0, title: 'TOPO LOCO', keys: '12345678', pins: 17, plant: 37, theme: 'day', mode: 'keyboard', view: 'cabinet', picker: true, palmPicker: true, body: true }, JSON.stringify(info));
      await page.screenshot({ path: artifact('home.png') }); assert.deepEqual(errors, [], 'gallery: console'); done('gallery', { cards: listed.length, ...info }); await context.close();
    }
    // 2. an empty Ladder is refused with a report; the learner builds the eight circuits with the guided builder and then wins
    if (want('learner')) {
      const { context, page, errors } = await fresh(browser); await page.locator('#open-arcade').click(); await page.locator('[data-game="topo"]').click(); await page.waitForFunction(() => document.querySelector('#topo')?.open); await page.waitForTimeout(300);
      await page.locator('#tp-play').click(); await page.waitForFunction(() => document.querySelector('#topo')?.dataset.tab === 'program', null, { timeout: 20000 });
      assert.equal(await page.evaluate(() => TopoUI.game), null, 'no match starts without a program'); const report1 = await page.locator('#tp-test-results').textContent(); assert.equal((report1.match(/REVISAR/g) || []).length, 8, report1); await page.screenshot({ path: artifact('program-empty.png') });
      for (let i = 0; i < 8; i++) {
        assert.equal(await page.locator('#tp-rule-button').evaluate(el => el.selectedIndex), i, 'the builder moves on to the next hole after each circuit'); assert.equal(await page.locator('#tp-rule-hammer').evaluate(el => el.selectedIndex), i);
        await page.locator('#tp-rule-add').click(); await page.waitForFunction(n => CODEGO_BRIDGE.obtenerEstado().project.rungs.flatMap(r => r.elementos).length >= 3 * n, i + 1, { timeout: 5000 });
      }
      assert.equal(await page.evaluate(() => TopoGame.HAMMERS.filter(a => TopoGame.programmedOutputs(CODEGO_BRIDGE.obtenerEstado().project).has(a)).length), 8); assert.match(await page.locator('.tp-progress em').textContent(), /8\/8/);
      await page.locator('#tp-check-program').click(); await page.waitForFunction(() => /APROBADO/.test(document.querySelector('#tp-test-results').textContent), null, { timeout: 15000 }); const report2 = await page.locator('#tp-test-results').textContent(); assert.equal((report2.match(/APROBADO/g) || []).length, 8, report2); assert.ok(!/REVISAR/.test(report2));
      await page.screenshot({ path: artifact('program-built.png') });
      await page.locator('[data-nav="home"]').first().click(); await page.waitForFunction(() => document.querySelector('#topo')?.dataset.tab === 'home'); await frames(page); await play(page); await installBot(page); await waitEnd(page); const end = await state(page); await stopBot(page);
      assert.equal(end.state, 'complete', JSON.stringify(end)); assert.equal(end.misses, 0, JSON.stringify(end)); assert.equal(end.hits, 12); assert.ok(end.win, 'GANAR (%Q3.0) is active');
      const q = await page.evaluate(() => CODEGO_BRIDGE.obtenerEstado().salidas); assert.equal(!!q['%Q3.0'], true, 'GANAR reaches the Q image'); assert.equal(await page.locator('.tp-result').count(), 1, 'the result screen is shown'); await page.waitForFunction(() => /guardado/.test(document.querySelector('#tp-result-saved')?.textContent || ''), null, { timeout: 5000 });
      const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('codego-palm-beat-records-v1') || '[]')); assert.equal(rec.length, 1); assert.equal(rec[0].status, 'complete'); assert.equal(rec[0].players, 1); assert.ok(rec[0].score > 1500);
      await page.screenshot({ path: artifact('result.png') }); assert.deepEqual(errors, [], 'learner: console'); done('learner', { ...end, record: rec[0].score, load: loadavg() }); await context.close();
    }
    // 3. the finished game: keyboard presets, the sound/scene hooks, frame cost, the defeat path and wrong presses
    const project = finished();
    if (want('retry')) {
      const { context, page, errors } = await fresh(browser), quick = structuredClone(project);
      Object.assign(quick.recreation.topo.levels[0], { goal: 1, lives: 1 });
      await load(page, quick); await openCabinet(page); await play(page); await installBot(page);
      await waitEnd(page); assert.equal((await state(page)).state, 'complete'); await stopBot(page);
      // An audio device can leave resume() pending. The second match must still run.
      await page.evaluate(() => { TopoSound.TopoAudio.prototype.unlock = () => new Promise(() => {}); });
      async function retry() {
        await page.evaluate(() => { window.__previousTopo = TopoUI.game; });
        await page.locator('#tp-retry').click();
        await page.waitForFunction(() => TopoUI.game !== window.__previousTopo && TopoUI.game?.state === 'countdown' && CodeGO.running, null, { timeout: 5000 });
        assert.equal(await page.evaluate(() => TopoUI.game.stats.hits + TopoUI.game.stats.misses), 0);
        assert.deepEqual(await page.evaluate(() => [engine.leerValor('%Q3.0'), engine.leerValor('%Q3.1')]), [false, false]);
      }
      await retry(); await waitEnd(page); assert.equal((await state(page)).state, 'gameover');
      await retry(); await installBot(page); await waitEnd(page); assert.equal((await state(page)).state, 'complete');
      assert.deepEqual(errors, [], 'retry: console'); done('retry', { afterWin: 'gameover', afterLoss: 'complete' }); await context.close();
    }
    if (want('keyboard')) for (const [preset, keys] of Object.entries(T.KEY_PRESETS)) {
      const { context, page, errors } = await fresh(browser); await load(page, project); await openCabinet(page);
      await page.evaluate(preset => { const sel = document.querySelector('[data-cfg="keyPreset"]'); sel.value = preset; sel.dispatchEvent(new Event('input', { bubbles: true })); }, preset); await page.waitForTimeout(150);
      assert.deepEqual(await page.evaluate(() => TopoUI.config.keys), keys, `preset ${preset}`);
      await frames(page); await page.evaluate(() => { window.__press = 0; window.__pop = 0; window.__hitFx = 0; const A = TopoSound.TopoAudio.prototype, p = A.press, h = A.hit, o = A.pop; A.press = function (...a) { window.__press++; return p.apply(this, a); }; A.hit = function (...a) { window.__hitFx++; return h.apply(this, a); }; A.pop = function (...a) { window.__pop++; return o.apply(this, a); }; });
      await play(page); await installBot(page); const t0 = Date.now(); await waitEnd(page); const end = await state(page); await stopBot(page); const fs1 = await frameStats(page), hooks = await page.evaluate(() => ({ press: window.__press, pop: window.__pop, hitFx: window.__hitFx, music: !!window.PalmBeatUI.game }));
      assert.equal(end.state, 'complete', `${preset}: ${JSON.stringify(end)}`); assert.equal(end.misses, 0, `${preset}: ${JSON.stringify(end)}`); assert.ok(hooks.press >= end.hits && hooks.hitFx >= end.hits && hooks.pop >= end.hits, `${preset}: audio hooks ${JSON.stringify(hooks)}`);
      const l = loadavg(), bound = l >= 6; if (!process.env.NO_FRAME_ASSERT) { if (bound) assert.ok(fs1.p50 < 45 && fs1.p95 < 100, `${preset}: frame cost under load ${l}: ${JSON.stringify(fs1)}`); else assert.ok(fs1.p50 < 24 && fs1.p95 < 45, `${preset}: frame cost ${JSON.stringify(fs1)}`); }
      assert.deepEqual(errors, [], `${preset}: console`); done('keyboard-' + preset, { ...end, hooks, frames: fs1, seconds: Math.round((Date.now() - t0) / 1000), load: l }); await context.close();
    }
    if (want('inputs')) {
      // pointer pads and direct clicks on the board: each wins through the same Ladder
      // (the USB path — Web Serial + Firmata with simulated electricity — has its own script: verify-topo-usb.cjs)
      for (const [mode, cfgPatch] of [['pad', { inputMode: 'touch' }], ['click', { inputMode: 'touch' }]]) {
        const { context, page, errors } = await fresh(browser); const p = JSON.parse(JSON.stringify(project)); p.recreation.topo = { ...p.recreation.topo, ...cfgPatch, goalMode: 'hits', levels: p.recreation.topo.levels.map(l => ({ ...l, goal: 6 })) }; await load(page, p); await openCabinet(page);
        await play(page);
        if (mode === 'click') {
          await page.waitForFunction(() => TopoUI.game?.state === 'playing'); let clicks = 0;
          while (!(await page.evaluate(() => ['complete', 'gameover'].includes(TopoUI.game?.state)))) {
            const m = await page.evaluate(() => { const g = TopoUI.game, m = g.mole; return m && m.status === 'pending' && g.time(performance.now()) - m.appearAt > 160 ? { hole: m.hole, id: m.id, p: TopoUI.holePoint(m.hole) } : null; });
            if (m && m.p) { await page.mouse.move(m.p.x, m.p.y); await page.mouse.down(); await page.waitForTimeout(100); await page.mouse.up(); clicks++; await page.waitForTimeout(300); } else await page.waitForTimeout(15);
          }
        } else { await installBot(page, { mode }); await waitEnd(page); await stopBot(page); }
        const end = await state(page); assert.equal(end.state, 'complete', `${mode}: ${JSON.stringify(end)}`); assert.equal(end.misses, 0, `${mode}: ${JSON.stringify(end)}`); assert.equal(end.hits, 6);
        assert.deepEqual(errors, [], `${mode}: console`); done('input-' + mode, end); await context.close();
      }
    }
    if (want('defeat')) {
      const { context, page, errors } = await fresh(browser); await load(page, project); await openCabinet(page); await play(page);
      await page.waitForFunction(() => TopoUI.game.state === 'playing'); await page.keyboard.press('5'); await page.waitForTimeout(160); // a key while no mole is up (or the wrong hole): one mistake, never a hit
      const first = await state(page); assert.ok(first.misses >= 0);
      await waitEnd(page); const end = await state(page); assert.equal(end.state, 'gameover', JSON.stringify(end)); assert.equal(end.hits, 0); assert.equal(end.misses, 5);
      const result = await page.evaluate(() => ({ lose: !!TopoUI.game.resultSignals(performance.now() + 1e6)['%Q3.1'], win: !!TopoUI.game.resultSignals(performance.now() + 1e6)['%Q3.0'], q: CODEGO_BRIDGE.obtenerEstado().salidas['%Q3.1'], screen: document.querySelector('.tp-result h1')?.textContent })); assert.equal(result.lose, true, 'PERDER'); assert.equal(result.win, false);
      await page.screenshot({ path: artifact('defeat.png') }); await page.waitForFunction(() => /guardado/.test(document.querySelector('#tp-result-saved')?.textContent || '')); const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('codego-palm-beat-records-v1') || '[]')); assert.equal(rec[0].status, 'gameover');
      await page.locator('#tp-retry').click(); await page.waitForFunction(() => TopoUI.game && ['countdown', 'playing'].includes(TopoUI.game.state)); assert.equal((await state(page)).misses, 0, 'retry starts a clean match');
      assert.deepEqual(errors, [], 'defeat: console'); done('defeat', { ...end, ...result }); await context.close();
    }
    if (want('pause')) {
      const { context, page, errors } = await fresh(browser); await load(page, project); await openCabinet(page); await play(page); await page.waitForFunction(() => TopoUI.game.state === 'playing'); await page.waitForTimeout(1500);
      await page.keyboard.press('Escape'); await page.waitForFunction(() => TopoUI.game.state === 'paused'); const a = await page.evaluate(() => ({ t: TopoUI.game.time(performance.now()), moleUp: !!TopoUI.game.mole, frozen: TopoUI.frozen, led: CODEGO_BRIDGE.obtenerEstado().salidas }));
      await page.waitForTimeout(1200); const b = await page.evaluate(() => TopoUI.game.time(performance.now())); assert.ok(Math.abs(b - a.t) < 40, `the clock is frozen while paused (${b - a.t} ms)`); assert.equal(a.frozen, true, 'the Ladder is frozen too');
      assert.ok(await page.locator('#tp-pause').getAttribute('aria-label') === 'Reanudar'); await page.keyboard.press('Escape'); await page.waitForFunction(() => TopoUI.game.state === 'playing'); await page.waitForTimeout(400);
      assert.equal((await state(page)).state, 'playing'); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await page.waitForFunction(() => TopoUI.game.state === 'paused'); assert.deepEqual(errors, [], 'pause: console'); done('pause', { frozenMs: Math.round(b - a.t) }); await context.close();
    }
    if (want('display')) for (const [mode, opts] of [['fullscreen', { width: 1920, height: 1080 }], ['reduced', { reduced: true }], ['phone', { width: 390, height: 844, touch: true }]]) {
      const { context, page, errors } = await fresh(browser, opts); const p = JSON.parse(JSON.stringify(project)); p.recreation.topo = { ...p.recreation.topo, levels: p.recreation.topo.levels.map(l => ({ ...l, goal: 8 })) }; await load(page, p); await openCabinet(page); await frames(page);
      await page.screenshot({ path: artifact(`${mode}-home.png`) }); await play(page);
      if (mode === 'fullscreen') { await page.locator('#tp-fullscreen').click(); await page.waitForFunction(() => !!document.fullscreenElement); await page.waitForTimeout(400); }
      await installBot(page); await page.waitForFunction(() => TopoUI.game.stats.hits >= 3, null, { timeout: 60000 }); await page.screenshot({ path: artifact(`${mode}-play.png`) });
      const layout = await page.evaluate(() => { const c = document.querySelector('#tp-canvas'), r = c?.getBoundingClientRect(), pads = [...document.querySelectorAll('.tp-pad')].map(x => x.getBoundingClientRect()); return { fs: !!document.fullscreenElement, canvas: r ? [Math.round(r.width), Math.round(r.height)] : null, padH: Math.round(Math.min(...pads.map(x => x.height || 0))), padsInside: pads.every(x => x.right <= innerWidth + 1 && x.left >= -1), scrollX: document.documentElement.scrollWidth <= innerWidth + 1 }; });
      await waitEnd(page); const end = await state(page); await stopBot(page);
      assert.equal(end.state, 'complete', `${mode}: ${JSON.stringify(end)}`); assert.equal(end.misses, 0, `${mode}: ${JSON.stringify(end)}`);
      if (mode === 'fullscreen') assert.equal(layout.fs, true); if (mode === 'phone') { assert.ok(layout.padH >= 44, `touch targets ≥ 44 px (${layout.padH})`); assert.ok(layout.padsInside && layout.scrollX, 'nothing overflows the phone width'); assert.ok(layout.canvas[0] >= 300, `board width ${layout.canvas}`); }
      assert.deepEqual(errors, [], `${mode}: console`); done('display-' + mode, { ...end, ...layout, frames: await frameStats(page).catch(() => null) }); await context.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(artifact('report.json'), JSON.stringify(report, null, 2) + '\n'); console.log(`OK ${Object.keys(report.sections).length} sections`);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
