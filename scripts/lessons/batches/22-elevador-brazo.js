// Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
// public/plant-engine.js:196 CATALOG.elevator, public/plant-engine.js:1455-1469 sensores y public/plant-engine.js:2275-2305 cinemática
plant.elevator = {
  title: 'Elevador 3P: llamadas, pisos y puertas seguras',
  what: 'Transporta personas o carga entre tres niveles, garantizando que la cabina viaje con puertas cerradas y se detenga en cada piso.',
  how: [
    'Las órdenes de marcha conectan a las salidas de subida (%Q) y bajada (%Q con inversión).',
    'Los finales de carrera inferior (L), medio (M) y superior (H) informan la llegada a cada piso.',
    'Las llamadas de piso y cabina registran peticiones que el programa Ladder atiende en orden.',
  ],
  warn: ['Activar subida y bajada a la vez causa avería por conflicto eléctrico; programa siempre enclavamiento.'],
  duration: 14,
  scene: [
    { id: 'lp_up', type: 'lamp', x: 70, y: 80, w: 90, h: 90, label: 'Subiendo', address: '%Q0.0' },
    { id: 'elev', type: 'elevator', x: 210, y: 10, w: 180, h: 250, label: 'Elevador 3P', address: '%Q0.0', reverseAddress: '%Q0.1', lowAddress: '%I0.2', middleAddress: '%I0.3', highAddress: '%I0.4', call1Address: '%I0.0', call0Address: '%I0.1', travel: 4 },
    { id: 'lp_dn', type: 'lamp', x: 440, y: 80, w: 90, h: 90, label: 'Bajando', address: '%Q0.1' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.3', '!%Q0.1']] },
    { out: '%Q0.1', terms: [['%I0.1', '!%I0.2', '!%Q0.0']] },
  ],
  timeline: [
    { at: 0, say: 'El elevador reposa en planta baja (P0) con puertas abiertas y sensor L activo.', focus: 'elev' },
    { at: 1, act: { press: 'elev', field: 'call1' }, say: 'Llamamos al piso 1: las puertas se cierran antes de que la cabina inicie la marcha.', focus: 'elev' },
    { at: 4, say: 'Al alcanzar el piso 1 el sensor M corta la subida; la cabina se detiene y abre puertas.', focus: 'elev' },
    { at: 7, act: { press: 'elev', field: 'call0' }, say: 'Llamamos a planta baja: el enclavamiento impide conflicto y el elevador desciende.', focus: 'elev' },
    { at: 11, say: 'El sensor L detiene el descenso en P0 y las puertas vuelven a abrirse.', focus: 'elev' },
  ],
  checks: [
    { at: 5, obj: 'elev', key: 'position', op: '>=', value: 0.45 },
    { at: 12.5, obj: 'elev', key: 'position', op: '<=', value: 0.02 },
  ],
};

// public/plant-engine.js:66 CATALOG.pallet_lift, public/plant-engine.js:938-941 puertos y public/plant-engine.js:1733-1740 transferencia
plant.pallet_lift = {
  title: 'Elevador de pallets: cambio de nivel automatizado',
  what: 'Transfiere tarimas y cajas entre dos líneas a distinta altura mediante una plataforma vertical con finales de carrera.',
  how: [
    'La banda inferior entrega la pieza en la entrada inferior; el sensor de presencia avisa que la carga está a bordo.',
    'El motor sube (%Q) o baja (%Q invertida) la plataforma hasta los finales de carrera bajo (L) y alto (H).',
    'Al alcanzar el nivel superior, el elevador transfiere el pallet hacia la banda de salida.',
  ],
  warn: ['Enviar subida y bajada simultáneamente avería el accionamiento; protege el circuito con enclavamiento en Ladder.'],
  duration: 14,
  scene: [
    { id: 'sw', type: 'switch', x: 12, y: 10, w: 68, h: 76, label: 'Entrada', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 90, y: 10, w: 68, h: 76, label: 'Retorno', address: '%I0.1' },
    { id: 'cv_in', type: 'conveyor', x: 40, y: 211, w: 190, h: 40, label: 'Banda baja', address: '%Q0.2', speed: 65 },
    { id: 'lift', type: 'pallet_lift', x: 230, y: 15, w: 140, h: 240, label: 'Elevador', address: '%Q0.0', reverseAddress: '%Q0.1', lowAddress: '%I0.2', highAddress: '%I0.4', presenceAddress: '%I0.3', destinationId: 'cv_out', travel: 3 },
    { id: 'cv_out', type: 'conveyor', x: 370, y: 15, w: 190, h: 40, label: 'Banda alta', address: '%Q0.3', speed: 65 },
    { id: 'box', type: 'cargo', x: 50, y: 171, w: 42, h: 40, label: 'Pallet', beltId: 'cv_in' },
  ],
  dock: [
    ['cv_in', 'out', 'lift', 'in'],
    ['cv_out', 'in', 'lift', 'out'],
  ],
  program: [
    { out: '%Q0.2', terms: [['%I0.0']] },
    { out: '%Q0.0', terms: [['%I0.3', '!%I0.4', '!%Q0.1']] },
    { out: '%Q0.3', terms: [['%I0.4']] },
    { out: '%Q0.1', terms: [['%I0.1', '!%I0.2', '!%Q0.0']] },
  ],
  timeline: [
    { at: 0, say: 'El elevador aguarda en el nivel inferior (sensor L activo) con la plataforma vacía.', focus: 'lift' },
    { at: 1, act: { toggle: 'sw' }, say: 'La banda baja introduce el pallet hasta la plataforma; el sensor de presencia lo detecta.', focus: 'cv_in' },
    { at: 4, say: 'Con la carga asegurada, el motor eleva la plataforma hasta el final de carrera superior H.', focus: 'lift' },
    { at: 7.5, acts: [{ toggleOff: 'sw' }, { toggle: 'sw2' }], say: 'Al llegar arriba, el pallet pasa a la banda alta; ordenamos el descenso para el siguiente ciclo.', focus: 'cv_out' },
    { at: 11.5, act: { toggleOff: 'sw2' }, say: 'El sensor L detiene el descenso en el piso inferior, listo para una nueva carga.', focus: 'lift' },
  ],
  checks: [
    { at: 6.8, obj: 'lift', key: 'position', op: '>=', value: 0.98 },
    { at: 11.2, obj: 'lift', key: 'position', op: '<=', value: 0.02 },
  ],
};

// public/plant-engine.js:100 CATALOG.arm, public/plant-engine.js:1688-1726 cinemática/pinza y public/plant-engine.js:1814-1825 caída
plant.arm = {
  title: 'Brazo giratorio: sujeción, traslado y descarga',
  what: 'Transfiere piezas entre dos puestos de trabajo mediante un actuador angular con pinza y finales de carrera de origen y destino.',
  how: [
    'Las salidas de giro adelante (%Q) y atrás (%Q invertida) controlan la rotación del eje.',
    'La salida de pinza (%Q) activa el sujetador o electroimán para capturar y soltar la pieza.',
    'Los finales de carrera bajo (L) y alto (H) indican la llegada a los puntos de recogida y descarga.',
  ],
  warn: ['Mandar giro en ambos sentidos a la vez quema el actuador; protege siempre la maniobra con enclavamiento.'],
  duration: 15,
  scene: [
    { id: 'sw1', type: 'switch', x: 14, y: 14, w: 68, h: 76, label: 'Pinza', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 92, y: 14, w: 68, h: 76, label: 'Transferir', address: '%I0.1' },
    { id: 'cv2', type: 'conveyor', x: 50, y: 208, w: 180, h: 42, label: 'Banda destino', address: '%Q0.3', speed: -50 },
    { id: 'arm', type: 'arm', x: 210, y: 50, w: 180, h: 160, label: 'Brazo', address: '%Q0.0', reverseAddress: '%Q0.1', gripAddress: '%Q0.2', lowAddress: '%I0.2', highAddress: '%I0.3', angle: 120, rotation: 90, travel: 3 },
    { id: 'cv1', type: 'conveyor', x: 370, y: 208, w: 180, h: 42, label: 'Mesa origen' },
    { id: 'box', type: 'cargo', x: 381, y: 168, w: 40, h: 40, label: 'Pieza', beltId: 'cv1' },
  ],
  program: [
    { out: '%Q0.2', terms: [['%I0.0']] },
    { out: '%Q0.0', terms: [['%I0.1', '!%I0.3', '!%Q0.1']] },
    { out: '%Q0.1', terms: [['!%I0.1', '!%I0.2', '!%Q0.0']] },
    { out: '%Q0.3', terms: [['!%I0.0', '%I0.3']] },
  ],
  timeline: [
    { at: 0, say: 'El brazo está en reposo sobre la pieza en el punto de recogida (sensor L activo).', focus: 'arm' },
    { at: 1, act: { toggle: 'sw1' }, say: 'Activamos la pinza: el actuador sujeta firmemente la pieza.', focus: 'arm' },
    { at: 2.5, act: { toggle: 'sw2' }, say: 'Damos orden de transferir: el brazo gira hacia la banda de destino.', focus: 'arm' },
    { at: 6, say: 'Al llegar al final de carrera H, el giro se detiene sobre la banda de destino.', focus: 'arm' },
    { at: 7.5, act: { toggleOff: 'sw1' }, say: 'Abrimos la pinza: la pieza se libera y la banda de salida la desaloja.', focus: 'arm' },
    { at: 10, act: { toggleOff: 'sw2' }, say: 'Quitamos la orden de transferencia: el brazo gira de regreso a su posición de reposo.', focus: 'arm' },
    { at: 13.5, say: 'El sensor L confirma que el brazo regresó al origen, listo para un nuevo ciclo.', focus: 'arm' },
  ],
  checks: [
    { at: 2, sig: '%Q0.2', value: true },
    { at: 6.5, obj: 'arm', key: 'position', op: '>=', value: 0.98 },
    { at: 14, obj: 'arm', key: 'position', op: '<=', value: 0.02 },
  ],
};
