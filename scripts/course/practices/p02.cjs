/* P02 · Banda de recepción con fotocélula.
   Programa de referencia PRIVADO: prueba que el reto de recepción con sensor óptico es realizable. */
module.exports = {
  id: 2,
  title: 'Banda de recepción con fotocélula',
  level: 'Básico',
  time: 45,
  scenario: 'Área de recepción de mercancía en una bodega industrial. Los paquetes llegan por una banda transportadora, se detienen frente a una fotocélula para inspección y el operador los transfiere a la estantería.',
  objective: 'Detén la banda al detectar cada caja frente a la fotocélula y reanuda el avance al pulsar retirar para ingresarla al estante.',
  goals: [
    'Con el selector LÍNEA encendido la banda transportadora avanza para recibir las cajas.',
    'Al llegar una caja frente a la fotocélula la banda se detiene y enciende el piloto CAJA LISTA.',
    'Al pulsar RETIRAR la banda reanuda la marcha para guardar la caja en el estante y espera la próxima.',
    'Con el selector LÍNEA apagado la banda permanece completamente detenida y ninguna caja cae al piso.',
  ],
  concepts: ['Sensores de proximidad ópticos', 'Memoria de avance por pulsador', 'Habilitación por selector'],
  roles: {
    LINEA: 'Interruptor selector para habilitar o deshabilitar la marcha general de la banda.',
    RETIRAR: 'Pulsador normalmente abierto para evacuar la caja inspeccionada hacia el estante.',
    FOTOCELULA: 'Sensor óptico de haz que detecta la presencia de una caja en el puesto de descarga.',
    BANDA: 'Motor de la banda transportadora que traslada las cajas recibidas hacia el estante.',
    CAJA_LISTA: 'Piloto luminoso que indica que hay una caja detenida lista para ser almacenada.',
  },
  hints: [
    'Observa la señal de la fotocélula en el monitor: cambia a 1 exactamente cuando el cuerpo de la caja interrumpe el haz luminoso y vuelve a 0 cuando la caja termina de pasar.',
    'Para retirar una caja sin que se vuelva a frenar de inmediato, necesitas memorizar la orden de avance mientras la caja continúe cubriendo el sensor y borrarla en cuanto quede libre.',
    'Verifica que la marcha de la banda dependa siempre del selector principal, de modo que apagar la línea congele el movimiento al instante en cualquier punto del recorrido.',
  ],
  trouble: [
    'La banda no se detiene al llegar la caja: revisa si la condición de paro por fotocélula interrumpe la alimentación del motor.',
    'Al pulsar RETIRAR la caja avanza un instante y se vuelve a frenar: comprueba si la orden de retiro se mantiene mientras la caja aún tapa el sensor.',
    'La banda arranca con el selector LÍNEA apagado: verifica que el selector condicione todas las ramas de movimiento del motor.',
  ],
  questions: [
    '¿Por qué se prefiere un sensor óptico en lugar de un final de carrera mecánico para detectar cajas de cartón en una banda?',
    '¿Qué consecuencias operativas tendría en la bodega si la banda continuara avanzando cuando el estante ya no tiene espacio?',
  ],
  startState: 'Banda detenida, selector LÍNEA apagado y estante de almacenamiento vacío.',
  endState: 'Cajas almacenadas en el estante, banda detenida y selector LÍNEA apagado en reposo.',

  // Construcción de la escena física
  scene(S) {
    S.note('RECEPCIÓN DE MERCANCÍA · Puesto de inspección y descarga', 60, 40, 720);
    S.switch('LINEA', '%I0.0', 90, 190);
    S.button('RETIRAR', '%I0.1', 90, 340);
    S.lamp('CAJA_LISTA', '%Q0.1', 90, 490);

    const belt = S.add('conveyor', 'BANDA', '%Q0.0', 240, 320, {
      width: 500,
      loop: false,
      speed: 90,
    });

    const rack = S.add('rack', 'ESTANTE', '', 0, 0, { slots: 4 });
    S.dock(belt, 'out', rack, 'in');

    const disp = S.add('dispenser', 'TOLVA', '', 0, 0, {
      dispenseLimit: 4,
      dispenseInterval: 3.5,
      dispenseColorMode: 'carton',
    });
    S.mount(disp, belt, 70);

    const sensor = S.add('sensor', 'FOTOCELULA', '%I0.2', 0, 0);
    S.mount(sensor, belt, 380);
  },

  // Programa de referencia privado
  reference(L) {
    const m = L.m();
    L.coil(m, ['@LINEA', '@FOTOCELULA', '@RETIRAR'], ['@LINEA', '@FOTOCELULA', m]);
    L.coil('@BANDA', ['@LINEA', '!@FOTOCELULA'], ['@LINEA', m]);
    L.coil('@CAJA_LISTA', ['@LINEA', '@FOTOCELULA', '!' + m]);
  },

  // Guion y reglas de supervisión
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar la recepción de cajas en la bodega. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando el circuito esté listo en el tablero, pulsa SIMULAR y comenzamos la prueba.',
    steps: [
      {
        id: 'arranque-linea',
        title: 'Encendido de línea',
        say: 'Gira el selector LÍNEA para habilitar la recepción.',
        act: { toggle: 'LINEA' },
        expect: { sig: 'BANDA', is: true },
        within: 2,
        ok: '¡Banda en marcha y línea activa!',
        fail: 'Giré el selector LÍNEA y la banda no arrancó.',
        note: 'Al activar el selector general, la banda transportadora debe ponerse en movimiento.',
        avoid: 'No debe quedarse detenida si el selector de línea está encendido.',
        look: 'BANDA',
      },
      {
        id: 'llegada-caja1',
        title: 'Detección de primera caja',
        say: 'Espera a que llegue la primera caja frente a la fotocélula.',
        act: { none: true },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'CAJA_LISTA', is: true },
            { sig: 'FOTOCELULA', is: true },
          ],
        },
        within: 10,
        ok: '¡La banda frenó en seco y prendió el piloto de caja lista!',
        fail: 'La caja pasó de largo o no encendió el piloto indicador.',
        note: 'Al interrumpir el haz de la fotocélula, la banda debe parar de inmediato y avisar al operador.',
        avoid: 'La caja no debe seguir de largo sin detenerse ante el sensor.',
        look: 'FOTOCELULA',
      },
      {
        id: 'espera-caja1',
        title: 'Espera con caja lista',
        say: 'No toques nada dos segundos: comprueba que la caja se quede quieta.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'CAJA_LISTA', is: true },
          ],
        },
        within: 2,
        ok: 'Quieta y lista para descargar. Nada de prisas.',
        fail: 'Se movió sola sin que nadie apretara el botón de retirar.',
        note: 'La máquina debe esperar pacientemente la intervención humana antes de reanudar el avance.',
        avoid: 'No debe reanudar la marcha sin orden expresa del operador.',
        look: 'FOTOCELULA',
      },
      {
        id: 'retirar-caja1',
        title: 'Orden de retirar caja',
        say: 'Pulsa el botón RETIRAR para enviar la caja hacia el estante.',
        act: { press: 'RETIRAR' },
        expect: {
          all: [
            { sig: 'BANDA', is: true },
            { sig: 'CAJA_LISTA', is: false },
          ],
        },
        within: 2,
        ok: '¡Arrancó de nuevo y apagó el piloto de espera!',
        fail: 'Apreté RETIRAR y la banda no quiso avanzar.',
        note: 'El pulsador de retiro reactiva la banda y apaga el indicador de caja lista.',
        avoid: 'No debe requerir mantener apretado el pulsador para que avance.',
        look: 'RETIRAR',
      },
      {
        id: 'almacenar-caja1',
        title: 'Entrada al estante',
        say: 'Observa cómo la caja avanza hasta entrar al estante.',
        act: { none: true },
        expect: { obj: 'ESTANTE', key: 'stored', op: '>=', value: 1 },
        within: 5,
        ok: '¡Primera caja guardada en su casilla!',
        fail: 'La caja no llegó al estante o se cayó en el trayecto.',
        note: 'La caja debe completar su recorrido sobre la banda hasta depositarse en el estante de destino.',
        avoid: 'La pieza nunca debe caer al suelo ni atascarse en la entrega.',
        look: 'ESTANTE',
      },
      {
        id: 'llegada-caja2',
        title: 'Llegada de segunda caja',
        say: 'Viene la siguiente caja: espera a que frene sola ante la fotocélula.',
        act: { none: true },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'CAJA_LISTA', is: true },
            { sig: 'FOTOCELULA', is: true },
          ],
        },
        within: 8,
        ok: '¡Segunda caja detenida en su punto exacto!',
        fail: 'La segunda caja no frenó o ignoró la fotocélula.',
        note: 'Cada caja que arriba al puesto de descarga debe detener automáticamente la banda.',
        avoid: 'No debe chocar contra el estante ni pasar de largo.',
        look: 'FOTOCELULA',
      },
      {
        id: 'corte-linea',
        title: 'Corte general de línea',
        say: 'Prueba de seguridad: gira el selector LÍNEA para apagar la máquina.',
        act: { toggleOff: 'LINEA' },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'CAJA_LISTA', is: false },
          ],
        },
        within: 2,
        ok: 'Línea deshabilitada y todo apagado como manda la seguridad.',
        fail: 'Apagué la línea y algún equipo se quedó energizado.',
        note: 'Al cortar el selector principal se debe desenergizar la banda y toda señalización activa.',
        avoid: 'No debe mantener pilotos ni motores activos con el selector en cero.',
        look: 'LINEA',
      },
      {
        id: 'bloqueo-sin-linea',
        title: 'Bloqueo con línea apagada',
        say: 'Con la línea apagada, pulsa RETIRAR: la banda no debe arrancar.',
        act: { press: 'RETIRAR' },
        expect: { sig: 'BANDA', is: false },
        within: 2,
        ok: 'Bien firme. Sin línea no se mueve nada por más que pulsen.',
        fail: '¡Arrancó la banda con la línea apagada! Eso es un peligro.',
        note: 'El botón de retiro no debe surtir efecto si la línea general no se encuentra habilitada.',
        avoid: 'Bajo ninguna circunstancia debe arrancar la banda sin habilitación general.',
        look: 'RETIRAR',
      },
      {
        id: 'rearme-linea',
        title: 'Reactivación de línea',
        say: 'Gira LÍNEA otra vez: como la caja sigue ahí, la banda debe seguir quieta.',
        act: { toggle: 'LINEA' },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'CAJA_LISTA', is: true },
          ],
        },
        within: 2,
        ok: '¡Volvió a detectar la caja y se quedó quieta esperando!',
        fail: 'Al rearmar la línea arrancó de golpe sin pedir permiso.',
        note: 'Al restablecer la energía con una caja presente, el sistema debe reconocerla y frenar.',
        avoid: 'No debe arrancar bruscamente al rearmar el selector con una caja presente.',
        look: 'CAJA_LISTA',
      },
      {
        id: 'retirar-caja2',
        title: 'Retiro de segunda caja',
        say: 'Ahora sí, pulsa RETIRAR para almacenar la segunda caja.',
        act: { press: 'RETIRAR' },
        expect: {
          all: [
            { sig: 'BANDA', is: true },
            { sig: 'CAJA_LISTA', is: false },
          ],
        },
        within: 2,
        ok: 'Banda en marcha hacia el estante.',
        fail: 'Apreté RETIRAR tras el rearme y no quiso avanzar.',
        note: 'Tras rearmar la línea, un toque en retirar debe enviar la caja al estante normalmente.',
        avoid: 'No debe quedar bloqueada tras la prueba de seguridad.',
        look: 'RETIRAR',
      },
      {
        id: 'almacenar-caja2',
        title: 'Segunda caja al estante',
        say: 'Espera a que la segunda caja quede guardada en el estante.',
        act: { none: true },
        expect: { obj: 'ESTANTE', key: 'stored', op: '>=', value: 2 },
        within: 5,
        ok: '¡Segunda caja guardada sin problema!',
        fail: 'No completó el almacenamiento de la segunda caja.',
        note: 'La segunda caja entra limpiamente a la siguiente posición del estante.',
        avoid: 'No debe quedar a medio camino.',
        look: 'ESTANTE',
      },
      {
        id: 'parar-linea',
        title: 'Paro final de turno',
        say: 'Para terminar el turno: gira el selector LÍNEA para apagar la banda.',
        act: { toggleOff: 'LINEA' },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'CAJA_LISTA', is: false },
          ],
        },
        within: 2,
        ok: 'Banda detenida y línea desconectada.',
        fail: 'No apagó la banda al girar el selector.',
        note: 'Al finalizar la jornada de recepción se corta la marcha general de la banda.',
        avoid: 'No debe dejarse la banda encendida al terminar el turno.',
        look: 'LINEA',
      },
      {
        id: 'reposo-final',
        title: 'Reposo seguro de bodega',
        say: 'Espera dos segundos sin tocar nada: todo debe quedar en calma.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'CAJA_LISTA', is: false },
          ],
        },
        within: 1,
        ok: 'Mercancía en su estante y bodega en orden. ¡Excelente trabajo!',
        fail: 'La planta no quedó en reposo seguro.',
        note: 'La práctica termina con la planta desenergizada, limpia y segura.',
        avoid: 'No deben quedar cargas activas ni cajas desatendidas.',
        look: 'BANDA',
      },
    ],
    rules: [
      {
        id: 'banda-vacia',
        when: {
          all: [
            { sig: 'BANDA', is: true },
            { obj: 'ESTANTE', key: 'stored', op: '>=', value: 4 },
          ],
        },
        for: 10,
        say: '¡La banda lleva diez segundos girando vacía! Si ya guardaste todo, apaga la línea.',
        severity: 'waste',
        mood: 'annoyed',
        target: 'BANDA',
      },
    ],
  },

  // Variantes saboteadas para verificación docente
  variants: {
    // La banda no se detiene ante la fotocélula: la caja pasa de largo y el Supervisor desaprueba
    'sin-paro-sensor': {
      expectFail: true,
      program(L) {
        L.coil('@BANDA', ['@LINEA']);
        L.coil('@CAJA_LISTA', ['@LINEA', '@FOTOCELULA']);
      },
    },
  },
};
