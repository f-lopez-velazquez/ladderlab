/* One Ladder image, independent Firmata links. GPIO numbers are local to each
   board; a failed link invalidates the whole group until explicit verification. */
(function(root){
 'use strict';
 const P=typeof module!=='undefined'&&module.exports?require('./project'):root.LadderProject;
 const {FirmataSession}=typeof module!=='undefined'&&module.exports?require('./firmata'):root;
 const tagged=(d,error)=>Object.assign(new Error(`${d.name}: ${error.message||error}`),{code:error.code,device:d.id});
 class Group {
  constructor(project){this.project=project;this.links=new Map();this.ready=false;this.generation=0;}
  get devices(){return P.devicesOf(this.project);}
  add(id,codec){if(this.links.has(id))throw new Error('Esta placa ya está conectada.');if(!this.devices.some(d=>d.id===id))throw new Error('Placa desconocida.');this.links.set(id,codec);}
  get lastReply(){return this.links.size?Math.min(...[...this.links.values()].map(c=>c.lastReply||0)):0;}
  get version(){return [...new Set([...this.links.values()].map(c=>c.version))].join(' / ');}
  get firmware(){return {name:(P.networkMode(this.project)==='i2c'?'Red I²C de ':'Red USB de ')+this.devices.length+' placas'};}
  get mapping(){return this.project.tablaMapeo;}
  query(){for(const c of this.links.values())c.query();}
  stop(){for(const c of this.links.values())c.stop();}
  invalidate(){++this.generation;this.ready=false;this.stop();}
  check(project=this.project){
   P.validateMapping(project.tablaMapeo,project.board,project.devices,project.network);
   if(P.hardwareSignature({...project,tablaMapeo:{}})!==P.hardwareSignature({...this.project,tablaMapeo:{}}))
    throw new Error('Las placas cambiaron. Desconecta el grupo y conecta cada placa con su nuevo modelo.');
   for(const d of this.devices){const c=this.links.get(d.id);if(!c?.ready)throw new Error(`${d.name}: falta conectar y confirmar el firmware.`);try{c.checkMapping(P.mappingForDevice(project,d.id),d.board);}catch(e){throw tagged(d,e);}}
  }
  async repairProject(project,options={}){
   const token=++this.generation;
   this.ready=false;
   try{
    this.check(project);this.stop();this.project=project;
    const results=await Promise.allSettled(this.devices.map(async d=>{
     try{return {device:d,result:await this.links.get(d.id).repair(P.mappingForDevice(project,d.id),options,d.board)};}catch(e){throw tagged(d,e);}
    }));
    const bad=results.find(r=>r.status==='rejected');if(bad)throw bad.reason;
    if(token!==this.generation)throw new Error('La red cambió durante la verificación. Conecta y verifica todas de nuevo.');
    this.ready=true;return this.combine(results.map(r=>r.value));
   }catch(e){this.invalidate();throw e;}
  }
  repair(mapping,options={},board=this.project.board){return this.repairProject({...this.project,board,tablaMapeo:mapping},options);}
  configure(mapping,board){this.check({...this.project,board:board||this.project.board,tablaMapeo:mapping});this.stop();this.project={...this.project,tablaMapeo:mapping};for(const d of this.devices)this.links.get(d.id).configure(P.mappingForDevice(this.project,d.id),d.board);this.ready=false;}
  async verify(timeout){
   const token=this.generation;
   try{
    this.check();const results=await Promise.allSettled(this.devices.map(async d=>{try{return {device:d,result:await this.links.get(d.id).verify(timeout)};}catch(e){throw tagged(d,e);}}));
    const bad=results.find(r=>r.status==='rejected');if(bad)throw bad.reason;
    if(token!==this.generation)throw new Error('La red se cerró durante la verificación.');
    this.ready=true;return this.combine(results.map(r=>r.value));
   }catch(e){this.invalidate();throw e;}
  }
  combine(results){return {pins:results.reduce((n,r)=>n+r.result.pins,0),version:this.version,firmware:this.firmware,devices:results.map(({device,result})=>({id:device.id,name:device.name,board:device.board,...result})),states:Object.fromEntries(results.flatMap(({device,result})=>Object.entries(result.states||{}).map(([pin,s])=>[device.id+':'+pin,{...s,pin:Number(pin),device:device.id,label:device.name+' · '+P.pinLabel(device.board,Number(pin))}])))};}
  outputs(values){if(!this.ready)throw new Error('La red USB no está verificada; las salidas permanecen detenidas.');for(const c of this.links.values())c.outputs(values);}
 }
 class SerialLink {
  constructor(port,onInput,onFailure){this.port=port;this.onFailure=onFailure;this.closed=false;this.queue=Promise.resolve();this.codec=new FirmataSession(bytes=>this.write(bytes),onInput);}
  write(bytes){if(this.closed)return;this.queue=this.queue.then(()=>{if(this.closed)return;return this.writer?.write(Uint8Array.from(bytes));}).catch(e=>this.fail(e));}
  fail(e){if(this.closed||this.failed)return;this.failed=true;this.codec.ready=false;this.reject?.(e);this.onFailure?.(e);}
  async open(baudRate=57600){
   await this.port.open({baudRate});if(this.closed){try{await this.port.close();}catch{}throw new Error('Conexión cancelada.');}this.writer=this.port.writable.getWriter();this.reader=this.port.readable.getReader();
   this.reading=(async()=>{try{let recoveries=0;while(!this.closed){const reader=this.reader,stream=this.port.readable;try{while(!this.closed){const {value,done}=await reader.read();if(done){if(!this.closed)this.fail(new Error('USB desconectado.'));return;}this.codec.receive(value);}}catch(e){if(this.closed)return;if(!this.port.readable||this.port.readable===stream||!['NetworkError','FramingError','ParityError','BufferOverrunError','BreakError'].includes(e.name)||++recoveries>2)throw e;this.codec.pending=[];this.codec.command=null;this.codec.sysex=false;this.codec.sysexBytes=[];}finally{reader.releaseLock();}this.reader=this.port.readable.getReader();this.codec.query();}}catch(e){this.fail(e);}})();
   await new Promise((resolve,reject)=>{let ended=false;const finish=e=>{if(ended)return;ended=true;clearInterval(query);clearTimeout(timer);this.reject=null;e?reject(e):resolve();};this.reject=finish;this.codec.onReady=()=>finish();this.codec.onAutonomous=id=>finish(new Error('LADDERLAB_PROGRAM:'+id));const query=setInterval(()=>this.codec.query(),500),timer=setTimeout(()=>finish(new Error('El firmware no respondió. Prepara esta placa con el puente CodeGO.')),10000);this.codec.query();});
   if(this.failed||this.closed)throw new Error('La conexión USB se cerró durante la verificación.');
   return this.codec;
  }
  async close(){
   if(this.closing)return this.closing;
   return this.closing=(async()=>{const bounded=p=>new Promise(resolve=>{const timer=setTimeout(resolve,700);Promise.resolve(p).catch(()=>{}).then(()=>{clearTimeout(timer);resolve();});});this.codec.stop();await bounded(this.queue);this.closed=true;this.reject?.(new Error('Conexión cancelada.'));try{await bounded(this.reader?.cancel());}catch{}await bounded(this.reading);try{this.writer?.releaseLock();}catch{}try{await bounded(this.port.close());}catch{}})();
  }
 }
 const api={Group,SerialLink};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MultiBoard=api;
})(globalThis);
