const {test}=require('node:test'),assert=require('node:assert/strict');
const Builder=require('../public/ladder-builder.js'),Media=require('../public/palm-beat-media.js');
const {LadderEngine}=require('../public/ladder-engine.js');
const Sup=require('../public/supervisor.js'),P=require('../public/plant-engine.js');
const {loadPractice}=require('../scripts/course/load.cjs'),{build,simulate}=require('../scripts/course/runner.cjs');
test('Circuito guiado creates real AND/NC circuits and a CTU counts sensor edges, not elapsed time',()=>{
 const rung=Builder.compile({conditions:[{address:'%I0.0'},{address:'%I0.1',not:true}],type:'bobina',output:'%Q0.0'},'and');
 const e=new LadderEngine();e.rungs=[rung];e.forzarEntrada('%I0.0',true);e.ejecutarCiclo(0);assert.equal(e.leerValor('%Q0.0'),true);e.forzarEntrada('%I0.1',true);e.ejecutarCiclo(20);assert.equal(e.leerValor('%Q0.0'),false);
 const counter=Builder.compile({conditions:[{address:'%I0.2'}],type:'contador_ctu',output:'C0',count:4,reset:'%I0.3'},'count');
 const c=new LadderEngine();c.rungs=[counter];let time=0;
 for(let n=0;n<4;n++){c.forzarEntrada('%I0.2',false);c.ejecutarCiclo(time+=20);c.forzarEntrada('%I0.2',true);for(let k=0;k<70;k++)c.ejecutarCiclo(time+=20);assert.equal(c.leerValor('C0'),n===3,'one sustained sensor must count once');}
 c.forzarEntrada('%I0.3',true);c.ejecutarCiclo(time+=20);assert.equal(c.leerValor('C0'),false);
 assert.throws(()=>Builder.compile({conditions:[],type:'bobina',output:'%Q0.0'}));
 assert.throws(()=>Builder.compile({conditions:[{address:'bad'}],type:'bobina',output:'%Q0.0'}));
});
test('Original drum kit contains distinct finite PCM for drums and cymbals with quiet endpoints',()=>{
 const fingerprints=new Set();for(const name of Media.DRUMS){const pcm=Media.drumPCM(name,24000);assert.ok(pcm.length>1500);assert.ok(pcm.every(Number.isFinite));assert.ok(pcm.every(n=>Math.abs(n)<=1));assert.ok(pcm[0]===0);assert.ok(Math.abs(pcm.at(-1))<.01);const rms=Math.sqrt(pcm.reduce((s,n)=>s+n*n,0)/pcm.length);assert.ok(rms>.015&&rms<.7,name+':'+rms);fingerprints.add(pcm.length+':'+pcm[100]);}assert.equal(fingerprints.size,Media.DRUMS.length);
});
test('Supervisor hold-and-release waits for release and permits a human tolerance around one second',()=>{
 const b=P.create('button_no',{label:'CICLO',address:'%I0.0'}),model=new P.PlantEngine([b]);
 const spec={steps:[{id:'hold',say:'Mantén y suelta',act:{hold:'CICLO',s:1,releaseAfter:true},expect:{sig:'%I0.0',is:false},within:2}]};
 const brain=Sup.create(spec,{plant:()=>model.objects,state:id=>model.state(id),read:a=>model.inputs()[a]});brain.tick(.02);model.interact(b.id,'press');for(let i=0;i<50;i++)brain.tick(.02);assert.equal(brain.view().phase,'instruct');model.interact(b.id,'release');for(let i=0;i<20;i++)brain.tick(.02);assert.equal(brain.view().approved,true);
});
for(const id of [8,9,11])test('P'+id+' accepts correct real plant behavior at several human reaction speeds',()=>{
 const def=loadPractice(id);for(const human of [.35,.9,1.8]){const r=simulate(build(def).full,def.supervisor,{human});assert.equal(r.approved,true,JSON.stringify({id,human,last:r.final}));assert.equal(r.shouts.length,0);}
});
test('All forty guided practices tolerate different human reaction speeds without false failures or hazards',()=>{
 const {loadAll}=require('../scripts/course/load.cjs');for(const d of loadAll())for(const human of [.35,.9,1.8]){const r=simulate(build(d).full,d.supervisor,{human});assert.equal(r.approved,true,`P${d.id} human=${human} ${r.final?.text}`);assert.equal(r.shouts.length,0,`P${d.id} human=${human}`);}
});
