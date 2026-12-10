/* Huella de autoría 6.0 en navegador real, con los cuadros de diálogo de verdad (sin automatización): nombre, equipo y clave personal al crear
   un archivo, empezar una práctica o editar un proyecto sin dueño; archivo exportado con cadena de bloques firmada; archivo ajeno (copia con la
   cadena heredada), de otro equipo (clave del dueño), alterado, sin huella o con la huella borrada pero marcas ocultas; insignia, panel,
   firmware con autor y verificador del docente. Dos «equipos» distintos = dos contextos del navegador (cada uno con su propia clave de firma).
   Uso: NODE_PATH=…/playwright-core node scripts/browser/verify-identity60.cjs [url] [--shots DIR] [--only a,b] */
const { chromium, fs, path, assert, arg, base, open, root } = require('./lib60.cjs');
const Identity = require('../../public/identity.js');
const os = require('node:os');
const shots = arg('--shots', '') ? path.resolve(arg('--shots')) : '';
const log = (...a) => console.log(...a);
const ANA = 'Ana López Pérez', BETO = 'Beto Ruiz Soto';
const PIN_ANA = 'clave-de-ana-26', PIN_BETO = 'clave-de-beto-26';

const dialogOpen = (page, id) => page.evaluate((i) => Boolean(document.querySelector(`dialog#${i}[open]`)), id);
const waitDialog = (page, id, t = 8000) => page.waitForSelector(`dialog#${id}[open]`, { timeout: t });
const click = (page, sel) => page.evaluate((s) => { const n = document.querySelector(s); if (!n) throw new Error(`no existe ${s}`); n.click(); }, sel);
const shot = async (page, name) => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}.png`) }); };
const errorsOf = (page) => page.evaluate(() => [...document.querySelectorAll('dialog[open] .kit-error')].map((n) => n.textContent).filter(Boolean));
const huella = (page) => page.evaluate(() => JSON.parse(JSON.stringify(project.huella || null)));
const settled = (page, condition, arg) => page.waitForFunction(condition, arg, { timeout: 10000 });

// Paso 1 (nombre, matrícula, grupo, equipo) y paso 2 (clave: se crea o se comprueba según el nombre ya exista en este equipo).
async function introduce(page, { nombre, matricula = '', grupo = '', equipo = 'Lenovo IdeaPad 3', pin }) {
  await waitDialog(page, 'student-dialog');
  await page.fill('#student-dialog input[name=nombre]', nombre);
  await page.fill('#student-dialog input[name=matricula]', matricula);
  await page.fill('#student-dialog input[name=grupo]', grupo);
  await page.fill('#student-dialog input[name=equipo]', equipo);
  await click(page, '#student-dialog [data-kit=ok]');
  await page.waitForFunction(() => !document.querySelector('dialog#student-dialog[open]'), null, { timeout: 8000 });
  // Si hay clave que escribir (nombre nuevo o ya registrado en este equipo), se escribe; si la sesión ya la recuerda, no aparece.
  const needsPin = await page.waitForSelector('dialog#pin-dialog[open]', { timeout: 1500 }).then(() => true).catch(() => false);
  if (needsPin && pin) {
    await page.fill('#pin-dialog input[name=clave]', pin);
    if (await page.evaluate(() => Boolean(document.querySelector('#pin-dialog input[name=repite]')))) await page.fill('#pin-dialog input[name=repite]', pin);
    await click(page, '#pin-dialog [data-kit=ok]');
    await page.waitForFunction(() => !document.querySelector('dialog#pin-dialog[open]'), null, { timeout: 8000 });
  }
}
async function download(page) {
  await page.evaluate(() => { delete window.showSaveFilePicker; });
  const [file] = await Promise.all([page.waitForEvent('download'), click(page, '#save-project')]);
  return JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
}
const upload = (page, json) => page.setInputFiles('#open-file', { name: 'entrega.ladder', mimeType: 'application/json', buffer: Buffer.from(typeof json === 'string' ? json : JSON.stringify(json)) });
const claimWith = async (page, pin) => {
  await waitDialog(page, 'pin-dialog');
  await page.fill('#pin-dialog input[name=clave]', pin);
  await click(page, '#pin-dialog [data-kit=ok]');
};

const tests = {
  async nameRequired(browser) {
    const { ctx, page, errors } = await open(browser, { fake: false, auto: false });
    try {
      // Editar un proyecto sin dueño exige nombre, equipo y clave: no se puede cerrar con Esc.
      await page.evaluate(() => mutate(() => { project.nombre = 'Mi trabajo'; }, 'cambio'));
      await waitDialog(page, 'student-dialog');
      await shot(page, 'name-dialog');
      await page.keyboard.press('Escape');
      assert(await dialogOpen(page, 'student-dialog'), 'el nombre es obligatorio: Esc no debe cerrar el cuadro');
      for (const [field, bad, expect] of [['nombre', '', /obligatorio/i], ['nombre', 'asdf', /nombre real/i], ['nombre', 'Ana', /nombre y apellido/i], ['equipo', 'PC', /marca y el modelo/i]]) {
        await page.fill('#student-dialog input[name=nombre]', field === 'nombre' ? bad : ANA);
        await page.fill('#student-dialog input[name=equipo]', field === 'equipo' ? bad : 'Lenovo IdeaPad 3');
        await click(page, '#student-dialog [data-kit=ok]');
        const msgs = await errorsOf(page);
        assert(msgs.some((m) => expect.test(m)) && await dialogOpen(page, 'student-dialog'), `${field} «${bad}» debía rechazarse con ${expect}: ${JSON.stringify(msgs)}`);
      }
      await page.fill('#student-dialog input[name=nombre]', `  ${ANA}  `);
      await page.fill('#student-dialog input[name=matricula]', 'A01234');
      await page.fill('#student-dialog input[name=grupo]', '4B');
      await page.fill('#student-dialog input[name=equipo]', 'Lenovo IdeaPad 3 15ITL6');
      await click(page, '#student-dialog [data-kit=ok]');
      // Clave: mínimo 6, no trivial, repetida igual.
      await waitDialog(page, 'pin-dialog');
      await shot(page, 'pin-dialog');
      for (const [clave, repite, expect] of [['123', '123', /al menos 8 caracteres/], ['123456', '123456', /demasiado fácil/], ['98765432', '98765432', /al menos 8 caracteres/], [PIN_ANA, 'otra-distinta', /no coinciden/]]) {
        await page.fill('#pin-dialog input[name=clave]', clave);
        await page.fill('#pin-dialog input[name=repite]', repite);
        await click(page, '#pin-dialog [data-kit=ok]');
        const msgs = await errorsOf(page);
        assert(msgs.some((m) => expect.test(m)), `la clave «${clave}» / «${repite}» debía rechazarse con ${expect}: ${JSON.stringify(msgs)}`);
      }
      await page.fill('#pin-dialog input[name=clave]', PIN_ANA);
      await page.fill('#pin-dialog input[name=repite]', PIN_ANA);
      await click(page, '#pin-dialog [data-kit=ok]');
      await settled(page, () => project.huella);
      const h = await huella(page);
      assert(h.alumno.nombre === ANA && h.alumno.matricula === 'A01234' && h.alumno.grupo === '4B', `huella del alumno: ${JSON.stringify(h.alumno)}`);
      assert(h.declarado.equipo === 'Lenovo IdeaPad 3 15ITL6', 'el equipo declarado queda sellado');
      assert(h.equipo.plataforma && h.equipo.navegador && h.equipo.pantalla && 'gpu' in h.equipo && 'modelo' in h.equipo && 'marca' in h.equipo && h.instalacion, `datos del equipo: ${JSON.stringify(h.equipo)}`);
      assert(h.pin && h.pin.hash && !JSON.stringify(h).includes(PIN_ANA), 'se guarda la prueba de la clave, nunca la clave');
      assert(Object.keys(h.llaves).length === 1 && h.cadena[0].s && h.cadena[0].k === Object.keys(h.llaves)[0], 'el primer bloque está firmado con la clave de esta instalación');
      const v = await page.evaluate(() => Identity.verifyAll(project));
      assert(v.ok && v.firmada && v.marcas.total >= 3, `verificación: ${JSON.stringify({ ok: v.ok, firmada: v.firmada, marcas: v.marcas.total, problemas: v.problemas })}`);
      const badge = await page.evaluate(() => ({ hidden: document.getElementById('identity-badge').hidden, text: document.querySelector('#identity-badge span').textContent, owner: document.getElementById('workspace-content').dataset.owner }));
      assert(!badge.hidden && badge.text === 'Ana' && badge.owner.startsWith(ANA), `insignia: ${JSON.stringify(badge)}`);
      // Sobrevive a recargar (con sus firmas y sus marcas).
      const id = h.archivo;
      await page.waitForFunction(() => Autosave.status().state === 'saved');
      await page.reload();
      await page.waitForFunction(() => window.IdentityUI && typeof project !== 'undefined');
      assert((await huella(page))?.archivo === id, 'la huella debe sobrevivir a recargar la página');
      assert((await page.evaluate(() => Identity.verifyAll(project))).ok, 'la huella recargada sigue íntegra');
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ nombre, equipo y clave obligatorios (sin Esc, con validación), cadena firmada, marcas ocultas e insignia');
    } finally { await ctx.close(); }
  },

  async newProjectAndPractice(browser) {
    const { ctx, page, errors } = await open(browser, { fake: false, auto: false, student: { nombre: ANA, matricula: 'A01234', grupo: '4B', equipo: 'Lenovo IdeaPad 3' } });
    try {
      await page.evaluate(() => mutate(() => { project.nombre = 'Primero'; }, 'cambio'));
      await introduce(page, { nombre: ANA, pin: PIN_ANA });
      await settled(page, () => project.huella);
      const first = (await huella(page)).archivo;
      // Nuevo proyecto: cancelar el nombre no crea nada ni pierde el proyecto abierto.
      await click(page, '#new-project');
      await page.waitForSelector('#project-dialog[open]');
      await click(page, '#project-form [type=submit], #project-form button.primary');
      await waitDialog(page, 'student-dialog');
      assert(await page.inputValue('#student-dialog input[name=nombre]') === ANA && Boolean(await page.inputValue('#student-dialog input[name=equipo]')), 'debe sugerir el nombre y el equipo de quien trabajó antes');
      await click(page, '#student-dialog [data-kit=cancel]');
      await page.waitForTimeout(300);
      assert((await huella(page)).archivo === first, 'cancelar el nombre no debe reemplazar el proyecto abierto');
      // Ahora sí; en la misma sesión la clave ya no se vuelve a pedir.
      await click(page, '#project-form [type=submit], #project-form button.primary');
      await introduce(page, { nombre: ANA });
      await settled(page, (id) => project.huella && project.huella.archivo !== id, first);
      const second = await huella(page);
      assert(second.origen.tipo === 'proyecto', 'un archivo nuevo tiene su propia huella');
      assert(!(await dialogOpen(page, 'pin-dialog')), 'en la misma sesión no se pide la clave otra vez');
      // Práctica: el archivo de inicio sale con la huella de quien la empieza y reabre a El Supervisor.
      await click(page, '#open-practices');
      await page.waitForSelector('#practices-list .button-load-practice');
      await click(page, '#practices-list .button-load-practice[data-id="05"]');
      await waitDialog(page, 'student-dialog');
      assert(/práctica 05/i.test(await page.textContent('#student-dialog .kit-body')), 'el cuadro debe decir qué práctica se empieza');
      await introduce(page, { nombre: ANA });
      await settled(page, () => project.huella?.origen?.practica === '05');
      const p = await huella(page);
      assert(p.origen.tipo === 'practica' && /Torreta/.test(p.origen.titulo) && p.origen.inicio.length === 64, `origen de la práctica: ${JSON.stringify(p.origen)}`);
      await page.waitForFunction(() => PracticeSupervisor.active === '05', null, { timeout: 8000 });
      const v = await page.evaluate(() => Identity.verifyAll(project));
      assert(v.ok && v.firmada, `huella de la práctica: ${JSON.stringify(v.problemas)}`);
      // Otra persona en el mismo equipo no puede usar el nombre de Ana sin su clave.
      await click(page, '#new-project');
      await page.waitForSelector('#project-dialog[open]');
      await page.evaluate(() => sessionStorage.removeItem('codego-pin-ok'));
      await click(page, '#project-form [type=submit], #project-form button.primary');
      await waitDialog(page, 'student-dialog');
      await page.fill('#student-dialog input[name=nombre]', ANA);
      await page.fill('#student-dialog input[name=equipo]', 'Lenovo IdeaPad 3');
      await click(page, '#student-dialog [data-kit=ok]');
      await waitDialog(page, 'pin-dialog');
      assert(/Clave de Ana/.test(await page.textContent('#pin-dialog h2')), 'un nombre ya registrado en este equipo pide su clave');
      await page.fill('#pin-dialog input[name=clave]', 'no-soy-ana-123');
      await click(page, '#pin-dialog [data-kit=ok]');
      await page.waitForFunction(() => /incorrecta/i.test(document.querySelector('#pin-dialog')?.textContent || ''), null, { timeout: 8000 });
      await shot(page, 'pin-wrong');
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ proyecto nuevo (cancelable), práctica con huella y clave: nadie usa tu nombre en este equipo sin tu clave');
    } finally { await ctx.close(); }
  },

  async exportAndShare(browser) {
    // Ana trabaja y guarda su archivo en su equipo (perfil persistente: su clave de firma sigue ahí al volver).
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'codego-ana-'));
    const launch = async (dir) => {
      const c = await chromium.launchPersistentContext(dir, { executablePath: '/usr/bin/chromium', headless: true, viewport: { width: 1500, height: 950 }, serviceWorkers: 'block' });
      const pg = c.pages()[0] || await c.newPage(), errs = [];
      pg.on('pageerror', (e) => errs.push(e.message));
      await pg.goto(base);
      await pg.waitForFunction(() => window.plantEditor && window.PracticeSupervisor && window.IdentityUI && window.DialogKit);
      await pg.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      return { ctx: c, page: pg, errors: errs };
    };
    let exported, A = await launch(profile);
    try {
      await click(A.page, '#open-practices');
      await A.page.waitForSelector('#practices-list .button-load-practice');
      await click(A.page, '#practices-list .button-load-practice[data-id="05"]');
      await introduce(A.page, { nombre: ANA, matricula: 'A01234', grupo: '4B', equipo: 'Lenovo IdeaPad 3 15ITL6', pin: PIN_ANA });
      await settled(A.page, () => project.huella?.origen?.practica === '05');
      await A.page.evaluate(() => mutate(() => {
        const r = project.rungs[0];
        r.elementos.push({ id: 'ex1', tipo: 'contacto_no', direccion: '%I0.2', x: 80, y: 0 }, { id: 'ex2', tipo: 'bobina', direccion: '%Q0.0', x: 330, y: 0 });
        r.connections.push({ from: 'L', to: 'ex1' }, { from: 'ex1', to: 'ex2' }, { from: 'ex2', to: 'R' });
      }, 'cambio'));
      exported = await download(A.page);
      const v = await Identity.verifyAll(exported);
      assert(v.estado === 'integra' && v.firmada, `el archivo exportado debe verificar íntegro y firmado: ${v.estado} ${v.problemas.join('; ')}`);
      assert(exported.huella.cadena.some((e) => e.ev === 'guardar') && exported.huella.cadena.every((e) => e.s), 'el guardado queda en la cadena y todos los bloques van firmados');
      assert(exported.huella.alumno.nombre === ANA && exported.huella.origen.practica === '05' && exported.huella.declarado.equipo === 'Lenovo IdeaPad 3 15ITL6', 'el archivo lleva su autora, su práctica y su equipo');
      assert(Identity.scanMarks(exported).total >= 3, 'el programa lleva marcas ocultas de linaje');
      // El panel dice lo mismo.
      await click(A.page, '#identity-badge');
      await waitDialog(A.page, 'identity-dialog');
      const panel = await A.page.textContent('#identity-dialog');
      assert(/Huella íntegra/.test(panel) && panel.includes(ANA) && panel.includes('Lenovo IdeaPad 3 15ITL6') && /Todavía sin revisar/.test(panel), `panel: ${panel.replace(/\s+/g, ' ').slice(0, 400)}`);
      await shot(A.page, 'identity-panel');
      await click(A.page, '#identity-dialog [data-kit-action=close]');
      const ino = await A.page.evaluate(() => LadderArduino.generate(project));
      assert(ino.includes(`// Autor: ${ANA}`) && ino.includes(exported.huella.archivo.slice(0, 8)), 'el firmware debe llevar al autor y el id del archivo');
      assert(!A.errors.length, `errores: ${A.errors.join(' | ')}`);
    } finally { await A.ctx.close(); }

    // Ana vuelve a su equipo: abre su archivo sin preguntar nada (su clave de firma ya figura en él).
    A = await launch(profile);
    try {
      await upload(A.page, exported);
      await A.page.waitForFunction((id) => project.huella?.archivo === id, exported.huella.archivo, { timeout: 8000 });
      assert(!(await dialogOpen(A.page, 'owner-dialog')) && !(await dialogOpen(A.page, 'pin-dialog')), 'su propio archivo, en su propio equipo, se abre sin preguntar');
    } finally { await A.ctx.close(); fs.rmSync(profile, { recursive: true, force: true }); }

    // Beto recibe el archivo: no es suyo → crea su copia, que hereda la cadena completa de Ana.
    const B = await open(browser, { fake: false, auto: false, student: { nombre: BETO } });
    try {
      await upload(B.page, exported);
      await waitDialog(B.page, 'owner-dialog');
      assert(new RegExp(`es de ${ANA}`).test(await B.page.textContent('#owner-dialog h2')) && /Lenovo IdeaPad 3 15ITL6/.test(await B.page.textContent('#owner-dialog')), 'debe decir de quién es el archivo y en qué equipo se hizo');
      await shot(B.page, 'owner-dialog');
      await click(B.page, '#owner-dialog [data-kit-action=copy]');
      await introduce(B.page, { nombre: BETO, equipo: 'HP Pavilion 15', pin: PIN_BETO });
      await settled(B.page, () => project.huella?.alumno?.nombre === 'Beto Ruiz Soto');
      const h = await huella(B.page);
      assert(h.procedencia?.alumno === ANA && h.procedencia.archivo === exported.huella.archivo && h.procedencia.sello === exported.huella.cadena.at(-1).h, `procedencia: ${JSON.stringify(h.procedencia)}`);
      assert(h.ancestros?.[0]?.archivo === exported.huella.archivo && h.ancestros[0].cadena.length === exported.huella.cadena.length, 'la copia lleva la cadena completa del origen');
      assert(h.archivo !== exported.huella.archivo && h.origen.practica === '05', 'la copia tiene su propio id y conserva la práctica');
      await B.page.waitForFunction(() => PracticeSupervisor.active === '05', null, { timeout: 8000 });
      const v = await B.page.evaluate(() => Identity.verifyAll(project));
      assert(v.ok && v.firmada, `la copia verifica con su origen: ${JSON.stringify(v.problemas)}`);
      assert(Identity.scanMarks(await B.page.evaluate(() => JSON.parse(JSON.stringify(project)))).archivos[0].padre, 'las marcas de la copia incluyen al archivo padre');
      assert(!B.errors.length, `errores: ${B.errors.join(' | ')}`);
    } finally { await B.ctx.close(); }

    // Ana en otro equipo (cambia de escuela): sólo continúa su archivo con su clave; una clave equivocada no sirve.
    const C = await open(browser, { fake: false, auto: false });
    try {
      await upload(C.page, exported);
      await waitDialog(C.page, 'owner-dialog');
      await click(C.page, '#owner-dialog [data-kit-action=mine]');
      await claimWith(C.page, 'clave-equivocada');
      await C.page.waitForFunction(() => /incorrecta/i.test(document.querySelector('#pin-dialog')?.textContent || ''), null, { timeout: 8000 });
      await shot(C.page, 'claim-wrong');
      await C.page.fill('#pin-dialog input[name=clave]', PIN_ANA);
      await click(C.page, '#pin-dialog [data-kit=ok]');
      await waitDialog(C.page, 'device-dialog');
      await C.page.fill('#device-dialog input[name=v]', 'Dell Latitude 5420');
      await click(C.page, '#device-dialog [data-kit=ok]');
      await C.page.waitForFunction((id) => project.huella?.archivo === id && project.huella.cadena.some((e) => e.ev === 'abrir'), exported.huella.archivo, { timeout: 10000 });
      const h = await huella(C.page);
      const opened = h.cadena.find((e) => e.ev === 'abrir');
      assert(opened.d.como === 'mio' && opened.d.clave === true && opened.d.declarado === 'Dell Latitude 5420' && opened.k !== h.cadena[0].k, 'queda anotada la apertura en otro equipo con su propia clave de firma');
      assert(Object.keys(h.llaves).length === 2, 'las dos instalaciones figuran en el archivo');
      const v = await C.page.evaluate(() => Identity.verifyAll(project));
      assert(v.ok && v.firmada, `la cadena con dos equipos verifica: ${JSON.stringify(v.problemas)}`);
      assert(!C.errors.length, `errores: ${C.errors.join(' | ')}`);
    } finally { await C.ctx.close(); }

    // Alguien cambia el nombre en el JSON: se detecta y sólo se abre como copia.
    const forged = JSON.parse(JSON.stringify(exported));
    forged.huella.alumno.nombre = 'Carlos Gómez Díaz';
    const E = await open(browser, { fake: false, auto: false, student: { nombre: BETO } });
    try {
      await upload(E.page, forged);
      await waitDialog(E.page, 'owner-dialog');
      assert(/no es válida/.test(await E.page.textContent('#owner-dialog h2')), 'la huella alterada debe advertirse');
      assert(await E.page.evaluate(() => !document.querySelector('#owner-dialog [data-kit-action=mine]')), 'un archivo alterado no se puede «continuar como mío»');
      await shot(E.page, 'owner-altered');
      await click(E.page, '#owner-dialog [data-kit-action=copy]');
      await introduce(E.page, { nombre: BETO, equipo: 'HP Pavilion 15', pin: PIN_BETO });
      await settled(E.page, () => project.huella?.alumno?.nombre === 'Beto Ruiz Soto');
      assert((await huella(E.page)).procedencia?.alterada === true, 'la copia anota que la huella de origen estaba alterada');
    } finally { await E.ctx.close(); }

    // El que borra la huella a mano: las marcas ocultas lo delatan y la copia queda ligada al origen.
    const stripped = JSON.parse(JSON.stringify(exported));
    delete stripped.huella;
    const G = await open(browser, { fake: false, auto: false, student: { nombre: BETO } });
    try {
      await upload(G.page, stripped);
      await waitDialog(G.page, 'marks-dialog');
      assert(/perdió su huella/.test(await G.page.textContent('#marks-dialog h2')) && new RegExp(exported.huella.archivo.slice(0, 8)).test(await G.page.textContent('#marks-dialog')), 'debe delatar el archivo de origen por sus marcas');
      await shot(G.page, 'marks-dialog');
      await click(G.page, '#marks-dialog [data-kit=ok]');
      await introduce(G.page, { nombre: BETO, equipo: 'HP Pavilion 15', pin: PIN_BETO });
      await settled(G.page, () => project.huella?.alumno?.nombre === 'Beto Ruiz Soto');
      const h = await huella(G.page);
      assert(h.procedencia?.archivo === exported.huella.archivo && h.procedencia.reconstruida === true, `procedencia reconstruida de las marcas: ${JSON.stringify(h.procedencia)}`);
    } finally { await G.ctx.close(); }

    // Archivo sin huella ni marcas (anterior a 6.0): se registra como copia importada de quien lo abre.
    const F = await open(browser, { fake: false, auto: false });
    try {
      await upload(F.page, fs.readFileSync(path.join(root, 'public/practicas/P05-inicio.ladder'), 'utf8'));
      await waitDialog(F.page, 'student-dialog');
      assert(/no tiene dueño/.test(await F.page.textContent('#student-dialog .kit-body')), 'debe explicar por qué pide el nombre');
      await introduce(F.page, { nombre: BETO, equipo: 'HP Pavilion 15', pin: PIN_BETO });
      await settled(F.page, () => project.huella?.alumno?.nombre === 'Beto Ruiz Soto');
      assert((await huella(F.page)).origen.tipo === 'importado', 'sin huella previa se registra como importado');
    } finally { await F.ctx.close(); }
    log('  ✓ exportar firmado, volver al mismo equipo, copia con cadena heredada, otro equipo con clave, alterado, huella borrada (marcas) y archivo sin dueño');
  },

  async verifier(browser) {
    // El verificador del docente: varios archivos a la vez, sin servidor, comprobando firmas hechas por otro programa (Node).
    const device = { plataforma: 'Windows 11', modelo: '', navegador: 'Chromium 131', pantalla: '1920x1080@1', gpu: 'NVIDIA / GTX 1650' };
    const make = async (nombre, practica, items, { minutes = 25, review = { ok: true, sustos: 0 }, declarado = 'Lenovo IdeaPad 3' } = {}) => {
      const key = await Identity.generateKey(), llave = { kid: key.kid, jwk: key.jwk }, signer = { kid: key.kid, privateKey: key.privateKey };
      const rung = { id: 'r', comentario: 'Plano de control', freeLayout: true, ramaParalela: [], elementos: items.map(([tipo, direccion], i) => ({ id: `e${i}`, tipo, direccion, x: 80 + i * 110, y: 0 })), connections: [] };
      let prev = 'L';
      for (const e of rung.elementos) { rung.connections.push({ from: prev, to: e.id }); prev = e.id; }
      rung.connections.push({ from: prev, to: 'R' });
      const project = { board: 'uno', nombre: 'P', tablaMapeo: {}, plant: [{ id: 'l', type: 'label', label: 'Torreta', x: 1, y: 1 }], rungs: [rung] }, t0 = Date.parse('2026-10-20T15:00:00Z');
      const pin = await Identity.pinProof('clave-de-prueba-1', { iterations: 1000 });
      let h = Identity.create({ nombre, tipo: 'practica', practica, titulo: 'Torreta', equipo: device, declarado, instalacion: `inst-${nombre}`, contenido: Identity.contentHash(project), pin, llave, now: t0 });
      await Identity.sign(h, signer);
      const add = async (ev, d, at) => { h = Identity.record(h, ev, d, Identity.contentHash(project), { now: at, llave }); await Identity.sign(h, signer); };
      await add('sesion', { inst: key.kid, ediciones: 20, seg: 900, act: { p: 200, k: 80, a: 20 }, mas: 9, menos: 0 }, t0 + 60000);
      if (review) await add('revision', { inst: key.kid, practica, ok: review.ok, sustos: review.sustos, seg: 80, pasos: review.ok ? 15 : 6, de: 15, evidencia: 'e'.repeat(64) }, t0 + minutes * 60000);
      Identity.embedMarks(project, h);
      return { ...project, huella: h };
    };
    const SOL = [['contacto_no', '%I0.0'], ['contacto_nc', '%I0.1'], ['bobina', '%Q0.0']];
    const files = [
      ['ana.ladder', await make('Ana López Pérez', 5, SOL)],
      ['beto.ladder', await make('Beto Ruiz Soto', 5, SOL, { declarado: 'HP Pavilion 15' })],
      ['carla.ladder', await make('Carla Gómez Díaz', 5, [['contacto_no', '%I0.7'], ['temporizador_ton', 'T1.0'], ['bobina', '%Q0.2']], { review: { ok: true, sustos: 2 } })],
    ];
    const forged = await make('Diego Mora Luna', 5, SOL);
    forged.huella.alumno.nombre = 'Elena Vega Ríos';
    files.push(['elena.ladder', forged]);
    const stripped = JSON.parse(JSON.stringify(files[0][1]));
    delete stripped.huella;
    files.push(['borrada.ladder', stripped]);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await page.goto(`${base}verificador/`);
      await page.waitForFunction(() => window.Verificador);
      await page.setInputFiles('#vf-input', [
        ...files.map(([name, project]) => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)) })),
        { name: 'roto.ladder', mimeType: 'application/json', buffer: Buffer.from('{esto no es json') },
      ]);
      await page.waitForFunction(() => document.querySelectorAll('#vf-table tbody tr').length === 6, null, { timeout: 15000 });
      const summary = await page.textContent('#vf-summary');
      assert(/6 archivos/.test(summary) && /alertas serias/.test(summary), `resumen: ${summary}`);
      const rows = await page.$$eval('#vf-table tbody tr', (trs) => trs.map((tr) => tr.textContent.replace(/\s+/g, ' ')));
      assert(/Ana López Pérez.*Lenovo IdeaPad 3.*Íntegra.*firmada digitalmente.*100 % vigente/.test(rows[0]), `fila de Ana: ${rows[0]}`);
      assert(/Carla.*Sin llegar al 100 %/.test(rows[2]), `Carla no llegó al 100 %: ${rows[2]}`);
      assert(/Alterada/.test(rows[3]), `la huella alterada debe señalarse: ${rows[3]}`);
      assert(/Sin huella/.test(rows[4]) && /marcas ocultas/.test(rows[4]) && /linaje incluye el archivo de Ana López Pérez/.test(rows[4]), `huella borrada con marcas: ${rows[4]}`);
      assert(/Ilegible/.test(rows[5]), 'el archivo roto se marca como ilegible');
      const pairs = await page.textContent('#vf-pairs');
      assert(/Ana López Pérez.*Beto Ruiz Soto/.test(pairs) && /100 %/.test(pairs), `pares parecidos: ${pairs}`);
      assert(!/Carla/.test(pairs), 'un programa distinto no debe aparecer como parecido');
      const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#vf-csv')]);
      const csvText = fs.readFileSync(await csv.path(), 'utf8');
      assert(csvText.includes('Ana López Pérez') && csvText.includes('Lenovo IdeaPad 3') && csvText.split('\n').length >= 7, 'el CSV debe traer una línea por archivo con el equipo');
      if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, 'verifier.png'), fullPage: true }); }
      assert(!errors.length, `errores: ${errors.join(' | ')}`);
      log('  ✓ verificador del docente: firmas hechas en Node comprobadas en el navegador, 100 % vigente, alterado, huella borrada con marcas, ilegible y CSV');
    } finally { await ctx.close(); }
  },
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
  const only = (arg('--only', '') || '').split(',').filter(Boolean);
  let failed = 0;
  try {
    for (const [name, fn] of Object.entries(tests)) {
      if (only.length && !only.includes(name)) continue;
      try { await fn(browser); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
    }
  } finally { await browser.close(); }
  if (failed) { console.error(`FALLÓ verify-identity60 (${failed})`); process.exit(1); }
  log('OK verify-identity60');
})();
