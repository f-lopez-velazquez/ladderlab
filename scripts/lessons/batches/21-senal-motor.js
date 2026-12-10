// Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
// public/plant-engine.js:48-56, public/plant-engine.js:639-641, public/plant-engine.js:2356-2363
plant.tower = {
  title: 'Torreta con sirena: estados y alarma',
  what: 'Columna luminosa de tres colores con zumbador acústico que muestra el estado de una máquina a distancia.',
  how: [
    'Asigna una salida %Q a cada color: rojo en %Q0.0, ámbar en %Q0.1 y verde en %Q0.2.',
    'La sirena acústica se activa con otra salida (%Q0.3) para llamados de atención o paros.',
    'Se ubica en la parte alta de celdas y tableros para ser visible desde todo el taller.',
  ],
  warn: ['No actives rojo y verde al mismo tiempo para no confundir al personal de planta.'],
  duration: 16,
  scene: [
    { id: 'sw1', type: 'switch', x: 20, y: 30, w: 70, h: 80, label: 'Verde', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 110, y: 30, w: 70, h: 80, label: 'Ámbar', address: '%I0.1' },
    { id: 'sw3', type: 'switch', x: 200, y: 30, w: 70, h: 80, label: 'Alarma', address: '%I0.2' },
    { id: 'tw', type: 'tower', x: 380, y: 25, w: 76, h: 210, label: 'Torreta', address: '%Q0.0', amberAddress: '%Q0.1', greenAddress: '%Q0.2', soundAddress: '%Q0.3' },
  ],
  program: [
    { out: '%Q0.2', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
    { out: '%Q0.0', terms: [['%I0.2']] },
    { out: '%Q0.3', terms: [['%I0.2']] },
  ],
  timeline: [
    { at: 0, say: 'La torreta señaliza a distancia el estado del proceso con tres luces y una sirena.', focus: 'tw' },
    { at: 1, act: { toggle: 'sw1' }, say: 'El operador enciende la luz verde para indicar que la celda produce en régimen normal.', focus: 'tw' },
    { at: 5, acts: [{ toggleOff: 'sw1' }, { toggle: 'sw2' }], say: 'Cambiamos a ámbar: advierte mantenimiento próximo o tolva con nivel bajo.', focus: 'tw' },
    { at: 9, acts: [{ toggleOff: 'sw2' }, { toggle: 'sw3' }], say: 'Ante una parada de emergencia entra la luz roja y suena la sirena para alertar a la nave.', focus: 'tw' },
    { at: 13, act: { toggleOff: 'sw3' }, say: 'Al restablecer la condición de falla, la alarma acústica y el destello rojo se apagan.', focus: 'tw' },
  ],
  checks: [
    { at: 3, sig: '%Q0.2', value: true },
    { at: 7, sig: '%Q0.1', value: true },
    { at: 11, sig: '%Q0.0', value: true },
    { at: 11, obj: 'tw', key: 'sounding', op: '==', value: true },
    { at: 14.5, sig: '%Q0.0', value: false },
  ],
};

// public/plant-engine.js:57-65, public/plant-engine.js:639-640, public/plant-engine.js:2356-2358
plant.traffic = {
  title: 'Semáforo industrial: control de accesos',
  what: 'Dispositivo luminoso de tres focos (rojo, ámbar y verde) para regular el paso seguro de vehículos y operarios.',
  how: [
    'Conecta la lámpara roja a %Q0.0, el foco ámbar a %Q0.1 y el verde a %Q0.2.',
    'Gobierna cada color mediante enclavamientos Ladder según sensores de paso o barreras.',
    'Se monta en cruces de pasillos, compuertas y andenes de carga de almacén.',
  ],
  warn: ['Asegura en tu lógica que nunca coincidan rojo y verde para evitar accidentes viales.'],
  duration: 16,
  scene: [
    { id: 'sw1', type: 'switch', x: 30, y: 40, w: 70, h: 80, label: 'Paso', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 130, y: 40, w: 70, h: 80, label: 'Aviso', address: '%I0.1' },
    { id: 'tr', type: 'traffic', x: 350, y: 20, w: 100, h: 230, label: 'Semáforo', address: '%Q0.0', amberAddress: '%Q0.1', greenAddress: '%Q0.2' },
  ],
  program: [
    { out: '%Q0.2', terms: [['%I0.0', '!%I0.1']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
    { out: '%Q0.0', terms: [['!%I0.0', '!%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'En reposo, el semáforo mantiene la luz roja para impedir el cruce de montacargas.', focus: 'tr' },
    { at: 1, act: { toggle: 'sw1' }, say: 'El control autoriza el paso: el rojo se apaga y el verde habilita la entrada a la bahía.', focus: 'tr' },
    { at: 6, act: { toggle: 'sw2' }, say: 'Se aproxima el fin de turno: encendemos la luz ámbar de precaución.', focus: 'tr' },
    { at: 10, acts: [{ toggleOff: 'sw1' }, { toggleOff: 'sw2' }], say: 'Retiramos las autorizaciones: el semáforo regresa a rojo seguro y detiene el tráfico.', focus: 'tr' },
    { at: 14, say: 'La secuencia ordenada evita colisiones en pasillos ciegos y esclusas industriales.', focus: 'tr' },
  ],
  checks: [
    { at: 0.5, sig: '%Q0.0', value: true },
    { at: 3, sig: '%Q0.2', value: true },
    { at: 8, sig: '%Q0.1', value: true },
    { at: 12, sig: '%Q0.0', value: true },
    { at: 12, sig: '%Q0.2', value: false },
  ],
};

// public/plant-engine.js:259-267, public/plant-engine.js:630, public/plant-engine.js:2317-2348
plant.motor = {
  title: 'Motor trifásico: giro bidireccional e inversión',
  what: 'Actuador rotativo industrial con doble sentido de giro y protección contra inversión violenta y sobrecarga.',
  how: [
    'Conecta la bobina de avance a %Q0.0 y la bobina de inversión a %Q0.1.',
    'Incluye enclavamientos cruzados en Ladder para que jamás coincidan ambas señales.',
    'Deja una pausa breve entre marchas para disipar la inercia del rotor y evitar picos térmicos.',
  ],
  warn: ['Si mandas marcha directa e inversa al mismo tiempo provocas un cortocircuito que quema el equipo.'],
  duration: 17,
  scene: [
    { id: 'sw1', type: 'switch', x: 30, y: 40, w: 70, h: 80, label: 'Horario', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 120, y: 40, w: 70, h: 80, label: 'Antihorario', address: '%I0.1' },
    { id: 'l1', type: 'lamp', x: 30, y: 150, w: 60, h: 70, label: 'Giro D', address: '%Q0.0' },
    { id: 'l2', type: 'lamp', x: 120, y: 150, w: 60, h: 70, label: 'Giro I', address: '%Q0.1' },
    { id: 'm', type: 'motor', x: 310, y: 75, w: 136, h: 110, label: 'Motor trifásico', address: '%Q0.0', reverseAddress: '%Q0.1' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.1', '!%Q0.1']] },
    { out: '%Q0.1', terms: [['%I0.1', '!%I0.0', '!%Q0.0']] },
  ],
  timeline: [
    { at: 0, say: 'Motor trifásico con rotación bidireccional y supervisión térmica de funcionamiento.', focus: 'm' },
    { at: 1, act: { toggle: 'sw1' }, say: 'Activamos la orden directa %I0.0: el eje gira en sentido horario y la temperatura sube suavemente.', focus: 'm' },
    { at: 6, act: { toggleOff: 'sw1' }, say: 'Detenemos el avance. Es indispensable cortar la marcha antes de invertir el sentido.', focus: 'm' },
    { at: 9, act: { toggle: 'sw2' }, say: 'Activamos la marcha inversa %I0.1: el motor gira en sentido antihorario.', focus: 'm' },
    { at: 14, act: { toggleOff: 'sw2' }, say: 'Apagamos la orden inversa; el motor frena sin sufrir cortocircuito ni sobrecalentamiento.', focus: 'm' },
  ],
  checks: [
    { at: 3, sig: '%Q0.0', value: true },
    { at: 3, obj: 'm', key: 'active', op: '==', value: true },
    { at: 7.5, sig: '%Q0.0', value: false },
    { at: 11, sig: '%Q0.1', value: true },
    { at: 15.5, sig: '%Q0.1', value: false },
  ],
};

// public/plant-engine.js:206-213, public/plant-engine.js:630-636, public/plant-engine.js:1450-1459, public/plant-engine.js:2253-2314
plant.cylinder = {
  title: 'Cilindro neumático: avance, retroceso y finales',
  what: 'Actuador lineal de doble efecto para empujar piezas, con sensores de final de carrera delantero y trasero.',
  how: [
    'Asigna la electroválvula de avance a %Q0.0 y la de retorno a %Q0.1.',
    'Lee los finales de carrera en %I0.2 (retraído) y %I0.3 (extendido) para coordinar secuencias.',
    'Evita enviar aire a ambas cámaras al mismo tiempo para no trabar el émbolo.',
  ],
  warn: ['Activar avance y retroceso en simultáneo genera esfuerzo mecánico inútil y estanca el pistón.'],
  duration: 16,
  scene: [
    { id: 'sw1', type: 'switch', x: 25, y: 35, w: 70, h: 80, label: 'Avanzar', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 115, y: 35, w: 70, h: 80, label: 'Retroceder', address: '%I0.1' },
    { id: 'cyl', type: 'cylinder', x: 230, y: 90, w: 250, h: 90, label: 'Cilindro', address: '%Q0.0', reverseAddress: '%Q0.1', lowAddress: '%I0.2', highAddress: '%I0.3', travel: 3 },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.1']] },
    { out: '%Q0.1', terms: [['%I0.1', '!%I0.0']] },
  ],
  timeline: [
    { at: 0, say: 'Cilindro neumático de doble efecto: el vástago está retraído sobre el sensor de origen %I0.2.', focus: 'cyl' },
    { at: 1, act: { toggle: 'sw1' }, say: 'La válvula de avance presuriza la cámara trasera: el vástago sale hasta el final de carrera %I0.3.', focus: 'cyl' },
    { at: 5, say: 'Al extenderse por completo, el sensor %I0.3 confirma la posición de trabajo.', focus: 'cyl' },
    { at: 7, acts: [{ toggleOff: 'sw1' }, { toggle: 'sw2' }], say: 'Conmutamos al mando de retroceso: el aire entra por la cámara delantera y el vástago regresa.', focus: 'cyl' },
    { at: 11, say: 'El vástago llega al reposo y el detector %I0.2 vuelve a quedar activo.', focus: 'cyl' },
    { at: 13, act: { toggleOff: 'sw2' }, say: 'Cortamos la electroválvula; el cilindro queda listo para el siguiente ciclo de empuje.', focus: 'cyl' },
  ],
  checks: [
    { at: 0.5, sig: '%I0.2', value: true },
    { at: 4.5, sig: '%I0.3', value: true },
    { at: 4.5, obj: 'cyl', key: 'position', op: '>=', value: 0.95 },
    { at: 11.5, sig: '%I0.2', value: true },
    { at: 11.5, obj: 'cyl', key: 'position', op: '<=', value: 0.05 },
  ],
};

// public/plant-engine.js:187-195, public/plant-engine.js:630-636, public/plant-engine.js:1450-1459, public/plant-engine.js:2253-2314
plant.garage = {
  title: 'Portón de garaje: apertura y cierre seguro',
  what: 'Puerta industrial levadiza de paneles articulados con motor bidireccional y finales de carrera de límite.',
  how: [
    'Conecta la orden de subir a %Q0.0 y la de bajar a %Q0.1.',
    'Usa los finales de carrera %I0.2 (abajo) e %I0.3 (arriba) para detener el motor automáticamente.',
    'Enclava ambas salidas para evitar órdenes simultáneas que sobrecalienten el mecanismo.',
  ],
  warn: ['Enviar subir y bajar al mismo tiempo provoca bloqueo mecánico y riesgo de avería térmica.'],
  duration: 18,
  scene: [
    { id: 'sw1', type: 'switch', x: 20, y: 50, w: 70, h: 80, label: 'Abrir', address: '%I0.0' },
    { id: 'sw2', type: 'switch', x: 100, y: 50, w: 70, h: 80, label: 'Cerrar', address: '%I0.1' },
    { id: 'gar', type: 'garage', x: 195, y: 5, w: 380, h: 260, label: 'Portón seccional', address: '%Q0.0', reverseAddress: '%Q0.1', lowAddress: '%I0.2', highAddress: '%I0.3', travel: 4 },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.1', '!%I0.3']] },
    { out: '%Q0.1', terms: [['%I0.1', '!%I0.0', '!%I0.2']] },
  ],
  timeline: [
    { at: 0, say: 'Portón seccional industrial cerrado: el final de carrera inferior %I0.2 confirma el cierre.', focus: 'gar' },
    { at: 1, act: { toggle: 'sw1' }, say: 'Damos orden de apertura %I0.0: el motor sube las secciones hasta activar el sensor superior %I0.3.', focus: 'gar' },
    { at: 6, say: 'Al llegar arriba, el final de carrera corta la bobina para no forzar la transmisión.', focus: 'gar' },
    { at: 8, acts: [{ toggleOff: 'sw1' }, { toggle: 'sw2' }], say: 'Activamos la orden de cierre %I0.1: el portón desciende de forma controlada.', focus: 'gar' },
    { at: 13, say: 'Al tocar el piso, el sensor inferior %I0.2 detiene la marcha y confirma el aislamiento de la nave.', focus: 'gar' },
    { at: 15, act: { toggleOff: 'sw2' }, say: 'El acceso queda bloqueado con seguridad hasta la próxima maniobra autorizada.', focus: 'gar' },
  ],
  checks: [
    { at: 0.5, sig: '%I0.2', value: true },
    { at: 5.5, sig: '%I0.3', value: true },
    { at: 5.5, obj: 'gar', key: 'position', op: '>=', value: 0.95 },
    { at: 13, sig: '%I0.2', value: true },
    { at: 13, obj: 'gar', key: 'position', op: '<=', value: 0.05 },
  ],
};
