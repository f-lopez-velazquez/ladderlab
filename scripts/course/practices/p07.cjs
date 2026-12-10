/* P07 · Extractor de una cabina de pintura. Programa de referencia PRIVADO. */
module.exports = {
  id: 7,
  title: 'Extractor de una cabina de pintura',
  level: 'Intermedio',
  time: 60,
  scenario: 'En un taller de carrocería, la cabina de pintura requiere ventilación forzada para evacuar la niebla y renovar el aire mientras el operario aplica pintura.',
  objective: 'Condicionar el rociado a la ventilación de la cabina y mantener la extracción activa durante seis segundos tras terminar de pintar.',
  goals: [
    'Con la puerta cerrada y la pistola activada, el extractor arranca de forma inmediata.',
    'El piloto verde de rociado permitido sólo enciende si el extractor está en marcha y la puerta permanece cerrada.',
    'Al soltar la pistola, el extractor y su piloto continúan funcionando durante 6 segundos antes de detenerse.',
    'Si la pistola vuelve a activarse durante los 6 segundos de retardo, el extractor continúa operando sin interrupción.',
    'Si la puerta de la cabina se abre mientras la pistola está activa, suena la alarma y el extractor sigue en marcha.',
  ],
  concepts: ['Retardo a la desconexión', 'Permisos de seguridad', 'Alarma por intrusión'],
  roles: {
    PISTOLA: 'Gatillo o interruptor de la pistola de pintura: vale 1 cuando el pintor está aplicando pintura.',
    PUERTA_CERRADA: 'Interruptor detector de cabina cerrada: vale 1 cuando la puerta está cerrada herméticamente.',
    EXTRACTOR: 'Contactor del motor extractor para evacuación continua del aire en la cabina de pintura.',
    ROCIADO_PERMITIDO: 'Piloto verde que autoriza al pintor a rociar cuando la extracción opera y la cabina está cerrada.',
    EXTRACCION: 'Piloto indicador azul que señala marcha activa en el motor de extracción de la cabina.',
    ALARMA: 'Sirena acústica de advertencia: avisa si se abre la puerta de la cabina mientras se está pintando.',
  },
  hints: [
    'Identifica qué condiciones deben coincidir para autorizar el arranque del extractor y qué debe ocurrir al interrumpir la orden de pintura.',
    'Distingue entre la señal de marcha inmediata, el conteo de tiempo para el apagado retardado y la condición que enciende el piloto de permiso.',
    'Comprueba cómo debe comportarse la alarma si se abre la puerta mientras se rocía y qué pasa con el extractor si se vuelve a pintar durante el retardo.',
  ],
  trouble: [
    'El extractor se apaga en seco al soltar la pistola: revisa si el retardo a la desconexión sostiene la salida durante los seis segundos requeridos.',
    'El piloto verde enciende con la puerta abierta: verifica que la autorización de rociado exija al mismo tiempo la ventilación y la puerta cerrada.',
    'La alarma suena con la pistola en reposo: comprueba que la advertencia acústica sólo responda cuando se abra la puerta en pleno rociado.',
  ],
  questions: [
    '¿Por qué en una cabina de pintura real es indispensable mantener la extracción activa unos segundos después de que el pintor deja de rociar?',
    '¿Qué riesgos representa para el personal del taller abrir la cabina de pintura mientras la pistola sigue aplicando producto?',
    '¿Por qué una nueva orden de pintura durante el tiempo de purga debe cancelar la espera sin apagar ni detener el extractor?',
  ],
  startState: 'Cabina en reposo con puerta abierta, extractor detenido y pistola sin accionar.',
  endState: 'Cabina con puerta cerrada, extractor apagado tras la purga y todas las salidas en reposo.',
  scene(S) {
    S.note('CABINA DE PINTURA · Extractor y control de vapores', 60, 40, 680);
    S.switch('PISTOLA', '%I0.0', 120, 260);
    S.switch('PUERTA_CERRADA', '%I0.1', 120, 440);
    S.add('motor', 'EXTRACTOR', '%Q0.0', 480, 320);
    S.lamp('ROCIADO_PERMITIDO', '%Q0.1', 780, 260, '#43a047');
    S.lamp('EXTRACCION', '%Q0.2', 780, 440, '#1e88e5');
    S.add('buzzer', 'ALARMA', '%Q0.3', 1040, 320);
  },
  reference(L) {
    L.tof('T1.0', [['@PISTOLA']], 6000);
    L.coil('@EXTRACTOR', ['T1.0']);
    L.coil('@EXTRACCION', ['@EXTRACTOR']);
    L.coil('@ROCIADO_PERMITIDO', ['@EXTRACTOR', '@PUERTA_CERRADA']);
    L.coil('@ALARMA', ['@PISTOLA', '!@PUERTA_CERRADA']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a revisar tu extractor de cabina para que el aire circule como debe ser. Sígueme el paso.',
    ready: 'Cuando la cabina esté lista, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      { id: 'cabina-abierta', title: 'Inspección con puerta abierta', say: 'Revisa la cabina con la puerta abierta. No debe haber alarmas ni nada encendido.', act: { none: true }, expect: { all: [{ sig: 'PUERTA_CERRADA', is: false }, { sig: 'EXTRACTOR', is: false }, { sig: 'ROCIADO_PERMITIDO', is: false }, { sig: 'ALARMA', is: false }] }, within: 2, ok: 'Cabina en calma y sin ruidos raros.', fail: 'Hay señales activas con la cabina abierta y vacía.', note: 'En reposo y con la puerta abierta, la planta debe permanecer completamente apagada.', avoid: 'No debe sonar la alarma ni encender ningún piloto.' },
      { id: 'cierre-puerta', title: 'Cierre de la cabina', say: 'Cierra la puerta de la cabina de pintura.', act: { toggle: 'PUERTA_CERRADA' }, expect: { all: [{ sig: 'PUERTA_CERRADA', is: true }, { sig: 'EXTRACTOR', is: false }, { sig: 'ROCIADO_PERMITIDO', is: false }] }, within: 2, ok: 'Puerta asegurada. Lista para trabajar.', fail: 'Cerré la puerta y algo arrancó antes de tiempo.', note: 'Cerrar la puerta prepara la cabina, pero no debe arrancar el extractor por sí solo.', avoid: 'No debe arrancar el extractor sólo por cerrar la puerta.' },
      { id: 'arranque-extractor', title: 'Arranque al rociar', say: 'Acciona la pistola de pintura.', act: { toggle: 'PISTOLA' }, expect: { all: [{ sig: 'EXTRACTOR', is: true }, { sig: 'ROCIADO_PERMITIDO', is: true }, { sig: 'EXTRACCION', is: true }, { sig: 'ALARMA', is: false }] }, within: 2, ok: '¡Arrancó el extractor y el piloto verde autoriza a pintar!', fail: 'Accioné la pistola y el extractor no arrancó de inmediato.', note: 'Con la puerta cerrada y la pistola activa, la extracción y el permiso de rociado encienden al instante.', avoid: 'No debe tardar en arrancar ni pintar sin ventilación.' },
      { id: 'marcha-estable', title: 'Ventilación continua', say: 'No toques nada dos segundos. Confirma que la ventilación sigue firme.', act: { wait: 2 }, expect: { all: [{ sig: 'EXTRACTOR', is: true }, { sig: 'ROCIADO_PERMITIDO', is: true }] }, within: 1, ok: 'Ventilación constante y pintura pareja.', fail: 'El extractor se detuvo a medio rociado.', note: 'Mientras la pistola siga activa y la puerta cerrada, el proceso debe mantenerse continuo.', avoid: 'No debe haber interrupciones durante la aplicación de pintura.' },
      { id: 'alarma-puerta', title: 'Puerta abierta durante rociado', say: 'Prueba de seguridad: con la pistola activa, abre la puerta.', act: { toggleOff: 'PUERTA_CERRADA' }, expect: { all: [{ sig: 'ALARMA', is: true }, { sig: 'ROCIADO_PERMITIDO', is: false }, { sig: 'EXTRACTOR', is: true }] }, within: 2, ok: '¡Sonó la alarma, quitó el permiso verde y el extractor sigue!', fail: 'Abrí la puerta pintando y no chilló la alarma o se paró el extractor.', note: 'Abrir la puerta mientras se rocía debe encender la alarma y retirar el permiso, pero el extractor debe seguir funcionando.', avoid: 'No debe detenerse el extractor ni dejar de alertar con la alarma.' },
      { id: 'restaura-puerta', title: 'Restablecer el cierre', say: 'Vuelve a cerrar la puerta de la cabina.', act: { toggle: 'PUERTA_CERRADA' }, expect: { all: [{ sig: 'ALARMA', is: false }, { sig: 'ROCIADO_PERMITIDO', is: true }, { sig: 'EXTRACTOR', is: true }] }, within: 2, ok: 'Alarma silenciada y permiso verde restablecido.', fail: 'Se cerró la puerta y la alarma siguió sonando o no volvió el permiso.', note: 'Al cerrar la puerta se normaliza la operación de pintura.', avoid: 'No debe quedar la alarma pegada tras cerrar la puerta.' },
      { id: 'inicio-purga', title: 'Corte de pintura e inicio de purga', say: 'Suelta la pistola de pintura.', act: { toggleOff: 'PISTOLA' }, expect: { all: [{ sig: 'EXTRACTOR', is: true }, { sig: 'EXTRACCION', is: true }] }, within: 2, ok: 'Pistola en reposo y el extractor continúa para purgar vapores.', fail: 'Solté la pistola y el extractor se apagó de golpe.', note: 'Al terminar de rociar, el extractor debe continuar funcionando para evacuar la nube de vapores.', avoid: 'No debe apagarse el extractor inmediatamente al soltar la pistola.' },
      { id: 'purga-tres-segundos', title: 'Evacuación de vapores en curso', say: 'Espera tres segundos. El extractor debe seguir evacuando niebla.', act: { wait: 3 }, expect: { sig: 'EXTRACTOR', is: true }, within: 1, ok: 'A mitad de camino y el extractor sigue sacando nube.', fail: 'El extractor se detuvo antes de cumplir el tiempo de evacuación.', note: 'Durante el intervalo de retardo el extractor debe mantener la extracción sin pausas.', avoid: 'No debe cortar la extracción antes de los seis segundos.' },
      { id: 'fin-purga', title: 'Apagado tras seis segundos', say: 'Espera cuatro segundos más para que concluya el retardo total.', act: { wait: 4 }, expect: { all: [{ sig: 'EXTRACTOR', is: false }, { sig: 'ROCIADO_PERMITIDO', is: false }, { sig: 'EXTRACCION', is: false }] }, within: 2, ok: 'Cabina purgada y extractor detenido a tiempo. ¡Excelente!', fail: 'Pasaron los seis segundos y el extractor no se detuvo.', note: 'Cumplidos los seis segundos desde que se soltó la pistola, el extractor debe detenerse automáticamente.', avoid: 'No debe quedarse el extractor encendido indefinidamente.' },
      { id: 'nuevo-ciclo', title: 'Nuevo rociado', say: 'Vuelve a accionar la pistola para probar el reenganche.', act: { toggle: 'PISTOLA' }, expect: { all: [{ sig: 'EXTRACTOR', is: true }, { sig: 'ROCIADO_PERMITIDO', is: true }] }, within: 2, ok: 'El extractor respondió al instante otra vez.', fail: 'No volvió a arrancar con una nueva pasada de pintura.', note: 'El sistema debe estar listo para arrancar de inmediato tras un ciclo previo.', avoid: 'No debe requerir reinicio manual para volver a operar.' },
      { id: 'soltar-para-reenganche', title: 'Soltar para iniciar retardo', say: 'Suelta la pistola para que empiece a correr el retardo.', act: { toggleOff: 'PISTOLA' }, expect: { sig: 'EXTRACTOR', is: true }, within: 2, ok: 'Arrancó el conteo de purga con el extractor en marcha.', fail: 'Se apagó el extractor al soltar la pistola.', note: 'Inicia un nuevo ciclo de retardo al desconectar la pistola.', avoid: 'No debe apagarse al soltar.' },
      { id: 'espera-parcial', title: 'Espera parcial de dos segundos', say: 'Espera dos segundos sin tocar nada.', act: { wait: 2 }, expect: { sig: 'EXTRACTOR', is: true }, within: 1, ok: 'Extractor corriendo durante la espera.', fail: 'El extractor no aguantó los dos segundos.', note: 'El extractor sigue en marcha mientras transcurre el retardo.', avoid: 'No debe cortarse prematuramente.' },
      { id: 'reenganche-sin-corte', title: 'Reenganche durante el retardo', say: 'Activa la pistola antes de los seis segundos: no debe haber corte.', act: { toggle: 'PISTOLA' }, expect: { all: [{ sig: 'EXTRACTOR', is: true }, { sig: 'ROCIADO_PERMITIDO', is: true }] }, within: 2, ok: '¡Reenganche perfecto! El extractor siguió sin pestañear.', fail: 'Hubo corte o titubeo en el extractor al reenganchar.', note: 'Accionar la pistola durante el tiempo de purga debe cancelar el retardo y mantener la marcha continua.', avoid: 'No debe apagarse ni reiniciar con corte la ventilación.' },
      { id: 'suelta-final', title: 'Fin de la jornada', say: 'Suelta la pistola de pintura.', act: { toggleOff: 'PISTOLA' }, expect: { sig: 'EXTRACTOR', is: true }, within: 2, ok: 'Pistola libre, última purga iniciada.', fail: 'Se cortó antes de tiempo al soltar.', note: 'Comienza la última purga para dejar el ambiente limpio.', avoid: 'No debe apagarse en seco.' },
      { id: 'espera-cierre', title: 'Purga final y reposo', say: 'Espera siete segundos a que termine la purga y todo quede quieto.', act: { wait: 7 }, expect: { all: [{ sig: 'EXTRACTOR', is: false }, { sig: 'ROCIADO_PERMITIDO', is: false }, { sig: 'EXTRACCION', is: false }, { sig: 'ALARMA', is: false }] }, within: 2, ok: 'Cabina limpia, aire despejado y planta en reposo. ¡Prueba superada!', fail: 'La cabina no quedó en reposo tras los siete segundos.', note: 'El ciclo concluye con todos los equipos detenidos y listos para el siguiente turno.', avoid: 'No debe quedar ningún actuador encendido al terminar.' },
    ],
    rules: [
      {
        id: 'rocia-sin-extraccion',
        when: { all: [{ sig: 'PISTOLA', is: true }, { sig: 'EXTRACTOR', is: false }] },
        for: 0.5,
        say: '¡Estás rociando con el extractor apagado! ¡La cabina necesita ventilación continua!',
        severity: 'danger',
        mood: 'angry',
        target: 'EXTRACTOR',
      },
    ],
  },
  variants: {
    // Extractor sin retardo: se apaga de golpe al soltar la pistola.
    'apaga-con-pistola': {
      expectFail: true,
      program(L) {
        L.coil('@EXTRACTOR', ['@PISTOLA']);
        L.coil('@EXTRACCION', ['@EXTRACTOR']);
        L.coil('@ROCIADO_PERMITIDO', ['@EXTRACTOR', '@PUERTA_CERRADA']);
        L.coil('@ALARMA', ['@PISTOLA', '!@PUERTA_CERRADA']);
      },
    },
  },
};
