/* P28 · Riego por ciclos con sensor de lluvia. Programa de referencia PRIVADO: sirve para probar que el reto es realizable. */
const T = (id, title, say, act, expect, within, ok, fail, note, avoid, more = {}) => ({ id, title, say, act, expect, within, ok, fail, note, avoid, ...more });

// Programa de referencia con interruptores para fabricar las variantes saboteadas.
const programa = (L, v = {}) => {
    const ok = ['@PARO', '@EMERG'];
    const falla = L.m(), riego = L.m(), pausa = L.m(), fin = L.m(), borra = L.m();
    // Falta de agua: se queda hasta REARME con agua suficiente (el reset va antes para que la falta de agua vuelva a marcarla).
    L.reset(falla, ['@REARME', '@CIST_BAJO']);
    L.set(falla, ['!@CIST_BAJO']);
    const listo = L.m();
    L.coil(listo, ['@PARO', '@EMERG', ...(v.lluvia === false ? [] : ['!@LLUVIA']), '!' + falla]);
    // Ciclos: riego 5 s → pausa 3 s, tres veces.
    L.set(riego, ['@AUTO', listo, '!' + riego, '!' + pausa, '!C0']);
    L.reset(riego, ['T1.0'], ['!@AUTO'], ['!' + listo]);
    L.ton('T1.0', [[riego]], 5000);
    L.set(pausa, ['T1.0', '@AUTO']);
    L.reset(pausa, ['T1.1'], ['!@AUTO'], ['!' + listo]);
    L.ton('T1.1', [[pausa]], 3000);
    const finRiego = L.rise('T1.0');
    L.coil(borra, ['!@AUTO']);
    L.ctu('C0', [[finRiego]], 3, borra);
    const manual = L.m();
    L.coil(manual, ['@MANUAL', '!@AUTO', listo]);
    L.coil('@V_RIEGO', [riego], [manual]);
    L.coil('@B1', [riego], [manual]);
    L.coil('@TORRE_VERDE', ['@B1']);
    L.coil('@TORRE_AMBAR', [pausa], ['@LLUVIA']);
    L.coil('@TORRE', [falla]);
    L.coil('@ALARMA', [falla]);
};

module.exports = {
  id: 28,
  title: 'Riego por ciclos con sensor de lluvia',
  level: 'Maestría',
  time: 140,
  scenario: 'En un jardín, una bomba saca agua de la cisterna y riega en tres ciclos con pausa. Si llueve se cancela el riego, y si la cisterna se vacía todo se detiene.',
  objective: 'Programa el riego automático de tres ciclos con pausa, el riego manual, la cancelación por lluvia y el paro por falta de agua.',
  goals: [
    'Con AUTO encendido y sin lluvia, la bomba riega 5 segundos, descansa 3 y repite hasta completar tres ciclos; luego se detiene sola.',
    'Si empieza a llover, el riego se detiene de inmediato y no arranca mientras llueva; al dejar de llover retoma sus ciclos.',
    'Con AUTO apagado, mantener MANUAL riega mientras lo aprietes; con AUTO encendido, MANUAL no hace nada.',
    'Si la cisterna llega a nivel bajo se detiene la bomba, se enciende la luz roja y suena la alarma hasta que se pulse REARME con agua suficiente.',
    'La bomba nunca trabaja con la válvula cerrada, y PARO o la emergencia detienen todo.',
  ],
  concepts: ['Ciclos con pausa', 'Contador de ciclos', 'Cancelación por sensor', 'Falla retentiva'],
  roles: {
    AUTO: 'Selector del riego automático: encendido arranca los tres ciclos.',
    LLUVIA: 'Selector que simula el sensor de lluvia: vale 1 cuando llueve.',
    MANUAL: 'Pulsador de riego manual: sólo sirve con AUTO apagado y riega mientras lo mantienes apretado.',
    PARO: 'Pulsador rojo de paro con contacto normalmente cerrado: vale 1 en reposo y 0 cuando lo aprietas.',
    EMERG: 'Seta de paro de emergencia con contacto normalmente cerrado: vale 1 en reposo y 0 cuando está pulsada.',
    REARME: 'Pulsador que borra la alarma de falta de agua cuando ya hay agua suficiente.',
    CIST_BAJO: 'Sensor de nivel bajo de la cisterna: vale 1 mientras hay agua por encima del nivel mínimo.',
    B1: 'Contactor de la bomba que saca agua de la cisterna.',
    V_RIEGO: 'Electroválvula que deja pasar el agua hacia los aspersores del jardín.',
    TORRE: 'Luz roja de la torreta: indica falla por falta de agua.',
    TORRE_AMBAR: 'Luz ámbar de la torreta: indica pausa entre riegos o lluvia.',
    TORRE_VERDE: 'Luz verde de la torreta: indica que se está regando.',
    ALARMA: 'Sirena que suena mientras la falla por falta de agua siga sin borrarse.',
  },
  hints: [
    'Un ciclo son dos etapas que se alternan: riego y pausa. Piensa qué recuerda el programa para saber en cuál va y qué lo hace pasar de una a otra.',
    'Contar tres riegos terminados no es lo mismo que contar el tiempo: busca el instante en que acaba un riego, y qué debe borrar la cuenta para volver a empezar.',
    'La lluvia y la falta de agua cancelan, pero no son iguales: una se va sola y la otra se queda hasta que alguien la reconoce.',
  ],
  trouble: [
    'La bomba arranca antes de que la válvula abra: ambas órdenes deben salir de la misma condición.',
    'Con lluvia el riego se detiene pero al dejar de llover sigue contando ciclos viejos o no vuelve a arrancar.',
    'La alarma se apaga sola al volver el agua: la falla debe quedarse hasta que se pulse REARME.',
  ],
  questions: [
    '¿Por qué es mejor que la falla por falta de agua se quede retenida en lugar de apagarse sola cuando sube el nivel?',
    '¿Qué le pasaría a una bomba real que trabaja un rato con la válvula cerrada?',
  ],
  startState: 'Todo apagado, cisterna con agua y jardín seco.',
  endState: 'Bomba detenida y válvula cerrada.',
  scene(S) {
    S.note('JARDÍN · Riego automático por ciclos con sensor de lluvia', 60, 40, 820);
    S.switch('AUTO', '%I0.0', 70, 110);
    S.switch('LLUVIA', '%I0.1', 190, 110);
    S.button('MANUAL', '%I0.2', 70, 250);
    S.nc('PARO', '%I0.3', 190, 250);
    S.estop('EMERG', '%I0.4', 310, 250);
    S.button('REARME', '%I0.5', 310, 110);
    const cist = S.add('tank', 'CISTERNA', '', 60, 420, { width: 180, height: 220, capacity: 120, level: 92, low: 20, high: 98, lowAddress: '%I0.6' });
    S.sym('%I0.6', 'CIST_BAJO');
    const b1 = S.add('pump', 'B1', '%Q0.0', 0, 0, { rate: 4 });
    S.dock(cist, 'out', b1, 'in');
    b1.sourceId = cist.id;
    const val = S.add('valve', 'V_RIEGO', '%Q0.1', 0, 0);
    S.dock(b1, 'out', val, 'in');
    b1.targetId = val.id;
    const jardin = S.add('tank', 'JARDIN', '', 0, 0, { width: 200, height: 220, capacity: 800, level: 0, low: 10, high: 90, overflow: true });
    S.dock(val, 'out', jardin, 'in');
    S.add('tower', 'TORRE', '%Q0.2', 1000, 120, { amberAddress: '%Q0.3', greenAddress: '%Q0.4' });
    S.sym('%Q0.3', 'TORRE_AMBAR'); S.sym('%Q0.4', 'TORRE_VERDE');
    S.add('buzzer', 'ALARMA', '%Q0.5', 1000, 380);
  },
  reference: (L) => programa(L),
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar tu riego del jardín, con lluvia, ciclos y falta de agua. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando el riego esté listo en el tablero, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      T('reposo', 'Todo en reposo', 'Mira la instalación antes de empezar: bomba parada, válvula cerrada y ninguna luz encendida.', { wait: 2 },
        { all: [{ sig: 'B1', is: false }, { sig: 'V_RIEGO', is: false }, { sig: 'TORRE', is: false }, { sig: 'ALARMA', is: false }] }, 2,
        'Todo quieto. Empezamos.', 'Algo trabaja con el riego apagado. Debe estar todo quieto.',
        'Con AUTO apagado y sin pulsar nada la bomba y la válvula están apagadas.', 'Nada debe moverse solo.'),
      T('manual', 'Riego manual', 'Mantén apretado MANUAL dos segundos: debe regar mientras lo sostengas.', { hold: 'MANUAL', s: 2 },
        { all: [{ sig: 'B1', is: true }, { sig: 'V_RIEGO', is: true }] }, 2,
        'Riego manual en marcha.', 'Con AUTO apagado MANUAL no regó.',
        'Con AUTO apagado, mientras mantengas MANUAL la bomba y la válvula trabajan; al soltarlo se apagan.', 'No debe quedarse regando al soltar.', { settle: 0.3 }),
      T('suelta-manual', 'Al soltar se detiene', 'Suelta MANUAL y mira: todo debe apagarse.', { wait: 1.5 },
        { all: [{ sig: 'B1', is: false }, { sig: 'V_RIEGO', is: false }] }, 3,
        'Se apagó al soltar.', 'Soltaste MANUAL y la bomba siguió trabajando.',
        'El riego manual dura sólo mientras se mantiene el pulsador.', 'No debe quedar la bomba en marcha.'),
      T('llueve', 'Con lluvia no arranca', 'Está lloviendo: gira LLUVIA a 1 y luego enciende AUTO. El riego NO debe arrancar.',
        { all: [{ toggle: 'LLUVIA' }, { toggle: 'AUTO', after: 0.8 }] },
        { all: [{ sig: 'B1', is: false }, { sig: 'V_RIEGO', is: false }, { sig: 'TORRE.amberAddress', is: true }] }, 3,
        'Con lluvia no se riega, y la luz ámbar avisa.', 'Está lloviendo y el riego arrancó o no avisó con la luz ámbar.',
        'La lluvia impide arrancar el riego aunque AUTO esté encendido, y la torreta avisa en ámbar.', 'La bomba no debe arrancar con lluvia.', { settle: 1.5 }),
      T('para-lluvia', 'Deja de llover', 'Dejó de llover: regresa LLUVIA a 0. El riego debe arrancar solo.', { toggleOff: 'LLUVIA' },
        { all: [{ sig: 'B1', is: true }, { sig: 'V_RIEGO', is: true }, { sig: 'TORRE.greenAddress', is: true }] }, 4,
        '¡A regar! Bomba, válvula y luz verde.', 'Dejó de llover y el riego no arrancó con AUTO encendido.',
        'Al dejar de llover, con AUTO encendido, el riego empieza: bomba y válvula juntas y luz verde.', 'La bomba no debe trabajar sin que abra la válvula.', { look: 'B1' }),
      T('riega', 'La bomba trabaja con la válvula abierta', 'Observa tres segundos: bomba y válvula deben seguir juntas.', { wait: 3 },
        { all: [{ sig: 'B1', is: true }, { sig: 'V_RIEGO', is: true }] }, 2,
        'Riego parejo.', 'La bomba o la válvula se detuvieron antes de tiempo.',
        'Durante los 5 segundos de riego la bomba y la válvula permanecen encendidas.', 'No debe haber bomba sin válvula.'),
      T('pausa', 'Pausa entre riegos', 'Espera dos segundos: termina el riego y hay una pausa; la luz ámbar debe encender.', { wait: 2 },
        { all: [{ sig: 'B1', is: false }, { sig: 'V_RIEGO', is: false }, { sig: 'TORRE.amberAddress', is: true }] }, 3,
        'Pausa y luz ámbar.', 'Terminó el tiempo de riego y no hay pausa con luz ámbar.',
        'Pasados 5 segundos la bomba y la válvula se apagan y empieza la pausa de 3 segundos.', 'No debe seguir regando en la pausa.'),
      T('segundo', 'Segundo ciclo', 'Espera la pausa: el riego debe arrancar otra vez solo.', { wait: 2 },
        { all: [{ sig: 'B1', is: true }, { sig: 'V_RIEGO', is: true }] }, 4,
        'Segundo riego en marcha.', 'Terminó la pausa y el riego no volvió a arrancar.',
        'Después de la pausa empieza el siguiente ciclo sin tocar nada.', 'No debe esperar una nueva orden.'),
      T('cancela-lluvia', 'Llueve a medio riego', 'Prueba difícil: gira LLUVIA a 1 en pleno riego. Todo debe detenerse de inmediato.', { toggle: 'LLUVIA' },
        { all: [{ sig: 'B1', is: false }, { sig: 'V_RIEGO', is: false }, { sig: 'TORRE.amberAddress', is: true }] }, 2,
        'Se cortó el riego.', 'Empezó a llover a medio riego y la bomba siguió trabajando.',
        'La lluvia corta de inmediato la bomba y la válvula, en cualquier momento del ciclo.', 'La bomba no debe seguir con lluvia.'),
      T('retoma', 'Retoma al secar', 'Deja de llover: regresa LLUVIA a 0. El riego debe continuar sus ciclos.', { toggleOff: 'LLUVIA' },
        { all: [{ sig: 'B1', is: true }, { sig: 'V_RIEGO', is: true }] }, 5,
        'Retomó el riego.', 'Dejó de llover y el riego no continuó.',
        'Al dejar de llover el riego continúa donde se quedó, sin necesidad de apagar AUTO.', 'No debe quedarse detenido.'),
      T('tres-ciclos', 'Tres ciclos y se detiene', 'Observa sin tocar nada: al completar el tercer riego la bomba debe quedarse parada.', { wait: 16 },
        { all: [{ sig: 'B1', is: false }, { sig: 'V_RIEGO', is: false }, { sig: 'TORRE.greenAddress', is: false }] }, 12,
        'Tres ciclos y paró sola.', 'Pasaron más de tres ciclos y la bomba sigue regando.',
        'Terminado el tercer riego el sistema se detiene y espera: AUTO debe apagarse y encenderse para repetir.', 'No debe regar un cuarto ciclo.', { settle: 2 }),
      T('manual-con-auto', 'Manual no sirve con AUTO', 'Aprieta MANUAL con AUTO encendido: no debe pasar nada.', { hold: 'MANUAL', s: 1.5 },
        { all: [{ sig: 'B1', is: false }, { sig: 'V_RIEGO', is: false }] }, 2,
        'Nada. Bien: AUTO manda.', 'MANUAL regó con AUTO encendido.',
        'El riego manual sólo funciona con AUTO apagado.', 'MANUAL no debe encender nada con AUTO encendido.', { settle: 0.5 }),
      T('sin-agua', 'La cisterna se vacía', 'Apaga AUTO y mantén apretado MANUAL hasta que la cisterna llegue a nivel bajo: debe parar la bomba, encender la luz roja y sonar la alarma.',
        { all: [{ toggleOff: 'AUTO' }, { hold: 'MANUAL', s: 6, after: 0.8 }] },
        { all: [{ sig: 'B1', is: false }, { sig: 'TORRE', is: true }, { sig: 'ALARMA', is: true }] }, 4,
        'Falta agua: alarma y luz roja.', 'La cisterna llegó a nivel bajo y la bomba siguió trabajando o no avisó.',
        'Cuando el nivel de la cisterna baja del mínimo se detiene la bomba y se enciende la falla con alarma.', 'La bomba no debe trabajar en seco.', { look: 'CISTERNA' }),
      T('falla-retiene', 'La falla se queda', 'Suelta MANUAL y espera: la alarma debe seguir sonando aunque ya no estés regando.', { wait: 2 },
        { all: [{ sig: 'ALARMA', is: true }, { sig: 'TORRE', is: true }, { sig: 'B1', is: false }] }, 3,
        'La alarma se queda. Así debe ser.', 'La alarma se apagó sola sin que nadie la reconociera.',
        'La falla por falta de agua queda retenida hasta que alguien pulse REARME con agua suficiente.', 'No debe apagarse sola.'),
      T('rearme-sin-agua', 'REARME sin agua no sirve', 'Pulsa REARME: como todavía no hay agua, la alarma debe seguir.', { press: 'REARME' },
        { all: [{ sig: 'ALARMA', is: true }, { sig: 'B1', is: false }] }, 2,
        'Sigue la alarma: falta agua.', 'REARME apagó la alarma aunque la cisterna sigue baja.',
        'REARME sólo borra la falla cuando la cisterna vuelve a tener agua suficiente.', 'No debe apagarse con la cisterna baja.', { settle: 0.8 }),
    ],
    rules: [
      { id: 'bomba-sin-valvula', when: { all: [{ sig: 'B1', is: true }, { sig: 'V_RIEGO', is: false }] }, for: 0.4, say: ['¡La bomba empuja contra la válvula cerrada! Se va a sobrecalentar.'], severity: 'danger', target: 'B1' },
      { id: 'riega-con-lluvia', when: { all: [{ sig: 'B1', is: true }, { sig: 'LLUVIA', is: true }] }, for: 0.5, say: ['¡Está lloviendo y sigues regando! Eso es tirar agua.'], severity: 'waste', target: 'B1' },
    ],
  },
  variants: {
    'sin-valvula': { expectShout: 'bomba-sin-valvula', program(L) { L.coil('@B1', ['@MANUAL', '@PARO', '@EMERG']); } },
    'ignora-lluvia': { expectFail: true, program: (L) => programa(L, { lluvia: false }) },
  },
};
