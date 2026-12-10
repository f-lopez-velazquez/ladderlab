/* TOPO LOCO cabinet and scan adapter (7.18.0). The game (topo-model.js) decides when a mole is up and what a hit is; only the learner's REAL Ladder
   writes the hammers (%Q0.0-7). This file is the host contract (the same one Palm Beat's cabinet implements) plus the dialog: home, match, result,
   «Programar», «Aprender», «Arduino», «Ajustes» and «Nombres y señales». It also installs a small multiplexer on window.PalmBeatUI so main.js, the plant
   editor and the mobile shell talk to whichever of the two games the open project belongs to, without knowing which. */
(() => {
  'use strict';
  const T = window.TopoGame, Stage = window.TopoStage, Snd = window.TopoSound, M = window.PalmBeatMedia, palmUI = window.PalmBeatUI;
  const dialog = document.createElement('dialog'); dialog.id = 'topo'; dialog.className = 'topo-cabinet'; dialog.setAttribute('aria-labelledby', 'tp-title'); document.body.append(dialog);
  const PREFS_KEY = 'codego-topo-settings-v1', PREF_FIELDS = ['keyPreset', 'keys', 'inputMode', 'theme', 'muted', 'musicVolume', 'sfxVolume', 'latencyMs', 'debounceMs', 'effects', 'motion', 'playerNames'];
  const prefs = { load() { try { const v = JSON.parse(localStorage.getItem(PREFS_KEY)); return v && typeof v === 'object' ? v : null; } catch { return null; } }, save(c) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(Object.fromEntries(PREF_FIELDS.map(k => [k, c[k]])))); } catch { /* private window: the project still keeps them */ } } };
  const keys = new Set(), pointers = new Map(), scene = new Stage.Scene();
  let cfg = T.normalizeSettings(), game = null, audio = null, levelIndex = 0, tab = 'home', frame = 0, projectRef = null, lastConnected = false, sourceConnected = null, busy = false, sessionVersion = 0;
  let renderer = null, rendererObserver = null, rendererGeneration = 0, renderFault = false, canvasNode = null, padNodes = [], statNodes = [];
  let presentation = 'plant', changingLayout = false, fullscreenOwned = false, sourceNeedsRelease = true, diagnosticAt = 0, savedResult = false, recordState = '', personalBest = 0, homeRankToken = 0;
  let validationKey = '', validationResults = null, currentWorker = null, cancelValidation = null, musicStarted = false, hapticUntil = 0, ownedFeedback = new Set(), lastStatus = '', formDraft = { button: 0, mole: 0, hammer: 0 };
  const pressPrev = Array(8).fill(false);
  const workspace = document.querySelector('#workspace-content');
  const gameHost = document.createElement('section'); gameHost.className = 'palm-game-pane topo-game-pane'; gameHost.hidden = true; gameHost.setAttribute('aria-label', 'Juego Topo Loco'); workspace.append(gameHost);
  const viewPicker = document.createElement('select'); viewPicker.id = 'topo-workspace-view'; viewPicker.hidden = true; viewPicker.setAttribute('aria-label', 'Disposición de Topo Loco');
  const layouts = [['ladder', 'Ladder'], ['plant', 'Planta'], ['split', 'Ladder + planta'], ['cabinet', 'Juego'], ['ladder-game', 'Ladder + juego'], ['plant-game', 'Planta + juego'], ['triple', 'Ladder + planta + juego']], gameLayouts = ['cabinet', 'ladder-game', 'plant-game', 'triple'];
  viewPicker.innerHTML = layouts.map(([v, label]) => `<option value="${v}">${label}</option>`).join(''); document.querySelector('.view-tabs').append(viewPicker); viewPicker.onchange = () => present(viewPicker.value);
  const ioPane = document.createElement('details'); ioPane.className = 'palm-signal-pane topo-signal-pane'; ioPane.open = true; ioPane.hidden = true; workspace.append(ioPane);
  let ioScope = 'buttons', ioKey = '', ioBits = [];
  ioPane.ontoggle = () => { workspace.style.setProperty('--palm-io-height', ioPane.open ? '180px' : '32px'); };
  const ioScopes = [['buttons', 'Pulsadores'], ['moles', 'Topos arriba'], ['hammers', 'Martillos'], ['leds', 'LED'], ['results', 'Resultados del juego'], ['all', 'Todas las señales']];
  const isTopo = () => project.recreation?.game === 'topo';
  const active = () => !!game && ['playing', 'countdown', 'paused'].includes(game.state);
  const now = () => performance.now();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const $t = s => dialog.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), level = () => cfg.levels[levelIndex];
  const setText = (el, text) => { if (el && el.textContent !== String(text)) el.textContent = String(text); };
  const holeName = i => `${i + 1} · ${T.COLOR_NAMES[i]}`;
  const mark = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><ellipse cx="20" cy="29" rx="14" ry="5"/><path d="M11 29c0-9 4-15 9-15s9 6 9 15"/><circle cx="16" cy="22" r="1.4" fill="currentColor"/><circle cx="24" cy="22" r="1.4" fill="currentColor"/><path d="M9 14h22M13 14c0-4 3-6 7-6s7 2 7 6"/></svg>';
  function status(text) { lastStatus = text; const node = $t('#tp-status'); if (node) node.textContent = text; }
  function notifyError(error) { status(error.message || String(error)); notify(error.message || String(error)); }
  function releaseInputs() { plantEditor.release(); keys.clear(); pointers.clear(); sourceNeedsRelease = true; game?.releaseControls(); pressPrev.fill(false); if (isTopo()) for (const a of T.BUTTONS) engine.forzarEntrada(a, false); }
  function clearInputs() { if (!isTopo()) return; for (const a of [...T.BUTTONS, ...T.MOLES, ...Object.values(T.STATE)]) engine.forzarEntrada(a, false); }
  const pressedNow = () => { const out = Array(8).fill(false); for (let i = 0; i < 8; i++) out[i] = keys.has(cfg.keys[i]) || [...pointers.values()].includes(i) || !!game?.buttons?.[i]; return out; };

  // ── project hookup ──────────────────────────────────────────────────────────────────────────────
  function paintIO() { for (const node of ioBits) { const on = !!(outputValue(node.dataset.ioBit) ?? engine.leerValor(node.dataset.ioBit)); if (node.dataset.value !== String(on)) { node.dataset.value = String(on); node.textContent = Number(on); node.classList.toggle('on', on); } } }
  function renderIO() {
    ioPane.hidden = !isTopo(); document.body.classList.toggle('topo-project', isTopo()); window.MobileShell?.refresh();
    if (!isTopo()) { if (!document.body.classList.contains('palm-project')) workspace.style.removeProperty('--palm-io-height'); return; }
    ownedFeedback = T.programmedOutputs(project);
    const key = JSON.stringify([ioScope, project.board, project.tablaMapeo, [...ownedFeedback], running]); if (key === ioKey) return; ioKey = key;
    const addresses = ioScope === 'all' ? Object.keys(project.tablaMapeo) : ioScope === 'leds' ? [...T.LEDS, T.VIBRATOR] : ioScope === 'results' ? T.ALL_RESULTS : T[ioScope === 'buttons' ? 'BUTTONS' : ioScope === 'moles' ? 'MOLES' : 'HAMMERS'], suggested = T.hardwareMapping();
    ioPane.innerHTML = `<summary>E/S en vivo <span>Arduino · juego · memorias</span></summary><div class="palm-io-body"><div class="palm-io-tools"><label>Mostrar <select id="topo-io-scope">${ioScopes.map(([v, t]) => `<option value="${v}" ${ioScope === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><span>Las salidas del juego se leen como contactos.</span><button id="topo-io-edit">${running ? 'Ver' : 'Editar'} nombres y pines</button></div><div class="palm-io-scroll" tabindex="0" role="region" aria-label="Señales de entrada y salida en vivo"><table><thead><tr><th>Referencia · nombre</th><th>Origen / conexión</th><th>0 / 1</th><th>Función</th></tr></thead><tbody>${addresses.filter(a => project.tablaMapeo[a]).map(a => { const symbol = project.tablaMapeo[a], info = T.signalInfo(project, a), pin = info.canMapPin ? (symbol.pin != null ? LadderProject.pinLabel(project.board, symbol.pin) : suggested[a] ? `${LadderProject.pinLabel(project.board, suggested[a].pin)} sugerido · sin asignar` : 'Sin GPIO asignado') : 'Sin GPIO'; return `<tr data-io-address="${a}"><td><code>${a}</code> ${esc(symbol.nombre)}</td><td><span>${esc(info.label)}</span><small>${esc(pin)}${[...T.LEDS, T.VIBRATOR].includes(a) ? ' · ' + (ownedFeedback.has(a) ? 'Tu Ladder' : 'Automático') : ''}</small></td><td><b class="palm-io-bit" data-io-bit="${a}">0</b></td><td>${esc(info.description)}</td></tr>`; }).join('')}</tbody></table></div></div>`;
    ioBits = [...ioPane.querySelectorAll('[data-io-bit]')]; paintIO();
    ioPane.querySelector('#topo-io-scope').onchange = e => { ioScope = e.target.value; renderIO(); };
    ioPane.querySelector('#topo-io-edit').onclick = () => { if (active() && game.state !== 'paused') pause(); openMapping(); };
  }
  function ensureConfig() {
    viewPicker.hidden = !isTopo(); renderIO();
    if (!isTopo()) { if (projectRef) { projectRef = null; end(false); game = null; if (dialog.open) dialog.close(); resetPresentation(); } return; }
    if (projectRef !== project) {
      end(false); game = null; tab = 'home'; if (dialog.open) dialog.close(); resetPresentation(); projectRef = project;
      for (const [a, s] of Object.entries(T.gameSymbols())) if (!project.tablaMapeo[a]) project.tablaMapeo[a] = { ...s, pin: null };
      const added = T.ensurePlant(project, LadderPlant.create); if (added) requestAnimationFrame(() => { if (project === projectRef) { plantEditor.reset(); plantEditor.render(); } });
      cfg = T.normalizeSettings(project.recreation.topo); if (connected) acceptHardware(); levelIndex = 0; musicStarted = false;
    }
    renderIO();
  }
  function volumes() { audio?.volumes({ music: cfg.muted ? 0 : cfg.musicVolume * 100, sfx: cfg.muted ? 0 : cfg.sfxVolume * 100 }); }
  async function unlock() { if (!audio) audio = new Snd.TopoAudio(); await audio.unlock(); volumes(); }

  // ── markup ──────────────────────────────────────────────────────────────────────────────────────
  const opt = (list, value) => list.map(([k, n]) => `<option value="${esc(k)}" ${String(value) === String(k) ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const field = (label, path, value, type = 'text', attrs = '') => `<label>${label}<input data-cfg="${path}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
  const check = (label, path, value) => `<label class="tp-check"><input data-cfg="${path}" type="checkbox" ${value ? 'checked' : ''}>${label}</label>`;
  const keyCap = i => esc(String(cfg.keys[i]).toUpperCase());
  const circuitsDone = () => { const owned = T.programmedOutputs(project); return T.HAMMERS.filter(a => owned.has(a)).length; };
  function viewSelect() { return `<select id="tp-presentation" class="tp-full-controls" aria-label="Vista en pantalla completa">${layouts.filter(([id]) => gameLayouts.includes(id)).map(([id, name]) => `<option value="${id}" ${presentation === id ? 'selected' : ''}>${name}</option>`).join('')}</select>`; }
  function hud() { const s = game?.stats; return `<div class="tp-score-strip" role="group" aria-label="Marcador"><div><small>PUNTOS</small><b data-stat="score">${s?.score || 0}</b></div><div><small>COMBO</small><b data-stat="combo">${s?.combo || 0}</b><em id="tp-mult">1×</em></div><div><small>TOPOS</small><b id="tp-goal">${goalText()}</b></div><div><small>FALLOS</small><b id="tp-misses">${missText()}</b></div></div>`; }
  const goalText = () => cfg.goalMode === 'infinite' ? String(game?.stats.hits || 0) : `${game?.stats.hits || 0}/${game?.level.goal || level().goal}`;
  const missText = () => { const l = game?.lossProgress(); return l ? `${l.used}/${l.limit}` : `0/${level().lives}`; };
  function levelCard(l, i) { return `<button type="button" class="tp-level" data-level="${i}" aria-pressed="${i === levelIndex}"><span class="tp-level-n">0${i + 1}</span><b>${esc(l.name.replace(/^\d+\s*·\s*/, ''))}</b><small>${cfg.goalMode === 'infinite' ? 'sin meta' : l.goal + ' topos'} · ${T.groupChances(l) ? 'hasta 3 juntos' : '1 por turno'}</small></button>`; }
  function home() {
    const modes = [['keyboard', 'Teclado + pantalla'], ['touch', 'Sólo pantalla'], ['usb', 'Arduino USB'], ['mixed', 'Mixto']];
    return `<section class="tp-home"><div class="tp-hero"><div class="tp-hero-copy"><span class="tp-overline">OCHO MADRIGUERAS · TU LADDER</span><h1 id="tp-title">${esc(cfg.title)}</h1><p class="tp-lead">${esc(cfg.welcome)}</p>
      <div class="tp-levels" role="group" aria-label="Nivel">${cfg.levels.map(levelCard).join('')}</div>
      <div class="tp-options"><div class="tp-segment" role="group" aria-label="Controles">${modes.map(([id, name]) => `<button type="button" data-input-mode="${id}" aria-pressed="${cfg.inputMode === id}">${name}</button>`).join('')}</div>
      <label>Teclas<select data-cfg="keyPreset" aria-label="Distribución de teclas">${opt([...Object.entries(T.KEY_PRESET_NAMES)].filter(([k]) => k !== 'custom' || cfg.keyPreset === 'custom'), cfg.keyPreset)}</select></label>
      <label>Meta<select data-cfg="goalMode">${opt([['hits', 'Golpear una meta de topos'], ['infinite', 'Infinito']], cfg.goalMode)}</select></label></div>
      <div class="tp-cta"><button id="tp-play" class="tp-primary" type="button">JUGAR</button><span class="tp-keys-note">Teclas: ${cfg.keys.map(k => `<kbd>${esc(String(k).toUpperCase())}</kbd>`).join('')} <small>(de la madriguera 1 a la 8)</small></span></div></div>
      <div class="tp-hero-art"><canvas class="tp-preview" aria-label="Vista previa del tablero de Topo Loco con ocho madrigueras" role="img"></canvas></div></div>
      <div class="tp-home-grid"><section class="tp-card"><h2>TOP 6 de esta categoría</h2><ol class="tp-top6" id="tp-home-top6"></ol></section>
      <section class="tp-card"><h2>Tu programa</h2><p>Ocho madrigueras, ocho circuitos iguales: <b>pulsador + topo arriba → martillo</b>. Llevas <b id="tp-circuits">${circuitsDone()}/8</b>.</p><div class="tp-shortcuts"><button type="button" data-nav="program">Programar</button><button type="button" data-nav="help">Aprender</button><button type="button" data-nav="connection">Arduino</button><button type="button" data-nav="signals">Nombres y señales</button></div></section></div></section>`;
  }
  function playView() { return `<section class="tp-game"><h2 id="tp-title" class="tp-sr">${esc(cfg.title)} · Partida</h2><div class="tp-canvas-wrap"><canvas id="tp-canvas" role="img" aria-label="Tablero de Topo Loco con ocho madrigueras"></canvas><div id="tp-live" class="tp-sr" role="status" aria-live="polite"></div></div>
    <div class="tp-pads" role="group" aria-label="Pulsadores de las ocho madrigueras">${Array.from({ length: 8 }, (_, i) => `<button type="button" class="tp-pad" data-pad="${i}" style="--c:${cfg.holeColors[i]}" aria-label="Madriguera ${holeName(i)}, tecla ${keyCap(i)}" aria-pressed="false"><b>${i + 1}</b><small>${keyCap(i)}</small></button>`).join('')}</div><p class="tp-live-note" id="tp-note"></p></section>`; }
  function result() {
    const st = game.stats, pass = game.state === 'complete', best = Math.max(...st.perHole, 1);
    return `<section class="tp-result"><div class="tp-result-mark">${mark}</div><span class="tp-overline">${pass ? 'NIVEL COMPLETO' : game._endReason === 'manual' ? 'PARTIDA TERMINADA' : 'FIN DEL JUEGO'}</span><h1 id="tp-title">${pass ? '¡Qué puntería!' : 'Los topos ganaron esta vez'}</h1><p class="tp-lead">${esc(game.lastError || (pass ? 'Alcanzaste la meta del nivel.' : ''))}</p>
      <div class="tp-stats"><div><small>PUNTOS</small><b>${st.score.toLocaleString('es-MX')}</b></div><div><small>TOPOS</small><b>${st.hits}</b></div><div><small>PRECISIÓN</small><b>${st.precision.toFixed(0)}%</b></div><div><small>MEJOR COMBO</small><b>${st.maxCombo}</b></div><div><small>REACCIÓN MEDIA</small><b>${st.avgReactionMs || '—'} ms</b></div><div><small>MEJOR REACCIÓN</small><b>${st.bestReactionMs || '—'} ms</b></div></div>
      <div class="tp-holebars" aria-label="Topos golpeados por madriguera">${st.perHole.map((n, i) => `<div style="--c:${cfg.holeColors[i]}"><i style="height:${Math.round(100 * n / best)}%"></i><b>${n}</b><small>${i + 1}</small></div>`).join('')}</div>
      <p id="tp-result-saved" class="tp-note" role="status">${recordState === 'saved' ? 'Resultado guardado en el ranking de este navegador.' : recordState === 'error' ? 'No se pudo guardar el resultado.' : 'Guardando resultado…'}</p>
      <div class="tp-actions-row"><button id="tp-retry" class="tp-primary" type="button">Jugar otra vez</button>${pass && levelIndex < cfg.levels.length - 1 ? '<button id="tp-next" type="button">Siguiente nivel</button>' : ''}<button type="button" data-nav="home">Inicio</button><button type="button" data-nav="program">Revisar mi Ladder</button></div></section>`;
  }
  function programView() {
    const owned = T.programmedOutputs(project), sel = (id, list, value) => `<select id="${id}">${list.map((a, i) => `<option value="${a}" ${i === value ? 'selected' : ''}>${esc(project.tablaMapeo[a]?.nombre || a)} · ${a}</option>`).join('')}</select>`;
    return `<section class="tp-section tp-program"><span class="tp-overline">UN CIRCUITO POR MADRIGUERA</span><h1 id="tp-title">Programa el martillo</h1><p>Cada madriguera necesita su circuito: el martillo sólo baja si <b>pulsas su botón</b> y <b>su topo está arriba</b>. El juego no lo hace por ti: eliges tú las tres señales de cada circuito.</p>
      <div class="tp-progress" aria-label="Circuitos programados">${T.HAMMERS.map((a, i) => `<span style="--c:${cfg.holeColors[i]}" class="${owned.has(a) ? 'done' : ''}" title="Madriguera ${i + 1}">${i + 1}</span>`).join('')}<em>${circuitsDone()}/8 circuitos</em></div>
      <div class="tp-builder"><div class="tp-rule"><label>SI el pulsador${sel('tp-rule-button', T.BUTTONS, formDraft.button)}</label><span>Y</span><label>el topo arriba${sel('tp-rule-mole', T.MOLES, formDraft.mole)}</label><span>ENTONCES</span><label>el martillo${sel('tp-rule-hammer', T.HAMMERS, formDraft.hammer)}</label></div><div class="tp-actions-row"><button id="tp-rule-add" class="tp-primary" type="button">Añadir circuito</button><button id="tp-build-circuit" type="button">Constructor paso a paso</button><button id="tp-open-ladder" type="button">Ver mi Ladder</button></div><p id="tp-rule-status" class="tp-note" role="status"></p></div>
      <div class="tp-test"><button id="tp-check-program" type="button">Comprobar mi programa</button><pre id="tp-test-results" role="status" aria-live="polite">Pulsa «Comprobar» para probar pulsaciones individuales y simultáneas con hasta tres topos arriba.</pre></div>
      <aside class="tp-hint"><b>Pista:</b> el ejercicio completo son ocho circuitos iguales. Si ya tienes uno bien, selecciona la siguiente madriguera y repite. Puedes usar LED y vibrador propios con ACIERTO, ERROR, GOLPE_n y FALLO_n.</aside></section>`;
  }
  function help() {
    const bit = a => `<b class="tp-bit" data-learn-bit="${a}">0</b>`;
    return `<section class="tp-section tp-learn"><span class="tp-overline">QUÉ HACE EL JUEGO · QUÉ HACE TU LADDER</span><h1 id="tp-title">Cada madriguera tiene su circuito</h1><div class="tp-grid3"><div><h3>1 · El juego</h3><p>Cada topo enciende su sensor <code>TOPO_n_ARRIBA</code>. En Feria y Topo Loco pueden salir dos o tres juntos. Puedes golpearlos en cualquier orden mientras estén arriba.</p></div><div><h3>2 · El jugador</h3><p>Pulsa el botón de esa madriguera con el teclado, la pantalla o un pulsador Arduino. Eso pone en 1 la entrada <code>PULSADOR_n</code>.</p></div><div><h3>3 · Tu Ladder</h3><p>Si tu circuito cierra el contacto del pulsador <b>y</b> el del topo, activa <code>MARTILLO_n</code>. El juego baja el mazo y puntúa.</p></div></div>
      <div class="tp-diagram" aria-label="Circuito: pulsador en serie con topo arriba activa el martillo"><svg viewBox="0 0 520 112" role="img" aria-label="Ladder de una madriguera"><path d="M10 45H150M210 45H320M380 45H430M490 45H510" stroke="currentColor" stroke-width="3" fill="none"/><path d="M10 15V75M510 15V75" stroke="currentColor" stroke-width="4"/><g stroke="currentColor" stroke-width="3" fill="none"><path d="M150 25V65M210 25V65"/><path d="M320 25V65M380 25V65"/><circle cx="460" cy="45" r="30"/></g><g fill="currentColor" font-size="13" font-weight="700" text-anchor="middle"><text x="180" y="18">PULSADOR_n</text><text x="350" y="18">TOPO_n_ARRIBA</text><text x="460" y="100">MARTILLO_n</text></g></svg></div>
      <h2>Pruébalo en vivo</h2><p>Con el motor en marcha, estos indicadores muestran lo que ve tu Ladder. Mantén pulsado un botón para probar su entrada (sólo en edición).</p>
      <div class="tp-live-grid" role="group" aria-label="Señales por madriguera">${Array.from({ length: 8 }, (_, i) => `<div style="--c:${cfg.holeColors[i]}"><button type="button" class="tp-learn-input" data-learn-input="${i}" aria-label="Probar PULSADOR_${i + 1}">${i + 1}</button><span>PULSADOR_${i + 1}</span>${bit(T.BUTTONS[i])}<span>TOPO_${i + 1}_ARRIBA</span>${bit(T.MOLES[i])}<span>MARTILLO_${i + 1}</span>${bit(T.HAMMERS[i])}</div>`).join('')}</div>
      <h2>Resultados que puedes leer</h2><div class="tp-table-scroll"><table class="tp-table"><thead><tr><th>Señal</th><th>Cuándo vale 1</th></tr></thead><tbody>${T.ALL_RESULTS.slice(0, 4).map((a, i) => `<tr><td><code>${a}</code> ${T.RESULT_NAMES[i]}</td><td>${esc(T.RESULT_HELP[i])}</td></tr>`).join('')}<tr><td><code>%Q4.0–7</code> GOLPE_1…8</td><td>${esc(T.RESULT_HELP[4].replace(/madriguera 1\b/, 'madriguera n'))}</td></tr><tr><td><code>%Q5.0–7</code> FALLO_1…8</td><td>${esc(T.RESULT_HELP[12].replace(/madriguera 1\b/, 'madriguera n'))}</td></tr></tbody></table></div><div class="tp-actions-row"><button type="button" class="tp-primary" data-learning-workspace>Abrir Ladder + juego</button><button type="button" data-nav="program">Ir a Programar</button></div></section>`;
  }
  function wiringSVG(proposed) {
    const pinOf = a => { const p = project.tablaMapeo[a]?.pin ?? proposed[a]?.pin; return p == null ? '—' : LadderProject.pinLabel(project.board, p); };
    const rows = Array.from({ length: 8 }, (_, i) => { const y = 34 + i * 34; return `<g transform="translate(0 ${y})"><text x="6" y="5" class="n">${i + 1}</text><path d="M26 0H70" /><rect x="70" y="-9" width="28" height="18" rx="3" class="btn"/><path d="M98 0H150"/><text x="158" y="4" class="p">${esc(pinOf(T.BUTTONS[i]))}</text><path d="M236 0H270M270 -10V10" /><text x="282" y="4" class="s">GND</text>
      <text x="360" y="4" class="p">${esc(pinOf(T.LEDS[i]))}</text><path d="M394 0H420"/><rect x="420" y="-6" width="34" height="12" rx="2" class="res"/><path d="M454 0H478"/><path d="M478 -9L498 0L478 9Z" class="led"/><path d="M498 -9V9M498 0H520"/><text x="526" y="4" class="s">GND</text></g>`; }).join('');
    const vib = 34 + 8 * 34 + 6;
    return `<svg class="tp-wiring" viewBox="0 0 580 ${vib + 40}" role="img" aria-label="Ocho pulsadores a GND, ocho LED con resistencia y el driver del vibrador"><style>.n{font:800 13px system-ui;fill:currentColor}.p{font:700 12px ui-monospace,monospace;fill:currentColor}.s{font:600 11px system-ui;fill:currentColor;opacity:.7}path{stroke:currentColor;stroke-width:2.2;fill:none}.btn{fill:#e9b44c;stroke:currentColor;stroke-width:2}.res{fill:#d9c9a5;stroke:currentColor;stroke-width:1.6}.led{fill:#ff6b6b;stroke:currentColor;stroke-width:2}.drv{fill:#3a4a7a;stroke:currentColor;stroke-width:1.6}.mtr{fill:#9bd4f5;stroke:currentColor;stroke-width:2}.h{font:800 11px system-ui;fill:currentColor;letter-spacing:.05em}</style><text x="70" y="14" class="h">PULSADORES → GND</text><text x="360" y="14" class="h">LED + 330 Ω → GND</text>${rows}<g transform="translate(0 ${vib})"><text x="6" y="4" class="h">VIBRADOR</text><text x="360" y="4" class="p">${esc(pinOf(T.VIBRATOR))}</text><path d="M394 0H420"/><rect x="420" y="-11" width="64" height="22" rx="4" class="drv"/><text x="452" y="4" class="s" text-anchor="middle" style="opacity:1;fill:#fff">DRIVER</text><path d="M484 0H506"/><circle cx="522" cy="0" r="15" class="mtr"/><text x="522" y="5" class="n" text-anchor="middle" style="fill:#102236">M</text></g></svg>`;
  }
  function connection() {
    const proposed = T.proposeHardwareMapping({ ...project }, LadderProject).table, name = LadderProject.pinLabel, pin = a => { const p = project.tablaMapeo[a]?.pin ?? proposed[a]?.pin; return p == null ? 'sin pin' : name(project.board, p); };
    const owned = T.programmedOutputs(project), assigned = T.BUTTONS.filter(a => project.tablaMapeo[a]?.pin != null).length;
    return `<section class="tp-section tp-connect"><span class="tp-overline">ARDUINO · ${esc((BOARDS[project.board]?.name || project.board).toUpperCase())}</span><h1 id="tp-title">Ocho pulsadores y ocho LED</h1><p>Con un Arduino conectado por USB, tus pulsadores físicos juegan igual que el teclado y los LED siguen al topo. Los sensores de topo, los martillos y los resultados son virtuales: no ocupan pin.</p>
      <div class="tp-connect-grid"><div>${wiringSVG(proposed)}</div><div><table class="tp-table"><thead><tr><th>Elemento</th><th>Señal</th><th>Pin</th></tr></thead><tbody>${Array.from({ length: 8 }, (_, i) => `<tr style="--c:${cfg.holeColors[i]}"><td>Madriguera ${i + 1}</td><td><code>${T.BUTTONS[i]}</code> PULSADOR_${i + 1}</td><td><b>${esc(pin(T.BUTTONS[i]))}</b></td></tr>`).join('')}${Array.from({ length: 8 }, (_, i) => `<tr><td>LED ${i + 1}</td><td><code>${T.LEDS[i]}</code> ${ownedFeedback.has(T.LEDS[i]) || owned.has(T.LEDS[i]) ? '· tu Ladder' : '· sigue al topo'}</td><td><b>${esc(pin(T.LEDS[i]))}</b></td></tr>`).join('')}<tr><td>Vibrador</td><td><code>${T.VIBRATOR}</code> VIBRADOR</td><td><b>${esc(pin(T.VIBRATOR))}</b></td></tr></tbody></table></div></div>
      <div class="tp-actions-row"><button id="tp-map-uno" type="button" class="tp-primary">Proponer pines para esta placa</button><button id="tp-open-wiring" type="button">Editar pines y placas</button><button id="tp-open-hardware" type="button">Conectar USB</button></div>
      <p class="tp-note" id="tp-wiring-status">${assigned}/8 pulsadores con pin · ${connected ? 'USB conectado' : 'sin USB: el teclado y la pantalla funcionan igual'}.</p>
      <aside class="tp-hint"><b>Seguridad:</b> cada LED lleva su resistencia de unos 330 Ω. El vibrador (motor ERM) nunca va directo al pin: usa un transistor o driver, alimentación adecuada, GND común y diodo. A0–A5 funcionan como pines digitales en el Uno.</aside></section>`;
  }
  function settings() {
    const lv = cfg.levels.map((l, i) => `<tr><td><input data-cfg="levels.${i}.name" value="${esc(l.name)}" maxlength="60" aria-label="Nombre del nivel ${i + 1}"></td>${[['goal', 1, 999, 1], ['lives', 1, 999, 1], ['upStart', 300, 6000, 50], ['upMin', 250, 6000, 50], ['gapMin', 150, 6000, 50], ['gapMax', 150, 8000, 50]].map(([k, a, b, s]) => `<td><input data-cfg="levels.${i}.${k}" type="number" min="${a}" max="${b}" step="${s}" value="${l[k]}" aria-label="${k} del nivel ${i + 1}"></td>`).join('')}<td><input data-cfg="levels.${i}.speedup" type="number" min="0.8" max="1" step="0.01" value="${l.speedup}" aria-label="Aceleración del nivel ${i + 1}"></td></tr>`).join('');
    return `<section class="tp-section tp-settings"><span class="tp-overline">TU TABLERO, TUS REGLAS</span><h1 id="tp-title">Ajustes</h1>
      <div class="tp-form-grid">${field('Título', 'title', cfg.title, 'text', 'maxlength="60"')}${field('Subtítulo', 'subtitle', cfg.subtitle, 'text', 'maxlength="100"')}${field('Jugador', 'playerNames.0', cfg.playerNames[0], 'text', 'maxlength="60"')}<label>Escenario<select data-cfg="theme">${opt([['day', 'Feria de día'], ['night', 'Feria de noche']], cfg.theme)}</select></label><label>Distribución de teclas<select data-cfg="keyPreset">${opt(Object.entries(T.KEY_PRESET_NAMES).filter(([k]) => k !== 'custom' || cfg.keyPreset === 'custom'), cfg.keyPreset)}</select></label><label>Controles<select data-cfg="inputMode">${opt([['keyboard', 'Teclado + pantalla'], ['touch', 'Sólo pantalla'], ['usb', 'Arduino USB'], ['mixed', 'Mixto']], cfg.inputMode)}</select></label></div>
      <details><summary>Teclas personalizadas</summary><p>Una tecla distinta (A–Z, 0–9 o Ñ) por madriguera.</p><div class="tp-keys-grid">${cfg.keys.map((k, i) => `<label style="--c:${cfg.holeColors[i]}">${i + 1}<input data-cfg="keys.${i}" maxlength="1" value="${esc(k)}" aria-label="Tecla de la madriguera ${i + 1}"></label>`).join('')}</div></details>
      <details open><summary>Niveles</summary><div class="tp-table-scroll"><table class="tp-table tp-levels-table"><thead><tr><th>Nombre</th><th>Meta</th><th>Fallos</th><th>Sube (ms)</th><th>Mínimo (ms)</th><th>Pausa mín.</th><th>Pausa máx.</th><th>Aceleración</th></tr></thead><tbody>${lv}</tbody></table></div><p class="tp-note">«Sube» es el tiempo que el topo está arriba al empezar; cada topo golpeado lo acorta (aceleración) hasta el mínimo. La pausa entre topos es al azar entre mínima y máxima. Meta infinita: los fallos cuentan seguidos.</p></details>
      <details><summary>Puntos, sonido y precisión</summary><div class="tp-form-grid">${field('Puntos por topo', 'scoring.hit', cfg.scoring.hit, 'number', 'min="1" max="10000"')}${field('Puntos PERFECTO', 'scoring.perfect', cfg.scoring.perfect, 'number', 'min="1" max="10000"')}${field('Bono por rapidez', 'scoring.speed', cfg.scoring.speed, 'number', 'min="0" max="10000"')}${field('Topos por escalón de combo', 'scoring.comboStep', cfg.scoring.comboStep, 'number', 'min="1" max="100"')}${field('Volumen de la música', 'musicVolume', cfg.musicVolume, 'range', 'min="0" max="1" step=".01"')}${field('Volumen de efectos', 'sfxVolume', cfg.sfxVolume, 'range', 'min="0" max="1" step=".01"')}${field('Compensación de latencia (ms)', 'latencyMs', cfg.latencyMs, 'number', 'min="-250" max="250"')}${field('Antirrebote del pulsador (ms)', 'debounceMs', cfg.debounceMs, 'number', 'min="0" max="80"')}${check('Silenciar todo', 'muted', cfg.muted)}${check('Efectos visuales (polvo, estrellas, confeti)', 'effects', cfg.effects)}${check('Animaciones y sacudida', 'motion', cfg.motion)}</div></details>
      <div class="tp-actions-row"><button id="tp-save" class="tp-primary" type="button">Guardar configuración</button><button id="tp-config-export" type="button">Exportar ajustes</button><label class="tp-file">Importar ajustes<input id="tp-config-import" type="file" accept="application/json"></label><button id="tp-export-csv" type="button">Resultados .csv</button><button id="tp-download-starter" type="button">Descargar proyecto inicial</button></div></section>`;
  }
  function signalsView() {
    const rows = Object.entries(project.tablaMapeo).filter(([a]) => /^%[IQ]/.test(a));
    return `<section class="tp-section tp-signals"><span class="tp-overline">NOMBRES COMPARTIDOS · LADDER Y PLANTA</span><h1 id="tp-title">Nombres y señales</h1><p>Cambia los nombres que verás al programar. Las direcciones del juego no cambian.</p><form id="tp-signal-names"><fieldset ${running ? 'disabled' : ''}><div class="tp-table-scroll"><table class="tp-table"><thead><tr><th>Dirección</th><th>Nombre</th><th>Origen</th><th>0/1</th></tr></thead><tbody>${rows.map(([a, s]) => { const info = T.signalInfo(project, a); return `<tr><td><code>${a}</code></td><td><input data-signal-name="${a}" value="${esc(s.nombre)}" maxlength="80" required aria-label="Nombre de ${a}"></td><td><span>${esc(info.label)}</span><small>${esc(s.pin != null ? LadderProject.pinLabel(project.board, s.pin) : info.physical ? 'Pin pendiente' : 'Virtual')}</small></td><td><b class="tp-bit" data-learn-bit="${a}">0</b></td></tr>`; }).join('')}</tbody></table></div><button class="tp-primary" type="submit">Guardar nombres</button></fieldset></form></section>`;
  }
  function applyAppearance() { dialog.dataset.theme = cfg.theme; dialog.classList.toggle('tp-no-motion', !cfg.motion); volumes(); }
  function render() {
    if (renderFault) { renderFault = false; }
    if (!dialog.open) return; if (tab === 'play' && !game) tab = 'home';
    const inGame = tab === 'play' && game && !['complete', 'gameover', 'idle'].includes(game.state);
    const body = tab === 'home' ? home() : tab === 'play' ? (['complete', 'gameover'].includes(game.state) ? result() : playView()) : tab === 'program' ? programView() : tab === 'help' ? help() : tab === 'connection' ? connection() : tab === 'settings' ? settings() : signalsView();
    const scroll = $t('.tp-content')?.scrollTop || 0, keepTab = dialog.dataset.tab === tab;
    dialog.innerHTML = `<div class="tp-bg" aria-hidden="true"></div><header class="tp-top ${inGame ? 'tp-match-top' : ''}"><button class="tp-brand" data-nav="home" aria-label="Inicio de Topo Loco">${mark}<span>TOPO LOCO<small>CODEGO INDUSTRIAL</small></span></button>${inGame ? hud() : ''}<div class="tp-header-actions">${tab === 'home' ? `<button id="tp-settings" type="button" data-nav="settings" aria-label="Ajustes de Topo Loco" title="Ajustes">${ico('sliders')}<span>Ajustes</span></button>` : ''}${inGame ? `<button class="tp-icon-button" id="tp-pause" aria-label="${game.state === 'paused' ? 'Reanudar' : 'Pausar'}" title="Pausar o continuar (Esc)">${game.state === 'paused' ? ico('play') : '<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4v12M13 4v12" stroke="currentColor" stroke-width="3"/></svg>'}</button><button class="tp-icon-button" id="tp-retry-top" aria-label="Reiniciar partida" title="Reiniciar partida">${ico('rotate-ccw')}</button>` : ''}${viewSelect()}<button class="tp-icon-button" id="tp-fullscreen" aria-label="Pantalla completa" title="Pantalla completa">${ico('expand')}</button><button class="tp-icon-button" id="tp-close" aria-label="Cerrar Topo Loco" title="Volver al editor">${ico('x')}</button></div></header>${!['home', 'play'].includes(tab) ? `<nav class="tp-tabs"><button data-nav="home">${ico('arrow-left')} Inicio</button>${[['program', 'Programar'], ['help', 'Aprender'], ['connection', 'Arduino'], ['settings', 'Ajustes'], ['signals', 'Nombres y señales']].map(([id, name]) => `<button data-nav="${id}" aria-current="${tab === id}">${name}</button>`).join('')}</nav>` : ''}<div class="tp-content">${body}</div><footer class="tp-footer"><span id="tp-status" role="status">${esc(lastStatus || (connected ? 'Pulsadores USB conectados' : 'Todo listo para practicar sin Arduino'))}</span></footer>`;
    document.body.classList.toggle('topo-match-active', active() && game.state !== 'paused' && dialog.open); renderIO(); window.MobileShell?.refresh();
    dialog.dataset.presentation = presentation; dialog.dataset.tab = tab; dialog.classList.toggle('tp-is-playing', !!inGame); dialog.classList.toggle('tp-touch-mode', cfg.inputMode === 'touch');
    const content = $t('.tp-content'); if (keepTab && tab !== 'home' && tab !== 'play') content.scrollTop = scroll; if (tab === 'home') { content.tabIndex = 0; content.setAttribute('role', 'region'); content.setAttribute('aria-label', 'Inicio de Topo Loco y configuración de partida'); }
    bind(); applyAppearance(); if (tab === 'home') { void paintHomeRank(); const play = $t('#tp-play'); if (play) play.disabled = false; } paintLive(); bindRenderer(); if (!frame) frame = requestAnimationFrame(draw);
  }

  // ── canvas ──────────────────────────────────────────────────────────────────────────────────────
  function bindRenderer() {
    rendererObserver?.disconnect(); renderer = null; canvasNode = $t('#tp-canvas') || $t('.tp-preview'); padNodes = [...dialog.querySelectorAll('[data-pad]')]; statNodes = [...dialog.querySelectorAll('[data-stat]')];
    if (!canvasNode) return; const node = canvasNode, context = node.getContext('2d', { alpha: false }); const generation = ++rendererGeneration;
    if (!context) { graphicsFailed(new Error('El navegador no pudo crear el lienzo del juego.')); return; }
    const current = () => generation === rendererGeneration && node.isConnected && node === canvasNode;
    const resize = () => { if (!current()) return; const r = node.getBoundingClientRect(); if (!r.width || !r.height) return; const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(5e6 / (r.width * r.height)))); const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (node.width !== w) node.width = w; if (node.height !== h) node.height = h; renderer = { context, width: r.width, height: r.height, dpr }; };
    node.addEventListener('contextlost', event => { if (!current()) return; event.preventDefault(); graphicsFailed(new Error('El navegador interrumpió el lienzo del juego.')); }); node.addEventListener('contextrestored', () => { if (current() && !renderFault) resize(); });
    resize(); rendererObserver = new ResizeObserver(resize); rendererObserver.observe(node);
    if (node.id === 'tp-canvas') bindPointer(node);
  }
  function bindPointer(node) {
    const holeOf = e => { const r = node.getBoundingClientRect(); return scene.holeAt(e.clientX - r.left, e.clientY - r.top); };
    node.onpointerdown = e => { if (!['keyboard', 'touch', 'mixed'].includes(cfg.inputMode)) return; const hole = holeOf(e); if (hole < 0) return; e.preventDefault(); pointers.set(e.pointerId, hole); try { node.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } paintPads(); };
    const up = e => { pointers.delete(e.pointerId); paintPads(); }; node.onpointerup = up; node.onpointercancel = up; node.onlostpointercapture = up;
  }
  function graphicsFailed(error) {
    if (renderFault) return; renderFault = true; if (active() && game.state !== 'paused') { game.pause(now()); releaseInputs(); clearInputs(); audio?.pauseMusic(); }
    const host = $t('.tp-canvas-wrap') || $t('.tp-content'); if (!host) return;
    const panel = document.createElement('div'); panel.className = 'tp-render-recovery'; panel.setAttribute('role', 'alert'); panel.innerHTML = '<strong>Vamos a recuperar la imagen.</strong><p>La partida está en pausa. Se conservan tu puntuación y tu programa.</p><button type="button" class="tp-primary">Recuperar gráficos</button>';
    panel.querySelector('button').onclick = () => { renderFault = false; window.LadderDiagnostics?.clearRuntime('topo-render'); render(); }; host.append(panel); status('Gráficos interrumpidos. Recupera la imagen para continuar sin recargar.');
    window.LadderDiagnostics?.reportRuntime('topo-render', error.message, 'Usa Recuperar gráficos en la cabina. Se conserva la partida.', 'warning');
  }
  function draw() {
    frame = 0; if (!dialog.open) return;
    try {
      const wall = now();
      if (renderer && !renderFault) {
        const { context, width, height, dpr } = renderer;
        if (game && canvasNode?.id === 'tp-canvas') {
          const t = game.time(wall) - (game.config.latencyMs || 0), lv = audio?.levels?.();
          scene.draw(context, width, height, { now: wall, t, game, cfg, pressed: pressedNow(), reduced: reduced.matches, bass: lv?.bass || 0, paused: game.state === 'paused', dpr });
        } else if (canvasNode?.classList.contains('tp-preview')) Stage.drawPreview(context, width, height, wall, !reduced.matches && cfg.motion, reduced.matches, { theme: cfg.theme, title: cfg.title, keys: cfg.keys, holeColors: cfg.holeColors }, dpr);
        else if (canvasNode?.id === 'tp-canvas') scene.draw(context, width, height, { now: wall, t: 0, game: { state: 'idle', moles: [], history: [] }, cfg, pressed: pressedNow(), reduced: reduced.matches, dpr });
      }
    } catch (error) { graphicsFailed(error); return; }
    frame = requestAnimationFrame(draw);
  }

  // ── live paint (HUD, pads, bits) ────────────────────────────────────────────────────────────────
  function paintPads() { if (!padNodes.length) return; const on = pressedNow(); for (const el of padNodes) { const i = Number(el.dataset.pad); if (el.classList.contains('pressed') !== on[i]) { el.classList.toggle('pressed', on[i]); el.setAttribute('aria-pressed', String(on[i])); } } }
  function paintLive() {
    if (!dialog.open) return; paintPads(); const s = game?.stats;
    if (s) {
      for (const el of statNodes) { const next = String(s[el.dataset.stat]); if (el.textContent !== next) { el.textContent = next; if (cfg.motion && !reduced.matches) el.animate([{ opacity: 0.55, transform: 'translateY(2px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 140 }); } }
      setText($t('#tp-goal'), goalText()); setText($t('#tp-misses'), missText()); const mult = Math.min(4, 1 + Math.floor((Math.max(1, s.combo) - 1) / cfg.scoring.comboStep) * 0.5), m = $t('#tp-mult'); if (m) { setText(m, `${Number(mult.toFixed(2))}×`); m.classList.toggle('is-fever', mult >= 2); }
      const l = game.lossProgress(), misses = $t('#tp-misses'); misses?.classList.toggle('is-danger', l.used > 0 && l.percent <= 30);
      const n = $t('#tp-note'); if (n) setText(n, game.state === 'playing' ? (s.score > personalBest ? 'NUEVO RÉCORD PERSONAL' : `Tu récord: ${personalBest} · faltan ${Math.max(0, personalBest - s.score + 1)}`) : '');
    }
    for (const el of dialog.querySelectorAll('[data-learn-bit]')) { const a = el.dataset.learnBit, v = !!(outputValue(a) ?? engine.leerValor(a)); if (el.dataset.lastBit !== String(v)) { setText(el, Number(v)); el.classList.toggle('on', v); el.dataset.lastBit = String(v); } }
    const c = $t('#tp-circuits'); if (c) setText(c, `${circuitsDone()}/8`); paintIO();
  }
  async function paintHomeRank() {
    const token = ++homeRankToken, target = $t('#tp-home-top6'); if (!target) return; const hash = await categoryHash(cfg, level()); if (token !== homeRankToken || !target.isConnected) return;
    const rows = M.rankRecords(M.loadRecords().filter(r => r.category === hash));
    target.innerHTML = Array.from({ length: 6 }, (_, i) => { const r = rows[i]; return `<li ${r ? '' : 'class="is-empty"'}><span class="tp-rank-index">${String(i + 1).padStart(2, '0')}</span><span class="tp-rank-player">${r ? esc(r.names.join(' + ')) : 'Tu lugar está aquí'}${r ? `<small>${r.precision.toFixed(0)}% precisión · combo ${r.maxCombo}</small>` : ''}</span><b>${r ? r.score.toLocaleString('es-MX') : '—'}</b></li>`; }).join('');
  }

  // ── bindings ────────────────────────────────────────────────────────────────────────────────────
  function setPath(path, value) { const parts = path.split('.'); let obj = cfg; parts.slice(0, -1).forEach(k => obj = obj[/^\d+$/.test(k) ? Number(k) : k]); obj[/^\d+$/.test(parts.at(-1)) ? Number(parts.at(-1)) : parts.at(-1)] = value; }
  function changeConfig(event) {
    const el = event.target, path = el.dataset.cfg; if (!path || !el.checkValidity()) return; if (active()) return;
    const value = el.type === 'checkbox' ? el.checked : ['number', 'range'].includes(el.type) ? Number(el.value) : el.value;
    if (path.startsWith('keys.')) { const i = Number(path.split('.')[1]), v = String(value).toLowerCase(); if (!/^[a-z0-9ñ]$/.test(v) || cfg.keys.some((k, j) => j !== i && k === v)) { status('Usa una tecla distinta (A–Z, 0–9 o Ñ) por madriguera.'); return; } cfg.keys[i] = v; cfg.keyPreset = 'custom'; applyAppearance(); return; }
    setPath(path, value);
    if (path === 'keyPreset' && T.KEY_PRESETS[value]) cfg.keys = [...T.KEY_PRESETS[value]];
    if (/^levels\.\d+\.(upStart|upMin|gapMin|gapMax|goal|lives)$/.test(path)) cfg = T.normalizeSettings({ ...cfg }), void paintHomeRank();
    applyAppearance(); if (['keyPreset', 'inputMode', 'theme', 'goalMode'].includes(path)) { releaseInputs(); render(); }
  }
  async function saveConfig() {
    if (running) throw new Error('Detén la simulación antes de guardar los ajustes del juego.');
    const next = T.normalizeSettings(cfg), draft = structuredClone(project); draft.recreation.topo = next; T.ensurePlant(draft, LadderPlant.create); LadderProject.validateSymbolNames(draft.tablaMapeo);
    const previousTitle = project.recreation.topo?.title;
    const applied = mutate(() => { project.recreation.topo = structuredClone(next); project.tablaMapeo = draft.tablaMapeo; project.plant = draft.plant; project.workspace = draft.workspace; if (next.title !== previousTitle) project.nombre = `${next.title} · 8 madrigueras`; }, 'Topo Loco: configuración guardada.');
    if (applied === false) throw new Error('No se aplicó la configuración. Revisa el mensaje del editor.'); cfg = T.normalizeSettings(next); prefs.save(cfg); status('Configuración guardada en este navegador y en el proyecto. Guarda el .ladder para transportarla.');
  }
  function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  async function openHardware(wiring = false) { if (active()) pause(); if (wiring && running) { CodeGO.stopSimulation(); status('Motor detenido para editar el cableado. Reinicia la partida después de configurar los pines.'); } document.querySelector(wiring ? '#show-board' : '#connect-board')?.click(); }
  function addCircuit() {
    if (running) CodeGO.stopSimulation();
    const button = $t('#tp-rule-button').value, mole = $t('#tp-rule-mole').value, hammer = $t('#tp-rule-hammer').value, out = $t('#tp-rule-status');
    try {
      const rung = LadderBuilder.compile({ conditions: [{ address: button }, { address: mole }], type: 'bobina', output: hammer });
      mutate(() => { project.rungs = [LadderGeometry.continuous([...project.rungs, rung])]; project.recreation.topo = structuredClone(cfg); }, 'Circuito añadido: pulsador + topo arriba → martillo.');
      const next = Math.min(7, T.HAMMERS.indexOf(hammer) + 1); formDraft = { button: next, mole: next, hammer: next }; out.textContent = 'Circuito añadido. Se seleccionó la siguiente madriguera: confirma sus tres señales y repite.'; render(); $t('#tp-rule-status').textContent = 'Circuito añadido. Se seleccionó la siguiente madriguera: confirma sus tres señales y repite.';
    } catch (error) { out.textContent = error.message; }
  }
  function bind() {
    dialog.querySelectorAll('[data-nav]').forEach(el => el.onclick = () => navigate(el.dataset.nav));
    dialog.querySelectorAll('[data-cfg]').forEach(el => { el.oninput = changeConfig; });
    $t('#tp-close').onclick = closeGame; $t('#tp-fullscreen').onclick = toggleFullscreen; const view = $t('#tp-presentation'); if (view) view.onchange = e => present(e.target.value);
    const on = (id, fn) => { const node = $t('#' + id); if (node) node.onclick = fn; };
    on('tp-play', start); on('tp-retry', start); on('tp-retry-top', start); on('tp-next', () => { levelIndex++; void start(); }); on('tp-pause', () => game?.state === 'paused' ? resume() : pause());
    dialog.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { if (active()) return; levelIndex = Number(b.dataset.level); render(); });
    dialog.querySelectorAll('[data-input-mode]').forEach(b => b.onclick = () => { if (active()) { game.stop(); releaseInputs(); clearInputs(); CodeGO.stopSimulation(); audio?.stopMusic(); } cfg.inputMode = b.dataset.inputMode; prefs.save(cfg); render(); });
    dialog.querySelectorAll('[data-learning-workspace]').forEach(b => b.onclick = () => { tab = game?.state === 'paused' ? 'play' : 'home'; present('ladder-game'); });
    on('tp-rule-add', addCircuit); on('tp-open-ladder', () => { tab = 'home'; present('ladder-game'); plantEditor.library('ladder'); });
    on('tp-build-circuit', () => window.LadderBuilder?.open({ addresses: [...T.BUTTONS, ...T.MOLES, ...T.HAMMERS, ...T.LEDS, T.VIBRATOR, ...T.RESULTS.slice(0, 4)] }));
    on('tp-check-program', () => { const out = $t('#tp-test-results'); out.textContent = 'Comprobando tu programa…'; void checkProgramAsync().then(r => { if (out.isConnected) out.textContent = r.map(x => `${x.passed ? 'APROBADO' : 'REVISAR'} · ${x.name}: ${x.detail}`).join('\n'); const bad = r.filter(x => !x.passed); status(bad.length ? `Revisa tu Ladder: ${bad[0].name}. ${bad.length} de ${r.length} comprobaciones pendientes.` : `Tu programa pasó las ${r.length} comprobaciones: ya puedes jugar.`); }).catch(notifyError); });
    for (const id of ['tp-rule-button', 'tp-rule-mole', 'tp-rule-hammer']) { const node = $t('#' + id); if (node) node.onchange = () => { const key = id.replace('tp-rule-', ''); formDraft[key] = node.selectedIndex; }; }
    on('tp-save', () => void saveConfig().catch(notifyError)); on('tp-config-export', () => download('TopoLoco-config.json', JSON.stringify({ version: 1, topo: T.normalizeSettings(cfg) }, null, 2), 'application/json'));
    const imp = $t('#tp-config-import'); if (imp) imp.onchange = async () => { try { const f = imp.files[0]; if (!f) return; if (f.size > 200000) throw new Error('Configuración demasiado grande.'); const data = JSON.parse(await f.text()); if (data.version !== 1 || !data.topo) throw new Error('Archivo de configuración Topo Loco inválido.'); cfg = T.normalizeSettings(data.topo); levelIndex = 0; render(); status('Configuración importada. Guarda para aplicarla al proyecto.'); } catch (error) { notifyError(error); } };
    on('tp-export-csv', () => download('TopoLoco-resultados.csv', M.exportRecords('csv'), 'text/csv;charset=utf-8')); on('tp-download-starter', () => { const p = LadderArcade.make('topo'); p.recreation.topo = structuredClone(cfg); download('TopoLoco-inicio.ladder', JSON.stringify(p, null, 2), 'application/json'); });
    on('tp-map-uno', async () => { if (running) CodeGO.stopSimulation(); await saveConfig().catch(() => {}); const proposal = T.proposeHardwareMapping(project, LadderProject); openMapping(); mappingDraft = proposal.table; renderMapping(); if (proposal.unassigned.length) $('mapping-error').textContent = 'No hay pines libres para: ' + proposal.unassigned.join(', ') + '. Puedes añadir otra placa USB desde E/S. Tus asignaciones se conservan.'; notify('Propuesta preparada sin cambiar los pines ocupados. Revisa y pulsa Aplicar, o cancela.'); });
    on('tp-open-wiring', () => openHardware(true)); on('tp-open-hardware', () => openHardware(false));
    const names = $t('#tp-signal-names'); if (names) names.onsubmit = e => { e.preventDefault(); if (running) return; try { const draft = structuredClone(project); for (const input of names.querySelectorAll('[data-signal-name]')) { const a = input.dataset.signalName, old = draft.tablaMapeo[a]?.nombre; LadderProject.renameSymbol(draft, a, input.value.trim()); for (const o of draft.plant) if (o.address === a && o.label === old) o.label = input.value.trim(); } LadderProject.validateSymbolNames(draft.tablaMapeo); mutate(() => { project.tablaMapeo = draft.tablaMapeo; project.rungs = draft.rungs; project.plant = draft.plant; }, 'Nombres actualizados en Ladder y planta.'); render(); } catch (error) { notifyError(error); } };
    for (const b of dialog.querySelectorAll('[data-learn-input]')) {
      const address = T.BUTTONS[Number(b.dataset.learnInput)], rel = () => plantEditor.controlAddress(address, false);
      b.onpointerdown = e => { if (running) return status('Pausa y vuelve a Editar para probar una entrada manual.'); e.preventDefault(); plantEditor.controlAddress(address, true); b.setPointerCapture(e.pointerId); paintLive(); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { rel(); paintLive(); };
      b.onkeydown = e => { if (!running && [' ', 'Enter'].includes(e.key)) { e.preventDefault(); plantEditor.controlAddress(address, true); paintLive(); } }; b.onkeyup = () => { rel(); paintLive(); };
    }
    dialog.querySelectorAll('[data-pad]').forEach(node => {
      const i = Number(node.dataset.pad), pid = e => 'pad' + e.pointerId, up = e => { pointers.delete(pid(e)); paintPads(); };
      node.onpointerdown = e => { if (!['keyboard', 'touch', 'mixed'].includes(cfg.inputMode)) return; e.preventDefault(); pointers.set(pid(e), i); try { node.setPointerCapture(e.pointerId); } catch { /* ignore */ } paintPads(); }; node.onpointerup = up; node.onpointercancel = up; node.onlostpointercapture = up;
      node.onkeydown = e => { if ([' ', 'Enter'].includes(e.key) && !e.repeat) { e.preventDefault(); pointers.set('k' + i, i); paintPads(); } }; node.onkeyup = e => { if ([' ', 'Enter'].includes(e.key)) { pointers.delete('k' + i); paintPads(); } }; node.onblur = () => { pointers.delete('k' + i); paintPads(); };
    });
  }

  // ── program check (Worker with a main-thread fallback) ──────────────────────────────────────────
  async function checkProgramAsync() {
    const candidate = { rungs: structuredClone(project.rungs), tablaMapeo: structuredClone(project.tablaMapeo), recreation: { game: 'topo', topo: structuredClone(cfg) } }, key = JSON.stringify([T.VERSION, candidate.rungs, candidate.tablaMapeo]);
    if (validationKey === key && validationResults) return validationResults;
    let results;
    if (typeof Worker !== 'undefined') results = await new Promise((resolve, reject) => { const worker = currentWorker = new Worker(new URL('topo-checker.js?v=7.22.0', document.baseURI)); const finish = () => { clearTimeout(timer); worker.terminate(); if (currentWorker === worker) { currentWorker = null; cancelValidation = null; } }; const timer = setTimeout(() => { finish(); reject(new Error('La comprobación tardó demasiado. Revisa tu programa y vuelve a intentar.')); }, 30000); cancelValidation = () => { finish(); reject(new Error('Comprobación cancelada.')); }; worker.onmessage = e => { finish(); e.data.ok ? resolve(e.data.results) : reject(new Error(e.data.error)); }; worker.onerror = () => { finish(); reject(new Error('No se pudo iniciar la comprobación. Recarga la aplicación actualizada.')); }; worker.postMessage(candidate); });
    else { await new Promise(resolve => setTimeout(resolve, 0)); results = T.evaluateProgram(candidate, LadderEngine); }
    validationKey = key; validationResults = results; return results;
  }
  async function categoryHash(config, lv) {
    const source = JSON.stringify({ protocol: T.VERSION, game: 'topo', goalMode: config.goalMode, level: lv, scoring: config.scoring, debounceMs: config.debounceMs, latencyMs: config.latencyMs, inputMode: config.inputMode, ...(T.groupChances(lv) ? { groups: T.groupChances(lv) } : {}) });
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source)))).map(n => n.toString(16).padStart(2, '0')).join('');
  }

  // ── session lifecycle ───────────────────────────────────────────────────────────────────────────
  function navigate(next) {
    if (['home', 'settings', 'program'].includes(next) && game) { game.stop(); releaseInputs(); clearInputs(); CodeGO.stopSimulation(); audio?.stopMusic(); game = null; }
    else if (active() && next !== 'play') pause();
    tab = next; audio?.select?.(); render();
  }
  async function start() {
    if (busy) return; busy = true; const runId = ++sessionVersion;
    const launchButtons = [...dialog.querySelectorAll('#tp-play, #tp-retry, #tp-retry-top, #tp-next')];
    launchButtons.forEach(button => { button.disabled = true; });
    try {
      const targetProject = project; cfg = T.normalizeSettings(cfg); levelIndex = Math.min(levelIndex, cfg.levels.length - 1);
      if (cfg.inputMode === 'usb' && !connected) throw new Error('Conecta y verifica Arduino desde USB antes de usar los pulsadores físicos. Puedes practicar con Teclado + pantalla.');
      if (cfg.inputMode === 'usb' && T.BUTTONS.some(a => project.tablaMapeo[a]?.pin == null)) throw new Error('Asigna un pin a cada uno de los ocho pulsadores en «Arduino». Los LED y el vibrador son opcionales.');
      const invalidGPIO = Object.entries(project.tablaMapeo).filter(([a, s]) => s.pin != null && !T.signalInfo(project, a).canMapPin);
      if (invalidGPIO.length) throw new Error('Estas señales son virtuales y deben quedar sin pin: ' + invalidGPIO.map(([a]) => a).join(', ') + '. Úsalas como contactos para tus salidas %Q con GPIO.');
      const restarting = !!game;
      audio?.stopMusic();
      void unlock().catch(() => {}); // A suspended audio context must never block the next match.
      if (active()) game.stop();
      releaseInputs(); clearInputs(); hapticUntil = 0;
      CodeGO.stopSimulation();
      if (!restarting || JSON.stringify(targetProject.recreation.topo) !== JSON.stringify(cfg)) await saveConfig();
      status(restarting ? 'Preparando una partida nueva…' : 'Comprobando tu programa con las ocho madrigueras…');
      const checks = await checkProgramAsync(); if (runId !== sessionVersion || !dialog.open || project !== targetProject) return;
      const failures = checks.filter(r => !r.passed);
      if (failures.length) { game = null; tab = 'program'; render(); const out = $t('#tp-test-results'); if (out) out.textContent = checks.map(r => `${r.passed ? 'APROBADO' : 'REVISAR'} · ${r.name}: ${r.detail}`).join('\n'); status(`Revisa tu Ladder antes de jugar: ${failures[0].name}. ${failures.length} comprobaciones pendientes.`); return; }
      const hash = await categoryHash(cfg, level()); if (runId !== sessionVersion || !dialog.open || project !== targetProject || !isTopo()) return;
      if (!await CodeGO.startSimulation()) { status('Programa primero tu Ladder. La actividad abre vacía y no puede generar aciertos por sí sola.'); return; }
      if (runId !== sessionVersion || !dialog.open || project !== targetProject || !isTopo()) { CodeGO.stopSimulation(); return; }
      releaseInputs(); scene.reset(); game = new T.Game(cfg, levelIndex); game.start(now()); lastConnected = connected; sourceConnected = connected; sourceNeedsRelease = true; musicStarted = false; savedResult = false; recordState = ''; hapticUntil = 0;
      personalBest = Math.max(0, ...M.loadRecords().filter(r => r.category === hash && r.names.join('|').toLocaleLowerCase() === cfg.playerNames[0].toLocaleLowerCase()).map(r => r.score)); tab = 'play'; render();
      status('3–2–1: pulsa la madriguera del topo. Tu Ladder acciona el martillo.');
    } catch (error) { if (runId === sessionVersion) notifyError(error); } finally {
      if (runId === sessionVersion) {
        busy = false;
        launchButtons.forEach(button => { button.disabled = false; });
      }
    }
  }
  function pause() { if (!game?.pause(now())) return; releaseInputs(); clearInputs(); audio?.pauseMusic(); if (tab === 'play') render(); status('Partida en pausa. Suelta todos los controles y pulsa Reanudar.'); }
  async function resume() {
    try {
      if (!game || game.state !== 'paused') return; if (!running) { status('El motor fue detenido. Reinicia la partida para recuperar un estado conocido del Ladder.'); return; }
      if (connected !== lastConnected) { status('Cambió la conexión USB. Reinicia la partida para evitar entradas falsas.'); return; }
      await unlock(); releaseInputs(); game.resume(now()); if (musicStarted) audio.resumeMusic(); tab = 'play'; render(); status('Partida reanudada.');
    } catch (error) { notifyError(error); }
  }
  function end(stopEngine = true) {
    document.body.classList.remove('topo-match-active'); sessionVersion++; cancelValidation?.(); currentWorker?.terminate(); currentWorker = null; cancelValidation = null; busy = false;
    game?.stop(); releaseInputs(); clearInputs(); if (stopEngine && isTopo()) CodeGO.stopSimulation(); audio?.destroy(); audio = null; musicStarted = false; rendererObserver?.disconnect(); renderer = null; renderFault = false; cancelAnimationFrame(frame); frame = 0;
  }
  function closeGame() { end(); game = null; tab = 'home'; if (dialog.open) dialog.close(); resetPresentation(); scene.reset(); scene.layerKey = ''; scene.layerSet = null; if (fullscreenOwned && document.fullscreenElement) { fullscreenOwned = false; void document.exitFullscreen().catch(() => {}); } }
  dialog.addEventListener('close', () => { if (!dialog.open && dialog.parentElement === gameHost) closeGame(); });
  const baseView = layout => layout === 'ladder-game' ? 'ladder' : layout === 'plant-game' ? 'plant' : layout === 'triple' || layout === 'cabinet' ? 'split' : layout;
  function resetPresentation() {
    workspace.classList.remove('palm-full-io'); const base = baseView(presentation); presentation = base; viewPicker.value = base; delete workspace.dataset.palmLayout; gameHost.hidden = true;
    delete dialog.dataset.docked; dialog.dataset.presentation = base; document.body.append(dialog); changingLayout = true; setView(base); changingLayout = false;
  }
  function onWorkspaceView(view) { if (changingLayout || !isTopo()) return false; if (projectRef !== project) ensureConfig(); present(view); return true; }
  function toggleFullscreen() { if (document.fullscreenElement) { fullscreenOwned = false; void document.exitFullscreen().catch(() => {}); } else void workspace.requestFullscreen().then(() => { fullscreenOwned = true; }).catch(() => status('El navegador no permitió pantalla completa. La disposición se conserva.')); }
  function present(layout = 'cabinet') {
    if (!isTopo()) return; if (layout === 'focus') { toggleFullscreen(); return; } if (!layouts.some(([v]) => v === layout)) layout = 'plant';
    presentation = layout; viewPicker.value = layout; changingLayout = true; setView(baseView(layout)); changingLayout = false;
    if (!gameLayouts.includes(layout)) { if (active() && game.state !== 'paused') pause(); if (dialog.open) dialog.close(); delete workspace.dataset.palmLayout; gameHost.hidden = true; delete dialog.dataset.docked; document.body.append(dialog); }
    else { workspace.dataset.palmLayout = layout; gameHost.hidden = false; gameHost.append(dialog); dialog.dataset.docked = 'true'; if (!dialog.open) dialog.show(); render(); }
    document.body.classList.toggle('topo-match-active', active() && game.state !== 'paused' && dialog.open); renderIO();
  }
  function open(view = 'home', layout = null) {
    ensureConfig(); if (!isTopo()) return; tab = view; if (layout) { present(layout); return; } if (!dialog.open) present(gameLayouts.includes(presentation) ? presentation : ({ ladder: 'ladder-game', plant: 'plant-game', split: 'triple' }[presentation] || 'triple')); else render();
    void unlock().then(() => audio?.menu?.()).catch(() => status('Audio no disponible. Puedes jugar en silencio.'));
  }

  // ── the scan contract ───────────────────────────────────────────────────────────────────────────
  function beforeScan() {
    // Other projects pay nothing here: the only reason to look at the project when it is not a Topo Loco one is a stale cabinet to close.
    if (!isTopo()) { if (projectRef) ensureConfig(); return; }
    const wall = now(); if (projectRef !== project) ensureConfig(); syncFeedback(); paintIO(); if (!game) return;
    if (sourceConnected !== connected) { sourceConnected = connected; releaseInputs(); if (active()) pause(); status('Cambió la conexión USB. Reinicia la partida después de verificar los controles.'); }
    if (!active() || !running) { pressPrev.fill(false); if (!running && active()) hapticUntil = 0; if (!running && ['help', 'signals', 'connection', 'program'].includes(tab)) return; clearInputs(); return; }
    const plant = plantEditor.inputValues(), picked = [...pointers.values()], virtual = Array.from({ length: 8 }, (_, i) => keys.has(cfg.keys[i]) || picked.includes(i) || !!plant[T.BUTTONS[i]]);
    const physical = T.BUTTONS.map(a => connected && !!window.physicalInputs[a]), source = cfg.inputMode === 'usb' ? physical : cfg.inputMode === 'mixed' ? virtual.map((v, i) => v || physical[i]) : virtual;
    if (sourceNeedsRelease) { if (source.every(v => !v)) sourceNeedsRelease = false; source.fill(false); }
    for (let i = 0; i < 8; i++) { if (source[i] && !pressPrev[i]) { audio?.press(i); if (game.state === 'playing' && renderer) scene.consume([{ type: 'press', hole: i }], wall, cfg, scene.layout); } pressPrev[i] = source[i]; }
    const inputs = game.beforeScan(wall, source); Object.entries(inputs).forEach(([a, v]) => engine.forzarEntrada(a, v)); syncFeedback(); paintIO();
  }
  function afterScan() {
    const wall = now(); if (!isTopo() || !game || game.state === 'idle') return;
    const events = game.afterScan(wall, a => engine.leerValor(a)), live = $t('#tp-live');
    const appeared = events.filter(event => event.type === 'mole');
    if (appeared.length && live) {
      const names = appeared.map(({ hole }) => `${hole + 1} (tecla ${String(cfg.keys[hole]).toUpperCase()})`);
      live.textContent = appeared.length === 1 ? `Topo en la madriguera ${names[0]}` : `${appeared.length} topos en las madrigueras ${names.join(', ')}`;
    }
    for (const event of events) {
      if (event.type === 'countdown') audio?.countdown(event.number);
      else if (event.type === 'go') { audio?.go(); if (!musicStarted) { musicStarted = true; audio?.start(game.seed); } status('Topo arriba + su pulsador: tu Ladder acciona el martillo.'); }
      else if (event.type === 'mole') audio?.pop(event.hole);
      else if (event.type === 'hit') {
        hapticUntil = Math.max(hapticUntil, wall + (event.grade === 'perfect' ? 80 : 55)); audio?.hit(event.hole, { grade: event.grade, combo: event.combo }); if (live) live.textContent = `${event.grade === 'perfect' ? 'Perfecto' : 'Bien'}, ${event.points} puntos`; paintLive();
      }
      else if (event.type === 'goal') { audio?.goal(); status('GANAR (%Q3.0) activo: meta alcanzada.'); }
      else if (event.type === 'miss') {
        if (event.reason === 'escape') audio?.escape(event.hole); else audio?.wrong(event.hole);
        if (cfg.effects && cfg.motion && !reduced.matches) $t('.tp-game')?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 150 });
        status(`${event.message || game.lastError} (${game.lossProgress().used}/${game.lossProgress().limit} fallos)`); if (live) live.textContent = event.message || 'Fallo';
      }
      else if (event.type === 'nohammer') status(`Pulsaste la madriguera ${event.hole + 1} con su topo arriba, pero MARTILLO_${event.hole + 1} no se activó: revisa PULSADOR_${event.hole + 1} + TOPO_${event.hole + 1}_ARRIBA → MARTILLO_${event.hole + 1}.`);
      else if (event.type === 'combo') audio?.fx('slide-up', 0.3);
      else if (['complete', 'gameover'].includes(event.type)) { audio?.stopMusic(); event.type === 'complete' ? audio?.win() : audio?.lose(); clearInputs(); void saveResult(); if (tab === 'play') render(); }
    }
    scene.consume(events.filter(e => e.type !== 'press'), wall, cfg, scene.layout); syncFeedback();
    if (game.state === 'playing') audio?.pump(game.stats);
    if (dialog.open && wall - diagnosticAt > 100) { diagnosticAt = wall; paintLive(); }
  }
  async function saveResult() {
    if (savedResult) return; savedResult = true; recordState = 'pending';
    try {
      const resultGame = game, l = level(), snapshot = structuredClone(cfg), st = game.stats;
      const record = { names: [cfg.playerNames[0]], players: 1, team: '', group: '', song: 'Polca de feria', level: l.name, difficulty: cfg.goalMode === 'infinite' ? 'infinito' : 'meta', date: new Date().toISOString(), score: st.score, precision: st.precision, maxCombo: st.maxCombo, elapsedMs: st.elapsedMs, stage: 1 + Math.floor(st.hits / 10), category: 'pending', status: game.state };
      record.category = await categoryHash(snapshot, l); const prior = M.loadRecords().filter(r => r.category === record.category); M.addRecord(record);
      if (game !== resultGame) return; recordState = 'saved'; const saved = $t('#tp-result-saved'); if (saved) saved.textContent = 'Resultado guardado en el ranking de este navegador.'; if (!prior.length || record.score > Math.max(...prior.map(r => r.score))) audio?.record();
    } catch (error) { savedResult = false; recordState = 'error'; const saved = $t('#tp-result-saved'); if (saved) saved.textContent = 'No se pudo guardar el resultado. Exporta o libera almacenamiento.'; status('No se pudo guardar el resultado: ' + error.message); }
  }

  // ── what the world sees of the game ─────────────────────────────────────────────────────────────
  function outputValue(address) {
    if (!isTopo()) return null; const hidden = document.hidden || game?.state === 'paused';
    if (address === T.VIBRATOR) { if (ownedFeedback.has(address)) return running && !hidden && !!engine.leerValor(address); return !hidden && now() < hapticUntil; }
    const led = T.LEDS.indexOf(address); if (led >= 0) { if (ownedFeedback.has(address)) return running && !hidden && !!engine.leerValor(address); return !hidden && !!game?.signals?.[T.MOLES[led]] && game.state === 'playing'; }
    if (T.ALL_RESULTS.includes(address)) return game?.resultSignals(now())[address] || false; return null;
  }
  function syncFeedback() { if (!isTopo()) return; for (const a of [...T.ALL_RESULTS, ...T.LEDS, T.VIBRATOR]) if (T.ALL_RESULTS.includes(a) || !ownedFeedback.has(a)) engine.escribirValor(a, outputValue(a)); }
  function pistonPosition(address) {
    const i = T.HAMMERS.indexOf(address); if (!isTopo() || i < 0) return null; if (engine.leerValor(address)) return 1; if (!game || !cfg.motion || reduced.matches) return 0;
    for (let e = game.events.length - 1; e >= Math.max(0, game.events.length - 20); e--) { const ev = game.events[e]; if (ev.type !== 'hit' || ev.hole !== i) continue; const age = (game.time(now()) - ev.at) / 360; return age < 0 || age >= 1 ? 0 : age < 0.22 ? Math.sin(age / 0.22 * Math.PI / 2) : Math.pow(1 - (age - 0.22) / 0.78, 1.7); }
    return 0;
  }
  function acceptHardware() { if (!isTopo() || !['keyboard', 'touch'].includes(cfg.inputMode)) return; cfg.inputMode = 'mixed'; project.recreation.topo = { ...project.recreation.topo, inputMode: 'mixed' }; prefs.save(cfg); if (dialog.open) render(); status('Arduino verificado: sus pulsadores y los de pantalla controlan el mismo Ladder.'); }

  // ── global listeners ────────────────────────────────────────────────────────────────────────────
  window.addEventListener('keydown', e => {
    if (!dialog.open || !isTopo() || !['home', 'play'].includes(tab) || e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (dialog.dataset.docked === 'true' && e.target.closest?.('.ladder-pane')) return; const k = e.key.toLowerCase();
    if (k === 'escape' && active() && !e.repeat) { e.preventDefault(); game.state === 'paused' ? void resume() : pause(); return; }
    if (!['keyboard', 'mixed'].includes(cfg.inputMode)) return; if (/^[1-9]$/.test(k) && ['plant-game', 'triple'].includes(presentation) && !e.target.closest?.('#topo')) return;
    if (cfg.keys.includes(k) && !e.repeat) { e.preventDefault(); e.stopPropagation(); keys.add(k); paintPads(); }
  }, true);
  window.addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); paintPads(); }, true);
  window.addEventListener('blur', () => { if (active()) pause(); releaseInputs(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active()) pause(); });
  window.addEventListener('simulation-mode', () => { ensureConfig(); if (!running && active()) { game.pause(now()); releaseInputs(); audio?.pauseMusic(); status('El motor se detuvo. Reinicia la partida después de revisar el Ladder o USB.'); if (dialog.open) render(); } });
  window.addEventListener('hardware-verified', acceptHardware);
  document.addEventListener('fullscreenchange', () => { if (isTopo()) document.querySelector('#focus-workspace').textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'; });
  $('mapping-dialog').addEventListener('close', () => { if (isTopo() && dialog.open && !active()) render(); });
  new MutationObserver(() => { viewPicker.hidden = !isTopo(); }).observe(document.querySelector('#plant-stage'), { childList: true });

  const ui = {
    open, present, toggleFullscreen, onWorkspaceView, get usesHardwareIndicators() { return isTopo() && connected; }, outputValue,
    hardwareValue(address) { if (!isTopo() || ![...T.LEDS, T.VIBRATOR].includes(address)) return null; return connected && !!outputValue(address); }, pistonPosition,
    ownsInput(address) { return isTopo() && [...T.MOLES, ...Object.values(T.STATE)].includes(address); }, mirrorsPiston(address) { return isTopo() && T.HAMMERS.includes(address); },
    get liveSignature() { return !isTopo() || (dialog.open && presentation === 'cabinet') ? null : Object.keys(project.tablaMapeo).map(a => Number(outputValue(a) ?? engine.leerValor(a))).join('') + ':' + Object.values(engine.trace || {}).map(Number).join(''); },
    get renderPanels() { return isTopo() && dialog.open ? { ladder: ['ladder-game', 'triple'].includes(presentation), plant: ['plant-game', 'triple'].includes(presentation) } : null; }, get presentation() { return presentation; },
    beforeScan, afterScan, pause, resume, ensureConfig, get game() { return game; }, get config() { return structuredClone(cfg); }, get frozen() { return isTopo() && !!game && game.state === 'paused'; },
    ladderTime(wall) { return isTopo() && game && game.state !== 'idle' ? game.ladderTime(now()) : wall; }, loadPrefs: () => prefs.load(), PREF_FIELDS,
    // Page coordinates of a hole (for pointer tests and assistive tooling).
    holePoint(i) { const L = scene.layout, r = canvasNode?.getBoundingClientRect(), hl = L?.holes[i]; return L && r && hl ? { x: r.left + hl.cx * L.u, y: r.top + (hl.cy - 36 * hl.s) * L.u } : null; },
  };
  window.TopoUI = ui;
  // One name for both games: main.js, the plant editor and the mobile shell keep calling window.PalmBeatUI.
  const both = new Set(['beforeScan', 'afterScan', 'ensureConfig']);
  window.PalmBeatUI = new Proxy({}, { get(_, key) { if (both.has(key)) return (...args) => { palmUI?.[key]?.(...args); return ui[key](...args); }; const target = isTopo() ? ui : (palmUI || ui); const value = target[key]; return typeof value === 'function' ? value.bind(target) : value; }, has(_, key) { return key in ui || key in (palmUI || {}); } });
  const baseDecorate = ArcadeUI.decorate; ArcadeUI.decorate = () => { baseDecorate(); ensureConfig(); };
  ensureConfig();
})();
