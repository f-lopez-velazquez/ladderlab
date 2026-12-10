/* P19 · Jugo de naranja por lotes. Programa de referencia PRIVADO. */
module.exports = {
  id: 19,
  title: 'Jugo de naranja por lotes',
  level: 'Experto',
  time: 110,
  scenario: 'En una planta de bebidas, cada lote mezcla partes iguales de concentrado rojo y amarillo hasta obtener jugo naranja verificado, vaciándolo al tanque de producto hasta completar la serie programada.',
  objective: 'Automatiza la dosificación, mezclado y trasvase de jugo por lotes, controlando la calidad y el límite de producción.',
  goals: [
    'Pulsar INICIO elabora un lote completo y automático dosificando primero rojo, luego amarillo, mezclando y trasvasando a producto.',
    'El trasvase hacia el tanque de producto únicamente ocurre si el detector óptico confirma el color naranja homogéneo.',
    'Cada lote terminado incrementa la cuenta y, al alcanzar tres lotes buenos, se activan los avisos impidiendo nuevos arranques.',
    'El pulsador de rearme apaga las alarmas y rehabilita el sistema para iniciar una nueva serie de producción.',
    'El pulsador de paro y la seta de emergencia detienen de inmediato cualquier bomba, mezcladora o trasvase en curso.',
  ],
  concepts: ['Control por lotes (Batch)', 'Control de calidad en línea', 'Contador con enclavamiento', 'Secuencia condicional'],
  roles: {
    DISP_LOTES: 'Marcador digital que muestra cuántos lotes de jugo se han terminado.',
    S1_INICIO: 'Pulsador de marcha NA para iniciar el ciclo de un lote de jugo.',
    S2_PARO: 'Pulsador de paro NC: detiene el proceso inmediatamente en cualquier etapa.',
    S3_EMERGENCIA: 'Seta de emergencia NC: corte total de seguridad en caso de riesgo.',
    S4_RESET: 'Pulsador de rearme NA: reinicia la serie de lotes tras completar la producción.',
    SL_BAJO: 'Sensor de nivel bajo en tanque de mezcla: indica dosis de concentrado rojo.',
    SL_ALTO: 'Sensor de nivel alto en tanque de mezcla: indica dosis de concentrado amarillo.',
    SQ_NARANJA: 'Detector óptico de color: confirma que la mezcla es homogénea y color naranja.',
    B1_ROJO: 'Bomba centrífuga dosificadora de concentrado rojo hacia el tanque de mezcla.',
    B2_AMARILLO: 'Bomba centrífuga dosificadora de concentrado amarillo hacia el tanque de mezcla.',
    MX_MEZCLADORA: 'Motor de la mezcladora de paletas: homogeniza ambos concentrados.',
    V1_TRASVASE: 'Válvula de solenoide y desagüe: transfiere el jugo aprobado al tanque de producto.',
    H1_AVISO: 'Luz roja en torreta: señaliza serie de tres lotes de jugo terminada.',
    H2_EN_PROCESO: 'Luz verde en torreta: indica que un lote de jugo está en elaboración.',
    BZ_AVISO: 'Sirena acústica de aviso: alerta audible al completar los tres lotes.',
  },
  hints: [
    'Identifica el orden estricto de cada lote: primero concentrado rojo hasta el sensor bajo, luego concentrado amarillo hasta el alto, agitación para unificar color y vaciado solo al confirmar tono naranja.',
    'Estructura el control por etapas consecutivas donde cada fase se activa únicamente cuando la anterior cumplió su condición y se desactiva al avanzar.',
    'Verifica que la cuenta de lotes incremente solo al concluir el trasvase, que al llegar a tres bloquee nuevos arranques y que el rearme limpie la serie.',
  ],
  trouble: [
    'El concentrado amarillo entra desde el inicio: revisa que la segunda bomba espere la confirmación del sensor de nivel bajo.',
    'El jugo se trasvasa sin mezclar o sin color naranja: verifica que la válvula de salida esté condicionada a la señal del detector óptico.',
    'No arranca un nuevo lote tras pulsar reiniciar: comprueba que el botón de rearme restablezca el acumulador del contador.',
  ],
  questions: [
    '¿Por qué en procesos de alimentos por lotes es crítico verificar la homogeneidad de color antes de liberar el producto al tanque final?',
    '¿Qué consecuencias operativas y de calidad ocurrirían si la bomba de concentrado amarillo arrancara con la válvula de descarga abierta?',
    '¿Por qué se requiere un botón independiente de rearme en lugar de reiniciar el contador automáticamente al terminar la serie?',
  ],
  startState: 'Tanques vacíos, bombas y mezcladora en reposo, contador en cero y avisos apagados.',
  endState: 'Tres lotes de jugo naranja en el tanque de producto, sistema en reposo y aviso de serie completa.',
  scene(S) {
    S.note('PLANTA PILOTO · Jugo de naranja por lotes', 40, 30, 600, 36);
    S.note('MANDOS DE OPERACIÓN', 40, 80, 480, 32);
    S.button('S1_INICIO', '%I0.0', 60, 130);
    S.nc('S2_PARO', '%I0.1', 170, 130);
    S.estop('S3_EMERGENCIA', '%I0.2', 280, 130);
    S.button('S4_RESET', '%I0.3', 400, 130);

    S.add('score_display', 'DISP_LOTES', 'C0', 60, 250);
    S.add('tower', 'H1_AVISO', '%Q0.4', 320, 250, { greenAddress: '%Q0.5' });
    S.sym('%Q0.5', 'H2_EN_PROCESO', 'Piloto verde: lote en producción');
    S.add('buzzer', 'BZ_AVISO', '%Q0.6', 420, 260);

    S.note('DOSIFICACIÓN Y MEZCLADO', 700, 40, 420, 32);
    const tkMezcla = S.add('tank', 'TK1_MEZCLA', '', 960, 260, {
      capacity: 100,
      level: 0,
      low: 30,
      high: 60,
      rate: 30,
      lowAddress: '%I0.4',
      highAddress: '%I0.5',
      reverseAddress: '%Q0.3',
    });
    S.sym('%I0.4', 'SL_BAJO', 'Sensor de nivel bajo en tanque de mezcla');
    S.sym('%I0.5', 'SL_ALTO', 'Sensor de nivel alto en tanque de mezcla');

    const mx = S.add('mixer', 'MX_MEZCLADORA', '%Q0.2', 0, 0, { mixTime: 1.5 });
    S.dock(tkMezcla, 'top', mx, 'mount');

    const elbow = S.add('pipe_elbow', 'CODO_AMARILLO', '', 0, 0);
    S.dock(tkMezcla, 'in_top', elbow, 'out');
    const pumpAmarillo = S.add('pump', 'B2_AMARILLO', '%Q0.1', 0, 0, { rate: 20 });
    S.dock(elbow, 'in', pumpAmarillo, 'out');
    const srcAmarillo = S.add('water_source', 'SRC_AMARILLO', '', 0, 0, { fluid: 'yellow' });
    S.dock(pumpAmarillo, 'in', srcAmarillo, 'out');

    const pumpRojo = S.add('pump', 'B1_ROJO', '%Q0.0', 0, 0, { rate: 20 });
    S.dock(tkMezcla, 'in', pumpRojo, 'out');
    const srcRojo = S.add('water_source', 'SRC_ROJO', '', 0, 0, { fluid: 'red' });
    S.dock(pumpRojo, 'in', srcRojo, 'out');

    const sensor = S.add('liquid_sensor', 'SQ_NARANJA', '%I0.6', 0, 0, { detectColor: '#e8841b' });
    S.dock(tkMezcla, 'wallR', sensor, 'mount');

    S.note('TANQUE DE PRODUCTO TERMINADO', 1290, 250, 300, 32);
    const valve = S.add('valve', 'V1_TRASVASE', '%Q0.3', 0, 0);
    S.dock(tkMezcla, 'out', valve, 'in');

    const tkProducto = S.add('tank', 'TK2_PRODUCTO', '', 0, 0, { capacity: 300, level: 0 });
    S.dock(valve, 'out', tkProducto, 'in');
  },
  reference(L) {
    const mRojo = L.m(), mAmarillo = L.m(), mMezcla = L.m(), mTrasvase = L.m();

    // Arranque del lote si el sistema está listo y no se ha alcanzado el límite de serie.
    L.set(mRojo, ['@S2_PARO', '@S3_EMERGENCIA', '!C0', '!@SL_BAJO', '!'+mRojo, '!'+mAmarillo, '!'+mMezcla, '!'+mTrasvase, '@S1_INICIO']);

    // Paso de concentrado rojo a amarillo al alcanzar el nivel bajo.
    L.set(mAmarillo, [mRojo, '@SL_BAJO']);
    L.reset(mRojo, [mRojo, '@SL_BAJO'], ['!@S2_PARO'], ['!@S3_EMERGENCIA']);

    // Paso de concentrado amarillo a mezclado al completar el nivel alto.
    L.set(mMezcla, [mAmarillo, '@SL_ALTO']);
    L.reset(mAmarillo, [mAmarillo, '@SL_ALTO'], ['!@S2_PARO'], ['!@S3_EMERGENCIA']);

    // Temporizador de mezclado de ingredientes.
    L.ton('T1.0', [[mMezcla]], 2500);

    // Paso a trasvase: tiempo de mezcla concluido y confirmación óptica de color naranja.
    L.set(mTrasvase, [mMezcla, 'T1.0', '@SQ_NARANJA']);
    L.reset(mMezcla, [mMezcla, 'T1.0', '@SQ_NARANJA'], ['!@S2_PARO'], ['!@S3_EMERGENCIA']);

    // Temporizador de vaciado total hacia el tanque de producto.
    L.ton('T1.1', [[mTrasvase]], 2500);

    // Registro de lote completado en contador de serie.
    L.ctu('C0', [[mTrasvase, 'T1.1']], 3, '@S4_RESET');
    L.reset(mTrasvase, [mTrasvase, 'T1.1'], ['!@S2_PARO'], ['!@S3_EMERGENCIA']);

    // Mando de actuadores de potencia.
    L.coil('@B1_ROJO', ['@S2_PARO', '@S3_EMERGENCIA', mRojo]);
    L.coil('@B2_AMARILLO', ['@S2_PARO', '@S3_EMERGENCIA', mAmarillo]);
    L.coil('@MX_MEZCLADORA', ['@S2_PARO', '@S3_EMERGENCIA', mMezcla]);
    L.coil('@V1_TRASVASE', ['@S2_PARO', '@S3_EMERGENCIA', mTrasvase]);

    // Señalización de estado y avisos.
    L.coil('@H1_AVISO', ['C0']);
    L.coil('@BZ_AVISO', ['C0']);
    L.coil('@H2_EN_PROCESO', ['@S2_PARO', '@S3_EMERGENCIA', mRojo], ['@S2_PARO', '@S3_EMERGENCIA', mAmarillo], ['@S2_PARO', '@S3_EMERGENCIA', mMezcla], ['@S2_PARO', '@S3_EMERGENCIA', mTrasvase]);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a poner a prueba la planta de jugo de naranja por lotes. Atiende cada orden de operador.',
    ready: 'Cuando la estación esté lista, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      { id: 'arranque-lote-1', title: 'Arranque del primer lote', say: 'Aprieta el botón verde INICIO para arrancar la receta del primer lote.', act: { press: 'S1_INICIO' }, expect: { sig: 'B1_ROJO', is: true }, within: 2, ok: '¡Arrancó la bomba de concentrado rojo! Entrando la primera dosis.', fail: 'Apreté INICIO y la bomba roja no encendió. Revisa el arranque.', note: 'Un toque en INICIO debe iniciar la dosificación del concentrado rojo en el tanque de mezcla.', avoid: 'No debe arrancar el amarillo ni la mezcladora antes de tiempo.' },
      { id: 'segunda-dosis', title: 'Cambio a concentrado amarillo', say: 'No toques nada. Al llegar al nivel bajo debe entrar el concentrado amarillo.', act: { wait: 2 }, expect: { all: [{ sig: 'B1_ROJO', is: false }, { sig: 'B2_AMARILLO', is: true }] }, within: 2, ok: '¡Cortó el rojo y entró el amarillo! La proporción va exacta.', fail: 'No cambió al concentrado amarillo al llegar al nivel bajo.', note: 'El sensor de nivel bajo apaga la bomba roja y da paso a la bomba amarilla.', avoid: 'Las dos bombas no deben meter producto a la vez.' },
      { id: 'agitacion-calidad', title: 'Mezclado y confirmación de color', say: 'Observa el tanque: al llenarse debe arrancar la mezcladora y pintar naranja.', act: { wait: 2.2 }, expect: { all: [{ sig: 'B2_AMARILLO', is: false }, { sig: 'MX_MEZCLADORA', is: true }, { sig: 'SQ_NARANJA', is: true }] }, within: 3, ok: '¡Batido parejo y el sensor confirmó color naranja! Calidad pura.', fail: 'No agitó o el sensor óptico no detectó el color naranja adecuado.', note: 'La mezcladora homogeneiza ambos líquidos hasta que el sensor detecta el tono naranja.', avoid: 'No debe abrir el desagüe antes de terminar el batido y verificar color.' },
      { id: 'trasvase-lote-1', title: 'Trasvase al tanque de producto', say: 'Espera tres segundos a que el lote aprobado pase al tanque de producto.', act: { wait: 3.5 }, expect: { all: [{ sig: 'MX_MEZCLADORA', is: false }, { obj: 'TK2_PRODUCTO', key: 'pct', op: '>=', value: 18 }] }, within: 3, ok: '¡Primer lote en el tanque de producto! Limpio y sin derrames.', fail: 'No se completó el trasvase al tanque de producto.', note: 'El lote aprobado se vacía completamente en el tanque de producto terminado.', avoid: 'No debe dejar la válvula abierta con el tanque vacío.' },
      { id: 'segundo-lote', title: 'Segundo lote automático', say: 'Aprieta INICIO para elaborar el segundo lote completo.', act: { press: 'S1_INICIO' }, expect: { sig: 'B1_ROJO', is: true }, within: 2, ok: 'Arrancó el segundo lote. Vamos por buen camino.', fail: 'No arrancó el segundo lote con INICIO.', note: 'Tras concluir un lote, el sistema queda listo para procesar el siguiente.', avoid: 'No debe arrancar si el tanque de mezcla aún tiene residuos.' },
      { id: 'espera-lote-2', title: 'Acumulación de producto', say: 'Espera ocho segundos mientras se prepara y trasvasa el segundo lote.', act: { wait: 9 }, expect: { all: [{ sig: 'V1_TRASVASE', is: false }, { obj: 'TK2_PRODUCTO', key: 'pct', op: '>=', value: 38 }] }, within: 4, ok: '¡Segundo lote en el tanque final! Ya llevamos dos tercios.', fail: 'El segundo lote no llegó al tanque de producto terminado.', note: 'El segundo lote se procesa íntegramente y se suma en el tanque de producto.', avoid: 'No debe haber derrames ni fallas de nivel.' },
      { id: 'tercer-lote-y-bloqueo', title: 'Tercer lote y aviso de serie', say: 'Aprieta INICIO para el tercer lote. Al terminar debe sonar la alarma.', act: { press: 'S1_INICIO' }, expect: { sig: 'B1_ROJO', is: true }, within: 2, ok: 'Procesando el último lote de la serie programada.', fail: 'No inició el tercer lote.', note: 'El tercer lote inicia su ciclo automático de dosificación y batido.', avoid: 'No debe dar aviso de serie completa antes de terminar el lote.' },
      { id: 'aviso-serie-completa', title: 'Alarma de tres lotes listos', say: 'Espera ocho segundos: al terminar el tercer lote deben activarse los avisos.', act: { wait: 9 }, expect: { all: [{ obj: 'TK2_PRODUCTO', key: 'pct', op: '>=', value: 58 }, { sig: 'H1_AVISO', is: true }, { sig: 'BZ_AVISO', is: true }] }, within: 4, ok: '¡Torreta y sirena encendidas! Serie de tres lotes completada con éxito.', fail: 'No se encendió el aviso al terminar el tercer lote.', note: 'Al acumular tres lotes buenos, la máquina activa la señalización y bloquea arranques.', avoid: 'No debe ignorar la cuenta de lotes ni permitir rebase de capacidad.' },
      { id: 'bloqueo-lotes', title: 'Intento de arranque bloqueado', say: 'Prueba de control: aprieta INICIO. Con la serie completa no debe arrancar.', act: { press: 'S1_INICIO' }, expect: { all: [{ sig: 'B1_ROJO', is: false }, { sig: 'B2_AMARILLO', is: false }, { sig: 'MX_MEZCLADORA', is: false }] }, within: 2, ok: 'Bloqueo perfecto. No arranca otro lote hasta que se reasigne la serie.', fail: '¡Arrancó un lote nuevo con la serie ya cumplida! Eso es sobreproducción.', note: 'El bloqueo de producción impide arrancar nuevos lotes hasta rearmar.', avoid: 'Nunca debe arrancar mientras la alarma de serie completa esté activa.' },
      { id: 'rearme-contador', title: 'Rearme de serie y alarma', say: 'Aprieta el botón azul REINICIAR para despejar la alarma y reiniciar la serie.', act: { press: 'S4_RESET' }, expect: { all: [{ sig: 'H1_AVISO', is: false }, { sig: 'BZ_AVISO', is: false }] }, within: 2, ok: 'Avisos apagados y planta despejada. Listo para otra orden de trabajo.', fail: 'Apreté REINICIAR y la alarma no se apagó.', note: 'El botón de rearme borra la alarma y restablece la cuenta de la serie.', avoid: 'No debe dejar la alarma pegada tras pulsar el rearme.' },
      { id: 'prueba-emergencia', title: 'Paro de emergencia en marcha', say: 'Arranque de prueba: pulsa INICIO y, en cuanto entre líquido, golpea la EMERGENCIA.', act: { all: [{ press: 'S1_INICIO' }, { press: 'S3_EMERGENCIA', after: 0.6 }] }, expect: { all: [{ sig: 'B1_ROJO', is: false }, { sig: 'B2_AMARILLO', is: false }, { sig: 'MX_MEZCLADORA', is: false }, { sig: 'V1_TRASVASE', is: false }] }, within: 2, ok: '¡Frenado en seco inmediato! La seguridad respondió como debe ser.', fail: '¡Apreté la emergencia y las bombas siguieron activas! Falla crítica.', note: 'La seta de emergencia desconecta inmediatamente todos los actuadores del proceso.', avoid: 'Ninguna bomba ni motor debe mantenerse encendido tras la emergencia.' },
      { id: 'desenclavamiento-emergencia', title: 'Retorno a reposo seguro', say: 'Gira la seta de emergencia para liberarla. La planta debe quedar en reposo.', act: { release: 'S3_EMERGENCIA' }, expect: { all: [{ sig: 'B1_ROJO', is: false }, { sig: 'B2_AMARILLO', is: false }, { sig: 'MX_MEZCLADORA', is: false }] }, within: 2, ok: 'Emergencia liberada y planta quieta sin arranques sorpresa. ¡Prueba superada!', fail: 'Al desenclavar la emergencia la planta arrancó sola sin orden de marcha.', note: 'Al rearmar la emergencia el sistema debe quedar en reposo esperando nueva orden.', avoid: 'No debe arrancar solo al liberar la seta de emergencia.' },
    ],
    rules: [
      {
        id: 'bombas-simultaneas',
        when: { all: [{ sig: 'B1_ROJO', is: true }, { sig: 'B2_AMARILLO', is: true }] },
        for: 0.4,
        say: '¡Las dos bombas metiendo concentrado al mismo tiempo! La receta pide partes iguales en orden.',
        severity: 'warn',
        mood: 'annoyed',
        target: 'B2_AMARILLO',
      },
      {
        id: 'trasvase-con-mezcla',
        when: { all: [{ sig: 'V1_TRASVASE', is: true }, { sig: 'MX_MEZCLADORA', is: true }] },
        for: 0.4,
        say: '¡Abrieron el trasvase con la mezcladora encendida! Primero se termina el batido y luego se vacía.',
        severity: 'danger',
        mood: 'rage',
        target: 'V1_TRASVASE',
      },
    ],
  },
  variants: {
    'sin-mezclar': {
      expectFail: true,
      program(L) {
        const mRojo = L.m(), mAmarillo = L.m(), mTrasvase = L.m();
        L.set(mRojo, ['@S2_PARO', '@S3_EMERGENCIA', '!C0', '!@SL_BAJO', '!'+mRojo, '!'+mAmarillo, '!'+mTrasvase, '@S1_INICIO']);
        L.set(mAmarillo, [mRojo, '@SL_BAJO']);
        L.reset(mRojo, [mRojo, '@SL_BAJO'], ['!@S2_PARO'], ['!@S3_EMERGENCIA']);
        L.set(mTrasvase, [mAmarillo, '@SL_ALTO']);
        L.reset(mAmarillo, [mAmarillo, '@SL_ALTO'], ['!@S2_PARO'], ['!@S3_EMERGENCIA']);
        L.ton('T1.1', [[mTrasvase]], 2500);
        L.ctu('C0', [[mTrasvase, 'T1.1']], 3, '@S4_RESET');
        L.reset(mTrasvase, [mTrasvase, 'T1.1'], ['!@S2_PARO'], ['!@S3_EMERGENCIA']);
        L.coil('@B1_ROJO', ['@S2_PARO', '@S3_EMERGENCIA', mRojo]);
        L.coil('@B2_AMARILLO', ['@S2_PARO', '@S3_EMERGENCIA', mAmarillo]);
        L.coil('@V1_TRASVASE', ['@S2_PARO', '@S3_EMERGENCIA', mTrasvase]);
        L.coil('@H1_AVISO', ['C0']);
        L.coil('@BZ_AVISO', ['C0']);
      },
    },
  },
};
