// Explanations of observable behaviour, not a published Ladder solution.
function explain(n,f){
  const on=a=>f.on.includes(a);
  switch(n){
    case 1:return on('%Q0.0')
      ? ['La orden queda memorizada: soltar Marcha no elimina la marcha. Paro tiene prioridad.','El motor no debe detenerse sólo por soltar Marcha.']
      : ['Sin una nueva orden de Marcha, motor y piloto permanecen apagados. Paro NC vale 1 en reposo y 0 al pulsarlo.','Soltar Paro no debe provocar un rearranque automático.'];
    case 2:return on('%Q0.2')
      ? ['Hay dos órdenes opuestas a la vez. El conflicto detiene ambos sentidos y activa la alarma.','Nunca deben energizarse Directa e Inversa simultáneamente.']
      : ['Sólo una orden permite girar en su sentido; sin órdenes el motor se detiene.','No debe girar en el sentido contrario ni conservar la alarma al eliminar el conflicto.'];
    case 3:return on('%I0.1')
      ? ['La propia caja activa B1. El sensor corta cinta y piloto aunque Marcha siga activada.','La caja no debe atravesar el sensor con la cinta todavía encendida.']
      : ['Marcha permite transportar la caja hasta B1. El sensor responde a la posición, no a un tiempo estimado.','No pulses ni fuerces B1: debe activarlo la caja al llegar.'];
    case 4:return on('%Q0.0')
      ? ['El TON ya completó 3 s continuos de Orden. Ahora permite la marcha del motor.','El aviso de espera no debe continuar encendido cuando el motor arranca.']
      : on('%I0.0')
        ? ['Orden inicia el TON. El aviso está encendido mientras transcurren los 3 s; el motor aún espera.','El motor no debe arrancar antes de completar 3 s continuos.']
        : ['Sin Orden, el TON y el motor están desactivados. Un nuevo intento debe contar los 3 s desde cero.','No debe conservar tiempo parcial ni mantener el motor al quitar Orden.'];
    case 5:return on('%I0.0')
      ? ['La demanda enciende el ventilador inmediatamente. El TOF retrasa el apagado, no el encendido.','El ventilador no debe esperar 4 s para arrancar.']
      : on('%Q0.0')
        ? ['Demanda ya vale 0: el piloto se apaga, pero el TOF mantiene el ventilador 4 s más.','No debe apagar el ventilador junto con el piloto ni mantenerlo indefinidamente.']
        : ['Sin demanda ni retardo pendiente, ventilador y piloto están apagados.','El ventilador no debe arrancar solo.'];
    case 6:return on('%Q0.1')
      ? ['Vaciado deja salir agua y bloquea la bomba. Los detectores cambian según el nivel real.','No debe llenar y vaciar simultáneamente ni forzar los sensores a mano.']
      : on('%Q0.0')
        ? ['La bomba llena desde nivel bajo hasta el alto. Superar el umbral bajo no debe interrumpir ese llenado.','No debe oscilar encendido/apagado cerca del 20% ni desbordar el 80%.']
        : ['Al llegar al 80%, se conserva el agua con la bomba apagada. Volverá a llenar cuando corresponda un nuevo ciclo desde nivel bajo.','La bomba no debe reactivarse repetidamente cerca del nivel alto.'];
    case 7:case 8:return on('%Q0.1')
      ? ['El retorno mueve el cilindro hacia B0; la salida de avance permanece apagada.','Avance y retorno nunca deben estar energizados juntos.']
      : on('%Q0.0')
        ? ['Una pulsación inicia el ciclo. Soltar Ciclo no lo cancela: el cilindro sigue hasta B1.','No debe depender de mantener el pulsador ni avanzar más allá del final de carrera.']
        : on('%Q0.2')
          ? ['B1 confirma la posición de prensado. El cilindro espera 2 s con el piloto encendido antes de retornar.','No debe contar los 2 s desde el pulsador ni retornar antes de llegar a B1.']
          : ['El cilindro está en reposo, con B0 activo. Se requiere una nueva orden para empezar otro ciclo.','No debe repetir ciclos por sí solo ni mover el cilindro al soltar Paro.'];
    case 9:return on('%Q0.1')
      ? [on('%I0.1')?'B1 detecta la pieza y ordena la vía B.':'B1 ya vale 0, pero el TOF sostiene la vía B durante 1.5 s para dejar pasar la pieza.','No debe volver a la vía A antes de terminar el paso ni retener B para siempre.']
      : ['La vía A es la posición normal. La caja pasa por la cinta, el detector y el desvío hacia la rampa cuando corresponde.','El retardo debe comenzar al perder B1, no al activar Marcha.'];
    case 10:return on('%Q0.1')
      ? ['B1 inicia una parada de 2 s. El piloto identifica la espera y la caja permanece quieta.','La cinta no debe seguir avanzando durante la espera.']
      : ['Tras la espera, la caja sale del sensor y llega al rack. El ciclo de espera se rearma al abandonar B1.','No debe quedarse bloqueada en B1 ni repetir la espera para la misma detección.'];
    case 11:return on('%Q0.5')||on('%Q0.6')
      ? ['El primer jugador válido conserva su victoria. Las pulsaciones posteriores no cambian el resultado.','No debe declarar dos ganadores ni quitar la victoria al soltar el botón.']
      : on('%Q0.4')
        ? ['Ahora habilita la competencia: cuenta una pulsación nueva, no un botón que ya estaba sostenido.','Una pulsación anterior a Ahora no debe convertirse en victoria.']
        : ['Preparados y Atentos son fases de espera. Una pulsación anticipada se ignora; Reiniciar limpia el resultado.','No debe conceder una victoria antes de Ahora.'];
    case 12:return on('%Q1.1')
      ? ['Se pulsó un color fuera de orden. Error queda visible hasta Reiniciar.','No debe aceptar Rojo como primer color ni mostrar Acierto junto con Error.']
      : on('%Q0.6')
        ? ['Se recibieron cuatro pulsaciones nuevas en el orden Verde, Rojo, Amarillo, Azul. El resultado queda guardado.','No debe perder el acierto al soltar Azul ni pedir que se mantengan cuatro botones.']
        : on('%Q0.5')
          ? ['En Tu turno, cada pulsación y liberación aporta un color. Sólo se acepta la secuencia mostrada.','No debe avanzar varios pasos por mantener pulsado ni aceptar un color fuera de orden.']
          : ['Escucha muestra cuatro luces durante 800 ms cada una. Después se habilita Tu turno.','No debes responder mientras Escucha está activo; no debe validarse una respuesta anticipada.'];
  }
}
function teach(n,project,cues,frames){
  const defaults=['motor','motor','sensor','motor','motor','tank','cylinder','cylinder','diverter','rack','game_signal','game_pad'];
  const initial=[
    'Motor y piloto apagados; Marcha suelto y Paro NC en reposo.',
    'Ambos selectores desactivados, motor detenido y alarma apagada.',
    'Caja al inicio de la cinta; Marcha apagada y B1 sin detectar.',
    'Orden apagada; aviso y motor apagados, TON sin tiempo acumulado.',
    'Demanda apagada; ventilador y piloto apagados.',
    'Depósito al 10%; Automático y Vaciado apagados, bomba detenida.',
    'Cilindro recogido, B0 activo y ambas salidas apagadas.',
    'Cilindro recogido, B0 activo; piloto y salidas apagados.',
    'Caja al principio de la cinta; desviador en vía A, línea detenida.',
    'Caja antes de B1; cinta detenida y rack vacío.',
    'Ningún ganador ni fase activa; los jugadores esperan Iniciar.',
    'Colores y resultados apagados; se espera Iniciar.'
  ];
  // Several engine transitions can coincide with one user action.
  const merged=[];
  for(const c of cues){const last=merged.at(-1);if(last&&last.at===c.at){last.text+=' '+c.text;if(c.gesture)Object.assign(last,{gesture:c.gesture,targetId:c.targetId});}else merged.push({...c});}
  for(const [i,c] of merged.entries()){
    const f=frames.find(f=>f.at===c.at);
    const target=project.plant.find(o=>o.id===c.targetId)||project.plant.find(o=>o.type===defaults[n-1]);
    c.targetId=i===0?null:target.id;
    c.gesture=c.gesture||'observe';
    c.title=i===0?'Así comienza la escena':c.gesture==='press'?`Pulsar ${target.label}`:c.gesture==='release'?`Soltar ${target.label}`:c.gesture==='toggle'?`Clic en ${target.label}`:`Observar ${target.label}`;
    c.action=i===0?'Revisa la planta completa antes de iniciar.':c.gesture==='observe'?'Observa el equipo resaltado. No hay clic: el proceso actúa automáticamente.':`${c.gesture==='release'?'Se suelta el pulsador':c.gesture==='toggle'?'Un clic cambia y conserva la posición del selector':'El cursor pulsa y mantiene el mando'} · ${target.address}.`;
    c.expected=i===0?initial[n-1]:c.text;
    [c.why,c.avoid]=explain(n,f);
    if(i===0){c.why='Los mandos cambian las entradas; el programa decide las salidas y los sensores responden al proceso. El cursor es una demostración, no tu ratón.';c.avoid='No debe arrancar ningún actuador antes de dar la orden. Los sensores muestran el estado inicial del proceso.';}
    if(c.ending){c.title='Así debe quedar al terminar';c.targetId=null;c.action='Revisa toda la escena y compara las señales con el estado final.';}
    c.signals=Object.keys(project.tablaMapeo).filter(a=>/^%[IQ]/.test(a)&&f.on.includes(a)!==(i?frames.find(f=>f.at===merged[i-1].at).on.includes(a):false));
  }
  return merged;
}
module.exports={teach};
