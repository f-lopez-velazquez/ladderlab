const {test}=require('node:test'),assert=require('node:assert/strict');
const Palm=require('../public/palm-beat-model.js'),Owner=require('../scripts/palm-beat-owner.cjs');
const {FirmataSession}=require('../public/firmata.js'),{validateMapping}=require('../public/project.js');

test('Palm hardware has exactly four pull-up buttons and four LEDs plus four independent vibration driver pins, no physical detector or piston',()=>{
 for(const players of [1,2]){const p=Owner.buildOwnerProject({players,hardware:true});validateMapping(p.tablaMapeo,p.board);const physical=Object.entries(p.tablaMapeo).filter(([,s])=>s.pin!=null);assert.equal(physical.length,12);assert.deepEqual(physical.filter(([a])=>a.startsWith('%I')).map(([,s])=>s.pin),[2,3,4,5]);assert.deepEqual(physical.filter(([a])=>a.startsWith('%Q1')).map(([,s])=>s.pin),[8,9,10,11]);for(const a of [...Palm.IO.detectors,...Palm.IO.pistons])assert.equal(p.tablaMapeo[a].pin,null);}
});
test('All 16 glove combinations reach the four LEDs through the production Firmata binary protocol',()=>{
 const mapping=Palm.hardwareMapping(),physical={},writes=[],codec=new FirmataSession(bytes=>writes.push(bytes),(a,v)=>physical[a]=v);
 codec.capabilities=Array.from({length:20},()=>[0,1,11]);codec.configure(mapping,'uno');
 for(let i=0;i<4;i++){assert.ok(writes.some(b=>b[0]===0xf4&&b[1]===i+2&&b[2]===11));assert.ok(writes.some(b=>b[0]===0xf4&&b[1]===i+8&&b[2]===1));}
 for(let mask=0;mask<16;mask++){
  // INPUT_PULLUP: a closed physical button pulls its GPIO to ground.
  const port=(~(mask<<2))&0x3c;codec.receive([0x90,port,0]);
  for(let i=0;i<4;i++)assert.equal(physical[Palm.IO.gloves[i]],!!(mask&(1<<i)));
  const outputs=Palm.hardwareOutputs(physical,{connected:true});assert.deepEqual(Palm.IO.leds.map(a=>outputs[a]),[0,1,2,3].map(i=>!!(mask&(1<<i))));
  writes.length=0;codec.outputs(outputs);assert.ok(writes.length<=1,'atomic four-LED port image');if(writes.length)assert.deepEqual(writes,[[0x91,mask,0]]);
 }
 // Hardware indicators are independent of game state and classification output.
 const paused=Object.fromEntries(Palm.IO.gloves.map(a=>[a,true]));codec.outputs(Palm.hardwareOutputs(paused,{connected:true}));writes.length=0;
 codec.outputs(Palm.hardwareOutputs(paused,{connected:true,enabled:false}));assert.deepEqual(writes,[[0x91,0,0]]);
 assert.ok(Object.values(Palm.hardwareOutputs(paused,{connected:false})).every(v=>!v));
 codec.outputs(Palm.hardwareOutputs(paused,{connected:true}));writes.length=0;codec.stop();assert.deepEqual(writes,[[0x91,0,0]]);
});

test('Four haptic pulses expire independently, respect pause/clear and never latch after repeated hits',()=>{
 const h=new Palm.Haptics();h.pulse([0,3],100,80);assert.deepEqual(h.values(150),[true,false,false,true]);h.pulse([1],160,40);assert.deepEqual(h.values(185),[false,true,false,false]);assert.ok(h.values(185,false).every(v=>!v));assert.ok(h.values(200).every(v=>!v));h.pulse([0,1,2,3],300,9999);assert.ok(h.values(501).every(v=>!v));h.clear();assert.ok(h.values(310).every(v=>!v));
});
test('Vibration GPIO is separate from LEDs; the codec sends correct independent port masks and clears on stop',()=>{
 const writes=[],codec=new FirmataSession(b=>writes.push(b)),mapping=Palm.hardwareMapping('uno',true);validateMapping(mapping,'uno');codec.configure(mapping,'uno');writes.length=0;
 codec.outputs(Palm.hardwareOutputs(Object.fromEntries(Palm.IO.gloves.map(a=>[a,true])),{connected:true,vibration:[true,false,false,true]}));
 assert.deepEqual(writes,[[0x90,64,0],[0x91,47,0]]);writes.length=0;
 codec.outputs(Palm.hardwareOutputs(Object.fromEntries(Palm.IO.gloves.map(a=>[a,true])),{connected:true,vibration:[]}));assert.deepEqual(writes,[[0x90,0,0],[0x91,15,0]]);writes.length=0;
 codec.stop();assert.deepEqual(writes,[[0x90,0,0],[0x91,0,0]]);
});
test('Learner may program feedback coils and the public activity has four actual ERM plant outputs',()=>{
 const p=Owner.buildOwnerProject();const custom=structuredClone(p.rungs[0]);custom.id='custom-vib';custom.elementos=custom.elementos.map(e=>({...e,id:e.id+'-vib',...(e.tipo==='bobina'?{direccion:'%Q2.0'}:{})}));p.rungs.push(custom);assert.ok(Palm.evaluateProgram(p,require('../public/ladder-engine.js').LadderEngine).every(r=>r.passed));
 const A=require('../public/arcade-model.js'),activity=A.make('palmbeat');assert.equal(activity.plant.filter(o=>o.type==='vibration_motor').length,4);assert.deepEqual(activity.plant.filter(o=>o.type==='vibration_motor').map(o=>o.address),Palm.IO.vibrators);
});
test('Palm plant migration adds real visual counterparts, preserves the program, pins and existing geometry, and is idempotent',()=>{
 const Plant=require('../public/plant-engine.js'),Project=require('../public/project.js'),p=Owner.buildOwnerProject({players:1,hardware:true});
 p.plant=p.plant.filter(o=>Palm.IO.gloves.includes(o.address)||Palm.IO.vibrators.includes(o.address)||Palm.IO.pistons.includes(o.address));
 for(const o of p.plant)if(Palm.IO.pistons.includes(o.address))o.type='lamp';
 p.plant[0].x=377;
 const rungs=JSON.stringify(p.rungs),table=JSON.stringify(p.tablaMapeo),ids=p.plant.map(o=>o.id);
 assert.equal(Palm.ensurePlant(p,Plant.create),true);assert.equal(p.plant.length,40);assert.equal(p.plant[0].x,377);
 assert.equal(JSON.stringify(p.rungs),rungs);assert.equal(JSON.stringify(p.tablaMapeo),table);
 for(const id of ids)assert.ok(p.plant.some(o=>o.id===id));
 for(const a of Palm.IO.detectors)assert.equal(p.plant.find(o=>o.address===a).type,'color_sensor');
 for(const a of Palm.IO.pistons)assert.equal(p.plant.find(o=>o.address===a).type,'cylinder');
 for(const a of [...Palm.IO.leds,...Palm.IO.results])assert.equal(p.plant.find(o=>o.address===a).type,'lamp');
 assert.equal(Palm.ensurePlant(p,Plant.create),false);assert.equal(Project.normalizeProject(p).plant.length,40);
 assert.ok(p.workspace.plantHeight>=840);assert.equal(Object.values(p.tablaMapeo).filter(s=>s.pin!=null).length,12);
});

test('Physical gloves/LEDs/vibrators, graphical I/Q references and true M memory are distinct even without pins',()=>{
 const p=Owner.buildOwnerProject({players:2});
 for(const a of Palm.IO.gloves)assert.equal(Palm.signalInfo(p,a).kind,'physical-input');
 for(const a of [...Palm.IO.leds,...Palm.IO.vibrators]){const i=Palm.signalInfo(p,a);assert.equal(i.kind,'physical-output');assert.equal(i.reserved,false);}
 for(const a of Palm.IO.detectors)assert.equal(Palm.signalInfo(p,a).kind,'virtual-input');
 for(const a of Palm.IO.pistons)assert.equal(Palm.signalInfo(p,a).kind,'virtual-output');
 assert.equal(Palm.signalInfo(p,'%M0.0').kind,'memory');assert.equal(Palm.signalInfo(p,'T0.0').kind,'timer');assert.equal(Palm.signalInfo(p,'C0').kind,'counter');
 assert.equal(Palm.signalInfo(p,'%I1.0').physical,false);p.tablaMapeo['%I0.4'].pin=6;assert.equal(Palm.signalInfo(p,'%I0.4').virtual,true,'an erroneous pin does not turn the graphical detector into hardware');
});
test('Air-clap feedback has two tempo-related motor pulses and a real off gap; ordinary hits have one',()=>{
 for(const bpm of [60,120,220]){const h=new Palm.Haptics(),pattern=Palm.hapticPattern('pair','perfect',bpm),second=pattern[0]+pattern[1];assert.ok(Math.abs(second/(60000/bpm/4)-Math.round(second/(60000/bpm/4)))<.01);h.feedback([0,2],100,{gesture:'pair',bpm});
  assert.deepEqual(h.values(110),[true,false,true,false]);assert.ok(h.values(100+pattern[0]+10).every(v=>!v));assert.deepEqual(h.values(100+second+10),[true,false,true,false]);assert.ok(h.values(100+second+pattern[2]).every(v=>!v));h.clear();assert.ok(h.values(110).every(v=>!v));
 }
 const h=new Palm.Haptics();h.feedback([1,3],200,{gesture:'clap'});assert.deepEqual(h.values(220),[false,true,false,true]);assert.ok(h.values(281).every(v=>!v));
});
test('Both air-clap motor pulses pass through actual Firmata port images and end low',()=>{
 const writes=[],codec=new FirmataSession(b=>writes.push(b)),h=new Palm.Haptics();codec.configure(Palm.hardwareMapping('uno',true),'uno');writes.length=0;h.feedback([0,3],0,{gesture:'pair',bpm:120});
 for(const t of [0,50,130,190])codec.outputs(Palm.hardwareOutputs({}, {connected:true,vibration:h.values(t)}));
 assert.deepEqual(writes,[[0x90,64,0],[0x91,32,0],[0x90,0,0],[0x91,0,0],[0x90,64,0],[0x91,32,0],[0x90,0,0],[0x91,0,0]]);
});
