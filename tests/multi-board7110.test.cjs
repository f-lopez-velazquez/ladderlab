const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../public/project'),B=require('../public/ladder-builder');
const {LadderEngine}=require('../public/ladder-engine'),{FirmataSession}=require('../public/firmata');
const {Group}=require('../public/multi-board'),{generate}=require('../public/arduino-export');
const Palm=require('../public/palm-beat-model'),Owner=require('../scripts/palm-beat-owner.cjs');
function project(){return P.normalizeProject({board:'uno',devices:[{id:'main',name:'Entradas',board:'uno'},{id:'board2',name:'Salidas',board:'nano_esp32'}],tablaMapeo:{'%I0.0':{nombre:'BOTON_1',pin:2,wiring:'external-high'},'%I0.1':{nombre:'BOTON_2',pin:2,device:'board2',wiring:'pullup-low'},'%Q0.0':{nombre:'LED_1',pin:3},'%Q0.1':{nombre:'LED_2',pin:3,device:'board2'}},plant:[],rungs:[B.compile({conditions:[{address:'%I0.0'}],type:'bobina',output:'%Q0.1'},'cross1'),B.compile({conditions:[{address:'%I0.1'}],type:'bobina',output:'%Q0.0'},'cross2')]});}
function bench(p){
 const e=new LadderEngine();e.rungs=p.rungs;e.tablaMapeo=p.tablaMapeo;const group=new Group(p),boards={};
 for(const d of P.devicesOf(p)){
  const board=boards[d.id]={writes:[],bits:{},modes:{},answer:true};
  const codec=board.codec=new FirmataSession(b=>{
   board.writes.push(b);
   if(b[0]===0xf4)board.modes[b[1]]=b[2];
   if((b[0]&240)===0x90)board.bits[b[0]&15]=b[1]|b[2]<<7;
   if(board.answer&&b[0]===0xf0&&b[1]===0x6d)queueMicrotask(()=>codec.receive([0xf0,0x6e,b[2],board.modes[b[2]]||0,0,0xf7]));
  },(a,v)=>e.forzarEntrada(a,v));codec.ready=true;codec.version='2.5';codec.capabilities=Array.from({length:70},()=>[0,1,11]);group.add(d.id,codec);
 }
 return {group,e,boards};
}
test('same GPIO can be used on different boards, each board keeps local occupied pins and its own profile',()=>{
 const p=project();P.validateMapping(p.tablaMapeo,p.board,p.devices);
 assert.equal(P.pinBinding(p,'%I0.0'),'Entradas · D2');assert.equal(P.pinBinding(p,'%I0.1'),'Salidas · D2');
 assert.ok(!P.availablePins(p.tablaMapeo,p.board,'%Q0.2',p.devices,'main').includes(2));
 assert.ok(P.availablePins(p.tablaMapeo,p.board,'%Q0.2',p.devices,'board2').includes(17));
 const bad=structuredClone(p);bad.tablaMapeo['%Q0.1'].pin=2;assert.throws(()=>P.normalizeProject(bad),/Salidas.*más de una vez/);
 bad.tablaMapeo['%Q0.1'].pin=14;assert.throws(()=>P.normalizeProject(bad),/no está disponible/);
 assert.deepEqual(P.normalizeProject(JSON.parse(JSON.stringify(p))).devices,p.devices);
});
test('orphaned board references, repeated board names, duplicate IDs and excessive devices are rejected before IO',()=>{
 const p=project();p.devices.pop();assert.throws(()=>P.normalizeProject(p),/ya no existe/);
 p.devices.push({id:'board2',name:'ENTRADAS',board:'uno'});assert.throws(()=>P.normalizeProject(p),/nombres de placa diferentes/);
 p.devices[1].name='Otra';p.devices[1].id='main';assert.throws(()=>P.normalizeProject(p),/identificador único/);
 p.devices=Array.from({length:9},(_,i)=>({id:i?'board'+i:'main',name:'P'+i,board:'uno'}));assert.throws(()=>P.normalizeProject(p),/entre 1 y 8/);
});
test('USB group routes two directions across different boards without GPIO collisions for all button combinations',async()=>{
 const p=project(),{group,e,boards}=bench(p);const result=await group.repairProject(p,{timeout:60});
 assert.equal(result.pins,4);assert.equal(Object.keys(result.states).length,4);
 assert.equal(result.states['board2:2'].mode,11);assert.equal(result.states['main:2'].mode,0);
 for(let mask=0;mask<4;mask++){
  boards.main.codec.receive([0x90,mask&1?4:0,0]);boards.board2.codec.receive([0x90,mask&2?0:4,0]);
  e.ejecutarCiclo(mask*10);group.outputs(e.salidas);
  assert.equal(!!(boards.board2.bits[0]&8),!!(mask&1));assert.equal(!!(boards.main.bits[0]&8),!!(mask&2));
 }
 group.stop();assert.equal(boards.main.bits[0],0);assert.equal(boards.board2.bits[0],0);
});
test('preflight failure on board two makes no mode changes to board one and stops the group',async()=>{
 const p=project(),{group,boards}=bench(p);boards.board2.codec.capabilities[3]=[0,11];
 await assert.rejects(group.repairProject(p),/Salidas.*no admite/);
 assert.equal(boards.main.writes.some(b=>b[0]===0xf4),false);assert.equal(group.ready,false);
 assert.throws(()=>group.outputs({'%Q0.0':true}),/no está verificada/);
});
test('a missing reply on either board stops both output images and requires fresh verification',async()=>{
 const p=project(),{group,boards}=bench(p);await group.repairProject(p,{timeout:60});group.outputs({'%Q0.0':true,'%Q0.1':true});
 boards.board2.answer=false;await assert.rejects(group.verify(15),/Salidas/);assert.equal(group.ready,false);
 assert.equal(boards.main.bits[0],0);assert.equal(boards.board2.bits[0],0);
 boards.board2.answer=true;await group.repairProject(p,{timeout:60});assert.equal(group.ready,true);
});
test('late verification cannot reactivate a group invalidated during an unplug',async()=>{
 const p=project(),{group}=bench(p);const pending=group.repairProject(p,{timeout:60});group.invalidate();
 await assert.rejects(pending,/red cambió/);assert.equal(group.ready,false);
});
test('moving only one variable to a different board changes the signature and preserves unrelated wiring',()=>{
 const p=project(),sig=P.hardwareSignature(p);p.tablaMapeo['%Q0.1'].pin=4;p.tablaMapeo['%Q0.1'].device='main';
 assert.notEqual(P.hardwareSignature(p),sig);assert.equal(p.tablaMapeo['%I0.1'].wiring,'pullup-low');
});
test('Palm proposal fills available boards without replacing occupied learner pins',()=>{
 const p=Owner.buildOwnerProject({hardware:false});p.devices=[{id:'main',name:'Ocupada',board:'uno'},{id:'board2',name:'Guantes',board:'uno'}];
 for(const s of Object.values(p.tablaMapeo))s.pin=null;
 P.pinsFor('uno').forEach((pin,i)=>p.tablaMapeo[P.ioAddress('Q',64+i)]={nombre:'USADA_'+i,pin});
 const {table,unassigned}=Palm.proposeHardwareMapping(p,P);assert.deepEqual(unassigned,[]);P.validateMapping(table,p.board,p.devices);
 for(const a of [...Palm.IO.gloves,...Palm.IO.leds,...Palm.IO.vibrators])assert.equal(table[a].device,'board2');
});
test('multi-board projects cannot be exported as a misleading single autonomous firmware',()=>{
 assert.throws(()=>generate(project()),/varias placas USB/);
});
test('eight mixed board profiles exchange an input around a Ladder ring with independent output images',async()=>{
 const profiles=['uno','mega','nano','nano_esp32','uno_r4_wifi','nano_every','nano_33_iot','mkr_wifi_1010'];
 const raw={board:'uno',devices:profiles.map((board,i)=>({id:i?'board'+i:'main',name:'Equipo '+i,board})),tablaMapeo:{},rungs:[],plant:[]};
 profiles.forEach((_,i)=>{raw.tablaMapeo[`%I0.${i}`]={nombre:'IN_'+i,pin:4,wiring:'external-high',...(i?{device:'board'+i}:{})};raw.tablaMapeo[`%Q0.${i}`]={nombre:'OUT_'+i,pin:13,...(i?{device:'board'+i}:{})};raw.rungs.push(B.compile({conditions:[{address:`%I0.${i}`}],type:'bobina',output:`%Q0.${(i+1)%8}`},'ring'+i));});
 const p=P.normalizeProject(raw),{group,e,boards}=bench(p);assert.equal((await group.repairProject(p,{timeout:60})).devices.length,8);
 for(let active=0;active<8;active++){
  group.devices.forEach((d,i)=>boards[d.id].codec.receive([0x90,i===active?16:0,0]));e.ejecutarCiclo(active*10);group.outputs(e.salidas);
  group.devices.forEach((d,i)=>assert.equal(!!(boards[d.id].bits[1]&32),i===(active+1)%8));
 }
});
test('a secondary Nano A6 uses analog reports, independently of the primary Uno profile',async()=>{
 const p=project();p.devices[1].board='nano';p.tablaMapeo['%I0.1'].pin=20;p.tablaMapeo['%I0.1'].wiring='external-high';
 const normalized=P.normalizeProject(p);assert.equal(normalized.tablaMapeo['%I0.1'].analogOnly,true);
 const {group,e,boards}=bench(normalized);boards.board2.codec.capabilities[20]=[2];await group.repairProject(normalized,{timeout:60});
 assert.equal(boards.board2.modes[20],2);boards.board2.codec.receive([0xe6,0,6]);e.ejecutarCiclo(0);group.outputs(e.salidas);assert.equal(!!(boards.main.bits[0]&8),true);
});
test('aliases and restricted GPIOs are checked against the secondary model',()=>{
 const p=project();p.devices[1].board='leonardo';p.tablaMapeo['%I0.1'].pin=4;p.tablaMapeo['%Q0.1'].pin=24;
 assert.throws(()=>P.normalizeProject(p),/más de una vez/);
 p.devices[1].board='esp32';p.tablaMapeo['%I0.1'].pin=34;delete p.tablaMapeo['%I0.1'].wiring;p.tablaMapeo['%Q0.1'].pin=13;
 assert.equal(P.normalizeProject(p).tablaMapeo['%I0.1'].wiring,'external-high');
});
test('visual numbers remain distinct with custom device IDs and survive board removal',()=>{
 const p=project();p.devices.splice(1,0,{id:'custom',name:'Especial',board:'uno'});
 assert.deepEqual(p.devices.map(d=>P.deviceVisual(p,d).number),['01','03','02']);
 const saved=P.normalizeProject(JSON.parse(JSON.stringify(p)));assert.equal(P.deviceVisual(saved,saved.devices[2]).number,'02');
 saved.devices.splice(1,1);assert.equal(P.deviceVisual(saved,saved.devices[1]).number,'02');
});
