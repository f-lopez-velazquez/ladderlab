/* Isolated checks use the production interpreter; no reference program or USB. */
'use strict';
importScripts('project.js?v=7.22.0','ladder-engine.js?v=7.22.0','topo-model.js?v=7.22.0');
self.onmessage=event=>{
  try{self.postMessage({ok:true,results:TopoGame.evaluateProgram(event.data,LadderEngine)});}
  catch(error){self.postMessage({ok:false,error:String(error.message||error)});}
};
