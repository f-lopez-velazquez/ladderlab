/* PALM BEAT worlds (7.17.0): the look and the feel of Drum Session and Topo Loco.
   Everything the two newest versions draw that the stage and the effects layer would otherwise need dozens of branches for lives here:
   the objects that ride the belt (drum tokens, moles), the backdrop scenery, the belt texture, the entry arch, the actuator (drumstick,
   mallet), the menu preview props, and the effects: ambience, reactions to the notes that really sound, bursts, misses and the move
   each glove launches. Painted from formulas only: no images, samples or network.
   palm-beat-fx.js and palm-beat-stage.js look this module up when they meet one of these editions; the other versions never reach it. */
(function (root) {
  'use strict';
  const FX = typeof module !== 'undefined' && module.exports ? require('./palm-beat-fx') : root.PalmBeatFX;
  const { clamp, mix, hash, easeOut, rgba, poly, star, ring, rays, glow, shape, particles, lerp2 } = FX.prims;
  const TAU = Math.PI * 2;
  const EDITIONS = ['drums', 'mole'];
  const has = edition => EDITIONS.includes(edition);
  const hexRgb = hex => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [200, 200, 200]; };
  const mixHex = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return `rgb(${Math.round(x[0] + (y[0] - x[0]) * t)},${Math.round(x[1] + (y[1] - x[1]) * t)},${Math.round(x[2] + (y[2] - x[2]) * t)})`; };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.min(r, Math.max(0, w) / 2, Math.max(0, h) / 2)); else c.rect(x, y, w, h); };

  // ── Colour tables the stage reads for each version ───────────────────────────────────────────────
  const TABLES = {
    drums: {
      bg: ['#0b0a14', '#191229', '#0a0812'], belt: ['#16101f', '#261b3a', '#0e0a17'], chassis: ['#1c1530', '#ff9a2e', '#8b6cff'], support: '#2c2347', divider: '#ff9a2e',
      bridge: ['#1c1530', '#ff9a2e'], scanner: ['#241a3a', '#ffd7a0', 'TEMPO'], wall: ['#241a3a', '#ff9a2e'], previewBg: ['#150f26', '#0a0812'], previewBelt: '#241a3a',
      header: ['DRUM SESSION  ·  BATERÍA EN VIVO', 'CAJA · TOM · BOMBO · HI-HAT · LA BANDA TOCA LO QUE TÚ NO TOCAS'], badge: 'SESIÓN DE BATERÍA · BAQUETAS · BOMBO Y HI-HAT',
    },
    mole: {
      bg: ['#0e1d2a', '#1e2f1c', '#1a1209'], belt: ['#3a2615', '#5a3a1f', '#26170b'], chassis: ['#5b3a1c', '#c8452d', '#ffe9b0'], support: '#6b4423', divider: '#7bd86a',
      bridge: ['#6b4423', '#ffcf4a'], scanner: ['#6b4423', '#ffcf4a', '¡TOC!'], wall: ['#4a2d16', '#7bd86a'], previewBg: ['#14263a', '#1a1209'], previewBelt: '#5a3a1f',
      header: ['TOPO LOCO  ·  FERIA DE LOS TOPOS', 'CADA TOPO ES UNA NOTA · MAZO DE MADERA · ¡QUE NO SE ESCAPEN!'], badge: 'FERIA · MAZO DE MADERA · TOPOS Y XILÓFONO',
    },
  };

  // ── Objects on the belt ──────────────────────────────────────────────────────────────────────────
  function cymbal(c, cx, cy, rx, ry, rot, tint, split) {
    c.save(); c.translate(cx, cy); c.rotate(rot);
    const g = c.createRadialGradient(-rx * 0.3, -ry * 0.3, 1, 0, 0, Math.max(2, rx)); g.addColorStop(0, '#fff0b8'); g.addColorStop(0.5, '#e8b84a'); g.addColorStop(1, '#a8741c');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(80,50,10,.45)'; c.lineWidth = 0.8; for (const f of [0.78, 0.55]) { c.beginPath(); c.ellipse(0, 0, rx * f, ry * f, 0, 0, TAU); c.stroke(); }
    c.fillStyle = '#ffe9a0'; c.beginPath(); c.ellipse(0, 0, rx * 0.16, ry * 0.2, 0, 0, TAU); c.fill();
    c.lineWidth = 1.7; c.strokeStyle = rgba(tint, 0.95); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, split ? Math.PI * 0.5 : 0, split ? Math.PI * 1.5 : TAU); c.stroke();
    if (split) { c.strokeStyle = rgba(split, 0.95); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.5, Math.PI * 0.5); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-rx * 0.38, -ry * 0.34, rx * 0.22, ry * 0.12, -0.3, 0, TAU); c.fill();
    c.restore();
  }
  // Two bongos with different heads, a kick, a hi-hat and a combined kick with both input colors.
  function drumToken(c, w, h, col, opts) {
    const lane = opts.lane ?? 0, split = opts.splitColor, kind = split ? 'kick' : ['low', 'high', 'kick', 'hat'][lane % 4], rx = w * 0.46, ry = Math.max(3, h * 0.13);
    const shell = (x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, mixHex(col, '#0a0612', 0.5)); g.addColorStop(0.28, mixHex(col, '#ffffff', 0.32)); g.addColorStop(0.62, split || col); g.addColorStop(1, mixHex(split || col, '#0a0612', 0.55)); return g; };
    const head = (hx, hy, hrx, hry) => { const g = c.createRadialGradient(hx - hrx * 0.3, hy - hry * 0.3, 1, hx, hy, Math.max(2, hrx)); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#d9d0bd'); c.fillStyle = g; c.beginPath(); c.ellipse(hx, hy, hrx, hry, 0, 0, TAU); c.fill(); c.strokeStyle = '#e8edf2'; c.lineWidth = 1.7; c.stroke(); };
    if (kind === 'low' || kind === 'high') {
      const high = kind === 'high', bodyH = h * 0.63, top = -h * 0.36, r = rx * (high ? 0.82 : 1);
      c.fillStyle = shell(-r, r); c.beginPath(); c.ellipse(0, top + bodyH, r * 0.76, ry, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(-r, top); c.lineTo(r, top); c.lineTo(r * 0.76, top + bodyH); c.lineTo(-r * 0.76, top + bodyH); c.closePath(); c.fill();
      c.fillStyle = '#cfd8e0'; for (let i = 0; i < 3; i++) c.fillRect((i - 1) * r * 0.54 - 1, top + 3, 2, bodyH - 4);
      head(0, top, r, ry); c.strokeStyle = rgba(col, 0.6); c.lineWidth = 1; c.beginPath(); c.ellipse(0, top, r * 0.62, ry * 0.62, 0, 0, TAU); c.stroke();
    } else if (kind === 'kick') {
      const r = Math.min(w, h) * 0.52;
      c.fillStyle = shell(-r, r); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = '#cfd8e0'; c.lineWidth = 1.6; c.stroke();
      head(0, 0, r * 0.74, r * 0.74); c.strokeStyle = rgba(col, 0.8); c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, r * 0.46, 0, TAU); c.stroke();
      c.fillStyle = rgba(col, 0.9); c.beginPath(); c.arc(0, 0, r * 0.24, split ? Math.PI / 2 : 0, split ? 3 * Math.PI / 2 : TAU); c.closePath(); c.fill();
      if (split) { c.fillStyle = split; c.beginPath(); c.arc(0, 0, r * 0.24, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill(); }
      c.fillStyle = '#cfd8e0'; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; c.fillRect(Math.cos(a) * r * 0.9 - 0.9, Math.sin(a) * r * 0.9 - 0.9, 1.8, 1.8); }
    } else {
      const R = w * 0.5;
      c.strokeStyle = '#7d8a96'; c.lineWidth = Math.max(1.4, w * 0.04); c.beginPath(); c.moveTo(0, -h * 0.05); c.lineTo(0, h * 0.5); c.stroke();
      cymbal(c, 0, h * 0.08, R, Math.max(2.5, R * 0.2), 0, col); cymbal(c, 0, -h * 0.1, R, Math.max(2.5, R * 0.2), 0, col);
    }
  }

  // A mole popping out of the ground. `pop` 0 is a moving mound of soil, 1 is the whole mole; `squish` flattens it and sets the stars spinning.
  function moleToken(c, w, h, col, opts) {
    const s = Math.min(w, h * 1.18) * 0.5, pop = clamp(opts.pop ?? 1), squish = opts.squish || 0, split = opts.splitColor, gold = !!split, y0 = s * 0.8;
    const dirt = c.createLinearGradient(0, y0 - s * 0.5, 0, y0 + s * 0.3); dirt.addColorStop(0, '#8a5a33'); dirt.addColorStop(1, '#4b2e17');
    const mound = k => { c.fillStyle = dirt; c.beginPath(); c.ellipse(0, y0, s * (0.55 + 0.35 * k), s * (0.2 + 0.28 * k), 0, Math.PI, TAU); c.closePath(); c.fill(); c.strokeStyle = 'rgba(30,16,6,.5)'; c.lineWidth = 1.2; c.stroke(); };
    if (pop < 0.28) {
      const k = pop / 0.28; mound(0.3 + k * 0.7);
      c.fillStyle = '#6b4423'; for (const [dx, dy, r0] of [[-0.55, 0.1, 0.1], [0.5, 0.05, 0.12], [-0.2, -0.28, 0.08]]) { c.beginPath(); c.arc(dx * s * (0.6 + k), y0 + dy * s - k * s * 0.18, r0 * s, 0, TAU); c.fill(); }
      return;
    }
    c.fillStyle = '#24140a'; c.beginPath(); c.ellipse(0, y0, s * 0.78, s * 0.26, 0, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.rect(-w * 1.2, -h * 2.2, w * 2.4, h * 2.2 + y0 + s * 0.02); c.clip();
    c.translate(0, (1 - easeOut(clamp((pop - 0.28) / 0.72))) * s * 1.7);
    const bodyCol = gold ? ['#ffe27a', '#e8b02a', '#9a6a10'] : ['#a46c3c', '#7a4a26', '#4a2a14'], body = c.createRadialGradient(-s * 0.25, -s * 0.4, 1, 0, 0, s);
    body.addColorStop(0, bodyCol[0]); body.addColorStop(0.55, bodyCol[1]); body.addColorStop(1, bodyCol[2]);
    c.fillStyle = body; c.beginPath(); c.ellipse(0, -s * 0.05, s * 0.8, s * 0.9, 0, 0, TAU); c.fill(); c.strokeStyle = '#3b2412'; c.lineWidth = 1.3; c.stroke();
    c.fillStyle = 'rgba(255,226,190,.22)'; c.beginPath(); c.ellipse(0, s * 0.25, s * 0.5, s * 0.45, 0, 0, TAU); c.fill();
    for (const sg of [-1, 1]) { c.fillStyle = bodyCol[1]; c.beginPath(); c.arc(sg * s * 0.6, -s * 0.62, s * 0.17, 0, TAU); c.fill(); c.fillStyle = '#ff9ab8'; c.beginPath(); c.arc(sg * s * 0.6, -s * 0.62, s * 0.09, 0, TAU); c.fill(); }
    for (const sg of [-1, 1]) {
      if (squish > 0.2) { c.strokeStyle = '#1b0e06'; c.lineWidth = Math.max(1.2, s * 0.08); c.beginPath(); c.moveTo(sg * s * 0.14, -s * 0.28); c.lineTo(sg * s * 0.36, -s * 0.18); c.lineTo(sg * s * 0.14, -s * 0.08); c.stroke(); }
      else { c.fillStyle = '#1b0e06'; c.beginPath(); c.arc(sg * s * 0.28, -s * 0.18, s * 0.11, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(sg * s * 0.25, -s * 0.22, s * 0.04, 0, TAU); c.fill(); }
      c.fillStyle = '#ffd0b0'; c.beginPath(); c.ellipse(sg * s * 0.78, s * 0.34, s * 0.16, s * 0.12, sg * 0.5, 0, TAU); c.fill(); c.strokeStyle = '#7a4a26'; c.lineWidth = 0.9; c.stroke();
    }
    c.fillStyle = '#ff8fb0'; c.beginPath(); c.ellipse(0, s * 0.1, s * 0.21, s * 0.16, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-s * 0.06, s * 0.05, s * 0.06, s * 0.04, 0, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-s * 0.08, s * 0.26, s * 0.07, s * 0.12); c.fillRect(s * 0.01, s * 0.26, s * 0.07, s * 0.12); c.strokeStyle = '#6b3a20'; c.lineWidth = 0.8; c.strokeRect(-s * 0.08, s * 0.26, s * 0.07, s * 0.12); c.strokeRect(s * 0.01, s * 0.26, s * 0.07, s * 0.12);
    // hard hat: the lane colour (a clap is two-tone) with a little lamp
    const hat = (x0, x1, tint) => { c.save(); c.beginPath(); c.rect(x0, -s * 1.4, x1 - x0, s * 1.2); c.clip(); c.fillStyle = tint; c.beginPath(); c.arc(0, -s * 0.66, s * 0.52, Math.PI, 0); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-s * 0.18, -s * 0.9, s * 0.16, s * 0.07, -0.4, 0, TAU); c.fill(); c.restore(); };
    if (split) { hat(-s, 0, col); hat(0, s, split); } else hat(-s, s, col);
    c.fillStyle = mixHex(split ? col : col, '#000000', 0.35); rr(c, -s * 0.66, -s * 0.68, s * 1.32, s * 0.12, s * 0.05); c.fill();
    c.fillStyle = '#fff6b0'; c.beginPath(); c.arc(0, -s * 0.86, s * 0.1, 0, TAU); c.fill();
    if (squish > 0.2) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.4; c.fillStyle = '#ffe45c'; c.beginPath(); for (let k = 0; k < 10; k++) { const r0 = k % 2 ? s * 0.05 : s * 0.12, aa = -Math.PI / 2 + k * Math.PI / 5; c.lineTo(Math.cos(a) * s * 0.6 + Math.cos(aa) * r0, -s * 1.28 + Math.sin(a) * s * 0.12 + Math.sin(aa) * r0); } c.closePath(); c.fill(); }
    c.restore();
    c.strokeStyle = '#5a3a1f'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, y0, s * 0.78, s * 0.26, 0, 0, Math.PI); c.stroke();
    c.fillStyle = '#6b4423'; for (const [dx, dy, r0] of [[-0.8, 0.05, 0.11], [0.74, 0.0, 0.13], [-0.62, 0.2, 0.08]]) { c.beginPath(); c.arc(dx * s, y0 + dy * s, r0 * s, 0, TAU); c.fill(); }
  }
  function unit(edition, c, w, h, depth, col, opts) { if (edition === 'drums') drumToken(c, w, h, col, opts); else if (edition === 'mole') moleToken(c, w, h, col, opts); }

  // ── Backdrop scenery (painted once into the cached backdrop) ─────────────────────────────────────
  function sceneryDrums(b, k) {
    const { w, h, u, center, beltH, floorTop } = k, top = Math.max(8, 8 * u), bandBottom = center - beltH / 2 - 14 * u;
    const haze = b.createRadialGradient(w * 0.5, top, 10, w * 0.5, top + 40 * u, w * 0.7); haze.addColorStop(0, 'rgba(139,108,255,.22)'); haze.addColorStop(1, 'rgba(11,10,20,0)'); b.fillStyle = haze; b.fillRect(0, 0, w, floorTop);
    b.fillStyle = 'rgba(139,108,255,.045)'; const cell = Math.max(10, 14 * u); for (let yy = top + 22 * u, row = 0; yy < bandBottom - 4 * u; yy += cell, row++) for (let xx = (row % 2) * cell / 2; xx < w; xx += cell) b.fillRect(xx, yy, cell - 3, cell - 3);
    // truss with par cans and a faint light cone under each
    b.strokeStyle = '#2d2548'; b.lineWidth = Math.max(2, 3.5 * u); b.beginPath(); b.moveTo(0, top); b.lineTo(w, top); b.stroke();
    b.lineWidth = Math.max(1, 1.2 * u); b.beginPath(); for (let xx = 0; xx < w; xx += 16 * u) { b.moveTo(xx, top); b.lineTo(xx + 8 * u, top + 7 * u); b.lineTo(xx + 16 * u, top); } b.stroke();
    const tints = ['#ffb347', '#8b6cff', '#ff4d8d', '#4dd8ff'];
    for (let i = 0, xx = 36 * u; xx < w - 20 * u; i++, xx += 84 * u) {
      const tint = tints[i % 4], cone = b.createLinearGradient(0, top + 10 * u, 0, bandBottom + 20 * u); cone.addColorStop(0, rgba(tint, 0.13)); cone.addColorStop(1, rgba(tint, 0));
      b.fillStyle = cone; b.beginPath(); b.moveTo(xx - 4 * u, top + 10 * u); b.lineTo(xx + 4 * u, top + 10 * u); b.lineTo(xx + 30 * u, bandBottom + 20 * u); b.lineTo(xx - 30 * u, bandBottom + 20 * u); b.closePath(); b.fill();
      b.fillStyle = '#17122a'; rr(b, xx - 7 * u, top + 2 * u, 14 * u, 11 * u, 2 * u); b.fill(); b.fillStyle = tint; b.beginPath(); b.ellipse(xx, top + 13 * u, 5 * u, 2.2 * u, 0, 0, TAU); b.fill();
    }
    // amp stacks at both ends
    const aw = Math.min(44 * u, w * 0.07), ah = Math.max(30 * u, Math.min(78 * u, bandBottom - top - 24 * u));
    for (const side of [0, 1]) {
      const ax = side ? w - aw - 6 * u : 6 * u, ay = bandBottom - ah;
      for (let cab = 0; cab < 2; cab++) {
        const cy0 = ay + cab * ah / 2; b.fillStyle = '#0f0c1a'; rr(b, ax, cy0, aw, ah / 2 - 1.5 * u, 3 * u); b.fill(); b.strokeStyle = '#2d2548'; b.lineWidth = Math.max(1, 1.2 * u); b.stroke();
        const sr = Math.min(aw * 0.34, ah / 4 * 0.78); b.fillStyle = '#1a1530'; b.beginPath(); b.arc(ax + aw / 2, cy0 + ah / 4 - 0.8 * u, sr, 0, TAU); b.fill(); b.strokeStyle = '#4a4068'; b.stroke();
        b.fillStyle = '#0a0812'; b.beginPath(); b.arc(ax + aw / 2, cy0 + ah / 4 - 0.8 * u, sr * 0.4, 0, TAU); b.fill();
      }
    }
    // stage floor: planks that converge, lit from the front by a magenta footlight
    b.fillStyle = '#120d1c'; b.fillRect(0, floorTop, w, h - floorTop);
    b.strokeStyle = 'rgba(180,150,255,.07)'; b.lineWidth = 1; for (let x = -h; x < w + h; x += Math.max(34, 52 * u)) { b.beginPath(); b.moveTo(w / 2 + (x - w / 2) * 0.42, floorTop); b.lineTo(x, h); b.stroke(); }
    for (let step = 0, y = floorTop; y < h; step++, y += Math.max(12, (14 + step * 5) * u)) { b.beginPath(); b.moveTo(0, y); b.lineTo(w, y); b.stroke(); }
    const foot = b.createLinearGradient(0, floorTop, 0, h); foot.addColorStop(0, 'rgba(255,77,141,0)'); foot.addColorStop(1, 'rgba(255,77,141,.16)'); b.fillStyle = foot; b.fillRect(0, floorTop, w, h - floorTop);
  }
  function sceneryMole(b, k) {
    const { w, h, u, center, beltH, floorTop, playing } = k, bandBottom = center - beltH / 2 - 14 * u;
    for (let i = 0; i < 46; i++) { const r0 = (0.5 + hash(i, 3) * 1.1) * Math.max(0.8, u); b.fillStyle = `rgba(255,248,214,${0.25 + hash(i, 4) * 0.4})`; b.beginPath(); b.arc(hash(i, 1) * w, 6 * u + hash(i, 2) * Math.max(10, bandBottom - 30 * u) * 0.8, r0, 0, TAU); b.fill(); }
    const mx = w * 0.1, my = Math.max(26, bandBottom * 0.42), mg = b.createRadialGradient(mx, my, 2, mx, my, 34 * u); mg.addColorStop(0, 'rgba(255,241,184,.35)'); mg.addColorStop(1, 'rgba(255,241,184,0)'); b.fillStyle = mg; b.fillRect(mx - 40 * u, my - 40 * u, 80 * u, 80 * u);
    b.fillStyle = '#fff1b8'; b.beginPath(); b.arc(mx, my, 11 * u, 0, TAU); b.fill(); b.fillStyle = 'rgba(14,29,42,.85)'; b.beginPath(); b.arc(mx + 5 * u, my - 2 * u, 9 * u, 0, TAU); b.fill();
    // far hills and a ferris wheel
    b.fillStyle = '#12281a'; b.beginPath(); b.moveTo(0, floorTop); for (let xx = 0; xx <= w + 12; xx += 12) b.lineTo(xx, floorTop - 14 * u - Math.sin(xx / (60 * u)) * 8 * u - Math.sin(xx / (23 * u) + 1) * 3 * u); b.lineTo(w, floorTop); b.closePath(); b.fill();
    const fr = Math.min(58 * u, Math.max(16, bandBottom - 20 * u) * 0.5), fx = w * 0.84, fy = bandBottom - fr - 2 * u;
    b.strokeStyle = 'rgba(255,214,120,.3)'; b.lineWidth = Math.max(1, 1.4 * u); b.beginPath(); b.arc(fx, fy, fr, 0, TAU); b.stroke(); b.beginPath(); b.arc(fx, fy, fr * 0.72, 0, TAU); b.stroke();
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; b.beginPath(); b.moveTo(fx, fy); b.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr); b.stroke(); b.globalAlpha = 0.6; b.fillStyle = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff'][i % 4]; b.fillRect(fx + Math.cos(a) * fr - 2.4 * u, fy + Math.sin(a) * fr - 2 * u, 4.8 * u, 4 * u); b.globalAlpha = 1; }
    b.beginPath(); b.moveTo(fx, fy); b.lineTo(fx - fr * 0.35, fy + fr * 1.1); b.moveTo(fx, fy); b.lineTo(fx + fr * 0.35, fy + fr * 1.1); b.stroke();
    // striped awning across the top (the title text takes its place before the game starts)
    if (playing) { const aw = 26 * u, ah = Math.max(12, 16 * u); for (let i = 0, xx = 0; xx < w; i++, xx += aw) { b.fillStyle = i % 2 ? '#f6ecd6' : '#c8452d'; b.fillRect(xx, 0, aw + 1, ah); b.beginPath(); b.arc(xx + aw / 2, ah, aw / 2, 0, Math.PI); b.fill(); } b.fillStyle = 'rgba(0,0,0,.28)'; b.fillRect(0, ah + aw / 2 - 1, w, 3); }
    const ground = b.createLinearGradient(0, floorTop, 0, h); ground.addColorStop(0, '#2c5a22'); ground.addColorStop(0.22, '#1f3d19'); ground.addColorStop(1, '#14100a'); b.fillStyle = ground; b.fillRect(0, floorTop, w, h - floorTop);
    b.fillStyle = '#6fd85a'; for (let xx = 0; xx < w; xx += 7 * u) { const bh = (3 + (xx / (7 * u) * 7) % 5) * u; b.beginPath(); b.moveTo(xx, floorTop + 2); b.lineTo(xx + 2 * u, floorTop - bh); b.lineTo(xx + 4 * u, floorTop + 2); b.closePath(); b.fill(); }
    for (let i = 0; i < 14; i++) { const fx2 = hash(i, 11) * w, fy2 = floorTop + 6 * u + hash(i, 12) * Math.max(4, h - floorTop - 10 * u); b.fillStyle = ['#ff5964', '#ffe047', '#ffffff', '#ff9ec8'][i % 4]; b.beginPath(); b.arc(fx2, fy2, 1.8 * u, 0, TAU); b.fill(); }
  }
  // Classic with its songs (7.17.0): the industrial hall keeps its trusses and gains lighting with a point of view. "Turno nocturno": caged sodium
  // lamps and a wall clock at three in the morning. "Doble turno": a cyan floodlight for one shift and a magenta one for the other.
  function sceneryClassic(b, k) {
    const { w, u, center, beltH, players, playing } = k, bandBottom = center - beltH / 2 - 14 * u, top = Math.max(10, 10 * u);
    if (players === 2) {
      for (const [side, tint, letter] of [[0, '#7ce8ff', 'A'], [1, '#ff6bd6', 'B']]) {
        const x0 = side ? w * 0.5 : 0, x1 = side ? w : w * 0.5, cx = (x0 + x1) / 2, cone = b.createLinearGradient(0, top, 0, bandBottom + 40 * u); cone.addColorStop(0, rgba(tint, 0.17)); cone.addColorStop(1, rgba(tint, 0));
        b.fillStyle = cone; b.beginPath(); b.moveTo(cx - 14 * u, top); b.lineTo(cx + 14 * u, top); b.lineTo(x1 - 20 * u, bandBottom + 40 * u); b.lineTo(x0 + 20 * u, bandBottom + 40 * u); b.closePath(); b.fill();
        b.fillStyle = '#10161f'; rr(b, cx - 16 * u, top - 2 * u, 32 * u, 12 * u, 3 * u); b.fill(); b.fillStyle = tint; b.beginPath(); b.ellipse(cx, top + 10 * u, 11 * u, 3 * u, 0, 0, TAU); b.fill();
        if (playing) { b.save(); b.shadowColor = tint; b.shadowBlur = 10 * u; b.fillStyle = tint; b.font = `800 ${Math.round(22 * u)}px Manrope, sans-serif`; b.textAlign = 'center'; b.fillText(letter, cx, top + 40 * u); b.restore(); }
      }
      return;
    }
    for (let i = 0, x = w * 0.12; x < w; i++, x += w * 0.19) {
      const g = b.createRadialGradient(x, top + 12 * u, 2, x, top + 12 * u, 70 * u); g.addColorStop(0, 'rgba(255,185,92,.30)'); g.addColorStop(1, 'rgba(255,185,92,0)'); b.fillStyle = g; b.fillRect(x - 70 * u, top, 140 * u, Math.max(20, bandBottom - top + 30 * u));
      b.strokeStyle = '#3b4a57'; b.lineWidth = Math.max(1, 1.4 * u); b.beginPath(); b.moveTo(x, 0); b.lineTo(x, top + 4 * u); b.stroke();
      b.fillStyle = '#ffcf7a'; b.beginPath(); b.ellipse(x, top + 11 * u, 6 * u, 4.6 * u, 0, 0, TAU); b.fill(); b.strokeStyle = '#3b4a57'; for (let c = -1; c <= 1; c++) { b.beginPath(); b.ellipse(x, top + 11 * u, Math.abs(c) * 3 * u + 0.6 * u, 4.6 * u, 0, 0, TAU); b.stroke(); }
    }
    if (playing) { const cx = w * 0.78, cy = Math.max(44, bandBottom * 0.5), r = 15 * u; b.fillStyle = '#10161f'; b.beginPath(); b.arc(cx, cy, r + 2 * u, 0, TAU); b.fill(); b.fillStyle = '#e8eef3'; b.beginPath(); b.arc(cx, cy, r, 0, TAU); b.fill(); b.strokeStyle = '#10161f'; b.lineWidth = Math.max(1, 1.4 * u); b.beginPath(); b.moveTo(cx, cy); b.lineTo(cx, cy - r * 0.72); b.moveTo(cx, cy); b.lineTo(cx + r * 0.5, cy); b.stroke(); b.fillStyle = '#c4422a'; b.beginPath(); b.arc(cx, cy, 1.6 * u, 0, TAU); b.fill(); }
  }
  function scenery(edition, b, k) { if (edition === 'drums') sceneryDrums(b, k); else if (edition === 'mole') sceneryMole(b, k); }

  // Belt texture: one repeating tile.
  function cleat(edition, t, step, trackH) {
    const hh = trackH - 2;
    if (edition === 'drums') { t.fillStyle = 'rgba(255,154,46,0.10)'; t.fillRect(0, 0, step * 0.5, hh); t.strokeStyle = 'rgba(255,255,255,0.12)'; t.lineWidth = 1; t.beginPath(); t.moveTo(step * 0.5, 0); t.lineTo(step * 0.5, hh); t.stroke(); t.fillStyle = 'rgba(255,215,160,0.2)'; t.beginPath(); t.arc(step * 0.8, hh / 2, 1.6, 0, TAU); t.fill(); }
    else { t.fillStyle = 'rgba(30,16,6,0.25)'; t.fillRect(0, 0, step * 0.45, hh); t.fillStyle = 'rgba(200,170,120,.2)'; t.fillRect(step * 0.2, 4, 3, 2); t.strokeStyle = 'rgba(123,216,106,0.4)'; t.lineWidth = 1.4; t.beginPath(); t.moveTo(step * 0.6, hh - 1); t.lineTo(step * 0.55, hh - 6); t.moveTo(step * 0.64, hh - 1); t.lineTo(step * 0.7, hh - 7); t.stroke(); }
  }

  // The arch where objects enter on the left: a stage curtain, a wooden gate.
  function hood(edition, c, k) {
    const { left, u, hoodY, hoodW, hoodH, sway } = k, x0 = left - 6 * u;
    if (edition === 'drums') {
      c.fillStyle = '#5a0f1c'; rr(c, x0, hoodY, hoodW, hoodH, 4 * u); c.fill();
      for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#7a1426' : '#4a0b16'; c.fillRect(x0 + i * hoodW / 4, hoodY + 4 * u, hoodW / 4, hoodH - 8 * u); }
      c.fillStyle = '#e0b04a'; rr(c, x0 - 2 * u, hoodY - 4 * u, hoodW + 4 * u, 7 * u, 3 * u); c.fill();
      c.strokeStyle = '#e0b04a'; c.lineWidth = Math.max(1.2, 1.6 * u); c.beginPath(); c.moveTo(x0 + hoodW - 2 * u, hoodY + 6 * u); c.quadraticCurveTo(x0 + hoodW + sway, hoodY + hoodH * 0.4, x0 + hoodW + sway * 1.3, hoodY + hoodH * 0.72); c.stroke();
    } else {
      c.fillStyle = '#6b4423'; for (let i = 0; i < 3; i++) { rr(c, x0 + i * hoodW / 3, hoodY + 2 * u + (i === 1 ? 4 * u : 0), hoodW / 3 - 2 * u, hoodH - 2 * u, 4 * u); c.fill(); }
      c.strokeStyle = '#3b2412'; c.lineWidth = Math.max(1, 1.2 * u); for (let i = 0; i < 3; i++) { rr(c, x0 + i * hoodW / 3, hoodY + 2 * u + (i === 1 ? 4 * u : 0), hoodW / 3 - 2 * u, hoodH - 2 * u, 4 * u); c.stroke(); }
      c.fillStyle = '#7bd86a'; for (let i = 0; i < 8; i++) { const gx = x0 + (i + 0.5) * hoodW / 8; c.beginPath(); c.moveTo(gx - 2 * u, hoodY + hoodH); c.lineTo(gx + sway * 0.1, hoodY + hoodH - 8 * u - (i % 3) * 2 * u); c.lineTo(gx + 2 * u, hoodY + hoodH); c.closePath(); c.fill(); }
      c.fillStyle = '#c8452d'; c.fillRect(x0 + hoodW - 4 * u + sway * 0.5, hoodY + 8 * u, 5 * u, hoodH * 0.5);
    }
  }

  // The actuator above each lane: a drumstick that falls on the drum, a mallet that smashes the mole. `k` carries the stage's own geometry.
  function piston(edition, c, k) {
    const { x, headY, bodyW, bodyH, tipY, shoeW, shoeH, armColor, ledOn, u } = k;
    if (edition === 'drums') {
      c.fillStyle = '#1c1530'; rr(c, x - bodyW * 0.5, headY, bodyW, bodyH * 0.86, 4 * u); c.fill(); c.strokeStyle = '#ff9a2e'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = armColor; rr(c, x - bodyW * 0.5 + 3 * u, headY + 8 * u, bodyW - 6 * u, 5 * u, 2); c.fill();
      c.fillStyle = ledOn ? '#ffd7a0' : '#3a2f58'; c.beginPath(); c.arc(x, headY + bodyH * 0.58, Math.max(2, 2.6 * u), 0, TAU); c.fill();
      const top = headY + bodyH * 0.86, wood = Math.max(3, 4.2 * u);
      c.strokeStyle = '#6b4a2a'; c.lineWidth = wood + 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, top); c.lineTo(x, tipY); c.stroke();
      c.strokeStyle = '#e6c48e'; c.lineWidth = wood - 0.6; c.beginPath(); c.moveTo(x, top); c.lineTo(x, tipY); c.stroke(); c.lineCap = 'butt';
      c.fillStyle = '#f7e6c6'; c.beginPath(); c.arc(x, tipY, Math.max(3.4, shoeW * 0.12), 0, TAU); c.fill(); c.strokeStyle = '#6b4a2a'; c.lineWidth = 1; c.stroke();
    } else {
      c.fillStyle = '#6b4423'; rr(c, x - bodyW * 0.52, headY, bodyW * 1.04, bodyH * 0.8, 5 * u); c.fill(); c.strokeStyle = '#c8452d'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = armColor; rr(c, x - bodyW * 0.32, headY + 6 * u, bodyW * 0.64, 5 * u, 2); c.fill();
      c.fillStyle = ledOn ? '#fff3a8' : '#3b2412'; c.beginPath(); c.arc(x, headY + bodyH * 0.56, Math.max(2, 2.4 * u), 0, TAU); c.fill();
      const top = headY + bodyH * 0.8, mh = Math.max(8, shoeH * 1.7), mw = shoeW * 1.18;
      c.strokeStyle = '#5a3a1f'; c.lineWidth = Math.max(3, 4 * u) + 1.4; c.beginPath(); c.moveTo(x, top); c.lineTo(x, tipY - mh * 0.4); c.stroke(); c.strokeStyle = '#d9a866'; c.lineWidth = Math.max(3, 4 * u) - 0.6; c.stroke();
      const head = c.createLinearGradient(0, tipY - mh, 0, tipY); head.addColorStop(0, '#d9a866'); head.addColorStop(1, '#8a5a2a'); c.fillStyle = head; rr(c, x - mw / 2, tipY - mh * 0.7, mw, mh, 5 * u); c.fill(); c.strokeStyle = '#3b2412'; c.lineWidth = 1.3; c.stroke();
      c.fillStyle = armColor; c.fillRect(x - mw / 2, tipY - mh * 0.7, mw * 0.16, mh); c.fillRect(x + mw / 2 - mw * 0.16, tipY - mh * 0.7, mw * 0.16, mh);
    }
  }

  // Menu card props: the little scene behind the two (or four) objects, and the strokes that fall on them.
  function previewProps(edition, c, k) {
    const { w, h, u, objY, xs, hits } = k;
    if (edition === 'drums') {
      c.fillStyle = '#17122a'; c.fillRect(0, 0, w, h * 0.07); const tints = ['#ffb347', '#8b6cff', '#ff4d8d', '#4dd8ff'];
      for (let i = 0; i < 4; i++) { const px = w * (0.12 + i * 0.25), g = c.createLinearGradient(0, 0, 0, h * 0.4); g.addColorStop(0, rgba(tints[i], 0.22)); g.addColorStop(1, rgba(tints[i], 0)); c.fillStyle = g; c.beginPath(); c.moveTo(px - 3 * u, h * 0.07); c.lineTo(px + 3 * u, h * 0.07); c.lineTo(px + 22 * u, h * 0.42); c.lineTo(px - 22 * u, h * 0.42); c.closePath(); c.fill(); c.fillStyle = tints[i]; c.beginPath(); c.ellipse(px, h * 0.075, 4 * u, 1.8 * u, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#0f0c1a'; for (const ax of [3 * u, w - 25 * u]) { rr(c, ax, h * 0.1, 22 * u, h * 0.3, 2 * u); c.fill(); c.fillStyle = '#1a1530'; c.beginPath(); c.arc(ax + 11 * u, h * 0.19, 6 * u, 0, TAU); c.arc(ax + 11 * u, h * 0.32, 6 * u, 0, TAU); c.fill(); c.fillStyle = '#0f0c1a'; }
      xs.forEach((px, i) => { const on = hits[i]; c.strokeStyle = '#6b4a2a'; c.lineWidth = 3.4 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, 0); c.lineTo(px, on ? objY - 8 * u : 16 * u); c.stroke(); c.strokeStyle = '#e6c48e'; c.lineWidth = 2 * u; c.stroke(); c.fillStyle = '#f7e6c6'; c.beginPath(); c.arc(px, on ? objY - 8 * u : 16 * u, 3.2 * u, 0, TAU); c.fill(); c.lineCap = 'butt'; });
    } else {
      const aw = 18 * u; for (let i = 0, xx = 0; xx < w; i++, xx += aw) { c.fillStyle = i % 2 ? '#f6ecd6' : '#c8452d'; c.fillRect(xx, 0, aw + 1, h * 0.06); c.beginPath(); c.arc(xx + aw / 2, h * 0.06, aw / 2, 0, Math.PI); c.fill(); }
      c.fillStyle = '#2c5a22'; c.fillRect(0, h * 0.62, w, h * 0.38); c.fillStyle = '#6fd85a'; for (let xx = 0; xx < w; xx += 6 * u) { c.beginPath(); c.moveTo(xx, h * 0.62 + 1); c.lineTo(xx + 1.6 * u, h * 0.62 - (2 + (xx / u) % 4) * u); c.lineTo(xx + 3.2 * u, h * 0.62 + 1); c.closePath(); c.fill(); }
      xs.forEach((px, i) => { if (!hits[i]) return; c.save(); c.translate(px + 4 * u, objY - 10 * u); c.rotate(0.12); c.strokeStyle = '#5a3a1f'; c.lineWidth = 3.4 * u; c.beginPath(); c.moveTo(0, 0); c.lineTo(10 * u, -34 * u); c.stroke(); c.fillStyle = '#c98f4e'; rr(c, -11 * u, -7 * u, 22 * u, 14 * u, 4 * u); c.fill(); c.strokeStyle = '#3b2412'; c.lineWidth = 1; c.stroke(); c.restore(); });
    }
  }

  // ── Effects ──────────────────────────────────────────────────────────────────────────────────────
  const FLIGHT = { sticks: 80, mallet: 110 };
  const TINTS = ['#ffb347', '#8b6cff', '#ff4d8d', '#4dd8ff'];
  // A mole peeking out of a hole in the top band: `k` is how far it has risen (0 hidden, 1 head and shoulders).
  function peekMole(c, x, y, u, k, hatCol) {
    const s = 11 * u; c.fillStyle = '#1d0f06'; c.beginPath(); c.ellipse(x, y, s * 1.15, s * 0.36, 0, 0, TAU); c.fill();
    if (k > 0.02) {
      c.save(); c.beginPath(); c.rect(x - s * 2, y - s * 3, s * 4, s * 3); c.clip(); const rise = (1 - clamp(k)) * s * 1.7;
      c.fillStyle = '#7a4a26'; c.beginPath(); c.ellipse(x, y - s * 0.55 + rise, s * 0.85, s * 0.95, 0, 0, TAU); c.fill(); c.fillStyle = hatCol; c.beginPath(); c.arc(x, y - s * 0.85 + rise, s * 0.55, Math.PI, 0); c.closePath(); c.fill();
      c.fillStyle = '#1b0e06'; for (const sg of [-1, 1]) { c.beginPath(); c.arc(x + sg * s * 0.3, y - s * 0.55 + rise, s * 0.1, 0, TAU); c.fill(); } c.fillStyle = '#ff8fb0'; c.beginPath(); c.ellipse(x, y - s * 0.32 + rise, s * 0.2, s * 0.14, 0, 0, TAU); c.fill(); c.restore();
    }
    c.strokeStyle = '#5a3a1f'; c.lineWidth = Math.max(1, 1.6 * u); c.beginPath(); c.ellipse(x, y, s * 1.15, s * 0.36, 0, 0, Math.PI); c.stroke();
  }
  const AMBIENT = {
    // Drum Session: par cans sweep on the beat, a crowd bobs in front of the stage and raises its hands in the choruses.
    stage(c, S) {
      const { w, u, L, beat, t } = S, band = L.bandH, n = Math.max(5, Math.floor(w / 150)), xs = S.slots(n);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const x = xs[i], a = Math.sin(beat * Math.PI / 2 + i * 1.3) * 0.34 + (S.mood === 'chorus' ? Math.sin(t * 0.004 + i) * 0.2 : 0), len = band * 1.25, tint = TINTS[(i + (S.bar | 0)) % 4], ex = x + Math.sin(a) * len;
        const g = c.createLinearGradient(x, 0, ex, len); g.addColorStop(0, rgba(tint, 0.2 * (0.5 + S.bass * 0.8))); g.addColorStop(1, rgba(tint, 0));
        c.fillStyle = g; c.beginPath(); c.moveTo(x - 3 * u, 4 * u); c.lineTo(x + 3 * u, 4 * u); c.lineTo(ex + 26 * u, len); c.lineTo(ex - 26 * u, len); c.closePath(); c.fill(); glow(c, x, 6 * u, 14 * u, tint, 0.4 + 0.4 * S.pulse);
      }
      c.restore();
      const nc = Math.max(8, Math.floor(w / (26 * u)));
      c.fillStyle = '#07060d'; c.strokeStyle = '#07060d';
      for (let i = 0; i < nc; i++) {
        const x = (i + 0.5) * w / nc + (hash(i, 5) - 0.5) * 10 * u, bob = Math.sin(beat * Math.PI + i * 2.1) * 2.4 * u * (0.4 + S.fever), hy = band * 0.95 - 9 * u * (0.7 + hash(i, 7) * 0.5) - Math.abs(bob);
        c.beginPath(); c.arc(x, hy, 5.4 * u, 0, TAU); c.fill(); c.fillRect(x - 6.4 * u, hy + 5 * u, 12.8 * u, band * 0.35);
        if (S.mood === 'chorus' || S.fever > 0.45) { const up = Math.sin(beat * Math.PI + i) * 0.5 + 0.5; c.lineWidth = 2.4 * u; c.beginPath(); c.moveTo(x + 5 * u, hy + 6 * u); c.lineTo(x + 8 * u + Math.sin(t * 0.01 + i) * 3 * u, hy - 8 * u - up * 7 * u); c.stroke(); }
      }
    },
    // Topo Loco: string lights chasing on the beat, bunting, fireflies and a row of little moles peeking out of their holes.
    garden(c, S) {
      const { w, u, L, whole, t } = S, band = L.bandH, n = Math.max(10, Math.floor(w / (30 * u))), cols = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff', '#ff9248'], y0 = Math.max(8, 12 * u), sag = 10 * u;
      c.strokeStyle = 'rgba(20,12,6,.8)'; c.lineWidth = Math.max(1, 1.3 * u); c.beginPath(); c.moveTo(0, y0); c.quadraticCurveTo(w / 2, y0 + 2 * sag, w, y0); c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const tt = (i + 0.5) / n, x = w * tt, y = y0 + 4 * sag * tt * (1 - tt), on = (i + whole) % 3 === 0 ? 0.35 + 0.65 * S.pulse : 0.3; glow(c, x, y + 4 * u, 13 * u, cols[i % 5], 0.5 * on); }
      c.restore();
      for (let i = 0; i < n; i++) { const tt = (i + 0.5) / n, x = w * tt, y = y0 + 4 * sag * tt * (1 - tt); c.fillStyle = cols[i % 5]; c.beginPath(); c.ellipse(x, y + 4 * u, 2.4 * u, 3.2 * u, 0, 0, TAU); c.fill(); }
      const flags = Math.floor(n * 0.8); for (let i = 0; i < flags; i++) { const tt = (i + 0.5) / flags, x = w * tt, y = y0 + 4 * sag * tt * (1 - tt) + 12 * u, sw = Math.sin(t * 0.002 + i) * 1.6 * u; c.fillStyle = cols[(i + 2) % 5]; c.globalAlpha = 0.85; poly(c, [[x - 5 * u, y], [x + 5 * u, y], [x + sw, y + 9 * u]]); c.fill(); c.globalAlpha = 1; }
      for (let i = 0, nf = Math.round(14 * S.dens); i < nf; i++) { const x = (hash(i, 1) * w + Math.sin(t * 0.0007 + i) * 20 * u + w) % w, y = band * (0.3 + 0.5 * hash(i, 2)) + Math.sin(t * 0.0011 + i * 2) * 6 * u; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, 7 * u, '#d8ff7a', 0.35 + 0.35 * Math.sin(t * 0.003 + i)); c.restore(); }
      const xs = S.slots(5); for (let i = 0; i < 5; i++) peekMole(c, xs[i], band * 0.97, u, 0.16 + 0.1 * Math.sin(t * 0.002 + i * 1.7), cols[i % 5]);
    },
  };
  const REACT = {
    stage(c, S) {
      const { u, L, w, pal } = S, band = L.bandH, xs = S.slots(5); c.save(); c.globalCompositeOperation = 'lighter';
      const kick = S.drumEnv(['kick', 'deep-kick'], 240); if (kick > 0.04) for (const sx of [w * 0.035, w * 0.965]) { glow(c, sx, band * 0.6, 40 * u, pal.accent, 0.5 * kick); ring(c, sx, band * 0.6, (1 - kick) * 200, 200, 8 * u, 56 * u, 2.4 * u, '#ffd7a0', 0.8, 0.8 * kick); }
      const sn = S.drumEnv(['bongo-high', 'bongo-low'], 170); if (sn > 0.04) for (const x of xs) glow(c, x, 8 * u, 26 * u, '#ffffff', 0.5 * sn);
      const hat = S.drumEnv(['hihat', 'open-hat'], 110); if (hat > 0.05) for (let i = 0; i < 6; i++) glow(c, (i + 0.5) * w / 6, band * 0.3 * hash(S.whole, i) + 8 * u, 10 * u, pal.accent2, 0.5 * hat);
      const tom = S.drumEnv('tom', 240); if (tom > 0.04) { c.fillStyle = rgba(pal.accent2, 0.16 * tom); c.fillRect(0, band * 0.35, w, band * 0.12); }
      const deep = S.drumEnv('deep-kick', 420); if (deep > 0.03) { rays(c, w * 0.5, band * 0.3, (1 - deep) * 420, 420, 18, 14 * u, band * 1.3, '#ffe9a8', 2 * u, S.bar, 0.7); glow(c, w * 0.5, band * 0.3, 90 * u, '#ffd7a0', 0.4 * deep); }
      for (const ev of S.events('player', 260)) { const col = S.cfg.colors[ev.lane] || pal.accent; glow(c, S.hitX, band * 0.55, 46 * u, col, 0.55 * ev.k * ev.k); }
      c.restore();
    },
    garden(c, S) {
      const { u, L, w } = S, band = L.bandH, cols = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff', '#ff9248'], xs = S.slots(5);
      for (const ev of S.events('melody', 440)) { const i = Math.min(4, Math.floor(clamp((ev.pitch - 55) / 35) * 5)), k = ev.k; peekMole(c, xs[i], band * 0.97, u, 0.2 + 0.8 * Math.sin(clamp(1 - k) * Math.PI), cols[i % 5]); shape(c, 'star', xs[i] + Math.sin(ev.age * 0.02) * 9 * u, band * 0.55 - (1 - k) * 12 * u, 4 * u * k + 1.5 * u, ev.age * 0.01, '#ffe45c', k); c.globalAlpha = 1; }
      c.save(); c.globalCompositeOperation = 'lighter';
      const kick = S.drumEnv(['kick', 'tom'], 170); if (kick > 0.05) for (let i = 0; i < 8; i++) glow(c, w * (i + 0.5) / 8, 12 * u, 16 * u, cols[i % 5], 0.45 * kick);
      for (const ev of S.events('bass', 300)) glow(c, S.hitX, band * 0.4, 36 * u * ev.k + 8 * u, '#ffcf4a', 0.35 * ev.k);
      c.restore();
      const cym = S.drumEnv(['splash', 'crash'], 420); if (cym > 0.05) for (let i = 0; i < 16; i++) { const a = hash(S.bar, i) * TAU, r = (1 - cym) * (30 + hash(S.bar, i + 9) * 90) * u; shape(c, 'rect', w * 0.5 + Math.cos(a) * r, band * 0.5 + Math.sin(a) * r * 0.6 + (1 - cym) * 24 * u, 2.6 * u, a * 3 + S.t * 0.01, cols[i % 5], cym); } c.globalAlpha = 1;
    },
  };
  const ACTIONS = {
    // Drum Session: the drumstick of the glove flies to the object and strikes it, with a ring in the lane colour and a spray of sparks.
    sticks(c, S, a, E) {
      const { A, T, age, F, ok, u, col } = E, k = easeOut(clamp(age / F)), back = ok ? clamp((age - F - 100) / 140) : easeOut(clamp((age - F - 30) / 120)), reach = k * (1 - back), tip = lerp2(A, T, reach), ang = Math.atan2(T[1] - A[1], T[0] - A[0]), len = 52 * u;
      c.save(); c.lineCap = 'round';
      if (k < 1) for (let i = 1; i <= 2; i++) { const p2 = lerp2(A, T, easeOut(Math.max(0, k - i * 0.22))); c.strokeStyle = rgba(col, 0.18 / i); c.lineWidth = 5 * u; c.beginPath(); c.moveTo(p2[0] - Math.cos(ang) * len, p2[1] - Math.sin(ang) * len); c.lineTo(p2[0], p2[1]); c.stroke(); }
      const hx = tip[0] - Math.cos(ang) * len, hy = tip[1] - Math.sin(ang) * len;
      c.strokeStyle = '#6b4a2a'; c.lineWidth = 4.4 * u; c.beginPath(); c.moveTo(hx, hy); c.lineTo(tip[0], tip[1]); c.stroke(); c.strokeStyle = '#e6c48e'; c.lineWidth = 2.6 * u; c.beginPath(); c.moveTo(hx, hy); c.lineTo(tip[0], tip[1]); c.stroke();
      c.fillStyle = '#f7e6c6'; c.beginPath(); c.arc(tip[0], tip[1], 3.8 * u, 0, TAU); c.fill(); c.strokeStyle = '#6b4a2a'; c.lineWidth = 1; c.stroke(); c.restore();
      if (ok && age >= F * 0.9 && age < F + 320) { const ca = age - F * 0.9; ring(c, T[0], T[1], ca, 300, 4 * u, 36 * u, 2.2 * u, col, 0.55); particles(c, T[0], T[1], ca, { n: 8, seed: (a.at | 0) + a.lane, life: 360, speed: 300, spread: TAU, grav: 300, size: 1.5, shape: 'spark', colors: ['#fff1c8', '#ffb347', col], u }); }
      else if (!ok && age > F) ring(c, T[0], T[1], age - F, 220, 3 * u, 18 * u, 1.4 * u, '#9aa3ad', 0.5, 0.6);
    },
    // Topo Loco: a wooden mallet falls from above the target in an arc, flattens the mole and sets stars spinning over it.
    mallet(c, S, a, E) {
      const { T, age, F, ok, u, col } = E, kq = clamp(age / F), q = kq * kq, lift = clamp((age - F - (ok ? 120 : 40)) / 220), qq = q * (1 - lift * 0.92);
      const hx = T[0] + (1 - qq) * 30 * u, hy = T[1] + (1 - qq) * -78 * u - 4 * u * qq, theta = mix(0.9, 0.08, qq);
      c.save(); c.translate(hx, hy); c.rotate(theta);
      c.strokeStyle = '#5a3a1f'; c.lineWidth = 5.4 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -62 * u); c.stroke(); c.strokeStyle = '#d9a866'; c.lineWidth = 3.6 * u; c.stroke(); c.lineCap = 'butt';
      const head = c.createLinearGradient(0, -11 * u, 0, 11 * u); head.addColorStop(0, '#d9a866'); head.addColorStop(1, '#8a5a2a'); c.fillStyle = head; rr(c, -17 * u, -11 * u, 34 * u, 22 * u, 6 * u); c.fill(); c.strokeStyle = '#3b2412'; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = col; c.fillRect(-17 * u, -11 * u, 6 * u, 22 * u); c.fillRect(11 * u, -11 * u, 6 * u, 22 * u); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-9 * u, -8 * u, 18 * u, 3 * u); c.restore();
      if (age >= F && age < F + 700) {
        const ca = age - F; if (ok) { for (let i = 0; i < 3; i++) { const aa = ca * 0.012 + i * TAU / 3; shape(c, 'star', T[0] + Math.cos(aa) * 16 * u, T[1] - 26 * u + Math.sin(aa) * 5 * u, 4.4 * u, ca * 0.01, '#ffe45c', 1 - ca / 700); } c.globalAlpha = 1; }
        c.fillStyle = `rgba(255,243,168,${0.8 * (1 - ca / 180)})`; if (ca < 180) { star(c, T[0], T[1], (16 + 26 * easeOut(ca / 180)) * u, 8, 0.45, 0.2); c.fill(); }
        if (!ok) { c.fillStyle = `rgba(190,160,120,${0.5 * (1 - ca / 700)})`; for (const sg of [-1, 1]) { c.beginPath(); c.arc(T[0] + sg * (8 + ca * 0.03) * u, T[1] + 4 * u - ca * 0.01 * u, (3 + ca * 0.01) * u, 0, TAU); c.fill(); } }
      }
    },
  };
  const BURST = {
    drums(c, S, e, age, part, k) {
      const { u } = S, { x, y, c0, big, seed, perfect, pair } = k;
      particles(c, x, y, age, { n: Math.round(14 * big), seed, life: 600, speed: 360, spread: TAU, grav: 420, size: 1.8, shape: 'spark', colors: ['#fff1c8', '#ffb347', c0], u });
      ring(c, x, y, age, 380, 6 * u, 72 * u * big, 2.6 * u, c0, 0.5); ring(c, x, y, age, 520, 4 * u, 104 * u * big, 1.4 * u, '#ffd7a0', 0.5, 0.7);
      if (pair || perfect) rays(c, x, y, age, 380, pair ? 20 : 12, 12 * u, (pair ? 130 : 90) * u, '#fff1d4', 1.8 * u, seed, 0.6);
      if (pair) { particles(c, x, y, age, { n: 10, seed: seed + 4, life: 900, speed: 300, spread: Math.PI * 1.1, dir: -Math.PI / 2, grav: 700, size: 2.4, shape: 'rect', colors: ['#ffd15c', '#ffb347', '#fff1c8'], spin: 5, u }); }
    },
    dirt(c, S, e, age, part, k) {
      const { u } = S, { x, y, c0, big, seed, perfect } = k;
      particles(c, x, y, age, { n: Math.round(14 * big), seed, life: 800, speed: 340, spread: Math.PI * 1.1, dir: -Math.PI / 2, grav: 900, size: 3, shape: 'dot', colors: ['#6b4423', '#8a5a33', '#3b2412'], shrink: 1, u });
      particles(c, x, y, age, { n: perfect ? 8 : 4, seed: seed + 3, life: 900, speed: 240, spread: TAU, grav: 0, size: 3.2, shape: 'star', colors: ['#ffe45c', '#ffffff', c0], spin: 4, u });
      ring(c, x, y, age, 360, 6 * u, 64 * u * big, 2.4 * u, '#d9b27a', 0.5); if (age < 200) { c.globalAlpha = (1 - age / 200) * 0.5; c.fillStyle = '#3b2412'; star(c, x, y, (30 + 40 * easeOut(age / 200)) * u * big, 7, 0.42, hash(seed, 1)); c.fill(); c.globalAlpha = 1; }
    },
  };
  const MISS = {
    drums(c, S, e, age, k) { const { u } = S; particles(c, k.x, k.y, age, { n: 8, seed: k.seed, life: 700, speed: 220, spread: Math.PI, dir: Math.PI / 2, grav: 700, size: 1.8, shape: 'spark', colors: ['#9aa3ad', '#ffb347'], u }); },
    mole(c, S, e, age, k) { const { u } = S; for (let i = 0; i < 3; i++) shape(c, 'star', k.x + Math.cos(age * 0.012 + i * 2.1) * 20 * u, k.y - 36 * u + Math.sin(age * 0.012 + i * 2.1) * 6 * u, 4 * u, age * 0.01, '#ffe45c', 1 - k.k); c.globalAlpha = 1; particles(c, k.x, k.y, age, { n: 6, seed: k.seed, life: 800, speed: 200, spread: Math.PI, dir: -Math.PI / 2, grav: 800, size: 3, shape: 'dot', colors: ['#6b4423', '#3b2412'], u }); },
  };

  // The shared effect tables answer for these versions too (the stage and the press-move tests read them directly).
  Object.assign(FX.ACTIONS, ACTIONS); Object.assign(FX.FLIGHT, FLIGHT); Object.assign(FX.AMBIENT, AMBIENT);

  const api = { EDITIONS, has, TABLES, unit, scenery, sceneryClassic, cleat, hood, piston, previewProps, FLIGHT, AMBIENT, REACT, ACTIONS, BURST, MISS, peekMole };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatWorlds = api;
})(typeof window === 'undefined' ? globalThis : window);
