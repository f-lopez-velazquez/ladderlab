/* Execute the real AVR bridge roles against GPIO/Wire mocks. No USB access. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),P=require('../public/project');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-i2c-'));
try {
 fs.writeFileSync(path.join(temp,'Arduino.h'),`#pragma once
#include <cstdint>
#include <vector>
#include <algorithm>
using byte=uint8_t;using std::min;
constexpr int LOW=0,HIGH=1,INPUT=0,OUTPUT=1,INPUT_PULLUP=2;
#if defined(__AVR_ATmega2560__)
constexpr byte SDA=20,SCL=21;
#elif defined(__AVR_ATmega32U4__)
constexpr byte SDA=2,SCL=3;
#else
constexpr byte SDA=18,SCL=19;
#endif
unsigned long tick=0;int pins[128]={},adc[128]={},pinModes[128]={};
unsigned long millis(){return tick;}void delayMicroseconds(int){tick++;}
void noInterrupts(){}void interrupts(){}
int digitalRead(byte p){return pins[p];}int analogRead(byte p){return adc[p];}
void digitalWrite(byte p,int v){pins[p]=v;}
void pinMode(byte p,int m){pinModes[p]=m;if(m==INPUT_PULLUP)pins[p]=HIGH;}
struct SerialMock{std::vector<byte> bytes;void begin(int){}int available(){return 0;}int read(){return 0;}void write(int b){bytes.push_back(b);}}Serial;
`);
 fs.writeFileSync(path.join(temp,'Wire.h'),`#pragma once
#include <functional>
struct WireMock{
 std::vector<byte> tx,rx;int at=0,address=0,fail=0;bool timeout=false;unsigned long clock=0,limit=0;int requests=0;
 void(*receiveCallback)(int)=nullptr;void(*requestCallback)()=nullptr;
 std::function<void()> exchange;
 void begin(){}void begin(byte a){address=a;}void onReceive(void(*f)(int)){receiveCallback=f;}void onRequest(void(*f)()){requestCallback=f;}
 void setClock(unsigned long n){clock=n;}void setWireTimeout(unsigned long n,bool){limit=n;}
 void clearWireTimeoutFlag(){timeout=false;}bool getWireTimeoutFlag(){return timeout;}
 void beginTransmission(byte a){address=a;tx.clear();}
 void write(const byte* b,int n){tx.insert(tx.end(),b,b+n);}
 int endTransmission(){return fail;}
 byte requestFrom(byte a,byte n){address=a;requests++;if(exchange)exchange();at=0;return rx.size();}
 int available(){return rx.size()-at;}byte read(){return rx[at++];}
}Wire;
`);
 const source=JSON.stringify(path.join(root,'public/firmware/LadderLabBridge.ino'));
 const node=`#include <cassert>
#include <iostream>
#include ${source}
void send(byte op,byte seq,byte session,std::vector<byte> data={},bool corrupt=false){
 Wire.rx={199,1,op,seq,session,(byte)data.size()};Wire.rx.insert(Wire.rx.end(),data.begin(),data.end());Wire.rx.push_back(crc8(Wire.rx.data(),Wire.rx.size())^(corrupt?1:0));Wire.at=0;nodeOnReceive(Wire.rx.size());loop();
}
int main(){setup();assert(Wire.address==17);assert(!available(SDA)&&!available(SCL));assert(pins[SDA]==LOW&&pins[SCL]==LOW);
 send(1,1,37);assert(nodeAck==1&&nodeSession==37);
 send(2,2,37,{4,11,1});assert(modes[4]==11&&pinModes[4]==INPUT_PULLUP);
 send(2,3,37,{5,0,0});assert(modes[5]==0&&pinModes[5]==INPUT);
 send(2,4,37,{6,1,0});assert(modes[6]==1&&pins[6]==0);
 send(2,5,37,{SDA,1,0});assert(nodeStatus==3&&pinModes[SDA]!=OUTPUT);
 send(2,6,37,{SCL,0,0});assert(nodeStatus==3);
 send(3,7,37,{64,0,0,0,0,0,0,0,0});assert(pins[6]==HIGH&&values[6]==1);
 send(3,8,99,{0,0,0,0,0,0,0,0,0});assert(pins[6]==HIGH&&nodeStatus==2);
 send(3,9,37,{0,0,0,0,0,0,0,0,0},true);assert(nodeStatus==1&&pins[6]==HIGH);
 send(4,10,37,{6});assert(nodeQuery==6&&nodeSnapshot[8]==1&&nodeSnapshot[7]==1);
 tick+=2001;loop();assert(pins[6]==LOW&&values[6]==0);
 // Each polarity latches a stable activation, even when released before a read.
 pins[4]=LOW;pins[5]=HIGH;tick+=2;loop();tick+=6;loop();
 assert((latchedEdges[0]&48)==48);pins[4]=HIGH;pins[5]=LOW;tick+=2;loop();tick+=6;loop();
 assert((nodeSnapshot[10]&48)==16&&(nodeSnapshot[19]&48)==48);
 assert(crc8((const byte*)nodeSnapshot,30)==nodeSnapshot[30]);
 Wire.tx.clear();nodeOnRequest();assert(Wire.tx.size()==31&&(latchedEdges[0]&48)==48);
 send(7,11,37,{48,0,0,0,0,0,0,0,0});assert(latchedEdges[0]==0);
 send(3,12,37,{64,0,0,0,0,0,0,0,0});assert(pins[6]==1);send(5,13,37);assert(pins[6]==0);
 #if defined(ARDUINO_AVR_NANO)
 send(2,14,37,{20,2,0});adc[20]=768;send(4,15,37,{20});assert(nodeSnapshot[7]==2&&(nodeSnapshot[8]|nodeSnapshot[9]<<8)==768);
 #endif
 send(1,16,38);assert(nodeSession==38&&latchedEdges[0]==0&&pins[6]==0);
 std::cout<<"node OK";
}
`;
 const hub=`#include <cassert>
#include <iostream>
#include ${source}
byte lastSeq=0,lastSession=0,errorMode=0;
void request(byte op,byte seq=1,byte session=37,std::vector<byte> data={}){
 std::vector<byte>b={13,67,71,1,17,seq,op,session,0,(byte)data.size()};for(byte v:data){b.push_back(v&127);b.push_back(v>>7);}byte c=crc8(b.data(),b.size());b.push_back(c&127);b.push_back(c>>7);Serial.bytes.clear();receive(240);for(byte v:b)receive(v);receive(247);
}
int status(){assert(Serial.bytes.size()>=14);auto b=Serial.bytes;assert(b[0]==240&&b.back()==247&&crc8(b.data()+1,b.size()-4)==(b[b.size()-3]|b[b.size()-2]<<7));return b[9];}
int main(){setup();assert(Wire.clock==100000&&Wire.limit==2500&&!available(SDA)&&!available(SCL));
 modes[6]=1;pins[6]=1;Wire.exchange=[](){
  byte ack=Wire.tx.size()>3?Wire.tx[3]:1,session=Wire.tx.size()>4?Wire.tx[4]:37;
  Wire.rx={199,(byte)(0x10|boardCode()),17,(byte)(errorMode==5?0:ack),session,(byte)(errorMode==4?3:0),127,0,0,0};Wire.rx.resize(31);Wire.rx[19]=16;
  Wire.rx[30]=crc8(Wire.rx.data(),30);if(errorMode==3)Wire.rx[30]^=1;if(errorMode==2)Wire.rx.resize(10);
 };
 request(1);assert(status()==0&&Serial.bytes.size()==76);assert(Wire.tx[2]==7&&Wire.tx.size()==16); // consume only after forwarding snapshot
 for(byte e=1;e<=5;e++){errorMode=e;Wire.fail=e==1?2:0;pins[6]=1;request(4,e+1,37,{4});assert(status()==e&&pins[6]==0);}
 errorMode=0;Wire.fail=0;request(3,8,37,{64,0,0,0,0,0,0,0,0});assert(status()==0);
 // Wrong serial CRC has no effects on bus or local actuators.
 auto requests=Wire.requests;Serial.bytes.clear();receive(240);byte bad[]={13,67,71,1,17,9,5,37,0,0,0,0};for(byte b:bad)receive(b);receive(247);assert(Serial.bytes.empty()&&Wire.requests==requests);
 std::cout<<"gateway OK";
}
`;
 for(const [board,defs]of Object.entries({uno:['ARDUINO_AVR_UNO'],nano:['ARDUINO_AVR_NANO'],mega:['__AVR_ATmega2560__'],leonardo:['__AVR_ATmega32U4__']}))for(const role of [1,2]){
  fs.writeFileSync(path.join(temp,'main.cpp'),role===1?hub:node);
  const c=spawnSync('g++',['-std=c++17',...defs.map(d=>'-D'+d),'-DCODEGO_NETWORK_ROLE='+role,'-DCODEGO_NODE_ADDRESS=17','-I',temp,path.join(temp,'main.cpp'),'-o',path.join(temp,'audit')],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
  const r=spawnSync(path.join(temp,'audit'),[],{encoding:'utf8',timeout:10000});assert.equal(r.status,0,board+' role '+role+' '+r.stderr);console.log(board+' '+r.stdout+'; physicalHardware=false');
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
