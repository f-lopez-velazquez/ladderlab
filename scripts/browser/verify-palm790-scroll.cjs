const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=process.argv.find(v=>/^http/.test(v))||'http://localhost:3000/',label=process.env.CODEGO_VERIFY_LABEL||'local';
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true}),report={url,cases:[],errors:[]};let page;
 try{for(const width of[320,390,768,1366]){
  page=await browser.newPage({viewport:{width,height:width<500?844:650},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});page.on('pageerror',e=>report.errors.push(e.message));await page.addInitScript(()=>window.__codegoAutomation={nombre:'Verificación scroll',equipo:'QA'});await page.goto(url);await page.waitForFunction(()=>window.PalmBeatUI);await page.locator('#app-boot').waitFor({state:'hidden'});await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  for(const players of[1,2]){
   await page.evaluate(async players=>{await CODEGO_BRIDGE.cargarProgramaLadder(LadderArcade.make(`palmbeat-${players}p`));PalmBeatUI.ensureConfig();PalmBeatUI.open('home','cabinet');},players);
   if(await page.locator('[data-dismiss-diagnostics]').isVisible())await page.locator('[data-dismiss-diagnostics]').click();
   for(const layout of['cabinet','ladder-game','plant-game','triple']){
    await page.evaluate(layout=>PalmBeatUI.present(layout),layout);const content=page.locator('#palm-beat .pb-content');
    const stats=await content.evaluate(e=>({height:e.clientHeight,scroll:e.scrollHeight}));assert.ok(stats.height>0);assert.equal(await content.getAttribute('tabindex'),'0');
    const box=await content.boundingBox();await page.mouse.move(box.x+box.width*.25,box.y+Math.min(box.height-10,box.height*.5));await page.mouse.wheel(0,2500);await page.waitForTimeout(320);
    let position=await content.evaluate(e=>e.scrollTop);if(stats.scroll>stats.height+2)assert.ok(position>0,`${width}/${players}/${layout}: wheel must move the menu`);
    await content.focus();await page.keyboard.press('End');await page.waitForTimeout(320);const reach=await page.evaluate(()=>{const c=document.querySelector('#palm-beat .pb-content'),targets=[...c.querySelectorAll('.pb-home-links,.pb-home-tip,.pb-home-ranking>.pb-text-button,[data-nav="help"]')],a=c.getBoundingClientRect(),b=targets.map(e=>e.getBoundingClientRect()).filter(r=>r.height>0).sort((a,b)=>b.bottom-a.bottom)[0];return{top:c.scrollTop,max:c.scrollHeight-c.clientHeight,targetTop:b.top,targetBottom:b.bottom,bottom:a.bottom};});assert.ok(reach.targetTop>=box.y-2&&reach.targetTop<reach.bottom,JSON.stringify({width,players,layout,reach}));
    await page.keyboard.press('Home');await page.waitForTimeout(250);assert.equal(await content.evaluate(e=>e.scrollTop),0);
    if(width<500&&layout==='cabinet'&&players===2&&stats.scroll>stats.height){const cdp=await page.context().newCDPSession(page),x=Math.round(box.x+box.width*.25),y=Math.round(box.y+box.height*.65);await page.waitForTimeout(350);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let n=1;n<=6;n++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-n*10}]});await page.waitForTimeout(25);}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(350);assert.ok(await content.evaluate(e=>e.scrollTop)>0,'Touch must scroll the home menu');await cdp.detach();}
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    if(layout==='cabinet'&&players===2){await content.focus();await page.keyboard.press('End');await page.waitForTimeout(250);await page.screenshot({path:`output/playwright/palm790-${label}-scroll-${width}.png`});}
    if(layout==='cabinet'&&players===2){await page.locator('#pb-fullscreen').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='workspace-content');await content.focus();await page.keyboard.press('End');await page.waitForTimeout(350);const full=await content.evaluate(e=>({top:e.scrollTop,max:e.scrollHeight-e.clientHeight}));assert.ok(Math.abs(full.top-full.max)<=2,JSON.stringify(full));await page.screenshot({path:`output/playwright/palm790-${label}-home-fullscreen-${width}.png`});await page.locator('#pb-fullscreen').click();await page.waitForFunction(()=>!document.fullscreenElement);}
    report.cases.push({width,players,layout,wheel:true,keyboard:true});
   }
  }
  await page.close();page=null;
 }
 assert.deepEqual(report.errors,[]);console.log(JSON.stringify({url,cases:report.cases.length,errors:report.errors}));fs.writeFileSync(`output/playwright/palm790-${label}-scroll.json`,JSON.stringify(report,null,2));
 }catch(error){await page?.screenshot({path:`output/playwright/palm790-${label}-scroll-failure.png`}).catch(()=>{});throw error;}finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
