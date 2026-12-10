/* Verify real PLC play while preserving Gemini's industrial renderer. Disposable browser storage. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const Owner=require('../palm-beat-owner.cjs'),Palm=require('../../public/palm-beat-model.js');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3000/';
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--disable-quic']});const report={url,modes:[],errors:[]};let page;
try{for(const players of [1,2]){
 const context=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',hasTouch:true});
 await context.addInitScript(()=>window.__codegoAutomation={nombre:'QA Gestos 7.2',equipo:'QA'});
 page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 const p=Owner.buildOwnerProject({players}),notes=[{beat:0,lanes:[0]},{beat:2,lanes:[1]},{beat:4,lanes:[0,1]},{beat:6,gesture:'pair',lanes:[0,1]}];
 if(players===2)notes.push({beat:8,lanes:[0,2,3]},{beat:10,lanes:[0,1,2,3]},{beat:12,gesture:'pair',lanes:[0,3]});
 p.recreation.palmBeat=Palm.normalizeSettings({...p.recreation.palmBeat,endless:false,inputMode:'keyboard',levels:[{bpm:120,duration:12,lives:8,perfectTarget:1,minScore:1,minAccuracy:100,windowMs:250,syncMs:120,notes}]});
 assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),p),true);await page.evaluate(()=>{PalmBeatUI.ensureConfig();PalmBeatUI.open();});
 await page.clock.install({time:Date.now()});await page.clock.pauseAt(Date.now()+100);await page.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());
 await page.locator('#pb-play').click({force:true});await page.clock.runFor(50);
 for(let i=0;i<1000;i++){if(await page.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;await page.clock.runFor(10);await new Promise(r=>setTimeout(r,10));}
 assert.equal(await page.evaluate(()=>PalmBeatUI.game?.state),'countdown',await page.locator('#pb-status').textContent());await page.clock.runFor(60);
 const to=async t=>{const now=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));await page.clock.runFor(Math.max(0,t-now));};
 const chart=await page.evaluate(()=>PalmBeatUI.game.notes.map(n=>({id:n.id,at:n.at,lanes:n.lanes,gesture:n.gesture})));
 const ast=await page.evaluate(()=>JSON.stringify(project.rungs));
 for(const [i,n]of chart.entries()){
  await to(n.at-200);
  if(i>=2){
   const prompt=await page.locator('#pb-gesture').textContent();assert.match(prompt,n.gesture==='pair'?/1 APLAUSO · DOS GUANTES/:/MANOS A LA MESA/);
   const plan=await page.evaluate(n=>{const l=PalmBeatStage.conveyorTracks(PalmBeatUI.config.players,300,220,4);return PalmBeatStage.objectParts(n,l.handY,l.clapY);},n);
   assert.equal(plan.length,n.gesture==='pair'?1:n.lanes.length);assert.ok(plan.every(p=>p.at===n.at));
   await page.screenshot({path:`output/playwright/palm760-modes-${players}p-${n.gesture==='pair'?'clap':'table'+n.lanes.length}.png`});
  }
  await to(n.at-40);await page.locator('#pb-pause').focus();for(const lane of n.lanes)await page.keyboard.down(['a','s','k','l'][lane]);await page.clock.runFor(130);
  const state=await page.evaluate(id=>({note:PalmBeatUI.game.notes.find(n=>n.id===id),sorted:PalmBeatUI.game.stats.sorted}),n.id);assert.equal(state.note.status,'hit',JSON.stringify(state));
  for(const lane of n.lanes)await page.keyboard.up(['a','s','k','l'][lane]);await page.clock.runFor(80);
  if(i===2){await page.screenshot({path:`output/playwright/palm760-modes-${players}p-table-sorted.png`});
   await page.locator('#pb-pause').click({force:true});const frozen=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));
   for(const view of ['triple','ladder-game','plant-game','cabinet']){await page.locator('#palm-workspace-view').selectOption(view);await page.clock.runFor(40);assert.equal(await page.evaluate(()=>PalmBeatUI.game.time(performance.now())),frozen);}
   await page.locator('#pb-fullscreen').click({force:true});await page.clock.runFor(60);assert.equal(await page.locator('#pb-pause').isVisible(),true);await page.screenshot({path:`output/playwright/palm760-modes-${players}p-fullscreen.png`});
   await page.locator('#pb-fullscreen').click({force:true});await page.clock.runFor(60);await page.locator('#pb-pause').click({force:true});await page.clock.runFor(40);
  }
 }
 await to(12200);const end=await page.evaluate(()=>({state:PalmBeatUI.game.state,stats:PalmBeatUI.game.stats,ast:JSON.stringify(project.rungs)}));assert.equal(end.state,'complete');assert.equal(end.stats.hits,notes.length);assert.equal(end.stats.misses,0);assert.equal(end.ast,ast);
 assert.deepEqual(end.stats.sorted,players===1?[2,2,0,0,1,0]:[4,3,2,2,2,0]);
 await page.locator('.pb-result [data-nav="home"]').click({force:true});await page.clock.runFor(60);
 for(const width of [320,390,768]){await page.setViewportSize({width,height:width===768?1024:844});await page.clock.runFor(30);assert.equal(await page.evaluate(()=>{const d=document.querySelector('#palm-beat');return d.scrollWidth<=d.clientWidth+1;}),true);if(width===390)await page.screenshot({path:`output/playwright/palm760-modes-${players}p-mobile.png`});}
 report.modes.push({players,hits:end.stats.hits,misses:0,sorted:end.stats.sorted,views:true,fullscreen:true,responsive:[320,390,768,1366]});console.log(JSON.stringify(report.modes.at(-1)));await context.close();
 }
 assert.deepEqual(report.errors,[]);fs.writeFileSync('output/playwright/palm760-modes-verification.json',JSON.stringify(report,null,2)+'\n');
 }catch(e){if(page&&!page.isClosed())await page.screenshot({path:'output/playwright/palm760-modes-failure.png'}).catch(()=>{});throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
