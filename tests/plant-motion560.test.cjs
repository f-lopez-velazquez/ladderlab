const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('../public/plant-engine');
const {record}=require('../scripts/arcade/legacy/record-practice.cjs');
const advance=(m,n=100)=>{for(let i=0;i<n;i++)m.tick(.02,()=>false);};
for(const rotation of [0,45,90,180,270]){
  test(`rack ${rotation}°: reservation, arrival and real shelf geometry`,()=>{
    const rack=P.create('rack',{x:300,y:200,width:240,height:220,slots:1,rotation,presenceAddress:'%I0.0',fullAddress:'%I0.1'});
    const a=P.create('cargo',{x:0,y:0,width:40,height:36}),b=P.create('cargo');
    const m=new P.PlantEngine([rack,a,b]),s=m.state(a.id);
    assert.ok(m.transfer(a,rack));assert.equal(s.x,0);assert.equal(s.y,0);
    assert.equal(m.inputs()['%I0.0'],false);assert.equal(m.inputs()['%I0.1'],false);
    assert.equal(m.transfer(b,rack),false,'a travelling piece reserves the last slot');
    m.tick(.02,()=>false);assert.ok(s.transit);assert.notEqual(s.x,0);
    advance(m);assert.equal(s.transit,null);assert.deepEqual(m.state(rack.id).stored,[a.id]);
    assert.equal(m.inputs()['%I0.0'],true);assert.equal(m.inputs()['%I0.1'],true);
    const p=P.toLocal(rack,s.x+a.width/2,s.y+a.height/2);
    assert.ok(p.x>0&&p.x<rack.width);assert.ok(p.y>0&&p.y<rack.height);
    assert.equal(s.rotation,rotation);assert.equal(a.x,0,'saved geometry stays untouched');
    m.reset();assert.deepEqual(m.state(rack.id).reserved,[]);assert.equal(m.state(a.id).transit,undefined);
  });
  test(`lift and chute ${rotation}°: local axes remain coherent`,()=>{
    const lift=P.create('pallet_lift',{x:400,y:300,rotation});
    const chute=P.create('chute',{x:700,y:300,rotation});
    const c=P.create('cargo',{width:40,height:36});const m=new P.PlantEngine([lift,chute,c]);
    assert.ok(m.transfer(c,lift));advance(m);
    const s=m.state(c.id),p=P.toLocal(lift,s.x+20,s.y+18);
    assert.ok(Math.abs(p.x-lift.width/2)<.001);
    assert.ok(Math.abs(p.y-(lift.height-24-18))<.001);
    assert.ok(m.transfer(c,chute));advance(m,200);
    assert.equal(m.state(chute.id).discarded,1);assert.equal(m.state(c.id),undefined);
  });
}
test('diverter route is continuous and latched for each travelling piece',()=>{
  const r1=P.create('rack',{x:700,y:0}),r2=P.create('rack',{x:700,y:400});
  const d=P.create('diverter',{x:300,y:180,destinationId:r1.id,alternateId:r2.id});
  const c=P.create('cargo',{x:200,y:180});const m=new P.PlantEngine([r1,r2,d,c]);
  m.state(d.id).active=true;assert.ok(m.transfer(c,d));
  const s=m.state(c.id);assert.equal(s.transit.points.length,4);
  const before={x:s.x,y:s.y};m.tick(0,()=>false);assert.equal(s.x,before.x);assert.equal(s.y,before.y);
  let last={x:s.x,y:s.y};
  for(let i=0;i<150;i++){
    m.tick(.02,()=>false);
    assert.ok(Math.hypot(s.x-last.x,s.y-last.y)<60,'no teleport between route segments');
    last={x:s.x,y:s.y};
  }
  assert.deepEqual(m.state(r2.id).stored,[c.id]);assert.deepEqual(m.state(r1.id).stored,[]);
});
test('belt phase follows real travel, reverse and stop, never wall-clock time',()=>{
  const b=P.create('conveyor',{speed:-80}),m=new P.PlantEngine([b]);
  for(let i=0;i<50;i++)m.tick(.02,()=>true);
  assert.ok(Math.abs(m.state(b.id).beltDistance+80)<1e-8);
  advance(m);assert.ok(Math.abs(m.state(b.id).beltDistance+80)<1e-8);
  m.reset();assert.equal(m.state(b.id).beltDistance,0);
});
test('practice recordings preserve belt phase and show actual cargo in storage',()=>{
  const r=record(10),belt=r.plant.find(o=>o.type==='conveyor'),box=r.plant.find(o=>o.type==='cargo');
  assert.ok(r.frames.at(-1).states[belt.id].beltDistance>0);
  const last=r.frames.at(-1).states[box.id];assert.ok(last.holder);assert.ok(Number.isFinite(last.x));
});
test('arm keeps the captured orientation relative to its gripper throughout a turn',()=>{
  const arm=P.create('arm',{x:200,y:200,width:180,height:180,rotation:30,angle:100,gripAddress:'%Q0.1'});
  const c=P.create('cargo',{width:40,height:36,rotation:17});
  const m=new P.PlantEngine([arm,c]),a=m.state(arm.id),s=m.state(c.id);
  a.position=.5;
  s.x=arm.x+90+Math.cos(Math.PI/6)*117-20;
  s.y=arm.y+90+Math.sin(Math.PI/6)*117-18;
  m.transport(0,()=>true);
  assert.equal(s.holder,arm.id);assert.ok(Math.abs(s.rotation-17)<1e-8);
  a.position=1;m.transport(0,()=>true);
  assert.ok(Math.abs(s.rotation-67)<1e-8);
  assert.ok(Math.abs(s.x+20-(arm.x+90+Math.cos(80*Math.PI/180)*117))<1e-8);
  m.transport(0,()=>false);assert.equal(s.holder,null);
});
