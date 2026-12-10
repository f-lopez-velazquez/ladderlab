/* P38 · Armado de pedidos por tamaño. */

function programa(L, falla = '') {
  const mSeguro = L.m();
  const mEnCurso = L.m();
  const mModoChico = L.m();
  const mModoMediano = L.m();
  const mModoGrande = L.m();
  const mListo = L.m();
  const mReset = L.m();
  const trigConteo = L.rise('@S_CONTEO');

  // Enclavamiento de seguridad
  L.coil(mSeguro, ['@EMERGENCIA']);

  // Reset de acumuladores: al retirar pedido o ante paro de emergencia
  L.coil(mReset, ['!@EMERGENCIA'], ['!@PARO'], ['@RETIRAR_PEDIDO']);

  // Fijación del tipo de pedido al momento de pulsar INICIAR
  if (falla === 'cambia-en-curso') {
    // Falla: evalúa los selectores en tiempo real sin retener la selección inicial
    L.coil(mModoChico, [mEnCurso, '!@PEDIDO_MEDIANO', '!@PEDIDO_GRANDE']);
    L.coil(mModoMediano, [mEnCurso, '@PEDIDO_MEDIANO', '!@PEDIDO_GRANDE']);
    L.coil(mModoGrande, [mEnCurso, '@PEDIDO_GRANDE']);
  } else {
    // Normal: enclava el modo seleccionado al inicio y lo mantiene inalterable
    L.coil(mModoChico,
      [mSeguro, '@PARO', '@INICIAR', '!@PEDIDO_MEDIANO', '!@PEDIDO_GRANDE', '!' + mEnCurso],
      [mSeguro, mModoChico, '!' + mReset, '!' + mListo]
    );
    L.coil(mModoMediano,
      [mSeguro, '@PARO', '@INICIAR', '@PEDIDO_MEDIANO', '!@PEDIDO_GRANDE', '!' + mEnCurso],
      [mSeguro, mModoMediano, '!' + mReset, '!' + mListo]
    );
    L.coil(mModoGrande,
      [mSeguro, '@PARO', '@INICIAR', '@PEDIDO_GRANDE', '!' + mEnCurso],
      [mSeguro, mModoGrande, '!' + mReset, '!' + mListo]
    );
  }

  // Estado activo del pedido
  L.coil(mEnCurso,
    [mModoChico],
    [mModoMediano],
    [mModoGrande]
  );

  // Registro de unidades dispensadas: preset según el tamaño seleccionado
  L.ctu('C0', [[trigConteo, mModoChico]], 3, mReset);
  L.ctu('C1', [[trigConteo, mModoMediano]], 5, mReset);
  L.ctu('C2', [[trigConteo, mModoGrande]], 8, mReset);

  // Detección de pedido completado
  const mFinPedido = L.m();
  L.coil(mFinPedido,
    [mModoChico, 'C0'],
    [mModoMediano, 'C1'],
    [mModoGrande, 'C2']
  );

  // Retención de pedido listo hasta su retiro
  L.coil(mListo,
    [mSeguro, '@PARO', mFinPedido],
    [mSeguro, mListo, '!' + mReset]
  );

  // Avisador sonoro breve de fin de preparación (2 segundos)
  L.tp('T1.0', [[mFinPedido]], 2000);
  L.coil('@AVISO', [mSeguro, 'T1.0']);

  // Mando de la cinta transportadora: avanza mientras el pedido esté en curso y no haya terminado
  L.coil('@BANDA', [mSeguro, '@PARO', mEnCurso, '!' + mListo]);

  // Señalización luminosa
  L.coil('@PEDIDO_LISTO', [mSeguro, mListo]);
  L.coil('@TORRE', ['!@EMERGENCIA']);
  L.coil('@TORRE_VERDE', [mSeguro, mEnCurso, '!' + mListo]);
  L.coil('@TORRE_AMBAR', [mSeguro, mListo]);
}

module.exports = {
  id: 38,
  title: 'Armado de pedidos por tamaño',
  level: 'Maestría',
  time: 150,
  scenario: 'En un centro logístico automatizado, el operario selecciona pedidos de tamaño chico (3 cajas), mediano (5) o grande (8). La tolva suministra la cantidad exacta y el sistema avisa al completar.',
  objective: 'Controla el suministro exacto de unidades por preset retenido e inmunidad a cambios durante la marcha.',
  goals: [
    'Al pulsar INICIAR se fija el tamaño del pedido seleccionado y se despachan las unidades correspondientes.',
    'La modificación de los selectores mientras el pedido está en marcha no altera la cantidad en proceso.',
    'Al alcanzar la cuota fijada la banda se detiene, se enciende PEDIDO_LISTO y suena un aviso sonoro.',
    'No se autoriza un nuevo pedido hasta que el operario pulse RETIRAR_PEDIDO para confirmar la retirada.',
    'El pulsador de paro o la seta de emergencia cancelan de inmediato la maniobra y detienen la banda.',
  ],
  concepts: [
    'Selección de recetas por selectores',
    'Inmunidad a cambio de consigna en curso',
    'Cuota de unidades con parada automática',
    'Confirmación de retirada de producto',
  ],
  roles: {
    INICIAR: 'Pulsador de marcha para ordenar el despacho del pedido seleccionado.',
    PARO: 'Pulsador normalmente cerrado para cancelar la expedición y detener la banda.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte total e inmediato.',
    PEDIDO_MEDIANO: 'Selector de palanca para activar la consigna de pedido mediano de 5 unidades.',
    PEDIDO_GRANDE: 'Selector de palanca de máxima prioridad para pedido grande de 8 unidades.',
    RETIRAR_PEDIDO: 'Pulsador normalmente abierto para acusar recibo y despejar el lote completado.',
    S_CONTEO: 'Sensor óptico de paso montado sobre la cinta para registrar cada caja suministrada.',
    BANDA: 'Contactor de potencia del motor de la cinta transportadora de expedición.',
    PEDIDO_LISTO: 'Piloto luminoso verde que confirma la finalización del lote preparado.',
    AVISO: 'Avisador acústico temporizado que alerta al operario de la finalización del pedido.',
    TORRE: 'Luz roja de la torreta de señalización: paro de emergencia o anomalía.',
    TORRE_VERDE: 'Luz verde de la torreta indicadora de despacho de pedido en curso.',
    TORRE_AMBAR: 'Luz ámbar de la torreta indicadora de pedido preparado esperando recogida.',
    C_CHICO: 'Visualizador digital de unidades despachadas para pedido chico.',
    C_MEDIANO: 'Visualizador digital de unidades despachadas para pedido mediano.',
    C_GRANDE: 'Visualizador digital de unidades despachadas para pedido grande.',
  },
  hints: [
    'Guarda la selección del pedido en el instante del arranque para que mover los interruptores luego no altere la cuenta.',
    'La cinta transportadora sólo debe moverse mientras queden cajas pendientes del lote en curso.',
    'Asegura que el pulsador de retirada sea el único medio para autorizar el siguiente pedido en la estación.',
  ],
  trouble: [
    'El lote entrega más cajas de las previstas si se gira un selector: enclava la consigna inicial al momento de pulsar inicio.',
    'La banda continúa funcionando tras completar el pedido: corta la marcha de inmediato con la señal de pedido listo.',
    'No arranca un nuevo pedido tras retirar las cajas: verifica que el pulsador de retirada limpie todos los registros.',
  ],
  questions: [
    '¿Por qué en una línea de empaque la consigna de unidades debe enclavarse al momento del arranque?',
    '¿Cuál es la función del aviso acústico de corta duración al completarse la preparación del lote?',
    '¿Por qué debe impedirse un nuevo arranque hasta que el operador confirme el retiro del lote anterior?',
  ],
  startState: 'Estación en reposo, selectores en posición de pedido chico, cinta detenida y rampa libre.',
  endState: 'Lote suministrado con exactitud, cinta detenida, piloto de aviso activo y sistema listo.',

  scene(S) {
    S.note('PANEL DE MANDO Y SELECCIÓN DE PEDIDO', 40, 20, 720);
    S.switch('PEDIDO_MEDIANO', '%I0.2', 60, 70);
    S.switch('PEDIDO_GRANDE', '%I0.3', 180, 70);
    S.button('INICIAR', '%I0.0', 300, 70);
    S.button('RETIRAR_PEDIDO', '%I0.4', 410, 70);
    S.nc('PARO', '%I0.1', 520, 70);
    S.estop('EMERGENCIA', '%I0.5', 630, 70);

    S.lamp('PEDIDO_LISTO', '%Q0.2', 740, 70, '#43a047');
    S.add('buzzer', 'AVISO', '%Q0.6', 820, 70);

    S.add('tower', 'TORRE', '%Q0.3', 900, 40, { greenAddress: '%Q0.4', amberAddress: '%Q0.5' });
    S.sym('%Q0.3', 'TORRE');
    S.sym('%Q0.4', 'TORRE_VERDE');
    S.sym('%Q0.5', 'TORRE_AMBAR');

    S.note('REGISTROS DE UNIDADES PREPARADAS', 40, 160, 600);
    S.add('score_display', 'C_CHICO', 'C0', 60, 200, { width: 110, height: 70 });
    S.add('score_display', 'C_MEDIANO', 'C1', 200, 200, { width: 110, height: 70 });
    S.add('score_display', 'C_GRANDE', 'C2', 340, 200, { width: 110, height: 70 });

    S.note('TREN DE EXPEDICIÓN Y DESPACHO', 40, 310, 800);
    const banda = S.add('conveyor', 'BANDA', '%Q0.0', 80, 420, { width: 800, height: 90, speed: 120, loop: false });
    const disp = S.add('dispenser', 'CAJAS', '', 0, 0, { dispenseInterval: 1.8, dispenseLimit: 12, dispenseColorMode: 'carton' });
    S.mount(disp, banda, 40);

    const sConteo = S.add('sensor', 'S_CONTEO', '%I1.0', 0, 0);
    S.mount(sConteo, banda, 340);

    const receptor = S.add('chute', 'RECEPTOR', '', 0, 0, { width: 120, height: 100 });
    S.dock(banda, 'out', receptor, 'in');
  },

  reference(L) {
    programa(L);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Comprobaremos la preparación de pedidos por tamaño, la inmunidad de consigna y el aviso de finalización.',
    ready: 'Coloca los selectores en reposo, seta desenclavada y pulsa SIMULAR para comenzar la prueba.',
    steps: [
      {
        id: 'inicio-pedido-chico',
        title: 'Arranque de pedido chico',
        say: 'Con ambos selectores en reposo, pulsa INICIAR para solicitar un pedido chico de 3 cajas.',
        act: { press: 'INICIAR' },
        expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'TORRE.greenAddress', is: true }] },
        within: 2,
        ok: '¡Pedido chico en marcha! Cinta en movimiento y torre en verde.',
        fail: 'Pulsé INICIAR y la cinta de expedición no arrancó.',
        note: 'Sin selectores activos el sistema asume pedido chico de tres unidades.',
        avoid: 'La cinta no debe arrancar sin orden voluntaria de inicio.',
      },
      {
        id: 'cambio-sabotaje-selectores',
        title: 'Inmunidad ante cambio de selector',
        say: 'Mueve el selector a PEDIDO_GRANDE en plena marcha: la cuota de 3 no debe alterarse.',
        act: { toggle: 'PEDIDO_GRANDE' },
        expect: { sig: 'PEDIDO_GRANDE', is: true },
        within: 2,
        ok: '¡Selector accionado! El sistema debe mantener la receta inicial inalterada.',
        fail: 'No activaste el selector de pedido grande.',
        note: 'La receta fijada al inicio debe ser inmune a manipulaciones posteriores en los mandos.',
        avoid: 'El pedido no debe ampliarse a mitad de camino.',
      },
      {
        id: 'fin-pedido-chico',
        title: 'Parada exacta en tres unidades',
        say: 'Observa la llegada de la tercera caja: la banda se detiene y avisa PEDIDO_LISTO.',
        act: { none: true },
        expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'PEDIDO_LISTO', is: true }] },
        within: 8,
        ok: '¡Tres unidades exactas despachadas! Cinta frenada y piloto encendido.',
        fail: 'La cinta no paró en 3 cajas o se alteró la consigna por el selector.',
        note: 'Al alcanzar la cuota el suministro cesa de inmediato evitando sobrantes.',
        avoid: 'No deben dispensarse cuatro o más cajas en pedido chico.',
      },
      {
        id: 'bloqueo-nuevo-pedido',
        title: 'Bloqueo antes de retirar',
        say: 'Intenta pulsar INICIAR sin retirar el pedido: la estación no debe arrancar.',
        act: { press: 'INICIAR' },
        expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'PEDIDO_LISTO', is: true }] },
        within: 2,
        ok: '¡Arranque bloqueado correctamente! Hay que retirar el pedido primero.',
        fail: 'La máquina arrancó con el pedido anterior aún pendiente de entrega.',
        note: 'Se prohíbe soltar un nuevo lote sobre cajas que no han sido despejadas.',
        avoid: 'No mezclar pedidos sucesivos en la misma rampa.',
      },
      {
        id: 'retirar-primer-pedido',
        title: 'Confirmación de retiro',
        say: 'Pulsa RETIRAR_PEDIDO para confirmar la retirada y despejar la estación.',
        act: { press: 'RETIRAR_PEDIDO' },
        expect: { all: [{ sig: 'PEDIDO_LISTO', is: false }, { sig: 'BANDA', is: false }] },
        within: 2,
        ok: '¡Estación despejada! Listo para la siguiente orden de trabajo.',
        fail: 'Pulsé retirar y el piloto de aviso continuó encendido.',
        note: 'La confirmación del operario borra las señales y habilita el siguiente lote.',
        avoid: 'La cinta no debe ponerse en marcha al pulsar retirada.',
      },
      {
        id: 'arranque-pedido-mediano',
        title: 'Preparación de pedido mediano',
        say: 'Pon PEDIDO_GRANDE en 0, activa PEDIDO_MEDIANO y pulsa INICIAR (5 cajas).',
        act: { all: [{ toggleOff: 'PEDIDO_GRANDE' }, { toggle: 'PEDIDO_MEDIANO', after: 0.3 }, { press: 'INICIAR', after: 0.6 }] },
        expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'TORRE.greenAddress', is: true }] },
        within: 3,
        ok: '¡Pedido mediano en marcha! Preparando lote de cinco unidades.',
        fail: 'No arrancó la preparación del pedido mediano.',
        note: 'La consigna intermedia despacha exactamente cinco cajas hacia la salida.',
        avoid: 'El pedido no debe empezar con aviso de listo encendido.',
      },
      {
        id: 'fin-pedido-mediano',
        title: 'Finalización de pedido mediano',
        say: 'Espera el cruce de las cinco cajas: la banda frena y suena el aviso.',
        act: { none: true },
        expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'PEDIDO_LISTO', is: true }] },
        within: 14,
        ok: '¡Lote mediano de cinco cajas completado con éxito!',
        fail: 'La banda no paró al llegar a cinco cajas.',
        note: 'La detención automática preserva la exactitud del inventario despachado.',
        avoid: 'No entregar cajas de más o de menos.',
      },
      {
        id: 'paro-emergencia',
        title: 'Prueba de corte por emergencia',
        say: 'Acciona la seta de PARO DE EMERGENCIA para probar la seguridad.',
        act: { press: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: false }, { sig: 'BANDA', is: false }, { sig: 'TORRE', is: true }] },
        within: 2,
        ok: '¡Corte de emergencia verificado! Alarma roja activada.',
        fail: 'La emergencia no canceló los elementos activos.',
        note: 'La seta de emergencia interrumpe toda la potencia del transportador.',
        avoid: 'Ninguna salida debe energizarse con la seta hundida.',
      },
      {
        id: 'rearme-emergencia',
        title: 'Desenclave y estado seguro',
        say: 'Desenclava la seta de emergencia para normalizar la estación.',
        act: { release: 'EMERGENCIA' },
        expect: { sig: 'EMERGENCIA', is: true },
        within: 2,
        ok: '¡Seta desenclavada! Estación en reposo seguro. ¡Prueba superada!',
        fail: 'La máquina se puso en marcha sola al desenclavar la seta.',
        note: 'El desenclave devuelve la tensión sin iniciar movimientos autónomos.',
        avoid: 'No arrancar sin una nueva pulsación deliberada.',
      },
    ],
  },

  variants: {
    'cambia-en-curso': {
      expectFail: true,
      program(L) {
        programa(L, 'cambia-en-curso');
      },
    },
  },
};
