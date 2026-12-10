/* Palm Beat voice loudness: renders every patch (bank x name) through the production Audio class at velocity 0.1 on a role-appropriate
   register, measures the loudest 400 ms momentary loudness (K-weighted, ffmpeg ebur128) and writes the trims that equalize them into
   public/palm-beat-voices.js (between the trim markers). Run after adding or changing a patch.
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core node scripts/browser/measure-voices.cjs [url] ; WRITE=1 to update the file. */
const { chromium } = require('playwright-core'), fs = require('node:fs'), { spawnSync } = require('node:child_process');
const url = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3100/', TARGET = Number(process.env.TARGET || -30), RATE = 44100;
const REGISTER = name => (/^(bass|drone)$/.test(name) ? [65.4, 82.4, 98, 110, 82.4] : /^(pad|strings)$/.test(name) ? [130.8, 164.8, 196, 220, 164.8] : [261.6, 329.6, 392, 440, 329.6]);
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true }), page = await browser.newPage({ serviceWorkers: 'block' });
  await page.addInitScript(() => window.__codegoAutomation = { nombre: 'Prueba Audio QA', equipo: 'QA' });
  await page.goto(url); await page.waitForFunction(() => window.PalmBeatVoices && window.PalmBeatMedia);
  const names = await page.evaluate(() => Object.entries(PalmBeatVoices.PATCHES).flatMap(([bank, o]) => Object.keys(o).map(name => [bank, name])));
  const rows = [], trims = {};
  for (const [bank, name] of names) {
    const base64 = await page.evaluate(async ({ bank, name, freqs, rate }) => {
      PalmBeatVoices.trimEnabled = false;
      const context = new OfflineAudioContext(1, rate * 4, rate); let ack = 0;
      const proxy = new Proxy(context, { get(t, k) { if (k === 'state') return 'running'; if (k === 'currentTime') return ack; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
      const audio = new PalmBeatMedia.Audio(); audio.context = proxy; audio.createMixer(); audio.volumes({ music: 100, sfx: 100, voice: 100 }); audio.players = 1;
      // a plain path to the destination: no reverb/echo sends in the measurement
      if (audio.reverbSend) audio.reverbSend.gain.value = 0; if (audio.reverbSend2) audio.reverbSend2.gain.value = 0; if (audio.echoSend) audio.echoSend.gain.value = 0;
      freqs.forEach((f, i) => audio.musicalVoice({ voice: name, bank, frequency: f, duration: 0.5, velocity: 0.1 }, 0.2 + i * 0.7, 'music'));
      const buffer = await context.startRendering(), data = buffer.getChannelData(0), wav = new ArrayBuffer(44 + data.length * 2), d = new DataView(wav), str = (at, s) => [...s].forEach((c, i) => d.setUint8(at + i, c.charCodeAt(0)));
      str(0, 'RIFF'); d.setUint32(4, wav.byteLength - 8, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, data.length * 2, true);
      for (let i = 0; i < data.length; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 32767, true);
      const bytes = new Uint8Array(wav); let bin = ''; for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(bin);
    }, { bank, name, freqs: REGISTER(name), rate: RATE });
    const file = `/tmp/claude-1000/measure-${bank}-${name}.wav`; fs.mkdirSync('/tmp/claude-1000', { recursive: true }); fs.writeFileSync(file, Buffer.from(base64, 'base64'));
    const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
    let max = -Infinity; for (const m of log.matchAll(/M:\s*(-?[\d.]+)\s+S:/g)) max = Math.max(max, Number(m[1]));
    const trim = Number.isFinite(max) ? Math.round((TARGET - max) * 10) / 10 : 0; trims[`${bank}.${name}`] = Math.max(-18, Math.min(18, trim)); rows.push({ voice: `${bank}.${name}`, momentaryMax: max, trim: trims[`${bank}.${name}`] });
  }
  await browser.close();
  console.table(rows);
  if (process.env.WRITE) {
    const file = 'public/palm-beat-voices.js', src = fs.readFileSync(file, 'utf8'), body = Object.entries(trims).map(([k, v]) => `'${k}': ${v}`).join(', ');
    fs.writeFileSync(file, src.replace(/\/\*trim:start\*\/[\s\S]*?\/\*trim:end\*\//, `/*trim:start*/ ${body} /*trim:end*/`)); console.log('trims written to', file);
  }
})().catch(e => { console.error(e); process.exit(1); });
