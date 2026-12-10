/* Compositor de escenas de la historieta. Toma una planta (grabada en una demostración o viva en el simulador) y la monta como un diorama:
   un escenario en perspectiva (scenery.js) al fondo, los equipos reales de la planta de pie sobre el piso, personajes (illustration.js)
   reaccionando, efectos animados, globos de diálogo y etiquetas de señal (azul = entrada I, naranja = salida Q). Varias capas con
   profundidad se inclinan un poco con el puntero (efecto 3D). No ejecuta nada ni toca el proyecto: sólo pinta. */
(function (root) {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const reduced = () => root.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const SHADOWED = new Set(["motor", "pump", "tank", "conveyor", "garage", "elevator", "pallet_lift", "rack", "arm", "chute", "water_source", "diverter", "cylinder"]);
  const CONTROLS = new Set(["button_no", "button_nc", "switch", "emergency", "breaker"]);
  const OVERHEAD = new Set(["label", "image"]);

  // Qué sale mal en cada tipo de peligro y cómo reacciona quien lo ve (cuerpo, cara, efectos y onomatopeya por omisión).
  const HAZARDS = {
    quemado: { fx: ["smoke", "fire", "money"], mood: "shock", pose: "back", soot: true, boom: "¡PUF!", on: ["motor", "pump", "mixer"], classes: ["is-overheated", "is-burned"] },
    derrame: { fx: ["puddle", "splash"], mood: "shock", pose: "slip", boom: "¡SPLASH!", on: ["tank"], classes: ["is-spilling"] },
    seco: { fx: ["steam", "smoke"], mood: "worry", pose: "back", boom: "¡SSSS!", on: ["pump"], classes: ["is-overheated"] },
    atasco: { fx: ["lines", "warn"], mood: "facepalm", pose: "stand", boom: "¡CLONK!", on: ["conveyor"], classes: ["is-jammed"] },
    choque: { fx: ["sparks", "bolt"], mood: "shock", pose: "cover", boom: "¡CRASH!", on: ["cylinder", "arm", "garage", "pallet_lift", "elevator", "motor"], classes: [] },
    caida: { fx: ["boxfall"], mood: "shock", pose: "back", boom: "¡PLAF!", on: ["conveyor", "dispenser", "rack"], classes: [] },
    puerta: { fx: ["warn", "wave"], mood: "shock", pose: "back", boom: "¡CUIDADO!", on: ["elevator"], classes: [] },
    general: { fx: ["warn"], mood: "angry", pose: "stand", boom: "¡ALTO!", on: [], classes: [] },
  };
  const KINDS = { escena: { mood: "point" }, uso: { mood: "happy" }, maquina: { mood: "point" }, peligro: { mood: "shock" }, meta: { mood: "cheer" } };

  // Rellena lo que la viñeta no dice: reparto, ánimo, efectos y reacción según su tipo.
  function decorate(spec, practice = {}) {
    const out = { ...spec }, h = HAZARDS[spec.peligro] || HAZARDS.general, kind = spec.kind || "escena";
    out.set = spec.set || practice.set || "taller";
    out.time = spec.time || practice.time || "dia";
    out.cast = (spec.cast && spec.cast.length ? spec.cast : [{ who: practice.hero || "chuy" }]).map((c, i) => {
      const base = typeof c === "string" ? { who: c } : c;
      const sad = kind === "peligro", mood = base.mood || spec.mood || (i === 0 ? (sad ? h.mood : KINDS[kind]?.mood) : "idle");
      return { side: i === 0 ? "left" : "right", pose: base.pose || (i === 0 ? (kind === "peligro" ? h.pose : kind === "uso" ? "press" : kind === "meta" ? "jump" : "stand") : "stand"), soot: i === 0 && kind === "peligro" && h.soot, ...base, mood };
    });
    if ((kind === "uso" || kind === "maquina") && out.cast[0] && !out.cast[0].near && !spec.cast?.[0]?.side && spec.focus?.[0]) out.cast[0] = { ...out.cast[0], near: spec.focus[0], side: "left" };
    out.fx = (spec.fx || (kind === "peligro" ? h.fx : kind === "meta" ? ["confetti"] : [])).map((e) => (typeof e === "string" ? { name: e } : e));
    out.boom = spec.boom ?? (kind === "peligro" ? h.boom : undefined);
    out.cam = spec.cam || (kind === "escena" ? "wide" : kind === "uso" ? "close" : "medium");
    return out;
  }

  const BASE_CSS = `
:host{display:block;width:100%;height:100%;contain:layout paint}
*{box-sizing:border-box}
.cm{position:relative;width:100%;height:100%;overflow:hidden;perspective:900px;background:#8e9bad;--rx:0deg;--ry:0deg;isolation:isolate}
.cm-world{position:absolute;inset:0;transform-style:preserve-3d;transform:rotateX(var(--rx)) rotateY(var(--ry));transition:transform .3s ease-out}
.cm-bg,.cm-mid,.cm-fg{position:absolute;inset:0}
.cm-bg{transform:translateZ(-70px) scale(1.09)}
.cm-bg svg{display:block;width:100%;height:100%}
.cm-fg{transform:translateZ(95px) scale(.89);pointer-events:none}
#plant-stage{position:absolute;left:0;top:0;transform-origin:0 0;background:none !important}
.scene-object{pointer-events:none}
.scene-object .object-signal,.scene-object .object-caption{display:none !important}
.scene-object .dock-port{display:none}.scene-object .actuator-fault:empty{display:none}
.limit-active{background:var(--ok-bg) !important;color:var(--ok-ink) !important}
.scene-object.is-faded{opacity:.5;filter:saturate(.5)}
.cm-shadow{position:absolute;border-radius:50%;background:radial-gradient(ellipse at center,rgb(10 16 30 /.5) 0,rgb(10 16 30 /.28) 45%,transparent 72%);pointer-events:none;z-index:0}
.cm-stand{position:absolute;pointer-events:none;border-radius:6px 6px 3px 3px;background:linear-gradient(90deg,#5d6978,#8d99a9 40%,#6b7686);border:2px solid rgb(17 27 48 /.55);z-index:0}
.cm-stand::after{content:"";position:absolute;left:-16%;right:-16%;bottom:-3px;height:10px;border-radius:4px;background:#4a5462;border:2px solid rgb(17 27 48 /.55)}
.cm-cast{position:absolute;inset:0;pointer-events:none}
.cm-cast .ill-person{z-index:700}
.cm-fxs{position:absolute;inset:0;pointer-events:none}
.cm-hud{position:absolute;inset:0;pointer-events:none;z-index:5}
.cm-tag{position:absolute;display:inline-flex;align-items:center;gap:6px;transform:translate(-50%,-100%);padding:3px 9px 3px 3px;border:2px solid #111b30;border-radius:999px;background:#fff;box-shadow:2px 2px 0 #111b30;font:700 var(--cm-tag,12px)/1 var(--font-mono,monospace);white-space:nowrap;color:#111b30}
.cm-tag b{padding:3px 7px;border-radius:999px;color:#fff;background:#2347d9}.cm-tag.out b{background:#d9560f}
.cm-tag i{font-style:normal;font-weight:700;font-family:var(--font-ui,system-ui,sans-serif);font-size:var(--cm-tag,12px)}
.cm-tag::after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-5px;border:5px solid transparent;border-top:7px solid #111b30;border-bottom:0}
.cm-tag.below::after{bottom:auto;top:-8px;border-top:0;border-bottom:7px solid #111b30}
.cm-tag.combo{gap:4px}.cm-tag.combo b{padding:3px 6px;background:#d9560f}.cm-tag.combo b.in{background:#2347d9}.cm-tag.combo i{margin-left:3px;font-weight:800}
.cm-tag.side{transform:translate(0,-100%)}.cm-tag.side.left{transform:translate(-100%,-100%)}
.cm-tag.side::after{left:-9px;bottom:auto;top:50%;margin:-5px 0 0;border:5px solid transparent;border-right:7px solid #111b30;border-left:0}
.cm-tag.side.left::after{left:auto;right:-9px;border-right:0;border-left:7px solid #111b30}
.cm-balloon{position:absolute;max-width:min(64%,300px);padding:8px 12px;border:3px solid #111b30;border-radius:16px;background:#fff;box-shadow:3px 3px 0 #111b30;font:800 var(--cm-say,14px)/1.25 var(--font-ui,system-ui,sans-serif);color:#111b30;text-wrap:balance}
.cm-balloon::before,.cm-balloon::after{content:"";position:absolute;left:var(--tail,24px);top:100%;width:0;height:0}
.cm-balloon::before{margin-left:-2px;border:10px solid transparent;border-top:15px solid #111b30;border-bottom:0}
.cm-balloon::after{margin-left:1px;top:calc(100% - 4px);border:7px solid transparent;border-top:11px solid #fff;border-bottom:0}
.cm-balloon.is-danger{background:#fff1ef;color:#8f180f}.cm-balloon.is-danger::after{border-top-color:#fff1ef}
.cm-balloon.is-good{background:#effbf3}.cm-balloon.is-good::after{border-top-color:#effbf3}
.cm-vignette{position:absolute;inset:0;pointer-events:none;z-index:4;background:radial-gradient(ellipse at center,transparent 62%,rgb(10 16 30 /.28) 100%)}
.cm.is-danger .cm-vignette{background:radial-gradient(ellipse at center,transparent 46%,rgb(224 68 55 /.42) 100%)}
@media (prefers-reduced-motion:no-preference){
.cm-mid{animation:cm-push .9s cubic-bezier(.2,.8,.2,1) both}
.cm-world{animation:cm-drift 14s ease-in-out infinite alternate}
.cm.is-danger .cm-world{animation:cm-shake .42s linear 3}
}
@keyframes cm-push{from{transform:translateZ(0) scale(1.06)}to{transform:translateZ(0) scale(1)}}
@keyframes cm-drift{from{--rx:.6deg;--ry:-1.1deg}to{--rx:-.5deg;--ry:1.1deg}}
@keyframes cm-shake{25%{transform:translate(-3px,1px) rotateX(var(--rx)) rotateY(var(--ry))}75%{transform:translate(3px,-1px) rotateX(var(--rx)) rotateY(var(--ry))}}
@media (prefers-reduced-motion:reduce){.cm *{animation:none !important;transition:none !important}}
`;

  // Posiciones y tamaños de una viñeta a partir del recorte de cámara (se recalcula cada vez que cambia el tamaño del contenedor).
  function crop(boxes, spec, W, H) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of boxes) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }
    const size = Math.max(x1 - x0, y1 - y0), k = { wide: 0.42, medium: 0.24, close: 0.1 }[spec.cam] ?? 0.24, pad = Math.max(90, size * k);
    x0 -= pad; x1 += pad; y0 -= pad * 1.25; y1 += pad * 0.95;
    let w = x1 - x0, h = y1 - y0;
    if (w / h < W / H) { const nw = h * W / H; x0 -= (nw - w) / 2; w = nw; } else { const nh = w * H / W; y0 -= (nh - h) * 0.62; h = nh; }
    return { x0, y0, w, h, scale: W / w };
  }

  // Monta una escena. `source`: { plant, frame: { states, on }, names(address), read(address), assets(path) }.
  function mount(host, spec, source, options = {}) {
    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    let destroyed = false, observer = null, frame = 0, tiltBound = null, pending = null;
    const PP = root.PracticePlant, A = root.Illustration, S = root.Scenery;
    const ready = Promise.resolve().then(() => {
      if (destroyed) return;
      const plant = source.plant, focusLabels = new Set(spec.focus || []);
      // La viñeta puede mostrar un estado distinto al grabado (p. ej. las luces mal puestas de un error): `states` por etiqueta y `force` por dirección.
      const f = (() => {
        const base = source.frame, states = { ...(base.states || {}) };
        for (const [label, patch] of Object.entries(spec.states || {})) { const o = plant.find((x) => x.label === label); if (o) states[o.id] = { ...(states[o.id] || {}), ...patch }; }
        return { ...base, states };
      })();
      const forceOn = new Set((spec.force?.on || []).map(String)), forceOff = new Set((spec.force?.off || []).map(String));
      const focus = plant.filter((o) => focusLabels.has(o.label));
      const stateOf = (o) => f.states?.[o.id] || {};
      const bounds = (o) => (root.LadderPlant?.bounds ? root.LadderPlant.bounds(o) : { x: o.x, y: o.y, width: o.width, height: o.height });
      const framing = focus.length ? focus : plant.filter((o) => !OVERHEAD.has(o.type) && o.type !== "cargo");
      // Qué objetos se dibujan: los señalados y todo lo que cae dentro del encuadre (bandas, tuberías y cajas acopladas).
      const reach = (() => { const c = crop(framing.map(bounds), spec, 1200, 800); return { x0: c.x0 - c.w * 0.1, y0: c.y0 - c.h * 0.1, x1: c.x0 + c.w * 1.1, y1: c.y0 + c.h * 1.1 }; })();
      const drawn = plant.filter((o) => {
        if (OVERHEAD.has(o.type)) return false;
        if (focusLabels.has(o.label)) return true;
        const s = stateOf(o), b = o.type === "cargo" && Number.isFinite(s.x) ? { x: s.x, y: s.y, width: o.width, height: o.height } : bounds(o);
        return b.x < reach.x1 && b.x + b.width > reach.x0 && b.y < reach.y1 && b.y + b.height > reach.y0;
      });
      const hasDanger = Boolean(spec.peligro);
      shadow.innerHTML = `${(root.LadderArt?.defs?.() || "")}${PP.SHEETS.map((s) => `<link rel="stylesheet" href="${PP.assetUrl(s)}">`).join("")}<style>${BASE_CSS}${root.SupervisorUI?.CSS || ""}${A.CSS}</style>
        <div class="cm${hasDanger ? " is-danger" : ""}" data-kind="${esc(spec.kind || "")}"><div class="cm-world"><div class="cm-bg"></div><div class="cm-mid"><div id="plant-stage" inert aria-hidden="true"></div></div><div class="cm-fg"></div></div><div class="cm-vignette"></div><div class="cm-hud"></div></div>`;
      const cm = shadow.querySelector(".cm"), stage = shadow.getElementById("plant-stage"), bg = shadow.querySelector(".cm-bg"), hud = shadow.querySelector(".cm-hud"), fgLayer = shadow.querySelector(".cm-fg");
      // Capas dentro de la escena: sombras y pedestales, equipos, personajes y efectos.
      const under = document.createElement("div"), cast = document.createElement("div"), fxs = document.createElement("div");
      under.className = "cm-under"; cast.className = "cm-cast"; fxs.className = "cm-fxs";
      Object.assign(under.style, { position: "absolute", inset: "0", pointerEvents: "none", zIndex: "0" });
      stage.append(under);
      let right = 0, bottom = 0;
      for (const o of drawn) {
        right = Math.max(right, o.x + o.width + 60); bottom = Math.max(bottom, o.y + o.height + 80);
        const el = document.createElement("div");
        el.id = `demo-${o.id}`; el.className = "scene-object"; el.dataset.kind = o.type; el.dataset.arcadeSkin = o.arcadeSkin || "";
        Object.assign(el.style, { left: `${o.x}px`, top: `${o.y}px`, width: `${o.width}px`, height: `${o.height}px`, transform: `rotate(${o.rotation || 0}deg)`, zIndex: String(o.z || 1) });
        el.style.setProperty("--component-color", o.color);
        el.innerHTML = `<div class="scene-graphic">${root.LadderArcade?.graphic(o) || root.LadderArt.graphic(o)}</div>`;
        el.querySelectorAll("img[src]").forEach((img) => { img.src = PP.assetUrl(img.getAttribute("src"), true); });
        if (focus.length && !focusLabels.has(o.label) && !["conveyor", "pipe", "pipe_elbow", "cargo"].includes(o.type)) el.classList.add("is-faded");
        stage.append(el);
      }
      stage.append(cast, fxs);
      stage.style.width = `${right}px`; stage.style.height = `${bottom}px`;
      const links = root.LadderPlant && root.PlantVisuals ? (() => {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("style", `position:absolute;left:0;top:0;width:${right}px;height:${bottom}px;overflow:visible;pointer-events:none;z-index:0`);
        svg.innerHTML = root.PlantVisuals.overlay(root.LadderPlant.links(drawn));
        stage.prepend(svg);
        return svg;
      })() : null;
      const base = source.read || ((a) => !!a && (f.on || []).includes(a));
      const read = (a) => (forceOn.has(a) ? true : forceOff.has(a) ? false : base(a));
      PP.paintScene(shadow, { plant: drawn }, f, { read, next: null, interpolate: false, u: 0, targetId: null, running: true });
      if (links) root.PlantVisuals?.paintFlows(links, (id) => f.states?.[id], true);
      // Efecto de avería sobre el equipo señalado (el arte ya dibuja el motor quemado, la banda atascada…).
      const hazard = HAZARDS[spec.peligro];
      const hazardTarget = (() => {
        if (!hazard) return null;
        const named = focus.find((o) => o.label === spec.target);
        return named || focus.find((o) => hazard.on.includes(o.type)) || drawn.find((o) => hazard.on.includes(o.type)) || focus[0] || null;
      })();
      if (hazardTarget) {
        const el = shadow.getElementById(`demo-${hazardTarget.id}`);
        for (const c of hazard.classes) el?.classList.add(c);
        const banner = el?.querySelector(".motor-burnt-banner"); if (banner && spec.peligro === "quemado") banner.hidden = false;
      }
      const names = source.names || (() => "");
      const addressesOf = (o) => [...new Set(Object.entries(o).filter(([k, v]) => v && (k === "address" || /Address$/.test(k)) && /^(%[IQ]|[TC]\d)/.test(String(v))).map(([, v]) => v))].slice(0, 4);

      const fit = () => {
        if (destroyed) return;
        const W = host.clientWidth || 320, H = host.clientHeight || W / (options.aspect || 1.5);
        const cut = crop(framing.map(bounds), spec, W, H), scale = cut.scale;
        stage.style.transform = `scale(${scale}) translate(${-cut.x0}px,${-cut.y0}px)`;
        cm.style.setProperty("--cm-tag", W < 380 ? "11px" : "12px"); cm.style.setProperty("--cm-say", W < 380 ? "13px" : "14.5px");
        // El piso empieza donde se apoya el equipo más lejano de la cámara; todo lo demás queda delante.
        const boxes = framing.map(bounds), floorTop = Math.min(...boxes.map((b) => b.y + b.height)), floorBase = Math.max(...boxes.map((b) => b.y + b.height));
        const horizon = clamp(((floorTop - cut.h * 0.04) - cut.y0) / cut.h, 0.34, 0.86);
        bg.innerHTML = S.backdrop(spec.set, { w: W, h: H, horizon, time: spec.time });
        // Sombras y pedestales
        under.innerHTML = "";
        for (const o of framing) {
          const b = bounds(o);
          if (CONTROLS.has(o.type)) { const top = b.y + b.height - 6, height = clamp(floorBase - top + 6, 0, 520); if (height > 12) under.insertAdjacentHTML("beforeend", `<div class="cm-stand" style="left:${b.x + b.width * 0.36}px;top:${top}px;width:${b.width * 0.28}px;height:${height}px"></div>`); }
          if (SHADOWED.has(o.type) || CONTROLS.has(o.type)) under.insertAdjacentHTML("beforeend", `<div class="cm-shadow" style="left:${b.x - b.width * 0.06}px;top:${(CONTROLS.has(o.type) ? floorBase : b.y + b.height) - 11}px;width:${b.width * 1.12}px;height:24px"></div>`);
        }
        // Personajes
        // Los personajes se paran al frente de la escena: más grandes que el equipo para que se vean sus gestos aun en viñetas chicas.
        const medianH = median(framing.map((o) => bounds(o).height)), charH = clamp(Math.max(clamp(medianH * 1.45, 150, 330), Math.min(cut.h * 0.5, cut.w * 0.34)), 150, cut.h * 0.64), cy = cut.y0 + cut.h * 0.975;
        const midX = (Math.min(...boxes.map((b) => b.x)) + Math.max(...boxes.map((b) => b.x + b.width))) / 2;
        cast.innerHTML = ""; const heads = [];
        (spec.cast || []).forEach((c, i) => {
          const w = charH * 0.8 * (A.CAST[c.who]?.scale || 1), side = c.side || (i % 2 ? "right" : "left");
          let x = side === "right" ? cut.x0 + cut.w - w - cut.w * 0.06 : side === "center" ? midX - w / 2 : side === "front" ? midX - w / 2 + cut.w * 0.12 : cut.x0 + cut.w * 0.06;
          // «Junto a» un equipo: la mano extendida queda sobre su cara (el brazo mide ~0.9 del ancho del personaje).
          if (c.near) { const t = plant.find((o) => o.label === c.near); if (t) { const b = bounds(t); x = side === "right" ? b.x + b.width - w * 0.28 : b.x - w * 0.72; } }
          x = clamp(x, cut.x0 + cut.w * 0.01, cut.x0 + cut.w * 0.99 - w);
          const flip = c.flip ?? (side === "right" || side === "front"), top = cy - charH * (A.CAST[c.who]?.scale || 1);
          const wrap = document.createElement("div");
          wrap.innerHTML = A.person(c.who, { mood: c.mood, pose: c.pose, flip, soot: c.soot, bandage: c.bandage, scale: 1 });
          const el = wrap.firstElementChild;
          Object.assign(el.style, { left: `${x}px`, top: `${top}px`, width: `${w}px`, height: `${charH * (A.CAST[c.who]?.scale || 1)}px` });
          cast.append(el);
          heads.push({ x: x + w / 2, y: top + charH * 0.3 });
        });
        // Efectos: sobre el equipo señalado (o el primero del encuadre)
        fxs.innerHTML = "";
        for (const e of spec.fx || []) {
          const t = (e.target && plant.find((o) => o.label === e.target)) || (hazardTarget && !e.target ? hazardTarget : null) || framing[0], base = t && bounds(t);
          if (!base) continue;
          // Que el efecto se vea aunque el equipo sea chico en la viñeta: crece alrededor del equipo hasta un mínimo del encuadre.
          const k = Math.max(1, (cut.w * (spec.peligro ? 0.2 : 0.12)) / Math.max(base.width, base.height)), cx = base.x + base.width / 2, cy2 = base.y + base.height / 2;
          const b = { x: cx - (base.width * k) / 2, y: cy2 - (base.height * k) / 2, w: base.width * k, h: base.height * k };
          fxs.insertAdjacentHTML("beforeend", A.fx(e.name, b, { color: e.color || source.fluidColor?.(t) }));
        }
        // Etiquetas de señal (sobre el HUD plano, en píxeles de pantalla)
        hud.innerHTML = "";
        const toScreen = (x, y) => [(x - cut.x0) * scale, (y - cut.y0) * scale];
        const taken = [];
        const place = (el, x, y) => {
          el.style.left = `${x}px`; el.style.top = `${y}px`; hud.append(el);
          let r = el.getBoundingClientRect(), h = hud.getBoundingClientRect(), box = { x: r.x - h.x, y: r.y - h.y, w: r.width, h: r.height };
          const dx = box.x < 6 ? 6 - box.x : box.x + box.w > W - 6 ? W - 6 - (box.x + box.w) : 0;
          if (dx) { x += dx; box.x += dx; el.style.left = `${x}px`; }
          for (let guard = 0; guard < 14; guard++) {
            const hit = taken.find((t) => box.x < t.x + t.w + 4 && box.x + box.w + 4 > t.x && box.y < t.y + t.h + 4 && box.y + box.h + 4 > t.y);
            if (!hit) break;
            const dy = hit.y + hit.h + 6 - box.y; box.y += dy; y += dy; el.style.top = `${y}px`;
          }
          if (box.y + box.h > H - 6) { const dy = H - 6 - (box.y + box.h); box.y += dy; y += dy; el.style.top = `${y}px`; }
          if (box.y < 6) { const dy = 6 - box.y; box.y += dy; y += dy; el.style.top = `${y}px`; }
          taken.push(box);
        };
        // Globo de diálogo junto a quien habla
        if (spec.say && options.balloon !== false) {
          const who = clamp(spec.speaker ?? 0, 0, Math.max(0, heads.length - 1)), head = heads[who];
          const balloon = document.createElement("div");
          balloon.className = `cm-balloon${spec.peligro ? " is-danger" : spec.kind === "meta" || spec.kind === "uso" ? " is-good" : ""}`;
          balloon.textContent = spec.say;
          hud.append(balloon);
          const bw = balloon.offsetWidth, bh = balloon.offsetHeight, [hx, hy] = head ? toScreen(head.x, head.y) : [W * 0.3, H * 0.5];
          const left = clamp(hx - bw * 0.3, 8, Math.max(8, W - bw - 8)), top = clamp(hy - charH * scale * 0.5 - bh - 6, 46, Math.max(46, H - bh - 22));
          balloon.style.left = `${left}px`; balloon.style.top = `${top}px`; balloon.style.setProperty("--tail", `${clamp(hx - left, 18, bw - 18)}px`);
          taken.push({ x: left, y: top, w: bw, h: bh });
        }
        const tagged = (spec.tag || (spec.focus || []).slice(0, 2)).map((label) => plant.find((o) => o.label === label)).filter(Boolean);
        if (options.tags !== false && spec.tags !== false) for (const o of tagged) {
          const b = bounds(o), list = addressesOf(o), n = list.length;
          if (!n) continue;
          const [sx0, sy0] = toScreen(b.x, b.y), sw = b.width * scale, sh = b.height * scale;
          // Una sola ficha por equipo: agrupar evita que varias direcciones tapen la ilustración entre sí.
          const tag = document.createElement("span");
          tag.className = "cm-tag combo";
          tag.innerHTML = `${list.map((a) => `<b class="${/^%I/.test(a) ? "in" : "out"}">${esc(String(a).replace(/^%/, ""))}</b>`).join("")}<i>${esc(n === 1 ? (names(list[0]) || o.label) : o.label)}</i>`;
          hud.append(tag);
          if (tag.offsetWidth > Math.min(W - 16, 360)) {
            tag.querySelectorAll("b").forEach((badge, i, all) => { if (i === 0) badge.textContent = `${list[0].replace(/^%/, "")}…${list.at(-1).replace(/^%/, "")}`; else if (i < all.length) badge.remove(); });
            tag.querySelector("i")?.remove();
          }
          const above = sy0 - 10, useBelow = above - tag.offsetHeight < 38;
          if (useBelow) tag.classList.add("below");
          place(tag, clamp(sx0 + sw / 2, 58, W - 58), useBelow ? sy0 + sh + tag.offsetHeight + 10 : above);
        }
        // Primer plano desenfocado: da profundidad
        fgLayer.innerHTML = `<div style="position:absolute;left:-2%;bottom:-4%;width:20%;height:34%;border-radius:50%;background:radial-gradient(ellipse at 50% 70%,rgb(10 16 30 /.55),transparent 70%);filter:blur(10px)"></div><div style="position:absolute;right:-3%;bottom:-6%;width:22%;height:30%;border-radius:50%;background:radial-gradient(ellipse at 50% 70%,rgb(10 16 30 /.5),transparent 70%);filter:blur(12px)"></div>`;
      };
      observer = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (!destroyed) fit(); }); });
      observer.observe(host);
      fit();
      // Inclinación con el puntero (efecto 3D)
      if (!reduced() && options.tilt !== false && root.matchMedia?.("(hover:hover)").matches) {
        let raf = 0;
        tiltBound = (e) => {
          const r = host.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(() => { cm.style.setProperty("--ry", `${(dx * 6).toFixed(2)}deg`); cm.style.setProperty("--rx", `${(-dy * 5).toFixed(2)}deg`); cm.style.animation = "none"; cm.querySelector(".cm-world").style.animation = "none"; });
        };
        host.addEventListener("pointermove", tiltBound);
        host.addEventListener("pointerleave", () => { cm.style.setProperty("--ry", "0deg"); cm.style.setProperty("--rx", "0deg"); });
      }
    }).catch((error) => { console.warn("Escena de la historieta:", error); shadow.innerHTML = `<p style="padding:12px;font:13px system-ui;color:#4a5a78">No se pudo dibujar la escena.</p>`; });
    return { ready, destroy() { destroyed = true; cancelAnimationFrame(frame); observer?.disconnect(); if (tiltBound) host.removeEventListener("pointermove", tiltBound); } };
  }

  // Fotograma «vivo» a partir de la planta del simulador: mismos campos que guarda una demostración grabada.
  const KEYS = ["x", "y", "rotation", "position", "volume", "pressed", "latched", "discarded", "flow", "removed", "beltDistance", "shaftAngle", "flowDistance", "temperature", "overheated", "burned", "runningDry", "fault", "fluidColor", "inflow", "inflowPort", "inflowColor", "draining", "blockedDrain", "outflow", "drainColor", "stirred", "stirring", "dry", "spilled", "spillRate", "spillColor", "reading", "readingColor", "detected", "doorPosition", "hazard", "jammed", "tripped", "active", "mix"];
  function liveFrame(plant, stateOf, onList, counts = {}) {
    const states = {};
    for (const o of plant) {
      const s = stateOf(o.id) || { removed: true }, out = {};
      for (const k of KEYS) if (s[k] != null && s[k] !== "") out[k] = s[k];
      if (o.type === "tank" && root.PlantVisuals?.compactView) Object.assign(out, root.PlantVisuals.compactView(o, s));
      if (s.stored) out.stored = s.stored.length;
      if (s.holder) out.holder = s.holder;
      if (o.type === "score_display") out.count = counts[o.address] || 0;
      states[o.id] = out;
    }
    return { at: 0, on: onList, states };
  }

  root.ComicScene = Object.freeze({ mount, decorate, liveFrame, HAZARDS, KINDS });
})(typeof window !== "undefined" ? window : globalThis);
