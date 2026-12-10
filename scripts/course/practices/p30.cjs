/* P30 · Anunciador de alarmas con primer evento. Programa de referencia PRIVADO: sirve para probar que el reto es realizable. */
const T = (id, title, say, act, expect, within, ok, fail, note, avoid, more = {}) => ({ id, title, say, act, expect, within, ok, fail, note, avoid, ...more });
const Z = [1, 2, 3, 4];

// Programa de referencia con interruptores para fabricar las variantes saboteadas.
const programa = (L, v = {}) => {
  const zona = Z.map((n) => `@ZONA_${n}`), alm = Z.map(() => L.m()), prim = Z.map(() => L.m()), sil = L.m(), alguna = L.m(), nueva = L.m(), libre = L.m(), pulso = L.m();
  const sube = zona.map((z) => L.rise(z));
  L.coil(libre, ['!' + zona[0], '!' + zona[1], '!' + zona[2], '!' + zona[3]]);
  L.coil(nueva, [sube[0]], [sube[1]], [sube[2]], [sube[3]]);
  // Alarmas retenidas y primer evento (la zona más baja gana si dos fallan en el mismo ciclo).
  Z.forEach((n, i) => L.set(alm[i], [zona[i]]));
  Z.forEach((n, i) => L.set(prim[i], [zona[i], ...prim.map((p) => '!' + p)]));
  Z.forEach((n, i) => L.reset(alm[i], v.rearmaActiva ? ['@REARMAR'] : ['@REARMAR', libre]));
  Z.forEach((n, i) => L.reset(prim[i], v.rearmaActiva ? ['@REARMAR'] : ['@REARMAR', libre]));
  L.coil(alguna, [alm[0]], [alm[1]], [alm[2]], [alm[3]]);
  // Silenciar: se queda hasta que todo se borre; una alarma nueva vuelve a sonar.
  L.reset(sil, ['!' + alguna], [nueva]);
  L.set(sil, ['@SILENCIAR', alguna, '!' + nueva]);
  // Parpadeo de medio segundo.
  L.ton('T1.0', [['!T1.1']], 500);
  L.ton('T1.1', [['T1.0']], 500);
  L.tp('T1.2', [['@PRUEBA', '!' + alguna]], 3000);
  Z.forEach((n, i) => L.coil(`@A_ZONA_${n}`, [alm[i], sil], [alm[i], 'T1.0'], ['T1.2']));
  Z.forEach((n, i) => L.coil(`@PRIMER_${n}`, [prim[i]]));
  L.coil('@SIRENA', [alguna, '!' + sil]);
  // Rociadores: si la alarma no se atiende en 6 s.
  L.ton('T1.3', [[alguna, '!' + sil, '@PARO_ROCIADO']], 6000);
  L.coil('@V_ROCIO', ['T1.3', alguna, '!' + sil, '@PARO_ROCIADO']);
  L.coil('@ROCIADORES', ['T1.3', alguna, '!' + sil, '@PARO_ROCIADO']);
};

module.exports = {
  id: 30,
  title: 'Anunciador de alarmas con primer evento',
  level: 'Maestría',
  time: 150,
  scenario: 'En una nave industrial, un anunciador avisa qué zona falló primero, deja silenciar la sirena y no se borra hasta que todo esté en orden.',
  objective: 'Programa el anunciador de cuatro zonas con primer evento, silenciar, rearmar, prueba de luces y rociadores si nadie atiende.',
  goals: [
    'Una zona en alarma enciende su indicador parpadeando y suena la sirena; la primera en fallar queda anotada como primer evento.',
    'SILENCIAR calla la sirena y deja los indicadores fijos; una alarma nueva vuelve a sonar.',
    'REARMAR sólo borra las alarmas cuando ya no hay ninguna zona activa.',
    'PRUEBA enciende todos los indicadores 3 segundos sin hacer sonar la sirena ni disparar nada.',
    'Si una alarma sigue sin silenciarse 6 segundos se abren los rociadores, que paran al silenciar o con el paro de rociado.',
  ],
  concepts: ['Primer evento', 'Parpadeo con temporizadores', 'Alarma retenida', 'Reconocimiento y reposición'],
  roles: {
    ZONA_1: 'Selector que simula el detector de la zona 1: vale 1 cuando esa zona está en alarma.',
    ZONA_2: 'Selector que simula el detector de la zona 2: vale 1 cuando esa zona está en alarma.',
    ZONA_3: 'Selector que simula el detector de la zona 3: vale 1 cuando esa zona está en alarma.',
    ZONA_4: 'Selector que simula el detector de la zona 4: vale 1 cuando esa zona está en alarma.',
    SILENCIAR: 'Pulsador que calla la sirena y deja fijos los indicadores.',
    REARMAR: 'Pulsador que borra las alarmas, sólo si ya no hay zonas activas.',
    PRUEBA: 'Pulsador que prueba todos los indicadores durante 3 segundos.',
    PARO_ROCIADO: 'Pulsador rojo con contacto normalmente cerrado que detiene los rociadores: vale 1 en reposo y 0 cuando lo aprietas.',
    A_ZONA_1: 'Indicador de la zona 1: parpadea si no se ha silenciado y queda fijo cuando se silencia.',
    A_ZONA_2: 'Indicador de la zona 2: parpadea si no se ha silenciado y queda fijo cuando se silencia.',
    A_ZONA_3: 'Indicador de la zona 3: parpadea si no se ha silenciado y queda fijo cuando se silencia.',
    A_ZONA_4: 'Indicador de la zona 4: parpadea si no se ha silenciado y queda fijo cuando se silencia.',
    PRIMER_1: 'Piloto ámbar que marca que la zona 1 fue la primera en fallar.',
    PRIMER_2: 'Piloto ámbar que marca que la zona 2 fue la primera en fallar.',
    PRIMER_3: 'Piloto ámbar que marca que la zona 3 fue la primera en fallar.',
    PRIMER_4: 'Piloto ámbar que marca que la zona 4 fue la primera en fallar.',
    SIRENA: 'Sirena de la nave: suena mientras haya una alarma sin silenciar.',
    V_ROCIO: 'Electroválvula que abre el paso del agua a los rociadores.',
    ROCIADORES: 'Bomba que alimenta los rociadores contra incendio.',
  },
  hints: [
    'El primer evento es una pregunta de orden: una zona sólo puede marcarse si todavía no hay otra anotada. Piensa qué pasa si dos fallan en el mismo ciclo.',
    'Parpadear es encender y apagar con dos tiempos que se alimentan uno al otro; la alarma retenida sigue aunque la zona vuelva a la normalidad.',
    'Rearmar y silenciar parecen iguales pero no lo son: uno calla, el otro borra, y el segundo pide una condición.',
  ],
  trouble: [
    'El primer evento cambia cuando falla otra zona: la marca debe bloquearse en cuanto aparece la primera.',
    'La sirena no vuelve a sonar con una alarma nueva: silenciar no debe ser permanente.',
    'Los rociadores arrancan con la bomba sin válvula: ambas órdenes salen de la misma condición.',
  ],
  questions: [
    '¿Por qué es útil saber cuál zona falló primero en una nave con varias alarmas?',
    '¿Qué riesgo habría si REARMAR borrara las alarmas con una zona todavía en peligro?',
  ],
  startState: 'Todas las zonas normales y todo apagado.',
  endState: 'Alarmas borradas y rociadores detenidos.',
  scene(S) {
    S.note('NAVE INDUSTRIAL · Anunciador de alarmas de cuatro zonas', 60, 30, 860);
    Z.forEach((n, i) => S.switch(`ZONA_${n}`, `%I0.${i}`, 60 + i * 110, 100));
    S.button('SILENCIAR', '%I0.4', 60, 250);
    S.button('REARMAR', '%I0.5', 170, 250);
    S.button('PRUEBA', '%I0.6', 280, 250);
    S.nc('PARO_ROCIADO', '%I0.7', 390, 250);
    Z.forEach((n, i) => S.lamp(`A_ZONA_${n}`, `%Q0.${i}`, 640 + i * 95, 100, '#e53935'));
    Z.forEach((n, i) => S.lamp(`PRIMER_${n}`, `%Q0.${4 + i}`, 640 + i * 95, 250, '#f2b705'));
    S.add('buzzer', 'SIRENA', '%Q1.0', 1040, 100);
    const agua = S.add('water_source', 'AGUA', '', 60, 450, { fluid: 'water', rate: 20 });
    const bomba = S.add('pump', 'ROCIADORES', '%Q1.1', 0, 0, { rate: 10 });
    S.dock(agua, 'out', bomba, 'in');
    bomba.sourceId = agua.id;
    const valv = S.add('valve', 'V_ROCIO', '%Q1.2', 0, 0);
    S.dock(bomba, 'out', valv, 'in');
    bomba.targetId = valv.id;
    const desague = S.add('tank', 'DESAGUE', '', 0, 0, { width: 200, height: 200, capacity: 900, level: 0, low: 5, high: 95, overflow: true });
    S.dock(valv, 'out', desague, 'in');
  },
  reference: (L) => programa(L),
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar tu anunciador de alarmas: primer evento, silenciar, rearmar y rociadores. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando el anunciador esté listo en el tablero, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      T('reposo', 'Todo en calma', 'Mira el tablero antes de empezar: ninguna luz encendida y la sirena callada.', { wait: 2 },
        { all: [{ sig: 'A_ZONA_1', is: false }, { sig: 'A_ZONA_4', is: false }, { sig: 'PRIMER_1', is: false }, { sig: 'SIRENA', is: false }, { sig: 'ROCIADORES', is: false }] }, 2,
        'Todo en calma. Empezamos.', 'Algo se encendió sin ninguna alarma.',
        'Sin zonas en alarma todos los indicadores, la sirena y los rociadores están apagados.', 'Nada debe encenderse solo.'),
      T('prueba', 'Prueba de luces', 'Pulsa PRUEBA: deben encender los cuatro indicadores sin sonar la sirena.', { press: 'PRUEBA' },
        { all: [{ sig: 'A_ZONA_1', is: true }, { sig: 'A_ZONA_2', is: true }, { sig: 'A_ZONA_3', is: true }, { sig: 'A_ZONA_4', is: true }, { sig: 'SIRENA', is: false }] }, 2,
        'Cuatro luces fijas y en silencio.', 'La prueba no encendió los cuatro indicadores o hizo sonar la sirena.',
        'PRUEBA enciende todos los indicadores durante 3 segundos para comprobar que no estén fundidos, sin sonar la sirena.', 'No debe sonar la sirena ni abrir los rociadores.', { settle: 0.5 }),
      T('prueba-fin', 'La prueba termina sola', 'Espera cuatro segundos sin tocar nada: las luces deben apagarse solas.', { wait: 4 },
        { all: [{ sig: 'A_ZONA_1', is: false }, { sig: 'A_ZONA_4', is: false }] }, 3,
        'Se apagaron solas.', 'Pasaron los tres segundos y las luces siguen encendidas.',
        'La prueba de luces dura exactamente 3 segundos.', 'No debe quedarse encendida.'),
      T('falla-2', 'Falla la zona 2', 'Falla la zona 2: gira ZONA_2 a 1. Su indicador parpadea, suena la sirena y queda anotada como primer evento.', { toggle: 'ZONA_2' },
        { all: [{ sig: 'A_ZONA_2', is: true }, { sig: 'PRIMER_2', is: true }, { sig: 'SIRENA', is: true }, { sig: 'A_ZONA_1', is: false }] }, 2,
        'Zona 2 en alarma y anotada como primera.', 'Falló la zona 2 y no quedó anotada como primer evento con sirena.',
        'La primera zona en fallar enciende su indicador (parpadeando), el piloto de primer evento y la sirena.', 'No deben encenderse otras zonas.', { look: 'A_ZONA_2' }),
      T('parpadea', 'El indicador parpadea', 'Mira un segundo: el indicador de la zona 2 debe apagarse y volver a encender.', { wait: 1 },
        { sig: 'A_ZONA_2', is: false }, 2,
        'Parpadeando.', 'El indicador de la zona 2 no parpadea: se quedó fijo.',
        'Mientras la alarma no se silencia, el indicador se enciende y se apaga cada medio segundo.', 'No debe quedarse fijo antes de silenciar.', { settle: 0.1 }),
      T('falla-3', 'Falla después la zona 3', 'Prueba difícil: falla la zona 3. Gira ZONA_3 a 1. El primer evento debe seguir siendo la zona 2.', { toggle: 'ZONA_3' },
        { all: [{ sig: 'PRIMER_2', is: true }, { sig: 'PRIMER_3', is: false }, { sig: 'A_ZONA_3', is: true }] }, 2,
        'La primera sigue siendo la 2.', 'Con una segunda falla cambió el primer evento.',
        'El primer evento se queda con la primera zona que falló, aunque después fallen otras.', 'No debe marcarse la zona 3 como primera.'),
      T('silencia', 'Silenciar', 'Pulsa SILENCIAR: la sirena calla y los indicadores quedan fijos.', { press: 'SILENCIAR' },
        { all: [{ sig: 'SIRENA', is: false }, { sig: 'A_ZONA_2', is: true }, { sig: 'A_ZONA_3', is: true }, { sig: 'PRIMER_2', is: true }] }, 2,
        'Silencio y luces fijas.', 'Silencié y la sirena sigue o los indicadores se apagaron.',
        'SILENCIAR calla la sirena y deja los indicadores fijos y el primer evento anotado.', 'No debe borrarse nada al silenciar.', { settle: 1.2 }),
      T('rearma-activa', 'Rearmar con zonas activas', 'Pulsa REARMAR con las zonas todavía en alarma: no debe borrar nada.', { press: 'REARMAR' },
        { all: [{ sig: 'A_ZONA_2', is: true }, { sig: 'A_ZONA_3', is: true }, { sig: 'PRIMER_2', is: true }] }, 2,
        'No borra: las zonas siguen en peligro.', 'REARMAR borró alarmas con zonas todavía activas.',
        'REARMAR sólo borra cuando ninguna zona sigue en alarma.', 'No debe borrar alarmas mientras haya zonas activas.', { settle: 0.6 }),
      T('normaliza', 'Las zonas vuelven a la normalidad', 'Regresa ZONA_2 y ZONA_3 a 0: los indicadores deben quedarse fijos hasta rearmar.',
        { all: [{ toggleOff: 'ZONA_2' }, { toggleOff: 'ZONA_3', after: 0.5 }] },
        { all: [{ sig: 'A_ZONA_2', is: true }, { sig: 'A_ZONA_3', is: true }, { sig: 'PRIMER_2', is: true }] }, 2,
        'Se quedan fijas hasta reconocerlas.', 'Las alarmas se borraron solas al volver las zonas a la normalidad.',
        'Una alarma queda registrada aunque el detector vuelva a la normalidad: hay que reconocerla con REARMAR.', 'No deben apagarse solas.', { settle: 0.8 }),
      T('rearma', 'Rearmar', 'Pulsa REARMAR: se borra todo.', { press: 'REARMAR' },
        { all: [{ sig: 'A_ZONA_2', is: false }, { sig: 'A_ZONA_3', is: false }, { sig: 'PRIMER_2', is: false }, { sig: 'SIRENA', is: false }] }, 2,
        'Todo en blanco.', 'Con las zonas normales REARMAR no borró las alarmas.',
        'Sin zonas en alarma, REARMAR borra indicadores y primer evento.', 'No debe quedar ninguna luz encendida.'),
      T('rocia', 'Rociadores si nadie atiende', 'Falla la zona 4: gira ZONA_4 a 1 y NO silencies. A los seis segundos deben abrir los rociadores.', { toggle: 'ZONA_4' },
        { all: [{ sig: 'ROCIADORES', is: true }, { sig: 'V_ROCIO', is: true }, { sig: 'SIRENA', is: true }] }, 9,
        'Rociando: la bomba y la válvula juntas.', 'Pasaron seis segundos sin silenciar y los rociadores no abrieron.',
        'Una alarma que nadie atiende en 6 segundos abre la válvula y arranca la bomba de rociadores a la vez.', 'La bomba no debe trabajar con la válvula cerrada.', { look: 'ROCIADORES' }),
      T('silencia-rocio', 'Silenciar detiene el rociado', 'Pulsa SILENCIAR: los rociadores deben parar.', { press: 'SILENCIAR' },
        { all: [{ sig: 'ROCIADORES', is: false }, { sig: 'V_ROCIO', is: false }, { sig: 'SIRENA', is: false }] }, 2,
        'Rociadores detenidos.', 'Silencié y los rociadores siguen.',
        'Al silenciar la alarma se detienen los rociadores.', 'No debe seguir rociando.'),
      T('nueva', 'Una alarma nueva vuelve a sonar', 'Prueba difícil: con la zona 4 silenciada, falla la zona 1: gira ZONA_1 a 1. La sirena debe sonar otra vez.', { toggle: 'ZONA_1' },
        { all: [{ sig: 'SIRENA', is: true }, { sig: 'PRIMER_4', is: true }, { sig: 'PRIMER_1', is: false }] }, 2,
        'Sonó otra vez y la primera sigue siendo la 4.', 'Una alarma nueva no volvió a sonar o cambió el primer evento.',
        'Una alarma nueva hace sonar otra vez la sirena aunque la anterior estuviera silenciada.', 'No debe cambiar el primer evento.'),
      T('cierre', 'Cierre', 'Regresa ZONA_1 y ZONA_4 a 0 y pulsa REARMAR: todo debe quedar en calma.',
        { all: [{ toggleOff: 'ZONA_1' }, { toggleOff: 'ZONA_4', after: 0.4 }, { press: 'REARMAR', after: 1 }] },
        { all: [{ sig: 'A_ZONA_1', is: false }, { sig: 'A_ZONA_4', is: false }, { sig: 'PRIMER_4', is: false }, { sig: 'SIRENA', is: false }, { sig: 'ROCIADORES', is: false }] }, 3,
        'Todo en calma. Prueba terminada.', 'Después de rearmar quedó alguna luz, sirena o rociador activo.',
        'La práctica termina sin alarmas, sin sirena y sin rociar.', 'No debe quedar nada encendido.'),
    ],
    rules: [
      { id: 'rocia-sin-valvula', when: { all: [{ sig: 'ROCIADORES', is: true }, { sig: 'V_ROCIO', is: false }] }, for: 0.4, say: ['¡La bomba de rociadores empuja contra la válvula cerrada! Se va a calentar.'], severity: 'danger', target: 'ROCIADORES' },
      { id: 'sirena-sin-alarma', when: { all: [{ sig: 'SIRENA', is: true }, { sig: 'A_ZONA_1', is: false }, { sig: 'A_ZONA_2', is: false }, { sig: 'A_ZONA_3', is: false }, { sig: 'A_ZONA_4', is: false }, { sig: 'PRIMER_1', is: false }, { sig: 'PRIMER_2', is: false }, { sig: 'PRIMER_3', is: false }, { sig: 'PRIMER_4', is: false }] }, for: 1.2, say: ['¡La sirena suena y no hay ninguna alarma encendida! Nadie sabrá qué pasa.'], severity: 'warn', target: 'SIRENA' },
    ],
  },
  variants: {
    'rearma-con-zona-activa': { expectFail: true, program: (L) => programa(L, { rearmaActiva: true }) },
  },
};
