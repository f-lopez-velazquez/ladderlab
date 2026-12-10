/* P04 · Cochera de supermercado con semáforo.
   Programa de referencia PRIVADO: demuestra que el reto es realizable con PlantEngine y El Supervisor.
   Referencias de arquitectura, física y corrección:
   - scripts/course/FORMAT.md:12-32 define la estructura del módulo, límites de caracteres y reglas del Supervisor.
   - public/plant-engine.js:187-195 define 'garage' en CATALOG (w: 380, h: 260) con entradas cinemáticas.
   - public/plant-engine.js:57-65 define 'traffic' en CATALOG (w: 100, h: 230) con luces roja, ámbar y verde.
   - public/plant-engine.js:1455-1456 asigna lowAddress si position <= 0.01 y highAddress si position >= 1.
   - public/plant-engine.js:2258-2264 evalúa up/down en garage y genera fault 'Órdenes opuestas simultáneas' si ambos actúan a la vez.
   - public/plant-engine.js:2307-2311 actualiza la posición del garaje integrando velocidad según travel (4 s).
   - public/plant-engine.js:2356-2358 activa de forma independiente s.red, s.amber y s.green según las direcciones configuradas.
   - public/supervisor.js:207-208 vigila órdenes opuestas en garage disparando el grito con id 'opposed'.
   - public/supervisor.js:214-219 vigila empuje excesivo contra el tope ('end-push') requiriendo pushTime > 4 s.
   - Corrección de sin-fin-de-carrera: el paso 'tope-abierto-verde' tenía within: 5 s; al faltar ~1.5 s de carrera para llegar al tope superior, sólo acumulaba ~3.5 s de empuje antes de vencer el paso. Con within: 8 s se alcanzan los > 4 s necesarios para disparar el grito 'end-push'.
   - scripts/course/kit.cjs:15-20 implementa S.add y S.sym para registrar direcciones en tablaMapeo.
   - scripts/course/kit.cjs:93-108 proporciona el DSL Ladder (L.coil) para compilar las redes en rungs evaluables.
*/

module.exports = {
  id: 4,
  title: 'Cochera de supermercado con semáforo',
  level: 'Básico',
  time: 50,
  scenario: 'Entrada de vehículos de la bodega de un supermercado. El portón seccional controla el acceso de los camiones de carga mediante una botonera y un semáforo.',
  objective: 'Controla la apertura y cierre del portón con enclavamiento seguro y señaliza el paso vehicular con el semáforo.',
  goals: [
    'Un toque en ABRIR levanta el portón por completo hasta que el final de carrera superior lo detiene solo.',
    'Un toque en CERRAR baja el portón por completo hasta que el final de carrera inferior lo detiene solo.',
    'El botón PARO detiene el movimiento del portón de inmediato en cualquier punto del recorrido.',
    'Las órdenes de ABRIR y CERRAR cuentan con enclavamiento mutuo y nunca se energizan simultáneamente.',
    'El semáforo muestra verde únicamente con el portón totalmente abierto; en movimiento o cerrado permanece en rojo fijo.',
  ],
  concepts: ['Enclavamiento eléctrico', 'Finales de carrera', 'Señalización de seguridad'],
  roles: {
    S1_ABRIR: 'Pulsador verde normalmente abierto para ordenar la apertura del portón.',
    S2_CERRAR: 'Pulsador azul normalmente abierto para ordenar el cierre del portón.',
    S0_PARO: 'Pulsador rojo normalmente cerrado de seguridad para detener el portón.',
    FC_CERRADO: 'Final de carrera electromecánico que detecta el portón totalmente cerrado.',
    FC_ABIERTO: 'Final de carrera electromecánico que detecta el portón totalmente abierto.',
    M1_ABRIR: 'Bobina del contactor que acciona el motor para levantar el portón.',
    M1_CERRAR: 'Bobina del contactor que acciona el motor para bajar el portón.',
    H1_ROJO: 'Lámpara roja del semáforo que prohíbe el paso vehicular al andén.',
    H1_AMBAR: 'Lámpara ámbar fija del semáforo que advierte movimiento del portón.',
    H1_VERDE: 'Lámpara verde del semáforo que autoriza el acceso vehicular seguro.',
  },
  hints: [
    'Entender: Analiza cuándo debe encender cada color del semáforo según el estado del portón; nota que el verde es exclusivo de la apertura total, mientras que el rojo y el ámbar indican restricción y movimiento.',
    'Organizar: Para evitar que el motor reciba dos órdenes contradictorias, condiciona el encendido de cada sentido a que el sentido opuesto no esté activo ni solicitado.',
    'Comprobar: Verifica que cada movimiento se detenga automáticamente al llegar a su extremo sin necesidad de pulsar paro, protegiendo la estructura mecánica del portón.',
  ],
  trouble: [
    'El motor sigue empujando cuando ya llegó al tope: revisa si los finales de carrera interrumpen el circuito de auto-retención.',
    'El Supervisor alerta órdenes opuestas al presionar ambos botones: revisa el enclavamiento cruzado entre subida y bajada.',
    'El semáforo se queda en verde cuando el portón empieza a bajar: verifica qué condiciones habilitan la señal verde.',
  ],
  questions: [
    '¿Por qué es indispensable contar con enclavamiento por programa en mandos reversibles además del bloqueo mecánico entre contactores?',
    '¿Qué riesgo para la seguridad de la bodega existiría si la luz verde del semáforo encendiera antes de que el portón complete su apertura?',
  ],
  startState: 'Portón totalmente cerrado en el piso; semáforo en rojo indicando paso prohibido.',
  endState: 'Portón totalmente cerrado y motor desenergizado; semáforo en rojo indicando reposo seguro.',

  scene(S) {
    S.note('BODEGA DE SUPERMERCADO · Entrada de camiones con semáforo', 60, 40, 720);
    S.button('S1_ABRIR', '%I0.0', 100, 260);
    S.button('S2_CERRAR', '%I0.1', 220, 260);
    S.nc('S0_PARO', '%I0.2', 340, 260);

    S.add('garage', 'GARAGE', '%Q0.0', 500, 180, {
      travel: 4,
      reverseAddress: '%Q0.1',
      lowAddress: '%I0.3',
      highAddress: '%I0.4',
    });
    S.sym('%I0.3', 'FC_CERRADO', 'Final de carrera de portón cerrado');
    S.sym('%I0.4', 'FC_ABIERTO', 'Final de carrera de portón abierto');
    S.sym('%Q0.0', 'M1_ABRIR', 'Contactor para abrir el portón');
    S.sym('%Q0.1', 'M1_CERRAR', 'Contactor para cerrar el portón');

    S.add('traffic', 'SEMAFORO', '%Q0.2', 960, 190, {
      amberAddress: '%Q0.3',
      greenAddress: '%Q0.4',
    });
    S.sym('%Q0.2', 'H1_ROJO', 'Luz roja del semáforo: paso prohibido');
    S.sym('%Q0.3', 'H1_AMBAR', 'Luz ámbar del semáforo: portón en movimiento');
    S.sym('%Q0.4', 'H1_VERDE', 'Luz verde del semáforo: paso permitido');
  },

  reference(L) {
    // Red 1: Marcha y memoria de apertura con corte por paro, fin de carrera y enclavamiento de cierre
    L.coil(
      '@M1_ABRIR',
      ['@S0_PARO', '!@FC_ABIERTO', '!@M1_CERRAR', '!@S2_CERRAR', '@S1_ABRIR'],
      ['@S0_PARO', '!@FC_ABIERTO', '!@M1_CERRAR', '!@S2_CERRAR', '@M1_ABRIR'],
    );

    // Red 2: Marcha y memoria de cierre con corte por paro, fin de carrera y enclavamiento de apertura
    L.coil(
      '@M1_CERRAR',
      ['@S0_PARO', '!@FC_CERRADO', '!@M1_ABRIR', '!@S1_ABRIR', '@S2_CERRAR'],
      ['@S0_PARO', '!@FC_CERRADO', '!@M1_ABRIR', '!@S1_ABRIR', '@M1_CERRAR'],
    );

    // Red 3: Luz verde únicamente con portón abierto por completo y motores detenidos
    L.coil('@H1_VERDE', ['@FC_ABIERTO', '!@M1_ABRIR', '!@M1_CERRAR']);

    // Red 4: Luz ámbar fija mientras el portón está en movimiento (subiendo o bajando)
    L.coil('@H1_AMBAR', ['@M1_ABRIR'], ['@M1_CERRAR']);

    // Red 5: Luz roja fija cuando no hay paso autorizado (cerrado, en movimiento o detenido a medias)
    L.coil('@H1_ROJO', ['!@H1_VERDE']);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar el portón de la bodega y su semáforo de acceso. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando el circuito esté listo en el tablero, pulsa SIMULAR y comenzamos la prueba.',
    steps: [
      {
        id: 'iniciar-apertura',
        title: 'Orden de abrir',
        say: 'Aprieta el botón verde ABRIR y suéltalo.',
        act: { press: 'S1_ABRIR' },
        expect: {
          all: [
            { sig: 'GARAGE', is: true },
            { sig: 'SEMAFORO.amberAddress', is: true },
            { sig: 'SEMAFORO', is: true },
          ],
        },
        within: 2,
        ok: '¡Arrancó el motor hacia arriba y prendió el ámbar de aviso!',
        fail: 'Apreté ABRIR y el portón no comenzó a subir.',
        note: 'Un toque en ABRIR debe iniciar el movimiento ascendente y encender la señalización de precaución.',
        avoid: 'No debe requerir mantener apretado el botón.',
        look: 'GARAGE',
      },
      {
        id: 'subiendo',
        title: 'Movimiento autónomo',
        say: 'No toques nada. Mira cómo sube solo el portón.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'GARAGE', is: true },
            { obj: 'GARAGE', key: 'position', op: 'between', value: [0.2, 0.8] },
          ],
        },
        within: 1.5,
        ok: 'Sube parejito sin necesidad de empujarlo.',
        fail: 'Solté el botón y se detuvo a medio camino.',
        note: 'El portón debe mantener la memoria de subida hasta llegar al final de carrera.',
        avoid: 'No debe detenerse al soltar el pulsador.',
        look: 'GARAGE',
      },
      {
        id: 'tope-abierto-verde',
        title: 'Llegada y luz verde',
        say: 'Espera a que llegue hasta arriba y mira el semáforo.',
        act: { none: true },
        expect: {
          all: [
            { sig: 'GARAGE', is: false },
            { sig: 'GARAGE.highAddress', is: true },
            { sig: 'SEMAFORO.greenAddress', is: true },
            { sig: 'SEMAFORO', is: false },
            { sig: 'SEMAFORO.amberAddress', is: false },
          ],
        },
        within: 8,
        ok: '¡Se detuvo solito arriba y dio luz verde para entrar!',
        fail: 'Llegó al tope y no cortó el motor o no encendió el verde.',
        note: 'Al tocar el final de carrera superior, el motor se apaga y el semáforo autoriza el paso.',
        avoid: 'No debe seguir forzando el motor contra el tope superior.',
        look: 'SEMAFORO',
      },
      {
        id: 'iniciar-cierre',
        title: 'Orden de cerrar',
        say: 'Ahora aprieta el botón azul CERRAR y suéltalo.',
        act: { press: 'S2_CERRAR' },
        expect: {
          all: [
            { sig: 'GARAGE.reverseAddress', is: true },
            { sig: 'SEMAFORO', is: true },
            { sig: 'SEMAFORO.amberAddress', is: true },
            { sig: 'SEMAFORO.greenAddress', is: false },
          ],
        },
        within: 2,
        ok: '¡Empezó a bajar y el semáforo cambió a rojo con ámbar!',
        fail: 'Apreté CERRAR y el portón no baja.',
        note: 'CERRAR debe iniciar la bajada y retirar el paso verde de inmediato.',
        avoid: 'No debe mantener la luz verde mientras la puerta se mueve.',
        look: 'GARAGE',
      },
      {
        id: 'bajando',
        title: 'Descenso continuo',
        say: 'Observa dos segundos cómo desciende el portón.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'GARAGE.reverseAddress', is: true },
            { sig: 'SEMAFORO.amberAddress', is: true },
          ],
        },
        within: 1.5,
        ok: 'Viene bajando con su advertencia ámbar encendida.',
        fail: 'Se detuvo en plena bajada sin motivo.',
        note: 'La orden de cierre debe quedar enclavada hasta cerrar por completo.',
        avoid: 'No debe apagarse a media carrera sin orden de paro.',
        look: 'GARAGE',
      },
      {
        id: 'tope-cerrado-rojo',
        title: 'Cierre total y reposo',
        say: 'Espera a que cierre por completo en el piso.',
        act: { none: true },
        expect: {
          all: [
            { sig: 'GARAGE.reverseAddress', is: false },
            { sig: 'GARAGE.lowAddress', is: true },
            { sig: 'SEMAFORO', is: true },
            { sig: 'SEMAFORO.amberAddress', is: false },
            { sig: 'SEMAFORO.greenAddress', is: false },
          ],
        },
        within: 8,
        ok: '¡Cerró al ras del piso, cortó el motor y quedó en rojo!',
        fail: 'Llegó al piso y el motor siguió empujando o no apagó el ámbar.',
        note: 'El final de carrera inferior detiene el motor y el semáforo queda en rojo fijo.',
        avoid: 'No debe forzar la cortina contra el suelo.',
        look: 'GARAGE',
      },
      {
        id: 'apertura-parcial',
        title: 'Subir para prueba de paro',
        say: 'Aprieta ABRIR para que empiece a subir otra vez.',
        act: { press: 'S1_ABRIR' },
        expect: { sig: 'GARAGE', is: true },
        within: 2,
        ok: 'Va para arriba de nuevo.',
        fail: 'No quiso arrancar hacia arriba.',
        note: 'Inicia un nuevo ciclo de apertura para probar la respuesta al paro.',
        avoid: 'No debe fallar tras haber completado un ciclo previo.',
        look: 'GARAGE',
      },
      {
        id: 'paro-a-medias',
        title: 'Paro a mitad de camino',
        say: 'Deja que suba un segundo y aprieta el botón rojo PARO.',
        act: { all: [{ wait: 1.2 }, { press: 'S0_PARO' }] },
        expect: {
          all: [
            { sig: 'GARAGE', is: false },
            { sig: 'GARAGE.reverseAddress', is: false },
            { sig: 'SEMAFORO', is: true },
            { sig: 'SEMAFORO.amberAddress', is: false },
            { sig: 'SEMAFORO.greenAddress', is: false },
          ],
        },
        within: 3,
        ok: '¡Clavado en seco a medio camino! Semáforo en rojo protector.',
        fail: 'Apreté PARO y el portón siguió moviéndose. ¡Peligro!',
        note: 'PARO detiene el movimiento en cualquier posición y apaga el ámbar dejando rojo fijo.',
        avoid: 'El portón jamás debe ignorar el botón de paro.',
        look: 'GARAGE',
      },
      {
        id: 'sin-rearranque',
        title: 'Sin movimiento espontáneo',
        say: 'Espera dos segundos sin tocar nada: debe quedarse quieto.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'GARAGE', is: false },
            { sig: 'GARAGE.reverseAddress', is: false },
            { sig: 'SEMAFORO', is: true },
          ],
        },
        within: 1,
        ok: 'Firme como poste. Nada de arranques imprevistos.',
        fail: '¡Se movió solo sin que nadie le diera orden!',
        note: 'Tras soltar el paro, la máquina no debe reanudar la marcha sola.',
        avoid: 'No debe rearrancar al restablecerse el circuito de paro.',
        look: 'GARAGE',
      },
      {
        id: 'invertir-cerrar',
        title: 'Inversión desde medio recorrido',
        say: 'Desde ahí a medias, aprieta CERRAR para invertir hacia abajo.',
        act: { press: 'S2_CERRAR' },
        expect: {
          all: [
            { sig: 'GARAGE.reverseAddress', is: true },
            { sig: 'GARAGE', is: false },
            { sig: 'SEMAFORO.amberAddress', is: true },
          ],
        },
        within: 2,
        ok: '¡Invirtió hacia abajo sin atorarse ni dudar!',
        fail: 'Apreté CERRAR a medio camino y no quiso bajar.',
        note: 'El sistema debe poder reanudar el cierre desde cualquier punto intermedio.',
        avoid: 'No debe quedar trabado por haber sido detenido a medias.',
        look: 'GARAGE',
      },
      {
        id: 'reabrir-en-marcha',
        title: 'Invertir con marcha activa',
        say: 'Mientras va bajando, aprieta ABRIR para cambiar de sentido.',
        act: { press: 'S1_ABRIR' },
        expect: {
          all: [
            { sig: 'GARAGE', is: true },
            { sig: 'GARAGE.reverseAddress', is: false },
          ],
        },
        within: 2,
        ok: '¡Cambió de sentido a subir limpiamente sin hacer corto!',
        fail: 'No invirtió el sentido o se atoró con las dos órdenes.',
        note: 'La orden contraria debe cortar el sentido anterior y arrancar el nuevo sin conflicto.',
        avoid: 'Nunca deben convivir ambas salidas energizadas.',
        look: 'GARAGE',
      },
      {
        id: 'simultaneidad',
        title: 'Prueba de mandos simultáneos',
        say: 'Prueba ruda: aprieta ABRIR y CERRAR al mismo tiempo.',
        act: { all: [{ press: 'S1_ABRIR' }, { press: 'S2_CERRAR' }] },
        expect: {
          not: {
            all: [
              { sig: 'GARAGE', is: true },
              { sig: 'GARAGE.reverseAddress', is: true },
            ],
          },
        },
        within: 2,
        ok: '¡Bien hecho! El enclavamiento impidió el choque de órdenes.',
        fail: '¡Entraron las dos órdenes a la vez! El motor se va a reventar.',
        note: 'El enclavamiento mutuo debe bloquear la energización simultánea de ambos sentidos.',
        avoid: 'Jamás deben activarse subida y bajada a la par.',
        look: 'GARAGE',
      },
      {
        id: 'cierre-final',
        title: 'Cierre final de bodega',
        say: 'Para terminar la jornada, aprieta CERRAR hasta el piso.',
        act: { press: 'S2_CERRAR' },
        expect: {
          all: [
            { sig: 'GARAGE.reverseAddress', is: true },
            { sig: 'SEMAFORO.amberAddress', is: true },
          ],
        },
        within: 2,
        ok: 'Bajando para cerrar la bodega.',
        fail: 'No quiso cerrar al final.',
        note: 'La práctica concluye guardando la bodega cerrada y en reposo.',
        avoid: 'No debe quedar la bodega abierta.',
        look: 'GARAGE',
      },
      {
        id: 'reposo-final',
        title: 'Bodega asegurada',
        say: 'Espera a que toque el suelo y quede todo asegurado.',
        act: { none: true },
        expect: {
          all: [
            { sig: 'GARAGE.reverseAddress', is: false },
            { sig: 'GARAGE.lowAddress', is: true },
            { sig: 'SEMAFORO', is: true },
            { sig: 'SEMAFORO.greenAddress', is: false },
          ],
        },
        within: 8,
        ok: 'Bodega cerrada, semáforo en rojo y planta en calma. ¡Excelente!',
        fail: 'El portón no terminó de cerrar o no apagó el motor.',
        note: 'Portón cerrado, motor desenergizado y semáforo en rojo permanente.',
        avoid: 'No debe quedar ningún actuador encendido al terminar.',
        look: 'GARAGE',
      },
    ],
    rules: [
      {
        id: 'verde-puerta-incompleta',
        when: {
          all: [
            { sig: 'SEMAFORO.greenAddress', is: true },
            { sig: 'GARAGE.highAddress', is: false },
          ],
        },
        for: 0.5,
        say: '¡Pusiste luz verde con el portón a medias! ¡El camión va a chocar contra la cortina!',
        severity: 'danger',
        mood: 'rage',
        target: 'SEMAFORO',
      },
      {
        id: 'conflicto-rojo-verde',
        when: {
          all: [
            { sig: 'SEMAFORO', is: true },
            { sig: 'SEMAFORO.greenAddress', is: true },
          ],
        },
        for: 0.5,
        say: '¡Rojo y verde encendidos a la vez! ¡El chofer no sabe si avanzar o frenar!',
        severity: 'warn',
        mood: 'annoyed',
        target: 'SEMAFORO',
      },
      {
        id: 'movimiento-sin-ambar',
        when: {
          all: [
            { any: [{ sig: 'GARAGE', is: true }, { sig: 'GARAGE.reverseAddress', is: true }] },
            { sig: 'SEMAFORO.amberAddress', is: false },
          ],
        },
        for: 0.8,
        say: '¡El portón se mueve sin la luz ámbar de aviso! ¡Riesgo para la gente en el andén!',
        severity: 'warn',
        mood: 'worry',
        target: 'SEMAFORO',
      },
    ],
  },

  variants: {
    // Sin enclavamiento entre sentidos: al pulsar ABRIR y CERRAR juntos entra la doble orden y el Supervisor grita 'opposed'
    'sin-enclavamiento': {
      expectShout: 'opposed',
      program(L) {
        L.coil(
          '@M1_ABRIR',
          ['@S0_PARO', '!@FC_ABIERTO', '@S1_ABRIR'],
          ['@S0_PARO', '!@FC_ABIERTO', '@M1_ABRIR'],
        );
        L.coil(
          '@M1_CERRAR',
          ['@S0_PARO', '!@FC_CERRADO', '@S2_CERRAR'],
          ['@S0_PARO', '!@FC_CERRADO', '@M1_CERRAR'],
        );
        L.coil('@H1_VERDE', ['@FC_ABIERTO', '!@M1_ABRIR', '!@M1_CERRAR']);
        L.coil('@H1_AMBAR', ['@M1_ABRIR'], ['@M1_CERRAR']);
        L.coil('@H1_ROJO', ['!@H1_VERDE']);
      },
    },

    // Sin corte de final de carrera: sigue empujando contra el tope superior y dispara el grito 'end-push'
    'sin-fin-de-carrera': {
      expectShout: 'end-push',
      program(L) {
        L.coil(
          '@M1_ABRIR',
          ['@S0_PARO', '!@M1_CERRAR', '!@S2_CERRAR', '@S1_ABRIR'],
          ['@S0_PARO', '!@M1_CERRAR', '!@S2_CERRAR', '@M1_ABRIR'],
        );
        L.coil(
          '@M1_CERRAR',
          ['@S0_PARO', '!@FC_CERRADO', '!@M1_ABRIR', '!@S1_ABRIR', '@S2_CERRAR'],
          ['@S0_PARO', '!@FC_CERRADO', '!@M1_ABRIR', '!@S1_ABRIR', '@M1_CERRAR'],
        );
        L.coil('@H1_VERDE', ['@FC_ABIERTO', '!@M1_ABRIR', '!@M1_CERRAR']);
        L.coil('@H1_AMBAR', ['@M1_ABRIR'], ['@M1_CERRAR']);
        L.coil('@H1_ROJO', ['!@H1_VERDE']);
      },
    },
  },
};
