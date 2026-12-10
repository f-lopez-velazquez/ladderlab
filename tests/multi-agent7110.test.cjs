const {test}=require('node:test'),assert=require('node:assert/strict');
const {AgentGroup}=require('../scripts/multi-board-agent.cjs'),{SerialPort}=require('./mock-multi-serialport.cjs');
const P=require('../public/project');
const data=()=>P.normalizeProject({board:'uno',devices:[{id:'main',name:'Placa 1',board:'uno'},{id:'board2',name:'Placa 2',board:'uno'}],tablaMapeo:{'%I0.0':{nombre:'ENTRADA_1',pin:2,wiring:'external-high'},'%I0.1':{nombre:'ENTRADA_2',pin:2,wiring:'pullup-low',device:'board2'},'%Q0.0':{nombre:'SALIDA_1',pin:3},'%Q0.1':{nombre:'SALIDA_2',pin:3,device:'board2'}},rungs:[],plant:[]});
const ports=()=>[{id:'main',path:'/mock/board1',baudRate:57600},{id:'board2',path:'/mock/board2',baudRate:57600}];
test('local agent opens two ports, maps equal pins separately, reports ownership and clears all outputs on close',async()=>{
 const events=[],n=new AgentGroup(SerialPort,(...args)=>events.push(args));
 const result=await n.open('owner',data(),ports());assert.equal(result.verification.devices.length,2);
 assert.throws(()=>n.outputs('other',{}),/esta pestaña/);
 n.outputs('owner',{'%Q0.0':true,'%Q0.1':false});
 const first=SerialPort.instances.get('/mock/board1'),second=SerialPort.instances.get('/mock/board2');
 assert.equal(first.outputs[0],8);assert.equal(second.outputs[0],0);
 second.raw(2,false);assert.equal(events.at(-1)[2].entradas['%I0.1'],true);assert.equal(events.at(-1)[2].reports['%I0.1'].device,'board2');
 await assert.rejects(n.open('other',data(),ports()),/red USB abierta/);await n.close();assert.equal(first.outputs[0],0);assert.equal(second.outputs[0],0);assert.equal(first.isOpen,false);assert.equal(second.isOpen,false);
});
test('duplicate ports and IDs are rejected before opening USB',async()=>{
 const n=new AgentGroup(SerialPort,()=>{}),duplicate=ports();duplicate[1].path=duplicate[0].path;
 await assert.rejects(n.open('owner',data(),duplicate),/único/);assert.equal(n.owner,null);
});
test('a reused agent path with another USB serial number is rejected before opening',async()=>{
 const n=new AgentGroup(SerialPort,()=>{}),selected=ports();selected[0].serialNumber='old-device-serial';
 await assert.rejects(n.open('owner',data(),selected),/identidad USB/);assert.equal(n.owner,null);
});
test('local-agent watchdog stops both boards if the browser stops sending output heartbeats',async()=>{
 const n=new AgentGroup(SerialPort,()=>{});await n.open('owner',data(),ports());n.outputs('owner',{'%Q0.0':true,'%Q0.1':true});
 n.lastHeartbeat=Date.now()-2500;n.monitor();assert.equal(SerialPort.instances.get('/mock/board1').outputs[0],0);assert.equal(SerialPort.instances.get('/mock/board2').outputs[0],0);await n.close();
});
test('unplugging either local-agent board closes the group and clears the healthy board',async()=>{
 const n=new AgentGroup(SerialPort,()=>{});await n.open('owner',data(),ports());n.outputs('owner',{'%Q0.0':true,'%Q0.1':true});
 SerialPort.instances.get('/mock/board2').close(()=>{});await n.closing;assert.equal(n.owner,null);assert.equal(SerialPort.instances.get('/mock/board1').outputs[0],0);
});
test('legacy single-board ownership is rechecked after port enumeration',async()=>{
 const n=new AgentGroup(SerialPort,()=>{},()=>true);await assert.rejects(n.open('owner',data(),ports()),/Otra pestaña/);assert.equal(n.owner,null);
});
test('closing while a second board has not answered cancels the handshake and does not hang',async()=>{
 class SilentPort extends SerialPort{open(cb){if(this.options.path.endsWith('2'))this.answer=false;super.open(cb);}}
 const n=new AgentGroup(SilentPort,()=>{}),pending=n.open('owner',data(),ports());
 // Let both asynchronous open callbacks and the first handshake settle.
 await new Promise(r=>setTimeout(r,20));await n.close('Cancelado');await assert.rejects(pending,/Cancelado/);assert.equal(n.owner,null);
 for(const p of SerialPort.instances.values())assert.equal(p.isOpen,false);
});
