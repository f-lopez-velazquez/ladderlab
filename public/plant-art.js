/* Arte de planta 5.8 · elevación ortográfica 2D, luz desde arriba a la izquierda, materiales compartidos en <defs>.
   Cada tipo se dibuja en los píxeles reales del objeto (sin deformar círculos al redimensionar) y reutiliza las coordenadas
   del motor: la carga se apoya en el borde superior de la banda, las celdas del rack y los puertos coinciden con plant-engine.js.
   El motor y el editor siguen moviendo las piezas por variables CSS y clases de estado; este módulo sólo dibuja. */
(function (root) {
  "use strict";
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const f = (n) => Math.round(n * 100) / 100;

  /* ── Materiales compartidos ───────────────────────────────────────────────── */
  const stop = (o, c, a) => `<stop offset="${o}" style="stop-color:${c}${a === undefined ? "" : `;stop-opacity:${a}`}"/>`;
  const lin = (id, x2, y2, stops) =>
    `<linearGradient id="pa-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((s) => stop(...s)).join("")}</linearGradient>`;
  const DEFS =
    `<svg id="plant-defs" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>` +
    lin("steel-v", 0, 1, [[0, "var(--pa-s1)"], [0.5, "var(--pa-s3)"], [1, "var(--pa-s4)"]]) +
    lin("steel-h", 1, 0, [[0, "var(--pa-s4)"], [0.28, "var(--pa-s1)"], [0.55, "var(--pa-s2)"], [1, "var(--pa-s5)"]]) +
    lin("cyl-h", 1, 0, [[0, "var(--pa-s5)"], [0.2, "var(--pa-s2)"], [0.36, "var(--pa-s1)"], [0.7, "var(--pa-s3)"], [1, "var(--pa-s6)"]]) +
    lin("cyl-v", 0, 1, [[0, "var(--pa-s5)"], [0.22, "var(--pa-s1)"], [0.42, "var(--pa-s2)"], [0.8, "var(--pa-s4)"], [1, "var(--pa-s6)"]]) +
    lin("dark-v", 0, 1, [[0, "var(--pa-s6)"], [0.5, "var(--pa-s7)"], [1, "var(--pa-s8)"]]) +
    lin("dark-h", 1, 0, [[0, "var(--pa-s7)"], [0.3, "var(--pa-s6)"], [0.6, "var(--pa-s7)"], [1, "var(--pa-s8)"]]) +
    lin("rubber-v", 0, 1, [[0, "var(--pa-rubber-1)"], [0.5, "var(--pa-rubber-2)"], [1, "var(--pa-rubber-3)"]]) +
    lin("shade", 0, 1, [[0, "#fff", 0.5], [0.45, "#fff", 0], [0.55, "#000", 0], [1, "#000", 0.3]]) +
    lin("shade-h", 1, 0, [[0, "#fff", 0.38], [0.42, "#fff", 0], [0.6, "#000", 0], [1, "#000", 0.28]]) +
    lin("glass", 1, 1, [[0, "#fff", 0.7], [0.5, "#cfe8fb", 0.28], [1, "#fff", 0.1]]) +
    lin("fluid-v", 0, 1, [[0, "var(--pa-fluid)", 0.92], [1, "var(--pa-fluid-d)", 0.96]]) +
    lin("yellow-v", 0, 1, [[0, "var(--pa-yellow)"], [1, "var(--pa-yellow-d)"]]) +
    `<radialGradient id="pa-ground"><stop offset="0" style="stop-color:#142036;stop-opacity:.34"/><stop offset="1" style="stop-color:#142036;stop-opacity:0"/></radialGradient>` +
    `<pattern id="pa-cleat" width="24" height="12" patternUnits="userSpaceOnUse"><rect x="0" width="3" height="12" fill="#fff" fill-opacity=".17"/><rect x="3" width="1.4" height="12" fill="#000" fill-opacity=".34"/></pattern>` +
    `<pattern id="pa-hazard" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" style="fill:var(--pa-yellow)"/><rect width="7" height="14" style="fill:var(--pa-s8)"/></pattern>` +
    `</defs></svg>`;
  const mountDefs = () => {
    if (document.getElementById("plant-defs")) return;
    document.body.insertAdjacentHTML("afterbegin", DEFS);
  };
  if (typeof document !== "undefined") {
    if (document.body) mountDefs();
    else document.addEventListener("DOMContentLoaded", mountDefs, { once: true });
  }

  /* ── Primitivas ───────────────────────────────────────────────────────────── */
  // Los equipos pequeños no deben producir medidas negativas (el navegador las rechaza): se recortan a cero.
  const rect = (x, y, w, h, r, cls, at = "") => `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(Math.max(0, h))}" rx="${r}" class="${cls}" ${at}/>`;
  const circle = (x, y, r, cls, at = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(Math.max(0, r))}" class="${cls}" ${at}/>`;
  const path = (d, cls, at = "") => `<path d="${d}" class="${cls}" ${at}/>`;
  const group = (cls, inner, at = "") => `<g class="${cls}" ${at}>${inner}</g>`;
  const ground = (cx, cy, rx, ry = 4) => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" class="pa-ground ns"/>`;
  const bolt = (x, y, r = 1.8) => circle(x, y, r, "pa-bolt");
  const origin = (x, y) => `style="transform-origin:${f(x)}px ${f(y)}px"`;
  const span = (cls, text = "", at = "") => `<span class="${cls}" ${at}>${text}</span>`;

  /* ── Banda transportadora ─────────────────────────────────────────────────── */
  const pulley = (cx, cy, r, side) =>
    group(
      `belt-roller ${side}`,
      circle(cx, cy, r, "pa-rubber-ring") + circle(cx, cy, r - 4.6, "pa-steel-h") + circle(cx, cy, 4.4, "pa-dark") +
        [0, 90, 180, 270].map((a) => bolt(cx + Math.cos((a * Math.PI) / 180) * (r - 9.4), cy + Math.sin((a * Math.PI) / 180) * (r - 9.4), 1.5)).join(""),
      origin(cx, cy),
    );
  function conveyor(o, { W, H }) {
    const bh = 34, R = bh / 2, tread = 12, legs = W >= 420 ? [W * 0.13, W * 0.5, W * 0.87] : [W * 0.2, W * 0.8], clip = `pa-clip-belt-${Math.round(W)}`;
    const svg =
      ground(W / 2, H - 1.5, W * 0.47, 3.5) +
      legs.map((x) => rect(x - 6, bh, 12, H - bh - 6, 1.5, "pa-steel-h") + rect(x - 17, H - 7, 34, 7, 2, "pa-dark") + bolt(x - 11, H - 3.5) + bolt(x + 11, H - 3.5)).join("") +
      rect(legs[0], H - 40, legs.at(-1) - legs[0], 6, 2, "pa-steel") +
      rect(R, tread, W - 2 * R, bh - tread - 1, 2, "pa-steel") +
      path(`M${R} ${tread + 7}H${W - R}M${R} ${tread + 14}H${W - R}`, "pa-groove") +
      `<clipPath id="${clip}"><rect x="${R}" y="0" width="${f(W - 2 * R)}" height="${tread}"/></clipPath>` +
      rect(R, 0, W - 2 * R, tread, 0, "pa-rubber") +
      `<g clip-path="url(#${clip})"><rect x="-24" y="0" width="${f(W + 48)}" height="${tread}" class="belt-treads pa-cleats ns"/></g>` +
      path(`M${R} 1.2H${W - R}`, "hi") +
      group("machine-belt-drive", rect(W - 74, bh - 6, 50, 26, 6, "pa-paint") + rect(W - 74, bh - 6, 50, 26, 6, "pa-shade-o ns") + path(`M${W - 66} ${bh - 3}v20M${W - 58} ${bh - 3}v20M${W - 50} ${bh - 3}v20M${W - 42} ${bh - 3}v20`, "pa-fin") + rect(W - 46, bh - 12, 18, 7, 2, "pa-dark")) +
      pulley(R, R, R, "left") + pulley(W - R, R, R, "right");
    return { svg, html: span("belt-jam-badge", "ATASCO", "hidden") };
  }

  /* ── Caja de transporte ───────────────────────────────────────────────────── */
  function cargo(o, { W, H }) {
    const svg =
      rect(0.5, 0.5, W - 1, H - 1, 4, "pa-crate") +
      rect(0.5, 0.5, W - 1, H - 1, 4, "pa-shade-o ns") +
      rect(3.5, 3.5, W - 7, H - 7, 2.5, "pa-crate-rim ns") +
      rect(7, H * 0.34, W - 14, 4, 1.5, "pa-crate-rib ns") +
      rect(7, H * 0.62, W - 14, 4, 1.5, "pa-crate-rib ns") +
      rect(W / 2 - 10, 7, 20, 6, 3, "pa-crate-slot ns") +
      rect(W - 22, H - 18, 15, 10, 1.5, "pa-label") +
      path(`M${W - 19.5} ${H - 14.5}h10M${W - 19.5} ${H - 11.5}h7`, "pa-label-lines ns") +
      [[5, 5], [W - 5, 5], [5, H - 5], [W - 27, H - 5]].map(([x, y]) => bolt(x, y, 1.3)).join("");
    return { svg, html: "" };
  }

  /* ── Desviador: dos ramales rectos que parten del puerto de entrada, como la trayectoria del motor ── */
  function diverter(o, { W, H }) {
    const cy = H / 2, half = 24, t = 12, sy = cy + half, sa = 26 + half, sb = H - 26 + half;
    const yAt = (x, y2) => sy + ((y2 - sy) * x) / W;
    const angA = (Math.atan2(sa - sy, W) * 180) / Math.PI, angB = (Math.atan2(sb - sy, W) * 180) / Math.PI;
    const band = (y2) => path(`M0 ${f(sy)}L${W} ${f(y2)}V${f(y2 + t)}L0 ${f(sy + t)}Z`, "pa-steel");
    const leg = (x, y) => (H - y < 14 ? "" : rect(x - 5, y, 10, H - y - 4, 1.5, "pa-steel-h") + rect(x - 14, H - 6, 28, 6, 2, "pa-dark"));
    const px = 22, py = sy - 3;
    const svg =
      ground(W / 2, H - 1, W * 0.42, 3.5) +
      leg(W * 0.5, yAt(W * 0.5, sb) + t) + leg(W * 0.5, yAt(W * 0.5, sa) + t) + leg(W - 18, sa + t) +
      band(sa) + band(sb) +
      path(`M0 ${f(sy)}L${W} ${f(sa)}`, "hi") + path(`M0 ${f(sy)}L${W} ${f(sb)}`, "hi") +
      [W * 0.38, W * 0.66, W * 0.92].map((x) => circle(x, yAt(x, sa) + 6, 3, "pa-roller-dot") + circle(x, yAt(x, sb) + 6, 3, "pa-roller-dot")).join("") +
      rect(-6, sy - 2, 68, t + 8, 5, "pa-dark") +
      group("diverter-ram", rect(8, sy + 8, 34, 11, 3, "pa-steel-h") + rect(42, sy + 11.5, 18, 4, 2, "pa-steel") + rect(58, sy + 9, 6, 9, 2, "pa-dark")) +
      group("diverter-blade", rect(px, py - 3.5, 104, 7, 3, "pa-yellow") + rect(px, py - 3.5, 104, 7, 3, "pa-shade-o ns"), origin(px, py)) +
      circle(px, py, 6.5, "pa-dark") + circle(px, py, 2.6, "pa-steel-h");
    return {
      svg,
      html: span("diverter-route-badge", "VÍA A (DIRECTO)") + span("jam-warning", "ATASCO", "hidden"),
      vars: `--div-a:${f(angA)}deg;--div-b:${f(angB)}deg`,
    };
  }

  /* ── Rack: las celdas usan la misma fórmula que el motor (plant-engine.js, placeCargo) ── */
  function rack(o, { W, H }) {
    const slots = o.slots || 6, cols = slots <= 4 ? 2 : 3, rows = Math.ceil(slots / cols);
    const cellW = (W - 16 - 4 * (cols - 1)) / cols, cellH = (H - 32 - 4 * (rows - 1)) / rows;
    const cells = Array.from({ length: slots }, (_, i) => {
      const x = 8 + (i % cols) * (cellW + 4), y = 24 + (rows - 1 - Math.floor(i / cols)) * (cellH + 4);
      return group(
        "rack-cell",
        rect(x, y, cellW, cellH, 2, "pa-cell") + rect(x - 1.5, y + cellH - 4, cellW + 3, 4, 1.2, "pa-beam") + circle(x + cellW - 7, y + cellH - 2, 1.6, "pa-cell-led ns"),
        `data-slot="${i}"`,
      );
    }).join("");
    const svg =
      ground(W / 2, H - 1, W * 0.5, 3.5) +
      rect(0, H - 6, W, 6, 2, "pa-dark") +
      rect(8, 22, W - 16, H - 28, 0, "pa-rack-back") +
      path(`M8 22L${W - 8} ${H - 6}M${W - 8} 22L8 ${H - 6}`, "pa-brace ns") +
      cells +
      rect(0, 0, 8, H - 4, 2, "pa-steel-h") + rect(W - 8, 0, 8, H - 4, 2, "pa-steel-h") +
      rect(0, 0, W, 22, 4, "pa-steel") + path(`M3 1.2H${W - 3}`, "hi") +
      [[4, 6], [W - 4, 6], [4, H - 12], [W - 4, H - 12]].map(([x, y]) => bolt(x, y, 1.4)).join("");
    return {
      svg,
      html:
        `<div class="rack-top-banner">${span("rack-count", `0 / ${slots}`)}${span("rack-full-indicator", "LIBRE")}</div>`,
    };
  }

  /* ── Rampa de descarte: pendiente 0.65/0.85 como el deslizamiento del motor ── */
  function chute(o, { W, H }) {
    const k = 0.65 / 0.85, sx = 36 - 24 * 0.607, sy = 38 + 24 * 0.794, y = (x) => sy + k * (x - sx), t = 13;
    const x1 = Math.min(W, sx + (H + 8 - sy) / k), n = Math.max(4, Math.floor(x1 / 20));
    const rollers = Array.from({ length: n }, (_, i) => {
      const x = 12 + (i * (x1 - 22)) / Math.max(1, n - 1);
      return circle(x, y(x) + 3.4, 3.6, "pa-roller-dot");
    }).join("");
    const svg =
      ground(x1 * 0.55, H + 4, x1 * 0.5, 3.5) +
      rect(x1 - 10, y(x1 - 6), 10, Math.max(8, H + 14 - y(x1 - 6)), 1.5, "pa-steel-h") +
      path(`M0 ${f(y(0))}L${f(x1)} ${f(y(x1))}V${f(y(x1) + t)}L0 ${f(y(0) + t)}Z`, "pa-steel") +
      path(`M0 ${f(y(0))}L${f(x1)} ${f(y(x1))}`, "hi") + rollers +
      rect(2, y(2) + t, 9, 24, 1.5, "pa-steel-h");
    return { svg, html: span("chute-counter-badge", "0 desc.") };
  }

  /* ── Sensores: cabezal fijo arriba, haz hacia abajo y campo de detección (el cuadro del objeto) ── */
  function sensor(o, { W, H, color }) {
    const color_ = o.type === "color_sensor", cx = W / 2;
    const beam = color_
      ? `<path class="optical-cone" d="M${cx - 6} 38L${cx + 6} 38L${cx + W * 0.34} ${H - 3}L${cx - W * 0.34} ${H - 3}Z" style="--detect-color:${color}"/>`
      : `<path class="laser-line" d="M${cx} 38V${H - 3}" style="--detect-color:${color}"/>` + circle(cx, H - 3, 2.8, "laser-spot ns", `style="--detect-color:${color}"`);
    const svg =
      rect(2, 36, W - 4, H - 38, 4, "pa-field") + beam +
      rect(cx - 5, 28, 10, 14, 2, "pa-steel-h") +
      rect(cx - 19, 4, 38, 28, 6, "pa-dark") + rect(cx - 19, 4, 38, 28, 6, "pa-shade-o ns") +
      circle(cx, 18, 10, "pa-dark") + circle(cx, 18, 7.6, color_ ? "pa-lens-color" : "pa-lens", color_ ? `style="--detect-color:${color}"` : "") + circle(cx - 2.6, 15.2, 2.2, "pa-spec ns") +
      circle(cx + 14, 8.5, 2.2, "sensor-led") + bolt(cx - 14, 8.5, 1.3);
    return { svg, html: span("detection-label", "") };
  }

  /* ── Dosificador: tolva con boquilla inferior (la caja nace en el puerto «mount») ── */
  function dispenser(o, { W, H, c }) {
    const neck = Math.min(54, W * 0.4), nx = (W - neck) / 2;
    const svg =
      ground(W / 2, H - 1, W * 0.36, 3) +
      path(`M10 6H${W - 10}L${f(nx + neck)} ${H - 38}H${f(nx)}Z`, "pa-steel-h") +
      path(`M16 10H${W - 16}L${f(nx + neck - 4)} ${H - 42}H${f(nx + 4)}Z`, "pa-hopper-in ns") +
      [0, 1, 2].map((i) => rect(W / 2 - 22 + i * 3, 16 + i * 14, 44, 12, 2, "pa-crate machine-feed-stack", `style="--crate-tint:${c}"`)).join("") +
      rect(8, 2, W - 16, 8, 3, "pa-steel") +
      rect(nx - 4, H - 40, neck + 8, 26, 4, "pa-dark") + rect(nx - 4, H - 40, neck + 8, 26, 4, "pa-shade-o ns") +
      group("dispenser-piston", rect(nx - 10, H - 33, neck + 20, 6, 2, "pa-steel") + rect(nx + neck + 8, H - 34, 12, 8, 2, "pa-dark")) +
      rect(nx + 6, H - 14, neck - 12, 5, 1.5, "pa-steel-h");
    return {
      svg,
      vars: `--neck:${f(neck)}px`,
      html:
        `<div class="dispenser-machine"><span class="hopper-label">ALIMENTADOR</span>${span("hopper-cadence", `${esc(o.dispenseInterval)} s`)}` +
        `<div class="dispenser-ready-box" style="background:${c}"></div><div class="dispenser-chute-gate">${span("gate-sensor-light")}${span("gate-status-text", "LISTO")}</div></div>`,
    };
  }

  /* ── Mandos de cuadro: placa y aro en SVG; el casquillo es el botón real (.physical-control) ── */
  function control(o, { W, H }) {
    const e = o.type === "emergency", sw = o.type === "switch", cx = W / 2, cy = Math.round(H * 0.46), r = e ? 35 : 32;
    const svg =
      rect(1.5, 1.5, W - 3, H - 3, 9, e ? "pa-yellow" : "pa-steel") +
      rect(5, 5, W - 10, H - 10, 6, "pa-inset ns") +
      [[11, 11], [W - 11, 11], [11, H - 11], [W - 11, H - 11]].map(([x, y]) => bolt(x, y, 2.4) + path(`M${x - 1.5} ${y}h3`, "pa-bolt-slot")).join("") +
      circle(cx, cy, r, "pa-dark") + circle(cx, cy, r - 3.6, "pa-steel-h") + circle(cx, cy, r - 7.4, "pa-dark");
    const legend = sw ? "0 / I" : e ? "PULSAR / REARMAR" : "PULSAR / SOLTAR";
    const label = esc(o.label || "");
    return {
      svg,
      vars: `--cy:${cy}px`,
      html:
        `<button class="physical-control ${sw ? "selector-control" : ""} ${e ? "emergency-cap" : ""}" aria-label="${label}" style="--component-color:${esc(o.color || "#48768d")}">${sw ? '<span class="selector-lever"></span>' : e ? "STOP" : o.type === "button_nc" ? "NC" : "NA"}</button>` +
        span("contact-mark", legend),
    };
  }

  /* ── Guardamotor: palanca real sobre carril, indicador de disparo y botón de prueba ── */
  function breaker(o, { W, H }) {
    const svg =
      rect(8, 2, W - 16, H - 4, 6, "pa-steel") + rect(12, 6, W - 24, H - 12, 4, "pa-inset ns") +
      rect(16, 9, W - 32, 18, 3, "pa-label") +
      rect(28, 42, W - 56, 66, 5, "pa-dark") + rect(W / 2 - 4, 48, 8, 54, 3, "pa-dark-h") +
      circle(W - 20, 36, 3.2, "pa-trip-led") +
      rect(8, H - 20, W - 16, 18, 4, "pa-dark-h") + [[18, H - 11], [W - 18, H - 11], [18, 15], [W - 18, 15]].map(([x, y]) => bolt(x, y, 2)).join("");
    return {
      svg,
      html:
        span("breaker-spec", "PROTECCIÓN") +
        `<button class="physical-control breaker-lever" aria-label="Abrir o cerrar ${esc(o.label || "")}"><span></span><b>O / OFF</b></button>` +
        `<button class="trip-control" aria-label="Disparar ${esc(o.label || "")}">TRIP</button>`,
    };
  }

  /* ── Piloto luminoso: aro metálico y lente que se ilumina con la salida ── */
  function lamp(o, { W, H }) {
    const cx = W / 2, cy = 38;
    const svg =
      ground(cx, H - 2, W * 0.34, 3) +
      rect(cx - 13, cy + 26, 26, 16, 3, "pa-steel-h") + rect(cx - 17, cy + 40, 34, 9, 2, "pa-dark") +
      circle(cx, cy, 33, "pa-dark") + circle(cx, cy, 29, "pa-steel-h") + circle(cx, cy, 25, "pa-dark");
    return {
      svg,
      vars: `--cx:${cx}px;--cy:${cy}px`,
      html: `<div class="pilot-lens" style="--component-color:${esc(o.color || "#2c916d")}"></div>` + span("pilot-state", "OFF"),
    };
  }

  /* ── Torreta y semáforo: lentes en SVG, el estado llega por .light-red/.light-amber/.light-green ── */
  function stack(o, { W, H }) {
    const tower = o.type === "tower", cx = W / 2, top = tower ? 20 : 8, lh = tower ? 36 : 0;
    let svg;
    if (tower) {
      const lens = (y, k) => group(`signal-light ${k}`, rect(cx - 25, y, 50, lh, 7, "pa-lens-body") + rect(cx - 25, y, 50, lh, 7, "pa-shade-o ns") + path(`M${cx - 18} ${y + 7}h12`, "hi"));
      svg =
        ground(cx, H - 2, W * 0.4, 3) +
        rect(cx - 5, top + lh * 3 + 20, 10, H - top - lh * 3 - 30, 1.5, "pa-steel-h") + rect(cx - 26, H - 10, 52, 10, 3, "pa-dark") +
        rect(cx - 27, top - 8, 54, 8, 3, "pa-dark") + lens(top, "red") + lens(top + lh + 2, "amber") + lens(top + 2 * (lh + 2), "green") +
        rect(cx - 27, top + 3 * (lh + 2) - 2, 54, 8, 3, "pa-dark") +
        path(`M${cx - 15} ${top - 8}q-6 -8 0 -16M${cx + 15} ${top - 8}q6 -8 0 -16`, "tower-buzzer pa-wave");
    } else {
      const lens = (y, k) => group(`signal-light ${k}`, circle(cx, y, 21, "pa-dark") + circle(cx, y, 17, "pa-lens-body") + circle(cx, y, 17, "pa-shade-o ns") + circle(cx - 5, y - 6, 4.2, "pa-spec ns") + path(`M${cx - 24} ${y - 14}q24 -18 48 0`, "pa-visor"));
      svg =
        ground(cx, H - 2, W * 0.36, 3) +
        rect(cx - 5, 168, 10, H - 178, 1.5, "pa-steel-h") + rect(cx - 24, H - 10, 48, 10, 3, "pa-dark") +
        rect(cx - 33, top, 66, 164, 14, "pa-dark") + rect(cx - 33, top, 66, 164, 14, "pa-shade-o ns") +
        lens(top + 32, "red") + lens(top + 82, "amber") + lens(top + 132, "green");
    }
    return { svg, html: "" };
  }

  /* ── Sirena acústica: bocina sobre soporte; las ondas aparecen mientras suena ── */
  function vibrationMotor(o,{W,H}){
    const cx=W/2,cy=H*.47,r=Math.min(W*.25,H*.32);
    return {svg:path(`M${cx-6} ${cy+r}v12h-20m32-12v12h20`,'pa-wire')+
      group('pa-vibration-body',circle(cx,cy,r+3,'pa-steel-h')+circle(cx,cy,r,'pa-dark-v')+circle(cx,cy,r*.62,'pa-steel-h')+circle(cx+r*.25,cy-r*.12,r*.19,'pa-bolt')+path(`M${cx-r-7} ${cy-12}q-8 12 0 24m${2*r+14} -24q8 12 0 24`,'pa-vibration-waves'),`style="transform-origin:${cx}px ${cy}px"`)+
      `<text x="${cx}" y="${H-5}" text-anchor="middle" class="pa-legend">ERM · DRIVER</text>`,html:'<span class="pilot-state">OFF</span>'};
  }
  function buzzer(o, { W, H }) {
    const svg =
      ground(W * 0.4, H - 2, W * 0.3, 3) +
      rect(W * 0.2, H - 24, W * 0.4, 12, 3, "pa-dark") + rect(W * 0.36, H - 40, 12, 18, 2, "pa-steel-h") +
      path(`M16 34H44L80 14V80L44 60H16Z`, "pa-paint") + path(`M16 34H44L80 14V80L44 60H16Z`, "pa-shade-o ns") +
      path(`M80 14V80`, "pa-groove") + `<ellipse cx="80" cy="47" rx="8" ry="33" class="pa-dark"/>` +
      path(`M95 30q12 17 0 34M105 21q17 26 0 52`, "sound-waves pa-wave");
    return { svg, html: "" };
  }

  /* ── Motor y bomba: carcasa con aletas y cara de accionamiento con rotor visible (--shaft-angle) ── */
  const rotor = (cx, cy, r, blades, cls) =>
    group(
      `machine-rotor ${cls}`,
      Array.from({ length: blades }, (_, i) => rect(cx - 3, cy - r + 4, 6, r - 6, 2.5, "pa-blade", `transform="rotate(${(360 / blades) * i} ${f(cx)} ${f(cy)})"`)).join("") + circle(cx, cy, 5.5, "pa-steel-h"),
      origin(cx, cy),
    );
  const burnt = (kind) =>
    `<div class="${kind}-burnt-banner" hidden>${span("burn-msg", "Protección activada")}<button class="repair-btn" type="button">Rearmar</button></div>`;
  function motor(o, { W, H }) {
    const cx = W - 28, cy = Math.round(H * 0.5), r = Math.min(27, H * 0.25), bx = 14, bw = cx - bx, bh = Math.round(H * 0.5), by = cy - bh / 2;
    const svg =
      ground(W / 2, H - 2, W * 0.42, 3.5) +
      rect(bx + 8, by + bh - 2, 30, 14, 2, "pa-dark") + rect(bx + bw - 44, by + bh - 2, 30, 14, 2, "pa-dark") +
      rect(bx, by, bw, bh, 12, "pa-paint") + rect(bx, by, bw, bh, 12, "pa-shade-o ns") +
      Array.from({ length: Math.floor((bw - 26) / 8) }, (_, i) => path(`M${bx + 16 + i * 8} ${by + 4}v${bh - 8}`, "pa-fin")).join("") +
      rect(bx + bw * 0.3, by - 13, 36, 14, 3, "pa-dark") + circle(bx + bw * 0.3 + 28, by - 6, 2.4, "motor-running-indicator") +
      circle(cx, cy, r + 5, "pa-steel-h") + circle(cx, cy, r, "pa-dark") + rotor(cx, cy, r - 2, 3, "motor-shaft-rotator");
    return { svg, html: `<div class="machine-readout">${span("motor-temp-badge", "25°C")}</div>${burnt("motor")}` };
  }
  function pump(o, { W, H }) {
    const cx = W / 2, vy = Math.round(H * 0.47), vr = Math.min(28, H * 0.27);
    const svg =
      ground(cx, H - 2, W * 0.36, 3) +
      rect(cx - 34, vy + vr - 2, 68, 9, 3, "pa-dark") +
      rect(0, vy - 15, 10, 30, 2, "pa-steel-h") + rect(10, vy - 8, cx - vr - 8, 16, 2, "pa-cyl-v") +
      rect(W - 10, vy - 15, 10, 30, 2, "pa-steel-h") + rect(cx + vr - 2, vy - 8, W - cx - vr - 8, 16, 2, "pa-cyl-v") +
      rect(cx - 9, vy - vr - 7, 18, 10, 2, "pa-dark") +
      rect(cx - 26, 2, 52, vy - vr - 4, 9, "pa-paint") + rect(cx - 26, 2, 52, vy - vr - 4, 9, "pa-shade-o ns") +
      [0, 1, 2, 3, 4].map((i) => path(`M${cx - 18 + i * 9} 5v${vy - vr - 10}`, "pa-fin")).join("") +
      circle(cx, vy, vr, "pa-paint") + circle(cx, vy, vr, "pa-shade-o ns") + circle(cx, vy, vr - 6, "pa-steel-h") + circle(cx, vy, vr - 10, "pa-glass") +
      rotor(cx, vy, vr - 11, 4, "pump-impeller-rotator") +
      group("pump-bubbles", [[-6, 5, 2.4], [5, -3, 1.8], [-1, -8, 2.1], [7, 6, 1.5]].map(([dx, dy, r], i) => circle(cx + dx, vy + dy, r, `pump-bubble b${i + 1} ns`)).join("")) +
      path(`M${cx - vr - 14} ${vy - 12}l6 4l-6 4`, "pa-flow-arrow") + path(`M${cx + vr + 8} ${vy - 12}l6 4l-6 4`, "pa-flow-arrow");
    return {
      svg,
      html: `<div class="machine-readout">${span("pump-temp-badge", "25°C")}${span("pump-flow-reading", "0 L/s")}</div><div class="pump-smoke" style="left:${f(cx - 16)}px"><i></i><i></i><i></i></div>${burnt("pump")}`,
    };
  }

  /* ── Cilindro neumático: el vástago avanza con --travel-position; el pistón se ve por la ventana ── */
  function cylinder(o, { W, H }) {
    const cy = H / 2, bx = 26, bw = Math.round(W * 0.42), rodStart = bx - 2, rodEnd = bx + bw + 30, stroke = Math.max(20, W - 8 - rodEnd);
    const wx = bx + 16, ww = bw - 32;
    const svg =
      ground(bx + bw / 2, H - 2, W * 0.3, 3) +
      rect(0, cy - 22, 16, 44, 4, "pa-steel-h") + circle(8, cy, 5, "pa-dark") +
      group(
        "cylinder-rod",
        rect(rodStart, cy - 6, rodEnd - rodStart, 12, 3, "pa-cyl-v") + rect(rodStart, cy - 19, 10, 38, 2, "pa-dark") +
          rect(rodEnd - 2, cy - 17, 9, 34, 3, "pa-steel-h"),
        `style="--stroke:${stroke}px"`,
      ) +
      rect(bx - 10, cy - 24, 20, 48, 3, "pa-steel") +
      rect(bx + bw - 10, cy - 24, 20, 48, 3, "pa-steel") +
      rect(bx + 6, cy - 22, bw - 12, 44, 4, "pa-bore ns") +
      rect(wx, cy - 20, ww, 40, 3, "pa-glass") +
      rect(bx + 10, cy - 24, 16, 48, 2, "pa-paint") + rect(bx + bw - 26, cy - 24, 16, 48, 2, "pa-paint") + rect(bx + 10, cy - 24, 16, 48, 2, "pa-shade-o ns") + rect(bx + bw - 26, cy - 24, 16, 48, 2, "pa-shade-o ns") +
      rect(bx + bw + 8, cy - 14, 14, 28, 3, "pa-dark") +
      rect(bx + 28, cy - 34, 9, 12, 2, "pa-steel-h") + rect(bx + bw - 40, cy - 34, 9, 12, 2, "pa-steel-h");
    return {
      svg,
      html:
        span("machine-air-port a", "A", `style="left:${bx + 28}px;top:${cy - 48}px"`) + span("machine-air-port b", "B", `style="left:${bx + bw - 40}px;top:${cy - 48}px"`) +
        span("limit-switch low", "B0", `style="left:${bx - 6}px;top:${cy + 26}px"`) + span("limit-switch high", "B1", `style="left:${rodEnd - 14}px;top:${cy + 26}px"`) +
        span("actuator-fault", ""),
    };
  }

  /* ── Elevador de pallets: plataforma entre la base y el tope, igual que la física (alto − 40 de recorrido) ── */
  function palletLift(o, { W, H }) {
    const travel = H - 40, deckY = H - 24, gx = 6, gw = 14;
    const svg =
      ground(W / 2, H - 1, W * 0.46, 4) +
      rect(0, H - 12, W, 12, 3, "pa-dark") + [[12, H - 6], [W - 12, H - 6]].map(([x, y]) => bolt(x, y, 2)).join("") +
      rect(gx, 6, gw, H - 18, 2, "pa-steel-h") + rect(W - gx - gw, 6, gw, H - 18, 2, "pa-steel-h") +
      rect(gx + gw / 2 - 1.5, 10, 3, H - 28, 1, "pa-groove-bar ns") + rect(W - gx - gw / 2 - 1.5, 10, 3, H - 28, 1, "pa-groove-bar ns") +
      rect(gx, 0, W - 2 * gx, 14, 3, "pa-steel") +
      rect(W / 2 - 32, 0, 64, 14, 4, "pa-paint") + rect(W / 2 - 32, 0, 64, 14, 4, "pa-shade-o ns") + circle(W / 2 + 22, 7, 2.4, "motor-running-indicator") +
      `<g class="lift-chain" style="--chain-k:${f(travel / (H - 32))};transform-origin:${W / 2}px 14px">${rect(W / 2 - 3, 14, 6, H - 38, 1, "pa-chain")}</g>` +
      group(
        "pallet-platform",
        rect(gx + gw - 2, deckY - 6, W - 2 * (gx + gw) + 4, 16, 2, "pa-steel-h") + rect(gx + gw + 4, deckY - 1, W - 2 * (gx + gw) - 8, 12, 2, "pa-hazard") +
          rect(gx + gw + 2, deckY - 5, W - 2 * (gx + gw) - 4, 5, 2, "pa-steel") + rect(gx - 1, deckY - 4, gw + 2, 24, 2, "pa-dark") + rect(W - gx - gw - 1, deckY - 4, gw + 2, 24, 2, "pa-dark"),
        `style="--lift-travel:${travel}px"`,
      );
    return {
      svg,
      vars: `--lift-travel:${travel}px;--chain-k:${f(travel / (H - 32))}`,
      html:
        span("limit-switch low", "B0", `style="left:${W - gx - gw - 26}px;top:${H - 40}px"`) + span("limit-switch high", "B1", `style="left:${W - gx - gw - 26}px;top:14px"`) +
        span("actuator-fault", ""),
    };
  }

  /* ── Brazo clasificador: giro alrededor del centro; la punta está a 0.65 × ancho, como en el motor ── */
  function arm(o, { W, H }) {
    const cx = W / 2, cy = H / 2, reach = W * 0.65, palm = cx + reach - 44;
    const svg =
      ground(cx, H - 2, W * 0.3, 4) +
      rect(cx - 17, cy + 22, 34, H - cy - 28, 3, "pa-steel-h") + rect(cx - 36, H - 12, 72, 12, 3, "pa-dark") + [[cx - 28, H - 6], [cx + 28, H - 6]].map(([x, y]) => bolt(x, y, 2)).join("") +
      group(
        "robot-link",
        path(`M${cx} ${cy - 6}Q${cx + reach * 0.5} ${cy - 20} ${palm}  ${cy - 6}`, "machine-arm-cable pa-cable") +
          rect(cx, cy - 10, palm - cx + 6, 20, 8, "pa-steel") + rect(cx + 8, cy - 5, palm - cx - 14, 5, 2.5, "pa-paint") +
          circle(palm + 6, cy, 10, "pa-dark") + circle(palm + 6, cy, 4, "pa-steel-h") +
          rect(palm + 10, cy - 40, 14, 80, 4, "pa-dark") +
          group("robot-jaw up", rect(palm + 22, cy - 40, 36, 9, 3, "pa-steel-h")) + group("robot-jaw down", rect(palm + 22, cy + 31, 36, 9, 3, "pa-steel-h")),
        origin(cx, cy),
      ) +
      circle(cx, cy, 27, "pa-dark") + circle(cx, cy, 22, "pa-paint") + circle(cx, cy, 22, "pa-shade-o ns") + circle(cx, cy, 8, "pa-steel-h") + circle(cx, cy, 3, "pa-dark");
    return { svg, html: span("actuator-fault", "") };
  }

  /* ── Tubería: tres trazos apilados dan volumen al tubo; el fluido avanza con --flow-offset ── */
  const pipeRun = (d) =>
    path(d, "pa-pipe-wall") + path(d, "pa-pipe-body") + path(d, "pa-pipe-hi", 'transform="translate(-1.6 -1.8)"') + path(d, "pipe-fluid");
  function pipe(o, { W, H }) {
    const y1 = H * 0.12, y2 = H * 0.88, xm = W / 2, r = Math.min(16, (y2 - y1) / 2 - 1), x0 = 6;
    const d = `M${x0} ${f(y1)}H${f(xm - r)}Q${f(xm)} ${f(y1)} ${f(xm)} ${f(y1 + r)}V${f(y2 - r)}Q${f(xm)} ${f(y2)} ${f(xm + r)} ${f(y2)}H${W - 6}`;
    return { svg: pipeRun(d) + rect(0, y1 - 13, 7, 26, 2, "pa-steel-h") + rect(W - 7, y2 - 13, 7, 26, 2, "pa-steel-h"), html: "" };
  }
  function elbow(o, { W, H }) {
    const x1 = W * 0.05, y1 = H * 0.15, x2 = W * 0.85, y2 = H * 0.95, r = Math.min(18, (x2 - x1) - 2, y2 - y1 - 2);
    const d = `M${f(x1 + 2)} ${f(y1)}H${f(x2 - r)}Q${f(x2)} ${f(y1)} ${f(x2)} ${f(y1 + r)}V${f(y2 - 2)}`;
    return { svg: pipeRun(d) + rect(x1 - 4, y1 - 13, 7, 26, 2, "pa-steel-h") + rect(x2 - 13, y2 - 4, 26, 7, 2, "pa-steel-h"), html: "" };
  }

  /* ── Electroválvula: cuerpo en línea con bobina; la barra interior indica abierta/cerrada ── */
  function valve(o, { W, H }) {
    const cy = Math.round(H * 0.6), cx = W / 2;
    const svg =
      ground(cx, H - 2, W * 0.34, 3) +
      rect(0, cy - 9, W, 18, 2, "pa-cyl-v") + rect(0, cy - 15, 8, 30, 2, "pa-steel-h") + rect(W - 8, cy - 15, 8, 30, 2, "pa-steel-h") +
      rect(cx - 22, cy - 18, 44, 36, 7, "pa-paint") + rect(cx - 22, cy - 18, 44, 36, 7, "pa-shade-o ns") +
      circle(cx, cy, 11, "pa-dark") + path(`M${cx - 6} ${cy}h12`, "machine-valve-slot pa-slot") +
      rect(cx - 5, cy - 34, 10, 18, 2, "pa-steel-h") + rect(cx - 19, 2, 38, 28, 5, "pa-dark") + rect(cx - 19, 2, 38, 28, 5, "pa-shade-o ns") + circle(cx, 16, 4.4, "valve-status solenoid-led");
    return { svg, html: "" };
  }

  /* ── Fuente de líquido: bidón con ventana de nivel del color que entrega, válvula de paso y manómetro; sale por el puerto derecho ── */
  function waterSource(o, { W, H }) {
    const dx = 8, dw = Math.min(88, Math.round(W * 0.52)), dy = 16, dh = H - 34, py = Math.round(H * 0.68), vx = dx + dw + 22;
    const svg =
      ground(W * 0.46, H - 2, W * 0.42, 3) +
      rect(dx + 10, dy + dh - 3, dw - 20, 8, 2, "pa-dark") +
      rect(dx, dy, dw, dh, 13, "pa-steel-h") + rect(dx, dy, dw, dh, 13, "pa-shade-o ns") +
      rect(dx + 3, dy + 18, dw - 6, 5, 1, "pa-groove-bar ns") + rect(dx + 3, dy + dh - 24, dw - 6, 5, 1, "pa-groove-bar ns") +
      rect(dx + 3, dy + dh * 0.34, dw - 6, dh * 0.3, 1, "source-band") +
      rect(dx + dw * 0.5 - 12, dy - 7, 24, 10, 3, "pa-dark") + circle(dx + dw * 0.5 + 6, dy - 2, 2.4, "pa-bolt") +
      rect(dx + dw - 16, dy + 24, 9, dh - 52, 4.5, "pa-glass ns") + rect(dx + dw - 14.5, dy + 26, 6, dh - 56, 3, "source-sight ns") +
      rect(dx + dw - 2, py - 8, W - (dx + dw) - 6, 16, 2, "pa-cyl-v") + rect(W - 10, py - 15, 10, 30, 2, "pa-steel-h") +
      rect(vx - 5, py - 26, 10, 18, 1, "pa-dark") + circle(vx, py - 32, 12, "pa-dark") + circle(vx, py - 32, 8.6, "pa-steel-h") + path(`M${vx - 8} ${py - 32}h16M${vx} ${py - 40}v16`, "pa-spoke") +
      circle(vx + 26, py - 33, 13, "pa-dark") + circle(vx + 26, py - 33, 9.5, "pa-label") + path(`M${vx + 26} ${py - 33}l6 -5`, "pa-needle") + circle(vx + 26, py - 33, 1.8, "pa-dark") +
      rect(vx + 22, py - 21, 8, 13, 1, "pa-steel-h");
    const fluid = root.LadderPlant?.FLUIDS?.[o.fluid] || { name: "Agua", hex: "#2fa8e0" };
    return {
      svg,
      vars: `--fluid-hex:${fluid.hex}`,
      html: `<span class="machine-source-name" style="left:${dx + 4}px;width:${dw - 8}px;top:${f(dy + dh * 0.34)}px;height:${f(dh * 0.3)}px">${esc(fluid.name.replace("Líquido ", "").toUpperCase())}</span>`,
    };
  }

  /* ── Tanque: estructura trasera + ventana de líquido (HTML, capas por %) + cristal frontal.
        Entradas: lateral (izquierda) y superior; salida inferior (derecha, con válvula de desagüe); tapa para la mezcladora. ── */
  function tank(o, { W, H }) {
    const wx = 28, wy = 34, ww = W - 56, wh = H - wy - 52, outY = Math.round(wy + wh * 0.86), sideY = Math.round(H * 0.5), topX = Math.round(W * 0.3);
    const legs = [wx + 14, W - wx - 14].map((x) => rect(x - 6, H - 54, 12, 54, 1.5, "pa-steel-h") + rect(x - 14, H - 6, 28, 6, 2, "pa-dark")).join("");
    const back =
      ground(W / 2, H - 1, W * 0.42, 4) + legs +
      `<path d="M${wx} ${wy}Q${wx} ${wy - 24} ${W / 2} ${wy - 24}Q${W - wx} ${wy - 24} ${W - wx} ${wy}V${wy + wh}Q${W - wx} ${wy + wh + 14} ${W / 2} ${wy + wh + 14}Q${wx} ${wy + wh + 14} ${wx} ${wy + wh}Z" class="pa-tank-back"/>` +
      rect(0, sideY - 9, wx + 4, 18, 2, "pa-cyl-v") +
      rect(W - wx - 4, outY - 9, wx + 4, 18, 2, "pa-cyl-v") +
      rect(topX - 9, 6, 18, 16, 2, "pa-cyl-v") +
      rect(W / 2 - 24, wy + wh + 10, 48, 12, 3, "pa-dark") + rect(W / 2 - 6, wy + wh + 20, 12, 22, 2, "pa-steel-h");
    const front =
      `<path d="M${wx} ${wy}Q${wx} ${wy - 24} ${W / 2} ${wy - 24}Q${W - wx} ${wy - 24} ${W - wx} ${wy}" class="pa-tank-dome ns"/>` +
      rect(wx - 4, wy - 3, ww + 8, 9, 3, "pa-steel") + rect(wx - 4, wy + wh - 5, ww + 8, 9, 3, "pa-steel") +
      rect(wx + 8, wy + 8, 9, wh - 20, 4.5, "pa-glass ns") + rect(W - wx - 14, wy + 12, 5, wh - 28, 2.5, "pa-spec ns") +
      rect(0, sideY - 15, 9, 30, 2, "pa-steel-h") +
      rect(W - 9, outY - 15, 9, 30, 2, "pa-steel-h") +
      rect(topX - 14, 0, 28, 7, 2, "pa-steel-h") +
      rect(W / 2 - 22, 3, 44, 9, 3, "pa-steel-h") + [-15, 15].map((dx) => bolt(W / 2 + dx, 7.5, 1.6)).join("") +
      group("tank-drain-wheel", rect(W - 19, outY - 26, 7, 12, 1, "pa-dark") + circle(W - 15.5, outY - 31, 8, "pa-dark") + circle(W - 15.5, outY - 31, 5.6, "pa-steel-h") + path(`M${W - 21} ${outY - 31}h11M${W - 15.5} ${outY - 36.5}v11`, "pa-spoke"), origin(W - 15.5, outY - 31));
    const scale = [100, 75, 50, 25, 0].map((v, i) => span("", String(v), `style="position:absolute;right:6px;top:${(i * (100 - 2)) / 4}%;transform:translateY(-50%)"`)).join("");
    return {
      svg: back,
      thumb: `<rect x="${wx}" y="${f(wy + wh * 0.58)}" width="${ww}" height="${f(wh * 0.42)}" rx="6" fill="var(--pa-fluid)" opacity=".85" stroke="none"/>`,
      vars: `--wx:${wx}px;--wy:${wy}px;--ww:${ww}px;--wh:${wh}px;--in-top-x:${topX - 3}px;--side-y:${sideY}px;--out-y:${outY}px;--surface-y:${wy + wh}px;--liquid-hex:#2fa8e0`,
      html:
        `<div class="tank-vessel"><div class="tank-liquid"><span class="liquid-surface"></span><i class="tank-swirl"></i><i class="tank-bubbles"></i></div><div class="tank-scale">${scale}</div>${span("tank-reading", "0 L")}${span("tank-chip", "")}${span("level-probe low", "L")}${span("level-probe high", "H")}</div>` +
        `<div class="tank-stream tank-stream-top"></div><div class="tank-stream tank-stream-side"></div><div class="tank-jet"></div><div class="tank-drain-stream"></div>` +
        `<div class="tank-waterfall left"></div><div class="tank-waterfall right"></div><div class="tank-spill-puddle"></div><div class="tank-overflow"><i></i>${span("spill-reading", "")}</div>`,
      front,
    };
  }

  /* ── Mezcladora: motorreductor sobre la tapa, eje y paletas que giran con --shaft-angle ── */
  function mixer(o, { W, H }) {
    const cx = W / 2, flange = 58, hubY = Math.max(flange + 40, H - 34), shaftW = 8;
    const blade = (phase) => rect(cx - 21, hubY - 5, 42, 10, 3, `pa-blade mixer-paddle ${phase}`, origin(cx, hubY));
    const svg =
      ground(cx, 4, 30, 2) +
      rect(cx - shaftW / 2, flange, shaftW, hubY - flange, 2, "pa-cyl-h") +
      rect(cx - 6, hubY - 7, 12, 14, 3, "pa-dark") + blade("a") + blade("b") +
      rect(cx - 30, flange - 6, 60, 10, 3, "pa-steel-h") + [-24, 24].map((dx) => bolt(cx + dx, flange - 1, 1.7)).join("") +
      rect(cx - 17, flange - 20, 34, 16, 3, "pa-dark") + rect(cx - 17, flange - 20, 34, 16, 3, "pa-shade-o ns") +
      rect(cx - 26, 4, 52, flange - 26, 10, "pa-paint") + rect(cx - 26, 4, 52, flange - 26, 10, "pa-shade-o ns") +
      [0, 1, 2, 3, 4].map((i) => path(`M${cx - 18 + i * 9} 10v${flange - 38}`, "pa-fin")).join("") +
      circle(cx + 17, 11, 2.6, "motor-running-indicator");
    return { svg, html: `${span("mixer-badge", "AGITANDO")}` };
  }

  /* ── Detector de color de líquido: ventana con el color leído, aviso del color buscado y sonda a la derecha ── */
  function liquidSensor(o, { W, H, color }) {
    const cy = H / 2, bw = W - 34;
    const svg =
      ground(bw / 2, H - 1, bw * 0.4, 2.5) +
      rect(bw - 2, cy - 6, W - bw - 4, 12, 3, "pa-cyl-h") + rect(W - 10, cy - 12, 8, 24, 3, "pa-steel-h") + circle(W - 3, cy, 3.4, "lq-tip ns") +
      rect(4, 8, bw, H - 16, 8, "pa-paint") + rect(4, 8, bw, H - 16, 8, "pa-shade-o ns") +
      rect(12, 16, bw - 16, 24, 4, "pa-dark") + rect(14, 18, bw - 20, 20, 3, "lq-swatch ns") +
      circle(bw - 7, 14, 3, "sensor-led") + bolt(11, H - 15, 1.5) + bolt(bw - 3, H - 15, 1.5);
    return { svg, html: `${span("lq-chip", "")}`, vars: `--detect-color:${color}` };
  }

  /* ── Garaje: cortina de lamas que sube con --travel-position (0 cerrada, 1 abierta) ── */
  function garage(o, { W, H }) {
    const jx = 18, top = 30, oh = H - top - 14, ow = W - 2 * jx, slat = 18, n = Math.ceil(oh / slat) + 1, clip = `pa-clip-garage-${W}x${H}`;
    const slats = Array.from({ length: n }, (_, i) => rect(jx, top + i * slat, ow, slat - 1, 2, "pa-steel")).join("");
    const svg =
      ground(W / 2, H - 1, W * 0.46, 4) +
      rect(jx, top, ow, oh, 0, "pa-bore ns") +
      `<clipPath id="${clip}"><rect x="${jx}" y="${top}" width="${ow}" height="${oh}"/></clipPath>` +
      `<g clip-path="url(#${clip})">` +
      group("garage-curtain", slats + rect(jx + ow * 0.25, top + slat * 2.2, ow * 0.5, 11, 2, "pa-glass") + rect(jx, top + oh - 8, ow, 8, 2, "pa-hazard"), `style="--garage-travel:${oh}px"`) +
      `</g>` +
      rect(0, 0, jx, H - 6, 2, "pa-steel-h") + rect(W - jx, 0, jx, H - 6, 2, "pa-steel-h") + rect(0, 0, W, top, 4, "pa-steel") + path(`M3 1.2H${W - 3}`, "hi") +
      rect(0, H - 14, W, 14, 3, "pa-dark") +
      group("garage-drive", rect(W - 84, 5, 62, 20, 5, "pa-paint") + rect(W - 84, 5, 62, 20, 5, "pa-shade-o ns") + group("garage-gear", circle(W - 36, 15, 8, "pa-steel-h") + path(`M${W - 36} 9v12M${W - 42} 15h12`, "pa-spoke"), origin(W - 36, 15)));
    return {
      svg,
      vars: `--garage-travel:${oh}px`,
      html: span("limit-switch low", "B0", `style="left:${W - jx + 2}px;top:${H - 44}px"`) + span("limit-switch high", "B1", `style="left:${W - jx + 2}px;top:${top + 4}px"`) + span("actuator-fault", ""),
    };
  }

  /* ── Elevador de 3 plantas: el coche sube con --travel-position y las puertas con --door-pos ── */
  function elevator(o, { W, H }) {
    const f0 = Math.round(H * 0.97), f2 = Math.round(H * 0.31), f1 = Math.round((f0 + f2) / 2), travel = f0 - f2, ch = Math.round(H * 0.27), cx0 = 46, cw = W - 92;
    const slab = (y, i) => rect(10, y, W - 20, 9, 2, "pa-steel") + rect(10, y + 9, W - 20, 3, 1, "pa-groove-bar ns");
    const svg =
      ground(W / 2, H - 1, W * 0.46, 4) +
      rect(30, 22, W - 60, H - 30, 2, "pa-shaft") +
      rect(20, 0, W - 40, 22, 4, "pa-steel") + circle(W / 2, 11, 13, "pa-dark") + group("pulley-wheel", circle(W / 2, 11, 9, "pa-steel-h") + path(`M${W / 2 - 8} 11h16M${W / 2} 3v16`, "pa-spoke"), origin(W / 2, 11)) +
      rect(34, 22, 8, H - 34, 1.5, "pa-steel-h") + rect(W - 42, 22, 8, H - 34, 1.5, "pa-steel-h") +
      [f2, f1, f0].map(slab).join("") +
      `<g class="lift-cable" style="--cable-k:${f(travel / (f0 - ch - 22))};transform-origin:${W / 2}px 22px">${rect(W / 2 - 14, 22, 3, f0 - ch - 22, 1, "pa-chain")}${rect(W / 2 + 11, 22, 3, f0 - ch - 22, 1, "pa-chain")}</g>` +
      rect(0, H - 8, W, 8, 2, "pa-dark");
    const station = [0, 1, 2].map((i) => {
      const y = [f0, f1, f2][i] - 64;
      return `<div class="hall-station" data-floor="${i}" style="left:1px;top:${y}px"><button class="hall-call-btn" data-call-floor="${i}" type="button" title="Llamar a planta ${i}">${span("", "P" + i)}<i class="hall-led"></i></button></div>`;
    }).join("");
    const carSvg =
      `<svg class="pa-svg" viewBox="0 0 ${cw} ${ch}" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
      rect(0, 0, cw, ch, 4, "pa-dark") + rect(0, 0, cw, ch, 4, "pa-shade-o ns") + rect(4, 8, cw - 40, ch - 12, 2, "pa-cab") +
      `<clipPath id="pa-clip-door-${cw}x${ch}"><rect x="4" y="8" width="${cw - 40}" height="${ch - 12}"/></clipPath><g clip-path="url(#pa-clip-door-${cw}x${ch})">` +
      group("lift-door door-left", rect(4, 8, (cw - 40) / 2 + 1, ch - 12, 0, "pa-door"), `style="--leaf:${f((cw - 40) / 2)}px"`) +
      group("lift-door door-right", rect(4 + (cw - 40) / 2 - 1, 8, (cw - 40) / 2 + 1, ch - 12, 0, "pa-door"), `style="--leaf:${f((cw - 40) / 2)}px"`) + `</g>` +
      rect(4, 0, cw - 8, 8, 2, "pa-steel-h") + `</svg>`;
    const cop =
      `<div class="car-operating-panel" style="left:${cw - 33}px;top:10px;width:28px"><div class="cop-display">P0</div><div class="cop-buttons">${[2, 1, 0].map((i) => `<button type="button" class="cop-btn" data-car-btn="${i}">${i}</button>`).join("")}<button type="button" class="cop-btn cop-alarm" data-car-btn="alarm" title="Alarma">!</button></div></div>`;
    return {
      svg,
      vars: `--lift-travel:${travel}px;--cable-k:${f(travel / (f0 - ch - 22))}`,
      html:
        station + `<div class="lift-car" style="left:${cx0}px;top:${f0 - ch}px;width:${cw}px;height:${ch}px">${carSvg}${cop}</div>` +
        span("lift-position", "0.0", `style="right:34px;top:26px"`) + span("actuator-fault", ""),
    };
  }

  /* ── Respaldo: un tipo desconocido (por ejemplo, de un proyecto futuro) se dibuja como un módulo neutro ── */
  function module_(o, { W, H }) {
    return { svg: rect(1, 1, W - 2, H - 2, 6, "pa-steel") + rect(1, 1, W - 2, H - 2, 6, "pa-shade-o ns"), html: "" };
  }

  const TYPES = { conveyor, cargo, diverter, rack, chute, sensor, color_sensor: sensor, dispenser, motor, pump, cylinder, pipe, pipe_elbow: elbow, valve, water_source: waterSource, tank, mixer, liquid_sensor: liquidSensor, garage, elevator, pallet_lift: palletLift, arm, button_no: control, button_nc: control, switch: control, emergency: control, breaker, lamp, vibration_motor:vibrationMotor, tower: stack, traffic: stack, buzzer };

  /* ── Composición ──────────────────────────────────────────────────────────── */
  function graphic(o) {
    const type = o.type, W = Math.round(o.width), H = Math.round(o.height), c = esc(o.color || "#48768d");
    const portMarkup = [];
    // Un puerto por cada boca que declara plant-engine (misma fuente que el acople): la etiqueta sólo nombra entradas y salidas.
    const addPorts = () => {
      const P = root.LadderPlant;
      if (!P?.portDefs) return;
      for (const [name, def] of Object.entries(P.portDefs(o))) {
        const w = P.dockPort(o, name), local = P.toLocal(o, w.x, w.y);
        const x = (local.x / o.width) * 100, y = (local.y / o.height) * 100;
        const tag = def.role === "in" ? "IN" : def.role === "out" ? (def.label.length <= 2 ? def.label : "OUT") : "";
        portMarkup.push(
          `<span class="machine-port dock-port role-${def.role} medium-${def.medium}" data-dir="${def.dir}" data-role="${def.role}" data-port="${name}" style="left:${x}%;top:${y}%" title="${esc(def.label + " · " + def.hint)}">${tag}</span>`,
        );
      }
    };
    if (type === "game_pad" || type === "game_cell" || type === "score_display") return legacyGame(o, c);
    if (type === "game_track" || type === "game_gate" || type === "game_signal")
      return `<div class="machine-v58 machine-${type}" data-art-version="5.8" style="--component-color:${c}">${root.LadderArcade?.graphic(o) || ""}</div>`;
    if (type === "image")
      return `<div class="machine-v58 machine-image">${o.image ? `<img class="machine-user-image" src="${esc(o.image)}" alt="${esc(o.label)}" draggable="false">` : '<div class="image-placeholder"><span>IMAGEN DEL USUARIO</span><small>Configura una imagen en Propiedades</small></div>'}</div>`;
    if (type === "label") return `<div class="machine-v58 machine-label"><div class="scene-text" style="color:${c}">${esc(o.label)}</div></div>`;
    const make = TYPES[type] || module_;
    const art = make(o, { W, H, c, color: esc(o.detectColor || "#e53935") });
    addPorts();
    return (
      `<div class="machine-v58 machine-${type}" data-art-version="5.8" style="--component-color:${c};--w:${W}px;--h:${H}px;${art.vars || ""}">` +
      `<svg class="pa-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${art.svg}</svg>${art.html || ""}` +
      (art.front ? `<svg class="pa-svg pa-front" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${art.front}</svg>` : "") +
      `${art.late || ""}${portMarkup.join("")}</div>`
    );
  }

  /* Componentes de juego: se conservan hasta el hito de Recreativo. */
  function legacyGame(o, c) {
    const label = esc(o.label || "");
    const body =
      o.type === "game_pad"
        ? `<div class="game-panel"><button class="physical-control game-pad" aria-label="${label}" style="--pad-color:${c}"><span class="pad-led"></span><span>●</span></button><span class="machine-control-legend">PULSA / SUELTA</span></div>`
        : o.type === "game_cell"
          ? `<div class="game-panel"><button class="physical-control game-cell" aria-label="${label}"><span class="game-mark"></span><span class="cell-dot"></span></button></div>`
          : '<div class="score-panel"><span class="score-caption">CUENTA</span><strong class="score-value">00</strong><span class="score-indicator"></span><div class="machine-display-screws"></div></div>';
    return `<div class="machine-v58 machine-${o.type}" data-art-version="5.8" style="--component-color:${c}">${body}</div>`;
  }

  /* Miniaturas de biblioteca: el mismo dibujo del arte, estático y encajado en un cuadro. */
  function icon(type) {
    const make = TYPES[type], P = root.LadderPlant;
    if (!make || !P?.create) {
      const d = { game_pad: "M3 3H29V29H3ZM9 9H23V23H9Z", game_cell: "M5 5L14 14M14 5L5 14M19 19H28V28H19Z", score_display: "M2 6H30V26H2ZM8 11V21M14 11H19V16H14V21H19M23 11H26V21H23", game_track: "M2 8H30V24H2ZM6 12L17 16L6 20ZM24 8V24", game_gate: "M3 3H29V29H3ZM9 9H23V23H9ZM16 10V22M10 16H22", game_signal: "M2 6H30V26H2ZM16 10L19 14L24 15L20 18L21 22L16 20L11 22L12 18L8 15L13 14Z", label: "M5 7H27M16 7V28M11 28H21", image: "M3 4H29V28H3ZM4 25L13 14L20 22L25 16L28 20" }[type] || "M5 5H27V27H5Z";
      return `<svg class="flat-art" viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
    }
    const o = P.create(type, {}), W = Math.round(o.width), H = Math.round(o.height), c = esc(o.color || "#48768d");
    const art = make(o, { W, H, c, color: esc(o.detectColor || "#e53935") });
    const pad = type === "tank" || type === "elevator" || type === "pallet_lift" || type === "arm" ? 14 : 6;
    return `<svg class="pa-svg pa-thumb" viewBox="${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}" preserveAspectRatio="xMidYMid meet" style="--component-color:${c};--w:${W}px;--h:${H}px" aria-hidden="true" focusable="false">${art.svg}${art.thumb || ""}${art.front || ""}</svg>`;
  }

  root.LadderArt = { graphic, icon, defs: () => DEFS };
})(globalThis);
