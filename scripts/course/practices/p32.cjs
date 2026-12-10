/* P32 · Esclusa de canal con compuertas interbloqueadas. Programa de referencia PRIVADO: sirve para probar que el reto es realizable. */
const T = (id, title, say, act, expect, within, ok, fail, note, avoid, more = {}) => ({ id, title, say, act, expect, within, ok, fail, note, avoid, ...more });

// Programa de referencia con interruptores para fabricar las variantes saboteadas.
const programa = (L, v = {}) => {
  const ok = ['@PARO', '@EMERG'];
  const [e1, e2, e3, e4, e5, e6, e7, subeSentido, activo, vacia] = Array.from({ length: 10 }, () => L.m());
  const abajo = '!@NIVEL_BAJO', arriba = '@NIVEL_ALTO';
  // Entrada = compuerta por donde entra el barco (la baja si sube, la alta si baja); salida = la otra.
  const entradaAbierta = L.m(), entradaCerrada = L.m(), salidaAbierta = L.m(), salidaCerrada = L.m();
  L.coil(entradaAbierta, [subeSentido, '@BAJA_ABIERTA'], ['!' + subeSentido, '@ALTA_ABIERTA']);
  L.coil(entradaCerrada, [subeSentido, '@BAJA_CERRADA'], ['!' + subeSentido, '@ALTA_CERRADA']);
  L.coil(salidaAbierta, [subeSentido, '@ALTA_ABIERTA'], ['!' + subeSentido, '@BAJA_ABIERTA']);
  L.coil(salidaCerrada, [subeSentido, '@ALTA_CERRADA'], ['!' + subeSentido, '@BAJA_CERRADA']);
  L.coil(activo, [e1], [e2], [e3], [e4], [e5], [e6], [e7]);
  const cierra = (e) => L.reset(e, ['!' + ok[0]], ['!' + ok[1]]);
  // Inicio: sube con el nivel de la cámara abajo, baja con el nivel arriba; las dos compuertas deben estar cerradas.
  L.set(subeSentido, ['@SUBIR', abajo, '!' + activo, '@ALTA_CERRADA', '@BAJA_CERRADA', ...ok]);
  L.reset(subeSentido, ['@BAJAR', arriba, '!' + activo, '@ALTA_CERRADA', '@BAJA_CERRADA', ...ok]);
  L.set(e1, ['@SUBIR', abajo, '!' + activo, '@ALTA_CERRADA', '@BAJA_CERRADA', ...ok], ['@BAJAR', arriba, '!' + activo, '@ALTA_CERRADA', '@BAJA_CERRADA', ...ok]);
  // 1 abre la compuerta de entrada · 2 espera al barco · 3 la cierra · 4 nivela · 5 abre la de salida · 6 espera · 7 la cierra.
  L.set(e2, [e1, entradaAbierta]); L.reset(e1, [entradaAbierta]); cierra(e1);
  L.ton('T1.0', [[e2]], 4000);
  L.set(e3, ['T1.0']); L.reset(e2, ['T1.0']); cierra(e2);
  L.set(e4, [e3, entradaCerrada]); L.reset(e3, [entradaCerrada]); cierra(e3);
  L.set(e5, [e4, subeSentido, arriba], [e4, '!' + subeSentido, '!@NIVEL_BAJO']); L.reset(e4, [e5]); cierra(e4);
  L.set(e6, [e5, salidaAbierta]); L.reset(e5, [salidaAbierta]); cierra(e5);
  L.ton('T1.1', [[e6]], 4000);
  L.set(e7, ['T1.1']); L.reset(e6, ['T1.1']); cierra(e6);
  L.reset(e7, [salidaCerrada]); cierra(e7);
  // Compuertas: nunca las dos abiertas, y nunca con el nivel sin igualar.
  L.coil('@BAJA_ABRIR', [e1, subeSentido, '!@ALTA_ABIERTA', '!@BAJA_CERRAR'], [e5, '!' + subeSentido, '!@ALTA_ABIERTA', '!@BAJA_CERRAR']);
  L.coil('@ALTA_ABRIR', [e1, '!' + subeSentido, '!@BAJA_ABIERTA', '!@ALTA_CERRAR'], [e5, subeSentido, '!@BAJA_ABIERTA', '!@ALTA_CERRAR']);
  // Sin ciclo en marcha, cualquier compuerta que no esté cerrada se cierra sola (recuperación tras una emergencia).
  L.coil('@BAJA_CERRAR', [e3, subeSentido, '!@BAJA_ABRIR'], [e7, '!' + subeSentido, '!@BAJA_ABRIR'], ['!' + activo, '!@BAJA_CERRADA', '!@BAJA_ABRIR', ...ok]);
  L.coil('@ALTA_CERRAR', [e3, '!' + subeSentido, '!@ALTA_ABRIR'], [e7, subeSentido, '!@ALTA_ABRIR'], ['!' + activo, '!@ALTA_CERRADA', '!@ALTA_ABRIR', ...ok]);
  // Nivelación: llena con la compuerta baja ya cerrada (sube) o vacía con la alta cerrada (baja).
  if (v.abiertas) L.coil('@V_LLENAR', [e4, subeSentido, '!' + arriba], [e3, subeSentido]);
  else L.coil('@V_LLENAR', [e4, subeSentido, '!' + arriba, '@ALTA_CERRADA', '@BAJA_CERRADA']);
  L.coil('@V_VACIAR', [e4, '!' + subeSentido, '@NIVEL_BAJO', '@ALTA_CERRADA', '@BAJA_CERRADA']);
  L.coil('@SEMAFORO_ALTO', ['!' + activo]);
  L.coil('@SEMAFORO_BAJO', ['!' + activo]);
};

module.exports = {
  id: 32,
  title: 'Esclusa de canal con compuertas interbloqueadas',
  level: 'Maestría',
  time: 160,
  scenario: 'Una esclusa sube o baja barcos entre dos niveles de un canal. Dos compuertas y una cámara que se llena o se vacía, sin abrir nunca las dos compuertas a la vez.',
  objective: 'Programa el ciclo de subir y bajar un barco, con compuertas interbloqueadas, nivelación segura y paro de emergencia.',
  goals: [
    'SUBIR (cámara abajo) abre la compuerta baja, espera 4 s al barco, la cierra, llena la cámara, abre la alta, espera 4 s y la cierra.',
    'BAJAR (con la cámara arriba) hace lo mismo al revés: abre la alta, cierra, vacía, abre la baja, espera y cierra.',
    'Nunca están abiertas las dos compuertas a la vez, y ninguna abre mientras la cámara se llena o se vacía.',
    'La cámara sólo se llena o se vacía con las dos compuertas completamente cerradas.',
    'Con un ciclo en marcha ignoran SUBIR y BAJAR, y el paro de emergencia detiene compuertas y válvulas.',
  ],
  concepts: ['Secuencia por etapas', 'Interbloqueo de compuertas', 'Permisos por nivel', 'Paro de emergencia'],
  roles: {
    SUBIR: 'Pulsador que pide subir el barco: sólo atiende si la cámara está abajo y todo está cerrado.',
    BAJAR: 'Pulsador que pide bajar el barco: sólo atiende si la cámara está arriba y todo está cerrado.',
    PARO: 'Pulsador rojo de paro con contacto normalmente cerrado: vale 1 en reposo y 0 cuando lo aprietas.',
    EMERG: 'Seta de paro de emergencia con contacto normalmente cerrado: vale 1 en reposo y 0 cuando está pulsada.',
    ALTA_ABRIR: 'Orden de abrir la compuerta alta (la del lado del canal superior).',
    ALTA_CERRAR: 'Orden de cerrar la compuerta alta.',
    ALTA_CERRADA: 'Sensor que detecta cuando la compuerta alta llegó hasta abajo (cerrada).',
    ALTA_ABIERTA: 'Sensor que detecta cuando la compuerta alta llegó hasta arriba (abierta).',
    BAJA_ABRIR: 'Orden de abrir la compuerta baja (la del lado del canal inferior).',
    BAJA_CERRAR: 'Orden de cerrar la compuerta baja.',
    BAJA_CERRADA: 'Sensor que detecta cuando la compuerta baja llegó hasta abajo (cerrada).',
    BAJA_ABIERTA: 'Sensor que detecta cuando la compuerta baja llegó hasta arriba (abierta).',
    NIVEL_BAJO: 'Sensor de la cámara que vale 1 mientras el agua está por encima del nivel mínimo.',
    NIVEL_ALTO: 'Sensor de la cámara que vale 1 cuando el agua ya llegó al nivel del canal superior.',
    V_LLENAR: 'Electroválvula que deja entrar agua del canal superior a la cámara.',
    V_VACIAR: 'Electroválvula que deja salir agua de la cámara hacia el canal inferior.',
    SEMAFORO_ALTO: 'Luz roja del semáforo de la compuerta alta: encendida mientras haya un ciclo en marcha.',
    SEMAFORO_BAJO: 'Luz roja del semáforo de la compuerta baja: encendida mientras haya un ciclo en marcha.',
  },
  hints: [
    'Un ciclo son siete etapas encadenadas. Pasa a la siguiente cuando se cumpla la señal de la anterior (compuerta abierta, tiempo cumplido, nivel alcanzado) y apaga la anterior hasta después.',
    'Para subir o para bajar, las etapas son las mismas pero cambian las compuertas y la válvula. Un solo «sentido» recordado por el programa evita repetirlo todo.',
    'Las compuertas son peligrosas juntas: cada orden de abrir debe preguntar si la otra compuerta está abierta o abriéndose.',
  ],
  trouble: [
    'La cámara se llena con una compuerta abierta: la válvula debe pedir las dos compuertas cerradas.',
    'Una compuerta abre antes de igualar el nivel: la etapa de nivelar debe terminar primero.',
    'Se salta la espera del barco: revisa qué pasa con el tiempo de 4 segundos entre abrir y cerrar.',
  ],
  questions: [
    '¿Qué pasaría en una esclusa real si se abrieran las dos compuertas a la vez?',
    '¿Por qué conviene que cada etapa espere una señal física (compuerta abierta, nivel alcanzado) y no sólo un tiempo?',
  ],
  startState: 'Cámara al nivel bajo y las dos compuertas cerradas.',
  endState: 'Ciclo terminado, compuertas cerradas y cámara en el nivel contrario.',
  scene(S) {
    S.note('ESCLUSA DE CANAL · Compuertas interbloqueadas y cámara de nivelación', 60, 30, 880);
    S.button('SUBIR', '%I0.0', 70, 100);
    S.button('BAJAR', '%I0.1', 180, 100);
    S.nc('PARO', '%I0.2', 290, 100);
    S.estop('EMERG', '%I0.3', 400, 100);
    S.add('garage', 'COMPUERTA_BAJA', '%Q0.0', 70, 260, { width: 240, height: 200, travel: 2, reverseAddress: '%Q0.1', lowAddress: '%I0.4', highAddress: '%I0.5' });
    S.sym('%Q0.0', 'BAJA_ABRIR'); S.sym('%Q0.1', 'BAJA_CERRAR'); S.sym('%I0.4', 'BAJA_CERRADA'); S.sym('%I0.5', 'BAJA_ABIERTA');
    S.add('garage', 'COMPUERTA_ALTA', '%Q0.2', 960, 260, { width: 240, height: 200, travel: 2, reverseAddress: '%Q0.3', lowAddress: '%I0.6', highAddress: '%I0.7' });
    S.sym('%Q0.2', 'ALTA_ABRIR'); S.sym('%Q0.3', 'ALTA_CERRAR'); S.sym('%I0.6', 'ALTA_CERRADA'); S.sym('%I0.7', 'ALTA_ABIERTA');
    const canal = S.add('water_source', 'CANAL_ALTO', '', 400, 600, { fluid: 'water', rate: 12 });
    const vLl = S.add('valve', 'V_LLENAR', '%Q0.4', 0, 0);
    S.dock(canal, 'out', vLl, 'in');
    const camara = S.add('tank', 'CAMARA', '', 0, 0, { width: 300, height: 240, capacity: 100, level: 0, low: 8, high: 92, lowAddress: '%I1.0', highAddress: '%I1.1', reverseAddress: '%Q0.5' });
    S.dock(vLl, 'out', camara, 'in');
    S.sym('%I1.0', 'NIVEL_BAJO'); S.sym('%I1.1', 'NIVEL_ALTO'); S.sym('%Q0.5', 'V_VACIAR');
    S.add('traffic', 'SEMAFORO_ALTO', '%Q0.6', 560, 100, {});
    S.add('traffic', 'SEMAFORO_BAJO', '%Q0.7', 700, 100, {});
  },
  reference: (L) => programa(L),
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar tu esclusa: compuertas, nivelación y emergencia. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la esclusa esté lista en el tablero, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      T('reposo', 'Esclusa en reposo', 'Mira la esclusa: las dos compuertas cerradas, la cámara abajo y nada trabajando.', { wait: 2 },
        { all: [{ sig: 'COMPUERTA_BAJA.lowAddress', is: true }, { sig: 'COMPUERTA_ALTA.lowAddress', is: true }, { sig: 'CAMARA.lowAddress', is: false }, { sig: 'V_LLENAR', is: false }] }, 2,
        'Todo en reposo. Empezamos.', 'La esclusa no está en reposo antes de empezar.',
        'Con la cámara abajo las dos compuertas están cerradas y ninguna válvula trabaja.', 'Nada debe moverse solo.'),
      T('subir', 'Pedir subir', 'Llega un barco por abajo: pulsa SUBIR y suéltalo. Debe abrir la compuerta baja.', { press: 'SUBIR' },
        { all: [{ sig: 'COMPUERTA_BAJA.highAddress', is: true }, { sig: 'COMPUERTA_ALTA.lowAddress', is: true }] }, 6,
        'Compuerta baja abierta, la alta sigue cerrada.', 'Pedí subir y la compuerta baja no abrió.',
        'Con la cámara abajo y todo cerrado, SUBIR abre la compuerta baja hasta el final.', 'La compuerta alta no debe abrir.', { look: 'COMPUERTA_BAJA' }),
      T('entra', 'Entra el barco', 'Espera dos segundos: el barco entra con la compuerta baja abierta.', { wait: 2 },
        { all: [{ sig: 'COMPUERTA_BAJA.highAddress', is: true }, { sig: 'COMPUERTA_ALTA.lowAddress', is: true }, { sig: 'V_LLENAR', is: false }] }, 3,
        'El barco entra.', 'La compuerta baja se cerró antes de tiempo o empezó a llenar con ella abierta.',
        'Durante 4 segundos la compuerta baja se queda abierta para que entre el barco, sin llenar.', 'No debe llenar con una compuerta abierta.', { settle: 1 }),
      T('cierra-baja', 'Cierra y llena', 'Espera: debe cerrar la compuerta baja y entonces empezar a llenar la cámara.', { wait: 4 },
        { all: [{ sig: 'COMPUERTA_BAJA.lowAddress', is: true }, { sig: 'V_LLENAR', is: true }, { sig: 'COMPUERTA_ALTA.lowAddress', is: true }] }, 6,
        'Cerrada y llenando.', 'Terminó la espera y no cerró la compuerta o no empezó a llenar.',
        'Pasados los 4 segundos la compuerta baja se cierra y, sólo ya cerrada, se abre la válvula de llenado.', 'La válvula no debe abrir antes de que la compuerta cierre.', { look: 'V_LLENAR' }),
      T('llena', 'La cámara se llena', 'Observa tres segundos: sigue llenando con las dos compuertas cerradas.', { wait: 3 },
        { all: [{ sig: 'V_LLENAR', is: true }, { sig: 'COMPUERTA_BAJA.lowAddress', is: true }, { sig: 'COMPUERTA_ALTA.lowAddress', is: true }] }, 2,
        'Llenando con todo cerrado.', 'Mientras llena se abrió una compuerta o se cortó el llenado.',
        'Mientras la cámara se llena ninguna compuerta puede abrirse.', 'No debe abrir ninguna compuerta durante el llenado.', { settle: 0.6 }),
      T('alto', 'Nivel alto: abre la compuerta alta', 'Espera a que llegue al nivel alto: debe cortar el llenado y abrir la compuerta alta.', { wait: 5 },
        { all: [{ sig: 'V_LLENAR', is: false }, { sig: 'COMPUERTA_ALTA.highAddress', is: true }, { sig: 'COMPUERTA_BAJA.lowAddress', is: true }] }, 10,
        'Nivel igualado y compuerta alta abierta.', 'Se llenó la cámara y la compuerta alta no abrió, o la baja se abrió.',
        'Al llegar al nivel alto se cierra la válvula y se abre la compuerta alta; la baja sigue cerrada.', 'No deben quedar las dos compuertas abiertas.', { look: 'COMPUERTA_ALTA' }),
      T('sale', 'Sale el barco', 'Espera cinco segundos: el barco sale y debe cerrarse la compuerta alta.', { wait: 5 },
        { all: [{ sig: 'COMPUERTA_ALTA.lowAddress', is: true }, { sig: 'COMPUERTA_BAJA.lowAddress', is: true }] }, 8,
        'Ciclo de subida terminado.', 'Pasó la espera y la compuerta alta no se cerró.',
        'Después de 4 segundos la compuerta alta se cierra y termina el ciclo.', 'No debe quedarse abierta.'),
      T('ignora', 'No atiende dos pedidos', 'Pulsa SUBIR otra vez: la cámara ya está arriba, así que no debe pasar nada.', { press: 'SUBIR' },
        { all: [{ sig: 'COMPUERTA_BAJA.lowAddress', is: true }, { sig: 'COMPUERTA_ALTA.lowAddress', is: true }, { sig: 'V_LLENAR', is: false }] }, 2,
        'No hace nada: ya está arriba.', 'Con la cámara arriba SUBIR hizo mover algo.',
        'SUBIR sólo se atiende con la cámara abajo.', 'No debe abrir ninguna compuerta.', { settle: 1 }),
      T('bajar', 'Pedir bajar', 'Llega un barco por arriba: pulsa BAJAR y suéltalo. Debe abrir la compuerta alta.', { press: 'BAJAR' },
        { all: [{ sig: 'COMPUERTA_ALTA.highAddress', is: true }, { sig: 'COMPUERTA_BAJA.lowAddress', is: true }] }, 6,
        'Compuerta alta abierta.', 'Pedí bajar y la compuerta alta no abrió.',
        'Con la cámara arriba y todo cerrado, BAJAR abre la compuerta alta.', 'La compuerta baja no debe abrir.', { look: 'COMPUERTA_ALTA' }),
      T('emergencia', 'Emergencia en pleno ciclo', 'Prueba difícil: pulsa EMERG ahora. Todo debe detenerse.', { toggle: 'EMERG' },
        { all: [{ sig: 'COMPUERTA_ALTA', is: false }, { sig: 'COMPUERTA_ALTA.reverseAddress', is: false }, { sig: 'COMPUERTA_BAJA', is: false }, { sig: 'COMPUERTA_BAJA.reverseAddress', is: false }, { sig: 'V_LLENAR', is: false }, { sig: 'CAMARA.reverseAddress', is: false }] }, 2,
        'Todo detenido con la emergencia.', 'Pulsé la emergencia y algo sigue moviéndose.',
        'El paro de emergencia anula todas las órdenes de compuertas y válvulas.', 'Nada debe moverse con la emergencia pulsada.', { settle: 0.8 }),
      T('libera', 'Se libera la emergencia', 'Libera EMERG: no debe abrir nada ni retomar el ciclo por su cuenta.', { toggleOff: 'EMERG' },
        { all: [{ sig: 'COMPUERTA_BAJA', is: false }, { sig: 'COMPUERTA_ALTA', is: false }, { sig: 'V_LLENAR', is: false }, { sig: 'CAMARA.reverseAddress', is: false }] }, 2,
        'No retoma el ciclo solo.', 'Al liberar la emergencia el ciclo siguió abriendo o llenando solo.',
        'Tras una emergencia el ciclo no se reanuda solo: ninguna compuerta ni válvula recibe orden de abrir.', 'No debe reanudarse solo.', { settle: 1 }),
      T('recupera', 'Se cierra lo que quedó abierto', 'Espera unos segundos sin tocar nada: la compuerta que quedó abierta debe cerrarse sola.', { wait: 3 },
        { all: [{ sig: 'COMPUERTA_ALTA.lowAddress', is: true }, { sig: 'COMPUERTA_BAJA.lowAddress', is: true }, { sig: 'COMPUERTA_ALTA', is: false }, { sig: 'COMPUERTA_BAJA', is: false }] }, 8,
        'Todo cerrado y seguro.', 'Una compuerta se quedó abierta después de la emergencia.',
        'Sin ciclo en marcha, cualquier compuerta que haya quedado abierta se cierra sola con una orden de cerrar.', 'No debe quedar una compuerta abierta sin ciclo en marcha.', { look: 'COMPUERTA_ALTA' }),
    ],
    rules: [
      { id: 'compuertas-juntas', when: { all: [{ sig: 'COMPUERTA_ALTA', is: true }, { sig: 'COMPUERTA_BAJA', is: true }] }, say: ['¡Las dos compuertas abriendo a la vez! Se va el canal entero.'], severity: 'danger', mood: 'shock' },
      { id: 'nivela-abierta', when: { all: [{ any: [{ sig: 'V_LLENAR', is: true }, { sig: 'CAMARA.reverseAddress', is: true }] }, { any: [{ sig: 'COMPUERTA_ALTA.lowAddress', is: false }, { sig: 'COMPUERTA_BAJA.lowAddress', is: false }] }] }, for: 0.4, say: ['¡Estás llenando o vaciando con una compuerta abierta! El agua se va por donde no debe.'], severity: 'danger', target: 'CAMARA' },
    ],
  },
  variants: {
    'llena-abierta': { expectShout: 'nivela-abierta', program: (L) => programa(L, { abiertas: true }) },
  },
};
