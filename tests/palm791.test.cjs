const {test}=require('node:test'),assert=require('node:assert/strict');
const Palm=require('../public/palm-beat-model'),P=require('../public/project'),Owner=require('../scripts/palm-beat-owner.cjs');
const Builder=require('../public/ladder-builder'),{LadderEngine}=require('../public/ladder-engine'),{FirmataSession}=require('../public/firmata');

test('only actual Palm addresses reserve GPIO; every other I/Q can be mapped before it has a pin',()=>{
 const p=Owner.buildOwnerProject(),fixed=new Set([...Palm.IO.detectors,...Palm.IO.pistons,...Palm.IO.results,Palm.IO.window,Palm.IO.newNote,Palm.IO.active,Palm.IO.reset,Palm.IO.twoPlayers,Palm.IO.pairRequest,...Palm.IO.pairs]);
 for(const type of ['I','Q'])for(let i=0;i<P.MAX_IO_BITS;i++){
  const a=P.ioAddress(type,i),info=Palm.signalInfo(p,a);
  assert.equal(info.canMapPin,!fixed.has(a),a);assert.equal(info.direction,type==='I'?'input':'output');
 }
 for(const a of ['%M0.0','T1.0','C0']){assert.equal(Palm.signalInfo(p,a).canMapPin,false);assert.equal(Palm.signalInfo(p,a).direction,'internal');}
 p.tablaMapeo['%I1.6']={nombre:'SENSOR_EXTRA',pin:14,tipo:'DI'};assert.equal(Palm.signalInfo(p,'%I1.6').physical,true);
 p.tablaMapeo['%I0.4'].pin=15;assert.equal(Palm.signalInfo(p,'%I0.4').canMapPin,false);
});

test('all six free Uno analog-header GPIOs coexist with all twelve game pins and survive project roundtrip',()=>{
 const p=Owner.buildOwnerProject({players:2,hardware:true}),addresses=['%I1.6','%I1.7','%I2.6','%Q0.4','%Q0.5','%Q15.7'];
 addresses.forEach((a,i)=>p.tablaMapeo[a]={nombre:'PROPIA_'+i,pin:14+i,tipo:a.startsWith('%I')?'DI':'DO',...(a.startsWith('%I')?{wiring:'pullup-low'}:{})});
 P.validateMapping(p.tablaMapeo,p.board);assert.ok(Palm.evaluateProgram(p,LadderEngine).every(c=>c.passed));
 const restored=P.normalizeProject(JSON.parse(JSON.stringify(p)));
 for(const a of addresses){assert.equal(restored.tablaMapeo[a].pin,p.tablaMapeo[a].pin);assert.equal(Palm.signalInfo(restored,a).physical,true);}
 assert.equal(P.availablePins(restored.tablaMapeo,'uno','%Q15.6').length,0);
});

test('custom input and game contact plus TP drive distinct GPIO outputs through real Ladder and Firmata',()=>{
 const p=Owner.buildOwnerProject({players:2,hardware:true}),writes=[],e=new LadderEngine();
 p.tablaMapeo['%I1.6']={nombre:'SENSOR_EXTRA',pin:14,tipo:'DI',wiring:'pullup-low'};
 p.tablaMapeo['%Q0.4']={nombre:'SALIDA_SENSOR',pin:15,tipo:'DO'};p.tablaMapeo['%Q0.5']={nombre:'SALIDA_PERFECT',pin:16,tipo:'DO'};
 p.rungs.push(Builder.compile({conditions:[{address:'%I1.6'}],type:'bobina',output:'%Q0.4'},'extra-input'),Builder.compile({conditions:[{address:Palm.IO.colorPerfects[0]}],type:'temporizador_tp',output:'T6',time:120},'perfect-tp'),Builder.compile({conditions:[{address:'T6'}],type:'bobina',output:'%Q0.5'},'extra-output'));
 P.synchronizeSymbols(p);P.validateMapping(p.tablaMapeo,p.board);assert.ok(Palm.evaluateProgram(p,LadderEngine).every(c=>c.passed));
 e.rungs=p.rungs;e.tablaMapeo=p.tablaMapeo;
 const codec=new FirmataSession(b=>writes.push(b),(a,v)=>e.forzarEntrada(a,v));codec.configure(p.tablaMapeo,'uno');
 assert.ok(writes.some(b=>b[0]===0xf4&&b[1]===14&&b[2]===11));
 assert.ok(writes.some(b=>b[0]===0xf4&&b[1]===15&&b[2]===1));
 assert.ok(writes.some(b=>b[0]===0xf4&&b[1]===16&&b[2]===1));
 codec.receive([0x91,0,0]);e.escribirValor(Palm.IO.colorPerfects[0],true);e.ejecutarCiclo(0);writes.length=0;codec.outputs(e.salidas);
 assert.equal(e.leerValor('%Q0.4'),true);assert.equal(e.leerValor('%Q0.5'),true);assert.ok(writes.some(b=>b[0]===0x91&&b[2]===1));assert.ok(writes.some(b=>b[0]===0x92&&b[1]===1));
 e.escribirValor(Palm.IO.colorPerfects[0],false);e.ejecutarCiclo(20);assert.equal(e.leerValor('%Q0.5'),true);
 codec.receive([0x91,64,0]);e.ejecutarCiclo(121);assert.equal(e.leerValor('%Q0.4'),false);assert.equal(e.leerValor('%Q0.5'),false);codec.stop();
});

test('suggested wiring preserves occupied game/custom pins and only fills missing game signals without mutating the project',()=>{
 const p=Owner.buildOwnerProject({players:2});for(const s of Object.values(p.tablaMapeo))s.pin=null;p.tablaMapeo['%I1.6']={nombre:'MI_SENSOR',pin:2,tipo:'DI',wiring:'pullup-low'};p.tablaMapeo['%Q0.4']={nombre:'MI_LED',pin:8,tipo:'DO'};p.tablaMapeo[Palm.IO.gloves[0]].pin=19;
 const before=JSON.stringify(p),proposal=Palm.proposeHardwareMapping(p,P);assert.equal(JSON.stringify(p),before);
 assert.equal(proposal.table['%I1.6'].pin,2);assert.equal(proposal.table['%Q0.4'].pin,8);assert.equal(proposal.table[Palm.IO.gloves[0]].pin,19);assert.deepEqual(proposal.unassigned,[]);
 P.validateMapping(proposal.table,'uno');assert.equal(Object.values(proposal.table).filter(s=>s.pin!=null).length,14);
 for(const a of [...Palm.IO.detectors,...Palm.IO.pistons,...Palm.IO.results])assert.equal(proposal.table[a].pin,null);
});

test('a full board leaves missing game pins unassigned rather than erasing existing learner wiring',()=>{
 const p=Owner.buildOwnerProject();for(const s of Object.values(p.tablaMapeo))s.pin=null;P.pinsFor('uno').forEach((pin,i)=>p.tablaMapeo[P.ioAddress('Q',48+i)]={nombre:'LIBRE_'+i,pin,tipo:'DO'});
 const before=JSON.stringify(p),{table,unassigned}=Palm.proposeHardwareMapping(p,P);
 assert.equal(JSON.stringify(p),before);assert.equal(unassigned.length,12);P.validateMapping(table,'uno');
 for(const a of Object.keys(p.tablaMapeo))assert.equal(table[a].pin,p.tablaMapeo[a].pin,a);
});
