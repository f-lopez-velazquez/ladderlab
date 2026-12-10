/* Scheduler ticker adapted from cwilso/metronome, Copyright (c) 2014 Chris Wilson.
   MIT; notice at vendor/metronome.LICENSE.txt. Main thread receives no musical clock authority:
   AudioContext time and an already queued 1.5 s of voices determine onset, not timer ticks. */
'use strict';let timer=null;
self.onmessage=({data})=>{if(data==='stop'){clearInterval(timer);timer=null;}else if(data==='start'&&!timer){timer=setInterval(()=>postMessage('tick'),25);postMessage('tick');}};
