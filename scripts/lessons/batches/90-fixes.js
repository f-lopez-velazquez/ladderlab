// Lecciones corregidas a mano (se cargan al final y sustituyen a las de los lotes anteriores).
plant.mixer = {
  title: 'Mezcladora: fundir los colores del depósito',
  what: 'Gira unas paletas dentro del depósito hasta que los líquidos de colores se funden en un solo color uniforme.',
  how: [
    'Se monta sobre la tapa del depósito y se enciende con una salida (%Q).',
    'Las paletas deben quedar cubiertas por líquido: en vacío giran sin mezclar nada.',
    'Cuanto más tiempo giran, más se parecen los colores; al final queda una sola capa.',
  ],
  warn: ['Si el depósito está casi vacío la mezcladora gira en el aire: es desperdicio y desgaste.'],
  duration: 16,
  scene: [
    { id: 'sw', type: 'switch', x: 40, y: 150, w: 70, h: 80, label: 'Mezclar', address: '%I0.0' },
    { id: 'tk', type: 'tank', x: 300, y: 76, w: 190, h: 190, label: 'Depósito', capacity: 100, level: 80, layers: [['blue', 40], ['yellow', 40]], lowAddress: '%I0.3', highAddress: '%I0.2' },
    { id: 'mx', type: 'mixer', x: 0, y: 0, w: 96, h: 190, label: 'Mezcladora', address: '%Q0.0', mixTime: 10 },
    { id: 'qs', type: 'liquid_sensor', x: 100, y: 120, w: 96, h: 84, label: 'Detector', address: '%I0.1', detectColor: '#2fa14b' },
    { id: 'lamp', type: 'lamp', x: 150, y: 150, w: 70, h: 80, label: 'Verde', address: '%Q0.1' },
  ],
  dock: [['mx', 'mount', 'tk', 'top'], ['qs', 'mount', 'tk', 'wallL', 0.5]],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'Dos líquidos sin mezclar: azul abajo y amarillo arriba. El detector de color verde está apagado.', focus: 'tk' },
    { at: 2, act: { toggle: 'sw' }, say: 'Encendemos la mezcladora: las paletas giran sumergidas en el líquido y empiezan a revolver.', focus: 'mx' },
    { at: 4.5, say: 'Los colores se funden poco a poco. En cuanto el líquido se vuelve verde, el detector lo ve y se enciende.', focus: 'qs' },
    { at: 9, say: 'Sigue girando: el color se vuelve cada vez más uniforme de arriba abajo.', focus: 'tk' },
    { at: 12.5, say: 'Mezcla lista: un solo color en todo el depósito.', focus: 'tk' },
    { at: 14, act: { toggleOff: 'sw' }, say: 'Apagamos la mezcladora. Una vez mezclado, el líquido ya no se separa.', focus: 'mx' },
  ],
  checks: [
    { at: 1.5, sig: '%Q0.1', value: false },
    { at: 2.3, obj: 'tk', key: 'mix', op: '<=', value: 0.25 },
    { at: 12.8, obj: 'tk', key: 'mix', op: '==', value: 1 },
    { at: 12.8, sig: '%Q0.1', value: true },
  ],
};

plant.liquid_sensor = {
  title: 'Detector de color: ¿qué líquido hay aquí?',
  what: 'Mira el líquido a la altura donde está acoplado y se activa cuando su color es el que le pediste.',
  how: [
    'Se acopla a la pared del depósito (o a una tubería) y lee lo que hay a su altura.',
    'Se le elige el color a detectar: rojo, naranja, amarillo, verde, azul, violeta o agua.',
    'Si el líquido está en capas, cada altura puede dar un color distinto hasta mezclarlo.',
  ],
  warn: ['Por encima del nivel del líquido no hay nada que leer: el detector no se activa.'],
  duration: 17,
  scene: [
    { id: 'sw', type: 'switch', x: 40, y: 150, w: 70, h: 80, label: 'Mezclar', address: '%I0.0' },
    { id: 'tk', type: 'tank', x: 300, y: 76, w: 190, h: 190, label: 'Depósito', capacity: 100, level: 80, layers: [['blue', 40], ['yellow', 40]], lowAddress: '%I0.3', highAddress: '%I0.2' },
    { id: 'mx', type: 'mixer', x: 0, y: 0, w: 96, h: 190, label: 'Mezcladora', address: '%Q0.0', mixTime: 10 },
    { id: 'qs', type: 'liquid_sensor', x: 100, y: 190, w: 96, h: 84, label: 'Detector', address: '%I0.1', detectColor: '#1f5fd1' },
    { id: 'lamp', type: 'lamp', x: 150, y: 150, w: 70, h: 80, label: 'Azul', address: '%Q0.1' },
  ],
  dock: [['mx', 'mount', 'tk', 'top'], ['qs', 'mount', 'tk', 'wallL', 0.12]],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'El detector está pegado a la pared, abajo, donde hay líquido azul: su piloto azul está encendido.', focus: 'qs' },
    { at: 3, act: { toggle: 'sw' }, say: 'Encendemos la mezcladora: el azul y el amarillo empiezan a fundirse.', focus: 'mx' },
    { at: 5, say: 'El líquido junto al detector ya no es azul: el detector se apaga.', focus: 'qs' },
    { at: 9, say: 'Sigue mezclando: el color se acerca al verde.', focus: 'tk' },
    { at: 12.8, say: 'Mezcla terminada: verde por todos lados. Este detector sólo busca azul y ya no se activa.', focus: 'tk' },
    { at: 15, act: { toggleOff: 'sw' }, say: 'Apagamos la mezcladora.', focus: 'mx' },
  ],
  checks: [
    { at: 2, sig: '%Q0.1', value: true },
    { at: 5, sig: '%Q0.1', value: false },
    { at: 14, obj: 'tk', key: 'mix', op: '==', value: 1 },
    { at: 14, sig: '%Q0.1', value: false },
  ],
};

// Codo de 90°: cabe en la escena con las etiquetas visibles (la rama horizontal queda más abajo).
plant.pipe_elbow = {
  ...plant.pipe_elbow,
  scene: [
    { id: 'sw', type: 'switch', x: 20, y: 40, w: 70, h: 80, label: 'Llenar', address: '%I0.0' },
    { id: 'src', type: 'water_source', x: 153, y: 50, w: 100, h: 56, label: 'Alimentación', fluid: 'blue', rate: 14 },
    { id: 'v', type: 'valve', x: 251, y: 53, w: 76, h: 50, label: 'Válvula', address: '%Q0.0' },
    { id: 'elbow', type: 'pipe_elbow', x: 323, y: 72, w: 80, h: 56, label: 'Codo 90°' },
    { id: 'tk', type: 'tank', x: 340, y: 124, w: 170, h: 142, label: '', capacity: 100, level: 10 },
  ],
};

// Tolva: dosifica por avance de la banda (con la banda detenida espera y no amontona cajas).
plant.dispenser = {
  ...plant.dispenser,
  title: 'Tolva: suelta cajas al ritmo de la banda',
  what: 'Deja caer cajas sobre la banda con una cadencia fija que sólo avanza mientras la banda se mueve.',
  how: [
    'Se coloca sobre una banda: la caja cae en la cinta justo bajo su boca.',
    'Es un recurso del escenario: no usa salidas (%Q) del Ladder.',
    'La primera caja cae por reloj; las siguientes se cuentan sólo con la banda en marcha.',
    'Si una caja todavía cubre la boca, la tolva espera a que quede libre.',
  ],
  warn: ['Con la banda detenida (una caja esperando frente a un sensor) la tolva no suelta más cajas.'],
  scene: plant.dispenser.scene.map((o) => (o.id === 'sw' ? { ...o, y: 40 } : o)),
  duration: 14,
  timeline: [
    { at: 0, say: 'La tolva está lista sobre la banda. Todavía no ha caído nada.', focus: 'dsp' },
    { at: 2.7, say: 'Cumplido su intervalo, suelta la primera caja sobre la banda detenida.', focus: 'dsp' },
    { at: 4.5, say: 'Con la banda parada la tolva espera: no amontona más cajas detrás de la primera.', focus: 'dsp' },
    { at: 6, act: { toggle: 'sw' }, say: 'Arrancamos la banda: la caja se aleja de la boca y la cadencia vuelve a contar.', focus: 'cv' },
    { at: 9.5, say: 'Al avanzar la banda cae la siguiente caja, bien separada de la primera.', focus: 'dsp' },
    { at: 11.5, act: { toggleOff: 'sw' }, say: 'Paramos la banda: la tolva vuelve a esperar.', focus: 'cv' },
  ],
  checks: [
    { at: 3.5, obj: 'dsp', key: 'totalDispensed', op: '>=', value: 1 },
    { at: 5.5, obj: 'dsp', key: 'waitingBelt', value: true },
    { at: 10.5, obj: 'dsp', key: 'totalDispensed', op: '>=', value: 2 },
    { at: 13.5, obj: 'dsp', key: 'waitingBelt', value: true },
  ],
};

// Cochera: más pequeña para que su marco y la etiqueta no toquen el borde de la escena.
plant.garage = {
  ...plant.garage,
  scene: plant.garage.scene.map((o) => (o.id === 'gar' ? { ...o, x: 215, y: 38, w: 330, h: 205 } : o)),
};

// Desviador: interruptores arriba, banda con cajas debajo y rampas acopladas a las dos salidas (sin encimarse).
{
  const place = {
    sw: { x: 14, y: 20 }, sw2: { x: 94, y: 20 },
    cv1: { x: 14, y: 140, w: 190, h: 60 },
    c1: { x: 130, y: 96 }, c2: { x: 26, y: 96 },
    dv: { x: 204, y: 115, w: 160, h: 110 },
    chA: { x: 364, y: 124, w: 110, h: 60 },
    chB: { x: 364, y: 206, w: 110, h: 60 },
  };
  plant.diverter = {
    ...plant.diverter,
    scene: plant.diverter.scene.map((o) => ({ ...o, ...(place[o.id] || {}), ...(o.id === 'chA' ? { label: 'Rampa A' } : o.id === 'chB' ? { label: 'Rampa B' } : {}) })),
    dock: [['dv', 'in', 'cv1', 'out'], ['chA', 'in', 'dv', 'out_a'], ['chB', 'in', 'dv', 'out_b']],
  };
}

// Depósito: los dos interruptores no tapan la etiqueta de la fuente.
plant.tank = {
  ...plant.tank,
  scene: plant.tank.scene.map((o) => (o.id === 'sw' ? { ...o, y: 22, h: 70 } : o.id === 'sw2' ? { ...o, x: 96, y: 22, h: 70 } : o)),
};
