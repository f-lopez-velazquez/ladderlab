/* P11 · Selladora de bolsas con cilindro y lote. Programa de referencia PRIVADO. */
module.exports = {
  id: 11,
  title: 'Selladora de bolsas con cilindro y lote',
  level: 'Intermedio',
  time: 75,
  scenario: 'En una línea de empaque de botanas, una selladora neumática baja su barra térmica, sella durante dos segundos y regresa; cada lote de tres bolsas emite un aviso para retirar la caja.',
  objective: 'Controla el ciclo de sellado temporizado con cilindro neumático, antirrepetición y conteo de piezas por lote con aviso sonoro.',
  goals: [
    'Un toque en CICLO baja el cabezal, sella durante dos segundos al llegar a B1 y regresa a B0 en reposo.',
    'Mantener presionado CICLO ejecuta un solo ciclo de sellado sin repetir de forma continua.',
    'Pulsar PARO durante el ciclo cancela el sellado de inmediato y hace regresar el cilindro a B0.',
    'Al completar un lote de tres bolsas selladas se activa la alarma LOTE hasta pulsar REINICIAR_LOTE.',
    'Las electroválvulas de avance y retorno del cilindro nunca se activan de manera simultánea.',
  ],
  concepts: ['Secuencia temporizada', 'Antirrepetición por flanco', 'Conteo de producción', 'Enclavamiento de seguridad'],
  roles: {
    CICLO: 'Pulsador normalmente abierto para ordenar un ciclo de sellado.',
    PARO: 'Pulsador normalmente cerrado de paro inmediato de seguridad.',
    REINICIAR_LOTE: 'Pulsador normalmente abierto para reiniciar la cuenta del lote.',
    B0: 'Detector magnético con el cilindro totalmente retraído arriba.',
    B1: 'Detector magnético con el cilindro totalmente extendido abajo.',
    A1: 'Electroválvula de avance para bajar el cabezal de sellado térmico.',
    RETORNO: 'Electroválvula de retorno para subir el cabezal a posición de reposo.',
    SELLANDO: 'Lámpara indicadora de sellado térmico activo en la bolsa.',
    LOTE: 'Avisador acústico continuo al completarse tres bolsas selladas.',
  },
  hints: [
    'Identifica la secuencia física de la máquina: primero avance hasta el tope inferior, luego pausa de calentamiento y finalmente retorno a la posición de reposo.',
    'Distingue entre el estado continuo de un botón y el instante en que cambia: para evitar que la máquina vuelva a arrancar sola necesitas detectar únicamente el momento en que se pulsa.',
    'Un lote sólo debe registrar las piezas terminadas con éxito; si ocurre una interrupción por paro antes de tiempo, esa bolsa no debe sumarse a la cuenta.',
  ],
  trouble: [
    'El cilindro baja pero no regresa: verifica si el tiempo de sellado está concluyendo y si el sensor B1 se activa correctamente.',
    'Al mantener presionado CICLO la máquina sella una y otra vez: revisa que el arranque responda a un pulso único y no al nivel sostenido del botón.',
    'El aviso de lote suena antes de tiempo o no enciende al tercer sellado: comprueba qué evento dispara el registro de piezas terminadas.',
  ],
  questions: [
    '¿Por qué en una máquina empaquetadora es peligroso que el cilindro repita el ciclo si el operador deja el botón presionado?',
    '¿Qué consecuencias mecánicas y neumáticas tiene activar el avance y el retorno de un cilindro al mismo tiempo?',
  ],
  scene(S) {
    S.note('SELLADORA TÉRMICA NEUMÁTICA · CONTROL DE LOTE', 60, 40, 680);
    S.button('CICLO', '%I0.0', 120, 300);
    S.nc('PARO', '%I0.1', 240, 300);
    S.button('REINICIAR_LOTE', '%I0.2', 360, 300);
    S.add('cylinder', 'A1', '%Q0.0', 620, 260, {
      reverseAddress: '%Q0.1',
      lowAddress: '%I0.3',
      highAddress: '%I0.4',
      travel: 1.5,
    });
    S.sym('%Q0.1', 'RETORNO', 'Electroválvula de retorno del cilindro');
    S.sym('%I0.3', 'B0', 'Sensor de cilindro retraído');
    S.sym('%I0.4', 'B1', 'Sensor de cilindro extendido');
    S.lamp('SELLANDO', '%Q0.2', 960, 260);
    S.add('buzzer', 'LOTE', '%Q0.3', 1080, 260);
  },
  reference(L) {
    const trigCiclo = L.rise('@CICLO');
    const mPaso1 = L.m();
    const mPaso2 = L.m();
    const mPaso3 = L.m();
    const mPaso4 = L.m();
    const mParoRet = L.m();

    // Paso 1: avance hacia B1 con antirrepetición
    L.coil(mPaso1,
      ['@PARO', trigCiclo, '@B0', '!C0', '!' + mPaso2, '!' + mPaso3, '!' + mParoRet],
      ['@PARO', mPaso1, '!' + mPaso2, '!' + mParoRet]
    );

    // Paso 2: sellado térmico de 2 s al llegar a B1
    L.coil(mPaso2,
      ['@PARO', mPaso1, '@B1', '!' + mPaso3, '!' + mParoRet],
      ['@PARO', mPaso2, '!' + mPaso3, '!' + mParoRet]
    );
    L.ton('T1.0', [[mPaso2]], 2000);

    // Paso 4: pulso de fin de ciclo al llegar a B0 tras sellar
    L.coil(mPaso4, ['@PARO', mPaso3, '@B0']);

    // Paso 3: retorno a B0 tras concluir el tiempo de sellado
    L.coil(mPaso3,
      ['@PARO', mPaso2, 'T1.0', '!' + mPaso4, '!' + mParoRet],
      ['@PARO', mPaso3, '!' + mPaso4, '!' + mParoRet]
    );

    // Retorno de seguridad por paro
    L.coil(mParoRet, ['!@PARO', '!@B0'], [mParoRet, '!@B0']);

    // Conteo de lotes de 3 piezas y aviso acústico
    L.ctu('C0', [[mPaso4]], 3, '@REINICIAR_LOTE');
    L.coil('@LOTE', ['C0']);

    // Salidas físicas con enclavamiento mutuo
    L.coil('@A1',
      ['@PARO', mPaso1, '!' + mPaso3, '!' + mParoRet, '!@RETORNO'],
      ['@PARO', mPaso2, '!' + mPaso3, '!' + mParoRet, '!@RETORNO']
    );
    L.coil('@RETORNO',
      [mPaso3, '!@B0', '!@A1'],
      [mParoRet, '!@B0', '!@A1']
    );
    L.coil('@SELLANDO', ['@PARO', mPaso2]);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar la selladora de bolsas y el control de lote. Sigue mis indicaciones.',
    ready: 'Cuando la selladora esté lista, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      { id: 'arranque', title: 'Inicio de ciclo', say: 'Dale un toque al botón verde CICLO para arrancar el sellado.', act: { press: 'CICLO' }, expect: { sig: 'A1', is: true }, within: 2, ok: '¡Arrancó el avance! El cabezal va bajando derechito.', fail: 'Apreté CICLO y el cilindro no se movió nada.', note: 'Un toque breve en CICLO debe poner en marcha el avance hacia la bolsa.', avoid: 'No debe quedarse quieto ni exigir mantener el botón presionado.' },
      { id: 'sellado', title: 'Sellado en la bolsa', say: 'No toques nada. Observa cómo llega al fondo y enciende la lámpara.', act: { wait: 2 }, expect: { all: [{ sig: 'A1.highAddress', is: true }, { sig: 'SELLANDO', is: true }] }, within: 2, ok: 'Cabezal abajo y lámpara de sellado encendida. Dos segundos exactos.', fail: 'El cabezal no llegó abajo o la lámpara SELLANDO no prendió.', note: 'Al tocar el sensor B1 debe encender el piloto de sellado durante dos segundos.', avoid: 'No debe rebotar antes de tiempo ni sellar a oscuras.' },
      { id: 'retorno', title: 'Retorno automático', say: 'Espera dos segundos más a que termine de sellar y regrese solo.', act: { wait: 3 }, expect: { all: [{ sig: 'A1.lowAddress', is: true }, { sig: 'SELLANDO', is: false }, { sig: 'A1', is: false }] }, within: 3, ok: 'Terminó de sellar, apagó la lámpara y subió a reposo.', fail: 'El cilindro no regresó al sensor B0 o no apagó la lámpara.', note: 'Cumplido el tiempo de sellado, el cilindro debe subir hasta el sensor B0 y detenerse.', avoid: 'No debe quedarse abajo ni seguir empujando el tope.' },
      { id: 'antirrepeticion', title: 'Prueba de antirrepetición', say: 'Ahora mantén apretado CICLO seis segundos. Debe hacer un solo ciclo.', act: { hold: 'CICLO', s: 6 }, expect: { all: [{ sig: 'A1.lowAddress', is: true }, { sig: 'A1', is: false }] }, within: 3, ok: 'Completó un único ciclo y se quedó en reposo aunque seguías apretando.', fail: '¡Repitió el ciclo solo! Eso arruina bolsas y gasta material.', note: 'Mantener presionado CICLO no debe provocar ciclos continuos no deseados.', avoid: 'No debe volver a bajar sin soltar y volver a presionar CICLO.' },
      { id: 'soltar', title: 'Liberación del botón', say: 'Suelta el botón CICLO y espera un momento.', act: { release: 'CICLO' }, expect: { all: [{ sig: 'A1.lowAddress', is: true }, { sig: 'A1', is: false }] }, within: 2, ok: 'Botón liberado y la máquina sigue tranquila en reposo.', fail: 'La máquina se movió al soltar el botón.', note: 'Soltar el mando debe mantener el reposo sin perturbaciones.', avoid: 'No debe arrancar por soltar el botón.' },
      { id: 'avance-paro', title: 'Arranque previo a paro', say: 'Pulsa CICLO para iniciar el movimiento hacia abajo.', act: { press: 'CICLO' }, expect: { sig: 'A1', is: true }, within: 2, ok: 'Va bajando el cabezal de sellado.', fail: 'No arrancó el avance con CICLO.', note: 'Inicio normal antes de probar la interrupción de emergencia.', avoid: 'No debe fallar el arranque.' },
      { id: 'paro', title: 'Paro de emergencia', say: '¡Ahora! Pulsa el botón rojo PARO para detenerlo en seco.', act: { press: 'PARO' }, expect: { sig: 'A1', is: false }, within: 2, ok: 'El paro cortó de golpe el avance.', fail: 'Apreté PARO y la máquina siguió trabajando como si nada.', note: 'El paro de emergencia debe cancelar el ciclo de inmediato por seguridad.', avoid: 'Nunca debe ignorar el botón de paro.' },
      { id: 'retorno-paro', title: 'Retorno seguro tras paro', say: 'Espera dos segundos: el cilindro debe regresar a B0 sin sellar.', act: { wait: 2 }, expect: { all: [{ sig: 'A1.lowAddress', is: true }, { sig: 'A1', is: false }] }, within: 2, ok: 'Cilindro arriba en reposo. Zona despejada.', fail: 'El cilindro se quedó a medias o no regresó a B0 tras el paro.', note: 'Al pulsar PARO el cilindro debe replegarse hasta B0 para dejar la zona libre.', avoid: 'No debe quedarse trabado a medio camino.' },
      { id: 'ciclo-3', title: 'Tercer sellado del lote', say: 'Arranca de nuevo con CICLO para hacer la tercera bolsa del lote.', act: { press: 'CICLO' }, expect: { sig: 'A1', is: true }, within: 2, ok: 'Arrancó el tercer ciclo para completar el paquete.', fail: 'No arrancó el ciclo tras la prueba de paro.', note: 'Tras liberar el paro, un nuevo toque de CICLO debe operar normalmente.', avoid: 'No debe quedarse bloqueado tras usar el paro.' },
      { id: 'lote-completo', title: 'Aviso de lote completo', say: 'Espera a que termine el sellado y regrese. Debe sonar la chicharra.', act: { wait: 4 }, expect: { all: [{ sig: 'A1.lowAddress', is: true }, { sig: 'LOTE', is: true }] }, within: 4, ok: '¡Lote de tres completado! La chicharra LOTE está sonando.', fail: 'Llegamos a tres bolsas y la chicharra LOTE no encendió.', note: 'Al completar tres ciclos exitosos debe activarse el aviso acústico.', avoid: 'No debe callarse el aviso antes de que el operador lo reinicie.' },
      { id: 'reinicio', title: 'Reinicio de lote', say: 'Pulsa el botón REINICIAR_LOTE para silenciar la chicharra.', act: { press: 'REINICIAR_LOTE' }, expect: { sig: 'LOTE', is: false }, within: 2, ok: 'Chicharra apagada y lote reiniciado. ¡Excelente trabajo!', fail: 'Apreté REINICIAR_LOTE y la chicharra sigue sonando.', note: 'El pulsador de reinicio apaga el aviso y deja el sistema listo para el siguiente lote.', avoid: 'No debe continuar sonando después de pulsar el reinicio.' },
    ],
    rules: [],
  },
  variants: {
    'sin-antirrepeticion': {
      expectFail: true,
      program(L) {
        const mPaso1 = L.m();
        const mPaso2 = L.m();
        const mPaso3 = L.m();
        const mPaso4 = L.m();
        const mParoRet = L.m();

        L.coil(mPaso1,
          ['@PARO', '@CICLO', '@B0', '!C0', '!' + mPaso2, '!' + mPaso3, '!' + mParoRet],
          ['@PARO', mPaso1, '!' + mPaso2, '!' + mParoRet]
        );
        L.coil(mPaso2,
          ['@PARO', mPaso1, '@B1', '!' + mPaso3, '!' + mParoRet],
          ['@PARO', mPaso2, '!' + mPaso3, '!' + mParoRet]
        );
        L.ton('T1.0', [[mPaso2]], 2000);
        L.coil(mPaso4, ['@PARO', mPaso3, '@B0']);
        L.coil(mPaso3,
          ['@PARO', mPaso2, 'T1.0', '!' + mPaso4, '!' + mParoRet],
          ['@PARO', mPaso3, '!' + mPaso4, '!' + mParoRet]
        );
        L.coil(mParoRet, ['!@PARO', '!@B0'], [mParoRet, '!@B0']);
        L.ctu('C0', [[mPaso4]], 3, '@REINICIAR_LOTE');
        L.coil('@LOTE', ['C0']);
        L.coil('@A1',
          ['@PARO', mPaso1, '!' + mPaso3, '!' + mParoRet, '!@RETORNO'],
          ['@PARO', mPaso2, '!' + mPaso3, '!' + mParoRet, '!@RETORNO']
        );
        L.coil('@RETORNO',
          [mPaso3, '!@B0', '!@A1'],
          [mParoRet, '!@B0', '!@A1']
        );
        L.coil('@SELLANDO', ['@PARO', mPaso2]);
      },
    },
  },
};
