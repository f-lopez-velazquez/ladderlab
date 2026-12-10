const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../public/project'),Builder=require('../public/ladder-builder');
const {FirmataSession}=require('../public/firmata'),{LadderEngine}=require('../public/ladder-engine');
const Export=require('../public/arduino-export');

for(const board of Object.keys(P.BOARDS))test(`${board}: mixed HIGH/LOW inputs drive real Ladder coils for all 16 electrical combinations`,()=>{
 const wires=['external-high','pullup-low','external-low','pullup-high'];
 const pins=P.pinsFor(board,'%I0.0').filter(p=>!P.BOARDS[board].analogOnly?.includes(p)&&!P.BOARDS[board].inputOnly?.includes(p)).slice(0,4);
 const outputs=P.pinsFor(board,'%Q0.0').filter(p=>!pins.some(v=>P.physicalPin(board,v)===P.physicalPin(board,p))).slice(0,4);
 const table={},rungs=[];
 wires.forEach((wiring,i)=>{
  table[`%I0.${i}`]={nombre:'PULSADOR_'+i,pin:pins[i],wiring};
  table[`%Q0.${i}`]={nombre:'PILOTO_'+i,pin:outputs[i]};
  rungs.push(Builder.compile({conditions:[{address:`%I0.${i}`}],type:'bobina',output:`%Q0.${i}`},'r'+i));
 });
 const p=P.normalizeProject({board,tablaMapeo:table,rungs,plant:[]}),e=new LadderEngine(),writes=[];
 e.rungs=p.rungs;e.tablaMapeo=p.tablaMapeo;
 const codec=new FirmataSession(b=>writes.push(b),(a,v)=>e.forzarEntrada(a,v));codec.configure(p.tablaMapeo,board);
 wires.forEach((w,i)=>assert.equal(codec.mode(`%I0.${i}`,p.tablaMapeo[`%I0.${i}`]),i===1||i===3?11:0));
 for(let mask=0;mask<16;mask++){
  const ports={};pins.forEach((pin,i)=>{if(mask&(1<<i))ports[pin>>3]=(ports[pin>>3]||0)|(1<<(pin&7));});
  for(const port of new Set(pins.map(p=>p>>3))){const bits=ports[port]||0;codec.receive([0x90|port,bits&127,bits>>7]);}
  e.ejecutarCiclo(mask*20);codec.outputs(e.salidas);
  for(let i=0;i<4;i++)assert.equal(e.leerValor(`%Q0.${i}`),!!(mask&(1<<i)) !== (i===1||i===2),`${board}: raw=${mask}, lane=${i}`);
 }
 const restored=P.normalizeProject(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(restored.tablaMapeo,P.normalizeProject(p).tablaMapeo);
 const code=Export.generate(restored);
 wires.forEach((w,i)=>{
  const pin=board==='nano_esp32'?P.pinLabel(board,pins[i]):String(pins[i]);
  assert.ok(code.includes(`pinMode(${pin}, ${i===1||i===3?'INPUT_PULLUP':'INPUT'})`));
  assert.ok(code.includes(`digitalRead(${pin}) == ${i===1||i===2?'LOW':'HIGH'}`));
 });
});

test('changing only polarity reconfigures the same codec and changes the hardware signature',()=>{
 const p=P.normalizeProject({board:'uno',tablaMapeo:{'%I0.0':{nombre:'BOTON',pin:2,wiring:'pullup-low'}},rungs:[],plant:[]});
 const writes=[],values=[],codec=new FirmataSession(b=>writes.push(b),(a,v)=>values.push(v));
 codec.configure(p.tablaMapeo,p.board);codec.receive([0x90,0,0]);assert.equal(values.at(-1),true);
 const previous=P.hardwareSignature(p);p.tablaMapeo['%I0.0'].wiring='external-high';
 assert.notEqual(P.hardwareSignature(p),previous);codec.configure(p.tablaMapeo,p.board);
 assert.equal(writes.filter(b=>b[0]===0xf4&&b[1]===2).at(-1)[2],0);
 codec.receive([0x90,0,0]);assert.equal(values.at(-1),false);codec.receive([0x90,4,0]);assert.equal(values.at(-1),true);
});

test('Nano analog-only external HIGH and LOW thresholds agree with exported firmware',()=>{
 for(const wiring of ['external-high','external-low']){
  const values=[],codec=new FirmataSession(()=>{},(a,v)=>values.push(v));
  codec.configure({'%I0.0':{nombre:'BOTON_A6',pin:20,wiring}},'nano');
  for(const raw of [0,511,512,1023])codec.receive([0xe6,raw&127,raw>>7]);
  assert.deepEqual(values,wiring==='external-high'?[false,false,true,true]:[true,true,false,false]);
 }
});
