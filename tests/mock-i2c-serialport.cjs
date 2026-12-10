const {EventEmitter}=require('node:events'),{I2CBench}=require('./i2c-bench.cjs');
class SerialPort extends EventEmitter{
 static instance=null;
 static async list(){return [{path:'/mock/gateway',manufacturer:'CodeGO simulated gateway',serialNumber:'TEST-I2C'}];}
 constructor(options){super();this.options=options;this.isOpen=false;this.bench=new I2CBench();this.bench.add(17);SerialPort.instance=this;this.bench.ondata=b=>{if(this.isOpen)this.emit('data',Buffer.from(b));};}
 open(cb){this.isOpen=true;process.send?.({type:'open',path:this.options.path});queueMicrotask(()=>cb());}
 write(b,cb){this.bench.write(b);process.send?.({type:'gpio',main:this.bench.local.outputs,nodes:Object.fromEntries(Object.entries(this.bench.nodes).map(([a,n])=>[a,n.outputs]))});cb?.();}
 drain(cb){cb();}close(cb){this.isOpen=false;this.emit('close');cb?.();}
}
process.on('message',m=>{const b=SerialPort.instance?.bench;if(!b)return;if(m.type==='input')b.raw(m.address,m.pin,m.high);if(m.type==='fault')b.nodes[17].fault=m.status;});
if(process.env.CODEGO_I2C_TEST_PRELOAD==='1')require.cache[require.resolve('serialport')]={exports:{SerialPort}};
module.exports={SerialPort};
