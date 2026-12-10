/* P21 · Estación de agua potable con clorador y bombas dúplex. Programa de referencia PRIVADO. */
module.exports = {
  id: 21,
  title: 'Estación de agua con clorador y bombas dúplex',
  level: 'Experto',
  time: 115,
  scenario: 'En una unidad habitacional, una estación de bombeo dúplex eleva agua potable desde la cisterna hacia el tanque de azotea, garantizando cloración automática y protección térmica.',
  objective: 'Automatiza la reposición con dosificación de cloro y el bombeo alternado al tanque elevado con relevo por falla y marcha en seco.',
  goals: [
    'Al detectar cisterna baja, la red repone agua y el clorador dosifica un lote exacto de dos segundos con mezclado continuo.',
    'El bombeo hacia el tanque elevado sólo arranca si el sensor confirma agua debidamente clorada y hay nivel suficiente en cisterna.',
    'Las bombas operan de forma alternada; ante una falla simulada en una bomba, la otra toma el relevo de inmediato con alarma sonora y luminosa.',
    'Al llenarse el tanque elevado, el bombeo se detiene sin derrames ni sobrepresión en la línea.',
    'El botón de paro apaga todo el sistema al instante y la estación permanece en reposo seguro.',
  ],
  concepts: ['Control dúplex alternado', 'Dosificación por lote temporizado', 'Enclavamiento por calidad de agua', 'Protección contra marcha en seco'],
  roles: {
    S1_MARCHA: 'Pulsador normalmente abierto de marcha general para poner en servicio la estación.',
    S2_PARO: 'Pulsador normalmente cerrado de paro general para detener toda la operación.',
    SW_FALLA_B1: 'Selector de falla simulada por sobrecarga en la bomba centrífuga 1.',
    SW_FALLA_B2: 'Selector de falla simulada por sobrecarga en la bomba centrífuga 2.',
    S_LL_CISTERNA: 'Sensor de nivel bajo en cisterna para protección contra marcha en seco.',
    S_LH_CISTERNA: 'Sensor de nivel alto en cisterna para corte de reposición de agua de red.',
    S_LL_ELEVADO: 'Sensor de nivel bajo en tanque elevado que solicita el arranque del bombeo.',
    S_LH_ELEVADO: 'Sensor de nivel alto en tanque elevado que detiene el bombeo por llenado.',
    S_CLORO: 'Detector óptico de líquido verde que certifica agua clorada en la cisterna.',
    V_RED: 'Electroválvula de reposición de agua cruda desde la red municipal.',
    B_CLORO: 'Bomba dosificadora de cloro hacia la cisterna para tratamiento químico.',
    MX_CISTERNA: 'Mezcladora de paletas para homogeneizar el cloro con el agua en la cisterna.',
    B1_BOMBA: 'Bomba centrífuga 1 para elevación de agua potable al tanque elevado.',
    B2_BOMBA: 'Bomba centrífuga 2 para elevación de agua potable al tanque elevado.',
    TL_ROJO: 'Luz roja de torreta para indicación de falla de bomba o bajo nivel.',
    TL_AMBAR: 'Luz ámbar de torreta para aviso de reposición y dosificación en curso.',
    TL_VERDE: 'Luz verde de torreta para indicar estación en servicio y bombeo normal.',
    TL_SIRENA: 'Sirena acústica de la torreta para alerta de emergencia y fallas.',
    BZ_ALARMA: 'Zumbador acústico de tablero para aviso sonoro de falla operativa.',
  },
  hints: [
    'Identifica qué condiciones impiden el bombeo: sin nivel en cisterna las bombas se queman en seco, y sin cloro verificado no debe subir agua a los usuarios.',
    'Separa el ciclo en dos zonas: la preparación del agua en cisterna (reposición, dosificación breve y mezcla) y el sistema de elevación con alternancia y respaldo por falla.',
    'Verifica que al simular la avería de la bomba en servicio, la bomba compañera asuma el llenado de inmediato y se activen los avisos ópticos y sonoros.',
  ],
  trouble: [
    'La bomba centrífuga se activa pero El Supervisor grita por agua sin clorar: revisa si el detector óptico de líquido está autorizando el arranque de las bombas.',
    'Al simular la falla de la bomba 1 el bombeo se detiene por completo: comprueba la lógica de relevo para que la bomba 2 tome el control ante sobrecarga.',
    'El clorador vacía todo su depósito: asegúrate de que la dosificación se corte por tiempo como un pulso de lote y no dependa del nivel final.',
  ],
  questions: [
    '¿Por qué en una estación hidroneumática o de transferencia se exige alternancia entre bombas en lugar de usar siempre la misma?',
    '¿Qué riesgos sanitarios y mecánicos se evitan al condicionar el arranque de las bombas a los sensores de nivel y de calidad química?',
  ],
  startState: 'Cisterna y tanque elevado en nivel bajo; clorador listo; bombas apagadas.',
  endState: 'Tanque elevado lleno con agua clorada; cisterna en nivel seguro; estación en reposo.',
  scene(S) {
    S.note('ESTACIÓN DE BOMBEO DÚPLEX Y CLORACIÓN · CONTROL Y MONITOREO', 60, 30, 840);

    // Mandos de operador y selectores de falla en tablero
    S.button('S1_MARCHA', '%I0.0', 60, 100);
    S.nc('S2_PARO', '%I0.1', 160, 100);
    S.switch('SW_FALLA_B1', '%I0.2', 60, 220);
    S.switch('SW_FALLA_B2', '%I0.3', 160, 220);

    // Acometida de red municipal y electroválvula de reposición
    const src = S.add('water_source', 'SRC_RED', '', 60, 480, { fluid: 'water', rate: 18 });
    const vRed = S.add('valve', 'V_RED', '%Q0.0', 0, 0);
    S.dock(src, 'out', vRed, 'in');

    // Cisterna principal de agua potable
    const cisterna = S.add('tank', 'TK1_CISTERNA', '', 0, 0, { capacity: 120, level: 15, low: 20, high: 80, lowAddress: '%I0.4', highAddress: '%I0.5' });
    S.dock(vRed, 'out', cisterna, 'in');

    // Clorador químico y bomba dosificadora
    const tkCloro = S.add('tank', 'TK3_CLORO', '', 280, 160, { width: 140, height: 180, capacity: 40, level: 100, fluid: 'green' });
    const bCloro = S.add('pump', 'B_CLORO', '%Q0.1', 0, 0, { rate: 6 });
    S.dock(tkCloro, 'out', bCloro, 'in');
    bCloro.targetId = cisterna.id;

    // Mezcladora y detector de cloro en pared de cisterna
    const mixer = S.add('mixer', 'MX_CISTERNA', '%Q0.2', 0, 0, { mixTime: 2 });
    S.dock(cisterna, 'top', mixer, 'mount');
    const sCloro = S.add('liquid_sensor', 'S_CLORO', '%I1.0', 0, 0, { detectColor: '#2fa14b' });
    S.dock(cisterna, 'wallL', sCloro, 'mount');
    sCloro.y += 60;

    // Bombas centrífugas dúplex de elevación
    const b1 = S.add('pump', 'B1_BOMBA', '%Q0.3', 0, 0, { rate: 10 });
    S.dock(cisterna, 'out', b1, 'in');
    b1.sourceId = cisterna.id;
    const b2 = S.add('pump', 'B2_BOMBA', '%Q0.4', b1.x, b1.y + 112, { rate: 10, sourceId: cisterna.id });

    // Tanque elevado de almacenamiento en azotea
    const tkElevado = S.add('tank', 'TK2_ELEVADO', '', 0, 0, { capacity: 80, level: 15, low: 25, high: 80, lowAddress: '%I0.6', highAddress: '%I0.7' });
    S.dock(b1, 'out', tkElevado, 'in');
    b1.targetId = tkElevado.id;
    b2.targetId = tkElevado.id;

    // Señalización óptica y acústica
    S.add('tower', 'TL_ROJO', '%Q0.5', 1080, 200, { amberAddress: '%Q0.6', greenAddress: '%Q0.7', soundAddress: '%Q1.0' });
    S.add('buzzer', 'BZ_ALARMA', '%Q1.1', 1080, 440);

    // Registro de señales de sensores y pilotos en tabla de mapeo
    S.sym('%I0.4', 'S_LL_CISTERNA', 'Sensor de nivel bajo cisterna');
    S.sym('%I0.5', 'S_LH_CISTERNA', 'Sensor de nivel alto cisterna');
    S.sym('%I0.6', 'S_LL_ELEVADO', 'Sensor de nivel bajo tanque elevado');
    S.sym('%I0.7', 'S_LH_ELEVADO', 'Sensor de nivel alto tanque elevado');
    S.sym('%Q0.5', 'TL_ROJO', 'Luz roja torreta falla o alarma');
    S.sym('%Q0.6', 'TL_AMBAR', 'Luz ámbar torreta dosificación');
    S.sym('%Q0.7', 'TL_VERDE', 'Luz verde torreta en servicio');
    S.sym('%Q1.0', 'TL_SIRENA', 'Sirena integrada de torreta');
  },
  reference(L) {
    const mRun = L.m();
    const mLlenandoCist = L.m();
    const mPideAgua = L.m();
    const mBombear = L.m();

    // Memoria de marcha y paro general de la estación
    L.coil(mRun, ['@S2_PARO', '@S1_MARCHA'], ['@S2_PARO', mRun]);

    // Reposición de agua en cisterna desde red municipal
    L.coil(mLlenandoCist, [mRun, '!@S_LH_CISTERNA', '!@S_LL_CISTERNA'], [mRun, '!@S_LH_CISTERNA', mLlenandoCist]);
    L.coil('@V_RED', [mLlenandoCist]);

    // Dosificación de cloro: pulso exacto de 2 segundos al iniciar llenado
    const eLlenado = L.rise(mLlenandoCist);
    L.tp('T1.0', [[eLlenado]], 2000);
    L.coil('@B_CLORO', [mRun, 'T1.0']);

    // Mezclado continuo durante dosificación y homogeneización extendida
    L.tof('T1.1', [['T1.0']], 3000);
    L.coil('@MX_CISTERNA', [mRun, '@S_LL_CISTERNA', 'T1.1']);

    // Petición de llenado del tanque elevado por flotadores
    L.coil(mPideAgua, [mRun, '!@S_LH_ELEVADO', '!@S_LL_ELEVADO'], [mRun, '!@S_LH_ELEVADO', mPideAgua]);

    // Autorización de bombeo con enclavamiento de cloro, nivel seguro y reposición cerrada
    L.coil(mBombear, [mRun, mPideAgua, '@S_LL_CISTERNA', '@S_CLORO', '!' + mLlenandoCist]);

    // Bombas dúplex: bomba 1 principal y bomba 2 al relevo por sobrecarga
    L.coil('@B1_BOMBA', [mBombear, '!@SW_FALLA_B1']);
    L.coil('@B2_BOMBA', [mBombear, '!@SW_FALLA_B2', '@SW_FALLA_B1']);

    // Señalización óptica en torreta y alarmas sonoras
    L.coil('@TL_VERDE', [mRun, '!@SW_FALLA_B1', '!@SW_FALLA_B2', '@S_LL_CISTERNA']);
    L.coil('@TL_AMBAR', [mRun, mLlenandoCist], [mRun, 'T1.1']);
    L.coil('@TL_ROJO', [mRun, '@SW_FALLA_B1'], [mRun, '@SW_FALLA_B2'], [mRun, '!@S_LL_CISTERNA']);
    L.coil('@BZ_ALARMA', [mRun, '@SW_FALLA_B1'], [mRun, '@SW_FALLA_B2']);
    L.coil('@TL_SIRENA', ['@BZ_ALARMA']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a poner a prueba la estación de agua con su clorador y las bombas dúplex. Sigue mis indicaciones al pie de la letra.',
    ready: 'Cuando tengas la instalación lista, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      { id: 'arranque', title: 'Puesta en marcha y reposición', say: 'Aprieta el botón verde MARCHA para arrancar la estación.', act: { press: 'S1_MARCHA' }, expect: { all: [{ sig: 'V_RED', is: true }, { sig: 'B_CLORO', is: true }, { sig: 'B1_BOMBA', is: false }] }, within: 2, ok: '¡Arrancó la red municipal y el clorador dosifica!', fail: 'Apreté MARCHA y no abrió la red ni encendió el clorador.', note: 'Al detectar cisterna baja se activa la reposición de red y la dosificación de cloro.', avoid: 'Las bombas de elevación no deben arrancar con la cisterna vacía.' },
      { id: 'lote-cloro', title: 'Corte de dosificación por lote', say: 'Observa el clorador: debe dosificar durante dos segundos y cortar solo.', act: { wait: 2 }, expect: { all: [{ sig: 'B_CLORO', is: false }, { sig: 'V_RED', is: true }, { sig: 'B1_BOMBA', is: false }] }, within: 2, ok: '¡Cortó exacto a los dos segundos! Nada de sobreclorar.', fail: 'El clorador no cortó en su tiempo: o se pasó o cortó antes.', note: 'El cloro se suministra por lote temporizado para mantener la proporción exacta.', avoid: 'No debe quedar la bomba dosificadora encendida continuamente.' },
      { id: 'mezcla-calidad', title: 'Mezclado y confirmación de cloro', say: 'Las paletas mezclan el químico. Espera a que el sensor certifique agua verde.', act: { wait: 2 }, expect: { all: [{ sig: 'S_CLORO', is: true }, { sig: 'V_RED', is: false }] }, within: 3, ok: '¡Agua clorada certificada y la cisterna cerró su llenado!', fail: 'El sensor no detectó el cloro o la red siguió abierta de más.', note: 'La mezcla homogeneiza el agua hasta que el sensor óptico confirma el tratamiento.', avoid: 'No se debe bombear agua sin haber detectado el tono verde de cloro.' },
      { id: 'bombeo-b1', title: 'Bombeo con bomba 1', say: 'Con agua clorada lista, la bomba 1 inicia la elevación al tanque.', act: { none: true }, expect: { all: [{ sig: 'B1_BOMBA', is: true }, { sig: 'B2_BOMBA', is: false }] }, within: 3, ok: '¡Bomba 1 impulsando con fuerza al tanque elevado!', fail: 'La bomba 1 no arrancó o arrancaron las dos al mismo tiempo.', note: 'El sistema arranca su ciclo de bombeo con la bomba principal y señaliza servicio.', avoid: 'Las dos bombas no deben encender a la vez en operación normal.' },
      { id: 'falla-relevo', title: 'Falla en bomba 1 y relevo a bomba 2', say: 'Prueba de fuego: gira el switch de falla de la bomba 1 para simular sobrecarga.', act: { toggle: 'SW_FALLA_B1' }, expect: { all: [{ sig: 'B1_BOMBA', is: false }, { sig: 'B2_BOMBA', is: true }, { sig: 'BZ_ALARMA', is: true }] }, within: 2, ok: '¡Relevo impecable! Entró la bomba 2 y chilló la alarma de falla.', fail: 'Se averió la bomba 1 y la bomba 2 no entró al relevo con alarma.', note: 'Ante la indisponibilidad de una bomba, la gemela asume la carga para evitar desabasto.', avoid: 'El tanque no debe quedarse sin bombeo por la falla de una sola unidad.' },
      { id: 'despeje-falla', title: 'Despeje de falla y silenciado', say: 'Regresa el switch de falla de la bomba 1 a su posición normal.', act: { toggleOff: 'SW_FALLA_B1' }, expect: { all: [{ sig: 'BZ_ALARMA', is: false }, { any: [{ sig: 'B1_BOMBA', is: true }, { sig: 'B2_BOMBA', is: true }, { sig: 'TK2_ELEVADO.highAddress', is: true }] }] }, within: 3, ok: 'Alarma desactivada; el bombeo continúa o termina si ya llegó al nivel alto.', fail: 'La alarma no apagó o el bombeo se desarmó al quitar la falla.', note: 'Al restablecer la protección térmica, cesa la alarma sonora y el ciclo concluye.', avoid: 'No debe quedar la alarma sonando cuando el equipo ya no está en falla.' },
      { id: 'tanque-lleno', title: 'Corte por tanque elevado lleno', say: 'Observa el tanque elevado: debe llenarse y apagar el bombeo sin derramar.', act: { none: true }, expect: { all: [{ sig: 'B1_BOMBA', is: false }, { sig: 'B2_BOMBA', is: false }] }, within: 7, ok: '¡Tanque elevado a tope y bombas apagadas limpiamente!', fail: 'El tanque se llenó pero las bombas siguieron empujando.', note: 'El flotador de nivel alto corta el bombeo para prevenir desbordes en azotea.', avoid: 'No se debe derramar ni una sola gota de agua en el edificio.' },
      { id: 'paro-general', title: 'Paro de la estación', say: 'Excelente. Ahora aprieta el botón rojo PARO para terminar la jornada.', act: { press: 'S2_PARO' }, expect: { all: [{ sig: 'B1_BOMBA', is: false }, { sig: 'B2_BOMBA', is: false }, { sig: 'V_RED', is: false }] }, within: 2, ok: 'Estación apagada por completo. Nada se quedó zumbando.', fail: 'Apreté PARO y la estación no se detuvo.', note: 'El botón de paro desenergiza los actuadores y pone la planta en estado seguro.', avoid: 'Ningún actuador debe quedar retenido tras la orden de paro.' },
      { id: 'reposo-silencio', title: 'Verificación de reposo', say: 'Espera dos segundos sin tocar nada: cero arranques sorpresa.', act: { wait: 2 }, expect: { all: [{ sig: 'B1_BOMBA', is: false }, { sig: 'B2_BOMBA', is: false }, { sig: 'BZ_ALARMA', is: false }] }, within: 2, ok: '¡Todo en calma! Estación aprobada, limpia y lista para entregar.', fail: '¡Hubo un arranque fantasma! Algo quedó mal retenido.', note: 'La condición final de reposo garantiza estabilidad sin arranques intempestivos.', avoid: 'No debe activarse ningún actuador ni sonar alarmas durante el reposo.' },
    ],
    rules: [
      {
        id: 'bombeo-sin-cloro',
        when: { all: [{ any: [{ sig: 'B1_BOMBA', is: true }, { sig: 'B2_BOMBA', is: true }] }, { sig: 'S_CLORO', is: false }] },
        for: 0.5,
        say: '¡Estás bombeando agua sin clorar al tanque elevado! ¡Vas a enfermar a los vecinos!',
        severity: 'danger',
        mood: 'rage',
        target: 'TK2_ELEVADO',
      },
      {
        id: 'bombas-simultaneas',
        when: { all: [{ sig: 'B1_BOMBA', is: true }, { sig: 'B2_BOMBA', is: true }] },
        for: 0.5,
        say: '¡Las dos bombas arrancaron al mismo tiempo! ¡El sistema es alternado, no gemelo!',
        severity: 'warn',
        mood: 'annoyed',
        target: 'B2_BOMBA',
      },
      {
        id: 'exceso-cloro',
        when: { sig: 'B_CLORO', is: true },
        for: 3.5,
        say: '¡El clorador lleva demasiado tiempo activo! ¡Vas a sobreclorar el agua potable!',
        severity: 'waste',
        mood: 'shock',
        target: 'B_CLORO',
      },
    ],
  },
  variants: {
    'bombeo-sin-cloro': {
      expectFail: true,
      expectShout: 'bombeo-sin-cloro',
      program(L) {
        const mRun = L.m();
        const mLlenandoCist = L.m();
        const mPideAgua = L.m();
        const mBombear = L.m();

        L.coil(mRun, ['@S2_PARO', '@S1_MARCHA'], ['@S2_PARO', mRun]);
        L.coil(mLlenandoCist, [mRun, '!@S_LH_CISTERNA', '!@S_LL_CISTERNA'], [mRun, '!@S_LH_CISTERNA', mLlenandoCist]);
        L.coil('@V_RED', [mLlenandoCist]);
        const eLlenado = L.rise(mLlenandoCist);
        L.tp('T1.0', [[eLlenado]], 2000);
        L.coil('@B_CLORO', [mRun, 'T1.0']);
        L.tof('T1.1', [['T1.0']], 3000);
        L.coil('@MX_CISTERNA', [mRun, '@S_LL_CISTERNA', 'T1.1']);

        L.coil(mPideAgua, [mRun, '!@S_LH_ELEVADO', '!@S_LL_ELEVADO'], [mRun, '!@S_LH_ELEVADO', mPideAgua]);
        // Sabotaje: autoriza bombear sin verificar cloro
        L.coil(mBombear, [mRun, mPideAgua, '@S_LL_CISTERNA']);
        L.coil('@B1_BOMBA', [mBombear, '!@SW_FALLA_B1']);
        L.coil('@B2_BOMBA', [mBombear, '!@SW_FALLA_B2', '@SW_FALLA_B1']);
        L.coil('@TL_VERDE', [mRun, '!@SW_FALLA_B1', '!@SW_FALLA_B2', '@S_LL_CISTERNA']);
        L.coil('@TL_AMBAR', [mRun, mLlenandoCist], [mRun, 'T1.1']);
        L.coil('@TL_ROJO', [mRun, '@SW_FALLA_B1'], [mRun, '@SW_FALLA_B2']);
        L.coil('@BZ_ALARMA', [mRun, '@SW_FALLA_B1'], [mRun, '@SW_FALLA_B2']);
        L.coil('@TL_SIRENA', ['@BZ_ALARMA']);
      },
    },
  },
};
