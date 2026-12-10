/* El Supervisor · cerebro (sin DOM, sin audio, sin proyecto).
   Lee el estado de la planta y de las señales, sigue un guion de pruebas («aprieta X», «suelta X», «espera…») y grita
   cuando la máquina hace algo indebido: avería, derrame, riesgo de seguridad o desperdicio. Habla SIEMPRE como operador:
   nunca nombra el programa, el Ladder ni sus instrucciones. La interfaz (supervisor-ui.js) y las pruebas consumen sus eventos. */
(function (root) {
  "use strict";

  // ── Voz por defecto de los vigilantes genéricos (humor de taller, sin hablar de programación) ────────────────────────
  const SAY = {
    "motor-burned": ["¡¡SE QUEMÓ EL MOTOR!! ¡Eso cuesta una fortuna!", "¡HUELE A QUEMADO! ¡Ese motor ya no regresa!", "¡El motor se fue al cielo de los motores! ¿Quién lo mandó a trabajar así?"],
    "motor-hot": ["¡Ese motor ya echa humo! ¡Apágalo antes de que se queme!", "¡Está hirviendo! ¡Déjalo descansar!"],
    "motor-shock": ["¡Despacito! Un motor no se invierte de golpe: se estresa."],
    "pump-dry": ["¡Esa bomba trabaja en seco! ¡Sin líquido se quema en segundos!", "¡Sin agua no se bailaaa! ¡Apaga esa bomba!"],
    "pump-burned": ["¡Bomba quemada! Les dije que sin líquido no se enciende.", "¡Ay, mi bomba! ¡Se frió por trabajar en seco!"],
    "pump-deadhead": ["¡La bomba empuja contra una válvula cerrada! ¡Va a reventar algo!"],
    "pump-full": ["¡La bomba sigue trabajando con el tanque lleno! ¡Eso es luz tirada a la basura!"],
    spill: ["¡DERRAME! ¡El tanque se desborda! ¡Eso es dinero en el piso!", "¡Se está tirando el líquido! ¿Quién deja el tanque así?"],
    "drain-empty": ["¡Tienes el desagüe abierto con el tanque vacío! ¡Qué desperdicio de tiempo!"],
    jam: ["¡Se atascó la banda! ¡Todo se amontona!"],
    fall: ["¡Se cayó una caja! ¿Eso es manejo de mercancía?"],
    estop: ["¡Apreté el PARO DE EMERGENCIA y la máquina sigue trabajando! ¡ESO ES PELIGROSÍSIMO!"],
    "elevator-door-moving": ["¡Abriste la puerta con la cabina en marcha! ¡Alguien se cae al hueco!"],
    "elevator-move-door-open": ["¡Mandaste mover la cabina con la puerta abierta! ¡Cierra primero, por favor!"],
    "elevator-door-conflict": ["¡Abrir y cerrar la puerta a la vez! ¡El motor de la puerta no entiende!"],
    opposed: ["¡Dos órdenes contrarias a la vez! ¡Eso no se hace!"],
    "mixer-dry": ["¡Esas paletas giran en el aire! ¡Primero ponle líquido!"],
    "end-push": ["¡Sigue empujando contra el tope! ¡Eso gasta aire y desgasta la pieza!"],
  };
  const PRAISE = ["¡Así se hace!", "¡Justo lo que pedí!", "¡Muy bien!", "¡Eso es trabajar!"];
  const MOOD_BY_SEVERITY = { danger: "angry", waste: "annoyed", warn: "worry" };
  const COOLDOWN = 7;
  const FLOOR_Y = 700;
  const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

  // ── Condiciones declarativas (también las usan los guiones y las reglas de cada práctica) ─────────────────────────────
  function compare(op, a, b) {
    switch (op) {
      case ">=": return a >= b;
      case "<=": return a <= b;
      case ">": return a > b;
      case "<": return a < b;
      case "!=": return a !== b;
      case "between": return a >= b[0] && a <= b[1];
      default: return a === b;
    }
  }

  // `options.mode`: «review» (guion de pruebas estricto) o «watch» (sólo vigila peligros y desperdicios, sin exigir pasos).
  function create(spec = {}, host = {}, options = {}) {
    let mode = options.mode === "watch" ? "watch" : "review";
    let fault = false, errorStreak = 0, lastError = "";
    const steps = spec.steps || [], rules = spec.rules || [];
    // Fases del guion (grupos de pasos con el mismo `phase`): sólo para presentar el avance con claridad.
    const phaseNames = [];
    for (const st of steps) { const name = st.phase || "Revisión"; if (!phaseNames.includes(name)) phaseNames.push(name); }
    const disabled = new Set(spec.mute || []);
    const say = { ...SAY, ...(spec.say || {}) };
    const incidents = { danger: 0, waste: 0, warn: 0 };
    let time = 0, stepIndex = 0, phase = "intro", stepStart = 0, observeStart = 0, holdOk = 0, lastNag = 0, praise = 0;
    let tracker = null, approved = false, failed = false;
    const fired = new Map(), armed = new Map(), since = new Map(), emergencyTime = new Map(), pushTime = new Map();
    let line = { text: spec.intro || "", mood: "idle" }, target = null;

    // ── Lectura de la planta ──────────────────────────────────────────────────────────────────────────────────────────
    const plant = () => (host.plant ? host.plant() : []);
    const state = (o) => host.state(o.id) || {};
    const read = (a) => Boolean(a && host.read(a));
    const find = (ref) => {
      if (!ref) return null;
      const [label, field] = String(ref).split(".");
      return plant().find((o) => o.label === label || (!field && o.address === label)) || null;
    };
    const addressOf = (ref) => {
      if (/^%[IQM]\d+\.\d$|^[TC]\d/.test(ref)) return ref;
      const [, field] = String(ref).split("."), o = find(ref);
      return o ? (field ? o[field] : o.address) : "";
    };
    const sig = (ref) => read(addressOf(ref));
    function val(ref, key) {
      const o = find(ref);
      if (!o) return undefined;
      const s = state(o);
      switch (key) {
        case "pct": return o.capacity ? ((s.volume || 0) / o.capacity) * 100 : 0;
        case "stored": return s.stored?.length ?? s.stored ?? 0;
        case "full": return (s.stored?.length || 0) >= (o.slots || 1);
        case "family": return s.reading ?? "none";
        default: return s[key];
      }
    }
    function test(c) {
      if (!c) return true;
      if (c.all) return c.all.every(test);
      if (c.any) return c.any.some(test);
      if (c.not) return !test(c.not);
      if (c.sig !== undefined) return c.is === undefined ? sig(c.sig) : sig(c.sig) === c.is;
      if (c.holds) {
        const holder = find(c.holds.ref);
        return Boolean(holder) && plant().some((o) => o.type === "cargo" && state(o).holder === holder.id && !state(o).transit && (!c.holds.color || o.color === c.holds.color) && (!c.holds.notColor || o.color !== c.holds.notColor));
      }
      if (c.obj !== undefined) {
        const v = val(c.obj, c.key);
        return v !== undefined && compare(c.op || "==", v, c.value);
      }
      return false;
    }

    // ── Estado «operado» de un mando según su tipo físico ─────────────────────────────────────────────────────────────
    const NC = new Set(["button_nc", "emergency"]), LATCH = new Set(["switch", "breaker", "emergency"]);
    function operated(ref) {
      const o = find(ref), a = addressOf(ref);
      if (!a) return false;
      const v = read(a);
      if (o && NC.has(o.type) && !String(ref).includes(".")) return !v;
      return v;
    }
    // Las llamadas de elevador quedan registradas (la luz del botón sigue encendida hasta atenderse): un toque basta.
    const isLatching = (ref) => LATCH.has(find(ref)?.type || "") || /\.(call|car)\dAddress$/.test(String(ref));
    // Seguimiento de un acto del alumno: devuelve true cuando se completó.
    const ACT_KEYS = ["press", "release", "toggle", "toggleOff", "hold"];
    const refOf = (act) => {
      if (!act) return null;
      if (act.all) return refOf(act.all[0]);
      const k = ACT_KEYS.find((x) => act[x] !== undefined);
      return k ? act[k] : null;
    };
    function makeTracker(act) {
      if (!act || act.none) return () => true;
      if (act.all) {
        // Cada acto parcial queda cumplido en cuanto se logra (mantener A y luego pulsar B no obliga a seguir manteniendo A).
        // Los actos sobre el MISMO mando van en orden (girar A a 1, luego regresarlo a 0, luego otra vez a 1…): cada uno espera al anterior.
        const subs = act.all.map((a) => ({ track: makeTracker(a), ref: refOf(a) })), done = subs.map(() => false);
        return () => {
          subs.forEach((s, i) => {
            if (done[i]) return;
            for (let k = i - 1; k >= 0; k--) if (subs[k].ref !== null && subs[k].ref === s.ref) { if (!done[k]) return; break; }
            if (s.track()) done[i] = true;
          });
          return done.every(Boolean);
        };
      }
      if (act.wait !== undefined) { const end = time + act.wait; return () => time >= end; }
      const ref = act.press ?? act.release ?? act.toggle ?? act.toggleOff ?? act.hold;
      let stage = 0, since0 = null, heldEnough = false;
      return () => {
        if (act.press !== undefined) {
          if (!stage && operated(ref)) stage = 1;
          if (stage === 1 && (isLatching(ref) || !operated(ref))) return true;
          return false;
        }
        if (act.hold !== undefined) {
          if (operated(ref)) { since0 ??= time; heldEnough ||= time - since0 >= (act.s || 2) - .06; return !act.releaseAfter && heldEnough; }
          const complete=heldEnough&&act.releaseAfter;since0=null;heldEnough=false;return complete;
        }
        if (act.toggle !== undefined) return operated(ref);
        if (act.toggleOff !== undefined || act.release !== undefined) return !operated(ref);
        return true;
      };
    }

    // ── Eventos ───────────────────────────────────────────────────────────────────────────────────────────────────────
    const events = [], journal = [];
    // Registro compacto de la revisión (pasos, aciertos, fallos y sustos con su tiempo): la huella lo guarda como evidencia.
    const LOGGED = new Set(["step", "ok", "fail", "shout", "approved"]);
    const emit = (e) => {
      events.push({ at: time, ...e });
      if (LOGGED.has(e.type) && journal.length < 200) journal.push({ t: Math.round(time * 10) / 10, e: e.type, id: e.id || null, ...(e.type === "shout" ? { s: e.severity } : {}), ...(e.type === "approved" ? { ok: Boolean(e.ok) } : {}) });
      return e;
    };
    const pick = (list, n) => list[n % list.length];
    function shout(id, text, severity, mood, targetId) {
      incidents[severity] = (incidents[severity] || 0) + 1;
      line = { text, mood: mood || MOOD_BY_SEVERITY[severity] };
      emit({ type: "shout", id, text, severity, mood: line.mood, target: targetId || null });
    }
    // Un vigilante dispara al cumplirse su condición (borde de subida) y no repite antes del tiempo de espera.
    function watch(key, active, make, hold = 0) {
      if (disabled.has(key.split(":")[0]) || disabled.has(key)) return;
      if (!active) { armed.set(key, true); since.delete(key); return; }
      if (!since.has(key)) since.set(key, time);
      if (time - since.get(key) < hold || armed.get(key) === false) return;
      if (time - (fired.get(key) ?? -Infinity) < COOLDOWN) return;
      armed.set(key, false);
      fired.set(key, time);
      const out = make(fired.size);
      shout(key, out.text, out.severity, out.mood, out.target);
    }

    // Depósito donde termina la tubería de una bomba (o null).
    function chainTank(from, objs) {
      let cursor = from;
      for (let n = 0; n < 12 && cursor?.targetId; n++) {
        cursor = objs.find((x) => x.id === cursor.targetId);
        if (cursor?.type === "tank") return cursor;
      }
      return null;
    }

    // ── Vigilantes genéricos: se activan según los equipos que hay en la escena ───────────────────────────────────────
    const ACTUATORS = ["motor", "pump", "conveyor", "cylinder", "elevator", "garage", "pallet_lift", "arm", "mixer"];
    function generic(dt) {
      const objs = plant();
      for (const o of objs) {
        const s = state(o);
        const text = (id, n = 0) => pick(say[id], incidents.danger + incidents.waste + incidents.warn + n);
        const nm = `${o.label}`;
        if (o.type === "motor") {
          watch(`motor-burned:${o.id}`, Boolean(s.burned), () => ({ text: text("motor-burned"), severity: "danger", mood: "rage", target: o.id }));
          watch(`motor-hot:${o.id}`, Boolean(s.overheated && !s.burned), () => ({ text: text("motor-hot"), severity: "warn", target: o.id }), 0.6);
          watch(`motor-shock:${o.id}`, Boolean(s.reverseShock), () => ({ text: text("motor-shock"), severity: "warn", target: o.id }));
        }
        if (o.type === "pump") {
          watch(`pump-dry:${o.id}`, Boolean(s.runningDry && !s.burned), () => ({ text: text("pump-dry"), severity: "danger", mood: "shock", target: o.id }), 0.5);
          watch(`pump-burned:${o.id}`, Boolean(s.burned), () => ({ text: text("pump-burned"), severity: "danger", mood: "rage", target: o.id }));
          const hot = s.active && !s.burned && !s.runningDry && s.flow <= 0 && s.temperature > 60;
          watch(`pump-deadhead:${o.id}`, Boolean(hot), () => ({ text: text("pump-deadhead"), severity: "danger", mood: "shock", target: o.id }), 0.5);
          const dest = chainTank(o, objs);
          const full = dest && state(dest).volume >= dest.capacity * 0.995 && !dest.overflow;
          watch(`pump-full:${o.id}`, Boolean(s.active && !s.burned && full), () => ({ text: text("pump-full"), severity: "waste", mood: "annoyed", target: o.id }), 1.5);
        }
        if (o.type === "tank") {
          watch(`spill:${o.id}`, (s.spillRate || 0) > 0, () => ({ text: text("spill"), severity: "danger", mood: "rage", target: o.id }));
          watch(`drain-empty:${o.id}`, Boolean(s.draining && (s.volume || 0) <= 0.01), () => ({ text: text("drain-empty"), severity: "waste", target: o.id }), 2);
        }
        if (o.type === "conveyor") watch(`jam:${o.id}`, Boolean(s.jammed), () => ({ text: text("jam"), severity: "warn", mood: "shock", target: o.id }), 1);
        if (o.type === "mixer") watch(`mixer-dry:${o.id}`, Boolean(s.active && s.dry), () => ({ text: text("mixer-dry"), severity: "waste", target: o.id }), 1);
        if (o.type === "elevator") {
          const map = { "door-moving": "elevator-door-moving", "move-door-open": "elevator-move-door-open", "door-conflict": "elevator-door-conflict" };
          for (const [code, id] of Object.entries(map)) watch(`${id}:${o.id}`, s.hazard === code, () => ({ text: text(id), severity: "danger", mood: code === "door-moving" ? "rage" : "angry", target: o.id }));
        }
        if (["cylinder", "garage", "pallet_lift", "arm", "elevator"].includes(o.type))
          watch(`opposed:${o.id}`, s.fault === "Órdenes opuestas simultáneas", () => ({ text: text("opposed"), severity: "danger", target: o.id }));
        if (o.type === "cargo") {
          const lost = !s.removed && !s.beltId && !s.holder && !s.transit && (s.y || 0) + (o.height || 0) >= (host.floorY ?? FLOOR_Y) - 40;
          watch(`fall:${o.id}`, Boolean(lost), () => ({ text: text("fall"), severity: "waste", mood: "sad", target: o.id }), 0.4);
        }
        // Empujar contra el tope con la orden todavía activa desperdicia aire y energía.
        if (["cylinder", "garage", "pallet_lift", "arm"].includes(o.type) && o.address) {
          const atEnd = (read(o.address) && s.position >= 0.995) || (o.reverseAddress && read(o.reverseAddress) && s.position <= 0.005);
          const k = `end-push:${o.id}`;
          pushTime.set(k, atEnd ? (pushTime.get(k) || 0) + dt : 0);
          watch(k, pushTime.get(k) > 4, () => ({ text: text("end-push"), severity: "waste", target: o.id }));
        }
      }
      // Paro de emergencia presionado y algún equipo sigue trabajando.
      const stop = objs.find((o) => o.type === "emergency" && state(o).latched);
      const working = stop && objs.filter((o) => ACTUATORS.includes(o.type) && (state(o).active || state(o).carMoving) && !state(o).burned);
      const key = "estop";
      emergencyTime.set(key, working?.length ? (emergencyTime.get(key) || 0) + dt : 0);
      watch(key, emergencyTime.get(key) > 1.2, () => ({ text: pick(say.estop, incidents.danger), severity: "danger", mood: "rage", target: working?.[0]?.id }));
    }

    // ── Reglas propias de la práctica ─────────────────────────────────────────────────────────────────────────────────
    function custom() {
      for (const r of rules) {
        watch(`rule:${r.id}`, test(r.when), (n) => ({ text: Array.isArray(r.say) ? pick(r.say, n) : r.say, severity: r.severity || "warn", mood: r.mood, target: find(r.target)?.id }), r.for || 0);
      }
    }

    // ── Guion de pruebas ──────────────────────────────────────────────────────────────────────────────────────────────
    function begin(i) {
      stepIndex = i;
      const st = steps[i];
      if (!st) return finish();
      phase = "instruct";
      stepStart = lastNag = time;
      tracker = makeTracker(st.act);
      target = find(st.look || refOf(st.act))?.id || null;
      line = { text: st.say, mood: "point" };
      emit({ type: "step", index: i, total: steps.length, id: st.id, text: st.say, mood: "point", target });
      if (!st.act || st.act.none) enterObserve();
    }
    function enterObserve() {
      phase = "observe";
      observeStart = time;
      holdOk = 0;
    }
    function finish() {
      phase = "done";
      approved = !failed;
      target = null;
      const bad = incidents.danger;
      const text = approved
        ? bad
          ? `Prueba terminada, pero hubo ${bad} susto${bad > 1 ? "s" : ""} de seguridad. La máquina funciona; repórtame cuando no grite.`
          : incidents.waste || incidents.warn
            ? "Prueba superada. Funciona, pero vi desperdicio y descuidos: afínalo."
            : "¡Prueba superada! Máquina limpia, segura y sin desperdicios. ¡Aplausos!"
        : "La prueba no se completó. Corrige la máquina y repite desde el principio.";
      line = { text, mood: approved && !bad ? "cheer" : approved ? "happy" : "sad" };
      emit({ type: "approved", ok: approved, incidents: { ...incidents }, text, mood: line.mood });
    }
    function script(dt) {
      if (phase === "intro") {
        emit({ type: "intro", text: spec.intro || "", mood: "idle" });
        begin(0);
        return;
      }
      const st = steps[stepIndex];
      if (!st || phase === "done" || phase === "failed") return;
      if (phase === "instruct") {
        if (tracker()) {
          enterObserve();
        } else if (time - lastNag > 25 && st.act?.wait === undefined) {
          lastNag = time;
          line = { text: st.nag || `¿Hola? Sigo esperando: ${st.say}`, mood: "impatient" };
          emit({ type: "nag", text: line.text, mood: "impatient", target });
        }
      }
      if (phase === "observe") {
        const waitFor = st.within ?? 4;
        const lose = () => {
          failed = true;
          phase = "failed";
          line = { text: st.fail || "Eso no es lo que pedí.", mood: "sad" };
          emit({ type: "fail", id: st.id, text: line.text, mood: "sad", target });
          emit({ type: "approved", ok: false, incidents: { ...incidents }, text: line.text, mood: "sad" });
        };
        // `keep`: lo que no debe romperse desde que termina el acto (un arranque aunque dure un instante cuenta como falla).
        if (st.keep && time - observeStart > 0.03 && !test(st.keep)) return lose();
        if (!st.expect || test(st.expect)) holdOk += dt; else holdOk = 0;
        if (holdOk >= (st.settle ?? 0.25)) {
          line = { text: st.ok || pick(PRAISE, praise++), mood: "happy" };
          emit({ type: "ok", id: st.id, text: line.text, mood: "happy" });
          begin(stepIndex + 1);
        } else if (time - observeStart > waitFor) lose();
      }
    }

    return {
      // Un paso de simulación (dt en segundos). Devuelve los eventos ocurridos.
      tick(dt) {
        events.length = 0;
        if (fault) return [];
        time += dt;
        // Un error inesperado del guion o de un vigilante nunca debe detener la simulación: tras varios ciclos seguidos fallando, El Supervisor se aparta.
        try {
          generic(dt);
          custom();
          if (mode === "review") script(dt);
          errorStreak = 0;
        } catch (e) {
          lastError = String(e?.message || e);
          if (++errorStreak >= 5) { fault = true; emit({ type: "fault", text: "El Supervisor tuvo un problema y se apartó. La simulación sigue; puedes volver a activarlo.", error: lastError }); }
        }
        return events.slice();
      },
      setMode(next) { mode = next === "watch" ? "watch" : "review"; this.reset(); },
      reset() {
        fault = false; errorStreak = 0; lastError = "";
        time = 0; stepIndex = 0; phase = "intro"; approved = false; failed = false; praise = 0; holdOk = 0; journal.length = 0;
        fired.clear(); armed.clear(); since.clear(); emergencyTime.clear(); pushTime.clear();
        incidents.danger = incidents.waste = incidents.warn = 0;
        line = { text: spec.intro || "", mood: "idle" };
        target = null;
        tracker = null;
      },
      view: () => {
        const step = steps[stepIndex] || null, name = step?.phase || (phase === "done" ? phaseNames.at(-1) : phaseNames[0]);
        return {
          phase: mode === "watch" ? "watch" : phase, mode, fault, error: lastError, index: stepIndex, total: steps.length, line, target, incidents: { ...incidents }, approved, failed, step,
          phaseName: name || "", phaseIndex: Math.max(0, phaseNames.indexOf(name)), phaseTotal: phaseNames.length, hint: step?.hint || "", time, log: journal.slice(),
        };
      },
      incidents,
      find, sig, val, test,
    };
  }

  // Ejecuta un acto como lo haría el alumno con el ratón (pruebas y grabación de demostraciones): devuelve true si actuó.
  function perform(model, plant, act) {
    if (!act || act.none || act.wait !== undefined) return true;
    const ref = act.press ?? act.release ?? act.toggle ?? act.toggleOff ?? act.hold;
    const [label, field] = String(ref).split(".");
    const o = plant.find((p) => p.label === label || (!field && p.address === label));
    if (!o) throw new Error(`Supervisor: no existe el mando «${ref}»`);
    if (field) {
      const m = /^(call|car)(\d)Address$/.exec(field);
      if (!m) throw new Error(`Supervisor: campo no operable «${ref}»`);
      model.interact(o.id, m[1] === "call" ? "hall_call" : "car_call", Number(m[2]));
      return true;
    }
    const s = model.state(o.id);
    if (["switch", "breaker", "emergency"].includes(o.type)) {
      const on = o.type === "emergency" ? Boolean(s.latched) : Boolean(s.latched);
      const want = act.release !== undefined || act.toggleOff !== undefined ? false : true;
      if (o.type === "breaker") { if (on !== want) model.interact(o.id, "toggle"); }
      else if (on !== want) model.interact(o.id, "toggle");
      return true;
    }
    if (act.release !== undefined) model.interact(o.id, "release");
    else model.interact(o.id, "press");
    return true;
  }
  // Los mandos momentáneos se sueltan solos tras un acto «press» (el alumno suelta el botón).
  function releaseAfter(model, plant, act) {
    if (act?.press === undefined) return;
    const o = plant.find((p) => p.label === String(act.press).split(".")[0] || p.address === act.press);
    if (o && ["button_no", "button_nc", "game_pad", "game_cell"].includes(o.type)) model.interact(o.id, "release");
  }

  const api = { create, perform, releaseAfter, SAY };
  root.Supervisor = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
