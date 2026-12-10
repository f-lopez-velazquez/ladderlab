/* Topo Loco scene lab (7.18.0): draws the REAL stage (public/topo-stage.js) to a PNG at an exact instant, without the app, the Ladder or audio.
   It is how the look is reviewed here (no GPU, no display): moles in any pose, the mallet at any moment of its swing, particles, banners, day and night.
   Usage:  NODE_PATH=…/playwright-core CODEGO_BROWSER=/opt/google/chrome/chrome node scripts/browser/topo-lab.cjs
   Env:    W, H (canvas CSS size, default 1100×700), DPR (1), THEME=day|night, MOLE=<hole 0-7>, POSE=idle|hit|escape (idle), AGE=<ms into the pose> (400),
           PRESS=<hole> and PRESS_AGE=<ms since the press> (120) to show the mallet, HIT=perfect|good to make that press a hit, WRONG=1 for an empty press,
           COUNT=3|2|1|go for the countdown, PAUSED=1, BANNER='texto', OUT=<png path>, TAG=<file suffix>, SHEET=1 renders a contact sheet of poses. */
const { chromium } = require('playwright-core'), path = require('node:path'), fs = require('node:fs');
const root = path.resolve(__dirname, '../..');
const W = Number(process.env.W || 1100), H = Number(process.env.H || 700), DPR = Number(process.env.DPR || 1), theme = process.env.THEME || 'day';
const out = process.env.OUT || path.join(root, 'output/playwright', `topo-lab-${theme}${process.env.TAG ? '-' + process.env.TAG : ''}.png`);
(async () => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CODEGO_BROWSER || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#111"><canvas id="c" style="width:${W}px;height:${H}px;display:block"></canvas>`);
  await page.addScriptTag({ path: path.join(root, 'public/topo-model.js') }); await page.addScriptTag({ path: path.join(root, 'public/topo-stage.js') });
  const result = await page.evaluate(({ W, H, DPR, theme, env }) => {
    const canvas = document.getElementById('c'); canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR); const ctx = canvas.getContext('2d');
    const T = TopoGame, S = TopoStage, cfg = { ...T.normalizeSettings({ theme }), effects: true, motion: true }, scene = new S.Scene(), L0 = S.layout(W, H), now0 = 100000;
    const draw = (scene, ctx, w, h, extra) => scene.draw(ctx, w, h, { now: now0, t: 5000, cfg, pressed: [], reduced: false, bass: 0.6, dpr: DPR, ...extra });
    const moleOf = (hole, pose, age) => pose === 'hit' ? { hole, appearAt: 0, leaveAt: 4000, status: 'hit', hitAt: 5000 - age } : pose === 'escape' ? { hole, appearAt: 0, leaveAt: 5000 - age, status: 'escaped' } : { hole, appearAt: 5000 - age, leaveAt: 5000 - age + 1800, status: 'pending' };
    const one = (scene, ctx, w, h, o) => {
      const mole = o.mole == null ? null : moleOf(o.mole, o.pose, o.age), game = { state: o.count ? 'countdown' : 'playing', mole: o.pose === 'idle' ? mole : null, history: o.pose === 'idle' || !mole ? [] : [mole] };
      const L = S.layout(w, h); let now = now0;
      if (o.press != null) { scene.consume([{ type: 'press', hole: o.press }, ...(o.hit ? [{ type: 'hit', hole: o.press, grade: o.hit, points: o.hit === 'perfect' ? 412 : 180, combo: 7, multiplier: 1.5 }] : []), ...(o.wrong ? [{ type: 'miss', hole: o.press, reason: 'empty-hole' }] : [])], now0 - o.pressAge, cfg, L); }
      if (o.banner) scene.banners.push({ text: o.banner, color: '#ffd45c', t0: now0 - 200, life: 1300 });
      const t = o.count ? -({ 3: 2500, 2: 1500, 1: 600, go: -200 }[o.count]) : 5000;
      return scene.draw(ctx, w, h, { now, t: t, game, cfg, pressed: o.pressed || [], reduced: false, bass: 0.6, dpr: DPR, paused: !!o.paused });
    };
    if (env.SHEET) {
      // contact sheet: eight tiles, one per situation, each rendered by its own scene at a small size
      const tiles = [{ mole: 1, pose: 'idle', age: 60 }, { mole: 2, pose: 'idle', age: 700 }, { mole: 6, pose: 'hit', age: 120, press: 6, pressAge: 130, hit: 'perfect' }, { mole: 5, pose: 'escape', age: 60 }, { press: 3, pressAge: 110, wrong: 1 }, { count: '3' }, { mole: 4, pose: 'idle', age: 500, banner: '¡COMBO 10!' }, { mole: 0, pose: 'hit', age: 400, press: 0, pressAge: 300, hit: 'good' }];
      const tw = Math.floor(W / 2), th = Math.floor(H / 4); canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
      tiles.forEach((o, i) => { const c2 = document.createElement('canvas'); c2.width = Math.round(tw * DPR); c2.height = Math.round(th * DPR); const g = c2.getContext('2d'), sc = new S.Scene(); one(sc, g, tw, th, { pressed: [], ...o }); ctx.drawImage(c2, (i % 2) * tw * DPR, Math.floor(i / 2) * th * DPR); });
      return canvas.toDataURL('image/png');
    }
    one(scene, ctx, W, H, { mole: env.MOLE == null ? 3 : Number(env.MOLE), pose: env.POSE || 'idle', age: Number(env.AGE || 400), press: env.PRESS == null ? null : Number(env.PRESS), pressAge: Number(env.PRESS_AGE || 120), hit: env.HIT || null, wrong: !!env.WRONG, count: env.COUNT || null, paused: !!env.PAUSED, banner: env.BANNER || '', pressed: env.PRESS == null ? [] : Array.from({ length: 8 }, (_, i) => i === Number(env.PRESS)) });
    return canvas.toDataURL('image/png');
  }, { W, H, DPR, theme, env: { SHEET: process.env.SHEET, MOLE: process.env.MOLE, POSE: process.env.POSE, AGE: process.env.AGE, PRESS: process.env.PRESS, PRESS_AGE: process.env.PRESS_AGE, HIT: process.env.HIT, WRONG: process.env.WRONG, COUNT: process.env.COUNT, PAUSED: process.env.PAUSED, BANNER: process.env.BANNER } });
  fs.writeFileSync(out, Buffer.from(result.split(',')[1], 'base64')); await browser.close();
  if (errors.length) { console.error('Errores en la página:', errors.slice(0, 5)); process.exit(1); }
  console.log('OK', out);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
