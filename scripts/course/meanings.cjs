/* Qué es cada señal físicamente y qué componentes de Ladder pide una práctica. Se calcula al compilar el material (build.cjs) a partir de la
   planta y del programa de referencia PRIVADO: de éste sólo sale la lista de TIPOS de instrucción (nunca el programa).
   Texto pensado para un alumno que ve la señal por primera vez: «qué es» + «cuándo vale 1». */
const TYPE_NAMES = require('../../public/plant-engine').CATALOG;

// Clase de cada equipo: ayuda a leer la tabla de señales («esto lo aprieto yo», «esto lo lee la máquina», «esto la mueve», «esto avisa»).
const CATEGORY = {
  button_no: 'Mando', button_nc: 'Mando', switch: 'Mando', emergency: 'Mando', breaker: 'Mando', game_pad: 'Mando',
  sensor: 'Sensor', color_sensor: 'Sensor', liquid_sensor: 'Sensor',
  lamp: 'Señal', tower: 'Señal', traffic: 'Señal', buzzer: 'Señal', score_display: 'Señal',
};

const pct = (v, d) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : d);

// [qué es, cuándo vale 1 / qué hace con 1]. Las funciones reciben el objeto de la planta para usar sus parámetros (porcentajes, etc.).
const FIELDS = {
  // ── Mandos y sensores (entradas)
  'button_no.address': ['Pulsador normalmente abierto', 'vale 1 sólo mientras lo mantienes apretado.'],
  'button_nc.address': ['Pulsador normalmente cerrado', 'vale 1 en reposo y 0 mientras lo aprietas (si se corta el cable también vale 0: así falla de forma segura).'],
  'switch.address': ['Selector con retención', 'se queda en 1 o en 0 hasta que lo vuelvas a mover.'],
  'emergency.address': ['Paro de emergencia tipo seta', 'vale 1 en reposo y 0 al golpearlo; se queda enclavado hasta que alguien lo rearma.'],
  'breaker.address': ['Interruptor termomagnético', 'vale 1 con la palanca arriba (cerrado, con energía) y 0 si está abierto o se disparó.'],
  'sensor.address': ['Sensor de presencia', 'vale 1 mientras detecta una pieza justo frente a él.'],
  'color_sensor.address': ['Sensor de color', 'vale 1 cuando la pieza que pasa es del color que detecta.'],
  'liquid_sensor.address': ['Detector de color de líquido', 'vale 1 cuando el líquido a su altura tiene el color que busca.'],
  'tank.lowAddress': ['Sensor de nivel bajo del depósito', (o) => `vale 1 cuando el líquido llega a la marca baja (${pct(o.low, 20)} % de la capacidad) y 0 si queda por debajo.`],
  'tank.highAddress': ['Sensor de nivel alto del depósito', (o) => `vale 1 cuando el líquido llega a la marca alta (${pct(o.high, 90)} % de la capacidad).`],
  'garage.lowAddress': ['Final de carrera inferior del portón', 'vale 1 cuando el portón ya llegó hasta abajo (cerrado del todo).'],
  'garage.highAddress': ['Final de carrera superior del portón', 'vale 1 cuando el portón ya llegó hasta arriba (abierto del todo).'],
  'cylinder.lowAddress': ['Final de carrera de reposo del cilindro', 'vale 1 cuando el vástago está todo adentro (sin haber avanzado).'],
  'cylinder.highAddress': ['Final de carrera de avance del cilindro', 'vale 1 cuando el vástago llegó al extremo (todo afuera).'],
  'arm.lowAddress': ['Final de carrera de origen del brazo', 'vale 1 cuando el brazo está en su posición inicial (donde recoge).'],
  'arm.highAddress': ['Final de carrera de destino del brazo', 'vale 1 cuando el brazo llegó al extremo contrario (donde suelta).'],
  'pallet_lift.lowAddress': ['Final de carrera bajo del elevador de pallets', 'vale 1 cuando la plataforma está abajo, a nivel de la banda de entrada.'],
  'pallet_lift.highAddress': ['Final de carrera alto del elevador de pallets', 'vale 1 cuando la plataforma llegó arriba y puede entregar la caja.'],
  'pallet_lift.presenceAddress': ['Sensor de presencia en la plataforma', 'vale 1 cuando hay una caja sobre la plataforma.'],
  'elevator.lowAddress': ['Sensor de piso más bajo de la cabina', 'vale 1 cuando la cabina está en el primer nivel.'],
  'elevator.middleAddress': ['Sensor de piso intermedio de la cabina', 'vale 1 cuando la cabina está alineada con el piso de en medio.'],
  'elevator.highAddress': ['Sensor de piso más alto de la cabina', 'vale 1 cuando la cabina está en el último nivel.'],
  'elevator.call0Address': ['Botón de llamada del piso 1 (pasillo)', 'vale 1 desde que lo pulsan y se queda registrado hasta que la cabina atiende ese piso.'],
  'elevator.call1Address': ['Botón de llamada del piso 2 (pasillo)', 'vale 1 desde que lo pulsan y se queda registrado hasta que la cabina atiende ese piso.'],
  'elevator.call2Address': ['Botón de llamada del piso 3 (pasillo)', 'vale 1 desde que lo pulsan y se queda registrado hasta que la cabina atiende ese piso.'],
  'elevator.car0Address': ['Botón de la botonera interior · piso 1', 'vale 1 desde que lo pulsan dentro de la cabina y se queda registrado hasta llegar a ese piso.'],
  'elevator.car1Address': ['Botón de la botonera interior · piso 2', 'vale 1 desde que lo pulsan dentro de la cabina y se queda registrado hasta llegar a ese piso.'],
  'elevator.car2Address': ['Botón de la botonera interior · piso 3', 'vale 1 desde que lo pulsan dentro de la cabina y se queda registrado hasta llegar a ese piso.'],
  'elevator.doorAddress': ['Sensor de puerta abierta', 'vale 1 cuando la puerta de la cabina está abierta por completo.'],
  'elevator.doorClosedAddress': ['Sensor de puerta cerrada', 'vale 1 cuando la puerta ya cerró del todo (sólo entonces es seguro mover la cabina).'],
  'rack.fullAddress': ['Sensor de rack lleno', 'vale 1 cuando el estante ya no tiene lugar para otra caja.'],
  'rack.presenceAddress': ['Sensor de presencia del rack', 'vale 1 cuando hay una caja esperando en el rack.'],
  // ── Actuadores y señales (salidas)
  'motor.address': ['Contactor del motor', 'con 1 el motor gira hacia adelante; con 0 se detiene.'],
  'motor.reverseAddress': ['Contactor del motor (reversa)', 'con 1 el motor gira al revés. Nunca debe valer 1 junto con el de adelante: se quema.'],
  'conveyor.address': ['Motor de la banda', 'con 1 la banda avanza y lleva las cajas; con 0 se detiene.'],
  'conveyor.reverseAddress': ['Motor de la banda (reversa)', 'con 1 la banda retrocede.'],
  'pump.address': ['Bomba', 'con 1 arranca y empuja líquido hacia adelante. Sin líquido en la succión se quema: nunca en seco.'],
  'valve.address': ['Electroválvula', 'con 1 se abre y deja pasar el líquido; con 0 se cierra.'],
  'mixer.address': ['Motor de la mezcladora', 'con 1 giran las paletas y funden los colores; en vacío no sirve de nada.'],
  'tank.reverseAddress': ['Válvula de desagüe del depósito', 'con 1 se abre el desagüe y el depósito se vacía.'],
  'cylinder.address': ['Solenoide de avance del cilindro', 'con 1 el vástago sale (avanza); con 0 y sin la orden contraria no se mueve.'],
  'cylinder.reverseAddress': ['Solenoide de retroceso del cilindro', 'con 1 el vástago regresa. Nunca debe valer 1 junto con el de avance.'],
  'garage.address': ['Motor del portón (abrir)', 'con 1 el portón sube hasta el final de carrera superior.'],
  'garage.reverseAddress': ['Motor del portón (cerrar)', 'con 1 el portón baja hasta el final de carrera inferior. Nunca junto con abrir.'],
  'pallet_lift.address': ['Motor del elevador de pallets (subir)', 'con 1 la plataforma sube.'],
  'pallet_lift.reverseAddress': ['Motor del elevador de pallets (bajar)', 'con 1 la plataforma baja.'],
  'arm.address': ['Válvula de giro del brazo (ir al destino)', 'con 1 el brazo gira hacia su posición de destino.'],
  'arm.reverseAddress': ['Válvula de retorno del brazo (volver al origen)', 'con 1 el brazo regresa a su posición de origen.'],
  'arm.gripAddress': ['Pinza del brazo', 'con 1 la pinza se cierra y sujeta la caja; con 0 la suelta.'],
  'elevator.address': ['Motor de la cabina (subir)', 'con 1 la cabina sube.'],
  'elevator.reverseAddress': ['Motor de la cabina (bajar)', 'con 1 la cabina baja.'],
  'elevator.doorOpenAddress': ['Motor de la puerta (abrir)', 'con 1 la puerta de la cabina se abre.'],
  'elevator.doorCloseAddress': ['Motor de la puerta (cerrar)', 'con 1 la puerta de la cabina se cierra.'],
  'diverter.address': ['Desviador de cajas', 'con 1 se activa y empuja la caja hacia la otra salida; con 0 la deja pasar derecho.'],
  'dispenser.address': ['Tolva dosificadora', 'con 1 suelta cajas sobre la banda (avanza al ritmo de la banda).'],
  'lamp.address': ['Piloto luminoso', 'con 1 se enciende.'],
  'tower.address': ['Luz roja de la torreta', 'con 1 se enciende la luz roja.'],
  'tower.amberAddress': ['Luz ámbar de la torreta', 'con 1 se enciende la luz ámbar.'],
  'tower.greenAddress': ['Luz verde de la torreta', 'con 1 se enciende la luz verde.'],
  'tower.soundAddress': ['Sirena de la torreta', 'con 1 suena la sirena.'],
  'traffic.address': ['Luz roja del semáforo', 'con 1 se enciende la luz roja.'],
  'traffic.amberAddress': ['Luz ámbar del semáforo', 'con 1 se enciende la luz ámbar.'],
  'traffic.greenAddress': ['Luz verde del semáforo', 'con 1 se enciende la luz verde.'],
  'buzzer.address': ['Sirena acústica', 'con 1 suena.'],
  'score_display.address': ['Marcador de cuenta', 'muestra en pantalla lo que va contando el contador de esa dirección; sólo lo lees, no lo mandas.'],
};

// Todas las señales de la planta que apuntan a `address`, con su significado físico. Si varias, se listan todas.
function meaningOf(plant, address) {
  const parts = [];
  let category = '', device = '';
  for (const o of plant) {
    for (const [field, value] of Object.entries(o)) {
      if (!/^address$|Address$/.test(field) || value !== address) continue;
      const entry = FIELDS[`${o.type}.${field}`];
      if (!entry) continue;
      const [what, when] = entry;
      parts.push(`${what}${plant.filter((x) => Object.entries(x).some(([f, v]) => /^address$|Address$/.test(f) && v === address)).length > 1 ? ` (${o.label})` : ''}: ${typeof when === 'function' ? when(o) : when}`);
      category ||= CATEGORY[o.type] || (/^(%I)/.test(address) ? 'Sensor' : 'Actuador');
      device ||= `${o.label} · ${TYPE_NAMES[o.type]?.name || o.type}`;
    }
  }
  return { meaning: parts.join(' '), category, device };
}

// Qué clases de instrucción Ladder usa el programa de referencia (sólo tipos, con el nombre que ve el alumno en su biblioteca).
const TYPE_LABELS = [
  ['contacto_no', 'Contacto NA', 'deja pasar la corriente cuando su señal vale 1'],
  ['contacto_nc', 'Contacto NC', 'deja pasar la corriente cuando su señal vale 0'],
  ['bobina', 'Bobina', 'enciende una salida mientras le llega corriente'],
  ['bobina_set', 'Bobina SET', 'enciende una salida y la deja encendida (memoria)'],
  ['bobina_reset', 'Bobina RESET', 'apaga una salida que quedó en memoria'],
  ['temporizador_ton', 'Temporizador TON', 'retarda el encendido el tiempo que le indiques'],
  ['temporizador_tof', 'Temporizador TOF', 'retarda el apagado el tiempo que le indiques'],
  ['temporizador_tp', 'Temporizador TP', 'da un pulso de duración fija'],
  ['contador_ctu', 'Contador CTU', 'cuenta hacia arriba cada vez que llega un pulso'],
  ['contador_ctd', 'Contador CTD', 'cuenta hacia abajo cada vez que llega un pulso'],
];
function ladderMinOf(project) {
  const used = new Set();
  for (const r of project.rungs || []) for (const e of [...(r.elementos || []), ...(r.ramaParalela || [])]) used.add(e.tipo);
  return TYPE_LABELS.filter(([type]) => used.has(type)).map(([type, name, para]) => ({ type, name, para }));
}

module.exports = { meaningOf, ladderMinOf, FIELDS, TYPE_LABELS, CATEGORY };
