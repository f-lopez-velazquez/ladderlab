/* P26 · Autolavado de túnel con tres estaciones. Programa de referencia PRIVADO. */

function programa(L, falla = '') {
  const mAuto = L.m();
  const mEnProceso = L.m();
  const mFaseJabon = L.m();
  const mJabonOk = L.m();
  const mFaseCepillo = L.m();
  const mCepilloOk = L.m();
  const mFaseEnjuague = L.m();
  const mEnjuagueOk = L.m();
  const mSecadoOk = L.m();
  const mFinCiclo = L.m();

  // Habilitación y marcha general con seguridades
  if (falla === 'sin-prioridad-paro') {
    L.coil(mAuto, ['@EMERGENCIA', '@MODO_LAVADO', '@INICIO'], ['@EMERGENCIA', '@MODO_LAVADO', mAuto]);
  } else {
    L.coil(mAuto, ['@EMERGENCIA', '@PARO', '@MODO_LAVADO', '@INICIO'], ['@EMERGENCIA', '@PARO', '@MODO_LAVADO', mAuto]);
  }

  // Detección y memoria de vehículo dentro del túnel (persiste ante parada de emergencia)
  L.coil(mEnProceso, ['@MODO_LAVADO', '@S_ENTRADA', '!' + mFinCiclo], ['@MODO_LAVADO', mEnProceso, '!' + mFinCiclo]);

  // Estación 1: Jabón activo tres segundos con banda detenida
  L.coil(mFaseJabon, [mAuto, mEnProceso, '@S_JABON', '!' + mJabonOk]);
  L.ton('T1.0', [[mAuto, mFaseJabon]], 3000);
  L.coil(mJabonOk, ['@MODO_LAVADO', 'T1.0'], ['@MODO_LAVADO', mJabonOk, '!' + mFinCiclo]);
  L.coil('@V_JABON', [mAuto, mFaseJabon, '!T1.0']);

  // Estación 2: Cepillado de cuatro segundos con cepillos girando y abajo
  const mEnAbajo = L.m();
  const mCepilloHecho = L.m();
  L.coil(mFaseCepillo, [mAuto, mEnProceso, '@S_CEPILLO', '!' + mCepilloOk]);
  L.coil(mEnAbajo, [mAuto, mFaseCepillo, '@S_CEPILLOS_ABA'], [mAuto, mFaseCepillo, mEnAbajo]);

  L.ton('T1.1', [[mAuto, mFaseCepillo, '@M_CEPILLOS', mEnAbajo]], 4000);
  L.coil(mCepilloHecho, ['@MODO_LAVADO', mFaseCepillo, 'T1.1'], ['@MODO_LAVADO', mCepilloHecho, '!' + mFinCiclo]);

  if (falla === 'cepillos-sin-auto') {
    L.coil('@M_CEPILLOS', [mAuto]);
  } else {
    L.coil('@M_CEPILLOS',
      [mAuto, mFaseCepillo, '!' + mCepilloHecho],
      [mAuto, mFaseCepillo, mCepilloHecho, '!@S_CEPILLOS_ARR']
    );
  }

  L.coil('@A_CEPILLOS', [mAuto, mFaseCepillo, '@M_CEPILLOS', '!@S_CEPILLOS_ABA', '!' + mCepilloHecho]);
  L.coil('@A_CEPILLOS_SUBIR',
    [mAuto, mFaseCepillo, mCepilloHecho, '!@S_CEPILLOS_ARR'],
    ['!@EMERGENCIA', '!@S_CEPILLOS_ARR']
  );
  L.coil(mCepilloOk, ['@MODO_LAVADO', mFaseCepillo, mCepilloHecho, '@S_CEPILLOS_ARR'], ['@MODO_LAVADO', mCepilloOk, '!' + mFinCiclo]);

  // Estación 3: Enjuague de tres segundos y secado posterior de tres segundos
  L.coil(mFaseEnjuague, [mAuto, mEnProceso, '@S_ENJUAGUE', '!' + mSecadoOk]);
  L.ton('T1.2', [[mAuto, mFaseEnjuague, '!' + mEnjuagueOk]], 3000);
  L.coil('@V_ENJUAGUE', [mAuto, mFaseEnjuague, '!' + mEnjuagueOk, '!T1.2']);
  L.coil(mEnjuagueOk, ['@MODO_LAVADO', mFaseEnjuague, 'T1.2'], ['@MODO_LAVADO', mEnjuagueOk, '!' + mFinCiclo]);

  L.ton('T1.3', [[mAuto, mFaseEnjuague, mEnjuagueOk]], 3000);
  L.coil('@M_SECADOR', [mAuto, mFaseEnjuague, mEnjuagueOk, '!T1.3']);
  L.coil(mSecadoOk, ['@MODO_LAVADO', mFaseEnjuague, 'T1.3'], ['@MODO_LAVADO', mSecadoOk, '!' + mFinCiclo]);

  // Fin de ciclo al despejar la estación de salida
  L.ton('T1.4', [[mAuto, mSecadoOk, '!@S_ENJUAGUE']], 1500);
  L.coil(mFinCiclo, [mAuto, 'T1.4']);

  // Motor de banda: avanza excepto durante la detención en cada tratamiento
  L.coil('@TUNEL', [mAuto, '!' + mFaseJabon, '!' + mFaseCepillo, '!' + mFaseEnjuague]);

  // Semáforo de entrada al túnel
  L.coil('@SEMAFORO_VERDE', [mAuto, '!' + mEnProceso]);
  L.coil('@SEMAFORO_ROJO', ['!' + mAuto], [mEnProceso]);
}

module.exports = {
  id: 26,
  title: 'Túnel de autolavado con tres estaciones',
  level: 'Maestría',
  time: 150,
  scenario: 'En una estación de servicio con túnel de autolavado continuo, cada vehículo avanza por una banda y recibe jabón, cepillado neumático y secado antes de salir a la bahía de entrega.',
  objective: 'Coordina el avance por estaciones de jabón, cepillos y secado con semáforo de entrada y repliegue seguro ante emergencias.',
  goals: [
    'Al pulsar INICIO con el selector de modo activo, la línea se habilita y el semáforo da luz verde si el túnel está vacío.',
    'Cada auto que ingresa pone el semáforo en rojo y avanza por la banda hasta la estación de jabón, donde se detiene 3 segundos.',
    'En la segunda estación la banda frena, los cepillos comienzan a girar, bajan sobre el auto 4 segundos y suben antes de reanudar.',
    'En la tercera estación el auto se detiene para 3 segundos de enjuague seguidos de 3 segundos de secador soplador.',
    'Al salir el auto del túnel, la banda se detiene, el semáforo vuelve a verde y la línea queda lista para el siguiente vehículo.',
    'El paro de emergencia detiene de inmediato bandas, bombas y secador, y repliega los cepillos hacia arriba.',
  ],
  concepts: ['Secuencia temporizada por estaciones', 'Enclavamiento de seguridad cinemática', 'Control de acceso por semáforo', 'Gestión de parada de emergencia'],
  roles: {
    INICIO: 'Pulsador verde de marcha para habilitar y arrancar el ciclo de lavado.',
    PARO: 'Pulsador rojo normalmente cerrado para detener la línea de lavado.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte total inmediato.',
    MODO_LAVADO: 'Selector de dos posiciones para autorizar el modo automático del túnel.',
    S_ENTRADA: 'Sensor óptico de presencia que detecta la llegada de un auto al túnel.',
    S_JABON: 'Sensor de estación de jabón para posicionar el auto bajo los rociadores.',
    S_CEPILLO: 'Sensor de estación de cepillos para centrar el auto bajo el rodillo.',
    S_ENJUAGUE: 'Sensor de estación de enjuague y secado para el tratamiento final.',
    S_CEPILLOS_ARR: 'Final de carrera inductivo que confirma los cepillos en posición alta.',
    S_CEPILLOS_ABA: 'Final de carrera inductivo que confirma los cepillos sobre la carrocería.',
    TUNEL: 'Contactor del motor trifásico de la banda transportadora del túnel.',
    V_JABON: 'Electroválvula de solenoide para dosificar el baño de espuma activa.',
    M_CEPILLOS: 'Contactor del motor rotativo que hace girar los cepillos de lavado.',
    A_CEPILLOS: 'Válvula neumática para bajar el conjunto de cepillos sobre el vehículo.',
    A_CEPILLOS_SUBIR: 'Válvula neumática para subir y replegar los cepillos a la posición alta.',
    V_ENJUAGUE: 'Electroválvula de agua limpia a presión para retirar restos de espuma.',
    M_SECADOR: 'Contactor del turboventilador de secado por aire a alta velocidad.',
    SEMAFORO_ROJO: 'Indicador rojo del semáforo: túnel ocupado o línea deshabilitada.',
    SEMAFORO_VERDE: 'Indicador verde del semáforo: túnel libre y listo para admitir auto.',
  },
  hints: [
    'Identifica cada estación a lo largo de la banda y qué condiciones exige: la banda debe detenerse en cada sensor mientras el actuador correspondiente realiza su tratamiento por tiempo.',
    'Estructura la marcha con memorias para registrar qué estación ya atendió al auto actual, de modo que al terminar avance hacia la siguiente sin repetir el proceso.',
    'Verifica las condiciones de seguridad: el semáforo debe permanecer en rojo mientras haya un auto dentro, los cepillos sólo giran sobre el auto y la emergencia debe replegarlos de inmediato.',
  ],
  trouble: [
    'El auto se pasa de largo en una estación: revisa si el sensor de esa estación está deteniendo la banda transportadora mientras corre el temporizador.',
    'Los cepillos bajan sin girar o giran sin auto: comprueba el enclavamiento entre el sensor de presencia y la orden de giro antes del descenso.',
    'El semáforo se pone verde antes de tiempo: la señal de ocupación del túnel debe mantenerse activa hasta que el auto salga por completo de la última estación.',
  ],
  questions: [
    '¿Por qué los cepillos deben empezar a girar antes de bajar sobre la carrocería y no después de tocarla?',
    '¿Qué riesgo representaría para los vehículos que el semáforo diera paso en verde mientras la estación de jabón está ocupada?',
    '¿Por qué en una parada de emergencia el actuador de los cepillos debe retornar a la cota alta en lugar de quedarse abajo?',
  ],
  startState: 'Túnel detenido, semáforo en rojo, cepillos arriba y estaciones en reposo.',
  endState: 'Auto lavado y secado en la salida, banda detenida, cepillos arriba y semáforo en verde listo.',

  scene(S) {
    S.note('TÚNEL DE AUTOLAVADO AUTOMÁTICO', 40, 20, 680);
    S.note('PANELES DE CONTROL Y SEÑALIZACIÓN', 760, 20, 600);

    // Mandos de cabina y protecciones
    S.switch('MODO_LAVADO', '%I0.3', 780, 70);
    S.button('INICIO', '%I0.0', 880, 70);
    S.nc('PARO', '%I0.1', 980, 70);
    S.estop('EMERGENCIA', '%I0.2', 1080, 70);

    // Semáforo de acceso
    S.add('traffic', 'SEMAFORO', '%Q0.7', 1200, 40, { greenAddress: '%Q1.0' });
    S.sym('%Q0.7', 'SEMAFORO_ROJO');
    S.sym('%Q1.0', 'SEMAFORO_VERDE');

    // Banda del túnel con rampa de salida acoplada
    const tunel = S.add('conveyor', 'TUNEL', '%Q0.0', 80, 560, { width: 1040, height: 110, speed: 100, loop: false });
    const rampa = S.add('chute', 'RAMPA_SALIDA', '', 0, 0, { width: 140, height: 120 });
    S.dock(tunel, 'out', rampa, 'in');

    // Alimentador de vehículos sobre la banda
    const autos = S.add('dispenser', 'AUTOS', '', 0, 0, { dispenseLimit: 5, dispenseInterval: 7, dispenseColorMode: 'carton' });
    S.mount(autos, tunel, 50);

    // Sensores de posición montados en la banda
    const sEntrada = S.add('sensor', 'S_ENTRADA', '%I0.4', 0, 0);
    S.mount(sEntrada, tunel, 140);

    const sJabon = S.add('sensor', 'S_JABON', '%I0.5', 0, 0);
    S.mount(sJabon, tunel, 380);

    const sCepillo = S.add('sensor', 'S_CEPILLO', '%I0.6', 0, 0);
    S.mount(sCepillo, tunel, 620);

    const sEnjuague = S.add('sensor', 'S_ENJUAGUE', '%I0.7', 0, 0);
    S.mount(sEnjuague, tunel, 860);

    // Estación 1: Válvula de jabón
    S.add('valve', 'V_JABON', '%Q0.1', 380, 420);

    // Estación 2: Motor de cepillos y cilindro de elevación
    S.add('motor', 'M_CEPILLOS', '%Q0.2', 590, 420);
    S.add('cylinder', 'A_CEPILLOS', '%Q0.3', 690, 300, { reverseAddress: '%Q0.4', lowAddress: '%I1.0', highAddress: '%I1.1', travel: 1.0 });
    S.sym('%Q0.4', 'A_CEPILLOS_SUBIR');
    S.sym('%I1.0', 'S_CEPILLOS_ARR');
    S.sym('%I1.1', 'S_CEPILLOS_ABA');

    // Estación 3: Válvula de enjuague y motor secador
    S.add('valve', 'V_ENJUAGUE', '%Q0.5', 830, 420);
    S.add('motor', 'M_SECADOR', '%Q0.6', 910, 420);
  },

  reference(L) {
    programa(L);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar el túnel de autolavado completo: jabón, cepillos y secado. Sigue mis órdenes.',
    ready: 'Cuando tengas el tablero listo, pulsa SIMULAR y arrancamos la inspección.',
    steps: [
      { id: 'habilitar-modo', title: 'Habilitar selector de modo', say: 'Gira el selector MODO_LAVADO a la posición 1.', act: { toggle: 'MODO_LAVADO' }, expect: { sig: 'MODO_LAVADO', is: true }, within: 3, ok: 'Modo automático seleccionado. La línea queda lista para arranque.', fail: 'No giraste el selector a tiempo.', note: 'El selector autoriza la maniobra automática pero no arranca la línea sin orden.', avoid: 'No debe arrancar ningún motor antes de pulsar inicio.' },
      { id: 'prioridad-paro', title: 'Prueba de prioridad de paro', say: 'Prueba difícil: mantén presionado PARO y pulsa INICIO. Nada debe arrancar.', act: { all: [{ hold: 'PARO', s: 3 }, { press: 'INICIO', after: 1 }] }, expect: { all: [{ sig: 'TUNEL', is: false }, { sig: 'SEMAFORO.greenAddress', is: false }] }, within: 2, ok: '¡El paro mandó! Con PARO apretado nadie arranca.', fail: '¡Arrancó con el botón de paro presionado! Falla grave de seguridad.', note: 'La orden de paro siempre tiene prioridad absoluta sobre cualquier arranque.', avoid: 'No debe energizarse ningún actuador con el paro presionado.' },
      { id: 'arranque-linea', title: 'Arranque de la línea', say: 'Suelta el paro y pulsa INICIO para arrancar la línea de lavado.', act: { press: 'INICIO' }, expect: { all: [{ sig: 'TUNEL', is: true }, { any: [{ all: [{ sig: 'SEMAFORO.greenAddress', is: true }, { sig: 'SEMAFORO', is: false }] }, { all: [{ sig: 'S_ENTRADA', is: true }, { sig: 'SEMAFORO', is: true }] }] }] }, within: 3, ok: '¡Línea en marcha! Verde si está libre; rojo si el auto ya ocupa la entrada.', fail: 'Pulsé INICIO y la banda no arrancó o el semáforo no dio verde.', note: 'Con el túnel vacío y la seguridad lista, el semáforo verde autoriza el paso.', avoid: 'No debe mostrar semáforo rojo si el túnel está vacío y listo.' },
      { id: 'auto-en-entrada', title: 'Detección de auto y semáforo rojo', say: 'Mira la entrada: al llegar el auto el semáforo debe cambiar a rojo.', act: { none: true }, expect: { all: [{ sig: 'SEMAFORO', is: true }, { sig: 'SEMAFORO.greenAddress', is: false }] }, within: 5, ok: '¡Semáforo en rojo! Nadie más entra mientras haya un auto dentro.', fail: 'El auto entró y el semáforo no cambió a rojo.', note: 'El sensor de entrada activa la memoria de auto en proceso y cierra el paso.', avoid: 'El semáforo no debe permitir paso con un auto dentro del túnel.' },
      { id: 'llegada-jabon', title: 'Llegada a estación de jabón', say: 'Observa el auto: debe frenar en el sensor de jabón y abrir la válvula.', act: { none: true }, expect: { all: [{ sig: 'S_JABON', is: true }, { sig: 'TUNEL', is: false }, { sig: 'V_JABON', is: true }] }, within: 5, ok: '¡Auto centrado! Banda detenida y baño de jabón activo.', fail: 'El auto no frenó bajo el jabón o la válvula no abrió.', note: 'La banda se detiene para aplicar el químico sobre el auto inmóvil.', avoid: 'La válvula no debe abrir con la banda en movimiento.' },
      { id: 'fin-jabon-y-avance', title: 'Fin de enjabonado y avance', say: 'Espera tres segundos: el jabón debe cerrar y la banda reanudar la marcha.', act: { none: true }, expect: { all: [{ sig: 'V_JABON', is: false }, { sig: 'TUNEL', is: true }] }, within: 5, ok: 'Jabón cerrado tras tres segundos y auto avanzando hacia los cepillos.', fail: 'El jabón no cerró o la banda no volvió a avanzar.', note: 'La espera de jabón concluye y reactiva el transporte del vehículo.', avoid: 'No debe mantener la válvula abierta más del tiempo estipulado.' },
      { id: 'estacion-cepillos', title: 'Llegada y bajada de cepillos', say: 'El auto frena en los cepillos: deben girar y bajar sobre el vehículo.', act: { none: true }, expect: { all: [{ sig: 'S_CEPILLO', is: true }, { sig: 'TUNEL', is: false }, { sig: 'M_CEPILLOS', is: true }, { sig: 'A_CEPILLOS.highAddress', is: true }] }, within: 6, ok: '¡Banda quieta! Cepillos girando y abajo sobre el vehículo.', fail: 'Los cepillos no bajaron, no giran o la banda no paró.', note: 'Los cepillos giran y el cilindro neumático los posiciona sobre el auto.', avoid: 'Los cepillos jamás deben bajar sin estar girando.' },
      { id: 'emergencia-cepillos', title: 'Paro de emergencia en lavado', say: '¡Emergencia! Aprieta la seta de PARO DE EMERGENCIA en pleno tallado.', act: { press: 'EMERGENCIA' }, expect: { all: [{ sig: 'M_CEPILLOS', is: false }, { sig: 'TUNEL', is: false }, { sig: 'A_CEPILLOS.lowAddress', is: true }] }, within: 3, ok: '¡Paro total inmediato! Motores apagados y cepillos replegados arriba.', fail: 'Apreté emergencia y los cepillos no subieron o no apagó.', note: 'La emergencia corta la potencia y manda el cilindro a cota alta por seguridad.', avoid: 'Ningún motor debe seguir prendido y los cepillos no deben quedar abajo.' },
      { id: 'sin-rearranque-emergencia', title: 'Sin rearranque al desenclavar', say: 'Suelta la seta de emergencia. No toques nada más: no debe arrancar solo.', act: { release: 'EMERGENCIA' }, expect: { all: [{ sig: 'M_CEPILLOS', is: false }, { sig: 'TUNEL', is: false }] }, within: 3, ok: 'Línea quieta. Desenclavar la seta no reactiva nada por sí solo.', fail: '¡La máquina arrancó sola al soltar la seta! Peligro de accidente.', note: 'Tras liberar una emergencia es obligatorio un rearme manual voluntario.', avoid: 'No debe producirse ningún movimiento sin pulsar inicio.' },
      { id: 'rearme-y-reanudacion', title: 'Reanudación del lavado', say: 'Pulsa INICIO para reanudar el ciclo de lavado donde se interrumpió.', act: { press: 'INICIO' }, expect: { all: [{ sig: 'M_CEPILLOS', is: true }, { sig: 'A_CEPILLOS.highAddress', is: true }] }, within: 4, ok: '¡Ciclo reanudado! Cepillos girando abajo para completar el lavado.', fail: 'Pulsé INICIO y no reanudó el lavado de los cepillos.', note: 'Al reanudar con el auto en la estación se completa el tiempo de tallado.', avoid: 'No debe avanzar la banda sin haber completado los cepillos.' },
      { id: 'fin-cepillos', title: 'Cepillos arriba y avance', say: 'Espera a que termine el lavado: los cepillos deben subir y la banda avanzar.', act: { none: true }, expect: { all: [{ sig: 'A_CEPILLOS.lowAddress', is: true }, { sig: 'M_CEPILLOS', is: false }, { sig: 'TUNEL', is: true }] }, within: 14, ok: 'Cepillos arriba, motor apagado y auto rumbo a enjuague.', fail: 'Los cepillos no subieron o la banda no arrancó.', note: 'Al terminar el tiempo de cepillado, el cilindro sube y la banda avanza.', avoid: 'La banda no debe arrancar con los cepillos todavía abajo.' },
      { id: 'estacion-enjuague', title: 'Llegada y enjuague', say: 'El auto llega a la tercera estación: debe frenar y abrir el enjuague.', act: { none: true }, expect: { all: [{ sig: 'S_ENJUAGUE', is: true }, { sig: 'TUNEL', is: false }, { sig: 'V_ENJUAGUE', is: true }] }, within: 5, ok: '¡Frenó en la estación! Válvula de enjuague abierta retirando jabón.', fail: 'No frenó en enjuague o la válvula no abrió.', note: 'La tercera estación inicia deteniendo la banda y aplicando el enjuague.', avoid: 'No debe activar el secador al mismo tiempo que el agua.' },
      { id: 'secado', title: 'Paso a secado con soplador', say: 'A los tres segundos cierra el enjuague y arranca el motor del secador.', act: { none: true }, expect: { all: [{ sig: 'V_ENJUAGUE', is: false }, { sig: 'M_SECADOR', is: true }] }, within: 5, ok: 'Enjuague cerrado y turbina de secado soplando aire a toda potencia.', fail: 'No apagó el agua o el secador no arrancó a tiempo.', note: 'Al concluir el tiempo de agua, la válvula cierra y entra el soplador.', avoid: 'No debe mezclar el agua con el secador.' },
      { id: 'salida-y-semaforo-verde', title: 'Salida del túnel y semáforo verde', say: 'Termina el secador y el auto sale del túnel: el semáforo debe volver a verde.', act: { none: true }, expect: { all: [{ sig: 'M_SECADOR', is: false }, { sig: 'SEMAFORO.greenAddress', is: true }, { sig: 'SEMAFORO', is: false }] }, within: 8, ok: '¡Auto limpio y entregado! Semáforo en verde listo para el siguiente.', fail: 'El auto salió pero el semáforo no volvió a verde.', note: 'Al quedar el túnel completamente despejado, el semáforo autoriza otro coche.', avoid: 'No debe mantener la luz roja con el túnel vacío.' },
      { id: 'cierre-linea', title: 'Fin de turno y reposo seguro', say: 'Gira el selector MODO_LAVADO a 0 para cerrar el turno y apagar la línea.', act: { toggleOff: 'MODO_LAVADO' }, expect: { all: [{ sig: 'MODO_LAVADO', is: false }, { sig: 'TUNEL', is: false }, { sig: 'SEMAFORO.greenAddress', is: false }] }, within: 3, ok: '¡Turno concluido! Túnel en reposo seguro. ¡Prueba superada de diez!', fail: 'La línea o el semáforo siguen activos con el selector en 0.', note: 'Al deshabilitar el modo de lavado la instalación queda en reposo total.', avoid: 'No debe quedar ningún actuador encendido al apagar el selector.' },
    ],
    rules: [
      { id: 'cepillos-en-vacio', when: { all: [{ sig: 'M_CEPILLOS', is: true }, { sig: 'S_CEPILLO', is: false }] }, for: 1.0, say: '¡Los cepillos están girando en el aire sin auto! Vas a desgastar las cerdas a lo tonto.', severity: 'waste', mood: 'annoyed', target: 'M_CEPILLOS' },
      { id: 'cepillos-sin-girar', when: { all: [{ sig: 'A_CEPILLOS.highAddress', is: true }, { sig: 'M_CEPILLOS', is: false }] }, for: 0.5, say: '¡Bajaste los cepillos sobre el auto sin hacerlos girar! Vas a tallar la carrocería.', severity: 'danger', mood: 'angry', target: 'A_CEPILLOS' },
      { id: 'jabon-sin-auto', when: { all: [{ sig: 'V_JABON', is: true }, { sig: 'S_JABON', is: false }] }, for: 0.8, say: '¡Estás tirando jabón al piso sin ningún coche abajo! Qué desperdicio de producto.', severity: 'waste', mood: 'annoyed', target: 'V_JABON' },
    ],
  },

  variants: {
    'cepillos-sin-auto': { expectShout: 'cepillos-en-vacio', program: (L) => programa(L, 'cepillos-sin-auto') },
    'sin-prioridad-paro': { expectFail: true, program: (L) => programa(L, 'sin-prioridad-paro') },
  },
};
