/* P16 · Mezcla de pintura verde con detector de color. Programa de referencia PRIVADO. */
module.exports = {
  id: 16,
  title: 'Mezcla de pintura verde con detector de color',
  level: 'Avanzado',
  time: 100,
  scenario: 'En una tienda de pinturas se prepara una cubeta de color verde mezclando partes iguales de azul y amarillo; sólo se entrega al cliente si el detector óptico confirma el color.',
  objective: 'Dosifica azul y amarillo a partes iguales, agita hasta obtener verde y descarga la pintura aprobada al depósito de producto.',
  goals: [
    'Al pulsar INICIO, la bomba azul llena el tanque de mezcla hasta el nivel medio.',
    'Al alcanzar el nivel medio, se detiene el azul y la bomba amarilla llena el tanque hasta el nivel alto.',
    'Con el tanque lleno, el agitador bate la mezcla durante al menos seis segundos continuos.',
    'Si el detector confirma color verde, se abre el desagüe al depósito de producto y enciende LISTO.',
    'Si la mezcla no es verde, suena la alarma de RECHAZO y el desagüe permanece cerrado.',
    'La seta de PARO detiene de inmediato todas las bombas, el agitador y la descarga.',
  ],
  concepts: ['Dosificación por nivel', 'Mezcla temporizada', 'Control de calidad', 'Enclavamiento de seguridad'],
  roles: {
    INICIO: 'Pulsador verde para iniciar el ciclo de dosificación y mezcla.',
    PARO: 'Seta de emergencia normalmente cerrada: detiene todo el proceso.',
    NIVEL_MEDIO: 'Sensor de nivel medio del tanque de mezcla al 50 %.',
    NIVEL_LLENO: 'Sensor de nivel alto del tanque de mezcla al 98 %.',
    DETECTOR: 'Detector óptico de color: se activa cuando el líquido es verde.',
    B_AZUL: 'Bomba centrífuga que dosifica la pintura azul.',
    B_AMARILLO: 'Bomba centrífuga que dosifica la pintura amarilla.',
    AGITADOR: 'Motor de la mezcladora de paletas del tanque.',
    DESAGUE: 'Descarga por gravedad del tanque de mezcla hacia producto.',
    LISTO: 'Piloto verde que indica lote terminado y pintura aceptada.',
    RECHAZO: 'Sirena acústica de alarma ante mezcla defectuosa.',
  },
  hints: [
    'Identifica las condiciones de transición entre etapas: el sensor de nivel medio marca el cambio de pintura azul a amarilla, y el de nivel alto marca el inicio del batido.',
    'Separa el proceso en fases consecutivas donde cada bomba tenga prohibido encender si la otra está activa o si el tanque ya superó su nivel correspondiente.',
    'Asegura que la orden de descarga dependa exclusivamente de que la mezcla haya concluido y el detector confirme el tono verde; en cualquier otro caso, bloquea la salida.',
  ],
  trouble: [
    'Las dos bombas arrancan al mismo tiempo: revisa qué señal debe autorizar a la segunda bomba sólo cuando la primera haya terminado.',
    'El agitador gira con el tanque a medias o vacío: comprueba qué sensor debe garantizar que el depósito esté lleno antes de batir.',
    'El desagüe se abre antes de tiempo o con pintura sin mezclar: valida que la descarga espere al temporizador y a la confirmación del detector.',
  ],
  questions: [
    '¿Por qué es indispensable bloquear el giro de las paletas del agitador cuando el tanque no tiene suficiente líquido?',
    '¿Qué riesgo de calidad existiría si la descarga dependiera únicamente del tiempo de mezcla sin comprobar el detector de color?',
  ],
  startState: 'Tanque de mezcla vacío, depósito de producto vacío, bombas y agitador en reposo.',
  endState: 'Tanque de mezcla vacío tras descargar, depósito de producto con pintura verde y planta en reposo.',
  scene(S) {
    S.note('TIENDA DE PINTURAS · Dosificación y mezcla verde', 60, 40, 680);
    S.button('INICIO', '%I0.0', 60, 120);
    S.estop('PARO', '%I0.1', 160, 120);
    S.lamp('LISTO', '%Q0.4', 275, 120, '#43a047');
    S.add('buzzer', 'RECHAZO', '%Q0.5', 360, 115);

    S.sym('%I0.2', 'NIVEL_MEDIO', 'Sensor de nivel medio del tanque de mezcla al 50 %');
    S.sym('%I0.3', 'NIVEL_LLENO', 'Sensor de nivel alto del tanque de mezcla al 98 %');
    S.sym('%Q0.3', 'DESAGUE', 'Válvula de desagüe del tanque de mezcla');

    const tkMezcla = S.add('tank', 'TK_MEZCLA', '', 820, 340, {
      capacity: 100,
      level: 0,
      rate: 20,
      low: 50,
      high: 98,
      lowAddress: '%I0.2',
      highAddress: '%I0.3',
      reverseAddress: '%Q0.3',
    });

    const bAzul = S.add('pump', 'B_AZUL', '%Q0.0', 0, 0, { rate: 16 });
    S.dock(tkMezcla, 'in', bAzul, 'out');
    const srcAzul = S.add('water_source', 'SRC_AZUL', '', 0, 0, { fluid: 'blue' });
    S.dock(bAzul, 'in', srcAzul, 'out');

    const codo = S.add('pipe_elbow', 'CODO', '', 0, 0);
    S.dock(tkMezcla, 'in_top', codo, 'out');
    const bAmarillo = S.add('pump', 'B_AMARILLO', '%Q0.1', 0, 0, { rate: 16 });
    S.dock(codo, 'in', bAmarillo, 'out');
    const srcAmarillo = S.add('water_source', 'SRC_AMARILLO', '', 0, 0, { fluid: 'yellow' });
    S.dock(bAmarillo, 'in', srcAmarillo, 'out');

    const agitador = S.add('mixer', 'AGITADOR', '%Q0.2', 0, 0, { mixTime: 4 });
    S.dock(tkMezcla, 'top', agitador, 'mount');

    const detector = S.add('liquid_sensor', 'DETECTOR', '%I0.4', 0, 0, { detectColor: '#2fa14b' });
    S.dock(tkMezcla, 'wallR', detector, 'mount');

    const tuberia = S.add('pipe', 'TUBERIA', '', 0, 0);
    S.dock(tkMezcla, 'out', tuberia, 'in');

    const tkProducto = S.add('tank', 'PRODUCTO', '', 0, 0, { capacity: 120, level: 0 });
    S.dock(tuberia, 'out', tkProducto, 'in');
  },
  reference(L) {
    // Memoria de marcha del ciclo general
    L.coil('%M8.0', ['@PARO', '@INICIO', '!%M8.6'], ['@PARO', '%M8.0', '!%M8.6']);
    // Etapa 1: Dosificación de azul hasta nivel medio
    L.coil('%M8.1', ['@PARO', '%M8.0', '@NIVEL_MEDIO'], ['@PARO', '%M8.0', '%M8.1']);
    L.coil('@B_AZUL', ['@PARO', '%M8.0', '!%M8.1', '!@NIVEL_MEDIO', '!@B_AMARILLO', '!@AGITADOR', '!@DESAGUE']);
    // Etapa 2: Dosificación de amarillo hasta nivel lleno
    L.coil('%M8.2', ['@PARO', '%M8.0', '%M8.1', '@NIVEL_LLENO'], ['@PARO', '%M8.0', '%M8.2']);
    L.coil('@B_AMARILLO', ['@PARO', '%M8.0', '%M8.1', '!%M8.2', '!@NIVEL_LLENO', '!@B_AZUL', '!@AGITADOR', '!@DESAGUE']);
    // Etapa 3: Agitación de seis segundos con tanque lleno
    L.ton('T1.0', [['@PARO', '%M8.0', '%M8.2', '!%M8.3']], 6000);
    L.coil('%M8.3', ['@PARO', '%M8.0', '%M8.2', 'T1.0'], ['@PARO', '%M8.0', '%M8.3']);
    L.coil('@AGITADOR', ['@PARO', '%M8.0', '%M8.2', '!T1.0', '!%M8.3', '!@B_AZUL', '!@B_AMARILLO', '!@DESAGUE']);
    // Etapa 4: Control de calidad con detector óptico verde
    L.coil('%M8.4', ['@PARO', '%M8.0', '%M8.3', '@DETECTOR'], ['@PARO', '%M8.0', '%M8.4']);
    L.coil('%M8.5', ['@PARO', '%M8.0', '%M8.3', '!@DETECTOR', '!%M8.4'], ['@PARO', '%M8.0', '%M8.5']);
    // Descarga temporizada al depósito de producto y señalización
    L.ton('T1.1', [['@PARO', '%M8.4']], 5500);
    L.coil('@DESAGUE', ['@PARO', '%M8.4', '!T1.1', '!@AGITADOR', '!@B_AZUL', '!@B_AMARILLO']);
    L.coil('@LISTO', ['@PARO', '%M8.4']);
    L.coil('@RECHAZO', ['@PARO', '%M8.5']);
    // Fin de ciclo y restablecimiento a reposo
    L.coil('%M8.6', ['@PARO', 'T1.1']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a preparar un lote de pintura verde y probar la calidad de la mezcla. Sigue mis indicaciones.',
    ready: 'Cuando la mezcladora esté lista, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      { id: 'arranque-azul', title: 'Dosificación de azul', say: 'Aprieta el botón verde INICIO para arrancar el lote de pintura.', act: { press: 'INICIO' }, expect: { all: [{ sig: 'B_AZUL', is: true }, { sig: 'B_AMARILLO', is: false }] }, within: 2, ok: '¡Arrancó la bomba azul! La amarilla se queda apagada como debe ser.', fail: 'Apreté INICIO y la bomba azul no encendió, o arrancó la amarilla.', note: 'El lote comienza bombeando únicamente pintura azul.', avoid: 'Las bombas nunca deben trabajar al mismo tiempo.' },
      { id: 'llenado-azul', title: 'Nivel medio de azul', say: 'No toques nada. Observa cómo sube el líquido azul hasta la mitad.', act: { none: true }, expect: { all: [{ sig: 'TK_MEZCLA.lowAddress', is: true }, { sig: 'B_AZUL', is: false }] }, within: 6, ok: '¡Llegó al nivel medio y la bomba azul cortó a tiempo!', fail: 'No cortó la bomba azul al llegar a la mitad o no subió el nivel.', note: 'Al alcanzar el 50 % de capacidad, la dosificación de azul concluye.', avoid: 'No debe seguir bombeando azul más allá de la mitad.' },
      { id: 'arranque-amarillo', title: 'Dosificación de amarillo', say: 'Mira el tanque: ahora debe entrar la pintura amarilla sola.', act: { none: true }, expect: { all: [{ sig: 'B_AMARILLO', is: true }, { sig: 'B_AZUL', is: false }] }, within: 2, ok: '¡Entró la bomba amarilla! Y la azul sigue bien apagada.', fail: 'La bomba amarilla no arrancó para completar la mezcla.', note: 'La segunda fase bombea amarillo para lograr partes iguales.', avoid: 'La bomba azul no debe reactivarse.' },
      { id: 'llenado-amarillo', title: 'Tanque lleno', say: 'Espera a que el tanque se llene por completo.', act: { none: true }, expect: { all: [{ sig: 'TK_MEZCLA.highAddress', is: true }, { sig: 'B_AMARILLO', is: false }] }, within: 6, ok: '¡Tanque lleno al 98 % y la bomba cortó! Ni una gota derramada.', fail: 'No cortó la bomba al llenarse o no alcanzó el nivel alto.', note: 'El sensor de nivel alto detiene la bomba amarilla antes de derramar.', avoid: 'No debe derramar líquido por el borde.' },
      { id: 'mezcla-agitador', title: 'Agitación obligatoria', say: 'Observa la mezcladora: debe batir las pinturas con el tanque lleno.', act: { wait: 2 }, expect: { all: [{ sig: 'AGITADOR', is: true }, { sig: 'B_AZUL', is: false }, { sig: 'B_AMARILLO', is: false }, { sig: 'TK_MEZCLA.reverseAddress', is: false }] }, within: 3, ok: '¡Las paletas están girando con ganas! Nada de vaciar todavía.', fail: 'El agitador no encendió o abriste el desagüe antes de tiempo.', note: 'El agitador homogeneiza los pigmentos con el tanque lleno.', avoid: 'No debe descargar sin haber completado el batido.' },
      { id: 'fin-mezcla-verde', title: 'Comprobación de verde', say: 'Espera a que termine el tiempo de batido y revisa el detector.', act: { none: true }, expect: { all: [{ sig: 'AGITADOR', is: false }, { sig: 'DETECTOR', is: true }] }, within: 6, ok: '¡Color verde perfecto confirmado por el sensor! Mezcla homogénea.', fail: 'El agitador no paró o el detector no reconoció el color verde.', note: 'El sensor óptico valida la calidad del tono verde obtenido.', avoid: 'No debe dar por buena una mezcla que no sea verde.' },
      { id: 'descarga-producto', title: 'Descarga a producto', say: 'Mira el desagüe: al ser verde debe vaciar al tanque de producto.', act: { none: true }, expect: { all: [{ sig: 'TK_MEZCLA.reverseAddress', is: true }, { sig: 'LISTO', is: true }, { sig: 'RECHAZO', is: false }] }, within: 2, ok: '¡Desagüe abierto y luz verde de LISTO encendida! Pintura aprobada.', fail: 'No abrió la descarga o no encendió la lámpara de listo.', note: 'La pintura aprobada se trasvasa al depósito de producto final.', avoid: 'No debe sonar la alarma de rechazo con un lote correcto.' },
      { id: 'vaciado-completo', title: 'Tanque vacío y cierre', say: 'Espera a que termine de vaciar la mezcla al depósito de producto.', act: { none: true }, expect: { all: [{ sig: 'TK_MEZCLA.reverseAddress', is: false }, { obj: 'TK_MEZCLA', key: 'pct', op: '<=', value: 2 }] }, within: 8, ok: '¡Tanque de mezcla vacío y desagüe cerrado! Todo en orden.', fail: 'El desagüe se quedó abierto con el tanque vacío o no bajó todo.', note: 'El desagüe se cierra automáticamente al completarse la descarga.', avoid: 'No dejar el desagüe abierto con el tanque vacío.' },
      { id: 'prueba-paro-seguridad', title: 'Prioridad de paro', say: 'Prueba difícil: aprieta la seta de PARO y, sin soltarla, pulsa INICIO.', act: { all: [{ hold: 'PARO', s: 3 }, { press: 'INICIO', after: 1 }] }, expect: { all: [{ sig: 'B_AZUL', is: false }, { sig: 'B_AMARILLO', is: false }, { sig: 'AGITADOR', is: false }, { sig: 'TK_MEZCLA.reverseAddress', is: false }] }, within: 3, ok: '¡Ni se movió! Con la seta de paro nadie arranca en este taller.', fail: '¡Arrancó con el PARO metido! Eso es una falla gravísima de seguridad.', note: 'El paro de emergencia anula cualquier intento de arranque.', avoid: 'Ningún actuador debe ponerse en marcha mientras el paro esté accionado.' },
      { id: 'reinicio-sano', title: 'Restablecimiento', say: 'Suelta la seta de PARO. La planta debe quedar lista y en reposo.', act: { release: 'PARO' }, expect: { all: [{ sig: 'B_AZUL', is: false }, { sig: 'B_AMARILLO', is: false }, { sig: 'AGITADOR', is: false }, { sig: 'TK_MEZCLA.reverseAddress', is: false }] }, within: 2, ok: 'Planta en reposo y sin arranques sorpresa. ¡Lote entregado con éxito!', fail: 'Al soltar el paro arrancó algo solo sin apretar inicio.', note: 'Al rearmar el paro de emergencia la máquina debe permanecer en reposo hasta una nueva orden.', avoid: 'No debe rearrancar ningún motor ni abrirse válvulas al desenclavar la seta.' },
    ],
    rules: [
      {
        id: 'sin-mezclar',
        when: {
          all: [
            { sig: 'TK_MEZCLA.reverseAddress', is: true },
            { obj: 'TK_MEZCLA', key: 'mix', op: '<', value: 0.9 },
          ],
        },
        say: '¡Estás abriendo el desagüe con la pintura sin mezclar! Va a salir a rayas.',
        severity: 'warn',
        mood: 'annoyed',
        target: 'TK_MEZCLA',
      },
    ],
  },
  variants: {
    'descarga-sin-mezclar': {
      expectShout: 'sin-mezclar',
      program(L) {
        L.coil('@B_AZUL', ['@PARO', '@INICIO', '!@NIVEL_MEDIO', '!@B_AMARILLO'], ['@PARO', '@B_AZUL', '!@NIVEL_MEDIO']);
        L.coil('@B_AMARILLO', ['@PARO', '@NIVEL_MEDIO', '!@NIVEL_LLENO', '!@B_AZUL'], ['@PARO', '@B_AMARILLO', '!@NIVEL_LLENO']);
        L.coil('@DESAGUE', ['@PARO', '@NIVEL_LLENO']);
      },
    },
  },
};
