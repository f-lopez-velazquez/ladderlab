// Lecciones modelo escritas a mano (no se regeneran con Gemini).
  plant.tank = {
    title: 'Depósito: llenar, medir y vaciar',
    what: 'Almacena líquido, mide su nivel con dos sensores (L y H) y avisa si se derrama.',
    how: [
      'El líquido entra por la boca lateral o por la de arriba; sale por la boca inferior derecha.',
      'Los sensores L y H cambian de valor cuando el líquido sube o baja por su altura.',
      'La válvula de desagüe saca líquido por abajo; si no hay tubería enlazada, cae al piso.',
    ],
    warn: ['Si la bomba sigue trabajando con el depósito lleno, el líquido se derrama y se pierde.'],
    duration: 18,
    scene: [
      { id: 'sw', type: 'switch', x: 14, y: 4, w: 70, h: 80, label: 'Llenar', address: '%I0.0' },
      { id: 'sw2', type: 'switch', x: 110, y: 4, w: 70, h: 80, label: 'Vaciar', address: '%I0.1' },
      { id: 'src', type: 'water_source', x: 10, y: 120, w: 112, h: 100, label: 'Fuente', fluid: 'water' },
      { id: 'pump', type: 'pump', x: 150, y: 140, w: 96, h: 72, label: 'Bomba', address: '%Q0.0', rate: 12 },
      { id: 'tk', type: 'tank', x: 330, y: 20, w: 170, h: 238, label: 'Depósito', capacity: 100, level: 8, low: 20, high: 80, lowAddress: '%I0.3', highAddress: '%I0.2', reverseAddress: '%Q0.1', rate: 14 },
    ],
    dock: [['pump', 'out', 'tk', 'in'], ['src', 'out', 'pump', 'in']],
    program: [
      { out: '%Q0.0', terms: [['%I0.0', '!%I0.2']] },
      { out: '%Q0.1', terms: [['%I0.1']] },
    ],
    timeline: [
      { at: 0, say: 'Este es un depósito casi vacío. Los marcadores L y H indican dos niveles.', focus: 'tk' },
      { at: 1, act: { toggle: 'sw' }, say: 'Activamos la bomba: el líquido entra por la boca lateral y el nivel sube.', focus: 'pump' },
      { at: 5, say: 'Al pasar por L y por H los sensores cambian de valor; así el control sabe cuánto hay.', focus: 'tk' },
      { at: 8, say: 'Al llegar a H la bomba se detiene. Si siguiera, el depósito se derramaría.', focus: 'tk' },
      { at: 10, acts: [{ toggleOff: 'sw' }, { toggle: 'sw2' }], say: 'Apagamos el llenado y abrimos el desagüe: el líquido sale por abajo y cae al piso.', focus: 'tk' },
      { at: 16, act: { toggleOff: 'sw2' }, say: 'Cerramos el desagüe. El nivel se queda donde está.', focus: 'tk' },
    ],
    checks: [
      { at: 9, obj: 'tk', key: 'pct', op: '>=', value: 79 },
      { at: 15.5, obj: 'tk', key: 'pct', op: '<=', value: 20 },
    ],
  };

  ladder.contacto_no = {
    title: 'Contacto normalmente abierto',
    what: 'Deja pasar la corriente cuando su señal vale 1; si vale 0, la corta.',
    how: [
      'Se coloca a la izquierda de la bobina que quieres gobernar.',
      'Su dirección apunta a una entrada (%I), una salida (%Q) o una marca (%M).',
      'Varios contactos en serie piden que TODOS se cumplan; en paralelo basta UNO.',
    ],
    warn: ['Un contacto no «recuerda»: en cuanto su señal vuelve a 0, deja de conducir.'],
    duration: 10,
    scene: [
      { id: 'sw', type: 'switch', x: 40, y: 80, w: 90, h: 100, label: 'Orden %I0.0', address: '%I0.0' },
      { id: 'lamp', type: 'lamp', x: 440, y: 80, w: 90, h: 100, label: 'Piloto %Q0.0', address: '%Q0.0' },
    ],
    program: [{ out: '%Q0.0', terms: [['%I0.0']] }],
    watch: [{ label: 'Orden %I0.0', address: '%I0.0' }, { label: 'Piloto %Q0.0', address: '%Q0.0' }],
    timeline: [
      { at: 0, say: 'La orden vale 0: el contacto no conduce y el piloto está apagado.', focus: 'sw' },
      { at: 2, act: { toggle: 'sw' }, say: 'La orden pasa a 1: el contacto conduce y la bobina enciende el piloto.', focus: 'lamp' },
      { at: 6, act: { toggleOff: 'sw' }, say: 'La orden vuelve a 0: el contacto corta y el piloto se apaga de inmediato.', focus: 'sw' },
    ],
    checks: [
      { at: 3, sig: '%Q0.0', value: true },
      { at: 8, sig: '%Q0.0', value: false },
    ],
  };
