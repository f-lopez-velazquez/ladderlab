/* Read-only reproduction of Palm Beat workspace routes. Loads a PRIVATE local file through Abrir.
   NODE_PATH=.../@playwright/cli/node_modules node scripts/browser/verify-palm68.cjs [URL] [--audit]
   Disposable browser profile; no source edits, no hardware, no public solution. */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3100/';
const audit=process.argv.includes('--audit');
const out=path.resolve(__dirname,'../../output/playwright');fs.mkdirSync(out,{recursive:true});
const owner=path.resolve(__dirname,'../../private/PalmBeat-Propietario.ladder');
const report={url:base,file:'private/PalmBeat-Propietario.ladder',routes:[],issues:[],errors:[]};
let page;
async function state(label){
  const value=await page.evaluate(()=>{
    const d=document.querySelector('#palm-beat'),w=document.querySelector('#workspace-content');
    const hit=selector=>{const e=document.querySelector(selector),r=e?.getBoundingClientRect();if(!e||!r?.width||!r.height)return null;const x=Math.min(innerWidth-2,Math.max(2,r.x+r.width/2)),y=Math.min(innerHeight-2,Math.max(2,r.y+r.height/2)),top=document.elementFromPoint(x,y);return {selector,box:{x:r.x,y:r.y,width:r.width,height:r.height},visible:getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0,inert:e.inert,top:top?.tagName+'.'+top?.className,inside:!!top&&(e===top||e.contains(top))};};
    return {presentation:PalmBeatUI.presentation,layout:w.dataset.palmLayout,view:w.dataset.view,open:d.open,modal:d.matches(':modal'),docked:d.dataset.docked,game:PalmBeatUI.game?.state||null,hits:PalmBeatUI.game?.stats.hits||0,running,dialogs:[...document.querySelectorAll('dialog[open]')].map(e=>e.id),fullscreen:document.fullscreenElement?.tagName||null,ladder:hit('.ladder-pane'),plant:hit('.plant-pane'),gamePane:hit('.palm-game-pane'),canvas:hit('#palm-beat canvas'),mainSelector:hit('#palm-workspace-view')};
  });
  report.routes.push({label,...value});console.log(label,JSON.stringify(value));return value;
}
async function nativeSelect(selector,value){
  const n=page.locator(selector),values=await n.locator('option').evaluateAll(es=>es.map(e=>e.value)),index=values.indexOf(value);assert.ok(index>=0,'option '+value);
  await n.click({timeout:3000});await page.keyboard.press('Home');for(let i=0;i<index;i++)await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await page.waitForTimeout(180);
}
async function selectRoute(selector,value,label){
  try{await nativeSelect(selector,value);const s=await state(label);assert.equal(s.presentation,value);if(['triple','ladder-game','plant-game'].includes(value)){assert.ok(s.game==='paused'?s.gamePane?.inside:s.canvas?.inside,'El juego combinado debe recibir interacción');assert.ok(s.canvas.box.y>=0&&s.canvas.box.y+s.canvas.box.height<=768,'El canvas combinado debe caber en 1366×768');}return s;}catch(error){report.issues.push({label,error:error.message});console.log('ISSUE',label,error.message.split('\n')[0]);return null;}
}
async function showCabinet(){
  if(!await page.evaluate(()=>document.querySelector('#palm-beat').open))await page.locator('.pb-dock').click({timeout:3000});
  if(await page.evaluate(()=>PalmBeatUI.presentation==='focus'))await page.locator('#pb-fullscreen').click();
  if(await page.locator('#pb-presentation').isVisible())await nativeSelect('#pb-presentation','cabinet');
}
async function screenshot(name){await page.screenshot({path:path.join(out,'palm68-'+name+'.png'),animations:'disabled'});}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const ctx=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block',reducedMotion:'reduce'});
    await ctx.addInitScript(()=>{window.__codegoAutomation={nombre:'Prueba Palmas',equipo:'QA'};});
    page=await ctx.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base);
    await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE&&window.IdentityUI);await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
    await page.locator('#open-project').click();const chosen=page.waitForEvent('filechooser');await page.locator('#open-disk').click();await (await chosen).setFiles(owner);
    await page.waitForFunction(()=>project.recreation?.game==='palmbeat');await page.waitForTimeout(200);await state('Archivo privado abierto por Abrir → Disco');
    const triple=await selectRoute('#palm-workspace-view','triple','Menú principal → tres vistas en edición');await screenshot('triple-edit');
    if(triple&&!triple.ladder?.inside)report.issues.push({label:'Ladder edición',error:'El centro del panel Ladder no recibe interacción.'});
    if(triple&&!triple.plant?.inside)report.issues.push({label:'Planta edición',error:'El centro del panel Planta no recibe interacción.'});
    await selectRoute('#pb-presentation','cabinet','Cabina desde panel acoplado');
    await selectRoute('#palm-workspace-view','ladder-game','Menú principal mientras Sólo juego está abierto');
    await selectRoute('#pb-presentation','triple','Selector interno → tres vistas en edición');
    await selectRoute('#pb-presentation','ladder-game','Selector interno → Ladder + juego');
    await selectRoute('#pb-presentation','plant-game','Selector interno → Planta + juego');
    await showCabinet();await screenshot('home');
    await page.locator('#palm-beat .pb-header-actions [data-nav="help"]').click();await page.waitForSelector('.pb-learning-path');
    const hand=page.locator('[data-learn-input="0"]');await hand.scrollIntoViewIfNeeded();const hb=await hand.boundingBox();await page.mouse.move(hb.x+hb.width/2,hb.y+hb.height/2);await page.mouse.down();await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>engine.leerValor('%I0.0')),true);await page.mouse.up();await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>engine.leerValor('%I0.0')),false);
    await screenshot('learning');await page.locator('.pb-learn-actions [data-nav="connection"]').click();await page.waitForSelector('.pb-wire-guide');await screenshot('arduino');
    await page.locator('#pb-open-hardware').click();await page.waitForSelector('#hardware-dialog[open]');await page.locator('#hardware-dialog [data-close],#hardware-dialog #close-hardware').first().click();
    await page.locator('.pb-connect [data-nav="home"]').click();
    await page.locator('#pb-play').click();await page.waitForFunction(()=>PalmBeatUI.game?.state==='countdown',null,{timeout:30000});await page.locator('#pb-pause').click();await state('Pausa durante cuenta regresiva');
    await selectRoute('#pb-presentation','triple','Tres vistas durante pausa');await screenshot('triple-paused');
    if(await page.locator('#ladder-fit').isVisible())await page.locator('#ladder-fit').click({timeout:3000});await state('Ajustar Ladder real durante pausa');
    await selectRoute('#pb-presentation','cabinet','Cabina durante pausa');
    await page.locator('#pb-fullscreen').click();await page.waitForFunction(()=>!!document.fullscreenElement,null,{timeout:5000});await page.waitForTimeout(180);await state('Pantalla completa durante pausa');await screenshot('focus-paused');
    assert.equal(await page.locator('#pb-pause').isVisible(),true);assert.equal(await page.locator('#pb-retry').isVisible(),true);assert.equal(await page.locator('#pb-resume').isVisible(),true);
    await state('Controles de pausa y reinicio en pantalla completa');
    const resumeBox=await page.locator('#pb-resume').boundingBox();assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='pb-resume',{x:resumeBox.x+resumeBox.width/2,y:resumeBox.y+resumeBox.height/2}),true);
    await page.locator('#pb-fullscreen').click();await page.waitForTimeout(150);await selectRoute('#pb-presentation','triple','Tres vistas al salir de pantalla completa');
    await page.locator('#pb-pause').click();await page.waitForFunction(()=>PalmBeatUI.game?.state==='playing',null,{timeout:10000});await state('Reanudar en tres vistas');
    await selectRoute('#pb-presentation','ladder-game','Ladder + juego durante partida');
    await selectRoute('#pb-presentation','plant-game','Planta + juego durante partida');
    await screenshot('combined-playing');
    await page.locator('#pb-pause').click();const oldSeed=await page.evaluate(()=>PalmBeatUI.game.seed),retryAt=Date.now();await page.locator('#pb-overlay-retry').click();await page.waitForFunction(seed=>PalmBeatUI.game?.state==='countdown'&&PalmBeatUI.game.seed!==seed,oldSeed,{timeout:10000});report.cachedRetryMs=Date.now()-retryAt;report.newSeedAfterRetry=await page.evaluate(seed=>PalmBeatUI.game.seed!==seed,oldSeed);assert.ok(report.cachedRetryMs<3000,'El reintento validado debe reutilizar la comprobación');await state('Reintentar desde pausa');
    await page.locator('#pb-pause').click();const finishAt=Date.now();await page.locator('#pb-finish').click();await page.waitForSelector('.pb-result #pb-retry',{timeout:3000});report.resultDisplayMs=Date.now()-finishAt;await screenshot('result');assert.ok(report.resultDisplayMs<3000,'El resultado debe mostrarse sin esperar guardado pesado');
    const current=await state('Resultado de rutas');
    if(current.game==='idle')report.issues.push({label:'Cambio de disposición',error:'La partida terminó al cambiar disposición.'});
    await page.locator('.pb-result [data-nav="home"]').click();await page.waitForFunction(()=>!running,null,{timeout:2000});await showCabinet();
    await page.locator('.pb-home-links [data-settings]').click();await page.waitForSelector('#pb-save');await page.locator('#palm-beat summary').filter({hasText:'Identidad y pantalla de inicio'}).click();assert.equal(await page.locator('[data-cfg="style"]').isVisible(),true);assert.equal(await page.locator('[data-cfg="inputMode"]').isVisible(),true);
    await page.locator('#palm-beat summary').filter({hasText:'Ritmo infinito'}).click();await page.locator('[data-cfg="levels.0.lives"]').fill('1');await page.locator('#pb-save').click();await page.waitForFunction(()=>project.recreation.palmBeat.levels[0].lives===1);report.configurationSavedAfterGameOver=true;
    await page.locator('[data-nav="home"]').filter({hasText:'Volver al juego'}).click();
    await page.locator('#pb-play').click();await page.waitForFunction(()=>PalmBeatUI.game?.state==='countdown',null,{timeout:10000});
    await page.evaluate(()=>{window.__automaticResult=null;const original=PalmBeatUI.game._emit;PalmBeatUI.game._emit=function(type,...args){if(type==='gameover')window.__automaticResult={at:performance.now(),observed:null};return original.call(this,type,...args);};const observer=new MutationObserver(()=>{if(window.__automaticResult&&!window.__automaticResult.observed&&document.querySelector('.pb-result #pb-retry')){window.__automaticResult.observed=performance.now();observer.disconnect();}});observer.observe(document.querySelector('#palm-beat'),{subtree:true,childList:true});});
    await page.waitForSelector('.pb-result #pb-retry',{timeout:15000});report.automaticResultMs=await page.evaluate(()=>window.__automaticResult.observed-window.__automaticResult.at);assert.ok(report.automaticResultMs<500,'El Game Over automático debe pintarse enseguida');await screenshot('automatic-result');
    await page.locator('.pb-result [data-nav="home"]').click();await page.waitForFunction(()=>!running,null,{timeout:2000});await showCabinet();await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);await screenshot('mobile');
    const mobile=await page.evaluate(()=>{const d=document.querySelector('#palm-beat');return {scroll:d.scrollWidth,width:d.clientWidth,viewport:innerWidth};});report.mobile=mobile;assert.ok(mobile.scroll<=mobile.width+1,'La vista móvil no debe desbordarse');
    fs.writeFileSync(path.join(out,'palm68-verification.json'),JSON.stringify(report,null,2)+'\n');
    if(!audit){assert.deepEqual(report.issues,[]);assert.deepEqual(report.errors,[]);}
    console.log('DONE verify-palm68',JSON.stringify({routes:report.routes.length,issues:report.issues,errors:report.errors}));
  }catch(error){if(page&&!page.isClosed())await screenshot('failure').catch(()=>{});fs.writeFileSync(path.join(out,'palm68-verification.json'),JSON.stringify(report,null,2)+'\n');console.error('FALLO verify-palm68:',error.stack||error);process.exitCode=1;}
  finally{await browser.close();}
})();
