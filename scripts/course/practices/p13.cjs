/* P13 · Prensa de seguridad con mando a dos manos. Programa de referencia PRIVADO. */
module.exports = {
  id: 13,
  title: 'Prensa de estampado con mando bimanual de seguridad',
  level: 'Avanzado',
  time: 85,
  scenario: 'En un taller de estampado metálico, una prensa neumática requiere mando bimanual simultáneo para proteger las manos del operario durante el troquelado.',
  objective: 'Controla el avance seguro de la prensa exigiendo ambos pulsadores casi al mismo tiempo y asegurando el retorno inmediato si se suelta alguno.',
  goals: [
    'La prensa sólo baja cuando se aprietan ambos pulsadores con menos de medio segundo de diferencia y se mantienen apretados.',
    'Si se suelta cualquiera de los pulsadores durante la bajada, la prensa detiene el avance y regresa de inmediato arriba.',
    'Apretar un solo pulsador o dejar uno trabado con anterioridad impide por completo el descenso de la prensa.',
    'Para iniciar un nuevo ciclo de prensado es obligatorio soltar ambos botones antes de volver a presionarlos.',
    'El paro de emergencia detiene el estampado, hace retornar el cilindro y bloquea el sistema hasta ser desenclavado.',
    'La lámpara de lista enciende únicamente cuando la prensa está arriba y ambos pulsadores están liberados.',
  ],
  concepts: ['Mando bimanual', 'Ventana de sincronismo', 'Seguridad y rearme'],
  roles: {
    MANO_IZQ: 'Pulsador normalmente abierto para la mano izquierda del operario.',
    MANO_DER: 'Pulsador normalmente abierto para la mano derecha del operario.',
    PARO_EMERG: 'Pulsador de paro de emergencia tipo seta normalmente cerrado con retención.',
    B0: 'Sensor magnético superior: indica que la prensa está arriba en reposo.',
    B1: 'Sensor magnético inferior: indica que la prensa alcanzó el final de carrera.',
    PRENSA: 'Cilindro neumático y electroválvula de avance para el troquelado.',
    RETORNO: 'Salida para la electroválvula de retorno o subida de la prensa.',
    LISTA: 'Piloto verde que indica máquina arriba y lista para iniciar maniobra.',
    PRENSANDO: 'Piloto rojo que indica que la prensa está bajando en carrera de trabajo.',
  },
  hints: [
    'Analiza qué condiciones deben cumplirse a la vez: ambos botones pulsados, cilindro arriba y paro sano, con una ventana de tiempo muy estrecha.',
    'Separa la lógica de habilitación de la marcha de potencia: si un botón se aprieta solo, un temporizador debe anular el arranque hasta soltar todo.',
    'Comprueba qué ocurre al soltar un botón a mitad de carrera: el avance debe cancelarse y activarse el retorno inmediato a la posición superior.',
  ],
  trouble: [
    'La prensa baja aunque pase más de medio segundo entre botones: verifica si el temporizador de desfase está bloqueando la memoria de arranque.',
    'No se puede iniciar un segundo ciclo tras completar el primero: comprueba que el programa exija liberar ambos pulsadores para rearmar el sistema.',
    'La prensa no regresa al soltar un pulsador a media carrera: revisa que la orden de retorno mande sobre el cilindro siempre que no haya avance.',
  ],
  questions: [
    '¿Por qué las normas de seguridad de prensas exigen que la diferencia entre pulsar ambos botones sea menor a medio segundo?',
    '¿Qué riesgo correría el operario si se permitiera bloquear uno de los botones con cinta adhesiva para trabajar con una sola mano?',
    '¿Por qué la electroválvula de retorno debe desenergizarse en cuanto el cilindro alcanza el sensor superior B0?',
  ],
  scene(S) {
    S.note('TALLER DE ESTAMPADO · Prensa de seguridad con mando bimanual', 60, 40, 780);
    S.button('MANO_IZQ', '%I0.0', 160, 460);
    S.button('MANO_DER', '%I0.1', 340, 460);
    S.estop('PARO_EMERG', '%I0.2', 520, 460);
    S.lamp('LISTA', '%Q0.2', 180, 240, '#43a047');
    S.lamp('PRENSANDO', '%Q0.3', 340, 240, '#e53935');
    S.add('cylinder', 'PRENSA', '%Q0.0', 785, 190, {
      width: 320,
      height: 110,
      reverseAddress: '%Q0.1',
      lowAddress: '%I0.3',
      highAddress: '%I0.4',
      travel: 2,
      rotation: 90,
    });
    S.sym('%I0.3', 'B0');
    S.sym('%I0.4', 'B1');
    S.sym('%Q0.1', 'RETORNO');
  },
  reference(L) {
    const mSoloUno = L.m();
    const mFallaSinc = L.m();
    const mArmado = L.m();
    const mBajando = L.m();

    // Detección de un solo botón apretado y ventana de sincronismo de 500 ms
    L.coil(mSoloUno, ['@MANO_IZQ', '!@MANO_DER'], ['!@MANO_IZQ', '@MANO_DER']);
    L.ton('T1.0', [[mSoloUno]], 500);

    // Registro de falla por desincronización hasta soltar ambos botones
    L.set(mFallaSinc, ['T1.0']);
    L.reset(mFallaSinc, ['!@MANO_IZQ', '!@MANO_DER']);

    // Habilitación de nuevo ciclo: requiere reposo superior y botones sueltos
    L.set(mArmado, ['!@MANO_IZQ', '!@MANO_DER', '@B0', '@PARO_EMERG']);
    L.reset(mArmado, [mBajando], ['!@PARO_EMERG'], [mFallaSinc]);

    // Orden de bajada con simultaneidad y retención bimanual
    L.coil(
      mBajando,
      ['@PARO_EMERG', '@MANO_IZQ', '@MANO_DER', '!@B1', mArmado, '!' + mFallaSinc, '!T1.0'],
      ['@PARO_EMERG', '@MANO_IZQ', '@MANO_DER', '!@B1', mBajando]
    );

    // Mandos neumáticos del cilindro y señalización
    L.coil('@PRENSA', [mBajando]);
    L.coil('@RETORNO', ['!@B0', '!' + mBajando, '!@PRENSA']);
    L.coil('@LISTA', ['@PARO_EMERG', '@B0', '!@MANO_IZQ', '!@MANO_DER', '!' + mBajando, '!@PRENSA']);
    L.coil('@PRENSANDO', [mBajando]);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar tu prensa con mando a dos manos. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la prensa esté lista y armada, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      {
        id: 'reposo',
        title: 'Verificación inicial en reposo',
        say: 'Mira la máquina antes de empezar: la prensa debe estar arriba y el piloto verde LISTA encendido.',
        act: { wait: 2 },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'LISTA', is: true }, { sig: 'PRENSANDO', is: false }] },
        within: 2,
        ok: 'Prensa en reposo y piloto LISTA verde. Todo en orden.',
        fail: 'La prensa no está arriba o el piloto LISTA no encendió.',
        note: 'En reposo la prensa debe estar arriba en B0 y el piloto LISTA encendido.',
        avoid: 'No debe arrancar sola ni marcar lista si la prensa no está arriba.',
      },
      {
        id: 'un-boton-izq',
        title: 'Intento con una sola mano izquierda',
        say: 'Aprieta únicamente el botón izquierdo MANO_IZQ y suéltalo. La prensa no debe moverse.',
        act: { press: 'MANO_IZQ' },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'PRENSANDO', is: false }] },
        within: 2,
        ok: 'Bien, con una sola mano la prensa ni se inmutó.',
        fail: '¡La prensa se movió con un solo botón! Peligro.',
        note: 'El mando bimanual prohíbe el accionamiento con un único pulsador.',
        avoid: 'Nunca debe bajar con una sola mano.',
      },
      {
        id: 'un-boton-der',
        title: 'Intento con una sola mano derecha',
        say: 'Ahora aprieta sólo el botón derecho MANO_DER y suéltalo. Tampoco debe bajar.',
        act: { press: 'MANO_DER' },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'PRENSANDO', is: false }] },
        within: 2,
        ok: 'Correcto, el botón derecho solo tampoco baja la prensa.',
        fail: '¡Bajó con el botón derecho solo! Revisa la seguridad.',
        note: 'Ninguno de los dos botones por separado debe activar el descenso.',
        avoid: 'No debe descender sin ambos mandos.',
      },
      {
        id: 'desincronismo',
        title: 'Intento de trampa a destiempo',
        say: 'Prueba de trampa: mantén apretado MANO_IZQ y, segundo y medio después, aprieta también MANO_DER.',
        act: { all: [{ hold: 'MANO_IZQ', s: 3.5 }, { hold: 'MANO_DER', s: 2, after: 1.5 }] },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'PRENSANDO', is: false }] },
        within: 1,
        ok: '¡Excelente! Como tardaste más de medio segundo, no bajó.',
        fail: '¡Bajó a destiempo! No estás exigiendo simultaneidad real.',
        note: 'La ventana de simultaneidad exige menos de 0.5 s entre pulsaciones.',
        avoid: 'No debe permitir dejar un botón trabado de antemano.',
      },
      {
        id: 'liberar-trampa',
        title: 'Restablecer mandos tras trampa',
        say: 'Suelta ambos botones y espera un momento. El piloto LISTA debe volver a encender.',
        act: { wait: 2 },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'LISTA', is: true }] },
        within: 2,
        ok: 'Mandos liberados y máquina lista otra vez.',
        fail: 'No se restableció el estado de lista tras soltar.',
        note: 'Al soltar ambos botones la máquina queda preparada para un ciclo válido.',
        avoid: 'No debe quedar bloqueada indefinidamente tras un intento fallido.',
      },
      {
        id: 'ciclo-completo',
        title: 'Estampado normal a dos manos',
        say: 'Ahora sí: aprieta los dos botones a la vez y mantenlos mientras baja la prensa.',
        act: { all: [{ hold: 'MANO_IZQ', s: 1.2 }, { hold: 'MANO_DER', s: 1.2 }] },
        expect: { obj: 'PRENSA', key: 'position', op: '>=', value: 0.4 },
        within: 3,
        ok: '¡Bajó firme! Estampado con ambas manos protegidas.',
        fail: 'Apreté ambos a la vez y la prensa no bajó con firmeza.',
        note: 'Pulsar ambos mandos a la vez activa el descenso y el piloto PRENSANDO mientras la prensa baja.',
        avoid: 'No debe detenerse a medio camino si se mantienen apretados.',
      },
      {
        id: 'retorno-fin',
        title: 'Retorno a posición superior',
        say: 'Suelta los botones y observa cómo la prensa regresa arriba por completo.',
        act: { wait: 3 },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'LISTA', is: true }, { sig: 'PRENSANDO', is: false }] },
        within: 3,
        ok: 'Regresó solita a B0 y encendió LISTA. Ciclo impecable.',
        fail: 'La prensa no retornó a B0 o no encendió LISTA.',
        note: 'Al terminar el troquelado la prensa debe retornar por completo a B0.',
        avoid: 'No debe quedarse abajo ni a medio recorrido.',
      },
      {
        id: 'soltar-en-carrera',
        title: 'Soltar una mano a media bajada',
        say: 'Prueba de reflejo: aprieta los dos botones, pero suelta uno a media bajada.',
        act: { all: [{ hold: 'MANO_IZQ', s: 0.8 }, { hold: 'MANO_DER', s: 2.5 }] },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'PRENSANDO', is: false }] },
        within: 3,
        ok: '¡Frenó y regresó de inmediato! Excelente seguridad.',
        fail: 'Solté una mano a medio camino y la prensa siguió bajando.',
        note: 'Soltar cualquier pulsador durante la carrera debe abortar y retornar.',
        avoid: 'Nunca debe continuar bajando si se suelta una mano.',
      },
      {
        id: 'paro-emergencia',
        title: 'Paro de emergencia',
        say: 'Aprieta la seta de PARO DE EMERGENCIA.',
        act: { press: 'PARO_EMERG' },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'LISTA', is: false }, { sig: 'PRENSANDO', is: false }] },
        within: 2,
        ok: 'Paro activado: máquina bloqueada y piloto apagado.',
        fail: 'Con la emergencia adentro la máquina no señaló bloqueo.',
        note: 'La seta de emergencia bloquea la máquina y apaga el piloto LISTA.',
        avoid: 'No debe permitir ninguna maniobra con la emergencia pulsada.',
      },
      {
        id: 'intento-en-emergencia',
        title: 'Intento de maniobra en emergencia',
        say: 'Con la emergencia adentro, aprieta ambos botones. No debe hacer nada.',
        act: { all: [{ hold: 'MANO_IZQ', s: 2 }, { hold: 'MANO_DER', s: 2 }] },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'PRENSANDO', is: false }] },
        within: 2,
        ok: 'Bloqueo total confirmado. La emergencia manda sobre todo.',
        fail: '¡Se movió con la emergencia apretada! Gravísima falta.',
        note: 'Con el paro de emergencia activo el descenso debe ser imposible.',
        avoid: 'Nunca debe ignorar el paro de emergencia.',
      },
      {
        id: 'rearme',
        title: 'Rearme del paro de emergencia',
        say: 'Gira y libera la seta de PARO_EMERG para rearmar la prensa.',
        act: { release: 'PARO_EMERG' },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'LISTA', is: true }] },
        within: 2,
        ok: 'Emergencia rearmada y máquina en LISTA otra vez.',
        fail: 'Al rearmar la emergencia no volvió el estado de lista.',
        note: 'Al desenclavar la seta y estar la prensa en reposo, vuelve el estado LISTA.',
        avoid: 'No debe arrancar sola al desenclavar la emergencia.',
      },
      {
        id: 'ciclo-final',
        title: 'Estampado final de verificación',
        say: 'Último ciclo: pulsa ambos botones juntos y mantenlos mientras baja la prensa.',
        act: { all: [{ hold: 'MANO_IZQ', s: 1.2 }, { hold: 'MANO_DER', s: 1.2 }] },
        expect: { obj: 'PRENSA', key: 'position', op: '>=', value: 0.4 },
        within: 3,
        ok: 'Troquelado firme y seguro. Terminaste la prueba.',
        fail: 'Falló el estampado final. La prensa no bajó con las dos manos.',
        note: 'La prensa completa el ciclo normal y retorna al soltar los mandos.',
        avoid: 'No debe fallar tras haber probado la seguridad.',
      },
      {
        id: 'cierre',
        title: 'Cierre con la prensa en reposo',
        say: 'Suelta todo y déjala lista para el siguiente turno de trabajo.',
        act: { wait: 3 },
        expect: { all: [{ obj: 'PRENSA', key: 'position', op: '<=', value: 0.02 }, { sig: 'LISTA', is: true }, { sig: 'PRENSANDO', is: false }] },
        within: 3,
        ok: 'Prensa en B0 y lista para el siguiente turno.',
        fail: 'La prensa no quedó en reposo al final.',
        note: 'La práctica concluye con la prensa arriba y en reposo.',
        avoid: 'No debe quedar activa al terminar la prueba.',
      },
    ],
    rules: [
      {
        id: 'prensa-una-mano',
        when: {
          all: [
            { obj: 'PRENSA', key: 'position', op: '>', value: 0.1 },
            { sig: 'PRENSA', is: true },
            {
              any: [
                { all: [{ sig: 'MANO_IZQ', is: true }, { sig: 'MANO_DER', is: false }] },
                { all: [{ sig: 'MANO_IZQ', is: false }, { sig: 'MANO_DER', is: true }] },
              ],
            },
          ],
        },
        severity: 'danger',
        say: '¡Peligro! La prensa bajó con una sola mano.',
        target: 'PRENSA',
      },
    ],
  },
  variants: {
    'prensa-una-mano': {
      expectShout: 'prensa-una-mano',
      program(L) {
        L.coil('@PRENSA', ['@PARO_EMERG', '@MANO_IZQ', '!@B1'], ['@PARO_EMERG', '@MANO_DER', '!@B1']);
        L.coil('@RETORNO', ['!@B0', '!@PRENSA']);
        L.coil('@LISTA', ['@PARO_EMERG', '@B0', '!@MANO_IZQ', '!@MANO_DER']);
        L.coil('@PRENSANDO', ['@PRENSA']);
      },
    },
    'sin-sincronismo': {
      expectFail: true,
      program(L) {
        const mBajando = L.m();
        L.coil(mBajando, ['@PARO_EMERG', '@MANO_IZQ', '@MANO_DER', '!@B1']);
        L.coil('@PRENSA', [mBajando]);
        L.coil('@RETORNO', ['!@B0', '!' + mBajando, '!@PRENSA']);
        L.coil('@LISTA', ['@PARO_EMERG', '@B0', '!@MANO_IZQ', '!@MANO_DER']);
        L.coil('@PRENSANDO', [mBajando]);
      },
    },
  },
};
