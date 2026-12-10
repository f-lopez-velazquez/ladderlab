/* Cabinet, renderer and CodeGO scan adapter. Only the real LadderEngine writes %Q. */
(() => {
  'use strict';
  const B=window.PalmBeat, M=window.PalmBeatMedia;
  const dialog=document.createElement('dialog');dialog.id='palm-beat';dialog.className='palm-cabinet';dialog.setAttribute('aria-labelledby','pb-title');document.body.append(dialog);
  const dock=document.createElement('button');dock.className='pb-dock';dock.textContent='Abrir Palm Beat';dock.hidden=true;document.querySelector('.plant-toolbar').append(dock);
  const haptics=new B.Haptics();
  const store=new M.Store(), keys=new Set(), touches=new Set(), pairTouches=new Set(), pairKeys=new Set(), assets=new Map(), scheduledNotes=new Set();
  let cfg=B.normalizeSettings(), game=null, audio=null, levelIndex=0, tab='home', mode='student', frame=0, projectRef=null, lastConnected=false, songStarted=false, savedResult=false, busy=false, verdict=null, calibration=null;
  let previewChart=null, previewChartKey="",chartDraft={beat:0,gesture:"clap",lanes:[]};
  let selectedCategory="", recordsToday=false, personalBest=0, beatStage=-1;
  let sessionVersion=0;
  let validationKey="",validationResults=null,currentWorker=null,cancelValidation=null,loadedSong="",loadedEffects="",homeRankToken=0;
  let renderer=null,rendererObserver=null,backgroundCache=null,buttonNodes=[],signalNodes=[],countNode=null,verdictNode=null;
  let renderFault=false, safeGraphics=false, rendererGeneration=0;
  let recordState="", presentation='plant', changingLayout=false, fullscreenOwned=false;
  const workspace=document.querySelector('#workspace-content');
  const gameHost=document.createElement('section');gameHost.className='palm-game-pane';gameHost.hidden=true;gameHost.setAttribute('aria-label','Juego Palm Beat');workspace.append(gameHost);
  const viewPicker=document.createElement('select');viewPicker.id='palm-workspace-view';viewPicker.hidden=true;viewPicker.setAttribute('aria-label','Disposición de Palm Beat');
  const layouts=[['ladder','Ladder'],['plant','Planta'],['split','Ladder + planta'],['cabinet','Juego'],['ladder-game','Ladder + juego'],['plant-game','Planta + juego'],['triple','Ladder + planta + juego']];
  const gameLayouts=['cabinet','ladder-game','plant-game','triple'];
  viewPicker.innerHTML=layouts.map(([v,label])=>`<option value="${v}">${label}</option>`).join('');
  document.querySelector('.view-tabs').append(viewPicker);viewPicker.onchange=()=>present(viewPicker.value);
  const ioPane=document.createElement('details');ioPane.className='palm-signal-pane';ioPane.open=true;ioPane.hidden=true;workspace.append(ioPane);
  let ioScope='gloves',ioKey='',ioBits=[],ownedFeedback=new Set();
  ioPane.ontoggle=()=>{workspace.style.setProperty('--palm-io-height',ioPane.open?'180px':'32px');};
  document.addEventListener('fullscreenchange',()=>{if(isPalm())document.querySelector('#focus-workspace').textContent=document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa';});
  const ioScopes=[['gloves','Pulsadores'],['detectors','Detectores'],['pistons','Pistones'],['results','Resultados del juego'],['leds','LEDs'],['vibrators','Vibradores'],['all','Todas las señales']];
  function paintIO(){for(const node of ioBits){const on=!!(outputValue(node.dataset.ioBit)??engine.leerValor(node.dataset.ioBit));if(node.dataset.value!==String(on)){node.dataset.value=String(on);node.textContent=Number(on);node.classList.toggle('on',on);}}}
  const isPinata=()=>B.soloPinata(cfg);
  const pairKey=i=>isPinata()?(i===0?B.PINATA_KEY:null):String(i+1);
  function renderIO(){
    ioPane.hidden=!isPalm();document.body.classList.toggle('palm-project',isPalm());window.MobileShell?.refresh();if(!isPalm()){workspace.style.removeProperty('--palm-io-height');return;}
    ownedFeedback=B.programmedOutputs(project);
    const settings=project.recreation.palmBeat, combined=settings.combinedPiston;
    const hardware=combined&&B.soloPinata(settings)?B.pinataHardware(settings).map(s=>s.address):[];
    const key=JSON.stringify([ioScope,project.board,project.tablaMapeo,[...ownedFeedback],running,combined,hardware]);if(key===ioKey)return;ioKey=key;
    const addresses=ioScope==='all'?Object.keys(project.tablaMapeo):ioScope==='pistons'?[...B.IO.pistons,...(combined?[B.IO.combinedPiston,hardware[1]]:[])]:ioScope==='detectors'?[...B.IO.detectors,...(combined?[B.IO.combinedDetector,hardware[0],hardware[2]]:[])]:ioScope==='gloves'?B.playerButtons(project.recreation.palmBeat):B.IO[ioScope]||[],suggested=B.hardwareMapping(project.board,true,project.recreation.palmBeat);
    ioPane.innerHTML=`<summary>E/S en vivo <span>Arduino · juego · memorias</span></summary><div class="palm-io-body"><div class="palm-io-tools"><label>Mostrar <select id="palm-io-scope">${ioScopes.map(([v,t])=>`<option value="${v}" ${ioScope===v?'selected':''}>${t}</option>`).join('')}</select></label><span>Las salidas del juego se leen como contactos.</span><button id="palm-io-edit">${running?'Ver':'Editar'} nombres y pines</button></div><div class="palm-io-scroll" tabindex="0" role="region" aria-label="Señales de entrada y salida en vivo"><table><thead><tr><th>Referencia · nombre</th><th>Origen / conexión</th><th>0 / 1</th><th>Función</th></tr></thead><tbody>${addresses.filter(a=>project.tablaMapeo[a]).map(a=>{const symbol=project.tablaMapeo[a],info=B.signalInfo(project,a),pin=info.canMapPin?(symbol.pin!=null?LadderProject.pinBinding(project,a):suggested[a]?`${LadderProject.pinLabel(project.board,suggested[a].pin)} sugerido · sin asignar`:'Sin GPIO asignado'):'Sin GPIO';return `<tr data-io-address="${a}"><td><code>${a}</code> ${esc(symbol.nombre)}</td><td><span>${esc(info.label)}</span><small>${esc(pin)}${[...B.IO.leds,...B.IO.vibrators].includes(a)?' · '+(ownedFeedback.has(a)?'Tu Ladder':'Automático'):''}</small></td><td><b class="palm-io-bit" data-io-bit="${a}">0</b></td><td>${esc(info.description)}</td></tr>`;}).join('')}</tbody></table></div></div>`;
    ioBits=[...ioPane.querySelectorAll('[data-io-bit]')];paintIO();
    ioPane.querySelector('#palm-io-scope').onchange=e=>{ioScope=e.target.value;renderIO();};
    ioPane.querySelector('#palm-io-edit').onclick=()=>{if(active()&&game.state!=='paused')pause();openMapping();};
  }
  const pressPrev=[false,false,false,false,false];
  let diagnosticAt=0, sourceNeedsRelease=true, sourceConnected=null, lastCountdown='', previewTime=0;
  const isPalm=()=>project.recreation?.game==='palmbeat';
  const active=()=>!!game&&['playing','countdown','paused'].includes(game.state);
  const now=()=>audio?.clock() ?? performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const $p=s=>dialog.querySelector(s);
  const glyph=i=>`<svg class="pb-glyph" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">${['<circle cx="16" cy="16" r="10"/>','<path d="m16 3 13 13-13 13L3 16Z"/>','<path d="m16 4 13 23H3Z"/>','<rect x="6" y="6" width="20" height="20" rx="2"/>'][i]}</svg>`;
  const handIcon=i=>`<svg class="pb-glyph pb-palm-icon" viewBox="-25 -27 50 50" aria-hidden="true" fill="currentColor"><path d="M-12 5V-10Q-12-15-8-10V-19Q-5-25-2-19V-22Q1-27 4-21V-19Q8-23 10-17V-11Q15-16 16-9V5Q15 16 3 18H-5Q-12 15-17 7L-23 0Q-24-5-20-4L-12 2Z"/></svg>`;
  const mark=`<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 25h7l4-14 8 21 5-17h8M4 7h9M27 35h9"/></svg>`;
  function status(text){const node=$p('#pb-status');if(node)node.textContent=text;}
  function notifyError(error){status(error.message||String(error));notify(error.message||String(error));}
  function release(){plantEditor.release();haptics.clear();keys.clear();touches.clear();pairTouches.clear();pairKeys.clear();sourceNeedsRelease=true;game?.releaseControls();if(isPalm())for(const a of [...B.IO.gloves,...(B.IO.pairs||[])])engine.forzarEntrada(a,false);}
  function clearInputs(){if(!isPalm())return;for(const a of [...B.IO.gloves,...(B.IO.pairs||[]),...(B.IO.pairRequest?[B.IO.pairRequest]:[]),...B.IO.detectors,...(cfg.combinedPiston||cfg.combinedPistonPrepared?[B.IO.clap]:[]),B.IO.window,B.IO.newNote,B.IO.active,B.IO.reset,B.IO.twoPlayers])engine.forzarEntrada(a,false);}
  function ensureConfig(){
    dock.hidden=!isPalm()||dialog.open;viewPicker.hidden=!isPalm();renderIO();
    if(!isPalm()){if(projectRef){projectRef=null;end(false);game=null;if(dialog.open)dialog.close();resetPresentation();}return;}
    if(projectRef!==project){end(false);game=null;tab='home';if(dialog.open)dialog.close();resetPresentation();projectRef=project;
      Object.entries(B.resultSymbols()).forEach(([a,s])=>project.tablaMapeo[a]||=s);
      const colors=B.soloPinata(project.recreation.palmBeat)?2:4;
      for(let i=0;i<colors;i++){
        const a=B.IO.vibrators[i];project.tablaMapeo[a]||={nombre:'VIBRADOR_'+['AMARILLO','ROJO','VERDE','BLANCO'][i],pin:null,tipo:'DO',comentario:'Feedback automático salvo bobina propia'};
      }
      const addedPlant=B.ensurePlant(project,LadderPlant.create);
      if(addedPlant)requestAnimationFrame(()=>{if(project===projectRef){plantEditor.reset();plantEditor.render();}});
      cfg=B.normalizeSettings(project.recreation.palmBeat);if(connected)acceptHardware();levelIndex=0;void hydrate();}renderIO();
  }
  function volumes(){audio?.volumes({music:cfg.muted?0:cfg.musicVolume*100,sfx:cfg.muted?0:cfg.sfxVolume*100,voice:cfg.muted?0:cfg.voiceVolume*100});}
  const identityOf=()=>window.PalmBeatIdentity?.resolve(cfg)||null;
  async function unlock(){if(!audio)audio=new M.Audio();await audio.unlock();audio.setIdentity(identityOf());volumes();}
  async function hydrate(){
    const owner=project,token=sessionVersion;
    for(const id of [cfg.logoId,cfg.backgroundId].filter(Boolean)){
      if(assets.has(id))continue;
      try{const blob=await store.get(id);if(owner!==project||token!==sessionVersion)return;if(blob)assets.set(id,URL.createObjectURL(blob));}catch(error){status('No se pudieron recuperar las imágenes locales.');}
    }
    if(owner===project&&token===sessionVersion&&dialog.open&&!active())render();
  }
  async function prepareAudio(){
    try{await unlock();}catch(error){if(cfg.levels[levelIndex].musicId)throw error;status('Audio no disponible. El juego continuará en silencio.');return;}audio.stop();
    const level=cfg.levels[levelIndex];
    if(level.musicId&&!(loadedSong===level.musicId&&audio.buffer)){const blob=await store.get(level.musicId);if(!blob)throw new Error('La canción no está en este navegador. Vuelve a cargarla en Profesor → Audio o selecciona Pulso original.');await audio.load(blob);loadedSong=level.musicId;}
    else if(!level.musicId&&audio.buffer) {await audio.destroy();loadedSong='';loadedEffects='';audio=new M.Audio();await audio.unlock();volumes();}
    audio.setIdentity(identityOf());volumes();
    if(level.musicId&&cfg.endless)audio.setLoopGrid(level.bpm,level.beatsPerBar,Math.max(0,level.offsetMs/1000));
    const effectKey=JSON.stringify(cfg.effectIds||{});
    if(loadedEffects!==effectKey){for(const name of M.EFFECTS)await audio.setEffect(name,null);for(const [name,id]of Object.entries(cfg.effectIds||{})){if(!id)continue;const blob=await store.get(id);if(blob)await audio.setEffect(name,blob);}loadedEffects=effectKey;}
  }
  function selectOptions(options,value){return options.map(([key,name])=>`<option value="${esc(key)}" ${String(value)===String(key)?'selected':''}>${esc(name)}</option>`).join('');}
  const input=(label,path,value,type='text',attrs='')=>`<label>${label}<input data-cfg="${path}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
  const select=(label,path,options,value)=>`<label>${label}<select data-cfg="${path}">${selectOptions(options,value)}</select></label>`;
  const check=(label,path,value)=>`<label class="pb-check"><input data-cfg="${path}" type="checkbox" ${value?'checked':''}>${label}</label>`;
  // Classic only: its own song by default, or the random partitura it always had (with its old ranking).
  function songSetting(){if(cfg.edition!=='classic')return '';const name=identityOf()?.name||'esta versión';return `<details class="pb-song-setting"><summary>Música y ranking de esta versión</summary>${check(`Tocar la canción de ${esc(name)}`,'songs',cfg.songs!==false)}<p class="pb-note" id="pb-song-help">${cfg.songs!==false?'Activada: la banda toca la canción de esta versión, tu parte es su melodía y los récords se guardan aparte.':'Desactivada: vuelve la partitura aleatoria de siempre, con sus propios récords.'}</p></details>`;}
  function clapSetting(){
    if(isPinata())return `<details class="pb-clap-setting"><summary>Botón combinado y pistón</summary><p class="pb-note">Golpea el tercer botón de tu piñata para una pieza de dos colores. Su contacto es <code>${B.PINATA_COMBINED}</code> y en el teclado es la tecla ${B.PINATA_KEY}.</p>${check('Usar pistón combinado','combinedPiston',cfg.combinedPiston)}<p class="pb-note" id="pb-combined-help">${cfg.combinedPiston?'Guarda para añadir el pistón y el detector gráficos, además de las conexiones opcionales para el sensor y el actuador reales.':'El tercer botón permite reutilizar los dos circuitos de color. Activa esta opción para programar un pistón combinado y usar señales externas de Arduino.'}</p>${cfg.combinedPiston?'<button type="button" data-nav="connection">Ver cableado del combinado</button>':''}</details>`;
    return `<details class="pb-clap-setting"><summary>Aplauso y palmas en mesa</summary>${select('Cómo reconocer el aplauso','pairControl',[['buttons','Como ahora: pulsar los dos colores'],['dedicated','Aplauso separado: juntar las palmas']],cfg.pairControl)}<p class="pb-note" id="pb-clap-help">${cfg.pairControl==='dedicated'?'Barril combinado: usa su botón de pareja o tecla 1–6. Barriles separados: pulsa los colores a la vez. En Arduino necesitas un contacto adicional por pareja para distinguir el choque físico; cuatro pulsadores solos no lo identifican.':'Modo actual: el barril combinado y dos barriles sincronizados usan los dos pulsadores de color. La entrada de aplauso independiente es opcional.'}</p>${check('Pistón combinado para aplausos','combinedPiston',cfg.combinedPiston)}<p class="pb-note" id="pb-combined-help">${cfg.combinedPiston?`Activado: programa APLAUSO (${B.IO.clap}) + DETECTOR_COMBINADO (${B.IO.combinedDetector}) → PISTON_COMBINADO (${B.IO.combinedPiston}). Es un cilindro virtual exclusivo de la banda de aplausos, sin pin Arduino. Los detectores y pistones de color se usan para las piezas de mesa. Guarda para añadir las señales y el cilindro a planta; luego construye su circuito en Programar.`:'Desactivado por defecto. Los barriles combinados siguen usando los dos pistones de color. Activar esta opción añade un cilindro y una bobina propios para aplausos; tus circuitos actuales se conservan.'}</p>${cfg.combinedPiston?'<button type="button" data-nav="program">Programar el pistón combinado</button>':''}</details>`;}

  function controls(){
    if(isPinata())return `<div class="pb-keys pb-pinata-keys" role="group" aria-label="Tres botones de la piñata">${cfg.colors.slice(0,2).map((c,i)=>`<button type="button" class="pb-key" data-pad="${i}" style="--lane:${c}" aria-pressed="false"><strong>${esc(cfg.laneNames[i])}</strong><kbd>${esc(cfg.keys[i].toUpperCase())}</kbd></button>`).join('')}<button type="button" class="pb-key" data-pair="0" style="--lane:${cfg.detectorColor}" aria-pressed="false"><strong>Combinado</strong><kbd>${B.PINATA_KEY}</kbd></button></div>`;
    return `<div class="pb-keys" aria-label="Palmas individuales y simultáneas">${cfg.colors.map((c,i)=>`<button class="pb-key" data-pad="${i}" style="--lane:${c}" ${i>=cfg.players*2?'disabled':''} aria-label="Guante ${i+1}, ${esc(cfg.hands[i])}, tecla ${esc(cfg.keys[i].toUpperCase())}" aria-pressed="false">${handIcon(i)}<kbd>${esc(cfg.keys[i].toUpperCase())}</kbd><strong>${esc(cfg.laneNames[i])}</strong><small>${esc(cfg.hands[i])} · %I0.${i}</small></button>`).join('')}</div><details class="pb-pair-controls"><summary>Choques de pareja · teclas 1–6 (si están libres)</summary><p>${cfg.pairControl==='dedicated'?'Barriles combinados: usa el botón de pareja o su tecla. Dos barriles separados: pulsa los dos colores. Arduino usa entradas adicionales de aplauso.':'Simulación con cuatro pulsadores: pulsa juntos los dos guantes indicados, o usa estos botones de práctica.'}</p><div class="pb-pair-grid">${(B.PAIRS||[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]).map(([a,b],i)=>`<button data-pair="${i}" ${b>=cfg.players*2?'disabled':''} aria-pressed="false"><span style="color:${cfg.colors[a]}">${esc(cfg.laneNames[a])}</span><span class="pb-pair-link"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 12 13 6M9 5l2-2a4 4 0 0 1 6 6l-3 3M11 15l-2 2a4 4 0 0 1-6-6l3-3"/></svg></span><span style="color:${cfg.colors[b]}">${esc(cfg.laneNames[b])}</span><kbd>${i+1}</kbd></button>`).join('')}</div></details>`;}
  function canvas(preview=false){return `<div class="pb-preview"><div class="pb-preview-head"><span>${'LÍNEA DE CLASIFICACIÓN'}</span><span class="pb-live-dot">${preview?'VISTA PREVIA':'PALMAS / CHOQUES'}</span></div><div class="pb-canvas-wrap"><canvas aria-label="Banda clasificadora con objetos de colores, sensor, pistones y contenedores al ritmo"></canvas>${preview?'':'<div class="pb-gesture" id="pb-gesture" role="status" aria-live="polite"></div><div class="pb-count" id="pb-count"></div><div class="pb-verdict" id="pb-verdict" role="status" aria-live="polite"></div>'}</div><div class="pb-preview-foot"><span>01 · DETECTAR</span><span>02 · PULSAR</span><span>03 · VALIDAR EN LADDER</span></div></div>`;}
  function viewSelect(){return `<select id="pb-presentation" class="pb-full-controls" aria-label="Vista en pantalla completa">${layouts.filter(([id])=>gameLayouts.includes(id)).map(([id,name])=>`<option value="${id}" ${id===presentation?'selected':''}>${name}</option>`).join('')}</select><button id="pb-full-io" class="pb-full-controls pb-icon-button" aria-label="Mostrar u ocultar E/S" title="Mostrar u ocultar E/S" aria-pressed="${workspace.classList.contains('palm-full-io')}">E/S</button>`;}
  function playerAssignment(){return `<p id="pb-player-name-error" class="pb-inline-error" role="status">${esc(B.playerNameError(cfg.playerNames,cfg.players))}</p><div class="pb-player-names" aria-describedby="pb-player-name-error">${Array.from({length:cfg.players},(_,player)=>`<label>Jugador ${player+1}<input data-cfg="playerNames.${player}" value="${esc(cfg.playerNames[player])}" maxlength="60"><span class="pb-player-gloves">${[player*2,player*2+1].map(i=>`<span><i style="background:${cfg.colors[i]}"></i>${esc(cfg.laneNames[i])} <kbd>${esc(cfg.keys[i].toUpperCase())}</kbd></span>`).join('')}</span></label>`).join('')}</div><p class="pb-player-mode-note">${isPinata()?'Una persona golpea los tres botones con el mismo palo.':cfg.players===1?'Una persona, dos guantes: palmas en mesa y aplauso entre tus manos.':'Dos personas, dos guantes cada una: palmas en mesa y aplausos cooperativos.'}</p>`;}
  function lossSettings(){const l=cfg.levels[levelIndex];return cfg.goalMode==='score'?{mode:'points',limit:l.lossPoints,label:'Margen de pérdida · puntos',hint:`Cada fallo consume ${l.errorPoints} puntos del margen; no resta los puntos ganados.`,max:10000000}:cfg.goalMode==='infinite'?{mode:'streak',limit:l.lives,label:'Errores consecutivos para perder',hint:'Un acierto (BIEN o PERFECTO) reinicia la racha de errores.',max:999}:{mode:'perfects',limit:l.lives,label:'Margen de PERFECTOS · fallos',hint:'Cada error consume 1 unidad del margen. BIEN es válido: no consume margen ni suma PERFECTO.',max:999};}
  function livesControl(compact=false){
    const loss=lossSettings(),l=cfg.levels[levelIndex];
    return `<div class="pb-run-controls"><div class="pb-lives-bar ${compact?'is-compact':''}" role="group" aria-label="Presupuesto de penalización"><label class="pb-lives-field" for="pb-home-lives"><span>${loss.label}</span><input id="pb-home-lives" name="pb_lives" type="number" min="1" max="${loss.max}" step="1" inputmode="numeric" value="${loss.limit}" aria-describedby="pb-lives-hint"></label>${loss.mode==='points'?`<label class="pb-loss-penalty" for="pb-home-error-points">Puntos por error<input id="pb-home-error-points" type="number" min="1" max="10000000" step="1" inputmode="numeric" value="${l.errorPoints}"></label>`:`<div class="pb-lives-presets" role="group" aria-label="Valores rápidos del margen">${[3,5,8,10].map(n=>`<button type="button" data-lives-preset="${n}" aria-pressed="${loss.limit===n}">${n}</button>`).join('')}</div>`}<small id="pb-lives-hint">${loss.hint}</small></div><div class="pb-perfects-control"><label for="pb-home-goal-mode">Final de partida<select id="pb-home-goal-mode"><option value="perfect" ${cfg.goalMode==='perfect'?'selected':''}>Ganar por PERFECTOS</option><option value="score" ${cfg.goalMode==='score'?'selected':''}>Ganar por puntos</option><option value="infinite" ${cfg.goalMode==='infinite'?'selected':''}>Infinito</option></select></label><label for="pb-home-perfect-target" ${cfg.goalMode!=='perfect'?'hidden':''}>PERFECTOS para GANAR<input id="pb-home-perfect-target" type="number" min="1" max="999" step="1" inputmode="numeric" value="${l.perfectTarget}"></label><label for="pb-home-score-target" ${cfg.goalMode!=='score'?'hidden':''}>Puntos para GANAR<input id="pb-home-score-target" type="number" min="1" max="10000000" step="1" inputmode="numeric" value="${l.scoreTarget}"></label><small id="pb-perfect-target-hint">${cfg.goalMode==='infinite'?'Sin meta final: pierde al alcanzar la racha de errores configurada. GANAR permanece en 0.':cfg.finishOnGoal?'La partida termina al alcanzar la meta. GANAR queda en 1.':'Meta del archivo anterior; continúa tras GANAR. Elige un modo para terminar al cumplirla.'}</small></div></div>`;
  }
  function home(){
    if(presentation!=='cabinet'&&presentation!=='focus')return dockHome();
    return `<section class="pb-start-screen"><div class="pb-start-main"><div class="pb-start-title"><span class="pb-wordmark-symbol">${mark}</span><h1 id="pb-title">${esc(cfg.title)}</h1><p>${esc(cfg.subtitle)}</p></div><div class="pb-home-art">${canvas(true)}</div><div class="pb-start-bottom"><p>${cfg.edition==='drums'?'Completa el ritmo con los bongós y toca los dos colores de la pieza combinada para disparar el <strong>bombo profundo</strong>.':isPinata()?'Una piñata, un palo y tres botones. Para la pieza bicolor, golpea <strong>Combinado</strong>.':'Tú completas la batería al acertar. Dos cajas separadas = <strong>palmas en mesa</strong>; color combinado = <strong>aplaudir</strong>.'}</p><div class="pb-start-choices"><div class="pb-segmented" role="group" aria-label="Número de jugadores">${cfg.playersLocked?`<span class="pb-locked-mode">${isPinata()?'1 jugador · 3 botones':cfg.players===1?'1 jugador · 2 guantes':'2 jugadores · 4 guantes'}</span>`:[1,2].map(n=>`<button data-players="${n}" aria-pressed="${cfg.players===n}">${n} jugador${n===2?'es':''}</button>`).join('')}</div><button class="pb-primary pb-launch" id="pb-play">JUGAR <span>${ico('arrow-right')}</span></button></div>${playerAssignment()}${livesControl()}<div class="pb-home-links"><button data-nav="program">${ico('book')} Programar el juego</button><button data-nav="signals">Nombres y señales</button><button data-nav="connection">${ico('plug')} ${cfg.inputMode==='usb'?'Guantes Arduino':'Teclado / guantes'}</button></div></div></div><aside class="pb-home-ranking"><div class="pb-ranking-title"><span>LA CABINA</span><h2>TOP <b>6</b></h2><p id="pb-home-rank-meta">${cfg.players} jugador${cfg.players===2?'es':''} · ${lossSettings().limit} ${cfg.goalMode==='score'?'puntos de margen':cfg.goalMode==='infinite'?'errores consecutivos':'fallos de margen'} · ${esc(cfg.levels[levelIndex].difficulty==='beginner'?'Inicio suave':cfg.levels[levelIndex].name)}</p></div><ol id="pb-home-top6" class="pb-six-list"><li class="pb-rank-empty">Carga tus marcas…</li></ol><button class="pb-text-button" data-nav="ranking">Ver resultados ${ico('arrow-right')}</button><div class="pb-home-tip"><span>${ico('info')}</span><p>Ritmo en orden ascendente.<br>Las cajas falladas se apachurran al final.</p></div></aside></section>`;
  }
  function dockHome(){return `<section class="pb-dock-start"><header><div><h1 id="pb-title">${esc(cfg.title)}</h1><p>Mira el Ladder, opera la planta y comprueba la clasificación.</p></div><button class="pb-primary" id="pb-play">Probar mi programa ${ico('play')}</button></header>${canvas(true)}${livesControl(true)}<div class="pb-dock-explainer">${isPinata()?`<span><code>%I0.0 · %I0.1 · ${B.PINATA_COMBINED}</code> Amarillo, rojo y combinado</span>`:'<span><code>%I0.0–3</code> Tus guantes</span>'}<span><code>%I0.4–7</code> Detector</span><span><code>%Q0.0–3</code> Pistones</span></div><button class="pb-text-button" data-nav="help">Entender las señales ${ico('arrow-right')}</button></section>`;}
  function goalProgress(){return cfg.goalMode==='infinite'?String(game?.stats.perfect||0):cfg.goalMode==='score'?`${game?.stats.score||0}/${game?.level.scoreTarget||cfg.levels[levelIndex].scoreTarget}`:`${game?.stats.perfect||0}/${game?.level.perfectTarget||cfg.levels[levelIndex].perfectTarget}`;}
  const hud=()=>`<div class="pb-score-strip"><div><small>PUNTOS</small><b data-stat="score">${game?.stats.score||0}</b></div><div><small>COMBO</small><b data-stat="combo">${game?.stats.combo||0}</b><em id="pb-mult" class="pb-mult-badge">1×</em></div><div class="pb-perfect-stat"><small>${cfg.goalMode==='score'?'META PUNTOS':cfg.goalMode==='infinite'?'PERFECTOS · ∞':'PERFECTOS'}</small><b id="pb-perfect-progress">${goalProgress()}</b></div><div class="pb-life-stat"><small>${cfg.goalMode==='score'?'MARGEN PT':'MARGEN'}</small><b data-stat="lives">${game?.stats.lives||0}</b></div><div class="pb-jam-stat"><small>${cfg.goalMode==='infinite'?'RACHA':'PENALIZACIÓN'}</small><b id="pb-jam-count">${game?.lossProgress().used||0}/${game?.lossProgress().limit||lossSettings().limit}</b></div></div>`;
  function playView(){return `<section class="pb-game"><h2 id="pb-title" class="sr-only">${esc(cfg.title)} · Partida</h2>${canvas()}<div class="pb-live-caption"><span id="pb-stage"></span><span id="pb-pattern"></span><span id="pb-personal-best"></span></div><div class="pb-touch-dock">${controls()}</div>${game?.state==='paused'?`<div class="pb-state-overlay"><div class="pb-pause-panel"><span class="pb-overline">EL TIEMPO ESTÁ DETENIDO</span><h2>En pausa.</h2><p>Toma aire. La partida sigue aquí.</p><button class="pb-primary" id="pb-resume">Continuar ${ico('play')}</button><div class="pb-pause-actions"><button id="pb-overlay-retry">Reintentar</button><button id="pb-finish">Terminar y guardar</button></div><button class="pb-text-button" data-nav="help">Ver señales y Ladder</button></div></div>`:''}</section>`;}
  function feedbackNotice(){
    const conflicts=B.feedbackCoilConflicts(project);
    if(!conflicts.length)return '';
    const names=conflicts.map(a=>`<span><code>${a}</code> ${esc(project.tablaMapeo[a]?.nombre||'')}</span>`);
    return `<aside class="pb-feedback-warning" aria-label="Salidas con bobinas repetidas"><strong>Revisa las bobinas repetidas</strong><div>${names.join('')}</div><p>La última escritura del ciclo decide el valor final de cada salida. Usa una sola bobina normal por LED o vibrador y reúne las condiciones con ramas en paralelo (O). Para un pulso de victoria o derrota, conecta el contacto del temporizador TP a una de esas ramas.</p></aside>`;
  }
  function result(){const st=game.stats,pass=game.state==='complete';return `<section class="pb-result"><div class="pb-result-mark">${mark}</div><p class="pb-overline">${pass?'EJERCICIO COMPLETADO':'TU ÚLTIMO RITMO'}</p><h1 id="pb-title">${pass?'Bien conectado.':'Una más.'}</h1><div class="pb-result-score">${st.score.toLocaleString('es-MX')}<small>PUNTOS</small></div><div class="pb-result-metrics"><span><b>${st.hits}</b> aciertos</span><span><b>${st.maxCombo}</b> combo máximo</span><span><b>${st.precision.toFixed(0)}%</b> precisión</span><span><b>${game.lossProgress().used}/${game.lossProgress().limit}</b> ${game.lossProgress().unit} de penalización</span></div><p class="pb-result-reason">${esc(game.lastError||'Cada intento es una secuencia nueva.')}</p>${feedbackNotice()}<button class="pb-primary pb-launch" id="pb-retry">OTRA PARTIDA ${ico('arrow-right')}</button><button class="pb-text-button" data-nav="home">Volver al inicio</button><details class="pb-result-detail"><summary>Ver qué ocurrió</summary><p>${esc(game.lastError||'Consulta las señales para observar cómo responde tu programa.')}</p><button data-nav="help">Entender la relación con Ladder</button></details><p class="pb-note">PERFECTOS: ${st.perfect}/${game.level.perfectTarget} · ${st.perfect>=game.level.perfectTarget?'Objetivo cumplido':'Objetivo pendiente'}</p><p id="pb-result-saved" class="pb-note">${recordState==='saved'?'Marca guardada en este navegador.':'Guardando marca…'}</p></section>`;}
  function teacher(){const l=cfg.levels[levelIndex];return `<section class="pb-section"><h2 id="pb-title">Tu cabina, tus reglas</h2><p>Personaliza el tablero y el sonido. Abre sólo el apartado que necesites. El programa se construye en Programar.</p><div class="pb-quick-settings"><button data-nav="program">Construir mi programa</button><button id="pb-drum-preview">Escuchar batería</button><button type="button" id="pb-haptic-preview">⚡ Probar vibración háptica</button><span>Bombo · caja · toms · hi-hat · ride · crash · motores de vibración</span></div><div class="pb-config-actions"><button id="pb-save" class="pb-primary">Guardar configuración</button><button id="pb-config-export">Exportar configuración</button><label>Importar configuración<input id="pb-config-import" type="file" accept="application/json,.json"></label></div><div class="pb-live-preview pb-canvas-wrap"><canvas aria-label="Vista previa de los colores"></canvas></div><details><summary>Identidad y pantalla de inicio</summary><div class="pb-grid">${input('Nombre del juego','title',cfg.title,'text','maxlength="60"')}${input('Subtítulo','subtitle',cfg.subtitle,'text','maxlength="100"')}${select('Tablero','style',[['conveyor','Banda industrial'],['neon','Banda iluminada']],cfg.style)}${select('Controles','inputMode',[['keyboard','Teclado y pantalla'],['touch','Pantalla táctil'],['usb','Arduino USB'],['mixed','Teclado + Arduino']],cfg.inputMode)}${select('Tema','theme',[['midnight','Midnight · grafito'],['ocean','Ocean · petróleo'],['ember','Ember · cobre']],cfg.theme)}${input('Bienvenida','welcome',cfg.welcome,'text','maxlength="220"')}${select('Tipografía','font',[['manrope','Manrope'],['mono','IBM Plex Mono'],['system','Sistema']],cfg.font)}${select('Botones','buttonStyle',[['solid','Sólidos'],['outline','Contorno'],['round','Redondeados']],cfg.buttonStyle)}<label class="wide">Instrucciones previas<textarea data-cfg="instructions" maxlength="1000">${esc(cfg.instructions)}</textarea></label><label>Logo local<input data-image="logoId" type="file" accept="image/png,image/jpeg,image/webp"></label><label>Fondo local<input data-image="backgroundId" type="file" accept="image/png,image/jpeg,image/webp"></label>${check('Fondo animado','animatedBackground',cfg.animatedBackground)}${check('Movimiento y partículas','motion',cfg.motion)}${check('Efectos de impacto','effects',cfg.effects)}${check('Animación de entrada','entranceMotion',cfg.entranceMotion)}</div><button id="pb-clear-images">Restaurar imágenes</button></details>${songSetting()}${clapSetting()}<details><summary>Guantes, teclas y paleta</summary><p>Las identidades %I0.0–%I0.3 son permanentes. Cambia el texto de cada mano para reasignar los puestos.</p><div class="pb-grid four">${cfg.colors.map((c,i)=>`<div><label>Guante ${i+1} · %I0.${i}<span class="pb-color-row"><input data-cfg="colors.${i}" type="color" value="${c}" aria-label="Color del guante ${i+1}"><input data-cfg="colors.${i}" value="${c}" pattern="#[0-9a-fA-F]{6}" maxlength="7" aria-label="HEX del guante ${i+1}"></span></label><div class="pb-grid" style="grid-template-columns:1fr">${input('Nombre visible',`laneNames.${i}`,cfg.laneNames[i],'text','maxlength="40"')}${input('Jugador y mano',`hands.${i}`,cfg.hands[i],'text','maxlength="50"')}${input('Tecla',`keys.${i}`,cfg.keys[i],'text','maxlength="1" pattern="[a-zA-Z0-9]"')}${input('Carril',`laneColors.${i}`,cfg.laneColors[i],'color')}${input('Caja',`boxColors.${i}`,cfg.boxColors[i],'color')}${input('Impacto',`impactColors.${i}`,cfg.impactColors?.[i]||c,'color')}</div></div>`).join('')}</div><div class="pb-grid">${input('Haz del detector','detectorColor',cfg.detectorColor,'color')}${input('Acierto','successColor',cfg.successColor||cfg.hitColor,'color')}${input('Error','errorColor',cfg.errorColor,'color')}</div><button id="pb-colors-reset">Restaurar colores</button></details><details><summary>Ritmo infinito y reglas de puntuación</summary><p>El modo infinito repite motivos, rompe la expectativa con síncopas y aumenta BPM, densidad, combinaciones y velocidad. Elige una meta de PERFECTOS, una meta de puntos o juega en infinito hasta perder las vidas.</p>${select('Final de partida','goalMode',[['perfect','Ganar por PERFECTOS'],['score','Ganar por puntos'],['infinite','Infinito']],cfg.goalMode)}<p class="pb-note">${cfg.pairControl==='dedicated'?'Aplauso separado activado: usa el control de pareja para los barriles combinados.':'Los choques usan los mismos cuatro pulsadores. No hay entradas de pareja adicionales.'}</p><div class="pb-config-actions"><label>Reto que se edita<select id="pb-level">${selectOptions(cfg.levels.map((x,i)=>[i,x.name]),levelIndex)}</select></label><button id="pb-add-level">Agregar nivel</button><button id="pb-remove-level" ${cfg.levels.length<2?'disabled':''}>Eliminar este nivel</button></div><div class="pb-grid">${input('Nombre del nivel',`levels.${levelIndex}.name`,l.name,'text','maxlength="100"')}${select('Dificultad',`levels.${levelIndex}.difficulty`,[['beginner','Principiante'],['intermediate','Intermedio'],['advanced','Avanzado']],l.difficulty)}${input('BPM',`levels.${levelIndex}.bpm`,l.bpm,'number','min="40" max="240"')}${input('Duración del ejercicio finito (segundos)',`levels.${levelIndex}.duration`,l.duration,'number','min="4" max="600"')}${input('Notas por pulso',`levels.${levelIndex}.density`,l.density,'number','min="0.25" max="4" step="0.25"')}${input('Pulsos por compás',`levels.${levelIndex}.beatsPerBar`,l.beatsPerBar,'number','min="2" max="12"')}${input('Velocidad visual',`levels.${levelIndex}.speed`,l.speed,'number','min="0.3" max="4" step="0.1"')}${input('Ventana ± ms',`levels.${levelIndex}.windowMs`,l.windowMs,'number','min="40" max="500"')}${input('Separación entre guantes (ms)',`levels.${levelIndex}.syncMs`,l.syncMs,'number','min="20" max="300"')}${input('Margen de fallos / racha infinita',`levels.${levelIndex}.lives`,l.lives,'number','min="1" max="999" inputmode="numeric"')}${input('Margen para perder por puntos',`levels.${levelIndex}.lossPoints`,l.lossPoints,'number','min="1" max="10000000"')}${input('Puntos de penalización por error',`levels.${levelIndex}.errorPoints`,l.errorPoints,'number','min="1" max="10000000"')}${input('Perfectos para GANAR',`levels.${levelIndex}.perfectTarget`,l.perfectTarget,'number','min="1" max="999" step="1" inputmode="numeric"')}${input('Puntos para GANAR',`levels.${levelIndex}.scoreTarget`,l.scoreTarget,'number','min="1" max="10000000" step="1" inputmode="numeric"')}${select('Tema del nivel',`levels.${levelIndex}.theme`,[['midnight','Midnight'],['ocean','Ocean'],['ember','Ember']],l.theme)}${input('Perfect (puntos)','scoring.perfect',cfg.scoring.perfect,'number','min="1" max="10000"')}${input('Good (puntos)','scoring.good',cfg.scoring.good,'number','min="1" max="10000"')}${input('Aumentar multiplicador cada N aciertos','scoring.comboStep',cfg.scoring.comboStep,'number','min="1" max="100"')}</div>${chartEditor()}</details><details><summary>Audio, efectos y calibración</summary><p>Música de este nivel: <b id="pb-song-name">${esc(l.musicName)}</b>. Indica el BPM real de tu canción; no se detecta automáticamente.</p><div class="pb-grid"><label>Agregar música · MP3, WAV u OGG (máx. 40 MB)<input id="pb-music" type="file" accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg"></label>${input('Desplazamiento inicial (ms)',`levels.${levelIndex}.offsetMs`,l.offsetMs,'number','min="-10000" max="60000"')}${input('Compensación de latencia (ms)','latencyMs',cfg.latencyMs,'number','min="-250" max="250"')}${input('Antirrebote (ms)','debounceMs',cfg.debounceMs,'number','min="0" max="80"')}${input('Volumen de música','musicVolume',cfg.musicVolume,'range','min="0" max="1" step="0.01"')}${input('Volumen de efectos','sfxVolume',cfg.sfxVolume,'range','min="0" max="1" step="0.01"')}${input('Volumen de voz / cuenta','voiceVolume',cfg.voiceVolume,'range','min="0" max="1" step="0.01"')}${input('Equipo escolar','team',cfg.team,'text','maxlength="80"')}${input('Grupo','group',cfg.group,'text','maxlength="50"')}</div><div class="pb-config-actions"><button id="pb-audio-preview">Escuchar</button><button id="pb-audio-pause">Pausar música</button><button id="pb-original">Usar Pulso original</button><button id="pb-calibrate">Iniciar calibración</button><button id="pb-tap" disabled>Marcar pulso · 0/8</button></div><p id="pb-calibration-result" class="pb-note">Escucha y marca ocho pulsos. El resultado es una estimación de respuesta humana + salida de audio; se puede ajustar manualmente.</p><div class="pb-grid"><label>Efecto a reemplazar<select id="pb-effect">${selectOptions(M.EFFECTS.map(x=>[x,x]),'perfect')}</select></label><label>Audio del efecto<input id="pb-effect-file" type="file" accept="audio/mpeg,audio/wav,audio/ogg"></label><div class="pb-config-actions"><button id="pb-effect-preview">Escuchar efecto</button><button id="pb-effect-reset">Restaurar efecto</button></div></div><p class="pb-note">Las canciones, efectos e imágenes se guardan en IndexedDB de este origen. Al cambiar de equipo o dominio se deben cargar de nuevo. Exportar configuración no incluye medios grandes.</p></details><div class="pb-config-actions"><button id="pb-save-bottom" class="pb-primary">Guardar configuración</button><button data-nav="home">Volver al juego</button></div></section>`;}
  function programView(){const count=cfg.players*2,colors=Array.from({length:count},(_,i)=>i),options=(kind)=>'<option value="">Elige el color…</option>'+colors.map(i=>`<option value="${kind==='glove'?B.IO.gloves[i]:kind==='detector'?B.IO.detectors[i]:B.IO.pistons[i]}">${esc(cfg.laneNames[i])}</option>`).join('');return `<section class="pb-section pb-program"><span class="pb-overline">UNA REGLA POR COLOR</span><h1 id="pb-title">Clasifica con ${count+(cfg.combinedPiston?1:0)} circuitos.</h1><p>${isPinata()?'Golpea el botón del color de la piñata que llega al detector. Si tiene dos colores, usa el botón Combinado.':'Imagina un objeto rojo frente al detector. Si pulsas rojo, tu circuito activa el pistón rojo y lo envía a su caja. En mesa, cada mano tiene su propia banda y su pieza. En un aplauso, los dos colores aparecen combinados.'} ${isPinata()?(cfg.combinedPiston?'Con el pistón combinado, usa COMBINADO y DETECTOR_COMBINADO en serie.':'La entrada COMBINADO permite reutilizar tus dos circuitos de color.') : cfg.combinedPiston?'El barril de aplauso usa PISTON_COMBINADO; las piezas separadas usan sus pistones de color.':'Los pistones correspondientes actúan juntos.'}</p>${feedbackNotice()}<div class="pb-sorter-rule"><label>SI se pulsa<select id="pb-rule-glove">${options('glove')}</select></label><b>Y</b><label>el detector ve<select id="pb-rule-detector">${options('detector')}</select></label><b>→</b><label>activar pistón<select id="pb-rule-piston">${options('piston')}</select></label></div><div class="pb-rule-preview"><span>Contacto</span>${LadderGeometry.symbolSvg('contacto_no')}<b>—</b>${LadderGeometry.symbolSvg('contacto_no')}<b>—</b>${LadderGeometry.symbolSvg('bobina')}<span>Bobina</span></div><button class="pb-primary" id="pb-rule-add">Añadir este circuito a mi Ladder</button><p id="pb-rule-status" role="status">Repite para cada color de tu proyecto. El asistente sólo añade la regla que elijas.</p>${cfg.combinedPiston?`<section class="pb-combined-rule"><h2>Pistón de la banda combinada</h2><p>${isPinata()?'La piñata bicolor activa su detector y se clasifica con este pistón.':'Para el barril combinado, la bobina nueva sustituye a los pistones de color. Las piezas separadas siguen usando los circuitos de arriba.'}</p><p><code>${isPinata()?`COMBINADO ${B.PINATA_COMBINED}`:`APLAUSO ${B.IO.clap}`}</code> + <code>DETECTOR_COMBINADO ${B.IO.combinedDetector}</code> → <code>PISTON_COMBINADO ${B.IO.combinedPiston}</code></p><button type="button" id="pb-combined-rule">Añadir este circuito combinado a mi Ladder</button><small>Se añade sólo al pulsar este botón. Puedes construirlo manualmente con dos contactos y una bobina; no hace falta otro pin físico para el cilindro virtual.</small></section>`:''}<div class="pb-program-steps"><article><span>01 · OBJETO</span><h2>El detector es virtual.</h2><p>La banda y el sensor pertenecen al juego. Cada detector vale 1 sólo mientras el objeto está en su zona. No consume entradas de Arduino.</p><button data-nav="help">Ver las señales</button></article><article><span>02 · TU CIRCUITO</span><h2>Dos contactos y una bobina.</h2><p>Tu programa contiene sólo la relación pulsador + detector → pistón. No necesitas marcas, temporizadores, pulsos ni código para iniciar o reiniciar.</p><button data-learning-workspace>Ver mis circuitos en Ladder</button><button id="pb-build-circuit">Abrir editor de circuitos completo</button></article><article><span>03 · CLASIFICAR</span><h2>Prueba la línea.</h2><p>El juego controla los errores, el ritmo y las combinaciones. Pulsar antes de que llegue un objeto cuenta como error; mantener un pulsador no clasifica objetos nuevos.</p><button data-nav="diagnostics">Comprobar mi Ladder</button><button data-nav="connection">Pulsadores, LEDs y vibradores</button></article></div><div class="pb-mode-contract"><b>Un archivo para 1 jugador y otro para 2.</b><p>Una persona programa 2 colores, dos personas programan 4. El modo se elige fuera del Ladder y cada proyecto guarda sus propios circuitos.</p></div><h2>Amplía la señalización</h2><p>ACIERTO (%Q3.2) y ERROR (%Q3.3) entregan pulsos de 150 ms. GANAR (%Q3.0) y PERDER (%Q3.1) conservan el resultado. Léelos como contactos; por ejemplo, ACIERTO → TP → VIBRADOR. Una bobina en un LED o vibrador sustituye su control automático.</p><button id="pb-feedback-builder">Crear una regla de señalización</button></section>`;}
  function chartEditor(){const notes=cfg.levels[levelIndex].notes||[];return `<div class="pb-chart-editor"><h3>Diseña una secuencia con colores</h3><p>Selecciona las manos, el tipo de gesto y el tiempo. Sin secuencia propia, el juego crea patrones nuevos automáticamente.</p><div class="pb-chart-pads">${cfg.colors.slice(0,cfg.players*2).map((c,i)=>`<button type="button" data-chart-lane="${i}" aria-pressed="${chartDraft.lanes.includes(i)}" style="--lane:${c}">${handIcon(i)}${esc(cfg.laneNames[i])}</button>`).join('')}</div><div class="pb-grid"><label>Gesto<select id="pb-chart-gesture"><option value="clap">Palma / simultáneas</option><option value="pair" ${chartDraft.gesture==='pair'?'selected':''}>Choque de dos colores</option></select></label><label>Tiempo (pulsos desde el comienzo)<input id="pb-chart-beat" type="number" min="0" step="0.25" value="${chartDraft.beat}"></label></div><div class="pb-config-actions"><button id="pb-chart-add">Añadir gesto</button><button id="pb-chart-auto">Usar secuencia automática</button></div><ol class="pb-chart-list">${notes.map((n,i)=>`<li><span>${n.beat} · ${n.gesture==='pair'?'Choque':'Palma'} · ${n.lanes.map(l=>esc(cfg.laneNames[l])).join(' + ')}</span><button data-chart-remove="${i}" aria-label="Quitar gesto ${i+1}">×</button></li>`).join('')||'<li>Automática: una partida diferente en cada intento.</li>'}</ol></div>`;}
  function technicalHelp(){return `<section class="pb-section"><h2 id="pb-title">Mapa sencillo de la línea</h2><p>Entradas físicas: pulsadores. Entradas virtuales: detectores de color. Salidas del alumno: pistones virtuales. LED y vibradores son salidas físicas personalizables de la cabina. Las referencias virtuales %I/%Q del juego no son memorias: las memorias internas usan %M.</p>${signalTable()}<div class="pb-config-actions"><button data-nav="program">Construir mis circuitos</button><button id="pb-download-starter">Descargar mi actividad vacía</button><button data-nav="diagnostics">Ver señales 0 / 1</button></div></section>`;}
  function help(){return `<section class="pb-section pb-learn"><div class="pb-section-heading"><span class="pb-overline">UNA BANDA · UN DETECTOR · TU LÓGICA</span><h1 id="pb-title">Del color al pistón.</h1><p>Un objeto recorre la banda. El sensor lee sus colores y tu programa decide si el pulsador correcto acciona su pistón.</p></div><div class="pb-learning-path"><article><span class="pb-step-number">01</span><h3>${isPinata()?'Golpea un botón':'Pulsa un guante'}</h3><p>${isPinata()?`Amarillo y rojo tienen sus propios pulsadores. Una piñata bicolor se rompe con el botón Combinado (<code>${B.PINATA_COMBINED}</code>).`:'Su entrada pasa a 1. El LED físico del mismo color se enciende aunque la respuesta sea incorrecta.'}</p><div class="pb-learn-hands">${cfg.colors.slice(0,cfg.players*2).map((c,i)=>`<button data-learn-input="${i}" style="--lane:${c}">${handIcon(i)}<span>${esc(cfg.laneNames[i])}</span><code>${B.IO.gloves[i]}</code><b data-learn-bit="${B.IO.gloves[i]}">0</b></button>`).join('')}</div><small>${isPinata()?(cfg.combinedPiston?'Añade el circuito COMBINADO + DETECTOR_COMBINADO para accionar PISTON_COMBINADO.':'El tercer botón usa tus circuitos de amarillo y rojo para clasificar la piñata bicolor.'):cfg.combinedPiston?'Pistón combinado activado: añade el circuito de aplauso + detector combinado → pistón combinado.':cfg.pairControl==='dedicated'?'Aplauso separado añade controles de pareja. Esos controles activan los dos colores lógicos; no necesitas más circuitos.':'En Arduino son los únicos pulsadores físicos.'} El detector de pantalla no ocupa un pin.</small></article><article><span class="pb-step-number">02</span><h3>Lee el objeto</h3><p>El sensor activa los colores presentes sólo dentro de la zona de lectura. ${isPinata()?(cfg.combinedPiston?'La piñata bicolor activa DETECTOR_COMBINADO.':'La piñata bicolor activa ambos detectores de color.'):(cfg.combinedPiston?'Un barril de aplauso activa DETECTOR_COMBINADO; los detectores de color quedan en 0 para ese objeto.':'Un aplauso activa los dos colores combinados;')+' piezas independientes de mesa activan sus colores al llegar juntas.'}</p><div class="pb-learn-signals">${cfg.colors.slice(0,cfg.players*2).map((c,i)=>`<div><i style="background:${c}"></i><span>${esc(cfg.laneNames[i])}</span><code>${B.IO.detectors[i]}</code><b data-learn-bit="${B.IO.detectors[i]}">0</b></div>`).join('')}</div></article><article><span class="pb-step-number">03</span><h3>Acciona su pistón</h3><p>Une dos contactos en serie: pulsador del color Y detector del mismo color. Termina con la bobina de su pistón.</p><div class="pb-program-pieces">${LadderGeometry.symbolSvg('contacto_no')}${LadderGeometry.symbolSvg('contacto_no')}${LadderGeometry.symbolSvg('bobina')}</div><div class="pb-learn-signals">${cfg.colors.slice(0,cfg.players*2).map((c,i)=>`<div><span>${esc(cfg.laneNames[i])}</span><code>${B.IO.pistons[i]}</code><b data-learn-bit="${B.IO.pistons[i]}">0</b></div>`).join('')}</div><small>Inicio, reset, vidas y modo de jugadores los resuelve el juego, fuera de tu programa.</small></article></div><div class="pb-learn-actions"><button class="pb-primary" data-nav="program">Crear mis ${cfg.players*2+(cfg.combinedPiston?1:0)} circuitos</button><button data-nav="connection">Conectar Arduino</button><button data-learning-workspace>Ver Ladder + línea</button></div><div class="pb-mode-contract"><b>Dos programas separados.</b><p>Un archivo para 1 jugador con dos circuitos, otro para 2 jugadores con cuatro. Cada archivo guarda su modalidad; no programes un selector de jugadores.</p></div><details><summary>Mapa de señales y actividad</summary>${technicalHelp().replace('id="pb-title"','id="pb-technical-title"')}</details><p class="pb-note">Una palma es un pulsador. ${cfg.pairControl==='dedicated'?'Palmas simultáneas usan sus dos pulsadores; un aplauso usa su control de pareja independiente.':'Palmas simultáneas o choque de colores usan esos pulsadores juntos.'} Con cuatro contactos no se mide contacto físico entre guantes. Un aplauso combina los dos colores en una pieza. Manos a la mesa muestra una pieza por color, en bandas distintas, que llegan exactamente juntas al detector.</p></section>`;}
  function pinataWiring(pinFor){
    if(!isPinata()||!cfg.combinedPiston)return '';
    const settings=project.recreation.palmBeat;
    const signals=B.pinataHardware(settings);
    const [detector,piston,notice]=signals.map(s=>esc(project.tablaMapeo[s.address]?.nombre||s.name));
    const applied=settings.combinedPiston;
    return `<section class="pb-haptic-guide" id="pb-pinata-arduino"><h3>Combinado físico</h3>
      ${applied?`<div class="pb-wire-map">${signals.map(s=>`<div><span>${s.label}<code>${s.address||'Sin dirección libre'} · ${esc(project.tablaMapeo[s.address]?.nombre||s.name)}</code><small>${s.address?project.tablaMapeo[s.address]?.pin==null?'Pin propuesto · '+esc(pinFor(s.address)):esc(LadderProject.pinBinding(project,s.address)):'Libera una dirección de este tipo en E/S'}</small></span>${s.address?`<b data-bit="${s.address}">0</b>`:''}</div>`).join('')}</div>`:'<p>Usa «Preparar mapa compatible» para guardar el ajuste y revisar los pines sugeridos.</p>'}
      <ol>
        <li>Revisa el mapa y pulsa Aplicar. Con «A GND», conecta el tercer botón y el contacto seco del sensor entre sus pines y GND. Conecta la salida del pistón a su controlador.</li>
        <li>En Ladder, combina un flanco de <code>COMBINADO</code> con <code>${detector}</code> y usa un TP para pulsar <code>${piston}</code>. Ajusta el tiempo del TP según el actuador.</li>
        <li>Para avisar a otro circuito cuando pase una pieza bicolor en pantalla, usa el contacto <code>DETECTOR_COMBINADO</code> para controlar <code>${notice}</code>.</li>
      </ol></section>`;
  }
  function connection(){const proposed=B.proposeHardwareMapping({...project,recreation:{...project.recreation,palmBeat:cfg}},LadderProject).table,pinFor=a=>proposed[a]?.pin==null?'Pendiente':LadderProject.pinBinding({...project,tablaMapeo:proposed},a);return `<section class="pb-section pb-connect"><div class="pb-section-heading"><span class="pb-overline">ARDUINO · ${isPinata()?'3 ENTRADAS · 1 PIÑATA':`4 ENTRADAS + 8 SALIDAS${cfg.pairControl==='dedicated'?' · APLAUSOS ADICIONALES':''}`}</span><h1 id="pb-title">${isPinata()?'Cablea los tres botones.':'Guantes con luz y vibración.'}</h1><p>${isPinata()?'Conecta amarillo, rojo y combinado como tres entradas independientes. Con la configuración «A GND», conecta cada pulsador entre su pin y GND. Los LED y vibradores son opcionales.':'Cuatro pulsadores, cuatro LEDs de contacto y cuatro salidas dedicadas para vibradores ERM. La cabina da feedback automático. Si añades una bobina en el LED o vibrador, tu Ladder toma el control; puedes usar ACIERTO, ERROR y temporizadores.'}</p></div><div class="pb-input-modes">${[['keyboard','Teclado',isPinata()?[...cfg.keys.slice(0,2),B.PINATA_KEY].join(' · ').toUpperCase():'A · S · K · L'],['touch','Pantalla','Uno o varios dedos'],['usb','Arduino USB','Pulsadores, LEDs y vibradores']].map(([key,title,desc])=>`<button data-input-mode="${key}" aria-pressed="${cfg.inputMode===key}">${ico(key==='usb'?'plug':'chip')}<strong>${title}</strong><span>${desc}</span></button>`).join('')}</div>${clapSetting()}${cfg.pairControl==='dedicated'?`<section class="pb-haptic-guide"><h3>${isPinata()?'Tercer botón · Combinado':'Entradas de aplauso independientes'}</h3><p>${isPinata()?`Asigna un pin libre a Combinado. Sugerencia para tu placa: ${esc(pinFor(B.PINATA_COMBINED))}.`:'Asigna un pin libre a cada pareja que aparezca en tus patrones. En modo Arduino USB se necesitan las parejas de la secuencia; en infinito, todas las de la modalidad. LEDs y vibradores siguen siendo opcionales.'}</p><div class="pb-wire-map">${B.activePairs(cfg).map(({address,lanes})=>`<div><span>${isPinata()?'Piñata bicolor':lanes.map(i=>esc(cfg.laneNames[i])).join(' + ')}<code>${address} · ${esc(project.tablaMapeo[address]?.nombre||B.pairSymbols(cfg)[address].nombre)}</code><small>${project.tablaMapeo[address]?.pin==null?'Sin pin · asignar en E/S para Arduino':esc(LadderProject.pinBinding(project,address))}</small></span></div>`).join('')}</div></section>`:''}${pinataWiring(pinFor)}<section class="pb-wire-guide"><div><h2>${esc(LadderProject.devicesOf(project).length>1?LadderProject.devicesOf(project).map(d=>d.name).join(" + "):LadderProject.BOARDS[project.board].name)}</h2><p>Mapa propuesto con pines compatibles libres de tu proyecto. Puedes cambiarlo y añadir entradas o salidas propias. ${LadderProject.devicesOf(project).length>1?'Cada placa usa su propia tensión, indicada en E/S':'Señales de '+LadderProject.BOARDS[project.board].voltage+' V'}; control de CodeGO por USB.</p><div class="pb-board-drawing" aria-hidden="true"><span>PULSADOR → LED · VIBRADOR</span>${cfg.colors.slice(0,isPinata()?2:4).map((c,i)=>`<div><b>${esc(pinFor(B.IO.gloves[i]))}</b><i style="--lane:${c}"></i><span style="color:${c}">${esc(cfg.laneNames[i])}</span><em>${esc(pinFor(B.IO.leds[i]))} · ${esc(pinFor(B.IO.vibrators[i]))}</em></div>`).join('')}</div><button id="pb-map-uno">Preparar mapa compatible</button><small>Revisa la propuesta antes de conectar. La propuesta conserva todos tus pines ocupados y sólo completa las señales sin asignar. Cancelar conserva el proyecto.</small></div><div><h3>Salidas reales por guante</h3><div class="pb-wire-map">${B.IO.gloves.slice(0,isPinata()?2:4).map((a,i)=>{const pin=address=>project.tablaMapeo[address]?.pin==null?'Sin pin':LadderProject.pinBinding(project,address);return `<div><i style="background:${cfg.colors[i]}"></i><span>${esc(cfg.laneNames[i])}<code>${a} → ${B.IO.leds[i]} / ${B.IO.vibrators[i]}</code><small>Pulsador ${pin(a)} · LED ${pin(B.IO.leds[i])} · Vibrador ${pin(B.IO.vibrators[i])}</small></span><b data-bit="${B.IO.vibrators[i]}">0</b><button data-test-vibrator="${i}" aria-label="Probar vibrador ${esc(cfg.laneNames[i])}">Probar</button></div>`;}).join('')}</div><button class="pb-primary" id="pb-open-hardware">Conectar y verificar USB ${ico('plug')}</button><button id="pb-open-wiring">Elegir placa y pines</button></div></section><section class="pb-haptic-guide"><h3>Micromotor tipo moneda ERM</h3><p>Cada salida Q2.0–Q2.3 envía un pulso al acertar en mesa y dos pulsos cortos al aplaudir con ese guante. En planta verás un micromotor por color. Un error no deja el motor encendido; pausa, fin y cambio de proyecto cancelan los pulsos.</p><p>El GPIO controla un transistor o driver de motor; <strong>no alimentes el motor directamente desde el pin</strong>. Utiliza la tensión y corriente nominales del motor, tierra común y un diodo en paralelo al motor (cátodo al positivo de alimentación). Un LRA necesita su controlador específico.</p><a href="https://docs.arduino.cc/learn/electronics/transistor-motor-control/" target="_blank" rel="noopener">Esquema oficial de Arduino: driver y protección del motor</a><button id="pb-test-haptic">Probar vibración del teléfono</button></section><p class="pb-note">LED = pulsador presionado. Vibrador = pulso de acierto del mismo guante. Sensores y pistones de pantalla quedan sin pin. El juego requiere navegador y Firmata verificado; no es un programa autónomo de Arduino.</p><button data-nav="home">Volver al inicio</button></section>`;}
  function signalTable(live=false){return `<div class="pb-table-scroll"><table class="pb-table pb-signal-map"><thead><tr><th>Referencia y nombre</th><th>Origen / destino</th><th>Conexión Arduino</th><th>${live?'Valor':'Función'}</th></tr></thead><tbody>${Object.entries(project.tablaMapeo).map(([a,s])=>{const info=B.signalInfo(project,a),pin=info.canMapPin?(s.pin==null?'Sin pin · señal simulada':LadderProject.pinBinding(project,a)):'Sin GPIO';return `<tr data-signal-address="${esc(a)}"><td><code>${esc(a)}</code><strong>${esc(s.nombre)}</strong>${tab==='signals'?`<input data-signal-name="${a}" aria-label="Nombre de ${a}" value="${esc(s.nombre)}" maxlength="80" ${running?'disabled':''}>`:''}</td><td><span class="pb-signal-role" data-role="${info.kind}">${esc(info.label)}</span>${info.reserved?'<small>Sólo lectura · la escribe el juego</small>':''}</td><td>${esc(pin)}</td><td>${live?`<span class="pb-bit" data-bit="${a}">0</span>`:esc(info.description)}</td></tr>`;}).join('')}</tbody></table></div><p class="pb-note">%I y %Q son referencias lógicas: aquí su función indica si llegan a un GPIO real o a un elemento gráfico. Sólo %M es memoria interna. No asignes pines a detectores ni pistones virtuales.</p>`;}
  function signalsView(){return `<section class="pb-section pb-signal-section"><span class="pb-overline">NOMBRES COMPARTIDOS · LADDER Y PLANTA</span><h1 id="pb-title">Nombres y señales.</h1><p>Conecta pulsadores, LEDs y drivers de vibración al Arduino.${isPinata()?` Combinado es el tercer pulsador (${B.PINATA_COMBINED}).`:cfg.pairControl==='dedicated'?' Los aplausos usan contactos adicionales asignables en E/S.':''} El detector y el pistón pertenecen al juego: sus direcciones son referencias gráficas, no memorias ni GPIO.</p><div class="pb-signal-legend"><span>Arduino: 4 entradas + 8 salidas${cfg.pairControl==='dedicated'?' + entradas de aplauso':''}</span><span>Juego: detectores y pistones virtuales</span><span>%M: memoria interna, si la añades</span></div><form id="pb-signal-names">${signalTable(false)}<p class="pb-note">${running?'Pulsa Editar en la barra principal para modificar nombres.':'Los nombres se comparten en todas las referencias; las direcciones y el programa permanecen iguales.'}</p><button class="pb-primary" type="submit" ${running?'disabled':''}>Guardar nombres</button></form><div class="pb-config-actions"><button data-nav="connection">Ver cableado y probar vibradores</button><button data-nav="diagnostics">Comprobar mi programa</button><button data-nav="home">Volver al inicio</button></div></section>`;}
  function diagnostics(){return `<section class="pb-section"><h2 id="pb-title">El proceso, señal por señal</h2><div class="pb-grid"><div><h3>Estado</h3><p id="pb-diag-state"></p></div><div><h3>Último error</h3><p id="pb-diag-error"></p></div><div><h3>Respuesta y latencia</h3><p id="pb-diag-time"></p></div></div>${signalTable(true)}<div class="pb-config-actions"><button id="pb-check-program" class="pb-primary">Probar mi Ladder con entradas de prueba</button><button id="pb-editor">Volver al editor</button><button data-nav="play">Volver a la partida</button></div><p class="pb-note">Antes de jugar se comprueban los casos de esta misión. Este botón amplía la prueba a todas las combinaciones y usa tu programa actual y el motor real en una instancia aislada. No activa USB ni modifica el proyecto.</p><pre class="pb-test-results" id="pb-test-results"></pre></section>`;}
  function ranking(){return `<section class="pb-section"><h2 id="pb-title">TOP 6</h2><p>Las seis mejores marcas de la categoría seleccionada. Se comparan las mismas reglas, reto inicial, jugadores, controles y música. No existe ranking global en línea.</p><div class="pb-grid four"><label>Jugadores<select id="pb-filter-players"><option value="">Todos</option><option value="1">Un jugador</option><option value="2">Dos jugadores</option></select></label><label>Nivel<select id="pb-filter-level"><option value="">Todos</option>${selectOptions(cfg.levels.map(x=>[x.name,x.name]),'')}</select></label><label>Dificultad<select id="pb-filter-difficulty"><option value="">Todas</option>${selectOptions([['beginner','Principiante'],['intermediate','Intermedio'],['advanced','Avanzado']],'')}</select></label><label>Canción<input id="pb-filter-song" placeholder="Filtrar por nombre"></label></div><div class="pb-config-actions"><button id="pb-ranking-all">Histórico</button><button id="pb-ranking-day">Récords de hoy</button><button id="pb-export-json">Exportar JSON</button><button id="pb-export-csv">Exportar CSV</button><label>Importar resultados<input id="pb-record-import" type="file" accept="application/json,text/csv,.json,.csv"></label>${mode==='teacher'?'<button id="pb-clear-records">Eliminar récords</button>':''}</div><label>Categoría comparable<select id="pb-filter-category" aria-label="Categoría del top 6"></select></label><div id="pb-records"></div><p class="pb-note">Sólo se muestran seis posiciones, con la mejor marca de cada persona o equipo. Los demás resultados permanecen guardados y se incluyen en las exportaciones. Los archivos importados y el almacenamiento local son editables y no acreditan identidad ni competencia en línea.</p></section>`;}
  function applyAppearance(){
    dialog.dataset.theme=tab==='play'&&game?game.level.theme:cfg.theme;dialog.dataset.font=cfg.font;dialog.dataset.buttons=cfg.buttonStyle;dialog.classList.toggle('pb-no-motion',!cfg.motion);
    if(cfg.font==='system')dialog.style.fontFamily='system-ui,sans-serif';else dialog.style.fontFamily='';
    const bg=$p('.pb-cabinet-bg');if(bg)bg.style.backgroundImage=assets.has(cfg.backgroundId)?`url("${assets.get(cfg.backgroundId)}")`:'';
    volumes();
  }
  function render(){
    if(renderFault){renderFault=false;safeGraphics=true;}
    const keepSettings=tab==='teacher'&&dialog.dataset.tab==='teacher',openSections=keepSettings?[...dialog.querySelectorAll('details[open]>summary')].map(e=>e.textContent):[],settingsScroll=keepSettings?($p('.pb-content')?.scrollTop||0):0;
    if(!dialog.open)return;
    if(tab==='play'&&!game)tab='home';
    const inGame=tab==='play'&&game&&!['complete','gameover','idle'].includes(game.state);
    const body=tab==='home'?home():tab==='play'?(['complete','gameover'].includes(game.state)?result():playView()):tab==='teacher'?teacher():tab==='program'?programView():tab==='help'?help():tab==='connection'?connection():tab==='signals'?signalsView():tab==='diagnostics'?diagnostics():ranking();
    dialog.innerHTML=`<div class="pb-cabinet-bg" aria-hidden="true"></div><header class="pb-top ${inGame?'pb-match-top':''}"><button class="pb-brand" data-nav="home" aria-label="Inicio de Palm Beat">${mark}<span>PALM BEAT<small>CODEGO INDUSTRIAL</small></span></button>${inGame?hud():''}<div class="pb-header-actions">${tab==='home'?`<button id="pb-settings" type="button" data-settings data-clap-settings aria-label="Ajustes de Palm Beat" title="Ajustes de Palm Beat">${ico('sliders')}<span>Ajustes</span></button>`:''}${inGame?`<button class="pb-icon-button" ${!active()?'hidden':''} id="pb-pause" aria-label="${game.state==='paused'?'Reanudar':'Pausar'}" title="Pausar o continuar">${game.state==='paused'?ico('play'):'<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4v12M13 4v12" stroke="currentColor" stroke-width="3"/></svg>'}</button><button class="pb-icon-button" id="pb-retry" aria-label="Reiniciar partida" title="Reiniciar partida">${ico('rotate-ccw')}</button>`:''}${viewSelect()}<button class="pb-icon-button" id="pb-fullscreen" aria-label="Pantalla completa" title="Pantalla completa">${ico('expand')}</button><button class="pb-icon-button" id="pb-close" aria-label="Cerrar Palm Beat" title="Volver al editor">${ico('x')}</button></div><div hidden><select id="pb-mode"><option value="student">Alumno</option><option value="teacher" ${mode==='teacher'?'selected':''}>Profesor</option></select><input id="pb-volume" type="range" min="0" max="1" step=".01" value="${cfg.musicVolume}"><button id="pb-mute">Audio</button></div></header>${!['home','play'].includes(tab)?`<nav class="pb-tabs"><button data-nav="home">${ico('arrow-left')} Inicio</button>${[['program','Programar'],['help','Aprender'],['connection','Guantes'],['teacher','Ajustes'],['signals','Nombres y señales']].map(([id,name])=>`<button data-nav="${id}" aria-current="${tab===id}">${name}</button>`).join('')}</nav>`:''}<div class="pb-content">${body}</div><footer class="pb-footer"><span id="pb-status" role="status">${connected?'Guantes USB conectados':'Todo listo para practicar sin Arduino'}</span><span>${tab==='home'?'Una palma. Un pulso. Tu programa.':''}</span></footer>`;
    document.body.classList.toggle('palm-match-active',active()&&game.state!=='paused'&&dialog.open);renderIO();window.MobileShell?.refresh();
    dialog.dataset.presentation=presentation;dialog.dataset.tab=tab;dialog.dataset.edition=identityOf()?.id||'classic1';dialog.classList.toggle('pb-is-playing',!!inGame);dialog.classList.toggle('pb-touch-mode',cfg.inputMode==='touch');
    const content=$p('.pb-content');if(tab==='home'){content.tabIndex=0;content.setAttribute('role','region');content.setAttribute('aria-label','Inicio de Palm Beat y configuración de partida');}
    bind();applyAppearance();if(keepSettings){dialog.querySelectorAll('details>summary').forEach(e=>{if(openSections.includes(e.textContent))e.parentElement.open=true;});$p('.pb-content').scrollTop=settingsScroll;}if(tab==='ranking')paintRecords();if(tab==='home'){void paintHomeRank();const play=$p('#pb-play');if(play)play.disabled=!!B.playerNameError(cfg.playerNames,cfg.players);}paintLive();bindRenderer();
    if(!frame)frame=requestAnimationFrame(draw);
  }
  function bindSimpleControls(){
    const addRule=$p('#pb-rule-add');if(addRule)addRule.onclick=()=>{
      if(running)CodeGO.stopSimulation();
      const glove=$p('#pb-rule-glove').value,detector=$p('#pb-rule-detector').value,piston=$p('#pb-rule-piston').value;
      try{const rung=LadderBuilder.compile({conditions:[{address:glove},{address:detector}],type:'bobina',output:piston});mutate(()=>{project.rungs=[LadderGeometry.continuous([...project.rungs,rung])];project.recreation.palmBeat=structuredClone(cfg);},'Circuito añadido: pulsador + detector → pistón.');$p('#pb-rule-status').textContent='Circuito añadido. Compruébalo en el plano y repite para el siguiente color.';}catch(error){$p('#pb-rule-status').textContent=error.message;}
    };

    const combinedRule=$p('#pb-combined-rule');if(combinedRule)combinedRule.onclick=async()=>{try{
      if(running)CodeGO.stopSimulation();await saveConfig();
      if(B.programmedOutputs(project).has(B.IO.combinedPiston))return status('Tu Ladder ya tiene una bobina del pistón combinado. Revísala en el editor; no se añadió un duplicado.');
      const rung=LadderBuilder.compile({conditions:[{address:isPinata()?B.PINATA_COMBINED:B.IO.clap},{address:B.IO.combinedDetector}],type:'bobina',output:B.IO.combinedPiston});
      mutate(()=>{project.rungs=[LadderGeometry.continuous([...project.rungs,rung])];},'Circuito del pistón combinado añadido.');status(`Circuito añadido: ${isPinata()?'COMBINADO':'APLAUSO'} + DETECTOR_COMBINADO → PISTON_COMBINADO.`);
    }catch(error){notifyError(error);}};
    const openBuilder=$p('#pb-build-circuit');if(openBuilder)openBuilder.onclick=()=>{window.LadderBuilder?.open({addresses:[...B.IO.gloves.slice(0,cfg.players*2),...B.IO.detectors.slice(0,cfg.players*2),...B.IO.pistons.slice(0,cfg.players*2),...(isPinata()?[B.PINATA_COMBINED]:[]),...(cfg.combinedPiston?[B.IO.clap,B.IO.combinedDetector,B.IO.combinedPiston]:[])]});};
    const previewDrums=$p('#pb-drum-preview');if(previewDrums)previewDrums.onclick=async()=>{await unlock();const drums=cfg.edition==='drums'?['bongo-low','bongo-high','deep-kick','kick','hihat']:M.DRUMS;drums.forEach((name,i)=>audio.drum(name,audio.context.currentTime+i*(cfg.edition==='drums'?.48:.3),.7));status(cfg.edition==='drums'?'Escucha los bongós, el bombo del combinado, el bombo regular y el hi-hat.':'Bombo, caja, toms, hi-hat cerrado y abierto, ride, crash y splash.');};
    const editChart=fn=>{const body=$p('.pb-content'),scroll=body.scrollTop;fn();render();const details=$p('.pb-chart-editor')?.closest('details');if(details)details.open=true;$p('.pb-content').scrollTop=scroll;};
    for(const b of dialog.querySelectorAll('[data-chart-lane]'))b.onclick=()=>{const i=+b.dataset.chartLane;chartDraft.lanes=chartDraft.lanes.includes(i)?chartDraft.lanes.filter(l=>l!==i):[...chartDraft.lanes,i].sort();b.setAttribute('aria-pressed',String(chartDraft.lanes.includes(i)));};
    const gesture=$p('#pb-chart-gesture');if(gesture)gesture.onchange=()=>chartDraft.gesture=gesture.value;
    const beat=$p('#pb-chart-beat');if(beat)beat.oninput=()=>chartDraft.beat=Number(beat.value);
    const add=$p('#pb-chart-add');if(add)add.onclick=()=>{if(!Number.isFinite(chartDraft.beat)||chartDraft.beat<0||!chartDraft.lanes.length)return status('Selecciona al menos una mano y un tiempo desde 0.');if(chartDraft.gesture==='pair'&&chartDraft.lanes.length!==2)return status('Un choque necesita exactamente dos colores.');editChart(()=>{const l=cfg.levels[levelIndex];l.notes||=[];if(l.notes.length>=2000)return;l.notes.push(structuredClone(chartDraft));l.notes.sort((a,b)=>a.beat-b.beat);chartDraft.beat+=2;});};
    const auto=$p('#pb-chart-auto');if(auto)auto.onclick=()=>editChart(()=>delete cfg.levels[levelIndex].notes);
    for(const b of dialog.querySelectorAll('[data-chart-remove]'))b.onclick=()=>editChart(()=>{cfg.levels[levelIndex].notes.splice(+b.dataset.chartRemove,1);if(!cfg.levels[levelIndex].notes.length)delete cfg.levels[levelIndex].notes;});

    dialog.querySelectorAll('[data-download-copy]').forEach(b=>b.onclick=()=>$p('#pb-download-starter')?.click());
    dialog.querySelectorAll('[data-editor-copy]').forEach(b=>b.onclick=()=>{tab='home';present('ladder-game');});
    dialog.querySelectorAll('[data-settings]').forEach(b=>b.onclick=()=>{
      navigate('teacher');
      if(b.hasAttribute('data-clap-settings')){
        const section=$p('.pb-clap-setting');if(section){section.open=true;requestAnimationFrame(()=>{if(!section.isConnected)return;const content=$p('.pb-content');content.scrollTop+=section.getBoundingClientRect().top-content.getBoundingClientRect().top-12;section.querySelector('select')?.focus({preventScroll:true});});}
      }
    });
    dialog.querySelectorAll('[data-players]').forEach(b=>b.onclick=()=>{if(active()||cfg.playersLocked)return;const target=Number(b.dataset.players);if(target!==cfg.players&&project.rungs.some(r=>r.elementos?.length))return status('Este proyecto tiene código para '+cfg.players+' jugador'+(cfg.players===2?'es':'')+'. Abre la actividad separada para cambiar de modalidad.');cfg.players=target;render();});
    const syncLivesUI=val=>{
      const loss=lossSettings(),clamped=Math.max(1,Math.min(loss.max,Math.round(Number(val)||loss.limit)));
      cfg.levels[levelIndex][loss.mode==='points'?'lossPoints':'lives']=clamped;
      dialog.querySelectorAll('[data-lives-preset]').forEach(btn=>btn.setAttribute('aria-pressed',String(Number(btn.dataset.livesPreset)===clamped)));
      void paintHomeRank();
    };
    const homeLives=$p('#pb-home-lives');
    if(homeLives){
      homeLives.oninput=()=>{
        if(active())return;
        homeLives.setCustomValidity('');homeLives.removeAttribute('aria-invalid');
        const raw=homeLives.value.trim(),num=Number(raw);
        if(raw!==''&&Number.isInteger(num)&&num>=1&&num<=lossSettings().max)syncLivesUI(num);
      };
      homeLives.onblur=()=>{
        if(active())return;
        const raw=homeLives.value.trim(),num=Number(raw);
        if(raw===''||!Number.isFinite(num)||num<1||num>lossSettings().max){
          homeLives.setAttribute('aria-invalid','true');
          status('Ingresa un margen entre 1 y '+lossSettings().max+'.');
        }else homeLives.removeAttribute('aria-invalid');
        const clamped=Math.max(1,Math.min(lossSettings().max,Math.round(Number.isFinite(num)?num:lossSettings().limit)));
        homeLives.value=String(clamped);syncLivesUI(clamped);
        homeLives.removeAttribute('aria-invalid');
      };
    }
    dialog.querySelectorAll('[data-lives-preset]').forEach(b=>b.onclick=()=>{
      if(active())return;
      const n=Number(b.dataset.livesPreset);
      if(homeLives){homeLives.value=String(n);homeLives.setCustomValidity('');homeLives.removeAttribute('aria-invalid');}
      syncLivesUI(n);
      status(`Margen configurado: ${n} ${cfg.goalMode==='infinite'?'errores consecutivos':'fallos'}.`);
    });
    const target=$p('#pb-home-perfect-target');
    if(target){
      const update=value=>{cfg.levels[levelIndex].perfectTarget=value;void paintHomeRank();};
      target.oninput=()=>{if(active())return;const n=Number(target.value);if(target.value!==''&&Number.isInteger(n)&&n>=1&&n<=999)update(n);};
      target.onblur=()=>{if(active())return;const n=Number(target.value),value=target.value===''?cfg.levels[levelIndex].perfectTarget:Math.max(1,Math.min(999,Math.round(Number.isFinite(n)?n:cfg.levels[levelIndex].perfectTarget)));target.value=String(value);update(value);};
    }
    const errorPoints=$p('#pb-home-error-points');if(errorPoints){const update=()=>{const n=Number(errorPoints.value);if(!active()&&Number.isInteger(n)&&n>=1&&n<=10000000){cfg.levels[levelIndex].errorPoints=n;const hint=$p('#pb-lives-hint');if(hint)hint.textContent=lossSettings().hint;void paintHomeRank();}};errorPoints.oninput=update;errorPoints.onblur=()=>{errorPoints.value=String(Math.max(1,Math.min(10000000,Math.round(Number(errorPoints.value)||cfg.levels[levelIndex].errorPoints))));update();};}
    const goalMode=$p('#pb-home-goal-mode');if(goalMode)goalMode.onchange=()=>{if(active())return;cfg.goalMode=goalMode.value;cfg.finishOnGoal=cfg.goalMode!=='infinite';cfg.endless=true;render();void paintHomeRank();};
    const scoreTarget=$p('#pb-home-score-target');if(scoreTarget){const update=()=>{if(active())return;const n=Number(scoreTarget.value);if(scoreTarget.value!==''&&Number.isInteger(n)&&n>=1&&n<=10000000){cfg.levels[levelIndex].scoreTarget=n;void paintHomeRank();}};scoreTarget.oninput=update;scoreTarget.onblur=()=>{scoreTarget.value=String(Math.max(1,Math.min(10000000,Math.round(Number(scoreTarget.value)||cfg.levels[levelIndex].scoreTarget))));update();};}
    dialog.querySelectorAll('[data-input-mode]').forEach(b=>b.onclick=()=>{if(active()){game.stop();release();clearInputs();CodeGO.stopSimulation();audio?.stop();}cfg.inputMode=b.dataset.inputMode;render();});
    dialog.querySelectorAll('[data-learning-workspace]').forEach(b=>b.onclick=()=>{tab=game?.state==='paused'?'play':'home';present('ladder-game');});
    const namesForm=$p('#pb-signal-names');if(namesForm)namesForm.onsubmit=e=>{e.preventDefault();if(running)return;try{const draft=structuredClone(project);for(const input of namesForm.querySelectorAll('[data-signal-name]')){const a=input.dataset.signalName,old=draft.tablaMapeo[a]?.nombre;LadderProject.renameSymbol(draft,a,input.value.trim());for(const o of draft.plant)if(o.address===a&&o.label===old)o.label=input.value.trim();}LadderProject.validateSymbolNames(draft.tablaMapeo);mutate(()=>{project.tablaMapeo=draft.tablaMapeo;project.rungs=draft.rungs;project.plant=draft.plant;},'Nombres actualizados en Ladder y planta.');render();}catch(error){notifyError(error);}};
    const wire=$p('#pb-open-wiring');if(wire)wire.onclick=()=>openHardware(true);
    const quickMap=$p('#pb-map-uno');if(quickMap)quickMap.onclick=async()=>{try{if(running)CodeGO.stopSimulation();if((project.recreation.palmBeat.pairControl!==cfg.pairControl||project.recreation.palmBeat.combinedPiston!==cfg.combinedPiston))await saveConfig();const proposal=B.proposeHardwareMapping(project,LadderProject);openMapping();mappingDraft=proposal.table;renderMapping();if(proposal.unassigned.length)$('mapping-error').textContent='No hay pines libres para: '+proposal.unassigned.join(', ')+'. Puedes añadir otra placa USB desde E/S. Tus asignaciones se conservan.';notify('Propuesta preparada sin cambiar los pines ocupados. Revisa y pulsa Aplicar, o cancela.');}catch(error){notifyError(error);}};
    for(const b of dialog.querySelectorAll('[data-test-vibrator]'))b.onclick=()=>{if(active())return status('Vuelve al inicio para probar los vibradores fuera de la partida.');haptics.pulse([+b.dataset.testVibrator],now(),100);status('Pulso de prueba de 100 ms. La salida real requiere Arduino verificado y driver conectado.');};
    const usb=$p('#pb-open-hardware');if(usb)usb.onclick=()=>openHardware(false);
    const triggerHapticTest=()=>{M.hapticFeedback([40,30,40]);status('Prueba de vibración del teléfono, si el navegador la admite. Arduino usa los botones Probar de cada guante.');};
    const haptic1=$p('#pb-test-haptic');if(haptic1)haptic1.onclick=triggerHapticTest;
    const haptic2=$p('#pb-haptic-preview');if(haptic2)haptic2.onclick=triggerHapticTest;
    for(const b of dialog.querySelectorAll('[data-learn-input]')){
      const address=B.IO.gloves[Number(b.dataset.learnInput)],releaseInput=()=>plantEditor.controlAddress(address,false);
      b.onpointerdown=e=>{if(running)return status('Pausa y vuelve a Editar para probar una entrada manual.');e.preventDefault();plantEditor.controlAddress(address,true);b.setPointerCapture(e.pointerId);paintLive();};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{releaseInput();paintLive();};
      b.onkeydown=e=>{if(!running&&[' ','Enter'].includes(e.key)){e.preventDefault();plantEditor.controlAddress(address,true);paintLive();}};b.onkeyup=()=>{releaseInput();paintLive();};
    }
  }
  async function openHardware(wiring=false){
    if(active())pause();
    if(wiring&&running){CodeGO.stopSimulation();status('Motor detenido para editar el cableado. Reinicia la partida después de configurar los pines.');}
    if((project.recreation.palmBeat.pairControl!==cfg.pairControl||project.recreation.palmBeat.combinedPiston!==cfg.combinedPiston)&&!running)await saveConfig();
    const button=document.querySelector(wiring?'#show-board':'#connect-board');button?.click();
  }
  async function paintHomeRank(){
    const token=++homeRankToken,target=$p('#pb-home-top6');if(!target)return;
    const hash=await categoryHash(cfg,cfg.levels[levelIndex]);if(token!==homeRankToken||!target.isConnected)return;
    const rows=M.rankRecords(M.loadRecords().filter(r=>r.category===hash));
    target.innerHTML=Array.from({length:6},(_,i)=>{const r=rows[i];return `<li ${r?'':'class="is-empty"'}><span class="pb-rank-index">${String(i+1).padStart(2,'0')}</span><span class="pb-rank-player">${r?esc(r.names.join(' + ')):'Tu lugar está aquí'}${r?`<small>${r.precision.toFixed(0)}% precisión</small>`:''}</span><b>${r?r.score.toLocaleString('es-MX'):'—'}</b></li>`;}).join('');
  }
  function bindRenderer(){
    rendererObserver?.disconnect();window.PalmBeatStage?.release?.(renderer?.context);const node=$p('canvas');renderer=null;backgroundCache=null;
    const generation=++rendererGeneration;
    buttonNodes=[...dialog.querySelectorAll('[data-pad],[data-pair]')];signalNodes=[...dialog.querySelectorAll('[data-bit],[data-learn-bit]')];countNode=$p('#pb-count');verdictNode=$p('#pb-verdict');
    if(!node)return;const context=node.getContext('2d',{alpha:false,desynchronized:!safeGraphics});
    if(!context){graphicsFailed(new Error('El navegador no pudo crear el lienzo del juego.'));return;}
    if(safeGraphics)window.PalmBeatStage?.useCanvasCache?.(context);
    const current=()=>generation===rendererGeneration&&node.isConnected&&node===$p('canvas');
    const resize=()=>{if(!current())return;const r=node.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);if(!r.width||!r.height)return;const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(node.width!==w)node.width=w;if(node.height!==h)node.height=h;context.setTransform(dpr,0,0,dpr,0,0);renderer={context,width:r.width,height:r.height};backgroundCache=null;};
    node.addEventListener('contextlost',event=>{if(!current())return;event.preventDefault();graphicsFailed(new Error('El navegador interrumpió el lienzo del juego.'));});
    node.addEventListener('contextrestored',()=>{if(current()&&!renderFault)resize();});
    resize();rendererObserver=new ResizeObserver(resize);rendererObserver.observe(node);
  }
  function graphicsFailed(error){
    if(renderFault)return;renderFault=true;
    if(active()&&game.state!=='paused'){game.pause(now());release();clearInputs();haptics.clear();audio?.pause();}
    window.PalmBeatStage?.release?.(renderer?.context);
    const host=$p('.pb-canvas-wrap')||$p('.pb-content');if(!host)return;
    const panel=document.createElement('div');panel.className='pb-render-recovery';panel.setAttribute('role','alert');
    panel.innerHTML='<strong>Vamos a recuperar la imagen.</strong><p>La partida está en pausa. Se conservan tu puntuación y tu programa.</p><button type="button" class="pb-primary">Recuperar gráficos</button>';
    panel.querySelector('button').onclick=()=>{safeGraphics=true;renderFault=false;window.LadderDiagnostics?.clearRuntime('palm-render');render();};host.append(panel);
    status('Gráficos interrumpidos. Recupera la imagen para continuar sin recargar.');
    window.LadderDiagnostics?.reportRuntime('palm-render',error.message,'Usa Recuperar gráficos en la cabina. Se conserva la partida.','warning');
  }
  function setPath(path,value){const parts=path.split('.');let obj=cfg;parts.slice(0,-1).forEach(k=>obj=obj[k]);obj[parts.at(-1)]=value;}
  async function saveConfig(){
    if(running)throw new Error('Detén la simulación antes de guardar ajustes del ejercicio.');
    const current=project.recreation.palmBeat;
    const next=B.normalizeSettings({...cfg,pinataHardware:current.pinataHardware}),draft=structuredClone(project);draft.recreation.palmBeat=next;
    B.ensureCombinedPiston(draft);B.ensurePairControls(draft);B.ensurePlant(draft,LadderPlant.create);LadderProject.validateSymbolNames(draft.tablaMapeo);
    const applied=mutate(()=>{project.recreation.palmBeat=structuredClone(next);project.tablaMapeo=draft.tablaMapeo;project.plant=draft.plant;project.workspace=draft.workspace;project.nombre=next.playersLocked?`${next.title} · ${next.players===1?'1 jugador':'2 jugadores'}`:next.title;},'Palm Beat: configuración guardada.');
    if(applied===false)throw new Error('No se aplicó la configuración. Revisa el mensaje del editor.');
    cfg=B.normalizeSettings(next);M.saveSettings(cfg);
    status('Configuración guardada en este navegador y en el proyecto. Guarda el .ladder para transportarla.');
  }

  function changeConfig(event){
    const el=event.target,path=el.dataset.cfg;if(!path)return;
    if(!el.checkValidity()){status('Revisa el formato o los límites del campo.');return;}
    if(active())return;
    const value=el.type==='checkbox'?el.checked:['number','range'].includes(el.type)||path==='players'?Number(el.value):el.value;
    if(path.startsWith('keys.')){if(isPinata()&&String(value)===B.PINATA_KEY){status('La tecla 3 corresponde al botón Combinado.');return;}const duplicate=cfg.keys.some((k,i)=>i!==Number(path.split('.')[1])&&k.toLowerCase()===String(value).toLowerCase());if(duplicate||!/[a-z0-9]/i.test(value)){status('Usa una tecla distinta (A–Z o 0–9) por guante.');return;}}
    if(path==='players'&&cfg.playersLocked)return;
    setPath(path,value);if(path==='goalMode'){cfg.finishOnGoal=value!=='infinite';cfg.endless=true;}
    if(path.startsWith('playerNames.')){
      const error=B.playerNameError(cfg.playerNames,cfg.players),node=$p('#pb-player-name-error');if(node)node.textContent=error;
      dialog.querySelectorAll('[data-cfg^="playerNames."]').forEach(n=>n.setAttribute('aria-invalid',String(!!error)));
      const play=$p('#pb-play');if(play)play.disabled=!!error;
    }
    if(path.startsWith('colors.')){const i=Number(path.split('.')[1]);cfg.laneColors[i]=value;cfg.boxColors[i]=value;if(cfg.impactColors)cfg.impactColors[i]=value;dialog.querySelectorAll(`[data-cfg="${path}"]`).forEach(n=>{if(n!==el)n.value=value;});}
    if(path==='successColor')cfg.hitColor=value;
    applyAppearance();
    if(['players','style','inputMode','pairControl','combinedPiston','songs'].includes(path)){release();render();if(path==='songs'){const section=$p('.pb-song-setting');if(section)section.open=true;status(value?'Clásico tocará su canción. Guarda la configuración para aplicarlo.':'Clásico volverá a su partitura aleatoria. Guarda la configuración para aplicarlo.');}if(['pairControl','combinedPiston'].includes(path)){const section=$p('.pb-clap-setting');if(section)section.open=true;status(isPinata()?'Guarda la configuración para aplicar el pistón combinado.':'Guarda la configuración para aplicar el control y el pistón de aplauso.');}}
  }
  function bind(){
    dialog.querySelectorAll('[data-nav]').forEach(el=>el.onclick=()=>navigate(el.dataset.nav));
    bindSimpleControls();
    const clap=$p('[data-cfg="pairControl"]');if(clap)clap.setAttribute('aria-describedby','pb-clap-help');const combined=$p('[data-cfg=combinedPiston]');if(combined)combined.setAttribute('aria-describedby','pb-combined-help');
    dialog.querySelectorAll('[data-cfg]').forEach(el=>{el.oninput=changeConfig;});
    $p('#pb-close').onclick=closeGame;
    if($p('#pb-focus-exit'))$p('#pb-focus-exit').onclick=()=>present('cabinet');
    const view=$p('#pb-presentation');if(view)view.onchange=e=>present(e.target.value);
    $p('#pb-mode').onchange=e=>{mode=e.target.value;previewTime=0;calibration=null;audio?.stop();if(mode==='teacher'){if(running)end(true);game=null;tab='teacher';}else if(tab==='teacher')tab='home';render();};
    $p('#pb-volume').oninput=e=>{cfg.musicVolume=Number(e.target.value);volumes();};
    $p('#pb-mute').onclick=()=>{cfg.muted=!cfg.muted;volumes();$p('#pb-mute').textContent=cfg.muted?'Activar audio':'Silenciar';$p('#pb-mute').setAttribute('aria-pressed',String(cfg.muted));};
    $p('#pb-fullscreen').onclick=toggleFullscreen;const fullIO=$p('#pb-full-io');if(fullIO)fullIO.onclick=()=>{const on=workspace.classList.toggle('palm-full-io');fullIO.setAttribute('aria-pressed',String(on));};
    bindPairs();
    const on=(id,fn)=>{const node=$p('#'+id);if(node)node.onclick=fn;};
    on('pb-feedback-builder',()=>{window.LadderBuilder?.open();});on('pb-play',start);on('pb-resume',resume);on('pb-overlay-retry',start);on('pb-finish',()=>{if(!game||!active())return;game.end(now(),'manual');game.lastError='Partida terminada por el jugador.';clearInputs();audio?.stop();void saveResult();tab='play';render();});on('pb-retry',start);on('pb-next',()=>{levelIndex++;void start();});on('pb-pause',()=>game?.state==='paused'?resume():pause());
    on('pb-editor',()=>{present('triple');plantEditor.library('ladder');});
    const song=$p('#pb-song');if(song)song.onchange=e=>{const selected=cfg.levels.find(l=>l.musicId===e.target.value),l=cfg.levels[levelIndex];l.musicId=e.target.value;l.musicName=selected?.musicName||'Pulso original';audio?.stop();};
    const level=$p('#pb-level');if(level)level.onchange=e=>{levelIndex=Number(e.target.value);render();};
    dialog.querySelectorAll('[data-pad]').forEach(node=>{
      const i=Number(node.dataset.pad),up=()=>{touches.delete(i);node.classList.remove('pressed');node.setAttribute('aria-pressed','false');};
      node.onpointerdown=e=>{if(!['keyboard','touch','mixed'].includes(cfg.inputMode))return;e.preventDefault();touches.add(i);paintPads();node.setPointerCapture(e.pointerId);};
      node.onpointerup=up;node.onpointercancel=up;node.onlostpointercapture=up;node.onblur=up;
      node.onkeydown=e=>{if([' ','Enter'].includes(e.key)&&!e.repeat){e.preventDefault();touches.add(i);paintPads();}};
      node.onkeyup=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();up();}};
    });
    on('pb-save',()=>void saveConfig().catch(notifyError));on('pb-save-bottom',()=>void saveConfig().catch(notifyError));
    on('pb-add-level',()=>{if(cfg.levels.length>=20)return status('Máximo 20 niveles.');cfg.levels.push({...structuredClone(cfg.levels[levelIndex]),id:'level-'+Date.now(),name:'Nueva misión'});levelIndex=cfg.levels.length-1;render();});
    on('pb-remove-level',()=>{if(cfg.levels.length<2)return;cfg.levels.splice(levelIndex,1);levelIndex=0;render();});

    on('pb-colors-reset',()=>{const d=B.normalizeSettings();for(const k of ['colors','laneColors','boxColors','impactColors','detectorColor','successColor','hitColor','errorColor'])cfg[k]=d[k];render();});
    on('pb-clear-images',()=>{cfg.logoId='';cfg.backgroundId='';render();});
    on('pb-config-export',()=>download('PalmBeat-config.json',JSON.stringify({version:1,palmBeat:B.normalizeSettings(cfg)},null,2),'application/json'));
    const imp=$p('#pb-config-import');if(imp)imp.onchange=async()=>{try{const f=imp.files[0];if(!f)return;if(f.size>500000)throw new Error('Configuración demasiado grande.');const data=JSON.parse(await f.text());if(data.version!==1||!data.palmBeat)throw new Error('Archivo de configuración Palm Beat inválido.');cfg=B.normalizeSettings({...data.palmBeat,...(cfg.playersLocked?{players:cfg.players,playersLocked:true}:{})});levelIndex=0;await hydrate();render();status('Configuración importada. Guarda para aplicarla al proyecto.');}catch(error){notifyError(error);}};
    dialog.querySelectorAll('[data-image]').forEach(node=>node.onchange=()=>void imageFile(node).catch(notifyError));
    const music=$p('#pb-music');if(music)music.onchange=()=>void musicFile(music.files[0]).catch(notifyError);
    on('pb-original',()=>{cfg.levels[levelIndex].musicId='';cfg.levels[levelIndex].musicName='Pulso original';audio?.destroy();audio=null;render();});
    on('pb-audio-preview',()=>void (async()=>{await prepareAudio();if(cfg.levels[levelIndex].musicId)audio.play(Math.max(0,cfg.levels[levelIndex].offsetMs/1000));else{previewTime=now();audio.update(0,cfg.levels[levelIndex].bpm,true);}})().catch(notifyError));
    on('pb-audio-pause',()=>{audio?.pause();previewTime=0;});
    on('pb-calibrate',()=>void (async()=>{await unlock();audio.stop();calibration={start:now()+500,taps:[]};previewTime=0;$p('#pb-tap').disabled=false;$p('#pb-calibration-result').textContent='Marca cada pulso audible ocho veces. Se ignorará el primer medio segundo.';})().catch(notifyError));
    on('pb-tap',()=>{if(!calibration)return;const t=now()-calibration.start;if(t<0)return;const beat=60000/cfg.levels[levelIndex].bpm,delta=t-Math.round(t/beat)*beat;calibration.taps.push(delta);$p('#pb-tap').textContent=`Marcar pulso · ${calibration.taps.length}/8`;if(calibration.taps.length>=8){const sorted=[...calibration.taps].sort((a,b)=>a-b);cfg.latencyMs=Math.round(Math.max(-250,Math.min(250,(sorted[3]+sorted[4])/2)));$p('#pb-calibration-result').textContent=`Compensación estimada: ${cfg.latencyMs} ms. Guarda la configuración; puedes corregirla manualmente.`;$p('[data-cfg="latencyMs"]').value=cfg.latencyMs;calibration=null;$p('#pb-tap').disabled=true;audio.stop();}});
    const ef=$p('#pb-effect-file');if(ef)ef.onchange=async()=>{try{const f=ef.files[0];if(!f)return;await unlock();const name=$p('#pb-effect').value;await audio.setEffect(name,f);const id=await storeBlob(f);cfg.effectIds||={};cfg.effectIds[name]=id;cfg.sfx={...cfg.effectIds};status('Efecto cargado; guarda la configuración.');}catch(error){notifyError(error);}};
    on('pb-effect-preview',()=>void unlock().then(()=>audio.effect($p('#pb-effect').value)).catch(notifyError));
    on('pb-effect-reset',()=>{const name=$p('#pb-effect').value;delete cfg.effectIds?.[name];delete cfg.sfx?.[name];audio?.setEffect(name,null);status('Efecto original restaurado.');});
    on('pb-download-starter',()=>{const p=LadderArcade.make('palmbeat');p.recreation.palmBeat=structuredClone(cfg);download(`PalmBeat-${cfg.players}Jugador${cfg.players===2?'es':''}-inicio.ladder`,JSON.stringify(p,null,2),'application/json');});
    on('pb-check-program',testProgram);
    on('pb-export-json',()=>download('PalmBeat-resultados.json',M.exportRecords('json'),'application/json'));
    on('pb-export-csv',()=>download('PalmBeat-resultados.csv',M.exportRecords('csv'),'text/csv;charset=utf-8'));
    const ri=$p('#pb-record-import');if(ri)ri.onchange=async()=>{try{const f=ri.files[0];if(!f)return;if(f.size>5000000)throw new Error('Archivo demasiado grande.');const count=M.importRecords(await f.text());paintRecords();status(`${count} resultados importados.`);}catch(error){notifyError(error);}};
    on('pb-clear-records',async()=>{const ok=await DialogKit.confirm({title:'Eliminar récords locales',message:'Se eliminarán todos los resultados de Palm Beat guardados en este navegador. Exporta una copia si quieres conservarlos.',ok:'Eliminar récords',tone:'danger'});if(ok){M.clearRecords();paintRecords();}});
    for(const id of ['pb-filter-players','pb-filter-level','pb-filter-difficulty','pb-filter-song']){const node=$p('#'+id);if(node)node.oninput=()=>paintRecords();}
    on('pb-ranking-all',()=>{recordsToday=false;paintRecords();});on('pb-ranking-day',()=>{recordsToday=true;paintRecords();});
    const categorySelect=$p('#pb-filter-category');if(categorySelect)categorySelect.onchange=e=>{selectedCategory=e.target.value;paintRecords();};
  }
  async function checkProgramAsync(){
    const candidate={rungs:structuredClone(project.rungs),tablaMapeo:structuredClone(project.tablaMapeo),recreation:{game:'palmbeat',palmBeat:structuredClone(cfg)}};
    const key=JSON.stringify([B.CHART_VERSION,candidate.rungs,candidate.tablaMapeo,cfg.players,cfg.pairControl,cfg.combinedPiston]);
    if(validationKey===key&&validationResults)return validationResults;
    let results;
    if(typeof Worker!=='undefined'){
      results=await new Promise((resolve,reject)=>{const worker=currentWorker=new Worker(new URL('palm-beat-checker.js?v=7.22.0',document.baseURI));const finish=()=>{clearTimeout(timer);worker.terminate();if(currentWorker===worker){currentWorker=null;cancelValidation=null;}};const timer=setTimeout(()=>{finish();reject(new Error('La comprobación tardó demasiado. Revisa tu programa y vuelve a intentar.'));},30000);cancelValidation=()=>{finish();reject(new Error('Comprobación cancelada.'));};worker.onmessage=e=>{finish();e.data.ok?resolve(e.data.results):reject(new Error(e.data.error));};worker.onerror=()=>{finish();reject(new Error('No se pudo iniciar la comprobación. Recarga la aplicación actualizada.'));};worker.postMessage(candidate);});
    }else{await new Promise(resolve=>setTimeout(resolve,0));results=B.evaluateProgram(candidate,LadderEngine);}
    validationKey=key;validationResults=results;return results;
  }
  async function storeBlob(blob){const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());const id='asset-'+Array.from(new Uint8Array(hash)).map(n=>n.toString(16).padStart(2,'0')).join('');await store.put(id,blob);return id;}
  async function imageFile(node){const f=node.files[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>5000000)throw new Error('Elige PNG, JPEG o WebP de máximo 5 MB.');const image=await createImageBitmap(f);image.close();const id=await storeBlob(f);cfg[node.dataset.image]=id;assets.set(id,URL.createObjectURL(f));applyAppearance();status('Imagen lista. Guarda la configuración.');}
  async function musicFile(file){if(!file)return;await unlock();await audio.load(file);const id=await storeBlob(file);cfg.levels[levelIndex].musicId=id;cfg.levels[levelIndex].musicName=file.name.slice(0,100);$p('#pb-song-name').textContent=file.name;status('Música cargada. Ajusta BPM y desplazamiento, y guarda la configuración.');}
  function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function navigate(next){
    if((next==='home'||next==='teacher'||next==='program')&&game){game.stop();release();clearInputs();CodeGO.stopSimulation();audio?.stop();}
    else if(active()&&next!=='play')pause();
    if(next==='teacher')mode='teacher';
    if(next!=='teacher'){previewTime=0;calibration=null;if(!active())audio?.stop();}
    tab=next;audio?.effect('select');render();
  }
  async function start(){
    if(busy)return;busy=true;const runId=++sessionVersion;
    try{
      if(active()){game.stop();release();clearInputs();audio?.stop();}
      const targetProject=project;
      const namesError=B.playerNameError(cfg.playerNames,cfg.players);if(namesError)throw new Error(namesError);
      cfg=B.normalizeSettings(cfg);levelIndex=Math.min(levelIndex,cfg.levels.length-1);
      if(cfg.inputMode==='usb'&&!connected)throw new Error('Conecta y verifica Arduino desde USB antes de usar guantes físicos. Puedes practicar con Teclado + pantalla.');
      if(cfg.inputMode==='usb'&&B.IO.gloves.slice(0,cfg.players*2).some(a=>project.tablaMapeo[a]?.pin==null))throw new Error('Asigna un pin a cada pulsador de esta modalidad en Guantes. Los LEDs y vibradores son opcionales.');
      if(cfg.inputMode==='usb'&&cfg.pairControl==='dedicated'){
        const level=cfg.levels[levelIndex],required=isPinata()||cfg.endless||!level.notes?B.activePairs(cfg):B.activePairs(cfg).filter(p=>level.notes.some(n=>n.gesture==='pair'&&n.pairIndex===p.index));
        const missing=required.filter(p=>project.tablaMapeo[p.address]?.pin==null);
        if(missing.length&&isPinata())throw new Error(`Asigna un pin Arduino al tercer botón, COMBINADO (${B.PINATA_COMBINED}), en E/S.`);
        if(missing.length)throw new Error('Aplauso separado: asigna una entrada Arduino adicional a '+missing.map(p=>p.address+' ('+p.lanes.map(i=>cfg.laneNames[i]).join(' + ')+')').join(', ')+'. Con los pulsadores de mesa solos no se distingue el aplauso.');
      }
      const invalidGPIO=Object.entries(project.tablaMapeo).filter(([a,s])=>s.pin!=null&&!B.signalInfo(project,a).canMapPin);
      if(invalidGPIO.length)throw new Error('Estas señales son virtuales y deben quedar sin pin: '+invalidGPIO.map(([a])=>a).join(', ')+'. Úsalas como contactos para tus salidas %Q con GPIO.');
      CodeGO.stopSimulation();await saveConfig();
      
      status('Comprobando tu programa con palmas, simultáneos y choques…');await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      const checks=await checkProgramAsync();
      if(runId!==sessionVersion||!dialog.open||project!==targetProject)return;
      const failures=checks.filter(r=>!r.passed);
      if(failures.length){tab='diagnostics';render();$p('#pb-test-results').textContent=checks.map(r=>`${r.passed?'APROBADO':'REVISAR'} · ${r.name}: ${r.detail}`).join('\n');status(`Revisa tu Ladder antes de jugar: ${failures[0].name}. ${failures.length} comprobaciones pendientes.`);return;}
      previewTime=0;calibration=null;scheduledNotes.clear();audio?.stop();await prepareAudio();
      if(runId!==sessionVersion||!dialog.open||project!==targetProject||!isPalm())return;
      const hash=await categoryHash(cfg,cfg.levels[levelIndex]);
      if(runId!==sessionVersion||!dialog.open||project!==targetProject||!isPalm())return;
      if(!await CodeGO.startSimulation()){status('Programa primero tu Ladder. La actividad abre vacía y no puede generar aciertos por sí sola.');return;}
      if(runId!==sessionVersion||!dialog.open||project!==targetProject||!isPalm()){CodeGO.stopSimulation();return;}
      release();game=new B.Game(cfg,levelIndex);game.start(now());lastConnected=connected;sourceConnected=connected;sourceNeedsRelease=true;songStarted=false;savedResult=false;recordState="";verdict=null;beatStage=-1;
      personalBest=Math.max(0,...M.loadRecords().filter(r=>r.category===hash&&r.names.join('|').toLocaleLowerCase()===cfg.playerNames.slice(0,cfg.players).join('|').toLocaleLowerCase()).map(r=>r.score));tab='play';audio?.follow(game);audio?.effect('start');render();
      status('3–2–1: pulsa el color cuando el objeto llegue al detector. Inicio y reinicio son automáticos.');
    }catch(error){if(runId===sessionVersion)notifyError(error);}finally{if(runId===sessionVersion)busy=false;}
  }
  function pause(){if(!game?.pause(now()))return;release();clearInputs();scheduledNotes.clear();audio?.pause();if(tab==='play')render();status('Partida en pausa. Suelta todos los controles y pulsa Reanudar.');}
  async function resume(){try{if(!game||game.state!=='paused')return;if(!running){status('El motor fue detenido. Reinicia la partida para recuperar un estado conocido del Ladder.');return;}if(connected!==lastConnected){status('Cambió la conexión USB. Reinicia la partida para evitar entradas falsas.');return;}await unlock();release();game.resume(now());if(songStarted&&cfg.levels[levelIndex].musicId)audio.resume();audio?.follow(game);tab='play';render();status('Partida reanudada.');}catch(error){notifyError(error);}}
  function end(stopEngine=true){
    document.body.classList.remove('palm-match-active');
    sessionVersion++;cancelValidation?.();currentWorker?.terminate();currentWorker=null;cancelValidation=null;busy=false;
    game?.stop();release();clearInputs();if(stopEngine&&isPalm())CodeGO.stopSimulation();audio?.destroy();audio=null;loadedSong='';loadedEffects='';calibration=null;previewTime=0;songStarted=false;rendererObserver?.disconnect();window.PalmBeatStage?.release?.(renderer?.context);renderer=null;
    renderFault=false;cancelAnimationFrame(frame);frame=0;
  }
  function baseView(layout){return layout==='ladder-game'?'ladder':layout==='plant-game'?'plant':layout==='triple'||layout==='cabinet'?'split':layout;}
  function resetPresentation(){
    workspace.classList.remove('palm-full-io');
    const base=baseView(presentation);presentation=base;viewPicker.value=base;delete workspace.dataset.palmLayout;gameHost.hidden=true;
    delete dialog.dataset.docked;dialog.dataset.presentation=base;document.body.append(dialog);
    changingLayout=true;setView(base);changingLayout=false;dock.hidden=!isPalm();
  }
  function onWorkspaceView(view){
    if(changingLayout||!isPalm())return false;
    if(projectRef!==project)ensureConfig();present(view);return true;
  }
  function toggleFullscreen(){
    if(document.fullscreenElement){fullscreenOwned=false;void document.exitFullscreen().catch(()=>{});}
    else void workspace.requestFullscreen().then(()=>{fullscreenOwned=true;}).catch(()=>status('El navegador no permitió pantalla completa. La disposición se conserva.'));
  }
  function present(layout='cabinet'){
    if(!isPalm())return;if(layout==='focus'){toggleFullscreen();return;}
    if(!layouts.some(([v])=>v===layout))layout='plant';
    presentation=layout;viewPicker.value=layout;
    changingLayout=true;setView(baseView(layout));changingLayout=false;
    if(!gameLayouts.includes(layout)){
      if(active()&&game.state!=='paused')pause();if(dialog.open)dialog.close();delete workspace.dataset.palmLayout;gameHost.hidden=true;delete dialog.dataset.docked;document.body.append(dialog);dock.hidden=false;
    }else{
      workspace.dataset.palmLayout=layout;gameHost.hidden=false;gameHost.append(dialog);dialog.dataset.docked='true';if(!dialog.open)dialog.show();dock.hidden=true;render();void hydrate();
    }
    document.body.classList.toggle('palm-match-active',active()&&game.state!=='paused'&&dialog.open);renderIO();
  }
  function bindPairs(){
    for(const node of dialog.querySelectorAll('[data-pair]')){
      const i=Number(node.dataset.pair),up=()=>pairTouches.delete(i);
      node.onpointerdown=e=>{if(!['keyboard','touch','mixed'].includes(cfg.inputMode))return;e.preventDefault();pairTouches.add(i);paintPads();node.setPointerCapture(e.pointerId);};node.onpointerup=up;node.onpointercancel=up;node.onlostpointercapture=up;node.onblur=up;
      node.onkeydown=e=>{if([' ','Enter'].includes(e.key)&&!e.repeat){e.preventDefault();pairTouches.add(i);paintPads();}};node.onkeyup=e=>{if([' ','Enter'].includes(e.key))up();};
    }
  }
  function open(view='home',layout=null){
    ensureConfig();if(!isPalm())return;
    tab=view;if(view==='teacher')mode='teacher';if(layout){present(layout);void hydrate();return;}if(!dialog.open)present(gameLayouts.includes(presentation)?presentation:({ladder:'ladder-game',plant:'plant-game',split:'triple'}[presentation]||'triple'));else render();void hydrate();
    // No autoplay: only this explicit click initializes browser audio.
    void unlock().then(()=>audio?.effect('menu')).catch(()=>status('Audio no disponible. Puedes jugar en silencio.'));
  }
  function beforeScan(wall){
    wall=now();
    if(projectRef!==project)ensureConfig();if(!isPalm())return;syncFeedback();paintIO();if(!game)return;
    if(sourceConnected!==connected){sourceConnected=connected;release();if(active())pause();status('Cambió la conexión USB. Reinicia la partida después de verificar los controles.');}
    if(!active()||!running){pressPrev.fill(false);if(!running&&active())haptics.clear();if(!running&&['help','signals','connection','program'].includes(tab))return;clearInputs();return;}
    const plant=plantEditor.inputValues();
    const virtual=cfg.colors.map((_,i)=>keys.has(cfg.keys[i])||touches.has(i)||!!plant[B.IO.gloves[i]]);
    const virtualPairs=(B.PAIRS||[]).map((pair,i)=>pairKeys.has(pairKey(i))||pairTouches.has(i)||(cfg.pairControl==='dedicated'&&!!plant[B.IO.pairs[i]]));
    if(cfg.pairControl!=='dedicated')virtualPairs.forEach((on,i)=>{if(on)B.PAIRS[i].forEach(lane=>virtual[lane]=true);});
    const physical=B.IO.gloves.map(a=>connected&&!!window.physicalInputs[a]);
    const physicalPairs=(B.IO.pairs||[]).map(a=>connected&&!!window.physicalInputs[a]);
    const source=(cfg.inputMode==='usb'?physical:cfg.inputMode==='mixed'?virtual.map((v,i)=>v||physical[i]):virtual).map((on,i)=>i<cfg.players*2&&on);
    const pairs=cfg.pairControl==='dedicated'?(cfg.inputMode==='usb'?physicalPairs:cfg.inputMode==='mixed'?virtualPairs.map((v,i)=>v||physicalPairs[i]):virtualPairs):virtualPairs.map(()=>false);
    if(sourceNeedsRelease){if(source.every(v=>!v)&&B.activePairs(cfg).every(p=>!pairs[p.index]))sourceNeedsRelease=false;source.fill(false);pairs.fill(false);}
    for(let i=0;i<source.length;i++){if(source[i]&&!pressPrev[i])audio?.press(i);pressPrev[i]=source[i];}
    if(isPinata()){if(pairs[0]&&!pressPrev[4])audio?.press(0);pressPrev[4]=pairs[0];}
    const inputs=game.beforeScan(wall,{gloves:source,pairs});
    Object.entries(inputs).forEach(([a,v])=>engine.forzarEntrada(a,v));
    syncFeedback();
    paintIO();
  }
  function afterScan(wall){
    wall=now();
    if(!isPalm()||!game||game.state==='idle')return;
    const events=game.afterScan(wall,a=>engine.leerValor(a));
    for(const event of events){
      if(event.type==='countdown'){if(audio?.effects?.has('countdown')||audio?.buffer||!audio?.pump)audio?.effect('countdown');lastCountdown=String(event.number);}
      if(event.type==='combo')audio?.milestone({combo:event.combo,stage:game.rhythm?.stage||1,bpm:game.rhythm?.bpm||game.level.bpm,gameTimeMs:game.time(wall),noteAtMs:game.time(wall),phaseStartMs:game.rhythm?.stageStartMs||0,seed:game.seed,phase:game.rhythm});
      if(event.type==='pattern'){status(event.message);if(cfg.effects){verdict={text:'VARIACIÓN',at:wall,color:cfg.detectorColor};}if(audio?.effects.has('select'))audio.effect('select');}
      if(event.type==='go'){if(audio?.effects.has('start'))audio.effect('start');status('Objeto en detector + pulsador correcto: tu Ladder acciona el pistón.');}
      if(event.type==='hit'||event.type==='perfect'||event.type==='good'){
        const grade=event.grade||event.type,hitNote=game.notes.find(n=>n.id===event.noteId),hitLanes=hitNote?.lanes||event.lanes||[0],hitGesture=hitNote?.gesture||'clap';
        const hitPhase=game._phases.find(p=>hitNote?.at>=(p.stageStartMs||0)&&hitNote.at<p.nextStageAt);
        haptics.feedback(hitLanes,wall,{gesture:hitGesture,grade,bpm:hitPhase?.bpm||game.level.bpm});
        verdict={text:(grade==='perfect'?'¡PERFECTO!':'¡BIEN!')+(hitGesture==='pair'?(cfg.edition==='drums'?' · BOMBO':' · APLAUDIR'):hitLanes.length>=2?` · ${hitLanes.length} EN MESA`:''),at:wall,color:cfg.successColor||cfg.hitColor,lanes:hitLanes,responseMs:event.responseMs};
        audio?.hitFX({lanes:hitLanes,gesture:hitGesture,grade,combo:game.stats.combo,seed:game.seed,noteAtMs:hitNote?.at,phaseStartMs:hitPhase?.stageStartMs||0,stage:hitPhase?.stage||1,bpm:hitPhase?.bpm||game.level.bpm,gameTimeMs:game.time(wall),edition:cfg.edition||'classic',songNote:hitNote,songPhase:hitPhase});
        paintLive();
        if(game.stats.combo>0&&game.stats.combo%cfg.scoring.comboStep===0&&audio?.effects.has('combo'))audio.effect('combo');
      }
      if(event.type==='goal'){verdict={text:'OBJETIVO · '+event.target+(event.mode==='score'?' PUNTOS':' PERFECTOS'),at:wall,color:cfg.successColor||cfg.hitColor};status('GANAR (%Q3.0) activo: objetivo alcanzado.');audio?.effect('victory');}
      if(event.type==='miss'){
        verdict={text:(event.message||'CAJA ACUMULADA').toUpperCase(),at:wall,color:cfg.errorColor};
        audio?.missFX({phaseStartMs:game.rhythm?.stageStartMs||0,jammed:game.lossProgress().used,maxLives:game.lossProgress().limit,bpm:game.rhythm?.bpm||game.level.bpm,gameTimeMs:game.time(wall)});
        if(audio?.effects?.has('life'))audio.effect('life');
        if(cfg.effects&&cfg.motion&&!reduced.matches)$p('.pb-game')?.animate([{transform:'translateX(0)'},{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'translateX(0)'}],{duration:150});
        status(`${event.message||game.lastError} (${game.lossProgress().used}/${game.lossProgress().limit} ${game.lossProgress().unit})`);
      }
      if(['complete','gameover'].includes(event.type)){haptics.clear();audio?.stop();audio?.effect(event.type);clearInputs();void saveResult();if(tab==='play')render();}
    }
    syncFeedback();
    if(game.state==='playing'){
      const t=game.time(wall),offset=game.level.offsetMs,rhythm=game.rhythm;
      if(rhythm&&beatStage!==rhythm.stage){beatStage=rhythm.stage;audio?.setTempo(rhythm.bpm/game.level.bpm);status(`Lote ${rhythm.stage} · ${rhythm.bpm} BPM · ${rhythm.pattern}`);}
      if(!songStarted&&t>=Math.max(0,-offset)){songStarted=true;if(game.level.musicId){audio?.play(Math.max(0,(t+offset)/1000),cfg.endless);audio?.follow(game);}}
      // The independent scheduler already queued the groove and every object accent.
      if(!audio?.pump)audio?.sequence(game,wall);
    }

    if(dialog.open&&wall-diagnosticAt>100){diagnosticAt=wall;paintLive();}
  }
  async function categoryHash(config,level){const song=window.PalmBeatSongs?.categoryExtras?.(config)||{};const source=JSON.stringify({protocol:B.CHART_VERSION||'palm-rhythm-v2',...song,endless:config.endless,lossProtocol:'palm-loss-v1',goalMode:config.goalMode,finishOnGoal:config.finishOnGoal,pairControl:config.pairControl,...(config.combinedPiston?{combinedPiston:true}:{}),players:config.players,level,scoring:config.scoring,debounceMs:config.debounceMs,latencyMs:config.latencyMs,inputMode:config.inputMode});return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source)))).map(n=>n.toString(16).padStart(2,'0')).join('');}
  async function saveResult(){
    if(savedResult)return;savedResult=true;recordState='pending';
    try{
      const resultGame=game,l=cfg.levels[levelIndex],rulesSnapshot=structuredClone(cfg);
      const record={names:cfg.playerNames.slice(0,cfg.players),players:cfg.players,team:cfg.team,group:cfg.group,song:l.musicName,level:l.name,difficulty:l.difficulty,date:new Date().toISOString(),score:game.stats.score,precision:game.stats.precision,maxCombo:game.stats.maxCombo,elapsedMs:game.stats.elapsedMs,stage:game.stats.stage,category:"pending",status:game.state};
      const hash=await categoryHash(rulesSnapshot,l);
      record.category=hash;
      const prior=M.loadRecords().filter(r=>r.category===hash);M.addRecord(record);if(game!==resultGame)return;recordState='saved';const saved=$p('#pb-result-saved');if(saved)saved.textContent='Resultado guardado en el ranking de este navegador.';if(!prior.length||record.score>Math.max(...prior.map(r=>r.score)))audio?.effect('record');
    }catch(error){savedResult=false;recordState='error';const saved=$p('#pb-result-saved');if(saved)saved.textContent='No se pudo guardar el resultado. Exporta o libera almacenamiento.';status('No se pudo guardar el resultado: '+error.message);}
  }
  function paintSignalBits(){paintIO();for(const el of signalNodes){if(!el.isConnected)continue;const address=el.dataset.bit||el.dataset.learnBit,value=!!(outputValue(address)??engine.leerValor(address));if(el.dataset.lastBit!==String(value)){setText(el,Number(value));el.classList.toggle('on',value);el.dataset.lastBit=String(value);}}}
  function paintPads(){for(const el of buttonNodes){const pair=el.hasAttribute('data-pair'),i=Number(pair?el.dataset.pair:el.dataset.pad);const on=pair?(pairTouches.has(i)||pairKeys.has(pairKey(i))||!!game?.pairs?.[i]):(keys.has(cfg.keys[i])||touches.has(i)||!!game?.gloves[i]);if(el.classList.contains('pressed')!==!!on)el.classList.toggle('pressed',!!on);if(el.getAttribute('aria-pressed')!==String(!!on))el.setAttribute('aria-pressed',String(!!on));}}
  const setText=(el,text)=>{if(el&&el.textContent!==String(text))el.textContent=String(text);};
  function paintLive(){
    if(!dialog.open)return;
    const gesture=$p('#pb-gesture');if(gesture&&game){const t=game.time(now()),n=game.notes.find(n=>n.status==='pending'&&n.at>=t-500);const names=n?n.lanes.map(i=>cfg.laneNames[i]).join(' + '):'';if(n){const isP=n.gesture==='pair';const text=cfg.edition==='drums'?(isP?`BOMBO PROFUNDO · ${names}`:names.toUpperCase()):isPinata()?(isP?`COMBINADO · BOTÓN 3`:`GOLPEA: ${names}`):isP?`1 APLAUSO · DOS GUANTES: ${names}`:n.lanes.length===1?`1 PALMA EN MESA: ${names}`:`${n.lanes.length} MANOS A LA MESA · BANDAS SINCRONIZADAS: ${names}`;const svg=isP?`<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 3a2 2 0 0 1 2 2v4a2 2 0 1 1-4 0V5a2 2 0 0 1 2-2zm6 0a2 2 0 0 1 2 2v4a2 2 0 1 1-4 0V5a2 2 0 0 1 2-2zM5 11a4 4 0 0 0 8 0v-1H5v1zm8-1v1a4 4 0 0 0 4-4V6a2 2 0 1 0-4 0v4z"/></svg>`:`<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M3 16h14v2H3v-2zm2-4h2V6a1 1 0 0 1 2 0v5h2V4a1 1 0 0 1 2 0v7h2V7a1 1 0 0 1 2 0v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-2z"/></svg>`;if(gesture.dataset.note!==n.id+text){gesture.innerHTML=`${svg}<span>${text}</span>`;gesture.dataset.note=n.id+text;}}else if(gesture.dataset.note){gesture.innerHTML='';gesture.dataset.note='';}gesture.classList.toggle('is-pair',n?.gesture==='pair');gesture.classList.toggle('is-multi',Boolean(n&&n.gesture!=='pair'&&n.lanes.length>1));}
    const s=game?.stats;
    paintPads();
    if(s){
      dialog.querySelectorAll('[data-stat]').forEach(el=>{const key=el.dataset.stat;const next=key==='precision'?s[key].toFixed(1)+'%':String(s[key]);if(el.textContent!==next){el.textContent=next;if(cfg.motion&&!reduced.matches)el.animate([{opacity:.55,transform:'translateY(2px)'},{opacity:1,transform:'translateY(0)'}],{duration:140});}});
      const goal=$p('#pb-perfect-progress');if(goal){setText(goal,goalProgress());goal.classList.toggle('is-goal',game.goalReached());}
      const multNode=$p('#pb-mult');if(multNode){const mult=1+Math.min(4,Math.floor(s.combo/Math.max(1,cfg.scoring.comboStep)))*.25;const fever=mult>=2?'FIEBRE ':'';const txt=`${fever}${Number(mult.toFixed(2))}×`;if(multNode.textContent!==txt)multNode.textContent=txt;multNode.classList.toggle('is-fever',mult>=1.5);}
      const jamNode=$p('#pb-jam-count');if(jamNode&&game){const loss=game.lossProgress(),txt=`${loss.used}/${loss.limit}`;if(jamNode.textContent!==txt)jamNode.textContent=txt;jamNode.classList.toggle('is-danger',loss.used>0&&loss.percent<=30);}
    }
    const p=$p('#pb-progress');if(p&&game){const t=game.time(now()),r=game.rhythm;p.value=r?Math.max(0,Math.min(100,100*(t-r.stageStartMs)/(r.nextStageAt-r.stageStartMs))):Math.max(0,Math.min(100,t/(game.level.duration*10)));}
    const stage=$p('#pb-stage');if(stage&&game){const r=game.rhythm,seconds=Math.max(0,Math.floor(game.time(now())/1000));setText(stage,`${r?'RONDA '+r.stage:'EJERCICIO'} · ${r?.bpm||game.level.bpm} BPM · ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`);}
    const pattern=$p('#pb-pattern');if(pattern&&game)setText(pattern,game.rhythm?`${game.rhythm.pattern} · ${game.rhythm.phase==='surprise'?'GIRO SINCOPADO':game.rhythm.nextGoal||'CADENCIA ASCENDENTE'}`:'Sigue los objetos en el escáner');
    const personal=$p('#pb-personal-best');if(personal&&game)setText(personal,game.stats.score>personalBest?'NUEVO RÉCORD PERSONAL':`Tu récord: ${personalBest} · faltan ${Math.max(0,personalBest-game.stats.score+1)}`);
    paintSignalBits();
    const st=$p('#pb-diag-state');if(st)setText(st,`${game?.state||'Sin partida'} · ${running?'Ladder ejecutándose':'En edición'} · ${connected?'USB conectado':'Sin USB'}`);
    const er=$p('#pb-diag-error');if(er)setText(er,game?.lastError||'Sin errores registrados.');
    const ti=$p('#pb-diag-time');if(ti)setText(ti,`Respuesta: ${game?.responseMs==null?'—':Math.round(game.responseMs)+' ms'} · compensación ${cfg.latencyMs} ms · scan ${engine.ultimoTiempoEscaneo} ms`);
  }
  function paintRecords(){
    const today=recordsToday;
    const node=$p('#pb-records');if(!node)return;
    let rows=M.loadRecords();
    const val=id=>$p('#'+id)?.value;
    rows=rows.filter(r=>(!val('pb-filter-players')||r.players===Number(val('pb-filter-players')))&&(!val('pb-filter-level')||r.level===val('pb-filter-level'))&&(!val('pb-filter-difficulty')||r.difficulty===val('pb-filter-difficulty'))&&(!val('pb-filter-song')||r.song.toLowerCase().includes(val('pb-filter-song').toLowerCase()))&&(!today||new Date(r.date).toLocaleDateString('es-MX',{timeZone:'America/Mexico_City'})===new Date().toLocaleDateString('es-MX',{timeZone:'America/Mexico_City'})));
    const groups=new Map();for(const r of rows){const key=r.category;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
    if(!rows.length){const selector=$p('#pb-filter-category');if(selector)selector.innerHTML='<option>Sin resultados</option>';node.innerHTML='<div class="pb-score-empty">Aún no hay resultados en esta selección. Juega una partida para registrar tu marca.</div>';return;}
    const selector=$p('#pb-filter-category');
    if(!groups.has(selectedCategory))selectedCategory=groups.keys().next().value;
    if(selector){selector.innerHTML=[...groups.entries()].map(([key,rs],i)=>`<option value="${esc(key)}" ${key===selectedCategory?'selected':''}>${esc(rs[0].level)} · ${rs[0].players}P · ${esc(rs[0].song)} · reglas ${i+1}</option>`).join('');}
    const rs=M.rankRecords(groups.get(selectedCategory));const best=rs[0];
    node.innerHTML=`<p class="pb-note">${esc(best.level)} · ${best.players} jugador${best.players===2?'es':''} · ${esc(best.song)}</p><div class="pb-table-scroll"><table class="pb-table pb-top-six"><thead><tr><th>Pos.</th><th>Participantes / equipo</th><th>Puntos</th><th>Precisión</th><th>Combo</th><th>Fecha</th></tr></thead><tbody>${rs.slice(0,6).map((x,n)=>`<tr><td><b>${String(n+1).padStart(2,'0')}</b></td><td>${esc(x.names.join(' + '))}<br><small>${esc([x.team,x.group].filter(Boolean).join(' · '))}</small></td><td>${x.score}</td><td>${x.precision.toFixed(1)}%</td><td>${x.maxCombo}</td><td>${new Date(x.date).toLocaleString('es-MX',{timeZone:'America/Mexico_City'})}</td></tr>`).join('')}</tbody></table></div>`;

  }
  function testProgram(){
    const out=$p('#pb-test-results');if(!out)return;
    out.textContent='Comprobando tu programa…';
    void checkProgramAsync().then(results=>{if(out.isConnected)out.textContent=results.map(r=>`${r.passed?'APROBADO':'REVISAR'} · ${r.name}: ${r.detail}`).join('\n');}).catch(notifyError);
  }

  function shape(ctx,i,x,y,size,fill,stroke='#dceaff'){
    ctx.beginPath();if(i===0)ctx.arc(x,y,size/2,0,Math.PI*2);else if(i===1){ctx.moveTo(x,y-size*.58);ctx.lineTo(x+size*.58,y);ctx.lineTo(x,y+size*.58);ctx.lineTo(x-size*.58,y);ctx.closePath();}else if(i===2){ctx.moveTo(x,y-size*.57);ctx.lineTo(x+size*.55,y+size*.43);ctx.lineTo(x-size*.55,y+size*.43);ctx.closePath();}else ctx.rect(x-size/2,y-size/2,size,size);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();
  }
  function draw(wall){
    frame=0;if(!dialog.open)return;
    try{wall=now();
    if(renderer&&!renderFault&&!document.hidden){
      const frozen=game&&['paused','complete','gameover'].includes(game.state),leds=B.IO.gloves.map((a,i)=>connected&&['usb','mixed'].includes(cfg.inputMode)?!!window.physicalInputs[a]:keys.has(cfg.keys[i])||touches.has(i)||!!game?.gloves[i]).join('');
      const key=frozen&&(!verdict||wall-verdict.at>800)?game.state+'|'+leds+'|'+[...B.IO.vibrators,...B.IO.detectors,...B.IO.pistons,...(cfg.combinedPiston?[B.IO.combinedDetector,B.IO.combinedPiston]:[])].map(a=>Number(outputValue(a)??engine.leerValor(a))).join(''):'';
      if(!key||renderer.frozenKey!==key)paint(renderer.context,renderer.width,renderer.height,wall);
      renderer.frozenKey=key;
    }
    paintPads();paintSignalBits();
    if(countNode&&game){let key='';if(game.state==='paused')key='';else if(game.state==='countdown')key=String(Math.max(1,Math.ceil(-game.time(wall)/game.beatMs)));else if(game.time(wall)<280)key='GO';if(countNode.textContent!==key){countNode.textContent=key;if(key&&cfg.motion&&cfg.effects&&!reduced.matches)countNode.animate([{transform:'scale(2.2) rotate(-7deg)',opacity:0},{transform:'scale(1) rotate(0deg)',opacity:1,offset:.22},{transform:'scale(.9)',opacity:.82}],{duration:Math.max(260,(game.beatMs||500)*.9),easing:'cubic-bezier(.2,1.3,.4,1)'});}}
    if(verdictNode){const visible=verdict&&wall-verdict.at<450,text=visible?verdict.text:'';if(verdictNode.textContent!==text){verdictNode.textContent=text;verdictNode.style.color=visible?verdict.color:'';if(text&&cfg.motion&&cfg.effects&&!reduced.matches)verdictNode.animate([{transform:'scale(.55)',opacity:0},{transform:'scale(1.14)',opacity:1,offset:.3},{transform:'scale(1)',opacity:1}],{duration:240,easing:'cubic-bezier(.2,1.2,.4,1)'});}}
    if(calibration&&audio)audio.update(wall-calibration.start,cfg.levels[levelIndex].bpm,true);else if(previewTime&&audio)audio.update(wall-previewTime,cfg.levels[levelIndex].bpm,true);
    if(!active()&&wall-diagnosticAt>100){diagnosticAt=wall;paintLive();}
    }catch(error){graphicsFailed(error);}finally{if(dialog.open&&!frame)frame=requestAnimationFrame(draw);}
  }
  function paint(ctx,w,h,wall){
    const playing=tab==='play'&&game,l=playing?game.level:cfg.levels[levelIndex];
    const key=playing?'':JSON.stringify([cfg.players,l]);
    if(!playing&&key!==previewChartKey){
      previewChartKey=key;
      previewChart=l.notes?.length?B.chart(cfg,l):[
        {id:'pv-1',at:1500,gesture:'clap',lanes:[0],status:'pending'},
        {id:'pv-2',at:3200,gesture:'clap',lanes:[1],status:'pending'},
        {id:'pv-3',at:5000,gesture:'clap',lanes:[0,1],status:'pending'},
        {id:'pv-4',at:6650,gesture:'pair',lanes:[0,1],status:'pending'},
        ...(cfg.players===2?[
          {id:'pv-5',at:8400,gesture:'clap',lanes:[2,3],status:'pending'},
          {id:'pv-6',at:10100,gesture:'pair',lanes:[1,2],status:'pending'}
        ]:[])
      ];
    }
    const loopSpan=l.notes?.length?Math.max(4000,l.duration*1000):(cfg.players===2?11200:7800);
    const time=playing?game.time(wall):cfg.motion&&cfg.animatedBackground&&!reduced.matches?(wall%loopSpan)+400:5050;
    window.PalmBeatStage?.draw(ctx,{w,h,time,wall,notes:playing?game.notes:previewChart,cfg,level:l,game:playing?game:null,verdict,reduced:reduced.matches,combinedPistonState:cfg.combinedPiston&&!!engine.leerValor(B.IO.combinedPiston),combinedPistonPosition:playing&&cfg.combinedPiston?pistonPosition(B.IO.combinedPiston):null,pistons:B.IO.pistons.map(a=>engine.leerValor(a)),pistonPositions:playing?B.IO.pistons.map(pistonPosition):[],detectorIndicators:playing?B.IO.detectors.map(a=>engine.leerValor(a)):null,hapticIndicators:B.IO.vibrators.map(a=>!!outputValue(a)),audioBands:audio?.levels?.()||null,musicEvents:playing?audio?.visualEvents?.(time)||null:null,gloveIndicators:B.IO.gloves.map((a,i)=>connected&&['usb','mixed'].includes(cfg.inputMode)?!!window.physicalInputs[a]:keys.has(cfg.keys[i])||touches.has(i)||!!game?.gloves[i])});
  }
  function gestureLine(ctx,n,points){
    if(points.length<2)return;const a=points[0],b=points.at(-1),pair=n.gesture==='pair';ctx.save();ctx.globalAlpha=n.status==='pending'?.85:.2;ctx.lineWidth=pair?4:1.5;ctx.strokeStyle=pair?'#f3e0a1':'#d7e8ff';if(!pair)ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;ctx.fillStyle=pair?'#ead393':'#b3c8df';ctx.fillRect(mx-4,my-4,8,8);ctx.font='bold 8px monospace';ctx.textAlign='center';ctx.fillText(pair?'CHOQUE':String(points.length)+' A LA VEZ',mx+(cfg.style==='conveyor'?32:0),my+(cfg.style==='conveyor'?3:-12));ctx.restore();
  }
  function box(ctx,i,x,y,size,n){
    ctx.save();ctx.translate(x,y);ctx.scale(size/42,size/42);if(n.gesture==='pair')ctx.rotate((n.lanes[0]===i?1:-1)*.22);
    ctx.globalAlpha=n.status==='pending'?1:.25;ctx.shadowColor=cfg.boxColors[i];ctx.shadowBlur=cfg.effects?10:0;
    ctx.beginPath();ctx.moveTo(-12,5);ctx.lineTo(-12,-10);ctx.quadraticCurveTo(-12,-15,-8,-10);ctx.lineTo(-8,-19);ctx.quadraticCurveTo(-5,-25,-2,-19);ctx.lineTo(-2,-22);ctx.quadraticCurveTo(1,-27,4,-21);ctx.lineTo(4,-19);ctx.quadraticCurveTo(8,-23,10,-17);ctx.lineTo(10,-11);ctx.quadraticCurveTo(15,-16,16,-9);ctx.lineTo(16,5);ctx.quadraticCurveTo(15,16,3,18);ctx.lineTo(-5,18);ctx.quadraticCurveTo(-12,15,-17,7);ctx.lineTo(-23,0);ctx.quadraticCurveTo(-24,-5,-20,-4);ctx.lineTo(-12,2);ctx.closePath();ctx.fillStyle=cfg.boxColors[i];ctx.fill();ctx.strokeStyle='#f2f8ffb0';ctx.lineWidth=1.2;ctx.stroke();ctx.shadowBlur=0;
    shape(ctx,i,0,5,10,'#0b1930','#f3f7ff');ctx.restore();
  }
  dock.onclick=()=>open();
  function closeGame(){
    end();game=null;tab='home';if(dialog.open)dialog.close();resetPresentation();
    for(const url of assets.values())URL.revokeObjectURL(url);assets.clear();
    if(fullscreenOwned&&document.fullscreenElement){fullscreenOwned=false;void document.exitFullscreen().catch(()=>{});}
  }
  dialog.addEventListener('close',()=>{if(!dialog.open&&dialog.parentElement===gameHost)closeGame();});
  window.addEventListener('keydown',e=>{if(!dialog.open||!['home','play'].includes(tab)||e.ctrlKey||e.altKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||!['keyboard','mixed'].includes(cfg.inputMode))return;if(dialog.dataset.docked==='true'&&e.target.closest?.('.ladder-pane'))return;const k=e.key.toLowerCase();if(/^[1-9]$/.test(k)&&['plant-game','triple'].includes(presentation)&&!e.target.closest?.('#palm-beat')&&!isPinata())return;if((isPinata()?k===B.PINATA_KEY:/^[1-6]$/.test(k))&&!cfg.keys.includes(k)&&!e.repeat){e.preventDefault();if(isPinata())e.stopPropagation();pairKeys.add(k);}if(cfg.keys.includes(k)&&!e.repeat){e.preventDefault();e.stopPropagation();keys.add(k);}paintPads();},true);
  window.addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase());pairKeys.delete(e.key);paintPads();},true);
  window.addEventListener('blur',()=>{if(active())pause();release();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active())pause();});
  window.addEventListener('simulation-mode',()=>{ensureConfig();if(!running&&active()){game.pause(now());release();audio?.pause();status('El motor se detuvo. Reinicia la partida después de revisar el Ladder o USB.');if(dialog.open)render();}});
  function acceptHardware(){
    if(!isPalm()||!['keyboard','touch'].includes(cfg.inputMode))return;
    cfg.inputMode='mixed';project.recreation.palmBeat={...project.recreation.palmBeat,inputMode:'mixed'};
    M.saveSettings(cfg);if(dialog.open)render();
    status('Arduino verificado: sus pulsadores y los de pantalla controlan el mismo Ladder.');
  }
  window.addEventListener('hardware-verified',acceptHardware);
  $('mapping-dialog').addEventListener('close',()=>{if(isPalm()&&dialog.open&&!active())render();});
  const observer=new MutationObserver(()=>{dock.hidden=!isPalm()||dialog.open;viewPicker.hidden=!isPalm();});observer.observe(document.querySelector('#plant-stage'),{childList:true});
  function outputValue(address){
    const i=B.IO.vibrators.indexOf(address);if(!isPalm())return null;
    if(i>=0&&haptics.until[i]>now())return !document.hidden&&game?.state!=='paused';
    if([...B.IO.leds,...B.IO.vibrators].includes(address)&&ownedFeedback.has(address))return running&&!document.hidden&&game?.state!=='paused'&&!!engine.leerValor(address);
    if(B.IO.results.includes(address))return game?.resultSignals(now())[address]||false;
    if(i>=0)return haptics.values(now(),!document.hidden&&game?.state!=='paused')[i];
    const led=B.IO.leds.indexOf(address);if(led>=0)return !document.hidden&&((cfg.pairControl==='dedicated'&&game?.pairs?.some((on,i)=>on&&B.PAIRS[i].includes(led)))||(connected?!!window.physicalInputs[B.IO.gloves[led]]:!!engine.leerValor(B.IO.gloves[led])));
    return null;
  }
  function syncFeedback(){
    if(!isPalm())return;
    for(const a of [...B.IO.results,...B.IO.leds,...B.IO.vibrators])
      if(B.IO.results.includes(a)||!ownedFeedback.has(a))engine.escribirValor(a,outputValue(a));
  }
  function pistonPosition(address){
    const combined=cfg.combinedPiston&&address===B.IO.combinedPiston,lane=B.IO.pistons.indexOf(address);if(!isPalm()||lane<0&&!combined)return null;
    if(engine.leerValor(address))return 1;
    if(!game||!cfg.motion||reduced.matches)return 0;
    for(let e=game.events.length-1;e>=Math.max(0,game.events.length-20);e--){
      const event=game.events[e];if(event.type!=='hit'||(combined?event.gesture!=='pair':!event.lanes?.includes(lane)||cfg.combinedPiston&&event.gesture==='pair'))continue;
      const age=(game.time(now())-event.at)/360;
      return age<0||age>=1?0:age<.22?Math.sin(age/.22*Math.PI/2):Math.pow(1-(age-.22)/.78,1.7);
    }
    return 0;
  }
  window.PalmBeatUI={open,present,toggleFullscreen,onWorkspaceView,get usesHardwareIndicators(){return isPalm()&&connected;},outputValue,hardwareValue(address){if(!isPalm()||![...B.IO.leds,...B.IO.vibrators].includes(address))return null;return connected&&!!outputValue(address);},
    pistonPosition,ownsInput(address){return isPalm()&&[...B.IO.detectors,...(cfg.combinedPiston||cfg.combinedPistonPrepared?[B.IO.clap]:[]),B.IO.window,B.IO.newNote,B.IO.active,B.IO.reset,B.IO.twoPlayers,B.IO.pairRequest].includes(address);},
    mirrorsPiston(address){return isPalm()&&(B.IO.pistons.includes(address)||cfg.combinedPiston&&address===B.IO.combinedPiston);},
    get liveSignature(){return !isPalm()||(dialog.open&&presentation==='cabinet')?null:Object.keys(project.tablaMapeo).map(a=>Number(outputValue(a)??engine.leerValor(a))).join('')+':'+Object.values(engine.trace||{}).map(Number).join('');},
    get renderPanels(){return isPalm()&&dialog.open?{ladder:['ladder-game','triple'].includes(presentation),plant:['plant-game','triple'].includes(presentation)}:null;},get presentation(){return presentation;},beforeScan,afterScan,pause,resume,ensureConfig,get game(){return game;},get config(){return structuredClone(cfg);},get frozen(){return isPalm()&&!!game&&game.state==='paused';},ladderTime(wall){return isPalm()&&game&&game.state!=='idle'?(game.ladderTime?.(now())??game.time(now())+3*game.beatMs):wall;}};
  const baseDecorate=ArcadeUI.decorate;ArcadeUI.decorate=()=>{baseDecorate();ensureConfig();};
  ensureConfig();
})();
