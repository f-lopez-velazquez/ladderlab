/* Palm Beat per-function profile of a real session: wraps the hot functions of the page (chart generation, audio scheduling, scene, effects layer, worlds module)
   with performance.now() timers while the perfect bot plays, and prints calls, total, mean, p95 and max per function plus every call over 12 ms with the game time at which it ran.
   It answers "is the new code the one stalling the frame, or is the machine?". Usage: PORT=3100 node server.js & ;
   NODE_PATH=…/playwright-core VARIANT=drums2 MODE=fullscreen SECONDS=22 node scripts/browser/profile-palm7170.cjs [url]   (VARIANT as in verify-palm7170.cjs) */
const { chromium } = require('playwright-core'), os = require('node:os');
const Owner = require('../palm-beat-owner.cjs'), Palm = require('../../public/palm-beat-model'), Arcade = require('../../public/arcade-model');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', variant = process.env.VARIANT || 'drums2', mode = process.env.MODE || 'fullscreen', seconds = Number(process.env.SECONDS || 22);
const parse = v => { const c = /^classic([12])(legacy)?$/.exec(v); if (c) return { edition: 'classic', players: Number(c[1]), songs: !c[2] }; const t = /^(drums|mole)2$/.exec(v); return t ? { edition: t[1], players: 2, songs: true } : { edition: v, players: 1, songs: true }; };
(async () => {
  const { edition, players, songs } = parse(variant), preset = Arcade.PALM_EDITIONS[edition], project = Owner.buildOwnerProject({ players, hardware: true });
  project.recreation.palmBeat = Palm.normalizeSettings({ ...project.recreation.palmBeat, players, inputMode: 'keyboard', edition, songs, ...(preset ? { title: preset.name.split(' · ')[0].toUpperCase(), subtitle: preset.subtitle, colors: preset.colors, boxColors: preset.colors, laneColors: preset.colors, laneNames: preset.laneNames, detectorColor: preset.detectorColor, theme: preset.theme } : {}), goalMode: 'infinite', endless: true, levels: Palm.DEFAULT_LEVELS.map(l => ({ ...l, lives: 60 })) });
  const full = mode === 'fullscreen', browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: full ? { width: 1920, height: 1080 } : { width: 1366, height: 800 }, serviceWorkers: 'block' });
  await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Perfil QA', equipo: 'QA' });
  await page.goto(url); await page.waitForFunction(() => window.PalmBeatUI && window.CODEGO_BRIDGE && window.PalmBeatWorlds); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  await page.evaluate(p => CODEGO_BRIDGE.cargarProgramaLadder(p), project);
  await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); PalmBeatUI.ensureConfig(); PalmBeatUI.open('home', 'cabinet'); });
  await page.evaluate(() => {
    window.__prof = {}; window.__slow = []; const gameTime = () => { try { return Math.round(PalmBeatUI.game.time(performance.now())); } catch { return null; } };
    const wrap = (obj, key, label) => { const fn = obj?.[key]; if (typeof fn !== 'function' || fn.__prof) return; const w = function (...a) { const t = performance.now(); try { return fn.apply(this, a); } finally { const d = performance.now() - t, p = (window.__prof[label] ||= []); p.push(d); if (d > 12) window.__slow.push([label, Math.round(d), gameTime()]); } }; w.__prof = true; obj[key] = w; };
    wrap(PalmBeat.Game.prototype, '_ensureEndless', 'game._ensureEndless'); wrap(PalmBeat.Game.prototype, '_makePhase', 'game._makePhase'); wrap(PalmBeat.Game.prototype, 'beforeScan', 'game.beforeScan'); wrap(PalmBeat.Game.prototype, 'afterScan', 'game.afterScan');
    wrap(PalmBeatMedia.Audio.prototype, 'sequence', 'audio.sequence'); wrap(PalmBeatMedia.Audio.prototype, 'hitFX', 'audio.hitFX'); wrap(PalmBeatMedia.Audio.prototype, 'musicalVoice', 'audio.musicalVoice'); wrap(PalmBeatMedia.Audio.prototype, 'drum', 'audio.drum'); wrap(PalmBeatMedia.Audio.prototype, 'fx', 'audio.fx'); wrap(PalmBeatMedia.Audio.prototype, 'setIdentity', 'audio.setIdentity');
    wrap(PalmBeatSound, 'identityEvents', 'sound.identityEvents'); wrap(PalmBeatSongs, 'ghostEvents', 'songs.ghostEvents'); wrap(PalmBeatSongs, 'motif', 'songs.motif'); wrap(PalmBeatSongs, 'hitEvents', 'songs.hitEvents');
    wrap(PalmBeatStage, 'draw', 'stage.draw'); wrap(PalmBeatFX, 'begin', 'fx.begin'); wrap(PalmBeatFX, 'ambient', 'fx.ambient'); wrap(PalmBeatFX, 'hits', 'fx.hits'); wrap(PalmBeatFX, 'overlay', 'fx.overlay');
    for (const k of ['unit', 'scenery', 'sceneryClassic', 'cleat', 'hood', 'piston']) wrap(PalmBeatWorlds, k, 'worlds.' + k);
    for (const k of Object.keys(PalmBeatWorlds.AMBIENT)) wrap(PalmBeatWorlds.AMBIENT, k, 'worlds.ambient.' + k); for (const k of Object.keys(PalmBeatWorlds.REACT)) wrap(PalmBeatWorlds.REACT, k, 'worlds.react.' + k);
    wrap(PalmBeatArt, 'bin', 'art.bin');
    const wrapped = PalmBeat.Game.prototype.beforeScan, bot = function (now, raw) {
      if (this.state === 'playing' && !window.__held) { const t = this.time(now), note = this.notes.find(n => n.status === 'pending' && n.at - t < 55 && n.at - t > -20);
        if (note) { window.__held = note.id; const keys = note.lanes.map(l => PalmBeatUI.config.keys[l]), send = type => keys.forEach(key => document.querySelector('#palm-beat').dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }))); send('keydown'); setTimeout(() => { send('keyup'); setTimeout(() => { window.__held = null; }, 120); }, 130); } }
      return wrapped.call(this, now, raw); }; PalmBeat.Game.prototype.beforeScan = bot;
    window.__frames = []; let last = performance.now(); const tick = () => { const n = performance.now(); window.__frames.push([n - last, gameTime()]); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  });
  await page.locator('#pb-play').click(); await page.waitForFunction(() => PalmBeatUI.game && ['countdown', 'playing'].includes(PalmBeatUI.game.state), null, { timeout: 20000 });
  if (full) { await page.locator('#pb-fullscreen').click(); await page.waitForFunction(() => !!document.fullscreenElement); await page.waitForTimeout(500); }
  const start = Date.now(); while ((Date.now() - start) / 1000 < seconds) await page.waitForTimeout(250);
  const data = await page.evaluate(() => ({ prof: Object.fromEntries(Object.entries(window.__prof).map(([k, a]) => { const s = [...a].sort((x, y) => x - y); return [k, { n: a.length, total: a.reduce((x, y) => x + y, 0), mean: a.reduce((x, y) => x + y, 0) / a.length, p95: s[Math.floor(s.length * 0.95)], max: s.at(-1) }]; })), slow: window.__slow.slice(0, 40), long: window.__frames.filter(f => f[0] > 80).map(f => [Math.round(f[0]), f[1]]).slice(0, 20), frames: window.__frames.length, hits: PalmBeatUI.game.stats.hits, misses: PalmBeatUI.game.stats.misses }));
  console.log(`${variant}/${mode} ${seconds}s load ${os.loadavg()[0].toFixed(1)} frames ${data.frames} hits ${data.hits} misses ${data.misses}`);
  console.table(Object.entries(data.prof).sort((a, b) => b[1].total - a[1].total).slice(0, 14).map(([k, v]) => ({ fn: k, calls: v.n, totalMs: Math.round(v.total), meanMs: +v.mean.toFixed(3), p95Ms: +v.p95.toFixed(2), maxMs: +v.max.toFixed(1) })));
  console.log('calls over 12 ms [fn, ms, game time]:', JSON.stringify(data.slow)); console.log('frames over 80 ms [ms, game time]:', JSON.stringify(data.long));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
