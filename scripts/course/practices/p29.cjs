/* P29 · Pasteurizadora de leche por lotes. Programa de referencia PRIVADO: sirve para probar que el reto es realizable. */
const T = (id, title, say, act, expect, within, ok, fail, note, avoid, more = {}) => ({ id, title, say, act, expect, within, ok, fail, note, avoid, ...more });

// Programa de referencia con interruptores para fabricar las variantes saboteadas.
const programa = (L, v = {}) => {
  const ok = ['@PARO', '@EMERG'];
  const falla = L.m(), llena = L.m(), calienta = L.m(), mantiene = L.m(), enfria = L.m(), trasvasa = L.m(), activo = L.m();
  L.reset(falla, ['@REARME', '!@SOBRETEMP']);
  L.set(falla, ['@SOBRETEMP']);
  L.coil(activo, [llena], [calienta], [mantiene], [enfria], [trasvasa]);
  // Secuencia: se pasa a la etapa siguiente antes de borrar la actual (así el ciclo no se salta etapas).
  L.set(llena, ['@INICIO', ...ok, '!' + falla, '!' + activo]);
  L.set(calienta, [llena, '@PAST_LLENO']);
  L.reset(llena, ['@PAST_LLENO'], ['!' + ok[0]], ['!' + ok[1]], [falla]);
  L.ton('T1.0', [[calienta]], 8000);
  L.set(mantiene, ['T1.0']);
  L.reset(calienta, ['T1.0'], ['!' + ok[0]], ['!' + ok[1]], [falla]);
  L.ton('T1.1', [[mantiene]], 5000);
  L.set(enfria, ['T1.1']);
  L.reset(mantiene, ['T1.1'], ['!' + ok[0]], ['!' + ok[1]], [falla]);
  L.ton('T1.2', [[enfria]], 4000);
  L.set(trasvasa, ['T1.2']);
  L.reset(enfria, ['T1.2'], ['!' + ok[0]], ['!' + ok[1]], [falla]);
  L.reset(trasvasa, ['!@PAST_NIVEL'], ['!' + ok[0]], ['!' + ok[1]], [falla], ['@ENVASE_LLENO']);
  L.coil('@B_LLENADO', [llena, '!@PAST_LLENO']);
  L.coil('@AGITADOR', [calienta, '@PAST_NIVEL'], [mantiene, '@PAST_NIVEL'], [enfria, '@PAST_NIVEL']);
  if (v.vacio) L.coil('@CALENTADOR', [llena], [calienta, '@AGITADOR']);
  else L.coil('@CALENTADOR', [calienta, '@AGITADOR', '@PAST_NIVEL', '!@SOBRETEMP']);
  L.coil('@ENFRIAMIENTO', [enfria]);
  L.coil('@B_TRASVASE', [trasvasa, '@PAST_NIVEL', '!@ENVASE_LLENO']);
  L.coil('@ETAPA', [falla]);
  L.coil('@ETAPA_AMBAR', [activo, '!' + falla]);
  L.coil('@ETAPA_VERDE', ['!' + activo, '!' + falla]);
  L.coil('@ALARMA', [falla]);
};

module.exports = {
  id: 29,
  title: 'Pasteurizadora de leche por lotes',
  level: 'Maestría',
  time: 160,
  scenario: 'En una quesería, un tanque se llena de leche, se agita y se calienta, se mantiene, se enfría y se trasvasa al envase. Una sobretemperatura detiene todo.',
  objective: 'Programa el lote completo por etapas, con permisos de seguridad y una alarma que no se borre sola.',
  goals: [
    'INICIO llena el tanque hasta su nivel alto; sólo entonces se agita y se calienta durante 8 segundos.',
    'Después se mantiene la leche 5 segundos agitando sin calentar y se enfría 4 segundos más.',
    'Al final se trasvasa la leche al envase hasta dejar vacío el tanque, y el sistema queda listo para otro lote.',
    'El calentador sólo trabaja con leche en el tanque y con el agitador girando; el agitador nunca gira en vacío.',
    'Una sobretemperatura apaga el calentador, detiene el lote y enciende la alarma hasta pulsar REARME; PARO y la emergencia detienen todo.',
  ],
  concepts: ['Proceso por etapas', 'Permisos de seguridad', 'Alarma retentiva', 'Temporizadores en cadena'],
  roles: {
    INICIO: 'Pulsador verde que arranca un lote nuevo si el sistema está libre.',
    PARO: 'Pulsador rojo de paro con contacto normalmente cerrado: vale 1 en reposo y 0 cuando lo aprietas.',
    EMERG: 'Seta de paro de emergencia con contacto normalmente cerrado: vale 1 en reposo y 0 cuando está pulsada.',
    SOBRETEMP: 'Selector que simula el termostato de sobretemperatura: vale 1 cuando la leche se pasó de temperatura.',
    REARME: 'Pulsador que borra la alarma de sobretemperatura cuando ya no hay peligro.',
    PAST_NIVEL: 'Sensor del tanque que vale 1 mientras hay leche por encima del nivel mínimo.',
    PAST_LLENO: 'Sensor del tanque que detecta que la leche llegó al nivel alto.',
    ENVASE_LLENO: 'Sensor del tanque de envase que detecta que ya no cabe más leche.',
    B_LLENADO: 'Bomba que llena de leche el tanque pasteurizador.',
    AGITADOR: 'Motor de las paletas que mueven la leche.',
    CALENTADOR: 'Resistencia que calienta la leche; el piloto se enciende mientras trabaja.',
    ENFRIAMIENTO: 'Piloto que indica que está enfriando la leche.',
    B_TRASVASE: 'Bomba que pasa la leche pasteurizada al tanque de envase.',
    ETAPA: 'Luz roja de la torreta: indica falla por sobretemperatura.',
    ETAPA_AMBAR: 'Luz ámbar de la torreta: indica que hay un lote en proceso.',
    ETAPA_VERDE: 'Luz verde de la torreta: indica que el sistema está libre.',
    ALARMA: 'Sirena que suena mientras la falla de sobretemperatura siga sin borrarse.',
  },
  hints: [
    'Un lote es una cadena de etapas: cada una empieza cuando termina la anterior y nunca dos a la vez. Piensa qué recuerda el programa para saber en cuál va.',
    'Para no calentar en vacío o sin agitar, el calentador debe pedir permiso a tres cosas a la vez: etapa de calentar, agitador girando y leche en el tanque.',
    'Una sobretemperatura no es un simple paro: se queda registrada. Piensa qué debe cumplirse para poder borrarla.',
  ],
  trouble: [
    'El calentador enciende mientras todavía se está llenando: revisa qué condiciones lo permiten.',
    'El lote se salta una etapa o empieza dos a la vez: la etapa nueva debe encenderse antes de apagar la anterior.',
    'La alarma se apaga sola al bajar la temperatura: debe quedarse hasta que alguien la reconozca.',
  ],
  questions: [
    '¿Por qué es peligroso calentar leche sin agitarla o con el tanque casi vacío?',
    '¿Qué diferencia hay entre detener el lote y dejar una alarma retenida hasta reconocerla?',
  ],
  startState: 'Tanque vacío, todo apagado y luz verde.',
  endState: 'Leche pasada al envase y sistema libre.',
  scene(S) {
    S.note('QUESERÍA · Pasteurizadora de leche por lotes', 60, 30, 820);
    S.button('INICIO', '%I0.0', 70, 100);
    S.nc('PARO', '%I0.1', 180, 100);
    S.estop('EMERG', '%I0.2', 290, 100);
    S.switch('SOBRETEMP', '%I0.3', 70, 240);
    S.button('REARME', '%I0.4', 180, 240);
    const leche = S.add('water_source', 'LECHE', '', 60, 470, { fluid: 'water', rate: 20 });
    const b1 = S.add('pump', 'B_LLENADO', '%Q0.0', 0, 0, { rate: 14 });
    S.dock(leche, 'out', b1, 'in');
    b1.sourceId = leche.id;
    const past = S.add('tank', 'TK_PAST', '', 0, 0, { width: 220, height: 260, capacity: 100, level: 0, low: 8, high: 85, lowAddress: '%I0.5', highAddress: '%I0.6' });
    S.dock(b1, 'out', past, 'in');
    b1.targetId = past.id;
    S.sym('%I0.5', 'PAST_NIVEL'); S.sym('%I0.6', 'PAST_LLENO');
    const mix = S.add('mixer', 'AGITADOR', '%Q0.1', 0, 0, { mixTime: 1 });
    S.dock(past, 'top', mix, 'mount');
    S.lamp('CALENTADOR', '%Q0.2', 560, 250, '#e8841b');
    S.lamp('ENFRIAMIENTO', '%Q0.3', 680, 250, '#2fa8e0');
    const b2 = S.add('pump', 'B_TRASVASE', '%Q0.4', 0, 0, { rate: 14 });
    S.dock(past, 'out', b2, 'in');
    b2.sourceId = past.id;
    const envase = S.add('tank', 'TK_ENVASE', '', 0, 0, { width: 200, height: 220, capacity: 120, level: 0, low: 10, high: 95, highAddress: '%I0.7' });
    S.dock(b2, 'out', envase, 'in');
    b2.targetId = envase.id;
    S.sym('%I0.7', 'ENVASE_LLENO');
    S.add('tower', 'ETAPA', '%Q0.5', 1060, 120, { amberAddress: '%Q0.6', greenAddress: '%Q0.7' });
    S.sym('%Q0.6', 'ETAPA_AMBAR'); S.sym('%Q0.7', 'ETAPA_VERDE');
    S.add('buzzer', 'ALARMA', '%Q1.0', 1060, 380);
  },
  reference: (L) => programa(L),
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar tu pasteurizadora, etapa por etapa y con una sobretemperatura. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la pasteurizadora esté lista en el tablero, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      T('reposo', 'Todo en reposo', 'Mira la planta antes de empezar: nada trabaja y la luz verde indica libre.', { wait: 2 },
        { all: [{ sig: 'B_LLENADO', is: false }, { sig: 'AGITADOR', is: false }, { sig: 'CALENTADOR', is: false }, { sig: 'B_TRASVASE', is: false }, { sig: 'ETAPA.greenAddress', is: true }] }, 2,
        'Libre y quieta. Empezamos.', 'Hay algo trabajando antes de empezar un lote.',
        'Con el tanque vacío y sin lote en curso todo está apagado y la torreta indica libre en verde.', 'Nada debe trabajar solo.'),
      T('inicio', 'Arranca el lote', 'Pulsa INICIO y suéltalo: debe empezar a llenarse el tanque.', { press: 'INICIO' },
        { all: [{ sig: 'B_LLENADO', is: true }, { sig: 'CALENTADOR', is: false }, { sig: 'AGITADOR', is: false }, { sig: 'ETAPA.amberAddress', is: true }] }, 3,
        'Llenando, con luz ámbar de lote en proceso.', 'Pulsé INICIO y no empezó a llenar el tanque.',
        'Al empezar un lote se enciende la bomba de llenado y la torreta cambia a ámbar; todavía no se calienta ni se agita.', 'No debe calentar ni agitar con el tanque vacío.', { look: 'B_LLENADO' }),
      T('llenando', 'Llenado en curso', 'Espera cuatro segundos: sigue llenando y nada más trabaja.', { wait: 4 },
        { all: [{ sig: 'B_LLENADO', is: true }, { sig: 'CALENTADOR', is: false }, { sig: 'AGITADOR', is: false }] }, 3,
        'Sigue llenando sin calentar.', 'Mientras llena se encendió el calentador o el agitador, o la bomba se detuvo.',
        'Durante el llenado sólo trabaja la bomba de llenado.', 'No debe haber calentador ni agitador mientras se llena.'),
      T('lleno', 'Tanque lleno: agita y calienta', 'Espera a que llegue al nivel alto: la bomba debe parar y empezar a agitar y calentar.', { wait: 4 },
        { all: [{ sig: 'B_LLENADO', is: false }, { sig: 'AGITADOR', is: true }, { sig: 'CALENTADOR', is: true }] }, 8,
        'Agitando y calentando.', 'El tanque se llenó y no empezó a agitar y calentar a la vez.',
        'Al llegar al nivel alto se detiene el llenado y empiezan juntos el agitador y el calentador.', 'No debe seguir llenando con el tanque lleno.', { look: 'CALENTADOR' }),
      T('sobretemp', 'Sobretemperatura', 'Prueba difícil: gira SOBRETEMP a 1. El calentador debe apagarse, el lote detenerse y sonar la alarma.', { toggle: 'SOBRETEMP' },
        { all: [{ sig: 'CALENTADOR', is: false }, { sig: 'AGITADOR', is: false }, { sig: 'ALARMA', is: true }, { sig: 'ETAPA', is: true }] }, 2,
        'Todo se detuvo y la alarma sonó.', 'Con sobretemperatura el calentador sigue encendido o no suena la alarma.',
        'La sobretemperatura apaga el calentador, detiene el lote y enciende la alarma y la luz roja.', 'El calentador no debe seguir con sobretemperatura.'),
      T('alarma-queda', 'La alarma se queda', 'Regresa SOBRETEMP a 0. La alarma debe seguir sonando hasta que pulses REARME.', { toggleOff: 'SOBRETEMP' },
        { all: [{ sig: 'ALARMA', is: true }, { sig: 'CALENTADOR', is: false }] }, 2,
        'La alarma sigue. Así debe ser.', 'Bajó la temperatura y la alarma se apagó sola.',
        'La falla queda retenida aunque desaparezca la causa; hace falta reconocerla con REARME.', 'No debe apagarse sola ni reanudar el lote.', { settle: 0.8 }),
      T('rearme', 'Reconocer la falla', 'Pulsa REARME: debe apagarse la alarma y quedar el sistema libre.', { press: 'REARME' },
        { all: [{ sig: 'ALARMA', is: false }, { sig: 'ETAPA', is: false }, { sig: 'CALENTADOR', is: false }] }, 2,
        'Alarma borrada.', 'Pulsé REARME sin peligro y la alarma sigue.',
        'Con la temperatura normal, REARME borra la falla y la alarma calla; el lote no se reanuda solo.', 'No debe arrancar nada con sólo rearmar.'),
      T('reinicia', 'Se reanuda el lote', 'Pulsa INICIO otra vez: el tanque ya está lleno, así que debe agitar y calentar enseguida.', { press: 'INICIO' },
        { all: [{ sig: 'AGITADOR', is: true }, { sig: 'CALENTADOR', is: true }, { sig: 'B_LLENADO', is: false }] }, 4,
        'Otra vez calentando.', 'Con el tanque lleno no empezó a agitar y calentar.',
        'Con el tanque ya lleno el lote salta el llenado y empieza a calentar.', 'No debe volver a llenar un tanque lleno.'),
      T('mantiene', 'Se mantiene sin calentar', 'Espera ocho segundos: termina el calentado y pasa a mantener, con el calentador apagado y el agitador girando.', { wait: 8 },
        { all: [{ sig: 'CALENTADOR', is: false }, { sig: 'AGITADOR', is: true }, { sig: 'ENFRIAMIENTO', is: false }] }, 4,
        'Manteniendo con el calentador apagado.', 'Terminó el calentado y el calentador sigue encendido o el agitador se paró.',
        'Pasados 8 segundos de calentar, la leche se mantiene 5 segundos sólo con el agitador girando.', 'No debe seguir calentando de más.'),
      T('enfria', 'Enfriamiento', 'Espera cinco segundos: debe pasar a enfriar, con el agitador girando.', { wait: 5 },
        { all: [{ sig: 'ENFRIAMIENTO', is: true }, { sig: 'AGITADOR', is: true }, { sig: 'CALENTADOR', is: false }] }, 4,
        'Enfriando.', 'Terminó el mantenimiento y no pasó a enfriar.',
        'Después de mantener, el piloto de enfriamiento se enciende 4 segundos con el agitador girando.', 'No debe calentar mientras enfría.'),
      T('trasvase', 'Trasvase al envase', 'Espera cuatro segundos: debe pasar la leche al envase.', { wait: 4 },
        { all: [{ sig: 'B_TRASVASE', is: true }, { sig: 'AGITADOR', is: false }, { sig: 'ENFRIAMIENTO', is: false }] }, 4,
        'Trasvasando.', 'Terminó el enfriamiento y no empezó el trasvase.',
        'Al terminar de enfriar se apaga el agitador y se enciende la bomba de trasvase.', 'No debe seguir agitando en vacío ni enfriando.', { look: 'B_TRASVASE' }),
      T('vacio', 'Tanque vacío: lote terminado', 'Espera a que se vacíe el tanque: la bomba debe parar y la luz verde indicar libre.', { wait: 6 },
        { all: [{ sig: 'B_TRASVASE', is: false }, { sig: 'AGITADOR', is: false }, { sig: 'ETAPA.greenAddress', is: true }] }, 8,
        'Lote terminado, listo para otro.', 'La bomba de trasvase sigue trabajando con el tanque vacío o no se liberó el sistema.',
        'Cuando el tanque se vacía se detiene la bomba de trasvase y el sistema queda libre para otro lote.', 'La bomba no debe trabajar en seco.', { look: 'TK_PAST' }),
    ],
    rules: [
      { id: 'calienta-vacio', when: { all: [{ sig: 'CALENTADOR', is: true }, { sig: 'TK_PAST.lowAddress', is: false }] }, for: 0.3, say: ['¡Estás calentando con el tanque vacío! Se va a quemar la resistencia.'], severity: 'danger', target: 'CALENTADOR' },
      { id: 'calienta-sin-agitar', when: { all: [{ sig: 'CALENTADOR', is: true }, { sig: 'AGITADOR', is: false }] }, for: 0.6, say: ['¡Calentando sin agitar! La leche se va a pegar y quemar.'], severity: 'danger', target: 'CALENTADOR' },
      { id: 'trasvase-envase-lleno', when: { all: [{ sig: 'B_TRASVASE', is: true }, { sig: 'TK_ENVASE.highAddress', is: true }] }, for: 0.4, say: ['¡El envase ya está lleno y la bomba sigue! Se va a derramar.'], severity: 'danger', target: 'B_TRASVASE' },
    ],
  },
  variants: {
    'calienta-vacio': { expectShout: 'calienta-vacio', program: (L) => programa(L, { vacio: true }) },
  },
};
