/* Escenarios de la historieta: habitaciones en perspectiva de un punto de fuga (pared del fondo, paredes laterales, techo y piso) y exteriores
   con cielo y horizonte. Cada escenario se genera como SVG a las medidas exactas de la viñeta y con el piso a la altura donde se paran los
   equipos (`horizon`), así los equipos reales de la planta quedan «de pie» sobre el suelo. `time`: mañana, día, tarde o noche. */
(function (root) {
  "use strict";
  const I = root.Illustration || (typeof require === "function" ? require("./illustration.js") : {});
  const { lerp, clamp, n } = I;
  const pts = (a) => a.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
  const poly = (a, fill, extra = "") => `<polygon points="${pts(a)}" fill="${fill}" ${extra}/>`;
  // En viñetas muy bajas o angostas algunas piezas se encogen hasta medir menos de cero: se recortan a cero para no producir SVG inválido.
  const rect = (x, y, w, h, fill, extra = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}" fill="${fill}" ${extra}/>`;
  const line = (a, b, stroke, w = 1, extra = "") => `<line x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
  const text = (x, y, s, size, fill, extra = "") => `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" font-weight="800" fill="${fill}" font-family="Manrope,Arial,sans-serif" text-anchor="middle" ${extra}>${I.esc(s)}</text>`;
  let uid = 0;
  const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // ── La habitación: espacio de la pared del fondo (u, v ∈ 0–1), de las paredes laterales y del piso ────────────────────
  function room(W, H, horizon, o = {}) {
    const yh = H * horizon, backW = o.backW ?? 0.6, wallH = o.wallH ?? 0.86;
    const bx0 = W * (1 - backW) / 2, bx1 = W - bx0, by0 = yh * (1 - wallH);
    const vx = W / 2, vy = by0 + (yh - by0) * (o.eye ?? 0.56);
    const kL = (x) => (vx - x) / (vx - bx0), kR = (x) => (x - vx) / (bx1 - vx);
    const side = (k) => (x, v) => [x, lerp(vy + (by0 - vy) * k(x), vy + (yh - vy) * k(x), v)];
    const kn = vx / (vx - bx0);
    // Posición x de un punto de la pared lateral a una profundidad t (0 = junto a la cámara, 1 = pared del fondo): reparte parejo en el espacio real.
    const depth = (t) => 1 / lerp(1 / kn, 1, t);
    return {
      W, H, yh, bx0, bx1, by0, vx, vy, kn,
      back: { pt: (u, v) => [lerp(bx0, bx1, u), lerp(by0, yh, v)], w: bx1 - bx0, h: yh - by0 },
      left: { pt: side(kL), x: (t) => vx - depth(t) * (vx - bx0) },
      right: { pt: side(kR), x: (t) => vx + depth(t) * (bx1 - vx) },
      floor: { pt: (u, y) => [vx + u * (W / 2) * (y - vy) / (H - vy), y] },
    };
  }
  const quad = (wall, xa, xb, v0, v1) => [wall.pt(xa, v0), wall.pt(xb, v0), wall.pt(xb, v1), wall.pt(xa, v1)];

  // ── Piezas comunes ─────────────────────────────────────────────────────────────────────────────────────────────────
  function shell(r, c) {
    const { W, H, yh, bx0, bx1, by0, vx, vy } = r;
    const id = `g${++uid}`;
    const out = [`<defs>
      <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${I.shade(c.wall, 0.08)}"/><stop offset="1" stop-color="${I.shade(c.wall, -0.08)}"/></linearGradient>
      <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${I.shade(c.floor, -0.16)}"/><stop offset=".35" stop-color="${c.floor}"/><stop offset="1" stop-color="${I.shade(c.floor, 0.1)}"/></linearGradient>
      <linearGradient id="${id}ao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
      <linearGradient id="${id}ce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${I.shade(c.ceiling, -0.1)}"/><stop offset="1" stop-color="${c.ceiling}"/></linearGradient>
      <radialGradient id="${id}v" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient>
    </defs>`];
    const k0 = r.vx / (r.vx - bx0), yl = (y) => vy + (y - vy) * k0;
    // techo, pared del fondo, paredes laterales y piso
    out.push(poly([[0, yl(by0)], [W, yl(by0)], [bx1, by0], [bx0, by0]], `url(#${id}ce)`));
    out.push(poly([[0, yl(by0)], [bx0, by0], [bx0, yh], [0, yl(yh)]], I.shade(c.side || c.wall, -0.06)));
    out.push(poly([[W, yl(by0)], [bx1, by0], [bx1, yh], [W, yl(yh)]], I.shade(c.side || c.wall, -0.2)));
    out.push(rect(bx0, by0, bx1 - bx0, yh - by0, `url(#${id}w)`, c.wall ? `style="--w:1"` : ""));
    out.push(poly([[0, yl(yh)], [bx0, yh], [bx1, yh], [W, yl(yh)], [W, H], [0, H]], `url(#${id}f)`));
    return { out, id, yl };
  }
  // Líneas de fuga del piso (juntas de loseta) y del techo (vigas).
  function floorLines(r, color, columns = 14, rows = 9, alpha = 0.25) {
    const { W, H, yh, vx, vy } = r, out = [];
    for (let i = -columns; i <= columns; i++) out.push(line([vx + (i / columns) * W * 1.15, H + 2], [vx + (i / columns) * W * 0.14 * ((yh - vy) / (H - vy)) * 4, yh], color, 1.1, `opacity="${alpha}"`));
    for (let j = 1; j <= rows; j++) { const t = (j / rows) ** 1.9, y = lerp(yh, H, t); out.push(line([0, y], [W, y], color, 1.1, `opacity="${alpha}"`)); }
    return out.join("");
  }
  function beams(r, color, count = 7, alpha = 0.4) {
    const { W, bx0, bx1, by0, vx, vy } = r, k0 = vx / (vx - bx0), out = [];
    for (let i = 0; i <= count; i++) { const u = i / count; out.push(line([lerp(bx0, bx1, u), by0], [vx + (lerp(bx0, bx1, u) - vx) * k0, vy + (by0 - vy) * k0], color, 3, `opacity="${alpha}"`)); }
    for (let t = 0.15; t < 1; t += 0.28) { const y = lerp(r.by0, vy + (by0 - vy) * k0, t); out.push(line([r.left.x(t) - (t < 1 ? 0 : 0), y], [r.right.x(t), y], color, 2.4, `opacity="${alpha * 0.7}"`)); }
    return out.join("");
  }
  const lampOn = (r, u, t, c = "#fff7d6") => {
    const [x, y] = r.back.pt(u, 0), yy = y + 22 * t + 12, w = 46 * t;
    return `<g><line x1="${n(x)}" y1="${n(y)}" x2="${n(x)}" y2="${n(yy - 8)}" stroke="#555d6b" stroke-width="2"/><path d="M${n(x - w)} ${n(yy + 8)} L${n(x - w * 0.55)} ${n(yy - 8)} L${n(x + w * 0.55)} ${n(yy - 8)} L${n(x + w)} ${n(yy + 8)}Z" fill="#3a4252"/><ellipse cx="${n(x)}" cy="${n(yy + 9)}" rx="${n(w * 0.8)}" ry="${n(4 * t + 1)}" fill="${c}"/><polygon points="${pts([[x - w * 0.8, yy + 10], [x + w * 0.8, yy + 10], [x + w * 2.6, r.yh], [x - w * 2.6, r.yh]])}" fill="${c}" opacity=".13"/></g>`;
  };
  // Ventana en la pared del fondo con rayo de luz que cae al piso.
  function windowBack(r, u, v, w, h, o = {}) {
    const [x0, y0] = r.back.pt(u, v), [x1, y1] = r.back.pt(u + w, v + h), sky = o.sky || ["#9fd3ff", "#e6f4ff"], id = `g${++uid}`;
    const g = [`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>`,
      rect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12, o.frame || "#e8ecf2", `stroke="#8d97a8" stroke-width="2"`), rect(x0, y0, x1 - x0, y1 - y0, `url(#${id})`),
      line([(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1], o.frame || "#e8ecf2", 4), line([x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2], o.frame || "#e8ecf2", 4),
      rect(x0 - 10, y1 + 6, x1 - x0 + 20, 7, "#cfd5df", `stroke="#8d97a8" stroke-width="1.4"`)];
    if (o.shaft !== false) g.push(poly([[x0, y1], [x1, y1], [x1 + (x1 - x0) * 0.7, r.yh + (r.H - r.yh) * 0.5], [x0 + (x1 - x0) * 0.4, r.yh + (r.H - r.yh) * 0.5]], "#fff", `opacity="${o.shaftAlpha ?? 0.16}" style="mix-blend-mode:soft-light"`));
    return g.join("");
  }
  // Ventana en una pared lateral (en perspectiva).
  function windowSide(r, wall, t0, t1, v0, v1, sky = ["#9fd3ff", "#e6f4ff"]) {
    const w = wall === "left" ? r.left : r.right, xa = w.x(t0), xb = w.x(t1), id = `g${++uid}`;
    const q = quad(w, xa, xb, v0, v1), q2 = quad(w, xa, xb, v0 - 0.02, v1 + 0.02);
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>${poly(q2, "#e8ecf2", `stroke="#8d97a8" stroke-width="2"`)}${poly(q, `url(#${id})`)}${poly(quad(w, xa, xb, (v0 + v1) / 2 - 0.01, (v0 + v1) / 2 + 0.01), "#e8ecf2")}`;
  }
  // Estante con cajas en la pared del fondo.
  function shelfBack(r, u, v, w, h, o = {}) {
    const rows = o.rows ?? 3, cols = o.cols ?? 4, rnd = seeded(o.seed ?? 7), [x0, y0] = r.back.pt(u, v), [x1, y1] = r.back.pt(u + w, v + h), out = [];
    const cw = (x1 - x0) / cols, rh = (y1 - y0) / rows, palette = o.palette || ["#c99960", "#b98a50", "#d8a96b", "#a87a45"];
    out.push(rect(x0, y0, x1 - x0, y1 - y0, "rgba(20,30,50,.18)"));
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) if (rnd() > 0.18) { const bw = cw * (0.55 + rnd() * 0.35), bh = rh * (0.45 + rnd() * 0.35); out.push(rect(x0 + i * cw + (cw - bw) / 2, y0 + (j + 1) * rh - bh - 5, bw, bh, palette[Math.floor(rnd() * palette.length)], `stroke="#111b30" stroke-opacity=".45" stroke-width="1.4"`)); }
      out.push(rect(x0 - 4, y0 + (j + 1) * rh - 5, x1 - x0 + 8, 6, o.beam || "#2f5d8c"));
    }
    out.push(rect(x0 - 4, y0, 6, y1 - y0 + 1, o.post || "#d9701f"), rect(x1 - 2, y0, 6, y1 - y0 + 1, o.post || "#d9701f"));
    return out.join("");
  }
  // Estante en pared lateral: bahías a lo largo de la profundidad.
  function shelfSide(r, wall, t0, t1, o = {}) {
    const w = wall === "left" ? r.left : r.right, rows = o.rows ?? 3, bays = o.bays ?? 3, rnd = seeded(o.seed ?? 3), out = [];
    const v0 = o.v0 ?? 0.12, v1 = o.v1 ?? 0.98, palette = o.palette || ["#c99960", "#b98a50", "#d8a96b"];
    const xs = Array.from({ length: bays + 1 }, (_, i) => w.x(lerp(t0, t1, i / bays)));
    out.push(poly(quad(w, xs[0], xs[bays], v0, v1), "rgba(20,30,50,.2)"));
    for (let b = 0; b < bays; b++) for (let j = 0; j < rows; j++) {
      const va = lerp(v0, v1, j / rows), vb = lerp(v0, v1, (j + 1) / rows);
      if (rnd() > 0.2) out.push(poly(quad(w, lerp(xs[b], xs[b + 1], 0.12), lerp(xs[b], xs[b + 1], 0.88), lerp(va, vb, 0.38), vb - 0.012), palette[Math.floor(rnd() * palette.length)], `stroke="#111b30" stroke-opacity=".4" stroke-width="1.3"`));
      out.push(poly(quad(w, xs[b], xs[b + 1], vb - 0.012, vb + 0.004), o.beam || "#2f5d8c"));
    }
    for (const x of xs) out.push(poly(quad(w, x - 3, x + 3, v0, v1 + 0.004), o.post || "#d9701f"));
    return out.join("");
  }
  const sign = (r, u, v, w, h, label, bg = "#f2b705", fg = "#111b30") => { const [x0, y0] = r.back.pt(u, v), [x1, y1] = r.back.pt(u + w, v + h); return `${rect(x0, y0, x1 - x0, y1 - y0, bg, `rx="4" stroke="#111b30" stroke-width="2.4"`)}${text((x0 + x1) / 2, (y0 + y1) / 2 + (y1 - y0) * 0.16, label, (y1 - y0) * 0.42, fg)}`; };
  const poster = (r, u, v, w, h, fill, glyph) => { const [x0, y0] = r.back.pt(u, v), [x1, y1] = r.back.pt(u + w, v + h); return `${rect(x0, y0, x1 - x0, y1 - y0, "#fff", `stroke="#8d97a8" stroke-width="2"`)}${rect(x0 + 5, y0 + 5, x1 - x0 - 10, y1 - y0 - 10, fill)}${glyph ? text((x0 + x1) / 2, (y0 + y1) / 2 + 8, glyph, Math.min(x1 - x0, y1 - y0) * 0.5, "#fff") : ""}`; };
  const hazard = (r, u, v, w, h) => { const [x0, y0] = r.back.pt(u, v), [x1, y1] = r.back.pt(u + w, v + h), id = `g${++uid}`; return `<defs><pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="13" height="26" fill="#f2b705"/><rect x="13" width="13" height="26" fill="#1c2434"/></pattern></defs>${rect(x0, y0, x1 - x0, y1 - y0, `url(#${id})`, `stroke="#111b30" stroke-width="1.6"`)}`; };
  const plantPot = (x, y, s, c = "#2f9e5b") => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})"><path d="M-14 0 L-10 -22 L10 -22 L14 0Z" fill="#b8613a" stroke="#111b30" stroke-opacity=".5" stroke-width="2"/><g fill="${c}" stroke="#111b30" stroke-opacity=".4" stroke-width="1.6"><path d="M0 -22 C-26 -34 -30 -62 -10 -76 C-8 -56 0 -48 0 -22Z"/><path d="M0 -22 C26 -34 30 -62 10 -76 C8 -56 0 -48 0 -22Z"/><path d="M0 -22 C-8 -44 -6 -70 0 -88 C6 -70 8 -44 0 -22Z"/></g></g>`;
  const barrel = (x, y, s, c = "#2f5d8c") => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})"><rect x="-17" y="-46" width="34" height="46" rx="6" fill="${c}" stroke="#111b30" stroke-opacity=".6" stroke-width="2"/><rect x="-17" y="-34" width="34" height="5" fill="#000" opacity=".25"/><rect x="-17" y="-16" width="34" height="5" fill="#000" opacity=".25"/><ellipse cx="0" cy="-46" rx="17" ry="5" fill="${I.shade(c, 0.2)}"/></g>`;
  const cone = (x, y, s) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})"><path d="M-14 0 L-6 -36 L6 -36 L14 0Z" fill="#f26b1d" stroke="#111b30" stroke-opacity=".6" stroke-width="2"/><path d="M-10 -14 L10 -14M-7 -26 L7 -26" stroke="#fff" stroke-width="5"/><rect x="-18" y="-3" width="36" height="5" rx="2" fill="#2a2f3a"/></g>`;
  const crate = (x, y, w, h, c = "#c99960") => `<g>${rect(x, y - h, w, h, c, `stroke="#111b30" stroke-opacity=".6" stroke-width="2"`)}${poly([[x, y - h], [x + w, y - h], [x + w - 8, y - h - 9], [x + 8, y - h - 9]], I.shade(c, 0.22), `stroke="#111b30" stroke-opacity=".4" stroke-width="1.6"`)}${line([x + w / 2, y - h], [x + w / 2, y], "#000", 2.4, `opacity=".28"`)}</g>`;
  const cloud = (x, y, s) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" fill="#fff" opacity=".92"><ellipse cx="0" cy="0" rx="46" ry="16"/><ellipse cx="-22" cy="-10" rx="22" ry="16"/><ellipse cx="14" cy="-14" rx="26" ry="18"/></g>`;

  const pipeH = (x0, y, x1, color = "#3f8f6b", w = 12) => `<g><rect x="${n(x0)}" y="${n(y)}" width="${n(Math.max(0, x1 - x0))}" height="${n(w)}" fill="${color}" stroke="#111b30" stroke-opacity=".45" stroke-width="1.6"/><rect x="${n(x0)}" y="${n(y + 2)}" width="${n(Math.max(0, x1 - x0))}" height="${n(w * 0.25)}" fill="#fff" opacity=".28"/>${Array.from({ length: Math.max(0, Math.floor((x1 - x0) / 90)) }, (_, i) => rect(x0 + 40 + i * 90, y - 3, 8, w + 6, "#4a5568")).join("")}</g>`;
  const pipeV = (x, y0, y1, color = "#3f8f6b", w = 12) => `<g><rect x="${n(x)}" y="${n(y0)}" width="${n(w)}" height="${n(Math.max(0, y1 - y0))}" fill="${color}" stroke="#111b30" stroke-opacity=".45" stroke-width="1.6"/><rect x="${n(x + 2)}" y="${n(y0)}" width="${n(w * 0.25)}" height="${n(Math.max(0, y1 - y0))}" fill="#fff" opacity=".28"/></g>`;
  const valveWheel = (x, y, s = 1) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})"><circle r="15" fill="none" stroke="#c9372c" stroke-width="5"/><path d="M-15 0H15M0 -15V15" stroke="#c9372c" stroke-width="4"/><circle r="4" fill="#4a5568"/></g>`;
  const gauge = (x, y, r = 14) => `<g><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#fff" stroke="#111b30" stroke-width="2.4"/><path d="M${n(x)} ${n(y)} L${n(x + r * 0.55)} ${n(y - r * 0.5)}" stroke="#c9372c" stroke-width="2.4" stroke-linecap="round"/><path d="M${n(x - r * 0.7)} ${n(y + r * 0.2)} A${n(r * 0.75)} ${n(r * 0.75)} 0 0 1 ${n(x + r * 0.7)} ${n(y + r * 0.2)}" fill="none" stroke="#2f9e5b" stroke-width="2"/></g>`;
  const tankV = (x, base, w, h, color = "#aab6c4") => `<g>${rect(x, base - h, w, h, color, `stroke="#111b30" stroke-opacity=".5" stroke-width="2"`)}<ellipse cx="${n(x + w / 2)}" cy="${n(base - h)}" rx="${n(w / 2)}" ry="${n(w * 0.12)}" fill="${I.shade(color, 0.25)}" stroke="#111b30" stroke-opacity=".5" stroke-width="2"/><rect x="${n(x + w * 0.1)}" y="${n(base - h)}" width="${n(w * 0.14)}" height="${n(h)}" fill="#fff" opacity=".28"/><ellipse cx="${n(x + w / 2)}" cy="${n(base)}" rx="${n(w / 2)}" ry="${n(w * 0.12)}" fill="${I.shade(color, -0.12)}"/></g>`;
  const monitor = (x, y, w, h, hue = "#34c3a1", seed = 1) => { const rnd = seeded(seed); let d = `M${n(x + 6)} ${n(y + h - 8)}`; for (let i = 1; i <= 8; i++) d += ` L${n(x + 6 + ((w - 12) * i) / 8)} ${n(y + 8 + rnd() * (h - 20))}`; return `<g>${rect(x, y, w, h, "#12192b", `rx="4" stroke="#3a4560" stroke-width="3"`)}${rect(x + 4, y + 4, w - 8, h - 8, "#0b2a3a")}<path d="${d}" fill="none" stroke="${hue}" stroke-width="2.2"/><circle cx="${n(x + w - 10)}" cy="${n(y + 10)}" r="3" fill="${rnd() > 0.5 ? "#e0372c" : "#f2b705"}"/></g>`; };
  const carBack = (x, base, w, color = "#c9372c") => { const h = w * 0.5; return `<g>${rect(x, base - h * 0.62, w, h * 0.62, color, `rx="${n(w * 0.06)}" stroke="#111b30" stroke-opacity=".6" stroke-width="2"`)}${poly([[x + w * 0.14, base - h * 0.62], [x + w * 0.22, base - h], [x + w * 0.78, base - h], [x + w * 0.86, base - h * 0.62]], I.shade(color, -0.12), `stroke="#111b30" stroke-opacity=".6" stroke-width="2"`)}${poly([[x + w * 0.2, base - h * 0.66], [x + w * 0.26, base - h * 0.94], [x + w * 0.74, base - h * 0.94], [x + w * 0.8, base - h * 0.66]], "#8fc4e8")}${rect(x + w * 0.05, base - h * 0.5, w * 0.14, h * 0.12, "#ff5a4a")}${rect(x + w * 0.81, base - h * 0.5, w * 0.14, h * 0.12, "#ff5a4a")}${rect(x + w * 0.38, base - h * 0.34, w * 0.24, h * 0.1, "#f4f4ef")}${rect(x + w * 0.1, base - h * 0.06, w * 0.16, h * 0.1, "#1c2434")}${rect(x + w * 0.74, base - h * 0.06, w * 0.16, h * 0.1, "#1c2434")}</g>`; };
  const column = (x, y0, y1, w = 34, color = "#bcc3cc") => `<g>${rect(x, y0, w, y1 - y0, color, `stroke="#111b30" stroke-opacity=".4" stroke-width="2"`)}${rect(x + 3, y0, w * 0.2, y1 - y0, "#fff", `opacity=".3"`)}${rect(x, y1 - (y1 - y0) * 0.09, w, (y1 - y0) * 0.09, "#e0a800", `opacity=".85"`)}${rect(x, y0 + (y1 - y0) * 0.42, w, (y1 - y0) * 0.04, "#2347d9", `opacity=".55"`)}</g>`;
  const hedge = (x, base, w, h, color = "#3f9a52") => { const o = [rect(x, base - h, w, h, color, `rx="${n(h * 0.3)}" stroke="#111b30" stroke-opacity=".35" stroke-width="2"`)]; for (let i = 0; i < w; i += 18) o.push(`<circle cx="${n(x + i + 9)}" cy="${n(base - h)}" r="${n(h * 0.28)}" fill="${I.shade(color, 0.08)}"/>`); return o.join(""); };
  const tinaco = (x, base, r = 34, color = "#2f6fb0") => `<g><ellipse cx="${n(x)}" cy="${n(base)}" rx="${n(r)}" ry="${n(r * 0.18)}" fill="#000" opacity=".25"/><rect x="${n(x - r)}" y="${n(base - r * 1.5)}" width="${n(r * 2)}" height="${n(r * 1.5)}" rx="${n(r * 0.3)}" fill="${color}" stroke="#111b30" stroke-opacity=".5" stroke-width="2.4"/><ellipse cx="${n(x)}" cy="${n(base - r * 1.5)}" rx="${n(r * 0.95)}" ry="${n(r * 0.3)}" fill="${I.shade(color, 0.2)}" stroke="#111b30" stroke-opacity=".5" stroke-width="2.4"/><rect x="${n(x - r * 0.7)}" y="${n(base - r * 1.4)}" width="${n(r * 0.2)}" height="${n(r * 1.2)}" fill="#fff" opacity=".25"/></g>`;
  const brush = (x, y, h, color = "#2f6fb0") => `<g>${rect(x - 4, y, 8, h, "#6b7686")}${Array.from({ length: Math.floor(h / 8) }, (_, i) => `<path d="M${n(x - 4)} ${n(y + i * 8 + 4)} l-18 -3 M${n(x + 4)} ${n(y + i * 8 + 4)} l18 -3" stroke="${color}" stroke-width="6" stroke-linecap="round"/>`).join("")}</g>`;
  const stripCurtain = (x0, y0, x1, y1) => Array.from({ length: Math.max(0, Math.floor((x1 - x0) / 16)) }, (_, i) => rect(x0 + i * 16 + 2, y0, 12, y1 - y0, "#cfe6ee", `opacity=".62" stroke="#8fb5c4" stroke-width="1"`)).join("");
  const skyline = (W, yh, rnd, color = "#aab6c8") => Array.from({ length: 9 }, (_, i) => { const w = W * (0.07 + rnd() * 0.07), h = 50 + rnd() * 120, x = (i / 9) * W * 1.05; return rect(x, yh - h, w, h, color, `stroke="#111b30" stroke-opacity=".25" stroke-width="2"`); }).join("");

  // Luz de la hora del día y viñeta.
  function mood(r, time, id) {
    const { W, H } = r, out = [];
    const T = { manana: ["#ffd79a", 0.2, "soft-light"], tarde: ["#ff8a3c", 0.3, "multiply"], noche: ["#0e1b4d", 0.5, "multiply"] }[time];
    if (T) out.push(rect(0, 0, W, H, T[0], `opacity="${T[1]}" style="mix-blend-mode:${T[2]}"`));
    out.push(rect(0, 0, W, H, `url(#${id}v)`));
    return out.join("");
  }

  // ── Escenarios ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const SETS = {
    // Taller de maquinado: lámina, tablero de herramientas, estante con latas y líneas de seguridad amarillas.
    taller(r, o) {
      const c = { wall: "#c9d3de", side: "#b9c5d2", floor: "#9aa3ad", ceiling: "#dfe5ec" }, s = shell(r, c), out = s.out, { yh, H } = r;
      out.push(beams(r, "#7f8b9b", 8, 0.35), floorLines(r, "#6e7783", 12, 8, 0.22));
      // lámina acanalada arriba y zócalo
      const [a0, b0] = [r.back.pt(0, 0), r.back.pt(1, 0.5)];
      for (let x = a0[0]; x < b0[0]; x += 22) out.push(line([x, a0[1]], [x, b0[1]], "#8995a5", 1.4, `opacity=".34"`));
      out.push(poly([r.back.pt(0, 0.62), r.back.pt(1, 0.62), r.back.pt(1, 1), r.back.pt(0, 1)], "#9fb0c3", `opacity=".55"`));
      out.push(windowBack(r, 0.06, 0.1, 0.2, 0.3, { sky: ["#8fc7ff", "#e9f5ff"] }), shelfBack(r, 0.74, 0.28, 0.22, 0.58, { rows: 3, cols: 3, palette: ["#e0702a", "#2f5d8c", "#d9c34a"], seed: 11 }));
      out.push(sign(r, 0.34, 0.08, 0.3, 0.1, "SEGURIDAD PRIMERO"), poster(r, 0.3, 0.3, 0.1, 0.22, "#2f5d8c", "EPP"), hazard(r, 0, 0.955, 1, 0.045));
      out.push(shelfSide(r, "left", 0.2, 0.8, { rows: 3, bays: 3, seed: 5, palette: ["#e0702a", "#c99960", "#2f5d8c"] }), lampOn(r, 0.25, 1), lampOn(r, 0.78, 1));
      // líneas de seguridad en el piso
      const f = (u, y) => r.floor.pt(u, y);
      out.push(poly([f(-1.2, yh + (H - yh) * 0.55), f(1.2, yh + (H - yh) * 0.55), f(1.2, yh + (H - yh) * 0.6), f(-1.2, yh + (H - yh) * 0.6)], "#f2b705", `opacity=".8"`));
      out.push(barrel(r.W * 0.1, H * 0.93, 1.25, "#2f5d8c"), cone(r.W * 0.92, H * 0.95, 1.2));
      out.push(mood(r, o.time, s.id));
      return out.join("");
    },
    // Cocina económica: loseta blanca con cenefa azul, ventana, campana, repisa con frascos y piso a cuadros.
    cocina(r, o) {
      const c = { wall: "#f2eadb", side: "#e6dcc8", floor: "#c9b79e", ceiling: "#f7f2e8" }, s = shell(r, c), out = s.out, { yh, H } = r;
      out.push(floorLines(r, "#8a7762", 14, 10, 0.3));
      // loseta
      const [x0, y0] = r.back.pt(0, 0), [x1, y1] = r.back.pt(1, 0.68), step = (x1 - x0) / 18;
      for (let x = x0; x <= x1; x += step) out.push(line([x, y0], [x, y1], "#cbbfa9", 1.2, `opacity=".7"`));
      for (let y = y0; y <= y1; y += step) out.push(line([x0, y], [x1, y], "#cbbfa9", 1.2, `opacity=".7"`));
      out.push(poly([r.back.pt(0, 0.5), r.back.pt(1, 0.5), r.back.pt(1, 0.58), r.back.pt(0, 0.58)], "#2f6fb0", `opacity=".9"`), poly([r.back.pt(0, 0.68), r.back.pt(1, 0.68), r.back.pt(1, 1), r.back.pt(0, 1)], "#d8cdb7"));
      out.push(windowBack(r, 0.08, 0.1, 0.18, 0.32, { sky: ["#9fd3ff", "#fdf0d0"], frame: "#fff" }));
      // repisa con frascos
      const [rx, ry] = r.back.pt(0.72, 0.22), [rx2] = r.back.pt(0.96, 0);
      out.push(rect(rx, ry, rx2 - rx, 9, "#8a5a2c", `stroke="#111b30" stroke-opacity=".5" stroke-width="1.6"`));
      ["#d9701f", "#c9372c", "#e6c23a", "#2f9e5b", "#6a3fb0"].forEach((cc, i) => out.push(rect(rx + 12 + i * ((rx2 - rx - 24) / 5), ry - 30, 24, 30, cc, `rx="4" stroke="#111b30" stroke-opacity=".5" stroke-width="1.6"`), rect(rx + 12 + i * ((rx2 - rx - 24) / 5) + 3, ry - 36, 18, 7, "#e8e2d2")));
      // utensilios colgados
      const [ux, uy] = r.back.pt(0.4, 0.14);
      out.push(rect(ux, uy, r.back.w * 0.24, 5, "#555d6b"));
      for (let i = 0; i < 5; i++) { const xx = ux + 14 + i * (r.back.w * 0.24 - 28) / 4; out.push(line([xx, uy + 3], [xx, uy + 30 + (i % 2) * 14], "#8d97a8", 3), `<ellipse cx="${n(xx)}" cy="${n(uy + 40 + (i % 2) * 14)}" rx="10" ry="12" fill="${["#b87333", "#8d97a8", "#b87333", "#555d6b", "#b87333"][i]}" stroke="#111b30" stroke-opacity=".5" stroke-width="1.6"/>`); }
      out.push(poster(r, 0.3, 0.3, 0.07, 0.14, "#d9701f", "MENÚ"), lampOn(r, 0.5, 1, "#fff0c2"));
      out.push(shelfSide(r, "right", 0.2, 0.75, { rows: 2, bays: 2, seed: 2, palette: ["#d9c34a", "#c9372c", "#e8e2d2"], post: "#8a5a2c", beam: "#8a5a2c", v0: 0.3 }), plantPot(r.W * 0.1, H * 0.95, 1.4));
      out.push(mood(r, o.time, s.id));
      return out.join("");
    },
    // Bodega: estantería alta con cajas, andén con puerta enrollable y piso de concreto con líneas amarillas.
    bodega(r, o) {
      const c = { wall: "#d3d9e0", side: "#bfc7d1", floor: "#a2a9b2", ceiling: "#e3e8ee" }, s = shell(r, c), out = s.out, { yh, H } = r;
      out.push(beams(r, "#8a95a4", 9, 0.38), floorLines(r, "#727b87", 12, 8, 0.2));
      // puerta enrollable al fondo
      const [dx0, dy0] = r.back.pt(0.4, 0.12), [dx1, dy1] = r.back.pt(0.64, 1);
      out.push(rect(dx0 - 8, dy0 - 8, dx1 - dx0 + 16, dy1 - dy0 + 8, "#59636f"), rect(dx0, dy0, dx1 - dx0, dy1 - dy0, "#aeb7c3"));
      for (let y = dy0 + 10; y < dy1; y += 14) out.push(line([dx0, y], [dx1, y], "#7b8594", 2, `opacity=".7"`));
      out.push(sign(r, 0.42, 0.02, 0.2, 0.08, "MUELLE 2", "#2f5d8c", "#fff"), hazard(r, 0.39, 0.93, 0.26, 0.07));
      out.push(shelfBack(r, 0.04, 0.12, 0.3, 0.8, { rows: 4, cols: 4, seed: 21 }), shelfBack(r, 0.7, 0.12, 0.28, 0.8, { rows: 4, cols: 4, seed: 31 }));
      out.push(shelfSide(r, "left", 0.15, 0.85, { rows: 4, bays: 4, seed: 9, v0: 0.05 }), shelfSide(r, "right", 0.15, 0.85, { rows: 4, bays: 4, seed: 19, v0: 0.05 }));
      out.push(lampOn(r, 0.22, 1), lampOn(r, 0.78, 1), lampOn(r, 0.5, 1));
      const f = (u, y) => r.floor.pt(u, y), y1 = yh + (H - yh) * 0.5;
      out.push(poly([f(-1.2, y1), f(1.2, y1), f(1.2, y1 + 8), f(-1.2, y1 + 8)], "#f2b705", `opacity=".75"`), crate(r.W * 0.05, H * 0.97, 54, 40), crate(r.W * 0.9, H * 0.97, 60, 46, "#b98a50"));
      out.push(mood(r, o.time, s.id));
      return out.join("");
    },
    // Cabina de pintura: paneles blancos, filtros en el techo, franjas de peligro, ducto grande y salpicaduras de colores.
    pintura(r, o) {
      const c = { wall: "#eef2f6", side: "#dfe5ec", floor: "#8d9aa6", ceiling: "#f5f8fb" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
      out.push(floorLines(r, "#667380", 10, 7, 0.2));
      // paneles del fondo
      for (let i = 0; i <= 6; i++) { const [x, y] = r.back.pt(i / 6, 0), [, y2] = r.back.pt(i / 6, 1); out.push(line([x, y], [x, y2], "#c3ccd7", 2)); }
      out.push(poly([r.back.pt(0, 0.75), r.back.pt(1, 0.75), r.back.pt(1, 1), r.back.pt(0, 1)], "#cfd7e1"));
      // filtros del techo y ducto
      for (let i = 0; i < 5; i++) { const t0 = 0.08 + i * 0.18; out.push(poly([[r.left.x(0) + (r.right.x(0) - r.left.x(0)) * 0.3, lerp(r.by0, r.vy, 0.2 + i * 0.1)], [r.left.x(0) + (r.right.x(0) - r.left.x(0)) * 0.7, lerp(r.by0, r.vy, 0.2 + i * 0.1)], [r.left.x(0) + (r.right.x(0) - r.left.x(0)) * 0.68, lerp(r.by0, r.vy, 0.26 + i * 0.1)], [r.left.x(0) + (r.right.x(0) - r.left.x(0)) * 0.32, lerp(r.by0, r.vy, 0.26 + i * 0.1)]], "rgba(120,140,160,.25)", `stroke="#9fb0c3" stroke-width="1.2"`)); void t0; }
      const [px, py] = r.back.pt(0.78, 0.08), [px2, py2] = r.back.pt(1.2, 0.24);
      out.push(rect(px, py, px2 - px, py2 - py, "#aab6c4", `stroke="#6f7c8b" stroke-width="2.4"`), rect(px, py, 14, py2 - py, "#8995a5"), rect(px + (px2 - px) * 0.5, py, 12, py2 - py, "#8995a5"));
      out.push(hazard(r, 0, 0.9, 1, 0.1), sign(r, 0.3, 0.1, 0.3, 0.11, "ZONA DE PINTURA", "#2347d9", "#fff"), shelfBack(r, 0.06, 0.28, 0.22, 0.6, { rows: 3, cols: 3, seed: 4, palette: ["#2fa8e0", "#e6c23a", "#c9372c", "#19a463"], beam: "#7a8696", post: "#7a8696" }));
      out.push(shelfSide(r, "left", 0.2, 0.7, { rows: 3, bays: 2, seed: 8, palette: ["#2fa8e0", "#e6c23a", "#c9372c"], beam: "#7a8696", post: "#7a8696", v0: 0.3 }), lampOn(r, 0.3, 1, "#f4fbff"), lampOn(r, 0.7, 1, "#f4fbff"));
      // salpicaduras de pintura en el piso
      const f = (u, y) => r.floor.pt(u, y), splat = [["#2fa8e0", -0.6, 0.35, 20], ["#e6c23a", 0.5, 0.5, 26], ["#c9372c", -0.2, 0.7, 16], ["#19a463", 0.8, 0.25, 18]];
      for (const [col, u, d, rad] of splat) { const [x, y] = f(u, yh + (H - yh) * d); out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${rad * 1.8}" ry="${rad * 0.55}" fill="${col}" opacity=".7"/>`); }
      out.push(barrel(W * 0.92, H * 0.96, 1.3, "#c9372c"), barrel(W * 0.86, H * 0.98, 1.1, "#2347d9"));
      out.push(mood(r, o.time, s.id));
      return out.join("");
    },
    // Vestíbulo de edificio: paredes cálidas, piso pulido, ventanales, plantas y reloj.
    edificio(r, o) {
      const c = { wall: "#ebdcc3", side: "#dccaa8", floor: "#cfc6b8", ceiling: "#f6efe1" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
      out.push(floorLines(r, "#a89c88", 8, 7, 0.28), beams(r, "#c9b78f", 6, 0.35));
      // paneles de madera y molduras
      for (let i = 0; i < 6; i++) { const q = [r.back.pt(i / 6 + 0.01, 0.2), r.back.pt((i + 1) / 6 - 0.01, 0.2), r.back.pt((i + 1) / 6 - 0.01, 0.9), r.back.pt(i / 6 + 0.01, 0.9)]; out.push(poly(q, "#b88a55", `opacity=".35" stroke="#7a5430" stroke-width="1.4"`)); }
      out.push(poly([r.back.pt(0, 0.9), r.back.pt(1, 0.9), r.back.pt(1, 1), r.back.pt(0, 1)], "#8a6a45"));
      out.push(windowSide(r, "left", 0.25, 0.8, 0.12, 0.62), windowSide(r, "right", 0.25, 0.8, 0.12, 0.62));
      // reloj y placa
      const [cx, cy] = r.back.pt(0.5, 0.1);
      out.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="26" fill="#fff" stroke="#111b30" stroke-width="3.4"/><path d="M${n(cx)} ${n(cy)} L${n(cx)} ${n(cy - 16)} M${n(cx)} ${n(cy)} L${n(cx + 12)} ${n(cy + 5)}" stroke="#111b30" stroke-width="3" stroke-linecap="round"/>`, sign(r, 0.36, 0.2, 0.28, 0.08, "VESTÍBULO", "#2f5d8c", "#fff"));
      out.push(lampOn(r, 0.2, 1, "#fff0c9"), lampOn(r, 0.8, 1, "#fff0c9"), plantPot(W * 0.08, H * 0.95, 1.5), plantPot(W * 0.93, H * 0.95, 1.5, "#3f8f4a"));
      const f = (u, y) => r.floor.pt(u, y), y1 = yh + (H - yh) * 0.3;
      out.push(poly([f(-0.4, y1), f(0.4, y1), f(0.62, H * 0.995), f(-0.62, H * 0.995)], "#9d3b3b", `opacity=".45"`));
      out.push(mood(r, o.time, s.id));
      return out.join("");
    },
  };

  // Muelle de un supermercado: puerta enrollable abierta hacia la calle, rotulo, defensas amarillas y tarimas.
  SETS.muelle = (r, o) => {
    const c = { wall: "#dcd6c8", side: "#c6bfae", floor: "#8d9198", ceiling: "#e8e4d8" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(beams(r, "#8a8472", 8, 0.34), floorLines(r, "#6e7279", 12, 8, 0.2));
    const [dx0, dy0] = r.back.pt(0.22, 0.18), [dx1, dy1] = r.back.pt(0.78, 1), id = `g${++uid}`;
    out.push(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0ff"/><stop offset="1" stop-color="#dff2ff"/></linearGradient></defs>`, rect(dx0 - 10, dy0 - 10, dx1 - dx0 + 20, dy1 - dy0 + 10, "#59636f"), rect(dx0, dy0, dx1 - dx0, dy1 - dy0, `url(#${id})`));
    out.push(rect(dx0, dy1 - (dy1 - dy0) * 0.28, dx1 - dx0, (dy1 - dy0) * 0.28, "#8b9099"), skyline(dx1 - dx0, dy1 - (dy1 - dy0) * 0.28, seeded(3), "#a9b9cf").replace(/x="([\d.]+)"/g, (m, x) => `x="${n(Number(x) + dx0)}"`));
    // camión de espaldas contra el muelle
    const tw = (dx1 - dx0) * 0.52, tx = dx0 + (dx1 - dx0) * 0.24, tb = dy1 - 2;
    out.push(rect(tx, tb - (dy1 - dy0) * 0.7, tw, (dy1 - dy0) * 0.7, "#f4f4ef", `stroke="#111b30" stroke-width="2.4"`), line([tx + tw / 2, tb - (dy1 - dy0) * 0.7], [tx + tw / 2, tb], "#8d97a8", 3), rect(tx, tb - (dy1 - dy0) * 0.7, tw, 12, "#2347d9"), rect(tx + 6, tb - 16, 30, 16, "#1c2434"), rect(tx + tw - 36, tb - 16, 30, 16, "#1c2434"));
    out.push(sign(r, 0.06, 0.04, 0.22, 0.09, "ABARROTES", "#c9372c", "#fff"), sign(r, 0.74, 0.04, 0.2, 0.09, "MUELLE 1", "#2f5d8c", "#fff"), hazard(r, 0.2, 0.95, 0.6, 0.05));
    out.push(shelfBack(r, 0.02, 0.3, 0.16, 0.65, { rows: 3, cols: 2, seed: 12 }), lampOn(r, 0.3, 1), lampOn(r, 0.7, 1));
    out.push(shelfSide(r, "left", 0.25, 0.8, { rows: 3, bays: 2, seed: 6, v0: 0.3 }), crate(W * 0.9, H * 0.97, 62, 50), crate(W * 0.84, H * 0.97, 50, 36, "#b98a50"), cone(W * 0.06, H * 0.95, 1.2));
    out.push(mood(r, o.time, s.id));
    return out.join("");
  };
  // Cuarto de bombas: muros de block, tuberías verdes con válvulas y manómetros, tablero eléctrico y coladera.
  SETS["cuarto-bombas"] = (r, o) => {
    const c = { wall: "#bfc9c4", side: "#aab5b0", floor: "#8c9a9a", ceiling: "#d5dcd8" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(beams(r, "#7d8a86", 7, 0.34), floorLines(r, "#667470", 9, 7, 0.22));
    const [a0] = r.back.pt(0, 0), [b0, b1] = [r.back.pt(1, 0.8)[0], r.back.pt(1, 0.8)[1]];
    for (let y = r.by0; y < yh; y += 26) out.push(line([a0, y], [b0, y], "#9aa7a2", 1.4, `opacity=".6"`));
    out.push(pipeH(...r.back.pt(0.02, 0.32), r.back.pt(0.98, 0.32)[0], "#3f8f6b", 16), pipeH(...r.back.pt(0.02, 0.5), r.back.pt(0.98, 0.5)[0], "#2f6fb0", 12), pipeV(...r.back.pt(0.12, 0.32), r.back.pt(0.12, 1)[1], "#3f8f6b", 14), pipeV(...r.back.pt(0.86, 0.32), r.back.pt(0.86, 1)[1], "#2f6fb0", 14));
    for (const u of [0.12, 0.5, 0.86]) { const [x, y] = r.back.pt(u, 0.32); out.push(valveWheel(x + 7, y - 16, 1), gauge(x + 7, y + 40, 13)); }
    const [cx0, cy0] = r.back.pt(0.64, 0.22), [cx1, cy1] = r.back.pt(0.78, 0.72);
    out.push(rect(cx0, cy0, cx1 - cx0, cy1 - cy0, "#aab4bf", `rx="4" stroke="#111b30" stroke-width="2.4"`), ...[0, 1, 2].map((i) => `<circle cx="${n(cx0 + 16 + i * 16)}" cy="${n(cy0 + 16)}" r="5" fill="${["#2f9e5b", "#f2b705", "#c9372c"][i]}"/>`), rect(cx0 + 10, cy0 + 34, cx1 - cx0 - 20, 34, "#12192b"), sign(r, 0.3, 0.06, 0.4, 0.09, "CUARTO DE BOMBAS", "#2f6fb0", "#fff"), hazard(r, 0, 0.955, 1, 0.045));
    out.push(pipeH(r.left.x(0.9), r.left.pt(r.left.x(0.9), 0.4)[1], r.left.x(0.2), "#3f8f6b", 10), lampOn(r, 0.28, 1, "#f4ffee"), lampOn(r, 0.72, 1, "#f4ffee"), tankV(W * 0.04, H * 0.99, 60, 150, "#3f8f6b"), barrel(W * 0.92, H * 0.96, 1.2, "#2f6fb0"));
    const f = (u, y) => r.floor.pt(u, y), [gx, gy] = f(0.4, yh + (H - yh) * 0.7);
    out.push(rect(gx - 30, gy, 60, 12, "#3a4452"), ...Array.from({ length: 6 }, (_, i) => line([gx - 26 + i * 10, gy], [gx - 26 + i * 10, gy + 12], "#8d97a8", 2)));
    out.push(mood(r, o.time, s.id));
    return out.join("");
  };
  // Planta de alimentos: acero inoxidable, loseta blanca hasta el techo, tanques al fondo y drenaje.
  SETS.alimentos = (r, o) => {
    const c = { wall: "#f1f4f6", side: "#e1e7ec", floor: "#b9c4cc", ceiling: "#f7fafb" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(floorLines(r, "#8fa0ab", 10, 8, 0.28));
    const [x0, y0] = r.back.pt(0, 0), [x1, y1] = r.back.pt(1, 1), step = (x1 - x0) / 20;
    for (let x = x0; x <= x1; x += step) out.push(line([x, y0], [x, y1], "#d2dbe2", 1.2));
    for (let y = y0; y <= y1; y += step) out.push(line([x0, y], [x1, y], "#d2dbe2", 1.2));
    const base = r.back.pt(0, 1)[1];
    const th = r.back.h;
    out.push(tankV(r.back.pt(0.05, 0)[0], base, th * 0.2, th * 0.66, "#a9b8c6"), tankV(r.back.pt(0.22, 0)[0], base, th * 0.16, th * 0.48, "#9aaaba"), tankV(r.back.pt(0.8, 0)[0], base, th * 0.21, th * 0.7, "#a9b8c6"));
    out.push(rect(...r.back.pt(0.4, 0.62), r.back.w * 0.3, 18, "#c4ced7", `stroke="#111b30" stroke-opacity=".4" stroke-width="2"`), sign(r, 0.34, 0.07, 0.32, 0.09, "ÁREA HIGIÉNICA", "#2f9e5b", "#fff"), windowBack(r, 0.44, 0.2, 0.14, 0.2, { sky: ["#d9f0ff", "#fff"], shaft: false }), pipeH(...r.back.pt(0.02, 0.2), r.back.pt(0.98, 0.2)[0], "#aeb9c4", 10));
    out.push(lampOn(r, 0.25, 1, "#f4fbff"), lampOn(r, 0.75, 1, "#f4fbff"), barrel(W * 0.92, H * 0.96, 1.2, "#e8eef2"));
    out.push(mood(r, o.time, s.id));
    return out.join("");
  };
  // Autolavado: túnel azul con rodillos, espuma y charcos.
  SETS.autolavado = (r, o) => {
    const c = { wall: "#9fc4e4", side: "#86b0d6", floor: "#7f8a96", ceiling: "#c9dff0" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(beams(r, "#6a8fb2", 8, 0.4), floorLines(r, "#5d6873", 9, 7, 0.22));
    for (let i = 0; i < 7; i++) { const [x, y] = r.back.pt(0.06 + i * 0.14, 0.14); out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="40" ry="12" fill="#fff" opacity=".8"/><ellipse cx="${n(x - 14)}" cy="${n(y - 6)}" rx="22" ry="10" fill="#fff" opacity=".9"/>`); }
    const [s0, s1] = [r.back.pt(0.1, 0.1), r.back.pt(0.9, 0.1)];
    out.push(sign(r, 0.32, 0.26, 0.36, 0.1, "LAVADO EXPRESS", "#2347d9", "#fff"));
    for (const u of [0.1, 0.9]) { const [x, y] = r.back.pt(u, 0.18); out.push(brush(x, y, r.back.h * 0.6, u < 0.5 ? "#e0372c" : "#2f9e5b")); }
    out.push(line(s0, s1, "#4a5568", 5));
    for (let i = 0; i < 9; i++) { const [x, y] = r.back.pt(0.12 + i * 0.095, 0.1); out.push(`<path d="M${n(x)} ${n(y)} l-4 22 M${n(x)} ${n(y)} l4 22" stroke="#7cc4ff" stroke-width="3" stroke-linecap="round"/>`); }
    out.push(shelfSide(r, "left", 0.3, 0.75, { rows: 2, bays: 2, seed: 4, palette: ["#2f6fb0", "#f2b705", "#e0372c"], v0: 0.5 }), lampOn(r, 0.3, 1, "#f4fbff"), lampOn(r, 0.7, 1, "#f4fbff"));
    const f = (u, y) => r.floor.pt(u, y);
    for (const [u, d, rad] of [[-0.5, 0.45, 70], [0.4, 0.62, 90], [0, 0.85, 60]]) { const [x, y] = f(u, yh + (H - yh) * d); out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${rad}" ry="${n(rad * 0.22)}" fill="#bfe3ff" opacity=".55"/><ellipse cx="${n(x - rad * 0.3)}" cy="${n(y - 2)}" rx="${n(rad * 0.3)}" ry="3" fill="#fff" opacity=".6"/>`); }
    out.push(cone(W * 0.92, H * 0.95, 1.2), barrel(W * 0.05, H * 0.95, 1.1, "#2347d9"));
    out.push(mood(r, o.time, s.id));
    return out.join("");
  };
  // Estacionamiento: columnas, cajones pintados, coches de espaldas y rótulo de salida.
  SETS.estacionamiento = (r, o) => {
    const c = { wall: "#c9ccd1", side: "#b5b9bf", floor: "#6f747c", ceiling: "#dadde1" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(beams(r, "#8a9099", 9, 0.4), floorLines(r, "#555a62", 4, 3, 0.12));
    const f = (u, y) => r.floor.pt(u, y);
    for (let i = -4; i <= 4; i++) out.push(poly([f(i * 0.25 - 0.012, yh + 4), f(i * 0.25 + 0.012, yh + 4), f(i * 0.25 * 1.6 + 0.02, yh + (H - yh) * 0.55), f(i * 0.25 * 1.6 - 0.02, yh + (H - yh) * 0.55)], "#f5f5ef", `opacity=".8"`));
    const colors = ["#c9372c", "#2f6fb0", "#e8e2d2", "#2f9e5b", "#f2b705"];
    [0.08, 0.26, 0.74, 0.9].forEach((u, i) => { const [x, y] = r.back.pt(u, 1); out.push(carBack(x - r.back.w * 0.07, y - 4, r.back.w * 0.14, colors[i % colors.length])); });
    for (const u of [0.18, 0.5, 0.82]) { const [x, y0] = r.back.pt(u, 0), [, y1] = r.back.pt(u, 1); out.push(column(x - 17, y0, y1)); }
    out.push(sign(r, 0.4, 0.05, 0.2, 0.09, "SALIDA ➜", "#19a463", "#fff"), sign(r, 0.06, 0.1, 0.1, 0.1, "P2", "#2347d9", "#fff"), lampOn(r, 0.34, 1, "#fff7d6"), lampOn(r, 0.66, 1, "#fff7d6"));
    out.push(cone(W * 0.92, H * 0.95, 1.2), cone(W * 0.86, H * 0.97, 1));
    out.push(mood(r, o.time, s.id));
    return out.join("");
  };
  // Sala de control: pared de monitores, consolas laterales y penumbra azul.
  SETS["sala-control"] = (r, o) => {
    const c = { wall: "#4a566b", side: "#3b465a", floor: "#2d3547", ceiling: "#5a667c" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(beams(r, "#6a778f", 7, 0.4), floorLines(r, "#1d2433", 9, 7, 0.3));
    const cols = 5, rowsN = 2;
    for (let j = 0; j < rowsN; j++) for (let i = 0; i < cols; i++) { const [x, y] = r.back.pt(0.04 + i * 0.19, 0.14 + j * 0.34), [x2, y2] = r.back.pt(0.04 + i * 0.19 + 0.17, 0.14 + j * 0.34 + 0.3); out.push(monitor(x, y, x2 - x, y2 - y, ["#34c3a1", "#f2b705", "#7cc4ff", "#ff7a59"][(i + j) % 4], i * 7 + j * 3 + 1)); }
    out.push(sign(r, 0.34, 0.02, 0.32, 0.08, "SALA DE CONTROL", "#12192b", "#7cc4ff"));
    for (const side of ["left", "right"]) { const w = r[side]; out.push(poly(quad(w, w.x(0.2), w.x(0.8), 0.62, 0.7), "#6b7a94", `stroke="#111b30" stroke-opacity=".5" stroke-width="2"`), poly(quad(w, w.x(0.22), w.x(0.78), 0.7, 0.98), "#3a4559")); for (let k = 0; k < 4; k++) { const t = 0.28 + k * 0.14; out.push(poly(quad(w, w.x(t), w.x(t + 0.08), 0.32, 0.58), "#12192b", `stroke="#4a5873" stroke-width="2"`), poly(quad(w, w.x(t + 0.01), w.x(t + 0.07), 0.35, 0.55), "#0b2a3a")); } }
    out.push(lampOn(r, 0.3, 1, "#b8d4ff"), lampOn(r, 0.7, 1, "#b8d4ff"));
    out.push(mood(r, o.time === "dia" ? "noche" : o.time, s.id));
    return out.join("");
  };
  // Planta moderna: nave luminosa con ventanales, brazos robóticos al fondo y piso con senderos de seguridad.
  SETS.planta = (r, o) => {
    const c = { wall: "#e3e9f0", side: "#d1dae4", floor: "#a9b2bd", ceiling: "#eef2f7" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(beams(r, "#98a5b6", 10, 0.32), floorLines(r, "#7a8594", 12, 8, 0.2));
    out.push(windowBack(r, 0.06, 0.1, 0.26, 0.34, { sky: ["#9fd3ff", "#eef8ff"], shaftAlpha: 0.2 }), windowBack(r, 0.68, 0.1, 0.26, 0.34, { sky: ["#9fd3ff", "#eef8ff"], shaftAlpha: 0.2 }));
    // brazos robóticos en la penumbra del fondo
    for (const [u, col] of [[0.38, "#f26b1d"], [0.52, "#f2b705"], [0.62, "#f26b1d"]]) { const [x, y] = r.back.pt(u, 1); out.push(`<g stroke="#111b30" stroke-opacity=".5" stroke-width="2"><rect x="${n(x - 16)}" y="${n(y - 14)}" width="32" height="14" fill="#59636f"/><path d="M${n(x)} ${n(y - 14)} L${n(x - 10)} ${n(y - 70)} L${n(x + 22)} ${n(y - 104)}" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round"/><circle cx="${n(x - 10)}" cy="${n(y - 70)}" r="8" fill="#59636f"/><rect x="${n(x + 16)}" y="${n(y - 112)}" width="14" height="14" fill="#59636f"/></g>`); }
    out.push(sign(r, 0.36, 0.06, 0.28, 0.09, "CALIDAD ✔", "#19a463", "#fff"), poster(r, 0.34, 0.3, 0.07, 0.2, "#2347d9", "5S"), hazard(r, 0, 0.955, 1, 0.045));
    out.push(shelfSide(r, "left", 0.2, 0.8, { rows: 3, bays: 3, seed: 14, v0: 0.4 }), lampOn(r, 0.25, 1), lampOn(r, 0.5, 1), lampOn(r, 0.75, 1));
    const f = (u, y) => r.floor.pt(u, y), y1 = yh + (H - yh) * 0.5;
    out.push(poly([f(-1.2, y1), f(1.2, y1), f(1.2, y1 + 9), f(-1.2, y1 + 9)], "#19a463", `opacity=".6"`), barrel(W * 0.08, H * 0.95, 1.1, "#2f5d8c"), cone(W * 0.93, H * 0.95, 1.2));
    out.push(mood(r, o.time, s.id));
    return out.join("");
  };
  // Almacén automático de gran altura: estanterías hasta el techo a ambos lados y luz azulada.
  SETS.almacen = (r, o) => {
    const c = { wall: "#8e9db3", side: "#7a8aa1", floor: "#7b8594", ceiling: "#b9c4d4" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(beams(r, "#5f6e86", 11, 0.4), floorLines(r, "#555f6e", 10, 8, 0.22));
    out.push(shelfBack(r, 0.0, 0.04, 0.34, 0.92, { rows: 6, cols: 4, seed: 41, palette: ["#c99960", "#b98a50", "#d8a96b", "#e0702a"], beam: "#2f5d8c", post: "#e0702a" }), shelfBack(r, 0.66, 0.04, 0.34, 0.92, { rows: 6, cols: 4, seed: 51, palette: ["#c99960", "#b98a50", "#d8a96b", "#2f9e5b"], beam: "#2f5d8c", post: "#e0702a" }));
    out.push(shelfSide(r, "left", 0.1, 0.9, { rows: 6, bays: 5, seed: 7, v0: 0.02, beam: "#2f5d8c" }), shelfSide(r, "right", 0.1, 0.9, { rows: 6, bays: 5, seed: 17, v0: 0.02, beam: "#2f5d8c" }));
    out.push(sign(r, 0.4, 0.08, 0.2, 0.08, "PASILLO 4", "#f2b705", "#111b30"), lampOn(r, 0.5, 1, "#dfeaff"), lampOn(r, 0.34, 1, "#dfeaff"), lampOn(r, 0.66, 1, "#dfeaff"));
    const f = (u, y) => r.floor.pt(u, y), y1 = yh + (H - yh) * 0.35;
    out.push(poly([f(-0.08, y1), f(0.08, y1), f(0.16, H), f(-0.16, H)], "#f2b705", `opacity=".45"`));
    out.push(mood(r, o.time === "dia" ? "noche" : o.time, s.id));
    return out.join("");
  };
  // Cuarto frío: paneles aislantes ranurados, cortinas de tiras, escarcha y rótulo de temperatura.
  SETS["cuarto-frio"] = (r, o) => {
    const c = { wall: "#dbe9f0", side: "#c9dce6", floor: "#b6c8d3", ceiling: "#e8f2f7" }, s = shell(r, c), out = s.out, { yh, H, W } = r;
    out.push(floorLines(r, "#8fa9b8", 8, 7, 0.3));
    for (let i = 0; i <= 14; i++) { const [x, y0] = r.back.pt(i / 14, 0), [, y1] = r.back.pt(i / 14, 1); out.push(line([x, y0], [x, y1], "#b3cbd8", 2)); }
    const [kx0, ky0] = r.back.pt(0.36, 0.2), [kx1, ky1] = r.back.pt(0.64, 1);
    out.push(rect(kx0 - 8, ky0 - 8, kx1 - kx0 + 16, ky1 - ky0 + 8, "#8aa0ae"), rect(kx0, ky0, kx1 - kx0, ky1 - ky0, "#a9c1cf"), stripCurtain(kx0, ky0, kx1, ky1));
    out.push(sign(r, 0.4, 0.04, 0.2, 0.1, "−18 °C", "#2f6fb0", "#fff"), shelfBack(r, 0.03, 0.22, 0.28, 0.7, { rows: 3, cols: 3, seed: 9, palette: ["#e8eef2", "#f5c6c0", "#cfe3f2"], beam: "#9fb5c4", post: "#9fb5c4" }), shelfBack(r, 0.7, 0.22, 0.26, 0.7, { rows: 3, cols: 3, seed: 19, palette: ["#e8eef2", "#cfe3f2", "#f2e3b3"], beam: "#9fb5c4", post: "#9fb5c4" }));
    for (let i = 0; i < 34; i++) { const rnd = seeded(i + 5)(); out.push(`<circle cx="${n((i * 61.7) % r.W)}" cy="${n(((i * 37.3) % r.H) * 0.9)}" r="${n(1 + rnd * 2)}" fill="#fff" opacity=".7"/>`); }
    out.push(lampOn(r, 0.25, 1, "#eaf6ff"), lampOn(r, 0.75, 1, "#eaf6ff"), crate(W * 0.9, H * 0.97, 58, 44, "#d8e6ee"));
    out.push(mood(r, o.time, s.id));
    return out.join("");
  };

  // Exteriores: cielo, horizonte, suelo en perspectiva.
  function outdoor(W, H, horizon, time, draw) {
    const yh = H * horizon, vx = W / 2, id = `g${++uid}`, r = { W, H, yh, vx, vy: yh - H * 0.02, floor: { pt: (u, y) => [vx + u * (W / 2) * (y - (yh - 6)) / (H - (yh - 6)), y] } };
    const sky = { manana: ["#ffd9a8", "#bfe3ff"], dia: ["#7cc0ff", "#d9f0ff"], tarde: ["#ff9a52", "#ffd9a0"], noche: ["#0b1740", "#27407f"] }[time] || ["#7cc0ff", "#d9f0ff"];
    const out = [`<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient><radialGradient id="${id}v" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>`, rect(0, 0, W, yh, `url(#${id}s)`)];
    if (time === "noche") for (let i = 0; i < 26; i++) out.push(`<circle cx="${n((i * 97.3) % W)}" cy="${n(((i * 53.7) % (yh * 0.7)) + 6)}" r="${i % 3 ? 1.4 : 2.2}" fill="#fff" opacity=".8"/>`);
    else out.push(cloud(W * 0.2, yh * 0.28, 1.3), cloud(W * 0.62, yh * 0.18, 1.7), cloud(W * 0.86, yh * 0.34, 1.1));
    draw(out, r, id);
    out.push(rect(0, 0, W, H, `url(#${id}v)`));
    if (time === "noche") out.push(rect(0, 0, W, H, "#0e1b4d", `opacity=".22" style="mix-blend-mode:multiply"`));
    if (time === "tarde") out.push(rect(0, 0, W, H, "#ff8a3c", `opacity=".22" style="mix-blend-mode:multiply"`));
    return out.join("");
  }
  const building = (x, base, w, h, c, rnd) => { const o = [rect(x, base - h, w, h, c, `stroke="#111b30" stroke-opacity=".35" stroke-width="2"`)]; for (let yy = base - h + 14; yy < base - 18; yy += 26) for (let xx = x + 10; xx < x + w - 14; xx += 24) o.push(rect(xx, yy, 13, 15, rnd() > 0.35 ? "#d9edff" : "#f2d98a", `opacity=".9"`)); return o.join(""); };
  SETS.calle = (r, o) => outdoor(r.W, r.H, o.horizon, o.time, (out, q) => {
    const rnd = seeded(5), { W, H, yh } = q;
    [["#b9c4d6", 0.05, 0.16, 120], ["#9aa9c2", 0.2, 0.2, 150], ["#c6b9aa", 0.38, 0.17, 110], ["#a9b8cc", 0.52, 0.22, 170], ["#bfae9c", 0.72, 0.18, 130], ["#9fb0c7", 0.86, 0.2, 140]].forEach(([c, u, w, h]) => out.push(building(W * u, yh, W * w, h, c, rnd)));
    out.push(rect(0, yh, W, H - yh, "#7a828e"));
    const f = (u, y) => q.floor.pt(u, y), span = H - yh;
    // acera, calle, cebra y líneas
    out.push(poly([[0, yh], [W, yh], [W, yh + span * 0.12], [0, yh + span * 0.12]], "#c9c3b8"), poly([f(-1.4, yh + span * 0.12), f(1.4, yh + span * 0.12), f(1.4, H), f(-1.4, H)], "#59616d"));
    for (let i = -7; i <= 7; i++) out.push(poly([f(i * 0.2 - 0.07, yh + span * 0.55), f(i * 0.2 + 0.07, yh + span * 0.55), f(i * 0.2 + 0.09, yh + span * 0.82), f(i * 0.2 - 0.09, yh + span * 0.82)], "#f5f5ef", `opacity=".9"`));
    for (let j = 0; j < 4; j++) { const y = yh + span * (0.2 + j * 0.09); out.push(poly([f(-0.04, y), f(0.04, y), f(0.045, y + span * 0.04), f(-0.045, y + span * 0.04)], "#f2b705")); }
    // poste de semáforo y árbol
    const px = W * 0.9;
    out.push(rect(px - 5, yh - 150, 10, 150, "#3a4252"), rect(px - 22, yh - 190, 44, 90, "#1c2434", `rx="8" stroke="#111b30" stroke-width="2"`), ...["#c9372c", "#e6c23a", "#19a463"].map((c, i) => `<circle cx="${px}" cy="${yh - 168 + i * 28}" r="10" fill="${c}" opacity="${i === 2 ? 1 : 0.35}"/>`));
    out.push(`<g transform="translate(${n(W * 0.06)} ${n(yh + 4)})"><rect x="-7" y="-80" width="14" height="80" fill="#6b4a2f"/><circle cx="0" cy="-104" r="46" fill="#3f9a52" stroke="#111b30" stroke-opacity=".35" stroke-width="2"/><circle cx="-26" cy="-86" r="30" fill="#4aa95c"/><circle cx="26" cy="-88" r="32" fill="#389048"/></g>`);
  });

  // Azotea: tinacos y tuberías sobre el horizonte de la ciudad.
  SETS.azotea = (r, o) => outdoor(r.W, r.H, o.horizon, o.time, (out, q) => {
    const rnd = seeded(8), { W, H, yh } = q;
    out.push(skyline(W, yh, rnd, "#a7b4c8"), rect(0, yh, W, H - yh, "#a9a79f"));
    const f = (u, y) => q.floor.pt(u, y), span = H - yh;
    for (let j = 1; j < 9; j++) { const y = yh + span * (j / 9) ** 1.8; out.push(line([0, y], [W, y], "#8b8980", 1.2, `opacity=".5"`)); }
    out.push(rect(0, yh - 14, W, 18, "#d9d6cb", `stroke="#111b30" stroke-opacity=".35" stroke-width="2"`), rect(0, yh + 4, W, 8, "#7d7b73", `opacity=".5"`));
    out.push(tinaco(W * 0.12, yh + 8, 46, "#2f6fb0"), tinaco(W * 0.3, yh + 6, 34, "#d9d6cb"), `<g transform="translate(${n(W * 0.84)} ${n(yh + 4)})"><rect x="-44" y="-78" width="88" height="78" fill="#cfd6df" stroke="#111b30" stroke-opacity=".4" stroke-width="2"/><rect x="-36" y="-70" width="72" height="12" fill="#2347d9"/><path d="M-30 -52 L30 -14 M30 -52 L-30 -14" stroke="#8d97a8" stroke-width="3"/></g>`);
    out.push(pipeV(W * 0.12 - 6, yh - 60, yh + 6, "#c9372c", 10), pipeH(W * 0.12 - 6, yh - 60, W * 0.3, "#c9372c", 10), plantPot(W * 0.62, yh + span * 0.35, 1.3), barrel(W * 0.94, H * 0.96, 1.3, "#2f6fb0"));
  });
  // Jardín: cielo, bardas de seto, árboles, pasto en perspectiva y camellones de flores.
  SETS.jardin = (r, o) => outdoor(r.W, r.H, o.horizon, o.time, (out, q) => {
    const rnd = seeded(2), { W, H, yh } = q, span = H - yh;
    out.push(rect(0, yh, W, span, "#5aa65c"), hedge(0, yh + 4, W, 54, "#2f7d3c"));
    for (let i = 0; i < 6; i++) { const x = W * (0.06 + i * 0.18) + rnd() * 30; out.push(`<g transform="translate(${n(x)} ${n(yh + 4)})"><rect x="-6" y="-60" width="12" height="60" fill="#6b4a2f"/><circle cx="0" cy="-92" r="${n(34 + rnd() * 16)}" fill="#3f9a52" stroke="#111b30" stroke-opacity=".3" stroke-width="2"/><circle cx="${n(-20)}" cy="-76" r="24" fill="#4aa95c"/></g>`); }
    const f = (u, y) => q.floor.pt(u, y);
    for (let j = 1; j < 8; j++) { const y = yh + span * (j / 8) ** 1.7; out.push(rect(0, y, W, span * 0.04, j % 2 ? "#4f9a52" : "#63b066", `opacity=".5"`)); }
    out.push(poly([f(-0.06, yh + 8), f(0.06, yh + 8), f(0.5, H), f(-0.5, H)], "#cdbf9d", `opacity=".9"`));
    for (const [u, d, c] of [[-0.7, 0.4, "#e0372c"], [-0.5, 0.55, "#f2b705"], [0.6, 0.45, "#d83fa8"], [0.8, 0.7, "#f2b705"], [-0.9, 0.8, "#fff"]]) { const [x, y] = f(u, yh + span * d); out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="46" ry="12" fill="#8a5a2c" opacity=".7"/>`, ...[-24, -8, 10, 26].map((dx) => `<circle cx="${n(x + dx)}" cy="${n(y - 8)}" r="7" fill="${c}" stroke="#111b30" stroke-opacity=".3" stroke-width="1.4"/>`)); }
    out.push(`<g transform="translate(${n(W * 0.9)} ${n(H * 0.95)})"><rect x="-34" y="-62" width="68" height="62" fill="#b98a50" stroke="#111b30" stroke-opacity=".5" stroke-width="2"/><path d="M-40 -62 L0 -92 L40 -62Z" fill="#8a5a2c" stroke="#111b30" stroke-opacity=".5" stroke-width="2"/><rect x="-10" y="-40" width="20" height="40" fill="#5b3a22"/></g>`);
  });
  // Canal con esclusa: orillas con pasto, agua en perspectiva y árboles.
  SETS.canal = (r, o) => outdoor(r.W, r.H, o.horizon, o.time, (out, q) => {
    const { W, H, yh } = q, span = H - yh, id = `g${++uid}`;
    out.push(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4e8"/><stop offset="1" stop-color="#2f7fb0"/></linearGradient></defs>`, rect(0, yh, W, span, "#6aa75c"));
    const f = (u, y) => q.floor.pt(u, y);
    out.push(poly([f(-0.3, yh + 4), f(0.3, yh + 4), f(1.7, H), f(-1.7, H)], `url(#${id})`));
    for (let j = 1; j < 8; j++) { const y = yh + span * (j / 8) ** 1.7; out.push(poly([f(-0.3 - (j / 8) * 1.4, y), f(0.3 + (j / 8) * 1.4, y), f(0.3 + (j / 8) * 1.4, y + 2), f(-0.3 - (j / 8) * 1.4, y + 2)], "#fff", `opacity=".35"`)); }
    out.push(rect(W * 0.2, yh - 40, W * 0.6, 44, "#9aa7b5", `stroke="#111b30" stroke-opacity=".5" stroke-width="2"`), rect(W * 0.46, yh - 52, W * 0.08, 56, "#6b7686"), rect(W * 0.24, yh - 56, 10, 20, "#c9372c"), rect(W * 0.72, yh - 56, 10, 20, "#19a463"));
    for (const x of [0.08, 0.18, 0.86, 0.94]) out.push(`<g transform="translate(${n(W * x)} ${n(yh + 6)})"><rect x="-6" y="-56" width="12" height="56" fill="#6b4a2f"/><circle cx="0" cy="-86" r="36" fill="#3f9a52" stroke="#111b30" stroke-opacity=".3" stroke-width="2"/></g>`);
    out.push(`<g transform="translate(${n(W * 0.3)} ${n(H * 0.82)})"><path d="M-60 0 L60 0 L46 24 L-46 24Z" fill="#f4f4ef" stroke="#111b30" stroke-width="3"/><rect x="-14" y="-30" width="28" height="30" fill="#2347d9" stroke="#111b30" stroke-width="3"/></g>`);
  });

  // Alias para prácticas aún sin escenario propio.
  const ALIAS = { empaque: "planta" };
  const OUTDOOR = new Set(["calle", "azotea", "jardin", "canal"]);

  // Escenario como SVG a `w × h` píxeles, con el piso donde se paran los equipos (`horizon` = fracción de la altura).
  function backdrop(set, o = {}) {
    const name = SETS[set] ? set : ALIAS[set] || "taller", w = Math.max(60, Math.round(o.w || 600)), h = Math.max(40, Math.round(o.h || 400));
    const horizon = clamp(o.horizon ?? 0.62, 0.3, 0.9), time = o.time || "dia";
    const r = OUTDOOR.has(name) ? { W: w, H: h } : room(w, h, horizon, o.room);
    const body = SETS[name](r, { time, horizon });
    return `<svg class="scenery" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
  }

  const api = { backdrop, SETS, ALIAS, room, names: () => [...Object.keys(SETS), ...Object.keys(ALIAS)] };
  root.Scenery = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
