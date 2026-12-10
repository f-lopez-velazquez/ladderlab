/* Actual UI, disposable storage: unread news, persistence, changed content and mobile. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const {version}=require('../../package.json'),artifact='release'+require('../../package.json').version.replaceAll('.',''),base=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3000/';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--disable-quic']});const errors=[],result={url:base,version};
try{
 const context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});await context.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba Novedades',equipo:'QA'});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const ready=async()=>{await page.waitForFunction(()=>window.CODEGO_BRIDGE&&window.IdentityUI);await page.locator('#app-boot').waitFor({state:'hidden'});await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));};
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});await ready();assert.equal(await page.locator('.app-version').textContent(),'Versión '+version);
 assert.equal(await page.locator('#open-release-notes').evaluate(e=>e.classList.contains('has-unread')),true);
 assert.equal(await page.locator('#open-release-notes').evaluate(e=>getComputedStyle(e).animationName),'codego-news-pulse');
 await page.reload({waitUntil:'domcontentloaded',timeout:60000});await ready();assert.equal(await page.locator('#open-release-notes').evaluate(e=>e.classList.contains('has-unread')),true);
 await page.screenshot({path:`output/playwright/${artifact}-unread.png`});
 await page.locator('#open-release-notes').click();assert.equal(await page.locator('#release-notes-dialog').evaluate(e=>e.open),true);
 assert.equal(await page.locator('#open-release-notes').evaluate(e=>e.classList.contains('has-unread')),false);
 const seen=await page.evaluate(()=>localStorage.getItem('codego-release-notes-seen'));assert.ok(seen.startsWith(version+':'));
 await page.reload({waitUntil:'domcontentloaded',timeout:60000});await ready();assert.equal(await page.locator('#open-release-notes').evaluate(e=>e.classList.contains('has-unread')),false);result.unreadUntilOpened=true;result.readSurvivesReload=true;
 await page.route('**/*',async route=>{if(route.request().resourceType()!=='document')return route.continue();const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('Versión siempre al día:', 'Versión siempre al día y cambios nuevos:')});});
 await page.reload({waitUntil:'domcontentloaded',timeout:60000});await ready();assert.equal(await page.locator('#open-release-notes').evaluate(e=>e.classList.contains('has-unread')),true);result.changedNotesBecomeUnread=true;await context.close();
 const mobile=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await mobile.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba Novedades',equipo:'QA'});
 const m=await mobile.newPage();m.on('pageerror',e=>errors.push(e.message));await m.goto(base,{waitUntil:'domcontentloaded',timeout:60000});await m.waitForFunction(()=>window.MobileShell?.active);await m.locator('#app-boot').waitFor({state:'hidden'});await m.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 assert.equal(await m.locator('#mobile-bar [data-tab="more"]').evaluate(e=>e.classList.contains('has-unread')),true);await m.locator('#mobile-bar [data-tab="more"]').click();
 assert.equal(await m.locator('.ms-item[data-target="open-release-notes"]').evaluate(e=>e.classList.contains('has-unread')),true);assert.equal(await m.locator('.ms-item[data-target="open-release-notes"]').evaluate(e=>getComputedStyle(e).animationName),'none');await m.screenshot({path:`output/playwright/${artifact}-mobile.png`});
 await m.locator('.ms-item[data-target="open-release-notes"]').click();await m.waitForFunction(()=>document.querySelector('#release-notes-dialog').open);assert.equal(await m.locator('#open-release-notes').evaluate(e=>e.classList.contains('has-unread')),false);assert.equal(await m.locator('#mobile-bar [data-tab="more"]').evaluate(e=>e.classList.contains('has-unread')),false);
 result.mobile=true;result.reducedMotion=true;assert.deepEqual(errors,[]);result.errors=errors;console.log(JSON.stringify(result));fs.writeFileSync(`output/playwright/${artifact}-verification.json`,JSON.stringify(result,null,2)+'\n');
}finally{await browser.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1;});
