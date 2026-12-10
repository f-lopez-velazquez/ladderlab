/* PALM BEAT: deterministic event protocol. Presentation never manufactures PLC outputs. */
(function (root) {
  'use strict';
  // Sibling modules are resolved when used, not when this file loads: the browser runs this script before the identity module,
  // and a load-time lookup left every edition without its own tempo curve, swing and song.
  const lazy = (key, file) => { let cached = null; return () => cached || (cached = (typeof module !== 'undefined' && module.exports ? require(file) : root[key]) || null); };
  const identityApi = lazy('PalmBeatIdentity', './palm-beat-identity'), songsApi = lazy('PalmBeatSongs', './palm-beat-songs');
  // Each version owns a rhythmic feel (swing, tempo curve) and a composed song. Classic's original random generator (songs: false) keeps no feel at all.
  const feelOf = config => { const Ident = identityApi(); if (!Ident || !config?.edition || (config.edition === 'classic' && config.songs === false)) return null; return Ident.resolve(config).feel; };
  const swingOf = (beat, swing) => { const Ident = identityApi(); return swing && Ident ? Ident.swingBeat(beat, swing) : beat; };
  const songIdentity = config => {
    const Ident = identityApi(), Songs = songsApi(); if (!Songs || !Ident || !config?.edition) return null;
    const identity = Ident.resolve(config); return Songs.songOf(identity) ? identity : null;
  };
  const INPUTS = ['%I0.0','%I0.1','%I0.2','%I0.3'];
  const PAIRS = [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
  const PAIR_INPUTS = PAIRS.map((_,i)=>`%I2.${i}`);
  const DETECTORS = ['%I0.4','%I0.5','%I0.6','%I0.7'];
  const PISTONS=['%Q0.0','%Q0.1','%Q0.2','%Q0.3'],LEDS=['%Q1.0','%Q1.1','%Q1.2','%Q1.3'],VIBRATORS=['%Q2.0','%Q2.1','%Q2.2','%Q2.3'];
  const COLOR_HITS=Array.from({length:4},(_,i)=>`%Q4.${i}`),COLOR_PERFECTS=Array.from({length:4},(_,i)=>`%Q4.${i+4}`);
  const COLOR_LOSSES=Array.from({length:4},(_,i)=>`%Q5.${i}`),NEAR_LOSE=Array.from({length:4},(_,i)=>`%Q5.${i+4}`),NEAR_PERCENT=[50,30,10,5];
  const COLOR_NAMES=['AMARILLO','ROJO','VERDE','BLANCO'];
  const RESULTS=['%Q3.0','%Q3.1','%Q3.2','%Q3.3',...COLOR_HITS,...COLOR_PERFECTS,...COLOR_LOSSES,...NEAR_LOSE];
  const RESULT_NAMES=['GANAR','PERDER','ACIERTO','ERROR',...COLOR_NAMES.map(n=>'GANAR_'+n),...COLOR_NAMES.map(n=>'PERFECT_'+n),...COLOR_NAMES.map(n=>'PERDER_'+n),...NEAR_PERCENT.map(n=>'CASI_PERDER_'+n)];
  const RESULT_HELP=[
    'Queda en 1 al alcanzar la meta elegida de PERFECTOS o puntos. En modo infinito no hay victoria final. Reiniciar o parar lo borra.',
    'Queda en 1 al agotar el presupuesto de penalización o la racha límite de errores en infinito. Finalizar manualmente no es derrota. Reiniciar lo borra.',
    'Pulso de 150 ms al clasificar correctamente. Úsalo como contacto para un TP, LED o vibrador.',
    'Pulso de 150 ms por pulsación incorrecta o caja no clasificada. Úsalo como contacto para tu señalización.',
    ...COLOR_NAMES.map(n=>`Pulso de 150 ms por cada acierto válido del color ${n}, BIEN o PERFECTO. En un objeto combinado se activan todos sus colores. Sólo lectura, sin GPIO.`),
    ...COLOR_NAMES.map(n=>`Pulso de 150 ms sólo cuando el color ${n} obtiene PERFECTO. BIEN y error no lo activan. Sólo lectura, sin GPIO.`),
    ...COLOR_NAMES.map(n=>`Pulso de 150 ms por un error relacionado con ${n}: color esperado sin clasificar o guante incorrecto/anticipado. Un objeto combinado fallado activa sus colores. No es victoria ni derrota final. Sólo lectura, sin GPIO.`),
    ...NEAR_PERCENT.map(n=>`Activo mientras quede como máximo ${n}% del presupuesto para perder. Alertas acumulativas: al 5% están activas las cuatro. En infinito usa la racha de errores consecutivos; un acierto la reinicia. Pausa conserva el estado; ganar, finalizar manualmente o reiniciar lo borra. Sólo lectura, sin GPIO.`)
  ];
  const IO = {combinedPiston:'%Q6.0',clap:'%I1.6',combinedDetector:'%I1.5',pistons:PISTONS,leds:LEDS,vibrators:VIBRATORS,colorHits:COLOR_HITS,colorPerfects:COLOR_PERFECTS,colorLosses:COLOR_LOSSES,nearLose:NEAR_LOSE,results:RESULTS,win:RESULTS[0],lose:RESULTS[1],hit:RESULTS[2],error:RESULTS[3], gloves: INPUTS, pairs:PAIR_INPUTS, pairRequest:'%I1.5', detectors: DETECTORS, window: '%I1.0', newNote: '%I1.1', active: '%I1.2', reset: '%I1.3', twoPlayers: '%I1.4' };
  const combinedSymbols=()=>({
    [IO.clap]:{nombre:'APLAUSO',pin:null,tipo:'DI',comentario:'Entrada virtual: OR de las parejas de aplauso; en modo cuatro pulsadores, dos guantes pulsados. Sin GPIO adicional para esta referencia.'},
    [IO.combinedDetector]:{nombre:'DETECTOR_COMBINADO',pin:null,tipo:'DI',comentario:'Sensor virtual: el barril combinado está en el detector. Los sensores de color quedan a 0 para ese objeto cuando se usa el pistón combinado.'},
    [IO.combinedPiston]:{nombre:'PISTON_COMBINADO',pin:null,tipo:'DO',comentario:'Bobina virtual del alumno. APLAUSO + DETECTOR_COMBINADO → PISTON_COMBINADO. No ocupa GPIO; para un actuador real crea otra salida física.'}
  });
  function ensureCombinedPiston(project){
    if(project?.recreation?.game!=='palmbeat'||!project.recreation.palmBeat?.combinedPiston)return false;
    const cfg=project.recreation.palmBeat,table=project.tablaMapeo;
    for(const a of [IO.clap,IO.combinedPiston])if(table[a]&&!cfg.combinedPistonPrepared)throw new Error(`${a} ya está ocupado por ${table[a].nombre}. Reasigna esa variable antes de habilitar el pistón combinado; se conserva tu proyecto.`);
    for(const a of Object.keys(combinedSymbols()))if(table[a]?.pin!=null)throw new Error(`${a} es virtual para el pistón combinado. Retira su GPIO antes de activar la opción; no se cambió tu cableado.`);
    const key=n=>String(n).trim().normalize('NFKC').toLocaleLowerCase('es'),names=new Set(Object.values(table).map(s=>key(s.nombre)));let changed=false;
    for(const [a,s]of Object.entries(combinedSymbols()))if(!table[a]){const base=s.nombre;let n=2;while(names.has(key(s.nombre)))s.nombre=base+'_'+n++;names.add(key(s.nombre));table[a]=s;changed=true;}
    cfg.combinedPistonPrepared=true;
    return ensurePinataHardware(project)||changed;
  }
  const resultSymbols=()=>Object.fromEntries(RESULTS.map((a,i)=>[a,{nombre:RESULT_NAMES[i],pin:null,tipo:'DO',comentario:RESULT_HELP[i]}]));
  const soloPinata=cfg=>cfg?.edition==='pinata'&&cfg.players!==2;
  const PINATA_COMBINED=PAIR_INPUTS[0], PINATA_KEY='3';
  const pinataCombinedDescription='Tercer pulsador de la piñata. Golpea este botón para una pieza bicolor.';
  const PINATA_HARDWARE={
    detector:{address:'%I3.0', pin:5, tipo:'DI', name:'DETECTOR_COMBINADO_EXTERNO', label:'Entrada Arduino · detector combinado', description:'Entrada del sensor real. Con contacto seco y modo A GND, el contacto cierra el pin a GND.'},
    piston:{address:'%Q6.1', pin:10, tipo:'DO', name:'PISTON_COMBINADO_EXTERNO', label:'Salida Arduino · pistón combinado', description:'Salida del Ladder al controlador del pistón físico. Puede dispararse con el botón Combinado y el sensor externo mediante un TP.'},
    detectorOutput:{address:'%Q6.2', pin:11, tipo:'DO', name:'DETECTOR_COMBINADO_SALIDA', label:'Salida Arduino · aviso de detección', description:'Salida del Ladder para transmitir la detección de la pieza bicolor en pantalla a un circuito externo.'},
  };
  const projectApi=lazy('LadderProject','./project');
  const pinataHardware=cfg=>Object.entries(PINATA_HARDWARE).map(([role,s])=>({...s,address:cfg?.pinataHardware?.[role]||null}));
  function ensurePinataHardware(project){
    const cfg=project.recreation.palmBeat;
    if(!soloPinata(cfg))return false;
    const table=project.tablaMapeo, schema=projectApi(), used=schema.referencedAddresses(project);
    const reserved=new Set(Object.values(IO).flat());
    const taken=new Set();
    const nameKey=name=>String(name).trim().normalize('NFKC').toLocaleLowerCase('es');
    const names=new Set(Object.values(table).map(s=>nameKey(s.nombre)));
    cfg.pinataHardware||={};
    let changed=false;
    for(const [role,s] of Object.entries(PINATA_HARDWARE)){
      const saved=cfg.pinataHardware[role];
      const available=a=>!reserved.has(a)&&!taken.has(a);
      if(available(saved)&&table[saved]?.tipo===s.tipo){taken.add(saved);continue;}
      const existing=Object.keys(table).find(a=>available(a)&&table[a].tipo===s.tipo&&nameKey(table[a].nombre)===nameKey(s.name));
      const free=a=>available(a)&&!table[a]&&!used.has(a);
      const prefix=s.address[1];
      const address=existing||(free(s.address)?s.address:Array.from({length:schema.MAX_IO_BITS},(_,i)=>schema.ioAddress(prefix,i)).find(free));
      if(!address){delete cfg.pinataHardware[role];continue;}
      if(!table[address]){
        let nombre=s.name, suffix=2;
        while(names.has(nameKey(nombre)))nombre=s.name+'_'+suffix++;
        table[address]={nombre,tipo:s.tipo,pin:null,comentario:s.description,...(s.tipo==='DI'?{wiring:'pullup-low'}:{})};
        names.add(nameKey(nombre));
      }
      taken.add(address);
      cfg.pinataHardware[role]=address;
      changed=true;
    }
    return changed;
  }
  const playerButtons=cfg=>soloPinata(cfg)?[...INPUTS.slice(0,2),PINATA_COMBINED]:INPUTS;
  const activePairs=cfg=>PAIRS.map((lanes,index)=>({lanes,index,address:PAIR_INPUTS[index]})).filter(p=>p.lanes.every(i=>i<(cfg?.players===2?4:2)));
  const pairSymbols=cfg=>Object.fromEntries(activePairs(cfg).map(({lanes,address})=>[address,{nombre:soloPinata(cfg)?'COMBINADO':'APLAUSO_'+lanes.map(i=>COLOR_NAMES[i]).join('_'),pin:null,tipo:'DI',wiring:'pullup-low',comentario:soloPinata(cfg)?pinataCombinedDescription:'Control de aplauso independiente. Tecla/botón de pareja en pantalla o una entrada Arduino adicional; no identifica el gesto con los pulsadores de mesa.'}]));
  function ensurePairControls(project){
    if(project?.recreation?.game!=='palmbeat'||project.recreation.palmBeat?.pairControl!=='dedicated')return false;
    const nameKey=n=>String(n).trim().normalize('NFKC').toLocaleLowerCase('es'),names=new Set(Object.values(project.tablaMapeo).map(s=>nameKey(s.nombre)));
    let changed=false;for(const [a,s]of Object.entries(pairSymbols(project.recreation.palmBeat)))if(!project.tablaMapeo[a]){
      const base=s.nombre;let n=2;while(names.has(nameKey(s.nombre)))s.nombre=base+'_'+n++;
      names.add(nameKey(s.nombre));project.tablaMapeo[a]=s;changed=true;
    }return changed;
  }
  const coilsOf=project=>(project?.rungs||[]).flatMap(r=>[...(r.elementos||[]),...(r.ramaParalela||[])]).filter(e=>e.tipo?.startsWith('bobina'));
  const programmedOutputs=project=>new Set(coilsOf(project).map(e=>e.direccion));
  function feedbackCoilConflicts(project){
    const outputs=new Map([...LEDS,...VIBRATORS].map(address=>[address,[]]));
    for(const coil of coilsOf(project))outputs.get(coil.direccion)?.push(coil.tipo);
    return [...outputs].filter(([,types])=>types.length>1&&types.includes('bobina')).map(([address])=>address);
  }
  // Add visible counterparts of existing addresses without changing the learner's circuit or GPIO.
  function ensurePlant(project,create){
    if(project?.recreation?.game!=='palmbeat')return false;
    const cfg=project.recreation.palmBeat,colors=cfg?.colors||COLORS, pinata=soloPinata(cfg);
    const names=pinata?COLOR_NAMES.slice(0,2):COLOR_NAMES;let changed=false;
    const add=(type,address,label,x,y,width,height,tint)=>{
      if(project.plant.some(o=>o.address===address))return;
      project.plant.push(create(type,{address,label:project.tablaMapeo[address]?.nombre||label,x,y,width,height,color:tint,detectColor:tint}));changed=true;
    };
    names.forEach((name,i)=>{
      const x=100+i*260,c=colors[i];
      add('button_no',INPUTS[i],'PULSADOR_'+name,x,170,210,100,c);
      add('color_sensor',DETECTORS[i],'DETECTOR_'+name,x,730,110,100,c);
      // Old prepared plants used a lamp as the piston; keep its position and address.
      const old=project.plant.find(o=>o.type==='lamp'&&o.address===PISTONS[i]&&/^PISTON_/.test(o.label));
      if(old){project.plant[project.plant.indexOf(old)]={...old,type:'cylinder'};changed=true;}
      add('cylinder',PISTONS[i],'PISTON_'+name,x,400,210,100,c);
      add('lamp',LEDS[i],'LED_GUANTE_'+name,x+150,760,80,65,c);
      add('vibration_motor',VIBRATORS[i],'VIBRADOR_'+name,x+20,555,130,95,c);
    });
    RESULTS.forEach((a,i)=>add('lamp',a,RESULT_NAMES[i],120+(i%4)*260,930+Math.floor(i/4)*135,150,90,NEAR_LOSE.includes(a)?['#ffcf70','#ff9c52','#ff586c','#f54c70'][NEAR_LOSE.indexOf(a)]:i<4?['#49dda5','#ff586c','#72e7f4','#ffb95c'][i]:colors[(i-4)%4]));
    if(project.recreation.palmBeat?.pairControl==='dedicated'){
      ensurePairControls(project);
      activePairs(cfg).forEach(({address,lanes},i)=>add('button_no',address,project.tablaMapeo[address].nombre,pinata?620:100+(i%3)*350,pinata?170:1800+Math.floor(i/3)*140,pinata?210:290,100,pinata?cfg.detectorColor:colors[lanes[0]]));
    }
    if(cfg?.combinedPiston){
      ensureCombinedPiston(project);cfg.combinedPistonPlant||=[];
      for(const [type,a,x]of [['color_sensor',IO.combinedDetector,100],['cylinder',IO.combinedPiston,450]]){
        if(!project.plant.some(o=>o.address===a)){add(type,a,project.tablaMapeo[a].nombre,x,2160,240,110,'#9bd4f5');cfg.combinedPistonPlant.push(a);}
      }
    }
    for(const a of cfg?.combinedPistonPlant||[])for(const o of project.plant.filter(o=>o.address===a))if(!!o.hidden!==!cfg.combinedPiston){o.hidden=!cfg.combinedPiston;changed=true;}
    if(pinata&&cfg.combinedPiston)pinataHardware(cfg).forEach(({address,name},i)=>{
      if(address&&project.tablaMapeo[address])add(['color_sensor','cylinder','lamp'][i],address,name,100+i*350,2350,240,100,'#b6a1ff');
    });
    if(changed){project.workspace||={};project.workspace.plantHeight=Math.max(project.workspace.plantHeight||720,...project.plant.map(o=>o.y+o.height+40));}
    return changed;
  }
  const CHART_VERSION = 'palm-sorter-v4';
  const EDITIONS = ['classic', 'spiderman', 'mario', 'pinata', 'santa', 'martial', 'plush', 'drums', 'mole'];
  const COLORS = ['#ffd45c','#ff586c','#49dda5','#e5edff'];
  const BONGO_SECTIONS = {intro:'Entrada de bongó',verse:'Bongós y bombo',pre:'Redoble',chorus:'La banda completa',bridge:'Solo de bongó'};
  const finite = (value, fallback, low, high) => Number.isFinite(Number(value)) ? Math.max(low, Math.min(high, Number(value))) : fallback;
  const text = (value, fallback, max = 100) => typeof value === 'string' ? value.slice(0, max) : fallback;
  const pick = (value, choices, fallback) => choices.includes(value) ? value : fallback;
  const color = (value, fallback) => /^#[\da-f]{6}$/i.test(value || '') ? value : fallback;
  const asset = value => typeof value === 'string' && /^[\w.-]{0,100}$/.test(value) ? value : '';
  const DEFAULT_LEVELS = [
    { id:'color', name:'01 · Reconocer un color', bpm:60, duration:30, density:.5, windowMs:350, syncMs:150, speed:.6, lives:5, perfectTarget:10, minScore:100, minAccuracy:65, difficulty:'beginner' },
    { id:'chord', name:'02 · Mesa doble y aplausos', bpm:108, duration:36, density:1, windowMs:180, syncMs:90, speed:1.3, lives:5, perfectTarget:20, minScore:300, minAccuracy:70, difficulty:'intermediate' },
    { id:'sequence', name:'03 · Controlar la partida', bpm:138, duration:40, density:2, windowMs:110, syncMs:65, speed:1.7, lives:5, perfectTarget:30, minScore:500, minAccuracy:75, difficulty:'advanced' },
  ];
  let runSequence=0;
  function seedValue(value) {
    if(typeof value==='number'&&Number.isFinite(value))return value>>>0;
    if(typeof value==='string'){let hash=2166136261;for(const c of value)hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;}
    return null;
  }
  function newSeed() {
    const values=new Uint32Array(1);
    if(root.crypto?.getRandomValues){root.crypto.getRandomValues(values);return values[0];}
    return (Date.now()^Math.floor(Math.random()*4294967296)^++runSequence)>>>0;
  }
  // A tiny local PRNG makes replays reproducible; it never controls any PLC output.
  function randomFor(seed) {let value=seed>>>0;return ()=>{value=(value+0x6D2B79F5)|0;let n=Math.imul(value^(value>>>15),1|value);n^=n+Math.imul(n^(n>>>7),61|n);return ((n^(n>>>14))>>>0)/4294967296;};}
  function gesture(raw) {
    const lanes=[...new Set((raw.lanes||[]).filter(i=>Number.isInteger(i)&&i>=0&&i<4))].sort();
    if(!lanes.length)return null;
    if(raw.gesture!=='pair')return {lanes,gesture:'clap'};
    const index=PAIRS.findIndex(pair=>pair.length===lanes.length&&pair.every((lane,i)=>lane===lanes[i]));
    if(index<0 || raw.pairIndex!=null&&raw.pairIndex!==index)return null;
    return {lanes,gesture:'pair',pairIndex:index};
  }
  function normalizeLevel(raw, index, fallbackLives) {
    const d = DEFAULT_LEVELS[Math.min(index,2)], v = raw && typeof raw === 'object' ? raw : {};
    const defaultLives = Number.isFinite(Number(fallbackLives)) ? Math.round(finite(fallbackLives, d.lives, 1, 999)) : d.lives;
    const level = {
      id: text(v.id,d.id,50), name:text(v.name,d.name,100), bpm:finite(v.bpm,d.bpm,40,240),
      duration:finite(v.duration,d.duration,4,600), density:finite(v.density,d.density,.25,4),
      windowMs:finite(v.windowMs,d.windowMs,40,500), syncMs:finite(v.syncMs,d.syncMs,20,300),
      speed:finite(v.speed,d.speed,.3,4), lives:Math.round(finite(v.lives,defaultLives,1,999)),
      perfectTarget:Math.round(finite(v.perfectTarget,d.perfectTarget,1,999)),
      scoreTarget:Math.round(finite(v.scoreTarget,1000*(index+1),1,10000000)),
      lossPoints:Math.round(finite(v.lossPoints,Math.round(finite(v.lives,defaultLives,1,999))*100,1,10000000)),
      errorPoints:Math.round(finite(v.errorPoints,100,1,10000000)),
      minScore:Math.round(finite(v.minScore,d.minScore,0,10000000)), minAccuracy:finite(v.minAccuracy,d.minAccuracy,0,100),
      difficulty:pick(v.difficulty,['beginner','intermediate','advanced'],d.difficulty),
      musicId:asset(v.musicId), musicName:text(v.musicName,'Pulso original',100), offsetMs:finite(v.offsetMs,0,-10000,60000),
      theme:pick(v.theme,['midnight','ocean','ember'], 'midnight'), beatsPerBar:Math.round(finite(v.beatsPerBar,4,2,12)),
    };
    if (Array.isArray(v.notes)) level.notes = v.notes.slice(0,2000).filter(n => n && Number.isFinite(Number(n.beat)) && Array.isArray(n.lanes)).map(n=>{const g=gesture(n);return g?{beat:finite(n.beat,0,0,2400),...g}:null;}).filter(Boolean);
    return level;
  }
  const playerKey=name=>String(name??'').normalize('NFKD').replace(/\p{M}/gu,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-MX');
  function playerNameError(names,players=1){
    const keys=Array.from({length:players},(_,i)=>playerKey(names?.[i]));
    if(keys.some(k=>!k))return 'Escribe el nombre de cada jugador.';
    return new Set(keys).size<keys.length?'Cada jugador debe tener un nombre distinto.':'';
  }
  function normalizeSettings(raw = {}) {
    const v = raw && typeof raw === 'object' ? raw : {};
    const pinata=soloPinata(v);
    const keys = Array.from({length:4},(_,i)=>text(v.keys?.[i],['a','s','k','l'][i],1).toLowerCase());
    if (new Set(keys).size !== 4 || keys.some(k=>!/[a-z0-9]/.test(k)) || (pinata&&keys.includes(PINATA_KEY))) keys.splice(0,4,'a','s','k','l');
    const laneNames = Array.from({length:4},(_,i)=>text(v.laneNames?.[i],['Amarillo','Rojo','Verde','Blanco'][i],40));
    if(v.edition==='drums'){
      if(!v.laneNames?.[0]||laneNames[0]==='Caja')laneNames[0]='Bongó grave';
      if(!v.laneNames?.[1]||laneNames[1]==='Tom')laneNames[1]='Bongó agudo';
    }
    const sharedLives = Number.isFinite(Number(v.lives)) ? Math.round(finite(v.lives, 5, 1, 999)) : undefined;
    const levels = (Array.isArray(v.levels)&&v.levels.length?v.levels:DEFAULT_LEVELS).slice(0,20).map((l,i)=>normalizeLevel(l,i,sharedLives));
    return {
      songs:v.songs!==false,goalMode:pick(v.goalMode,['perfect','score','infinite'],'perfect'),finishOnGoal:v.finishOnGoal===true||(v.finishOnGoal==null&&['perfect','score'].includes(v.goalMode)),playersLocked:pinata||v.playersLocked===true,
      combinedPiston:v.combinedPiston===true,combinedPistonPrepared:v.combinedPistonPrepared===true,combinedPistonPlant:[...new Set((Array.isArray(v.combinedPistonPlant)?v.combinedPistonPlant:[]).filter(a=>[IO.combinedPiston,IO.combinedDetector].includes(a)))],
      ...(pinata&&v.pinataHardware?{pinataHardware:Object.fromEntries(Object.entries(PINATA_HARDWARE).flatMap(([role,s])=>{
        const a=v.pinataHardware[role];
        return typeof a==='string'&&a[1]===s.address[1]&&/^%[IQ](?:[0-9]|1[0-5])\.[0-7]$/.test(a)?[[role,a]]:[];
      }))}:{}),
      endless:v.goalMode==='infinite'||v.endless!==false, pairControl:pinata?'dedicated':pick(v.pairControl,['buttons','dedicated'],'buttons'),controlVersion:CHART_VERSION, chartVersion:CHART_VERSION, players:v.players===2?2:1, inputMode:pick(v.inputMode,['keyboard','touch','usb','mixed'],'keyboard'), title:text(v.title,'PALM BEAT',60), subtitle:text(v.subtitle,'Industrial Rhythm Challenge',100),
      welcome:text(v.welcome,'Clasifica al ritmo. Un circuito por color.',220),
      instructions:text(v.instructions,'Pulsa el color del objeto al pasar por el escáner. Mesa: una pieza por mano en bandas distintas; si llegan juntas, pulsa a la vez. Aplauso: una pieza con los dos colores de los guantes que chocan. Programa pulsador + detector → pistón; inicio, reset y LEDs los gestiona el juego.',1000),
      style:pick(v.style,['conveyor','neon'],'conveyor'), theme:pick(v.theme,['midnight','ocean','ember'],'midnight'), edition:pick(v.edition,EDITIONS,'classic'),
      colors:Array.from({length:4},(_,i)=>color(v.colors?.[i],COLORS[i])), keys,
      hands:Array.from({length:4},(_,i)=>text(v.hands?.[i],['A · izquierda','A · derecha','B · izquierda','B · derecha'][i],50)),
      laneNames,
      laneColors:Array.from({length:4},(_,i)=>color(v.laneColors?.[i],color(v.colors?.[i],COLORS[i]))),
      boxColors:Array.from({length:4},(_,i)=>color(v.boxColors?.[i],color(v.colors?.[i],COLORS[i]))),
      detectorColor:color(v.detectorColor,'#72e7f4'), hitColor:color(v.hitColor||v.successColor,'#49dda5'), successColor:color(v.successColor||v.hitColor,'#49dda5'), errorColor:color(v.errorColor,'#ff586c'),
      impactColors:Array.from({length:4},(_,i)=>color(v.impactColors?.[i],color(v.colors?.[i],COLORS[i]))),
      effects:v.effects!==false, motion:v.motion!==false, entrance:v.entrance!==false, animatedBackground:v.animatedBackground!==false, entranceMotion:v.entranceMotion!==false,
      font:pick(v.font,['manrope','mono','system'],'manrope'), buttonStyle:pick(v.buttonStyle,['solid','outline','round'],'solid'),
      logoId:asset(v.logoId), backgroundId:asset(v.backgroundId),
      musicVolume:finite(v.musicVolume,.45,0,1), sfxVolume:finite(v.sfxVolume,.6,0,1), voiceVolume:finite(v.voiceVolume,.6,0,1),
      muted:v.muted===true, latencyMs:finite(v.latencyMs,0,-250,250), debounceMs:finite(v.debounceMs,18,0,80),
      beatsPerBar:Math.round(finite(v.beatsPerBar,4,2,12)),
      scoring:{perfect:Math.round(finite(v.scoring?.perfect,100,1,10000)),good:Math.round(finite(v.scoring?.good,70,1,10000)),comboStep:Math.round(finite(v.scoring?.comboStep,10,1,100))},
      levels,
      playerNames:Array.from({length:2},(_,i)=>text(v.playerNames?.[i],`Jugador ${i+1}`,60)), team:text(v.team,'',80), group:text(v.group,'',50),
      effectIds: Object.fromEntries(Object.entries(v.effectIds && typeof v.effectIds==='object'?v.effectIds:{}).filter(([k])=>/^[\w-]{1,40}$/.test(k)).slice(0,30).map(([k,id])=>[k,asset(id)])),
    };
  }
  function chart(config, level,seed=0) {
    const random=randomFor(seedValue(seed)??0),swing=feelOf(config)?.swing||0;
    const count=config.players*2, beat=60000/level.bpm, end=level.duration*1000;
    const validPairs=PAIRS.filter(p=>p.every(i=>i<count));
    let rows;
    if (level.notes) rows=level.notes.filter(n=>n.gesture!=='pair'||n.lanes.every(i=>i<count)).map(n=>({at:(2+swingOf(n.beat,swing))*beat,...gesture({...n,lanes:n.lanes.filter(i=>i<count)})}));
    else {
      rows=[];
      const span=Math.max(beat,end-3*beat);
      // Strategic musical rhythm structure: phrases have clear notes and musical rests (silencios)
      // so barrels are never crowded or jammed on top of each other.
      const phraseSlots = level.difficulty==='beginner' ? [0, 2] : level.difficulty==='intermediate' ? [0, 1.5, 3] : [0, 1, 2.5];
      for(let barIdx = 0; 2*beat + barIdx*4*beat < end-beat; barIdx++) {
        for(const slot of phraseSlots) {
          const noteTime = 2*beat + swingOf(barIdx*4 + slot, swing)*beat;
          if(noteTime >= end-beat) break;
          const n = rows.length;
          const progress=Math.max(0,Math.min(1,(noteTime-2*beat)/span));
          const lane=(n<count?n:Math.floor(random()*count))%count;
          let g=gesture({lanes:[lane]});
          if((level.difficulty!=='beginner'||progress>=.34) && progress>=.26 && n%3===2) {
            g=gesture({lanes:[lane,(lane+1)%count]});
          }
          if((level.difficulty!=='beginner'||progress>=.62) && progress>=.52 && validPairs.length && n%4===3) {
            g=gesture({gesture:'pair',lanes:validPairs[Math.floor(n/4)%validPairs.length]});
          }
          if(level.difficulty==='advanced' && count===4 && progress>=.75 && n%8===7) {
            g=gesture({lanes:[0,1,2,3]});
          }
          rows.push({at:noteTime,...g});
        }
      }
    }
    rows=rows.filter(n=>n.lanes?.length && n.at<=end-level.windowMs).sort((a,b)=>a.at-b.at);
    const merged=[];
    for(const n of rows) {
      const previous=merged.at(-1);
      if(previous && Math.abs(previous.at-n.at)<1){if(previous.gesture==='clap'&&n.gesture==='clap')previous.lanes=[...new Set([...previous.lanes,...n.lanes])].sort();}
      else merged.push(n);
    }
    // A single detector transaction is active at a time; charts cannot create ambiguous overlapping windows.
    return merged.map((n,i,a)=>({...n,...(soloPinata(config)&&n.lanes.length===2?gesture({lanes:n.lanes,gesture:'pair'}):{}),id:`note-${i+1}`,status:'pending',windowMs:Math.min(level.windowMs,i?((n.at-a[i-1].at)*.45):level.windowMs,i<a.length-1?((a[i+1].at-n.at)*.45):level.windowMs),fresh:{},armed:false,opened:false}));
  }
  class Game {
    constructor(config,levelIndex=0) {
      this._fixedSeed=seedValue(config?.runSeed??config?.seed);this.seed=this._fixedSeed??newSeed();this.patternVersion=CHART_VERSION;
      this.config=normalizeSettings(config); this.levelIndex=Math.max(0,Math.min(this.config.levels.length-1,Math.floor(levelIndex)||0));
      this.level=this.config.levels[this.levelIndex];this.beatMs=60000/this.level.bpm;this.state='idle';this.events=[];this._pending=[];this._wall=0;
      this._initialize();
    }
    _initialize() {
      this.notes=this.config.endless?[]:chart(this.config,this.level,this.seed);this._phases=[];this._nextPhase=0;this._nextPhaseAt=2*this.beatMs;this._serial=0;this._cell=0;this.rhythm=null;this._generatedUntil=0;this.jammedBoxes=[];if(this.config.endless)this._ensureEndless(0);
      this.stats={score:0,combo:0,maxCombo:0,hits:0,misses:0,errorStreak:0,penaltyPoints:0,lives:this.level.lives,maxLives:this.level.lives,jammed:0,precision:0,perfect:0,good:0,elapsedMs:0,stage:1,sorted:Array(6).fill(0)};
      this.lastError='';this.responseMs=null;this._colorPulses={};this._goalAnnounced=false;this.gloves=Array(4).fill(false);this.pairs=Array(6).fill(false);this._raw=Array(10).fill(false);this._rawAt=Array(10).fill(-Infinity);this._rose=Array(10).fill(-Infinity);
      this._endedAt=null;this._finishedWall=null;this._hitOnAt=-Infinity;this._errorOnAt=-Infinity;this._hitUntil=-Infinity;this._errorUntil=-Infinity;this._endReason=null;this._lastOutputs=Array(4).fill(false);this._current=null;this._releaseGate=false;this._lastCountdown=null;this._clearSignals();this._syncLoss();
    }
    _makePhase(stage,startMs,discardBefore=-Infinity) {
      const level=this.level,count=this.config.players*2,bar=level.beatsPerBar,motifBeats=bar*2;
      const tierBoost=level.difficulty==='advanced'?4:level.difficulty==='intermediate'?2:0;
      const tier=stage+tierBoost,minutes=Math.max(0,startMs)/60000;
      // Ascending order: Stage 1 teaches single palms at base BPM; each next stage rises cleanly in tempo and mechanics.
      const feel=feelOf(this.config),bpm=Math.min(feel?.bpmMax||220,level.bpm+(stage===0?0:stage*(feel?.bpmStep||7)));
      const beatMs=60000/bpm;
      const windowMs=Math.max(90,level.windowMs-Math.min(180,stage*12+minutes*16));
      const syncMs=Math.max(45,level.syncMs-Math.min(75,stage*4+minutes*6));
      const speed=Math.min(3.5,level.speed+stage*.11+minutes*.08);
      const canTwo=tier>=1,canPair=tier>=2,canThree=tier>=4&&count===4,canFour=tier>=5&&count===4;
      const maxPalms=canFour?count:canThree?3:canTwo?2:1;
      const surpriseEnabled=tier>=3,totalBeats=motifBeats*(surpriseEnabled?4:2);
      const baseStep=tier===0?2:tier<3?2:1;
      const random=randomFor((this.seed^Math.imul(stage+1,0x9E3779B1))>>>0),motif=[];
      const laneOrder=Array.from({length:count},(_,i)=>i);
      for(let i=laneOrder.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[laneOrder[i],laneOrder[j]]=[laneOrder[j],laneOrder[i]];}
      const phrase=Array.from({length:Math.max(4,Math.ceil(motifBeats/baseStep))},(_,i)=>i<laneOrder.length?laneOrder[i]:laneOrder[Math.floor(random()*laneOrder.length)]);
      const availablePairs=PAIRS.map((p,i)=>({lanes:p,pairIndex:i})).filter(p=>p.lanes.every(i=>i<count));
      const pairRotation=(stage+Math.floor(random()*Math.max(1,availablePairs.length)))%Math.max(1,availablePairs.length),variation=Math.floor(random()*3);
      let skipNextBeat=false;
      for(let beat=0,n=0;beat<motifBeats-.01;beat+=baseStep,n++){
        if(skipNextBeat){skipNextBeat=false;continue;}
        const lane=phrase[n%phrase.length];let g=gesture({lanes:[lane]});
        const slot=Math.round(beat),onBeat=Math.abs(beat-slot)<.01;
        // Ascending call-and-response: dual table palms ("1 rojo y 1 amarillo a la vez") vs combined color claps ("aplaudir").
        if(canTwo&&onBeat&&(slot===motifBeats-2||(!canPair&&slot===3)||slot===motifBeats-4)){
          const partner=count===2?1-lane:(lane+1+(slot%2))%count;
          g=gesture({lanes:[lane,partner]});
        }
        if(canPair&&availablePairs.length&&onBeat&&(slot===motifBeats-2||(tier>=3&&slot===Math.floor(motifBeats/2)))){
          const pIdx=(pairRotation+Math.floor(slot/3))%availablePairs.length;
          g={...availablePairs[pIdx],gesture:'pair'};
        }
        if(canThree&&onBeat&&slot===motifBeats-2){
          const omit=(stage+variation)%4;
          g=gesture({lanes:[0,1,2,3].filter(i=>i!==omit)});
        }
        if(canFour&&onBeat&&slot===motifBeats-2&&stage%2===1){
          g=gesture({lanes:[0,1,2,3]});
        }
        motif.push({beat,...g});

        // Advanced tier musical variations (corchea tap-tap):
        // When a double tap occurs, the following beat MUST be a silent rest so it never cramps or bunches!
        if(tier>=4&&beatMs>=480&&onBeat&&slot===2&&variation===1&&baseStep===1){
          const altLane=(lane+1)%count;
          motif.push({beat:beat+0.5,...gesture({lanes:[altLane]})});
          skipNextBeat=true; // Generous rest after the double tap!
        } else if(canPair&&availablePairs.length&&tier>=4&&beatMs>=480&&onBeat&&slot===motifBeats-3&&variation===0&&baseStep===1){
          const pIdx2=(pairRotation+1)%availablePairs.length;
          motif.push({beat:beat+0.5,...availablePairs[pIdx2],gesture:'pair'});
          skipNextBeat=true;
        }
      }
      // Authored motifs keep their colors, gesture and beat positions across seeds.
      const custom=(level.notes||[]).filter(n=>n.beat<motifBeats).filter(n=>n.gesture!=='pair'||n.lanes.every(i=>i<count)).map(n=>({beat:n.beat,...gesture({...n,lanes:n.lanes.filter(i=>i<count)})})).filter(n=>n.lanes?.length);
      const source=custom.length?custom:motif,rows=[],repetitions=totalBeats/motifBeats,swing=feel?.swing||0;
      // A composed song replaces the random motif: every repetition is selected from that cell's riff by tier (bar must be 4/4).
      const identity=!custom.length&&bar===4?songIdentity(this.config):null,cell0=this._cell;
      const Songs=songsApi(),songReps=identity?Songs.motif({identity,stage,tier,cell0,reps:repetitions,count,beatMs,pairs:availablePairs.map(p=>p.lanes)})?.reps:null;
      // Anticipations: some on-beat notes land a sixteenth early (identically in every repetition) when the gap stays readable.
      const anticipate=feel&&feel.sync>0&&tier>=1&&!custom.length&&!songReps?(()=>{const roll=randomFor((this.seed^Math.imul(stage+11,0x85EBCA6B))>>>0),chance=feel.sync*Math.min(1,tier/3);return source.map((nt,i)=>{const r=roll();return i>0&&r<chance&&Number.isInteger(nt.beat)&&(nt.beat-source[i-1].beat-0.25)*beatMs>=360;});})():null;
      for(let repetition=0;repetition<repetitions;repetition++)for(let n=0,list=songReps?songReps[repetition]:source;n<list.length;n++){
        let note=list[n];const surprise=!custom.length&&!songReps&&surpriseEnabled&&repetition===3;
        if(surprise&&canPair&&availablePairs.length&&n===0){
          note={...note,...availablePairs[(stage+repetition)%availablePairs.length],gesture:'pair'};
        }
        if(surprise&&canThree&&Math.floor(note.beat)===motifBeats-1)note={...note,...gesture({lanes:[0,1,2]})};
        if(surprise&&canFour&&Math.floor(note.beat)===motifBeats-2)note={...note,...gesture({lanes:[0,1,2,3]})};
        if(surprise&&n%5===4&&note.lanes.length<3&&note.gesture!=='pair')continue;
        const at=startMs+swingOf(repetition*motifBeats+note.beat-(anticipate&&anticipate[n]?0.25:0),swing)*beatMs;
        const lanes=surprise&&note.gesture!=='pair'?note.lanes.map(i=>(count-1-i+stage)%count).sort():[...note.lanes];
        const nextPair=note.gesture==='pair'&&surprise&&availablePairs.length?availablePairs[(note.pairIndex+stage+1)%availablePairs.length]:null;
        const built=nextPair?{...nextPair,gesture:'pair'}:gesture({...note,lanes,gesture:soloPinata(this.config)&&lanes.length===2?'pair':note.gesture,pairIndex:note.gesture==='pair'?note.pairIndex:undefined});
        const label=surprise?'Giro sincopado':tier===0?'01 · Palmas individuales':tier===1?'02 · Dos palmas en mesa':tier===2?'03 · Color combinado (aplaudir)':'Motivo en ascenso';
        rows.push({at,...built,stage:stage+1,bpm,beat:repetition*motifBeats+note.beat,pattern:label,syncMs,...(songReps&&note.p?{p:note.p}:{})});
      }
      rows.sort((a,b)=>a.at-b.at);
      // Strategic minimum separation of at least 340 ms to guarantee zero clumping and plenty of visual breathing room:
      let previous=this.notes.at(-1)?.at??-Infinity;const accepted=[];
      for(const row of rows){if(row.at<discardBefore||row.at-previous<340)continue;previous=row.at;accepted.push(row);}
      for(let i=0;i<accepted.length;i++){
        const row=accepted[i],prior=this.notes.at(-1),gap=prior?row.at-prior.at:Infinity,nextGap=accepted[i+1]?accepted[i+1].at-row.at:Infinity;
        if(prior)prior.windowMs=Math.min(prior.windowMs,gap*.45);
        this.notes.push({...row,id:`note-${++this._serial}`,status:'pending',windowMs:Math.min(windowMs,gap*.45,nextGap*.45),fresh:{},armed:false,opened:false});
      }
      const earlyCombined=identity?.id==='drums'||count===2&&identity?.id==='pinata';
      const nextGoal=identity?.id==='drums'?(tier===0&&count===2?'Siguiente: bombo combinado':'Siguiente: nuevas combinaciones rítmicas'):!canTwo?(earlyCombined?'Siguiente: pieza combinada':'Siguiente: 2 cajas a la par (mesa)'):!canPair&&!earlyCombined?'Siguiente: color combinado (aplaudir)':!canThree&&count===4?'Siguiente: tríada cooperativa':!canFour&&count===4?'Siguiente: 4 palmas simultáneas':'Cadencia ascendente activa';
      const phase={stage:stage+1,bpm,beatMs,beatsPerBar:bar,stageStartMs:startMs,phaseStartMs:startMs,nextStageAt:startMs+totalBeats*beatMs,totalBeats,motifBeats,windowMs,syncMs,speed,surpriseEnabled,maxPalms,pairsEnabled:canPair||accepted.some(row=>row.gesture==='pair'),learning:tier===0,nextGoal};
      // The song position travels with the phase so audio, chart and visuals read the same cell (Classic phases stay as they were).
      if(songReps){phase.tier=tier;phase.count=count;phase.cell0=cell0;phase.song=identity.id;phase.section=Songs.cellAt(Songs.songOf(identity),cell0).cell.m;this._cell+=Songs.cellsPerStage(totalBeats,bar);}
      this._phases.push(phase);return phase;
    }
    _ensureEndless(time) {
      if(!this.config.endless)return;
      while(this._nextPhaseAt<time+6000){const phase=this._makePhase(this._nextPhase++,this._nextPhaseAt,time-3500);this._nextPhaseAt=phase.nextStageAt;}
      this._phases=this._phases.filter(p=>p.nextStageAt>time-3500);
      this.notes=this.notes.filter(n=>n.at>time-3500 || n.status==='pending');
      const phase=this._phases.find(p=>time<p.nextStageAt)||this._phases.at(-1);
      if(!phase)return;
      const elapsedBeats=Math.max(0,(time-phase.stageStartMs)/phase.beatMs),surprise=phase.surpriseEnabled&&elapsedBeats>=phase.motifBeats*3;
      const oldStage=this.rhythm?.stage,oldPhase=this.rhythm?.phase;
      const basePattern=phase.song==='drums'?BONGO_SECTIONS[phase.section]:phase.learning?'01 · Pulsaciones individuales':phase.stage===2?(phase.song==='pinata'?'02 · Pieza combinada':'02 · Dos palmas en mesa'):phase.stage===3?(phase.song==='pinata'?'03 · Más ritmo':'03 · Color combinado (aplaudir)'):'Motivo en ascenso';
      this.rhythm={...phase,elapsedBeats,phase:surprise?'surprise':'repeat',pattern:surprise?'Giro sincopado':basePattern,phaseStartMs:phase.stageStartMs+(surprise?phase.motifBeats*3*phase.beatMs:0)};
      if(oldStage!==this.rhythm.stage&&this.state==='playing')this._emit('stage',{...this.rhythm,message:`NIVEL ${this.rhythm.stage} · ${this.rhythm.bpm} BPM`});
      else if(oldPhase!==this.rhythm.phase&&this.state==='playing')this._emit('pattern',{phase:this.rhythm.phase,pattern:this.rhythm.pattern,message:surprise?'¡GIRO SINCOPADO!':'NUEVO PATRÓN'});
    }
    _clearSignals() {this.signals=Object.fromEntries([...INPUTS,...PAIR_INPUTS,...DETECTORS,IO.pairRequest,IO.window,IO.newNote,IO.active,IO.reset,IO.twoPlayers,...(this.config.combinedPiston||this.config.combinedPistonPrepared?[IO.clap]:[])].map(a=>[a,false]));}
    _emit(type,extra={}) {if(type==='hit'){this._hitOnAt=this._wall+(this._wall<this._hitUntil?40:0);this._hitUntil=this._hitOnAt+150;
      for(const lane of extra.lanes||[])for(const address of [COLOR_HITS[lane],...(extra.grade==='perfect'?[COLOR_PERFECTS[lane]]:[])]){const old=this._colorPulses[address],on=this._wall+(old&&this._wall<old[1]?40:0);this._colorPulses[address]=[on,on+150];}
    }if(type==='miss'){this._errorOnAt=this._wall+(this._wall<this._errorUntil?40:0);this._errorUntil=this._errorOnAt+150;
      for(const lane of extra.lanes||[]){const address=COLOR_LOSSES[lane],old=this._colorPulses[address],on=this._wall+(old&&this._wall<old[1]?40:0);this._colorPulses[address]=[on,on+150];}
    }const e={type,at:this._t??0,...extra};this.events.push(e);if(this.events.length>128)this.events.shift();this._pending.push(e);return e;}
    start(now=0) {
      this.seed=this._fixedSeed??newSeed();this.events=[];this._pending=[];this.state='idle';this._initialize();this._wall=Number(now)||0;this._origin=this._wall+3*this.beatMs;this._pausedAt=null;this._t=-3*this.beatMs;this.state='countdown';this._emit('start');return this;
    }
    time(now) {const wall=Number.isFinite(Number(now))?Math.max(this._wall,Number(now)):this._wall;return this._origin===undefined?0:(this.state==='paused'?this._pausedAt:this._endedAt??wall)-this._origin;}
    ladderTime(now) {return Math.max(0,this.time(now)+3*this.beatMs+(this._finishedWall!=null?Math.max(0,now-this._finishedWall):0));}
    goalReached(){return this.config.goalMode==='infinite'?false:this.config.goalMode==='score'?this.stats.score>=this.level.scoreTarget:this.stats.perfect>=this.level.perfectTarget;}
    lossProgress(){
      const mode=this.config.goalMode==='infinite'?'streak':this.config.goalMode==='score'?'points':'perfects',limit=mode==='points'?this.level.lossPoints:this.level.lives;
      const used=Math.min(limit,mode==='points'?this.stats.penaltyPoints:mode==='streak'?this.stats.errorStreak:this.stats.misses),remaining=Math.max(0,limit-used);
      return {mode,limit,used,remaining,percent:100*remaining/limit,unit:mode==='points'?'puntos':mode==='streak'?'errores consecutivos':'fallos',perError:mode==='points'?this.level.errorPoints:1};
    }
    _syncLoss(){const p=this.lossProgress();this.stats.lives=p.remaining;this.stats.maxLives=p.limit;this.stats.jammed=p.mode==='streak'?this.stats.errorStreak:this.stats.misses;}
    resultSignals(now=this._wall) {
      const enabled=!['paused','idle'].includes(this.state),loss=this.lossProgress(),alarmEnabled=!['idle','complete'].includes(this.state)&&this._endReason!=='manual';
      return {[IO.win]:this.state!=='idle'&&this.goalReached(),[IO.lose]:enabled&&this.state==='gameover'&&this._endReason!=='manual',[IO.hit]:enabled&&now>=this._hitOnAt&&now<this._hitUntil,[IO.error]:enabled&&now>=this._errorOnAt&&now<this._errorUntil,
        ...Object.fromEntries([...COLOR_HITS,...COLOR_PERFECTS,...COLOR_LOSSES].map(a=>{const pulse=this._colorPulses[a];return[a,!!(enabled&&pulse&&now>=pulse[0]&&now<pulse[1])];})),
        ...Object.fromEntries(NEAR_LOSE.map((a,i)=>[a,alarmEnabled&&loss.used>0&&loss.remaining*100<=loss.limit*NEAR_PERCENT[i]]))};
    }
    releaseControls() {this.gloves.fill(false);this.pairs.fill(false);this._raw.fill(false);this._rawAt.fill(-Infinity);this._rose.fill(-Infinity);this._releaseGate=true;if(this._current){this._current.fresh={};this._current.armed=false;this._current.outputFresh={};}this._clearSignals();}
    pause(now) {if(!['playing','countdown'].includes(this.state))return false;this._pausedAt=Math.max(this._wall,Number(now)||0);this._pausedState=this.state;this._t=this.time(now);this.state='paused';this._colorPulses={};this.releaseControls();this._emit('pause');return true;}
    resume(now) {if(this.state!=='paused')return false;const wall=Math.max(this._wall,Number(now)||0);this._origin+=wall-this._pausedAt;this._wall=wall;this.state=this._pausedState;this._pausedAt=null;this._emit('resume');return true;}
    stop() {this.state='idle';this.releaseControls();this._current=null;this._emit('stop');}
    end(now=this._wall,reason='manual') {
      if(!['playing','countdown','paused'].includes(this.state))return false;
      this._wall=Math.max(this._wall,Number(now)||0);this._t=this.time(this._wall);this.stats.elapsedMs=Math.max(0,this._t);this._finish(reason);return true;
    }
    _finish(reason) {
      const pass=!reason&&this.goalReached();
      this.state=pass?'complete':'gameover';this._endedAt=this._origin+this._t;this._finishedWall=this._wall;this._endReason=reason||'finished';this._current=null;this.releaseControls();this._emit(pass?'complete':'gameover',{message:pass?'LEVEL COMPLETE':'GAME OVER',passed:pass,reason:reason||'finished'});
    }
    _miss(note,message,reason) {
      if(note && note.status!=='pending')return;
      if(note){note.status='miss';note.reason=reason;note.judgedAt=this._t;}
      this.lastError=message;this.stats.sorted[5]++;this.stats.combo=0;this.stats.misses++;this.stats.errorStreak++;this.stats.penaltyPoints+=this.level.errorPoints;this._syncLoss();this._precision();
      if(this.jammedBoxes.length<64){
        const activeCount=this.config.players*2;
        this.jammedBoxes.push({
          id:note?.id||`jam-${this.stats.misses}`,
          lanes:note?.lanes?.length?[...note.lanes]:[(this.stats.misses-1)%activeCount],
          gesture:note?.gesture||'clap',
          pairIndex:note?.pairIndex,
          reason:reason||'timeout',
          message,
          judgedAt:this._t,
          noteAt:note?.at??this._t,
          empty:!note,
          slot:this.stats.jammed-1,
        });
      }
      const lanes=[...new Set([...(note?.lanes||[]),...this.gloves.flatMap((on,i)=>on?[i]:[]),...(this.config.pairControl==='dedicated'?this.pairs.flatMap((on,i)=>on?PAIRS[i]:[]):[])])].filter(i=>i<this.config.players*2);
      this._emit('miss',{noteId:note?.id,lanes,message,reason,jammed:this.stats.jammed,maxLives:this.stats.maxLives,lives:this.stats.lives,loss:this.lossProgress()});
      if(this._current===note)this._current=null;
      this._clearDetector();
      if(this.gloves.some(Boolean)||this.pairs.some(Boolean))this.releaseControls();
      if(this.stats.lives===0){this.lastError=`Atasco en línea: agotaste el margen de ${this.lossProgress().limit} ${this.lossProgress().unit} (${message||'límite superado'}).`;this.state='gameover';this._endedAt=this._wall;this._finishedWall=this._wall;this._endReason='jammed';this.releaseControls();this._emit('gameover',{message:'GAME OVER',passed:false,reason:'jammed',jammed:this.stats.jammed,maxLives:this.stats.maxLives});}
    }
    _precision() {this.stats.precision=this.stats.hits+this.stats.misses?100*this.stats.hits/(this.stats.hits+this.stats.misses):0;}
    _required(note) {return this.config.pairControl==='dedicated'&&note.gesture==='pair'?[4+note.pairIndex]:note.lanes;}
    _pressed(i) {return i<4?this.gloves[i]:this.pairs[i-4];}
    _held(note) {return this._required(note).some(i=>this._pressed(i)&&this._rose[i]<note.at-note.windowMs+this.config.latencyMs);}
    _extra(note) {const expected=this._required(note);return [...this.gloves,...this.pairs].some((v,i)=>v&&!expected.includes(i));}
    _clearDetector() {DETECTORS.forEach(a=>this.signals[a]=false);this.signals[IO.pairRequest]=false;this.signals[IO.window]=false;this.signals[IO.newNote]=false;}
    beforeScan(now,rawGloves=[]) {
      this._wall=Math.max(this._wall,Number(now)||0);this._t=this.time(this._wall);this._clearSignals();
      if(!['countdown','playing'].includes(this.state))return {...this.signals};
      this.stats.elapsedMs=Math.max(0,this._t);
      this.signals[IO.twoPlayers]=this.config.players===2;
      const source=Array.isArray(rawGloves)?{gloves:rawGloves,pairs:[]}:rawGloves||{};
      const raw=[...Array.from({length:4},(_,i)=>i<this.config.players*2&&Boolean(source.gloves?.[i])),...PAIR_INPUTS.map((_,i)=>this.config.pairControl==='dedicated'&&PAIRS[i].every(lane=>lane<this.config.players*2)&&Boolean(source.pairs?.[i]))];
      if(this._releaseGate){if(raw.every(v=>!v))this._releaseGate=false;raw.fill(false);}
      const rises=[];
      raw.forEach((value,i)=>{
        if(value!==this._raw[i]){this._raw[i]=value;this._rawAt[i]=this._t;}
        if(value!==this._pressed(i) && this._t-this._rawAt[i]>=this.config.debounceMs){if(i<4)this.gloves[i]=value;else this.pairs[i-4]=value;if(value){this._rose[i]=this._t;rises.push(i);}}
        this.signals[i<4?INPUTS[i]:PAIR_INPUTS[i-4]]=this._pressed(i);
      });
      // The separate clap activates its two logical colors for the existing
      // glove + detector circuits. Raw glove states remain distinct for judging.
      if(this.config.pairControl==='dedicated'&&!(soloPinata(this.config)&&this.config.combinedPiston))this.pairs.forEach((on,i)=>{if(on)PAIRS[i].forEach(lane=>this.signals[INPUTS[lane]]=true);});
      if(this.config.combinedPiston)this.signals[IO.clap]=this.config.pairControl==='dedicated'?this.pairs.some(Boolean):this.gloves.filter(Boolean).length===2;
      if(this._t<0){this.signals[IO.reset]=true;const number=Math.max(1,Math.ceil(-this._t/this.beatMs));if(number!==this._lastCountdown){this._lastCountdown=number;this._emit('countdown',{number,message:String(number)});}return {...this.signals};}
      if(this.state==='countdown'){this.state='playing';this._emit('go',{message:'¡GO!'});}
      this.signals[IO.active]=true;
      const judged=this._t-this.config.latencyMs;
      this._ensureEndless(judged);if(this.rhythm)this.stats.stage=this.rhythm.stage;
      for(const note of this.notes){
        if(note.status!=='pending')continue;
        if(judged>note.at+note.windowMs){const fresh=Object.keys(note.fresh).length,requiredCount=this._required(note).length;const held=this._held(note);this._miss(note,held?'Pulsación mantenida':fresh>0&&fresh<requiredCount?'Combinación incompleta':fresh===requiredCount?'Ladder sin pulso válido':'Caja sin clasificar (tiempo agotado)',held?'held':fresh>0&&fresh<requiredCount?'incomplete':fresh===requiredCount?'no-output':'timeout');if(this.state==='gameover')return {...this.signals};}
        else break;
      }
      if(this._releaseGate)rises.length=0;
      const note=this.notes.find(n=>n.status==='pending'&&judged>=n.at-n.windowMs&&judged<=n.at+n.windowMs);
      this._current=note||null;
      if(note){
        if(!note.opened){note.opened=true;this.signals[IO.newNote]=true;this._emit('note',{noteId:note.id,lanes:[...note.lanes],gesture:note.gesture,pairIndex:note.pairIndex});}
        this.signals[IO.pairRequest]=note.gesture==='pair';this.signals[IO.window]=true;if(!this.config.combinedPiston||note.gesture!=='pair')note.lanes.forEach(i=>this.signals[DETECTORS[i]]=true);
        for(const i of rises)if(this._required(note).includes(i))note.fresh[i]=this._t;
        if(this._extra(note))this._miss(note,soloPinata(this.config)?(note.gesture==='pair'?'Golpea el tercer botón: Combinado.':'Golpea el botón del color indicado.'):note.gesture==='pair'?(this.config.pairControl==='dedicated'&&this.gloves.some(Boolean)?'Se esperaba juntar las palmas: usa el control de aplauso':'¡Aplauso con color incorrecto!'):this.pairs.some(Boolean)?'Se esperaba palma en mesa, no aplauso':'¡Color equivocado!',note.gesture==='pair'||this.pairs.some(Boolean)?'wrong-gesture':'wrong-color');
        else if(Object.keys(note.fresh).length>1 && Math.max(...Object.values(note.fresh))-Math.min(...Object.values(note.fresh))>(note.syncMs??this.level.syncMs))this._miss(note,'Palmas fuera de sincronía','sync');
      }else if(rises.length){
        const next=this.notes.find(n=>n.status==='pending');
        if(next)this._miss(null,'Pulsación anticipada: espera al detector','early');else this._miss(null,'Pulsación sin caja en el escáner','empty');
      }
      if(!this.config.endless && this._t>=this.level.duration*1000 && this.state==='playing')this._finish();
      return {...this.signals};
    }
    afterScan(now,read) {
      const outputs=[...PISTONS,...(this.config.combinedPiston?[IO.combinedPiston]:[])].map(a=>Boolean(read(a))),note=this._current;
      if(this.state==='playing'&&note?.status==='pending'){
        note.outputFresh||={};
        outputs.forEach((on,i)=>{if(on&&!this._lastOutputs[i])note.outputFresh[i]=true;});
        const expected=this.config.combinedPiston&&note.gesture==='pair'?[4]:note.lanes,required=this._required(note),extra=outputs.some((on,i)=>on&&!expected.includes(i));
        if(extra)this._miss(note,this.config.combinedPiston&&note.gesture==='pair'?'El aplauso necesita el pistón combinado, no los pistones de mesa':'Pistón de un color incorrecto','wrong-output');
        else if(expected.every(i=>outputs[i])){
          const fresh=required.every(i=>this._pressed(i)&&Number.isFinite(note.fresh[i]));
          if(!fresh||this._held(note)){
            // Sustained or automatic coils never classify without new physical input.
            if(required.some(i=>this._pressed(i)))this._miss(note,'Suelta el pulsador entre cajas','held');
            else this._miss(note,'Pistón activado sin pulsar el guante','invalid-output');
          }else if(!expected.every(i=>note.outputFresh[i]))this._miss(note,'El pistón debe volver a reposo entre cajas','unarmed');
          else{
            const times=required.map(i=>note.fresh[i]);
            if(Math.max(...times)-Math.min(...times)>(note.syncMs??this.level.syncMs))this._miss(note,'Pulsadores fuera de sincronía','sync');
            else{
              const signed=Math.max(...times)-this.config.latencyMs-note.at;this.responseMs=signed;
              const perfect=Math.abs(signed)<=Math.min(65,note.windowMs*.4),grade=perfect?'perfect':'good';
              note.status='hit';note.grade=grade;note.judgedAt=this._t;this.stats.hits++;if(note.gesture==='pair')this.stats.sorted[4]++;else note.lanes.forEach(i=>this.stats.sorted[i]++);this.stats[grade]++;this.stats.combo++;this.stats.maxCombo=Math.max(this.stats.maxCombo,this.stats.combo);
              const multiplier=1+Math.floor(this.stats.combo/this.config.scoring.comboStep)*.25,points=Math.round(this.config.scoring[grade]*multiplier);this.stats.score+=points;this.stats.errorStreak=0;if(this.config.goalMode==='infinite')this.jammedBoxes=[];this._syncLoss();this._precision();this.lastError='';
              this._emit('hit',{noteId:note.id,lanes:[...note.lanes],gesture:note.gesture,pairIndex:note.pairIndex,grade,message:perfect?'PERFECTO':'CORRECTO',points,multiplier,responseMs:signed});
              if(!this._goalAnnounced&&this.goalReached()){this._goalAnnounced=true;this._emit('goal',{mode:this.config.goalMode,perfect:this.stats.perfect,target:this.config.goalMode==='score'?this.level.scoreTarget:this.level.perfectTarget,message:'OBJETIVO CUMPLIDO'});}
              if(this.stats.combo%this.config.scoring.comboStep===0)this._emit('combo',{combo:this.stats.combo,multiplier});
              this._current=null;this._clearDetector();
              if(this.config.finishOnGoal&&this.goalReached())this._finish();
            }
          }
        }
      }
      this._lastOutputs=outputs;
      const pending=this._pending;this._pending=[];return pending;
    }
  }
  // Exhaustive real-PLC comparison: each piston must equal its glove AND its detector.
  // Start/reset, input-edge checks and physical LED feedback belong to the cabinet.
  function evaluateProgram(project,Engine){
    if(typeof Engine!=='function')throw new TypeError('Se necesita el LadderEngine real.');
    const cfg=normalizeSettings(project?.recreation?.palmBeat||{}),count=cfg.players*2,limit=1<<count;
    const mappedVirtual=Object.keys(project?.tablaMapeo||{}).filter(a=>project.tablaMapeo[a].pin!=null&&signalInfo(project,a).virtual);
    if(mappedVirtual.length)return [{name:'Referencias virtuales sin GPIO',passed:false,detail:'Retira el pin físico de '+mappedVirtual.join(', ')+'. Los detectores, pistones y resultados pertenecen al juego.'}];
    if(RESULTS.some(a=>programmedOutputs(project).has(a)))return [{name:'Resultados virtuales de sólo lectura',passed:false,detail:'GANAR, PERDER, ACIERTO y ERROR son salidas del juego. Úsalas como contactos; escribe en tus LED, vibradores o memorias.'}];
    const engine=new Engine();engine.detener();engine.rungs=JSON.parse(JSON.stringify(project?.rungs||[]));engine.tablaMapeo=JSON.parse(JSON.stringify(project?.tablaMapeo||{}));
    const failures=Array.from({length:4},()=>0);let scans=0,combinedFailures=0;
    const pinata=soloPinata(cfg), pairContact=pinata?'COMBINADO ('+PINATA_COMBINED+')':'APLAUSO ('+IO.clap+')';
    const reset=()=>{for(const a of [...INPUTS,...DETECTORS,...PAIR_INPUTS,...(cfg.combinedPiston?[IO.clap,IO.combinedDetector]:[])])engine.forzarEntrada(a,false);engine.forzarEntrada(IO.active,true);engine.forzarEntrada(IO.reset,false);engine.forzarEntrada(IO.twoPlayers,count===4);engine.ejecutarCiclo(scans++*20);};
    try{
      for(let detector=0;detector<limit;detector++)for(let gloves=0;gloves<limit;gloves++){
        // Intermediate low scan ensures memory-based designs cannot win by a stale output.
        reset();
        INPUTS.forEach((a,i)=>engine.forzarEntrada(a,i<count&&!!(gloves&(1<<i))));DETECTORS.forEach((a,i)=>engine.forzarEntrada(a,i<count&&!!(detector&(1<<i))));engine.forzarEntrada(IO.window,detector!==0);engine.ejecutarCiclo(scans++*20);
        for(let i=0;i<4;i++)if(Boolean(engine.leerValor(PISTONS[i]))!==Boolean((gloves&detector)&(1<<i)))failures[i]++;
        if(cfg.combinedPiston&&engine.leerValor(IO.combinedPiston))combinedFailures++;
      }
      if(cfg.combinedPiston)for(const pair of activePairs(cfg))for(const detector of [false,true])for(const clap of [false,true]){
        reset();engine.forzarEntrada(IO.clap,clap);engine.forzarEntrada(IO.combinedDetector,detector);engine.forzarEntrada(IO.window,detector);
        if(cfg.pairControl==='dedicated')engine.forzarEntrada(pair.address,clap);else pair.lanes.forEach(i=>engine.forzarEntrada(INPUTS[i],clap));
        engine.ejecutarCiclo(scans++*20);
        if(Boolean(engine.leerValor(IO.combinedPiston))!==(clap&&detector))combinedFailures++;
        PISTONS.forEach((a,i)=>{if(engine.leerValor(a))failures[i]++;});
      }
      return [...failures.flatMap((n,i)=>i>=count&&!n?[]:[{name:'Pistón '+['amarillo','rojo','verde','blanco'][i],passed:!n,detail:n?`${n} casos por revisar: debe activarse sólo con su pulsador y su detector.`:'Pulsador + detector correctos, sin activación cuando no hay objeto.'}]),...(cfg.combinedPiston?[{name:'Pistón combinado',passed:!combinedFailures,detail:combinedFailures?`${combinedFailures} casos por revisar. Programa ${pairContact} + DETECTOR_COMBINADO (${IO.combinedDetector}) → PISTON_COMBINADO (${IO.combinedPiston}).`:pinata?'El tercer botón clasifica la pieza bicolor dentro de su detector.':'Aplausos de todas las parejas clasifican sólo dentro de su detector; palmas de mesa no accionan el combinado.'}]:[])];
    }catch(error){return [{name:'Ejecución del programa',passed:false,detail:String(error.message||error)}];}
  }
  // Four buttons, four LEDs and optional four motor drivers; detectors/pistons stay virtual.
  function hardwareOutputs(physical,{connected=false,enabled=true,vibration=[]}={}){
    return Object.fromEntries([...LEDS.map((a,i)=>[a,!!(connected&&enabled&&physical?.[INPUTS[i]])]),...VIBRATORS.map((a,i)=>[a,!!(connected&&enabled&&vibration[i])])]);
  }
  function hardwareMapping(board='uno',withVibration=false,cfg){
    const pinata=soloPinata(cfg), count=pinata?2:4;
    const mapping=[...INPUTS.slice(0,count).map((a,i)=>[a,{nombre:'GUANTE_'+(i+1),tipo:'DI',pin:i+2,wiring:'pullup-low',comentario:'Pulsador entre pin y GND'}]),...LEDS.slice(0,count).map((a,i)=>[a,{nombre:'LED_GUANTE_'+(i+1),tipo:'DO',pin:i+8,comentario:'LED del pulsador con resistencia en serie'}])];
    if(pinata)mapping.push([PINATA_COMBINED,{...pairSymbols(cfg)[PINATA_COMBINED],pin:4}]);
    if(withVibration)VIBRATORS.slice(0,count).forEach((a,i)=>mapping.push([a,{nombre:'VIBRADOR_'+(i+1),tipo:'DO',pin:[6,7,12,13][i],comentario:'Pulso háptico: driver de motor ERM, alimentación adecuada y GND común; no directo a GPIO'}]));
    if(pinata&&cfg.combinedPiston)for(const s of pinataHardware(cfg))if(s.address)mapping.push([s.address,{nombre:s.name,tipo:s.tipo,pin:s.pin,comentario:s.description}]);
    return Object.fromEntries(mapping);
  }
  // A proposal only fills unassigned game signals; existing learner wiring wins.
  function proposeHardwareMapping(project,schema){
    const cfg=normalizeSettings(project.recreation?.palmBeat),table=JSON.parse(JSON.stringify(project.tablaMapeo)),defaults={...(cfg.pairControl==='dedicated'?pairSymbols(cfg):{}),...hardwareMapping(project.board,true,cfg)};
    for(const [a,s]of Object.entries(defaults))table[a]={...s,...table[a]};
    for(const [a,s]of Object.entries(defaults))if(table[a].pin==null&&schema.availablePins(table,project.board,a,project.devices,schema.deviceId(table[a]),project.network).includes(s.pin))table[a].pin=s.pin;
    for(const a of Object.keys(defaults))if(table[a].pin==null){
      const preferred=schema.deviceId(table[a]);
      const devices=schema.devicesOf(project).sort((a,b)=>(a.id===preferred?-1:b.id===preferred?1:0));
      for(const d of devices){
        const pin=schema.availablePins(table,project.board,a,project.devices,d.id,project.network).find(pin=>!schema.BOARDS[d.board].inputOnly?.includes(pin));
        if(pin!=null){table[a].pin=pin;if(d.id!=='main')table[a].device=d.id;else delete table[a].device;break;}
      }
    }
    return {table,unassigned:Object.keys(defaults).filter(a=>table[a].pin==null)};
  }
  const hapticPattern=(gesture='clap',grade='perfect',bpm=120)=>{const first=grade==='perfect'?45:35,beat=60000/Math.max(40,Math.min(240,Number(bpm)||120)),second=Math.round(beat/(beat/4<85?2:4));return gesture==='pair'?[first,second-first,grade==='perfect'?55:45]:[grade==='perfect'?80:55];};
  class Haptics{
    constructor(){this.clear();}
    clear(){this.until=Array(4).fill(0);this.patterns=Array.from({length:4},()=>[]);}
    pulse(lanes,time,duration=65){for(const i of lanes||[])if(Number.isInteger(i)&&i>=0&&i<4)this.until[i]=Math.max(this.until[i],time+Math.min(200,Math.max(20,duration)));}
    feedback(lanes,time,{gesture='clap',grade='perfect',bpm=120}={}){
      const pattern=hapticPattern(gesture,grade,bpm);let cursor=time;const windows=[];
      pattern.forEach((duration,i)=>{if(i%2===0)windows.push([cursor,cursor+duration]);cursor+=duration;});
      for(const i of lanes||[])if(Number.isInteger(i)&&i>=0&&i<4){this.until[i]=0;this.patterns[i]=windows;}
    }
    values(time,enabled=true){return this.until.map((end,i)=>!!(enabled&&(time<end||this.patterns[i].some(([from,to])=>time>=from&&time<to))));}
  }
  // Classify by the Palm contract, not by the I/Q prefix or an absent pin.
  function signalInfo(project,address){
    const pin=project?.tablaMapeo?.[address]?.pin??null;
    const result=(kind,label,description,reserved=false,canMapPin=kind.startsWith('physical'))=>({kind,label,description,reserved,pin,canMapPin,direction:address?.startsWith('%I')?'input':address?.startsWith('%Q')?'output':'internal',physical:kind.startsWith('physical'),virtual:kind.startsWith('virtual')});
    if(project?.recreation?.game==='palmbeat'){
      const cfg=project.recreation.palmBeat;
      if(soloPinata(cfg)){
        if(address===PINATA_COMBINED)return result('physical-input','Entrada Arduino · combinado',pinataCombinedDescription);
        const hardware=pinataHardware(cfg).find(s=>s.address===address);
        if(hardware)return result(hardware.tipo==='DI'?'physical-input':'physical-output',hardware.label,hardware.description);
      }
      if(project.recreation.palmBeat?.combinedPiston||project.recreation.palmBeat?.combinedPistonPrepared){
        const inactive=project.recreation.palmBeat?.combinedPiston?'':' Opción desactivada: esta referencia se conserva y no clasifica en la partida.';
        if(address===IO.combinedPiston)return result('virtual-output','Salida virtual · pistón combinado',combinedSymbols()[address].comentario+inactive);
        if(address===IO.clap)return result('virtual-input','Entrada virtual · aplauso lógico',combinedSymbols()[address].comentario+inactive,true);
        if(address===IO.combinedDetector)return result('virtual-input','Entrada virtual · detector combinado',combinedSymbols()[address].comentario+inactive,true);
      }
      if(INPUTS.includes(address))return result('physical-input','Entrada Arduino · guante','Pulsador real a GND. Con Arduino lee su GPIO; teclado y pantalla lo simulan.'+(project.recreation.palmBeat?.pairControl==='dedicated'?' En el Ladder también vale 1 al activar un aplauso de este color; la lectura eléctrica del GPIO permanece independiente.':''));
      if(PAIR_INPUTS.includes(address)&&(project.recreation.palmBeat?.pairControl==='dedicated'||pin!=null))return result('physical-input','Entrada Arduino · aplauso',project.recreation.palmBeat?.pairControl==='dedicated'?'Control independiente para juntar las dos palmas indicadas. Entrada adicional opcional de Arduino; pantalla, teclado y planta lo simulan. Activa ambos colores lógicos sin cambiar tus circuitos.':'Asignación conservada. Activa «Aplauso separado» para usarla en la partida.');
      if(DETECTORS.includes(address))return result('virtual-input','Entrada virtual · detector','Lo escribe el detector gráfico al pasar el objeto. Sin GPIO: puedes leerlo como contacto para controlar tus salidas físicas.');
      if(PISTONS.includes(address))return result('virtual-output','Salida virtual · pistón','Bobina del alumno que clasifica el objeto en pantalla. Para un actuador físico, crea otra salida %Q y asígnale un pin libre.');
      if(RESULTS.includes(address))return result('virtual-output','Salida virtual · sólo lectura',RESULT_HELP[RESULTS.indexOf(address)],true);
      if(LEDS.includes(address))return result('physical-output','Salida Arduino · LED','Por defecto refleja su pulsador. Si le asignas una bobina, lo controla tu Ladder.');
      if(VIBRATORS.includes(address))return result('physical-output','Salida Arduino · vibrador','Driver ERM: feedback automático por defecto. Con una bobina propia, lo controla tu Ladder y tus timers. Pausa y paro lo apagan.');
      if([IO.window,IO.newNote,IO.active,IO.reset,IO.twoPlayers,IO.pairRequest,...PAIR_INPUTS].includes(address))return result('virtual-input','Entrada virtual · cabina','Estado de la partida escrito por el juego. No ocupa GPIO; puedes leerlo como contacto.',true);
    }
    if(/^%M/.test(address))return result('memory','Memoria interna · %M','Bit interno del programa. No es una entrada ni una salida Arduino.');
    if(/^T/.test(address))return result('timer','Temporizador interno','Estado y tiempo del programa; sin conexión física.');
    if(/^C/.test(address))return result('counter','Contador interno','Cuenta del programa; sin conexión física.');
    if(pin!=null&&/^%[IQ]/.test(address))return result(address.startsWith('%I')?'physical-input':'physical-output',address.startsWith('%I')?'Entrada Arduino':'Salida Arduino','Señal conectada al pin elegido en esta tabla.');
    if(/^%[IQ]/.test(address))return result(address.startsWith('%I')?'virtual-input':'virtual-output',address.startsWith('%I')?'Entrada %I · sin pin':'Salida %Q · sin pin',address.startsWith('%I')?'Entrada del alumno: asigna un pin libre para leer un pulsador o sensor real, o déjala sin pin para simularla en planta.':'Salida del alumno: asigna un pin libre para un LED, vibrador o actuador. Puedes activarla con contactos del juego y tus temporizadores.',false,true);
    return result('virtual-reference','Referencia virtual · sin pin','Señal del simulador, sin pin físico asignado. Una memoria se identifica con %M.');
  }

  const SIGNALS=Object.freeze({...IO});
  const api={IO,SIGNALS,PAIRS,COLORS,EDITIONS,CHART_VERSION,DEFAULT_LEVELS,DEFAULTS:normalizeSettings(),normalizeSettings,normalizeLevel,chart,Game,evaluateProgram,hardwareOutputs,hardwareMapping,proposeHardwareMapping,Haptics,hapticPattern,signalInfo,resultSymbols,activePairs,pairSymbols,ensurePairControls,combinedSymbols,ensureCombinedPiston,programmedOutputs,feedbackCoilConflicts,ensurePlant,playerKey,playerNameError,soloPinata,PINATA_COMBINED,PINATA_KEY,playerButtons,pinataHardware};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;root.PalmBeat=api;
})(typeof window==='undefined'?globalThis:window);
