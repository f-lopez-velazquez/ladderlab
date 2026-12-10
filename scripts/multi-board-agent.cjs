/* Multiple independent USB links owned by one browser. No pin is addressed
   without its board. A disconnect closes the group and stops healthy boards. */
const P=require('../public/project'),{FirmataSession}=require('../public/firmata');
const {Group}=require('../public/multi-board'),I2C=require('../public/i2c-network');
class AgentGroup {
 constructor(SerialPort,emit,busy=()=>false){this.SerialPort=SerialPort;this.emit=emit;this.busy=busy;this.links=new Map();this.owner=null;this.generation=0;this.closing=null;this.lastHeartbeat=0;}
 async open(owner,project,ports){
  if(this.owner||this.closing)throw new Error('Hay una red USB abierta o cerrándose. Desconéctala primero.');
  project=P.normalizeProject(project);const devices=P.devicesOf(project),isBus=P.networkMode(project)==='i2c',physical=isBus?devices.slice(0,1):devices;
  if(!Array.isArray(ports)||ports.length!==physical.length)throw new Error('Selecciona un puerto distinto para cada placa.');
  const paths=new Set(),ids=new Set(),available=await this.SerialPort.list();
  for(const p of ports){if(!physical.some(d=>d.id===p.id)||ids.has(p.id)||paths.has(p.path)||!available.some(a=>a.path===p.path)||![57600,115200].includes(p.baudRate))throw new Error('Cada placa necesita un puerto USB disponible, único y una velocidad válida.');const actual=available.find(a=>a.path===p.path);if(p.serialNumber&&actual.serialNumber!==p.serialNumber)throw new Error('La identidad USB de '+p.path+' cambió. Vuelve a seleccionar y localizar esta placa.');paths.add(p.path);ids.add(p.id);}
  // Reserve synchronously after enumeration, before opening any device.
  if(this.owner||this.closing||this.busy())throw new Error('Otra pestaña está utilizando las placas.');
  this.owner=owner;let group=this.group=new Group(project);const token=++this.generation;
  this.inputs={};this.reports={};
  try{
   for(const d of physical){
    const config=ports.find(p=>p.id===d.id);if(isBus&&config.baudRate!==115200)throw new Error('La principal I²C requiere 115200 baudios.');const port=new this.SerialPort({path:config.path,baudRate:config.baudRate,autoOpen:false});
    const entry={device:d,port,config};this.links.set(d.id,entry);
    const failed=e=>{entry.reject?.(e);if(this.owner===owner&&this.generation===token)void this.close(`${d.name}: ${e.message||e}`);};
    port.on('error',failed);port.on('close',()=>failed(new Error('USB desconectado; grupo detenido.')));
    await new Promise((resolve,reject)=>port.open(e=>e?reject(e):resolve()));
    if(this.generation!==token||this.owner!==owner){if(port.isOpen)await new Promise(r=>port.close(r));throw new Error('Conexión cancelada.');}
    const codec=new FirmataSession(bytes=>{if(port.isOpen)port.write(Buffer.from(bytes),e=>{if(e)failed(e);});},(a,value,report)=>{
     if(this.owner!==owner||this.generation!==token)return;
     this.inputs[a]=value;this.reports[a]={...report,device:d.id};
     if(this.group?.ready)this.emit(owner,'estadoPlanta',{placaConectada:true,entradas:{[a]:value},reports:{[a]:this.reports[a]}});
    });entry.codec=codec;port.on('data',b=>codec.receive(b));
    await new Promise((resolve,reject)=>{let ended=false;const finish=e=>{if(ended)return;ended=true;clearInterval(query);clearTimeout(timer);entry.reject=null;e?reject(e):resolve();};entry.reject=finish;codec.onReady=()=>finish();codec.onAutonomous=id=>finish(new Error(d.name+': tiene un programa autónomo. Prepara esta placa con el puente CodeGO.'));const query=setInterval(()=>codec.query(),500),timer=setTimeout(()=>finish(new Error(d.name+': el firmware no respondió. Prepara esta placa con el puente CodeGO.')),10000);codec.query();});
    if(this.generation!==token)throw new Error('Conexión cancelada.');
    group.add(d.id,codec);
   }
   if(isBus){
    group=this.group=await I2C.createGroup(project,this.links.get('main').codec,(a,value,report)=>{if(this.owner!==owner||this.generation!==token)return;this.inputs[a]=value;this.reports[a]=report;if(this.group?.ready)this.emit(owner,'estadoPlanta',{placaConectada:true,entradas:{[a]:value},reports:{[a]:report}});},e=>{if(this.owner===owner)void this.close(e.message);});
   }
   const verification=await group.repairProject(project);
   if(this.generation!==token)throw new Error('Conexión cancelada.');
   this.lastHeartbeat=Date.now();
   return {verification,entradas:{...this.inputs},reports:{...this.reports}};
  }catch(e){if(this.group===group)await this.close('No se completó la conexión de todas las placas.');throw e;}
 }
 require(owner){if(this.owner!==owner||!this.group)throw new Error('Conecta todas las placas desde esta pestaña.');}
 async configure(owner,project){this.require(owner);this.inputs={};this.reports={};const verification=await this.group.repairProject(P.normalizeProject(project));this.lastHeartbeat=Date.now();return {verification,entradas:{...this.inputs},reports:{...this.reports}};}
 async verify(owner){this.require(owner);return {verification:await this.group.verify()};}
 outputs(owner,values){this.require(owner);this.group.outputs(values);this.lastHeartbeat=Date.now();}
 stop(owner){if(this.owner===owner)this.group?.stop();}
 async close(reason='Red USB desconectada.'){
  if(this.closing)return this.closing;
  const owner=this.owner;this.owner=null;++this.generation;this.group?.invalidate();
  const oldGroup=this.group,links=[...this.links.values()];this.links.clear();
  return this.closing=(async()=>{
   if(oldGroup?.close)await oldGroup.close();
   for(const l of links)l.reject?.(new Error(reason));
   await Promise.allSettled(links.map(l=>new Promise(resolve=>{
    if(!l.port.isOpen)return resolve();let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timer);resolve();};const timer=setTimeout(()=>{try{l.port.close(()=>{});}catch{}finish();},800);
    l.port.drain(()=>{try{l.port.close(finish);}catch{finish();}});
   })));
   this.group=null;this.closing=null;if(owner)this.emit(owner,'hardwareEstado',{conectada:false,mensaje:reason,multi:true});
  })();
 }
 monitor(){
  if(!this.owner||!this.group?.ready)return;
  if(Date.now()-this.lastHeartbeat>2000){this.group.stop();this.lastHeartbeat=Date.now();}
  this.group.query();
  if(Date.now()-this.group.lastReply>6000)void this.close('Una placa dejó de responder; red USB detenida. Conecta y verifica todas de nuevo.');
 }
}
module.exports={AgentGroup};
