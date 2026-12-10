/* P24 · Selector de receta: verde o naranja. Programa de referencia PRIVADO. */
module.exports = {
  id: 24,
  title: 'Selector de receta: verde o naranja',
  level: 'Experto',
  time: 120,
  scenario: 'Línea de formulación química que fabrica dos productos según la receta elegida con un selector: VERDE (azul + amarillo) o NARANJA (rojo + amarillo), con verificación óptica y rechazo antes del envasado.',
  objective: 'Dosifica y mezcla la receta seleccionada con INICIO, memoriza la receta durante el lote y valida el color antes de trasvasar.',
  goals: [
    'INICIO memoriza la receta seleccionada (0=verde, 1=naranja) y arranca la dosificación correspondiente.',
    'Mover el selector durante la fabricación no altera la receta ni las bombas del lote en curso.',
    'La mezcladora homogeneiza los colorantes antes de que el detector óptico valide el color.',
    'El lote aprobado pasa al depósito de producto; si el color no coincide se bloquea con aviso sonoro.',
    'El depósito de producto se evacua por completo antes de recibir una receta diferente para evitar contaminación.',
    'El botón de paro y la seta de emergencia detienen inmediatamente todas las bombas y actuadores.',
  ],
  concepts: ['Memorización de receta', 'Control de dosificación', 'Verificación óptica', 'Enclavamiento de seguridad'],
  roles: {
    S1_INICIO: 'Pulsador verde de marcha: fija la receta del selector e inicia el ciclo de fabricación.',
    S2_PARO: 'Pulsador rojo normalmente cerrado: detiene el proceso y corta todas las salidas.',
    S0_EMERGENCIA: 'Seta de paro de emergencia: desactiva de inmediato todas las bombas y actuadores.',
    S3_RECETA: 'Selector de receta de dos posiciones fijas: 0 para verde y 1 para naranja.',
    B1_DET_VERDE: 'Detector óptico de color: se activa cuando el líquido en mezcla es verde.',
    B2_DET_NARANJA: 'Detector óptico de color: se activa cuando el líquido en mezcla es naranja.',
    SL1_MEZCLA_MIN: 'Sensor de nivel mínimo del depósito de mezcla: detecta presencia de líquido.',
    SL2_MEZCLA_MAX: 'Sensor de nivel máximo del depósito de mezcla: corta la dosificación de entrada.',
    SL3_PROD_MIN: 'Sensor de nivel mínimo del depósito de producto terminado.',
    SL4_PROD_MAX: 'Sensor de nivel máximo del depósito de producto terminado.',
    P1_AZUL: 'Bomba centrífuga que impulsa colorante azul hacia el depósito de mezcla.',
    P2_AMARILLO: 'Bomba centrífuga que impulsa colorante amarillo hacia el depósito de mezcla.',
    P3_ROJO: 'Bomba centrífuga que impulsa colorante rojo hacia el depósito de mezcla.',
    MX1_MEZCLA: 'Motor de la mezcladora de paletas para homogeneizar los colorantes.',
    V1_PRODUCTO: 'Electroválvula de trasvase: comunica la mezcla aprobada con el depósito de producto.',
    V2_DRENAJE: 'Electroválvula de evacuación y despacho del depósito de producto terminado.',
    H1_MARCHA: 'Piloto verde que indica ciclo de fabricación en proceso.',
    H2_RECETA_VERDE: 'Piloto verde que indica receta verde memorizada y activa en el lote.',
    H3_RECETA_NARANJA: 'Piloto ámbar que indica receta naranja memorizada y activa en el lote.',
    H4_ALARMA: 'Piloto rojo de alarma por discrepancia de color o paro de emergencia.',
    BZ1_AVISO: 'Sirena acústica de aviso cuando un lote es rechazado por color incorrecto.',
  },
  hints: [
    'Identifica qué colorantes componen cada receta (azul y amarillo para verde; rojo y amarillo para naranja) y qué bombas deben encenderse en cada caso.',
    'Usa marcas internas para memorizar la receta en el ciclo de subida de INICIO; así los cambios posteriores en el selector físico no alterarán el lote.',
    'Organiza el ciclo por etapas secuenciales: dosificación hasta nivel alto, tiempo de mezcla, confirmación con el detector óptico y apertura de la válvula.',
  ],
  trouble: [
    'La receta cambia a mitad de camino al mover el selector: revisa si estás leyendo la entrada física del selector en vez de una marca memorizada al inicio.',
    'El detector nunca valida el color: comprueba que las paletas giren el tiempo necesario para homogeneizar antes de evaluar la señal óptica.',
    'El líquido pasa al tanque final con el color equivocado: asegura que la electroválvula de trasvase requiera la señal afirmativa del detector.',
  ],
  questions: [
    '¿Por qué en procesos químicos es crítico memorizar la receta con el botón de arranque en lugar de leer el selector en tiempo real?',
    '¿Qué consecuencias operativas tendría transferir una mezcla rechazada al depósito de producto terminado?',
    '¿Por qué es indispensable drenar el depósito de producto antes de formular una receta con tonalidad diferente?',
  ],
  startState: 'Planta en reposo, depósitos vacíos, selector en verde (0) y paros habilitados.',
  endState: 'Lotes verde y naranja fabricados, validados ópticamente y transferidos sin contaminación.',
  scene(S) {
    S.note('LÍNEA DE DOSIFICACIÓN Y MEZCLADO POR RECETAS', 60, 30, 800);
    S.note('PUPITRE DE CONTROL', 60, 90, 380);
    S.note('ZONA DE MEZCLA Y DETECCIÓN ÓPTICA', 500, 90, 480);
    S.note('DEPÓSITO DE PRODUCTO TERMINADO', 1260, 90, 300);

    // Pupitre de mando
    S.button('S1_INICIO', '%I0.0', 70, 150);
    S.nc('S2_PARO', '%I0.1', 170, 150);
    S.estop('S0_EMERGENCIA', '%I0.2', 270, 150);
    S.switch('S3_RECETA', '%I0.3', 370, 150);

    // Señalización y pilotos
    S.lamp('H1_MARCHA', '%Q0.6', 70, 270, '#43a047');
    S.lamp('H2_RECETA_VERDE', '%Q0.7', 150, 270, '#2fa14b');
    S.lamp('H3_RECETA_NARANJA', '%Q1.0', 230, 270, '#e8841b');
    S.lamp('H4_ALARMA', '%Q1.1', 310, 270, '#e53935');
    S.add('buzzer', 'BZ1_AVISO', '%Q1.2', 380, 270);

    // Mapeo de niveles para ambos depósitos
    S.sym('%I0.6', 'SL1_MEZCLA_MIN', 'Nivel mínimo mezcla');
    S.sym('%I0.7', 'SL2_MEZCLA_MAX', 'Nivel máximo mezcla');
    S.sym('%I1.0', 'SL3_PROD_MIN', 'Nivel mínimo producto');
    S.sym('%I1.1', 'SL4_PROD_MAX', 'Nivel máximo producto');

    // Depósito de mezcla con mezcladora y un detector de color en cada pared (bajados para no cruzar las tuberías de entrada).
    const tkMezcla = S.add('tank', 'TK_MEZCLA', '', 960, 220, {
      width: 200, height: 270, capacity: 100, level: 0, low: 20, high: 60,
      lowAddress: '%I0.6', highAddress: '%I0.7', reverseAddress: '%Q0.4', rate: 25,
    });
    const mx = S.add('mixer', 'MX1_MEZCLA', '%Q0.3', 0, 0, { mixTime: 1.0 });
    S.dock(tkMezcla, 'top', mx, 'mount');

    const sVerde = S.add('liquid_sensor', 'B1_DET_VERDE', '%I0.4', 0, 0, { detectColor: '#2fa14b' });
    S.dock(tkMezcla, 'wallL', sVerde, 'mount');
    sVerde.y += 70;
    const sNaranja = S.add('liquid_sensor', 'B2_DET_NARANJA', '%I0.5', 0, 0, { detectColor: '#e8841b' });
    S.dock(tkMezcla, 'wallR', sNaranja, 'mount');
    sNaranja.y += 70;

    // Fuentes de colorantes y bombas hacia mezcla (las tres líneas llegan a la entrada lateral del depósito).
    const srcAzul = S.add('water_source', 'SRC_AZUL', '', 500, 150, { fluid: 'blue' });
    const pAzul = S.add('pump', 'P1_AZUL', '%Q0.0', 0, 0, { rate: 20 });
    S.dock(srcAzul, 'out', pAzul, 'in');
    pAzul.targetId = tkMezcla.id;

    const srcAmarillo = S.add('water_source', 'SRC_AMARILLO', '', 500, 330, { fluid: 'yellow' });
    const pAmarillo = S.add('pump', 'P2_AMARILLO', '%Q0.1', 0, 0, { rate: 20 });
    S.dock(srcAmarillo, 'out', pAmarillo, 'in');
    pAmarillo.targetId = tkMezcla.id;

    const srcRojo = S.add('water_source', 'SRC_ROJO', '', 500, 510, { fluid: 'red' });
    const pRojo = S.add('pump', 'P3_ROJO', '%Q0.2', 0, 0, { rate: 20 });
    S.dock(srcRojo, 'out', pRojo, 'in');
    pRojo.targetId = tkMezcla.id;

    // Electroválvula de trasvase, depósito final y válvula de despacho en su salida.
    const v1 = S.add('valve', 'V1_PRODUCTO', '%Q0.4', 0, 0);
    S.dock(tkMezcla, 'out', v1, 'in');

    const tkProd = S.add('tank', 'TK_PRODUCTO', '', 0, 0, {
      width: 200, height: 270, capacity: 100, level: 0, low: 20, high: 60,
      lowAddress: '%I1.0', highAddress: '%I1.1', reverseAddress: '%Q0.5', rate: 25,
    });
    S.dock(v1, 'out', tkProd, 'in');

    S.add('valve', 'V2_DRENAJE', '%Q0.5', tkProd.x + tkProd.width + 6, tkProd.y + 192 - 45);
  },
  reference(L) {
    const m_start = L.m(), m_run = L.m(), m_rec_verde = L.m(), m_rec_naranja = L.m();
    const m_dosif = L.m(), m_mezcla = L.m(), m_trasvase = L.m(), m_despacho = L.m(), m_alarma = L.m();

    // Arranque y memorización de receta al pulsar INICIO
    L.coil(m_start, ['@S2_PARO', '@S0_EMERGENCIA', '@S1_INICIO', '!' + m_run, '!' + m_alarma]);
    L.set(m_run, [m_start]);
    L.set(m_rec_verde, [m_start, '!@S3_RECETA']);
    L.set(m_rec_naranja, [m_start, '@S3_RECETA']);
    L.set(m_dosif, [m_start]);
    L.reset(m_run, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], [m_alarma], ['T1.2']);
    L.reset(m_rec_verde, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], [m_alarma], ['T1.2']);
    L.reset(m_rec_naranja, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], [m_alarma], ['T1.2']);

    // Etapa 2: Mezclado (inicia al alcanzar nivel alto)
    L.set(m_mezcla, [m_run, m_dosif, '@SL2_MEZCLA_MAX']);
    L.reset(m_dosif, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], [m_alarma], [m_mezcla]);
    L.ton('T1.0', [[m_run, m_mezcla]], 1800);

    // Etapa 3: Verificación óptica y trasvase a producto
    L.set(m_alarma, [m_run, 'T1.0', m_rec_verde, '!@B1_DET_VERDE'], [m_run, 'T1.0', m_rec_naranja, '!@B2_DET_NARANJA']);
    L.reset(m_alarma, ['!@S2_PARO'], ['!@S0_EMERGENCIA']);
    L.set(m_trasvase, [m_run, 'T1.0', m_rec_verde, '@B1_DET_VERDE', '!' + m_alarma], [m_run, 'T1.0', m_rec_naranja, '@B2_DET_NARANJA', '!' + m_alarma]);
    L.reset(m_mezcla, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], [m_alarma], [m_trasvase]);
    L.ton('T1.1', [[m_run, m_trasvase]], 2800);

    // Etapa 4: Evacuación y limpieza del depósito de producto
    L.set(m_despacho, [m_run, m_trasvase, 'T1.1']);
    L.reset(m_trasvase, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], [m_alarma], [m_despacho]);
    L.ton('T1.2', [[m_run, m_despacho]], 2600);
    L.reset(m_despacho, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], ['T1.2']);

    // Salidas de potencia y bombas
    L.coil('@P1_AZUL', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_dosif, m_rec_verde, '!@SL2_MEZCLA_MAX']);
    L.coil('@P2_AMARILLO', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_dosif, m_rec_verde, '!@SL2_MEZCLA_MAX'], ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_dosif, m_rec_naranja, '!@SL2_MEZCLA_MAX']);
    L.coil('@P3_ROJO', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_dosif, m_rec_naranja, '!@SL2_MEZCLA_MAX']);
    L.coil('@MX1_MEZCLA', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_mezcla, '!T1.0']);
    L.coil('@V1_PRODUCTO', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_trasvase, '!T1.1']);
    L.coil('@V2_DRENAJE', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_despacho, '!T1.2']);

    // Pilotos y avisos acústicos
    L.coil('@H1_MARCHA', ['@S2_PARO', '@S0_EMERGENCIA', m_run]);
    L.coil('@H2_RECETA_VERDE', ['@S2_PARO', '@S0_EMERGENCIA', m_rec_verde], ['@S2_PARO', '@S0_EMERGENCIA', '!' + m_run, '!@S3_RECETA']);
    L.coil('@H3_RECETA_NARANJA', ['@S2_PARO', '@S0_EMERGENCIA', m_rec_naranja], ['@S2_PARO', '@S0_EMERGENCIA', '!' + m_run, '@S3_RECETA']);
    L.coil('@H4_ALARMA', [m_alarma], ['!@S0_EMERGENCIA']);
    L.coil('@BZ1_AVISO', [m_alarma]);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar tu sistema de dosificación y mezcla por recetas. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la línea esté lista, pulsa SIMULAR y empezamos las pruebas de receta.',
    steps: [
      {
        id: 'arranque-verde',
        title: 'Arranque receta verde',
        say: 'Selector en verde (0). Aprieta INICIO para arrancar el lote.',
        act: { press: 'S1_INICIO' },
        expect: { all: [{ sig: 'H1_MARCHA', is: true }, { sig: 'H2_RECETA_VERDE', is: true }, { sig: 'P1_AZUL', is: true }, { sig: 'P2_AMARILLO', is: true }] },
        within: 2,
        ok: '¡Arrancó la receta verde! Dosificando azul y amarillo.',
        fail: 'Apreté INICIO y no arrancó la dosificación de la receta verde.',
        note: 'INICIO memoriza la receta verde y activa las bombas azul y amarilla.',
        avoid: 'No debe arrancar la bomba roja en receta verde.',
      },
      {
        id: 'cambio-selector-ignorado',
        title: 'Selector ignorado en lote',
        say: 'Prueba clave: gira el selector a naranja. La máquina debe seguir en verde.',
        act: { toggle: 'S3_RECETA' },
        expect: { all: [{ sig: 'H1_MARCHA', is: true }, { sig: 'H2_RECETA_VERDE', is: true }, { sig: 'P3_ROJO', is: false }] },
        within: 2,
        ok: '¡Bien hecho! Cambié el selector y la máquina no se confundió; sigue en verde.',
        fail: '¡El cambio de selector afectó el lote en curso! Eso arruina la mezcla.',
        note: 'La receta fijada al inicio no debe cambiar aunque se mueva el selector físico.',
        avoid: 'Nunca cambies de receta a mitad de un lote en proceso.',
      },
      {
        id: 'mezclado-verde',
        title: 'Mezclado del lote verde',
        say: 'Mira cómo se llena el depósito y arrancan las paletas mezcladoras.',
        act: { none: true },
        expect: { all: [{ sig: 'MX1_MEZCLA', is: true }, { obj: 'TK_MEZCLA', key: 'pct', op: '>=', value: 40 }] },
        within: 4,
        ok: 'Depósito a nivel y mezcladora batiendo los colorantes.',
        fail: 'No arrancó la mezcladora o no alcanzó el nivel necesario.',
        note: 'La mezcladora homogeneiza el azul y amarillo para formar verde.',
        avoid: 'No agites con el tanque vacío ni dejes de mezclar.',
      },
      {
        id: 'verificacion-verde',
        title: 'Verificación óptica verde',
        say: 'Espera que termine la mezcla. El detector óptico debe confirmar el color verde.',
        act: { none: true },
        expect: { all: [{ sig: 'B1_DET_VERDE', is: true }, { sig: 'H4_ALARMA', is: false }] },
        within: 4,
        ok: '¡Color verde confirmado por el sensor! Mezcla aprobada sin alarma.',
        fail: 'El detector no reconoció el color verde o saltó una falsa alarma.',
        note: 'El sensor óptico de verde comprueba que la tonalidad sea la correcta.',
        avoid: 'No apruebes el lote si el sensor de verde no da conformidad.',
      },
      {
        id: 'trasvase-verde',
        title: 'Trasvase a producto',
        say: 'Mira cómo se abre la válvula y pasa el producto verde al tanque final.',
        act: { none: true },
        expect: { all: [{ obj: 'TK_PRODUCTO', key: 'pct', op: '>=', value: 40 }, { obj: 'TK_MEZCLA', key: 'pct', op: '<=', value: 10 }] },
        within: 6,
        ok: '¡Lote verde en el tanque de producto! Mezclador quedó vacío.',
        fail: 'No trasvasó al tanque de producto o quedó líquido atorado en mezcla.',
        note: 'La válvula de trasvase vacía el depósito de mezcla hacia el producto terminado.',
        avoid: 'No trasvases si el lote no fue aprobado.',
      },
      {
        id: 'evacuacion-verde',
        title: 'Evacuación de producto',
        say: 'Observa la evacuación del tanque de producto para recibir la siguiente receta.',
        act: { none: true },
        expect: { obj: 'TK_PRODUCTO', key: 'pct', op: '<=', value: 5 },
        within: 5,
        ok: 'Tanque de producto limpio y evacuado. Listo para la siguiente receta.',
        fail: 'El tanque de producto sigue lleno; no podemos meter naranja sin contaminar.',
        note: 'La evacuación asegura que la siguiente receta no se contamine con la anterior.',
        avoid: 'No mezcles dos recetas distintas en el mismo depósito de producto.',
      },
      {
        id: 'arranque-naranja',
        title: 'Arranque receta naranja',
        say: 'Con el selector en naranja (1), aprieta INICIO para el segundo lote.',
        act: { press: 'S1_INICIO' },
        expect: { all: [{ sig: 'H1_MARCHA', is: true }, { sig: 'H3_RECETA_NARANJA', is: true }, { sig: 'P3_ROJO', is: true }, { sig: 'P2_AMARILLO', is: true }, { sig: 'P1_AZUL', is: false }] },
        within: 2,
        ok: '¡Arrancó el lote naranja! Dosificando rojo y amarillo.',
        fail: 'Apreté INICIO y no arrancó la dosificación de la receta naranja.',
        note: 'INICIO fija la receta naranja y enciende las bombas roja y amarilla.',
        avoid: 'No enciendas la bomba azul en receta naranja.',
      },
      {
        id: 'mezclado-naranja',
        title: 'Mezclado del lote naranja',
        say: 'Mira cómo alcanza nivel y mezcla el rojo con amarillo.',
        act: { none: true },
        expect: { all: [{ sig: 'MX1_MEZCLA', is: true }, { obj: 'TK_MEZCLA', key: 'pct', op: '>=', value: 40 }] },
        within: 4,
        ok: 'Mezcladora trabajando el lote naranja.',
        fail: 'La mezcladora no entró para la receta naranja.',
        note: 'La mezcla de rojo y amarillo produce el producto naranja.',
        avoid: 'No dejes el producto sin homogeneizar.',
      },
      {
        id: 'verificacion-naranja',
        title: 'Verificación óptica naranja',
        say: 'Espera que termine de mezclar. El detector debe confirmar el color naranja.',
        act: { none: true },
        expect: { all: [{ sig: 'B2_DET_NARANJA', is: true }, { sig: 'H4_ALARMA', is: false }] },
        within: 4,
        ok: '¡Color naranja verificado! Calidad perfecta.',
        fail: 'El sensor no detectó naranja en la mezcla.',
        note: 'El detector óptico de naranja valida la mezcla antes del trasvase.',
        avoid: 'No trasvases sin la señal positiva del detector naranja.',
      },
      {
        id: 'trasvase-naranja',
        title: 'Trasvase lote naranja',
        say: 'Mira el trasvase del producto naranja al tanque final.',
        act: { none: true },
        expect: { all: [{ obj: 'TK_PRODUCTO', key: 'pct', op: '>=', value: 40 }, { obj: 'TK_MEZCLA', key: 'pct', op: '<=', value: 10 }] },
        within: 6,
        ok: '¡Lote naranja en tanque de producto sin contaminarse!',
        fail: 'No trasvasó el lote naranja al tanque final.',
        note: 'El lote verificado pasa limpio al tanque de producto.',
        avoid: 'No dejes producto naranja atorado en el tanque de mezcla.',
      },
      {
        id: 'cierre-paro',
        title: 'Paro general de la línea',
        say: 'Para terminar la jornada, aprieta PARO.',
        act: { press: 'S2_PARO' },
        expect: { all: [{ sig: 'H1_MARCHA', is: false }, { sig: 'P1_AZUL', is: false }, { sig: 'P2_AMARILLO', is: false }, { sig: 'P3_ROJO', is: false }, { sig: 'MX1_MEZCLA', is: false }] },
        within: 2,
        ok: 'Línea en reposo y en silencio. ¡Gran trabajo de automatización!',
        fail: 'Apreté PARO y algo quedó encendido.',
        note: 'PARO detiene todas las bombas, mezcladores y pilotos de marcha.',
        avoid: 'La planta debe quedar totalmente detenida al concluir.',
      },
    ],
    rules: [
      {
        id: 'bomba-cruzada',
        when: { all: [{ sig: 'P1_AZUL', is: true }, { sig: 'P3_ROJO', is: true }] },
        say: '¡Estás bombeando azul y rojo juntos! ¡Esa mezcla echa a perder la receta!',
        severity: 'danger',
        mood: 'angry',
        target: 'P1_AZUL',
      },
      {
        id: 'trasvase-dosificando',
        when: { all: [{ sig: 'V1_PRODUCTO', is: true }, { any: [{ sig: 'P1_AZUL', is: true }, { sig: 'P2_AMARILLO', is: true }, { sig: 'P3_ROJO', is: true }] }] },
        say: '¡Válvula de trasvase abierta mientras dosificas! ¡El líquido pasa sin mezclarse!',
        severity: 'danger',
        mood: 'angry',
        target: 'V1_PRODUCTO',
      },
      {
        id: 'trasvase-con-alarma',
        when: { all: [{ sig: 'V1_PRODUCTO', is: true }, { sig: 'H4_ALARMA', is: true }] },
        say: '¡Válvula de trasvase abierta con alarma activa! ¡Vas a transferir producto rechazado!',
        severity: 'danger',
        mood: 'angry',
        target: 'V1_PRODUCTO',
      },
    ],
  },
  variants: {
    'receta-sin-memoria': {
      expectFail: true,
      program(L) {
        const m_run = L.m(), m_dosif = L.m();
        L.set(m_run, ['@S2_PARO', '@S0_EMERGENCIA', '@S1_INICIO']);
        L.reset(m_run, ['!@S2_PARO'], ['!@S0_EMERGENCIA']);

        L.set(m_dosif, ['@S2_PARO', '@S0_EMERGENCIA', '@S1_INICIO']);
        L.reset(m_dosif, ['!@S2_PARO'], ['!@S0_EMERGENCIA'], ['@SL2_MEZCLA_MAX']);

        L.coil('@P1_AZUL', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_dosif, '!@S3_RECETA', '!@SL2_MEZCLA_MAX']);
        L.coil('@P2_AMARILLO', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_dosif, '!@SL2_MEZCLA_MAX']);
        L.coil('@P3_ROJO', ['@S2_PARO', '@S0_EMERGENCIA', m_run, m_dosif, '@S3_RECETA', '!@SL2_MEZCLA_MAX']);

        L.coil('@H1_MARCHA', ['@S2_PARO', '@S0_EMERGENCIA', m_run]);
        L.coil('@H2_RECETA_VERDE', ['@S2_PARO', '@S0_EMERGENCIA', m_run, '!@S3_RECETA']);
        L.coil('@H3_RECETA_NARANJA', ['@S2_PARO', '@S0_EMERGENCIA', m_run, '@S3_RECETA']);
      },
    },
  },
};
