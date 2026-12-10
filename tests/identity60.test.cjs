const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const I = require('../public/identity');
const { normalizeProject } = require('../public/project');

const device = { plataforma: 'Windows 11', modelo: '', navegador: 'Chromium 131', pantalla: '1920x1080@1', gpu: 'NVIDIA / GeForce GTX 1650', idioma: 'es-MX' };
const clone = (x) => JSON.parse(JSON.stringify(x));

function program(items = [['contacto_no', '%I0.0'], ['contacto_nc', '%I0.1'], ['bobina', '%Q0.0']], comment = 'Plano de control') {
  const rung = { id: `r${Math.random()}`, comentario: comment, freeLayout: true, ramaParalela: [], elementos: items.map(([tipo, direccion], i) => ({ id: `e${i}${Math.random()}`, tipo, direccion, x: 80 + i * 110, y: 0 })), connections: [] };
  let prev = 'L';
  for (const e of rung.elementos) { rung.connections.push({ from: prev, to: e.id }); prev = e.id; }
  rung.connections.push({ from: prev, to: 'R' });
  return { board: 'uno', nombre: 'P', tablaMapeo: { '%I0.0': { nombre: 'S1', pin: 2, comentario: '' }, '%Q0.0': { nombre: 'M1', pin: 7, comentario: '' } }, plant: [{ id: 'p1', type: 'label', label: 'Torreta de estado', x: 10, y: 10 }, { id: 'p2', type: 'motor', label: 'M1', address: '%Q0.0', x: 100, y: 100 }], rungs: [rung] };
}

// Una «instalación» de prueba: clave de firma propia.
async function install(tag) {
  const key = await I.generateKey();
  return { key, tag, llave: { kid: key.kid, jwk: key.jwk }, signer: { kid: key.kid, privateKey: key.privateKey } };
}
// Crea un archivo firmado, con historial realista; devuelve el proyecto exportable.
async function makeFile({ nombre = 'Ana López Pérez', practica = 5, items, minutes = 25, inst, when = Date.parse('2026-10-20T15:00:00Z'), equipo = device, declarado = 'Lenovo IdeaPad 3', pinText = 'mi-clave-segura', review = { ok: true, sustos: 0 }, act = { p: 300, k: 120, a: 40 } } = {}) {
  inst ||= await install(nombre);
  // Como en la aplicación: el programa ya está normalizado cuando se sella.
  const project = normalizeProject(program(items));
  const pin = await I.pinProof(pinText, { iterations: 1000 });
  let h = I.create({ nombre, matricula: 'A01234', grupo: '4B', tipo: 'practica', practica, titulo: 'Torreta', equipo, declarado, instalacion: `inst-${nombre}`, contenido: I.contentHash(project), pin, llave: inst.llave, now: when });
  await I.sign(h, inst.signer);
  const add = async (ev, d, at, extra = {}) => { h = I.record(h, ev, d, I.contentHash(project), { now: at, llave: inst.llave, ...extra }); await I.sign(h, inst.signer); };
  await add('sesion', { inst: inst.key.kid, ediciones: 25, seg: 900, act, mas: 12, menos: 1, desde: new Date(when).toISOString() }, when + 60000);
  await add('guardar', { inst: inst.key.kid, mas: 3, menos: 0 }, when + 20 * 60000);
  if (review) await add('revision', { inst: inst.key.kid, practica: String(practica).padStart(2, '0'), ok: review.ok, sustos: review.sustos, seg: 80, pasos: review.ok ? 15 : 7, de: 15, evidencia: 'e'.repeat(64) }, when + minutes * 60000);
  I.embedMarks(project, h);
  return { project: { ...project, huella: h }, inst };
}

test('sha256 coincide con la implementación de Node en entradas de todos los tamaños', () => {
  for (const text of ['', 'abc', 'á é ñ 🙂', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'x'.repeat(65), 'lorem ipsum '.repeat(1000)])
    assert.equal(I.sha256(text), crypto.createHash('sha256').update(text).digest('hex'), `entrada de ${text.length} caracteres`);
});

test('base64url y canonical', () => {
  for (const n of [0, 1, 2, 3, 4, 31, 64]) { const b = crypto.randomBytes(n); assert.deepEqual(Buffer.from(I.unb64u(I.b64u(b))), b); }
  assert.equal(I.canonical({ b: 1, a: [2, { d: 1, c: undefined }] }), '{"a":[2,{"d":1}],"b":1}');
});

test('datos del alumno: nombre completo, equipo con marca y modelo, clave que no sea trivial', () => {
  for (const bad of ['', 'ab', 'Ana', 'asdf', 'alumno', 'x x', '1234', 'test test', '   ', '...']) assert.ok(I.checkName(bad), `debía rechazar el nombre «${bad}»`);
  for (const ok of ['Ana López', 'José Ángel Ruiz', 'María del Carmen Soto', 'Li Wei']) assert.equal(I.checkName(ok), '', `debía aceptar «${ok}»`);
  for (const bad of ['', 'PC', '1234', '   ']) assert.ok(I.checkEquipment(bad), `debía rechazar el equipo «${bad}»`);
  for (const ok of ['Lenovo IdeaPad 3', 'MacBook Air M1', 'HP Pavilion 15']) assert.equal(I.checkEquipment(ok), '');
  for (const bad of ['', '12345', '111111', '123456', '12345678', '98765432', 'abcdefgh', 'password1', 'qwerty123', 'corta1']) assert.ok(I.checkPin(bad), `debía rechazar la clave «${bad}»`);
  for (const ok of ['mi-clave-segura', 'abc12345', 'Ana2026x', 'una frase larga y fácil']) assert.equal(I.checkPin(ok), '', `debía aceptar la clave «${ok}»`);
  assert.throws(() => I.create({ nombre: 'yo' }), /nombre/i);
});

test('la clave personal se guarda sólo como prueba lenta y se comprueba', async () => {
  const proof = await I.pinProof('correcta-123', { iterations: 1000 });
  assert.ok(!JSON.stringify(proof).includes('correcta-123'));
  assert.equal(await I.pinCheck('correcta-123', proof), true);
  assert.equal(await I.pinCheck('incorrecta-123', proof), false);
  assert.equal(await I.pinCheck('', proof), false);
  assert.equal(await I.pinCheck('x', null), false);
  assert.notEqual((await I.pinProof('correcta-123', { iterations: 1000 })).hash, proof.hash, 'cada sello usa su propia sal');
});

test('firmas: la cadena legítima verifica, cada bloque lo firma la instalación que lo escribió', async () => {
  const { project } = await makeFile();
  const v = await I.verifyAll(project);
  assert.equal(v.estado, 'integra', v.problemas.join('; '));
  assert.ok(v.firmada, 'todos los bloques firmados');
  assert.equal(v.firmas.validas, project.huella.cadena.length);
  assert.ok(project.huella.cadena.every((e) => e.s && e.k && e.h));
});

test('alterar nombre, equipo, clave, procedencia, un bloque o su firma delata la huella', async () => {
  const { project } = await makeFile();
  const probe = async (mutate) => { const p = clone(project); mutate(p.huella); return I.verifyAll(p); };
  assert.equal((await probe((h) => { h.alumno.nombre = 'Beto Ruiz'; })).estado, 'alterada');
  assert.equal((await probe((h) => { h.equipo.plataforma = 'macOS'; })).estado, 'alterada');
  assert.equal((await probe((h) => { h.declarado.equipo = 'HP ProBook'; })).estado, 'alterada');
  assert.equal((await probe((h) => { h.instalacion = 'otra'; })).estado, 'alterada');
  assert.equal((await probe((h) => { h.pin.hash = 'x'.repeat(43); })).estado, 'alterada', 'cambiar la clave personal del archivo');
  assert.equal((await probe((h) => { h.cadena[1].t = '2020-01-01T00:00:00.000Z'; })).estado, 'alterada');
  assert.equal((await probe((h) => { h.cadena.splice(1, 1); })).estado, 'alterada', 'borrar un bloque intermedio rompe el enlace');
  assert.equal((await probe((h) => { h.origen.practica = '07'; })).estado, 'alterada');
  const forged = await probe((h) => { h.cadena[2].s = h.cadena[1].s; });
  assert.equal(forged.estado, 'alterada');
  assert.ok(forged.problemas.some((p) => /firma digital/.test(p)), 'una firma copiada de otro bloque no vale');
});

test('rehacer la cadena con tu propia clave no sirve para hacerse pasar por el autor original', async () => {
  const { project, inst } = await makeFile();
  const thief = await install('Beto');
  const p = clone(project);
  // Sustituye la huella por otra completa y bien firmada con su propia clave: el linaje oculto sigue apuntando al archivo original.
  p.huella = I.create({ nombre: 'Beto Ruiz Soto', equipo: device, instalacion: 'inst-beto', contenido: I.contentHash(p), llave: thief.llave });
  await I.sign(p.huella, thief.signer);
  const v = await I.verifyAll(p);
  assert.equal(v.estado, 'alterada', 'las marcas ocultas son del archivo original');
  assert.ok(v.problemas.some((x) => /marcas ocultas de otro archivo/.test(x)));
  assert.notEqual(inst.key.kid, thief.key.kid);
});

test('marcas invisibles: ida y vuelta, detección de daño y recorte que las respeta', () => {
  const id = crypto.randomUUID(), parent = crypto.randomUUID();
  const mark = I.markEncode(I.markPayload({ archivo: id, alumno: 'Ana López Pérez', padre: parent }));
  assert.ok(/^[⁣​‌‍⁠⁤]+$/.test(mark), 'sólo caracteres invisibles');
  const [got] = I.markDecode(`Plano de control${mark}`);
  assert.equal(got.archivo, id);
  assert.equal(got.dueno, Buffer.from(I.ownerTag('ana lópez pérez')).toString('hex'), 'el dueño se identifica sin acentos ni mayúsculas');
  assert.ok(got.padre && parent.replace(/-/g, '').startsWith(got.padre));
  assert.equal(I.markDecode(mark.replace('​', '‌')).length, 0, 'una marca dañada no se acepta');
  assert.equal(I.stripMarks(`Texto${mark}`), 'Texto');
  const long = `${'x'.repeat(300)}${mark}`;
  const clipped = I.clipKeepingMark(long, 240);
  assert.equal(I.stripMarks(clipped).length, 240);
  assert.equal(I.markDecode(clipped)[0].archivo, id, 'el recorte conserva la marca completa');
});

test('las marcas se reparten por el programa, sobreviven a cargar el proyecto y delatan el linaje si se borra la huella', async () => {
  const { project } = await makeFile();
  const marks = I.scanMarks(project);
  assert.ok(marks.total >= 3, `al menos tres lugares: ${marks.total}`);
  assert.equal(marks.archivos[0].archivo, project.huella.archivo);
  // Cargar el proyecto (normalizeProject recorta comentarios y rótulos) no las pierde.
  const loaded = normalizeProject(clone(project));
  assert.ok(I.scanMarks(loaded).total >= 3, 'normalizeProject conserva las marcas');
  assert.equal((await I.verifyAll(loaded)).estado, 'integra');
  // El que borra la huella sigue delatando de dónde viene.
  const stripped = clone(loaded);
  delete stripped.huella;
  const v = await I.verifyAll(stripped);
  assert.equal(v.estado, 'sin-huella');
  assert.ok(v.avisos.some((a) => /marcas ocultas/.test(a)), JSON.stringify(v.avisos));
  assert.equal(v.marcas.archivos[0].archivo, project.huella.archivo);
  // Borrar las marcas de un solo lugar no basta.
  const partial = clone(loaded);
  partial.rungs[0].comentario = 'Plano de control';
  assert.ok(I.scanMarks(partial).total >= 2);
  // El contenido del programa no cambia por llevar marcas.
  const bare = clone(loaded);
  I.stripAllMarks(bare);
  assert.equal(I.contentHash(bare), I.contentHash(loaded));
});

test('la sesión se amplía en vez de añadir un bloque nuevo cada vez, y vuelve a firmarse', async () => {
  const { project, inst } = await makeFile();
  let h = project.huella;
  const before = h.cadena.length, t = Date.parse('2026-10-20T15:25:00Z');
  h = I.record(h, 'sesion', { inst: inst.key.kid, ediciones: 3, seg: 120, act: { p: 10, k: 5, a: 1 }, mas: 1, menos: 0 }, 'c1', { now: t, llave: inst.llave });
  await I.sign(h, inst.signer);
  h = I.record(h, 'sesion', { inst: inst.key.kid, ediciones: 2, seg: 60, act: { p: 4, k: 2, a: 0 }, mas: 0, menos: 1 }, 'c2', { now: t + 60000, llave: inst.llave, coalesce: true });
  await I.sign(h, inst.signer);
  assert.equal(h.cadena.length, before + 1, 'la segunda sesión se fundió con la primera');
  const last = h.cadena.at(-1);
  assert.equal(last.d.ediciones, 5);
  assert.equal(last.d.act.p, 14);
  assert.equal(last.c, 'c2');
  const v = await I.verifyAll({ ...project, huella: h });
  assert.ok(!v.problemas.length, v.problemas.join('; '));
  assert.ok(v.firmada);
});

test('una copia hereda la cadena completa de su origen y la procedencia queda sellada', async () => {
  const { project: original } = await makeFile();
  const beto = await install('Beto');
  const base = clone(original); I.stripAllMarks(base); delete base.huella;
  const copia = I.create({ nombre: 'Beto Ruiz Soto', tipo: 'importado', practica: 5, equipo: device, declarado: 'HP Pavilion 15', instalacion: 'inst-beto', ancestro: original.huella, contenido: I.contentHash(base), llave: beto.llave });
  await I.sign(copia, beto.signer);
  const p = { ...base, huella: copia };
  I.embedMarks(p, copia);
  assert.equal(copia.ancestros[0].archivo, original.huella.archivo);
  assert.equal(copia.ancestros[0].cadena.length, original.huella.cadena.length, 'lleva la cadena completa del origen');
  assert.equal(copia.procedencia.sello, original.huella.cadena.at(-1).h);
  const v = await I.verifyAll(p);
  assert.equal(v.estado, 'integra', v.problemas.join('; '));
  assert.ok(v.firmada);
  // Borrar la procedencia visible se delata: la creación la selló.
  const sinProc = clone(p); delete sinProc.huella.procedencia;
  assert.equal((await I.verifyAll(sinProc)).estado, 'alterada');
  // Alterar la cadena heredada se delata.
  const manipulado = clone(p); manipulado.huella.ancestros[0].cadena[1].d.ediciones = 1;
  assert.equal((await I.verifyAll(manipulado)).estado, 'alterada');
  // Cambiar el origen por otro archivo, también.
  const otro = (await makeFile({ nombre: 'Carla Gómez Díaz' })).project;
  const cambiado = clone(p); cambiado.huella.ancestros = [I.clean(otro.huella)];
  assert.equal((await I.verifyAll(cambiado)).estado, 'alterada');
  // Las marcas de la copia llevan también el id del padre.
  assert.ok(I.scanMarks(p).archivos[0].padre, 'la marca incluye el archivo padre');
});

test('Supervisor al 100 %: aprobada, sin sustos, con todos los pasos y vigente para el programa actual', async () => {
  const { project } = await makeFile();
  let s = I.summary(project.huella, project);
  assert.ok(s.supervisor.perfecta && s.supervisor.vigente, JSON.stringify(s.supervisor));
  assert.equal(s.supervisor.pasos, 15);
  assert.equal(s.supervisor.de, 15);
  assert.equal(s.supervisor.sustos, 0);
  // Cambiar el programa después de aprobar: la aprobación deja de ser vigente.
  const edited = clone(project);
  edited.rungs[0].elementos.push({ id: 'nuevo', tipo: 'contacto_no', direccion: '%I0.7', x: 500, y: 0 });
  s = I.summary(edited.huella, edited);
  assert.ok(s.supervisor.perfecta && !s.supervisor.vigente);
  // Aprobada con sustos no es 100 %.
  const asustada = (await makeFile({ review: { ok: true, sustos: 2 } })).project;
  assert.ok(!I.summary(asustada.huella, asustada).supervisor.perfecta);
  // Sin revisar.
  const sin = (await makeFile({ review: null })).project;
  const t = I.summary(sin.huella, sin);
  assert.equal(t.supervisor.intentos, 0);
  assert.ok(!t.supervisor.perfecta);
});

test('el resumen reúne los equipos con sistema, modelo, marca declarada y firmas', async () => {
  const { project, inst } = await makeFile({ equipo: { ...device, modelo: 'SM-T510' }, declarado: 'Samsung Galaxy Tab A 10.1' });
  const other = await install('otro');
  let h = I.record(project.huella, 'abrir', { inst: 'inst-otra', equipo: { plataforma: 'Linux', navegador: 'Firefox', modelo: '' }, declarado: 'Dell Latitude 5420', como: 'mio' }, I.contentHash(project), { now: Date.parse('2026-10-21T10:00:00Z'), llave: other.llave });
  await I.sign(h, other.signer);
  const s = I.summary(h, project);
  assert.equal(s.equipos.length, 2);
  assert.equal(s.equipos[0].declarado, 'Samsung Galaxy Tab A 10.1');
  assert.equal(s.equipos[0].modelo, 'SM-T510');
  assert.equal(s.equipos[1].plataforma, 'Linux');
  assert.equal(s.aperturas, 1);
  assert.ok(Object.keys(h.llaves).length === 2 && inst.key.kid !== other.key.kid);
  const v = await I.verifyAll({ ...project, huella: h });
  assert.ok(!v.problemas.length && v.firmada, v.problemas.join('; '));
});

test('normalizeProject conserva la huella v2 (con ancestros) y descarta basura con forma incorrecta', async () => {
  const { project } = await makeFile();
  const kept = normalizeProject(clone(project));
  assert.deepEqual(JSON.parse(JSON.stringify(kept.huella)), JSON.parse(JSON.stringify(I.clean(project.huella))));
  assert.equal(normalizeProject({ rungs: [], plant: [], board: 'uno', huella: 'texto' }).huella, undefined);
  assert.equal(normalizeProject({ rungs: [], plant: [], board: 'uno', huella: { cadena: 3 } }).huella, undefined);
});

test('el contenido no depende de los ids al azar que se regeneran en cada carga', () => {
  const raw = program();
  const a = normalizeProject(clone(raw)), b = normalizeProject(JSON.parse(JSON.stringify(a)));
  assert.notEqual(a.rungs[0].id, b.rungs[0].id, 'precondición: los ids de peldaño cambian en cada carga');
  assert.equal(I.contentHash(a), I.contentHash(b));
  b.board = a.board === 'uno' ? 'mega' : 'uno';
  assert.notEqual(I.contentHash(a), I.contentHash(b));
});

test('parecido: mismas piezas, misma forma con otras señales, y cuánto cambió entre versiones', () => {
  const a = program(), b = program();
  const c = program([['contacto_no', '%I0.5'], ['temporizador_ton', 'T1.0'], ['bobina', '%Q0.3']]);
  const renamed = program([['contacto_no', '%I1.1'], ['contacto_nc', '%I1.0'], ['bobina', '%Q1.6']]);
  assert.ok(I.similarity(a, b) > 0.99);
  assert.ok(I.similarity(a, c) < 0.5);
  assert.ok(I.similarity(a, renamed) < 0.6, 'cambiar las señales baja el parecido directo…');
  assert.ok(I.topology(a, renamed) > 0.99, '…pero la forma del circuito sigue siendo la misma');
  const d0 = I.delta(null, a);
  assert.ok(d0.mas > 0 && d0.menos === 0);
  const d1 = I.delta(d0.tokens, program([['contacto_no', '%I0.0'], ['bobina', '%Q0.0']]));
  assert.ok(d1.menos > 0, 'quitar una pieza se cuenta');
});

// ── Verificador del docente ───────────────────────────────────────────────────────────────────────────────────────────
const SOL = [['contacto_no', '%I0.0'], ['contacto_nc', '%I0.1'], ['bobina', '%Q0.0']];
const OTHER = [['contacto_no', '%I0.5'], ['temporizador_ton', 'T1.0'], ['bobina', '%Q0.3']];
const entry = (f) => ({ name: `${f.project.huella.alumno.nombre}.ladder`, project: f.project });

test('verificador: entregas honestas no levantan alertas serias', async () => {
  const { rows, pairs } = await I.audit([entry(await makeFile({ nombre: 'Ana López', items: SOL })), entry(await makeFile({ nombre: 'Beto Ruiz', items: OTHER }))]);
  assert.equal(pairs.length, 0);
  for (const r of rows) assert.ok(!r.flags.some((f) => f.level === 'bad' || f.level === 'warn'), JSON.stringify(r.flags));
  assert.equal(rows[0].v.estado, 'integra');
  assert.ok(rows[0].s.supervisor.perfecta && rows[0].s.supervisor.vigente);
});

test('verificador: programas idénticos entre personas distintas, con quién lo creó antes', async () => {
  const a = await makeFile({ nombre: 'Ana López', items: SOL, when: Date.parse('2026-10-20T15:00:00Z') });
  const b = await makeFile({ nombre: 'Beto Ruiz', items: SOL, when: Date.parse('2026-10-20T16:00:00Z') });
  const c = await makeFile({ nombre: 'Carla Gómez', practica: 6, items: SOL });
  const { rows, pairs } = await I.audit([entry(a), entry(b), entry(c)]);
  assert.equal(pairs.length, 1, 'sólo se comparan archivos de la misma práctica');
  assert.equal(pairs[0].primero, 0, 'Ana creó su archivo primero');
  assert.ok(rows[1].flags.some((f) => f.level === 'bad' && /idéntico.*Ana López.*se creó antes/.test(f.text)), JSON.stringify(rows[1].flags));
  assert.ok(!rows[2].flags.some((f) => /idéntico/.test(f.text)));
});

test('verificador: misma forma de circuito con otras señales se detecta como copia disfrazada', async () => {
  const a = await makeFile({ nombre: 'Ana López', items: SOL });
  const b = await makeFile({ nombre: 'Beto Ruiz', items: [['contacto_no', '%I1.1'], ['contacto_nc', '%I1.0'], ['bobina', '%Q1.6']] });
  const { pairs, rows } = await I.audit([entry(a), entry(b)]);
  assert.equal(pairs.length, 1);
  assert.ok(rows[0].flags.some((f) => /Misma forma de circuito/.test(f.text)));
});

test('verificador: mismo archivo entregado por dos, huella alterada, sin huella y con huella borrada pero marcas', async () => {
  const a = await makeFile({ nombre: 'Ana López', items: SOL });
  const dup = clone(a.project); dup.huella.alumno.nombre = 'Beto Ruiz';
  const plain = { name: 'viejo.ladder', project: { ...program(), huella: undefined } };
  const stripped = clone(a.project); delete stripped.huella;
  const { rows } = await I.audit([entry(a), { name: 'dup.ladder', project: dup }, plain, { name: 'borrada.ladder', project: stripped }, { name: 'roto.ladder', error: 'JSON inválido' }]);
  assert.ok(rows[1].flags.some((f) => f.level === 'bad' && /Huella alterada/.test(f.text)));
  assert.ok(rows[0].flags.some((f) => /entregado por 2 personas/.test(f.text)));
  assert.ok(rows[2].flags.some((f) => /Sin huella/.test(f.text)));
  assert.ok(rows[3].flags.some((f) => f.level === 'bad' && /marcas ocultas/.test(f.text)), 'una huella borrada con marcas es alerta seria');
  assert.ok(rows[3].flags.some((f) => /linaje incluye el archivo de Ana López/.test(f.text)), 'la entrega sin huella se liga con el original del lote');
  assert.ok(rows[0].flags.some((f) => /De este archivo derivan/.test(f.text)));
  assert.ok(rows[4].error);
});

test('verificador: aprobación que ya no corresponde al programa, equipos distintos, pegado masivo y revisión demasiado rápida', async () => {
  const a = await makeFile({ nombre: 'Ana López', items: SOL, minutes: 1 });
  const edited = clone(a.project);
  edited.rungs[0].elementos.push({ id: 'z', tipo: 'contacto_no', direccion: '%I0.7', x: 500, y: 0 });
  const other = await install('otro equipo');
  let h = I.record(edited.huella, 'abrir', { inst: 'inst-otro', equipo: { plataforma: 'Linux', navegador: 'Firefox' }, declarado: 'Dell Latitude 5420', como: 'mio' }, I.contentHash(edited), { now: Date.parse('2026-10-21T10:00:00Z'), llave: other.llave });
  h = I.record(h, 'pegado', { desde: 'x', n: 9 }, I.contentHash(edited), { now: Date.parse('2026-10-21T10:05:00Z'), llave: other.llave });
  await I.sign(h, other.signer);
  edited.huella = h;
  const { rows } = await I.audit([{ name: 'ana.ladder', project: edited }]);
  const text = rows[0].flags.map((f) => f.text).join('\n');
  assert.match(text, /aprobar la revisión: la aprobación ya no corresponde/);
  assert.match(text, /editaron además 1 equipo.*Dell Latitude 5420/);
  assert.match(text, /Pegó 9 elemento/);
  assert.match(text, /Revisión aprobada 1\.0 min/);
  assert.ok(rows[0].s.supervisor.perfecta && !rows[0].s.supervisor.vigente);
});

test('verificador: poca actividad humana para muchas ediciones y navegador automatizado', async () => {
  const f = await makeFile({ nombre: 'Ana López', act: { p: 2, k: 1, a: 0 }, equipo: { ...device, automatizado: true } });
  const { rows } = await I.audit([entry(f)]);
  const text = rows[0].flags.map((x) => x.text).join('\n');
  assert.match(text, /Casi sin actividad de ratón o teclado/);
  assert.match(text, /navegador automatizado/);
});
