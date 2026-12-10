/* Industrial Palm Beat: real graphical authoring, real Web Serial adapter + mocked electrical GPIO.
   No physical board is opened. Private solutions are never uploaded. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../../public/arcade-model.js'),Palm=require('../../public/palm-beat-model.js');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3000/';
const Builder=require('../../public/ladder-builder.js'),Project=require('../../public/project.js');
const outputPath=name=>'output/playwright/uno770-'+(process.env.CODEGO_VERIFY_LABEL||'local')+'-'+name;
const report={url,checks:[],errors:[]};const ok=s=>{report.checks.push(s);console.log('OK',s);};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});let p;try{
 const c=await b.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',hasTouch:true});await c.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba clasificador',equipo:'QA'});p=await c.newPage();p.on('pageerror',e=>report.errors.push(e.message));await p.clock.install({time:Date.now()});await p.goto(url);await p.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);await p.locator('#app-boot').waitFor({state:'hidden'});await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 const notes=[];for(let mask=1;mask<16;mask++)notes.push({beat:notes.length*2,lanes:[0,1,2,3].filter(i=>mask&(1<<i))});Palm.PAIRS.forEach(lanes=>notes.push({beat:notes.length*2,gesture:'pair',lanes}));
 const project=A.make('palmbeat');project.recreation.palmBeat=Palm.normalizeSettings({...project.recreation.palmBeat,players:2,inputMode:'keyboard',endless:false,levels:[{bpm:120,duration:24,lives:30,minScore:1,minAccuracy:100,windowMs:250,syncMs:120,notes}]});
 assert.equal(await p.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),project),true);await p.evaluate(()=>{PalmBeatUI.ensureConfig();PalmBeatUI.open();});await p.locator('#palm-workspace-view').selectOption('cabinet');await p.locator('[data-nav="program"]').first().click();
 for(let i=0;i<4;i++){await p.locator('#pb-rule-glove').selectOption(Palm.IO.gloves[i]);await p.locator('#pb-rule-detector').selectOption(Palm.IO.detectors[i]);await p.locator('#pb-rule-piston').selectOption(Palm.IO.pistons[i]);await p.locator('#pb-rule-add').click();}
 assert.equal(await p.evaluate(()=>project.rungs.flatMap(r=>r.elementos).length),12);assert.equal(await p.evaluate(()=>PalmBeat.evaluateProgram(project,LadderEngine).every(r=>r.passed)),true);ok('Four three-component circuits authored exclusively through color dropdowns');
 await p.screenshot({path:outputPath('usb-program.png')});await p.setViewportSize({width:390,height:844});assert.equal(await p.evaluate(()=>{const d=document.querySelector('#palm-beat');return d.scrollWidth<=d.clientWidth+1;}),true);await p.screenshot({path:outputPath('usb-program-mobile.png')});await p.setViewportSize({width:1366,height:900});
 await p.locator('[data-nav="connection"]:visible').first().click();await p.locator('#pb-map-uno').click();assert.match(await p.locator('#pb-status').textContent(),/D2–D5/);assert.equal(await p.evaluate(()=>Object.values(project.tablaMapeo).filter(s=>s.pin!=null).length),12);await p.screenshot({path:outputPath('usb-wiring.png')});ok('One-click Uno map assigns exactly D2–D5 inputs, D8–D11 LEDs and four vibration outputs');
 await p.evaluate(()=>{
  const mock=window.__pbUSB={writes:[],bits:{0:60},modes:{},mask:0,mode:'autonomous',memory:new Uint8Array(32256),address:0,flashWrites:0,readPages:0,opens:0};
  mock.input=mask=>{mock.mask=mask;mock.bits[0]=(~(mask<<2))&60;mock.controller.enqueue(new Uint8Array([0x90,mock.bits[0],0]));};
  const port={getInfo:()=>({usbVendorId:0x2341,usbProductId:0x0043}),async setSignals(){},async open(){mock.opens++;this.readable=new ReadableStream({start(controller){mock.controller=controller;}});this.writable=new WritableStream({write(raw){const b=[...raw],reply=bytes=>mock.controller.enqueue(new Uint8Array(bytes));mock.writes.push(b);
   if(mock.mode==='autonomous'){
    if(b[0]===0xf9){reply([...new TextEncoder().encode('LADDERLAB_PROGRAM:4aa8fb8e\n')]);return;}
    if(b.at(-1)!==0x20)return;let data=[];
    if(b[0]===0x75)data=[0x1e,0x95,0x0f];
    if(b[0]===0x55)mock.address=(b[1]+b[2]*256)*2;
    if(b[0]===0x64){mock.memory.set(b.slice(4,-1),mock.address);mock.flashWrites++;}
    if(b[0]===0x74){data=[...mock.memory.subarray(mock.address,mock.address+128)];mock.readPages++;}
    reply([0x14,...data,0x10]);if(b[0]===0x51)mock.mode='firmata';return;
   }
   if(b[0]===0xf9)reply([0xf9,2,5]);if(b[0]===0xf0&&b[1]===0x6b)reply([0xf0,0x6c,...Array.from({length:20},()=>[0,1,1,1,11,1,127]).flat(),0xf7]);if(b[0]===0xf4)mock.modes[b[1]]=b[2];if((b[0]&240)===0x90)mock.bits[b[0]&15]=b[1]|b[2]<<7;if(b[0]===0xf0&&b[1]===0x6d){const pin=b[2];reply([0xf0,0x6e,pin,mock.modes[pin]||0,(mock.bits[pin>>3]>>(pin&7))&1,0xf7]);}if(b[0]===0xd0&&b[1]===1)mock.input(mock.mask);}});},async close(){}};
  Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>port,getPorts:async()=>[port],addEventListener(){}}});
 });
 await p.locator('#pb-open-hardware').click();await p.locator('[name=transport][value=serial]').check();await p.locator('#start-connection').click();await p.waitForFunction(()=>document.querySelector('#hardware-remedy').textContent.includes('4aa8fb8e'));
 assert.equal(await p.evaluate(()=>connected),false);assert.equal(await p.locator('#hardware-status').getAttribute('data-state'),'pending');assert.equal(await p.evaluate(()=>__pbUSB.flashWrites),0);
 p.once('dialog',d=>d.dismiss());await p.locator('#prepare-uno-direct').click();await p.waitForFunction(()=>document.querySelector('#uno-preparation-status').textContent.includes('cancelada'));assert.equal(await p.evaluate(()=>__pbUSB.flashWrites),0);ok('Autonomous signature is explicitly offline; cancelling preparation writes no firmware');
 p.once('dialog',d=>d.accept());await p.locator('#prepare-uno-direct').click();await p.waitForFunction(()=>connected&&hardwareSynced&&document.querySelector('#hardware-status').textContent.includes('Placa lista'));
 const prepared=await p.evaluate(()=>({writes:__pbUSB.flashWrites,reads:__pbUSB.readPages,mode:PalmBeatUI.config.inputMode}));assert.ok(prepared.writes>0);assert.equal(prepared.writes,prepared.reads);assert.equal(prepared.mode,'mixed');report.prepared=prepared;
 await p.screenshot({path:outputPath('prepared.png')});await p.setViewportSize({width:390,height:844});await p.locator('#uno-preparation-status').scrollIntoViewIfNeeded();assert.equal(await p.evaluate(()=>{const d=document.querySelector('#hardware-dialog');return d.scrollHeight>d.clientHeight&&d.scrollTop>0;}),true);await p.screenshot({path:outputPath('prepared-mobile.png')});await p.setViewportSize({width:1366,height:900});ok('Confirmed direct Uno preparation verifies every page and reconnects the same port with live pins; keyboard defaults adopt USB');await p.locator('#hardware-dialog [data-close]').click();
 for(let mask=0;mask<16;mask++){await p.evaluate(mask=>__pbUSB.input(mask),mask);await p.waitForFunction(mask=>(__pbUSB.bits[1]||0)===mask,mask);}
 await p.evaluate(()=>__pbUSB.input(0));await p.waitForFunction(()=>__pbUSB.bits[1]===0);assert.equal(await p.evaluate(()=>running),false);ok('Idle LEDs follow all 16 physical input combinations through real Web Serial and Firmata');
 async function gpio(mask){await p.evaluate(mask=>__pbUSB.input(mask),mask);for(let i=0;i<100;i++){if(await p.evaluate(mask=>PalmBeat.IO.gloves.every((a,i)=>!!physicalInputs[a]===!!(mask&(1<<i))),mask))return;await new Promise(r=>setTimeout(r,5));}throw new Error('mock serial input was not delivered');}
 async function advance(ms){await p.clock.runFor(ms);await new Promise(r=>setTimeout(r,8));}
 await p.locator('[data-nav="home"]').first().click();await p.clock.pauseAt(await p.evaluate(()=>Date.now()+100));await p.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());
 await p.locator('#pb-play').click({force:true});await p.clock.runFor(40);for(let i=0;i<1000;i++){if(await p.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;await p.clock.runFor(10);await new Promise(r=>setTimeout(r,10));}assert.equal(await p.evaluate(()=>PalmBeatUI.game?.state),'countdown',await p.locator('#pb-status').textContent());await p.clock.runFor(60);
 await p.locator('#pb-pause').click({force:true});const frozen=await p.evaluate(()=>PalmBeatUI.game.time(performance.now()));
 for(const mask of [15,5,10,0]){await gpio(mask);await advance(60);assert.equal(await p.evaluate(()=>__pbUSB.bits[1]),mask);assert.equal(await p.evaluate(()=>PalmBeatUI.game.time(performance.now())),frozen);}ok('Paused game keeps all four physical LED indicators alive without moving the game clock');
 await p.locator('#pb-pause').click({force:true});await p.clock.runFor(60);
 const chart=await p.evaluate(()=>PalmBeatUI.game.notes.map(n=>({at:n.at,lanes:n.lanes,id:n.id})));
 for(const [i,note]of chart.entries()){
  const t=await p.evaluate(()=>PalmBeatUI.game.time(performance.now()));await p.clock.runFor(Math.max(0,note.at-40-t));await p.evaluate(()=>{__pbUSB.writes=[];});await gpio(note.lanes.reduce((m,i)=>m|(1<<i),0));await advance(140);await p.evaluate(async()=>{await writeQueue;});
  const motor=await p.evaluate(()=>__pbUSB.writes.reduce((m,b)=>{const bits=b[1]|b[2]<<7;return m|(b[0]===0x90?(bits>>6)&3:b[0]===0x91?(bits>>2)&12:0);},0));assert.equal(motor,note.lanes.reduce((m,i)=>m|(1<<i),0),'Every correct glove produced an actual vibration GPIO pulse');
  const state=await p.evaluate(id=>({note:PalmBeatUI.game.notes.find(n=>n.id===id),q:PalmBeat.IO.pistons.map(a=>engine.leerValor(a)),leds:__pbUSB.bits[1],gloves:PalmBeatUI.game.gloves,raw:window.physicalInputs,time:PalmBeatUI.game.time(performance.now())}),note.id);assert.equal(state.note.status,'hit',JSON.stringify(state));assert.equal(state.leds&15,note.lanes.reduce((m,i)=>m|(1<<i),0));
  if(i===6)await p.screenshot({path:outputPath('usb-classifying.png')});
  await gpio(0);await advance(240);await p.evaluate(async()=>{await writeQueue;});assert.equal(await p.evaluate(()=>((__pbUSB.bits[0]>>6)&3)|((__pbUSB.bits[1]>>2)&12)),0);
  if(i===6){
   const before=await p.evaluate(()=>({score:PalmBeatUI.game.stats.score,rungs:JSON.stringify(project.rungs)}));
   await p.evaluate(()=>{window.__drawOriginal=PalmBeatStage.draw;window.__oldCanvas=document.querySelector('#palm-beat canvas');PalmBeatStage.draw=()=>{throw new Error('Injected rendering failure');};});await advance(50);
   assert.equal(await p.evaluate(()=>PalmBeatUI.game.state),'paused');await p.locator('.pb-render-recovery').waitFor();
   await p.evaluate(()=>{PalmBeatStage.draw=__drawOriginal;window.__offscreen=OffscreenCanvas;window.OffscreenCanvas=function(){throw new Error('Bitmap fallback must avoid OffscreenCanvas');};});
   await p.locator('.pb-render-recovery button').click({force:true});await advance(80);assert.equal(await p.locator('.pb-render-recovery').count(),0);
   assert.deepEqual(await p.evaluate(()=>({score:PalmBeatUI.game.stats.score,rungs:JSON.stringify(project.rungs)})),before);assert.equal(await p.evaluate(()=>PalmBeatUI.game.state),'paused');
   await p.evaluate(()=>{window.OffscreenCanvas=__offscreen;__oldCanvas.dispatchEvent(new Event('contextlost',{cancelable:true}));});await advance(40);assert.equal(await p.locator('.pb-render-recovery').count(),0);
   await p.evaluate(()=>document.querySelector('#palm-beat canvas').dispatchEvent(new Event('contextlost',{cancelable:true})));await p.locator('.pb-render-recovery button').click({force:true});await advance(60);
   await p.screenshot({path:outputPath('recovered.png')});await p.locator('#pb-pause').click({force:true});await advance(50);ok('Canvas exception and context loss recover without reload, preserving score/program; stale canvas events are ignored');
  }

 }
 await p.clock.runFor(3000);const score=await p.evaluate(()=>({state:PalmBeatUI.game.state,stats:PalmBeatUI.game.stats}));assert.equal(score.state,'complete');assert.equal(score.stats.hits,21);assert.equal(score.stats.misses,0);assert.deepEqual(score.stats.sorted,[8,8,8,8,6,0]);report.usbScore=score;ok('All 15 objects and six pair gestures classify via mocked physical GPIO + actual student PLC, no misses');
 assert.equal(await p.evaluate(()=>Object.keys(__pbUSB.modes).filter(pin=>__pbUSB.modes[pin]===1).length),8);assert.deepEqual(report.errors,[]);
 const reloadProject=await p.evaluate(()=>structuredClone(project));reloadProject.recreation.palmBeat.inputMode='keyboard';reloadProject.recreation.palmBeat.players=1;reloadProject.recreation.palmBeat.levels[0].notes=[{beat:0,lanes:[0]},{beat:2,lanes:[1]},{beat:4,lanes:[0,1],gesture:'pair'}];assert.equal(await p.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),reloadProject),true);await p.evaluate(async()=>{PalmBeatUI.ensureConfig();await HardwareUX.connect({port:(await navigator.serial.getPorts())[0]});});assert.equal(await p.evaluate(()=>PalmBeatUI.config.inputMode),'mixed');ok('Reopening a keyboard-default Palm project and reconnecting enables physical controls again');
 
 await p.evaluate(()=>PalmBeatUI.open());await p.locator('#palm-workspace-view').selectOption('cabinet');await p.locator('#pb-play').click({force:true});
 for(let n=0;n<1000;n++){await advance(10);if(await p.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;}
 assert.equal(await p.evaluate(()=>PalmBeatUI.game?.state),'countdown',await p.locator('#pb-status').textContent());
 for(const note of await p.evaluate(()=>PalmBeatUI.game.notes.map(n=>({at:n.at,lanes:n.lanes})))){const t=await p.evaluate(()=>PalmBeatUI.game.time(performance.now()));await advance(Math.max(0,note.at-40-t));await gpio(note.lanes.reduce((m,i)=>m|1<<i,0));await advance(140);await gpio(0);await advance(240);}
 assert.equal(await p.evaluate(()=>PalmBeatUI.game.stats.hits),3);ok('One-player controls also register singles and a two-glove clap through physical inputs');
 const simple=Project.normalizeProject({board:'uno',plant:[],recreation:null,tablaMapeo:{'%I0.0':{nombre:'PULSADOR',pin:2,tipo:'DI',wiring:'pullup-low'},'%Q0.0':{nombre:'LED',pin:13,tipo:'DO'}},rungs:[Builder.compile({conditions:[{address:'%I0.0'}],type:'bobina',output:'%Q0.0'},'held-input')]});
 assert.equal(await p.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),simple),true);
 await p.evaluate(async()=>{await HardwareUX.connect({port:(await navigator.serial.getPorts())[0]});const select=document.querySelector('#input-source');select.value='physical';select.dispatchEvent(new Event('change'));});await gpio(1);
 for(let n=0;n<2;n++){await p.evaluate(()=>CodeGO.stopSimulation());assert.equal(await p.evaluate(()=>CodeGO.startSimulation()),true);await advance(60);assert.equal(await p.evaluate(()=>engine.leerValor('%I0.0')&&engine.leerValor('%Q0.0')),true);}
 await gpio(0);await advance(60);assert.equal(await p.evaluate(()=>engine.leerValor('%Q0.0')),false);ok('Ordinary Ladder restores a held physical input after stop/start, without receiving another GPIO edge');
 await p.evaluate(async()=>{const port=(await navigator.serial.getPorts())[0],previous=__pbUSB.controller;port.readable=new ReadableStream({start:controller=>__pbUSB.controller=controller});previous.error(new DOMException('Framing error','NetworkError'));});await advance(80);assert.equal(await p.evaluate(()=>connected&&hardwareSynced&&running),true);await gpio(1);await advance(60);assert.equal(await p.evaluate(()=>engine.leerValor('%Q0.0')),true);await gpio(0);await advance(60);ok('Recoverable UART read error renews the stream and keeps the same verified connection operational');

 await c.close();
 // Independent real AudioContext, without a fake clock. Exercise the worker and main-thread stall.
 const audioPage=await b.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});audioPage.on('pageerror',e=>report.errors.push(e.message));await audioPage.goto(url);await audioPage.waitForFunction(()=>window.PalmBeatMedia);
 report.audio=await audioPage.evaluate(async()=>{const audio=new PalmBeatMedia.Audio();await audio.unlock();const game=new PalmBeat.Game({...PalmBeat.DEFAULTS,players:2,runSeed:12});game.start(audio.clock()-3500);const voices=[],drum=audio.drum.bind(audio);audio.drum=(kind,at,...args)=>{voices.push({kind,at});return drum(kind,at,...args);};audio.follow(game);await new Promise(r=>setTimeout(r,70));const before=audio.context.currentTime,queued=voices.filter(v=>v.at>before+.65&&v.at<before+1.5).length;const end=performance.now()+700;while(performance.now()<end){}const after=audio.context.currentTime;await new Promise(r=>setTimeout(r,80));const result={state:audio.context.state,buffers:audio.kit.size,worker:!!audio.worker,queuedAcrossStall:queued,audioAdvancedMs:(after-before)*1000,voices:voices.length};audio.pause();result.musicAfterPause=audio.musicNodes.size;await audio.destroy();return result;});assert.equal(report.audio.buffers,9);assert.equal(report.audio.worker,true);assert.ok(report.audio.queuedAcrossStall>0);assert.ok(report.audio.audioAdvancedMs>600);assert.equal(report.audio.musicAfterPause,0);ok('Real AudioContext + Worker retains pre-scheduled voices over 700 ms main-thread stall');
 assert.deepEqual(report.errors,[]);fs.writeFileSync(outputPath('usb-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 }catch(e){if(p&&!p.isClosed())await p.screenshot({path:outputPath('usb-failure.png')}).catch(()=>{});throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
