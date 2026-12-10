/* Separate private programs, simple sorter production scan. Disposable local browser storage. */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs');
const Owner=require('../palm-beat-owner.cjs'),Palm=require('../../public/palm-beat-model.js');
const base=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3100/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const report={url:base,modes:[],errors:[]};
 try{
  const context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block',reducedMotion:'reduce'});
  await context.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba modalidades',equipo:'QA'});
  const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base);
  await page.waitForFunction(()=>window.CODEGO_BRIDGE&&window.PalmBeatUI);
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const p=Owner.buildOwnerProject();p.recreation.palmBeat=Palm.normalizeSettings({...p.recreation.palmBeat,endless:false,levels:[{...Palm.DEFAULT_LEVELS[2],bpm:120,duration:9,lives:10,minScore:1,minAccuracy:100,windowMs:200,notes:[{beat:0,lanes:[0]},{beat:2,lanes:[1]},{beat:4,lanes:[0,1]},{beat:6,gesture:'pair',pairIndex:0,lanes:[0,1]},{beat:8,lanes:[2]},{beat:10,lanes:[3]},{beat:12,lanes:[0,1,2,3]}]}]});
  await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),p);
  await page.evaluate(()=>{PalmBeatUI.ensureConfig();PalmBeatUI.open();window.__sameLadder=JSON.stringify(project.rungs);});
  await page.clock.install({time:Date.now()});await page.clock.pauseAt(Date.now()+300);
  await page.evaluate(()=>PalmBeatMedia.Audio.prototype.clock=()=>performance.now());
  let previousRungs='';
  for(const players of [1,2]){
   const selected=Owner.buildOwnerProject({players});selected.recreation.palmBeat=Palm.normalizeSettings({...p.recreation.palmBeat,players});
   await page.locator('#pb-close').click({force:true});await page.clock.runFor(40);
   assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),selected),true);
   await page.evaluate(()=>{PalmBeatUI.ensureConfig();PalmBeatUI.open();window.__sameLadder=JSON.stringify(project.rungs);});await page.clock.runFor(40);
   const ast=JSON.stringify(selected.rungs);if(previousRungs)assert.notEqual(ast,previousRungs);previousRungs=ast;
   await page.locator(`[data-players="${players}"]`).click({force:true});await page.clock.runFor(40);
   assert.equal(await page.locator('.pb-player-names input').count(),players);
   assert.equal(await page.locator('.pb-player-gloves>span').count(),players*2);
   assert.match(await page.locator('.pb-player-mode-note').textContent(),players===1?/Una persona, dos guantes/:/Dos personas, dos guantes/);
   await page.screenshot({path:`output/playwright/palm700-${players}p-home.png`,animations:'disabled'});
   await page.locator('[data-nav="help"]').first().click({force:true});assert.match(await page.locator('.pb-mode-contract').textContent(),/Dos programas separados/);
   await page.locator('[data-nav="home"]').first().click({force:true});await page.locator('#pb-play').click({force:true});await page.clock.runFor(40);
   for(let n=0;n<1000;n++){if(await page.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;await page.clock.runFor(10);await new Promise(r=>setTimeout(r,20));}
   assert.equal(await page.evaluate(()=>PalmBeatUI.game?.state),'countdown',await page.locator('#pb-status').textContent());await page.clock.runFor(40);
   assert.equal(await page.evaluate(()=>engine.leerValor('%I1.4')),players===2);
   assert.equal(await page.locator('[data-pad]:not(:disabled)').count(),players*2);
   const notes=await page.evaluate(()=>PalmBeatUI.game.notes.map(n=>({at:n.at,lanes:n.lanes})));
   assert.equal(notes.length,players===1?5:7);
   for(const note of notes){
    const t=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));if(note.at-40>t)await page.clock.runFor(note.at-40-t);
    await page.locator('#pb-pause').focus();for(const lane of note.lanes)await page.keyboard.down(['a','s','k','l'][lane]);await page.clock.runFor(140);
    for(const lane of note.lanes)await page.keyboard.up(['a','s','k','l'][lane]);await page.clock.runFor(100);
   }
   const t=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));await page.clock.runFor(Math.max(0,9100-t));
   const state=await page.evaluate(()=>({state:PalmBeatUI.game.state,hits:PalmBeatUI.game.stats.hits,misses:PalmBeatUI.game.stats.misses,sameCode:JSON.stringify(project.rungs)===window.__sameLadder}));
   assert.equal(state.state,'complete');assert.equal(state.hits,notes.length);assert.equal(state.misses,0);assert.equal(state.sameCode,true);report.modes.push({players,...state});
   await page.locator('.pb-result [data-nav="home"]').click({force:true});await page.clock.runFor(40);
  }
  await page.setViewportSize({width:390,height:844});await page.clock.runFor(40);assert.equal(await page.evaluate(()=>{const d=document.querySelector('#palm-beat');return d.scrollWidth<=d.clientWidth+1;}),true);
  await page.screenshot({path:'output/playwright/palm700-players-mobile.png',animations:'disabled'});
  assert.deepEqual(report.errors,[]);fs.writeFileSync('output/playwright/palm700-players-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
