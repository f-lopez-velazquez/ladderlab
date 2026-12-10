/* Real game scans drive the same contacts, plant devices and E/S monitor. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const Owner=require('../palm-beat-owner.cjs'),Palm=require('../../public/palm-beat-model.js'),Builder=require('../../public/ladder-builder.js');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3000/';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true}),report={url,modes:[],errors:[]};let page;
 try{for(const players of [1,2]){
  page=await browser.newPage({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba Integración',equipo:'QA'});
  await page.clock.install({time:Date.now()});
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);
  await page.locator('#app-boot').waitFor({state:'hidden'});await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const project=Owner.buildOwnerProject({players}),lanes=players===1?[[0],[1],[0,1],[0,1]]:[[0],[1],[2],[3],[0,1],[0,1],[0,1,2,3]];
  const notes=lanes.map((ls,i)=>({beat:i*2,lanes:ls,...(i===lanes.length-2?{gesture:'pair'}:{})}));
  project.recreation.palmBeat=Palm.normalizeSettings({...project.recreation.palmBeat,endless:false,levels:[{bpm:120,duration:9,lives:2,perfectTarget:1,windowMs:250,syncMs:120,notes}]});
  project.rungs.push(Builder.compile({conditions:[{address:Palm.IO.hit}],type:'temporizador_tp',output:'T0',time:500},'hit-timer'),Builder.compile({conditions:[{address:'T0'}],type:'bobina',output:Palm.IO.vibrators[0]},'hit-motor'),Builder.compile({conditions:[{address:Palm.IO.leds[0]}],type:'bobina',output:'%M4.0'},'read-led'),Builder.compile({conditions:[{address:Palm.IO.detectors[0],not:true}],type:'bobina',output:'%M4.1'},'read-nc'));
  // Reopen an old plant to exercise migration, including its former piston lamps.
  project.plant=project.plant.filter(o=>!Palm.IO.detectors.includes(o.address)&&!Palm.IO.leds.includes(o.address)&&!Palm.IO.results.includes(o.address));
  project.plant.filter(o=>Palm.IO.pistons.includes(o.address)).forEach(o=>o.type='lamp');
  assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),project),true);await page.evaluate(()=>PalmBeatUI.ensureConfig());
  if(await page.locator('[data-dismiss-diagnostics]').isVisible())await page.locator('[data-dismiss-diagnostics]').click();
  await page.locator('#palm-workspace-view').selectOption('plant');await page.locator('#plant-fit').click({force:true});
  await page.screenshot({path:`output/playwright/palm763-${players}p-plant.png`});
  await page.locator('#palm-workspace-view').selectOption('triple');await page.locator('#palm-io-scope').selectOption('all');
  assert.equal(await page.locator('[data-kind="color_sensor"]').count(),4);assert.equal(await page.locator('[data-kind="cylinder"]').count(),4);
  await page.evaluate(()=>{const draw=PalmBeatStage.draw;PalmBeatStage.draw=(ctx,args)=>{window.__signalFrame={detectors:args.detectorIndicators,pistons:args.pistons,positions:args.pistonPositions};return draw(ctx,args);};});
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+100));
  await page.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());
  await page.locator('#pb-play').click({force:true});
  for(let n=0;n<1000;n++){await page.clock.runFor(10);if(await page.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;await new Promise(r=>setTimeout(r,3));}
  assert.equal(await page.evaluate(()=>PalmBeatUI.game?.state),'countdown');
  const chart=await page.evaluate(()=>PalmBeatUI.game.notes.map(n=>({at:n.at,lanes:n.lanes})));
  const to=async t=>{const current=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));await page.clock.runFor(Math.max(0,t-current));};
  await page.evaluate(()=>{window.__palmPulses=[];window.__snapshot=()=>{
   const cells=[...document.querySelectorAll('[data-element]')],objects=[...document.querySelectorAll('[data-object]')];
   const cell=(a,type='contacto_no')=>{const el=project.rungs.flatMap(r=>[...r.elementos,...r.ramaParalela]).find(e=>e.direccion===a&&e.tipo===type),node=cells.find(c=>c.dataset.element===el?.id);return node?{closed:node.dataset.contactClosed,flow:node.classList.contains('activo'),badge:node.querySelector('.logic-state')?.textContent,bridge:getComputedStyle(node.querySelector('.contact-bridge')||node).display}:null;};
   const object=a=>{const o=project.plant.find(o=>o.address===a),node=objects.find(e=>e.dataset.object===o?.id);return node?{on:node.classList.contains('is-active'),pressed:node.classList.contains('is-pressed'),detected:node.classList.contains('is-detecting'),position:Number(node.style.getPropertyValue('--travel-position'))}:null;};
   const addresses=[...PalmBeat.IO.gloves,...PalmBeat.IO.detectors,...PalmBeat.IO.pistons,...PalmBeat.IO.leds,...PalmBeat.IO.vibrators,...PalmBeat.IO.results];
   return {signals:Object.fromEntries(addresses.map(a=>[a,{bit:engine.leerValor(a),effective:PalmBeatUI.outputValue(a),cell:cell(a),plant:object(a),monitor:document.querySelector(`[data-io-bit="${a}"]`)?.textContent}])),nc:cell(PalmBeat.IO.detectors[0],'contacto_nc'),frame:window.__signalFrame,win:engine.leerValor(PalmBeat.IO.win),state:PalmBeatUI.game.state,stats:PalmBeatUI.game.stats,ledMemory:engine.leerValor('%M4.0')};
  };const paint=window.updateLive;window.updateLive=()=>{paint();if(PalmBeat.IO.pistons.some(a=>engine.leerValor(a)))window.__palmPulses.push(structuredClone(window.__snapshot()));};});
  const state=()=>page.evaluate(()=>window.__snapshot());
  for(const [index,note]of chart.entries()){
   await to(note.at-150);await page.clock.runFor(20);let s=await state();
   for(let lane=0;lane<players*2;lane++){
    const detector=s.signals[Palm.IO.detectors[lane]],on=note.lanes.includes(lane);
    assert.equal(detector.bit,on);assert.equal(detector.cell.closed,String(on));assert.equal(detector.cell.flow,false,'No upstream glove means no power flow');
    assert.equal(detector.cell.badge,on?'CERRADO':'ABIERTO');assert.equal(detector.plant.detected,on);assert.equal(detector.monitor,String(Number(on)));
   }
   assert.equal(s.nc.closed,String(!note.lanes.includes(0)));
   assert.deepEqual(s.frame.detectors.slice(0,players*2),Array.from({length:players*2},(_,i)=>note.lanes.includes(i)),'Game scanner uses the same PLC input image');
   if(index===0)await page.screenshot({path:`output/playwright/palm763-${players}p-detector-closed.png`});
   await to(note.at-40);await page.locator('#pb-pause').focus();for(const lane of note.lanes)await page.keyboard.down(['a','s','k','l'][lane]);
   await page.clock.runFor(100);
   s=await page.evaluate(({hit,lanes})=>window.__palmPulses.find(s=>s.stats.hits===hit&&lanes.every(i=>s.signals[PalmBeat.IO.pistons[i]].bit)),{hit:index+1,lanes:note.lanes});
   assert.ok(s,JSON.stringify({index,diagnostic:await page.evaluate(()=>({state:PalmBeatUI.game.state,time:PalmBeatUI.game.time(performance.now()),error:PalmBeatUI.game.lastError,hits:PalmBeatUI.game.stats.hits,pulses:window.__palmPulses.map(s=>({hits:s.stats.hits,pistons:PalmBeat.IO.pistons.map(a=>s.signals[a].bit)})),diagnostics:document.querySelector('#diagnostics-list')?.textContent}))}));
   for(const lane of note.lanes){
    const glove=s.signals[Palm.IO.gloves[lane]],piston=s.signals[Palm.IO.pistons[lane]],led=s.signals[Palm.IO.leds[lane]];
    assert.equal(glove.cell.closed,'true');assert.equal(glove.plant.pressed,true);assert.equal(piston.bit,true);assert.equal(piston.plant.on,true);assert.equal(piston.plant.position,1);
    assert.equal(led.bit,true);assert.equal(led.plant.on,true);assert.equal(led.monitor,'1');
   }
   assert.equal(s.win,true);assert.equal(s.signals[Palm.IO.win].plant.on,true);
   assert.equal(s.signals[Palm.IO.hit].plant.on,true);assert.equal(s.stats.hits,index+1);
   assert.equal(s.ledMemory,note.lanes.includes(0),'Automatic LED image is readable by the actual student PLC');
   for(const lane of note.lanes)await page.keyboard.up(['a','s','k','l'][lane]);
   await page.clock.runFor(100);s=await state();
   assert.equal(s.ledMemory,false);
   assert.equal(s.signals[Palm.IO.vibrators[0]].plant.on,true,'Student TP controls the motor');
   await page.clock.runFor(500);s=await state();assert.equal(s.signals[Palm.IO.vibrators[0]].plant.on,false);
   assert.equal(s.signals[Palm.IO.pistons[note.lanes[0]]].plant.position,0);
  }
  // Error and defeat use the same real result outputs as the monitor and plant lamps.
  for(let n=0;n<2;n++){await page.locator('#pb-pause').focus();await page.keyboard.down('s');await page.clock.runFor(60);await page.keyboard.up('s');let s=await state();assert.equal(s.signals[Palm.IO.error].plant.on,true,JSON.stringify({players,n,s}));await page.clock.runFor(220);}
  const final=await state();assert.equal(final.state,'gameover');assert.equal(final.signals[Palm.IO.lose].plant.on,true);assert.equal(final.win,true);
  assert.equal(await page.evaluate(()=>PalmBeatUI.presentation),'triple');
  await page.screenshot({path:`output/playwright/palm763-${players}p-results.png`});
  if(players===2)for(const width of [390,768,1366]){await page.setViewportSize({width,height:width===390?844:1000});await page.clock.runFor(40);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await page.screenshot({path:`output/playwright/palm763-signals-${width}.png`});}
  report.modes.push({players,hits:final.stats.hits,detectorsWithoutGlove:true,pistonPulseVisible:true,automaticLedReadable:true,studentMotorTimer:true,results:true});await page.close();page=null;
 }
 assert.deepEqual(report.errors,[]);console.log(JSON.stringify(report));fs.writeFileSync('output/playwright/palm763-signals-verification.json',JSON.stringify(report,null,2));
 }catch(error){if(page)await page.screenshot({path:'output/playwright/palm763-signals-failure.png'}).catch(()=>{});throw error;}
 finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
