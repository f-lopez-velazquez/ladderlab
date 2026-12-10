/* Settings must be reachable from the actual student activity in every game
   layout, with no jump to cabinet and no privileged script navigation. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3119/',label=process.env.CODEGO_VERIFY_LABEL||'local',repro=process.env.CODEGO_REPRO==='1';
const artifact=n=>`output/playwright/palm7131-${label}-${n}`;
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'}),report={url,checks:[],errors:[],views:[]};let page;const ok=s=>{report.checks.push(s);console.log('OK',s);};
try{page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});page.on('pageerror',e=>report.errors.push(e.message));await page.addInitScript(()=>window.__codegoAutomation={nombre:'Acceso alumno',equipo:'QA'});await page.goto(url);await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});
 const openActivity=async players=>{await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());});await page.locator('#open-arcade').click();await page.locator(`[data-game="palmbeat-${players}p"]`).click();await page.waitForFunction(()=>document.querySelector('#palm-beat')?.open);};
 await openActivity(1);
 if(repro){for(const layout of ['cabinet','ladder-game','plant-game','triple']){await page.locator('#palm-workspace-view').selectOption(layout);const n=await page.locator('#palm-beat [data-settings]:visible').count();report.views.push({layout,settings:n});}await page.screenshot({path:artifact('before.png')});console.log(JSON.stringify(report));fs.writeFileSync(artifact('before.json'),JSON.stringify(report,null,2));return;}
 for(const players of [1,2]){
  if(players===2)await openActivity(players);
  const original=await page.evaluate(()=>({rungs:JSON.stringify(project.rungs),pins:Object.fromEntries(Object.entries(project.tablaMapeo).map(([a,s])=>[a,s.pin]))}));
  for(const width of [320,390,768,1366]){await page.setViewportSize({width,height:900});
   for(const layout of ['cabinet','ladder-game','plant-game','triple']){
    await page.locator('#palm-workspace-view').selectOption(layout);const settings=page.locator('#pb-settings');await settings.waitFor({state:'visible'});
    // The content may be far down; the header action remains visible without
    // scrolling that content or changing the workspace layout.
    await page.locator('#palm-beat .pb-content').evaluate(e=>e.scrollTop=e.scrollHeight);
    assert.equal(await settings.evaluate(e=>{const r=e.getBoundingClientRect(),d=document.querySelector('#palm-beat').getBoundingClientRect();return r.width>=44&&r.height>=32&&r.left>=d.left-1&&r.right<=d.right+1&&r.top>=d.top-1&&r.bottom<=d.bottom+1;}),true,players+'P '+width+' '+layout);
    assert.equal(await page.locator('#palm-beat [data-settings]:visible').count(),1);
    if(width===390||width===1366)await settings.click();else{await settings.focus();await page.keyboard.press('Enter');}await page.waitForFunction(()=>document.querySelector('#palm-beat').dataset.tab==='teacher');assert.equal(await page.locator('#palm-workspace-view').inputValue(),layout);
    assert.equal(await page.locator('.pb-clap-setting').getAttribute('open'),'');assert.equal(await page.locator('[data-cfg=pairControl]').isVisible(),true);assert.equal(await page.locator('[data-cfg=pairControl]').inputValue(),'buttons');
    assert.equal(await page.locator('#palm-beat').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
    if(layout==='triple')assert.equal(await page.evaluate(()=>{const p=document.querySelector('.plant-pane').getBoundingClientRect(),g=document.querySelector('.palm-game-pane').getBoundingClientRect();return g.top>=p.bottom-1;}),true,'Plant and game occupy different rows');
    if(players===1&&width===390&&layout==='ladder-game')await page.screenshot({path:artifact('mobile-settings.png')});
    report.views.push({players,width,layout,settingsReachable:true,method:width===390||width===1366?'pointer':'keyboard'});
await page.locator('#palm-beat [data-nav=home]').first().click();
   }
  }
  const changed=await page.evaluate(()=>({rungs:JSON.stringify(project.rungs),pins:Object.fromEntries(Object.entries(project.tablaMapeo).map(([a,s])=>[a,s.pin]))}));assert.deepEqual(changed,original);
 }
 ok('Student 1P/2P: 32 width/layout combinations expose one header Settings button, reachable by pointer/keyboard and opening applause in the same layout');
 // Save the requested option from the combined view, then ordinary reload.
 await page.setViewportSize({width:1366,height:900});await page.locator('#palm-workspace-view').selectOption('ladder-game');await page.locator('#pb-settings').click();await page.locator('[data-cfg=pairControl]').selectOption('dedicated');await page.locator('#pb-save').click();await page.locator('#palm-beat [data-nav=home]').first().click();await page.reload();await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 // The app restores the student's selected project; select the game layout via
 // the actual picker if reload restored an editor-only view.
 await page.locator('#palm-workspace-view').selectOption('ladder-game');await page.locator('#pb-settings').click();assert.equal(await page.locator('[data-cfg=pairControl]').inputValue(),'dedicated');ok('Applause selection persists across normal reload and can be reopened from Ladder + game');await page.locator('#palm-beat [data-nav=home]').first().click();
 for(const width of [320,1366]){await page.setViewportSize({width,height:900});for(const layout of ['cabinet','ladder-game','plant-game','triple']){await page.locator('#palm-workspace-view').selectOption(layout);await page.locator('#pb-fullscreen').click();await page.waitForFunction(()=>!!document.fullscreenElement);await page.locator('#pb-settings').click();assert.equal(await page.locator('#palm-workspace-view').inputValue(),layout);assert.equal(await page.locator('[data-cfg=pairControl]').isVisible(),true);assert.equal(await page.locator('#palm-beat').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);if(width===320&&layout==='triple')await page.screenshot({path:artifact('fullscreen-mobile.png')});await page.locator('#palm-beat [data-nav=home]').first().click();await page.locator('#pb-fullscreen').click();await page.waitForFunction(()=>!document.fullscreenElement);}}
 ok('Native fullscreen: Settings and applause stay usable in all four layouts at 320/1366 px');
 await page.setViewportSize({width:1366,height:900});await page.locator('#palm-workspace-view').selectOption('ladder-game');await page.screenshot({path:artifact('desktop-home.png')});assert.deepEqual(report.errors,[]);fs.writeFileSync(artifact('report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({url,checks:report.checks,views:report.views.length,errors:report.errors}));
}catch(e){await page?.screenshot({path:artifact('failure.png')}).catch(()=>{});throw e;}finally{await browser.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1;});
