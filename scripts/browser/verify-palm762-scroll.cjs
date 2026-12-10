/* Exercise native scrolling in the lower E/S monitor, including real wheel/keyboard/touch input. */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs');
const Owner=require('../palm-beat-owner.cjs');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3000/';

(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});
  const report={url,checks:[],errors:[]};let page;
  try{
    const scroll=()=>page.locator('.palm-io-scroll');
    for(const width of [320,390,768,1366]){
      if(page)await page.close();
      page=await browser.newPage({viewport:{width,height:width<500?844:768},hasTouch:true,isMobile:width<500});
      page.on('pageerror',e=>report.errors.push(e.message));
      await page.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba Integración',equipo:'QA'});
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);
      await page.locator('#app-boot').waitFor({state:'hidden'});
      await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
      assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),Owner.buildOwnerProject({players:2})),true);
      await page.evaluate(()=>PalmBeatUI.ensureConfig());
      const cdp=await page.context().newCDPSession(page);
      for(const layout of ['ladder','plant','split','cabinet','ladder-game','plant-game','triple']){
        await page.locator('#palm-workspace-view').selectOption(layout);
        await page.locator('#palm-io-scope').selectOption('gloves');
        await page.locator('#palm-io-scope').selectOption('all');
        if(await page.locator('[data-dismiss-diagnostics]').isVisible())await page.locator('[data-dismiss-diagnostics]').click();
        await page.locator('#toast').waitFor({state:'hidden'});
        await scroll().scrollIntoViewIfNeeded();
        assert.equal(await page.evaluate(()=>['.palm-signal-pane>summary','.palm-io-tools'].every(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+10,r.y+r.height/2));})),true,'Game does not cover the E/S header or filters');
        const size=await scroll().evaluate(e=>({client:e.clientHeight,full:e.scrollHeight}));
        assert.ok(size.client>40&&size.full>size.client+100,`${width}/${layout}: bounded scroll area ${JSON.stringify(size)}`);
        let box=await scroll().boundingBox();
        if(width<500&&layout==='cabinet'){
          // Start a fresh touch gesture, without mixing it with a keyboard scroll animation.
          const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height*.65);
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
          for(let step=1;step<=6;step++){
            await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-step*10}]});
            await page.waitForTimeout(20);
          }
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          await page.waitForFunction(()=>document.querySelector('.palm-io-scroll').scrollTop>5);
          await page.waitForTimeout(350);
          assert.equal(await scroll().evaluate(e=>e.scrollWidth>e.clientWidth),true,'Narrow table has horizontal overflow');
          await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.wheel(500,0);
          await page.waitForFunction(()=>document.querySelector('.palm-io-scroll').scrollLeft>10);
          await page.waitForTimeout(350);
        }
        await page.mouse.move(box.x+Math.min(box.width/2,100),box.y+box.height/2);
        await page.mouse.wheel(0,300);
        await page.waitForFunction(()=>document.querySelector('.palm-io-scroll').scrollTop>20);
        const sticky=await page.locator('.palm-io-scroll th').first().boundingBox();
        assert.ok(Math.abs(sticky.y-box.y)<2,'Table header stays visible');
        if(width>=500){
          await page.waitForTimeout(350);
          await scroll().focus();const before=await scroll().evaluate(e=>e.scrollTop);await page.keyboard.press('PageDown');
          await page.waitForFunction(before=>document.querySelector('.palm-io-scroll').scrollTop>before+5,before);
          await page.waitForTimeout(350);
        }
        await page.mouse.wheel(0,10000);
        await page.waitForFunction(()=>{const e=document.querySelector('.palm-io-scroll');return e.scrollTop+e.clientHeight>=e.scrollHeight-2;});
        const last=await page.locator('.palm-io-scroll tbody tr').last().boundingBox();
        assert.ok(last.y+last.height<=box.y+box.height+2,'Last signal is reachable');
        assert.equal(await page.evaluate(()=>PalmBeatUI.presentation),layout);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No page overflow');
      }
      await page.screenshot({path:`output/playwright/palm762-scroll-${width}.png`});
      report.checks.push(`${width}px: seven layouts, wheel, final row and sticky table header${width<500?', touch and horizontal scrolling':', keyboard PageDown'}`);
      console.log('OK',report.checks.at(-1));
    }
    await page.locator('.palm-signal-pane>summary').click();
    await page.waitForFunction(()=>document.querySelector('.palm-signal-pane').clientHeight<=32);
    assert.equal(await scroll().isVisible(),false);
    await page.locator('.palm-signal-pane>summary').click();
    await page.locator('#palm-io-scope').selectOption('vibrators');
    assert.equal(await page.locator('.palm-io-scroll tbody tr').count(),4);
    await page.locator('#palm-io-scope').selectOption('results');
    assert.equal(await page.locator('.palm-io-scroll tbody tr').count(),4);
    assert.match(await scroll().textContent(),/GANAR/);
    await page.locator('#palm-io-scope').selectOption('all');
    await page.locator('#pb-fullscreen').click();
    await page.waitForFunction(()=>!!document.fullscreenElement);
    await scroll().focus();await page.keyboard.press('End');
    await page.waitForFunction(()=>{const e=document.querySelector('.palm-io-scroll');return e.scrollTop+e.clientHeight>=e.scrollHeight-2;});
    assert.equal(await page.evaluate(()=>PalmBeatUI.presentation),'triple');
    await page.evaluate(()=>document.exitFullscreen());
    report.checks.push('Collapse/reopen, category filters and fullscreen preserve native scrolling and the selected layout');
    assert.deepEqual(report.errors,[]);
    console.log(JSON.stringify(report));
    fs.writeFileSync('output/playwright/palm762-scroll-verification.json',JSON.stringify(report,null,2));
  }catch(error){if(page)await page.screenshot({path:'output/playwright/palm762-scroll-failure.png'}).catch(()=>{});throw error;}
  finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
