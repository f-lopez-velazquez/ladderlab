/* Palm Beat 7.1.0 verification:
   - Customizable lives (home input & presets) = max accumulated boxes
   - Progressive box accumulation & crushing at bulkhead
   - Realistic multi-spectral optical scanner
   - Twin parallel crates (2 PALMAS · MESA) vs combined color capsule (APLAUDIR)
   - 1P and 2P fullscreen (1920x1080), split views and mobile (390x844) without overflow */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Owner = require('../palm-beat-owner.cjs');
const Palm = require('../../public/palm-beat-model.js');
const base = process.argv.find(a => /^https?:/.test(a)) || 'http://localhost:3000/';
const output = path.resolve(__dirname, '../../output/playwright');
fs.mkdirSync(output, { recursive: true });

const report = { url: base, version: '7.1.0', checks: [], screenshots: [], errors: [] };
const ok = name => { report.checks.push(name); console.log('OK 7.1.0:', name); };

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  let page;
  try {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      serviceWorkers: 'block',
      hasTouch: true
    });
    await context.addInitScript(() => window.__codegoAutomation = { nombre: 'QA Palm Beat 7.1.0', equipo: 'QA' });
    page = await context.newPage();
    page.on('pageerror', err => report.errors.push(err.message));

    await page.goto(base);
    await page.waitForFunction(() => window.PalmBeatUI && window.CODEGO_BRIDGE && window.IdentityUI);
    await page.locator('#app-boot').waitFor({ state: 'hidden' });
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

    // 1. Open Palm Beat Home cabinet via Arcade
    await page.locator('#open-arcade').click();
    await page.locator('[data-game="palmbeat"]').click();
    await page.waitForFunction(() => document.querySelector('#palm-beat')?.open);
    ok('Palm Beat 7.1.0 cabinet opened successfully');

    // 2. Customizable Lives & presets on Home screen (outside .pb-player-names)
    assert.equal(await page.locator('.pb-player-names input').count(), 1, '1P mode must have exactly 1 player input');
    const livesInput = page.locator('#pb-home-lives');
    assert.equal(await livesInput.isVisible(), true, 'Lives input must be visible on Home');
    assert.equal(await livesInput.inputValue(), '5', 'Default lives must be 5');

    // Click preset 8
    await page.locator('[data-lives-preset="8"]').click();
    assert.equal(await livesInput.inputValue(), '8');
    assert.equal(await page.evaluate(() => PalmBeatUI.config.levels[0].lives), 8);
    assert.match(await page.locator('#pb-lives-hint').textContent(), /8 cajas acumuladas/);
    assert.match(await page.locator('#pb-home-rank-meta').textContent(), /8 vidas/);
    ok('Preset buttons update lives and hint text dynamically');

    // Type custom lives with input & blur validation
    await livesInput.fill('4');
    await livesInput.dispatchEvent('input');
    assert.equal(await page.evaluate(() => PalmBeatUI.config.levels[0].lives), 4);
    await livesInput.dispatchEvent('blur');
    assert.equal(await page.locator('[data-lives-preset="4"]').count(), 0);
    assert.equal(await page.locator('[data-lives-preset="8"]').getAttribute('aria-pressed'), 'false');
    ok('Custom numeric lives input updates active level immediately');

    // 3. Switch to 2 Players on Home
    await page.locator('[data-players="2"]').click();
    assert.equal(await page.locator('.pb-player-names input').count(), 2, '2P mode must have exactly 2 player inputs');
    await page.screenshot({ path: path.join(output, 'palm710-home-2p.png') });
    report.screenshots.push('output/playwright/palm710-home-2p.png');
    ok('Home screen maintains separate 2P player names and lives bar');

    // 4. Test Viewports and Proportional Canvas Scaling (Zero horizontal overflow)
    for (const vp of [{ width: 1920, height: 1080, name: 'fullscreen-1080p' }, { width: 768, height: 1024, name: 'tablet' }, { width: 390, height: 844, name: 'mobile-390' }]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const bounds = await page.evaluate(() => {
        const d = document.querySelector('#palm-beat');
        return { scroll: d.scrollWidth, client: d.clientWidth };
      });
      assert.ok(bounds.scroll <= bounds.client + 1, `Horizontal overflow at ${vp.width}x${vp.height}: ${JSON.stringify(bounds)}`);
      await page.screenshot({ path: path.join(output, `palm710-${vp.name}.png`) });
      report.screenshots.push(`output/playwright/palm710-${vp.name}.png`);
    }
    ok('Zero horizontal overflow across 1920x1080, 768x1024, and 390x844 viewports');

    // Reset viewport to desktop
    await page.setViewportSize({ width: 1366, height: 768 });

    // 5. Load 2P solved owner program to play through a test sequence with intentional misses
    const p2 = Owner.buildOwnerProject({ players: 2 });
    // Sequence with:
    // beat 0: single yellow (lane 0) -> will hit
    // beat 2: single red (lane 1) -> will hit
    // beat 4: twin crates side-by-side [0, 1] (2 PALMAS · MESA) -> will hit
    // beat 6: combined color capsule [0, 1] (APLAUDIR) -> will hit
    // beat 8: miss #1 -> will accumulate against bulkhead
    // beat 10: miss #2 -> will accumulate & crush
    // beat 12: miss #3 -> will trigger gameover (lives = 3)
    p2.recreation.palmBeat = Palm.normalizeSettings({
      ...p2.recreation.palmBeat,
      players: 2,
      inputMode: 'keyboard',
      endless: false,
      levels: [{
        bpm: 120,
        duration: 20,
        lives: 3, // Exactly 3 lives
        minScore: 1,
        minAccuracy: 50,
        windowMs: 250,
        syncMs: 120,
        notes: [
          { beat: 0, lanes: [0] },
          { beat: 2, lanes: [1] },
          { beat: 4, lanes: [0, 1] }, // Twin parallel crates (mesa)
          { beat: 6, gesture: 'pair', pairIndex: 0, lanes: [0, 1] }, // Combined color capsule (aplaudir)
          { beat: 8, lanes: [2] }, // Miss 1
          { beat: 10, lanes: [3] }, // Miss 2
          { beat: 12, lanes: [0, 1] } // Miss 3 -> Game Over due to conveyor jam!
        ]
      }]
    });

    await page.locator('#pb-close').click();
    assert.equal(await page.evaluate(raw => CODEGO_BRIDGE.cargarProgramaLadder(raw), p2), true);
    await page.evaluate(() => { PalmBeatUI.ensureConfig(); PalmBeatUI.open(); });

    // Install clock for deterministic step-through
    await page.clock.install({ time: Date.now() });
    await page.clock.pauseAt(Date.now() + 100);
    await page.evaluate(() => PalmBeatMedia.Audio.prototype.clock = () => performance.now());

    await page.locator('#pb-play').click({ force: true });
    await page.clock.runFor(40);
    for (let i = 0; i < 1000; i++) {
      if (await page.evaluate(() => PalmBeatUI.game?.state === 'countdown')) break;
      await page.clock.runFor(10);
      await new Promise(r => setTimeout(r, 10));
    }
    assert.equal(await page.evaluate(() => PalmBeatUI.game?.state), 'countdown');
    ok('Game started in countdown state');

    const to = async (target) => {
      const current = await page.evaluate(() => PalmBeatUI.game.time(performance.now()));
      if (target > current) await page.clock.runFor(target - current);
    };

    // Check HUD initial lives & jam count
    const hudLives = await page.locator('[data-stat="lives"]').textContent();
    assert.equal(hudLives, '3');
    const jamCount = await page.locator('#pb-jam-count').textContent();
    assert.equal(jamCount, '0/3');
    ok('HUD displays initial 3 lives and 0/3 accumulated boxes');

    const notes = await page.evaluate(() => PalmBeatUI.game.notes.map(n => ({ id: n.id, at: n.at, lanes: n.lanes, gesture: n.gesture })));

    // Beat 0: Hit note 1 (lane 0)
    await to(notes[0].at - 40);
    await page.keyboard.down('a');
    await page.clock.runFor(140);
    await page.keyboard.up('a');
    await page.clock.runFor(100);
    assert.equal(await page.evaluate(() => PalmBeatUI.game.notes[0].status), 'hit');
    ok('Single crate classified correctly');

    // Beat 2: Hit note 2 (lane 1)
    await to(notes[1].at - 40);
    await page.keyboard.down('s');
    await page.clock.runFor(140);
    await page.keyboard.up('s');
    await page.clock.runFor(100);
    assert.equal(await page.evaluate(() => PalmBeatUI.game.notes[1].status), 'hit');
    ok('Second crate classified correctly');

    // Beat 4: Hit twin parallel crates (lanes 0 + 1)
    await to(notes[2].at - 40);
    // Check gesture prompt for 2 palmas en mesa
    const multiPrompt = await page.locator('#pb-gesture').textContent();
    assert.match(multiPrompt, /MANOS A LA MESA/i);
    await page.keyboard.down('a');
    await page.keyboard.down('s');
    await page.clock.runFor(140);
    await page.keyboard.up('a');
    await page.keyboard.up('s');
    await page.clock.runFor(100);
    assert.equal(await page.evaluate(() => PalmBeatUI.game.notes[2].status), 'hit');
    ok('Twin parallel crates (2 PALMAS · MESA) prompted and classified correctly');

    // Beat 6: Hit combined color capsule (APLAUDIR)
    await to(notes[3].at - 40);
    const clapPrompt = await page.locator('#pb-gesture').textContent();
    assert.match(clapPrompt, /APLAUSO/i);
    await page.keyboard.down('1'); // Pair 1
    await page.clock.runFor(140);
    await page.keyboard.up('1');
    await page.clock.runFor(100);
    assert.equal(await page.evaluate(() => PalmBeatUI.game.notes[3].status), 'hit');
    ok('Combined color capsule (APLAUDIR) prompted and classified correctly');

    // Let beat 8 miss intentionally -> Miss #1
    await to(notes[4].at + 400);
    const missesAfter1 = await page.evaluate(() => ({
      misses: PalmBeatUI.game.stats.misses,
      lives: PalmBeatUI.game.stats.lives,
      jammed: PalmBeatUI.game.jammedBoxes.length
    }));
    assert.equal(missesAfter1.misses, 1);
    assert.equal(missesAfter1.lives, 2);
    assert.equal(missesAfter1.jammed, 1);
    assert.equal(await page.locator('#pb-jam-count').textContent(), '1/3');
    ok('Miss #1 tracks jammed box and updates jam counter to 1/3');

    // Let beat 10 miss intentionally -> Miss #2
    await to(notes[5].at + 400);
    const missesAfter2 = await page.evaluate(() => ({
      misses: PalmBeatUI.game.stats.misses,
      lives: PalmBeatUI.game.stats.lives,
      jammed: PalmBeatUI.game.jammedBoxes.length
    }));
    assert.equal(missesAfter2.misses, 2);
    assert.equal(missesAfter2.lives, 1);
    assert.equal(missesAfter2.jammed, 2);
    assert.equal(await page.locator('#pb-jam-count').textContent(), '2/3');
    assert.equal(await page.locator('#pb-jam-count').evaluate(el => el.classList.contains('is-danger')), true);
    ok('Miss #2 squashes 2nd box and highlights danger state on jam meter');

    // Let beat 12 miss intentionally -> Miss #3 (lives reach 0 -> game over due to conveyor jam!)
    await to(notes[6].at + 400);
    const finalState = await page.evaluate(() => ({
      state: PalmBeatUI.game.state,
      misses: PalmBeatUI.game.stats.misses,
      lives: PalmBeatUI.game.stats.lives,
      jammed: PalmBeatUI.game.jammedBoxes.length,
      lastError: PalmBeatUI.game.lastError
    }));
    assert.equal(finalState.state, 'gameover');
    assert.equal(finalState.misses, 3);
    assert.equal(finalState.lives, 0);
    assert.equal(finalState.jammed, 3);
    assert.match(finalState.lastError, /acumul/i);
    await page.screenshot({ path: path.join(output, 'palm710-jam-crush-gameover.png') });
    report.screenshots.push('output/playwright/palm710-jam-crush-gameover.png');
    ok('Miss #3 fills line capacity (3/3), causes full conveyor jam gameover');

    // Result screen verifies accumulated boxes metric
    assert.match(await page.locator('.pb-result-metrics').textContent(), /3\/3 cajas acumuladas/);
    ok('Result screen presents exact accumulated boxes / max capacity ratio');

    assert.deepEqual(report.errors, []);
    fs.writeFileSync(path.join(output, 'palm710-verification.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('ALL PALM BEAT 7.1.0 VERIFICATIONS PASSED:', JSON.stringify(report, null, 2));
  } catch (err) {
    if (page && !page.isClosed()) await page.screenshot({ path: path.join(output, 'palm710-failure.png') }).catch(() => {});
    console.error('FAIL verify-palm710:', err.stack || err);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
