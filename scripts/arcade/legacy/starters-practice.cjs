/* Student materials only: equipment and signal names. No program or answer key. */
const P=require('../../../public/plant-engine'), S=require('../../../public/project'), A=require('../../../public/arcade-model');
const titles=[
  'Marcha y paro con memoria',
  'Órdenes de giro excluyentes',
  'Cinta con paro por fotocélula',
  'Arranque con retardo TON',
  'Ventilación posterior con TOF',
  'Control de nivel entre dos umbrales',
  'Ciclo de cilindro con finales de carrera',
  'Prensado con temporización y anti-repetición',
  'Enrutamiento con sensor y desviador',
  'Transporte con estación de espera',
  'Duelo de reflejos',
  'Simon de secuencia fija'
];
function make(n){
 let p={version:'4.0.0',nombre:`P${String(n).padStart(2,'0')} - ${titles[n-1]}`,board:'uno',tablaMapeo:{},rungs:[],plant:[],workspace:{plantWidth:1200,plantHeight:720,ladderWidth:1400,ladderHeight:1200}};
 function add(type,name,address,x,y,patch={}){const o=P.create(type,{label:name,address,x,y,...patch});p.plant.push(o);if(address)symbol(address,name);return o;}
 function symbol(a,name){p.tablaMapeo[a]={nombre:name,pin:null,tipo:a.startsWith('%I')?'DI':'DO',comentario:'',...(a.startsWith('%I')?{wiring:'pullup-low'}:{})};}
 const sw=(name,a,x=130)=>add('switch',name,a,x,180);
 const btn=(name,a,x=130,type='button_no')=>add(type,name,a,x,180);
 const lamp=(name,a,x=620)=>add('lamp',name,a,x,210);
 const motor=(a='%Q0.0')=>add('motor','M1',a,650,220);
 if(n===1){btn('S1_MARCHA','%I0.0');btn('S2_PARO_NC','%I0.1',340,'button_nc');motor();lamp('H1_MARCHA','%Q0.1',870);symbol('%Q0.1','H1_MARCHA');}
 if(n===2){sw('S1_DIRECTA','%I0.0');sw('S2_INVERSA','%I0.1',340);const m=motor();m.reverseAddress='%Q0.1';symbol('%Q0.1','M1_INVERSA');lamp('H1_CONFLICTO','%Q0.2',900);}
 if(n===3){sw('S1_MARCHA','%I0.0');const b=add('conveyor','C1_BANDA','%Q0.0',160,360,{width:650,height:100,speed:90,loop:false});const c=add('cargo','CAJA_1','',210,335,{width:52,height:48,beltId:b.id});P.attach(c,b);add('sensor','B1_DETECCION','%I0.1',680,310,{width:80,height:100});lamp('H1_ACTIVA','%Q0.1',890,210);}
 if(n===4){sw('S1_ORDEN','%I0.0');motor();lamp('H1_AVISO','%Q0.1',870);}
 if(n===5){sw('S1_DEMANDA','%I0.0');motor();lamp('H1_DEMANDA','%Q0.1',870);}
 if(n===6){sw('S1_AUTOMATICO','%I0.0');sw('S2_VACIADO','%I0.1',340);const t=add('tank','TK1_DEPOSITO','',820,180,{width:240,height:280,capacity:100,level:10,low:20,high:80,rate:8,overflow:true,lowAddress:'%I0.2',highAddress:'%I0.3',reverseAddress:'%Q0.1'});const pipe=add('pipe','P1_TUBERIA','',670,240,{targetId:t.id,width:100,height:100});add('pump','PUMP1','%Q0.0',490,240,{rate:10,targetId:pipe.id,sourceId:null});symbol('%Q0.1','TK1_VACIAR');symbol('%I0.2','B0_NIVEL_BAJO');symbol('%I0.3','B1_NIVEL_ALTO');}
 if(n===7){btn('S1_CICLO','%I0.0');btn('S2_PARO_NC','%I0.1',340,'button_nc');add('cylinder','A1_CILINDRO','%Q0.0',550,320,{width:320,height:110,travel:2,reverseAddress:'%Q0.1',lowAddress:'%I0.2',highAddress:'%I0.3'});symbol('%Q0.1','A1_RETROCEDER');symbol('%I0.2','B0_RETRAIDO');symbol('%I0.3','B1_EXTENDIDO');}
 if(n===8){btn('S1_CICLO','%I0.0');btn('S2_PARO_NC','%I0.1',340,'button_nc');add('cylinder','A1_CILINDRO','%Q0.0',550,320,{width:320,height:110,travel:2,reverseAddress:'%Q0.1',lowAddress:'%I0.2',highAddress:'%I0.3'});lamp('H1_PRENSANDO','%Q0.2',900,210);symbol('%Q0.1','A1_RETROCEDER');symbol('%I0.2','B0_RETRAIDO');symbol('%I0.3','B1_EXTENDIDO');}
 if(n===9){sw('S1_LINEA','%I0.0');const b=add('conveyor','C1_BANDA','%Q0.0',160,360,{width:650,height:100,speed:90,loop:false});add('sensor','B1_SENSOR','%I0.1',440,310,{width:80,height:100});add('diverter','DEV1_DESVIADOR','%Q0.1',480,260,{width:200,height:180});add('chute','RAMPA_DESCARTE','',520,470,{width:140,height:120});lamp('H1_DESVIO','%Q0.2',880,210);}
 if(n===10){sw('S1_LINEA','%I0.0');const b=add('conveyor','C1_BANDA','%Q0.0',160,360,{width:650,height:100,speed:90,loop:false});const r=add('rack','R1_RECEPCION','',950,280,{slots:6,width:180,height:240});b.destinationId=r.id;const c=add('cargo','CAJA_1','',210,335,{width:52,height:48,beltId:b.id});P.attach(c,b);add('sensor','B1_ESTACION','%I0.1',480,310,{width:80,height:100});lamp('H1_ESPERA','%Q0.1',650);}
 if(n>=11){p=A.make(n===11?'reflex':'simon');p.nombre=`P${n} - ${titles[n-1]}`;}
 if(n===9){
  const belt=p.plant.find(o=>o.type==='conveyor');
  const diverter=p.plant.find(o=>o.type==='diverter');
  const chute=p.plant.find(o=>o.type==='chute');
  const sensor=p.plant.find(o=>o.type==='sensor');
  belt.width=420;
  belt.destinationId=diverter.id;
  Object.assign(diverter,{x:580,y:270,alternateId:chute.id});
  Object.assign(chute,{x:800,y:410});
  sensor.x=475;
  const cargo=add('cargo','CAJA_1','',210,335,{width:52,height:48,beltId:belt.id});
  P.attach(cargo,belt);
 }
 return S.normalizeProject(p);
}
module.exports={make,titles};
if(require.main===module){const fs=require('node:fs');const out='public/practicas';fs.mkdirSync(out,{recursive:true});for(let n=1;n<=12;n++)fs.writeFileSync(`${out}/P${String(n).padStart(2,'0')}-inicio.ladder`,JSON.stringify(make(n),null,2)+'\n');}
