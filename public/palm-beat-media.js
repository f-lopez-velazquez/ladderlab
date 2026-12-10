/* Palm Beat: original synthesized audio and local, offline storage. No remote assets. */
(function (root) {
  'use strict';
  const SETTINGS_KEY = 'codego-palm-beat-settings-v1';
  const PINATA_SETTINGS_KEY = SETTINGS_KEY + '-pinata';
  const RECORDS_KEY = 'codego-palm-beat-records-v1';
  const MAX_RECORDS = 1000;
  const RECORD_FIELDS = ['id', 'names', 'players', 'team', 'group', 'song', 'level', 'difficulty', 'date', 'score', 'precision', 'maxCombo', 'elapsedMs', 'stage', 'category', 'status'];
  const EFFECTS = {
    menu: [330, 440], select: [660], start: [330, 440, 660], countdown: [440],
    perfect: [880, 1320], good: [660, 880], combo: [523, 659, 784, 1047],
    miss: [164, 110], life: [220, 164], gameover: [330, 247, 196, 130],
    complete: [523, 659, 784, 1047, 1175], victory: [392, 523, 659, 784, 1047],
    record: [659, 784, 988, 1318, 1568],
  };
  const text = (value, limit = 120) => String(value ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, limit);
  const numeric = (value, min, max, fallback = min) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Number(value))) : fallback;
  const Sound = typeof module !== 'undefined' && module.exports ? require('./palm-beat-sound') : root.PalmBeatSound;
  const Ident = typeof module !== 'undefined' && module.exports ? require('./palm-beat-identity') : root.PalmBeatIdentity;
  const Songs = typeof module !== 'undefined' && module.exports ? require('./palm-beat-songs') : root.PalmBeatSongs;
  const Voices = typeof module !== 'undefined' && module.exports ? require('./palm-beat-voices') : root.PalmBeatVoices;
  const FX_KINDS = ['handclap','tableslap','pneumatic','jam-crunch','stick','impact','spark','web-thwip','coin-ding','umpa-stomp','pinata-whack','sleigh-jingle','pad-punch','plush-squish'];
  const now = () => root.performance?.now() ?? Date.now();
  const SONG_TRIM = 1.35; // composed songs are mixed a little hotter than the Classic groove so the melody leads
  const auto = (param, method, ...args) => { try { param?.[method]?.(...args); } catch { /* best effort on minimal Web Audio implementations */ } };
  function storage() {
    try { return root.localStorage; } catch { return null; }
  }
  function readJSON(key, fallback) {
    try { const source = storage()?.getItem(key); return source ? JSON.parse(source) : fallback; } catch { return fallback; }
  }
  function writeJSON(key, value) {
    const local = storage();
    if (!local) throw new Error('El navegador no permite guardar datos locales. Exporta tus resultados antes de cerrar.');
    try { local.setItem(key, JSON.stringify(value)); } catch { throw new Error('No se pudo guardar: el almacenamiento local está lleno o bloqueado. Exporta tus resultados.'); }
  }
  const isSoloPinata = cfg => cfg?.edition === 'pinata' && cfg.players !== 2;
  const isSettings = value => !!value && typeof value === 'object' && !Array.isArray(value);
  function loadSettings(players, edition) {
    const saved = (players===1||players===2?readJSON(SETTINGS_KEY+'-'+players,null):null)||readJSON(SETTINGS_KEY, null);
    if (edition === 'pinata' && players === 1) {
      const own = readJSON(PINATA_SETTINGS_KEY, null);
      return isSettings(own) ? own : isSoloPinata(saved) ? saved : null;
    }
    if (!isSettings(saved)) return null;
    if (isSoloPinata(saved)) {
      // A prior release may have saved Piñata settings under the shared key.
      const { pairControl, combinedPiston, combinedPistonPrepared, combinedPistonPlant, ...shared } = saved;
      return shared;
    }
    return saved;
  }
  function saveSettings(raw) {
    if (!isSettings(raw)) throw new Error('Configuración Palm Beat no válida.');
    if (JSON.stringify(raw).length > 100000) throw new Error('La configuración es demasiado grande. Guarda imágenes y audio en la biblioteca de recursos.');
    if (isSoloPinata(raw)) { writeJSON(PINATA_SETTINGS_KEY, raw); return; }
    writeJSON(SETTINGS_KEY, raw);
    if(raw.players===1||raw.players===2)writeJSON(SETTINGS_KEY+'-'+raw.players,raw);
  }
  const nameKey=name=>String(name??'').normalize('NFKD').replace(/\p{M}/gu,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-MX');
  function rankRecords(rows,limit=6){
    const seen=new Set();
    return [...rows].sort((a,b)=>b.score-a.score||b.precision-a.precision||b.maxCombo-a.maxCombo||a.date.localeCompare(b.date)).filter(r=>{
      const key=JSON.stringify([r.category,(r.names||[]).map(nameKey).sort()]);
      if(seen.has(key))return false;seen.add(key);return true;
    }).slice(0,limit);
  }
  function record(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Registro de puntuación no válido.');
    const players = Number(raw.players) === 2 ? 2 : 1;
    let namesSource = raw.names;
    if (typeof namesSource === 'string' && namesSource.startsWith('[')) { try { namesSource = JSON.parse(namesSource); } catch {} }
    const names = Array.isArray(namesSource) ? namesSource.slice(0, players).map(n => text(n, 60).trim().replace(/\s+/g,' ')) : text(namesSource, 121).split(' / ').slice(0, players);
    const date = new Date(raw.date ?? Date.now());
    if (!Number.isFinite(date.getTime()) || !raw.category || String(raw.category).length > 10000 || !Number.isFinite(Number(raw.score)) || !Number.isFinite(Number(raw.precision))) throw new Error('El resultado requiere fecha, puntuación, precisión y categoría de nivel válidas.');
    if(names.length!==players||names.some(n=>!nameKey(n))||new Set(names.map(nameKey)).size!==players)throw new Error('Cada jugador debe tener un nombre distinto y completo.');
    return {
      id: text(raw.id || `${Date.now().toString(36)}-${root.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)}`, 90),
      names, players, team: text(raw.team, 80), group: text(raw.group, 60), song: text(raw.song || 'Pulso original', 120),
      level: text(raw.level, 100), difficulty: text(raw.difficulty, 40), date: date.toISOString(),
      score: Math.round(numeric(raw.score, 0, 1e9)), precision: numeric(raw.precision, 0, 100),
      maxCombo: Math.round(numeric(raw.maxCombo, 0, 1e6)), category: text(raw.category, 10000),
      elapsedMs:Math.round(numeric(raw.elapsedMs,0,31536000000)),stage:Math.round(numeric(raw.stage,1,1000000,1)),
      status: raw.status === 'complete' ? 'complete' : 'gameover',
    };
  }
  function loadRecords() {
    const saved = readJSON(RECORDS_KEY, []);
    if (!Array.isArray(saved)) return [];
    return saved.slice(0, MAX_RECORDS).flatMap(r => { try { return [record(r)]; } catch { return []; } });
  }
  function addRecord(raw) {
    const item = record(raw), rows = loadRecords();
    const index = rows.findIndex(r => r.id === item.id);
    if (index >= 0) rows.splice(index, 1);
    rows.unshift(item);
    writeJSON(RECORDS_KEY, rows.slice(0, MAX_RECORDS));
    return item;
  }
  function clearRecords() { writeJSON(RECORDS_KEY, []); }
  function csvCell(value) {
    let source = Array.isArray(value) ? JSON.stringify(value) : String(value ?? '');
    // Quoting alone does not stop spreadsheet formula execution.
    if (/^[\s]*[=+\-@]/.test(source)) source = "'" + source;
    return '"' + source.replace(/"/g, '""') + '"';
  }
  function exportRecords(format = 'json', rows = loadRecords()) {
    const valid = rows.slice(0, MAX_RECORDS).map(record);
    if (format === 'csv') return '\ufeff' + [RECORD_FIELDS.join(','), ...valid.map(r => RECORD_FIELDS.map(k => csvCell(r[k])).join(','))].join('\r\n');
    return JSON.stringify({ format: 'codego-palm-beat-records', version: 1, records: valid }, null, 2);
  }
  function parseCSV(source) {
    const rows = []; let row = [], field = '', quoted = false;
    for (let i = 0; i < source.length; i++) {
      const char = source[i];
      if (char === '"') { if (quoted && source[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted; }
      else if (char === ',' && !quoted) { row.push(field); field = ''; }
      else if ((char === '\n' || char === '\r') && !quoted) { if (char === '\r' && source[i + 1] === '\n') i++; row.push(field); if (row.some(Boolean)) rows.push(row); row = []; field = ''; }
      else field += char;
    }
    if (quoted) throw new Error('CSV incompleto: falta cerrar una comilla.');
    if (field || row.length) { row.push(field); rows.push(row); }
    const header = rows.shift();
    if (!header || !RECORD_FIELDS.every(f => header.includes(f))) throw new Error('El CSV no contiene las columnas de Palm Beat.');
    return rows.map(values => Object.fromEntries(header.map((key, i) => [key, (values[i] || '').replace(/^'(?=[\s]*[=+\-@])/, '')])));
  }
  function importRecords(source) {
    if (typeof source !== 'string' || source.length > 12000000) throw new Error('El archivo de resultados es demasiado grande o no es texto.');
    const clean = source.replace(/^\ufeff/, '').trim();
    let rows;
    try { const data = JSON.parse(clean); rows = Array.isArray(data) ? data : data.records; }
    catch { rows = parseCSV(clean); }
    if (!Array.isArray(rows) || rows.length > MAX_RECORDS) throw new Error(`Se admiten como máximo ${MAX_RECORDS} resultados por archivo.`);
    const valid = rows.map(record); // Validate all before changing persistent data.
    const merged = [...valid, ...loadRecords()];
    const seen = new Set();
    const result = merged.filter(r => !seen.has(r.id) && seen.add(r.id)).slice(0, MAX_RECORDS);
    writeJSON(RECORDS_KEY, result);
    return valid.length;
  }

  class Store {
    constructor(indexedDB = root.indexedDB) { this.indexedDB = indexedDB; this.opening = null; }
    async open() {
      if (!this.indexedDB) throw new Error('IndexedDB no está disponible. Los archivos de audio e imagen necesitan almacenamiento local habilitado.');
      if (!this.opening) this.opening = new Promise((resolve, reject) => {
        const request = this.indexedDB.open('codego-palm-beat', 1);
        request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('assets')) request.result.createObjectStore('assets'); };
        request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); this.opening = null; }; resolve(request.result); };
        request.onerror = () => { this.opening = null; reject(new Error('No se pudo abrir la biblioteca local de Palm Beat.')); };
        request.onblocked = () => { this.opening = null; reject(new Error('Otra pestaña está bloqueando la biblioteca de Palm Beat. Cierra esa pestaña e inténtalo otra vez.')); };
      });
      return this.opening;
    }
    async transaction(key, mode, value, operation) {
      if (typeof key !== 'string' || !key || key.length > 200) throw new Error('Identificador de recurso no válido.');
      const database = await this.open();
      return new Promise((resolve, reject) => {
        const tx = database.transaction('assets', mode), store = tx.objectStore('assets');
        let result;
        const request = operation === 'delete' ? store.delete(key) : mode === 'readwrite' ? store.put(value, key) : store.get(key);
        request.onsuccess = () => { result = request.result; };
        tx.oncomplete = () => resolve(result);
        tx.onabort = tx.onerror = () => reject(new Error('No se pudo guardar o leer el recurso. Comprueba el espacio disponible del navegador.'));
      });
    }
    get(key) { return this.transaction(key, 'readonly'); }
    put(key, value) { return this.transaction(key, 'readwrite', value); }
    delete(key) { return this.transaction(key, 'readwrite', undefined, 'delete'); }
    async close() { if (this.opening) (await this.opening).close(); this.opening = null; }
  }

  function validateAudio(blob) {
    const type = String(blob?.type || '').split(';')[0].toLowerCase();
    const valid = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/wave', 'audio/x-wav', 'audio/ogg', 'application/ogg'].includes(type);
    const extension = /\.(mp3|wav|ogg)$/i.test(blob?.name || '');
    if (!blob || typeof blob.arrayBuffer !== 'function' || !blob.size) throw new Error('Selecciona un archivo de audio MP3, WAV u OGG.');
    if (!valid && !(extension && (!type || type === 'application/octet-stream'))) throw new Error('Formato de audio no compatible. Utiliza MP3, WAV u OGG.');
    if (blob.size > 40 * 1024 * 1024) throw new Error('El audio supera el límite de 40 MB.');
    return blob;
  }
  // Original drum kit, rendered once into local PCM buffers. No samples, network or licences required.
  const DRUMS=['kick','snare','tom-low','tom-high','hihat','open-hat','ride','crash','splash'];
  function drumPCM(kind,sampleRate=44100){
    const duration={kick:.48,snare:.28,'tom-low':.48,'tom-high':.3,hihat:.09,'open-hat':.45,ride:1.1,crash:1.65,splash:.65}[kind]||.3;
    const data=new Float32Array(Math.ceil(sampleRate*duration));let phase=0,prev=0,seed=7411;
    for(let i=0;i<data.length;i++){
      const t=i/sampleRate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1,high=noise-prev;prev=noise;let value;
      if(kind==='kick'){
        // Deep punchy 808/909 kick with pitch drop (165 Hz -> 46 Hz) and sub-bass body
        phase+=2*Math.PI*(46+145*Math.exp(-t*44))/sampleRate;
        const sub=Math.sin(phase)*Math.exp(-t*8.8);
        const punch=Math.sin(phase*1.8)*0.18*Math.exp(-t*26);
        const click=high*0.22*Math.exp(-t*210);
        value=sub+punch+click;
      }else if(kind.startsWith('tom')){
        const f=kind==='tom-low'?95:175;
        phase+=2*Math.PI*(f+f*0.85*Math.exp(-t*22))/sampleRate;
        value=(Math.sin(phase)+0.22*Math.sin(phase*1.58))*Math.exp(-t*11)+high*0.06*Math.exp(-t*60);
      }else if(kind==='snare'){
        // Dual resonant body (185 Hz + 280 Hz) + sizzling metallic wire snap
        const bodyA=Math.sin(2*Math.PI*185*t)*0.42*Math.exp(-t*26);
        const bodyB=Math.sin(2*Math.PI*280*t)*0.22*Math.exp(-t*36);
        const wire=high*0.62*Math.exp(-t*17);
        value=bodyA+bodyB+wire;
      }else{
        const decay={hihat:68,'open-hat':13,ride:4.2,crash:3.1,splash:8.5}[kind]||8;
        // Roland metallic cluster [263, 400, 421, 474, 587, 845] Hz
        const metal=[263,400,421,474,587,845,1250].reduce((sum,f,n)=>sum+Math.sin(2*Math.PI*f*t)*(n%2?0.08:0.12),0);
        value=(high*0.3+metal)*Math.exp(-t*decay);
        if(kind==='ride')value+=0.25*Math.sin(2*Math.PI*1250*t)*Math.exp(-t*6);
        else if(kind==='splash')value+=high*0.2*Math.exp(-t*14);
      }
      data[i]=Math.tanh(value*1.36)*Math.min(1,t*2000)*Math.min(1,(duration-t)*110);
    }
    return data;
  }
  // Dedicated industrial & tactile gesture FX buffers (kept in fxKit so kit.size remains 9 drums).
  function fxPCM(kind, sampleRate = 44100) {
    const duration = { handclap: .24, tableslap: .22, pneumatic: .19, 'jam-crunch': .36, stick: .07, impact: .18, spark: .14, 'web-thwip': .22, 'coin-ding': .34, 'umpa-stomp': .24, 'pinata-whack': .28, 'sleigh-jingle': .34, 'pad-punch': .22, 'plush-squish': .24 }[kind] || .2;
    const data = new Float32Array(Math.ceil(sampleRate * duration));
    let phase = 0, band = 0, prev = 0, seed = 9187;
    for (let i = 0; i < data.length; i++) {
      const t = i / sampleRate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1, high = noise - prev; prev = noise;
      band += 0.28 * (noise - band);
      let v = 0;
      if (kind === 'handclap') {
        // Multi-burst 909-style clap transient for combined color claps ("aplaudir").
        const env = (t < .011 ? Math.exp(-t * 210) : t < .022 ? Math.exp(-(t - .011) * 200) : t < .034 ? Math.exp(-(t - .022) * 180) : 0) + .58 * Math.exp(-Math.max(0, t - .028) * 19);
        const body = Math.sin(2 * Math.PI * 1140 * t) * .35 + Math.sin(2 * Math.PI * 1680 * t) * .22;
        v = (high * .72 + band * .45 + body * .4) * env;
      } else if (kind === 'tableslap') {
        // Deep dual-palm table slam ("presionar contra la mesa las dos palmas").
        phase += 2 * Math.PI * (76 + 150 * Math.exp(-t * 55)) / sampleRate;
        v = Math.sin(phase) * .78 * Math.exp(-t * 18) + band * .55 * Math.exp(-t * 36) + high * .24 * Math.exp(-t * 110);
      } else if (kind === 'pneumatic') {
        // Crisp 24V solenoid click + compressed air cylinder punch.
        phase += 2 * Math.PI * (115 + 190 * Math.exp(-t * 70)) / sampleRate;
        v = Math.sin(phase) * .52 * Math.exp(-t * 26) + high * .48 * Math.exp(-t * 42) + Math.sin(2 * Math.PI * 2400 * t) * .2 * Math.exp(-t * 180);
      } else if (kind === 'impact') {
        phase += 2 * Math.PI * (62 + 155 * Math.exp(-t * 65)) / sampleRate;
        v = Math.sin(phase) * .65 * Math.exp(-t * 24) + high * .4 * Math.exp(-t * 90);
      } else if (kind === 'spark') {
        v = (high * .5 + Math.sin(2 * Math.PI * 4870 * t) * .16) * Math.exp(-t * 48);
      } else if (kind === 'web-thwip') {
        // Spider-Man web shooter: pressurized valve burst + taut silk snap + resonant chord.
        const valve = high * .64 * Math.exp(-t * 34);
        phase += 2 * Math.PI * (320 + 1850 * Math.exp(-t * 32)) / sampleRate;
        const snap = (Math.sin(phase) * .54 + Math.sin(2 * Math.PI * 640 * t) * .22) * Math.exp(-t * 18);
        v = valve + snap + band * .3 * Math.exp(-t * 28);
      } else if (kind === 'coin-ding') {
        // Crisp 8-bit coin pickup chime: B5 (987.77 Hz) -> E6 (1318.51 Hz) with bright harmonics.
        const freq = t < .068 ? 987.77 : 1318.51;
        const env = t < .068 ? Math.exp(-t * 9) : Math.exp(-(t - .068) * 10);
        const harm = Math.sin(2 * Math.PI * freq * t) * .68 + Math.sin(4 * Math.PI * freq * t) * .22 + Math.sin(6 * Math.PI * freq * t) * .1;
        v = harm * env;
      } else if (kind === 'umpa-stomp') {
        // Bouncy Mushroom/Umpalumpa stomp boing with playful square overtone.
        phase += 2 * Math.PI * (160 + 360 * Math.sin(Math.min(1, t / .13) * Math.PI)) / sampleRate;
        v = (Math.sin(phase) * .68 + Math.sin(phase * 2) * .18) * Math.exp(-t * 13) + band * .26 * Math.exp(-t * 32);
      } else if (kind === 'pinata-whack') {
        // Wooden stick crack + clay pot break + sparkling candy cascade.
        phase += 2 * Math.PI * (180 + 310 * Math.exp(-t * 75)) / sampleRate;
        const candy = t > .025 ? (high * .38 + Math.sin(2 * Math.PI * 2800 * t) * .16 + Math.sin(2 * Math.PI * 3520 * t) * .15 + Math.sin(2 * Math.PI * 4180 * t) * .12) * Math.exp(-(t - .025) * 15) : 0;
        v = Math.sin(phase) * .68 * Math.exp(-t * 24) + band * .42 * Math.exp(-t * 44) + candy;
      } else if (kind === 'sleigh-jingle') {
        // Triple shake festive sleigh bells shimmer.
        const shake = Math.exp(-t * 16) + (t > .055 ? .82 * Math.exp(-(t - .055) * 16) : 0) + (t > .11 ? .68 * Math.exp(-(t - .11) * 15) : 0);
        const bells = [2637, 3136, 3951, 4698, 5274].reduce((s, f, idx) => s + Math.sin(2 * Math.PI * f * t) * (.17 - idx * .02), 0);
        v = (bells + high * .24) * shake;
      } else if (kind === 'pad-punch') {
        // Heavy leather wall-pad thud + glove whip + dojo gong overtone.
        phase += 2 * Math.PI * (48 + 195 * Math.exp(-t * 62)) / sampleRate;
        const gong = (Math.sin(2 * Math.PI * 330 * t) * .16 + Math.sin(2 * Math.PI * 660 * t) * .08) * Math.exp(-t * 12);
        v = Math.sin(phase) * .85 * Math.exp(-t * 18) + band * .52 * Math.exp(-t * 30) + high * .3 * Math.exp(-t * 95) + gong;
      } else if (kind === 'plush-squish') {
        // Cute elastic plushie squeeze + bubbly kawaii pop.
        phase += 2 * Math.PI * (260 + 420 * Math.sin(Math.min(1, t / .14) * Math.PI)) / sampleRate;
        const bubble = t > .06 ? Math.sin(2 * Math.PI * (1480 + 640 * ((t - .06) / .18)) * t) * .22 * Math.exp(-(t - .06) * 22) : 0;
        v = Math.sin(phase) * .62 * Math.exp(-t * 15) + band * .16 * Math.exp(-t * 28) + bubble;
      } else if (kind === 'jam-crunch') {
        // Cardboard/metal crate buckling against the conveyor end bulkhead.
        phase += 2 * Math.PI * (58 + 75 * Math.exp(-t * 22)) / sampleRate;
        const crumple = (t > .04 ? Math.exp(-(t - .04) * 24) : 0) * (band * .7 + Math.sin(2 * Math.PI * 142 * t) * .45);
        v = Math.sin(phase) * .68 * Math.exp(-t * 12) + band * .52 * Math.exp(-t * 16) + crumple;
      } else {
        // Sample-accurate rim/stick count-in click.
        v = (Math.sin(2 * Math.PI * 1480 * t) * .65 + Math.sin(2 * Math.PI * 2380 * t) * .35 + high * .22) * Math.exp(-t * 95);
      }
      data[i] = Math.tanh(v * 1.35) * Math.min(1, t * 2200) * Math.min(1, (duration - t) * 120);
    }
    return data;
  }
  // Three band-limited harmonic tables, reused by every pitched voice instead of oscillator pairs.
  function voicePCM(voice,size=512){
    const data=new Float32Array(size),harmonics=voice==='bass'?[1,.32,.13,.045]:voice==='pad'?[1,.22,.09,.04]:[1,.42,.2,.09,.045];
    const sum=harmonics.reduce((a,b)=>a+b,0);
    for(let i=0;i<size;i++)data[i]=harmonics.reduce((v,g,h)=>v+Math.sin(2*Math.PI*i/size*(h+1))*g,0)/sum;
    return data;
  }
  function hapticFeedback(pattern=[30]){
    try{
      if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')navigator.vibrate(pattern);
    }catch{}
  }
  function grooveEvents({from=0,to=1000,seed=0,phases=[],edition='classic'}={}){
    const events=[];
    for(const p of phases){const start=p.stageStartMs||0,end=Math.min(to,p.nextStageAt??Infinity),step=p.beatMs/4;
      for(let tick=Math.max(0,Math.ceil((from-start)/step-1e-8));start+tick*step<end;tick++){
        const at=start+tick*step,slot=tick%16,bar=Math.floor(tick/16),phrase=Math.floor(bar/4),variant=((seed>>>0)+phrase+p.stage)%4,fill=bar%4===3,level=p.learning?0:Math.min(3,Math.floor((p.stage||1)/2));
        const add=(drum,velocity)=>events.push({id:`g:${start}:${tick}:${drum}`,at,drum,velocity});
        if(edition==='spiderman'){
          if(slot%2===0)add(slot===14?'open-hat':'hihat',slot%4===0?.38:.22);
          else add('hihat',.12);
          if([0,3,6,8,10,14].includes(slot))add('kick',slot===0||slot===8?.84:.58);
          if(slot===4||slot===12||(bar%2===1&&(slot===14||slot===15)))add('snare',slot===4||slot===12?.7:.42);
          if(bar%4===0&&slot===0)add('crash',.32);
          continue;
        }
        if(edition==='mario'){
          if(slot%2===0)add(slot===14?'open-hat':'hihat',slot%4===0?.34:.2);
          if([0,4,8,12].includes(slot))add('kick',slot===0?.8:.66);
          if([2,6,10,14].includes(slot))add('snare',.6);
          if([3,7,15].includes(slot))add('tom-high',.34);
          if(bar%8===0&&slot===0)add('crash',.26);
          continue;
        }
        if(edition==='pinata'){
          // Tumbao / Cumbia fiesta groove
          if(slot%2===0)add([2,6,10,14].includes(slot)?'open-hat':'hihat',slot%4===2?.32:.2);
          if([0,3,6,8,11,14].includes(slot))add('kick',slot===0||slot===8?.82:.56);
          if(slot===4||slot===12)add('snare',.52);
          if(fill&&slot>=12)add(slot<14?'tom-high':'tom-low',.44);
          if(bar%4===0&&slot===0)add('splash',.32);
          continue;
        }
        if(edition==='santa'){
          // Cheerful sleigh march/polka
          if(slot%2===0)add('ride',slot%4===0?.38:.22);
          if([0,4,8,12].includes(slot))add('kick',slot===0||slot===8?.78:.64);
          if([2,6,10,14].includes(slot))add('snare',.56);
          if(bar%4===0&&slot===0)add('crash',.26);
          continue;
        }
        if(edition==='martial'){
          // Taiko dojo war drums
          if([0,3,6,8,11,12,14].includes(slot)){add('kick',slot===0||slot===8?.88:.68);add('tom-low',.58);}
          if(slot===4||slot===12)add('snare',.74);
          if(slot%4===2)add('hihat',.2);
          if(bar%2===0&&slot===0)add('crash',.38);
          continue;
        }
        if(edition==='plush'){
          // Bouncy cozy kawaii groove
          if(slot%2===0)add('hihat',slot%4===0?.28:.16);
          if([0,6,8,14].includes(slot))add('kick',slot===0?.72:.52);
          if(slot===4||slot===12)add('snare',.5);
          if([3,11,15].includes(slot))add('tom-high',.32);
          continue;
        }
        // 16th-note dynamic hi-hat / cymbal groove (classic)
        if(slot%2===0)add(slot===14&&variant===2?'open-hat':level>1&&variant===3?'ride':'hihat',slot%4===0?.38:.23);
        else if(slot%4===3&&(level>=2||variant%2===0))add('hihat',level>=2?.14:.08);
        // Syncopated electro-funk kick pattern
        const kicks=[[0,6,8,14],[0,3,8,10],[0,6,8,11],[0,4,8,14]][variant];
        if(kicks.includes(slot))add('kick',slot===0?.82:slot===8?.75:.55);
        // Snare backbeat on 2 and 4 (slots 4 and 12) + syncopated ghost notes
        if(slot===4||slot===12)add('snare',slot===12?.68:.61);
        else if(level>1&&slot%4===3&&((bar+variant+slot)%3===0))add('snare',.1);
        // End-of-phrase fills on bar 3
        if(fill&&slot>=12&&slot%2===0)add(slot<14?'tom-high':'tom-low',level?.36:.17);
        // Section drops on bar 0
        if(bar%8===0&&slot===0&&level>0)add('crash',.28);
      }
    }
    return events;
  }
  // One key per run; every bass note, chord, color melody and reward uses this harmony.
  const CHORDS=[[0,3,7],[8,12,15],[3,7,10],[10,14,17]];
  const EDITION_CHORDS={
    classic:[[0,3,7],[8,12,15],[3,7,10],[10,14,17]],
    spiderman:[[0,3,7],[8,12,15],[5,8,12],[7,10,14]],
    mario:[[0,4,7],[5,9,12],[7,11,14],[0,4,7]],
    pinata:[[0,4,7],[7,11,14],[5,9,12],[7,11,14]],
    santa:[[0,4,7],[5,9,12],[2,5,9],[7,11,14]],
    martial:[[0,3,7],[1,5,8],[0,3,7],[10,14,17]],
    plush:[[0,4,7],[5,9,12],[2,5,9],[7,11,14]],
  };
  const EDITION_MELODIES={
    spiderman:[0,3,6,7,10,7,6,3,0,3,7,12,10,7,6,3],
    mario:[12,12,null,12,null,7,12,null,16,null,19,null,7,null,12,null],
    pinata:[12,16,19,16,24,19,16,12,14,17,21,17,19,16,14,12],
    santa:[16,16,16,null,16,16,16,null,16,19,12,14,16,null,19,24],
    martial:[0,1,5,7,8,12,8,7,5,7,8,12,13,12,8,5],
    plush:[12,16,19,23,24,23,19,16,14,17,21,24,23,19,16,12],
  };
  function musicFrame({at=0,phase={},seed=0,edition='classic',identity=null}={}) {
    if(identity?.score?.mode==='full'&&Sound)return Sound.frameFor(identity,at,phase,seed);
    const beatMs=phase.beatMs||500,start=phase.stageStartMs||0;
    const beat=Math.max(0,(at-start)/beatMs),bar=Math.floor((beat+1e-7)/4);
    const rootOffset=edition==='mario'||edition==='santa'?0:edition==='pinata'?5:edition==='martial'?2:[0,2,5][(seed>>>0)%3];
    const root=130.81278265*Math.pow(2,rootOffset/12);
    const harmonicBar=bar+4*Math.max(0,(phase.stage||1)-1);
    const bank=EDITION_CHORDS[edition]||CHORDS;
    const chord=bank[Math.floor(harmonicBar/2)%bank.length];
    return {beatMs,start,beat,bar,root,chord,hz:semitone=>root*Math.pow(2,semitone/12)};
  }
  const INSTRUMENTS=['kick','snare','tom-high','ride'];
  function playerEvents(note,{phase={},seed=0,grade='perfect',edition='classic',identity=null}={}){
    const lanes=note.lanes||[0],frame=musicFrame({at:note.at,phase,seed,edition,identity}),gain=1/Math.sqrt(lanes.length),perfect=grade==='perfect',events=[];
    const full=identity?.score?.mode==='full'&&Sound,instruments=full?identity.sound.lanes:INSTRUMENTS,bank=full?identity.sound.voices:undefined;
    if(note.gesture==='pair')events.push({drum:full?identity.sound.sfx.pair:'handclap',fx:true,velocity:perfect?.9:.72});
    else lanes.forEach(lane=>events.push({drum:instruments[lane],lane,velocity:(perfect?.88:.69)*gain}));
    const pitchLift=full?(identity.sound.lift??12):edition==='santa'||edition==='mario'?24:12;
    lanes.forEach(lane=>events.push({voice:'pluck',...(bank?{bank}:{}),lane,frequency:frame.hz(frame.chord[lane%3]+pitchLift+(lane===3?12:0)),duration:note.gesture==='pair'?.3:.2,velocity:(perfect?.09:.065)*gain}));
    return events;
  }
  function arrangementEvents({from=0,to=1000,seed=0,phases=[],notes=[],edition='classic'}={}) {
    // The player's instrument is deliberately absent at the object's beat. A correct press completes it.
    const nearby=notes.filter(n=>n.at>=from-500&&n.at<to+500);
    const events=grooveEvents({from,to,seed,phases,edition}).filter(event=>!nearby.some(note=>{
      const phase=phases.find(p=>note.at>=(p.stageStartMs||0)&&note.at<(p.nextStageAt??Infinity));
      const tolerance=(phase?.beatMs||500)/8;
      return Math.abs(note.at-event.at)<tolerance&&(note.gesture==='pair'?event.drum==='snare':note.lanes.some(lane=>INSTRUMENTS[lane]===event.drum));
    }));
    const bassSlots=edition==='pinata'?[0,3,6,8,11,14]:edition==='mario'?[0,2,4,6,8,10,12,14]:edition==='martial'?[0,2,4,8,10,12]:[0,6,8,14];
    const themeMelody=EDITION_MELODIES[edition];
    for(const phase of phases){
      const start=phase.stageStartMs||0,step=phase.beatMs/4,end=Math.min(to,phase.nextStageAt??Infinity);
      for(let tick=Math.max(0,Math.ceil((from-start)/step-1e-8));start+tick*step<end;tick++){
        const at=start+tick*step,slot=tick%16,frame=musicFrame({at,phase,seed,edition});
        const level=phase.learning?0:Math.min(3,Math.floor((phase.stage||1)/2));
        const add=(id,voice,semitone,duration,velocity)=>events.push({id:`h:${start}:${tick}:${id}`,at,voice,frequency:frame.hz(semitone),duration,velocity});
        const variation=((seed>>>0)+Math.floor(frame.bar/4))%3;
        const target=nearby.find(n=>Math.abs(n.at-at)<step/2);
        // Bass supports the same phrase, with stronger accents under the objects and answers in its gaps.
        if(target||bassSlots.includes(slot)||(level>0&&slot===[3,10,11][variation])){
          const octaveJump=(edition==='mario'&&slot%4===2)?0:-12;
          add('bass','bass',frame.chord[slot===8?2:slot===14&&frame.bar%2?1:0]+octaveJump,Math.min(.3,phase.beatMs/1000*(slot%4===0?.48:.29)),target?.15:slot%4===0?.14:.095);
        }
        if(!target&&([2,10].includes(slot)||level>0&&[6,14].includes(slot)))frame.chord.forEach((n,i)=>add('pad'+i,'pad',n+(edition==='plush'?12:0),Math.min(.32,phase.beatMs/1000*.45),edition==='plush'?.048:.035));
        if(themeMelody){
          const mel=themeMelody[slot];
          if(mel!=null){
            const lift=edition==='mario'||edition==='santa'?12:edition==='martial'?0:12;
            const melVel=target?.022:.044;
            add('mel','pluck',mel+lift,Math.min(.26,phase.beatMs/1000*.38),melVel);
            if(edition==='pinata')add('mel2','pluck',mel+lift+4,Math.min(.24,phase.beatMs/1000*.35),melVel*.78);
            if(edition==='martial'&&(slot===0||slot===8))add('drone','pad',0,.45,.045);
          }
        }else if(level>0&&[3,11].includes(slot)&&frame.bar%2===1&&!target&&[0,4,8,12].includes(slot)){
          add('answer','pluck',frame.chord[(frame.bar+slot)%3]+12,.19,.025);
        }
        if(edition==='santa'&&slot%4===0&&!target)events.push({id:`j:${start}:${tick}`,at,drum:'sleigh-jingle',fx:true,velocity:.18});
      }
    }
    return events;
  }
  class Audio {
    constructor() {
      this.context = null; this.buffer = null; this.source = null; this.position = 0; this.playing = false;
      this.kit=new Map();this.fxKit=new Map();this.voiceKit=new Map();this.panBuses=new Map();this.effects = new Map(); this.nodes = new Set(); this.musicNodes = new Set();
      this.mix = { music: 45, sfx: 65, voice: 70 }; this.cursor = null; this.lastGameTime = null;
      this.clockValue = now(); this.lastPerf = this.clockValue; this.lastAudio = null; this.wasRunning = false;
      this.identity=null;this.kitId='classic';this.space=null;this.heatMemo=new Map();this.generation = 0;this.sequenceKeys=new Map();this.sequenceId=null;this.worker=null;this.pump=null;this.scheduledThrough=null;
    }
    async unlock() {
      this.clock();
      const creatingContext = !this.context;
      if (creatingContext) {
        const Context = root.AudioContext || root.webkitAudioContext;
        if (!Context) throw new Error('Este navegador no ofrece Web Audio. Puedes jugar con audio silenciado.');
        this.context = new Context({ latencyHint: 'interactive' });
        this.createMixer();
        this.volumes(this.mix);
      }
      if (this.context.state === 'suspended') await this.context.resume();
      if(this.context.createBuffer){
        for(const kind of DRUMS)this.drumBuffer(kind);
        for(const kind of ['bass','pluck','pad'])this.voiceBuffer(kind);
        for(const kind of FX_KINDS)this.fxBuffer(kind);
      }
      if(creatingContext&&this.identity){const keep=this.identity;this.identity=null;this.setIdentity(keep);}
      this.lastAudio = this.context.currentTime; this.lastPerf = now(); this.wasRunning = this.context.state === 'running';
      return this.context;
    }
    createMixer(){
      const ctx=this.context,master=ctx.createDynamicsCompressor?.();
      // A fast limiter after the glue compressor keeps rich voices and stacked hits from clipping.
      let out=ctx.destination;
      if(master&&ctx.createDynamicsCompressor){const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-4;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=.001;limiter.release.value=.09;limiter.connect(ctx.destination);out=limiter;}
      if(master){master.threshold.value=-12;master.knee.value=12;master.ratio.value=4;master.attack.value=.004;master.release.value=.14;master.connect(out);}
      // The band's tone: opens fully while the player is on form and closes briefly after a mistake (the band stumbles).
      this.musicTone=ctx.createBiquadFilter?.()||null;
      if(this.musicTone){this.musicTone.type='lowpass';this.musicTone.Q.value=0.5;this.openTone=Math.min(20000,(ctx.sampleRate||44100)*.45);this.musicTone.frequency.value=this.openTone;this.musicTone.connect(master||ctx.destination);}
      for(const name of ['music','sfx','voice']){this[name+'Bus']=ctx.createGain();this[name+'Bus'].connect(name==='music'&&this.musicTone?this.musicTone:(master||ctx.destination));}
      this.harmonicBus=ctx.createGain();this.harmonicBus.connect(this.musicBus);
      this.panBuses.clear();
      // Identity space: a shared reverb and a tempo-synced echo, used only when the browser implements them.
      if(ctx.createConvolver){
        this.reverb=ctx.createConvolver();this.reverbSend=ctx.createGain();this.reverbSend2=ctx.createGain();this.reverbSend.gain.value=0;this.reverbSend2.gain.value=0;
        this.musicBus.connect(this.reverbSend);this.sfxBus.connect(this.reverbSend2);this.reverbSend.connect(this.reverb);this.reverbSend2.connect(this.reverb);this.reverb.connect(master||ctx.destination);
      }
      if(ctx.createAnalyser&&master){this.analyser=ctx.createAnalyser();this.analyser.fftSize=1024;this.analyser.smoothingTimeConstant=.62;master.connect(this.analyser);}
      if(ctx.createDelay&&ctx.createBiquadFilter){
        this.echo=ctx.createDelay(2);this.echoSend=ctx.createGain();this.echoFeedback=ctx.createGain();this.echoTone=ctx.createBiquadFilter();
        this.echoSend.gain.value=0;this.echoFeedback.gain.value=.36;this.echoTone.type='lowpass';this.echoTone.frequency.value=3000;this.echo.delayTime.value=.375;
        this.harmonicBus.connect(this.echoSend);this.echoSend.connect(this.echo);this.echo.connect(this.echoTone);this.echoTone.connect(this.echoFeedback);this.echoFeedback.connect(this.echo);this.echoTone.connect(master||ctx.destination);
      }
    }
    impulse(seconds=1.2,decay=2.6){
      const ctx=this.context,rate=ctx.sampleRate,n=Math.max(64,Math.floor(rate*seconds)),buffer=ctx.createBuffer(2,n,rate);
      for(let ch=0;ch<2;ch++){const data=new Float32Array(n);let seed=ch?48271:16807;for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/2147483648-1)*Math.pow(1-i/n,decay)*(i<rate*.004?i/(rate*.004):1);}buffer.copyToChannel(data,ch);}
      return buffer;
    }
    // Switch the sound world: kit voicing, reverb/echo sends and sidechain depth. Cheap when the identity is unchanged.
    setIdentity(identity){
      identity=identity||null;if((this.identity||null)===(identity||null))return;
      this.identity=identity;this.kitId=identity?.sound?.kit||'classic';this.edition=identity?.edition||'classic';this.space=identity?.sound?.space||null;
      if(!this.context)return;
      this.volumes();
      const space=this.space||{reverb:0,delay:0,delayBeats:.75,pump:.34};
      if(this.reverbSend){this.reverbSend.gain.value=space.reverb;this.reverbSend2.gain.value=space.reverb*.6;if(space.reverb>0&&this.context.createBuffer&&this.reverbSpace!==identity?.id+(identity?.legacy?':legacy':'')){this.reverb.buffer=this.impulse(space.reverb>=.2?1.6:1.0,space.reverb>=.2?2.4:2.9);this.reverbSpace=identity?.id+(identity?.legacy?':legacy':'');}}
      if(this.echoSend){this.echoSend.gain.value=space.delay;this.echo.delayTime.value=Math.min(1.9,Math.max(.05,(this.beatSeconds||.5)*space.delayBeats));}
      if(!this.context.createBuffer)return;
      this.kit.clear();this.fxKit.clear();
      for(const kind of DRUMS)this.drumBuffer(kind);
      for(const kind of FX_KINDS)this.fxBuffer(kind);
      if(identity?.sound?.pairDrum){
        for(const kind of [...identity.sound.lanes,identity.sound.pairDrum,'bongo-muted'])this.drumBuffer(kind);
        for(const name of new Set([...Object.values(identity.sound.sfx),'cowbell']))this.fxBuffer(name);
      }else if(Sound&&this.kitId!=='classic')for(const name of Sound.kitNames(this.kitId))if(!DRUMS.includes(name))this.fxBuffer(name);
    }
    // Real spectrum of the master mix for the stage: twelve bands and a bass level, all 0-1.
    levels(){
      if(!this.analyser||this.context?.state!=='running')return null;
      const a=this.analyser,n=a.frequencyBinCount;this.freq=this.freq||new Uint8Array(n);a.getByteFrequencyData(this.freq);
      const edges=[1,2,3,4,6,9,13,19,28,42,64,100,160],bands=[];
      for(let b=0;b<12;b++){let s=0,c=0;for(let i=edges[b];i<edges[b+1]&&i<n;i++){s+=this.freq[i];c++;}bands.push(c?s/c/255:0);}
      return {bass:Math.min(1,(bands[0]+bands[1]+bands[2])/3*1.3),bands};
    }
    setBeat(bpm){const next=60/numeric(bpm,40,240,120);if(Math.abs(next-(this.beatSeconds||0))<1e-4)return;this.beatSeconds=next;if(this.echo&&this.space)this.echo.delayTime.value=Math.min(1.9,Math.max(.05,this.beatSeconds*this.space.delayBeats));}
    route(bus,lane,harmonic=false){
      const target=harmonic&&bus==='music'?(this.harmonicBus||this.musicBus):this[bus+'Bus'];
      if(!this.context.createStereoPanner||lane==null)return target;
      const key=bus+'|'+harmonic+'|'+lane+'|'+this.players;
      if(!this.panBuses.has(key)){const p=this.context.createStereoPanner();p.pan.value=(this.players===1?[-.35,.35]:[-.48,-.18,.18,.48])[lane]||0;p.connect(target);this.panBuses.set(key,p);}
      return this.panBuses.get(key);
    }
    routePan(bus,pan,harmonic=false){
      const target=harmonic&&bus==='music'?(this.harmonicBus||this.musicBus):this[bus+'Bus'];
      if(!this.context.createStereoPanner||!pan)return target;
      const key=bus+'|'+harmonic+'|p'+Math.round(pan*20);
      if(!this.panBuses.has(key)){const p=this.context.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));p.connect(target);this.panBuses.set(key,p);}
      return this.panBuses.get(key);
    }
    specBuffer(spec){
      const key=Sound.voiceKey(spec);
      if(!this.voiceKit.has(key)){const pcm=Sound.wavePCM(spec,1024),buffer=this.context.createBuffer(1,pcm.length,this.context.sampleRate);buffer.copyToChannel(pcm,0);this.voiceKit.set(key,buffer);}
      return this.voiceKit.get(key);
    }
    voiceBuffer(voice){
      if(!this.voiceKit.has(voice)){
        const pcm=voicePCM(voice),buffer=this.context.createBuffer(1,pcm.length,this.context.sampleRate);buffer.copyToChannel(pcm,0);this.voiceKit.set(voice,buffer);
      }
      return this.voiceKit.get(voice);
    }
    clock() {
      const perf = now(), audio = this.context?.currentTime, running = this.context?.state === 'running';
      const delta = running && this.wasRunning && this.lastAudio != null ? (audio - this.lastAudio) * 1000 : perf - this.lastPerf;
      this.clockValue += Math.max(0, delta);
      this.lastAudio = audio; this.lastPerf = perf; this.wasRunning = running;
      return this.clockValue;
    }
    volumes(values) {
      for (const name of ['music', 'sfx', 'voice']) {
        if (Object.hasOwn(values || {}, name)) this.mix[name] = numeric(values[name], 0, 100);
        if (this.context && this[name + 'Bus']) this[name + 'Bus'].gain.setValueAtTime(this.mix[name] / 100 * (this.identity?.sound?.mix || 1) * (this.identity && Songs?.songOf(this.identity) ? SONG_TRIM : 1), this.context.currentTime);
      }
    }
    async decode(blob) {
      validateAudio(blob);
      const context = await this.unlock();
      try { return await context.decodeAudioData(await blob.arrayBuffer()); }
      catch { throw new Error('No se pudo decodificar el audio. Prueba otro archivo MP3, WAV u OGG compatible y completo.'); }
    }
    async load(blob) {
      const generation = ++this.generation;
      const buffer = await this.decode(blob);
      if (generation !== this.generation) return null;
      this.stop(); this.buffer = buffer;this.loopStart=0;this.loopEnd=buffer.duration;this.playbackRate=1;
      return { duration: buffer.duration, name: text(blob.name || 'Música local', 120) };
    }
    setLoopGrid(bpm, beatsPerBar=4, startSeconds=0) {
      if(!this.buffer)return;
      const start=numeric(startSeconds,0,this.buffer.duration),bar=60/numeric(bpm,40,240,120)*numeric(beatsPerBar,2,12,4);
      const bars=Math.floor((this.buffer.duration-start)/bar);
      if(bars<1)throw new Error('La canción para modo infinito necesita al menos un compás completo después del desplazamiento. Elige otra canción o usa Pulso original.');
      this.loopStart=start;this.loopEnd=start+bars*bar;
    }
    loopPosition(position) {const start=this.loopStart||0,end=this.loopEnd||this.buffer?.duration||1;return start+((Math.max(start,position)-start)%(end-start));}
    play(offsetSeconds = 0, loop = false) {
      this.stop();
      if (!this.context || !this.buffer) return false;
      this.position = numeric(offsetSeconds, 0, Math.max(0, this.buffer.duration - .001));
      const source = this.context.createBufferSource();
      source.buffer = this.buffer; source.loop = loop; this.loop = loop;if(loop){source.loopStart=this.loopStart||0;source.loopEnd=this.loopEnd||this.buffer.duration;this.position=this.loopPosition(this.position);} if(source.playbackRate)source.playbackRate.value = this.playbackRate || 1; source.connect(this.musicBus);
      this.source = source; this.startedAt = this.context.currentTime; this.playing = true;
      source.onended = () => { source.disconnect(); if (this.source === source) { this.source = null; this.playing = false; this.position = 0; } };
      source.start(0, this.position);
      return true;
    }
    pause() {
      this.unfollow();this.danger=false;this.toneTarget=null;if(this.musicTone&&this.context){auto(this.musicTone.frequency,'cancelScheduledValues',this.context.currentTime);auto(this.musicTone.frequency,'setValueAtTime',this.openTone,this.context.currentTime);}this.sequenceKeys.clear();this.sequenceId=null;this.scheduledThrough=null;
      this.harmonicBus?.gain.cancelScheduledValues?.(this.context?.currentTime||0);this.harmonicBus?.gain.setValueAtTime(1,this.context?.currentTime||0);
      if (this.playing && this.context && this.buffer) this.position = this.loop ? this.loopPosition(this.position + (this.context.currentTime - this.startedAt)*(this.playbackRate||1)) : Math.min(this.buffer.duration, this.position + (this.context.currentTime - this.startedAt)*(this.playbackRate||1));
      const source = this.source; this.source = null; this.playing = false;
      if (source) { try { source.stop(); source.disconnect(); } catch {} }
      this.kill(this.musicNodes); this.kill(this.nodes); this.cursor = null;
    }
    resume() { const position = this.position; return this.play(position, this.loop); }
    setTempo(rate=1) {
      const next = numeric(rate,.5,3,1);
      if(this.source && this.playing && this.context){const elapsed=(this.context.currentTime-this.startedAt)*(this.playbackRate||1);this.position=this.loop?this.loopPosition(this.position+elapsed):Math.min(this.buffer.duration,this.position+elapsed);this.startedAt=this.context.currentTime;this.source.playbackRate?.setValueAtTime(next,this.context.currentTime);}
      this.playbackRate=next;
    }
    stop() { this.pause(); this.position = 0; this.lastGameTime = null; }
    kill(set) { for (const node of set) { try { node.stop(); node.disconnect(); } catch {} this.nodes.delete(node); } set.clear(); }
    tone(frequency, start, duration, type = 'sine', amplitude = .15, bus = 'sfx') {
      if (!this.context || this.context.state !== 'running') return;
      const osc = this.context.createOscillator(), gain = this.context.createGain();
      osc.type = type; osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(amplitude, start + .006);
      gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
      osc.connect(gain); gain.connect(this[bus + 'Bus']);
      this.nodes.add(osc); if (bus === 'music' || bus === 'voice') this.musicNodes.add(osc);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); this.nodes.delete(osc); this.musicNodes.delete(osc); };
      osc.start(start); osc.stop(start + duration + .01);
    }
    drumBuffer(kind){
      if(!this.kit.has(kind)){const rate=this.context.sampleRate,pcm=(this.kitId!=='classic'&&Sound?.kitPCM(this.kitId,kind,rate))||drumPCM(kind,rate),buffer=this.context.createBuffer(1,pcm.length,rate);buffer.copyToChannel(pcm,0);this.kit.set(kind,buffer);}return this.kit.get(kind);
    }
    fxBuffer(kind){
      if(!this.fxKit.has(kind)){const rate=this.context.sampleRate,pcm=(Sound?.kitPCM(this.kitId||'classic',kind,rate))||fxPCM(kind,rate),buffer=this.context.createBuffer(1,pcm.length,rate);buffer.copyToChannel(pcm,0);this.fxKit.set(kind,buffer);}return this.fxKit.get(kind);
    }
    fx(kind, start = this.context?.currentTime || 0, velocity = .7, bus = 'sfx', pan = 0, rate = 1) {
      if (!this.context || this.context.state !== 'running') return;
      if (!this.context.createBuffer) return this.tone(kind === 'jam-crunch' ? 92 : kind === 'handclap' ? 980 : 420, start, .12, 'triangle', velocity * .14, bus);
      const buffer = this.fxBuffer(kind);
      const voice = this.context.createBufferSource(), gain = this.context.createGain();
      voice.buffer = buffer; gain.gain.value = Math.max(0, Math.min(1, velocity)) * .68;
      if (rate !== 1 && voice.playbackRate) voice.playbackRate.value = rate;
      voice.connect(gain); gain.connect(pan ? this.routePan(bus, pan) : this[bus + 'Bus']);
      this.nodes.add(voice); if (bus === 'music' || bus === 'voice') this.musicNodes.add(voice);
      voice.onended = () => { voice.disconnect(); gain.disconnect(); this.nodes.delete(voice); this.musicNodes.delete(voice); };
      voice.start(start);
      return voice;
    }
    follow(game){
      if(!this.context)return;
      this.unfollow();const pump=()=>this.sequence(game,this.clock());this.pump=pump;
      if(typeof Worker!=='undefined')try{this.worker=new Worker(new URL('palm-beat-clock.js?v=7.22.0',document.baseURI));this.worker.onmessage=pump;this.worker.onerror=e=>{e.preventDefault();this.worker?.terminate();this.worker=null;if(this.pump===pump&&!this.ticker)this.ticker=setInterval(pump,25);};this.worker.postMessage('start');}catch{this.worker=null;}
      if(!this.worker)this.ticker=setInterval(pump,25);pump();
    }
    unfollow(){this.worker?.postMessage('stop');this.worker?.terminate();this.worker=null;clearInterval(this.ticker);this.ticker=null;this.pump=null;}
    sequence(game,wall,horizon=1500){
      if(!this.context||this.context.state!=='running'||!['countdown','playing'].includes(game.state))return;
      if(this.sequenceId!==game){this.sequenceKeys.clear();this.sequenceId=game;this.scheduledThrough=null;this.heatMemo.clear();this.vis=[];}
      this.players=game.config.players;this.edition=game.config.edition||'classic';
      const identity=Ident?Ident.resolve(game.config):null;if(identity&&this.identity!==identity)this.setIdentity(identity);
      const themed=this.identity&&this.identity.score?.mode==='full';
      const t=game.time(wall),now=this.context.currentTime,from=Math.max(0,t-5,this.scheduledThrough??0),to=t+horizon;
      this.setBeat(game.rhythm?.bpm||(game.beatMs?60000/game.beatMs:120));
      // Sample-accurate 3-2-1 lead-in count-in ticks locked onto the exact beat grid leading into t=0.
      if(t<0&&!this.buffer){
        for(let c=3;c>=1;c--){
          const at=-c*game.beatMs,id=`count:${c}`;
          if(at>=t-20&&at<to&&!this.sequenceKeys.has(id)){
            this.sequenceKeys.set(id,at);
            this.fx(themed?'tick':'stick',now+Math.max(0,(at-t)/1000),c===1?.62:.48,'voice');
            this.tone(musicFrame({seed:game.seed,edition:this.edition}).hz(c===1?24:12),now+Math.max(0,(at-t)/1000),.07,'sine',.06,'voice');
          }
        }
      }
      if(themed&&!this.buffer&&0>=t-20&&0<to&&!this.sequenceKeys.has('go')){this.sequenceKeys.set('go',0);this.fx(this.identity.sound.sfx.go,now+Math.max(0,(0-t)/1000),.5,'voice');}
      if(to<=0)return;
      // Generation extends six seconds beyond every normal scan; never advance game state here.
      const phases=game.config.endless?[...game._phases]:[{stage:1,stageStartMs:0,nextStageAt:game.level.duration*1000,beatMs:game.beatMs,learning:game.level.difficulty==='beginner'}];
      if(phases[0]?.stageStartMs>0)phases.unshift({...phases[0],stageStartMs:0,nextStageAt:phases[0].stageStartMs,learning:true,preroll:true});
      let events=[];
      if(!this.buffer){
        const id=this.identity,live={identity:id,from,to,seed:game.seed,phases,notes:game.notes,heat:(phase,bar)=>this.heatFor(game,phase,bar)};
        if(themed&&Sound)events=Sound.identityEvents(live);
        else{events=arrangementEvents({from,to,seed:game.seed,phases,notes:game.notes,edition:this.edition});if(id?.score&&Sound)events=events.concat(Sound.identityEvents(live));}
      }
      for(const event of events){
        if(this.sequenceKeys.has(event.id))continue;this.sequenceKeys.set(event.id,event.at);this.noteVisual(event);
        const start=now+Math.max(0,(event.at-t)/1000)+(event.delay||0);
        if(event.fx)this.fx(event.drum,start,event.velocity,'music',event.pan||0);
        else if(event.drum)this.drum(event.drum,start,event.velocity,'music');else this.musicalVoice(event,start,'music');
      }
      this.scheduledThrough=to;
      for(const [key,at]of this.sequenceKeys)if(at<t-2000)this.sequenceKeys.delete(key);
    }
    // The scene reacts to the notes that really sound: every scheduled band event is remembered with its game time, kind, pitch and lane.
    noteVisual(e){
      const layer=e.layer||'';let kind=null;
      if(layer==='ghost')kind='melody';else if(layer.startsWith('b:'))kind='bass';else if(layer.startsWith('d:'))kind='drum';else if(layer.startsWith('comp')||layer.startsWith('stab')||layer.startsWith('pad'))kind='chord';
      else if(layer==='arp')kind='arp';else if(layer==='mark')kind='cym';else if(layer==='build'||layer==='riser')kind='build';
      if(!kind)return;this.pushVisual({at:e.at,kind,drum:e.drum,pitch:e.frequency?69+12*Math.log2(e.frequency/440):0,lane:e.lane,vel:Math.min(1,(e.velocity||.5)*(kind==='drum'||kind==='cym'?1.2:8))});
    }
    pushVisual(item){const list=this.vis||(this.vis=[]);list.push(item);if(list.length>160)list.splice(0,list.length-160);}
    visualEvents(t){const list=this.vis;if(!list||!list.length)return null;return list.filter(e=>e.at<=t+30&&e.at>t-900);}
    // The live combo lifts the arrangement one bar at a time; the first observation of a bar is final so regeneration is idempotent.
    heatFor(game,phase,bar){
      const key=(phase.stageStartMs||0)+':'+bar;
      if(!this.heatMemo.has(key)){const c=game.stats?.combo||0;this.heatMemo.set(key,c>=20?3:c>=10?2:c>=4?1:0);if(this.heatMemo.size>256)this.heatMemo.delete(this.heatMemo.keys().next().value);}
      return this.heatMemo.get(key);
    }
    drum(kind,start=this.context?.currentTime||0,velocity=.7,bus='sfx',lane=null){
      if(!this.context||this.context.state!=='running')return;
      const deep=kind===this.identity?.sound?.pairDrum;
      if(!this.context.createBuffer)return this.tone(deep?49:kind==='kick'?60:kind==='snare'?185:kind==='bongo-low'?192:kind==='bongo-high'?309:kind.startsWith('tom')?120:4300,start,.12,'triangle',velocity*.12,bus);
      this.drumBuffer(kind);
      if((deep||kind==='kick'&&bus==='music')&&this.harmonicBus){const g=this.harmonicBus.gain,depth=1-(this.space?.pump??.34);g.setValueAtTime(1,start);g.linearRampToValueAtTime(depth,start+.008);g.linearRampToValueAtTime(1,start+.13);}
      const voice=this.context.createBufferSource(),gain=this.context.createGain();voice.buffer=this.kit.get(kind);gain.gain.value=Math.max(0,Math.min(1,velocity))*.65;voice.connect(gain);gain.connect(this.route(bus,lane));
      this.nodes.add(voice);if(bus==='music')this.musicNodes.add(voice);voice.onended=()=>{voice.disconnect();gain.disconnect();this.nodes.delete(voice);this.musicNodes.delete(voice);};voice.start(start);return voice;
    }
    pad(lane,start=this.context?.currentTime||0,velocity=.8,bus='sfx'){return this.drum(['kick','snare','tom-low','ride'][lane%4],start,velocity,bus);}
    musicalVoice(event,start=this.context?.currentTime||0,bus='music') {
      if(!this.context||this.context.state!=='running')return;
      const {voice,frequency,duration=.25,velocity=.05,lane,bank,pan}=event;
      // Rich instruments first (subtractive, FM, plucked string, formant); the wavetable voice below is the fallback.
      const patch=bank&&Voices?Voices.patch(bank,voice):null;
      if(patch){
        if((this.liveVoices||0)>40&&/^(arp|pad|comp|stab)/.test(event.layer||''))return null; // voice budget: decoration yields, melody and player never do
        try{const played=Voices.play(this,patch,event,start,bus);if(played)return played;}catch{/* fall back to the wavetable voice */}
      }
      const spec=bank&&Sound?Sound.voiceSpec(bank,voice):null;
      if(!this.context.createBuffer)return this.tone(frequency,start,duration,voice==='bass'?'triangle':'sine',velocity,bus);
      const buffer=spec?this.specBuffer(spec):this.voiceBuffer(voice),source=this.context.createBufferSource(),gain=this.context.createGain(),ctx=this.context;
      source.buffer=buffer;source.loop=true;
      const rate=frequency/(ctx.sampleRate/(buffer.length||512));source.playbackRate?.setValueAtTime(rate,start);
      const attack=spec?spec.a:voice==='pad'?.018:.004,hold=spec?spec.d:voice==='bass'?.038:.02,sustain=spec?spec.s:voice==='bass'?.7:.42,peak=velocity*(spec?.g||1);
      gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(peak,start+attack);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0001,peak*sustain),start+attack+hold);
      gain.gain.exponentialRampToValueAtTime(.0001,start+Math.max(attack+hold+.01,duration));
      let node=source,filter=null;
      if(spec?.lp&&ctx.createBiquadFilter){
        filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=spec.lp[3]||1;
        filter.frequency.setValueAtTime(Math.min(ctx.sampleRate*.45,frequency*spec.lp[0]),start);filter.frequency.exponentialRampToValueAtTime(Math.max(80,Math.min(ctx.sampleRate*.45,frequency*spec.lp[1])),start+spec.lp[2]);
        source.connect(filter);node=filter;
      }
      if(spec?.vib&&source.detune?.setValueCurveAtTime&&duration>.12){
        const points=Math.max(4,Math.min(64,Math.floor(duration*24))),curve=new Float32Array(points),delay=spec.vib[2]||0;
        for(let i=0;i<points;i++){const t=i/(points-1)*duration;curve[i]=t<delay?0:spec.vib[0]*Math.min(1,(t-delay)/.12)*Math.sin(2*Math.PI*spec.vib[1]*t);}
        source.detune.setValueCurveAtTime(curve,start,duration);
      }
      node.connect(gain);gain.connect(pan?this.routePan(bus,pan,true):this.route(bus,lane,true));
      this.nodes.add(source);if(bus==='music')this.musicNodes.add(source);
      source.onended=()=>{source.disconnect();filter?.disconnect();gain.disconnect();this.nodes.delete(source);this.musicNodes.delete(source);};
      source.start(start);source.stop(start+duration+.012);return source;
    }

    quantizeTime(gameTimeMs=0,bpm=120,subdivision=4,phaseStartMs=0) {
      if(!this.context)return 0;
      const step=60000/(numeric(bpm,40,240,120)*subdivision),relative=gameTimeMs-phaseStartMs;
      const next=phaseStartMs+Math.ceil((relative-1e-7)/step)*step;
      return this.context.currentTime+Math.max(0,(next-gameTimeMs)/1000);
    }
    // Contact stays immediate. Musical acknowledgement follows the same key and phase as the backing.
    hitFX({lanes=[0],gesture='clap',grade='good',combo=1,stage=1,bpm=120,gameTimeMs=0,noteAtMs=gameTimeMs,phaseStartMs=0,seed=0,edition=this.edition||'classic',songNote=null,songPhase=null}={}) {
      if(!this.context||this.context.state!=='running')return;
      const custom=grade==='perfect'?'perfect':'good';if(this.effects.has(custom)){this.effect(custom);return;}
      this.openTone&&this.tone$(true,combo);
      const song=Songs?.songOf(this.identity);
      if(song&&(song.kind==='groove'||songNote&&songPhase&&(songNote.p?.length||gesture==='pair'))){
        this.songHit({note:songNote||{lanes,gesture},phase:songPhase||{beatMs:60000/bpm,stageStartMs:phaseStartMs,stage},lanes,gesture,grade,combo,bpm,gameTimeMs,noteAtMs});
        return;
      }
      const base=this.context.currentTime,perfect=grade==='perfect';
      const phase={beatMs:60000/bpm,stageStartMs:phaseStartMs,stage},note={at:noteAtMs,lanes,gesture};
      const identity=this.identity,full=identity?.score?.mode==='full'&&Sound&&identity.sound?.sfx,part=playerEvents(note,{phase,seed,grade,edition,identity});
      // Never postpone contact to a distant grid point: sound and motor acknowledge the same accepted hit.
      for(const event of part){
        if(event.fx)this.fx(event.drum,base,event.velocity,'sfx');
        else if(event.drum)this.drum(event.drum,base,event.velocity,'sfx',event.lane);
        else if(!this.buffer)this.musicalVoice(event,base,'music');
      }
      const wobble=1+((combo%5)-2)*.012,themeFx={
        spiderman:'web-thwip',
        mario:lanes[0]===0?'coin-ding':'umpa-stomp',
        pinata:'pinata-whack',
        santa:'sleigh-jingle',
        martial:'pad-punch',
        plush:'plush-squish',
      }[edition];
      if(full){this.fx(full.hit,base,perfect?.34:.28,'sfx',0,wobble);if(perfect)this.fx(full.perfect,base,.3,'sfx',0,wobble);}
      else if(themeFx)this.fx(themeFx,base,perfect?.42:.3,'sfx');
      else this.fx('pneumatic',base,.1,'sfx');
      if(gesture==='pair'||lanes.length>1)this.fx('impact',base,gesture==='pair'?.2:.14,'sfx');
      if(perfect&&!full)this.fx('spark',base,.1,'sfx');
      hapticFeedback(root.PalmBeat?.hapticPattern(gesture,grade,bpm)||[perfect?80:55]);
      if(!this.buffer&&combo>0&&combo%8===0){
        const frame=musicFrame({at:noteAtMs,phase,seed,edition,identity}),at=this.quantizeTime(gameTimeMs,bpm,4,phaseStartMs);
        this.drum('splash',at,.18,'music');
        frame.chord.forEach((n,i)=>this.musicalVoice({voice:full?'pluck':'pad',...(full?{bank:identity.sound.voices}:{}),frequency:frame.hz(n+(full?(identity.sound.lift??12):12)),duration:.28,velocity:full?.05:.035},at+i*.025,'music'));
      }
    }

    // The accepted note of a composed song: the riff's pitch on the instrument of its lane, on the beat grid when the press was early.
    songHit({note,phase,lanes,gesture,grade,combo,bpm,gameTimeMs,noteAtMs}){
      const identity=this.identity,sfx=identity.sound.sfx,base=this.context.currentTime,perfect=grade==='perfect';
      const at=base+Math.max(0,Math.min(.09,(noteAtMs-gameTimeMs)/1000)),count=phase.count||this.players*2||2;
      const part=Songs.hitEvents({identity,note:{...note,at:noteAtMs},phase:{...phase,count},grade,combo}),gain=1/Math.sqrt(Math.max(1,lanes.length)),wobble=1+((combo%5)-2)*.012;
      for(const ev of part.notes){this.musicalVoice(ev,at,'music');this.pushVisual({at:noteAtMs,kind:'player',pitch:69+12*Math.log2(ev.frequency/440),lane:ev.lane,vel:perfect?1:.7});}
      // A groove song (Drum Session): the accepted hit is the drum itself, loud enough to lead the band.
      const groove=!!part.drums;if(groove)for(const d of part.drums){this.drum(d.drum,at,Math.min(1,d.velocity),'sfx',d.lane<0?null:d.lane);this.pushVisual({at:noteAtMs,kind:'player',drum:d.drum,pitch:0,lane:Math.max(0,d.lane),vel:perfect?1:.7});}
      hapticFeedback(root.PalmBeat?.hapticPattern(gesture,grade,bpm)||[perfect?80:55]);
      if(groove)return; // The instrument is the hit. Fills belong to the arrangement, on its grid.
      if(gesture==='pair'){this.fx(sfx.pair,base,perfect?.62:.5,'sfx');this.fx('impact',base,.16,'sfx');}
      else lanes.forEach(lane=>this.drum(identity.sound.lanes[lane],at,(perfect?.5:.36)*gain,'sfx',lane));
      this.fx(sfx.hit,base,perfect?.3:.22,'sfx',0,wobble);if(perfect)this.fx(sfx.perfect,at,.24,'sfx',0,wobble);
      if(lanes.length>1&&gesture!=='pair')this.fx('impact',base,.12,'sfx');
      if(!this.buffer&&combo>0&&combo%8===0){
        const grid=this.quantizeTime(gameTimeMs,bpm,4,phase.stageStartMs||0),frame=part.frame;
        this.drum('splash',grid,.2,'music');
        [...frame.chord,frame.chord[0]+12,frame.chord[1%frame.chord.length]+12].slice(0,5).forEach((n,i)=>this.musicalVoice({voice:Songs.voiceFor(identity,count,Math.min(count-1,i)),bank:identity.sound.voices,lane:Math.min(count-1,i),frequency:frame.hz(n+24),duration:.24,velocity:.06},grid+i*.03,'music'));
      }
    }
    // Open or close the band's tone. Closing is fast, reopening takes about a second; low health keeps it slightly muffled.
    tone$(open,combo=0){
      if(!this.musicTone||!this.context)return;
      const f=this.musicTone.frequency,now=this.context.currentTime,target=open&&!(this.danger&&combo<4)?this.openTone:this.danger?5200:this.openTone;
      if(Math.abs((this.toneTarget||this.openTone)-target)<1)return;this.toneTarget=target;
      auto(f,'cancelScheduledValues',now);auto(f,'setValueAtTime',Math.max(200,f.value||this.openTone),now);auto(f,'exponentialRampToValueAtTime',target,now+(open?.7:.05));
    }
    missFX({ jammed = 1, maxLives = 5, bpm = 120, gameTimeMs = 0, phaseStartMs = 0 } = {}) {
      if (!this.context || this.context.state !== 'running') return;
      if (this.effects.has('miss')) { this.effect('miss'); return; }
      const base = this.context.currentTime;
      const pressure = Math.max(0, Math.min(1, jammed / Math.max(1, maxLives))), themed = this.identity?.score?.mode === 'full' && Sound && this.identity.sound?.sfx;
      if (this.musicTone) { // the band stumbles: its tone closes at once and reopens, staying dull while one error from losing
        this.danger = maxLives - jammed <= 1 && maxLives > 1; const f = this.musicTone.frequency;
        auto(f, 'cancelScheduledValues', base); auto(f, 'setValueAtTime', Math.max(200, f.value || this.openTone), base); auto(f, 'exponentialRampToValueAtTime', 700, base + 0.04);
        const rest = this.danger ? 5200 : this.openTone; auto(f, 'exponentialRampToValueAtTime', rest, base + 0.9); this.toneTarget = rest;
      }
      if (themed) { this.fx(themed.miss, base, .7 + pressure * .25, 'sfx'); this.fx('jam-crunch', base, .3 + pressure * .2, 'sfx'); }
      else {
        this.fx('jam-crunch', base, .68 + pressure * .28, 'sfx');
        this.tone(155 - pressure * 35, base, .18, 'sawtooth', .11, 'sfx');
        this.tone(110 - pressure * 24, base + .07, .22, 'triangle', .13, 'sfx');
      }
      // Urgent beat-synced jam pressure warning when 1-2 box slots remain before full line crush.
      if (maxLives - jammed <= 1 && maxLives > 1 && jammed < maxLives) {
        const synced = this.quantizeTime(gameTimeMs, bpm, 4, phaseStartMs);
        this.tone(587.33, synced, .07, 'square', .065, 'sfx');
        this.tone(587.33, synced + .09, .07, 'square', .065, 'sfx');
      }
    }
    // Instant sound of the version's signature move the moment a glove goes down (before the PLC judges anything).
    press(lane = 0, { velocity = 0.38 } = {}) {
      if (!this.context || this.context.state !== 'running') return false;
      const sfx = this.identity?.sound?.sfx; if (!sfx?.press) return false;
      const pans = this.players === 2 ? [-0.48, -0.18, 0.18, 0.48] : [-0.35, 0.35];
      this.fx(sfx.press, this.context.currentTime, velocity, 'sfx', pans[lane] || 0, 1 + ((lane * 7) % 5 - 2) * 0.012);
      return true;
    }
    // Combo milestones: an identity stinger, a harmonized run on the next sixteenth and a cymbal on the following one.
    milestone({ combo = 10, stage = 1, bpm = 120, gameTimeMs = 0, noteAtMs = gameTimeMs, phaseStartMs = 0, seed = 0, phase: given = null } = {}) {
      if (!this.context || this.context.state !== 'running') return;
      const identity = this.identity, sfx = identity?.sound?.sfx; if (!sfx) return;
      if (Songs?.songOf(identity)?.kind === 'groove') return;
      const base = this.context.currentTime, grid = 60 / numeric(bpm, 40, 240, 120) / 4;
      this.fx(sfx.combo, base, .55, 'sfx');
      if (this.buffer) return;
      const phase = given ? { ...given } : { beatMs: 60000 / bpm, stageStartMs: phaseStartMs, stage }, frame = musicFrame({ at: noteAtMs, phase, seed, edition: this.edition, identity }), at = this.quantizeTime(gameTimeMs, bpm, 4, phaseStartMs);
      const bank = identity.score.mode === 'full' ? identity.sound.voices : undefined, lift = identity.score.mode === 'full' ? (identity.sound.lift ?? 12) : 12;
      const tones = [...frame.chord, frame.chord[0] + 12, frame.chord[1 % frame.chord.length] + 12].slice(0, 5);
      tones.forEach((n, i) => this.musicalVoice({ voice: bank ? 'pluck' : 'pad', ...(bank ? { bank } : {}), frequency: frame.hz(n + lift), duration: .22, velocity: bank ? .06 : .04 }, at + i * grid, 'music'));
      this.drum(combo >= 24 ? 'crash' : 'splash', at + tones.length * grid, .3, 'music');
    }
    // Short identity jingles for start, victory and defeat, in the key of the current phrase.
    jingle(kind) {
      if (!this.context || this.context.state !== 'running') return false;
      const identity = this.identity, sfx = identity?.sound?.sfx; if (!sfx || identity.score?.mode !== 'full' || !Sound) return false;
      const base = this.context.currentTime, bank = identity.sound.voices, lift = identity.sound.lift ?? 12, phase = { beatMs: 500, stageStartMs: 0, stage: 1 }, frame = musicFrame({ at: 0, phase, seed: 0, edition: this.edition, identity });
      const play = (semis, step, vel = .07, dur = .24) => semis.forEach((n, i) => this.musicalVoice({ voice: 'pluck', bank, frequency: frame.hz(n + lift), duration: dur, velocity: vel }, base + i * step, 'sfx'));
      if (kind === 'start') { this.fx(sfx.go, base, .5, 'sfx'); play([frame.chord[0], frame.chord[1], frame.chord[2]], .07, .06, .18); return true; }
      if (kind === 'gameover') { this.fx(sfx.miss, base, .75, 'sfx'); play([frame.chord[2] + 12, frame.chord[1] + 12, frame.chord[0] + 12, frame.chord[0]], .12, .07, .3); this.drum('tom-low', base + .4, .5, 'sfx'); return true; }
      this.fx(sfx.combo, base, .6, 'sfx'); play([...frame.chord, frame.chord[0] + 12, frame.chord[1 % frame.chord.length] + 12, frame.chord[0] + 24], .075, .07, .3); this.drum('crash', base + .55, .5, 'sfx'); return true;
    }
    async setEffect(name, blob) {
      if (!Object.hasOwn(EFFECTS, name)) throw new Error('Efecto de Palm Beat desconocido.');
      if (!blob) { this.effects.delete(name); return; }
      const buffer = await this.decode(blob); this.effects.set(name, buffer);
    }
    effect(name) {
      if (!this.context || this.context.state !== 'running') return;
      const buffer = this.effects.get(name);
      if (buffer) {
        const source = this.context.createBufferSource(); source.buffer = buffer; source.connect(name === 'countdown' ? this.voiceBus : this.sfxBus);
        this.nodes.add(source); source.onended = () => { source.disconnect(); this.nodes.delete(source); }; source.start(); return;
      }
      const baseTime=this.context.currentTime;
      if(['start','complete','victory','record','gameover'].includes(name)&&this.jingle(name==='start'?'start':name==='gameover'?'gameover':'win'))return;
      if(['perfect','good','combo','miss','life','gameover','complete','victory','record','start','menu','select','countdown'].includes(name)){
        const hits={
          perfect:[['hihat',0,.24]],good:[['hihat',0,.18]],
          combo:[['tom-high',0,.5],['splash',.08,.42]],
          miss:[['tom-low',0,.32]],life:[],
          gameover:[['tom-high',0,.52],['tom-low',.12,.55],['kick',.24,.6]],
          complete:[['snare',0,.45],['tom-high',.1,.5],['crash',.2,.58]],
          victory:[],record:[['splash',0,.45]],
          start:[['snare',0,.36],['tom-high',.09,.42],['crash',.18,.38]],
          menu:[['ride',0,.2]],select:[['hihat',0,.22]],countdown:[['snare',0,.28]],
        }[name];
        for(const [drum,delay,velocity]of hits)this.drum(drum,baseTime+delay,velocity,name==='countdown'?'voice':'sfx');
        if(name==='combo'){}
        else if(name==='gameover')[220,174.61,130.81,98].forEach((f,i)=>this.tone(f,baseTime+i*.08,.22,'sawtooth',.08,'sfx'));
        else if(name==='complete'||name==='record')[523.25,659.25,783.99,1046.5,1318.5].forEach((f,i)=>this.tone(f,baseTime+i*.055,.16,'triangle',.09,'sfx'));
        return;
      }
      const sequence = EFFECTS[name] || EFFECTS.select;
      const base = this.context.currentTime;
      const negative = ['miss', 'life', 'gameover'].includes(name);
      sequence.forEach((frequency, i) => this.tone(frequency, base + i * .075, negative ? .16 : .12, negative ? 'triangle' : 'sine', .18, name === 'countdown' ? 'voice' : 'sfx'));
    }
    update(gameTimeMs, bpm, active) {
      if (!this.context || this.context.state !== 'running') return;
      if (!active || gameTimeMs < 0 || this.buffer) { this.kill(this.musicNodes); this.cursor = null; this.lastGameTime = gameTimeMs; return; }
      const step = 30000 / numeric(bpm, 30, 300, 90);
      if (this.cursor == null || this.lastGameTime != null && Math.abs(gameTimeMs - this.lastGameTime) > 1000) this.cursor = Math.ceil(gameTimeMs / step);
      this.lastGameTime = gameTimeMs;
      // The scan schedules upcoming voices against AudioContext.currentTime; frame rate never determines their onset.
      while (this.cursor * step < gameTimeMs + 130) {
        const beat = this.cursor++, delay = (beat * step - gameTimeMs) / 1000;
        if (delay < -.03) continue;
        const start = this.context.currentTime + Math.max(0, delay);
        this.drum(beat%8===7?'open-hat':'hihat',start,.25,'music');
        if(beat%2===0)this.drum(beat%4===0?'kick':'snare',start,.55,'music');
      }
    }
    async destroy() {
      this.generation++; this.stop(); this.kill(this.nodes); this.effects.clear();this.kit.clear();this.fxKit.clear();this.voiceKit.clear();this.panBuses.clear(); this.buffer = null;
      const context = this.context; this.context = null; this.wasRunning = false; this.lastAudio = null;
      if (context && context.state !== 'closed') await context.close();
    }
  }
  const api = { Audio, Store, DRUMS, drumPCM, fxPCM, voicePCM, grooveEvents, arrangementEvents, playerEvents, INSTRUMENTS, musicFrame, hapticFeedback, EFFECTS: Object.keys(EFFECTS), validateAudio, loadSettings, saveSettings, loadRecords, addRecord, importRecords, exportRecords, clearRecords,rankRecords };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PalmBeatMedia = api;
})(typeof window === 'undefined' ? globalThis : window);
