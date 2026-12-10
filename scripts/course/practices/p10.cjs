/* P10 · Semáforo de cruce con botón peatonal. Programa de referencia PRIVADO: prueba que el reto es realizable. */
module.exports = {
  id: 10,
  title: 'Semáforo de cruce con botón peatonal',
  level: 'Intermedio',
  time: 70,
  scenario: 'En el cruce de una avenida frente a una plaza comercial, los vehículos tienen preferencia continua hasta que un transeúnte pulsa el botón para solicitar su turno de paso.',
  objective: 'Controla el semáforo con verde mínimo vehicular, atención de llamadas peatonales seguras, despeje y modo nocturno intermitente.',
  goals: [
    'Los autos permanecen en verde indefinidamente mientras nadie pulse el botón peatonal.',
    'Al pulsar el botón se memoriza la petición y el cruce cambia a ámbar tras cumplir al menos seis segundos de verde.',
    'El cruce peatonal dura cinco segundos con autos en rojo, seguido de un segundo de todo rojo antes del verde vehicular.',
    'Nunca coinciden el verde de autos y el verde de peatones en ningún momento del ciclo.',
    'El selector de modo nocturno suspende el ciclo normal y hace parpadear únicamente la luz ámbar.',
  ],
  concepts: ['Secuencia temporizada', 'Memoria de petición', 'Interbloqueo de exclusión', 'Modo intermitente'],
  roles: {
    PEATON: 'Pulsador normalmente abierto para solicitar el cruce peatonal.',
    INTERMITENTE: 'Selector de dos posiciones para activar el modo nocturno.',
    AUTOS: 'Luz roja del semáforo vehicular para detener el tráfico.',
    AUTOS_AMBAR: 'Luz ámbar del semáforo vehicular de advertencia de cambio.',
    AUTOS_VERDE: 'Luz verde del semáforo vehicular que autoriza el paso.',
    PEATON_ROJO: 'Luz roja peatonal que prohíbe el cruce a los transeúntes.',
    PEATON_VERDE: 'Luz verde peatonal que autoriza el cruce a los transeúntes.',
  },
  hints: [
    'Identifica cada etapa del cruce: paso libre de autos, aviso de precaución, paso seguro de peatones y despeje total con ambos en rojo.',
    'Define una memoria que guarde la llamada del peatón hasta que termine el verde mínimo de los coches, y asegura que ningún verde pueda encender si el otro está activo.',
    'Verifica que sin pulsar el botón los autos nunca pierdan el verde, y que al activar el modo nocturno sólo destelle el ámbar sin importar llamadas peatonales.',
  ],
  trouble: [
    'El semáforo cambia a ámbar solo sin que nadie pulse el botón: revisa la condición de arranque del ciclo.',
    'Los peatones cruzan con los autos en verde: verifica el interbloqueo de seguridad entre ambas luces verdes.',
    'El botón no responde si se pulsa durante el verde: revisa cómo retener la petición hasta que venza el tiempo mínimo.',
  ],
  questions: [
    '¿Por qué es indispensable incluir un tiempo de «todo rojo» entre el cruce peatonal y el reinicio vehicular?',
    '¿Qué riesgo representa en una avenida real que el botón peatonal interrumpa el verde vehicular de forma instantánea?',
  ],
  startState: 'Semáforo vehicular en verde, peatones en rojo y cruce en espera.',
  endState: 'Cruce en reposo con verde para autos y rojo para peatones.',
  scene(S) {
    S.note('CRUCE PEATONAL · Plaza Comercial', 60, 40, 680);
    S.button('PEATON', '%I0.0', 200, 320);
    S.switch('INTERMITENTE', '%I0.1', 380, 320);
    S.add('traffic', 'AUTOS', '%Q0.0', 650, 220, { amberAddress: '%Q0.1', greenAddress: '%Q0.2' });
    S.sym('%Q0.1', 'AUTOS_AMBAR');
    S.sym('%Q0.2', 'AUTOS_VERDE');
    S.lamp('PEATON_VERDE', '%Q0.3', 950, 230, '#43a047');
    S.lamp('PEATON_ROJO', '%Q0.4', 950, 370, '#e53935');
  },
  reference(L) {
    const mReq = L.m();
    const mPaso1 = L.m();
    const mPaso2 = L.m();
    const mPaso3 = L.m();
    const mPaso0 = L.m();

    // Estado 0: Verde vehicular activo mientras no corra otra fase ni modo nocturno
    L.coil(mPaso0, ['!' + mPaso1, '!' + mPaso2, '!' + mPaso3, '!@INTERMITENTE']);
    L.ton('T1.0', [[mPaso0]], 6000);

    // Memoria de pulsación peatonal
    L.set(mReq, ['@PEATON', '!@INTERMITENTE']);
    L.reset(mReq, [mPaso2], ['@INTERMITENTE']);

    // Fase 1: Ámbar vehicular (2 s) tras verde mínimo y petición registrada
    L.set(mPaso1, [mPaso0, 'T1.0', mReq, '!@INTERMITENTE']);
    L.reset(mPaso1, [mPaso2], ['@INTERMITENTE']);
    L.ton('T1.1', [[mPaso1]], 2000);

    // Fase 2: Cruce peatonal con autos en rojo (5 s)
    L.set(mPaso2, [mPaso1, 'T1.1']);
    L.reset(mPaso2, [mPaso3], ['@INTERMITENTE']);
    L.ton('T1.2', [[mPaso2]], 5000);

    // Fase 3: Todo rojo de despeje (1 s)
    L.set(mPaso3, [mPaso2, 'T1.2']);
    L.reset(mPaso3, ['T1.3'], ['@INTERMITENTE']);
    L.ton('T1.3', [[mPaso3]], 1000);

    // Oscilador para destello ámbar en modo nocturno (500 ms ON / 500 ms OFF)
    L.ton('T1.4', [['@INTERMITENTE', '!T1.5']], 500);
    L.ton('T1.5', [['@INTERMITENTE', 'T1.4']], 500);

    // Salidas físicas con interbloqueo estricto
    L.coil('@AUTOS_VERDE', [mPaso0, '!@INTERMITENTE', '!@PEATON_VERDE']);
    L.coil('@AUTOS_AMBAR', [mPaso1, '!@INTERMITENTE'], ['@INTERMITENTE', '!T1.4']);
    L.coil('@AUTOS', [mPaso2, '!@INTERMITENTE'], [mPaso3, '!@INTERMITENTE']);
    L.coil('@PEATON_VERDE', [mPaso2, '!@INTERMITENTE', '!@AUTOS_VERDE']);
    L.coil('@PEATON_ROJO', [mPaso0, '!@INTERMITENTE'], [mPaso1, '!@INTERMITENTE'], [mPaso3, '!@INTERMITENTE']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar el semáforo del cruce peatonal como si fuera un conductor y un transeúnte de la plaza. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando el semáforo y las botoneras estén listos, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      { id: 'inicio-verde', title: 'Reposo con verde vehicular', say: 'Arranca la prueba sin tocar nada: los coches deben tener verde y los peatones rojo.', act: { wait: 2 }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: true }, { sig: 'PEATON_ROJO', is: true }, { sig: 'AUTOS', is: false }, { sig: 'AUTOS.amberAddress', is: false }, { sig: 'PEATON_VERDE', is: false }] }, within: 3, ok: 'Paso libre a los autos y peatones esperando.', fail: 'El semáforo no arrancó en verde para los autos.', note: 'En reposo la avenida fluye sin interrupciones.', avoid: 'No debe iniciar en rojo ni con ámbar encendido.' },
      { id: 'verde-continuo', title: 'Sin llamadas no hay cambio', say: 'Espera cuatro segundos sin tocar nada; mientras nadie pida paso, el verde no debe cambiar.', act: { wait: 4 }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: true }, { sig: 'PEATON_ROJO', is: true }] }, within: 2, ok: 'El verde sigue firme. Nada de cambios fantasma.', fail: 'Cambió solo sin que nadie tocara el botón.', note: 'Si no hay peatones esperando, el tráfico no se detiene.', avoid: 'No debe cambiar de fase sin pulsación.' },
      { id: 'peticion-peaton', title: 'Petición peatonal a tiempo', say: 'Llegó un peatón: pulsa el botón PEATON una vez y suéltalo.', act: { press: 'PEATON' }, expect: { all: [{ sig: 'AUTOS.amberAddress', is: true }, { sig: 'PEATON_ROJO', is: true }, { sig: 'AUTOS.greenAddress', is: false }] }, within: 3, ok: '¡Atendido! El semáforo avisó con luz ámbar.', fail: 'Apreté el botón y no pasó a ámbar.', note: 'Cumplido el verde mínimo, la petición activa el ámbar.', avoid: 'No debe brincar directo a rojo sin pasar por ámbar.' },
      { id: 'cruce-peatonal', title: 'Paso seguro de peatones', say: 'Terminó el aviso ámbar; ahora los autos deben frenar en rojo y cruzar los peatones.', act: { wait: 2 }, expect: { all: [{ sig: 'AUTOS', is: true }, { sig: 'PEATON_VERDE', is: true }, { sig: 'AUTOS.greenAddress', is: false }, { sig: 'PEATON_ROJO', is: false }] }, within: 3, ok: 'Autos en rojo y peatón en verde. Cruce seguro.', fail: 'No encendió el verde peatonal o los autos no están en rojo.', note: 'Durante el cruce peatonal los autos están completamente detenidos.', avoid: 'Nunca des verde al peatón sin tener autos en rojo.' },
      { id: 'todo-rojo', title: 'Despeje con todo en rojo', say: 'Terminaron los cinco segundos del peatón; debe haber un segundo de todo rojo para despejar.', act: { wait: 4.6 }, expect: { all: [{ sig: 'AUTOS', is: true }, { sig: 'PEATON_ROJO', is: true }, { sig: 'AUTOS.greenAddress', is: false }, { sig: 'PEATON_VERDE', is: false }] }, within: 3, ok: 'Todo en rojo. El cruce quedó despejado sin sustos.', fail: 'No hubo tiempo de todo rojo o los autos arrancaron antes.', note: 'El segundo de todo rojo permite que el último peatón llegue a la banqueta.', avoid: 'No debe dar verde vehicular en cuanto apaga el verde peatonal.' },
      { id: 'regreso-verde', title: 'Reanudación del tráfico vehicular', say: 'Cumplido el despeje, los autos deben volver a verde y los peatones a rojo.', act: { wait: 0.8 }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: true }, { sig: 'PEATON_ROJO', is: true }, { sig: 'AUTOS', is: false }, { sig: 'PEATON_VERDE', is: false }] }, within: 3, ok: 'Avenida abierta de nuevo y peatones esperando.', fail: 'Los autos no recuperaron el verde tras el despeje.', note: 'El ciclo normal se restablece con los vehículos en marcha.', avoid: 'No debe quedarse atorado en rojo.' },
      { id: 'memoria-anticipada', title: 'Pulsación durante el verde mínimo', say: 'Prueba de memoria: pulsa PEATON de inmediato; los autos deben mantener su verde.', act: { press: 'PEATON' }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: true }, { sig: 'PEATON_ROJO', is: true }] }, within: 2, ok: 'Botón memorizado y los autos siguen en verde.', fail: 'Cortaste el verde antes de tiempo. ¡Frenón peligroso!', note: 'Aunque el peatón pulse, los autos tienen garantizados seis segundos mínimos.', avoid: 'No debe cambiar a ámbar de golpe al presionar el botón.' },
      { id: 'espera-verde-minimo', title: 'Respeto al tiempo mínimo', say: 'No toques nada dos segundos: los coches siguen pasando porque el verde mínimo se respeta.', act: { wait: 2 }, expect: { sig: 'AUTOS.greenAddress', is: true }, within: 2, ok: 'El verde mínimo se cumplió sin sobresaltos.', fail: 'El verde se cortó antes de cumplir los seis segundos.', note: 'Se respeta un tiempo mínimo en verde para evitar paradas bruscas.', avoid: 'No debe soltar el ámbar antes de tiempo.' },
      { id: 'atencion-memorizada', title: 'Atención automática de la memoria', say: 'Observa el cambio a ámbar cuando termine el verde mínimo; no hace falta tocar nada.', act: { none: true }, expect: { sig: 'AUTOS.amberAddress', is: true }, within: 3, ok: '¡Se acordó del peatón! Pasó a ámbar en cuanto pudo.', fail: 'Se le olvidó la petición al terminar el tiempo mínimo.', note: 'La memoria retiene la orden hasta que las condiciones son seguras.', avoid: 'No debe ignorar la pulsación previa.' },
      { id: 'fin-ciclo-memoria', title: 'Final del ciclo peatonal', say: 'Espera a que cruce el peatón y los autos recuperen el verde.', act: { wait: 7.8 }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: true }, { sig: 'PEATON_ROJO', is: true }] }, within: 4, ok: 'Ciclo terminado en orden y autos en verde.', fail: 'El ciclo no concluyó correctamente.', note: 'Tras atender la memoria el sistema vuelve al reposo normal.', avoid: 'No debe repetir el ciclo peatonal si nadie volvió a pulsar.' },
      { id: 'modo-nocturno', title: 'Activación del modo nocturno', say: 'Llegó la noche: gira el selector INTERMITENTE para poner el semáforo en destello.', act: { toggle: 'INTERMITENTE' }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: false }, { sig: 'AUTOS', is: false }, { sig: 'PEATON_VERDE', is: false }, { sig: 'PEATON_ROJO', is: false }] }, within: 2, ok: 'Modo nocturno activo: verdes y rojos apagados.', fail: 'No apagó las luces de verde o rojo al entrar en intermitente.', note: 'En modo nocturno se apaga la señalización fija.', avoid: 'No dejes luces de verde o rojo encendidas con el intermitente.' },
      { id: 'destello-ambar-on', title: 'Destello de ámbar encendido', say: 'Observa el semáforo: el ámbar debe prender en el destello.', act: { wait: 0.5 }, expect: { sig: 'AUTOS.amberAddress', is: true }, within: 2.5, settle: 0.2, ok: 'Ámbar encendido en su ciclo de destello.', fail: 'El ámbar no prendió en el modo intermitente.', note: 'La luz ámbar parpadea para advertir precaución nocturna.', avoid: 'El ámbar no debe quedarse apagado permanentemente.' },
      { id: 'destello-ambar-off', title: 'Destello de ámbar apagado', say: 'Sigue mirando: el ámbar debe apagarse para completar el parpadeo.', act: { wait: 0.5 }, expect: { sig: 'AUTOS.amberAddress', is: false }, within: 2.5, settle: 0.2, ok: 'El ámbar parpadea como debe ser.', fail: 'El ámbar se quedó fijo en lugar de parpadear.', note: 'El destello requiere alternancia de encendido y apagado.', avoid: 'No dejes el ámbar pegado encendido.' },
      { id: 'regreso-dia', title: 'Restablecimiento del modo diurno', say: 'Terminó la noche: apaga el selector INTERMITENTE para volver a la operación normal.', act: { toggleOff: 'INTERMITENTE' }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: true }, { sig: 'PEATON_ROJO', is: true }, { sig: 'AUTOS.amberAddress', is: false }] }, within: 3, ok: 'Avenida en verde y peatones en rojo. Operación normal restablecida.', fail: 'No regresó al verde vehicular al apagar el intermitente.', note: 'Al salir de la noche el cruce reanuda el verde de autos.', avoid: 'No debe arrancar con un ciclo peatonal sorpresa.' },
      { id: 'cierre', title: 'Cierre con cruce estable', say: 'Espera dos segundos sin tocar nada para confirmar que todo quedó estable.', act: { wait: 2 }, expect: { all: [{ sig: 'AUTOS.greenAddress', is: true }, { sig: 'PEATON_ROJO', is: true }, { sig: 'AUTOS', is: false }, { sig: 'PEATON_VERDE', is: false }] }, within: 2, ok: 'Semáforo probado al cien. ¡Buen trabajo en el taller!', fail: 'El cruce no quedó estable al terminar.', note: 'La práctica concluye con la planta en reposo seguro.', avoid: 'No debe presentar cambios sin orden.' },
    ],
    rules: [
      {
        id: 'cruce-peligroso',
        when: {
          all: [
            { sig: 'AUTOS.greenAddress', is: true },
            { sig: 'PEATON_VERDE', is: true },
          ],
        },
        say: '¡Verde para autos y peatones al mismo tiempo! ¡Eso es un atropello seguro!',
        severity: 'danger',
        mood: 'angry',
        target: 'AUTOS',
      },
    ],
  },
  variants: {
    // Sin exclusión: el botón enciende el verde de peatones directamente sin esperar ni quitar el verde de autos.
    'sin-exclusion': {
      expectShout: 'cruce-peligroso',
      program(L) {
        L.coil('@AUTOS_VERDE', ['!@INTERMITENTE']);
        L.coil('@PEATON_VERDE', ['@PEATON', '!@INTERMITENTE']);
        L.coil('@PEATON_ROJO', ['!@PEATON', '!@INTERMITENTE']);
        L.coil('@AUTOS_AMBAR', ['@INTERMITENTE']);
      },
    },
  },
};
