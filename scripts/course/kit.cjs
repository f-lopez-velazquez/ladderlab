/* Herramientas de autoría de prácticas (sólo compilación y pruebas; nada de esto se publica).
   Scene: construye la planta del alumno con puertos acoplados. Ladder: DSL del programa de referencia PRIVADO. */
const P = require('../../public/plant-engine');
const S = require('../../public/project');
const G = require('../../public/ladder-geometry');

// ── Planta ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function Scene(title) {
  const p = { version: '4.0.0', nombre: title, board: 'uno', tablaMapeo: {}, rungs: [], plant: [], workspace: { plantWidth: 1400, plantHeight: 800, ladderWidth: 2400, ladderHeight: 1600 } };
  const sym = (a, name, comment = '') => {
    if (!a) return a;
    p.tablaMapeo[a] = { nombre: name, pin: null, tipo: a.startsWith('%I') ? 'DI' : 'DO', comentario: comment, ...(a.startsWith('%I') ? { wiring: 'pullup-low' } : {}) };
    return a;
  };
  const add = (type, label, address, x, y, patch = {}) => {
    const o = P.create(type, { label, address: address || '', x, y, ...patch });
    p.plant.push(o);
    if (address && !(type === 'dispenser')) sym(address, label);
    return o;
  };
  const scene = {
    p, sym, add,
    // Rótulo de zona (sin señales).
    note: (text, x, y, width = 520, height = 40) => add('label', text, '', x, y, { width, height }),
    button: (name, a, x, y) => add('button_no', name, a, x, y),
    nc: (name, a, x, y) => add('button_nc', name, a, x, y),
    switch: (name, a, x, y) => add('switch', name, a, x, y),
    estop: (name, a, x, y) => add('emergency', name, a, x, y),
    breaker: (name, a, x, y) => add('breaker', name, a, x, y),
    lamp: (name, a, x, y, color) => add('lamp', name, a, x, y, color ? { color } : {}),
    // Acopla `b` a `a`: sus puertos coinciden (con la orientación que pide el imán) y quedan enlazados.
    dock(a, aPort, b, bPort) {
      const rule = P.ruleFor(a, aPort, b, bPort), reverse = !rule && P.ruleFor(b, bPort, a, aPort);
      if (!rule && !reverse) throw new Error(`Puertos incompatibles: ${a.label}[${aPort}] ↔ ${b.label}[${bPort}]`);
      const target = P.dockPort(a, aPort), pose = P.dockPose(b, bPort, target, P.portDir(a, aPort));
      b.x = pose.x; b.y = pose.y; b.rotation = pose.rotation;
      const r = rule || reverse, [owner, other] = rule ? [a, b] : [b, a];
      if (r.key) (r.owner === 'to' ? other : owner)[r.key] = r.owner === 'to' ? owner.id : other.id;
      return b;
    },
    // Monta un sensor o alimentador sobre una banda a `along` px del inicio de la banda.
    mount(device, belt, along, rise = 0) {
      const local = { x: along, y: 0 }, w = P.toWorld(belt, local.x, local.y), port = P.dockPort(device, 'mount');
      device.x += w.x - port.x; device.y += w.y - port.y - rise; device.rotation = belt.rotation;
      return device;
    },
    // Caja apoyada sobre una banda.
    cargo(label, belt, along, patch = {}) {
      const c = add('cargo', label, '', belt.x + along, belt.y - 48, { width: 52, height: 48, ...patch });
      P.attach(c, belt);
      return c;
    },
    project() {
      for (const o of p.plant) if (o.type === 'tank') o.level = Math.max(0, Math.min(100, o.level));
      return S.normalizeProject(p);
    },
  };
  return scene;
}

// ── Ladder de referencia (privado) ─────────────────────────────────────────────────────────────────────────────────
// Términos: [[a, b], [c]] = (a Y b) O c. «!x» = contacto NC; «@Nombre» = dirección del símbolo con ese nombre.
function Ladder(project) {
  const rungs = [], log = [];
  let seq = 0, mem = 0;
  const byName = new Map(Object.entries(project.tablaMapeo).map(([a, s]) => [s.nombre, a]));
  const resolve = (token) => {
    const neg = token.startsWith('!'), raw = token.replace(/^!/, '');
    const a = raw.startsWith('@') ? byName.get(raw.slice(1)) : raw;
    if (!a) throw new Error(`Ladder: símbolo desconocido ${token}`);
    return (neg ? '!' : '') + a;
  };
  const addr = (token) => resolve(token).replace(/^!/, '');
  function rule(terms, out, type = 'bobina', extra = {}) {
    if (!terms.length) terms = [['%M15.7']];
    log.push({ terms: JSON.parse(JSON.stringify(terms)), out, type, extra: { ...extra } });
    const r = { id: `ref${seq++}`, elementos: [], ramaParalela: [], connections: [] };
    const q = { id: r.id + 'q', tipo: type, direccion: addr(out), presetMs: 1000, presetCount: 12, resetAddress: '', tag: out, x: 1000, y: 0, ...extra };
    terms.forEach((term, j) => {
      let prev = 'L';
      term.forEach((token, i) => {
        const a = resolve(token), e = { id: `${r.id}b${j}n${i}`, tipo: a[0] === '!' ? 'contacto_nc' : 'contacto_no', direccion: a.replace(/^!/, ''), tag: a, x: 80 + i * 110, y: j * 85 };
        r.elementos.push(e); r.connections.push({ from: prev, to: e.id }); prev = e.id;
      });
      r.connections.push({ from: prev, to: q.id });
    });
    r.elementos.push(q); r.connections.push({ from: q.id, to: 'R' });
    rungs.push(r);
    return addr(out);
  }
  const and = (...xs) => xs.reduce((a, b) => a.flatMap((t) => b.map((u) => [...t, ...u])), [[]]);
  const lit = (a) => [[a]];
  const or = (...xs) => xs.flat();
  const api = {
    rungs, and, or, lit, rule, log,
    coil: (out, ...terms) => rule(terms, out),
    set: (out, ...terms) => rule(terms, out, 'bobina_set'),
    reset: (out, ...terms) => rule(terms, out, 'bobina_reset'),
    ton: (t, terms, ms) => rule(terms, t, 'temporizador_ton', { presetMs: ms }),
    tof: (t, terms, ms) => rule(terms, t, 'temporizador_tof', { presetMs: ms }),
    tp: (t, terms, ms) => rule(terms, t, 'temporizador_tp', { presetMs: ms }),
    ctu: (c, terms, pv, resetAddress = '') => rule(terms, c, 'contador_ctu', { presetCount: pv, resetAddress: resetAddress && addr(resetAddress) }),
    ctd: (c, terms, pv, resetAddress = '') => rule(terms, c, 'contador_ctd', { presetCount: pv, resetAddress: resetAddress && addr(resetAddress) }),
    // Siguiente bit de memoria libre (%M8.x en adelante: no choca con las marcas de las prácticas).
    m: () => { const i = mem++; return `%M${8 + Math.floor(i / 8)}.${i % 8}`; },
    // Flanco de subida de una señal: 1 durante un ciclo.
    rise(a) { const e = api.m(), prev = api.m(); rule([[a, '!' + prev]], e); rule([[a]], prev); return e; },
    // Flanco de bajada.
    fall(a) { const e = api.m(), prev = api.m(); rule([['!' + a, prev]], e); rule([[a]], prev); return e; },
    addr,
    build() {
      const out = JSON.parse(JSON.stringify(project));
      for (const r of rungs) if (!r.connections.some((e) => e.to === r.elementos.at(-1).id)) throw new Error('Ladder: red sin salida');
      out.rungs = [G.continuous(JSON.parse(JSON.stringify(rungs)))];
      out.workspace.ladderWidth = Math.max(out.workspace.ladderWidth || 1400, 2400);
      out.workspace.ladderHeight = Math.max(out.workspace.ladderHeight || 1200, 400 + rungs.length * 110);
      return S.normalizeProject(out);
    },
  };
  return api;
}

module.exports = { Scene, Ladder, P, S };
