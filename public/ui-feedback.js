/* Local, optional interaction sounds. No network requests, autoplay or hover tones. */
(() => {
  const key='ladderlab-feedback-v1';
  let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}');}catch{}
  const prefs={interface:saved.interface!==false,plant:saved.plant!==false,volume:Math.max(0,Math.min(1,Number.isFinite(saved.volume)?saved.volume:.3))};
  let audio,master,last=0,played=0;const voices=new Set();
  const speaker='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4m12-1q4 4 0 8m3-11q7 7 0 14"/></svg>';
  const button=document.createElement('button');button.id='ui-feedback-toggle';button.title='Sonidos y respuesta de la aplicación';
  document.querySelector('.workspace-tabs').append(button);
  const dialog=document.createElement('dialog');dialog.id='ui-feedback-dialog';dialog.setAttribute('aria-labelledby','feedback-title');
  dialog.innerHTML=`<div class="dialog-heading"><div><span class="eyebrow">TU ESPACIO DE TRABAJO</span><h2 id="feedback-title">Sonido y feedback</h2></div><button type="button" data-close aria-label="Cerrar ajustes de sonido">${ico("x")}</button></div><p>Confirmaciones breves para trabajar con confianza. Tú eliges qué escuchar.</p><label class="audio-option"><span><strong>Interfaz</strong><small>Selección, conexión, guardado y avisos.</small></span><input id="feedback-interface" type="checkbox"></label><label class="audio-option"><span><strong>Planta y juegos</strong><small>Motores, pulsadores y alarmas del proceso.</small></span><input id="feedback-plant" type="checkbox"></label><label class="audio-volume" for="feedback-volume"><span>Volumen general <output id="feedback-volume-value"></output></span><input id="feedback-volume" type="range" min="0" max="100" step="5"></label><div class="dialog-actions"><button type="button" id="feedback-preview">Escuchar prueba</button><button type="button" data-close class="primary">Listo</button></div>`;
  document.body.append(dialog);
  function stop(){for(const osc of voices){try{osc.stop();}catch{}}voices.clear();}
  function sync(){
    if(master)master.gain.setValueAtTime(prefs.interface&&!document.hidden?prefs.volume:0,audio.currentTime);
    if(!prefs.interface||!prefs.volume)stop();
    window.PlantAudio?.setPreferences({enabled:prefs.plant,volume:prefs.volume});
    button.innerHTML=speaker+`<span>${!prefs.interface&&!prefs.plant||!prefs.volume?'Silenciado':'Audio'}</span>`;
    button.setAttribute('aria-label','Ajustes de audio');
    document.getElementById('feedback-interface').checked=prefs.interface;
    document.getElementById('feedback-plant').checked=prefs.plant;
    document.getElementById('feedback-volume').value=prefs.volume*100;
    document.getElementById('feedback-volume-value').textContent=Math.round(prefs.volume*100)+'%';
  }
  function save(){try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}sync();}
  async function unlock(){
    if(!prefs.interface)return;
    try{if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new C();master=audio.createGain();master.gain.value=prefs.volume;master.connect(audio.destination);}if(audio.state==='suspended')await audio.resume();}catch{}
  }
  function play(kind='tap'){
    if(!prefs.interface||!prefs.volume||document.hidden||!audio||audio.state!=='running'||voices.size>8)return;
    const now=performance.now();if(now-last<60&&kind==='tap')return;last=now;
    const notes={tap:[[900,0,.035]],open:[[420,0,.08],[630,.04,.09]],success:[[660,0,.1],[880,.08,.14]],error:[[240,0,.12],[190,.13,.17]],start:[[440,0,.07],[660,.06,.1],[880,.13,.12]],stop:[[550,0,.09],[330,.08,.12]],wire:[[1250,0,.055],[1650,.035,.06]]}[kind]||[[800,0,.04]];
    played++;
    for(const [freq,offset,duration] of notes){const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+offset;osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.085,at+.008);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);osc.connect(gain);gain.connect(master);voices.add(osc);osc.start(at);osc.stop(at+duration+.01);osc.onended=()=>{voices.delete(osc);osc.disconnect();gain.disconnect();};}
  }
  button.onclick=()=>{sync();dialog.showModal();play('open');};
  document.getElementById('feedback-interface').onchange=e=>{prefs.interface=e.target.checked;save();if(prefs.interface)unlock().then(()=>play('success'));};
  document.getElementById('feedback-plant').onchange=e=>{prefs.plant=e.target.checked;save();};
  document.getElementById('feedback-volume').oninput=e=>{prefs.volume=Number(e.target.value)/100;save();};
  document.getElementById('feedback-volume').onchange=()=>play('tap');
  document.getElementById('feedback-preview').onclick=async()=>{await unlock();play('success');};
  document.addEventListener('pointerdown',event=>{if(event.isTrusted)unlock();},{capture:true,passive:true});
  document.addEventListener('keydown',event=>{if(event.isTrusted&&(event.key==='Enter'||event.key===' '))unlock();},{capture:true});
  document.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b||b.disabled||b.closest('#rungs-container,#plant-canvas')||b.id==='feedback-preview'||b.id==='toggle-run')return;
    play(b.matches('[data-port]')?'wire':'tap');
  });
  let wasRunning=running;
  addEventListener('simulation-mode',()=>{if(wasRunning!==running)play(running?'start':'stop');wasRunning=running;});
  addEventListener('studio-notice',event=>{
    const {kind,message}=event.detail;play(message==='Terminales conectados.'?'wire':kind==='error'?'error':kind==='success'?'success':'tap');
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();if(master)master.gain.value=0;}else sync();});
  window.UIFeedback={play,setPlant:enabled=>{prefs.plant=enabled;save();},get state(){return{...prefs,status:audio?.state||'idle',played,voices:voices.size};}};
  sync();
})();
