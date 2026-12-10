/* P01 · Ventilador de una cocina industrial. Programa de referencia PRIVADO: sirve para probar que el reto es realizable. */
module.exports = {
  id: 1,
  title: 'Campana de extracción con arranque y paro',
  level: 'Básico',
  time: 40,
  scenario: 'En la cocina de un restaurante, el cocinero enciende la campana de extracción con un toque y la apaga con el botón de paro.',
  objective: 'Haz que el ventilador arranque con un toque, siga girando solo y se detenga siempre que se pulse PARO.',
  goals: [
    'Un toque breve en MARCHA enciende el ventilador y su piloto; siguen encendidos al soltar el botón.',
    'PARO los apaga al instante, aunque MARCHA siga apretado.',
    'Al soltar PARO el ventilador no vuelve a arrancar solo.',
    'Al detener la simulación y volver a empezar, todo parte apagado.',
  ],
  concepts: ['Memoria de marcha', 'Paro con prioridad', 'Pulsador normalmente cerrado'],
  roles: {
    S1_MARCHA: 'Pulsador verde de marcha: vale 1 sólo mientras lo aprietas.',
    S2_PARO: 'Pulsador rojo de paro con contacto normalmente cerrado: vale 1 en reposo y 0 cuando lo aprietas.',
    M1_VENTILADOR: 'Contactor del ventilador de extracción.',
    H1_PILOTO: 'Piloto verde de «campana funcionando».',
  },
  hints: [
    'Compara el valor de cada pulsador en reposo y apretado con el monitor de señales: el de paro vale 1 cuando nadie lo toca.',
    'Para que algo siga encendido sin tocar nada, la máquina tiene que «acordarse» de que ya estaba encendida.',
    'Lo que apaga debe cortar tanto el arranque como la forma en que se recuerda la marcha.',
  ],
  trouble: [
    'Arranca solo al simular: revisa cómo se comporta el paro cuando nadie lo aprieta.',
    'No se detiene con PARO apretado y MARCHA apretado a la vez: el paro debe mandar sobre todo lo demás.',
  ],
  questions: [
    '¿Por qué un paro de seguridad se cablea normalmente cerrado en lugar de normalmente abierto?',
    '¿Qué pasaría en una planta real si un cable del paro se desconecta?',
  ],
  scene(S) {
    S.note('COCINA INDUSTRIAL · Campana de extracción', 60, 40, 640);
    S.button('S1_MARCHA', '%I0.0', 150, 300);
    S.nc('S2_PARO', '%I0.1', 310, 300);
    S.add('motor', 'M1_VENTILADOR', '%Q0.0', 620, 290);
    S.lamp('H1_PILOTO', '%Q0.1', 900, 300);
  },
  reference(L) {
    L.coil('@M1_VENTILADOR', ['@S2_PARO', '@S1_MARCHA'], ['@S2_PARO', '@M1_VENTILADOR']);
    L.coil('@H1_PILOTO', ['@M1_VENTILADOR']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar tu campana como lo haría un cocinero. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la campana esté lista, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      { id: 'arranque', title: 'Arranque con un toque', say: 'Aprieta el botón verde MARCHA y suéltalo.', act: { press: 'S1_MARCHA' }, expect: { all: [{ sig: 'M1_VENTILADOR', is: true }, { sig: 'H1_PILOTO', is: true }] }, within: 2, ok: '¡Arrancó! El piloto verde también encendió.', fail: 'Apreté MARCHA y la campana no arrancó. Así no puedo cocinar.', note: 'Un toque breve de MARCHA debe ser suficiente para encender el ventilador y su piloto.', avoid: 'No debe necesitar que mantengas el botón apretado.' },
      { id: 'memoria', title: 'La marcha se queda', say: 'Ahora no toques nada. Mira dos segundos: ¿sigue girando?', act: { wait: 2 }, expect: { sig: 'M1_VENTILADOR', is: true }, within: 1, ok: '¡Sigue girando solito! Eso es lo que quiero.', fail: 'Soltaste el botón y se detuvo. Yo pedí que siguiera girando.', note: 'La marcha quedó memorizada: soltar MARCHA no apaga el ventilador.', avoid: 'No debe detenerse por soltar MARCHA.' },
      { id: 'paro', title: 'Paro de la campana', say: 'Aprieta el botón rojo PARO y suéltalo.', act: { press: 'S2_PARO' }, expect: { all: [{ sig: 'M1_VENTILADOR', is: false }, { sig: 'H1_PILOTO', is: false }] }, within: 2, ok: 'Apagado total. Así se hace.', fail: 'Apreté PARO y la campana sigue prendida. ¡Eso es peligroso!', note: 'PARO apaga ventilador y piloto de inmediato.', avoid: 'No debe seguir encendido tras PARO.' },
      { id: 'sin-rearranque', title: 'Sin arranques sorpresa', say: 'Espera dos segundos sin tocar nada. No debe volver a arrancar.', act: { wait: 2 }, expect: { sig: 'M1_VENTILADOR', is: false }, within: 1, ok: 'Quieta como debe ser. Nada de arranques sorpresa.', fail: '¡Se prendió sola! Eso asusta a cualquiera.', note: 'Soltar PARO no debe arrancar el ventilador; hace falta una nueva orden de MARCHA.', avoid: 'No debe rearrancar solo al soltar el paro.' },
      { id: 'prioridad', title: 'El paro manda sobre todo', say: 'Prueba difícil: mantén apretado PARO y, mientras tanto, aprieta MARCHA.', act: { all: [{ hold: 'S2_PARO', s: 4 }, { press: 'S1_MARCHA', after: 1.5 }] }, expect: { sig: 'M1_VENTILADOR', is: false }, within: 2, ok: 'El paro mandó. Con PARO apretado nadie arranca.', fail: '¡Arrancó con el PARO apretado! Eso es una falla de seguridad.', note: 'Con PARO apretado la marcha debe ser imposible.', avoid: 'Nunca debe arrancar mientras PARO esté apretado.' },
      { id: 'reinicio', title: 'Arranque tras la prueba difícil', say: 'Suelta todo y aprieta MARCHA otra vez para comprobar que todo sigue sano.', act: { press: 'S1_MARCHA' }, expect: { all: [{ sig: 'M1_VENTILADOR', is: true }, { sig: 'H1_PILOTO', is: true }] }, within: 2, ok: 'Funciona otra vez. Buen trabajo.', fail: 'Ya no arranca después de la prueba difícil. Algo quedó atorado.', note: 'Tras soltar todo, un nuevo toque de MARCHA debe arrancar normalmente.', avoid: 'No debe quedar bloqueado después de probar el paro.' },
      { id: 'cierre', title: 'Cierre en silencio', say: 'Para cerrar: aprieta PARO.', act: { press: 'S2_PARO' }, expect: { sig: 'M1_VENTILADOR', is: false }, within: 2, ok: 'Cocina en silencio. Prueba terminada.', fail: 'No apagó al final. La cocina se queda con ruido.', note: 'La práctica termina con el ventilador apagado.', avoid: 'No debe quedar encendido al terminar.' },
    ],
    rules: [],
  },
  variants: {
    // Sin prioridad de paro: con PARO apretado la marcha todavía arranca.
    'paro-sin-prioridad': { expectFail: true, program(L) { L.coil('@M1_VENTILADOR', ['@S2_PARO', '@S1_MARCHA'], ['@M1_VENTILADOR']); L.coil('@H1_PILOTO', ['@M1_VENTILADOR']); } },
  },
};
