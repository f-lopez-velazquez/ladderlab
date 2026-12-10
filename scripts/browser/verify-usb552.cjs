// Run with playwright-cli run-code --filename. No physical USB is opened.
async (page) => {
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k);});
  await page.reload();
  await page.waitForFunction(()=>Boolean(window.HardwareUX));
  await page.evaluate(async()=>{
    window.usbMock={count:20,writes:[],modes:{},bits:{},opens:0};
    const mock=window.usbMock;
    const port={
      getInfo:()=>({usbVendorId:0x2341,usbProductId:0x0043}),
      async open(){
        mock.opens++;mock.modes={};mock.bits={};
        this.readable=new ReadableStream({start(c){mock.controller=c;}});
        this.writable=new WritableStream({write(raw){
          const b=[...raw];mock.writes.push(b);
          const reply=bytes=>mock.controller.enqueue(new Uint8Array(bytes));
          if(b[0]===0xf9)reply([0xf9,2,5]);
          if(b[0]===0xf0&&b[1]===0x6b)reply([0xf0,0x6c,...Array.from({length:mock.count},()=>[0,1,1,1,11,1,127]).flat(),0xf7]);
          if(b[0]===0xf4)mock.modes[b[1]]=b[2];
          if((b[0]&0xf0)===0x90)mock.bits[b[0]&15]=b[1]|b[2]<<7;
          if(b[0]===0xf0&&b[1]===0x6d){const p=b[2];reply([0xf0,0x6e,p,mock.modes[p]||0,(mock.bits[p>>3]>>(p&7))&1,0xf7]);}
          if(b[0]===0xd0&&b[1]===1)reply([0x90,4,0]);
        }});
      },async close(){}
    };
    Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>port,getPorts:async()=>[port],addEventListener(){}}});
    await CODEGO_BRIDGE.cargarProgramaLadder({board:'uno',nombre:'Prueba USB sin parpadeo',plant:[],tablaMapeo:{'%I0.0':{nombre:'Pulsador',pin:2,wiring:'external-high'},'%Q0.0':{nombre:'Luz_A0',pin:14},'%Q0.1':{nombre:'Luz_A2',pin:16}},rungs:[{id:'uno',elementos:[{id:'i1',tipo:'contacto_no',direccion:'%I0.0'},{id:'t1',tipo:'temporizador_ton',direccion:'T1.0',presetMs:100},{id:'q1',tipo:'bobina',direccion:'%Q0.0'}],ramaParalela:[]},{id:'dos',elementos:[{id:'i2',tipo:'contacto_no',direccion:'%I0.0'},{id:'t2',tipo:'temporizador_tof',direccion:'T1.1',presetMs:200},{id:'q2',tipo:'bobina',direccion:'%Q0.1'}],ramaParalela:[]}]});
  });
  await page.getByRole('button',{name:'Conectar USB',exact:true}).click();
  await page.locator('[name=transport][value=serial]').check();
  await page.locator('#start-connection').click();
  await page.waitForFunction(()=>CODEGO_BRIDGE.obtenerEstado().connected&&document.querySelector('#hardware-status').textContent.includes('Placa lista'));
  await page.locator('#hardware-dialog [data-close]').click();
  await page.locator('#toggle-run').click();
  await page.waitForFunction(()=>CODEGO_BRIDGE.obtenerEstado().salidas['%Q0.0']);
  await page.evaluate(()=>{usbMock.writes=[];});
  await page.waitForTimeout(7200);
  const monitoring=await page.evaluate(()=>({
    running:CODEGO_BRIDGE.obtenerEstado().running,
    states:usbMock.bits,
    modeWrites:usbMock.writes.filter(b=>b[0]===0xf4).length,
    checks:usbMock.writes.filter(b=>b[0]===0xf0&&b[1]===0x6d).length,
    unwantedOff:usbMock.writes.filter(b=>(b[0]===0x91&&!(b[1]&64))||(b[0]===0x92&&!(b[1]&1))).length
  }));
  if(!monitoring.running||monitoring.modeWrites||monitoring.unwantedOff||monitoring.checks<6)throw new Error(JSON.stringify(monitoring));
  console.log('USB monitoring:',monitoring);
  await page.locator('#connect-board').click();
  await page.locator('#disconnect-hardware').click();
  await page.waitForFunction(()=>!CODEGO_BRIDGE.obtenerEstado().connected);
  await page.evaluate(()=>{usbMock.count=14;usbMock.writes=[];usbMock.opens=0;});
  await page.locator('#start-connection').click();
  await page.waitForFunction(()=>document.querySelector('#show-board-preparation'));
  const remedy=await page.locator('#hardware-remedy').innerText();
  if(!remedy.includes('A0 (D14)')||!remedy.includes('A2 (D16)'))throw new Error(remedy);
  if(await page.evaluate(()=>usbMock.opens)!==1)throw new Error('Capability failure retried wrong baud rate');
  await page.setViewportSize({width:1366,height:1000});
  await page.locator('#hardware-remedy').scrollIntoViewIfNeeded();
  await page.screenshot({path:'output/playwright/usb552-desktop.png'});
  await page.setViewportSize({width:390,height:844});
  await page.locator('#hardware-remedy').scrollIntoViewIfNeeded();
  await page.screenshot({path:'output/playwright/usb552-mobile.png'});
  const overflow=await page.locator('#hardware-dialog').evaluate(el=>el.scrollWidth-el.clientWidth);
  if(overflow>2)throw new Error('Dialog overflow: '+overflow);
  await page.locator('#show-board-preparation').click();
  await page.waitForFunction(()=>!document.querySelector('#agent-settings').hidden);
  if(!await page.locator('a[href="downloads/CodeGO-USB-Agent.zip"]').isVisible())throw new Error('Missing agent download');
  if(errors.length)throw new Error(errors.join('\n'));
  console.log('Legacy firmware: A0/A2 explained; preparation path visible; desktop/mobile no overflow; no JS errors.');
}
