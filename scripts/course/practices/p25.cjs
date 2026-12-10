/* P25 · Planta de envasado de pintura: mezcla, llenado y rechazo. Programa de referencia PRIVADO. */

// Programa completo. `falla` activa una variante saboteada: 'llena-sin-lata', 'trasvasa-sin-mezclar' o 'no-revisa-pintura'.
function programa(L, falla = '') {
  const ciclo = L.m(), azulOk = L.m(), llenoOk = L.m(), mezclado = L.m(), verde = L.m(), noVerde = L.m();
  const envasando = L.m(), llenando = L.m(), llena = L.m(), sinPintura = L.m(), fin = L.m();

  // Lote en marcha: INICIO lo arma; PARO, un fin de lote o un verde rechazado lo desarman.
  L.coil(ciclo, ['@PARO', '@INICIO', '!' + fin], ['@PARO', ciclo, '!' + fin]);

  // Dosificación por niveles, una bomba a la vez.
  L.coil(azulOk, ['@PARO', ciclo, '@NIVEL_MEDIO'], ['@PARO', ciclo, azulOk]);
  L.coil('@B_AZUL', ['@PARO', ciclo, '!' + azulOk, '!@NIVEL_MEDIO', '!@B_AMARILLO', '!@AGITADOR', '!@TRASVASE']);
  L.coil(llenoOk, ['@PARO', ciclo, azulOk, '@NIVEL_LLENO'], ['@PARO', ciclo, llenoOk]);
  L.coil('@B_AMARILLO', ['@PARO', ciclo, azulOk, '!' + llenoOk, '!@NIVEL_LLENO', '!@B_AZUL', '!@AGITADOR', '!@TRASVASE']);

  // Batido de seis segundos con el tanque lleno y control de color.
  L.ton('T1.0', [['@PARO', ciclo, llenoOk, '!' + mezclado]], 6000);
  L.coil(mezclado, ['@PARO', ciclo, llenoOk, 'T1.0'], ['@PARO', ciclo, mezclado]);
  L.coil('@AGITADOR', ['@PARO', ciclo, llenoOk, '!T1.0', '!' + mezclado, '!@B_AZUL', '!@B_AMARILLO', '!@TRASVASE']);
  L.coil(verde, ['@PARO', ciclo, mezclado, '@DETECTOR'], ['@PARO', ciclo, verde]);
  L.coil(noVerde, ['@PARO', ciclo, mezclado, '!@DETECTOR', '!' + verde], ['@PARO', ciclo, noVerde]);

  // Trasvase al tanque de dosificación sólo con la mezcla aprobada (o sin revisar en la variante).
  if (falla === 'trasvasa-sin-mezclar') L.coil('@TRASVASE', ['@PARO', ciclo, llenoOk, '!' + mezclado, '!@B_AZUL', '!@B_AMARILLO']);
  else L.coil('@TRASVASE', ['@PARO', verde, '!T1.1', '!@AGITADOR', '!@B_AZUL', '!@B_AMARILLO']);
  L.ton('T1.1', [['@PARO', falla === 'trasvasa-sin-mezclar' ? ciclo : verde]], 4500);
  L.coil(envasando, ['@PARO', ciclo, 'T1.1'], ['@PARO', ciclo, envasando]);

  // Estación de llenado: la lata se llena dos segundos si hay pintura; si no, se marca para rechazo.
  if (falla === 'llena-sin-lata') {
    L.ton('T1.5', [['@PARO', envasando, '!@LATA']], 1500);
    L.coil('@LLENADORA', ['@PARO', envasando, '@LATA', '!T1.2'], ['@PARO', envasando, 'T1.5', '!T1.6']);
    L.ton('T1.6', [['@PARO', 'T1.5']], 1500);
  }
  L.coil(llenando, ['@PARO', envasando, '@LATA', falla === 'no-revisa-pintura' ? '@LATA' : '@DOSIS_OK', '!' + llena], ['@PARO', llenando, '@LATA', '!' + llena]);
  L.ton('T1.2', [['@PARO', llenando]], 2000);
  if (falla !== 'llena-sin-lata') L.coil('@LLENADORA', ['@PARO', llenando, '!T1.2']);
  L.coil(llena, ['@PARO', 'T1.2', '@LATA'], ['@PARO', llena, '@LATA']);
  L.ctu('C0', [[llena]], 3, '@REINICIAR');

  // Rechazo: la lata sin pintura suficiente se desvía a la rampa con aviso acústico.
  L.coil(sinPintura, ['@PARO', envasando, '@LATA', '!@DOSIS_OK', '!' + llenando, '!' + llena], ['@PARO', sinPintura, '@LATA']);
  L.tp('T1.3', [[sinPintura]], 4500);
  L.coil('@DESVIADOR', ['@PARO', 'T1.3']);
  L.coil('@RECHAZO', ['@PARO', 'T1.3'], ['@PARO', noVerde]);
  L.ctu('C1', [[sinPintura]], 1, '@REINICIAR');
  L.ton('T1.4', [['@PARO', 'C1']], 5000);
  L.coil(fin, ['@PARO', 'T1.4'], ['@PARO', fin, '!@REINICIAR']);

  // Banda: avanza si no hay lata en la estación, o cuando la lata ya está llena o marcada para rechazo.
  L.coil('@BANDA', ['@PARO', envasando, '!@LATA', '!' + fin], ['@PARO', envasando, llena, '!' + fin], ['@PARO', envasando, sinPintura, '!' + fin]);

  // Torre: ámbar trabajando, verde fin de lote, roja con la emergencia o un color rechazado.
  L.coil('@TORRE_AMBAR', ['@PARO', ciclo, '!' + fin]);
  L.coil('@TORRE_VERDE', ['@PARO', fin]);
  L.coil('@TORRE', ['!@PARO'], ['@PARO', noVerde]);
  L.coil('@TORRE_SIRENA', ['!@PARO']);
}

module.exports = {
  id: 25,
  title: 'Planta de envasado de pintura: mezcla, llenado y rechazo',
  level: 'Experto',
  time: 120,
  scenario: 'En una planta de pinturas se prepara un lote verde, se trasvasa al tanque de dosificación y se envasan latas en una banda; la lata que ya no alcanza pintura se desvía a la rampa de rechazo.',
  objective: 'Automatiza el lote completo: mezcla azul y amarillo hasta obtener verde, trasvasa, llena cada lata y manda al rechazo la que no alcance pintura.',
  goals: [
    'Al pulsar INICIO se dosifica azul hasta el nivel medio y amarillo hasta el nivel alto, una bomba a la vez.',
    'Con el tanque lleno el agitador bate seis segundos y sólo se trasvasa si el detector confirma el color verde.',
    'La banda avanza hasta que una lata queda frente a la llenadora: ahí se detiene y la válvula la llena durante dos segundos.',
    'La lata llena sigue hacia el rack; si ya no queda pintura suficiente, la lata vacía se desvía a la rampa y suena la alarma.',
    'El marcador cuenta las latas llenas; al terminar el lote la banda se detiene y la torre queda en verde fijo hasta pulsar REINICIAR.',
    'La seta de PARO apaga bombas, agitador, válvulas y banda al instante, y nada arranca solo al soltarla.',
  ],
  concepts: ['Secuencia por niveles', 'Control de calidad por color', 'Llenado sincronizado con banda', 'Desvío de rechazos'],
  roles: {
    LATAS: 'Marcador digital que cuenta las latas llenas de este lote.',
    INICIO: 'Pulsador verde que arranca el lote de pintura.',
    REINICIAR: 'Pulsador azul que cierra el lote, pone el marcador en cero y deja la planta lista.',
    PARO: 'Seta de emergencia normalmente cerrada: detiene toda la planta.',
    NIVEL_MEDIO: 'Sensor de nivel medio del tanque de mezcla (50 %): cambio de azul a amarillo.',
    NIVEL_LLENO: 'Sensor de nivel alto del tanque de mezcla (98 %): tanque listo para batir.',
    DETECTOR: 'Detector óptico de color: se activa cuando la mezcla es verde.',
    DOSIS_OK: 'Sensor del tanque de dosificación: indica que aún hay pintura para llenar otra lata.',
    LATA: 'Sensor de la banda: detecta una lata frente a la llenadora.',
    B_AZUL: 'Bomba que dosifica la pintura azul al tanque de mezcla.',
    B_AMARILLO: 'Bomba que dosifica la pintura amarilla al tanque de mezcla.',
    AGITADOR: 'Motor de la mezcladora de paletas del tanque de mezcla.',
    TRASVASE: 'Válvula de fondo que pasa la mezcla aprobada al tanque de dosificación.',
    LLENADORA: 'Válvula de llenado: deja caer pintura del tanque de dosificación en la lata.',
    BANDA: 'Motor de la banda que lleva las latas a la llenadora y luego al rack.',
    DESVIADOR: 'Pala que manda la lata sin llenar hacia la rampa de rechazo.',
    RECHAZO: 'Zumbador de aviso: suena cuando hay una lata o un lote rechazado.',
    TORRE: 'Luz roja de la torre: paro de emergencia o color rechazado.',
    TORRE_AMBAR: 'Luz ámbar de la torre: el lote está trabajando.',
    TORRE_VERDE: 'Luz verde de la torre: lote terminado y planta detenida.',
    TORRE_SIRENA: 'Sirena de la torre: suena con la seta de emergencia presionada.',
  },
  hints: [
    'Divide el lote en etapas que se habilitan una a la otra: dosificar, batir, aprobar el color, trasvasar y sólo entonces envasar. Cada salida pide permiso a la etapa anterior.',
    'Frente a la llenadora decide una sola vez por lata: si hay pintura se llena y se avanza; si no, se marca para rechazo. Esa decisión debe mantenerse mientras la lata siga ahí.',
    'Prueba lo peor: la seta durante el batido, una lata sin pintura y el cierre del lote. Ninguna válvula debe quedar abierta sin lata, y al soltar la seta nada debe arrancar solo.',
  ],
  trouble: [
    'La llenadora deja a medias la lata: la decisión de llenar se está perdiendo cuando baja el sensor de dosis; consérvala hasta que la lata salga de la estación.',
    'La mezcla se trasvasa sin batir: confirma que el trasvase dependa del color aprobado y no sólo del nivel del tanque.',
    'El rechazo no se desvía a tiempo: la pala del desviador debe estar lista antes de que la lata llegue a ella.',
    'Al soltar la seta el lote reinicia por sí solo: toda orden de arranque debe exigir un nuevo toque en INICIO.',
  ],
  questions: [
    '¿Por qué conviene decidir si una lata se llena o se rechaza al llegar a la estación y no mientras se está llenando?',
    '¿Qué pasaría con la pintura y con la bomba si se trasvasara la mezcla sin confirmar el color verde?',
    '¿Qué ventaja tiene que el rechazo avise con alarma en lugar de dejar pasar la lata vacía hacia el rack?',
  ],
  startState: 'Tanques vacíos, banda detenida, torre apagada y seta liberada.',
  endState: 'Lote terminado: tres latas llenas en el rack, una lata en la rampa de rechazo, banda detenida y torre en verde.',

  scene(S) {
    S.note('PLANTA DE PINTURA · Mezcla, envasado y rechazo', 40, 20, 760);
    S.button('INICIO', '%I0.0', 880, 70);
    S.button('REINICIAR', '%I0.7', 985, 70);
    S.estop('PARO', '%I0.1', 1090, 70);
    S.add('tower', 'TORRE', '%Q1.0', 1210, 40, { amberAddress: '%Q1.1', greenAddress: '%Q1.2', soundAddress: '%Q1.3' });
    S.sym('%Q1.1', 'TORRE_AMBAR');
    S.sym('%Q1.2', 'TORRE_VERDE');
    S.sym('%Q1.3', 'TORRE_SIRENA');
    S.add('score_display', 'LATAS', 'C0', 1300, 40, { width: 170, height: 110 });
    S.add('buzzer', 'RECHAZO', '%Q0.7', 1480, 60);

    // Tanque de mezcla con dos bombas, mezcladora y detector de color.
    const mezcla = S.add('tank', 'TK_MEZCLA', '', 430, 230, { width: 200, height: 270, capacity: 100, level: 0, rate: 25, low: 50, high: 98, lowAddress: '%I0.2', highAddress: '%I0.3', reverseAddress: '%Q0.3' });
    S.sym('%I0.2', 'NIVEL_MEDIO');
    S.sym('%I0.3', 'NIVEL_LLENO');
    S.sym('%Q0.3', 'TRASVASE');
    const bAzul = S.add('pump', 'B_AZUL', '%Q0.0', 0, 0, { rate: 16 });
    S.dock(mezcla, 'in', bAzul, 'out');
    const srcAzul = S.add('water_source', 'SRC_AZUL', '', 0, 0, { fluid: 'blue' });
    S.dock(bAzul, 'in', srcAzul, 'out');
    const codo = S.add('pipe_elbow', 'CODO', '', 0, 0);
    S.dock(mezcla, 'in_top', codo, 'out');
    const bAmarillo = S.add('pump', 'B_AMARILLO', '%Q0.1', 0, 0, { rate: 16 });
    S.dock(codo, 'in', bAmarillo, 'out');
    const srcAmarillo = S.add('water_source', 'SRC_AMARILLO', '', 0, 0, { fluid: 'yellow' });
    S.dock(bAmarillo, 'in', srcAmarillo, 'out');
    const agitador = S.add('mixer', 'AGITADOR', '%Q0.2', 0, 0, { mixTime: 4 });
    S.dock(mezcla, 'top', agitador, 'mount');
    const detector = S.add('liquid_sensor', 'DETECTOR', '%I0.4', 0, 0, { detectColor: '#2fa14b' });
    S.dock(mezcla, 'wallR', detector, 'mount');

    // Tubería de trasvase y tanque de dosificación (su desagüe es la llenadora).
    const tuberia = S.add('pipe', 'TUBERIA', '', 0, 0);
    S.dock(mezcla, 'out', tuberia, 'in');
    const dosif = S.add('tank', 'TK_DOSIF', '', 0, 0, { width: 200, height: 270, capacity: 100, level: 0, rate: 15, low: 30, high: 100, lowAddress: '%I0.5', reverseAddress: '%Q0.4' });
    S.sym('%I0.5', 'DOSIS_OK');
    S.sym('%Q0.4', 'LLENADORA');
    S.dock(tuberia, 'out', dosif, 'in');

    // Línea de envasado: tolva de latas, sensor de estación bajo la llenadora, desviador, rack y rampa de rechazo.
    const banda = S.add('conveyor', 'BANDA', '%Q0.5', 300, 680, { width: 840, height: 100, speed: 90, loop: false });
    const tolva = S.add('dispenser', 'TOLVA_LATAS', '', 0, 0, { dispenseLimit: 4, dispenseInterval: 3.5, dispenseColorMode: 'carton' });
    S.mount(tolva, banda, 60);
    const sensor = S.add('sensor', 'LATA', '%I0.6', 0, 0);
    S.mount(sensor, banda, 706);
    const desviador = S.add('diverter', 'DESVIADOR', '%Q0.6', 0, 0, { width: 160, height: 150 });
    S.dock(banda, 'out', desviador, 'in');
    const rack = S.add('rack', 'RACK', '', 0, 0, { width: 140, height: 140, slots: 3 });
    S.dock(desviador, 'out_a', rack, 'in');
    const rampa = S.add('chute', 'RAMPA', '', 0, 0, { width: 110, height: 100 });
    S.dock(desviador, 'out_b', rampa, 'in');
  },

  reference(L) { programa(L); },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar el lote de pintura completo: mezcla, envasado y rechazo. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la planta esté lista en el tablero, pulsa SIMULAR y empezamos el lote.',
    steps: [
      { id: 'inicio', title: 'Arranque del lote', say: 'Aprieta el botón verde INICIO para arrancar el lote de pintura.', act: { press: 'INICIO' }, expect: { all: [{ sig: 'B_AZUL', is: true }, { sig: 'B_AMARILLO', is: false }] }, within: 3, ok: '¡Arrancó el lote! Entra primero el azul.', fail: 'Apreté INICIO y la bomba azul no arrancó.', note: 'El lote comienza dosificando el pigmento azul.', avoid: 'No deben arrancar las dos bombas a la vez.' },
      { id: 'azul', title: 'Mitad de azul', say: 'No toques nada: el tanque debe llenarse con azul hasta la mitad.', act: { none: true }, expect: { all: [{ sig: 'TK_MEZCLA.lowAddress', is: true }, { sig: 'B_AZUL', is: false }] }, within: 8, ok: 'Mitad del tanque y la bomba azul se detuvo a tiempo.', fail: 'El azul no llegó a la mitad o la bomba no se detuvo.', note: 'La bomba azul trabaja hasta que el nivel llega a la mitad del tanque.', avoid: 'No debe seguir echando azul con la mitad alcanzada.' },
      { id: 'amarillo', title: 'Amarillo hasta llenar', say: 'Ahora debe entrar el amarillo, solito, hasta llenar el tanque.', act: { none: true }, expect: { all: [{ sig: 'TK_MEZCLA.highAddress', is: true }, { sig: 'B_AMARILLO', is: false }] }, within: 8, ok: 'Tanque lleno y la bomba amarilla se detuvo.', fail: 'El amarillo no llenó el tanque o la bomba no paró.', note: 'La bomba amarilla completa el tanque y se detiene al llegar al nivel alto.', avoid: 'No debe derramarse el tanque ni trabajar con las dos bombas juntas.' },
      { id: 'batido', title: 'Batido de la mezcla', say: 'Con el tanque lleno debe empezar a batir la mezcla. Obsérvalo.', act: { none: true }, expect: { all: [{ sig: 'AGITADOR', is: true }, { sig: 'B_AZUL', is: false }, { sig: 'B_AMARILLO', is: false }, { sig: 'TK_MEZCLA.reverseAddress', is: false }] }, within: 4, ok: '¡Batiendo! Las paletas giran dentro de la pintura.', fail: 'El tanque está lleno y el agitador no arrancó.', note: 'El agitador sólo gira con el tanque lleno y las válvulas y bombas detenidas.', avoid: 'No debe batir en vacío ni con las bombas todavía trabajando.' },
      { id: 'prueba-paro', title: 'Prioridad del paro', say: 'Prueba difícil: mantén apretada la seta PARO y aprieta INICIO. No debe moverse nada.', act: { all: [{ hold: 'PARO', s: 3 }, { press: 'INICIO', after: 1.2 }] }, expect: { all: [{ sig: 'AGITADOR', is: false }, { sig: 'B_AZUL', is: false }, { sig: 'B_AMARILLO', is: false }, { sig: 'TK_MEZCLA.reverseAddress', is: false }, { sig: 'TK_DOSIF.reverseAddress', is: false }, { sig: 'BANDA', is: false }] }, within: 2, ok: 'Con la seta apretada no se movió nada. ¡Así se hace!', fail: '¡Algo siguió trabajando con la seta de emergencia apretada!', note: 'El paro de emergencia manda sobre cualquier orden de arranque.', avoid: 'Ningún motor o válvula debe trabajar con el paro apretado.' },
      { id: 'reanudar', title: 'Reanudar sin perder el lote', say: 'Suelta la seta y aprieta INICIO otra vez: el batido debe continuar.', act: { all: [{ release: 'PARO' }, { press: 'INICIO', after: 1 }] }, expect: { sig: 'AGITADOR', is: true }, within: 4, ok: 'Reanudó el batido con el tanque lleno. Nada se perdió.', fail: 'Soltó la seta, aprieté INICIO y no reanudó el batido.', note: 'Al reanudar, el lote debe seguir desde donde se quedó según los niveles del tanque.', avoid: 'No debe volver a echar pintura sobre un tanque que ya está lleno.' },
      { id: 'verde', title: 'Control de color', say: 'Espera a que termine el batido: el detector debe confirmar el verde.', act: { none: true }, expect: { all: [{ sig: 'DETECTOR', is: true }, { sig: 'AGITADOR', is: false }] }, within: 14, ok: 'Verde confirmado. La mezcla está aprobada.', fail: 'El batido terminó y el detector no ve verde.', note: 'Con el batido completo la mezcla queda verde y el detector lo confirma.', avoid: 'No debe pasar al envasado sin color aprobado.' },
      { id: 'trasvase', title: 'Trasvase aprobado', say: 'Con el verde aprobado se debe abrir el trasvase hacia el tanque de dosificación.', act: { none: true }, expect: { all: [{ sig: 'TK_MEZCLA.reverseAddress', is: true }, { sig: 'AGITADOR', is: false }] }, within: 3, ok: 'Trasvase abierto: la pintura aprobada pasa a dosificación.', fail: 'Con el verde aprobado no se abrió el trasvase.', note: 'Sólo la mezcla aprobada pasa al tanque de dosificación.', avoid: 'No debe trasvasar con el agitador todavía batiendo.' },
      { id: 'dosificacion', title: 'Tanque de dosificación lleno', say: 'Espera a que el tanque de dosificación reciba toda la pintura.', act: { none: true }, expect: { all: [{ obj: 'TK_DOSIF', key: 'pct', op: '>=', value: 90 }, { sig: 'TK_MEZCLA.reverseAddress', is: false }] }, within: 10, ok: 'Dosificación llena y trasvase cerrado.', fail: 'La pintura no llegó completa al tanque de dosificación.', note: 'Al terminar el trasvase la válvula se cierra y la pintura queda lista para envasar.', avoid: 'No debe dejar el trasvase abierto cuando el tanque de mezcla ya se vació.' },
      { id: 'lata-1', title: 'Primera lata en la estación', say: 'Mira la banda: la primera lata debe frenar justo frente a la llenadora y empezar a llenarse.', act: { none: true }, expect: { all: [{ sig: 'LATA', is: true }, { sig: 'BANDA', is: false }, { sig: 'TK_DOSIF.reverseAddress', is: true }] }, within: 14, ok: '¡Frenó la lata y empezó el llenado!', fail: 'La lata no frenó en la estación o la llenadora no abrió.', note: 'La banda se detiene con la lata frente a la llenadora, que se abre mientras se llena.', avoid: 'La llenadora no debe abrir sin lata ni con la banda en movimiento.' },
      { id: 'latas-llenas', title: 'Tres latas llenas al rack', say: 'No toques nada: las tres primeras latas deben llenarse y quedar en el rack.', act: { none: true }, expect: { obj: 'RACK', key: 'stored', op: '>=', value: 3 }, within: 40, ok: '¡Tres latas llenas guardadas en el rack!', fail: 'No llegaron las tres latas llenas al rack.', note: 'Cada lata se llena dos segundos y avanza sola hacia el rack.', avoid: 'No debe pasar una lata vacía ni quedarse atorada.' },
      { id: 'rechazo', title: 'Lata sin pintura', say: 'La cuarta lata ya no alcanza pintura: debe desviarse a la rampa de rechazo con alarma.', act: { none: true }, expect: { all: [{ obj: 'RAMPA', key: 'discarded', op: '>=', value: 1 }, { sig: 'TK_DOSIF.reverseAddress', is: false }] }, within: 20, ok: 'La lata vacía fue a la rampa y sonó la alarma.', fail: 'La lata sin pintura no llegó a la rampa de rechazo.', note: 'Si el tanque de dosificación ya no tiene pintura suficiente, la lata se desvía en lugar de llenarse.', avoid: 'No debe abrir la llenadora ni mandar al rack una lata vacía.' },
      { id: 'fin', title: 'Fin del lote', say: 'Espera el fin del lote: la banda se detiene y la torre queda en verde fijo.', act: { none: true }, expect: { all: [{ sig: 'BANDA', is: false }, { sig: 'TORRE.greenAddress', is: true }] }, within: 14, ok: 'Lote terminado: banda detenida y torre en verde.', fail: 'El lote no terminó o la torre no quedó en verde.', note: 'Al cerrar el lote la banda se detiene y la torre avisa con verde fijo.', avoid: 'No debe seguir corriendo la banda sin más latas que atender.' },
      { id: 'reinicio', title: 'Reinicio de la planta', say: 'Aprieta REINICIAR para dejar la planta lista para otro lote.', act: { press: 'REINICIAR' }, expect: { all: [{ sig: 'TORRE.greenAddress', is: false }, { sig: 'BANDA', is: false }, { sig: 'B_AZUL', is: false }] }, within: 3, ok: 'Planta en reposo y lista para otro lote.', fail: 'Apreté REINICIAR y la planta no volvió a reposo.', note: 'REINICIAR cierra el lote, borra la cuenta y apaga la torre.', avoid: 'No debe arrancar otro lote sin pulsar INICIO.' },
    ],
    rules: [
      { id: 'llena-sin-lata', when: { all: [{ sig: 'TK_DOSIF.reverseAddress', is: true }, { sig: 'LATA', is: false }] }, for: 0.6, say: '¡La llenadora está tirando pintura al piso sin lata debajo!', severity: 'waste', mood: 'annoyed', target: 'TK_DOSIF' },
      { id: 'sin-mezclar', when: { all: [{ sig: 'TK_MEZCLA.reverseAddress', is: true }, { obj: 'TK_MEZCLA', key: 'mix', op: '<', value: 0.9 }, { obj: 'TK_MEZCLA', key: 'pct', op: '>', value: 40 }] }, say: '¡Estás pasando la pintura sin mezclar! Va a salir a rayas.', severity: 'warn', mood: 'annoyed', target: 'TK_MEZCLA' },
    ],
  },
  variants: {
    'llena-sin-lata': { expectShout: 'llena-sin-lata', program: (L) => programa(L, 'llena-sin-lata') },
    'trasvasa-sin-mezclar': { expectShout: 'sin-mezclar', program: (L) => programa(L, 'trasvasa-sin-mezclar') },
    'no-revisa-pintura': { expectShout: 'jam', program: (L) => programa(L, 'no-revisa-pintura') },
  },
};
