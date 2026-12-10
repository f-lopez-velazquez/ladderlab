const {test} = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/project'), G = require('../public/ladder-geometry');
const D = require('../public/diagnostics'), A = require('../public/arduino-export');
const {LadderEngine} = require('../public/ladder-engine');
const {FirmataSession} = require('../public/firmata');
let sequence=0;
const node = (tipo,direccion,extra={})=>({id:`n${++sequence}`,tipo,direccion,...extra});
const no = a=>node('contacto_no',a), nc=a=>node('contacto_nc',a), coil=a=>node('bobina',a);
const ton = (a,ms)=>node('temporizador_ton',a,{presetMs:ms});
const rung = (...elementos)=>({id:`r${++sequence}`,elementos,ramaParalela:[]});
const engineFor = p=>{const e=new LadderEngine();e.detener();e.rungs=p.rungs;e.tablaMapeo=p.tablaMapeo;return e;};
function eightLights() {
  const rungs=[rung(no('%I0.0'),nc(P.timerAddress(23)),coil('%M0.0'))];
  for(let i=0;i<24;i++) rungs.push(rung(no('%M0.0'),...(i?[no(P.timerAddress(i-1))]:[]),ton(P.timerAddress(i),[200,100,80][i%3])));
  for(let i=0;i<8;i++) {
    const green=P.ioAddress('Q',i*3),amber=P.ioAddress('Q',i*3+1),red=P.ioAddress('Q',i*3+2);
    rungs.push(rung(no('%M0.0'),...(i?[no(P.timerAddress(i*3-1))]:[]),nc(P.timerAddress(i*3)),coil(green)));
    rungs.push(rung(no('%M0.0'),no(P.timerAddress(i*3)),nc(P.timerAddress(i*3+1)),coil(amber)));
    rungs.push(rung(nc(green),nc(amber),coil(red)));
  }
  return P.normalizeProject({board:'mega',tablaMapeo:{},plant:[],rungs});
}
test('visual networks are independent of creation order; engine and compiler update timer before readers',()=>{
  const p=P.normalizeProject({board:'uno',tablaMapeo:{},plant:[],rungs:[rung(no('%I0.0'),ton('T1.0',100)),rung(no('T1.0'),coil('%Q0.0')),rung(nc('T1.0'),coil('%Q0.1'))]});
  const graph=G.continuous(p.rungs);graph.elementos.reverse();graph.connections.reverse();p.rungs=[graph];
  const e=engineFor(p);e.forzarEntrada('%I0.0',true);e.ejecutarCiclo(0);e.ejecutarCiclo(100);
  assert.equal(e.leerValor('%Q0.0'),true);
  assert.equal(e.leerValor('%Q0.1'),false);
  const source=A.generate(p);
  assert.ok(source.indexOf('runTimer(0, 0,')<source.indexOf('Q[0] ='));
  assert.equal(D.validate(p,false).filter(issue=>issue.message.includes('ciclo anterior')).length,0);
});
test('64 parallel timers use one timestamp: no cumulative delays or missed resets',()=>{
  for(const type of ['ton','tof','tp']) {
    const p=P.normalizeProject({board:'mega',tablaMapeo:{},plant:[],rungs:Array.from({length:64},(_,i)=>rung(no('%I0.0'),node('temporizador_'+type,P.timerAddress(i),{presetMs:100}),coil(P.ioAddress('Q',i))))});
    const graph=G.continuous(p.rungs);graph.elementos.reverse();p.rungs=[graph];
    const e=engineFor(p);
    const samples=[[0,false],[10,true],[59,true],[109,true],[110,true],[111,false],[210,false],[211,false],[250,true]];
    const expected={ton:[0,0,0,0,1,0,0,0,0],tof:[0,1,1,1,1,1,1,0,1],tp:[0,1,1,1,0,0,0,0,1]}[type];
    samples.forEach(([time,input],j)=>{e.forzarEntrada('%I0.0',input);e.ejecutarCiclo(time);for(let i=0;i<64;i++)assert.equal(Number(e.leerValor(P.ioAddress('Q',i))),expected[j],`${type} timer ${i} at ${time}`);});
  }
});
test('eight traffic signals, 24 timers, shuffled objects: no dark/dual-color single scans, USB images match simulation',()=>{
  const p=eightLights(),graph=G.continuous(p.rungs);graph.elementos.reverse();graph.connections.reverse();p.rungs=[graph];
  assert.deepEqual(D.validate(p,false).filter(i=>i.level==='error'),[]);
  const e=engineFor(p), packets=[], codec=new FirmataSession(b=>packets.push(b));
  const mapping=Object.fromEntries(Array.from({length:24},(_,i)=>[P.ioAddress('Q',i),{pin:i+2}]));
  codec.configure(mapping,'mega');
  const histories=Array.from({length:8},()=>({state:'',at:0,changes:0}));
  for(let time=0;time<40000;time+=20) {
    e.forzarEntrada('%I0.0',true);e.ejecutarCiclo(time);
    packets.length=0;codec.outputs(e.salidas);
    assert.equal(packets.length,4,'one packet per used Firmata port');
    let greens=0;
    for(let i=0;i<8;i++) {
      const bits=Array.from({length:3},(_,j)=>Number(e.leerValor(P.ioAddress('Q',i*3+j))));
      assert.equal(bits.reduce((a,b)=>a+b),1,`head ${i} at ${time}`);
      greens+=bits[0];
      for(let j=0;j<3;j++) {const pin=i*3+j+2,packet=packets.find(b=>(b[0]&15)===(pin>>3));assert.equal(((packet[1]|packet[2]<<7)>>(pin&7))&1,bits[j]);}
      const state=bits.join(''),h=histories[i];
      if(h.state!==state) {if(h.state)assert.ok(time-h.at>=80,`short pulse head ${i}: ${time-h.at}ms`);h.state=state;h.at=time;h.changes++;}
    }
    assert.ok(greens<=1);
  }
  assert.ok(histories.every(h=>h.changes>20));
});
test('forward timer references are warnings, not forbidden logic; high memory banks stop cleanly',()=>{
  const p=P.normalizeProject({board:'uno',tablaMapeo:{},plant:[],rungs:[rung(no('T1.0'),coil('%Q15.7')),rung(no('%I15.7'),ton('T1.0',100))]});
  assert.ok(D.validate(p,false).some(i=>i.level==='warning'&&i.message.includes('ciclo anterior')));
  const e=engineFor(p);e.forzarEntrada('%I15.7',true);e.escribirValor('%M15.7',true);e.escribirValor('%Q15.7',true);e.detener();
  for(const a of ['%I15.7','%Q15.7','%M15.7'])assert.equal(e.leerValor(a),false);
});

test('compiled Arduino eight-signal sequence matches every JS scan after shuffled creation',t=>{
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
  if(spawnSync('g++',['--version']).status!==0){t.skip('g++ unavailable');return;}
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codego-scan552-'));
  try {
    fs.writeFileSync(path.join(dir,'Arduino.h'),`#include <algorithm>
#include <iostream>
using std::min;
#define LOW 0
#define HIGH 1
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define F(x) x
unsigned long clockMs=0;
unsigned long millis(){return clockMs;}
void pinMode(int,int){}
int digitalRead(int){return 0;}
void digitalWrite(int,int){}
struct SerialStub {void begin(int){} void println(const char*){}} Serial;
`);
    const p=eightLights(),graph=G.continuous(p.rungs);graph.elementos.reverse();graph.connections.reverse();p.rungs=[graph];
    const e=engineFor(p);let expected='';
    for(let time=0;time<12000;time+=20){e.forzarEntrada('%I0.0',true);e.ejecutarCiclo(time);for(let i=0;i<24;i++)expected+=Number(e.leerValor(P.ioAddress('Q',i)));}
    fs.writeFileSync(path.join(dir,'scan.cpp'),A.generate(p)+'\nint main(){setup();for(clockMs=0;clockMs<12000;clockMs+=20){I[0]=true;loop();for(int j=0;j<24;j++)std::cout<<Q[j];}}');
    const compile=spawnSync('g++',['-std=c++17','-I',dir,path.join(dir,'scan.cpp'),'-o',path.join(dir,'run')],{encoding:'utf8'});
    assert.equal(compile.status,0,compile.stderr);
    const run=spawnSync(path.join(dir,'run'),[],{encoding:'utf8'});
    assert.equal(run.status,0);assert.equal(run.stdout,expected);
  }finally {fs.rmSync(dir,{recursive:true,force:true});}
});
