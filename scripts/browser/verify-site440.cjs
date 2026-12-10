async(page)=>{
 const ctx=await page.context().browser().newContext();const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));const result=[];
 try{for(const route of ['/','/productos/','/productos/codego/','/productos/codego-industrial/','/productos/nexocesta.html'])for(const width of [360,390,768,1024,1440]){
 await p.setViewportSize({width,height:900});await p.goto('http://127.0.0.1:3016'+route);await p.waitForTimeout(50);
 const layout=await p.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,badHash:[...document.querySelectorAll('a[href^="#"]')].filter(a=>a.getAttribute('href').length>1&&!document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a=>a.hash)}));
 if(layout.width>width)throw Error(route+' overflow '+width+' '+layout.width);
 if(width<1024){const m=await p.locator('#menuBtn').boundingBox();if(!m||m.x<0||m.x+m.width>width)throw Error(route+' inaccessible menu');await p.locator('#menuBtn').click();if(await p.locator('#mobileNav').getAttribute('aria-hidden')!=='false')throw Error('Menu hidden');await p.keyboard.press('Escape');}
 if(layout.badHash.length)throw Error(route+' broken anchors '+layout.badHash);
 if(width===390||width===1440)await p.screenshot({path:'.playwright-mcp/site440-'+route.replaceAll('/','_').replace('.html','')+'-'+width+'.png'});
 result.push(route+' '+width);
 }
 if(errors.length)throw Error(JSON.stringify(errors));return {screens:result.length,menuAndAnchors:true,errors};
 }finally{await ctx.close();}
}
