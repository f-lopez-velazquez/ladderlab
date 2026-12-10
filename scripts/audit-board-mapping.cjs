/* Read-only audit: compile the actual bridge against simulated GPIO for every
   offered board, then compare its binary capabilities with the production schema
   and Firmata codec. Never opens USB, flashes a board or downloads a core. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'),P=require('../public/project'),{FirmataSession}=require('../public/firmata');
const profiles={uno:[],nano:['ARDUINO_AVR_NANO'],mega:['__AVR_ATmega2560__'],leonardo:['__AVR_ATmega32U4__'],esp32:['ARDUINO_ARCH_ESP32'],pico:['ARDUINO_ARCH_RP2040'],uno_r4_wifi:['ARDUINO_UNOWIFIR4'],nano_every:['ARDUINO_AVR_NANO_EVERY'],nano_33_iot:['ARDUINO_SAMD_NANO_33_IOT'],nano_rp2040_connect:['ARDUINO_NANO_RP2040_CONNECT','ARDUINO_ARCH_RP2040'],mkr_wifi_1010:['ARDUINO_SAMD_MKRWIFI1010'],nano_esp32:['ARDUINO_NANO_ESP32','ARDUINO_ARCH_ESP32']};
const targets=Object.entries(profiles).map(([board,defines])=>({board,defines}));
targets.push({board:'nano_esp32',defines:[...profiles.nano_esp32,'BOARD_USES_HW_GPIO_NUMBERS'],numbering:'gpio'});
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-board-audit-'));
try{
 for(const {board,defines,numbering='arduino'}of targets){
  const aliases=P.BOARDS[board].aliases||{};
  fs.writeFileSync(path.join(temp,'Arduino.h'),`#include <cstdint>
#include <vector>
using byte=uint8_t;
constexpr int HIGH=1,LOW=0,INPUT=0,OUTPUT=1,INPUT_PULLUP=2;
${board==='nano_esp32'?[...P.BOARDS[board].pins].map(p=>`constexpr byte ${P.pinLabel(board,p)}=${numbering==='gpio'?P.BOARDS[board].gpio[p]:p};`).join('\n'):''}
unsigned long tick=0;int pins[128]={},adc[128]={};
byte physical(byte p){${Object.entries(aliases).map(([a,p])=>`if(p==${a})return ${p};`).join('')}return p;}
unsigned long millis(){return tick;}
int digitalRead(byte p){return pins[physical(p)];}
void digitalWrite(byte p,int value){pins[physical(p)]=value;}
void pinMode(byte p,int mode){if(mode==INPUT_PULLUP)pins[physical(p)]=HIGH;}
int analogRead(byte p){return adc[p];}
struct SerialMock{std::vector<byte> bytes;void begin(int){}int available(){return 0;}int read(){return 0;}void write(int b){bytes.push_back(b);}}Serial;
`);
  fs.writeFileSync(path.join(temp,'main.cpp'),`#include <cassert>
#include <iostream>
#include <algorithm>
#include ${JSON.stringify(path.resolve(__dirname,'../public/firmware/LadderLabBridge.ino'))}
int main(){
 setup();receive(0xf0);receive(0x6b);receive(0xf7);
 std::cout<<"{\\"capabilities\\":[";
 for(unsigned int i=0;i<Serial.bytes.size();i++){if(i)std::cout<<",";std::cout<<(int)Serial.bytes[i];}
 std::cout<<"],\\"pins\\":[";
 for(int p=0;p<128;p++){
  if(p)std::cout<<",";
  std::cout<<"["<<p<<","<<available(p)<<","<<writable(p)<<","<<pullup(p)<<","<<analogOnly(p)<<"]";
  if(!available(p))continue;
  std::fill(reporting,reporting+16,false);std::fill(analogReporting,analogReporting+16,false);
  if(writable(p)){
   receive(0xf4);receive(p);receive(1);assert(modes[p]==1);
   unsigned int bits=1<<(p&7);receive(0x90|(p>>3));receive(bits&127);receive((bits>>7)&127);
   assert(values[p]==1&&pins[physical(boardPin(p))]==HIGH);
   safeStop();assert(values[p]==0&&pins[physical(boardPin(p))]==LOW);
  }
  int mode=analogOnly(p)?2:pullup(p)?11:0;
  receive(0xf4);receive(p);receive(mode);assert(modes[p]==mode);
  Serial.bytes.clear();receive(0xf0);receive(0x6d);receive(p);receive(0xf7);
  assert(Serial.bytes.size()>=6&&Serial.bytes[2]==p&&Serial.bytes[3]==mode);
  if(analogOnly(p)){
   adc[p]=768;receive(0xc0|analogChannel(p));receive(1);Serial.bytes.clear();tick+=60;loop();
   assert(Serial.bytes.size()==3&&Serial.bytes[0]==(0xe0|analogChannel(p))&&Serial.bytes[1]==0&&Serial.bytes[2]==6);
  }else{
   receive(0xd0|(p>>3));receive(1);pins[physical(boardPin(p))]=LOW;tick+=2;loop();Serial.bytes.clear();tick+=6;loop();
   pins[physical(boardPin(p))]=HIGH;tick+=2;loop();Serial.bytes.clear();tick+=6;loop();
   assert(Serial.bytes.size()==3&&Serial.bytes[0]==(0x90|(p>>3)));
   unsigned int bits=Serial.bytes[1]|(Serial.bytes[2]<<7);assert(bits&(1<<(p&7)));
  }
 }
 std::cout<<"]}";
}
`);
  const compile=spawnSync('g++',['-std=c++17',...defines.map(d=>'-D'+d),'-I',temp,path.join(temp,'main.cpp'),'-o',path.join(temp,'check')],{encoding:'utf8',timeout:30000});
  assert.equal(compile.status,0,compile.stderr);
  const run=spawnSync(path.join(temp,'check'),[],{encoding:'utf8',timeout:10000});assert.equal(run.status,0,`${board}: ${run.stderr}`);
  const firmware=JSON.parse(run.stdout),writes=[],codec=new FirmataSession(b=>writes.push(b));codec.receive(firmware.capabilities);
  assert.ok(codec.capabilities,board+' binary capability response');
  for(const [pin,input,output,pullup,analogOnly]of firmware.pins){
   assert.equal(P.pinsFor(board,'%I0.0').includes(pin),!!input,board+' input '+pin);
   assert.equal(P.pinsFor(board,'%Q0.0').includes(pin),!!output,board+' output '+pin);
   if(input){
    const s={nombre:'SENSOR',pin,tipo:'DI',wiring:pullup?'pullup-low':'external-high'};
    P.validateMapping({'%I0.0':s},board);codec.configure({'%I0.0':s},board);
    assert.equal(codec.mode('%I0.0',s),analogOnly?2:pullup?11:0);
    const taken={'%I0.0':s};assert.ok(!P.availablePins(taken,board,'%Q0.0').some(p=>P.physicalPin(board,p)===P.physicalPin(board,pin)));
   }
   if(output){P.validateMapping({'%Q0.0':{nombre:'SALIDA',pin,tipo:'DO'}},board);codec.configure({'%Q0.0':{nombre:'SALIDA',pin}},board);}
   else if(input)assert.throws(()=>codec.configure({'%Q0.0':{nombre:'SALIDA',pin}},board),{code:'FIRMWARE_PIN_UNSUPPORTED'});
  }
  console.log(JSON.stringify({board,numbering,inputs:P.pinsFor(board,'%I0.0').length,outputs:P.pinsFor(board,'%Q0.0').length,physicalPins:new Set(P.pinsFor(board).map(pin=>P.physicalPin(board,pin))).size,firmwareCapabilitiesMatch:true,pinModesAndIO:true,occupiedPinsProtected:true,physicalHardware:false}));
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
