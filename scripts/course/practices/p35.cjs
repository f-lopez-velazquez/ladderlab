/* P35 · Carrusel de ensamble con ciclo paso a paso. */

function programa(L, falla = '') {
  const mMarcha = L.m();
  const mSeguro = L.m();
  const mEnProceso = L.m();
  const mTrigPaso = L.m();
  const mPasoPulse = L.m();

  // Etapas del ciclo de ensamble
  const mEtapa1 = L.m(); // Sujeción
  const mEtapa2 = L.m(); // Taladrado abajo
  const mEtapa3 = L.m(); // Taladrado retorno arriba
  const mEtapa4 = L.m(); // Desujeción
  const mEtapa5 = L.m(); // Expulsión adelante
  const mEtapa6 = L.m(); // Expulsión retorno

  L.coil(mSeguro, ['@EMERGENCIA']);

  // Habilitación general de marcha
  L.coil(mMarcha,
    [mSeguro, '@PARO', '@INICIO'],
    [mSeguro, '@PARO', mMarcha]
  );

  // Pulso de paso para modo manual paso a paso
  L.coil(mPasoPulse, ['@PASO'], [mPasoPulse, '!@PASO', '!T1.0']);
  L.tp('T1.0', [['@PASO']], 250);

  // Permiso de transición: en auto avanza continuo, en paso a paso espera pulso de PASO
  const mAvanceOk = L.m();
  L.coil(mAvanceOk,
    [mMarcha, '@AUTO_PASO'],
    [mMarcha, '!@AUTO_PASO', 'T1.0']
  );

  // Detección de pieza nueva en la estación de trabajo
  L.coil(mEnProceso,
    [mMarcha, '@S_PIEZA', '@S_SUJ_ATR', '@S_TAL_ARR', '@S_EXP_ATR'],
    [mSeguro, mEnProceso, '!' + mEtapa6]
  );

  // Etapa 1: Sujetar la pieza
  L.coil(mEtapa1,
    [mEnProceso, '!' + mEtapa2, '!' + mEtapa3, '!' + mEtapa4, '!' + mEtapa5, '!' + mEtapa6],
    [mSeguro, mEtapa1, '!' + mEtapa2]
  );

  // Etapa 2: Taladrar (bajada con motor girando)
  if (falla === 'taladro-sin-sujecion') {
    L.coil(mEtapa2, [mEnProceso]);
  } else {
    L.coil(mEtapa2,
      [mEtapa1, '@S_SUJ_ADE', mAvanceOk],
      [mSeguro, mEtapa2, '!' + mEtapa3]
    );
  }

  // Dwell en fondo de taladrado para asegurar penetración y lectura estable
  L.ton('T1.2', [[mEtapa2, '@S_TAL_ABA']], 400);

  // Etapa 3: Taladro arriba
  L.coil(mEtapa3,
    [mEtapa2, 'T1.2', mAvanceOk],
    [mSeguro, mEtapa3, '!' + mEtapa4]
  );

  // Etapa 4: Soltar pieza
  L.coil(mEtapa4,
    [mEtapa3, '@S_TAL_ARR', mAvanceOk],
    [mSeguro, mEtapa4, '!' + mEtapa5]
  );

  // Etapa 5: Expulsar hacia la salida
  L.coil(mEtapa5,
    [mEtapa4, '@S_SUJ_ATR', mAvanceOk],
    [mSeguro, mEtapa5, '!' + mEtapa6]
  );

  // Dwell en carrera completa de expulsión
  L.ton('T1.3', [[mEtapa5, '@S_EXP_ADE']], 400);

  // Etapa 6: Retorno de expulsor y fin de ciclo
  L.coil(mEtapa6,
    [mEtapa5, 'T1.3', mAvanceOk],
    [mSeguro, mEtapa6, '!@S_EXP_ATR']
  );

  // Mandos de actuadores neumáticos
  // Cilindro de sujeción
  L.coil('@SUJETAR', [mSeguro, mEtapa1, '!@S_SUJ_ADE'], [mSeguro, mEtapa2, '!@S_SUJ_ADE'], [mSeguro, mEtapa3, '!@S_SUJ_ADE']);
  L.coil('@SOLTAR', [mSeguro, mEtapa4, '!@S_SUJ_ATR'], ['!@EMERGENCIA', '!@S_SUJ_ATR']);

  // Cilindro y motor de taladrado
  if (falla === 'taladro-sin-sujecion') {
    L.coil('@M_TALADRO', [mSeguro]);
    L.coil('@TALADRO_BAJAR', [mSeguro]);
  } else {
    L.coil('@M_TALADRO', [mSeguro, mEtapa2, '@S_SUJ_ADE'], [mSeguro, mEtapa3, '@S_SUJ_ADE']);
    L.coil('@TALADRO_BAJAR', [mSeguro, mEtapa2, '@S_SUJ_ADE', '!@S_TAL_ABA']);
    L.coil('@TALADRO_SUBIR', [mSeguro, mEtapa3, '!@S_TAL_ARR'], ['!@EMERGENCIA', '!@S_TAL_ARR']);
  }

  // Cilindro expulsor
  L.coil('@EXPULSAR', [mSeguro, mEtapa5, '@S_SUJ_ATR', '!@S_EXP_ADE']);
  L.coil('@EXPULSOR_RET', [mSeguro, mEtapa6, '!@S_EXP_ATR'], ['!@EMERGENCIA', '!@S_EXP_ATR']);

  // Bandas transportadoras: entrada alimenta hasta sensor; salida desaloja la pieza terminada
  L.coil('@ENTRADA', [mMarcha, '!' + mEnProceso, '!@S_PIEZA'], [mSeguro, mEtapa5]);
  L.tof('T1.1', [[mSeguro, mEtapa5], [mSeguro, '@S_SALIDA']], 2500);
  L.coil('@SALIDA', [mSeguro, 'T1.1']);

  // Conteo de piezas evacuadas
  L.ctu('C0', [['@S_SALIDA']], 10, '!@PARO');

  // Señalización y pilotos de estado
  L.coil('@H_SUJETAR', [mEtapa1]);
  L.coil('@H_TALADRAR', [mEtapa2], [mEtapa3]);
  L.coil('@H_EXPULSAR', [mEtapa5], [mEtapa6]);

  L.coil('@TORRE', ['!@EMERGENCIA']);
  L.coil('@TORRE_VERDE', [mSeguro, '@AUTO_PASO']);
  L.coil('@TORRE_AMBAR', [mSeguro, '!@AUTO_PASO']);
}

module.exports = {
  id: 35,
  title: 'Carrusel de ensamble con ciclo paso a paso',
  level: 'Maestría',
  time: 160,
  scenario: 'En una celda flexible de maquinado, cada pieza recibe sujeción neumática, taladrado vertical con motor y expulsión hacia la rampa, operando en automático continuo o paso a paso para ajuste.',
  objective: 'Coordina la máquina de estados neumática con interbloqueo de sujeción antes del taladro y modo paso a paso.',
  goals: [
    'En modo automático, al pulsar INICIO la banda de entrada introduce una pieza hasta el sensor de estación.',
    'La pieza es fijada por el cilindro de sujeción antes de iniciar el giro y descenso del taladro.',
    'El motor del taladro gira durante el avance y retroceso vertical, deteniéndose al alcanzar la cota alta.',
    'El expulsor traslada la pieza maquinada hacia la salida sólo cuando la sujeción ha abierto por completo.',
    'En modo paso a paso, cada accionamiento del pulsador PASO ejecuta estrictamente una única etapa de la secuencia.',
    'El paro de emergencia repliega de inmediato los cilindros a su posición de reposo y apaga el motor.',
  ],
  concepts: [
    'Secuencia secuencial por etapas',
    'Interbloqueo de sujeción mecánica',
    'Modo paso a paso para ajuste',
    'Repliegue cinemático ante emergencia',
  ],
  roles: {
    INICIO: 'Pulsador de marcha para habilitar la celda de maquinado y ensamble.',
    PARO: 'Pulsador normalmente cerrado para interrumpir el ciclo y detener la marcha.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte total y repliegue.',
    AUTO_PASO: 'Selector de dos posiciones: 1 para ciclo automático y 0 para paso a paso.',
    PASO: 'Pulsador de marcha paso a paso para avanzar una etapa en modo ajuste.',
    S_PIEZA: 'Sensor de presencia en la estación de maquinado para centrado de la pieza.',
    S_SALIDA: 'Sensor de descarga para registrar la evacuación de la pieza maquinada.',
    S_SUJ_ATR: 'Final de carrera inductivo que confirma la mordaza de sujeción abierta.',
    S_SUJ_ADE: 'Final de carrera inductivo que confirma la mordaza de sujeción apretada.',
    S_TAL_ARR: 'Final de carrera inductivo que confirma el cabezal de taladro arriba.',
    S_TAL_ABA: 'Final de carrera inductivo que confirma el cabezal de taladro en fondo.',
    S_EXP_ATR: 'Final de carrera inductivo que confirma el cilindro expulsor replegado.',
    S_EXP_ADE: 'Final de carrera inductivo que confirma el cilindro expulsor extendido.',
    ENTRADA: 'Contactor de la banda transportadora de alimentación de piezas brutas.',
    SALIDA: 'Contactor de la banda transportadora de evacuación de piezas terminadas.',
    SUJETAR: 'Electroválvula de avance para apretar la mordaza neumática sobre la pieza.',
    SOLTAR: 'Electroválvula de retorno para abrir la mordaza neumática de sujeción.',
    M_TALADRO: 'Contactor trifásico del motor rotativo del husillo de taladrado.',
    TALADRO_BAJAR: 'Electroválvula de avance vertical para bajar el cabezal de perforación.',
    TALADRO_SUBIR: 'Electroválvula de retorno vertical para subir el cabezal a reposo.',
    EXPULSAR: 'Electroválvula de avance del empujador para desalojar la pieza maquinada.',
    EXPULSOR_RET: 'Electroválvula de retorno del empujador hacia su cota de reposo.',
    H_SUJETAR: 'Piloto luminoso azul indicador de etapa de sujeción activa.',
    H_TALADRAR: 'Piloto luminoso amarillo indicador de etapa de perforación en curso.',
    H_EXPULSAR: 'Piloto luminoso verde indicador de etapa de expulsión y salida.',
    TORRE: 'Luz roja de la torre de señalización: paro de emergencia o anomalía.',
    TORRE_VERDE: 'Luz verde de la torre: funcionamiento en modo automático continuo.',
    TORRE_AMBAR: 'Luz ámbar de la torre: celda en modo paso a paso para ajuste.',
    CONTADOR: 'Contador digital que totaliza las piezas terminadas y expedidas.',
  },
  hints: [
    'Identifica la cadena de finales de carrera: cada etapa del ciclo sólo puede iniciar cuando la etapa anterior completó su recorrido mecánico.',
    'El motor del taladro jamás debe girar ni bajar si el final de carrera de sujeción apretada no está firmemente activo.',
    'En modo paso a paso, utiliza el pulsador de paso como condición habilitadora de cada salto de etapa sin perder la memoria de la posición actual.',
  ],
  trouble: [
    'El taladro desciende sobre la pieza suelta: verifica que la electroválvula de bajada exija confirmación inductiva de sujeción completa.',
    'El ciclo se salta etapas en paso a paso: condiciona el avance a un pulso único del pulsador para evitar transiciones descontroladas.',
    'El expulsor choca con la mordaza: asegúrate de que el expulsor sólo avance con la mordaza en su final de carrera abierto.',
  ],
  questions: [
    '¿Por qué en una operación de perforación es crítico asegurar la pieza antes de energizar el husillo rotativo?',
    '¿Cuál es la ventaja operativa del modo paso a paso durante la puesta en marcha de una celda de maquinado?',
    '¿Por qué los tres cilindros deben replegarse a su cota cero ante un corte de emergencia?',
  ],
  startState: 'Celda en reposo, mordaza abierta, taladro arriba, expulsor atrás y selector en automático.',
  endState: 'Pieza maquinada y evacuada, cilindros en reposo y celda lista para el siguiente ciclo.',

  scene(S) {
    S.note('CONTROL DE CELDA Y MODOS', 40, 20, 680);
    S.switch('AUTO_PASO', '%I0.3', 50, 70);
    S.button('PASO', '%I0.6', 150, 70);
    S.button('INICIO', '%I0.0', 250, 70);
    S.nc('PARO', '%I0.1', 350, 70);
    S.estop('EMERGENCIA', '%I0.2', 450, 70);

    S.lamp('H_SUJETAR', '%Q1.3', 550, 70, '#1e88e5');
    S.lamp('H_TALADRAR', '%Q1.4', 630, 70, '#f59e0b');
    S.lamp('H_EXPULSAR', '%Q1.5', 710, 70, '#43a047');

    S.add('tower', 'TORRE', '%Q1.6', 800, 40, { greenAddress: '%Q1.7', amberAddress: '%Q2.0' });
    S.sym('%Q1.6', 'TORRE');
    S.sym('%Q1.7', 'TORRE_VERDE');
    S.sym('%Q2.0', 'TORRE_AMBAR');
    S.add('score_display', 'CONTADOR', 'C0', 900, 50, { width: 120, height: 80 });

    S.note('TREN DE MAQUINADO Y TRANSFERENCIA', 40, 240, 800);
    const entrada = S.add('conveyor', 'ENTRADA', '%Q0.0', 60, 440, { width: 400, height: 90, speed: 100, loop: false });
    const disp = S.add('dispenser', 'PIEZAS', '', 0, 0, { dispenseInterval: 4, dispenseLimit: 6, dispenseColorMode: 'carton' });
    S.mount(disp, entrada, 50);

    const sPieza = S.add('sensor', 'S_PIEZA', '%I0.4', 0, 0);
    S.mount(sPieza, entrada, 340);

    // Estación de sujeción
    S.add('cylinder', 'SUJECION', '%Q0.2', 390, 340, { reverseAddress: '%Q0.3', lowAddress: '%I1.0', highAddress: '%I1.1', travel: 0.8 });
    S.sym('%Q0.2', 'SUJETAR');
    S.sym('%Q0.3', 'SOLTAR');
    S.sym('%I1.0', 'S_SUJ_ATR');
    S.sym('%I1.1', 'S_SUJ_ADE');

    // Estación de taladrado
    S.add('motor', 'M_TALADRO', '%Q0.6', 420, 220);
    S.add('cylinder', 'TALADRO', '%Q0.4', 450, 220, { reverseAddress: '%Q0.5', lowAddress: '%I1.2', highAddress: '%I1.3', travel: 1.0 });
    S.sym('%Q0.4', 'TALADRO_BAJAR');
    S.sym('%Q0.5', 'TALADRO_SUBIR');
    S.sym('%I1.2', 'S_TAL_ARR');
    S.sym('%I1.3', 'S_TAL_ABA');

    // Estación de expulsión
    S.add('cylinder', 'EXPULSOR', '%Q0.7', 350, 560, { reverseAddress: '%Q1.0', lowAddress: '%I1.4', highAddress: '%I1.5', travel: 0.8 });
    S.sym('%Q0.7', 'EXPULSAR');
    S.sym('%Q1.0', 'EXPULSOR_RET');
    S.sym('%I1.4', 'S_EXP_ATR');
    S.sym('%I1.5', 'S_EXP_ADE');

    // Banda de salida y rampa
    const salida = S.add('conveyor', 'SALIDA', '%Q0.1', 480, 440, { width: 440, height: 90, speed: 100, loop: false });
    entrada.destinationId = salida.id;
    const sSalida = S.add('sensor', 'S_SALIDA', '%I0.5', 0, 0);
    S.mount(sSalida, salida, 220);

    const rampa = S.add('chute', 'RAMPA', '', 0, 0, { width: 120, height: 100 });
    S.dock(salida, 'out', rampa, 'in');
  },

  reference(L) {
    programa(L);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar la celda de maquinado: sujeción, perforación y expulsión, en automático y paso a paso.',
    ready: 'Coloca el selector en automático, la seta lista y pulsa SIMULAR para iniciar la prueba.',
    steps: [
      {
        id: 'habilitar-auto',
        title: 'Verificación de modo automático',
        say: 'Comprueba que el selector esté en automático: la torre debe mostrar luz verde.',
        act: { toggle: 'AUTO_PASO' },
        expect: { all: [{ sig: 'AUTO_PASO', is: true }, { sig: 'TORRE.greenAddress', is: true }] },
        within: 2,
        ok: '¡Modo automático activo! Torreta en verde y celda lista para producción.',
        fail: 'No seleccionaste modo automático o la torre no dio luz verde.',
        note: 'El modo automático autoriza las secuencias continuas comandadas por los sensores de fin de carrera.',
        avoid: 'La torre no debe encender en ámbar en modo automático.',
      },
      {
        id: 'arranque-ciclo',
        title: 'Arranque de alimentación',
        say: 'Pulsa el botón INICIO para alimentar una pieza hacia la estación de ensamble.',
        act: { press: 'INICIO' },
        expect: { all: [{ sig: 'ENTRADA', is: true }, { sig: 'SUJECION.lowAddress', is: true }, { sig: 'TALADRO.lowAddress', is: true }, { sig: 'EXPULSOR.lowAddress', is: true }] },
        within: 3,
        ok: '¡Banda de entrada en marcha y actuadores en reposo esperando la pieza!',
        fail: 'Pulsé INICIO y la banda de entrada no arrancó.',
        note: 'La banda de entrada traslada piezas brutas desde el dispensador hacia la estación de trabajo.',
        avoid: 'Ningún cilindro debe moverse antes de que la pieza llegue al sensor.',
      },
      {
        id: 'llegada-a-estacion',
        title: 'Detección de pieza y sujeción',
        say: 'Observa la pieza llegar a S_PIEZA: la banda frena y la mordaza SUJETAR se cierra.',
        act: { none: true },
        expect: { all: [{ sig: 'S_PIEZA', is: true }, { sig: 'ENTRADA', is: false }, { sig: 'SUJECION.highAddress', is: true }] },
        within: 8,
        ok: '¡Pieza posicionada y firmemente sujeta! Mordaza cerrada.',
        fail: 'La pieza no se detuvo en la estación o la mordaza no la sujetó.',
        note: 'El sensor de estación detiene el avance y activa inmediatamente el cilindro de sujeción neumática.',
        avoid: 'El taladro jamás debe arrancar sin la sujeción cerrada.',
      },
      {
        id: 'taladrado-bajada',
        title: 'Giro de husillo y perforación',
        say: 'Con la pieza apretada, el motor M_TALADRO gira y el cabezal baja a perforar.',
        act: { none: true },
        expect: { all: [{ sig: 'M_TALADRO', is: true }, { sig: 'TALADRO.highAddress', is: true }, { sig: 'H_TALADRAR', is: true }] },
        within: 4,
        ok: '¡Husillo girando a toda velocidad y cabezal en cota de fondo!',
        fail: 'El motor no giró o el cabezal no alcanzó la cota baja.',
        note: 'El husillo perfora el material sostenido por la mordaza hasta tocar el final de carrera inferior.',
        avoid: 'El cabezal no debe descender sin giro del motor.',
      },
      {
        id: 'taladrado-retorno',
        title: 'Retiro del taladro a cota alta',
        say: 'Al tocar fondo, el cabezal sube a cota alta y el motor se apaga.',
        act: { none: true },
        expect: { all: [{ sig: 'TALADRO.lowAddress', is: true }, { sig: 'M_TALADRO', is: false }] },
        within: 4,
        ok: '¡Cabezal arriba en reposo y motor apagado con éxito!',
        fail: 'El taladro no subió o el motor continuó girando en reposo.',
        note: 'Al concluir el barrenado el cilindro vertical retorna a cota alta por seguridad.',
        avoid: 'La mordaza no debe soltar la pieza con el taladro todavía abajo.',
      },
      {
        id: 'soltar-pieza',
        title: 'Apertura de mordaza',
        say: 'Con el taladro arriba, la mordaza se abre para liberar la pieza maquinada.',
        act: { none: true },
        expect: { all: [{ sig: 'SUJECION.lowAddress', is: true }, { sig: 'H_SUJETAR', is: false }] },
        within: 3,
        ok: '¡Mordaza abierta! La pieza queda libre para ser transferida.',
        fail: 'La mordaza no abrió tras el retorno del taladro.',
        note: 'El cilindro de sujeción retorna a cota cero liberando el bloque para el empujador.',
        avoid: 'El expulsor no debe empujar con la mordaza cerrada.',
      },
      {
        id: 'expulsion-adelante',
        title: 'Avance del cilindro expulsor',
        say: 'El expulsor avanza para desalojar la pieza hacia la banda de salida.',
        act: { none: true },
        expect: { all: [{ sig: 'EXPULSOR.highAddress', is: true }, { sig: 'H_EXPULSAR', is: true }, { sig: 'SALIDA', is: true }] },
        within: 3,
        ok: '¡Expulsor extendido! Pieza entregada a la banda de salida.',
        fail: 'El expulsor no avanzó o la banda de salida no encendió.',
        note: 'El actuador empujador traslada mecánicamente la pieza terminada a la cinta transportadora de salida.',
        avoid: 'La entrada no debe meter otra pieza durante la expulsión.',
      },
      {
        id: 'expulsion-retorno',
        title: 'Retorno de expulsor y salida',
        say: 'El expulsor regresa a reposo y la pieza avanza por el sensor de salida.',
        act: { none: true },
        expect: { all: [{ sig: 'EXPULSOR.lowAddress', is: true }, { sig: 'S_SALIDA', is: true }] },
        within: 5,
        ok: '¡Expulsor replegado y pieza registrada por el sensor de salida!',
        fail: 'El expulsor no regresó o la pieza no cruzó la salida.',
        note: 'La pieza terminada es censada en la descarga totalizando la producción.',
        avoid: 'El expulsor no debe quedarse trabado adelante.',
      },
      {
        id: 'cambio-a-paso',
        title: 'Paso a modo paso a paso',
        say: 'Gira el selector AUTO_PASO a 0 para poner la celda en modo ajuste.',
        act: { toggleOff: 'AUTO_PASO' },
        expect: { all: [{ sig: 'AUTO_PASO', is: false }, { sig: 'TORRE.amberAddress', is: true }] },
        within: 2,
        ok: '¡Modo paso a paso habilitado! Torre en ámbar esperando órdenes manuales.',
        fail: 'Giré a 0 y la torre no cambió a ámbar.',
        note: 'El modo paso a paso detiene la ejecución automática y espera una pulsación voluntaria por etapa.',
        avoid: 'La máquina no debe autoejecutar pasos en modo ajuste.',
      },
      {
        id: 'pulso-paso-mordaza',
        title: 'Ejecución de paso individual',
        say: 'Pulsa el botón PASO para ordenar manualmente el avance de una etapa.',
        act: { press: 'PASO' },
        expect: { sig: 'AUTO_PASO', is: false },
        within: 2,
        ok: '¡Pulsador de paso reconocido! La celda admite mando controlado.',
        fail: 'Oprimí PASO y el control no respondió.',
        note: 'Cada pulso en este botón ejecuta una única transición cinemática verificada por finales de carrera.',
        avoid: 'No deben saltarse dos etapas con una sola pulsación.',
      },
      {
        id: 'paro-emergencia',
        title: 'Corte por paro de emergencia',
        say: 'Prueba crítica: acciona la seta de PARO DE EMERGENCIA en plena maniobra.',
        act: { press: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: false }, { sig: 'M_TALADRO', is: false }, { sig: 'TORRE', is: true }] },
        within: 2,
        ok: '¡Paro de emergencia instantáneo! Motores cortados y alarma roja activada.',
        fail: 'Apreté la emergencia y los actuadores no cortaron.',
        note: 'La emergencia desconecta la potencia de todos los mandos y repliega los actuadores.',
        avoid: 'Ningún movimiento debe continuar bajo emergencia.',
      },
      {
        id: 'rearme-emergencia',
        title: 'Desenclave y reposo de seguridad',
        say: 'Desenclava la seta de emergencia para normalizar la celda en reposo.',
        act: { release: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: true }, { sig: 'M_TALADRO', is: false }, { sig: 'ENTRADA', is: false }] },
        within: 2,
        ok: '¡Seta desenclavada! Celda en reposo seguro. ¡Prueba superada con diez!',
        fail: 'La máquina arrancó sola al desenclavar la seta.',
        note: 'Al liberar la seta el sistema regresa al reposo sin producir movimientos espurios.',
        avoid: 'No debe arrancar ningún actuador sin orden de marcha.',
      },
    ],
    rules: [
      {
        id: 'taladro-sin-sujecion',
        when: { all: [{ sig: 'M_TALADRO', is: true }, { sig: 'SUJECION.highAddress', is: false }] },
        for: 0.1,
        say: '¡Peligro mortal! El taladro está girando sin tener la pieza sujeta por la mordaza.',
        severity: 'danger',
        mood: 'angry',
        target: 'TALADRO',
      },
      {
        id: 'expulsion-mordaza-cerrada',
        when: { all: [{ sig: 'EXPULSOR', is: true }, { sig: 'SUJECION.highAddress', is: true }] },
        for: 0.2,
        say: '¡El expulsor está empujando con la mordaza apretada! Vas a doblar el vástago del cilindro.',
        severity: 'danger',
        mood: 'angry',
        target: 'EXPULSOR',
      },
    ],
  },

  variants: {
    'taladro-sin-sujecion': {
      expectShout: 'taladro-sin-sujecion',
      program(L) {
        programa(L, 'taladro-sin-sujecion');
      },
    },
  },
};
