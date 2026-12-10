/* Browser integration for Palm Beat. Private test programs stay outside public/.
   NODE_PATH=.../@playwright/cli/node_modules node scripts/browser/verify-palm-beat.cjs [URL] [--skip-offline]
   Uses disposable profiles, real controls and the actual CodeGO Ladder scan. No physical USB is opened. */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Arcade = require('../../public/arcade-model.js');
const { Ladder } = require('../course/kit.cjs');
const {buildOwnerProject}=require('../palm-beat-owner.cjs');
const base = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/';
const skipOffline = process.argv.includes('--skip-offline');
const output = path.resolve(__dirname, '../../output/playwright');
fs.mkdirSync(output, { recursive: true });
const summary = { url: base, checks: [], screenshots: [] };
const check = name => { summary.checks.push(name); console.log('OK', name); };
const auto = () => { window.__codegoAutomation = { nombre: 'Prueba Palm Beat', matricula: 'QA-PALM', grupo: 'QA', equipo: 'QA Palm Beat' }; };
const errors = [];
let fakeClock = false;
const track = page => page.on('pageerror', error => errors.push(error.message));

function wave() {
  const sampleRate = 8000, samples = 4000, file = Buffer.alloc(44 + samples * 2);
  file.write('RIFF'); file.writeUInt32LE(file.length - 8, 4); file.write('WAVE', 8); file.write('fmt ', 12);
  file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22); file.writeUInt32LE(sampleRate, 24);
  file.writeUInt32LE(sampleRate * 2, 28); file.writeUInt16LE(2, 32); file.writeUInt16LE(16, 34);
  file.write('data', 36); file.writeUInt32LE(samples * 2, 40);
  for (let n = 0; n < samples; n++) file.writeInt16LE(Math.round(Math.sin(n / sampleRate * 2 * Math.PI * 440) * 3000), 44 + n * 2);
  return file;
}
function exercise(mode = 'correct', overrides = {}) {
  const p = buildOwnerProject();
  p.recreation.palmBeat = { ...p.recreation.palmBeat, endless: false, players: 2, inputMode: 'keyboard', motion: false, entranceMotion: false,
    levels: [{ id: 'browser', name: 'Prueba de integración', difficulty: 'intermediate', bpm: 120, duration: 6, lives: 6,
      minScore: 1, minAccuracy: 100, windowMs: 200, syncMs: 100, notes: [{ beat: 0, lanes: [0] }, { beat: 2, lanes: [1] }, { beat: 4, lanes: [0, 1] }, { beat: 6, lanes: [2, 3] }] }], ...overrides };
  if(mode==='high'){p.rungs=[];const l=Ladder(p);l.rule([['%I1.3']],'%Q0.3');l.rule([['%I1.2','!%I1.3']],'%Q0.2');l.rule([['!%M15.7']],'%Q0.0');return l.build();}
  return p;
}
async function ready(page) {
  await page.waitForFunction(() => window.CODEGO_BRIDGE && window.PalmBeatUI && window.DialogKit && window.IdentityUI);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
}
async function load(page, p) {
  const closing = page.evaluate(() => new Promise(resolve => {
    const d = document.querySelector('#palm-beat');
    if (!d?.open) return resolve();
    d.addEventListener('close', resolve, { once: true }); d.close();
  }));
  if (fakeClock) await page.clock.runFor(40);
  await closing;
  assert.equal(await page.evaluate(raw => CODEGO_BRIDGE.cargarProgramaLadder(raw), p), true);
  await page.evaluate(() => { PalmBeatUI.ensureConfig(); setView('plant'); });
  await page.locator('.pb-dock').click({ force: true });
  if (fakeClock) await page.clock.runFor(40);
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(output, 'palmbeat-' + name + '.png'), animations: 'disabled' });
  summary.screenshots.push('output/playwright/palmbeat-' + name + '.png');
}
async function downloaded(page, button) {
  const pending = page.waitForEvent('download'); await button.click({ force: true });
  const download = await pending; const file = await download.path(); return fs.readFileSync(file, 'utf8');
}
async function expand(page, label) {
  const section = page.locator('#palm-beat details').filter({ has: page.locator('summary', { hasText: label }) }).first();
  if (!await section.getAttribute('open')) await section.locator('summary').click({ force: true });
}
async function start(page) {
  await page.locator('#pb-play').click({ force: true });
  if(fakeClock)await page.clock.runFor(40);
  // Audio promises are independent of the fake game clock.
  for (let n = 0; n < 1000; n++) {
    if (await page.evaluate(() => PalmBeatUI.game?.state === 'countdown')) break;
    if(fakeClock)await page.clock.runFor(10);await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.equal(await page.evaluate(() => PalmBeatUI.game?.state), 'countdown', await page.locator('#pb-status').textContent());
  await page.clock.runFor(40);
}
async function goTo(page, target) {
  const current = await page.evaluate(() => PalmBeatUI.game.time(performance.now()));
  if (target > current) await page.clock.runFor(target - current);
}
async function gloves(page, lanes, touch = false) {
  if (touch) {
    const session = await page.context().newCDPSession(page);
    const points = [];
    await page.locator(`[data-pad="${lanes[0]}"]`).scrollIntoViewIfNeeded();
    for (const lane of lanes) { const box = await page.locator(`[data-pad="${lane}"]`).boundingBox(); assert.ok(box); points.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, id: lane + 1 }); }
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
    await page.clock.runFor(140);
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  } else {
    const keys = await page.evaluate(() => PalmBeatUI.config.keys);
    await page.evaluate(()=>document.querySelector('#pb-pause').focus());
    await page.evaluate(keys=>{for(const key of keys)window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));},lanes.map(i=>keys[i]));
    await page.clock.runFor(140);
    await page.evaluate(keys=>{for(const key of keys)window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true,cancelable:true}));},lanes.map(i=>keys[i]));
  }
  await page.clock.runFor(40);
}
async function playChart(page, { touch = false, shots = false } = {}) {
  const notes = await page.evaluate(() => PalmBeatUI.game.notes.map(n => ({ at: n.at, lanes: n.lanes })));
  for (let i = 0; i < notes.length; i++) {
    await goTo(page, notes[i].at-40);
    await gloves(page, notes[i].lanes, touch);
    if (shots && i === notes.length-1) await shot(page, 'game');
  }
  await goTo(page, 6100);
  return page.evaluate(() => ({ state: PalmBeatUI.game.state, stats: PalmBeatUI.game.stats, lastError: PalmBeatUI.game.lastError, notes:PalmBeatUI.game.notes.map(n=>({at:n.at,status:n.status,reason:n.reason,fresh:n.fresh,grade:n.grade})), events:PalmBeatUI.game.events }));
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true });
  let page;
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
    await ctx.addInitScript(auto); page = await ctx.newPage(); track(page); await page.goto(base); await ready(page);
    await page.locator('#open-arcade').click({ force: true });
    await page.locator('[data-game="palmbeat"]').click({ force: true });
    await page.waitForSelector('#palm-beat[open]');
    assert.equal(await page.evaluate(() => project.recreation.game), 'palmbeat');
    assert.equal(await page.evaluate(() => project.rungs.reduce((n,r)=>n+r.elementos.length,0)), 0);
    await shot(page, 'home'); check('Galería Recreativo, cabina y actividad con Ladder vacío');
    await page.locator('#pb-play').click({ force: true });
    await page.waitForFunction(() => /Revisa tu Ladder|Programa primero/.test(document.querySelector('#pb-status').textContent));
    assert.match(await page.locator('#pb-status').textContent(), /Revisa tu Ladder|Programa primero/); check('Ladder vacío no puede iniciar una partida ganadora');

    await page.locator('[data-settings]').first().click({force:true});await expand(page,'Identidad y pantalla de inicio');
    await page.locator('[data-cfg="title"]').fill('PALM BEAT · Aula');
    await page.locator('[data-cfg="subtitle"]').fill('Industrial Rhythm Challenge · QA');
    await expand(page, 'Guantes, teclas y paleta');
    await page.locator('[aria-label="HEX del guante 1"]').fill('#4caaff');
    await page.locator('[data-cfg="keys.0"]').fill('d');
    await page.locator('#pb-save').click({ force: true });
    await page.waitForFunction(() => project.recreation.palmBeat.title === 'PALM BEAT · Aula');
    await page.locator('[data-nav="home"]').first().click({ force: true });
    await page.locator('[data-players="2"]').click();await page.locator('[data-settings]').first().click();await expand(page,'Identidad y pantalla de inicio');
    await page.locator('[data-cfg="style"]').selectOption('neon');
    assert.equal(await page.evaluate(()=>PalmBeatUI.config.players),2);
    await shot(page, 'neon');
    await page.locator('[data-cfg="inputMode"]').selectOption('usb');await page.locator('[data-nav="home"]').first().click();
    await page.locator('#pb-play').click({ force: true });
    await page.waitForFunction(() => document.querySelector('#pb-status').textContent.includes('Conecta'));
    assert.equal(await page.evaluate(() => running), false);
    await page.locator('[data-settings]').first().click();await expand(page,'Identidad y pantalla de inicio');await page.locator('[data-cfg="inputMode"]').selectOption('keyboard');
    await expand(page, 'Audio, efectos y calibración');
    await page.locator('#pb-music').setInputFiles({ name: 'invalido.txt', mimeType: 'text/plain', buffer: Buffer.from('invalid') });
    await page.waitForFunction(() => /Formato de audio/.test(document.querySelector('#pb-status').textContent));
    await page.locator('#pb-music').setInputFiles({ name: 'Pulso-QA.wav', mimeType: 'audio/wav', buffer: wave() });
    await page.waitForFunction(() => document.querySelector('#pb-song-name').textContent === 'Pulso-QA.wav');
    await page.locator('#pb-save').click({ force: true });
    const configured = await page.evaluate(async () => {
      const cfg = project.recreation.palmBeat, blob = await new PalmBeatMedia.Store().get(cfg.levels[0].musicId);
      return { cfg, blobSize: blob?.size, inputName: project.tablaMapeo['%I0.0'].nombre };
    });
    assert.equal(configured.cfg.colors[0], '#4caaff'); assert.equal(configured.cfg.keys[0], 'd'); assert.equal(configured.cfg.style, 'neon'); assert.equal(configured.cfg.players, 2); assert.ok(configured.blobSize > 44);
    check('Personalización, dos jugadores, tecla editable, USB sin placa bloqueado, audio inválido y WAV original en IndexedDB');
    await page.locator('[data-nav="help"]').first().click({ force: true });
    assert.equal(await page.locator('.pb-missions article').count(), 3);
    const starter = JSON.parse(await downloaded(page, page.locator('#pb-download-starter')));
    assert.equal(starter.rungs.length, 0); assert.equal(starter.recreation.palmBeat.colors[0], '#4caaff');
    await load(page, starter);
    assert.equal(await page.evaluate(() => project.recreation.palmBeat.levels[0].musicId), configured.cfg.levels[0].musicId);
    await page.locator('[data-nav="help"]').first().click({force:true});await page.locator('[data-nav="diagnostics"]').first().click({ force: true });
    assert.equal(await page.locator('[data-bit]').count(), 24);
    await page.locator('#pb-check-program').click({ force: true });
    await page.waitForFunction(()=>/REVISAR|FALLO|RECHAZADO|no supera|0/i.test(document.querySelector('#pb-test-results').textContent));
    await page.locator('#pb-close').click({ force: true });
    await page.evaluate(() => Autosave.flush?.());
    await page.reload(); await ready(page);
    await page.evaluate(raw => CODEGO_BRIDGE.cargarProgramaLadder(raw), starter);
    await page.evaluate(() => PalmBeatUI.ensureConfig()); await page.locator('.pb-dock').click({ force: true });
    assert.equal(await page.evaluate(async () => !!(await new PalmBeatMedia.Store().get(project.recreation.palmBeat.levels[0].musicId))), true);
    check('Ayuda de tres misiones, diagnóstico, descarga .ladder vacía, ida/vuelta y medios persistentes tras recarga');

    // Freeze only during deterministic scan checks; media file decoding used the real browser above.
    await page.clock.install({ time: Date.now() }); await page.clock.pauseAt(Date.now() + 300);
    fakeClock = true;
    await page.evaluate(() => { PalmBeatMedia.Audio.prototype.clock = () => performance.now(); });
    await load(page, exercise()); await start(page);
    await page.locator('#pb-pause').click({ force: true });
    const pausedAt = await page.evaluate(() => PalmBeatUI.game.time(performance.now()));
    await page.clock.runFor(1000);
    assert.equal(await page.evaluate(() => PalmBeatUI.game.time(performance.now())), pausedAt);
    assert.equal(await page.evaluate(() => Object.values(engine.entradas).some(Boolean)), false);
    await page.locator('#pb-pause').click({ force: true });
    await page.clock.runFor(40);
    assert.equal(await page.evaluate(() => PalmBeatUI.game.state), 'countdown');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    assert.equal(await page.evaluate(() => PalmBeatUI.game.state), 'paused');
    await page.locator('#pb-pause').click({ force: true });
    await page.clock.runFor(40);
    const success = await playChart(page, { shots: true });
    assert.equal(success.state, 'complete', JSON.stringify(success)); assert.equal(success.stats.hits, 4); assert.equal(success.stats.misses, 0); assert.equal(success.stats.precision, 100);
    check('Ladder real supera secuencia mediante eventos de teclado, pausa y evento blur sin penalizar');

    await load(page, exercise('correct', { inputMode: 'touch', style: 'neon' })); await start(page);
    const padBox=await page.locator('[data-pad="0"]').boundingBox();
    assert.ok(padBox && padBox.y>=0 && padBox.y+padBox.height<=768, 'pads must fit the 1366×768 game viewport');
    const touched = await playChart(page, { touch: true }); assert.equal(touched.state, 'complete', JSON.stringify(touched)); assert.equal(touched.stats.hits, 4);
    check('Toques CDP reales y acordes simultáneos completan Neon con el mismo Ladder');
    await load(page, exercise('high')); await page.locator('#pb-play').click({ force: true });for(let n=0;n<1000;n++){await page.clock.runFor(10);if(await page.evaluate(()=>/REVISAR/.test(document.querySelector('#pb-test-results')?.textContent||'')))break;await new Promise(r=>setTimeout(r,20));}
    assert.equal(await page.evaluate(() => ['playing','countdown'].includes(PalmBeatUI.game?.state)), false); assert.equal(await page.evaluate(() => running), false);
    assert.match(await page.locator('#pb-test-results').textContent(), /REVISAR/);
    check('Prueba previa del motor real bloquea una bobina permanentemente alta antes de jugar');
    await page.locator('[data-nav="home"]').first().click({force:true});await page.locator('[data-nav="ranking"]').first().click({ force: true });
    const recordsBefore = await page.evaluate(() => PalmBeatMedia.loadRecords().length);
    assert.ok(recordsBefore >= 2);
    const json = await downloaded(page, page.locator('#pb-export-json'));
    const csv = await downloaded(page, page.locator('#pb-export-csv'));
    assert.ok(JSON.parse(json).records.some(r => r.status === 'complete' && r.score > 0)); assert.match(csv, /category/);
    await page.locator('#pb-record-import').setInputFiles({ name: 'resultados.json', mimeType: 'application/json', buffer: Buffer.from(json) });
    await page.clock.runFor(30);
    assert.equal(await page.evaluate(() => PalmBeatMedia.loadRecords().length), recordsBefore);
    check('Resultados reales persistidos, categorías separadas, exportación JSON/CSV e importación sin duplicados');

    await load(page, exercise('correct', {endless:true,levels:[{id:'endless-browser',name:'Resistencia infinita',difficulty:'advanced',bpm:180,duration:4,lives:6,minScore:1,minAccuracy:0,windowMs:150,syncMs:90}]}));
    await start(page);
    await page.evaluate(()=>{
      const planned=new Set();document.querySelector('#pb-pause').focus();
      window.__palmRhythmOperator=setInterval(()=>{
        const g=PalmBeatUI.game,t=g.time(performance.now());if(!['playing','countdown'].includes(g.state))return;
        for(const n of g.notes){if(planned.has(n.id)||n.at<t-80||n.at>t+45)continue;planned.add(n.id);
          const keys=n.gesture==='pair'&&PalmBeatUI.config.pairControl==='dedicated'?[String(n.pairIndex+1)]:n.lanes.map(i=>PalmBeatUI.config.keys[i]);
          for(const key of keys)window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
          setTimeout(()=>{for(const key of keys)window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}));},110);
        }
      },10);
    });
    for(let elapsed=0;elapsed<45000;elapsed+=500)await page.clock.runFor(500);
    await page.evaluate(()=>clearInterval(window.__palmRhythmOperator));
    const endlessResult=await page.evaluate(()=>({state:PalmBeatUI.game.state,stats:PalmBeatUI.game.stats,rhythm:PalmBeatUI.game.rhythm,noteCount:PalmBeatUI.game.notes.length}));
    assert.equal(endlessResult.state,'playing');assert.ok(endlessResult.rhythm.stage>=4,JSON.stringify(endlessResult));assert.ok(endlessResult.stats.hits>30);assert.equal(endlessResult.stats.misses,0);assert.ok(endlessResult.noteCount<128);
    await shot(page,'endless');
    await page.locator('#pb-pause').click({force:true});await page.locator('#pb-finish').click({force:true});await page.clock.runFor(40);
    await page.waitForFunction(()=>/guardad[oa]/.test(document.querySelector('#pb-result-saved')?.textContent||''));
    check('Infinito sobrevive más de 42s al límite anterior de4s, escala4+ rondas con patrones/síncopas y mantiene memoria acotada');
    await page.evaluate(()=>{const rows=PalmBeatMedia.loadRecords(),last=rows[0];window.__palmRankCategory=last.category;for(let n=0;n<8;n++)PalmBeatMedia.addRecord({...last,id:'rank-qa-'+n,names:['Equipo '+(n+1)],score:1000000+n});});
    await page.locator('[data-nav="home"]').first().click({force:true});await page.locator('[data-nav="ranking"]').first().click({force:true});
    await page.locator('#pb-filter-category').selectOption(await page.evaluate(()=>window.__palmRankCategory));
    assert.equal(await page.locator('.pb-top-six tbody tr').count(),6);
    const rankingPoints=await page.locator('.pb-top-six tbody tr td:nth-child(3)').allTextContents();assert.deepEqual(rankingPoints.map(Number),[1000007,1000006,1000005,1000004,1000003,1000002]);
    await shot(page,'top6');check('Ranking muestra únicamente las seis mejores marcas ordenadas de una categoría comparable');
    await page.clock.resume();
    fakeClock = false;
    await load(page, exercise());
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      assert.ok(await page.evaluate(() => { const d = document.querySelector('#palm-beat'); return d.scrollWidth <= d.clientWidth + 1; }), 'cabinet horizontal overflow ' + viewport.width);
      if (viewport.width === 390) await shot(page, 'mobile');
      if (viewport.width === 768) { await page.locator('[data-settings]').first().click({force:true}); assert.ok(await page.locator('#pb-save').isVisible()); await page.locator('[data-nav="home"]').first().click({force:true}); }
    }
    check('Diseño en 1366×768, 1920×1080, tableta768 y móvil390 con movimiento reducido');
    assert.deepEqual(errors, []);
    await ctx.close();

    if (!skipOffline) {
      const offline = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'allow', reducedMotion: 'reduce' });
      await offline.addInitScript(auto); const p = await offline.newPage(); track(p); await p.goto(base); await ready(p);
      await p.waitForFunction(async () => { await navigator.serviceWorker.ready; return !!navigator.serviceWorker.controller; }, null, { timeout: 60000 });
      const cached = await p.evaluate(async () => {
        const names = await caches.keys(), name = names.find(x => /(?:ladderlab|codego-industrial)-6\.9\.0/.test(x));
        return name ? (await (await caches.open(name)).keys()).map(r => r.url) : [];
      });
      for (const resource of ['palm-beat-model.js', 'palm-beat-ui.js', 'palm-beat-media.js', 'palm-beat.css', 'palm-beat-checker.js', 'palm-open-props.css']) assert.ok(cached.some(url => url.includes(resource)), resource + ' missing offline');
      await offline.setOffline(true); await p.reload(); await ready(p);
      await load(p, exercise());
      await p.locator('#pb-play').click({ force: true });
      await p.waitForFunction(() => PalmBeatUI.game?.state === 'countdown');
      assert.equal(await p.evaluate(() => PalmBeatUI.game.stats.score), 0);
      await p.locator('#pb-close').click({ force: true });
      assert.deepEqual(errors, []); summary.cached = cached.length; check('PWA instalada: recarga y arranque Palm Beat sin conexión');
      await offline.setOffline(false); await offline.close();
    }
    fs.writeFileSync(path.join(output, 'palmbeat-verification.json'), JSON.stringify(summary, null, 2) + '\n');
    console.log('OK verify-palm-beat', JSON.stringify(summary));
  } catch (error) {
    if (page && !page.isClosed()) await page.screenshot({ path: path.join(output, 'palmbeat-failure.png') }).catch(() => {});
    console.error('FALLO verify-palm-beat:', error.stack || error.message); if (errors.length) console.error('page errors:', errors);
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
