// Lote generado con Gemini (gemini-3.8-flash-medium); validado por scripts/lessons/validate.cjs.
// Referencias: public/plant-engine.js:214, public/plant-engine.js:1478, public/component-help.js:72
plant.button_no = {
  title: 'Pulsador normalmente abierto: orden momentánea',
  what: 'Envía señal únicamente mientras el operador lo mantiene presionado; al soltarlo regresa a reposo por su resorte interno.',
  how: [
    'Se conecta a una entrada digital para dar órdenes momentáneas como arranques, avances manuales o timbres.',
    'En reposo entrega un cero lógico (%I en falso) y al presionarlo cambia a uno lógico (%I en verdadero).',
    'Si requieres que una salida siga encendida tras soltarlo, debes programar una retención en el diagrama Ladder.',
  ],
  warn: ['No lo confundas con un interruptor selector: un pulsador nunca se queda fijo por sí solo al retirarle la mano.'],
  duration: 11,
  scene: [
    { id: 'btn', type: 'button_no', x: 70, y: 85, w: 88, h: 96, label: 'Pulsador NA', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 430, y: 88, w: 76, h: 90, label: 'Piloto', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'En reposo, el contacto está abierto: la entrada vale 0 y el piloto permanece apagado.', focus: 'btn' },
    { at: 1.5, act: { press: 'btn' }, say: 'Al pulsar Marcha, el circuito se cierra momentáneamente y enciende el piloto.', focus: 'lamp' },
    { at: 3, say: 'Al soltar el dedo, el resorte abre el contacto y el piloto se apaga de inmediato.', focus: 'btn' },
    { at: 5, act: { hold: 'btn', s: 2.5 }, say: 'Si sostenemos la pulsación, la señal se mantiene continua durante todo el contacto.', focus: 'btn' },
    { at: 8.5, say: 'Al retirar la presión, la señal regresa a reposo y el piloto vuelve a apagarse.', focus: 'lamp' },
  ],
  checks: [
    { at: 1.6, sig: '%Q0.0', value: true },
    { at: 3.5, sig: '%Q0.0', value: false },
    { at: 6, sig: '%Q0.0', value: true },
    { at: 8.8, sig: '%Q0.0', value: false },
  ],
};

// Referencias: public/plant-engine.js:223, public/plant-engine.js:1480, public/component-help.js:72
plant.button_nc = {
  title: 'Pulsador normalmente cerrado: señal de corte',
  what: 'Mantiene cerrado el paso de corriente en reposo y lo interrumpe únicamente mientras el operador lo presiona.',
  how: [
    'Se emplea como botón de paro de procesos para garantizar que una falla de cableado corte la marcha de inmediato.',
    'En reposo entrega un 1 lógico (%I en verdadero); al pulsarlo abre el circuito y entrega un 0 lógico.',
    'En Ladder basta leerlo con un contacto normalmente abierto para que mantenga energizada la etapa de trabajo.',
  ],
  warn: ['Si un cable hacia el pulsador NC se corta o afloja, la entrada cae a 0 y detiene la máquina por precaución.'],
  duration: 11,
  scene: [
    { id: 'btn', type: 'button_nc', x: 70, y: 85, w: 88, h: 96, label: 'Paro NC', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 430, y: 88, w: 76, h: 90, label: 'Línea activa', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'En reposo conduce: el contacto interno está cerrado y la entrada digital recibe corriente (%I vale 1).', focus: 'btn' },
    { at: 2, act: { press: 'btn' }, say: 'Pulsamos Paro: el contacto se abre momentáneamente, la entrada cae a 0 y el piloto se apaga.', focus: 'lamp' },
    { at: 4, say: 'Al soltarlo, el resorte restablece la conducción y la señal vuelve a 1.', focus: 'btn' },
    { at: 6, act: { hold: 'btn', s: 2.5 }, say: 'Si lo mantenemos presionado, la línea permanece interrumpida todo ese lapso.', focus: 'btn' },
    { at: 9, say: 'Al liberarlo, el circuito se reanuda de inmediato.', focus: 'lamp' },
  ],
  checks: [
    { at: 0.5, sig: '%Q0.0', value: true },
    { at: 2.1, sig: '%Q0.0', value: false },
    { at: 4.5, sig: '%Q0.0', value: true },
    { at: 7, sig: '%Q0.0', value: false },
    { at: 9.5, sig: '%Q0.0', value: true },
  ],
};

// Referencias: public/plant-engine.js:232, public/plant-engine.js:1488, public/component-help.js:66
plant.switch = {
  title: 'Selector mantenido: marcha fija y modos',
  what: 'Interruptor giratorio de posiciones estables que conserva su estado sin necesidad de mantenerlo presionado.',
  how: [
    'Se conecta a una entrada digital para seleccionar modos permanentes como Manual/Automático o Encendido general.',
    'Al girarlo a 1, la entrada permanece activa hasta que el operador decida regresarlo manualmente a 0.',
    'No requiere memorización en Ladder para sostener una salida porque su retención es puramente mecánica.',
  ],
  warn: ['Si la planta pierde energía y vuelve, un selector en 1 reactivará de golpe la máquina si no programas una seguridad.'],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 80, y: 85, w: 88, h: 96, label: 'Modo cont.', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 420, y: 88, w: 76, h: 90, label: 'Servicio', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'El selector está en posición 0: el circuito está abierto y la lámpara apagada.', focus: 'sw' },
    { at: 2, act: { toggle: 'sw' }, say: 'Giramos el selector a 1: queda enclavado mecánicamente y enciende el piloto de servicio.', focus: 'lamp' },
    { at: 4.5, say: 'No hace falta sostenerlo con la mano: el contacto se mantiene cerrado todo el tiempo deseado.', focus: 'sw' },
    { at: 7, act: { toggleOff: 'sw' }, say: 'Giramos de regreso a la posición 0: el contacto se abre y el servicio se apaga.', focus: 'lamp' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: false },
    { at: 3, sig: '%Q0.0', value: true },
    { at: 6, sig: '%Q0.0', value: true },
    { at: 8, sig: '%Q0.0', value: false },
  ],
};

// Referencias: public/plant-engine.js:241, public/plant-engine.js:1482, public/component-help.js:66
plant.emergency = {
  title: 'Paro de emergencia: corte inmediato y enclavado',
  what: 'Botón tipo hongo con retención mecánica que interrumpe la energía de control al golpearlo ante cualquier peligro.',
  how: [
    'Se conecta a una entrada digital de seguridad como contacto normalmente cerrado (%I vale 1 mientras esté libre).',
    'Al oprimirlo se enclava hacia adentro, abriendo el circuito e interrumpiendo las salidas de inmediato.',
    'Para restablecer la línea, el operador debe girar o destrabar la cabeza manualmente hacia su posición exterior.',
  ],
  warn: ['Desenclavar el paro no debe arrancar la máquina por sí solo: siempre se debe exigir un botón de arranque adicional.'],
  duration: 12,
  scene: [
    { id: 'es', type: 'emergency', x: 60, y: 80, w: 100, h: 100, label: 'Paro seta', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 420, y: 85, w: 76, h: 90, label: 'Línea segura', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'En reposo, la seta no está oprimida: entrega señal 1 continua y la línea de trabajo opera con normalidad.', focus: 'es' },
    { at: 2, act: { toggle: 'es' }, say: 'Ante una emergencia se golpea la seta: se enclava mecánicamente, la señal cae a 0 y corta la línea.', focus: 'lamp' },
    { at: 5, say: 'Permanece retenida adentro: nadie puede reactivar la máquina por accidente hasta resolver el peligro.', focus: 'es' },
    { at: 7.5, act: { toggleOff: 'es' }, say: 'Se gira la cabeza para desenclavar: la seta bota hacia afuera y la señal regresa a 1.', focus: 'es' },
    { at: 10, say: 'Con la línea segura reanudada, el sistema queda listo para recibir una nueva orden de marcha.', focus: 'lamp' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: true },
    { at: 3, sig: '%Q0.0', value: false },
    { at: 6, sig: '%Q0.0', value: false },
    { at: 8.5, sig: '%Q0.0', value: true },
  ],
};

// Referencias: public/plant-engine.js:250, public/plant-engine.js:1484, public/component-help.js:66
plant.breaker = {
  title: 'Termomagnético: protección y corte de potencia',
  what: 'Dispositivo de protección que abre el paso eléctrico ante fallas de sobrecarga y reporta su estado de servicio al PLC.',
  how: [
    'Su contacto auxiliar se asocia a una entrada digital para comprobar que el circuito de fuerza está levantado.',
    'En posición cerrada (arriba) entrega 1 indicando que el suministro está disponible y seguro.',
    'Al bajar la palanca manualmente o por disparo, entrega 0 para impedir que el programa arranque actuadores.',
  ],
  warn: ['Nunca rearmes un termomagnético disparado sin verificar antes si hubo un cortocircuito o sobrecalentamiento real.'],
  duration: 12,
  scene: [
    { id: 'bk', type: 'breaker', x: 70, y: 65, w: 92, h: 134, label: 'Protección QF', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 420, y: 85, w: 76, h: 90, label: 'Fuerza lista', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'El termomagnético inicia cerrado (arriba): entrega señal 1 y confirma que hay alimentación disponible.', focus: 'bk' },
    { at: 2, act: { toggleOff: 'bk' }, say: 'Bajamos la palanca de protección: el contacto auxiliar se abre, la señal pasa a 0 y la carga se corta.', focus: 'lamp' },
    { at: 5, say: 'Con la protección abierta, el programa sabe que no hay energía para operar de forma segura.', focus: 'bk' },
    { at: 7.5, act: { toggle: 'bk' }, say: 'Subimos la palanca nuevamente: se restablece la conducción y la señal regresa a 1.', focus: 'bk' },
    { at: 10, say: 'El piloto de fuerza lista vuelve a encender y el circuito queda protegido.', focus: 'lamp' },
  ],
  checks: [
    { at: 1, sig: '%Q0.0', value: true },
    { at: 3, sig: '%Q0.0', value: false },
    { at: 6, sig: '%Q0.0', value: false },
    { at: 8.5, sig: '%Q0.0', value: true },
  ],
};

// Referencias: public/plant-engine.js:268, public/plant-engine.js:2225, public/component-help.js:87
plant.lamp = {
  title: 'Piloto señalizador: estado visual del proceso',
  what: 'Indicador luminoso industrial que muestra visualmente al operador si una etapa, motor o alarma está activa.',
  how: [
    'Se conecta a una salida digital (%Q) y se enciende gobernado por una bobina en el diagrama Ladder.',
    'Se asignan colores normalizados según la norma: verde para marcha, rojo para falla y ámbar para advertencia.',
    'Puede parpadear usando marcas de reloj o temporizadores para avisar arranques inminentes o esperas.',
  ],
  warn: ['No dependas de un solo piloto para funciones críticas de seguridad: apóyate siempre en señalización redundante.'],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 80, y: 85, w: 88, h: 96, label: 'Mando marcha', address: '%I0.0' },
    { id: 'lamp', type: 'lamp', x: 420, y: 88, w: 76, h: 90, label: 'Piloto %Q0.0', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'El piloto es una salida digital (%Q): mientras su orden valga 0, permanece completamente apagado.', focus: 'lamp' },
    { at: 2, act: { toggle: 'sw' }, say: 'El PLC activa la salida %Q0.0: el piloto se ilumina en el panel indicando marcha o proceso activo.', focus: 'lamp' },
    { at: 4.5, say: 'Ofrece confirmación visual directa al operador para saber el estado de la planta sin revisar la pantalla.', focus: 'lamp' },
    { at: 7, act: { toggleOff: 'sw' }, say: 'Al desactivarse la bobina en el programa, el piloto se apaga en cuanto la señal cae a 0.', focus: 'lamp' },
  ],
  checks: [
    { at: 1, obj: 'lamp', key: 'active', value: false },
    { at: 3, obj: 'lamp', key: 'active', value: true },
    { at: 6, sig: '%Q0.0', value: true },
    { at: 8, obj: 'lamp', key: 'active', value: false },
  ],
};

// Referencias: public/plant-engine.js:39, public/plant-engine.js:2359, public/component-help.js:87
plant.buzzer = {
  title: 'Sirena acústica: alerta sonora para el taller',
  what: 'Actuador acústico de señalización que emite un tono audible para advertir arranques, fallas o riesgos en la nave.',
  how: [
    'Se gobierna desde una salida digital (%Q) asignada a una bobina en el programa Ladder.',
    'Se emplea para avisar que una máquina va a arrancar o para advertir niveles críticos y paros de emergencia.',
    'Suele combinarse con temporizadores para emitir ráfagas cortas intermitentes o un aviso de cinco segundos.',
  ],
  warn: ['No mantengas la sirena sonando de forma indefinida: causa fatiga auditiva y hace que los operarios ignoren las alarmas.'],
  duration: 10,
  scene: [
    { id: 'sw', type: 'switch', x: 80, y: 85, w: 88, h: 96, label: 'Alarma %I0.0', address: '%I0.0' },
    { id: 'bz', type: 'buzzer', x: 420, y: 85, w: 90, h: 100, label: 'Sirena %Q0.0', address: '%Q0.0' },
  ],
  program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
  timeline: [
    { at: 0, say: 'La sirena acústica es una salida digital (%Q): en reposo permanece en silencio.', focus: 'bz' },
    { at: 2, act: { toggle: 'sw' }, say: 'Se activa la orden de alarma: la sirena emite sonido continuo para alertar a todo el personal del área.', focus: 'bz' },
    { at: 4.5, say: 'El aviso sonoro no depende de que el operador mire el tablero, por lo que es ideal para advertir arranques.', focus: 'bz' },
    { at: 7, act: { toggleOff: 'sw' }, say: 'Al cesar la condición de alarma, la bobina se desactiva y el sonido se corta de inmediato.', focus: 'bz' },
  ],
  checks: [
    { at: 1, obj: 'bz', key: 'sounding', value: false },
    { at: 3, obj: 'bz', key: 'sounding', value: true },
    { at: 6, sig: '%Q0.0', value: true },
    { at: 8, obj: 'bz', key: 'sounding', value: false },
  ],
};
