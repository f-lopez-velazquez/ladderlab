async (page) => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:3012/');
  await page.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k)});
  await page.reload(); await page.setViewportSize({width:1440,height:1000});
  const check=(v,m)=>{if(!v)throw new Error(m)};
  const games=['gato','simon','targets','reflex','race','memory','vault'];
  for(const game of games){
    await page.locator('#open-arcade').click();
    await page.locator(`[data-game="${game}"]`).click();
    const state=await page.evaluate(()=>({game:project.recreation.game,nodes:project.rungs.reduce((n,r)=>n+r.elementos.length+r.ramaParalela.length,0),objects:project.plant.length,graphics:[...document.querySelectorAll('.scene-graphic')].every(el=>el.innerHTML.length>0)}));
    check(state.game===game&&state.nodes===0&&state.graphics,game+': invalid blank template');
    await page.screenshot({path:`.playwright-mcp/arcade-${game}-final.png`});
  }
  await page.locator('#open-arcade').click();await page.locator('[data-game="simon"]').click();
  if(!await page.locator('#library-ladder-tab').isVisible()) await page.locator('#toggle-library').click();
  await page.locator('#library-ladder-tab').click();
  const palette=await page.locator('#library [data-type]:visible').evaluateAll(els=>els.map(e=>e.dataset.type));
  check(palette.length===5&&!palette.includes('bobina_set'),'basic palette');
  await page.locator('[data-view="plant"]').click();
  await page.evaluate(()=>{
    // This private test program is not included in any shipped template.
    const pad=project.plant[0],signal=project.plant.find(o=>o.type==='game_signal');
    const circuit=(id,q)=>({id,elementos:[{id:id+'i',tipo:'contacto_no',direccion:pad.address,x:170,y:id==='a'?180:340},{id:id+'q',tipo:'bobina',direccion:q,x:480,y:id==='a'?180:340}],ramaParalela:[]});
    mutate(()=>project.rungs=[circuit('a',pad.lightAddress),circuit('b',signal.address)]);
    window.__notes=0;window.__originalTone=PlantAudio.tone;PlantAudio.tone=(...args)=>{window.__notes++;window.__originalTone(...args);};
  });
  await page.locator('#toggle-run').click();
  check(await page.evaluate(()=>running),'simulation failed');
  const control=page.locator('.arcade-control').first();
  await control.focus();await page.keyboard.down('Space');await page.waitForTimeout(180);
  const active=await page.evaluate(()=>({input:engine.leerValor(project.plant[0].address),light:engine.leerValor(project.plant[0].lightAddress),lit:document.querySelector('.scene-object').classList.contains('arcade-powered'),notes:window.__notes,audio:PlantAudio.state.status}));
  check(active.input&&active.light&&active.lit&&active.notes>0&&active.audio==='running','no input/light/audio feedback: '+JSON.stringify(active));
  await page.keyboard.up('Space');await page.waitForTimeout(60);
  check(!await page.evaluate(()=>engine.leerValor(project.plant[0].address)),'stuck input');
  await page.locator('[data-view="split"]').click();
  await page.evaluate(()=>{ladderStudio.fit?.();plantEditor.fit();});
  await page.locator('[data-node="ai"] .ladder-cell').focus();await page.keyboard.down('Space');await page.waitForTimeout(80);
  check(await page.evaluate(()=>engine.leerValor(project.plant[0].lightAddress)),'Ladder control does not light game');
  await page.keyboard.up('Space');
  await page.locator('[data-arcade-panel="style"]').click();
  check(await page.locator('#arcade-appearance [name="title"]').isDisabled(),'simulation edits unlocked');
  await page.locator('#arcade-studio .arcade-close').click();
  await page.locator('#toggle-run').click();
  await page.locator('[data-view="plant"]').click();
  await page.locator('.scene-object[data-kind="game_pad"]').first().dblclick();
  await page.locator('#obj-arcadeSkin').selectOption('card');await page.locator('#obj-arcadeGlyph').selectOption('heart');
  await page.locator('#scene-props button.primary').click();
  if(await page.locator('#properties-dialog').isVisible())await page.locator('#close-properties').click();
  check(await page.evaluate(()=>project.plant[0].arcadeGlyph==='heart'&&project.plant[0].arcadeSkin==='card'),'component customizations lost');
  await page.locator('[data-arcade-panel="signals"]').click();await page.locator('[data-address="%I0.0"]').fill('MI_TECLA');await page.locator('#arcade-signals button').click();
  await page.locator('[data-arcade-panel="style"]').click();await page.locator('[name="theme"][value="light"]').check();await page.locator('[name="motion"]').uncheck();await page.locator('#arcade-appearance button').click();
  await page.reload();
  check(await page.evaluate(()=>project.recreation.theme==='light'&&!project.recreation.motion&&project.tablaMapeo['%I0.0'].nombre==='MI_TECLA'&&project.plant[0].arcadeGlyph==='heart'),'reload persistence');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#open-arcade').click();await page.screenshot({path:'.playwright-mcp/arcade-gallery-mobile.png'});
  const overflow=await page.evaluate(()=>{const el=document.querySelector('#arcade-gallery');return el.scrollWidth-el.clientWidth;});check(overflow<=1,'mobile dialog overflow '+overflow);
  await page.locator('[data-game="gato"]').click();await page.screenshot({path:'.playwright-mcp/arcade-gato-mobile.png'});
  await page.locator('[data-arcade-panel="guide"]').click();await page.locator('[data-tab="signals"]').click();await page.screenshot({path:'.playwright-mcp/arcade-signals-mobile.png'});
  await page.locator('#arcade-studio .arcade-close').click();
  await page.setViewportSize({width:1440,height:1000});await page.locator('#open-arcade').click();await page.screenshot({path:'.playwright-mcp/arcade-gallery-final.png'});
  check(errors.length===0,'page errors: '+errors.join(';'));
  return {games:7,blankTemplates:true,basicPalette:palette,feedback:active,simulationLock:true,customization:true,persistence:true,mobileOverflow:overflow,errors};
}
