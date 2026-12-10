(function (root) {
  "use strict";
  // Los rótulos de texto pueden llevar una marca invisible de linaje (ver identity.js): el límite sólo cuenta lo que se ve.
  const MARK_RE = /\u2063[\u200b\u200c\u200d\u2060]*\u2064/g;
  const clipKeepingMark = (text, limit) => {
    const raw = String(text ?? "");
    return raw.replace(MARK_RE, "").slice(0, limit) + (raw.match(MARK_RE) || []).slice(-1).join("");
  };
  const MAX_PLANT_OBJECTS = 500;
  const INPUT_FIELDS = Object.freeze(['lowAddress', 'highAddress', 'middleAddress',
    'presenceAddress', 'fullAddress', 'spillAddress', 'faultAddress',
    'call0Address', 'call1Address', 'call2Address', 'car0Address', 'car1Address',
    'car2Address', 'doorAddress', 'doorClosedAddress']);
  const OUTPUT_ADDRESS_RE = /^(%[QM](?:[0-9]|1[0-5])\.[0-7]|T(?:[1-8]\.[0-7]|[0-9]|[1-5][0-9]|6[0-3])|C(?:[0-9]|[1-5][0-9]|6[0-3]))$/;
  const CATALOG = {
    game_track: { name: "Pista de carrera", group: "Recreativo", icon: "→", w: 600, h: 120, output: true, color: "#7ba7ff", description: "Avanza de forma continua o un paso por flanco. Informa origen y llegada; una segunda salida reinicia la posición." },
    game_gate: { name: "Compuerta de caja fuerte", group: "Recreativo", icon: "◇", w: 320, h: 300, output: true, color: "#ffc778", description: "Se abre mientras su salida está activa y se cierra al desactivarla. Sensores de abierto y cerrado." },
    game_signal: { name: "Panel de resultado", group: "Recreativo", icon: "☆", w: 240, h: 120, output: true, color: "#79d8b4", description: "Muestra una luz, figura y nota cuando el programa activa su salida. No decide el resultado del juego." },
    game_pad: {
      name: "Tecla luminosa",
      group: "Recreativo",
      icon: "PAD",
      w: 140,
      h: 140,
      input: true,
      color: "#24b99a",
    },
    game_cell: {
      name: "Casilla de gato · X/O",
      group: "Recreativo",
      icon: "XO",
      w: 135,
      h: 135,
      input: true,
      color: "#599ace",
    },
    score_display: {
      name: "Marcador de cuenta",
      group: "Recreativo",
      icon: "123",
      w: 220,
      h: 130,
      color: "#24b99a",
    },
    vibration_motor:{name:'Micromotor vibrador ERM',group:'Señalización',icon:'VIB',w:130,h:95,output:true,color:'#7599ba',description:'Motor de vibración tipo moneda. Su salida digital activa un driver; requiere alimentación apropiada y protección inductiva.'},
    buzzer: {
      name: "Sirena acústica",
      group: "Señalización",
      icon: "BZ",
      w: 90,
      h: 100,
      output: true,
      color: "#dc733c",
    },
    tower: {
      name: "Torreta con sirena",
      group: "Señalización",
      icon: "TL",
      w: 76,
      h: 210,
      output: true,
      color: "#e3a342",
    },
    traffic: {
      name: "Semáforo industrial",
      group: "Señalización",
      icon: "SL",
      w: 100,
      h: 230,
      output: true,
      color: "#e3a342",
    },
    pallet_lift: {
      name: "Elevador de pallets",
      group: "Manipulación",
      icon: "PL",
      w: 200,
      h: 300,
      output: true,
      color: "#d69539",
    },
    rack: {
      name: "Rack de almacenamiento",
      group: "Manipulación",
      icon: "RK",
      w: 260,
      h: 260,
      color: "#d69539",
    },
    chute: {
      name: "Rampa de descarte",
      group: "Manipulación",
      icon: "CHT",
      w: 140,
      h: 120,
      color: "#64748b",
    },
    diverter: {
      name: "Desviador de cajas",
      group: "Manipulación",
      icon: "DV",
      w: 240,
      h: 210,
      output: true,
      color: "#d69539",
    },
    arm: {
      name: "Brazo giratorio",
      group: "Manipulación",
      icon: "RB",
      w: 200,
      h: 180,
      output: true,
      color: "#d69539",
    },
    color_sensor: {
      name: "Detector de color óptico",
      group: "Sensores",
      icon: "RGB",
      w: 110,
      h: 112,
      input: true,
      color: "#e53935",
    },
    water_source: {
      name: "Fuente de líquido (red o bidón)",
      group: "Fluidos",
      icon: "SRC",
      w: 170,
      h: 150,
      color: "#0288d1",
    },
    tank: {
      name: "Depósito con niveles, mezcla y derrame",
      group: "Fluidos",
      icon: "TK",
      w: 230,
      h: 310,
      color: "#599ab0",
    },
    mixer: {
      name: "Mezcladora de paletas",
      group: "Fluidos",
      icon: "MX",
      w: 96,
      h: 210,
      output: true,
      color: "#6b7f99",
    },
    liquid_sensor: {
      name: "Detector de color de líquido",
      group: "Sensores",
      icon: "LQ",
      w: 96,
      h: 84,
      input: true,
      color: "#8a63d2",
    },
    pump: {
      name: "Bomba centrífuga con caudalímetro",
      group: "Fluidos",
      icon: "P",
      w: 130,
      h: 100,
      output: true,
      color: "#427f99",
    },
    valve: {
      name: "Electroválvula de solenoide",
      group: "Fluidos",
      icon: "V",
      w: 86,
      h: 90,
      output: true,
      color: "#3e8492",
    },
    pipe: {
      name: "Tubería de proceso",
      group: "Fluidos",
      icon: "└",
      w: 180,
      h: 100,
      color: "#60a6bf",
    },
    pipe_elbow: {
      name: "Codo de tubería 90°",
      group: "Fluidos",
      icon: "⮡",
      w: 80,
      h: 80,
      fluid: true,
      color: "#60a6bf",
    },
    garage: {
      name: "Puerta de garaje seccional",
      group: "Conjuntos",
      icon: "G",
      w: 380,
      h: 260,
      output: true,
      color: "#789eb8",
    },
    elevator: {
      name: "Elevador interactivo 3P",
      group: "Conjuntos",
      icon: "E",
      w: 240,
      h: 420,
      output: true,
      color: "#5f899e",
    },
    cylinder: {
      name: "Cilindro neumático doble efecto",
      group: "Conjuntos",
      icon: "A",
      w: 250,
      h: 90,
      output: true,
      color: "#6594a3",
    },
    button_no: {
      name: "Pulsador NA",
      group: "Mandos",
      icon: "⊙",
      w: 88,
      h: 96,
      input: true,
      color: "#168168",
    },
    button_nc: {
      name: "Pulsador NC",
      group: "Mandos",
      icon: "⊘",
      w: 88,
      h: 96,
      input: true,
      color: "#cb5149",
    },
    switch: {
      name: "Selector mantenido",
      group: "Mandos",
      icon: "⏻",
      w: 88,
      h: 96,
      input: true,
      color: "#496b84",
    },
    emergency: {
      name: "Paro de emergencia",
      group: "Mandos",
      icon: "STOP",
      w: 100,
      h: 100,
      input: true,
      color: "#d45143",
    },
    breaker: {
      name: "Termomagnético",
      group: "Protecciones",
      icon: "QF",
      w: 92,
      h: 134,
      input: true,
      color: "#426779",
    },
    motor: {
      name: "Motor trifásico con protección",
      group: "Actuadores",
      icon: "M",
      w: 136,
      h: 110,
      output: true,
      color: "#527e8a",
    },
    lamp: {
      name: "Piloto señalizador",
      group: "Actuadores",
      icon: "●",
      w: 76,
      h: 90,
      output: true,
      color: "#3aaf7f",
    },
    dispenser: {
      name: "Dispensador de cajas (Recurso)",
      group: "Transporte",
      icon: "DSP",
      w: 140,
      h: 140,
      color: "#f59e0b",
    },
    conveyor: {
      name: "Banda transportadora",
      group: "Transporte",
      icon: "≋",
      w: 500,
      h: 112,
      output: true,
      color: "#4d7182",
    },
    cargo: {
      name: "Caja transportable",
      group: "Transporte",
      icon: "□",
      w: 52,
      h: 48,
      color: "#c99960",
    },
    sensor: {
      name: "Sensor de presencia con haz",
      group: "Sensores",
      icon: "⌁",
      w: 100,
      h: 108,
      input: true,
      color: "#e3a236",
    },
    image: {
      name: "Imagen / equipo",
      group: "Escenario",
      icon: "▧",
      w: 180,
      h: 130,
      color: "#547ba4",
    },
    label: {
      name: "Texto / zona",
      group: "Escenario",
      icon: "Aa",
      w: 220,
      h: 48,
      color: "#30434f",
    },
  };

  const STANDARD_COLORS = [
    { name: "Rojo", hex: "#e53935" },
    { name: "Azul", hex: "#1e88e5" },
    { name: "Verde", hex: "#43a047" },
    { name: "Amarillo", hex: "#fdd835" },
  ];

  const DESCRIPTIONS = {
    game_pad: "Tecla de pulsación amplia con luz indicadora independiente.",
    game_cell: "Casilla para tablero de juegos con mandos X y O.",
    score_display: "Pantalla numérica que refleja el valor de un contador de programa.",
    buzzer: "Emite tono acústico cuando su señal de mando se activa.",
    tower: "Columna luminosa con niveles rojo, ámbar, verde y zumbador.",
    traffic: "Semáforo con tres indicaciones luminosas independientes.",
    pallet_lift: "Plataforma elevadora vertical con finales de carrera y motor bidireccional.",
    rack: "Estantería industrial modular para almacenamiento ordenado de cajas con aviso de lleno.",
    chute: "Rampa inclinada de rodillos para descarte o evacuación de cajas.",
    diverter: "Pala deflectora neumática para bifurcar piezas a dos rutas según una orden.",
    arm: "Mecanismo robótico angular con pinza para transferir piezas entre posiciones.",
    color_sensor: "Detector óptico con haz luminoso enfocado para discriminar cajas por color.",
    water_source: "Fuente inagotable de agua o de un líquido de color (bidón). Alimenta una bomba o, si la conectas a una tubería con válvula, entrega por presión de red.",
    tank: "Depósito vertical: se llena por arriba o por el costado, se vacía por su salida lateral inferior, mide niveles, mezcla colores si tiene mezcladora y derrama si se rebasa.",
    pump: "Impulsa líquido desde su aspiración hacia la descarga. Si trabaja en seco o contra una válvula cerrada se calienta y, con el tiempo, se quema.",
    mixer: "Mezcladora de paletas que se monta sobre el depósito: homogeneiza los líquidos de colores mientras su orden está activa y hay líquido sobre las paletas.",
    liquid_sensor: "Detector óptico de color para líquidos: se acopla a la pared del depósito o a una tubería y se activa cuando el líquido en ese punto es del color elegido.",
    valve: "Abre o cierra el paso en tuberías con solenoide y retorno.",
    pipe: "Conduce fluidos con visualización animada de flujo presurizado.",
    pipe_elbow: "Codo de tubería a 90° con bridas estancas para cambios de sentido en líneas hidráulicas.",
    garage: "Portón seccional industrial con finales de carrera de apertura y cierre.",
    elevator: "Ascensor de 3 niveles con cabina interior interactiva, botonera exterior de piso y puertas.",
    cylinder: "Actuador lineal neumático con finales de carrera para empujar piezas.",
    button_no: "Contacto normalmente abierto: se activa mientras se pulsa.",
    button_nc: "Contacto normalmente cerrado: se abre mientras se pulsa.",
    switch: "Mando biestable de dos posiciones fijas.",
    emergency: "Seta de emergencia con enclavamiento mecánico.",
    breaker: "Interruptor termomagnético con protección frente a sobrecargas y disparo de prueba.",
    motor: "Motor trifásico con simulación térmica: falla si se invierte bruscamente o se sobrecalienta.",
    lamp: "Piloto óptico de panel.",
    dispenser: "Tolva automática de piezas (recurso del escenario): suministra cajas según cadencia y variedad sin consumir salidas PLC %Q.",
    conveyor: "Banda motorizada continua con detección de atasco de cajas si hay acumulación.",
    cargo: "Pieza transportable interactiva que responde a gravedad, bandas y empujadores.",
    sensor: "Detector de proximidad industrial con haz de luz visible hacia la zona de detección.",
    image: "Ilustración personalizada para complementar el escenario.",
    label: "Anotación o título sobre el plano de planta.",
  };

  for (const [key, desc] of Object.entries(DESCRIPTIONS)) {
    if (CATALOG[key]) CATALOG[key].description = desc;
  }

  /* ── Fluidos: cada capa guarda cuánto hay de cada líquido; el color y la «familia» se derivan de esa composición ── */
  const FLUIDS = Object.freeze({
    water: Object.freeze({ id: "water", name: "Agua", hex: "#2fa8e0", clear: true }),
    blue: Object.freeze({ id: "blue", name: "Líquido azul", hex: "#1f5fd1", h: 218, s: 0.74, l: 0.47 }),
    yellow: Object.freeze({ id: "yellow", name: "Líquido amarillo", hex: "#f5cf18", h: 52, s: 0.92, l: 0.52 }),
    red: Object.freeze({ id: "red", name: "Líquido rojo", hex: "#d9302c", h: 2, s: 0.68, l: 0.51 }),
    green: Object.freeze({ id: "green", name: "Líquido verde", hex: "#2fa14b", h: 132, s: 0.55, l: 0.4 }),
  });
  const FLUID_IDS = Object.freeze(Object.keys(FLUIDS));
  const DYE_ORDER = Object.freeze(["blue", "green", "yellow", "red"]);
  const FAMILY_NAMES = Object.freeze({
    water: "Agua (incoloro)", red: "Rojo", orange: "Naranja", yellow: "Amarillo", green: "Verde",
    cyan: "Cian", blue: "Azul", violet: "Violeta", neutral: "Gris o café", none: "Sin líquido",
  });
  const FAMILY_SAMPLES = Object.freeze({
    water: "#2fa8e0", red: "#d9302c", orange: "#e8841b", yellow: "#f5cf18", green: "#2fa14b",
    cyan: "#12b5c9", blue: "#1f5fd1", violet: "#8a43b8", neutral: "#8a7f78",
  });
  const hexToRgb = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    const n = m ? parseInt(m[1], 16) : 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgbToHex = (r, g, b) =>
    "#" + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (d === 0) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [((h * 60) + 360) % 360, s, l];
  }
  const compVolume = (comp) => {
    let t = 0;
    for (const k in comp) t += comp[k];
    return t;
  };
  const compAdd = (a, b) => {
    const r = { ...a };
    for (const k in b) r[k] = (r[k] || 0) + b[k];
    return r;
  };
  const compScale = (comp, f) => {
    const r = {};
    for (const k in comp) r[k] = comp[k] * f;
    return r;
  };
  // Mezcla de colorantes: el matiz sigue el arco más corto ponderado por volumen y los tonos opuestos pierden saturación.
  function dyeMix(comp) {
    let acc = null;
    for (const id of DYE_ORDER) {
      const v = comp[id] || 0;
      if (v <= 1e-9) continue;
      const f = FLUIDS[id];
      if (!acc) { acc = { h: f.h, s: f.s, l: f.l, v }; continue; }
      const t = v / (acc.v + v), d = ((f.h - acc.h + 540) % 360) - 180, sep = Math.abs(d) / 180;
      const penalty = 1 - 0.38 * sep * sep * 4 * t * (1 - t);
      acc = { h: (acc.h + d * t + 360) % 360, s: (acc.s * (1 - t) + f.s * t) * penalty, l: acc.l * (1 - t) + f.l * t, v: acc.v + v };
    }
    return acc;
  }
  function colorOf(comp) {
    const total = compVolume(comp || {});
    const dye = total > 1e-9 ? dyeMix(comp) : null;
    if (!dye) return FLUIDS.water.hex;
    const k = Math.min(1, (dye.v / total) * 2.2), a = hexToRgb(FLUIDS.water.hex), b = hslToRgb(dye.h, dye.s, dye.l);
    return rgbToHex(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  }
  function hueFamily(h) {
    return h < 15 || h >= 345 ? "red" : h < 45 ? "orange" : h < 70 ? "yellow" : h < 165 ? "green" : h < 200 ? "cyan" : h < 255 ? "blue" : "violet";
  }
  function familyOf(comp) {
    const total = compVolume(comp || {});
    if (total <= 1e-9) return "none";
    const dye = dyeMix(comp);
    if (!dye || dye.v / total < 0.12) return "water";
    return dye.s < 0.2 ? "neutral" : hueFamily(dye.h);
  }
  function familyOfHex(hex) {
    if (String(hex || "").toLowerCase() === FLUIDS.water.hex) return "water";
    const [h, s] = rgbToHsl(...hexToRgb(hex));
    return s < 0.2 ? "neutral" : hueFamily(h);
  }

  // Capas de líquido de un depósito (de abajo hacia arriba). `volume` manda: las capas se reescalan si alguien lo escribe directamente.
  const MAX_LAYERS = 6;
  function syncLayers(s, fluid = "water") {
    if (!s.layers) s.layers = [];
    const volume = Math.max(0, Number(s.volume) || 0);
    if (volume < 1e-9) { s.layers.length = 0; s.mix = 1; return s.layers; }
    const total = s.layers.reduce((a, l) => a + l.v, 0);
    if (!s.layers.length || total < 1e-9) {
      s.layers.length = 0;
      s.layers.push({ comp: { [fluid]: volume }, v: volume });
      s.mix = 1;
    } else if (Math.abs(total - volume) > 1e-7) {
      const k = volume / total;
      for (const l of s.layers) { l.comp = compScale(l.comp, k); l.v *= k; }
    }
    return s.layers;
  }
  const sameMix = (a, b) => {
    const ta = compVolume(a), tb = compVolume(b);
    if (ta < 1e-9 || tb < 1e-9) return true;
    let d = 0;
    for (const id of FLUID_IDS) d += Math.abs((a[id] || 0) / ta - (b[id] || 0) / tb);
    return d < 0.06;
  };
  function addLiquid(s, comp, fluid = "water", merge = false) {
    const add = compVolume(comp);
    if (add <= 1e-12) return;
    const before = Math.max(0, Number(s.volume) || 0), layers = syncLayers(s, fluid), top = layers.at(-1);
    if (!top) {
      layers.push({ comp: { ...comp }, v: add });
      s.mix = 1;
    } else if (sameMix(top.comp, comp) || (merge && layers.length === 1)) {
      top.comp = compAdd(top.comp, comp);
      top.v += add;
    } else {
      layers.push({ comp: { ...comp }, v: add });
      s.mix = 0;
      if (layers.length > MAX_LAYERS) {
        let at = 0, best = Infinity;
        for (let i = 0; i < layers.length - 1; i++) {
          const w = layers[i].v + layers[i + 1].v;
          if (w < best) { best = w; at = i; }
        }
        layers.splice(at, 2, { comp: compAdd(layers[at].comp, layers[at + 1].comp), v: layers[at].v + layers[at + 1].v });
      }
    }
    s.volume = before + add;
  }
  // El líquido sale por el fondo: primero la capa inferior.
  function takeLiquid(s, amount, fluid = "water") {
    const layers = syncLayers(s, fluid);
    let need = Math.min(Math.max(0, amount), Math.max(0, s.volume)), taken = 0, out = {};
    while (need > 1e-12 && layers.length) {
      const l = layers[0], take = Math.min(l.v, need), f = take / l.v, piece = {};
      for (const k in l.comp) { piece[k] = l.comp[k] * f; l.comp[k] -= piece[k]; }
      l.v -= take; need -= take; taken += take; out = compAdd(out, piece);
      if (l.v <= 1e-9) layers.shift();
    }
    s.volume = Math.max(0, s.volume - taken);
    if (s.volume < 1e-9) { s.volume = 0; layers.length = 0; s.mix = 1; }
    return out;
  }
  // Las paletas igualan la composición de todas las capas; al quedar homogéneas se funden en una sola.
  function stirLayers(s, dt, mixTime) {
    const layers = s.layers;
    if (!layers || layers.length < 2) { s.mix = 1; return; }
    const total = layers.reduce((a, l) => a + l.v, 0), avg = {};
    for (const l of layers) for (const k in l.comp) avg[k] = (avg[k] || 0) + l.comp[k];
    const alpha = 1 - Math.exp(-dt / Math.max(0.05, mixTime / 3));
    let spread = 0;
    for (const l of layers) {
      let dev = 0;
      for (const k of FLUID_IDS) {
        const target = ((avg[k] || 0) / total) * l.v, current = l.comp[k] || 0, next = current + (target - current) * alpha;
        if (next > 1e-12) l.comp[k] = next; else delete l.comp[k];
        dev += Math.abs(next / l.v - (avg[k] || 0) / total);
      }
      spread = Math.max(spread, dev / 2);
    }
    if (spread < 0.03) {
      s.layers = [{ comp: avg, v: total }];
      s.mix = 1;
    } else s.mix = Math.max(0, Math.min(1, 1 - spread * 2));
  }
  function liquidComposition(s) {
    const total = {};
    for (const l of s.layers || []) for (const k in l.comp) total[k] = (total[k] || 0) + l.comp[k];
    return total;
  }
  // Vista de presentación: nivel en % y franjas de color de abajo hacia arriba, ya mezcladas con el estado real.
  function liquidView(s, o) {
    const cap = Math.max(1, o.capacity || 100), level = Math.min(100, (Math.max(0, s.volume) / cap) * 100);
    const layers = syncLayers(s, o.fluid || "water"), stops = [];
    let from = 0;
    for (const l of layers) {
      const to = from + l.v;
      stops.push({ hex: colorOf(l.comp), family: familyOf(l.comp), from: (from / Math.max(s.volume, 1e-9)) * 100, to: (to / Math.max(s.volume, 1e-9)) * 100 });
      from = to;
    }
    return { level, stops, hex: colorOf(liquidComposition(s)), family: familyOf(liquidComposition(s)), mix: s.mix ?? 1 };
  }

  function uuid() {
    return "o" + Math.random().toString(36).slice(2, 9);
  }
  function number(value, fallback, min = -Infinity, max = Infinity) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }
  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function create(type, patch = {}) {
    if (!Object.hasOwn(CATALOG, type))
      throw new Error("Componente de planta desconocido: " + type);
    const def = CATALOG[type];
    return {
      id: uuid(),
      type,
      label: def.name,
      address:
        type === "score_display"
          ? "C0"
          : def.input
            ? "%I0.0"
            : def.output
              ? "%Q0.0"
              : "",
      x: 80,
      y: 80,
      width: def.w,
      height: def.h,
      rotation: 0,
      z: type === "conveyor" ? 1 : type === "cargo" ? 5 : 3,
      locked: false,
      color: def.color,
      initial: type === "breaker",
      speed: 90,
      loop: true,
      beltId: null,
      image: "",
      interactive: false,
      imageEffect: "glow",
      capacity: 100,
      level: 25,
      rate: 14,
      low: 20,
      high: 80,
      arcadeSkin: type === "game_track" ? "track" : type === "game_gate" ? "gate" : type === "game_signal" ? "signal" : "",
      arcadeGlyph: "circle",
      arcadeEffect: "pulse",
      arcadeWave: "sine",
      arcadeNote: true,
      arcadeImage: "",
      arcadeBackground: "",
      arcadeSound: "",
      lightAddress: "",
      xAddress: "",
      oAddress: "",
      reverseAddress: "",
      lowAddress: "",
      highAddress: "",
      middleAddress: "",
      sourceId: null,
      targetId: null,
      travel: 5,
      stepMode: false,
      steps: 50,
      amberAddress: "",
      greenAddress: "",
      soundAddress: "",
      gripAddress: "",
      presenceAddress: "",
      fullAddress: "",
      spillAddress: "",
      destinationId: null,
      alternateId: null,
      detectColor: type === "liquid_sensor" ? FAMILY_SAMPLES.green : "#e53935",
      slots: 6,
      frequency: 660,
      volume: 25,
      angle: 100,
      overflow: false,
      hidden: false,
      // Dispensador automático / emitter (Recurso autónomo del escenario):
      dispenseInterval: 3.5,
      dispenseEnabled: true,
      dispenseMode: "auto",
      dispenseColorMode: "mixed",
      dispenseColors: ["#c99960", "#e53935", "#1e88e5", "#43a047", "#f59e0b"],
      dispenseSize: "medium", // "small", "medium", "large", "mixed"
      dispenseLimit: 0,
      // Elevador llamadas y puertas:
      call0Address: "",
      call1Address: "",
      call2Address: "",
      car0Address: "",
      car1Address: "",
      car2Address: "",
      doorAddress: "",
      // Puertas de cabina por mando (opcional): sin ellas la cabina cierra y abre sola.
      manualDoor: false,
      doorOpenAddress: "",
      doorCloseAddress: "",
      doorClosedAddress: "",
      // Protección y falla térmica:
      faultAddress: "",
      overheatLimit: 110,
      // Fluidos: líquido inicial del depósito o que entrega la fuente; tiempo de mezcla de la mezcladora.
      fluid: "water",
      mixTime: 4,
      ...patch,
    };
  }

  function normalize(objects) {
    if (!Array.isArray(objects) || objects.length > MAX_PLANT_OBJECTS)
      throw new Error(`El escenario admite hasta ${MAX_PLANT_OBJECTS} objetos.`);
    const ids = new Map();
    for (const o of objects) {
      if (o?.id) {
        if (ids.has(o.id))
          throw new Error("Identificador de objeto de planta repetido.");
        ids.set(o.id, uuid());
      }
    }
    return objects.map((o) => {
      const type = o?.type === "button" ? "button_no" : o?.type;
      if (!Object.hasOwn(CATALOG, type))
        throw new Error("Objeto de planta no válido: " + type);
      const def = CATALOG[type];
      let address = o.address || "";
      if (type === "dispenser") {
        address = "";
      } else if (type === "image") {
        if (o.interactive) {
          if (
            !OUTPUT_ADDRESS_RE.test(address)
          ) {
            throw new Error("Dirección no válida para imagen interactiva: " + address);
          }
        } else {
          address = "";
        }
      } else if (
        (def.input && address && !/^%I(?:[0-9]|1[0-5])\.[0-7]$/.test(address)) ||
        (def.output &&
          address &&
          !OUTPUT_ADDRESS_RE.test(address))
      ) {
        throw new Error(`${o.label || def.name}: referencia ${address} incompatible. Usa ${def.input ? "%I0.0–%I15.7 para una entrada" : "%Q, %M, T o C para una señal de salida"}.`);
      }
      for (const key of INPUT_FIELDS) {
        const a = o[key];
        if (a && !/^%I(?:[0-9]|1[0-5])\.[0-7]$/.test(a)) {
          throw new Error("Dirección no válida para sensor interno: " + a);
        }
      }
      return create(type, {
        id: ids.get(o.id) || uuid(),
        label: o.type === "label" ? clipKeepingMark(o.label || def.name, 100) : String(o.label || def.name).slice(0, 100),
        address: address,
        x: number(o.x, 80, 0, 20000),
        y: number(o.y, 80, 0, 20000),
        width: number(o.width, def.w, 32, 1200),
        height: number(o.height, def.h, 28, 900),
        rotation: number(o.rotation, 0, -360, 360),
        z: number(
          o.z,
          type === "conveyor" ? 1 : type === "cargo" ? 5 : 3,
          0,
          99,
        ),
        locked: Boolean(o.locked),
        color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : def.color,
        initial: o.initial == null ? type === "breaker" : Boolean(o.initial),
        speed: number(o.speed, 90, -400, 400),
        loop: o.loop !== false,
        beltId: ids.get(o.beltId) || o.beltId || null,
        capacity: number(o.capacity, 100, 10, 1000),
        level: number(o.level, 25, 0, 100),
        rate: number(o.rate, 14, 1, 100),
        low: number(o.low, 20, 0, 100),
        high: number(o.high, 80, 0, 100),
        travel: number(o.travel, 5, 0.5, 30),
        stepMode: Boolean(o.stepMode),
        steps: Math.round(number(o.steps, 50, 1, 1000)),
        slots: number(o.slots, 6, 1, 18),
        frequency: number(o.frequency, 660, 100, 5000),
        volume: number(o.volume, 25, 0, 100),
        angle: number(o.angle, 100, 20, 340),
        overflow: Boolean(o.overflow),
        hidden: Boolean(o.hidden),
        dispenseEnabled: o.dispenseEnabled !== false,
        dispenseInterval: number(o.dispenseInterval, 3.5, 0.5, 60),
        dispenseMode: "auto",
        dispenseColorMode: o.dispenseColorMode || "mixed",
        dispenseColors: Array.isArray(o.dispenseColors) && o.dispenseColors.length ? o.dispenseColors : ["#c99960", "#e53935", "#1e88e5", "#43a047", "#f59e0b"],
        dispenseSize: ["small", "medium", "large", "mixed"].includes(o.dispenseSize) ? o.dispenseSize : "medium",
        dispenseLimit: number(o.dispenseLimit, 0, 0, 200),
        spawned: Boolean(o.spawned),
        sourceId: ids.get(o.sourceId) || o.sourceId || null,
        targetId: ids.get(o.targetId) || o.targetId || null,
        destinationId: ids.get(o.destinationId) || o.destinationId || null,
        alternateId: ids.get(o.alternateId) || o.alternateId || null,
        reverseAddress: o.reverseAddress || "",
        lowAddress: o.lowAddress || "",
        highAddress: o.highAddress || "",
        middleAddress: o.middleAddress || "",
        arcadeSkin: ["pad", "simon", "target", "card", "cell", "signal", "track", "horse", "gate"].includes(o.arcadeSkin) ? o.arcadeSkin : "",
        arcadeGlyph: ["circle", "diamond", "bolt", "star", "heart", "cross", "flag"].includes(o.arcadeGlyph) ? o.arcadeGlyph : "circle",
        arcadeEffect: ["pulse", "halo", "none"].includes(o.arcadeEffect) ? o.arcadeEffect : "pulse",
        arcadeWave: ["sine", "triangle", "square"].includes(o.arcadeWave) ? o.arcadeWave : "sine",
        arcadeNote: o.arcadeNote !== false,
        arcadeImage:
          typeof o.arcadeImage === "string" &&
          /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(o.arcadeImage) &&
          o.arcadeImage.length <= 1000000
            ? o.arcadeImage
            : "",
        arcadeBackground:
          typeof o.arcadeBackground === "string" &&
          /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(o.arcadeBackground) &&
          o.arcadeBackground.length <= 1000000
            ? o.arcadeBackground
            : "",
        arcadeSound:
          typeof o.arcadeSound === "string" &&
          /^data:audio\/(mpeg|wav|ogg|webm|mp4);base64,[A-Za-z0-9+/=\s]+$/.test(o.arcadeSound) &&
          o.arcadeSound.length <= 1500000
            ? o.arcadeSound
            : "",
        lightAddress: o.lightAddress || "",
        xAddress: o.xAddress || "",
        oAddress: o.oAddress || "",
        amberAddress: o.amberAddress || "",
        greenAddress: o.greenAddress || "",
        soundAddress: o.soundAddress || "",
        gripAddress: o.gripAddress || "",
        presenceAddress: o.presenceAddress || "",
        fullAddress: o.fullAddress || "",
        spillAddress: o.spillAddress || "",
        call0Address: o.call0Address || "",
        call1Address: o.call1Address || "",
        call2Address: o.call2Address || "",
        car0Address: o.car0Address || "",
        car1Address: o.car1Address || "",
        car2Address: o.car2Address || "",
        doorAddress: o.doorAddress || "",
        manualDoor: Boolean(o.manualDoor),
        doorOpenAddress: o.doorOpenAddress || "",
        doorCloseAddress: o.doorCloseAddress || "",
        doorClosedAddress: o.doorClosedAddress || "",
        faultAddress: o.faultAddress || "",
        detectColor: /^#[0-9a-f]{6}$/i.test(o.detectColor || "") ? o.detectColor : type === "liquid_sensor" ? FAMILY_SAMPLES.green : "#e53935",
        fluid: FLUID_IDS.includes(o.fluid) ? o.fluid : "water",
        mixTime: number(o.mixTime, 4, 0.5, 120),
        image: typeof o.image === "string" ? o.image : "",
        interactive: Boolean(o.interactive),
        imageEffect: ["glow", "fade", "rotate", "both", "none"].includes(o.imageEffect)
          ? o.imageEffect
          : "glow",
      });
    });
  }

  function toLocal(b, x, y) {
    const rad = (-b.rotation * Math.PI) / 180,
      dx = x - (b.x + b.width / 2),
      dy = y - (b.y + b.height / 2);
    return {
      x: dx * Math.cos(rad) - dy * Math.sin(rad) + b.width / 2,
      y: dx * Math.sin(rad) + dy * Math.cos(rad) + b.height / 2,
    };
  }

  function toWorld(b, lx, ly) {
    const rad = (b.rotation * Math.PI) / 180,
      dx = lx - b.width / 2,
      dy = ly - b.height / 2;
    return {
      x: b.x + b.width / 2 + dx * Math.cos(rad) - dy * Math.sin(rad),
      y: b.y + b.height / 2 + dx * Math.sin(rad) + dy * Math.cos(rad),
    };
  }

  function overlaps(a, b) {
    const radA = (a.rotation * Math.PI) / 180,
      radB = (b.rotation * Math.PI) / 180;
    const ax = [Math.cos(radA), Math.sin(radA)],
      ay = [-Math.sin(radA), Math.cos(radA)],
      bx = [Math.cos(radB), Math.sin(radB)],
      by = [-Math.sin(radB), Math.cos(radB)];
    const corners = (o, x, y) => {
      const cx = o.x + o.width / 2,
        cy = o.y + o.height / 2,
        hw = o.width / 2,
        hh = o.height / 2;
      return [
        [cx - hw * x[0] - hh * y[0], cy - hw * x[1] - hh * y[1]],
        [cx + hw * x[0] - hh * y[0], cy + hw * x[1] - hh * y[1]],
        [cx + hw * x[0] + hh * y[0], cy + hw * x[1] + hh * y[1]],
        [cx - hw * x[0] + hh * y[0], cy - hw * x[1] + hh * y[1]],
      ];
    };
    const cA = corners(a, ax, ay),
      cB = corners(b, bx, by);
    for (const axis of [ax, ay, bx, by]) {
      const proj = (c) => c[0] * axis[0] + c[1] * axis[1];
      const pA = cA.map(proj),
        pB = cB.map(proj);
      if (
        Math.max(...pA) < Math.min(...pB) ||
        Math.max(...pB) < Math.min(...pA)
      )
        return false;
    }
    return true;
  }

  function bounds(o) {
    const points = [[0, 0], [o.width, 0], [o.width, o.height], [0, o.height]]
      .map(([x, y]) => toWorld(o, x, y));
    const x = Math.min(...points.map(p => p.x)), y = Math.min(...points.map(p => p.y));
    return { x, y, width: Math.max(...points.map(p => p.x)) - x,
      height: Math.max(...points.map(p => p.y)) - y };
  }

  // Resize in the object's axes, keeping its displayed top-left corner fixed.
  function resized(o, dx, dy, grid = 1) {
    const rad = o.rotation * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    const width = clamp(Math.round((o.width + dx * c + dy * s) / grid) * grid, 32, 1200);
    const height = clamp(Math.round((o.height - dx * s + dy * c) / grid) * grid, 28, 900);
    const dw = width - o.width, dh = height - o.height;
    return { width, height, x: o.x + (dw * c - dh * s - dw) / 2,
      y: o.y + (dw * s + dh * c - dh) / 2 };
  }

  function transformMounted(cargo, before, after) {
    const local = toLocal(before, cargo.x + cargo.width / 2, cargo.y + cargo.height / 2);
    const p = toWorld(after, local.x / before.width * after.width, -cargo.height / 2);
    cargo.x = p.x - cargo.width / 2;
    cargo.y = p.y - cargo.height / 2;
    cargo.rotation = after.rotation;
  }

  /* ── Puertos: posición, boca (orientación) y compatibilidad. Dibujo, acople, enlaces y pruebas comparten estas coordenadas. ── */
  const DIR = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] };
  // Ventana de líquido del depósito (la misma que dibuja plant-art.js).
  const tankVessel = (o) => ({ x: 28, y: 34, w: o.width - 56, h: o.height - 34 - 52 });
  const mk = (x, y, dir, medium, role, label, hint, extra = {}) => ({ x, y, dir, medium, role, label, hint, ...extra });
  const CARGO_IN = "Recibe piezas de una banda, de un desviador o del elevador de pallets.";
  const CARGO_OUT = "Entrega piezas a una banda, un desviador, una rampa, un rack o el elevador de pallets.";
  const sensorMount = (o) => ({ mount: mk(o.width / 2, o.height - 14, "d", "cargo", "mount", "BASE", "Se apoya sobre la superficie de una banda.", { align: false }) });
  const PORT_DEFS = {
    conveyor: (o) => ({
      in: mk(0, o.height / 2, "l", "cargo", "in", "ENTRADA", CARGO_IN),
      out: mk(o.width, o.height / 2, "r", "cargo", "out", "SALIDA", CARGO_OUT),
      surface: mk(o.width / 2, 0, "u", "cargo", "surface", "SUPERFICIE", "Aquí se montan sensores y alimentadores.", { slide: "x", min: 0, max: o.width }),
    }),
    diverter: (o) => ({
      in: mk(0, o.height / 2, "l", "cargo", "in", "ENTRADA", CARGO_IN),
      out_a: mk(o.width, 26, "r", "cargo", "out", "A", "Vía A: salida con la orden apagada."),
      out_b: mk(o.width, o.height - 26, "r", "cargo", "out", "B", "Vía B: salida con la orden encendida."),
    }),
    rack: (o) => ({ in: mk(0, o.height - 24, "l", "cargo", "in", "ENTRADA", "Recibe piezas hasta llenar su capacidad.") }),
    chute: (o) => ({ in: mk(0, 14, "l", "cargo", "in", "ENTRADA", "Recibe piezas que se descartan por la rampa.") }),
    pallet_lift: (o) => ({
      in: mk(0, o.height - 24, "l", "cargo", "in", "ENTRADA ABAJO", CARGO_IN),
      out: mk(o.width, 20, "r", "cargo", "out", "SALIDA ARRIBA", "Entrega la pieza cuando la plataforma llega arriba."),
    }),
    dispenser: (o) => ({ mount: mk(o.width / 2, o.height, "d", "cargo", "mount", "BOCA", "La boca debe quedar sobre una banda.", { align: false }) }),
    sensor: sensorMount,
    color_sensor: sensorMount,
    water_source: (o) => ({
      out: mk(o.width * 0.98, o.height * 0.68, "r", "liquid", "out", "SALIDA", "Entrega líquido: conéctala a la aspiración de una bomba o a una tubería con válvula."),
    }),
    pump: (o) => ({
      in: mk(o.width * 0.03, o.height * 0.47, "l", "liquid", "in", "ASPIRACIÓN", "Aspira de una fuente o del fondo de un depósito."),
      out: mk(o.width * 0.97, o.height * 0.47, "r", "liquid", "out", "DESCARGA", "Impulsa hacia una tubería, una válvula o un depósito."),
    }),
    pipe: (o) => ({
      in: mk(0, o.height * 0.12, "l", "liquid", "in", "ENTRADA", "Recibe de una bomba, válvula, codo o salida de depósito."),
      out: mk(o.width, o.height * 0.88, "r", "liquid", "out", "SALIDA", "Entrega a otra tubería, válvula o depósito."),
      sense: mk(o.width * 0.2, o.height * 0.12 - 7, "u", "liquid", "sense", "PUNTO DE LECTURA", "Aquí se acopla un detector de color."),
    }),
    pipe_elbow: (o) => ({
      in: mk(o.width * 0.05, o.height * 0.15, "l", "liquid", "in", "ENTRADA", "Recibe horizontalmente."),
      out: mk(o.width * 0.85, o.height * 0.95, "d", "liquid", "out", "SALIDA ↓", "Descarga hacia abajo: ideal para entrar por la tapa de un depósito."),
      sense: mk(o.width * 0.4, o.height * 0.15 - 7, "u", "liquid", "sense", "PUNTO DE LECTURA", "Aquí se acopla un detector de color."),
    }),
    valve: (o) => ({
      in: mk(0, o.height * 0.6, "l", "liquid", "in", "ENTRADA", "Recibe del tramo anterior."),
      out: mk(o.width, o.height * 0.6, "r", "liquid", "out", "SALIDA", "Entrega al tramo siguiente si está abierta."),
      sense: mk(o.width * 0.86, o.height * 0.6 - 10, "u", "liquid", "sense", "PUNTO DE LECTURA", "Aquí se acopla un detector de color."),
    }),
    tank: (o) => {
      const v = tankVessel(o);
      return {
        in: mk(0, o.height * 0.5, "l", "liquid", "in", "ENTRADA LATERAL", "El líquido entra por el costado."),
        in_top: mk(o.width * 0.3, 0, "u", "liquid", "in", "ENTRADA SUPERIOR", "El líquido cae desde arriba hasta la superficie."),
        out: mk(o.width, v.y + v.h * 0.86, "r", "liquid", "out", "SALIDA INFERIOR", "Sale por abajo: alimenta una bomba o una tubería con válvula."),
        top: mk(o.width / 2, 12, "u", "liquid", "surface", "TAPA", "Aquí se monta la mezcladora."),
        wallL: mk(v.x, v.y + v.h / 2, "l", "liquid", "surface", "PARED", "Aquí se acopla un detector de color.", { slide: "y", min: v.y + 12, max: v.y + v.h - 12 }),
        wallR: mk(v.x + v.w, v.y + v.h / 2, "r", "liquid", "surface", "PARED", "Aquí se acopla un detector de color.", { slide: "y", min: v.y + 12, max: v.y + v.h - 12 }),
      };
    },
    mixer: (o) => ({ mount: mk(o.width / 2, 58, "d", "liquid", "mount", "BRIDA", "Se acopla a la tapa de un depósito.") }),
    liquid_sensor: (o) => ({ mount: mk(o.width, o.height / 2, "r", "liquid", "mount", "SONDA", "La sonda toca la pared de un depósito o una tubería.") }),
  };
  const portDefs = (o) => (PORT_DEFS[o.type] ? PORT_DEFS[o.type](o) : {});
  const portDef = (o, port) => portDefs(o)[port] || null;
  // Entradas, salidas y bases se enlazan; superficies y puntos de lectura sólo reciben piezas montadas.
  const isFlowPort = (d) => d.role === "in" || d.role === "out";

  // Docking, connection drawings and tests share the same rotated anchors.
  function dockPort(o, port) {
    const d = portDef(o, port);
    if (d) return toWorld(o, d.x, d.y);
    return toWorld(o, port === "in" ? 0 : o.width, port === "mount" ? o.height - 14 : o.height / 2);
  }
  // Vector unitario de la boca del puerto en coordenadas del escenario (gira con el objeto).
  function portDir(o, port) {
    const d = portDef(o, port);
    const v = DIR[d?.dir] || [1, 0], rad = ((o.rotation || 0) * Math.PI) / 180;
    return [v[0] * Math.cos(rad) - v[1] * Math.sin(rad), v[0] * Math.sin(rad) + v[1] * Math.cos(rad)];
  }
  const CARGO_SINKS = ["conveyor", "diverter", "rack", "chute", "pallet_lift"];
  const LIQUID_LINE = ["pipe", "pipe_elbow", "valve"];
  const LIQUID_FEED = ["pump", "pipe", "pipe_elbow", "valve"];
  const LINK_RULES = [
    { from: "conveyor", fromPort: "out", to: CARGO_SINKS, toPort: "in", key: "destinationId", owner: "from", kind: "cargo" },
    { from: "diverter", fromPort: "out_a", to: ["conveyor", "chute", "rack", "pallet_lift"], toPort: "in", key: "destinationId", owner: "from", kind: "cargo" },
    { from: "diverter", fromPort: "out_b", to: ["conveyor", "chute", "rack", "pallet_lift"], toPort: "in", key: "alternateId", owner: "from", kind: "cargo" },
    { from: "pallet_lift", fromPort: "out", to: ["conveyor", "chute", "rack", "diverter"], toPort: "in", key: "destinationId", owner: "from", kind: "cargo" },
    { from: ["water_source", "tank"], fromPort: "out", to: "pump", toPort: "in", key: "sourceId", owner: "to", kind: "liquid" },
    { from: ["water_source", "tank"], fromPort: "out", to: LIQUID_LINE, toPort: "in", key: "targetId", owner: "from", kind: "liquid" },
    { from: LIQUID_FEED, fromPort: "out", to: LIQUID_LINE, toPort: "in", key: "targetId", owner: "from", kind: "liquid" },
    { from: LIQUID_FEED, fromPort: "out", to: "tank", toPort: ["in", "in_top"], key: "targetId", owner: "from", kind: "liquid" },
    { from: ["sensor", "color_sensor", "dispenser"], fromPort: "mount", to: "conveyor", toPort: "surface", key: null, kind: "mount" },
    { from: "mixer", fromPort: "mount", to: "tank", toPort: "top", key: "targetId", owner: "from", kind: "mount" },
    { from: "liquid_sensor", fromPort: "mount", to: "tank", toPort: ["wallL", "wallR"], key: "targetId", owner: "from", kind: "mount" },
    { from: "liquid_sensor", fromPort: "mount", to: LIQUID_LINE, toPort: "sense", key: "targetId", owner: "from", kind: "mount" },
  ];
  const listOf = (v) => (Array.isArray(v) ? v : [v]);
  function ruleFor(a, pa, b, pb) {
    return LINK_RULES.find((r) => listOf(r.from).includes(a.type) && listOf(r.fromPort).includes(pa) && listOf(r.to).includes(b.type) && listOf(r.toPort).includes(pb)) || null;
  }
  const MEDIUM_NAME = { cargo: "piezas (cajas)", liquid: "líquido" };
  function incompatibleReason(a, pa, b, pb) {
    const da = portDef(a, pa), db = portDef(b, pb), na = CATALOG[a.type].name, nb = CATALOG[b.type].name;
    if (!da || !db) return "Estos puertos no se acoplan.";
    if (da.medium !== db.medium) {
      const [liquid, cargo] = da.medium === "liquid" ? [na, nb] : [nb, na];
      return `No se acoplan: ${liquid} conduce líquido y ${cargo} transporta piezas.`;
    }
    if (da.role === db.role) return da.role === "in" ? "Dos entradas no se acoplan: une una salida con una entrada." : "Dos salidas no se acoplan: une una salida con una entrada.";
    const [from, to, fromName, toName] = da.role === "out" ? [a, b, na, nb] : [b, a, nb, na];
    return `${fromName} no entrega a ${toName}. ${da.medium === "cargo" ? "Las piezas pasan de banda a desviador, rampa, rack o elevador." : "El líquido va de fuente o depósito a bomba, tubería, válvula o depósito."}`;
  }
  const angleOf = (v) => (Math.atan2(v[1], v[0]) * 180) / Math.PI;
  const normAngle = (deg) => {
    let r = ((deg % 360) + 360) % 360;
    if (r > 180) r -= 360;
    return Math.round(r * 1000) / 1000;
  };
  // Pose (x, y, giro) que deja la boca `port` del objeto sobre `point`, enfrentada a `opposeDir` si se pide.
  function dockPose(object, port, point, opposeDir) {
    let rotation = object.rotation || 0;
    const d = portDef(object, port);
    if (opposeDir && d && d.align !== false) {
      const want = normAngle(angleOf([-opposeDir[0], -opposeDir[1]]) - angleOf(DIR[d.dir]));
      if (Math.abs(normAngle(want - rotation)) > 0.5) rotation = want;
    }
    const p0 = dockPort({ ...object, x: 0, y: 0, rotation }, port);
    return { x: point.x - p0.x, y: point.y - p0.y, rotation };
  }
  function slidePoint(target, tDef, from) {
    if (!tDef.slide) return toWorld(target, tDef.x, tDef.y);
    const local = toLocal(target, from.x, from.y);
    return toWorld(target, tDef.slide === "x" ? clamp(local.x, tDef.min, tDef.max) : tDef.x, tDef.slide === "y" ? clamp(local.y, tDef.min, tDef.max) : tDef.y);
  }
  function magneticSnap(object, x, y, objects, distance = 80) {
    if (!object) return null;
    const moving = { ...object, x, y }, candidates = [];
    for (const target of objects) {
      if (target.id === object.id || target.hidden) continue;
      for (const [mName, mDef] of Object.entries(portDefs(moving)))
        for (const [tName, tDef] of Object.entries(portDefs(target))) {
          const forward = ruleFor(moving, mName, target, tName), rule = forward || ruleFor(target, tName, moving, mName);
          if (!rule) continue;
          const from = dockPort(moving, mName), to = slidePoint(target, tDef, from), reach = Math.hypot(to.x - from.x, to.y - from.y);
          if (reach > distance * 3) continue;
          const pose = dockPose(moving, mName, to, tDef.dir && mDef.dir ? portDir(target, tName) : null);
          if (pose.x < 0 || pose.y < 0) continue;
          // Distancia efectiva: lo que hay que mover los puertos o, si la pieza sólo debe girar, lo que se mueve su centro.
          const dist = Math.min(reach, Math.hypot(pose.x - moving.x, pose.y - moving.y));
          if (dist > distance) continue;
          const [owner, other] = forward ? [object, target] : [target, object];
          const label = `Acoplado: ${object.label} [${mName}] ↔ ${target.label} [${tName}]`;
          candidates.push({
            dist, x: pose.x, y: pose.y, rotation: pose.rotation, target, fromPort: mName, toPort: tName, label, kind: rule.kind, rule, movingIsFrom: Boolean(forward),
            apply: () => {
              if (rule.key) (rule.owner === "to" ? other : owner)[rule.key] = rule.owner === "to" ? owner.id : other.id;
              if (pose.rotation !== (object.rotation || 0)) object.rotation = pose.rotation;
            },
          });
        }
    }
    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0] || null;
  }
  // Atracción si hay un acople válido a la vista; repulsión si el puerto más cercano no es compatible.
  function magneticProbe(object, x, y, objects, { attract = 80, repel = 56 } = {}) {
    const snap = magneticSnap(object, x, y, objects, attract);
    if (snap || !object) return { snap, repel: null };
    const moving = { ...object, x, y };
    let best = null;
    for (const target of objects) {
      if (target.id === object.id || target.hidden) continue;
      for (const [mName, mDef] of Object.entries(portDefs(moving))) {
        if (!isFlowPort(mDef)) continue;
        for (const [tName, tDef] of Object.entries(portDefs(target))) {
          if (!isFlowPort(tDef) || ruleFor(moving, mName, target, tName) || ruleFor(target, tName, moving, mName)) continue;
          const a = dockPort(moving, mName), b = dockPort(target, tName), dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist > repel || (best && dist >= best.dist)) continue;
          const len = dist || 1;
          best = { dist, target, fromPort: mName, toPort: tName, reason: incompatibleReason(moving, mName, target, tName), push: { x: (a.x - b.x) / len, y: (a.y - b.y) / len }, from: a, to: b };
        }
      }
    }
    return { snap: null, repel: best };
  }
  // Para resaltar durante el arrastre: puertos de los demás objetos y si aceptan alguno de los de `object`.
  function dockOffers(object, objects) {
    const offers = [];
    for (const target of objects) {
      if (target.id === object.id || target.hidden) continue;
      for (const [tName, tDef] of Object.entries(portDefs(target))) {
        let ok = false, reason = "";
        for (const [mName, mDef] of Object.entries(portDefs(object))) {
          if (ruleFor(object, mName, target, tName) || ruleFor(target, tName, object, mName)) { ok = true; break; }
          if (!reason && isFlowPort(mDef) && isFlowPort(tDef)) reason = incompatibleReason(object, mName, target, tName);
        }
        offers.push({ id: target.id, port: tName, ok, reason, role: tDef.role, medium: tDef.medium });
      }
    }
    return offers;
  }
  // Todos los enlaces vigentes con las coordenadas de sus dos bocas (una sola fuente para dibujo y rotura de enlaces).
  function links(objects) {
    const byId = new Map(objects.map((o) => [o.id, o])), out = [];
    const nearest = (o, names, point) =>
      names.map((n) => [n, dockPort(o, n)]).sort((a, b) => Math.hypot(a[1].x - point.x, a[1].y - point.y) - Math.hypot(b[1].x - point.x, b[1].y - point.y))[0][0];
    const push = (owner, key, from, to, fromPort, toPort, kind, branch = "a") => {
      const a = dockPort(from, fromPort), b = dockPort(to, toPort);
      out.push({ owner, key, from, to, fromPort, toPort, a, b, kind, branch, gap: Math.hypot(a.x - b.x, a.y - b.y) });
    };
    for (const o of objects) {
      const base = ["destinationId", "alternateId", "targetId"];
      for (const key of base) {
        const t = byId.get(o[key]);
        if (!t) continue;
        if (key === "alternateId" && o.type !== "diverter") continue;
        if (key === "targetId") {
          if (["mixer", "liquid_sensor"].includes(o.type)) continue;
          if (!LIQUID_FEED.concat(["water_source", "tank"]).includes(o.type)) continue;
          push(o, key, o, t, "out", t.type === "tank" ? nearest(t, ["in", "in_top"], dockPort(o, "out")) : "in", "liquid");
        } else {
          const fromPort = o.type === "diverter" ? (key === "alternateId" ? "out_b" : "out_a") : "out";
          if (portDef(o, fromPort) && portDef(t, "in")) push(o, key, o, t, fromPort, "in", "cargo", key === "alternateId" ? "b" : "a");
        }
      }
      const source = o.type === "pump" ? byId.get(o.sourceId) : null;
      if (source && portDef(source, "out")) push(o, "sourceId", source, o, "out", "in", "liquid");
    }
    return out;
  }
  // Enlaces del objeto movido que quedaron demasiado lejos: el acople se «despega».
  const looseLinks = (object, objects, max = 90) => links(objects).filter((l) => (l.owner.id === object.id || l.from.id === object.id || l.to.id === object.id) && l.gap > max);

  function attach(cargo, belt) {
    cargo.beltId = belt?.id || null;
    if (!belt) return;
    const local = toLocal(
      belt,
      cargo.x + cargo.width / 2,
      cargo.y + cargo.height / 2,
    );
    const pos = toWorld(
      belt,
      clamp(local.x, cargo.width / 2, belt.width - cargo.width / 2),
      -cargo.height / 2,
    );
    cargo.x = pos.x - cargo.width / 2;
    cargo.y = pos.y - cargo.height / 2;
    cargo.rotation = belt.rotation;
    cargo.z = Math.min(99, Math.max(cargo.z, belt.z + 1));
  }

  class PlantEngine {
    constructor(objects = [], options = {}) {
      this.silent = Boolean(options.silent);
      this.reset(objects);
    }
    reset(objects = this.objects) {
      // Filtrar piezas dinámicas autogeneradas en simulación previa para restaurar el plano limpio
      const cleanObjects = objects.filter((o) => !o.spawned);
      if (this.objects === objects && cleanObjects.length !== objects.length) {
        this.objects.length = 0;
        this.objects.push(...cleanObjects);
      } else {
        this.objects = cleanObjects;
      }
      this.states = new Map(
        this.objects.map((o) => [
          o.id,
          {
            pressed: false,
            latched: o.initial,
            tripped: false,
            x: o.x,
            y: o.y,
            active: false,
            passes: 0,
            detected: false,
            volume: (o.capacity * o.level) / 100,
            position: 0,
            stepIndex: 0,
            stepPrev: false,
            flow: 0,
            fault: "",
            beltId: o.beltId,
            holder: null,
            velocity: 0,
            rotation: o.rotation,
            stored: [],
            reserved: [],
            beltDistance: 0,
            spilled: 0,
            spillRate: 0,
            spillCascade: 0,
            drained: 0,
            sounding: false,
            red: false,
            amber: false,
            green: false,
            // Física térmica y fallas:
            temperature: 25,
            overheated: false,
            burned: false,
            runningDry: false,
            dryTime: 0,
            reverseShock: false,
            lastDirection: 0,
            jammed: false,
            jamCount: 0,
            // Elevador:
            doorPosition: 0,
            floorIndicator: 0,
            hazard: "",
            tripUntil: 0,
            carMoving: false,
            hallCalls: { 0: false, 1: false, 2: false },
            carCalls: { 0: false, 1: false, 2: false },
            // Dispensador (recurso autónomo):
            dispenseTimer: 0,
            dispenseIndex: 0,
            totalDispensed: 0,
            blocked: false,
            detectedColor: "",
            forced: false,
          },
        ]),
      );
      for (const o of this.objects) if (o.type === "tank") syncLayers(this.states.get(o.id), o.fluid);
      this.elapsed = 0;
    }
    state(id) {
      return this.states.get(id);
    }
    emergencyStopped() {
      return this.objects.some((o) => o.type === "emergency" && this.state(o.id)?.latched);
    }
    interact(id, action = "toggle", param = null) {
      const o = this.objects.find((o) => o.id === id),
        s = this.state(id);
      if (!o || !s) return;
      if (o.type === "elevator") {
        // Con un paro de emergencia enclavado la botonera no tiene energía: no registra llamadas.
        if (action === "hall_call") {
          if (!this.emergencyStopped()) s.hallCalls[param] = true;
          return;
        }
        if (action === "car_call") {
          if (!this.emergencyStopped()) s.carCalls[param] = true;
          return;
        }
      }
      if (action === "repair" || action === "reset_thermal") {
        s.burned = false;
        s.overheated = false;
        s.temperature = 25;
        s.fault = "";
        s.runningDry = false;
        s.dryTime = 0;
        s.reverseShock = false;
        return;
      }
      if (action === "dispense" && o.type === "dispenser") {
        this.emitBox(o);
        return;
      }
      if (["button_no", "button_nc", "game_pad", "game_cell"].includes(o.type))
        s.pressed = action === "press";
      else if (["sensor", "color_sensor", "liquid_sensor"].includes(o.type))
        s.forced = action === "press" ? true : action === "release" ? false : !s.forced;
      else if (o.type === "breaker") {
        if (action === "trip") {
          s.tripped = true;
          s.latched = false;
        } else {
          s.tripped = false;
          s.latched = !s.latched;
        }
      } else if (o.type === "emergency") s.latched = !s.latched;
      else if (o.type === "switch") s.latched = !s.latched;
    }
    release() {
      for (const s of this.states.values()) s.pressed = false;
    }
    // Banda que recibe la boca de la tolva (o undefined si cae al piso).
    mouthBelt(dispenser, boxWidth = 52) {
      const x = dispenser.x + (dispenser.width - boxWidth) / 2;
      return this.objects.find(
        (b) => b.type === "conveyor" && x + boxWidth > b.x && x < b.x + b.width && Math.abs(dispenser.y + dispenser.height - b.y) < 65,
      );
    }
    emitBox(dispenser) {
      const s = this.state(dispenser.id);
      if (!s) return null;
      let color = "#c99960";
      const colorMode = dispenser.dispenseColorMode || "mixed";
      if (colorMode === "carton") {
        color = "#c99960";
      } else if (colorMode === "red") {
        color = "#e53935";
      } else if (colorMode === "blue") {
        color = "#1e88e5";
      } else if (colorMode === "green") {
        color = "#43a047";
      } else if (colorMode === "gold") {
        color = "#f59e0b";
      } else {
        const colors = dispenser.dispenseColors && dispenser.dispenseColors.length
          ? dispenser.dispenseColors
          : ["#c99960", "#e53935", "#1e88e5", "#43a047", "#f59e0b"];
        color = colors[(s.dispenseIndex || 0) % colors.length];
        s.dispenseIndex = ((s.dispenseIndex || 0) + 1) % colors.length;
      }
      
      const sizes = {
        small: { w: 40, h: 36 },
        medium: { w: 52, h: 48 },
        large: { w: 64, h: 58 },
      };
      let sz = sizes[dispenser.dispenseSize] || sizes.medium;
      if (dispenser.dispenseSize === "mixed") {
        const pool = [sizes.small, sizes.medium, sizes.large];
        sz = pool[Math.floor(Math.random() * pool.length)];
      }
      const targetX = dispenser.x + (dispenser.width - sz.w) / 2;
      const belt = this.mouthBelt(dispenser, sz.w);
      const targetY = belt ? belt.y - sz.h : dispenser.y + dispenser.height + 4;

      // Comprobar si la boca de caída ya está ocupada por una caja que no ha despejado
      const isBlocked = this.objects.some((c) => {
        if (c.type !== "cargo") return false;
        const cs = this.state(c.id);
        if (!cs) return false;
        const cx = cs.x != null ? cs.x : c.x;
        const cy = cs.y != null ? cs.y : c.y;
        return (
          Math.abs(cx - targetX) < sz.w * 0.82 &&
          Math.abs(cy - targetY) < sz.h * 0.82
        );
      });
      if (isBlocked) {
        s.blocked = true;
        return null;
      }
      s.blocked = false;

      // Reciclar cajas antiguas si se supera el tope dinámico (máx 50 cajas simultáneas)
      const dynamicBoxes = this.objects.filter((o) => o.type === "cargo" && o.spawned);
      if (dynamicBoxes.length >= 50) {
        const oldest = dynamicBoxes[0];
        const idx = this.objects.indexOf(oldest);
        if (idx !== -1) this.objects.splice(idx, 1);
        this.states.delete(oldest.id);
      }

      const colorLabel =
        color === "#c99960" ? "Cartón" :
        color === "#e53935" ? "Roja" :
        color === "#1e88e5" ? "Azul" :
        color === "#43a047" ? "Verde" :
        color === "#f59e0b" ? "Dorada" : "Color";

      const newBox = create("cargo", {
        label: `Caja ${colorLabel}`,
        color,
        width: sz.w,
        height: sz.h,
        x: targetX,
        y: targetY,
        z: 8,
        spawned: true,
      });

      if (belt) {
        newBox.beltId = belt.id;
      }

      this.objects.push(newBox);
      this.states.set(newBox.id, {
        pressed: false,
        latched: false,
        tripped: false,
        x: newBox.x,
        y: newBox.y,
        active: false,
        passes: 0,
        detected: false,
        volume: 0,
        position: 0,
        flow: 0,
        fault: "",
        beltId: newBox.beltId,
        holder: null,
        velocity: 0,
        rotation: 0,
        stored: [],
        spilled: 0,
        spillRate: 0,
        spillCascade: 0,
        drained: 0,
        sounding: false,
        red: false,
        amber: false,
        green: false,
        temperature: 25,
        overheated: false,
        burned: false,
        runningDry: false,
        dryTime: 0,
        reverseShock: false,
        lastDirection: 0,
        jammed: false,
        jamCount: 0,
        doorPosition: 0,
        floorIndicator: 0,
        hallCalls: { 0: false, 1: false, 2: false },
        carCalls: { 0: false, 1: false, 2: false },
        dispenseTimer: 0,
        dispenseIndex: 0,
        lastPulse: false,
        detectedColor: "",
      });

      if (!this.silent && typeof window !== "undefined" && window.PlantAudio?.soundThud) window.PlantAudio.soundThud();
      return newBox;
    }
    inputs() {
      const values = {};
      for (const o of this.objects) {
        const s = this.state(o.id);
        if (!s) continue;
        if (o.type === "tank") {
          if (o.lowAddress)
            values[o.lowAddress] = (s.volume / o.capacity) * 100 >= o.low;
          if (o.highAddress)
            values[o.highAddress] = (s.volume / o.capacity) * 100 >= o.high;
        }
        if (
          ["elevator", "cylinder", "garage", "pallet_lift", "arm", "game_track", "game_gate"].includes(
            o.type,
          )
        ) {
          if (o.lowAddress) values[o.lowAddress] = s.position <= 0.01;
          if (o.highAddress) values[o.highAddress] = s.position >= 1;
          if (o.middleAddress)
            values[o.middleAddress] = Math.abs(s.position - 0.5) < 0.035;
        }
        if (o.type === "elevator") {
          if (o.call0Address) values[o.call0Address] = Boolean(s.hallCalls[0]);
          if (o.call1Address) values[o.call1Address] = Boolean(s.hallCalls[1]);
          if (o.call2Address) values[o.call2Address] = Boolean(s.hallCalls[2]);
          if (o.car0Address) values[o.car0Address] = Boolean(s.carCalls[0]);
          if (o.car1Address) values[o.car1Address] = Boolean(s.carCalls[1]);
          if (o.car2Address) values[o.car2Address] = Boolean(s.carCalls[2]);
          if (o.doorAddress) values[o.doorAddress] = s.doorPosition >= 0.85;
          if (o.doorClosedAddress) values[o.doorClosedAddress] = s.doorPosition <= 0.02;
        }
        if (o.spillAddress) values[o.spillAddress] = s.spillRate > 0;
        if (o.faultAddress) values[o.faultAddress] = Boolean(s.burned || s.fault);
        if (o.presenceAddress)
          values[o.presenceAddress] = this.objects.some(
            (c) => c.type === "cargo" && this.state(c.id)?.holder === o.id && !this.state(c.id)?.transit,
          );
        if (o.fullAddress) values[o.fullAddress] = s.stored.length >= o.slots;
        if (!CATALOG[o.type].input) continue;
        const value = ["button_no", "game_pad", "game_cell"].includes(o.type)
          ? s.pressed
          : o.type === "button_nc"
            ? !s.pressed
            : o.type === "emergency"
              ? !s.latched
              : o.type === "breaker"
                ? s.latched && !s.tripped
                : ["sensor", "color_sensor", "liquid_sensor"].includes(o.type)
                  ? Boolean(s.forced || s.detected)
                  : s.latched;
        values[o.address] = Boolean(values[o.address] || value);
        s.active = value;
      }
      return values;
    }
    transfer(cargo, destination) {
      const s = this.state(cargo.id);
      if (!s || s.transit) return false;
      const from = { x:s.x, y:s.y, rotation:s.rotation };
      const route = [];
      if (!this.placeCargo(cargo, destination, new Set(), route)) return false;
      const end = { x:s.x, y:s.y, rotation:s.rotation };
      const holder = this.objects.find(o=>o.id===s.holder);
      if (holder?.type === 'rack') {
        const rack = this.state(holder.id);
        rack.stored = rack.stored.filter(id=>id!==cargo.id);
        rack.reserved.push(cargo.id);
      }
      const points = [from,...route,end];
      const lengths = points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
      const distance = lengths.reduce((a,b)=>a+b,0);
      s.transit = { points, lengths, distance, elapsed:0,
        duration:Math.max(.12,distance/350), holder:s.holder };
      Object.assign(s,from);
      return true;
    }
    placeCargo(cargo, destination, visited = new Set(), route = []) {
      if (!destination || visited.has(destination.id)) return false;
      visited.add(destination.id);
      const s = this.state(cargo.id),
        d = this.state(destination.id);
      if (!s || !d) return false;

      if (destination.type === "diverter") {
        const targetId = d.active
          ? destination.alternateId
          : destination.destinationId;
        let nextTarget = this.objects.find((o) => o.id === targetId);
        // Fallback de proximidad: buscar receptor adyacente a la vía activa
        const exit = dockPort(destination, d.active ? 'out_b' : 'out_a');
        const entry = dockPort(destination, 'in');
        const laneY = exit.y, exitX = exit.x;
        route.push({x:entry.x-cargo.width/2,y:entry.y-cargo.height/2,rotation:destination.rotation},
          {x:exit.x-cargo.width/2,y:exit.y-cargo.height/2,rotation:destination.rotation});
        if (!nextTarget) {
          nextTarget = this.objects.find((o) => {
            if (
              o.id === destination.id ||
              o.id === cargo.id ||
              o.type === "cargo"
            )
              return false;
            if (!["conveyor", "chute", "rack", "pallet_lift"].includes(o.type))
              return false;
            const targetInY = o.y + (o.type === "chute" ? 14 : o.height * 0.5);
            return (
              Math.abs(o.x - exitX) < 95 && Math.abs(targetInY - laneY) < 85
            );
          });
          if (nextTarget) {
            if (d.active) destination.alternateId = nextTarget.id;
            else destination.destinationId = nextTarget.id;
          }
        }
        if (nextTarget) {
          return this.placeCargo(cargo, nextTarget, visited, route);
        }
        // Si no hay receptor conectado, permitir salida de la vía sin atascar cinta previa
        s.holder = null;
        s.beltId = null;
        s.x = exitX - cargo.width / 2;
        s.y = laneY - cargo.height / 2;
        s.velocity = 0;
        return true;
      }

      if (destination.type === "chute") {
        s.holder = destination.id;
        s.beltId = null;
        s.velocity = 60;
        s.rotation = destination.rotation + 16;
        const p = toWorld(destination, 10+cargo.width/2, 14+cargo.height/2);
        s.x = p.x-cargo.width/2;
        s.y = p.y-cargo.height/2;
        return true;
      }

      if (destination.type === "rack") {
        if (d.stored.length + d.reserved.length >= destination.slots) return false;
        if (!d.stored.includes(cargo.id)) d.stored.push(cargo.id);
        s.holder = destination.id;
        s.beltId = null;
        s.velocity = 0;
        s.rotation = destination.rotation;
        const i = d.stored.indexOf(cargo.id) + d.reserved.length,
          cols = destination.slots <= 4 ? 2 : 3,
          rows = Math.ceil(destination.slots / cols);
        const cellW = (destination.width-16-4*(cols-1))/cols;
        const cellH = (destination.height-32-4*(rows-1))/rows;
        const p = toWorld(destination, 8+(i%cols)*(cellW+4)+cellW/2,
          24+(rows-1-Math.floor(i/cols))*(cellH+4)+cellH-4-cargo.height/2);
        s.x = p.x-cargo.width/2; s.y = p.y-cargo.height/2;
        return true;
      }
      if (destination.type === "pallet_lift") {
        if (
          this.objects.some(
            (o) =>
              o.type === "cargo" &&
              o.id !== cargo.id &&
              this.state(o.id)?.holder === destination.id,
          )
        )
          return false;
        s.holder = destination.id;
        s.beltId = null;
        s.velocity = 0;
        s.rotation = destination.rotation;
        const p = toWorld(destination,destination.width/2,
          destination.height-24-d.position*(destination.height-40)-cargo.height/2);
        s.x = p.x-cargo.width/2; s.y = p.y-cargo.height/2;
        return true;
      }
      if (destination.type === "conveyor") {
        s.holder = null;
        s.beltId = destination.id;
        s.velocity = 0;
        s.rotation = destination.rotation;
        const p = toWorld(
          destination,
          destination.speed >= 0
            ? cargo.width / 2
            : destination.width - cargo.width / 2,
          -cargo.height / 2,
        );
        s.x = p.x - cargo.width / 2;
        s.y = p.y - cargo.height / 2;
        s.passes++;
        return true;
      }
      return false;
    }
    transport(dt, read) {
      const cargo = this.objects.filter((o) => o.type === "cargo"),
        byId = (id) => this.objects.find((o) => o.id === id);
      const inTransit = new Set();
      for (const c of cargo) {
        const s=this.state(c.id), t=s?.transit;
        if (!t) continue;
        inTransit.add(c.id);
        t.elapsed=Math.min(t.duration,t.elapsed+dt);
        let distance=t.distance*t.elapsed/t.duration, segment=0;
        while(segment<t.lengths.length-1&&distance>t.lengths[segment])distance-=t.lengths[segment++];
        const a=t.points[segment],b=t.points[segment+1];
        const u=t.lengths[segment]>0?clamp(distance/t.lengths[segment],0,1):1;
        s.x=a.x+(b.x-a.x)*u;s.y=a.y+(b.y-a.y)*u;
        const turn=((b.rotation-a.rotation+540)%360)-180;
        s.rotation=a.rotation+turn*u;
        if(t.elapsed>=t.duration){
          Object.assign(s,t.points.at(-1));
          const rack=byId(t.holder);
          if(rack?.type==='rack'){
            const r=this.state(rack.id);r.reserved=r.reserved.filter(id=>id!==c.id);
            if(!r.stored.includes(c.id))r.stored.push(c.id);
          }
          s.transit=null;
          if(!this.silent&&typeof window!=='undefined'&&['rack','chute','pallet_lift'].includes(rack?.type))window.PlantAudio?.soundThud?.();
        }
      }

      // Chutes deslizan y evacuan piezas
      for (const chute of this.objects.filter((o) => o.type === "chute")) {
        const inChute = cargo.filter((c) => !inTransit.has(c.id) && this.state(c.id)?.holder === chute.id);
        const cState = this.state(chute.id);
        if (cState.discarded == null) cState.discarded = 0;
        for (const c of inChute) {
          const s = this.state(c.id);
          s.velocity = (s.velocity || 60) + 420 * dt;
          const local = toLocal(chute,s.x+c.width/2,s.y+c.height/2);
          local.x += s.velocity*dt*.85;local.y += s.velocity*dt*.65;
          const world = toWorld(chute,local.x,local.y);
          s.x=world.x-c.width/2;s.y=world.y-c.height/2;
          s.rotation = chute.rotation+16;
          if (
            local.x >= chute.width - c.width/2 - 6 ||
            local.y >= chute.height - c.height/2 - 6
          ) {
            cState.discarded++;
            if (!this.silent && typeof window !== "undefined" && window.PlantAudio?.soundThud)
              window.PlantAudio.soundThud();
            // Descartar pieza del escenario
            const idx = this.objects.indexOf(c);
            if (idx !== -1) this.objects.splice(idx, 1);
            this.states.delete(c.id);
          }
        }
      }

      // Brazos robóticos
      for (const arm of this.objects.filter((o) => o.type === "arm")) {
        const a = this.state(arm.id),
          theta =
            ((arm.rotation + (a.position - 0.5) * arm.angle) * Math.PI) / 180;
        const tip = {
          x: arm.x + arm.width / 2 + Math.cos(theta) * arm.width * 0.65,
          y: arm.y + arm.height / 2 + Math.sin(theta) * arm.width * 0.65,
        };
        const grip = arm.gripAddress && read(arm.gripAddress);
        let held = cargo.find((o) => this.state(o.id)?.holder === arm.id);
        if (!held && grip)
          held = cargo.find((o) => {
            const s = this.state(o.id);
            return (
              s &&
              !s.holder && !s.transit &&
              Math.hypot(
                s.x + o.width / 2 - tip.x,
                s.y + o.height / 2 - tip.y,
              ) < 55
            );
          });
        if (held) {
          const s = this.state(held.id);
          if (grip) {
            const angle=theta*180/Math.PI;
            if(s.holder!==arm.id)s.gripOffset=s.rotation-angle;
            s.holder = arm.id;
            s.beltId = null;
            s.x = tip.x - held.width / 2;
            s.y = tip.y - held.height / 2;
            s.rotation = angle+(s.gripOffset||0);
            s.velocity = 0;
          } else {
            s.holder = null;
            s.velocity = 0;
          }
        }
      }

      for (const c of cargo) {
        const s = this.state(c.id);
        if (!s || inTransit.has(c.id)) continue;
        const holder = byId(s.holder);
        if (holder) {
          if (holder.type === "pallet_lift") {
            const h = this.state(holder.id);
            const p = toWorld(holder,holder.width/2,
              holder.height-24-h.position*(holder.height-40)-c.height/2);
            s.x=p.x-c.width/2;s.y=p.y-c.height/2;s.rotation=holder.rotation;
            // La pieza pasa a la banda de salida cuando la plataforma llega al tope, igual que dispara el final de carrera alto.
            if (h.position >= 1 && holder.destinationId)
              this.transfer(c, byId(holder.destinationId));
          }
          continue;
        }
        const belt = byId(s.beltId);
        if (belt) {
          if (!this.state(belt.id)?.active) continue;
          const p = toLocal(belt, s.x + c.width / 2, s.y + c.height / 2),
            min = c.width / 2,
            max = belt.width - c.width / 2;

          p.x += belt.speed * dt;

          if (p.x > max || p.x < min) {
            let targetDest = belt.destinationId ? byId(belt.destinationId) : null;
            if (!targetDest && belt.speed >= 0) {
              const exitWorld = toWorld(belt, belt.width, 0);
              targetDest = this.objects.find((o) => {
                if (o.id === belt.id || o.type === "cargo") return false;
                if (!["conveyor", "diverter", "chute", "rack", "pallet_lift"].includes(o.type))
                  return false;
                const entryY = o.y + (o.type === "diverter" ? o.height * 0.5 : o.type === "chute" ? 14 : o.height * 0.5);
                return Math.abs(o.x - exitWorld.x) < 85 && Math.abs(entryY - exitWorld.y) < 75;
              });
              if (targetDest) {
                belt.destinationId = targetDest.id;
              }
            }

            if (targetDest) {
              if (this.transfer(c, targetDest)) continue;
              p.x = clamp(p.x, min, max);
              this.state(belt.id).jammed = true;
            } else if (belt.loop) {
              const span = max - min;
              if (span > 0) p.x = min + ((((p.x - min) % span) + span) % span);
              s.passes++;
            } else {
              s.beltId = null;
              s.velocity = 0;
              p.x =
                belt.speed >= 0
                  ? belt.width + c.width / 2 + 2
                  : -c.width / 2 - 2;
            }
          }
          const w = toWorld(belt, p.x, -c.height / 2);
          s.x = w.x - c.width / 2;
          s.y = w.y - c.height / 2;
          s.rotation = belt.rotation;
          continue;
        }

        // Gravedad y caída
        const oldBottom = s.y + c.height;
        s.velocity += 680 * dt;
        s.y += s.velocity * dt;
        s.rotation = 0;

        for (const target of this.objects.filter(
          (o) =>
            ["conveyor", "pallet_lift", "rack", "chute"].includes(o.type) &&
            Math.abs(o.rotation) < 0.01,
        )) {
          const top =
            target.type === "pallet_lift"
              ? target.y +
                target.height -
                24 -
                this.state(target.id).position * (target.height - 40)
              : target.type === "rack"
                ? target.y + target.height - 20
                : target.type === "chute"
                  ? target.y + 14
                  : target.y;
          if (
            s.x + c.width > target.x &&
            s.x < target.x + target.width &&
            oldBottom <= top + 25 &&
            s.y + c.height >= top
          ) {
            if (target.type === "conveyor") {
              s.beltId = target.id;
              s.y = top - c.height;
              s.velocity = 0;
              s.x = clamp(s.x, target.x, target.x + target.width - c.width);
              if (!this.silent && typeof window !== "undefined" && window.PlantAudio?.soundThud) window.PlantAudio.soundThud();
            } else if (target.type === "chute") {
              this.transfer(c, target);
            } else if (
              this.transfer(c, target) &&
              target.type === "pallet_lift"
            ) {
              s.x = target.x + (target.width - c.width) / 2;
              s.y = top - c.height;
            }
            break;
          }
        }
        const floor = Math.max(
          720,
          ...this.objects
            .filter((o) => o.type !== "cargo")
            .map((o) => o.y + o.height + 80),
        );
        if (s.y + c.height > floor) {
          s.y = floor - c.height;
          s.velocity = 0;
        }
      }

      // Encolamiento en bandas transportadoras: las cajas posteriores se detienen tras las anteriores
      for (const belt of this.objects.filter((o) => o.type === "conveyor")) {
        const beltBoxes = cargo.filter(
          (c) => this.state(c.id)?.beltId === belt.id && !this.state(c.id)?.holder && !this.state(c.id)?.transit && !inTransit.has(c.id),
        );
        if (beltBoxes.length > 1) {
          const list = beltBoxes.map((c) => {
            const cs = this.state(c.id);
            const lp = toLocal(belt, cs.x + c.width / 2, cs.y + c.height / 2);
            return { c, cs, lx: lp.x, w: c.width };
          });
          if (belt.speed >= 0) {
            list.sort((a, b) => b.lx - a.lx);
            for (let i = 1; i < list.length; i++) {
              const ahead = list[i - 1];
              const curr = list[i];
              const maxAllowed = ahead.lx - (curr.w / 2 + ahead.w / 2 + 3);
              if (curr.lx > maxAllowed) {
                curr.lx = maxAllowed;
                const w = toWorld(belt, curr.lx, -curr.c.height / 2);
                curr.cs.x = w.x - curr.c.width / 2;
                curr.cs.y = w.y - curr.c.height / 2;
              }
            }
          } else {
            list.sort((a, b) => a.lx - b.lx);
            for (let i = 1; i < list.length; i++) {
              const ahead = list[i - 1];
              const curr = list[i];
              const minAllowed = ahead.lx + (curr.w / 2 + ahead.w / 2 + 3);
              if (curr.lx < minAllowed) {
                curr.lx = minAllowed;
                const w = toWorld(belt, curr.lx, -curr.c.height / 2);
                curr.cs.x = w.x - curr.c.width / 2;
                curr.cs.y = w.y - curr.c.height / 2;
              }
            }
          }
        }
      }

      // FÍSICA DE CUERPOS SÓLIDOS: REPULSIÓN DE PERÍMETROS Y AMONTONAMIENTO REAL
      // Dos cajas nunca deben penetrarse o quedar una detrás de otra sin verse.
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < cargo.length; i++) {
          const cA = cargo[i];
          const sA = this.state(cA.id);
          if (!sA || sA.holder || sA.transit || inTransit.has(cA.id)) continue;

          for (let j = i + 1; j < cargo.length; j++) {
            const cB = cargo[j];
            const sB = this.state(cB.id);
            if (!sB || sB.holder || sB.transit || inTransit.has(cB.id)) continue;

            const leftA = sA.x, rightA = sA.x + cA.width, topA = sA.y, bottomA = sA.y + cA.height;
            const leftB = sB.x, rightB = sB.x + cB.width, topB = sB.y, bottomB = sB.y + cB.height;

            const ox = Math.min(rightA, rightB) - Math.max(leftA, leftB);
            const oy = Math.min(bottomA, bottomB) - Math.max(topA, topB);

            if (ox > 0.5 && oy > 0.5) {
              const onBeltA = Boolean(sA.beltId);
              const onBeltB = Boolean(sB.beltId);

              if (oy < ox && !onBeltA && !onBeltB) {
                // Apilamiento vertical o deslizamiento
                if (sA.y < sB.y) {
                  sA.y = topB - cA.height;
                  sA.velocity = 0;
                  const centerOffset = (sA.x + cA.width / 2) - (sB.x + cB.width / 2);
                  if (Math.abs(centerOffset) > 2) {
                    sA.x += Math.sign(centerOffset) * 16 * dt;
                  }
                } else {
                  sB.y = topA - cB.height;
                  sB.velocity = 0;
                  const centerOffset = (sB.x + cB.width / 2) - (sA.x + cA.width / 2);
                  if (Math.abs(centerOffset) > 2) {
                    sB.x += Math.sign(centerOffset) * 16 * dt;
                  }
                }
              } else {
                // Separación horizontal a lo largo del perímetro
                const pushDist = ox + 1;
                if (onBeltA && !onBeltB) {
                  sB.x += sA.x < sB.x ? pushDist : -pushDist;
                } else if (!onBeltA && onBeltB) {
                  sA.x += sA.x < sB.x ? -pushDist : pushDist;
                } else if (!onBeltA && !onBeltB) {
                  const half = pushDist / 2;
                  if (sA.x <= sB.x) {
                    sA.x -= half;
                    sB.x += half;
                  } else {
                    sA.x += half;
                    sB.x -= half;
                  }
                }
              }
            }
          }
        }
      }

      // Cilindro empujador
      for (const cyl of this.objects.filter((o) => o.type === "cylinder")) {
        const a = this.state(cyl.id);
        if (!a || !read(cyl.address) || a.fault) continue;
        const nose = toWorld(
          cyl,
          cyl.width * (0.45 + 0.5 * a.position),
          cyl.height * 0.5,
        );
        for (const c of cargo) {
          const s = this.state(c.id);
          if (!s || s.holder || s.transit || inTransit.has(c.id)) continue;
          if (
            Math.abs(s.x + c.width / 2 - nose.x) < c.width / 2 + 18 &&
            Math.abs(s.y + c.height / 2 - nose.y) <
              c.height / 2 + cyl.height * 0.25
          ) {
            const angle = (cyl.rotation * Math.PI) / 180;
            s.x += (Math.cos(angle) * cyl.width * 0.5 * dt) / cyl.travel;
            s.y += (Math.sin(angle) * cyl.width * 0.5 * dt) / cyl.travel;
            s.beltId = null;
          }
        }
      }
    }
    // Elevador con puertas por mando: la cabina sólo se mueve con la puerta cerrada y la puerta sólo se abre a nivel de piso.
    // Mandar lo contrario no daña el equipo, pero es una falla de seguridad: el enclavamiento lo impide o el freno de emergencia detiene la cabina.
    elevatorManual(o, s, moving, dt, read) {
      const FAULTS = ["Enclavamiento: la cabina no sale con la puerta abierta", "Freno de emergencia: puerta abierta con la cabina en movimiento", "Puerta: abrir y cerrar a la vez"];
      if (FAULTS.includes(s.fault)) s.fault = "";
      s.hazard = "";
      const open = Boolean(o.doorOpenAddress && read(o.doorOpenAddress)), close = Boolean(o.doorCloseAddress && read(o.doorCloseAddress));
      const atFloor = s.position <= 0.02 || Math.abs(s.position - 0.5) <= 0.035 || s.position >= 0.98;
      if (open && close) {
        s.hazard = "door-conflict";
        s.fault = FAULTS[2];
      } else if (open) {
        if (!atFloor || s.carMoving) {
          s.hazard = "door-moving";
          s.tripUntil = this.elapsed + 3;
        }
        s.doorPosition = clamp(s.doorPosition + 1.6 * dt, 0, 1);
      } else if (close) s.doorPosition = clamp(s.doorPosition - 1.6 * dt, 0, 1);
      const braking = s.tripUntil > this.elapsed;
      if (braking) {
        s.hazard ||= "brake";
        s.fault = FAULTS[1];
      }
      s.carMoving = false;
      if (moving !== 0 && !braking) {
        if (s.doorPosition > 0.03) {
          s.hazard = "move-door-open";
          s.fault = FAULTS[0];
        } else {
          s.position = clamp(s.position + (moving * dt) / o.travel, 0, 1);
          s.carMoving = true;
        }
      }
      if (atFloor && s.doorPosition >= 0.5) {
        const floor = s.position <= 0.02 ? 0 : s.position >= 0.98 ? 2 : 1;
        s.hallCalls[floor] = false;
        s.carCalls[floor] = false;
      }

    }
    // Recorre targetId desde `start` hasta un depósito; una válvula cerrada o un enlace roto cortan el paso.
    route(start, read) {
      const route = [], seen = new Set([start.id]);
      let cursor = start, target = null, blocked = false;
      while (cursor.targetId) {
        const next = this.objects.find((o) => o.id === cursor.targetId);
        if (!next || seen.has(next.id)) { blocked = true; break; }
        seen.add(next.id);
        route.push(next);
        if (next.type === "tank") { target = next; break; }
        if (!["pipe", "pipe_elbow", "valve"].includes(next.type) || (next.type === "valve" && !read(next.address))) { blocked = true; break; }
        cursor = next;
      }
      return { route, target, blocked };
    }
    // Depósito que agita cada mezcladora: el enlace explícito manda; si falta, el que tiene la tapa bajo su brida.
    mixerTank(mixer) {
      const linked = mixer.targetId && this.objects.find((o) => o.id === mixer.targetId && o.type === "tank");
      if (linked) return linked;
      const flange = dockPort(mixer, "mount");
      return this.objects.find((t) => t.type === "tank" && Math.hypot(flange.x - dockPort(t, "top").x, flange.y - dockPort(t, "top").y) < 70) || null;
    }
    // Un solo solucionador para bombas, fuentes a presión y desagües por gravedad: conserva volumen y arrastra la composición.
    hydraulics(dt, read) {
      const stirred = new Set();
      for (const m of this.objects) if (m.type === "mixer" && this.state(m.id)?.active) stirred.add(this.mixerTank(m)?.id);
      for (const o of this.objects) {
        const st = this.state(o.id);
        if (st && ["pipe", "pipe_elbow", "valve", "pump", "water_source", "tank"].includes(o.type)) { st.fluidComp = null; st.outflow = 0; st.inflow = 0; }
        if (st && o.type === "tank") { st.inflowPort = ""; st.draining = false; st.blockedDrain = false; st.stirred = false; }
      }
      // Entrega `amount` desde la fuente por la ruta; devuelve el volumen realmente movido.
      const deliver = (start, source, amount, route, target, sourceFluid) => {
        const ts = this.state(target.id), free = Math.max(0, target.capacity - ts.volume);
        if (!target.overflow) amount = Math.min(amount, free);
        amount = Math.max(0, amount);
        if (amount <= 1e-12) return 0;
        const comp = !source ? { water: amount } : source.type === "tank" ? takeLiquid(this.state(source.id), amount, source.fluid) : { [sourceFluid]: amount };
        const moved = compVolume(comp);
        if (moved <= 1e-12) return 0;
        const retained = Math.min(moved, free), spill = moved - retained, rate = dt ? moved / dt : 0, hex = colorOf(comp);
        if (retained > 0) addLiquid(ts, compScale(comp, retained / moved), target.fluid, stirred.has(target.id));
        if (spill > 0) {
          ts.spilled += spill;
          ts.spillRate += rate * (spill / moved);
          ts.spillColor = hex;
        }
        ts.inflow += rate;
        ts.inflowColor = hex;
        const from = dockPort(route.length > 1 ? route.at(-2) : start, "out");
        ts.inflowPort = ["in", "in_top"].sort((a, b) => Math.hypot(dockPort(target, a).x - from.x, dockPort(target, a).y - from.y) - Math.hypot(dockPort(target, b).x - from.x, dockPort(target, b).y - from.y))[0];
        for (const item of [start, ...route.slice(0, -1)]) {
          const is = this.state(item.id);
          if (!is) continue;
          is.flow += rate;
          is.fluidComp = comp;
          is.fluidColor = hex;
        }
        if (source) {
          const ss = this.state(source.id);
          if (source !== start) ss.flow += rate;
          ss.outflow += rate;
          if (source.type === "water_source") ss.fluidColor = FLUIDS[sourceFluid]?.hex || FLUIDS.water.hex;
        }
        return moved;
      };

      for (const pump of this.objects.filter((o) => o.type === "pump")) {
        const s = this.state(pump.id);
        if (!s) continue;
        const active = read(pump.address) && !s.burned;
        if (!active) {
          s.runningDry = false;
          s.dryTime = 0;
          s.flow = 0;
          s.temperature = Math.max(25, s.temperature - 3.5 * dt);
          s.overheated = s.temperature > 80;
          continue;
        }
        const { route, target, blocked } = this.route(pump, read);
        let hasWater = true, available = Infinity, source = null;
        if (pump.sourceId) {
          source = this.objects.find((o) => o.id === pump.sourceId && ["tank", "water_source"].includes(o.type));
          if (!source) { hasWater = false; available = 0; }
          else if (source.type === "tank") {
            const ss = this.state(source.id);
            hasWater = Boolean(ss && ss.volume > 0);
            available = ss ? Math.max(0, ss.volume) : 0;
          }
        }
        if (!hasWater) {
          // Marcha en seco: sin líquido que lubrique y enfríe, la bomba se calienta hasta quemarse.
          s.runningDry = true;
          s.dryTime += dt;
          s.temperature = Math.min(130, s.temperature + 20 * dt);
          s.overheated = s.temperature > 80;
          if (s.dryTime > 5 || s.temperature > 105) {
            s.burned = true;
            s.fault = "Bomba averiada: marcha en seco sin agua";
          }
          s.flow = 0;
        } else if (blocked) {
          // Descarga cerrada: la bomba empuja contra un muro y se sobrecalienta más despacio.
          s.runningDry = false;
          s.dryTime = 0;
          s.temperature = Math.min(130, s.temperature + 16 * dt);
          s.overheated = s.temperature > 80;
          if (s.temperature > 105) {
            s.burned = true;
            s.fault = "Bomba averiada: sobrepresión por válvula cerrada";
          }
          s.flow = 0;
        } else if (target && (!source || source.id !== target.id)) {
          s.runningDry = false;
          s.dryTime = 0;
          s.temperature = Math.max(30, s.temperature - 3 * dt);
          s.overheated = false;
          deliver(pump, source, Math.min(pump.rate * dt, available), route, target, source?.fluid || "water");
        } else s.flow = 0;
      }

      // Acometida a presión: una fuente conectada por tuberías y válvulas abiertas llena sin bomba.
      for (const src of this.objects.filter((o) => o.type === "water_source" && o.targetId)) {
        const { route, target, blocked } = this.route(src, read);
        if (target && !blocked) deliver(src, src, src.rate * dt, route, target, src.fluid || "water");
      }

      // Desagüe de fondo: con la salida enlazada pasa al depósito siguiente; sin enlace cae al piso.
      for (const tank of this.objects.filter((o) => o.type === "tank" && o.reverseAddress && read(o.reverseAddress))) {
        const s = this.state(tank.id);
        if (!s) continue;
        s.draining = true;
        if (s.volume <= 1e-9) continue;
        const want = Math.min(s.volume, tank.rate * dt);
        if (tank.targetId) {
          const { route, target, blocked } = this.route(tank, read);
          if (!target || blocked || target.id === tank.id) { s.blockedDrain = true; continue; }
          deliver(tank, tank, want, route, target, "water");
        } else {
          const comp = takeLiquid(s, want, tank.fluid), moved = compVolume(comp);
          s.drained += moved;
          s.outflow += dt ? moved / dt : 0;
          s.drainColor = colorOf(comp);
        }
      }
      for (const o of this.objects) {
        const st = o.type === "tank" ? this.state(o.id) : null;
        if (st) st.spillCascade = st.spillRate > 0 ? Math.min(1, st.spillRate / 8 + 0.3) : 0;
      }
    }
    // Las paletas sumergidas igualan los colores del depósito que agitan.
    stirring(dt) {
      for (const o of this.objects) {
        const st = o.type === "tank" ? this.state(o.id) : null;
        if (st) st.hasMixer = false;
      }
      for (const mixer of this.objects.filter((o) => o.type === "mixer")) {
        const s = this.state(mixer.id);
        if (!s) continue;
        const tank = this.mixerTank(mixer), ts = tank && this.state(tank.id);
        s.stirring = false;
        s.dry = false;
        if (ts) ts.hasMixer = true;
        if (!s.active || !ts) continue;
        s.dry = ts.volume / tank.capacity < 0.12;
        s.stirring = !s.dry;
        if (!s.dry) { stirLayers(ts, dt, mixer.mixTime); ts.stirred = true; }
      }
    }
    // Qué líquido ve un detector: la capa de la pared del depósito a su altura o lo que circula por la tubería.
    liquidReading(sensor) {
      const mount = dockPort(sensor, "mount");
      let target = sensor.targetId && this.objects.find((o) => o.id === sensor.targetId);
      if (!target) {
        target = this.objects.find((o) => {
          if (o.type === "tank") {
            const local = toLocal(o, mount.x, mount.y), v = tankVessel(o);
            return local.x > v.x - 30 && local.x < v.x + v.w + 30 && local.y > v.y - 4 && local.y < v.y + v.h + 4;
          }
          if (["pipe", "pipe_elbow", "valve"].includes(o.type)) {
            const p = dockPort(o, "sense");
            return Math.hypot(p.x - mount.x, p.y - mount.y) < 36;
          }
          return false;
        });
      }
      if (!target) return { family: "none", hex: "" };
      const ts = this.state(target.id);
      if (!ts) return { family: "none", hex: "" };
      let comp = null;
      if (target.type === "tank") {
        const v = tankVessel(target), local = toLocal(target, mount.x, mount.y);
        const height = clamp(1 - (local.y - v.y) / v.h, 0, 1), below = height * target.capacity;
        if (below > ts.volume) return { family: "none", hex: "" };
        let cum = 0;
        for (const l of syncLayers(ts, target.fluid)) {
          cum += l.v;
          comp = l.comp;
          if (below <= cum + 1e-9) break;
        }
      } else if (ts.flow > 0) comp = ts.fluidComp;
      return comp ? { family: familyOf(comp), hex: colorOf(comp) } : { family: "none", hex: "" };
    }

    tick(dt, read) {
      dt = clamp(dt, 0, 0.1);
      this.elapsed += dt;

      // 1. Lectura de actuadores de salida
      for (const o of this.objects) {
        if (CATALOG[o.type].output) {
          const s = this.state(o.id);
          if (s) s.active = Boolean(read(o.address)) && !s.burned;
          if (s && o.type === 'conveyor') {
            s.jammed = false;
            if (s.active) s.beltDistance += o.speed * dt;
          }
        }
      }

      // Arcade actuators: only movement and endpoint sensors; no score or game rules.
      for (const o of this.objects) {
        if (o.type !== "game_track" && o.type !== "game_gate") continue;
        const s = this.state(o.id);
        if (!s) continue;
        if (o.type === "game_track" && o.reverseAddress && read(o.reverseAddress)) {
          s.position = 0;
          s.stepIndex = 0;
          // A held button must be released before it can create a new step.
          s.stepPrev = s.active;
        } else if (o.type === "game_track" && o.stepMode) {
          if (s.active && !s.stepPrev && s.stepIndex < o.steps) s.stepIndex += 1;
          s.stepPrev = s.active;
          s.position = s.stepIndex / o.steps;
        } else {
          s.position = clamp(s.position + (s.active ? dt / o.travel : o.type === "game_gate" ? -dt / o.travel : 0), 0, 1);
        }
      }

      // 2. Actuadores con cinemática (Elevador, Cilindro, Garaje, etc.)
      for (const o of this.objects.filter((o) =>
        ["elevator", "cylinder", "garage", "pallet_lift", "arm"].includes(o.type),
      )) {
        const s = this.state(o.id);
        if (!s) continue;
        // Al enclavar el paro de emergencia se pierde la memoria de llamadas: al rearmar hay que pedir de nuevo.
        if (o.type === "elevator" && this.emergencyStopped()) for (const floor of [0, 1, 2]) s.hallCalls[floor] = s.carCalls[floor] = false;
        const up = read(o.address) && !s.burned,
          down = o.reverseAddress && read(o.reverseAddress) && !s.burned;

        if (up && down) {
          s.fault = "Órdenes opuestas simultáneas";
          s.temperature = Math.min(130, s.temperature + 45 * dt);
          if (s.temperature > 100) s.burned = true;
        } else {
          if (s.fault === "Órdenes opuestas simultáneas") s.fault = "";
        }
        if (o.type === "elevator" && o.manualDoor) {
          if (!s.burned && !(up && down)) this.elevatorManual(o, s, (up ? 1 : 0) - (down ? 1 : 0), dt, read);
          s.floorIndicator = s.position < 0.25 ? 0 : s.position < 0.75 ? 1 : 2;
          continue;
        }

        if (!s.fault && !s.burned) {
          if (o.type === "elevator") {
            // No se mueve si las puertas no están cerradas
            const moving = (up ? 1 : 0) - (down ? 1 : 0);
            if (moving !== 0) {
              const travelDt=Math.max(0,dt-s.doorPosition/4);
              s.doorPosition = clamp(s.doorPosition - 4 * dt, 0, 1);
              if(s.doorPosition===0)s.position = clamp(s.position + (moving * travelDt) / o.travel, 0, 1);
            } else {
              // Si está detenido cerca de un piso, abre puertas
              const atFloor =
                s.position <= 0.02 ||
                Math.abs(s.position - 0.5) <= 0.035 ||
                s.position >= 0.98;
              if (atFloor) {
                s.doorPosition = clamp(s.doorPosition + 1.8 * dt, 0, 1);
                // Cancela llamadas del piso correspondiente
                if (s.position <= 0.02) {
                  s.hallCalls[0] = false;
                  s.carCalls[0] = false;
                } else if (Math.abs(s.position - 0.5) <= 0.035) {
                  s.hallCalls[1] = false;
                  s.carCalls[1] = false;
                } else if (s.position >= 0.98) {
                  s.hallCalls[2] = false;
                  s.carCalls[2] = false;
                }
              } else {
                s.doorPosition = clamp(s.doorPosition - 3 * dt, 0, 1);
              }
            }
            s.floorIndicator = s.position < 0.25 ? 0 : s.position < 0.75 ? 1 : 2;
          } else {
            s.position = clamp(
              s.position + (((up ? 1 : 0) - (down ? 1 : 0)) * dt) / o.travel,
              0,
              1,
            );
          }
        }
      }

      // 3. Física térmica y fallas de motores
      for (const motor of this.objects.filter((o) => o.type === "motor")) {
        const s = this.state(motor.id);
        if (!s) continue;
        const forward = read(motor.address) && !s.burned,
          reverse = motor.reverseAddress && read(motor.reverseAddress) && !s.burned;

        s.active = Boolean(forward || reverse);
        if (forward && reverse) {
          s.temperature = Math.min(130, s.temperature + 50 * dt);
          s.fault = "Cortocircuito: marcha directa e inversa a la vez";
          if (s.temperature > 95) s.burned = true;
        } else if (forward || reverse) {
          const currentDir = forward ? 1 : -1;
          if (s.lastDirection !== 0 && s.lastDirection !== currentDir) {
            s.reverseShock = true;
            s.temperature += 22 * dt;
          }
          s.lastDirection = currentDir;
          // Nominal operation reaches thermal equilibrium instead of inevitably failing.
          s.temperature += (55 - s.temperature) * (1 - Math.exp(-dt / 25));
          s.overheated = s.temperature > 85;
          if (s.temperature > (motor.overheatLimit || 110)) {
            s.burned = true;
            s.fault = "Motor quemado por sobrecalentamiento";
          }
        } else {
          s.lastDirection = 0;
          s.reverseShock = false;
          s.temperature = Math.max(25, s.temperature - 3.2 * dt);
          s.overheated = s.temperature > 85;
        }
      }

      // 4. Señalización y estado base
      for (const o of this.objects) {
        const s = this.state(o.id);
        if (!s) continue;
        s.flow = 0;
        s.spillRate = 0;
        s.red = Boolean(read(o.address));
        s.amber = Boolean(o.amberAddress && read(o.amberAddress));
        s.green = Boolean(o.greenAddress && read(o.greenAddress));
        s.sounding = Boolean(
          o.type === "buzzer"
            ? read(o.address)
            : o.type === "tower" && o.soundAddress && read(o.soundAddress),
        );
      }

      // 5. Hidráulica: bombas, acometidas, desagües y mezcla
      this.hydraulics(dt, read);
      this.stirring(dt);

      // Visual phases follow process time; stopped equipment remains still.
      for(const o of this.objects){
        const s=this.state(o.id);if(!s)continue;
        if(['motor','pump','mixer'].includes(o.type)&&s.active&&!s.burned){
          const direction=o.reverseAddress&&read(o.reverseAddress)?-1:1;
          s.shaftAngle=((s.shaftAngle||0)+direction*360*dt)%360;
        }
        s.flowDistance=((s.flowDistance||0)+Math.max(0,s.flow)*dt*3)%120;
      }

      // 6. Dispensador automático / emitter (Recurso autónomo de simulación, sin enlace a %Q)
      for (const d of this.objects.filter((o) => o.type === "dispenser")) {
        const s = this.state(d.id);
        if (!s) continue;
        if (d.dispenseEnabled === false) {
          s.blocked = false;
          continue;
        }
        if (d.dispenseLimit > 0 && (s.totalDispensed || 0) >= d.dispenseLimit) {
          s.blocked = false;
          continue;
        }
        // La tolva dosifica por avance de la banda: con la banda detenida (p. ej. una caja esperando frente a un sensor) no suelta
        // más cajas, así las siguientes no se amontonan detrás y llegan separadas como en un alimentador real.
        const belt = this.mouthBelt(d);
        s.waitingBelt = Boolean(belt) && (s.totalDispensed || 0) > 0 && !this.state(belt.id)?.active;
        if (!s.waitingBelt) s.dispenseTimer = (s.dispenseTimer || 0) + dt;
        const interval = Math.max(0.5, Number(d.dispenseInterval) || 3.5);
        if (s.dispenseTimer >= interval) {
          const emitted = this.emitBox(d);
          if (emitted) {
            s.dispenseTimer = 0;
            s.totalDispensed = (s.totalDispensed || 0) + 1;
          } else {
            // Si la salida está ocupada por una caja previa, esperar despeje manteniendo listo
            s.dispenseTimer = interval;
          }
        }
      }

      // 7. Transporte de cajas y física
      this.transport(dt, read);

      // 8. Sensores ópticos y de presencia
      for (const sensor of this.objects.filter((o) =>
        ["sensor", "color_sensor"].includes(o.type),
      )) {
        const s = this.state(sensor.id);
        if (!s) continue;
        let matched = false;
        let foundColor = "";
        for (const o of this.objects) {
          if (o.type !== "cargo") continue;
          const cs = this.state(o.id);
          if (!cs) continue;
          const hit = overlaps(sensor, {
            ...o,
            x: cs.x,
            y: cs.y,
            rotation: cs.rotation,
          });
          if (hit) {
            if (sensor.type === "color_sensor") {
              const targetCol = (sensor.detectColor || "").toLowerCase();
              const itemCol = (o.color || "").toLowerCase();
              if (itemCol === targetCol) {
                matched = true;
                foundColor = itemCol;
                break;
              }
            } else {
              matched = true;
              break;
            }
          }
        }
        s.detected = Boolean(s.forced || matched);
        s.detectedColor = foundColor;
      }

      // 9. Detectores de color de líquido
      for (const sensor of this.objects.filter((o) => o.type === "liquid_sensor")) {
        const s = this.state(sensor.id);
        if (!s) continue;
        const reading = this.liquidReading(sensor);
        s.reading = reading.family;
        s.readingColor = reading.hex;
        s.detected = Boolean(s.forced || (reading.family !== "none" && reading.family === familyOfHex(sensor.detectColor)));
      }
    }
  }

  function mergeInputs(objects, physical, virtual) {
    const result = { ...physical };
    for (const [address, value] of Object.entries(virtual)) {
      const isNC = objects.some(
        (o) => (o.type === "button_nc" || o.type === "emergency") && o.address === address,
      );
      if (isNC) {
        result[address] = Boolean((physical[address] ?? true) && value);
      } else {
        result[address] = Boolean((result[address] ?? false) || value);
      }
    }
    return result;
  }

  const api = {
    CATALOG,
    MAX_PLANT_OBJECTS,
    INPUT_FIELDS,
    STANDARD_COLORS,
    DESCRIPTIONS,
    create,
    normalize,
    toLocal,
    toWorld,
    overlaps,
    bounds,
    resized,
    transformMounted,
    dockPort,
    portDefs,
    portDef,
    portDir,
    dockPose,
    magneticSnap,
    magneticProbe,
    dockOffers,
    links,
    looseLinks,
    ruleFor,
    LINK_RULES,
    tankVessel,
    FLUIDS,
    FLUID_IDS,
    FAMILY_NAMES,
    FAMILY_SAMPLES,
    colorOf,
    familyOf,
    familyOfHex,
    liquidView,
    liquidComposition,
    syncLayers,
    addLiquid,
    takeLiquid,
    stirLayers,
    attach,
    mergeInputs,
    PlantEngine,
  };
  root.LadderPlant = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
