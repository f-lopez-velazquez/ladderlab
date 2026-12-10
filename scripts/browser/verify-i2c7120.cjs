/* Actual browser, Ladder engine and USB codec / local agent; electrical bus is
   mocked. No physical USB opened or firmware written. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),{fork}=require('node:child_process'),path=require('node:path');
const P=require('../../public/project'),B=require('../../public/ladder-builder');
const agent=process.env.CODEGO_I2C_AGENT==='1',url=process.argv.find(a=>/^https?:/.test(a))||(agent?'http://127.0.0.1:3136/':'http://localhost:3115/'),label=process.env.CODEGO_VERIFY_LABEL||'local';
const artifact=n=>`output/playwright/i2c7120-${label}-${agent?'agent':'serial'}-${n}`;
(async()=>{let child,logs='',gpio={},opens=0;const report={url,agent,checks:[],errors:[]},ok=s=>{report.checks.push(s);console.log('OK',s);};
 const wait=async f=>{for(let i=0;i<240;i++){if(await f())return;await new Promise(r=>setTimeout(r,25));}throw Error('Mock hardware timeout');};
 if(agent){child=fork(path.resolve('server.js'),[],{execArgv:['--require',path.resolve('tests/mock-i2c-serialport.cjs')],env:{...process.env,PORT:'3136',CODEGO_I2C_TEST_PRELOAD:'1'},stdio:['ignore','pipe','pipe','ipc']});child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);child.on('message',m=>{if(m.type==='open')opens++;if(m.type==='gpio')gpio=m;});await wait(()=>logs.includes('Agente USB listo'));}
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});let page;
 try{page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});if(agent&&url.startsWith('https:'))await page.context().grantPermissions(['local-network-access'],{origin:new URL(url).origin});
 page.on('pageerror',e=>report.errors.push(e.message));await page.addInitScript(()=>window.__codegoAutomation={nombre:'Red I2C QA',equipo:'Prueba'});await page.goto(url);await page.waitForFunction(()=>window.I2CNetwork&&window.MultiHardware&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});
 const p=P.normalizeProject({board:'uno',tablaMapeo:{'%I0.0':{nombre:'BOTON_A',pin:2,wiring:'external-high'},'%I0.1':{nombre:'BOTON_B',pin:4,wiring:'pullup-low'},'%Q0.0':{nombre:'LED_A',pin:3},'%Q0.1':{nombre:'LED_B',pin:6}},plant:[],rungs:[B.compile({conditions:[{address:'%I0.0'}],output:'%Q0.1',type:'bobina'},'a'),B.compile({conditions:[{address:'%I0.1'}],output:'%Q0.0',type:'bobina'},'b')]});assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),p),true);
 await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());openMapping();});await page.locator('#mapping-network-mode').selectOption('i2c');assert.equal(await page.locator('#mapping-device-select option').count(),2);
 const row=a=>page.locator('#mapping-body tr').filter({has:page.locator(`[data-field="address"][value="${a}"]`)});
 for(const a of ['%I0.1','%Q0.1']){await row(a).locator('[data-field=device]').selectOption('board2');await row(a).locator('[data-field=pin]').selectOption(a.startsWith('%I')?'4':'6');}
 assert.equal(await row('%Q0.1').locator('[data-field=pin] option[value="18"]').count(),0);await page.screenshot({path:artifact('mapping.png')});await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});
 const saved=await page.evaluate(()=>JSON.parse(JSON.stringify(project)));assert.equal(saved.network.mode,'i2c');assert.equal(saved.devices[1].i2cAddress,17);ok('Graphical USB + I2C selection adds a secondary, assigns its address and reserves SDA/SCL without touching occupied pins');
 if(!agent){await page.evaluate(fs.readFileSync('tests/i2c-bench.cjs','utf8'));await page.evaluate(()=>{
  const b=window.__bus=new I2CBench();b.add(17);const port={getInfo:()=>({usbVendorId:0x2341,usbProductId:0x43}),async open(options){b.opened++;b.baud=options.baudRate;this.readable=new ReadableStream({start:c=>{b.controller=c;b.ondata=a=>c.enqueue(a);}});this.writable=new WritableStream({write:a=>b.write(a)});},async close(){this.readable=null;b.ondata=()=>{};}};
  Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>port,getPorts:async()=>[port],addEventListener(){}}});
 });}
 await page.locator('#connect-board').click();await page.locator(`[name=transport][value=${agent?'agent':'serial'}]`).check();await page.waitForFunction(t=>transport===t,agent?'agent':'serial');
 if(agent){await page.evaluate(()=>{socket?.disconnect();socket=null;});await page.locator('#agent-url').fill('http://127.0.0.1:3136/');await page.locator('#multi-refresh').click();await page.locator('[data-device-port=main] option[value="/mock/gateway"]').waitFor({state:'attached'});await page.locator('[data-device-port=main]').selectOption('/mock/gateway');}
 else await page.locator('[data-select-usb=main]').click();
 assert.match(await page.locator('.multi-topology').textContent(),/SDA/);assert.match(await page.locator('.multi-guide').textContent(),/4,7 kΩ/);
 const downloadPromise=page.waitForEvent('download');await page.locator('[data-i2c-sketch=board2]').click();const download=await downloadPromise,code=fs.readFileSync(await download.path(),'utf8');assert.match(code,/#define CODEGO_NETWORK_ROLE 2\n#define CODEGO_NODE_ADDRESS 17/);ok('Numbered cards, exact wiring, power and preparation steps, ready-to-upload secondary sketch');
 for(const width of [320,390,768,1366]){await page.setViewportSize({width,height:900});assert.equal(await page.locator('#hardware-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);if(width===390)await page.screenshot({path:artifact('mobile.png')});}
 await page.locator('#multi-connect').click();await page.waitForFunction(()=>connected&&hardwareSynced);assert.equal(await page.locator('.multi-count').textContent(),'2/2');if(agent)assert.equal(opens,1);else assert.equal(await page.evaluate(()=>__bus.opened===1&&__bus.baud===115200),true);await page.screenshot({path:artifact('connected.png')});ok('One USB opens and verifies principal + secondary, including model, direction, pin modes and CRC');
 await page.locator('#hardware-dialog [data-close]').click();assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),true);
 const raw=async(address,pin,high)=>agent?child.send({type:'input',address,pin,high}):page.evaluate(({address,pin,high})=>__bus.raw(address,pin,high),{address,pin,high});
 for(let mask=0;mask<4;mask++){await raw(0,2,!!(mask&1));await raw(17,4,!(mask&2));if(agent)await wait(()=>!!(gpio.main?.[0]&8)===!!(mask&2)&&!!(gpio.nodes?.[17]?.[0]&64)===!!(mask&1));else await page.waitForFunction(mask=>!!(__bus.local.outputs[0]&8)===!!(mask&2)&&!!(__bus.nodes[17].outputs[0]&64)===!!(mask&1),mask);}
 await page.waitForTimeout(2700);assert.equal(await page.evaluate(()=>running&&connected),true);ok('Ladder routes all HIGH/LOW combinations between boards, preserving outputs through live supervision');
 await page.evaluate(()=>CodeGO.stopSimulation());await page.locator('#show-board').click();await row('%Q0.1').locator('[data-field=pin]').selectOption('7');await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>connected&&hardwareSynced),true);if(agent)assert.equal(opens,1);else assert.equal(await page.evaluate(()=>__bus.opened),1);ok('Secondary pin reassignment verifies the same USB without reopening');
 assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),true);await raw(0,2,true);await raw(17,4,false);await page.waitForTimeout(70);
 if(agent)child.send({type:'fault',status:1});else await page.evaluate(()=>__bus.nodes[17].fault=1);await page.waitForFunction(()=>!connected&&!running&&!MultiHardware.active);if(agent)await wait(()=>gpio.main?.[0]===0);else assert.equal(await page.evaluate(()=>__bus.local.outputs[0]),0);ok('Missing secondary stops simulation and the reachable principal; automatic restart stays disabled');
 if(agent)child.send({type:'fault',status:0});else await page.evaluate(()=>__bus.nodes[17].fault=0);await page.locator('#connect-board').click();await page.locator('#multi-connect').click();await page.waitForFunction(()=>connected&&hardwareSynced);assert.equal(await page.evaluate(()=>running),false);await page.evaluate(()=>disconnectHardware());ok('Explicit reconnection verifies both roles before the user can resume');
 if(!agent){
 const Owner=require('../palm-beat-owner.cjs'),Palm=require('../../public/palm-beat-model');
 for(const players of [1,2]){
 const palm=Owner.buildOwnerProject({players,hardware:true});palm.network={mode:'i2c'};palm.devices=saved.devices;
 for(const s of Object.values(palm.tablaMapeo))s.pin=null;
 for(let i=0;i<players*2;i++){
  const a=Palm.IO.gloves[i];palm.tablaMapeo[a].device=i%2?'board2':'main';palm.tablaMapeo[a].pin=i<2?4:5;palm.tablaMapeo[a].wiring=i%2?'pullup-low':'external-high';
 }
 palm.recreation.palmBeat=Palm.normalizeSettings({...palm.recreation.palmBeat,players,inputMode:'usb',goalMode:'perfect',perfectTarget:999,endless:false,levels:[{bpm:120,lives:20,windowMs:240,syncMs:130,notes:[{beat:3,lanes:[0]},{beat:6,lanes:[1]},{beat:9,lanes:players===1?[0,1]:[2,3],gesture:'pair'}]}]});
 assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),palm),true);
 await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());__bus.local.inputs={};__bus.nodes[17].levels.fill(0);PalmBeatUI.ensureConfig();PalmBeatUI.open('home','ladder-game');});
 await page.locator('#connect-board').click();await page.locator('#multi-connect').click();await page.waitForFunction(()=>connected&&hardwareSynced);await page.locator('#hardware-dialog [data-close]').click();
 await page.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());await page.locator('#pb-play').click({force:true});await page.waitForFunction(()=>PalmBeatUI.game?.state==='countdown');
 const chart=await page.evaluate(()=>PalmBeatUI.game.notes.map(n=>({id:n.id,at:n.at,lanes:n.lanes})));
 for(const note of chart){await page.evaluate(({note,players})=>new Promise(resolve=>{const press=()=>{const t=PalmBeatUI.game.time(performance.now());if(t<note.at-45)return requestAnimationFrame(press);window.__pressAt={at:t,note:note.at};for(let i=0;i<players*2;i++)__bus.raw(i%2?17:0,i<2?4:5,i%2?!note.lanes.includes(i):note.lanes.includes(i));resolve();};press();}),{note,players});
 await page.waitForTimeout(160);const status=await page.evaluate(id=>PalmBeatUI.game.notes.find(n=>n.id===id).status,note.id);if(status!=='hit')console.log('PALM_DIAG',await page.evaluate(()=>({press:__pressAt,inputs:physicalInputs,logical:engine.entradas,outputs:engine.salidas,mapping:project.tablaMapeo['%I0.0'],codec:MultiHardware.group?.links.get('main').mapping,state:PalmBeatUI.game.state,time:PalmBeatUI.game.time(performance.now()),source:document.querySelector('#input-source').value})));assert.equal(status,'hit');
 await page.evaluate(players=>{for(let i=0;i<players*2;i++)__bus.raw(i%2?17:0,i<2?4:5,!!(i%2));},players);await page.waitForTimeout(180);}
 assert.equal(await page.evaluate(()=>PalmBeatUI.game.stats.hits),chart.length);await page.screenshot({path:artifact('palm-'+players+'p.png')});await page.evaluate(()=>disconnectHardware());
 }
 ok('Palm Beat 1P and 2P classify single gloves and pair claps through one USB + I2C with real detectors, Ladder and game scoring');
 }

 assert.deepEqual(report.errors,[]);fs.writeFileSync(artifact('report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }catch(e){if(page)await page.screenshot({path:artifact('failure.png')}).catch(()=>{});throw e;}finally{await browser.close();if(child){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(()=>{child.kill('SIGKILL');r();},2500);});}}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
