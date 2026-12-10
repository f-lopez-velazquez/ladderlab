/* PALM BEAT visual identity: camera juice, beat-reactive ambience, themed bursts, word pops and banners.
   Everything is a pure function of (game time, recent events, audio bands): no retained particles, bounded cost.
   Decoration only: it never reads or writes PLC state, and the stage isolates it from gameplay drawing. */
(function (root) {
  'use strict';
  const Ident = typeof module !== 'undefined' && module.exports ? require('./palm-beat-identity') : root.PalmBeatIdentity;
  const TAU = Math.PI * 2;
  // 7.17.0: Drum Session and Topo Loco keep their ambience, reactions, bursts and moves in palm-beat-worlds.js (loaded after this file, resolved when used).
  const worlds = () => (typeof module !== 'undefined' && module.exports ? require('./palm-beat-worlds') : root.PalmBeatWorlds) || null;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const mix = (a, b, t) => a + (b - a) * t;
  const hash = (a, b = 0) => { let h = (Math.imul(Math.floor(a) | 0, 0x9E3779B1) ^ Math.imul(Math.floor(b) | 0, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const hexRgb = hex => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [200, 220, 240]; };
  const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${clamp(a)})`; };
  const lerpHex = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return `rgb(${Math.round(mix(x[0], y[0], t))},${Math.round(mix(x[1], y[1], t))},${Math.round(mix(x[2], y[2], t))})`; };
  const FONTS = {
    mono: '700 {s}px monospace', comic: 'italic 900 {s}px Impact, "Arial Black", sans-serif', pixel: '900 {s}px "Courier New", monospace',
    fiesta: '900 {s}px "Arial Black", Impact, sans-serif', festive: 'italic 800 {s}px Georgia, "Times New Roman", serif', rock: 'italic 900 {s}px "Arial Black", Impact, sans-serif', cartoon: '900 {s}px "Comic Sans MS", "Trebuchet MS", Impact, sans-serif', brush: 'italic 900 {s}px "Trebuchet MS", Impact, sans-serif', bubble: '900 {s}px "Trebuchet MS", "Comic Sans MS", sans-serif',
  };

  // ── Primitives ─────────────────────────────────────────────────────────────────────────────────
  function label(c, str, x, y, { size = 16, family = 'mono', fill = '#fff', stroke = null, lw = 3, rot = 0, scale = 1, alpha = 1, skew = 0, shadow = null, align = 'center' } = {}) {
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (scale !== 1) c.scale(scale, scale); if (skew && c.transform) c.transform(1, 0, skew, 1, 0, 0);
    c.globalAlpha = clamp(alpha); c.font = (FONTS[family] || FONTS.mono).replace('{s}', Math.max(8, Math.round(size))); c.textAlign = align; c.textBaseline = 'middle';
    if (shadow) { c.fillStyle = shadow.color; c.fillText(str, shadow.x, shadow.y); }
    if (stroke && c.strokeText) { c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = stroke; c.strokeText(str, 0, 0); }
    c.fillStyle = fill; c.fillText(str, 0, 0); c.restore();
  }
  function poly(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
  function star(c, x, y, r, points = 4, inner = 0.38, rot = 0) {
    c.beginPath(); for (let i = 0; i < points * 2; i++) { const a = rot + i * Math.PI / points, rr = i % 2 ? r * inner : r; i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath();
  }
  function heart(c, x, y, s) {
    c.beginPath(); c.moveTo(x, y + s * 0.55); c.bezierCurveTo(x - s * 1.1, y - s * 0.05, x - s * 0.55, y - s * 0.95, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.55, y - s * 0.95, x + s * 1.1, y - s * 0.05, x, y + s * 0.55); c.closePath();
  }
  function snowflake(c, x, y, r, rot = 0) {
    c.beginPath(); for (let i = 0; i < 3; i++) { const a = rot + i * Math.PI / 3; c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  }
  // Vector painters (no alpha handling). Complex shapes are rasterized once into small sprites and then blitted.
  function vectorShape(c, kind, x, y, s, rot, color, spin = 0) {
    c.fillStyle = color; c.strokeStyle = color;
    if (kind === 'dot') { c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); }
    else if (kind === 'coin') { c.fillStyle = '#ffd34a'; c.beginPath(); c.ellipse(x, y, s, s, 0, 0, TAU); c.fill(); c.strokeStyle = '#b8770a'; c.lineWidth = Math.max(1, s * 0.22); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - s * 0.15, y - s * 0.55, s * 0.3, s * 1.1); }
    else if (kind === 'star') { star(c, x, y, s, 4, 0.34, rot); c.fill(); }
    else if (kind === 'star5') { star(c, x, y, s, 5, 0.45, rot); c.fill(); }
    else if (kind === 'heart') { heart(c, x, y, s); c.fill(); }
    else if (kind === 'snow') { c.lineWidth = Math.max(1, s * 0.28); snowflake(c, x, y, s, rot); c.stroke(); }
    else if (kind === 'candy') {
      const w = s * 1.7, h = s * 0.9; c.fillRect(x - w, y - h, w * 2, h * 2);
      poly(c, [[x - w, y], [x - w - s * 0.7, y - h * 1.3], [x - w - s * 0.7, y + h * 1.3]]); c.fill(); poly(c, [[x + w, y], [x + w + s * 0.7, y - h * 1.3], [x + w + s * 0.7, y + h * 1.3]]); c.fill();
    }
    else if (kind === 'drop') { c.beginPath(); c.moveTo(x, y - s * 1.5); c.quadraticCurveTo(x + s, y + s * 0.2, x, y + s); c.quadraticCurveTo(x - s, y + s * 0.2, x, y - s * 1.5); c.fill(); }
    else if (kind === 'coal') { c.fillStyle = '#20232b'; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(x - s * 0.3, y - s * 0.3, s * 0.3, 0, TAU); c.fill(); }
  }
  const SPRITE_KINDS = new Set(['coin', 'star', 'star5', 'heart', 'snow', 'candy', 'drop', 'coal']);
  // Sprites are frozen into immutable ImageBitmaps when the browser offers OffscreenCanvas: blitting one costs a reference,
  // whereas a canvas element would be copied into the recorded display list on every draw.
  const surface = () => { if (typeof root.OffscreenCanvas === 'function') return new root.OffscreenCanvas(64, 64); const el = document.createElement('canvas'); el.width = el.height = 64; return el; };
  const freeze = canvas => canvas.transferToImageBitmap ? canvas.transferToImageBitmap() : canvas;
  const sprites = new Map();
  function sprite(kind, color) {
    if (typeof document === 'undefined' && typeof root.OffscreenCanvas !== 'function') return null;
    const key = kind + '|' + color, cached = sprites.get(key); if (cached !== undefined) return cached;
    let canvas = null;
    try { canvas = surface(); const g = canvas.getContext('2d'); if (!g) throw new Error('no 2d'); vectorShape(g, kind, 32, 32, 17, 0, color, 0); canvas = freeze(canvas); } catch { canvas = null; }
    if (sprites.size > 90) { for (const v of sprites.values()) v?.close?.(); sprites.clear(); } sprites.set(key, canvas); return canvas;
  }
  const glowSprites = new Map();
  function glowSprite(color) {
    if (typeof document === 'undefined' && typeof root.OffscreenCanvas !== 'function') return null;
    const cached = glowSprites.get(color); if (cached !== undefined) return cached;
    let canvas = null;
    try { canvas = surface(); const g = canvas.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, rgba(color, 1)); gr.addColorStop(0.45, rgba(color, 0.35)); gr.addColorStop(1, rgba(color, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); canvas = freeze(canvas); } catch { canvas = null; }
    if (glowSprites.size > 40) { for (const v of glowSprites.values()) v?.close?.(); glowSprites.clear(); } glowSprites.set(color, canvas); return canvas;
  }
  function shape(c, kind, x, y, s, rot, color, alpha, spin = 0) {
    if (alpha <= 0.02) return;
    c.globalAlpha = clamp(alpha);
    if (kind === 'rect' || kind === 'square') { const f = kind === 'rect' ? Math.abs(Math.cos(spin + rot)) : 1; c.fillStyle = color; c.fillRect(x - s * 1.2, y - s * 0.55 * (0.35 + 0.65 * f), s * 2.4, s * 1.1 * (0.35 + 0.65 * f)); return; }
    if (kind === 'dot') { if (s <= 2.4) { c.fillStyle = color; c.fillRect(x - s, y - s, s * 2, s * 2); } else vectorShape(c, kind, x, y, s, rot, color, spin); return; }
    const spr = SPRITE_KINDS.has(kind) ? sprite(kind, kind === 'coin' ? '#ffd34a' : color) : null;
    if (spr) { const w = kind === 'coin' ? Math.max(0.12, Math.abs(Math.cos(spin))) * s * 1.7 : s * 1.7; c.drawImage(spr, x - w, y - s * 1.7, w * 2, s * 3.4); return; }
    vectorShape(c, kind, x, y, kind === 'coin' ? s * Math.max(0.2, Math.abs(Math.cos(spin))) : s, rot, color, spin);
  }
  // Deterministic particle fountain: position is a closed form of age, so nothing is stored between frames.
  function particles(c, x, y, age, o) {
    const k = age / o.life; if (k < 0 || k >= 1) return;
    const t = age / 1000, drag = o.drag || 2.2, u = o.u || 1, e = (1 - Math.exp(-drag * t)) / drag, linear = o.shape === 'spark' || o.shape === 'crack';
    c.save();
    if (linear) { c.lineCap = 'round'; for (let ci = 0; ci < o.colors.length; ci++) { c.strokeStyle = o.colors[ci]; c.lineWidth = Math.max(1, (o.size || 2) * u * 0.55); c.globalAlpha = clamp((o.alpha ?? 1) * Math.pow(1 - k, 0.8)); c.beginPath(); for (let i = ci; i < o.n; i += o.colors.length) { const r1 = hash(o.seed, i * 7 + 1), r2 = hash(o.seed, i * 7 + 2), a = (o.dir || 0) + (r1 - 0.5) * (o.spread ?? TAU), sp = (o.speed || 300) * (0.35 + 0.95 * r2) * u, px = x + Math.cos(a) * sp * e, py = y + Math.sin(a) * sp * e + 0.5 * (o.grav || 0) * u * t * t, len = (o.shape === 'crack' ? 7 : 5) * (o.size || 2) * u * (1 - k * 0.6); c.moveTo(px, py); c.lineTo(px - Math.cos(a) * len, py - Math.sin(a) * len); } c.stroke(); } c.restore(); return; }
    for (let i = 0; i < o.n; i++) {
      const r1 = hash(o.seed, i * 7 + 1), r2 = hash(o.seed, i * 7 + 2), r3 = hash(o.seed, i * 7 + 3), r4 = hash(o.seed, i * 7 + 4);
      const a = (o.dir || 0) + (r1 - 0.5) * (o.spread ?? TAU), sp = (o.speed || 300) * (0.35 + 0.95 * r2) * u;
      let px = x + Math.cos(a) * sp * e, py = y + Math.sin(a) * sp * e + 0.5 * (o.grav || 0) * u * t * t;
      if (o.floor != null) { const fy = y + o.floor * u; if (py > fy) py = fy - Math.abs(Math.sin((py - fy) * 0.045)) * 5 * u * (1 - k); }
      const life = clamp(1 - k * (0.65 + 0.7 * r3)), size = (o.size || 3) * u * (0.6 + 0.8 * r4) * (o.shrink ? life : 1);
      shape(c, o.shape, px, py, size, a + t * (o.spin || 0) * (r3 - 0.5) * 6, o.colors[i % o.colors.length], (o.alpha ?? 1) * Math.pow(life, 0.7), t * 14 + i);
    }
    c.restore();
  }
  function ring(c, x, y, age, life, r0, r1, w, color, squash = 0.5, alpha = 1) {
    const k = age / life; if (k < 0 || k >= 1) return;
    c.save(); c.strokeStyle = color; c.globalAlpha = clamp(alpha * Math.pow(1 - k, 1.6)); c.lineWidth = Math.max(0.6, w * (1 - k * 0.6));
    c.beginPath(); c.ellipse(x, y, mix(r0, r1, easeOut(k)), mix(r0, r1, easeOut(k)) * squash, 0, 0, TAU); c.stroke(); c.restore();
  }
  function rays(c, x, y, age, life, n, r0, r1, color, w = 2, seed = 1, squash = 1) {
    const k = age / life; if (k < 0 || k >= 1) return;
    c.save(); c.strokeStyle = color; c.lineWidth = w; c.globalAlpha = Math.pow(1 - k, 1.4); c.beginPath();
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + hash(seed, i) * 0.4, a0 = mix(r0, r1, easeOut(Math.min(1, k * 1.6))), a1 = a0 + (r1 - r0) * 0.35 * (1 - k); c.moveTo(x + Math.cos(a) * a0, y + Math.sin(a) * a0 * squash); c.lineTo(x + Math.cos(a) * a1, y + Math.sin(a) * a1 * squash); }
    c.stroke(); c.restore();
  }
  function glow(c, x, y, r, color, a) {
    if (a <= 0.005 || r <= 1) return;
    const spr = glowSprite(color);
    if (spr) { c.globalAlpha = clamp(a); c.drawImage(spr, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; return; }
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function pop(c, str, x, y, age, life, st) {
    const k = age / life; if (k < 0 || k >= 1) return;
    const grow = easeOutBack(clamp(k / 0.22)), fade = k > 0.7 ? (1 - k) / 0.3 : 1;
    label(c, str, x, y - easeOut(k) * st.rise, { ...st, scale: (st.scale || 1) * grow, alpha: fade, rot: (st.rot || 0) * (1 - k * 0.5) });
  }

  // ── Adaptive quality: decoration steps down on slow machines and comes back when the frame time recovers ──
  const qualities = new WeakMap();
  function adaptQuality(c, active) {
    let st = qualities.get(c); if (!st) { st = { last: 0, ema: 16.7, q: 2, changed: 0 }; qualities.set(c, st); }
    if (typeof performance === 'undefined' || !active) { st.last = 0; return st.q; }
    const now = performance.now(), dt = st.last ? now - st.last : 0; st.last = now;
    if (dt > 0 && dt < 250) st.ema = st.ema * 0.93 + dt * 0.07;
    if (st.ema > 23 && st.q > 0 && now - st.changed > 1600) { st.q--; st.changed = now; }
    else if (st.ema < 17.8 && st.q < 2 && now - st.changed > 6000) { st.q++; st.changed = now; }
    return st.q;
  }
  // Vignette, flash, miss tint and fever light live in a CSS layer over the canvas: the compositor draws them for free.
  function fxLayer(c) {
    const el = c.canvas; if (!el || !el.parentElement || typeof document === 'undefined' || !document.createElement) return null;
    let layer = el.__pbLayer; if (layer && layer.isConnected) return layer;
    layer = document.createElement('div'); layer.className = 'pb-fxlayer'; layer.setAttribute('aria-hidden', 'true'); layer.innerHTML = '<i class="f"></i><i class="t"></i>';
    el.insertAdjacentElement('afterend', layer); el.__pbLayer = layer; return layer;
  }
  function setLayer(layer, vars) {
    const cache = layer.__v || (layer.__v = {});
    for (const k in vars) { const v = String(vars[k]); if (cache[k] !== v) { cache[k] = v; layer.style.setProperty(k, v); } }
  }

  // ── Frame state ────────────────────────────────────────────────────────────────────────────────
  function begin(o) {
    const { c, w, h, u, layout, game, cfg, motion, time, beatMs, phaseOrigin, bands } = o;
    const identity = Ident?.resolve(cfg); if (!identity || cfg.effects === false) return null;
    const t = motion ? time : 0, beat = (t - phaseOrigin) / beatMs, whole = Math.floor(beat), phase = beat - whole;
    const combo = game?.stats?.combo || 0, fever = combo >= 30 ? 1 : combo >= 20 ? 0.75 : combo >= 10 ? 0.45 : combo >= 5 ? 0.18 : 0;
    const pulse = motion ? Math.exp(-phase * 4.6) : 0.4, bar = Math.floor(whole / 4);
    const hb = layout.hudBand || 0, S = { c, w, h, u, hb, L: hb ? { ...layout, bandH: Math.max(18 * u, layout.bandH - hb) } : layout, identity, fx: identity.fx, pal: identity.palette, cfg, game, motion, time, t, beat, whole, phase, pulse, bar, beatInBar: ((whole % 4) + 4) % 4, beatMs, combo, fever, tiny: !!o.tiny, small: !!o.small, q: 2, dens: 1, parts: o.parts, boxSize: o.boxSize || (layout.trackH || 40) * 1.4, travel: o.travel || 2750, full: !!(typeof document !== 'undefined' && document.fullscreenElement), actions: [], hitX: layout.hit, notes: o.notes || [], hits: [], misses: [], combos: [], stages: [], patterns: [], finales: [], shake: [0, 0], punch: 0, flash: 0, tint: 0, bass: 0, bands: bands || null };
    // Ambient props avoid the HUD corners and the scanner gantry: positions are spread over the two free spans of the band.
    S.slots = n => {
      let a = layout.left + 150 * u, b = layout.hit - 80 * u, c2 = layout.hit + 80 * u, d = layout.right - 150 * u;
      if (b - a < 60 || d - c2 < 40) { a = layout.left + 40 * u; b = layout.right - 40 * u; c2 = d = 0; }
      const spans = [[a, b], ...(d > c2 ? [[c2, d]] : [])], total = spans.reduce((q, [x0, x1]) => q + x1 - x0, 0), out = [];
      for (let i = 0; i < n; i++) { let d0 = (i + 0.5) / n * total; for (const [x0, x1] of spans) { if (d0 <= x1 - x0) { out.push(x0 + d0); break; } d0 -= x1 - x0; } }
      return out;
    };
    S.q = adaptQuality(c, !!game && motion); S.dens = S.q >= 2 ? 1 : S.q === 1 ? 0.45 : 0.2;
    // The notes that really sound (melody, bass, drums, chords) with their game time: the scene answers them, not just the pulse.
    S.music = o.music || [];
    S.events = (kind, win = 380) => { const out = []; for (const e of S.music) { const age = time - e.at; if (e.kind === kind && age >= 0 && age < win) out.push({ ...e, age, k: 1 - age / win }); } return out; };
    S.env = (kind, win = 240) => { let v = 0; for (const e of S.music) { const age = time - e.at; if (e.kind === kind && age >= 0 && age < win) v = Math.max(v, Math.pow(1 - age / win, 2) * (e.vel ?? 1)); } return clamp(v); };
    S.drumEnv = (names, win = 200) => { const list = Array.isArray(names) ? names : [names]; let v = 0; for (const e of S.music) { const age = time - e.at; if (e.kind === 'drum' && age >= 0 && age < win && list.some(n => (e.drum || '').startsWith(n))) v = Math.max(v, Math.pow(1 - age / win, 2) * (e.vel ?? 1)); } return clamp(v); };
    // Where the song is: section, how long ago it began and whether the stage already moved on to its second cell.
    const Songs = root.PalmBeatSongs;
    if (Songs && game?.rhythm?.song && Songs.songOf(identity)) {
      const fr = Songs.frameAt(identity, time, game.rhythm), since = fr.beat - Math.floor(fr.bar / 4) * 16;
      S.mood = fr.mood; S.moodE = (Songs.MOODS[fr.mood]?.e ?? 1) / 3; S.cellAge = since * beatMs; S.secondCell = fr.cellIndex > (game.rhythm.cell0 || 0); S.loop = fr.loop;
      S.fever = Math.max(S.fever, S.mood === 'chorus' ? 0.4 : S.mood === 'pre' ? 0.18 : 0);
    }
    S.bass = bands ? clamp(bands.bass ?? 0) : pulse * (S.beatInBar % 2 ? 0.55 : 0.85);
    S.band = i => bands?.bands?.[i % bands.bands.length] ?? clamp(pulse * (0.35 + 0.65 * hash(whole, i)) + 0.12 * hash(i, 3));
    const events = game?.events || [], recent = events.length > 40 ? events.slice(-40) : events;
    for (const e of recent) {
      const age = time - e.at; if (age < 0 || age > 2400) continue;
      if (e.type === 'hit') S.hits.push({ e, age }); else if (e.type === 'miss') S.misses.push({ e, age }); else if (e.type === 'combo') S.combos.push({ e, age }); else if (e.type === 'stage') S.stages.push({ e, age }); else if (e.type === 'pattern') S.patterns.push({ e, age }); else if (e.type === 'goal' || e.type === 'complete') S.finales.push({ e, age });
    }
    if (motion) {
      let sx = 0, sy = 0;
      for (const { e, age } of S.hits) {
        if (age > 300) continue; const perfect = e.grade === 'perfect', amp = (perfect ? 1 : 0.55) * (e.gesture === 'pair' || (e.lanes?.length || 1) > 1 ? 1.35 : 1) * identity.fx.shake, d = Math.pow(1 - clamp(age / 260), 2.2);
        sx += Math.sin(age * 0.13 + e.at) * amp * d * 2.6 * u; sy += Math.cos(age * 0.17 + e.at * 1.3) * amp * d * 2.1 * u;
        S.punch += identity.fx.punch * (perfect ? 1 : 0.5) * Math.pow(1 - clamp(age / 200), 2); S.flash += identity.fx.flash * (perfect ? 1 : 0.55) * Math.pow(1 - clamp(age / 120), 2);
      }
      for (const { age } of S.misses) { if (age > 420) continue; const d = Math.pow(1 - clamp(age / 380), 2); sx += Math.sin(age * 0.085) * d * 4.4 * u * Math.max(0.6, identity.fx.shake); sy += Math.cos(age * 0.11) * d * 3 * u * Math.max(0.6, identity.fx.shake); S.tint = Math.max(S.tint, d); }
      for (const { age } of S.combos) if (age < 420) { const d = Math.pow(1 - clamp(age / 420), 2); S.punch += identity.fx.punch * 1.6 * d; S.flash += identity.fx.flash * 1.3 * d; }
      if (S.mood === 'chorus' && S.cellAge >= 0 && S.cellAge < 560) { const d = Math.pow(1 - S.cellAge / 560, 2); S.punch += identity.fx.punch * 2.6 * d; S.flash += identity.fx.flash * 2.4 * d; }
      else if (S.mood === 'pre') { const ramp = clamp((S.cellAge - beatMs * 8) / (beatMs * 8)); S.flash += identity.fx.flash * 0.35 * ramp * Math.exp(-S.phase * 4); }
      // Slow camera drift in full screen: the foreground floats a hair over the fixed backdrop, which reads as depth.
      if (S.full) { sx += Math.sin(t * 0.0007) * 1.6 * u; sy += Math.cos(t * 0.0006) * 1.1 * u; }
      const cap = 8 * u; S.shake = [Math.max(-cap, Math.min(cap, sx)), Math.max(-cap, Math.min(cap, sy))]; S.punch = Math.min(0.045, S.punch); S.flash = Math.min(0.35, S.flash);
      if (game && identity.fx.action) collectActions(c, S, o.gloveIndicators);
      else if (!game && identity.fx.action) for (const n of S.notes) { const age = time - (n.at - 8); if (age < 0 || age > 950) continue; for (const lane of n.lanes || []) if (lane < lanesOf(S)) S.actions.push({ lane, at: n.at - 8, up: n.at + 90, target: { id: n.id }, held: false, synthetic: true }); }
    }
    return S;
  }
  // Zoom punch lives on the CSS layer so the canvas pixel ratio (and every cached raster) never changes.
  function applyPunch(S) {
    const el = S.c?.canvas; if (!el?.style) return;
    const z = S.motion ? 1 + S.punch : 1, key = z.toFixed(4);
    if (el.__pbPunch === key) return; el.__pbPunch = key;
    el.style.transformOrigin = `${Math.round(S.hitX / S.w * 100)}% 45%`; el.style.transform = z > 1.0004 ? `scale(${key})` : '';
  }

  // ── Ambient layers (behind the machinery, inside the top band and beyond) ───────────────────────
  const AMBIENT = {
    factory(c, S) {
      const { w, u, L, beat, whole, pulse, t, pal } = S, band = L.bandH, n = Math.max(5, Math.floor(w / 150)), chase = whole % n;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * w / n, on = i === chase ? 1 : 0.2 + 0.16 * Math.sin(t * 0.002 + i), cone = band * 0.92, half = w / n * 0.34;
        const g = c.createLinearGradient(x, 6 * u, x, cone); g.addColorStop(0, rgba(pal.accent2, 0.26 * on + 0.05 * S.fever)); g.addColorStop(1, rgba(pal.accent2, 0));
        c.fillStyle = g; poly(c, [[x - 3 * u, 6 * u], [x + 3 * u, 6 * u], [x + half, cone], [x - half, cone]]); c.fill();
        glow(c, x, 7 * u, 14 * u, pal.accent2, 0.5 * on);
      }
      for (const [bx, dir] of [[10 * u, 1], [w - 10 * u, -1]]) {
        const a = t * 0.0045 * dir + (dir > 0 ? 0 : 2), len = w * 0.16;
        c.fillStyle = rgba('#ffb95c', 0.12 + 0.12 * pulse); poly(c, [[bx, 10 * u], [bx + Math.cos(a) * len * dir, 10 * u + Math.abs(Math.sin(a)) * len * 0.5], [bx + Math.cos(a + 0.28) * len * dir, 10 * u + Math.abs(Math.sin(a + 0.28)) * len * 0.5]]); c.fill();
        glow(c, bx, 10 * u, 18 * u, '#ffb95c', 0.5 * (0.5 + 0.5 * Math.sin(a * 2)));
      }
      // data pulse running along the pipe: one hop per beat
      const py = band * 0.55, px = (beat % 8 + 8) % 8 / 8 * w; c.strokeStyle = rgba(pal.accent, 0.1); c.lineWidth = 2 * u; c.beginPath(); c.moveTo(0, py); c.lineTo(w, py); c.stroke(); glow(c, px, py, 22 * u, pal.accent, 0.55); c.restore();
      // steam on every bar downbeat
      const sk = (((beat % 4) + 4) % 4) / 4; if (S.motion && sk < 0.55) for (let i = 0; i < 4; i++) { const r = hash(S.bar, i), k = sk / 0.55; c.fillStyle = rgba('#cfe9f5', 0.16 * (1 - k)); c.beginPath(); c.arc(L.left + 14 * u + (r - 0.5) * 18 * u, L.center - L.beltH * 0.5 - k * 60 * u, (6 + 16 * k) * u, 0, TAU); c.fill(); }
    },
    duo(c, S) {
      const { w, u, L, whole, pulse, t, pal } = S, band = L.bandH, left = whole % 2 === 0;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const [side, col] of [[0, pal.accent], [1, pal.accent2]]) {
        const on = (side === 0) === left ? 1 : 0.28, x = side ? w * 0.84 : w * 0.16, sweep = Math.sin(t * 0.0013 + side * 2) * 0.35, ang = Math.PI / 2 + (side ? -0.32 : 0.32) + sweep * 0.5, len = band * 1.15;
        const g = c.createLinearGradient(x, 0, x + Math.cos(ang) * len, Math.sin(ang) * len); g.addColorStop(0, rgba(col, 0.34 * on * (0.7 + 0.5 * pulse))); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; poly(c, [[x - 4 * u, 0], [x + 4 * u, 0], [x + Math.cos(ang + 0.22) * len, Math.sin(ang + 0.22) * len], [x + Math.cos(ang - 0.22) * len, Math.sin(ang - 0.22) * len]]); c.fill(); glow(c, x, 4 * u, 20 * u, col, 0.55 * on);
      }
      // equalizer fed by the real mix when available
      const bars = Math.max(16, Math.floor(w / 36)), bw = w / bars;
      for (let i = 0; i < bars; i++) {
        const v = S.band(Math.floor(i * 12 / bars)) * (0.55 + 0.45 * Math.sin(i * 0.7 + t * 0.003)), hh = (0.08 + 0.4 * v) * band;
        c.fillStyle = lerpHex(pal.accent, pal.accent2, i / bars).replace('rgb', 'rgba').replace(')', ',0.28)'); c.fillRect(i * bw + bw * 0.18, band - hh, bw * 0.64, hh);
      }
      c.restore();
    },
    city(c, S) {
      const { w, u, L, whole, pulse, t, pal } = S, band = L.bandH;
      // searchlight
      c.save(); c.globalCompositeOperation = 'lighter'; const sx = w * (0.5 + 0.46 * Math.sin(t * 0.00055)), g = c.createLinearGradient(w * 0.5, band, sx, 0); g.addColorStop(0, rgba('#9fd3ff', 0.0)); g.addColorStop(1, rgba('#9fd3ff', 0.14));
      c.fillStyle = g; poly(c, [[w * 0.5 - 12 * u, band], [w * 0.5 + 12 * u, band], [sx + 46 * u, 0], [sx - 46 * u, 0]]); c.fill();
      // neon sign pulsing on the beat
      const nx = S.slots(3)[0], ny = band * 0.34, flick = hash(whole, 9) > 0.93 ? 0.35 : 1; glow(c, nx, ny, 70 * u, pal.accent, (0.16 + 0.24 * pulse) * flick);
      c.restore(); label(c, 'SPIDER·BEAT', nx, ny, { size: 11 * u, family: 'comic', fill: rgba('#ffd7da', (0.5 + 0.5 * pulse) * flick), stroke: rgba(pal.accent, 0.8 * flick), lw: 2 * u });
      // swaying webs between rooftops, beat-synced
      c.save(); c.strokeStyle = 'rgba(235,245,255,.28)'; c.lineWidth = Math.max(1, 1.1 * u);
      for (let i = 0; i < 4; i++) {
        const x0 = w * (0.08 + i * 0.26), x1 = x0 + w * 0.24, sag = (14 + 8 * Math.sin(t * 0.002 + i) + 12 * pulse) * u; c.beginPath(); c.moveTo(x0, band * 0.12 + i % 2 * 8 * u); c.quadraticCurveTo((x0 + x1) / 2, band * 0.12 + sag * 2, x1, band * 0.12 + (i + 1) % 2 * 8 * u); c.stroke();
        const dk = ((t * 0.0004 + i * 0.37) % 1), dx = mix(x0, x1, dk), dy = band * 0.12 + sag * 2 * 0.5 * (1 - Math.pow(2 * dk - 1, 2)) * 1 + 0; c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(dx, dy + 2 * u, 1.6 * u, 0, TAU); c.fill();
      }
      // rain
      c.strokeStyle = 'rgba(170,200,255,.16)'; c.lineWidth = 1; c.beginPath();
      for (let i = 0, nr = Math.round(46 * S.dens); i < nr; i++) { const x = ((hash(i, 1) * w + t * 0.12) % (w + 40)) - 20, y = ((hash(i, 2) * band * 1.25 + t * 0.55 * (0.7 + hash(i, 3))) % (band * 1.25)); c.moveTo(x, y); c.lineTo(x - 5 * u, y + 13 * u); }
      c.stroke(); c.restore();
    },
    world(c, S) {
      const { w, u, L, whole, beat, pulse, t, pal } = S, band = L.bandH;
      // parallax clouds
      for (let i = 0; i < 6; i++) { const sp = 0.012 + (i % 3) * 0.008, x = (((hash(i, 4) * w - t * sp) % (w + 120 * u)) + w + 120 * u) % (w + 120 * u) - 60 * u, y = band * (0.18 + 0.5 * hash(i, 5)), r = (10 + hash(i, 6) * 9) * u; c.fillStyle = `rgba(255,255,255,${0.12 + 0.05 * (i % 3)})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.arc(x + r * 0.95, y - r * 0.25, r * 1.2, 0, TAU); c.arc(x + r * 1.95, y, r * 0.9, 0, TAU); c.fill(); }
      // question blocks bump on the beat and drop a coin
      const nb = Math.max(3, Math.min(6, Math.floor(w / 230))), hot = whole % nb, xs = S.slots(nb);
      for (let i = 0; i < nb; i++) {
        const x = xs[i], base = band * 0.44, bump = i === hot ? Math.sin(Math.min(1, S.phase * 3) * Math.PI) * 9 * u : 0, s = 13 * u;
        c.fillStyle = '#e8a82c'; c.fillRect(x - s, base - s - bump, s * 2, s * 2); c.fillStyle = '#ffd45c'; c.fillRect(x - s + 2, base - s - bump + 2, s * 2 - 4, s * 2 - 4); c.fillStyle = '#9a5a10'; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.fillRect(x + dx * (s - 5 * u) - 1.2 * u, base - bump + dy * (s - 5 * u) - 1.2 * u, 2.4 * u, 2.4 * u);
        label(c, '?', x, base - bump, { size: 15 * u, family: 'pixel', fill: '#fff6c8', stroke: '#9a5a10', lw: 2.5 * u });
        if (i === hot && S.phase < 0.6) { const k = S.phase / 0.6; shape(c, 'coin', x, base - s - bump - Math.sin(k * Math.PI) * 26 * u, 6.5 * u, 0, '#ffd34a', 1 - k * 0.6, k * 16); c.globalAlpha = 1; }
      }
      // beat-bouncing hills silhouette
      c.fillStyle = 'rgba(40,150,72,.2)'; for (let i = 0; i < 5; i++) { const x = (i + 0.5) * w / 4.5, r = (60 + 16 * (i % 2)) * u; c.beginPath(); c.arc(x, band + 8 * u - pulse * 3 * u, r, Math.PI, TAU); c.fill(); }
      // sparkle stars
      for (let i = 0; i < 10; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 0.004 + i * 2.3); shape(c, 'star', hash(i, 7) * w, hash(i, 8) * band * 0.5, 2.4 * u * tw, 0, '#fff7c2', 0.5 * tw); c.globalAlpha = 1; }
    },
    fiesta(c, S) {
      const { w, u, L, whole, beat, pulse, t } = S, band = L.bandH, cols = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff', '#ff9248'];
      // papel picado: two strings of flags waving as a travelling wave locked to the beat (one batched path per colour)
      for (let row = 0; row < 2; row++) {
        const y0 = (row ? 0.3 : 0.07) * band, n = Math.max(8, Math.floor(w / (40 * u))), fw = 15 * u;
        c.strokeStyle = 'rgba(255,232,168,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y0); c.quadraticCurveTo(w / 2, y0 + 12 * u, w, y0); c.stroke();
        c.globalAlpha = row ? 0.36 : 0.52;
        for (let ci = 0; ci < 5; ci++) {
          c.fillStyle = cols[ci]; c.beginPath();
          for (let i = 0; i < n; i++) { if ((i + row * 2) % 5 !== ci) continue; const x = (i + 0.5) * w / n, wave = Math.sin(beat * Math.PI + i * 0.55); c.rect(x - fw / 2 + wave * 1.6 * u, y0 + 24 * u * (x / w) * (1 - x / w), fw, (15 + 5 * wave * (0.6 + 0.6 * pulse)) * u); }
          c.fill();
        }
        c.globalAlpha = 1;
      }
      // bulbs chasing in three colours
      c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < Math.floor(w / (44 * u)); i++) { const x = 20 * u + i * 44 * u, on = (i + whole) % 3 === 0 ? 1 : 0.28; glow(c, x, band * 0.5 + Math.sin(x * 0.04) * 4 * u, 13 * u, cols[(i + whole) % 5], 0.6 * on + 0.1); } c.restore();
      // slow confetti, denser with the combo
      for (let i = 0, nc = Math.round((14 + Math.floor(S.fever * 16)) * S.dens); i < nc; i++) { const x = (hash(i, 1) * w + Math.sin(t * 0.001 + i) * 14 * u + w) % w, y = ((hash(i, 2) * band * 1.2 + t * 0.03 * (0.5 + hash(i, 3))) % (band * 1.2)); shape(c, 'rect', x, y, 2.4 * u, t * 0.004 + i, cols[i % 5], 0.7, i); } c.globalAlpha = 1;
      // hanging piñata that rocks with the beat
      const px = S.slots(6)[0], py = band * 0.55, rock = Math.sin(beat * Math.PI) * 0.35; c.save(); c.translate(px, 0); c.rotate(rock * 0.4); c.strokeStyle = 'rgba(255,232,168,.5)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, py - 13 * u); c.stroke(); c.translate(0, py); c.rotate(rock);
      for (let i = 0; i < 5; i++) { c.fillStyle = cols[i]; c.beginPath(); c.moveTo(0, 0); const a0 = -Math.PI / 2 + (i - 0.5) * TAU / 5, a1 = a0 + TAU / 5; c.arc(0, 0, 14 * u, a0, a1); c.closePath(); c.fill(); } c.restore();
    },
    snow(c, S) {
      const { w, u, L, whole, beat, pulse, t, pal } = S, band = L.bandH;
      // aurora ribbons breathing with the bass
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let r = 0; r < 3; r++) { const col = ['#40f0b4', '#56e8dc', '#8a96ff'][r]; c.fillStyle = rgba(col, 0.045 + 0.08 * S.bass); c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= w; x += w / 20) c.lineTo(x, band * (0.28 + 0.1 * r) + Math.sin(x * 0.006 + t * 0.0007 * (r + 1) + r * 2) * band * 0.16); c.lineTo(w, 0); c.closePath(); c.fill(); }
      // garland lights, chase locked to the beat
      for (let i = 0; i < Math.floor(w / (34 * u)); i++) { const x = 16 * u + i * 34 * u, y = band * 0.08 + Math.sin(i * 0.9) * 5 * u + (Math.sin(x / w * Math.PI) * 11 * u), on = (i + whole) % 4 === 0 ? 1 : 0.3, col = ['#ff425a', '#ffd45c', '#58e0a0', '#9ee8ff'][i % 4]; glow(c, x, y, 11 * u, col, 0.55 * on + 0.08); }
      c.restore();
      c.strokeStyle = 'rgba(120,180,150,.35)'; c.lineWidth = 1.2 * u; c.beginPath(); c.moveTo(0, band * 0.04); for (let x = 0; x <= w; x += w / 40) c.lineTo(x, band * 0.08 + Math.sin(x / w * Math.PI) * 11 * u); c.stroke();
      // three-layer snowfall (one batched path per layer), gusts on downbeats
      const gust = S.phase < 0.35 && S.beatInBar === 0 ? 1 : 0;
      for (let layer = 0; layer < 3; layer++) {
        c.fillStyle = `rgba(255,255,255,${0.35 + layer * 0.2})`; c.beginPath(); const sz = (1.4 + layer * 1.1) * u;
        for (let i = 0, nf = Math.round(18 * S.dens); i < nf; i++) { const sp = 0.018 + layer * 0.016, x = (hash(i, layer * 9 + 1) * w + Math.sin(t * 0.0011 + i) * (10 + layer * 6) * u + t * 0.01 * layer * (1 + gust)) % w, y = (hash(i, layer * 9 + 2) * band * 1.4 + t * sp * u) % (band * 1.4); c.rect((x + w) % w, y, sz, sz); }
        c.fill();
      }
      // reindeer sleigh crossing every sixteen bars (more often when hot)
      const lap = S.fever > 0.4 ? 8 : 16, p = ((beat / 4) % lap) / lap; if (p < 0.34) { const k = p / 0.34, sx = mix(-60 * u, w + 60 * u, k), sy = band * 0.3 + Math.sin(k * 9) * 5 * u; c.fillStyle = 'rgba(255,66,90,.75)'; poly(c, [[sx, sy], [sx + 26 * u, sy], [sx + 22 * u, sy + 9 * u], [sx + 2 * u, sy + 9 * u]]); c.fill(); c.fillStyle = 'rgba(255,212,92,.8)'; c.fillRect(sx - 3 * u, sy + 9 * u, 32 * u, 1.6 * u); c.fillStyle = 'rgba(210,160,110,.7)'; for (let d = 1; d <= 2; d++) c.fillRect(sx - 20 * u * d, sy + 1 * u, 10 * u, 5 * u); glow(c, sx - 56 * u, sy + 4 * u, 28 * u, '#ffd45c', 0.2); }
    },
    dojo(c, S) {
      const { w, u, L, whole, beat, pulse, t, pal } = S, band = L.bandH;
      // lanterns: pendulum of two beats, glow breathing with the bass
      const lx0 = S.slots(5);
      for (let i = 0; i < 5; i++) {
        const x = lx0[i], len = band * (0.3 + 0.1 * (i % 2)), a = Math.sin(beat * Math.PI / 2 + i) * 0.1, lx = x + Math.sin(a) * len, ly = Math.cos(a) * len;
        c.strokeStyle = 'rgba(90,50,24,.8)'; c.lineWidth = 1.4 * u; c.beginPath(); c.moveTo(x, 0); c.lineTo(lx, ly); c.stroke();
        c.save(); c.globalCompositeOperation = 'lighter'; glow(c, lx, ly + 10 * u, 34 * u, '#ff8a3c', 0.3 + 0.35 * S.bass); c.restore();
        c.fillStyle = '#c4422a'; c.beginPath(); c.ellipse(lx, ly + 12 * u, 9 * u, 12 * u, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,214,140,.6)'; c.beginPath(); c.ellipse(lx, ly + 12 * u, 5 * u, 9 * u, 0, 0, TAU); c.fill(); c.fillStyle = '#2a1a10'; c.fillRect(lx - 5 * u, ly + 1 * u, 10 * u, 2 * u); c.fillRect(lx - 5 * u, ly + 22 * u, 10 * u, 2 * u);
      }
      // taiko drums at both ends: skin ripples on every beat, bigger on the downbeat
      for (const dx of [w * 0.035, w * 0.965]) {
        const dy = band * 0.74, r = 22 * u; c.fillStyle = '#5a2e18'; c.beginPath(); c.ellipse(dx, dy, r * 0.75, r, 0, 0, TAU); c.fill(); c.fillStyle = '#d9b67f'; c.beginPath(); c.ellipse(dx, dy, r * 0.6, r * 0.82, 0, 0, TAU); c.fill();
        c.save(); c.globalCompositeOperation = 'lighter'; glow(c, dx, dy, r * 1.8, '#ffb05a', 0.55 * S.pulse * (S.beatInBar === 0 ? 1.3 : 0.7)); ring(c, dx, dy, S.phase * S.beatMs, 340, r * 0.2, r * 1.1, 2 * u, '#ffe2a8', 1.3, 0.8); c.restore();
      }
      // embers rising (one batched path)
      c.fillStyle = 'rgba(255,168,72,.32)'; c.beginPath();
      for (let i = 0, ne = Math.round(22 * S.dens); i < ne; i++) { const x = (hash(i, 1) * w + Math.sin(t * 0.0012 + i * 1.7) * 18 * u + w) % w, y = band * 1.1 - ((hash(i, 2) * band * 1.1 + t * 0.025 * (0.5 + hash(i, 3))) % (band * 1.1)), z = (1 + hash(i, 6) * 1.8) * u; c.rect(x, y, z * 1.6, z * 1.6); }
      c.fill();
      // ink brush swipe on each bar downbeat
      if (S.beatInBar === 0 && S.phase < 0.5) { const k = easeOut(S.phase / 0.5); c.save(); c.globalAlpha = (1 - S.phase / 0.5) * 0.38; c.fillStyle = '#120a06'; poly(c, [[w * 0.12, band * 0.2], [w * (0.12 + 0.76 * k), band * 0.1], [w * (0.12 + 0.76 * k), band * 0.26], [w * 0.12, band * 0.3]]); c.fill(); c.restore(); }
    },
    dream(c, S) {
      const { w, u, L, whole, beat, pulse, t, pal } = S, band = L.bandH;
      // pulsing rainbow arc
      const cols = ['#ff9ec8', '#ffd09e', '#fff3a0', '#a6f0c2', '#a0e0ff', '#c8aaff'];
      cols.forEach((col, i) => { c.strokeStyle = rgba(col, 0.1 + 0.12 * S.bass); c.lineWidth = 5 * u; c.beginPath(); c.arc(w * 0.5, band * 1.55, band * (1.15 - i * 0.055), Math.PI * 1.1, Math.PI * 1.9); c.stroke(); });
      // squishy clouds with faces: squash & stretch on the beat
      for (let i = 0; i < 4; i++) {
        const x = S.slots(4)[i] + Math.sin(t * 0.0004 + i) * 10 * u, y = band * (0.4 + 0.12 * (i % 2)), sq = 1 + pulse * 0.12 * (i % 2 ? -1 : 1), r = 16 * u;
        c.save(); c.translate(x, y); c.scale(1 / sq, sq); c.fillStyle = 'rgba(255,240,250,.22)'; c.beginPath(); c.arc(-r * 0.9, 2 * u, r * 0.8, 0, TAU); c.arc(0, -r * 0.2, r * 1.1, 0, TAU); c.arc(r * 0.95, 2 * u, r * 0.85, 0, TAU); c.fill();
        const blink = ((t * 0.001 + i * 1.7) % 4) < 0.12; c.fillStyle = 'rgba(70,40,90,.55)'; if (blink) c.fillRect(-7 * u, 0, 4 * u, 1.2 * u), c.fillRect(3 * u, 0, 4 * u, 1.2 * u); else { c.beginPath(); c.arc(-5 * u, 0, 1.6 * u, 0, TAU); c.arc(5 * u, 0, 1.6 * u, 0, TAU); c.fill(); }
        c.fillStyle = 'rgba(255,130,170,.4)'; c.beginPath(); c.arc(-9 * u, 3 * u, 2.4 * u, 0, TAU); c.arc(9 * u, 3 * u, 2.4 * u, 0, TAU); c.fill(); c.restore();
      }
      // hearts, stars and bubbles drifting up
      for (let i = 0, nh = Math.round(22 * S.dens); i < nh; i++) { const k = ((hash(i, 1) + t * 0.00004 * (0.6 + hash(i, 2))) % 1), x = hash(i, 3) * w + Math.sin(t * 0.0015 + i) * 12 * u, y = band * 1.1 * (1 - k), kind = i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'star' : 'dot', col = ['#ff9ec8', '#fff3a0', '#b8e8ff'][i % 3], s = (3 + 2 * hash(i, 4)) * u * (1 + pulse * 0.25); shape(c, kind, x, y, kind === 'dot' ? s * 0.8 : s, t * 0.001 + i, col, 0.4 * Math.sin(k * Math.PI)); } c.globalAlpha = 1;
    },
  };

  // ── Reactions to the real notes (7.16) ──────────────────────────────────────────────────────────────────
  // Pitch -> x across the free band, keeping clear of the scanner gantry.
  const xOfPitch = (S, pitch) => { const { L, u } = S, lo = L.left + 100 * u, hi = L.right - 100 * u; let x = lo + clamp((pitch - 52) / 40) * (hi - lo); if (Math.abs(x - L.hit) < 70 * u) x += (x < L.hit ? -1 : 1) * 70 * u; return x; };
  const reactFault = new WeakSet();
  const REACT = {
    factory(c, S) {
      const { u, L, pal } = S, band = L.bandH; c.save(); c.globalCompositeOperation = 'lighter';
      for (const ev of S.events('melody', 480)) { const x = xOfPitch(S, ev.pitch); glow(c, x, band * 0.55, 20 * u, pal.accent, 0.7 * ev.k * ev.k); c.fillStyle = rgba('#fff', 0.8 * ev.k); c.fillRect(x - 2 * u, band * 0.55 - 2 * u, 4 * u, 4 * u); }
      const hat = S.drumEnv(['hihat', 'open-hat', 'tick'], 120); if (hat > 0.05) for (let i = 0; i < 6; i++) glow(c, (i + 0.5) * S.w / 6, 8 * u, 16 * u, pal.accent2, 0.35 * hat * hash(S.whole, i));
      const kick = S.drumEnv('kick', 180); if (kick > 0.05) { c.fillStyle = rgba(pal.accent, 0.12 * kick); c.fillRect(0, band * 0.5, S.w, band * 0.12); }
      c.restore();
    },
    duo(c, S) {
      const { u, L, w, pal } = S, band = L.bandH; c.save(); c.globalCompositeOperation = 'lighter';
      const sn = S.drumEnv(['snare', 'clap'], 220), kk = S.drumEnv('kick', 220); glow(c, w * 0.16, 6 * u, 70 * u, pal.accent, 0.6 * sn); glow(c, w * 0.84, 6 * u, 70 * u, pal.accent2, 0.6 * kk);
      for (const ev of S.events('melody', 420)) { const x = xOfPitch(S, ev.pitch), hh = band * (0.3 + 0.5 * ev.k) * ev.vel; const g = c.createLinearGradient(0, band, 0, band - hh); g.addColorStop(0, rgba(ev.lane >= 2 ? pal.accent2 : pal.accent, 0.4 * ev.k)); g.addColorStop(1, rgba(pal.accent, 0)); c.fillStyle = g; c.fillRect(x - 5 * u, band - hh, 10 * u, hh); }
      c.restore();
    },
    city(c, S) {
      const { u, L, w, pal, t } = S, band = L.bandH; c.save(); c.globalCompositeOperation = 'lighter';
      // a lit window per melody note, higher notes higher up and further along the skyline
      for (const ev of S.events('melody', 560)) { const x = xOfPitch(S, ev.pitch), y = band * (0.78 - 0.5 * clamp((ev.pitch - 55) / 35)), k = ev.k * ev.k; glow(c, x, y, 34 * u, ev.lane >= 2 ? pal.accent2 : '#ffe9a8', 0.55 * k); c.fillStyle = rgba('#fff3c4', 0.85 * k); c.fillRect(x - 4 * u, y - 5 * u, 8 * u, 10 * u); }
      // the bass makes the webs ring
      const bass = S.env('bass', 300); if (bass > 0.03) { c.strokeStyle = rgba('#e9f4ff', 0.5 * bass); c.lineWidth = Math.max(1, 1.2 * u); for (let i = 0; i < 4; i++) { const x0 = w * (0.08 + i * 0.26), x1 = x0 + w * 0.24; c.beginPath(); for (let k = 0; k <= 16; k++) { const f = k / 16, y = band * 0.12 + Math.sin(f * Math.PI) * (16 + 22 * bass * Math.sin(f * 9 + t * 0.04)) * u; if (k) c.lineTo(x0 + (x1 - x0) * f, y); else c.moveTo(x0, y); } c.stroke(); } }
      const sn = S.drumEnv('snare', 160); if (sn > 0.05) { c.fillStyle = rgba('#9fd3ff', 0.16 * sn); poly(c, [[S.hitX - 10 * u, band], [S.hitX + 10 * u, band], [S.hitX + 90 * u, 0], [S.hitX - 90 * u, 0]]); c.fill(); }
      c.restore();
    },
    world(c, S) {
      const { u, L, pal } = S, band = L.bandH; const nb = Math.max(3, Math.min(6, Math.floor(S.w / 230))), xs = S.slots(nb);
      for (const ev of S.events('melody', 420)) { const i = Math.min(nb - 1, Math.floor(clamp((ev.pitch - 55) / 35) * nb)), x = xs[i], k = ev.k, bump = Math.sin(clamp(1 - k) * Math.PI) * 11 * u; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, band * 0.44 - bump, 26 * u, '#ffd45c', 0.55 * k); c.restore(); shape(c, 'coin', x, band * 0.44 - 18 * u - (1 - k) * 36 * u, 6 * u, 0, '#ffd34a', k, (1 - k) * 18); c.globalAlpha = 1; }
      for (const ev of S.events('arp', 300)) shape(c, 'star', xOfPitch(S, ev.pitch), band * (0.18 + 0.25 * hash(ev.at, 2)), 4 * u * ev.k, 0, '#fff7c2', ev.k * 0.9, ev.k * 3); c.globalAlpha = 1;
      const kick = S.drumEnv('kick', 200); if (kick > 0.05) { c.fillStyle = `rgba(255,255,255,${0.1 * kick})`; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(S.w * (0.15 + i * 0.25), band * 0.3, (30 + 8 * kick) * u, (12 - 3 * kick) * u, 0, 0, TAU); c.fill(); } }
    },
    fiesta(c, S) {
      const { u, L, w, pal } = S, band = L.bandH, cols = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff', '#ff9248'];
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const ev of S.events('melody', 420)) { const x = xOfPitch(S, ev.pitch); glow(c, x, band * 0.5, 26 * u, cols[(ev.lane || 0) % 5], 0.6 * ev.k * ev.k); }
      const perc = S.drumEnv(['guiro', 'conga', 'cowbell', 'clave'], 160); if (perc > 0.05) for (let i = 0; i < 6; i++) glow(c, w * (0.1 + i * 0.16), band * 0.12, 20 * u, cols[i % 5], 0.35 * perc);
      c.restore();
      const cym = S.drumEnv(['splash', 'crash'], 420); if (cym > 0.05) for (let i = 0; i < 18; i++) { const a = hash(S.bar, i) * TAU, r = (1 - cym) * (30 + hash(S.bar, i + 9) * 90) * u; shape(c, 'rect', w * 0.5 + Math.cos(a) * r, band * 0.5 + Math.sin(a) * r * 0.6 + (1 - cym) * 24 * u, 2.6 * u, a * 3 + S.t * 0.01, cols[i % 5], cym); } c.globalAlpha = 1;
    },
    snow(c, S) {
      const { u, L, w, pal } = S, band = L.bandH; c.save(); c.globalCompositeOperation = 'lighter';
      for (const ev of S.events('melody', 520)) { const x = xOfPitch(S, ev.pitch), y = band * 0.1 + Math.sin(x / w * Math.PI) * 11 * u + 4 * u; glow(c, x, y, 26 * u, ['#ff425a', '#ffd45c', '#58e0a0', '#9ee8ff'][(ev.lane || 0) % 4], 0.8 * ev.k * ev.k); }
      for (const ev of S.events('arp', 360)) { const x = xOfPitch(S, ev.pitch), y = band * (0.18 + 0.3 * hash(ev.at, 4)); glow(c, x, y, 10 * u, '#ffffff', 0.7 * ev.k); }
      c.restore();
      const chug = S.drumEnv(['kick', 'tom'], 260); if (chug > 0.05) { c.fillStyle = `rgba(235,244,250,${0.18 * chug})`; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(L.left + 18 * u + i * 9 * u, L.center - L.beltH * 0.5 - (1 - chug) * 38 * u - i * 6 * u, (6 + (1 - chug) * 12) * u, 0, TAU); c.fill(); } }
    },
    dojo(c, S) {
      const { u, L, w, pal } = S, band = L.bandH, xs = S.slots(5); c.save(); c.globalCompositeOperation = 'lighter';
      const taiko = S.drumEnv(['kick', 'tom'], 260); if (taiko > 0.03) for (const x of xs) glow(c, x, band * 0.42, 46 * u, '#ff8a3c', 0.5 * taiko);
      for (const ev of S.events('melody', 460)) { const x = xOfPitch(S, ev.pitch); glow(c, x, band * 0.3, 18 * u, '#ffe2a8', 0.65 * ev.k * ev.k); ring(c, x, band * 0.3, (1 - ev.k) * 460, 460, 4 * u, 36 * u, 1.6 * u, '#ffd9a0', 0.5, 0.6); }
      const gong = S.drumEnv(['crash', 'gong'], 700); if (gong > 0.03) ring(c, w * 0.5, band * 0.5, (1 - gong) * 700, 700, 10 * u, band * 0.9, 3 * u, '#ffcf8a', 0.7, 0.7 * gong);
      c.restore();
      const sn = S.drumEnv(['snare', 'woodblock'], 200); if (sn > 0.08) { c.save(); c.globalAlpha = 0.5 * sn; c.fillStyle = '#120a06'; const y0 = band * (0.2 + 0.5 * hash(S.whole, 7)); poly(c, [[w * 0.2, y0], [w * 0.8, y0 - 6 * u], [w * 0.8, y0 + 3 * u], [w * 0.2, y0 + 8 * u]]); c.fill(); c.restore(); }
    },
    dream(c, S) {
      const { u, L, w, pal } = S, band = L.bandH, cols = ['#ff9ec8', '#fff3a0', '#b8e8ff', '#c8aaff'];
      for (const ev of S.events('melody', 640)) { const x = xOfPitch(S, ev.pitch) + Math.sin(ev.age * 0.01) * 6 * u, y = band * 0.95 - (1 - ev.k) * band * 0.8; shape(c, (ev.lane || 0) % 2 ? 'star' : 'heart', x, y, (5 + 3 * ev.k) * u, ev.age * 0.003, cols[(ev.lane || 0) % 4], 0.85 * Math.sin(clamp(ev.k) * Math.PI)); } c.globalAlpha = 1;
      const bell = S.events('arp', 300); for (const ev of bell) shape(c, 'star', xOfPitch(S, ev.pitch), band * (0.2 + 0.3 * hash(ev.at, 3)), 3 * u * ev.k, ev.age * 0.004, '#ffffff', ev.k); c.globalAlpha = 1;
    },
  };
  // The drop: a themed burst across the scene when a chorus begins.
  function dropBurst(c, S) {
    if (S.mood !== 'chorus' || !S.motion || S.cellAge < 0 || S.cellAge > 900) return;
    const { w, u, L } = S; for (let i = 0; i < 5; i++) { const a = S.cellAge - i * 60; if (a < 0 || a > 800) continue; hitBurst(c, S, { at: S.time - a, grade: 'perfect', lanes: [i % 2], gesture: 'clap' }, a, { lanes: [i % 2], y: S.hb + L.bandH * (0.42 + 0.1 * (i % 3)), x: w * (0.2 + 0.15 * i), combined: false }); }
  }

  // ── Themed bursts at the detector ──────────────────────────────────────────────────────────────
  function hitBurst(c, S, e, age, part) {
    const { u, identity } = S, perfect = e.grade === 'perfect', pair = part.combined, kind = identity.fx.burst, x = part.x ?? S.hitX, y = part.y;
    const col = part.lanes.map(i => S.cfg.impactColors?.[i] || S.cfg.colors[i]), c0 = col[0], big = (perfect ? 1 : 0.7) * (pair ? 1.3 : 1) * (0.5 + 0.5 * S.dens), seed = (e.at | 0) * 3 + part.lanes[0];
    c.save();
    if (kind === 'sparks') {
      particles(c, x, y, age, { n: Math.round(16 * big), seed, life: 700, speed: 420, spread: TAU, grav: 520, size: 1.6, shape: 'spark', colors: ['#fff1c8', '#ffb95c', c0], u });
      ring(c, x, y, age, 360, 6 * u, 70 * u * big, 2.4 * u, S.pal.accent, 0.5);
      if (perfect && age < 160) { c.strokeStyle = rgba('#ffffff', 1 - age / 160); c.lineWidth = 1.6 * u; for (let b = 0; b < 3; b++) { c.beginPath(); c.moveTo(x, y); let px = x, py = y; for (let s = 1; s <= 4; s++) { const a = hash(seed, b) * TAU; px += Math.cos(a) * 12 * u; py += Math.sin(a) * 9 * u + (s % 2 ? 4 : -4) * u; c.lineTo(px, py); } c.stroke(); } }
      for (let i = 0; i < 3; i++) { const k = clamp((age - 80) / 520); if (k > 0 && k < 1) { c.fillStyle = rgba('#d4e8f2', 0.2 * (1 - k)); c.beginPath(); c.arc(x + (i - 1) * 10 * u, y - 8 * u - k * 38 * u, (6 + 12 * k) * u, 0, TAU); c.fill(); } }
    } else if (kind === 'duo') {
      const player = part.lanes[0] < 2 ? 0 : 1, pc = player ? S.pal.accent2 : S.pal.accent;
      particles(c, x, y, age, { n: Math.round(18 * big), seed, life: 700, speed: 380, spread: Math.PI * 1.1, dir: -Math.PI / 2, grav: 420, size: 1.7, shape: 'spark', colors: [pc, '#ffffff', c0], u });
      ring(c, x, y, age, 380, 6 * u, 74 * u * big, 2.4 * u, pc, 0.5); ring(c, x, y, age, 520, 4 * u, 110 * u * big, 1.4 * u, c0, 0.5, 0.7);
      if (pair || part.lanes.length > 1) rays(c, x, y, age, 420, 14, 10 * u, 90 * u, '#ffffff', 1.6 * u, seed, 0.6);
    } else if (kind === 'web') {
      const k = clamp(age / 520);
      c.strokeStyle = rgba('#f4f9ff', 0.85 * (1 - k)); c.lineWidth = Math.max(0.8, 1.6 * u * (1 - k * 0.5));
      for (let r = 1; r <= 2; r++) { const rad = (22 + 34 * easeOut(k)) * u * big * (r / 2); c.beginPath(); for (let s = 0; s <= 8; s++) { const a = s * Math.PI / 4; s ? c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad * 0.6) : c.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad * 0.6); } c.stroke(); }
      c.beginPath(); for (let s = 0; s < 8; s++) { const a = s * Math.PI / 4, rad = (24 + 40 * easeOut(k)) * u * big; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad * 0.6); } c.stroke();
      if (age < 150) { c.strokeStyle = rgba('#ffffff', 1 - age / 150); c.lineWidth = 2 * u; c.beginPath(); c.moveTo(x, y - S.L.center * 0.0 - (S.L.center - S.L.beltH / 2 - 10 * u)); c.quadraticCurveTo(x + 8 * u, y - (S.L.center - S.L.beltH / 2) * 0.4, x, y); c.stroke(); }
      if (age < 220) { const kk = age / 220, R = (30 + 26 * easeOut(kk)) * u * big; c.globalAlpha = (1 - kk) * 0.8; c.fillStyle = perfect ? S.pal.accent : S.pal.accent2; star(c, x, y, R, 9, 0.52, 0.3); c.fill(); c.globalAlpha = 1; }
      rays(c, x, y, age, 360, 12, 14 * u, 96 * u, '#ffffff', 1.4 * u, seed, 0.6);
    } else if (kind === 'coins') {
      particles(c, x, y, age, { n: Math.round(9 * big), seed, life: 900, speed: 300, spread: Math.PI * 0.9, dir: -Math.PI / 2, grav: 900, drag: 1.2, size: 5.2, shape: 'coin', colors: ['#ffd34a'], floor: 34, u });
      particles(c, x, y, age, { n: 10, seed: seed + 1, life: 600, speed: 260, spread: TAU, grav: 200, size: 2.6, shape: 'star', colors: ['#fff7c2', '#ffffff', c0], spin: 3, u });
      ring(c, x, y, age, 320, 8 * u, 64 * u * big, 2.2 * u, '#fff3a8', 0.5);
      if (age < 260) { const bump = Math.sin(clamp(age / 260) * Math.PI) * 9 * u, s = 12 * u; c.globalAlpha = 1 - age / 260 * 0.6; c.fillStyle = '#e8a82c'; c.fillRect(x - s, y - 60 * u - s - bump, s * 2, s * 2); c.fillStyle = '#ffd45c'; c.fillRect(x - s + 2, y - 60 * u - s - bump + 2, s * 2 - 4, s * 2 - 4); c.globalAlpha = 1; label(c, '?', x, y - 60 * u - bump, { size: 14 * u, family: 'pixel', fill: '#fff6c8', stroke: '#9a5a10', lw: 2.4 * u, alpha: 1 - age / 260 * 0.6 }); }
    } else if (kind === 'candy') {
      const cols = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff', '#ff9248', '#ff8fe0'];
      particles(c, x, y, age, { n: Math.round(26 * big), seed, life: 1000, speed: 360, spread: Math.PI * 1.2, dir: -Math.PI / 2, grav: 760, drag: 1.4, size: 3.2, shape: 'rect', colors: cols, spin: 5, floor: 38, u });
      particles(c, x, y, age, { n: Math.round(7 * big), seed: seed + 5, life: 1000, speed: 300, spread: Math.PI * 1.1, dir: -Math.PI / 2, grav: 760, drag: 1.4, size: 3.4, shape: 'candy', colors: cols, spin: 4, floor: 38, u });
      ring(c, x, y, age, 380, 6 * u, 78 * u * big, 2.6 * u, cols[(seed >>> 0) % 6], 0.5); if (perfect) particles(c, x, y, age, { n: 8, seed: seed + 9, life: 640, speed: 240, spread: TAU, grav: 0, size: 3, shape: 'star5', colors: ['#fff6b0', '#ffffff'], spin: 4, u });
    } else if (kind === 'snow') {
      particles(c, x, y, age, { n: Math.round(14 * big), seed, life: 1100, speed: 260, spread: Math.PI * 1.3, dir: -Math.PI / 2, grav: 160, drag: 1.8, size: 4.2, shape: 'snow', colors: ['#ffffff', '#cfeeff', '#ffd45c'], spin: 3, u });
      particles(c, x, y, age, { n: 8, seed: seed + 3, life: 700, speed: 220, spread: TAU, grav: 0, size: 2.4, shape: 'star', colors: ['#fff7c2', '#ffffff'], spin: 4, u });
      ring(c, x, y, age, 460, 6 * u, 84 * u * big, 2 * u, '#d8f4ff', 0.5); ring(c, x, y, age, 620, 4 * u, 118 * u * big, 1.2 * u, '#ffd45c', 0.5, 0.7);
      if (perfect && age < 520) { const k = age / 520; c.strokeStyle = rgba(['#ff425a', '#58e0a0'][seed % 2], 0.7 * (1 - k)); c.lineWidth = 3 * u; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sg * 30 * u * k, y - 40 * u * k, x + sg * 56 * u * k, y - 16 * u * k + 22 * u * k * k); c.stroke(); } }
    } else if (kind === 'impact') {
      const k = clamp(age / 560);
      ring(c, x, y, age, 480, 8 * u, 112 * u * big, 3.6 * u, '#ffe2a8', 0.5); ring(c, x, y, age, 380, 4 * u, 74 * u * big, 2.4 * u, S.pal.accent, 0.5);
      rays(c, x, y, age, 360, 22, 18 * u, 130 * u * big, '#fff1d4', 2.2 * u, seed, 0.62);
      particles(c, x, y, age, { n: Math.round(16 * big), seed, life: 800, speed: 460, spread: Math.PI * 1.1, dir: -Math.PI / 2, grav: 900, size: 2.6, shape: 'dot', colors: ['#c9a06a', '#8a6a44', '#ffe2a8'], shrink: 1, u });
      if (age < 200) { c.globalAlpha = (1 - age / 200) * 0.55; c.fillStyle = '#120a06'; star(c, x, y, (40 + 60 * easeOut(age / 200)) * u * big, 7, 0.42, hash(seed, 1)); c.fill(); c.globalAlpha = 1; }
      if (perfect && k < 1) glow(c, x, y, Math.min(120 * u, 150), '#ffcf8a', 0.4 * (1 - k));
    } else if (kind === 'hearts') {
      particles(c, x, y, age, { n: Math.round(10 * big), seed, life: 1100, speed: 150, spread: Math.PI * 1.2, dir: -Math.PI / 2, grav: -120, drag: 1.6, size: 4.6, shape: 'heart', colors: ['#ff9ec8', '#ffd1e6', '#ff7aa8'], u });
      particles(c, x, y, age, { n: 12, seed: seed + 2, life: 760, speed: 220, spread: TAU, grav: 0, size: 2.6, shape: 'star', colors: ['#fff3a0', '#ffffff', '#b8e8ff'], spin: 4, u });
      const k = clamp(age / 520); if (k < 1) { c.strokeStyle = rgba('#ffc0dc', 0.8 * (1 - k)); c.lineWidth = 3 * u * (1 - k); c.beginPath(); c.ellipse(x, y, (14 + 44 * easeOut(k)) * u * big, (10 + 24 * easeOut(k)) * u * big * (1 + 0.25 * Math.sin(k * 14)), 0, 0, TAU); c.stroke(); }
    } else worlds()?.BURST?.[kind]?.(c, S, e, age, part, { x, y, c0, big, seed, perfect, pair });
    c.restore();
  }
  function missBurst(c, S, e, age) {
    const { u, identity } = S, x = S.hitX, lanes = e.lanes?.length ? e.lanes : [0], y = S.L.trackYs?.[Math.min(lanes[0], S.L.trackYs.length - 1)] ?? S.L.center, seed = (e.at | 0) * 5 + 1, id = identity.id, k = clamp(age / 700);
    c.save();
    ring(c, x, y, age, 420, 6 * u, 56 * u, 3 * u, '#ff586c', 0.5, 0.85);
    if (id === 'spiderman') particles(c, x, y, age, { n: 8, seed, life: 700, speed: 240, spread: Math.PI, dir: Math.PI / 2, grav: 700, size: 1.6, shape: 'spark', colors: ['#dfeaff', '#ffffff'], u });
    else if (id === 'mario') { for (let i = 0; i < 3; i++) shape(c, 'star', x + Math.cos(age * 0.012 + i * 2.1) * 20 * u, y - 36 * u + Math.sin(age * 0.012 + i * 2.1) * 6 * u, 4 * u, age * 0.01, '#ffe45c', 1 - k); c.globalAlpha = 1; }
    else if (id === 'pinata') particles(c, x, y, age, { n: 16, seed, life: 800, speed: 260, spread: Math.PI * 1.2, dir: -Math.PI / 2, grav: 900, size: 2.8, shape: 'rect', colors: ['#7a5a68', '#a98a5a', '#cfa070'], spin: 5, u });
    else if (id === 'santa') particles(c, x, y, age, { n: 5, seed, life: 900, speed: 120, spread: Math.PI, dir: -Math.PI / 2, grav: 820, size: 4.4, shape: 'coal', colors: ['#20232b'], u });
    else if (id === 'martial') { rays(c, x, y, age, 460, 9, 8 * u, 90 * u, '#ff7a4a', 2.6 * u, seed, 0.6); particles(c, x, y, age, { n: 6, seed, life: 600, speed: 220, spread: TAU, grav: 600, size: 2.4, shape: 'crack', colors: ['#d8b888'], u }); }
    else if (id === 'plush') particles(c, x, y, age, { n: 6, seed, life: 900, speed: 120, spread: Math.PI * 0.8, dir: -Math.PI / 2, grav: 600, size: 3, shape: 'drop', colors: ['#8fd0ff', '#c8e8ff'], u });
    else if (worlds()?.MISS?.[id]) worlds().MISS[id](c, S, e, age, { x, y, seed, k });
    else particles(c, x, y, age, { n: 10, seed, life: 600, speed: 280, spread: TAU, grav: 520, size: 1.5, shape: 'spark', colors: ['#ff586c', '#ffb95c'], u });
    c.restore();
  }
  // A shrinking ring locks the eye onto the detector: it closes exactly on the object's beat.
  function cue(c, S, note, dt) {
    const { u } = S, k = clamp(dt / 650); c.save(); c.globalAlpha = 0.5 * (1 - k) + 0.12; c.lineWidth = Math.max(1, (1.2 + 2.2 * (1 - k)) * u);
    for (const part of S.parts(note)) {
      const r = (16 + 34 * k) * u, col = S.cfg.colors[part.lanes[0]] || S.pal.accent; c.strokeStyle = col; c.beginPath();
      if (S.fx.burst === 'coins') c.rect(S.hitX - r, part.y - r * 0.62, r * 2, r * 1.24); else c.ellipse(S.hitX, part.y, r, r * 0.62, 0, 0, TAU); c.stroke();
      if (dt < 120) { c.globalAlpha = (1 - dt / 120) * 0.35; c.fillStyle = col; c.beginPath(); c.ellipse(S.hitX, part.y, r * 0.8, r * 0.5, 0, 0, TAU); c.fill(); c.globalAlpha = 0.5 * (1 - k) + 0.12; }
    }
    c.restore();
  }

  // ── Press actions: every glove press launches the version's signature move ────────────────────────
  // A tiny per-canvas tracker remembers the last presses; each action is then a pure function of the press age, the
  // object it targets (looked up by note id) and whether the button is still held.
  const trackers = new WeakMap();
  const lanesOf = S => Math.min(4, S.cfg.players * 2);
  function findTarget(S, lane, t) {
    let best = null, bestD = Infinity;
    for (const n of S.notes) { if (!n.lanes?.includes(lane)) continue; const d = Math.abs(n.at - t); if (d <= (n.windowMs || 200) + 130 && d < bestD) { best = n; bestD = d; } }
    return best ? { id: best.id } : null;
  }
  function collectActions(c, S, glove) {
    let st = trackers.get(c); if (!st) { st = { prev: [false, false, false, false], hist: [[], [], [], []], last: -Infinity }; trackers.set(c, st); }
    if (S.time < st.last - 80) { st.prev = [false, false, false, false]; st.hist = [[], [], [], []]; }
    st.last = S.time;
    for (let i = 0; i < lanesOf(S); i++) {
      const on = !!glove?.[i];
      if (on && !st.prev[i]) { st.hist[i].unshift({ at: S.time, up: -Infinity, target: findTarget(S, i, S.time) }); if (st.hist[i].length > 3) st.hist[i].pop(); }
      if (!on && st.prev[i] && st.hist[i][0]) st.hist[i][0].up = S.time;
      st.prev[i] = on;
      st.hist[i].forEach((en, k) => { const age = S.time - en.at, held = on && k === 0; if (age >= 0 && (age < 1100 || held)) S.actions.push({ lane: i, at: en.at, up: en.up, target: en.target, held }); });
    }
    // Inputs that never raised a glove edge (dedicated clap controls, replays) still get their move from the accepted hit.
    for (const { e, age } of S.hits) {
      if (age > 900) continue;
      for (const lane of e.lanes || []) if (lane < lanesOf(S) && !st.hist[lane].some(en => en.at <= e.at + 60 && e.at - en.at < 520)) S.actions.push({ lane, at: e.at - 40, up: e.at + 70, target: { id: e.noteId }, held: false, synthetic: true });
    }
  }
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lerp2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  // Same trajectory the stage uses to carry a classified object into its bin.
  function objectAt(S, note, part, t) {
    const { L, u } = S, y0 = part?.y ?? L.center;
    if (note.status === 'hit') {
      const age = (t - (note.judgedAt ?? note.at)) / 720; if (age > 1.05) return null;
      const k = clamp(age), ease = 1 - Math.pow(1 - k, 2.2), bin = part?.combined ? L.binCount - 1 : (part?.lanes?.[0] ?? 0), tx = L.binStart + bin * (L.binW + L.gap) + L.binW / 2, ty = L.binY + L.binH * 0.16;
      return [L.hit + (tx - L.hit) * ease, y0 + (ty - y0) * Math.pow(k, 1.35) - 22 * u * Math.sin(Math.PI * k)];
    }
    return [L.hit + ((t - note.at) / S.travel) * (L.hit - L.left), y0 - 2 * u];
  }
  function webMesh(c, x, y, R, alpha, u, rot) {
    c.save(); c.globalAlpha = clamp(alpha); c.strokeStyle = 'rgba(245,250,255,.95)'; c.lineWidth = Math.max(1, 1.4 * u); c.beginPath();
    for (let s = 0; s < 10; s++) { const a = rot + s * TAU / 10; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * R * 1.2, y + Math.sin(a) * R * 0.86); }
    for (let r = 1; r <= 3; r++) for (let s = 0; s <= 10; s++) { const a = rot + s * TAU / 10, rr = R * r / 3 * (1 + 0.08 * Math.sin(s * 2.1 + r)), px = x + Math.cos(a) * rr * 1.05, py = y + Math.sin(a) * rr * 0.74; s ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke(); c.fillStyle = 'rgba(235,245,255,.2)'; c.beginPath(); c.ellipse(x, y, R * 1.05, R * 0.76, 0, 0, TAU); c.fill(); c.restore();
  }
  const FLIGHT = { web: 90, orb: 200, stick: 130, cane: 150, fist: 115, arm: 200, claw: 170, beams: 100 };
  const ACTIONS = {
    // Spider-Beat: a web line shoots from the glove, sticks to the object and holds it while the button stays down.
    web(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, p = easeOut(clamp(age / F)); let end = lerp2(A, T, p), slack = 0;
      if (!ok) end = lerp2(end, A, easeOut(clamp((age - F - 70) / 190))); else if (E.upAge >= 0) slack = clamp(E.upAge / 260);
      const dx = end[0] - A[0], dy = end[1] - A[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const wob = Math.sin(age * 0.085) * 13 * u * Math.exp(-age / 240) + slack * Math.sin(age * 0.05) * 26 * u * (1 - slack), sag = (1 - p) * 22 * u + slack * 40 * u, mx = (A[0] + end[0]) / 2 + nx * wob, my = (A[1] + end[1]) / 2 + ny * wob + sag;
      c.save(); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(150,200,255,.4)'; c.lineWidth = 6 * u; c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(mx, my, end[0], end[1]); c.stroke(); c.restore();
      c.save(); c.lineCap = 'round'; c.strokeStyle = '#f4f9ff'; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(mx, my, end[0], end[1]); c.stroke(); c.restore();
      if (age < 150) ring(c, A[0], A[1], age, 150, 4 * u, 28 * u, 2 * u, '#ffffff', 1, 0.9);
      if (p >= 1) {
        if (ok) { const fade = E.note?.status === 'hit' ? 1 - clamp((S.time - (E.note.judgedAt ?? E.note.at) - 480) / 240) : 1; webMesh(c, T[0], T[1], S.boxSize * 0.6 * (0.8 + 0.2 * easeOutBack(clamp((age - F) / 120))), fade, u, 0.2); if (fade < 1) c.globalAlpha = 1; }
        else webMesh(c, T[0], T[1], S.boxSize * 0.34, 1 - clamp((age - F) / 260), u, 0.4);
      }
    },
    // Super Bloques: a bouncing power orb arcs from the glove, blasts the object and spins off into coins.
    orb(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, k = age / F, arc = 70 * u;
      const at = kk => { const q = easeOut(clamp(kk)); return [mix(A[0], T[0], q), mix(A[1], T[1], q) - arc * 4 * clamp(kk) * (1 - clamp(kk))]; };
      c.save(); c.globalCompositeOperation = 'lighter';
      let head = k <= 1 ? at(k) : ok ? T : [T[0] + (k - 1) * 90 * u, T[1] - Math.abs(Math.sin((k - 1) * Math.PI * 3.2)) * 34 * u * Math.max(0, 1 - (k - 1) * 1.2)];
      const gone = ok ? k > 1.12 : k > 1.9;
      if (!gone) {
        for (let j = 7; j >= 0; j--) { const kk = k - j * 0.045; if (kk < 0) continue; const q = kk <= 1 ? at(kk) : head, r = (10 - j * 0.9) * u; c.fillStyle = j > 4 ? `rgba(255,70,30,${0.16 * (8 - j) / 3})` : `rgba(255,${150 + j * 14},40,${0.22 + 0.06 * (4 - j)})`; c.beginPath(); c.arc(q[0], q[1], Math.max(1, r), 0, TAU); c.fill(); }
        glow(c, head[0], head[1], 34 * u, '#ffb040', 0.95); c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(head[0], head[1], 8 * u, 0, TAU); c.fill(); c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(head[0], head[1], 4.6 * u, 0, TAU); c.fill();
        for (let q = 0; q < 4; q++) { const ang = age * 0.02 + q * TAU / 4; shape(c, 'star', head[0] + Math.cos(ang) * 11 * u, head[1] + Math.sin(ang) * 11 * u, 2.4 * u, ang, '#fff3a8', 0.9); }
      }
      c.restore(); c.globalAlpha = 1;
      if (ok && k >= 1 && k < 1.5) { ring(c, T[0], T[1], (k - 1) * F, 160, 6 * u, 54 * u, 3 * u, '#ffd45c', 0.7, 1); rays(c, T[0], T[1], (k - 1) * F, 150, 10, 10 * u, 62 * u, '#fff3a8', 2 * u, a.at | 0, 0.7); }
    },
    // Fiesta Piñata: a ribboned stick swings from the side with a motion arc and smashes the piñata.
    stick(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, k = clamp(age / F), dirA = Math.atan2(T[1] - A[1], T[0] - A[0]), side = A[0] <= T[0] ? -1 : 1, back = dirA + side * 1.35;
      const ang = k < 1 ? mix(back, dirA, easeOutBack(k)) : dirA + (ok ? Math.sin((age - F) * 0.8) * 0.07 * Math.exp(-(age - F) / 110) : side * -0.55 * easeOut(clamp((age - F) / 160)) * (1 - clamp((age - F - 200) / 200)));
      const retreat = age > F + 240 ? clamp((age - F - 240) / 180) : 0, L1 = dist(A, T) * (1 - retreat * 0.4);
      c.save(); c.lineCap = 'round';
      for (let j = 4; j >= 1; j--) { const kk = k - j * 0.07; if (kk < 0 || k >= 1.0) continue; const an = mix(back, dirA, easeOutBack(kk)); c.strokeStyle = `rgba(255,224,150,${0.07 * (5 - j)})`; c.lineWidth = (10 - j) * u; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(A[0] + Math.cos(an) * L1, A[1] + Math.sin(an) * L1); c.stroke(); }
      const tip = [A[0] + Math.cos(ang) * L1, A[1] + Math.sin(ang) * L1]; c.globalAlpha = 1 - retreat * 0.7;
      c.strokeStyle = '#6a3f1c'; c.lineWidth = 8 * u; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(tip[0], tip[1]); c.stroke();
      c.strokeStyle = '#c98a4b'; c.lineWidth = 5 * u; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(tip[0], tip[1]); c.stroke();
      c.strokeStyle = '#ff5964'; c.lineWidth = 5.2 * u; c.setLineDash([7 * u, 20 * u]); c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(tip[0], tip[1]); c.stroke(); c.setLineDash([]);
      for (const [col, off] of [['#ffe047', 0], ['#38d9a9', 1], ['#56c2ff', 2]]) { c.strokeStyle = col; c.lineWidth = 2.4 * u; c.beginPath(); c.moveTo(tip[0], tip[1]); c.quadraticCurveTo(tip[0] - Math.cos(ang) * 16 * u + Math.sin(age * 0.03 + off) * 8 * u, tip[1] - Math.sin(ang) * 16 * u + Math.cos(age * 0.03 + off) * 8 * u, tip[0] - Math.cos(ang + 0.3 * (off - 1)) * 30 * u, tip[1] - Math.sin(ang + 0.3 * (off - 1)) * 30 * u); c.stroke(); }
      c.restore();
      if (ok && age > F - 15 && age < F + 260) { const q = (age - F + 15) / 275; c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,240,170,${0.9 * (1 - q)})`; star(c, T[0], T[1], (16 + 36 * easeOut(q)) * u, 9, 0.45, 0.2); c.fill(); c.restore(); }
    },
    // Santa Express: a candy-cane crook extends from the glove, hooks the gift and tugs it toward the sleigh.
    cane(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, k = easeOut(clamp(age / F)), retract = ok ? clamp((age - F - 340) / 200) : easeOut(clamp((age - F - 60) / 170)), reach = k * (1 - retract), end = lerp2(A, T, reach);
      const dx = T[0] - A[0], dy = T[1] - A[1], ang = Math.atan2(dy, dx), tug = ok && age > F ? Math.sin(clamp((age - F) / 260) * Math.PI) * 6 * u : 0;
      c.save(); c.lineCap = 'round'; const e2 = [end[0] + Math.cos(ang) * tug, end[1] + Math.sin(ang) * tug];
      c.strokeStyle = '#fffaf0'; c.lineWidth = 7 * u; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(e2[0], e2[1]); c.stroke();
      c.strokeStyle = '#d9283a'; c.lineWidth = 7 * u; c.setLineDash([8 * u, 8 * u]); c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(e2[0], e2[1]); c.stroke(); c.setLineDash([]);
      // the J-shaped crook closes around the gift as the cane arrives
      const close = clamp((age - F * 0.7) / 90), open = mix(-0.2, 2.5, close), hr = 13 * u; c.strokeStyle = '#fffaf0'; c.lineWidth = 7 * u; c.beginPath(); c.arc(e2[0] + Math.cos(ang + 1.57) * hr, e2[1] + Math.sin(ang + 1.57) * hr, hr, ang - 1.57, ang - 1.57 + open); c.stroke();
      c.strokeStyle = '#d9283a'; c.setLineDash([6 * u, 8 * u]); c.beginPath(); c.arc(e2[0] + Math.cos(ang + 1.57) * hr, e2[1] + Math.sin(ang + 1.57) * hr, hr, ang - 1.57, ang - 1.57 + open); c.stroke(); c.setLineDash([]); c.restore();
      if (age > F * 0.7 && age < F + 260) shape(c, 'star', e2[0], e2[1], (4 + 5 * Math.sin(clamp((age - F * 0.7) / 250) * Math.PI)) * u, age * 0.01, '#fff7c2', 0.9);
      c.globalAlpha = 1;
    },
    // Dojo Impact: an energy fist streaks from the glove with afterimages and speed lines, and cracks the board on impact.
    fist(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, k = clamp(age / F), q = easeOut(k), ang = Math.atan2(T[1] - A[1], T[0] - A[0]), over = ok ? 0 : clamp((age - F) / 160) * 0.3, pos = lerp2(A, T, q + over), fade = ok ? 1 - clamp((age - F - 70) / 140) : 1 - clamp((age - F) / 170);
      if (fade <= 0) return;
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      for (let j = 1; j <= 5; j++) { const kk = clamp(k - j * 0.07), ghost = lerp2(A, T, easeOut(kk) + over); c.fillStyle = `rgba(255,150,70,${0.16 * (6 - j) / 5 * fade})`; c.beginPath(); c.arc(ghost[0], ghost[1], (11 - j) * u, 0, TAU); c.fill(); }
      c.strokeStyle = `rgba(255,236,200,${0.5 * fade})`; c.lineWidth = 1.6 * u; c.beginPath(); for (let j = -2; j <= 2; j++) { const ox = -Math.sin(ang) * j * 7 * u, oy = Math.cos(ang) * j * 7 * u; c.moveTo(pos[0] + ox, pos[1] + oy); c.lineTo(pos[0] + ox - Math.cos(ang) * (28 + 22 * Math.abs(j)) * u, pos[1] + oy - Math.sin(ang) * (28 + 22 * Math.abs(j)) * u); } c.stroke();
      glow(c, pos[0], pos[1], 36 * u, '#ff9642', 0.85 * fade); c.restore();
      c.save(); c.globalAlpha = fade; c.translate(pos[0], pos[1]); c.rotate(ang + Math.PI / 2); c.fillStyle = '#ffd2a0'; c.strokeStyle = '#8a3a10'; c.lineWidth = 2 * u; rr(c, -9 * u, -7 * u, 18 * u, 15 * u, 5 * u); c.fill(); c.stroke();
      c.fillStyle = '#ffe6c8'; for (let g = 0; g < 4; g++) { c.beginPath(); c.arc((-6.3 + g * 4.2) * u, -8 * u, 2.5 * u, 0, TAU); c.fill(); c.stroke(); } c.restore();
      if (ok && age > F - 10 && age < F + 280) { const qq = (age - F + 10) / 290; c.save(); c.strokeStyle = `rgba(30,12,6,${0.8 * (1 - qq)})`; c.lineWidth = 2.4 * u; c.beginPath(); for (let s = 0; s < 9; s++) { const an = s * TAU / 9 + hash(a.at | 0, s) * 0.4; let x = T[0], y = T[1]; c.moveTo(x, y); for (let z = 1; z <= 3; z++) { x += Math.cos(an + (z % 2 ? 0.25 : -0.25)) * 16 * u * z * easeOut(qq); y += Math.sin(an + (z % 2 ? 0.25 : -0.25)) * 12 * u * z * easeOut(qq); c.lineTo(x, y); } } c.stroke(); c.restore(); }
    },
    // Squishy Beat: a stretchy plush arm boings out with a coil wobble and a paw that squashes the object.
    arm(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, k = clamp(age / F), el = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 9) : 1 + Math.sin((age - F) * 0.05) * 0.06 * Math.exp(-(age - F) / 160), back = ok ? clamp((age - F - 300) / 220) : easeOut(clamp((age - F - 60) / 220)), reach = Math.max(0, el * (1 - back)), end = lerp2(A, T, reach);
      const dx = end[0] - A[0], dy = end[1] - A[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, amp = (7 + 6 * (1 - k)) * u * Math.exp(-age / 420);
      const draw = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 14; i++) { const t = i / 14, off = Math.sin(t * Math.PI * 4 + age * 0.03) * amp * Math.sin(t * Math.PI); const px = mix(A[0], end[0], t) + nx * off, py = mix(A[1], end[1], t) + ny * off; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); };
      c.save(); draw(14 * u * (1 - 0.25 * Math.min(1, reach)), '#ff7aa8'); draw(8 * u, '#ffc0dc'); c.restore();
      const squash = ok && age > F ? 1 - 0.3 * Math.exp(-(age - F) / 120) : 1; c.save(); c.translate(end[0], end[1]); c.scale(1 / squash, squash); c.fillStyle = '#ffc0dc'; c.strokeStyle = '#ff7aa8'; c.lineWidth = 2.4 * u; c.beginPath(); c.arc(0, 0, 14 * u, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#ff7aa8'; for (const [bx, by] of [[-6, -5], [0, -8], [6, -5]]) { c.beginPath(); c.arc(bx * u, by * u, 2.3 * u, 0, TAU); c.fill(); } c.beginPath(); c.arc(0, 3 * u, 4.4 * u, 0, TAU); c.fill(); c.restore();
    },
    // Turno nocturno: a telescopic hazard arm extends from the console and its claw clamps the part.
    claw(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, k = easeOut(clamp(age / F)), back = ok ? clamp((age - F - 260) / 180) : easeOut(clamp((age - F - 50) / 160)), reach = k * (1 - back), end = lerp2(A, T, reach), ang = Math.atan2(T[1] - A[1], T[0] - A[0]), len = dist(A, end);
      c.save(); c.lineCap = 'butt';
      for (let i = 0; i < 3; i++) { const t0 = i / 3, t1 = (i + 1) / 3, p0 = lerp2(A, end, t0), p1 = lerp2(A, end, t1), w = (11 - i * 2.6) * u; c.strokeStyle = '#1d2a36'; c.lineWidth = w + 2 * u; c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); c.strokeStyle = '#ffc53a'; c.lineWidth = w; c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); c.strokeStyle = '#15202b'; c.lineWidth = w; c.setLineDash([6 * u, 10 * u]); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); c.setLineDash([]); c.fillStyle = '#9fb4c4'; c.beginPath(); c.arc(p1[0], p1[1], (w * 0.62), 0, TAU); c.fill(); }
      const jaw = mix(0.9, ok ? 0.08 : 0.5, clamp((age - F * 0.6) / 90)); c.translate(end[0], end[1]); c.rotate(ang); c.strokeStyle = '#cfd8e0'; c.lineWidth = 4 * u; c.lineCap = 'round';
      for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(10 * u, sg * 10 * u * Math.sin(jaw)); c.lineTo(17 * u, sg * 4 * u * Math.sin(jaw)); c.stroke(); }
      c.restore();
      if (age < 200 && len > 10) { c.fillStyle = `rgba(255,220,120,${0.8 * (1 - age / 200)})`; for (let i = 0; i < 4; i++) { const pt = lerp2(A, end, 0.35 + 0.2 * i); c.fillRect(pt[0] + (hash(a.at | 0, i) - 0.5) * 16 * u, pt[1] + (hash(a.at | 0, i + 9) - 0.5) * 16 * u, 2 * u, 2 * u); } }
    },
    // Doble turno: two braided energy strands (the player's colour and the identity accent) lock onto the part.
    beams(c, S, a, E) {
      const { A, T, age, F, ok, u } = E, k = easeOut(clamp(age / F)), back = ok ? clamp((age - F - 300) / 200) : easeOut(clamp((age - F - 50) / 170)), reach = k * (1 - back), end = lerp2(A, T, reach), dx = end[0] - A[0], dy = end[1] - A[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      [[E.col, 0], [S.pal.accent2, Math.PI]].forEach(([col, ph], si) => {
        c.strokeStyle = rgba(col, 0.9); c.lineWidth = 3 * u; c.beginPath();
        for (let i = 0; i <= 18; i++) { const t = i / 18, off = Math.sin(t * Math.PI * 5 + ph - age * 0.02) * 7 * u * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5 + 0.2), px = mix(A[0], end[0], t) + nx * off, py = mix(A[1], end[1], t) + ny * off; i ? c.lineTo(px, py) : c.moveTo(px, py); }
        c.stroke(); c.strokeStyle = rgba(col, 0.18); c.lineWidth = 9 * u; c.stroke();
      });
      glow(c, end[0], end[1], 26 * u, E.col, 0.7 * (1 - back));
      c.restore();
      if (reach > 0.9 && ok) { c.save(); c.strokeStyle = rgba('#ffffff', 0.85 * (1 - back)); c.lineWidth = 1.6 * u; const r = (10 + 4 * Math.sin(age * 0.03)) * u; poly(c, [[T[0], T[1] - r], [T[0] + r, T[1]], [T[0], T[1] + r], [T[0] - r, T[1]]]); c.stroke(); c.restore(); }
    },
  };
  function drawAction(c, S, a) {
    const fn = ACTIONS[S.fx.action] || worlds()?.ACTIONS?.[S.fx.action]; if (!fn) return;
    const age = S.time - a.at, F = FLIGHT[S.fx.action] || worlds()?.FLIGHT?.[S.fx.action] || 140, upAge = a.up > -Infinity ? S.time - a.up : -1, held = a.held;
    const life = S.fx.action === 'web' ? (held ? 2400 : Math.min(2400, Math.max(950, a.up - a.at + 460))) : 950; if (age < 0 || age > life) return;
    const { L } = S, anchors = L.anchors, lane = a.lane, A = [anchors?.xs?.[lane] ?? L.hit, anchors?.y ?? L.binY - 10 * S.u];
    S._noteMap ||= new Map(S.notes.map(n => [n.id, n]));
    const note = a.target ? S._noteMap.get(a.target.id) : null, part = note ? S.parts(note).find(p => p.lanes.includes(lane)) : null;
    let T = note && part ? objectAt(S, note, part, S.time) : null, ok = !!note && note.status !== 'miss';
    if (!T) { T = note && part ? [L.hit, part.y] : [L.hit, (L.handY?.[lane] ?? L.center)]; if (!note) ok = false; }
    const col = S.cfg.colors[lane] || S.pal.accent;
    c.save(); fn(c, S, a, { A, T, age, F, ok, held, upAge, u: S.u, note, part, col }); c.restore();
  }

  // ── In-scene HUD and title card (full screen takes the interface into the picture) ──────────────
  function plate(c, S, w, h) {
    const { fx } = S, u = S.u;
    if (fx.burst === 'web') { poly(c, [[-w / 2, -h / 2], [w / 2 + 8 * u, -h / 2 - 3 * u], [w / 2, h / 2], [-w / 2 - 6 * u, h / 2 + 2 * u]]); }
    else if (fx.burst === 'coins') { c.beginPath(); c.rect(-w / 2, -h / 2, w, h); }
    else if (fx.burst === 'impact') { poly(c, [[-w / 2, -h / 2], [w / 2, -h / 2 + 4 * u], [w / 2 - 6 * u, h / 2], [-w / 2 + 5 * u, h / 2 - 4 * u]]); }
    else if (fx.burst === 'sparks' || fx.burst === 'duo') { poly(c, [[-w / 2 + 6 * u, -h / 2], [w / 2, -h / 2], [w / 2, h / 2 - 6 * u], [w / 2 - 6 * u, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2 + 6 * u]]); }
    else rr(c, -w / 2, -h / 2, w, h, h / 2);
  }
  function hud(c, S) {
    const { w, h, pal, fx, game } = S, band = S.L.hudBand || 56, u = band / 40, st = game.stats, loss = game.lossProgress?.(), fam = fx.text, pad = 14 * u, top = 5 * u;
    const mult = 1 + Math.floor((st.combo || 0) / Math.max(1, S.cfg.scoring?.comboStep || 10)) * 0.25, base = 17 * u;
    const block = (x, y, bw, bh, tag, value, accent) => { c.save(); c.translate(x + bw / 2, y + bh / 2); c.globalAlpha = 0.86; c.fillStyle = rgba(pal.dark, 0.86); c.strokeStyle = accent || pal.accent; c.lineWidth = 2 * u; plate(c, S, bw, bh); c.fill(); c.stroke(); c.restore(); label(c, tag, x + bw / 2, y + bh * 0.25, { size: base * 0.46, family: 'mono', fill: rgba('#ffffff', 0.62) }); label(c, value, x + bw / 2, y + bh * 0.66, { size: base * 0.86, family: fam, fill: '#fff', stroke: accent || pal.accent, lw: 1.6 * u }); };
    const bw = 112 * u, bh = band - 10 * u;
    block(pad, top, bw * 1.3, bh, 'PUNTOS', String(st.score || 0), pal.accent);
    block(pad + bw * 1.3 + 10 * u, top, bw, bh, 'COMBO', `${st.combo || 0}  ×${mult.toFixed(mult % 1 ? 2 : 0)}`, st.combo >= 20 ? pal.accent2 : pal.accent);
    // phrase meter: eight pips fill as the combo builds toward the next milestone word
    const px = pad + bw * 2.3 + 20 * u, streak = (st.combo || 0) % 8;
    for (let i = 0; i < 8; i++) { c.fillStyle = i < streak || (st.combo > 0 && streak === 0) ? pal.accent2 : 'rgba(255,255,255,.18)'; rr(c, px + i * 13 * u, top + 8 * u, 10 * u, 28 * u * (0.55 + 0.45 * (i + 1) / 8), 3 * u); c.fill(); }
    // margin bar (right side, clear of the window buttons)
    if (loss) { const rw = 172 * u, rx = w - rw - 300 * u, ratio = clamp(loss.remaining / Math.max(1, loss.limit)); c.save(); c.translate(rx + rw / 2, top + bh / 2); c.fillStyle = rgba(pal.dark, 0.86); c.strokeStyle = ratio < 0.3 ? '#ff586c' : pal.accent; c.lineWidth = 2 * u; plate(c, S, rw, bh); c.fill(); c.stroke(); c.restore();
      label(c, loss.mode === 'points' ? 'MARGEN · PUNTOS' : loss.mode === 'streak' ? 'RACHA DE ERRORES' : 'MARGEN', rx + rw / 2, top + bh * 0.25, { size: base * 0.46, family: 'mono', fill: rgba('#ffffff', 0.62) });
      c.fillStyle = 'rgba(255,255,255,.14)'; rr(c, rx + 14 * u, top + bh * 0.56, rw - 28 * u, 9 * u, 4.5 * u); c.fill(); c.fillStyle = ratio < 0.3 ? '#ff586c' : lerpHex(pal.accent2, pal.accent, ratio); rr(c, rx + 14 * u, top + bh * 0.56, Math.max(4 * u, (rw - 28 * u) * ratio), 9 * u, 4.5 * u); c.fill(); }
    // goal progress: a slim bar along the top edge
    const goal = S.cfg.goalMode, target = goal === 'score' ? game.level?.scoreTarget : game.level?.perfectTarget, val = goal === 'score' ? st.score : st.perfect;
    if (goal !== 'infinite' && target) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, 0, w, 4 * u); c.fillStyle = pal.accent2; c.fillRect(0, 0, w * clamp(val / target), 4 * u); }
  }
  function titleCard(c, S) {
    const t = S.time, beat = S.beatMs, k = clamp((t + 3 * beat) / (3 * beat)), { w, h, u, pal } = S, bar = h * 0.1 * (1 - easeOut(clamp((t + beat * 0.6) / (beat * 1.0))));
    if (bar > 1) { c.fillStyle = '#000'; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar); }
    if (t < 0) {
      const a = Math.sin(clamp(k * 1.15) * Math.PI) * (t > -beat * 0.5 ? clamp(-t / (beat * 0.5)) : 1);
      c.save(); c.globalAlpha = clamp(a * 1.4); label(c, S.identity.name.toUpperCase(), w / 2, h * 0.27, { size: Math.min(72 * u, w * 0.09), family: S.fx.text, fill: '#fff', stroke: pal.accent, lw: 6 * u, scale: 0.9 + 0.1 * easeOutBack(clamp(k * 3)), rot: S.fx.text === 'comic' ? -0.04 : 0 }); label(c, S.identity.tagline, w / 2, h * 0.27 + 52 * u, { size: Math.min(20 * u, w * 0.026), family: 'mono', fill: pal.accent2 }); c.restore();
    } else if (t < 900) banner(c, S, w / 2, h * 0.27, S.identity.words.go, '', t, 900, true);
  }

  // ── Public passes ──────────────────────────────────────────────────────────────────────────────
  function ambient(c, S) {
    if (!S || S.q < 1) return; const fn = AMBIENT[S.fx.ambient] || worlds()?.AMBIENT?.[S.fx.ambient]; if (!fn) return;
    c.save(); c.translate(0, S.hb); c.beginPath(); c.rect(0, 0, S.w, S.L.bandH + 14 * S.u); c.clip(); fn(c, S);
    // Reactions are the first decoration a slow machine sheds (full quality only), then the ambience thins out by itself.
    if (S.motion && S.music.length && S.q >= 2 && !reactFault.has(c)) { try { (REACT[S.fx.ambient] || worlds()?.REACT?.[S.fx.ambient])?.(c, S); } catch (error) { reactFault.add(c); root.console?.warn?.('Palm Beat reactions disabled:', error?.message || error); } }
    c.restore();
    if (S.mood === 'chorus' && S.q >= 2) dropBurst(c, S);
    // rim light running along the belt, the identity's heartbeat
    if (S.motion) { const { L, u, pal } = S, span = L.right - L.left, top = L.center - L.beltH / 2 - L.depthH, chase = (S.beat % 4 + 4) % 4 / 4; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(L.left, 0, L.right, 0); const p = chase; g.addColorStop(clamp(p - 0.12), rgba(pal.accent, 0)); g.addColorStop(clamp(p), rgba(pal.accent, 0.5 * (0.5 + S.fever * 0.5) * (0.5 + 0.5 * S.pulse))); g.addColorStop(clamp(p + 0.12), rgba(pal.accent, 0)); c.fillStyle = g; c.fillRect(L.left, top - 2.4 * u, span, 2.4 * u); c.restore(); }
  }
  function hits(c, S) {
    if (!S || !S.motion) return;
    for (const { e, age } of S.hits) {
      if (age > 1100) continue; const parts = S.parts(e);
      parts.forEach((part, pi) => {
        if (age <= 1000) hitBurst(c, S, e, age, part);
        if (pi === 0 && age <= 760) {
          const words = e.grade === 'perfect' ? S.identity.words.perfect : S.identity.words.good, str = Ident.pickWord(words, e.at / 7 + part.lanes[0]), st = S.identity.fx.text, jitter = (hash(e.at, 3) - 0.5) * 36 * S.u;
          const style = { comic: { size: 22, fill: '#fff', stroke: '#ff3b4e', lw: 5, rot: -0.12, skew: -0.2, shadow: { color: '#0a0f24', x: 3, y: 3 } }, pixel: { size: 20, fill: '#fff6c8', stroke: '#9a5a10', lw: 5, rot: 0, shadow: { color: '#6a3a08', x: 2, y: 3 } }, fiesta: { size: 22, fill: '#ffe047', stroke: '#8a1f55', lw: 5, rot: 0.1 }, festive: { size: 22, fill: '#ffffff', stroke: '#c3202f', lw: 5, rot: -0.06 }, brush: { size: 24, fill: '#fff1d4', stroke: '#2a120a', lw: 6, rot: -0.08, skew: -0.18 }, bubble: { size: 22, fill: '#fff', stroke: '#ff7aa8', lw: 5, rot: 0.06 }, mono: { size: 15, fill: '#e8fffa', stroke: '#06202a', lw: 4, rot: 0 } }[st] || { size: 18, fill: '#fff', stroke: '#000', lw: 4 };
          pop(c, str, S.hitX + jitter, S.L.center - S.L.beltH / 2 - 34 * S.u, age, 760, { ...style, size: style.size * S.u * (e.grade === 'perfect' ? 1 : 0.82), family: st, rise: 26 * S.u, lw: style.lw * S.u * 0.6 });
        }
      });
    }
    for (const { e, age } of S.misses) if (age <= 800) missBurst(c, S, e, age);
    for (const a of S.actions) drawAction(c, S, a);
    // approach rings for the next two objects
    let n = 0; for (const note of S.notes) { if (n >= 2) break; if (note.status !== 'pending') continue; const dt = note.at - S.time; if (dt > 650) break; if (dt < -40) continue; cue(c, S, note, Math.max(0, dt)); n++; }
  }
  function banner(c, S, x, y, str, sub, age, life, big) {
    const k = age / life; if (k < 0 || k >= 1) return; const { u, pal, fx } = S, inK = easeOutBack(clamp(k / 0.18)), outK = k > 0.78 ? (1 - k) / 0.22 : 1, size = (big ? 22 : 15) * u;
    c.save(); c.translate(x, y); c.globalAlpha = clamp(outK); c.scale(inK, inK);
    let fs = size; c.font = (FONTS[fx.text] || FONTS.mono).replace('{s}', Math.round(fs)); const maxW = Math.max(120, (S.L.hit - S.L.left) * 0.6);
    const natural = c.measureText(str).width; if (natural + 34 * u > maxW) { fs = size * Math.max(0.5, (maxW - 34 * u) / natural); c.font = (FONTS[fx.text] || FONTS.mono).replace('{s}', Math.round(fs)); }
    const tw = Math.min(maxW, c.measureText(str).width + 34 * u), th = fs * 1.9;
    c.fillStyle = rgba(pal.dark, 0.88); c.strokeStyle = pal.accent; c.lineWidth = 2.4 * u;
    if (fx.burst === 'web') { c.rotate(-0.04); poly(c, [[-tw / 2, -th / 2], [tw / 2 + 10 * u, -th / 2 - 4 * u], [tw / 2, th / 2], [-tw / 2 - 8 * u, th / 2 + 3 * u]]); }
    else if (fx.burst === 'coins') { c.beginPath(); c.rect(-tw / 2, -th / 2, tw, th); }
    else if (fx.burst === 'impact') { c.rotate(-0.03); poly(c, [[-tw / 2, -th / 2], [tw / 2, -th / 2 + 5 * u], [tw / 2 - 8 * u, th / 2], [-tw / 2 + 6 * u, th / 2 - 5 * u]]); }
    else { rr(c, -tw / 2, -th / 2, tw, th, th / 2); }
    c.fill(); c.stroke();
    label(c, str, 0, sub ? -fs * 0.14 : 0, { size: fs, family: fx.text, fill: '#fff', stroke: pal.accent, lw: 2 * u });
    if (sub) label(c, sub, 0, fs * 0.7, { size: fs * 0.46, family: 'mono', fill: pal.accent2 });
    c.restore();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else c.rect(x, y, w, h); }
  function overlay(c, S) {
    if (!S) return; const { w, h, u, pal } = S;
    if (S.motion) {
      const layer = fxLayer(c);
      if (layer) {
        setLayer(layer, { '--fx-vig': rgba(S.tint > 0.02 ? '#780010' : pal.dark, S.tint > 0.02 ? 0.32 + 0.4 * S.tint : 0.3 + 0.1 * S.bass), '--fx-flash': S.flash.toFixed(2), '--fx-flash-color': pal.glow, '--fx-tint': (S.tint * 0.14).toFixed(2), '--fx-fever': (S.fever > 0.1 ? (0.25 + 0.5 * S.fever) * (0.7 + 0.3 * S.pulse) : 0).toFixed(2), '--fx-fever-color': S.combo >= 20 ? pal.accent2 : pal.accent });
      } else {
        // Canvas fallback for hosts without a DOM parent (tests, offscreen use).
        const v = c.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.34, w / 2, h * 0.48, Math.max(w, h) * 0.78);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, S.tint > 0.02 ? `rgba(120,0,16,${0.32 + 0.4 * S.tint})` : rgba(pal.dark, 0.3 + 0.1 * S.bass)); c.fillStyle = v; c.fillRect(0, 0, w, h);
        if (S.flash > 0.01) { c.save(); c.fillStyle = rgba(pal.glow, S.flash); c.fillRect(0, 0, w, h); c.restore(); }
        if (S.tint > 0.02) { c.save(); c.fillStyle = `rgba(255,40,60,${0.12 * S.tint})`; c.fillRect(0, 0, w, h); c.restore(); }
      }
    }
    // Victory fireworks: six themed bursts across the top band, staggered on the beat grid.
    if (S.motion) for (const { e, age } of S.finales) {
      if (age > 3000) continue;
      for (let i = 0; i < 6; i++) { const a = age - i * 260; if (a < 0 || a > 1000) continue; hitBurst(c, S, { at: e.at + i * 37, grade: 'perfect', lanes: [i % 2], gesture: 'clap' }, a, { lanes: [i % 2], y: S.L.bandH * (0.45 + 0.4 * hash(e.at, i + 9)), x: w * (0.16 + 0.68 * hash(e.at, i)), combined: false }); }
    }
    if (S.game && S.full) hud(c, S);
    if (S.game && S.motion && (S.time < 900 || S.game.state === 'countdown')) titleCard(c, S);
    // milestone and stage banners always show (static in reduced motion)
    for (const { e, age } of S.combos) { const word = Ident.milestoneWord(S.identity, e.combo || 0); if (word) banner(c, S, S.L.left + (S.L.hit - S.L.left) * 0.64, S.hb + S.L.bandH * 0.5, word, `${e.combo}× COMBO`, age, 1500, true); }
    const sectionWord = mood => S.identity.words.sections?.[mood] || '';
    for (const { e, age } of S.stages) banner(c, S, (S.L.hit + S.L.right) / 2 + 40 * u, S.hb + S.L.bandH * 0.78, sectionWord(e.section) || S.identity.words.stage, `NIVEL ${e.stage || ''} · ${e.bpm || ''} BPM`, age, 1800, false);
    if (S.mood && S.secondCell && S.cellAge >= 0 && S.cellAge < 1700 && sectionWord(S.mood)) banner(c, S, (S.L.hit + S.L.right) / 2 + 40 * u, S.hb + S.L.bandH * 0.78, sectionWord(S.mood), S.loop ? `VUELTA ${S.loop + 1}` : '', S.cellAge, 1700, false);
    for (const { e, age } of S.patterns) if (e.phase === 'surprise') banner(c, S, (S.L.hit + S.L.right) / 2 + 40 * u, S.hb + S.L.bandH * 0.78, '¡GIRO!', e.pattern, age, 1400, false);
  }
  // Menu card previews: draws the version's signature move between two points without a game or a layout.
  function previewMove(c, identityId, from, to, age, u, ok = true) {
    const identity = Ident?.get(identityId), fn = identity && (ACTIONS[identity.fx.action] || worlds()?.ACTIONS?.[identity.fx.action]); if (!fn || age < 0 || age > 900) return;
    const S = { u, pal: identity.palette, boxSize: 32 * u, time: age, notes: [], fx: identity.fx, cfg: { colors: ['#f5d342', '#ff5a6e', '#49dda5', '#eef4f8'] } };
    c.save(); fn(c, S, { at: 0, lane: 0 }, { A: from, T: to, age, F: FLIGHT[identity.fx.action] || worlds()?.FLIGHT?.[identity.fx.action] || 140, ok, held: false, upAge: age > 240 ? age - 240 : -1, u, note: null, part: null, col: S.cfg.colors[from[0] < to[0] ? 0 : 1] }); c.restore();
  }
  const prims = { clamp, mix, hash, easeOut, easeOutBack, rgba, label, poly, star, ring, rays, glow, shape, particles, lerp2, dist };
  const api = { previewMove, begin, ambient, hits, overlay, applyPunch, particles, hash, label, AMBIENT, ACTIONS, FLIGHT, easeOutBack, objectAt, collectActions, prims };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatFX = api;
})(typeof window === 'undefined' ? globalThis : window);
