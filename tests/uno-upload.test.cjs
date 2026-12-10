const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const {parseHex,flashUno,fetchImage}=require('../public/uno-upload.js');
const hex=fs.readFileSync('public/firmware/uno-bridge.hex'),image=parseHex(hex.toString());
const record=(at,type,data=[])=>{const bytes=[data.length,at>>8,at&255,type,...data];return ':'+[...bytes,(-bytes.reduce((s,b)=>s+b,0))&255].map(b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();};
const eof=record(0,1);
function port(options={}){
 const mock={commands:[],opens:[],closes:0,memory:new Uint8Array(32256),address:0,
  async open({baudRate}){this.opens.push(baudRate);this.baud=baudRate;this.readable=new ReadableStream({start:c=>this.controller=c});this.writable=new WritableStream({write:raw=>{
   const b=[...raw];this.commands.push(b);if(options.stalledWrite)return new Promise(()=>{});if(options.silent||options.slowOnly&&this.baud===115200)return;
   let answer=[];if(b[0]===0x75)answer=options.signature||[0x1e,0x95,0x0f];
   if(b[0]===0x55)this.address=(b[1]+b[2]*256)*2;
   if(b[0]===0x64)this.memory.set(b.slice(4,-1),this.address);
   if(b[0]===0x74){answer=[...this.memory.subarray(this.address,this.address+128)];if(options.corrupt)answer[0]^=1;}
   const response=[0x14,...answer,0x10];this.controller.enqueue(Uint8Array.of(response[0]));queueMicrotask(()=>this.controller.enqueue(Uint8Array.from(response.slice(1))));
  }});},async setSignals(signals){this.signals=signals;},async close(){assert.equal(this.readable.locked,false);assert.equal(this.writable.locked,false);this.closes++;}};return mock;
}
test('published Uno firmware matches both source and HEX hashes and is entirely below the bootloader',()=>{
 const manifest=JSON.parse(fs.readFileSync('public/firmware/uno-bridge.json'));assert.equal(manifest.sha256,createHash('sha256').update(hex).digest('hex'));assert.equal(manifest.sourceSha256,createHash('sha256').update(fs.readFileSync('public/firmware/LadderLabBridge.ino')).digest('hex'));assert.equal(manifest.flashBytes,image.length);assert.ok(image.length<32256);assert.equal(image.length%128,0);
});
test('HEX validates checksums, end marker, duplicate addresses, unsupported records and bootloader boundary',()=>{
 assert.equal(parseHex(record(0,0,[1,2])+'\n'+eof)[0],1);
 for(const invalid of [record(0,0,[1,2]).slice(0,-2)+'00\n'+eof,record(0,0,[1,2]),record(0,0,[1,2])+'\n'+record(0,0,[3])+'\n'+eof,record(32256,0,[1])+'\n'+eof,record(0,5,[0,0,0,0])+'\n'+eof,record(0,4,[0,1])+'\n'+record(0,0,[1])+'\n'+eof,eof])assert.throws(()=>parseHex(invalid),{code:'UNO_HEX'});
});
test('Uno programs all pages and reads every byte back, even when replies are fragmented',async()=>{
 const mock=port(),progress=[];const result=await flashUno(mock,image,{wait:async()=>{},onProgress:p=>progress.push(p.percent)});
 assert.equal(result.verified,true);assert.deepEqual(mock.memory.subarray(0,image.length),image);assert.equal(mock.commands.filter(b=>b[0]===0x74).length,image.length/128);assert.ok(mock.commands.findIndex(b=>b[0]===0x75)<mock.commands.findIndex(b=>b[0]===0x64));assert.equal(progress.at(-1),100);assert.equal(mock.closes,1);
 assert.ok(mock.commands.every(b=>[0x30,0x75,0x50,0x55,0x64,0x74,0x51].includes(b[0])));
});
test('a different MCU signature prevents all flash writes and does not try another baud',async()=>{
 const mock=port({signature:[0x1e,0x98,0x01]});await assert.rejects(flashUno(mock,image,{wait:async()=>{}}),{code:'UNO_CHIP'});assert.equal(mock.commands.filter(b=>b[0]===0x64).length,0);assert.deepEqual(mock.opens,[115200]);assert.equal(mock.closes,1);
});
test('corrupt readback cannot report success or automatically retry flashing',async()=>{
 const mock=port({corrupt:true});await assert.rejects(flashUno(mock,image,{wait:async()=>{}}),{code:'UNO_VERIFY'});assert.deepEqual(mock.opens,[115200]);assert.equal(mock.closes,1);assert.equal(mock.commands.at(-1)[0],0x74);
});
test('old Uno bootloader at 57600 is probed only after a read-only failed sync',async()=>{
 const mock=port({slowOnly:true});assert.equal((await flashUno(mock,image,{timeout:4,wait:async()=>{}})).verified,true);assert.deepEqual(mock.opens,[115200,57600]);assert.equal(mock.commands.slice(0,4).every(b=>b[0]===0x30),true);assert.equal(mock.closes,2);
});
test('unresponsive bootloader times out, releases both stream locks and never writes memory',async()=>{
 const mock=port({silent:true});await assert.rejects(flashUno(mock,image,{timeout:4,wait:async()=>{}}),{code:'UNO_TIMEOUT'});assert.equal(mock.closes,2);assert.equal(mock.commands.every(b=>b[0]===0x30),true);
});
test('download integrity is checked before a firmware image is accepted',async()=>{
 const manifest=JSON.parse(fs.readFileSync('public/firmware/uno-bridge.json'));
 const fetcher=async url=>url.endsWith('.json')?new Response(JSON.stringify(manifest)):new Response(hex);
 assert.deepEqual(await fetchImage('firmware/',fetcher),image);manifest.sha256='0'.repeat(64);await assert.rejects(fetchImage('firmware/',fetcher),{code:'UNO_HEX'});
});
test('a blocked USB write has a deadline and releases the port without claiming a successful upload',async()=>{
 const mock=port({stalledWrite:true});await assert.rejects(flashUno(mock,image,{timeout:4,wait:async()=>{}}),{code:'UNO_WRITE_TIMEOUT'});assert.equal(mock.closes,1);assert.equal(mock.commands[0][0],0x30);
});
