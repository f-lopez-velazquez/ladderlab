const {test}=require('node:test');
const assert=require('node:assert/strict');
const {record}=require('../scripts/arcade/record.cjs');
const {reference}=require('../scripts/arcade/reference.cjs');
const A=require('../public/arcade-model'),D=require('../public/diagnostics');
const {create}=require('../public/practice-timeline');
const recordings={};
for(const kind of Object.keys(A.GAMES).filter(kind=>!A.GAMES[kind].timeline))test(`${kind}: real-engine tutorial, complete steps, blank public project`,()=>{
  const p=reference(kind),r=recordings[kind]=record(kind),t=create(r);
  assert.equal(D.validate(p).filter(x=>x.level==='error').length,0);
  assert.ok(p.rungs.flatMap(r=>r.elementos).length<=1024);
  assert.equal(A.make(kind).rungs.length,0);
  assert.equal(r.rungs,undefined);assert.equal(r.tablaMapeo,undefined);
  assert.ok(r.cues.length>8);
  for(const [i,c]of r.cues.entries()){
    assert.ok(!i||c.at>r.cues[i-1].at,`${kind} unique times`);
    for(const key of ['title','action','expected','why','avoid'])assert.ok(c[key].length>8,key);
    if(c.gesture!=='observe')assert.equal(r.frames[c.at/100].states[c.targetId].pressed,c.gesture==='press');
    assert.equal(t.sample(t.steps[i]+(c.gesture==='observe'?0:900)).at,c.at);
  }
  // Published recordings must contain the same states as a new engine run.
  const published=require(`../public/practicas/arcade-${kind}-demo.json`);
  assert.deepEqual(published.frames.map(f=>[f.at,f.on,Object.values(f.states),f.counts]),r.frames.map(f=>[f.at,f.on,Object.values(f.states),f.counts]));
});
const ctx=kind=>{const r=recordings[kind]||record(kind),o=label=>r.plant.find(o=>o.label===label),f=ms=>r.frames[ms/100];return {r,o,f,on:(ms,label,key='address')=>f(ms).on.includes(o(label)[key]),state:(ms,label)=>f(ms).states[o(label).id]};};
test('Gato: occupied cell, alternating turns, victory lock and reset',()=>{
  const {r,on}=ctx('gato');
  assert.ok(on(1200,'Casilla 1','xAddress'));assert.ok(on(1800,'Turno O'));
  assert.ok(on(2500,'Casilla 4','oAddress'));assert.ok(on(4600,'Victoria'));
  assert.ok(!on(5300,'Casilla 9','xAddress')&&!on(5300,'Casilla 9','oAddress'));
  for(const f of r.frames)for(const o of r.plant.filter(o=>o.type==='game_cell'))assert.ok(!(f.on.includes(o.xAddress)&&f.on.includes(o.oAddress)));
  assert.ok(!r.frames.at(-1).on.some(a=>a.startsWith('%Q')));
});
test('Targets: six valid hits, unlit hit ignored, timeout without hits',()=>{
  const {on}=ctx('targets');assert.ok(!on(1000,'Acierto'));assert.ok(on(11500,'Acierto'));assert.ok(!on(11500,'Tiempo agotado'));
  assert.ok(on(15000,'Tiempo agotado'));assert.ok(!on(15000,'Acierto'));
});
test('Memory: incorrect pair hides after delay, all correct pairs persist, reset hides all',()=>{
  const {on}=ctx('memory');assert.ok(on(1900,'Intenta de nuevo'));
  for(const i of [1,2]){assert.ok(on(2900,`Carta ${i}`,'lightAddress'));assert.ok(!on(3200,`Carta ${i}`,'lightAddress'));}
  for(let i=1;i<=6;i++){assert.ok(on(10500,`Carta ${i}`,'lightAddress'));assert.ok(!on(11800,`Carta ${i}`,'lightAddress'));}
});
test('Orbital: continuous progress, endpoint sensor, winner lock, return to origin',()=>{
  const {on,state}=ctx('race');assert.ok(state(3500,'Nave azul').position>.4);assert.ok(state(3500,'Nave azul').position<.6);
  assert.ok(on(6300,'Bandera de llegada'));assert.equal(state(6300,'Nave azul').position,1);
  assert.equal(state(7400,'Nave dorada').position,0);assert.equal(state(8600,'Nave azul').position,0);
});
test('Vault: wrong key rejected, correct sequence opens, TOF expires and closes',()=>{
  const {on,state}=ctx('vault');assert.equal(state(1500,'Abrir cámara').position,0);
  assert.equal(state(7000,'Abrir cámara').position,1);assert.ok(on(7000,'Abrir cámara','highAddress'));
  assert.ok(on(9700,'Abrir cámara'));assert.ok(!on(10000,'Abrir cámara'));
  assert.equal(state(12000,'Abrir cámara').position,0);assert.ok(on(12000,'Abrir cámara','lowAddress'));
});
test('Reactor: hold counts once, 12 separate hits win, reset and wrong input',()=>{
  const {on,f}=ctx('reactor');assert.equal(f(4900).counts.C0,1);assert.equal(f(9800).counts.C0,12);
  assert.ok(on(9800,'REACTOR ESTABLE'));assert.ok(!on(9800,'FRENESÍ'));
  assert.equal(f(10400).counts.C0,0);assert.ok(on(11600,'PULSO INCORRECTO'));assert.ok(!on(11600,'REACTOR ESTABLE'));
});
test('Horses: countdown, hold counts once, exactly 150 advances, locked rivals and reset without counters',()=>{
  const {on,state,r}=ctx('horses');assert.ok(!reference('horses').rungs.flatMap(r=>r.elementos).some(e=>e.tipo.startsWith('contador')));
  assert.equal(state(1200,'Caballo 1').stepIndex,0);assert.equal(state(4900,'Caballo 1').stepIndex,1);
  assert.equal(state(64200,'Caballo 1').stepIndex,149);assert.ok(!on(64200,'Gana 1'));
  assert.equal(state(65000,'Caballo 1').stepIndex,150);assert.ok(on(65000,'Gana 1'));
  assert.equal(state(65700,'Caballo 2').stepIndex,0);
  for(const f of r.frames)assert.ok(r.plant.filter(o=>/^Gana /.test(o.label)&&f.on.includes(o.address)).length<=1);
  for(let i=1;i<=4;i++)assert.equal(state(66800,`Caballo ${i}`).stepIndex,0);
});
