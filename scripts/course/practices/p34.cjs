/* P34 · Banda con modos manual, automático y mantenimiento. */

function programa(L, falla = '') {
  const mAuto = L.m();
  const mLibera = L.m();
  const mSeguro = L.m();
  const mCandadoMem = L.m();

  // Memoria de bloqueo por candado de mantenimiento
  L.coil(mCandadoMem, ['@CANDADO'], [mCandadoMem, '!@PARO', '@EMERGENCIA']);

  // Condición de seguridad general
  if (falla === 'candado-inoperante') {
    L.coil(mSeguro, ['@EMERGENCIA']);
  } else {
    L.coil(mSeguro, ['@EMERGENCIA', '!@CANDADO', '!' + mCandadoMem]);
  }

  // Modo Automático: marcha enclavada
  L.coil(mAuto,
    [mSeguro, '@AUTO_MANUAL', '@PARO', '@INICIO_AUTO'],
    [mSeguro, '@AUTO_MANUAL', '@PARO', mAuto]
  );

  // Ciclo automático: retención en S_FINAL y liberación de dos segundos
  L.tp('T1.0', [[mAuto, '@S_FINAL']], 2000);
  L.coil(mLibera, [mAuto, 'T1.0']);

  // Mando del tope neumático: sube en reposo automático y baja durante liberación
  L.coil('@TOPE_SUBIR', [mAuto, '!' + mLibera, '!@S_TOPE_ARR']);
  L.coil('@TOPE_BAJAR',
    [mAuto, mLibera, '!@S_TOPE_ABA'],
    [mSeguro, '!@AUTO_MANUAL', '!@S_TOPE_ABA']
  );

  // Mando de banda transportadora
  // En auto: avanza mientras busca caja o durante la evacuación con tope abajo
  // En manual: avanza por pulsos con AVANZAR o retrocede con RETROCEDER (enclavamiento mutuo)
  L.coil('@BANDA',
    [mAuto, '!' + '@S_FINAL'],
    [mAuto, mLibera, '@S_TOPE_ABA'],
    [mSeguro, '!@AUTO_MANUAL', '@AVANZAR', '!@RETROCEDER']
  );

  L.coil('@BANDA_ATRAS',
    [mSeguro, '!@AUTO_MANUAL', '@RETROCEDER', '!@AVANZAR']
  );

  // Señalización de torre y sirena
  L.coil('@TORRE', ['!@EMERGENCIA'], ['@CANDADO'], [mCandadoMem]);
  L.coil('@TORRE_VERDE', [mSeguro, '@AUTO_MANUAL']);
  L.coil('@TORRE_AMBAR', [mSeguro, '!@AUTO_MANUAL']);
  L.coil('@SIRENA', ['!@EMERGENCIA']);
}

module.exports = {
  id: 34,
  title: 'Banda con modos manual, automático y mantenimiento',
  level: 'Maestría',
  time: 130,
  scenario: 'En un centro logístico, una banda transportadora opera bajo tres regímenes exclusivos: ciclo automático con dosificación y tope, control manual por impulsos bidireccionales y bloqueo físico por candado de mantenimiento.',
  objective: 'Programa los permisos y enclavamientos de los tres modos de operación garantizando prioridad de consignación y corte de seguridad.',
  goals: [
    'En modo automático, INICIO_AUTO arranca la banda con el tope arriba hasta detectar caja en S_FINAL.',
    'Al llegar la caja a S_FINAL, el tope desciende 2 segundos para liberar el paquete hacia la rampa de salida.',
    'En modo manual, los pulsadores AVANZAR y RETROCEDER mueven la banda sólo mientras se oprimen y nunca a la vez.',
    'Al activar el interruptor de CANDADO, toda la maquinaria queda bloqueada sin posibilidad de movimiento.',
    'Al retirar el candado la máquina permanece en reposo y exige pulsar PARO para rearmar el circuito.',
    'El paro de emergencia detiene de golpe cualquier movimiento y activa la sirena acústica con luz roja.',
  ],
  concepts: [
    'Gestión de modos de operación',
    'Consignación y bloqueo con candado',
    'Enclavamiento eléctrico bidireccional',
    'Ciclo de retención y escape neumático',
  ],
  roles: {
    INICIO_AUTO: 'Pulsador de marcha para iniciar el ciclo automático de transporte.',
    PARO: 'Pulsador de parada normalmente cerrado para detener la maniobra en curso.',
    EMERGENCIA: 'Seta de paro de emergencia normalmente cerrada para corte total inmediato.',
    AUTO_MANUAL: 'Selector de dos posiciones: 1 para modo automático y 0 para modo manual.',
    CANDADO: 'Interruptor de consignación con candado para modo de mantenimiento seguro.',
    AVANZAR: 'Pulsador de avance manual por impulsos hacia adelante.',
    RETROCEDER: 'Pulsador de retroceso manual por impulsos en sentido inverso.',
    S_FINAL: 'Sensor óptico de presencia que detecta caja posicionada ante el tope.',
    S_TOPE_ABA: 'Final de carrera inductivo que confirma el tope neumático abajo.',
    S_TOPE_ARR: 'Final de carrera inductivo que confirma el tope neumático arriba.',
    BANDA: 'Contactor del motor trifásico de la banda para marcha adelante.',
    BANDA_ATRAS: 'Contactor del motor trifásico de la banda para marcha inversa.',
    TOPE_SUBIR: 'Electroválvula de mando neumático para subir el tope de retención.',
    TOPE_BAJAR: 'Electroválvula de mando neumático para bajar y liberar la caja.',
    TORRE: 'Luz roja de la torre de señalización: paro de emergencia o mantenimiento.',
    TORRE_VERDE: 'Luz verde de la torre de señalización: modo automático en servicio.',
    TORRE_AMBAR: 'Luz ámbar de la torre de señalización: modo manual habilitado.',
    SIRENA: 'Sirena acústica de alarma para advertencia sonora de emergencia.',
  },
  hints: [
    'Distingue las condiciones de cada modo: el modo automático enclava su marcha, mientras que el modo manual opera estrictamente por impulsos sin retención.',
    'El interruptor de candado debe anular cualquier autorización de potencia y exigir una confirmación deliberada con el pulsador de paro tras ser retirado.',
    'Asegura el enclavamiento mutuo entre las órdenes de avance y retroceso para evitar que ambas bobinas del motor intenten cerrar al mismo tiempo.',
  ],
  trouble: [
    'La banda se mueve con el candado puesto: revisa que la señal de candado corte directamente la línea común de autorización.',
    'La banda avanza y retrocede a la vez en manual: introduce un contacto negado del sentido opuesto en cada rama de pulsador.',
    'El tope no libera la caja en automático: comprueba que el temporizador de dos segundos mande la señal de descenso al detectar la pieza.',
    'Al retirar el candado la máquina arranca sola: implementa una memoria deRearme que exija pulsar PARO antes de autorizar marcha.',
  ],
  questions: [
    '¿Por qué el procedimiento de consignación con candado debe cortar físicamente los mandos e impedir rearranques espontáneos?',
    '¿Qué avería electromecánica ocurriría si se conectaran a la vez los contactores de avance y retroceso de un motor trifásico?',
    '¿Por qué en modo manual los movimientos deben ser por pulsos sin autorretención?',
  ],
  startState: 'Banda detenida, selector en manual, tope abajo, candado desactivado y seta lista.',
  endState: 'Banda en reposo seguro tras verificar ciclo automático, pulsos manuales y consignación.',

  scene(S) {
    S.note('MANDOS DE OPERACIÓN Y SEGURIDAD', 40, 20, 780);
    S.switch('AUTO_MANUAL', '%I0.3', 50, 70);
    S.switch('CANDADO', '%I0.4', 150, 70);
    S.button('INICIO_AUTO', '%I0.0', 250, 70);
    S.button('AVANZAR', '%I0.5', 350, 70);
    S.button('RETROCEDER', '%I0.6', 450, 70);
    S.nc('PARO', '%I0.1', 550, 70);
    S.estop('EMERGENCIA', '%I0.2', 650, 70);

    S.add('tower', 'TORRE', '%Q0.6', 770, 40, { amberAddress: '%Q1.1', greenAddress: '%Q1.0' });
    S.sym('%Q0.6', 'TORRE');
    S.sym('%Q1.0', 'TORRE_VERDE');
    S.sym('%Q1.1', 'TORRE_AMBAR');
    S.add('buzzer', 'SIRENA', '%Q1.2', 860, 60);

    S.note('BANDA TRANSPORTADORA Y TOPE NEUMÁTICO', 40, 320, 700);
    const banda = S.add('conveyor', 'BANDA', '%Q0.0', 80, 480, { width: 800, height: 110, speed: 100, reverseAddress: '%Q0.1', loop: false });
    S.sym('%Q0.1', 'BANDA_ATRAS');

    const disp = S.add('dispenser', 'CAJAS', '', 0, 0, { dispenseInterval: 4, dispenseLimit: 6, dispenseColorMode: 'carton' });
    S.mount(disp, banda, 60);

    const sFinal = S.add('sensor', 'S_FINAL', '%I0.7', 0, 0);
    S.mount(sFinal, banda, 720);

    S.add('cylinder', 'TOPE', '%Q0.2', 760, 380, { reverseAddress: '%Q0.3', lowAddress: '%I1.0', highAddress: '%I1.1', travel: 1.0 });
    S.sym('%Q0.2', 'TOPE_SUBIR');
    S.sym('%Q0.3', 'TOPE_BAJAR');
    S.sym('%I1.0', 'S_TOPE_ABA');
    S.sym('%I1.1', 'S_TOPE_ARR');

    const rampa = S.add('chute', 'RAMPA', '', 0, 0, { width: 140, height: 120 });
    S.dock(banda, 'out', rampa, 'in');
  },

  reference(L) {
    programa(L);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a inspeccionar los tres modos de operación de la banda: manual por impulsos, automático y consignación con candado.',
    ready: 'Verifica que el candado esté en cero, selector en manual y pulsa SIMULAR.',
    steps: [
      {
        id: 'modo-manual-reposo',
        title: 'Verificación de reposo manual',
        say: 'La planta arranca en manual: la torre debe mostrar luz ámbar y los motores estar quietos.',
        act: { none: true },
        expect: { all: [{ sig: 'TORRE.amberAddress', is: true }, { sig: 'BANDA', is: false }, { sig: 'BANDA.reverseAddress', is: false }] },
        within: 2,
        ok: '¡Modo manual reconocido! Torre en ámbar y máquina en reposo.',
        fail: 'La torre no encendió en ámbar o la banda arrancó sola.',
        note: 'En modo manual la señal ámbar avisa al personal de que la máquina opera bajo mando voluntario.',
        avoid: 'La banda no debe moverse sin que el operador pulse un mando.',
      },
      {
        id: 'pulso-avanzar',
        title: 'Impulso manual de avance',
        say: 'Mantén presionado el botón AVANZAR durante un segundo para mover la banda al frente.',
        act: { hold: 'AVANZAR', s: 1.5 },
        expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'BANDA.reverseAddress', is: false }] },
        within: 2,
        ok: '¡Avance hacia adelante correcto! La banda gira mientras sostienes el botón.',
        fail: 'Oprimí AVANZAR y la banda no avanzó al frente.',
        note: 'El movimiento manual hacia adelante permite posicionar piezas o despejar atascos por impulsos.',
        avoid: 'La marcha inversa no debe activarse al pulsar avance.',
      },
      {
        id: 'soltar-avanzar',
        title: 'Paro manual al soltar',
        say: 'Suelta el botón AVANZAR: la banda debe detenerse de inmediato.',
        act: { none: true },
        expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'BANDA.reverseAddress', is: false }] },
        within: 2,
        ok: '¡Banda detenida! Sin autorretención en modo manual.',
        fail: 'Solté el botón y la banda se quedó andando sola.',
        note: 'El mando manual por impulsos exige mantener el dedo sobre el botón; al soltarlo el movimiento cesa.',
        avoid: 'No debe existir memoria de marcha en modo manual.',
      },
      {
        id: 'pulso-retroceder',
        title: 'Impulso manual de retroceso',
        say: 'Mantén presionado RETROCEDER para verificar la marcha inversa.',
        act: { hold: 'RETROCEDER', s: 1.5 },
        expect: { all: [{ sig: 'BANDA.reverseAddress', is: true }, { sig: 'BANDA', is: false }] },
        within: 2,
        ok: '¡Retroceso activo! La banda gira en sentido inverso con seguridad.',
        fail: 'Oprimí RETROCEDER y la banda no marchó hacia atrás.',
        note: 'El retroceso permite devolver paquetes hacia la bahía previa en caso de inspección.',
        avoid: 'El contactor de avance debe permanecer desenergizado.',
      },
      {
        id: 'soltar-retroceder',
        title: 'Paro tras retroceso',
        say: 'Suelta el botón RETROCEDER: la banda vuelve a reposo.',
        act: { none: true },
        expect: { all: [{ sig: 'BANDA.reverseAddress', is: false }, { sig: 'BANDA', is: false }] },
        within: 2,
        ok: 'Banda quieta tras soltar el retroceso.',
        fail: 'La marcha inversa continuó al soltar el pulsador.',
        note: 'Ambos sentidos de giro quedan en reposo al liberar los pulsadores.',
        avoid: 'Ningún actuador de motor debe continuar activo.',
      },
      {
        id: 'cambio-a-auto',
        title: 'Selección de modo automático',
        say: 'Gira el selector AUTO_MANUAL a la posición 1.',
        act: { toggle: 'AUTO_MANUAL' },
        expect: { all: [{ sig: 'AUTO_MANUAL', is: true }, { sig: 'TORRE.greenAddress', is: true }, { sig: 'TORRE.amberAddress', is: false }] },
        within: 2,
        ok: '¡Modo automático habilitado! La torreta cambió de ámbar a verde.',
        fail: 'Giré a automático y la torre verde no encendió.',
        note: 'El selector de modo conmuta las autorizaciones y la señalización luminosa en la torreta.',
        avoid: 'La luz ámbar debe apagarse al entrar en automático.',
      },
      {
        id: 'arranque-auto',
        title: 'Arranque del ciclo automático',
        say: 'Pulsa INICIO_AUTO para arrancar la marcha continua.',
        act: { press: 'INICIO_AUTO' },
        expect: { all: [{ sig: 'BANDA', is: true }, { sig: 'TOPE.highAddress', is: true }] },
        within: 3,
        ok: '¡Banda en marcha automática con el tope arriba esperando paquete!',
        fail: 'Pulsé INICIO_AUTO y la banda no arrancó o el tope no subió.',
        note: 'En automático la banda traslada paquetes y el tope sube para retener la carga frente al sensor.',
        avoid: 'La banda no debe arrancar en reversa.',
      },
      {
        id: 'llegada-a-sensor',
        title: 'Detección en sensor final',
        say: 'Observa la caja avanzando hacia el final: debe frenar en el sensor S_FINAL.',
        act: { none: true },
        expect: { all: [{ sig: 'S_FINAL', is: true }, { sig: 'BANDA', is: false }] },
        within: 10,
        ok: '¡Caja frenada ante el tope! Sensor final activado.',
        fail: 'La caja no frenó en el sensor o se pasó de largo.',
        note: 'La banda detiene su marcha para posicionar la pieza antes de abrir el retenedor.',
        avoid: 'La banda no debe seguir empujando contra el tope cerrado.',
      },
      {
        id: 'liberacion-tope',
        title: 'Descenso del tope y liberación',
        say: 'El tope debe bajar y la banda avanzar para entregar la caja a la rampa.',
        act: { none: true },
        expect: { all: [{ sig: 'TOPE.lowAddress', is: true }, { sig: 'BANDA', is: true }] },
        within: 3,
        ok: '¡Tope abajo y caja entregada limpiamente a la rampa!',
        fail: 'El tope no bajó o la banda no empujó la caja hacia la salida.',
        note: 'El cilindro baja durante dos segundos permitiendo el desalojo de la pieza hacia la rampa.',
        avoid: 'El tope no debe quedarse abajo indefinidamente.',
      },
      {
        id: 'retorno-tope',
        title: 'Retorno del tope y reanudación',
        say: 'Tras dos segundos el tope vuelve a subir y el ciclo continúa.',
        act: { none: true },
        expect: { all: [{ sig: 'TOPE.highAddress', is: true }] },
        within: 4,
        ok: 'Tope arriba de nuevo listo para el siguiente paquete.',
        fail: 'El tope no subió tras cumplirse el tiempo de liberación.',
        note: 'El retorno automático del retenedor prepara la zona para el siguiente paquete de la tolva.',
        avoid: 'El tope debe mantener su cota alta mientras no haya orden de escape.',
      },
      {
        id: 'paro-normal',
        title: 'Paro normal de ciclo',
        say: 'Pulsa el botón rojo PARO para detener la marcha automática.',
        act: { press: 'PARO' },
        expect: { all: [{ sig: 'BANDA', is: false }] },
        within: 2,
        ok: 'Ciclo automático detenido en orden.',
        fail: 'Apreté PARO y la banda continuó funcionando.',
        note: 'El pulsador de paro desconecta la memoria de marcha automática de forma controlada.',
        avoid: 'La banda no debe continuar en movimiento.',
      },
      {
        id: 'activar-candado',
        title: 'Consignación con candado',
        say: 'Simula mantenimiento: activa el interruptor CANDADO para bloquear la instalación.',
        act: { toggle: 'CANDADO' },
        expect: { all: [{ sig: 'CANDADO', is: true }, { sig: 'TORRE', is: true }, { sig: 'TORRE.greenAddress', is: false }] },
        within: 2,
        ok: '¡Candado puesto! Torre en rojo y bloqueo de seguridad activo.',
        fail: 'Activé el candado y la torre no cambió a rojo.',
        note: 'La consignación por candado bloquea físicamente los mandos e ilumina la señal roja de intervención.',
        avoid: 'No debe permanecer encendida la luz verde con el candado puesto.',
      },
      {
        id: 'intento-arranque-bloqueado',
        title: 'Intento de marcha con candado',
        say: 'Prueba difícil: pulsa INICIO_AUTO con el candado puesto. Nada debe encender.',
        act: { press: 'INICIO_AUTO' },
        expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'BANDA.reverseAddress', is: false }] },
        within: 2,
        ok: '¡Bloqueo perfecto! Ningún actuador responde bajo consignación.',
        fail: '¡La máquina arrancó con el candado puesto! Falla crítica de seguridad.',
        note: 'Bajo procedimiento de consignación todo intento de arranque voluntario queda anulado.',
        avoid: 'Ningún actuador debe energizarse bajo consignación.',
      },
      {
        id: 'retirar-candado',
        title: 'Retiro de candado sin rearranque',
        say: 'Retira el candado poniendo el interruptor en 0. No toques nada más: no debe arrancar.',
        act: { toggleOff: 'CANDADO' },
        expect: { all: [{ sig: 'CANDADO', is: false }, { sig: 'BANDA', is: false }] },
        within: 2,
        ok: 'Candado retirado y máquina quieta. Seguridad absoluta.',
        fail: '¡La máquina arrancó sola al quitar el candado!',
        note: 'El desbloqueo del candado no autoriza la marcha directa por normativa de seguridad.',
        avoid: 'No debe producirse ningún movimiento sin pulsar rearme y marcha.',
      },
      {
        id: 'rearme-paro',
        title: 'Rearme voluntario tras candado',
        say: 'Pulsa el botón PARO para rearmar el circuito tras la intervención.',
        act: { press: 'PARO' },
        expect: { all: [{ sig: 'TORRE.greenAddress', is: true }, { sig: 'TORRE', is: false }] },
        within: 2,
        ok: '¡Circuito rearmado! La torre vuelve a verde autorizando servicio.',
        fail: 'Pulsé PARO pero el circuito no reconoció el rearme.',
        note: 'El rearme mediante el pulsador de parada confirma que el personal terminó la labor de campo.',
        avoid: 'La torre no debe permanecer en rojo tras un rearme válido.',
      },
      {
        id: 'paro-emergencia',
        title: 'Parada de emergencia',
        say: 'Prueba de seguridad: acciona la seta roja de PARO DE EMERGENCIA.',
        act: { press: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: false }, { sig: 'BANDA', is: false }, { sig: 'TORRE', is: true }, { sig: 'SIRENA', is: true }] },
        within: 2,
        ok: '¡Corte de emergencia instantáneo! Motores apagados y sirena sonando.',
        fail: 'Apreté la emergencia y la sirena no sonó o algo siguió andando.',
        note: 'La parada de emergencia desconecta inmediatamente la potencia y alerta mediante señal sonora y visual.',
        avoid: 'Ningún actuador debe permanecer energizado.',
      },
      {
        id: 'desenclave-emergencia',
        title: 'Desenclave de seta y reposo final',
        say: 'Desenclava la seta de emergencia: la sirena cesa y la planta queda en reposo seguro.',
        act: { release: 'EMERGENCIA' },
        expect: { all: [{ sig: 'EMERGENCIA', is: true }, { sig: 'SIRENA', is: false }, { sig: 'BANDA', is: false }] },
        within: 2,
        ok: '¡Seta desenclavada y máquina en reposo! ¡Inspección aprobada de diez!',
        fail: 'La máquina arrancó sola al desenclavar la seta.',
        note: 'Al normalizar la seta de emergencia el sistema regresa al reposo seguro sin rearranques espurios.',
        avoid: 'No debe arrancar ningún motor sin pulsar inicio.',
      },
    ],
    rules: [
      {
        id: 'movimiento-con-candado',
        when: { all: [{ sig: 'CANDADO', is: true }, { any: [{ sig: 'BANDA', is: true }, { sig: 'BANDA.reverseAddress', is: true }] }] },
        for: 0.2,
        say: '¡La banda se está moviendo con el candado puesto! ¡Peligro de muerte para mantenimiento!',
        severity: 'danger',
        mood: 'angry',
        target: 'BANDA',
      },
      {
        id: 'giro-opuesto-simultaneo',
        when: { all: [{ sig: 'BANDA', is: true }, { sig: 'BANDA.reverseAddress', is: true }] },
        for: 0.1,
        say: '¡Estás mandando avance y retroceso al mismo tiempo! Vas a quemar el motor trifásico.',
        severity: 'danger',
        mood: 'angry',
        target: 'BANDA',
      },
    ],
  },

  variants: {
    'candado-inoperante': {
      expectFail: true,
      program(L) {
        programa(L, 'candado-inoperante');
      },
    },
  },
};
