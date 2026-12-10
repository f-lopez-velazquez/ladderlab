/* Mix the production beat and impact buffers, then stress three simultaneous quad-hit bursts. */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.argv.find(a=>/^https?:/.test(a))||'http://localhost:3000/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});try{
 const p=await b.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});await p.addInitScript(()=>window.__codegoAutomation={nombre:'QA Audio',equipo:'QA'});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.waitForFunction(()=>window.PalmBeatMedia&&window.PalmBeatStage);
 const result=await p.evaluate(async()=>{
  const rate=24000,duration=21,context=new OfflineAudioContext(1,rate*duration,rate),audio=new PalmBeatMedia.Audio();audio.context=context;
  // The production class expects a running realtime context; this facade preserves OfflineAudioContext synthesis APIs.
  audio.context=new Proxy(context,{get(target,key){if(key==='state')return 'running';const v=target[key];return typeof v==='function'?v.bind(target):v;}});
  const comp=context.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=18;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.18;comp.connect(context.destination);
  for(const name of ['music','sfx','voice']){audio[name+'Bus']=context.createGain();audio[name+'Bus'].gain.value=name==='music'?.45:.6;audio[name+'Bus'].connect(comp);}
  const phases=[{stage:3,stageStartMs:0,nextStageAt:8000,beatMs:500},{stage:5,stageStartMs:8000,nextStageAt:20000,beatMs:60000/137}];
  const notes=[];for(const phase of phases)for(let n=0;phase.stageStartMs+n*phase.beatMs<phase.nextStageAt;n++)notes.push({id:'sample-'+notes.length,at:phase.stageStartMs+n*phase.beatMs,lanes:n%4===3?[0,1]:[n%4],gesture:n%4===3?'pair':'clap'});
  for(const kind of PalmBeatMedia.DRUMS)audio.drumBuffer(kind);
  const events=PalmBeatMedia.arrangementEvents({from:0,to:20000,seed:72,phases,notes});
  for(const event of events){if(event.drum)audio.drum(event.drum,event.at/1000,event.velocity,'music');else audio.musicalVoice(event,event.at/1000,'music');}
  for(const n of notes){const at=n.at/1000;audio.fx(n.gesture==='pair'?'handclap':'tableslap',at,.78);audio.fx('pneumatic',at,.14);audio.fx('spark',at,.12);if(n.gesture==='pair')audio.fx('impact',at,.22);}
  const buffer=await context.startRendering(),pcm=buffer.getChannelData(0);let peak=0,sum=0,clipped=0;for(const n of pcm){peak=Math.max(peak,Math.abs(n));sum+=n*n;if(Math.abs(n)>=.999)clipped++;}
  const wav=new ArrayBuffer(44+pcm.length*2),d=new DataView(wav),str=(at,s)=>[...s].forEach((c,i)=>d.setUint8(at+i,c.charCodeAt(0)));
  str(0,'RIFF');d.setUint32(4,wav.byteLength-8,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,rate,true);d.setUint32(28,rate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,pcm.length*2,true);for(let i=0;i<pcm.length;i++)d.setInt16(44+i*2,Math.max(-32767,Math.min(32767,pcm[i]*32767)),true);
  const base64=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([wav],{type:'audio/wav'}));});
  const cfg=PalmBeat.normalizeSettings({players:2}),game=new PalmBeat.Game({...cfg,runSeed:42});game.start(0);game._ensureEndless(80000);const canvas=document.createElement('canvas');canvas.width=1366;canvas.height=768;const ctx=canvas.getContext('2d'),times=[];
  for(let i=0;i<90;i++){const t=80000+i*16.667;game.events=[50,390,730].map((age,j)=>({type:'hit',at:t-age,id:'stress-'+j,lanes:[0,1,2,3],gesture:'clap'}));const begin=performance.now();PalmBeatStage.draw(ctx,{w:1366,h:768,time:t,wall:t,notes:game.notes,cfg,game,reduced:false});times.push(performance.now()-begin);}
  times.sort((a,b)=>a-b);
  return {base64,peak,rms:Math.sqrt(sum/pcm.length),clipped,sampleRate:rate,seconds:duration,events:events.length,kit:audio.kit.size,impactBuffers:audio.fxKit.size,burstImpactsPerFrame:12,voices:audio.nodes.size,drawMedianMs:times[45],drawP95Ms:times[85]};
 });
 fs.mkdirSync('output/audio',{recursive:true});fs.writeFileSync('output/audio/PalmBeat-7.3-Impacts.wav',Buffer.from(result.base64,'base64'));delete result.base64;
 assert.ok(result.peak>.05&&result.peak<1);assert.equal(result.clipped,0);assert.ok(result.rms>.005&&result.rms<.3);assert.equal(result.kit,9);assert.ok(result.drawMedianMs<20);assert.deepEqual(errors,[]);result.errors=errors;
 fs.writeFileSync('output/audio/palm730-analysis.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
 }finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
