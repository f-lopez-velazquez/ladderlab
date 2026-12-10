/* P18 · Línea con elevador de pallets y doble destino. Programa de referencia PRIVADO. */
module.exports = {
  id: 18,
  title: 'Línea con elevador de pallets y doble destino',
  level: 'Experto',
  time: 105,
  scenario: 'En una nave de empaque, un elevador sube cajas a una segunda planta para clasificarlas: las rojas se apartan a un rack de rechazo y las demás van al almacén general.',
  objective: 'Sube las cajas con el elevador hacia la banda alta y desvía las rojas al rack B y las demás al rack A sin colisiones ni caídas.',
  goals: [
    'Las cajas avanzan por la banda baja y se detienen al entrar a la plataforma del elevador.',
    'El elevador sube con la caja, la entrega a la banda alta y regresa abajo a esperar la siguiente.',
    'La banda baja no transporta ni entrega cajas mientras el elevador no se encuentre abajo.',
    'Las cajas rojas se desvían al rack B y las cajas de otros colores continúan hacia el rack A.',
    'El elevador nunca recibe órdenes de subir y bajar al mismo tiempo ni caen piezas al piso.',
  ],
  concepts: ['Elevador de pallets', 'Sincronización de bandas', 'Clasificación por color', 'Enclavamiento de seguridad'],
  roles: {
    S1_MARCHA: 'Pulsador normalmente abierto de marcha para arrancar la línea.',
    S2_PARO: 'Pulsador normalmente cerrado de paro general de la línea.',
    PIEZA_ABAJO: 'Sensor de presencia al final de la banda baja antes del elevador.',
    ELEVADOR_ABAJO: 'Final de carrera inferior que indica elevador en planta baja.',
    ELEVADOR_ARRIBA: 'Final de carrera superior que indica elevador en planta alta.',
    PIEZA_ELEVADOR: 'Sensor de presencia de caja sobre la plataforma del elevador.',
    SENSOR_ROJO: 'Sensor fotoeléctrico que detecta si la caja en la banda alta es roja.',
    BANDA_A: 'Motor de la banda baja transportadora de entrada.',
    BANDA_B: 'Motor de la banda alta transportadora hacia clasificación.',
    SUBIR_ELEVADOR: 'Salida para ordenar la subida de la plataforma del elevador.',
    BAJAR_ELEVADOR: 'Salida para ordenar la bajada de la plataforma del elevador.',
    DESVIADOR: 'Cilindro deflector para enviar cajas rojas al rack alterno B.',
    H1_MARCHA: 'Piloto verde de señalización de línea en marcha automática.',
  },
  hints: [
    'Identifica las condiciones para mover cada banda: la baja sólo debe entregar si el elevador está abajo y desocupado.',
    'Divide el ciclo en fases: carga en piso bajo, ascenso, transferencia a la banda superior y retorno del elevador.',
    'Verifica que el desviador retenga su posición mientras pasa la caja roja y que el elevador no reciba subida y bajada a la vez.',
  ],
  trouble: [
    'Las cajas caen al hueco del elevador: la banda baja no debe avanzar si el elevador no ha completado su descenso.',
    'El elevador se bloquea con falla térmica: revisa que la orden de subir se desactive antes de mandar bajar.',
    'Cajas rojas entran al rack equivocado: activa el desviador con la señal del sensor óptico y mantenlo hasta que libre la cuchilla.',
  ],
  questions: [
    '¿Por qué es indispensable verificar tanto la posición baja como la ausencia de pieza antes de alimentar el elevador?',
    '¿Qué riesgos mecánicos y eléctricos se evitan al colocar un enclavamiento mutuo entre subir y bajar el elevador?',
  ],
  scene(S) {
    S.note('LÍNEA DE CLASIFICACIÓN CON ELEVADOR DE PALLETS', 60, 40, 680);
    S.button('S1_MARCHA', '%I0.0', 120, 710);
    S.nc('S2_PARO', '%I0.1', 230, 710);
    S.lamp('H1_MARCHA', '%Q0.5', 340, 710);
    const beltA = S.add('conveyor', 'BANDA_A', '%Q0.0', 60, 560, { width: 300 });
    const lift = S.add('pallet_lift', 'ELEVADOR', '%Q0.2', 0, 0, {
      reverseAddress: '%Q0.3',
      lowAddress: '%I0.3',
      highAddress: '%I0.4',
      presenceAddress: '%I0.5',
      travel: 3,
    });
    S.sym('%Q0.2', 'SUBIR_ELEVADOR', 'Subir elevador');
    S.sym('%Q0.3', 'BAJAR_ELEVADOR', 'Bajar elevador');
    S.sym('%I0.3', 'ELEVADOR_ABAJO', 'Final de carrera abajo');
    S.sym('%I0.4', 'ELEVADOR_ARRIBA', 'Final de carrera arriba');
    S.sym('%I0.5', 'PIEZA_ELEVADOR', 'Caja en plataforma');
    S.dock(beltA, 'out', lift, 'in');
    const beltB = S.add('conveyor', 'BANDA_B', '%Q0.1', 0, 0, { width: 300 });
    S.dock(lift, 'out', beltB, 'in');
    const diverter = S.add('diverter', 'DESVIADOR', '%Q0.4', 0, 0);
    S.dock(beltB, 'out', diverter, 'in');
    const rackA = S.add('rack', 'RACK_A', '', 0, 0, { height: 150, width: 220, slots: 6 });
    S.dock(diverter, 'out_a', rackA, 'in');
    const rackB = S.add('rack', 'RACK_B', '', 0, 0, { height: 150, width: 220, slots: 6 });
    S.dock(diverter, 'out_b', rackB, 'in');
    const dsp = S.add('dispenser', 'DISPENSADOR', '', 0, 0, { dispenseInterval: 3, dispenseLimit: 6, dispenseColorMode: 'mixed' });
    S.mount(dsp, beltA, 50);
    const sAbajo = S.add('sensor', 'PIEZA_ABAJO', '%I0.2', 0, 0);
    S.mount(sAbajo, beltA, 250);
    const sRojo = S.add('color_sensor', 'SENSOR_ROJO', '%I0.6', 0, 0, { detectColor: '#e53935' });
    S.mount(sRojo, beltB, 160);
  },
  reference(L) {
    const mBajar = L.m();
    L.coil('@H1_MARCHA', ['@S2_PARO', '@S1_MARCHA'], ['@S2_PARO', '@H1_MARCHA']);
    L.coil('@BANDA_A', ['@H1_MARCHA', '@ELEVADOR_ABAJO', '!@PIEZA_ELEVADOR', '!@SUBIR_ELEVADOR']);
    L.coil('@SUBIR_ELEVADOR', ['@H1_MARCHA', '@PIEZA_ELEVADOR', '!@ELEVADOR_ARRIBA', '!@BAJAR_ELEVADOR']);
    L.ton('T1.0', [['@H1_MARCHA', '@ELEVADOR_ARRIBA', '!@PIEZA_ELEVADOR']], 500);
    L.coil(mBajar, ['@H1_MARCHA', 'T1.0', '!@ELEVADOR_ABAJO'], ['@H1_MARCHA', mBajar, '!@ELEVADOR_ABAJO']);
    L.coil('@BAJAR_ELEVADOR', ['@H1_MARCHA', mBajar, '!@ELEVADOR_ABAJO', '!@SUBIR_ELEVADOR']);
    L.coil('@BANDA_B', ['@H1_MARCHA']);
    L.tp('T1.1', [['@H1_MARCHA', '@SENSOR_ROJO']], 4500);
    L.coil('@DESVIADOR', ['@H1_MARCHA', 'T1.1']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar la sincronización del elevador y la clasificación.',
    ready: 'Cuando la línea esté lista, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      {
        id: 'arranque',
        title: 'Arranque de la línea',
        say: 'Pulsa el botón verde de MARCHA para iniciar la línea.',
        act: { press: 'S1_MARCHA' },
        expect: { all: [{ sig: 'BANDA_A', is: true }, { sig: 'H1_MARCHA', is: true }] },
        within: 3,
        ok: '¡Línea en marcha! La banda baja arrancó.',
        fail: 'Apreté MARCHA y la banda baja no arrancó.',
        note: 'Al pulsar marcha se energizan la banda baja y el piloto indicador.',
        avoid: 'No arranques si el circuito de paro no está cerrado.',
      },
      {
        id: 'llegada-elevador',
        title: 'Entrada al elevador',
        say: 'Observa cómo la primera caja entra al elevador y la banda baja se detiene.',
        act: { none: true },
        expect: { all: [{ sig: 'ELEVADOR.presenceAddress', is: true }, { sig: 'BANDA_A', is: false }] },
        within: 12,
        ok: '¡Caja en cabina! La banda se detuvo a tiempo sin empujar.',
        fail: 'La caja no entró al elevador o la banda no paró.',
        note: 'La banda baja debe pausar para no encimar piezas mientras el elevador recibe.',
        avoid: 'No sigas empujando piezas si el elevador ya tiene una adentro.',
      },
      {
        id: 'subida-elevador',
        title: 'Ascenso del elevador',
        say: 'El elevador sube con la caja hacia la planta alta.',
        act: { none: true },
        expect: { sig: 'ELEVADOR.highAddress', is: true },
        within: 6,
        ok: '¡Llegó a la planta alta derechito y sin titubear!',
        fail: 'El elevador no subió o no alcanzó el sensor superior.',
        note: 'La orden de subir debe mantenerse activa hasta tocar el final de carrera alto.',
        avoid: 'Nunca mandes subir y bajar al mismo tiempo.',
      },
      {
        id: 'transferencia-alta',
        title: 'Transferencia y retorno',
        say: 'Mira cómo entrega la caja a la banda superior y regresa abajo.',
        act: { none: true },
        expect: { all: [{ sig: 'ELEVADOR.lowAddress', is: true }, { sig: 'ELEVADOR.presenceAddress', is: false }] },
        within: 7,
        ok: '¡Entregó la caja y el elevador ya está abajo esperando más!',
        fail: 'El elevador no regresó a planta baja tras entregar.',
        note: 'Tras descargar la pieza, la plataforma debe descender a esperar la siguiente carga.',
        avoid: 'No dejes el elevador arriba con la banda baja desprotegida.',
      },
      {
        id: 'primer-rack',
        title: 'Almacén general en rack A',
        say: 'La primera caja de cartón continúa directo al rack A de almacén.',
        act: { none: true },
        expect: { obj: 'RACK_A', key: 'stored', op: '>=', value: 1 },
        within: 8,
        ok: '¡Primera caja guardada en el rack A! Clasificación correcta.',
        fail: 'La caja de cartón no llegó al rack A.',
        note: 'Las piezas que no son rojas deben seguir la vía directa del desviador.',
        avoid: 'No actives el desviador con piezas de cartón o colores estándar.',
      },
      {
        id: 'caja-roja-desviador',
        title: 'Detección y desvío de caja roja',
        say: 'Viene una caja roja: el sensor óptico debe detectarla y activar el desviador.',
        act: { none: true },
        expect: { all: [{ sig: 'SENSOR_ROJO', is: true }, { sig: 'DESVIADOR', is: true }] },
        within: 16,
        ok: '¡Detectó la caja roja y abrió la pala del desviador!',
        fail: 'Pasó la caja roja y el desviador no se activó.',
        note: 'El sensor de color manda la señal para apartar la pieza hacia el ramal B.',
        avoid: 'No demores la activación o la caja tomará la ruta equivocada.',
      },
      {
        id: 'almacenaje-rack-b',
        title: 'Depósito de caja roja en rack B',
        say: 'Comprueba que la caja roja entre al rack B de piezas especiales.',
        act: { none: true },
        expect: { obj: 'RACK_B', key: 'stored', op: '>=', value: 1 },
        within: 8,
        ok: '¡Caja roja en el rack B! Desvío impecable.',
        fail: 'La caja roja no entró al rack B.',
        note: 'El desviador retiene la posición hasta que la pieza entra por completo al rack.',
        avoid: 'No sueltes el desviador antes de que la caja libre la aguja.',
      },
      {
        id: 'prueba-seguridad-paro',
        title: 'Paro general de seguridad',
        say: 'Prueba de seguridad: presiona el botón rojo de PARO para detener toda la línea.',
        act: { press: 'S2_PARO' },
        expect: { all: [{ sig: 'BANDA_A', is: false }, { sig: 'H1_MARCHA', is: false }] },
        within: 3,
        ok: '¡Paro total inmediato! La seguridad manda sobre el proceso.',
        fail: 'Apreté PARO y las bandas siguen activas.',
        note: 'El botón de paro corta la marcha de todas las bandas y actuadores de inmediato.',
        avoid: 'Nunca ignores una orden de paro.',
      },
      {
        id: 'sin-rearranque',
        title: 'Protección contra rearranque',
        say: 'Suelta el paro y espera tres segundos; la línea no debe rearrancar sola.',
        act: { wait: 3 },
        expect: { all: [{ sig: 'BANDA_A', is: false }, { sig: 'H1_MARCHA', is: false }] },
        within: 2,
        ok: '¡Máquina quieta! Sin arranques fantasma.',
        fail: '¡La máquina arrancó sola al soltar el paro!',
        note: 'Tras un paro, la máquina debe esperar una nueva pulsación intencional de MARCHA.',
        avoid: 'Evita rearranques automáticos peligrosos tras liberar el paro.',
      },
      {
        id: 'reinicio-y-cierre',
        title: 'Cierre de ciclo en reposo',
        say: 'Pulsa MARCHA un instante y luego PARO para dejar la planta lista y en reposo.',
        act: { all: [{ press: 'S1_MARCHA' }, { press: 'S2_PARO', after: 1.5 }] },
        expect: { all: [{ sig: 'BANDA_A', is: false }, { sig: 'H1_MARCHA', is: false }] },
        within: 3,
        ok: '¡Línea restablecida y en reposo total! Prueba superada con honores.',
        fail: 'La planta no quedó en reposo al finalizar.',
        note: 'Toda prueba debe concluir con la planta apagada y en condiciones seguras.',
        avoid: 'No dejes motores encendidos al terminar el turno.',
      },
    ],
    rules: [
      {
        id: 'fall',
        when: { all: [{ sig: 'BANDA_A', is: true }, { sig: 'ELEVADOR.lowAddress', is: false }, { sig: 'PIEZA_ABAJO', is: true }] },
        for: 0.5,
        say: '¡La banda entregó con el elevador arriba y la caja cayó al foso!',
        severity: 'danger',
        mood: 'rage',
        target: 'ELEVADOR',
      },
      {
        id: 'mala-clasificacion',
        when: { all: [{ sig: 'SENSOR_ROJO', is: true }, { sig: 'DESVIADOR', is: false }] },
        for: 1.0,
        say: '¡Caja roja sin desviar! Va directo al rack equivocado.',
        severity: 'waste',
        mood: 'annoyed',
        target: 'DESVIADOR',
      },
    ],
  },
  variants: {
    'entrega-sin-elevador-abajo': {
      expectShout: 'fall',
      program(L) {
        L.coil('@H1_MARCHA', ['@S2_PARO', '@S1_MARCHA'], ['@S2_PARO', '@H1_MARCHA']);
        L.coil('@BANDA_A', ['@H1_MARCHA']);
        L.coil('@SUBIR_ELEVADOR', ['@H1_MARCHA', '@PIEZA_ELEVADOR', '!@ELEVADOR_ARRIBA', '!@BAJAR_ELEVADOR']);
        L.ton('T1.0', [['@H1_MARCHA', '@ELEVADOR_ARRIBA', '!@PIEZA_ELEVADOR']], 500);
        const m = L.m();
        L.coil(m, ['@H1_MARCHA', 'T1.0', '!@ELEVADOR_ABAJO'], ['@H1_MARCHA', m, '!@ELEVADOR_ABAJO']);
        L.coil('@BAJAR_ELEVADOR', ['@H1_MARCHA', m, '!@ELEVADOR_ABAJO', '!@SUBIR_ELEVADOR']);
        L.coil('@BANDA_B', ['@H1_MARCHA']);
        L.tp('T1.1', [['@H1_MARCHA', '@SENSOR_ROJO']], 4500);
        L.coil('@DESVIADOR', ['@H1_MARCHA', 'T1.1']);
      },
    },
  },
};
