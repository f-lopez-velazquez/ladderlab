const {test}=require('node:test'), assert=require('node:assert/strict');
const S=require('../public/project'),D=require('../public/diagnostics'),A=require('../public/arduino-export'),{LadderEngine}=require('../public/ladder-engine');
function circuit(type, graph=true){
 const elementos=[{id:'i',tipo:'contacto_no',direccion:'%I0.0'},{id:'t',tipo:type,direccion:'T0',presetMs:1000},{id:'q',tipo:'bobina',direccion:'%Q0.0'}];
 return S.normalizeProject({nombre:'Timer series',board:'uno',tablaMapeo:{},plant:[],rungs:[{id:'r',elementos,ramaParalela:[],...(graph?{connections:[{from:'L',to:'i'},{from:'i',to:'t'},{from:'t',to:'q'},{from:'q',to:'R'}]}:{})}]});
}
for(const graph of [true,false])for(const mode of ['ton','tof','tp'])test(`${mode} terminal feeds coil Q with timed state (${graph?'graph':'series'})`,()=>{
 const p=circuit('temporizador_'+mode,graph);assert.deepEqual(D.validate(p).filter(x=>x.level==='error'),[]);
 const e=new LadderEngine();e.detener();e.rungs=p.rungs;
 const scan=(t,on)=>{e.forzarEntrada('%I0.0',on);e.ejecutarCiclo(t);return e.leerValor('%Q0.0');};
 assert.equal(scan(0,false),false);
 assert.equal(scan(20,true),mode!=='ton');
 assert.equal(scan(520,true),mode!=='ton');
 assert.equal(scan(1020,true),mode!=='tp');
 assert.equal(scan(1040,false),mode==='tof');
 assert.equal(scan(1540,false),mode==='tof');
 assert.equal(scan(2040,false),false);
 assert.equal(scan(2100,true),mode!=='ton');
 if(mode==='ton'){assert.equal(scan(2500,false),false);assert.equal(scan(2600,true),false);assert.equal(scan(3600,true),true);}
 const firmware=A.generate(p);assert.match(firmware,graph?/n1 = timers\[0\]\.q;/:/flow = timers\[0\]\.q;/);
});
test('timers can branch into coils; coils cannot feed other components; cycles remain rejected',()=>{
 const p=circuit('temporizador_ton'),r=p.rungs[0]; const [i,t,q]=r.elementos.map(n=>n.id);r.elementos.push({id:'q2',tipo:'bobina',direccion:'%Q0.1'});r.connections.push({from:t,to:'q2'},{from:'q2',to:'R'});
 assert.deepEqual(D.graphIssues(r),[]);
 r.connections.push({from:q,to:'q2'});assert.ok(D.graphIssues(r).some(x=>x.includes('bobina debe')));
 r.connections.push({from:t,to:i});assert.ok(D.graphIssues(r).some(x=>x.includes('ciclo')));
});

test('TON, TOF y TP respetan IN, PT y Q sin quedar enclavados',()=>{
 const e=new LadderEngine(),ton={tipo:'temporizador_ton',direccion:'T1.0',presetMs:100};
 e.aplicarSalida(ton,false,0);
 e.aplicarSalida(ton,true,10);
 assert.equal(e.leerValor('T1.0'),false,'TON no enciende antes de PT');
 e.aplicarSalida(ton,true,110);
 assert.equal(e.leerValor('T1.0'),true,'TON enciende al completar PT');
 e.aplicarSalida(ton,true,10000);
 assert.equal(e.leerValor('T1.0'),true,'TON permanece encendido sólo porque IN sigue en 1');
 e.aplicarSalida(ton,false,10001);
 assert.equal(e.leerValor('T1.0'),false,'TON se apaga inmediatamente con IN=0');
 e.aplicarSalida(ton,false,20000);
 assert.equal(e.leerValor('T1.0'),false,'TON no queda enclavado');
 assert.equal(e.temporizadores['T1.0'].entrada,false);

 const tof={tipo:'temporizador_tof',direccion:'T1.1',presetMs:100};
 e.aplicarSalida(tof,false,0);
 assert.equal(e.leerValor('T1.1'),false,'TOF inicia apagado si IN=0');
 e.aplicarSalida(tof,true,10);
 e.aplicarSalida(tof,true,10000);
 assert.equal(e.leerValor('T1.1'),true,'TOF permanece encendido mientras IN=1');
 e.aplicarSalida(tof,false,10001);
 e.aplicarSalida(tof,false,10100);
 assert.equal(e.leerValor('T1.1'),true,'TOF conserva Q durante PT después de IN=0');
 e.aplicarSalida(tof,false,10101);
 assert.equal(e.leerValor('T1.1'),false,'TOF se apaga exactamente al completar PT');
 e.aplicarSalida(tof,false,20000);
 assert.equal(e.leerValor('T1.1'),false,'TOF no vuelve a encender ni queda enclavado');
 assert.equal(e.temporizadores['T1.1'].entrada,false);

 const tp={tipo:'temporizador_tp',direccion:'T1.2',presetMs:100};
 e.aplicarSalida(tp,false,0);
 e.aplicarSalida(tp,true,10);
 assert.equal(e.leerValor('T1.2'),true,'TP enciende en el flanco 0→1');
 e.aplicarSalida(tp,true,110);
 assert.equal(e.leerValor('T1.2'),false,'TP se apaga tras PT aunque IN continúe en 1');
 e.aplicarSalida(tp,true,10000);
 assert.equal(e.leerValor('T1.2'),false,'TP no se redispara sin un nuevo flanco');
 e.aplicarSalida(tp,false,10001);
 e.aplicarSalida(tp,true,10002);
 assert.equal(e.leerValor('T1.2'),true,'TP se rearma después de volver IN a 0');
});

test('compiled exported timer chains match the JS scan on physical D2/D13 (Arduino API stub)',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
 if(spawnSync('g++',['--version']).status!==0){t.skip('g++ unavailable');return;}
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ladder-timer-'));
 try{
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
int pins[64]={};
unsigned long millis(){return clockMs;}
void delay(int){}
void pinMode(int,int){}
int digitalRead(int p){return pins[p];}
void digitalWrite(int p,int v){pins[p]=v;}
struct SerialStub {void begin(int){} void println(const char*){}} Serial;
`);
 const scans=[[0,0],[20,1],[520,1],[1020,1],[1040,0],[1540,0],[2040,0],[2100,1],[2400,0],[2800,1],[4500,0]];
 for(const graph of [true,false])for(const mode of ['ton','tof','tp']){
  const p=circuit('temporizador_'+mode,graph);p.tablaMapeo['%I0.0'].pin=2;p.tablaMapeo['%I0.0'].wiring='external-high';p.tablaMapeo['%Q0.0'].pin=13;
  const e=new LadderEngine();e.detener();e.rungs=p.rungs;
  const expected=scans.map(([ms,value])=>{e.forzarEntrada('%I0.0',Boolean(value));e.ejecutarCiclo(ms);return Number(e.leerValor('%Q0.0'));}).join('');
  const cpp=A.generate(p)+'\nint main(){setup();'+scans.map(([ms,v])=>`clockMs=${ms};pins[2]=${v};loop();std::cout<<pins[13];`).join('')+'}';
  fs.writeFileSync(path.join(dir,'test.cpp'),cpp);
  const compile=spawnSync('g++',['-std=c++17','-I',dir,path.join(dir,'test.cpp'),'-o',path.join(dir,'run')],{encoding:'utf8'});
  assert.equal(compile.status,0,compile.stderr);
  const run=spawnSync(path.join(dir,'run'),[],{encoding:'utf8'});assert.equal(run.status,0);assert.equal(run.stdout,expected,mode+' '+graph);
 }
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
