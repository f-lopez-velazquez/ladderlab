/* Prepared playfields only. Every public recreational project starts with an empty Ladder. */
(function (root) {
  'use strict';
  const P = typeof module !== 'undefined' && module.exports ? require('./plant-engine') : root.LadderPlant;
  const BASIC = ['contacto_no', 'contacto_nc', 'bobina', 'bobina_set', 'bobina_reset', 'temporizador_ton', 'temporizador_tof', 'temporizador_tp', 'contador_ctu', 'contador_ctd'];
  const Beat = typeof module !== 'undefined' && module.exports ? require('./palm-beat-model') : root.PalmBeat;
  const Topo = typeof module !== 'undefined' && module.exports ? require('./topo-model') : root.TopoGame;
  const GAMES = {
    palmbeat: { name: 'Palm Beat', subtitle: 'Industrial Rhythm Challenge', timeline: true, description: 'Una banda transporta objetos de colores. Pulsa al pasar por el detector y clasifica con tu Ladder al ritmo de la batería.', skill: 'Colores, sincronización y control por eventos', colors: ['#ffd34e','#ff5277','#54e3a4','#edf4ff'], steps: ['Reconoce un color y pulsa su guante dentro del detector.', 'Une el pulsador y el detector de cada color para accionar su pistón.', 'Clasifica objetos combinados con varios pulsadores; inicio y reinicio son automáticos.'] },
    // 7.18.0: its own game (not a Palm Beat edition): eight holes, one random mole at a time, keyboard / touch / eight Arduino buttons.
    topo: { name: 'Topo Loco', timeline: true, subtitle: 'Ocho madrigueras. Hasta tres topos. Tu martillo en Ladder.', description: 'Los topos asoman al azar. En Feria y Topo Loco pueden salir hasta tres juntos. Pulsa el botón de su madriguera (con el teclado, la pantalla o ocho pulsadores Arduino) y programa en Ladder el martillo: pulsador + topo arriba → martillo.', skill: 'Ocho circuitos iguales · ocho pulsadores y ocho LED en Arduino', colors: Topo?.HOLE_COLORS || [], steps: ['Cada madriguera tiene su pulsador (%I0.0–7) y su sensor virtual TOPO_n_ARRIBA (%I1.0–7), que vale 1 mientras su topo está fuera.', 'Programa ocho circuitos iguales: PULSADOR_n + TOPO_n_ARRIBA → MARTILLO_n (%Q0.0–7). El juego golpea al topo cuando el martillo de su madriguera se activa.', 'Conecta un Arduino: pulsadores a GND en D2–D9 y LED en D10–D13 y A0–A3. Los LED se encienden solos con su topo, o los gobierna tu Ladder.'] },
    gato: { name: 'Gato', subtitle: 'Dos jugadores. Nueve posibilidades.', description: 'Nueve casillas con pulsación, una salida para X y otra para O. Tú decides los turnos, el bloqueo y la victoria.', skill: 'Enclavamientos y ramas en paralelo', steps: ['Nombra cada casilla y sus dos luces X / O.', 'Conserva el turno y las casillas ocupadas con marcas %M y bobinas realimentadas por contactos.', 'Combina las ocho líneas ganadoras con contactos en serie y ramas paralelas. Activa el panel de victoria desde tu programa.'], colors: ['#55d6cb','#ffb75a'] },
    simon: { name: 'Simon', subtitle: 'Cuatro colores. Tu propia secuencia.', description: 'Cuatro teclas con luz y nota independientes. Programa una secuencia fija y su repetición; la placa no trae memoria de juego.', skill: 'TON / TOF y secuencias de marcas', steps: ['Asigna un nombre a cada pulsador y a su luz.', 'Encadena TON y marcas %M para mostrar una secuencia de colores. Cada luz activa su nota.', 'Usa contactos para comprobar cada paso. Decide cuándo mostrar acierto, error y nueva ronda. Con estas instrucciones, la secuencia la defines tú; no es aleatoria.'], colors: ['#51d8a1','#ff637b','#ffc65b','#5ea5ff'] },
    targets: { name: 'Golpea el objetivo', subtitle: 'Enciende. Encuentra. Pulsa.', description: 'Seis objetivos emergentes. Cada objetivo tiene su entrada de golpe y una salida que lo hace aparecer.', skill: 'Ventanas de tiempo con TON / TOF', steps: ['Activa un objetivo mediante su salida. Su entrada informa de la pulsación, esté iluminado o no.', 'Acepta el golpe solo cuando el contacto de su luz y el del pulsador estén activos.', 'Encadena ventanas de tiempo y muestra acierto o tiempo agotado. El orden y la dificultad los crea tu Ladder.'], colors: ['#ffa65c','#79d4a5'] },
    reflex: { name: 'Duelo de reflejos', subtitle: 'Espera la señal. Sé el primero.', description: 'Dos puestos, tres luces de salida y dos indicadores de ganador. El programa arbitra la carrera de reflejos.', skill: 'Interbloqueos y retardo a la conexión', steps: ['Enciende las luces de preparación con TON. Define una espera fija.', 'Habilita los pulsadores con la luz de salida. Enclava al ganador y bloquea al rival con contactos NC.', 'Programa la salida anticipada y el reinicio. Decide qué ocurre si ambos pulsan en el mismo ciclo.'], colors: ['#5daaff','#ff8376'] },
    race: { name: 'Carrera orbital', subtitle: 'Dos naves. Una línea de llegada.', description: 'Dos naves que avanzan mientras su salida está activa. Incluye sensores de origen y llegada, y una salida de retorno a cero.', skill: 'Movimiento, sensores y pulsos temporizados', steps: ['Cada piloto tiene un pulsador. Su bobina de avance mueve la nave a una velocidad configurable.', 'Usa TON / TOF para convertir pulsaciones en impulsos de duración controlada, o mantén el avance mientras se pulsa.', 'Lee el sensor de llegada para bloquear la carrera y anunciar al ganador. La salida Reiniciar devuelve la nave al origen.'], colors: ['#7ba7ff','#ffc66a'] },
    memory: { name: 'Memoria de parejas', subtitle: 'Revela. Recuerda. Conecta.', description: 'Seis cartas con tres parejas de figuras. Sus caras solo se revelan al activar la salida asociada.', skill: 'Marcas realimentadas y tiempo de revelado', steps: ['Personaliza la figura de cada carta y conserva dos cartas por pareja.', 'Una pulsación activa su salida de revelado. Usa contactos y marcas para recordar la primera y segunda elección.', 'Compara las parejas por sus referencias. Mantén los aciertos y usa TON para volver a ocultar los fallos. No hay comparación automática.'], colors: ['#b6a1ff','#7de1c0'] },
    vault: { name: 'Caja fuerte', subtitle: 'Construye la combinación secreta.', description: 'Cuatro teclas, cuatro indicadores de progreso y una compuerta con sensores abierto y cerrado.', skill: 'Secuencia, enclavamiento y cierre con TOF', steps: ['Define una combinación fija usando los cuatro pulsadores.', 'Enclava cada paso con marcas y contactos. Enciende un indicador por paso; decide qué tecla incorrecta borra el progreso.', 'Activa la apertura al completar la combinación. Usa TOF para mantener abierta la puerta unos segundos antes de cerrarla.'], colors: ['#ffc778','#66d8c6'] },
    horses: { name: 'Hipódromo Ladder', subtitle: 'Cuatro carriles. Ciento cincuenta avances configurables. Tu programa.', description: 'Planta de cuatro caballos con START, cuenta regresiva luminosa, sirena, sensores de meta y mandos de carril. El alumno crea todas las reglas en Ladder.', skill: 'Planta preparada · sin contadores', allowed: BASIC.filter(type => !type.startsWith('contador_')), steps: ['Programa START y una cuenta regresiva 3–2–1 con los tres pilotos y la sirena. Antes de la salida, ningún caballo debe avanzar.', 'Cada pulsación y liberación debe ordenar un avance. Usa los sensores de meta y contactos NC para aceptar sólo al primer ganador.', 'Programa Reiniciar para apagar el resultado y devolver las cuatro pistas al origen. Personaliza toda la planta antes o después de crear tu Ladder.'], colors: ['#45d7b0','#4aa8ff','#ffbd59','#ff6685'] },
    reactor: { name: 'Pulso Reactor', subtitle: 'Sigue la señal. Construye el frenesí.', description: 'Planta de cuatro teclas, señales, marcador y mandos. El alumno programa desde cero la secuencia, los aciertos, los errores y el frenesí.', skill: 'Planta preparada · TON, CTU y bobinas', steps: ['Programa el pulsador Iniciar y las cuatro ventanas temporizadas. La planta no contiene una secuencia oculta.', 'Usa los contactos de cada luz para decidir cuándo una tecla suma o produce error.', 'Construye la fase FRENESÍ, el objetivo de pulsaciones y el reinicio. Todas las reglas deben permanecer visibles en Ladder.'], colors: ['#ff4d6d','#31d6ff','#8cff66','#ffd166'] },
  };
  const PALM_EDITIONS = {
    spiderman: {
      id: 'spiderman',
      name: 'Spider-Beat · Telaraña Urbana',
      subtitle: 'Dispara telarañas al ritmo de la ciudad',
      skill: 'Edición Araña · Pose Thwip!',
      description: 'Guantes arácnidos que lanzan telarañas al ritmo contra cápsulas eléctricas amarillas y emblemas rojos. Misma lógica Ladder.',
      colors: ['#ffd45c', '#ff3b5c', '#49dda5', '#e5edff'],
      laneNames: ['Araña Dorada', 'Araña Roja', 'Verde', 'Blanco'],
      detectorColor: '#5ecbff',
      theme: 'midnight',
      bpm: 122,
    },
    mario: {
      id: 'mario',
      name: 'Super Bloques · Reino Champiñón',
      subtitle: 'Cajitas de monedas y Umpalumpas al ritmo',
      skill: 'Edición Mario · Monedas y Saltos',
      description: 'Presiona cuando salgan cajitas de monedas amarillas [?] y umpalumpas rojos al compás chiptune. Misma lógica Ladder.',
      colors: ['#ffd45c', '#ff4252', '#49dda5', '#e5edff'],
      laneNames: ['Caja Monedas', 'Umpalumpa', 'Verde', 'Blanco'],
      detectorColor: '#ffda59',
      theme: 'ocean',
      bpm: 126,
    },
    pinata: {
      id: 'pinata',
      name: 'Fiesta Piñata · Dulces al Ritmo',
      subtitle: 'Rompe piñatas amarillas, rojas y bicolores con tu palo',
      skill: 'Edición Piñata · Fiesta y Dulces',
      description: 'Golpea una piñata con tres botones: amarillo, rojo y combinado, al compás latino.',
      colors: ['#ffd45c', '#ff4769', '#49dda5', '#e5edff'],
      laneNames: ['Piñata Oro', 'Piñata Roja', 'Verde', 'Blanco'],
      detectorColor: '#ff8fe0',
      theme: 'ember',
      bpm: 118,
    },
    santa: {
      id: 'santa',
      name: 'Santa Express · Taller Navideño',
      subtitle: 'Guantes con cascabeles repartiendo regalos',
      skill: 'Edición Navideña · Regalos y Cascabeles',
      description: 'Santa reparte regalos dorados y rojos bajo la nieve. Manoplas navideñas con cascabeles al ritmo de villancicos.',
      colors: ['#ffd45c', '#ff425a', '#49dda5', '#e5edff'],
      laneNames: ['Regalo Oro', 'Regalo Rojo', 'Verde', 'Blanco'],
      detectorColor: '#9ee8ff',
      theme: 'midnight',
      bpm: 114,
    },
    martial: {
      id: 'martial',
      name: 'Dojo Impact · Almohadillas de Combate',
      subtitle: 'Golpea almohadillas amarilla y roja en la pared',
      skill: 'Edición Artes Marciales · Box / MMA',
      description: 'Almohadillas de entrenamiento fijas en el muro del dojo. Conecta jabs y ganchos con guantes de combate al ritmo Taiko.',
      colors: ['#ffd45c', '#ff3b4e', '#49dda5', '#e5edff'],
      laneNames: ['Pad Amarillo', 'Pad Rojo', 'Verde', 'Blanco'],
      detectorColor: '#ff9642',
      theme: 'ember',
      bpm: 128,
    },
    plush: {
      id: 'plush',
      name: 'Squishy Beat · Peluches Antiestrés',
      subtitle: 'Aprieta dos esferas kawaii de peluche al ritmo',
      skill: 'Edición Antiestrés · Squishy Kawaii',
      description: 'Dos esferas de peluche suaves, amarilla y roja, que se estrujan y rebotan con caras tiernas al compás lo-fi.',
      colors: ['#ffd45c', '#ff587a', '#49dda5', '#e5edff'],
      laneNames: ['Squishy Sol', 'Squishy Fresa', 'Verde', 'Blanco'],
      detectorColor: '#ffa8e2',
      theme: 'ocean',
      bpm: 108,
    },
    // 7.17.0: two versions that come in one-player and two-player cards (`players: [1, 2]`).
    drums: {
      id: 'drums',
      name: 'Drum Session · Batería en Vivo',
      subtitle: 'Bongó grave, bongó agudo y un bombo profundo para el combinado',
      skill: 'Bongó, clave y percusión en vivo',
      description: 'Completa una base de bongó, clave y cencerro. Las piezas combinadas disparan un bombo profundo.',
      variants: {
        1: { name: 'Drum Session · 1 jugador', description: 'Toca los dos bongós. Desde la segunda etapa, la pieza de ambos colores en la tercera banda dispara el bombo profundo.' },
        2: { name: 'Drum Session · 2 jugadores', description: 'El primer jugador toca los bongós y el segundo, el bombo y el hi-hat. Las parejas de colores disparan el bombo profundo.' },
      },
      colors: ['#ffd45c', '#ff3b4e', '#49dda5', '#e5edff'],
      laneNames: ['Bongó grave', 'Bongó agudo', 'Bombo', 'Hi-hat'],
      detectorColor: '#ff9a2e',
      theme: 'midnight',
      bpm: 126,
      players: [1, 2],
    },
    mole: {
      id: 'mole',
      retired: true, // 7.18.0: replaced by the standalone game `topo` (eight holes, one mole); kept so saved projects still open
      name: 'Topo Loco · Pega al Topo',
      subtitle: 'Golpea a los topos con el mazo antes de que se escondan',
      skill: 'Edición Feria · Reflejos y puntería',
      description: 'Una feria de recreativo: los topos asoman por su madriguera y tú los golpeas con el mazo al compás de la música de feria. Cada topo es una nota de xilófono.',
      variants: {
        1: { name: 'Topo Loco · 1 jugador', description: 'Dos madrigueras y un mazo para cada mano. Cada topo que golpeas toca una nota de la canción de feria.' },
        2: { name: 'Topo Loco · 2 jugadores', description: 'Cuatro madrigueras, dos para cada jugador (una por mano). Si dos topos salen a la vez, hay que golpear juntos.' },
      },
      colors: ['#ffd45c', '#ff4252', '#49dda5', '#e5edff'],
      laneNames: ['Topo Dorado', 'Topo Rojo', 'Topo Verde', 'Topo Blanco'],
      detectorColor: '#7bd86a',
      theme: 'ocean',
      bpm: 120,
      players: [1, 2],
    },
  };
  const THEMES = ['midnight', 'chalk', 'light'];
  const SKINS = ['pad', 'simon', 'target', 'card', 'cell', 'signal', 'track', 'horse', 'gate'];
  const GLYPHS = ['circle', 'diamond', 'bolt', 'star', 'heart', 'cross', 'flag'];
  function settings(data) {
    if (!data || !Object.hasOwn(GAMES, data.game)) return null;
    return { ...(data.game === 'palmbeat' ? { palmBeat: Beat.normalizeSettings(data.palmBeat) } : {}), ...(data.game === 'topo' ? { topo: Topo.normalizeSettings(data.topo) } : {}), game: data.game, theme: THEMES.includes(data.theme) ? data.theme : 'midnight', sound: data.sound !== false, motion: data.motion !== false, labels: data.labels !== false, volume: Math.max(0, Math.min(100, Number.isFinite(Number(data.volume)) ? Number(data.volume) : 45)) };
  }
  function make(kind) {
    let edition = null, editionPlayers = 1;
    if (kind.startsWith('palmbeat-')) {
      const two = /^palmbeat-(.+)-2p$/.exec(kind), twoKey = two && (two[1] === 'pinata' || PALM_EDITIONS[two[1]]?.players?.includes(2)) ? two[1] : null, key = twoKey || kind.slice(9);
      if (PALM_EDITIONS[key]) { edition = PALM_EDITIONS[key]; editionPlayers = twoKey ? 2 : 1; kind = 'palmbeat'; }
    }
    const players=kind==='palmbeat-1p'?1:kind==='palmbeat-2p'?2:(edition?editionPlayers:null);
    if(kind==='palmbeat-1p'||kind==='palmbeat-2p')kind='palmbeat';
    if (!Object.hasOwn(GAMES, kind)) throw new Error('Juego desconocido.');
    const p = { version: '4.0.0', nombre: GAMES[kind].name, board: 'uno', rungs: [], tablaMapeo: {}, plant: [], background: '', recreation: settings({ game: kind }), workspace: { plantWidth: 1200, plantHeight: 720, ladderWidth: 1200, ladderHeight: 900 } };
    if (kind === 'palmbeat') {
      if(edition){
        p.nombre=edition.variants?.[editionPlayers]?.name||edition.name;
        p.recreation.palmBeat=Beat.normalizeSettings({
          ...p.recreation.palmBeat,
          edition:edition.id,
          title:edition.name.split(' · ')[0].toUpperCase(),
          subtitle:edition.subtitle,
          welcome:edition.description,
          colors:edition.colors,
          boxColors:edition.colors,
          laneColors:edition.colors,
          laneNames:edition.laneNames,
          detectorColor:edition.detectorColor,
          theme:edition.theme,
          players:editionPlayers,
          playersLocked:false,
          goalMode:'perfect',
          finishOnGoal:true,
          levels:p.recreation.palmBeat.levels.map((lv,idx)=>({...lv,bpm:Math.round(edition.bpm*(idx===0?0.55:idx===1?0.9:1.12)),theme:edition.theme,...(edition.id==='drums'?{musicName:'Bongó en vivo'}:{})}))
        });
      }else if(players){p.nombre=`Palm Beat · ${players===1?'1 jugador':'2 jugadores'}`;p.recreation.palmBeat=Beat.normalizeSettings({...p.recreation.palmBeat,players,playersLocked:true,goalMode:'perfect',finishOnGoal:true});}
      const cfg=p.recreation.palmBeat,names=Beat.soloPinata(cfg)?['AMARILLO','ROJO']:['AMARILLO','ROJO','VERDE','BLANCO'];
      names.forEach((name,i)=>{
        p.tablaMapeo[`%I0.${i}`]={nombre:'PULSADOR_'+name,pin:null,tipo:'DI',wiring:'pullup-low',comentario:'Entrada física: vale 1 mientras se pulsa el guante'};
        p.tablaMapeo[`%I0.${i+4}`]={nombre:'DETECTOR_'+name,pin:null,tipo:'DI',comentario:'Sensor virtual: el objeto de este color está en la zona de clasificación'};
        p.tablaMapeo[`%Q0.${i}`]={nombre:'PISTON_'+name,pin:null,tipo:'DO',comentario:'Salida virtual del alumno: pulsador y detector de este color'};
        p.tablaMapeo[`%Q1.${i}`]={nombre:'LED_GUANTE_'+name,pin:null,tipo:'DO',comentario:'Refleja el pulsador por defecto; con bobina propia lo controla tu Ladder'};
        p.tablaMapeo[`%Q2.${i}`]={nombre:'VIBRADOR_'+name,pin:null,tipo:'DO',comentario:'Pulso automático por defecto; con bobina propia lo controla tu Ladder mediante driver ERM'};
        p.plant.push(P.create('vibration_motor',{label:'VIBRADOR_'+name,address:`%Q2.${i}`,x:120+i*260,y:555,width:130,height:95,color:GAMES.palmbeat.colors[i]}));
        p.plant.push(P.create('button_no',{label:'PULSADOR_'+name,address:`%I0.${i}`,x:100+i*260,y:170,width:210,height:100,color:GAMES.palmbeat.colors[i]}));
        p.plant.push(P.create('cylinder',{label:'PISTON_'+name,address:`%Q0.${i}`,x:100+i*260,y:400,width:210,height:100,color:GAMES.palmbeat.colors[i]}));
      });
      Object.assign(p.tablaMapeo,Beat.resultSymbols());
      Beat.ensurePairControls(p);
      const mapping=Beat.hardwareMapping(p.board,true,cfg);for(const[a,s]of Object.entries(mapping))p.tablaMapeo[a].pin=s.pin;
      p.tablaMapeo['%I1.0']={nombre:'OBJETO_EN_DETECTOR',pin:null,tipo:'DI',comentario:'Sensor virtual de presencia; sólo informativo'};
      Beat.ensurePlant(p,P.create);
      return p;
    }
    if (kind === 'topo') {
      p.nombre = 'Topo Loco · 8 madrigueras';
      p.recreation.topo = Topo.normalizeSettings({});
      p.tablaMapeo = Topo.gameSymbols(); // Arduino Uno map included: buttons D2-D9, LEDs D10-D13 + A0-A3, vibrator A4
      p.workspace = { plantWidth: 1300, plantHeight: 1160, ladderWidth: 1200, ladderHeight: 900 };
      Topo.ensurePlant(p, P.create);
      return p;
    }
    const count = { I: 0, Q: 0 };
    const signal = (prefix, name, comment) => {
      const n = count[prefix]++, a = `%${prefix}${Math.floor(n / 8)}.${n % 8}`;
      p.tablaMapeo[a] = { nombre: name, pin: null, tipo: prefix === 'I' ? 'DI' : 'DO', comentario: comment, ...(prefix === 'I' ? { wiring: 'pullup-low' } : {}) };
      return a;
    };
    function item(type, label, x, y, width, height, color, skin, patch = {}) {
      const o = P.create(type, { label, x, y, width, height, color, arcadeSkin: skin, volume: 35, frequency: 523, ...patch });
      const key = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_');
      o.address = signal(P.CATALOG[type].input ? 'I' : 'Q', key, P.CATALOG[type].input ? 'Pulsación momentánea del jugador' : 'Orden del programa');
      if (type === 'game_pad') o.lightAddress = signal('Q', key + '_LUZ', 'Enciende / revela el elemento y dispara su nota');
      if (type === 'game_cell') {
        o.xAddress = signal('Q', key + '_X', 'Mostrar X'); o.oAddress = signal('Q', key + '_O', 'Mostrar O');
      }
      if (type === 'game_track' || type === 'game_gate') {
        o.lowAddress = signal('I', key + '_ORIGEN', 'Sensor de origen / cerrado');
        o.highAddress = signal('I', key + '_FINAL', 'Sensor de llegada / abierto');
        if (type === 'game_track') o.reverseAddress = signal('Q', key + '_REINICIAR', 'Retorno inmediato al origen; prioridad sobre avance');
      }
      p.plant.push(o); return o;
    }
    const pad = (name, x, y, color, skin = 'pad', glyph = 'circle', w = 160, h = 160, frequency = 523) => item('game_pad', name, x, y, w, h, color, skin, { arcadeGlyph: glyph, frequency });
    const lamp = (name, x, y, color, glyph = 'star', w = 240, h = 120, frequency = 880) => item('game_signal', name, x, y, w, h, color, 'signal', { arcadeGlyph: glyph, frequency });
    if (kind === 'gato') {
      for (let n = 0; n < 9; n++) item('game_cell', `Casilla ${n + 1}`, 110 + n % 3 * 152, 135 + Math.floor(n / 3) * 155, 136, 124, '#5cd6d0', 'cell');
      lamp('Turno X', 660, 155, '#55d6cb', 'cross'); lamp('Turno O', 920, 155, '#ffb75a', 'circle');
      lamp('Victoria', 730, 335, '#ffcf73', 'star', 320, 170);
    }
    if (kind === 'simon') {
      GAMES.simon.colors.forEach((c,n) => pad(['Verde','Rojo','Amarillo','Azul'][n], 145 + n % 2 * 207, 150 + Math.floor(n / 2) * 218, c, 'simon', ['circle','diamond','bolt','star'][n], 190, 190, [329.63,440,261.63,392][n]));
      lamp('Escucha', 750, 165, '#fbc869', 'circle'); lamp('Tu turno', 750, 320, '#70dbb5', 'bolt'); lamp('Secuencia correcta', 750, 475, '#92b8ff', 'star');
    }
    if (kind === 'targets' || kind === 'memory') {
      const memory = kind === 'memory';
      for (let n = 0; n < 6; n++) pad(`${memory ? 'Carta' : 'Objetivo'} ${n+1}`, 100 + n % 3 * 195, 155 + Math.floor(n / 3) * 225, [GAMES[kind].colors[0],GAMES[kind].colors[1], '#68b8ed'][n%3], memory ? 'card' : 'target', ['star','bolt','diamond','bolt','diamond','star'][n], 165, 180, 330+n*85);
      lamp(memory ? 'Pareja correcta' : 'Acierto', 800, 190, '#7cdfad', 'star'); lamp(memory ? 'Intenta de nuevo' : 'Tiempo agotado', 800, 380, '#ff9e86', 'cross');
    }
    if (kind === 'reflex') {
      pad('Jugador azul', 100, 305, '#5daaff', 'pad', 'bolt', 280, 235); pad('Jugador coral', 810, 305, '#ff8376', 'pad', 'bolt', 280, 235);
      ['Preparados','Atentos','Ahora'].forEach((n,i)=>lamp(n,435,135+i*138,['#ff7c80','#ffc669','#6de0b3'][i],'circle',300,106));
      lamp('Gana azul',110,135,'#5daaff','flag'); lamp('Gana coral',830,135,'#ff8376','flag');
    }
    if (kind === 'race') {
      item('game_track','Nave azul',100,145,970,120,'#7ba7ff','track',{travel:5});
      item('game_track','Nave dorada',100,345,970,120,'#ffc66a','track',{travel:5});
      pad('Piloto azul',130,550,'#7ba7ff','pad','bolt',190,85); pad('Piloto dorado',840,550,'#ffc66a','pad','bolt',190,85);
      lamp('Bandera de llegada',450,525,'#81dfbe','flag',290,100);
    }
    if (kind === 'horses') {
      GAMES.horses.colors.forEach((color, n) => {
        const lane = n + 1, y = 130 + n * 128;
        item('game_track', `Caballo ${lane}`, 70, y, 760, 94, color, 'horse', { stepMode: true, steps: 150, travel: 5, frequency: 300 + n * 80 });
        pad(`Carril ${lane}`, 850, y + 4, color, 'pad', ['circle','diamond','bolt','star'][n], 135, 86, 300 + n * 80);
        lamp(`Gana ${lane}`, 1005, y + 4, color, 'flag', 135, 86, [523.25, 659.25, 783.99, 987.77][n]);
      });
      item('button_no', 'START', 70, 650, 130, 82, '#54e0b0', '', { frequency: 660 });
      item('button_no', 'REINICIAR', 220, 650, 150, 82, '#9db2ca', '', { frequency: 220 });
      item('lamp', 'CUENTA 3', 430, 650, 78, 82, '#ff5c69', '');
      item('lamp', 'CUENTA 2', 530, 650, 78, 82, '#ffbf4b', '');
      item('lamp', 'CUENTA 1', 630, 650, 78, 82, '#64e3a1', '');
      item('lamp', 'CARRERA ACTIVA', 730, 650, 110, 82, '#55d6cb', '');
      item('buzzer', 'SIRENA DE SALIDA', 1010, 650, 100, 82, '#f08b52', '', { frequency: 880, volume: 40 });
      p.workspace.plantHeight = 780;
    }
    if (kind === 'vault') {
      item('game_gate','Abrir cámara',670,145,390,360,'#ffc778','gate',{travel:2});
      for(let n=0;n<4;n++) { pad(`Tecla ${n+1}`,100+n%2*210,180+Math.floor(n/2)*190,['#74caba','#ffbe75','#90aaf0','#da9cda'][n],'pad',GLYPHS[n],170,155,330+n*110); lamp(`Paso ${n+1}`,680+n*97,550,'#71d6b3','circle',72,70); }
    }
    if (kind === 'reactor') {
      GAMES.reactor.colors.forEach((color, n) => pad(`Tecla ${n + 1}`, 95 + n * 255, 240, color, 'pad', ['circle','diamond','bolt','star'][n], 205, 205, [294,370,440,587][n]));
      pad('Iniciar', 95, 570, '#54e0b0', 'pad', 'flag', 180, 70, 660);
      pad('Reiniciar', 925, 570, '#9db2ca', 'pad', 'cross', 180, 70, 220);
      lamp('FRENESÍ', 400, 90, '#ff4dcb', 'bolt', 400, 115);
      lamp('REACTOR ESTABLE', 400, 510, '#66f0a8', 'star', 400, 120);
      lamp('PULSO INCORRECTO', 820, 90, '#ff657a', 'cross', 270, 115);
      const score = P.create('score_display', { label: 'Aciertos · C0', address: 'C0', x: 95, y: 90, width: 250, height: 115, color: '#31d6ff' });
      p.plant.push(score);
    }
    // Common physical controls also work through the standard I/O / Arduino pipeline.
    if (!['reactor', 'horses'].includes(kind)) {
      pad('Iniciar',830,640,'#66d8b5','pad','circle',115,45);
      pad('Reiniciar',970,640,'#9bb3ce','pad','cross',130,45);
    }
    if (kind === 'simon') lamp('Error',1030,320,'#ff7b85','cross',150,120,180);
    return p;
  }
  function glyph(kind) {
    const paths = { circle:'<circle cx="32" cy="32" r="17"/>',diamond:'<path d="M32 9 55 32 32 55 9 32Z"/>',bolt:'<path d="m36 5-23 29h17l-3 25 24-32H34Z"/>',star:'<path d="m32 6 8 17 19 3-14 14 3 19-16-9-17 9 3-19L5 26l19-3Z"/>',heart:'<path d="M32 54S7 38 7 22C7 7 25 8 32 20 39 8 57 7 57 22c0 16-25 32-25 32Z"/>',cross:'<path d="m15 15 34 34m0-34L15 49"/>',flag:'<path d="M13 57V9m0 2c13-10 24 10 39 0v27c-15 10-26-10-39 0"/>' };
    return `<svg viewBox="0 0 64 64" aria-hidden="true" class="arcade-glyph" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${paths[kind] || paths.circle}</svg>`;
  }
  const escape = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function graphic(o) {
    if (!o.arcadeSkin && !['game_track','game_gate','game_signal'].includes(o.type)) return null;
    const icon = glyph(o.arcadeGlyph), label = escape(o.label);
    if (o.type === 'game_cell') return `<button class="physical-control arcade-control arcade-cell" aria-label="${label}"><span class="game-mark"></span><span class="arcade-cell-id">${label}</span></button>`;
    if (o.type === 'game_pad') { const custom = /^data:image\/(png|jpeg|webp);base64,/.test(o.arcadeImage || '') ? `<img class="arcade-custom-image" src="${escape(o.arcadeImage)}" alt="">` : ''; return `<button class="physical-control arcade-control arcade-${escape(o.arcadeSkin || 'pad')}" aria-label="${label}">${custom}<span class="arcade-idle-face">${o.arcadeSkin === 'card' ? glyph('diamond') : icon}</span><span class="arcade-active-face">${icon}</span><span class="arcade-touch-ring"></span><span class="arcade-key-name">${label}</span><i class="arcade-led"></i></button>`; }
    if (o.type === 'game_signal') { const custom = /^data:image\/(png|jpeg|webp);base64,/.test(o.arcadeImage || '') ? `<img class="arcade-result-image" src="${escape(o.arcadeImage)}" alt="">` : icon; return `<div class="arcade-result"><span class="arcade-result-icon">${custom}</span><strong>${label}</strong><span class="arcade-result-status">En espera</span><i class="arcade-spark s1"></i><i class="arcade-spark s2"></i><i class="arcade-spark s3"></i><i class="arcade-spark s4"></i></div>`; }
    if (o.type === 'game_track') {
      const custom = /^data:image\/(png|jpeg|webp);base64,/.test(o.arcadeImage || '') ? `<img class="arcade-horse-image" src="${escape(o.arcadeImage)}" alt="">` : '';
      const runner = o.arcadeSkin === 'horse' ? `${custom || '<svg class="arcade-horse" viewBox="0 0 120 70" aria-hidden="true"><path d="M24 34c7-15 18-22 38-19l19 3 12-12 15 5-6 21-19 8-15 17H52l9-19-22 6-15 17H9l15-27Z" fill="currentColor" stroke="#f5fbff" stroke-width="2"/><path d="M73 19 60 5M82 20 77 4M34 44 27 65M71 40l8 24" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="98" cy="15" r="2" fill="#07111d"/></svg>'}` : '<svg class="arcade-ship" viewBox="0 0 120 64" aria-hidden="true"><path class="arcade-exhaust" d="M28 20 0 32l28 12" fill="currentColor"/><path d="m20 8 50 6 42 18-42 18-50 6 10-24Z" fill="currentColor" stroke="#e8f3ff" stroke-width="2"/><path d="m65 23 27 9-27 9Z" fill="#0f283d"/><path d="M40 19v26" stroke="#fff" stroke-opacity=".6" stroke-width="3"/></svg>';
      const background = /^data:image\/(png|jpeg|webp);base64,/.test(o.arcadeBackground || '') ? `<img class="arcade-track-background" src="${escape(o.arcadeBackground)}" alt="">` : '';
      return `<div class="arcade-track ${o.arcadeSkin === 'horse' ? 'arcade-horse-track' : ''}">${background}<div class="arcade-track-grid"></div><span class="arcade-start-line"></span><span class="arcade-finish-line"></span><span class="arcade-position-start">1</span><span class="arcade-position-finish">${Number(o.steps || 50) + 1}</span><div class="arcade-travel">${runner}</div><span class="arcade-progress">${o.stepMode ? `Posición 1 / ${Number(o.steps || 50) + 1}` : '0%'}</span></div>`;
    }
    if (o.type === 'game_gate') return `<div class="arcade-vault"><div class="arcade-treasure">${glyph('diamond')}<span>ACCESO ABIERTO</span></div><div class="arcade-vault-door"><span class="arcade-vault-ring">${glyph('cross')}</span><span class="arcade-vault-lock">CÁMARA DE SEGURIDAD</span></div><i class="arcade-vault-bolt a"></i><i class="arcade-vault-bolt b"></i></div>`;
    return null;
  }
  const api = { GAMES, PALM_EDITIONS, BASIC, THEMES, SKINS, GLYPHS, settings, make, glyph, graphic };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LadderArcade = api;
})(typeof window === 'undefined' ? globalThis : window);
