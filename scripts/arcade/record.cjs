// Build-only demonstrations: the public files contain states, never Ladder solutions.
const {reference}=require('./reference.cjs');
const {record:course}=require('./legacy/record-practice.cjs');
const {LadderEngine}=require('../../public/ladder-engine');
const P=require('../../public/plant-engine');
const A=require('../../public/arcade-model');
const D=require('../../public/diagnostics');
function script(kind){
  const events=[],cues=[];
  const watch=(at,label,title,expected,avoid)=>cues.push({at:Math.round(at*1000),label,title,expected,avoid,gesture:'observe'});
  const press=(at,label,title,expected,avoid,hold=.2,quiet=false)=>{
    events.push({at:Math.round(at*1000),label,value:true},{at:Math.round((at+hold)*1000),label,value:false});
    if(!quiet){cues.push({at:Math.round(at*1000),label,title,expected,avoid,gesture:'press'});cues.push({at:Math.round((at+hold)*1000),label,title:`Suelta ${label}`,expected:'La entrada del botón vuelve a 0. El programa conserva o termina la acción según las reglas de esta ronda.',avoid:'No debe quedar una entrada pulsada después de soltar el mando.',gesture:'release'});}
  };
  const start=kind==='horses'?'START':'Iniciar',reset=kind==='horses'?'REINICIAR':'Reiniciar';
  watch(0,start,'Antes de comenzar','El tablero está en reposo. Cada mando es una entrada; cada luz o movimiento responde a una salida del Ladder.','La planta no debe empezar a jugar sin una orden y un programa.');
  press(.5,start,'Inicia la ronda','El programa habilita el juego; observa sus señales antes de pulsar.','No confundas la pulsación de una entrada con una salida: el Ladder decide qué activar.');
  let duration;
  if(kind==='gato'){
    press(1.2,'Casilla 1','X elige la primera casilla','Aparece X en la casilla 1 y el turno pasa a O.','Una casilla no debe mostrar X y O a la vez.');
    press(1.8,'Casilla 1','Prueba una casilla ocupada','La X permanece. Pulsar de nuevo una casilla ocupada no consume el turno de O.','No debe sustituir una marca ni adelantar el turno.');
    for(const [at,n,who]of [[2.5,4,'O'],[3.2,2,'X'],[3.9,5,'O'],[4.6,3,'X']])press(at,`Casilla ${n}`,`Juega ${who} en casilla ${n}`,`Se conserva ${who} en la casilla ${n}. ${n===3?'X completa la fila 1–2–3 y se enciende Victoria.':'Las marcas anteriores permanecen.'}`,'No debe cambiar una casilla que ya está ocupada.');
    press(5.3,'Casilla 9','Prueba el bloqueo tras ganar','La casilla 9 sigue vacía. El resultado ya está cerrado.','No deben aceptarse más jugadas después de la victoria.');
    press(6,reset,'Reinicia el tablero','Se borran marcas y victoria; hace falta Iniciar para otra partida.','No deben quedar marcas ni turnos de la partida anterior.');duration=6.6;
  }
  if(kind==='race'){
    press(1.2,'Piloto azul','Mantén el mando azul','La nave azul avanza mientras la salida está activa. La nave dorada permanece en origen.','Esta pista es continua: no confundirla con los pasos discretos del hipódromo.',5.5);
    watch(3.5,'Nave azul','Sigue el recorrido','La nave continúa avanzando; el sensor de llegada todavía está desactivado.','La bandera no debe activarse antes de llegar.');
    watch(6.3,'Bandera de llegada','Primera llegada','Se enciende la bandera y quedan bloqueados ambos avances.','La otra nave no debe seguir moviéndose después del resultado.');
    press(7.2,'Piloto dorado','Prueba el bloqueo','La nave dorada permanece en el origen aunque pulses.','Un jugador tardío no debe cambiar el ganador.');
    press(8,reset,'Vuelve al origen','Ambas naves vuelven a cero y la bandera se apaga.','No debe quedar un sensor de llegada activo después de reiniciar.');duration=8.6;
  }
  if(kind==='targets'){
    press(1,'Objetivo 6','Pulsa un objetivo apagado','El golpe no cuenta: sólo se acepta el objetivo que está iluminado.','Pulsar cualquier botón no debe dar un acierto.');
    for(let i=1;i<=6;i++)press(1.5+(i-1)*2,`Objetivo ${i}`,`Golpea el objetivo ${i}`,i===6?'Se enciende Acierto al completar los seis objetivos.':`El objetivo ${i} está habilitado en su ventana de 2 s. La secuencia continúa hasta el siguiente.`,'Mantener pulsado no debe sustituir seis golpes válidos.');
    press(12.2,reset,'Limpia la ronda','Acierto y Tiempo agotado se apagan.','No conservar un resultado antiguo.');
    press(12.8,start,'Prueba sin golpear','Se abre la primera ventana de 2 s. Esta vez no pulses el objetivo.','El programa no debe inventar un golpe.');
    watch(15,'Tiempo agotado','Termina la ventana','Tiempo agotado se enciende y los objetivos dejan de aceptar aciertos.','No debe encender Acierto cuando se agotó el tiempo.');duration=15.5;
  }
  if(kind==='memory'){
    press(1.2,'Carta 1','Revela la primera carta','Aparece una estrella; la primera elección queda guardada.','No revelar todas las cartas con una sola pulsación.');
    press(1.8,'Carta 2','Prueba una pareja diferente','Aparece un rayo. Se muestra Intenta de nuevo y ambas cartas quedan visibles 1.2 s.','Una pareja diferente no debe quedar acertada.');
    watch(3.2,'Carta 1','Oculta el fallo','Las dos cartas vuelven a ocultarse al terminar el TON.','No deben ocultarse inmediatamente: el jugador necesita ver el fallo.');
    for(const [at,n]of [[3.7,1],[4.3,6],[6,2],[6.6,4],[8.3,3],[8.9,5]])press(at,`Carta ${n}`,`Revela la carta ${n}`,'Busca las parejas 1–6, 2–4 y 3–5. Cuando coinciden, ambas caras quedan visibles.','Una pareja acertada no debe volver a ocultarse por el temporizador.');
    watch(10.5,'Carta 5','Tres parejas completas','Las seis cartas permanecen reveladas: todas las parejas están resueltas.','No borrar un acierto al pulsar otra carta.');
    press(11.2,reset,'Reinicia la memoria','Todas las cartas se ocultan y se borran las elecciones.','No arrastrar parejas acertadas a la siguiente partida.');duration=11.8;
  }
  if(kind==='vault'){
    press(1.2,'Tecla 2','Prueba una clave incorrecta','La clave esperada empieza por 1. Pulsar 2 cancela el intento y no abre la puerta.','Una tecla fuera de orden no debe adelantar un paso.');
    press(1.8,start,'Empieza otro intento','Se habilita una nueva secuencia 1 → 2 → 3 → 4.','No conservar pasos del intento incorrecto.');
    for(let i=1;i<=4;i++)press(2+(i*.7),`Tecla ${i}`,`Introduce el paso ${i}`,i===4?'La combinación se completa y comienza la apertura.':`Se enciende Paso ${i}; espera la siguiente tecla de la combinación.`,'No abrir antes de completar los cuatro pasos.');
    watch(7,'Abrir cámara','Puerta abierta','El sensor de abierto está activo. El TOF mantiene la orden de apertura 4 s después de retirar su entrada.','No cerrar en el mismo instante en que se retira la entrada del TOF.');
    watch(10,'Abrir cámara','Retorno automático','La orden de apertura terminó; la puerta está cerrándose.','No confundir la salida apagada con una puerta ya físicamente cerrada.');
    watch(12,'Abrir cámara','Cerrado confirmado','El sensor de cerrado vuelve a activarse al terminar el recorrido.','No debe permanecer el sensor de abierto al llegar al cierre.');duration=12.5;
  }
  if(kind==='reactor'){
    for(let i=1;i<=4;i++)press(.5+i*.7,`Tecla ${i}`,`Sigue la señal ${i}`,i===4?'Se habilita FRENESÍ: pulsa y suelta sólo la tecla 1 hasta lograr 12 golpes.':`Se acepta la tecla ${i} y se ilumina la siguiente. Cada ventana dura como máximo 2 s.`,'Una tecla incorrecta o dejar vencer la ventana debe terminar con error.');
    press(4,'Tecla 1','Prueba mantener pulsado','El marcador suma sólo una vez mientras mantienes el botón.','Mantener pulsado no debe producir una cuenta continua.',1);
    for(let i=1;i<12;i++)press(5.4+(i-1)*.4,'Tecla 1',`Golpe ${i+1} de 12`,'Cada nueva pulsación suma un acierto. Suelta el botón entre golpes.','No contar más de una vez por flanco.',.2,i>1&&i<11);
    watch(9.8,'REACTOR ESTABLE','Reactor estabilizado','REACTOR ESTABLE está encendido; el marcador conserva 12 y FRENESÍ termina.','No seguir sumando ni mostrar error después de ganar.');
    press(10.4,reset,'Reinicia el reactor','Se apagan las fases y el marcador vuelve a cero.','No conservar pulsaciones de la ronda anterior.');
    press(11,start,'Comprueba el fallo','Empieza una nueva ronda con la tecla 1 iluminada.','Sólo la tecla iluminada es válida.');
    press(11.6,'Tecla 3','Pulsa una tecla equivocada','PULSO INCORRECTO se enciende; no hay victoria ni puntos nuevos.','No avanzar de fase con una tecla equivocada.');duration=12.2;
  }
  if(kind==='horses'){
    press(1.2,'Carril 1','Prueba antes de la salida','El caballo permanece en la posición 1 durante la cuenta regresiva.','No permitir ventaja antes de CARRERA ACTIVA.');
    watch(1.6,'CUENTA 2','Cuenta regresiva: dos','El segundo piloto releva al primero. Todavía no se puede avanzar.','No habilitar los carriles antes de terminar 3–2–1.');
    watch(2.6,'CUENTA 1','Cuenta regresiva: uno','Se enciende el último piloto de la cuenta.','No saltarse una fase ni dejar dos pilotos de cuenta encendidos.');
    watch(3.6,'CARRERA ACTIVA','Salida habilitada','La señal de carrera activa permite empezar; la sirena recibe su pulso de salida.','Los caballos deben seguir en origen hasta recibir una pulsación válida.');
    press(4,'Carril 1','Un golpe, un avance','El caballo 1 avanza de la posición 1 a la 2. Mantener pulsado no repite el avance.','No debe correr solo por dejar el botón presionado.',1);
    for(let i=1;i<150;i++)press(5.4+(i-1)*.4,'Carril 1',`Avance ${i+1} de 150`,'Cada pulsación nueva, separada por una liberación, añade un avance. La meta está en la posición 151.','No anunciar al ganador en la posición 150: falta el último avance.',.2,i!==1&&i!==148&&i!==149);
    watch(65,'Gana 1','Meta y ganador','El caballo 1 está en la posición 151. Gana 1 permanece activo y bloquea los demás carriles.','No permitir dos ganadores ni movimiento después de la meta.');
    press(65.5,'Carril 2','Comprueba el bloqueo','El caballo 2 permanece en origen porque ya hay un ganador.','Una pulsación tardía no debe cambiar el resultado.');
    press(66.2,reset,'Prepara otra carrera','Los cuatro caballos vuelven a la posición 1; cuenta, carrera y ganador quedan apagados.','No reiniciar automáticamente una carrera sin START.');duration=66.8;
  }
  watch(duration,reset,'Fin de la comprobación','Revisa los pasos y las señales. Esta es una solución de referencia: tu programa debe implementar las reglas que elijas.','Ver la demostración no añade código al proyecto ni mueve una placa conectada.');
  return {events:events.sort((a,b)=>a.at-b.at),cues:cues.sort((a,b)=>a.at-b.at),duration:Math.round(duration*1000)};
}
function record(kind){
  if(kind==='simon'||kind==='reflex')return {...course(kind==='simon'?12:11),id:kind};
  const project=reference(kind),scenario=script(kind),model=new P.PlantEngine(project.plant),engine=new LadderEngine(),frames=[];
  const errors=D.validate(project).filter(x=>x.level==='error');if(errors.length)throw Error(kind+': '+errors.map(x=>x.message).join('; '));
  engine.detener();engine.rungs=project.rungs;engine.tablaMapeo=project.tablaMapeo;
  const by=label=>{const o=project.plant.find(o=>o.label===label);if(!o)throw Error(kind+': missing '+label);return o;};let next=0;
  for(let ms=0;ms<=scenario.duration;ms+=20){
    while(next<scenario.events.length&&scenario.events[next].at<=ms){const e=scenario.events[next++];model.interact(by(e.label).id,e.value?'press':'release');}
    for(const[a,v]of Object.entries(model.inputs()))engine.forzarEntrada(a,v);
    engine.ejecutarCiclo(ms);model.tick(.02,a=>engine.leerValor(a));
    if(ms%100)continue;
    const states={};for(const o of project.plant){const s=model.state(o.id),f={};for(const k of ['position','stepIndex','pressed','latched'])if(s[k]!=null)f[k]=typeof s[k]==='number'?Math.round(s[k]*10000)/10000:s[k];states[o.id]=f;}
    frames.push({at:ms,on:Object.keys(project.tablaMapeo).filter(a=>/^%[IQ]/.test(a)&&engine.leerValor(a)),states,counts:Object.fromEntries(project.plant.filter(o=>o.type==='score_display').map(o=>[o.address,engine.contadores[o.address]?.valor||0]))});
  }
  const cues=scenario.cues.map((c,i)=>({...c,label:undefined,targetId:by(c.label).id,text:c.expected,action:c.gesture==='observe'?'Observa el resultado y las señales del tablero.':`${c.gesture==='press'?'Pulsa':'Suelta'} ${c.label}; mira cómo responde la planta.`,why:A.GAMES[kind].steps.join(' '),signals:frames[c.at/100].on.filter(a=>!i||!frames[scenario.cues[i-1].at/100].on.includes(a)),ending:i===scenario.cues.length-1}));
  return {version:2,id:kind,duration:scenario.duration,plant:project.plant,recreation:project.recreation,signals:Object.fromEntries(Object.entries(project.tablaMapeo).filter(([a])=>/^%[IQ]/.test(a)).map(([a,s])=>[a,s.nombre])),cues,frames};
}
module.exports={record,script};
if(require.main===module){const fs=require('node:fs');for(const kind of Object.keys(A.GAMES).filter(kind=>!A.GAMES[kind].timeline)){const r=record(kind);fs.writeFileSync(`public/practicas/arcade-${kind}-demo.json`,JSON.stringify(r)+'\n');console.log(kind,r.cues.length+' pasos',r.frames.length+' estados');}}
