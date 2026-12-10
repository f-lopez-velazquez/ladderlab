/* P40 · Centro de producción integral con modos y alarmas. */

function programa(L, falla = '') {
  const mSeguro = L.m();
  const mMarcha = L.m();
  const mAuto = L.m();
  const mLlenandoTanque = L.m();
  const mLlenandoLata = L.m();
  const mLataLlena = L.m();
  const mGrip = L.m();
  const mBrazoRet = L.m();
  const mLiftSubir = L.m();
  const mLiftBajar = L.m();
  const mManSubir = L.m();
  const mManBajar = L.m();
  const mPalletOnLift = L.m();
  const mAlarma = L.m();

  // Enclavamiento general de seguridad
  L.coil(mSeguro, ['@EMERGENCIA']);

  // Marcha general del centro de producción
  L.coil(mMarcha,
    [mSeguro, '@PARO', '@INICIO'],
    [mSeguro, '@PARO', mMarcha]
  );

  // Alarma retenida por depósito lleno o anomalía
  L.coil(mAlarma,
    [mSeguro, '@RACK_LLENO'],
    [mSeguro, mAlarma, '!@REARMAR']
  );

  // Control de nivel del tanque de producto
  L.coil(mLlenandoTanque,
    [mSeguro, '!@TK_ALTO', '!@TK_BAJO'],
    [mSeguro, mLlenandoTanque, '!@TK_ALTO']
  );
  L.coil('@B1', [mSeguro, mMarcha, mLlenandoTanque, '!@TK_ALTO']);

  // Depósito preparado: llena hasta la cota alta y retiene hasta agotar producto
  const mTanqueListo = L.m();
  L.coil(mTanqueListo,
    [mSeguro, '@TK_ALTO'],
    [mSeguro, mTanqueListo, '@TK_BAJO']
  );

  // Modo automático de producción (requiere depósito preparado)
  L.coil(mAuto,
    [mSeguro, '@PARO', mMarcha, '@AUTO_MANUAL', mTanqueListo, '!' + mAlarma]
  );

  // Envasado en la estación: dosificación por válvula
  if (falla === 'envasar-sin-producto') {
    L.coil('@V_LLENADO', [mSeguro, mMarcha]);
  } else {
    L.coil(mLlenandoLata,
      [mAuto, '@S_ESTACION', '@TK_BAJO', '!T1.0']
    );
    L.ton('T1.0', [[mAuto, '@S_ESTACION', '@TK_BAJO']], 1800);
    L.coil('@V_LLENADO', [mSeguro, mAuto, mLlenandoLata, '@TK_BAJO']);
  }

  // Permiso de avance de la lata tras completarse el llenado
  L.coil(mLataLlena,
    [mAuto, 'T1.0'],
    [mAuto, mLataLlena, '@S_ESTACION']
  );

  // Sujeción y transferencia de lata mediante el brazo
  L.coil(mGrip,
    [mAuto, '@S_BRAZO', '@BRAZO_RET', '@LIFT_BAJO', '!' + mLiftSubir, '!' + mLiftBajar],
    [mAuto, mGrip, '!T1.1']
  );
  L.ton('T1.1', [[mAuto, mGrip, '@BRAZO_EXT']], 500);

  L.coil('@BRAZO_PINZA', [mGrip]);
  L.coil('@BRAZO_AVANCE', [mAuto, mGrip, '!@BRAZO_EXT']);

  // Retorno del brazo a reposo
  L.coil(mBrazoRet,
    [mAuto, 'T1.1'],
    [mAuto, mBrazoRet, '!@BRAZO_RET']
  );
  L.coil('@BRAZO_RETORNO',
    [mAuto, mBrazoRet, '!@BRAZO_RET'],
    ['!@EMERGENCIA', '!@BRAZO_RET']
  );

  // Memoria de carga transferida al elevador
  L.coil(mPalletOnLift,
    [mAuto, 'T1.1'],
    [mAuto, mPalletOnLift, '!@LIFT_ALTO']
  );

  // Elevador en automático: sube al confirmar carga y brazo en reposo
  L.coil(mLiftSubir,
    [mAuto, mPalletOnLift, '@BRAZO_RET', '!' + mBrazoRet],
    [mAuto, mLiftSubir, '!@LIFT_ALTO']
  );

  // Descenso del elevador tras descargar en la cinta superior
  L.ton('T1.2', [[mAuto, '@LIFT_ALTO']], 1000);
  L.coil(mLiftBajar,
    [mAuto, 'T1.2'],
    [mAuto, mLiftBajar, '!@LIFT_BAJO']
  );

  // Mando manual del elevador (sólo con automático desactivado)
  L.coil(mManSubir, [mSeguro, '@PARO', '!@AUTO_MANUAL', '@MANUAL_SUBIR', '!@MANUAL_BAJAR', '!@LIFT_ALTO']);
  L.coil(mManBajar, [mSeguro, '@PARO', '!@AUTO_MANUAL', '@MANUAL_BAJAR', '!@MANUAL_SUBIR', '!@LIFT_BAJO']);

  L.coil('@LIFT_SUBIR', [mAuto, mLiftSubir, '@BRAZO_RET', '!@LIFT_ALTO', '!' + mLiftBajar], [mManSubir]);
  L.coil('@LIFT_BAJAR', [mAuto, mLiftBajar, '!@LIFT_BAJO', '!' + mLiftSubir], [mManBajar], ['!@EMERGENCIA', '!@LIFT_BAJO']);

  // Cinta A inferior de envasado
  L.coil('@BANDA_A',
    [mAuto, '!' + mLlenandoLata, '!' + mGrip, '!' + mBrazoRet, '!@S_BRAZO'],
    [mAuto, mLataLlena, '!' + mGrip, '!@S_BRAZO']
  );

  // Cinta B superior hacia el rack
  L.coil('@BANDA_B', [mAuto, '!@RACK_LLENO']);

  // Conteo de producción
  L.ctu('C0', [['T1.0']], 8, '!@PARO');
  L.ctu('C1', [['@LIFT_ALTO']], 4, '!@PARO');

  // Señalización de torre y alarmas
  L.coil('@TORRE', ['!@EMERGENCIA'], [mSeguro, mAlarma]);
  L.coil('@TORRE_VERDE', [mMarcha, '!' + mAlarma]);
  L.coil('@TORRE_AMBAR', [mSeguro, '!@AUTO_MANUAL'], [mSeguro, '@B1']);
  L.coil('@BUZZER', [mSeguro, mAlarma]);
}

module.exports = {
  id: 40,
  title: 'Centro de producción integral con modos y alarmas',
  level: 'Maestría',
  time: 180,
  scenario: 'En una celda flexible, un depósito alimenta una llenadora de latas sobre cinta. Un brazo robótico transfiere la lata a un elevador de pallets que la transporta al almacén superior con modos de trabajo y alarmas.',
  objective: 'Coordina la integración total de fluidos, transporte, cinemática de brazo y elevador con modos seguro y manual.',
  goals: [
    'El depósito se llena automáticamente mediante la bomba hasta alcanzar el nivel superior.',
    'La válvula envasa cada lata deteniendo la cinta el tiempo preciso y sólo si hay producto.',
    'El brazo robótico recoge la lata y la deposita con suavidad en la cabina del elevador.',
    'El elevador asciende a cota alta y transfiere la unidad hacia la cinta del almacén superior.',
    'El modo manual permite accionar el elevador de forma independiente sólo con el automático apagado.',
    'El paro de emergencia provoca el repliegue y desconexión inmediata de todos los elementos.',
  ],
  concepts: [
    'Integración multitecnológica de planta',
    'Interbloqueos cinemáticos cruzados',
    'Convivencia de modos automático y manual',
    'Seguridad intrínseca ante fallos',
  ],
  roles: {
    INICIO: 'Pulsador de marcha para habilitar el centro de producción integral.',
    PARO: 'Pulsador normalmente cerrado para interrupción operativa de la celda.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte total.',
    AUTO_MANUAL: 'Selector de régimen: 1 para modo automático y 0 para modo manual.',
    REARMAR: 'Pulsador normalmente abierto para reponer alarmas de la instalación.',
    MANUAL_SUBIR: 'Pulsador para ordenar el ascenso manual del elevador en modo ajuste.',
    MANUAL_BAJAR: 'Pulsador para ordenar el descenso manual del elevador en modo ajuste.',
    TK_BAJO: 'Sensor de nivel mínimo que confirma reserva suficiente en el depósito.',
    TK_ALTO: 'Sensor de nivel máximo que detiene la bomba de alimentación.',
    S_ESTACION: 'Sensor fotoeléctrico que posiciona la lata bajo la válvula de llenado.',
    S_BRAZO: 'Sensor fotoeléctrico de fin de cinta que señala la llegada al brazo.',
    BRAZO_RET: 'Final de carrera inductivo que confirma el brazo en posición de reposo.',
    BRAZO_EXT: 'Final de carrera inductivo que confirma el brazo en descarga sobre el elevador.',
    LIFT_BAJO: 'Final de carrera que detecta la cabina del elevador en cota inferior.',
    LIFT_ALTO: 'Final de carrera que detecta la cabina del elevador en cota superior.',
    LIFT_PRESENCIA: 'Sensor óptico de carga montado en la plataforma del elevador.',
    RACK_LLENO: 'Sensor que indica la capacidad completa del depósito de almacenamiento.',
    BANDA_A: 'Contactor de potencia de la cinta transportadora inferior de envasado.',
    B1: 'Contactor trifásico de la bomba de llenado del depósito de producto.',
    V_LLENADO: 'Electroválvula de dosificación de líquido hacia las latas en estación.',
    BRAZO_AVANCE: 'Electroválvula de avance angular del brazo hacia el elevador.',
    BRAZO_RETORNO: 'Electroválvula de retorno del brazo robótico hacia la cinta.',
    BRAZO_PINZA: 'Electroválvula de accionamiento neumático de la pinza del manipulador.',
    LIFT_SUBIR: 'Contactor de subida del motor del elevador de pallets.',
    LIFT_BAJAR: 'Contactor de bajada del motor del elevador de pallets.',
    BANDA_B: 'Contactor de la cinta transportadora superior hacia el almacén.',
    TORRE: 'Luz roja de la torreta de señalización: paro de emergencia o alarma.',
    TORRE_VERDE: 'Luz verde de la torreta: producción automática en curso normal.',
    TORRE_AMBAR: 'Luz ámbar de la torreta: bomba en marcha o celda en modo manual.',
    BUZZER: 'Avisador acústico para alertas operativas y almacén colmado.',
    LATAS: 'Visualizador numérico que totaliza las latas envasadas en la sesión.',
    PALLETS: 'Visualizador numérico que totaliza los pallets ingresados al almacén.',
  },
  hints: [
    'Asegúrate de que la válvula de envasado sólo abra si el sensor de nivel mínimo del depósito está satisfecho.',
    'El elevador jamás debe ascender antes de que el brazo haya soltado la carga y retornado a su final de carrera.',
    'En modo manual, los pulsadores de subida y bajada sólo deben operar con el selector de automático apagado.',
  ],
  trouble: [
    'La válvula vierte líquido en vacío: añade la condición de depósito con producto suficiente.',
    'El elevador choca con el brazo: interbloquea la subida del elevador con la confirmación de reposo del manipulador.',
    'El elevador se mueve en manual durante la producción: comprueba que el modo manual esté subordinado al selector.',
  ],
  questions: [
    '¿Por qué en una celda integrada la cinemática del manipulador y del elevador debe interbloquearse rígidamente?',
    '¿Cuál es la razón de impedir el vertido de producto si el depósito se encuentra por debajo del nivel mínimo?',
    '¿Por qué los mandos manuales deben quedar totalmente deshabilitados mientras el modo automático esté seleccionado?',
  ],
  startState: 'Centro en reposo, depósito vacío, actuadores en reposo y selector en automático.',
  endState: 'Producto dosificado, lote almacenado en nivel superior y celda lista para nueva orden.',

  scene(S) {
    S.note('PUPITRE DE CONTROL GENERAL Y MODOS', 40, 20, 800);
    S.switch('AUTO_MANUAL', '%I0.3', 60, 70);
    S.button('INICIO', '%I0.0', 160, 70);
    S.nc('PARO', '%I0.1', 260, 70);
    S.estop('EMERGENCIA', '%I0.2', 360, 70);
    S.button('REARMAR', '%I0.4', 460, 70);
    S.button('MANUAL_SUBIR', '%I0.5', 560, 70);
    S.button('MANUAL_BAJAR', '%I0.6', 660, 70);

    S.add('tower', 'TORRE', '%Q1.1', 780, 40, { greenAddress: '%Q1.2', amberAddress: '%Q1.3' });
    S.sym('%Q1.1', 'TORRE');
    S.sym('%Q1.2', 'TORRE_VERDE');
    S.sym('%Q1.3', 'TORRE_AMBAR');
    S.add('buzzer', 'BUZZER', '%Q1.4', 880, 50);

    S.note('TOTALIZADORES DE PRODUCCIÓN', 40, 160, 400);
    S.add('score_display', 'LATAS', 'C0', 60, 200, { width: 110, height: 70 });
    S.add('score_display', 'PALLETS', 'C1', 200, 200, { width: 110, height: 70 });

    S.note('ALIMENTACIÓN Y DOSIFICACIÓN DE FLUIDO', 40, 300, 500);
    const srcAzul = S.add('water_source', 'AZUL', '', 60, 350, { fluid: 'blue' });
    const bomba = S.add('pump', 'B1', '%Q0.1', 0, 0);
    S.dock(bomba, 'in', srcAzul, 'out');

    const tkProd = S.add('tank', 'PRODUCTO', '', 0, 0, {
      width: 170,
      height: 220,
      capacity: 100,
      level: 0,
      low: 25,
      high: 80,
      lowAddress: '%I1.0',
      highAddress: '%I1.1',
      reverseAddress: '%Q0.2',
    });
    S.sym('%I1.0', 'TK_BAJO');
    S.sym('%I1.1', 'TK_ALTO');
    S.sym('%Q0.2', 'V_LLENADO');
    S.dock(bomba, 'out', tkProd, 'in');

    S.note('TREN DE ENVASADO, TRANSFERENCIA Y ELEVACIÓN', 40, 590, 800);
    const cvA = S.add('conveyor', 'BANDA_A', '%Q0.0', 60, 680, { width: 440, height: 90, speed: 100, loop: false });
    const disp = S.add('dispenser', 'LATAS', '', 0, 0, { dispenseInterval: 3, dispenseLimit: 4, dispenseColorMode: 'carton' });
    S.mount(disp, cvA, 40);

    const sEstacion = S.add('sensor', 'S_ESTACION', '%I1.2', 0, 0);
    S.mount(sEstacion, cvA, 200);

    const sBrazo = S.add('sensor', 'S_BRAZO', '%I1.3', 0, 0);
    S.mount(sBrazo, cvA, 390);

    S.add('arm', 'BRAZO', '%Q0.3', 394, 620, {
      width: 280,
      height: 180,
      reverseAddress: '%Q0.4',
      gripAddress: '%Q0.5',
      lowAddress: '%I1.4',
      highAddress: '%I1.5',
      rotation: -90,
      angle: 180,
      travel: 1.2,
    });
    S.sym('%Q0.3', 'BRAZO_AVANCE');
    S.sym('%Q0.4', 'BRAZO_RETORNO');
    S.sym('%Q0.5', 'BRAZO_PINZA');
    S.sym('%I1.4', 'BRAZO_RET');
    S.sym('%I1.5', 'BRAZO_EXT');

    const lift = S.add('pallet_lift', 'ELEVADOR', '%Q0.6', 640, 460, {
      width: 200,
      height: 300,
      reverseAddress: '%Q0.7',
      lowAddress: '%I1.6',
      highAddress: '%I1.7',
      travel: 1.5,
      presenceAddress: '%I2.0',
    });
    S.sym('%Q0.6', 'LIFT_SUBIR');
    S.sym('%Q0.7', 'LIFT_BAJAR');
    S.sym('%I1.6', 'LIFT_BAJO');
    S.sym('%I1.7', 'LIFT_ALTO');
    S.sym('%I2.0', 'LIFT_PRESENCIA');

    const cvB = S.add('conveyor', 'BANDA_B', '%Q1.0', 0, 0, { width: 300, height: 90, speed: 100 });
    S.dock(lift, 'out', cvB, 'in');

    const rack = S.add('rack', 'DEPOSITO', '', 0, 0, { width: 220, height: 220, slots: 4, fullAddress: '%I2.1' });
    S.dock(cvB, 'out', rack, 'in');
    S.sym('%I2.1', 'RACK_LLENO');
  },

  reference(L) {
    programa(L);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Comprobaremos la celda integrada: llenado de producto, envasado, brazo robot y elevador de pallets.',
    ready: 'Coloca el selector en automático, seta lista y pulsa SIMULAR para iniciar la supervisión.',
    steps: [
      {
        id: 'habilitar-auto',
        title: 'Verificación de modo automático',
        say: 'Acciona el selector AUTO_MANUAL a posición 1 para operar en modo automático.',
        act: { toggle: 'AUTO_MANUAL' },
        expect: { sig: 'AUTO_MANUAL', is: true },
        within: 2,
        ok: '¡Modo automático activo! Preparado para la secuencia general.',
        fail: 'No activaste el modo automático en el selector.',
        note: 'El modo automático habilita el control secuencial coordinado de toda la celda.',
        avoid: 'La máquina no debe arrancar sin la orden formal de inicio.',
      },
      {
        id: 'arranque-llenado',
        title: 'Arranque de bomba de producto',
        say: 'Pulsa el botón INICIO para poner en marcha el llenado del depósito.',
        act: { press: 'INICIO' },
        expect: { all: [{ sig: 'B1', is: true }, { sig: 'TORRE.greenAddress', is: true }] },
        within: 2,
        ok: '¡Bomba B1 en marcha! Llenando el depósito con fluido azul.',
        fail: 'Pulsé INICIO y la bomba no arrancó.',
        note: 'La bomba introduce producto desde la fuente hasta alcanzar el nivel alto del tanque.',
        avoid: 'La válvula de envasado no debe abrir mientras el tanque esté vacío.',
      },
      {
        id: 'tanque-lleno',
        title: 'Corte por nivel alto de depósito',
        say: 'Observa el nivel del depósito: al alcanzar la cota alta la bomba frena.',
        act: { none: true },
        expect: { all: [{ sig: 'PRODUCTO.highAddress', is: true }, { sig: 'B1', is: false }] },
        within: 8,
        ok: '¡Depósito en cota máxima! Bomba apagada sin rebose.',
        fail: 'El tanque no alcanzó el nivel alto o la bomba no paró.',
        note: 'El sensor de nivel superior desconecta la bomba evitando derrames en planta.',
        avoid: 'El líquido no debe desbordarse por la parte superior.',
      },
      {
        id: 'avance-lata',
        title: 'Llegada de lata a la envasadora',
        say: 'La lata avanza por la cinta inferior hasta posicionarse bajo la válvula.',
        act: { none: true },
        expect: { all: [{ sig: 'S_ESTACION', is: true }, { sig: 'PRODUCTO.reverseAddress', is: true }, { sig: 'BANDA_A', is: false }] },
        within: 8,
        ok: '¡Lata centrada y válvula de llenado abierta dosificando!',
        fail: 'La lata no llegó a la estación o la válvula no abrió.',
        note: 'El sensor de estación detiene la cinta y abre la dosificadora de líquido.',
        avoid: 'La cinta no debe continuar avanzando durante la dosificación.',
      },
      {
        id: 'fin-envasado',
        title: 'Cierre de válvula y reanudación',
        say: 'Tras completar la dosis, la válvula cierra y la lata avanza hacia el brazo.',
        act: { none: true },
        expect: { all: [{ sig: 'PRODUCTO.reverseAddress', is: false }, { sig: 'BANDA_A', is: true }] },
        within: 4,
        ok: '¡Lata dosificada! Válvula cerrada y cinta reanudando marcha.',
        fail: 'La válvula no cerró o la cinta no continuó el avance.',
        note: 'Al concluir el tiempo de vertido la válvula corta y el producto viaja hacia el robot.',
        avoid: 'No verter producto con la lata en movimiento.',
      },
      {
        id: 'sujecion-brazo',
        title: 'Toma y avance del brazo robótico',
        say: 'En el sensor final, el brazo aprieta la pinza y gira hacia el elevador.',
        act: { none: true },
        expect: { all: [{ sig: 'BRAZO.gripAddress', is: true }, { sig: 'BRAZO.highAddress', is: true }] },
        within: 6,
        ok: '¡Lata sujeta y brazo extendido sobre el elevador!',
        fail: 'El brazo no tomó la pieza o no avanzó hacia el elevador.',
        note: 'El manipulador recoge la unidad de la cinta y la posiciona en la cabina del elevador.',
        avoid: 'El elevador no debe subir antes de que el brazo termine la entrega.',
      },
      {
        id: 'transferencia-elevador',
        title: 'Entrega en elevador y retorno de brazo',
        say: 'El brazo suelta la lata en el elevador y regresa a su reposo.',
        act: { none: true },
        expect: { all: [{ sig: 'BRAZO.lowAddress', is: true }, { sig: 'ELEVADOR.presenceAddress', is: true }] },
        within: 4,
        ok: '¡Brazo replegado en reposo y carga confirmada en el elevador!',
        fail: 'El brazo no regresó o el elevador no detectó la carga.',
        note: 'El sensor de presencia en la plataforma valida la transferencia antes de subir.',
        avoid: 'El elevador no debe ascender con el brazo aún extendido.',
      },
      {
        id: 'subida-elevador',
        title: 'Ascenso del elevador de pallets',
        say: 'El elevador asciende con la carga hasta alcanzar la cota superior.',
        act: { none: true },
        expect: { all: [{ sig: 'ELEVADOR.highAddress', is: true }, { sig: 'ELEVADOR', is: false }] },
        within: 5,
        ok: '¡Elevador en cota superior listo para desalojar!',
        fail: 'El elevador no subió o no alcanzó el nivel superior.',
        note: 'El motor vertical traslada el pallet hasta la altura de la cinta de almacenamiento.',
        avoid: 'No intentar subir si la carga no está asegurada.',
      },
      {
        id: 'entrega-rack',
        title: 'Descarga en cinta superior y retorno',
        say: 'La lata pasa a la cinta superior y el elevador desciende a reposo.',
        act: { none: true },
        expect: { all: [{ sig: 'BANDA_B', is: true }, { sig: 'ELEVADOR.lowAddress', is: true }] },
        within: 6,
        ok: '¡Lata transferida al almacén y elevador en planta baja!',
        fail: 'La cinta superior no operó o el elevador no bajó.',
        note: 'La cinta B introduce la pieza en el rack y la cabina desciende para el siguiente ciclo.',
        avoid: 'El elevador no debe quedarse varado arriba.',
      },
      {
        id: 'paro-emergencia',
        title: 'Prueba de corte por emergencia',
        say: 'Acciona la seta de PARO DE EMERGENCIA para probar la seguridad total.',
        act: { press: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: false }, { sig: 'BANDA_A', is: false }, { sig: 'TORRE', is: true }] },
        within: 2,
        ok: '¡Parada de emergencia ejecutada! Celda completamente desenergizada.',
        fail: 'La emergencia no desconectó los elementos de la celda.',
        note: 'La seta de emergencia interrumpe la potencia de todos los actuadores del centro.',
        avoid: 'Ningún movimiento debe continuar bajo corte de emergencia.',
      },
      {
        id: 'rearme-emergencia',
        title: 'Desenclave y reposo general',
        say: 'Desenclava la seta de emergencia para devolver la instalación al reposo.',
        act: { release: 'EMERGENCIA' },
        expect: { sig: 'EMERGENCIA', is: true },
        within: 2,
        ok: '¡Seta desenclavada! Celda en reposo seguro. ¡Prueba superada con honores!',
        fail: 'La celda arrancó de golpe al desenclavar la seta.',
        note: 'La reposición de la seta restablece la seguridad sin generar maniobras intempestivas.',
        avoid: 'No arrancar sin pulsar inicio expresamente.',
      },
    ],
    rules: [
      {
        id: 'drain-empty',
        when: { all: [{ sig: 'PRODUCTO.reverseAddress', is: true }, { sig: 'PRODUCTO.lowAddress', is: false }] },
        for: 0.1,
        say: '¡Válvula abierta sin producto! El depósito está vacío y entra aire al circuito.',
        severity: 'danger',
        mood: 'angry',
        target: 'PRODUCTO',
      },
    ],
  },

  variants: {
    'envasar-sin-producto': {
      expectShout: 'drain-empty',
      program(L) {
        programa(L, 'envasar-sin-producto');
      },
    },
  },
};
