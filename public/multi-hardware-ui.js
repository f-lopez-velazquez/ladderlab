/* Progressive setup: add a board in E/S, select its USB, verify the group. */
(() => {
 'use strict';
 const P=LadderProject,selections=new Map(),links=new Map(),statuses=new Map(),identified=new Set();
 let identifying=null,viaHub=true,portRecords=[],lastSignals=new Map(),activityUntil=new Map();
 let active=false,busy=false,generation=0,group=null,closing=null,lastMessage='',preferredTransport=null;
 const isI2C=()=>P.networkMode(project)==='i2c';
 const multi=()=>P.devicesOf(project).length>1;
 const topology=()=>P.hardwareSignature({...project,tablaMapeo:{}});
 let selectionTopology='';
 function message(text,error=false){lastMessage=text;$('hardware-status').textContent=text;$('hardware-status').dataset.state=error?'error':'pending';if($('multi-connection-status'))$('multi-connection-status').textContent=text;}
 function resetSelections(){const key=topology();if(key!==selectionTopology){selections.clear();statuses.clear();identified.clear();selectionTopology=key;lastMessage='';preferredTransport=null;}}
 function connectionDiagram(devices){
  if(isI2C())return i2cDiagram(devices);
  return `<div class="multi-topology"><label>Conexión física<select id="multi-layout"><option value="hub" ${viaHub?'selected':''}>Un USB del equipo → hub → placas</option><option value="direct" ${!viaHub?'selected':''}>Varios USB del equipo → placas</option></select></label><div class="multi-topology-flow" role="img" aria-label="${viaHub?'Computadora a hub USB de datos; un cable de cada placa al hub':'Computadora con un cable USB independiente por placa'}"><div class="multi-host">${ico('chip')}<strong>Equipo</strong><small>Ejecuta CodeGO</small></div><span class="multi-usb-line">USB</span>${viaHub?'<div class="multi-hub"><strong>Hub de datos</strong><small>Un puerto por placa</small></div><span class="multi-usb-line" aria-hidden="true">→</span>':''}<div class="multi-topology-boards">${devices.map(d=>{const v=P.deviceVisual(project,d);return `<span style="--device-color:${v.color}"><b>${v.number}</b>${esc(d.name)}<small>1 cable USB</small></span>`;}).join('')}</div></div><p>${viaHub?'El único USB del equipo se conecta al hub. Cada Arduino usa su único USB para conectarse al hub.':'Cada Arduino usa un solo USB hacia un puerto del equipo. No necesitas un segundo USB en la placa.'}</p></div>`;
 }
 function i2cDiagram(devices){
  return `<div class="multi-topology"><strong>Un USB · principal + secundarias I²C</strong><div class="multi-topology-flow" role="img" aria-label="PC por USB a placa 01; SDA y SCL compartidos hacia las secundarias con tierra común"><div class="multi-host"><strong>PC</strong><small>CodeGO</small></div><span class="multi-usb-line">USB</span><div class="multi-hub"><strong>01 · Principal</strong><small>${esc(devices[0].name)}</small></div><span class="multi-usb-line">SDA<br>SCL<br>GND</span><div class="multi-topology-boards">${devices.slice(1).map(d=>{const v=P.deviceVisual(project,d);return `<span style="--device-color:${v.color}"><b>${v.number}</b>${esc(d.name)}<small>Dirección ${d.i2cAddress} · sin USB de datos a PC</small></span>`;}).join('')}</div></div><p>La principal usa USB a 115200 baudios y coordina el bus a 100 kHz. Cada secundaria necesita alimentación de 5 V; I²C no la alimenta. Prepara las secundarias por USB temporal antes de montar el bus.</p></div>`;
 }
 function i2cGuide(){
  const ds=P.devicesOf(project);
  return `<details class="multi-guide" open><summary>Montar un único USB + I²C · paso a paso</summary><ol><li><strong>Elige la principal.</strong> La placa 01 queda conectada a la PC. Esta versión admite Uno/Nano clásicos, Mega 2560 y Leonardo de 5 V. Puedes combinar estos cuatro modelos. Los demás modelos usan USB independiente.</li><li><strong>Prepara primero cada secundaria.</strong> Con el bus y actuadores desconectados, conecta una secundaria por USB temporal a la PC, elígela en su tarjeta, usa Localizar por cable si necesitas identificarla y pulsa Preparar secundaria. Se carga su dirección automáticamente. Desconecta ese USB y continúa con la siguiente. Puedes reutilizar el mismo cable. La preparación reemplaza su sketch y pide confirmación.</li><li><strong>Prepara la principal.</strong> Conéctala por USB, selecciónala en la tarjeta 01 y pulsa Preparar principal. Al terminar, deja sólo su USB de datos hacia la PC. Uno permite preparación directa; Nano/Mega/Leonardo usan el Agente actualizado o el .ino ya preparado descargable debajo.</li><li><strong>Alimenta las secundarias.</strong> Cada una necesita 5 V, por ejemplo desde un cargador USB de 5 V que sólo la alimente. Ese cable no va a la PC. La principal recibe energía de su USB a la PC. Comparte GND; no unas positivos de fuentes USB distintas. Conecta y alimenta todas antes de verificar.</li><li><strong>Conecta tres líneas comunes.</strong> SDA con SDA, SCL con SCL y GND con GND de todas las placas, en paralelo. Empieza en protoboard con cables cortos. Coloca una sola pareja de resistencias de 4,7 kΩ: una de SDA a 5 V y otra de SCL a 5 V. El firmware deja desactivados los pull-up internos del bus.</li><li><strong>Revisa esta tabla.</strong> Los pines SDA/SCL quedan reservados; los contactos y salidas del alumno usan los demás. No cambies direcciones a mano ni cargues a dos secundarias el mismo archivo numerado.</li></ol><div class="i2c-wiring-scroll"><table class="i2c-wiring"><thead><tr><th>Placa / rol</th><th>SDA</th><th>SCL</th><th>Dirección</th><th>Firmware preparado</th></tr></thead><tbody>${ds.map(d=>{const pins=P.I2C_BOARDS[d.board],v=P.deviceVisual(project,d);return `<tr><td>${esc(v.label)}<small>${esc(P.BOARDS[d.board].name)}</small></td><td>${P.pinLabel(d.board,pins.sda)}</td><td>${P.pinLabel(d.board,pins.scl)}</td><td>${d.id==='main'?'Controlador':d.i2cAddress+' / 0x'+d.i2cAddress.toString(16)}</td><td><button type="button" data-i2c-sketch="${d.id}">Descargar .ino de ${v.number}</button></td></tr>`;}).join('')}</tbody></table></div><ol start="7"><li><strong>Conecta y verifica todas.</strong> Sólo se selecciona el USB de la principal para ejecutar. La app comprueba modelo, dirección y modos de las secundarias. Si una no responde, no arranca el grupo.</li><li><strong>Prueba entradas y pulsa Simular.</strong> Conservas Ladder, planta, Palm Beat y placa + pin. Las tarjetas muestran la actividad de cada secundaria. Si falla una, se detiene todo; cada secundaria apaga sus salidas tras dos segundos sin órdenes. Revisa el bus y vuelve a verificar antes de Simular.</li></ol><p>Este montaje requiere la PC y añade latencia de consulta: no garantiza simultaneidad eléctrica. Los pulsos digitales breves se conservan en las secundarias para el siguiente sondeo. Mantén visibles la pestaña y el equipo. No se instala firmware a las secundarias a través del bus: para cambiar su rol o dirección se usa de nuevo su USB temporal. Si necesitas otros modelos o cables largos, usa la opción USB por placa.</p><p>En la web pública, permite acceso a la red local si el navegador lo solicita para usar el Agente; también puedes abrir http://localhost:3000. El firmware descargado ya incluye el rol y la dirección: sólo elige el modelo en Arduino IDE, sin editar código.</p><a href="downloads/CodeGO-USB-Agent.zip" download>Descargar Agente actualizado</a></details>`;
 }
 async function downloadSketch(id){
  try{const d=P.devicesOf(project).find(d=>d.id===id),role=P.firmwareRole(project,id),response=await fetch('firmware/LadderLabBridge.ino');if(!response.ok)throw new Error('No se pudo descargar el firmware.');const text=P.firmwarePrefix(d.board,role)+await response.text(),url=URL.createObjectURL(new Blob([text],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download=`CodeGO-${role.role==='gateway'?'Principal':'Secundaria-'+role.address}.ino`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){message(e.message,true);}
 }
 function labelsHTML(){
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Etiquetas USB · CodeGO Industrial</title><style>body{font:16px system-ui;color:#142036;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}article{break-inside:avoid;border:2px solid #142036;border-left:12px solid var(--color);padding:20px;border-radius:10px}b{font-size:40px}h2{margin:6px 0}small{display:block;margin:6px 0}button{padding:12px;font:inherit;margin-bottom:20px}@media print{button,.help{display:none}main{grid-template-columns:1fr 1fr}}</style><button onclick="window.print()">Imprimir etiquetas</button><p class="help">Recorta y coloca la misma etiqueta en la placa y su cable. Los puertos USB no se guardan como identidad del hardware.</p><main>${P.devicesOf(project).map(d=>{const v=P.deviceVisual(project,d);return `<article style="--color:${v.color}"><b>${v.number}</b><h2>${esc(d.name)}</h2><small>${esc(P.BOARDS[d.board].name)} · ${P.BOARDS[d.board].voltage} V</small><small>CodeGO · ${esc(project.nombre||'Mi proyecto')}</small><p>${isI2C()?(d.id==='main'?'PRINCIPAL · USB a la PC':'SECUNDARIA I²C · dirección '+d.i2cAddress):'USB del equipo / hub → USB de esta placa'}</p></article>`;}).join('')}</main></html>`;
 }
 function downloadLabels(){
  const url=URL.createObjectURL(new Blob([labelsHTML()],{type:'text/html;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='CodeGO-Etiquetas-USB.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function identifyCable(id){
  if(busy||active||connected)return;
  const d=P.devicesOf(project).find(d=>d.id===id),selection=selections.get(id);if(!selection)return;
  const job=identifying={cancelled:false},source=transport,v=P.deviceVisual(project,d),key=source==='serial'?selection.port:selection.path;
  busy=true;renderConnection();const wizard=$('multi-cable-wizard');wizard.hidden=false;$('multi-cable-title').textContent=`Localizar ${v.label}`;
  const setStep=text=>{$('multi-cable-instruction').textContent=text;};
  const cards=[...section.querySelectorAll('[data-device]')];cards.find(c=>c.dataset.device===id)?.classList.add('is-identifying');
  const removedByEvent=new Set(),returnedByEvent=new Set();const onDisconnect=e=>{const p=e.port||e.target;removedByEvent.add(p);returnedByEvent.delete(p);},onConnect=e=>returnedByEvent.add(e.port||e.target);
  if(source==='serial'){navigator.serial.addEventListener('disconnect',onDisconnect);navigator.serial.addEventListener('connect',onConnect);}
  const read=async()=>source==='serial'?await navigator.serial.getPorts():(await rpc('listarPuertos')).ports.map(p=>p.path);
  try{
   if(source==='agent')await connectAgent();
   const baseline=await read();if(!baseline.includes(key))throw new Error(`${v.label}: ese USB no está disponible. Vuelve a elegirlo antes de localizarlo.`);
   setStep(`Paso 1 de 2. Desconecta únicamente el cable USB de la placa ${v.number} que quieres comprobar. Mantén el hub conectado al equipo. No desconectes cables mientras haya un programa ejecutándose.`);
   wizard.scrollIntoView({block:'nearest'});
   const started=Date.now();let removed=false,absenceObserved=false;
   while(!job.cancelled&&Date.now()-started<45000){
    const ports=await read();if(job.cancelled)break;
    const missing=[...selections.entries()].filter(([,s])=>{const k=source==='serial'?s.port:s.path;return baseline.includes(k)&&(!ports.includes(k)||removedByEvent.has(k));});
    if(!removed){
     if(missing.length>1)throw new Error('Se desconectaron varias placas. Mantén conectado el hub y retira sólo el cable de una placa. Repite la localización.');
     if(missing.length===1){
      const [actual]=missing[0];if(actual!==id){const other=P.devicesOf(project).find(d=>d.id===actual);identified.delete(actual);statuses.set(actual,'USB retirado');throw new Error(`Ese cable corresponde a ${P.deviceVisual(project,other).label}, no a ${v.label}. Revisa las etiquetas y la selección USB.`);}
      removed=true;absenceObserved=!ports.includes(key);identified.delete(id);statuses.set(id,'Cable detectado · reconecta');paintStatuses();
      setStep(`Paso 2 de 2. Cable detectado: ${v.label}. Vuelve a conectarlo al mismo puerto del hub o del equipo.`);
     }
    }else if(ports.includes(key)&&(absenceObserved||returnedByEvent.has(key))){
     identified.add(id);statuses.set(id,'Cable localizado');message(`${v.label}: cable localizado. Coloca su etiqueta en la placa y el cable. Después conecta y verifica todas.`);return;
    }else if(source==='agent'&&ports.some(p=>!baseline.includes(p))){
     throw new Error(`${v.label}: el sistema creó otro puerto al reconectar. Pulsa Buscar puertos, elígelo en esta tarjeta y repite la localización. No se reasignó automáticamente.`);
    }
    if(removed&&!ports.includes(key))absenceObserved=true;
    await new Promise(r=>setTimeout(r,400));
   }
   message(job.cancelled?'Localización cancelada. Las asignaciones de pines se conservan.':'No se completó la localización. Comprueba el cable de datos, el hub y los permisos USB, y vuelve a intentarlo.',!job.cancelled);
  }catch(e){message(e.message,true);}
  finally{
   if(source==='serial'){navigator.serial.removeEventListener?.('disconnect',onDisconnect);navigator.serial.removeEventListener?.('connect',onConnect);}
   identifying=null;busy=false;renderConnection();
  }
 }
 function noteInput(a,value,report){
  if(!multi()||!report)return;const previous=lastSignals.get(a);lastSignals.set(a,value);
  if(previous==null||previous===value||!$('hardware-dialog').open)return;
  const s=project.tablaMapeo[a];if(s?.pin==null)return;const d=P.deviceFor(project,s),card=section.querySelector(`[data-device="${d.id}"]`),live=section.querySelector(`[data-live-device="${d.id}"]`);
  if(!card||!live)return;card.classList.add('has-input-activity');activityUntil.set(d.id,Date.now()+850);
  live.textContent=`${P.pinLabel(d.board,s.pin)} · ${s.nombre} · ${report.raw?'HIGH':'LOW'} → ${Number(!!value)}`;
 }
 setInterval(()=>{if(!$('hardware-dialog').open)return;for(const [id,until]of activityUntil)if(Date.now()>until){section.querySelector(`[data-device="${id}"]`)?.classList.remove('has-input-activity');activityUntil.delete(id);}},250);
 function renderMappingControls(){
  let area=$('mapping-devices');
  if(!area){area=document.createElement('section');area.id='mapping-devices';area.className='mapping-devices';$('board-select').closest('label').before(area);}
  const d=mappingDevices.find(d=>d.id===mappingActiveDevice)||mappingDevices[0];if(!d)return;
  area.innerHTML=`<label>Comunicación<select id="mapping-network-mode"><option value="usb" ${mappingNetwork.mode==='usb'?'selected':''}>USB por placa / hub</option><option value="i2c" ${mappingNetwork.mode==='i2c'?'selected':''}>Un USB + placas por I²C</option></select></label><div class="multi-section-heading"><strong>Placas del proyecto</strong><span>${mappingDevices.length}/${P.MAX_DEVICES}</span></div>${mappingDevices.length>1?`<label>Placa a configurar<select id="mapping-device-select">${mappingDevices.map(b=>`<option value="${b.id}" ${b.id===d.id?'selected':''}>${esc(P.deviceVisual(mappingProject(),b).label)}</option>`).join('')}</select></label><label>Nombre de esta placa<input id="mapping-device-name" maxlength="40" value="${esc(d.name)}"></label>`:''}<div class="multi-actions"><button type="button" id="mapping-add-device" ${mappingDevices.length>=P.MAX_DEVICES?'disabled':''}>${ico('plus')} Añadir placa</button>${d.id!=='main'?'<button type="button" id="mapping-remove-device">Quitar</button>':''}</div><p class="hint">${mappingNetwork.mode==='i2c'?'Un USB en la principal; secundarias por SDA/SCL y GND. Configura placa + pin en cada variable.':'Un USB por Arduino, directo o mediante hub. Añade placas y elige placa + pin en cada variable.'} La computadora coordina un solo Ladder.</p>`;
  $('mapping-network-mode').onchange=()=>{
   mappingDraft=readMapping();mappingNetwork={mode:$('mapping-network-mode').value};
   if(mappingNetwork.mode==='i2c'&&mappingDevices.length===1)mappingDevices.push({id:'board2',name:'Placa 2',board:'uno'});
   mappingDevices=P.devicesOf(mappingProject());renderMapping();
   try{P.validateMapping(mappingDraft,mappingDevices[0].board,mappingDevices,mappingNetwork);}
   catch(e){$('mapping-error').textContent=e.message;}
  };
  if(mappingNetwork.mode==='i2c'){
   const note=document.createElement('p');note.className='hint';const pins=P.I2C_BOARDS[d.board];note.textContent=pins?`${d.id==='main'?'Principal · USB a la PC':'Secundaria · dirección '+d.i2cAddress}. SDA ${P.pinLabel(d.board,pins.sda)} y SCL ${P.pinLabel(d.board,pins.scl)} quedan reservados. No se reasignan tus GPIO ocupados.`:'Este modelo usa USB independiente; I²C admite Uno/Nano clásicos, Mega 2560 y Leonardo.';area.append(note);
  }
  $('mapping-add-device').onclick=()=>{
   if(running||window.MultiHardware?.busy)return;mappingDraft=readMapping();let n=2;while(mappingDevices.some(d=>d.id==='board'+n||d.name==='Placa '+n))n++;
   const d={id:'board'+n,name:'Placa '+n,board:'uno'};mappingDevices.push(d);mappingDevices=P.devicesOf(mappingProject());mappingActiveDevice=d.id;mappingBoard=d.board;fillBoards($('board-select'),d.board);renderMapping();
  };
  if($('mapping-device-select'))$('mapping-device-select').onchange=()=>{mappingDraft=readMapping();mappingActiveDevice=$('mapping-device-select').value;mappingBoard=mappingDevices.find(d=>d.id===mappingActiveDevice).board;fillBoards($('board-select'),mappingBoard);renderMapping();};
  if($('mapping-device-name'))$('mapping-device-name').onchange=()=>{
   const old=d.name;try{mappingDraft=readMapping();d.name=$('mapping-device-name').value.trim();P.devicesOf(mappingProject());renderMapping();}catch(e){d.name=old;$('mapping-error').textContent=e.message;}
  };
  const remove=$('mapping-remove-device');if(remove){const count=Object.values(mappingDraft).filter(s=>P.deviceId(s)===d.id).length;remove.disabled=count>0;remove.title=count?`Reasigna primero las ${count} variables de esta placa.`:'Quitar placa sin variables';remove.onclick=()=>{mappingDraft=readMapping();if(Object.values(mappingDraft).some(s=>P.deviceId(s)===d.id))return;mappingDevices=mappingDevices.filter(b=>b.id!==d.id);mappingActiveDevice='main';mappingBoard=mappingDevices[0].board;fillBoards($('board-select'),mappingBoard);renderMapping();};}
 }
 const section=document.createElement('section');section.id='multi-hardware';section.hidden=true;section.className='multi-hardware';
 $('hardware-profile-detail').after(section);
 function guide(){if(isI2C())return i2cGuide();return `<details class="multi-guide"><summary>Cómo conectar varias placas · paso a paso</summary><ol><li><strong>Añade y nombra las placas.</strong> Abre Elegir placa y pines, pulsa Añadir placa y elige el modelo exacto de cada Arduino. Puedes combinar modelos de 5 V y 3,3 V: cada uno conserva sus señales y su USB.</li><li><strong>Asigna placa y pin.</strong> En cada entrada o salida elige primero su placa y después un pin libre. D2 de Placa 1 y D2 de Placa 2 son conexiones diferentes. Las memorias, timers y señales virtuales no usan GPIO. Pulsa Aplicar asignaciones.</li><li><strong>Identifica los cables, incluso en un hub.</strong> Cada placa puede tener un solo conector USB: úsalo para enlazarla directamente al equipo o a un puerto del hub. El hub se conecta al equipo que ejecuta CodeGO, no al USB de dispositivo de un Uno/Nano. Selecciona cada USB con su número y nombre. Pulsa Localizar por cable para comprobar cuál estás tocando; después pega su etiqueta. En Agente local, pulsa Buscar puertos y elige un puerto diferente en cada fila. Si usas esta web pública, permite el acceso a la red local cuando el navegador lo solicite para comunicarse con el agente de tu computadora. Si no puedes concederlo, abre la app desde http://localhost:3000, donde se ejecuta el agente. Si dos clones aparecen iguales, conéctalos uno por uno; la app no adivina cuál es cuál.</li><li><strong>Prepara cada placa una sola vez.</strong> Si no tiene el puente CodeGO, pulsa Preparar en su fila. Uno R3 admite carga desde USB directo; los otros perfiles usan Agente local actualizado o Arduino IDE con el firmware de su modelo. Preparar reemplaza el programa grabado y pide confirmación.</li><li><strong>Conecta y verifica todas.</strong> La app consulta firmware y pines de cada placa. Sólo muestra Red lista cuando todas responden. Revisa HIGH/LOW y valor lógico en Lectura en vivo.</li><li><strong>Pulsa Simular.</strong> Un contacto de una placa puede activar una bobina de otra con las mismas referencias Ladder. Al perder una conexión se detiene el programa, se envía apagado a las placas que responden y debes verificar todas antes de volver a Simular.</li></ol><p><strong>Conexión física:</strong> un cable USB de datos por placa hacia el mismo equipo; si faltan puertos, un hub USB de datos con suficientes puertos. Un único USB en la computadora basta para el enlace hacia el hub. No sirve un divisor sólo de carga. Si el hub no mantiene alimentadas todas las placas de forma estable, usa uno con alimentación externa según sus especificaciones. No se conectan TX/RX, SDA/SCL ni los positivos de las placas entre sí para esta comunicación. Si una placa tiene dos conectores USB, usa sólo el que publica el puerto serie del puente en su núcleo; no conectes ambos para la misma función. Cada pulsador, LED o driver se conecta al GPIO y GND de su propia placa, con el voltaje indicado en su perfil.</p><p>La computadora ejecuta el Ladder y debe permanecer encendida con esta pestaña visible. No es una red autónoma entre placas. Usa un solo navegador/pestaña; cierra el monitor serie. Conserva las etiquetas y los puertos del hub. Si cambia el puerto del sistema, vuelve a elegirlo y localízalo; no basta con que dos placas tengan el mismo fabricante o modelo. Los permisos USB se solicitan por placa; no se cambian asignaciones automáticamente.</p><p>El enlace coordina E/S de clase por USB, sin garantizar simultaneidad eléctrica entre placas ni sustituir un paro físico. El puente CodeGO apaga sus salidas si deja de recibir órdenes durante dos segundos.</p><a href="firmware/LadderLabBridge.ino" download>Descargar puente CodeGO</a> · <a href="downloads/CodeGO-USB-Agent.zip" download>Descargar agente actualizado</a></details>`;}
 function renderConnection(){
  resetSelections();const show=multi();section.hidden=!show;$('hardware-dialog').classList.toggle('multiple-boards',show);
  $('hardware-dialog').querySelector('.dialog-heading h2').textContent=show?'Conectar placas':'Conectar placa';
  if(!show)return;
  document.querySelectorAll('[name=transport]').forEach(r=>r.disabled=busy||(r.value==='serial'&&!navigator.serial));
  const devices=P.devicesOf(project),bus=isI2C();
  $('hardware-dialog').querySelector('.dialog-heading h2').textContent='Conectar placas';$('hardware-profile-name').textContent=devices.length+(bus?' placas · un USB + I²C':' placas USB')+' · un programa Ladder';
  section.innerHTML=`<div class="multi-section-heading"><div><span class="eyebrow">AMPLIACIÓN DE E/S</span><h3>Un Ladder. ${devices.length} placas.</h3></div><span class="multi-count">${[...statuses.values()].filter(v=>v==='Verificada').length}/${devices.length}</span></div><p>${bus?'Sólo la principal necesita USB de datos a la PC. Las demás usan SDA/SCL.':'Un USB por placa. Una computadora coordina todas.'}</p>${connectionDiagram(devices)}<div id="multi-device-cards">${devices.map(d=>{
   const v=P.deviceVisual(project,d),selection=selections.get(d.id),assigned=Object.entries(project.tablaMapeo).filter(([,s])=>s.pin!=null&&P.deviceId(s)===d.id);
   return `<article class="multi-device" data-device="${d.id}" style="--device-color:${v.color}"><div class="multi-device-info"><div class="multi-device-title"><span class="device-number" aria-label="Placa ${v.number}">${v.number}</span><div><strong>${esc(d.name)}</strong><small>${esc(P.BOARDS[d.board].name)} · ${P.BOARDS[d.board].voltage} V</small></div></div><span class="multi-device-status">${esc(statuses.get(d.id)||(bus&&d.id!=='main'?'Por bus I²C · dirección '+d.i2cAddress:'Sin seleccionar'))}</span>${bus?`<small><strong>${d.id==='main'?'PRINCIPAL · único USB a la PC':'SECUNDARIA · dirección '+d.i2cAddress+' (0x'+d.i2cAddress.toString(16)+')'}</strong></small>`:''}<small class="multi-usb-reference">${esc(transport==='agent'?(selection?.path||'Sin puerto USB'):(selection?'USB autorizado para esta tarjeta':bus&&d.id!=='main'?'Ejecución por I²C; USB sólo para preparar':'Sin permiso USB'))}${identified.has(d.id)?' · Cable localizado':''}</small><span data-live-device="${d.id}" class="multi-live-signal">${assigned.filter(([a])=>a.startsWith('%I')).length} entradas · ${assigned.filter(([a])=>a.startsWith('%Q')).length} salidas</span><details class="multi-assigned"><summary>Ver sus ${assigned.length} pines asignados</summary>${assigned.length?assigned.map(([a,s])=>`<p><code>${esc(P.pinLabel(d.board,s.pin))}</code> ${esc(s.nombre)} <small>${esc(a)} · ${a.startsWith('%I')?'Entrada':'Salida'}</small></p>`).join(''):'<p>Asigna sus variables en Elegir placa y pines.</p>'}</details></div><div class="multi-device-actions">${transport==='serial'?`<button type="button" aria-label="${selection?'Cambiar':'Elegir'} USB de ${esc(v.label)}" data-select-usb="${d.id}" ${busy||active?'disabled':''}>${selection?'Cambiar USB':bus&&d.id!=='main'?'USB temporal · preparar':'Elegir USB'}</button>`:`<label>Puerto USB<select data-device-port="${d.id}" ${busy||active?'disabled':''}><option value="">Busca y elige el puerto</option></select></label>`}<button type="button" aria-label="Localizar por cable ${esc(v.label)}" data-identify-cable="${d.id}" ${busy||active||!selection?'disabled':''}>Localizar por cable</button><button type="button" aria-label="Preparar ${esc(v.label)}" data-prepare-device="${d.id}" ${busy||active?'disabled':''}>${bus?(d.id==='main'?'Preparar principal':'Preparar secundaria'):'Preparar'}</button>${bus&&selection&&!active&&!busy?`<button type="button" data-clear-usb="${d.id}">Quitar selección USB</button>`:''}</div></article>`;
  }).join('')}</div><section id="multi-cable-wizard" class="multi-cable-wizard" hidden aria-label="Localizar placa física"><strong id="multi-cable-title"></strong><p id="multi-cable-instruction" role="status" aria-live="polite"></p><button type="button" id="multi-cable-cancel">Cancelar localización</button></section><div class="multi-actions">${transport==='agent'?`<button type="button" id="multi-refresh" ${busy||active?'disabled':''}>Buscar puertos</button>`:''}<button type="button" class="primary" id="multi-connect" ${busy||connected?'disabled':''}>${busy?'Comprobando placas…':'Conectar y verificar todas'}</button><button type="button" id="multi-labels">Descargar etiquetas</button></div><p id="multi-connection-status" role="status" aria-live="polite">${esc(connected&&hardwareSynced?'Red lista. Pulsa Simular.':lastMessage||(bus?'Prepara las secundarias y selecciona sólo el USB de la principal para ejecutar.':'Selecciona un USB diferente por placa.'))}</p>${guide()}`;
  if($('multi-layout'))$('multi-layout').onchange=()=>{viaHub=$('multi-layout').value==='hub';renderConnection();};
  $('multi-labels').onclick=downloadLabels;
  section.querySelectorAll('[data-i2c-sketch]').forEach(b=>b.onclick=()=>downloadSketch(b.dataset.i2cSketch));
  section.querySelectorAll('[data-clear-usb]').forEach(b=>b.onclick=()=>{selections.delete(b.dataset.clearUsb);identified.delete(b.dataset.clearUsb);renderConnection();});
  $('multi-cable-cancel').onclick=()=>{if(identifying)identifying.cancelled=true;};
  section.querySelectorAll('[data-identify-cable]').forEach(button=>button.onclick=()=>identifyCable(button.dataset.identifyCable));
  section.querySelectorAll('[data-select-usb]').forEach(button=>button.onclick=async()=>{
   const id=button.dataset.selectUsb;try{const port=await navigator.serial.requestPort();if([...selections].some(([other,s])=>other!==id&&s.port===port))throw new Error('Ese USB ya está asignado a otra placa. Selecciona el siguiente Arduino.');preferredTransport='serial';identified.delete(id);selections.set(id,{port});statuses.set(id,'USB seleccionado');renderConnection();}catch(e){message(e.name==='NotFoundError'?'Selección cancelada. Puedes volver a elegir ese USB.':e.message,true);}
  });
  section.querySelectorAll('[data-device-port]').forEach(select=>select.onchange=()=>{
   const id=select.dataset.devicePort;if([...selections].some(([other,s])=>other!==id&&s.path===select.value&&select.value)){select.value='';message('Cada placa necesita un puerto USB diferente.',true);return;}
   preferredTransport='agent';identified.delete(id);selections.set(id,{path:select.value,record:portRecords.find(p=>p.path===select.value)});statuses.set(id,select.value?'Puerto seleccionado':'Sin seleccionar');const card=select.closest('article');card.querySelector('.multi-device-status').textContent=statuses.get(id);card.querySelector('[data-identify-cable]').disabled=!select.value;card.querySelector('.multi-usb-reference').textContent=select.value||'Sin puerto USB';
  });
  section.querySelectorAll('[data-prepare-device]').forEach(button=>button.onclick=()=>prepare(button.dataset.prepareDevice));
  if($('multi-refresh'))$('multi-refresh').onclick=refreshPorts;
  $('multi-connect').onclick=()=>connect();
  if(transport==='agent'&&!identifying)void refreshPorts(false);
 }
 async function refreshPorts(connect=true){
  try{if(connect)await connectAgent();if(!socket?.connected)return;const {ports}=await rpc('listarPuertos');portRecords=ports;
   for(const select of section.querySelectorAll('[data-device-port]')){const id=select.dataset.devicePort,value=selections.get(id)?.path||'';select.innerHTML='<option value="">Elige el puerto de esta placa</option>'+ports.map(p=>`<option value="${esc(p.path)}">${esc(p.path+' · '+(p.manufacturer||'USB'))}</option>`).join('');select.value=value;}
  }catch(e){message(e.message,true);}
 }
 function input(a,value,report){noteInput(a,!!value,report);window.physicalInputs[a]=!!value;window.physicalReports[a]=report;if(!window.virtualInputsEnabled&&!window.mixedInputsEnabled)engine.forzarEntrada(a,value);}
 async function connect(){
  if(busy||connecting)return false;if(connected){if(hardwareSynced)return true;message('Desconecta la red antes de volver a verificarla.',true);return false;}
  resetSelections();renderConnection();const devices=P.devicesOf(project),token=++generation;
  try{
   P.validateMapping(project.tablaMapeo,project.board,project.devices,project.network);
   const physical=isI2C()?devices.slice(0,1):devices;
   for(const d of physical)if(transport==='serial'?!selections.get(d.id)?.port:!selections.get(d.id)?.path)throw new Error(`${d.name}: selecciona su USB antes de conectar todas.`);
   const chosen=physical.map(d=>transport==='serial'?selections.get(d.id).port:selections.get(d.id).path);
   if(new Set(chosen).size!==physical.length)throw new Error('No puedes usar el mismo USB para dos placas.');
   preferredTransport=transport;busy=true;connecting=true;active=true;stop();HardwareUX.cancelRecovery();renderConnection();
   let verification;if(isI2C())$('baud-rate').value='115200';
   if(transport==='serial'){
    group=new MultiBoard.Group(project);session=group;
    for(const d of physical){
     statuses.set(d.id,'Esperando firmware…');paintStatuses();
     const link=new MultiBoard.SerialLink(selections.get(d.id).port,(a,v,r)=>{if(token===generation)input(a,v,{...r,device:d.id});},e=>{if(token===generation)void fail(`${d.name}: ${e.message}`);});links.set(d.id,link);
     let codec;try{codec=await link.open(Number($('baud-rate').value));}catch(e){throw new Error(d.name+': '+(/LADDERLAB_PROGRAM:/.test(e.message)?'Esta placa tiene un programa autónomo. Pulsa Preparar para instalar el puente USB de su modelo.':e.message));}if(token!==generation)throw new Error('Conexión cancelada.');group.add(d.id,codec);statuses.set(d.id,'Firmware confirmado');paintStatuses();
    }
    if(isI2C()){group=await I2CNetwork.createGroup(project,links.get('main').codec,input,e=>{if(token===generation)void fail(e.message);});session=group;}
    verification=await group.repairProject(project);
   }else{
    await connectAgent();const capabilities=await rpc('diagnosticarHardware');if(!capabilities.multiBoardSupport)throw new Error('Actualiza y reinicia el agente local: esta versión no admite varias placas USB. Descarga el agente actualizado desde la guía paso a paso.');if(isI2C()&&!capabilities.i2cSupport)throw new Error('Actualiza y reinicia el Agente local para usar Principal + secundarias I²C. Descarga el Agente actualizado.');const result=await rpc('conectarPlacas',{project:P.ioProject(project),ports:physical.map(d=>({id:d.id,path:selections.get(d.id).path,baudRate:Number($('baud-rate').value),serialNumber:selections.get(d.id).record?.serialNumber||''}))},10000*devices.length+12000);
    verification=result.verification;
    for(const [a,v]of Object.entries(result.entradas||{}))input(a,v,result.reports?.[a]||{});
   }
   if(token!==generation)throw new Error('Conexión cancelada.');
   for(const d of devices)statuses.set(d.id,'Verificada');
   connectionState(true,'Red lista. Firmware y pines de todas las placas verificados.');hardwareSynced=true;
   $('input-source').value='mixed';$('input-source').dispatchEvent(new Event('change'));hardwareSynced=true;
   HardwareUX.verified(verification);message('Red lista. Todas las placas verificadas. Pulsa Simular.');window.dispatchEvent(new CustomEvent('hardware-verified',{detail:{transport,devices:devices.map(d=>d.id)}}));
   return true;
  }catch(e){await close();connectionState(false,e.message);message(e.message,true);return false;}
  finally{connecting=false;busy=false;renderConnection();}
 }
 function paintStatuses(){for(const card of section.querySelectorAll('[data-device]'))card.querySelector('.multi-device-status').textContent=statuses.get(card.dataset.device)||'Pendiente';}
 async function close(){
  if(closing)return closing;if(identifying)identifying.cancelled=true;++generation;
  return closing=(async()=>{group?.invalidate();if(group?.close)await group.close();if(transport==='agent'&&socket?.connected){try{await rpc('desconectarPlaca');}catch{}}
   await Promise.allSettled([...links.values()].map(l=>l.close()));links.clear();if(session===group)session=null;group=null;active=false;hardwareSynced=false;
   for(const d of P.devicesOf(project))statuses.set(d.id,'Grupo detenido');closing=null;paintStatuses();
  })();
 }
 async function fail(reason){identified.clear();stop();connectionState(false,reason);message(reason+' Verifica todas antes de volver a simular.',true);await close();renderConnection();}
 async function prepare(id){
  if(busy||active||connected)return;const d=P.devicesOf(project).find(d=>d.id===id),selection=selections.get(id);
  if(!selection){message(`${d.name}: selecciona su USB antes de preparar.`,true);return;}
  if(transport==='serial'&&d.board!=='uno'){message(`${d.name}: para cargar su puente elige Agente local, selecciona su puerto y pulsa Preparar, o descarga el .ino de su tarjeta con el rol preparado y cárgalo en Arduino IDE. Después puedes volver a USB directo.`,true);return;}
  const role=P.firmwareRole(project,id);
  if(!confirm(`Se reemplazará el programa grabado en ${d.name} (${P.BOARDS[d.board].name}) por ${role.role==='gateway'?'PRINCIPAL I²C':role.role==='node'?'SECUNDARIA I²C, dirección '+role.address:'puente USB CodeGO'}. Confirma que seleccionaste su USB y desconecta la alimentación de actuadores. ¿Preparar esta placa?`))return;
  busy=true;renderConnection();try{
   if(transport==='serial'){const image=await UnoUpload.fetchImage('firmware/',fetch.bind(window),role);await UnoUpload.flashUno(selection.port,image,{onProgress:s=>message(`${d.name}: ${s.percent}% · ${s.message}`)});}
   else{await connectAgent();const result=await rpc('prepararPlaca',{path:selection.path,board:d.board,networkRole:role,serialNumber:selection.record?.serialNumber||'',firmwareHash:null},600000);if(result.path)selections.set(id,{path:result.path});}
   if(isI2C()&&id!=='main'){selections.delete(id);identified.delete(id);}
   statuses.set(id,isI2C()&&id!=='main'?'Secundaria preparada · dirección '+role.address:'Puente preparado');message(`${d.name}: preparación terminada. Cuando todas estén listas, pulsa Conectar y verificar todas.`);
  }catch(e){statuses.set(id,'Preparación pendiente');message(`${d.name}: ${e.message}`,true);}finally{busy=false;renderConnection();}
 }

 // The existing monitor already stops the scan before repair. Loss is explicit,
 // because identical USB clones cannot be assigned to roles by guessing.
 window.addEventListener('hardware-verified',()=>{if(multi())paintStatuses();});
 window.MultiHardware={setTransport(value){if(!multi())return;if(preferredTransport&&preferredTransport!==value){selections.clear();statuses.clear();identified.clear();}preferredTransport=value;},get preferredTransport(){resetSelections();return preferredTransport;},renderMappingControls,renderConnection,connect,close,fail,get active(){return active;},get busy(){return busy;},noteInput,labelsHTML,connectionDiagram,get group(){return group;}};
})();
