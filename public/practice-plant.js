/* Read-only replay of build-time engine recordings, using the actual app artwork. */
(function () {
  'use strict';
  const base = new URL('.', document.currentScript.src);
  const version = new URL(document.currentScript.src).search;
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const controlIcon = name => ({
    play:'<path d="M6 4.5v11l9-5.5z" fill="currentColor"/>',
    pause:'<path d="M5 4.5h3.5v11H5zm6.5 0H15v11h-3.5z" fill="currentColor"/>',
    reset:'<path d="M5.4 6.2A6.5 6.5 0 1 1 4 11"/><path d="M3.5 4.2v4.5H8"/>',
    expand:'<path d="M4 8V5a1 1 0 0 1 1-1h3m8 4V5a1 1 0 0 0-1-1h-3M4 12v3a1 1 0 0 0 1 1h3m8-4v3a1 1 0 0 1-1 1h-3"/>',
    fit:'<path d="M7 4H5a1 1 0 0 0-1 1v2m9-3h2a1 1 0 0 1 1 1v2M7 16H5a1 1 0 0 1-1-1v-2m9 3h2a1 1 0 0 0 1-1v-2"/><path d="M7.5 10h5"/>',
    fullscreen:'<path d="M4 8V4h4m8 4V4h-4M4 12v4h4m8-4v4h-4"/>',
    prev:'<path d="m12.5 5-5 5 5 5"/>',
    next:'<path d="m7.5 5 5 5-5 5"/>',
  }[name] || '');
  const icon = name => `<svg class="demo-control-icon" viewBox="0 0 20 20" aria-hidden="true">${controlIcon(name)}</svg>`;
  // Pinta una vista de la planta grabada: lo comparten el reproductor de la demostración y las viñetas de la historieta.
  function paintScene(root,data,f,ctx){
    for(const o of data.plant){
      const el=root.getElementById('demo-'+o.id),s={...f.states[o.id]};
      const next=ctx.next?.states[o.id];
      // Interpolate measured geometry, never Boolean signals or game steps.
      // Pauses, seeking and reduced motion keep the exact recorded state.
      if(next&&!next.removed&&ctx.interpolate){
        const u=ctx.u;
        for(const key of ['volume','beltDistance',...(['game_track','game_gate'].includes(o.type)?[]:['position'])]){
          if(Number.isFinite(s[key])&&Number.isFinite(next[key]))s[key]+=(next[key]-s[key])*u;
        }
        if(o.type==='cargo'&&Math.hypot(next.x-s.x,next.y-s.y)<120){
          s.x+=(next.x-s.x)*u;s.y+=(next.y-s.y)*u;
          s.rotation+=(((next.rotation-s.rotation+540)%360)-180)*u;
        }
      }
      if(s.removed){el.hidden=true;continue;}
      el.hidden=false;
      el.classList.toggle('demo-focus',o.id===ctx.targetId);
      // Mismo pintor que el editor y las ayudas: activo, palanca del selector, luces de torreta/semáforo, sirena, rotor y piloto.
      const active=window.PlantVisuals.paintSignals(el,o,s,ctx.read,{running:ctx.running});
      el.classList.toggle('game-lit',ctx.read(o.lightAddress));
      el.classList.toggle('arcade-powered',o.type==='game_pad'?ctx.read(o.lightAddress):o.type==='game_cell'?ctx.read(o.xAddress)||ctx.read(o.oAddress):active);
      el.style.setProperty('--arcade-progress',s.position||0);
      el.classList.toggle('arcade-open',o.type==='game_gate'&&s.position>=.99);
      el.classList.toggle('is-draining',o.type==='tank'&&ctx.read(o.reverseAddress));
      el.classList.toggle('has-flow',s.flow>0);
      el.style.setProperty('--shaft-angle',(s.shaftAngle||0)+'deg');
      el.style.setProperty('--flow-offset',-(s.flowDistance||0));
      el.style.setProperty('--travel-position',s.position||0);
      el.style.setProperty('--motor-direction',ctx.read(o.reverseAddress)?'reverse':'normal');
      el.style.setProperty('--belt-duration',`${Math.max(.08,24/Math.max(1,Math.abs(o.speed||90)))}s`);
      el.style.setProperty('--belt-offset',((s.beltDistance||0)%24)+'px');
      el.style.setProperty('--pulley-angle',((s.beltDistance||0)/Math.max(1,o.height*.1935)*180/Math.PI)+'deg');
      if(o.type==='arm'){
        el.style.setProperty('--arm-angle',((s.position-.5)*o.angle)+'deg');
        el.classList.toggle('gripping',ctx.read(o.gripAddress));
      }
      const set=(sel,text)=>{const node=el.querySelector(sel);if(node)node.textContent=text;};
      if(o.type==='game_track')set('.arcade-progress',o.stepMode?`Posición ${(s.stepIndex||0)+1} / ${o.steps+1}`:Math.round(s.position*100)+'%');
      if(o.type==='score_display')set('.score-value',String(s.count??f.counts?.[o.address]??0).padStart(2,'0'));
      if(o.type==='game_cell'){
        const x=ctx.read(o.xAddress),z=ctx.read(o.oAddress);
        set('.game-mark',x&&z?'!':x?'×':z?'○':'');
        el.classList.toggle('game-x',x);el.classList.toggle('game-o',z);
      }
      set('.pilot-state',active?'ON':'OFF');
      set('.arcade-result-status',active?'Salida activa':'En espera');
      set('.diverter-route-badge',active?'VÍA B (DESVÍO)':'VÍA A (DIRECTO)');
      set('.chute-counter-badge',`${s.discarded||0} desc.`);
      el.querySelector('.scene-rotor')?.classList.toggle('animacion-girar',active);
      for(const [key,field] of [['low','lowAddress'],['high','highAddress']])el.querySelector('.limit-switch.'+key)?.classList.toggle('limit-active',ctx.read(o[field]));
      window.PlantVisuals?.paintFluid(el,o,s,{running:ctx.running});
      if(o.type==='elevator'){el.style.setProperty('--door-pos',s.doorPosition||0);}
      if(['sensor','color_sensor','liquid_sensor'].includes(o.type))el.classList.toggle('is-detecting',Boolean(s.detected));
      if(o.type==='conveyor')el.classList.toggle('is-jammed',Boolean(s.jammed));
      if(o.type==='motor'){el.classList.toggle('is-overheated',Boolean(s.overheated));el.classList.toggle('is-burned',Boolean(s.burned));const b=el.querySelector('.motor-burnt-banner');if(b)b.hidden=!s.burned;set('.motor-temp-badge',Math.round(s.temperature||25)+'°C');}
      if(o.type==='cargo'){
        el.style.left=s.x+'px';el.style.top=s.y+'px';el.style.transform=`rotate(${s.rotation||0}deg)`;
        el.classList.add('demo-cargo-visible');
        // Stored pieces remain visible; the renderer uses the engine's real slot position.
      }
      if(o.type==='rack'){
        set('.rack-count',`${s.stored||0} / ${o.slots}`);
        const full=(s.stored||0)>=o.slots;
        el.classList.toggle('rack-full',full);set('.rack-full-indicator',full?'LLENO':'LIBRE');
        const indicator=el.querySelector('.rack-full-indicator');
        if(indicator)indicator.title=full?'Rack lleno':'Capacidad disponible';
        el.querySelectorAll('.rack-cell').forEach((cell,i)=>cell.classList.toggle('filled',i<(s.stored||0)));
      }
    }
  }
  function mount(host, lesson) {
    const root = host.shadowRoot || host.attachShadow({mode:'open'});
    const abort = new AbortController();
    let frame = 0, raf = 0, previous = 0, elapsed = 0, playing = false, data, observer, zoom = 1, destroyed = false;
    let timeline, sample, shownStep=-1, stopAt=null, geometry, fit, fitFrame=0, observedWidth=-1, links=null, narrator=null, shownCue=-1;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const listen = (target,type,fn)=>target?.addEventListener(type,fn,{signal:abort.signal});
    root.innerHTML = `<style>:host{display: block;min-width: 0}.loading{padding: 16px;color: var(--n-800)}</style><p class="loading" role="status">Preparando la planta de demostración…</p>`;
    const q = s=>root.querySelector(s);
    function paintPlayControl(active){const button=q('[data-demo=play]'),label=button?.querySelector('.demo-control-label'),glyph=button?.querySelector('.demo-control-icon');if(!button)return;button.setAttribute('aria-label',active?'Pausar demostración':'Reproducir demostración');button.title=button.getAttribute('aria-label');button.classList.toggle('is-playing',active);if(label)label.textContent=active?'Pausar':'Reproducir';if(glyph)glyph.innerHTML=controlIcon(active?'pause':'play');}
    function pause(){playing=false;cancelAnimationFrame(raf);q('#plant-stage')?.classList.remove('simulation-running');paintPlayControl(false);}
    function start(limit=null){pause();stopAt=limit;playing=true;previous=performance.now();paintPlayControl(true);raf=requestAnimationFrame(animate);}
    function seekStep(index,play=false){
      pause();index=Math.max(0,Math.min(data.cues.length-1,index));elapsed=timeline.steps[index];
      if(!play&&data.cues[index].gesture!=='observe')elapsed+=900;
      paint();if(play)start(timeline.steps[index+1]!=null?timeline.steps[index+1]-1:timeline.duration);
    }
    function paint(){
      sample=timeline.sample(elapsed);frame=sample.frame;
      const f=data.frames[frame],read=a=>!!a&&f.on.includes(a);
      q('.demo-time').textContent=`Proceso ${(f.at/1000).toFixed(1)} / ${(data.duration/1000).toFixed(1)} s`;
      q('.demo-time').dataset.processAt=f.at;
      q('input[type=range]').value=String(Math.round(elapsed/100));
      const cue=data.cues[sample.step];
      q('.demo-step-select').value=String(sample.step);
      q('[data-demo=prev]').disabled=sample.step===0;
      q('[data-demo=next]').disabled=sample.step===data.cues.length-1;
      q('.demo-status').textContent=sample.done?'Demostración terminada':sample.kind==='move'?'El cursor se acerca · aún no pulsa':sample.kind==='explain'?'Pausa de explicación · el tiempo del proceso está detenido':'El proceso avanza · observa la planta';
      q('#plant-stage').classList.toggle('simulation-running',playing&&sample.kind==='run');
      if(shownStep!==sample.step){
        shownStep=sample.step;
        q('.demo-step-title').textContent=`${sample.step+1} / ${data.cues.length} · ${cue.title}`;
        q('.demo-step-kicker').textContent=`${sample.step+1}`;
        q('.demo-action').textContent=cue.action;
        q('.demo-expected').textContent=cue.expected;
        q('.demo-why').textContent=cue.why;
        q('.demo-avoid').textContent=cue.avoid;
        const check=q('.demo-check'),phase=q('.demo-phase-label');
        check.dataset.phase=cue.phase||'result';
        phase.textContent=cue.phase==='instruction'?'Qué debes observar ahora':'Resultado comprobado en la planta';
      }
      paintScene(root,data,f,{read,next:data.frames[frame+1],interpolate:sample.kind==='run'&&!reduced.matches,u:Math.max(0,Math.min(1,(sample.at-f.at)/100)),targetId:cue.targetId,running:playing&&sample.kind==='run'||data.version>=3});
      if(links)window.PlantVisuals?.paintFlows(links,id=>f.states[id],playing||data.version>=3);
      if(narrator&&shownCue!==sample.step){shownCue=sample.step;narrator.say(cue.action,cue.mood||'point',{kind:cue.shout?'shout':cue.mood==='happy'||cue.mood==='cheer'?'good':cue.mood==='sad'?'sad':'',sound:false});narrator.step(`PASO ${sample.step+1}/${data.cues.length}`);}
      for(const badge of root.querySelectorAll('[data-demo-address]')){
        const active=read(badge.dataset.demoAddress);
        badge.classList.toggle('on',active);
        badge.classList.toggle('changed',cue.signals.includes(badge.dataset.demoAddress));
        badge.querySelector('b').textContent=active?'1':'0';
      }
      paintCursor();
    }
    function paintCursor(){
      if(!geometry)return;
      const cursor=q('.demo-cursor'),target=data.plant.find(o=>o.id===sample.toId);
      cursor.hidden=!target;
      if(!target)return;
      const source=data.plant.find(o=>o.id===sample.fromId);
      const point=o=>o?{x:o.x+o.width*.5,y:o.y+o.height*.46}:{x:geometry.left+20,y:geometry.top+20};
      const a=point(source),b=point(target),t=sample.kind==='move'&&!reduced.matches?sample.progress:1,e=t*t*(3-2*t);
      cursor.style.left=((a.x+(b.x-a.x)*e-geometry.left)*geometry.scale+geometry.offset)+'px';
      cursor.style.top=((a.y+(b.y-a.y)*e-geometry.top)*geometry.scale)+'px';
      const state=data.frames[frame].states[target.id];
      const clicked=sample.kind==='explain'&&data.cues[sample.step].gesture==='toggle'&&sample.progress<.2;
      cursor.classList.toggle('down',!!state.pressed||clicked);
      cursor.querySelector('span').textContent=state.pressed?'Pulsado':clicked?'Clic':data.cues[sample.step].gesture==='release'?'Soltar':'Cursor guía';
    }
    function animate(now){
      if(!playing)return;
      const dialog=host.closest('dialog');
      if(!host.isConnected||document.hidden||(dialog&&!dialog.open))return pause();
      // A queued animation frame may have a timestamp before the click handler.
      elapsed=Math.min(stopAt??timeline.duration,elapsed+Math.max(0,Math.min(100,now-previous)));previous=now;
      paint();
      if(elapsed>=(stopAt??timeline.duration)){pause();return;}
      raf=requestAnimationFrame(animate);
    }
    const ready=fetch(new URL('practicas/'+lesson.demoFile,base),{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error('No se pudo cargar la demostración.');return r.json();}).then(recording=>{
      if(destroyed)return;
      data=recording;
      if(!data.frames?.length||!data.plant?.length)throw new Error('La demostración no contiene una planta válida.');
      if(data.version>=3)data.frames=PracticeTimeline.expand(data.frames);
      timeline=PracticeTimeline.create(data);
      const styles=['tokens.css','plant-editor.css','studio.css','industrial.css','io-games.css','arcade.css','engineering.css','machines.css','plant-art.css'];
      root.innerHTML=(window.LadderArt?.defs?.()||'')+styles.map(s=>`<link rel="stylesheet" href="${new URL(s+version,base)}">`).join('')+`
      <style>
      :host{display: block;color: var(--n-800);font: var(--fs-lg)/1.5 var(--font-ui)}
      :host(:fullscreen){background: var(--n-0);padding: 20px;overflow: auto}
      *{box-sizing: border-box}.demo-viewport{position: relative;overflow: auto;border: 1px solid var(--n-300);border-radius: var(--r-md);background: var(--n-25);max-height: 65dvh}.demo-sizer{position: relative;overflow: hidden}
      .demo-current-step{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;align-items:start;margin:4px 0 12px;padding:12px 14px;border:1px solid var(--accent-200);border-left:4px solid var(--accent-600);border-radius:var(--r-sm);background:var(--accent-50)}
      .demo-step-kicker{grid-row:1/3;display:grid;place-items:center;min-width:46px;height:46px;border-radius:50%;background:var(--accent-700);color:var(--n-0);font:800 var(--fs-sm) var(--font-mono)}
      .demo-step-title{margin:0;font-size:var(--fs-xl);line-height:1.25}.demo-action{margin:0;color:var(--n-700);font-size:var(--fs-md)}
      #plant-stage{position: absolute;transform-origin: 0 0;background-color: var(--n-25);background-image: radial-gradient(var(--n-300) .8px,transparent .8px);background-size: 20px 20px}
      #plant-stage.arcade{background-color: var(--n-950);color: var(--n-150);background-image: none}
      .scene-object{pointer-events: none}.object-caption,.object-signal{font-size: var(--fs-md) !important}.arcade .object-caption,.arcade .object-signal{color: var(--n-150) !important}
      .scene-object[data-kind="cargo"].demo-cargo-visible{z-index:40!important;filter:drop-shadow(0 6px 5px rgb(15 23 42/.3)) drop-shadow(0 0 7px rgb(37 99 235/.35))}.scene-object[data-kind="cargo"].demo-cargo-visible .object-caption{padding:2px 7px;border-radius:999px;background:rgb(255 255 255/.94);color:var(--n-900)!important;font-weight:800}
      .arcade .scene-object[data-kind^="game_"] .object-caption{display: none} /* Arcade faces already include their names. Keep industrial labels. */
      .scene-object.demo-focus{outline: 3px solid var(--accent-500);outline-offset: 8px;box-shadow: 0 0 0 11px color-mix(in srgb, var(--accent-500) 9%, transparent)}.arcade .scene-object.demo-focus{outline-color: var(--n-0)}
      .demo-cursor{position: absolute;z-index: 1000;pointer-events: none;width: 30px;height: 38px;filter: drop-shadow(0 2px 2px color-mix(in srgb, var(--n-950) 53%, transparent))}.demo-cursor[hidden]{display: none}.demo-cursor svg{width: 30px;height: 38px;position: relative;z-index: 2}.demo-cursor span{position: absolute;top: 34px;left: -14px;font: 600 var(--fs-xs) var(--font-ui);white-space: nowrap;background: var(--n-850);color: var(--n-0);padding: 3px 6px;border-radius: var(--r-sm)}.demo-cursor:before{content: '';position: absolute;left: -15px;top: -15px;width: 30px;height: 30px;border: 3px solid transparent;border-radius: 50%}.demo-cursor.down:before{border-color: var(--warn);background: color-mix(in srgb, var(--warn-line) 50%, transparent);box-shadow: 0 0 0 7px color-mix(in srgb, var(--warn-line) 20%, transparent)}.demo-cursor.down span{background: var(--warn-ink)}
      .demo-nav{display:flex;align-items:center;gap:4px;min-width:0}.demo-nav select{flex:1;min-width:0;height:32px;padding:0 30px 0 9px;border:1px solid var(--n-300);border-radius:var(--r-xs);background:var(--n-0);color:var(--n-800);font:600 var(--fs-xs)/1 var(--font-ui)}.demo-nav button{width:30px;flex:none;padding:0}button:disabled{opacity:.4;cursor:default}
      .demo-status{font-size:var(--fs-sm);color:var(--n-600);margin:8px 0}.demo-check{padding:12px 14px;border:1px solid var(--ok-line,#9dd5bc);border-radius:var(--r-sm);background:var(--ok-bg,#edf9f3)}.demo-check[data-phase="instruction"]{border-color:var(--accent-200);background:var(--accent-50)}.demo-check strong{display:block;color:var(--ok-ink,#12603f);font-size:var(--fs-xs);letter-spacing:.05em;text-transform:uppercase}.demo-check[data-phase="instruction"] strong{color:var(--accent-700)}.demo-check p{margin:5px 0;font-size:var(--fs-md)}.demo-why{color:var(--n-700)}.demo-avoid-box{margin-top:8px;padding:0 12px;border:1px solid var(--warn-line);border-radius:var(--r-sm);background:var(--warn-bg)}.demo-avoid-box summary{min-height:42px;padding:10px 0;color:var(--warn-ink);font-weight:700;cursor:pointer}.demo-avoid{margin:0 0 12px;font-size:var(--fs-md)}.demo-value.changed{outline:2px solid var(--accent-500);outline-offset:1px}
      .scene-object .dock-port{display: none}.scene-object .actuator-fault:empty{display: none}.limit-active{background: var(--ok-bg) !important;color: var(--ok-ink) !important}
      .demo-commandbar{display:grid;grid-template-columns:auto minmax(260px,1fr);align-items:center;gap:6px;margin:8px 0 6px;padding:4px;border:1px solid var(--n-200);border-radius:var(--r-sm);background:var(--n-50)}.demo-controls{display:flex;align-items:center;gap:3px}.demo-controls button:not([data-demo=play]){width:30px;padding:0}.demo-control-icon{width:14px;height:14px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}button{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:30px;min-height:30px;padding:0 9px;border:1px solid var(--n-300);border-radius:var(--r-xs);background:var(--n-0);color:var(--n-800);font:650 var(--fs-xs)/1 var(--font-ui);cursor:pointer}button[data-demo=play]{min-width:96px;background:var(--accent-700);border-color:var(--accent-700);color:var(--n-0)}button[data-demo=play]:hover{background:var(--accent-600)}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent-500);outline-offset:2px}
      .demo-timeline{display:flex;gap:8px;align-items:center;margin:4px 2px}.demo-timeline input{min-width:0;flex:1;height:20px}.demo-timeline .note{margin:0;font-size:var(--fs-xs)}.demo-time{font:600 var(--fs-xs) var(--font-mono);white-space:nowrap}
      @media(max-width:550px){.demo-explanation{grid-template-columns:1fr}.demo-commandbar{grid-template-columns:minmax(0,1fr);gap:4px;padding:3px}.demo-controls{justify-content:flex-start}.demo-nav select{height:34px}.demo-nav button,.demo-controls button{height:34px;min-height:34px}.demo-controls button:not([data-demo=play]){width:34px}}
      .demo-caption{min-height: 70px;margin: 12px 0}
      .demo-values{display: flex;flex-wrap: wrap;gap: 6px;max-height: 130px;overflow: auto}.demo-value{font: var(--fs-sm) var(--font-mono);border: 1px solid var(--n-300);background: var(--n-50);padding: 5px 8px;border-radius: var(--r-sm)}.demo-value.on{background: var(--ok-bg);border-color: var(--ok)}.demo-value b{margin-right: 5px}.note{font-size: var(--fs-sm);color: var(--n-600);margin: 8px 0}
      @media(prefers-reduced-motion:reduce){#plant-stage *{animation: none !important;transition: none !important}}
      </style>
      <div class="demo-current-step" aria-live="polite"><span class="demo-step-kicker">1</span><h4 class="demo-step-title"></h4><p class="demo-action"></p></div>
      <div class="demo-viewport" aria-label="Planta completa y cursor de demostración"><div class="demo-sizer"><div id="plant-stage" inert aria-hidden="true" class="${data.recreation?'arcade':''}"></div><div class="demo-cursor" aria-hidden="true" hidden><svg viewBox="0 0 30 38"><path d="M1 1L3 30L10 23L17 36L23 32L16 20L27 19Z" fill="#236bba" stroke="white" stroke-width="2"/></svg><span>Cursor guía</span></div></div></div>
      <div class="demo-commandbar" aria-label="Controles de la demostración">
        <div class="demo-controls"><button type="button" data-demo="play" aria-label="Reproducir demostración" title="Reproducir demostración">${icon('play')}<span class="demo-control-label">Reproducir</span></button><button type="button" data-demo="reset" aria-label="Volver al inicio" title="Volver al inicio">${icon('reset')}</button><button type="button" data-demo="zoom" aria-label="Ampliar planta" title="Ampliar planta" aria-pressed="false">${icon('expand')}</button><button type="button" data-demo="fullscreen" aria-label="Pantalla completa" title="Pantalla completa">${icon('fullscreen')}</button></div>
        <div class="demo-nav"><button type="button" data-demo="prev" aria-label="Paso anterior" title="Paso anterior">${icon('prev')}</button><select class="demo-step-select" aria-label="Elegir paso de la demostración">${data.cues.map((c,i)=>`<option value="${i}">${i+1}. ${esc(c.title)}</option>`).join('')}</select><button type="button" data-demo="next" aria-label="Siguiente paso" title="Siguiente paso">${icon('next')}</button></div>
      </div>
      <label class="demo-timeline"><span class="note">Recorrido</span><input type="range" min="0" max="${Math.ceil(timeline.duration/100)}" value="0" step="1" aria-label="Recorrer la animación guiada"><output class="demo-time"></output></label>
      <p class="demo-status"></p>
      <div class="demo-caption"><section class="demo-check"><strong class="demo-phase-label">Resultado comprobado en la planta</strong><p class="demo-expected"></p><p class="demo-why"></p></section><details class="demo-avoid-box"><summary>Qué no debe ocurrir</summary><p class="demo-avoid"></p></details></div>
      <details><summary>Señales en este instante · borde azul = cambió en este paso</summary><div class="demo-values" aria-label="Señales de la planta en este instante"></div></details>
      <p class="note">La escena fue grabada con los mismos motores de simulación que usarás. No carga la solución ni acciona Arduino.</p>`;
      const stage=q('#plant-stage');
      let left=Infinity,top=Infinity,right=0,bottom=0;
      for(const o of data.plant){
        left=Math.min(left,o.x-40);top=Math.min(top,o.y-45);right=Math.max(right,o.x+o.width+40);bottom=Math.max(bottom,o.y+o.height+55);
        const el=document.createElement('div');el.id='demo-'+o.id;el.className='scene-object';el.dataset.kind=o.type;
        el.dataset.arcadeSkin=o.arcadeSkin||'';el.classList.toggle('arcade-compact-control',o.height<65);
        Object.assign(el.style,{left:o.x+'px',top:o.y+'px',width:o.width+'px',height:o.height+'px',transform:`rotate(${o.rotation||0}deg)`,zIndex:String(o.z||1)});
        el.style.setProperty('--component-color',o.color);
        el.innerHTML=`<span class="object-caption">${esc(o.label)}</span><div class="scene-graphic">${window.LadderArcade?.graphic(o)||LadderArt.graphic(o)}</div><span class="object-signal">${esc(o.type==='game_track'?o.label+' · ':'')}${esc(o.address)}</span>`;
        el.querySelectorAll('img[src]').forEach(img=>img.src=new URL(img.getAttribute('src'),base).href);
        stage.append(el);
      }
      if(window.LadderPlant&&window.PlantVisuals){
        links=document.createElementNS('http://www.w3.org/2000/svg','svg');
        links.setAttribute('style','position:absolute;left:0;top:0;width:'+right+'px;height:'+bottom+'px;overflow:visible;pointer-events:none;z-index:0');
        links.innerHTML=window.PlantVisuals.overlay(window.LadderPlant.links(data.plant));
        stage.prepend(links);
      }
      // Include every recorded cargo position, not only its initial bounds.
      for(const f of data.frames)for(const o of data.plant){const s=f.states[o.id];if(!s.removed&&Number.isFinite(s.x)){left=Math.min(left,s.x-45);top=Math.min(top,s.y-45);right=Math.max(right,s.x+o.width+55);bottom=Math.max(bottom,s.y+o.height+60);}}
      const width=right-left,height=bottom-top;
      fit=()=>{
        const available=q('.demo-viewport').clientWidth;
        const maxHeight=Math.max(180,Math.min(document.fullscreenElement===host?innerHeight*.55:360,innerHeight*.55));
        const scale=Math.min(available/width,maxHeight/height)*zoom;
        const offset=Math.max(0,(available-width*scale)/2);
        geometry={left,top,scale,offset};
        stage.style.left=offset+'px';
        stage.style.width=right+'px';stage.style.height=bottom+'px';
        stage.style.transform=`scale(${scale}) translate(${-left}px,${-top}px)`;
        q('.demo-sizer').style.width=Math.max(available,width*scale)+'px';q('.demo-sizer').style.height=height*scale+'px';
        if(sample)paintCursor();
      };
      observer=new ResizeObserver(entries=>{
        const width=entries[0]?.contentRect.width;
        if(width===observedWidth)return;
        observedWidth=width;cancelAnimationFrame(fitFrame);
        fitFrame=requestAnimationFrame(()=>{if(!destroyed)fit();});
      });observer.observe(host);fit();
      q('.demo-values').innerHTML=Object.entries(data.signals).map(([a,name])=>`<span class="demo-value" data-demo-address="${esc(a)}" title="${esc(name)}"><b>0</b>${esc(name)} · ${esc(a)}</span>`).join('');
      listen(root,'click',e=>{
        const action=e.target.closest('[data-demo]')?.dataset.demo;
        if(action==='play'){
          if(playing)return pause();
          if(elapsed===timeline.duration){elapsed=0;paint();}
          start();
        }else if(action==='reset'){pause();frame=0;elapsed=0;paint();}
        else if(action==='prev')seekStep(sample.step-1);
        else if(action==='next')seekStep(sample.step+1,true);
        else if(action==='fullscreen'){
          const task=document.fullscreenElement===host?document.exitFullscreen():host.requestFullscreen?.();
          task?.catch(()=>{q('.demo-status').textContent='El navegador no permite pantalla completa. Usa Ampliar planta o el zoom del navegador.';});
        }
        else if(action==='zoom'){zoom=zoom===1?2:1;const button=e.target.closest('[data-demo=zoom]');button.setAttribute('aria-pressed',String(zoom>1));button.setAttribute('aria-label',zoom===1?'Ampliar planta':'Ajustar planta');button.title=button.getAttribute('aria-label');button.querySelector('.demo-control-icon').innerHTML=controlIcon(zoom===1?'expand':'fit');fit();}
      });
      listen(q('input[type=range]'),'input',e=>{pause();elapsed=Math.min(timeline.duration,Number(e.target.value)*100);paint();});
      listen(q('.demo-step-select'),'change',e=>seekStep(Number(e.target.value)));
      listen(document,'fullscreenchange',()=>{const button=q('[data-demo=fullscreen]');if(button){button.setAttribute('aria-label',document.fullscreenElement===host?'Salir de pantalla completa':'Pantalla completa');button.title=button.getAttribute('aria-label');}fit();});
      listen(window,'resize',fit);
      if(!host.requestFullscreen)q('[data-demo=fullscreen]').hidden=true;
      listen(host.closest('dialog'),'close',pause);listen(document,'visibilitychange',()=>{if(document.hidden)pause();});listen(window,'pagehide',pause);listen(reduced,'change',pause);
      paint();
    }).catch(error=>{
      if(error.name==='AbortError'||destroyed)return;
      root.innerHTML='<p role="alert" class="loading">No se pudo cargar la planta de demostración. Cierra y vuelve a abrir la guía; comprueba tu conexión. Las instrucciones escritas siguen disponibles.</p>';
    });
    return {ready,destroy(){destroyed=true;pause();cancelAnimationFrame(fitFrame);abort.abort();observer?.disconnect();narrator?.destroy();}};
  }
  // ── Lo que comparte con las viñetas de la historieta (comic-scene.js): estilos, demostraciones grabadas y el pintor de la planta ──
  const SHEETS = ['tokens.css','plant-editor.css','studio.css','industrial.css','io-games.css','arcade.css','engineering.css','machines.css','plant-art.css'];
  const recordings = new Map();
  function recording(file) {
    const url = new URL('practicas/' + file, base).href;
    if (!recordings.has(url)) recordings.set(url, fetch(url).then(r => { if (!r.ok) throw new Error('No se pudo cargar la demostración.'); return r.json(); }).then(d => { if (d.version >= 3) d.frames = PracticeTimeline.expand(d.frames); return d; }));
    return recordings.get(url);
  }
  // Instante de la demostración: 'inicio', el id de un paso del guion (al terminar de cumplirse) o segundos de proceso.
  function frameAt(data, at) {
    if (at === undefined || at === 'inicio') return 0;
    let time = Number(at) * 1000;
    if (typeof at === 'string' && !Number.isFinite(time)) {
      // «paso:press» = el instante en que el mando se acciona; «paso» a secas = cuando ya se cumplió lo esperado.
      const [id, moment] = at.split(':'), cues = data.cues.filter(c => c.stepId === id);
      const cue = moment ? cues.find(c => ['press','toggle','hold'].includes(c.gesture)) || cues[0] : cues.at(-1);
      if (!cue) return 0;
      time = cue.at + (moment ? 140 : 300);
    }
    let index = 0;
    for (let i = 0; i < data.frames.length; i++) { if (data.frames[i].at <= time) index = i; else break; }
    return index;
  }
  const assetUrl = (path, raw) => raw ? new URL(path, base).href : new URL(path + version, base).href;
  window.PracticePlant=Object.freeze({mount,recording,frameAt,paintScene,SHEETS,assetUrl});
})();
