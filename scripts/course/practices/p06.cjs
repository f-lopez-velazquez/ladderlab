/* P06 · Clasificación de cajas por color. Programa de referencia PRIVADO: prueba que el reto es realizable. */
module.exports = {
  id: 6,
  title: 'Clasificación de cajas por color',
  level: 'Intermedio',
  time: 55,
  scenario: 'En un centro de distribución de paquetería, las cajas rojas corresponden a envíos urgentes y deben apartarse hacia una zona especial, mientras que el resto continúa por la vía normal.',
  objective: 'Separa automáticamente las cajas rojas hacia el rack B con el desviador temporizado y envía las demás cajas al rack A.',
  goals: [
    'Con el selector LÍNEA activado la banda transportadora principal avanza de forma continua.',
    'Al detectar una caja roja, el desviador se activa y transfiere la pieza urgente al rack B.',
    'El desviador mantiene la vía B con margen de tiempo suficiente y vuelve solo a la vía A tras el paso.',
    'Todas las cajas de otros colores continúan derecho por la vía normal y se almacenan en el rack A.',
    'La lámpara DESVIANDO se enciende únicamente mientras la vía de desvío hacia el rack B esté activa.',
  ],
  concepts: ['Discriminación óptica por color', 'Retardo a la desconexión', 'Bifurcación y enrutamiento'],
  roles: {
    LINEA: 'Interruptor selector para habilitar y arrancar la banda principal de transporte.',
    SENSOR_COLOR: 'Detector óptico calibrado para detectar cajas de color rojo urgente.',
    BANDA: 'Motor de la banda transportadora principal que traslada las cajas hacia el desviador.',
    DESVIADOR: 'Actuador del desviador que envía las cajas rojas hacia la vía B al activarse.',
    DESVIANDO: 'Lámpara indicadora que señaliza que el desviador está orientando hacia la vía B.',
  },
  hints: [
    'Identifica qué color de caja exige una ruta especial y observa en qué instante el sensor óptico detecta la pieza frente a su haz antes de que llegue a la bifurcación.',
    'Ten en cuenta que el cuerpo de la caja deja de verse en el sensor antes de alcanzar la pala del desviador; necesitas prolongar la orden activa un tiempo suficiente para que complete el cruce sin regresar antes de tiempo.',
    'Comprueba que las cajas de otros colores sigan derecho sin mover el desviador, que la luz piloto señalice cada desvío y que al apagar la línea todo se congele de inmediato.',
  ],
  trouble: [
    'Las cajas rojas entran al rack A: revisa si el desviador se desactiva antes de que la caja alcance la pala.',
    'Las cajas normales se desvían al rack B: comprueba que el tiempo de retardo no se extienda hasta la siguiente pieza.',
    'La banda no avanza o no responde al selector: verifica que el mando de línea condicione la marcha del motor.',
  ],
  questions: [
    '¿Por qué un sensor montado antes del desviador requiere retardo a la desconexión en lugar de actuar sólo mientras ve la pieza?',
    '¿Qué fallas operativas ocurrirían en un centro de distribución real si el desviador regresa a su posición inicial a medio recorrido de la caja?',
  ],
  startState: 'Línea de transporte detenida, desviador en vía normal A y ambos racks vacíos.',
  endState: 'Lote clasificado en sus racks respectivos, banda detenida y selector LÍNEA apagado.',

  scene(S) {
    S.note('CENTRO DE DISTRIBUCIÓN · Clasificación por color', 60, 40, 720);
    S.switch('LINEA', '%I0.0', 90, 240);
    S.lamp('DESVIANDO', '%Q0.2', 90, 360, '#f59e0b');

    const belt = S.add('conveyor', 'BANDA', '%Q0.0', 220, 380, {
      width: 480,
      loop: false,
      speed: 90,
    });

    const diverter = S.add('diverter', 'DESVIADOR', '%Q0.1', 0, 0);
    S.dock(belt, 'out', diverter, 'in');

    const rackA = S.add('rack', 'RACK_A', '', 0, 0, { slots: 6, width: 200, height: 140 });
    S.dock(diverter, 'out_a', rackA, 'in');

    const rackB = S.add('rack', 'RACK_B', '', 0, 0, { slots: 6, width: 200, height: 140 });
    S.dock(diverter, 'out_b', rackB, 'in');

    const disp = S.add('dispenser', 'DISPENSADOR', '', 0, 0, {
      dispenseLimit: 8,
      dispenseInterval: 3,
      dispenseColorMode: 'mixed',
      dispenseColors: ['#c99960', '#e53935', '#1e88e5', '#43a047'],
    });
    S.mount(disp, belt, 60);

    const sensor = S.add('color_sensor', 'SENSOR_COLOR', '%I0.1', 0, 0, {
      detectColor: '#e53935',
    });
    S.mount(sensor, belt, 340);
  },

  reference(L) {
    L.tof('T1.0', [['@LINEA', '@SENSOR_COLOR']], 2000);
    L.coil('@BANDA', ['@LINEA']);
    L.coil('@DESVIADOR', ['@LINEA', 'T1.0']);
    L.coil('@DESVIANDO', ['@DESVIADOR']);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar la clasificadora de cajas del centro de distribución. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la clasificadora esté montada en la nave, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      {
        id: 'reposo-inicial',
        title: 'Inspección en reposo',
        say: 'Antes de arrancar, revisa el tablero: la banda y el piloto deben partir apagados.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'DESVIADOR', is: false },
            { sig: 'DESVIANDO', is: false },
          ],
        },
        within: 2,
        ok: 'Todo en calma. Nada se mueve antes de tiempo.',
        fail: 'La banda o el piloto arrancaron solos sin haber encendido la línea.',
        note: 'Al iniciar la jornada de trabajo, todos los actuadores deben permanecer en reposo hasta recibir orden.',
        avoid: 'No debe arrancar ningún equipo sin accionar el mando de marcha.',
        look: 'BANDA',
      },
      {
        id: 'arranque-linea',
        title: 'Puesta en marcha de la línea',
        say: 'Gira el selector LÍNEA para encender la banda transportadora.',
        act: { toggle: 'LINEA' },
        expect: { sig: 'BANDA', is: true },
        within: 2,
        ok: '¡Banda en marcha! El motor responde al instante.',
        fail: 'Giré el selector LÍNEA y la banda no se movió.',
        note: 'El selector principal energiza el motor de la banda transportadora para recibir la mercancía.',
        avoid: 'La banda no debe quedarse parada con el selector activado.',
        look: 'LINEA',
      },
      {
        id: 'caja-normal',
        title: 'Paso de caja normal a vía A',
        say: 'Viene la primera caja de cartón: déjala correr hacia la zona general.',
        act: { none: true },
        expect: { obj: 'RACK_A', key: 'stored', op: '>=', value: 1 },
        within: 10,
        ok: '¡Caja en el rack A! Vía normal funcionando como debe ser.',
        fail: 'La caja de cartón no llegó al rack A o se atoró en el camino.',
        note: 'Las cajas normales de cartón, azul o verde deben seguir derecho por la vía A sin activar el desviador.',
        avoid: 'No desvíes piezas ordinarias hacia la zona de urgencias.',
        look: 'RACK_A',
      },
      {
        id: 'detecta-roja',
        title: 'Detección de caja roja urgente',
        say: 'Mira el sensor óptico: al pasar la caja roja debe encender el piloto DESVIANDO.',
        act: { none: true },
        expect: {
          all: [
            { sig: 'SENSOR_COLOR', is: true },
            { sig: 'DESVIANDO', is: true },
          ],
        },
        within: 5,
        ok: '¡Sensor activo y piloto encendido! Vio la caja roja.',
        fail: 'Pasó la caja roja y el sensor no la detectó o no prendió DESVIANDO.',
        note: 'El sensor de color discrimina el paquete rojo y señaliza de inmediato que la vía B entra en acción.',
        avoid: 'No dejes pasar una caja roja sin advertir la maniobra con el piloto.',
        look: 'SENSOR_COLOR',
      },
      {
        id: 'desvio-roja',
        title: 'Desvío de urgencia a vía B',
        say: 'Observa la pala del desviador: debe apartar la caja roja y mandarla al rack B.',
        act: { none: true },
        expect: { obj: 'RACK_B', key: 'stored', op: '>=', value: 1 },
        within: 6,
        ok: '¡Caja roja en el rack B! La urgencia va a su destino.',
        fail: 'La caja roja no entró al rack B. Se fue a la vía equivocada.',
        note: 'El desviador retiene su posición mientras la caja roja completa su transferencia hacia el rack de urgencias.',
        avoid: 'El desviador no debe soltar la pieza a medio camino.',
        look: 'RACK_B',
      },
      {
        id: 'retorno-via-a',
        title: 'Retorno a la vía normal',
        say: 'Comprueba que el desviador vuelva a la vía normal y apague DESVIANDO.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'DESVIANDO', is: false },
            { sig: 'DESVIADOR', is: false },
          ],
        },
        within: 4,
        ok: 'Pala en reposo y piloto apagado. Línea lista para lo que venga.',
        fail: 'El desviador se quedó trabado en la vía B o el piloto no apagó.',
        note: 'Tras pasar la caja con margen seguro, el mecanismo debe recuperar su posición de reposo hacia la vía A.',
        avoid: 'No mantengas el desvío activo cuando la caja ya terminó de pasar.',
        look: 'DESVIADOR',
      },
      {
        id: 'clasificacion-completa',
        title: 'Clasificación continua del lote',
        say: 'Espera a que termine de pasar el lote de ocho cajas sin tocar nada.',
        act: { none: true },
        expect: {
          all: [
            { obj: 'RACK_B', key: 'stored', op: '>=', value: 2 },
            { obj: 'RACK_A', key: 'stored', op: '>=', value: 6 },
          ],
        },
        within: 22,
        ok: '¡Lote completo clasificado! Seis en zona normal y dos en urgencias.',
        fail: 'El lote no se clasificó completo o alguna caja se quedó varada.',
        note: 'El proceso continuo separa automáticamente cada paquete según su color sin atascos ni intervención manual.',
        avoid: 'No toques los mandos mientras la línea despacha la mercancía.',
        look: 'RACK_A',
      },
      {
        id: 'paro-linea',
        title: 'Paro general de la línea',
        say: 'Lote terminado: gira el selector LÍNEA para apagar la banda transportadora.',
        act: { toggleOff: 'LINEA' },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'DESVIADOR', is: false },
            { sig: 'DESVIANDO', is: false },
          ],
        },
        within: 3,
        ok: 'Banda apagada en seco. Así se concluye el turno.',
        fail: 'Giré el selector LÍNEA y la banda sigue girando.',
        note: 'Al terminar la jornada o el lote de producción, el selector principal detiene el motor de forma segura.',
        avoid: 'No dejes la banda funcionando en vacío al finalizar el trabajo.',
        look: 'LINEA',
      },
      {
        id: 'reposo-final',
        title: 'Reposo final seguro',
        say: 'Espera dos segundos sin tocar nada: todo debe quedar en calma y en orden.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'BANDA', is: false },
            { sig: 'DESVIANDO', is: false },
          ],
        },
        within: 2,
        ok: 'Todo quieto y clasificado al centavo. ¡Excelente trabajo!',
        fail: 'La planta no quedó en reposo seguro tras apagar la línea.',
        note: 'La práctica concluye con la línea desenergizada, los racks ordenados y cero piezas caídas al piso.',
        avoid: 'No deben quedar cargas activas ni piezas fuera de su lugar.',
        look: 'BANDA',
      },
    ],
    rules: [
      {
        id: 'mal-clasificada',
        when: {
          any: [
            { holds: { ref: 'RACK_A', color: '#e53935' } },
            { holds: { ref: 'RACK_B', notColor: '#e53935' } },
          ],
        },
        say: '¡Caja mal clasificada! Una pieza terminó en la zona que no le tocaba.',
        severity: 'danger',
        mood: 'angry',
        target: 'DESVIADOR',
      },
    ],
  },

  variants: {
    'desviador-sin-retardo': {
      expectShout: 'mal-clasificada',
      program(L) {
        L.coil('@BANDA', ['@LINEA']);
        L.coil('@DESVIADOR', ['@LINEA', '@SENSOR_COLOR']);
        L.coil('@DESVIANDO', ['@DESVIADOR']);
      },
    },
  },
};
