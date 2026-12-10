/* Optional separate applause: real UI, production Game/Ladder/Firmata; simulated
   electrical inputs only. Never selects or programs a physical board. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const Owner=require('../palm-beat-owner.cjs'),Palm=require('../../public/palm-beat-model'),P=require('../../public/project');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3118/',label=process.env.CODEGO_VERIFY_LABEL||'local';
const artifact=n=>`output/playwright/palm7130-${label}-${n}`;
function project(players=1){const p=Owner.buildOwnerProject({players,hardware:true});p.recreation.palmBeat=Palm.normalizeSettings({...p.recreation.palmBeat,players,goalMode:'perfect',finishOnGoal:false,endless:false,inputMode:'keyboard',levels:[{...Palm.DEFAULT_LEVELS[0],bpm:120,duration:22,lives:50,perfectTarget:999,windowMs:240,notes:[{beat:1,lanes:[0,1]},{beat:4,gesture:'pair',lanes:[0,1]},{beat:7,lanes:[0,1]},{beat:10,gesture:'pair',lanes:[0,1]},{beat:13,gesture:'pair',lanes:players===1?[0,1]:[2,3]}]}]});return p;}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true}),report={url,checks:[],errors:[]};let page;const ok=s=>{report.checks.push(s);console.log('OK',s);};
try{page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});page.on('pageerror',e=>report.errors.push(e.message));await page.addInitScript(()=>window.__codegoAutomation={nombre:'Aplausos QA',equipo:'Prueba'});await page.goto(url);await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});
 const load=async p=>{assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),p),true);await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());PalmBeatUI.ensureConfig();PalmBeatUI.open('home','cabinet');});};
 const teacher=async()=>{await page.locator('#palm-beat [data-settings]').first().click();if(!await page.locator('.pb-clap-setting').evaluate(e=>e.open))await page.locator('.pb-clap-setting summary').click();};
 await load(project(1));const original=await page.evaluate(()=>({rungs:JSON.stringify(project.rungs),pins:Object.fromEntries(Object.entries(project.tablaMapeo).map(([a,s])=>[a,s.pin]))}));
 await teacher();assert.equal(await page.locator('[data-cfg=pairControl]').inputValue(),'buttons');await page.locator('[data-cfg=pairControl]').selectOption('dedicated');assert.match(await page.locator('#pb-clap-help').textContent(),/adicional/);
 await page.locator('#pb-save').click();assert.equal(await page.evaluate(()=>project.recreation.palmBeat.pairControl),'dedicated');assert.equal(await page.evaluate(()=>JSON.stringify(project.rungs)),original.rungs);
 assert.equal(await page.evaluate(()=>project.plant.filter(o=>PalmBeat.IO.pairs.includes(o.address)).length),1);const saved=await page.evaluate(()=>JSON.parse(JSON.stringify(project)));for(const [a,pin]of Object.entries(original.pins))assert.equal(saved.tablaMapeo[a].pin,pin);
 await page.locator('[data-cfg=pairControl]').scrollIntoViewIfNeeded();await page.screenshot({path:artifact('settings-desktop.png')});for(const width of [320,390,768,1366]){await page.setViewportSize({width,height:900});assert.equal(await page.locator('#palm-beat').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);if(width===390){await page.locator('[data-cfg=pairControl]').scrollIntoViewIfNeeded();await page.screenshot({path:artifact('settings-mobile.png')});}}
 await load(saved);assert.equal(await page.evaluate(()=>PalmBeatUI.config.pairControl),'dedicated');ok('Default stays unchanged; explicit setting saves/reopens with existing circuits and GPIO preserved, one added plant control, readable at 320–1366 px');
 const play=async(p,{separate=false,usb=false}={})=>{
  await load(p);await page.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());
  if(usb){await page.evaluate(()=>{
    const b=window.__clapUSB={modes:{},levels:{0:60},outputs:{},opens:0};
    b.reply=a=>b.controller.enqueue(Uint8Array.from(a));b.raw=(pin,high)=>{const port=pin>>3,bit=1<<(pin&7);b.levels[port]=high?(b.levels[port]||0)|bit:(b.levels[port]||0)&~bit;b.reply([0x90|port,b.levels[port]&127,b.levels[port]>>7]);};
    const port={getInfo:()=>({usbVendorId:0x2341,usbProductId:0x43}),async open(){b.opens++;this.readable=new ReadableStream({start:c=>b.controller=c});this.writable=new WritableStream({write(raw){const a=[...raw];if(a[0]===249)b.reply([249,2,5]);if(a[0]===240&&a[1]===107)b.reply([240,108,...Array.from({length:20},(_,i)=>i>=2?[0,1,1,1,11,1,127]:[127]).flat(),247]);if(a[0]===244){b.modes[a[1]]=a[2];if(a[2]===11)b.levels[a[1]>>3]=(b.levels[a[1]>>3]||0)|(1<<(a[1]&7));}if((a[0]&240)===144)b.outputs[a[0]&15]=a[1]|a[2]<<7;if(a[0]===240&&a[1]===109){const pin=a[2],m=b.modes[pin]||0;b.reply([240,110,pin,m,((m===1?b.outputs:b.levels)[pin>>3]||0)>>(pin&7)&1,0,247]);}if((a[0]&240)===208&&a[1]===1){const p=a[0]&15;b.reply([144|p,(b.levels[p]||0)&127,(b.levels[p]||0)>>7]);}}});},async close(){this.readable=null;}};
    Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>port,getPorts:async()=>[port],addEventListener(){},removeEventListener(){}}});
   });await page.locator('#connect-board').click();await page.locator('[name=transport][value=serial]').check();await page.waitForFunction(()=>transport==='serial');await page.locator('#start-connection').click();await page.waitForFunction(()=>connected&&hardwareSynced);await page.locator('#hardware-dialog [data-close]').click();
   // Hardware verification chooses mixed mode; explicitly use physical-only USB.
   await page.locator('#palm-beat [data-settings]').first().click();await page.locator('#palm-beat details > summary').filter({hasText:'Identidad y pantalla de inicio'}).click();await page.locator('[data-cfg=inputMode]').selectOption('usb');await page.locator('#pb-save').click();await page.locator('#palm-beat [data-nav=home]').first().click();
  }
  if(usb){const pin=await page.evaluate(()=>{const s=project.tablaMapeo['%I2.0'],pin=s.pin;s.pin=null;return pin;});await page.locator('#pb-play').click();await page.waitForFunction(()=>document.querySelector('#pb-status')?.textContent.includes('entrada Arduino adicional'));assert.equal(await page.evaluate(()=>running),false);await page.evaluate(pin=>project.tablaMapeo['%I2.0'].pin=pin,pin);}
  await page.locator('#pb-play').click();await page.waitForFunction(()=>PalmBeatUI.game?.state==='countdown');const notes=await page.evaluate(()=>PalmBeatUI.game.notes.map(n=>({id:n.id,at:n.at,gesture:n.gesture,pairIndex:n.pairIndex,lanes:n.lanes})));let hits=0;
  for(const [index,note]of notes.entries()){
   const wrong=separate&&(index===2||index===3),usePair=separate&&(note.gesture==='pair')!==wrong;
   await page.evaluate(({note,usePair,usb})=>new Promise(resolve=>{const at=()=>{if(PalmBeatUI.game.time(performance.now())<note.at-50)return requestAnimationFrame(at);const pair=note.pairIndex??PalmBeat.PAIRS.findIndex(p=>p.every((v,i)=>v===note.lanes[i]));
    window.__clapRelease=()=>{};
    if(usb){const pins=usePair?[project.tablaMapeo[PalmBeat.IO.pairs[pair]].pin]:note.lanes.map(i=>project.tablaMapeo[PalmBeat.IO.gloves[i]].pin);pins.forEach(pin=>__clapUSB.raw(pin,false));window.__clapRelease=()=>pins.forEach(pin=>__clapUSB.raw(pin,true));}
    else if(usePair&&note.id==='note-5'){plantEditor.controlAddress(PalmBeat.IO.pairs[pair],true);window.__clapRelease=()=>plantEditor.controlAddress(PalmBeat.IO.pairs[pair],false);}
    else if(usePair){const key=String(pair+1);window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));window.__clapRelease=()=>window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}));}
    else{const keys=note.lanes.map(i=>PalmBeatUI.config.keys[i]);keys.forEach(key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true})));window.__clapRelease=()=>keys.forEach(key=>window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true})));}
    resolve();};at();}),{note,usePair,usb});
   await page.waitForTimeout(160);const state=await page.evaluate(id=>PalmBeatUI.game.notes.find(n=>n.id===id),note.id);assert.equal(state.status,wrong?'miss':'hit',JSON.stringify({note,state}));if(!wrong)hits++;
   await page.evaluate(()=>__clapRelease());
  }
  assert.equal(await page.evaluate(()=>PalmBeatUI.game.stats.hits),hits);await page.screenshot({path:artifact(`${usb?'usb':'screen'}-${p.recreation.palmBeat.players}p.png`)});await page.evaluate(()=>{CodeGO.stopSimulation();PalmBeatUI.game.stop();});if(usb)await page.evaluate(()=>disconnectHardware());
 };
 await play(project(1));ok('Default mode still accepts simultaneous color presses for mesa and combined barrels');
 for(const players of [1,2]){const p=project(players);p.recreation.palmBeat.pairControl='dedicated';Palm.ensurePairControls(p);await play(p,{separate:true});}ok('1P and 2P: separate applause scores through unchanged Ladder, wrong gestures fail both ways');
 const usb=project(1);usb.recreation.palmBeat.pairControl='dedicated';Palm.ensurePairControls(usb);usb.tablaMapeo=Palm.proposeHardwareMapping(usb,P).table;await play(usb,{separate:true,usb:true});ok('Physical-only mode accepts a separate Arduino input through production Web Serial/Firmata and rejects two mesa inputs as an applause');
 assert.deepEqual(report.errors,[]);fs.writeFileSync(artifact('report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(e){await page?.screenshot({path:artifact('failure.png')}).catch(()=>{});throw e;}finally{await browser.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1;});
