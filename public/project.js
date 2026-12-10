(function (root) {
  "use strict";
  // Los comentarios pueden llevar una marca invisible de linaje (ver identity.js): el límite sólo cuenta lo que se ve.
  const MARK_RE = /\u2063[\u200b\u200c\u200d\u2060]*\u2064/g;
  const clipKeepingMark = (text, limit) => {
    const raw = String(text ?? "");
    return raw.replace(MARK_RE, "").slice(0, limit) + (raw.match(MARK_RE) || []).slice(-1).join("");
  };
  const TYPES = {
    contacto_no: ["Contacto NA", "─┤ ├─"],
    contacto_nc: ["Contacto NC", "─┤/├─"],
    bobina: ["Bobina", "─( )─"],
    bobina_set: ["Bobina SET", "─(S)─"],
    bobina_reset: ["Bobina RESET", "─(R)─"],
    temporizador_ton: ["TON · retardo al encender", "[TON]"],
    temporizador_tof: ["TOF · retardo al apagar", "[TOF]"],
    contador_ctu: ["Contador ascendente CTU", "[CTU]"],
    contador_ctd: ["Contador descendente CTD", "[CTD]"],
    temporizador_tp: ["TP · pulso temporizado", "[TP]"],
  };
  // Firmata usa el número GPIO interno de la placa. En las placas Arduino los
  // pines analógicos también tienen número digital (Uno A0 = 14, etc.), por lo
  // que se pueden asignar a señales BOOL sin volver a cargar el firmware.
  // D0/D1 se reservan para el transporte serie.
  const BOARDS = {
    uno: {
      name: "Arduino Uno R3 / compatible",
      chip: "ATmega328P",
      digital: 14,
      analog: 6,
      analogPins: [14, 15, 16, 17, 18, 19],
      note: "Uno R3 / ATmega328P: D2–D13 y A0–A5 son E/S digitales de 5 V. D0/D1 se reservan para serie. A0 equivale a D14. No uses este perfil para Uno R4.",
      voltage: 5,
      url: "https://docs.arduino.cc/hardware/uno-rev3/",
    },
    nano: {
      name: "Arduino Nano clásico / compatible",
      chip: "ATmega328P",
      digital: 14,
      analog: 8,
      analogPins: [14, 15, 16, 17, 18, 19, 20, 21],
      inputOnly: [20, 21],
      // A6/A7 del ATmega328P no tienen E/S digital: Firmata los publica
      // como canales ANALOG (6 y 7). Se mantienen como entradas BOOL por
      // umbral para que puedan participar en contactos Ladder.
      analogOnly: [20, 21],
      note: "Nano clásico / ATmega328P: D2–D13 y A0–A5 son E/S digitales de 5 V. A6/A7 sólo leen tensión por umbral (512/1023), sin pull-up interno y nunca como salidas. D0/D1 reservados. No corresponde a Nano Every ni Nano ESP32.",
      voltage: 5,
      url: "https://docs.arduino.cc/hardware/nano/",
    },
    mega: {
      name: "Arduino Mega 2560 / compatible",
      chip: "ATmega2560",
      digital: 54,
      analog: 16,
      analogPins: Array.from({ length: 16 }, (_, i) => 54 + i),
      note: "Mega 2560: D2–D53 y A0–A15 son E/S digitales de 5 V. A0 equivale a D54. D0/D1 quedan reservados para serie. Las direcciones %I/%Q son variables lógicas, no números de pin.",
      voltage: 5,
      url: "https://docs.arduino.cc/hardware/mega-2560/",
    },
  };
  // GPIO numbers, never connector positions. Conservative exposed pins only.
  Object.assign(BOARDS, {
    uno_r4_wifi: {
      name: "Arduino UNO R4 WiFi",
      chip: "Renesas RA4M1 + ESP32-S3",
      digital: 20, analog: 6, ram: 32768,
      pins: Array.from({length:20},(_,i)=>i),
      analogPins: [14,15,16,17,18,19], voltage: 5,
      wireless: "Wi-Fi / Bluetooth",
      note: "UNO R4 WiFi: D0–D13 y A0–A5 son E/S de 5 V del RA4M1. A0 equivale a D14. La conexión USB usa el puente interno; D0/D1 están libres. El módulo ESP32-S3, la matriz y sus conexiones internas no se asignan como GPIO. CodeGO controla esta placa por USB, no por Wi-Fi.",
      url: "https://docs.arduino.cc/hardware/uno-r4-wifi/",
    },
    nano_esp32: {
      name: "Arduino Nano ESP32",
      chip: "ESP32-S3 · NORA-W106",
      digital: 25, analog: 8, ram: 327680,
      pins: [...Array.from({length:14},(_,i)=>i),...Array.from({length:8},(_,i)=>17+i)],
      analogPins: [17,18,19,20,21,22,23,24], voltage: 3.3,
      gpio: {0:44,1:43,2:5,3:6,4:7,5:8,6:9,7:10,8:17,9:18,10:21,11:38,12:47,13:48,17:1,18:2,19:3,20:4,21:11,22:12,23:13,24:14},
      wireless: "Wi-Fi / Bluetooth LE",
      note: "Nano ESP32: utiliza las etiquetas D0–D13 y A0–A7, no el número GPIO del ESP32-S3. A0 usa la referencia 17 y D2 corresponde a GPIO5. El puente CodeGO conserva estas etiquetas en ambos modos de numeración del IDE. Los pines 14–16 del núcleo son LED RGB internos y quedan reservados. Señales de 3.3 V; control CodeGO por USB.",
      url: "https://docs.arduino.cc/hardware/nano-esp32/",
    },
    nano_every: {
      name: "Arduino Nano Every",
      chip: "ATmega4809",
      digital: 22, analog: 8, ram: 6144,
      pins: Array.from({length:22},(_,i)=>i),
      analogPins: [14,15,16,17,18,19,20,21], voltage: 5,
      note: "Nano Every / ATmega4809: D0–D13 y A0–A7 admiten entrada y salida digital de 5 V, también A6/A7. El puente USB interno usa otra UART: D0/D1 están disponibles. No utiliza el firmware ni el bootloader del Nano clásico. No tiene Wi-Fi integrado.",
      url: "https://docs.arduino.cc/hardware/nano-every/",
    },
    nano_33_iot: {
      name: "Arduino Nano 33 IoT",
      chip: "SAMD21 + NINA-W102",
      digital: 22, analog: 8, ram: 32768,
      pins: Array.from({length:22},(_,i)=>i),
      analogPins: [14,15,16,17,18,19,20,21], voltage: 3.3,
      wireless: "Wi-Fi / Bluetooth LE",
      note: "Nano 33 IoT: D0–D13 y A0–A7 admiten E/S digitales de 3.3 V. USB nativo; D0/D1 están disponibles. Se excluyen las conexiones internas del módulo NINA y del USB. No es Nano clásico ni Nano 33 BLE. CodeGO usa USB; el módulo inalámbrico no constituye una conexión Wi-Fi con la aplicación.",
      url: "https://docs.arduino.cc/hardware/nano-33-iot/",
    },
    nano_rp2040_connect: {
      name: "Arduino Nano RP2040 Connect",
      chip: "RP2040 + NINA-W102",
      digital: 20, analog: 8, ram: 270336,
      pins: Array.from({length:20},(_,i)=>i),
      analogPins: [14,15,16,17,18,19], voltage: 3.3,
      wireless: "Wi-Fi / Bluetooth LE",
      note: "Nano RP2040 Connect: referencias D0–D13 y A0–A5 de 3.3 V del conector Nano, no números GP de Pico. A4/A5 se usan aquí como digitales del RP2040. A6/A7 dependen del módulo NINA y no se ofrecen como GPIO directo. Se excluyen LED RGB, IMU, micrófono y conexiones NINA internas. Control CodeGO por USB nativo, no por Wi-Fi.",
      url: "https://docs.arduino.cc/hardware/nano-rp2040-connect/",
    },
    mkr_wifi_1010: {
      name: "Arduino MKR WiFi 1010",
      chip: "SAMD21 + NINA-W102",
      digital: 22, analog: 7, ram: 32768,
      pins: Array.from({length:22},(_,i)=>i),
      analogPins: [15,16,17,18,19,20,21], voltage: 3.3,
      wireless: "Wi-Fi / Bluetooth LE",
      note: "MKR WiFi 1010: D0–D14 y A0–A6 son E/S digitales de 3.3 V. A0 equivale a la referencia 15; no usa el mapa de Uno/Nano. USB nativo; los pines de UART D13/D14 están libres. Las conexiones internas NINA, USB y alimentación no se asignan. CodeGO se conecta por USB, no por Wi-Fi.",
      url: "https://docs.arduino.cc/hardware/mkr-wifi-1010/",
    },
    esp32: {
      name: "ESP32 DevKit · WROOM-32",
      chip: "ESP32",
      pinPrefix: "GPIO ",
      digital: 40,
      analog: 16,
      voltage: 3.3,
      pins: [
        4, 13, 14, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36,
        39,
      ],
      inputOnly: [34, 35, 36, 39],
      note: "GPIO 34–39 solo entrada. Se excluyen flash, serie y arranque. Requiere firmware Firmata compatible con ESP32; StandardFirmata AVR no sirve.",
      url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html",
    },
    pico: {
      name: "Raspberry Pi Pico · RP2040",
      chip: "RP2040",
      pinPrefix: "GP",
      digital: 29,
      analog: 3,
      voltage: 3.3,
      pins: [...Array.from({ length: 23 }, (_, i) => i), 26, 27, 28],
      note: "Numeración GP, no posición del conector. USB CDC con firmware Firmata compatible. Una Raspberry Pi con Linux es un equipo puente, no esta placa.",
      url: "https://www.raspberrypi.com/documentation/microcontrollers/pico-series.html",
    },
    leonardo: {
      name: "Arduino Leonardo",
      chip: "ATmega32U4",
      digital: 14,
      pins: [...Array.from({length:17},(_,i)=>i), ...Array.from({length:12},(_,i)=>18+i)],
      analog: 12,
      analogPins: Array.from({ length: 12 }, (_, i) => 18 + i),
      aliases: { 24: 4, 25: 6, 26: 8, 27: 9, 28: 10, 29: 12 },
      note: "Leonardo / ATmega32U4: D0/D1 están libres porque la comunicación usa USB nativo. D14/D15/D16 corresponden a MISO/SCK/MOSI del conector ICSP. A0–A5 son adicionales; A6–A11 comparten D4/D6/D8/D9/D10/D12. D17/D30 se reservan a LED USB internos. La carga puede cambiar el puerto USB. Señales de 5 V.",
      voltage: 5,
      url: "https://docs.arduino.cc/hardware/leonardo/",
    },
  });
  function pinsFor(boardId, address = "%I0.0") {
    const b = BOARDS[boardId];
    if (!b) return [];
    const digital = b.pins || Array.from({ length: b.digital - 2 }, (_, i) => i + 2);
    const physical = [...new Set([...digital, ...(b.analogPins || [])])];
    return physical.filter((p) => !address.startsWith("%Q") || !b.inputOnly?.includes(p));
  }
  function pinLabel(boardId, pin) {
    const b = BOARDS[boardId];
    if (!b || pin == null) return "—";
    if (b.pinPrefix) return `${b.pinPrefix}${pin}`;
    const analogIndex = (b.analogPins || []).indexOf(Number(pin));
    if (analogIndex >= 0) return `A${analogIndex}`;
    return `D${pin}`;
  }
  function analogChannel(boardId, pin) {
    const b = BOARDS[boardId];
    const index = b?.analogPins?.indexOf(Number(pin)) ?? -1;
    return index >= 0 ? index : -1;
  }
  function physicalPin(boardId, pin) {
    return BOARDS[boardId]?.aliases?.[pin] ?? pin;
  }
  function pinDescription(boardId, pin) {
    const b=BOARDS[boardId];
    if (!b || !pinsFor(boardId).includes(pin)) return "Reservado o no disponible en este perfil";
    const kind=b.analogOnly?.includes(pin) ? "Sólo entrada analógica por umbral; resistencia externa, sin pull-up" : b.inputOnly?.includes(pin) ? "Sólo entrada digital; resistencia externa, sin pull-up" : "Entrada o salida digital; entrada con pull-up opcional";
    return `${kind} · ${b.voltage} V${b.gpio?.[pin] != null ? ` · GPIO${b.gpio[pin]} del ESP32-S3` : ""}${b.aliases?.[pin] != null ? ` · comparte conexión con D${b.aliases[pin]}` : ""}. Se verificará el modo con el firmware al conectar.`;
  }
  const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const isContact = (type) => type.startsWith("contacto_");
  const MAX_IO_BITS = 128;
  const ioAddress = (type, index) =>
    /^[IQM]$/.test(type) && Number.isInteger(index) && index >= 0 && index < MAX_IO_BITS
      ? `%${type}${Math.floor(index / 8)}.${index % 8}`
      : "";
  const MAX_TIMERS = 64;
  const MAX_COUNTERS = 64;
  const timerAddress = (index) =>
    Number.isInteger(index) && index >= 0 && index < MAX_TIMERS
      ? `T${Math.floor(index / 8) + 1}.${index % 8}`
      : "";
  function timerIndex(value) {
    if (typeof value !== "string") return -1;
    const canonical = /^T([1-8])\.([0-7])$/.exec(value);
    if (canonical)
      return (Number(canonical[1]) - 1) * 8 + Number(canonical[2]);
    // Una compilación intermedia llegó a guardar el primer byte como T0.x.
    // Se migra de forma explícita al primer banco canónico T1.x.
    const legacyDotted = /^T0\.([0-7])$/.exec(value);
    if (legacyDotted) return Number(legacyDotted[1]);
    const legacy = /^T(0|[1-9]\d*)$/.exec(value);
    const index = legacy ? Number(legacy[1]) : -1;
    return index >= 0 && index < MAX_TIMERS ? index : -1;
  }
  const canonicalAddress = (value) => {
    const index = timerIndex(value);
    return index >= 0 ? timerAddress(index) : value;
  };
  const addressOK = (value) =>
    typeof value === "string" &&
    (/^%[IQM](?:[0-9]|1[0-5])\.[0-7]$/.test(value) ||
      timerIndex(value) >= 0 ||
      /^C(?:[0-9]|[1-5][0-9]|6[0-3])$/.test(value));
  // Electrical bias and logical polarity are separate. Both USB transports and
  // autonomous export use this contract; HIGH does not imply an internal pull-up.
  const INPUT_WIRING = {
    "pullup-low": { pullup: true, activeLow: true, label: "A GND · activo LOW · pull-up interno", description: "Pulsador entre pin y GND. Pull-up interno: suelto = 0, pulsado = 1." },
    "external-high": { pullup: false, activeLow: false, label: "A positivo · activo HIGH · pull-down externo", description: "Pulsador entre pin y positivo de la placa; resistencia de 10 kΩ entre pin y GND. Sin pull-up interno: suelto = 0, pulsado = 1." },
    "external-low": { pullup: false, activeLow: true, label: "LOW = 1 · polarización externa", description: "Sin pull-up interno. El circuito externo debe mantener el pin HIGH en reposo; LOW activa la referencia." },
    "pullup-high": { pullup: true, activeLow: false, label: "Avanzado · HIGH = 1 con pull-up interno", description: "El pull-up mantiene HIGH = 1 si el circuito está abierto. Para contactos a GND con lógica inversa; para pulsar a positivo elige «A positivo»." },
  };
  function inputWiring(wiring) {
    return INPUT_WIRING[wiring || "pullup-low"];
  }
  const MAX_DEVICES = 8;
  const I2C_BOARDS = {uno:{sda:18,scl:19,code:1},nano:{sda:18,scl:19,code:2},mega:{sda:20,scl:21,code:3},leonardo:{sda:2,scl:3,code:4}};
  const networkMode = p => p.network?.mode || "usb";
  const deviceId = symbol => symbol?.device || "main";
  function devicesOf(p) {
    const list = p.devices == null ? [{id:"main",name:"Placa 1",board:p.board || "uno"}] : p.devices;
    if (!Array.isArray(list) || !list.length || list.length > MAX_DEVICES)
      throw new Error(`Configura entre 1 y ${MAX_DEVICES} placas.`);
    const ids = new Set(), names = new Set(), addresses=new Set();
    return list.map((d,i) => {
      if (!d || !/^[a-z][a-z0-9_-]{0,31}$/.test(d.id) || ids.has(d.id) || (i===0 ? d.id!=="main" : d.id==="main"))
        throw new Error("Cada placa necesita un identificador único; la primera es main.");
      const board = i===0 ? p.board || d.board || "uno" : d.board;
      if (!Object.hasOwn(BOARDS,board)) throw new Error("Selecciona el modelo exacto de cada placa.");
      const name = String(d.name || `Placa ${i+1}`).trim();
      if (!name || name.length>40 || names.has(name.normalize('NFKC').toLocaleLowerCase('es')))
        throw new Error("Usa nombres de placa diferentes, de 1 a 40 caracteres.");
      ids.add(d.id);names.add(name.normalize('NFKC').toLocaleLowerCase('es'));
      let address=d.i2cAddress;
      if(i&&networkMode(p)==='i2c'){
        address??=Array.from({length:7},(_,n)=>17+n).find(n=>!addresses.has(n)&&!list.some(other=>other!==d&&other.i2cAddress===n));
        if(!Number.isInteger(address)||address<17||address>23||addresses.has(address))throw new Error('Cada secundaria I²C necesita una dirección distinta entre 17 y 23.');
        addresses.add(address);
      }
      return {id:d.id,name,board,...(i&&address!=null?{i2cAddress:address}:{})};
    });
  }
  function deviceFor(p,symbol) {
    const id = typeof symbol==='string' ? deviceId(p.tablaMapeo?.[symbol]) : deviceId(symbol);
    const d = devicesOf(p).find(d=>d.id===id);
    if (!d) throw new Error(`La placa ${id} ya no existe. Reasigna sus señales antes de eliminarla.`);
    return d;
  }
  function mappingForDevice(p,id) {
    return Object.fromEntries(Object.entries(p.tablaMapeo).filter(([,s])=>deviceId(s)===id));
  }
  function ioProject(p) {
    // USB configuration needs the symbol table, not images or Ladder source.
    return {board:p.board,...(p.devices?{devices:p.devices}:{}),...(p.network?{network:p.network}:{}),tablaMapeo:p.tablaMapeo,rungs:[],plant:[]};
  }
  function validateNetwork(p){
    if(!['usb','i2c'].includes(networkMode(p)))throw new Error('Modo de comunicación no válido.');
    if(networkMode(p)!=='i2c')return;
    const ds=devicesOf(p);if(ds.length<2)throw new Error('Añade una secundaria para usar un único USB con I²C.');
    for(const d of ds)if(!I2C_BOARDS[d.board])throw new Error(`${d.name}: I²C admite Uno/Nano clásicos, Mega 2560 y Leonardo de 5 V. Este modelo conserva USB independiente.`);
  }
  function projectPinsFor(p,address,owner='main'){
    const d=deviceFor(p,{device:owner}),bus=networkMode(p)==='i2c'?I2C_BOARDS[d.board]:null;
    return pinsFor(d.board,address).filter(pin=>!bus||![bus.sda,bus.scl].includes(physicalPin(d.board,pin)));
  }
  function firmwareRole(p,id){
    if(networkMode(p)!=='i2c')return {role:'usb'};
    validateNetwork(p);const d=devicesOf(p).find(d=>d.id===id);if(!d)throw new Error('Placa desconocida.');
    return id==='main'?{role:'gateway'}:{role:'node',address:d.i2cAddress};
  }
  function firmwarePrefix(board,role={role:'usb'}){
    if(!['usb','gateway','node'].includes(role.role)||role.role!=='usb'&&!I2C_BOARDS[board]||role.role==='node'&&(!Number.isInteger(role.address)||role.address<17||role.address>23))throw new Error('Rol I²C o dirección no compatibles.');
    return role.role==='usb'?'':`#define CODEGO_NETWORK_ROLE ${role.role==='gateway'?1:2}\n${role.role==='node'?`#define CODEGO_NODE_ADDRESS ${role.address}\n`:''}`;
  }
  function pinBinding(p,a) {
    const s=p.tablaMapeo[a];if(s?.pin==null)return "Sin pin";
    const d=deviceFor(p,s);return `${devicesOf(p).length>1 ? d.name+' · ' : ''}${pinLabel(d.board,s.pin)}`;
  }
  function deviceVisual(p,device) {
    const devices=devicesOf(p),index=devices.findIndex(d=>d.id===device.id);
    const fixed=id=>id==='main'?1:/^board([2-8])$/.test(id)?Number(id.slice(5)):null;
    const taken=new Set(devices.map(d=>fixed(d.id)).filter(n=>n!=null));
    const remaining=Array.from({length:MAX_DEVICES},(_,i)=>i+1).filter(n=>!taken.has(n));
    const n=fixed(device.id)||remaining[devices.slice(0,index).filter(d=>!fixed(d.id)).length];
    const colors=['#2347d9','#08778b','#7540c5','#9f3373','#986000','#21734b','#88563b','#42536c'];
    return {number:String(n).padStart(2,'0'),color:colors[(n-1)%colors.length],label:`${String(n).padStart(2,'0')} · ${device.name}`};
  }
  function validateMapping(mapping, boardId, devices, network) {
    if (typeof boardId !== "string" || !Object.hasOwn(BOARDS, boardId))
      throw new Error("Selecciona una placa compatible.");
    if (!mapping || typeof mapping !== "object" || Array.isArray(mapping))
      throw new Error("La tabla de símbolos no es válida.");
    const used = new Set();
    const topology = {board:boardId,devices,network,tablaMapeo:mapping};
    devicesOf(topology);
    validateNetwork(topology);
    for (const [address, symbol] of Object.entries(mapping)) {
      if (!addressOK(address) || !symbol || typeof symbol.nombre !== "string")
        throw new Error(`Símbolo no válido: ${address}`);
      if (symbol.nombre.length > 80)
        throw new Error("Los nombres de símbolos admiten hasta 80 caracteres.");
      const device = deviceFor(topology,symbol), profile=BOARDS[device.board];
      if (
        address.startsWith("%I") &&
        symbol.wiring &&
        !Object.hasOwn(INPUT_WIRING, symbol.wiring)
      )
        throw new Error("Cableado de entrada no válido.");
      if (
        profile.inputOnly?.includes(symbol.pin) &&
        symbol.wiring?.startsWith("pullup")
      )
        throw new Error(
          `${device.name} · ${pinLabel(device.board, symbol.pin)} no tiene pull-up interno. Utiliza una resistencia externa.`,
        );
      const pin = symbol.pin;
      if (pin === null || pin === undefined) continue;
      if(networkMode(topology)==='i2c'&&[I2C_BOARDS[device.board].sda,I2C_BOARDS[device.board].scl].includes(physicalPin(device.board,pin)))throw new Error(`${device.name} · ${pinLabel(device.board,pin)} queda reservado para SDA/SCL. Reasigna ${symbol.nombre} a un pin libre; no se cambió tu cableado automáticamente.`);
      if (!/^%[IQ]/.test(address))
        throw new Error(
          `${address} es una variable interna y no admite un pin.`,
        );
      if (!Number.isInteger(pin) || !pinsFor(device.board, address).includes(pin))
        throw new Error(
          `${device.name} · ${pinLabel(device.board, pin)} no está disponible para esta dirección en el perfil seleccionado.`,
        );
      const physical = device.id+":"+physicalPin(device.board, pin);
      if (used.has(physical))
        throw new Error(`${device.name} · ${pinLabel(device.board, pin)} está asignado más de una vez${profile.aliases ? " (A6–A11 comparten conexión física con D4, D6, D8, D9, D10 y D12 en Leonardo)" : ""}.`);
      used.add(physical);
    }
  }
  function referencedAddresses(p) {
    const used = new Set();
    for (const r of p.rungs || []) for (const e of [...(r.elementos || []), ...(r.ramaParalela || [])]) {
      if (addressOK(e.direccion)) used.add(e.direccion);
      if (addressOK(e.resetAddress)) used.add(e.resetAddress);
    }
    for (const o of p.plant || []) for (const [k,a] of Object.entries(o))
      if (/address$/i.test(k) && addressOK(a)) used.add(a);
    return used;
  }
  function synchronizeSymbols(p) {
    p.tablaMapeo ||= {};
    for (const a of referencedAddresses(p)) p.tablaMapeo[a] ||= {
      nombre: a, pin: null, tipo: a.startsWith("%I") ? "DI" : a.startsWith("%Q") ? "DO" : "MEM",
      ...(a.startsWith("%I") ? { wiring: "pullup-low" } : {}), comentario: "",
    };
    for (const r of p.rungs || []) for (const e of [...(r.elementos || []), ...(r.ramaParalela || [])])
      e.tag = p.tablaMapeo[e.direccion]?.nombre || e.direccion;
    return p;
  }
  function validateSymbolNames(table) {
    const names = new Map();
    for (const [a,s] of Object.entries(table)) {
      const name = String(s.nombre || "").trim();
      if (!name || name.length > 80) throw new Error(`${a}: escribe un nombre de 1 a 80 caracteres.`);
      const key = name.normalize("NFKC").toLocaleLowerCase("es");
      if (names.has(key)) throw new Error(`El nombre «${name}» está repetido en ${names.get(key)} y ${a}. Usa nombres diferentes.`);
      names.set(key,a);
    }
  }
  function renameSymbol(p,a,name) {
    a = canonicalAddress(a);
    if (!addressOK(a)) throw new Error("Dirección de variable no válida.");
    name = String(name || "").trim();
    const table = {...p.tablaMapeo, [a]: {...p.tablaMapeo[a], nombre: name, pin: p.tablaMapeo[a]?.pin ?? null}};
    validateSymbolNames(table);
    p.tablaMapeo = table;
    synchronizeSymbols(p);
  }
  function availablePins(table,board,a,devices,ownerId=deviceId(table[a]),network) {
    if (!/^%[IQ]/.test(a)) return [];
    const target=deviceFor({board,devices,tablaMapeo:table},{device:ownerId});
    const taken = new Set(Object.entries(table).filter(([key,s])=>key!==a&&deviceId(s)===ownerId).map(([,s])=>s.pin).filter(v=>v!=null).map(pin=>physicalPin(target.board,pin)));
    return projectPinsFor({board,devices,network},a,ownerId).filter(pin=>!taken.has(physicalPin(target.board,pin)));
  }
  function hardwareSignature(p) {
    const devices=devicesOf(p),multi=devices.length>1;
    return JSON.stringify([multi?devices.map(d=>[d.id,d.board,...(networkMode(p)==='i2c'?[d.i2cAddress||0]:[])]):p.board, Object.entries(p.tablaMapeo).filter(([a,s])=>/^%[IQ]/.test(a)&&s.pin!=null).sort(([a],[b])=>a.localeCompare(b)).map(([a,s])=>[a,s.pin,a.startsWith("%I")?(s.wiring||"pullup-low"):"",...(multi?[deviceId(s)]:[])]),...(networkMode(p)==='i2c'?['i2c']:[])]);
  }
  // Networks follow their visual top-to-bottom order, not the order in which
  // objects were created. Within a network, wires define the dependencies.
  // Used by simulation, validation and the Arduino compiler alike.
  function graphPlan(rung) {
    const nodes = new Map(rung.elementos.map(n => [n.id, n])),
      inputs = new Map(rung.elementos.map(n => [n.id, []])),
      neighbors = new Map(rung.elementos.map(n => [n.id, []])),
      indices = new Map(rung.elementos.map((n, i) => [n.id, i]));
    const compare = (a,b) => (a.y ?? 0)-(b.y ?? 0) || (a.x ?? 0)-(b.x ?? 0) || indices.get(a.id)-indices.get(b.id);
    for (const edge of rung.connections || []) {
      inputs.get(edge.to)?.push(edge.from);
      if (nodes.has(edge.from) && nodes.has(edge.to)) {
        neighbors.get(edge.from).push(edge.to);
        neighbors.get(edge.to).push(edge.from);
      }
    }
    for (const parents of inputs.values()) parents.sort((a,b) =>
      a === "L" ? -1 : b === "L" ? 1 : nodes.has(a) && nodes.has(b) ? compare(nodes.get(a),nodes.get(b)) : 0);
    const assigned = new Set(), ordered = [], done = new Set(), visiting = new Set();
    const visit = id => {
      if (!nodes.has(id) || done.has(id) || visiting.has(id)) return;
      visiting.add(id);
      for (const parent of inputs.get(id)) visit(parent);
      visiting.delete(id);
      done.add(id);
      ordered.push(nodes.get(id));
    };
    for (const first of [...nodes.values()].sort(compare)) {
      if (assigned.has(first.id)) continue;
      const component = [], pending = [first.id];
      assigned.add(first.id);
      while (pending.length) {
        const id = pending.pop();
        component.push(nodes.get(id));
        for (const next of neighbors.get(id)) if (!assigned.has(next)) {
          assigned.add(next); pending.push(next);
        }
      }
      component.sort(compare).forEach(n => visit(n.id));
    }
    return { ordered, inputs };
  }
  function normalizeProject(data) {
    if (
      !data ||
      typeof data !== "object" ||
      !Array.isArray(data.rungs) ||
      data.rungs.length > 256
    )
      throw new Error("El archivo debe contener hasta 256 peldaños.");
    if (
      data.version &&
      !["2.0.0", "3.0.0", "3.1.0", "4.0.0"].includes(data.version)
    )
      throw new Error("Versión de proyecto no compatible.");
    const board = data.board || "uno";
    const network={mode:networkMode(data)},devices = devicesOf({board,devices:data.devices,network});
    const table = data.tablaMapeo || data.tablaSimbolos || {};
    const canonicalKeys = new Map();
    const tablaMapeo = Object.fromEntries(
      Object.entries(table).map(([rawKey, item]) => {
        const key = canonicalAddress(rawKey);
        if (canonicalKeys.has(key))
          throw new Error(
            `${rawKey} y ${canonicalKeys.get(key)} representan la misma referencia ${key}. Conserva una sola entrada en la tabla de variables.`,
          );
        canonicalKeys.set(key, rawKey);
        return [
        key,
        {
          nombre:
            !item?.nombre || item.nombre === rawKey ? key : item.nombre,
          pin: item?.pin ?? null,
          tipo: key.startsWith("%I")
            ? "DI"
            : key.startsWith("%Q")
              ? "DO"
              : "MEM",
          wiring: key.startsWith("%I")
            ? item?.wiring ||
              (BOARDS[deviceFor({board,devices},item).board].inputOnly?.includes(item?.pin)
                ? "external-high"
              : "pullup-low")
            : undefined,
          ...(key.startsWith("%I") &&
          BOARDS[deviceFor({board,devices},item).board].analogOnly?.includes(item?.pin)
            ? { analogOnly: true }
            : {}),
          comentario: clipKeepingMark(item?.comentario, 200),
          ...(item?.device && item.device!=="main" ? {device:item.device}:{}),
        },
      ];}),
    );
    validateMapping(tablaMapeo, board, devices, network);
    validateSymbolNames(tablaMapeo);
    const rungs = data.rungs.map((rung) => {
      const nodeIds = new Map();
      if (!rung || (rung.ramas && rung.ramas.length > 2))
        throw new Error(
          "Se admite una rama de bypass del primer contacto por peldaño.",
        );
      const elements = rung.elementos || rung.ramas?.[0];
      const parallel = rung.ramaParalela || rung.ramas?.[1] || [];
      function parseElements(items, branch) {
        if (
          !Array.isArray(items) ||
          items.length > (rung.freeLayout ? 1024 : 64)
        )
          throw new Error("Un peldaño admite hasta 64 elementos por rama.");
        return items.map((e, index) => {
          const direccion = canonicalAddress(e?.direccion);
          if (!e || !Object.hasOwn(TYPES, e.tipo) || !addressOK(direccion))
            throw new Error(
              `Instrucción ${index + 1}: tipo o dirección Ladder no válido (${e?.direccion || "sin dirección"}).`,
            );
          if (branch && !isContact(e.tipo))
            throw new Error("La rama paralela solo admite contactos.");
          if (
            !rung.connections &&
            !branch &&
            e.tipo.startsWith("bobina") &&
            index !== items.length - 1
          )
            throw new Error(
              "La salida debe ser el último elemento del peldaño.",
            );
          if (e.tipo.startsWith("bobina") && !/^%[QM]/.test(direccion))
            throw new Error("Las bobinas necesitan una dirección %Q o %M.");
          if (e.tipo.startsWith("temporizador") && !/^T/.test(direccion))
            throw new Error(
              "El temporizador necesita una instancia entre T1.0 y T8.7.",
            );
          if (
            e.tipo.startsWith("contador") &&
            !/^C(?:[0-9]|[1-5][0-9]|6[0-3])$/.test(direccion)
          )
            throw new Error("El contador necesita una dirección C0–C63.");
          const presetCount = e.presetCount ?? 5;
          const resetAddress = canonicalAddress(e.resetAddress || "");
          if (
            !Number.isInteger(presetCount) ||
            presetCount < 1 ||
            presetCount > 65535
          )
            throw new Error("La cuenta objetivo debe estar entre 1 y 65535.");
          if (
            resetAddress &&
            (!addressOK(resetAddress) || resetAddress === e.direccion)
          )
            throw new Error("Referencia de reinicio inválida.");
          const presetMs = e.presetMs ?? 3000;
          if (!Number.isInteger(presetMs) || presetMs < 0 || presetMs > 3600000)
            throw new Error("El tiempo debe estar entre 0 y 3600000 ms.");
          if (e.id && (nodeIds.has(e.id) || ["L", "R"].includes(e.id)))
            throw new Error(
              "Identificador de instrucción repetido o reservado.",
            );
          const id = uid();
          if (e.id) nodeIds.set(e.id, id);
          return {
            id,
            x: Math.max(0, Math.min(20000, Number(e.x) || 0)),
            y: Math.max(0, Math.min(20000, Number(e.y) || 0)),
            tipo: e.tipo,
            direccion,
            tag: String(e.tag || "").slice(0, 80),
            presetMs,
            presetCount,
            resetAddress,
          };
        });
      }
      const elementos = parseElements(elements, false);
      if (parallel.length && (!elementos[0] || !isContact(elementos[0].tipo)))
        throw new Error("La rama paralela necesita un contacto principal.");
      let connections;
      if (rung.connections) {
        if (parallel.length)
          throw new Error(
            "El cableado libre no admite una rama paralela implícita.",
          );
        if (
          !Array.isArray(rung.connections) ||
          rung.connections.length > (rung.freeLayout ? 4096 : 256)
        )
          throw new Error("Cableado inválido.");
        connections = rung.connections.map((c) => {
          if (
            !c ||
            (!["L", "R"].includes(c.from) && !nodeIds.has(c.from)) ||
            (!["L", "R"].includes(c.to) && !nodeIds.has(c.to))
          )
            throw new Error("Cable con terminal inexistente.");
          return {
            from: nodeIds.get(c.from) || c.from,
            to: nodeIds.get(c.to) || c.to,
          };
        });
      }
      return {
        ...(connections ? { connections } : {}),
        id: uid(),
        freeLayout: Boolean(rung.freeLayout),
        comentario: clipKeepingMark(rung.comentario || "Nuevo peldaño", 240),
        elementos,
        ramaParalela: parseElements(parallel, true),
      };
    });
    const plantSchema =
      typeof module !== "undefined" && module.exports
        ? require("./plant-engine.js")
        : root.LadderPlant;
    const cleanPlant = plantSchema.normalize(
      (data.plant || []).map((object) =>
        Object.fromEntries(
          Object.entries(object).map(([key, value]) => [
            key,
            /address$/i.test(key) ? canonicalAddress(value) : value,
          ]),
        ),
      ),
    );
    const recreation = (typeof module !== "undefined" && module.exports ? require("./arcade-model") : root.LadderArcade)?.settings(data.recreation) || null;
    if (recreation?.game === 'palmbeat') {
      const beat = typeof module !== 'undefined' && module.exports ? require('./palm-beat-model') : root.PalmBeat;
      beat.ensurePairControls({recreation,tablaMapeo});
    }
    synchronizeSymbols({tablaMapeo,rungs,plant:cleanPlant});
    // Huella de autoría (opcional): se conserva con su forma validada; su integridad la comprueba Identity.verify.
    const huella = (typeof module !== "undefined" && module.exports ? require("./identity") : root.Identity)?.clean(data.huella) || null;
    const background =
      typeof data.background === "string" &&
      /^data:image\/(png|jpeg|webp);base64,/.test(data.background) &&
      data.background.length < 3000000
        ? data.background
        : "";
    const normalized = {
      version: "4.0.0",
      workspace: Object.fromEntries(
        ["plantWidth", "plantHeight", "ladderWidth", "ladderHeight"].map(
          (k) => [
            k,
            Math.min(
              20000,
              Math.max(
                400,
                Number(data.workspace?.[k]) ||
                  {
                    plantWidth: 1200,
                    plantHeight: 720,
                    ladderWidth: 1000,
                    ladderHeight: 800,
                  }[k],
              ),
            ),
          ],
        ),
      ),
      rails: {
        left: Math.max(12, Math.min(19000, Number(data.rails?.left) || 24)),
        right: Math.max(
          Math.max(12, Math.min(19000, Number(data.rails?.left) || 24)) + 32,
          Math.min(20000, Number(data.rails?.right) || 976),
        ),
      },
      nombre: String(data.nombre || "Mi proyecto").slice(0, 80),
      board,
      ...(data.network?{network}:{}),
      ...(data.devices ? {devices}:{}),
      tablaMapeo,
      rungs,
      plant: cleanPlant,
      recreation,
      ...(huella ? { huella } : {}),
      background,
      ladderBackground:
        typeof data.ladderBackground === "string" &&
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(
          data.ladderBackground,
        ) &&
        data.ladderBackground.length < 3000000
          ? data.ladderBackground
          : "",
      arduino: {
        includes: String(data.arduino?.includes || "").slice(0, 2000),
        declarations: String(data.arduino?.declarations || "").slice(0, 20000),
        setup: String(data.arduino?.setup || "").slice(0, 20000),
        loop: String(data.arduino?.loop || "").slice(0, 20000),
      },
    };
    if(normalized.recreation?.game==='palmbeat'&&normalized.recreation.palmBeat?.combinedPiston){
      const beat=typeof module!=='undefined'&&module.exports?require('./palm-beat-model'):root.PalmBeat;
      beat.ensureCombinedPiston(normalized);
      validateSymbolNames(normalized.tablaMapeo);
    }
    return normalized;
  }
  const api = {
    TYPES,
    BOARDS,
    MAX_TIMERS,
    MAX_COUNTERS,
    MAX_IO_BITS,
    ioAddress,
    timerAddress,
    timerIndex,
    canonicalAddress,
    pinsFor,
    pinLabel,
    analogChannel,
    uid,
    isContact,
    addressOK,
    validateMapping,
    normalizeProject, referencedAddresses, synchronizeSymbols, validateSymbolNames, renameSymbol, availablePins, hardwareSignature,
    graphPlan,
    physicalPin, pinDescription,
    INPUT_WIRING, inputWiring,
    MAX_DEVICES, devicesOf, deviceId, deviceFor, mappingForDevice, pinBinding, ioProject, deviceVisual,
    I2C_BOARDS, networkMode, validateNetwork, projectPinsFor, firmwareRole, firmwarePrefix,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LadderProject = api;
})(globalThis);
