/* Compile only. Never opens USB or uploads firmware. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const P=require('../public/project'),{parseHex}=require('../public/uno-upload'),{BOARD_TARGETS}=require('./arduino-provisioner.cjs');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'public/firmware/LadderLabBridge.ino'),'utf8'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-i2c-'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
try{
 const sketch=path.join(temp,'LadderLabBridge'),output=path.join(temp,'out');fs.mkdirSync(sketch);fs.mkdirSync(output);
 const roles=[{role:'gateway'},...Array.from({length:7},(_,i)=>({role:'node',address:17+i}))];
 for(const [board,target]of Object.entries(BOARD_TARGETS).filter(([id])=>P.I2C_BOARDS[id])){
  for(const role of board==='uno'?roles:[roles[0],roles[1]]){
   const code=P.firmwarePrefix(board,role)+source;fs.writeFileSync(path.join(sketch,'LadderLabBridge.ino'),code);
   const r=spawnSync(process.env.CODEGO_ARDUINO_CLI||'arduino-cli',['compile','--fqbn',target.variants[0],'--output-dir',output,sketch],{encoding:'utf8',timeout:180000});
   if(r.status!==0)throw new Error(`${board} ${role.role}: ${r.stderr||r.stdout||r.error}`);
   console.log(JSON.stringify({board,...role,compiled:true,summary:r.stdout.trim()}));
   if(board==='uno'){
    const stem=role.role==='gateway'?'uno-hub':'uno-node-'+role.address,hex=fs.readFileSync(path.join(output,'LadderLabBridge.ino.hex')),bytes=parseHex(hex.toString()).length;
    fs.writeFileSync(path.join(root,'public/firmware',stem+'.hex'),hex);
    fs.writeFileSync(path.join(root,'public/firmware',stem+'.json'),JSON.stringify({board:'uno',chip:'ATmega328P',fqbn:target.variants[0],...role,file:stem+'.hex',flashBytes:bytes,sha256:hash(hex),sourceSha256:hash(code)},null,2)+'\n');
   }
  }
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
