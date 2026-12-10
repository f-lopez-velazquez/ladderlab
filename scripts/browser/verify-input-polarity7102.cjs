/* Real mapping editor, analog-only polarity. No USB is opened. */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../../public/project'),Builder=require('../../public/ladder-builder');
const url=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3111/';
const label=process.env.CODEGO_VERIFY_LABEL||'local';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});
 const report={url,legacy:[],errors:[]};
 try{
  const page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});
  await page.addInitScript(()=>window.__codegoAutomation={nombre:'Prueba polaridad Nano',equipo:'QA'});
  page.on('pageerror',e=>report.errors.push(e.message));await page.goto(url);
  await page.waitForFunction(()=>window.CODEGO_BRIDGE&&window.VariableUI);await page.locator('#app-boot').waitFor({state:'hidden'});
  const row=page.locator('#mapping-body tr').filter({has:page.locator('input[data-field="address"][value="%I0.0"]')});
  for(const wiring of ['external-low','external-high']){
   const data=P.normalizeProject({board:'nano',tablaMapeo:{'%I0.0':{nombre:'BOTON_A6',pin:20,wiring},'%Q0.0':{nombre:'PILOTO',pin:13}},plant:[],rungs:[Builder.compile({conditions:[{address:'%I0.0'}],type:'bobina',output:'%Q0.0'},'r')]});
   assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),data),true);
   await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());openMapping();});
   const expected=wiring;
   assert.equal(await row.locator('[data-field="wiring"]').inputValue(),expected);
   assert.equal(await row.locator('[data-field="wiring"] option[value="pullup-low"]').count(),0);
   assert.equal(await page.evaluate(()=>project.tablaMapeo['%I0.0'].wiring),wiring);
   await page.locator('#mapping-cancel').click();assert.equal(await page.evaluate(()=>project.tablaMapeo['%I0.0'].wiring),wiring);
   await page.evaluate(()=>openMapping());await page.locator('#apply-mapping').click();await page.locator('#mapping-dialog').waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>project.tablaMapeo['%I0.0'].wiring),expected);
   const saved=await page.evaluate(()=>JSON.parse(JSON.stringify(project)));
   assert.equal(await page.evaluate(p=>CODEGO_BRIDGE.cargarProgramaLadder(p),saved),true);
   await page.evaluate(()=>openMapping());assert.equal(await row.locator('[data-field="wiring"]').inputValue(),expected);
   await page.locator('#mapping-cancel').click();report.legacy.push({wiring,expected,preserved:true,cancelUnchanged:true,roundtrip:true});
  }
  // A user can also move an ordinary pull-up input to A6 without flipping LOW=1.
  await page.evaluate(()=>openMapping());await row.locator('[data-field="pin"]').selectOption('2');
  await row.locator('[data-field="wiring"]').selectOption('pullup-low');await row.locator('[data-field="pin"]').selectOption('20');
  assert.equal(await row.locator('[data-field="wiring"]').inputValue(),'external-low');report.pinChangePreserved=true;
  await page.screenshot({path:`output/playwright/polarity7102-${label}-nano-legacy.png`});
  await page.locator('#mapping-cancel').click();assert.deepEqual(report.errors,[]);
  console.log(JSON.stringify(report));fs.writeFileSync(`output/playwright/polarity7102-${label}-nano.json`,JSON.stringify(report,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
