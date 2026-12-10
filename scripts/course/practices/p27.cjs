/* P27 · Estacionamiento de cuatro cajones con barrera. Programa de referencia PRIVADO: sirve para probar que el reto es realizable. */
const T = (id, title, say, act, expect, within, ok, fail, note, avoid, more = {}) => ({ id, title, say, act, expect, within, ok, fail, note, avoid, ...more });

module.exports = {
  id: 27,
  title: 'Estacionamiento de cuatro cajones con barrera',
  level: 'Maestría',
  time: 150,
  scenario: 'Un edificio de oficinas tiene cuatro cajones. Una barrera deja entrar autos sólo si hay lugar, otra los deja salir y un letrero avisa cuando está lleno.',
  objective: 'Lleva la cuenta de los cuatro cajones y abre cada barrera sólo cuando toca, sin que las dos estén abiertas a la vez.',
  goals: [
    'Cuando un auto espera para entrar y hay cajón libre, la barrera de entrada abre; al pasar el auto se ocupa el primer cajón libre.',
    'Cuando un auto espera para salir, la barrera de salida abre; al pasar se libera el último cajón ocupado.',
    'Con los cuatro cajones ocupados el letrero indica LLENO y la barrera de entrada no abre, aunque un auto la espere.',
    'Cada barrera se cierra sola unos segundos después de que el auto pasó, con el aviso sonando mientras baja.',
    'Las dos barreras nunca se abren a la vez, y el paro de emergencia detiene cualquier movimiento.',
  ],
  concepts: ['Registro de cuatro cajones', 'Flanco de bajada', 'Barreras enclavadas'],
  roles: {
    AUTO_ENTRA: 'Selector que simula un auto esperando frente a la barrera de entrada: vale 1 mientras el auto está ahí.',
    AUTO_SALE: 'Selector que simula un auto esperando frente a la barrera de salida: vale 1 mientras el auto está ahí.',
    PARO: 'Pulsador rojo de paro con contacto normalmente cerrado: vale 1 en reposo y 0 cuando lo aprietas.',
    EMERG: 'Seta de paro de emergencia con contacto normalmente cerrado: vale 1 en reposo y 0 cuando está pulsada.',
    BARRERA_ENTRADA: 'Orden de abrir la barrera de entrada (motor del portón).',
    CIERRA_ENTRADA: 'Orden de cerrar la barrera de entrada.',
    FC_ENT_CERRADA: 'Sensor que detecta cuando la barrera de entrada llegó hasta abajo (cerrada).',
    FC_ENT_ABIERTA: 'Sensor que detecta cuando la barrera de entrada llegó hasta arriba (abierta).',
    BARRERA_SALIDA: 'Orden de abrir la barrera de salida (motor del portón).',
    CIERRA_SALIDA: 'Orden de cerrar la barrera de salida.',
    FC_SAL_CERRADA: 'Sensor que detecta cuando la barrera de salida llegó hasta abajo (cerrada).',
    FC_SAL_ABIERTA: 'Sensor que detecta cuando la barrera de salida llegó hasta arriba (abierta).',
    CAJON_1: 'Piloto del cajón 1: encendido cuando está ocupado.',
    CAJON_2: 'Piloto del cajón 2: encendido cuando está ocupado.',
    CAJON_3: 'Piloto del cajón 3: encendido cuando está ocupado.',
    CAJON_4: 'Piloto del cajón 4: encendido cuando está ocupado.',
    LETRERO: 'Letrero de la entrada: la luz roja avisa LLENO y la verde avisa que hay lugar.',
    LETRERO_LIBRE: 'Luz verde del letrero: indica que todavía hay lugar en el estacionamiento.',
    AVISO: 'Sirena que suena mientras una barrera baja para que nadie se acerque.',
  },
  hints: [
    'Cada cajón es un «sí o no» que el programa debe recordar. Piensa cuándo se ocupa el primero libre y cuándo se libera el último ocupado, y en qué orden se revisan.',
    'El auto se cuenta cuando termina de pasar, no cuando llega: busca el instante en que el selector pasa de 1 a 0 estando la barrera abierta.',
    'Cada barrera necesita saber si la otra está cerrada antes de abrir. Piensa qué pasa si los dos autos llegan en el mismo instante.',
  ],
  trouble: [
    'Se ocupan dos cajones con un solo auto: revisa si el registro se actualiza varias veces en el mismo ciclo.',
    'La barrera sube y baja sin parar: revisa qué ocurre cuando el auto sigue ahí y la barrera ya terminó de abrir.',
    'El letrero indica LLENO pero la entrada abre: la condición de lleno debe mandar sobre la apertura.',
  ],
  questions: [
    '¿Por qué conviene contar al auto cuando termina de pasar y no cuando llega a la barrera?',
    '¿Qué riesgo habría si las dos barreras pudieran estar abiertas a la vez en un estacionamiento real?',
  ],
  startState: 'Estacionamiento vacío, barreras abajo y letrero verde.',
  endState: 'Cuatro cajones registrados correctamente y barreras cerradas.',
  scene(S) {
    S.note('ESTACIONAMIENTO · Cuatro cajones con barrera de entrada y de salida', 60, 40, 820);
    S.switch('AUTO_ENTRA', '%I0.0', 90, 190);
    S.switch('AUTO_SALE', '%I0.1', 90, 330);
    S.nc('PARO', '%I0.2', 240, 190);
    S.estop('EMERG', '%I0.3', 240, 330);
    S.add('garage', 'ENTRADA', '%Q0.0', 400, 120, { width: 280, height: 200, travel: 2, reverseAddress: '%Q0.1', lowAddress: '%I0.4', highAddress: '%I0.5' });
    S.sym('%Q0.0', 'BARRERA_ENTRADA'); S.sym('%Q0.1', 'CIERRA_ENTRADA');
    S.sym('%I0.4', 'FC_ENT_CERRADA'); S.sym('%I0.5', 'FC_ENT_ABIERTA');
    S.add('garage', 'SALIDA', '%Q0.2', 400, 400, { width: 280, height: 200, travel: 2, reverseAddress: '%Q0.3', lowAddress: '%I0.6', highAddress: '%I0.7' });
    S.sym('%Q0.2', 'BARRERA_SALIDA'); S.sym('%Q0.3', 'CIERRA_SALIDA');
    S.sym('%I0.6', 'FC_SAL_CERRADA'); S.sym('%I0.7', 'FC_SAL_ABIERTA');
    ['CAJON_1', 'CAJON_2', 'CAJON_3', 'CAJON_4'].forEach((name, i) => S.lamp(name, `%Q0.${4 + i}`, 780 + i * 110, 470, '#e53935'));
    S.add('traffic', 'LETRERO', '%Q1.0', 960, 130, { greenAddress: '%Q1.1' });
    S.sym('%Q1.1', 'LETRERO_LIBRE');
    S.add('buzzer', 'AVISO', '%Q1.2', 780, 130);
  },
  reference(L) {
    const ok = ['@PARO', '@EMERG'];
    const entra = L.fall('@AUTO_ENTRA'), sale = L.fall('@AUTO_SALE');
    const c = [1, 2, 3, 4].map((n) => `@CAJON_${n}`);
    // Registro de cajones: se ocupa el primero libre (de arriba hacia abajo para que un solo auto no llene dos) y se libera el último ocupado.
    L.set(c[3], [entra, '@FC_ENT_ABIERTA', c[0], c[1], c[2], '!' + c[3]]);
    L.set(c[2], [entra, '@FC_ENT_ABIERTA', c[0], c[1], '!' + c[2]]);
    L.set(c[1], [entra, '@FC_ENT_ABIERTA', c[0], '!' + c[1]]);
    L.set(c[0], [entra, '@FC_ENT_ABIERTA', '!' + c[0]]);
    L.reset(c[0], [sale, '@FC_SAL_ABIERTA', '!' + c[1], '!' + c[2], '!' + c[3]]);
    L.reset(c[1], [sale, '@FC_SAL_ABIERTA', '!' + c[2], '!' + c[3]]);
    L.reset(c[2], [sale, '@FC_SAL_ABIERTA', '!' + c[3]]);
    L.reset(c[3], [sale, '@FC_SAL_ABIERTA']);
    const lleno = L.m();
    L.coil(lleno, [c[0], c[1], c[2], c[3]]);
    // Barrera de entrada: abre con auto esperando, lugar libre, seguridades en reposo y la salida cerrada.
    L.coil('@BARRERA_ENTRADA', ...[['@AUTO_ENTRA', '!' + lleno, ...ok, '@FC_SAL_CERRADA', '!@BARRERA_SALIDA', '!@FC_ENT_ABIERTA']]);
    L.ton('T1.0', [['!@AUTO_ENTRA', '!@FC_ENT_CERRADA', ...ok]], 2000);
    L.coil('@CIERRA_ENTRADA', ['T1.0', '!@AUTO_ENTRA', '!@FC_ENT_CERRADA', '!@BARRERA_ENTRADA', ...ok]);
    // Barrera de salida: sólo si hay algún auto adentro y la entrada está cerrada y sin orden.
    L.coil('@BARRERA_SALIDA', ['@AUTO_SALE', ...ok, '@FC_ENT_CERRADA', '!@BARRERA_ENTRADA', '!@FC_SAL_ABIERTA', '!@CIERRA_ENTRADA'], ...[]);
    L.ton('T1.1', [['!@AUTO_SALE', '!@FC_SAL_CERRADA', ...ok]], 2000);
    L.coil('@CIERRA_SALIDA', ['T1.1', '!@AUTO_SALE', '!@FC_SAL_CERRADA', '!@BARRERA_SALIDA', ...ok]);
    L.coil('@LETRERO', [lleno]);
    L.coil('@LETRERO_LIBRE', ['!' + lleno]);
    L.coil('@AVISO', ['@CIERRA_ENTRADA'], ['@CIERRA_SALIDA']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Voy a probar las barreras y el conteo de tu estacionamiento. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando el estacionamiento esté listo en el tablero, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      T('reposo', 'Estacionamiento vacío', 'Mira el estacionamiento antes de empezar: barreras abajo, cajones libres y letrero verde.', { wait: 2 },
        { all: [{ sig: 'ENTRADA.lowAddress', is: true }, { sig: 'SALIDA.lowAddress', is: true }, { sig: 'CAJON_1', is: false }, { sig: 'CAJON_4', is: false }, { sig: 'LETRERO.greenAddress', is: true }, { sig: 'LETRERO', is: false }] }, 2,
        'Todo en reposo. ¡Podemos empezar!', 'Algo no está en reposo: con el estacionamiento vacío todo debe estar libre y cerrado.',
        'Con el estacionamiento vacío las barreras están cerradas, los cajones libres y el letrero indica que hay lugar.', 'Ninguna barrera debe moverse sola ni algún cajón aparecer ocupado.'),
      T('llega-1', 'Llega el primer auto', 'Llega un auto a la entrada: gira el selector AUTO_ENTRA a 1 y déjalo ahí.', { toggle: 'AUTO_ENTRA' },
        { all: [{ sig: 'ENTRADA.highAddress', is: true }, { sig: 'SALIDA.lowAddress', is: true }] }, 6,
        '¡Subió la barrera! Ya puede pasar.', 'Hay un auto esperando, hay lugar y la barrera no abrió. Así nadie entra.',
        'Con un auto esperando y un cajón libre, la barrera de entrada sube hasta el final y se queda arriba.', 'No debe seguir empujando contra el tope una vez arriba.', { look: 'ENTRADA' }),
      T('pasa-1', 'El auto pasó', 'El auto ya pasó: regresa AUTO_ENTRA a 0.', { toggleOff: 'AUTO_ENTRA' },
        { all: [{ sig: 'CAJON_1', is: true }, { sig: 'CAJON_2', is: false }] }, 2,
        'Cajón 1 ocupado. La cuenta va bien.', 'El auto pasó y el cajón 1 no quedó registrado como ocupado.',
        'Cuando el auto termina de pasar se ocupa el primer cajón libre y sólo ése.', 'No deben encenderse dos cajones con un solo auto.'),
      T('cierra-1', 'La barrera baja sola', 'Espera unos segundos sin tocar nada: la barrera debe bajar sola y sonar el aviso.', { wait: 2.5 },
        { all: [{ sig: 'AVISO', is: true }, { sig: 'ENTRADA.reverseAddress', is: true }] }, 4,
        'Está bajando y el aviso suena. Perfecto.', 'La barrera no baja o el aviso no suena mientras baja.',
        'Pasados unos segundos desde que el auto pasó la barrera baja, y mientras baja suena el aviso.', 'No debe quedarse abierta con nadie esperando.', { look: 'AVISO' }),
      T('cerrada-1', 'Barrera cerrada', 'Espera a que termine de bajar.', { wait: 2.5 },
        { all: [{ sig: 'ENTRADA.lowAddress', is: true }, { sig: 'AVISO', is: false }, { sig: 'ENTRADA.reverseAddress', is: false }] }, 3,
        'Abajo y en silencio.', 'La barrera no terminó de bajar o el aviso sigue sonando.',
        'Al llegar abajo se corta la orden de bajar y la sirena calla.', 'La orden de bajar no debe seguir con la barrera ya cerrada.'),
      T('llegan-2-3-4', 'Llegan tres autos más', 'Entran otros tres autos, uno tras otro: gira AUTO_ENTRA a 1, déjalo hasta que suba la barrera y regrésalo a 0; hazlo tres veces.',
        { all: [{ toggle: 'AUTO_ENTRA' }, { toggleOff: 'AUTO_ENTRA', after: 3.5 }, { toggle: 'AUTO_ENTRA', after: 12 }, { toggleOff: 'AUTO_ENTRA', after: 15.5 }, { toggle: 'AUTO_ENTRA', after: 24 }, { toggleOff: 'AUTO_ENTRA', after: 27.5 }] },
        { all: [{ sig: 'CAJON_1', is: true }, { sig: 'CAJON_2', is: true }, { sig: 'CAJON_3', is: true }, { sig: 'CAJON_4', is: true }] }, 4,
        '¡Los cuatro cajones registrados, en orden!', 'Después de entrar cuatro autos los cajones no quedaron ocupados uno por uno.',
        'Cada auto ocupa el primer cajón libre: el segundo el 2, el tercero el 3 y el cuarto el 4.', 'Ningún auto debe saltarse un cajón ni contarse dos veces.', { settle: 0.5 }),
      T('lleno', 'Estacionamiento lleno', 'Con los cuatro cajones ocupados, mira el letrero: debe indicar LLENO.', { wait: 5 },
        { all: [{ sig: 'LETRERO', is: true }, { sig: 'LETRERO.greenAddress', is: false }, { sig: 'ENTRADA.lowAddress', is: true }] }, 4,
        'LLENO en rojo. Muy bien.', 'Con los cuatro cajones ocupados el letrero no indica LLENO.',
        'Cuando se ocupa el cuarto cajón el letrero cambia a rojo y deja de indicar que hay lugar.', 'No debe seguir en verde con el estacionamiento lleno.', { look: 'LETRERO' }),
      T('quinto-auto', 'Un quinto auto no entra', 'Llega un quinto auto: gira AUTO_ENTRA a 1. La barrera NO debe abrir.', { toggle: 'AUTO_ENTRA' },
        { all: [{ sig: 'ENTRADA.lowAddress', is: true }, { sig: 'ENTRADA', is: false }] }, 4,
        'Se quedó cerrada. Así se cuida el lugar.', 'La barrera abrió con el estacionamiento lleno. ¡Va a entrar un auto sin lugar!',
        'Con los cuatro cajones ocupados la barrera de entrada no abre, aunque un auto la espere.', 'La barrera no debe subir ni un poco.', { settle: 1.8 }),
      T('se-va-quinto', 'El quinto auto se va', 'El quinto auto se da la vuelta: regresa AUTO_ENTRA a 0. La cuenta no debe cambiar.', { toggleOff: 'AUTO_ENTRA' },
        { all: [{ sig: 'CAJON_1', is: true }, { sig: 'CAJON_4', is: true }, { sig: 'LETRERO', is: true }] }, 2,
        'La cuenta sigue en cuatro. Bien.', 'Se movió la cuenta de cajones aunque el auto no entró.',
        'Un auto que no entró no cambia la cuenta de cajones.', 'No debe liberarse ni ocuparse ningún cajón.', { settle: 0.6 }),
      T('sale-1', 'Sale un auto', 'Un auto quiere salir: gira AUTO_SALE a 1 y luego regrésalo a 0 cuando suba la barrera.',
        { all: [{ toggle: 'AUTO_SALE' }, { toggleOff: 'AUTO_SALE', after: 3.5 }] },
        { all: [{ sig: 'CAJON_4', is: false }, { sig: 'CAJON_3', is: true }, { sig: 'LETRERO.greenAddress', is: true }] }, 4,
        'Se liberó el último cajón y el letrero ya indica lugar.', 'El auto salió y no se liberó el cajón 4 o el letrero sigue en LLENO.',
        'Al salir un auto se libera el último cajón ocupado y el letrero vuelve a indicar que hay lugar.', 'No debe liberarse otro cajón distinto.', { settle: 0.5 }),
      T('cierra-salida', 'La salida baja sola', 'Espera sin tocar nada: la barrera de salida debe bajar y quedar cerrada.', { wait: 7 },
        { all: [{ sig: 'SALIDA.lowAddress', is: true }, { sig: 'SALIDA.reverseAddress', is: false }] }, 4,
        'Salida cerrada.', 'La barrera de salida no volvió a cerrarse.',
        'Igual que la de entrada, la barrera de salida baja sola unos segundos después de que el auto pasó.', 'No debe quedarse abierta.'),
      T('cruce', 'Un auto sale y otro quiere entrar', 'Prueba difícil: gira AUTO_SALE a 1 y, enseguida, AUTO_ENTRA a 1. Las dos barreras NO deben estar abiertas a la vez.',
        { all: [{ toggle: 'AUTO_SALE' }, { toggle: 'AUTO_ENTRA', after: 0.6 }] },
        { all: [{ sig: 'SALIDA.highAddress', is: true }, { sig: 'ENTRADA.lowAddress', is: true }] }, 6,
        'Primero sale uno y el otro espera. Así no chocan.', 'Las dos barreras se movieron a la vez o la salida no abrió.',
        'Si dos autos esperan a la vez, sólo abre una barrera; la otra espera a que la primera termine y baje.', 'Nunca deben estar abiertas las dos barreras.', { settle: 1 }),
      T('turno', 'Le toca entrar', 'El auto que salía ya pasó: regresa AUTO_SALE a 0. Cuando baje la salida debe abrir la entrada.', { toggleOff: 'AUTO_SALE' },
        { all: [{ sig: 'ENTRADA.highAddress', is: true }, { sig: 'SALIDA.lowAddress', is: true }, { sig: 'CAJON_3', is: false }] }, 12,
        'Salió uno y entró el que esperaba. Cuenta correcta.', 'Terminó de salir el auto y la barrera de entrada no abrió para el que esperaba, o la cuenta falló.',
        'Al terminar de salir un auto se libera su cajón; luego baja la salida y le toca abrir a la entrada.', 'La entrada no debe abrir antes de que la salida esté cerrada.', { look: 'ENTRADA' }),
      T('entra-turno', 'Pasa el que esperaba', 'Deja pasar al que esperaba: regresa AUTO_ENTRA a 0.', { toggleOff: 'AUTO_ENTRA' },
        { all: [{ sig: 'CAJON_3', is: true }, { sig: 'CAJON_4', is: false }] }, 2,
        'Cajón 3 ocupado de nuevo.', 'Pasó el auto y no se registró en el cajón libre más bajo.',
        'El auto que entra ocupa el primer cajón libre, que ahora es el 3.', 'No debe ocuparse el cajón 4.'),
      T('emergencia', 'Paro de emergencia con la barrera subiendo', 'Prueba difícil: gira AUTO_SALE a 1 y, al empezar a subir la barrera, pulsa EMERG. Todo debe detenerse.',
        { all: [{ toggle: 'AUTO_SALE' }, { toggle: 'EMERG', after: 0.8 }] },
        { all: [{ sig: 'SALIDA', is: false }, { sig: 'SALIDA.reverseAddress', is: false }, { sig: 'ENTRADA', is: false }, { sig: 'ENTRADA.reverseAddress', is: false }] }, 3,
        'Quieta. La emergencia manda.', 'Pulsé la emergencia y la barrera sigue moviéndose.',
        'Con el paro de emergencia pulsado ninguna barrera debe recibir orden de subir ni de bajar.', 'No debe moverse nada con la emergencia pulsada.', { settle: 0.8 }),
      T('rearme', 'Rearme tras la emergencia', 'Libera la emergencia y regresa AUTO_SALE a 0: la barrera de salida debe terminar de cerrarse.',
        { all: [{ toggleOff: 'EMERG' }, { toggleOff: 'AUTO_SALE', after: 0.8 }] },
        { all: [{ sig: 'SALIDA.lowAddress', is: true }, { sig: 'ENTRADA.lowAddress', is: true }, { sig: 'AVISO', is: false }] }, 10,
        'Todo cerrado otra vez. Estacionamiento en orden.', 'Después de la emergencia las barreras no volvieron a cerrarse.',
        'Al liberar la emergencia y sin autos esperando, las barreras vuelven solas a quedar cerradas.', 'No deben quedar abiertas ni moverse con nadie esperando.'),
    ],
    rules: [
      { id: 'barreras-juntas', when: { all: [{ sig: 'ENTRADA', is: true }, { sig: 'SALIDA', is: true }] }, say: ['¡Las dos barreras subiendo a la vez! Eso es un choque de autos.'], severity: 'danger', mood: 'shock' },
      { id: 'entra-lleno', when: { all: [{ sig: 'ENTRADA', is: true }, { sig: 'LETRERO', is: true }] }, for: 0.3, say: ['¡Subió la entrada con el letrero en LLENO! Se va a meter un auto sin lugar.'], severity: 'danger', target: 'ENTRADA' },
    ],
  },
  variants: {
    'abre-lleno': { expectFail: true, program(L) {
      const ok = ['@PARO', '@EMERG'];
      const entra = L.fall('@AUTO_ENTRA'), sale = L.fall('@AUTO_SALE');
      const c = [1, 2, 3, 4].map((n) => `@CAJON_${n}`);
      L.set(c[3], [entra, '@FC_ENT_ABIERTA', c[0], c[1], c[2], '!' + c[3]]);
      L.set(c[2], [entra, '@FC_ENT_ABIERTA', c[0], c[1], '!' + c[2]]);
      L.set(c[1], [entra, '@FC_ENT_ABIERTA', c[0], '!' + c[1]]);
      L.set(c[0], [entra, '@FC_ENT_ABIERTA', '!' + c[0]]);
      L.reset(c[0], [sale, '@FC_SAL_ABIERTA', '!' + c[1], '!' + c[2], '!' + c[3]]);
      L.reset(c[1], [sale, '@FC_SAL_ABIERTA', '!' + c[2], '!' + c[3]]);
      L.reset(c[2], [sale, '@FC_SAL_ABIERTA', '!' + c[3]]);
      L.reset(c[3], [sale, '@FC_SAL_ABIERTA']);
      const lleno = L.m();
      L.coil(lleno, [c[0], c[1], c[2], c[3]]);
      L.coil('@BARRERA_ENTRADA', ['@AUTO_ENTRA', ...ok, '@FC_SAL_CERRADA', '!@BARRERA_SALIDA', '!@FC_ENT_ABIERTA']);
      L.ton('T1.0', [['!@AUTO_ENTRA', '!@FC_ENT_CERRADA', ...ok]], 2000);
      L.coil('@CIERRA_ENTRADA', ['T1.0', '!@AUTO_ENTRA', '!@FC_ENT_CERRADA', '!@BARRERA_ENTRADA', ...ok]);
      L.coil('@BARRERA_SALIDA', ['@AUTO_SALE', ...ok, '@FC_ENT_CERRADA', '!@BARRERA_ENTRADA', '!@FC_SAL_ABIERTA', '!@CIERRA_ENTRADA']);
      L.ton('T1.1', [['!@AUTO_SALE', '!@FC_SAL_CERRADA', ...ok]], 2000);
      L.coil('@CIERRA_SALIDA', ['T1.1', '!@AUTO_SALE', '!@FC_SAL_CERRADA', '!@BARRERA_SALIDA', ...ok]);
      L.coil('@LETRERO', [lleno]);
      L.coil('@LETRERO_LIBRE', ['!' + lleno]);
      L.coil('@AVISO', ['@CIERRA_ENTRADA'], ['@CIERRA_SALIDA']);
    } },
  },
};
