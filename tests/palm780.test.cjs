const {test}=require('node:test'),assert=require('node:assert/strict'),Palm=require('../public/palm-beat-model'),Arcade=require('../public/arcade-model'),Owner=require('../scripts/palm-beat-owner.cjs'),Project=require('../public/project'),{LadderEngine}=require('../public/ladder-engine');
function harness(patch={},notes=[{beat:0,lanes:[0]},{beat:2,lanes:[1]},{beat:4,lanes:[0,1],gesture:'pair'}]){
 const cfg=Palm.normalizeSettings({players:2,endless:false,debounceMs:0,levels:[{bpm:120,duration:12,lives:20,perfectTarget:2,scoreTarget:140,windowMs:230,notes}],...patch});
 const game=new Palm.Game(cfg),engine=new LadderEngine();engine.rungs=Owner.buildOwnerProject({players:cfg.players}).rungs;game.start(0);let at=0;
 const step=(to,raw=[])=>{at=to;for(const[a,v]of Object.entries(game.beforeScan(at,raw)))engine.forzarEntrada(a,v);engine.ejecutarCiclo(game.ladderTime(at));return game.afterScan(at,a=>engine.leerValor(a));};
 const to=t=>{for(;at<t;)step(Math.min(t,at+10));};
 const hit=(index,offset=0)=>{const n=game.notes[index],wall=3*game.beatMs+n.at+offset;to(wall-10);step(wall,Array.from({length:4},(_,i)=>n.lanes.includes(i)));return game.resultSignals(wall);};
 return{cfg,game,engine,step,to,hit};
}
test('separate Palm starters persist their locked player count and keep the student program empty',()=>{
 for(const players of[1,2]){const p=Project.normalizeProject(Arcade.make(`palmbeat-${players}p`));assert.equal(p.recreation.game,'palmbeat');assert.equal(p.recreation.palmBeat.players,players);assert.equal(p.recreation.palmBeat.playersLocked,true);assert.equal(p.recreation.palmBeat.finishOnGoal,true);assert.equal(p.rungs.length,0);assert.match(p.nombre,new RegExp(`${players} jugador`));assert.equal(Project.normalizeProject(JSON.parse(JSON.stringify(p))).recreation.palmBeat.players,players);}
});
test('all 15 color masks produce only their correct-hit and PERFECT virtual outputs through the real PLC',()=>{
 for(let mask=1;mask<16;mask++){const lanes=[0,1,2,3].filter(i=>mask&1<<i),h=harness({},[{beat:0,lanes}]),signals=h.hit(0);assert.equal(h.game.stats.hits,1);for(let i=0;i<4;i++){assert.equal(signals[Palm.IO.colorHits[i]],lanes.includes(i));assert.equal(signals[Palm.IO.colorPerfects[i]],lanes.includes(i));}h.to(3*h.game.beatMs+h.game.notes[0].at+160);assert.ok(Palm.IO.colorHits.every(a=>!h.game.resultSignals()[a]));assert.ok(Palm.IO.colorPerfects.every(a=>!h.game.resultSignals()[a]));}
});
test('a BIEN enables its color hit but not its PERFECT; points mode completes at the exact score target',()=>{
 const h=harness({goalMode:'score'});h.game.level.scoreTarget=70;h.game.level.perfectTarget=999;const signals=h.hit(0,120);assert.equal(h.game.stats.good,1);assert.equal(h.game.stats.perfect,0);assert.equal(h.game.stats.score,70);assert.equal(signals[Palm.IO.colorHits[0]],true);assert.equal(signals[Palm.IO.colorPerfects[0]],false);assert.equal(signals[Palm.IO.win],true);assert.equal(h.game.state,'complete');assert.equal(signals[Palm.IO.lose],false);
});
test('PERFECT target completes once at the configured count and keeps GANAR until restart',()=>{
 const h=harness({goalMode:'perfect'});h.hit(0);assert.equal(h.game.state,'playing');h.hit(1);assert.equal(h.game.state,'complete');assert.equal(h.game.stats.perfect,2);assert.equal(h.game.events.filter(e=>e.type==='goal').length,1);assert.equal(h.game.resultSignals()[Palm.IO.win],true);h.game.start(9000);assert.ok(Object.values(h.game.resultSignals()).every(v=>!v));
});
test('infinite mode never completes by score or perfect target and never asserts global GANAR',()=>{
 const h=harness({goalMode:'infinite',levels:[{bpm:120,lives:30,perfectTarget:1,scoreTarget:1}]});h.hit(0);assert.equal(h.game.config.endless,true);assert.equal(h.game.state,'playing');assert.equal(h.game.goalReached(),false);assert.equal(h.game.resultSignals()[Palm.IO.win],false);assert.equal(h.game.stats.perfect,1);
});
test('wrong/held/empty presses never emit color successes; pause, stop and restart clear them',()=>{
 const h=harness();h.step(2000,[false,true]);h.step(2020,[false,true]);assert.ok([...Palm.IO.colorHits,...Palm.IO.colorPerfects].every(a=>!h.game.resultSignals()[a]));h.hit(0);assert.equal(h.game.resultSignals()[Palm.IO.colorHits[0]],true);h.game.pause(3*h.game.beatMs+h.game.notes[0].at);assert.ok([...Palm.IO.colorHits,...Palm.IO.colorPerfects].every(a=>!h.game.resultSignals()[a]));h.game.resume(4000);assert.equal(h.game.resultSignals()[Palm.IO.colorHits[0]],false);h.game.stop();assert.ok(Object.values(h.game.resultSignals()).every(v=>!v));
});
test('color result addresses are named read-only virtual outputs and cannot be driven by a learner coil or GPIO',()=>{
 const p=Owner.buildOwnerProject({players:2});for(const a of[...Palm.IO.colorHits,...Palm.IO.colorPerfects]){assert.equal(p.tablaMapeo[a].pin,null);assert.equal(Palm.signalInfo(p,a).reserved,true);assert.equal(Palm.signalInfo(p,a).physical,false);}
 assert.equal(p.tablaMapeo['%Q4.0'].nombre,'GANAR_AMARILLO');assert.equal(p.tablaMapeo['%Q4.5'].nombre,'PERFECT_ROJO');p.rungs[0].elementos.find(n=>n.tipo==='bobina').direccion=Palm.IO.colorHits[0];assert.match(Palm.evaluateProgram(p,LadderEngine)[0].name,/sólo lectura/);
});
test('goal settings validate limits and preserve the old endless milestone behavior when imported',()=>{
 const cfg=Palm.normalizeSettings({endless:true,levels:[{scoreTarget:0,perfectTarget:10000}]});assert.equal(cfg.goalMode,'perfect');assert.equal(cfg.finishOnGoal,false);assert.equal(cfg.levels[0].scoreTarget,1);assert.equal(cfg.levels[0].perfectTarget,999);assert.equal(Palm.normalizeSettings({goalMode:'score'}).finishOnGoal,true);assert.equal(Palm.normalizeSettings({goalMode:'infinite',endless:false}).endless,true);
});
test('one- and two-player local settings keep independent targets',()=>{
 const data=new Map();global.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 try{const Media=require('../public/palm-beat-media');Media.saveSettings({players:1,goalMode:'score',levels:[{scoreTarget:300}]});Media.saveSettings({players:2,goalMode:'perfect',levels:[{perfectTarget:20}]});assert.equal(Media.loadSettings(1).levels[0].scoreTarget,300);assert.equal(Media.loadSettings(2).levels[0].perfectTarget,20);}finally{delete global.localStorage;}
});
