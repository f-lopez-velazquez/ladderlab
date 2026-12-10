/* Actual local agent, Socket.IO and UI; serialport is replaced by a two-board
   test fixture in the child process. No real USB or provisioning. */
const {chromium}=require('playwright-core'),{fork}=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const P=require('../../public/project'),B=require('../../public/ladder-builder');
global.WebSocket=require('ws');const io=require('../../public/vendor/socket.io.min.js');
const port=Number(process.env.CODEGO_MULTI_AGENT_PORT)||3134,url='http://127.0.0.1:'+port+'/',label=process.env.CODEGO_VERIFY_LABEL||'local';
const appUrl=process.argv.find(a=>/^https?:/.test(a))||url;
const artifact=n=>`output/playwright/multi7110-agent-${label}-${n}`;
(async()=>{
 const child=fork(path.resolve('server.js'),[],{execArgv:['--require',path.resolve('tests/mock-multi-serialport.cjs')],env:{...process.env,PORT:String(port),CODEGO_MULTI_TEST_PRELOAD:'1'},stdio:['ignore','pipe','pipe','ipc']});
 const outputs={},opens={},report={url:appUrl,agent:url,checks:[],errors:[]};let browser,other,logs='';
 child.stdout.on('data',b=>logs+=b.toString());child.stderr.on('data',b=>logs+=b.toString());child.on('message',m=>{if(m.type==='gpio')outputs[m.path]=m.outputs;if(m.type==='open')opens[m.path]=(opens[m.path]||0)+1;});
 const wait=async f=>{for(let i=0;i<200;i++){if(await f())return;await new Promise(r=>setTimeout(r,25));}throw new Error('Agent state timeout');};
 const ok=s=>{report.checks.push(s);console.log('OK',s);};
 try{
  await wait(()=>logs.includes('Agente USB listo'));
  browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});const page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});
  if(new URL(appUrl).protocol==='https:'&&process.env.CODEGO_TEST_NETWORK_DENIED!=='1'){await page.context().grantPermissions(['local-network-access'],{origin:new URL(appUrl).origin});report.localNetworkPermission='granted in disposable browser';}
  page.on('pageerror',e=>report.errors.push(e.message));await page.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba agente múltiple',equipo:'QA'});await page.goto(appUrl);
  await page.waitForFunction(()=>window.MultiHardware&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});
  const p=P.normalizeProject({board:'uno',devices:[{id:'main',name:'Mesa A',board:'uno'},{id:'board2',name:'Mesa B',board:'uno'}],tablaMapeo:{'%I0.0':{nombre:'PULSADOR_A',pin:2,wiring:'external-high'},'%I0.1':{nombre:'PULSADOR_B',pin:2,wiring:'pullup-low',device:'board2'},'%Q0.0':{nombre:'LED_A',pin:3},'%Q0.1':{nombre:'LED_B',pin:3,device:'board2'}},plant:[],rungs:[B.compile({conditions:[{address:'%I0.0'}],type:'bobina',output:'%Q0.1'},'a'),B.compile({conditions:[{address:'%I0.1'}],type:'bobina',output:'%Q0.0'},'b')]});
  assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),p),true);
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await page.locator('#connect-board').click();await page.locator('[name=transport][value=agent]').check();await page.waitForFunction(()=>transport==='agent');
  await page.locator('#agent-url').fill(url);await page.locator('#multi-refresh').click();
  if(process.env.CODEGO_TEST_NETWORK_DENIED==='1'){
   await page.waitForFunction(()=>document.querySelector('#multi-connection-status').textContent.includes('red local'));
   assert.match(await page.locator('#multi-connection-status').textContent(),/localhost:3000/);assert.deepEqual(opens,{});assert.equal(await page.evaluate(()=>connected),false);
   ok('Without local-network permission, the UI explains permission and localhost fallback and opens no USB');
   fs.writeFileSync(artifact('report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));return;
  }
  await page.locator('[data-device-port="main"] option[value="/mock/board1"]').waitFor({state:'attached'});
  await page.locator('[data-device-port="main"]').selectOption('/mock/board1');await page.locator('[data-device-port="board2"]').selectOption('/mock/board1');assert.match(await page.locator('#hardware-status').textContent(),/puerto USB diferente/);
  await page.locator('[data-device-port="board2"]').selectOption('/mock/board2');
  await page.locator('[data-identify-cable="board2"]').click();await page.locator('#multi-cable-wizard').waitFor();await page.waitForFunction(()=>document.querySelector('#multi-cable-instruction').textContent.includes('Paso 1'));
  child.send({type:'detach_port',path:'/mock/board2'});await page.waitForFunction(()=>document.querySelector('#multi-cable-instruction').textContent.includes('Paso 2'));
  child.send({type:'attach_port',path:'/mock/board2'});await page.waitForFunction(()=>!MultiHardware.busy&&document.querySelector('[data-device="board2"] .multi-usb-reference').textContent.includes('Cable localizado'));
  ok('Local-agent cable wizard identifies the exact port through disconnect/reconnect before opening it');
  await page.locator('#multi-connect').click();await page.waitForFunction(()=>connected&&hardwareSynced);
  assert.equal(await page.locator('.multi-count').textContent(),'2/2');const diagnosis=await page.evaluate(()=>rpc('diagnosticarHardware'));assert.equal(diagnosis.ports.length,2);assert.equal(diagnosis.mapping,4);assert.equal(diagnosis.connected,true);await page.screenshot({path:artifact('desktop.png')});await page.setViewportSize({width:390,height:844});await page.screenshot({path:artifact('mobile.png')});assert.equal(await page.locator('#hardware-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);await page.setViewportSize({width:1366,height:900});
  await page.locator('#hardware-dialog [data-close]').click();assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),true);
  for(let mask=0;mask<4;mask++){
   child.send({type:'input',path:'/mock/board1',pin:2,high:!!(mask&1)});child.send({type:'input',path:'/mock/board2',pin:2,high:!(mask&2)});
   await wait(()=>!!(outputs['/mock/board1']?.[0]&8)===!!(mask&2)&&!!(outputs['/mock/board2']?.[0]&8)===!!(mask&1));
  }
  ok('Actual two-port local agent and browser exchange all input combinations through one Ladder image');
  other=io(url,{transports:['websocket'],reconnection:false});await new Promise((r,j)=>{other.on('connect',r);other.on('connect_error',j);});
  const denied=await new Promise(r=>other.emit('conectarPlaca',{path:'/mock/board1',board:'uno',baudRate:57600},r));assert.equal(denied.ok,false);assert.match(denied.error,/red de placas/);other.disconnect();
  ok('A second browser cannot seize a USB owned by the group');
  await page.evaluate(()=>CodeGO.stopSimulation());await page.locator('#show-board').click();
  const row=page.locator('#mapping-body tr').filter({has:page.locator('[data-field="address"][value="%Q0.1"]')});await row.locator('[data-field="pin"]').selectOption('4');await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>connected&&hardwareSynced),true);assert.deepEqual(opens,{'/mock/board1':1,'/mock/board2':1});
  assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),true);child.send({type:'input',path:'/mock/board1',pin:2,high:true});child.send({type:'input',path:'/mock/board2',pin:2,high:false});
  await wait(()=>!!(outputs['/mock/board1']?.[0]&8)&&!!(outputs['/mock/board2']?.[0]&16));ok('Live mapping change verifies both ports without reopening them');
  await new Promise(r=>setTimeout(r,3500));assert.equal(await page.evaluate(()=>running&&connected),true);assert.ok(outputs['/mock/board1'][0]&8);assert.ok(outputs['/mock/board2'][0]&16);ok('Read-only supervision and browser heartbeats preserve stable outputs');
  child.send({type:'unplug',path:'/mock/board2'});await page.waitForFunction(()=>!connected&&!running&&!MultiHardware.active);await wait(()=>outputs['/mock/board1']?.[0]===0);assert.equal(await page.evaluate(()=>CodeGO.startSimulation()),false);ok('Agent USB removal stops the browser and clears the healthy board');
  await page.locator('#connect-board').click();await page.locator('#multi-connect').click();await page.waitForFunction(()=>connected&&hardwareSynced);assert.equal(await page.evaluate(()=>running),false);await page.evaluate(()=>disconnectHardware());
  assert.deepEqual(report.errors,[]);console.log(JSON.stringify(report));fs.writeFileSync(artifact('report.json'),JSON.stringify(report,null,2));
 }finally{other?.disconnect();await browser?.close();child.kill('SIGTERM');await new Promise(r=>{if(child.exitCode!==null)return r();child.once('exit',r);setTimeout(()=>{child.kill('SIGKILL');r();},3000);});}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
