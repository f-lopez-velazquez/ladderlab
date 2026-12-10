/* Topo Loco audio QA (7.18.0): renders a simulated match through the PRODUCTION audio class (TopoSound.TopoAudio over PalmBeatMedia.Audio, the `fair` kit and `fair` voice
   bank) on an OfflineAudioContext — the polka, the mallet swing, the pop, the marimba note of every whacked hole, escapes and wrong presses — writes a WAV and measures it
   with ffmpeg (loudness, true peak, spectral balance, spectrogram). The audio cannot be listened to here, so this is the objective evidence.
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core CODEGO_BROWSER=/opt/google/chrome/chrome node scripts/browser/render-topo-audio.cjs [url]
   Env: SCENARIO=perfect|stumble|band|late  SECONDS=70  ENERGY=0-3 (band only)  OUT=output/audio  TAG=7.18  SEED=21  SPECTROGRAM=0 */
const { chromium } = require('playwright-core'), fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', SECONDS = Number(process.env.SECONDS || 70), TAG = process.env.TAG || '7.18', OUT = process.env.OUT || 'output/audio', RATE = 44100;
const SCENARIOS = (process.env.SCENARIO || 'perfect,stumble,band').split(',');

async function render(page, scenario) {
  return page.evaluate(async ({ seconds, rate, scenario, seed, energy }) => {
    const total = seconds + 3.5, context = new OfflineAudioContext(2, Math.ceil(total * rate), rate); let ack = 0;
    const proxy = new Proxy(context, { get(target, key) { if (key === 'state') return 'running'; if (key === 'currentTime') return ack; const v = target[key]; return typeof v === 'function' ? v.bind(target) : v; } });
    const topo = new TopoSound.TopoAudio(); topo.audio = new PalmBeatMedia.Audio(); topo.audio.context = proxy; topo.audio.createMixer(); topo.volumes({ music: 40, sfx: 70 }); topo.audio.setIdentity(PalmBeatIdentity.get('mole'));
    // a seeded stand-in for the model: the same rules for when a mole comes up and how long it stays (levels[0]) are enough to place the sounds the way a real match does
    const T = TopoGame, level = T.DEFAULT_LEVELS[0], rng = T.randomFor(seed); let hits = 0, combo = 0, nextAt = 0.9, lastHole = -1, moleIndex = 0; const events = [];
    while (nextAt < seconds) {
      let hole = Math.floor(rng() * 8); if (hole === lastHole) hole = (hole + 1) % 8; lastHole = hole; const up = T.upMsFor(level, hits) / 1000, k = moleIndex++;
      events.push({ at: nextAt, type: 'pop', hole });
      const react = scenario === 'late' ? up * 0.82 : 0.22 + rng() * 0.12;
      if (scenario === 'stumble' && k % 6 === 5) { events.push({ at: nextAt + up, type: 'escape', hole }); combo = 0; }
      else if (scenario === 'stumble' && k % 9 === 8) { events.push({ at: nextAt + react, type: 'wrong', hole: (hole + 3) % 8 }); combo = 0; }
      else { events.push({ at: nextAt + react, type: 'press', hole }); events.push({ at: nextAt + react + 0.02, type: 'hit', hole, grade: react < up * 0.45 ? 'perfect' : 'good' }); hits++; combo++; }
      nextAt += react + 0.05 + level.gapMin / 1000 + rng() * (level.gapMax - level.gapMin) / 1000;
    }
    events.sort((a, b) => a.at - b.at); let i = 0, c = 0, h = 0; const stats = { combo: 0, speed: 0 }; topo.start(seed); topo.nextTime = 0.05;
    const t0 = performance.now();
    for (let wall = 0; wall <= (seconds + 3) * 1000; wall += 20) {
      ack = wall / 1000;
      while (i < events.length && events[i].at <= ack) {
        const e = events[i++]; if (scenario === 'band') continue;
        if (e.type === 'pop') topo.pop(e.hole); else if (e.type === 'press') topo.press(e.hole);
        else if (e.type === 'hit') { c++; h++; stats.combo = c; stats.speed = Math.min(100, h * 2); topo.hit(e.hole, { grade: e.grade, combo: c }); }
        else if (e.type === 'escape') { c = 0; stats.combo = 0; topo.escape(e.hole); } else if (e.type === 'wrong') { c = 0; stats.combo = 0; topo.wrong(e.hole); }
      }
      if (scenario === 'band') { stats.combo = energy * 5; stats.speed = energy * 25; }
      topo.pump(stats);
    }
    const scheduleMs = performance.now() - t0, t1 = performance.now(), buffer = await context.startRendering(), renderMs = performance.now() - t1, L = buffer.getChannelData(0), R = buffer.getChannelData(1);
    let peak = 0, sum = 0, clipped = 0; for (let n = 0; n < L.length; n++) for (const v of [L[n], R[n]]) { const a = Math.abs(v); if (a > peak) peak = a; if (a >= 0.999) clipped++; sum += v * v; }
    const wav = new ArrayBuffer(44 + L.length * 4), d = new DataView(wav), str = (at, s) => [...s].forEach((ch, k) => d.setUint8(at + k, ch.charCodeAt(0)));
    str(0, 'RIFF'); d.setUint32(4, wav.byteLength - 8, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, L.length * 4, true);
    for (let n = 0; n < L.length; n++) { d.setInt16(44 + n * 4, Math.max(-1, Math.min(1, L[n])) * 32767, true); d.setInt16(46 + n * 4, Math.max(-1, Math.min(1, R[n])) * 32767, true); }
    const bytes = new Uint8Array(wav); let bin = ''; for (let n = 0; n < bytes.length; n += 32768) bin += String.fromCharCode(...bytes.subarray(n, n + 32768));
    return { base64: btoa(bin), scheduleMs: Math.round(scheduleMs), renderMs: Math.round(renderMs), peak, rms: Math.sqrt(sum / (L.length * 2)), clipped, hits: h, moles: events.filter(e => e.type === 'pop').length, bars: topo.bar, voices: topo.audio.nodes.size };
  }, { seconds: SECONDS, rate: RATE, scenario, seed: Number(process.env.SEED || 21), energy: Number(process.env.ENERGY || 3) });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CODEGO_BROWSER || '/usr/bin/chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  try {
    for (const scenario of SCENARIOS) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' }), errors = [];
      page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
      await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Audio QA', equipo: 'QA' });
      await page.goto(url); await page.waitForFunction(() => window.TopoSound && window.TopoGame && window.PalmBeatMedia && window.PalmBeatIdentity);
      const started = Date.now(), result = await render(page, scenario); await page.close();
      const file = path.join(OUT, `TopoLoco-${TAG}-${scenario}${scenario === 'band' ? 'E' + (process.env.ENERGY || 3) : ''}.wav`); fs.writeFileSync(file, Buffer.from(result.base64, 'base64')); delete result.base64;
      const ebu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
      const num = re => Number((re.exec(ebu.split('Summary:')[1] || '') || [])[1]);
      const stats = { loudnessLUFS: num(/I:\s+(-?[\d.]+) LUFS/), range: num(/LRA:\s+([\d.]+) LU/), truePeakDb: num(/Peak:\s+(-?[\d.]+) dBFS/) };
      const bands = {}; for (const [name, lo, hi] of [['sub-bass<150', 0, 150], ['low-mid150-600', 150, 600], ['mid600-2400', 600, 2400], ['high2400-8000', 2400, 8000], ['air>8000', 8000, 0]]) {
        const filters = [lo ? `highpass=f=${lo}` : '', hi ? `lowpass=f=${hi}` : '', 'volumedetect'].filter(Boolean).join(','), out = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', filters, '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
        bands[name] = Number((/mean_volume:\s*(-?[\d.]+)/.exec(out) || [])[1]);
      }
      if (process.env.SPECTROGRAM !== '0') spawnSync('ffmpeg', ['-hide_banner', '-y', '-i', file, '-lavfi', 'showspectrumpic=s=1400x520:legend=1:scale=log:fscale=log:start=60:stop=12000', file.replace(/\.wav$/, '.png')], { encoding: 'utf8' });
      console.log(scenario, JSON.stringify({ ms: Date.now() - started, scheduleMs: result.scheduleMs, renderMs: result.renderMs, seconds: SECONDS, peak: +result.peak.toFixed(3), rms: +result.rms.toFixed(4), clipped: result.clipped, ...stats, hits: result.hits, moles: result.moles, bars: result.bars, voices: result.voices, errors: errors.length }));
      console.log('  bands dB', JSON.stringify(bands)); console.log('  file', file);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
