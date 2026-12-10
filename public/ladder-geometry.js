/* One coordinate contract for symbols, terminals and wire paths. Browser + Node. */
(function (root) {
  const WIDTH = 100,
    HEIGHT = 72,
    AXIS = 36,
    RAIL = 24;
  function asGraph(r) {
    if (r.connections) return r;
    const main = r.elementos.map((n, i) => ({ ...n, x: 64 + i * 140, y: 10 }));
    const parallel = r.ramaParalela.map((n, i) => ({
      ...n,
      x: 64 + i * 140,
      y: 90,
    }));
    // Reserve horizontal space for a multi-contact bypass before the join.
    const offset = Math.max(0, parallel.length - 1) * 140;
    main.slice(1).forEach((n) => (n.x += offset));
    const edges = main.map((n, i) => ({
      from: i ? main[i - 1].id : "L",
      to: n.id,
    }));
    if (main.length) edges.push({ from: main.at(-1).id, to: "R" });
    parallel.forEach((n, i) =>
      edges.push({ from: i ? parallel[i - 1].id : "L", to: n.id }),
    );
    if (parallel.length)
      edges.push({ from: parallel.at(-1).id, to: main[1]?.id || "R" });
    return {
      ...r,
      elementos: [...main, ...parallel],
      ramaParalela: [],
      connections: edges,
    };
  }
  function continuous(rungs) {
    if (rungs.length === 1 && rungs[0].freeLayout) return rungs[0];
    const result = {
      id: rungs[0]?.id || globalThis.crypto.randomUUID(),
      comentario: "Plano de control",
      freeLayout: true,
      elementos: [],
      ramaParalela: [],
      connections: [],
    };
    let offset = 40;
    for (const source of rungs) {
      const r = asGraph(source);
      for (const n of r.elementos)
        result.elementos.push({ ...n, y: (n.y || 0) + offset });
      result.connections.push(...r.connections);
      offset += dimensions(r).height + 70;
    }
    return result;
  }
  function dimensions(r) {
    return {
      width: Math.max(600, ...r.elementos.map((n) => (n.x || 0) + WIDTH + 64)),
      height: Math.max(
        100,
        ...r.elementos.map((n) => (n.y || 0) + HEIGHT + 10),
      ),
    };
  }
  function terminal(r, id, side) {
    const size = dimensions(r);
    if (id === "L") return { x: RAIL, y: 46 };
    if (id === "R") return { x: size.width - RAIL, y: 46 };
    const n = r.elementos.find((n) => n.id === id);
    if (!n) return null;
    return {
      x: (n.x || 0) + (side === "out" ? WIDTH : 0),
      y: (n.y || 0) + AXIS,
    };
  }
  function route(a, b) {
    if (Math.abs(a.y - b.y) < 0.1 && b.x >= a.x) return `M${a.x} ${a.y}H${b.x}`;
    if (b.x >= a.x + 20) {
      const mid = Math.round((a.x + b.x) / 20) * 10;
      return `M${a.x} ${a.y}H${mid}V${b.y}H${b.x}`;
    }
    const detour = Math.max(a.y, b.y) + 42;
    return `M${a.x} ${a.y}H${a.x + 20}V${detour}H${b.x - 20}V${b.y}H${b.x}`;
  }
  function overlaps(a,b){
    return a.x<b.x+WIDTH && a.x+WIDTH>b.x && a.y<b.y+HEIGHT && a.y+HEIGHT>b.y;
  }
  function validMove(nodes,moved){
    const ids=new Set(moved.map(n=>n.id));
    // A group keeps its internal geometry. Unrelated legacy overlaps cannot lock the whole plane.
    return !nodes.some(a=>ids.has(a.id)&&nodes.some(b=>!ids.has(b.id)&&overlaps(a,b)));
  }
  function symbol(type) {
    const lead = '<path d="M0 36H38M62 36H100"/>';
    if (type === "contacto_no" || type === "contacto_nc")
      return `<path d="M0 36H40M60 36H100M40 22V50M60 22V50${type === "contacto_nc" ? "M35 52L65 20" : ""}"/><path class="contact-bridge" d="M40 36H60"/>`;
    if (type.startsWith("temporizador") || type.startsWith("contador"))
      return `<path d="M0 36H24M76 36H100"/><rect x="24" y="22" width="52" height="28" rx="1"/><text x="50" y="40">${type.split("_")[1].toUpperCase()}</text>`;
    return (
      lead +
      `<path d="M44 22Q30 36 44 50M56 22Q70 36 56 50"/>${type === "bobina_set" ? '<text x="50" y="40">S</text>' : type === "bobina_reset" ? '<text x="50" y="40">R</text>' : ""}`
    );
  }
  /* Símbolo listo para paletas y menús: mismo trazo que el lienzo, sin depender de las tipografías del sistema. */
  const symbolSvg = (type) => `<svg class="ladder-sym" viewBox="0 0 100 72" aria-hidden="true">${symbol(type)}</svg>`;
  const api = {
    continuous,
    WIDTH,
    HEIGHT,
    AXIS,
    RAIL,
    asGraph,
    dimensions,
    terminal,
    route,
    overlaps,
    validMove,
    symbol,
    symbolSvg,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LadderGeometry = api;
})(globalThis);
