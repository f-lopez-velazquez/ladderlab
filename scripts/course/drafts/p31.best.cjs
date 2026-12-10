/* P31 · Arranque escalonado y paro en cascada de tres bandas transportadoras */
module.exports = {
  id: 31,
  title: 'Arranque escalonado y paro en cascada de tres bandas',
  level: 'Maestría',
  time: 130,
  scenario: 'Tres bandas transportadoras en serie entregan cajas hacia la rampa de un camión de carga; para evitar amontonamientos y cuidar la mecánica deben arrancar de atrás hacia adelante y detenerse en cascada.',
  objective: 'Programa el arranque escalonado B3-B2-B1-tolva y el paro en cascada con despeje de cinco segundos ante falla y corte de emergencia.',
  goals: [
    'Al pulsar ARRANQUE se enciende B3, a los dos segundos B2, a los dos segundos B1 y a los dos segundos el alimentador.',
    'Al pulsar PARO se detiene de inmediato el alimentador y cada banda se apaga tres segundos después de la previa para vaciarse.',
    'Si una banda sufre falla térmica, ella y las previas paran de golpe pero las posteriores siguen cinco segundos para despejar.',
    'La falla activa la sirena y el piloto de la banda averiada, y al quitar el interruptor la máquina no vuelve a arrancar sola.',
    'El paro de emergencia detiene toda la planta al instante y exige rearmar el pulsador de marcha para volver a operar.',
  ],
  concepts: ['Arranque escalonado', 'Paro en cascada', 'Despeje por falla', 'Memoria de seguridad'],
  roles: {
    ARRANQUE: 'Pulsador normalmente abierto para iniciar la secuencia escalonada de marcha.',
    PARO: 'Pulsador normalmente cerrado para iniciar el paro en cascada de la línea.',
    EMERGENCIA: 'Seta de paro de emergencia para corte total e instantáneo de toda la planta.',
    FALLA_B1: 'Interruptor de simulación de sobrecarga térmica en el motor de la banda B1.',
    FALLA_B2: 'Interruptor de simulación de sobrecarga térmica en el motor de la banda B2.',
    FALLA_B3: 'Interruptor de simulación de sobrecarga térmica en el motor de la banda B3.',
    B1: 'Contactor de potencia del motor trifásico de la banda transportadora B1.',
    B2: 'Contactor de potencia del motor trifásico de la banda transportadora B2.',
    B3: 'Contactor de potencia del motor trifásico de la banda transportadora B3.',
    ALIMENTADOR: 'Salida de mando del contactor de la tolva dosificadora de cajas.',
    H_B1: 'Piloto luminoso rojo indicador de falla térmica en la banda B1.',
    H_B2: 'Piloto luminoso rojo indicador de falla térmica en la banda B2.',
    H_B3: 'Piloto luminoso rojo indicador de falla térmica en la banda B3.',
    TORRE_ROJA: 'Luz roja de la torre de señalización para indicación de paro de emergencia o falla.',
    TORRE_VERDE: 'Luz verde de la torre de señalización que indica marcha normal y régimen pleno.',
    TORRE_AMBAR: 'Luz ámbar de la torre de señalización para secuencias de arranque o vaciado activas.',
    SIRENA: 'Sirena acústica de alarma para aviso sonoro de falla térmica o disparo de emergencia.',
  },
  hints: [
    'Identifica el sentido de flujo del material: para no amontonar cajas, la banda que descarga debe marchar antes de recibir carga y la alimentadora debe cortar primero.',
    'Estructura temporizadores escalonados en cascada tanto para el encendido progresivo como para el retardo de apagado que permite vaciar cada tramo de banda.',
    'Distingue entre paro normal y corte por avería: la falla debe cortar al instante todo lo anterior pero autorizar una ventana de despeje aguas abajo sin permitir rearranques imprevistos.',
  ],
  trouble: [
    'Las cajas chocan al arrancar: revisa que B3 encienda antes que B2 y esta antes que B1.',
    'Quedan cajas sobre las bandas al pulsar PARO: comprueba que el alimentador corte primero y cada banda espere su tiempo de vaciado.',
    'Al presentarse una falla la banda averiada sigue girando o no despeja la siguiente: valida los enclavamientos de sobrecarga.',
    'La línea rearranca sola al quitar la falla: el circuito debe perder la marcha y exigir pulsar ARRANQUE otra vez.',
  ],
  questions: [
    '¿Por qué en un sistema de bandas en serie el arranque debe ser inverso al flujo del material y el paro en el mismo sentido del flujo?',
    '¿Qué consecuencias mecánicas y de seguridad tendría que las bandas aguas abajo de una falla también se detuvieran al instante?',
    '¿Por qué la normativa prohíbe que una línea industrial reanude su movimiento automáticamente al desenclavar una falla o emergencia?',
  ],
  startState: 'Línea de transporte detenida, tolva en reposo, sin fallas activas y seta de emergencia desenclavada.',
  endState: 'Línea vacía y detenida en reposo seguro tras verificar arranque escalonado, vaciado en cascada y protecciones.',

  scene(S) {
    S.note('CONTROL DE LÍNEA Y SEGURIDAD', 40, 20, 480);
    S.button('ARRANQUE', '%I0.0', 50, 80);
    S.nc('PARO', '%I0.1', 150, 80);
    S.estop('EMERGENCIA', '%I0.2', 250, 80);
    S.add('tower', 'TORRE', '%Q0.7', 370, 40, { amberAddress: '%Q1.1', greenAddress: '%Q1.0' });
    S.sym('%Q0.7', 'TORRE_ROJA');
    S.sym('%Q1.0', 'TORRE_VERDE');
    S.sym('%Q1.1', 'TORRE_AMBAR');
    S.add('buzzer', 'SIRENA', '%Q1.2', 460, 60);

    S.note('SIMULACIÓN DE FALLAS TÉRMICAS', 580, 20, 520);
    S.switch('FALLA_B1', '%I0.3', 600, 80);
    S.switch('FALLA_B2', '%I0.4', 720, 80);
    S.switch('FALLA_B3', '%I0.5', 840, 80);

    S.lamp('H_B1', '%Q0.4', 600, 180, '#e53935');
    S.lamp('H_B2', '%Q0.5', 720, 180, '#e53935');
    S.lamp('H_B3', '%Q0.6', 840, 180, '#e53935');

    S.note('TREN DE TRANSPORTE EN CASCADA Y DESCARGA', 40, 360, 700);
    const b1 = S.add('conveyor', 'B1', '%Q0.0', 60, 520, { width: 340, height: 112, speed: 100 });
    const disp = S.add('dispenser', 'ALIMENTADOR', '%Q0.3', 0, 0, { dispenseInterval: 3, dispenseLimit: 8, dispenseColorMode: 'carton' });
    S.mount(disp, b1, 60);
    S.sym('%Q0.3', 'ALIMENTADOR');

    const b2 = S.add('conveyor', 'B2', '%Q0.1', 0, 0, { width: 340, height: 112, speed: 100 });
    S.dock(b1, 'out', b2, 'in');

    const b3 = S.add('conveyor', 'B3', '%Q0.2', 0, 0, { width: 340, height: 112, speed: 100 });
    S.dock(b2, 'out', b3, 'in');

    const camion = S.add('chute', 'CAMION', '', 0, 0, { width: 140, height: 120 });
    S.dock(b3, 'out', camion, 'in');
  },

  reference(L) {
    const mEnMarcha = L.m();
    const mParando = L.m();
    const mFalla1 = L.m();
    const mFalla2 = L.m();
    const mFalla3 = L.m();
    const mHayFalla = L.m();
    const mClear1 = L.m();
    const mClear2 = L.m();

    // Detección de fallas térmicas
    L.coil(mFalla1, ['@FALLA_B1']);
    L.coil(mFalla2, ['@FALLA_B2']);
    L.coil(mFalla3, ['@FALLA_B3']);
    L.coil(mHayFalla, [mFalla1], [mFalla2], [mFalla3]);

    // Memoria principal de marcha
    L.coil(mEnMarcha,
      ['@ARRANQUE', '@EMERGENCIA', '@PARO', '!' + mHayFalla, '!' + mParando],
      [mEnMarcha, '@EMERGENCIA', '!' + mHayFalla, '!T1.5']
    );

    // Retardos de arranque escalonado
    L.ton('T1.0', [[mEnMarcha, '!' + mParando]], 2000);
    L.ton('T1.1', [[mEnMarcha, '!' + mParando]], 4000);
    L.ton('T1.2', [[mEnMarcha, '!' + mParando]], 6000);

    // Memoria y temporizadores de paro en cascada
    L.coil(mParando,
      ['!@PARO', mEnMarcha, '@EMERGENCIA', '!' + mHayFalla],
      [mParando, '@EMERGENCIA', '!' + mHayFalla, '!T1.5']
    );
    L.ton('T1.3', [[mParando]], 3000);
    L.ton('T1.4', [[mParando]], 6000);
    L.ton('T1.5', [[mParando]], 9000);

    // Despeje de cinco segundos por falla
    L.coil(mClear1,
      [mFalla1, mEnMarcha, '@EMERGENCIA'],
      [mClear1, '@EMERGENCIA', '!T1.6', mFalla1]
    );
    L.ton('T1.6', [[mClear1]], 5000);

    L.coil(mClear2,
      [mFalla2, mEnMarcha, '@EMERGENCIA'],
      [mClear2, '@EMERGENCIA', '!T1.7', mFalla2]
    );
    L.ton('T1.7', [[mClear2]], 5000);

    // Mando de motores de bandas y tolva
    L.coil('@ALIMENTADOR', [mEnMarcha, 'T1.2', '!' + mParando, '!' + mHayFalla, '@EMERGENCIA']);
    L.coil('@B1', [mEnMarcha, 'T1.1', '!T1.3', '!' + mHayFalla, '@EMERGENCIA']);
    L.coil('@B2',
      [mEnMarcha, 'T1.0', '!T1.4', '!' + mHayFalla, '@EMERGENCIA'],
      [mClear1, '!T1.6', '!' + mFalla2, '!' + mFalla3, '@EMERGENCIA']
    );
    L.coil('@B3',
      [mEnMarcha, '!T1.5', '!' + mHayFalla, '@EMERGENCIA'],
      [mClear1, '!T1.6', '!' + mFalla3, '@EMERGENCIA'],
      [mClear2, '!T1.7', '!' + mFalla3, '@EMERGENCIA']
    );

    // Señalización y alarmas
    L.coil('@H_B1', ['@FALLA_B1']);
    L.coil('@H_B2', ['@FALLA_B2']);
    L.coil('@H_B3', ['@FALLA_B3']);
    L.coil('@SIRENA', ['@FALLA_B1'], ['@FALLA_B2'], ['@FALLA_B3'], ['!@EMERGENCIA']);
    L.coil('@TORRE_ROJA', ['@FALLA_B1'], ['@FALLA_B2'], ['@FALLA_B3'], ['!@EMERGENCIA']);
    L.coil('@TORRE_VERDE', [mEnMarcha, 'T1.2', '!' + mParando, '!' + mHayFalla, '@EMERGENCIA']);
    L.coil('@TORRE_AMBAR',
      [mEnMarcha, '!T1.2', '!' + mHayFalla, '@EMERGENCIA'],
      [mParando, '@EMERGENCIA'],
      [mClear1, '@EMERGENCIA'],
      [mClear2, '@EMERGENCIA']
    );
  },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a poner a prueba el tren de bandas de embarque con su secuencia escalonada y sus protecciones. Sígueme el paso.',
    ready: 'Revisa que los interruptores de falla estén en cero, la seta lista y pulsa SIMULAR para comenzar.',
    steps: [
      { id: 'arranque-b3', title: 'Arranque de banda B3', say: 'Aprieta el botón verde ARRANQUE y suéltalo para iniciar la secuencia.', act: { press: 'ARRANQUE' }, expect: { all: [{ sig: 'B3', is: true }, { sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }] }, within: 2, ok: '¡Arrancó B3 en la descarga! Es la primera que debe girar.', fail: 'Apreté ARRANQUE y la banda B3 no encendió.', note: 'La secuencia inicia por la última banda para asegurar que la descarga esté libre antes de recibir producto.', avoid: 'No deben arrancar B1 ni el alimentador antes de tiempo.' },
      { id: 'arranque-b2', title: 'Retardo de banda B2', say: 'Mira la banda B2: debe arrancar exactamente dos segundos después de B3.', act: { none: true }, expect: { all: [{ sig: 'B3', is: true }, { sig: 'B2', is: true }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }] }, within: 3, ok: '¡B2 en marcha a los dos segundos! La cascada inversa va perfecta.', fail: 'B2 no arrancó a los dos segundos o se adelantó.', note: 'B2 arranca con dos segundos de retardo respecto a B3 para evitar picos de corriente y amontonamientos.', avoid: 'B1 no debe encender junto con B2.' },
      { id: 'arranque-b1', title: 'Retardo de banda B1', say: 'Observa la banda B1: debe encender dos segundos después de B2.', act: { none: true }, expect: { all: [{ sig: 'B3', is: true }, { sig: 'B2', is: true }, { sig: 'B1', is: true }, { sig: 'ALIMENTADOR', is: false }] }, within: 3, ok: '¡B1 funcionando! Las tres bandas ya están coordinadas.', fail: 'B1 no encendió en su turno escalonado.', note: 'B1 se suma a la marcha dos segundos tras B2 completando la cadena de transporte.', avoid: 'El alimentador aún no debe dosificar cajas.' },
      { id: 'arranque-alimentador', title: 'Alimentador y torre verde', say: 'Ahora el alimentador: arranca dos segundos tras B1 y la torre pasa a verde.', act: { none: true }, expect: { all: [{ sig: 'B3', is: true }, { sig: 'B2', is: true }, { sig: 'B1', is: true }, { sig: 'ALIMENTADOR', is: true }, { sig: 'TORRE_VERDE', is: true }] }, within: 3, ok: '¡Tolva alimentando y torre en verde! Tren completo a régimen.', fail: 'El alimentador no arrancó o la torre verde no prendió.', note: 'El alimentador sólo suelta producto cuando todo el tren de bandas aguas abajo está en marcha.', avoid: 'No debe alimentar con alguna banda detenida.' },
      { id: 'transporte-cajas', title: 'Transporte continuo de cajas', say: 'Deja correr la línea unos segundos para verificar que las cajas avancen sin atorarse.', act: { wait: 5 }, expect: { all: [{ sig: 'B1', is: true }, { sig: 'B2', is: true }, { sig: 'B3', is: true }, { sig: 'ALIMENTADOR', is: true }] }, within: 2, ok: 'Las cajas fluyen sin problemas hacia el camión de carga.', fail: 'La línea se detuvo durante la marcha continua.', note: 'El régimen continuo traslada las cajas ordenadamente hacia la rampa.', avoid: 'No deben frenarse las bandas en operación normal.' },
      { id: 'paro-cascada-alimentador', title: 'Paro inmediato de tolva', say: 'Pulsa el botón rojo PARO: el alimentador debe detenerse de inmediato.', act: { press: 'PARO' }, expect: { all: [{ sig: 'ALIMENTADOR', is: false }, { sig: 'B1', is: true }, { sig: 'B2', is: true }, { sig: 'B3', is: true }] }, within: 2, ok: '¡Alimentador cortado al instante! Las bandas siguen para vaciarse.', fail: 'Apreté PARO y el alimentador siguió tirando cajas.', note: 'Al ordenar paro se corta el suministro de producto mientras las bandas siguen para evacuar el material.', avoid: 'Las bandas no deben frenar todavía.' },
      { id: 'paro-cascada-b1', title: 'Vaciado y paro de B1', say: 'No toques nada: a los tres segundos de pulsar PARO debe detenerse B1.', act: { none: true }, expect: { all: [{ sig: 'ALIMENTADOR', is: false }, { sig: 'B1', is: false }, { sig: 'B2', is: true }, { sig: 'B3', is: true }] }, within: 4, ok: '¡B1 detenida y vacía a los tres segundos! B2 y B3 siguen marchando.', fail: 'B1 no se detuvo a los tres segundos del paro.', note: 'B1 se detiene tras tres segundos habiendo transferido sus cajas a B2.', avoid: 'B2 y B3 deben mantenerse en marcha.' },
      { id: 'paro-cascada-b2', title: 'Vaciado y paro de B2', say: 'Espera otros tres segundos: la banda B2 debe detenerse.', act: { none: true }, expect: { all: [{ sig: 'B1', is: false }, { sig: 'B2', is: false }, { sig: 'B3', is: true }] }, within: 4, ok: '¡B2 frenó a tiempo! Toda su carga pasó a la última banda.', fail: 'B2 no se detuvo en su turno de vaciado.', note: 'B2 se detiene tres segundos después de B1 tras descargar en B3.', avoid: 'B3 no debe detenerse antes de vaciarse.' },
      { id: 'paro-cascada-b3', title: 'Vaciado final y reposo', say: 'Tres segundos después se detiene B3 y concluye el vaciado completo.', act: { none: true }, expect: { all: [{ sig: 'B3', is: false }, { sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }] }, within: 4, ok: '¡Línea totalmente vacía y detenida! Paro en cascada impecable.', fail: 'B3 no apagó o la línea no quedó en reposo.', note: 'B3 se apaga tres segundos después de B2 dejando el transportador completamente limpio.', avoid: 'No debe quedar ninguna banda girando.' },
      { id: 'prioridad-paro', title: 'Prioridad de paro sobre marcha', say: 'Prueba difícil: mantén apretado PARO y pulsa ARRANQUE. No debe moverse nada.', act: { all: [{ hold: 'PARO', s: 3 }, { press: 'ARRANQUE', after: 1 }] }, expect: { all: [{ sig: 'B3', is: false }, { sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }] }, within: 2, ok: 'Mandó el paro: nada intentó arrancar. Seguridad garantizada.', fail: '¡Arrancó una banda con el botón de PARO oprimido!', note: 'La orden de paro tiene prioridad absoluta sobre cualquier intento de marcha.', avoid: 'Ningún actuador debe energizarse.' },
      { id: 'rearranque-para-falla', title: 'Rearranque de línea', say: 'Suelta PARO y pulsa ARRANQUE para volver a encender la instalación.', act: { press: 'ARRANQUE' } }, expect: { sig: 'B3', is: true }, within: 2, ok: 'B3 arranca de nuevo. Vamos por la prueba de avería.', fail: 'No arrancó tras soltar el paro.', note: 'Al pulsar ARRANQUE se restablece la secuencia escalonada.', avoid: 'No debe saltarse pasos de la secuencia.' },
      { id: 'espera-linea-llena', title: 'Línea nuevamente a régimen', say: 'Espera unos segundos a que todas las bandas y la tolva estén en marcha.', act: { none: true }, expect: { all: [{ sig: 'B1', is: true }, { sig: 'B2', is: true }, { sig: 'B3', is: true }, { sig: 'ALIMENTADOR', is: true }] }, within: 8, ok: 'Todo el tren en marcha otra vez. Listos para la falla.', fail: 'No completó el encendido de todas las bandas.', note: 'El tren de transporte alcanza su régimen completo con torre verde.', avoid: 'No debe faltar ningún equipo en marcha.' },
      { id: 'falla-motor-b2', title: 'Simulación de falla en B2', say: 'Prueba de avería: activa el interruptor FALLA_B2 para simular sobrecarga.', act: { toggle: 'FALLA_B2' } }, expect: { all: [{ sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }, { sig: 'B3', is: true }, { sig: 'H_B2', is: true }, { sig: 'SIRENA', is: true }] }, within: 2, ok: '¡Corte inmediato de B2, B1 y tolva! Piloto H_B2 y sirena activos, B3 despejando.', fail: 'La falla no cortó lo anterior o no activó la alarma.', note: 'Al fallar B2, el alimentador y B1 frenan de golpe para no amontonar, mientras B3 sigue cinco segundos.', avoid: 'B1 y el alimentador no deben seguir corriendo.' },
      { id: 'despeje-falla-b3', title: 'Despeje de cinco segundos en B3', say: 'Mira la banda B3: tras cinco segundos de despeje debe detenerse sola.', act: { none: true }, expect: { all: [{ sig: 'B3', is: false }, { sig: 'H_B2', is: true }, { sig: 'SIRENA', is: true }] }, within: 6, ok: '¡B3 se detuvo tras despejar! Línea parada y alarma sonando.', fail: 'B3 no paró tras los cinco segundos o se cortó antes.', note: 'La banda aguas abajo despeja el producto en tránsito y luego frena para evitar trabajo en vacío.', avoid: 'B3 no debe quedar girando indefinidamente.' },
      { id: 'quitar-falla-sin-rearranque', title: 'Retirar falla sin rearranque', say: 'Regresa el interruptor FALLA_B2 a 0: la alarma se apaga y nada debe arrancar solo.', act: { toggleOff: 'FALLA_B2' } }, expect: { all: [{ sig: 'FALLA_B2', is: false }, { sig: 'H_B2', is: false }, { sig: 'SIRENA', is: false }, { sig: 'B3', is: false }, { sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }] }, within: 2, ok: 'Alarma apagada y bandas quietas. Cero arranques sorpresa.', fail: '¡La máquina arrancó sola al quitar la falla! Peligrosísimo.', note: 'Eliminar la condición de sobrecarga apaga los avisos pero exige una nueva orden deliberada de arranque.', avoid: 'Ninguna banda debe moverse al restablecer el switch.' },
      { id: 'rearme-tras-falla', title: 'Nuevo arranque de prueba', say: 'Pulsa ARRANQUE para comprobar que la línea vuelve a funcionar tras la avería.', act: { press: 'ARRANQUE' } }, expect: { sig: 'B3', is: true }, within: 2, ok: 'Secuencia restablecida con B3 en marcha.', fail: 'No quiso arrancar tras la falla.', note: 'Tras corregir la falla el sistema debe autorizar un ciclo normal desde el inicio.', avoid: 'No debe quedar bloqueada la línea.' },
      { id: 'espera-marcha-completa', title: 'Línea a régimen para emergencia', say: 'Espera a que todas las bandas y el alimentador estén funcionando.', act: { none: true }, expect: { all: [{ sig: 'B1', is: true }, { sig: 'B2', is: true }, { sig: 'B3', is: true }, { sig: 'ALIMENTADOR', is: true }] }, within: 8, ok: 'Línea a pleno régimen. Vamos con la prueba de emergencia.', fail: 'No alcanzó el régimen de marcha completa.', note: 'Con todos los motores marchando pondremos a prueba el corte de seguridad.', avoid: 'No debe faltar ningún motor encendido.' },
      { id: 'paro-emergencia', title: 'Paro de emergencia instantáneo', say: 'Prueba de seguridad: presiona la seta roja de PARO DE EMERGENCIA.', act: { press: 'EMERGENCIA' } }, expect: { all: [{ sig: 'B3', is: false }, { sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }, { sig: 'TORRE_ROJA', is: true }, { sig: 'SIRENA', is: true }] }, within: 2, ok: '¡Corte total inmediato! Ni cascadas ni despejes: parada en seco.', fail: 'Apreté la emergencia y algo siguió funcionando.', note: 'La seta de emergencia anula cualquier retardo y desconecta todos los actuadores de golpe con alarma roja.', avoid: 'Ningún actuador debe permanecer activo.' },
      { id: 'rearme-emergencia', title: 'Desenclave de seta sin rearranque', say: 'Desenclava la seta de emergencia: la sirena cesa y la planta debe seguir quieta.', act: { release: 'EMERGENCIA' } }, expect: { all: [{ sig: 'EMERGENCIA', is: true }, { sig: 'B3', is: false }, { sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }, { sig: 'SIRENA', is: false }] }, within: 2, ok: 'Seta liberada y máquina quieta. Seguridad de diez.', fail: '¡Arrancó sola al desenclavar la seta! Eso viola la norma.', note: 'Desenclavar la parada de emergencia no debe reanudar la marcha bajo ninguna circunstancia.', avoid: 'No debe arrancar nada sin pulsar marcha.' },
      { id: 'cierre-seguro', title: 'Comprobación final en reposo', say: 'Espera dos segundos: la planta concluye la prueba en reposo seguro.', act: { wait: 2 }, expect: { all: [{ sig: 'B3', is: false }, { sig: 'B2', is: false }, { sig: 'B1', is: false }, { sig: 'ALIMENTADOR', is: false }] }, within: 2, ok: '¡Inspección superada con honores! Tren de bandas listo para producción.', fail: 'La planta no quedó en reposo al final de la prueba.', note: 'La práctica concluye con la instalación en reposo y todas las seguridades operativas.', avoid: 'No deben quedar señales retenidas ni motores encendidos.' },
    ],
    rules: [
      { id: 'atasco-b1-b2', when: { all: [{ sig: 'B1', is: true }, { sig: 'B2', is: false }, { sig: 'FALLA_B2', is: false }] }, for: 1.0, say: '¡La banda B1 está volcando cajas sobre la banda B2 apagada! Se van a amontonar.', severity: 'waste', mood: 'annoyed', target: 'B1' },
      { id: 'atasco-b2-b3', when: { all: [{ sig: 'B2', is: true }, { sig: 'B3', is: false }, { sig: 'FALLA_B3', is: false }] }, for: 1.0, say: '¡La banda B2 está descargando sobre B3 apagada! Se va a hacer un nudo de mercancía.', severity: 'waste', mood: 'annoyed', target: 'B2' },
      { id: 'derrame-alimentador', when: { all: [{ sig: 'ALIMENTADOR', is: true }, { sig: 'B1', is: false }] }, for: 0.8, say: '¡El alimentador está soltando cajas con la banda B1 quieta! Se van a caer al piso.', severity: 'waste', mood: 'annoyed', target: 'ALIMENTADOR' },
    ],
  },

  variants: {
    'arranque-invertido': {
      expectShout: 'jam',
      program(L) {
        L.coil('@B1', ['@ARRANQUE', '@EMERGENCIA']);
        L.coil('@ALIMENTADOR', ['@ARRANQUE', '@EMERGENCIA']);
      },
    },
  },
};
