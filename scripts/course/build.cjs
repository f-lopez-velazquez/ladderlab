const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const P = require('../../public/plant-engine');
const { build } = require('./runner.cjs');
const { record } = require('./record.cjs');
const { version } = require('../../package.json');

const out = 'public/practicas';
fs.mkdirSync(out, { recursive: true });
// Material generado de ediciones anteriores (otra cantidad de prácticas): se retira para no publicar archivos huérfanos.
for (const f of fs.readdirSync(out)) if (/^P\d+-(demo\.json|inicio\.ladder)$/.test(f) || /^Cuaderno_\d+_practicas_CodeGO_Industrial\.pdf$/.test(f) || /^Materiales_\d+_practicas\.zip$/.test(f)) fs.rmSync(path.join(out, f));
const dir = path.join(__dirname, 'practices');
// ONLY=1,2,9 compila sólo esas prácticas (ensayos de desarrollo); sin la variable se compilan todas.
const only = (process.env.ONLY || '').split(',').filter(Boolean).map(Number);
const { loadPractice } = require('./load.cjs');
const defs = fs.readdirSync(dir).filter((f) => /^p\d+\.cjs$/.test(f) && (!only.length || only.includes(Number(f.slice(1, -4))))).sort().map((f) => loadPractice(Number(f.slice(1, -4))));
const COUNT = defs.length;
const { meaningOf, ladderMinOf } = require('./meanings.cjs');
const { termsOf } = require('./glossary.cjs');
// Cada señal lleva su función didáctica (`role`, escrita por la práctica) y, calculado de la planta, qué es físicamente y cuándo vale 1 (`meaning`).
const mapNames = (def, starter) => Object.entries(starter.tablaMapeo).map(([address, s]) => ({
  address,
  name: s.nombre,
  kind: address.startsWith('%I') ? 'Entrada' : 'Salida',
  role: def.roles?.[s.nombre] || '',
  ...meaningOf(starter.plant, address),
}));
const equipmentOf = (starter) => {
  const items = starter.plant.filter((o) => !['label', 'image', 'cargo'].includes(o.type)).map((o) => `${o.label} · ${P.CATALOG[o.type].name}`);
  const crates = starter.plant.filter((o) => o.type === 'cargo').length;
  return crates ? [...items, `${crates} caja${crates > 1 ? 's' : ''} de mercancía sobre la banda`] : items;
};

const catalog = defs.map((def) => {
  const id = String(def.id).padStart(2, '0');
  const { starter, full } = build(def);
  const file = `P${id}-inicio.ladder`;
  const demoFile = `P${id}-demo.json`;
  starter.nombre = `P${id} - ${def.title}`;
  fs.writeFileSync(path.join(out, demoFile), JSON.stringify(record(def)) + '\n');
  fs.writeFileSync(path.join(out, file), JSON.stringify(starter, null, 2) + '\n');
  return {
    id,
    title: def.title,
    file,
    demoFile,
    level: def.level,
    time: def.time,
    scenario: def.scenario,
    objective: def.objective,
    goals: def.goals,
    concepts: def.concepts,
    terms: termsOf(def),
    equipment: equipmentOf(starter),
    signals: mapNames(def, starter),
    // Qué clases de instrucción pide la solución (sólo los tipos, nunca el programa): ayuda al alumno a saber con qué piezas contar.
    ladderMin: ladderMinOf(full),
    hints: def.hints,
    trouble: def.trouble,
    questions: def.questions,
    supervisor: def.supervisor,
    world: def.world || null,
    story: def.story || [],
  };
});

fs.writeFileSync(path.join(out, 'catalogo.json'), JSON.stringify(catalog, null, 2) + '\n');

fs.writeFileSync(path.join(out, 'LEEME.txt'), `CODEGO INDUSTRIAL - ${COUNT} PRACTICAS GUIADAS
Version verificada: ${version}

1. Lee el cuaderno PDF o la guía interactiva en la web: objetivo, qué debe lograr tu máquina y la demostración con El Supervisor.
2. En la aplicación, usa "Abrir" y elige Pxx-inicio.ladder (o pulsa "Cargar" en la lista de prácticas).
3. La planta ya está armada y conectada. El Ladder está vacío.
4. Programa tu solución y valida. Simular permite probar libremente; Revisar con el Supervisor inicia la evaluación paso a paso. Para dos pulsadores juntos, usa dos dedos, teclas 1-9 o Multimando en la planta.
5. Guarda con otro nombre para conservar el archivo de inicio limpio.

Todos los pines empiezan sin asignar. Las prácticas se realizan sin Arduino.
No se incluyen soluciones, programas de referencia ni resultados contestados.
Aplicación: https://zolvek.com.mx/productos/codego-industrial/app/
Alternativa: https://study-do.web.app/
`);

const esc = s => String(s || '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const html = `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${COUNT} Prácticas Guiadas de Automatización | CodeGO Industrial</title>
  <link rel="icon" href="../mark.svg" type="image/svg+xml">
  <meta name="description" content="Laboratorio didáctico de automatización y programación Ladder. ${COUNT} prácticas graduales con situaciones reales de industria y comercio, y un Supervisor que prueba tu máquina.">
  <link rel="stylesheet" href="../tokens.css?v=${version}">
  <link rel="stylesheet" href="curso.css">
  <link rel="stylesheet" href="../practice-guide.css?v=${version}">
  <link rel="stylesheet" href="../storyboard.css?v=${version}">
  <link rel="stylesheet" href="../context-menu.css?v=${version}">
  <script defer src="../icons.js?v=${version}"></script>
  <script defer src="../plant-art.js?v=${version}"></script>
  <script defer src="../plant-engine.js?v=${version}"></script>
  <script defer src="../plant-visuals.js?v=${version}"></script>
  <script defer src="../arcade-model.js?v=${version}"></script>
  <script defer src="../supervisor-ui.js?v=${version}"></script>
  <script defer src="../practice-timeline.js?v=${version}"></script>
  <script defer src="../practice-plant.js?v=${version}"></script>
  <script defer src="../illustration.js?v=${version}"></script>
  <script defer src="../scenery.js?v=${version}"></script>
  <script defer src="../comic-scene.js?v=${version}"></script>
  <script defer src="../industrial-3d.js?v=${version}"></script>
  <script defer src="../storyboard.js?v=${version}"></script>
  <script defer src="../practice-guide.js?v=${version}"></script>
  <script defer src="../context-menu.js?v=${version}"></script>
</head>
<body>
  <header class="page-header">
    <div class="header-container">
      <div class="nav-breadcrumbs">
        <a href="../" class="back-link"><svg class="i" aria-hidden="true"><use href="#i-arrow-left"/></svg>Volver al simulador CodeGO Industrial</a>
        <span class="badge-edition">CUADERNO DE LABORATORIO · VERSIÓN ${version}</span>
      </div>
      <h1>${COUNT} Prácticas Guiadas de Automatización</h1>
      <p class="header-subtitle">
        Una ruta de ${COUNT} situaciones reales de industria y comercio, de un ventilador a una planta completa.
        Cada práctica trae la planta lista y el Ladder en blanco; <strong>El Supervisor</strong> probará tu máquina y te dirá qué hacer: nunca habla de código, pero grita si algo se quema, se derrama o se desperdicia.
      </p>
      <div class="header-actions">
        <a class="button primary" href="Cuaderno_${COUNT}_practicas_CodeGO_Industrial.pdf" download="Cuaderno_${COUNT}_practicas_CodeGO_Industrial.pdf">
          <svg class="i" aria-hidden="true"><use href="#i-download"/></svg> Descargar Cuaderno PDF (B/N)
        </a>
        <a class="button secondary" href="Materiales_${COUNT}_practicas.zip" download="Materiales_${COUNT}_practicas.zip">
          <svg class="i" aria-hidden="true"><use href="#i-package"/></svg> Todos los materiales (.ZIP)
        </a>
        <a class="button outline" href="../">
          <svg class="i" aria-hidden="true"><use href="#i-play"/></svg> Abrir simulador en blanco
        </a>
      </div>
    </div>
  </header>

  <main class="page-content">
    <section class="instructions-section" aria-label="Instrucciones didácticas">
      <div class="instruction-box">
        <h2>Cómo trabajar en este laboratorio</h2>
        <div class="steps-grid">
          <div class="step-card">
            <span class="step-num">1</span>
            <h4>Lee tu objetivo</h4>
            <p>Abre la práctica y lee el <strong>objetivo</strong>, qué debe lograr tu máquina y el papel de cada señal. Mira la demostración con El Supervisor.</p>
          </div>
          <div class="step-card">
            <span class="step-num">2</span>
            <h4>Abre el inicio en el simulador</h4>
            <p>Pulsa <strong>«Simular»</strong> o descarga el archivo <code>.ladder</code>. Encontrarás la planta física lista con las conexiones pero con el diagrama Ladder vacío.</p>
          </div>
          <div class="step-card">
            <span class="step-num">3</span>
            <h4>Diseña, simula y verifica</h4>
            <p>Construye tu programa Ladder, pulsa <em>Validar</em> y luego <em>Simular</em>. Después sigue las indicaciones de El Supervisor: te pedirá apretar botones y observar. Si algo falla, lo verás en su cara.</p>
          </div>
        </div>
        <p class="note-box">
          <svg class="i" aria-hidden="true"><use href="#i-bulb"/></svg><strong>Nota pedagógica:</strong> No necesitas placa Arduino física. Todas las prácticas se realizan en simulación local 100% interactiva. No se proporcionan programas resueltos para fomentar el pensamiento lógico de ingeniería.
        </p>
      </div>
    </section>

    <section class="catalog-section" aria-label="Catálogo de prácticas">
      <div class="catalog-header">
        <div>
          <h2>Ruta gradual de prácticas</h2>
          <p class="catalog-hint">Selecciona una tarjeta para ver el <strong>objetivo</strong>, la demostración con El Supervisor y la tabla de señales.</p>
        </div>
      </div>

      <div class="practices-grid" id="practices-grid">
        ${catalog.map(l => `
        <article class="practice-card" data-id="${l.id}" tabindex="0" role="button" aria-haspopup="dialog" aria-label="Ver misión didáctica de Práctica ${l.id}: ${esc(l.title)}">
          <div class="card-top">
            <span class="card-id">P${l.id}</span>
            <div class="card-tags">
              <span class="tag-level tag-${esc(l.level.toLowerCase().replace(/[^a-z0-9]/g, '-'))}">${esc(l.level)}</span>
              <span class="tag-time"><svg class="i" aria-hidden="true"><use href="#i-clock"/></svg>${l.time} min</span>
            </div>
          </div>
          <h3 class="card-title">${esc(l.title)}</h3>
          <p class="card-goal">${esc(l.objective)}</p>
          <div class="card-mission-preview">
            <strong>Situación</strong>
            <span>${esc(l.scenario)}</span>
          </div>
          <div class="card-actions">
            <button type="button" class="btn-card-details" data-open="${l.id}">
              <svg class="i" aria-hidden="true"><use href="#i-book"/></svg>Ver qué debes lograr
            </button>
            <div class="card-direct-links">
              <a href="../?practica=${l.file}" class="btn-direct-sim" title="Abrir directamente en el simulador"><svg class="i" aria-hidden="true"><use href="#i-play"/></svg>Simular</a>
              <a href="${l.file}" download="${l.file}" class="btn-direct-dl" title="Descargar archivo de inicio .ladder"><svg class="i" aria-hidden="true"><use href="#i-download"/></svg>.ladder</a>
            </div>
          </div>
        </article>
        `).join('')}
      </div>
    </section>

    <!-- Modal didáctico de detalle -->
    <dialog id="practice-detail-dialog" class="practice-modal" aria-labelledby="modal-title">
      <div class="modal-dialog-content">
        <header class="modal-header">
          <div>
            <div class="modal-badge-row">
              <span class="modal-badge-id" id="modal-badge-id">PRÁCTICA 01</span>
              <span class="modal-badge-level" id="modal-badge-level">BÁSICO</span>
              <span class="modal-badge-time" id="modal-badge-time"><svg class="i" aria-hidden="true"><use href="#i-clock"/></svg>45 MIN</span>
            </div>
            <h2 id="modal-title" class="modal-title">Título de la práctica</h2>
          </div>
          <button type="button" class="modal-close-btn" data-close aria-label="Cerrar ventana"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button>
        </header>

        <div class="modal-quick-bar">
          <a id="modal-open-sim-btn" href="#" class="button primary">
            <svg class="i" aria-hidden="true"><use href="#i-play"/></svg> Abrir en el simulador CodeGO
          </a>
          <a id="modal-dl-btn" href="#" download class="button secondary">
            <svg class="i" aria-hidden="true"><use href="#i-download"/></svg> Descargar archivo de inicio (.ladder)
          </a>
        </div>
        <nav class="practice-guide-tabs" aria-label="Secciones de la guía" role="tablist">
          <button type="button" class="is-active" data-guide-tab="summary" role="tab" aria-selected="true">1. Entiende el reto</button>
          <button type="button" data-guide-tab="process" role="tab" aria-selected="false">2. Mira el proceso</button>
          <button type="button" data-guide-tab="technical" role="tab" aria-selected="false">3. Consulta lo técnico</button>
        </nav>

        <div class="modal-body">
          <div class="practice-guide-panel" data-guide-panel="summary">
          <section class="modal-section section-mission">
            <div class="mission-callout">
              <div class="callout-head">
                <span class="callout-icon"><svg class="i" aria-hidden="true"><use href="#i-flag"/></svg></span>
                <h3>Tu objetivo</h3>
              </div>
              <p id="modal-mission" class="callout-text"></p>
              <p id="modal-scenario" class="callout-text callout-scenario"></p>
            </div>
          </section>

          <section class="modal-section section-requirements">
            <h4 class="section-title"><svg class="i" aria-hidden="true"><use href="#i-doc"/></svg>Qué debe lograr tu máquina</h4>
            <ul id="modal-requirements-list" class="numbered-requirements"></ul>
          </section>

          <div id="modal-terms" class="practice-terms" hidden></div>
          <button type="button" class="button primary practice-next-panel" data-guide-tab="process"><svg class="i" aria-hidden="true"><use href="#i-play"/></svg>Ver el ciclo funcionando</button>
          </div>

          <div class="practice-guide-panel" data-guide-panel="process" hidden>
            <div id="portal-story"></div>
            <div id="portal-guide"></div>
          </div>

          <div class="practice-guide-panel practice-technical-panel" data-guide-panel="technical" hidden>

          <details class="modal-section technical-disclosure" open>
            <summary><svg class="i" aria-hidden="true"><use href="#i-chip"/></svg>Piezas del Ladder que vas a necesitar</summary>
            <div class="technical-disclosure-content">
            <p class="section-description">Con estas piezas de la biblioteca alcanza para resolverla (pueden repetirse). No te digo dónde ponerlas: eso lo piensas tú.</p>
            <ul id="modal-laddermin" class="laddermin-list"></ul>
            </div>
          </details>

          <details class="modal-section technical-disclosure">
            <summary><svg class="i" aria-hidden="true"><use href="#i-layout"/></svg>Equipos de la planta</summary>
            <div class="technical-disclosure-content">
            <p class="section-description">La planta ya viene armada y conectada. El diagrama Ladder está en blanco: ahí empieza tu trabajo.</p>
            <ul id="modal-setup-list" class="checklist-bullet"></ul>
            </div>
          </details>

          <details class="modal-section technical-disclosure">
            <summary><svg class="i" aria-hidden="true"><use href="#i-plug"/></svg>Tabla de señales y su función</summary>
            <div class="technical-disclosure-content">
            <div class="table-responsive">
              <table class="signals-table">
                <thead>
                  <tr>
                    <th>Dirección</th>
                    <th>Nombre</th>
                    <th>Tipo</th>
                    <th>Función en la práctica</th>
                  </tr>
                </thead>
                <tbody id="modal-signals-table"></tbody>
              </table>
            </div>
            </div>
          </details>

          <details class="modal-section technical-disclosure section-questions">
            <summary><svg class="i" aria-hidden="true"><use href="#i-search"/></svg>Preguntas para tu cuaderno</summary>
            <div class="technical-disclosure-content">
            <ol id="modal-questions-list" class="questions-list"></ol>
            </div>
          </details>
          </div>
        </div>

        <footer class="modal-footer">
          <button type="button" class="button secondary" data-close>Cerrar guía</button>
          <a id="modal-footer-sim-btn" href="#" class="button primary">
            <svg class="i" aria-hidden="true"><use href="#i-play"/></svg> Empezar a programar en el simulador
          </a>
        </footer>
      </div>
    </dialog>
  </main>

  <footer class="page-footer">
    <div class="footer-container">
      <p>CodeGO Industrial · Laboratorio de Automatización y Control 2D.</p>
      <p class="footer-sub">Las ${COUNT} prácticas se verifican con el motor Ladder y la simulación de la versión ${version}. Ejercicios sin soluciones publicadas.</p>
    </div>
  </footer>

  <script id="catalog-data" type="application/json">
  ${JSON.stringify(catalog)}
  </script>

  <script defer src="portal.js"></script>
</body>
</html>
`;

fs.writeFileSync(path.join(out, 'index.html'), html);
fs.copyFileSync(path.join(__dirname, 'portal.js'), path.join(out, 'portal.js'));

// Cuaderno PDF (blanco y negro) impreso con Chromium desde el mismo catálogo; ZIP con arranques + PDF + LEEME.
const pdfName = `Cuaderno_${COUNT}_practicas_CodeGO_Industrial.pdf`;
if (!process.argv.includes('--no-pdf')) {
  execFileSync('node', [path.join(__dirname, 'notebook.cjs'), path.join(out, pdfName)], { stdio: 'inherit' });
}
const zipName = `Materiales_${COUNT}_practicas.zip`;
try { fs.rmSync(path.join(out, zipName)); } catch {}
execFileSync('python3', ['-c', `import zipfile,sys,glob,os\nz=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED)\nfor f in sorted(glob.glob(sys.argv[2]+'/P*-inicio.ladder')):z.write(f,os.path.basename(f))\nfor n in sys.argv[3:]:\n  if os.path.exists(os.path.join(sys.argv[2],n)):z.write(os.path.join(sys.argv[2],n),n)\nz.close()`, path.join(out, zipName), out, pdfName, 'LEEME.txt'], { stdio: 'inherit' });
console.log(`Build completed: ${COUNT} practices, catalog, portal, notebook and zip.`);
