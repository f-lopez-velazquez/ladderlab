// Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
// public/plant-engine.js:285 CATALOG.conveyor
plant.conveyor = {
  title: 'Banda transportadora: avance continuo y recirculación',
  what: 'Mueve piezas de forma continua sobre su superficie mediante un motor que responde a una orden de salida.',
  how: [
    'Se conecta a una salida (%Q) para gobernar el arranque y paro del motor de tracción.',
    'Su velocidad y sentido determinan hacia dónde y con qué rapidez viaja cada pieza.',
    'Al acoplar su extremo a otro equipo, transfiere las cajas sin necesidad de empujador.',
  ],
  warn: ['Si la banda de destino está detenida, las cajas se acumulan y pueden atascar la línea.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 20, w: 70, h: 70, label: 'Marcha', address: '%I0.0' },
    { id: 'cv', type: 'conveyor', x: 110, y: 130, w: 440, h: 80, label: 'Banda principal', address: '%Q0.0', speed: 90, loop: true },
    { id: 'c1', type: 'cargo', x: 130, y: 82, w: 52, h: 48, label: 'Caja', beltId: 'cv' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La banda transportadora permanece detenida mientras su señal de control vale 0.', focus: 'cv' },
    { at: 1, act: { toggle: 'sw' }, say: 'Activamos la marcha: el motor gira a velocidad constante y traslada la caja.', focus: 'cv' },
    { at: 4, say: 'La pieza recorre la cinta arrastrada por la fricción de la superficie de goma.', focus: 'c1' },
    { at: 7, say: 'Al operar en modo bucle, la carga recircula de forma continua sin caer al piso.', focus: 'c1' },
    { at: 9.5, act: { toggleOff: 'sw' }, say: 'Apagamos la orden: el motor frena al instante y la caja se detiene en su lugar.', focus: 'cv' },
  ],
  checks: [
    { at: 2, sig: '%Q0.0', value: true },
    { at: 3, obj: 'cv', key: 'active', value: true },
    { at: 10.5, sig: '%Q0.0', value: false },
    { at: 11, obj: 'cv', key: 'active', value: false },
  ],
};

// public/plant-engine.js:294 CATALOG.cargo
plant.cargo = {
  title: 'Caja transportable: arrastre por fricción y peso',
  what: 'Pieza sólida que se traslada por gravedad y por el arrastre de bandas hacia estaciones de trabajo.',
  how: [
    'Se monta sobre la superficie de una banda o cae sobre ella desde una tolva o rampa.',
    'La fricción de la banda la arrastra; si choca con otra detenida, se detiene y hace fila.',
    'Su color permite que sensores ópticos la identifiquen y la desvíen según el proceso.',
  ],
  warn: ['Si una caja cae fuera de una banda o rampa, queda detenida en el piso sin avanzar.'],
  duration: 11,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 20, w: 70, h: 70, label: 'Marcha', address: '%I0.0' },
    { id: 'cv', type: 'conveyor', x: 110, y: 130, w: 440, h: 80, label: 'Banda', address: '%Q0.0', speed: 80, loop: true },
    { id: 'c1', type: 'cargo', x: 220, y: 82, w: 52, h: 48, label: 'Caja delantera', color: '#e53935', beltId: 'cv' },
    { id: 'c2', type: 'cargo', x: 130, y: 82, w: 52, h: 48, label: 'Caja trasera', color: '#1e88e5', beltId: 'cv' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'Dos cajas descansan sobre la banda detenida, listas para ser transportadas.', focus: 'c1' },
    { at: 1, act: { toggle: 'sw' }, say: 'Arrancamos la banda transportadora: ambas cajas avanzan manteniendo su separación.', focus: 'cv' },
    { at: 4, say: 'El avance es constante gracias a la fricción uniforme sobre la superficie móvil.', focus: 'c2' },
    { at: 8, act: { toggleOff: 'sw' }, say: 'Detenemos la tracción: las piezas conservan su posición sobre la banda en reposo.', focus: 'cv' },
  ],
  checks: [
    { at: 2, sig: '%Q0.0', value: true },
    { at: 3, obj: 'c1', key: 'x', op: '>=', value: 300 },
    { at: 9, sig: '%Q0.0', value: false },
  ],
};

// public/plant-engine.js:277 CATALOG.dispenser
plant.dispenser = {
  title: 'Dispensador de cajas: dosificación y paso libre',
  what: 'Suministra cajas automáticamente a la línea con una cadencia fija mientras la salida esté despejada.',
  how: [
    'Se coloca suspendido sobre una banda para dejar caer cajas directamente en la cinta.',
    'Es un recurso autónomo: dosifica a intervalos regulares sin consumir salidas del PLC.',
    'Si la boca de salida queda obstruida por una caja previa, detiene el despacho y espera.',
  ],
  warn: ['No acumula piezas en el aire: si la banda se para bajo la boca, el dispensador se pausa.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 20, w: 70, h: 70, label: 'Banda %I0.0', address: '%I0.0' },
    { id: 'dsp', type: 'dispenser', x: 140, y: 25, w: 100, h: 105, label: 'Dispensador', dispenseInterval: 2.5, dispenseColorMode: 'carton' },
    { id: 'cv', type: 'conveyor', x: 100, y: 130, w: 450, h: 80, label: 'Banda transportadora', address: '%Q0.0', speed: 80, loop: true },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'El dispensador automático está listo sobre la banda con su temporizador interno.', focus: 'dsp' },
    { at: 2.5, say: 'Cumplido el intervalo, la tolva libera la primera caja sobre la cinta detenida.', focus: 'dsp' },
    { at: 4.5, say: 'Como la caja sigue bajo la boca, el dispensador pausa su entrega sin amontonar.', focus: 'dsp' },
    { at: 6, act: { toggle: 'sw' }, say: 'Arrancamos la banda: la primera caja se retira y despeja la zona de descarga.', focus: 'cv' },
    { at: 8.5, say: 'Con el paso libre, el dispensador reanuda la cadencia y entrega la siguiente caja.', focus: 'dsp' },
  ],
  checks: [
    { at: 3.5, obj: 'dsp', key: 'totalDispensed', op: '>=', value: 1 },
    { at: 5.5, obj: 'dsp', key: 'blocked', value: true },
    { at: 9.5, obj: 'dsp', key: 'totalDispensed', op: '>=', value: 2 },
  ],
};

// public/plant-engine.js:91 CATALOG.diverter
plant.diverter = {
  title: 'Desviador: selección de ruta por vía directa o alterna',
  what: 'Bifurca piezas entre dos rutas mediante una pala deflectora gobernada por una salida de control.',
  how: [
    'Se instala entre bandas para bifurcar el flujo de producción hacia dos destinos.',
    'Con la orden apagada, la pala dirige la pieza por la ruta recta (vía A).',
    'Al activar su salida (%Q), la pala bascula y canaliza la pieza hacia el desvío (vía B).',
  ],
  warn: ['Conmuta la pala antes de que llegue la caja para no golpearla a medio cruce.'],
  duration: 11,
  scene: [
    { id: 'sw', type: 'switch', x: 14, y: 15, w: 70, h: 70, label: 'Banda', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 94, y: 15, w: 70, h: 70, label: 'Desvío', address: '%I0.1' },
    { id: 'cv1', type: 'conveyor', x: 14, y: 105, w: 180, h: 60, label: 'Alimentación', address: '%Q0.0', speed: 40, destinationId: 'dv' },
    { id: 'c1', type: 'cargo', x: 124, y: 57, w: 44, h: 44, label: 'Caja 1', beltId: 'cv1' },
    { id: 'c2', type: 'cargo', x: 20, y: 57, w: 44, h: 44, label: 'Caja 2', beltId: 'cv1' },
    { id: 'dv', type: 'diverter', x: 200, y: 65, w: 180, h: 140, label: 'Desviador', address: '%Q0.1', destinationId: 'chA', alternateId: 'chB' },
    { id: 'chA', type: 'chute', x: 390, y: 52, w: 130, h: 80, label: 'Rampa A (directa)' },
    { id: 'chB', type: 'chute', x: 390, y: 150, w: 130, h: 80, label: 'Rampa B (desvío)' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'El desviador bifurca el flujo de cajas entre la vía recta A y el desvío B.', focus: 'dv' },
    { at: 1, act: { toggle: 'sw' }, say: 'Con la orden apagada, la pala conduce la primera caja directamente a la vía A.', focus: 'dv' },
    { at: 3, act: { toggle: 'sw2' }, say: 'Activamos la salida del desvío: la pala bascula y abre el paso hacia la vía B.', focus: 'dv' },
    { at: 5, say: 'La segunda caja entra al desvío y es conducida hacia la rampa B.', focus: 'chB' },
    { at: 8, act: { toggleOff: 'sw2' }, say: 'Desactivamos el desvío y la pala retorna a su posición recta de reposo.', focus: 'dv' },
  ],
  checks: [
    { at: 2, sig: '%Q0.0', value: true },
    { at: 3.2, obj: 'chA', key: 'discarded', op: '>=', value: 1 },
    { at: 3.5, sig: '%Q0.1', value: true },
    { at: 6.5, obj: 'chB', key: 'discarded', op: '>=', value: 1 },
  ],
};

// public/plant-engine.js:75 CATALOG.rack
plant.rack = {
  title: 'Rack de almacenamiento: recepción y aviso de lleno',
  what: 'Estantería modular que recibe y almacena piezas en celdas ordenadas hasta completar su capacidad.',
  how: [
    'Se acopla a la entrega de una banda para recibir cajas y alojarlas en celdas fijas.',
    'Su sensor interno (%I) avisa cuando todas las posiciones del rack quedan ocupadas.',
    'Permite coordinar en Ladder el paro de la alimentación antes de provocar un atasco.',
  ],
  warn: ['Enviar cajas a un rack lleno provoca un atasco mecánico a la entrada de la estantería.'],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 20, w: 70, h: 70, label: 'Marcha', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 105, y: 20, w: 70, h: 70, label: 'Lleno', address: '%Q0.1' },
    { id: 'cv', type: 'conveyor', x: 20, y: 166, w: 270, h: 60, label: 'Alimentador', address: '%Q0.0', speed: 80, destinationId: 'rk' },
    { id: 'c1', type: 'cargo', x: 200, y: 118, w: 48, h: 48, label: 'Caja 1', beltId: 'cv' },
    { id: 'c2', type: 'cargo', x: 90, y: 118, w: 48, h: 48, label: 'Caja 2', beltId: 'cv' },
    { id: 'rk', type: 'rack', x: 300, y: 30, w: 220, h: 220, label: 'Rack', slots: 2, fullAddress: '%I0.1' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.1']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'El rack tiene dos celdas disponibles para almacenar cajas de forma ordenada.', focus: 'rk' },
    { at: 1, act: { toggle: 'sw' }, say: 'Iniciamos la marcha de la banda para alimentar la estantería con piezas.', focus: 'cv' },
    { at: 2.5, say: 'La primera caja entra y queda guardada en la primera posición del rack.', focus: 'rk' },
    { at: 4.5, say: 'La segunda caja llena el rack: el sensor interno de cupo conmuta a 1.', focus: 'rk' },
    { at: 6, say: 'El control Ladder corta la banda al detectar el rack lleno y enciende el piloto.', focus: 'lamp' },
  ],
  checks: [
    { at: 3, obj: 'rk', key: 'stored', op: '>=', value: 1 },
    { at: 5.5, obj: 'rk', key: 'stored', op: '==', value: 2 },
    { at: 5.5, sig: '%I0.1', value: true },
    { at: 5.5, sig: '%Q0.0', value: false },
    { at: 5.5, sig: '%Q0.1', value: true },
  ],
};

// public/plant-engine.js:83 CATALOG.chute
plant.chute = {
  title: 'Rampa de descarte: evacuación por gravedad',
  what: 'Rampa inclinada de rodillos pasivos que evacua piezas fuera de la línea principal por gravedad.',
  how: [
    'Se monta al final de una banda o en un desvío para retirar piezas descartadas.',
    'Funciona sin motor: la inclinación acelera la pieza hasta expulsarla del escenario.',
    'Lleva un contador interno que registra cuántas cajas se han evacuado en la sesión.',
  ],
  warn: ['Las piezas evacuadas se eliminan del escenario y ya no pueden recuperarse.'],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 30, y: 30, w: 70, h: 70, label: 'Marcha', address: '%I0.0' },
    { id: 'cv', type: 'conveyor', x: 30, y: 130, w: 320, h: 80, label: 'Banda', address: '%Q0.0', speed: 80, destinationId: 'ch' },
    { id: 'c1', type: 'cargo', x: 180, y: 82, w: 52, h: 48, label: 'Caja a descartar', beltId: 'cv' },
    { id: 'ch', type: 'chute', x: 360, y: 156, w: 160, h: 90, label: 'Rampa de descarte' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La rampa de descarte evacua piezas defectuosas o sobrantes por gravedad.', focus: 'ch' },
    { at: 1, act: { toggle: 'sw' }, say: 'Activamos la banda: la caja avanza hacia la boca superior de la rampa.', focus: 'cv' },
    { at: 3, say: 'Al entrar a la rampa, la inclinación de los rodillos acelera la pieza hacia abajo.', focus: 'ch' },
    { at: 5, say: 'La pieza sale del escenario y el contador de piezas descartadas se incrementa.', focus: 'ch' },
    { at: 7.5, act: { toggleOff: 'sw' }, say: 'Detenemos la banda; la rampa queda despejada y lista para el próximo lote.', focus: 'cv' },
  ],
  checks: [
    { at: 2, sig: '%Q0.0', value: true },
    { at: 5.5, obj: 'ch', key: 'discarded', op: '>=', value: 1 },
    { at: 8.5, sig: '%Q0.0', value: false },
  ],
};

// public/plant-engine.js:302 CATALOG.sensor
plant.sensor = {
  title: 'Sensor óptico: detección de presencia por haz',
  what: 'Emite un haz luminoso y conmuta su señal de entrada al detectar el paso de cualquier objeto opaco.',
  how: [
    'Se instala sobre la banda para vigilar una zona de paso sin tocar físicamente la carga.',
    'Asigna su señal a una entrada (%I) para que el programa detecte cuándo llega una pieza.',
    'La detección se mantiene activa mientras la caja interrumpa el haz del detector.',
  ],
  warn: ['Si dos cajas viajan pegadas sin separación, el sensor las leerá como una sola pieza.'],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 20, w: 70, h: 70, label: 'Marcha', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 105, y: 20, w: 70, h: 70, label: 'Detección', address: '%Q0.1' },
    { id: 'cv', type: 'conveyor', x: 20, y: 150, w: 500, h: 70, label: 'Banda', address: '%Q0.0', speed: 80, loop: true },
    { id: 'sn', type: 'sensor', x: 260, y: 70, w: 80, h: 90, label: 'Sensor óptico', address: '%I0.1' },
    { id: 'c1', type: 'cargo', x: 50, y: 102, w: 52, h: 48, label: 'Caja', beltId: 'cv' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'El sensor óptico vigila la banda proyectando un haz de detección continuo.', focus: 'sn' },
    { at: 1, act: { toggle: 'sw' }, say: 'Iniciamos la marcha de la banda para acercar la caja hacia el detector.', focus: 'cv' },
    { at: 3.2, say: 'La caja interrumpe el haz luminoso: el sensor se activa y enciende el piloto.', focus: 'lamp' },
    { at: 5.5, say: 'La caja despeja el sensor: el haz se restablece y la señal vuelve a 0.', focus: 'sn' },
    { at: 7.5, act: { toggleOff: 'sw' }, say: 'Detenemos la banda con la comprobación de detección completada con éxito.', focus: 'cv' },
  ],
  checks: [
    { at: 2, sig: '%Q0.1', value: false },
    { at: 4, obj: 'sn', key: 'detected', value: true },
    { at: 4, sig: '%Q0.1', value: true },
    { at: 6.5, obj: 'sn', key: 'detected', value: false },
    { at: 6.5, sig: '%Q0.1', value: false },
  ],
};

// public/plant-engine.js:109 CATALOG.color_sensor
plant.color_sensor = {
  title: 'Detector de color: discriminación óptica de cajas',
  what: 'Sensor fotoeléctrico que valida el tono de la pieza y sólo activa su señal si coincide con su ajuste.',
  how: [
    'Se orienta hacia la superficie de la banda con un color de referencia programado.',
    'Compara el color de la caja con su ajuste: si coinciden, conmuta su entrada (%I).',
    'Si pasa una caja de otro color, mantiene su señal en 0 y la deja continuar de largo.',
  ],
  warn: ['Un sensor ajustado a rojo nunca detectará cajas azules o verdes aunque pasen frente a él.'],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 20, w: 70, h: 70, label: 'Marcha', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 105, y: 20, w: 70, h: 70, label: 'Pieza roja', address: '%Q0.1' },
    { id: 'cv', type: 'conveyor', x: 20, y: 150, w: 500, h: 70, label: 'Banda', address: '%Q0.0', speed: 80, loop: true },
    { id: 'cs', type: 'color_sensor', x: 280, y: 70, w: 90, h: 90, label: 'Detector rojo', address: '%I0.1', detectColor: '#e53935' },
    { id: 'c1', type: 'cargo', x: 170, y: 102, w: 52, h: 48, label: 'Caja azul', color: '#1e88e5', beltId: 'cv' },
    { id: 'c2', type: 'cargo', x: 30, y: 102, w: 52, h: 48, label: 'Caja roja', color: '#e53935', beltId: 'cv' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'El detector de color está calibrado para detectar únicamente cajas rojas.', focus: 'cs' },
    { at: 1, act: { toggle: 'sw' }, say: 'Arrancamos la banda: una caja azul y una caja roja viajan en secuencia.', focus: 'cv' },
    { at: 2.5, say: 'La caja azul cruza el haz: el sensor no coincide y mantiene su señal en 0.', focus: 'cs' },
    { at: 4.5, say: 'La caja roja cruza el haz: coincide el color, el sensor conmuta y avisa.', focus: 'lamp' },
    { at: 6.8, say: 'La caja roja despeja el área y la salida de detección se apaga de inmediato.', focus: 'cs' },
  ],
  checks: [
    { at: 2.8, obj: 'cs', key: 'detected', value: false },
    { at: 2.8, sig: '%Q0.1', value: false },
    { at: 4.6, obj: 'cs', key: 'detected', value: true },
    { at: 4.6, sig: '%Q0.1', value: true },
    { at: 6, obj: 'cs', key: 'detected', value: false },
    { at: 6, sig: '%Q0.1', value: false },
  ],
};
