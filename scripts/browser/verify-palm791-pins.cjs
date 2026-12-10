/* Actual E/S editor, graphical Ladder authoring and Web Serial adapter. Electrical GPIO is simulated. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const Owner=require('../palm-beat-owner.cjs'),Palm=require('../../public/palm-beat-model'),P=require('../../public/project');
const boards=(process.env.CODEGO_TEST_BOARDS||'uno').split(',');
const mixedPolarity=process.env.CODEGO_TEST_POLARITY==='mixed';
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3000/',label=process.env.CODEGO_VERIFY_LABEL||'local';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});
 const report={url,players:[],errors:[]};let page;
 try{for(const board of boards)for(const players of [1,2]){
  const [inputPin,errorPin,sensorPin]=P.BOARDS[board].analogPins,caseLabel=board==='uno'?label:label+'-'+board;
  page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});
  page.on('pageerror',e=>report.errors.push(e.message));await page.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba E/S propias',equipo:'QA'});
  await page.goto(url);await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const project=Owner.buildOwnerProject({players,hardware:true});project.board=board;
  if(players===1)for(const a of [...Palm.IO.gloves.slice(2),...Palm.IO.leds,...Palm.IO.vibrators])project.tablaMapeo[a].pin=null;
  project.recreation.palmBeat=Palm.normalizeSettings({...project.recreation.palmBeat,goalMode:'infinite',inputMode:'usb',endless:false,levels:[{bpm:120,lives:20,windowMs:220,notes:[{beat:3,lanes:[0]},{beat:6,lanes:[1]}]}]});
  assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),project),true);
  await page.evaluate(()=>{PalmBeatUI.ensureConfig();PalmBeatUI.open('home','ladder-game');});
  if(await page.locator('[data-dismiss-diagnostics]').isVisible())await page.locator('[data-dismiss-diagnostics]').click();
  await page.locator('#palm-io-edit').click();
  await page.locator('#board-select').selectOption(board);assert.equal(await page.locator('#board-select').inputValue(),board);
  const row=a=>page.locator('#mapping-body tr').filter({has:page.locator(`input[data-field="address"][value="${a}"]`)});
  async function create(type,name,pin){
   await page.locator('#new-variable-type').selectOption(type);await page.locator('#add-variable').click();
   const r=page.locator('#mapping-body tr').last(),a=await r.locator('[data-field="address"]').inputValue();
   await r.locator('[data-field="name"]').fill(name);await r.locator('[data-field="name"]').blur();
   if(pin!=null){assert.equal(await r.locator('[data-field="pin"]').isEnabled(),true);await r.locator('[data-field="pin"]').selectOption(String(pin));}
   else assert.equal(await r.locator('[data-field="pin"]').isDisabled(),true);
   return a;
  }
  assert.equal(await create('I','SENSOR_EXTRA',inputPin),'%I1.6');
  assert.equal(await create('Q','PILOTO_ERROR',errorPin),'%Q0.4');
  assert.equal(await create('Q','AVISO_SENSOR',sensorPin),'%Q0.5');
  await create('M','MEMORIA_PROPIA');
  assert.match(await row('%I1.6').textContent(),/Entrada Arduino/);assert.match(await row('%Q0.4').textContent(),/Salida Arduino/);
  assert.equal(await row('%Q0.4').locator('option[value="2"]').isDisabled(),true);
  assert.match(await row('%Q0.4').locator('option[value="2"]').textContent(),/ocupado por/);
  assert.equal(await row('%I0.4').locator('[data-field="pin"]').isDisabled(),true);
  assert.equal(await row('%Q3.3').locator('[data-field="pin"]').isDisabled(),true);
  assert.equal(await row('%I1.6').locator('[data-field="wiring"]').isEnabled(),true);
  if(mixedPolarity){
   for(const a of [Palm.IO.gloves[0],...(players===2?[Palm.IO.gloves[2]]:[]),'%I1.6']){
    await row(a).locator('[data-field="wiring"]').selectOption('external-high');
    assert.match(await row(a).locator('.input-wiring-hint').textContent(),/10 kΩ.*GND/);
    assert.match(await row(a).locator('.input-wiring-hint').textContent(),new RegExp(P.BOARDS[board].voltage+' V'));
   }
   assert.match(await row(Palm.IO.gloves[1]).locator('.input-wiring-hint').textContent(),/Pull-up interno/);
  }
  assert.equal(await page.locator(`#board-preview [data-pin="${inputPin}"]`).evaluate(e=>e.classList.contains('used')),true);
  await page.setViewportSize({width:390,height:844});await page.locator('#mapping-search').fill('PILOTO_ERROR');
  assert.equal(await page.locator('#mapping-dialog').evaluate(e=>e.getBoundingClientRect().width<=innerWidth),true);
  await row('%Q0.4').locator('[data-field="pin"]').scrollIntoViewIfNeeded();
  const alternate=await page.evaluate(()=>LadderProject.availablePins(readMapping(),mappingBoard,'%Q0.4').at(-1));
  await row('%Q0.4').locator('[data-field="pin"]').selectOption(String(alternate));await row('%Q0.4').locator('[data-field="pin"]').selectOption(String(errorPin));
  await page.screenshot({path:`output/playwright/palm791-${caseLabel}-${players}p-pins-mobile.png`});
  await page.setViewportSize({width:1366,height:900});await row('%Q0.4').locator('[data-field="pin"]').scrollIntoViewIfNeeded();await page.locator('#mapping-dialog .board-layout').evaluate(e=>e.scrollTop=0);
  await page.screenshot({path:`output/playwright/palm791-${caseLabel}-${players}p-pins-desktop.png`});await page.locator('#mapping-search').fill('');
  if(mixedPolarity){
   await page.locator('#mapping-search').fill('PULSADOR_AMARILLO');
   await row('%I0.0').locator('[data-field="wiring"]').scrollIntoViewIfNeeded();
   await page.screenshot({path:`output/playwright/polarity7101-${caseLabel}-${players}p-desktop.png`});
   await page.setViewportSize({width:390,height:844});
   await row('%I0.0').locator('[data-field="wiring"]').scrollIntoViewIfNeeded();
   await page.screenshot({path:`output/playwright/polarity7101-${caseLabel}-${players}p-mobile.png`});
   await page.setViewportSize({width:1366,height:900});
   await page.locator('#mapping-search').fill('');
  }
  await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});
  for(const spec of [{input:'%I1.6',type:'bobina',output:'%Q0.5'},{input:Palm.IO.error,type:'temporizador_tp',output:'T0'},{input:'T0',type:'bobina',output:'%Q0.4'}]){
   await page.locator('#open-visual-builder').click();await page.locator('#ladder-builder [data-cond="0"]').selectOption(spec.input);
   await page.locator('#vb-type').selectOption(spec.type);await page.locator('#vb-output').selectOption(spec.output);
   if(spec.type==='temporizador_tp')await page.locator('#vb-time').fill('500');
   await page.locator('#ladder-builder [type="submit"]').click();await page.locator('#ladder-builder').waitFor({state:'hidden'});
  }
  assert.equal(await page.evaluate(()=>PalmBeat.evaluateProgram(project,LadderEngine).every(c=>c.passed)),true);
  await page.locator('#palm-workspace-view').selectOption('cabinet');await page.locator('[data-nav="connection"]:visible').first().click();
  const pins=()=>page.evaluate(()=>Object.fromEntries(Object.entries(project.tablaMapeo).map(([a,s])=>[a,s.pin])));
  if(players===2)await page.screenshot({path:`output/playwright/palm7100-${caseLabel}-connection.png`});
  const before=await pins();await page.locator('#pb-map-uno').click();await page.locator('#mapping-dialog').waitFor({state:'visible'});
  assert.deepEqual(await pins(),before);assert.equal(await row('%I1.6').locator('[data-field="pin"]').inputValue(),String(inputPin));
  assert.equal(await row('%Q0.4').locator('[data-field="pin"]').inputValue(),String(errorPin));
  await page.locator('#mapping-cancel').click();assert.deepEqual(await pins(),before);
  await page.evaluate(()=>{
   const mock=window.__pinsUSB={writes:[],bits:{},inputs:{},modes:{},activeLow:{},opens:0};
   for(const [a,s]of Object.entries(project.tablaMapeo))if(a.startsWith('%I')&&s.pin!=null){mock.activeLow[s.pin]=s.wiring==='pullup-low'||s.wiring==='external-low';if(mock.activeLow[s.pin])mock.inputs[s.pin>>3]=(mock.inputs[s.pin>>3]||0)|(1<<(s.pin&7));}
   const allowed=LadderProject.pinsFor(project.board),capabilities=Array.from({length:Math.max(...allowed)+1},(_,pin)=>allowed.includes(pin)?[0,1,1,1,11,1,127]:[127]).flat();
   mock.input=(pin,on)=>{const port=pin>>3,bit=1<<(pin&7);const high=on!==mock.activeLow[pin];mock.inputs[port]=high?(mock.inputs[port]||0)|bit:(mock.inputs[port]||0)&~bit;mock.controller.enqueue(Uint8Array.of(0x90|port,mock.inputs[port]&127,(mock.inputs[port]>>7)&127));};
   const port={getInfo:()=>({usbVendorId:0x2341,usbProductId:0x0043}),async open(){mock.opens++;this.readable=new ReadableStream({start(c){mock.controller=c;}});this.writable=new WritableStream({write(raw){
    const b=[...raw],reply=bytes=>mock.controller.enqueue(Uint8Array.from(bytes));mock.writes.push(b);
    if(b[0]===0xf9)reply([0xf9,2,5]);
    if(b[0]===0xf0&&b[1]===0x6b)reply([0xf0,0x6c,...capabilities,0xf7]);
    if(b[0]===0xf4)mock.modes[b[1]]=b[2];
    if((b[0]&240)===0x90)mock.bits[b[0]&15]=b[1]|b[2]<<7;
    if(b[0]===0xf0&&b[1]===0x6d){const pin=b[2],port=pin>>3,mode=mock.modes[pin]||0;reply([0xf0,0x6e,pin,mode,((mode===1?mock.bits:mock.inputs)[port]||0)>>(pin&7)&1,0xf7]);}
    if((b[0]&240)===0xd0&&b[1]===1){const n=b[0]&15;reply([0x90|n,(mock.inputs[n]||0)&127,((mock.inputs[n]||0)>>7)&127]);}
   }});},async close(){}};
   Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>port,getPorts:async()=>[port],addEventListener(){}}});
  });
  await page.locator('#pb-open-hardware').click();assert.equal(await page.locator('#hardware-profile-name').textContent(),P.BOARDS[board].name);assert.match(await page.locator('#hardware-profile-detail').textContent(),/USB/);await page.locator('[name="transport"][value="serial"]').check();await page.locator('#start-connection').click();
  await page.waitForFunction(()=>connected&&hardwareSynced&&document.querySelector('#hardware-status').textContent.includes('Placa lista'));
  if(mixedPolarity){
   await page.locator('#io-diagnostics').evaluate(e=>e.open=true);
   await page.evaluate(()=>__pinsUSB.input(2,true));await page.waitForTimeout(300);
   const live=page.locator('#io-live tr').filter({hasText:'PULSADOR_AMARILLO'});
   assert.match(await live.textContent(),/HIGH/);assert.equal(await live.locator('.io-value').textContent(),'1');
   assert.equal(await page.evaluate(()=>running),false);
   await page.evaluate(()=>__pinsUSB.input(2,false));await page.waitForTimeout(300);
   assert.match(await live.textContent(),/LOW/);assert.equal(await live.locator('.io-value').textContent(),'0');
  }
  await page.locator('#hardware-dialog [data-close]').click();
  assert.equal(await page.evaluate(pin=>__pinsUSB.modes[pin],inputPin),mixedPolarity?0:11);
  if(mixedPolarity){assert.equal(await page.evaluate(()=>__pinsUSB.modes[2]),0);assert.equal(await page.evaluate(()=>__pinsUSB.modes[3]),11);}assert.equal(await page.evaluate(pin=>__pinsUSB.modes[pin],errorPin),1);
  await page.locator('[data-nav="home"]:visible').first().click();await page.clock.install({time:Date.now()});await page.clock.pauseAt(Date.now()+100);
  await page.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());await page.locator('#pb-play').click({force:true});
  for(let i=0;i<1000;i++){await page.clock.runFor(10);if(await page.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;await new Promise(r=>setTimeout(r,4));}
  assert.equal(await page.evaluate(()=>PalmBeatUI.game?.state),'countdown',await page.locator('#pb-status').textContent());
  async function advance(ms){await page.clock.runFor(ms);await new Promise(r=>setTimeout(r,10));}
  const time=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));await advance(Math.max(0,50-time));
  await page.evaluate(pin=>__pinsUSB.input(pin,true),inputPin);await new Promise(r=>setTimeout(r,30));await advance(50);
  assert.equal(await page.evaluate(()=>engine.leerValor('%I1.6')),true);assert.equal(await page.evaluate(()=>engine.leerValor('%Q0.5')),true);
  assert.equal(await page.evaluate(pin=>!!(__pinsUSB.bits[pin>>3]&(1<<(pin&7))),sensorPin),true);
  await page.evaluate(pin=>__pinsUSB.input(pin,false),inputPin);await new Promise(r=>setTimeout(r,30));await advance(50);
  assert.equal(await page.evaluate(()=>engine.leerValor('%Q0.5')),false);
  await page.evaluate(()=>__pinsUSB.input(2,true));await new Promise(r=>setTimeout(r,30));await advance(70);
  assert.equal(await page.evaluate(()=>PalmBeatUI.game.stats.misses),1);assert.equal(await page.evaluate(()=>engine.leerValor('%Q0.4')),true);
  assert.equal(await page.evaluate(pin=>!!(__pinsUSB.bits[pin>>3]&(1<<(pin&7))),errorPin),true);
  await page.evaluate(()=>__pinsUSB.input(2,false));await new Promise(r=>setTimeout(r,30));await advance(600);
  assert.equal(await page.evaluate(()=>engine.leerValor('%Q0.4')),false);assert.equal(await page.evaluate(pin=>!!(__pinsUSB.bits[pin>>3]&(1<<(pin&7))),errorPin),false);
  const note=await page.evaluate(()=>PalmBeatUI.game.notes.find(n=>n.status==='pending'&&n.at>PalmBeatUI.game.time(performance.now())+100));
  const t=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));await advance(Math.max(0,note.at-40-t));
  for(const lane of note.lanes)await page.evaluate(lane=>__pinsUSB.input(lane+2,true),lane);
  await new Promise(r=>setTimeout(r,30));await advance(70);assert.equal(await page.evaluate(()=>PalmBeatUI.game.stats.hits),1);
  for(const lane of note.lanes)await page.evaluate(lane=>__pinsUSB.input(lane+2,false),lane);
  await page.screenshot({path:`output/playwright/palm791-${caseLabel}-${players}p-gpio.png`});
  await page.clock.resume();await page.evaluate(()=>{CodeGO.stopSimulation();PalmBeatUI.open('connection','cabinet');});
  await page.locator('#pb-map-uno').click();
  if(mixedPolarity){
   assert.equal(await row('%I0.0').locator('[data-field="wiring"]').inputValue(),'external-high');
   await row('%I0.0').locator('[data-field="wiring"]').selectOption('pullup-low');
   // The test bench is rewired too; raw HIGH now means released on this one pin.
   await page.evaluate(()=>{__pinsUSB.activeLow[2]=true;__pinsUSB.input(2,false);});
  }
  await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});
  for(const [a,pin]of Object.entries(before).filter(([,pin])=>pin!=null))assert.equal((await pins())[a],pin);
  assert.equal(await page.evaluate(()=>connected&&hardwareSynced),true);assert.equal(await page.evaluate(()=>__pinsUSB.opens),1);
  if(mixedPolarity){
   assert.equal(await page.evaluate(()=>__pinsUSB.modes[2]),11);
   await page.evaluate(()=>__pinsUSB.input(2,true));await page.waitForFunction(()=>physicalInputs['%I0.0']===true);
   await page.evaluate(()=>__pinsUSB.input(2,false));await page.waitForFunction(()=>physicalInputs['%I0.0']===false);
   assert.equal(await page.evaluate(()=>project.tablaMapeo['%I1.6'].wiring),'external-high');
   assert.equal(await page.evaluate(()=>project.tablaMapeo['%I0.1'].wiring),'pullup-low');
  }
  report.players.push({board,players,createAndMap:true,occupiedProtected:true,proposalCancelPreserved:true,proposalAppliedPreserved:true,liveRemapSamePort:true,graphicalAuthoring:true,customInputGPIO:true,gameErrorToTimerGPIO:true,physicalGloveHit:true,mixedPolarity,optionalFeedback:players===1});
  await page.evaluate(()=>disconnectHardware());
  await page.close();page=null;
 }
 assert.deepEqual(report.errors,[]);console.log(JSON.stringify(report));fs.writeFileSync(`output/playwright/palm791-${label}-pins.json`,JSON.stringify(report,null,2));
 }catch(e){await page?.screenshot({path:`output/playwright/palm791-${label}-failure.png`}).catch(()=>{});throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
