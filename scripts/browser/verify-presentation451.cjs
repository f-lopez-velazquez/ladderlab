async(page)=>{
 const c=await page.context().browser().newContext({serviceWorkers:'block'}),p=await c.newPage(),errors=[],results=[];p.on('pageerror',e=>errors.push(e.message));
 try{for(const route of ["/404.html", "/privacidad.html", "/index.html", "/diagnostico.html", "/manufactura.html", "/logistica.html", "/educacion.html", "/empresa.html", "/casos.html", "/blog/senales-operacion-necesita-sistema.html", "/blog/index.html", "/productos/nexocesta.html", "/productos/index.html", "/productos/nexocesta/integracion.html", "/productos/codego/index.html", "/productos/codego-industrial/index.html", "/productos/aguas-salamanca/index.html"])for(const width of [360,768,1440]){
  await p.setViewportSize({width,height:900});await p.goto('http://127.0.0.1:3017'+route);
  if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow '+route+' '+width);
  await p.addScriptTag({path:'/home/paco-pc/Documentos/Programaciòn/Programaciòn/LadderLogic/.playwright-mcp/axe.min.js'});
  const result=await p.evaluate(async()=>{const a=await axe.run(document,{runOnly:['color-contrast']});return {fails:a.violations.flatMap(v=>v.nodes.map(n=>n.target.join(' '))),manual:a.incomplete.flatMap(v=>v.nodes.map(n=>n.target.join(' ')))};});
  if(result.fails.length)throw Error(route+' '+width+' '+JSON.stringify(result.fails));
  if(width===360 && await p.locator('#menuBtn').count()){await p.locator('#menuBtn').click();if(await p.locator('#mobileNav').getAttribute('aria-hidden')!=='false')throw Error('Menu');await p.keyboard.press('Escape');}
  results.push({route,width,contrastFailures:0,manual:result.manual.length});
 }
 await p.goto('http://127.0.0.1:3017');
 await p.locator('[data-system=flow]').click();await p.locator('[data-system=devices]').click();
 if(await p.locator('.z-system').getAttribute('data-active')!=='devices')throw Error('Diagram feedback');
 await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(150);
 if(Number(await p.locator('#siteHeader').evaluate(e=>e.style.getPropertyValue('--z-reading-progress')))<.95)throw Error('Reading feedback');
 await p.emulateMedia({reducedMotion:'reduce'});await p.locator('[data-system=data]').click();
 if(await p.locator('#system-caption').evaluate(e=>e.getAnimations().length)!==0)throw Error('Reduced motion');
 if(errors.length)throw Error(JSON.stringify(errors));return{pages:17,layouts:results.length,contrastFailures:0,menus:true,interaction:true,reducedMotion:true,errors,manualReview:results.filter(x=>x.manual)};
 }finally{await c.close();}
}