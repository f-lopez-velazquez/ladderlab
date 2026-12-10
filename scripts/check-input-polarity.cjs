/* Compile and execute the actual bridge and exported sketch against a GPIO
   bench. This does not open a serial device or program physical hardware. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const P=require('../public/project'),Builder=require('../public/ladder-builder');
const {generate}=require('../public/arduino-export'),{FirmataSession}=require('../public/firmata');
const {LadderEngine}=require('../public/ladder-engine');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-input-polarity-'));
const wires=['external-high','pullup-low','external-low','pullup-high'];
const table={},rungs=[];
for(let i=0;i<4;i++){
 table[`%I0.${i}`]={nombre:'PULSADOR_'+i,pin:2+i,wiring:wires[i]};
 table[`%Q0.${i}`]={nombre:'PILOTO_'+i,pin:8+i};
 rungs.push(Builder.compile({conditions:[{address:`%I0.${i}`}],type:'bobina',output:`%Q0.${i}`},'r'+i));
}
const p=P.normalizeProject({board:'uno',tablaMapeo:table,rungs,plant:[]});
const bridge=path.resolve(__dirname,'../public/firmware/LadderLabBridge.ino');
function execute(name,source){
 const cpp=path.join(temp,name+'.cpp'),bin=path.join(temp,name);
 fs.writeFileSync(cpp,source);
 const c=spawnSync('g++',['-std=c++17','-I',temp,cpp,'-o',bin],{encoding:'utf8',timeout:30000});assert.equal(c.status,0,c.stderr);
 const run=spawnSync(bin,[],{encoding:'utf8',timeout:10000});assert.equal(run.status,0,run.stderr);
 return JSON.parse(run.stdout);
}
try{
 fs.writeFileSync(path.join(temp,'Arduino.h'),`#pragma once
#include <cstdint>
#include <vector>
#include <algorithm>
using byte=uint8_t;using std::min;
constexpr int HIGH=1,LOW=0,INPUT=0,OUTPUT=1,INPUT_PULLUP=2;
#define F(x) x
unsigned long tick=0;int pins[128]={},pinModes[128]={};
unsigned long millis(){return tick;}
int digitalRead(byte p){return pins[p];}int analogRead(byte p){return pins[p];}
void digitalWrite(byte p,int v){pins[p]=v;}
void pinMode(byte p,int mode){pinModes[p]=mode;if(mode==INPUT_PULLUP)pins[p]=HIGH;}
struct SerialMock{std::vector<byte> bytes;void begin(int){}int available(){return 0;}int read(){return 0;}void write(int b){bytes.push_back(b);}void println(const char*){}}Serial;
`);
 const stream=execute('bridge',`#include <cassert>
#include <iostream>
#include ${JSON.stringify(bridge)}
int main(){setup();
 for(byte i=0;i<4;i++){receive(0xf4);receive(2+i);receive(i==1||i==3?11:0);assert(pinModes[2+i]==(i==1||i==3?INPUT_PULLUP:INPUT));}
 receive(0xd0);receive(1);std::cout<<"[";
 for(int mask=0;mask<16;mask++){
  for(byte i=0;i<4;i++)pins[2+i]=(mask>>i)&1;
  tick+=2;loop();Serial.bytes.clear();tick+=60;loop();
  if(mask)std::cout<<",";std::cout<<"[";
  for(unsigned int i=0;i<Serial.bytes.size();i++){if(i)std::cout<<",";std::cout<<(int)Serial.bytes[i];}std::cout<<"]";
 }
 // Changing from pull-up to externally biased HIGH input uses INPUT.
 receive(0xf4);receive(2);receive(11);receive(0xf4);receive(2);receive(0);assert(pinModes[2]==INPUT);
 std::cout<<"]";
}`);
 const e=new LadderEngine();e.rungs=p.rungs;e.tablaMapeo=p.tablaMapeo;
 const codec=new FirmataSession(()=>{},(a,v)=>e.forzarEntrada(a,v));codec.configure(p.tablaMapeo,'uno');
 const logical=stream.map((bytes,mask)=>{
  assert.equal(bytes[0],0x90);codec.receive(bytes);e.ejecutarCiclo(mask*60);
  return Array.from({length:4},(_,i)=>Number(e.leerValor(`%Q0.${i}`)));
 });
 const sketch=path.join(temp,'sketch.ino');fs.writeFileSync(sketch,generate(p));
 const exported=execute('exported',`#include <iostream>
#include <cassert>
#include ${JSON.stringify(sketch)}
int main(){setup();for(byte i=0;i<4;i++)assert(pinModes[2+i]==(i==1||i==3?INPUT_PULLUP:INPUT));std::cout<<"[";
 for(int mask=0;mask<16;mask++){
  for(byte i=0;i<4;i++)pins[2+i]=(mask>>i)&1;tick+=60;loop();
  if(mask)std::cout<<",";std::cout<<"[";for(int i=0;i<4;i++){if(i)std::cout<<",";std::cout<<pins[8+i];}std::cout<<"]";
 }std::cout<<"]";
}`);
 const expected=Array.from({length:16},(_,mask)=>wires.map((_,i)=>Number(!!(mask&(1<<i)) !== (i===1||i===2))));
 assert.deepEqual(logical,expected);assert.deepEqual(exported,expected);
 console.log(JSON.stringify({electricalCombinations:16,bridgeSource:true,firmataAndLadder:true,exportedSketch:true,mixedPolarity:true,modeSwitch:true,physicalHardware:false}));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
