/* PALM BEAT set pieces (7.16.0): the output bins of each version as themed props instead of one plate recoloured.
   Painters draw once into a cached raster (see palm-beat-stage.js `raster`), so they cost nothing per frame.
   The stage keeps drawing the receiving mouth, colour bar, label and counter on top, so each prop leaves those areas calm. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.min(r, w / 2, h / 2)); else g.rect(x, y, w, h); };
  const hex = h => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(h || ''); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [200, 200, 200]; };
  const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
  const shade = (h, k) => { const [r, g, b] = hex(h), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; };
  // Room around the bin proper: lips, caps and fringes may extend past it. The stage places the sprite at (x - PAD.x, binY - PAD.top).
  const pad = u => ({ x: 7 * u, top: 15 * u, bottom: 5 * u });
  const cx = (x, w) => x + w / 2;

  const PAINTERS = {
    // Turno nocturno (Clásico 1P): a steel hopper under a caged sodium lamp, a hazard-striped lip and a riveted skirt.
    classic1(g, x, y, w, h, u) {
      const body = g.createLinearGradient(0, y, 0, y + h); body.addColorStop(0, '#3a5266'); body.addColorStop(0.5, '#233546'); body.addColorStop(1, '#111c27');
      rrect(g, x, y + 5 * u, w, h - 5 * u, 6 * u); g.fillStyle = body; g.fill();
      g.save(); rrect(g, x, y + 5 * u, w, h - 5 * u, 6 * u); g.clip();
      g.strokeStyle = 'rgba(190,220,240,.07)'; g.lineWidth = Math.max(1, 1 * u); for (let k = 1; k < 26; k++) { g.beginPath(); g.moveTo(x + w * k / 26, y); g.lineTo(x + w * k / 26, y + h); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(x + w * 0.86, y, w * 0.2, h); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + w * 0.05, y, 4 * u, h);
      // hazard columns down both sides, where the plate does not cover them
      for (const sx of [x, x + w - 9 * u]) { g.fillStyle = '#e8b52a'; g.fillRect(sx, y + 14 * u, 9 * u, h - 14 * u); g.fillStyle = '#10161c'; for (let k = -1; k < Math.ceil(h / (12 * u)); k++) { const yy = y + 14 * u + k * 12 * u; g.beginPath(); g.moveTo(sx, yy + 6 * u); g.lineTo(sx + 9 * u, yy); g.lineTo(sx + 9 * u, yy + 6 * u); g.lineTo(sx, yy + 12 * u); g.closePath(); g.fill(); } }
      // hazard lip: diagonal yellow and black stripes along the top edge
      g.fillStyle = '#e8b52a'; g.fillRect(x, y + 5 * u, w, 9 * u); g.fillStyle = '#10161c';
      for (let k = -2; k < Math.ceil(w / (14 * u)) + 2; k++) { g.beginPath(); g.moveTo(x + k * 14 * u, y + 14 * u); g.lineTo(x + k * 14 * u + 7 * u, y + 14 * u); g.lineTo(x + k * 14 * u + 14 * u, y + 5 * u); g.lineTo(x + k * 14 * u + 7 * u, y + 5 * u); g.closePath(); g.fill(); }
      g.restore();
      g.strokeStyle = '#0a1219'; g.lineWidth = 2 * u; rrect(g, x, y + 5 * u, w, h - 5 * u, 6 * u); g.stroke();
      g.fillStyle = '#6f8ea4'; for (const [px, py] of [[0.05, 0.3], [0.95, 0.3], [0.05, 0.92], [0.95, 0.92]]) { g.beginPath(); g.arc(x + w * px, y + h * py, 1.9 * u, 0, TAU); g.fill(); }
      // a caged sodium work-lamp on a bracket, with its warm glow
      const lx = x + 18 * u, ly = y - 5 * u, glow = g.createRadialGradient(lx, ly, 1, lx, ly, 34 * u); glow.addColorStop(0, 'rgba(255,186,84,.5)'); glow.addColorStop(1, 'rgba(255,186,84,0)');
      g.fillStyle = glow; g.fillRect(lx - 36 * u, ly - 30 * u, 72 * u, 64 * u);
      g.strokeStyle = '#8095a5'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(lx, y + 6 * u); g.lineTo(lx, ly + 5 * u); g.stroke();
      g.fillStyle = '#ffcf7a'; g.beginPath(); g.ellipse(lx, ly, 6.5 * u, 5 * u, 0, 0, TAU); g.fill();
      g.strokeStyle = '#3b4a57'; g.lineWidth = 1.2 * u; for (let k = -1; k <= 1; k++) { g.beginPath(); g.ellipse(lx, ly, Math.abs(k) * 3.2 * u + 0.6 * u, 5 * u, 0, 0, TAU); g.stroke(); }
    },
    // Doble turno (Clásico 2P): a twin-bay module, one cyan shift and one magenta shift under a split neon lintel.
    classic2(g, x, y, w, h, u, col, i) {
      const body = g.createLinearGradient(0, y, 0, y + h); body.addColorStop(0, '#1b2646'); body.addColorStop(1, '#0a1022');
      rrect(g, x, y + 4 * u, w, h - 4 * u, 8 * u); g.fillStyle = body; g.fill();
      g.save(); rrect(g, x, y + 4 * u, w, h - 4 * u, 8 * u); g.clip();
      // two lit bays with a glass sheen
      for (const [k, tint] of [[0, '#7ce8ff'], [1, '#ff6bd6']]) { const bx = x + w * (k ? 0.53 : 0.04), bw = w * 0.43, grad = g.createLinearGradient(0, y, 0, y + h); grad.addColorStop(0, rgba(tint, 0.34)); grad.addColorStop(1, rgba(tint, 0.06));
        rrect(g, bx, y + 18 * u, bw, h - 24 * u, 6 * u); g.fillStyle = grad; g.fill(); g.strokeStyle = rgba(tint, 0.6); g.lineWidth = 1.3 * u; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(bx + bw * 0.1, y + 20 * u); g.lineTo(bx + bw * 0.42, y + 20 * u); g.lineTo(bx + bw * 0.16, y + h - 8 * u); g.lineTo(bx + bw * 0.05, y + h - 8 * u); g.closePath(); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + w * 0.47, y + 12 * u, w * 0.06, h); g.restore();
      // split neon lintel: cyan on one side, magenta on the other, a status LED in each
      const half = (x0, x1, tint) => { g.fillStyle = tint; g.shadowColor = tint; g.shadowBlur = 8 * u; g.fillRect(x0, y + 4 * u, x1 - x0, 5 * u); g.shadowBlur = 0; };
      half(x + 5 * u, x + w / 2 - 1 * u, '#7ce8ff'); half(x + w / 2 + 1 * u, x + w - 5 * u, '#ff6bd6');
      g.lineWidth = 1.6 * u; g.strokeStyle = '#7ce8ff'; g.beginPath(); g.moveTo(x + w / 2, y + 5 * u); g.lineTo(x + 8 * u, y + 5 * u); g.quadraticCurveTo(x, y + 5 * u, x, y + 13 * u); g.lineTo(x, y + h - 8 * u); g.stroke();
      g.strokeStyle = '#ff6bd6'; g.beginPath(); g.moveTo(x + w / 2, y + 5 * u); g.lineTo(x + w - 8 * u, y + 5 * u); g.quadraticCurveTo(x + w, y + 5 * u, x + w, y + 13 * u); g.lineTo(x + w, y + h - 8 * u); g.stroke();
      g.fillStyle = '#e8f6ff'; g.font = `800 ${Math.max(8, 9 * u)}px monospace`; g.textAlign = 'center'; g.fillText('A', x + w * 0.25, y + 15 * u); g.fillText('B', x + w * 0.75, y + 15 * u);
    },
    // Drum Session: every bin is an instrument. Lane 0 snare, 1 tom, 2 kick, 3 hi-hat; the extra "combined" bin is a crash cymbal on its stand.
    drums(g, x, y, w, h, u, col, i, info) {
      const kind = info?.combined ? 'crash' : ['snare', 'tom', 'kick', 'hat'][i % 4], cx = x + w / 2;
      const lacquer = (x0, x1) => { const k = g.createLinearGradient(x0, 0, x1, 0); k.addColorStop(0, shade(col, -0.55)); k.addColorStop(0.25, shade(col, 0.3)); k.addColorStop(0.6, col); k.addColorStop(1, shade(col, -0.6)); return k; };
      const head = (hx, hy, rx, ry) => { const k = g.createRadialGradient(hx - rx * 0.3, hy - ry * 0.3, 1, hx, hy, rx); k.addColorStop(0, '#fffaf0'); k.addColorStop(1, '#d9d0bd'); g.fillStyle = k; g.beginPath(); g.ellipse(hx, hy, rx, ry, 0, 0, TAU); g.fill(); g.strokeStyle = '#e8edf2'; g.lineWidth = 2 * u; g.stroke(); };
      const cymbal = (sx, sy, rx, ry, tilt) => { g.save(); g.translate(sx, sy); g.rotate(tilt); const k = g.createRadialGradient(-rx * 0.3, -ry * 0.3, 1, 0, 0, rx); k.addColorStop(0, '#fff0b8'); k.addColorStop(0.5, '#e8b84a'); k.addColorStop(1, '#a8741c'); g.fillStyle = k; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(80,50,10,.45)'; g.lineWidth = 1 * u; for (const f of [0.8, 0.58]) { g.beginPath(); g.ellipse(0, 0, rx * f, ry * f, 0, 0, TAU); g.stroke(); } g.fillStyle = '#ffe9a0'; g.beginPath(); g.ellipse(0, 0, rx * 0.14, ry * 0.2, 0, 0, TAU); g.fill();
        g.strokeStyle = rgba(col, 0.9); g.lineWidth = 2 * u; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.stroke(); g.restore(); };
      if (kind === 'snare' || kind === 'tom') {
        rrect(g, x, y + 4 * u, w, h - 4 * u, 5 * u); g.fillStyle = lacquer(x, x + w); g.fill(); g.strokeStyle = 'rgba(10,6,18,.7)'; g.lineWidth = 1.6 * u; g.stroke();
        const n = Math.max(4, Math.round(w / (26 * u))); g.fillStyle = '#d5dde4';
        for (let k = 0; k < n; k++) { const lx = x + w * (k + 0.5) / n; g.fillRect(lx - 1.4 * u, y + 14 * u, 2.8 * u, h - 28 * u); g.beginPath(); g.arc(lx, y + 14 * u, 2.4 * u, 0, TAU); g.arc(lx, y + h - 14 * u, 2.4 * u, 0, TAU); g.fill(); }
        for (const yy of [y + 1 * u, y + h - 9 * u]) { g.fillStyle = '#cfd8e0'; rrect(g, x - 2 * u, yy, w + 4 * u, 8 * u, 3.5 * u); g.fill(); g.strokeStyle = '#6f7d89'; g.lineWidth = 1 * u; g.stroke(); }
        if (kind === 'snare') { g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.8 * u; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x + w * 0.2, y + h + (1 + k * 0.9) * u); g.lineTo(x + w * 0.8, y + h + (1 + k * 0.9) * u); g.stroke(); } }
        head(cx, y - 1 * u, w / 2 - 2 * u, 7 * u);
        g.strokeStyle = rgba(col, 0.7); g.lineWidth = 1.2 * u; g.beginPath(); g.ellipse(cx, y - 1 * u, w * 0.3, 4 * u, 0, 0, TAU); g.stroke();
      } else if (kind === 'kick') {
        const R = Math.min(w * 0.48, h * 0.5), ky = y + h * 0.5;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(cx, y + h + 2 * u, R * 0.9, 4 * u, 0, 0, TAU); g.fill();
        g.strokeStyle = '#8795a1'; g.lineWidth = 3 * u; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(cx + sg * R * 0.8, ky + R * 0.5); g.lineTo(cx + sg * R * 1.08, y + h + 3 * u); g.stroke(); }
        g.fillStyle = lacquer(cx - R, cx + R); g.beginPath(); g.arc(cx, ky, R, 0, TAU); g.fill(); g.strokeStyle = '#cfd8e0'; g.lineWidth = 2 * u; g.stroke();
        head(cx, ky, R * 0.76, R * 0.76);
        g.strokeStyle = rgba(col, 0.85); g.lineWidth = 2 * u; g.beginPath(); g.arc(cx, ky, R * 0.44, 0, TAU); g.stroke(); g.fillStyle = rgba(col, 0.9); g.beginPath(); g.arc(cx, ky, R * 0.1, 0, TAU); g.fill();
        g.fillStyle = '#d5dde4'; for (let k = 0; k < 12; k++) { const a = k * TAU / 12; g.fillRect(cx + Math.cos(a) * R * 0.9 - 1 * u, ky + Math.sin(a) * R * 0.9 - 1 * u, 2 * u, 2 * u); }
      } else {
        // hi-hat and crash: brass discs seen from above fill the bin, the lane colour on their rim, on a stand
        const rx = Math.min(w * 0.47, 80 * u);
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(cx, y + h * 0.97, rx * 0.9, 4 * u, 0, 0, TAU); g.fill();
        g.strokeStyle = '#8795a1'; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(cx, y + h * 0.5); g.lineTo(cx, y + h + 3 * u); g.stroke();
        if (kind === 'hat') { cymbal(cx, y + h * 0.58, rx, h * 0.3, 0); cymbal(cx, y + h * 0.4, rx, h * 0.3, 0); }
        else { cymbal(cx, y + h * 0.5, rx, h * 0.44, -0.08); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); for (let k = 0; k < 8; k++) { const r0 = k % 2 ? 1.6 * u : 6 * u, a = -Math.PI / 2 + k * Math.PI / 4; g.lineTo(cx + rx * 0.62 + Math.cos(a) * r0, y + h * 0.22 + Math.sin(a) * r0); } g.closePath(); g.fill(); }
      }
    },
    // Topo Loco: a hole in the ground. A soil block under a grass lip, a dark mouth ringed in the lane colour, a pennant on a stick; the combined bin is the golden mound.
    mole(g, x, y, w, h, u, col, i, info) {
      const gold = !!info?.combined, ring = gold ? '#ffd24a' : col, soil = g.createLinearGradient(0, y, 0, y + h); soil.addColorStop(0, gold ? '#9a6a2a' : '#7a4d27'); soil.addColorStop(1, '#3b2412');
      rrect(g, x, y + 6 * u, w, h - 6 * u, 8 * u); g.fillStyle = soil; g.fill();
      g.save(); rrect(g, x, y + 6 * u, w, h - 6 * u, 8 * u); g.clip();
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + w * 0.84, y, w * 0.2, h); g.fillStyle = 'rgba(255,220,170,.10)'; g.fillRect(x + w * 0.05, y, 4 * u, h);
      for (const [px, py, r0] of [[0.1, 0.6, 3], [0.9, 0.7, 2.4], [0.22, 0.9, 2.6], [0.78, 0.88, 3], [0.5, 0.97, 2.2]]) { g.fillStyle = 'rgba(210,180,130,.35)'; g.beginPath(); g.arc(x + w * px, y + h * py, r0 * u, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(30,16,6,.45)'; g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(x + w * 0.12, y + h); g.quadraticCurveTo(x + w * 0.2, y + h * 0.72, x + w * 0.1, y + h * 0.55); g.moveTo(x + w * 0.9, y + h); g.quadraticCurveTo(x + w * 0.82, y + h * 0.76, x + w * 0.92, y + h * 0.6); g.stroke();
      g.restore();
      // grass lip with blades
      const grass = g.createLinearGradient(0, y - 4 * u, 0, y + 12 * u); grass.addColorStop(0, '#8be86a'); grass.addColorStop(1, '#3f9a3a');
      rrect(g, x - 2 * u, y + 1 * u, w + 4 * u, 11 * u, 5 * u); g.fillStyle = grass; g.fill();
      g.fillStyle = '#6fd85a'; for (let k = 0; k < Math.floor(w / (9 * u)); k++) { const bx = x + 3 * u + k * 9 * u, bh = (4 + (k * 7) % 5) * u; g.beginPath(); g.moveTo(bx, y + 2 * u); g.lineTo(bx + 2 * u, y + 2 * u - bh); g.lineTo(bx + 4 * u, y + 2 * u); g.closePath(); g.fill(); }
      // the mouth where the mole goes in (the stage draws its own dark plate over it)
      g.fillStyle = '#1d0f06'; g.beginPath(); g.ellipse(cx(x, w), y + 12 * u, w * 0.4, 7 * u, 0, 0, TAU); g.fill(); g.strokeStyle = ring; g.lineWidth = 2.6 * u; g.stroke();
      // a pennant on a stick
      const px = x + w - 11 * u; g.strokeStyle = '#d9b27a'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(px, y + 8 * u); g.lineTo(px, y - 12 * u); g.stroke(); g.fillStyle = ring; g.beginPath(); g.moveTo(px, y - 12 * u); g.lineTo(px + 13 * u, y - 8 * u); g.lineTo(px, y - 3 * u); g.closePath(); g.fill();
      if (gold) { g.fillStyle = '#fff3a8'; g.beginPath(); for (let k = 0; k < 10; k++) { const r0 = k % 2 ? 2.6 * u : 6 * u, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(x + 16 * u + Math.cos(a) * r0, y - 5 * u + Math.sin(a) * r0); } g.closePath(); g.fill(); }
    },
    // Spider-Beat: a silk-wrapped pod with a red neon edge and a web across the front.
    spiderman(g, x, y, w, h, u, col) {
      const body = g.createLinearGradient(0, y, 0, y + h); body.addColorStop(0, '#202c63'); body.addColorStop(0.55, '#141c47'); body.addColorStop(1, '#0b1030');
      rrect(g, x, y, w, h, 9 * u); g.fillStyle = body; g.fill();
      g.save(); rrect(g, x, y, w, h, 9 * u); g.clip();
      g.fillStyle = 'rgba(224,44,64,.16)'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(x + i * 34 * u, y + h); g.lineTo(x + i * 34 * u + 16 * u, y + h); g.lineTo(x + i * 34 * u + 44 * u, y + h * 0.78); g.lineTo(x + i * 34 * u + 28 * u, y + h * 0.78); g.fill(); }
      // web: radial strands from the lower centre and sagging rings
      g.strokeStyle = 'rgba(225,238,255,.30)'; g.lineWidth = Math.max(1, 1.1 * u);
      const cx = x + w * 0.5, cy = y + h * 1.06;
      for (let k = 0; k < 11; k++) { const a = Math.PI * (1.07 + k * 0.086); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w * 0.62, cy + Math.sin(a) * h * 1.3); g.stroke(); }
      for (let r = 1; r <= 5; r++) { g.beginPath(); for (let k = 0; k <= 10; k++) { const a = Math.PI * (1.07 + k * 0.086), rr0 = r * 0.17, px = cx + Math.cos(a) * w * 0.62 * rr0 * 1.55, py = cy + Math.sin(a) * h * 1.3 * rr0 * 1.55 + Math.sin(k * Math.PI / 10) * 3.2 * u; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
      g.restore();
      g.lineWidth = 2 * u; g.strokeStyle = '#e02c40'; g.shadowColor = '#ff3b4e'; g.shadowBlur = 9 * u; rrect(g, x, y, w, h, 9 * u); g.stroke(); g.shadowBlur = 0;
      g.lineWidth = 1 * u; g.strokeStyle = 'rgba(94,203,255,.55)'; rrect(g, x + 3 * u, y + 3 * u, w - 6 * u, h - 6 * u, 7 * u); g.stroke();
      // a small red spider on the top right corner
      const sx = x + w - 20 * u, sy = y - 3 * u; g.fillStyle = '#e02c40'; g.beginPath(); g.ellipse(sx, sy + 4 * u, 4.2 * u, 5.2 * u, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(sx, sy - 1 * u, 2.6 * u, 0, TAU); g.fill();
      g.strokeStyle = '#e02c40'; g.lineWidth = 1.2 * u; for (const s of [-1, 1]) for (let l = 0; l < 4; l++) { g.beginPath(); g.moveTo(sx, sy + 3 * u); g.quadraticCurveTo(sx + s * (8 + l * 1.5) * u, sy + (-3 + l * 3) * u, sx + s * (11 + l) * u, sy + (2 + l * 4) * u); g.stroke(); }
      g.strokeStyle = 'rgba(225,238,255,.55)'; g.lineWidth = 1 * u; g.beginPath(); g.moveTo(sx, y - 14 * u); g.lineTo(sx, sy - 3 * u); g.stroke();
    },
    // Super Bloques: a warp pipe with a wide lip, bright highlight and a brick floor.
    mario(g, x, y, w, h, u) {
      const bodyX = x + 5 * u, bodyW = w - 10 * u, grad = g.createLinearGradient(bodyX, 0, bodyX + bodyW, 0);
      grad.addColorStop(0, '#176b2c'); grad.addColorStop(0.12, '#2ea84c'); grad.addColorStop(0.3, '#6cf08a'); grad.addColorStop(0.42, '#3cc45e'); grad.addColorStop(0.78, '#1f8f3b'); grad.addColorStop(1, '#0f4a1f');
      rrect(g, bodyX, y + 6 * u, bodyW, h - 6 * u, 3 * u); g.fillStyle = grad; g.fill(); g.strokeStyle = '#0a3014'; g.lineWidth = 2 * u; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.20)'; g.fillRect(bodyX + bodyW * 0.18, y + 22 * u, 4 * u, h - 40 * u);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(bodyX + bodyW * 0.86, y + 22 * u, 6 * u, h - 40 * u);
      // lip
      const lip = g.createLinearGradient(x, 0, x + w, 0); lip.addColorStop(0, '#1a7430'); lip.addColorStop(0.2, '#58e47a'); lip.addColorStop(0.36, '#8bff9f'); lip.addColorStop(0.5, '#3bc45c'); lip.addColorStop(1, '#0f4a1f');
      rrect(g, x - 1 * u, y - 7 * u, w + 2 * u, 20 * u, 4 * u); g.fillStyle = lip; g.fill(); g.strokeStyle = '#0a3014'; g.lineWidth = 2 * u; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.30)'; g.fillRect(x + w * 0.13, y - 4 * u, 5 * u, 14 * u);
      // brick floor
      g.save(); rrect(g, bodyX, y + h - 16 * u, bodyW, 16 * u, 3 * u); g.clip(); g.fillStyle = '#c8602a'; g.fillRect(bodyX, y + h - 16 * u, bodyW, 16 * u);
      g.strokeStyle = '#5a2410'; g.lineWidth = 1.2 * u; for (let r = 0; r < 2; r++) { const by = y + h - 16 * u + r * 8 * u; g.beginPath(); g.moveTo(bodyX, by); g.lineTo(bodyX + bodyW, by); g.stroke(); for (let k = 0; k < Math.ceil(bodyW / (22 * u)) + 1; k++) { const bx = bodyX + k * 22 * u + (r % 2) * 11 * u; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by + 8 * u); g.stroke(); } }
      g.restore();
    },
    // Fiesta Piñata: talavera clay pot with a papel picado fringe.
    pinata(g, x, y, w, h, u, col, i) {
      const clay = g.createLinearGradient(0, y, 0, y + h); clay.addColorStop(0, '#d2693a'); clay.addColorStop(1, '#8f3b1b');
      rrect(g, x, y + 4 * u, w, h - 4 * u, 12 * u); g.fillStyle = clay; g.fill();
      g.save(); rrect(g, x, y + 4 * u, w, h - 4 * u, 12 * u); g.clip();
      // talavera diamonds
      const dh = 15 * u, dw = 24 * u, cols = ['#f4efe2', '#2f7fd4', '#ffd24a', '#f4efe2'];
      for (let row = 0; row < 3; row++) for (let k = -1; k < Math.ceil(w / dw) + 1; k++) {
        const cx = x + k * dw + (row % 2) * dw / 2, cy = y + h * 0.5 + (row - 1) * dh * 0.95; g.fillStyle = rgba(cols[(k + row + i) & 3], 0.26);
        g.beginPath(); g.moveTo(cx, cy - dh / 2); g.lineTo(cx + dw / 2 - 3 * u, cy); g.lineTo(cx, cy + dh / 2); g.lineTo(cx - dw / 2 + 3 * u, cy); g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + w * 0.82, y, w * 0.2, h); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + w * 0.07, y, 5 * u, h);
      g.restore();
      g.strokeStyle = '#5c2310'; g.lineWidth = 2 * u; rrect(g, x, y + 4 * u, w, h - 4 * u, 12 * u); g.stroke();
      // fringe of papel picado along the rim
      const flags = ['#ff4d6d', '#ffd24a', '#37d6a7', '#4cc3ff', '#ff9248', '#c77dff'], n = Math.max(6, Math.round(w / (18 * u))), fw = w / n;
      g.strokeStyle = 'rgba(255,238,200,.85)'; g.lineWidth = 1.2 * u; g.beginPath(); g.moveTo(x - 2 * u, y - 2 * u); g.quadraticCurveTo(x + w / 2, y + 7 * u, x + w + 2 * u, y - 2 * u); g.stroke();
      for (let k = 0; k < n; k++) { const fx = x + (k + 0.5) * fw, sag = Math.sin((k + 0.5) / n * Math.PI) * 5 * u - 2 * u; g.fillStyle = flags[(k + i) % flags.length]; g.beginPath(); g.moveTo(fx - fw * 0.42, y + sag); g.lineTo(fx + fw * 0.42, y + sag); g.lineTo(fx + fw * 0.42, y + sag + 11 * u); g.lineTo(fx + fw * 0.2, y + sag + 8 * u); g.lineTo(fx, y + sag + 12 * u); g.lineTo(fx - fw * 0.2, y + sag + 8 * u); g.lineTo(fx - fw * 0.42, y + sag + 11 * u); g.closePath(); g.fill(); }
    },
    // Santa Express: a brick chimney under a snow cap.
    santa(g, x, y, w, h, u) {
      const brick = g.createLinearGradient(0, y, 0, y + h); brick.addColorStop(0, '#a4402f'); brick.addColorStop(1, '#6e241b');
      rrect(g, x, y + 5 * u, w, h - 5 * u, 5 * u); g.fillStyle = brick; g.fill();
      g.save(); rrect(g, x, y + 5 * u, w, h - 5 * u, 5 * u); g.clip();
      g.strokeStyle = 'rgba(40,10,6,.55)'; g.lineWidth = 1.3 * u; const bh = 13 * u, bw = 38 * u;
      for (let r = 0; r < Math.ceil(h / bh) + 1; r++) { const by = y + 5 * u + r * bh; g.beginPath(); g.moveTo(x, by); g.lineTo(x + w, by); g.stroke(); for (let k = -1; k < Math.ceil(w / bw) + 1; k++) { const bx = x + k * bw + (r % 2) * bw / 2; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by + bh); g.stroke(); } }
      g.fillStyle = 'rgba(255,200,170,.07)'; for (let r = 0; r < 7; r++) for (let k = 0; k < Math.ceil(w / bw); k++) if ((r * 7 + k * 3) % 5 === 0) g.fillRect(x + k * bw + (r % 2) * bw / 2 + 2 * u, y + 5 * u + r * bh + 2 * u, bw - 4 * u, bh - 4 * u);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + w * 0.86, y, w * 0.2, h); g.restore();
      // snow cap with drips
      g.fillStyle = '#f4f9ff'; g.beginPath(); g.moveTo(x - 6 * u, y + 11 * u); g.quadraticCurveTo(x - 4 * u, y - 8 * u, x + w * 0.2, y - 9 * u); g.quadraticCurveTo(x + w * 0.5, y - 14 * u, x + w * 0.8, y - 9 * u); g.quadraticCurveTo(x + w + 4 * u, y - 8 * u, x + w + 6 * u, y + 11 * u);
      for (let k = 12; k >= 0; k--) { const dx = x - 6 * u + (w + 12 * u) * k / 12, drip = (k % 3 === 0 ? 11 : k % 2 ? 4 : 7) * u; g.lineTo(dx, y + 11 * u + drip); g.lineTo(dx - 3 * u, y + 11 * u); }
      g.closePath(); g.fill(); g.fillStyle = 'rgba(150,190,230,.35)'; g.fillRect(x + 2 * u, y + 8 * u, w - 4 * u, 3 * u);
      // a gold star over the cap
      g.fillStyle = '#ffd45c'; g.beginPath(); for (let k = 0; k < 10; k++) { const r0 = k % 2 ? 3 * u : 7 * u, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(x + w - 22 * u + Math.cos(a) * r0, y - 14 * u + Math.sin(a) * r0); } g.closePath(); g.fill();
    },
    // Dojo Impact: a taiko drum barrel laced with rope.
    martial(g, x, y, w, h, u) {
      const bulge = 5 * u, wood = g.createLinearGradient(x, 0, x + w, 0); wood.addColorStop(0, '#4d2c16'); wood.addColorStop(0.3, '#8a5530'); wood.addColorStop(0.55, '#6e4124'); wood.addColorStop(1, '#3a200f');
      g.beginPath(); g.moveTo(x + 4 * u, y + 4 * u); g.quadraticCurveTo(x - bulge, y + h * 0.5, x + 4 * u, y + h); g.lineTo(x + w - 4 * u, y + h); g.quadraticCurveTo(x + w + bulge, y + h * 0.5, x + w - 4 * u, y + 4 * u); g.closePath(); g.fillStyle = wood; g.fill();
      g.save(); g.clip(); g.strokeStyle = 'rgba(30,14,6,.45)'; g.lineWidth = 1.2 * u; for (let k = 1; k < 14; k++) { const sx = x + w * k / 14; g.beginPath(); g.moveTo(sx, y); g.lineTo(sx, y + h); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + w * 0.84, y, w * 0.2, h); g.restore();
      g.strokeStyle = '#1b0e06'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(x + 4 * u, y + 4 * u); g.quadraticCurveTo(x - bulge, y + h * 0.5, x + 4 * u, y + h); g.moveTo(x + w - 4 * u, y + 4 * u); g.quadraticCurveTo(x + w + bulge, y + h * 0.5, x + w - 4 * u, y + h); g.stroke();
      // drum head rim (cream skin) along the top and iron tacks
      g.fillStyle = '#e9d6a8'; rrect(g, x - 1 * u, y - 4 * u, w + 2 * u, 12 * u, 6 * u); g.fill(); g.strokeStyle = '#6a4a22'; g.lineWidth = 1.6 * u; g.stroke();
      g.fillStyle = '#2a1a0c'; for (let k = 0; k < Math.floor(w / (14 * u)); k++) { g.beginPath(); g.arc(x + 9 * u + k * 14 * u, y + 2 * u, 1.5 * u, 0, TAU); g.fill(); }
      // rope lacing zig-zag in two bands + red lacquer stripe
      g.strokeStyle = '#d9c28f'; g.lineWidth = 2.4 * u; g.lineJoin = 'round';
      for (const by of [y + h * 0.14, y + h * 0.9]) { g.beginPath(); for (let k = 0; k <= Math.floor(w / (13 * u)); k++) { const px = x + 6 * u + k * 13 * u, py = by + (k % 2 ? 5 * u : -5 * u); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
      g.fillStyle = '#b3262d'; g.fillRect(x + 2 * u, y + h * 0.62, w - 4 * u, 4 * u);
    },
    // Squishy Beat: a glossy jelly jar with bubbles.
    plush(g, x, y, w, h, u, col, i) {
      const tints = [['#ff9ec8', '#c58bff'], ['#8fdcff', '#9d8bff'], ['#ffd6f2', '#9fe7ff']], [t0, t1] = tints[i % tints.length];
      const jelly = g.createLinearGradient(x, y, x + w, y + h); jelly.addColorStop(0, t0); jelly.addColorStop(1, t1);
      g.save(); g.globalAlpha = 0.9; rrect(g, x, y + 2 * u, w, h - 2 * u, 20 * u); g.fillStyle = jelly; g.fill(); g.restore();
      g.fillStyle = 'rgba(20,10,40,.34)'; rrect(g, x + 4 * u, y + 6 * u, w - 8 * u, h - 10 * u, 17 * u); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.2 * u; rrect(g, x, y + 2 * u, w, h - 2 * u, 20 * u); g.stroke();
      // glossy highlight and sparkles
      g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(x + w * 0.16, y + h * 0.3, 5 * u, h * 0.2, -0.25, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x + w * 0.1, y + h * 0.62, 2.2 * u, 0, TAU); g.fill();
      for (const [px, py, s] of [[0.9, 0.3, 5], [0.84, 0.7, 3.4], [0.07, 0.86, 3]]) { const cx = x + w * px, cy = y + h * py, r = s * u; g.fillStyle = '#fff7d0'; g.beginPath(); for (let k = 0; k < 8; k++) { const rr0 = k % 2 ? r * 0.3 : r, a = -Math.PI / 2 + k * Math.PI / 4; g.lineTo(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0); } g.closePath(); g.fill(); }
      // lid with a ribbon bow
      g.fillStyle = '#fff3fa'; rrect(g, x + w * 0.04, y - 6 * u, w * 0.92, 13 * u, 7 * u); g.fill(); g.strokeStyle = '#ff9ec8'; g.lineWidth = 1.6 * u; g.stroke();
      g.fillStyle = '#ff6fae'; const bx = x + w * 0.5, by = y - 8 * u; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx - 14 * u, by - 12 * u, bx - 15 * u, by + 1 * u); g.quadraticCurveTo(bx - 8 * u, by + 2 * u, bx, by); g.fill(); g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + 14 * u, by - 12 * u, bx + 15 * u, by + 1 * u); g.quadraticCurveTo(bx + 8 * u, by + 2 * u, bx, by); g.fill(); g.beginPath(); g.arc(bx, by, 3 * u, 0, TAU); g.fill();
    },
  };

  // Paint the prop of an edition into a raster of size (w + 2*pad.x) x (h + pad.top + pad.bottom); returns false when the edition has none.
  // `info` ({ n lanes, combined, players }) lets a prop know which bin it is (the drum kit paints a different instrument in each).
  function bin(edition, g, w, h, u, col, index = 0, info = null) {
    const painter = PAINTERS[edition]; if (!painter) return false; const p = pad(u);
    painter(g, p.x, p.top, w, h, u, col, index, info); return true;
  }
  const api = { bin, pad, has: edition => !!PAINTERS[edition], PAINTERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatArt = api;
})(typeof window === 'undefined' ? globalThis : window);
