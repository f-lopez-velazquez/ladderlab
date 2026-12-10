/* P08 · Conteo de cajas por lote. Programa de referencia PRIVADO. */
module.exports = {
  id: 8,
  title: 'Conteo de cajas por lote',
  level: 'Intermedio',
  time: 60,
  scenario: 'En la zona de empaque final, una banda transporta cajas hacia el contenedor de despacho. La máquina debe agrupar lotes de exactamente 4 cajas y detenerse para que el operario cierre el paquete.',
  objective: 'Controla la banda para contar lotes de 4 cajas con aviso acústico y torreta, deteniendo la marcha hasta que el operario reinicie el ciclo.',
  goals: [
    'Con el selector LÍNEA activo, la banda corre y la torreta enciende la luz verde indicando línea en marcha.',
    'Cada caja que cruza el sensor de paso incrementa el conteo en una unidad y enciende la luz ámbar mientras se procesa el lote.',
    'Al completar la cuarta caja, la banda se detiene de inmediato, suena una alarma de 2 segundos y la torreta cambia a rojo.',
    'Al pulsar REINICIAR, el conteo vuelve a cero, se apaga la luz roja y la banda queda lista para el siguiente paquete.',
    'Si se desactiva el selector LÍNEA en cualquier momento, la banda se detiene y no se admiten nuevos avances.',
  ],
  concepts: ['Contador por flanco', 'Memoria de lote completo', 'Temporizador de aviso'],
  roles: {
    SW_LINEA: 'Selector de marcha general: habilita la operación de la banda y el proceso de empaque.',
    PB_RESET: 'Pulsador de reinicio: borra el conteo actual y apaga el aviso de lote completado.',
    SE_PASO: 'Sensor óptico de paso: detecta el cruce de cada caja a la mitad de la banda.',
    M1_BANDA: 'Contactor del motor trifásico que acciona la banda transportadora de empaque.',
    TL_VERDE: 'Luz verde de la torreta: indica que la línea está activa y la banda en marcha.',
    TL_AMBAR: 'Luz ámbar de la torreta: indica que el lote está en proceso y contando cajas.',
    TL_ROJO: 'Luz roja de la torreta: indica que el lote de 4 cajas está completo y la banda detenida.',
    CUENTA_LOTE: 'Marcador que muestra el valor actual del contador C0: avanza una unidad por caja y vuelve a cero al reiniciar.',
    BZ_AVISO: 'Sirena acústica de aviso: emite una señal sonora de 2 segundos al completar el lote.',
  },
  hints: [
    'El sensor no cuenta por sí solo: en el editor añade un contador ascendente CTU, selecciona SE_PASO como entrada de conteo, objetivo 4 y PB_RESET como reinicio. Cada cambio de 0 a 1 suma una caja; la salida C0 vale 1 al llegar a 4.',
    'Separa la condición de lote completo en una memoria propia para frenar la banda y disparar la alarma de dos segundos sin perder la cuenta.',
    'Comprueba que al pulsar REINICIAR la cuenta vuelva a cero, la alarma permanezca en silencio y la banda pueda iniciar un nuevo lote.',
  ],
  trouble: [
    'La cuenta se dispara a cuatro con la primera caja: revisa si estás contando por flanco de entrada o por nivel sostenido del sensor.',
    'La banda sigue avanzando después de la cuarta caja: verifica que la señal de lote completo corte la marcha del motor de inmediato.',
    'Al pulsar REINICIAR la banda no arranca: comprueba que el botón de reinicio borre la memoria de lote terminado y limpie la cuenta.',
  ],
  questions: [
    '¿Por qué en procesos de empaque es indispensable detectar el flanco de la señal en lugar del nivel permanente del sensor?',
    '¿Qué problemas operativos ocurrirían si la banda no se detiene exactamente al alcanzar el límite del lote?',
  ],
  startState: 'Banda detenida, cuenta en cero, torreta apagada y tolva abastecida.',
  endState: 'Cuarta caja detectada en la banda, lote completo señalado; tras verificar el reinicio, línea en reposo.',
  scene(S) {
    S.note('LÍNEA DE EMPAQUE · Conteo y control de lotes', 60, 40, 680);
    S.switch('SW_LINEA', '%I0.0', 100, 160);
    S.button('PB_RESET', '%I0.1', 100, 300);
    const belt = S.add('conveyor', 'M1_BANDA', '%Q0.0', 260, 380, { width: 620, height: 112, loop: false, speed: 90 });
    const dsp = S.add('dispenser', 'TOLVA_CAJAS', '', 0, 0, { dispenseLimit: 8, dispenseInterval: 2.5, dispenseColorMode: 'carton' });
    S.mount(dsp, belt, 50);
    const sensor = S.add('sensor', 'SE_PASO', '%I0.2', 0, 0);
    S.mount(sensor, belt, 310);
    const rack = S.add('rack', 'RACK_FINAL', '', 0, 0, { slots: 8 });
    S.dock(belt, 'out', rack, 'in');
    S.add('tower', 'TL_ROJO', '%Q0.3', 1180, 160, { greenAddress: '%Q0.1', amberAddress: '%Q0.2' });
    S.sym('%Q0.1', 'TL_VERDE', 'Luz verde de la torreta: línea en marcha');
    S.sym('%Q0.2', 'TL_AMBAR', 'Luz ámbar de la torreta: conteo en proceso');
    S.add('buzzer', 'BZ_AVISO', '%Q0.4', 1280, 180);
    S.add('score_display','CUENTA_LOTE','C0',1180,360,{width:220,height:130});
  },
  reference(L) {
    const pulse = L.rise('@SE_PASO');
    const mLote = L.m();
    L.ctu('C0', [[pulse]], 4, '@PB_RESET');
    L.set(mLote, ['C0']);
    L.reset(mLote, ['@PB_RESET']);
    L.coil('@M1_BANDA', ['@SW_LINEA', '!' + mLote, '!C0']);
    L.coil('@TL_VERDE', ['@M1_BANDA']);
    L.coil('@TL_AMBAR', ['@SW_LINEA', '!' + mLote, '!C0']);
    L.coil('@TL_ROJO', [mLote]);
    L.tp('T1.0', [[mLote]], 2000);
    L.coil('@BZ_AVISO', ['T1.0']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a verificar el conteo por lote en la línea de empaque. Sigue mis indicaciones.',
    ready: 'Cuando el control de empaque esté listo, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      {
        id: 'reposo-inicial',
        title: 'Inspección en reposo',
        say: 'Revisa que la banda esté quieta y el selector en cero antes de arrancar.',
        act: { none: true },
        expect: { all: [{ sig: 'M1_BANDA', is: false }, { sig: 'SW_LINEA', is: false }] },
        within: 2,
        settle: 0.25,
        ok: 'Todo en orden. La línea está despejada y en reposo.',
        fail: 'La máquina arrancó sola sin haber tocado el selector.',
        note: 'Antes de operar, la planta debe partir en reposo absoluto.',
        avoid: 'No debe haber salidas activas con los mandos en cero.',
      },
      {
        id: 'arranque-linea',
        title: 'Puesta en marcha',
        say: 'Gira el selector LÍNEA para arrancar la banda.',
        act: { toggle: 'SW_LINEA' },
        expect: { all: [{ sig: 'M1_BANDA', is: true }, { sig: 'TL_ROJO.greenAddress', is: true }] },
        within: 2,
        settle: 0.25,
        ok: '¡Banda en marcha y torreta en verde! Ya viene la carga.',
        fail: 'Giré el selector LÍNEA y la banda no arrancó.',
        note: 'Con el selector en uno la banda corre y la torreta enciende en verde.',
        avoid: 'No debe arrancar si el selector no está en posición de marcha.',
      },
      {
        id: 'paro-linea',
        title: 'Pausa con selector',
        say: 'Prueba de mando: regresa el selector LÍNEA a cero para frenar la banda.',
        act: { toggleOff: 'SW_LINEA' },
        expect: { all: [{ sig: 'M1_BANDA', is: false }, { sig: 'TL_ROJO.greenAddress', is: false }] },
        within: 2,
        settle: 0.25,
        ok: 'La banda frenó de inmediato. El selector manda.',
        fail: 'Apagué el selector LÍNEA y la banda siguió caminando.',
        note: 'Al apagar el selector la banda y su luz verde deben cortar al instante.',
        avoid: 'La banda jamás debe seguir corriendo sin el selector activo.',
      },
      {
        id: 'reanudar-linea',
        title: 'Reanudación',
        say: 'Vuelve a poner el selector LÍNEA en uno para continuar el empaque.',
        act: { toggle: 'SW_LINEA' },
        expect: { all: [{ sig: 'M1_BANDA', is: true }, { sig: 'TL_ROJO.greenAddress', is: true }] },
        within: 2,
        settle: 0.25,
        ok: 'Banda en marcha otra vez. Atento al paso de las cajas.',
        fail: 'No volvió a arrancar al reanudar con el selector.',
        note: 'Al reactivar el selector la marcha debe reanudarse.',
        avoid: 'No debe quedarse bloqueada tras una pausa voluntaria.',
      },
      {
        id: 'primera-caja',
        title: 'Paso por el sensor',
        say: 'Mira la banda sin tocar nada: la primera caja debe cruzar el sensor.',
        act: { none: true },
        expect: { sig: 'SE_PASO', is: true },
        within: 8,
        settle: 0.2,
        ok: '¡Sensor activado! La primera caja va en camino.',
        fail: 'Pasó el tiempo y ninguna caja llegó frente al sensor.',
        note: 'La caja activa el sensor al cruzar por su haz.',
        avoid: 'No debe atorarse la caja en la boca de la tolva.',
      },
      {
        id: 'despeje-sensor',
        title: 'Despeje de paso',
        say: 'No toques nada. Espera a que la caja libre el sensor.',
        act: { none: true },
        expect: { sig: 'SE_PASO', is: false },
        within: 4,
        settle: 0.2,
        ok: 'Sensor despejado. La caja siguió su camino al rack.',
        fail: 'La caja se quedó trabada sobre el sensor.',
        note: 'Al avanzar, la caja deja libre el sensor para la siguiente.',
        avoid: 'El sensor no debe quedarse pegado.',
      },
      {
        id: 'lote-completo',
        title: 'Paro por lote completo',
        say: 'Observa el avance: al pasar exactamente cuatro cajas la banda debe frenar.',
        act: { none: true },
        expect: { all: [{ sig: 'M1_BANDA', is: false }, { sig: 'TL_ROJO', is: true }] },
        within: 15,
        settle: 0.3,
        ok: '¡Cuatro cajas exactas! La banda frenó y encendió la luz roja.',
        fail: 'Pasaron cuatro cajas y la banda no frenó, o faltó la luz roja.',
        note: 'Al alcanzar el conteo de cuatro el lote queda completo y la banda se detiene.',
        avoid: 'La banda no debe seguir girando cuando el lote ya se completó.',
      },
      {
        id: 'fin-alarma',
        title: 'Corte de alarma sonora',
        say: 'Escucha la chicharra: debe avisar dos segundos y callarse sola.',
        act: { wait: 2.5 },
        expect: { all: [{ sig: 'BZ_AVISO', is: false }, { sig: 'TL_ROJO', is: true }, { sig: 'M1_BANDA', is: false }] },
        within: 4,
        settle: 0.25,
        ok: 'La chicharra se apagó solita y el rojo sigue fijo.',
        fail: 'La chicharra se quedó pitando o la máquina se descontroló.',
        note: 'El aviso acústico debe ser breve para no aturdir al operador.',
        avoid: 'La chicharra no debe sonar indefinidamente.',
      },
      {
        id: 'corte-linea-lote',
        title: 'Paro con lote lleno',
        say: 'Prueba difícil: apaga el selector LÍNEA para comprobar que la señal de lote lleno se mantiene.',
        act: { toggleOff: 'SW_LINEA' },
        expect: { all: [{ sig: 'M1_BANDA', is: false }, { sig: 'TL_ROJO', is: true }, { sig: 'SW_LINEA', is: false }] },
        within: 2,
        settle: 0.25,
        ok: 'El selector cortó y la torreta roja sigue encendida.',
        fail: 'Apagué el selector y la máquina perdió la señal de lote.',
        note: 'La memoria de lote no debe borrarse al apagar el selector.',
        avoid: 'La luz roja no debe apagarse por mover el selector sin reiniciar.',
      },
      {
        id: 'intento-arranque-bloqueado',
        title: 'Bloqueo sin reiniciar',
        say: 'Vuelve a encender LÍNEA sin pulsar reinicio: la banda debe seguir quieta.',
        act: { toggle: 'SW_LINEA' },
        expect: { all: [{ sig: 'M1_BANDA', is: false }, { sig: 'TL_ROJO', is: true }, { sig: 'SW_LINEA', is: true }] },
        within: 2,
        settle: 0.25,
        ok: 'Bien bloqueado. Con el paquete lleno nadie mueve la banda sin reiniciar.',
        fail: '¡Arrancó con el paquete lleno! Se van a desbordar las cajas.',
        note: 'La memoria de lote completo impide nuevos arranques hasta limpiar el conteo.',
        avoid: 'Nunca debe arrancar la banda con el paquete terminado pendiente de retiro.',
      },
      {
        id: 'reinicio-lote',
        title: 'Reinicio de ciclo',
        say: 'Aprieta el botón REINICIAR para limpiar el conteo y preparar el siguiente lote.',
        act: { press: 'PB_RESET' },
        expect: { all: [{ sig: 'M1_BANDA', is: true }, { sig: 'TL_ROJO', is: false }, { sig: 'TL_ROJO.greenAddress', is: true }] },
        within: 2,
        settle: 0.25,
        ok: '¡Luz roja apagada y banda lista para el siguiente lote!',
        fail: 'Apreté REINICIAR y la máquina no se restableció.',
        note: 'El pulsador de reinicio borra la cuenta y habilita el siguiente paquete.',
        avoid: 'No debe quedar trabada la memoria de lote tras presionar reinicio.',
      },
      {
        id: 'cierre-planta',
        title: 'Cierre de turno',
        say: 'Para cerrar turno, regresa el selector LÍNEA a cero y deja la máquina en reposo.',
        act: { toggleOff: 'SW_LINEA' },
        expect: { all: [{ sig: 'M1_BANDA', is: false }, { sig: 'TL_ROJO.greenAddress', is: false }] },
        within: 2,
        settle: 0.25,
        ok: 'Banda quieta y turno cerrado en orden. ¡Excelente trabajo!',
        fail: 'Giré el selector a cero pero la banda sigue marchando.',
        note: 'La prueba termina con la planta completamente detenida y en reposo.',
        avoid: 'No debe quedar ningún equipo en marcha al finalizar.',
      },
    ],
    rules: [
      {
        id: 'banda-con-lote-completo',
        when: { all: [{ sig: 'M1_BANDA', is: true }, { sig: 'TL_ROJO', is: true }] },
        for: 0.5,
        say: '¡La banda sigue girando con el lote completo! ¡Se van a caer las cajas!',
        severity: 'waste',
        mood: 'angry',
        target: 'M1_BANDA',
      },
      {
        id: 'marcha-sin-linea',
        when: { all: [{ sig: 'M1_BANDA', is: true }, { sig: 'SW_LINEA', is: false }] },
        for: 0.5,
        say: '¡La banda se mueve con el selector de línea apagado! ¡Revisa ese mando!',
        severity: 'danger',
        mood: 'shock',
        target: 'M1_BANDA',
      },
    ],
  },
  variants: {
    'sin-flanco': {
      expectFail: true,
      program(L) {
        const mLote = L.m();
        L.ctu('C0', [['@SE_PASO']], 1, '@PB_RESET');
        L.set(mLote, ['C0']);
        L.reset(mLote, ['@PB_RESET']);
        L.coil('@M1_BANDA', ['@SW_LINEA', '!' + mLote, '!C0']);
        L.coil('@TL_VERDE', ['@M1_BANDA']);
        L.coil('@TL_AMBAR', ['@SW_LINEA', '!' + mLote, '!C0']);
        L.coil('@TL_ROJO', [mLote]);
        L.tp('T1.0', [[mLote]], 2000);
        L.coil('@BZ_AVISO', ['T1.0']);
      },
    },
  },
};
