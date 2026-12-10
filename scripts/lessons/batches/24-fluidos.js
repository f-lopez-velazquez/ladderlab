// Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
// water_source: public/plant-engine.js:118, 945, 1006, 2140; scripts/lessons/FORMAT.md:12-25
plant.water_source = {
  title: 'Fuente de alimentación: suministro continuo',
  what: 'Entrega agua limpia o líquido de proceso sin agotarse para abastecer bombas o líneas presurizadas.',
  how: [
    'Se conecta a la aspiración de una bomba o directamente a una válvula de paso.',
    'Permite seleccionar el tipo de fluido: agua incolora o tintas de proceso.',
    'Al enlazarse a una tubería con válvula abierta, aporta caudal por presión de red.',
  ],
  warn: ['Si la válvula está cerrada o la bomba apagada, el fluido no avanzará por la línea.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 40, w: 70, h: 80, label: 'Alimentar', address: '%I0.0' },
    { id: 'src', type: 'water_source', x: 176, y: 72, w: 120, h: 100, label: 'Red de agua', fluid: 'water', rate: 14 },
    { id: 'v', type: 'valve', x: 294, y: 86, w: 86, h: 90, label: 'Válvula', address: '%Q0.0' },
    { id: 'tk', type: 'tank', x: 380, y: 30, w: 170, h: 220, label: 'Depósito', capacity: 100, level: 10 },
  ],
  dock: [['v', 'out', 'tk', 'in'], ['src', 'out', 'v', 'in']],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La fuente representa la red de agua o un contenedor industrial inagotable.', focus: 'src' },
    { at: 1, act: { toggle: 'sw' }, say: 'Abrimos la válvula de paso: la presión de red empieza a llenar el depósito.', focus: 'v' },
    { at: 5, say: 'El caudal entra de forma continua manteniendo el flujo por la tubería.', focus: 'tk' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Cerramos la válvula: el flujo se detiene y el nivel queda estable.', focus: 'v' },
  ],
  checks: [
    { at: 2, sig: '%Q0.0', value: true },
    { at: 6, obj: 'tk', key: 'pct', op: '>=', value: 50 },
    { at: 10, sig: '%Q0.0', value: false },
  ],
};

// pump: public/plant-engine.js:152, 948, 1006, 2085; scripts/lessons/FORMAT.md:12-25
plant.pump = {
  title: 'Bomba centrífuga: impulsión de líquidos',
  what: 'Aspira líquido desde una fuente o depósito y lo impulsa a presión hacia la tubería o destino.',
  how: [
    'Conecta su aspiración a una fuente de líquido y su descarga al depósito de destino.',
    'Se gobierna mediante una salida (%Q) que arranca el motor de la bomba.',
    'Requiere que la línea tenga líquido disponible para no trabajar en seco.',
  ],
  warn: ['Hacerla trabajar sin líquido o contra una válvula cerrada la sobrecalienta y la quema.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 40, w: 70, h: 80, label: 'Marcha', address: '%I0.0' },
    { id: 'src', type: 'water_source', x: 10, y: 140, w: 112, h: 100, label: 'Alimentación', fluid: 'water' },
    { id: 'pump', type: 'pump', x: 150, y: 150, w: 96, h: 72, label: 'Bomba', address: '%Q0.0', rate: 14 },
    { id: 'tk', type: 'tank', x: 340, y: 20, w: 170, h: 238, label: 'Depósito', capacity: 100, level: 8 },
  ],
  dock: [['pump', 'out', 'tk', 'in'], ['src', 'out', 'pump', 'in']],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La bomba centrífuga toma líquido por la aspiración izquierda y lo descarga por la derecha.', focus: 'pump' },
    { at: 1, act: { toggle: 'sw' }, say: 'Al recibir señal eléctrica, el rodete gira e impulsa el caudal hacia el depósito.', focus: 'pump' },
    { at: 5, say: 'El caudalímetro registra el paso de líquido y el nivel del depósito sube constantemente.', focus: 'tk' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Apagamos la bomba: la impulsión cesa de inmediato sin sobrecalentar el equipo.', focus: 'pump' },
  ],
  checks: [
    { at: 4, obj: 'pump', key: 'flow', op: '>', value: 10 },
    { at: 7, obj: 'tk', key: 'pct', op: '>=', value: 60 },
    { at: 10, obj: 'pump', key: 'flow', op: '==', value: 0 },
  ],
};

// valve: public/plant-engine.js:161, 962, 1007, 2028; scripts/lessons/FORMAT.md:12-25
plant.valve = {
  title: 'Electroválvula: control de paso por solenoide',
  what: 'Abre o corta el flujo de líquido en una tubería mediante una bobina electromagnética y resorte de retorno.',
  how: [
    'Se intercala en la línea de tubería orientando la entrada y la salida.',
    'Se conecta a una salida (%Q) del PLC para energizar su solenoide.',
    'Permanece cerrada sin energía y abre completamente al recibir 24 V.',
  ],
  warn: ['Si una bomba empuja contra la válvula cerrada, la bomba se sobrecalienta.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 30, w: 70, h: 80, label: 'Válvula', address: '%I0.0' },
    { id: 'src', type: 'water_source', x: 156, y: 72, w: 110, h: 100, label: 'Red de agua', fluid: 'water', rate: 15 },
    { id: 'valve', type: 'valve', x: 264, y: 86, w: 86, h: 90, label: 'Electroválvula', address: '%Q0.0' },
    { id: 'tk', type: 'tank', x: 350, y: 25, w: 170, h: 230, label: 'Depósito', capacity: 100, level: 10 },
  ],
  dock: [['valve', 'out', 'tk', 'in'], ['src', 'out', 'valve', 'in']],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La electroválvula está cerrada en reposo y bloquea el paso de fluido.', focus: 'valve' },
    { at: 2, act: { toggle: 'sw' }, say: 'Activamos la bobina: el solenoide abre la compuerta y el líquido comienza a fluir.', focus: 'valve' },
    { at: 5, say: 'Con la válvula abierta, la presión de red llena el depósito de manera constante.', focus: 'tk' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Desactivamos la bobina: el resorte de retorno cierra la válvula y corta el flujo.', focus: 'valve' },
  ],
  checks: [
    { at: 1, obj: 'valve', key: 'active', value: false },
    { at: 4, obj: 'valve', key: 'active', value: true },
    { at: 6, obj: 'tk', key: 'pct', op: '>=', value: 40 },
    { at: 10, obj: 'valve', key: 'active', value: false },
  ],
};

// pipe: public/plant-engine.js:170, 952, 1007, 2072; scripts/lessons/FORMAT.md:12-25
plant.pipe = {
  title: 'Tubería de proceso: conducción estanca',
  what: 'Tramo de tubería rígida para transportar líquidos entre bombas, válvulas y depósitos de la planta.',
  how: [
    'Se acopla uniendo su entrada al tramo anterior y su salida al equipo receptor.',
    'Dispone de un punto superior para instalar detectores ópticos de líquido.',
    'Muestra la animación del flujo y el color del líquido presurizado en tránsito.',
  ],
  warn: ['Si la línea no cierra en un depósito receptor o válvula, el líquido no circulará.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 30, w: 70, h: 80, label: 'Paso', address: '%I0.0' },
    { id: 'src', type: 'water_source', x: 116, y: 18, w: 100, h: 90, label: 'Red de agua', fluid: 'water', rate: 15 },
    { id: 'v', type: 'valve', x: 214, y: 31, w: 76, h: 80, label: 'Válvula', address: '%Q0.0' },
    { id: 'pipe', type: 'pipe', x: 290, y: 70, w: 120, h: 80, label: 'Tubería' },
    { id: 'tk', type: 'tank', x: 410, y: 30, w: 160, h: 220, label: 'Depósito', capacity: 100, level: 8 },
  ],
  dock: [['pipe', 'out', 'tk', 'in'], ['v', 'out', 'pipe', 'in'], ['src', 'out', 'v', 'in']],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La tubería conecta equipos hidráulicos y permite ver el paso del líquido en su interior.', focus: 'pipe' },
    { at: 2, act: { toggle: 'sw' }, say: 'Abrimos la válvula: el líquido recorre el tramo de tubería hacia el depósito.', focus: 'pipe' },
    { at: 5, say: 'La animación de flujo confirma que el fluido avanza a la velocidad de proceso.', focus: 'pipe' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Cerramos el paso: el flujo cesa y el líquido queda confinado en la línea.', focus: 'pipe' },
  ],
  checks: [
    { at: 1, obj: 'pipe', key: 'flow', op: '==', value: 0 },
    { at: 4, obj: 'pipe', key: 'flow', op: '>', value: 5 },
    { at: 6, obj: 'tk', key: 'pct', op: '>=', value: 30 },
    { at: 10, obj: 'pipe', key: 'flow', op: '==', value: 0 },
  ],
};

// pipe_elbow: public/plant-engine.js:178, 957, 1007, 2068; scripts/lessons/FORMAT.md:12-25
plant.pipe_elbow = {
  title: 'Codo de 90°: cambio de dirección de flujo',
  what: 'Accesorio acodado a 90 grados para desviar tuberías e ingresar líquido verticalmente a la tapa del depósito.',
  how: [
    'Recibe líquido horizontalmente por la entrada izquierda y lo descarga hacia abajo.',
    'Ideal para acoplarse directamente a la entrada superior (in_top) de un depósito.',
    'Cuenta con puerto de lectura para montar un detector de color de líquido.',
  ],
  warn: ['Verifica la orientación de las bridas; si no encajan con el puerto receptor, no habrá flujo.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 30, w: 70, h: 80, label: 'Llenar', address: '%I0.0' },
    { id: 'src', type: 'water_source', x: 153, y: 2, w: 100, h: 64, label: 'Alimentación', fluid: 'blue', rate: 14 },
    { id: 'v', type: 'valve', x: 251, y: 10, w: 76, h: 60, label: 'Válvula', address: '%Q0.0' },
    { id: 'elbow', type: 'pipe_elbow', x: 323, y: 34, w: 80, h: 80, label: 'Codo 90°' },
    { id: 'tk', type: 'tank', x: 340, y: 110, w: 170, h: 150, label: 'Depósito', capacity: 100, level: 10 },
  ],
  dock: [['elbow', 'out', 'tk', 'in_top'], ['v', 'out', 'elbow', 'in'], ['src', 'out', 'v', 'in']],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'El codo a 90 grados cambia el sentido horizontal del flujo para descargar hacia abajo.', focus: 'elbow' },
    { at: 2, act: { toggle: 'sw' }, say: 'Abrimos la válvula: el líquido entra al codo y cae por la boca superior del depósito.', focus: 'elbow' },
    { at: 5, say: 'La animación muestra el fluido girando en ángulo recto hacia la entrada superior.', focus: 'elbow' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Cerramos la válvula: el paso de fluido se detiene limpiamente.', focus: 'elbow' },
  ],
  checks: [
    { at: 1, obj: 'elbow', key: 'flow', op: '==', value: 0 },
    { at: 4, obj: 'elbow', key: 'flow', op: '>', value: 5 },
    { at: 6, obj: 'tk', key: 'pct', op: '>=', value: 25 },
    { at: 10, obj: 'elbow', key: 'flow', op: '==', value: 0 },
  ],
};

// mixer: public/plant-engine.js:134, 978, 1011, 2169; scripts/lessons/FORMAT.md:12-25
plant.mixer = {
  title: 'Mezcladora de paletas: agitación y mezcla',
  what: 'Agitador rotativo con motor superior que se monta sobre un depósito para homogeneizar líquidos de distinto color.',
  how: [
    'Se acopla directamente a la brida superior (top) del depósito industrial.',
    'Se acciona mediante una salida de control (%Q) asignada a su motor.',
    'Requiere un nivel mínimo de líquido para que las paletas no giren en seco.',
  ],
  warn: ['Hacer girar la mezcladora con el depósito vacío o por debajo del 12 % causa marcha en seco.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 40, y: 50, w: 70, h: 80, label: 'Mezclar', address: '%I0.0' },
    { id: 'mx', type: 'mixer', x: 367, y: 9, w: 96, h: 210, label: 'Mezcladora', address: '%Q0.0', mixTime: 3 },
    { id: 'tk', type: 'tank', x: 330, y: 55, w: 170, h: 210, label: 'Depósito', capacity: 100, level: 45, fluid: 'blue' },
  ],
  dock: [['mx', 'mount', 'tk', 'top']],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La mezcladora de paletas se monta sobre la tapa del depósito para agitar el contenido.', focus: 'mx' },
    { at: 2, act: { toggle: 'sw' }, say: 'Activamos el motor (%Q0.0): el eje gira y las paletas sumergidas baten el líquido.', focus: 'mx' },
    { at: 5, say: 'Al homogeneizar las capas de fluido, la mezcla adquiere una tonalidad uniforme.', focus: 'tk' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Detenemos el agitador: el contenido queda completamente mezclado y estable.', focus: 'mx' },
  ],
  checks: [
    { at: 1, obj: 'mx', key: 'active', value: false },
    { at: 4, obj: 'mx', key: 'active', value: true },
    { at: 4, obj: 'mx', key: 'stirring', value: true },
    { at: 10, obj: 'mx', key: 'active', value: false },
  ],
};

// liquid_sensor: public/plant-engine.js:143, 979, 1012, 2183, 2447; public/component-help.js:80; scripts/lessons/FORMAT.md:12-25
plant.liquid_sensor = {
  title: 'Detector de líquido: discriminación óptica de color',
  what: 'Sensor óptico que se acopla al depósito o tubería y envía una señal cuando detecta el color calibrado.',
  how: [
    'Se acopla a la pared del depósito o al punto de lectura de una tubería.',
    'Se calibra con el color de líquido deseado mediante el parámetro detectColor.',
    'Su contacto (%I) se activa cuando el líquido en la sonda coincide con ese color.',
  ],
  warn: ['Si el nivel de líquido no alcanza la altura de la sonda, el sensor no detectará nada.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 30, w: 70, h: 80, label: 'Llenar', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 100, y: 110, w: 70, h: 80, label: 'Piloto azul', address: '%Q0.1' },
    { id: 'src', type: 'water_source', x: 153, y: 2, w: 100, h: 64, label: 'Fuente azul', fluid: 'blue', rate: 16 },
    { id: 'v', type: 'valve', x: 251, y: 10, w: 76, h: 60, label: 'Válvula', address: '%Q0.0' },
    { id: 'elbow', type: 'pipe_elbow', x: 323, y: 34, w: 80, h: 80, label: 'Codo 90°' },
    { id: 'tk', type: 'tank', x: 340, y: 110, w: 170, h: 150, label: 'Depósito', capacity: 100, level: 10, fluid: 'water' },
    { id: 'lq', type: 'liquid_sensor', x: 288, y: 141, w: 80, h: 70, label: 'Sensor LQ', address: '%I0.1', detectColor: '#1f5fd1' },
  ],
  dock: [
    ['elbow', 'out', 'tk', 'in_top'],
    ['v', 'out', 'elbow', 'in'],
    ['src', 'out', 'v', 'in'],
    ['lq', 'mount', 'tk', 'wallL'],
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'El sensor de líquido vigila la pared del depósito a media altura buscando líquido azul.', focus: 'lq' },
    { at: 1, act: { toggle: 'sw' }, say: 'Abrimos la válvula: el líquido azul comienza a llenar el depósito.', focus: 'v' },
    { at: 5, say: 'Al superar media altura, el líquido azul toca la sonda y activa la señal %I0.1.', focus: 'lq' },
    { at: 6, say: 'La señal del sensor enciende el piloto indicador %Q0.1 en el panel.', focus: 'lamp' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Cerramos la válvula: el nivel se mantiene y el sensor continúa detectando.', focus: 'v' },
  ],
  checks: [
    { at: 1, obj: 'lq', key: 'detected', value: false },
    { at: 5.5, obj: 'lq', key: 'detected', value: true },
    { at: 5.5, sig: '%Q0.1', value: true },
    { at: 5.5, obj: 'lq', key: 'family', value: 'blue' },
  ],
};
