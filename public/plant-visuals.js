/* Pintor compartido de fluidos 5.9: el editor, la demostración de las prácticas y la ayuda «i» aplican el mismo estado al mismo dibujo.
   Sólo traduce estado → variables CSS y clases. No guarda estado, no corre temporizadores ni toca el proyecto. */
(function (root) {
  "use strict";
  const P = root.LadderPlant || (typeof require === "function" ? require("./plant-engine") : null);
  const WATER = "#2fa8e0";
  const set = (el, selector, text) => {
    const node = el.querySelector(selector);
    if (node && node.textContent !== text) node.textContent = text;
  };

  // Vista del líquido: estado vivo (capas con composición) o el grabado por una demostración (lv/lc/lf/lh).
  function tankView(o, s) {
    if (s.lc) {
      const stops = s.lc.map((hex, i) => ({ hex, from: i ? s.lf[i - 1] : 0, to: s.lf[i] }));
      return { level: s.lv ?? 0, stops, hex: s.lh || stops.at(-1)?.hex || WATER, family: s.lfam || "none", mix: s.mix ?? 1 };
    }
    return P.liquidView(s, o);
  }
  // Datos mínimos para reconstruir la vista: se guardan en las demostraciones en lugar de las capas completas.
  function compactView(o, s) {
    const v = P.liquidView(s, o);
    return { lv: Math.round(v.level * 10) / 10, lc: v.stops.map((x) => x.hex), lf: v.stops.map((x) => Math.round(x.to * 10) / 10), lh: v.hex, lfam: v.family, mix: Math.round((s.mix ?? 1) * 100) / 100, hm: s.hasMixer ? 1 : 0 };
  }
  function gradient(stops) {
    if (!stops.length) return "none";
    const soft = 3, parts = [];
    stops.forEach((st, i) => {
      const a = i === 0 ? 0 : st.from + soft, b = i === stops.length - 1 ? 100 : st.to - soft;
      parts.push(`${st.hex} ${a.toFixed(1)}%`, `${st.hex} ${Math.max(a, b).toFixed(1)}%`);
    });
    return `linear-gradient(to top, ${parts.join(", ")})`;
  }

  function paintTank(el, o, s, ctx) {
    const v = tankView(o, s), vessel = P.tankVessel(o), running = ctx.running !== false;
    const liquid = el.querySelector(".tank-liquid");
    if (liquid) {
      liquid.style.height = v.level + "%";
      liquid.style.background = gradient(v.stops);
    }
    const surface = vessel.y + vessel.h * (1 - v.level / 100);
    el.style.setProperty("--surface-y", surface.toFixed(1) + "px");
    el.style.setProperty("--liquid-hex", v.hex);
    set(el, ".tank-reading", (s.volume || 0).toFixed(1) + " L");
    const chip = el.querySelector(".tank-chip");
    if (chip) {
      const mixing = v.stops.length > 1 && v.mix < 0.97;
      chip.hidden = (s.volume || 0) < 0.5;
      chip.style.setProperty("--chip", v.hex);
      const text = P.FAMILY_NAMES[v.family] + (mixing ? ` · mezcla ${Math.round(v.mix * 100)} %` : v.stops.length > 1 ? " · capas" : "");
      if (chip.textContent !== text) chip.textContent = text;
    }
    const low = el.querySelector(".level-probe.low"), high = el.querySelector(".level-probe.high");
    if (low) low.style.bottom = o.low + "%";
    if (high) high.style.bottom = o.high + "%";
    const filling = running && (s.inflow || 0) > 0.01;
    el.classList.toggle("is-filling-top", filling && s.inflowPort === "in_top");
    el.classList.toggle("is-filling-side", filling && s.inflowPort !== "in_top");
    el.classList.toggle("is-side-submerged", surface < o.height * 0.5);
    el.style.setProperty("--inflow-color", s.inflowColor || v.hex);
    el.classList.toggle("is-draining", running && Boolean(s.draining) && !s.blockedDrain);
    el.classList.toggle("is-floor-draining", running && Boolean(s.draining) && !s.blockedDrain && !o.targetId && (s.outflow || 0) > 0.01);
    el.style.setProperty("--drain-color", s.drainColor || v.hex);
    el.classList.toggle("has-shaft", Boolean(s.lc ? s.hm : s.hasMixer));
    el.classList.toggle("is-stirred", running && Boolean(s.stirred));
    el.classList.toggle("is-layered", v.stops.length > 1);
    el.classList.toggle("is-spilling", running && (s.spillRate || 0) > 0);
    el.classList.toggle("has-spill", (s.spilled || 0) > 0);
    el.style.setProperty("--spill-color", s.spillColor || v.hex);
    set(el, ".spill-reading", (s.spilled || 0) > 0 ? `${(s.spilled || 0).toFixed(1)} L derramados` : "");
  }

  function paintPump(el, o, s, ctx) {
    const running = ctx.running !== false;
    set(el, ".pump-flow-reading", (s.flow || 0).toFixed(1) + " L/s");
    set(el, ".pump-temp-badge", Math.round(s.temperature || 25) + "°C");
    el.classList.toggle("is-overheated", Boolean(s.overheated));
    el.classList.toggle("is-burned", Boolean(s.burned));
    el.classList.toggle("is-dry", running && Boolean(s.runningDry));
    el.style.setProperty("--fluid-color", s.fluidColor || WATER);
    const banner = el.querySelector(".pump-burnt-banner");
    if (banner) {
      banner.hidden = !s.burned;
      set(banner, ".burn-msg", s.fault || "Bomba averiada");
    }
  }

  function paintLine(el, o, s) {
    el.style.setProperty("--fluid-color", s.fluidColor || WATER);
  }

  function paintMixer(el, o, s, ctx) {
    const running = ctx.running !== false;
    el.classList.toggle("is-stirring", running && Boolean(s.stirring));
    el.classList.toggle("is-dry", running && Boolean(s.active) && Boolean(s.dry));
    set(el, ".mixer-badge", s.dry ? "SIN LÍQUIDO" : "AGITANDO");
  }

  function paintLiquidSensor(el, o, s) {
    const target = P.familyOfHex(o.detectColor);
    el.style.setProperty("--reading-color", s.readingColor || "#cdd6e2");
    el.style.setProperty("--detect-color", o.detectColor);
    el.classList.toggle("is-detecting", Boolean(s.detected));
    el.dataset.reading = s.reading || "none";
    set(el, ".lq-chip", (P.FAMILY_NAMES[target] || "").toUpperCase());
  }

  /* Estado dependiente de señales que comparten el editor, las demostraciones y las ayudas: así un mismo equipo se ve igual en los tres.
     `read(dirección)` entrega el valor lógico; `s` es el estado del motor (o el grabado en la demostración). Devuelve si el equipo está activo. */
  const MOMENTARY = ["button_no", "button_nc", "game_pad", "game_cell"];
  function paintSignals(el, o, s, read, ctx = {}) {
    const cat = P.CATALOG[o.type] || {};
    const on = (a) => Boolean(a && read(a));
    const active = cat.output ? on(o.address) || (o.type === "motor" && on(o.reverseAddress)) : cat.input ? on(o.address) : false;
    const mark = (name, value) => el.classList.toggle(name, Boolean(value));
    mark("is-active", active);
    // El selector y la seta enclavados muestran su palanca en la posición real; el pulsador, sólo mientras se aprieta.
    const pressed = ctx.pressed !== undefined ? ctx.pressed : s.pressed;
    mark("is-pressed", pressed || ((o.type === "switch" || o.type === "emergency") && s.latched));
    mark("is-tripped", s.tripped);
    if (o.type === "tower" || o.type === "traffic") {
      mark("light-red", on(o.address));
      mark("light-amber", on(o.amberAddress));
      mark("light-green", on(o.greenAddress));
    }
    const sounding = s.sounding ?? (o.type === "buzzer" ? on(o.address) : o.type === "tower" ? on(o.soundAddress) : false);
    mark("sounding", ctx.running !== false && sounding);
    if (o.gripAddress !== undefined) mark("gripping", on(o.gripAddress));
    el.querySelector(".scene-rotor")?.classList.toggle("animacion-girar", active);
    const pilot = el.querySelector(".pilot-state");
    if (pilot) pilot.textContent = active ? "ON" : "OFF";
    return active;
  }

  // Devuelve true si el tipo pertenece a la familia de fluidos y quedó pintado.
  function paintFluid(el, o, s, ctx = {}) {
    if (!el || !s) return false;
    switch (o.type) {
      case "tank": paintTank(el, o, s, ctx); return true;
      case "pump": paintPump(el, o, s, ctx); return true;
      case "pipe": case "pipe_elbow": case "valve": paintLine(el, o, s); return true;
      case "water_source": el.style.setProperty("--fluid-color", s.fluidColor || WATER); return true;
      case "mixer": paintMixer(el, o, s, ctx); return true;
      case "liquid_sensor": paintLiquidSensor(el, o, s); return true;
      default: return false;
    }
  }

  // Ruta ortogonal entre dos bocas: sale por la boca de `a`, llega por la boca de `b` y no retrocede sobre sí misma.
  function routePoints(a, da, b, db) {
    const stub = 14, p1 = { x: a.x + da[0] * stub, y: a.y + da[1] * stub }, q1 = { x: b.x + db[0] * stub, y: b.y + db[1] * stub };
    const horizontal = (v) => Math.abs(v[0]) > Math.abs(v[1]), pts = [a, p1];
    if (horizontal(da) === horizontal(db)) {
      if (horizontal(da)) { const m = (p1.x + q1.x) / 2; pts.push({ x: m, y: p1.y }, { x: m, y: q1.y }); }
      else { const m = (p1.y + q1.y) / 2; pts.push({ x: p1.x, y: m }, { x: q1.x, y: m }); }
    } else pts.push(horizontal(da) ? { x: q1.x, y: p1.y } : { x: p1.x, y: q1.y });
    pts.push(q1, b);
    return pts.filter((p, i) => !i || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 0.5);
  }
  // Marcado SVG de las conexiones (tuberías de líquido, rutas de piezas y juntas acopladas). `links` viene de LadderPlant.links().
  function overlay(links) {
    const paths = [], joints = [];
    for (const link of links) {
      if (link.gap < 3) {
        joints.push(`<circle class="link-joint ${link.kind}" cx="${link.a.x}" cy="${link.a.y}" r="9"/>`);
        continue;
      }
      const d = routePoints(link.a, P.portDir(link.from, link.fromPort), link.b, P.portDir(link.to, link.toPort)).map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
      paths.push(link.kind === "liquid"
        ? `<path d="${d}" class="process-pipe-border"/><path d="${d}" data-flow="${link.owner.id}" class="process-pipe-flow"/>`
        : `<path d="${d}" class="material-route ${link.branch === "b" ? "route-b" : "route-a"}"/>`);
    }
    return paths.join("") + joints.join("");
  }
  // Aplica el estado de flujo a las tuberías dibujadas (color del líquido y animación).
  function paintFlows(root, stateOf, running) {
    root.querySelectorAll("[data-flow]").forEach((path) => {
      const flow = stateOf(path.dataset.flow);
      path.classList.toggle("flowing", Boolean(running) && (flow?.flow || 0) > 0);
      path.style.setProperty("--fluid-color", flow?.fluidColor || "");
    });
  }

  const api = { paintSignals, paintFluid, tankView, compactView, gradient, routePoints, overlay, paintFlows, WATER };
  root.PlantVisuals = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
