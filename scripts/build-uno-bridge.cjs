/* Compile the published bridge for Uno only. Never opens a port or uploads. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {parseHex}=require('../public/uno-upload.js'),root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-uno-'));
try{
 const sketch=path.join(temp,'LadderLabBridge'),output=path.join(temp,'build');fs.mkdirSync(sketch);fs.mkdirSync(output);
 const source=fs.readFileSync(path.join(root,'public/firmware/LadderLabBridge.ino'));fs.writeFileSync(path.join(sketch,'LadderLabBridge.ino'),source);
 const cli=process.env.CODEGO_ARDUINO_CLI||'arduino-cli',result=spawnSync(cli,['compile','--fqbn','arduino:avr:uno','--output-dir',output,sketch],{encoding:'utf8',timeout:120000});
 if(result.status!==0)throw new Error(result.stderr||result.error||'Falló la compilación del puente Uno.');
 const hex=fs.readFileSync(path.join(output,'LadderLabBridge.ino.hex')),image=parseHex(hex.toString());
 fs.writeFileSync(path.join(root,'public/firmware/uno-bridge.hex'),hex);
 fs.writeFileSync(path.join(root,'public/firmware/uno-bridge.json'),JSON.stringify({board:'uno',chip:'ATmega328P',fqbn:'arduino:avr:uno',file:'uno-bridge.hex',flashBytes:image.length,sha256:createHash('sha256').update(hex).digest('hex'),sourceSha256:createHash('sha256').update(source).digest('hex')},null,2)+'\n');
 console.log(`Puente Uno compilado: ${image.length} bytes. No se abrió ningún puerto.`);
}finally{fs.rmSync(temp,{recursive:true,force:true});}
