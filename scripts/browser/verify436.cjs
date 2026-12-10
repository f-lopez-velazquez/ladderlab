async(page)=>{
 const assert={equal:(a,b)=>{if(a!==b)throw Error(`Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`)},ok:a=>{if(!a)throw Error('Assertion failed')},match:(s,r)=>{if(!r.test(s))throw Error('Unexpected text '+s)},deepEqual:(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify(a))}};
 const ctx=await page.context().browser().newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.goto('http://127.0.0.1:3013/?review=436');
 const raw={nombre:'Verificación temporal privada',board:'uno',tablaMapeo:{'%I0.0':{nombre:'HABILITAR',pin:null},'%Q0.0':{nombre:'PILOTO',pin:null},T0:{nombre:'ESPERA',pin:null}},plant:[],rungs:[{id:'r',freeLayout:true,ramaParalela:[],elementos:[{id:'i',tipo:'contacto_no',direccion:'%I0.0',x:100,y:100},{id:'t',tipo:'temporizador_ton',direccion:'T0',presetMs:1800,x:300,y:100},{id:'q',tipo:'bobina',direccion:'%Q0.0',x:500,y:100}],connections:[{from:'L',to:'i'},{from:'i',to:'t'},{from:'q',to:'R'}]}]};
 assert.equal(await p.evaluate(raw=>CODEGO_BRIDGE.cargarProgramaLadder(raw),raw),true);
 await p.locator('[data-view="ladder"]').click();
 const ids=await p.evaluate(()=>CODEGO_BRIDGE.obtenerEstado().rungs[0].elementos.map(e=>e.id));
 const from=p.locator(`[data-port="${ids[1]}"][data-side="out"]`),to=p.locator(`[data-port="${ids[2]}"][data-side="in"]`);
 const a=await from.boundingBox(),b=await to.boundingBox();
 await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8});await p.mouse.up();
 assert.equal(await p.evaluate(()=>CODEGO_BRIDGE.obtenerEstado().rungs[0].connections.length),4);
 await p.locator('#toggle-run').click();assert.equal(await p.evaluate(()=>CODEGO_BRIDGE.obtenerEstado().running),true);
 const input=p.locator(`[data-element="${ids[0]}"]`);await input.focus();await p.keyboard.down('Space');
 await p.waitForTimeout(650);
 const timer=p.locator(`[data-element="${ids[1]}"]`);
 assert.match(await timer.locator('.cell-pin').innerText(),/Transcurrido 0\.[4-9]/);
 assert.equal(await p.evaluate(()=>CODEGO_BRIDGE.obtenerEstado().salidas['%Q0.0']),false);
 await p.screenshot({path:'.playwright-mcp/timer-progress-436.png'});
 await p.waitForTimeout(1350);assert.equal(await p.evaluate(()=>CODEGO_BRIDGE.obtenerEstado().salidas['%Q0.0']),true);
 await p.keyboard.up('Space');await p.waitForTimeout(60);assert.equal(await p.evaluate(()=>CODEGO_BRIDGE.obtenerEstado().salidas['%Q0.0']),false);
 await p.locator('#toggle-run').click();
 // Every published student material opens as equipment only; no hidden program.
 for(let n=1;n<=12;n++){
  const start=await p.evaluate(async n=>await(await fetch(`practicas/P${String(n).padStart(2,'0')}-inicio.ladder`)).json(),n);
  assert.equal(start.rungs.length,0);assert.ok(Object.values(start.arduino).every(x=>x===''));
  assert.equal(await p.evaluate(start=>CODEGO_BRIDGE.cargarProgramaLadder(start),start),true);
 }
 assert.deepEqual(errors,[]);return {terminalDrag:true,timerAnimation:true,timerCoil:true,blankPractices:12,errors};
 }finally{await ctx.close();}
}
