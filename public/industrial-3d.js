/* Maqueta técnica 3D de las prácticas.
   Proyecta la planta real sobre una cámara ortográfica orbital y construye cada equipo con
   geometría procedural. No reutiliza Scenery ni ComicScene: es un visor independiente y no
   modifica el proyecto, la demostración o el motor de planta. */
(function (root, factory) {
  "use strict";
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Industrial3D = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  const TAU = Math.PI * 2;
  const scriptBase = typeof document !== "undefined" && document.currentScript?.src
    ? new URL(".", document.currentScript.src)
    : null;
  const SKIP = new Set(["label", "image"]);
  const CONTROL = new Set(["button_no", "button_nc", "switch", "emergency", "breaker"]);
  const ROUND = new Set(["tank", "water_source", "pump", "motor", "mixer", "valve"]);
  const TALL = new Set(["elevator", "pallet_lift", "garage", "rack"]);
  const SIGNAL = new Set(["lamp", "buzzer", "tower", "traffic", "score_display"]);
  const SENSOR = new Set(["sensor", "color_sensor", "liquid_sensor"]);
  const TYPE_HEIGHT = Object.freeze({
    arm: 2.2, breaker: 1.15, button_nc: 1.05, button_no: 1.05, buzzer: 1.45,
    chute: .42, color_sensor: .88, conveyor: .38, cylinder: .62, dispenser: 1.55,
    diverter: .52, elevator: 3.3, emergency: 1.12, garage: 2.75, lamp: 1.35,
    liquid_sensor: .75, mixer: 2.25, motor: .72, pallet_lift: 2.7, pipe: .28,
    pipe_elbow: .3, pump: .68, rack: 2.45, score_display: 1.5, sensor: .72,
    switch: 1.05, tank: 2.35, tower: 2.2, traffic: 2.45, valve: .55,
    water_source: 1.45,
  });
  const TYPE_COLOR = Object.freeze({
    control: "#47627f", fluid: "#3d7f98", handling: "#c47b2c", signal: "#44536a",
    sensor: "#496477", machine: "#60738b", danger: "#c84132",
  });

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const finite = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  const shade = (hex, amount) => {
    const raw = String(hex || "#60738b").replace("#", "");
    const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.padEnd(6, "0").slice(0, 6);
    const n = parseInt(full, 16);
    const channel = (shift) => clamp(((n >> shift) & 255) + amount, 0, 255);
    return `rgb(${channel(16)} ${channel(8)} ${channel(0)})`;
  };
  const addressesOf = (o) => [...new Set(Object.entries(o || {})
    .filter(([k, v]) => (k === "address" || /Address$/.test(k)) && /^(?:%[IQM]\d+\.\d|T\d+\.\d|C\d+)$/.test(String(v || "")))
    .map(([, v]) => String(v)))];
  const colorOf = (o) => {
    if (o.type === "emergency") return TYPE_COLOR.danger;
    if (CONTROL.has(o.type)) return TYPE_COLOR.control;
    if (["tank", "pump", "valve", "pipe", "pipe_elbow", "water_source", "mixer", "liquid_sensor"].includes(o.type)) return TYPE_COLOR.fluid;
    if (["conveyor", "rack", "chute", "diverter", "arm", "cylinder", "dispenser", "elevator", "pallet_lift", "garage"].includes(o.type)) return TYPE_COLOR.handling;
    if (SIGNAL.has(o.type)) return TYPE_COLOR.signal;
    if (SENSOR.has(o.type)) return TYPE_COLOR.sensor;
    return TYPE_COLOR.machine;
  };

  function sceneModel(plant = [], signals = []) {
    const raw = plant.filter((o) => o && !SKIP.has(o.type));
    const boxes = raw.map((o) => ({ o, x: finite(o.x), z: finite(o.y), w: Math.max(16, finite(o.width, 90)), d: Math.max(16, finite(o.height, 80)) }));
    const x0 = Math.min(0, ...boxes.map((b) => b.x));
    const z0 = Math.min(0, ...boxes.map((b) => b.z));
    const x1 = Math.max(800, ...boxes.map((b) => b.x + b.w));
    const z1 = Math.max(500, ...boxes.map((b) => b.z + b.d));
    const span = Math.max(1, x1 - x0, z1 - z0);
    const unit = span / 12;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const byAddress = new Map(signals.map((s) => [String(s.address), s]));
    const devices = boxes.map(({ o, x, z, w, d }, index) => {
      const addresses = addressesOf(o);
      return {
        id: o.id || `device-${index}`,
        source: o,
        type: o.type || "machine",
        label: o.label || `Equipo ${index + 1}`,
        x: (x + w / 2 - cx) / unit,
        z: (z + d / 2 - cz) / unit,
        w: clamp(w / unit, .28, 4.8),
        d: clamp(d / unit, .24, 4.2),
        h: TYPE_HEIGHT[o.type] || clamp(Math.sqrt(w * d) / unit * .72, .45, 1.7),
        rotation: finite(o.rotation) * Math.PI / 180,
        color: colorOf(o),
        addresses,
        signals: addresses.map((address) => byAddress.get(address) || { address, name: o.label, kind: address.startsWith("%I") ? "Entrada" : "Salida" }),
      };
    });
    const signalDevices = devices.filter((d) => d.signals.length);
    return {
      devices,
      signalDevices,
      floor: { w: (x1 - x0) / unit + 1.8, d: (z1 - z0) / unit + 1.8 },
      extent: { x0, z0, x1, z1, unit },
    };
  }

  function cameraFor(view = "perspective") {
    const presets = {
      perspective: { yaw: -Math.PI / 4, pitch: .69, zoom: 1 },
      front: { yaw: 0, pitch: .31, zoom: 1.03 },
      side: { yaw: -Math.PI / 2, pitch: .34, zoom: 1.03 },
      top: { yaw: -Math.PI / 4, pitch: Math.PI / 2 - .025, zoom: .92 },
    };
    return { ...(presets[view] || presets.perspective), view };
  }

  function projector(width, height, model, camera) {
    const floor = model.floor || { w: 12, d: 8 };
    const baseScale = Math.min(width / (floor.w * 1.22), height / (floor.d * .86 + 4.8));
    const scale = baseScale * finite(camera.zoom, 1);
    const cy = height * (camera.pitch > 1.2 ? .52 : .64);
    const sy = Math.sin(camera.pitch), cyaw = Math.cos(camera.yaw), syaw = Math.sin(camera.yaw), cp = Math.cos(camera.pitch);
    const project = (x, y, z) => {
      const rx = x * cyaw - z * syaw;
      const rz = x * syaw + z * cyaw;
      return { x: width / 2 + rx * scale, y: cy + (rz * sy - y * cp) * scale, depth: rz * cp + y * sy };
    };
    return { project, scale };
  }

  const intersects = (a, b, gap = 0) => a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
  function layoutMarkers(raw, width, height, radius = 12) {
    const placed = [];
    const offsets = [[0, -28], [24, -22], [-24, -22], [32, 0], [-32, 0], [20, 22], [-20, 22], [0, 30]];
    for (const item of raw) {
      let best = null;
      for (let ring = 0; ring < 6 && !best; ring++) {
        for (const [ox, oy] of offsets) {
          const x = clamp(item.x + ox * (1 + ring * .65), radius + 4, width - radius - 4);
          const y = clamp(item.y + oy * (1 + ring * .65), radius + 4, height - radius - 4);
          const box = { x: x - radius, y: y - radius, w: radius * 2, h: radius * 2 };
          if (!placed.some((p) => intersects(box, p.box, 4))) { best = { ...item, x, y, box }; break; }
        }
      }
      placed.push(best || { ...item, x: clamp(item.x, radius, width - radius), y: clamp(item.y, radius, height - radius), box: { x: item.x - radius, y: item.y - radius, w: radius * 2, h: radius * 2 } });
    }
    return placed;
  }

  function polygon(ctx, points, fill, stroke = "#26364d", lineWidth = 1) {
    if (!points.length) return;
    ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function boxFaces(P, x, z, w, d, h, color, rotation = 0) {
    const c = Math.cos(rotation), s = Math.sin(rotation);
    const point = (lx, y, lz) => P(x + lx * c - lz * s, y, z + lx * s + lz * c);
    const v = [point(-w / 2, 0, -d / 2), point(w / 2, 0, -d / 2), point(w / 2, 0, d / 2), point(-w / 2, 0, d / 2), point(-w / 2, h, -d / 2), point(w / 2, h, -d / 2), point(w / 2, h, d / 2), point(-w / 2, h, d / 2)];
    const defs = [
      { ix: [0, 1, 5, 4], fill: shade(color, -18) }, { ix: [1, 2, 6, 5], fill: shade(color, -34) },
      { ix: [2, 3, 7, 6], fill: shade(color, -12) }, { ix: [3, 0, 4, 7], fill: shade(color, -27) },
      { ix: [4, 5, 6, 7], fill: shade(color, 24) },
    ];
    return defs.map((f) => ({ points: f.ix.map((i) => v[i]), fill: f.fill, depth: f.ix.reduce((n, i) => n + v[i].depth, 0) / f.ix.length }));
  }

  function drawBox(ctx, P, x, z, w, d, h, color, rotation = 0, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha;
    for (const face of boxFaces(P, x, z, w, d, h, color, rotation).sort((a, b) => a.depth - b.depth)) polygon(ctx, face.points, face.fill);
    ctx.restore();
  }

  function drawCylinder(ctx, P, x, z, radius, h, color, segments = 18) {
    const bottom = [], top = [];
    for (let i = 0; i < segments; i++) { const a = i / segments * TAU; bottom.push(P(x + Math.cos(a) * radius, 0, z + Math.sin(a) * radius)); top.push(P(x + Math.cos(a) * radius, h, z + Math.sin(a) * radius)); }
    const sides = [];
    for (let i = 0; i < segments; i++) { const j = (i + 1) % segments; sides.push({ points: [bottom[i], bottom[j], top[j], top[i]], depth: (bottom[i].depth + bottom[j].depth) / 2, fill: shade(color, i % 3 ? -18 : -8) }); }
    for (const side of sides.sort((a, b) => a.depth - b.depth)) polygon(ctx, side.points, side.fill, "#26364d", .8);
    polygon(ctx, top, shade(color, 28), "#26364d", 1);
  }

  function line3(ctx, P, points, color, width = 2, dash = []) {
    const out = points.map((v) => P(v[0], v[1], v[2]));
    ctx.beginPath(); ctx.moveTo(out[0].x, out[0].y); for (let i = 1; i < out.length; i++) ctx.lineTo(out[i].x, out[i].y);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
  }

  function drawDevice(ctx, P, d, state = {}, active = false) {
    const { x, z, w, h, rotation, type } = d, depth = Math.max(.22, d.d), color = active ? "#2f62df" : d.color;
    ctx.save();
    if (type === "cargo") {
      drawBox(ctx, P, x, z, w, depth, Math.max(.32, h * .65), d.source.color || "#b8793d", rotation); ctx.restore(); return;
    }
    if (ROUND.has(type)) {
      const r = clamp(Math.min(w, depth) * .42, .18, 1.25);
      drawCylinder(ctx, P, x, z, r, h, color);
      if (type === "tank") {
        const pct = clamp(finite(state.pct, finite(state.volume) / Math.max(1, finite(d.source.capacity, 100)) * 100), 0, 100);
        if (pct > 0) drawCylinder(ctx, P, x, z, r * .91, Math.max(.06, h * pct / 100), state.fluidColor || "#3b9dcc", 18);
        for (const at of [.34, .68]) line3(ctx, P, [[x - r, h * at, z], [x + r, h * at, z]], "rgb(255 255 255 / .72)", 1);
      }
      if (type === "pump" || type === "motor") drawBox(ctx, P, x + w * .34, z, w * .32, depth * .65, h * .55, shade(color, -12), rotation);
      if (type === "mixer") line3(ctx, P, [[x, h, z], [x, .12, z]], "#25354b", 3);
    } else if (CONTROL.has(type)) {
      drawBox(ctx, P, x, z, Math.min(w, .48), Math.min(depth, .44), h * .8, color, rotation);
      drawCylinder(ctx, P, x, z, Math.min(w, depth) * .28, h, type === "emergency" ? "#d63c31" : type === "button_no" ? "#24a267" : "#e6a226", 12);
    } else if (SIGNAL.has(type)) {
      const baseH = h * .58;
      drawBox(ctx, P, x, z, Math.min(w, .34), Math.min(depth, .34), baseH, color, rotation);
      if (type === "tower" || type === "traffic") {
        const colors = ["#d94034", "#e8a52c", "#2aa568"];
        colors.forEach((c, i) => drawCylinder(ctx, P, x, z, Math.min(w, depth) * .27, baseH + (i + 1) * (h - baseH) / 3, c, 12));
      } else drawCylinder(ctx, P, x, z, Math.min(w, depth) * .32, h, active ? "#37c679" : "#d6a33b", 12);
    } else if (type === "conveyor") {
      drawBox(ctx, P, x, z, w, depth, h, color, rotation);
      const longX = w >= depth, count = clamp(Math.round((longX ? w : depth) / .34), 3, 18);
      for (let i = 1; i < count; i++) {
        const t = i / count - .5;
        const c = Math.cos(rotation), s = Math.sin(rotation);
        const ax = longX ? t * w : -depth * .42, az = longX ? -depth * .42 : t * depth;
        const bx = longX ? t * w : depth * .42, bz = longX ? depth * .42 : t * depth;
        line3(ctx, P, [[x + ax * c - az * s, h + .02, z + ax * s + az * c], [x + bx * c - bz * s, h + .02, z + bx * s + bz * c]], "#9ba9ba", 1);
      }
    } else if (type === "rack") {
      drawBox(ctx, P, x, z, w, depth, .14, "#5e6e82", rotation);
      for (const sx of [-.46, .46]) for (const sz of [-.43, .43]) drawBox(ctx, P, x + sx * w, z + sz * depth, .12, .12, h, color, rotation);
      for (const y of [h * .34, h * .67, h]) line3(ctx, P, [[x - w / 2, y, z], [x + w / 2, y, z]], "#d6983c", 3);
    } else if (type === "arm") {
      drawCylinder(ctx, P, x, z, Math.min(w, depth) * .28, .34, color, 14);
      line3(ctx, P, [[x, .34, z], [x, h * .68, z], [x + w * .42, h, z]], "#d08732", 8);
      drawCylinder(ctx, P, x + w * .42, z, .12, h, "#53667d", 10);
    } else if (type === "cylinder") {
      drawBox(ctx, P, x, z, w * .58, depth, h, color, rotation);
      line3(ctx, P, [[x, h * .55, z], [x + w * .68, h * .55, z]], "#cbd5df", 5);
    } else if (type === "dispenser") {
      drawBox(ctx, P, x, z, w, depth, h * .65, color, rotation);
      drawCylinder(ctx, P, x, z, Math.min(w, depth) * .42, h, shade(color, 12), 8);
    } else if (type === "chute" || type === "diverter") {
      drawBox(ctx, P, x, z, w, depth, h, color, rotation);
      line3(ctx, P, [[x - w * .42, h + .03, z - depth * .34], [x + w * .42, h + .03, z + depth * .34]], "#f0b64e", 3);
    } else if (type === "pipe" || type === "pipe_elbow") {
      drawBox(ctx, P, x, z, w, depth, h, color, rotation);
    } else if (SENSOR.has(type)) {
      drawBox(ctx, P, x, z, w, depth, h, color, rotation);
      drawCylinder(ctx, P, x, z, Math.min(w, depth) * .18, h + .12, active ? "#42d487" : "#56a8d6", 10);
    } else if (TALL.has(type)) {
      drawBox(ctx, P, x, z, w, depth, h, color, rotation, .94);
      for (const y of [h * .33, h * .66]) line3(ctx, P, [[x - w * .48, y, z - depth * .51], [x + w * .48, y, z - depth * .51]], "#d5deea", 2);
    } else {
      drawBox(ctx, P, x, z, w, depth, h, color, rotation);
    }
    ctx.restore();
  }

  function mountLegacy(host, source = {}, options = {}) {
    if (!host || typeof document === "undefined") return { ready: Promise.resolve(), destroy() {}, setView() {}, focusAddress() {} };
    host.replaceChildren();
    host.classList.add("i3d-host");
    const canvas = document.createElement("canvas");
    canvas.className = "i3d-canvas";
    canvas.setAttribute("aria-hidden", "true");
    const status = document.createElement("div");
    status.className = "i3d-status";
    status.setAttribute("aria-live", "polite");
    status.innerHTML = `<strong>Modelo completo</strong><span>Arrastra para girar · rueda para acercar</span>`;
    host.append(canvas, status);

    const ctx = canvas.getContext("2d");
    const model = sceneModel(source.plant || [], options.signals || []);
    let state = cameraFor(options.view || "perspective");
    let width = 0, height = 0, dpr = 1, destroyed = false, raf = 0, dragging = null, focused = "", markers = [];
    const frame = source.frame || { states: {}, on: [] }, on = new Set(frame.on || []);
    const stateOf = (d) => frame.states?.[d.id] || frame.states?.[d.source.id] || {};

    const requestDraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
    const drawGrid = (P) => {
      const fw = model.floor.w, fd = model.floor.d;
      polygon(ctx, [P(-fw / 2, 0, -fd / 2), P(fw / 2, 0, -fd / 2), P(fw / 2, 0, fd / 2), P(-fw / 2, 0, fd / 2)], "#e9eef4", "#8c9bb0", 1.2);
      const step = 1;
      for (let x = Math.ceil(-fw / 2); x <= fw / 2; x += step) line3(ctx, P, [[x, .002, -fd / 2], [x, .002, fd / 2]], "rgba(91,111,137,.22)", .8);
      for (let z = Math.ceil(-fd / 2); z <= fd / 2; z += step) line3(ctx, P, [[-fw / 2, .002, z], [fw / 2, .002, z]], "rgba(91,111,137,.22)", .8);
      line3(ctx, P, [[-fw / 2, .01, 0], [fw / 2, .01, 0]], "rgba(35,71,217,.28)", 1.2);
      line3(ctx, P, [[0, .01, -fd / 2], [0, .01, fd / 2]], "rgba(217,86,15,.26)", 1.2);
    };
    const deviceDepth = (d) => {
      const p = projector(width, height, model, state).project(d.x, d.h / 2, d.z); return p.depth;
    };
    function draw() {
      if (destroyed || !ctx || !width || !height) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const bg = ctx.createLinearGradient(0, 0, 0, height); bg.addColorStop(0, "#f8fafc"); bg.addColorStop(1, "#dce5ef"); ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
      const { project: P } = projector(width, height, model, state);
      drawGrid(P);
      const sorted = [...model.devices].sort((a, b) => deviceDepth(a) - deviceDepth(b));
      for (const d of sorted) drawDevice(ctx, P, d, stateOf(d), Boolean(focused && d.addresses.includes(focused)) || d.addresses.some((a) => on.has(a)));
      const raw = model.signalDevices.map((d, index) => {
        const p = P(d.x, d.h + .18, d.z); return { x: p.x, y: p.y, anchorX: p.x, anchorY: p.y, index: index + 1, device: d };
      });
      markers = layoutMarkers(raw, width, height, width < 520 ? 10 : 12);
      for (const m of markers) {
        const active = Boolean(focused && m.device.addresses.includes(focused));
        ctx.beginPath(); ctx.moveTo(m.anchorX, m.anchorY); ctx.lineTo(m.x, m.y); ctx.strokeStyle = active ? "#2347d9" : "rgba(43,61,85,.5)"; ctx.lineWidth = active ? 2 : 1; ctx.stroke();
        ctx.beginPath(); ctx.arc(m.x, m.y, width < 520 ? 10 : 12, 0, TAU); ctx.fillStyle = active ? "#2347d9" : "#fff"; ctx.fill(); ctx.strokeStyle = active ? "#fff" : "#34445d"; ctx.lineWidth = active ? 2 : 1.5; ctx.stroke();
        ctx.fillStyle = active ? "#fff" : "#17233a"; ctx.font = `800 ${width < 520 ? 9 : 10}px ${getComputedStyle(host).getPropertyValue("--font-mono") || "monospace"}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(m.index), m.x, m.y + .5);
      }
      ctx.fillStyle = "rgba(16,27,48,.7)"; ctx.font = `700 10px ${getComputedStyle(host).getPropertyValue("--font-mono") || "monospace"}`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillText("MODELO ORTOGRÁFICO · ESCALA DIDÁCTICA", 12, height - 12);
    }

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(280, Math.round(rect.width)); height = Math.max(220, Math.round(rect.height)); dpr = Math.min(2, root.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); canvas.style.width = `${width}px`; canvas.style.height = `${height}px`; requestDraw();
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    observer?.observe(host); resize();

    const point = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const markerAt = (p) => markers.find((m) => Math.hypot(m.x - p.x, m.y - p.y) <= 18);
    const describe = (d) => {
      if (!d) { status.innerHTML = `<strong>Modelo completo</strong><span>Arrastra para girar · rueda para acercar</span>`; return; }
      const addresses = d.signals.map((s) => s.address).join(" · ");
      status.innerHTML = `<strong>${String(d.label).replace(/[&<>"]/g, "")}</strong><span>${addresses || d.type}</span>`;
    };
    canvas.addEventListener("pointerdown", (e) => { dragging = { ...point(e), yaw: state.yaw, pitch: state.pitch }; canvas.setPointerCapture?.(e.pointerId); canvas.classList.add("is-dragging"); });
    canvas.addEventListener("pointermove", (e) => {
      const p = point(e);
      if (dragging) { state.yaw = dragging.yaw + (p.x - dragging.x) * .009; state.pitch = clamp(dragging.pitch + (p.y - dragging.y) * .006, .22, 1.545); state.view = "custom"; requestDraw(); return; }
      const hit = markerAt(p); canvas.style.cursor = hit ? "pointer" : "grab"; describe(hit?.device);
    });
    const release = (e) => { dragging = null; canvas.releasePointerCapture?.(e.pointerId); canvas.classList.remove("is-dragging"); };
    canvas.addEventListener("pointerup", release); canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("pointerleave", () => { if (!dragging) describe(null); });
    canvas.addEventListener("click", (e) => { const hit = markerAt(point(e)); if (hit?.device.signals[0]) focusAddress(hit.device.signals[0].address); });
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); state.zoom = clamp(state.zoom * (e.deltaY > 0 ? .9 : 1.1), .62, 1.8); requestDraw(); }, { passive: false });
    canvas.addEventListener("dblclick", () => setView("perspective"));

    function setView(view) { state = cameraFor(view); requestDraw(); }
    function focusAddress(address) {
      focused = String(address || "");
      const d = model.signalDevices.find((device) => device.addresses.includes(focused));
      describe(d || null); requestDraw();
    }
    return {
      ready: Promise.resolve(model), model, setView, focusAddress,
      destroy() { destroyed = true; cancelAnimationFrame(raf); observer?.disconnect(); host.replaceChildren(); host.classList.remove("i3d-host"); },
    };
  }

  /* Visor WebGL de proceso. La geometría sigue siendo procedural para que las 40
     plantas se construyan desde sus datos reales, pero ahora tiene profundidad,
     materiales, iluminación y, sobre todo, reproduce los mismos cuadros de la
     demostración. Las piezas no son decoración: su posición y estado vienen del motor. */
  function mount(host, source = {}, options = {}) {
    const model = sceneModel(source.plant || [], options.signals || []);
    if (!host || typeof document === "undefined") return { ready: Promise.resolve(model), model, destroy() {}, setView() {}, focusAddress() {}, setFrame() {}, play() {}, pause() {} };
    let live = null, destroyed = false;
    host.replaceChildren();
    host.classList.add("i3d-host", "is-loading");
    const loading = document.createElement("p");
    loading.className = "i3d-loading";
    loading.textContent = "Preparando la vista 3D experimental…";
    host.append(loading);

    const ready = (scriptBase ? import(new URL("vendor/three.module.js", scriptBase).href) : Promise.reject(new Error("Ruta 3D no disponible")))
      .then((THREE) => {
        if (destroyed) return model;
        live = webglViewer(THREE, host, source, options, model);
        host.classList.remove("is-loading");
        return live.ready;
      })
      .catch((error) => {
        if (destroyed) return model;
        console.warn("WebGL no disponible; se usa la vista técnica compatible.", error);
        live = mountLegacy(host, source, options);
        host.classList.remove("is-loading");
        return live.ready;
      });
    return {
      ready, model,
      setView(view) { live?.setView(view); },
      focusAddress(address) { live?.focusAddress(address); },
      setFrame(value) { live?.setFrame?.(value); },
      play() { live?.play?.(); },
      pause() { live?.pause?.(); },
      destroy() { destroyed = true; live?.destroy(); host.replaceChildren(); host.classList.remove("i3d-host", "is-loading"); },
    };
  }

  function webglViewer(THREE, host, source, options, model) {
    host.replaceChildren();
    const shell = document.createElement("div");
    shell.className = "i3d-shell";
    shell.innerHTML = `<div class="i3d-viewport"></div>
      <div class="i3d-experimental" role="note"><strong>Experimental</strong><span>Vista 3D en desarrollo</span></div>
      <div class="i3d-readout" aria-live="polite"><strong>Vista espacial opcional</strong><span>Arrastra para girar · rueda para acercar</span></div>
      <div class="i3d-transport">
        <button type="button" class="i3d-play" aria-label="Reproducir la vista 3D"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.8v10.4L13 8 4 2.8Z" fill="currentColor"/></svg><span class="i3d-play-label">Reproducir</span></button>
        <label><span class="i3d-time">0.0 s</span><input class="i3d-range" type="range" min="0" step="1" value="0" aria-label="Recorrer el proceso 3D"></label>
        <span class="i3d-cue">Estado inicial de la máquina</span>
      </div>`;
    host.append(shell);
    const viewport = shell.querySelector(".i3d-viewport");
    const readout = shell.querySelector(".i3d-readout");
    const playButton = shell.querySelector(".i3d-play");
    const playLabel = shell.querySelector(".i3d-play-label");
    const range = shell.querySelector(".i3d-range");
    const timeLabel = shell.querySelector(".i3d-time");
    const cueLabel = shell.querySelector(".i3d-cue");

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    renderer.setClearColor(0xe7edf4, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = "i3d-canvas";
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", "Vista 3D experimental de la máquina. Arrastra para girar, usa la rueda para acercar y reproduce el ciclo para observar el movimiento registrado.");
    viewport.append(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xe7edf4, 18, 42);
    const camera = new THREE.PerspectiveCamera(46, 1, .1, 100);
    const target = new THREE.Vector3(0, .65, 0);
    let yaw = -.78, pitch = .62, distance = Math.max(11, Math.max(model.floor.w, model.floor.d) * 1.18);
    scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x667386, 2.25));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(-7, 13, 8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = key.shadow.camera.bottom = -14; key.shadow.camera.right = key.shadow.camera.top = 14;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x87b7db, 1.05); fill.position.set(9, 5, -8); scene.add(fill);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0xdce4ed, roughness: .88, metalness: .02 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(model.floor.w, model.floor.d), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.025; floor.receiveShadow = true; scene.add(floor);
    const grid = new THREE.GridHelper(Math.max(model.floor.w, model.floor.d), Math.ceil(Math.max(model.floor.w, model.floor.d)), 0x718197, 0xaeb9c7);
    grid.position.y = 0; grid.material.transparent = true; grid.material.opacity = .42; scene.add(grid);

    const roots = new Map(), pickables = [];
    const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .48, metalness: .28, ...extra });
    const addBox = (group, size, color, pos = [0, 0, 0], extra = {}) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color, extra));
      mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
    };
    const addCylinder = (group, radius, height, color, pos = [0, 0, 0], radial = 20, extra = {}) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, radial), material(color, extra));
      mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
    };
    const addSphere = (group, radius, color, pos = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 12), material(color));
      mesh.position.set(...pos); mesh.castShadow = true; group.add(mesh); return mesh;
    };
    const addBeam = (group, a, b, radius, color) => {
      const delta = new THREE.Vector3().subVectors(b, a), mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 14), material(color));
      mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize()); mesh.castShadow = true; group.add(mesh); return mesh;
    };
    const buildDevice = (d) => {
      const g = new THREE.Group(), w = d.w, depth = d.d, h = d.h, type = d.type, color = d.color;
      if (type === "cargo") {
        const body = addBox(g, [w, Math.max(.28, h * .52), depth], d.source.color || "#b8793d", [0, Math.max(.28, h * .52) / 2, 0], { roughness: .75, metalness: .02 });
        addBox(g, [w * .045, h * .53, depth * 1.01], "#8a5b31", [0, h * .27, 0], { roughness: .8, metalness: 0 });
        body.userData.kind = "cargo";
      } else if (type === "conveyor") {
        addBox(g, [w, .16, depth], "#3c4c60", [0, h * .72, 0]);
        addBox(g, [w * .96, .055, depth * .82], "#26394b", [0, h * .86, 0], { roughness: .72 });
        const rollers = [];
        for (let i = -4; i <= 4; i++) {
          const roller = addCylinder(g, depth * .39, .055, "#9aa9ba", [i * w / 9, h * .91, 0], 16, { metalness: .7, roughness: .3 });
          roller.rotation.z = Math.PI / 2; rollers.push(roller);
        }
        for (const x of [-w * .42, w * .42]) for (const z of [-depth * .34, depth * .34]) addBox(g, [.07, h * .72, .07], "#57687a", [x, h * .36, z]);
        g.userData.rollers = rollers;
      } else if (type === "rack") {
        for (const x of [-w * .47, w * .47]) for (const z of [-depth * .43, depth * .43]) addBox(g, [.08, h, .08], "#40536a", [x, h / 2, z]);
        for (const y of [.08, h * .34, h * .67, h]) addBox(g, [w, .075, depth], "#c77828", [0, y, 0]);
        for (const y of [h * .17, h * .5, h * .83]) addBox(g, [w * .02, h * .24, depth], "#7c8ca0", [0, y, 0], { transparent: true, opacity: .22 });
      } else if (type === "arm") {
        addCylinder(g, Math.min(w, depth) * .3, .24, "#3e5268", [0, .12, 0]);
        const pivot = new THREE.Group(); pivot.position.y = .24; g.add(pivot);
        addCylinder(pivot, .14, .42, "#c77828", [0, .21, 0]);
        const elbow = new THREE.Vector3(w * .2, h * .52, 0), tip = new THREE.Vector3(w * .5, h * .72, 0);
        addBeam(pivot, new THREE.Vector3(0, .35, 0), elbow, .14, "#d78a35");
        addBeam(pivot, elbow, tip, .12, "#d78a35");
        addSphere(pivot, .18, "#40536a", [0, .35, 0]);
        addSphere(pivot, .16, "#40536a", [elbow.x, elbow.y, elbow.z]);
        const grip = new THREE.Group(); grip.position.copy(tip); pivot.add(grip);
        addBox(grip, [.28, .09, .18], "#40536a");
        addBox(grip, [.055, .28, .055], "#293b50", [-.11, -.14, 0]); addBox(grip, [.055, .28, .055], "#293b50", [.11, -.14, 0]);
        g.userData.pivot = pivot; g.userData.grip = grip;
      } else if (type === "dispenser") {
        const hopper = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, depth) * .2, Math.min(w, depth) * .46, h * .55, 4), material("#d8892c"));
        hopper.position.y = h * .72; hopper.rotation.y = Math.PI / 4; hopper.castShadow = true; g.add(hopper);
        addBox(g, [w * .38, h * .2, depth * .38], "#41556c", [0, h * .2, 0]);
        for (const x of [-w * .28, w * .28]) addBox(g, [.06, h * .62, .06], "#5e6f82", [x, h * .31, 0]);
      } else if (["tank", "water_source"].includes(type)) {
        const shell = addCylinder(g, Math.min(w, depth) * .44, h, "#6f879b", [0, h / 2, 0], 28, { transparent: true, opacity: .48, roughness: .2, metalness: .35 });
        const fluid = addCylinder(g, Math.min(w, depth) * .39, .08, "#319ccb", [0, .04, 0], 28, { transparent: true, opacity: .78, roughness: .18, metalness: .05 });
        addCylinder(g, Math.min(w, depth) * .47, .07, "#40536a", [0, h * .08, 0]); addCylinder(g, Math.min(w, depth) * .47, .07, "#40536a", [0, h * .92, 0]);
        g.userData.fluid = fluid; g.userData.tankHeight = h; g.userData.shell = shell;
      } else if (["motor", "pump", "mixer"].includes(type)) {
        const body = addCylinder(g, Math.min(w, depth) * .33, h * .65, color, [0, h * .42, 0]); body.rotation.z = Math.PI / 2;
        addBox(g, [w * .8, .1, depth * .72], "#3f5268", [0, .05, 0]);
        if (type === "pump") addCylinder(g, Math.min(w, depth) * .22, h * .55, "#3c7891", [w * .28, h * .38, 0]);
        if (type === "mixer") { addBeam(g, new THREE.Vector3(0, .15, 0), new THREE.Vector3(0, h, 0), .045, "#31445b"); }
      } else if (CONTROL.has(type)) {
        addBox(g, [Math.min(w, .52), h * .68, Math.min(depth, .48)], "#40536a", [0, h * .34, 0]);
        const capColor = type === "emergency" ? "#d43e34" : type === "button_no" ? "#21a26f" : type === "button_nc" ? "#d84a3d" : "#d89b2c";
        const cap = addCylinder(g, Math.min(w, depth) * .24, h * .22, capColor, [0, h * .78, 0]); g.userData.indicator = cap;
      } else if (SIGNAL.has(type)) {
        addBox(g, [Math.min(w, .35), h * .42, Math.min(depth, .35)], "#3d5067", [0, h * .21, 0]);
        const lights = [], colors = type === "tower" || type === "traffic" ? ["#c83d32", "#d89b2c", "#25a16d"] : ["#d9a42d"];
        colors.forEach((c, i) => lights.push(addCylinder(g, Math.min(w, depth) * .24, h * .17, c, [0, h * (.53 + i * .18), 0], 18, { emissive: c, emissiveIntensity: .08 })));
        g.userData.lights = lights;
      } else if (SENSOR.has(type)) {
        addBox(g, [w, h * .62, depth], "#34495f", [0, h * .31, 0]);
        const lens = addCylinder(g, Math.min(w, depth) * .18, .08, "#40a6d1", [0, h * .72, 0], 18, { emissive: "#40a6d1", emissiveIntensity: .25 });
        g.userData.indicator = lens;
      } else if (type === "cylinder") {
        addBox(g, [w * .56, h * .55, depth], "#4b6077", [-w * .18, h * .32, 0]);
        const piston = addBeam(g, new THREE.Vector3(0, h * .34, 0), new THREE.Vector3(w * .62, h * .34, 0), .055, "#c6d0d9"); g.userData.piston = piston;
      } else if (["pipe", "pipe_elbow", "valve"].includes(type)) {
        const pipe = addCylinder(g, Math.min(depth, h) * .28, w, "#3a819c", [0, h * .5, 0], 18, { metalness: .55 }); pipe.rotation.z = Math.PI / 2;
        if (type === "valve") addCylinder(g, Math.min(w, depth) * .28, h, "#d18731", [0, h * .62, 0]);
      } else if (["elevator", "pallet_lift", "garage"].includes(type)) {
        for (const x of [-w * .46, w * .46]) addBox(g, [.08, h, .08], "#40536a", [x, h / 2, 0]);
        addBox(g, [w, .08, depth], "#c77828", [0, h, 0]);
        const cabin = addBox(g, [w * .72, h * .28, depth * .76], "#72869b", [0, h * .18, 0], { transparent: true, opacity: .78 }); g.userData.cabin = cabin;
      } else if (type === "chute" || type === "diverter") {
        const tray = addBox(g, [w, .11, depth], "#c77828", [0, h * .55, 0]); tray.rotation.z = type === "chute" ? -.12 : 0;
        addBox(g, [w, h * .5, .06], "#52667d", [0, h * .55, -depth * .48]);
      } else {
        addBox(g, [w, h, depth], color, [0, h / 2, 0]);
      }
      g.position.set(d.x, 0, d.z); g.rotation.y = -d.rotation; g.userData.device = d;
      g.traverse((child) => { if (child.isMesh) { child.userData.device = d; pickables.push(child); } });
      roots.set(d.id, g); scene.add(g);
    };
    model.devices.forEach(buildDevice);

    let frames = source.frames || (source.frame ? [source.frame] : [{ at: 0, states: {}, on: [] }]);
    if (frames[0]?.d && root.PracticeTimeline?.expand) frames = root.PracticeTimeline.expand(frames);
    const cues = source.cues || [], duration = source.duration || frames.at(-1)?.at || 0;
    range.max = String(Math.max(0, Math.round(duration / 100)));
    range.closest("label").hidden = frames.length < 2;
    playButton.hidden = frames.length < 2;
    let currentTime = 0, playing = false, playRaf = 0, previous = 0, focused = "", hovered = null, destroyed = false;
    const statePosition = (d, state) => {
      const e = model.extent, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2;
      return { x: (finite(state.x, d.source.x) + d.source.width / 2 - cx) / e.unit, z: (finite(state.y, d.source.y) + d.source.height / 2 - cz) / e.unit };
    };
    const setEmission = (mesh, on) => {
      if (!mesh?.material?.emissive) return;
      mesh.material.emissive.set(on ? 0x3f7cff : mesh.material.color); mesh.material.emissiveIntensity = on ? .55 : .04;
    };
    const paint = (time = currentTime) => {
      currentTime = clamp(time, 0, duration);
      let index = Math.min(frames.length - 1, Math.round(currentTime / 100));
      while (index > 0 && frames[index]?.at > currentTime) index--;
      const frame = frames[index] || frames[0], on = new Set(frame.on || []);
      for (const d of model.devices) {
        const g = roots.get(d.id), state = frame.states?.[d.id] || {};
        g.visible = state.removed !== true;
        if (!g.visible) continue;
        if (d.type === "cargo" && Number.isFinite(state.x)) {
          const p = statePosition(d, state), holder = state.holder && model.devices.find((device) => device.id === state.holder);
          g.position.x = p.x; g.position.z = p.z;
          g.position.y = holder?.type === "arm" ? 1.48 : holder?.type === "rack" ? .72 : .42;
          g.rotation.y = -finite(state.rotation) * Math.PI / 180;
        }
        if (g.userData.pivot) g.userData.pivot.rotation.y = (finite(state.position, .5) - .5) * finite(d.source.angle, 100) * Math.PI / 180;
        if (g.userData.grip) { const closed = on.has(d.source.gripAddress); g.userData.grip.scale.z = closed ? .58 : 1; }
        if (g.userData.cabin) g.userData.cabin.position.y = d.h * (.16 + finite(state.position) * .66);
        if (g.userData.fluid) { const pct = clamp(finite(state.pct, finite(state.volume) / Math.max(1, finite(d.source.capacity, 100)) * 100), 0, 100); const fh = Math.max(.02, d.h * .82 * pct / 100); g.userData.fluid.scale.y = fh / .08; g.userData.fluid.position.y = fh / 2; if (state.fluidColor) g.userData.fluid.material.color.set(state.fluidColor); }
        if (g.userData.rollers) for (const roller of g.userData.rollers) roller.rotation.y = finite(state.beltDistance) * .08;
        const active = Boolean(focused && d.addresses.includes(focused)) || d.addresses.some((a) => on.has(a));
        g.traverse((child) => { if (child.isMesh) { child.material.emissiveIntensity = active ? .22 : child.material.emissiveIntensity > .5 ? child.material.emissiveIntensity : .015; child.material.emissive?.set(active ? 0x1b5dbe : 0x000000); } });
        setEmission(g.userData.indicator, active || state.detected);
        for (const light of g.userData.lights || []) setEmission(light, active);
      }
      range.value = String(Math.round(currentTime / 100));
      timeLabel.textContent = `${(currentTime / 1000).toFixed(1)} s`;
      const cue = [...cues].reverse().find((c) => c.at <= currentTime) || cues[0];
      cueLabel.textContent = cue ? `${cue.title}: ${cue.expected}` : "Observa el estado real de cada equipo.";
      render();
    };

    const updateCamera = () => {
      const cp = Math.cos(pitch);
      camera.position.set(target.x + Math.sin(yaw) * cp * distance, target.y + Math.sin(pitch) * distance, target.z + Math.cos(yaw) * cp * distance);
      camera.lookAt(target);
    };
    const render = () => { if (!destroyed) { updateCamera(); renderer.render(scene, camera); } };
    const resize = () => { const r = viewport.getBoundingClientRect(); if (!r.width || !r.height) return; renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); render(); };
    const observer = new ResizeObserver(resize); observer.observe(viewport);
    const setView = (view) => {
      const preset = cameraFor(view);
      yaw = preset.yaw; pitch = preset.pitch; distance = Math.max(9, Math.max(model.floor.w, model.floor.d) * (view === "top" ? 1.08 : 1.18)) / preset.zoom;
      render();
    };
    const describe = (d) => {
      readout.querySelector("strong").textContent = d?.label || "Vista espacial opcional";
      readout.querySelector("span").textContent = d ? (d.signals.map((s) => `${s.address} · ${s.name}`).join(" | ") || d.type) : "Arrastra para girar · rueda para acercar";
    };
    const focusAddress = (address) => { focused = String(address || ""); describe(model.signalDevices.find((d) => d.addresses.includes(focused))); paint(); };
    const pause = () => { playing = false; cancelAnimationFrame(playRaf); playLabel.textContent = "Reproducir"; playButton.setAttribute("aria-label", "Reproducir la vista 3D"); };
    const animate = (now) => {
      if (!playing || destroyed) return;
      currentTime += Math.min(80, Math.max(0, now - previous)); previous = now;
      if (currentTime >= duration) { paint(duration); pause(); return; }
      paint(currentTime); playRaf = requestAnimationFrame(animate);
    };
    const play = () => { if (playing) return pause(); if (currentTime >= duration) currentTime = 0; playing = true; previous = performance.now(); playLabel.textContent = "Pausar"; playButton.setAttribute("aria-label", "Pausar la vista 3D"); playRaf = requestAnimationFrame(animate); };
    playButton.addEventListener("click", play);
    range.addEventListener("input", () => { pause(); paint(Number(range.value) * 100); });

    let drag = null;
    const canvas = renderer.domElement;
    canvas.addEventListener("pointerdown", (event) => { drag = { x: event.clientX, y: event.clientY, yaw, pitch }; canvas.setPointerCapture(event.pointerId); canvas.classList.add("is-dragging"); });
    canvas.addEventListener("pointermove", (event) => {
      if (drag) { yaw = drag.yaw - (event.clientX - drag.x) * .009; pitch = clamp(drag.pitch + (event.clientY - drag.y) * .006, .18, 1.48); render(); return; }
      const rect = canvas.getBoundingClientRect(), pointer = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), ray = new THREE.Raycaster();
      ray.setFromCamera(pointer, camera); const hit = ray.intersectObjects(pickables, false)[0]?.object.userData.device || null;
      hovered = hit; canvas.style.cursor = hit ? "pointer" : "grab"; describe(hit || model.signalDevices.find((d) => d.addresses.includes(focused)) || null);
    });
    const release = (event) => { drag = null; canvas.releasePointerCapture?.(event.pointerId); canvas.classList.remove("is-dragging"); };
    canvas.addEventListener("pointerup", release); canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("click", () => { if (hovered?.signals[0]) focusAddress(hovered.signals[0].address); });
    canvas.addEventListener("wheel", (event) => { event.preventDefault(); distance = clamp(distance * (event.deltaY > 0 ? 1.09 : .91), 4, 42); render(); }, { passive: false });
    canvas.addEventListener("dblclick", () => setView("perspective"));
    paint(0); resize();
    return {
      ready: Promise.resolve(model), model, setView, focusAddress, setFrame(value) { paint(Number(value) < frames.length ? frames[Number(value)]?.at || 0 : Number(value)); }, play, pause,
      destroy() { destroyed = true; pause(); observer.disconnect(); renderer.dispose(); scene.traverse((o) => { o.geometry?.dispose?.(); if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose()); else o.material?.dispose?.(); }); host.replaceChildren(); },
    };
  }

  return Object.freeze({ mount, sceneModel, cameraFor, projector, layoutMarkers });
});
