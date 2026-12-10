/* P36 · Cuarto frío con anti-ciclado y deshielo. */

function programa(L, falla = '') {
  const mSeguro = L.m();
  const mAlarmaPuerta = L.m();
  const mDeshielo = L.m();
  const mDemandaFrio = L.m();
  const mResetCiclos = L.m();

  // Enclavamiento de seguridad general
  L.coil(mSeguro, ['@EMERGENCIA']);

  // Vigilante de puerta abierta: retardo de 3.5 s antes de disparar alarma
  L.ton('T1.0', [['@PUERTA']], 3500);

  // Retención de alarma de puerta: exige cerrar puerta y pulsar rearme
  L.coil(mAlarmaPuerta,
    [mSeguro, 'T1.0'],
    [mSeguro, mAlarmaPuerta, '@PUERTA'],
    [mSeguro, mAlarmaPuerta, '!@REARME_ALARMA']
  );

  // Deshielo: activo por tiempo de 3.5 s
  L.ton('T1.1', [[mDeshielo]], 3500);
  L.coil(mResetCiclos, ['T1.1']);
  L.coil(mDeshielo,
    [mSeguro, 'C0', '!' + mResetCiclos],
    [mSeguro, mDeshielo, '!T1.1']
  );

  // Registro de arranques del compresor para mandar deshielo al tercer ciclo
  L.ctu('C0', [['@COMPRESOR']], 3, mResetCiclos);

  // Demanda de frío autorizada
  L.coil(mDemandaFrio,
    [mSeguro, '@PARO_GENERAL', '@HABILITAR_FRIO', '@TERMOSTATO', '!' + mAlarmaPuerta, '!' + mDeshielo]
  );

  // Anti-ciclado: retardo de reposo de 3.5 s tras la parada del compresor
  L.tof('T1.2', [['@COMPRESOR']], 3500);

  // Mando del compresor frigorífico
  if (falla === 'sin-anti-ciclado') {
    L.coil('@COMPRESOR', [mDemandaFrio]);
  } else {
    L.coil('@COMPRESOR',
      [mDemandaFrio, '!T1.2'],
      [mDemandaFrio, '@COMPRESOR']
    );
  }

  // Ventilador del evaporador: barrido posterior de 2.5 s tras detener el compresor
  L.tof('T1.3', [[mSeguro, '@COMPRESOR']], 2500);
  L.coil('@VENTILADOR_EVAP', [mSeguro, '!' + mDeshielo, 'T1.3']);

  // Resistencia eléctrica de deshielo
  L.coil('@DESHIELO', [mSeguro, mDeshielo]);

  // Alarma acústica por puerta abierta prolongada
  L.coil('@ALARMA_PUERTA', [mSeguro, mAlarmaPuerta]);

  // Torre de señalización
  L.coil('@TORRE', ['!@EMERGENCIA'], [mSeguro, mAlarmaPuerta]);
  L.coil('@TORRE_VERDE', [mSeguro, '@COMPRESOR', '!' + mAlarmaPuerta]);
  L.coil('@TORRE_AMBAR', [mSeguro, mDeshielo], [mSeguro, 'T1.2', '!@COMPRESOR']);
}

module.exports = {
  id: 36,
  title: 'Cuarto frío con anti-ciclado y deshielo',
  level: 'Maestría',
  time: 130,
  scenario: 'En una cámara frigorífica industrial, el compresor debe protegerse contra arranques sucesivos, vigilarse la puerta abierta y ejecutarse un deshielo cada tres ciclos.',
  objective: 'Diseña la protección anti-ciclado del compresor, el barrido del evaporador y el deshielo periódico.',
  goals: [
    'El compresor arranca cuando se demanda frío y el interruptor general está habilitado.',
    'Al detenerse el compresor, debe respetarse un intervalo de espera antes de autorizar un nuevo arranque.',
    'El ventilador del evaporador prolonga su marcha unos segundos tras apagarse el compresor.',
    'Dejar la puerta abierta demasiado tiempo dispara la alarma sonora y detiene el compresor hasta su rearme.',
    'Cada tres ciclos de refrigeración se activa la resistencia de deshielo con el compresor detenido.',
    'El paro de emergencia interrumpe inmediatamente el compresor, la ventilación y el deshielo.',
  ],
  concepts: [
    'Protección anti-ciclado de motores',
    'Barrido térmico del evaporador',
    'Retención de alarma de seguridad',
    'Ciclo periódico de deshielo',
  ],
  roles: {
    HABILITAR_FRIO: 'Interruptor rotativo de habilitación general de la instalación frigorífica.',
    TERMOSTATO: 'Contacto del termostato de ambiente que solicita producción de frío en la cámara.',
    PUERTA: 'Final de carrera de la puerta del cuarto frío para detección de apertura.',
    REARME_ALARMA: 'Pulsador normalmente abierto para reponer la alarma acústica tras cerrar la puerta.',
    PARO_GENERAL: 'Pulsador normalmente cerrado de paro operativo de la cámara frigorífica.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte total de energía.',
    COMPRESOR: 'Contactor trifásico de potencia del motocompresor de refrigeración.',
    VENTILADOR_EVAP: 'Contactor del motor de ventilación forzada del evaporador interno.',
    DESHIELO: 'Contactor que energiza la resistencia eléctrica para deshielo del serpentín.',
    ALARMA_PUERTA: 'Avisador acústico que alerta de apertura excesiva de la puerta frigorífica.',
    TORRE: 'Luz roja de la torre indicadora de corte de emergencia o alarma retenida.',
    TORRE_VERDE: 'Luz verde de la torre indicadora de refrigeración activa en la cámara.',
    TORRE_AMBAR: 'Luz ámbar de la torre indicadora de espera anti-ciclado o deshielo en marcha.',
    CICLOS: 'Pantalla digital que registra los ciclos acumulados antes del deshielo.',
  },
  hints: [
    'Comprueba el tiempo de reposo del compresor: un motor térmico no debe volver a arrancar de inmediato tras apagarse.',
    'La alarma de puerta no debe sonar por aperturas breves de carga, pero debe exigir reconocimiento manual si se prolonga.',
    'Durante el deshielo el compresor y el ventilador deben permanecer totalmente apagados para no calentar la cámara.',
  ],
  trouble: [
    'El compresor arranca al instante tras un paro: comprueba la condición de retardo de reposo antes de admitir la marcha.',
    'La alarma no se apaga tras cerrar la puerta: recuerda accionar el pulsador de rearme para confirmar el despeje.',
    'El ventilador se detiene al mismo tiempo que el compresor: incorpora una prolongación de marcha para recuperar frío remanente.',
  ],
  questions: [
    '¿Por qué un compresor frigorífico requiere un tiempo mínimo de reposo entre dos arranques sucesivos?',
    '¿Cuál es la función del barrido posterior del ventilador del evaporador una vez detenido el compresor?',
    '¿Por qué el ventilador debe estar apagado mientras la resistencia de deshielo está energizada?',
  ],
  startState: 'Cámara en reposo, puerta cerrada, instalación habilitada y sin demanda de frío.',
  endState: 'Ciclos de refrigeración cumplidos, deshielo ejecutado y cámara en temperatura de consigna.',

  scene(S) {
    S.note('CONTROL DE CÁMARA FRIGORÍFICA', 40, 30, 720);
    S.switch('HABILITAR_FRIO', '%I0.0', 60, 90);
    S.switch('TERMOSTATO', '%I0.1', 170, 90);
    S.switch('PUERTA', '%I0.2', 280, 90);
    S.button('REARME_ALARMA', '%I0.3', 390, 90);
    S.nc('PARO_GENERAL', '%I0.4', 500, 90);
    S.estop('EMERGENCIA', '%I0.5', 610, 90);

    S.add('tower', 'TORRE', '%Q0.4', 740, 60, { greenAddress: '%Q0.5', amberAddress: '%Q0.6' });
    S.sym('%Q0.4', 'TORRE');
    S.sym('%Q0.5', 'TORRE_VERDE');
    S.sym('%Q0.6', 'TORRE_AMBAR');

    S.add('buzzer', 'ALARMA_PUERTA', '%Q0.3', 850, 70);
    S.add('score_display', 'CICLOS', 'C0', 970, 65, { width: 120, height: 80 });

    S.note('EQUIPOS DE REFRIGERACIÓN Y EVAPORACIÓN', 40, 240, 800);
    S.add('motor', 'COMPRESOR', '%Q0.0', 100, 360);
    S.add('motor', 'VENTILADOR_EVAP', '%Q0.1', 340, 360);
    S.lamp('DESHIELO', '%Q0.2', 580, 360, '#ff9800');
  },

  reference(L) {
    programa(L);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Comprobaremos la cámara frigorífica: enfriamiento, anti-ciclado, alarma de puerta y deshielo automático.',
    ready: 'Verifica los selectores en reposo, seta desenclavada y pulsa SIMULAR para iniciar la inspección.',
    steps: [
      {
        id: 'habilitar-camara',
        title: 'Habilitación de la cámara',
        say: 'Acciona el selector HABILITAR_FRIO para dar permiso de funcionamiento.',
        act: { toggle: 'HABILITAR_FRIO' },
        expect: { sig: 'HABILITAR_FRIO', is: true },
        within: 2,
        ok: '¡Cámara habilitada para operación frigorífica!',
        fail: 'No activaste el selector de habilitación.',
        note: 'La habilitación general autoriza el control automático según las solicitudes del termostato.',
        avoid: 'El compresor no debe arrancar sin demanda de frío.',
      },
      {
        id: 'demanda-frio-1',
        title: 'Petición de refrigeración',
        say: 'Acciona el TERMOSTATO para pedir frío en la cámara.',
        act: { toggle: 'TERMOSTATO' },
        expect: { all: [{ sig: 'COMPRESOR', is: true }, { sig: 'VENTILADOR_EVAP', is: true }, { sig: 'TORRE.greenAddress', is: true }] },
        within: 3,
        ok: '¡Compresor y ventilador en marcha! Luz verde activa.',
        fail: 'El termostato pidió frío pero los motores no arrancaron.',
        note: 'Con demanda de frío arrancan el compresor y la ventilación del evaporador para enfriar la nave.',
        avoid: 'La resistencia de deshielo no debe encender durante el enfriamiento.',
      },
      {
        id: 'corte-termostato-1',
        title: 'Consigna alcanzada y barrido',
        say: 'Abre el TERMOSTATO: el compresor para y el ventilador hace barrido.',
        act: { toggleOff: 'TERMOSTATO' },
        expect: { all: [{ sig: 'COMPRESOR', is: false }, { sig: 'VENTILADOR_EVAP', is: true }] },
        within: 3,
        ok: '¡Compresor detenido y ventilador en barrido de recuperación!',
        fail: 'El compresor no apagó o el ventilador cortó de golpe.',
        note: 'Al alcanzar la temperatura el compresor apaga y el ventilador evacúa el frío restante.',
        avoid: 'El compresor no debe arrancar de inmediato tras parar.',
      },
      {
        id: 'prueba-anti-ciclado',
        title: 'Prueba de bloqueo anti-ciclado',
        say: 'Vuelve a pedir frío de inmediato: el compresor debe esperar su retardo.',
        act: { toggle: 'TERMOSTATO' },
        expect: { all: [{ sig: 'TERMOSTATO', is: true }, { sig: 'COMPRESOR', is: false }] },
        within: 2,
        ok: '¡Protección activa! El compresor respeta su tiempo de reposo.',
        fail: 'El compresor arrancó de golpe sin respetar el anti-ciclado.',
        note: 'El retardo de reposo impide averías mecánicas por contrapresión en el circuito.',
        avoid: 'No permitas arranques instantáneos tras una parada.',
      },
      {
        id: 'arranque-tras-espera',
        title: 'Arranque tras reposo térmico',
        say: 'Espera que concluya el retardo de reposo: el compresor arrancará solo.',
        act: { none: true },
        expect: { sig: 'COMPRESOR', is: true },
        within: 4,
        ok: '¡Tiempo de reposo cumplido! El compresor reanuda la marcha.',
        fail: 'El retardo concluyó y el compresor no arrancó.',
        note: 'Superado el intervalo de seguridad el motocompresor se conecta normalmente.',
        avoid: 'El compresor no debe quedarse bloqueado para siempre.',
      },
      {
        id: 'apertura-puerta',
        title: 'Apertura de puerta frigorífica',
        say: 'Abre la PUERTA de la cámara y observa el tiempo de aviso.',
        act: { toggle: 'PUERTA' },
        expect: { sig: 'PUERTA', is: true },
        within: 2,
        ok: '¡Puerta abierta! Vigilante de seguridad temporizando.',
        fail: 'No abriste el interruptor de puerta.',
        note: 'Aperturas breves están permitidas para entrada y salida de personal.',
        avoid: 'La alarma no debe sonar de inmediato con una apertura breve.',
      },
      {
        id: 'disparo-alarma-puerta',
        title: 'Disparo de alarma por puerta abierta',
        say: 'Mantén la puerta abierta: la sirena suena y el compresor corta.',
        act: { none: true },
        expect: { all: [{ sig: 'ALARMA_PUERTA', is: true }, { sig: 'COMPRESOR', is: false }, { sig: 'TORRE', is: true }] },
        within: 5,
        ok: '¡Alarma activada y compresor apagado por seguridad térmica!',
        fail: 'Pasó el tiempo y la alarma no sonó o el compresor siguió prendido.',
        note: 'Una puerta abierta prolongada introduce humedad y calor; el control detiene el equipo.',
        avoid: 'El compresor no debe trabajar con la puerta abierta.',
      },
      {
        id: 'cerrar-y-rearmar',
        title: 'Cierre de puerta y rearme manual',
        say: 'Cierra la PUERTA y pulsa REARME_ALARMA para normalizar.',
        act: { all: [{ toggleOff: 'PUERTA' }, { press: 'REARME_ALARMA', after: 0.5 }] },
        expect: { all: [{ sig: 'PUERTA', is: false }, { sig: 'ALARMA_PUERTA', is: false }] },
        within: 3,
        ok: '¡Alarma borrada y cámara normalizada!',
        fail: 'Cerraste la puerta pero la alarma no se borró con el rearme.',
        note: 'El operario debe confirmar el cierre de la cámara para restablecer el servicio.',
        avoid: 'La alarma no debe cancelarse sola con la puerta aún abierta.',
      },
      {
        id: 'deshielo-automatico',
        title: 'Ciclo periódico de deshielo',
        say: 'Al acumular tres ciclos de marcha se conecta la resistencia de deshielo.',
        act: { none: true },
        expect: { all: [{ sig: 'DESHIELO', is: true }, { sig: 'COMPRESOR', is: false }, { sig: 'VENTILADOR_EVAP', is: false }] },
        within: 6,
        ok: '¡Deshielo activo! Resistencia encendida y motores en reposo.',
        fail: 'No se activó el deshielo tras los ciclos previstos.',
        note: 'La resistencia funde la escarcha acumulada en las aletas del evaporador.',
        avoid: 'El ventilador no debe soplar aire caliente durante el deshielo.',
      },
      {
        id: 'fin-deshielo',
        title: 'Retorno a frío tras deshielo',
        say: 'Concluido el deshielo, la cámara reanuda el enfriamiento.',
        act: { none: true },
        expect: { all: [{ sig: 'DESHIELO', is: false }, { sig: 'COMPRESOR', is: true }] },
        within: 5,
        ok: '¡Deshielo concluido con éxito! Compresor enfriando nuevamente.',
        fail: 'El deshielo no terminó o el compresor no volvió a arrancar.',
        note: 'El ciclo normal se reanuda automáticamente tras el tiempo de descongelación.',
        avoid: 'La resistencia no debe permanecer encendida indefinidamente.',
      },
      {
        id: 'paro-emergencia',
        title: 'Prueba de corte por emergencia',
        say: 'Acciona la seta de PARO DE EMERGENCIA en plena refrigeración.',
        act: { press: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: false }, { sig: 'COMPRESOR', is: false }, { sig: 'TORRE', is: true }] },
        within: 2,
        ok: '¡Parada instantánea por emergencia! Todo cortado.',
        fail: 'Pulsé la emergencia y los equipos continuaron funcionando.',
        note: 'La emergencia retira de inmediato la alimentación de todas las salidas.',
        avoid: 'Ninguna salida debe mantenerse energizada bajo emergencia.',
      },
      {
        id: 'rearme-emergencia',
        title: 'Desenclave y reposo seguro',
        say: 'Desenclava la seta de emergencia para devolver la instalación al reposo.',
        act: { release: 'EMERGENCIA' },
        expect: { sig: 'EMERGENCIA', is: true },
        within: 2,
        ok: '¡Seta liberada! Instalación en reposo seguro. ¡Prueba superada!',
        fail: 'La cámara arrancó sola al desenclavar la seta.',
        note: 'La liberación de la emergencia no debe originar arranques intempestivos.',
        avoid: 'No arrancar sin intervención deliberada.',
      },
    ],
    rules: [
      {
        id: 'deshielo-con-ventilador',
        when: { all: [{ sig: 'DESHIELO', is: true }, { sig: 'VENTILADOR_EVAP', is: true }] },
        for: 0.1,
        say: '¡Peligro térmico! El ventilador está soplando con la resistencia de deshielo encendida.',
        severity: 'danger',
        mood: 'angry',
        target: 'VENTILADOR_EVAP',
      },
    ],
  },

  variants: {
    'sin-anti-ciclado': {
      expectFail: true,
      program(L) {
        programa(L, 'sin-anti-ciclado');
      },
    },
  },
};
