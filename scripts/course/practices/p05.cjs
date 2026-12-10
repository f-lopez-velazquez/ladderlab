/* P05 · Torreta de estado de una máquina cortadora. Programa de referencia PRIVADO. */
module.exports = {
  id: 5,
  title: 'Torreta de estado de una máquina',
  level: 'Básico',
  time: 50,
  scenario: 'Taller de maquinado con una cortadora industrial. Una torreta luminosa y acústica de tres niveles avisa a los operadores en qué estado se encuentra el equipo.',
  objective: 'Señaliza con la torreta los estados de reposo, marcha y falla, bloqueando el arranque ante emergencias o sobrecargas.',
  goals: [
    'Con el termomagnético cerrado y sin fallas, la torreta muestra ámbar fijo indicando que la máquina está lista.',
    'Un toque en ARRANQUE pone el motor en marcha y la torreta cambia exclusivamente a verde fijo.',
    'Al pulsar PARO el motor se detiene y la torreta regresa a ámbar fijo sin rearranques imprevistos.',
    'Ante una emergencia o falla térmica, el motor se apaga y la torreta activa luz roja fija junto con la sirena.',
    'Al abrir el interruptor termomagnético se desenergiza la torreta y se apagan todas sus indicaciones.',
  ],
  concepts: ['Estados mutuamente excluyentes', 'Permisos en cadena', 'Señalización industrial', 'Seguridad con relé térmico'],
  roles: {
    QF1: 'Interruptor termomagnético principal que energiza el circuito de control.',
    E1: 'Pulsador de paro de emergencia tipo seta con contacto normalmente cerrado.',
    ARRANQUE: 'Pulsador normalmente abierto para poner en marcha el motor de corte.',
    PARO: 'Pulsador normalmente cerrado para detener el ciclo normal de corte.',
    FALLA_TERMICA: 'Interruptor que simula el disparo del relé térmico de protección.',
    M1: 'Contactor del motor trifásico de la máquina cortadora.',
    LUZ_ROJA: 'Luz roja de la torreta: señaliza condición de paro de emergencia o falla.',
    LUZ_AMBAR: 'Luz ámbar de la torreta: indica que la máquina está lista para arrancar.',
    LUZ_VERDE: 'Luz verde de la torreta: indica que el motor de corte está en marcha.',
    SIRENA: 'Sirena acústica de la torreta: alarma sonora durante fallas o emergencias.',
  },
  hints: [
    'Identifica las condiciones de cada estado: el ámbar exige máquina sana y parada, el verde requiere motor girando y el rojo manda cuando existe cualquier anomalía.',
    'Condiciona la bobina de marcha a que la máquina esté en condición de lista, asegurando que la auto-retención se interrumpa si salta la protección o la emergencia.',
    'Verifica que las tres luces nunca puedan encender al mismo tiempo y que al retirar la alimentación principal del termomagnético ninguna señal quede activa.',
  ],
  trouble: [
    'El motor arranca aun con la emergencia presionada: revisa si el contacto de emergencia interrumpe la alimentación de la marcha.',
    'La luz verde y la roja encienden simultáneamente: verifica la exclusión mutua entre el estado de marcha y el de falla.',
    'Al corregir una falla el motor arranca sin presionar el botón: comprueba que la memoria de marcha se haya desactivado por completo.',
  ],
  questions: [
    '¿Por qué las normas de seguridad prohíben que una máquina vuelva a arrancar sola al restablecer el paro de emergencia?',
    '¿Qué ventaja operativa ofrece una torreta de tres colores frente a un único foco piloto en el panel de control?',
    '¿Por qué el relé térmico debe cortar la orden de marcha además de accionar la alarma acústica y visual?',
  ],
  startState: 'Termomagnético cerrado, sin fallas y torreta en ámbar indicando máquina lista.',
  endState: 'Máquina en reposo seguro con motor apagado y torreta en ámbar esperando turno.',
  // Construcción del escenario físico
  scene(S) {
    S.note('MÁQUINA DE CORTE · Torreta de señalización y seguridad', 60, 40, 780);
    S.breaker('QF1', '%I0.0', 100, 260);
    S.estop('E1', '%I0.1', 230, 280);
    S.nc('PARO', '%I0.3', 370, 280);
    S.button('ARRANQUE', '%I0.2', 490, 280);
    S.switch('FALLA_TERMICA', '%I0.4', 610, 280);
    S.add('motor', 'M1', '%Q0.0', 760, 270);
    S.add('tower', 'TORRETA', '%Q0.1', 970, 220, {
      amberAddress: '%Q0.2',
      greenAddress: '%Q0.3',
      soundAddress: '%Q0.4',
    });
    S.sym('%Q0.1', 'LUZ_ROJA', 'Luz roja de la torreta: condición de falla o emergencia');
    S.sym('%Q0.2', 'LUZ_AMBAR', 'Luz ámbar de la torreta: máquina lista para el arranque');
    S.sym('%Q0.3', 'LUZ_VERDE', 'Luz verde de la torreta: corte en marcha');
    S.sym('%Q0.4', 'SIRENA', 'Sirena acústica de la torreta: alarma de seguridad');
  },

  // Programa de referencia privado
  reference(L) {
    L.coil(
      '@M1',
      ['@QF1', '@E1', '!@FALLA_TERMICA', '@PARO', '@ARRANQUE'],
      ['@QF1', '@E1', '!@FALLA_TERMICA', '@PARO', '@M1'],
    );
    L.coil('@LUZ_VERDE', ['@QF1', '@E1', '!@FALLA_TERMICA', '@M1']);
    L.coil('@LUZ_AMBAR', ['@QF1', '@E1', '!@FALLA_TERMICA', '!@M1']);
    L.coil('@LUZ_ROJA', ['@QF1', '!@E1'], ['@QF1', '@FALLA_TERMICA']);
    L.coil('@SIRENA', ['@QF1', '!@E1'], ['@QF1', '@FALLA_TERMICA']);
  },

  // Guion y reglas de El Supervisor
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar la torreta y la seguridad de la cortadora. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando tengas listo el cableado, pulsa SIMULAR y comenzamos las pruebas.',
    rules: [
      {
        id: 'luces-contradictorias',
        when: {
          all: [
            { sig: 'TORRETA', is: true },
            { sig: 'TORRETA.greenAddress', is: true },
          ],
        },
        say: '¡Rojo y verde encendidos a la vez! La torreta no puede dar señales contradictorias.',
        severity: 'danger',
        mood: 'angry',
        target: 'TORRETA',
      },
    ],
    steps: [
      {
        id: 'estado-lista',
        title: 'Máquina lista en reposo',
        say: 'Revisa la torreta con el interruptor arriba: debe alumbrar en ámbar fijo.',
        act: { wait: 1 },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA.amberAddress', is: true },
            { sig: 'TORRETA', is: false },
            { sig: 'TORRETA.greenAddress', is: false },
            { sig: 'TORRETA.soundAddress', is: false },
          ],
        },
        within: 2,
        ok: 'Ámbar firme. La máquina tiene permiso y espera turno.',
        fail: 'No prendió en ámbar. Si todo está sano, debe avisar que está lista.',
        note: 'Con el termomagnético cerrado y sin fallas, la torreta avisa que la cortadora está lista.',
        avoid: 'No deben encender las luces verde ni roja antes de arrancar.',
      },
      {
        id: 'arranque-normal',
        title: 'Arranque del motor',
        say: 'Aprieta el botón verde ARRANQUE y suéltalo.',
        act: { press: 'ARRANQUE' },
        expect: {
          all: [
            { sig: 'M1', is: true },
            { sig: 'TORRETA.greenAddress', is: true },
            { sig: 'TORRETA.amberAddress', is: false },
            { sig: 'TORRETA', is: false },
            { sig: 'TORRETA.soundAddress', is: false },
          ],
        },
        within: 2,
        ok: '¡Arrancó la cortadora y la torreta cambió a verde!',
        fail: 'Apreté ARRANQUE y la máquina no se movió en verde.',
        note: 'Al arrancar, el motor gira y la torreta muestra verde exclusivo para advertir corte en curso.',
        avoid: 'La luz ámbar debe apagarse de inmediato al pasar a verde.',
      },
      {
        id: 'memoria-corte',
        title: 'Corte continuo',
        say: 'No toques nada dos segundos. Mira si el motor sigue girando solo.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'M1', is: true },
            { sig: 'TORRETA.greenAddress', is: true },
          ],
        },
        within: 1,
        ok: 'El motor sigue girando y la torreta sigue en verde.',
        fail: 'Soltaste el botón y se apagó. Debe sostener la marcha.',
        note: 'El avance de corte se mantiene memorizado al soltar el pulsador.',
        avoid: 'El motor no debe detenerse sin una orden de paro o una falla.',
      },
      {
        id: 'paro-produccion',
        title: 'Paro normal',
        say: 'Aprieta el botón rojo PARO para terminar el corte.',
        act: { press: 'PARO' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA.amberAddress', is: true },
            { sig: 'TORRETA.greenAddress', is: false },
            { sig: 'TORRETA', is: false },
            { sig: 'TORRETA.soundAddress', is: false },
          ],
        },
        within: 2,
        ok: 'Motor detenido y la torreta regresó a ámbar. Excelente.',
        fail: 'Apreté PARO y la cortadora sigue zumbando.',
        note: 'El pulsador de paro detiene el motor y devuelve la máquina al estado de lista.',
        avoid: 'No debe quedar encendida la luz verde tras oprimir paro.',
      },
      {
        id: 'sin-rearranque-paro',
        title: 'Espera en reposo',
        say: 'Espera dos segundos sin tocar nada: debe quedarse quieta.',
        act: { wait: 2 },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA.amberAddress', is: true },
          ],
        },
        within: 1,
        ok: 'Quieta en ámbar. Nada de sustos.',
        fail: '¡Volvió a arrancar sola! Eso es un peligro.',
        note: 'Soltar el paro no debe reactivar el giro; hace falta un nuevo arranque.',
        avoid: 'La cortadora jamás debe arrancar sin intervención del operador.',
      },
      {
        id: 'rearranque-previo-emergencia',
        title: 'Poner en marcha de nuevo',
        say: 'Vuelve a apretar ARRANQUE para acelerar el disco.',
        act: { press: 'ARRANQUE' },
        expect: {
          all: [
            { sig: 'M1', is: true },
            { sig: 'TORRETA.greenAddress', is: true },
          ],
        },
        within: 2,
        ok: 'Corte en marcha y luz verde activa.',
        fail: 'No quiso arrancar para la prueba de seguridad.',
        note: 'La máquina debe responder normalmente cada vez que se encuentre lista.',
        avoid: 'No debe atorarse tras el ciclo de paro previo.',
      },
      {
        id: 'disparo-emergencia',
        title: 'Paro de emergencia',
        say: '¡Emergencia en el taller! Aplasta la seta roja E1.',
        act: { press: 'E1' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA', is: true },
            { sig: 'TORRETA.soundAddress', is: true },
            { sig: 'TORRETA.greenAddress', is: false },
            { sig: 'TORRETA.amberAddress', is: false },
          ],
        },
        within: 3,
        ok: '¡Cortó en seco! Luz roja y sirena avisando a todos.',
        fail: '¡Apreté la emergencia y no cortó la marcha ni sonó la alarma!',
        note: 'La seta de emergencia apaga el motor al instante y activa la advertencia visual y sonora.',
        avoid: 'El motor no debe tardar en frenar ni mantener luces de marcha.',
      },
      {
        id: 'bloqueo-bajo-emergencia',
        title: 'Intento con emergencia',
        say: 'Con la seta adentro, aprieta ARRANQUE a ver si se atreve.',
        act: { press: 'ARRANQUE' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA', is: true },
            { sig: 'TORRETA.soundAddress', is: true },
          ],
        },
        within: 2,
        ok: 'Bien hecho: la máquina no se mueve con la seta metida.',
        fail: '¡Arrancó con la emergencia puesta! Falla gravísima.',
        note: 'La orden de arranque debe quedar inhabilitada mientras la emergencia esté presente.',
        avoid: 'Nunca debe permitirse giro alguno con la seta de seguridad activada.',
      },
      {
        id: 'desenclavar-emergencia',
        title: 'Girar y liberar la seta',
        say: 'Gira la seta de emergencia para liberarla.',
        act: { release: 'E1' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA', is: false },
            { sig: 'TORRETA.soundAddress', is: false },
            { sig: 'TORRETA.amberAddress', is: true },
          ],
        },
        within: 2,
        ok: 'Alarma apagada, torreta en ámbar y el motor quieto.',
        fail: 'Al soltar la seta no regresó a ámbar o arrancó sola.',
        note: 'Desenclavar la seta retira la alarma sonora y roja, regresando la cortadora al reposo listo.',
        avoid: 'El motor no debe volver a girar por el simple hecho de desenclavar la seta.',
      },
      {
        id: 'arranque-para-termico',
        title: 'Arrancar para prueba térmica',
        say: 'Aprieta ARRANQUE otra vez para probar la protección del motor.',
        act: { press: 'ARRANQUE' },
        expect: {
          all: [
            { sig: 'M1', is: true },
            { sig: 'TORRETA.greenAddress', is: true },
          ],
        },
        within: 2,
        ok: 'Verde en torreta y disco girando.',
        fail: 'No arrancó para la prueba del relevador térmico.',
        note: 'El circuito debe quedar habilitado para reiniciar el trabajo una vez despejada la alarma.',
        avoid: 'No debe requerir maniobras adicionales tras liberar la emergencia.',
      },
      {
        id: 'disparo-termico',
        title: 'Sobrecarga del motor',
        say: 'Gira el selector FALLA_TERMICA para simular sobrecarga.',
        act: { toggle: 'FALLA_TERMICA' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA', is: true },
            { sig: 'TORRETA.soundAddress', is: true },
            { sig: 'TORRETA.greenAddress', is: false },
            { sig: 'TORRETA.amberAddress', is: false },
          ],
        },
        within: 2,
        ok: '¡Térmico botado! La cortadora paró, suena la sirena y brilla el rojo.',
        fail: 'Saltó la protección y el motor siguió girando como si nada.',
        note: 'La sobrecarga desconecta el contactor y pone la torreta en rojo con sirena de advertencia.',
        avoid: 'El motor no debe permanecer energizado con el térmico abierto.',
      },
      {
        id: 'bloqueo-bajo-termico',
        title: 'Intento con motor sobrecalentado',
        say: 'Aprieta ARRANQUE mientras dura la falla térmica.',
        act: { press: 'ARRANQUE' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA', is: true },
            { sig: 'TORRETA.soundAddress', is: true },
          ],
        },
        within: 2,
        ok: 'Protegido. No deja encender un motor sobrecalentado.',
        fail: '¡Encendió con falla térmica! Se va a quemar el devanado.',
        note: 'Mientras persista la condición de sobrecarga el arranque debe quedar totalmente bloqueado.',
        avoid: 'No debe autorizarse giro hasta que el relevador se restablezca.',
      },
      {
        id: 'restablecer-termico',
        title: 'Enfriar y restablecer',
        say: 'Regresa el selector FALLA_TERMICA a su posición normal.',
        act: { toggleOff: 'FALLA_TERMICA' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA', is: false },
            { sig: 'TORRETA.soundAddress', is: false },
            { sig: 'TORRETA.amberAddress', is: true },
          ],
        },
        within: 2,
        ok: 'Térmico restablecido. Silencio en el taller y ámbar encendido.',
        fail: 'Al normalizar el térmico no volvió el estado de lista en ámbar.',
        note: 'Al enfriarse y rearmar la protección térmica, cesa la alarma y regresa el estado de lista.',
        avoid: 'La máquina debe quedar a la espera del botón sin arrancar por su cuenta.',
      },
      {
        id: 'corte-termomagnetico',
        title: 'Desconexión del interruptor',
        say: 'Baja la palanca del termomagnético QF1 para desenergizar.',
        act: { toggleOff: 'QF1' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA', is: false },
            { sig: 'TORRETA.amberAddress', is: false },
            { sig: 'TORRETA.greenAddress', is: false },
            { sig: 'TORRETA.soundAddress', is: false },
          ],
        },
        within: 2,
        ok: 'Termomagnético abajo: todo apagado, como debe ser.',
        fail: 'Abrí el interruptor y la torreta sigue encendida.',
        note: 'El interruptor general corta la alimentación de todo el circuito, apagando mandos y pilotos.',
        avoid: 'Ningún foco o actuador debe retener energía si el interruptor principal está abierto.',
      },
      {
        id: 'cierre-seguro',
        title: 'Restablecer suministro',
        say: 'Sube de nuevo la palanca de QF1 para dejar la máquina lista.',
        act: { toggle: 'QF1' },
        expect: {
          all: [
            { sig: 'M1', is: false },
            { sig: 'TORRETA.amberAddress', is: true },
            { sig: 'TORRETA', is: false },
            { sig: 'TORRETA.greenAddress', is: false },
            { sig: 'TORRETA.soundAddress', is: false },
          ],
        },
        within: 2,
        ok: 'Volvió el ámbar de lista. Máquina impecable y segura.',
        fail: 'No encendió en ámbar al reconectar el termomagnético.',
        note: 'Al rearmar el interruptor principal con el circuito despejado, la torreta vuelve al ámbar fijo.',
        avoid: 'No debe arrancar el motor de golpe al subir el interruptor.',
      },
    ],
  },

  // Variantes saboteadas para verificación de trampas
  variants: {
    'ignora-emergencia': {
      expectShout: 'estop',
      program(L) {
        L.coil(
          '@M1',
          ['@QF1', '!@FALLA_TERMICA', '@PARO', '@ARRANQUE'],
          ['@QF1', '!@FALLA_TERMICA', '@PARO', '@M1'],
        );
        L.coil('@LUZ_VERDE', ['@QF1', '@E1', '!@FALLA_TERMICA', '@M1']);
        L.coil('@LUZ_AMBAR', ['@QF1', '@E1', '!@FALLA_TERMICA', '!@M1']);
        L.coil('@LUZ_ROJA', ['@QF1', '!@E1'], ['@QF1', '@FALLA_TERMICA']);
        L.coil('@SIRENA', ['@QF1', '!@E1'], ['@QF1', '@FALLA_TERMICA']);
      },
    },
    'luces-contradictorias': {
      expectShout: 'luces-contradictorias',
      program(L) {
        L.coil(
          '@M1',
          ['@QF1', '@E1', '!@FALLA_TERMICA', '@PARO', '@ARRANQUE'],
          ['@QF1', '@E1', '!@FALLA_TERMICA', '@PARO', '@M1'],
        );
        L.coil('@LUZ_VERDE', ['@QF1', '@M1']);
        L.coil('@LUZ_AMBAR', ['@QF1', '!@M1']);
        L.coil('@LUZ_ROJA', ['@QF1', '!@E1'], ['@QF1', '@FALLA_TERMICA'], ['@QF1', '@M1']);
        L.coil('@SIRENA', ['@QF1', '!@E1'], ['@QF1', '@FALLA_TERMICA']);
      },
    },
  },
};
