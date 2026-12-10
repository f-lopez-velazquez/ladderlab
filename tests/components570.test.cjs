const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../public/plant-engine');
require('../public/plant-art');require('../public/arcade-model');
globalThis.LadderEngine=require('../public/ladder-engine').LadderEngine;
const H=require('../public/component-help'),Lessons=require('../public/component-lessons');
const {validateAll}=require('../scripts/lessons/validate.cjs');
for(const type of Object.keys(P.CATALOG))test(type+': every component has a lesson, art and a standalone demonstration',()=>{
  const lesson=Lessons.plant[type];assert.ok(lesson,'missing lesson for '+type);
  assert.ok(P.CATALOG[type].description.length>20);
  const run=H.simulate(lesson,'plant');
  assert.deepEqual(run.faults,[]);assert.deepEqual(run.failedChecks,[]);
  for(const o of run.objects){const s=run.model.state(o.id);if(!s)continue;for(const key of ['x','y','position','volume'])assert.ok(Number.isFinite(s[key]),type+' '+key);}
  const html=globalThis.LadderArt.graphic(P.create(type));assert.ok(html.includes('machine-v58'));
});
test('all 49 help lessons (39 components + 10 instructions) pass the format validator and their own checks',()=>{
  assert.deepEqual(validateAll(),[]);
});
test('elevator consumes door closing time before moving',()=>{
  const o=P.create('elevator',{travel:2}),m=new P.PlantEngine([o]);m.state(o.id).doorPosition=1;
  m.tick(.1,()=>true);assert.equal(m.state(o.id).position,0);m.tick(.1,()=>true);assert.equal(m.state(o.id).position,0);
  m.tick(.1,()=>true);assert.ok(Math.abs(m.state(o.id).position-.025)<1e-9);
});
test('shared pipe keeps total flow when the last pump finds a full receiver',()=>{
  const tank=P.create('tank',{capacity:5,level:0}),pipe=P.create('pipe',{targetId:tank.id});
  const a=P.create('pump',{targetId:pipe.id,rate:10}),b=P.create('pump',{targetId:pipe.id,rate:10});
  const m=new P.PlantEngine([a,b,pipe,tank]);for(let i=0;i<10;i++)m.tick(.1,()=>true);
  assert.equal(m.state(tank.id).volume,5);
  m.reset();m.tick(.1,()=>true);assert.equal(m.state(pipe.id).flow,20);
  m.tick(.1,()=>true);m.tick(.1,()=>true);assert.ok(m.state(pipe.id).flow>0);
});
test('flow conservation includes overflow and withdrawal from source',()=>{
  const source=P.create('tank',{capacity:100,level:80,reverseAddress:''}),target=P.create('tank',{capacity:10,level:0,overflow:true,reverseAddress:''});
  const pump=P.create('pump',{sourceId:source.id,targetId:target.id,rate:20}),m=new P.PlantEngine([source,target,pump]);
  for(let i=0;i<20;i++)m.tick(.1,a=>a===pump.address);
  assert.ok(Math.abs(m.state(source.id).volume+m.state(target.id).volume+m.state(target.id).spilled-80)<1e-8);
});
test('rendered ports share docking coordinates at every quadrant',()=>{
  let ports=0;
  for(const type of Object.keys(P.CATALOG))for(const rotation of [0,90,180,270]){
    const o=P.create(type,{x:35,y:70,rotation});
    const html=globalThis.LadderArt.graphic(o);
    for(const match of html.matchAll(/data-port="([^"]+)" style="left:([^%]+)%;top:([^%]+)%"/g)){
      const world=P.dockPort(o,match[1]),local=P.toLocal(o,world.x,world.y);
      assert.ok(Math.abs(Number(match[2])/100*o.width-local.x)<1e-8,type);
      assert.ok(Math.abs(Number(match[3])/100*o.height-local.y)<1e-8,type);ports++;
    }
  }
  assert.ok(ports>50);
});
test('water source reports the sum of connected pump intake flows',()=>{
  const source=P.create('water_source'),tank=P.create('tank',{capacity:200,level:0,reverseAddress:''});
  const a=P.create('pump',{sourceId:source.id,targetId:tank.id,rate:8}),b=P.create('pump',{sourceId:source.id,targetId:tank.id,rate:12});
  const model=new P.PlantEngine([source,tank,a,b]);model.tick(.1,()=>true);
  assert.equal(model.state(source.id).flow,20);
  model.tick(.1,()=>false);assert.equal(model.state(source.id).flow,0);
});
