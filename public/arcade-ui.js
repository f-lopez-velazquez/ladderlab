/* Recreational workspace: presentation and signal feedback; all game decisions remain visible in Ladder. */
(() => {
  'use strict';
  const A = LadderArcade;
  const stage = $('plant-stage');
  const last = new Map();
  let projectKey = null;
  const gallery = document.createElement('dialog');
  gallery.id = 'arcade-gallery'; gallery.className = 'arcade-dialog';
  gallery.setAttribute('aria-labelledby', 'arcade-gallery-title');
  document.body.append(gallery);
  const studio = document.createElement('dialog');
  studio.id = 'arcade-studio'; studio.className = 'arcade-dialog arcade-config';
  studio.setAttribute('aria-labelledby', 'arcade-studio-title');
  document.body.append(studio);
  let guideDemo=null;
  studio.addEventListener('close',()=>{if(!studio.open){guideDemo?.destroy();guideDemo=null;}});
  const tools = document.createElement('div'); tools.className = 'arcade-tools'; tools.hidden = true;
  tools.innerHTML = '<button data-arcade-panel="guide">Guía del juego</button><button data-arcade-panel="signals">Nombres y señales</button><button data-arcade-panel="style">Personalizar</button>';
  document.querySelector('.plant-toolbar').append(tools);
  tools.querySelectorAll('button').forEach(b => b.onclick = () => openStudio(b.dataset.arcadePanel));
  function fitGame() {
    plantEditor.fit();
    if (innerWidth <= 600) {
      const zoom = $('plant-zoom');
      if (![...zoom.options].some(o => o.value === '0.6')) zoom.add(new Option('60%', '0.6'));
      zoom.value = '0.6'; zoom.dispatchEvent(new Event('change'));
      $('plant-viewport').scrollLeft = 44;
      $('plant-viewport').scrollTop = 0;
      notify('Desliza el tablero para explorar. Usa − o Ajustar para verlo completo.');
    }
  }
  function preview(kind) {
    if(kind==='topo') return `<div class="palm-mini palm-mini-themed" data-palm-edition="topo" aria-hidden="true"><canvas class="palm-edition-preview" data-topo="true" data-players="1" width="520" height="280"></canvas><span class="palm-mini-badge">8 madrigueras · hasta 3 topos juntos</span></div>`;
    if(kind==='palmbeat'||kind.startsWith('palmbeat-')){
      const twoOf = /^palmbeat-(.+)-2p$/.exec(kind), editionTwo = twoOf && A.PALM_EDITIONS?.[twoOf[1]]?.players?.includes(2) ? twoOf[1] : null;
      const is2p = kind==='palmbeat-2p' || !!editionTwo;
      const edition = (kind==='palmbeat'||kind==='palmbeat-1p'||kind==='palmbeat-2p') ? 'classic' : (editionTwo || kind.replace('palmbeat-',''));
      const labels = {
        classic: is2p ? '2 jugadores · 4 guantes' : '1 jugador · 2 guantes',
        spiderman: 'Telaraña · Gesto Thwip',
        mario: 'Reino Champiñón · Bloques',
        pinata: 'Piñatas · Palo y dulces',
        santa: 'Navidad · Cascabeles',
        martial: 'Dojo · Almohadillas',
        plush: 'Peluches · Antiestrés',
        drums: is2p ? '2 jugadores · bombo y hi-hat' : '1 jugador · caja y tom',
        mole: is2p ? '2 jugadores · 4 madrigueras' : '1 jugador · 2 madrigueras'
      };
      return `<div class="palm-mini palm-mini-themed" data-palm-edition="${edition}" aria-hidden="true"><canvas class="palm-edition-preview" data-edition="${edition}" data-players="${is2p?2:1}" width="260" height="140"></canvas><span class="palm-mini-badge">${labels[edition] || labels.classic}</span></div>`;
    }
    const p = A.make(kind);
    return `<div class="arcade-mini" inert aria-hidden="true"><div class="arcade-mini-stage">${p.plant.filter(o=>o.y<630).map(o=>`<div class="arcade-mini-object game-lit arcade-powered" data-arcade-skin="${o.arcadeSkin}" style="left:${o.x}px;top:${o.y}px;width:${o.width}px;height:${o.height}px;--component-color:${o.color}">${A.graphic(o)}</div>`).join('')}</div></div>`;
  }
  const signalName = address => project.tablaMapeo[address]?.nombre || address || 'Sin referencia';
  const addressBadge = (address, kind='output') => `<span class="arcade-address ${kind}">${esc(address)}</span> <b>${esc(signalName(address))}</b>`;
  function horsesGuide() {
    const numbered = label => Number(label.match(/\d+/)?.[0] || 0);
    const tracks = project.plant.filter(o=>o.type==='game_track').sort((a,b)=>numbered(a.label)-numbered(b.label));
    const pads = project.plant.filter(o=>o.type==='game_pad' && /^Carril /i.test(o.label)).sort((a,b)=>numbered(a.label)-numbered(b.label));
    const winners = project.plant.filter(o=>o.type==='game_signal' && /^Gana /i.test(o.label)).sort((a,b)=>numbered(a.label)-numbered(b.label));
    const start=project.plant.find(o=>o.label==='START'), reset=project.plant.find(o=>o.label==='REINICIAR'), siren=project.plant.find(o=>o.type==='buzzer');
    const countdown=project.plant.filter(o=>/^CUENTA [123]$/.test(o.label)).sort((a,b)=>b.label.localeCompare(a.label));
    const active=project.plant.find(o=>o.label==='CARRERA ACTIVA');
    const steps=tracks[0]?.steps || 150;
    const controlRows=tracks.map((track,i)=>{const pad=pads[i],winner=winners[i];return `<article class="arcade-lane-guide"><header><span>0${i+1}</span><div><h4>Carril ${i+1}</h4><p>${esc(track.label)} avanza de la posición 1 a la ${track.steps+1}.</p></div></header><dl><div><dt>Pulsador</dt><dd>${addressBadge(pad?.address,'input')} vale 1 mientras se mantiene presionado.</dd></div><div><dt>Confirmación</dt><dd>${addressBadge(pad?.lightAddress)} ilumina el mando; es una salida distinta.</dd></div><div><dt>Avance</dt><dd>${addressBadge(track.address)} mueve exactamente un paso sólo en el flanco 0→1.</dd></div><div><dt>Sensores</dt><dd>${addressBadge(track.lowAddress,'input')} indica origen y ${addressBadge(track.highAddress,'input')} indica meta.</dd></div><div><dt>Retorno</dt><dd>${addressBadge(track.reverseAddress)} devuelve este caballo al origen y tiene prioridad.</dd></div><div><dt>Victoria</dt><dd>${addressBadge(winner?.address)} enciende ${esc(winner?.label||'resultado')} y reproduce su sonido individual.</dd></div></dl></article>`;}).join('');
    return `<p class="arcade-lead">El tablero tiene ${steps} avances y la meta aparece como posición ${steps+1}. No contiene reglas ocultas: los botones entregan entradas y tu Ladder decide las salidas.</p><section class="arcade-sequence-guide"><h3>Qué debe ocurrir</h3><ol><li><span>01</span><p><b>START ${esc(start?.address||'')}</b> sólo es una entrada momentánea. Tu Ladder debe conservar el ciclo con una memoria o auto-retención y ejecutar 3–2–1.</p></li><li><span>02</span><p>${countdown.map(o=>addressBadge(o.address)).join(', ')} muestran la cuenta. ${addressBadge(siren?.address)} activa la sirena y ${addressBadge(active?.address)} habilita la carrera.</p></li><li><span>03</span><p>Al presionar <b>Carril 1</b>, ${addressBadge(pads[0]?.address,'input')} pasa a 1. El caballo sólo se mueve si tu programa energiza ${addressBadge(tracks[0]?.address)}. Los otros carriles funcionan igual e independientemente.</p></li><li><span>04</span><p>El primer sensor de meta debe enclavar una sola salida GANA y bloquear las otras. ${addressBadge(reset?.address,'input')} debe borrar la secuencia y activar las cuatro salidas de retorno.</p></li></ol></section><aside class="arcade-edge-explainer"><span class="arcade-kicker">PROTECCIÓN CONTRA BOTÓN MANTENIDO</span><h3>Una pulsación completa = un avance</h3><div class="arcade-edge-wave" aria-label="Ejemplo: presionar, mantener, soltar y volver a presionar"><b>0</b><b>1 · avanza</b><b>1 · no repite</b><b>0 · rearma</b><b>1 · avanza</b></div><p>La pista detecta internamente el cambio de su salida de avance de 0 a 1. Mantener el botón deja la bobina en 1 y no suma pasos. Al soltar, la bobina vuelve a 0 y queda lista para el siguiente flanco. <strong>No hace falta un timer para impedir repeticiones.</strong> Un TP también sirve si se desea dar forma al pulso, pero su salida debe volver a 0 antes de otro avance.</p></aside><section class="arcade-lanes-guide"><h3>Mapa completo por carril</h3>${controlRows}</section><p class="arcade-note">Los nombres mostrados proceden de Nombres y señales. Si reasignas una dirección en las propiedades del elemento, esta guía se actualiza. Los pines Arduino se asignan por separado en E/S.</p><button class="primary" id="arcade-to-ladder">Abrir mi Ladder vacío</button>`;
  }
  async function readAsset(file,kind) {
    if(!file?.size) return '';
    const allowed=kind==='image'?['image/png','image/jpeg','image/webp']:['audio/mpeg','audio/wav','audio/ogg','audio/webm','audio/mp4'];
    const max=kind==='image'?700000:1000000;
    if(!allowed.includes(file.type)||file.size>max) throw new Error(kind==='image'?'La imagen debe ser PNG, JPEG o WebP y pesar máximo 700 KB.':'El audio debe ser MP3, WAV, OGG, WebM o M4A y pesar máximo 1 MB.');
    return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('No se pudo leer el archivo.'));reader.readAsDataURL(file);});
  }
  let previewRaf = 0;
  function stopPreviewLoop() { if (previewRaf) { cancelAnimationFrame(previewRaf); previewRaf = 0; } }
  gallery.addEventListener('close', stopPreviewLoop);
  function openGallery() {
    stopPreviewLoop();
    const editions = A.PALM_EDITIONS ? Object.entries(A.PALM_EDITIONS).filter(([, preset]) => !preset.retired).flatMap(([ed, preset]) => (preset.players || [1]).map(players => [
      players === 2 ? `palmbeat-${ed}-2p` : `palmbeat-${ed}`,
      { ...A.GAMES.palmbeat, name: preset.variants?.[players]?.name || preset.name, description: preset.variants?.[players]?.description || preset.description, players, edition: ed }
    ])) : [];
    const entries=Object.entries(A.GAMES).flatMap(([id,g])=>id==='palmbeat'?[
      ...[1,2].map(players=>[`palmbeat-${players}p`,{...g,name:`Palm Beat · ${players===1?'1 jugador':'2 jugadores'}`,players}]),
      ...editions
    ]:[[id,g]]);
    const total=entries.length;
    gallery.innerHTML = `<header class="arcade-dialog-head"><div><span class="arcade-kicker">TALLER RECREATIVO</span><h2 id="arcade-gallery-title">La planta está lista. Las reglas las construyes en Ladder.</h2><p>${total} escenarios con mandos, sensores y actuadores editables. Todos abren sin código para que cada alumno programe su propia solución.</p></div><button type="button" class="arcade-close" data-close aria-label="Cerrar galería">${ico("x")}</button></header><div class="arcade-gallery-grid">${entries.map(([id,g],i)=>`<article class="arcade-game-card">${preview(id)}<div class="arcade-card-copy"><span class="arcade-card-index">${String(i+1).padStart(2,'0')} / ${esc(g.skill)}</span><h3>${g.name}</h3><p>${g.description}</p><button class="arcade-create" data-game="${id}" ${running?'disabled':''}>Preparar ${g.name}${ico("external")}</button></div></article>`).join('')}</div><footer class="arcade-gallery-footer"><span>${running ? 'Vuelve a Editar para preparar otro escenario.' : 'Al preparar un juego, tu proyecto actual queda en Abrir → Recientes. Cada escenario muestra sus entradas físicas y referencias virtuales.'}</span><button type="button" class="arcade-back" data-close>Volver al editor</button></footer>`;
    gallery.querySelector('.arcade-close').onclick = () => gallery.close();
    gallery.querySelector('.arcade-back').onclick = () => gallery.close();

    // Physical interactive preview animation on hover / keyboard focus (respecting reduced-motion & touch devices)
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const noHover = window.matchMedia?.('(hover: none)').matches;
    const activeCanvases = new Set();
    const renderCanvas = (canvas, now, active) => {
      const ctx = canvas.getContext?.('2d');
      if (ctx && canvas.dataset.topo) { window.TopoStage?.drawPreview(ctx, canvas.width, canvas.height, now, active, reducedMotion, {}, 1); return; }
      if (!ctx || !window.PalmBeatStage?.drawEditionPreview) return;
      window.PalmBeatStage.drawEditionPreview(ctx, canvas.width, canvas.height, canvas.dataset.edition || 'classic', now, active, reducedMotion, Number(canvas.dataset.players) || 1);
    };
    const tickPreviews = (now) => {
      if (!gallery.open || !activeCanvases.size) { previewRaf = 0; return; }
      for (const canvas of activeCanvases) renderCanvas(canvas, now, true);
      previewRaf = requestAnimationFrame(tickPreviews);
    };
    const ensureLoop = () => { if (!previewRaf && !reducedMotion && activeCanvases.size) previewRaf = requestAnimationFrame(tickPreviews); };
    gallery.querySelectorAll('.arcade-game-card').forEach(card => {
      const canvas = card.querySelector('.palm-edition-preview');
      if (!canvas) return;
      renderCanvas(canvas, 0, false);
      const activate = () => {
        card.classList.add('is-preview-active');
        if (reducedMotion) { renderCanvas(canvas, 0, false); return; }
        activeCanvases.add(canvas);
        ensureLoop();
      };
      const deactivate = () => {
        card.classList.remove('is-preview-active');
        activeCanvases.delete(canvas);
        renderCanvas(canvas, 0, false);
      };
      card.addEventListener('pointerenter', activate);
      card.addEventListener('pointerleave', deactivate);
      card.addEventListener('focusin', activate);
      card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget)) deactivate(); });
      if (noHover && !reducedMotion) activeCanvases.add(canvas);
    });
    if (noHover && !reducedMotion && activeCanvases.size) ensureLoop();

    gallery.querySelectorAll('[data-game]').forEach(b => b.onclick = async () => {
      if (running) return notify('Vuelve a Editar para crear un juego.');
      const buttons = [...gallery.querySelectorAll('[data-game]')]; buttons.forEach(el=>el.disabled=true);
      try {
        const starter=A.make(b.dataset.game);
        const palm=starter.recreation.game==='palmbeat', topo=starter.recreation.game==='topo';
        if(topo){
          // personal preferences (keys, controls, sound, theme) travel between Topo Loco projects; the game's own rules do not
          const saved=window.TopoUI?.loadPrefs?.(), keep=saved?Object.fromEntries((window.TopoUI.PREF_FIELDS||[]).filter(k=>saved[k]!==undefined).map(k=>[k,saved[k]])):{};
          starter.recreation.topo=window.TopoGame.normalizeSettings({...starter.recreation.topo,...keep});
        }
        if(palm){
          const basePB = starter.recreation.palmBeat;
          const players = basePB.players;
          const saved = PalmBeatMedia.loadSettings(players, basePB.edition);
          const isThemed = basePB.edition && basePB.edition !== 'classic';
          // 7.17.0: the saved configuration belongs to the version it was saved from; another version keeps its own name, lanes and colours.
          const foreign = !!saved && (saved.edition || 'classic') !== (basePB.edition || 'classic');
          const identity = foreign ? Object.fromEntries(['title','subtitle','welcome','laneNames','laneColors','impactColors','detectorColor','colors','boxColors','theme'].map(k => [k, basePB[k]])) : {};
          starter.recreation.palmBeat=PalmBeat.normalizeSettings({
            ...basePB,
            ...saved,
            ...identity,
            edition: basePB.edition || 'classic',
            ...(isThemed ? { theme: basePB.theme, colors: basePB.colors, boxColors: basePB.boxColors } : {}),
            players,
            playersLocked:true,
            endless:true,
            goalMode:saved?.goalMode||'perfect',
            finishOnGoal:true
          });
        }
        if(await loadProject(starter, { tipo: 'recreativo' }) === false) { buttons.forEach(el=>el.disabled=false); return; }
        gallery.close();
        if(palm)window.PalmBeatUI?.open('home','cabinet');
        else if(topo)window.TopoUI?.open('home','cabinet');
        else{setView('plant');plantEditor.library('plant');const owner=project;requestAnimationFrame(()=>{if(project===owner)fitGame();});}
        notify('Planta preparada. Personaliza sus elementos y crea el programa desde un Ladder vacío.');
      } catch (error) { notify(error.message); buttons.forEach(el=>el.disabled=false); }
    });
    if (!gallery.open) gallery.showModal();
  }
  $('open-arcade').onclick = openGallery;
  function prepare() {
    const cfg = project.recreation;
    tools.hidden = !cfg;
    document.body.classList.toggle('recreation-workspace', !!cfg);
    stage.dataset.arcadeTheme = cfg?.theme || '';
    stage.dataset.arcadeGame = cfg?.game || '';
    stage.classList.toggle('arcade-reduced-motion', !!cfg && !cfg.motion);
    stage.classList.toggle('arcade-hide-labels', !!cfg && !cfg.labels);
    $('open-arcade').classList.toggle('active', !!cfg);
    document.querySelector('.plant-toolbar .pane-title').textContent = cfg ? 'JUEGO' : 'PLANTA';
    document.querySelector('[data-view="plant"]').textContent = cfg ? 'Juego' : 'Planta';
    document.querySelector('[data-view="split"]').textContent = cfg ? 'Ladder + juego' : 'Ladder + planta';
    if (projectKey !== project) { last.clear(); projectKey=project; window.plantEditor?.library(); }
    if (!running) last.clear();
  }
  function decorate() {
    if (!project.recreation) return;
    const g=A.GAMES[project.recreation.game];
    const heading=document.createElement('div'); heading.className='arcade-scene-heading';
    heading.innerHTML=`<span>TALLER RECREATIVO / ${esc(g.name.toUpperCase())}</span><strong>${esc(project.nombre)}</strong><p>${esc(g.subtitle)} <small>Planta editable · Ladder del alumno.</small></p>`;
    stage.prepend(heading);
    for (const o of project.plant) {
      const el = stage.querySelector(`[data-object="${o.id}"]`);
      if (el) { el.dataset.arcadeSkin=o.arcadeSkin; el.classList.toggle("arcade-compact-control",o.height<65); el.dataset.arcadeEffect=o.arcadeEffect; }
    }
  }
  function updateObject(o, el, state) {
    if (!o.arcadeSkin && !o.type.startsWith('game_') && !(project.recreation && o.type==='buzzer')) return;
    const lit = !!(o.type === 'game_pad' ? engine.leerValor(o.lightAddress) : o.type === 'game_cell' ? engine.leerValor(o.xAddress) || engine.leerValor(o.oAddress) : engine.leerValor(o.address));
    el.classList.toggle('arcade-powered', lit);
    el.style.setProperty('--arcade-progress', String(state.position || 0));
    if (o.type === 'game_track') {
      const progress=el.querySelector('.arcade-progress');
      if(progress) progress.textContent=o.stepMode ? `Posición ${Math.min(o.steps, state.stepIndex || 0) + 1} / ${o.steps + 1}` : Math.round(state.position*100)+'%';
    }
    if(o.type==='game_signal') {
      const label=el.querySelector('.arcade-result-status'); if(label) label.textContent=lit?'Salida activa':'En espera';
    }
    if(o.type==='game_gate') el.classList.toggle('arcade-open',state.position>=0.99);
    const control=el.querySelector('.arcade-control');
    if(control) control.setAttribute('aria-pressed',String(Boolean(engine.leerValor(o.address))));
    if (running && lit && !last.get(o.id) && o.arcadeNote && project.recreation?.sound && o.type!=='buzzer') {
      const mix=(project.recreation.volume/100)*(o.volume/100);
      if (mix > 0) o.arcadeSound ? window.PlantAudio?.sample(o.arcadeSound,mix) : window.PlantAudio?.tone(o.frequency,0.22,o.arcadeWave,mix*0.22);
    }
    last.set(o.id,running && lit);
  }
  function openStudio(tab='guide') {
    if (!project.recreation) return;
    if (project.recreation.game==='palmbeat') return window.PalmBeatUI?.open(tab==='guide'?'help':tab==='signals'?'signals':'teacher');
    if (project.recreation.game==='topo') return window.TopoUI?.open(tab==='guide'?'help':tab==='signals'?'signals':'settings');
    guideDemo?.destroy();guideDemo=null;
    const cfg=project.recreation, g=A.GAMES[cfg.game];
    studio.innerHTML=`<header class="arcade-dialog-head"><div><span class="arcade-kicker">${esc(g.name.toUpperCase())} / CONFIGURACIÓN</span><h2 id="arcade-studio-title">Tu tablero, tus señales</h2></div><button type="button" class="arcade-close" data-close aria-label="Cerrar configuración">${ico("x")}</button></header><nav class="arcade-config-tabs" aria-label="Configurar juego">${[['guide','Cómo programarlo'],['signals','Nombres y señales'],['style','Aspecto y sonido']].map(([key,name])=>`<button data-tab="${key}" aria-pressed="${key===tab}">${name}</button>`).join('')}</nav><div class="arcade-config-body" id="arcade-config-body"></div>`;
    studio.querySelector('.arcade-close').onclick=()=>studio.close();
    studio.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ studio.close(); openStudio(b.dataset.tab); });
    const body=$('arcade-config-body');
    if(tab==='guide') {
      const countersAllowed=!g.allowed || g.allowed.includes('contador_ctu');
      body.innerHTML=cfg.game==='horses'?horsesGuide():`<p class="arcade-lead">${esc(g.description)}</p><ol class="arcade-steps">${g.steps.map((s,i)=>`<li><span>0${i+1}</span><p>${esc(s)}</p></li>`).join('')}</ol><div class="arcade-ladder-kit"><span>─┤ ├─ <b>NA</b></span><span>─┤/├─ <b>NC</b></span><span>[TON]</span><span>[TOF]</span>${countersAllowed?'<span>[CTU]</span>':''}<span>─( )─ <b>Bobina</b></span></div><p class="arcade-note">La plantilla contiene solamente la planta. Marcas, tiempos, puntuación, bloqueos y victoria comienzan vacíos y deben programarse en Ladder.</p><p class="arcade-note">Doble clic en cualquier elemento para cambiar nombre, color, tamaño, posición y referencias. Juego + planta permite añadir pilotos, pulsadores, sirenas, motores, sensores y otros equipos enlazables desde E/S.</p><button class="primary" id="arcade-to-ladder">Abrir mi Ladder vacío</button>`;
      $('arcade-to-ladder').onclick=()=>{studio.close();setView('split');plantEditor.library('ladder');};
      $('arcade-to-ladder').textContent='Abrir mi Ladder';
      body.insertAdjacentHTML('afterbegin','<section class="arcade-demo-section"><h3>Así puede funcionar tu juego</h3><p>Demostración guiada del tablero original: cursor, pulsaciones, resultados y pruebas de bloqueo. No sustituye tu diseño ni programa el Ladder por ti. Usa pantalla completa para explorar toda la escena.</p><div id="arcade-guide-demo"></div></section>');
      guideDemo=window.PracticePlant?.mount($('arcade-guide-demo'),{demoFile:`arcade-${cfg.game}-demo.json`});
    } else if(tab==='signals') {
      const rows=Object.entries(project.tablaMapeo).filter(([a])=>/^%[IQ]/.test(a));
      body.innerHTML=`<p class="arcade-note">Pon nombres que reconozcas al programar. Cambia las referencias con doble clic en cada elemento; asigna pines físicos desde E/S. Los símbolos sin pin funcionan virtualmente.</p><form id="arcade-signals"><fieldset ${running?'disabled':''}><div class="arcade-signal-table"><table><thead><tr><th>Señal</th><th>Nombre para Ladder</th><th>Función</th></tr></thead><tbody>${rows.map(([a,s])=>`<tr><td><span class="arcade-address ${a.startsWith('%I')?'input':'output'}">${esc(a)}</span><small>${a.startsWith('%I')?'Entrada':'Salida'} · ${s.pin==null?'Virtual':LadderProject.pinLabel(project.board,s.pin)}</small></td><td><input aria-label="Nombre de ${a}" data-address="${a}" value="${esc(s.nombre)}" maxlength="80" required></td><td>${esc(s.comentario||'Señal del proyecto')}</td></tr>`).join('')}</tbody></table></div><button class="primary">Guardar nombres</button></fieldset></form>`;
      $('arcade-signals').onsubmit=e=>{e.preventDefault();if(running)return;const changes=[...body.querySelectorAll('[data-address]')].map(el=>[el.dataset.address,el.value.trim()]);if(changes.some(([,n])=>!n))return notify('Cada señal necesita un nombre.');mutate(()=>{for(const[a,n]of changes)project.tablaMapeo[a].nombre=n;},'Nombres de señales guardados.');studio.close();};
    } else {
      const customizable=project.plant.filter(o=>['game_pad','game_track','game_signal'].includes(o.type)||o.type==='buzzer');
      const assetCard=(o)=>{const hasVisual=o.type!=='buzzer',hasBackground=o.type==='game_track',visual=o.arcadeImage||o.arcadeBackground;const role=o.type==='game_track'?'Competidor y pista':o.type==='game_signal'?'Panel de victoria':o.type==='buzzer'?'Sirena de salida':'Mando del jugador';return `<article class="arcade-asset-row" data-asset-id="${esc(o.id)}"><div class="arcade-asset-identity"><span class="arcade-asset-preview ${visual?'has-image':''}" style="--asset-color:${esc(o.color)};${visual?`background-image:url('${esc(visual)}')`:''}">${visual?'':o.type==='buzzer'?'♪':String(o.label).slice(0,1)}</span><span><strong>${esc(o.label)}</strong><small>${esc(role)} · ${esc(o.address)}</small></span></div><div class="arcade-asset-controls">${hasVisual?`<label class="arcade-file-button">${o.arcadeImage?'Cambiar imagen':'Elegir imagen'}<input type="file" data-asset-key="arcadeImage" data-kind="image" accept="image/png,image/jpeg,image/webp"></label>`:''}${hasBackground?`<label class="arcade-file-button">${o.arcadeBackground?'Cambiar pista':'Fondo de pista'}<input type="file" data-asset-key="arcadeBackground" data-kind="image" accept="image/png,image/jpeg,image/webp"></label>`:''}<label class="arcade-file-button">${o.arcadeSound?'Cambiar audio':o.type==='game_signal'?'Sonido de victoria':o.type==='buzzer'?'Sonido de sirena':'Elegir sonido'}<input type="file" data-asset-key="arcadeSound" data-kind="sound" accept="audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4"></label><button type="button" class="arcade-audio-preview" data-preview-sound ${o.arcadeSound?'':'disabled'}>Escuchar</button><button type="button" class="arcade-clear-asset" data-clear-asset ${o.arcadeImage||o.arcadeBackground||o.arcadeSound?'':'disabled'}>Restaurar</button></div><p class="arcade-asset-status" aria-live="polite">${o.arcadeImage||o.arcadeBackground||o.arcadeSound?'Personalización guardada dentro del proyecto.':'Usando diseño y sonido predeterminados.'}</p></article>`;};
      body.innerHTML=`<form id="arcade-appearance"><fieldset ${running?'disabled':''}><section class="arcade-general-settings"><label>Nombre del escenario<input name="title" maxlength="80" required value="${esc(project.nombre)}"></label><div class="arcade-theme-picker">${[['midnight','Sala arcade'],['chalk','Pizarra azul'],['light','Estudio claro']].map(([t,n])=>`<label class="arcade-theme-${t}"><input type="radio" name="theme" value="${t}" ${cfg.theme===t?'checked':''}><span>${n}</span></label>`).join('')}</div><label class="arcade-check"><input type="checkbox" name="sound" ${cfg.sound?'checked':''}> Sonidos al activar elementos</label><label>Volumen del juego<input type="range" name="volume" min="0" max="100" value="${cfg.volume}"></label><label class="arcade-check"><input type="checkbox" name="motion" ${cfg.motion?'checked':''}> Animaciones y efectos de celebración</label><label class="arcade-check"><input type="checkbox" name="labels" ${cfg.labels?'checked':''}> Mostrar nombres y direcciones sobre el tablero</label></section>${customizable.length?`<section class="arcade-assets"><div class="arcade-assets-head"><div><span class="arcade-kicker">EQUIPAMIENTO</span><h3>Caballos, pistas y audio</h3><p>Al elegir un archivo se aplica y guarda inmediatamente. PNG, JPEG o WebP hasta 700 KB; audio hasta 1 MB.</p></div><span>Incluido en el mismo .ladder</span></div>${customizable.map(assetCard).join('')}</section>`:''}<p class="arcade-note">Doble clic en una pista para cambiar sus avances hasta la meta (1–1000), nombre, color, tamaño y referencias. Juego + planta permite agregar cualquier equipo industrial enlazable a Arduino.</p><button class="primary">Guardar ajustes generales</button></fieldset></form>`;
      body.querySelectorAll('[data-asset-key]').forEach(input=>input.onchange=async()=>{const row=input.closest('[data-asset-id]'),status=row.querySelector('.arcade-asset-status');try{const source=await readAsset(input.files[0],input.dataset.kind);if(!source)return;const key=input.dataset.assetKey,id=row.dataset.assetId;mutate(()=>{const object=project.plant.find(o=>o.id===id);if(object)object[key]=source;},key==='arcadeSound'?'Audio aplicado y guardado en el proyecto.':'Imagen aplicada y guardada en el proyecto.');status.textContent=key==='arcadeSound'?'Audio listo. Pulsa Escuchar para probarlo.':'Imagen visible en el tablero y guardada en el .ladder.';row.querySelector('[data-preview-sound]').disabled=!project.plant.find(o=>o.id===id)?.arcadeSound;row.querySelector('[data-clear-asset]').disabled=false;const preview=row.querySelector('.arcade-asset-preview');if(key!=='arcadeSound'){preview.style.backgroundImage=`url('${source}')`;preview.textContent='';preview.classList.add('has-image');}}catch(error){status.textContent=error.message;notify(error.message);}finally{input.value='';}});
      body.querySelectorAll('[data-preview-sound]').forEach(button=>button.onclick=()=>{const o=project.plant.find(x=>x.id===button.closest('[data-asset-id]').dataset.assetId);if(o?.arcadeSound)window.PlantAudio?.sample(o.arcadeSound,Math.max(.1,(cfg.volume/100)*(o.volume/100)));});
      body.querySelectorAll('[data-clear-asset]').forEach(button=>button.onclick=()=>{const row=button.closest('[data-asset-id]'),id=row.dataset.assetId;mutate(()=>{const o=project.plant.find(x=>x.id===id);if(o){o.arcadeImage='';o.arcadeBackground='';o.arcadeSound='';}},'Archivos personalizados retirados.');row.querySelector('.arcade-asset-preview').style.backgroundImage='';row.querySelector('.arcade-asset-preview').classList.remove('has-image');row.querySelector('.arcade-asset-status').textContent='Se restauró el diseño y sonido predeterminados.';row.querySelector('[data-preview-sound]').disabled=true;button.disabled=true;});
      $('arcade-appearance').onsubmit=e=>{e.preventDefault();if(running)return;const data=new FormData(e.target),title=String(data.get('title')).trim();if(!title)return;mutate(()=>{project.nombre=title;project.recreation=A.settings({game:cfg.game,theme:data.get('theme'),volume:Number(data.get('volume')),sound:data.has('sound'),motion:data.has('motion'),labels:data.has('labels')});},'Ajustes generales guardados.');studio.close();};
    }
    if(running) body.insertAdjacentHTML('afterbegin','<p class="arcade-note">Estás simulando. Vuelve a Editar para cambiar nombres o propiedades.</p>');
    if (!studio.open) studio.showModal();
  }
  window.ArcadeUI={prepare,decorate,updateObject,openGallery,openStudio};
  window.addEventListener('simulation-mode',()=>{if(!running)last.clear(); if(studio.open)studio.close(); if(gallery.open)gallery.close();});
  prepare(); plantEditor.render(); plantEditor.library();
  if (project.recreation && innerWidth <= 600) requestAnimationFrame(fitGame);
})();
