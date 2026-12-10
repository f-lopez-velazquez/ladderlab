// playwright-cli run-code --filename scripts/browser/verify553.cjs
// Dedicated test profile only. Exercises real pointer, keyboard and file inputs.
async (page) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack || e.message));
  await page.evaluate(async () => {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const key of await caches.keys()) await caches.delete(key);
  });
  await page.reload();
  await page.waitForFunction(() => window.plantEditor && window.CODEGO_BRIDGE);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const checkErrors = () => assert(!errors.length, errors.join('\n'));
  const types = await page.evaluate(() => Object.keys(LadderPlant.CATALOG));
  const fixture = async (type) => {
    await page.evaluate(async type => {
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      const o = LadderPlant.create(type, { id: 'subject', x: 220, y: 220, width: 140, height: 110 });
      await CODEGO_BRIDGE.cargarProgramaLadder({ nombre: 'QA '+type, board:'uno', tablaMapeo:{}, plant:[o], rungs:[] });
      project.plant[0].id = 'subject'; changed();
      setView('plant'); plantEditor.fit();
      plantEditor.selection.set(['subject']);
    }, type);
  };
  for (const type of types) {
    await fixture(type);
    const subject = page.locator('[data-object="subject"]');
    // Actual rotation-handle movement reproduces the user's TypeError, unlike quick R.
    const handle = await subject.locator('.object-rotate-handle').boundingBox();
    assert(handle, 'Missing rotation handle: '+type);
    await page.mouse.move(handle.x + handle.width/2, handle.y + handle.height/2);
    await page.mouse.down();
    await page.mouse.move(handle.x+60, handle.y+60, {steps:3});
    await page.mouse.up();
    checkErrors();
    const rotated = await page.evaluate(() => project.plant[0].rotation);
    assert(rotated !== 0, 'Rotation did not commit: '+type);
    await page.locator('#undo').click();
    assert(await page.evaluate(() => project.plant[0].rotation) === 0, 'Undo rotation: '+type);
    await page.locator('#redo').click();
    assert(await page.evaluate(() => project.plant[0].rotation) === rotated, 'Redo rotation: '+type);
    await page.evaluate(() => plantEditor.selection.set(['subject']));
    await page.locator('#plant-stage').press('r');
    await page.locator('#undo').click();
    assert(await page.evaluate(() => project.plant[0].rotation) === rotated, 'Quick rotation transaction: '+type);
    await page.evaluate(() => plantEditor.selection.set(['subject']));
    const beforeResize = await page.evaluate(() => ({width:project.plant[0].width,height:project.plant[0].height}));
    const resize = await subject.locator('.object-resize').boundingBox();
    await page.mouse.move(resize.x+resize.width/2,resize.y+resize.height/2);
    await page.mouse.down(); await page.mouse.move(resize.x+50,resize.y+45,{steps:3}); await page.mouse.up();
    assert(await page.evaluate(before => project.plant[0].width!==before.width || project.plant[0].height!==before.height,beforeResize), 'Resize: '+type);
    await page.locator('#undo').click();
    assert(await page.evaluate(before => project.plant[0].width===before.width && project.plant[0].height===before.height,beforeResize), 'Undo resize: '+type);
    await page.evaluate(() => { plantEditor.selection.set(['subject']); window.workbench.openProperties(); });
    await page.getByText('Posición, tamaño y apariencia', {exact:true}).click();
    await page.locator('#object-back').click();
    checkErrors();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    await page.evaluate(() => { plantEditor.selection.set(['subject']); plantEditor.duplicate(); });
    assert(await page.evaluate(() => project.plant.length) === 2, 'Duplicate: '+type);
    await page.evaluate(() => plantEditor.selection.set(project.plant.map(o => o.id)));
    await page.locator('#plant-stage').press('Delete');
    assert(await page.evaluate(() => project.plant.length) === 0, 'Delete group: '+type);
    await page.locator('#undo').click();
    assert(await page.evaluate(() => project.plant.length) === 2, 'Undo delete: '+type);
    await page.evaluate(() => { const clean=normalizeProject(JSON.parse(JSON.stringify(project))); project=clean; selection=null; changed(); });
    checkErrors();
  }
  // Every instruction type survives insert/copy/delete/undo without crossing canvases.
  await fixture('lamp');
  const ladderTypes=await page.evaluate(()=>Object.keys(LadderProject.TYPES));
  for (const type of ladderTypes) {
    await page.evaluate(type=>{setView('ladder');ladderStudio.add({type});},type);
    await page.locator('#rungs-container').press('Control+c');
    const before=await page.evaluate(()=>project.rungs[0].elementos.length);
    await page.locator('#rungs-container').press('Control+v');
    assert(await page.evaluate(()=>project.rungs[0].elementos.length)===before+1,'Ladder paste '+type);
    await page.locator('#rungs-container').press('Delete');
    await page.locator('#undo').click();
    assert(await page.evaluate(()=>project.plant.length)===1,'Ladder clipboard changed plant');
    checkErrors();
  }
  // Pasting an elevator must allocate ALL internal inputs, not only its end stops.
  await fixture('elevator');
  await page.evaluate(()=>{LadderPlant.INPUT_FIELDS.forEach((key,i)=>project.plant[0][key]=`%I${Math.floor(i/8)}.${i%8}`);changed();plantEditor.selection.set(['subject']);});
  await page.locator('#plant-stage').press('Control+c');
  await page.locator('#plant-stage').press('Control+v');
  assert(await page.evaluate(()=>!LadderDiagnostics.validate(project,false).some(i=>/dos fuentes/.test(i.message))),'Pasted duplicate internal input');
  await page.evaluate(()=>plantEditor.selection.set(project.plant.map(o=>o.id)));
  await page.locator('#plant-stage').press('r');
  await page.locator('#undo').click();
  assert(await page.evaluate(()=>project.plant.every(o=>o.rotation===0)),'Group rotation requires multiple undo');
  // Exhausted address space must roll back without a partial object or lost history.
  await page.evaluate(()=>{
    project.plant=Array.from({length:128},(_,i)=>LadderPlant.create('sensor',{address:`%I${Math.floor(i/8)}.${i%8}`}));
    changed();plantEditor.selection.set([project.plant[0].id]);
    window.beforeFailedMutation=JSON.stringify(project);window.beforeFailedHistory=history.length;
    plantEditor.duplicate();
  });
  assert(await page.evaluate(()=>JSON.stringify(project)===beforeFailedMutation && history.length===beforeFailedHistory),'Failed allocation partially changed project');
  checkErrors();
  // All actual student starters, not synthetic replacements.
  for (let n=1;n<=12;n++) {
    await page.evaluate(async n => {
      const raw=await (await fetch(`practicas/P${String(n).padStart(2,'0')}-inicio.ladder`)).json();
      await CODEGO_BRIDGE.cargarProgramaLadder(raw); setView('plant'); plantEditor.fit();
      for (const object of project.plant) {
        plantEditor.selection.set([object.id]);
        renderInspector();
      }
      ladderStudio.diagnose();
    }, n);
    assert(await page.locator('#diagnostics-summary').innerText() === 'Ladder por programar', 'Starter diagnostic P'+n);
    checkErrors();
  }
  // Image/background import, corrupt bytes, clear, undo, and portable project.
  await fixture('sensor');
  const data = await page.evaluate(() => {
    const c=document.createElement('canvas'); c.width=80;c.height=40;
    const ctx=c.getContext('2d');ctx.fillStyle='#e8eef4';ctx.fillRect(0,0,80,40);return c.toDataURL('image/png');
  });
  const payload = {name:'imagen.png',mimeType:'image/png',buffer:Buffer.from(data.split(',')[1],'base64')};
  await page.locator('#plant-image-file').setInputFiles(payload);
  await page.waitForFunction(() => project.plant.some(o=>o.type==='image'));
  await page.locator('#plant-background').setInputFiles(payload);
  await page.waitForFunction(() => !!project.background);
  await page.evaluate(() => setView('ladder'));
  await page.locator('.ladder-tools input[type=file]').setInputFiles(payload);
  await page.waitForFunction(() => !!project.ladderBackground);
  assert(await page.evaluate(() => {
    const clone=normalizeProject(JSON.parse(JSON.stringify(project)));
    return clone.background===project.background && clone.ladderBackground===project.ladderBackground && clone.plant.find(o=>o.type==='image').image===project.plant.find(o=>o.type==='image').image;
  }), 'Images not portable');
  const corrupt = {name:'rota.png',mimeType:'image/png',buffer:Buffer.from('not an image')};
  for (const selector of ['#plant-image-file','#plant-background','.ladder-tools input[type=file]']) {
    await page.locator(selector).setInputFiles(corrupt);
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('imagen válida'));
    checkErrors();
  }
  for (const selector of ['#plant-image-file','#plant-background','.ladder-tools input[type=file]']) {
    await page.evaluate(()=>{window.originalImageReader=readProjectImage;readProjectImage=()=>new Promise(resolve=>window.resumeImage=resolve);});
    await page.locator(selector).setInputFiles(payload);
    await page.waitForFunction(()=>typeof window.resumeImage==='function');
    await fixture('sensor');
    await page.evaluate(data=>{readProjectImage=window.originalImageReader;window.resumeImage({data,width:80,height:40});delete window.resumeImage;},data);
    await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Importación cancelada'));
    assert(await page.evaluate(()=>project.plant.length===1 && !project.background && !project.ladderBackground),'Late image imported into another project');
  }
  await page.evaluate(() => setView('plant'));
  await page.screenshot({path:'output/playwright/qa553-desktop.png'});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'output/playwright/qa553-mobile.png'});
  checkErrors();
  const result={types:types.length,ladderTypes:ladderTypes.length,starters:12,rotation:true,resize:true,undoRedo:true,duplicateDeleteReopen:true,exhaustedInputsRollback:true,images:true,cancelLateImages:true,exceptions:errors};
  await page.evaluate(result=>window.qa553Result=result,result);
  return result;
}
