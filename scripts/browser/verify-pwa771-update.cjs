/* Real service-worker lifecycle against a disposable local server, never a hardware port. */
const http=require('node:http'),express=require('express'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright-core');
(async()=>{let epoch='a',browser;const app=express(),root=path.resolve('public');
 app.get('/sw.js',(_req,res)=>res.type('application/javascript').set('Cache-Control','no-store').send(fs.readFileSync(path.join(root,'sw.js'),'utf8').replace(/const CACHE = "[^"]+"/,`const CACHE = "ladderlab-update-test-${epoch}"`)));
 app.use(express.static(root));const server=http.createServer(app);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const report={pendingSurvivesDismiss:false,pendingSurvivesOnline:false,noForcedReload:false,savedBeforeUpdate:false,offline:false,errors:[]};
 try{browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});const context=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'allow'});await context.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba actualización',equipo:'QA'});
 const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.Autosave&&window.CODEGO_BRIDGE&&navigator.serviceWorker.controller);await page.locator('#app-boot').waitFor({state:'hidden'});
 await page.evaluate(()=>mutate(()=>project.nombre='DETECTOR Y PROGRAMA CONSERVADOS','Cambio de prueba.'));
 let navigations=0;page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations++;});epoch='b';await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
 await page.locator('#offline-status.has-update').waitFor();await page.locator('#update-banner button').filter({hasText:'Más tarde'}).click();assert.equal(await page.locator('#update-banner').count(),0);assert.equal(await page.locator('#offline-status').textContent(),'Actualizar CodeGO');report.pendingSurvivesDismiss=true;
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));assert.equal(await page.locator('#offline-status').textContent(),'Actualizar CodeGO');report.pendingSurvivesOnline=true;assert.equal(navigations,0);report.noForcedReload=true;
 await page.locator('#offline-status').click();await page.locator('#update-banner button').filter({hasText:'Actualizar ahora'}).click();await page.waitForFunction(()=>window.CODEGO_BRIDGE&&project.nombre==='DETECTOR Y PROGRAMA CONSERVADOS');assert.ok(navigations>=1);report.savedBeforeUpdate=true;
 assert.deepEqual(await page.evaluate(async()=>{const keys=await caches.keys();return keys.filter(k=>k.startsWith('ladderlab-update-test-'));}),['ladderlab-update-test-b']);
 await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.CODEGO_BRIDGE&&project.nombre==='DETECTOR Y PROGRAMA CONSERVADOS');report.offline=true;assert.deepEqual(report.errors,[]);console.log(JSON.stringify(report));fs.writeFileSync('output/playwright/pwa771-update.json',JSON.stringify(report,null,2));
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
