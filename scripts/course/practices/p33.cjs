/* P33 · Banda con vigilante de atasco y rearme guiado. Programa de referencia PRIVADO: sirve para probar que el reto es realizable. */
const T = (id, title, say, act, expect, within, ok, fail, note, avoid, more = {}) => ({ id, title, say, act, expect, within, ok, fail, note, avoid, ...more });

// Programa de referencia con interruptores para fabricar las variantes saboteadas.
const programa = (L, v = {}) => {
  const ok = ['@PARO', '@EMERG'];
  const marcha = L.m(), atasco = L.m(), vigila = L.m(), rearme1 = L.m();
  // Marcha en automático: se queda hasta PARO, emergencia o atasco.
  L.set(marcha, ['@ARRANQUE', ...ok, '!' + atasco]);
  L.reset(marcha, ['!' + ok[0]], ['!' + ok[1]], [atasco]);
  // Vigilante: tras arrancar, el encoder debe dar vueltas; si no hay giro en 4 s hay atasco.
  L.coil(vigila, [marcha, '!@GIRO']);
  L.ton('T1.0', [[vigila]], 4000);
  L.set(atasco, ['T1.0']);
  // Rearme guiado: primero DESPEJADO y después REARMAR (en ese orden); con la banda atascada nada más lo borra.
  L.set(rearme1, ['@DESPEJADO', atasco, '!@REARMAR']);
  L.reset(rearme1, ['!@DESPEJADO'], ['!' + atasco]);
  if (v.sinDespejar) L.reset(atasco, ['@REARMAR']);
  else L.reset(atasco, ['@REARMAR', rearme1, '@DESPEJADO']);
  L.ctu('C0', [[L.rise('T1.0')]], 3, '@CONTEO_REARME');
  L.coil('@BANDA', [marcha, '!' + atasco]);
  L.coil('@TORRE_VERDE', ['@BANDA']);
  L.coil('@TORRE', [atasco]);
  L.coil('@SIRENA', [atasco]);
  L.coil('@TORRE_AMBAR', [atasco, 'C0']);
};

module.exports = {
  id: 33,
  title: 'Banda con vigilante de atasco y rearme guiado',
  level: 'Maestría',
  time: 140,
  scenario: 'Una banda de empaque debe detectar sola cuando se atora: si no hay giro a los pocos segundos de arrancar, se detiene y exige un rearme en orden.',
  objective: 'Programa un vigilante de atasco por tiempo y un rearme que obligue a confirmar que se despejó antes de volver a arrancar.',
  goals: [
    'ARRANQUE pone la banda en marcha y se queda andando hasta PARO, emergencia o atasco; la luz verde indica marcha.',
    'Si 4 segundos después de arrancar no llega la señal de giro del codificador, hay ATASCO: la banda se detiene y suenan la sirena y la luz roja.',
    'Para borrar el atasco hay que girar DESPEJADO (confirmar que se revisó) y después pulsar REARMAR, en ese orden.',
    'Si se pulsa REARMAR sin DESPEJADO, o se confirma DESPEJADO después, el atasco no se borra.',
    'Mientras haya atasco ARRANQUE no sirve, y PARO o la emergencia detienen todo.',
  ],
  concepts: ['Vigilante por tiempo', 'Falla retentiva', 'Rearme en secuencia', 'Condición de arranque'],
  roles: {
    ARRANQUE: 'Pulsador verde que pone la banda en marcha en automático.',
    PARO: 'Pulsador rojo de paro con contacto normalmente cerrado: vale 1 en reposo y 0 cuando lo aprietas.',
    EMERG: 'Seta de paro de emergencia con contacto normalmente cerrado: vale 1 en reposo y 0 cuando está pulsada.',
    GIRO: 'Selector que simula el codificador de giro de la banda: lo accionas cuando la banda gira bien; vale 0 si está atorada.',
    DESPEJADO: 'Selector con el que el operador confirma que revisó y despejó la banda.',
    REARMAR: 'Pulsador que borra el atasco, sólo si DESPEJADO se confirmó antes.',
    CONTEO_REARME: 'Pulsador que pone en cero la cuenta de atascos del turno.',
    BANDA: 'Contactor del motor de la banda.',
    TORRE: 'Luz roja de la torreta: indica atasco.',
    TORRE_AMBAR: 'Luz ámbar de la torreta: indica atasco registrado o tres atascos en el turno.',
    TORRE_VERDE: 'Luz verde de la torreta: indica banda en marcha.',
    SIRENA: 'Sirena que suena mientras el atasco siga sin borrarse.',
  },
  hints: [
    'El vigilante es un tiempo que cuenta mientras la banda debería estar girando y no se ve el giro. Piensa qué lo detiene y qué lo deja contar de nuevo.',
    'Un atasco se queda hasta que alguien lo reconoce, pero el reconocimiento tiene un orden: primero confirmar, luego rearmar. Piensa qué debe recordar el programa entre las dos cosas.',
    'Mientras haya atasco, el arranque debe estar bloqueado aunque se pulse ARRANQUE.',
  ],
  trouble: [
    'La banda se detiene a los 4 segundos aunque sí gira: el vigilante debe reiniciar su tiempo cada vez que llega la señal de giro.',
    'REARMAR borra el atasco sin DESPEJADO: el rearme necesita las dos confirmaciones en orden.',
    'Después del rearme la banda arranca sola: rearmar sólo borra el atasco, no pone en marcha.',
  ],
  questions: [
    '¿Por qué un atasco debe quedar retenido hasta que una persona lo reconozca?',
    '¿Qué se gana obligando a confirmar DESPEJADO antes de REARMAR?',
  ],
  startState: 'Banda detenida, sin atasco.',
  endState: 'Banda detenida y atasco borrado.',
  scene(S) {
    S.note('LÍNEA DE EMPAQUE · Banda con vigilante de atasco', 60, 40, 820);
    S.button('ARRANQUE', '%I0.0', 70, 120);
    S.nc('PARO', '%I0.1', 180, 120);
    S.estop('EMERG', '%I0.2', 290, 120);
    S.switch('GIRO', '%I0.3', 70, 270);
    S.switch('DESPEJADO', '%I0.4', 180, 270);
    S.button('REARMAR', '%I0.5', 290, 270);
    S.button('CONTEO_REARME', '%I0.6', 400, 270);
    const banda = S.add('conveyor', 'BANDA', '%Q0.0', 80, 520, { width: 820, height: 110, speed: 90, loop: false });
    const chute = S.add('chute', 'DESCARTE', '', 0, 0, { width: 140, height: 110 });
    S.dock(banda, 'out', chute, 'in');
    S.add('tower', 'TORRE', '%Q0.1', 1000, 140, { amberAddress: '%Q0.2', greenAddress: '%Q0.3' });
    S.sym('%Q0.2', 'TORRE_AMBAR'); S.sym('%Q0.3', 'TORRE_VERDE');
    S.add('buzzer', 'SIRENA', '%Q0.4', 1000, 420);
  },
  reference: (L) => programa(L),
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar el vigilante de atasco de tu banda y su rearme. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la banda esté lista en el tablero, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      T('reposo', 'Banda en reposo', 'Mira la banda antes de empezar: detenida, sin luces ni sirena.', { wait: 2 },
        { all: [{ sig: 'BANDA', is: false }, { sig: 'TORRE', is: false }, { sig: 'SIRENA', is: false }, { sig: 'TORRE.greenAddress', is: false }] }, 2,
        'Todo quieto. Empezamos.', 'Algo está encendido con la banda parada.',
        'Con la banda parada no hay luces ni sirena.', 'Nada debe estar encendido.'),
      T('arranca', 'Arranque', 'Pulsa ARRANQUE y suéltalo: la banda debe ponerse en marcha con la luz verde.', { press: 'ARRANQUE' },
        { all: [{ sig: 'BANDA', is: true }, { sig: 'TORRE.greenAddress', is: true }] }, 2,
        'En marcha con luz verde.', 'Pulsé ARRANQUE y la banda no se puso en marcha.',
        'Un toque en ARRANQUE pone la banda en marcha y se queda andando.', 'No debe necesitar que mantengas el botón.', { look: 'BANDA' }),
      T('gira', 'Si hay giro, no hay atasco', 'Gira GIRO a 1 para decir que la banda sí gira, y espera cinco segundos: no debe haber atasco.', { toggle: 'GIRO' },
        { all: [{ sig: 'BANDA', is: true }, { sig: 'TORRE', is: false }] }, 3,
        'Con giro no hay atasco.', 'Hay giro y el vigilante marcó atasco o detuvo la banda.',
        'Mientras llegue la señal de giro el vigilante no cuenta y la banda sigue andando.', 'No debe haber atasco con la banda girando.', { settle: 1 }),
      T('espera-giro', 'Pasan los segundos con giro', 'Espera seis segundos sin tocar nada: la banda debe seguir en marcha.', { wait: 6 },
        { all: [{ sig: 'BANDA', is: true }, { sig: 'SIRENA', is: false }] }, 2,
        'Sigue andando sin problema.', 'A pesar de que hay giro se detuvo la banda.',
        'Con giro continuo el tiempo del vigilante se reinicia y nunca llega a cumplirse.', 'No debe detenerse con giro.'),
      T('se-atora', 'Se atora', 'Prueba difícil: regresa GIRO a 0 para simular que la banda se atoró. A los cuatro segundos debe detectar el atasco.', { toggleOff: 'GIRO' },
        { all: [{ sig: 'BANDA', is: false }, { sig: 'TORRE', is: true }, { sig: 'SIRENA', is: true }] }, 7,
        'Atasco detectado: banda parada, luz roja y sirena.', 'Pasaron más de cuatro segundos sin giro y la banda sigue o no sonó la sirena.',
        'Cuando la banda debería girar y no hay señal de giro durante 4 segundos se declara atasco.', 'No debe seguir andando atorada.', { look: 'TORRE' }),
      T('arranque-bloqueado', 'Con atasco no arranca', 'Pulsa ARRANQUE con el atasco puesto: no debe arrancar.', { press: 'ARRANQUE' },
        { all: [{ sig: 'BANDA', is: false }, { sig: 'TORRE', is: true }] }, 2,
        'Bloqueada. Primero hay que despejar.', 'Con el atasco puesto la banda volvió a arrancar.',
        'Mientras el atasco no se borre el arranque está bloqueado.', 'La banda no debe arrancar con atasco.', { settle: 1 }),
      T('rearma-sin-despejar', 'Rearmar sin despejar no sirve', 'Pulsa REARMAR sin confirmar DESPEJADO: el atasco debe seguir.', { press: 'REARMAR' },
        { all: [{ sig: 'TORRE', is: true }, { sig: 'SIRENA', is: true }] }, 2,
        'No se borra: falta confirmar que se despejó.', 'REARMAR borró el atasco sin confirmar que se revisó.',
        'El atasco sólo se borra si antes se confirmó DESPEJADO.', 'No debe borrarse con sólo pulsar REARMAR.', { settle: 0.8 }),
      T('despeja-tarde', 'Despejar y rearmar al mismo tiempo no vale', 'Prueba difícil: aprieta REARMAR y, sin soltarlo, gira DESPEJADO a 1. El atasco debe seguir.',
        { all: [{ hold: 'REARMAR', s: 2.5 }, { toggle: 'DESPEJADO', after: 1 }] },
        { all: [{ sig: 'TORRE', is: true }, { sig: 'SIRENA', is: true }] }, 2,
        'No se borra: el orden estaba mal.', 'Con el orden cambiado el atasco se borró.',
        'El orden importa: primero DESPEJADO y después REARMAR; hacerlo al revés o juntos no borra el atasco.', 'No debe borrarse con el orden al revés.', { settle: 0.8 }),
      T('rearma', 'Rearmar en orden', 'Ahora sí, en orden: DESPEJADO ya está en 1; suelta todo y pulsa REARMAR.', { press: 'REARMAR' },
        { all: [{ sig: 'TORRE', is: false }, { sig: 'SIRENA', is: false }, { sig: 'BANDA', is: false }] }, 3,
        'Atasco borrado y la banda sigue parada.', 'Con DESPEJADO y REARMAR en orden el atasco no se borró o la banda arrancó sola.',
        'En el orden correcto REARMAR borra el atasco; la banda no se pone en marcha sola.', 'No debe arrancar con sólo rearmar.', { look: 'TORRE' }),
      T('reanuda', 'Reanuda la producción', 'Regresa DESPEJADO a 0 y pulsa ARRANQUE: debe arrancar de nuevo.',
        { all: [{ toggleOff: 'DESPEJADO' }, { press: 'ARRANQUE', after: 0.8 }] },
        { all: [{ sig: 'BANDA', is: true }, { sig: 'TORRE.greenAddress', is: true }] }, 3,
        'Otra vez en marcha.', 'Después de rearmar no arrancó con ARRANQUE.',
        'Con el atasco borrado ARRANQUE vuelve a funcionar.', 'No debe quedar bloqueada.'),
      T('paro', 'Paro normal', 'Pulsa PARO: la banda debe detenerse.', { press: 'PARO' },
        { all: [{ sig: 'BANDA', is: false }, { sig: 'TORRE.greenAddress', is: false }] }, 2,
        'Detenida.', 'Pulsé PARO y la banda sigue.',
        'PARO detiene la banda y apaga la luz verde.', 'No debe seguir en marcha.'),
      T('emergencia', 'Emergencia', 'Arranca de nuevo con ARRANQUE y luego pulsa EMERG: debe detenerse enseguida.',
        { all: [{ press: 'ARRANQUE' }, { toggle: 'EMERG', after: 1.5 }] },
        { all: [{ sig: 'BANDA', is: false }, { sig: 'TORRE.greenAddress', is: false }] }, 2,
        'Detenida con la emergencia.', 'Pulsé la emergencia y la banda sigue.',
        'La emergencia detiene la banda aunque estuviera en marcha.', 'No debe seguir andando.', { settle: 0.6 }),
      T('libera', 'Se libera la emergencia', 'Libera EMERG: la banda no debe arrancar sola.', { toggleOff: 'EMERG' },
        { all: [{ sig: 'BANDA', is: false }, { sig: 'TORRE', is: false }] }, 2,
        'Quieta y sin alarmas. Prueba terminada.', 'Al liberar la emergencia la banda arrancó sola o apareció una alarma.',
        'Tras la emergencia la banda queda detenida hasta que se pulse ARRANQUE de nuevo.', 'No debe arrancar sola.', { settle: 1 }),
    ],
    rules: [
      { id: 'sin-giro-andando', when: { all: [{ sig: 'BANDA', is: true }, { sig: 'GIRO', is: false }] }, for: 5.5, say: ['¡La banda lleva casi seis segundos andando sin dar vueltas! Alguien tiene que detenerla.'], severity: 'danger', target: 'BANDA' },
    ],
  },
  variants: {
    'rearma-sin-despejar': { expectFail: true, program: (L) => programa(L, { sinDespejar: true }) },
  },
};
