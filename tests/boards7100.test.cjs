const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../public/project'),Palm=require('../public/palm-beat-model'),Owner=require('../scripts/palm-beat-owner.cjs'),Export=require('../public/arduino-export'),{FirmataSession}=require('../public/firmata'),{BOARD_TARGETS}=require('../scripts/arduino-provisioner.cjs');
const expected={uno_r4_wifi:{count:20,a0:14,voltage:5,core:'arduino:renesas_uno'},nano_esp32:{count:22,a0:17,voltage:3.3,core:'arduino:esp32'},nano_every:{count:22,a0:14,voltage:5,core:'arduino:megaavr'},nano_33_iot:{count:22,a0:14,voltage:3.3,core:'arduino:samd'},nano_rp2040_connect:{count:20,a0:14,voltage:3.3,core:'arduino:mbed_nano'},mkr_wifi_1010:{count:22,a0:15,voltage:3.3,core:'arduino:samd'}};
for(const [board,v]of Object.entries(expected))test(`${board}: headers, voltage, core, occupied pins and physical protocol`,()=>{
 const b=P.BOARDS[board];assert.equal(P.pinsFor(board).length,v.count);assert.equal(b.analogPins[0],v.a0);assert.equal(b.voltage,v.voltage);assert.equal(BOARD_TARGETS[board].core,v.core);assert.equal(P.pinLabel(board,v.a0),'A0');
 assert.ok(b.note.includes('USB'));assert.ok(P.pinsFor(board).includes(0));
 const p=Owner.buildOwnerProject({players:2});p.board=board;for(const s of Object.values(p.tablaMapeo))s.pin=null;
 p.tablaMapeo['%I1.6']={nombre:'SENSOR_PROPIO',pin:v.a0,tipo:'DI',wiring:'pullup-low'};
 const {table,unassigned}=Palm.proposeHardwareMapping(p,P);assert.deepEqual(unassigned,[]);assert.equal(table['%I1.6'].pin,v.a0);P.validateMapping(table,board);assert.ok(!P.availablePins(table,board,'%Q0.4').includes(v.a0));
 const writes=[],events=[],codec=new FirmataSession(b=>writes.push(b),(a,v)=>events.push([a,v]));codec.capabilities=Array.from({length:128},(_,pin)=>P.pinsFor(board).includes(pin)?[0,1,11]:[]);codec.configure(table,board);
 codec.receive([0x90|(v.a0>>3),0,0]);assert.ok(events.some(([a,v])=>a==='%I1.6'&&v));
 assert.ok(writes.some(b=>b[0]===0xf4&&b[1]===v.a0&&b[2]===11));
 const restored=P.normalizeProject({...p,tablaMapeo:table});assert.equal(restored.board,board);assert.equal(restored.tablaMapeo['%I1.6'].pin,v.a0);assert.equal(Export.analyze(restored).boardRam,b.ram);
});
test('Nano Every A6/A7 are digital; RP2040 Connect never exposes internal NINA/IMU pins as A6/A7',()=>{
 for(const pin of [20,21]){assert.ok(P.pinsFor('nano_every','%Q0.0').includes(pin));assert.equal(new FirmataSession(()=>{}).mode('%I0.0',{pin,wiring:'pullup-low'},'nano_every'),11);assert.ok(!P.pinsFor('nano_rp2040_connect').includes(pin));}
 for(const pin of [20,21,22,23,24,25,26,27,28,29])assert.ok(!P.pinsFor('nano_rp2040_connect').includes(pin));
});
test('Nano ESP32 skips RGB pins and exports named connector constants in both numbering modes',()=>{
 for(const pin of [14,15,16])assert.ok(!P.pinsFor('nano_esp32').includes(pin));
 assert.equal(P.BOARDS.nano_esp32.gpio[2],5);assert.equal(P.BOARDS.nano_esp32.gpio[17],1);assert.equal(P.pinLabel('nano_esp32',24),'A7');
 const p=P.normalizeProject({board:'nano_esp32',tablaMapeo:{'%I0.0':{nombre:'ENTRADA',pin:24,wiring:'pullup-low'},'%Q0.0':{nombre:'SALIDA',pin:2}},rungs:[{elementos:[{tipo:'contacto_no',direccion:'%I0.0'},{tipo:'bobina',direccion:'%Q0.0'}],ramaParalela:[]}],plant:[]});
 const code=Export.generate(p);assert.match(code,/pinMode\(A7, INPUT_PULLUP\)/);assert.match(code,/digitalRead\(A7\)/);assert.match(code,/digitalWrite\(D2,/);assert.doesNotMatch(code,/digitalWrite\(2,/);
});
