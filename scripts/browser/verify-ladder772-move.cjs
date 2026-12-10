/* Real pointer/keyboard edits on private Palm projects in disposable browser storage. No firmware/USB. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=process.argv.find(v=>/^http/.test(v))||'http://localhost:3000/',label=process.env.CODEGO_VERIFY_LABEL||'local';
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true}),report={url,cases:[],errors:[]};let page;
 try{for(const players of[1,2]){
  page=await browser.newPage({viewport:{width:1884,height:1006},serviceWorkers:'block'});page.on('pageerror',e=>report.errors.push(e.message));await page.addInitScript(()=>window.__codegoAutomation={nombre:'Verificación editor',equipo:'QA'});
  await page.goto(url);await page.waitForFunction(()=>window.PalmBeatUI&&window.CODEGO_BRIDGE);await page.locator('#app-boot').waitFor({state:'hidden'});await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const raw=JSON.parse(fs.readFileSync(`private/PalmBeat-${players===1?'1Jugador':'2Jugadores'}.ladder`));delete raw.huella;
  assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),raw),true);await page.evaluate(()=>PalmBeatUI.ensureConfig());await page.locator('#palm-workspace-view').selectOption('ladder');
  if(await page.locator('[data-dismiss-diagnostics]').isVisible())await page.locator('[data-dismiss-diagnostics]').click();
  const ids=await page.evaluate(()=>Object.fromEntries(project.rungs[0].elementos.map(n=>[n.direccion,n.id])));let coil=ids['%Q0.0'];
  const state=()=>page.evaluate(()=>({nodes:project.rungs[0].elementos.map(n=>({id:n.id,x:n.x,y:n.y})),edges:project.rungs[0].connections.map(e=>({from:project.rungs[0].elementos.find(n=>n.id===e.from)?.direccion||e.from,to:project.rungs[0].elementos.find(n=>n.id===e.to)?.direccion||e.to})),pins:Object.fromEntries(Object.entries(project.tablaMapeo).map(([a,s])=>{const {estado,...config}=s;return[a,JSON.parse(JSON.stringify(config))];}))}));
  const before=await state();
  async function drag(id,x,y){
   const element=page.locator(`[data-node="${id}"]`);await element.scrollIntoViewIfNeeded();const b=await element.boundingBox(),rect=await page.locator('#rungs-container').boundingBox(),z=b.width/100;
   await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(rect.x+(x+50)*z,rect.y+(y+36)*z,{steps:12});await page.mouse.up();
  }
  const position=async id=>(await state()).nodes.find(n=>n.id===id);
  await drag(coil,350,40);assert.deepEqual(await position(coil),{id:coil,x:350,y:40});assert.deepEqual((await state()).edges,before.edges);assert.deepEqual((await state()).pins,before.pins);
  await page.locator('#undo').click();assert.equal((await position(coil)).x,1000);await page.locator('#redo').click();assert.equal((await position(coil)).x,350);
  await page.locator('#rungs-container').focus();
  // This same edit was rejected by the old global 112 px check, despite untouched contacts at x80/x190.
  await page.screenshot({path:`output/playwright/ladder772-${label}-${players}p-moved.png`});
  await page.keyboard.press('ArrowRight');assert.equal((await position(coil)).x,360);await page.keyboard.press('ArrowDown');assert.equal((await position(coil)).y,50);
  await drag(coil,220,40);assert.deepEqual(await position(coil),{id:coil,x:360,y:50},'Actual overlap restores only the attempted move');assert.deepEqual((await state()).edges,before.edges);
  await page.locator('#ladder-zoom-out').click();await page.locator('#ladder-zoom-out').click();await drag(coil,450,40);assert.deepEqual(await position(coil),{id:coil,x:450,y:40});
  for(let i=0;i<7;i++)await page.locator('#ladder-zoom-in').click();await drag(coil,350,40);assert.deepEqual(await position(coil),{id:coil,x:350,y:40});
  // Shift-select the two close contacts, then move the group with the keyboard.
  const first=ids['%I0.0'],second=ids['%I0.4'];await page.locator(`[data-node="${first}"] .ladder-cell`).click();await page.locator(`[data-node="${second}"] .ladder-cell`).click({modifiers:['Shift']});await page.keyboard.press('ArrowDown');
  assert.equal((await position(first)).y,50);assert.equal((await position(second)).y,50);assert.equal((await position(second)).x-(await position(first)).x,110);
  assert.deepEqual((await state()).edges,before.edges);assert.deepEqual((await state()).pins,before.pins);
  const saved=await page.evaluate(async()=>{await Autosave.flush();return structuredClone(project);});await page.reload();await page.waitForFunction(()=>window.CODEGO_BRIDGE&&window.PalmBeatUI&&project.rungs.flatMap(r=>r.elementos).some(n=>n.direccion==='%Q0.0'&&n.x===350));assert.deepEqual((await state()).nodes.map(({x,y})=>({x,y})),saved.rungs[0].elementos.map(({x,y})=>({x,y})));coil=await page.evaluate(()=>project.rungs[0].elementos.find(n=>n.direccion==='%Q0.0').id);assert.deepEqual((await state()).edges,before.edges);
  const valid=await page.evaluate(()=>PalmBeat.evaluateProgram(project,LadderEngine).every(c=>c.passed));assert.equal(valid,true);
  // Disconnected symbols remain editable; movement must never invent missing edges.
  const detached=await page.evaluate(coil=>{const raw=structuredClone(project);raw.rungs[0].connections=raw.rungs[0].connections.filter(e=>e.from!==coil&&e.to!==coil);return raw;},coil);assert.equal(await page.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),detached),true);await page.locator('#palm-workspace-view').selectOption('ladder');coil=await page.evaluate(()=>project.rungs[0].elementos.find(n=>n.direccion==='%Q0.0').id);const detachedEdges=(await state()).edges;
  await drag(coil,500,60);assert.deepEqual(await position(coil),{id:coil,x:500,y:60});assert.deepEqual((await state()).edges,detachedEdges);
  await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await page.screenshot({path:`output/playwright/ladder772-${label}-${players}p-mobile.png`});
  report.cases.push({players,move:true,keyboard:true,group:true,collisionRejected:true,zooms:[100,80,150],edgesPreserved:true,pinsPreserved:true,reload:true,undoRedo:true,disconnectedEditable:true,programValid:true});await page.close();page=null;
 }
 assert.deepEqual(report.errors,[]);fs.writeFileSync(`output/playwright/ladder772-${label}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }catch(error){await page?.screenshot({path:`output/playwright/ladder772-${label}-failure.png`}).catch(()=>{});throw error;}finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
