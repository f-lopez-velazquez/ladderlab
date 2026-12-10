module.exports = {
  id: 17,
  title: 'Montacargas de tres plantas',
  level: 'Avanzado',
  time: 100,
  scenario: 'En una tienda departamental, un montacargas de tres plantas traslada mercancía atendiendo llamadas de pasillo y órdenes de cabina según el orden de llegada.',
  objective: 'Controla el montacargas para atender llamadas por orden de llegada, nivelar en cada piso y detener el viaje ante el paro de emergencia.',
  goals: [
    'Al pulsar una llamada de pasillo o botón de cabina, el montacargas viaja al piso pedido y se detiene nivelado.',
    'Con la puerta abierta la cabina permanece detenida hasta que el motor cierre por completo.',
    'Las solicitudes pendientes se atienden una por una en el orden exacto en que fueron registradas.',
    'El piloto EN_MOVIMIENTO señaliza la marcha y PUERTA_ABIERTA avisa cuando la puerta está abierta.',
    'Al pulsar PARO_EMERG la cabina se detiene de inmediato y no vuelve a marchar hasta rearmarlo.',
  ],
  concepts: ['Memoria de peticiones', 'Enclavamiento de sentidos', 'Cola de llamadas FIFO', 'Seguridad de enclavamiento'],
  roles: {
    PARO_EMERG: 'Pulsador de paro de emergencia: detiene el montacargas por completo.',
    SUBIR: 'Contactor del motor para elevar la cabina hacia pisos superiores.',
    BAJAR: 'Contactor del motor para descender la cabina hacia pisos inferiores.',
    EN_MOVIMIENTO: 'Piloto ámbar de cabina: enciende mientras el montacargas está en movimiento.',
    PUERTA_ABIERTA: 'Piloto verde de cabina: indica que la puerta está abierta para carga o descarga.',
    P0: 'Sensor fin de carrera de nivelación en planta baja del montacargas.',
    P1: 'Sensor fin de carrera de nivelación en primer piso del montacargas.',
    P2: 'Sensor fin de carrera de nivelación en segundo piso del montacargas.',
    PUERTA: 'Sensor de seguridad que detecta si la puerta de la cabina está abierta.',
    CALL0: 'Pulsador exterior de llamada de pasillo ubicado en planta baja.',
    CALL1: 'Pulsador exterior de llamada de pasillo ubicado en primer piso.',
    CALL2: 'Pulsador exterior de llamada de pasillo ubicado en segundo piso.',
    CAR0: 'Pulsador de botonera interior de cabina para viajar a planta baja.',
    CAR1: 'Pulsador de botonera interior de cabina para viajar a primer piso.',
    CAR2: 'Pulsador de botonera interior de cabina para viajar a segundo piso.',
  },
  hints: [
    'Identifica la posición de la cabina con los tres finales de carrera y distingue cuándo una llamada requiere subir o bajar.',
    'Registra las solicitudes pendientes en memoria y asigna el sentido de marcha bloqueando el sentido opuesto hasta llegar al piso.',
    'Comprueba que al pulsar el paro de emergencia el motor corte al instante y que al soltarlo la cabina no arranque sin una orden nueva.',
  ],
  trouble: [
    'La cabina intenta subir y bajar a la vez: revisa el enclavamiento mutuo entre las órdenes de los contactores.',
    'El montacargas se pasa del piso solicitado: verifica que el sensor del piso corte la marcha de inmediato.',
    'La cabina se mueve con el paro de emergencia presionado: el botón de seguridad debe mandar sobre toda la maniobra.',
  ],
  questions: [
    '¿Por qué es indispensable un enclavamiento eléctrico y por programa entre los sentidos de marcha de un elevador?',
    '¿Qué riesgo existiría si una llamada en un piso intermedio cambiara el sentido de la cabina antes de terminar el viaje en curso?',
  ],
  scene(S) {
    S.note('MONTACARGAS DE TRES PLANTAS', 60, 40, 520);
    S.estop('PARO_EMERG', '%I0.0', 120, 200);
    S.lamp('EN_MOVIMIENTO', '%Q0.2', 120, 360, '#f59e0b');
    S.lamp('PUERTA_ABIERTA', '%Q0.3', 120, 500, '#43a047');
    S.add('elevator', 'E1', '%Q0.0', 600, 160, {
      travel: 6,
      reverseAddress: '%Q0.1',
      lowAddress: '%I0.1',
      middleAddress: '%I0.2',
      highAddress: '%I0.3',
      doorAddress: '%I0.4',
      call0Address: '%I0.5',
      call1Address: '%I0.6',
      call2Address: '%I0.7',
      car0Address: '%I1.0',
      car1Address: '%I1.1',
      car2Address: '%I1.2',
    });
    S.sym('%Q0.0', 'SUBIR');
    S.sym('%Q0.1', 'BAJAR');
    S.sym('%I0.1', 'P0');
    S.sym('%I0.2', 'P1');
    S.sym('%I0.3', 'P2');
    S.sym('%I0.4', 'PUERTA');
    S.sym('%I0.5', 'CALL0');
    S.sym('%I0.6', 'CALL1');
    S.sym('%I0.7', 'CALL2');
    S.sym('%I1.0', 'CAR0');
    S.sym('%I1.1', 'CAR1');
    S.sym('%I1.2', 'CAR2');
  },
  reference(L) {
    // Memoria de planta actual
    const at0 = L.m();
    const at1 = L.m();
    const at2 = L.m();
    L.coil(at0, ['@P0'], [at0, '!@P1', '!@P2']);
    L.coil(at1, ['@P1'], [at1, '!@P0', '!@P2']);
    L.coil(at2, ['@P2'], [at2, '!@P0', '!@P1']);

    // Cancelación de peticiones al nivelar en planta con puerta abierta
    const clr0 = L.m();
    const clr1 = L.m();
    const clr2 = L.m();
    L.coil(clr0, ['@P0', '@PUERTA']);
    L.coil(clr1, ['@P1', '@PUERTA']);
    L.coil(clr2, ['@P2', '@PUERTA']);

    // Registro de peticiones activas por planta
    const req0 = L.m();
    const req1 = L.m();
    const req2 = L.m();
    L.coil(req0, ['@PARO_EMERG', '!' + clr0, '@CALL0'], ['@PARO_EMERG', '!' + clr0, '@CAR0'], ['@PARO_EMERG', '!' + clr0, req0]);
    L.coil(req1, ['@PARO_EMERG', '!' + clr1, '@CALL1'], ['@PARO_EMERG', '!' + clr1, '@CAR1'], ['@PARO_EMERG', '!' + clr1, req1]);
    L.coil(req2, ['@PARO_EMERG', '!' + clr2, '@CALL2'], ['@PARO_EMERG', '!' + clr2, '@CAR2'], ['@PARO_EMERG', '!' + clr2, req2]);

    // Registro de orden de llegada (prioridad FIFO)
    const p0_b_p1 = L.m();
    const p1_b_p0 = L.m();
    const p0_b_p2 = L.m();
    const p2_b_p0 = L.m();
    const p1_b_p2 = L.m();
    const p2_b_p1 = L.m();
    L.coil(p0_b_p1, [req0, '!' + req1], [req0, p0_b_p1]);
    L.coil(p1_b_p0, [req1, '!' + req0], [req1, p1_b_p0]);
    L.coil(p0_b_p2, [req0, '!' + req2], [req0, p0_b_p2]);
    L.coil(p2_b_p0, [req2, '!' + req0], [req2, p2_b_p0]);
    L.coil(p1_b_p2, [req1, '!' + req2], [req1, p1_b_p2]);
    L.coil(p2_b_p1, [req2, '!' + req1], [req2, p2_b_p1]);

    // Pausa mínima en planta antes del siguiente despacho
    L.ton('T1.0', [['@PUERTA']], 1000);
    const ready = L.m();
    L.coil(ready, ['T1.0'], ['!@PUERTA', '!@P0', '!@P1', '!@P2']);

    // Selección de la siguiente planta a atender
    const win0 = L.m();
    const win1 = L.m();
    const win2 = L.m();
    L.coil(win0, [req0, '!' + p1_b_p0, '!' + p2_b_p0]);
    L.coil(win1, [req1, '!' + req0, '!' + p2_b_p1], [req1, p1_b_p0, '!' + p2_b_p1]);
    L.coil(win2, [req2, '!' + req0, '!' + req1], [req2, p2_b_p0, '!' + req1], [req2, '!' + req0, p2_b_p1], [req2, p2_b_p0, p2_b_p1]);

    // Enclavamiento de destino hasta llegar a planta
    const tgt0 = L.m();
    const tgt1 = L.m();
    const tgt2 = L.m();
    L.coil(tgt0, ['@PARO_EMERG', '!@P0', win0, '!' + tgt1, '!' + tgt2, ready], ['@PARO_EMERG', '!@P0', tgt0]);
    L.coil(tgt1, ['@PARO_EMERG', '!@P1', win1, '!' + tgt0, '!' + tgt2, ready], ['@PARO_EMERG', '!@P1', tgt1]);
    L.coil(tgt2, ['@PARO_EMERG', '!@P2', win2, '!' + tgt0, '!' + tgt1, ready], ['@PARO_EMERG', '!@P2', tgt2]);

    // Accionamiento de motores con enclavamiento mutuo
    L.coil('@SUBIR', ['@PARO_EMERG', '!@BAJAR', '!@P2', tgt2], ['@PARO_EMERG', '!@BAJAR', '!@P2', '!@P1', tgt1, at0]);
    L.coil('@BAJAR', ['@PARO_EMERG', '!@SUBIR', '!@P0', tgt0], ['@PARO_EMERG', '!@SUBIR', '!@P0', '!@P1', tgt1, at2]);

    // Señalización
    L.coil('@EN_MOVIMIENTO', ['@SUBIR'], ['@BAJAR']);
    L.coil('@PUERTA_ABIERTA', ['@PUERTA']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Voy a revisar las llamadas, la nivelación y la seguridad del montacargas. Sigue mis indicaciones.',
    ready: 'Cuando el cuadro de control esté listo, pulsa SIMULAR y empezamos las maniobras.',
    steps: [
      {
        id: 'llamada-p1',
        title: 'Llamada al primer piso',
        say: 'Aprieta el botón de llamada del primer piso y suéltalo.',
        act: { press: 'E1.call1Address' },
        expect: { all: [{ sig: 'E1.middleAddress', is: true }, { sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }] },
        within: 6,
        ok: '¡Llegó al primer piso y niveló a la perfección!',
        fail: 'Llamé al primer piso y la cabina no subió o no paró a tiempo.',
        note: 'La cabina debe cerrar la puerta, subir al piso 1 y detenerse nivelada.',
        avoid: 'No debe ignorar la llamada ni pasarse del sensor.',
      },
      {
        id: 'puerta-p1',
        title: 'Apertura de puerta en piso',
        say: 'Mira la cabina dos segundos: la puerta debe abrir y el piloto avisar.',
        act: { wait: 2 },
        expect: { all: [{ sig: 'PUERTA_ABIERTA', is: true }, { sig: 'EN_MOVIMIENTO', is: false }] },
        within: 3,
        ok: 'Puerta abierta y cabina quieta. Descarga segura.',
        fail: 'La puerta no abrió o el piloto de puerta no encendió.',
        note: 'Al nivelar en planta la puerta abre y el piloto PUERTA_ABIERTA enciende.',
        avoid: 'No debe mantener la puerta cerrada con la cabina detenida.',
      },
      {
        id: 'cabina-p0',
        title: 'Orden de cabina a planta baja',
        say: 'Sube a la cabina y pulsa el botón interior para bajar a planta baja.',
        act: { press: 'E1.car0Address' },
        expect: { all: [{ sig: 'E1.lowAddress', is: true }, { sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }] },
        within: 6,
        ok: 'Bajó a planta baja suavemente y quedó nivelado.',
        fail: 'Pulsé planta baja y la cabina no bajó o no frenó en el piso.',
        note: 'La botonera de cabina debe mandar bajar hasta el sensor de planta baja.',
        avoid: 'No debe quedarse parada ni intentar subir.',
      },
      {
        id: 'subir-p2',
        title: 'Viaje largo al segundo piso',
        say: 'Ahora manda la cabina hasta el segundo piso desde la botonera interior.',
        act: { press: 'E1.car2Address' },
        expect: { all: [{ sig: 'E1.highAddress', is: true }, { sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }] },
        within: 10,
        ok: 'Llegó al piso más alto sin golpear el tope.',
        fail: 'No llegó al segundo piso o no se detuvo en el final de carrera.',
        note: 'El viaje largo de dos plantas debe detenerse exacto en el piso 2.',
        avoid: 'No debe sobrepasar el final de carrera superior.',
      },
      {
        id: 'cola-peticiones',
        title: 'Atención por orden de llegada',
        say: 'Prueba de orden: llama primero a planta baja y medio segundo después al piso 1.',
        act: { all: [{ press: 'E1.call0Address' }, { press: 'E1.call1Address', after: 0.5 }] },
        expect: { all: [{ sig: 'E1.middleAddress', is: true }, { sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }] },
        within: 24,
        ok: 'Bajó primero a planta baja y luego subió al piso 1. ¡Orden impecable!',
        fail: 'No respetó el orden de llegada o no atendió ambas llamadas.',
        note: 'El montacargas atiende la primera llamada recibida y luego despacha la segunda.',
        avoid: 'No debe alterar el orden ni olvidar llamadas pendientes.',
      },
      {
        id: 'reposo-cola',
        title: 'Reposo tras la cola',
        say: 'Espera dos segundos a que abra la puerta del piso 1.',
        act: { wait: 2 },
        expect: { all: [{ sig: 'E1.middleAddress', is: true }, { sig: 'PUERTA_ABIERTA', is: true }, { sig: 'EN_MOVIMIENTO', is: false }] },
        within: 4,
        ok: 'Puerta abierta y cabina en reposo tras cumplir la cola.',
        fail: 'La puerta no abrió o la cabina quedó marchando.',
        note: 'Al concluir las peticiones la cabina permanece abierta en el piso final.',
        avoid: 'No debe reiniciar marchas sin una orden nueva.',
      },
      {
        id: 'marcha-paro',
        title: 'Puesta en marcha hacia abajo',
        say: 'Mándalo a planta baja desde la cabina para probar la seguridad.',
        act: { press: 'E1.car0Address' },
        expect: { sig: 'EN_MOVIMIENTO', is: true },
        within: 4,
        ok: 'Va en marcha hacia abajo. ¡Prepárate para la emergencia!',
        fail: 'No arrancó hacia planta baja.',
        note: 'La cabina inicia el descenso hacia planta baja.',
        avoid: 'No debe quedarse quieta.',
      },
      {
        id: 'paro-emergencia',
        title: 'Paro de emergencia en viaje',
        say: '¡Peligro en el hueco! Aprieta el botón rojo de paro de emergencia.',
        act: { press: 'PARO_EMERG' },
        expect: { all: [{ sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }, { sig: 'EN_MOVIMIENTO', is: false }] },
        within: 2,
        ok: '¡Frenó en seco a medio camino! Seguridad impecable.',
        fail: 'Apreté el paro de emergencia y el motor siguió jalando.',
        note: 'El paro de emergencia debe desenergizar ambos contactores de inmediato.',
        avoid: 'Nunca debe continuar la marcha con el paro accionado.',
      },
      {
        id: 'bloqueo-paro',
        title: 'Bloqueo con paro enclavado',
        say: 'Con el paro metido la botonera queda sin energía: espera tres segundos y confirma que nada se mueve.',
        act: { wait: 3 },
        expect: { all: [{ sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }, { sig: 'EN_MOVIMIENTO', is: false }] },
        within: 2,
        ok: 'Bloqueo total. Con el paro metido nadie se mueve.',
        fail: '¡Se movió con el paro de emergencia activado!',
        note: 'Mientras el paro esté accionado la cabina no debe moverse ni retomar el viaje que llevaba.',
        avoid: 'No debe seguir el viaje que llevaba ni quedar con el motor energizado.',
      },
      {
        id: 'rearmar',
        title: 'Rearme del paro de seguridad',
        say: 'Gira y desenclava el botón de paro de emergencia.',
        act: { release: 'PARO_EMERG' },
        expect: { all: [{ sig: 'PARO_EMERG', is: true }, { sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }] },
        within: 3,
        ok: 'Paro rearmado y la máquina sigue quieta esperando orden.',
        fail: 'Arrancó sola al rearmar el paro sin una nueva orden.',
        note: 'El rearme del paro no debe provocar arranques intempestivos: la botonera se apaga con el paro y las llamadas se pierden.',
        avoid: 'No debe rearrancar sola al soltar el paro.',
      },
      {
        id: 'retorno-p0',
        title: 'Llamada de vuelta a la base',
        say: 'Para cerrar la faena: llama desde planta baja para dejarla en su sitio.',
        act: { press: 'E1.call0Address' },
        expect: { all: [{ sig: 'E1.lowAddress', is: true }, { sig: 'E1', is: false }, { sig: 'E1.reverseAddress', is: false }] },
        within: 10,
        ok: 'Montacargas en planta baja, nivelado y puerta abierta. ¡Prueba lista!',
        fail: 'No regresó a planta baja tras el rearme.',
        note: 'El montacargas responde a la nueva llamada y baja a planta baja.',
        avoid: 'No debe quedar bloqueado tras una parada de emergencia.',
      },
      {
        id: 'cierre',
        title: 'Comprobación de reposo final',
        say: 'Dos segundos sin tocar nada para verificar el reposo final.',
        act: { wait: 2 },
        expect: { all: [{ sig: 'E1.lowAddress', is: true }, { sig: 'PUERTA_ABIERTA', is: true }, { sig: 'EN_MOVIMIENTO', is: false }] },
        within: 4,
        ok: 'Turno terminado con la máquina en orden y segura.',
        fail: 'La máquina quedó con movimientos o pilotos incorrectos.',
        note: 'La prueba concluye con el elevador en reposo en planta baja.',
        avoid: 'No debe quedar ningún motor encendido al finalizar.',
      },
    ],
    rules: [
      {
        id: 'viaje-excesivo',
        when: { all: [{ sig: 'EN_MOVIMIENTO', is: true }, { sig: 'E1.lowAddress', is: false }, { sig: 'E1.middleAddress', is: false }, { sig: 'E1.highAddress', is: false }] },
        for: 10,
        say: '¡El montacargas lleva demasiado tiempo en viaje! Revisa los finales de carrera.',
        severity: 'warn',
        mood: 'worry',
      },
    ],
  },
  variants: {
    'ordenes-opuestas': {
      expectShout: 'opposed',
      program(L) {
        L.coil('@SUBIR', ['@CALL0'], ['@CALL1'], ['@CALL2'], ['@CAR0'], ['@CAR1'], ['@CAR2']);
        L.coil('@BAJAR', ['@CALL0'], ['@CALL1'], ['@CALL2'], ['@CAR0'], ['@CAR1'], ['@CAR2']);
        L.coil('@EN_MOVIMIENTO', ['@SUBIR'], ['@BAJAR']);
        L.coil('@PUERTA_ABIERTA', ['@PUERTA']);
      },
    },
  },
};
