const fs = require('node:fs');
const path = require('node:path');
const { loadPractice } = require('./load.cjs');
const { build } = require('./runner.cjs');
const worlds = require('./worlds.cjs');

// Hazard types: 'quemado', 'derrame', 'seco', 'atasco', 'choque', 'caida', 'puerta', 'general'
// For each practice, we build 5 panels: escena, uso, maquina, peligro, meta.

const PRACTICES_DATA = {
  6: {
    hazard: 'caida',
    hazardPeligro: 'choque',
    descPeligro: 'Si el desviador no se activa a tiempo con las cajas rojas o golpea una caja equivocada, la mercancía se desvía al ramal erróneo o se estrella contra la guía lateral.',
    sayPeligro: '¡Cuidado! ¡Esa caja no debía desviarse hacia este estante!',
    boom: '¡CRASH!',
    stepEscena: 'reposo-inicial',
    stepUso: 'arranque-linea',
    stepMaquina: 'caja-normal',
    stepPeligro: 'detecta-roja',
    stepMeta: 'cierre-aprobado'
  },
  7: {
    hazard: 'quemado',
    hazardPeligro: 'quemado',
    descPeligro: 'Si alguien intenta pintar con la extracción apagada o el caudal es insuficiente, los vapores tóxicos se acumulan en la cabina y disparan la alarma por riesgo de incendio.',
    sayPeligro: '¡Peligro! ¡Vapores inflamables acumulados sin ventilación!',
    boom: '¡ALARMA!',
    stepEscena: 'cabina-abierta',
    stepUso: 'arranque-extractor',
    stepMaquina: 'marcha-estable',
    stepPeligro: 'apertura-puerta-bloqueo',
    stepMeta: 'cierre-aprobado'
  },
  8: {
    hazard: 'atasco',
    hazardPeligro: 'atasco',
    descPeligro: 'Si el registro de conteo no detiene la banda al alcanzar la meta o se siguen sumando cajas fuera de tiempo, las cajas se amontonan al final de la mesa y caen al piso.',
    sayPeligro: '¡Alto! ¡El lote ya se completó y la banda sigue empujando!',
    boom: '¡ALTO!',
    stepEscena: 'reposo-inicial',
    stepUso: 'arranque-linea',
    stepMaquina: 'reanudar-linea',
    stepPeligro: 'paro-linea',
    stepMeta: 'cierre-aprobado'
  },
  9: {
    hazard: 'seco',
    hazardPeligro: 'seco',
    descPeligro: 'Si la bomba enciende cuando la cisterna está vacía, el impulsor gira en seco, se recalienta en segundos y el sello mecánico termina completamente destruido.',
    sayPeligro: '¡Peligro de bomba en seco! ¡Cisterna vacía sin agua!',
    boom: '¡SSSS!',
    stepEscena: 'arranque-automatico',
    stepUso: 'iniciar-consumo',
    stepMaquina: 'bombeando-tinaco',
    stepPeligro: 'consumo-sostenido',
    stepMeta: 'cierre-aprobado'
  },
  11: {
    hazard: 'quemado',
    hazardPeligro: 'quemado',
    descPeligro: 'Si el cilindro se queda abajo más tiempo del debido por falta de temporización, la mordaza caliente quema el plástico, derrite el empaque y genera humo tóxico.',
    sayPeligro: '¡Cuidado! ¡La mordaza caliente está quemando la película de plástico!',
    boom: '¡HUMO!',
    stepEscena: 'arranque',
    stepUso: 'sellado',
    stepMaquina: 'retorno',
    stepPeligro: 'antirrepeticion',
    stepMeta: 'cierre-aprobado'
  },
  12: {
    hazard: 'atasco',
    hazardPeligro: 'atasco',
    descPeligro: 'Si la banda no se frena al llegar la caja a la estación de inspección, el operador no puede verificar el producto y la caja choca con el siguiente puesto.',
    sayPeligro: '¡Atención! ¡La caja pasó de largo sin detenerse en la estación!',
    boom: '¡ALTO!',
    stepEscena: 'arranque',
    stepUso: 'llegada-estacion',
    stepMaquina: 'espera-reanudacion',
    stepPeligro: 'despeje-estacion',
    stepMeta: 'cierre-aprobado'
  },
  13: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si la prensa baja presionando un solo botón o con una mano libre, el operador queda expuesto a un aplastamiento severo si mete la mano en la matriz.',
    sayPeligro: '¡Peligro grave! ¡Ambas manos deben presionar sus botones al mismo tiempo!',
    boom: '¡ALTO!',
    stepEscena: 'reposo',
    stepUso: 'un-boton-izq',
    stepMaquina: 'un-boton-der',
    stepPeligro: 'desincronismo',
    stepMeta: 'cierre-aprobado'
  },
  14: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si el brazo robótico gira mientras la banda todavía está en movimiento o sin tener la pieza sujeta con firmeza, la carga sale despedida contra la celda.',
    sayPeligro: '¡Cuidado! ¡El robot giró sin asegurar la sujeción de la pieza!',
    boom: '¡CRASH!',
    stepEscena: 'arranque',
    stepUso: 'llegada-caja',
    stepMaquina: 'sujecion',
    stepPeligro: 'giro-destino',
    stepMeta: 'cierre-aprobado'
  },
  19: {
    hazard: 'derrame',
    hazardPeligro: 'derrame',
    descPeligro: 'Si las válvulas de dosificación no cierran al llegar al nivel programado o se bombea sin mezclar, el concentrado se desborda ensuciando toda la nave.',
    sayPeligro: '¡Derrame inminente! ¡El depósito de formulación superó su capacidad!',
    boom: '¡SPLASH!',
    stepEscena: 'arranque-lote-1',
    stepUso: 'segunda-dosis',
    stepMaquina: 'agitacion-calidad',
    stepPeligro: 'trasvase-lote-1',
    stepMeta: 'cierre-aprobado'
  },
  20: {
    hazard: 'caida',
    hazardPeligro: 'caida',
    descPeligro: 'Si los sensores de color confunden el paquete o los desviadores tardan en actuar, los paquetes terminan en el contenedor equivocado o caen de la banda.',
    sayPeligro: '¡Paquete descarriado! ¡El desviador actuó con retraso y golpeó la caja!',
    boom: '¡PLAF!',
    stepEscena: 'arranque',
    stepUso: 'clasifica-roja',
    stepMaquina: 'clasifica-azul',
    stepPeligro: 'clasifica-resto',
    stepMeta: 'cierre-aprobado'
  },
  22: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si el elevador de cajas sube mientras el brazo robot sigue extendido o sin confirmar posición, se produce un impacto mecánico entre la plataforma y el brazo.',
    sayPeligro: '¡Impacto en el elevador! ¡El mecanismo subió sin despejar el brazo!',
    boom: '¡CRASH!',
    stepEscena: 'arranque-linea',
    stepUso: 'rearme-seguridad',
    stepMaquina: 'llegada-caja-a',
    stepPeligro: 'brazo-toma-y-gira',
    stepMeta: 'cierre-aprobado'
  },
  23: {
    hazard: 'puerta',
    hazardPeligro: 'puerta',
    descPeligro: 'Si la cabina del ascensor se desplaza con la puerta abierta o las puertas cierran atrapando a una persona, se genera una emergencia crítica en el edificio.',
    sayPeligro: '¡Peligro! ¡La cabina no debe moverse jamás con la puerta abierta!',
    boom: '¡CUIDADO!',
    stepEscena: 'llamada-p1',
    stepUso: 'aviso-buzzer',
    stepMaquina: 'cierre-p1',
    stepPeligro: 'viaje-p2-y-cola',
    stepMeta: 'cierre-aprobado'
  },
  24: {
    hazard: 'derrame',
    hazardPeligro: 'derrame',
    descPeligro: 'Si se cambia la receta mientras la mezcla está en curso o entra el color incorrecto, el lote se arruina por completo y debe tirarse por el drenaje.',
    sayPeligro: '¡Receta contaminada! ¡Se mezclaron pigmentos incompatibles!',
    boom: '¡SPLASH!',
    stepEscena: 'arranque-verde',
    stepUso: 'cambio-selector-ignorado',
    stepMaquina: 'mezclado-verde',
    stepPeligro: 'verificacion-verde',
    stepMeta: 'cierre-aprobado'
  },
  25: {
    hazard: 'derrame',
    hazardPeligro: 'derrame',
    descPeligro: 'Si la boquilla dosificadora descarga pintura cuando no hay lata colocada debajo de la válvula, la pintura se derrama sobre la banda y ensucia el motor.',
    sayPeligro: '¡Pintura derramada! ¡La válvula dosificó sin lata en la posición de llenado!',
    boom: '¡SPLASH!',
    stepEscena: 'inicio',
    stepUso: 'azul',
    stepMaquina: 'amarillo',
    stepPeligro: 'batido',
    stepMeta: 'cierre-aprobado'
  },
  26: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si los rodillos de lavado bajan con fuerza excesiva o el vehículo avanza sin enjuagar, los cepillos pueden rayar la pintura o romper un espejo retrovisor.',
    sayPeligro: '¡Detengan el túnel! ¡El cepillo bajó con demasiada presión sobre el auto!',
    boom: '¡CRASH!',
    stepEscena: 'habilitar-modo',
    stepUso: 'prioridad-paro',
    stepMaquina: 'arranque-linea',
    stepPeligro: 'auto-en-entrada',
    stepMeta: 'cierre-aprobado'
  },
  27: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si la barrera de acceso baja sobre el toldo de un auto en tránsito o se permite entrar cuando el estacionamiento está lleno, los vehículos colisionan.',
    sayPeligro: '¡Cuidado con la barrera! ¡No debe bajar mientras pasa el auto!',
    boom: '¡CRASH!',
    stepEscena: 'reposo',
    stepUso: 'llega-1',
    stepMaquina: 'pasa-1',
    stepPeligro: 'cierra-1',
    stepMeta: 'cierre-aprobado'
  },
  28: {
    hazard: 'derrame',
    hazardPeligro: 'derrame',
    descPeligro: 'Si los aspersores riegan durante una tormenta o la cisterna se agota sin detener la bomba, se desperdicia agua potable y la bomba se sobrecalienta.',
    sayPeligro: '¡Desperdicio de agua! ¡El sensor de lluvia debía cancelar el riego!',
    boom: '¡AGUA!',
    stepEscena: 'reposo',
    stepUso: 'manual',
    stepMaquina: 'suelta-manual',
    stepPeligro: 'llueve',
    stepMeta: 'cierre-aprobado'
  },
  29: {
    hazard: 'quemado',
    hazardPeligro: 'quemado',
    descPeligro: 'Si el calentador de leche excede la temperatura de pasteurización por falta de agitación o falla del termostato, la leche se quema y se pega en el fondo.',
    sayPeligro: '¡Alerta de sobrecalentamiento! ¡La leche se quema si no se bate a tiempo!',
    boom: '¡HUMO!',
    stepEscena: 'reposo',
    stepUso: 'inicio',
    stepMaquina: 'llenando',
    stepPeligro: 'lleno',
    stepMeta: 'cierre-aprobado'
  },
  30: {
    hazard: 'general',
    hazardPeligro: 'general',
    descPeligro: 'Si una alarma de zona crítica no hace sonar la sirena ni activa los rociadores de emergencia, un incidente menor se convierte en un siniestro descontrolado.',
    sayPeligro: '¡Alarma general! ¡Falla detectada en la nave industrial!',
    boom: '¡ALARMA!',
    stepEscena: 'reposo',
    stepUso: 'prueba',
    stepMaquina: 'prueba-fin',
    stepPeligro: 'falla-2',
    stepMeta: 'cierre-aprobado'
  },
  31: {
    hazard: 'atasco',
    hazardPeligro: 'atasco',
    descPeligro: 'Si una de las bandas intermedias se detiene por sobrecarga térmica y las bandas anteriores no paran de inmediato, las cajas se amontonan en la unión.',
    sayPeligro: '¡Atasco en cascada! ¡Una banda falló y las demás deben detenerse ya!',
    boom: '¡CLONK!',
    stepEscena: 'arranque-b3',
    stepUso: 'arranque-b2',
    stepMaquina: 'arranque-b1',
    stepPeligro: 'transporte-cajas',
    stepMeta: 'cierre-aprobado'
  },
  32: {
    hazard: 'puerta',
    hazardPeligro: 'puerta',
    descPeligro: 'Si ambas compuertas de la esclusa se abren al mismo tiempo, el agua del canal superior inunda la cámara y desborda la embarcación sin control.',
    sayPeligro: '¡Peligro de inundación! ¡Nunca deben abrirse ambas compuertas a la vez!',
    boom: '¡SPLASH!',
    stepEscena: 'reposo',
    stepUso: 'subir',
    stepMaquina: 'entra',
    stepPeligro: 'cierra-baja',
    stepMeta: 'cierre-aprobado'
  },
  33: {
    hazard: 'atasco',
    hazardPeligro: 'atasco',
    descPeligro: 'Si un paquete atorado en la banda de empaque no es detectado a tiempo por el vigilante de giro, el motor patina hasta quemar la correa de transmisión.',
    sayPeligro: '¡Atasco detectado! ¡El sensor de giro no recibe pulsos de movimiento!',
    boom: '¡ALTO!',
    stepEscena: 'reposo',
    stepUso: 'arranca',
    stepMaquina: 'gira',
    stepPeligro: 'espera-giro',
    stepMeta: 'cierre-aprobado'
  },
  34: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si la banda avanza en reversa cuando hay cajas acumuladas o el tope neumático se traba en posición baja, las piezas caen fuera del área de descarga.',
    sayPeligro: '¡Cuidado! ¡No se puede retroceder con el tope neumático retenido!',
    boom: '¡PLAF!',
    stepEscena: 'modo-manual-reposo',
    stepUso: 'pulso-avanzar',
    stepMaquina: 'soltar-avanzar',
    stepPeligro: 'pulso-retroceder',
    stepMeta: 'cierre-aprobado'
  },
  35: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si el taladro desciende antes de que la prensa sujete la pieza por completo, la broca se quiebra con fuerza o la pieza sale disparada de la mordaza.',
    sayPeligro: '¡Peligro! ¡El husillo no debe bajar sin confirmar mordaza cerrada!',
    boom: '¡CRASH!',
    stepEscena: 'habilitar-auto',
    stepUso: 'arranque-ciclo',
    stepMaquina: 'llegada-a-estacion',
    stepPeligro: 'taladrado-bajada',
    stepMeta: 'cierre-aprobado'
  },
  36: {
    hazard: 'quemado',
    hazardPeligro: 'quemado',
    descPeligro: 'Si el compresor de refrigeración arranca y apaga en intervalos de pocos segundos sin respetar el tiempo de reposo, el bobinado del motor se calcina.',
    sayPeligro: '¡Alerta de compresor! ¡Se debe respetar el tiempo mínimo de reposo!',
    boom: '¡HUMO!',
    stepEscena: 'habilitar-camara',
    stepUso: 'demanda-frio-1',
    stepMaquina: 'corte-termostato-1',
    stepPeligro: 'prueba-anti-ciclado',
    stepMeta: 'cierre-aprobado'
  },
  37: {
    hazard: 'atasco',
    hazardPeligro: 'atasco',
    descPeligro: 'Si ambas líneas de alimentación liberan sus topes simultáneamente en la zona de fusión, las cajas chocan entre sí y se produce un cuello de botella.',
    sayPeligro: '¡Colisión en la intersección! ¡Las dos líneas deben alternar turno!',
    boom: '¡CLONK!',
    stepEscena: 'arranque',
    stepUso: 'llegada-cajas',
    stepMaquina: 'libera-linea-a',
    stepPeligro: 'cruce-salida-a',
    stepMeta: 'cierre-aprobado'
  },
  38: {
    hazard: 'atasco',
    hazardPeligro: 'atasco',
    descPeligro: 'Si se cambia la selección del selector mientras la banda está despachando, el pedido sale con cajas faltantes o de tamaño equivocado para el cliente.',
    sayPeligro: '¡Error de surtido! ¡No se debe cambiar el selector en medio del conteo!',
    boom: '¡ALTO!',
    stepEscena: 'inicio-pedido-chico',
    stepUso: 'cambio-sabotaje-selectores',
    stepMaquina: 'fin-pedido-chico',
    stepPeligro: 'bloqueo-nuevo-pedido',
    stepMeta: 'cierre-aprobado'
  },
  39: {
    hazard: 'caida',
    hazardPeligro: 'caida',
    descPeligro: 'Si la tasa de piezas defectuosas excede el límite permitido y la línea continúa trabajando, se llena el contenedor de rechazo y se desperdicia material.',
    sayPeligro: '¡Línea bloqueada! ¡La tasa de defectos superó el máximo admisible!',
    boom: '¡ALERTA!',
    stepEscena: 'arranque-linea',
    stepUso: 'deteccion-y-desvio',
    stepMaquina: 'paro-tasa-defectos',
    stepPeligro: 'bloqueo-sin-rearme',
    stepMeta: 'cierre-aprobado'
  },
  40: {
    hazard: 'choque',
    hazardPeligro: 'choque',
    descPeligro: 'Si el elevador se mueve mientras el brazo robótico transfiere una lata o el tanque se rebalsa por falta de corte, la celda integrada colapsa.',
    sayPeligro: '¡Falla de sincronismo! ¡Cada subestación debe coordinar con la siguiente!',
    boom: '¡CRASH!',
    stepEscena: 'habilitar-auto',
    stepUso: 'arranque-llenado',
    stepMaquina: 'tanque-lleno',
    stepPeligro: 'avance-lata',
    stepMeta: 'cierre-aprobado'
  }
};

const storiesDir = path.join(__dirname, 'stories');

for (const [idStr, custom] of Object.entries(PRACTICES_DATA)) {
  const id = Number(idStr);
  const def = loadPractice(id, { review: false });
  const { starter } = build(def);
  const plantLabels = starter.plant.map((o) => o.label).filter((l) => !['label', 'image'].includes(starter.plant.find(p => p.label === l)?.type));
  const world = worlds[id] || { set: 'taller', hero: 'chuy', time: 'dia' };
  const hero = world.hero || 'chuy';

  // Choose 2 primary focus labels from plant
  const focusMain = plantLabels.slice(0, 2);
  const focusControl = plantLabels.find((l) => /^(S\d|PB_|SW_|ARRANQUE|INICIO|MANO|AUTO)/.test(l)) || plantLabels[0];
  const focusMachine = plantLabels.find((l) => /^(M\d|B\d|TK|GARAGE|E\d|BRAZO|BANDA|TOLVA|PRENSA|TUNEL)/.test(l)) || plantLabels[1] || plantLabels[0];
  const focusIndicator = plantLabels.find((l) => /^(H\d|TORRE|SEMAFORO|PILOTO|AVISO|ALARMA|SIRENA)/.test(l)) || plantLabels.at(-1) || plantLabels[0];

  const steps = (def.supervisor?.steps || []).map((s) => s.id);
  const pickStep = (cand) => (steps.includes(cand) ? cand : steps[0] || 'inicio');

  const cleanText = (str) => String(str || '')
    .replace(/\bprograma(?:r|ci[oó]n|s)?\b/gi, 'controla')
    .replace(/\bcontador(?:es)?\b/gi, 'registro de conteo')
    .replace(/\btemporizador(?:es)?\b/gi, 'tiempo de espera')
    .replace(/\bcontactos?\b/gi, 'mandos')
    .replace(/\bbobinas?\b/gi, 'actuadores')
    .replace(/\bl[oó]gica\b/gi, 'secuencia');

  const story = [
    {
      kind: 'escena',
      title: cleanText(def.title.slice(0, 48)),
      text: cleanText(def.scenario.slice(0, 320)),
      focus: Array.from(new Set([focusMachine, focusControl].filter(Boolean))).slice(0, 2),
      cast: [
        { who: hero, mood: 'point', side: 'left' },
        { who: 'sup', mood: 'idle', side: 'right' }
      ],
      speaker: 0,
      say: `¡Manos a la obra! Revisemos los equipos antes de ponerlos en marcha.`,
      at: pickStep(custom.stepEscena)
    },
    {
      kind: 'uso',
      title: `Operación normal del puesto de trabajo`,
      text: `El operador pulsa los mandos de marcha para iniciar el proceso productivo con seguridad, verificando que los sensores y actuadores respondan en el orden previsto.`,
      focus: Array.from(new Set([focusControl, focusMachine].filter(Boolean))).slice(0, 2),
      cast: [
        { who: hero, pose: 'press', mood: 'happy' }
      ],
      say: `¡Damos la orden y la máquina arranca de inmediato con suavidad!`,
      at: pickStep(custom.stepUso)
    },
    {
      kind: 'maquina',
      title: `Comportamiento continuo y señalización`,
      text: cleanText(def.objective.slice(0, 320)),
      focus: Array.from(new Set([focusMachine, focusIndicator].filter(Boolean))).slice(0, 2),
      cast: [
        { who: hero, mood: 'happy', pose: 'stand' },
        { who: 'sup', mood: 'idle' }
      ],
      speaker: 1,
      say: `Señalización clara en el tablero: los actuadores cumplen su ciclo de trabajo.`,
      at: pickStep(custom.stepMaquina)
    },
    {
      kind: 'peligro',
      peligro: custom.hazardPeligro,
      title: `Riesgo de daño o falla en la maniobra`,
      text: custom.descPeligro,
      focus: Array.from(new Set([focusMachine, focusControl].filter(Boolean))).slice(0, 2),
      tag: [focusMachine],
      target: focusMachine,
      cast: [
        { who: hero, mood: 'shock', pose: 'back', side: 'left' },
        { who: 'sup', mood: 'angry', side: 'right' }
      ],
      speaker: 1,
      say: custom.sayPeligro,
      at: pickStep(custom.stepPeligro),
      boom: custom.boom
    },
    {
      kind: 'meta',
      title: `Automatización confiable y protegida`,
      text: `La instalación cumple todas las pautas de seguridad, protege a los operadores, evita mermas de material y supera con éxito la supervisión del puesto.`,
      focus: Array.from(new Set([focusMachine, focusIndicator].filter(Boolean))).slice(0, 2),
      tag: [focusIndicator],
      cast: [
        { who: hero, mood: 'cheer', pose: 'wave' },
        { who: 'sup', mood: 'happy', pose: 'stand' }
      ],
      say: `¡Excelente trabajo! Proceso estable, seguro y listo para producción.`,
      at: pickStep(custom.stepMeta || steps.at(-1))
    }
  ];

  const pFile = path.join(storiesDir, `p${String(id).padStart(2, '0')}.json`);
  fs.writeFileSync(pFile, JSON.stringify(story, null, 2) + '\n');
  console.log(`Generated story for P${String(id).padStart(2, '0')}`);
}
