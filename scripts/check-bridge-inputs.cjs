// Runs the actual sketch loop against synthetic pins/time. Does not open USB.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-inputs-'));
try{
 fs.writeFileSync(path.join(temp,'Arduino.h'),`#include <cstdint>\n#include <vector>\nusing byte=uint8_t;\nconstexpr int HIGH=1,LOW=0,INPUT=0,OUTPUT=1,INPUT_PULLUP=2;\nunsigned long tick=0;int pins[128]={};\nunsigned long millis(){return tick;}\nint digitalRead(byte p){return pins[p];}\nvoid digitalWrite(byte p,int v){pins[p]=v;}\nvoid pinMode(byte p,int m){if(m==INPUT_PULLUP)pins[p]=HIGH;}\nint analogRead(byte){return 0;}\nstruct SerialMock{std::vector<byte> bytes;void begin(int){}int available(){return 0;}int read(){return 0;}void write(int b){bytes.push_back(b);}}Serial;\n`);
 fs.writeFileSync(path.join(temp,'main.cpp'),`#include <cassert>\n#include <iostream>\n#include ${JSON.stringify(path.resolve(__dirname,'../public/firmware/LadderLabBridge.ino'))}\nint main(){
  setup();for(byte p=2;p<6;p++){receive(0xf4);receive(p);receive(11);}receive(0xd0);receive(1);
  tick=2;loop();assert(Serial.bytes.size()==3&&Serial.bytes[1]==60);Serial.bytes.clear();
  pins[2]=LOW;tick=4;loop();pins[2]=HIGH;tick=6;loop();pins[2]=LOW;tick=8;loop();tick=10;loop();tick=12;loop();assert(Serial.bytes.empty());
  tick=14;loop();assert(Serial.bytes.size()==3&&Serial.bytes[1]==56);Serial.bytes.clear();
  for(byte p=2;p<6;p++)pins[p]=LOW;tick=16;loop();tick=18;loop();tick=20;loop();assert(Serial.bytes.empty());tick=22;loop();assert(Serial.bytes.size()==3&&Serial.bytes[1]==0);Serial.bytes.clear();
  for(byte p=2;p<6;p++)pins[p]=HIGH;tick=24;loop();tick=26;loop();tick=28;loop();tick=30;loop();assert(Serial.bytes.size()==3&&Serial.bytes[1]==60);Serial.bytes.clear();
  tick=50;loop();assert(Serial.bytes.size()==3&&Serial.bytes[1]==60);
  receive(0xf4);receive(13);receive(1);receive(0x91);receive(32);receive(0);assert(pins[13]==HIGH);tick=2100;loop();assert(pins[13]==LOW);
  std::cout<<"Actual sketch: initial state, bounce rejection, 6 ms stable edges, simultaneous four buttons, release, heartbeat and watchdog OK\\n";
}`);
 const compile=spawnSync('g++',['-std=c++17','-I',temp,path.join(temp,'main.cpp'),'-o',path.join(temp,'check')],{encoding:'utf8',timeout:30000});if(compile.status!==0)throw new Error(compile.stderr);
 const run=spawnSync(path.join(temp,'check'),[],{encoding:'utf8',timeout:10000});if(run.status!==0)throw new Error(run.stderr||'Falló el bucle del puente.');console.log(run.stdout.trim());
}finally{fs.rmSync(temp,{recursive:true,force:true});}
