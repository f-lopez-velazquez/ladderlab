const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadEnv() {
  const ctx = {
    console,
    Math,
    Date,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    JSON,
    Promise,
    Uint8Array,
    Float32Array,
    Int16Array,
    encodeURIComponent,
    decodeURIComponent,
    localStorage: { getItem: () => null, setItem: () => {} },
    setTimeout,
    clearTimeout,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  for (const file of [
    'public/plant-engine.js',
    'public/palm-beat-model.js',
    'public/topo-model.js',
    'public/palm-beat-identity.js',
    'public/palm-beat-songs.js',
    'public/palm-beat-voices.js',
    'public/palm-beat-sound.js',
    'public/palm-beat-media.js',
    'public/palm-beat-fx.js',
    'public/palm-beat-worlds.js',
    'public/palm-beat-art.js',
    'public/palm-beat-stage.js',
    'public/arcade-model.js',
  ]) {
    const code = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInNewContext(code, ctx, { filename: file });
  }
  return ctx;
}

function mockCtx() {
  const noop = () => {};
  const grad = () => ({ addColorStop: noop });
  const ctx = {
    canvas: { width: 1280, height: 720 },
    save: noop, restore: noop, clearRect: noop, fillRect: noop, strokeRect: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop,
    ellipse: noop, rect: noop, roundRect: noop, quadraticCurveTo: noop, bezierCurveTo: noop,
    fill: noop, stroke: noop, clip: noop, translate: noop, rotate: noop, scale: noop,
    drawImage: noop, fillText: noop, strokeText: noop, measureText: (t) => ({ width: String(t).length * 7 }),
    createLinearGradient: grad, createRadialGradient: grad,
    createPattern: () => ({ setTransform: noop }),
    setLineDash: noop,
    setTransform: noop,
  };
  ctx.getContext = () => ctx;
  return ctx;
}

test('PalmBeat custom editions model, arcade presets, audio and hover previews work', () => {
  const ctx = loadEnv();
  const custom = ['spiderman', 'mario', 'pinata', 'santa', 'martial', 'plush', 'drums', 'mole'];
  for (const g of ['PalmBeatIdentity', 'PalmBeatSound', 'PalmBeatFX']) assert.ok(ctx[g], `${g} is exposed as a browser global`);

  for (const ed of custom) {
    assert.ok(ctx.PalmBeat.EDITIONS.includes(ed), `PalmBeat.EDITIONS should include ${ed}`);
    assert.ok(ctx.LadderArcade.PALM_EDITIONS[ed], `PALM_EDITIONS should include ${ed}`);

    const starter = ctx.LadderArcade.make(`palmbeat-${ed}`);
    assert.equal(starter.recreation.game, 'palmbeat');
    assert.equal(starter.recreation.palmBeat.edition, ed);
    assert.equal(starter.rungs.length, 0);

    const audio = new ctx.PalmBeatMedia.Audio();
    assert.doesNotThrow(() => audio.sequence({ edition: ed, bpm: 112, stage: 1, seed: 7 }));
    assert.ok(typeof ctx.PalmBeatMedia.musicFrame === 'function');

    const c = mockCtx();
    ctx.PalmBeatStage.drawEditionPreview(c, 260, 140, ed, 0, false, false);
    ctx.PalmBeatStage.drawEditionPreview(c, 260, 140, ed, 1250, true, false);

    const cfg = ctx.PalmBeat.normalizeSettings({ ...starter.recreation.palmBeat, edition: ed });
    const mockGame = {
      state: 'playing',
      config: cfg,
      level: cfg.levels[0],
      rhythm: { stage: 1, stageStartMs: 0, bpm: 112, speed: 1 },
      stats: { combo: 8, sorted: [1, 1, 0, 0, 1], misses: 1 },
      lossProgress: () => ({ used: 1, limit: 5, mode: 'misses' }),
      events: [{ type: 'hit', at: 900, lanes: [0], gesture: 'clap' }],
      jammedBoxes: [{ judgedAt: 200, noteAt: 100, lanes: [1], gesture: 'clap' }],
      notes: [
        { id: 1, at: 900, judgedAt: 900, status: 'hit', lanes: [0], gesture: 'clap' },
        { id: 2, at: 1500, status: 'pending', lanes: [0, 1], gesture: 'pair' },
      ],
      gloves: [true, false],
      signals: {},
    };
    ctx.PalmBeatStage.draw(c, {
      w: 1280,
      h: 720,
      time: 1000,
      wall: 1000,
      notes: mockGame.notes,
      cfg,
      level: cfg.levels[0],
      game: mockGame,
      verdict: { text: '¡PERFECTO!', at: 900, color: '#49dda5', responseMs: 4 },
      reduced: false,
      pistons: [true, false],
      gloveIndicators: [true, false],
      hapticIndicators: [true, false],
    });
  }
});
