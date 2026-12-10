/* P03 · Banda con aviso previo al arranque. Programa de referencia PRIVADO. */
module.exports = {
  id: 3,
  title: 'Banda con aviso previo al arranque',
  level: 'Básico',
  time: 45,
  scenario: 'En el área de empaque de un almacén, la banda transportadora debe advertir con sirena y luz ámbar durante tres segundos antes de ponerse en marcha para proteger al personal.',
  objective: 'Programa el aviso acústico y luminoso de tres segundos previo al arranque de la banda, permitiendo cancelar todo con el botón de paro.',
  goals: [
    'Un toque en ARRANQUE enciende la sirena y la lámpara de aviso de forma inmediata.',
    'Durante los tres segundos de advertencia la banda permanece completamente detenida.',
    'Al terminar los tres segundos se apaga el aviso y la banda arranca automáticamente.',
    'Pulsar PARO detiene la banda o cancela la cuenta de aviso en cualquier momento.',
    'Si se cancela el aviso con PARO, la banda no debe arrancar al vencer el tiempo.',
  ],
  concepts: ['Temporizador a la conexión (TON)', 'Aviso acústico y luminoso previo', 'Cancelación y rearme de secuencia'],
  roles: {
    ARRANQUE: 'Pulsador normalmente abierto para solicitar el arranque de la banda.',
    PARO: 'Pulsador normalmente cerrado para detener la marcha o cancelar el aviso.',
    AVISO: 'Luz piloto ámbar que alumbra durante la advertencia previa de tres segundos.',
    SIRENA: 'Sirena acústica que suena durante los tres segundos previos a la marcha.',
    BANDA: 'Motor de la banda transportadora para el traslado de cajas en almacén.',
  },
  hints: [
    'Distingue las dos etapas del proceso: primero la fase de advertencia donde actúan sirena y luz, y después la fase de trabajo donde sólo se mueve la banda.',
    'Piensa qué condición mantiene viva la cuenta de tiempo y cómo asegurar que la orden de marcha final dependa de haber concluido el tiempo completo sin interrupciones.',
    'Verifica qué sucede si oprimes paro justo a la mitad del sonido de la sirena: la alarma debe callarse al instante y la banda jamás debe despertar sola.',
  ],
  trouble: [
    'La banda empieza a moverse en cuanto tocas arranque: revisa si el motor está esperando la señal de tiempo cumplido o si arranca en paralelo con la alarma.',
    'La sirena se queda sonando mientras la banda ya está transportando: comprueba la condición que apaga la etapa de aviso cuando el motor entra en marcha.',
    'Al pulsar paro durante la alarma, la banda arranca sola segundos después: verifica que el paro corte la memoria y reinicie el conteo por completo.',
  ],
  questions: [
    '¿Por qué las normas de seguridad industrial exigen una señal audible y visible antes de arrancar maquinaria que no se ve por completo?',
    '¿Qué peligro representaría para un operario que un temporizador no se reiniciara a cero al pulsar el botón de paro?',
  ],
  startState: 'Banda detenida, sirena apagada y piloto ámbar apagado.',
  endState: 'Banda en reposo, área despejada y todas las señales en silencio.',
  scene(S) {
    S.note('ALMACÉN GENERAL · Banda con aviso previo de seguridad', 60, 40, 680);
    S.button('ARRANQUE', '%I0.0', 140, 260);
    S.nc('PARO', '%I0.1', 270, 260);
    S.lamp('AVISO', '%Q0.0', 440, 240, '#f59e0b');
    S.add('buzzer', 'SIRENA', '%Q0.1', 560, 230);
    const belt = S.add('conveyor', 'BANDA', '%Q0.2', 400, 420, { width: 500 });
    const rack = S.add('rack', 'RACK', '', 0, 0);
    S.dock(belt, 'out', rack, 'in');
  },
  reference(L) {
    const mAviso = L.m();
    L.coil(mAviso, ['@PARO', '!@BANDA', '@ARRANQUE'], ['@PARO', '!@BANDA', mAviso]);
    L.ton('T1.0', [[mAviso]], 3000);
    L.coil('@BANDA', ['@PARO', 'T1.0'], ['@PARO', '@BANDA']);
    L.coil('@AVISO', [mAviso, '!@BANDA']);
    L.coil('@SIRENA', [mAviso, '!@BANDA']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar el aviso acústico y luminoso de tu banda. Sigue mis indicaciones.',
    ready: 'Cuando tengas listo el circuito de aviso y marcha, pulsa SIMULAR.',
    steps: [
      { id: 'arranque-aviso', title: 'Inicio del aviso previo', say: 'Aprieta el botón verde ARRANQUE y suéltalo para iniciar la maniobra.', act: { press: 'ARRANQUE' }, expect: { all: [{ sig: 'AVISO', is: true }, { sig: 'SIRENA', is: true }, { sig: 'BANDA', is: false }] }, within: 2, ok: '¡Empezó el aviso! La sirena suena, el ámbar enciende y la banda espera.', fail: 'Apreté ARRANQUE y no sonó la sirena o la banda arrancó de golpe.', note: 'Al pulsar arranque debe sonar la sirena y encender el aviso ámbar sin mover la banda.', avoid: 'La banda no debe moverse antes de concluir el aviso de seguridad.' },
      { id: 'cuenta-aviso', title: 'Banda quieta durante el aviso', say: 'No toques nada dos segundos. Mira cómo avisa con la banda quieta.', act: { wait: 2 }, expect: { all: [{ sig: 'AVISO', is: true }, { sig: 'SIRENA', is: true }, { sig: 'BANDA', is: false }] }, within: 1, ok: 'Alarma activa y la banda quieta. El personal tiene tiempo de apartarse.', fail: 'La banda arrancó antes de tiempo o la alarma se apagó sola.', note: 'Durante toda la cuenta previa la máquina advierte a los operarios sin ponerse en marcha.', avoid: 'No arranques el motor de la banda durante los tres segundos de aviso.' },
      { id: 'arranque-banda', title: 'Arranque automático al vencer el tiempo', say: 'Espera a que pasen los tres segundos completos y mira la banda.', act: { wait: 1.5 }, expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'AVISO', is: false }, { sig: 'SIRENA', is: false }] }, within: 2, ok: '¡Entró la banda y se calló la alarma! Justo como indica la norma.', fail: 'Pasaron los tres segundos y la banda no arrancó, o el aviso sigue sonando.', note: 'Cumplidos los tres segundos el aviso debe apagarse y la banda arranca sola.', avoid: 'No dejes la sirena encendida con la banda ya en movimiento.' },
      { id: 'marcha-continua', title: 'Retención de la marcha', say: 'Espera dos segundos más sin tocar nada. La banda debe seguir rodando.', act: { wait: 2 }, expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'AVISO', is: false }, { sig: 'SIRENA', is: false }] }, within: 1, ok: 'La banda sigue marchando en silencio continuo.', fail: 'La banda se detuvo sola sin haber apretado paro.', note: 'La marcha queda memorizada tras el aviso previo.', avoid: 'No pierdas la marcha de la banda al apagarse el aviso.' },
      { id: 'paro-marcha', title: 'Paro normal de la banda', say: 'Aprieta el botón rojo PARO para detener la banda.', act: { press: 'PARO' }, expect: { sig: 'BANDA', is: false }, within: 2, ok: 'Banda detenida de inmediato. Corte limpio.', fail: 'Apreté PARO y la banda siguió rodando. ¡Eso es peligroso!', note: 'El botón de paro detiene el motor de forma inmediata.', avoid: 'No mantengas la marcha activa cuando se solicita paro.' },
      { id: 'nuevo-aviso', title: 'Iniciar nuevo aviso para probar cancelación', say: 'Pulsa ARRANQUE otra vez: vamos a probar si el paro cancela a mitad de cuenta.', act: { press: 'ARRANQUE' }, expect: { all: [{ sig: 'AVISO', is: true }, { sig: 'SIRENA', is: true }, { sig: 'BANDA', is: false }] }, within: 2, ok: 'Sonó la alarma otra vez. Prepárate para cancelar.', fail: 'No inició el nuevo aviso previo al pulsar arranque.', note: 'Un nuevo intento de arranque debe reiniciar el aviso desde cero.', avoid: 'No arranques de inmediato sin aviso tras una parada previa.' },
      { id: 'cancelar-aviso', title: 'Cancelación del aviso con paro', say: '¡Rápido! Aprieta el botón rojo PARO antes de que pasen los tres segundos.', act: { press: 'PARO' }, expect: { all: [{ sig: 'AVISO', is: false }, { sig: 'SIRENA', is: false }, { sig: 'BANDA', is: false }] }, within: 1.5, ok: '¡Se calló la alarma de golpe! Nada debe moverse.', fail: 'Apreté PARO durante el aviso y la alarma siguió sonando.', note: 'Pulsar paro durante el aviso debe cancelar la advertencia al instante.', avoid: 'No permitas que la alarma continúe tras pulsar paro.' },
      { id: 'sin-arranque-cancelado', title: 'Verificación de cancelación total', say: 'No toques nada tres segundos. La banda no debe arrancar sola.', act: { wait: 3 }, expect: { sig: 'BANDA', is: false }, within: 1, ok: 'Tranquilidad total. La banda no arrancó sola al vencer el tiempo.', fail: '¡Arrancó sola tras haber cancelado! La máquina debió quedarse quieta.', note: 'Si el aviso fue interrumpido por paro, la banda no debe arrancar al vencer el tiempo.', avoid: 'La cuenta no debe seguir corriendo si el ciclo fue cancelado.' },
      { id: 'prioridad-paro', title: 'Prioridad de paro sobre marcha', say: 'Prueba de seguridad: mantén apretado PARO y pulsa ARRANQUE al mismo tiempo.', act: { all: [{ hold: 'PARO', s: 4 }, { press: 'ARRANQUE', after: 1.5 }] }, expect: { all: [{ sig: 'AVISO', is: false }, { sig: 'SIRENA', is: false }, { sig: 'BANDA', is: false }] }, within: 2, ok: 'El paro mandó sobre todo. Nada arrancó ni sonó.', fail: '¡Sonó la alarma o arrancó la banda con el PARO sostenido!', note: 'Con el paro activado debe ser imposible iniciar aviso o marcha.', avoid: 'Nunca permitas que arranque el aviso si el paro está presionado.' },
      { id: 'rearme-aviso', title: 'Nuevo aviso completo tras pruebas', say: 'Suelta todo, pulsa ARRANQUE y deja correr el aviso completo.', act: { press: 'ARRANQUE' }, expect: { all: [{ sig: 'AVISO', is: true }, { sig: 'SIRENA', is: true }, { sig: 'BANDA', is: false }] }, within: 2, ok: 'Alarma en marcha otra vez. Esperemos los tres segundos.', fail: 'El sistema quedó bloqueado y no inició el nuevo aviso.', note: 'Tras liberar el paro, un nuevo toque de arranque inicia la cuenta completa.', avoid: 'No te quedes bloqueado tras probar las seguridades.' },
      { id: 'rearme-marcha', title: 'Arranque definitivo de la banda', say: 'Espera tres segundos y medio a que concluya el aviso y comience la marcha.', act: { wait: 3.5 }, expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'AVISO', is: false }, { sig: 'SIRENA', is: false }] }, within: 1, ok: '¡Banda marchando sola y en silencio! La maniobra fue perfecta.', fail: 'La banda no arrancó al cumplirse los tres segundos.', note: 'La banda entra en servicio con aviso apagado.', avoid: 'No dejes de apagar la alarma al entrar en servicio.' },
      { id: 'cierre-reposo', title: 'Paro final y cierre de turno', say: 'Para cerrar el turno con seguridad, aprieta el botón rojo PARO.', act: { press: 'PARO' }, expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'AVISO', is: false }, { sig: 'SIRENA', is: false }] }, within: 2, ok: 'Todo apagado y en orden. Almacén seguro.', fail: 'No apagó al final. La máquina no debe quedarse encendida.', note: 'La práctica concluye con la banda y las alarmas en reposo.', avoid: 'No dejes equipos marchando al finalizar la prueba.' },
    ],
    rules: [
      { id: 'sirena-con-banda', when: { all: [{ sig: 'BANDA', is: true }, { any: [{ sig: 'SIRENA', is: true }, { sig: 'AVISO', is: true }] }] }, for: 0.5, say: '¡La sirena sigue sonando con la banda en marcha! ¡Vas a ensordecer al almacén!', severity: 'warn', mood: 'annoyed', target: 'SIRENA' },
      { id: 'aviso-excesivo', when: { all: [{ sig: 'SIRENA', is: true }, { sig: 'BANDA', is: false }] }, for: 4.5, say: '¡Lleva más de cuatro segundos sonando la alarma! O arranca la banda o apaga el aviso.', severity: 'waste', mood: 'impatient', target: 'SIRENA' },
    ],
  },
  variants: {
    'arranque-inmediato': {
      expectFail: true,
      program(L) {
        L.coil('@BANDA', ['@PARO', '@ARRANQUE'], ['@PARO', '@BANDA']);
        L.coil('@AVISO', ['@PARO', '@ARRANQUE']);
        L.coil('@SIRENA', ['@PARO', '@ARRANQUE']);
      },
    },
  },
};
