/* Palm Beat audio QA: renders a simulated session of each version through the PRODUCTION audio class on an OfflineAudioContext
   (the band, the press sounds, the accepted notes, combo stingers and misses), writes a WAV and measures it with ffmpeg
   (loudness, true peak, spectrogram). The audio cannot be listened to here, so this is the objective evidence.
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core node scripts/browser/render-palm-audio.cjs [url]
   Env: IDS=spiderman,mario  PLAYERS=1|2  SECONDS=70  SCENARIO=perfect|stumble|band  TAG=7.16  LEVEL=0|1|2 */
const { chromium } = require('playwright-core'), fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/';
const IDS = (process.env.IDS || 'classic1,classic2,spiderman,mario,pinata,santa,martial,plush').split(','), SECONDS = Number(process.env.SECONDS || 70), TAG = process.env.TAG || '7.16';
const SCENARIO = process.env.SCENARIO || 'perfect', LEVEL = Number(process.env.LEVEL || 0), OUT = process.env.OUT || 'output/audio';
const RATE = 44100;

async function render(page, id) {
  const players = process.env.PLAYERS ? Number(process.env.PLAYERS) : id === 'classic2' ? 2 : 1;
  return page.evaluate(async ({ id, players, seconds, rate, scenario, level, layers }) => {
    // LAYERS=ghost | d: | b: | comp,stab | pad | arp | none keeps only those band layers (stem measurement); player sounds are kept unless SCENARIO=band.
    if (layers) { const original = PalmBeatSound.identityEvents; PalmBeatSound.identityEvents = o => original(o).filter(e => layers[0] === 'none' ? false : layers.some(L => e.layer.startsWith(L))); }
    const edition = id.startsWith('classic') ? 'classic' : id, identity = PalmBeatIdentity.resolve({ edition, players });
    const cfg = PalmBeat.normalizeSettings({ players, edition, goalMode: 'infinite', endless: true }), game = new PalmBeat.Game({ ...cfg, runSeed: 21 }, level);
    game.start(0); game.state = 'playing';
    const total = seconds + 3.5, context = new OfflineAudioContext(2, Math.ceil(total * rate), rate); let ack = 0;
    const proxy = new Proxy(context, { get(target, key) { if (key === 'state') return 'running'; if (key === 'currentTime') return ack; const v = target[key]; return typeof v === 'function' ? v.bind(target) : v; } });
    const audio = new PalmBeatMedia.Audio(); audio.context = proxy; audio.createMixer(); audio.volumes({ music: 45, sfx: 65, voice: 70 }); audio.players = players; audio.edition = edition; audio.setIdentity(identity);
    let combo = 0, hits = 0, misses = 0; const done = new Set(), pressed = new Set(), log = [], t0 = performance.now();
    for (let wall = 0; wall <= (seconds + 3) * 1000; wall += 25) {
      ack = wall / 1000; const t = game.time(wall); game._ensureEndless(t); game.stats.combo = combo;
      audio.sequence(game, wall);
      if (scenario === 'band') continue;
      for (const n of game.notes) {
        const phase = game._phases.find(p => n.at >= p.stageStartMs && n.at < p.nextStageAt) || game._phases.at(-1);
        if (!pressed.has(n.id) && t >= n.at - 12 && t < n.at + 40) { pressed.add(n.id); for (const l of n.lanes) audio.press(l); }
        if (!done.has(n.id) && t >= n.at + 30 && t < n.at + 400) {
          done.add(n.id);
          if (scenario === 'stumble' && done.size % 6 === 0) { combo = 0; misses++; audio.missFX({ jammed: Math.min(4, misses), maxLives: 5, bpm: phase.bpm, gameTimeMs: t, phaseStartMs: phase.stageStartMs }); log.push(['miss', Math.round(t)]); continue; }
          combo++; hits++;
          audio.hitFX({ lanes: n.lanes, gesture: n.gesture, grade: 'perfect', combo, seed: game.seed, noteAtMs: n.at, phaseStartMs: phase.stageStartMs, stage: phase.stage, bpm: phase.bpm, gameTimeMs: t, edition, songNote: n, songPhase: phase });
          if (combo % 8 === 0) audio.milestone({ combo, stage: phase.stage, bpm: phase.bpm, gameTimeMs: t, noteAtMs: t, phaseStartMs: phase.stageStartMs, seed: game.seed, phase });
        }
      }
    }
    const scheduleMs = performance.now() - t0, t1 = performance.now(), buffer = await context.startRendering(), renderMs = performance.now() - t1, L = buffer.getChannelData(0), R = buffer.getChannelData(1);
    let peak = 0, sum = 0, clipped = 0; for (let i = 0; i < L.length; i++) for (const v of [L[i], R[i]]) { const a = Math.abs(v); if (a > peak) peak = a; if (a >= 0.999) clipped++; sum += v * v; }
    const wav = new ArrayBuffer(44 + L.length * 4), d = new DataView(wav), str = (at, s) => [...s].forEach((c, i) => d.setUint8(at + i, c.charCodeAt(0)));
    str(0, 'RIFF'); d.setUint32(4, wav.byteLength - 8, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, L.length * 4, true);
    for (let i = 0; i < L.length; i++) { d.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); d.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    const bytes = new Uint8Array(wav); let bin = ''; for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    const phases = game._phases.map(p => ({ stage: p.stage, bpm: p.bpm, section: p.section, tier: p.tier, at: Math.round(p.stageStartMs) }));
    return { base64: btoa(bin), scheduleMs: Math.round(scheduleMs), renderMs: Math.round(renderMs), peak, rms: Math.sqrt(sum / (L.length * 2)), clipped, hits, misses, notes: game.notes.length, phases, log: log.slice(0, 6), voices: audio.nodes.size };
  }, { id, players, seconds: SECONDS, rate: RATE, scenario: SCENARIO, level: LEVEL, layers: process.env.LAYERS ? process.env.LAYERS.split(',') : null });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    for (const id of IDS) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' }), errors = [];
      page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
      await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Audio QA', equipo: 'QA' });
      await page.goto(url); await page.waitForFunction(() => window.PalmBeatMedia && window.PalmBeat && window.PalmBeatIdentity && window.PalmBeatSongs && window.PalmBeatVoices);
      const started = Date.now(), result = await render(page, id); await page.close();
      const file = path.join(OUT, `PalmBeat-${id}-${TAG}-${SCENARIO}${process.env.PLAYERS ? 'P' + process.env.PLAYERS : ''}${process.env.LAYERS ? '-' + process.env.LAYERS.replace(/[^a-z,]/g, '').replace(/,/g, '+') : ''}.wav`); fs.writeFileSync(file, Buffer.from(result.base64, 'base64')); delete result.base64;
      const ebu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
      const num = re => Number((re.exec(ebu.split('Summary:')[1] || '') || [])[1]);
      const stats = { loudnessLUFS: num(/I:\s+(-?[\d.]+) LUFS/), range: num(/LRA:\s+([\d.]+) LU/), truePeakDb: num(/Peak:\s+(-?[\d.]+) dBFS/) };
      // Spectral balance: RMS of five bands (dB). A healthy game mix tilts gently down: bass leads, mids carry the melody, highs sparkle.
      const bands = {}; for (const [name, lo, hi] of [['sub-bass<150', 0, 150], ['low-mid150-600', 150, 600], ['mid600-2400', 600, 2400], ['high2400-8000', 2400, 8000], ['air>8000', 8000, 0]]) {
        const filters = [lo ? `highpass=f=${lo}` : '', hi ? `lowpass=f=${hi}` : '', 'volumedetect'].filter(Boolean).join(',');
        const out = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', filters, '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
        bands[name] = Number((/mean_volume:\s*(-?[\d.]+)/.exec(out) || [])[1]);
      }
      if (process.env.SPECTROGRAM !== '0') spawnSync('ffmpeg', ['-hide_banner', '-y', '-i', file, '-lavfi', 'showspectrumpic=s=1400x520:legend=1:scale=log:fscale=log:start=60:stop=12000', file.replace(/\.wav$/, '.png')], { encoding: 'utf8' });
      console.log(id, JSON.stringify({ ms: Date.now() - started, scheduleMs: result.scheduleMs, renderMs: result.renderMs, seconds: SECONDS, peak: +result.peak.toFixed(3), rms: +result.rms.toFixed(4), clipped: result.clipped, ...stats, hits: result.hits, misses: result.misses, notes: result.notes, errors: errors.slice(0, 3), file }));
      console.log('  bands dB', JSON.stringify(bands));
      console.log('  stages', result.phases.slice(0, 7).map(p => `${p.stage}:${p.section || '-'}@${p.bpm}`).join(' '));
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
