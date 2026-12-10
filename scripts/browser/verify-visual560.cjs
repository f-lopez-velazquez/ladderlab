// Disposable browser profile only. Uses real editor actions and animation frames.
async page => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  await page.setViewportSize({width:1440,height:960});
  await page.emulateMedia({reducedMotion:'no-preference'});
  // Isolated test browser: fetch this working tree, not an earlier local release.
  if(new URL(page.url()).hostname==='localhost')await page.evaluate(async()=>{
    for(const registration of await navigator.serviceWorker.getRegistrations())await registration.unregister();
    for(const key of await caches.keys())if(key.startsWith('ladderlab-'))await caches.delete(key);
  });
  await page.reload();await page.waitForFunction(()=>window.plantEditor&&window.LadderArt);
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const catalog=await page.evaluate(()=>Object.keys(LadderPlant.CATALOG));
  let rendered=0;
  for(const rotation of [0,90,180,270]){
    await page.evaluate(async ({catalog,rotation})=>{
      const p=LadderScenes.make('sorting');p.rungs=[];
      p.plant=catalog.map((type,i)=>LadderPlant.create(type,{x:80+(i%6)*260,y:80+Math.floor(i/6)*310,width:180,height:180,rotation}));
      await loadProject(p);setView('plant');plantEditor.fit();
    },{catalog,rotation});
    check(await page.locator('#plant-stage .scene-object').count()===catalog.length,'catalog render');
    check(await page.locator('#plant-stage .scene-object').evaluateAll(nodes=>nodes.every(n=>{
      const g=n.querySelector('.scene-graphic');return g&&Number.isFinite(g.getBoundingClientRect().width)&&g.innerHTML.length>0;
    })),'empty or nonfinite art');rendered+=catalog.length;
  }
  await page.evaluate(async()=>{await loadProject(LadderScenes.make('sorting'));setView('plant');plantEditor.fit();});
  await page.locator('#toggle-run').click();
  await page.locator('#plant-stage [data-kind=switch] .physical-control').click();
  await page.waitForTimeout(1100);
  const movement=await page.evaluate(async()=>{
    const o=project.plant.find(o=>o.type==='cargo'),el=document.querySelector(`[data-object="${o.id}"]`);
    const poses=[];
    for(let i=0;i<12;i++){
      await new Promise(requestAnimationFrame);poses.push(el.style.transform);
    }
    return {unique:new Set(poses).size,poses};
  });
  check(movement.unique>4,'cargo is not frame-interpolated');
  await page.waitForFunction(()=>Object.values(plantEditor.snapshot().objects).some(s=>s.transit),{timeout:15000});
  await page.screenshot({path:'output/playwright/visual560-transfer.png'});
  await page.waitForFunction(()=>Object.values(plantEditor.snapshot().objects).filter(s=>s.stored?.length).reduce((sum,s)=>sum+s.stored.length,0)===6,{timeout:25000});
  check(await page.evaluate(()=>Object.values(plantEditor.snapshot().objects).filter(s=>s.stored?.length).every(s=>s.stored.length===3)),'sorting routes');
  await page.screenshot({path:'output/playwright/visual560-storage.png'});
  await page.locator('#toggle-run').click();
  const stopped=await page.locator('.belt-roller').first().evaluate(n=>getComputedStyle(n).transform);
  await page.waitForTimeout(250);
  check(stopped===await page.locator('.belt-roller').first().evaluate(n=>getComputedStyle(n).transform),'roller keeps turning after stop');
  const assets=await page.evaluate(async()=>{
    const names=['crate-560.webp','pulley-560.webp'];
    return Promise.all(names.map(name=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve({name,w:i.naturalWidth,h:i.naturalHeight});i.onerror=()=>resolve({name,w:0});i.src=new URL('assets/components/'+name,document.baseURI).href;})));
  });check(assets.every(a=>a.w>100),'asset decode');
  for(const width of [1440,1024,768,390,320]){
    await page.setViewportSize({width,height:960});await page.waitForTimeout(150);
    check(await page.evaluate(()=>innerWidth)===width,'browser zoom invalidates viewport '+width);
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow '+width);
    check(await page.locator('#toggle-run').isVisible(),'run not reachable '+width);
    await page.screenshot({path:`output/playwright/visual560-${width}.png`});
  }
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:1440,height:960});
  check(await page.locator('.belt-roller').first().evaluate(n=>getComputedStyle(n).transform)==='none','reduced motion roller');
  await page.emulateMedia({reducedMotion:'no-preference'});
  check(!errors.length,errors.join('\n'));
  return {rendered,rotations:4,widths:[1440,1024,768,390,320],cargoFrames:movement.unique,stored:6,assets,errors};
}
