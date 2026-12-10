// Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
// contacto_nc: prefijo ! según scripts/lessons/FORMAT.md:51 y public/component-help.js:21
ladder.contacto_nc = {
  title: 'Contacto normalmente cerrado',
  what: 'Conduce mientras su señal vale 0 y se abre cuando pasa a 1, invirtiendo la condición.',
  how: [
    'Deja pasar corriente en reposo, cuando la variable asignada todavía no se activa.',
    'Al recibir un 1 lógico, el contacto se abre y corta el paso hacia la bobina.',
    'Es el segundo símbolo de la paleta Ladder, con una diagonal sobre el contacto.',
  ],
  warn: [
    'Si el sensor físico ya es normalmente cerrado, poner otro contacto NC en el programa invertirá la lógica dos veces.',
  ],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 40, y: 80, w: 90, h: 100, label: 'Mando %I0.0', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 440, y: 80, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['!%I0.0']] }],
  watch: [
    { label: 'Mando %I0.0', address: '%I0.0' },
    { label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  timeline: [
    { at: 0, say: 'El mando vale 0: el contacto cerrado deja pasar corriente y la bobina enciende el piloto.', focus: 'lamp' },
    { at: 2, act: { toggle: 'sw' }, say: 'El mando pasa a 1: el contacto se abre, corta el paso y el piloto se apaga.', focus: 'sw' },
    { at: 6, act: { toggleOff: 'sw' }, say: 'El mando vuelve a 0: el contacto se cierra nuevamente y el piloto vuelve a encender.', focus: 'lamp' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: true },
    { at: 4, sig: '%Q0.0', value: false },
    { at: 8, sig: '%Q0.0', value: true },
  ],
};

// bobina: asignación directa por defecto según scripts/lessons/FORMAT.md:45 y public/component-help.js:17
ladder.bobina = {
  title: 'Bobina de salida normal',
  what: 'Copia el resultado lógico del peldaño hacia una salida física o marca de memoria.',
  how: [
    'Se coloca en el extremo derecho del peldaño como la acción a ejecutar.',
    'Se energiza y pone un 1 en su dirección mientras el circuito tenga continuidad.',
    'En cuanto se abre un contacto a la izquierda, la bobina se desenergiza y vuelve a 0.',
  ],
  warn: [
    'No retiene el estado por sí sola; para mantenerla encendida tras soltar el mando se requiere un enclavamiento.',
  ],
  duration: 10,
  scene: [
    { id: 'btn', type: 'button_no', x: 40, y: 80, w: 90, h: 100, label: 'Pulsador %I0.0', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 440, y: 80, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  watch: [
    { label: 'Pulsador %I0.0', address: '%I0.0' },
    { label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  timeline: [
    { at: 0, say: 'Sin pulsar, la entrada vale 0: el peldaño no conduce y la bobina mantiene el piloto apagado.', focus: 'btn' },
    { at: 2, act: { hold: 'btn', s: 3 }, say: 'Presionamos el pulsador: hay continuidad lógica y la bobina activa la salida %Q0.0.', focus: 'lamp' },
    { at: 6, say: 'Al soltar el botón, el flujo se interrumpe y la bobina apaga el piloto de inmediato.', focus: 'btn' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3.5, sig: '%Q0.0', value: true },
    { at: 7, sig: '%Q0.0', value: false },
  ],
};

// bobina_set: fijación con memoria según scripts/lessons/FORMAT.md:46 y public/component-help.js:17
ladder.bobina_set = {
  title: 'Bobina de activación Set',
  what: 'Fija una salida o marca en 1 al energizarse y la retiene aunque la orden termine.',
  how: [
    'Se programa con el tipo Set en el extremo derecho del peldaño de encendido.',
    'Un pulso momentáneo en sus condiciones basta para encender y memorizar la salida.',
    'La salida continúa en 1 indefinidamente hasta que una bobina Reset la desactive.',
  ],
  warn: [
    'No se apaga cuando la condición de entrada vuelve a 0; requiere obligatoriamente una bobina Reset para apagarse.',
  ],
  duration: 12,
  scene: [
    { id: 'b_set', type: 'button_no', x: 40, y: 40, w: 90, h: 90, label: 'Marcha %I0.0', address: '%I0.0' },
    { id: 'b_rst', type: 'button_no', x: 40, y: 150, w: 90, h: 90, label: 'Paro %I0.1', address: '%I0.1' },
    { id: 'lamp', type: 'lamp', x: 440, y: 90, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']], type: 'bobina_set' },
    { out: '%Q0.0', terms: [['%I0.1']], type: 'bobina_reset' },
  ],
  watch: [
    { label: 'Marcha %I0.0', address: '%I0.0' },
    { label: 'Paro %I0.1', address: '%I0.1' },
    { label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  timeline: [
    { at: 0, say: 'El piloto comienza en 0. La bobina Set espera un pulso para enclavar.', focus: 'b_set' },
    { at: 2, act: { press: 'b_set' }, say: 'Pulsamos Set: la bobina se energiza y memoriza el estado 1 en la salida.', focus: 'lamp' },
    { at: 5, say: 'El pulsador ya se soltó y vale 0, pero el piloto sigue encendido por el Set.', focus: 'lamp' },
    { at: 7, act: { press: 'b_rst' }, say: 'Para apagarlo necesitamos la bobina Reset, que regresa la salida a 0.', focus: 'b_rst' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3, sig: '%Q0.0', value: true },
    { at: 6, sig: '%Q0.0', value: true },
    { at: 8.5, sig: '%Q0.0', value: false },
  ],
};

// bobina_reset: borrado de retención según scripts/lessons/FORMAT.md:46 y public/component-help.js:17
ladder.bobina_reset = {
  title: 'Bobina de desactivación Reset',
  what: 'Apaga una salida o marca enclavada, obligándola a volver a 0 al recibir energía.',
  how: [
    'Se programa con el tipo Reset para desenclavar variables puestas a 1 con Set.',
    'Al activarse su peldaño, escribe un 0 inmediato en la dirección asignada.',
    'Se utiliza frecuentemente con pulsadores de paro o señales de seguridad.',
  ],
  warn: [
    'Si Set y Reset se activan en el mismo ciclo, prevalece la bobina que esté más abajo en el programa.',
  ],
  duration: 12,
  scene: [
    { id: 'b_set', type: 'button_no', x: 40, y: 40, w: 90, h: 90, label: 'Marcha %I0.0', address: '%I0.0' },
    { id: 'b_rst', type: 'button_no', x: 40, y: 150, w: 90, h: 90, label: 'Paro %I0.1', address: '%I0.1' },
    { id: 'lamp', type: 'lamp', x: 440, y: 90, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']], type: 'bobina_set' },
    { out: '%Q0.0', terms: [['%I0.1']], type: 'bobina_reset' },
  ],
  watch: [
    { label: 'Marcha %I0.0', address: '%I0.0' },
    { label: 'Paro %I0.1', address: '%I0.1' },
    { label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  timeline: [
    { at: 0, say: 'La bobina Reset borra la memorización de una salida y la obliga a valer 0.', focus: 'b_rst' },
    { at: 2, act: { press: 'b_set' }, say: 'Primero activamos el piloto con la bobina Set; la señal %Q0.0 queda enclavada.', focus: 'lamp' },
    { at: 5, say: 'El pulsador de marcha ya se soltó, pero la salida sigue encendida esperando el Reset.', focus: 'lamp' },
    { at: 7, act: { press: 'b_rst' }, say: 'Pulsamos Paro: la bobina Reset se energiza y apaga la salida al instante.', focus: 'b_rst' },
    { at: 9, say: 'Al soltarse el paro, la salida se queda en 0 sin reactivarse sola.', focus: 'lamp' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3, sig: '%Q0.0', value: true },
    { at: 6, sig: '%Q0.0', value: true },
    { at: 8, sig: '%Q0.0', value: false },
    { at: 10.5, sig: '%Q0.0', value: false },
  ],
};
