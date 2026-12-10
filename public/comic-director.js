/* Director de la historieta en vivo (sin DOM, sin audio, sin proyecto): mira la planta mientras se simula y decide qué viñeta contar.
   Cada cambio importante (alguien acciona un mando, arranca una máquina, un sensor ve una pieza, un depósito se llena, algo se quema…) se
   convierte en una viñeta con el personaje reaccionando, el equipo protagonista y la explicación de cómo se usa en el día a día.
   Los peligros llegan de El Supervisor (sus gritos) y se cuentan como casi-accidentes con su causa y lo que conviene revisar.
   Habla siempre en lenguaje de operador: nunca nombra el programa, el Ladder ni sus instrucciones. */
(function (root) {
  "use strict";
  const SAMPLE = 0.08, WINDOW = 0.5, GAP = 1.5, MAX_PANELS = 60;
  const CONTROLS = new Set(["button_no", "button_nc", "switch", "emergency", "breaker"]);
  const SKIP = new Set(["label", "image", "cargo", "pipe", "pipe_elbow", "water_source", "game_track", "game_gate", "game_signal", "game_pad", "game_cell"]);

  // Sustantivo con artículo y descripción del uso cotidiano de cada equipo (se cuenta la primera vez que aparece en la corrida).
  const TYPES = {
    button_no: { noun: "el botón", daily: "Un pulsador se aprieta y se suelta: la entrada vale 1 sólo mientras el dedo lo mantiene apretado." },
    button_nc: { noun: "el botón de paro", daily: "El paro es «normalmente cerrado»: en reposo vale 1 y al apretarlo cae a 0. Así, si se corta el cable, la máquina también se detiene." },
    switch: { noun: "el selector", daily: "El selector se queda donde lo dejas, en 1 o en 0, hasta que alguien lo gire otra vez." },
    emergency: { noun: "la seta de emergencia", daily: "La seta se golpea con la palma y queda enclavada: la máquina debe parar y no arrancar sola hasta que alguien la rearme a propósito." },
    breaker: { noun: "el termomagnético", daily: "El termomagnético da o quita la energía de todo el tablero y se dispara solo si hay una sobrecarga." },
    sensor: { noun: "el sensor", daily: "El sensor es el «ojo» de la máquina: vale 1 mientras ve una pieza justo frente a él." },
    color_sensor: { noun: "el sensor de color", daily: "El sensor de color distingue de qué color es la pieza que pasa y avisa con un 1 cuando es la que busca." },
    liquid_sensor: { noun: "el detector de color del líquido", daily: "El detector mira el color del líquido a su altura y avisa cuando es el que debe ser." },
    motor: { noun: "el motor", daily: "El motor gira mientras su salida vale 1. Si lo mandan hacia los dos lados a la vez, o trabaja sin descanso, se calienta y se quema." },
    conveyor: { noun: "la banda", daily: "La banda lleva las cajas mientras su motor está encendido; si una se atora, todo se amontona detrás." },
    pump: { noun: "la bomba", daily: "La bomba mueve el líquido mientras está encendida. Sin líquido en la succión se calienta y se quema en segundos." },
    valve: { noun: "la válvula", daily: "La válvula deja pasar el líquido cuando está abierta y lo corta cuando se cierra." },
    tank: { noun: "el depósito", daily: "El depósito guarda líquido; sus sensores de nivel avisan cuándo llegó al nivel bajo y cuándo al alto." },
    cylinder: { noun: "el cilindro", daily: "El cilindro empuja con aire comprimido; sus finales de carrera avisan cuándo llegó al fondo y cuándo regresó." },
    garage: { noun: "el portón", daily: "El portón sube o baja con su motor; los finales de carrera avisan cuándo llegó arriba o abajo para detener el motor." },
    arm: { noun: "el brazo", daily: "El brazo gira entre dos posiciones y su pinza agarra y suelta las cajas." },
    pallet_lift: { noun: "el elevador de pallets", daily: "El elevador de pallets sube la caja hasta la banda de arriba y baja vacío por la siguiente." },
    elevator: { noun: "el elevador", daily: "La cabina sube y baja por pisos. La puerta sólo debe abrirse con la cabina detenida y la cabina sólo debe moverse con la puerta cerrada." },
    mixer: { noun: "la mezcladora", daily: "Las paletas de la mezcladora funden los colores del líquido; en vacío no sirven de nada y se desgastan." },
    diverter: { noun: "el desviador", daily: "El desviador empuja la caja hacia otra vía cuando se activa y la deja pasar derecho cuando no." },
    dispenser: { noun: "la tolva", daily: "La tolva suelta cajas sobre la banda a su ritmo; si la banda está parada, no debe soltar más." },
    rack: { noun: "el rack", daily: "El rack guarda cajas; su sensor de lleno avisa cuando ya no cabe ni una más." },
    tower: { noun: "la torreta", daily: "La torreta le dice a todos, de lejos, cómo anda la máquina: verde trabaja, ámbar espera y rojo es alto." },
    traffic: { noun: "el semáforo", daily: "El semáforo le dice al conductor cuándo puede pasar; nunca debe mostrar dos luces contradictorias." },
    lamp: { noun: "el piloto", daily: "El piloto es una luz de aviso del tablero: encendido significa que esa condición es cierta." },
    buzzer: { noun: "la sirena", daily: "La sirena suena cuando algo necesita atención inmediata." },
    score_display: { noun: "el marcador", daily: "El marcador muestra cuántas piezas lleva contadas la máquina." },
    chute: { noun: "la rampa de descarte", daily: "La rampa recibe las piezas rechazadas para que no sigan en la línea." },
  };
  const de = (noun) => noun.replace(/^el /, "del ").replace(/^la /, "de la ");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // Qué dicen y hacen los peligros: título, explicación del daño real y qué conviene revisar (siempre en lenguaje de operador).
  const HAZARD = {
    "motor-burned": { kind: "quemado", title: (n, l) => `¡Se quemó ${n} «${l}»!`, text: "Trabajó mal: calentó, soltó humo y quedó inservible. Reponerlo significa días de paro y mucho dinero. Revisa cuándo debía soltarse la orden de marcha y por qué siguió llegando.", say: "¡Eso cuesta una fortuna!" },
    "motor-hot": { kind: "quemado", title: (n, l) => `${cap(n)} «${l}» se está calentando`, text: "Lleva demasiado tiempo trabajando sin descanso o recibiendo órdenes contrarias. Si sigue así se quema. Revisa qué lo mantiene encendido.", say: "¡Ese motor ya echa humo!" },
    "motor-shock": { kind: "choque", title: (n, l) => `${cap(n)} «${l}» cambió de giro de golpe`, text: "Un motor no se invierte sin detenerse: el tirón desgasta los engranes y puede dañar lo que lleva. Revisa que haya una pausa entre un sentido y el otro.", say: "¡Despacito, que se estresa!" },
    "pump-dry": { kind: "seco", title: (n, l) => `${cap(n)} «${l}» trabaja en seco`, text: "Sin líquido en la succión la bomba se calienta en segundos y se funde. Revisa de dónde toma el líquido y cuándo debe detenerse si se acaba.", say: "¡Sin líquido no se enciende!" },
    "pump-burned": { kind: "quemado", title: (n, l) => `¡Se quemó ${n} «${l}»!`, text: "Trabajó en seco o contra una válvula cerrada hasta fundirse. Una bomba nueva cuesta días de paro. Revisa qué debía impedir que arrancara sin líquido.", say: "¡Mi bomba!" },
    "pump-deadhead": { kind: "seco", title: (n, l) => `${cap(n)} «${l}» empuja contra una válvula cerrada`, text: "El líquido no tiene por dónde salir: la bomba se sobrecalienta y puede reventar una tubería. Revisa que haya salida abierta mientras bombea.", say: "¡Va a reventar algo!" },
    "pump-full": { kind: "general", waste: true, title: (n, l) => `${cap(n)} «${l}» bombea a un depósito lleno`, text: "Es luz y desgaste tirados a la basura: el depósito ya no admite más. Revisa qué debía detenerla al llegar al nivel alto.", say: "¡Eso es luz tirada!" },
    spill: { kind: "derrame", title: (n, l) => `¡Se derrama ${n} «${l}»!`, text: "El líquido rebasó el depósito y está en el piso: dinero perdido y un resbalón esperando a alguien. Revisa qué debía cerrar el llenado al llegar al nivel alto.", say: "¡Eso es dinero en el piso!" },
    "drain-empty": { kind: "general", waste: true, title: (n, l) => `${cap(n)} «${l}» tiene el desagüe abierto y ya está vacío`, text: "No hay nada que drenar: sólo se pierde tiempo. Revisa cuándo debía cerrarse el desagüe.", say: "¡Qué desperdicio de tiempo!" },
    jam: { kind: "atasco", title: (n, l) => `Se atascó ${n} «${l}»`, text: "Una caja se atoró y todas las demás se amontonan detrás. Alguien tendrá que meter la mano. Revisa qué debía detener la entrada de más cajas.", say: "¡Todo se amontona!" },
    fall: { kind: "caida", title: () => "Se cayó una caja", text: "La mercancía llegó al piso: producto perdido y una caja que pudo caer sobre un pie. Revisa hasta dónde debía llegar y cuándo debía detenerse la banda.", say: "¡Casi me cae encima!" },
    estop: { kind: "choque", title: () => "¡La emergencia no detuvo la máquina!", text: "Alguien golpeó la seta y la máquina sigue trabajando. En una planta real eso es un accidente grave. La emergencia manda sobre todo y nada debe volver a arrancar solo.", say: "¡Apreté la seta y sigue!" },
    "elevator-door-moving": { kind: "puerta", title: (n, l) => `Se abrió la puerta con ${n} «${l}» en marcha`, text: "Con la cabina en movimiento, alguien podría asomarse al hueco y caer. La puerta sólo se abre con la cabina detenida en un piso.", say: "¡Alguien se cae al hueco!" },
    "elevator-move-door-open": { kind: "puerta", title: (n, l) => `Mandaron mover ${n} «${l}» con la puerta abierta`, text: "Viajar con la puerta abierta atrapa ropa y manos. Primero se cierra la puerta y sólo entonces se mueve la cabina.", say: "¡Cierra primero, por favor!" },
    "elevator-door-conflict": { kind: "puerta", title: (n, l) => `${cap(n)} «${l}» recibe abrir y cerrar a la vez`, text: "El motor de la puerta no entiende órdenes contrarias: se traba y se calienta. Una orden a la vez.", say: "¡Abrir y cerrar a la vez!" },
    opposed: { kind: "choque", title: (n, l) => `Órdenes contrarias a ${n} «${l}»`, text: "Le mandaron subir y bajar (o avanzar y regresar) al mismo tiempo. Los mecanismos se traban, se desgastan y pueden romperse. Una dirección a la vez.", say: "¡Dos órdenes contrarias!" },
    "mixer-dry": { kind: "seco", waste: true, title: (n, l) => `${cap(n)} «${l}» gira en el aire`, text: "Las paletas giran sin líquido: no mezclan nada y se desgastan. Revisa que sólo trabaje con líquido a su altura.", say: "¡Giran en el aire!" },
    "end-push": { kind: "choque", waste: true, title: (n, l) => `${cap(n)} «${l}» sigue empujando contra el tope`, text: "Ya llegó al final y la orden sigue activa: gasta aire y desgasta la pieza. Los finales de carrera existen para cortar la orden al llegar.", say: "¡Sigue empujando el tope!" },
  };
  const GENERIC = { danger: "general", waste: "general", warn: "atasco" };
  const hazardKey = (id) => String(id || "").split(":")[0];

  function create(options) {
    const { host, emit } = options, world = options.world || {}, hero = world.hero || "chuy";
    const heroName = root.Illustration?.CAST?.[hero]?.name || "El operador";
    const prev = new Map(), taught = new Set(), shown = new Map();
    let t = 0, acc = 0, lastEmit = -99, pending = [], pendingAt = 0, count = 0, started = false, seq = 0;
    const plantOf = () => host.plant() || [];
    const info = (o) => TYPES[o.type] || { noun: "el equipo", daily: "" };
    const addr = (o, field = "address") => o[field] || "";
    const focusOf = (o) => (o ? [o.label] : []);

    // ── Observación: qué cambió desde el muestreo anterior ───────────────────────────────────────────────────────────
    function observe(o, s) {
      const cur = {};
      if (CONTROLS.has(o.type)) cur.on = o.type === "emergency" ? Boolean(s.latched) : o.type === "breaker" ? Boolean(s.latched && !s.tripped) : o.type === "switch" ? Boolean(s.latched) : Boolean(s.pressed);
      // Salidas que el programa manda al equipo (los depósitos sólo tienen el desagüe; mandos, sensores y marcadores no son salidas).
      const fields = o.type === "tank" ? ["reverseAddress"] : CONTROLS.has(o.type) || ["sensor", "color_sensor", "liquid_sensor", "score_display", "rack"].includes(o.type) ? [] : ["address", "reverseAddress", "amberAddress", "greenAddress", "soundAddress", "gripAddress", "doorOpenAddress", "doorCloseAddress"];
      for (const f of fields) if (o[f]) cur[f] = Boolean(host.read(o[f]));
      if (["sensor", "color_sensor", "liquid_sensor"].includes(o.type)) cur.det = Boolean(s.detected);
      if (o.type === "tank" && o.capacity) { const pct = ((s.volume || 0) / o.capacity) * 100; cur.hi = pct >= (o.high ?? 95); cur.lo = pct >= (o.low ?? 5); cur.empty = pct <= 0.5; }
      if (["cylinder", "garage", "arm", "pallet_lift", "elevator"].includes(o.type) && Number.isFinite(s.position)) { cur.top = s.position >= 0.995; cur.bottom = s.position <= 0.005; if (o.type === "elevator") cur.floor = Math.abs(s.position - 0.5) < 0.035 ? 1 : s.position >= 0.995 ? 2 : s.position <= 0.005 ? 0 : -1; }
      if (o.type === "rack") cur.full = (s.stored?.length ?? s.stored ?? 0) >= (o.slots || 1);
      if (o.type === "score_display") cur.n = host.count?.(o.address) || 0;
      return cur;
    }
    const phrases = {
      address: (o, on) => ({ motor: on ? "arranca" : "se detiene", conveyor: on ? "arranca y lleva las cajas" : "se detiene", pump: on ? "arranca" : "se detiene", mixer: on ? "empieza a girar" : "se detiene", valve: on ? "se abre" : "se cierra", cylinder: on ? "avanza" : "deja de empujar", garage: on ? "sube" : "se detiene", arm: on ? "gira al destino" : "se detiene", pallet_lift: on ? "sube" : "se detiene", elevator: on ? "sube" : "se detiene", diverter: on ? "empuja la caja a la otra vía" : "deja pasar derecho", dispenser: on ? "empieza a soltar cajas" : "deja de soltar", lamp: on ? "se enciende" : "se apaga", buzzer: on ? "suena" : "se calla", tower: on ? "enciende la luz roja" : "apaga la luz roja", traffic: on ? "enciende la luz roja" : "apaga la luz roja", tank: on ? "abre el desagüe" : "cierra el desagüe" })[o.type] || (on ? "se activa" : "se desactiva"),
      reverseAddress: (o, on) => ({ motor: on ? "gira al revés" : "deja de girar al revés", conveyor: on ? "retrocede" : "deja de retroceder", cylinder: on ? "regresa" : "deja de regresar", garage: on ? "baja" : "se detiene", arm: on ? "regresa al origen" : "se detiene", pallet_lift: on ? "baja" : "se detiene", elevator: on ? "baja" : "se detiene", tank: on ? "abre el desagüe" : "cierra el desagüe", pump: on ? "bombea al revés" : "se detiene" })[o.type] || (on ? "se activa al revés" : "se desactiva"),
      amberAddress: (o, on) => (on ? "enciende la luz ámbar" : "apaga la luz ámbar"),
      greenAddress: (o, on) => (on ? "enciende la luz verde" : "apaga la luz verde"),
      soundAddress: (o, on) => (on ? "hace sonar la sirena" : "calla la sirena"),
      gripAddress: (o, on) => (on ? "cierra la pinza" : "abre la pinza"),
      doorOpenAddress: (o, on) => (on ? "abre la puerta" : "deja de abrir la puerta"),
      doorCloseAddress: (o, on) => (on ? "cierra la puerta" : "deja de cerrar la puerta"),
    };
    // Cambios → eventos con prioridad (mayor = más importante).
    function diff(o, cur, old) {
      const out = [], I = info(o);
      for (const k of Object.keys(cur)) {
        if (old[k] === undefined || cur[k] === old[k]) continue;
        const v = cur[k];
        if (k === "on") {
          const text = {
            button_no: v ? `${heroName} aprieta ${I.noun} «${o.label}»` : `${heroName} suelta ${I.noun} «${o.label}»`,
            button_nc: v ? `${heroName} aprieta ${I.noun} «${o.label}»` : `${heroName} suelta ${I.noun} «${o.label}»`,
            switch: v ? `${heroName} gira ${I.noun} «${o.label}» a 1` : `${heroName} gira ${I.noun} «${o.label}» a 0`,
            emergency: v ? `¡${heroName} golpea ${I.noun} «${o.label}»!` : `${heroName} rearma ${I.noun} «${o.label}»`,
            breaker: v ? `${heroName} sube ${I.noun} «${o.label}»` : `${heroName} baja ${I.noun} «${o.label}»`,
          }[o.type];
          // Los pulsadores sólo cuentan al apretarse; soltarlos es parte del mismo gesto.
          if ((o.type === "button_no" || o.type === "button_nc") && !v) continue;
          out.push({ type: "control", o, on: v, pri: o.type === "emergency" && v ? 9 : 6, text, pose: "press" });
        } else if (k in phrases) {
          const what = phrases[k](o, v);
          if (o.type === "tower" || o.type === "traffic" || o.type === "lamp" || o.type === "buzzer") out.push({ type: "light", o, field: k, on: v, pri: 3, text: `${cap(I.noun)} «${o.label}» ${what}` });
          else out.push({ type: "output", o, field: k, on: v, pri: v ? 5 : 4, text: `${cap(I.noun)} «${o.label}» ${what}` });
        } else if (k === "det" && v) out.push({ type: "sensor", o, pri: 2, text: `${cap(I.noun)} «${o.label}» ve una pieza` });
        else if (k === "hi" && v) out.push({ type: "level", o, pri: 4, text: `${cap(I.noun)} «${o.label}» llegó al nivel alto` });
        else if (k === "lo" && !v) out.push({ type: "level", o, pri: 4, text: `${cap(I.noun)} «${o.label}» bajó del nivel bajo` });
        else if (k === "empty" && v) out.push({ type: "level", o, pri: 4, text: `${cap(I.noun)} «${o.label}» se quedó vacío` });
        else if (k === "top" && v) out.push({ type: "motion", o, pri: 4, text: `${cap(I.noun)} «${o.label}» llegó ${o.type === "garage" ? "hasta arriba" : o.type === "cylinder" ? "al fondo" : o.type === "arm" ? "al destino" : o.type === "elevator" ? "al último piso" : "hasta arriba"}` });
        else if (k === "bottom" && v) out.push({ type: "motion", o, pri: 4, text: `${cap(I.noun)} «${o.label}» llegó ${o.type === "garage" ? "hasta abajo" : o.type === "cylinder" ? "al reposo" : o.type === "arm" ? "al origen" : o.type === "elevator" ? "a la planta baja" : "hasta abajo"}` });
        else if (k === "floor" && v === 1) out.push({ type: "motion", o, pri: 4, text: `${cap(I.noun)} «${o.label}» llegó al piso de en medio` });
        else if (k === "full" && v) out.push({ type: "level", o, pri: 4, text: `${cap(I.noun)} «${o.label}» se llenó` });
        else if (k === "n" && v > old[k]) out.push({ type: "count", o, pri: 1, text: `${cap(I.noun)} «${o.label}» suma ${v}` });
      }
      return out;
    }

    // ── Viñetas ─────────────────────────────────────────────────────────────────────────────────────────────────────────
    const base = { set: world.set, time: world.time };
    function panel(spec) {
      count++;
      const out = { id: `c${++seq}`, t: Math.round(t * 10) / 10, ...base, ...spec };
      lastEmit = t;
      emit(out);
      return out;
    }
    // Un lote de eventos cercanos en el tiempo se cuenta como una sola viñeta: manda el más importante.
    function flush() {
      const batch = pending.sort((a, b) => b.pri - a.pri);
      pending = [];
      if (!batch.length || count >= MAX_PANELS) return;
      const main = batch[0], I = info(main.o);
      const same = batch.filter((e) => e !== main && e.o.id !== main.o.id).slice(0, 2);
      const key = `${main.o.id}:${main.field || main.type}:${main.on}`;
      if (shown.has(key) && t - shown.get(key) < 4) return;
      shown.set(key, t);
      const extra = same.map((e) => e.text.replace(/^¡?/, "").replace(/!$/, "")).map((x) => cap(x));
      const focus = [...new Set([main.o.label, ...same.map((e) => e.o.label)])].slice(0, 3);
      let text = main.text + (extra.length ? `. ${extra.join(". ")}.` : ".");
      // La primera vez que aparece un tipo de equipo, se cuenta cómo se usa en el día a día.
      if (!taught.has(main.o.type) && I.daily) { taught.add(main.o.type); text += ` ${I.daily}`; }
      const isControl = main.type === "control";
      panel({
        kind: isControl ? "uso" : "maquina", title: main.text.replace(/\.$/, "").slice(0, 66), text: text.slice(0, 360),
        focus, tag: focus.slice(0, 2), peligro: undefined, live: true,
        cast: [isControl ? { who: hero, pose: main.pose || "press", mood: main.o.type === "emergency" ? "shock" : "happy", near: main.o.label, side: "left" } : { who: hero, mood: "point", side: "left" }],
        say: isControl ? (main.o.type === "emergency" ? "¡Alto!" : ["¡Dale!", "¡Aquí va!", "¡Va!"][count % 3]) : undefined, cam: isControl ? "close" : "medium",
      });
    }
    function sample() {
      const plant = plantOf();
      for (const o of plant) {
        if (SKIP.has(o.type)) continue;
        const cur = observe(o, host.state(o.id) || {}), old = prev.get(o.id);
        prev.set(o.id, cur);
        if (!old || !started) continue;
        for (const e of diff(o, cur, old)) { if (!pending.length) pendingAt = t; pending.push(e); }
      }
      started = true;
    }

    return {
      get count() { return count; },
      // Un paso de simulación (dt en segundos).
      tick(dt) {
        t += dt; acc += dt;
        if (acc >= SAMPLE) { acc = 0; sample(); }
        if (pending.length && t - pendingAt >= WINDOW && t - lastEmit >= GAP) flush();
        else if (pending.length && t - pendingAt > 6) pending = [];
      },
      // Un grito de El Supervisor: un peligro. Se cuenta de inmediato (los avisos repetidos del mismo equipo se agrupan).
      hazard(e) {
        const id = String(e.id || ""), rawKey = hazardKey(id);
        const key = HAZARD[rawKey] ? rawKey : (/emergencia/i.test(e.text || "") || /emergencia/i.test(id) ? "estop" : /quem/i.test(e.text || "") ? "motor-burned" : /derrame/i.test(e.text || "") ? "spill" : /sec[oa]/i.test(e.text || "") ? "pump-dry" : /atasc/i.test(e.text || "") ? "jam" : rawKey);
        const def = HAZARD[key], o = plantOf().find((x) => x.id === e.target) || plantOf().find((x) => x.label === e.target);
        const dedupe = `${key}:${e.target || ""}`;
        if (shown.has(dedupe) && t - shown.get(dedupe) < 9) return null;
        shown.set(dedupe, t);
        const I = o ? info(o) : { noun: "el equipo" }, label = o?.label || "";
        const kind = def?.kind || GENERIC[e.severity] || "general";
        return panel({
          kind: "peligro", peligro: kind, severity: e.severity || "danger", live: true,
          title: (def ? def.title(I.noun, label) : (e.text || "Algo salió mal").replace(/^¡/, "").replace(/!+$/, "").slice(0, 60)).slice(0, 70),
          text: def ? def.text : "Algo no salió como se esperaba en tu máquina. Revisa qué condición debía impedirlo y por qué no se cumplió.",
          say: (def?.say || e.text || "¡Cuidado!").slice(0, 70), focus: focusOf(o), target: label, tag: focusOf(o),
          cast: [{ who: hero, mood: "shock", side: "left" }, { who: "sup", mood: e.severity === "waste" ? "annoyed" : "angry", side: "right" }], speaker: 1,
          fx: def?.waste || e.severity === "waste" ? ["money"] : undefined,
        });
      },
      // Eventos del guion de El Supervisor (modo «Revisar»): paso, acierto, fallo y resultado final.
      supervisor(e, step) {
        if (e.type === "step" && step) {
          const ref = step.look || (step.act && (step.act.press ?? step.act.release ?? step.act.toggle ?? step.act.toggleOff ?? step.act.hold)) || "";
          const o = plantOf().find((x) => x.label === String(ref).split(".")[0]);
          return panel({ kind: o && CONTROLS.has(o.type) ? "uso" : "maquina", title: `Paso ${e.index + 1}: ${(step.title || "Prueba").slice(0, 44)}`, text: `${step.say}${step.note ? ` ${step.note}` : ""}`.slice(0, 360), focus: focusOf(o), tag: focusOf(o), cast: [{ who: "sup", mood: "point", side: "left", ...(o ? { near: o.label } : {}) }], live: true, cam: "close", step: step.id });
        }
        if (e.type === "ok") return panel({ kind: "meta", title: "¡Eso es!", text: e.text, cast: [{ who: hero, mood: "cheer", pose: "jump" }, { who: "sup", mood: "happy", side: "right" }], speaker: 1, say: String(e.text || "").slice(0, 100), live: true, focus: [], tags: false });
        if (e.type === "fail" && step) {
          const o = plantOf().find((x) => x.id === e.target);
          return panel({ kind: "peligro", peligro: "general", title: "Esto no salió como se esperaba", text: `${step.fail} Esto era lo esperado: ${step.note} Evita: ${step.avoid}`.slice(0, 360), focus: focusOf(o), tag: focusOf(o), target: o?.label, cast: [{ who: "sup", mood: "sad", side: "right" }, { who: hero, mood: "worry", side: "left" }], speaker: 0, say: String(step.fail || "").slice(0, 100), live: true });
        }
        if (e.type === "approved") return panel(e.ok ? { kind: "meta", title: "Revisión aprobada", text: e.text, cast: [{ who: hero, mood: "cheer", pose: "jump" }, { who: "sup", mood: "cheer", side: "right" }], speaker: 1, say: "¡Aprobada!", live: true, focus: [], tags: false } : { kind: "peligro", peligro: "general", title: "Revisión no superada", text: e.text, cast: [{ who: "sup", mood: "sad", side: "right" }], say: "Corrige y repetimos", live: true, focus: [], tags: false });
        return null;
      },
      reset() { prev.clear(); taught.clear(); shown.clear(); t = acc = 0; lastEmit = -99; pending = []; count = 0; started = false; },
    };
  }

  const api = { create, TYPES, HAZARD, CONTROLS };
  root.ComicDirector = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
