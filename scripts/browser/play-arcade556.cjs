// Import private test programs from tmp/arcade556; never upload them to Hosting.
async(page)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const assert=(x,m)=>{if(!x)throw Error(m);};
  await page.reload();await page.waitForFunction(()=>window.ArcadeUI);
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const cases={gato:['Casilla 1','Casilla 1','xAddress'],simon:['Verde','Verde','lightAddress'],targets:['Objetivo 1','Objetivo 1','lightAddress'],reflex:['Jugador azul','Gana azul','address'],race:['Piloto azul','Nave azul','address'],memory:['Carta 1','Carta 1','lightAddress'],vault:['Tecla 1','Paso 1','address'],horses:['Carril 1','Caballo 1','address'],reactor:['Tecla 1','Tecla 2','lightAddress']};
  for(const [kind,[label,output,key]]of Object.entries(cases)){
    await page.locator('#open-file').setInputFiles('tmp/arcade556/'+kind+'.ladder');
    await page.waitForFunction(k=>project.nombre==='QA556 '+k,kind);
    await page.evaluate(()=>{setView('plant');plantEditor.fit();});
    await page.locator('#toggle-run').click();await page.waitForFunction(()=>running);
    const control=async label=>{const id=await page.evaluate(l=>project.plant.find(o=>o.label===l).id,label);return page.locator(`[data-object="${id}"] .physical-control`);};
    const start=await control(kind==='horses'?'START':'Iniciar');
    await start.click({delay:100});
    if(['simon','reflex','horses'].includes(kind))await page.waitForTimeout(kind==='simon'?3400:3100);
    const pad=await control(label);await pad.scrollIntoViewIfNeeded();const b=await pad.boundingBox();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.waitForTimeout(120);
    assert(await page.evaluate(l=>engine.leerValor(project.plant.find(o=>o.label===l).address),label),kind+' mouse input');
    if(kind!=='simon')assert(await page.evaluate(({output,key})=>engine.leerValor(project.plant.find(o=>o.label===output)[key]),{output,key}),kind+' output');
    if(kind==='horses'){await page.waitForTimeout(400);const id=await page.evaluate(()=>project.plant.find(o=>o.label==='Caballo 1').id);assert((await page.locator(`[data-object="${id}"] .arcade-progress`).textContent()).includes('2 / 151'),'Horse hold advanced repeatedly');}
    await page.mouse.up();await page.waitForTimeout(80);
    assert(!await page.evaluate(l=>engine.leerValor(project.plant.find(o=>o.label===l).address),label),kind+' release');
    await pad.focus();await page.keyboard.down('Space');await page.waitForTimeout(80);
    assert(await page.evaluate(l=>engine.leerValor(project.plant.find(o=>o.label===l).address),label),kind+' keyboard input');
    await page.keyboard.up('Space');await page.waitForTimeout(80);
    assert(!await page.evaluate(l=>engine.leerValor(project.plant.find(o=>o.label===l).address),label),kind+' keyboard release');
    await page.locator('#toggle-run').click();
  }
  assert(!errors.length,errors.join('\n'));
  return {games:9,privateProgramsImported:true,mousePressAndRelease:true,keyboardPressAndRelease:true,physicalOutputsNotConnected:true,errors};
}
