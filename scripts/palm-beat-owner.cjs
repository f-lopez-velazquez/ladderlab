/* Owner-only solved Palm Beat project. Never write this output to public/ or a Hosting export. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Arcade = require('../public/arcade-model.js');
const Palm = require('../public/palm-beat-model.js');
const Topo = require('../public/topo-model.js');
const Project = require('../public/project.js');
const { Ladder } = require('./course/kit.cjs');
const { LadderEngine } = require('../public/ladder-engine.js');
const ROOT = path.resolve(__dirname, '..');
const PRIVATE = path.join(ROOT, 'private');
const DEFAULT_FILE = path.join(PRIVATE, 'PalmBeat-Propietario.ladder');
const PAIRS = [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
const previous = i => `%M${Math.floor(i/8)}.${i%8}`;
const fresh = i => `%M${2+Math.floor(i/8)}.${i%8}`;

function buildOwnerProject(options={}) {
  const players=options.players===1?1:2;
  const pairControl='buttons';
  const p = Arcade.make('palmbeat');
  p.nombre = `Palm Beat · ${players} jugador${players===2?'es':''} · Solución privada`;
  p.recreation.palmBeat = Palm.normalizeSettings({ ...p.recreation.palmBeat, players, endless: true,pairControl,
    welcome: 'Copia privada del propietario. El clasificador ya está programado. Pulsa el color del objeto cuando llegue al detector.',
    instructions: `Programa de ${players} jugador${players===2?'es':''}: ${players*2} circuitos de pulsador + detector → pistón. Inicio, reset, LEDs y vibradores pertenecen a la cabina. En mesa, cada mano tiene su pieza en su banda; pulsa a la vez si llegan juntas. Para un aplauso, una pieza combina los dos colores de los guantes que chocan. Suelta entre gestos. Solución privada: no entregar a los alumnos.`,
  });
  const L=Ladder(p);
  for(let i=0;i<players*2;i++)L.coil(Palm.IO.pistons[i],[Palm.IO.gloves[i],Palm.IO.detectors[i]]);
  const solved=L.build();
  if(options.hardware)for(const [a,mapping]of Object.entries(Palm.hardwareMapping(solved.board,true)))solved.tablaMapeo[a]={...solved.tablaMapeo[a],...mapping,nombre:solved.tablaMapeo[a]?.nombre||mapping.nombre};
  // Deliberately do not forge a human author, device identity or PIN. Import uses the app's real identity flow.
  delete solved.huella;
  return Project.normalizeProject(solved);
}

function validateOwnerProject(project) {
  const results = Palm.evaluateProgram(project,LadderEngine);
  const failures = results.filter(r=>!r.passed);
  if (failures.length) throw new Error('La solución privada no supera sus comprobaciones: '+failures.map(r=>r.name+': '+r.detail).join('; '));
  return results;
}

function writeOwnerProject(file=DEFAULT_FILE,options={}) {
  const destination=path.resolve(file);
  if (!destination.startsWith(PRIVATE+path.sep)) throw new Error('La solución sólo puede escribirse dentro de private/. Nunca se publica en Hosting.');
  const project=buildOwnerProject({...options,hardware:options.hardware!==false});
  const results=validateOwnerProject(project);
  fs.mkdirSync(path.dirname(destination),{recursive:true});
  fs.writeFileSync(destination,JSON.stringify(project,null,2)+'\n',{mode:0o600});fs.chmodSync(destination,0o600);
  return {file:destination,project,checks:results.length};
}

// ── Juegos terminados (7.15.0) ─────────────────────────────────────────────────────────────────────────────────
// Un .ladder por juego y modalidad: el proyecto inicial público de esa versión de Palm Beat más el clasificador
// resuelto (una regla por color: pulsador + detector → pistón). La aplicación no deja cambiar de 1 a 2 jugadores en
// un proyecto con código, así que cada juego tiene su archivo de 1 jugador (2 circuitos) y el de 2 jugadores
// (4 circuitos), con el número de jugadores fijado. Sólo se escriben dentro de private/ (ignorada por git, fuera de
// Hosting y de la copia comercial).
const FINISHED_DIR=path.join(PRIVATE,'juegos-terminados-'+require('../package.json').version);
const GAMES=[
  {id:'Clasico',edition:'classic',name:'Palm Beat clásico'},
  ...[['SpiderBeat','spiderman'],['SuperBloques','mario'],['FiestaPinata','pinata'],['SantaExpress','santa'],['DojoImpact','martial'],['SquishyBeat','plush'],['DrumSession','drums']]
    .map(([id,edition])=>({id,edition,name:Arcade.PALM_EDITIONS[edition].name})),
];
const jugadores=n=>`${n} jugador${n===2?'es':''}`;
// 7.18.0: Topo Loco is its own game now (eight holes, one mole): a single file, not one per modality. The belt-based Palm Beat edition `mole` was retired from the gallery.
const TOPO_FILE='TopoLoco-8Madrigueras.ladder';
const FINISHED=[...GAMES.flatMap(game=>[1,2].map(players=>({game:game.id,edition:game.edition,players,file:`PalmBeat-${game.id}-${players}Jugador${players===2?'es':''}.ladder`}))),{game:'TopoLoco',topo:true,players:1,file:TOPO_FILE}];
const programSize=project=>project.rungs.reduce((n,r)=>n+r.elementos.length+(r.ramaParalela||[]).length,0);

function buildTopoFinished() {
  const starter=Arcade.make('topo');starter.nombre+=' · Solución privada';
  const L=Ladder(starter);
  for(let i=0;i<Topo.HOLES;i++)L.coil(Topo.HAMMERS[i],[Topo.BUTTONS[i],Topo.MOLES[i]]);
  const solved=L.build();delete solved.huella; // no se inventa autoría ni identidad
  return Project.normalizeProject(solved);
}
// Jugador perfecto de Topo Loco sobre el controlador real: reacciona a los 200 ms de que asoma el topo y mantiene su botón 100 ms.
function playTopoPerfect(project,seconds=120) {
  const engine=new LadderEngine();engine.detener();engine.rungs=JSON.parse(JSON.stringify(project.rungs));engine.tablaMapeo=JSON.parse(JSON.stringify(project.tablaMapeo));
  const cfg=Topo.normalizeSettings({...project.recreation.topo,goalMode:'infinite',runSeed:123,levels:project.recreation.topo.levels.map(l=>({...l,lives:60}))}),g=new Topo.Game(cfg,0),holes=new Set();g.start(0);
  for(let t=0;t<seconds*1000;t+=20){
    const m=g.mole,held=Array(8).fill(false);if(m&&m.status==='pending'&&g.time(t)-m.appearAt>=200)held[m.hole]=true;
    for(const [a,v] of Object.entries(g.beforeScan(t,held)))engine.forzarEntrada(a,v);
    engine.ejecutarCiclo(t);
    for(const e of g.afterScan(t,a=>engine.leerValor(a)))if(e.type==='hit')holes.add(e.hole);
    if(g.state==='gameover')break;
  }
  return {state:g.state,hits:g.stats.hits,misses:g.stats.misses,maxCombo:g.stats.maxCombo,holes:[...holes].sort(),lastError:g.lastError};
}
function validateTopoFinished(project) {
  const checks=Topo.evaluateProgram(project,LadderEngine),failures=checks.filter(r=>!r.passed);
  if(failures.length)throw new Error('La solución de Topo Loco no supera sus comprobaciones: '+failures.map(r=>r.name+': '+r.detail).join('; '));
  const run=playTopoPerfect(project);
  if(run.state!=='playing'||run.misses||run.hits<40||run.holes.length!==Topo.HOLES)throw new Error(`${project.nombre}: la sesión perfecta no es limpia o no golpeó las ocho madrigueras: ${JSON.stringify(run)}`);
  return [...checks,{name:'Sesión perfecta',passed:true,detail:`${run.hits} topos, combo ${run.maxCombo}, ocho madrigueras, 0 fallos`}];
}

function buildFinishedGame({edition,players}) {
  const two=players===2&&(edition==='pinata'||Arcade.PALM_EDITIONS[edition]?.players?.includes(2));
  const starter=Arcade.make(edition==='classic'?`palmbeat-${players}p`:`palmbeat-${edition}${two?'-2p':''}`);
  if(edition!=='classic'){
    starter.recreation.palmBeat=Palm.normalizeSettings({...starter.recreation.palmBeat,players,playersLocked:true});
    if(!starter.nombre.includes('jugador'))starter.nombre+=' · '+jugadores(players); // Drum Session and Topo Loco already carry it in the card name
  }
  starter.nombre+=' · Solución privada';
  const L=Ladder(starter);
  for(let i=0;i<players*2;i++)L.coil(Palm.IO.pistons[i],[Palm.IO.gloves[i],Palm.IO.detectors[i]]);
  const solved=L.build();
  delete solved.huella; // no se inventa autoría ni identidad: la importación usa el flujo real de la aplicación
  return Project.normalizeProject(solved);
}

// Jugador perfecto sobre el controlador real: mantiene el guante de cada objeto dentro de su ventana, a 20 ms por scan.
function playPerfect(project,players,seconds=150) {
  const engine=new LadderEngine();engine.detener();engine.rungs=JSON.parse(JSON.stringify(project.rungs));engine.tablaMapeo=JSON.parse(JSON.stringify(project.tablaMapeo));
  const g=new Palm.Game({...project.recreation.palmBeat,players,goalMode:'infinite',finishOnGoal:false,endless:true,runSeed:123}),lanes=new Set();g.start(0);
  for(let t=0;t<seconds*1000;t+=20){
    const note=g.notes.find(n=>n.status==='pending'&&Math.abs(g.time(t)-n.at)<60);
    const pair=g.config.pairControl==='dedicated'&&note?.gesture==='pair';
    for(const [a,v] of Object.entries(g.beforeScan(t,{gloves:[0,1,2,3].map(i=>!pair&&!!note?.lanes.includes(i)),pairs:pair?Array.from({length:6},(_,i)=>i===note.pairIndex):[]})))engine.forzarEntrada(a,v);
    engine.ejecutarCiclo(t);
    for(const e of g.afterScan(t,a=>engine.leerValor(a)))if(e.type==='hit')for(const lane of e.lanes)lanes.add(lane);
    if(g.state==='gameover')break;
  }
  return {state:g.state,hits:g.stats.hits,misses:g.stats.misses,stage:g.stats.stage,maxCombo:g.stats.maxCombo,lanes:[...lanes].sort(),lastError:g.lastError};
}

function validateFinishedGame(project) {
  if(project.recreation.game==='topo')return validateTopoFinished(project);
  const players=project.recreation.palmBeat.players,checks=validateOwnerProject(project),run=playPerfect(project,players);
  if(run.state!=='playing'||run.misses||run.hits<30||run.lanes.length!==players*2)throw new Error(`${project.nombre}: la sesión perfecta no es limpia o no clasificó todos los colores: ${JSON.stringify(run)}`);
  return [...checks,{name:`Sesión perfecta ${players}P`,passed:true,detail:`${run.hits} aciertos, etapa ${run.stage}, ${players*2} colores clasificados, 0 fallos`}];
}

function writeFinishedGames(dir=FINISHED_DIR) {
  const folder=path.resolve(dir),version=require('../package.json').version;
  if(!folder.startsWith(PRIVATE+path.sep))throw new Error('Los juegos terminados sólo pueden escribirse dentro de private/. Nunca se publican en Hosting.');
  fs.mkdirSync(folder,{recursive:true,mode:0o700});fs.chmodSync(folder,0o700);
  const rows=FINISHED.map(entry=>{
    const project=entry.topo?buildTopoFinished():buildFinishedGame(entry),checks=validateFinishedGame(project),destination=path.join(folder,entry.file);
    fs.writeFileSync(destination,JSON.stringify(project,null,2)+'\n',{mode:0o600});fs.chmodSync(destination,0o600);
    return {...entry,path:destination,nombre:project.nombre,elements:programSize(project),checks:checks.length};
  });
  const cell=(game,players)=>rows.find(r=>r.game===game.id&&r.players===players).file;
  const table=GAMES.map(game=>`| ${game.name} | ${cell(game,1)} | ${cell(game,2)} |`).join('\n');
  const topoRow=rows.find(r=>r.topo);
  const readme=path.join(folder,'LEEME.md');
  fs.writeFileSync(readme,`# CodeGO ${version} — juegos terminados (privado)

Un .ladder por juego y modalidad, con el juego ya configurado y el programa resuelto. Ábrelos desde Abrir → Disco y pulsa JUGAR.

## Palm Beat (16 archivos)

Una regla por color, pulsador + detector → pistón (1 jugador: 2 reglas; 2 jugadores: 4).
La aplicación no permite cambiar de modalidad en un proyecto con código; por eso hay un archivo de cada una.
Clásico toca su propia canción (Ajustes → «Música y ranking de esta versión» devuelve la partitura aleatoria de siempre).

| Juego | 1 jugador (2 colores) | 2 jugadores (4 colores) |
| --- | --- | --- |
${table}

Mapa Arduino Uno/Nano ya guardado: pulsadores D2–D5 a GND, LED D8–D11, vibradores D6/D7/D12/D13 (drivers ERM).
Cada archivo se comprobó con el motor real: todas las combinaciones de pulsadores y detectores y una
sesión perfecta de 150 s, sin fallos.

## Topo Loco (juego aparte desde 7.18.0)

| Juego | Archivo |
| --- | --- |
| Topo Loco · 8 madrigueras | ${topoRow.file} |

Ocho madrigueras y un solo topo al azar cada vez, sin objetos combinados. Ocho circuitos iguales:
PULSADOR_n + TOPO_n_ARRIBA → MARTILLO_n (n = 1…8, ${topoRow.elements} elementos). Se juega con el teclado (1–8 por defecto,
bloque Q W E R / A S D F, o dos manos), con la pantalla o con ocho pulsadores Arduino.
Mapa Arduino Uno/Nano ya guardado: pulsadores D2–D9 a GND, LED D10–D13 y A0–A3 (A0 = D14), vibrador A4 (driver ERM).
Se comprobó con el motor real: las 256 combinaciones de pulsadores con cada uno de los ocho topos arriba y una sesión
perfecta de 120 s, sin fallos y con las ocho madrigueras.
La versión de Topo Loco con banda de Palm Beat (dos o cuatro madrigueras) se retiró de la galería; sus archivos
anteriores siguen abriéndose, pero ya no hay uno terminado nuevo.

Son privados: permiso 600, dentro de private/ (ignorada por git). No se publican en Hosting, plantillas,
paquete USB ni en la copia comercial. Regenerar: \`node scripts/palm-beat-owner.cjs --all\`
`,{mode:0o600});fs.chmodSync(readme,0o600);
  return {folder,rows};
}

if(require.main===module) {
  if(process.argv.includes('--all')){
    const dir=process.argv.slice(2).find(arg=>!arg.startsWith('--')),result=writeFinishedGames(dir||FINISHED_DIR);
    for(const r of result.rows)console.log(`${r.nombre} · ${r.elements} elementos · ${r.checks} comprobaciones → ${r.path}`);
    console.log(`Juegos terminados validados con el motor real: ${result.folder}`);
  }else{
    const file=process.argv.slice(2).find(arg=>!arg.startsWith('--'));
    const players=process.argv.includes('--one-player')?1:2;
    const result=writeOwnerProject(file||path.join(PRIVATE,`PalmBeat-${players}Jugador${players===2?'es':''}.ladder`),{players,pairControl:process.argv.includes('--dedicated')?'dedicated':'buttons'});
    console.log(`Solución privada validada (${result.checks} comprobaciones): ${result.file}`);
  }
}
module.exports={buildOwnerProject,validateOwnerProject,writeOwnerProject,DEFAULT_FILE,PAIRS,GAMES,FINISHED,FINISHED_DIR,TOPO_FILE,buildFinishedGame,buildTopoFinished,validateFinishedGame,validateTopoFinished,playPerfect,playTopoPerfect,writeFinishedGames};
