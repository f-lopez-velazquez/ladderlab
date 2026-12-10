/* P14 · Brazo robótico de paletizado. Programa de referencia PRIVADO: prueba que el reto es realizable. */
module.exports = {
  id: 14,
  title: 'Brazo robótico de paletizado',
  level: 'Avanzado',
  time: 90,
  scenario: 'En la celda de empaque de una fábrica, un brazo robótico transfiere cajas desde la banda A hacia la banda B que las lleva al estante de almacenamiento.',
  objective: 'Automatiza el brazo robótico y su pinza para transferir las cajas entre bandas hasta llenar el estante sin tirar ninguna al piso.',
  goals: [
    'Con LÍNEA en marcha, la banda A transporta la caja hasta el sensor y se detiene automáticamente.',
    'El brazo cierra la pinza, gira hacia la banda B y suelta la caja sobre la superficie de salida.',
    'El brazo retorna a su origen sobre la banda A para habilitar el avance de la siguiente pieza.',
    'La banda B traslada cada caja transferida y la introduce dentro del estante de almacenamiento.',
    'El manipulador nunca gira con la pinza abierta cargando y ninguna caja cae fuera de las bandas.',
  ],
  concepts: ['Secuenciador de pasos', 'Interbloqueo de giro', 'Manipulador angular'],
  roles: {
    S1_LINEA: 'Interruptor selector para encender o apagar la celda de paletizado.',
    S2_PARO: 'Pulsador de paro normalmente cerrado para detener la celda de inmediato.',
    PIEZA_LISTA: 'Sensor óptico en el extremo de la banda A que detecta la llegada de una caja.',
    FC_ORIGEN: 'Sensor final de carrera que confirma el brazo en posición origen sobre banda A.',
    FC_DESTINO: 'Sensor final de carrera que confirma el brazo en posición destino sobre banda B.',
    BANDA_A: 'Contactor del motor de la banda transportadora de entrada A.',
    BANDA_B: 'Contactor del motor de la banda transportadora de salida B hacia el estante.',
    BRAZO: 'Válvula de giro del brazo robótico hacia la posición de descarga en banda B.',
    BRAZO_ORIGEN: 'Válvula de retorno del brazo robótico hacia la posición de recogida en banda A.',
    BRAZO_PINZA: 'Electroválvula neumática para cerrar la pinza de sujeción del brazo.',
  },
  hints: [
    'Identifica qué condición física autoriza cada movimiento: la banda de entrada sólo avanza cuando el brazo está en casa y no hay caja lista en el extremo.',
    'Estructura la transferencia en etapas ordenadas: asegura el agarre con pinza, gira al destino, abre sobre la segunda banda y retorna antes de recibir otra pieza.',
    'Verifica que las órdenes de giro se apaguen al tocar los finales de carrera para proteger los topes mecánicos y que el paro interrumpa toda la celda.',
  ],
  trouble: [
    'La caja cae durante el giro: verifica que la pinza permanezca cerrada mientras el brazo se traslada hacia el destino.',
    'El supervisor alerta de empuje contra el tope: comprueba que las bobinas de giro y retorno se apaguen al activar sus respectivos finales de carrera.',
    'La banda A no avanza con la siguiente caja: confirma que la secuencia concluya el retorno a origen antes de habilitar la entrada.',
  ],
  questions: [
    '¿Por qué en un manipulador industrial es indispensable verificar el cierre de la pinza antes de mover el brazo?',
    '¿Qué riesgos mecánicos y neumáticos existen si se mantiene energizada una orden de giro cuando el brazo ya tocó el tope físico?',
  ],
  startState: 'Celda desenergizada, brazo en origen con pinza abierta y bandas detenidas.',
  endState: 'Cajas almacenadas en el rack, brazo en posición de reposo y celda apagada con seguridad.',
  scene(S) {
    S.note('ZONA DE ALIMENTACIÓN Y ENTRADA', 80, 40, 360);
    S.note('CELDA DE PALETIZADO ROBÓTICO', 480, 40, 360);
    S.note('LÍNEA DE ALMACÉN Y RACK', 880, 40, 360);

    S.switch('S1_LINEA', '%I0.0', 100, 520);
    S.nc('S2_PARO', '%I0.1', 220, 520);

    const beltA = S.add('conveyor', 'BANDA_A', '%Q0.0', 160, 340, { width: 320, height: 112, speed: 90 });
    const dsp = S.add('dispenser', 'DISPENSADOR', '', 0, 0, { dispenseLimit: 5, dispenseInterval: 2.0, dispenseColorMode: 'carton' });
    S.mount(dsp, beltA, 60);

    const sen = S.add('sensor', 'PIEZA_LISTA', '%I0.2', 0, 0);
    S.mount(sen, beltA, 350);

    S.add('arm', 'BRAZO', '%Q0.2', 465, 310, {
      reverseAddress: '%Q0.3',
      gripAddress: '%Q0.4',
      lowAddress: '%I0.4',
      highAddress: '%I0.5',
      angle: 100,
      travel: 2,
      rotation: -90,
    });
    S.sym('%Q0.3', 'BRAZO_ORIGEN', 'Válvula de retorno del brazo hacia la banda A.');
    S.sym('%Q0.4', 'BRAZO_PINZA', 'Electroválvula neumática para cerrar la pinza del brazo.');
    S.sym('%I0.4', 'FC_ORIGEN', 'Final de carrera que detecta el brazo en posición origen.');
    S.sym('%I0.5', 'FC_DESTINO', 'Final de carrera que detecta el brazo en posición destino.');

    const rack = S.add('rack', 'RACK', '', 1025, 160, { slots: 6 });
    const beltB = S.add('conveyor', 'BANDA_B', '%Q0.1', 645, 340, { width: 380, height: 112, speed: 90 });
    S.dock(rack, 'in', beltB, 'out');
  },
  reference(L) {
    const mRun = L.m(), mPaso1 = L.m(), mPaso2 = L.m(), mPaso3 = L.m(), mPaso4 = L.m();

    L.coil(mRun, ['@S1_LINEA', '@S2_PARO']);

    L.ton('T1.0', [[mRun, mPaso1]], 500);
    L.ton('T1.1', [[mRun, mPaso3]], 500);

    L.set(mPaso1, [mRun, '@PIEZA_LISTA', '@FC_ORIGEN', '!' + mPaso2, '!' + mPaso3, '!' + mPaso4]);
    L.reset(mPaso1, ['!' + mRun], ['T1.0']);

    L.set(mPaso2, [mRun, 'T1.0']);
    L.set(mPaso3, [mRun, mPaso2, '@FC_DESTINO']);
    L.reset(mPaso2, ['!' + mRun], ['@FC_DESTINO']);

    L.reset(mPaso3, ['!' + mRun], ['T1.1']);

    L.set(mPaso4, [mRun, 'T1.1']);
    L.reset(mPaso4, ['!' + mRun], ['@FC_ORIGEN']);

    L.coil('@BANDA_A', [mRun, '!@PIEZA_LISTA', '@FC_ORIGEN', '!' + mPaso1, '!' + mPaso2, '!' + mPaso3, '!' + mPaso4]);
    L.coil('@BANDA_B', [mRun]);
    L.coil('@BRAZO_PINZA', [mRun, mPaso1], [mRun, mPaso2]);
    L.coil('@BRAZO', [mRun, mPaso2, '!@FC_DESTINO']);
    L.coil('@BRAZO_ORIGEN', [mRun, mPaso4, '!@FC_ORIGEN', '!@BRAZO']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar la celda de paletizado con el robot. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la celda esté lista, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      {
        id: 'arranque',
        title: 'Arranque de la celda',
        say: 'Gira el selector LÍNEA para poner a chambear la celda.',
        act: { toggle: 'S1_LINEA' },
        expect: { all: [{ any: [{ sig: 'BANDA_A', is: true }, { sig: 'PIEZA_LISTA', is: true }, { sig: 'BRAZO.gripAddress', is: true }, { sig: 'BRAZO', is: true }, { sig: 'BRAZO.reverseAddress', is: true }] }, { sig: 'BANDA_B', is: true }] },
        within: 4,
        ok: '¡Celda activa! La salida avanza; la entrada frena si la caja ya está en posición.',
        fail: 'Giré LÍNEA y las bandas siguen dormidas.',
        note: 'La banda de entrada avanza sólo mientras no haya pieza lista y el brazo esté en origen. La salida funciona con la celda activa.',
        avoid: 'No debe requerir pulsar nada más si la celda está despejada.',
      },
      {
        id: 'llegada-caja',
        title: 'Llegada de la primera caja',
        say: 'Mira la banda A: viene la caja y debe frenar solita en el sensor.',
        act: { none: true },
        expect: { all: [{ sig: 'PIEZA_LISTA', is: true }, { sig: 'BANDA_A', is: false }] },
        within: 8,
        ok: '¡Caja en posición! La banda se clavó en seco en el sensor.',
        fail: 'La caja llegó pero la banda se siguió de largo.',
        note: 'La banda de entrada debe detenerse de inmediato al detectar la pieza para no desalinearla.',
        avoid: 'La banda nunca debe patinar contra la caja detenida.',
      },
      {
        id: 'sujecion',
        title: 'Sujeción de la pieza',
        say: 'No le muevas a nada: el brazo debe morder la caja con la pinza.',
        act: { none: true },
        expect: { sig: 'BRAZO.gripAddress', is: true },
        within: 4,
        ok: '¡Bien trabada! La pinza cerró con ganas.',
        fail: 'La caja está lista pero la pinza ni se inmutó.',
        note: 'El manipulador debe cerrar firmemente la pinza antes de iniciar cualquier giro.',
        avoid: 'Nunca debe girar con la pinza abierta teniendo una pieza enfrente.',
      },
      {
        id: 'giro-destino',
        title: 'Giro hacia la banda B',
        say: 'El robot debe girar suave hacia la banda B cargando la caja.',
        act: { none: true },
        expect: { all: [{ sig: 'BRAZO.highAddress', is: true }, { sig: 'BRAZO', is: false }] },
        within: 6,
        ok: '¡Llegó a la banda B! Y cortó el giro al tocar el tope.',
        fail: 'El brazo no llegó al destino o se quedó empujando.',
        note: 'El giro traslada la carga hasta activar el final de carrera de descarga.',
        avoid: 'No debe forzar el actuador contra el tope una vez alcanzada la meta.',
      },
      {
        id: 'descarga',
        title: 'Descarga sobre la banda B',
        say: 'Fíjate en la pinza: debe abrirse para soltar la caja en la banda B.',
        act: { none: true },
        expect: { sig: 'BRAZO.gripAddress', is: false },
        within: 4,
        ok: '¡Soltó la carga! La caja cayó derechita en la banda.',
        fail: 'Llegó a la banda pero no soltó el paquete.',
        note: 'Al confirmar el destino, la pinza abre para depositar la pieza sobre la salida.',
        avoid: 'No debe soltar la carga en el trayecto antes de alcanzar la banda.',
      },
      {
        id: 'retorno',
        title: 'Retorno a la posición origen',
        say: 'El brazo vacío debe regresar a la banda A a esperar la que sigue.',
        act: { none: true },
        expect: { all: [{ sig: 'BRAZO.lowAddress', is: true }, { sig: 'BRAZO.reverseAddress', is: false }] },
        within: 6,
        ok: '¡De vuelta en casa! El brazo ya espera en origen.',
        fail: 'El brazo soltó la caja pero se quedó varado allá.',
        note: 'El robot debe volver a origen para despejar la zona y recibir más cajas.',
        avoid: 'No debe regresar antes de haber soltado la caja por completo.',
      },
      {
        id: 'almacenado',
        title: 'Almacenamiento en el estante',
        say: 'Mira el estante: la banda B debe meter la caja al rack.',
        act: { none: true },
        expect: { obj: 'RACK', key: 'stored', op: '>=', value: 1 },
        within: 8,
        ok: '¡Caja guardada! El estante ya recibió su primer paquete.',
        fail: 'La caja no llegó al rack o se atoró en el camino.',
        note: 'La banda de salida traslada la mercancía hasta alojarla en las celdas del rack.',
        avoid: 'La pieza no debe detenerse a medio camino ni atorarse en la entrada.',
      },
      {
        id: 'avance-siguiente',
        title: 'Recepción de la siguiente caja',
        say: 'Mira la banda A: con el brazo en casa, avanza la siguiente caja.',
        act: { none: true },
        expect: { all: [{ sig: 'PIEZA_LISTA', is: true }, { sig: 'BANDA_A', is: false }] },
        within: 10,
        ok: '¡Segunda caja lista! El ciclo continuo jala de maravilla.',
        fail: 'La siguiente caja no avanzó hacia el sensor de entrada.',
        note: 'Con el brazo en casa la entrada queda libre para repetir el ciclo de paletizado.',
        avoid: 'La banda no debe arrancar si el manipulador sigue fuera de posición.',
      },
      {
        id: 'cierre',
        title: 'Apagado de la celda',
        say: 'Gira el selector LÍNEA para apagar la celda y terminar la jornada.',
        act: { toggleOff: 'S1_LINEA' },
        expect: { all: [{ sig: 'BANDA_A', is: false }, { sig: 'BANDA_B', is: false }] },
        within: 4,
        ok: 'Celda apagada y en paz. ¡Buen turno en el taller!',
        fail: 'Apagué LÍNEA pero los motores siguen chillando.',
        note: 'Al concluir la jornada de trabajo, la celda se desenergiza de forma ordenada.',
        avoid: 'No dejes motores girando una vez concluida la sesión de trabajo.',
      },
    ],
    rules: [],
  },
  variants: {
    'suelta-en-giro': {
      expectShout: 'fall',
      program(L) {
        const mRun = L.m(), mPaso1 = L.m(), mPaso2 = L.m(), mPaso3 = L.m(), mPaso4 = L.m();
        const tDrop = 'T1.2';
        L.coil(mRun, ['@S1_LINEA', '@S2_PARO']);
        L.ton('T1.0', [[mRun, mPaso1]], 500);
        L.ton('T1.1', [[mRun, mPaso3]], 500);
        L.ton(tDrop, [[mRun, mPaso2]], 800);

        L.set(mPaso1, [mRun, '@PIEZA_LISTA', '@FC_ORIGEN', '!' + mPaso2, '!' + mPaso3, '!' + mPaso4]);
        L.reset(mPaso1, ['!' + mRun], ['T1.0']);

        L.set(mPaso2, [mRun, 'T1.0']);
        L.set(mPaso3, [mRun, mPaso2, '@FC_DESTINO']);
        L.reset(mPaso2, ['!' + mRun], ['@FC_DESTINO']);

        L.reset(mPaso3, ['!' + mRun], ['T1.1']);

        L.set(mPaso4, [mRun, 'T1.1']);
        L.reset(mPaso4, ['!' + mRun], ['@FC_ORIGEN']);

        L.coil('@BANDA_A', [mRun, '!@PIEZA_LISTA', '@FC_ORIGEN', '!' + mPaso1, '!' + mPaso2, '!' + mPaso3, '!' + mPaso4]);
        L.coil('@BANDA_B', [mRun]);
        L.coil('@BRAZO_PINZA', [mRun, mPaso1], [mRun, mPaso2, '!' + tDrop]);
        L.coil('@BRAZO', [mRun, mPaso2, '!@FC_DESTINO']);
        L.coil('@BRAZO_ORIGEN', [mRun, mPaso4, '!@FC_ORIGEN', '!@BRAZO']);
      },
    },
  },
};
