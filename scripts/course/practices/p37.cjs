/* P37 · Fusión de dos líneas con alternancia. Programa de referencia PRIVADO. */
module.exports = {
  id: 37,
  title: 'Fusión de dos líneas con alternancia',
  level: 'Maestría',
  time: 150,
  scenario: 'Dos líneas de producción desembocan en una banda de salida compartida. Para evitar atascos en el entronque, las cajas deben fusionarse con alternancia estricta y dar prioridad de paso si una línea se queda sin producto.',
  objective: 'Coordina la alternancia entre ambas líneas con memoria de turno, paso libre si una línea se vacía y conteo en la banda de salida.',
  goals: [
    'Las cajas de la línea A y de la línea B avanzan hasta sus respectivos topes y se detienen frente a los sensores.',
    'Se libera una caja de la línea A y la siguiente de la línea B de forma estrictamente alternada sin atorarse.',
    'Ninguna línea libera una nueva caja hasta que la anterior haya terminado de cruzar el sensor de salida.',
    'Si una línea no tiene cajas listas durante cinco segundos, la otra línea libera sus cajas sin esperar turno.',
    'La banda de salida avanza únicamente cuando traslada cajas y el marcador registra cada pieza que egresa.',
    'La seta de paro de emergencia detiene de inmediato todos los motores y topes activando la señal de alarma.',
  ],
  concepts: [
    'Alternancia con memoria',
    'Fusión de líneas de transporte',
    'Prioridad por tiempo de espera',
    'Enclavamiento de seguridad',
  ],
  roles: {
    LINEA: 'Selector de dos posiciones para encender o apagar la línea de producción.',
    PARO: 'Pulsador de paro normalmente cerrado para detener la línea de transporte.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte inmediato de potencia.',
    S_A: 'Sensor fotoeléctrico que detecta caja lista frente al tope de la línea A.',
    S_B: 'Sensor fotoeléctrico que detecta caja lista frente al tope de la línea B.',
    S_SALIDA: 'Sensor fotoeléctrico que detecta el cruce de caja en la banda de salida.',
    BANDA_A: 'Contactor del motor de la banda transportadora de la línea A.',
    BANDA_B: 'Contactor del motor de la banda transportadora de la línea B.',
    BANDA_SALIDA: 'Contactor del motor de la banda transportadora común de salida.',
    TOPE_A: 'Electroválvula del cilindro retenedor A: abajo libera la caja hacia salida.',
    TOPE_B: 'Electroválvula del cilindro retenedor B: abajo libera la caja hacia salida.',
    TURNO_A: 'Piloto luminoso que indica turno de paso concedido a la línea A.',
    TURNO_B: 'Piloto luminoso que indica turno de paso concedido a la línea B.',
    TORRE: 'Módulo luminoso rojo de la torre: señaliza paro o condición de falla.',
    TORRE_VERDE: 'Módulo luminoso verde de la torre: indica funcionamiento automático normal.',
    TORRE_AMBAR: 'Módulo luminoso ámbar de la torre: advierte línea en espera de material.',
    TORRE_SIRENA: 'Sirena acústica de la torre: emite alarma ante paro de emergencia.',
    CONTADOR: 'Pantalla digital que muestra el número total de cajas evacuadas.',
  },
  hints: [
    'Analiza qué condiciones determinan el turno de cada línea: tras evacuar una caja por la salida, la memoria debe transferir la autorización a la línea compañera.',
    'Estructura un tiempo de espera para detectar la ausencia de producto en la línea con turno; al vencer el tiempo, autoriza a la otra línea a avanzar sin trabar el flujo.',
    'Comprueba que las dos electroválvulas de los topes jamás abran a la vez y que la banda de salida corte su marcha una vez despejada la zona de fusión.',
  ],
  trouble: [
    'Dos cajas chocan en el entronque: revisa el enclavamiento entre los topes y la condición de salida despejada antes de autorizar la siguiente pieza.',
    'La línea se detiene si falta una caja: verifica que el tiempo de espera de cinco segundos libere la línea activa cuando la otra no tenga carga.',
    'La banda de salida gira en vacío sin producto: condiciona su marcha a la presencia efectiva de una caja en tránsito hacia la descarga.',
  ],
  questions: [
    '¿Por qué en una convergencia de transporte es indispensable confirmar que la pieza anterior libró el sensor antes de liberar la siguiente?',
    '¿Qué pérdidas de productividad ocasionaría en planta detener toda la línea de salida si una de las dos líneas de alimentación se queda sin material?',
    '¿Cuál es la función del enclavamiento mutuo entre las electroválvulas de los topes neumáticos en la zona de fusión?',
  ],
  startState: 'Línea apagada, bandas detenidas, topes arriba y seta de emergencia liberada.',
  endState: 'Línea en reposo tras procesar cajas con alternancia y prioridad por vacío.',

  scene(S) {
    S.note('PANELES DE CONTROL Y SEÑALIZACIÓN', 40, 20, 780);
    S.note('LÍNEAS DE ALIMENTACIÓN Y FUSIÓN', 40, 230, 480);
    S.note('EVACUACIÓN Y CONTROL DE SALIDA', 540, 230, 680);

    // Mandos de cabina y seguridad
    S.switch('LINEA', '%I0.0', 50, 70);
    S.nc('PARO', '%I0.1', 150, 70);
    S.estop('EMERGENCIA', '%I0.2', 250, 70);

    // Indicación luminosa y acústica
    S.lamp('TURNO_A', '%Q0.5', 370, 75, '#1e88e5');
    S.lamp('TURNO_B', '%Q0.6', 470, 75, '#43a047');
    S.add('tower', 'TORRE', '%Q0.7', 580, 40, { amberAddress: '%Q1.1', greenAddress: '%Q1.0', soundAddress: '%Q1.2' });
    S.sym('%Q1.0', 'TORRE_VERDE');
    S.sym('%Q1.1', 'TORRE_AMBAR');
    S.sym('%Q1.2', 'TORRE_SIRENA');
    S.add('score_display', 'CONTADOR', 'C0', 700, 50, { width: 140, height: 90 });

    // Banda común de salida y rampa de evacuación
    const bandaSalida = S.add('conveyor', 'BANDA_SALIDA', '%Q0.2', 520, 430, { width: 500, height: 90, speed: 110, loop: false });
    const sSalida = S.add('sensor', 'S_SALIDA', '%I0.5', 0, 0);
    S.mount(sSalida, bandaSalida, 180);
    const rampa = S.add('chute', 'RAMPA_SALIDA', '', 0, 0, { width: 110, height: 100 });
    S.dock(bandaSalida, 'out', rampa, 'in');

    // Línea A superior
    const bandaA = S.add('conveyor', 'BANDA_A', '%Q0.0', 50, 415, { width: 450, height: 80, speed: 110, loop: false });
    bandaA.destinationId = bandaSalida.id;
    const dispA = S.add('dispenser', 'LINEA_A', '', 0, 0, { dispenseLimit: 6, dispenseInterval: 2.0, dispenseColorMode: 'carton' });
    S.mount(dispA, bandaA, 60);
    const sA = S.add('sensor', 'S_A', '%I0.3', 0, 0);
    S.mount(sA, bandaA, 380);
    S.add('cylinder', 'TOPE_A', '%Q0.3', 380, 320, { width: 120, height: 70, travel: 1.0 });

    // Línea B inferior
    const bandaB = S.add('conveyor', 'BANDA_B', '%Q0.1', 50, 505, { width: 450, height: 80, speed: 110, loop: false });
    bandaB.destinationId = bandaSalida.id;
    const dispB = S.add('dispenser', 'LINEA_B', '', 0, 0, { dispenseLimit: 6, dispenseInterval: 3.6, dispenseColorMode: 'carton' });
    S.mount(dispB, bandaB, 60);
    const sB = S.add('sensor', 'S_B', '%I0.4', 0, 0);
    S.mount(sB, bandaB, 380);
    S.add('cylinder', 'TOPE_B', '%Q0.4', 380, 600, { width: 120, height: 70, travel: 1.0 });
  },

  reference(L) {
    const mRun = L.m();
    const mTurnoB = L.m();
    const mTrigA = L.m();
    const mTrigB = L.m();
    const mLiberaA = L.m();
    const mLiberaB = L.m();
    const mSalidaOcupada = L.m();
    const mCajaEnCamino = L.m();
    const mOrigenA = L.m();
    const mOrigenB = L.m();
    const mBloqueo = L.m();
    const mReset = L.m();

    // Habilitación general de la línea
    L.coil(mRun, ['@LINEA', '@PARO', '@EMERGENCIA']);

    // Alternancia de turno al registrar el cruce por la salida
    L.set(mTurnoB, [mRun, mOrigenA, '@S_SALIDA']);
    L.reset(mTurnoB, [mRun, mOrigenB, '@S_SALIDA'], ['!@LINEA']);

    // Registro de línea que originó la caja en tránsito
    L.coil(mOrigenA, [mRun, 'T1.0'], [mRun, mOrigenA, '!@S_SALIDA', '!' + mTurnoB]);
    L.coil(mOrigenB, [mRun, 'T1.1'], [mRun, mOrigenB, '!@S_SALIDA', mTurnoB]);

    // Zona de salida ocupada desde la liberación hasta despejar el detector
    L.coil(mCajaEnCamino, [mRun, 'T1.0'], [mRun, 'T1.1'], [mRun, mCajaEnCamino, '!@S_SALIDA']);
    L.coil(mSalidaOcupada, [mCajaEnCamino], ['@S_SALIDA']);

    // Bloqueo mutuo durante maniobras de transferencia
    L.coil(mBloqueo, ['@TOPE_A'], ['@TOPE_B'], [mSalidaOcupada]);

    // Tiempos de espera por línea vacía (5 segundos)
    L.ton('T1.2', [[mRun, mTurnoB, '!@S_B', '!' + mSalidaOcupada]], 5000);
    L.ton('T1.3', [[mRun, '!' + mTurnoB, '!@S_A', '!' + mSalidaOcupada]], 5000);

    // Condiciones de disparo para liberación de cada línea (espera que ambas estén listas o venza el tiempo)
    L.coil(mTrigA,
      [mRun, '@S_A', '@S_B', '!' + mTurnoB, '!' + mBloqueo, '!T1.4'],
      [mRun, '@S_A', 'T1.2', '!' + mBloqueo, '!T1.4']
    );
    L.coil(mTrigB,
      [mRun, '@S_B', '@S_A', mTurnoB, '!' + mBloqueo, '!T1.4'],
      [mRun, '@S_B', 'T1.3', '!' + mBloqueo, '!T1.4']
    );

    // Apertura temporizada de los topes neumáticos
    L.tp('T1.0', [[mTrigA]], 1200);
    L.coil('@TOPE_A', [mRun, 'T1.0', '!' + '@TOPE_B']);

    L.tp('T1.1', [[mTrigB]], 1200);
    L.coil('@TOPE_B', [mRun, 'T1.1', '!' + '@TOPE_A']);

    // Bandas de alimentación: avanzan carga nueva o entregan al abrir el tope
    L.coil('@BANDA_A', [mRun, '!@S_A'], [mRun, mOrigenA]);
    L.coil('@BANDA_B', [mRun, '!@S_B'], [mRun, mOrigenB]);

    // Banda de salida: funciona únicamente al transferir o evacuar cajas y corta al instante en emergencia
    L.tof('T1.4', [[mRun, mOrigenA], [mRun, mOrigenB], [mRun, '@S_SALIDA']], 2500);
    L.coil('@BANDA_SALIDA', ['@EMERGENCIA', 'T1.4']);


    // Pilotos de turno activo
    L.coil('@TURNO_A', [mRun, '!' + mTurnoB]);
    L.coil('@TURNO_B', [mRun, mTurnoB]);

    // Conteo de cajas egresadas
    L.coil(mReset, ['!@LINEA']);
    L.ctu('C0', [['@S_SALIDA']], 12, mReset);

    // Señalización de torre
    L.coil('@TORRE_VERDE', [mRun]);
    L.coil('@TORRE', ['!' + mRun]);
    L.coil('@TORRE_AMBAR', [mRun, '!@S_A', '!@S_B'], [mRun, 'T1.2'], [mRun, 'T1.3']);
    L.coil('@TORRE_SIRENA', ['!@EMERGENCIA']);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar la fusión de cajas de las dos líneas de empaque en la banda de salida común. Tú sólo sigue mis indicaciones.',
    ready: 'Pon los mandos en su posición inicial y pulsa SIMULAR para iniciar la inspección de la línea.',
    steps: [
      {
        id: 'arranque',
        title: 'Habilitar selector de línea',
        say: 'Gira el selector LÍNEA a la posición 1 para arrancar la celda.',
        act: { toggle: 'LINEA' },
        expect: { all: [{ sig: 'LINEA', is: true }, { sig: 'BANDA_A', is: true }, { sig: 'BANDA_B', is: true }, { sig: 'TORRE.greenAddress', is: true }] },
        within: 3,
        ok: '¡Línea en marcha! Las bandas de alimentación comenzaron a mover cajas.',
        fail: 'Giré el selector LÍNEA pero los motores no arrancaron.',
        note: 'El selector de mando energiza el circuito automático y pone en marcha las dos bandas de entrada.',
        avoid: 'Las bandas no deben permanecer detenidas con el selector en 1.',
      },
      {
        id: 'llegada-cajas',
        title: 'Llegada de cajas a los topes',
        say: 'Observa las dos bandas: las primeras cajas deben llegar a los sensores S_A y S_B y detenerse en los topes.',
        act: { none: true },
        expect: { all: [{ sig: 'S_A', is: true }, { sig: 'S_B', is: true }] },
        within: 12,
        ok: '¡Cajas en posición! Ambos sensores detectaron paquete listo en su tope.',
        fail: 'Las cajas no llegaron a los topes o los sensores no las detectaron.',
        note: 'Los alimentadores dosifican paquetes y las bandas los trasladan hasta los detectores de retención.',
        avoid: 'Las cajas no deben salirse de la banda ni pasar de largo el sensor.',
      },
      {
        id: 'libera-linea-a',
        title: 'Liberación de caja en línea A',
        say: 'Es el turno de la línea A: el tope A debe bajar y entregar la primera caja a la salida.',
        act: { none: true },
        expect: { all: [{ sig: 'TOPE_A', is: true }, { sig: 'TURNO_A', is: true }, { sig: 'TOPE_B', is: false }] },
        within: 4,
        ok: '¡Tope A liberado! La caja pasa limpiamente hacia la banda de salida.',
        fail: 'El tope A no bajó o la línea A no liberó su caja en su turno.',
        note: 'Al tener turno prioritario la línea A, su cilindro desciende para permitir el paso de la pieza hacia el entronque.',
        avoid: 'El tope B nunca debe abrir al mismo tiempo que el tope A.',
      },
      {
        id: 'cruce-salida-a',
        title: 'Paso por sensor de salida',
        say: 'Mira la banda de salida: la caja de A avanza, cruza S_SALIDA y el tope A vuelve a subir.',
        act: { none: true },
        expect: { all: [{ sig: 'S_SALIDA', is: true }, { sig: 'TOPE_A', is: false }] },
        within: 6,
        ok: '¡Primera caja registrada! El sensor de salida confirmó el cruce y el tope A volvió a subir.',
        fail: 'La caja de A no cruzó el sensor o el tope A se quedó abierto.',
        note: 'La banda de salida transporta la pieza sobre el detector óptico, registrando el paso antes de autorizar el siguiente turno.',
        avoid: 'La siguiente línea no debe soltar su pieza antes de que esta caja libre el sensor.',
      },
      {
        id: 'libera-linea-b',
        title: 'Alternancia hacia línea B',
        say: 'Ahora le toca a la línea B: el piloto de turno B enciende y su tope libera la caja.',
        act: { none: true },
        expect: { all: [{ sig: 'TOPE_B', is: true }, { sig: 'TURNO_B', is: true }, { sig: 'TOPE_A', is: false }] },
        within: 5,
        ok: '¡Turno alternado con éxito! El tope B abrió y el tope A se mantuvo cerrado.',
        fail: 'La línea B no tomó su turno o el tope B no liberó la caja.',
        note: 'El control respeta la alternancia estricta pasando el turno a la línea compañera en cuanto la salida queda despejada.',
        avoid: 'No se debe volver a soltar otra caja de A de manera consecutiva habiendo caja en B.',
      },
      {
        id: 'cruce-salida-b',
        title: 'Registro de caja B en salida',
        say: 'La caja B avanza por la salida, cruza el sensor y el tope B regresa a retención.',
        act: { none: true },
        expect: { all: [{ sig: 'S_SALIDA', is: true }, { sig: 'TOPE_B', is: false }] },
        within: 6,
        ok: '¡Segunda caja contabilizada! La alternancia funciona de manera impecable.',
        fail: 'La caja B no cruzó el sensor de salida o el tope B no volvió a retener.',
        note: 'Al detectar el paso de la segunda caja, el sistema renueva el ciclo de alternancia preparando la línea A.',
        avoid: 'La banda de salida no debe detenerse con la caja a mitad de trayecto.',
      },
      {
        id: 'paro-emergencia',
        title: 'Prueba de paro de emergencia',
        say: 'Prueba difícil: acciona la seta de PARO DE EMERGENCIA en plena operación.',
        act: { press: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: false }, { sig: 'BANDA_A', is: false }, { sig: 'BANDA_B', is: false }, { sig: 'BANDA_SALIDA', is: false }, { sig: 'TORRE.soundAddress', is: true }] },
        within: 3,
        ok: '¡Paro inmediato total! Motores apagados, topes en retención y alarma activada.',
        fail: 'Apreté la emergencia y algún motor o electroválvula continuó activo.',
        note: 'La seta de emergencia corta de golpe toda fuerza motriz y dispara las señales acústica y visual de peligro.',
        avoid: 'Ningún actuador debe seguir operando con la seta de seguridad enclavada.',
      },
      {
        id: 'rearme-emergencia',
        title: 'Desenclave y reanudación',
        say: 'Gira y desenclava la seta de emergencia para reanudar la marcha de la planta.',
        act: { release: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: true }, { sig: 'TORRE.greenAddress', is: true }, { sig: 'TORRE.soundAddress', is: false }] },
        within: 4,
        ok: '¡Sistema rearmado! La torreta vuelve a verde y los transportes retoman la labor.',
        fail: 'Desenclavé la seta pero la línea no regresó al estado de marcha segura.',
        note: 'Al liberar la protección de emergencia con el selector general activo, la máquina retoma su ciclo sin perder la cuenta.',
        avoid: 'La sirena de alarma no debe continuar sonando tras desenclavar la seta.',
      },
      {
        id: 'libera-tercera-a',
        title: 'Reanudación de turno A',
        say: 'Tras el paro, la línea A debe continuar con su turno y liberar la tercera caja.',
        act: { none: true },
        expect: { all: [{ sig: 'TOPE_A', is: true }, { sig: 'TURNO_A', is: true }] },
        within: 6,
        ok: '¡Memoria preservada! La línea A retomó su turno correspondiente sin saltos.',
        fail: 'La línea A no liberó su caja tras la emergencia o se perdió el orden.',
        note: 'El control conserva la posición en la secuencia de alternancia aun después de sufrir una detención por seguridad.',
        avoid: 'No debe haber confusión de turnos ni liberación errónea tras la parada.',
      },
      {
        id: 'cruce-salida-tercera',
        title: 'Registro de tercera pieza',
        say: 'Observa la salida: la caja cruza el sensor y el tope A vuelve a retener.',
        act: { none: true },
        expect: { all: [{ sig: 'S_SALIDA', is: true }, { sig: 'TOPE_A', is: false }] },
        within: 6,
        ok: '¡Tercera pieza en la cuenta! La banda de salida sigue despejando material.',
        fail: 'La pieza no completó el trayecto de salida o el tope no cerró.',
        note: 'Cada caja evacuada confirma la recepción por el sensor antes de habilitar la siguiente fase del proceso.',
        avoid: 'El marcador no debe registrar pulsos dobles por una sola caja transportada.',
      },
      {
        id: 'prioridad-por-vacio',
        title: 'Prioridad por espera de línea vacía',
        say: 'Prueba de prioridad: si una línea no tiene pieza lista, tras cinco segundos la otra libera sin esperar.',
        act: { wait: 6 },
        expect: { obj: 'RAMPA_SALIDA', key: 'discarded', op: '>=', value: 4 },
        within: 12,
        ok: '¡Prioridad cumplida! Al vencer el tiempo de espera, la línea disponible avanzó sin atascar la planta.',
        fail: 'La celda se quedó trabada esperando indefinidamente una caja que no llegó.',
        note: 'Si una de las vías de entrada carece de cajas en su sensor durante cinco segundos, se autoriza a la otra vía a pasar.',
        avoid: 'La planta no debe detener su producción si una línea de alimentación se agota.',
      },
      {
        id: 'paro-general',
        title: 'Cierre de turno y reposo',
        say: 'Gira el selector LÍNEA a 0 para detener la celda al terminar el turno.',
        act: { toggleOff: 'LINEA' },
        expect: { all: [{ sig: 'LINEA', is: false }, { sig: 'BANDA_A', is: false }, { sig: 'BANDA_B', is: false }, { sig: 'BANDA_SALIDA', is: false }, { sig: 'TORRE.greenAddress', is: false }] },
        within: 3,
        ok: '¡Planta en reposo total! Motores apagados y celda lista para el siguiente turno.',
        fail: 'Giré el selector a 0 pero algún actuador continuó en funcionamiento.',
        note: 'Al desconectar el selector de mando, todos los contactores y actuadores neumáticos pasan a reposo seguro.',
        avoid: 'Ninguna banda ni electroválvula debe quedarse energizada al apagar la línea.',
      },
    ],
    rules: [
      {
        id: 'jam',
        when: { all: [{ sig: 'TOPE_A', is: true }, { sig: 'TOPE_B', is: true }] },
        for: 0.3,
        say: '¡Atasco en la fusión! Abriste los dos topes a la vez y las cajas van a chocar.',
        severity: 'danger',
        mood: 'angry',
        target: 'BANDA_SALIDA',
      },
      {
        id: 'salida-vacia',
        when: { all: [{ sig: 'BANDA_SALIDA', is: true }, { sig: 'TOPE_A', is: false }, { sig: 'TOPE_B', is: false }, { sig: 'S_SALIDA', is: false }] },
        for: 6.0,
        say: '¡La banda de salida lleva demasiado tiempo girando vacía! Eso es desperdicio de energía.',
        severity: 'waste',
        mood: 'annoyed',
        target: 'BANDA_SALIDA',
      },
    ],
  },

  variants: {
    'liberacion-simultanea': {
      expectShout: 'jam',
      program(L) {
        const mRun = L.m();
        L.coil(mRun, ['@LINEA', '@PARO', '@EMERGENCIA']);
        L.coil('@BANDA_A', [mRun]);
        L.coil('@BANDA_B', [mRun]);
        L.coil('@BANDA_SALIDA', [mRun]);
        // Sabotaje: abre ambos topes simultáneamente en cuanto detecta cajas listas
        L.coil('@TOPE_A', [mRun, '@S_A']);
        L.coil('@TOPE_B', [mRun, '@S_B']);
        L.coil('@TORRE_VERDE', [mRun]);
      },
    },
  },
};