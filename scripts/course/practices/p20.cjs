/* P20 · Centro de distribución con tres destinos. Programa de referencia PRIVADO: prueba que el reto es realizable. */
// Programa completo; `respetaLleno: false` es la variante saboteada que no detiene las bandas con un rack lleno.
function programa(L, respetaLleno = true) {
    // Detección de cualquier rack saturado a 3 cajas
    const mLleno = L.m();
    L.coil(mLleno, ['@LLENO_A'], ['@LLENO_B'], ['@LLENO_C']);

    // Marcha general con seguridad y sin saturación
    const mRun = L.m();
    L.coil(mRun, respetaLleno ? ['@SW_LINEA', '@EMERGENCIA', '!' + mLleno] : ['@SW_LINEA', '@EMERGENCIA']);

    // Tracción de bandas transportadoras
    L.coil('@CV_PRINCIPAL', [mRun]);
    L.coil('@CV_TRAMO2', [mRun]);
    L.coil('@CV_RAMAL_C', [mRun]);

    // Desviadores con temporización para transferir la caja
    L.tof('T1.0', [['@SEN_ROJO']], 2200);
    L.coil('@DIV_ROJO', ['T1.0']);

    L.tof('T1.1', [['@SEN_AZUL']], 4800);
    L.coil('@DIV_AZUL', ['T1.1']);

    // Contadores de piezas por destino
    L.ctu('C0', [['@SEN_ROJO']], 3, '@PB_RESET');
    L.ctu('C1', [['@SEN_AZUL']], 3, '@PB_RESET');
    L.ctu('C2', [['@SEN_C']], 3, '@PB_RESET');

    // Señalización luminosa y acústica
    L.coil('@TORRE_VERDE', [mRun]);
    L.coil('@TORRE_AMBAR', ['!@SW_LINEA', '@EMERGENCIA', '!' + mLleno]);
    L.coil('@TORRE_ROJO', [mLleno], ['!@EMERGENCIA']);
    L.coil('@TORRE_SIRENA', [mLleno]);
    L.coil('@ALARMA', [mLleno]);
}

module.exports = {
  id: 20,
  title: 'Centro de distribución con tres destinos',
  level: 'Experto',
  time: 110,
  scenario: 'En un centro logístico, las cajas rojas van al destino A, las azules al B y el resto al C. Cada estación cuenta sus paquetes y avisa cuando se llena para proteger la línea.',
  objective: 'Clasifica cajas por color a tres destinos con conteo individual, parando la línea si un rack se llena o si se presiona el paro de emergencia.',
  goals: [
    'Las cajas rojas se desvían al rack A, las azules al rack B y todas las demás continúan al rack C sin atascos ni caídas.',
    'Cada rack incrementa su pantalla contadora correspondiente al recibir una caja correctamente clasificada.',
    'Si cualquier rack alcanza su capacidad de 3 cajas, la banda transportadora se detiene de inmediato y la torreta avisa con alarma acústica.',
    'El selector LÍNEA permite arrancar o detener el avance del transporte en cualquier momento de la operación normal.',
    'El paro de emergencia detiene toda la planta de forma inmediata y el botón REINICIAR restablece los contadores tras vaciar los racks.',
  ],
  concepts: ['Discriminación por color', 'Desviadores en cascada', 'Contadores de piezas', 'Interbloqueo por saturación'],
  roles: {
    CNT_A: 'Marcador de cajas clasificadas hacia el rack A.',
    CNT_B: 'Marcador de cajas clasificadas hacia el rack B.',
    CNT_C: 'Marcador de cajas que llegaron al rack C.',
    SEN_ROJO: 'Detector óptico que identifica el paso de cajas rojas',
    SEN_AZUL: 'Detector óptico que identifica el paso de cajas azules',
    LLENO_A: 'Sensor de nivel de capacidad máxima en el rack A',
    LLENO_B: 'Sensor de nivel de capacidad máxima en el rack B',
    LLENO_C: 'Sensor de nivel de capacidad máxima en el rack C',
    SEN_C: 'Sensor de presencia en el ramal hacia el rack C',
    SW_LINEA: 'Selector mantenido para dar marcha a la línea',
    PB_RESET: 'Pulsador para reiniciar los contadores de piezas',
    EMERGENCIA: 'Seta de paro de emergencia con enclavamiento',
    CV_PRINCIPAL: 'Motor de la banda transportadora principal',
    CV_TRAMO2: 'Motor de la banda transportadora del segundo tramo',
    CV_RAMAL_C: 'Motor de la banda transportadora del ramal C',
    DIV_ROJO: 'Actuador neumático del desviador hacia rack A',
    DIV_AZUL: 'Actuador neumático del desviador hacia rack B',
    TORRE_ROJO: 'Luz roja de la torreta para falla o rack lleno',
    TORRE_AMBAR: 'Luz ámbar de la torreta para advertencia o pausa',
    TORRE_VERDE: 'Luz verde de la torreta para operación normal',
    TORRE_SIRENA: 'Zumbador integrado de la torreta de aviso',
    ALARMA: 'Sirena acústica para alertar sobre rack lleno',
  },
  hints: [
    'Identifica la secuencia física del recorrido: las cajas pasan primero por el sensor rojo hacia el primer desviador y luego hacia el segundo filtro.',
    'Determina qué condición debe activar cada desviador para encaminar la caja a su rack y qué condiciones deben bloquear la marcha general por saturación.',
    'Verifica que la activación de los desviadores mantenga el tiempo necesario para completar la transferencia y que el paro corte todo avance de inmediato.',
  ],
  trouble: [
    'Las cajas azules entran al rack equivocado: revisa en qué orden están colocados los sensores de color y los desviadores a lo largo de la banda.',
    'La banda transportadora no se detiene al llenarse un rack: comprueba los contactos de señal de los sensores de lleno de cada estantería.',
    'El contador registra más piezas de las reales: revisa si estás contando con el nivel continuo del sensor en vez de detectar el flanco de subida.',
  ],
  questions: [
    '¿Por qué es preferible enviar las piezas que no cumplen ningún criterio de color especial a la última salida directa por descarte?',
    '¿Qué riesgo operativo implicaría que la banda siguiera suministrando cajas cuando uno de los racks de destino ya alcanzó su límite?',
  ],
  startState: 'Línea apagada en reposo, tolva con cajas clasificadas listas y los tres racks vacíos.',
  endState: 'Línea detenida en reposo tras clasificar lotes, con contadores reiniciados y planta segura.',
  scene(S) {
    S.note('CENTRO DE DISTRIBUCIÓN · CLASIFICACIÓN 3 DESTINOS', 60, 40, 680);
    S.note('PANEL DE CONTROL Y CONTEO', 60, 470, 420);

    // Mando y señalización
    S.switch('SW_LINEA', '%I0.6', 80, 530);
    S.button('PB_RESET', '%I0.7', 190, 530);
    S.estop('EMERGENCIA', '%I1.0', 300, 530);
    S.add('tower', 'TORRE_ROJO', '%Q0.4', 460, 500, { amberAddress: '%Q0.5', greenAddress: '%Q0.6', soundAddress: '%Q0.7' });
    S.add('buzzer', 'ALARMA', '%Q1.0', 570, 530);

    // Marcadores de cuenta por destino
    S.add('score_display', 'CNT_A', 'C0', 80, 680, { width: 110, height: 70 });
    S.add('score_display', 'CNT_B', 'C1', 210, 680, { width: 110, height: 70 });
    S.add('score_display', 'CNT_C', 'C2', 340, 680, { width: 110, height: 70 });

    // Registro de señales complementarias de torreta y racks
    S.sym('%Q0.5', 'TORRE_AMBAR', 'Luz ámbar de la torreta de señalización');
    S.sym('%Q0.6', 'TORRE_VERDE', 'Luz verde de la torreta de señalización');
    S.sym('%Q0.7', 'TORRE_SIRENA', 'Sirena integrada en la torreta de aviso');
    S.sym('%I0.2', 'LLENO_A', 'Sensor de nivel de capacidad en rack A');
    S.sym('%I0.3', 'LLENO_B', 'Sensor de nivel de capacidad en rack B');
    S.sym('%I0.4', 'LLENO_C', 'Sensor de nivel de capacidad en rack C');

    // Banda principal y tolva clasificadora
    const cv1 = S.add('conveyor', 'CV_PRINCIPAL', '%Q0.0', 60, 300, { width: 340, height: 80, speed: 120 });
    const dsp = S.add('dispenser', 'DISPENSER', '', 0, 0, {
      dispenseInterval: 3.2,
      dispenseLimit: 9,
      dispenseColors: ['#e53935', '#1e88e5', '#43a047', '#c99960'],
    });
    S.mount(dsp, cv1, 40);

    const sRojo = S.add('color_sensor', 'SEN_ROJO', '%I0.0', 0, 0, { detectColor: '#e53935' });
    S.mount(sRojo, cv1, 160);

    const sAzul = S.add('color_sensor', 'SEN_AZUL', '%I0.1', 0, 0, { detectColor: '#1e88e5' });
    S.mount(sAzul, cv1, 260);

    // Primer desvío: rojas a Rack A (salida inferior), resto a tramo 2 (salida superior)
    const div1 = S.add('diverter', 'DIV_ROJO', '%Q0.2', 0, 0, { width: 170, height: 150 });
    S.dock(cv1, 'out', div1, 'in');

    const rackA = S.add('rack', 'RACK_A', '', 0, 0, { width: 170, height: 100, slots: 3, fullAddress: '%I0.2' });
    S.dock(div1, 'out_b', rackA, 'in');

    const cv2 = S.add('conveyor', 'CV_TRAMO2', '%Q0.1', 0, 0, { width: 260, height: 60, speed: 120 });
    S.dock(div1, 'out_a', cv2, 'in');

    // Segundo desvío: azules a Rack B (salida inferior), resto al ramal C (salida superior)
    const div2 = S.add('diverter', 'DIV_AZUL', '%Q0.3', 0, 0, { width: 170, height: 150 });
    S.dock(cv2, 'out', div2, 'in');

    const rackB = S.add('rack', 'RACK_B', '', 0, 0, { width: 170, height: 100, slots: 3, fullAddress: '%I0.3' });
    S.dock(div2, 'out_b', rackB, 'in');

    // Ramal de destino C con sensor de paso y rack C
    const cv3 = S.add('conveyor', 'CV_RAMAL_C', '%Q1.1', 0, 0, { width: 140, height: 60, speed: 120 });
    S.dock(div2, 'out_a', cv3, 'in');

    const senC = S.add('sensor', 'SEN_C', '%I0.5', 0, 0);
    S.mount(senC, cv3, 40);

    const rackC = S.add('rack', 'RACK_C', '', 0, 0, { width: 170, height: 100, slots: 3, fullAddress: '%I0.4' });
    S.dock(cv3, 'out', rackC, 'in');
  },
  reference(L) { programa(L); },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar la clasificación del centro de distribución. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando tengas lista la máquina en el tablero, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      {
        id: 'arranque',
        title: 'Arranque de la línea principal',
        say: 'Gira el selector LÍNEA para arrancar las bandas del centro de distribución.',
        act: { toggle: 'SW_LINEA' },
        expect: { all: [{ sig: 'CV_PRINCIPAL', is: true }, { sig: 'TORRE_ROJO.greenAddress', is: true }] },
        within: 3,
        ok: '¡Arrancó la línea! La torreta verde confirma que todo el transporte está en marcha.',
        fail: 'Giré el selector LÍNEA y las bandas no se movieron. Revisa el mando.',
        note: 'El selector debe activar todas las bandas y encender la luz verde de torreta.',
        avoid: 'No debe arrancar con emergencia metida ni con las bandas trabadas.',
      },
      {
        id: 'clasifica-roja',
        title: 'Desvío de caja roja a destino A',
        say: 'No toques nada. Espera a que la tolva dosifique la primera caja roja y mira el desvío.',
        act: { wait: 6 },
        expect: { holds: { ref: 'RACK_A', color: '#e53935' } },
        within: 8,
        ok: '¡Caja roja en el rack A! El primer desviador la mandó directito a su bahía.',
        fail: 'La caja roja no llegó al rack A. Se fue de largo o se atoró en el camino.',
        note: 'El sensor rojo detecta la caja y abre el primer desviador hacia el rack A.',
        avoid: 'La caja roja no debe continuar hacia el segundo tramo de banda.',
      },
      {
        id: 'clasifica-azul',
        title: 'Desvío de caja azul a destino B',
        say: 'Sigue observando sin tocar nada. La siguiente caja azul debe cruzar al rack B.',
        act: { wait: 6 },
        expect: { holds: { ref: 'RACK_B', color: '#1e88e5' } },
        within: 8,
        ok: '¡Ahí entró la azul al rack B! El segundo desviador respondió a tiempo.',
        fail: 'La caja azul no entró a su rack. Revisa la sincronía del segundo desvío.',
        note: 'El sensor azul activa el segundo desviador para recibir la caja en el rack B.',
        avoid: 'La caja azul no debe colarse al rack C ni quedarse atorada en el desviador.',
      },
      {
        id: 'clasifica-resto',
        title: 'Paso directo de caja al destino C',
        say: 'Sigue atento: las cajas verdes o de cartón no deben desviarse, van al rack C.',
        act: { wait: 6 },
        expect: { obj: 'RACK_C', key: 'stored', op: '>=', value: 1 },
        within: 8,
        ok: '¡Caja en el rack C! Todo lo que no era rojo ni azul siguió derecho.',
        fail: 'La caja no llegó al rack C. Algo la desvió por error o cayó al piso.',
        note: 'Las piezas que no son rojas ni azules pasan de largo por descarte hacia el rack C.',
        avoid: 'Ningún desviador debe activarse con piezas verdes o de cartón.',
      },
      {
        id: 'conteo-destinos',
        title: 'Verificación de lotes clasificados',
        say: 'Mira los marcadores numéricos: comprueba que las tres bahías tienen piezas.',
        act: { wait: 2 },
        expect: {
          all: [
            { obj: 'RACK_A', key: 'stored', op: '>=', value: 1 },
            { obj: 'RACK_B', key: 'stored', op: '>=', value: 1 },
            { obj: 'RACK_C', key: 'stored', op: '>=', value: 1 },
          ],
        },
        within: 3,
        ok: 'Los tres racks tienen mercancía registrada. La clasificación funciona.',
        fail: 'Algún rack quedó vacío o el conteo no registró la pieza que entró.',
        note: 'Cada estación acumula sus cajas y los marcadores reflejan el avance.',
        avoid: 'No debe haber piezas fuera de su destino asignado.',
      },
      {
        id: 'paro-emergencia',
        title: 'Paro de emergencia en plena marcha',
        say: '¡Prueba de fuego! Presiona la seta de PARO DE EMERGENCIA mientras la línea corre.',
        act: { press: 'EMERGENCIA' },
        expect: {
          all: [
            { sig: 'CV_PRINCIPAL', is: false },
            { sig: 'CV_TRAMO2', is: false },
            { sig: 'TORRE_ROJO.greenAddress', is: false },
          ],
        },
        within: 2,
        ok: '¡Frenado en seco! Las bandas se clavaron al instante y la luz verde se apagó.',
        fail: '¡Apreté la emergencia y las bandas siguen rodando! ¡Eso es un peligro!',
        note: 'El paro de emergencia debe cortar inmediatamente toda la tracción.',
        avoid: 'Las bandas jamás deben seguir avanzando con la seta apretada.',
      },
      {
        id: 'seguridad-emergencia',
        title: 'Bloqueo con emergencia activa',
        say: 'Deja la emergencia puesta y espera dos segundos: nada debe moverse.',
        act: { wait: 2 },
        expect: { sig: 'CV_PRINCIPAL', is: false },
        within: 2,
        ok: 'Línea totalmente bloqueada por seguridad. Como debe ser en un taller.',
        fail: '¡Hubo movimiento con la emergencia metida! Revisa el enclavamiento.',
        note: 'La emergencia mecánica retiene el corte hasta que sea liberada intencionalmente.',
        avoid: 'No debe haber arranques fortuitos mientras la seta siga clavada.',
      },
      {
        id: 'rearmar-emergencia',
        title: 'Reanudación tras liberar emergencia',
        say: 'Jala la seta de emergencia para liberarla y reanudar la operación normal.',
        act: { release: 'EMERGENCIA' },
        expect: { sig: 'CV_PRINCIPAL', is: true },
        within: 3,
        ok: 'Emergencia liberada y transporte en marcha otra vez sin problemas.',
        fail: 'Solté la emergencia pero la línea no quiso reanudar la marcha.',
        note: 'Al desenclavar la seta con el selector en marcha, el transporte vuelve a correr.',
        avoid: 'No debe quedarse bloqueado si el selector sigue en posición de marcha.',
      },
      {
        id: 'saturacion-bahia',
        title: 'Llenado hasta saturación de rack',
        say: 'No toques nada. Deja que sigan pasando cajas hasta que un rack se llene.',
        act: { wait: 16 },
        expect: { any: [{ sig: 'RACK_A.fullAddress', is: true }, { sig: 'RACK_B.fullAddress', is: true }, { sig: 'RACK_C.fullAddress', is: true }] },
        within: 25,
        ok: '¡Una bahía llegó a tres cajas! El sensor de lleno disparó a tiempo.',
        fail: 'Pasó el tiempo y ninguna bahía marcó lleno. Revisa la tolva y sensores.',
        note: 'Al acumular 3 cajas en cualquier rack, su sensor interno de lleno pasa a 1.',
        avoid: 'No debe permitir ingreso de piezas más allá del tope físico de la estantería.',
      },
      {
        id: 'paro-por-lleno',
        title: 'Paro automático por saturación y aviso',
        say: 'Comprueba que la línea se detuvo sola y que la alarma acústica está sonando.',
        act: { wait: 2 },
        expect: { all: [{ sig: 'CV_PRINCIPAL', is: false }, { sig: 'ALARMA', is: true }] },
        within: 3,
        ok: '¡Línea detenida y sirena chillando! Nadie va a meter más cajas aquí.',
        fail: 'El rack se llenó pero la banda sigue girando o la alarma no sonó.',
        note: 'Un rack lleno bloquea el avance general de la planta y activa la alarma audible.',
        avoid: 'La banda transportadora nunca debe seguir empujando cajas contra un rack lleno.',
      },
      {
        id: 'reinicio-conteo',
        title: 'Restablecimiento de marcadores',
        say: 'Aprieta el botón REINICIAR para poner en ceros los marcadores de las bahías.',
        act: { press: 'PB_RESET' },
        expect: { all: [{ sig: 'C0', is: false }, { sig: 'C1', is: false }, { sig: 'C2', is: false }] },
        within: 2,
        ok: '¡Marcadores en cero! Listos para el siguiente turno de trabajo.',
        fail: 'Apreté REINICIAR y los marcadores no volvieron a cero. Revisa el pulso.',
        note: 'El pulsador de reinicio pone a cero los marcadores de piezas clasificadas.',
        avoid: 'Los marcadores no deben ponerse en cero solos sin pulsar el botón.',
      },
      {
        id: 'cierre-jornada',
        title: 'Cierre de línea en reposo',
        say: 'Para terminar la jornada, gira el selector LÍNEA a cero.',
        act: { toggleOff: 'SW_LINEA' },
        expect: { all: [{ sig: 'CV_PRINCIPAL', is: false }, { sig: 'TORRE_ROJO.greenAddress', is: false }] },
        within: 2,
        ok: 'Centro de distribución en reposo. ¡Práctica impecable, colega!',
        fail: 'Apagué el selector y algo se quedó zumbando. Revisa el corte.',
        note: 'La práctica concluye con la línea en reposo y sin energía de movimiento.',
        avoid: 'No debe quedar ninguna banda girando al finalizar.',
      },
    ],
    rules: [
      {
        id: 'caja-intrusa-a',
        when: { holds: { ref: 'RACK_A', notColor: '#e53935' } },
        say: '¡Se coló una caja que no es roja en el rack A! Revisa el primer desviador.',
        severity: 'waste',
        mood: 'annoyed',
        target: 'RACK_A',
      },
      {
        id: 'caja-intrusa-b',
        when: { holds: { ref: 'RACK_B', notColor: '#1e88e5' } },
        say: '¡Esa caja no es azul y cayó en el rack B! La clasificación falló.',
        severity: 'waste',
        mood: 'annoyed',
        target: 'RACK_B',
      },
      {
        id: 'banda-con-rack-lleno',
        when: {
          all: [
            { any: [{ sig: 'RACK_A.fullAddress', is: true }, { sig: 'RACK_B.fullAddress', is: true }, { sig: 'RACK_C.fullAddress', is: true }] },
            { sig: 'CV_PRINCIPAL', is: true },
          ],
        },
        for: 1.5,
        say: '¡La banda sigue empujando con un rack lleno! Se van a aplastar las cajas.',
        severity: 'danger',
        mood: 'rage',
        target: 'CV_PRINCIPAL',
      },
    ],
  },
  variants: {
    'ignora-rack-lleno': {
      expectShout: 'banda-con-rack-lleno',
      program: (L) => programa(L, false),
    },
  },
};
