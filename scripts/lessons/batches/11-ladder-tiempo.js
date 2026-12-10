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
