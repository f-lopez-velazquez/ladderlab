/* Palm Beat 7.17.0 / 7.18.0 — the Recreativo cards and the settings, through the real UI with disposable storage (read-only against production).
   - the Drum Session cards (one and two players) open the right version with its own lane names and an empty Ladder;
   - 7.18.0: the belt-based Palm Beat «Topo Loco» cards are RETIRED (Topo Loco is now its own game, `data-game="topo"`, checked by verify-topo.cjs) and the gallery has 20 cards;
   - a configuration saved from ANOTHER version never bleeds its edition, title or lane names into the one being opened (fixed in 7.17.0);
   - Classic's song switch: on by default, off gives back the random partitura and its old ranking category, and it survives saving.
   Usage: PORT=3100 node server.js & ; NODE_PATH=…/playwright-core node scripts/browser/verify-palm7170-gallery.cjs [url …]
   Without a URL it checks http://localhost:3100/. Pass the two public URLs after publishing. */
const { chromium } = require('playwright-core'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Songs = require('../../public/palm-beat-songs.js');
const urls = process.argv.filter(a => /^https?:/.test(a)); if (!urls.length) urls.push('http://localhost:3100/');
const KEY = 'codego-palm-beat-settings-v1';
const CARDS = [
  { card: 'palmbeat-drums', edition: 'drums', players: 1, title: 'DRUM SESSION', lanes: ['Caja', 'Tom'], name: /Drum Session · 1 jugador/ },
  { card: 'palmbeat-drums-2p', edition: 'drums', players: 2, title: 'DRUM SESSION', lanes: ['Caja', 'Tom', 'Bombo', 'Hi-hat'], name: /Drum Session · 2 jugadores/ },
];

async function fresh(browser, url, storage = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 800 }, serviceWorkers: 'block', reducedMotion: 'reduce' }), errors = [];
  await context.addInitScript(() => window.__codegoAutomation = { nombre: 'Verificación galería', equipo: 'QA' });
  if (Object.keys(storage).length) await context.addInitScript(s => { try { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } catch { /* disposable */ } }, storage);
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|GPU|WebGL/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); assert.ok(response.status() < 400, `${url} HTTP ${response.status()}`);
  await page.waitForFunction(() => window.PalmBeatUI && window.IdentityUI && window.DialogKit && window.PalmBeatWorlds); await page.locator('#app-boot').waitFor({ state: 'hidden', timeout: 30000 });
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  return { context, page, errors };
}
const open = async (page, card) => { await page.locator('#open-arcade').click(); await page.locator(`[data-game="${card}"]`).click(); await page.waitForFunction(() => document.querySelector('#palm-beat')?.open); };
const config = page => page.evaluate(() => { const c = PalmBeatUI.config; return { edition: c.edition, players: c.players, title: c.title, laneNames: c.laneNames, songs: c.songs, endless: c.endless, theme: c.theme, identity: PalmBeatIdentity.resolve(c).id, legacy: !!PalmBeatIdentity.resolve(c).legacy, ladder: CODEGO_BRIDGE.obtenerEstado().project.rungs.flatMap(r => r.elementos || []).length, project: CODEGO_BRIDGE.obtenerEstado().project.nombre }; });

(async () => {
  fs.mkdirSync('output/playwright', { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CODEGO_BROWSER || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] }), report = [];
  try {
    for (const [index, url] of urls.entries()) {
      const result = { url, cards: [], bleed: null, songs: null };
      // 1. the four cards exist, are named for their modality, preview themselves and open the right version
      {
        const { context, page, errors } = await fresh(browser, url); await page.locator('#open-arcade').click();
        const listed = await page.evaluate(() => [...document.querySelectorAll('.arcade-game-card')].map(c => ({ game: c.querySelector('[data-game]')?.dataset.game, name: c.querySelector('h3')?.textContent, canvas: c.querySelector('canvas')?.dataset.players })));
        for (const spec of CARDS) { const card = listed.find(c => c.game === spec.card); assert.ok(card, `${spec.card} is in the gallery`); assert.match(card.name, spec.name); assert.equal(card.canvas, String(spec.players), `${spec.card} previews ${spec.players} player(s)`); }
        // 7.18.0: the belt-based Topo Loco edition is retired from the gallery (its code stays so saved projects open); Topo Loco is the standalone game.
        assert.ok(!listed.some(c => /palmbeat-mole/.test(c.game)), 'the retired Palm Beat Topo Loco cards are not offered'); assert.ok(listed.some(c => c.game === 'topo' && c.name === 'Topo Loco'), 'Topo Loco is offered as its own game'); assert.equal(listed.length, 20, 'the gallery has 20 cards');
        await page.screenshot({ path: path.resolve(`output/playwright/palm7170-gallery-${index}.png`) }); result.galleryCards = listed.length; await page.locator('.arcade-close').click();
        for (const spec of CARDS) {
          await open(page, spec.card); const c = await config(page);
          assert.equal(c.edition, spec.edition, spec.card); assert.equal(c.players, spec.players, spec.card); assert.equal(c.title, spec.title, spec.card); assert.deepEqual(c.laneNames.slice(0, spec.lanes.length), spec.lanes, spec.card);
          assert.equal(c.endless, true); assert.equal(c.ladder, 0, `${spec.card} starts with an empty Ladder`); assert.equal(c.identity, spec.edition); assert.match(c.project, spec.name);
          result.cards.push({ card: spec.card, ...c }); await page.locator('#pb-close').click(); await page.waitForTimeout(120);
        }
        assert.deepEqual(errors, [], 'cards: console'); await context.close();
      }
      // 2. a configuration saved from another version must not bleed into the one being opened
      {
        const foreign = JSON.stringify({ edition: 'spiderman', title: 'SPIDER-BEAT', subtitle: 'otra versión', laneNames: ['Araña Dorada', 'Araña Roja', 'Verde', 'Blanco'], detectorColor: '#5ecbff', theme: 'midnight', players: 2, muted: true, latencyMs: 40 });
        const classic = JSON.stringify({ edition: 'classic', title: 'PALM BEAT', laneNames: ['Amarillo', 'Rojo', 'Verde', 'Blanco'], players: 2, songs: false, musicVolume: 0.2 });
        const { context, page, errors } = await fresh(browser, url, { [KEY]: foreign, [KEY + '-2']: foreign, [KEY + '-1']: classic });
        await open(page, 'palmbeat-drums-2p'); const drums = await config(page);
        assert.equal(drums.edition, 'drums', 'the saved Spider-Beat edition does not replace Drum Session'); assert.equal(drums.title, 'DRUM SESSION'); assert.deepEqual(drums.laneNames, ['Caja', 'Tom', 'Bombo', 'Hi-hat']);
        assert.equal(await page.evaluate(() => PalmBeatUI.config.muted), true, 'personal preferences (sound) are kept'); assert.equal(await page.evaluate(() => PalmBeatUI.config.latencyMs), 40);
        await page.locator('#pb-close').click(); await page.waitForTimeout(120);
        await open(page, 'palmbeat-2p'); const classic2 = await config(page);
        assert.equal(classic2.edition, 'classic', 'Classic is Classic even when the last saved configuration was Spider-Beat'); assert.equal(classic2.identity, 'classic2'); assert.notEqual(classic2.title, 'SPIDER-BEAT');
        await page.locator('#pb-close').click(); await page.waitForTimeout(120);
        // Topo Loco keeps its own preferences: a Palm Beat configuration saved by another version never reaches it, and it opens the Topo cabinet, not Palm Beat's
        await page.locator('#open-arcade').click(); await page.locator('[data-game="topo"]').click(); await page.waitForFunction(() => document.querySelector('#topo')?.open);
        const topo = await page.evaluate(() => ({ game: CODEGO_BRIDGE.obtenerEstado().project.recreation.game, title: TopoUI.config.title, muted: TopoUI.config.muted, latency: TopoUI.config.latencyMs, palmOpen: !!document.querySelector('#palm-beat')?.open }));
        assert.deepEqual(topo, { game: 'topo', title: 'TOPO LOCO', muted: false, latency: 0, palmOpen: false }, 'Topo Loco opens its own cabinet with its own settings');
        assert.deepEqual(errors, [], 'bleed: console'); result.bleed = { drums, classic2, topo }; await context.close();
      }
      // 3. Classic's song switch: on by default, saved when turned off, and it changes the ranking category and the identity
      {
        const { context, page, errors } = await fresh(browser, url); await open(page, 'palmbeat-1p');
        const base = await config(page); assert.equal(base.songs, true, 'Classic plays its song by default'); assert.equal(base.identity, 'classic1'); assert.equal(base.legacy, false);
        const categoryOn = await page.evaluate(() => PalmBeatSongs.categoryExtras(PalmBeatUI.config)); assert.deepEqual(categoryOn, { edition: 'classic', songs: Songs.VERSION });
        await page.locator('[data-settings]').first().click(); await page.locator('#palm-beat summary').filter({ hasText: 'Música y ranking de esta versión' }).click();
        const box = page.locator('[data-cfg="songs"]'); assert.equal(await box.isChecked(), true); assert.match(await page.locator('#pb-song-help').textContent(), /Activada/);
        await box.uncheck(); await page.waitForFunction(() => PalmBeatUI.config.songs === false);
        const off = await config(page); assert.equal(off.songs, false); assert.equal(off.legacy, true, 'songs off resolves to the 7.15 identity'); assert.equal(off.identity, 'classic1');
        assert.deepEqual(await page.evaluate(() => PalmBeatSongs.categoryExtras(PalmBeatUI.config)), {}, 'the random partitura keeps its old ranking category');
        await page.locator('#palm-beat summary').filter({ hasText: 'Música y ranking de esta versión' }).click(); await page.locator('#pb-save').click(); await page.waitForTimeout(250);
        assert.equal(await page.evaluate(k => JSON.parse(localStorage.getItem(k + '-1')).songs, KEY), false, 'the switch is saved');
        await page.locator('#pb-close').click(); await page.waitForTimeout(150); await open(page, 'palmbeat-1p'); const again = await config(page);
        assert.equal(again.songs, false, 'it survives closing and opening the activity again'); assert.equal(again.legacy, true);
        assert.deepEqual(errors, [], 'songs: console'); result.songs = { base, off, again }; await context.close();
      }
      report.push(result); console.log('OK', url, JSON.stringify({ cards: result.galleryCards, opened: result.cards.map(c => c.card) }));
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.resolve('output/playwright/palm7170-gallery-report.json'), JSON.stringify(report, null, 2) + '\n'); console.log(`OK ${report.length} site(s)`);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
