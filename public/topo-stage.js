/* TOPO LOCO scene (7.18.0): the fairground whack-a-mole board, drawn with Canvas 2D and nothing else (no images, no fonts, no network).
   Eight holes in two rows of four, with one mallet per hole and space to show up to three active moles,
   dust, stars and confetti, a Ferris wheel, bunting and string lights that pulse with the tune. Day and night themes.
   Pure helpers (layout, holeAt, molePose) are exported for tests; everything that paints needs a 2D context.
   The scene never decides anything: it draws what the game (topo-model.js) says, plus the events the UI hands it. */
(function (root) {
  'use strict';
  const Model = typeof module !== 'undefined' && module.exports ? require('./topo-model') : root.TopoGame;
  const TAU = Math.PI * 2, HOLES = 8, FONT = 'ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3), easeInCubic = t => t * t * t, easeOutBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const rgb = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0x888888; return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (c, to, k) => { const a = rgb(c), b = rgb(to); return '#' + a.map((v, i) => Math.round(lerp(v, b[i], k)).toString(16).padStart(2, '0')).join(''); };
  const shade = (c, k) => k >= 0 ? mix(c, '#ffffff', k) : mix(c, '#000000', -k);
  const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
  const THEMES = {
    day: { skyTop: '#59c2ff', skyBot: '#eaf9ff', sun: '#fff1a0', hill1: '#9ad870', hill2: '#66bb55', ground: '#4ea24a', wood: '#c98a4b', woodDark: '#8d5a2c', woodLight: '#efc088', soil: '#7a4e2e', soilDark: '#3e2615', hole: '#1a0e08', felt: '#5dba52', feltDark: '#3f8f3d', plate: '#f6e7c4', ink: '#2c1b0c', awnA: '#ff5b6e', awnB: '#fff6e6', night: false },
    night: { skyTop: '#070b28', skyBot: '#2b3a78', sun: '#f4f1d0', hill1: '#1d3f4c', hill2: '#14303a', ground: '#183f31', wood: '#8f5d33', woodDark: '#573519', woodLight: '#b98652', soil: '#4e3320', soilDark: '#22140b', hole: '#0b0604', felt: '#2f7c4b', feltDark: '#205a38', plate: '#e9d9b3', ink: '#24160a', awnA: '#8a3fd6', awnB: '#2d2559', night: true },
  };

  // ── geometry: a 1000 × ≥560 design space, the board anchored at the bottom ─────────────────────────
  function layout(w, h) {
    const u = Math.min(w / 1000, h / 560), dw = w / u, dh = h / u, ox = (dw - 1000) / 2, boardH = 360, by = dh - 22 - boardH, holes = [];
    for (let i = 0; i < HOLES; i++) {
      const col = i % 4, row = i >> 2, s = row ? 1 : 0.9;
      holes.push({ i, col, row, cx: ox + 170 + col * 220, cy: by + (row ? 282 : 150), rx: 78 * s, ry: 25 * s, s });
    }
    return { u, dw, dh, ox, board: { x: ox + 52, y: by, w: 896, h: boardH }, holes };
  }
  // The hole a pointer lands on (CSS pixels), the nearest one within reach; -1 when it is nowhere near the board.
  function holeAt(L, x, y) {
    let best = -1, bestD = Infinity;
    for (const hl of L.holes) { const dx = (x / L.u - hl.cx) / 1.25, dy = (y / L.u - (hl.cy - 36 * hl.s)) / 1.6, d = dx * dx + dy * dy; if (d < bestD) { bestD = d; best = hl.i; } }
    return bestD <= 118 * 118 ? best : -1;
  }
  // What a mole looks like at game time t (null when it is not on screen): rise 0..1, mood, squash, stars, tongue, fraction of its time left.
  function molePose(m, t) {
    if (!m) return null;
    if (m.status === 'pending') { const age = t - m.appearAt; if (age < 0) return null; return { rise: Math.min(1.06, easeOutBack(clamp(age / Model.MOLE_RISE_MS, 0, 1))), mood: 'idle', squash: 0, stars: -1, tongue: 0, bob: Math.sin(age / 150) * 0.02, left: clamp((m.leaveAt - t) / Math.max(1, m.leaveAt - m.appearAt), 0, 1), age }; }
    if (m.status === 'hit') { const age = t - (m.hitAt ?? t); if (age > 560 || age < 0) return null; const sink = age < 240 ? 0 : easeInCubic(clamp((age - 240) / 300, 0, 1)); return { rise: 1 - sink, mood: 'hit', squash: age < 150 ? easeOutCubic(age / 150) : 1 - 0.3 * clamp((age - 150) / 400, 0, 1), stars: age / 560, tongue: 0, bob: 0, left: 0, age }; }
    if (m.status === 'escaped') { const age = t - m.leaveAt; if (age > Model.MOLE_FALL_MS + 160 || age < 0) return null; return { rise: 1 - easeInCubic(clamp((age - 130) / Model.MOLE_FALL_MS, 0, 1)), mood: 'escape', squash: 0, stars: -1, tongue: 1, bob: 0, left: 0, age }; }
    return null;
  }

  // ── small drawing kit ──────────────────────────────────────────────────────────────────────────────
  const rr = (ctx, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const ell = (ctx, x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU); };
  const lin = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const rad = (ctx, x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const starPath = (ctx, x, y, r, rot = 0) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? r * 0.46 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad); } ctx.closePath(); };
  const text = (ctx, s, x, y, size, fill, { stroke = null, weight = 800, align = 'center', width = 0 } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = width || Math.max(3, size * 0.16); ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
    ctx.fillStyle = fill; ctx.fillText(s, x, y);
  };
  const rand = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const makeCanvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ── static layers (cached per size, theme, title and hole colours) ─────────────────────────────────
  function paintFar(ctx, L, th) {
    ctx.fillStyle = lin(ctx, 0, 0, 0, L.dh, [[0, th.skyTop], [0.7, th.skyBot], [1, shade(th.skyBot, th.night ? 0.05 : 0.2)]]); ctx.fillRect(0, 0, L.dw, L.dh);
    const r = rand(7);
    if (th.night) { for (let i = 0; i < 110; i++) { ctx.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; const s = r() < 0.12 ? 2.2 : 1.1; ctx.fillRect(r() * L.dw, r() * L.dh * 0.55, s, s); } }
    const sx = L.dw * (th.night ? 0.86 : 0.13), sy = 104;
    ctx.fillStyle = rad(ctx, sx, sy, 10, 120, [[0, rgba(th.sun, th.night ? 0.5 : 0.85)], [1, rgba(th.sun, 0)]]); ctx.fillRect(sx - 130, sy - 130, 260, 260);
    ctx.fillStyle = th.sun; ell(ctx, sx, sy, 40, 40); ctx.fill();
    if (th.night) { ctx.fillStyle = 'rgba(120,130,160,.28)'; for (const [dx, dy, rr2] of [[-12, -8, 9], [10, 10, 7], [-2, 16, 5]]) { ell(ctx, sx + dx, sy + dy, rr2, rr2); ctx.fill(); } ctx.fillStyle = th.skyTop; ell(ctx, sx + 16, sy - 6, 36, 38); ctx.globalAlpha = 0.0; ctx.fill(); ctx.globalAlpha = 1; }
    const hillY = L.dh * 0.6;
    for (const [col, amp, off, ph] of [[th.hill1, 34, 0, 0.004], [th.hill2, 26, 46, 0.007]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, L.dh); for (let x = 0; x <= L.dw; x += 14) ctx.lineTo(x, hillY + off + Math.sin(x * ph + off) * amp); ctx.lineTo(L.dw, L.dh); ctx.closePath(); ctx.fill(); }
  }
  function paintNear(ctx, L, th, title, colors) {
    const { board } = L, by = board.y;
    // grass around the board
    ctx.fillStyle = lin(ctx, 0, by - 60, 0, L.dh, [[0, th.ground], [1, shade(th.ground, -0.25)]]); ctx.fillRect(0, by - 40, L.dw, L.dh - by + 40);
    // fence of pickets behind the board
    ctx.fillStyle = th.woodLight; for (let x = L.ox + 30; x < L.ox + 975; x += 34) { rr(ctx, x, by - 38, 24, 52, 5); ctx.fill(); ctx.fillStyle = shade(th.wood, -0.1); ctx.fillRect(x + 4, by - 30, 3, 40); ctx.fillStyle = th.woodLight; }
    ctx.fillStyle = th.woodDark; ctx.fillRect(L.ox + 22, by - 18, 956, 9);
    // the board: planks, bolts, felt
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 12; rr(ctx, board.x, board.y, board.w, board.h, 30); ctx.fillStyle = lin(ctx, 0, board.y, 0, board.y + board.h, [[0, th.woodLight], [0.18, th.wood], [1, th.woodDark]]); ctx.fill(); ctx.restore();
    ctx.strokeStyle = rgba(th.woodDark, 0.5); ctx.lineWidth = 2; for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(board.x + 20, board.y + k * board.h / 5); ctx.lineTo(board.x + board.w - 20, board.y + k * board.h / 5); ctx.stroke(); }
    const inset = 20; rr(ctx, board.x + inset, board.y + inset, board.w - inset * 2, board.h - inset * 2 - 6, 22); ctx.fillStyle = lin(ctx, 0, board.y, 0, board.y + board.h, [[0, th.felt], [1, th.feltDark]]); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = rgba('#000000', 0.25); ctx.stroke();
    const r = rand(11); ctx.lineWidth = 2; for (let i = 0; i < 160; i++) { const x = board.x + 34 + r() * (board.w - 68), y = board.y + 34 + r() * (board.h - 80), h = 4 + r() * 6; ctx.strokeStyle = rgba(shade(th.felt, r() < 0.5 ? -0.2 : 0.2), 0.55); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 4, y - h); ctx.stroke(); }
    for (const [bx, bY] of [[board.x + 14, board.y + 14], [board.x + board.w - 14, board.y + 14], [board.x + 14, board.y + board.h - 14], [board.x + board.w - 14, board.y + board.h - 14]]) { ctx.fillStyle = th.woodDark; ell(ctx, bx, bY, 6, 6); ctx.fill(); ctx.fillStyle = rgba('#fff', 0.35); ell(ctx, bx - 1.5, bY - 1.5, 2.2, 2.2); ctx.fill(); }
    // holes: soil mound and dark opening (the colour ring and the mole are dynamic)
    for (const hl of L.holes) {
      ctx.fillStyle = rad(ctx, hl.cx, hl.cy + hl.ry * 0.3, hl.rx * 0.5, hl.rx * 1.45, [[0, th.soil], [0.75, shade(th.soil, -0.2)], [1, rgba(th.soilDark, 0)]]); ell(ctx, hl.cx, hl.cy + hl.ry * 0.3, hl.rx * 1.3, hl.ry * 1.45); ctx.fill();
      ctx.fillStyle = rad(ctx, hl.cx, hl.cy - hl.ry * 0.3, 4, hl.rx, [[0, '#2b170b'], [1, th.hole]]); ell(ctx, hl.cx, hl.cy, hl.rx, hl.ry); ctx.fill();
      ctx.strokeStyle = rgba(shade(th.soil, 0.35), 0.8); ctx.lineWidth = 3 * hl.s; ctx.beginPath(); ctx.ellipse(hl.cx, hl.cy, hl.rx * 1.02, hl.ry * 1.04, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    }
    // tent awning, bunting and the sign
    const aw = 62; ctx.fillStyle = th.awnB; ctx.fillRect(0, 0, L.dw, aw);
    const stripe = 46; for (let x = -((L.dw / 2) % (stripe * 2)); x < L.dw; x += stripe * 2) { ctx.fillStyle = th.awnA; ctx.fillRect(x, 0, stripe, aw); }
    for (let x = 0, k = 0; x < L.dw + stripe; x += stripe, k++) { ctx.fillStyle = (Math.floor((x + (L.dw / 2) % (stripe * 2)) / stripe) % 2) ? th.awnB : th.awnA; ctx.beginPath(); ctx.arc(x - ((L.dw / 2) % (stripe * 2)) % stripe, aw, stripe / 2, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, aw - 6, L.dw, 6);
    const bunting = (x0, x1, y0, sag) => { const n = Math.max(4, Math.round((x1 - x0) / 46)); ctx.strokeStyle = rgba(th.woodDark, 0.8); ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k <= 40; k++) { const t = k / 40, x = lerp(x0, x1, t), y = y0 + Math.sin(t * Math.PI) * sag; ctx[k ? 'lineTo' : 'moveTo'](x, y); } ctx.stroke(); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = lerp(x0, x1, t), y = y0 + Math.sin(t * Math.PI) * sag; ctx.fillStyle = colors[k % colors.length]; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.lineTo(x, y + 30); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x, y); ctx.lineTo(x, y + 30); ctx.closePath(); ctx.fill(); } };
    bunting(0, L.dw / 2 - 190, aw + 4, 26); bunting(L.dw / 2 + 190, L.dw, aw + 4, 26);
    const sx = L.dw / 2, sw = 360, sy = aw + 6; ctx.strokeStyle = th.woodDark; ctx.lineWidth = 4; for (const dx of [-sw / 2 + 36, sw / 2 - 36]) { ctx.beginPath(); ctx.moveTo(sx + dx, aw - 4); ctx.lineTo(sx + dx, sy + 8); ctx.stroke(); }
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6; rr(ctx, sx - sw / 2, sy, sw, 66, 16); ctx.fillStyle = lin(ctx, 0, sy, 0, sy + 66, [[0, th.woodLight], [1, th.wood]]); ctx.fill(); ctx.restore();
    rr(ctx, sx - sw / 2 + 7, sy + 7, sw - 14, 52, 11); ctx.fillStyle = th.night ? '#2a1a2f' : '#fff4d8'; ctx.fill();
    let size = 38; ctx.font = `900 ${size}px ${FONT}`; const label = String(title || 'TOPO LOCO').toUpperCase(); while (ctx.measureText(label).width > sw - 40 && size > 16) { size -= 2; ctx.font = `900 ${size}px ${FONT}`; }
    text(ctx, label, sx, sy + 34, size, th.night ? '#ffd45c' : '#b3321f', { stroke: th.night ? '#5b2a74' : '#ffffff', width: 5 });
  }
  function layers(scene, w, h, dpr, th, themeId, title, colors) {
    const key = [w, h, dpr, themeId, title, colors.join('')].join('|'); if (scene.layerKey === key) return scene.layerSet;
    const L = layout(w, h), mk = fn => { const c = makeCanvas(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))), g = c.getContext('2d'); g.scale(dpr * L.u, dpr * L.u); g.translate(0, 0); fn(g); return c; };
    scene.layerSet = { L, far: mk(g => paintFar(g, L, th)), near: mk(g => paintNear(g, L, th, title, colors)) }; scene.layerKey = key; return scene.layerSet;
  }

  // ── animated background: clouds, balloons, Ferris wheel, string lights ─────────────────────────────
  function paintMid(ctx, L, th, now, bass, still) {
    const t = still ? 0 : now / 1000;
    if (!th.night) { ctx.fillStyle = 'rgba(255,255,255,.92)'; for (let i = 0; i < 5; i++) { const x = ((i * 310 + t * (8 + i * 2)) % (L.dw + 360)) - 180, y = 110 + (i * 47) % 140; for (const [dx, dy, r] of [[0, 0, 26], [28, -10, 32], [58, 2, 24], [30, 8, 24]]) { ell(ctx, x + dx, y + dy, r, r * 0.72); ctx.fill(); } } }
    else { ctx.fillStyle = 'rgba(120,130,190,.16)'; for (let i = 0; i < 3; i++) { const x = ((i * 420 + t * 6) % (L.dw + 360)) - 180, y = 130 + i * 50; for (const [dx, r] of [[0, 28], [34, 34], [70, 26]]) { ell(ctx, x + dx, y, r, r * 0.6); ctx.fill(); } } }
    const wx = L.dw * 0.8, wy = L.board.y - 92, wr = 92, ang = t * 0.12; // Ferris wheel
    ctx.strokeStyle = rgba(th.night ? '#9fb2e8' : '#7d8aa3', 0.9); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(wx - 46, wy + wr + 56); ctx.lineTo(wx, wy); ctx.lineTo(wx + 46, wy + wr + 56); ctx.stroke();
    ctx.lineWidth = 3; ell(ctx, wx, wy, wr, wr); ctx.stroke(); ell(ctx, wx, wy, wr * 0.55, wr * 0.55); ctx.stroke();
    for (let k = 0; k < 12; k++) { const a = ang + k * TAU / 12, x = wx + Math.cos(a) * wr, y = wy + Math.sin(a) * wr; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(x, y); ctx.stroke(); const c = Model.HOLE_COLORS[k % 8]; ctx.fillStyle = c; rr(ctx, x - 9, y + 2, 18, 15, 4); ctx.fill(); if (th.night) { ctx.fillStyle = rgba(c, 0.35 + 0.3 * bass); ell(ctx, x, y + 9, 16, 16); ctx.fill(); } }
    const balloons = [[L.ox + 28, 0], [L.ox + 972, 1.7], [L.ox + 60, 3.1]]; balloons.forEach(([x, ph], i) => { const y = L.board.y - 54 - 70 * (i === 2 ? 1.3 : 1) + Math.sin(t * 0.9 + ph) * 8, c = Model.HOLE_COLORS[(i * 3 + 1) % 8]; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + 32); ctx.quadraticCurveTo(x - 6, y + 70, x, y + 110); ctx.stroke(); ctx.fillStyle = rad(ctx, x - 7, y - 8, 3, 34, [[0, shade(c, 0.5)], [1, c]]); ell(ctx, x, y, 22, 28); ctx.fill(); });
    // string lights along the awning edge
    const bulbs = 26; for (let k = 0; k < bulbs; k++) { const x = (k + 0.5) * L.dw / bulbs, y = 64 + Math.sin(k * 0.9) * 3 + 8, c = Model.HOLE_COLORS[k % 8], glow = th.night ? 0.55 + 0.45 * bass * (k % 2 ? 1 : 0.6) : 0.35; ctx.fillStyle = rgba(c, glow * 0.45); ell(ctx, x, y, 11, 11); ctx.fill(); ctx.fillStyle = rgba(shade(c, 0.35), 0.95); ell(ctx, x, y, 4.4, 5.4); ctx.fill(); }
  }

  // ── the mole, the mallet, the effects ─────────────────────────────────────────────────────────────
  function drawMole(ctx, hl, hat, pose, hole, look, blink) {
    const s = hl.s, lift = (1 - pose.rise) * 175, sq = pose.squash;
    ctx.save(); ctx.translate(hl.cx, hl.cy); ctx.scale(s, s);
    // visible only above the front lip: everything over the centre line, plus the inside of the opening
    ctx.beginPath(); ctx.rect(-hl.rx / s * 1.7, -400, hl.rx / s * 3.4, 400); ctx.ellipse(0, 0, hl.rx / s, hl.ry / s, 0, 0, Math.PI); ctx.clip();
    ctx.translate(0, lift + pose.bob * 20); if (sq) { ctx.translate(0, 14); ctx.scale(1 + 0.22 * sq, 1 - 0.38 * sq); ctx.translate(0, -14); }
    const fur = '#8b5a2e', furDark = '#5a3719', belly = '#d1a46c';
    ctx.fillStyle = rad(ctx, -12, -70, 6, 70, [[0, shade(fur, 0.25)], [1, furDark]]); ell(ctx, 0, -42, 43, 60); ctx.fill();
    ctx.fillStyle = belly; ell(ctx, 0, -30, 25, 36); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.18)'; ell(ctx, -8, -38, 12, 20); ctx.fill();
    // ears under the hat
    ctx.fillStyle = furDark; for (const dx of [-37, 37]) { ell(ctx, dx, -88, 9, 11); ctx.fill(); } ctx.fillStyle = '#e59aa6'; for (const dx of [-37, 37]) { ell(ctx, dx, -88, 4.6, 6.4); ctx.fill(); }
    // face
    const eyeY = -64; ctx.save();
    for (const dx of [-15, 15]) {
      if (pose.mood === 'hit') { ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(dx - 6, eyeY - 6); ctx.lineTo(dx + 6, eyeY + 6); ctx.moveTo(dx + 6, eyeY - 6); ctx.lineTo(dx - 6, eyeY + 6); ctx.stroke(); }
      else if (pose.mood === 'escape') { ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(dx, eyeY + 3, 6.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else { const open = clamp(1 - blink, 0.08, 1); ctx.fillStyle = '#fffdf6'; ell(ctx, dx, eyeY, 10.5, 11.5 * open); ctx.fill(); ctx.fillStyle = '#1b0f06'; ell(ctx, dx + look.x * 4, eyeY + look.y * 3, 5.2, 5.6 * open); ctx.fill(); ctx.fillStyle = '#fff'; ell(ctx, dx + look.x * 4 - 1.6, eyeY + look.y * 3 - 2, 1.7, 1.7); ctx.fill(); }
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,120,140,.35)'; for (const dx of [-27, 27]) { ell(ctx, dx, -46, 7.5, 5); ctx.fill(); }
    ctx.fillStyle = rad(ctx, -3, -44, 1, 13, [[0, '#ffc2cf'], [1, '#e9788f']]); ell(ctx, 0, -42, 12.5, 9); ctx.fill(); ctx.fillStyle = 'rgba(60,20,30,.7)'; for (const dx of [-4, 4]) { ell(ctx, dx, -41, 1.7, 2.3); ctx.fill(); }
    ctx.strokeStyle = 'rgba(30,16,8,.7)'; ctx.lineWidth = 1.4; for (const sd of [-1, 1]) for (const dy of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(sd * 20, -38 + dy * 0.6); ctx.lineTo(sd * 40, -40 + dy); ctx.stroke(); }
    if (pose.mood === 'hit') { ctx.fillStyle = '#3a1210'; ell(ctx, 0, -27, 7, 8); ctx.fill(); }
    else if (pose.mood === 'escape') { ctx.fillStyle = '#3a1210'; rr(ctx, -12, -33, 24, 14, 7); ctx.fill(); ctx.fillStyle = '#ff6f8f'; rr(ctx, -6, -22, 12, 15, 6); ctx.fill(); ctx.strokeStyle = '#c84a68'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, -12); ctx.stroke(); }
    else { ctx.strokeStyle = '#3a1d0c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, -31); ctx.quadraticCurveTo(0, -21, 12, -31); ctx.stroke(); ctx.fillStyle = '#fffdf2'; rr(ctx, -5.2, -30, 5, 9, 1.6); ctx.fill(); rr(ctx, 0.2, -30, 5, 9, 1.6); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -21); ctx.stroke(); }
    // hard hat in the colour of the hole, with its number
    const tilt = pose.mood === 'hit' ? -0.16 : 0; ctx.save(); ctx.translate(0, -96); ctx.rotate(tilt);
    ctx.fillStyle = lin(ctx, -40, -30, 30, 6, [[0, shade(hat, 0.45)], [0.45, hat], [1, shade(hat, -0.3)]]); ctx.beginPath(); ctx.moveTo(-40, 2); ctx.bezierCurveTo(-42, -42, 42, -42, 40, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#fff', 0.38); rr(ctx, -6, -33, 12, 30, 6); ctx.fill();
    ctx.fillStyle = shade(hat, -0.22); rr(ctx, -50, -2, 100, 13, 6.5); ctx.fill(); ctx.fillStyle = rgba('#fff', 0.3); rr(ctx, -46, -1, 92, 3.6, 2); ctx.fill();
    ctx.fillStyle = '#fffdf5'; ell(ctx, 0, -14, 10.5, 10.5); ctx.fill(); text(ctx, String(hole + 1), 0, -13.5, 15, '#2b1a0c', { weight: 900 });
    ctx.restore(); ctx.restore();
    // paws on the rim (outside the clip) so the mole seems to climb out
    if (pose.rise > 0.55) { ctx.save(); ctx.translate(hl.cx, hl.cy + hl.ry * 0.78); ctx.scale(s, s); const up = clamp((pose.rise - 0.55) / 0.45, 0, 1); for (const sd of [-1, 1]) { ctx.save(); ctx.translate(sd * 52, 2 - up * 4); ctx.rotate(sd * 0.25); ctx.fillStyle = shade(fur, -0.1); ell(ctx, 0, 0, 14, 9); ctx.fill(); ctx.fillStyle = '#f1e4cc'; for (const k of [-1, 0, 1]) { ell(ctx, sd * 11 + k * 0, k * 4, 4.5, 2.2); ctx.fill(); } ctx.restore(); } ctx.restore(); }
  }
  function drawMallet(ctx, x, y, rot, color, squash, th) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = lin(ctx, -6, 0, 6, 0, [[0, th.woodLight], [0.5, th.wood], [1, th.woodDark]]); rr(ctx, -6, -190, 12, 190, 5); ctx.fill();
    ctx.fillStyle = th.woodDark; rr(ctx, -7, -186, 14, 22, 5); ctx.fill();
    ctx.scale(1 + 0.08 * squash, 1 - 0.14 * squash);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; rr(ctx, -42, -24, 88, 58, 14); ctx.fill(); ctx.fillStyle = lin(ctx, 0, -30, 0, 28, [[0, shade(th.wood, 0.35)], [0.5, th.wood], [1, th.woodDark]]); rr(ctx, -44, -30, 88, 58, 14); ctx.fill();
    ctx.fillStyle = color; for (const dx of [-32, 24]) { rr(ctx, dx, -30, 9, 58, 3); ctx.fill(); }
    ctx.fillStyle = rgba('#fff', 0.35); rr(ctx, -38, -26, 76, 7, 4); ctx.fill();
    ctx.fillStyle = shade(th.wood, -0.35); for (const dx of [-44, 44]) { ell(ctx, dx, -1, 5, 28); ctx.fill(); }
    ctx.restore();
  }

  class Scene {
    constructor() { this.parts = []; this.pops = []; this.mallets = []; this.banners = []; this.shakeAt = -1e9; this.shakeAmp = 0; this.flashes = []; this.layerKey = ''; this.layerSet = null; this.lastLook = { x: 0, y: 0 }; this.blinkAt = rand(5); this.history = []; this.fever = 0; this.lastNow = 0; }
    reset() { this.parts.length = 0; this.pops.length = 0; this.mallets.length = 0; this.banners.length = 0; this.flashes.length = 0; this.shakeAmp = 0; this.fever = 0; }
    _burst(hl, n, kind, color, now, power = 1) {
      for (let i = 0; i < n && this.parts.length < 170; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = (60 + Math.random() * 180) * power;
        this.parts.push({ kind, x: hl.cx + (Math.random() - 0.5) * 40, y: hl.cy - 30 * hl.s, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0, max: 520 + Math.random() * 520, size: kind === 'dust' ? 7 + Math.random() * 11 : kind === 'star' ? 8 + Math.random() * 7 : 5 + Math.random() * 4, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 9, color: color || '#fff' });
      }
    }
    // Events from the game (afterScan): the mallet falls on the press itself, before the PLC judges anything.
    consume(events, now, cfg, L) {
      for (const e of events || []) {
        const hl = L?.holes?.[e.hole];
        if (e.type === 'press' && hl) { this.mallets.push({ hole: e.hole, t0: now, hit: false, grade: null, points: 0, impacted: false, wrong: false }); if (this.mallets.length > 12) this.mallets.shift(); this.lastLook = { x: clamp((hl.cx - 500) / 500, -1, 1), y: 0.3 }; }
        else if (e.type === 'hit' && hl) { const m = [...this.mallets].reverse().find(x => x.hole === e.hole && !x.impacted); if (m) { m.hit = true; m.grade = e.grade; m.points = e.points; m.combo = e.combo; m.multiplier = e.multiplier; } else this._impact({ hole: e.hole, hit: true, grade: e.grade, points: e.points, combo: e.combo, multiplier: e.multiplier }, now, cfg, L); }
        else if (e.type === 'miss' && hl) {
          if (e.reason === 'escape') this.pops.push({ x: hl.cx, y: hl.cy - 130 * hl.s, text: '¡SE ESCAPÓ!', color: '#ff7a8a', t0: now, life: 1100, size: 26 });
          else { const m = [...this.mallets].reverse().find(x => x.hole === e.hole && !x.impacted); if (m) m.wrong = true; else this.pops.push({ x: hl.cx, y: hl.cy - 70 * hl.s, text: '✕', color: '#ff5b6e', t0: now, life: 800, size: 34 }); }
          this.shakeAt = now; this.shakeAmp = 4;
        }
        else if (e.type === 'nohammer' && hl) this.pops.push({ x: hl.cx, y: hl.cy - 120 * hl.s, text: '¿MARTILLO?', color: '#ffcf70', t0: now, life: 1400, size: 24 });
        else if (e.type === 'combo') this.banners.push({ text: `¡COMBO ${e.combo}!`, color: '#ffd45c', t0: now, life: 1300 });
        else if (e.type === 'goal') this.banners.push({ text: '¡META CUMPLIDA!', color: '#7dffb0', t0: now, life: 1800 });
      }
    }
    _impact(m, now, cfg, L) {
      const hl = L.holes[m.hole]; if (!hl) return; m.impacted = true;
      const fx = cfg?.effects !== false && !this.reduced, color = cfg?.holeColors?.[m.hole] || Model.HOLE_COLORS[m.hole];
      if (m.hit) {
        if (fx) { this._burst(hl, 14, 'dust', '#c99a63', now, 0.9); this._burst(hl, 7, 'star', '#ffe27a', now, 1.1); if (m.grade === 'perfect') this._burst(hl, 16, 'confetti', color, now, 1.35); this.flashes.push({ x: hl.cx, y: hl.cy - 50 * hl.s, color, t0: now }); this.shakeAt = now; this.shakeAmp = m.grade === 'perfect' ? 5 : 3; }
        this.pops.push({ x: hl.cx, y: hl.cy - 140 * hl.s, text: `+${m.points}`, color: m.grade === 'perfect' ? '#ffe27a' : '#ffffff', t0: now, life: 1000, size: m.grade === 'perfect' ? 32 : 26 });
        if (m.grade === 'perfect') this.pops.push({ x: hl.cx, y: hl.cy - 186 * hl.s, text: '¡PERFECTO!', color: shade(color, 0.25), t0: now, life: 900, size: 22 });
      } else {
        if (fx) this._burst(hl, 9, 'dust', '#b98a58', now, 0.7);
        if (m.wrong) this.pops.push({ x: hl.cx, y: hl.cy - 60 * hl.s, text: '✕', color: '#ff5b6e', t0: now, life: 800, size: 34 });
      }
    }
    // One frame. fs: { now, t (judged game time, ms), game, cfg, pressed[8], reduced, bass, paused }
    draw(ctx, w, h, fs) {
      const cfg = fs.cfg || {}, th = THEMES[cfg.theme] || THEMES.day, dpr = fs.dpr || 1, colors = cfg.holeColors || Model.HOLE_COLORS;
      this.reduced = !!fs.reduced; const { L, far, near } = layers(this, w, h, dpr, th, cfg.theme === 'night' ? 'night' : 'day', cfg.title, colors), now = fs.now, dt = clamp(now - (this.lastNow || now), 0, 80); this.lastNow = now;
      const game = fs.game, t = fs.t ?? 0, bass = clamp(fs.bass || 0, 0, 1), still = this.reduced || cfg.motion === false;
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.drawImage(far, 0, 0, w, h);
      // shake: short, decays in 260 ms, off with reduced motion
      const shaking = !still && now - this.shakeAt < 260, k = shaking ? (1 - (now - this.shakeAt) / 260) * this.shakeAmp : 0;
      ctx.save(); if (k) ctx.translate((Math.random() - 0.5) * k * 2, (Math.random() - 0.5) * k * 2);
      ctx.save(); ctx.scale(L.u, L.u); paintMid(ctx, L, th, now, bass, still); ctx.restore();
      ctx.drawImage(near, 0, 0, w, h);
      ctx.save(); ctx.scale(L.u, L.u);
      const moles = new Map();
      if (game) for (const m of [...(game.history || []).slice(-4), ...(game.moles || [game.mole])]) {
        const pose = molePose(m, t);
        if (pose) moles.set(m.hole, { m, pose });
      }
      for (const hl of L.holes) this._drawHole(ctx, L, hl, moles.get(hl.i), fs, th, colors, now);
      for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i], a = 1 - (now - f.t0) / 240; if (a <= 0) { this.flashes.splice(i, 1); continue; } ctx.fillStyle = rad(ctx, f.x, f.y, 4, 120, [[0, `rgba(255,255,255,${0.75 * a})`], [0.4, rgba(f.color, 0.4 * a)], [1, rgba(f.color, 0)]]); ctx.fillRect(f.x - 120, f.y - 120, 240, 240); }
      // mallets, over everything on the board
      for (const m of [...this.mallets]) {
        const age = now - m.t0, hl = L.holes[m.hole], color = colors[m.hole]; if (!hl) continue;
        if (age > 340) { this.mallets.splice(this.mallets.indexOf(m), 1); continue; }
        const STRIKE = 70, hx = hl.cx, hy = hl.cy - 58 * hl.s;
        let px, py, rot, sq = 0, alpha = 1;
        if (still) { px = hx; py = hy; rot = 0.28; alpha = age < 240 ? 1 : 1 - (age - 240) / 100; if (!m.impacted) this._impact(m, now, cfg, L); }
        else if (age < STRIKE) { const q = easeInCubic(age / STRIKE); px = lerp(hx + 96 * hl.s, hx, q); py = lerp(hy - 112, hy, q); rot = lerp(0.62, 0.28, q); }
        else { if (!m.impacted) this._impact(m, now, cfg, L); const r = clamp((age - STRIKE) / 90, 0, 1), back = clamp((age - 170) / 170, 0, 1); px = lerp(hx, hx + 60 * hl.s, easeOutCubic(back)); py = lerp(hy, hy - 70, easeOutCubic(back)) - Math.sin(r * Math.PI) * 6; rot = lerp(0.28, 0.5, back); sq = (1 - r) * 0.9; alpha = 1 - clamp((age - 250) / 90, 0, 1); }
        ctx.globalAlpha = alpha; drawMallet(ctx, px, py, rot, color, sq, th); ctx.globalAlpha = 1;
      }
      // particles, popups
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i]; p.life += dt; if (p.life >= p.max) { this.parts.splice(i, 1); continue; }
        const s = dt / 1000; p.vy += (p.kind === 'dust' ? 80 : 520) * s; p.x += p.vx * s; p.y += p.vy * s; p.vx *= p.kind === 'dust' ? 0.96 : 0.99; p.rot += p.vr * s;
        const a = 1 - p.life / p.max; ctx.globalAlpha = Math.min(1, a * 1.6);
        if (p.kind === 'dust') { ctx.fillStyle = p.color; ell(ctx, p.x, p.y, p.size * (1 + (1 - a) * 1.6), p.size * (1 + (1 - a) * 1.6) * 0.8); ctx.fill(); }
        else if (p.kind === 'star') { ctx.fillStyle = p.color; starPath(ctx, p.x, p.y, p.size, p.rot); ctx.fill(); }
        else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); }
        ctx.globalAlpha = 1;
      }
      for (let i = this.pops.length - 1; i >= 0; i--) { const p = this.pops[i], age = now - p.t0; if (age > p.life) { this.pops.splice(i, 1); continue; } const q = age / p.life, y = p.y - (still ? 0 : easeOutCubic(q) * 46), sc = still ? 1 : 1 + 0.35 * Math.max(0, 1 - age / 140); ctx.save(); ctx.globalAlpha = q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1; ctx.translate(p.x, y); ctx.scale(sc, sc); text(ctx, p.text, 0, 0, p.size, p.color, { stroke: 'rgba(30,14,4,.85)' }); ctx.restore(); }
      ctx.restore();
      ctx.restore();
      // banners and countdown, in screen space
      ctx.save(); ctx.scale(L.u, L.u);
      for (let i = this.banners.length - 1; i >= 0; i--) { const b = this.banners[i], age = now - b.t0; if (age > b.life) { this.banners.splice(i, 1); continue; } const q = age / b.life, sc = still ? 1 : 1 + 0.5 * Math.max(0, 1 - age / 180); ctx.save(); ctx.globalAlpha = q > 0.75 ? 1 - (q - 0.75) / 0.25 : 1; ctx.translate(L.dw / 2, L.board.y - 30); ctx.scale(sc, sc); text(ctx, b.text, 0, 0, 54, b.color, { stroke: 'rgba(20,8,2,.9)', width: 9 }); ctx.restore(); }
      if (game && game.state === 'countdown' || (game && game.state === 'paused' && t < 0)) { const ms = -t, n = Math.max(1, Math.ceil(ms / 1000)), frac = (ms % 1000) / 1000, label = String(n), sc = still ? 1 : 1 + 0.7 * easeOutCubic(frac), alpha = still ? 1 : clamp(0.35 + frac * 1.2, 0, 1); ctx.save(); ctx.globalAlpha = alpha; ctx.translate(L.dw / 2, L.board.y + L.board.h * 0.42); ctx.scale(sc, sc); text(ctx, label, 0, 0, 190, '#fff6c9', { stroke: 'rgba(60,24,6,.9)', width: 20 }); ctx.restore(); }
      else if (game && game.state === 'playing' && t >= 0 && t < 650) { ctx.save(); ctx.globalAlpha = 1 - t / 650; ctx.translate(L.dw / 2, L.board.y + L.board.h * 0.42); ctx.scale(still ? 1 : 1 + t / 650, still ? 1 : 1 + t / 650); text(ctx, '¡YA!', 0, 0, 150, '#7dffb0', { stroke: 'rgba(8,40,20,.9)', width: 16 }); ctx.restore(); }
      if (fs.paused) { ctx.fillStyle = 'rgba(8,12,24,.55)'; ctx.fillRect(0, 0, L.dw, L.dh); text(ctx, 'PAUSA', L.dw / 2, L.dh * 0.45, 96, '#ffffff', { stroke: 'rgba(0,0,0,.6)', width: 12 }); }
      ctx.restore(); ctx.restore();
      return L;
    }
    _drawHole(ctx, L, hl, v, fs, th, colors, now) {
      const color = colors[hl.i], pressed = !!fs.pressed?.[hl.i], pose = v?.pose, active = pose && pose.mood === 'idle';
      // colour ring: always there (it is the hole's identity), brighter while its mole is up, with the time left as an arc
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(color, active ? 0.95 : pressed ? 0.9 : 0.5); ctx.lineWidth = (active ? 6.5 : 4.5) * hl.s; ctx.beginPath(); ctx.ellipse(hl.cx, hl.cy, hl.rx * 1.12, hl.ry * 1.15, 0, 0, TAU); ctx.stroke();
      if (active) { ctx.fillStyle = rad(ctx, hl.cx, hl.cy - 20 * hl.s, 10, 130 * hl.s, [[0, rgba(color, 0.42)], [1, rgba(color, 0)]]); ctx.fillRect(hl.cx - 140, hl.cy - 160 * hl.s, 280, 220 * hl.s); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * hl.s; ctx.beginPath(); ctx.ellipse(hl.cx, hl.cy, hl.rx * 1.18, hl.ry * 1.22, 0, -Math.PI / 2, -Math.PI / 2 + TAU * pose.left); ctx.stroke(); }
      ctx.restore();
      if (pose) {
        const blinkPhase = (now % 3100) / 3100, blink = !fs.reduced && blinkPhase > 0.965 ? (blinkPhase - 0.965) / 0.035 : 0;
        drawMole(ctx, hl, color, pose, hl.i, this.lastLook, blink > 0.5 ? 1 - Math.abs(blink - 1) * 2 + 0 : blink * 2);
        if (pose.mood === 'hit' && pose.stars >= 0 && !fs.reduced) { for (let k = 0; k < 4; k++) { const a = now / 220 + k * TAU / 4; ctx.fillStyle = '#ffe27a'; starPath(ctx, hl.cx + Math.cos(a) * 36 * hl.s, hl.cy - (118 - pose.stars * 24) * hl.s + Math.sin(a) * 9, 7 * hl.s, a); ctx.fill(); } }
        else if (pose.mood === 'hit') { ctx.fillStyle = '#ffe27a'; starPath(ctx, hl.cx, hl.cy - 118 * hl.s, 9, 0); ctx.fill(); }
      }
      // wooden plaque in front of the hole: number and key
      const px = hl.cx, py = hl.cy + hl.ry + 26 * hl.s, dy = pressed ? 3 : 0, key = String(fs.cfg?.keys?.[hl.i] || '').toUpperCase();
      ctx.save(); ctx.translate(px, py + dy); ctx.scale(hl.s, hl.s);
      const same = key === String(hl.i + 1), half = same ? 26 : 42;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(ctx, -half, -14 + (pressed ? 1 : 4), half * 2, 28, 9); ctx.fill();
      rr(ctx, -half, -14, half * 2, 28, 9); ctx.fillStyle = pressed ? shade(color, 0.1) : th.plate; ctx.fill();
      if (same) { ctx.fillStyle = color; rr(ctx, -half, -14, half * 2, 28, 9); ctx.fill(); text(ctx, key, 0, 1, 20, '#201006', { weight: 900 }); }
      else { ctx.fillStyle = color; rr(ctx, -half, -14, 28, 28, 9); ctx.fill(); text(ctx, String(hl.i + 1), -28, 1, 19, '#201006', { weight: 900 }); text(ctx, key, 10, 1, 17, th.ink, { weight: 900 }); }
      ctx.restore();
    }
    // Pointer position (CSS pixels, relative to the canvas) → hole index or -1, using the last drawn layout.
    holeAt(x, y) { return this.layerSet ? holeAt(this.layerSet.L, x, y) : -1; }
    get layout() { return this.layerSet?.L || null; }
  }

  // ── a self-running preview for the gallery card: moles pop up in turn ──────────────────────────────
  const previews = new WeakMap();
  function drawPreview(ctx, w, h, now, active, reduced, cfgOverride = {}, dpr = 1) {
    let scene = previews.get(ctx); if (!scene) { scene = new Scene(); previews.set(ctx, scene); }
    const period = 1100, cycle = Math.floor(now / period), local = now - cycle * period, hole = active ? (cycle * 3 + 1) % 8 : 1;
    const leaveAt = 800, mole = { hole, appearAt: 0, leaveAt, status: 'pending', upMs: leaveAt }, t = active ? local : 420;
    const hit = active && local > 640 ? { hole, appearAt: 0, leaveAt, status: 'hit', hitAt: 640 } : null;
    const cfg = { theme: 'day', title: 'TOPO LOCO', keys: Model.KEY_PRESETS.numbers, holeColors: Model.HOLE_COLORS, effects: false, motion: !reduced, ...cfgOverride };
    scene.draw(ctx, w, h, { now: active ? now : 0, t, game: { state: 'preview', moles: hit ? [] : [mole], history: hit ? [hit] : [] }, cfg, pressed: [], reduced: !active || reduced, bass: 0, dpr });
  }

  const api = { Scene, layout, holeAt, molePose, drawPreview, THEMES, shade, mix, rgba };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TopoStage = api;
})(typeof window === 'undefined' ? globalThis : window);
