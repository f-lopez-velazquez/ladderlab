/* Build-time only: record the actual plant/PLC engines, never publish the program. */
const {reference}=require('./reference-practice.cjs');
const {LadderEngine}=require('../../../public/ladder-engine');
const P=require('../../../public/plant-engine');
const {teach}=require('./teaching-practice.cjs');
const events = [
  [[.5,0,1,'Pulsa Marcha: arranca el motor.'],[.8,0,0,'Suelta Marcha: observa que sigue girando.'],[2.5,1,1,'Pulsa Paro: motor y piloto se apagan.'],[3,1,0,'Suelta Paro: no debe arrancar solo.']],
  [[.5,0,1,'Activa Directa: el motor gira.'],[2,1,1,'Activa también Inversa: conflicto, motor parado y alarma encendida.'],[3.5,0,0,'Retira Directa: gira en sentido inverso.'],[5,1,0,'Retira Inversa: motor detenido.']],
  [[.5,0,1,'Activa Marcha: sigue la caja hasta que B1 detenga la cinta.']],
  [[.5,0,1,'Activa Orden: aviso encendido durante 3 s; después arranca el motor.'],[4.8,0,0,'Retira Orden: motor y aviso apagados.']],
  [[.5,0,1,'Activa Demanda: ventilador y piloto encendidos.'],[2,0,0,'Retira Demanda: el piloto se apaga, el ventilador continúa 4 s.']],
  [[.5,0,1,'Activa Automático: llena desde el 10% hasta el 80%.'],[9,1,1,'Activa Vaciado: la bomba permanece apagada mientras baja el nivel.'],[18,1,0,'Cierra Vaciado: vuelve a llenar si el nivel está por debajo del 20%.']],
  [[.5,0,1,'Pulsa Ciclo: avanza hasta B1 y regresa hasta B0.'],[.8,0,0,'Suelta Ciclo: la secuencia continúa y termina sin repetirse.']],
  [[.5,0,1,'Pulsa Ciclo: el cilindro avanza hasta B1.'],[.8,0,0,'Suelta Ciclo: en B1 espera 2 s con H1 encendido y después retorna.']],
  [[.5,0,1,'Activa Línea: la caja activa B1 y entra a la rampa; el TOF mantiene el desvío 1.5 s tras perder la detección.']],
  [[.5,0,1,'Activa Línea: la caja espera 2 s en B1 y después continúa hasta el rack.']],
  [[.5,2,1,'Pulsa Iniciar: Preparados → Atentos → Ahora.'],[.7,2,0,'Espera la señal Ahora.'],[1,0,1,'Azul pulsa antes de tiempo: no gana.'],[2,0,0,'Azul libera su botón; todavía espera.'],[4,0,1,'Azul pulsa después de Ahora: gana y bloquea el resultado.'],[4.2,0,0,'Suelta Azul: conserva su victoria.'],[4.8,1,1,'Coral pulsa después: no cambia al ganador.'],[5,1,0,'Resultado conservado.'],[6,3,1,'Pulsa Reiniciar: borra el resultado.'],[6.2,3,0,'Listo para otra ronda.']],
  [[.5,4,1,'Pulsa Iniciar: observa Verde → Rojo → Amarillo → Azul, 800 ms cada uno.'],[.7,4,0,'Escucha: espera hasta Tu turno.'],[4.2,0,1,'Tu turno: pulsa Verde.'],[4.4,0,0,'Suelta Verde.'],[4.8,1,1,'Pulsa Rojo.'],[5,1,0,'Suelta Rojo.'],[5.4,2,1,'Pulsa Amarillo.'],[5.6,2,0,'Suelta Amarillo.'],[6,3,1,'Pulsa Azul: secuencia correcta.'],[6.2,3,0,'Suelta Azul: resultado de acierto.'],[7.2,5,1,'Pulsa Reiniciar para borrar el resultado.'],[7.4,5,0,'Listo para otra ronda.']]
];
events[11].push([8.2,4,1,'Inicia otra ronda para comprobar un error.'],[8.4,4,0,'Suelta Iniciar y observa otra vez los cuatro colores.'],[12,1,1,'Pulsa Rojo en lugar de Verde: debe aparecer Error, nunca Acierto.'],[12.2,1,0,'Suelta Rojo: el error permanece visible.'],[13,5,1,'Pulsa Reiniciar: borra el error.'],[13.2,5,0,'Suelta Reiniciar: listo para un nuevo intento.']);
const durations=[4.5,6,9,6,7,27,6,8,8,12,7,14];
const round=n=>Math.round(n*1000)/1000;
function record(n){
  const project=reference(n), model=new P.PlantEngine(project.plant), engine=new LadderEngine();
  engine.detener(); engine.rungs=project.rungs; engine.tablaMapeo=project.tablaMapeo;
  const frames=[],cues=[{at:0,text:'Estado inicial. Observa los mismos componentes que encontrarás al cargar la práctica.'}];
  const script=events[n-1]; let next=0;
  for(let ms=0;ms<=durations[n-1]*1000;ms+=20){
    while(next<script.length && ms>=script[next][0]*1000){
      const [at,bit,value,text]=script[next++],address=`%I${Math.floor(bit/8)}.${bit%8}`;
      const object=project.plant.find(o=>o.address===address&&P.CATALOG[o.type].input);
      if(!object)throw new Error(`P${n}: missing control ${address}`);
      if(object.type==='switch') {if(model.state(object.id).latched!==!!value)model.interact(object.id);}
      else model.interact(object.id,value?'press':'release');
      cues.push({at:at*1000,text,targetId:object.id,gesture:object.type==='switch'?'toggle':value?'press':'release'});
    }
    Object.entries(model.inputs()).forEach(([a,v])=>engine.forzarEntrada(a,v));
    engine.ejecutarCiclo(ms);
    model.tick(.02,a=>engine.leerValor(a));
    if(ms%100!==0)continue;
    const states={};
    for(const o of project.plant){
      const s=model.state(o.id)||{removed:true},f={};
      for(const k of ['x','y','rotation','position','volume','pressed','latched','discarded','flow','removed','beltDistance','shaftAngle','flowDistance'])if(s[k]!=null)f[k]=typeof s[k]==='number'?round(s[k]):s[k];
      if(s.stored)f.stored=s.stored.length;
      if(s.holder)f.holder=s.holder;
      states[o.id]=f;
    }
    frames.push({at:ms,on:Object.keys(project.tablaMapeo).filter(a=>/^%[IQ]/.test(a)&&engine.leerValor(a)),states});
  }
  // Explain observed transitions, using the recorded engine state, not guessed times.
  const cue=(after,predicate,text,address)=>{const f=frames.find(f=>f.at>=after&&predicate(f));if(!f)throw new Error(`P${n}: missing demonstration outcome: ${text}`);cues.push({at:f.at,text,targetId:project.plant.find(o=>o.address===address||o.lightAddress===address)?.id});};
  const on=(f,a)=>f.on.includes(a);
  if(n===3)cue(500,f=>on(f,'%I0.1')&&!on(f,'%Q0.0'),'B1 detecta la caja: cinta y piloto apagados. La caja permanece detenida ante el sensor.');
  if(n===4)cue(500,f=>on(f,'%Q0.0'),'El TON completó 3 s: el aviso se apaga y el motor arranca mientras Orden siga activa.');
  if(n===5)cue(2000,f=>!on(f,'%Q0.0'),'El TOF completó los 4 s desde que se retiró Demanda: ahora el ventilador se detiene.');
  if(n===6){
    cue(500,f=>on(f,'%I0.3')&&!on(f,'%Q0.0'),'Nivel alto alcanzado: la bomba se detiene. El depósito conserva el nivel hasta abrir Vaciado.');
    cue(18000,f=>on(f,'%I0.3')&&!on(f,'%Q0.0'),'Segundo llenado terminado al nivel alto: bomba apagada de nuevo.');
  }
  if(n===7||n===8){
    cue(500,f=>on(f,n===7?'%Q0.1':'%Q0.2'),n===7?'B1 alcanzado: comienza el retorno automático.':'B1 alcanzado: cilindro detenido, H1 encendido y espera TON de 2 s.');
    if(n===8)cue(2500,f=>on(f,'%Q0.1'),'Termina la espera de 2 s: H1 se apaga y comienza el retorno.');
    cue(n===7?2600:4600,f=>!on(f,'%Q0.0')&&!on(f,'%Q0.1')&&!on(f,'%Q0.2'),'B0 alcanzado: ciclo terminado. Permanece en reposo hasta una nueva orden.');
  }
  if(n===9){
    cue(500,f=>on(f,'%I0.1'),'B1 detecta la caja: el desviador cambia a la vía B y se enciende H1.');
    cue(3000,f=>!on(f,'%I0.1')&&on(f,'%Q0.1'),'B1 ya no detecta: el TOF conserva el desvío y H1 durante 1.5 s.');
    cue(4200,f=>!on(f,'%Q0.1'),'Retardo terminado: el desviador vuelve a la vía A y H1 se apaga.');
  }
  if(n===10){
    cue(500,f=>on(f,'%Q0.1'),'Caja en B1: la cinta se detiene 2 s con el piloto de espera encendido.');
    cue(3500,f=>on(f,'%Q0.0'),'Espera terminada: la cinta vuelve a mover la caja hacia el rack.');
    const rack=project.plant.find(o=>o.type==='rack');
    cue(5000,f=>f.states[rack.id].stored===1,'La caja llegó al rack: una pieza almacenada.');
  }
  if(n===11){
    cue(500,f=>on(f,'%Q0.3'),'Preparados terminó: se enciende Atentos. Todavía no se puede ganar.','%Q0.3');
    cue(2000,f=>on(f,'%Q0.4'),'Ahora se enciende: la siguiente pulsación válida puede ganar.','%Q0.4');
  }
  if(n===12)for(const start of [500,8200]){
    for(const [address,color] of [['%Q0.1','Rojo'],['%Q0.2','Amarillo'],['%Q0.3','Azul']])cue(start,f=>on(f,'%Q0.4')&&on(f,address),`Escucha: ahora se ilumina ${color} durante 800 ms; recuerda su posición en la secuencia.`,address);
    cue(start,f=>on(f,'%Q0.5'),'La demostración de colores termina: Tu turno se enciende. La primera respuesta debe ser Verde.','%Q0.5');
  }
  const endings=[
    'Motor y piloto apagados. Soltar Paro no los volvió a encender.',
    'Motor y alarma apagados al retirar ambas órdenes. Nunca hubo dos sentidos activos.',
    'La caja queda detenida en B1. Marcha sigue activada, pero cinta y piloto están apagados.',
    'Motor y aviso apagados al retirar Orden. El próximo arranque deberá esperar 3 s nuevos.',
    'Ventilador detenido tras los 4 s posteriores a la retirada de Demanda.',
    'Depósito de nuevo al 80% y bomba apagada tras completar llenado, vaciado y segundo llenado.',
    'Cilindro de vuelta en B0, salidas apagadas y sin repetir el ciclo.',
    'Cilindro de vuelta en B0, piloto y salidas apagados después de avanzar, esperar 2 s y regresar.',
    'Caja descartada por la rampa, desviador en vía A y piloto apagado. La cinta sigue activa porque Línea permanece habilitada.',
    'Una caja almacenada en el rack. La cinta continúa porque Línea sigue habilitada y B1 ya está libre.',
    'Reiniciar dejó el tablero sin ganador ni fase activa; listo para otra ronda.',
    'Se comprobó un acierto y un error de orden. Reiniciar dejó ambos resultados apagados.'
  ];
  cues.push({at:durations[n-1]*1000,text:endings[n-1],ending:true});
  cues.sort((a,b)=>a.at-b.at);
  return {version:2,id:String(n).padStart(2,'0'),duration:durations[n-1]*1000,plant:project.plant,recreation:project.recreation||null,signals:Object.fromEntries(Object.entries(project.tablaMapeo).filter(([a])=>/^%[IQ]/.test(a)).map(([a,s])=>[a,s.nombre])),cues:teach(n,project,cues,frames),frames};
}
module.exports={record};
