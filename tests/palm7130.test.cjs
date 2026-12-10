const {test}=require('node:test'),assert=require('node:assert/strict');
const Palm=require('../public/palm-beat-model'),Owner=require('../scripts/palm-beat-owner.cjs'),P=require('../public/project'),Plant=require('../public/plant-engine'),{LadderEngine}=require('../public/ladder-engine'),{FirmataSession}=require('../public/firmata');
const Arcade=require('../public/arcade-model');
function config(notes,patch={}){return Palm.normalizeSettings({players:2,pairControl:'dedicated',endless:false,debounceMs:18,levels:[{...Palm.DEFAULT_LEVELS[0],bpm:120,duration:30,lives:50,perfectTarget:50,windowMs:230,notes}],...patch});}
function run(cfg,source,rungs=Owner.buildOwnerProject({players:cfg.players}).rungs){const game=new Palm.Game(cfg),e=new LadderEngine(),events=[];e.rungs=rungs;game.start(0);for(let wall=0;wall<3*game.beatMs+Math.max(...game.notes.map(n=>n.at))+800;wall+=10){const t=game.time(wall),raw=source(game,t),signals=game.beforeScan(wall,raw);for(const [a,v]of Object.entries(signals))e.forzarEntrada(a,v);e.ejecutarCiclo(game.ladderTime(wall));events.push(...game.afterScan(wall,a=>e.leerValor(a)));}return {game,e,events};}
const hitSource=(game,t)=>{const n=game.notes.find(n=>t>=n.at-20&&t<n.at+80);return !n?{}:n.gesture==='pair'?{pairs:Palm.PAIRS.map((_,i)=>i===n.pairIndex)}:{gloves:Array.from({length:4},(_,i)=>n.lanes.includes(i))};};
test('Default and older settings preserve four-button control and keep optional claps off',()=>{
 for(const raw of [{},{pairControl:'buttons'},{pairControl:'invalid'}])assert.equal(Palm.normalizeSettings(raw).pairControl,'buttons');
 const notes=[{beat:0,gesture:'pair',lanes:[0,1]},{beat:2,lanes:[0,1]}],cfg=config(notes,{pairControl:'buttons'});
 const {game}=run(cfg,(g,t)=>({gloves:[g.notes.some(n=>t>=n.at-20&&t<n.at+80),g.notes.some(n=>t>=n.at-20&&t<n.at+80)]}));assert.equal(game.stats.hits,2);assert.equal(game.stats.misses,0);
 const p=Owner.buildOwnerProject(),before=JSON.stringify(p);assert.equal(Palm.ensurePairControls(p),false);assert.equal(JSON.stringify(p),before);
});
test('Separate clap accepts every pair and all simultaneous mesa combinations using unchanged student circuits',()=>{
 for(const players of [1,2]){const notes=[],count=players*2;for(let mask=1;mask<(1<<count);mask++)notes.push({beat:notes.length*2,lanes:Array.from({length:count},(_,i)=>i).filter(i=>mask&(1<<i))});for(const {lanes}of Palm.activePairs({players}))notes.push({beat:notes.length*2,gesture:'pair',lanes});
 const cfg=config(notes,{players});cfg.levels[0].duration=40;const {game}=run(cfg,hitSource);assert.equal(game.stats.hits,notes.length,game.lastError);assert.equal(game.stats.misses,0);}
});
test('Two downward palms cannot satisfy combined barrels and separate applause cannot satisfy two mesa barrels',()=>{
 const clap=run(config([{beat:0,gesture:'pair',lanes:[0,1]}]),(g,t)=>({gloves:[t>=g.notes[0].at-20&&t<g.notes[0].at+80,t>=g.notes[0].at-20&&t<g.notes[0].at+80]}));assert.equal(clap.game.stats.hits,0);assert.ok(clap.events.some(e=>e.type==='miss'&&e.reason==='wrong-gesture'));
 const mesa=run(config([{beat:0,lanes:[0,1]}]),(g,t)=>({pairs:[t>=g.notes[0].at-20&&t<g.notes[0].at+80]}));assert.equal(mesa.game.stats.hits,0);assert.ok(mesa.events.some(e=>e.type==='miss'&&e.reason==='wrong-gesture'));
 const wrong=run(config([{beat:0,gesture:'pair',lanes:[0,1]}]),(g,t)=>({pairs:[false,t>=g.notes[0].at-20&&t<g.notes[0].at+80]}));assert.equal(wrong.game.stats.hits,0);
});
test('Separate claps cannot bypass empty/broken Ladder, held inputs, release gates or pause',()=>{
 const cfg=config([{beat:0,gesture:'pair',lanes:[0,1]},{beat:2,gesture:'pair',lanes:[0,1]}]);assert.equal(run(cfg,hitSource,[]).game.stats.hits,0);
 const held=run(cfg,(g,t)=>({pairs:[t>g.notes[0].at-100]}));assert.ok(held.game.stats.hits<=1);assert.ok(held.game.stats.misses>0);
 const g=new Palm.Game(cfg);g.start(0);g.beforeScan(20,{});g.pause(30);assert.ok(Object.values(g.beforeScan(100,{pairs:[true]})).every(v=>!v));g.resume(100);g.beforeScan(120,{pairs:[true]});assert.equal(g.pairs[0],false);g.beforeScan(140,{});g.stop();assert.ok(Object.values(g.signals).every(v=>!v));
});
test('Only opt-in adds pair symbols/plant buttons; settings, pin bindings and circuits survive project save/reopen',()=>{
 for(const players of [1,2]){const p=Owner.buildOwnerProject({players,hardware:true}),rungs=JSON.stringify(p.rungs),pins=JSON.stringify(p.tablaMapeo),count=players===1?1:6;
 p.recreation.palmBeat.pairControl='dedicated';assert.equal(Palm.ensurePairControls(p),true);assert.equal(Palm.ensurePairControls(p),false);Palm.ensurePlant(p,Plant.create);
 assert.equal(Palm.IO.pairs.filter(a=>p.tablaMapeo[a]).length,count);assert.equal(p.plant.filter(o=>Palm.IO.pairs.includes(o.address)).length,count);assert.equal(JSON.stringify(p.rungs),rungs);
 for(const [a,s]of Object.entries(JSON.parse(pins)))assert.deepEqual(JSON.parse(JSON.stringify(p.tablaMapeo[a])),s);
 const proposal=Palm.proposeHardwareMapping(p,P);assert.deepEqual(proposal.unassigned,[]);P.validateMapping(proposal.table,p.board);for(const a of Object.keys(JSON.parse(pins)))assert.equal(proposal.table[a].pin,p.tablaMapeo[a].pin);
 p.tablaMapeo=proposal.table;const saved=P.normalizeProject(JSON.parse(JSON.stringify(p)));assert.equal(saved.recreation.palmBeat.pairControl,'dedicated');assert.equal(saved.tablaMapeo['%I2.0'].pin,14);assert.ok(Palm.evaluateProgram(saved,LadderEngine).every(r=>r.passed));
 saved.recreation.palmBeat.pairControl='buttons';assert.equal(Palm.signalInfo(saved,'%I2.0').canMapPin,true,'keep occupied GPIO if disabled');assert.equal(saved.tablaMapeo['%I2.0'].pin,14);
 }
});
test('Physical clap input reaches pair judgment through actual Firmata and existing Ladder; raw mesa GPIO stays independent',()=>{
 const cfg=config([{beat:0,gesture:'pair',lanes:[0,1]}],{players:1}),mapping={'%I0.0':{pin:2,wiring:'pullup-low'},'%I0.1':{pin:3,wiring:'pullup-low'},'%I2.0':{pin:14,wiring:'external-high'}},physical={},codec=new FirmataSession(()=>{},(a,v)=>physical[a]=v);codec.capabilities=Array.from({length:20},()=>[0,1,11]);codec.configure(mapping,'uno');
 const {game}=run(cfg,(g,t)=>{const pressed=t>=g.notes[0].at-20&&t<g.notes[0].at+80;codec.receive([0x90,12,0]);codec.receive([0x91,pressed?64:0,0]);return {gloves:Palm.IO.gloves.map(a=>physical[a]),pairs:Palm.IO.pairs.map(a=>physical[a])};});assert.equal(game.stats.hits,1);assert.equal(game.gloves.some(Boolean),false);assert.equal(physical['%I0.0'],false);assert.equal(physical['%I0.1'],false);
});

test('Enabling applause never duplicates an existing learner variable name',()=>{
 const p=Owner.buildOwnerProject({players:1});p.tablaMapeo['%M0.0']={nombre:'APLAUSO_AMARILLO_ROJO',tipo:'MEM',pin:null};p.recreation.palmBeat.pairControl='dedicated';Palm.ensurePairControls(p);assert.equal(p.tablaMapeo['%I2.0'].nombre,'APLAUSO_AMARILLO_ROJO_2');P.validateSymbolNames(p.tablaMapeo);
});

test('Fiesta Piñata uses three independent Uno inputs and scores a bicolor hit through the real Ladder',()=>{
  const p=Owner.buildFinishedGame({edition:'pinata',players:1}), combined=Palm.PINATA_COMBINED;
  const addresses=Palm.playerButtons(p.recreation.palmBeat);
  assert.deepEqual(addresses.map(a=>p.tablaMapeo[a].pin),[2,3,4]);
  assert.equal(p.tablaMapeo[combined].nombre,'COMBINADO');
  assert.equal(Palm.signalInfo(p,combined).canMapPin,true);
  assert.ok(p.plant.some(o=>o.address===combined&&o.type==='button_no'));
  const cfg=config([{beat:0,lanes:[0]},{beat:2,lanes:[1]},{beat:4,lanes:[0,1]}],{edition:'pinata',players:1,pairControl:'buttons'});
  assert.equal(cfg.pairControl,'dedicated');
  const physical={}, codec=new FirmataSession(()=>{},(a,v)=>{physical[a]=v;});
  codec.capabilities=Array.from({length:20},()=>[0,1,11]);
  codec.configure(Object.fromEntries(addresses.map(a=>[a,p.tablaMapeo[a]])),'uno');
  const {game}=run(cfg,(g,t)=>{
    const n=g.notes.find(n=>t>=n.at-20&&t<n.at+80);
    const pin=!n?0:n.gesture==='pair'?4:n.lanes[0]+2;
    const port=(4|8|16)&~(pin?1<<pin:0);
    codec.receive([0x90,port,0]);
    if(pin===4)assert.deepEqual([physical['%I0.0'],physical['%I0.1'],physical[combined]],[false,false,true]);
    return {gloves:Palm.IO.gloves.map(a=>physical[a]),pairs:Palm.IO.pairs.map(a=>physical[a])};
  },p.rungs);
  assert.equal(game.stats.hits,3,game.lastError);
  assert.equal(game.stats.misses,0);
  assert.deepEqual(game.notes.map(n=>n.gesture),['clap','clap','pair']);
  const wrong=run(config([{beat:0,lanes:[0,1]}],{edition:'pinata',players:1}), (g,t)=>({gloves:[0,1].map(()=>t>=g.notes[0].at-20&&t<g.notes[0].at+80)}),p.rungs);
  assert.equal(wrong.game.stats.hits,0);
  assert.ok(wrong.events.some(e=>e.reason==='wrong-gesture'&&/tercer botón/.test(e.message)));

  const old=structuredClone(p);delete old.tablaMapeo[combined];old.recreation.palmBeat.pairControl='buttons';
  old.tablaMapeo['%M0.0']={nombre:'COMBINADO',tipo:'MEM',pin:null};
  old.tablaMapeo['%I3.0']={nombre:'OTRO_PULSADOR',tipo:'DI',pin:4,wiring:'pullup-low'};
  const migrated=P.normalizeProject(old), proposal=Palm.proposeHardwareMapping(migrated,P);
  assert.equal(migrated.tablaMapeo[combined].nombre,'COMBINADO_2');
  assert.equal(proposal.table['%I3.0'].pin,4);
  assert.notEqual(proposal.table[combined].pin,null);
  assert.notEqual(proposal.table[combined].pin,4);
  const addressesOf=project=>project.rungs.flatMap(r=>r.elementos.map(e=>[e.tipo,e.direccion]));
  assert.deepEqual(addressesOf(migrated),addressesOf(p));
  assert.ok(Palm.evaluateProgram(migrated,LadderEngine).every(r=>r.passed));
});

test('Piñata combined hardware is opt-in, mapped independently of the game, and appears in the plant',()=>{
  const p=Arcade.make('palmbeat-pinata');
  const cfg=p.recreation.palmBeat;
  assert.ok(Palm.pinataHardware(cfg).every(signal=>signal.address===null));
  assert.equal(Palm.ensureCombinedPiston(p),false);
  cfg.combinedPiston=true;
  Palm.ensurePlant(p,Plant.create);
  const hardware=Palm.pinataHardware(cfg);
  assert.deepEqual(hardware.map(s=>s.address),['%I3.0','%Q6.1','%Q6.2']);
  assert.deepEqual(hardware.map(s=>p.plant.find(o=>o.address===s.address)?.type),['color_sensor','cylinder','lamp']);
  const {table,unassigned}=Palm.proposeHardwareMapping(p,P);
  assert.deepEqual(unassigned,[]);
  assert.deepEqual([Palm.PINATA_COMBINED,...hardware.map(s=>s.address)].map(a=>table[a].pin),[4,5,10,11]);
  P.validateMapping(table,p.board);
  p.tablaMapeo=table;
  for(const a of [Palm.IO.combinedDetector,Palm.IO.combinedPiston])assert.equal(Palm.signalInfo(p,a).canMapPin,false);
  for(const {address} of hardware)assert.equal(Palm.signalInfo(p,address).canMapPin,true);
  assert.equal(p.rungs.length,0);

  const saved=P.normalizeProject(structuredClone(p));
  assert.deepEqual(Palm.pinataHardware(saved.recreation.palmBeat),hardware);
  assert.equal(Palm.ensureCombinedPiston(saved),false);
  saved.recreation.palmBeat.combinedPiston=false;
  assert.equal(Palm.proposeHardwareMapping(saved,P).table['%Q6.1'].pin,10);
  assert.equal(Palm.signalInfo(saved,'%Q6.1').canMapPin,true);
  for(const card of ['palmbeat-1p','palmbeat-pinata-2p','palmbeat-drums']){
    const other=Arcade.make(card);
    other.recreation.palmBeat.combinedPiston=true;
    Palm.ensurePlant(other,Plant.create);
    assert.ok(Palm.pinataHardware(other.recreation.palmBeat).every(s=>s.address===null),card);
  }
});

test('Piñata combined mapping keeps occupied addresses, pin assignments and renamed signals',()=>{
  const p=Arcade.make('palmbeat-pinata');
  const cfg=p.recreation.palmBeat;
  p.tablaMapeo['%I3.0']={nombre:'MI_SENSOR',tipo:'DI',pin:5,wiring:'external-high'};
  p.tablaMapeo['%Q6.1']={nombre:'MI_LUZ',tipo:'DO',pin:10};
  cfg.combinedPiston=true;
  Palm.ensurePlant(p,Plant.create);
  const [detector,piston,notice]=Palm.pinataHardware(cfg);
  assert.ok(![...Palm.IO.gloves,...Palm.IO.pairs,...Palm.IO.detectors,Palm.IO.newNote,Palm.IO.active,Palm.IO.reset,Palm.IO.twoPlayers,Palm.IO.clap].includes(detector.address));
  assert.notEqual(detector.address,'%I3.0');
  assert.notEqual(piston.address,'%Q6.1');
  assert.equal(notice.address,'%Q6.2');
  const {table,unassigned}=Palm.proposeHardwareMapping(p,P);
  assert.deepEqual(unassigned,[]);
  assert.deepEqual(table['%I3.0'],p.tablaMapeo['%I3.0']);
  assert.deepEqual(table['%Q6.1'],p.tablaMapeo['%Q6.1']);
  P.validateMapping(table,p.board);
  p.tablaMapeo=table;
  P.renameSymbol(p,detector.address,'SENSOR_BICOLOR');
  assert.equal(Palm.ensureCombinedPiston(p),false);
  assert.equal(Palm.pinataHardware(p.recreation.palmBeat)[0].address,detector.address);
  assert.equal(p.tablaMapeo[detector.address].nombre,'SENSOR_BICOLOR');
});
