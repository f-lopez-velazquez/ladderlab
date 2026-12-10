module.exports = {
  id: 9,
  title: 'Cisterna y tinaco con protección contra marcha en seco',
  level: 'Intermedio',
  time: 70,
  scenario: 'Una electrobomba eleva agua desde la cisterna del piso hacia el tinaco en la azotea. Si la cisterna se queda sin agua, la bomba debe parar de inmediato para no quemarse por marcha en seco.',
  objective: 'Controla el llenado automático del tinaco por histéresis y protege la bomba bloqueando el encendido si la cisterna no tiene nivel suficiente.',
  goals: [
    'En AUTOMÁTICO, la bomba arranca con TINACO_BAJO = 0 y para con TINACO_ALTO = 1; entre ambos niveles conserva la demanda de llenado.',
    'El piloto BOMBEANDO se mantiene encendido mientras la bomba esté en marcha transfiriendo agua hacia la azotea.',
    'Si la cisterna llega a su nivel mínimo, la bomba se detiene de inmediato aunque el tinaco demande agua y se enciende SIN_AGUA.',
    'Al habilitar REPOSICIÓN entra agua de la red pública a la cisterna; al superar el nivel mínimo la alarma apaga y el bombeo puede operar.',
    'El tinaco nunca rebasa su capacidad ni derrama agua, y la bomba jamás trabaja en seco sin líquido en la cisterna.',
  ],
  concepts: ['Control de nivel con histéresis', 'Protección contra marcha en seco', 'Enclavamiento por seguridad hidráulica'],
  roles: {
    SW_AUTOMATICO: 'Selector de dos posiciones para activar o desactivar el control automático de bombeo.',
    SW_REPOSICION: 'Interruptor mantenido para habilitar la válvula de reposición de agua de la red pública.',
    SW_CONSUMO: 'Selector de prueba para simular el consumo de agua y vaciado en el tinaco.',
    CISTERNA_MIN: 'Sensor mojado de reserva: vale 1 si el agua cubre el mínimo y permite bombear; vale 0 por debajo y obliga a parar.',
    TINACO_BAJO: 'Sensor mojado de nivel bajo del tinaco: vale 1 al estar cubierto y 0 cuando el agua baja de esa altura. La demanda de llenado empieza cuando vale 0.',
    TINACO_ALTO: 'Sensor de nivel alto del tinaco que detiene la bomba al completarse el llenado.',
    BOMBA: 'Contactor de potencia de la electrobomba de agua hacia el tinaco.',
    H1_BOMBEANDO: 'Piloto verde que señaliza que la bomba de agua está en funcionamiento.',
    H1_SIN_AGUA: 'Piloto rojo que advierte que la cisterna no tiene el nivel mínimo de agua requerido.',
    V1_RED: 'Electroválvula conectada a la red pública para reponer agua en la cisterna.',
    VALVULA_CONSUMO: 'Válvula de vaciado que descarga agua del tinaco simulando consumo doméstico.',
  },
  hints: [
    'Los sensores indican agua presente: TINACO_BAJO = 0 significa pedir llenado; TINACO_ALTO = 1 significa detenerse; CISTERNA_MIN = 0 significa falta de reserva. Consulta sus valores 0/1 en la planta.',
    'La falta de agua en la cisterna es una condición de seguridad crítica que debe mandar sobre la demanda del tinaco.',
    'Comprueba que al recuperar el nivel seguro en la cisterna el sistema reanude el llenado sin maniobras manuales extra.',
  ],
  trouble: [
    'La bomba no arranca con el tinaco vacío: verifica si el selector automático está activo y la cisterna tiene agua suficiente.',
    'La bomba no se detiene al llenarse el tinaco: revisa que el sensor de nivel alto corte la memoria de llenado.',
    'La bomba sigue encendida con la cisterna vacía: comprueba que el sensor de nivel mínimo condicione la marcha de la bomba.',
  ],
  questions: [
    '¿Por qué se emplea un control con dos niveles (bajo y alto) en lugar de un único sensor para mandar la bomba?',
    '¿Qué daños sufre una bomba centrífuga cuando opera sin líquido que lubrique y enfríe sus componentes internos?',
    '¿Por qué la protección por bajo nivel en cisterna debe tener prioridad sobre la demanda de agua del tinaco?',
  ],
  startState: 'Cisterna con reserva normal, tinaco en nivel bajo y bomba en reposo.',
  endState: 'Tinaco lleno al nivel alto, cisterna con reserva adecuada y bomba en reposo.',

  scene(S) {
    // Escenario hidráulico: cisterna en piso, tinaco en azotea y panel de mando
    S.note('INSTALACIÓN HIDRÁULICA · Cisterna y tinaco con bombeo automático', 60, 40, 780);
    S.switch('SW_AUTOMATICO', '%I0.0', 100, 140);
    S.switch('SW_REPOSICION', '%I0.1', 220, 140);
    S.switch('SW_CONSUMO', '%I0.2', 340, 140);
    S.lamp('H1_BOMBEANDO', '%Q0.1', 100, 290, '#43a047');
    S.lamp('H1_SIN_AGUA', '%Q0.2', 220, 290, '#e53935');

    const cisterna = S.add('tank', 'CISTERNA', '', 440, 380, {
      capacity: 200,
      level: 70,
      low: 15,
      lowAddress: '%I0.3',
      overflow: false,
    });
    S.sym('%I0.3', 'CISTERNA_MIN', 'Nivel mínimo de agua en cisterna');

    const bomba = S.add('pump', 'BOMBA', '%Q0.0', 0, 0, { rate: 12 });
    S.dock(cisterna, 'out', bomba, 'in');

    const tinaco = S.add('tank', 'TINACO', '', 880, 160, {
      capacity: 100,
      level: 10,
      low: 20,
      high: 85,
      lowAddress: '%I0.4',
      highAddress: '%I0.5',
      reverseAddress: '%Q0.4',
      rate: 18,
      overflow: true,
    });
    S.sym('%I0.4', 'TINACO_BAJO', 'Nivel bajo en tinaco');
    S.sym('%I0.5', 'TINACO_ALTO', 'Nivel alto en tinaco');
    S.sym('%Q0.4', 'VALVULA_CONSUMO', 'Descarga de consumo del tinaco');
    bomba.targetId = tinaco.id;

    const val = S.add('valve', 'V1_RED', '%Q0.3', 0, 0);
    S.dock(cisterna, 'in', val, 'out');

    const src = S.add('water_source', 'RED_PUBLICA', '', 0, 0, { rate: 22 });
    S.dock(val, 'in', src, 'out');
  },

  reference(L) {
    // Memoria de demanda de llenado con histéresis entre nivel bajo y nivel alto
    const mDemanda = L.m();
    L.coil(mDemanda, ['@SW_AUTOMATICO', '!@TINACO_ALTO', '!@TINACO_BAJO'], ['@SW_AUTOMATICO', '!@TINACO_ALTO', mDemanda]);

    // Bomba activa sólo con demanda de tinaco y protección de nivel mínimo en cisterna
    L.coil('@BOMBA', ['@SW_AUTOMATICO', mDemanda, '@CISTERNA_MIN']);

    // Señalización de bomba en marcha y alarma de falta de agua
    L.coil('@H1_BOMBEANDO', ['@BOMBA']);
    L.coil('@H1_SIN_AGUA', ['!@CISTERNA_MIN']);

    // Válvulas de reposición de red y de consumo doméstico
    L.coil('@V1_RED', ['@SW_REPOSICION']);
    L.coil('@VALVULA_CONSUMO', ['@SW_CONSUMO']);
  },

  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar el sistema de bombeo de la cisterna al tinaco con su protección. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la instalación esté lista en el tablero, pulsa SIMULAR y comenzamos las pruebas.',
    steps: [
      {
        id: 'arranque-automatico',
        title: 'Modo automático',
        say: 'Gira el selector AUTOMÁTICO a la derecha para poner la planta en servicio.',
        act: { toggle: 'SW_AUTOMATICO' },
        expect: { all: [{ sig: 'BOMBA', is: true }, { sig: 'H1_BOMBEANDO', is: true }] },
        within: 2,
        ok: '¡Arrancó la bomba y encendió su piloto verde de bombeo!',
        fail: 'Activé AUTOMÁTICO con el tinaco vacío y la bomba no arrancó.',
        note: 'Con el tinaco bajo de nivel y agua en la cisterna, el modo automático debe iniciar el bombeo de inmediato.',
        avoid: 'No debe quedarse apagada si el tinaco necesita agua.',
        look: 'BOMBA',
      },
      {
        id: 'bombeando-tinaco',
        title: 'Llenado continuo',
        say: 'No toques nada cuatro segundos: observa cómo sube el agua al tinaco.',
        act: { wait: 4 },
        expect: { all: [{ sig: 'BOMBA', is: true }, { sig: 'H1_BOMBEANDO', is: true }] },
        within: 1.5,
        ok: 'El agua sube parejito hacia la azotea sin detenerse.',
        fail: 'La bomba se apagó antes de tiempo sin que el tinaco esté lleno.',
        note: 'La bomba debe sostener la marcha continua mientras el nivel no alcance el sensor superior.',
        avoid: 'No debe apagarse al superar el sensor de nivel bajo.',
        look: 'TINACO',
      },
      {
        id: 'corte-nivel-alto',
        title: 'Paro por tinaco lleno',
        say: 'Espera a que el agua llegue arriba: la bomba debe cortar sola.',
        act: { none: true },
        expect: { all: [{ sig: 'BOMBA', is: false }, { sig: 'H1_BOMBEANDO', is: false }, { sig: 'TINACO.highAddress', is: true }] },
        within: 5,
        ok: '¡Llegó al nivel alto y la bomba apagó al instante sin tirar ni una gota!',
        fail: 'El tinaco se llenó y la bomba no quiso cortar. ¡Cuidado con el derrame!',
        note: 'El sensor de nivel alto debe interrumpir la retención de marcha para evitar cualquier desborde.',
        avoid: 'No debe seguir bombeando cuando el tinaco ya está lleno.',
        look: 'TINACO',
      },
      {
        id: 'iniciar-consumo',
        title: 'Uso de agua en la casa',
        say: 'Gira el selector CONSUMO para simular que abren las llaves de la casa.',
        act: { toggle: 'SW_CONSUMO' },
        expect: { sig: 'TINACO.reverseAddress', is: true },
        within: 2,
        ok: '¡Abrió el consumo! El agua del tinaco empieza a bajar.',
        fail: 'Activé el consumo y el tinaco no empezó a vaciarse.',
        note: 'La válvula de descarga desaloja líquido para simular el consumo doméstico del edificio.',
        avoid: 'No debe quedarse estancado el tinaco con el consumo abierto.',
        look: 'TINACO',
      },
      {
        id: 'vaciado-a-nivel-bajo',
        title: 'Descenso al nivel bajo',
        say: 'Espera cinco segundos a que el tinaco baje del nivel bajo y vuelva a pedir agua.',
        act: { wait: 5 },
        expect: { all: [{ sig: 'BOMBA', is: true }, { sig: 'TINACO.lowAddress', is: false }] },
        within: 2,
        ok: 'El tinaco bajó del nivel mínimo y la bomba volvió a arrancar solita.',
        fail: 'El tinaco se vació por debajo del nivel bajo y la bomba no reaccionó.',
        note: 'Al cruzar hacia abajo el sensor inferior, el sistema debe solicitar un nuevo ciclo de llenado.',
        avoid: 'No debe ignorar la falta de agua en el tinaco.',
        look: 'BOMBA',
      },
      {
        id: 'cerrar-consumo',
        title: 'Cierre de llaves',
        say: 'Regresa el selector CONSUMO a cero para cerrar las llaves de la casa.',
        act: { toggleOff: 'SW_CONSUMO' },
        expect: { sig: 'TINACO.reverseAddress', is: false },
        within: 2,
        ok: 'Consumo cerrado. Ahora la cisterna entrega toda su agua a la bomba.',
        fail: 'No regresó el selector de consumo a reposo.',
        note: 'Cerrar el consumo permite evaluar el agotamiento de la cisterna sin fugas adicionales.',
        avoid: 'No debe dejarse abierto el consumo durante la prueba de nivel crítico.',
        look: 'CISTERNA',
      },
      {
        id: 'corte-marcha-en-seco',
        title: 'Protección por cisterna vacía',
        say: 'Mira la cisterna: al llegar a su nivel mínimo la bomba debe parar y avisar.',
        act: { none: true },
        expect: { all: [{ sig: 'BOMBA', is: false }, { sig: 'H1_BOMBEANDO', is: false }, { sig: 'H1_SIN_AGUA', is: true }, { sig: 'CISTERNA.lowAddress', is: false }] },
        within: 7,
        ok: '¡Frenó la bomba y encendió el foco rojo SIN AGUA! ¡La bomba se salvó!',
        fail: 'La cisterna bajó del mínimo y la bomba siguió trabajando. ¡Se va a quemar!',
        note: 'El sensor de nivel mínimo de la cisterna debe mandar sobre el tinaco para proteger la bomba.',
        avoid: 'La bomba jamás debe operar si la cisterna no tiene nivel de seguridad.',
        look: 'H1_SIN_AGUA',
      },
      {
        id: 'espera-bloqueo',
        title: 'Bloqueo firme',
        say: 'Espera dos segundos sin tocar nada: la bomba debe seguir bloqueada.',
        act: { wait: 2 },
        expect: { all: [{ sig: 'BOMBA', is: false }, { sig: 'H1_SIN_AGUA', is: true }] },
        within: 1.5,
        ok: 'Bomba quieta y alarma roja encendida. Protección impecable.',
        fail: 'La bomba intentó arrancar otra vez sin agua en la cisterna.',
        note: 'Mientras la cisterna permanezca en nivel crítico, ningún requerimiento debe encender la bomba.',
        avoid: 'No debe intentar rearrancar mientras falte agua.',
        look: 'BOMBA',
      },
      {
        id: 'abrir-reposicion',
        title: 'Entrada de agua de red',
        say: 'Gira el selector REPOSICIÓN para abrir la acometida de la red pública.',
        act: { toggle: 'SW_REPOSICION' },
        expect: { sig: 'V1_RED', is: true },
        within: 2,
        ok: '¡Entra agua de la calle con buena presión hacia la cisterna!',
        fail: 'Activé REPOSICIÓN y no abrió la válvula de entrada de agua.',
        note: 'La válvula de acometida debe abrir para recuperar la reserva de agua en la cisterna.',
        avoid: 'No debe quedar cerrada la acometida al pedir reposición.',
        look: 'V1_RED',
      },
      {
        id: 'recuperacion-cisterna',
        title: 'Reanudación tras llenado',
        say: 'Espera a que suba el nivel: la alarma debe apagar y la bomba reanudar sola.',
        act: { none: true },
        expect: { all: [{ sig: 'H1_SIN_AGUA', is: false }, { sig: 'BOMBA', is: true }, { sig: 'CISTERNA.lowAddress', is: true }] },
        within: 4,
        ok: '¡Se apagó la alarma roja y la bomba arrancó solita a terminar la tarea!',
        fail: 'Subió el nivel de la cisterna pero la bomba no continuó o no apagó la alarma.',
        note: 'Al recuperar el nivel seguro, la alarma se retira y el ciclo pendiente se reanuda.',
        avoid: 'No debe requerir intervención manual para retomar el llenado automático.',
        look: 'BOMBA',
      },
      {
        id: 'tinaco-completo',
        title: 'Tinaco lleno',
        say: 'Espera a que el tinaco termine de llenarse hasta arriba.',
        act: { none: true },
        expect: { all: [{ sig: 'BOMBA', is: false }, { sig: 'H1_BOMBEANDO', is: false }, { sig: 'TINACO.highAddress', is: true }] },
        within: 10,
        ok: '¡Tinaco lleno al tope de servicio y bomba en descanso seguro!',
        fail: 'El tinaco llegó arriba y la bomba no se apagó.',
        note: 'El sistema completa el llenado del tinaco y vuelve a su estado de espera.',
        avoid: 'No debe derramar líquido por la parte superior.',
        look: 'TINACO',
      },
      {
        id: 'cerrar-reposicion',
        title: 'Cerrar acometida',
        say: 'Regresa el selector REPOSICIÓN a cero para cerrar la entrada de la calle.',
        act: { toggleOff: 'SW_REPOSICION' },
        expect: { sig: 'V1_RED', is: false },
        within: 2,
        ok: 'Acometida cerrada. La cisterna quedó con buena reserva.',
        fail: 'No cerró la válvula de reposición de la red.',
        note: 'La acometida se cierra una vez restablecido el volumen de operación.',
        avoid: 'No debe quedar la válvula de red abierta indefinidamente.',
        look: 'V1_RED',
      },
      {
        id: 'reposo-final',
        title: 'Paro final de servicio',
        say: 'Gira el selector AUTOMÁTICO a cero para dejar la planta en reposo.',
        act: { toggleOff: 'SW_AUTOMATICO' },
        expect: { all: [{ sig: 'BOMBA', is: false }, { sig: 'H1_BOMBEANDO', is: false }, { sig: 'H1_SIN_AGUA', is: false }] },
        within: 2,
        ok: 'Planta apagada en calma, tinaco lleno y cisterna protegida. ¡Excelente trabajo!',
        fail: 'Quedó algún equipo o señal encendida al terminar la jornada.',
        note: 'La instalación concluye con los selectores en reposo y los actuadores apagados.',
        avoid: 'No deben quedar bombas ni válvulas activas al concluir.',
        look: 'SW_AUTOMATICO',
      },
    ],
    rules: [
      {
        id: 'reposicion-desperdicio',
        when: {
          all: [
            { sig: 'V1_RED', is: true },
            { obj: 'CISTERNA', key: 'pct', op: '>=', value: 98 },
          ],
        },
        for: 2.0,
        say: '¡La cisterna ya está al tope y dejaste la llave de la calle abierta! ¡Eso es desperdicio de agua!',
        severity: 'waste',
        mood: 'annoyed',
        target: 'CISTERNA',
      },
    ],
  },

  variants: {
    // Sin protección por nivel mínimo en cisterna: la bomba sigue en vacío y el Supervisor grita 'pump-dry'
    'sin-proteccion-cisterna': {
      expectShout: 'pump-dry',
      program(L) {
        const mDemanda = L.m();
        L.coil(mDemanda, ['@SW_AUTOMATICO', '!@TINACO_ALTO', '!@TINACO_BAJO'], ['@SW_AUTOMATICO', '!@TINACO_ALTO', mDemanda]);
        L.coil('@BOMBA', ['@SW_AUTOMATICO', mDemanda]);
        L.coil('@H1_BOMBEANDO', ['@BOMBA']);
        L.coil('@H1_SIN_AGUA', ['!@CISTERNA_MIN']);
        L.coil('@V1_RED', ['@SW_REPOSICION']);
        L.coil('@VALVULA_CONSUMO', ['@SW_CONSUMO']);
      },
    },

    // Sin corte de nivel alto en tinaco: la bomba no detiene el llenado y derrama agua
    'sin-corte-tinaco-lleno': {
      expectShout: 'spill',
      program(L) {
        const mDemanda = L.m();
        L.coil(mDemanda, ['@SW_AUTOMATICO', '!@TINACO_BAJO'], ['@SW_AUTOMATICO', mDemanda]);
        L.coil('@BOMBA', ['@SW_AUTOMATICO', mDemanda, '@CISTERNA_MIN']);
        L.coil('@H1_BOMBEANDO', ['@BOMBA']);
        L.coil('@H1_SIN_AGUA', ['!@CISTERNA_MIN']);
        L.coil('@V1_RED', ['@SW_REPOSICION']);
        L.coil('@VALVULA_CONSUMO', ['@SW_CONSUMO']);
      },
    },
  },
};
