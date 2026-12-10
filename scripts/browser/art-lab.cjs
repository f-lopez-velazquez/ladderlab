/* Palm Beat art lab: draws the REAL stage of each version (PalmBeatStage.draw) onto a canvas at a fixed moment and saves PNGs, so
   the visual design can be reviewed frame by frame without playing. Optionally feeds synthetic music events and hits.
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core node scripts/browser/art-lab.cjs [url]
   Env: IDS=spiderman,mario  W=1366 H=768  PLAYERS=1|2  T=<ms into the song>  MUSIC=1 (synthetic note events)  HITS=1 (recent hits)  CROP=x,y,w,h  OUT=output/playwright */
const { chromium } = require('playwright-core'), fs = require('node:fs'), path = require('node:path');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', W = Number(process.env.W || 1366), H = Number(process.env.H || 768), OUT = process.env.OUT || 'output/playwright';
const IDS = (process.env.IDS || 'classic1,classic2,spiderman,mario,pinata,santa,martial,plush,drums,mole').split(','), PLAYERS = process.env.PLAYERS ? Number(process.env.PLAYERS) : 1, TAG = process.env.TAG || 'lab';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true }), page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: 'block' }), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU|WebGL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Arte QA', equipo: 'QA' });
  await page.goto(url); await page.waitForFunction(() => window.PalmBeatStage && window.PalmBeat && window.PalmBeatFX && window.PalmBeatIdentity); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  for (const id of IDS) {
    const players = id === 'classic2' ? 2 : PLAYERS, edition = id.startsWith('classic') ? 'classic' : id;
    const data = await page.evaluate(({ id, players, edition, W, H, T, music, hits, combo }) => {
      const identity = PalmBeatIdentity.resolve({ edition, players }), preset = (window.LadderArcade || window.Arcade)?.PALM_EDITIONS?.[edition];
      const cfg = PalmBeat.normalizeSettings({ players, edition, goalMode: 'infinite', endless: true, ...(preset ? { colors: preset.colors, boxColors: preset.colors, laneColors: preset.colors, laneNames: preset.laneNames, detectorColor: preset.detectorColor, theme: preset.theme } : {}) });
      const game = new PalmBeat.Game({ ...cfg, runSeed: 21 }, 0); game.start(0); game.state = 'playing';
      const wall = Number(T) + game._origin; game._ensureEndless(Number(T)); const t = game.time(wall);
      const phase = game._phases.find(p => t >= p.stageStartMs && t < p.nextStageAt) || game._phases[0]; game.rhythm = phase; game.stats.combo = Number(combo || 0);
      if (hits) { const near = game.notes.filter(n => n.at > t - 700 && n.at < t).slice(-3); game.events = near.map(n => ({ type: 'hit', at: n.at + 40, lanes: n.lanes, gesture: n.gesture, grade: 'perfect', noteId: n.id })); }
      const musicEvents = music ? [{ at: t - 40, layer: 'ghost', kind: 'melody', pitch: 72, lane: 1, vel: 1 }, { at: t - 120, layer: 'ghost', kind: 'melody', pitch: 67, lane: 0, vel: 1 }, { at: t - 10, layer: 'd:kick', kind: 'drum', drum: 'kick', vel: 1 }, { at: t - 200, layer: 'd:snare', kind: 'drum', drum: 'snare', vel: 1 }, { at: t - 30, layer: 'b:0', kind: 'bass', pitch: 40, vel: 1 }, { at: t - 60, layer: 'arp', kind: 'arp', pitch: 79, lane: 3, vel: 1 }] : null;
      const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; canvas.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.appendChild(canvas);
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const pistons = [false, false, false, false];
      PalmBeatStage.draw(ctx, { w: W, h: H, time: t, wall, notes: game.notes, cfg, level: game.level, game, verdict: null, reduced: false, pistons, pistonPositions: [0, 0, 0, 0], gloveIndicators: [false, false, false, false], audioBands: null, musicEvents });
      const url = canvas.toDataURL('image/png'); canvas.remove(); return { url, section: phase.section, stage: phase.stage, bpm: phase.bpm, notes: game.notes.length };
    }, { id, players, edition, W, H, T: process.env.T || 7000, music: !!process.env.MUSIC, hits: !!process.env.HITS, combo: process.env.COMBO || 0 });
    const file = path.join(OUT, `${TAG}-${id}${PLAYERS === 2 ? '-2p' : ''}.png`); fs.writeFileSync(file, Buffer.from(data.url.split(',')[1], 'base64'));
    console.log(id, JSON.stringify({ section: data.section, stage: data.stage, bpm: data.bpm, file }));
  }
  console.log('errors', JSON.stringify(errors)); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
