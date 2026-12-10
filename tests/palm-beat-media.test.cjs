const test = require('node:test');
const assert = require('node:assert/strict');
const Media = require('../public/palm-beat-media.js');

const savedStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const memory = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
} });
test.after(() => { if (savedStorage) Object.defineProperty(globalThis, 'localStorage', savedStorage); else delete globalThis.localStorage; });
const result = patch => ({ names: ['Ana'], players: 1, team: 'Técnica 2', group: '3A', song: 'Pulso original', level: '01', difficulty: 'beginner', date: '2026-10-27T12:00:00.000Z', score: 100, precision: 100, maxCombo: 1, category: '{"level":"01","bpm":80}', status: 'complete', ...patch });

test('Piñata keeps its third-button preferences separate from other one-player games', () => {
  memory.clear();
  const drums = { players: 1, edition: 'drums', pairControl: 'buttons' };
  const pinata = { players: 1, edition: 'pinata', pairControl: 'dedicated', combinedPiston: true };
  Media.saveSettings(drums);
  assert.equal(Media.loadSettings(1, 'pinata'), null);
  Media.saveSettings(pinata);
  assert.deepEqual(Media.loadSettings(1, 'drums'), drums);
  assert.deepEqual(Media.loadSettings(1, 'pinata'), pinata);
  memory.clear();
  memory.set('codego-palm-beat-settings-v1-1', JSON.stringify(pinata));
  assert.deepEqual(Media.loadSettings(1, 'pinata'), pinata);
  const shared = Media.loadSettings(1, 'drums');
  assert.equal(shared.pairControl, undefined);
  assert.equal(shared.combinedPiston, undefined);
  memory.clear();
});

test('Palm Beat guarda configuración y resultados sin perder categoría, equipo o cooperación', () => {
  memory.clear();
  Media.saveSettings({ title: 'Palm Beat', musicId: 'song:class', colors: ['#ffffff'] });
  assert.equal(Media.loadSettings().musicId, 'song:class');
  Media.addRecord(result({ id: 'solo' }));
  Media.addRecord(result({ id: 'team', names: ['Ana', 'Luis'], players: 2, category: '{"level":"01","bpm":100}' }));
  const records = Media.loadRecords();
  assert.deepEqual(records[0].names, ['Ana', 'Luis']);
  assert.equal(records[0].players, 2);
  assert.equal(records[0].team, 'Técnica 2');
  assert.notEqual(records[0].category, records[1].category, 'different settings must not merge categories');
  Media.addRecord(result({ id: 'solo', score: 120 }));
  assert.equal(Media.loadRecords().length, 2);
  assert.equal(Media.loadRecords()[0].score, 120);
});

test('Palm Beat exporta/importa JSON y CSV con comillas, fórmulas y nombres cooperativos', () => {
  memory.clear();
  const row = result({ id: 'escaping', names: ['Ana / Luz', 'Luis, "L"'], players: 2, team: '=HYPERLINK("bad")', song: 'Canción, "uno"' });
  Media.addRecord(row);
  for (const format of ['json', 'csv']) {
    const exported = Media.exportRecords(format);
    if (format === 'csv') assert.match(exported, /'=HYPERLINK/);
    Media.clearRecords();
    assert.equal(Media.importRecords(exported), 1);
    assert.deepEqual(Media.loadRecords()[0], Media.addRecord(row));
  }
});

test('Palm Beat valida todas las filas antes de importar y limita el ranking local', () => {
  memory.clear(); Media.addRecord(result({ id: 'existing' }));
  assert.throws(() => Media.importRecords(JSON.stringify([result({ id: 'new' }), { score: 'NaN' }])), /resultado requiere/);
  assert.deepEqual(Media.loadRecords().map(r => r.id), ['existing']);
  const rows = Array.from({ length: 1000 }, (_, n) => result({ id: 'r' + n }));
  assert.equal(Media.importRecords(JSON.stringify(rows)), 1000);
  Media.addRecord(result({ id: 'latest' }));
  assert.equal(Media.loadRecords().length, 1000);
  assert.equal(Media.loadRecords()[0].id, 'latest');
});

test('Palm Beat tolera datos corruptos y comunica bloqueo de almacenamiento', () => {
  memory.clear(); memory.set('codego-palm-beat-records-v1', 'broken');
  assert.deepEqual(Media.loadRecords(), []);
  assert.throws(() => Media.saveSettings({ huge: 'x'.repeat(100001) }), /demasiado grande/);
  const local = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied'); } });
  assert.deepEqual(Media.loadRecords(), []);
  assert.throws(() => Media.addRecord(result()), /no permite guardar/);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: local });
});

test('Palm Beat rechaza formatos y tamaños de audio no compatibles', () => {
  assert.throws(() => Media.validateAudio(new Blob(['x'], { type: 'text/html' })), /Formato/);
  assert.throws(() => Media.validateAudio(new Blob([], { type: 'audio/mpeg' })), /Selecciona/);
  assert.throws(() => Media.validateAudio({ type: 'audio/mpeg', size: 40 * 1024 * 1024 + 1, arrayBuffer() {} }), /40 MB/);
  assert.ok(Media.validateAudio(new Blob(['audio'], { type: 'audio/ogg' })));
  assert.ok(Media.validateAudio({ type: '', name: 'test.wav', size: 12, arrayBuffer() {} }));
});

test('Palm Beat no mete recursos binarios en localStorage cuando IndexedDB falta', async () => {
  const store = new Media.Store(null);
  await assert.rejects(store.put('music', new Blob(['audio'])), /IndexedDB/);
  await assert.rejects(store.get(''), /Identificador/);
});

test('Palm Beat considera persistido un recurso solamente al completar la transacción', async () => {
  let tx, request;
  const database = { transaction: () => (tx = { objectStore: () => ({ put: () => (request = {}) }) }) };
  const store = new Media.Store(null); store.opening = Promise.resolve(database); store.indexedDB = {};
  let complete = false;
  const saving = store.put('song', new Blob(['audio'])).then(() => { complete = true; });
  await new Promise(resolve => setImmediate(resolve));
  request.result = 'song'; request.onsuccess();
  await Promise.resolve(); assert.equal(complete, false);
  tx.oncomplete(); await saving; assert.equal(complete, true);
});

class FakeContext {
  constructor() { this.currentTime = 0; this.state = 'running'; this.voices = []; }
  createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }; }
  createOscillator() {
    const voice = { frequency: { setValueAtTime() {} }, connect() {}, disconnect() {}, start(t) { this.startTime = t; }, stop(t) { this.stopTime = t; } };
    this.voices.push(voice); return voice;
  }
  createBufferSource() { return { connect() {}, disconnect() {}, start(when, offset) { this.offset = offset; }, stop() { this.stopped = true; } }; }
  async decodeAudioData(bytes) { if (!bytes.byteLength || this.failDecode) throw new Error('bad codec'); return { duration: 50 }; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
}

test('Palm Beat crea audio después del gesto, programa ritmo por reloj y libera sus recursos', async () => {
  globalThis.AudioContext = FakeContext;
  try {
    const audio = new Media.Audio(); assert.equal(audio.context, null);
    audio.effect('menu'); assert.equal(audio.context, null);
    await audio.unlock(); const context = audio.context;
    const initial = audio.clock(); context.currentTime += .1;
    assert.ok(Math.abs(audio.clock() - initial - 100) < .01);
    audio.update(0, 90, true); const count = context.voices.length;
    assert.equal(count, 2);
    audio.update(20, 90, true); assert.equal(context.voices.length, count, 'same beat does not retrigger');
    audio.update(300, 90, true); assert.ok(context.voices.at(-1).startTime > context.currentTime);
    audio.update(320, 90, false); assert.equal(audio.musicNodes.size, 0);
    audio.effect('perfect'); assert.ok(audio.nodes.size > 0);
    await audio.destroy(); assert.equal(context.state, 'closed'); assert.equal(audio.nodes.size, 0); assert.equal(audio.context, null);
  } finally { delete globalThis.AudioContext; }
});

test('Palm Beat pausa y reanuda la canción en su posición y conserva canción previa ante archivo corrupto', async () => {
  globalThis.AudioContext = FakeContext;
  try {
    const audio = new Media.Audio(); await audio.load(new Blob(['valid'], { type: 'audio/mpeg' }));
    audio.play(2); audio.context.currentTime = 3; audio.pause(); assert.equal(audio.position, 5);
    audio.resume(); assert.equal(audio.source.offset, 5);
    audio.context.failDecode = true;
    await assert.rejects(audio.load(new Blob(['corrupt'], { type: 'audio/ogg' })), /decodificar/);
    assert.equal(audio.buffer.duration, 50);
    await assert.rejects(audio.setEffect('made-up', new Blob(['x'])), /desconocido/);
    audio.context.failDecode = false;
    await audio.setEffect('perfect', new Blob(['valid'], { type: 'audio/wav' }));
    assert.equal(audio.effects.has('perfect'), true);
    await audio.setEffect('perfect', null); assert.equal(audio.effects.has('perfect'), false);
    audio.stop(); assert.equal(audio.position, 0); await audio.destroy();
  } finally { delete globalThis.AudioContext; }
});

test('Palm Beat infinite song loops on full bars and tempo changes preserve pause position', async()=>{
  globalThis.AudioContext=FakeContext;
  try{
    const audio=new Media.Audio();await audio.load(new Blob(['valid'],{type:'audio/mpeg'}));
    audio.setLoopGrid(120,4,1);assert.equal(audio.loopStart,1);assert.equal(audio.loopEnd,49);
    audio.play(1,true);assert.equal(audio.source.loop,true);assert.equal(audio.source.loopStart,1);assert.equal(audio.source.loopEnd,49);
    audio.context.currentTime=4;audio.setTempo(1.5);assert.equal(audio.position,5);
    audio.context.currentTime=6;audio.pause();assert.equal(audio.position,8);
    audio.resume();assert.equal(audio.source.offset,8);assert.equal(audio.source.loop,true);
    audio.context.currentTime=40;audio.pause();assert.equal(audio.position,11);
    assert.throws(()=>audio.setLoopGrid(120,4,49),/compás/);
    await audio.destroy();
  }finally{delete globalThis.AudioContext;}
});

test('Repeated player names are rejected despite case, accents or whitespace; imports remain atomic',()=>{
 memory.clear();Media.addRecord(result({id:'before'}));assert.throws(()=>Media.addRecord(result({players:2,names:[' José  Luis ','JOSE LUIS']})),/nombre distinto/);assert.equal(Media.loadRecords().length,1);
 assert.throws(()=>Media.importRecords(JSON.stringify([result({id:'new'}),result({players:2,names:['Ana',' ana '],id:'bad'})])),/nombre distinto/);assert.deepEqual(Media.loadRecords().map(r=>r.id),['before']);
 const Palm=require('../public/palm-beat-model.js');assert.ok(Palm.playerNameError([' Ana ','ANA'],2));assert.equal(Palm.playerNameError(['Ana','Luis'],2),'');
});
test('TOP 6 uses one best result per person or unordered team, preserving raw records and category boundaries',()=>{
 const rows=[result({id:'a',names:['José'],score:100}),result({id:'b',names:[' JOSE '],score:200}),result({id:'c',names:['Ana','Luis'],players:2,score:300}),result({id:'d',names:[' luis ','ANA'],players:2,score:400}),result({id:'e',names:['José'],category:'different',score:250})];
 assert.deepEqual(Media.rankRecords(rows).map(r=>r.id),['d','e','b']);assert.equal(rows.length,5);
});
