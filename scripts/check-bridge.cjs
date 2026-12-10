// Compile only; never opens a serial port or flashes hardware.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {defaultToolRoot,BOARD_TARGETS}=require('./arduino-provisioner.cjs');
const root=defaultToolRoot(), temp=fs.mkdtempSync(path.join(os.tmpdir(),'codego-compile-'));
try {
  const sketch=path.join(temp,'LadderLabBridge');fs.mkdirSync(sketch);
  fs.copyFileSync(path.join(__dirname,'../public/firmware/LadderLabBridge.ino'),path.join(sketch,'LadderLabBridge.ino'));
  const cached=path.join(root,'bin',process.platform==='win32'?'arduino-cli.exe':'arduino-cli');
  const cli=process.env.CODEGO_ARDUINO_CLI||(fs.existsSync(cached)?cached:'arduino-cli');
  const config=process.env.CODEGO_ARDUINO_CONFIG||path.join(root,'config/arduino-cli.yaml'),configArgs=fs.existsSync(config)?['--config-file',config]:[];
  const requested=process.argv.find(a=>a.startsWith('--boards='))?.slice(9).split(',');
  if(requested?.some(id=>!BOARD_TARGETS[id]))throw new Error('Perfil de compilación desconocido.');
  const targets=requested?requested.flatMap(id=>BOARD_TARGETS[id].variants):['arduino:avr:uno','arduino:avr:nano:cpu=atmega328','arduino:avr:nano:cpu=atmega328old','arduino:avr:mega:cpu=atmega2560','arduino:avr:leonardo'];
  for(const fqbn of targets) {
    console.log('Compile:',fqbn);
    const result=spawnSync(cli,['compile',...configArgs,'--fqbn',fqbn,sketch],{stdio:'inherit',timeout:300000});
    if(result.status!==0)throw new Error(`Falló compilación: ${fqbn}: ${result.error||result.status}`);
  }
}finally {fs.rmSync(temp,{recursive:true,force:true});}
