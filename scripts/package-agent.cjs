// Explicit public distribution. Never archives the repository root/private files.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const files=['server.js','package.json','package-lock.json','CLI_README.md','start-ladder.cmd','start-ladder.sh','start-ladder.command','scripts/arduino-provisioner.cjs','scripts/multi-board-agent.cjs','scripts/doctor.cjs'];
function walk(dir) {
  for(const item of fs.readdirSync(path.join(root,dir),{withFileTypes:true})) {
    if(item.name.startsWith('.')||item.isSymbolicLink()||dir==='public'&&item.name==='downloads')continue;
    const name=dir+'/'+item.name;
    if(item.isDirectory())walk(name);else if(item.isFile())files.push(name);
  }
}
walk('public');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-agent-'));
try {
  const archive=path.join(temp,'CodeGO-USB-Agent.zip');
  const result=spawnSync('zip',['-q','-X',archive,'-@'],{cwd:root,input:files.join('\n')+'\n',encoding:'utf8'});
  if(result.status!==0)throw new Error(`No se creó el paquete USB: ${result.stderr||result.error}`);
  const entries=spawnSync('unzip',['-Z1',archive],{encoding:'utf8'});
  if(entries.status!==0||entries.stdout.trim().split('\n').some(file=>!files.includes(file)))throw new Error('Contenido inesperado en el paquete USB');
  fs.mkdirSync(path.join(root,'public/downloads'),{recursive:true});
  fs.copyFileSync(archive,path.join(root,'public/downloads/CodeGO-USB-Agent.zip'));
  console.log(`Agente USB ${require('../package.json').version}: ${files.length} archivos públicos; sin proyectos privados ni credenciales.`);
}finally {fs.rmSync(temp,{recursive:true,force:true});}
