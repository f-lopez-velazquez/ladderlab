"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const port = 9335;
const appUrl = process.env.CODEGO_VERIFY_URL || "http://127.0.0.1:3000/";
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "codego-541-chrome-"));
const chromium = spawn(
  process.env.CHROMIUM || "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function targets() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json`);
      if (response.ok) return response.json();
    } catch {}
    await delay(100);
  }
  throw new Error("Chromium no abrió el puerto de verificación.");
}

(async () => {
  const page = (await targets()).find((target) => target.type === "page");
  assert.ok(page?.webSocketDebuggerUrl);
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let request = 0;
  const pending = new Map();
  const exceptions = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    if (message.method === "Runtime.exceptionThrown")
      exceptions.push(message.params.exceptionDetails.text);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++request;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails)
      throw new Error(
        result.exceptionDetails.exception?.description ||
          result.exceptionDetails.text,
      );
    return result.result.value;
  };
  try {
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1366,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const targetUrl = new URL(appUrl);
    targetUrl.searchParams.set("verify", "541");
    await send("Page.navigate", { url: targetUrl.href });
    for (let attempt = 0; attempt < 100; attempt++) {
      if (
        await evaluate(
          "document.readyState === 'complete' && Boolean(window.ArcadeUI)",
        )
      )
        break;
      await delay(100);
    }
    await evaluate("document.querySelector('#open-release-notes').click()");
    const release = await evaluate(`(()=>({visible:document.querySelector('#release-notes-dialog').open,text:document.querySelector('#release-notes-dialog').textContent}))()`);
    assert.equal(release.visible, true);
    assert.match(release.text, /A0–A5/);
    await evaluate("document.querySelector('#release-notes-dialog [data-close]').click()");
    await evaluate("openMapping()");
    await delay(60);
    const analogPins = await evaluate(`(()=>{const select=document.querySelector('#board-select');select.value='mega';select.dispatchEvent(new Event('change'));return {a0:[...document.querySelectorAll('#mapping-body select[data-field=pin] option')].some(o=>o.textContent.trim()==='A0'),a15:[...document.querySelectorAll('#mapping-body select[data-field=pin] option')].some(o=>o.textContent.trim()==='A15'),label:document.querySelector('#board-preview')?.textContent||''};})()`);
    assert.equal(analogPins.a0, true);
    assert.equal(analogPins.a15, true);
    await evaluate("document.querySelector('#mapping-dialog [data-close]').click()");
    await evaluate("document.querySelector('#open-arcade').click()");
    await delay(100);
    const gallery = await evaluate(`(()=>({
      heading: document.querySelector('#arcade-gallery h2').textContent,
      cards: document.querySelectorAll('#arcade-gallery [data-game]').length,
      ready: document.querySelector('#arcade-gallery').textContent.includes('LISTO PARA JUGAR'),
      overflow: document.querySelector('#arcade-gallery').scrollWidth - document.querySelector('#arcade-gallery').clientWidth
    }))()`);
    assert.equal(gallery.cards, 9);
    assert.equal(gallery.ready, false);
    await evaluate("document.querySelector('[data-game=horses]').click()");
    for (let attempt = 0; attempt < 50; attempt++) {
      if (await evaluate("project.recreation?.game === 'horses'")) break;
      await delay(50);
    }
    const plant = await evaluate(`(()=>{
      const types=project.plant.map(o=>o.type);
      const library=[...document.querySelectorAll('#plant-library [data-library-type]')].map(e=>e.dataset.libraryType);
      return {
        rungs:project.rungs.length,
        instructions:project.rungs.reduce((sum,rung)=>sum+rung.elementos.length+rung.ramaParalela.length,0),
        tracks:types.filter(type=>type==='game_track').length,
        steps:project.plant.filter(o=>o.type==='game_track').map(o=>o.steps),
        buttons:project.plant.filter(o=>['START','REINICIAR'].includes(o.label)&&o.type==='button_no').length,
        lamps:types.filter(type=>type==='lamp').length,
        buzzers:types.filter(type=>type==='buzzer').length,
        libraryLabel:document.querySelector('#library-plant-tab').textContent,
        libraryCount:library.length,
        hasLamp:library.includes('lamp'),
        hasMotor:library.includes('motor'),
        hasSensor:library.includes('sensor'),
        hasBuzzer:library.includes('buzzer'),
        overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth
      };
    })()`);
    assert.equal(plant.instructions, 0);
    assert.equal(plant.tracks, 4);
    assert.deepEqual(plant.steps, [150,150,150,150]);
    assert.equal(plant.buttons, 2);
    assert.equal(plant.lamps, 4);
    assert.equal(plant.buzzers, 1);
    assert.equal(plant.libraryLabel, "Juego + planta");
    assert.ok(plant.libraryCount > 30);
    assert.ok(plant.hasLamp && plant.hasMotor && plant.hasSensor && plant.hasBuzzer);
    assert.ok(plant.overflow <= 1, `Overflow de planta: ${plant.overflow}`);
    await evaluate("ArcadeUI.openStudio('style')");
    await delay(100);
    const style = await evaluate(`(()=>({
      rows:document.querySelectorAll('.arcade-asset-row').length,
      images:document.querySelectorAll('[data-asset-key=arcadeImage]').length,
      backgrounds:document.querySelectorAll('[data-asset-key=arcadeBackground]').length,
      sounds:document.querySelectorAll('[data-asset-key=arcadeSound]').length,
      sirens:[...document.querySelectorAll('.arcade-asset-row')].filter(row=>row.textContent.includes('Sirena de salida')).length,
      overflow:document.querySelector('#arcade-studio').scrollWidth-document.querySelector('#arcade-studio').clientWidth,
      widest:[...document.querySelectorAll('#arcade-studio *')].map(element=>({tag:element.tagName,className:element.className||'',overflow:element.scrollWidth-element.clientWidth,width:element.getBoundingClientRect().width,scrollWidth:element.scrollWidth})).sort((a,b)=>b.overflow-a.overflow).slice(0,8),
      rightmost:[...document.querySelectorAll('#arcade-studio *')].map(element=>({tag:element.tagName,className:element.className||'',text:(element.textContent||'').slice(0,30),right:element.getBoundingClientRect().right-document.querySelector('#arcade-studio').getBoundingClientRect().right,left:element.getBoundingClientRect().left-document.querySelector('#arcade-studio').getBoundingClientRect().left,width:element.getBoundingClientRect().width})).sort((a,b)=>b.right-a.right).slice(0,8),
      text:document.querySelector('#arcade-studio').textContent
    }))()`);
    assert.equal(style.rows, 13);
    assert.equal(style.images, 12);
    assert.equal(style.backgrounds, 4);
    assert.equal(style.sounds, 13);
    assert.equal(style.sirens, 1);
    assert.match(style.text, /Juego \+ planta/);
    assert.ok(style.overflow <= 1, `Overflow del configurador: ${style.overflow} ${JSON.stringify({widest:style.widest,rightmost:style.rightmost})}`);
    await evaluate(`(async()=>{
      const attach=async(input,data,name,type)=>{const raw=atob(data.split(',')[1]),bytes=Uint8Array.from(raw,character=>character.charCodeAt(0)),blob=new Blob([bytes],{type}),transfer=new DataTransfer();transfer.items.add(new File([blob],name,{type}));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,120));};
      const imageInputs=[...document.querySelectorAll('[data-asset-key=arcadeImage]')];
      await attach(imageInputs[0],'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL9WQAAAABJRU5ErkJggg==','caballo.png','image/png');
      await attach(imageInputs[1],'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL9WQAAAABJRU5ErkJggg==','mando.png','image/png');
      await attach(imageInputs[2],'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL9WQAAAABJRU5ErkJggg==','ganador.png','image/png');
      await attach(document.querySelector('[data-asset-key=arcadeBackground]'),'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL9WQAAAABJRU5ErkJggg==','pista.png','image/png');
      const siren=[...document.querySelectorAll('.arcade-asset-row')].find(row=>row.textContent.includes('Sirena de salida'));
      await attach(siren.querySelector('[data-asset-key=arcadeSound]'),'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=','sirena.wav','audio/wav');
      return true;
    })()`);
    const applied=await evaluate(`(()=>{const horse=project.plant.find(o=>o.type==='game_track'),siren=project.plant.find(o=>o.type==='buzzer'),sirenRow=[...document.querySelectorAll('.arcade-asset-row')].find(row=>row.textContent.includes('Sirena de salida'));return {horseImage:horse.arcadeImage.startsWith('data:image/png;base64,'),trackBackground:horse.arcadeBackground.startsWith('data:image/png;base64,'),sirenSound:siren.arcadeSound.startsWith('data:audio/wav;base64,'),previewEnabled:!sirenRow.querySelector('[data-preview-sound]').disabled,statuses:[...document.querySelectorAll('.arcade-asset-status')].filter(el=>/listo|visible/i.test(el.textContent)).length};})()`);
    assert.equal(applied.horseImage,true);
    assert.equal(applied.trackBackground,true);
    assert.equal(applied.sirenSound,true);
    assert.equal(applied.previewEnabled,true);
    assert.equal(applied.statuses,4);
    await evaluate("document.querySelector('#arcade-studio .arcade-close').click()");
    const geometry=await evaluate(`(()=>{
      const measureTrack=(index)=>{const object=[...document.querySelectorAll('.scene-object[data-kind=game_track]')][index],start=object.querySelector('.arcade-start-line'),finish=object.querySelector('.arcade-finish-line'),runner=object.querySelector('.arcade-horse-image,.arcade-horse'),positions={};for(const value of [0,.5,1]){object.style.setProperty('--arcade-progress',String(value));const r=runner.getBoundingClientRect(),s=start.getBoundingClientRect(),f=finish.getBoundingClientRect();positions[value]={runnerLeft:r.left,runnerRight:r.right,start:s.left,finish:f.left,center:(r.left+r.right)/2};}object.style.setProperty('--arcade-progress','0');return positions;};
      const pad=document.querySelector('.scene-object[data-kind=game_pad] .arcade-control'),image=pad.querySelector('.arcade-custom-image'),p=pad.getBoundingClientRect(),i=image.getBoundingClientRect();
      const signal=document.querySelector('.scene-object[data-kind=game_signal] .arcade-result-icon'),signalImage=signal.querySelector('.arcade-result-image'),s=signal.getBoundingClientRect(),si=signalImage.getBoundingClientRect();
      const track=document.querySelector('.scene-object[data-kind=game_track] .arcade-track'),background=track.querySelector('.arcade-track-background'),t=track.getBoundingClientRect(),bg=background.getBoundingClientRect();
      return {custom:measureTrack(0),vector:measureTrack(1),pad:{widthRatio:i.width/p.width,heightRatio:i.height/p.height,leftInset:(i.left-p.left)/p.width,topInset:(i.top-p.top)/p.height,fit:getComputedStyle(image).objectFit},signal:{widthRatio:si.width/s.width,heightRatio:si.height/s.height,fit:getComputedStyle(signalImage).objectFit},background:{widthRatio:bg.width/t.width,heightRatio:bg.height/t.height,fit:getComputedStyle(background).objectFit},runnerFit:getComputedStyle(document.querySelector('.arcade-horse-image')).objectFit};
    })()`);
    for(const track of [geometry.custom,geometry.vector]){
      assert.ok(Math.abs(track[0].runnerLeft-track[0].start)<=1.1,`Competidor fuera del origen: ${JSON.stringify(track)}`);
      assert.ok(Math.abs(track[1].runnerRight-track[1].finish)<=1.1,`Competidor fuera de meta: ${JSON.stringify(track)}`);
      assert.ok(track[0.5].center>track[0].center&&track[0.5].center<track[1].center,'El punto medio debe quedar entre origen y meta');
    }
    assert.ok(geometry.pad.widthRatio>.78&&geometry.pad.widthRatio<.86&&geometry.pad.heightRatio>.78&&geometry.pad.heightRatio<.86,`Imagen de mando deformada: ${JSON.stringify(geometry.pad)}`);
    assert.ok(Math.abs(geometry.pad.leftInset-(1-geometry.pad.widthRatio)/2)<.02&&Math.abs(geometry.pad.topInset-(1-geometry.pad.heightRatio)/2)<.02,`Imagen de mando descentrada: ${JSON.stringify(geometry.pad)}`);
    assert.ok(Math.abs(geometry.signal.widthRatio-1)<.02&&Math.abs(geometry.signal.heightRatio-1)<.02,`Imagen de victoria fuera de su panel: ${JSON.stringify(geometry.signal)}`);
    assert.ok(Math.abs(geometry.background.widthRatio-1)<.03&&Math.abs(geometry.background.heightRatio-1)<.03,`Fondo fuera de la pista: ${JSON.stringify(geometry.background)}`);
    assert.equal(geometry.pad.fit,'cover');
    assert.equal(geometry.signal.fit,'contain');
    assert.equal(geometry.background.fit,'cover');
    assert.equal(geometry.runnerFit,'contain');
    let originShot=await send("Page.captureScreenshot",{format:"png"});
    fs.writeFileSync("/tmp/codego-541-horses-origin.png",originShot.data,"base64");
    await evaluate("ArcadeUI.openStudio('style')");
    await delay(80);
    let screenshot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "/tmp/codego-541-horses-style-desktop.png",
      screenshot.data,
      "base64",
    );
    await evaluate("document.querySelector('#arcade-studio .arcade-close').click()");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await delay(120);
    await evaluate("ArcadeUI.openStudio('style')");
    await delay(100);
    const mobile = await evaluate(`(()=>{
      const dialog=document.querySelector('#arcade-studio');
      return {
        documentOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
        dialogOverflow:dialog.scrollWidth-dialog.clientWidth,
        columns:getComputedStyle(document.querySelector('.arcade-asset-row')).gridTemplateColumns,
        widest:[...dialog.querySelectorAll('*')].map(element=>({tag:element.tagName,className:element.className||'',name:element.getAttribute('name')||'',overflow:element.scrollWidth-element.clientWidth,width:element.getBoundingClientRect().width})).sort((a,b)=>b.overflow-a.overflow).slice(0,5)
      };
    })()`);
    assert.ok(mobile.documentOverflow <= 1, `Overflow del documento móvil: ${mobile.documentOverflow}`);
    assert.ok(mobile.dialogOverflow <= 1, `Overflow del diálogo móvil: ${mobile.dialogOverflow} ${JSON.stringify(mobile.widest)}`);
    assert.equal(mobile.columns.split(" ").length, 1);
    screenshot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "/tmp/codego-541-horses-style-mobile.png",
      screenshot.data,
      "base64",
    );
    await evaluate("document.querySelector('#arcade-studio .arcade-close').click()");
    await send("Emulation.setDeviceMetricsOverride", {width:1366,height:1000,deviceScaleFactor:1,mobile:false});
    await evaluate("ArcadeUI.openStudio('guide')");
    await delay(100);
    const guide=await evaluate(`(()=>({lanes:document.querySelectorAll('.arcade-lane-guide').length,text:document.querySelector('#arcade-studio').textContent,overflow:document.querySelector('#arcade-studio').scrollWidth-document.querySelector('#arcade-studio').clientWidth}))()`);
    assert.equal(guide.lanes,4);
    assert.match(guide.text,/Carril 1/);
    assert.match(guide.text,/CABALLO_1/);
    assert.match(guide.text,/flanco 0→1/);
    assert.match(guide.text,/No hace falta un timer/);
    assert.ok(guide.overflow<=1,`Overflow de guía: ${guide.overflow}`);
    screenshot=await send("Page.captureScreenshot",{format:"png"});
    fs.writeFileSync("/tmp/codego-541-horses-guide-desktop.png",screenshot.data,"base64");
    assert.equal(exceptions.length, 0, exceptions.join("; "));
    console.log(
      JSON.stringify(
        {
          gallery,
          release,
          analogPins,
          appUrl: targetUrl.href,
          plant,
          style,
          applied,
          geometry,
          mobile,
          exceptions,
          screenshots: [
            "/tmp/codego-541-horses-style-desktop.png",
            "/tmp/codego-541-horses-style-mobile.png",
            "/tmp/codego-541-horses-guide-desktop.png",
            "/tmp/codego-541-horses-origin.png",
          ],
        },
        null,
        2,
      ),
    );
  } finally {
    socket.close();
    chromium.kill("SIGTERM");
    await delay(200);
    fs.rmSync(profile, { recursive: true, force: true });
  }
})().catch((error) => {
  chromium.kill("SIGTERM");
  fs.rmSync(profile, { recursive: true, force: true });
  console.error(error);
  process.exitCode = 1;
});
