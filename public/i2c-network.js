/* A single USB carries named, CRC-protected I2C transactions. The gateway's
   local I/O remains Firmata; each secondary has an independent logical codec. */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports;
 const P=node?require('./project'):root.LadderProject;
 const {FirmataSession}=node?require('./firmata'):root;
 const {Group}=node?require('./multi-board'):root.MultiBoard;
 const OP={RESET:1,MODE:2,OUTPUT:3,QUERY:4,STOP:5,POLL:6};
 function crc(bytes){let c=0;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=c&128?(c<<1)^7:c<<1;c&=255;}return c;}
 function encode({address,sequence,op,session,status=0,data=[]}){
  const bytes=[13,67,71,1,address,sequence,op,session,status,data.length];for(const b of data)bytes.push(b&127,b>>7);
  const c=crc(bytes);return [0xf0,...bytes,c&127,c>>7,0xf7];
 }
 function decode(bytes){
  if(bytes.length<12||bytes[0]!==13||bytes[1]!==67||bytes[2]!==71||bytes[3]!==1)return null;
  const n=bytes[9];if(n>31||bytes.length!==12+n*2||bytes.some(b=>b>127)||crc(bytes.slice(0,-2))!==(bytes.at(-2)|(bytes.at(-1)<<7)))throw new Error('Trama I²C dañada; se detuvo la red.');
  const data=[];for(let i=0;i<n;i++){if(bytes[11+i*2]>1)throw new Error('Codificación I²C inválida.');data.push(bytes[10+i*2]|bytes[11+i*2]<<7);}
  return {address:bytes[4],sequence:bytes[5],op:bytes[6],session:bytes[7],status:bytes[8],data};
 }
 function snapshot(bytes,device,session){
  if(bytes.length!==31||bytes[0]!==199||bytes[1]>>4!==1||crc(bytes.slice(0,30))!==bytes[30])throw new Error(`${device.name}: respuesta I²C incompleta o CRC incorrecto.`);
  if((bytes[1]&15)!==P.I2C_BOARDS[device.board].code)throw new Error(`${device.name}: el firmware corresponde a otro modelo. Prepara esta secundaria con su modelo y dirección.`);
  if(bytes[2]!==device.i2cAddress||bytes[4]!==session)throw new Error(`${device.name}: dirección o sesión cambiada. Verifica la red de nuevo.`);
  if(bytes[5])throw new Error(`${device.name}: la secundaria rechazó el comando (${bytes[5]}).`);
  return {pin:bytes[6],mode:bytes[7],value:bytes[8]|bytes[9]<<8,levels:bytes.slice(10,19),edges:bytes.slice(19,28),age:bytes[28]|bytes[29]<<8};
 }
 class Router {
  constructor(main,onFailure){this.main=main;this.onFailure=onFailure;this.queue=[];this.sequence=0;this.session=1+Math.floor(Math.random()*126);this.closed=false;this.previous=main.onSysex;main.onSysex=b=>{this.previous?.(b);this.receive(b);};}
  receive(bytes){
   if(bytes[0]!==13)return;
   try{const reply=decode(bytes),pending=this.pending;if(!reply||!pending||reply.address!==pending.address||reply.sequence!==pending.sequence||reply.op!==(pending.op|64)||reply.session!==this.session)return;
    clearTimeout(pending.timer);this.pending=null;
    if(reply.status){const message={1:'La dirección no respondió. Revisa alimentación, SDA/SCL y dirección.',2:'Lectura incompleta o bus sin respuesta.',3:'CRC incorrecto en el bus.',4:'La secundaria rechazó la configuración.',5:'La secundaria no confirmó a tiempo.'}[reply.status]||'Error del bus.';pending.reject(new Error(`${pending.device.name}: ${message}`));this.fail(new Error(`${pending.device.name}: ${message}`));}
    else{pending.resolve(reply.data);this.next();}
   }catch(e){this.fail(e);}
  }
  fail(error){if(this.failed||this.closed)return;this.failed=true;this.cancel(error);this.onFailure?.(error);}
  cancel(error){if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(error);this.pending=null;}for(const q of this.queue)q.reject(error);this.queue=[];}
  send(device,op,data=[],priority=false){
   if(this.closed||this.failed&&op!==OP.STOP)return Promise.reject(new Error('La red I²C está detenida.'));
   return new Promise((resolve,reject)=>{
    if(this.queue.length>512){reject(new Error('La cola I²C excedió su límite.'));this.fail(new Error('Bus I²C saturado.'));return;}
    const request={device,address:device.i2cAddress,op,data,resolve,reject};priority?this.queue.unshift(request):this.queue.push(request);this.next();
   });
  }
  next(){if(this.pending||this.closed||!this.queue.length)return;
   const q=this.pending=this.queue.shift();q.sequence=this.sequence=this.sequence%127+1;
   q.timer=setTimeout(()=>this.fail(new Error(`${q.device.name}: la principal no confirmó la transacción I²C.`)),1400);
   try{this.main.write(encode({...q,session:this.session}));}catch(e){this.fail(e);}
  }
  stop(device){
   // Discard queued output images so an old command cannot re-energize a node
   // after its STOP. Already running transactions are followed by the STOP.
   this.queue=this.queue.filter(q=>{if(q.address===device.i2cAddress&&q.op===OP.OUTPUT){q.resolve(null);return false;}return true;});
   return this.send(device,OP.STOP,[],true).catch(()=>{});
  }
  async close(devices){if(this.closed)return;await Promise.race([Promise.allSettled(devices.map(d=>this.stop(d))),new Promise(r=>setTimeout(r,450))]);this.closed=true;this.cancel(new Error('Red I²C cerrada.'));this.main.onSysex=this.previous;}
 }
 class NodeSession extends FirmataSession {
  constructor(device,router,onInput){super(()=>{},onInput);this.device=device;this.router=router;this.board=device.board;this.mapping={};this.version='I2C-1';this.firmware={name:'CodeGONode-5.7.0',version:'5.7'};this.pinStates={};this.synthetic=new Map();this.lastRaw=new Map();this.timers=new Set();this.analogIndex=0;this.initializing=true;}
  // NodeSession owns its typed I2C protocol; native Firmata must reject this role.
  checkMapping(mapping,board=this.board){const firmware=this.firmware;try{this.firmware=null;super.checkMapping(mapping,board);}finally{this.firmware=firmware;}}
  async transact(op,data=[]){const bytes=await this.router.send(this.device,op,data);if(!bytes)return null;const state=snapshot(bytes,this.device,this.router.session);this.lastReply=Date.now();this.lastState=state;if(!this.initializing)this.publish(state);return state;}
  async initialize(){await this.transact(OP.RESET);this.capabilities=Array.from({length:70},(_,pin)=>P.projectPinsFor({board:this.board,devices:[{id:'main',name:'Principal',board:this.board},{id:'other',name:'Secundaria',board:this.board}],network:{mode:'i2c'}},'%I0.0','main').includes(pin)?(P.BOARDS[this.board].analogOnly?.includes(pin)?[2]:[0,1,11]):[]);this.ready=true;}
  async repair(mapping,options={},board=this.board){
   this.initializing=true;this.lastOutput=null;this.lastOutputAt=0;this.synthetic.clear();for(const t of this.timers)clearTimeout(t);this.timers.clear();this.checkMapping(mapping,board);
   this.mapping=JSON.parse(JSON.stringify(mapping));await this.transact(OP.RESET);
   for(const [a,s]of Object.entries(mapping))if(/^%[IQ]/.test(a)&&s.pin!=null)await this.transact(OP.MODE,[s.pin,this.mode(a,s),Number(a.startsWith('%I')&&P.inputWiring(s.wiring).activeLow)]);
   const result=await this.verify();this.initializing=false;if(this.lastState)this.publish(this.lastState);return result;
  }
  async verify(){
   const states={};for(const [a,s]of Object.entries(this.mapping))if(/^%[IQ]/.test(a)&&s.pin!=null){const r=await this.transact(OP.QUERY,[s.pin]);if(r.pin!==s.pin||r.mode!==this.mode(a,s))throw new Error(`${this.device.name}: modo de ${P.pinLabel(this.board,s.pin)} sin confirmar.`);states[s.pin]={mode:r.mode,value:r.value,at:this.lastReply};}
   if(!Object.keys(states).length)await this.transact(OP.POLL);
   this.pinStates=states;return {pins:Object.keys(states).length,version:this.version,firmware:this.firmware,states};
  }
  async poll(){const analog=Object.entries(this.mapping).filter(([a,s])=>a.startsWith('%I')&&s.pin!=null&&this.mode(a,s)===2);return analog.length?this.transact(OP.QUERY,[analog[this.analogIndex++%analog.length][1].pin]):this.transact(OP.POLL);}
  query(){void this.poll().catch(e=>this.router.fail(e));}
  publish(state){
   for(const [a,s]of Object.entries(this.mapping))if(a.startsWith('%I')&&s.pin!=null){
    if(this.mode(a,s)===2){if(state.pin===s.pin&&state.mode===2)this.input(a,s,state.value>=512,{rawValue:state.value,mode:2});continue;}
    const raw=!!(state.levels[s.pin>>3]&(1<<(s.pin&7))),edge=!!(state.edges[s.pin>>3]&(1<<(s.pin&7))),low=P.inputWiring(s.wiring).activeLow;
    this.lastRaw.set(a,raw);
    if(edge&&raw===low){
     this.synthetic.set(a,Date.now()+25);this.input(a,s,!low,{capturedEdge:true});
     const t=setTimeout(()=>{this.timers.delete(t);if(this.synthetic.get(a)<=Date.now()){this.synthetic.delete(a);this.input(a,s,this.lastRaw.get(a));}},30);this.timers.add(t);
    }else this.input(a,s,(this.synthetic.get(a)||0)>Date.now()?!low:raw);
   }
  }
  outputs(values){const bits=Array(9).fill(0);for(const [a,s]of Object.entries(this.mapping))if(a.startsWith('%Q')&&s.pin!=null&&values[a])bits[s.pin>>3]|=1<<(s.pin&7);
   const key=bits.join(',');if(this.lastOutput===key&&Date.now()-this.lastOutputAt<250)return;
   this.lastOutput=key;this.lastOutputAt=Date.now();void this.transact(OP.OUTPUT,bits).catch(e=>this.router.fail(e));}
  stop(){this.lastOutput=null;this.lastOutputAt=0;void this.router.stop(this.device);}
  dispose(){for(const t of this.timers)clearTimeout(t);this.timers.clear();this.synthetic.clear();}
 }
 async function createGroup(project,main,onInput,onFailure){
  P.validateNetwork(project);const started=Date.now();main.query();while(!main.firmware&&Date.now()-started<1500)await new Promise(r=>setTimeout(r,15));
  if(!main.firmware?.name?.startsWith('CodeGOHub-5.7.'))throw new Error('La principal necesita el firmware de Principal I²C. Pulsa Preparar en su tarjeta; el puente USB normal no enruta el bus.');
  const group=new Group(project),router=new Router(main,e=>{group.invalidate();onFailure?.(e);});group.add('main',main);
  const children=group.devices.filter(d=>d.id!=='main');
  try{for(const d of children){const codec=new NodeSession(d,router,(a,v,r)=>onInput(a,v,{...r,device:d.id}));await codec.initialize();group.add(d.id,codec);}}
  catch(e){await router.close(children);throw e;}
  const repair=group.repairProject.bind(group),verify=group.verify.bind(group);
  group.repairProject=async(p,o={})=>{if(P.hardwareSignature({...p,tablaMapeo:{}})!==P.hardwareSignature({...group.project,tablaMapeo:{}}))throw new Error('La topología I²C cambió. Desconecta y prepara los roles de nuevo.');return repair(p,{timeout:8000,...o});};
  group.verify=()=>verify(8000);
  let polling=false;const timer=setInterval(async()=>{if(polling||!group.ready||router.closed||router.failed||router.queue.length)return;polling=true;try{for(const d of children){if(!group.ready)break;await group.links.get(d.id).poll();}}catch(e){router.fail(e);}finally{polling=false;}},12);
  group.close=async()=>{clearInterval(timer);for(const d of children)group.links.get(d.id).dispose();await router.close(children);};
  return group;
 }
 const api={OP,crc,encode,decode,snapshot,Router,NodeSession,createGroup};if(node)module.exports=api;else root.I2CNetwork=api;
})(globalThis);
