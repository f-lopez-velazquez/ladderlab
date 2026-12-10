const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../public/project'),B=require('../public/ladder-builder'),{LadderEngine}=require('../public/ladder-engine'),{FirmataSession}=require('../public/firmata'),N=require('../public/i2c-network'),{I2CBench}=require('./i2c-bench.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function project(){return P.normalizeProject({board:'uno',network:{mode:'i2c'},devices:[{id:'main',board:'uno',name:'Principal'},{id:'board2',board:'uno',name:'Guantes'}],tablaMapeo:{'%I0.0':{nombre:'BOTON_1',pin:2,wiring:'external-high'},'%I0.1':{nombre:'BOTON_2',pin:4,wiring:'pullup-low',device:'board2'},'%Q0.0':{nombre:'LED_1',pin:3},'%Q0.1':{nombre:'LED_2',pin:6,device:'board2'}},rungs:[B.compile({conditions:[{address:'%I0.0'}],output:'%Q0.1',type:'bobina'},'cross1'),B.compile({conditions:[{address:'%I0.1'}],output:'%Q0.0',type:'bobina'},'cross2')],plant:[]});}
async function bench(p=project(),onFail=()=>{}){const b=new I2CBench();P.devicesOf(p).slice(1).forEach(d=>b.add(d.i2cAddress,P.I2C_BOARDS[d.board].code));const e=new LadderEngine();e.rungs=p.rungs;e.tablaMapeo=p.tablaMapeo;const c=new FirmataSession(bytes=>b.write(bytes),(a,v)=>e.forzarEntrada(a,v));b.ondata=bytes=>c.receive(bytes);c.query();await sleep(10);const g=await N.createGroup(p,c,(a,v)=>e.forzarEntrada(a,v),onFail);return {b,e,c,g};}
test('I2C addresses persist; reserved SDA/SCL and unsupported models reject before changing GPIO',()=>{
 const p=project();assert.equal(p.devices[1].i2cAddress,17);assert.deepEqual(P.ioProject(P.normalizeProject(JSON.parse(JSON.stringify(p)))),P.ioProject(p));
 for(const board of Object.keys(P.I2C_BOARDS))for(const pin of Object.values(P.I2C_BOARDS[board]).slice(0,2)){
  const x=project();x.board=x.devices[0].board=board;x.tablaMapeo={'%Q0.0':{nombre:'ACTUADOR',pin}};assert.throws(()=>P.normalizeProject(x),/reservado/);
  assert.ok(!P.projectPinsFor({...x},'%Q0.0').includes(pin));
 }
 const bad=project();bad.devices.push({id:'b3',board:'uno',name:'Otra',i2cAddress:17});assert.throws(()=>P.normalizeProject(bad),/dirección distinta/);
 bad.devices.pop();bad.devices[1].board='uno_r4_wifi';assert.throws(()=>P.normalizeProject(bad),/USB independiente/);
 const many=project();many.devices=Array.from({length:8},(_,i)=>({id:i?'b'+i:'main',name:'Placa '+i,board:'uno'}));assert.deepEqual(P.devicesOf(many).slice(1).map(d=>d.i2cAddress),[17,18,19,20,21,22,23]);
 assert.notEqual(P.hardwareSignature(project()),P.hardwareSignature({...project(),network:{mode:'usb'}}));
});
test('USB sysex round-trips all bytes, rejects CRC and matches session/sequence/address',async()=>{
 const req={address:17,sequence:2,op:65,session:37,data:Array.from({length:31},(_,i)=>i*8)};assert.deepEqual(N.decode(N.encode(req).slice(1,-1)),{...req,status:0});
 const bad=N.encode(req).slice(1,-1);bad[10]^=1;assert.throws(()=>N.decode(bad),/dañada/);
 const writes=[],r=new N.Router({write:b=>writes.push(b)},()=>{}),d={name:'Secundaria',i2cAddress:17};const p=r.send(d,N.OP.POLL);const q=N.decode(writes[0].slice(1,-1));
 r.receive(N.encode({...q,op:q.op|64,session:q.session%126+1}).slice(1,-1));assert.ok(r.pending);
 r.receive(N.encode({...q,op:q.op|64,sequence:q.sequence+1}).slice(1,-1));assert.ok(r.pending);
 r.receive(N.encode({...q,op:q.op|64}).slice(1,-1));assert.deepEqual(await p,[]);await r.close([]);
});
test('One USB routes cross-board Ladder in both directions with HIGH/LOW polarity',async()=>{
 const {b,e,g}=await bench();try{assert.equal((await g.repairProject(project())).pins,4);for(let mask=0;mask<4;mask++){
 b.raw(0,2,!!(mask&1));b.raw(17,4,!(mask&2),false);await sleep(45);e.ejecutarCiclo(mask*10);g.outputs(e.salidas);await sleep(15);
 assert.equal(!!(b.local.outputs[0]&8),!!(mask&2));assert.equal(!!(b.nodes[17].outputs[0]&64),!!(mask&1));
 }}finally{g.invalidate();await g.close();}
});
test('Released short digital presses survive polling for an actual PLC scan; sustained images do not flood USB',async()=>{
 const {b,e,g}=await bench();try{await g.repairProject(project());b.raw(17,4,false);b.raw(17,4,true);let seen=false;for(let i=0;i<30;i++){await sleep(3);e.ejecutarCiclo(i*3);if(e.salidas['%Q0.0'])seen=true;}assert.equal(seen,true);assert.equal(e.salidas['%Q0.0'],false);
 const count=b.writes.length;for(let i=0;i<1000;i++)g.outputs({});await sleep(20);assert.ok(b.writes.slice(count).filter(x=>x[0]===240&&x[1]===13&&x[7]===3).length<=1);
 }finally{g.invalidate();await g.close();}
});
test('Bus faults invalidate the group and stop main/secondary; a repaired bus needs new verification',async()=>{
 let failure;const {b,g}=await bench(undefined,e=>failure=e);try{await g.repairProject(project());g.outputs({'%Q0.0':true,'%Q0.1':true});await sleep(10);b.nodes[17].fault=1;await sleep(70);assert.ok(failure);assert.equal(g.ready,false);assert.equal(b.local.outputs[0],0);assert.throws(()=>g.outputs({}),/no está verificada/);
 }finally{g.invalidate();await g.close();}
});
test('Wrong node model and ordinary USB firmware cannot pass I2C verification',async()=>{
 const p=project(),b=new I2CBench();b.add(17,3);const c=new FirmataSession(bytes=>b.write(bytes));b.ondata=x=>c.receive(x);c.query();await sleep(10);await assert.rejects(N.createGroup(p,c,()=>{},()=>{}),/otro modelo/);
 c.firmware={name:'CodeGOBridge-5.7.0'};await assert.rejects(N.createGroup(p,c,()=>{},()=>{}),/Principal I²C/);
});
test('Nano A6 analog digitalization and mixed four-model groups verify their own pins',async()=>{
 const p=project();p.devices[1].board='nano';p.tablaMapeo['%I0.1'].pin=20;p.tablaMapeo['%I0.1'].wiring='external-high';const x=await bench(P.normalizeProject(p));try{await x.g.repairProject(P.normalizeProject(p));x.b.nodes[17].analog[20]=768;await sleep(50);x.e.ejecutarCiclo(10);assert.equal(x.e.salidas['%Q0.0'],true);}finally{x.g.invalidate();await x.g.close();}
});
test('Prepared roles and every published Uno network image have source/HEX integrity',async()=>{
 const fs=require('node:fs'),crypto=require('node:crypto'),U=require('../public/uno-upload');
 for(const role of [{role:'gateway'},...Array.from({length:7},(_,i)=>({role:'node',address:17+i}))]){
 const stem=role.role==='gateway'?'uno-hub':'uno-node-'+role.address,m=JSON.parse(fs.readFileSync('public/firmware/'+stem+'.json'));
 const source=P.firmwarePrefix('uno',role)+fs.readFileSync('public/firmware/LadderLabBridge.ino','utf8');assert.equal(crypto.createHash('sha256').update(source).digest('hex'),m.sourceSha256);
 const image=await U.fetchImage('',async file=>({ok:true,arrayBuffer:async()=>Uint8Array.from(fs.readFileSync('public/firmware/'+file)).buffer,text:async()=>fs.readFileSync('public/firmware/'+file,'utf8'),json:async()=>JSON.parse(fs.readFileSync('public/firmware/'+file,'utf8'))}),role);assert.ok(image);
 }
});
test('Seven mixed secondaries share one USB and keep independent input/output images',async()=>{
 const raw={board:'uno',network:{mode:'i2c'},devices:['uno','nano','mega','leonardo','uno','nano','mega','leonardo'].map((board,i)=>({id:i?'b'+i:'main',board,name:'Estación '+i})),tablaMapeo:{},plant:[],rungs:[]};
 for(let i=0;i<8;i++){const device=i?'b'+i:'main';raw.tablaMapeo['%I0.'+i]={nombre:'ENTRADA_'+i,pin:4,wiring:'external-high',device};raw.tablaMapeo['%Q0.'+i]={nombre:'SALIDA_'+i,pin:6,device};raw.rungs.push(B.compile({conditions:[{address:'%I0.'+i}],output:'%Q0.'+((i+1)%8),type:'bobina'},'ring'+i));}
 const p=P.normalizeProject(raw),x=await bench(p);try{assert.equal((await x.g.repairProject(p)).devices.length,8);for(let i=0;i<8;i++){
 for(let j=0;j<8;j++)x.b.raw(j?16+j:0,4,i===j,false);await sleep(130);x.e.ejecutarCiclo(i*10);x.g.outputs(x.e.salidas);await sleep(30);
 for(let j=0;j<8;j++)assert.equal(!!((j?x.b.nodes[16+j].outputs:x.b.local.outputs)[0]&64),j===(i+1)%8);
 }}finally{x.g.invalidate();await x.g.close();}
});
test('Agent I2C opens only the gateway USB, enforces owner and stops the network on close',async()=>{
 const {AgentGroup}=require('../scripts/multi-board-agent.cjs'),{SerialPort}=require('./mock-i2c-serialport.cjs');const g=new AgentGroup(SerialPort,()=>{});
 try{const r=await g.open('owner',project(),[{id:'main',path:'/mock/gateway',baudRate:115200}]);assert.equal(r.verification.devices.length,2);assert.equal(g.links.size,1);assert.throws(()=>g.outputs('other',{}),/esta pestaña/);
 g.outputs('owner',{'%Q0.0':true,'%Q0.1':true});await sleep(15);assert.equal(SerialPort.instance.bench.nodes[17].outputs[0],64);
 }finally{await g.close();}assert.equal(SerialPort.instance.isOpen,false);assert.equal(SerialPort.instance.bench.nodes[17].outputs[0],0);
});
