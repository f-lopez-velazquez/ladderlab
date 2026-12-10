/* Original Web Serial implementation of the Uno ATmega328P STK500v1 wire protocol.
   No erase/fuse/EEPROM/bootloader commands. Flashing is called only by the confirmed UI action.
   Protocol references and artifact provenance: firmware/UNO_BRIDGE.txt. */
(function(root){
 'use strict';
 const LIMIT=32256,PAGE=128,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 function failure(code,message){return Object.assign(new Error(message),{code});}
 function parseHex(text){
  const image=new Uint8Array(LIMIT).fill(255),written=new Set();let base=0,end=0,eof=false;
  for(const line of String(text).trim().split(/\r?\n/)){
   if(!/^:[\da-f]+$/i.test(line)||line.length%2!==1||eof)throw failure('UNO_HEX','El firmware HEX no es válido.');
   const bytes=Uint8Array.from(line.slice(1).match(/../g),b=>parseInt(b,16)),length=bytes[0],type=bytes[3],address=bytes[1]*256+bytes[2];
   if(bytes.length!==length+5||bytes.reduce((s,b)=>s+b,0)%256)throw failure('UNO_HEX','El firmware tiene una suma de comprobación incorrecta.');
   if(type===0){
    if(base+address+length>LIMIT)throw failure('UNO_HEX','El firmware invade la zona reservada al bootloader del Uno.');
    for(let i=0;i<length;i++){const at=base+address+i;if(written.has(at))throw failure('UNO_HEX','El firmware contiene direcciones duplicadas.');written.add(at);image[at]=bytes[4+i];}
    end=Math.max(end,base+address+length);
   }else if(type===1){if(length!==0||address!==0)throw failure('UNO_HEX','Fin de firmware inválido.');eof=true;}
   else if(type===2||type===4){if(length!==2||address!==0)throw failure('UNO_HEX','Dirección extendida inválida.');base=(bytes[4]*256+bytes[5])*(type===4?65536:16);}
   else throw failure('UNO_HEX','Tipo de registro HEX no admitido.');
  }
  if(!eof||!written.has(0)||end<2)throw failure('UNO_HEX','El firmware está incompleto.');
  return image.slice(0,Math.ceil(end/PAGE)*PAGE);
 }
 class Channel{
  constructor(port,timeout){
   this.reader=port.readable.getReader();this.writer=port.writable.getWriter();this.buffer=[];this.waiter=null;this.timeout=timeout;this.closed=false;
   this.pump=(async()=>{try{while(!this.closed){const{value,done}=await this.reader.read();if(done)break;if(value){this.buffer.push(...value);if(this.buffer.length>4096)this.buffer.splice(0,this.buffer.length-4096);this.drain();}}}
    catch(error){this.error=error;}finally{this.closed=true;this.waiter?.reject(this.error||failure('UNO_CLOSED','Se cerró el puerto durante la preparación.'));this.reader.releaseLock();}})();
  }
  drain(){if(this.waiter&&this.buffer.length>=this.waiter.count){const waiter=this.waiter;this.waiter=null;waiter.resolve(this.buffer.splice(0,waiter.count));}}
  take(count){
   if(this.closed)return Promise.reject(this.error||failure('UNO_CLOSED','La placa se desconectó.'));
   return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.waiter=null;reject(failure('UNO_TIMEOUT','El bootloader del Uno no respondió a tiempo. Revisa cable, puerto y modelo.'));},this.timeout);
    this.waiter={count,resolve:b=>{clearTimeout(timer);resolve(b);},reject:e=>{clearTimeout(timer);this.waiter=null;reject(e);}};this.drain();});
  }
  async command(bytes,count=0){
   this.buffer.length=0;let timer;
   try{await Promise.race([this.writer.write(Uint8Array.from([...bytes,0x20])),new Promise((_,reject)=>{timer=setTimeout(()=>reject(failure('UNO_WRITE_TIMEOUT','La escritura USB no terminó. Revisa el cable y libera el puerto antes de volver a preparar el Uno.')),this.timeout);})]);}finally{clearTimeout(timer);}
   let start;for(let i=0;i<128;i++){start=(await this.take(1))[0];if(start===0x14)break;if(start===0x15)throw failure('UNO_SYNC','El Uno no está sincronizado con su bootloader.');}
   if(start!==0x14)throw failure('UNO_SYNC','Respuesta de bootloader no reconocida.');
   const data=await this.take(count+1);if(data.pop()!==0x10)throw failure('UNO_SYNC','El Uno rechazó una orden de preparación.');return data;
  }
  async close(){this.closed=true;await this.reader.cancel().catch(()=>{});await this.pump;this.writer.releaseLock();}
 }
 async function flashUno(port,image,options={}){
  if(!(image instanceof Uint8Array)||!image.length||image.length%PAGE||image.length>LIMIT)throw failure('UNO_HEX','Imagen de firmware inválida para Uno.');
  const wait=options.wait||delay,progress=options.onProgress||(()=>{});let lastError;
  for(const baudRate of [115200,57600]){
   let channel,opened=false,written=false;
   try{
    progress({percent:3,message:`Abriendo el bootloader del Uno · ${baudRate} baudios…`});
    await port.open({baudRate});opened=true;channel=new Channel(port,options.timeout||700);
    if(!port.setSignals)throw failure('UNO_RESET','Este puerto no permite reiniciar el Uno. Usa el Agente local o Arduino IDE.');
    await port.setSignals({dataTerminalReady:false,requestToSend:false});await wait(250);
    await port.setSignals({dataTerminalReady:true,requestToSend:true});
    await port.setSignals({dataTerminalReady:false,requestToSend:false});await wait(100);
    let synced=false;for(let n=0;n<4;n++){try{await channel.command([0x30]);synced=true;break;}catch(error){lastError=error;}}
    if(!synced)throw lastError;
    const signature=await channel.command([0x75],3);
    if(signature.join(',')!=='30,149,15')throw failure('UNO_CHIP','La firma del microcontrolador no corresponde a ATmega328P. No se ha escrito firmware. Elige el perfil real de la placa.');
    await channel.command([0x50]);
    for(let at=0;at<image.length;at+=PAGE){
     await channel.command([0x55,(at/2)&255,(at/2)>>8]);written=true;
     await channel.command([0x64,0,PAGE,0x46,...image.subarray(at,at+PAGE)]);
     progress({percent:10+Math.round(55*(at+PAGE)/image.length),message:'Instalando el puente para control en vivo…'});
    }
    for(let at=0;at<image.length;at+=PAGE){
     await channel.command([0x55,(at/2)&255,(at/2)>>8]);const actual=await channel.command([0x74,0,PAGE,0x46],PAGE);
     if(actual.some((v,i)=>v!==image[at+i]))throw failure('UNO_VERIFY','La lectura de la memoria no coincide con el firmware. No se confirma la carga; vuelve a preparar el Uno.');
     progress({percent:65+Math.round(30*(at+PAGE)/image.length),message:'Verificando la memoria del Uno…'});
    }
    await channel.command([0x51]);progress({percent:100,message:'Memoria verificada. Reiniciando la conexión de control en vivo…'});
    return {board:'uno',chip:'ATmega328P',bytes:image.length,baudRate,verified:true};
   }catch(error){lastError=error;if(written||!['UNO_TIMEOUT','UNO_SYNC'].includes(error.code))throw error;}
   finally{if(channel)await channel.close();if(opened)await port.close();}
  }
  throw lastError;
 }
 async function fetchImage(base='firmware/',fetcher=root.fetch.bind(root),role={role:'usb'}){
  if(!['usb','gateway','node'].includes(role.role)||role.role==='node'&&(!Number.isInteger(role.address)||role.address<17||role.address>23))throw failure('UNO_HEX','Rol de firmware inválido.');
  const stem=role.role==='usb'?'uno-bridge':role.role==='gateway'?'uno-hub':'uno-node-'+role.address;
  const response=await fetcher(base+stem+'.json',{cache:'no-cache'});if(!response.ok)throw failure('UNO_DOWNLOAD','No se pudo obtener el firmware del Uno.');const manifest=await response.json();
  if(manifest.board!=='uno'||manifest.chip!=='ATmega328P'||manifest.file!==stem+'.hex'||role.role!=='usb'&&(manifest.role!==role.role||role.role==='node'&&manifest.address!==role.address)||!/^[a-f0-9]{64}$/.test(manifest.sha256))throw failure('UNO_HEX','Manifiesto de firmware inválido.');
  const hex=await fetcher(base+manifest.file,{cache:'no-cache'});if(!hex.ok)throw failure('UNO_DOWNLOAD','No se pudo descargar el firmware del Uno.');
  const bytes=new Uint8Array(await hex.arrayBuffer());if(bytes.length>100000)throw failure('UNO_HEX','Archivo de firmware fuera de límite.');
  const hash=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==manifest.sha256)throw failure('UNO_HEX','La descarga del firmware no coincide con su SHA-256. No se ha grabado nada.');
  return parseHex(new TextDecoder().decode(bytes));
 }
 const api={parseHex,flashUno,fetchImage};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UnoUpload=api;
})(globalThis);
