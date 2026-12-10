const { test } = require('node:test');
const assert = require('node:assert/strict');
const { FirmataSession } = require('../public/firmata');
const { diagnosis } = require('../public/hardware-ux');
const { validateMapping, availablePins, normalizeProject } = require('../public/project');
const { generate, analyze } = require('../public/arduino-export');

test('old 14-pin firmware reports every missing Uno analog output without configuring pins', () => {
  const writes = [], codec = new FirmataSession(bytes => writes.push(bytes));
  codec.capabilities = Array.from({length: 14}, () => [0,1,11]);
  const mapping = { '%Q0.0': {nombre:'Motor',pin:14}, '%Q0.1': {nombre:'Luz',pin:16} };
  validateMapping(mapping, 'uno');
  assert.throws(() => codec.configure(mapping, 'uno'), error => {
    assert.equal(error.code, 'FIRMWARE_PIN_UNSUPPORTED');
    assert.match(error.message, /A0 \(D14\).*A2 \(D16\)/);
    assert.equal(error.details.unsupported.length, 2);
    assert.equal(diagnosis(error).prepare, true);
    assert.equal(diagnosis(error).retry, false);
    return true;
  });
  assert.deepEqual(writes, []);
  assert.deepEqual(codec.mapping, {});
  const legacy = diagnosis(new Error('La placa conectada no admite D14 como salida. Revisa el perfil y el mapeo.'));
  assert.equal(legacy.prepare, true);
  assert.match(legacy.action, /una vez/);
});

test('compatible Firmata drives Uno A0/A2; readback leaves outputs ON without mode writes', async () => {
  const writes = [], modes = {}, ports = {};
  const codec = new FirmataSession(bytes => {
    writes.push(bytes);
    if (bytes[0] === 0xf4) modes[bytes[1]] = bytes[2];
    if ((bytes[0] & 0xf0) === 0x90) ports[bytes[0] & 15] = bytes[1] | bytes[2]<<7;
    if (bytes[0] === 0xf0 && bytes[1] === 0x6d) {
      const pin = bytes[2];
      queueMicrotask(() => codec.receive([0xf0,0x6e,pin,modes[pin],ports[pin>>3]>>(pin&7)&1,0xf7]));
    }
  });
  codec.capabilities = Array.from({length: 20}, () => [0,1,11]);
  codec.configure({'%Q0.0':{pin:14},'%Q0.1':{pin:16}}, 'uno');
  codec.outputs({'%Q0.0':true,'%Q0.1':true});
  writes.length = 0;
  for(let i=0;i<4;i++) {
    const report = await codec.verify(100);
    assert.equal(report.states[14].value, 1);
    assert.equal(report.states[16].value, 1);
  }
  assert.ok(writes.every(bytes => bytes[0] === 0xf0 && bytes[1] === 0x6d));
  codec.stop();
  assert.equal(ports[1], 0);
  assert.equal(ports[2], 0);
});

test('Nano analog inputs ignore digital port reports and stop reporting after remapping', () => {
  const events = [], writes = [];
  const codec = new FirmataSession(bytes => writes.push(bytes), (address,value) => events.push([address,value]));
  codec.capabilities = Array.from({length:22}, (_,pin) => pin>=20?[2]:[0,1,11]);
  codec.configure({'%I0.0':{pin:20,wiring:'external-low'},'%I0.1':{pin:16,wiring:'external-high'}},'nano');
  codec.receive([0xe6,0,4]);
  codec.receive([0x92,0,0]);
  assert.deepEqual(events, [['%I0.0',false],['%I0.1',false]]);
  codec.receive([0xe6,127,3]);
  assert.deepEqual(events.at(-1), ['%I0.0',true]);
  writes.length = 0;
  codec.configure({'%I0.1':{pin:16,wiring:'external-high'}},'nano');
  assert.ok(writes.some(bytes=>bytes[0]===0xc6 && bytes[1]===0));
  assert.ok(!writes.some(bytes=>bytes[0]===0xf4 && bytes[1]===20));
});

test('Firmata firmware name is distinct from protocol version, fragmented response supported', () => {
  const codec = new FirmataSession(()=>{});
  const bytes = [0xf0,0x79,5,5,...[...'CodeGOBridge-5.5.2'].flatMap(c=>[c.charCodeAt(0),0]),0xf7];
  for(const byte of bytes) codec.receive([byte]);
  assert.deepEqual(codec.firmware, {name:'CodeGOBridge-5.5.2',version:'5.5'});
  assert.equal(codec.ready, false);
});

test('Leonardo alternate A6-A11 names cannot double-book a physical GPIO', () => {
  for(const [analog,digital] of [[24,4],[25,6],[26,8],[27,9],[28,10],[29,12]]) {
    const table = {'%I0.0':{nombre:'Boton',pin:digital},'%Q0.0':{nombre:'Motor',pin:analog}};
    assert.throws(()=>validateMapping(table,'leonardo'), /comparten conexión física/);
    assert.ok(!availablePins(table,'leonardo','%Q0.0').includes(analog));
  }
});

test('Nano standalone export respects external-low and never configures A6/A7 as digital pins', () => {
  const p = normalizeProject({board:'nano',tablaMapeo:{'%I0.0':{nombre:'A6',pin:20,wiring:'external-low'},'%Q0.0':{nombre:'Motor',pin:13}},rungs:[{elementos:[{tipo:'contacto_no',direccion:'%I0.0'},{tipo:'bobina',direccion:'%Q0.0'}],ramaParalela:[]}],plant:[]});
  const code = generate(p);
  assert.match(code,/analogRead\(20\) < 512/);
  assert.doesNotMatch(code,/pinMode\(20,/);
  assert.ok(analyze(p).staticBytes >= 384);
});

test('USB commits the final image only once per port, without transient per-coil traffic states', () => {
  const writes = [], codec = new FirmataSession(bytes => writes.push(bytes));
  codec.configure({'%Q0.0':{pin:2},'%Q0.1':{pin:3},'%Q0.2':{pin:4},'%Q0.3':{pin:14}}, 'uno');
  codec.outputs({'%Q0.0':true});
  writes.length = 0;
  codec.outputs({'%Q0.1':true,'%Q0.3':true});
  assert.deepEqual(writes, [[0x90,8,0],[0x91,64,0]]);
  writes.length = 0;
  codec.stop();
  assert.deepEqual(writes, [[0x90,0,0],[0x91,0,0]]);
});

test('all offered boards and plant components carry guidance; restricted pins remain read-only',()=>{
  const P=require('../public/project'),{CATALOG}=require('../public/plant-engine');
  for(const [id,b] of Object.entries(P.BOARDS)) {
    assert.ok(b.note.length>30,id);
    for(const pin of P.pinsFor(id))assert.match(P.pinDescription(id,pin),/entrada|Entrada/);
    for(const pin of b.inputOnly||[])assert.ok(!P.pinsFor(id,'%Q0.0').includes(pin));
  }
  for(const [type,c] of Object.entries(CATALOG))assert.ok(c.name&&c.description?.length>20,type);
  for(const pin of [0,1,14,15,16])assert.ok(P.pinsFor('leonardo','%Q0.0').includes(pin));
  for(const pin of [17,30])assert.ok(!P.pinsFor('leonardo').includes(pin));
  assert.equal(new Set(P.pinsFor('leonardo').map(pin=>P.physicalPin('leonardo',pin))).size,23);
  assert.equal(diagnosis(new Error('avrdude: stk500_recv(): programmer is not responding')).title,'La placa no entró en modo de carga');
  assert.equal(diagnosis(new Error('Sketch too big')).retry,false);
  assert.match(diagnosis(new Error('checksum SHA-256 mismatch')).action,/integridad/);
});
