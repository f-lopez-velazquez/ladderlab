/* Palm Beat 7.16.0 — real UI sessions of all eight versions with a perfect bot on the electrical bench (no physical USB).
   Verifies the identity skin, each version's signature move and its press sound on every press, the immersive full screen
   (in-scene HUD band, CSS light layer), reduced motion, console errors and the real frame cost (rAF intervals).
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core node scripts/browser/verify-palm7150.cjs [url] */
const { chromium } = require('playwright-core'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Owner = require('../palm-beat-owner.cjs'), Palm = require('../../public/palm-beat-model'), Arcade = require('../../public/arcade-model'), Ident = require('../../public/palm-beat-identity');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', label = process.env.CODEGO_VERIFY_LABEL || 'local', seconds = Number(process.env.RUN_SECONDS || 20);
const artifact = name => path.join('output/playwright', `palm7160-${label}-${name}`);
const VARIANTS = (process.env.VARIANTS || 'classic1,classic2,spiderman,mario,pinata,santa,martial,plush').split(',');
const MODES = (process.env.MODES || 'normal,fullscreen,reduced').split(',');

function projectFor(version) {
  const players = version === 'classic2' ? 2 : 1, project = Owner.buildOwnerProject({ players, hardware: true });
  const edition = ['classic1', 'classic2'].includes(version) ? 'classic' : version, preset = Arcade.PALM_EDITIONS[edition];
  project.recreation.palmBeat = Palm.normalizeSettings({
    ...project.recreation.palmBeat, players, inputMode: 'keyboard', edition,
    ...(preset ? { title: preset.name.split(' · ')[0].toUpperCase(), subtitle: preset.subtitle, colors: preset.colors, boxColors: preset.colors, laneColors: preset.colors, laneNames: preset.laneNames, detectorColor: preset.detectorColor, theme: preset.theme } : {}),
    goalMode: 'infinite', endless: true, levels: Palm.DEFAULT_LEVELS.map(l => ({ ...l, lives: 60 })),
  });
  return project;
}

async function session(browser, version, mode) {
  const full = mode === 'fullscreen', reduced = mode === 'reduced', identity = Ident.resolve({ edition: ['classic1', 'classic2'].includes(version) ? 'classic' : version, players: version === 'classic2' ? 2 : 1 });
  const page = await browser.newPage({ viewport: full ? { width: 1920, height: 1080 } : { width: 1366, height: 800 }, serviceWorkers: 'block', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const errors = []; page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU|WebGL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Automática QA', equipo: 'Equipo QA' });
  await page.addInitScript(ab => { window.__AB = ab; }, process.env.AB || '');
  await page.goto(url); await page.waitForFunction(() => window.PalmBeatUI && window.CODEGO_BRIDGE && window.PalmBeatFX && window.PalmBeatSongs && window.PalmBeatVoices && window.PalmBeatArt); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  assert.equal(await page.evaluate(p => CODEGO_BRIDGE.cargarProgramaLadder(p), projectFor(version)), true);
  await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); PalmBeatUI.ensureConfig(); PalmBeatUI.open('home', 'cabinet'); });
  await page.evaluate(() => {
    // A/B diagnostics: AB=noart removes the themed bins, AB=noreact removes the note reactions, AB=none removes both.
    const ab = (window.__AB || '');
    if (ab === 'noart' || ab === 'none') window.PalmBeatArt = undefined;
    if (ab === 'noreact' || ab === 'none') PalmBeatMedia.Audio.prototype.visualEvents = () => null;
    window.__long = []; try { new PerformanceObserver(list => { for (const e of list.getEntries()) window.__long.push({ dur: Math.round(e.duration), game: window.PalmBeatUI?.game ? Math.round(PalmBeatUI.game.time(performance.now())) : null }); }).observe({ entryTypes: ['longtask'] }); } catch {}
    window.__press = 0; window.__moves = 0; window.__full = false; window.__hb = 0; window.__frames = []; window.__songHits = 0; window.__plainHits = 0; window.__vis = 0; window.__sections = new Set(); window.__drawVis = 0;
    const audio = PalmBeatMedia.Audio.prototype, press = audio.press; audio.press = function (...a) { window.__press++; return press.apply(this, a); };
    const songHit = audio.songHit; audio.songHit = function (...a) { window.__songHits++; return songHit.apply(this, a); };
    const hitFX = audio.hitFX; audio.hitFX = function (o) { if (!(this.identity && PalmBeatSongs.songOf(this.identity))) window.__plainHits++; return hitFX.call(this, o); };
    const vis = audio.visualEvents; audio.visualEvents = function (t) { const r = vis.call(this, t); if (r && r.length) window.__vis++; return r; };
    const stageDraw = PalmBeatStage.draw; PalmBeatStage.draw = function (c, o) { if (o.musicEvents && o.musicEvents.length) window.__drawVis++; if (o.game?.rhythm?.section) window.__sections.add(o.game.rhythm.section); return stageDraw.call(this, c, o); };
    for (const key of Object.keys(PalmBeatFX.ACTIONS)) { const fn = PalmBeatFX.ACTIONS[key]; PalmBeatFX.ACTIONS[key] = function (...a) { window.__moves++; return fn.apply(this, a); }; }
    const begin = PalmBeatFX.begin; PalmBeatFX.begin = function (o) { const S = begin.call(this, o); if (S) { window.__full = window.__full || S.full; window.__hb = Math.max(window.__hb, S.hb || 0); } return S; };
    // A perfect bot on the real keyboard path: hold the glove keys of the next object around its beat.
    const wrapped = PalmBeat.Game.prototype.beforeScan; if (!wrapped.__bot) {
      const fn = function (now, raw) {
        if (this.state === 'playing' && !window.__held) {
          const t = this.time(now), note = this.notes.find(n => n.status === 'pending' && n.at - t < 55 && n.at - t > -20);
          if (note) { window.__bot = window.__bot || {}; window.__bot[note.id] = Math.round(t - note.at); window.__held = note.id; const keys = note.lanes.map(l => PalmBeatUI.config.keys[l]), send = type => keys.forEach(key => document.querySelector('#palm-beat').dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })));
            send('keydown'); setTimeout(() => { send('keyup'); setTimeout(() => { window.__held = null; }, 120); }, 130); }
        }
        return wrapped.call(this, now, raw);
      }; fn.__bot = true; PalmBeat.Game.prototype.beforeScan = fn;
    }
    let last = performance.now(); const tick = () => { const n = performance.now(); window.__frames.push(n - last); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  });
  await page.locator('#pb-play').click(); await page.waitForFunction(() => PalmBeatUI.game && ['countdown', 'playing'].includes(PalmBeatUI.game.state), null, { timeout: 20000 });
  if (full) { await page.locator('#pb-fullscreen').click(); await page.waitForFunction(() => !!document.fullscreenElement); await page.waitForTimeout(500); }
  const start = Date.now(); let shot = 0; const shots = [Math.round(seconds * 0.45), Math.round(seconds * 0.8)];
  while ((Date.now() - start) / 1000 < seconds) { await page.waitForTimeout(250); if (shot < shots.length && (Date.now() - start) / 1000 >= shots[shot]) { await page.screenshot({ path: artifact(`${version}-${mode}-${shots[shot]}s.png`) }); shot++; } }
  const result = await page.evaluate(() => {
    const frames = window.__frames.slice(30).sort((a, b) => a - b), pick = q => Math.round(frames[Math.floor(frames.length * q)] * 10) / 10, g = PalmBeatUI.game, root = document.querySelector('#palm-beat');
    const strip = root.querySelector('.pb-score-strip'), top = root.querySelector('.pb-match-top');
    return { longTasks: window.__long.filter(x => x.dur >= 100).slice(0, 8), lastError: g.lastError, missEvents: g.events.filter(e => e.type === 'miss').slice(-3).map(e => ({ at: Math.round(e.at), message: e.message, lanes: e.lanes, note: e.noteId, botPressedAt: window.__bot?.[e.noteId] ?? 'never', neighbours: g.notes.filter(n => Math.abs(n.at - e.at) < 2500).slice(0, 6).map(n => `${n.id}@${Math.round(n.at)}:${n.gesture === 'pair' ? 'CLAP' : n.lanes.join('+')}`) })), longFrames: window.__frames.filter(f => f > 80).length, maxFrame: Math.round(Math.max(...window.__frames)), songHits: window.__songHits, plainHits: window.__plainHits, vis: window.__vis, drawVis: window.__drawVis, sections: [...window.__sections], hits: g.stats.hits, misses: g.stats.misses, combo: g.stats.maxCombo, stage: g.stats.stage, edition: root.dataset.edition, press: window.__press, moves: window.__moves, full: window.__full, hudBand: window.__hb, frames: frames.length, p50: pick(0.5), p95: pick(0.95), p99: pick(0.99), fullscreen: !!document.fullscreenElement,
      stripHidden: strip ? strip.getBoundingClientRect().width <= 2 : null, topFloats: top ? getComputedStyle(top).position === 'absolute' : null, layer: !!document.querySelector('#palm-beat .pb-fxlayer') };
  });
  await page.close();
  const label2 = `${version}/${mode}`;
  assert.deepEqual(errors, [], `${label2} console`);
  assert.equal(result.edition, identity.id, `${label2} skin`);
  assert.equal(result.misses, 0, `${label2} perfect bot: ${JSON.stringify({ stage: result.stage, lastError: result.lastError, misses: result.missEvents, longFrames: result.longFrames, maxFrame: result.maxFrame, p95: result.p95, p99: result.p99 })}`); assert.ok(result.hits >= 5, `${label2} hits ${result.hits}`);
  assert.ok(result.press >= result.hits, `${label2} press sounds ${result.press}/${result.hits}`);
  const song = !['classic1', 'classic2'].includes(version);
  if (song) { assert.ok(result.songHits >= result.hits - 1, `${label2} accepted notes sound through the song path (${result.songHits}/${result.hits})`); assert.ok(result.sections.length >= 1, `${label2} sections`); }
  else assert.equal(result.songHits, 0, `${label2} Classic never uses the song path`);
  if (!reduced && !process.env.AB) assert.ok(result.drawVis > 10 || !song, `${label2} the scene receives the notes that sound (${result.drawVis})`);
  if (reduced) assert.equal(result.moves, 0, `${label2} no motion in reduced mode`); else assert.ok(result.moves >= result.hits, `${label2} signature moves ${result.moves}`);
  if (full) { assert.equal(result.fullscreen, true); assert.equal(result.full, true); assert.ok(result.hudBand >= 48, `${label2} HUD band ${result.hudBand}`); assert.equal(result.topFloats, true); assert.equal(result.stripHidden, true); }
  else assert.equal(result.hudBand, 0, `${label2} no HUD band outside full screen`);
  if (!reduced) assert.equal(result.layer, true, `${label2} light layer`);
  assert.ok(result.p50 < 24 && result.p95 < 45, `${label2} frame cost ${result.p50}/${result.p95}`);
  return { version, mode, move: identity.fx.action, ...result };
}

(async () => {
  fs.mkdirSync('output/playwright', { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] }), report = { url, seconds, runs: [] };
  try {
    for (const version of VARIANTS) for (const mode of MODES) { const r = await session(browser, version, mode); report.runs.push(r); console.log('OK', JSON.stringify(r)); }
  } finally { await browser.close(); }
  fs.writeFileSync(artifact('report.json'), JSON.stringify(report, null, 2) + '\n'); console.log(`OK ${report.runs.length} sessions`);
})().catch(e => { console.error(e); process.exit(1); });
