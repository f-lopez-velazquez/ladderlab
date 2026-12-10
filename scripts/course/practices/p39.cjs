/* P39 · Control de calidad con paro por tasa de defectos. */

function programa(L, falla = '') {
  const mSeguro = L.m();
  const mAlarmaDefectos = L.m();
  const mReset = L.m();
  const trigRojo = L.rise('@DETECTOR_ROJO');
  const trigBueno = L.rise('@S_FINAL');

  // Enclavamiento general de seguridad
  L.coil(mSeguro, ['@EMERGENCIA']);

  // Reset de registros: por pulsador de rearme, o fin de lote sano sin exceso de defectos
  L.coil(mReset,
    ['!@EMERGENCIA'],
    ['!@PARO'],
    ['@REARMAR'],
    ['C0', '!' + mAlarmaDefectos]
  );

  // Registro de piezas del lote (meta 8) y de piezas defectuosas (límite 3)
  L.ctu('C0', [[trigRojo], [trigBueno]], 8, mReset);
  L.ctu('C1', [[trigRojo]], 3, mReset);

  // Alarma retenida al alcanzar tres defectos en el lote
  L.coil(mAlarmaDefectos,
    [mSeguro, 'C1'],
    [mSeguro, mAlarmaDefectos, '!@REARMAR']
  );

  // Mando del desviador para enviar piezas rojas a la rampa de descarte
  L.tof('T1.0', [[mSeguro, '@DETECTOR_ROJO']], 1600);
  L.coil('@DESVIADOR', [mSeguro, 'T1.0']);

  // Mando de la cinta transportadora
  if (falla === 'sin-paro-defectos') {
    L.coil('@BANDA', [mSeguro, '@PARO', '@LINEA']);
  } else {
    L.coil('@BANDA', [mSeguro, '@PARO', '@LINEA', '!' + mAlarmaDefectos]);
  }

  // Señalización y avisos de planta
  L.coil('@ALARMA', [mSeguro, mAlarmaDefectos]);
  L.coil('@TORRE', ['!@EMERGENCIA'], [mSeguro, mAlarmaDefectos]);
  L.coil('@TORRE_VERDE', [mSeguro, '@BANDA', '!' + mAlarmaDefectos]);
  L.coil('@TORRE_AMBAR', [mSeguro, '@DESVIADOR']);
}

module.exports = {
  id: 39,
  title: 'Control de calidad con paro por tasa de defectos',
  level: 'Maestría',
  time: 150,
  scenario: 'En una línea de inspección óptica, las piezas defectuosas son derivadas al descarte. Si en un lote de ocho unidades aparecen tres o más defectuosas, la línea se detiene por exceso de merma.',
  objective: 'Separa unidades conformes y no conformes, acumulando la tasa de defectos con paro de seguridad.',
  goals: [
    'El sensor óptico identifica las piezas defectuosas y activa el desviador hacia la rampa de descarte.',
    'Las piezas conformes continúan por la cinta transportadora hasta almacenarse en el depósito de salida.',
    'Se registran las piezas totales del lote y las rechazadas de manera simultánea e independiente.',
    'Si se acumulan tres defectos en el lote en curso, la cinta frena de inmediato y suena la alarma.',
    'El rearme manual tras la inspección del operario borra la alarma y reinicia los registros del lote.',
  ],
  concepts: [
    'Inspección y triaje automatizado',
    'Conteo simultáneo de lote y defectos',
    'Bloqueo preventivo por merma crítica',
    'Reconocimiento manual de anomalía',
  ],
  roles: {
    LINEA: 'Interruptor rotativo de habilitación y marcha general de la línea de inspección.',
    PARO: 'Pulsador normalmente cerrado para interrupción operativa de la cinta transportadora.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte total de energía.',
    REARMAR: 'Pulsador normalmente abierto para reponer la alarma y normalizar los registros.',
    DETECTOR_ROJO: 'Sensor óptico de color ajustado para captar piezas defectuosas de tono rojo.',
    S_FINAL: 'Sensor fotoeléctrico de salida que confirma la llegada de piezas conformes.',
    BANDA: 'Contactor de potencia del motor de la cinta transportadora principal.',
    DESVIADOR: 'Actuador electromecánico de desvío hacia la rampa de descarte.',
    ALARMA: 'Avisador acústico continuo que advierte de tasa excesiva de defectos.',
    TORRE: 'Luz roja de la torreta de señalización: paro de emergencia o alarma de calidad.',
    TORRE_VERDE: 'Luz verde de la torreta indicadora de producción conforme en marcha.',
    TORRE_AMBAR: 'Luz ámbar de la torreta indicadora de maniobra de desvío activa.',
    LOTE: 'Visualizador digital de piezas totales inspeccionadas en el lote en curso.',
    DEFECTOS: 'Visualizador digital de piezas rechazadas por el control de calidad.',
  },
  hints: [
    'El desviador debe permanecer accionado el tiempo justo para asegurar la entrega completa a la rampa de rechazo.',
    'La acumulación de defectos debe detener la cinta al instante para impedir el avance de material no conforme.',
    'Un lote sano de ocho piezas debe limpiar los registros automáticamente para recibir el siguiente lote.',
  ],
  trouble: [
    'Las piezas defectuosas siguen hacia el depósito: revisa el tiempo de mantenimiento del desviador.',
    'La línea no detiene la marcha al llegar a tres defectos: verifica el corte del contactor principal.',
    'No es posible reanudar tras la alarma: comprueba que el pulsador de rearme limpie la memoria de fallo.',
  ],
  questions: [
    '¿Por qué una tasa alta de defectos debe detener la línea antes de completar el lote?',
    '¿Cuál es la ventaja de restablecer los registros automáticamente sólo cuando el lote resulta conforme?',
    '¿Por qué se requiere un rearme manual voluntario cuando se supera el umbral crítico de merma?',
  ],
  startState: 'Línea en reposo, cinta detenida, desviador en posición recta y sin alarmas.',
  endState: 'Inspección ejecutada, piezas clasificadas con exactitud y protección por merma verificada.',

  scene(S) {
    S.note('PANEL DE CONTROL Y MANDO DE INSPECCIÓN', 40, 20, 720);
    S.switch('LINEA', '%I0.0', 60, 70);
    S.button('REARMAR', '%I0.2', 180, 70);
    S.nc('PARO', '%I0.1', 300, 70);
    S.estop('EMERGENCIA', '%I0.3', 420, 70);

    S.add('buzzer', 'ALARMA', '%Q0.2', 540, 70);

    S.add('tower', 'TORRE', '%Q0.3', 640, 40, { greenAddress: '%Q0.4', amberAddress: '%Q0.5' });
    S.sym('%Q0.3', 'TORRE');
    S.sym('%Q0.4', 'TORRE_VERDE');
    S.sym('%Q0.5', 'TORRE_AMBAR');

    S.note('REGISTRO DE CONTROL DE CALIDAD', 40, 160, 480);
    S.add('score_display', 'LOTE', 'C0', 60, 200, { width: 120, height: 70 });
    S.add('score_display', 'DEFECTOS', 'C1', 220, 200, { width: 120, height: 70 });

    S.note('LÍNEA DE TRANSPORTE Y CLASIFICACIÓN', 40, 310, 800);
    const banda = S.add('conveyor', 'BANDA', '%Q0.0', 80, 420, { width: 480, height: 90, speed: 110, loop: false });
    const disp = S.add('dispenser', 'PIEZAS', '', 0, 0, {
      dispenseLimit: 12,
      dispenseInterval: 2.2,
      dispenseColorMode: 'mixed',
      dispenseColors: ['#e53935', '#43a047', '#e53935', '#e53935', '#43a047'],
    });
    S.mount(disp, banda, 40);

    const detector = S.add('color_sensor', 'DETECTOR_ROJO', '%I1.0', 0, 0, { detectColor: '#e53935' });
    S.mount(detector, banda, 340);

    const desviador = S.add('diverter', 'DESVIADOR', '%Q0.1', 0, 0, { width: 160, height: 140 });
    S.dock(banda, 'out', desviador, 'in');

    const descarte = S.add('chute', 'DESCARTE', '', 0, 0, { width: 120, height: 100 });
    S.dock(desviador, 'out_b', descarte, 'in');

    const buenas = S.add('rack', 'BUENAS', '', 0, 0, { slots: 8, width: 200, height: 140 });
    S.dock(desviador, 'out_a', buenas, 'in');

    const sFinal = S.add('sensor', 'S_FINAL', '%I1.1', 0, 0);
    S.mount(sFinal, banda, 440);
  },

  reference(L) {
    programa(L);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Comprobaremos la inspección óptica: desvío de defectuosas, conteo de lote y parada por merma crítica.',
    ready: 'Verifica el interruptor de línea en cero, seta lista y pulsa SIMULAR para dar comienzo a la prueba.',
    steps: [
      {
        id: 'arranque-linea',
        title: 'Puesta en marcha de la línea',
        say: 'Acciona el interruptor LINEA para alimentar las primeras piezas a inspeccionar.',
        act: { toggle: 'LINEA' },
        expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'TORRE.greenAddress', is: true }] },
        within: 2,
        ok: '¡Línea de inspección en marcha! Cinta avanzando y torreta en verde.',
        fail: 'Accioné LINEA y la cinta transportadora no arrancó.',
        note: 'La habilitación de línea pone en funcionamiento la cinta y autoriza el suministro de piezas.',
        avoid: 'El desviador no debe activarse en vacío sin detectar piezas rojas.',
      },
      {
        id: 'deteccion-y-desvio',
        title: 'Desvío de pieza defectuosa',
        say: 'Observa la llegada de una pieza roja: el sensor la detecta y el desviador actúa.',
        act: { none: true },
        expect: { all: [{ sig: 'DETECTOR_ROJO', is: true }, { sig: 'DESVIADOR', is: true }] },
        within: 8,
        ok: '¡Defecto detectado! Desviador abierto hacia la rampa de descarte.',
        fail: 'La pieza roja pasó sin activar el desviador o no se detectó.',
        note: 'El sensor de color acciona el desviador canalizando la pieza a la rampa de rechazo.',
        avoid: 'Las piezas rojas no deben llegar al depósito de piezas conformes.',
      },
      {
        id: 'paro-tasa-defectos',
        title: 'Paro por merma crítica',
        say: 'Al acumularse tres piezas defectuosas en el lote: la cinta frena y suena la alarma.',
        act: { none: true },
        expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'ALARMA', is: true }, { sig: 'TORRE', is: true }] },
        within: 14,
        ok: '¡Paro por merma alcanzado! Cinta detenida y alarma sonora activa.',
        fail: 'Se acumularon tres defectos y la línea no se detuvo.',
        note: 'Tres defectos sucesivos delatan una anomalía grave en el proceso previo exigiendo intervención.',
        avoid: 'La cinta no debe continuar suministrando piezas con exceso de merma.',
      },
      {
        id: 'bloqueo-sin-rearme',
        title: 'Bloqueo preventivo de marcha',
        say: 'Comprueba que con la alarma sonando la cinta permanezca completamente detenida.',
        act: { wait: 1.5 },
        expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'ALARMA', is: true }] },
        within: 3,
        ok: '¡Línea bloqueada con total seguridad! Imposible avanzar sin rearmar.',
        fail: 'La cinta intentó arrancar antes de rearmar la anomalía.',
        note: 'El enclavamiento de fallo retiene el corte hasta la intervención formal del supervisor.',
        avoid: 'No debe autorizarse marcha sin reconocimiento voluntario.',
      },
      {
        id: 'rearme-alarma',
        title: 'Reconocimiento y rearme manual',
        say: 'Pulsa el botón REARMAR para reconocer el fallo y normalizar los registros.',
        act: { press: 'REARMAR' },
        expect: { all: [{ sig: 'ALARMA', is: false }, { sig: 'BANDA', is: true }] },
        within: 2,
        ok: '¡Alarma despejada! Cinta reanudando marcha y registros inicializados.',
        fail: 'Pulsé REARMAR y la alarma no se canceló o la cinta no arrancó.',
        note: 'El rearme voluntario confirma la revisión y autoriza la reanudación del proceso.',
        avoid: 'La alarma no debe apagarse sin accionar el pulsador de rearme.',
      },
      {
        id: 'paro-emergencia',
        title: 'Prueba de parada de emergencia',
        say: 'Acciona la seta de PARO DE EMERGENCIA en plena marcha de la cinta.',
        act: { press: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: false }, { sig: 'BANDA', is: false }, { sig: 'TORRE', is: true }] },
        within: 2,
        ok: '¡Corte de emergencia instantáneo! Motores desenergizados.',
        fail: 'Apreté la seta de emergencia y la cinta continuó funcionando.',
        note: 'La emergencia desconecta la potencia de todos los actuadores de la línea.',
        avoid: 'Ningún equipo debe mantenerse activo bajo corte de emergencia.',
      },
      {
        id: 'rearme-emergencia',
        title: 'Desenclave y reposo seguro',
        say: 'Desenclava la seta de emergencia para devolver la instalación al reposo.',
        act: { release: 'EMERGENCIA' },
        expect: { sig: 'EMERGENCIA', is: true },
        within: 2,
        ok: '¡Seta desenclavada! Instalación en reposo seguro. ¡Prueba superada!',
        fail: 'La cinta arrancó de golpe sin confirmación al desenclavar la seta.',
        note: 'El restablecimiento de la seta deja el sistema listo sin arranques bruscos.',
        avoid: 'No arrancar sin una acción voluntaria tras la emergencia.',
      },
    ],
  },

  variants: {
    'sin-paro-defectos': {
      expectFail: true,
      program(L) {
        programa(L, 'sin-paro-defectos');
      },
    },
  },
};
