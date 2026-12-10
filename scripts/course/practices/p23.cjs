/* P23 · Elevador con puertas por mando y seguridad. Programa de referencia PRIVADO. */
module.exports = {
  id: 23,
  title: 'Elevador con puertas por mando y seguridad',
  level: 'Experto',
  time: 120,
  scenario: 'En un edificio corporativo, el elevador debe abrir y cerrar su puerta con seguridad estricta: nunca viajar con la puerta abierta, nunca abrir en marcha y detenerse ante emergencias.',
  objective: 'Controla el elevador con apertura y cierre seguro de puertas, aviso acústico, atención de llamadas en cola y paro de emergencia.',
  goals: [
    'Cierra la puerta antes de arrancar y no se mueve si la puerta está abierta.',
    'No abre la puerta en movimiento ni fuera de nivel de piso.',
    'Mantiene la puerta abierta 4 segundos en planta y avisa con zumbador un segundo antes de cerrar.',
    'Atiende llamadas pendientes en cola al terminar el viaje en curso.',
    'Detiene cabina y movimiento al instante ante el paro de emergencia.',
  ],
  concepts: ['Enclavamiento de seguridad', 'Máquina de estados', 'Temporización de aviso', 'Gestión de colas'],
  roles: {
    PARO_EMERG: 'Seta de emergencia normalmente cerrada: detiene todo el elevador.',
    EN_MOVIMIENTO: 'Piloto luminoso: indica que la cabina del elevador está en marcha.',
    BUZZER: 'Sirena acústica de aviso: suena un segundo antes de cerrar puertas.',
    SUBIR: 'Salida del motor para desplazar la cabina hacia pisos superiores.',
    BAJAR: 'Salida del motor para desplazar la cabina hacia pisos inferiores.',
    ABRIR_PUERTA: 'Mando del motor de puerta para abrir la hoja corrediza de cabina.',
    CERRAR_PUERTA: 'Mando del motor de puerta para cerrar la hoja corrediza de cabina.',
    PUERTA_ABIERTA: 'Sensor fin de carrera: detecta la puerta completamente abierta.',
    PUERTA_CERRADA: 'Sensor fin de carrera: detecta la puerta completamente cerrada.',
    PISO_0: 'Sensor de nivel de planta baja: confirma cabina nivelada en piso 0.',
    PISO_1: 'Sensor de nivel de primer piso: confirma cabina nivelada en piso 1.',
    PISO_2: 'Sensor de nivel de segundo piso: confirma cabina nivelada en piso 2.',
    LLAMADA_EXT_0: 'Botonera de pasillo en planta baja para solicitar el elevador.',
    LLAMADA_EXT_1: 'Botonera de pasillo en primer piso para solicitar el elevador.',
    LLAMADA_EXT_2: 'Botonera de pasillo en segundo piso para solicitar el elevador.',
    LLAMADA_CAB_0: 'Botonera interior de cabina para seleccionar viajar a planta baja.',
    LLAMADA_CAB_1: 'Botonera interior de cabina para seleccionar viajar al primer piso.',
    LLAMADA_CAB_2: 'Botonera interior de cabina para seleccionar viajar al segundo piso.',
  },
  hints: [
    'Separa las condiciones que permiten mover la cabina de las que permiten maniobrar la puerta: la puerta solo abre nivelada y quieta, y la cabina solo viaja con puerta cerrada.',
    'Organiza el ciclo de parada en tres fases consecutivas: llegada con apertura, espera de cortesía con aviso acústico previo al cierre, y cierre completo antes de aceptar el siguiente viaje.',
    'Comprueba que el paro de emergencia corte tanto las salidas de tracción como la orden de apertura, manteniendo la cabina frenada de inmediato donde se encuentre.',
  ],
  trouble: [
    'El elevador se mueve pero el supervisor grita puerta abierta: revisa que la salida de movimiento no active mientras el sensor de puerta cerrada no esté en uno.',
    'La puerta intenta abrir mientras la cabina frena: comprueba que la orden de abrir espere a que la marcha esté totalmente apagada.',
    'El zumbador suena al mismo tiempo que la puerta cierra: asegúrate de que el aviso termine antes de encender el motor de cierre.',
  ],
  questions: [
    '¿Por qué las normas de transporte vertical exigen un enclavamiento físico y lógico entre el freno de cabina y el cerrojo de puerta?',
    '¿Qué consecuencias operativas tendría en un edificio que el elevador borrara las llamadas en cola al detenerse en un piso intermedio?',
  ],
  scene(S) {
    S.note('ELEVADOR DE PASAJEROS · Control de cabina y puertas', 60, 40, 700);
    S.estop('PARO_EMERG', '%I1.3', 120, 260);
    S.lamp('EN_MOVIMIENTO', '%Q0.4', 260, 260, '#f59e0b');
    S.add('buzzer', 'BUZZER', '%Q0.5', 260, 390);

    S.add('elevator', 'E1', '%Q0.0', 480, 160, {
      travel: 5,
      manualDoor: true,
      reverseAddress: '%Q0.1',
      doorOpenAddress: '%Q0.2',
      doorCloseAddress: '%Q0.3',
      doorAddress: '%I0.0',
      doorClosedAddress: '%I0.1',
      lowAddress: '%I0.2',
      middleAddress: '%I0.3',
      highAddress: '%I0.4',
      call0Address: '%I0.5',
      call1Address: '%I0.6',
      call2Address: '%I0.7',
      car0Address: '%I1.0',
      car1Address: '%I1.1',
      car2Address: '%I1.2',
    });

    S.sym('%Q0.0', 'SUBIR');
    S.sym('%Q0.1', 'BAJAR');
    S.sym('%Q0.2', 'ABRIR_PUERTA');
    S.sym('%Q0.3', 'CERRAR_PUERTA');
    S.sym('%I0.0', 'PUERTA_ABIERTA');
    S.sym('%I0.1', 'PUERTA_CERRADA');
    S.sym('%I0.2', 'PISO_0');
    S.sym('%I0.3', 'PISO_1');
    S.sym('%I0.4', 'PISO_2');
    S.sym('%I0.5', 'LLAMADA_EXT_0');
    S.sym('%I0.6', 'LLAMADA_EXT_1');
    S.sym('%I0.7', 'LLAMADA_EXT_2');
    S.sym('%I1.0', 'LLAMADA_CAB_0');
    S.sym('%I1.1', 'LLAMADA_CAB_1');
    S.sym('%I1.2', 'LLAMADA_CAB_2');
  },
  reference(L) {
    // Último piso nivelado: se conserva mientras la cabina viaja entre pisos.
    const at0 = L.m(), at1 = L.m(), at2 = L.m();
    L.coil(at0, ['@PISO_0'], [at0, '!@PISO_1', '!@PISO_2']);
    L.coil(at1, ['@PISO_1'], [at1, '!@PISO_0', '!@PISO_2']);
    L.coil(at2, ['@PISO_2'], [at2, '!@PISO_0', '!@PISO_1']);

    // Peticiones por piso (pasillo o cabina) y dónde están respecto de la cabina.
    const pet0 = L.m(), pet1 = L.m(), pet2 = L.m();
    L.coil(pet0, ['@LLAMADA_EXT_0'], ['@LLAMADA_CAB_0']);
    L.coil(pet1, ['@LLAMADA_EXT_1'], ['@LLAMADA_CAB_1']);
    L.coil(pet2, ['@LLAMADA_EXT_2'], ['@LLAMADA_CAB_2']);
    const above = L.m(), below = L.m(), here = L.m();
    L.coil(above, [at0, pet1], [at0, pet2], [at1, pet2]);
    L.coil(below, [at2, pet1], [at2, pet0], [at1, pet0]);
    L.coil(here, ['@PISO_0', pet0], ['@PISO_1', pet1], ['@PISO_2', pet2]);

    // Sentido de la marcha: se sigue en el mismo sentido mientras haya peticiones por delante.
    const mSubir = L.m(), mBajar = L.m(), dirUp = L.m();
    L.set(dirUp, ['@SUBIR']);
    L.reset(dirUp, ['@BAJAR']);
    L.set(mSubir, ['@PARO_EMERG', '@PUERTA_CERRADA', '!' + mBajar, '!' + here, above, dirUp], ['@PARO_EMERG', '@PUERTA_CERRADA', '!' + mBajar, '!' + here, above, '!' + below]);
    L.set(mBajar, ['@PARO_EMERG', '@PUERTA_CERRADA', '!' + mSubir, '!' + here, below, '!' + dirUp], ['@PARO_EMERG', '@PUERTA_CERRADA', '!' + mSubir, '!' + here, below, '!' + above]);
    L.reset(mSubir, ['!@PARO_EMERG'], ['@PISO_2'], ['@PISO_1', pet1]);
    L.reset(mBajar, ['!@PARO_EMERG'], ['@PISO_0'], ['@PISO_1', pet1]);

    // Ciclo de puerta: abre sólo nivelada y quieta, espera 3 s, avisa 1 s y cierra por completo antes de seguir.
    const mAbrir = L.m(), mCerrar = L.m();
    L.set(mAbrir, ['@PARO_EMERG', here, '!@SUBIR', '!@BAJAR', '!@PUERTA_ABIERTA']);
    L.reset(mAbrir, ['@PUERTA_ABIERTA'], ['!@PARO_EMERG']);
    L.coil('@ABRIR_PUERTA', ['@PARO_EMERG', mAbrir, '!@SUBIR', '!@BAJAR', '!' + mCerrar]);
    L.ton('T1.0', [['@PARO_EMERG', '@PUERTA_ABIERTA']], 3000);
    L.ton('T1.1', [['@PARO_EMERG', '@PUERTA_ABIERTA', 'T1.0']], 1000);
    L.coil('@BUZZER', ['@PARO_EMERG', '@PUERTA_ABIERTA', 'T1.0', '!T1.1']);
    L.set(mCerrar, ['@PARO_EMERG', 'T1.1']);
    L.reset(mCerrar, ['@PUERTA_CERRADA'], ['!@PARO_EMERG']);
    L.coil('@CERRAR_PUERTA', ['@PARO_EMERG', mCerrar, '!@PUERTA_CERRADA', '!@ABRIR_PUERTA']);

    // Tracción: sólo con la puerta cerrada, nunca con la puerta en movimiento y nunca con órdenes contrarias.
    L.coil('@SUBIR', ['@PARO_EMERG', '@PUERTA_CERRADA', mSubir, '!@BAJAR', '!@ABRIR_PUERTA']);
    L.coil('@BAJAR', ['@PARO_EMERG', '@PUERTA_CERRADA', mBajar, '!@SUBIR', '!@ABRIR_PUERTA']);
    L.coil('@EN_MOVIMIENTO', ['@SUBIR'], ['@BAJAR']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a poner a prueba el elevador de pasajeros y la seguridad de sus puertas.',
    ready: 'Cuando el control esté listo, pulsa SIMULAR y empezamos las pruebas.',
    steps: [
      {
        id: 'llamada-p1',
        title: 'Llamada al primer piso',
        say: 'Oprime el botón de llamada en el primer piso.',
        act: { press: 'E1.call1Address' },
        expect: { all: [{ sig: 'E1.middleAddress', is: true }, { sig: 'E1.doorAddress', is: true }] },
        within: 6,
        ok: 'Subió al piso 1, se detuvo nivelado y abrió la puerta.',
        fail: 'No subió a tiempo al piso 1 o no abrió la puerta al llegar.',
        note: 'La cabina viaja con puerta cerrada y solo abre al estar nivelada.',
        avoid: 'No debe abrir la puerta durante el viaje ni arrancar abierta.',
      },
      {
        id: 'aviso-buzzer',
        title: 'Aviso previo al cierre',
        say: 'No toques nada. Observa cómo suena el zumbador tras tres segundos de cortesía.',
        act: { none: true },
        expect: { sig: 'BUZZER', is: true },
        within: 5,
        ok: '¡El zumbador sonó para avisar que la puerta va a cerrar!',
        fail: 'Pasaron los segundos de cortesía y no sonó el zumbador de aviso.',
        note: 'El zumbador debe alertar un segundo antes de que la puerta inicie el cierre.',
        avoid: 'No debe cerrar sin advertir antes a los pasajeros.',
      },
      {
        id: 'cierre-p1',
        title: 'Cierre tras el aviso',
        say: 'Espera a que termine el zumbador y la puerta cierre por completo.',
        act: { none: true },
        expect: { all: [{ sig: 'E1.doorClosedAddress', is: true }, { sig: 'BUZZER', is: false }] },
        within: 4,
        ok: 'La puerta cerró completamente y el zumbador se apagó.',
        fail: 'La puerta no cerró o el zumbador se quedó sonando.',
        note: 'Al terminar el aviso, el motor de puerta cierra hasta tocar el sensor.',
        avoid: 'No debe dejar la puerta abierta indefinidamente.',
      },
      {
        id: 'viaje-p2-y-cola',
        title: 'Viaje a piso 2 con llamada en cola',
        say: 'Pide el piso 2 desde cabina y deja en cola una llamada a planta baja.',
        act: { all: [{ press: 'E1.car2Address' }, { press: 'E1.call0Address', after: 1.0 }] },
        expect: { all: [{ sig: 'E1.highAddress', is: true }, { sig: 'E1.doorAddress', is: true }] },
        within: 20,
        ok: 'Llegó al piso 2 y abrió puerta. La llamada de planta baja quedó en memoria.',
        fail: 'No llegó al piso 2 o no abrió la puerta al nivelar.',
        note: 'El elevador atiende el viaje actual mientras guarda la siguiente llamada.',
        avoid: 'No debe olvidar la llamada registrada durante el viaje.',
      },
      {
        id: 'bajada-cola',
        title: 'Descenso por cola pendiente',
        say: 'Espera en el piso 2: tras la cortesía la puerta cierra y baja hacia planta baja.',
        act: { none: true },
        expect: { all: [{ sig: 'EN_MOVIMIENTO', is: true }, { sig: 'E1.doorClosedAddress', is: true }] },
        within: 8,
        ok: 'Cerró la puerta e inició el descenso para atender la llamada en cola.',
        fail: 'No inició el viaje hacia la planta baja tras cerrar la puerta.',
        note: 'Al terminar la parada, el control despacha la petición pendiente en cola.',
        avoid: 'No debe quedarse varado en piso 2 con una llamada en espera.',
      },
      {
        id: 'paro-marcha',
        title: 'Paro de emergencia en viaje',
        say: '¡Emergencia en pleno viaje! Oprime la seta de paro.',
        act: { press: 'PARO_EMERG' },
        expect: { all: [{ sig: 'EN_MOVIMIENTO', is: false }, { sig: 'E1.address', is: false }, { sig: 'E1.reverseAddress', is: false }] },
        within: 2,
        ok: '¡Freno seco! La cabina se detuvo a medio viaje sin abrir la puerta.',
        fail: 'Apreté el paro de emergencia y el motor no se detuvo de inmediato.',
        note: 'El paro de emergencia corta de golpe toda tracción mecánica.',
        avoid: 'Nunca debe continuar desplazándose con el paro activado.',
      },
      {
        id: 'seguridad-paro',
        title: 'Bloqueo bajo emergencia',
        say: 'Con el paro metido la botonera queda sin energía: espera tres segundos y mira que nadie se mueva.',
        act: { wait: 3 },
        expect: { all: [{ sig: 'EN_MOVIMIENTO', is: false }, { sig: 'E1.doorClosedAddress', is: true }, { sig: 'E1.doorOpenAddress', is: false }] },
        within: 2,
        ok: 'La cabina permaneció inmóvil y con puerta cerrada bajo emergencia.',
        fail: '¡La cabina intentó moverse o abrió puerta con el paro apretado!',
        note: 'Bajo condición de emergencia cualquier orden exterior queda anulada.',
        avoid: 'No debe responder a llamadas ni abrir puertas fuera de piso.',
      },
      {
        id: 'rearme-paro',
        title: 'Desenclave de emergencia',
        say: 'Gira y desenclava la seta de paro de emergencia.',
        act: { release: 'PARO_EMERG' },
        expect: { all: [{ sig: 'PARO_EMERG', is: true }, { sig: 'EN_MOVIMIENTO', is: false }, { sig: 'E1.doorOpenAddress', is: false }] },
        within: 2,
        ok: 'Paro desenclavado y la cabina sigue quieta esperando una orden nueva.',
        fail: 'El botón de paro no regresó a su posición de reposo.',
        note: 'Al restablecer la seta, la máquina queda lista para reanudar servicio.',
        avoid: 'No debe arrancar sola por el solo hecho de desenclavar.',
      },
      {
        id: 'recuperacion-p0',
        title: 'Reanudación a planta baja',
        say: 'Oprime la llamada de planta baja para completar el viaje pendiente.',
        act: { press: 'E1.call0Address' },
        expect: { all: [{ sig: 'E1.lowAddress', is: true }, { sig: 'E1.doorAddress', is: true }] },
        within: 6,
        ok: 'Descendió a planta baja, se niveló y abrió la puerta de forma segura.',
        fail: 'No completó el viaje a planta baja o no abrió la puerta al nivelar.',
        note: 'Una orden válida tras rearmar permite recuperar la cabina hasta un piso.',
        avoid: 'No debe saltarse el nivel de piso ni rebotar.',
      },
      {
        id: 'cierre-final',
        title: 'Reposo final con puerta cerrada',
        say: 'No toques nada. Espera a que cierre la puerta para dejar el elevador en reposo.',
        act: { none: true },
        expect: { all: [{ sig: 'E1.doorClosedAddress', is: true }, { sig: 'EN_MOVIMIENTO', is: false }] },
        within: 8,
        ok: 'Puerta cerrada herméticamente y elevador en reposo en planta baja.',
        fail: 'La puerta no cerró al final o la cabina quedó con orden activa.',
        note: 'El elevador concluye la jornada estacionado con puertas cerradas.',
        avoid: 'No debe quedar con motores energizados ni puertas abiertas en reposo.',
      },
    ],
    rules: [],
  },
  variants: {
    'sale-con-puerta-abierta': {
      expectShout: 'elevator-move-door-open',
      program(L) {
        // Sin enclavamiento: la tracción no mira si la puerta está cerrada.
        L.coil('@ABRIR_PUERTA', ['@PARO_EMERG', '@PISO_0', '!@SUBIR', '!@BAJAR'], ['@PARO_EMERG', '@PISO_1', '!@SUBIR', '!@BAJAR'], ['@PARO_EMERG', '@PISO_2', '!@SUBIR', '!@BAJAR']);
        L.coil('@SUBIR', ['@PARO_EMERG', '@LLAMADA_EXT_1', '!@PISO_1'], ['@PARO_EMERG', '@LLAMADA_CAB_2', '!@PISO_2']);
        L.coil('@BAJAR', ['@PARO_EMERG', '@LLAMADA_EXT_0', '!@PISO_0', '!@SUBIR']);
        L.coil('@EN_MOVIMIENTO', ['@SUBIR'], ['@BAJAR']);
      },
    },
    'puerta-en-movimiento': {
      expectShout: 'elevator-door-moving',
      program(L) {
        const mSubir = L.m();
        L.set(mSubir, ['@LLAMADA_EXT_1']);
        L.reset(mSubir, ['@PISO_2']);
        L.coil('@SUBIR', ['@PARO_EMERG', mSubir]);
        L.coil('@EN_MOVIMIENTO', ['@SUBIR']);
        L.coil('@ABRIR_PUERTA', ['@PISO_1']);
      },
    },
  },
};
