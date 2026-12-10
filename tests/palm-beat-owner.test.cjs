const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Owner=require('../scripts/palm-beat-owner.cjs'),Palm=require('../public/palm-beat-model.js'),Project=require('../public/project.js'),D=require('../public/diagnostics.js'),{LadderEngine}=require('../public/ladder-engine.js');
const root=path.resolve(__dirname,'..');
for(const players of [1,2])test('Owner '+players+'P: separate portable classifier has only '+players*2+' ordinary circuits',()=>{
 const p=Owner.buildOwnerProject({players});assert.equal(p.recreation.palmBeat.players,players);assert.equal(p.rungs[0].elementos.length,players*6);assert.ok(p.rungs[0].elementos.every(e=>['contacto_no','bobina'].includes(e.tipo)));assert.equal(p.huella,undefined);assert.deepEqual(D.validate(p).filter(i=>i.level==='error'),[]);assert.ok(Owner.validateOwnerProject(p).every(r=>r.passed));assert.equal(Owner.validateOwnerProject(p).length,players*2);assert.equal(Project.normalizeProject(JSON.parse(JSON.stringify(p))).rungs[0].elementos.length,players*6);
});
test('Owner: distinct files contain no mode/start/reset PLC branches; hardware mapping is optional data',()=>{
 const one=Owner.buildOwnerProject({players:1}),two=Owner.buildOwnerProject({players:2,hardware:true});assert.notDeepEqual(one.rungs,two.rungs);assert.ok(two.rungs[0].elementos.every(e=>!/^%I1|^%M/.test(e.direccion)));assert.equal(Object.values(two.tablaMapeo).filter(s=>s.pin!=null).length,12);assert.equal(two.tablaMapeo['%Q1.0'].pin,8);assert.equal(two.tablaMapeo['%Q0.0'].pin,null);
});
test('Owner: real controller survives 400 seconds of varied infinite sorting without a miss',()=>{
 const p=Owner.buildOwnerProject(),engine=new LadderEngine();engine.rungs=p.rungs;const g=new Palm.Game({...p.recreation.palmBeat,runSeed:123});g.start(0);const pairs=new Set(),sizes=new Set();for(let t=0;t<404000;t+=20){const note=g.notes.find(n=>n.status==='pending'&&Math.abs(g.time(t)-n.at)<60),source={gloves:[0,1,2,3].map(i=>!!note?.lanes.includes(i))};for(const [a,v]of Object.entries(g.beforeScan(t,source)))engine.forzarEntrada(a,v);engine.ejecutarCiclo(t);for(const e of g.afterScan(t,a=>engine.leerValor(a)))if(e.type==='hit'){const n=g.notes.find(n=>n.id===e.noteId);sizes.add(n.lanes.length);if(n.gesture==='pair')pairs.add(n.pairIndex);}if(g.state==='gameover')break;}assert.equal(g.state,'playing',g.lastError);assert.equal(g.stats.misses,0);assert.equal(pairs.size,6);assert.deepEqual([...sizes].sort(),[1,2,3,4]);
});
test('Owner solution cannot be written to a Hosting root and is absent from public assets',()=>{
 assert.throws(()=>Owner.writeOwnerProject(path.join(root,'public','PalmBeat-Propietario.ladder')),/sólo puede escribirse dentro de private/);assert.match(fs.readFileSync(path.join(root,'.gitignore'),'utf8'),/^private\//m);const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[e.name]);assert.ok(!walk(path.join(root,'public')).some(f=>/PalmBeat-Propietario|palm-beat-owner/.test(f)));
});

// ── Juegos terminados (7.15.0): un .ladder privado por juego y modalidad ─────────────────────────────────────────────
const Arcade=require('../public/arcade-model.js'),{Ladder}=require('../scripts/course/kit.cjs');
const elementsOf=p=>p.rungs.flatMap(r=>[...r.elementos,...(r.ramaParalela||[])]);
const starterOf=e=>Arcade.make(e.edition==='classic'?`palmbeat-${e.players}p`:`palmbeat-${e.edition}${e.players===2&&(e.edition==='pinata'||Arcade.PALM_EDITIONS[e.edition]?.players?.includes(2))?'-2p':''}`);
const palmEntries=Owner.FINISHED.filter(f=>!f.topo);
test('Finished games: eight Palm Beat games × 1 and 2 players (the belt-based Topo Loco edition was retired in 7.18.0) plus the standalone Topo Loco, each the public starter of its version plus only the program',()=>{
 assert.equal(Owner.FINISHED.length,17);assert.equal(new Set(Owner.FINISHED.map(f=>f.file)).size,17);assert.equal(palmEntries.length,16);assert.equal(Owner.FINISHED.filter(f=>f.topo).length,1);
 assert.deepEqual(Owner.GAMES.map(g=>g.edition),['classic','spiderman','mario','pinata','santa','martial','plush','drums']);
 for(const entry of palmEntries){
  const p=Owner.buildFinishedGame(entry),cfg=p.recreation.palmBeat,starter=starterOf(entry),sc=starter.recreation.palmBeat,els=elementsOf(p),n=entry.players*2;
  assert.equal(p.recreation.game,'palmbeat');assert.equal(cfg.edition,sc.edition);assert.equal(cfg.players,entry.players);
  assert.equal(cfg.playersLocked,true,entry.file+': the app refuses to switch modality once there is code, so each file fixes it');
  assert.match(p.nombre,/Solución privada$/);assert.ok(p.nombre.includes(entry.players===1?'1 jugador':'2 jugadores'),p.nombre);
  for(const k of ['title','subtitle','colors','laneNames','detectorColor','theme','levels','goalMode','finishOnGoal','scoring','keys'])assert.deepEqual(cfg[k],sc[k],`${entry.file}.${k}`);
  // exactly one rule per color and nothing else: glove + detector → piston, with no cabin, memory or result references
  assert.equal(els.length,n*3);assert.ok(els.every(e=>['contacto_no','bobina'].includes(e.tipo)));
  assert.deepEqual(els.filter(e=>e.tipo==='bobina').map(e=>e.direccion),Palm.IO.pistons.slice(0,n));
  assert.deepEqual(els.filter(e=>e.tipo==='contacto_no').map(e=>e.direccion),Palm.IO.gloves.slice(0,n).flatMap((g,i)=>[g,Palm.IO.detectors[i]]));
  // the starter's Arduino map and plant are preserved; no author, device or fingerprint is forged
  assert.deepEqual(Object.fromEntries(Object.entries(p.tablaMapeo).map(([a,s])=>[a,s.pin])),Object.fromEntries(Object.entries(starter.tablaMapeo).map(([a,s])=>[a,s.pin])),entry.file);
  assert.equal(p.plant.length,starter.plant.length);assert.equal(p.huella,undefined);assert.equal(p.version,'4.0.0');
 }
});
test('Finished games: each passes the exhaustive classifier check and a clean perfect session that classifies every color of its modality',()=>{
 for(const entry of palmEntries){
  const p=Owner.buildFinishedGame(entry),checks=Owner.validateFinishedGame(p);assert.ok(checks.every(c=>c.passed),entry.file);
  assert.match(checks.at(-1).detail,new RegExp(`${entry.players*2} colores clasificados, 0 fallos`));
 }
 const two=Owner.playPerfect(Owner.buildFinishedGame({edition:'spiderman',players:2}),2,150),one=Owner.playPerfect(Owner.buildFinishedGame({edition:'spiderman',players:1}),1,150);
 assert.deepEqual(two.lanes,[0,1,2,3]);assert.deepEqual(one.lanes,[0,1]);assert.equal(two.misses+one.misses,0);
});
test('Finished games: the validation can fail — empty, crossed and missing-color programs are rejected',()=>{
 const make=(entry,wire)=>{const s=starterOf(entry);if(entry.edition!=='classic')s.recreation.palmBeat=Palm.normalizeSettings({...s.recreation.palmBeat,players:entry.players,playersLocked:true});const L=Ladder(s);wire(L);const p=L.build();delete p.huella;return Project.normalizeProject(p);},P=Palm.IO;
 const two={edition:'spiderman',players:2},one={edition:'classic',players:1};
 // a 2-player file with only the 1-player circuits (why each modality has its own file)
 assert.throws(()=>Owner.validateFinishedGame(make(two,L=>{for(let i=0;i<2;i++)L.coil(P.pistons[i],[P.gloves[i],P.detectors[i]]);})),/no supera sus comprobaciones/);
 assert.throws(()=>Owner.validateFinishedGame(make(one,()=>{})),/no supera sus comprobaciones/);
 assert.throws(()=>Owner.validateFinishedGame(make(one,L=>{for(let i=0;i<2;i++)L.coil(P.pistons[i],[P.gloves[1-i],P.detectors[i]]);})),/no supera sus comprobaciones/);
 // a coil driven by the detector alone (no glove) is rejected as well
 assert.throws(()=>Owner.validateFinishedGame(make(one,L=>{for(let i=0;i<2;i++)L.coil(P.pistons[i],[P.detectors[i]]);})),/no supera sus comprobaciones|sesión perfecta/);
});
test('Finished games are private: written only under private/, git-ignored, absent from every publishable folder',()=>{
 for(const bad of [path.join(root,'public','x'),path.join(root,'private-extra'),path.join(root,'private','..','public','juegos'),path.join(root,'..','zolvek-mx','stitch','site')])
  assert.throws(()=>Owner.writeFinishedGames(bad),/sólo pueden escribirse dentro de private/,bad);
 assert.ok(Owner.FINISHED_DIR.startsWith(path.join(root,'private')+path.sep));assert.match(fs.readFileSync(path.join(root,'.gitignore'),'utf8'),/^private\//m);
 const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[e.name]),published=walk(path.join(root,'public'));
 assert.ok(!published.some(f=>Owner.FINISHED.some(e=>e.file===f)||/juegos-terminados|Solución privada/i.test(f)));
 // the public starters keep an empty Ladder: nobody receives the solution
 const starters=fs.readdirSync(path.join(root,'public','practicas')).filter(f=>/^PalmBeat.*\.ladder$/.test(f));assert.ok(starters.length>=3);
 for(const f of starters)assert.equal(elementsOf(JSON.parse(fs.readFileSync(path.join(root,'public','practicas',f),'utf8'))).length,0,f+' debe seguir vacío');
 if(fs.existsSync(Owner.FINISHED_DIR))for(const e of fs.readdirSync(Owner.FINISHED_DIR))assert.equal(fs.statSync(path.join(Owner.FINISHED_DIR,e)).mode&0o077,0,e+' debe ser sólo del propietario');
});
