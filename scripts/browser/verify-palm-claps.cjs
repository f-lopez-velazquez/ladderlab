/* Palm Beat 7.0: real palm/pair controls and the existing Ladder/plant/game workspace.
   NODE_PATH=.../@playwright/cli/node_modules node scripts/browser/verify-palm-claps.cjs [URL]
   A private solved project is loaded only in a disposable browser profile; never published. */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Owner=require('../palm-beat-owner.cjs');
const Palm=require('../../public/palm-beat-model.js');
const base=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3100/';
const output=path.resolve(__dirname,'../../output/playwright');fs.mkdirSync(output,{recursive:true});
const summary={url:base,checks:[],screenshots:[]};
const checked=name=>{summary.checks.push(name);console.log('OK',name);};
let fake=false;
function program(pairControl='buttons'){
  const p=Owner.buildOwnerProject({players:2}),notes=[];
  for(let i=0;i<4;i++)notes.push({beat:notes.length*2,gesture:'clap',lanes:[i]});
  for(const lanes of [[0,1],[0,1,2],[0,1,2,3]])notes.push({beat:notes.length*2,gesture:'clap',lanes});
  Palm.PAIRS.forEach((lanes,pairIndex)=>notes.push({beat:notes.length*2,gesture:'pair',pairIndex,lanes}));
  p.recreation.palmBeat=Palm.normalizeSettings({...p.recreation.palmBeat,endless:false,inputMode:'keyboard',motion:false,entranceMotion:false,
    levels:[{...Palm.DEFAULT_LEVELS[2],name:'Palmas y seis parejas · QA',bpm:120,duration:22,lives:20,minScore:1,minAccuracy:100,windowMs:300,syncMs:150,notes}]});
  return p;
}
async function screenshot(page,name){await page.screenshot({path:path.join(output,'palm700-'+name+'.png'),animations:'disabled'});summary.screenshots.push('output/playwright/palm700-'+name+'.png');}
async function load(page,p){
  const closed=page.evaluate(()=>new Promise(resolve=>{const d=document.querySelector('#palm-beat');if(!d?.open)return resolve();d.addEventListener('close',resolve,{once:true});d.close();}));
  if(fake)await page.clock.runFor(40);await closed;
  assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),p),true);
  await page.evaluate(()=>{PalmBeatUI.ensureConfig();setView('plant');});await page.locator('.pb-dock').click({force:true});
  if(fake)await page.clock.runFor(40);
}
async function start(page){
  await page.locator('#pb-play').click({force:true});
  await page.clock.runFor(80);
  for(let n=0;n<1000;n++){if(await page.evaluate(()=>PalmBeatUI.game?.state==='countdown'))break;await page.clock.runFor(10);await new Promise(r=>setTimeout(r,20));}
  assert.equal(await page.evaluate(()=>PalmBeatUI.game?.state),'countdown',await page.locator('#pb-status').textContent());await page.clock.runFor(60);
}
async function to(page,time){const t=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));if(time>t)await page.clock.runFor(time-t);}
async function layout(page,value){
  const before=await page.evaluate(()=>({hits:PalmBeatUI.game.stats.hits,state:PalmBeatUI.game.state,time:PalmBeatUI.game.time(performance.now())}));
  await page.locator('#pb-presentation').selectOption(value);await page.clock.runFor(60);
  const after=await page.evaluate(()=>({hits:PalmBeatUI.game.stats.hits,state:PalmBeatUI.game.state,time:PalmBeatUI.game.time(performance.now()),presentation:PalmBeatUI.presentation,open:document.querySelector('#palm-beat').open,layout:document.querySelector('#workspace-content').dataset.palmLayout,docked:document.querySelector('#palm-beat').dataset.docked}));
  assert.equal(after.hits,before.hits);assert.equal(after.state,before.state);assert.ok(after.time>=before.time);assert.equal(after.presentation,value);assert.equal(after.open,true);
  if(['triple','ladder-game','plant-game'].includes(value)){assert.equal(after.layout,value);assert.equal(after.docked,'true');assert.equal(await page.locator('.palm-game-pane #palm-beat').count(),1);}
  return after;
}
async function strike(page,note,touch=false){
  await page.locator('#pb-pause').focus();
  const session=touch?await page.context().newCDPSession(page):null;
  if(note.gesture==='pair'){
    if(touch){const details=page.locator('.pb-pair-controls');if(await details.getAttribute('open')===null)await details.locator('summary').click({force:true});const button=page.locator(`[data-pair="${note.pairIndex}"]`);await button.scrollIntoViewIfNeeded();const b=await button.boundingBox();assert.ok(b);await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:1}]});}
    else await page.keyboard.down(String(note.pairIndex+1));
  }else{
    const keys=await page.evaluate(()=>PalmBeatUI.config.keys);for(const lane of note.lanes)await page.keyboard.down(keys[lane]);
  }
  await page.clock.runFor(140);
  if(note.gesture==='pair'){
    if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up(String(note.pairIndex+1));
  }else{const keys=await page.evaluate(()=>PalmBeatUI.config.keys);for(const lane of note.lanes)await page.keyboard.up(keys[lane]);}
  if(session)await session.detach();await page.clock.runFor(100);
}
async function finish(page,notes,withLayouts=false){
  for(let i=0;i<notes.length;i++){
    const n=notes[i];await to(page,n.at-40);
    if(withLayouts&&i===5)await screenshot(page,'claps');
    if(withLayouts&&n.gesture==='pair'&&n.pairIndex===1)await screenshot(page,'pair');
    await strike(page,n,n.gesture==='pair'&&n.pairIndex%2===1);
    const got=await page.evaluate(id=>PalmBeatUI.game.notes.find(n=>n.id===id),n.id);assert.equal(got.status,'hit',JSON.stringify(got));
    if(withLayouts&&i===0){
      await layout(page,'triple');
      assert.equal(await page.locator('.ladder-pane').isVisible(),true);assert.equal(await page.locator('.plant-pane').isVisible(),true);
      assert.equal(await page.evaluate(()=>document.querySelector('.ladder-pane')===window.__palmOriginalLadder),true);
      assert.equal(await page.locator('iframe').count(),0);await screenshot(page,'triple');
      await layout(page,'ladder-game');assert.equal(await page.locator('.ladder-pane').isVisible(),true);assert.equal(await page.locator('.plant-pane').isVisible(),false);
      await layout(page,'plant-game');assert.equal(await page.locator('.plant-pane').isVisible(),true);assert.equal(await page.locator('.ladder-pane').isVisible(),false);
      await layout(page,'cabinet');
      checked('Tres disposiciones reutilizan editor y planta reales sin iframe ni reiniciar puntuación/tiempo');
    }
    if(withLayouts&&i===2){
      await page.locator('#pb-pause').click({force:true});await page.clock.runFor(30);assert.equal(await page.evaluate(()=>PalmBeatUI.game.state),'paused');
      const frozen=await page.evaluate(()=>PalmBeatUI.game.time(performance.now()));
      await layout(page,'ladder-game');await page.locator('#ladder-fit').click({force:true});await page.clock.runFor(200);assert.equal(await page.evaluate(()=>PalmBeatUI.game.time(performance.now())),frozen);
      await layout(page,'cabinet');await page.locator('#pb-pause').click({force:true});await page.clock.runFor(30);
      await page.locator('#pb-fullscreen').click({force:true});await page.clock.runFor(100);
      await page.waitForFunction(()=>!!document.fullscreenElement,null,{timeout:5000});
      assert.equal(await page.evaluate(()=>document.fullscreenElement.tagName),'HTML');
      assert.equal(await page.locator('#palm-beat .pb-top').isVisible(),true);assert.equal(await page.locator('#pb-pause').isVisible(),true);
      const canvas=await page.locator('#palm-beat canvas').boundingBox();assert.ok(canvas&&canvas.width>900&&canvas.height>200,JSON.stringify(canvas));
      assert.equal(await page.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('#palm-beat'),{x:canvas.x+canvas.width/2,y:canvas.y+canvas.height/2}),true,'el canvas debe estar pintado sobre el editor en pantalla completa');
      await screenshot(page,'focus');
      await page.locator('#pb-fullscreen').click({force:true});await page.clock.runFor(40);assert.equal(await page.evaluate(()=>PalmBeatUI.presentation),'cabinet');
      checked('Pausa conserva reloj con editor real; pantalla completa muestra sólo partida y regresa sin perder avance');
    }
  }
  await to(page,22200);const state=await page.evaluate(()=>({state:PalmBeatUI.game.state,stats:PalmBeatUI.game.stats,error:PalmBeatUI.game.lastError}));
  assert.equal(state.state,'complete',JSON.stringify(state));assert.equal(state.stats.hits,13);assert.equal(state.stats.misses,0);assert.equal(state.stats.precision,100);return state;
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});let page;
  try{
    const context=await browser.newContext({viewport:{width:1920,height:1080},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
    await context.addInitScript(()=>{window.__codegoAutomation={nombre:'Prueba Palmas',equipo:'QA'};});
    page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base);await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE&&window.IdentityUI);
    await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());window.__palmOriginalLadder=document.querySelector('.ladder-pane');});
    await page.clock.install({time:Date.now()});await page.clock.pauseAt(Date.now()+300);fake=true;
    await page.evaluate(()=>{PalmBeatMedia.Audio.prototype.clock=()=>performance.now();});
    await load(page,program());await start(page);
    assert.equal(await page.locator('.pb-palm-icon').count(),4);
    const notes=await page.evaluate(()=>PalmBeatUI.game.notes.map(n=>({id:n.id,at:n.at,lanes:n.lanes,gesture:n.gesture,pairIndex:n.pairIndex})));
    const normal=await finish(page,notes,true);summary.buttons=normal;checked('Cuatro palmas individuales, 2/3/4 simultáneas y seis parejas ganan con teclado y toques reales');
    await load(page,program());await page.setViewportSize({width:390,height:844});await page.clock.runFor(60);await screenshot(page,'mobile');
    const bounds=await page.evaluate(()=>{const d=document.querySelector('#palm-beat');return {scroll:d.scrollWidth,width:d.clientWidth};});
    assert.ok(bounds.scroll<=bounds.width+1,'desbordamiento móvil: '+JSON.stringify(bounds));checked('Vista móvil390 sin desbordamiento horizontal');
    assert.deepEqual(errors,[]);summary.errors=errors;
    fs.writeFileSync(path.join(output,'palm700-claps-verification.json'),JSON.stringify(summary,null,2)+'\n');console.log('OK verify-palm-claps',JSON.stringify(summary));
  }catch(error){if(page&&!page.isClosed())await page.screenshot({path:path.join(output,'palm700-failure.png')}).catch(()=>{});console.error('FALLO verify-palm-claps:',error.stack||error);process.exitCode=1;}
  finally{await browser.close();}
})();
