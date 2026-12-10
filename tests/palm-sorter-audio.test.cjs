const {test}=require('node:test'),assert=require('node:assert/strict');
const Media=require('../public/palm-beat-media.js'),Palm=require('../public/palm-beat-model.js');
class Context {
 constructor(){this.currentTime=0;this.state='running';this.sampleRate=12000;this.voices=[];this.buffers=0;}
 createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}
 createBuffer(channels,size){this.buffers++;return {duration:size/this.sampleRate,copyToChannel(){}};}
 createBufferSource(){const v={connect(){},disconnect(){},start(t){this.at=t;},stop(){this.stopped=true;}};this.voices.push(v);return v;}
 createOscillator(){const v={type:'sine',frequency:{setValueAtTime(n){v.frequencyValue=n;}},connect(){},disconnect(){},start(t){this.at=t;},stop(t){this.stopAt=t;this.stopped=true;}};this.voices.push(v);return v;}
 async close(){this.state='closed';}
}
function setup(){const a=new Media.Audio();a.context=new Context();a.musicBus=a.sfxBus=a.voiceBus=a.context.createGain();const cfg=Palm.normalizeSettings({endless:false,songs:false,players:2,levels:[{bpm:120,duration:40,notes:[{beat:0,lanes:[0,1,2,3]},{beat:2,gesture:'pair',lanes:[0,2]}]}]});const g=new Palm.Game(cfg);g.start(0);return {a,g,origin:3*g.beatMs};}
test('Groove repeats musical subdivisions, changes phrases and fills, and remains on phase grids',()=>{
 const phase={stage:9,stageStartMs:0,nextStageAt:40000,beatMs:500,learning:false};const events=Media.grooveEvents({from:0,to:32000,seed:1,phases:[phase]});assert.ok(new Set(events.map(e=>e.drum)).size>=6);assert.ok(events.every(e=>Math.abs(e.at/125-Math.round(e.at/125))<1e-8));assert.equal(new Set(events.map(e=>e.id)).size,events.length);
 const phrase=n=>events.filter(e=>e.at>=n*8000&&e.at<(n+1)*8000).map(e=>[e.at-n*8000,e.drum]);assert.notDeepEqual(phrase(0),phrase(1));assert.notDeepEqual(events,Media.grooveEvents({from:0,to:32000,seed:2,phases:[phase]}));
 const boundary=Media.grooveEvents({from:1900,to:2400,phases:[{...phase,nextStageAt:2000},{...phase,stage:10,stageStartMs:2000,beatMs:480}]});assert.equal(new Set(boundary.map(e=>e.id)).size,boundary.length);assert.ok(boundary.some(e=>e.at===2000));
});
test('Backing reserves each object instrument and never auto-plays the player melody',()=>{
 const {a,g,origin}=setup(),phase={stage:1,stageStartMs:0,nextStageAt:40000,beatMs:500};a.sequence(g,origin);
 const note=g.notes[0],events=Media.arrangementEvents({from:note.at,to:note.at+1,seed:g.seed,phases:[phase],notes:g.notes});
 assert.ok(events.every(e=>!e.id.startsWith('melody:')&&!e.id.startsWith('n:')));
 assert.ok(events.filter(e=>e.drum).every(e=>!Media.INSTRUMENTS.includes(e.drum)));
 const count=a.context.voices.length,buffers=a.context.buffers;a.sequence(g,origin);assert.equal(a.context.voices.length,count);assert.equal(a.context.buffers,buffers);
 const instruments=[];a.drum=(kind,time,velocity,bus,lane)=>instruments.push({kind,time,lane});a.context.currentTime=1.035;a.hitFX({lanes:[0,1,2,3],noteAtMs:1000,gameTimeMs:1035});assert.deepEqual(instruments.map(v=>v.kind),Media.INSTRUMENTS);assert.ok(instruments.every(v=>v.time===1.035));
});
test('A 700 ms main-thread stall retains queued audio; scheduler resumes without a burst of overdue beats',()=>{
 const {a,g,origin}=setup();a.sequence(g,origin);assert.ok(a.context.voices.some(v=>v.at>=.7&&v.at<=1.5));a.context.currentTime=.7;const count=a.context.voices.length;a.sequence(g,origin+700);assert.ok(a.context.voices.slice(count).every(v=>v.at>=.7));
 a.context.currentTime=4;const before=a.context.voices.length;a.sequence(g,origin+4000);assert.ok(a.context.voices.slice(before).every(v=>v.at>=4));assert.ok(a.context.voices.length-before<40);
});
test('Long sessions keep schedule keys bounded; pause cancels queued music and restart does not reuse the old timeline',async()=>{
 const {a,g,origin}=setup();let max=0;for(let t=0;t<180000;t+=250){a.context.currentTime=t/1000;a.sequence(g,origin+t);max=Math.max(max,a.sequenceKeys.size);}assert.ok(max<150,max);const voices=[...a.musicNodes];a.pause();assert.ok(voices.every(v=>v.stopped));assert.equal(a.sequenceKeys.size,0);assert.equal(a.pump,null);a.context.currentTime=200;g.start(200000);a.sequence(g,201500);assert.ok(a.sequenceKeys.size);await a.destroy();assert.equal(a.kit.size,0);
});

test('Tactile FX PCM buffers render cleanly without disturbing standard 9-drum kit',()=>{
 const {a}=setup();
 for(const kind of ['handclap','tableslap','pneumatic','jam-crunch','stick']){
  const buf=a.fxBuffer(kind);
  assert.ok(buf);assert.ok(buf.duration>0.05);
 }
 assert.equal(a.fxKit.size,5);
 for(const drum of Media.DRUMS)a.drumBuffer(drum);
 assert.equal(a.kit.size,9);
});

test('hitFX and missFX trigger without throwing and generate voices',()=>{
 const {a}=setup();
 // Test single palm hit
 a.hitFX({lanes:[0],gesture:'clap',grade:'good',combo:1,stage:1,bpm:120,gameTimeMs:1000});
 // Test dual table palm hit ("2 PALMAS · MESA")
 a.hitFX({lanes:[0,1],gesture:'clap',grade:'perfect',combo:10,stage:2,bpm:130,gameTimeMs:2000});
 // Test combined color clap ("APLAUDIR")
 a.hitFX({lanes:[0,1],gesture:'pair',grade:'perfect',combo:20,stage:3,bpm:140,gameTimeMs:3000});
 assert.ok(a.context.voices.length>=3);
 // Test missFX with different jam pressure levels
 const before=a.context.voices.length;
 a.missFX({jammed:1,maxLives:5,bpm:120,gameTimeMs:4000});
 a.missFX({jammed:4,maxLives:5,bpm:120,gameTimeMs:5000});
 assert.ok(a.context.voices.length>before);
});

test('Backing, object melody and hit reward use the same chord and key at a non-zero phase origin',()=>{
 const phase={stage:5,stageStartMs:17321,beatMs:60000/137,nextStageAt:34000},at=phase.stageStartMs+9*phase.beatMs;
 const note={id:'sync',at,lanes:[0,1,2,3],gesture:'clap'},seed=321,frame=Media.musicFrame({at,phase,seed});
 const melody=Media.playerEvents(note,{phase,seed}).filter(e=>e.voice);assert.equal(melody.length,4);assert.ok(melody.every(e=>frame.chord.some(n=>[12,24].some(o=>Math.abs(e.frequency-frame.hz(n+o))<1e-7))));
 const {a}=setup(),tones=[];a.context.currentTime=2;a.musicalVoice=(e,t)=>tones.push({...e,t});a.hitFX({lanes:note.lanes,seed,bpm:137,stage:5,noteAtMs:at,gameTimeMs:at-50,phaseStartMs:phase.stageStartMs});assert.ok(tones.every(e=>Math.abs(e.t-2)<1e-8));assert.deepEqual(tones.map(e=>e.frequency),melody.map(e=>e.frequency));
 const grid=a.quantizeTime(at+23,137,4,phase.stageStartMs);assert.ok(Math.abs(grid-(2+(phase.beatMs/4-23)/1000))<1e-7);
});
test('Melodic scheduling crosses a tempo change without duplicate or off-grid backing events',()=>{
 const phases=[{stage:1,stageStartMs:0,nextStageAt:2000,beatMs:500},{stage:2,stageStartMs:2000,nextStageAt:10000,beatMs:60000/137}];
 const events=Media.arrangementEvents({from:1700,to:6000,seed:7,phases});assert.equal(new Set(events.map(e=>e.id)).size,events.length);
 for(const event of events){const p=event.at<2000?phases[0]:phases[1],slot=(event.at-p.stageStartMs)/(p.beatMs/4);assert.ok(Math.abs(slot-Math.round(slot))<1e-7);if(event.frequency)assert.ok(Number.isFinite(event.frequency)&&event.frequency>0);}
});
test('Pause cancels harmonic rewards, and imported music does not receive an unrelated synthesized key',()=>{
 const {a}=setup();a.hitFX({gesture:'pair',lanes:[0,1],grade:'perfect',noteAtMs:2000,gameTimeMs:1900});assert.ok(a.musicNodes.size);const scheduled=[...a.musicNodes];a.pause();assert.ok(scheduled.every(v=>v.stopped));assert.equal(a.musicNodes.size,0);
 a.buffer={duration:20};a.hitFX({lanes:[0],gameTimeMs:2000});assert.equal(a.musicNodes.size,0);
});

test('Pausing during count-in also cancels future voice-bus ticks and tones',()=>{
 const {a,g}=setup();a.sequence(g,0);assert.ok(a.sequenceKeys.has('count:2'));const pending=[...a.musicNodes];assert.ok(pending.length>0);a.pause();assert.equal(a.musicNodes.size,0);assert.ok(pending.every(v=>v.stopped));assert.equal(a.sequenceKeys.size,0);
});

test('Impact and spark PCM effects are finite, short, tapered and separate from the nine instrument kit',()=>{
 for(const kind of ['impact','spark']){const pcm=Media.fxPCM(kind,24000);assert.ok(pcm.length<5000);assert.ok(pcm.every(Number.isFinite));assert.equal(pcm[0],0);assert.ok(Math.abs(pcm.at(-1))<.01);assert.ok(pcm.every(v=>Math.abs(v)<1));}
});

test('Harmonic tables loop cleanly and keep bass, pluck and chord timbres distinct',()=>{
 const tables=['bass','pluck','pad'].map(v=>Media.voicePCM(v));
 for(const pcm of tables){assert.equal(pcm.length,512);assert.ok(pcm.every(Number.isFinite));assert.equal(pcm[0],0);assert.ok(Math.abs(pcm.at(-1))<.05);assert.ok(pcm.every(v=>Math.abs(v)<=1));}
 assert.notDeepEqual(tables[0],tables[1]);assert.notDeepEqual(tables[1],tables[2]);
});
test('Pitched voices reuse three tables and one source per note, and release them on destroy',async()=>{
 const {a}=setup();for(let i=0;i<90;i++)a.musicalVoice({voice:['bass','pluck','pad'][i%3],frequency:130.81+i,duration:.2,velocity:.1},i*.1);
 assert.equal(a.context.buffers,3);assert.equal(a.context.voices.length,90);assert.equal(a.voiceKit.size,3);await a.destroy();assert.equal(a.voiceKit.size,0);assert.equal(a.nodes.size,0);
});
test('The scheduler advances its horizon without losing notes on the exclusive interval boundary',()=>{
 const {a,g,origin}=setup();a.sequence(g,origin);assert.equal(a.scheduledThrough,1500);const boundary=Media.arrangementEvents({from:1500,to:1550,seed:g.seed,phases:[{stage:1,stageStartMs:0,nextStageAt:40000,beatMs:500}],notes:g.notes});a.context.currentTime=.05;a.sequence(g,origin+50);assert.equal(a.scheduledThrough,1550);for(const event of boundary)assert.equal(a.sequenceKeys.get(event.id),event.at);const voices=a.context.voices.length;a.sequence(g,origin+50);assert.equal(a.context.voices.length,voices);a.pause();assert.equal(a.scheduledThrough,null);
});
test('Short introductory phases advance the chord progression and the hit reward follows the new phase',()=>{
 const first={stage:1,beatMs:1000,stageStartMs:0,nextStageAt:16000},second={stage:2,beatMs:900,stageStartMs:16000,nextStageAt:30400},seed=5,at=17800;
 assert.notDeepEqual(Media.musicFrame({at:0,phase:first,seed}).chord,Media.musicFrame({at:16000,phase:second,seed}).chord);
 const note={id:'new-phase',at,lanes:[0,1],gesture:'pair'},melody=Media.playerEvents(note,{phase:second,seed}).filter(e=>e.voice);
 const {a}=setup(),rewards=[];a.musicalVoice=e=>rewards.push(e.frequency);a.hitFX({lanes:note.lanes,gesture:'pair',seed,stage:2,bpm:60000/900,noteAtMs:at,gameTimeMs:at,phaseStartMs:16000});assert.deepEqual(rewards,melody.map(e=>e.frequency));
});

test('The backing leaves the player note audible only on a hit, including pair claps and off-beat charts',()=>{
 const phase={stage:3,stageStartMs:0,nextStageAt:8000,beatMs:500},notes=[{id:'yellow',at:0,lanes:[0],gesture:'clap'},{id:'clap',at:500,lanes:[0,1],gesture:'pair'},{id:'green',at:1375,lanes:[2],gesture:'clap'}];
 const backing=Media.arrangementEvents({from:0,to:8000,seed:3,phases:[phase],notes});
 assert.ok(!backing.some(e=>e.at===0&&e.drum==='kick'));assert.ok(!backing.some(e=>e.at===500&&e.drum==='snare'));assert.ok(!backing.some(e=>e.fx||e.id.startsWith('melody:')));
 assert.equal(Media.playerEvents(notes[0],{phase,seed:3})[0].drum,'kick');assert.equal(Media.playerEvents(notes[1],{phase,seed:3})[0].drum,'handclap');assert.equal(Media.playerEvents(notes[2],{phase,seed:3})[0].drum,'tom-high');
 const halves=[...Media.arrangementEvents({from:0,to:1375,seed:3,phases:[phase],notes}),...Media.arrangementEvents({from:1375,to:8000,seed:3,phases:[phase],notes})];assert.deepEqual(halves.sort((a,b)=>a.id.localeCompare(b.id)),[...backing].sort((a,b)=>a.id.localeCompare(b.id)));
});

test('Imported backing preserves player percussion; pause cancels even long cymbal tails',()=>{
 const {a}=setup();a.buffer={duration:30};a.drum('ride',0,.5,'sfx',3);const source=[...a.nodes][0];assert.ok(source);a.update(500,120,true);assert.ok(a.nodes.has(source),'Imported music must not cancel the player instrument');a.pause();assert.equal(a.nodes.size,0);assert.equal(a.musicNodes.size,0);assert.equal(source.stopped,true);
});
