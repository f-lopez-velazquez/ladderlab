/* Real graphical setup + production Web Serial/Firmata; two electrically
   simulated boards. No physical port is selected or firmware uploaded. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../../public/project'),B=require('../../public/ladder-builder'),Owner=require('../palm-beat-owner.cjs'),Palm=require('../../public/palm-beat-model');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3113/',label=process.env.CODEGO_VERIFY_LABEL||'local';
const artifact=n=>`output/playwright/multi7110-${label}-${n}`;
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});let page;
 const report={url,checks:[],errors:[]},ok=s=>{report.checks.push(s);console.log('OK',s);};
 try{
  page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});
  await page.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba red USB',equipo:'QA'});page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto(url);await page.waitForFunction(()=>window.MultiHardware&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});
  const p=P.normalizeProject({board:'uno',tablaMapeo:{'%I0.0':{nombre:'BOTON_1',pin:2,wiring:'external-high'},'%I0.1':{nombre:'BOTON_2',pin:4,wiring:'pullup-low'},'%Q0.0':{nombre:'LED_1',pin:3},'%Q0.1':{nombre:'LED_2',pin:5}},plant:[],rungs:[B.compile({conditions:[{address:'%I0.0'}],type:'bobina',output:'%Q0.1'},'a'),B.compile({conditions:[{address:'%I0.1'}],type:'bobina',output:'%Q0.0'},'b')]});
  assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),p),true);
  await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());openMapping();});
  const row=a=>page.locator('#mapping-body tr').filter({has:page.locator(`[data-field="address"][value="${a}"]`)});
  await page.locator('#mapping-add-device').click();await page.locator('#board-select').selectOption('nano_esp32');
  await page.locator('#mapping-device-name').fill('Salidas');await page.locator('#mapping-device-name').blur();
  for(const a of ['%I0.1','%Q0.1']){
   await row(a).locator('[data-field="device"]').selectOption('board2');assert.equal(await row(a).locator('[data-field="pin"]').inputValue(),'');
   await row(a).locator('[data-field="pin"]').selectOption(a.startsWith('%I')?'2':'3');
  }
  assert.equal(await row('%I0.0').locator('[data-field="pin"] option[value="3"]').isDisabled(),true);
  assert.equal(await row('%I0.1').locator('[data-field="pin"] option[value="3"]').isDisabled(),true);
  assert.equal(await row('%I0.1').locator('[data-field="pin"] option[value="17"]').isEnabled(),true);
  assert.equal(await page.locator('#mapping-remove-device').isDisabled(),true);
  await page.locator('#mapping-device-select').selectOption('main');await page.locator('#mapping-device-name').fill('Entradas');await page.locator('#mapping-device-name').blur();
  assert.equal(await page.locator('#mapping-dialog .table-scroll').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);await page.screenshot({path:artifact('mapping-desktop.png')});await page.setViewportSize({width:390,height:844});
  await row('%Q0.1').locator('[data-field="device"]').scrollIntoViewIfNeeded();await page.screenshot({path:artifact('mapping-mobile.png')});
  assert.equal(await page.locator('#mapping-dialog').evaluate(e=>e.getBoundingClientRect().width<=innerWidth),true);await page.setViewportSize({width:1366,height:900});
  await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});
  const saved=await page.evaluate(()=>JSON.parse(JSON.stringify(project)));assert.equal(saved.devices.length,2);assert.equal(saved.tablaMapeo['%I0.1'].device,'board2');
  assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),saved),true);ok('Add/name two different boards, reuse D2/D3 across boards, protect local occupied pins and save/reopen');
  await page.evaluate(()=>{
   const bench=window.__multiUSB={ports:[],choose:0};
   for(const [index,board]of ['uno','nano_esp32'].entries()){
    const b={index,board,inputs:{0:index?4:0},outputs:{},modes:{},opens:0,closed:0,writes:[],answer:true,attached:true};
    b.raw=(pin,high)=>{const port=pin>>3,bit=1<<(pin&7);b.inputs[port]=high?(b.inputs[port]||0)|bit:(b.inputs[port]||0)&~bit;b.controller.enqueue(Uint8Array.of(0x90|port,b.inputs[port]&127,b.inputs[port]>>7));};
    const port={getInfo:()=>({usbVendorId:0x2341,usbProductId:0x0043}),async open(){b.opens++;this.readable=new ReadableStream({start:c=>b.controller=c});this.writable=new WritableStream({write(raw){const bytes=[...raw],reply=a=>{if(b.answer)b.controller.enqueue(Uint8Array.from(a));};b.writes.push(bytes);
     if(bytes[0]===0xf9)reply([0xf9,2,5]);
     if(bytes[0]===0xf0&&bytes[1]===0x6b){const pins=LadderProject.pinsFor(board);reply([0xf0,0x6c,...Array.from({length:Math.max(...pins)+1},(_,pin)=>pins.includes(pin)?[0,1,1,1,11,1,127]:[127]).flat(),0xf7]);}
     if(bytes[0]===0xf4)b.modes[bytes[1]]=bytes[2];
     if((bytes[0]&240)===0x90)b.outputs[bytes[0]&15]=bytes[1]|bytes[2]<<7;
     if(bytes[0]===0xf0&&bytes[1]===0x6d){const pin=bytes[2],mode=b.modes[pin]||0;reply([0xf0,0x6e,pin,mode,((mode===1?b.outputs:b.inputs)[pin>>3]||0)>>(pin&7)&1,0xf7]);}
     if((bytes[0]&240)===0xd0&&bytes[1]===1){const n=bytes[0]&15;reply([0x90|n,(b.inputs[n]||0)&127,(b.inputs[n]||0)>>7]);}
    }});},async close(){b.closed++;this.readable=null;}};
    b.port=port;bench.ports.push(b);
   }
   Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>{const n=bench.choose++;return bench.ports[n<2?0:1].port;},getPorts:async()=>bench.ports.filter(b=>b.attached).map(b=>b.port),addEventListener(){}}});
  });
  await page.locator('#connect-board').click();await page.locator('[name=transport][value=serial]').check();await page.waitForFunction(()=>transport==='serial');
  await page.locator('[data-select-usb="main"]').click();await page.locator('[data-select-usb="board2"]').click();assert.match(await page.locator('#hardware-status').textContent(),/ya está asignado/);
  await page.locator('[data-select-usb="board2"]').click();
  assert.match(await page.locator('.multi-topology').textContent(),/único USB del equipo/);
  await page.locator('#multi-layout').selectOption('direct');assert.match(await page.locator('.multi-topology').textContent(),/No necesitas un segundo USB/);
  await page.locator('#multi-layout').selectOption('hub');
  await page.locator('[data-identify-cable="main"]').click();await page.locator('#multi-cable-wizard').waitFor();await page.locator('#multi-cable-cancel').click();
  await page.waitForFunction(()=>!MultiHardware.busy);assert.match(await page.locator('#multi-connection-status').textContent(),/cancelada/);
  await page.locator('[data-identify-cable="main"]').click();await page.locator('#multi-cable-wizard').waitFor();
  await page.evaluate(()=>__multiUSB.ports[1].attached=false);
  await page.waitForFunction(()=>!MultiHardware.busy&&document.querySelector('#multi-connection-status').textContent.includes('Ese cable corresponde a 02'));
  await page.evaluate(()=>__multiUSB.ports[1].attached=true);
  await page.locator('[data-identify-cable="main"]').click();await page.locator('#multi-cable-wizard').waitFor();
  await page.evaluate(()=>__multiUSB.ports.forEach(p=>p.attached=false));
  await page.waitForFunction(()=>!MultiHardware.busy&&document.querySelector('#multi-connection-status').textContent.includes('varias placas'));
  await page.evaluate(()=>__multiUSB.ports.forEach(p=>p.attached=true));
  await page.locator('[data-identify-cable="main"]').click();await page.locator('#multi-cable-wizard').waitFor();
  await page.evaluate(()=>__multiUSB.ports[0].attached=false);
  await page.waitForFunction(()=>document.querySelector('#multi-cable-instruction').textContent.includes('Paso 2'));
  await page.screenshot({path:artifact('identify-cable.png')});await page.evaluate(()=>__multiUSB.ports[0].attached=true);
  await page.waitForFunction(()=>!MultiHardware.busy&&document.querySelector('[data-device="main"] .multi-usb-reference').textContent.includes('Cable localizado'));
  const downloadPromise=page.waitForEvent('download');await page.locator('#multi-labels').click();const download=await downloadPromise;
  assert.equal(download.suggestedFilename(),'CodeGO-Etiquetas-USB.html');const labels=fs.readFileSync(await download.path(),'utf8');assert.match(labels,/<b>01<\/b>/);assert.match(labels,/Entradas/);assert.match(labels,/Nano ESP32/);
  for(const width of [320,390,768,1366]){await page.setViewportSize({width,height:900});assert.equal(await page.locator('#hardware-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);}
  ok('One USB per Arduino works via PC hub layout; cable identification catches the wrong board and a removed hub, confirms the right cable, and downloads numbered labels');
  await page.locator('#multi-connect').click();
  await page.waitForFunction(()=>connected&&hardwareSynced);assert.equal(await page.locator('.multi-count').textContent(),'2/2');
  assert.equal(await page.evaluate(()=>__multiUSB.ports.every(b=>b.opens===1)),true);ok('Identical USB clone descriptions do not guess roles; duplicate USB is rejected; all firmware/pins verify');
  await page.locator('.multi-guide summary').click();assert.match(await page.locator('.multi-guide').textContent(),/No se conectan TX/);await page.screenshot({path:artifact('guide-desktop.png')});
  await page.setViewportSize({width:390,height:844});await page.locator('.multi-guide').scrollIntoViewIfNeeded();await page.screenshot({path:artifact('guide-mobile.png')});assert.equal(await page.locator('#hardware-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);await page.setViewportSize({width:1366,height:900});
  await page.evaluate(()=>{__multiUSB.ports[0].raw(2,false);__multiUSB.ports[1].raw(2,true);});await page.waitForTimeout(50);
  await page.evaluate(()=>__multiUSB.ports[0].raw(2,true));await page.waitForFunction(()=>document.querySelector('[data-device="main"]').classList.contains('has-input-activity'));
  assert.match(await page.locator('[data-live-device="main"]').textContent(),/BOTON_1.*HIGH/);
  await page.locator('#hardware-dialog [data-close]').click();assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),true);
  for(let mask=0;mask<4;mask++){
   await page.evaluate(mask=>{__multiUSB.ports[0].raw(2,!!(mask&1));__multiUSB.ports[1].raw(2,!(mask&2));},mask);
   await page.waitForFunction(mask=>!!(__multiUSB.ports[0].outputs[0]&8)===!!(mask&2)&&!!(__multiUSB.ports[1].outputs[0]&8)===!!(mask&1),mask);
  }
  ok('Real Web Serial + Firmata + Ladder routes both directions, with mixed HIGH/LOW and equal GPIO numbers');
  await page.evaluate(()=>CodeGO.stopSimulation());await page.locator('#show-board').click();
  await row('%I0.0').locator('[data-field="wiring"]').selectOption('pullup-low');await page.evaluate(()=>__multiUSB.ports[0].raw(2,true));
  await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>connected&&hardwareSynced),true);assert.equal(await page.evaluate(()=>__multiUSB.ports.every(b=>b.opens===1)),true);
  assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),true);await page.evaluate(()=>{__multiUSB.ports[0].raw(2,false);__multiUSB.ports[1].raw(2,false);});
  await page.waitForFunction(()=>!!(__multiUSB.ports[0].outputs[0]&8)&&!!(__multiUSB.ports[1].outputs[0]&8));ok('Changing only polarity verifies both boards without reopening either USB');
  await page.evaluate(()=>{const b=__multiUSB.ports[1];b.port.readable=null;b.controller.error(new DOMException('Placa retirada','NetworkError'));});
  await page.waitForFunction(()=>!connected&&!running&&!MultiHardware.active);assert.equal(await page.evaluate(()=>__multiUSB.ports[0].outputs[0]||0),0);assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),false);ok('Unplugging board two stops Ladder and clears healthy board outputs; group requires reconnect');
  await page.locator('#connect-board').click();await page.locator('#multi-connect').click();await page.waitForFunction(()=>connected&&hardwareSynced);assert.equal(await page.evaluate(()=>running),false);
  await page.locator('#hardware-dialog [data-close]').click();await page.evaluate(()=>disconnectHardware());ok('Explicit reconnect verifies both roles and keeps the scan stopped');
  const palm=Owner.buildOwnerProject({players:1,hardware:true});palm.devices=saved.devices;
  for(const a of [...Palm.IO.gloves.slice(2),...Palm.IO.leds.slice(2),...Palm.IO.vibrators.slice(2)])palm.tablaMapeo[a].pin=null;
  for(const [a,pin]of [[Palm.IO.gloves[0],2],[Palm.IO.leds[0],8],[Palm.IO.vibrators[0],6]]){palm.tablaMapeo[a].pin=pin;palm.tablaMapeo[a].wiring=a.startsWith('%I')?'external-high':undefined;}
  for(const [a,pin]of [[Palm.IO.gloves[1],2],[Palm.IO.leds[1],8],[Palm.IO.vibrators[1],6]]){palm.tablaMapeo[a].device='board2';palm.tablaMapeo[a].pin=pin;}
  palm.recreation.palmBeat=Palm.normalizeSettings({...palm.recreation.palmBeat,players:1,inputMode:'usb',goalMode:'perfect',perfectTarget:999,endless:false,levels:[{bpm:120,lives:20,windowMs:240,syncMs:130,notes:[{beat:3,lanes:[0]},{beat:6,lanes:[1]},{beat:9,lanes:[0,1],gesture:'pair'}]}]});
  assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),palm),true);
  await page.evaluate(()=>{__multiUSB.ports[0].inputs={0:0};__multiUSB.ports[1].inputs={0:4};PalmBeatUI.ensureConfig();PalmBeatUI.open('home','ladder-game');});
  await page.locator('#connect-board').click();await page.locator('#multi-connect').click();await page.waitForFunction(()=>connected&&hardwareSynced);await page.locator('#hardware-dialog [data-close]').click();
  await page.clock.install({time:Date.now()});await page.clock.pauseAt(Date.now()+100);await page.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());await page.locator('#pb-play').click({force:true});
  for(let n=0;n<1000;n++){await page.clock.runFor(10);if(await page.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;await new Promise(r=>setTimeout(r,4));}
  assert.equal(await page.evaluate(()=>PalmBeatUI.game?.state),'countdown');
  const advance=async ms=>{await page.clock.runFor(ms);await new Promise(r=>setTimeout(r,15));};
  const chart=await page.evaluate(()=>PalmBeatUI.game.notes.map(n=>({id:n.id,at:n.at,lanes:n.lanes})));
  for(const note of chart){
   const time=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));await advance(Math.max(0,note.at-35-time));
   await page.evaluate(lanes=>{__multiUSB.ports[0].raw(2,lanes.includes(0));__multiUSB.ports[1].raw(2,!lanes.includes(1));},note.lanes);await advance(140);
   assert.equal(await page.evaluate(id=>PalmBeatUI.game.notes.find(n=>n.id===id).status,note.id),'hit');
   await page.evaluate(()=>{__multiUSB.ports[0].raw(2,false);__multiUSB.ports[1].raw(2,true);});await advance(240);
  }
  assert.equal(await page.evaluate(()=>PalmBeatUI.game.stats.hits),chart.length);ok('Palm Beat singles and a two-glove clap score through two USB boards with different input polarity');
  await page.screenshot({path:artifact('palm-cross-board.png')});await page.evaluate(()=>disconnectHardware());
  await page.clock.resume();
  const eight=P.normalizeProject({board:'uno',devices:['uno','nano','mega','nano_esp32','uno_r4_wifi','nano_every','nano_33_iot','mkr_wifi_1010'].map((board,i)=>({id:i?'board'+(i+1):'main',name:'Estación '+(i+1),board})),tablaMapeo:{},rungs:[],plant:[]});
  assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),eight),true);await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await page.locator('#connect-board').click();
  assert.equal(await page.locator('#multi-device-cards article').count(),8);assert.deepEqual(await page.locator('.device-number').allTextContents(),['01','02','03','04','05','06','07','08']);
  for(const width of [320,768,1366]){await page.setViewportSize({width,height:900});assert.equal(await page.locator('#hardware-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);await page.locator('[data-device="board8"]').scrollIntoViewIfNeeded();assert.equal(await page.locator('[data-device="board8"]').isVisible(),true);}
  ok('Eight numbered board cards remain reachable at 320/768/1366 px without horizontal dialog overflow');
  assert.deepEqual(report.errors,[]);fs.writeFileSync(artifact('report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }catch(e){await page?.screenshot({path:artifact('failure.png')}).catch(()=>{});throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
