// Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
// plant.game_track · public/plant-engine.js:10, public/plant-engine.js:1451-1456, public/plant-engine.js:2238-2250
plant.game_track = {
  title: 'Pista de carrera: avance, meta y retorno',
  what: 'Mueve un móvil de forma continua hacia la meta, reporta los extremos con sensores y restablece el origen con una orden de reinicio.',
  how: [
    'La salida principal (%Q) desplaza el móvil a lo largo de la pista hacia la meta.',
    'La orden de inversión o reinicio (%Q) devuelve el móvil al origen inmediatamente.',
    'Los sensores de origen y final (%I) detectan cuándo el móvil está en 0% o 100%.',
  ],
  warn: [
    'Al llegar a la meta el móvil se detiene; no sobrepasa la longitud de la pista.',
  ],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 40, y: 20, w: 70, h: 80, label: 'Marcha', address: '%I0.0' },
    { id: 'btn', type: 'button_no', x: 140, y: 20, w: 70, h: 80, label: 'Reiniciar', address: '%I0.1' },
    { id: 'lamp', type: 'lamp', x: 480, y: 20, w: 70, h: 80, label: 'Llegada', address: '%Q0.2' },
    { id: 'track', type: 'game_track', x: 40, y: 130, w: 520, h: 110, label: 'Pista', address: '%Q0.0', reverseAddress: '%Q0.1', lowAddress: '%I0.2', highAddress: '%I0.3', travel: 4 },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.3']] },
    { out: '%Q0.1', terms: [['%I0.1']] },
    { out: '%Q0.2', terms: [['%I0.3']] },
  ],
  timeline: [
    { at: 0, say: 'El móvil reposa en el origen con el sensor de inicio activo.', focus: 'track' },
    { at: 1.5, act: { toggle: 'sw' }, say: 'Activamos la orden de marcha: el móvil avanza de forma continua hacia la meta.', focus: 'track' },
    { at: 6, say: 'Al cruzar la meta, el sensor de llegada detiene la marcha y enciende el piloto.', focus: 'lamp' },
    { at: 7.5, act: { toggleOff: 'sw' }, say: 'Apagamos la orden de marcha para preparar el reinicio del móvil.', focus: 'sw' },
    { at: 9, act: { press: 'btn' }, say: 'El botón de reinicio activa la segunda salida y devuelve el móvil al origen.', focus: 'btn' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3.5, obj: 'track', key: 'position', op: '>=', value: 0.4 },
    { at: 6, sig: '%Q0.2', value: true },
    { at: 6, obj: 'track', key: 'position', op: '>=', value: 0.99 },
    { at: 10, obj: 'track', key: 'position', op: '<=', value: 0.01 },
  ],
};

// plant.game_gate · public/plant-engine.js:11, public/plant-engine.js:1451-1456, public/plant-engine.js:2248
plant.game_gate = {
  title: 'Compuerta de caja fuerte: apertura y retorno',
  what: 'Abre un cerrojo circular motorizado mientras su salida permanece activa y se cierra por retroceso al desactivarla, con sensores de posición.',
  how: [
    'La salida (%Q) acciona el mecanismo para abrir la compuerta progresivamente.',
    'Al desactivar la salida (%Q), el cerrojo retrocede solo hasta el cierre total.',
    'Los sensores (%I) informan de compuerta cerrada en origen y abierta al final.',
  ],
  warn: [
    'Si se corta la señal antes de terminar la carrera, la compuerta comenzará a cerrarse.',
  ],
  duration: 11,
  scene: [
    { id: 'sw', type: 'switch', x: 40, y: 35, w: 70, h: 80, label: 'Abrir', address: '%I0.0' },
    { id: 'gate', type: 'game_gate', x: 190, y: 25, w: 220, h: 220, label: 'Compuerta', address: '%Q0.0', lowAddress: '%I0.1', highAddress: '%I0.2', travel: 3 },
    { id: 'lamp_o', type: 'lamp', x: 480, y: 35, w: 70, h: 80, label: 'Abierta', address: '%Q0.1' },
    { id: 'lamp_c', type: 'lamp', x: 480, y: 145, w: 70, h: 80, label: 'Cerrada', address: '%Q0.2' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
    { out: '%Q0.1', terms: [['%I0.2']] },
    { out: '%Q0.2', terms: [['%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'La compuerta inicia completamente cerrada y el sensor activa el piloto de cierre.', focus: 'gate' },
    { at: 1.5, act: { toggle: 'sw' }, say: 'Activamos la orden de apertura: el mecanismo gira y abre el acceso.', focus: 'sw' },
    { at: 5, say: 'Al llegar al tope de apertura, el sensor superior confirma la apertura.', focus: 'lamp_o' },
    { at: 6.5, act: { toggleOff: 'sw' }, say: 'Desactivamos la orden: la compuerta se cierra sola por retroceso automático.', focus: 'gate' },
    { at: 9.5, say: 'La compuerta recupera el cierre total y el sensor inferior vuelve a encenderse.', focus: 'lamp_c' },
  ],
  checks: [
    { at: 1, sig: '%Q0.2', value: true },
    { at: 1, obj: 'gate', key: 'position', op: '<=', value: 0.01 },
    { at: 5, sig: '%Q0.1', value: true },
    { at: 5, obj: 'gate', key: 'position', op: '>=', value: 0.99 },
    { at: 10, sig: '%Q0.2', value: true },
    { at: 10, obj: 'gate', key: 'position', op: '<=', value: 0.01 },
  ],
};

// plant.game_signal · public/plant-engine.js:12, public/plant-engine.js:780-784, public/plant-engine.js:2225
plant.game_signal = {
  title: 'Panel de resultado: aviso visual y acústico',
  what: 'Muestra una figura luminosa y reproduce un tono cuando el autómata confirma una jugada o condición ganadora.',
  how: [
    'Se controla mediante una única salida digital (%Q) asignada en el programa.',
    'Permite seleccionar figuras como estrella, diamante, rayo o corazón.',
    'El autómata decide cuándo activarlo; el panel únicamente expone el veredicto.',
  ],
  warn: [
    'No calcula puntuación ni evalúa reglas; sólo responde a la señal que recibe.',
  ],
  duration: 9,
  scene: [
    { id: 'sw', type: 'switch', x: 60, y: 90, w: 80, h: 90, label: 'Victoria', address: '%I0.0' },
    { id: 'sig', type: 'game_signal', x: 260, y: 75, w: 240, h: 120, label: 'Premio', address: '%Q0.0', arcadeGlyph: 'star', arcadeEffect: 'pulse' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
  ],
  timeline: [
    { at: 0, say: 'El panel de resultado espera en reposo la señal de confirmación de la lógica.', focus: 'sig' },
    { at: 1.5, act: { toggle: 'sw' }, say: 'El programa detecta el acierto y excita la salida conectada al panel.', focus: 'sw' },
    { at: 4, say: 'El panel se ilumina con su figura animada y emite el tono asignado.', focus: 'sig' },
    { at: 6.5, act: { toggleOff: 'sw' }, say: 'Al apagarse la orden, el panel queda en silencio y listo para la siguiente jugada.', focus: 'sig' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3, sig: '%Q0.0', value: true },
    { at: 3, obj: 'sig', key: 'active', value: true },
    { at: 8, sig: '%Q0.0', value: false },
    { at: 8, obj: 'sig', key: 'active', value: false },
  ],
};

// plant.game_pad · public/plant-engine.js:13-21, public/plant-engine.js:337, public/plant-engine.js:1478
plant.game_pad = {
  title: 'Tecla luminosa: pulsador con luz integrada',
  what: 'Combina una superficie amplia de contacto como entrada digital con una luz testigo gobernada por una salida independiente.',
  how: [
    'Su pulsación envía una señal de entrada (%I) mientras el operador la presiona.',
    'La luz interna se conecta a una salida (%Q) para confirmar turnos o acciones.',
    'Facilita crear tableros de respuesta rápida o pulsadores de confirmación.',
  ],
  warn: [
    'La luz no enciende sola al oprimirla; requiere ser activada por el programa.',
  ],
  duration: 11,
  scene: [
    { id: 'pad', type: 'game_pad', x: 120, y: 65, w: 140, h: 140, label: 'Tecla %I0.0', address: '%I0.0', lightAddress: '%Q0.0' },
    { id: 'btn_rst', type: 'button_no', x: 380, y: 85, w: 90, h: 100, label: 'Reset %I0.1', address: '%I0.1' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.1'], ['%Q0.0', '!%I0.1']] },
  ],
  timeline: [
    { at: 0, say: 'La tecla luminosa reúne entrada por pulsación y señalización visual independiente.', focus: 'pad' },
    { at: 1.5, act: { press: 'pad' }, say: 'Al pulsar la tecla se genera la entrada %I0.0, activando la memoria en el autómata.', focus: 'pad' },
    { at: 3.5, say: 'La salida %Q0.0 queda enclavada y enciende la lámpara interior de la tecla.', focus: 'pad' },
    { at: 6.5, act: { press: 'btn_rst' }, say: 'Pulsamos el botón de reinicio para cortar la memoria y apagar la tecla.', focus: 'btn_rst' },
    { at: 8.5, say: 'La tecla queda apagada y disponible para la siguiente pulsación.', focus: 'pad' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 2, sig: '%Q0.0', value: true },
    { at: 5, sig: '%Q0.0', value: true },
    { at: 7.5, sig: '%Q0.0', value: false },
  ],
};

// plant.game_cell · public/plant-engine.js:22-30, public/plant-engine.js:338, public/plant-engine.js:1478
plant.game_cell = {
  title: 'Casilla de juego: selección táctil con marca X u O',
  what: 'Casilla interactiva que emite un pulso al tocarla y muestra la marca gráfica X u O según la salida activada por el autómata.',
  how: [
    'Al oprimir la casilla genera una señal (%I) para registrar la selección.',
    'La dirección xAddress (%Q) muestra la cruz al recibir un 1 lógico.',
    'La dirección oAddress (%Q) dibuja el círculo para el segundo participante.',
  ],
  warn: [
    'Activar ambas salidas simultáneamente produce conflicto gráfico en la casilla.',
  ],
  duration: 12,
  scene: [
    { id: 'sw', type: 'switch', x: 50, y: 85, w: 80, h: 90, label: 'Turno O', address: '%I0.1' },
    { id: 'cell', type: 'game_cell', x: 230, y: 65, w: 140, h: 140, label: 'Casilla', address: '%I0.0', xAddress: '%Q0.0', oAddress: '%Q0.1' },
    { id: 'btn_rst', type: 'button_no', x: 450, y: 85, w: 80, h: 90, label: 'Limpiar', address: '%I0.2' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0', '!%I0.1', '!%I0.2'], ['%Q0.0', '!%I0.2']] },
    { out: '%Q0.1', terms: [['%I0.0', '%I0.1', '!%I0.2'], ['%Q0.1', '!%I0.2']] },
  ],
  timeline: [
    { at: 0, say: 'La casilla inicia vacía esperando la selección de los jugadores.', focus: 'cell' },
    { at: 1.5, act: { press: 'cell' }, say: 'Con el selector en modo X, pulsamos la casilla y el autómata fija la cruz.', focus: 'cell' },
    { at: 4, act: { press: 'btn_rst' }, say: 'El botón de limpieza borra la marca registrada en el autómata.', focus: 'btn_rst' },
    { at: 6, act: { toggle: 'sw' }, say: 'Cambiamos el selector al modo O para el turno del siguiente jugador.', focus: 'sw' },
    { at: 7.5, act: { press: 'cell' }, say: 'Al pulsar nuevamente la casilla, el autómata dibuja el círculo.', focus: 'cell' },
    { at: 10, say: 'La casilla queda marcada con O hasta el próximo reinicio de la partida.', focus: 'cell' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 1, sig: '%Q0.1', value: false },
    { at: 2.5, sig: '%Q0.0', value: true },
    { at: 5, sig: '%Q0.0', value: false },
    { at: 8.5, sig: '%Q0.1', value: true },
    { at: 8.5, sig: '%Q0.0', value: false },
  ],
};

// plant.score_display · public/plant-engine.js:31-38, public/plant-engine.js:339, public/plant-engine.js:592-593
plant.score_display = {
  title: 'Marcador digital: visualización de cuenta de juego',
  what: 'Pantalla numérica que refleja en tiempo real el valor de un contador interno del autómata para seguir puntos o ciclos.',
  how: [
    'Se enlaza asignándole la dirección del contador deseado, como C0 o C1.',
    'Muestra las variaciones que producen las instrucciones de conteo CTU o CTD.',
    'Permite supervisar el avance de metas y recetas directamente en el panel.',
  ],
  warn: [
    'Es un visualizador pasivo: no altera el valor del contador por sí mismo.',
  ],
  duration: 11,
  scene: [
    { id: 'btn_p', type: 'button_no', x: 40, y: 35, w: 80, h: 90, label: 'Punto %I0.0', address: '%I0.0' },
    { id: 'btn_r', type: 'button_no', x: 40, y: 145, w: 80, h: 90, label: 'Reset %I0.1', address: '%I0.1' },
    { id: 'score', type: 'score_display', x: 180, y: 70, w: 220, h: 120, label: 'Marcador', address: 'C0' },
    { id: 'lamp', type: 'lamp', x: 460, y: 85, w: 80, h: 90, label: 'Meta %Q0.0', address: '%Q0.0' },
  ],
  program: [
    { out: 'C0', terms: [['%I0.0']], type: 'contador_ctu', pv: 3, reset: '%I0.1' },
    { out: '%Q0.0', terms: [['C0']] },
  ],
  timeline: [
    { at: 0, say: 'El marcador digital está vinculado a C0 e inicia mostrando cuenta en cero.', focus: 'score' },
    { at: 1.5, act: { press: 'btn_p' }, say: 'Cada pulso en la entrada incrementa en una unidad el valor del contador C0.', focus: 'btn_p' },
    { at: 3.5, act: { press: 'btn_p' }, say: 'La segunda pulsación actualiza la cuenta en pantalla a dos puntos.', focus: 'score' },
    { at: 5.5, act: { press: 'btn_p' }, say: 'Al llegar a tres, el contacto C0 se cierra y enciende el piloto de meta.', focus: 'lamp' },
    { at: 8, act: { press: 'btn_r' }, say: 'Pulsamos el botón de reinicio para poner a cero el contador C0.', focus: 'btn_r' },
    { at: 9.5, say: 'El marcador regresa a cero y el piloto de meta se apaga de inmediato.', focus: 'score' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 6.5, sig: '%Q0.0', value: true },
    { at: 9, sig: '%Q0.0', value: false },
  ],
};

// plant.image · public/plant-engine.js:311-318, public/plant-engine.js:705-715, public/plant-engine.js:829-832
plant.image = {
  title: 'Imagen y equipo: gráfico ilustrativo o interactivo',
  what: 'Inserta diagramas, siluetas de maquinaria o gráficos decorativos que pueden responder con efectos luminosos a una salida.',
  how: [
    'En modo estático sirve como fondo o referencia visual de la estación.',
    'En modo interactivo se vincula a una salida (%Q) para emitir resplandor.',
    'Se ubica libremente en el plano sin interferir con bandas ni tuberías.',
  ],
  warn: [
    'No posee física ni colisión: las piezas y fluidos no rebotan contra ella.',
  ],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 60, y: 90, w: 80, h: 90, label: 'Energizar', address: '%I0.0' },
    { id: 'img', type: 'image', x: 210, y: 65, w: 180, h: 130, label: 'Estación', interactive: true, address: '%Q0.0', imageEffect: 'glow' },
    { id: 'lamp', type: 'lamp', x: 450, y: 90, w: 80, h: 90, label: 'Servicio', address: '%Q0.0' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
  ],
  timeline: [
    { at: 0, say: 'El componente imagen permite integrar siluetas de equipos auxiliares al sinóptico.', focus: 'img' },
    { at: 1.5, act: { toggle: 'sw' }, say: 'Al activar la orden, la imagen interactiva enciende su efecto de resplandor.', focus: 'sw' },
    { at: 4, say: 'El brillo exterior indica visualmente que la estación se encuentra en servicio.', focus: 'img' },
    { at: 7, act: { toggleOff: 'sw' }, say: 'Al cortar la señal, el efecto se apaga devolviendo la estación a reposo.', focus: 'sw' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3, sig: '%Q0.0', value: true },
    { at: 8.5, sig: '%Q0.0', value: false },
  ],
};

// plant.label · public/plant-engine.js:319-326, public/plant-engine.js:372, public/plant-engine.js:588-606
plant.label = {
  title: 'Etiqueta de zona: títulos y señalización en planta',
  what: 'Coloca textos, nombres de sección y avisos informativos sobre el plano de la planta sin consumir señales del autómata.',
  how: [
    'Escribe el texto deseado en la propiedad label para rotular el puesto.',
    'Permite ajustar posición y dimensiones para titular zonas completas.',
    'Ayuda a ordenar la interfaz dividiendo procesos en áreas claras.',
  ],
  warn: [
    'Es un elemento sólo visual: no tiene bornes, variables ni lógica propia.',
  ],
  duration: 10,
  scene: [
    { id: 'lbl', type: 'label', x: 180, y: 25, w: 240, h: 48, label: 'Zona 1 · Empaque automatizado', color: '#30434f' },
    { id: 'sw', type: 'switch', x: 130, y: 110, w: 80, h: 90, label: 'Marcha', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 390, y: 110, w: 80, h: 90, label: 'En proceso', address: '%Q0.0' },
  ],
  program: [
    { out: '%Q0.0', terms: [['%I0.0']] },
  ],
  timeline: [
    { at: 0, say: 'El rótulo identifica con claridad la zona de empaque sobre el plano de planta.', focus: 'lbl' },
    { at: 2, act: { toggle: 'sw' }, say: 'El operador reconoce el área señalizada y acciona el mando de marcha.', focus: 'sw' },
    { at: 4.5, say: 'La rotulación previene errores de operación en celdas con múltiples mandos.', focus: 'lamp' },
    { at: 7, act: { toggleOff: 'sw' }, say: 'Detenemos el proceso dejando la estación señalizada en reposo seguro.', focus: 'sw' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3, sig: '%Q0.0', value: true },
    { at: 8.5, sig: '%Q0.0', value: false },
  ],
};
