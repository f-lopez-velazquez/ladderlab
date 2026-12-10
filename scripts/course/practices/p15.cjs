/* P15 · Estación de bombeo dúplex con alternancia y falla. Programa de referencia PRIVADO. */
module.exports = {
  id: 15,
  title: 'Bombeo dúplex con alternancia y falla',
  level: 'Avanzado',
  time: 90,
  scenario: 'Estación de bombeo hidroneumático de un edificio residencial. Dos bombas se alternan para llenar el tanque elevado y respaldarse en caso de avería térmica.',
  objective: 'Controla el llenado del tanque alternando las dos bombas y transfiriendo la carga a la bomba sana si una falla.',
  goals: [
    'Al activar AUTOMÁTICO, el tanque se llena desde el nivel bajo hasta el nivel alto utilizando una sola bomba.',
    'En el siguiente ciclo de llenado arranca la otra bomba para alternar el desgaste de los equipos.',
    'Si la bomba en servicio sufre un disparo térmico, la bomba de respaldo arranca de inmediato para completar el llenado.',
    'La torreta señaliza verde durante el bombeo, ámbar fijo si una bomba está averiada, y rojo con sirena si ambas fallan.',
    'Nunca operan las dos bombas al mismo tiempo y el tanque nunca derrama líquido.',
  ],
  concepts: ['Alternancia de bombas', 'Redundancia y respaldo', 'Gestión de alarmas térmicas'],
  roles: {
    SW_AUTO: 'Selector de control para habilitar el bombeo automático en el edificio.',
    NIVEL_BAJO: 'Sensor de nivel mínimo del tanque: entrega 1 cuando el agua alcanza el 20%.',
    NIVEL_ALTO: 'Sensor de nivel máximo del tanque: entrega 1 cuando el agua alcanza el 85%.',
    FALLA_B1: 'Contacto del relevador térmico de la bomba B1: entrega 1 en caso de sobrecarga.',
    FALLA_B2: 'Contacto del relevador térmico de la bomba B2: entrega 1 en caso de sobrecarga.',
    CONSUMO: 'Selector de prueba para abrir la salida de agua y simular el consumo vecinal.',
    B1: 'Contactor electromagnético que arranca el motor de la bomba centrífuga 1.',
    B2: 'Contactor electromagnético que arranca el motor de la bomba centrífuga 2.',
    L_VERDE: 'Luz verde de la torreta: indica que alguna bomba está impulsando agua.',
    L_AMBAR: 'Luz ámbar de la torreta: advierte que una de las dos bombas está fuera de servicio.',
    TORRETA: 'Luz roja de la torreta: señaliza condición de paro total por falla en ambas bombas.',
    ALARMA_SONORA: 'Sirena acústica: emite sonido de alarma continua cuando ambas bombas están averiadas.',
    VALVULA_CONSUMO: 'Descarga inferior del tanque que conduce el agua hacia la red de consumo.',
  },
  hints: [
    'Identifica cuándo hace falta empezar a meter agua y cuándo está lleno: una memoria retiene la orden de llenado desde que el nivel cae del mínimo hasta que toca el sensor alto.',
    'Separa la necesidad de bombeo del turno de trabajo: una marca de memoria recuerda qué bomba operó en el ciclo previo para darle la estafeta a la otra.',
    'Si a una bomba le toca arrancar pero su protección térmica está disparada, la bomba compañera debe asumir el relevo de inmediato.',
  ],
  trouble: [
    'Arrancan las dos bombas a la vez: revisa el enclavamiento mutuo y que cada contactor verifique que el opuesto esté apagado.',
    'No hay relevo al disparar la falla: comprueba que la condición de cada bomba acepte arrancar si la compañera reporta sobrecarga térmica.',
    'El tanque se desborda: asegura que el contacto normalmente cerrado del sensor alto corte por completo la memoria de demanda.',
  ],
  questions: [
    '¿Por qué se deben alternar dos bombas en una estación en vez de dejar una fija como titular y la otra como reserva?',
    '¿Qué riesgo hidráulico y eléctrico existiría si ambas bombas arrancaran simultáneamente contra la misma tubería?',
    '¿Por qué una falla simple sólo enciende una luz de aviso mientras que una falla doble activa la sirena acústica?',
  ],
  startState: 'Tanque con 10% de agua, bombas apagadas, torreta en reposo y modo automático desactivado.',
  endState: 'Tanque lleno, bombas apagadas, protecciones restablecidas y estación en reposo.',
  scene(S) {
    S.note('ESTACIÓN DE BOMBEO DÚPLEX · EDIFICIO RESIDENCIAL', 60, 40, 700);
    S.note('PANEL DE CONTROL', 60, 110, 360);
    S.note('SEÑALIZACIÓN', 1060, 110, 280);

    S.switch('SW_AUTO', '%I0.0', 80, 170);
    S.switch('CONSUMO', '%I0.5', 200, 170);
    S.switch('FALLA_B1', '%I0.3', 80, 310);
    S.switch('FALLA_B2', '%I0.4', 200, 310);

    const src = S.add('water_source', 'ACOMETIDA', '', 480, 270, { fluid: 'water' });
    const tk = S.add('tank', 'TANQUE', '', 820, 160, { capacity: 150, level: 10, low: 20, high: 85, lowAddress: '%I0.1', highAddress: '%I0.2', overflow: true, reverseAddress: '%Q0.6', rate: 35 });
    const b1 = S.add('pump', 'B1', '%Q0.0', 0, 0, { rate: 25 });
    const b2 = S.add('pump', 'B2', '%Q0.1', 0, 0, { rate: 25 });

    S.dock(tk, 'in', b1, 'out');
    b1.sourceId = src.id;
    S.dock(tk, 'in_top', b2, 'out');
    b2.sourceId = src.id;

    S.add('tower', 'TORRETA', '%Q0.4', 1100, 180, { amberAddress: '%Q0.3', greenAddress: '%Q0.2', soundAddress: '%Q0.5' });
    S.add('buzzer', 'ALARMA_SONORA', '%Q0.5', 1200, 240);

    S.sym('%I0.1', 'NIVEL_BAJO', 'Sensor de nivel mínimo');
    S.sym('%I0.2', 'NIVEL_ALTO', 'Sensor de nivel máximo');
    S.sym('%Q0.2', 'L_VERDE', 'Luz verde torreta');
    S.sym('%Q0.3', 'L_AMBAR', 'Luz ámbar torreta');
    S.sym('%Q0.6', 'VALVULA_CONSUMO', 'Válvula de desagüe');
  },
  reference(L) {
    const mDemanda = L.m();
    const mTurno = L.m();
    const fB1 = L.fall('@B1');
    const fB2 = L.fall('@B2');

    // Memoria de demanda de llenado: inicia bajo nivel mínimo y corta al nivel máximo
    L.coil(mDemanda, ['@SW_AUTO', '!@NIVEL_ALTO', '!@NIVEL_BAJO'], ['@SW_AUTO', '!@NIVEL_ALTO', mDemanda]);

    // Bomba 1: opera por turno o por relevo de falla en B2, con enclavamiento mutuo
    L.coil('@B1',
      [mDemanda, '!@FALLA_B1', '!@B2', '!' + mTurno],
      [mDemanda, '!@FALLA_B1', '!@B2', '@FALLA_B2']
    );

    // Bomba 2: opera por turno o por relevo de falla en B1, con enclavamiento mutuo
    L.coil('@B2',
      [mDemanda, '!@FALLA_B2', '!@B1', mTurno],
      [mDemanda, '!@FALLA_B2', '!@B1', '@FALLA_B1']
    );

    // Alternancia de turno al término de cada bombeo
    L.set(mTurno, [fB1]);
    L.reset(mTurno, [fB2]);

    // Señalización en torreta y sirena
    L.coil('@L_VERDE', ['@B1'], ['@B2']);
    L.coil('@L_AMBAR', ['@FALLA_B1', '!@FALLA_B2'], ['!@FALLA_B1', '@FALLA_B2']);
    L.coil('@TORRETA', ['@FALLA_B1', '@FALLA_B2']);
    L.coil('@ALARMA_SONORA', ['@FALLA_B1', '@FALLA_B2']);

    // Válvula de consumo de agua
    L.coil('@VALVULA_CONSUMO', ['@CONSUMO']);
  },
  supervisor: {
    intro: 'Soy el Supervisor. Vamos a probar la estación de bombeo dúplex del edificio. Tú sólo sigue mis indicaciones.',
    ready: 'Cuando la estación esté lista, pulsa SIMULAR y empezamos la prueba.',
    steps: [
      { id: 'reposo', title: 'Estación en reposo', say: 'Revisemos la estación en reposo. Con el automático apagado, ninguna bomba debe arrancar.', act: { wait: 2 }, expect: { all: [{ sig: 'B1', is: false }, { sig: 'B2', is: false }, { sig: 'TORRETA.greenAddress', is: false }] }, within: 1, ok: 'Estación en calma. Ninguna bomba arranca sola.', fail: '¡Una bomba arrancó sin poner el automático!', note: 'Con el selector en reposo los contactores deben permanecer desenergizados.', avoid: 'No debe haber bombeo sin activar el modo automático.' },
      { id: 'arranque-b1', title: 'Primer llenado con Bomba 1', say: 'Gira el selector AUTOMÁTICO para poner en servicio la estación.', act: { toggle: 'SW_AUTO' }, expect: { all: [{ sig: 'B1', is: true }, { sig: 'B2', is: false }, { sig: 'TORRETA.greenAddress', is: true }] }, within: 3, ok: '¡Arrancó la Bomba 1! La torreta verde indica bombeo en marcha.', fail: 'Puse AUTOMÁTICO y la Bomba 1 no entró a llenar.', note: 'Con el tanque vacío el sistema debe iniciar el llenado con la primera bomba.', avoid: 'No deben arrancar las dos bombas juntas.' },
      { id: 'corte-nivel-alto', title: 'Corte por nivel alto', say: 'No toques nada. La Bomba 1 debe llenar el tanque hasta el nivel alto y parar sola.', act: { none: true }, expect: { all: [{ obj: 'TANQUE', key: 'pct', op: '>=', value: 85 }, { sig: 'B1', is: false }, { sig: 'TORRETA.greenAddress', is: false }] }, within: 7, ok: 'Tanque lleno al 85% y la bomba cortó a tiempo. Cero derrames.', fail: 'No cortó al llegar a nivel alto o tardó demasiado.', note: 'Al alcanzar el sensor superior la bomba debe detenerse y retener el agua.', avoid: 'No debe seguir bombeando con el tanque lleno ni derramar.' },
      { id: 'consumo-edificio', title: 'Consumo de agua', say: 'Gira el selector de CONSUMO para simular el gasto de agua de los departamentos.', act: { toggle: 'CONSUMO' }, expect: { all: [{ obj: 'TANQUE', key: 'pct', op: '<=', value: 20 }, { sig: 'TANQUE.lowAddress', is: false }] }, within: 5, ok: 'El nivel bajó del mínimo. Cierra el consumo para ver el relevo.', fail: 'El tanque no se vació o el sensor de nivel bajo no respondió.', note: 'El vaciado simula la demanda de los usuarios hasta alcanzar el nivel mínimo.', avoid: 'No dejes el desagüe abierto más tiempo del necesario.' },
      { id: 'alternancia-b2', title: 'Alternancia hacia Bomba 2', say: 'Cierra el consumo. Ahora le toca arrancar a la Bomba 2 por alternancia.', act: { toggleOff: 'CONSUMO' }, expect: { all: [{ sig: 'B1', is: false }, { sig: 'B2', is: true }, { sig: 'TORRETA.greenAddress', is: true }] }, within: 3, ok: '¡Entró la Bomba 2! Se alternaron parejito para emparejar el desgaste.', fail: 'No arrancó la Bomba 2. La alternancia de turno no funcionó.', note: 'Cada ciclo de llenado debe turnar la bomba que trabaja.', avoid: 'No debe repetir la misma bomba si la otra está sana.' },
      { id: 'falla-b2', title: 'Disparo térmico en Bomba 2', say: '¡Emergencia en plena marcha! Gira FALLA_B2 para simular sobrecalentamiento.', act: { toggle: 'FALLA_B2' }, expect: { all: [{ sig: 'B2', is: false }, { sig: 'B1', is: true }, { sig: 'TORRETA.amberAddress', is: true }] }, within: 3, ok: '¡Relevo inmediato! La Bomba 1 tomó la carga y la torreta prendió en ámbar.', fail: 'La Bomba 2 no paró o la Bomba 1 no entró al relevo de inmediato.', note: 'Si la bomba activa falla, la de respaldo debe continuar el llenado al instante.', avoid: 'No debe interrumpirse el suministro de agua al edificio.' },
      { id: 'termina-llenado-b1', title: 'Llenado completado con aviso', say: 'Deja que la Bomba 1 termine de llenar con la luz ámbar de advertencia prendida.', act: { none: true }, expect: { all: [{ obj: 'TANQUE', key: 'pct', op: '>=', value: 85 }, { sig: 'B1', is: false }, { sig: 'TORRETA.amberAddress', is: true }] }, within: 7, ok: 'Tanque lleno otra vez y la torreta sigue avisando que la Bomba 2 está fuera.', fail: 'La Bomba 1 no completó el llenado o apagó la torreta de aviso.', note: 'La bomba de respaldo cumple el ciclo y la señalización advierte al técnico.', avoid: 'No debe apagarse el aviso de falla mientras persista el problema.' },
      { id: 'falla-ambas', title: 'Falla total en ambas bombas', say: 'Gira también FALLA_B1: las dos bombas quedan fuera de combate.', act: { toggle: 'FALLA_B1' }, expect: { all: [{ sig: 'B1', is: false }, { sig: 'B2', is: false }, { sig: 'TORRETA', is: true }, { sig: 'ALARMA_SONORA', is: true }] }, within: 3, ok: '¡Alarma roja y sirena encendidas! Ninguna bomba puede operar.', fail: 'No se activó la alarma roja con sirena al fallar ambas bombas.', note: 'Con ambas bombas averiadas el sistema debe bloquearse y alertar con sirena.', avoid: 'Nunca debe intentar arrancar un motor con protección disparada.' },
      { id: 'recupera-b1', title: 'Restablecimiento de Bomba 1', say: 'Mantenimiento revisó la Bomba 1. Quita la falla girando FALLA_B1 a cero.', act: { toggleOff: 'FALLA_B1' }, expect: { all: [{ sig: 'TORRETA', is: false }, { sig: 'TORRETA.amberAddress', is: true }, { sig: 'ALARMA_SONORA', is: false }] }, within: 3, ok: 'Calló la sirena y quitó el rojo. Se queda en ámbar porque la Bomba 2 sigue fuera.', fail: 'No cambió el estado de alarma al reponer la primera bomba.', note: 'Al recuperar una bomba, la alarma crítica baja a advertencia preventiva.', avoid: 'No debe apagarse toda la señalización si todavía queda una falla.' },
      { id: 'recupera-b2', title: 'Restablecimiento de Bomba 2', say: 'Ahora quita la falla de la Bomba 2 girando FALLA_B2 a cero.', act: { toggleOff: 'FALLA_B2' }, expect: { all: [{ sig: 'TORRETA.amberAddress', is: false }, { sig: 'TORRETA', is: false }, { sig: 'ALARMA_SONORA', is: false }] }, within: 3, ok: 'Torreta apagada y sistema normalizado. Ambas bombas operativas.', fail: 'La torreta no se apagó al quedar ambas bombas sanas.', note: 'Con ambas bombas en buen estado, las alarmas se cancelan.', avoid: 'No deben quedar avisos residuales tras el despeje.' },
      { id: 'cierre', title: 'Paro final en reposo', say: 'Para terminar la prueba, pon el AUTOMÁTICO en 0.', act: { toggleOff: 'SW_AUTO' }, expect: { all: [{ sig: 'B1', is: false }, { sig: 'B2', is: false }, { sig: 'SW_AUTO', is: false }] }, within: 3, ok: 'Estación en reposo total y segura. ¡Gran trabajo en el bombeo dúplex!', fail: 'No quedó en reposo total al apagar el automático.', note: 'Al apagar el modo automático, los contactores abren y la estación queda en reposo.', avoid: 'No debe haber bombeo activo tras apagar el selector de control.' },
    ],
    rules: [
      {
        id: 'dos-bombas',
        when: { all: [{ sig: 'B1', is: true }, { sig: 'B2', is: true }] },
        say: '¡Prendiste las dos bombas juntas! La tubería no aguanta tanta presión.',
        severity: 'waste',
        mood: 'annoyed',
        target: 'B1',
      },
      {
        id: 'bomba-con-falla',
        when: {
          any: [
            { all: [{ sig: 'B1', is: true }, { sig: 'FALLA_B1', is: true }] },
            { all: [{ sig: 'B2', is: true }, { sig: 'FALLA_B2', is: true }] },
          ],
        },
        say: '¡Esa bomba tiene el relé térmico disparado! No intentes arrancarla averiada.',
        severity: 'danger',
        mood: 'rage',
        target: 'B1',
      },
    ],
  },
  variants: {
    'ignora-falla-b1': {
      expectFail: true,
      program(L) {
        const mDemanda = L.m();
        const mTurno = L.m();
        L.coil(mDemanda, ['@SW_AUTO', '!@NIVEL_ALTO', '!@NIVEL_BAJO'], ['@SW_AUTO', '!@NIVEL_ALTO', mDemanda]);
        L.coil('@B1', [mDemanda, '!@B2', '!' + mTurno], [mDemanda, '!@B2', '@FALLA_B2']);
        L.coil('@B2', [mDemanda, '!@FALLA_B2', '!@B1', mTurno]);
        L.set(mTurno, [L.fall('@B1')]);
        L.reset(mTurno, [L.fall('@B2')]);
        L.coil('@L_VERDE', ['@B1'], ['@B2']);
        L.coil('@L_AMBAR', ['@FALLA_B2']);
        L.coil('@TORRETA', ['@FALLA_B2']);
        L.coil('@ALARMA_SONORA', []);
        L.coil('@VALVULA_CONSUMO', ['@CONSUMO']);
      },
    },
  },
};
