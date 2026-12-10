/* Read-only production checks, using disposable browser storage. */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Owner=require('../palm-beat-owner.cjs');
const {version}=require('../../package.json');
const urls=process.argv.filter(a=>/^https?:/.test(a));if(!urls.length)urls.push('https://study-do.web.app/','https://zolvek.com.mx/productos/codego-industrial/app/');
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});const report=[];
  try{for(const [index,url]of urls.entries()){
    const context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'allow',reducedMotion:'reduce'});
    await context.addInitScript(()=>window.__codegoAutomation={nombre:'Verificación Palm Beat',equipo:'QA de publicación'});
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    const response=await page.goto(url);assert.equal(response.status(),200);
    await page.waitForFunction(()=>window.PalmBeatUI&&window.IdentityUI&&window.DialogKit);
    await page.locator('#open-arcade').click();await page.locator('[data-game="palmbeat-2p"]').click();
    await page.waitForFunction(()=>document.querySelector('#palm-beat')?.open);
    await page.locator('#palm-workspace-view').selectOption('cabinet');
    assert.equal(await page.evaluate(()=>PalmBeatUI.config.endless),true);
    assert.equal(await page.evaluate(()=>CODEGO_BRIDGE.obtenerEstado().project.rungs.flatMap(r=>r.elementos||[]).length),0);
    await page.locator('#pb-play').click();await page.locator('#pb-test-results').waitFor();
    assert.match(await page.locator('#pb-test-results').textContent(),/REVISAR/);
    assert.equal(await page.evaluate(()=>CodeGO.running),false);
    await page.locator('[data-nav="home"]').first().click();assert.equal(await page.locator('#pb-home-top6 li').count(),6);await page.locator('[data-settings]').first().click();await page.locator('#palm-beat summary').filter({hasText:'Identidad y pantalla de inicio'}).click();await page.locator('[data-cfg="style"]').selectOption('neon');await page.locator('[data-nav="home"]').first().click();
    assert.equal(await page.evaluate(()=>PalmBeatUI.config.players),2);assert.equal(await page.evaluate(()=>PalmBeatUI.config.style),'neon');
    await page.screenshot({path:path.resolve('output/playwright/palmbeat-live-'+index+'.png')});
    await page.locator('#pb-close').click();
    await page.waitForFunction(async()=>{await navigator.serviceWorker.ready;return !!navigator.serviceWorker.controller;},null,{timeout:60000});
    const cacheCount=await page.evaluate(async release=>{const cache=(await caches.keys()).find(k=>k.endsWith(release));if(!cache)return 0;return(await(await caches.open(cache)).keys()).length;},version);assert.ok(cacheCount>=190);
    await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);
    await page.locator('#palm-workspace-view').selectOption('cabinet');await page.waitForFunction(()=>document.querySelector('#palm-beat').open);
    assert.equal(await page.evaluate(()=>PalmBeatUI.config.endless),true);
    await page.locator('#pb-close').click();await page.waitForTimeout(80);
    assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),Owner.buildOwnerProject()),true);
    await page.evaluate(()=>{PalmBeatUI.ensureConfig();PalmBeatUI.open();});
    await page.locator('#palm-workspace-view').selectOption('cabinet');
    await page.locator('#pb-play').click();await page.waitForFunction(()=>PalmBeatUI.game?.state==='countdown',null,{timeout:30000});
    await page.locator('#pb-pause').click();assert.equal(await page.evaluate(()=>PalmBeatUI.game.state),'paused');
    await page.locator('#pb-finish').click();await page.waitForFunction(()=>PalmBeatMedia.loadRecords().length>0);
    await page.evaluate(()=>{const last=PalmBeatMedia.loadRecords()[0];for(let i=0;i<8;i++)PalmBeatMedia.addRecord({...last,id:'home-rank-qa-'+i,names:['Equipo '+i,'QA'],score:1000000+i});});
    await page.locator('.pb-result [data-nav="home"]').click();
    await page.waitForFunction(()=>document.querySelector('#pb-home-top6 li b')?.textContent==='1,000,007');
    assert.deepEqual(await page.locator('#pb-home-top6 li b').allTextContents(),[1000007,1000006,1000005,1000004,1000003,1000002].map(n=>n.toLocaleString('es-MX')));
    assert.deepEqual(errors,[]);
    await context.setOffline(false);report.push({url,status:response.status(),version,endless:true,blankLadderBlocked:true,neonTwoPlayers:true,offlineReload:true,offlineWorkerStart:true,homeTopSixSorted:true,cachedResources:cacheCount,pageErrors:errors});
    console.log(JSON.stringify(report.at(-1)));await context.close();
  }}finally{await browser.close();}
  fs.writeFileSync('output/playwright/palmbeat-live-verification.json',JSON.stringify(report,null,2)+'\n');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
