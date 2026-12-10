/* Test bench only. No physical USB: two independent ports and IPC GPIO control. */
const {EventEmitter}=require('node:events');
class SerialPort extends EventEmitter {
 static instances=new Map();
 static present=new Set(['/mock/board1','/mock/board2']);
 static async list(){return [1,2].map(n=>({path:'/mock/board'+n,manufacturer:'USB-SERIAL CH340',vendorId:'1a86',productId:'7523'})).filter(p=>SerialPort.present.has(p.path));}
 constructor(options){super();this.options=options;this.isOpen=false;this.modes={};this.inputs={0:options.path.endsWith('2')?4:0};this.outputs={};this.answer=true;SerialPort.instances.set(options.path,this);}
 open(callback){this.isOpen=true;process.send?.({type:'open',path:this.options.path});queueMicrotask(()=>callback());}
 write(raw,callback){const b=[...raw],reply=data=>{if(this.answer)queueMicrotask(()=>{if(this.isOpen)this.emit('data',Buffer.from(data));});};
  if(b[0]===0xf9)reply([0xf9,2,5]);
  if(b[0]===0xf0&&b[1]===0x6b)reply([0xf0,0x6c,...Array.from({length:25},()=>[0,1,1,1,11,1,127]).flat(),0xf7]);
  if(b[0]===0xf4)this.modes[b[1]]=b[2];
  if((b[0]&240)===0x90){this.outputs[b[0]&15]=b[1]|b[2]<<7;process.send?.({type:'gpio',path:this.options.path,outputs:this.outputs});}
  if(b[0]===0xf0&&b[1]===0x6d){const pin=b[2],mode=this.modes[pin]||0;reply([0xf0,0x6e,pin,mode,((mode===1?this.outputs:this.inputs)[pin>>3]||0)>>(pin&7)&1,0xf7]);}
  if((b[0]&240)===0xd0&&b[1]===1){const n=b[0]&15;reply([0x90|n,(this.inputs[n]||0)&127,(this.inputs[n]||0)>>7]);}
  callback?.();
 }
 raw(pin,high){const port=pin>>3,bit=1<<(pin&7);this.inputs[port]=high?(this.inputs[port]||0)|bit:(this.inputs[port]||0)&~bit;this.emit('data',Buffer.from([0x90|port,this.inputs[port]&127,this.inputs[port]>>7]));}
 drain(callback){callback();}
 close(callback){this.isOpen=false;this.emit('close');callback?.();}
}
process.on('message',m=>{if(m.type==='attach_port'){SerialPort.present.add(m.path);return;}if(m.type==='detach_port'){SerialPort.present.delete(m.path);return;}const port=SerialPort.instances.get(m.path);if(!port)return;if(m.type==='input')port.raw(m.pin,m.high);if(m.type==='unplug')port.close(()=>{});if(m.type==='silent')port.answer=false;});
if(process.env.CODEGO_MULTI_TEST_PRELOAD==='1')require.cache[require.resolve('serialport')]={exports:{SerialPort}};
module.exports={SerialPort};
