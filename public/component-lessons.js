/* Lecciones de la ayuda «i» (una por componente de planta y por instrucción Ladder). ARCHIVO GENERADO por scripts/lessons/build.cjs
   desde scripts/lessons/batches/*.js. Datos puros: sin código ejecutable propio, sin DOM. Formato: scripts/lessons/FORMAT.md. */
(function (root) {
  'use strict';
  const plant = {}, ladder = {};
  /* ── 00-core.js ── */
  // Lecciones modelo escritas a mano (no se regeneran con Gemini).
    plant.tank = {
      title: 'Depósito: llenar, medir y vaciar',
      what: 'Almacena líquido, mide su nivel con dos sensores (L y H) y avisa si se derrama.',
      how: [
        'El líquido entra por la boca lateral o por la de arriba; sale por la boca inferior derecha.',
        'Los sensores L y H cambian de valor cuando el líquido sube o baja por su altura.',
        'La válvula de desagüe saca líquido por abajo; si no hay tubería enlazada, cae al piso.',
      ],
      warn: ['Si la bomba sigue trabajando con el depósito lleno, el líquido se derrama y se pierde.'],
      duration: 18,
      scene: [
        { id: 'sw', type: 'switch', x: 14, y: 4, w: 70, h: 80, label: 'Llenar', address: '%I0.0' },
        { id: 'sw2', type: 'switch', x: 110, y: 4, w: 70, h: 80, label: 'Vaciar', address: '%I0.1' },
        { id: 'src', type: 'water_source', x: 10, y: 120, w: 112, h: 100, label: 'Fuente', fluid: 'water' },
        { id: 'pump', type: 'pump', x: 150, y: 140, w: 96, h: 72, label: 'Bomba', address: '%Q0.0', rate: 12 },
        { id: 'tk', type: 'tank', x: 330, y: 20, w: 170, h: 238, label: 'Depósito', capacity: 100, level: 8, low: 20, high: 80, lowAddress: '%I0.3', highAddress: '%I0.2', reverseAddress: '%Q0.1', rate: 14 },
      ],
      dock: [['pump', 'out', 'tk', 'in'], ['src', 'out', 'pump', 'in']],
      program: [
        { out: '%Q0.0', terms: [['%I0.0', '!%I0.2']] },
        { out: '%Q0.1', terms: [['%I0.1']] },
      ],
      timeline: [
        { at: 0, say: 'Este es un depósito casi vacío. Los marcadores L y H indican dos niveles.', focus: 'tk' },
        { at: 1, act: { toggle: 'sw' }, say: 'Activamos la bomba: el líquido entra por la boca lateral y el nivel sube.', focus: 'pump' },
        { at: 5, say: 'Al pasar por L y por H los sensores cambian de valor; así el control sabe cuánto hay.', focus: 'tk' },
        { at: 8, say: 'Al llegar a H la bomba se detiene. Si siguiera, el depósito se derramaría.', focus: 'tk' },
        { at: 10, acts: [{ toggleOff: 'sw' }, { toggle: 'sw2' }], say: 'Apagamos el llenado y abrimos el desagüe: el líquido sale por abajo y cae al piso.', focus: 'tk' },
        { at: 16, act: { toggleOff: 'sw2' }, say: 'Cerramos el desagüe. El nivel se queda donde está.', focus: 'tk' },
      ],
      checks: [
        { at: 9, obj: 'tk', key: 'pct', op: '>=', value: 79 },
        { at: 15.5, obj: 'tk', key: 'pct', op: '<=', value: 20 },
      ],
    };

    ladder.contacto_no = {
      title: 'Contacto normalmente abierto',
      what: 'Deja pasar la corriente cuando su señal vale 1; si vale 0, la corta.',
      how: [
        'Se coloca a la izquierda de la bobina que quieres gobernar.',
        'Su dirección apunta a una entrada (%I), una salida (%Q) o una marca (%M).',
        'Varios contactos en serie piden que TODOS se cumplan; en paralelo basta UNO.',
      ],
      warn: ['Un contacto no «recuerda»: en cuanto su señal vuelve a 0, deja de conducir.'],
      duration: 10,
      scene: [
        { id: 'sw', type: 'switch', x: 40, y: 80, w: 90, h: 100, label: 'Orden %I0.0', address: '%I0.0' },
        { id: 'lamp', type: 'lamp', x: 440, y: 80, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
      ],
      program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
      watch: [{ label: 'Orden %I0.0', address: '%I0.0' }, { label: 'Piloto %Q0.0', address: '%Q0.0' }],
      timeline: [
        { at: 0, say: 'La orden vale 0: el contacto no conduce y el piloto está apagado.', focus: 'sw' },
        { at: 2, act: { toggle: 'sw' }, say: 'La orden pasa a 1: el contacto conduce y la bobina enciende el piloto.', focus: 'lamp' },
        { at: 6, act: { toggleOff: 'sw' }, say: 'La orden vuelve a 0: el contacto corta y el piloto se apaga de inmediato.', focus: 'sw' },
      ],
      checks: [
        { at: 3, sig: '%Q0.0', value: true },
        { at: 8, sig: '%Q0.0', value: false },
      ],
    };

  /* ── 10-ladder-basicas.js ── */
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

  /* ── 11-ladder-tiempo.js ── */
  // Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
  ladder.temporizador_ton = {
    title: 'Temporizador con retardo a la conexión (TON)',
    what: 'Mantiene apagada su salida hasta que la entrada permanece activa durante el tiempo programado.',
    how: [
      'Se activa con una condición continua a la izquierda y se le define un tiempo de retardo.',
      'Al cumplirse el tiempo con la entrada encendida, su contacto se cierra y activa la salida.',
      'Si la entrada se apaga antes de cumplir el tiempo, el conteo se reinicia desde cero.',
    ],
    warn: ['No sirve con pulsos breves: necesita que la orden de entrada se mantenga activa todo el tiempo.'],
    duration: 12,
    scene: [
      { id: 'sw', type: 'switch', x: 40, y: 80, w: 90, h: 100, label: 'Mando %I0.0', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 450, y: 80, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    program: [
      { out: 'T1.0', terms: [['%I0.0']], type: 'temporizador_ton', ms: 2000 },
      { out: '%Q0.0', terms: [['T1.0']] },
    ],
    watch: [
      { label: 'Mando %I0.0', address: '%I0.0' },
      { label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    timeline: [
      { at: 0, say: 'El mando está apagado: el temporizador no cuenta y el piloto permanece apagado.', focus: 'sw' },
      { at: 2, act: { toggle: 'sw' }, say: 'Activamos el mando: comienza el conteo de 2 segundos mientras el piloto sigue apagado.', focus: 'sw' },
      { at: 4.5, say: 'Se cumplen los 2 segundos: el contacto T1.0 se cierra y enciende el piloto.', focus: 'lamp' },
      { at: 7, act: { toggleOff: 'sw' }, say: 'Al apagar el mando, el temporizador se reinicia y el piloto se apaga de inmediato.', focus: 'sw' },
      { at: 9, act: { toggle: 'sw' }, say: 'Si damos una orden breve y la quitamos antes de 2 segundos, no alcanzará a encender.', focus: 'sw' },
      { at: 10, act: { toggleOff: 'sw' }, say: 'El conteo se interrumpió a 1 segundo, por lo que el piloto nunca llegó a encenderse.', focus: 'lamp' },
    ],
    checks: [
      { at: 3, sig: '%Q0.0', value: false },
      { at: 4.5, sig: '%Q0.0', value: true },
      { at: 8, sig: '%Q0.0', value: false },
      { at: 10.5, sig: '%Q0.0', value: false },
    ],
  };

  ladder.temporizador_tof = {
    title: 'Temporizador con retardo a la desconexión (TOF)',
    what: 'Enciende su salida al recibir señal y la mantiene encendida durante un tiempo tras apagarse la entrada.',
    how: [
      'Enciende la salida de inmediato en cuanto la señal de entrada pasa a 1.',
      'El conteo de retardo comienza únicamente cuando la señal de entrada vuelve a 0.',
      'La salida permanece encendida durante el tiempo de espera y se apaga al terminar.',
    ],
    warn: ['Si la entrada vuelve a activarse mientras está contando, el tiempo se reinicia y la salida no se apaga.'],
    duration: 12,
    scene: [
      { id: 'sw', type: 'switch', x: 40, y: 80, w: 90, h: 100, label: 'Mando %I0.0', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 450, y: 80, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    program: [
      { out: 'T1.0', terms: [['%I0.0']], type: 'temporizador_tof', ms: 2000 },
      { out: '%Q0.0', terms: [['T1.0']] },
    ],
    watch: [
      { label: 'Mando %I0.0', address: '%I0.0' },
      { label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    timeline: [
      { at: 0, say: 'Con la entrada en reposo, el temporizador no opera y el piloto permanece apagado.', focus: 'sw' },
      { at: 2, act: { toggle: 'sw' }, say: 'Activamos el mando: la salida enciende al instante junto con la entrada.', focus: 'lamp' },
      { at: 5, act: { toggleOff: 'sw' }, say: 'Apagamos el mando: aquí inicia el retardo de 2 segundos con el piloto aún encendido.', focus: 'sw' },
      { at: 6, say: 'El mando ya vale 0, pero el temporizador sostiene la energía durante el tiempo programado.', focus: 'lamp' },
      { at: 7.5, say: 'Se agota el tiempo de retardo: el contacto se abre y el piloto finalmente se apaga.', focus: 'lamp' },
      { at: 9.5, act: { toggle: 'sw' }, say: 'Al volver a encender el mando, la salida responde encendiendo de inmediato.', focus: 'sw' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 3, sig: '%Q0.0', value: true },
      { at: 6, sig: '%Q0.0', value: true },
      { at: 8, sig: '%Q0.0', value: false },
      { at: 10, sig: '%Q0.0', value: true },
    ],
  };

  ladder.temporizador_tp = {
    title: 'Temporizador de pulso (TP)',
    what: 'Genera una salida activa durante un tiempo fijo e invariable al recibir un pulso en su entrada.',
    how: [
      'Al activarse la entrada, la salida enciende de inmediato por la duración exacta programada.',
      'Ignora si la entrada se apaga antes o si permanece encendida: el pulso dura siempre lo mismo.',
      'Para generar un nuevo pulso, la entrada debe pasar primero a 0 y volver a encenderse.',
    ],
    warn: ['No prolonga el tiempo si se vuelve a pulsar mientras está activo; el pulso no se puede extender.'],
    duration: 11,
    scene: [
      { id: 'btn', type: 'button_no', x: 40, y: 80, w: 90, h: 100, label: 'Disparo %I0.0', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 450, y: 80, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    program: [
      { out: 'T1.0', terms: [['%I0.0']], type: 'temporizador_tp', ms: 2500 },
      { out: '%Q0.0', terms: [['T1.0']] },
    ],
    watch: [
      { label: 'Disparo %I0.0', address: '%I0.0' },
      { label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    timeline: [
      { at: 0, say: 'Circuito en reposo: la entrada no tiene señal y el piloto está apagado.', focus: 'btn' },
      { at: 2, act: { press: 'btn' }, say: 'Un pulso corto en el pulsador inicia el pulso calibrado de 2.5 segundos.', focus: 'lamp' },
      { at: 3.5, say: 'El pulsador ya se soltó, pero la salida sigue encendida con precisión.', focus: 'lamp' },
      { at: 5, say: 'Terminan los 2.5 segundos y el piloto se apaga de forma automática.', focus: 'lamp' },
      { at: 6.5, act: { hold: 'btn', s: 3 }, say: 'Ahora mantenemos presionado el pulsador por 3 segundos.', focus: 'btn' },
      { at: 8, say: 'Aunque el botón siga presionado, el pulso termina exactamente a los 2.5 segundos.', focus: 'lamp' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 3, sig: '%Q0.0', value: true },
      { at: 5, sig: '%Q0.0', value: false },
      { at: 7.5, sig: '%Q0.0', value: true },
      { at: 9.2, sig: '%Q0.0', value: false },
    ],
  };

  ladder.contador_ctu = {
    title: 'Contador ascendente (CTU)',
    what: 'Cuenta pulsos hacia arriba en cada activación de entrada y activa su salida al alcanzar la meta.',
    how: [
      'Cada pulsación en la entrada de conteo incrementa el valor acumulado en una unidad.',
      'Al llegar al valor de preselección (PV), el contacto C0 se activa y enciende la salida.',
      'La entrada de reinicio (R) regresa la cuenta a cero y apaga la salida inmediatamente.',
    ],
    warn: ['Mientras la señal de reinicio esté activa, el contador ignora cualquier nuevo pulso de conteo.'],
    duration: 14,
    scene: [
      { id: 'btn', type: 'button_no', x: 40, y: 80, w: 90, h: 100, label: 'Contar %I0.0', address: '%I0.0' },
      { id: 'rst', type: 'button_no', x: 160, y: 80, w: 90, h: 100, label: 'Reset %I0.1', address: '%I0.1' },
      { id: 'lamp', type: 'lamp', x: 450, y: 80, w: 90, h: 100, label: 'Lleno %Q0.0', address: '%Q0.0' },
    ],
    program: [
      { out: 'C0', terms: [['%I0.0']], type: 'contador_ctu', pv: 3, reset: '%I0.1' },
      { out: '%Q0.0', terms: [['C0']] },
    ],
    watch: [
      { label: 'Contar %I0.0', address: '%I0.0' },
      { label: 'Reset %I0.1', address: '%I0.1' },
      { label: 'Salida %Q0.0', address: '%Q0.0' },
    ],
    timeline: [
      { at: 0, say: 'El contador inicia en cero: la meta es 3 pulsos y el piloto está apagado.', focus: 'btn' },
      { at: 2, act: { press: 'btn' }, say: 'Primer pulso: el contador acumula 1; la salida sigue en reposo.', focus: 'btn' },
      { at: 4, act: { press: 'btn' }, say: 'Segundo pulso: el valor acumulado sube a 2.', focus: 'btn' },
      { at: 6, act: { press: 'btn' }, say: 'Tercer pulso: se alcanza la meta de 3 y el piloto de aviso se enciende.', focus: 'lamp' },
      { at: 8.5, act: { press: 'btn' }, say: 'Pulsos adicionales mantienen la salida encendida mientras no se reinicie.', focus: 'lamp' },
      { at: 10.5, act: { press: 'rst' }, say: 'Pulsamos el botón de reinicio: la cuenta vuelve a 0 y el piloto se apaga.', focus: 'rst' },
    ],
    checks: [
      { at: 5, sig: '%Q0.0', value: false },
      { at: 6.5, sig: '%Q0.0', value: true },
      { at: 9, sig: '%Q0.0', value: true },
      { at: 11, sig: '%Q0.0', value: false },
    ],
  };

  ladder.contador_ctd = {
    title: 'Contador descendente (CTD)',
    what: 'Resta una cuenta con cada pulso de entrada y activa su salida cuando el valor llega a cero.',
    how: [
      'La entrada de carga (LD) inicializa el contador con el valor prefijado (PV).',
      'Cada pulso en la entrada de descuento disminuye la cuenta acumulada en uno.',
      'Al llegar a cero, su contacto se cierra y enciende el actuador o piloto conectado.',
    ],
    warn: ['Antes de comenzar a descontar, requiere cargar el valor prefijado mediante la entrada de carga.'],
    duration: 14,
    scene: [
      { id: 'btn', type: 'button_no', x: 40, y: 80, w: 90, h: 100, label: 'Descontar %I0.0', address: '%I0.0' },
      { id: 'load', type: 'button_no', x: 160, y: 80, w: 90, h: 100, label: 'Cargar %I0.1', address: '%I0.1' },
      { id: 'lamp', type: 'lamp', x: 450, y: 80, w: 90, h: 100, label: 'Cero %Q0.0', address: '%Q0.0' },
    ],
    program: [
      { out: 'C0', terms: [['%I0.0']], type: 'contador_ctd', pv: 3, reset: '%I0.1' },
      { out: '%Q0.0', terms: [['C0']] },
    ],
    watch: [
      { label: 'Descontar %I0.0', address: '%I0.0' },
      { label: 'Cargar %I0.1', address: '%I0.1' },
      { label: 'Salida %Q0.0', address: '%Q0.0' },
    ],
    timeline: [
      { at: 0, say: 'El contador descendente necesita cargar primero el valor inicial programado.', focus: 'load' },
      { at: 1, act: { press: 'load' }, say: 'Pulsamos Cargar: el contador se inicializa con el valor prefijado de 3.', focus: 'load' },
      { at: 3, act: { press: 'btn' }, say: 'Primer pulso de descuento: la cuenta baja de 3 a 2; la salida sigue en 0.', focus: 'btn' },
      { at: 5, act: { press: 'btn' }, say: 'Segundo pulso de descuento: la cuenta acumulada baja a 1.', focus: 'btn' },
      { at: 7, act: { press: 'btn' }, say: 'Tercer pulso: la cuenta llega a 0 y la salida se activa encendiendo el piloto.', focus: 'lamp' },
      { at: 10, act: { press: 'load' }, say: 'Pulsamos Cargar nuevamente: restablece la cuenta a 3 y el piloto se apaga.', focus: 'load' },
    ],
    checks: [
      { at: 2, sig: '%Q0.0', value: false },
      { at: 6, sig: '%Q0.0', value: false },
      { at: 8, sig: '%Q0.0', value: true },
      { at: 11, sig: '%Q0.0', value: false },
    ],
  };

  /* ── 20-mandos.js ── */
  // Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
  // Referencias: public/plant-engine.js:214, public/plant-engine.js:1478, public/component-help.js:72
  plant.button_no = {
    title: 'Pulsador normalmente abierto: orden momentánea',
    what: 'Envía señal únicamente mientras el operador lo mantiene presionado; al soltarlo regresa a reposo por su resorte interno.',
    how: [
      'Se conecta a una entrada digital para dar órdenes momentáneas como arranques, avances manuales o timbres.',
      'En reposo entrega un cero lógico (%I en falso) y al presionarlo cambia a uno lógico (%I en verdadero).',
      'Si requieres que una salida siga encendida tras soltarlo, debes programar una retención en el diagrama Ladder.',
    ],
    warn: ['No lo confundas con un interruptor selector: un pulsador nunca se queda fijo por sí solo al retirarle la mano.'],
    duration: 11,
    scene: [
      { id: 'btn', type: 'button_no', x: 70, y: 85, w: 88, h: 96, label: 'Pulsador NA', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 430, y: 88, w: 76, h: 90, label: 'Piloto', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    timeline: [
      { at: 0, say: 'En reposo, el contacto está abierto: la entrada vale 0 y el piloto permanece apagado.', focus: 'btn' },
      { at: 1.5, act: { press: 'btn' }, say: 'Al pulsar Marcha, el circuito se cierra momentáneamente y enciende el piloto.', focus: 'lamp' },
      { at: 3, say: 'Al soltar el dedo, el resorte abre el contacto y el piloto se apaga de inmediato.', focus: 'btn' },
      { at: 5, act: { hold: 'btn', s: 2.5 }, say: 'Si sostenemos la pulsación, la señal se mantiene continua durante todo el contacto.', focus: 'btn' },
      { at: 8.5, say: 'Al retirar la presión, la señal regresa a reposo y el piloto vuelve a apagarse.', focus: 'lamp' },
    ],
    checks: [
      { at: 1.6, sig: '%Q0.0', value: true },
      { at: 3.5, sig: '%Q0.0', value: false },
      { at: 6, sig: '%Q0.0', value: true },
      { at: 8.8, sig: '%Q0.0', value: false },
    ],
  };

  // Referencias: public/plant-engine.js:223, public/plant-engine.js:1480, public/component-help.js:72
  plant.button_nc = {
    title: 'Pulsador normalmente cerrado: señal de corte',
    what: 'Mantiene cerrado el paso de corriente en reposo y lo interrumpe únicamente mientras el operador lo presiona.',
    how: [
      'Se emplea como botón de paro de procesos para garantizar que una falla de cableado corte la marcha de inmediato.',
      'En reposo entrega un 1 lógico (%I en verdadero); al pulsarlo abre el circuito y entrega un 0 lógico.',
      'En Ladder basta leerlo con un contacto normalmente abierto para que mantenga energizada la etapa de trabajo.',
    ],
    warn: ['Si un cable hacia el pulsador NC se corta o afloja, la entrada cae a 0 y detiene la máquina por precaución.'],
    duration: 11,
    scene: [
      { id: 'btn', type: 'button_nc', x: 70, y: 85, w: 88, h: 96, label: 'Paro NC', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 430, y: 88, w: 76, h: 90, label: 'Línea activa', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    timeline: [
      { at: 0, say: 'En reposo conduce: el contacto interno está cerrado y la entrada digital recibe corriente (%I vale 1).', focus: 'btn' },
      { at: 2, act: { press: 'btn' }, say: 'Pulsamos Paro: el contacto se abre momentáneamente, la entrada cae a 0 y el piloto se apaga.', focus: 'lamp' },
      { at: 4, say: 'Al soltarlo, el resorte restablece la conducción y la señal vuelve a 1.', focus: 'btn' },
      { at: 6, act: { hold: 'btn', s: 2.5 }, say: 'Si lo mantenemos presionado, la línea permanece interrumpida todo ese lapso.', focus: 'btn' },
      { at: 9, say: 'Al liberarlo, el circuito se reanuda de inmediato.', focus: 'lamp' },
    ],
    checks: [
      { at: 0.5, sig: '%Q0.0', value: true },
      { at: 2.1, sig: '%Q0.0', value: false },
      { at: 4.5, sig: '%Q0.0', value: true },
      { at: 7, sig: '%Q0.0', value: false },
      { at: 9.5, sig: '%Q0.0', value: true },
    ],
  };

  // Referencias: public/plant-engine.js:232, public/plant-engine.js:1488, public/component-help.js:66
  plant.switch = {
    title: 'Selector mantenido: marcha fija y modos',
    what: 'Interruptor giratorio de posiciones estables que conserva su estado sin necesidad de mantenerlo presionado.',
    how: [
      'Se conecta a una entrada digital para seleccionar modos permanentes como Manual/Automático o Encendido general.',
      'Al girarlo a 1, la entrada permanece activa hasta que el operador decida regresarlo manualmente a 0.',
      'No requiere memorización en Ladder para sostener una salida porque su retención es puramente mecánica.',
    ],
    warn: ['Si la planta pierde energía y vuelve, un selector en 1 reactivará de golpe la máquina si no programas una seguridad.'],
    duration: 10,
    scene: [
      { id: 'sw', type: 'switch', x: 80, y: 85, w: 88, h: 96, label: 'Modo cont.', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 420, y: 88, w: 76, h: 90, label: 'Servicio', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    timeline: [
      { at: 0, say: 'El selector está en posición 0: el circuito está abierto y la lámpara apagada.', focus: 'sw' },
      { at: 2, act: { toggle: 'sw' }, say: 'Giramos el selector a 1: queda enclavado mecánicamente y enciende el piloto de servicio.', focus: 'lamp' },
      { at: 4.5, say: 'No hace falta sostenerlo con la mano: el contacto se mantiene cerrado todo el tiempo deseado.', focus: 'sw' },
      { at: 7, act: { toggleOff: 'sw' }, say: 'Giramos de regreso a la posición 0: el contacto se abre y el servicio se apaga.', focus: 'lamp' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 3, sig: '%Q0.0', value: true },
      { at: 6, sig: '%Q0.0', value: true },
      { at: 8, sig: '%Q0.0', value: false },
    ],
  };

  // Referencias: public/plant-engine.js:241, public/plant-engine.js:1482, public/component-help.js:66
  plant.emergency = {
    title: 'Paro de emergencia: corte inmediato y enclavado',
    what: 'Botón tipo hongo con retención mecánica que interrumpe la energía de control al golpearlo ante cualquier peligro.',
    how: [
      'Se conecta a una entrada digital de seguridad como contacto normalmente cerrado (%I vale 1 mientras esté libre).',
      'Al oprimirlo se enclava hacia adentro, abriendo el circuito e interrumpiendo las salidas de inmediato.',
      'Para restablecer la línea, el operador debe girar o destrabar la cabeza manualmente hacia su posición exterior.',
    ],
    warn: ['Desenclavar el paro no debe arrancar la máquina por sí solo: siempre se debe exigir un botón de arranque adicional.'],
    duration: 12,
    scene: [
      { id: 'es', type: 'emergency', x: 60, y: 80, w: 100, h: 100, label: 'Paro seta', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 420, y: 85, w: 76, h: 90, label: 'Línea segura', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    timeline: [
      { at: 0, say: 'En reposo, la seta no está oprimida: entrega señal 1 continua y la línea de trabajo opera con normalidad.', focus: 'es' },
      { at: 2, act: { toggle: 'es' }, say: 'Ante una emergencia se golpea la seta: se enclava mecánicamente, la señal cae a 0 y corta la línea.', focus: 'lamp' },
      { at: 5, say: 'Permanece retenida adentro: nadie puede reactivar la máquina por accidente hasta resolver el peligro.', focus: 'es' },
      { at: 7.5, act: { toggleOff: 'es' }, say: 'Se gira la cabeza para desenclavar: la seta bota hacia afuera y la señal regresa a 1.', focus: 'es' },
      { at: 10, say: 'Con la línea segura reanudada, el sistema queda listo para recibir una nueva orden de marcha.', focus: 'lamp' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: true },
      { at: 3, sig: '%Q0.0', value: false },
      { at: 6, sig: '%Q0.0', value: false },
      { at: 8.5, sig: '%Q0.0', value: true },
    ],
  };

  // Referencias: public/plant-engine.js:250, public/plant-engine.js:1484, public/component-help.js:66
  plant.breaker = {
    title: 'Termomagnético: protección y corte de potencia',
    what: 'Dispositivo de protección que abre el paso eléctrico ante fallas de sobrecarga y reporta su estado de servicio al PLC.',
    how: [
      'Su contacto auxiliar se asocia a una entrada digital para comprobar que el circuito de fuerza está levantado.',
      'En posición cerrada (arriba) entrega 1 indicando que el suministro está disponible y seguro.',
      'Al bajar la palanca manualmente o por disparo, entrega 0 para impedir que el programa arranque actuadores.',
    ],
    warn: ['Nunca rearmes un termomagnético disparado sin verificar antes si hubo un cortocircuito o sobrecalentamiento real.'],
    duration: 12,
    scene: [
      { id: 'bk', type: 'breaker', x: 70, y: 65, w: 92, h: 134, label: 'Protección QF', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 420, y: 85, w: 76, h: 90, label: 'Fuerza lista', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    timeline: [
      { at: 0, say: 'El termomagnético inicia cerrado (arriba): entrega señal 1 y confirma que hay alimentación disponible.', focus: 'bk' },
      { at: 2, act: { toggleOff: 'bk' }, say: 'Bajamos la palanca de protección: el contacto auxiliar se abre, la señal pasa a 0 y la carga se corta.', focus: 'lamp' },
      { at: 5, say: 'Con la protección abierta, el programa sabe que no hay energía para operar de forma segura.', focus: 'bk' },
      { at: 7.5, act: { toggle: 'bk' }, say: 'Subimos la palanca nuevamente: se restablece la conducción y la señal regresa a 1.', focus: 'bk' },
      { at: 10, say: 'El piloto de fuerza lista vuelve a encender y el circuito queda protegido.', focus: 'lamp' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: true },
      { at: 3, sig: '%Q0.0', value: false },
      { at: 6, sig: '%Q0.0', value: false },
      { at: 8.5, sig: '%Q0.0', value: true },
    ],
  };

  // Referencias: public/plant-engine.js:268, public/plant-engine.js:2225, public/component-help.js:87
  plant.lamp = {
    title: 'Piloto señalizador: estado visual del proceso',
    what: 'Indicador luminoso industrial que muestra visualmente al operador si una etapa, motor o alarma está activa.',
    how: [
      'Se conecta a una salida digital (%Q) y se enciende gobernado por una bobina en el diagrama Ladder.',
      'Se asignan colores normalizados según la norma: verde para marcha, rojo para falla y ámbar para advertencia.',
      'Puede parpadear usando marcas de reloj o temporizadores para avisar arranques inminentes o esperas.',
    ],
    warn: ['No dependas de un solo piloto para funciones críticas de seguridad: apóyate siempre en señalización redundante.'],
    duration: 10,
    scene: [
      { id: 'sw', type: 'switch', x: 80, y: 85, w: 88, h: 96, label: 'Mando marcha', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 420, y: 88, w: 76, h: 90, label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    timeline: [
      { at: 0, say: 'El piloto es una salida digital (%Q): mientras su orden valga 0, permanece completamente apagado.', focus: 'lamp' },
      { at: 2, act: { toggle: 'sw' }, say: 'El PLC activa la salida %Q0.0: el piloto se ilumina en el panel indicando marcha o proceso activo.', focus: 'lamp' },
      { at: 4.5, say: 'Ofrece confirmación visual directa al operador para saber el estado de la planta sin revisar la pantalla.', focus: 'lamp' },
      { at: 7, act: { toggleOff: 'sw' }, say: 'Al desactivarse la bobina en el programa, el piloto se apaga en cuanto la señal cae a 0.', focus: 'lamp' },
    ],
    checks: [
      { at: 1, obj: 'lamp', key: 'active', value: false },
      { at: 3, obj: 'lamp', key: 'active', value: true },
      { at: 6, sig: '%Q0.0', value: true },
      { at: 8, obj: 'lamp', key: 'active', value: false },
    ],
  };

  // Referencias: public/plant-engine.js:39, public/plant-engine.js:2359, public/component-help.js:87
  plant.buzzer = {
    title: 'Sirena acústica: alerta sonora para el taller',
    what: 'Actuador acústico de señalización que emite un tono audible para advertir arranques, fallas o riesgos en la nave.',
    how: [
      'Se gobierna desde una salida digital (%Q) asignada a una bobina en el programa Ladder.',
      'Se emplea para avisar que una máquina va a arrancar o para advertir niveles críticos y paros de emergencia.',
      'Suele combinarse con temporizadores para emitir ráfagas cortas intermitentes o un aviso de cinco segundos.',
    ],
    warn: ['No mantengas la sirena sonando de forma indefinida: causa fatiga auditiva y hace que los operarios ignoren las alarmas.'],
    duration: 10,
    scene: [
      { id: 'sw', type: 'switch', x: 80, y: 85, w: 88, h: 96, label: 'Alarma %I0.0', address: '%I0.0' },
      { id: 'bz', type: 'buzzer', x: 420, y: 85, w: 90, h: 100, label: 'Sirena %Q0.0', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    timeline: [
      { at: 0, say: 'La sirena acústica es una salida digital (%Q): en reposo permanece en silencio.', focus: 'bz' },
      { at: 2, act: { toggle: 'sw' }, say: 'Se activa la orden de alarma: la sirena emite sonido continuo para alertar a todo el personal del área.', focus: 'bz' },
      { at: 4.5, say: 'El aviso sonoro no depende de que el operador mire el tablero, por lo que es ideal para advertir arranques.', focus: 'bz' },
      { at: 7, act: { toggleOff: 'sw' }, say: 'Al cesar la condición de alarma, la bobina se desactiva y el sonido se corta de inmediato.', focus: 'bz' },
    ],
    checks: [
      { at: 1, obj: 'bz', key: 'sounding', value: false },
      { at: 3, obj: 'bz', key: 'sounding', value: true },
      { at: 6, sig: '%Q0.0', value: true },
      { at: 8, obj: 'bz', key: 'sounding', value: false },
    ],
  };

  /* ── 21-senal-motor.js ── */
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

  /* ── 22-elevador-brazo.js ── */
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

  /* ── 23-transporte.js ── */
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

  /* ── 24-fluidos.js ── */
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

  /* ── 25-recreativo.js ── */
  // Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
  // plant.game_track · public/plant-engine.js:10, public/plant-engine.js:1451-1456, public/plant-engine.js:2238-2250
  plant.game_track = {
    title: 'Pista de carrera: avance, meta y retorno',
    what: 'Mueve un móvil de forma continua hacia la meta, reporta los extremos con sensores y restablece el origen con una orden de reinicio.',
    how: [
      'La salida principal (%Q) desplaza el móvil a lo largo de la pista hacia la meta.',
      'La orden de inversión o reinicio (%Q) devuelve el móvil al origen inmediatamente.',
      'Los sensores de origen y final (%I) detectan cuándo el móvil está en 0% o 100%.',
    ],
    warn: [
      'Al llegar a la meta el móvil se detiene; no sobrepasa la longitud de la pista.',
    ],
    duration: 12,
    scene: [
      { id: 'sw', type: 'switch', x: 40, y: 20, w: 70, h: 80, label: 'Marcha', address: '%I0.0' },
      { id: 'btn', type: 'button_no', x: 140, y: 20, w: 70, h: 80, label: 'Reiniciar', address: '%I0.1' },
      { id: 'lamp', type: 'lamp', x: 480, y: 20, w: 70, h: 80, label: 'Llegada', address: '%Q0.2' },
      { id: 'track', type: 'game_track', x: 40, y: 130, w: 520, h: 110, label: 'Pista', address: '%Q0.0', reverseAddress: '%Q0.1', lowAddress: '%I0.2', highAddress: '%I0.3', travel: 4 },
    ],
    program: [
      { out: '%Q0.0', terms: [['%I0.0', '!%I0.3']] },
      { out: '%Q0.1', terms: [['%I0.1']] },
      { out: '%Q0.2', terms: [['%I0.3']] },
    ],
    timeline: [
      { at: 0, say: 'El móvil reposa en el origen con el sensor de inicio activo.', focus: 'track' },
      { at: 1.5, act: { toggle: 'sw' }, say: 'Activamos la orden de marcha: el móvil avanza de forma continua hacia la meta.', focus: 'track' },
      { at: 6, say: 'Al cruzar la meta, el sensor de llegada detiene la marcha y enciende el piloto.', focus: 'lamp' },
      { at: 7.5, act: { toggleOff: 'sw' }, say: 'Apagamos la orden de marcha para preparar el reinicio del móvil.', focus: 'sw' },
      { at: 9, act: { press: 'btn' }, say: 'El botón de reinicio activa la segunda salida y devuelve el móvil al origen.', focus: 'btn' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 3.5, obj: 'track', key: 'position', op: '>=', value: 0.4 },
      { at: 6, sig: '%Q0.2', value: true },
      { at: 6, obj: 'track', key: 'position', op: '>=', value: 0.99 },
      { at: 10, obj: 'track', key: 'position', op: '<=', value: 0.01 },
    ],
  };

  // plant.game_gate · public/plant-engine.js:11, public/plant-engine.js:1451-1456, public/plant-engine.js:2248
  plant.game_gate = {
    title: 'Compuerta de caja fuerte: apertura y retorno',
    what: 'Abre un cerrojo circular motorizado mientras su salida permanece activa y se cierra por retroceso al desactivarla, con sensores de posición.',
    how: [
      'La salida (%Q) acciona el mecanismo para abrir la compuerta progresivamente.',
      'Al desactivar la salida (%Q), el cerrojo retrocede solo hasta el cierre total.',
      'Los sensores (%I) informan de compuerta cerrada en origen y abierta al final.',
    ],
    warn: [
      'Si se corta la señal antes de terminar la carrera, la compuerta comenzará a cerrarse.',
    ],
    duration: 11,
    scene: [
      { id: 'sw', type: 'switch', x: 40, y: 35, w: 70, h: 80, label: 'Abrir', address: '%I0.0' },
      { id: 'gate', type: 'game_gate', x: 190, y: 25, w: 220, h: 220, label: 'Compuerta', address: '%Q0.0', lowAddress: '%I0.1', highAddress: '%I0.2', travel: 3 },
      { id: 'lamp_o', type: 'lamp', x: 480, y: 35, w: 70, h: 80, label: 'Abierta', address: '%Q0.1' },
      { id: 'lamp_c', type: 'lamp', x: 480, y: 145, w: 70, h: 80, label: 'Cerrada', address: '%Q0.2' },
    ],
    program: [
      { out: '%Q0.0', terms: [['%I0.0']] },
      { out: '%Q0.1', terms: [['%I0.2']] },
      { out: '%Q0.2', terms: [['%I0.1']] },
    ],
    timeline: [
      { at: 0, say: 'La compuerta inicia completamente cerrada y el sensor activa el piloto de cierre.', focus: 'gate' },
      { at: 1.5, act: { toggle: 'sw' }, say: 'Activamos la orden de apertura: el mecanismo gira y abre el acceso.', focus: 'sw' },
      { at: 5, say: 'Al llegar al tope de apertura, el sensor superior confirma la apertura.', focus: 'lamp_o' },
      { at: 6.5, act: { toggleOff: 'sw' }, say: 'Desactivamos la orden: la compuerta se cierra sola por retroceso automático.', focus: 'gate' },
      { at: 9.5, say: 'La compuerta recupera el cierre total y el sensor inferior vuelve a encenderse.', focus: 'lamp_c' },
    ],
    checks: [
      { at: 1, sig: '%Q0.2', value: true },
      { at: 1, obj: 'gate', key: 'position', op: '<=', value: 0.01 },
      { at: 5, sig: '%Q0.1', value: true },
      { at: 5, obj: 'gate', key: 'position', op: '>=', value: 0.99 },
      { at: 10, sig: '%Q0.2', value: true },
      { at: 10, obj: 'gate', key: 'position', op: '<=', value: 0.01 },
    ],
  };

  // plant.game_signal · public/plant-engine.js:12, public/plant-engine.js:780-784, public/plant-engine.js:2225
  plant.game_signal = {
    title: 'Panel de resultado: aviso visual y acústico',
    what: 'Muestra una figura luminosa y reproduce un tono cuando el autómata confirma una jugada o condición ganadora.',
    how: [
      'Se controla mediante una única salida digital (%Q) asignada en el programa.',
      'Permite seleccionar figuras como estrella, diamante, rayo o corazón.',
      'El autómata decide cuándo activarlo; el panel únicamente expone el veredicto.',
    ],
    warn: [
      'No calcula puntuación ni evalúa reglas; sólo responde a la señal que recibe.',
    ],
    duration: 9,
    scene: [
      { id: 'sw', type: 'switch', x: 60, y: 90, w: 80, h: 90, label: 'Victoria', address: '%I0.0' },
      { id: 'sig', type: 'game_signal', x: 260, y: 75, w: 240, h: 120, label: 'Premio', address: '%Q0.0', arcadeGlyph: 'star', arcadeEffect: 'pulse' },
    ],
    program: [
      { out: '%Q0.0', terms: [['%I0.0']] },
    ],
    timeline: [
      { at: 0, say: 'El panel de resultado espera en reposo la señal de confirmación de la lógica.', focus: 'sig' },
      { at: 1.5, act: { toggle: 'sw' }, say: 'El programa detecta el acierto y excita la salida conectada al panel.', focus: 'sw' },
      { at: 4, say: 'El panel se ilumina con su figura animada y emite el tono asignado.', focus: 'sig' },
      { at: 6.5, act: { toggleOff: 'sw' }, say: 'Al apagarse la orden, el panel queda en silencio y listo para la siguiente jugada.', focus: 'sig' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 3, sig: '%Q0.0', value: true },
      { at: 3, obj: 'sig', key: 'active', value: true },
      { at: 8, sig: '%Q0.0', value: false },
      { at: 8, obj: 'sig', key: 'active', value: false },
    ],
  };

  // plant.game_pad · public/plant-engine.js:13-21, public/plant-engine.js:337, public/plant-engine.js:1478
  plant.game_pad = {
    title: 'Tecla luminosa: pulsador con luz integrada',
    what: 'Combina una superficie amplia de contacto como entrada digital con una luz testigo gobernada por una salida independiente.',
    how: [
      'Su pulsación envía una señal de entrada (%I) mientras el operador la presiona.',
      'La luz interna se conecta a una salida (%Q) para confirmar turnos o acciones.',
      'Facilita crear tableros de respuesta rápida o pulsadores de confirmación.',
    ],
    warn: [
      'La luz no enciende sola al oprimirla; requiere ser activada por el programa.',
    ],
    duration: 11,
    scene: [
      { id: 'pad', type: 'game_pad', x: 120, y: 65, w: 140, h: 140, label: 'Tecla %I0.0', address: '%I0.0', lightAddress: '%Q0.0' },
      { id: 'btn_rst', type: 'button_no', x: 380, y: 85, w: 90, h: 100, label: 'Reset %I0.1', address: '%I0.1' },
    ],
    program: [
      { out: '%Q0.0', terms: [['%I0.0', '!%I0.1'], ['%Q0.0', '!%I0.1']] },
    ],
    timeline: [
      { at: 0, say: 'La tecla luminosa reúne entrada por pulsación y señalización visual independiente.', focus: 'pad' },
      { at: 1.5, act: { press: 'pad' }, say: 'Al pulsar la tecla se genera la entrada %I0.0, activando la memoria en el autómata.', focus: 'pad' },
      { at: 3.5, say: 'La salida %Q0.0 queda enclavada y enciende la lámpara interior de la tecla.', focus: 'pad' },
      { at: 6.5, act: { press: 'btn_rst' }, say: 'Pulsamos el botón de reinicio para cortar la memoria y apagar la tecla.', focus: 'btn_rst' },
      { at: 8.5, say: 'La tecla queda apagada y disponible para la siguiente pulsación.', focus: 'pad' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 2, sig: '%Q0.0', value: true },
      { at: 5, sig: '%Q0.0', value: true },
      { at: 7.5, sig: '%Q0.0', value: false },
    ],
  };

  // plant.game_cell · public/plant-engine.js:22-30, public/plant-engine.js:338, public/plant-engine.js:1478
  plant.game_cell = {
    title: 'Casilla de juego: selección táctil con marca X u O',
    what: 'Casilla interactiva que emite un pulso al tocarla y muestra la marca gráfica X u O según la salida activada por el autómata.',
    how: [
      'Al oprimir la casilla genera una señal (%I) para registrar la selección.',
      'La dirección xAddress (%Q) muestra la cruz al recibir un 1 lógico.',
      'La dirección oAddress (%Q) dibuja el círculo para el segundo participante.',
    ],
    warn: [
      'Activar ambas salidas simultáneamente produce conflicto gráfico en la casilla.',
    ],
    duration: 12,
    scene: [
      { id: 'sw', type: 'switch', x: 50, y: 85, w: 80, h: 90, label: 'Turno O', address: '%I0.1' },
      { id: 'cell', type: 'game_cell', x: 230, y: 65, w: 140, h: 140, label: 'Casilla', address: '%I0.0', xAddress: '%Q0.0', oAddress: '%Q0.1' },
      { id: 'btn_rst', type: 'button_no', x: 450, y: 85, w: 80, h: 90, label: 'Limpiar', address: '%I0.2' },
    ],
    program: [
      { out: '%Q0.0', terms: [['%I0.0', '!%I0.1', '!%I0.2'], ['%Q0.0', '!%I0.2']] },
      { out: '%Q0.1', terms: [['%I0.0', '%I0.1', '!%I0.2'], ['%Q0.1', '!%I0.2']] },
    ],
    timeline: [
      { at: 0, say: 'La casilla inicia vacía esperando la selección de los jugadores.', focus: 'cell' },
      { at: 1.5, act: { press: 'cell' }, say: 'Con el selector en modo X, pulsamos la casilla y el autómata fija la cruz.', focus: 'cell' },
      { at: 4, act: { press: 'btn_rst' }, say: 'El botón de limpieza borra la marca registrada en el autómata.', focus: 'btn_rst' },
      { at: 6, act: { toggle: 'sw' }, say: 'Cambiamos el selector al modo O para el turno del siguiente jugador.', focus: 'sw' },
      { at: 7.5, act: { press: 'cell' }, say: 'Al pulsar nuevamente la casilla, el autómata dibuja el círculo.', focus: 'cell' },
      { at: 10, say: 'La casilla queda marcada con O hasta el próximo reinicio de la partida.', focus: 'cell' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 1, sig: '%Q0.1', value: false },
      { at: 2.5, sig: '%Q0.0', value: true },
      { at: 5, sig: '%Q0.0', value: false },
      { at: 8.5, sig: '%Q0.1', value: true },
      { at: 8.5, sig: '%Q0.0', value: false },
    ],
  };

  // plant.score_display · public/plant-engine.js:31-38, public/plant-engine.js:339, public/plant-engine.js:592-593
  plant.score_display = {
    title: 'Marcador digital: visualización de cuenta de juego',
    what: 'Pantalla numérica que refleja en tiempo real el valor de un contador interno del autómata para seguir puntos o ciclos.',
    how: [
      'Se enlaza asignándole la dirección del contador deseado, como C0 o C1.',
      'Muestra las variaciones que producen las instrucciones de conteo CTU o CTD.',
      'Permite supervisar el avance de metas y recetas directamente en el panel.',
    ],
    warn: [
      'Es un visualizador pasivo: no altera el valor del contador por sí mismo.',
    ],
    duration: 11,
    scene: [
      { id: 'btn_p', type: 'button_no', x: 40, y: 35, w: 80, h: 90, label: 'Punto %I0.0', address: '%I0.0' },
      { id: 'btn_r', type: 'button_no', x: 40, y: 145, w: 80, h: 90, label: 'Reset %I0.1', address: '%I0.1' },
      { id: 'score', type: 'score_display', x: 180, y: 70, w: 220, h: 120, label: 'Marcador', address: 'C0' },
      { id: 'lamp', type: 'lamp', x: 460, y: 85, w: 80, h: 90, label: 'Meta %Q0.0', address: '%Q0.0' },
    ],
    program: [
      { out: 'C0', terms: [['%I0.0']], type: 'contador_ctu', pv: 3, reset: '%I0.1' },
      { out: '%Q0.0', terms: [['C0']] },
    ],
    timeline: [
      { at: 0, say: 'El marcador digital está vinculado a C0 e inicia mostrando cuenta en cero.', focus: 'score' },
      { at: 1.5, act: { press: 'btn_p' }, say: 'Cada pulso en la entrada incrementa en una unidad el valor del contador C0.', focus: 'btn_p' },
      { at: 3.5, act: { press: 'btn_p' }, say: 'La segunda pulsación actualiza la cuenta en pantalla a dos puntos.', focus: 'score' },
      { at: 5.5, act: { press: 'btn_p' }, say: 'Al llegar a tres, el contacto C0 se cierra y enciende el piloto de meta.', focus: 'lamp' },
      { at: 8, act: { press: 'btn_r' }, say: 'Pulsamos el botón de reinicio para poner a cero el contador C0.', focus: 'btn_r' },
      { at: 9.5, say: 'El marcador regresa a cero y el piloto de meta se apaga de inmediato.', focus: 'score' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 6.5, sig: '%Q0.0', value: true },
      { at: 9, sig: '%Q0.0', value: false },
    ],
  };

  // plant.image · public/plant-engine.js:311-318, public/plant-engine.js:705-715, public/plant-engine.js:829-832
  plant.image = {
    title: 'Imagen y equipo: gráfico ilustrativo o interactivo',
    what: 'Inserta diagramas, siluetas de maquinaria o gráficos decorativos que pueden responder con efectos luminosos a una salida.',
    how: [
      'En modo estático sirve como fondo o referencia visual de la estación.',
      'En modo interactivo se vincula a una salida (%Q) para emitir resplandor.',
      'Se ubica libremente en el plano sin interferir con bandas ni tuberías.',
    ],
    warn: [
      'No posee física ni colisión: las piezas y fluidos no rebotan contra ella.',
    ],
    duration: 10,
    scene: [
      { id: 'sw', type: 'switch', x: 60, y: 90, w: 80, h: 90, label: 'Energizar', address: '%I0.0' },
      { id: 'img', type: 'image', x: 210, y: 65, w: 180, h: 130, label: 'Estación', interactive: true, address: '%Q0.0', imageEffect: 'glow' },
      { id: 'lamp', type: 'lamp', x: 450, y: 90, w: 80, h: 90, label: 'Servicio', address: '%Q0.0' },
    ],
    program: [
      { out: '%Q0.0', terms: [['%I0.0']] },
    ],
    timeline: [
      { at: 0, say: 'El componente imagen permite integrar siluetas de equipos auxiliares al sinóptico.', focus: 'img' },
      { at: 1.5, act: { toggle: 'sw' }, say: 'Al activar la orden, la imagen interactiva enciende su efecto de resplandor.', focus: 'sw' },
      { at: 4, say: 'El brillo exterior indica visualmente que la estación se encuentra en servicio.', focus: 'img' },
      { at: 7, act: { toggleOff: 'sw' }, say: 'Al cortar la señal, el efecto se apaga devolviendo la estación a reposo.', focus: 'sw' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 3, sig: '%Q0.0', value: true },
      { at: 8.5, sig: '%Q0.0', value: false },
    ],
  };

  // plant.label · public/plant-engine.js:319-326, public/plant-engine.js:372, public/plant-engine.js:588-606
  plant.label = {
    title: 'Etiqueta de zona: títulos y señalización en planta',
    what: 'Coloca textos, nombres de sección y avisos informativos sobre el plano de la planta sin consumir señales del autómata.',
    how: [
      'Escribe el texto deseado en la propiedad label para rotular el puesto.',
      'Permite ajustar posición y dimensiones para titular zonas completas.',
      'Ayuda a ordenar la interfaz dividiendo procesos en áreas claras.',
    ],
    warn: [
      'Es un elemento sólo visual: no tiene bornes, variables ni lógica propia.',
    ],
    duration: 10,
    scene: [
      { id: 'lbl', type: 'label', x: 180, y: 25, w: 240, h: 48, label: 'Zona 1 · Empaque automatizado', color: '#30434f' },
      { id: 'sw', type: 'switch', x: 130, y: 110, w: 80, h: 90, label: 'Marcha', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 390, y: 110, w: 80, h: 90, label: 'En proceso', address: '%Q0.0' },
    ],
    program: [
      { out: '%Q0.0', terms: [['%I0.0']] },
    ],
    timeline: [
      { at: 0, say: 'El rótulo identifica con claridad la zona de empaque sobre el plano de planta.', focus: 'lbl' },
      { at: 2, act: { toggle: 'sw' }, say: 'El operador reconoce el área señalizada y acciona el mando de marcha.', focus: 'sw' },
      { at: 4.5, say: 'La rotulación previene errores de operación en celdas con múltiples mandos.', focus: 'lamp' },
      { at: 7, act: { toggleOff: 'sw' }, say: 'Detenemos el proceso dejando la estación señalizada en reposo seguro.', focus: 'sw' },
    ],
    checks: [
      { at: 1, sig: '%Q0.0', value: false },
      { at: 3, sig: '%Q0.0', value: true },
      { at: 8.5, sig: '%Q0.0', value: false },
    ],
  };

  /* ── 90-fixes.js ── */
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

  plant.vibration_motor={
    ...plant.lamp,title:'Micromotor ERM: salida táctil del guante',
    what:'Un pequeño motor de masa excéntrica produce vibración mientras su driver recibe una salida activa.',
    how:['La salida lógica gobierna un transistor o driver, no alimenta el motor directamente.','Usa una alimentación acorde al motor, protección inductiva y tierra común.','En Palm Beat la cabina envía pulsos por cada guante acertado; el alumno sólo programa sus pistones.'],
    warn:['Un motor LRA necesita su controlador específico; este ejemplo corresponde a un ERM de corriente continua.'],
    scene:plant.lamp.scene.map(o=>o.id==='lamp'?{...o,type:'vibration_motor',label:'Micromotor ERM',w:130,h:95}:o),
    timeline:[
      {at:0,say:'La salida está en cero: el micromotor permanece detenido.',focus:'lamp'},
      {at:2,act:{toggle:'sw'},say:'La salida activa el driver y el motor vibra.',focus:'lamp'},
      {at:4.5,say:'El transistor suministra la corriente del motor desde su alimentación; la señal lógica sólo lo controla.',focus:'lamp'},
      {at:7,act:{toggleOff:'sw'},say:'Al retirar la orden, el motor deja de vibrar.',focus:'lamp'}
    ]
  };
  root.ComponentLessons = { plant, ladder };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ComponentLessons;
})(typeof globalThis !== 'undefined' ? globalThis : this);
