/* CodeGO Industrial USB bridge 5.7.0. Digital Firmata subset for live browser control.
 * Select the actual board in Arduino IDE, upload, then close Serial Monitor.
 * Analog Arduino pins (A0, A1, …) are addressed by their digital Firmata number
 * and can be used as BOOL inputs/outputs when the board exposes that capability.
 * Outputs turn off after 2 seconds without writes.
 * GPIO numbering follows the selected Arduino core. RP2040: Raspberry Pi Pico.
 */
#include <Arduino.h>
#ifndef CODEGO_NETWORK_ROLE
#define CODEGO_NETWORK_ROLE 0
#endif
#if CODEGO_NETWORK_ROLE
#if !defined(ARDUINO_AVR_UNO) && !defined(ARDUINO_AVR_NANO) && !defined(__AVR_ATmega2560__) && !defined(__AVR_ATmega32U4__)
#error I2C networking requires Uno/Nano classic, Mega 2560 or Leonardo.
#endif
#include <Wire.h>
#endif
bool available(byte p);
#if defined(ARDUINO_NANO_ESP32)
const byte PIN_COUNT=25;
bool boardAvailable(byte p) {return p<=13||(p>=17&&p<=24);}
bool analogOnly(byte) {return false;}
bool writable(byte p) {return available(p);}
#elif defined(ARDUINO_UNOWIFIR4)
const byte PIN_COUNT=20;
bool boardAvailable(byte p) {return p<20;}
bool analogOnly(byte) {return false;}
bool writable(byte p) {return available(p);}
#elif defined(ARDUINO_AVR_NANO_EVERY) || defined(ARDUINO_SAMD_NANO_33_IOT)
const byte PIN_COUNT=22;
bool boardAvailable(byte p) {return p<22;}
bool analogOnly(byte) {return false;}
bool writable(byte p) {return available(p);}
#elif defined(ARDUINO_NANO_RP2040_CONNECT)
const byte PIN_COUNT=20;
bool boardAvailable(byte p) {return p<20;}
bool analogOnly(byte) {return false;}
bool writable(byte p) {return available(p);}
#elif defined(ARDUINO_SAMD_MKRWIFI1010)
const byte PIN_COUNT=22;
bool boardAvailable(byte p) {return p<22;}
bool analogOnly(byte) {return false;}
bool writable(byte p) {return available(p);}
#elif defined(ARDUINO_ARCH_ESP32)
const byte PIN_COUNT=40;
bool boardAvailable(byte p) { const byte pins[]={4,13,14,16,17,18,19,21,22,23,25,26,27,32,33,34,35,36,39}; for(byte v:pins)if(v==p)return true;return false; }
bool analogOnly(byte) {return false;}
bool writable(byte p) {return available(p)&&p<34;}
#elif defined(ARDUINO_ARCH_RP2040)
const byte PIN_COUNT=29;
bool boardAvailable(byte p) {return p<=22||(p>=26&&p<=28);}
bool analogOnly(byte) {return false;}
bool writable(byte p) {return available(p);}
#else
#if defined(__AVR_ATmega2560__) || defined(__AVR_ATmega1280__)
const byte PIN_COUNT=70;
bool boardAvailable(byte p) {return (p>=2&&p<=53)||(p>=54&&p<=69);}
bool analogOnly(byte) {return false;}
#elif defined(__AVR_ATmega32U4__)
const byte PIN_COUNT=30;
bool boardAvailable(byte p) {return p<=16||(p>=18&&p<=29);}
bool analogOnly(byte) {return false;}
#elif defined(ARDUINO_AVR_NANO)
const byte PIN_COUNT=22;
bool boardAvailable(byte p) {return p>=2&&p<=21;}
bool analogOnly(byte p) {return p==20||p==21;}
#else
const byte PIN_COUNT=20;
bool boardAvailable(byte p) {return p>=2&&p<=19;}
bool analogOnly(byte) {return false;}
#endif
bool writable(byte p) {return available(p)&&!analogOnly(p);}
#endif
bool busPin(byte p) {
#if defined(__AVR_ATmega2560__)
 return p==20||p==21;
#elif defined(__AVR_ATmega32U4__)
 return p==2||p==3;
#else
 return p==18||p==19;
#endif
}
bool available(byte p) {return boardAvailable(p)&&(!CODEGO_NETWORK_ROLE||!busPin(p));}
// Firmata references always follow the printed Nano connector labels, even
// when the IDE menu selects legacy ESP32 GPIO numbering.
byte boardPin(byte p) {
#if defined(ARDUINO_NANO_ESP32)
  const byte pins[]={D0,D1,D2,D3,D4,D5,D6,D7,D8,D9,D10,D11,D12,D13,0,0,0,A0,A1,A2,A3,A4,A5,A6,A7};
  return p<PIN_COUNT?pins[p]:p;
#else
  return p;
#endif
}
bool pullup(byte p) {
#if defined(ARDUINO_ARCH_ESP32) && !defined(ARDUINO_NANO_ESP32)
return available(p)&&p<34&&!analogOnly(p);
#else
return available(p)&&!analogOnly(p);
#endif
}
byte modes[PIN_COUNT]={}, values[PIN_COUNT]={};
bool reporting[16]={}, analogReporting[16]={};
bool rawInput[PIN_COUNT]={}, stableInput[PIN_COUNT]={}, digitalSent[16]={};
unsigned long inputChanged[PIN_COUNT]={};
unsigned int digitalValue[16]={};
byte command=0,dataBytes[3]={},count=0,sysex[96]={},sysexCount=0;
bool inSysex=false;
unsigned long lastWrite=0,lastReport=0,lastInputScan=0;
void version() { Serial.write(0xf9);Serial.write(2);Serial.write(5); }
void firmwareInfo() {
#if CODEGO_NETWORK_ROLE == 1
  const char name[]="CodeGOHub-5.7.0";
#elif CODEGO_NETWORK_ROLE == 2
  const char name[]="CodeGONode-5.7.0";
#else
  const char name[]="CodeGOBridge-5.7.0";
#endif
  Serial.write(0xf0);Serial.write(0x79);Serial.write(5);Serial.write(7);
  for(unsigned int i=0;i<sizeof(name)-1;i++){Serial.write(name[i]&0x7f);Serial.write((name[i]>>7)&0x7f);}
  Serial.write(0xf7);
}
void safeStop() {for(byte p=0;p<PIN_COUNT;p++)if(modes[p]==1&&writable(p)){digitalWrite(boardPin(p),LOW);values[p]=0;}}
byte analogChannel(byte p) {
#if defined(ARDUINO_AVR_NANO)
  return (p>=20&&p<=21) ? p-14 : 255;
#else
  return 255;
#endif
}
// CodeGO I2C v1: CRC-8, sequence/session acknowledgement, 31-byte snapshots.
// Wire callbacks only copy buffers; GPIO work runs in loop(), never in an ISR.
#if CODEGO_NETWORK_ROLE
byte crc8(const byte* b, byte n) {byte c=0;while(n--){c^=*b++;for(byte i=0;i<8;i++)c=(c&128)?(byte)((c<<1)^7):(byte)(c<<1);}return c;}
byte boardCode() {
#if defined(ARDUINO_AVR_NANO)
 return 2;
#elif defined(__AVR_ATmega2560__)
 return 3;
#elif defined(__AVR_ATmega32U4__)
 return 4;
#else
 return 1;
#endif
}
#endif
#if CODEGO_NETWORK_ROLE == 2
#ifndef CODEGO_NODE_ADDRESS
#error Configure a unique CODEGO_NODE_ADDRESS from 17 to 23.
#endif
#if CODEGO_NODE_ADDRESS < 17 || CODEGO_NODE_ADDRESS > 23
#error Invalid I2C node address.
#endif
volatile byte nodeRx[32],nodeRxLength=0,nodeSnapshot[31];
volatile bool nodePending=false;
byte nodeSession=0,nodeAck=0,nodeStatus=0,nodeQuery=127,activeLow[9]={},latchedEdges[9]={};
unsigned long firstEdgeAt=0;
void nodeOnReceive(int length) {
 byte n=0;while(Wire.available()){byte b=Wire.read();if(n<32&&!nodePending)nodeRx[n]=b;n++;}
 if(!nodePending&&length<=32&&n==length){nodeRxLength=n;nodePending=true;}
}
void nodeOnRequest(){Wire.write((const byte*)nodeSnapshot,31);}
void publishNode(){
 byte b[31]={0xc7,(byte)(0x10|boardCode()),CODEGO_NODE_ADDRESS,nodeAck,nodeSession,nodeStatus,nodeQuery,0,0,0};
 if(nodeQuery<PIN_COUNT&&available(nodeQuery)){b[7]=modes[nodeQuery];unsigned int value=modes[nodeQuery]==1?values[nodeQuery]:modes[nodeQuery]==2?analogRead(boardPin(nodeQuery)):(byte)(digitalRead(boardPin(nodeQuery))==HIGH);b[8]=value&255;b[9]=value>>8;}
 for(byte p=0;p<PIN_COUNT;p++)if(available(p)&&!analogOnly(p)&&stableInput[p])b[10+p/8]|=1<<(p&7);
 bool edges=false;for(byte i=0;i<9;i++){b[19+i]=latchedEdges[i];edges|=latchedEdges[i]!=0;}
 unsigned int age=edges?(unsigned int)min((unsigned long)65535,millis()-firstEdgeAt):0;b[28]=age&255;b[29]=age>>8;b[30]=crc8(b,30);
 noInterrupts();for(byte i=0;i<31;i++)nodeSnapshot[i]=b[i];interrupts();
}
void nodeTask(){
 byte b[32],n=0;
 noInterrupts();
 if(nodePending){n=nodeRxLength;for(byte i=0;i<n;i++)b[i]=nodeRx[i];nodePending=false;}interrupts();
 if(!n)return;
 if(n<7||b[0]!=0xc7||b[1]!=1||b[5]+7!=n||crc8(b,n-1)!=b[n-1]){nodeStatus=1;return;}
 byte op=b[2],seq=b[3],session=b[4];if(!seq||!session)return;
 if(op==7&&session==nodeSession&&b[5]==9){for(byte i=0;i<9;i++)latchedEdges[i]&=~b[6+i];return;}
 if(op!=1&&session!=nodeSession){nodeStatus=2;return;}
 if(op!=1&&seq==nodeAck)return;
 nodeStatus=0;
 if(op==1&&b[5]==0){safeStop();nodeSession=session;nodeQuery=127;for(byte i=0;i<9;i++){activeLow[i]=0;latchedEdges[i]=0;}for(byte p=0;p<PIN_COUNT;p++)if(available(p)){modes[p]=analogOnly(p)?2:0;if(!analogOnly(p))pinMode(boardPin(p),INPUT);}}
 else if(op==2&&b[5]==3){byte p=b[6],m=b[7];if(p>=PIN_COUNT||!available(p)||!((m==0&&!analogOnly(p))||(m==11&&pullup(p))||(m==2&&analogOnly(p))||(m==1&&writable(p))))nodeStatus=3;
 else{modes[p]=m;if(b[8])activeLow[p/8]|=1<<(p&7);else activeLow[p/8]&=~(1<<(p&7));if(!analogOnly(p))pinMode(boardPin(p),m==1?OUTPUT:m==11?INPUT_PULLUP:INPUT);rawInput[p]=stableInput[p]=digitalRead(boardPin(p))==HIGH;inputChanged[p]=millis();if(m==1){values[p]=0;digitalWrite(boardPin(p),LOW);}}}
 else if(op==3&&b[5]==9){for(byte p=0;p<PIN_COUNT;p++)if(writable(p)&&modes[p]==1){values[p]=(b[6+p/8]>>(p&7))&1;digitalWrite(boardPin(p),values[p]?HIGH:LOW);}lastWrite=millis();}
 else if(op==4&&b[5]==1){if(b[6]>=PIN_COUNT||!available(b[6]))nodeStatus=3;else nodeQuery=b[6];}
 else if(op==5&&b[5]==0)safeStop();
 else nodeStatus=4;
 nodeAck=seq;
}
#endif
#if CODEGO_NETWORK_ROLE == 1
void gatewayReply(byte addr,byte seq,byte op,byte session,byte status,const byte* data,byte length){
 byte b[80]={13,67,71,1,addr,seq,(byte)(op|64),session,status,length};byte n=10;
 for(byte i=0;i<length;i++){b[n++]=data[i]&127;b[n++]=data[i]>>7;}
 byte c=crc8(b,n);b[n++]=c&127;b[n++]=c>>7;Serial.write(0xf0);for(byte i=0;i<n;i++)Serial.write(b[i]);Serial.write(0xf7);
}
void gatewayRequest(){
 if(sysexCount<12||sysex[1]!=67||sysex[2]!=71||sysex[3]!=1)return;
 byte addr=sysex[4],seq=sysex[5],op=sysex[6],session=sysex[7],len=sysex[9];
 if(addr<17||addr>23||!seq||!session||len>9||sysexCount!=12+2*len)return;
 byte supplied=sysex[sysexCount-2]|(sysex[sysexCount-1]<<7);if(crc8(sysex,sysexCount-2)!=supplied)return;
 byte frame[32]={0xc7,1,op,seq,session,len},snapshot[31];
 for(byte i=0;i<len;i++){if(sysex[11+2*i]>1)return;frame[6+i]=sysex[10+2*i]|(sysex[11+2*i]<<7);}frame[6+len]=crc8(frame,6+len);
 Wire.clearWireTimeoutFlag();
 if(op!=6){Wire.beginTransmission(addr);Wire.write(frame,7+len);if(Wire.endTransmission()!=0||Wire.getWireTimeoutFlag()){safeStop();gatewayReply(addr,seq,op,session,1,0,0);return;}}
 unsigned long started=millis();
 do{
  byte received=Wire.requestFrom(addr,(byte)31);byte n=0;while(Wire.available()){byte v=Wire.read();if(n<31)snapshot[n++]=v;}
  if(received!=31||n!=31||Wire.getWireTimeoutFlag()){safeStop();gatewayReply(addr,seq,op,session,2,0,0);return;}
  if(snapshot[0]!=0xc7||snapshot[2]!=addr||crc8(snapshot,30)!=snapshot[30]){safeStop();gatewayReply(addr,seq,op,session,3,0,0);return;}
  if(op==6||(snapshot[3]==seq&&snapshot[4]==session)){
   bool edges=false;for(byte i=0;i<9;i++)edges|=snapshot[19+i]!=0;
   if(edges){byte consume[16]={0xc7,1,7,seq,session,9};for(byte i=0;i<9;i++)consume[6+i]=snapshot[19+i];consume[15]=crc8(consume,15);Wire.beginTransmission(addr);Wire.write(consume,16);if(Wire.endTransmission()!=0){safeStop();gatewayReply(addr,seq,op,session,1,0,0);return;}}
   if(snapshot[5])safeStop();gatewayReply(addr,seq,op,session,snapshot[5]?4:0,snapshot,31);return;}
  delayMicroseconds(500);
 }while(millis()-started<20);
 safeStop();gatewayReply(addr,seq,op,session,5,0,0);
}
#endif
void sysexEnd() {
  if(!sysexCount)return;
#if CODEGO_NETWORK_ROLE == 1
  if(sysex[0]==13){gatewayRequest();return;}
#endif
  if(sysex[0]==0x79) {
    firmwareInfo();
  } else if(sysex[0]==0x69) {
    Serial.write(0xf0);Serial.write(0x6a);
    for(byte p=0;p<PIN_COUNT;p++)Serial.write(analogOnly(p)?analogChannel(p):0x7f);
    Serial.write(0xf7);
  } else if(sysex[0]==0x6b) {
    Serial.write(0xf0);Serial.write(0x6c);
    for(byte p=0;p<PIN_COUNT;p++) {
      if(available(p)){if(!analogOnly(p)){Serial.write((byte)0);Serial.write(1);if(pullup(p)){Serial.write(11);Serial.write(1);}}if(analogOnly(p)){Serial.write(2);Serial.write(10);}if(writable(p)){Serial.write(1);Serial.write(1);}}
      Serial.write(0x7f);
    }
    Serial.write(0xf7);
  } else if(sysex[0]==0x6d&&sysexCount>=2) {
    byte p=sysex[1];if(p>=PIN_COUNT||!available(p))return;
    unsigned int value=modes[p]==1?values[p]:(modes[p]==2?analogRead(boardPin(p)):(byte)(digitalRead(boardPin(p))==HIGH));
    Serial.write(0xf0);Serial.write(0x6e);Serial.write(p);Serial.write(modes[p]);
    Serial.write(value&0x7f);Serial.write((value>>7)&0x7f);Serial.write(0xf7);
  }
}
void receive(byte b) {
  if(b==0xf0){inSysex=true;sysexCount=0;return;}
  if(b==0xf7){if(inSysex)sysexEnd();inSysex=false;return;}
  if(inSysex){if(sysexCount<sizeof(sysex))sysex[sysexCount++]=b;return;}
  if(b&0x80){command=b;count=0;if(b==0xf9)version();if(b==0xff)safeStop();return;}
  if((command&0xf0)==0xd0){reporting[command&15]=b!=0;digitalSent[command&15]=false;command=0;return;}
  if((command&0xf0)==0xc0){analogReporting[command&15]=b!=0;command=0;return;}
  if(!command)return;
  dataBytes[count++]=b;if(count<2)return;count=0;
  if(CODEGO_NETWORK_ROLE==2){command=0;return;}
  if(command==0xf4) {
    byte p=dataBytes[0],m=dataBytes[1];
    if(p<PIN_COUNT&&available(p)&&((m==0&&!analogOnly(p))||(m==11&&pullup(p))||(m==2&&analogOnly(p))||(m==1&&writable(p)))){modes[p]=m;if(!analogOnly(p))pinMode(boardPin(p),m==1?OUTPUT:m==11?INPUT_PULLUP:INPUT);if(m==0||m==11){rawInput[p]=stableInput[p]=digitalRead(boardPin(p))==HIGH;inputChanged[p]=millis();}if(m==1){digitalWrite(boardPin(p),LOW);values[p]=0;}}
  } else if((command&0xf0)==0x90) {
    byte base=(command&15)*8;unsigned int bits=dataBytes[0]|(dataBytes[1]<<7);
    for(byte k=0;k<8;k++){byte p=base+k;if(p<PIN_COUNT&&writable(p)&&modes[p]==1){values[p]=(bits>>k)&1;digitalWrite(boardPin(p),values[p]?HIGH:LOW);}}
    lastWrite=millis();
  }
  command=0;
}
void setup() {Serial.begin(CODEGO_NETWORK_ROLE==1?115200:57600);
#if CODEGO_NETWORK_ROLE == 1
 Wire.begin();digitalWrite(SDA,LOW);digitalWrite(SCL,LOW);Wire.setClock(100000);Wire.setWireTimeout(2500,true);
#elif CODEGO_NETWORK_ROLE == 2
 Wire.begin((byte)CODEGO_NODE_ADDRESS);digitalWrite(SDA,LOW);digitalWrite(SCL,LOW);Wire.onReceive(nodeOnReceive);Wire.onRequest(nodeOnRequest);publishNode();
#endif
for(byte p=0;p<PIN_COUNT;p++)if(available(p)){if(analogOnly(p))modes[p]=2;else pinMode(boardPin(p),INPUT);}}
void loop() {
#if CODEGO_NETWORK_ROLE == 2
  nodeTask();
#endif
  while(Serial.available())receive(Serial.read());
  unsigned long now=millis();
  if(now-lastWrite>2000)safeStop();
  if(now-lastInputScan>=2){lastInputScan=now;bool heartbeat=now-lastReport>=50;if(heartbeat)lastReport=now;
    // Sample only enabled input ports; accept a level after 5 ms stable to reject contact bounce.
    for(byte p=0;p<PIN_COUNT;p++)if((CODEGO_NETWORK_ROLE==2||reporting[p/8])&&available(p)&&(modes[p]==0||modes[p]==11)){
      bool level=digitalRead(boardPin(p))==HIGH;if(level!=rawInput[p]){rawInput[p]=level;inputChanged[p]=now;}
      if(now-inputChanged[p]>=5){
#if CODEGO_NETWORK_ROLE == 2
       if(stableInput[p]!=level&&level!=!!(activeLow[p/8]&(1<<(p&7)))){bool any=false;for(byte i=0;i<9;i++)any|=latchedEdges[i]!=0;if(!any)firstEdgeAt=now;latchedEdges[p/8]|=1<<(p&7);}
#endif
       stableInput[p]=level;
      }
    }
    for(byte port=0;CODEGO_NETWORK_ROLE!=2&&port<16;port++)if(reporting[port]){
      unsigned int bits=0;for(byte bit=0;bit<8;bit++){byte p=port*8+bit;if(p<PIN_COUNT&&available(p)&&(modes[p]==0||modes[p]==11)&&stableInput[p])bits|=1<<bit;}
      if(!digitalSent[port]||bits!=digitalValue[port]||heartbeat){digitalSent[port]=true;digitalValue[port]=bits;Serial.write(0x90|port);Serial.write(bits&0x7f);Serial.write((bits>>7)&0x7f);}
    }
    if(CODEGO_NETWORK_ROLE!=2&&heartbeat)for(byte channel=0;channel<16;channel++)if(analogReporting[channel]){
    byte p=channel+14;if(p<PIN_COUNT&&analogOnly(p)&&modes[p]==2){unsigned int value=analogRead(boardPin(p));Serial.write(0xe0|channel);Serial.write(value&0x7f);Serial.write((value>>7)&0x7f);}
  }}
#if CODEGO_NETWORK_ROLE == 2
 publishNode();
#endif
}
