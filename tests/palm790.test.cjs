const{test}=require('node:test'),assert=require('node:assert/strict'),Palm=require('../public/palm-beat-model'),Owner=require('../scripts/palm-beat-owner.cjs'),{LadderEngine}=require('../public/ladder-engine');
function harness(goalMode='perfect',patch={}){
 const cfg=Palm.normalizeSettings({goalMode,finishOnGoal:false,endless:true,players:2,debounceMs:0,levels:[{bpm:120,windowMs:200,lives:20,lossPoints:2000,errorPoints:100,perfectTarget:999,scoreTarget:999999,...patch}]});
 const game=new Palm.Game(cfg),engine=new LadderEngine();engine.rungs=Owner.buildOwnerProject({players:2}).rungs;game.start(0);let wall=0;
 const step=(at,raw=[])=>{wall=at;for(const[a,v]of Object.entries(game.beforeScan(at,raw)))engine.forzarEntrada(a,v);engine.ejecutarCiclo(game.ladderTime(at));return game.afterScan(at,a=>engine.leerValor(a));};
 const to=t=>{while(wall<t)step(Math.min(t,wall+10));};
 let errorAt=3*game.beatMs+20;
 const error=(lane=0)=>{step(errorAt,Array.from({length:4},(_,i)=>i===lane));step(errorAt+10,[]);errorAt+=40;return game.resultSignals(wall);};
 const hit=(index=0,offset=0)=>{const n=game.notes[index],at=3*game.beatMs+n.at+offset;to(at-10);step(at,Array.from({length:4},(_,i)=>n.lanes.includes(i)));return game.resultSignals(at);};
 return{cfg,game,engine,error,step,to,hit};
}
test('near-defeat thresholds are inclusive, cumulative and use remaining PERFECT or point budget',()=>{
 for(const mode of['perfect','score']){const h=harness(mode);assert.ok(Palm.IO.nearLose.every(a=>!h.game.resultSignals()[a]));
  for(let n=1;n<=20;n++){const signals=h.error();assert.equal(h.game.stats.misses,n);assert.equal(h.game.lossProgress().remaining,mode==='score'?2000-n*100:20-n);
   assert.deepEqual(Palm.IO.nearLose.map(a=>signals[a]),[n>=10,n>=14,n>=18,n>=19]);assert.equal(signals[Palm.IO.lose],n===20);}
  assert.equal(h.game.state,'gameover');h.game.start(20000);assert.ok(Palm.IO.nearLose.every(a=>!h.game.resultSignals()[a]));
 }
});
test('point penalties consume a separate budget, never earned score or actual PERFECT counters',()=>{
 const earned=harness('score');earned.hit();const score=earned.game.stats.score,perfect=earned.game.stats.perfect;earned.to(3*earned.game.beatMs+earned.game.notes[1].at+earned.game.notes[1].windowMs+1);assert.equal(earned.game.stats.score,score);assert.equal(earned.game.stats.perfect,perfect);assert.equal(earned.game.lossProgress().used,100);
 const h=harness('score',{lossPoints:250,errorPoints:100});h.error();h.error();assert.equal(h.game.lossProgress().remaining,50);assert.equal(h.game.stats.score,0);assert.equal(h.game.stats.perfect,0);const signals=h.error();assert.equal(h.game.lossProgress().remaining,0);assert.equal(h.game.lossProgress().used,250);assert.equal(h.game.state,'gameover');assert.equal(signals[Palm.IO.lose],true);
});
test('infinite defeats depend only on consecutive errors; any valid hit clears the streak and warnings',()=>{
 const h=harness('infinite');for(let n=0;n<10;n++)h.error();assert.equal(h.game.stats.errorStreak,10);assert.equal(h.game.resultSignals()[Palm.IO.nearLose[0]],true);h.hit();assert.equal(h.game.stats.hits,1);assert.equal(h.game.stats.misses,10);assert.equal(h.game.stats.errorStreak,0);assert.equal(h.game.stats.jammed,0);assert.equal(h.game.jammedBoxes.length,0);assert.equal(h.game.stats.lives,20);assert.ok(Palm.IO.nearLose.every(a=>!h.game.resultSignals()[a]));assert.equal(h.game.resultSignals()[Palm.IO.win],false);
});
test('BIEN clears an infinite streak without manufacturing a PERFECT',()=>{
 const h=harness('infinite');for(let n=0;n<10;n++)h.error();h.hit(0,120);assert.equal(h.game.stats.good,1);assert.equal(h.game.stats.perfect,0);assert.equal(h.game.stats.errorStreak,0);assert.equal(h.game.state,'playing');
});
test('wrong color fails expected and incorrectly pressed colors; empty/early errors identify the actual glove',()=>{
 const h=harness();const first=h.game.notes[0],wrong=[0,1,2,3].find(i=>!first.lanes.includes(i)),at=3*h.game.beatMs+first.at;h.to(at-10);h.step(at,Array.from({length:4},(_,i)=>i===wrong));assert.deepEqual(Palm.IO.colorLosses.map(a=>h.game.resultSignals()[a]),Array.from({length:4},(_,i)=>first.lanes.includes(i)||i===wrong));assert.ok([...Palm.IO.colorHits,...Palm.IO.colorPerfects].every(a=>!h.game.resultSignals()[a]));
 const early=harness();const signals=early.error(1);assert.deepEqual(Palm.IO.colorLosses.map(a=>signals[a]),[false,true,false,false]);early.to(3*early.game.beatMs+200);assert.ok(Palm.IO.colorLosses.every(a=>!early.game.resultSignals()[a]));
});
test('missed combined object emits per-color loss pulses; budget is charged once per object',()=>{
 const cfg=Palm.normalizeSettings({players:2,endless:false,debounceMs:0,levels:[{bpm:120,duration:10,lives:20,notes:[{beat:0,gesture:'pair',lanes:[0,1]}]}]}),game=new Palm.Game(cfg);game.start(0);const note=game.notes[0],at=3*game.beatMs+note.at+note.windowMs+1;game.beforeScan(at,[]);const signals=game.resultSignals(at);assert.deepEqual(Palm.IO.colorLosses.map(a=>signals[a]),[true,true,false,false]);assert.equal(game.stats.misses,1);assert.equal(game.lossProgress().used,1);
});
test('pause preserves near-defeat states while stopping transient color losses; completion clears all warnings',()=>{
 const h=harness();for(let n=0;n<10;n++)h.error();h.game.pause(3*h.game.beatMs+420);assert.equal(h.game.resultSignals()[Palm.IO.nearLose[0]],true);assert.ok(Palm.IO.colorLosses.every(a=>!h.game.resultSignals()[a]));h.game.resume(3000);h.game.level.perfectTarget=1;h.game.config.finishOnGoal=true;const at=3000+h.game.notes[0].at-420;h.to(at-10);h.step(at,Array.from({length:4},(_,i)=>h.game.notes[0].lanes.includes(i)));assert.equal(h.game.state,'complete');assert.ok(Palm.IO.nearLose.every(a=>!h.game.resultSignals()[a]));
});
test('all new alarms and color losses are reserved virtual outputs without GPIO; budgets persist and clamp',()=>{
 const p=Owner.buildOwnerProject();for(const a of[...Palm.IO.colorLosses,...Palm.IO.nearLose]){assert.equal(p.tablaMapeo[a].pin,null);assert.equal(Palm.signalInfo(p,a).reserved,true);assert.equal(Palm.signalInfo(p,a).virtual,true);}assert.equal(p.tablaMapeo['%Q5.0'].nombre,'PERDER_AMARILLO');assert.equal(p.tablaMapeo['%Q5.7'].nombre,'CASI_PERDER_5');const l=Palm.normalizeLevel({lossPoints:0,errorPoints:20000000},0);assert.equal(l.lossPoints,1);assert.equal(l.errorPoints,10000000);
});
