// Run with Playwright CLI in a disposable browser profile at the editor URL.
async(page)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const assert=(ok,text)=>{if(!ok)throw Error(text);};
  await page.reload();await page.waitForFunction(()=>window.ArcadeUI&&window.PracticePlant);
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const kinds=await page.evaluate(()=>Object.keys(LadderArcade.GAMES));let steps=0;
  for(const kind of kinds){
    await page.setViewportSize({width:1366,height:1000});
    await page.evaluate(async k=>{await loadProject(LadderArcade.make(k));setView('plant');ArcadeUI.openStudio('guide');},kind);
    const g=page.locator('#arcade-guide-demo');await g.locator('.demo-step-select').waitFor();
    const before=await page.evaluate(()=>JSON.stringify(project));
    const r=await page.evaluate(async k=>(await fetch(`practicas/arcade-${k}-demo.json`)).json(),kind);
    for(const[i,c]of r.cues.entries()){
      await g.locator('.demo-step-select').selectOption(String(i));
      assert(await g.locator('.demo-expected').textContent()===c.expected,kind+' explanation');
      const values=await g.locator('.demo-value.on').evaluateAll(ns=>ns.map(n=>n.dataset.demoAddress).sort());
      assert(JSON.stringify(values)===JSON.stringify(r.frames[c.at/100].on.slice().sort()),kind+' bits');
      for(const o of r.plant.filter(o=>['game_track','game_gate','game_cell','score_display'].includes(o.type))){
        const f=r.frames[c.at/100],el=g.locator('#demo-'+o.id);
        if(o.type==='game_track'||o.type==='game_gate')assert(Number(await el.evaluate(n=>n.style.getPropertyValue('--arcade-progress')))===f.states[o.id].position,kind+' movement');
        if(o.type==='score_display')assert(Number(await el.locator('.score-value').textContent())===(f.counts[o.address]||0),'Score');
        if(o.type==='game_cell')assert(await el.locator('.game-mark').textContent()===(f.on.includes(o.xAddress)?'×':f.on.includes(o.oAddress)?'○':''),'Cell mark');
      }
      steps++;
    }
    assert(await page.evaluate(()=>JSON.stringify(project))===before,kind+' altered project');
    assert(await page.evaluate(()=>project.rungs.every(r=>!r.elementos.length)),kind+' public solution leak');
    for(const width of [1366,390,320]){
      await page.setViewportSize({width,height:1000});await page.waitForTimeout(100);
      await g.locator('.demo-step-select').selectOption(kind==='horses'?'14':'3');
      await g.locator('.demo-viewport').scrollIntoViewIfNeeded();
      assert(!await page.evaluate(()=>{const d=document.querySelector('#arcade-studio');return d.scrollWidth>d.clientWidth+1;}),kind+' dialog overflow '+width);
      assert(await g.locator('.demo-viewport').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1),kind+' cropped scene '+width);
      if(['horses','reactor'].includes(kind)&&width!==320)await page.screenshot({path:`output/playwright/arcade556-${kind}-${width}.png`});
    }
    await page.locator('#arcade-studio [data-tab=signals]').click();
    assert(await page.locator('#arcade-guide-demo').count()===0,'Replay not removed');
    await page.locator('#arcade-studio [data-tab=guide]').click();await g.locator('.demo-step-select').waitFor();
    await g.locator('[data-demo=play]').click();await page.keyboard.press('Escape');
  }
  await page.setViewportSize({width:1366,height:900});
  assert(!errors.length,'Runtime errors before injected checks: '+errors.join('; '));
  await page.evaluate(()=>window.dispatchEvent(new ErrorEvent('error',{message:'ResizeObserver loop completed with undelivered notifications.'})));
  assert(await page.locator('#diagnostics-summary').textContent()==='1 avisos','Resize warning classification');
  await page.locator('[data-dismiss-diagnostics]').click();
  assert(!await page.locator('#diagnostics-panel').evaluate(n=>n.open),'Close button');
  await page.evaluate(()=>window.dispatchEvent(new ErrorEvent('error',{message:'ResizeObserver loop completed with undelivered notifications.'})));
  assert(!await page.locator('#diagnostics-panel').evaluate(n=>n.open),'Duplicate warning reopened panel');
  await page.evaluate(()=>LadderDiagnostics.reportRuntime('test-only','Error nuevo de prueba','Solución de prueba'));
  assert(await page.locator('#diagnostics-panel').evaluate(n=>n.open),'New issue not visible');
  assert(await page.locator('#diagnostics-summary').textContent()==='1 errores','Empty project counted as runtime error');
  await page.locator('[data-dismiss-diagnostics]').focus();await page.keyboard.press('Escape');
  assert(!await page.locator('#diagnostics-panel').evaluate(n=>n.open),'Escape close');
  await page.evaluate(()=>{LadderDiagnostics.clearRuntime('test-only');LadderDiagnostics.clearRuntime('browser-layout');ladderStudio.diagnose();});
  assert(await page.locator('#diagnostics-summary').textContent()==='Ladder por programar','Empty project label');
  return {games:kinds.length,steps,widths:[1366,390,320],signals:true,movement:true,marks:true,scores:true,projectIntact:true,closeButton:true,escape:true,warningDedup:true,actualRuntimeErrors:errors};
}
