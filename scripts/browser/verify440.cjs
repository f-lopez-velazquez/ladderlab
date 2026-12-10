async(page)=>{
 const ctx=await page.context().browser().newContext({viewport:{width:1440,height:960},serviceWorkers:'block',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const ok=(v,m)=>{if(!v)throw Error(m)};
 try{
  await p.goto('http://127.0.0.1:3015');
  await p.evaluate(async()=>{
   const table={'%I0.0':{nombre:'PULSADOR',pin:null},T0:{nombre:'ESPERA',pin:null}};
   for(let n=0;n<40;n++)table[`%Q${Math.floor(n/8)}.${n%8}`]={nombre:`PILOTO_DE_ESTACION_${n}`,pin:null};
   await CODEGO_BRIDGE.cargarProgramaLadder({nombre:'Prueba de interfaz',board:'uno',tablaMapeo:table,plant:[],rungs:[{id:'r',freeLayout:true,ramaParalela:[],elementos:[{id:'i',tipo:'contacto_no',direccion:'%I0.0',x:100,y:100},{id:'q',tipo:'bobina',direccion:'%Q0.0',x:300,y:100}],connections:[{from:'L',to:'i'},{from:'i',to:'q'},{from:'q',to:'R'}]}]});
   selection={kind:'element',id:project.rungs[0].elementos[1].id};renderInspector();workbench.openProperties();
  });
  const sizes=[[1440,960],[768,900],[390,844],[360,740],[844,390],[390,500]];
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height});
   await p.locator('#properties-dialog .variable-trigger').first().click();
   const layout=await p.locator('#variable-picker').evaluate(d=>({w:d.scrollWidth,c:d.clientWidth,rect:d.getBoundingClientRect().toJSON(),rows:[...d.querySelectorAll('.sp-option')].map(r=>r.getBoundingClientRect().height),types:[...d.querySelectorAll('[data-kind]')].map(r=>r.dataset.kind)}));
   ok(layout.w===layout.c,'Picker overflow '+width);ok(layout.rect.bottom<=height+1&&layout.rect.top>=0,'Picker clipped');
   ok(layout.rows.length===40&&layout.rows.every(h=>h>=76),'Compressed rows '+JSON.stringify(layout));ok(layout.types.join(',')==='all,Q,M','Incompatible signal types');
   await p.locator('.sp-option').last().scrollIntoViewIfNeeded();
   await p.locator('#variable-query').fill('ESTACION_39');ok(await p.locator('.sp-option').count()===1,'Search');
   await p.locator('.sp-option').click();ok(await p.locator('#element-tag').inputValue()==='PILOTO_DE_ESTACION_39','Stale canonical name');
   await p.locator('#properties-dialog .variable-trigger').first().click();await p.keyboard.press('Escape');ok(await p.locator('#properties-dialog').isVisible(),'Escape closed parent');
   const prop=await p.locator('#properties-dialog').evaluate(d=>({w:d.scrollWidth,c:d.clientWidth,h:d.getBoundingClientRect().height}));
   ok(prop.w===prop.c&&prop.h<=height,'Properties overflow');
  }
  await p.setViewportSize({width:390,height:500});
  await p.locator('#properties-dialog .variable-trigger').first().click();await p.locator('#variable-new').click();await p.locator('#variable-new-kind').selectOption('M');
  await p.locator('#variable-new-name').fill('PULSADOR');await p.locator('#variable-create-form [type=submit]').click();
  ok((await p.locator('#variable-create-error').innerText()).length>0,'Duplicate accepted');
  await p.locator('#variable-new-name').fill('PERMISO_PROCESO');await p.locator('#variable-create-form [type=submit]').click();
  ok(await p.locator('#element-tag').inputValue()==='PERMISO_PROCESO','New name not synchronized');
  await p.locator('#element-form > .primary').click();
  ok(await p.evaluate(()=>project.rungs[0].elementos[1].direccion==='%M0.0'&&project.rungs[0].elementos[1].tag==='PERMISO_PROCESO'),'Reference not applied');
  await p.setViewportSize({width:390,height:844});
  for(const id of ['hardware-dialog','mapping-dialog','recent-dialog','project-dialog','panels-dialog']){
   await p.evaluate(id=>{if(id==='mapping-dialog')openMapping();else document.getElementById(id).showModal();},id);
   const dims=await p.locator('#'+id).evaluate(d=>({w:d.scrollWidth,c:d.clientWidth,r:d.getBoundingClientRect().toJSON()}));
   ok(dims.w<=dims.c+1&&dims.r.x>=0&&dims.r.right<=390&&dims.r.height<=844,'Dialog overflow '+id+' '+JSON.stringify(dims));
   await p.screenshot({path:'.playwright-mcp/dialog440-'+id+'.png'});await p.keyboard.press('Escape');
  }
  await p.locator('#ui-feedback-toggle').click();await p.locator('#feedback-preview').click();
  ok(await p.evaluate(()=>UIFeedback.state.played>0&&UIFeedback.state.status==='running'),'Audio not started');
  await p.locator('#feedback-interface').uncheck();
  const before=await p.evaluate(()=>UIFeedback.state.played);await p.locator('#feedback-preview').click();
  ok(await p.evaluate(()=>UIFeedback.state.played)===before,'Mute ignored');
  await p.locator('#feedback-plant').uncheck();await p.reload();
  ok(await p.evaluate(()=>!UIFeedback.state.interface&&!UIFeedback.state.plant),'Audio prefs lost');
  ok(errors.length===0,JSON.stringify(errors));
  return{viewports:sizes.length,rows:40,compatibleTypes:true,search:true,creationAndNames:true,duplicateRejected:true,escape:true,otherDialogs:5,audioAndPersistence:true,errors};
 }finally{await ctx.close();}
}
