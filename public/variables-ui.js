/* One symbol table, finite board pins, clean properties UI, and synchronized references for both editors. */
(() => {
  'use strict';
  const P = LadderProject;
  const kinds = [
    ['all', 'Todas'],
    ['I', 'Entradas (%I)'],
    ['Q', 'Salidas (%Q)'],
    ['M', 'Marcas (%M)'],
    ['T', 'Temporizadores (T)'],
    ['C', 'Contadores (C)']
  ];

  const group = a => (!a ? '' : a.startsWith('%') ? a[1] : a[0]);
  const pinName = (board, pin) => P.pinLabel(board, pin);

  const signalInfo=(a,table=project.tablaMapeo)=>window.RecreationGames.signalInfo({recreation:project.recreation,tablaMapeo:table},a);
  const pinText = a => {
    if (!a) return 'Sin asignar';
    const s = project.tablaMapeo[a];
    if (s?.pin != null) return P.pinBinding(project,a);
    if (/^%[IQ]/.test(a)) return signalInfo(a).physical?'Arduino · pin pendiente':signalInfo(a).label;
    return 'Interna · sin pin';
  };

  const isPhysical = a => signalInfo(a).canMapPin;

  // Modal dialog for picking/creating variables
  let dlg = $('variable-picker');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'variable-picker';
    dlg.className = 'signal-picker';
    dlg.setAttribute('aria-labelledby', 'variable-picker-title');
    document.body.append(dlg);
  }

  let filter = 'all';
  let activeSelect = null;
  let activeTargetLabel = '';

  function nextFreeAddress(type) {
    const table = project.tablaMapeo || {};
    const count = type === 'T' ? LadderProject.MAX_TIMERS : type === 'C' ? LadderProject.MAX_COUNTERS : LadderProject.MAX_IO_BITS;
    for (let i = 0; i < count; i++) {
      const a = type === 'T' ? P.timerAddress(i) : type === 'C' ? `C${i}` : P.ioAddress(type, i);
      if (!table[a] && (!/^[IQ]$/.test(type) || signalInfo(a,table).canMapPin)) return a;
    }
    return null;
  }

  const symbolsIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 9h8M8 15h8M10 7v10m4-10v10"/></svg>';
  const searchIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
  const kindLabels = { I:'Entradas', Q:'Salidas', M:'Memorias', T:'Timers', C:'Contadores' };
  const kindDescription = { I:'Entrada digital', Q:'Salida digital', M:'Memoria interna', T:'Temporizador', C:'Contador' };
  const allowedKinds = () => new Set([...activeSelect.options].map(o=>group(o.value)).filter(Boolean));
  function choices() {
    const allowed = allowedKinds();
    return Object.entries(project.tablaMapeo).filter(([a])=>allowed.has(group(a))).map(([value,s])=>({value,name:s.nombre||value,pin:s.pin,kind:group(value)}));
  }
  function choose(select, contextLabel = '') {
    if (running) return notify('Vuelve a Editar para cambiar referencias.');
    activeSelect = select;
    activeTargetLabel = contextLabel || select.closest('.signal-field')?.querySelector('.signal-label-text')?.textContent || 'Referencia de control';
    filter = 'all';
    dlg.className = 'signal-picker';
    renderPicker();
    if (!dlg.open) dlg.showModal();
    $('variable-query').focus();
  }
  function renderPicker() {
    const board = project.board || 'uno', devices=P.devicesOf(project), total = devices.reduce((n,d)=>n+new Set(P.projectPinsFor(project,undefined,d.id).map(pin=>P.physicalPin(d.board,pin))).size,0);
    const used = new Set(Object.values(project.tablaMapeo).filter(s=>s.pin!=null).map(s=>P.deviceId(s)+':'+P.physicalPin(P.deviceFor(project,s).board,s.pin))).size;
    const types = [...allowedKinds()];
    dlg.innerHTML = `
      <header class="sp-head"><div class="sp-emblem">${symbolsIcon}</div><div><p class="sp-overline">REFERENCIAS DEL PROYECTO</p><h2 id="variable-picker-title">Conectar una señal</h2><p class="sp-subtitle">Para <strong>${esc(activeTargetLabel)}</strong></p></div><button type="button" class="sp-close" aria-label="Cerrar selector">${ico("x")}</button></header>
      <div class="sp-layout"><aside class="sp-sidebar"><span class="sp-section-label">Tipo de señal</span><nav class="sp-filters" aria-label="Tipos compatibles"><button type="button" data-kind="all" aria-pressed="true">Todas las compatibles</button>${types.map(k=>`<button type="button" data-kind="${k}" aria-pressed="false"><span>${kindLabels[k]}</span><code>${k==='I'||k==='Q'||k==='M'?'%':''}${k}</code></button>`).join('')}</nav><div class="sp-board"><span class="sp-section-label">CONEXIÓN FÍSICA</span><strong>${esc(devices.length>1?devices.length+' placas USB':BOARDS[board]?.name||board)}</strong><div class="sp-capacity"><span>${used} <small>/ ${total} pines</small></span><span>${total-used} libres</span></div><meter min="0" max="${total}" value="${used}" aria-label="Pines ocupados"></meter><p>Las señales virtuales no consumen pines.</p><button type="button" id="variable-manage">Configurar E/S ${ico("external")}</button></div></aside>
      <section class="sp-main"><label class="sp-search" for="variable-query">${searchIcon}<input id="variable-query" type="search" placeholder="Buscar nombre, dirección o pin" autocomplete="off" aria-label="Buscar variable"></label><div class="sp-list-heading"><span>Señales disponibles</span><span id="variable-count" role="status"></span></div><div id="variable-choices" class="sp-choices"></div>
      <div class="sp-create"><button type="button" id="variable-new" aria-expanded="false"><span class="sp-plus" aria-hidden="true">${ico("plus")}</span><span>Crear una variable<strong>Nombre y referencia propios</strong></span>${ico("external")}</button><form id="variable-create-form" hidden><div class="sp-create-fields"><label>Nombre<input id="variable-new-name" maxlength="80" required placeholder="Ej. PILOTO_MARCHA"></label><label>Tipo<select id="variable-new-kind">${types.map(k=>`<option value="${k}">${kindLabels[k]}</option>`).join('')}</select></label></div><div class="sp-create-bottom"><span id="variable-new-address"></span><button class="primary" type="submit">Crear y asignar</button></div><p id="variable-create-error" role="alert"></p></form></div></section></div>
      <footer class="sp-footer"><span><i aria-hidden="true"></i> Una referencia compartida en Ladder y planta</span><button type="button" class="sp-done">Cancelar</button></footer>`;
    dlg.querySelector('.sp-close').onclick = dlg.querySelector('.sp-done').onclick = ()=>dlg.close();
    $('variable-manage').onclick=()=>{dlg.close();openMapping();};
    $('variable-query').oninput=paintChoices;
    dlg.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{
      filter=b.dataset.kind;
      dlg.querySelectorAll('[data-kind]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
      paintChoices();
    });
    const newKind=$('variable-new-kind');
    const updateNext=()=>{
      const address=nextFreeAddress(newKind.value);
      $('variable-new-address').textContent=address?`${address} · ${newKind.value==='I'?'Entrada':newKind.value==='Q'?'Salida':'Interna'}, sin pin`:'No quedan direcciones de este tipo.';
      $('variable-create-form').querySelector('[type="submit"]').disabled=!address;
    };
    newKind.onchange=updateNext;updateNext();
    $('variable-new').onclick=()=>{
      const form=$('variable-create-form'),open=form.hidden;form.hidden=!open;
      $('variable-new').setAttribute('aria-expanded',String(open));
      if(open){if(filter!=='all')newKind.value=filter;updateNext();$('variable-new-name').focus();}
    };
    $('variable-create-form').onsubmit=event=>{
      event.preventDefault();if(running)return;
      const address=nextFreeAddress(newKind.value),name=$('variable-new-name').value.trim();
      if(!address)return;
      try{
        const draft={...project.tablaMapeo,[address]:{nombre:name,pin:null,tipo:newKind.value==='I'?'DI':newKind.value==='Q'?'DO':'MEM',...(newKind.value==='I'?{wiring:'pullup-low'}:{})}};
        P.validateSymbolNames(draft);checkpoint();project.tablaMapeo=draft;
        assignChoice(address);storeProject();
      }catch(error){$('variable-create-error').textContent=error.message;window.UIFeedback?.play('error');}
    };
    paintChoices();
  }
  function paintChoices() {
    const query=($('variable-query').value||'').trim().toLocaleLowerCase('es');
    const current=activeSelect.value, allowedEmpty=[...activeSelect.options].some(o=>!o.value);
    const items=choices().filter(o=>(filter==='all'||o.kind===filter)&&`${o.value} ${o.name} ${o.pin==null?'virtual':P.pinBinding(project,o.value)}`.toLocaleLowerCase('es').includes(query));
    $('variable-count').textContent=`${items.length} ${items.length===1?'señal':'señales'}`;
    const option=(address,name,meta,pin,kind)=>`<button type="button" class="sp-option" data-address="${esc(address)}" aria-pressed="${address===current}"><code class="sp-address" data-signal-kind="${kind}">${esc(address||'—')}</code><span class="sp-option-copy"><strong>${esc(name)}</strong><small>${esc(meta)} <span aria-hidden="true">·</span> ${esc(pin)}</small></span><span class="sp-selected" aria-label="${address===current?'Seleccionada':'Seleccionar'}">${address===current?ico('check'):ico('external')}</span></button>`;
    $('variable-choices').innerHTML=(allowedEmpty&&!query?option('','Sin referencia','Elemento independiente','Sin asignar',''):'')+items.map(o=>option(o.value,o.name,kindDescription[o.kind],o.pin==null?(signalInfo(o.value).physical?'Arduino · pin pendiente':signalInfo(o.value).label):P.pinBinding(project,o.value),o.kind)).join('')+(!items.length?'<div class="sp-empty"><strong>No encontramos esa señal</strong><p>Prueba otro nombre o crea una variable compatible abajo.</p></div>':'');
    $('variable-choices').querySelectorAll('[data-address]').forEach(b=>b.onclick=()=>assignChoice(b.dataset.address));
  }
  function assignChoice(address) {
    if(!activeSelect || running)return;
    if(address && !allowedKinds().has(group(address)))return notify('Elige un tipo compatible con este componente.');
    if(address && ![...activeSelect.options].some(o=>o.value===address)){
      const option=document.createElement('option');option.value=address;option.textContent=`${address} · ${project.tablaMapeo[address]?.nombre||address}`;activeSelect.append(option);
    }
    activeSelect.value=address;activeSelect.dispatchEvent(new Event('change',{bubbles:true}));updateCard(activeSelect);dlg.close();window.UIFeedback?.play('success');
  }

  let isEnhancing = false;

  // Update card UI corresponding to a select
  function updateCard(select) {
    const card = select.closest('.signal-card') || select.closest('.signal-field');
    if (!card) return;

    const address = select.value;
    const sym = project.tablaMapeo[address];
    const trigger = card.querySelector('.variable-trigger');
    const quickBar = card.querySelector('.variable-quick-bar');
    const board = P.deviceFor(project,sym).board;

    const stateKey = `${address || ''}|${sym?.nombre || ''}|${sym?.pin ?? ''}|${board}|${P.deviceId(sym)}|${running}`;
    if (card.dataset.lastRenderedState === stateKey) {
      return;
    }
    card.dataset.lastRenderedState = stateKey;

    if (trigger) {
      if (!address) {
        trigger.className = 'variable-trigger unassigned';
        trigger.innerHTML = `
          <span class="var-addr-pill empty">—</span>
          <div class="var-text-wrap">
            <strong>Sin asignar</strong>
            <small>Haz clic para elegir o crear variable</small>
          </div>
          <span class="var-chevron" aria-hidden="true">${ico("chevron-down")}</span>
        `;
        trigger.disabled = running;
      } else {
        const k = group(address);
        const kClass = k === 'I' ? 'input' : k === 'Q' ? 'output' : k === 'M' ? 'mem' : 'spec';
        const pinBadge = sym?.pin != null 
          ? `<span class="chip-pin physical" title="Pin físico ${esc(P.pinBinding(project,address))}">${esc(P.pinBinding(project,address))}</span>` 
          : `<span class="chip-pin virtual" title="${esc(signalInfo(address).description)}">${esc(signalInfo(address).physical?'Arduino · pin pendiente':signalInfo(address).label)}</span>`;

        trigger.className = `variable-trigger assigned kind-${kClass}`;
        trigger.innerHTML = `
          <span class="var-addr-pill ${kClass}">${esc(address)}</span>
          <div class="var-text-wrap">
            <strong class="var-name-display">${esc(sym?.nombre || address)}</strong>
            <div class="var-meta-row">${pinBadge}</div>
          </div>
          <span class="var-change-btn" title="Cambiar variable">${ico("chevron-down")}</span>
        `;
        trigger.disabled = running;
      }
    }

    if (quickBar) {
      if (!address) {
        quickBar.hidden = true;
      } else {
        quickBar.hidden = false;
        const nameInput = quickBar.querySelector('.quick-name-input');
        if (nameInput) {
          nameInput.value = sym?.nombre || address;
          nameInput.disabled = running;
        }

        const pinSelect = quickBar.querySelector('.quick-pin-select');
        if (pinSelect) {
          const canHavePin = isPhysical(address);
          pinSelect.disabled = running || !canHavePin;
          
          if (!canHavePin) {
            pinSelect.innerHTML = '<option value="">Interna · sin pin</option>';
          } else {
            const table = project.tablaMapeo;
            const available = new Set(P.availablePins(table, project.board, address, project.devices, P.deviceId(table[address]), project.network));
            const allPins = P.projectPinsFor(project,address,P.deviceId(sym));

            pinSelect.innerHTML = `
              <option value="" ${sym?.pin == null ? 'selected' : ''}>Virtual · sin pin</option>
              ${allPins.map(pin => {
                const isCur = sym?.pin === pin;
                const isAvail = available.has(pin);
                const dis = !isCur && !isAvail;
                // Find owner if taken
                const owner = Object.entries(table).find(([k, s]) => k !== address && P.deviceId(s)===P.deviceId(sym) && P.physicalPin(board,s.pin) === P.physicalPin(board,pin))?.[1]?.nombre;
                return `<option value="${pin}" ${isCur ? 'selected' : ''} ${dis ? 'disabled' : ''}>${pinName(board, pin)}${dis ? ` (ocupado por ${owner || 'otra señal'})` : ''}</option>`;
              }).join('')}
            `;
          }
        }
      }
    }
  }

  // Enhance all variable selects inside inspector
  function enhance() {
    if (isEnhancing) return;
    const container = $('inspector-content');
    if (!container) return;

    isEnhancing = true;
    try {
      container.querySelectorAll('#element-address, #element-reset, #obj-address, select[id^="obj-"][id$="Address"]').forEach(select => {
      if (select.dataset.variableEnhanced) {
        updateCard(select);
        return;
      }
      select.dataset.variableEnhanced = 'true';
      select.hidden = true;
      if(select.id === 'element-address') select.closest('label').firstChild.textContent = '';

      // Detect context info
      let signalField = select.closest('.signal-field');
      let signalTitle = '';
      let signalKind = '';
      let signalHint = '';

      if (signalField) {
        signalTitle = signalField.dataset.signalLabel || 'Referencia de equipo';
        const k = signalField.dataset.signalKind;
        signalKind = k === 'in' ? 'Entrada %I' : k === 'counter' ? 'Contador C' : 'Salida %Q';
        signalHint = k === 'in' ? 'Sensor → entrada del programa' : k === 'counter' ? 'Contador de eventos' : 'Salida del programa → actuador';
      } else if (select.id === 'element-address') {
        signalTitle = 'Señal de la instrucción';
        signalKind = 'LADDER';
        signalHint = '';
      } else if (select.id === 'element-reset') {
        signalTitle = 'Señal de reinicio externo';
        signalKind = 'ENTRADA / MARCA';
        signalHint = 'Reinicia la cuenta a cero cuando esta señal vale 1.';
      } else {
        const lbl = select.closest('label');
        signalTitle = lbl?.childNodes[0]?.textContent?.trim() || 'Referencia';
      }

      // Build structured card
      let card = signalField || select.closest('.signal-card');
      if (!card) {
        card = document.createElement('div');
        select.after(card);
      }
      card.className = 'signal-card';
      card.dataset.signalKey = select.id;

      card.innerHTML = `
        <div class="signal-card-head">
          <div class="signal-title-wrap">
            <span class="signal-role-title">${esc(signalTitle)}</span>
            ${signalHint ? `<small class="signal-card-hint">${esc(signalHint)}</small>` : ''}
          </div>
          ${signalKind ? `<span class="signal-card-badge">${esc(signalKind)}</span>` : ''}
        </div>
        <button type="button" class="variable-trigger" aria-haspopup="dialog" aria-label="Elegir variable para ${esc(signalTitle)}"></button>
        <div class="variable-quick-bar" hidden>
          ${select.id === 'element-address' ? '' : `<label class="quick-input-group"><span class="quick-field-label">Nombre compartido</span><input type="text" class="quick-name-input" maxlength="80" placeholder="Nombre descriptivo"></label>`}
        </div>
        <button type="button" class="signal-pin-link">Configurar placa y pin ${ico("external")}</button>
      `;

      card.prepend(select);
      card.querySelector('.signal-pin-link').onclick = openMapping;

      // Trigger click -> Open picker
      card.querySelector('.variable-trigger').onclick = () => choose(select, signalTitle);

      // Inline Name change -> Real-time rename
      const nameInput = card.querySelector('.quick-name-input');
      if (nameInput) {
        nameInput.onchange = () => {
          const addr = select.value;
          if (!addr) return;
          const newName = nameInput.value.trim();
          if (!newName) {
            nameInput.value = project.tablaMapeo[addr]?.nombre || addr;
            return;
          }
          try {
            const draft = structuredClone(project);
            P.renameSymbol(draft, addr, newName);
            P.validateSymbolNames(draft.tablaMapeo);
            mutate(() => P.renameSymbol(project, addr, newName), 'Nombre actualizado en todas sus referencias.');
            updateCard(select);
          } catch (err) {
            notify(err.message);
            nameInput.value = project.tablaMapeo[addr]?.nombre || addr;
          }
        };
      }

      select.addEventListener('change', () => updateCard(select));
      updateCard(select);
    });
    } finally {
      isEnhancing = false;
    }
  }

  // Mapping dialog decorations & capacity meter
  function decorateMapping() {
    const dialog = $('mapping-dialog');
    if (!dialog) return;

    if (!$('board-pinout-details')) {
      const details=document.createElement('details');details.id='board-pinout-details';
      details.open=matchMedia('(min-width:769px)').matches;
      details.innerHTML='<summary>Distribución de pines</summary>';
      const preview=$('board-preview');preview.before(details);details.append(preview);
      details.append($('board-note'),$('board-docs'));
    }

    // Enhance table rows
    for (const row of $('mapping-body').rows) {
      const address = row.querySelector('[data-field="address"]');
      if (address) {
        address.readOnly = true;
        address.title = 'Identificador estable IEC 61131-3.';
      }
      const pinSelect = row.querySelector('[data-field="pin"]');
      if (pinSelect && pinSelect.options.length) {
        pinSelect.options[0].textContent = signalInfo(address.value,mappingDraft).canMapPin?'Sin pin · señal simulada':'Sin GPIO · referencia interna';
        let hint=row.querySelector('.signal-origin-hint');if(!hint){hint=document.createElement('small');hint.className='signal-origin-hint';address.after(hint);}const info=signalInfo(address.value,mappingDraft);hint.textContent=info.label;hint.title=info.description;
      }
      if (!row.dataset.variableBound) {
        row.dataset.variableBound = 'true';
        row.addEventListener('change', refreshCapacity);
        const nameField = row.querySelector('[data-field="name"]');
        if (nameField) nameField.addEventListener('input', applyFilter);
      }
    }
    refreshCapacity();
    applyFilter();
  }

  function applyFilter() {
    const searchInput = $('mapping-search');
    const filterSelect = $('mapping-filter');
    if (!searchInput || !filterSelect) return;

    const q = searchInput.value.toLowerCase();
    const kind = filterSelect.value;

    for (const row of $('mapping-body').rows) {
      const a = row.querySelector('[data-field="address"]')?.value || '';
      const name = row.querySelector('[data-field="name"]')?.value || '';
      const pin = row.querySelector('[data-field="pin"]')?.value || '';
      const isMatch = (kind === 'all' || group(a) === kind) &&
        `${a} ${name} ${pin ? pinName(mappingDevice({device:row.querySelector('[data-field="device"]')?.value}).board, pin) : 'Virtual'}`.toLowerCase().includes(q);
      row.hidden = !isMatch;
    }
  }

  function refreshCapacity() {
    let table;
    try {
      table = readMapping();
    } catch (e) {
      const err = $('mapping-error');
      if (err) err.textContent = e.message;
      return;
    }
    const err = $('mapping-error');
    if (err && err.textContent && !err.textContent.includes('liberados')) {
      err.textContent = '';
    }

    const total = new Set(P.projectPinsFor(mappingProject(),undefined,mappingActiveDevice).map(pin=>P.physicalPin(mappingBoard,pin))).size;
    const validPins = new Set();
    const refs = P.referencedAddresses(project);
    let invalid = 0;
    let physical = 0;

    for (const [a, s] of Object.entries(table)) {
      if (s.pin != null) {
        physical++;
        if (signalInfo(a,table).canMapPin && P.projectPinsFor(mappingProject(),a,P.deviceId(s)).includes(s.pin)) {
          if(P.deviceId(s)===mappingActiveDevice)validPins.add(P.physicalPin(mappingBoard,s.pin));
        } else {
          invalid++;
        }
      }
    }

    const capacity = $('pin-capacity');
    if (capacity) {
      const free = Math.max(0, total - validPins.size);
      capacity.innerHTML = `
        <div class="pin-capacity-metric">
          <div class="pin-capacity-numbers">
            <span class="cap-big">${validPins.size}</span>
            <span class="cap-sep">/</span>
            <span class="cap-total">${total}</span>
          </div>
          <span class="cap-label">pines físicos ocupados</span>
        </div>
        <div class="pin-capacity-meter-wrap">
          <div class="pin-capacity-bar" style="width: ${Math.min(100, (validPins.size / total) * 100)}%;"></div>
        </div>
        <div class="pin-capacity-sub">
          <strong>${free} pines libres</strong> · ${Object.keys(table).length - physical} señales sin pin
        </div>
        <small class="pin-capacity-note">Cada pin físico admite una única entrada o salida. Marcas (%M), temporizadores y contadores son puramente virtuales.</small>
      `;
    }

    const incompat = $('clear-invalid-pins');
    if (incompat) incompat.hidden = !invalid;

    for (const row of $('mapping-body').rows) {
      const a = row.querySelector('[data-field="address"]')?.value;
      const select = row.querySelector('[data-field="pin"]');
      if (!select) continue;
      const assigned = select.value;
      const d=mappingDevice(table[a]),board=d.board;
      const available = new Set(P.availablePins(table, mappingDevices[0].board, a, mappingDevices, P.deviceId(table[a]), mappingNetwork));
      const info=signalInfo(a,table),fixedVirtual=!info.canMapPin;
      select.disabled = fixedVirtual&&!assigned;
      select.options[0].textContent=info.canMapPin?'Sin pin · señal simulada':'Sin GPIO · referencia interna';
      const hint=row.querySelector('.signal-origin-hint');if(hint){hint.textContent=info.label;hint.title=info.description;}
      const deviceSelect=row.querySelector('[data-field="device"]');if(deviceSelect)deviceSelect.disabled=fixedVirtual;
      const wiring=row.querySelector('[data-field="wiring"]');if(wiring)wiring.disabled=fixedVirtual||info.direction!=='input';
      if(wiring?.tagName==='SELECT'&&info.canMapPin){
        const restricted=assigned!==''&&[...(BOARDS[board].inputOnly||[]),...(BOARDS[board].analogOnly||[])].includes(Number(assigned));
        const value=restricted&&wiring.value.startsWith('pullup')?(P.inputWiring(wiring.value).activeLow?'external-low':'external-high'):wiring.value;
        wiring.innerHTML=wiringOptions(board,assigned===''?null:Number(assigned),value);
        let hint=row.querySelector('.input-wiring-hint');
        if(!hint){hint=document.createElement('small');hint.className='input-wiring-hint';hint.id='wiring-'+a.replace(/\W/g,'');wiring.after(hint);wiring.setAttribute('aria-describedby',hint.id);}
        hint.textContent=P.inputWiring(wiring.value).description+(wiring.value==='external-high'?` Positivo: ${BOARDS[board].voltage} V.`:'');
      }

      for (const option of select.options) {
        if (!option.value) continue;
        const pin = Number(option.value);
        const isFree = available.has(pin) || option.value === assigned;
        option.disabled = !isFree||fixedVirtual;
        const owner=Object.entries(table).find(([other,s])=>other!==a&&P.deviceId(s)===d.id&&s.pin!=null&&P.physicalPin(board,s.pin)===P.physicalPin(board,pin));
        option.textContent = `${pinName(board, pin)}${!isFree ? ` · ocupado por ${owner?.[1].nombre||owner?.[0]||'otra señal'}` : ''}`;
      }

      const removeBtn = row.querySelector('button');
      if (removeBtn) {
        const isUsed = refs.has(a);
        removeBtn.disabled = isUsed;
        removeBtn.title = isUsed ? 'Variable en uso: reasigna sus componentes antes de eliminarla.' : 'Eliminar variable sin referencias';
      }
      row.dataset.binding = assigned ? (fixedVirtual?'invalid':'physical') : info.canMapPin?'pending':'virtual';
    }
    for(const node of $('board-preview').querySelectorAll('[data-pin]')){
      const pin=Number(node.dataset.pin),assigned=validPins.has(P.physicalPin(mappingBoard,pin));
      node.classList.toggle('used',assigned);
      node.title=`${assigned?'Asignado':'Sin asignar'}. ${P.pinDescription(mappingBoard,pin)}`;
      node.setAttribute('aria-label',`${pinName(mappingBoard,pin)}: ${node.title}`);
    }
  }

  // Hook search and capacity tools
  const mappingArea = document.querySelector('.mapping-area .table-scroll');
  if (mappingArea && !$('mapping-search')) {
    const tools = document.createElement('div');
    tools.className = 'mapping-tools-bar';
    tools.innerHTML = `
      <div class="tools-search-wrap">
        <label for="mapping-search">Buscar variable:</label>
        <input id="mapping-search" type="search" placeholder="Nombre, dirección o pin">
      </div>
      <div class="tools-filter-wrap">
        <label for="mapping-filter">Filtrar:</label>
        <select id="mapping-filter">
          <option value="all">Todas las variables</option>
          <option value="I">Solo Entradas (%I)</option>
          <option value="Q">Solo Salidas (%Q)</option>
          <option value="M">Solo Marcas (%M)</option>
          <option value="T">Solo Temporizadores (T)</option>
          <option value="C">Solo Contadores (C)</option>
        </select>
      </div>
    `;
    mappingArea.before(tools);
    $('mapping-search').oninput = applyFilter;
    $('mapping-filter').onchange = applyFilter;
  }

  // Capacity meter mount
  if (!$('pin-capacity') && $('board-preview')) {
    const cap = document.createElement('div');
    cap.id = 'pin-capacity';
    cap.className = 'pin-capacity-card';
    $('board-preview').after(cap);

    const btnFix = document.createElement('button');
    btnFix.id = 'clear-invalid-pins';
    btnFix.type = 'button';
    btnFix.className = 'button button-danger-subtle';
    btnFix.textContent = 'Pasar pines incompatibles a Virtual';
    btnFix.hidden = true;
    cap.after(btnFix);

    btnFix.onclick = () => {
      mappingDraft = readMapping();
      for (const [a, s] of Object.entries(mappingDraft)) {
        if (s.pin != null && (!signalInfo(a,mappingDraft).canMapPin || !P.projectPinsFor(mappingProject(),a,P.deviceId(s)).includes(s.pin))) {
          s.pin = null;
        }
      }
      renderMapping();
      $('mapping-error').textContent = 'Pines incompatibles liberados como virtuales en el borrador. Pulsa Aplicar para guardar.';
    };
  }

  // Type selector next to add variable
  if (!$('new-variable-type') && $('add-variable')) {
    const sel = document.createElement('select');
    sel.id = 'new-variable-type';
    sel.className = 'add-variable-type-select';
    sel.setAttribute('aria-label', 'Tipo de nueva variable');
    sel.innerHTML = kinds.filter(([k]) => k !== 'all').map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
    $('add-variable').before(sel);

    $('add-variable').onclick = () => {
      try {
        mappingDraft = readMapping();
        const type = sel.value;
        const count = type === 'T' ? LadderProject.MAX_TIMERS : type === 'C' ? LadderProject.MAX_COUNTERS : LadderProject.MAX_IO_BITS;
        let address;
        for (let i = 0; i < count; i++) {
          const a = type === 'T' ? P.timerAddress(i) : type === 'C' ? `C${i}` : `%${type}${Math.floor(i / 8)}.${i % 8}`;
          if (!mappingDraft[a] && (!/^[IQ]$/.test(type) || signalInfo(a,mappingDraft).canMapPin)) {
            address = a;
            break;
          }
        }
        if (!address) throw new Error(`No hay direcciones ${type} libres; límite de ${count} alcanzado.`);
        mappingDraft[address] = {
          nombre: `VAR_${address.replace('%', '')}`,
          pin: null,
          tipo: type === 'I' ? 'DI' : type === 'Q' ? 'DO' : 'MEM',
          ...(type === 'I' ? { wiring: 'pullup-low' } : {}),
          ...(/^[IQ]$/.test(type)&&mappingActiveDevice!=='main'?{device:mappingActiveDevice}:{}),
          comentario: ''
        };
        $('mapping-search').value = '';
        $('mapping-filter').value = 'all';
        renderMapping();
        const rows = [...$('mapping-body').rows];
        rows.at(-1)?.querySelector('[data-field="name"]')?.focus();
      } catch (e) {
        $('mapping-error').textContent = e.message;
      }
    };
  }

  // Safe MutationObserver for inspector panel
  const inspectorContent = $('inspector-content');
  if (inspectorContent) {
    const observer = new MutationObserver(() => {
      if (isEnhancing) return;
      const needs = inspectorContent.querySelector(
        '#element-address:not([data-variable-enhanced]), #element-reset:not([data-variable-enhanced]), #obj-address:not([data-variable-enhanced]), select[id^="obj-"][id$="Address"]:not([data-variable-enhanced])'
      );
      if (needs) {
        enhance();
      }
    });
    observer.observe(inspectorContent, { childList: true, subtree: true });
  }

  window.VariableUI = {
    enhance,
    decorateMapping,
    refreshCapacity,
    choose
  };

  enhance();
})();
