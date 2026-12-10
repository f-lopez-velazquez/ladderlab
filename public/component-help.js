/* Ayuda «i» 5.9 · cada componente y cada instrucción tiene una lección propia: escena aislada con los motores reales, un mini Ladder
   (si hace falta), una línea de tiempo con subtítulos que explican lo que ocurre y, en Ladder, diagrama vivo y señales.
   Las lecciones viven en component-lessons.js. Aquí no se toca el proyecto, ni el audio, ni la placa. */
(function (root) {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const P = () => root.LadderPlant;
  const LINK_KEYS = ['sourceId', 'targetId', 'destinationId', 'alternateId', 'beltId'];
  const ACTS = ['press', 'release', 'toggle', 'toggleOff', 'hold'];
  const lessonOf = (kind, type) => root.ComponentLessons?.[kind]?.[type] || null;

  // ── Programa mínimo de la lección → peldaños con conexiones (misma semántica que la app) ─────────────────────────────
  function compile(program = []) {
    return program.map((r, n) => {
      const rung = { id: 'help' + n, elementos: [], ramaParalela: [], connections: [] };
      const terms = r.terms?.length ? r.terms : [['%M15.7']];
      const q = { id: rung.id + 'q', tipo: r.type || 'bobina', direccion: r.out, presetMs: r.ms ?? 1000, presetCount: r.pv ?? 3, resetAddress: r.reset || '', tag: r.out, x: 900, y: 0 };
      terms.forEach((term, j) => {
        let prev = 'L';
        term.forEach((token, i) => {
          const e = { id: `${rung.id}b${j}n${i}`, tipo: token[0] === '!' ? 'contacto_nc' : 'contacto_no', direccion: token.replace(/^!/, ''), tag: token, x: 80 + i * 110, y: j * 85 };
          rung.elementos.push(e);
          rung.connections.push({ from: prev, to: e.id });
          prev = e.id;
        });
        rung.connections.push({ from: prev, to: q.id });
      });
      rung.elementos.push(q);
      rung.connections.push({ from: q.id, to: 'R' });
      return rung;
    });
  }

  // ── Escena: objetos con identificadores propios, enlaces y acoples por puerto ───────────────────────────────────────
  function buildScene(lesson) {
    const L = P(), ids = new Map(), objects = [];
    for (const spec of lesson.scene || []) {
      const { id, type, w, h, ...props } = spec;
      const def = L.CATALOG[type];
      const o = L.create(type, { width: w ?? def.w, height: h ?? def.h, ...props });
      ids.set(id, o);
      objects.push(o);
    }
    for (const o of objects) for (const key of LINK_KEYS) if (typeof o[key] === 'string' && ids.has(o[key])) o[key] = ids.get(o[key]).id;
    for (const [moveId, port, toId, toPort, at] of lesson.dock || []) {
      const a = ids.get(toId), b = ids.get(moveId);
      if (!a || !b) throw new Error(`Lección: acople con objeto inexistente ${moveId}/${toId}`);
      const rule = L.ruleFor(a, toPort, b, port) || L.ruleFor(b, port, a, toPort);
      if (!rule) throw new Error(`Lección: ${moveId}[${port}] no acopla con ${toId}[${toPort}]`);
      // `at` (0 = fondo … 1 = tope) elige la altura sobre una pared corrediza, como al arrastrar el detector en el editor.
      const def = L.portDef(a, toPort);
      const point = typeof at === 'number' && def?.slide === 'y'
        ? L.toWorld(a, def.x, def.max - Math.max(0, Math.min(1, at)) * (def.max - def.min))
        : L.dockPort(a, toPort);
      const pose = L.dockPose(b, port, point, L.portDir(a, toPort));
      Object.assign(b, { x: pose.x, y: pose.y, rotation: pose.rotation });
      const forward = L.ruleFor(a, toPort, b, port), [owner, other] = forward ? [a, b] : [b, a];
      if (rule.key) (rule.owner === 'to' ? other : owner)[rule.key] = rule.owner === 'to' ? owner.id : other.id;
    }
    for (const o of objects) if (o.type === 'cargo' && o.beltId) L.attach(o, objects.find((x) => x.id === o.beltId));
    return { objects, ids };
  }

  // Ejecuta una acción de la lección sobre su mando (los mandos momentáneos se sueltan solos tras `press`).
  function act(runner, spec) {
    const key = ACTS.find((k) => spec[k] !== undefined);
    if (!key) return;
    const o = runner.ids.get(spec[key]);
    if (!o) throw new Error(`Lección: no existe el mando ${spec[key]}`);
    const s = runner.model.state(o.id);
    if (['switch', 'breaker', 'emergency'].includes(o.type)) {
      const want = key === 'toggleOff' || key === 'release' ? false : true;
      if (Boolean(s.latched) !== want) runner.model.interact(o.id, 'toggle');
    } else if (o.type === 'elevator' && /^(call|car)\d$/.test(spec.field || '')) {
      runner.model.interact(o.id, spec.field.startsWith('call') ? 'hall_call' : 'car_call', Number(spec.field.slice(-1)));
    } else {
      runner.model.interact(o.id, key === 'release' ? 'release' : 'press');
      if (key === 'press') runner.releaseAt.push({ at: runner.time + 0.25, id: o.id });
      if (key === 'hold') runner.releaseAt.push({ at: runner.time + (spec.s || 2), id: o.id });
    }
  }

  const cmp = (op, a, b) => ({ '>=': a >= b, '<=': a <= b, '>': a > b, '<': a < b, '!=': a !== b }[op] ?? a === b);
  function readKey(runner, ref, key) {
    const o = runner.ids.get(ref);
    if (!o) return undefined;
    const s = runner.model.state(o.id);
    if (key === 'pct') return (s.volume / o.capacity) * 100;
    if (key === 'stored') return s.stored?.length ?? 0;
    if (key === 'family') return s.reading;
    return s[key];
  }

  // Ejecutor de una lección: avanza motores reales a pasos de 20 ms. Sirve a la interfaz y a las pruebas.
  function createRunner(lesson, kind) {
    const L = P(), { objects, ids } = buildScene(lesson);
    const model = new L.PlantEngine(objects, { silent: true });
    const plc = new root.LadderEngine();
    plc.detener();
    plc.rungs = compile(lesson.program);
    plc.tablaMapeo = {};
    for (const o of model.objects) for (const key of Object.keys(o)) if (/Address$/.test(key) && /^%[IQM]/.test(o[key] || '')) plc.tablaMapeo[o[key]] ||= { nombre: o[key], pin: null, tipo: o[key].startsWith('%I') ? 'DI' : 'DO' };
    for (const r of plc.rungs) for (const e of r.elementos) if (/^%[IQM]/.test(e.direccion || '')) plc.tablaMapeo[e.direccion] ||= { nombre: e.direccion, pin: null, tipo: e.direccion.startsWith('%I') ? 'DI' : 'DO' };
    const runner = {
      lesson, kind, model, plc, ids, objects: model.objects, time: 0, next: 0, releaseAt: [], history: [], faults: [], failedChecks: [], done: new Set(),
      reset() {
        runner.time = 0; runner.next = 0; runner.releaseAt = []; runner.history = []; runner.done = new Set(); runner.faults = [];
        model.reset();
        // Depósitos con capas iniciales (`layers: [['blue', 40], ['yellow', 40]]` en litros, de abajo hacia arriba).
        for (const o of model.objects) if (o.type === 'tank' && Array.isArray(o.layers)) {
          const s = model.state(o.id);
          s.volume = 0; s.layers = []; s.mix = 1;
          for (const [fluid, liters] of o.layers) L.addLiquid(s, { [fluid]: liters }, 'water');
        }
        plc.inicializarMemoria();
        runner.step(0);
      },
      step(dt) {
        const tl = lesson.timeline || [];
        runner.time += dt;
        while (runner.next < tl.length && tl[runner.next].at <= runner.time + 1e-9) {
          const cue = tl[runner.next++];
          if (cue.act) act(runner, cue.act);
          for (const a of cue.acts || []) act(runner, a);
        }
        for (const job of runner.releaseAt.filter((j) => j.at <= runner.time)) {
          model.interact(job.id, 'release');
          runner.releaseAt = runner.releaseAt.filter((j) => j !== job);
        }
        for (const [a, v] of Object.entries(model.inputs())) plc.forzarEntrada(a, v);
        plc.ejecutarCiclo(Math.round(runner.time * 1000));
        model.tick(dt, (a) => plc.leerValor(a));
        for (const o of model.objects) {
          const s = model.state(o.id);
          if ((s?.burned || s?.fault) && !lesson.allowFault && !runner.faults.includes(o.label)) runner.faults.push(o.label);
        }
        const watched = lesson.watch || [];
        if (watched.length && Math.round(runner.time * 50) % 5 === 0) runner.history.push([runner.time, ...watched.map((w) => (plc.leerValor(w.address) ? 1 : 0))]);
        for (const [i, c] of (lesson.checks || []).entries()) {
          if (runner.done.has(i) || runner.time < c.at) continue;
          runner.done.add(i);
          const v = c.sig ? plc.leerValor(c.sig) : readKey(runner, c.obj, c.key);
          if (!cmp(c.op || '==', v, c.value)) runner.failedChecks.push({ ...c, got: v });
        }
      },
      read: (a) => plc.leerValor(a),
    };
    runner.reset();
    return runner;
  }

  // Ejecuta la lección completa sin interfaz y devuelve lo que una prueba necesita comprobar.
  function simulate(lesson, kind = 'plant') {
    const runner = createRunner(lesson, kind);
    for (let t = 0; t < lesson.duration + 1e-9; t += 0.02) runner.step(0.02);
    return runner;
  }

  // ── Interfaz ────────────────────────────────────────────────────────────────────────────────────────────────────────
  let cleanup = () => {};
  function rungView(runner) {
    const G = root.LadderGeometry, program = runner.lesson.program || [];
    const rows = program.map((r) => {
      const terms = r.terms?.length ? r.terms : [['']];
      const sym = (tipo, addr, neg) => `<span class="rv-el" data-addr="${esc(addr)}" data-kind="${tipo}"><small>${esc(addr)}</small>${G?.symbolSvg?.(tipo) || ''}</span>`;
      const branches = terms.map((term) => `<div class="rv-branch">${term.filter(Boolean).map((t) => sym(t[0] === '!' ? 'contacto_nc' : 'contacto_no', t.replace(/^!/, ''))).join('<i class="rv-wire"></i>')}</div>`).join('');
      return `<div class="rv-rung"><span class="rv-rail"></span><div class="rv-branches">${branches}</div><i class="rv-wire rv-long"></i>${sym(r.type || 'bobina', r.out)}<span class="rv-rail r"></span></div>`;
    });
    return rows.join('');
  }
  function mount(guide, type, kind) {
    cleanup();
    const lesson = lessonOf(kind, type);
    const host = document.createElement('div');
    host.className = 'component-scene-help';
    guide.querySelectorAll('.component-scene-help').forEach((n) => n.remove());
    const anchor = guide.querySelector('.behavior-demo');
    anchor ? guide.insertBefore(host, anchor) : guide.append(host);
    guide.querySelectorAll('.library-guide-description,.behavior-demo').forEach((n) => n.remove());
    const shadow = host.attachShadow({ mode: 'open' }), base = new URL('.', document.currentScript?.src || new URL('component-help.js', document.baseURI));
    if (!lesson) { shadow.innerHTML = '<p style="padding:10px">Esta ayuda aún no tiene lección.</p>'; cleanup = () => host.remove(); return; }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const styles = ['tokens.css', 'plant-editor.css', 'studio.css', 'industrial.css', 'io-games.css', 'arcade.css', 'engineering.css', 'machines.css', 'plant-art.css', 'skin.css'];
    const cues = (lesson.timeline || []).filter((c) => c.say);
    shadow.innerHTML = (root.LadderArt?.defs?.() || '') + styles.map((s) => `<link rel="stylesheet" href="${new URL(s + '?v=7.22.0', base)}">`).join('') + `<style>
      :host{display:block;color:var(--n-800);font:var(--fs-sm)/1.45 var(--font-ui);margin:8px 0}*{box-sizing:border-box}
      .viewport{width:100%;aspect-ratio:600/312;position:relative;overflow:hidden;background:var(--n-100);border:1px solid var(--n-300);border-radius:var(--r-sm)}
      #plant-stage{position:absolute;width:600px;height:270px;transform-origin:0 0;background:none}#plant-stage .scene-object{pointer-events:none}
      .scene-object .object-caption{font:var(--fs-xs) var(--font-ui);color:var(--n-700);top:-21px}.dock-port{display:none!important}.object-signal,.object-rotate-handle,.quick-rotate-btn,.object-resize{display:none!important}
      .focus{outline:3px solid var(--accent-500);outline-offset:6px;border-radius:8px;animation:hf 1s ease-in-out infinite}@keyframes hf{50%{outline-offset:10px}}
      .say{display:flex;gap:8px;align-items:flex-start;margin:8px 0 6px;padding:8px 10px;border:1px solid var(--accent-200);border-radius:var(--r-sm);background:var(--accent-50);min-height:58px}
      .say b{flex:none;padding:2px 7px;border-radius:999px;background:var(--accent-600);color:var(--n-0);font:700 var(--fs-2xs)/1.4 var(--font-mono)}.say p{margin:0;font-weight:600}
      .controls{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.controls button{min-height:30px;padding:4px 9px;border:1px solid var(--accent-on-dark);background:var(--n-0);color:var(--n-700);border-radius:var(--r-sm);font:var(--fs-sm) var(--font-ui);cursor:pointer}
      .controls button:disabled{opacity:.4;cursor:default}.controls input{flex:1;min-width:90px}.time{font:var(--fs-2xs) var(--font-mono);color:var(--n-600)}
      h4{margin:10px 0 3px;font:700 var(--fs-xs)/1.2 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--accent-700)}ul{margin:0;padding-left:18px}li{margin:2px 0}p.what{margin:0}
      .warn li::marker{color:var(--warn-ink)}
      .rv{margin:8px 0 2px;padding:6px 8px;border:1px solid var(--n-300);border-radius:var(--r-sm);background:var(--n-0);overflow:auto}
      .rv-rung{display:flex;align-items:center;gap:0;min-width:max-content;position:relative}.rv-rail{width:3px;align-self:stretch;background:var(--n-700);border-radius:2px}
      .rv-branches{display:flex;flex-direction:column;gap:2px;border-left:2px solid var(--n-500);border-right:2px solid var(--n-500);padding:2px 0}.rv-branch{display:flex;align-items:center}
      .rv-wire{display:inline-block;width:14px;height:2px;background:var(--n-500)}.rv-long{width:26px}
      .rv-el{display:inline-flex;flex-direction:column;align-items:center;width:62px;color:var(--n-500);transition:color .15s}.rv-el small{font:var(--fs-2xs) var(--font-mono);color:var(--n-600);max-width:62px;overflow:hidden;text-overflow:ellipsis}.rv-el .ladder-sym{width:56px;height:40px;stroke:currentColor}
      .rv-el.on{color:var(--ok)}.rv-el.on small{color:var(--ok-ink);font-weight:700}
      .wave{display:grid;grid-template-columns:78px 1fr;gap:6px;align-items:center;margin:2px 0;font:var(--fs-2xs) var(--font-mono)}.wave svg{width:100%;height:22px;background:var(--n-50);border:1px solid var(--n-200);border-radius:3px}.wave polyline{fill:none;stroke:var(--accent-500);stroke-width:1.6;vector-effect:non-scaling-stroke}
      @media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
    </style>
    <div class="viewport"><div id="plant-stage" aria-hidden="true" inert></div></div>
    <div class="say" role="status" aria-live="polite"><b class="stepno">1/${cues.length || 1}</b><p class="saytext"></p></div>
    <div class="controls"><button data-a="prev" type="button">Anterior</button><button data-a="play" type="button">Pausar</button><button data-a="next" type="button">Siguiente</button><button data-a="reset" type="button">Reiniciar</button><input type="range" min="0" max="${Math.round(lesson.duration * 50)}" value="0" aria-label="Avance de la demostración"><span class="time"></span></div>
    ${kind === 'ladder' ? `<div class="rv" aria-label="Diagrama del ejemplo">${rungView({ lesson })}</div><div class="waves"></div>` : ''}
    <h4>Qué es</h4><p class="what">${esc(lesson.what)}</p>
    <h4>Cómo se usa</h4><ul>${(lesson.how || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    ${(lesson.warn || []).length ? `<h4>Cuidado</h4><ul class="warn">${lesson.warn.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
    const q = (s) => shadow.querySelector(s), stage = q('#plant-stage'), viewport = q('.viewport');
    const runner = createRunner(lesson, kind);
    // Escena
    const nodes = new Map();
    const world = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    world.setAttribute('style', 'position:absolute;inset:0;width:600px;height:270px;overflow:visible');
    stage.append(world);
    for (const o of runner.objects) {
      const el = document.createElement('div');
      el.className = 'scene-object';
      el.dataset.kind = o.type;
      el.innerHTML = `<span class="object-caption">${esc(o.label)}</span><div class="scene-graphic">${root.LadderArcade?.graphic?.(o) || root.LadderArt.graphic(o)}</div>`;
      el.querySelectorAll('img[src]').forEach((img) => (img.src = new URL(img.getAttribute('src'), base).href));
      stage.append(el);
      nodes.set(o.id, el);
    }
    // 22 px de aire arriba (en unidades de escena) para las etiquetas de los equipos.
    const scale = () => { const w = viewport.clientWidth; if (w) stage.style.transform = `translateY(${(22 * w) / 600}px) scale(${w / 600})`; };
    const observer = new ResizeObserver(scale);
    observer.observe(viewport);
    scale();
    const links = root.LadderPlant.links(runner.objects);
    world.innerHTML = root.PlantVisuals.overlay(links);
    let playing = !reduced.matches, raf = 0, last = 0, stepShown = -1;
    const focusId = (scene) => runner.ids.get(scene)?.id;
    function paint() {
      const m = runner.model, read = runner.read;
      stage.classList.toggle('simulation-running', playing);
      for (const o of m.objects) {
        const el = nodes.get(o.id), s = m.state(o.id);
        if (!el || !s) continue;
        const cargo = o.type === 'cargo';
        Object.assign(el.style, { left: (cargo ? s.x : o.x) + 'px', top: (cargo ? s.y : o.y) + 'px', width: o.width + 'px', height: o.height + 'px', transform: `rotate(${cargo ? s.rotation : o.rotation}deg)`, zIndex: cargo ? '10' : String(o.z || 1) });
        el.style.setProperty('--component-color', o.color);
        const active = root.PlantVisuals.paintSignals(el, o, s, read, { running: playing || runner.time > 0 });
        for (const [k, v] of Object.entries({ 'has-flow': s.flow > 0, 'is-detecting': s.detected, 'is-jammed': s.jammed })) el.classList.toggle(k, !!v);
        for (const [k, v] of Object.entries({ '--travel-position': s.position, '--door-pos': s.doorPosition, '--arm-angle': ((s.position - 0.5) * o.angle) + 'deg', '--shaft-angle': (s.shaftAngle || 0) + 'deg', '--belt-offset': ((s.beltDistance || 0) % 24) + 'px', '--pulley-angle': ((s.beltDistance || 0) * 3) + 'deg', '--flow-offset': -(s.flowDistance || 0) })) el.style.setProperty(k, v ?? 0);
        const set = (sel, text) => { const n = el.querySelector(sel); if (n && n.textContent !== text) n.textContent = text; };
        set('.pilot-state', active ? 'ON' : 'OFF'); set('.rack-count', `${s.stored?.length || 0} / ${o.slots}`); set('.chute-counter-badge', `${s.discarded || 0} desc.`); set('.actuator-fault', s.fault || '');
        set('.diverter-route-badge', active ? 'VÍA B (DESVÍO)' : 'VÍA A (DIRECTO)');
        el.querySelectorAll('.rack-cell').forEach((cell, i) => cell.classList.toggle('filled', i < (s.stored?.length || 0)));
        root.PlantVisuals?.paintFluid(el, o, s, { running: playing || runner.time > 0 });
      }
      root.PlantVisuals?.paintFlows(world, (id) => m.state(id), true);
      // Subtítulo del instante
      const idx = cues.reduce((acc, c, i) => (c.at <= runner.time + 1e-9 ? i : acc), 0);
      if (idx !== stepShown && cues.length) {
        stepShown = idx;
        q('.saytext').textContent = cues[idx].say;
        q('.stepno').textContent = `${idx + 1}/${cues.length}`;
        stage.querySelectorAll('.focus').forEach((n) => n.classList.remove('focus'));
        const f = focusId(cues[idx].focus);
        if (f) nodes.get(f)?.classList.add('focus');
      }
      q('[data-a=prev]').disabled = idx === 0;
      q('[data-a=next]').disabled = idx >= cues.length - 1;
      q('[data-a=play]').textContent = playing ? 'Pausar' : runner.time >= lesson.duration ? 'Repetir' : 'Reproducir';
      q('input[type=range]').value = String(Math.round(runner.time * 50));
      q('.time').textContent = `${runner.time.toFixed(1)} / ${lesson.duration} s`;
      if (kind === 'ladder') {
        shadow.querySelectorAll('.rv-el').forEach((el) => { const v = Boolean(read(el.dataset.addr)); el.classList.toggle('on', el.dataset.kind === 'contacto_nc' ? !v : v); });
        const waves = q('.waves');
        if (waves) {
          const watched = lesson.watch || [];
          if (!waves.children.length) waves.innerHTML = watched.map((w) => `<div class="wave"><b>${esc(w.label)}</b><svg viewBox="0 0 ${lesson.duration * 10} 22" preserveAspectRatio="none"><polyline points=""/></svg></div>`).join('');
          watched.forEach((w, i) => {
            const pts = runner.history.map((h) => `${(h[0] * 10).toFixed(1)},${h[i + 1] ? 3 : 19}`).join(' ');
            waves.children[i]?.querySelector('polyline')?.setAttribute('points', pts);
          });
        }
      }
    }
    function advance(dt) { const end = Math.min(lesson.duration, runner.time + dt); while (runner.time < end - 1e-9) runner.step(Math.min(0.02, end - runner.time)); paint(); }
    function loop(now) { if (!playing) return; if (document.hidden || guide.hidden) { playing = false; paint(); return; } advance(Math.min(0.08, (now - last) / 1000)); last = now; if (runner.time < lesson.duration) raf = requestAnimationFrame(loop); else { playing = false; paint(); } }
    const play = () => { playing = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); paint(); };
    const pause = () => { playing = false; cancelAnimationFrame(raf); paint(); };
    const seek = (t) => { runner.reset(); stepShown = -1; advance(Math.max(0, Math.min(lesson.duration, t))); };
    shadow.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      const idx = cues.reduce((acc, c, i) => (c.at <= runner.time + 1e-9 ? i : acc), 0);
      if (a === 'play') { if (playing) pause(); else { if (runner.time >= lesson.duration) seek(0); play(); } }
      else if (a === 'reset') { pause(); seek(0); }
      else if (a === 'next') { pause(); seek(cues[Math.min(cues.length - 1, idx + 1)].at); play(); }
      else if (a === 'prev') { pause(); seek(cues[Math.max(0, idx - 1)].at); play(); }
    });
    shadow.querySelector('input[type=range]').addEventListener('input', (ev) => { const t = Number(ev.target.value) / 50; pause(); seek(t); });
    const onReduce = () => pause();
    reduced.addEventListener('change', onReduce);
    cleanup = () => { cancelAnimationFrame(raf); playing = false; observer.disconnect(); reduced.removeEventListener('change', onReduce); host.remove(); };
    paint();
    if (playing) play();
  }

  const api = { mount, destroy: () => cleanup(), simulate, createRunner, buildScene, compile, lessonOf };
  root.ComponentHelp = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
