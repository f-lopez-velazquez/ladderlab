/* P22 · Almacén automático con brazo y elevador de pallets */
module.exports = {
  id: 22,
  title: 'Almacén automático con brazo transferidor y elevador',
  level: 'Experto',
  time: 120,
  scenario: 'En un centro logístico industrial, una celda automatizada recibe pallets por una banda baja, un brazo los transfiere a un elevador vertical y una banda superior los acomoda en el rack con control de inventario.',
  objective: 'Sincroniza la banda de entrada, el brazo y el elevador para almacenar pallets en el rack superior sin colisiones ni caídas y con parada segura.',
  goals: [
    'La banda de entrada detiene cada pallet frente al sensor para que el brazo lo tome sin golpes ni arrastres.',
    'El brazo sujeta la carga, la transfiere a la plataforma del elevador y se retira por completo antes del ascenso.',
    'El elevador sube a la cota alta, entrega el pallet a la banda superior y retorna abajo a esperar la siguiente carga.',
    'Al llenarse los casilleros del rack se detiene la alimentación y se activa la alarma acústica y visual.',
    'El paro de emergencia detiene todo movimiento de inmediato y exige desenclave y rearme para reanudar.',
  ],
  concepts: ['Coordinación cinemática', 'Enclavamiento de seguridad', 'Gestión de inventario', 'Rearme de línea'],
  roles: {
    DISP_INVENTARIO: 'Marcador digital del inventario de pallets almacenados.',
    SW_LINEA: 'Selector de dos posiciones para habilitar la línea automática de almacenaje.',
    PB_REARME: 'Pulsador de rearme para rearmar y autorizar las seguridades de la celda.',
    ES_PARO: 'Seta de paro de emergencia normalmente cerrada para corte inmediato.',
    BG1_SENSOR_A: 'Sensor fotoeléctrico de presencia de pallet al final de la banda A.',
    BG2_BRAZO_RET: 'Detector inductivo de fin de carrera con brazo en reposo sobre banda A.',
    BG3_BRAZO_EXT: 'Detector inductivo de fin de carrera con brazo girado hacia el elevador.',
    BG4_LIFT_BAJO: 'Final de carrera de plataforma del elevador en cota inferior de carga.',
    BG5_LIFT_ALTO: 'Final de carrera de plataforma del elevador en cota superior de descarga.',
    BG6_RACK_FULL: 'Sensor óptico de rack completo que detecta la ocupación total de casilleros.',
    M1_BANDA_A: 'Contactor del motor trifásico de la banda de entrada de pallets.',
    M2_BANDA_B: 'Contactor del motor trifásico de la banda superior de alimentación al rack.',
    YV1_BRAZO_AVANCE: 'Electroválvula de giro del brazo transferidor hacia el elevador.',
    YV2_BRAZO_RETORNO: 'Electroválvula de retorno del brazo transferidor a la posición de reposo.',
    YV3_BRAZO_PINZA: 'Electroválvula neumática para el cierre y sujeción de la pinza del brazo.',
    M3_LIFT_SUBIR: 'Contactor del motor de elevación para subir la plataforma con pallet.',
    M4_LIFT_BAJAR: 'Contactor del motor de elevación para bajar la plataforma vacía a cota cero.',
    H1_TORRE_ROJA: 'Módulo luminoso rojo de la torre para avisos de paro, falla o almacén lleno.',
    H2_TORRE_VERDE: 'Módulo luminoso verde de la torre para indicar celda en servicio automático.',
    H3_TORRE_AMBAR: 'Módulo luminoso ámbar de la torre para señalar maniobra de transferencia activa.',
    HZ1_ALARMA: 'Sirena acústica de aviso general al completarse la capacidad de almacenamiento.',
  },
  hints: [
    'Identifica las zonas de interferencia física: el elevador no puede iniciar su carrera vertical si el brazo no ha despejado completamente el hueco de carga.',
    'Estructura la secuencia en fases encadenadas donde cada movimiento confirme su fin de carrera antes de autorizar el siguiente y mantén la memoria de seguridad activa.',
    'Verifica que al pulsar la seta de emergencia todos los actuadores se desenergicen al instante y que soltar la seta no reanude nada hasta presionar el rearme.',
  ],
  trouble: [
    'El elevador arranca cuando el brazo aún está en la zona de transferencia: revisa la confirmación de retorno del robot.',
    'La banda de entrada sigue empujando cuando ya hay un pallet en posición: comprueba la parada por sensor de presencia.',
    'Tras liberar la emergencia el sistema arranca de golpe: valida la condición de rearme manual con el pulsador.',
  ],
  questions: [
    '¿Por qué en una celda con elevadores y robots es imprescindible que el sensor de posición en reposo autorice el movimiento del eje vertical?',
    '¿Qué riesgos para el personal operativo representa un rearme automático tras desenclavar una seta de paro de emergencia?',
  ],
  startState: 'Línea desenergizada en espera de rearme, brazo en reposo sobre banda A y plataforma del elevador en cota inferior.',
  endState: 'Rack con inventario completo, alarma acústica silenciada y celda en reposo seguro.',

  // Construcción de la planta física
  scene(S) {
    S.note('PANELES DE CONTROL Y SEÑALIZACIÓN', 40, 20, 420);
    S.note('LÍNEA DE ENTRADA Y ELEVADOR', 200, 430, 420);
    S.note('TRANSPORTE SUPERIOR Y ALMACÉN', 840, 80, 560);

    // Mandos de cabina y seguridad
    S.switch('SW_LINEA', '%I0.0', 50, 100);
    S.button('PB_REARME', '%I0.1', 150, 100);
    S.estop('ES_PARO', '%I0.2', 250, 100);

    // Indicación y señalización
    S.add('tower', 'TORRE_SEÑAL', '%Q0.7', 50, 220, { amberAddress: '%Q1.1', greenAddress: '%Q1.0' });
    S.add('buzzer', 'HZ1_ALARMA', '%Q1.2', 150, 220);
    S.add('score_display', 'DISP_INVENTARIO', 'C0', 260, 220);

    // Mapeo simbólico de mandos y pilotos
    S.sym('%Q0.7', 'H1_TORRE_ROJA');
    S.sym('%Q1.0', 'H2_TORRE_VERDE');
    S.sym('%Q1.1', 'H3_TORRE_AMBAR');

    // Banda A inferior de entrada con sensor de llegada y dispensador
    const cvA = S.add('conveyor', 'M1_BANDA_A', '%Q0.0', 40, 624, { width: 390, height: 112, speed: 120 });
    const sensorA = S.add('sensor', 'BG1_SENSOR_A', '%I0.3', 0, 0);
    S.mount(sensorA, cvA, 386);
    const dsp = S.add('dispenser', 'DISPENSADOR', '', 0, 0, { dispenseInterval: 2, dispenseLimit: 2, dispenseColorMode: 'carton' });
    S.mount(dsp, cvA, 60);

    // Brazo robótico de transferencia angular
    S.add('arm', 'BRAZO_ROBOT', '%Q0.2', 394, 510, { width: 280, height: 180, reverseAddress: '%Q0.3', gripAddress: '%Q0.4', lowAddress: '%I0.4', highAddress: '%I0.5', rotation: -90, angle: 180, travel: 1.5 });
    S.sym('%Q0.2', 'YV1_BRAZO_AVANCE');
    S.sym('%Q0.3', 'YV2_BRAZO_RETORNO');
    S.sym('%Q0.4', 'YV3_BRAZO_PINZA');
    S.sym('%I0.4', 'BG2_BRAZO_RET');
    S.sym('%I0.5', 'BG3_BRAZO_EXT');

    // Elevador de pallets de 2 niveles
    const lift = S.add('pallet_lift', 'M3_LIFT_SUBIR', '%Q0.5', 640, 350, { width: 200, height: 300, reverseAddress: '%Q0.6', lowAddress: '%I0.6', highAddress: '%I0.7', travel: 1.8 });
    S.sym('%Q0.6', 'M4_LIFT_BAJAR');
    S.sym('%I0.6', 'BG4_LIFT_BAJO');
    S.sym('%I0.7', 'BG5_LIFT_ALTO');

    // Banda B superior y rack de almacenamiento acoplados por puertos
    const cvB = S.add('conveyor', 'M2_BANDA_B', '%Q0.1', 0, 0, { width: 320, height: 112, speed: 120 });
    S.dock(lift, 'out', cvB, 'in');

    const rk = S.add('rack', 'RACK_ALMACEN', '', 0, 0, { width: 260, height: 260, slots: 2, fullAddress: '%I1.0' });
    S.dock(cvB, 'out', rk, 'in');
    S.sym('%I1.0', 'BG6_RACK_FULL');
  },

  // Programa de referencia de Ladder (privado)
  reference(L) {
    const mSegOk = L.m();
    const mAuto = L.m();
    const mGrip = L.m();
    const mRetract = L.m();
    const mPalletOnLift = L.m();
    const mLiftRise = L.m();
    const mLiftLower = L.m();
    const mReset = L.m();

    // Circuito de seguridad con rearme manual
    L.coil(mSegOk, ['@ES_PARO', '@PB_REARME'], ['@ES_PARO', mSegOk]);

    // Habilitación de ciclo automático
    L.coil(mAuto, [mSegOk, '@SW_LINEA', '!@BG6_RACK_FULL']);

    // Sujeción del pallet en banda A y avance hacia el elevador
    L.coil(mGrip,
      [mAuto, '@BG1_SENSOR_A', '@BG2_BRAZO_RET', '@BG4_LIFT_BAJO', '!' + mLiftRise, '!' + mLiftLower, '!' + mPalletOnLift, '!' + mRetract],
      [mAuto, mGrip, '!T1.0']
    );

    // Temporizador de sostenimiento en descarga antes de soltar la pinza
    L.ton('T1.0', [[mAuto, mGrip, '@BG3_BRAZO_EXT']], 500);

    // Electroválvula de la pinza
    L.coil('@YV3_BRAZO_PINZA', [mGrip]);

    // Giro del brazo hacia el elevador
    L.coil('@YV1_BRAZO_AVANCE', [mAuto, mGrip, '!@BG3_BRAZO_EXT']);

    // Retorno del brazo a posición de reposo tras soltar la carga
    L.coil(mRetract, [mAuto, 'T1.0'], [mAuto, mRetract, '!@BG2_BRAZO_RET']);
    L.coil('@YV2_BRAZO_RETORNO', [mAuto, mRetract, '!@BG2_BRAZO_RET']);

    // Memoria de pallet transferido al elevador hasta llegar a cota alta
    L.coil(mPalletOnLift, [mAuto, 'T1.0'], [mAuto, mPalletOnLift, '!@BG5_LIFT_ALTO']);

    // Ascenso del elevador con pallet entregado y brazo replegado en reposo
    L.coil(mLiftRise, [mAuto, mPalletOnLift, '@BG2_BRAZO_RET', '!' + mRetract], [mAuto, mLiftRise, '!@BG5_LIFT_ALTO']);
    L.coil('@M3_LIFT_SUBIR', [mAuto, mLiftRise, '@BG2_BRAZO_RET', '!@BG5_LIFT_ALTO', '!@M4_LIFT_BAJAR']);

    // Descenso del elevador tras descargar en cota alta
    L.ton('T1.1', [[mAuto, '@BG5_LIFT_ALTO']], 1000);
    L.coil(mLiftLower, [mAuto, 'T1.1'], [mAuto, mLiftLower, '!@BG4_LIFT_BAJO']);
    L.coil('@M4_LIFT_BAJAR', [mAuto, mLiftLower, '!@BG4_LIFT_BAJO', '!@M3_LIFT_SUBIR']);

    // Banda A de entrada: avanza nuevo pallet cuando la celda está despejada
    L.coil('@M1_BANDA_A', [
      mAuto,
      '!@BG1_SENSOR_A',
      '@BG2_BRAZO_RET',
      '!' + mGrip,
      '!' + mRetract,
      '@BG4_LIFT_BAJO',
      '!' + mPalletOnLift,
      '!' + mLiftRise,
      '!' + mLiftLower,
    ]);

    // Banda B superior: traslada la carga hacia el rack
    L.coil('@M2_BANDA_B', [mAuto]);

    // Contador de pallets almacenados
    L.coil(mReset, ['!@SW_LINEA']);
    L.ctu('C0', [['@BG5_LIFT_ALTO']], 2, mReset);

    // Señalización de torre y alarma
    L.coil('@H2_TORRE_VERDE', [mAuto]);
    L.coil('@H3_TORRE_AMBAR',
      [mAuto, '@YV1_BRAZO_AVANCE'],
      [mAuto, '@YV2_BRAZO_RETORNO'],
      [mAuto, '@M3_LIFT_SUBIR'],
      [mAuto, '@M4_LIFT_BAJAR']
    );
    L.coil('@H1_TORRE_ROJA', ['!' + mSegOk], ['@BG6_RACK_FULL']);
    L.coil('@HZ1_ALARMA', ['@SW_LINEA', '@BG6_RACK_FULL']);
  },

  // Guion de evaluación de El Supervisor
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar la celda automática de almacenaje con elevador. Atento a las órdenes.',
    ready: 'Prepara los mandos y pulsa SIMULAR para comenzar la inspección de la celda.',
    steps: [
      { id: 'arranque-linea', title: 'Habilitar selector de línea', say: 'Gira el selector LÍNEA a la posición 1.', act: { toggle: 'SW_LINEA' }, expect: { sig: 'SW_LINEA', is: true }, within: 3, ok: 'Selector en 1. Línea habilitada, pendiente de rearme.', fail: 'No giraste el selector LÍNEA a tiempo.', note: 'El selector habilita la celda en modo automático pero mantiene la potencia bloqueada hasta el rearme.', avoid: 'No debe arrancar ningún actuador antes del rearme manual.' },
      { id: 'rearme-seguridad', title: 'Rearme de seguridad', say: 'Pulsa el botón azul REARME para enganchar el circuito de seguridad.', act: { press: 'PB_REARME' }, expect: { all: [{ any: [{ sig: 'TORRE_SEÑAL.greenAddress', is: true }, { sig: 'TORRE_SEÑAL.greenAddress', is: true }] }, { sig: 'M1_BANDA_A', is: true }] }, within: 3, ok: '¡Circuito rearmado! Luz verde encendida y banda de entrada en marcha.', fail: 'Pulsé REARME y la línea no arrancó en verde.', note: 'El pulsador de rearme memoriza la condición de seguridad y arranca la banda de alimentación.', avoid: 'No debe ignorar la orden de rearme con la seta desenclavada.' },
      { id: 'llegada-caja-a', title: 'Llegada a sensor de banda A', say: 'Observa la banda A: el pallet debe avanzar hasta el sensor óptico y detenerse.', act: { none: true }, expect: { all: [{ sig: 'BG1_SENSOR_A', is: true }, { sig: 'M1_BANDA_A', is: false }] }, within: 6, ok: '¡Pallet en posición! La banda A se detuvo al detectar la pieza.', fail: 'La pieza pasó de largo o la banda no se detuvo.', note: 'La banda transporta el pallet hasta el detector óptico de posición y frena sin derrapar.', avoid: 'La banda no debe patinar contra la carga una vez detenida.' },
      { id: 'brazo-toma-y-gira', title: 'Toma y transferencia del brazo', say: 'El brazo debe cerrar su pinza y girar hacia el elevador.', act: { none: true }, expect: { all: [{ any: [{ sig: 'BRAZO_ROBOT.gripAddress', is: true }, { sig: 'BRAZO_ROBOT.gripAddress', is: true }] }, { any: [{ sig: 'BRAZO_ROBOT.highAddress', is: true }, { sig: 'BRAZO_ROBOT.highAddress', is: true }] }] }, within: 5, ok: '¡Brazo posicionado sobre la plataforma del elevador con pinza cerrada!', fail: 'El brazo no tomó la pieza o no alcanzó el elevador.', note: 'La pinza neumática asegura la carga y el actuador rotativo gira hacia la plataforma del elevador.', avoid: 'El brazo no debe girar sin haber afianzado la pinza.' },
      { id: 'brazo-suelta-y-retorna', title: 'Descarga y repliegue del brazo', say: 'El brazo suelta el pallet en el elevador y regresa a su posición de reposo.', act: { none: true }, expect: { all: [{ any: [{ sig: 'BRAZO_ROBOT.gripAddress', is: false }, { sig: 'BRAZO_ROBOT.gripAddress', is: false }] }, { any: [{ sig: 'BRAZO_ROBOT.lowAddress', is: true }, { sig: 'BRAZO_ROBOT.lowAddress', is: true }] }] }, within: 5, ok: '¡Pallet entregado! El brazo regresó a reposo y despejó el hueco.', fail: 'El brazo no abrió la pinza o no despejó el área.', note: 'El brazo abre la pinza en la plataforma y retorna a reposo despejando el hueco vertical.', avoid: 'No debe iniciar el retorno manteniendo la pinza sujeta.' },
      { id: 'ascenso-elevador', title: 'Elevación de carga', say: 'Con el hueco despejado, el elevador sube el pallet al piso superior.', act: { none: true }, expect: { any: [{ sig: 'M3_LIFT_SUBIR.highAddress', is: true }, { sig: 'M3_LIFT_SUBIR.highAddress', is: true }] }, within: 5, ok: '¡Plataforma en nivel superior! La carga llegó a la banda B.', fail: 'El elevador no subió o no alcanzó el fin de carrera superior.', note: 'El elevador asciende a cota alta únicamente cuando el detector confirma el brazo replegado.', avoid: 'El elevador no debe subir si el brazo invade su recorrido.' },
      { id: 'descenso-y-banda-b', title: 'Transferencia a banda B y retorno', say: 'La banda superior traslada el pallet mientras el elevador desciende a esperar.', act: { none: true }, expect: { all: [{ any: [{ sig: 'M3_LIFT_SUBIR.lowAddress', is: true }, { sig: 'M3_LIFT_SUBIR.lowAddress', is: true }] }, { sig: 'M2_BANDA_B', is: true }] }, within: 5, ok: '¡Elevador abajo listo y banda superior avanzando la carga!', fail: 'El elevador no retornó abajo o la banda superior no arrancó.', note: 'Al descargar la cota superior, el elevador baja al nivel inferior y la banda superior avanza.', avoid: 'El elevador no debe quedarse arriba bloqueando el siguiente ciclo.' },
      { id: 'almacen-primer-pallet', title: 'Almacenamiento del primer pallet', say: 'Mira el rack: el primer pallet debe quedar guardado en su casillero.', act: { none: true }, expect: { obj: 'RACK_ALMACEN', key: 'stored', op: '>=', value: 1 }, within: 6, ok: '¡Primer pallet almacenado en el rack con éxito!', fail: 'El pallet no entró al rack.', note: 'La banda de descarga introduce el pallet en el casillero correspondiente del estante.', avoid: 'El pallet no debe caerse ni atascarse en la entrada del estante.' },
      { id: 'rack-lleno-alarma', title: 'Llenado de rack y alarma', say: 'Espera a que entre el segundo pallet y se active la alarma de rack lleno.', act: { none: true }, expect: { all: [{ any: [{ sig: 'RACK_ALMACEN.fullAddress', is: true }, { sig: 'RACK_ALMACEN.fullAddress', is: true }, { obj: 'RACK_ALMACEN', key: 'full', value: true }] }, { sig: 'HZ1_ALARMA', is: true }, { any: [{ sig: 'TORRE_SEÑAL', is: true }, { sig: 'TORRE_SEÑAL', is: true }] }] }, within: 25, ok: '¡Almacén lleno! Sirena y torre roja activadas como pide la norma.', fail: 'Se llenó el rack pero no sonó la alarma ni marcó lleno.', note: 'El sensor de capacidad plena detiene la alimentación y dispara la sirena con aviso luminoso.', avoid: 'No se deben admitir más pallets una vez ocupados todos los casilleros.' },
      { id: 'paro-emergencia', title: 'Prueba de paro de emergencia', say: 'Prueba de seguridad: presiona la seta de PARO DE EMERGENCIA.', act: { press: 'ES_PARO' }, expect: { all: [{ sig: 'M1_BANDA_A', is: false }, { sig: 'M2_BANDA_B', is: false }, { any: [{ sig: 'TORRE_SEÑAL', is: true }, { sig: 'TORRE_SEÑAL', is: true }] }, { any: [{ sig: 'TORRE_SEÑAL.greenAddress', is: false }, { sig: 'TORRE_SEÑAL.greenAddress', is: false }] }] }, within: 3, ok: '¡Paro total inmediato! Luz roja activa y motores apagados.', fail: 'Apreté la emergencia y algo siguió trabajando.', note: 'Al accionar la seta roja se cortan todos los movimientos y se enciende la luz roja de peligro.', avoid: 'Ningún actuador debe continuar en marcha tras pulsar la emergencia.' },
      { id: 'rearme-tras-emergencia', title: 'Desenclave y rearme de línea', say: 'Suelta la seta y pulsa REARME. Con el rack lleno, la entrada debe seguir detenida y en rojo.', act: { all: [{ release: 'ES_PARO' }, { press: 'PB_REARME', after: 1 }] }, expect: { any: [{ all: [{ sig: 'TORRE_SEÑAL.greenAddress', is: true }, { sig: 'TORRE_SEÑAL', is: false }] }, { all: [{ sig: 'RACK_ALMACEN.fullAddress', is: true }, { sig: 'TORRE_SEÑAL', is: true }, { sig: 'M1_BANDA_A', is: false }] }] }, within: 4, ok: '¡Línea rearmada! La torre verde indica autorización; el rojo de capacidad llena se conserva si el rack ya está completo.', fail: 'No se conservó el bloqueo de capacidad llena tras liberar la seta y pulsar rearme.', note: 'Desenclavar la seta no reactiva la máquina; se requiere pulsar rearme deliberadamente.', avoid: 'La máquina nunca debe arrancar sola al desenclavar la seta.' },

      { id: 'fin-turno-cierre', title: 'Paro de línea y reposo', say: 'Gira el selector LÍNEA a 0 para silenciar la alarma y cerrar el turno.', act: { toggleOff: 'SW_LINEA' }, expect: { all: [{ sig: 'SW_LINEA', is: false }, { sig: 'HZ1_ALARMA', is: false }, { sig: 'M1_BANDA_A', is: false }, { sig: 'M2_BANDA_B', is: false }] }, within: 3, ok: '¡Línea en reposo y alarma silenciada! Prueba completada de diez.', fail: 'La alarma o las bandas siguen encendidas con el selector en 0.', note: 'Al apagar el selector general la celda queda desenergizada en reposo y la sirena se apaga.', avoid: 'La alarma sonora no debe continuar activa con la línea en cero.' },
    ],
    rules: [
      { id: 'friccion-banda-a', when: { all: [{ sig: 'BG1_SENSOR_A', is: true }, { sig: 'M1_BANDA_A', is: true }] }, for: 2.0, say: '¡La banda patina contra el pallet atorado! Vas a desgastar la cinta.', severity: 'waste', mood: 'annoyed', target: 'M1_BANDA_A' },
      { id: 'llenado-excesivo', when: { all: [{ any: [{ sig: 'RACK_ALMACEN.fullAddress', is: true }, { sig: 'RACK_ALMACEN.fullAddress', is: true }] }, { sig: 'M1_BANDA_A', is: true }] }, for: 2.0, say: '¡El rack está lleno y sigues metiendo pallets! Se van a desbordar.', severity: 'waste', mood: 'annoyed', target: 'M1_BANDA_A' },
    ],
  },

  // Variante saboteada para verificación de fallos
  variants: {
    'elevador-con-brazo-en-medio': {
      expectShout: 'opposed',
      program(L) {
        const mSegOk = L.m();
        const mAuto = L.m();
        L.coil(mSegOk, ['@ES_PARO', '@PB_REARME'], ['@ES_PARO', mSegOk]);
        L.coil(mAuto, [mSegOk, '@SW_LINEA']);
        // Sabotaje: el elevador recibe órdenes simultáneas de subir y bajar al habilitar la línea
        L.coil('@M3_LIFT_SUBIR', [mAuto]);
        L.coil('@M4_LIFT_BAJAR', [mAuto]);
      },
    },
  },
};
