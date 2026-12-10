/* Pure instructional clock. Reading pauses never alter the recorded PLC time. */
(function(root){
  'use strict';
  function create(data){
    const segments=[],steps=[];let clock=0,process=0,lastAction=null;
    const add=(kind,duration,from,to,step,fromId,toId)=>{if(duration<=0)return;segments.push({start:clock,end:clock+duration,kind,from,to,step,fromId,toId});clock+=duration;};
    data.cues.forEach((cue,i)=>{
      const before=Math.max(process,cue.at-100);
      add('run',before-process,process,before,Math.max(0,i-1),lastAction,lastAction);
      steps.push(clock);
      if(cue.gesture!=='observe'){
        add('move',900,before,before,i,lastAction,cue.targetId);
        lastAction=cue.targetId;
      }
      add('explain',4000,cue.at,cue.at,i,lastAction,lastAction);
      process=cue.at;
    });
    add('run',data.duration-process,process,data.duration,data.cues.length-1,lastAction,lastAction);
    const duration=clock;
    function sample(time){
      const t=Math.max(0,Math.min(duration,Number(time)||0));
      const s=segments.find(s=>t<s.end)||segments.at(-1);
      const progress=Math.min(1,Math.max(0,(t-s.start)/(s.end-s.start)));
      const at=s.from+(s.to-s.from)*progress;
      return {...s,progress,at,frame:Math.min(data.frames.length-1,Math.floor((at+.0001)/100)),done:t===duration};
    }
    return {segments,steps,duration,sample};
  }
  // Formato 3: cada cuadro trae sólo lo que cambió; aquí se reconstruyen los estados completos.
  function expand(frames){
    const states={};
    return frames.map(f=>{
      for(const [id,change] of Object.entries(f.d||{})){
        states[id]=states[id]||{};
        for(const [k,v] of Object.entries(change))if(v===null)delete states[id][k];else states[id][k]=v;
      }
      return {at:f.at,on:f.on,states:JSON.parse(JSON.stringify(states))};
    });
  }
  const api={create,expand};if(typeof module==='object'&&module.exports)module.exports=api;else root.PracticeTimeline=Object.freeze(api);
})(typeof window==='undefined'?globalThis:window);
