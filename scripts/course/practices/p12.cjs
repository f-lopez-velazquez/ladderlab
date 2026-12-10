/* P12 · Línea con estación de espera y rack lleno. Programa de referencia PRIVADO. */
module.exports = {
  id: 12,
  title: 'Línea con estación de espera y rack lleno',
  level: 'Avanzado',
  time: 80,
  scenario: 'En la línea de empaque, cada caja se detiene dos segundos en la estación de inspección y continúa al almacén; al llenarse el rack con cuatro piezas, el transporte frena y da aviso de alarma.',
  objective: 'Detén cada caja dos segundos en la estación de inspección y bloquea la banda con alarma sonoro-luminosa al completarse el rack.',
  goals: [
    'Con el selector LÍNEA encendido la banda transportadora arranca y avanza en verde.',
    'Al llegar una caja al sensor de la estación, la banda se frena 2 s en ámbar y luego reanuda.',
    'El ciclo de espera no se repite para la misma caja al salir de la estación de inspección.',
    'Al llenarse el rack con 4 cajas, la banda se detiene, la torreta pasa a rojo y la alarma suena 3 s.',
    'Pulsar REARME silencia el aviso sonoro y la línea no vuelve a arrancar mientras el rack siga lleno.',
    'Ninguna caja cae de la banda ni se atasca en la boca de entrada del rack de almacenamiento.',
  ],
  concepts: ['Temporización de estación', 'Memoria de paso por pieza', 'Bloqueo por capacidad de almacén', 'Silenciamiento de alarma'],
  roles: {
    SW_LINEA: 'Selector de marcha mantenido para habilitar la línea de transporte.',
    PB_REARME: 'Pulsador normalmente abierto para silenciar la alarma acústica de rack lleno.',
    S_ESTACION: 'Sensor óptico de presencia que detecta la llegada de una caja a la estación.',
    RACK_LLENO: 'Contacto de capacidad completa que se activa al almacenar 4 cajas en el rack.',
    RACK_PRESENCIA: 'Sensor de presencia que confirma al menos una caja dentro del rack.',
    M_BANDA: 'Motor de la banda transportadora hacia el rack de almacenamiento.',
    TL_VERDE: 'Luz verde de la torreta para indicar banda en avance normal.',
    TL_AMBAR: 'Luz ámbar de la torreta para indicar inspección en curso en la estación.',
    TL_ROJO: 'Luz roja de la torreta para advertir que el rack alcanzó su capacidad máxima.',
    BZ_ALARMA: 'Sirena acústica de aviso cuando el almacén de cajas está al tope.',
  },
  hints: [
    'Identifica los dos motivos de detención: una pausa transitoria de dos segundos por caja en la estación y un bloqueo permanente cuando el almacén llega a su capacidad.',
    'Separa la memoria de inspección por pieza del enclavamiento de almacén; usa una marca que recuerde que la caja actual ya fue revisada hasta que abandone el sensor.',
    'Comprueba que al completarse el rack la sirena suene de inmediato, que el botón de rearme corte el sonido y que la banda permanezca bloqueada aunque el selector siga activo.',
  ],
  trouble: [
    'La caja se frena en la estación pero ya no vuelve a arrancar: revisa qué señal libera el temporizador tras cumplirse la inspección.',
    'La banda se vuelve a detener en cuanto la caja empieza a salir del sensor: verifica la condición que borra la memoria de pieza inspeccionada.',
    'El motor sigue empujando cajas cuando el rack ya tiene cuatro piezas: comprueba el contacto de bloqueo del sensor de rack lleno.',
  ],
  questions: [
    '¿Por qué se utiliza una memoria de pieza inspeccionada en lugar de reiniciar el conteo mientras el sensor siga activo?',
    '¿Qué riesgo mecánico existiría si la banda continuara avanzando con las cuatro casillas del rack ocupadas?',
    '¿Por qué la alarma acústica debe tener opción de silenciamiento por operador mientras se resuelve el desalojo del rack?',
  ],
  startState: 'Banda detenida, torreta apagada, rack vacío y alimentador con piezas listas.',
  endState: 'Línea detenida en reposo, cuatro cajas almacenadas en el rack y estación despejada.',
  scene(S) {
    S.note('LÍNEA DE INSPECCIÓN Y ALMACENAMIENTO', 60, 40, 680);
    S.switch('SW_LINEA', '%I0.0', 100, 160);
    S.button('PB_REARME', '%I0.1', 210, 110);
    const belt = S.add('conveyor', 'M_BANDA', '%Q0.0', 300, 380, { width: 520, height: 112, speed: 100 });
    const dsp = S.add('dispenser', 'DSP_CAJAS', '', 0, 0, { dispenseLimit: 6, dispenseInterval: 3.0 });
    S.mount(dsp, belt, 50);
    const sensor = S.add('sensor', 'S_ESTACION', '%I0.2', 0, 0);
    S.mount(sensor, belt, 260);
    const rack = S.add('rack', 'RACK', '', 0, 0, { slots: 4, fullAddress: '%I0.3', presenceAddress: '%I0.4' });
    S.dock(belt, 'out', rack, 'in');
    S.sym('%I0.3', 'RACK_LLENO', 'Sensor de rack con capacidad completa');
    S.sym('%I0.4', 'RACK_PRESENCIA', 'Sensor de presencia de caja en rack');
    S.add('tower', 'TORRETA', '%Q0.3', 1140, 260, { amberAddress: '%Q0.2', greenAddress: '%Q0.1' });
    S.sym('%Q0.1', 'TL_VERDE', 'Luz verde de torreta en marcha');
    S.sym('%Q0.2', 'TL_AMBAR', 'Luz ámbar de torreta en inspección');
    S.sym('%Q0.3', 'TL_ROJO', 'Luz roja de torreta con rack lleno');
    S.add('buzzer', 'BZ_ALARMA', '%Q0.4', 1260, 300);
  },
  reference(L) {
    const mDone = L.m();
    const mPausa = L.m();
    const mSilencio = L.m();

    // Control de estación de inspección con memoria de paso
    L.reset(mDone, ['!@S_ESTACION']);
    L.coil(mPausa, ['@SW_LINEA', '@S_ESTACION', '!' + mDone, '!@RACK_LLENO']);
    L.ton('T1.0', [[mPausa]], 2000);
    L.set(mDone, ['T1.0']);

    // Mando del motor de la banda transportadora
    L.coil('@M_BANDA', ['@SW_LINEA', '!@RACK_LLENO', '!' + mPausa]);

    // Señalización óptica en torreta
    L.coil('@TL_VERDE', ['@M_BANDA']);
    L.coil('@TL_AMBAR', [mPausa]);
    L.coil('@TL_ROJO', ['@RACK_LLENO']);

    // Alarma acústica temporizada a 3 s con silenciamiento por rearme
    L.set(mSilencio, ['@PB_REARME']);
    L.reset(mSilencio, ['!@RACK_LLENO']);
    L.ton('T1.1', [['@RACK_LLENO']], 3000);
    L.coil('@BZ_ALARMA', ['@RACK_LLENO', '!T1.1', '!' + mSilencio]);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar la línea de empaque e inspección. Sigue mis indicaciones.',
    ready: 'Cuando termines de cablear el control, pulsa SIMULAR y arrancamos la prueba.',
    steps: [
      {
        id: 'arranque',
        title: 'Arranque de la línea',
        say: 'Gira el selector LÍNEA para poner en marcha la banda.',
        act: { toggle: 'SW_LINEA' },
        expect: { all: [{ sig: 'M_BANDA', is: true }, { sig: 'TORRETA.greenAddress', is: true }] },
        within: 2,
        ok: '¡Arrancó la banda! El piloto verde confirma el avance.',
        fail: 'Giré LÍNEA pero la banda transportadora no arrancó.',
        note: 'Con el selector activo y el rack libre, la banda avanza con luz verde.',
        avoid: 'No debe quedarse parada si no hay piezas retenidas.',
      },
      {
        id: 'llegada-estacion',
        title: 'Llegada a inspección',
        say: 'Viene la primera caja. Observa cuando llegue al sensor de la estación.',
        act: { none: true },
        expect: { all: [{ sig: 'S_ESTACION', is: true }, { sig: 'M_BANDA', is: false }, { sig: 'TORRETA.amberAddress', is: true }] },
        within: 8,
        ok: '¡Pieza en estación! La banda frenó y encendió la luz ámbar.',
        fail: 'La caja llegó a la estación pero la banda no se detuvo en ámbar.',
        note: 'El sensor detecta la pieza y detiene la banda encendiendo la luz ámbar.',
        avoid: 'La pieza no debe pasar de largo sin detenerse.',
      },
      {
        id: 'espera-reanudacion',
        title: 'Espera de dos segundos',
        say: 'Espera dos segundos mientras se completa la inspección.',
        act: { wait: 2.2 },
        expect: { all: [{ sig: 'M_BANDA', is: true }, { sig: 'TORRETA.greenAddress', is: true }, { sig: 'TORRETA.amberAddress', is: false }] },
        within: 2,
        ok: '¡Inspección lista! La banda reanudó en verde automáticamente.',
        fail: 'Pasaron los dos segundos y la banda no reanudó la marcha.',
        note: 'Cumplido el tiempo de espera, la línea reanuda el avance al almacén.',
        avoid: 'No debe quedarse esperando indefinidamente.',
      },
      {
        id: 'despeje-estacion',
        title: 'Despeje sin reenganche',
        say: 'Observa la salida de la caja: debe abandonar el sensor sin trabarse.',
        act: { none: true },
        expect: { all: [{ sig: 'S_ESTACION', is: false }, { sig: 'M_BANDA', is: true }] },
        within: 4,
        ok: 'Despejó la estación limpiamente y continúa su trayecto.',
        fail: 'La caja volvió a detenerse al abandonar el sensor.',
        note: 'La memoria evita que la misma pieza repita el ciclo de espera.',
        avoid: 'No debe haber un segundo frenado para la misma caja.',
      },
      {
        id: 'primera-pieza-rack',
        title: 'Recepción en el rack',
        say: 'Sigue la caja hasta la entrada del rack de almacenamiento.',
        act: { none: true },
        expect: { sig: 'RACK.presenceAddress', is: true },
        within: 6,
        ok: '¡Pieza alojada en el rack! El almacén confirmó la entrada.',
        fail: 'La caja no entró al rack o se atascó en la boca.',
        note: 'La primera caja entra y queda guardada en una casilla libre.',
        avoid: 'Ninguna pieza debe rebotar ni caerse.',
      },
      {
        id: 'rack-lleno',
        title: 'Llenado de almacén',
        say: 'Deja que las siguientes cajas se inspeccionen hasta llenar el rack.',
        act: { none: true },
        expect: { all: [{ sig: 'RACK.fullAddress', is: true }, { sig: 'M_BANDA', is: false }, { sig: 'TORRETA', is: true }, { sig: 'BZ_ALARMA', is: true }] },
        within: 25,
        ok: '¡Almacén al tope! Cuatro cajas guardadas, banda frenada, luz roja y sirena.',
        fail: 'El rack se llenó pero la línea no frenó ni encendió rojo con alarma.',
        note: 'Al completar cuatro piezas, la línea se bloquea y dispara aviso.',
        avoid: 'La banda no debe seguir empujando contra el rack lleno.',
      },
      {
        id: 'silenciar-alarma',
        title: 'Silenciamiento por rearme',
        say: 'Pulsa el botón REARME para apagar la chicharra acústica.',
        act: { press: 'PB_REARME' },
        expect: { all: [{ sig: 'BZ_ALARMA', is: false }, { sig: 'TORRETA', is: true }, { sig: 'M_BANDA', is: false }] },
        within: 2,
        ok: 'Sirena apagada. La luz roja sigue activa advirtiendo que no cabe más.',
        fail: 'Apreté REARME y la sirena sigue sonando.',
        note: 'El acuse silencia el sonido pero mantiene la indicación visual de bloqueo.',
        avoid: 'El rearme no debe arrancar la banda mientras el rack siga lleno.',
      },
      {
        id: 'bloqueo-mantenido',
        title: 'Bloqueo ante almacén lleno',
        say: 'No toques nada dos segundos. Comprueba que la banda sigue detenida.',
        act: { wait: 2 },
        expect: { all: [{ sig: 'M_BANDA', is: false }, { sig: 'TORRETA', is: true }] },
        within: 1,
        ok: 'Banda bien bloqueada. Nadie arranca con el rack lleno.',
        fail: '¡La banda intentó arrancar sola con el rack lleno!',
        note: 'La condición de almacén lleno manda sobre la orden de marcha.',
        avoid: 'No debe haber rearranques mientras persista el bloqueo.',
      },
      {
        id: 'cierre',
        title: 'Paro general de turno',
        say: 'Regresa el selector LÍNEA a cero para concluir la prueba.',
        act: { toggleOff: 'SW_LINEA' },
        expect: { all: [{ sig: 'M_BANDA', is: false }, { sig: 'TORRETA.greenAddress', is: false }, { sig: 'TORRETA.amberAddress', is: false }] },
        within: 2,
        ok: 'Línea desconectada y segura. ¡Gran turno de producción!',
        fail: 'Apagué LÍNEA pero la estación no respondió.',
        note: 'El selector apaga las órdenes de marcha y deja la celda en reposo.',
        avoid: 'No deben quedar actuadores en marcha tras desconectar la línea.',
      },
    ],
    rules: [
      {
        id: 'banda-con-rack-lleno',
        when: { all: [{ sig: 'M_BANDA', is: true }, { sig: 'RACK.fullAddress', is: true }] },
        for: 1.0,
        say: '¡La banda sigue girando con el rack lleno! Se van a estampar las cajas.',
        severity: 'danger',
        mood: 'angry',
        target: 'M_BANDA',
      },
      {
        id: 'inspeccion-en-movimiento',
        when: { all: [{ sig: 'M_BANDA', is: true }, { sig: 'TORRETA.amberAddress', is: true }] },
        for: 0.5,
        say: '¡No puedes tener ámbar de inspección con la banda en marcha!',
        severity: 'warn',
        mood: 'shock',
        target: 'M_BANDA',
      },
    ],
  },
  variants: {
    'ignora-rack-lleno': {
      expectShout: 'jam',
      program(L) {
        const mDone = L.m();
        const mPausa = L.m();
        L.reset(mDone, ['!@S_ESTACION']);
        L.coil(mPausa, ['@SW_LINEA', '@S_ESTACION', '!' + mDone]);
        L.ton('T1.0', [[mPausa]], 2000);
        L.set(mDone, ['T1.0']);
        L.coil('@M_BANDA', ['@SW_LINEA', '!' + mPausa]);
        L.coil('@TL_VERDE', ['@M_BANDA']);
        L.coil('@TL_AMBAR', [mPausa]);
      },
    },
  },
};
