const {test}=require('node:test'),assert=require('node:assert/strict');
require('../public/palm-beat-stage.js');
const Palm=require('../public/palm-beat-model.js');

function mockCanvasContext(){
  const noop=()=>{};
  const gradient={addColorStop:noop};
  return {
    save:noop,restore:noop,translate:noop,rotate:noop,scale:noop,setTransform:noop,
    beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,arc:noop,ellipse:noop,bezierCurveTo:noop,quadraticCurveTo:noop,rect:noop,roundRect:noop,
    fill:noop,stroke:noop,clip:noop,clearRect:noop,fillRect:noop,strokeRect:noop,
    measureText:()=>({width:40}),fillText:noop,setLineDash:noop,drawImage:noop,
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    canvas:{width:1920,height:1080}
  };
}

test('PalmBeatStage renders 1P and 2P without throwing', ()=>{
  const ctx = mockCanvasContext();
  for(const players of [1, 2]){
    const cfg = Palm.normalizeSettings({players});
    const g = new Palm.Game(cfg);
    g.start(0);
    // Render initial state
    assert.doesNotThrow(()=>{
      globalThis.PalmBeatStage.draw(ctx, {
        w: 1920, h: 1080, time: 1000, wall: 1000,
        notes: g.notes, cfg, level: g.level, game: g,
        verdict: null, reduced: false,
        pistons: [false, false, false, false],
        gloveIndicators: [false, false, false, false]
      });
    });
    // Add jammed boxes to simulate box accumulation & crush
    g._miss('timeout', 'note-1');
    g._miss('wrong-color', 'note-2');
    g.stats.combo = 15;
    assert.doesNotThrow(()=>{
      globalThis.PalmBeatStage.draw(ctx, {
        w: 1366, h: 768, time: 2500, wall: 2500,
        notes: g.notes, cfg, level: g.level, game: g,
        verdict: {text: 'PERFECTO!', at: 2400, color: '#49dda5'},
        reduced: false,
        pistons: [true, false, false, false],
        gloveIndicators: [true, false, false, false]
      });
    });
    // Mobile viewport
    assert.doesNotThrow(()=>{
      globalThis.PalmBeatStage.draw(ctx, {
        w: 390, h: 844, time: 3000, wall: 3000,
        notes: g.notes, cfg, level: g.level, game: g,
        verdict: null, reduced: true,
        pistons: [false, false, false, false],
        gloveIndicators: [false, false, false, false]
      });
    });
    // Live animated operator hands: dual palm slam and air clap gestures
    g.events.push({type: 'hit', at: 3100, lanes: [0, 1], gesture: 'pair'});
    assert.doesNotThrow(()=>{
      globalThis.PalmBeatStage.draw(ctx, {
        w: 2560, h: 1440, time: 3200, wall: 3200,
        notes: g.notes, cfg, level: g.level, game: g,
        verdict: {text: 'PERFECTO!', at: 3100, color: '#ffd97d'},
        reduced: false,
        pistons: [true, true, false, false],
        gloveIndicators: [true, true, false, false]
      });
    });
  }
});


test('Hand belts stay separate in 1P and 2P; simultaneous table pieces share the exact detector time and x',()=>{
 for(const players of [1,2]){
  const layout=PalmBeatStage.conveyorTracks(players,300,220,4);
  assert.equal(layout.handY.length,players*2);assert.equal(layout.centers.length,players*2+1);
  assert.ok(layout.handY.every((y,i,a)=>!i||y-a[i-1]>layout.trackH));
  const note={id:'sync',at:2871.25,lanes:Array.from({length:players*2},(_,i)=>i),gesture:'clap',status:'pending'};
  const parts=PalmBeatStage.objectParts(note,layout.handY,layout.clapY);
  assert.equal(parts.length,players*2);assert.ok(parts.every(p=>!p.combined&&p.at===note.at));
  assert.deepEqual(parts.map(p=>p.y),layout.handY);assert.ok(parts.every(p=>p.lanes.length===1));
 }
});
test('Every air clap is one two-color piece on the clap belt, never a linked table pair',()=>{
 const layout=PalmBeatStage.conveyorTracks(2,300,220,4);
 for(const lanes of Palm.PAIRS){const parts=PalmBeatStage.objectParts({gesture:'pair',lanes,at:1234},layout.handY,layout.clapY);assert.equal(parts.length,1);assert.deepEqual(parts[0].lanes,lanes);assert.equal(parts[0].combined,true);assert.equal(parts[0].y,layout.clapY);}
});
