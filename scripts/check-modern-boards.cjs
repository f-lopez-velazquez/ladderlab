/* Compiles actual bridge and exported Ladder for the new profiles. No ports or uploads. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const P=require('../public/project'),Export=require('../public/arduino-export'),Builder=require('../public/ladder-builder'),{BOARD_TARGETS}=require('./arduino-provisioner.cjs');
const boards=['uno_r4_wifi','nano_every','nano_33_iot','nano_rp2040_connect','mkr_wifi_1010','nano_esp32'];
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-modern-'));
try{
 const bridge=path.join(temp,'LadderLabBridge'),program=path.join(temp,'LadderProgram');fs.mkdirSync(bridge);fs.mkdirSync(program);
 fs.copyFileSync(path.join(__dirname,'../public/firmware/LadderLabBridge.ino'),path.join(bridge,'LadderLabBridge.ino'));
 for(const board of boards){
  const input=P.BOARDS[board].analogPins.at(-1),output=2;
  const project=P.normalizeProject({board,nombre:'Comprobación de pines',tablaMapeo:{'%I0.0':{nombre:'ENTRADA',pin:input,wiring:'pullup-low'},'%Q0.0':{nombre:'SALIDA',pin:output}},rungs:[Builder.compile({conditions:[{address:'%I0.0'}],type:'temporizador_tp',time:1000,output:'T0'},'pulse'),Builder.compile({conditions:[{address:'T0'}],type:'bobina',output:'%Q0.0'},'output')],plant:[]});
  let code=Export.generate(project);
  const variants=[...BOARD_TARGETS[board].variants];
  if(board==='nano_esp32')variants.push('arduino:esp32:nano_nora:PinNumbers=byGPIONumber,USBMode=default');
  for(const fqbn of variants){
   // Verify constants against the actual installed Nano core, independently of
   // the simulated Arduino header used by audit-board-mapping.cjs.
   const checks=board==='nano_esp32'?P.pinsFor(board).map(p=>`static_assert(${P.pinLabel(board,p)} == ${fqbn.includes('byGPIONumber')?P.BOARDS[board].gpio[p]:p}, "Pin ${P.pinLabel(board,p)} no coincide");`).join('\n'):'';
   fs.writeFileSync(path.join(program,'LadderProgram.ino'),code.replace('#include <Arduino.h>','#include <Arduino.h>\n'+checks));
   for(const [kind,sketch]of [['bridge',bridge],['export',program]]){
    console.log(JSON.stringify({phase:'compile',board,fqbn,kind}));
    const result=spawnSync(process.env.CODEGO_ARDUINO_CLI||'arduino-cli',['compile','--fqbn',fqbn,sketch],{encoding:'utf8',timeout:300000});
    if(result.status!==0)throw new Error(`${board} ${kind}: ${result.stderr||result.error||result.stdout}`);
    console.log(JSON.stringify({board,fqbn,kind,compiled:true,summary:result.stdout.trim()}));
   }
  }
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
