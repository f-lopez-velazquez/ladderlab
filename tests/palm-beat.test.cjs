/* Industrial sorter protocol: application owns transport; only real PLC outputs classify. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Palm=require('../public/palm-beat-model.js'),Owner=require('../scripts/palm-beat-owner.cjs');
const {LadderEngine}=require('../public/ladder-engine.js'),{Ladder}=require('../scripts/course/kit.cjs');
function config(notes=[{beat:0,lanes:[0]},{beat:2,lanes:[1]}],patch={}){return Palm.normalizeSettings({endless:false,players:2,debounceMs:18,levels:[{...Palm.DEFAULT_LEVELS[0],bpm:120,duration:6,lives:30,perfectTarget:2,minScore:0,minAccuracy:50,windowMs:230,syncMs:100,notes}],...patch});}
function harness(cfg=config(),rungs=Owner.buildOwnerProject({players:cfg.players}).rungs){
 const game=new Palm.Game(cfg),engine=new LadderEngine();engine.rungs=rungs;game.start(0);const origin=3*game.beatMs,events=[];let clock=0;
 const step=(at,raw=[])=>{clock=at;const signals=game.beforeScan(at,raw);for(const [a,v]of Object.entries(signals))engine.forzarEntrada(a,v);engine.ejecutarCiclo(game.ladderTime(at));events.push(...game.afterScan(at,a=>engine.leerValor(a)));return signals;};
 const until=(end,source=()=>[])=>{for(;clock<=end;clock+=10)step(clock,source(clock-origin));};
 const operate=t=>Array.from({length:4},(_,i)=>game.notes.some(n=>n.lanes.includes(i)&&t>=n.at-20&&t<n.at+80));
 return {game,engine,step,until,operate,origin,events};
}
test('Sorter uses two contacts and one coil per color, no startup/reset/memory program',()=>{
 for(const players of [1,2]){const p=Owner.buildOwnerProject({players}),h=harness(config(undefined,{players}),p.rungs);assert.equal(p.rungs[0].elementos.length,players*6);assert.ok(p.rungs[0].elementos.every(e=>['contacto_no','bobina'].includes(e.tipo)));assert.ok(p.rungs[0].elementos.every(e=>!/^%[IM]1|^%M/.test(e.direccion)));h.until(8000,h.operate);assert.equal(h.game.state,'complete',h.game.lastError);assert.equal(h.game.stats.hits,2);assert.equal(h.game.stats.misses,0);}
});
test('All 15 color objects and 6 pair gestures classify through production LadderEngine',()=>{
 const notes=[];for(let mask=1;mask<16;mask++)notes.push({beat:notes.length*2,lanes:[0,1,2,3].filter(i=>mask&(1<<i))});for(const lanes of Palm.PAIRS)notes.push({beat:notes.length*2,gesture:'pair',lanes});
 const cfg=config(notes);cfg.levels[0].duration=25;cfg.levels[0].lives=30;const h=harness(cfg);h.until(28000,h.operate);assert.equal(h.game.state,'complete',h.game.lastError);assert.equal(h.game.stats.hits,21);assert.equal(h.game.stats.misses,0);assert.deepEqual(h.game.stats.sorted,[8,8,8,8,6,0]);
});
test('Empty and permanently energized programs cannot classify objects or pass the real preflight',()=>{
 const L=Ladder({tablaMapeo:{},workspace:{},plant:[],rungs:[]});L.coil('%Q0.0',[]);
 for(const rungs of [[],L.build().rungs]){const h=harness(config(),rungs);h.until(8000,h.operate);assert.equal(h.game.stats.hits,0);assert.equal(h.game.state,'gameover');const p=Owner.buildOwnerProject();p.rungs=rungs;assert.ok(Palm.evaluateProgram(p,LadderEngine).some(r=>!r.passed));}
});
test('Preflight detects crossed pistons and protects game result outputs',()=>{
 const p=Owner.buildOwnerProject();p.rungs[0].elementos.find(e=>e.tipo==='bobina').direccion='%Q0.1';assert.ok(Palm.evaluateProgram(p,LadderEngine).some(r=>!r.passed));
 const led=Owner.buildOwnerProject();led.rungs[0].elementos.find(e=>e.tipo==='bobina').direccion=Palm.IO.win;assert.match(Palm.evaluateProgram(led,LadderEngine)[0].name,/sólo lectura/);
});
for(const [name,source,reason]of [
 ['wrong color',t=>[false,t>=980&&t<1100],'wrong-color'],
 ['extra glove',t=>[t>=980&&t<1100,t>=980&&t<1100],'wrong-color'],
 ['early',t=>[t>=650&&t<1100],'timeout'],
 ['late',t=>[t>=1350&&t<1400],'timeout'],
 ['held from countdown',()=>[true],'held'],
])test('Sorter rejects '+name,()=>{const h=harness(config([{beat:0,lanes:[0]}]));h.until(4000,source);assert.equal(h.game.stats.hits,0);assert.equal(h.game.notes[0].reason,reason);});
test('Incomplete and unsynchronized combined objects have distinct errors',()=>{
 const a=harness(config([{beat:0,lanes:[0,1]}]));a.until(4000,t=>[t>=980&&t<1200]);assert.equal(a.game.stats.hits,0);assert.equal(a.game.notes[0].reason,'incomplete');
 const b=harness(config([{beat:0,lanes:[0,1]}]));b.until(4000,t=>[t>=860&&t<1210,t>=1000&&t<1210]);assert.equal(b.game.stats.hits,0);assert.equal(b.game.notes[0].reason,'sync');
});
test('Holding a glove cannot repeatedly classify later objects of the same color',()=>{const h=harness(config([{beat:0,lanes:[0]},{beat:2,lanes:[0]}]));h.until(5000,t=>[t>=980&&t<2600]);assert.equal(h.game.stats.hits,1);assert.notEqual(h.game.notes[1].status,'hit');});
test('Electrical bounce does not create repeated classifications',()=>{const h=harness(config([{beat:0,lanes:[0]}]));h.until(4000,t=>[t===950||t===970||t>=990&&t<1100]);assert.equal(h.game.stats.hits,1);assert.equal(h.events.filter(e=>e.type==='hit').length,1);});
test('Crossed piston outputs are rejected independently of the picture',()=>{
 const p=Owner.buildOwnerProject(),rungs=structuredClone(p.rungs);for(const e of rungs[0].elementos)if(e.tipo==='bobina')e.direccion=e.direccion==='%Q0.0'?'%Q0.3':e.direccion==='%Q0.3'?'%Q0.0':e.direccion;const h=harness(config([{beat:0,lanes:[0]}]),rungs);h.until(4000,h.operate);assert.equal(h.game.stats.hits,0);assert.equal(h.game.notes[0].reason,'wrong-output');
});
test('Detector is virtual, scoped to its transaction, and new-object signal lasts one scan',()=>{
 const h=harness(config([{beat:0,lanes:[0,2]}]));h.until(2250);const first=h.step(2280,[]);assert.equal(first[Palm.IO.window],true);assert.equal(first['%I0.4'],true);assert.equal(first['%I0.6'],true);assert.equal(first['%I0.5'],false);assert.equal(first[Palm.IO.newNote],true);assert.equal(h.step(2300,[])[Palm.IO.newNote],false);h.game.stop();assert.ok(Object.values(h.step(2350,[true,false,true])).every(v=>!v));
});
test('Pause freezes model and ladder clocks, clears controls, and requires release on resume',()=>{
 const h=harness();h.until(2450);const before=h.game.time(2450);h.game.pause(2450);const ladder=h.game.ladderTime(2450);h.step(4000,[true]);assert.equal(h.game.time(4000),before);assert.equal(h.game.ladderTime(4000),ladder);assert.equal(h.game.gloves[0],false);h.game.resume(4000);h.step(4020,[true]);h.step(4050,[true]);assert.equal(h.game.gloves[0],false);h.step(4060,[]);h.step(4070,[true]);h.step(4100,[true]);assert.equal(h.game.gloves[0],true);
});
test('Restart/manual end are application operations and preserve the learner AST',()=>{
 const h=harness();h.until(3000,h.operate);const ast=JSON.stringify(h.engine.rungs);h.game.pause(3000);h.game.end(4000,'manual');assert.equal(h.game.state,'gameover');assert.ok(Object.values(h.game.signals).every(v=>!v));h.game.start(5000);assert.equal(h.game.stats.hits,0);assert.equal(h.game.stats.combo,0);assert.equal(JSON.stringify(h.engine.rungs),ast);
});
test('Latency compensation moves the judgement but not the musical object timestamp',()=>{const cfg=config([{beat:0,lanes:[0]}]);cfg.latencyMs=100;const h=harness(cfg);h.until(4000,t=>[t>=1080&&t<1170]);assert.equal(h.game.stats.hits,1);assert.equal(h.game.notes[0].at,1000);assert.equal(h.game.responseMs,0);});
test('One-player mode keeps two colors and omits impossible pair objects',()=>{const cfg=config([{beat:0,gesture:'pair',lanes:[0,2]},{beat:2,lanes:[0,1,2,3]}],{players:1});const h=harness(cfg);assert.equal(h.game.notes.length,1);assert.deepEqual(h.game.notes[0].lanes,[0,1]);h.until(8000,h.operate);assert.equal(h.game.stats.hits,1);});
test('Fresh seeds create different endless runs while authored sequences remain reproducible',()=>{
 const a=new Palm.Game(Palm.normalizeSettings({players:2})),b=new Palm.Game(Palm.normalizeSettings({players:2}));a.start(0);b.start(0);assert.notEqual(a.seed,b.seed);const x=new Palm.Game({...Palm.DEFAULTS,players:2,songs:false,runSeed:1}),y=new Palm.Game({...Palm.DEFAULTS,players:2,songs:false,runSeed:2});assert.notDeepEqual(x.notes.map(n=>n.lanes),y.notes.map(n=>n.lanes));const sx=new Palm.Game({...Palm.DEFAULTS,players:2,runSeed:1}),sy=new Palm.Game({...Palm.DEFAULTS,players:2,runSeed:2});assert.deepEqual(sx.notes.map(n=>[n.at,n.lanes]),sy.notes.map(n=>[n.at,n.lanes]),'a composed song is always the same song');const cfg=config([{beat:0,lanes:[1]}]);assert.deepEqual(new Palm.Game({...cfg,runSeed:1}).notes,new Palm.Game({...cfg,runSeed:2}).notes);
});
test('Endless teaches slow single objects first and gradually adds all combinations',()=>{
 const g=new Palm.Game({...Palm.DEFAULTS,players:2,runSeed:123});assert.equal(g._phases[0].bpm,60);assert.ok(g.notes.every(n=>n.lanes.length===1));const pairs=new Set(),sizes=new Set();for(let t=0;t<420000;t+=500){g._ensureEndless(t);for(const n of g.notes){sizes.add(n.lanes.length);if(n.gesture==='pair')pairs.add(n.pairIndex);n.status='hit';}}assert.deepEqual([...sizes].sort(),[1,2,3,4]);assert.equal(pairs.size,6);
});
test('Thirty minutes of seeded infinite generation remain bounded and readable for both modes',()=>{
 for(const players of [1,2]){const cfg={...Palm.DEFAULTS,players,runSeed:123},a=new Palm.Game(cfg),b=new Palm.Game(cfg);let max=0;for(let t=0;t<=1800000;t+=500){a._ensureEndless(t);b._ensureEndless(t);assert.deepEqual(a.notes,b.notes);for(let i=1;i<a.notes.length;i++)assert.ok(a.notes[i].at-a.notes[i-1].at>=219.99);max=Math.max(max,a.notes.length);for(const g of [a,b])for(const n of g.notes)if(n.at<t)n.status='hit';}assert.ok(max<160,max);assert.ok(a._phases.length<6);}
});
test('Normalization bounds timing, rejects bad notes, and keeps four-button physical control',()=>{
 const cfg=Palm.normalizeSettings({players:99,pairControl:'invalid',debounceMs:999,levels:[{bpm:999,windowMs:-5,notes:[{beat:-1,lanes:[8]}]}]});assert.equal(cfg.players,1);assert.equal(cfg.pairControl,'buttons');assert.equal(cfg.debounceMs,80);assert.equal(cfg.levels[0].bpm,240);assert.ok(cfg.levels[0].windowMs>=40);assert.equal(cfg.controlVersion,'palm-sorter-v4');assert.equal(cfg.levels[0].notes.length,0);
});

test('A press after the last object is still an empty-detector error',()=>{const h=harness(config([{beat:0,lanes:[0]}]));h.until(2800,h.operate);assert.equal(h.game.stats.hits,1);const misses=h.game.stats.misses;h.step(3000,[false,true]);h.step(3040,[false,true]);assert.equal(h.game.stats.misses,misses+1);assert.equal(h.events.at(-1).reason,'empty');});
test('One-player preflight also rejects an erroneously driven inactive piston',()=>{const p=Owner.buildOwnerProject({players:1}),L=Ladder({tablaMapeo:{},workspace:{},plant:[],rungs:[]});L.coil('%Q0.2',['%I0.0']);p.rungs.push(...L.build().rungs);assert.ok(Palm.evaluateProgram(p,LadderEngine).some(r=>!r.passed&&r.name.includes('verde')));});

test('Customizable lives equals maximum accumulated boxes before line jam gameover',()=>{
 for(const lives of [3,7]){
  const cfg=config([{beat:0,lanes:[0]},{beat:2,lanes:[1]},{beat:4,lanes:[0]},{beat:6,lanes:[1]},{beat:8,lanes:[0]},{beat:10,lanes:[1]},{beat:12,lanes:[0]},{beat:14,lanes:[1]}],{levels:[{...Palm.DEFAULT_LEVELS[0],duration:30,lives}]});
  const g=new Palm.Game(cfg);g.start(0);
  assert.equal(g.stats.lives,lives);assert.equal(g.stats.maxLives,lives);assert.equal(g.stats.jammed,0);
  for(let i=0;i<lives-1;i++){
   const n=g.notes[i];
   g._miss(n,'Demasiado tarde','timeout');
   assert.equal(g.stats.misses,i+1);
   assert.equal(g.stats.jammed,i+1);
   assert.equal(g.stats.lives,lives-(i+1));
   assert.equal(g.state,'countdown');
   assert.equal(g.jammedBoxes.length,i+1);
  }
  const lastNote=g.notes[lives-1];
  g._miss(lastNote,'Demasiado tarde','timeout');
  assert.equal(g.stats.lives,0);
  assert.equal(g.stats.jammed,lives);
  assert.equal(g.state,'gameover');
 }
});

test('Jammed boxes tracking is bounded and stores crushing metadata',()=>{
 const g=new Palm.Game(Palm.normalizeSettings({players:2,levels:[{...Palm.DEFAULT_LEVELS[0],lives:999}]}));
 g.start(0);
 for(let i=0;i<100;i++){
  g._miss(null,'Error fuera de tiempo','empty');
 }
 assert.equal(g.stats.misses,100);
 assert.equal(g.stats.jammed,100);
 assert.ok(g.jammedBoxes.length<=64,'jammedBoxes visual buffer must stay bounded');
 const sample=g.jammedBoxes.at(-1);
 assert.ok(sample.id);assert.ok(sample.reason);assert.ok(Array.isArray(sample.lanes));assert.equal(typeof sample.noteAt,'number');assert.equal(typeof sample.judgedAt,'number');
});

test('Ascending order phases introduce mechanics strictly in order',()=>{
 const g=new Palm.Game(Palm.normalizeSettings({players:2,runSeed:42}));
 g.start(0);
 // Stage 1: strictly single palms at 60 BPM
 const p1=g._phases[0];
 assert.equal(p1.stage,1);assert.equal(p1.bpm,60);assert.equal(p1.maxPalms,1);assert.equal(p1.pairsEnabled,false);
 assert.ok(g.notes.filter(n=>n.at<p1.nextStageAt).every(n=>n.lanes.length===1));
 // Advance clock into stage 2
 g._ensureEndless(p1.nextStageAt-100);
 assert.equal(g.rhythm.stage,1);
 g._ensureEndless(p1.nextStageAt+100);
 assert.equal(g.rhythm.stage,2);
 assert.equal(g.rhythm.maxPalms,2);
 assert.equal(g.rhythm.pairsEnabled,false);
 assert.ok(g.rhythm.bpm>p1.bpm);
 // Advance clock into stage 3
 const stage2End=g.rhythm.nextStageAt;
 g._ensureEndless(stage2End+100);
 assert.equal(g.rhythm.stage,3);
 assert.equal(g.rhythm.pairsEnabled,true);
 assert.ok(g.rhythm.bpm>p1.bpm);
});

test('Early mistakes never consume the future barrel: release and hit it correctly after several errors',()=>{
 const h=harness(config([{beat:0,lanes:[0]},{beat:2,lanes:[1]},{beat:4,gesture:'pair',lanes:[0,1]}]));
 h.until(5900,t=>[t>=100&&t<180||t>=350&&t<430||t>=980&&t<1080||t>=2980&&t<3080,t>=1980&&t<2080||t>=2980&&t<3080]);
 assert.equal(h.game.stats.hits,3,h.game.lastError);assert.equal(h.game.stats.misses,2);assert.ok(h.game.notes.every(n=>n.status==='hit'));
});
test('One wrong held glove does not automatically reject each next barrel; releasing restores valid play',()=>{
 const h=harness(config([{beat:0,lanes:[0]},{beat:2,lanes:[0]},{beat:4,lanes:[0]}]));
 h.until(5800,t=>[t>=1980&&t<2080||t>=2980&&t<3080,t>=980&&t<1900]);
 assert.equal(h.game.stats.misses,1);assert.equal(h.game.stats.hits,2,h.game.lastError);
});

test('Result outputs are virtual read-only contacts; real hit/error pulses and terminal latches reset',()=>{
 const h=harness(),hitTime=h.origin+h.game.notes[0].at+70;h.until(hitTime,h.operate);assert.equal(h.game.resultSignals(hitTime)[Palm.IO.hit],true);assert.equal(h.game.resultSignals(hitTime+300)[Palm.IO.hit],false);
 h.until(8000,h.operate);assert.equal(h.game.state,'complete');assert.equal(h.game.resultSignals(8000)[Palm.IO.win],true);assert.equal(h.game.resultSignals(8000)[Palm.IO.lose],false);assert.equal(h.game.ladderTime(8500)-h.game.ladderTime(8000),500,'Student result timers must keep ticking after game completion');
 h.game.start(9000);assert.ok(Object.values(h.game.resultSignals(9000)).every(v=>!v));h.game.end(9100,'manual');assert.ok(Object.values(h.game.resultSignals(9200)).every(v=>!v),'Manual finish is not a defeat');
 const failed=harness(config(undefined,{levels:[{...config().levels[0],lives:1}]}));failed.until(8000);assert.equal(failed.game.state,'gameover');assert.equal(failed.game.ladderTime(8500)-failed.game.ladderTime(8000),500);assert.equal(failed.game.resultSignals(8000)[Palm.IO.lose],true);failed.game.stop();assert.ok(Object.values(failed.game.resultSignals(8000)).every(v=>!v));
 for(const a of Palm.IO.results){assert.equal(Palm.signalInfo(Owner.buildOwnerProject(),a).virtual,true);assert.equal(Palm.signalInfo(Owner.buildOwnerProject(),a).reserved,true);}
});

test('Programmed feedback may use a TP triggered by a game result without changing piston rules',()=>{
 const p=Owner.buildOwnerProject(),Builder=require('../public/ladder-builder.js');p.rungs.push(Builder.compile({conditions:[{address:Palm.IO.hit}],type:'temporizador_tp',output:'T0',time:300},'pulse'));p.rungs.push(Builder.compile({conditions:[{address:'T0'}],type:'bobina',output:Palm.IO.vibrators[0]},'vib'));
 assert.ok(Palm.evaluateProgram(p,LadderEngine).every(r=>r.passed));assert.equal(Palm.programmedOutputs(p).has(Palm.IO.vibrators[0]),true);
 const e=new LadderEngine();e.rungs=p.rungs;e.forzarEntrada(Palm.IO.hit,true);e.ejecutarCiclo(0);assert.equal(e.leerValor(Palm.IO.vibrators[0]),true);e.forzarEntrada(Palm.IO.hit,false);e.ejecutarCiclo(200);assert.equal(e.leerValor(Palm.IO.vibrators[0]),true);e.ejecutarCiclo(320);assert.equal(e.leerValor(Palm.IO.vibrators[0]),false);
});

test('Feedback reports repeated normal coils while retaining the final PLC output and intentional SET/RESET',()=>{
 const p=Owner.buildOwnerProject(),Builder=require('../public/ladder-builder.js');
 const win=Builder.compile({conditions:[{address:Palm.IO.win}],type:'bobina',output:Palm.IO.vibrators[0]},'win-feedback');
 const lose=Builder.compile({conditions:[{address:Palm.IO.lose}],type:'bobina',output:Palm.IO.vibrators[0]},'lose-feedback');
 const set=Builder.compile({conditions:[{address:Palm.IO.win}],type:'bobina_set',output:Palm.IO.leds[0]},'set-feedback');
 const reset=Builder.compile({conditions:[{address:Palm.IO.reset}],type:'bobina_reset',output:Palm.IO.leds[0]},'reset-feedback');
 p.rungs.push(win,lose,set,reset);
 assert.deepEqual(Palm.feedbackCoilConflicts(p),[Palm.IO.vibrators[0]]);
 const engine=new LadderEngine();
 engine.rungs=p.rungs;
 engine.escribirValor(Palm.IO.win,true);
 engine.ejecutarCiclo(20);
 assert.equal(engine.inputTrace[win.elementos.at(-1).id],true);
 assert.equal(engine.leerValor(Palm.IO.vibrators[0]),false);
 assert.equal(engine.leerValor(Palm.IO.leds[0]),true);
});

test('Fast feedback events retain a low interval for counters and virtual results cannot get a GPIO',()=>{
 const g=new Palm.Game(config());g.start(0);g.state='playing';g._wall=100;g._emit('hit');assert.equal(g.resultSignals(110)[Palm.IO.hit],true);g._wall=180;g._emit('hit');assert.equal(g.resultSignals(200)[Palm.IO.hit],false);assert.equal(g.resultSignals(225)[Palm.IO.hit],true);
 const p=Owner.buildOwnerProject();p.tablaMapeo[Palm.IO.win].pin=14;assert.match(Palm.evaluateProgram(p,LadderEngine)[0].name,/sin GPIO/);
});

test('GANAR counts cumulative PERFECT only, ignoring good grades, errors, combo and score thresholds',()=>{
 const h=harness(config([{beat:0,lanes:[0]},{beat:2,lanes:[0]},{beat:4,lanes:[0]}]));
 const source=t=>t>=200&&t<260?[false,true]:[h.game.notes.some((n,i)=>t>=n.at+(i===1?120:-20)&&t<n.at+(i===1?200:80)),false];
 h.until(h.origin+h.game.notes[0].at+100,source);assert.equal(h.game.stats.perfect,1);assert.equal(h.game.stats.misses,1);assert.equal(h.game.resultSignals()[Palm.IO.win],false);
 h.until(h.origin+h.game.notes[1].at+240,source);assert.equal(h.game.stats.good,1);assert.equal(h.game.stats.perfect,1);assert.equal(h.game.resultSignals()[Palm.IO.win],false);
 h.until(h.origin+h.game.notes[2].at+100,source);assert.equal(h.game.stats.perfect,2);assert.equal(h.game.resultSignals()[Palm.IO.win],true);assert.equal(h.events.filter(e=>e.type==='goal').length,1);
});

test('Endless one/two-player games expose GANAR at the perfect target, keep playing and clear it on restart',()=>{
 for(const players of [1,2]){const cfg=config(undefined,{players,endless:true});cfg.levels[0].perfectTarget=1;cfg.levels[0].minScore=9999999;const h=harness(cfg);h.until(h.origin+h.game.notes[0].at+100,h.operate);assert.equal(h.game.stats.perfect,1);assert.equal(h.game.state,'playing');assert.equal(h.game.resultSignals()[Palm.IO.win],true);h.game.pause(h.origin+4000);assert.equal(h.game.resultSignals()[Palm.IO.win],true);h.game.resume(h.origin+5000);assert.equal(h.game.resultSignals()[Palm.IO.win],true);h.game.start(h.origin+6000);assert.equal(h.game.resultSignals()[Palm.IO.win],false);}
});

test('Perfect target defaults progress from 10 to 30, clamps to 1–999, persists and alone decides finite victory',()=>{
 assert.deepEqual(Palm.normalizeSettings().levels.map(l=>l.perfectTarget),[10,20,30]);for(const[raw,expected]of [[-5,1],[10000,999],[3.6,4],['bad',10]])assert.equal(Palm.normalizeLevel({perfectTarget:raw},0).perfectTarget,expected);
 const p=Owner.buildOwnerProject();p.recreation.palmBeat.levels[0].perfectTarget=37;assert.equal(require('../public/project.js').normalizeProject(JSON.parse(JSON.stringify(p))).recreation.palmBeat.levels[0].perfectTarget,37);
 const cfg=config();cfg.levels[0].perfectTarget=3;cfg.levels[0].minScore=0;cfg.levels[0].minAccuracy=0;const h=harness(cfg);h.until(8000,h.operate);assert.equal(h.game.stats.perfect,2);assert.equal(h.game.state,'gameover');assert.equal(h.game.resultSignals()[Palm.IO.win],false);
});
