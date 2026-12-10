/* Director de movimiento de planta: funciones puras de presentación.
   Nunca cambian el estado del motor (plant-engine.js): sólo deciden cómo se DIBUJA entre ciclos.
   - Trayectorias de transferencia (desviador, rack, rampa): esquinas redondeadas, caída acelerada y frenada de aproximación.
   - Saltos discretos del motor (captura del brazo, aterrizaje en la banda): desfase visual que decae en ~110 ms.
   - Ángulos con vuelta (eje del motor) y variables continuas interpoladas a 60 Hz. */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = {
    out: (u) => 1 - (1 - u) * (1 - u),
    in: (u) => u * u * (1.6 - 0.6 * u),
    inOut: (u) => u * u * (3 - 2 * u),
  };

  /* Menor diferencia equivalente módulo `period`: interpola el eje del motor sin dar la vuelta entera. */
  function unwrap(prev, next, period = 360) {
    let d = (next - prev) % period;
    if (d > period / 2) d -= period;
    else if (d < -period / 2) d += period;
    return prev + d;
  }
  const angleLerp = (a, b, t, period = 360) => lerp(a, unwrap(a, b, period), t);

  /* Un desplazamiento por ciclo mucho mayor que el anterior no es movimiento continuo sino un evento (captura, aterrizaje, vuelta de banda). */
  const isJump = (step, lastStep, floor = 7) => step > floor && step > 2.4 * lastStep + 5;

  /* Desfase que se disuelve: el objeto se dibuja en la posición real + desfase, y el desfase decae de forma exponencial. */
  const decay = (offset, dtMs, tauMs = 110) => offset * Math.exp(-dtMs / tauMs);

  /* ── Trayectoria de transferencia ────────────────────────────────────────────
     points: [{x,y,rotation}] tal como los calcula el motor (entrada, puertos, destino). Se redondean las esquinas con un
     filete de radio ≤ 14 px (curva de Bézier cuadrática) y se reparte el tiempo por longitud de arco. */
  function buildPath(points, fillet = 14) {
    if (points.length < 2) return { parts: [], length: 0, marks: [0] };
    const parts = [];
    const seg = (a, b) => ({ type: "line", a, b, len: Math.hypot(b.x - a.x, b.y - a.y) });
    let cursor = points[0];
    const marks = [0]; // longitud de arco acumulada en cada vértice original
    let acc = 0;
    for (let i = 1; i < points.length; i++) {
      const v = points[i], next = points[i + 1];
      if (!next) {
        const s = seg(cursor, v); parts.push(s); acc += s.len; marks.push(acc);
        break;
      }
      const inLen = Math.hypot(v.x - cursor.x, v.y - cursor.y), outLen = Math.hypot(next.x - v.x, next.y - v.y);
      const r = Math.min(fillet, inLen / 2.2, outLen / 2.2);
      if (r < 1.5 || inLen < 1e-6 || outLen < 1e-6) {
        const s = seg(cursor, v); parts.push(s); acc += s.len; marks.push(acc); cursor = v;
        continue;
      }
      const p1 = { x: v.x + ((cursor.x - v.x) / inLen) * r, y: v.y + ((cursor.y - v.y) / inLen) * r };
      const p2 = { x: v.x + ((next.x - v.x) / outLen) * r, y: v.y + ((next.y - v.y) / outLen) * r };
      const s = seg(cursor, p1); parts.push(s); acc += s.len;
      const curveLen = (Math.hypot(p1.x - v.x, p1.y - v.y) + Math.hypot(p2.x - v.x, p2.y - v.y)) * 0.92;
      parts.push({ type: "curve", a: p1, c: v, b: p2, len: curveLen }); acc += curveLen;
      marks.push(acc); // el vértice original queda en medio de la curva
      cursor = p2;
    }
    return { parts, length: acc, marks };
  }
  function pointAt(path, s) {
    let rest = clamp(s, 0, path.length);
    for (const part of path.parts) {
      if (rest <= part.len || part === path.parts.at(-1)) {
        const u = part.len > 0 ? clamp(rest / part.len, 0, 1) : 1;
        if (part.type === "line") return { x: lerp(part.a.x, part.b.x, u), y: lerp(part.a.y, part.b.y, u), dx: part.b.x - part.a.x, dy: part.b.y - part.a.y };
        const x = (1 - u) * (1 - u) * part.a.x + 2 * (1 - u) * u * part.c.x + u * u * part.b.x, y = (1 - u) * (1 - u) * part.a.y + 2 * (1 - u) * u * part.c.y + u * u * part.b.y;
        const dx = 2 * (1 - u) * (part.c.x - part.a.x) + 2 * u * (part.b.x - part.c.x), dy = 2 * (1 - u) * (part.c.y - part.a.y) + 2 * u * (part.b.y - part.c.y);
        return { x, y, dx, dy };
      }
      rest -= part.len;
    }
    const last = path.parts.at(-1);
    return last ? { x: last.b.x, y: last.b.y, dx: 0, dy: 0 } : { x: 0, y: 0, dx: 0, dy: 0 };
  }
  /* Reparto de la velocidad entre vértices: tramo inicial muy inclinado = caída (acelera); último tramo hacia un hueco = frena. */
  function profile(points, p, { settle = false } = {}) {
    const n = points.length - 1;
    if (n < 1) return p;
    const lens = points.slice(1).map((q, i) => Math.hypot(q.x - points[i].x, q.y - points[i].y)), total = lens.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const a = acc / total, b = (acc + lens[i]) / total;
      if (p <= b || i === n - 1) {
        const u = b > a ? clamp((p - a) / (b - a), 0, 1) : 1, dx = points[i + 1].x - points[i].x, dy = points[i + 1].y - points[i].y;
        const drop = i === 0 && lens[i] > 24 && dy > 0.62 * lens[i], last = i === n - 1;
        const e = drop ? ease.in(u) : last && settle ? ease.out(u) : u;
        return a + (b - a) * e;
      }
      acc += lens[i];
    }
    return p;
  }
  /* Pose en el instante p ∈ [0,1] de la transferencia. `tilt` inclina la pieza siguiendo la pendiente cuando rueda por una rampa. */
  function transitPose(points, p, opts = {}) {
    const path = opts.path || buildPath(points, opts.fillet ?? 14), q = profile(points, clamp(p, 0, 1), opts);
    const at = pointAt(path, q * path.length), a0 = points[0].rotation || 0, a1 = points.at(-1).rotation || 0;
    const slope = Math.hypot(at.dx, at.dy) > 1e-6 ? (Math.atan2(at.dy, at.dx) * 180) / Math.PI : 0;
    const ramp = Math.abs(slope) < 38 ? slope : 0;
    const base = angleLerp(a0, a1, clamp(p, 0, 1));
    return { x: at.x, y: at.y, rotation: base + (opts.tilt === false ? 0 : ramp * 0.85 * ease.inOut(clamp(p * 5, 0, 1))) };
  }

  root.PlantMotion = { clamp, lerp, ease, unwrap, angleLerp, isJump, decay, buildPath, pointAt, profile, transitPose };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PlantMotion;
})(typeof globalThis !== "undefined" ? globalThis : this);
