/* Vocabulario breve para las fichas. Se muestra sólo cuando el término aparece
   en esa práctica: explica el proceso sin convertir la portada en un manual. */
const TERMS = [
  ['Fotocélula', /fotoc[eé]lula|sensor(?:es)? (?:de proximidad )?óptic/i, 'Sensor que usa un haz de luz para detectar si una pieza llegó a una posición.'],
  ['Paletizado', /paleti[sz]ado/i, 'Proceso de recoger y acomodar cajas o piezas para almacenarlas o transportarlas de forma ordenada.'],
  ['Pallet', /pallet/i, 'Tarima o plataforma sobre la que se agrupa mercancía para moverla o almacenarla.'],
  ['Rack', /\brack/i, 'Estantería industrial con posiciones definidas para guardar cajas o pallets.'],
  ['Final de carrera', /final(?:es)? de carrera/i, 'Sensor que confirma que un mecanismo llegó al extremo permitido de su recorrido.'],
  ['Enclavamiento', /enclavamiento|interbloqueo/i, 'Condición de seguridad que impide activar dos movimientos incompatibles o avanzar sin permiso.'],
  ['Contactor', /contactor/i, 'Interruptor accionado eléctricamente que conecta o desconecta un motor u otra carga.'],
  ['Torreta de estado', /torreta/i, 'Columna de luces que comunica de un vistazo si la máquina está operando, esperando o en falla.'],
  ['Temporizador TON', /\bTON\b|temporizador a la conexi[oó]n/i, 'Activa su salida después de que una condición permanece encendida durante el tiempo ajustado.'],
  ['Temporizador TOF', /\bTOF\b|retardo a la desconexi[oó]n/i, 'Mantiene su salida encendida un tiempo después de desaparecer la orden.'],
  ['Flanco', /\bflanco/i, 'Cambio instantáneo de 0 a 1 o de 1 a 0; sirve para contar una acción una sola vez.'],
  ['Histéresis', /hist[eé]resis/i, 'Usa umbrales distintos para encender y apagar, evitando cambios repetidos cerca del mismo nivel.'],
  ['Marcha en seco', /marcha en seco/i, 'Una bomba funciona sin líquido; puede calentarse y dañarse.'],
  ['Mando bimanual', /bimanual/i, 'Orden que exige accionar dos mandos casi al mismo tiempo para mantener las manos fuera del peligro.'],
  ['Secuenciador', /secuenciador|secuencia por etapas|secuencia secuencial/i, 'Divide el ciclo en pasos y permite avanzar sólo cuando termina el paso actual.'],
  ['Dosificación', /dosificaci[oó]n|dosificar/i, 'Entrega una cantidad controlada de material o líquido.'],
  ['Lote', /\blote|batch/i, 'Grupo de piezas o cantidad de producto que se procesa como una unidad.'],
  ['Sistema dúplex', /d[uú]plex/i, 'Dos equipos comparten el trabajo y pueden alternarse o respaldarse si uno falla.'],
  ['Cola FIFO', /\bFIFO\b/i, 'Atiende las solicitudes en el mismo orden en que llegaron: la primera en entrar es la primera en salir.'],
  ['Cinemática', /cinem[aá]tic/i, 'Describe posiciones y movimientos de los mecanismos sin calcular las fuerzas que los producen.'],
  ['Anticiclado', /anti-?ciclado/i, 'Impide que un motor vuelva a arrancar inmediatamente y protege al equipo de arranques repetidos.'],
  ['Deshielo', /deshielo/i, 'Ciclo que detiene el frío y elimina el hielo acumulado en el evaporador.'],
  ['Esclusa', /esclusa/i, 'Recinto con dos compuertas que controla el paso entre zonas o niveles sin abrir ambas a la vez.'],
  ['Falla retentiva', /falla retentiva|alarma retenida|retenci[oó]n de alarma/i, 'Falla que permanece memorizada aunque desaparezca su causa, hasta que un operador la reconozca y rearme.'],
  ['Rearme', /rearme|rearmar|reposici[oó]n/i, 'Acción consciente del operador para permitir que una máquina vuelva a trabajar después de una parada o falla.'],
  ['Consigna', /consigna|setpoint/i, 'Valor objetivo que el proceso debe alcanzar o mantener.'],
  ['Triaje', /triaje/i, 'Clasificación de piezas para separar las aceptadas de las rechazadas.'],
];

function termsOf(def, limit = 6) {
  const text = [def.title, def.scenario, def.objective, ...(def.goals || []), ...(def.concepts || [])].join(' ');
  return TERMS.filter(([, pattern]) => pattern.test(text)).slice(0, limit).map(([term, , definition]) => ({ term, definition }));
}

module.exports = { TERMS, termsOf };
