# Palm Beat 7.6.3 — clasificador industrial rítmico

## 7.18.0 — Topo Loco sale de Palm Beat

Topo Loco ya no es una edición de Palm Beat: desde 7.18.0 es un **juego aparte** (`game:'topo'`, contrato `topo-whack-v1`): ocho madrigueras, un solo topo al azar cada vez y sin objetos combinados, con ocho pulsadores (teclado, pantalla o Arduino D2–D9) y un circuito Ladder por madriguera
(`PULSADOR_n + TOPO_n_ARRIBA → MARTILLO_n`). Sus reglas, señales, Arduino, escena, música y pruebas están en CLI_README.md y docs/CONTEXTO_CLAUDE_CODE.md (sección 7.18.0), en docs/REFERENCES_TOPO_7180.md y en docs/VALIDATION_7_18_0.md.
Las dos tarjetas «Topo Loco» con banda (1P/2P) se retiraron de la galería de Recreativo (`PALM_EDITIONS.mole.retired`); el código de la edición `mole` (cancionero, kit y banco `fair`, mundo en `palm-beat-worlds.js`) se conserva para abrir proyectos guardados, y el kit/banco `fair` los reutiliza el nuevo juego.
Palm Beat no cambia: el contrato `palm-sorter-v4`, las señales, los pines y el firmware son los de siempre, y los 16 juegos terminados de Palm Beat siguen en `private/juegos-terminados-7.18.0/` junto al de Topo Loco. `window.PalmBeatUI` es ahora un `Proxy` que habla con el juego del proyecto abierto.

## 7.17.0 — Clásico con canción, Drum Session y Topo Loco

Petición del propietario tras 7.16.0: que Clásico «tenga su propia canción y personalidad» y dos versiones nuevas en Recreativo, para una o dos personas:
una «tipo batería (instrumento musical)» con bombo e hi-hat en la de dos, y otra de «pegarle al topo» como los juegos de feria. Ladder, señales, pines, firmware y
contrato palm-sorter-v4 no cambian. Con `songs:false` los generadores de Clásico siguen idénticos a 7.14.0 (los mismos hashes, probado).

**Clásico con canción (`classic1` Turno nocturno, `classic2` Doble turno).** Entran en el cancionero con `scale/tpl/riffs/cells` como las ediciones: La menor,
plantilla `machine` (secuenciador de pistones: notas repetidas a contratiempo) y Re dórico, plantilla `duet` (dos operadores se pasan la frase, respuestas adelantadas
una semicorchea). Kits nuevos `factory` (acero: bombo con anillo metálico, caja con rechinar, hi-hats 808, yunque) y `duo` (808 largo, palmada, cencerro), bancos de
parches `factory` y `duo` (acid, campanas de acero, clavinet, bajo redondo, colchón) y cubetas propias (tolva de acero con franjas de peligro y lámpara de sodio; módulo
doble A/B con dintel dividido cian/magenta). Fondo con iluminación propia (`sceneryClassic`: lámparas de sodio y reloj que marca las tres; dos focos, uno por turno).
**La partitura aleatoria sigue intacta y elegible**: el ajuste `songs` (por defecto `true`, en Ajustes → «Música y ranking de esta versión») la recupera. Con `songs:false`,
`Identity.resolve(cfg)` devuelve la identidad de 7.15.0 (`LEGACY_CLASSIC`, `legacy:true`, fuera de `IDENTITIES` y de `list()`), `Songs.songOf` es `null`, `feelOf` es `null`,
las cubetas son las planas de siempre y `categoryExtras` es `{}`: **su categoría de ranking no cambia** y los récords anteriores siguen comparables. El de Clásico con canción
es aparte (`{edition:'classic', songs:'palm-songs-v1'}`). `Audio.setIdentity` compara el objeto (las dos identidades de Clásico comparten id).

**Drum Session (`drums`, 1P/2P).** Primera canción de tipo **groove** (`kind:'groove'` en `palm-beat-songs.js`): en vez de un riff con alturas, la partitura es el patrón de
batería. Cada groove tiene una cadena de 32 pasos (dos compases de semicorcheas) por tambor; el dígito es el nivel a partir del cual el golpe entra en la carta del jugador y `9` lo
deja a la banda (golpes fantasma, hi-hat abierto, redobles). Carriles: caja y tom (primer jugador), bombo y hi-hat (segundo): con una persona la banda conserva el bombo y el hi-hat.
Un aplauso es el platillo crash. La banda toca todo lo que la carta no tiene (`grooveGhosts`), un fallo deja el hueco, y la pulsación aceptada suena como el tambor de su carril
(`hitEvents` devuelve `drums`, no notas). En los coros se alternan caja (J1) y bombo+hi-hat (J2) golpe a golpe. Medio tiempo en intro y versos, redoble de pre-estribillo,
estribillo a todo volumen y puente como solo (`song.moods` sustituye el reparto del puente). Kit `rock` y banco `rock` (bajo, guitarra «chug» y abierta por Karplus-Strong con
saturador, órgano, lead); la guitarra y el riff reutilizan las capas `comp/stab/hook` (`pick` elige fundamental y quinta). E menor (Em–C–G–D). Mezcla `mix` 0,66.

**Topo Loco (`mole`, 1P/2P).** Canción tonal (Sol mayor, plantilla `hop`: dobles y apoyaturas staccato; polca de feria «oom-pah»). Cada carril es una barra de xilófono: **(Retirado de la galería en 7.18.0: ahora hay un Topo Loco aparte, con ocho madrigueras, ver arriba. El código de la edición `mole` se conserva para abrir proyectos guardados.)**
`voices` marimba/xilófono (1P) y tuba/marimba/xilófono/glockenspiel (2P). Kit `fair` (toms de madera, mazo, silbato) y banco `fair`.

**`palm-beat-worlds.js` (nuevo, se carga tras `palm-beat-fx.js` y antes de la escena; precacheado).** Agrupa lo que la escena y los efectos necesitarían en docenas de ramas: los
objetos que viajan por la banda (fichas de tambor y topos que asoman de la tierra: `pop`), el fondo (tarima con focos, bafles y público / feria con noria y banderines), la textura de la
banda, el arco de entrada, el actuador (baqueta que cae / mazo), las piezas de las tarjetas, y los efectos (ambiente, reacciones a las notas que suenan, ráfagas, fallos y la acción al
pulsar: `sticks`, `mallet`). `FX.prims` expone las primitivas de dibujo; `FX` y `Stage` consultan el módulo al usarlo (`worlds()`/`W()`), de modo que las otras versiones nunca lo tocan.
`PalmBeatArt.bin(edition, g, w, h, u, col, i, info)` recibe `info` (`n`, `combined`, `players`): cada cubeta de Drum Session es un instrumento distinto (caja, tom, bombo, hi-hat, platillo).
`artOf(cfg)` en la escena elige el juego de cubetas (`classic1/classic2` sólo con canción).

**Recreativo.** `PALM_EDITIONS.<id>.players:[1,2]` + `variants` generan dos tarjetas por versión (`palmbeat-drums`, `palmbeat-drums-2p`, `palmbeat-mole`, `palmbeat-mole-2p`);
`A.make` lee el sufijo `-2p`; `drawEditionPreview(..., players)` dibuja dos o cuatro objetos. Las ediciones anteriores conservan su única tarjeta. **Corrección:** al abrir una versión se
mezclaba la última configuración guardada aunque fuera de otra (título, nombres de carril, incluso la edición); ahora se conservan las preferencias pero la identidad de otra
versión no se cuela (`scripts/browser/verify-palm7170-gallery.cjs`, con control negativo).

**Mezcla.** `SONG_TRIM` (1,35) alcanza ahora también a Clásico: su `mix` baja (0,88/0,78) para volver a la sonoridad de antes. Drum Session mezcla el riff y las guitarras con la
velocidad de una melodía de otra edición (medido: el riff sonaba ≈ 10 dB por debajo). Los recortes de sonoridad de los parches nuevos salen de `measure-voices.cjs`; los 41 de 7.16.0 se
conservaron tal como se publicaron.

**Herramientas y pruebas.** `tests/palm-beat-drums7170.test.cjs` (9), las pruebas de 7.15/7.16 ampliadas a diez identidades, `scripts/browser/verify-palm7170.cjs` (todas las versiones,
1P/2P y Clásico aleatorio × normal/pantalla completa/reducido), `verify-palm7170-gallery.cjs`, `preview-lab.cjs` (tarjetas), `art-lab.cjs` y `palm-beat-songs-report.cjs` (ahora con
`classic1`, `classic2`, `drums` y rollo con nombre de tambor). Juegos terminados privados: 18 archivos (nueve juegos × 1P/2P) en `private/juegos-terminados-7.17.0/`.
Referencias y límites: docs/REFERENCES_PALM_BEAT_7170.md. Evidencia: docs/VALIDATION_7_17_0.md.
El audio no se puede escuchar aquí: la evidencia es objetiva (partitura, sonoridad por parche, espectro, sesiones reales).

**Publicada y verificada el 20-11-2026** en study-do (242 archivos) y zolvek-mx (624; copia comercial exportada, 4/4 editoriales, distribución verificada), sólo Hosting, liberaciones completadas. 654/654 Node. En ambos orígenes: 232 archivos del precaché idénticos byte a byte, versión 7.17.0, nueve rutas privadas en 404, 231 recursos en caché, recarga y Worker sin conexión correctos, TOP 6 ordenado (`scripts/browser/verify-palm-release.cjs`), Novedades (sin leer, persistente, notas cambiadas, móvil y movimiento reducido) correcto, galería con 21 tarjetas y las cuatro nuevas abriendo su versión (`verify-palm7170-gallery.cjs`), y sesiones reales por URL con el jugador perfecto (zolvek 16/16 con 0 fallos; study-do 15/16 en la pasada y la restante repetida aparte con 0 fallos: cuadros detenidos por la carga de la máquina, ver docs/VALIDATION_7_17_0.md). La matriz local de 42 sesiones (356 aciertos, 0 fallos), el banco de coste relativo (las versiones nuevas cuestan lo mismo que Spider-Beat), el perfil por función, el barrido de escena (192 renders, ocho tamaños, 0 errores), los 18 `.ladder` privados de `private/juegos-terminados-7.17.0/` (18/18 ganados) y Google Chrome 154 como navegador independiente (12 sesiones, 0 fallos) están en docs/VALIDATION_7_17_0.md. `scripts/browser/verify-offline59.cjs` sigue fijado a 5.9.0: usar `verify-palm-release.cjs`. Sin placa física ni escucha humana.

## 7.16.0 — Una canción por versión, tu parte es la melodía, instrumentos nuevos y escena que responde

Petición del propietario tras 7.15.0: música «muchísimo más enganchante, rítmica y sincronizada con las acciones del
usuario, con sinergia rítmica y armónica, personalizada por temática», y animación, efectos y estética «muchísimo más
profesionales y únicos» en cada versión. Ladder, señales, pines, firmware, contrato palm-sorter-v4 y los generadores del
modo Clásico no cambian (hashes idénticos a 7.14.0, probado).

**Cancionero (palm-beat-songs.js, puro y determinista).** Las seis ediciones tienen una canción: celdas de cuatro compases
(intro, verso, pre-estribillo, estribillo, puente) con un acorde por compás, dos riffs de dos compases por celda y una tonalidad
que sube en cada vuelta. Un riff son cuatro «pilares» (notas del acorde en los tiempos 0, 2, 4 y 6) más una plantilla rítmica
(funk, bounce, latin, carol, ma, sparkle) que añade pasos de escala, síncopas, armonía y adornos que sólo toca la banda. Desde
el nivel 3 cada plantilla mueve o quita notas (firma rítmica: funk adelanta un golpe, latino hace 3-3-2, dojo deja silencios).
Las canciones sólo se usan en 4/4 y sin notas autorales; Clásico y los archivos con partitura propia no cambian.

**Tu parte es la melodía.** `_makePhase` (palm-beat-model.js) elige la partitura del jugador del mismo riff que toca la banda,
según el nivel de dificultad (tier): etapa 1 = cuatro pilares, luego armonías, palmadas (aplausos), notas en cada pulso, tríadas
y cuatro voces. El carril es la altura de la nota (cada pilar su carril; 1P: bajo/alto), así el rojo/amarillo/verde/blanco son
cuatro instrumentos. Las filas llevan `p` (altura, carril, tipo) y las fases `cell0, tier, count, song, section`. La banda toca
todo lo que la partitura no tiene (`ghostEvents`) y deja el hueco de lo que sí tienes; un error deja el hueco y apaga un momento
el tono de la banda (`musicTone`). La selección respeta el suelo de 340 ms de forma circular por prioridad.

**Instrumentos (palm-beat-voices.js).** Motores `sub` (osciladores en unísono + filtro), `fm`, `ks` (Karplus-Strong
prerenderizado y afinado con playbackRate) y bancos por mundo sonoro. Cada parche tiene un recorte de sonoridad (LUFS-M ponderada K)
medido por `scripts/browser/measure-voices.cjs` y escrito entre marcadores en el archivo. Hi-hats con banco metálico estilo 808
(razones de Tone.js MetalSynth, MIT; código propio). Mezcla por rol (`ROLE_GAIN`), limitador final y pulsación adelantada ≤ 90 ms
que cae sobre la rejilla.

**Escena.** Cubetas temáticas (palm-beat-art.js, caché de raster): cápsula con telaraña, tubería con ladrillos, olla de
talavera con papel picado, chimenea con nieve, tambor taiko y tarro de gelatina, con placa para el nombre y contador. La
escena recibe las notas que de verdad suenan (`Audio.visualEvents`: melodía, bajo, batería, acordes, jugador) y cada ambiente
reacciona (ventanas, monedas, luces del trineo, farolillos, corazones…). El estribillo tiene «drop» (destello, golpe de cámara,
ráfaga temática) y los banners dicen la sección en el idioma de cada versión.

**Hallazgo corregido de 7.15.0.** `palm-beat-model.js` se carga antes que `palm-beat-identity.js` y resolvía la identidad al
cargarse: en el navegador las ediciones no tenían curva de tempo ni swing propios (sólo en Node). Ahora el modelo resuelve sus
módulos al usarlos. El ranking de cada edición se separa por canción (`categoryHash` incluye edición y versión del cancionero);
el de Clásico no cambia.

**Herramientas y pruebas.** `scripts/browser/render-palm-audio.cjs` (render fuera de línea con la clase real, WAV, LUFS, bandas,
espectrograma, stems por capa), `measure-voices.cjs`, `art-lab.cjs` (el escenario real a un instante, a PNG),
`verify-palm7160.cjs` (ocho versiones × normal/pantalla completa/reducido) y `tests/palm-beat-songs7160.test.cjs`.
`scripts/palm-beat-songs-report.cjs` imprime la partitura (`score`), el rollo de piano por compás con banda frente a jugador (`roll`), las
invariantes de jugabilidad (`charts`) y el minutaje de cada sección en un render (`timeline`).
El audio no se puede escuchar aquí: la evidencia es objetiva (partitura con comprobación armónica, sonoridad y espectro).
Referencias y límites: docs/REFERENCES_PALM_BEAT_7160.md. Evidencia: docs/VALIDATION_7_16_0.md.

**Publicada y verificada el 13-11-2026** en study-do (241 archivos) y zolvek-mx (610; copia comercial exportada, 4/4 editoriales, distribución verificada),
sólo Hosting, liberaciones completadas. 645/645 Node. En ambos orígenes: 231 archivos del precaché idénticos byte a byte, versión 7.16.0, nueve rutas privadas
en 404, 230 recursos en caché, recarga y Worker sin conexión correctos, TOP 6 ordenado (`scripts/browser/verify-palm-release.cjs`), Novedades (sin leer, persistente,
notas cambiadas) correcto, y 16 sesiones reales por URL (ocho versiones, normal y pantalla completa) con 0 fallos. La matriz local de 24 sesiones, sesiones largas de 75 s,
los 14 `.ladder` privados en la app nueva, un navegador independiente (MCP Chrome DevTools) y los renders de audio están en docs/VALIDATION_7_16_0.md. `scripts/browser/verify-offline59.cjs`
está fijado a la versión 5.9.0 y ya no sirve: usar `verify-palm-release.cjs`. Sin placa física ni escucha humana.

## 7.15.0 — Identidad por versión, acciones al pulsar y pantalla completa inmersiva

Petición del propietario: más personalidad en cada versión (efectos, sonido y
música sincronizados, animaciones profesionales, ritmo propio), una acción propia
al pulsar (p. ej. la telaraña de Spider-Beat que atrapa el objeto) y una pantalla
completa mucho más inmersiva. Las «versiones» son Clásico 1P/2P y las seis
ediciones de arcade-model.js (spiderman, mario, pinata, santa, martial, plush).

**Archivos nuevos** (cargados en este orden y precacheados en sw.js):
`public/palm-beat-identity.js` → `public/palm-beat-sound.js` → `public/palm-beat-media.js`
(existente) → `public/palm-beat-fx.js` → `public/palm-beat-stage.js` (existente).
Pruebas: `tests/palm-beat-identity7150.test.cjs` (23) y el test de ediciones
ahora carga los tres módulos como globals de navegador. Verificación:
`scripts/browser/verify-palm7150.cjs` (ocho versiones × normal/pantalla
completa/movimiento reducido, bot perfecto por el teclado real).

**Identidad (`PalmBeatIdentity`)**: ocho registros (classic1, classic2 y las seis
ediciones) resueltos con `resolve(cfg)` (edición + jugadores). Campos: `palette`,
`feel {swing,bpmStep,bpmMax,sync}`, `words`, `fx {ambient,burst,action,shake,punch,flash,text}`,
`sound {kit,voices,space,mix,lift,lanes,sfx{hit,perfect,pair,miss,combo,stage,go,press}}`
y `score` (acordes, patrones de 16 pasos «.1-9», riff de bajo, comp, pad, arp,
gancho en grados de escala, build/marks). `swingBeat(b,s)` es la única función de
swing compartida por modelo, música y visuales. Para añadir una versión: un
registro nuevo + sus recetas en palm-beat-sound.js (la prueba de identidades
exige que todo nombre referenciado resuelva).

**Modelo** (`feelOf` en palm-beat-model.js): sólo ediciones; curva de tempo
`level.bpm + etapa·bpmStep` con tope, swing en cada posición de beat y
anticipaciones de una semicorchea (desde la 2.ª etapa, determinista por semilla
y etapa, sólo si el hueco previo sigue ≥ 360 ms; el piso de 340 ms se conserva).
Clásico no ejecuta ninguna de estas ramas: la prueba compara hashes con la
línea base 7.14.0.

**Sonido** (`PalmBeatSound`): recetas PCM por capas (sweep/tone/noise/metal/fm,
normalizadas) para seis kits (spider, chip, latin, sleigh, taiko, soft) más
comunes (clap, anvil, conga, cowbell, servo, rayos…); bancos de voces
(tabla de onda + ADSR + filtro + vibrato) y `identityEvents({identity,from,to,seed,phases,notes,heat})`,
pura y con ventanas exactas [from,to). Energía = etapa (0–3) + 1 si el combo lo
pide (`heat` por compás, memoizado en `Audio.heatFor`). `mode:'overlay'` (Clásico)
añade capas sobre `arrangementEvents` sin tocarlo; `'full'` reemplaza el
groove. `Audio`: `setIdentity` (kit, reverb por convolución, eco al tempo,
profundidad del sidechain, trim `mix`), `musicalVoice` con banco/filtro/vibrato/
pan, `press`, `milestone`, `jingle`, `levels` (analizador de 12 bandas). Todo
nodo opcional se comprueba antes de crearse (los contextos de prueba mínimos
siguen funcionando).

**Visual** (`PalmBeatFX`): funciones puras de (tiempo de juego, eventos, bandas
de audio); sin partículas retenidas. `begin` calcula cámara/impacto/flash y
recoge las acciones; `ambient` (ocho ambientes que evitan HUD y escáner con
`slots`), `hits` (ráfagas, fallos, palabras, anillos de aproximación y acciones),
`overlay` (capa de luz CSS, fiesta de victoria, HUD y título en pantalla completa,
banners). Seguimiento de pulsaciones por contexto (WeakMap): flanco del guante →
objetivo = nota con ese carril dentro de su ventana; `objectAt` replica la
trayectoria del escenario; sin flanco (aplauso dedicado) la acción nace del
acierto. El escenario aporta `handAnchors`, `hudBand` (banda superior sólo en
pantalla completa), `boxSize`, `travel`; todo envuelto en try/catch con
`fxFault` por lienzo. Calidad adaptativa (`adaptQuality`): EMA del intervalo
real; 3 niveles; las acciones nunca se degradan.

**UI**: `data-edition` en `#palm-beat` (skins CSS), `audio.setIdentity` al
preparar, flanco de pulsación → `audio.press` en `beforeScan`, `audio.milestone`
en eventos `combo`, animaciones WAAPI de cuenta atrás y veredicto, `audioBands`
al dibujar. CSS: `.pb-fxlayer` (viñeta, destello, tinte, brillo), reglas
`#workspace-content:fullscreen … .pb-is-playing` (barra translúcida, estadísticas
DOM ocultas visualmente pero accesibles, atrezo táctil).

**Estado y límites reales**: audio comprobado de forma numérica (render fuera
de línea de cada versión: sin recorte, niveles equilibrados) y con WAV en
`output/audio/`; en este entorno nadie pudo escucharlo, así que el timbre es
una decisión de diseño por revisar de oído. Visuales comprobados con Chromium
sin GPU; los equipos con GPU rinden mejor. No se conectó Arduino ni hardware
físico. Los temas son composiciones originales y dibujo procedimental: no hay
muestras, logotipos ni música de terceros.

**Juegos terminados privados (13-11-2026).** `node scripts/palm-beat-owner.cjs --all` escribe en
`private/juegos-terminados-<versión>/` (carpeta 700, archivos 600, ignorada por git, fuera de Hosting, del paquete
USB y de la copia comercial) un .ladder por juego y modalidad —Clásico y las seis ediciones × 1 y 2 jugadores, 14 en
total— más un LEEME.md. Cada archivo es el inicio público de su versión (mismo tema, niveles y mapa Uno) con
`playersLocked` y el clasificador resuelto: una regla por color, pulsador + detector → pistón (6 elementos en 1P,
12 en 2P). La aplicación no deja cambiar 1P↔2P en un proyecto con código (selector `[data-players]` de
palm-beat-ui.js), por eso hay un archivo por modalidad y las ediciones no llevan «cuatro circuitos por si acaso».
El generador (`buildFinishedGame`, `validateFinishedGame`, `playPerfect`; aditivos, `buildOwnerProject` no cambia)
valida con el motor real todas las combinaciones y una sesión perfecta de 150 s que clasifica todos los colores.
`scripts/browser/verify-finished-games.cjs` abre los archivos reales en la app local (rechaza cualquier URL que no
sea localhost), gana cada partida con un bot por teclado (GANAR %Q3.0 activo, 0 fallos) y comprueba que sin programa
la app no empieza. Pruebas: tests/palm-beat-owner.test.cjs (incluye controles negativos y la guarda de privacidad).
Los .ladder privados anteriores de private/ no se tocaron. Nunca cargar estos archivos en un sitio publicado.

## 7.14.0 — Pistón combinado opcional para aplausos

Ajustes → Aplauso y palmas en mesa ofrece «Pistón combinado para aplausos»,
desactivado por defecto e independiente del modo de entrada. Activar y guardar
añade APLAUSO I1.6, DETECTOR_COMBINADO I1.5 y PISTON_COMBINADO Q6.0, virtuales.
El alumno programa dos contactos + bobina; Programar permite añadir la regla
explícitamente. No se añade código al activar, ni se duplican escritores. La
banda de aplausos y planta muestran el cilindro PC gobernado por esa salida.
Los barriles de mesa conservan detectores y pistones de color; un barril combinado
usa sólo su detector y nuevo pistón cuando la opción está activa.

Desactivar restaura la ruta anterior y oculta las piezas nuevas de planta,
conservando variables, código, GPIO y geometría. Se rechaza atómicamente una
dirección nueva ya ocupada. TOP6 separa reglas; firmware y dependencias intactos.
Guía: docs/PALM_PISTON_COMBINADO.md. Evidencia: docs/VALIDATION_7_14_0.md.


## 7.13.0 — Aplauso separado opcional

Ajustes y Guantes ofrecen «Aplauso y palmas en mesa». Por defecto sigue el modo
actual; al elegir «Aplauso separado», el barril combinado usa un control de
pareja independiente y los dos barriles separados usan los pulsadores de mesa.
No se modifican gráficos, audio, patrones ni circuitos del alumno. La cabina
comunica los colores del aplauso al mismo Ladder de pulsador + detector → pistón,
conservando la lectura eléctrica independiente de los GPIO de mesa.

Entradas %I2.0–%I2.5 y pulsadores de planta sólo se añaden al activar la opción;
1P usa una pareja y 2P hasta seis. En Arduino hace falta un contacto adicional
por pareja, con pin libre configurable en E/S. Cuatro pulsadores solos no miden
el choque. El inicio USB explica las entradas faltantes; mapas conservan ocupados.
El .ladder guarda la opción; TOP6 separa modalidades. Al desactivarla se conserva
el cableado y se restaura el comportamiento previo. Sin cambios de firmware.
Guía: docs/PALM_APLAUSO_SEPARADO.md; evidencia: docs/VALIDATION_7_13_0.md.


## 7.12.0 — Guantes y salidas entre placas con un USB

La red principal + secundarias I²C conserva detectores virtuales, guantes,
GPIO de LEDs/vibradores y circuitos del alumno. Cada señal física elige placa
+ pin; SDA/SCL reservados y direcciones automáticas. Modos 1P y 2P verificados
con Ladder y puntuación reales, serial/GPIO simulados. No se programó hardware
físico. Modelos, montaje, preparación y límites de latencia/captura:
docs/MULTIPLES_PLACAS_I2C.md. La alternativa USB independiente se conserva.


## 7.11.1 — Permiso de red local explicado

Completa la ampliación USB 7.11.0 con el paso de permitir acceso a la red local
cuando se usa Agente desde una web pública. Guía y error de conexión explican
ese requisito del navegador y la alternativa http://localhost:3000. No consulta
permisos con APIs experimentales ni elude el consentimiento del navegador.
Ambas webs con Agente y dos puertos simulados superan la prueba al conceder
el permiso en un contexto de navegador desechable. Sin cambios de protocolo,
firmware ni pines. Evidencia de la función: docs/VALIDATION_7_11_0.md;
publicación final: docs/VALIDATION_7_11_1.md.


Publicación final 09-11-2026: study-do `644895e330f70786` y zolvek-mx
`dd86fce38a5f55f0`, sólo Hosting. 581/581 Node; 4/4 editoriales y build587.
Ambas webs verificadas con Web Serial/Firmata y Agente local (permiso de red
local concedido), dos placas eléctricas simuladas, Ladder cruzado, Palm,
remapeo, fallos/reconexión y localización visual por cable. Mensaje sin permiso
probado en study-do sin abrir USB. Offline207, Worker/TOP6 y Novedades correctos.
218/222 archivos idénticos, privados ausentes y portada comercial200. Sin
placas ni hubs físicos conectados. Detalles: docs/VALIDATION_7_11_1.md.

## 7.11.0 — Ampliación con varias placas USB

Hasta ocho placas de los perfiles existentes, combinables, con un Ladder en la
computadora. Cada Arduino usa un USB. Si al equipo le faltan puertos, se conecta
un hub USB de datos al equipo y cada placa al hub; no se necesita un segundo
conector USB en Arduino ni cablear TX/RX/I²C entre placas. La guía interactiva
muestra ambas topologías, los pasos y sus límites. No es ejecución autónoma.

E/S permite añadir/nombre/modelo de placa; cada variable elige placa + pin.
Direcciones I/Q/M/T/C y programas anteriores se conservan. GPIO ocupado y alias
se validan dentro de su placa; D2 se puede repetir entre placas distintas.
Datos nuevos: devices[{id,name,board}] y symbol.device (main por omisión).
normalizeProject, firma de hardware, monitor, Palm, inspector y propuesta de
GPIO reconocen la placa. No se serializan objetos SerialPort ni puertos USB.

Tarjetas con número/color/nombre/modelo/tensión, pines propios y actividad de
entrada. Localizar por cable comprueba retirada/reconexión del USB antes de
ejecutar, detecta placa equivocada o hub retirado y no adivina roles de clones.
Etiquetas HTML descargables e imprimibles. Si cambia un puerto sin identidad
inequívoca, se pide elegirlo de nuevo. Agente compara número de serie cuando
está disponible. En USB directo los permisos se eligen por placa.

Group + SerialLink (Web Serial) y AgentGroup (Node) mantienen codecs independientes,
verifican todas las capacidades/modos y filtran I/Q por placa. Una entrada de
una placa puede controlar una salida de otra mediante el motor real. No se
habilitan salidas hasta completar la verificación. Fallos invalidan el grupo,
detienen Ladder y envían apagado a los enlaces disponibles. Requiere verificación
y Simular explícitos al volver; modo Planta permite simular sin hardware.
El Agente vigila latidos y propiedad exclusiva de la red. Cambiar sólo pines/
polaridad verifica el mismo grupo; cambiar modelos/topología desconecta. La
exportación autónoma de una red se bloquea con explicación y abre Conectar.

Puente 5.6.0 y HEX Uno sin cambios; actualizar el Agente para la API de varias
placas. Sin nuevas dependencias ni soluciones privadas. Guía completa:
docs/MULTIPLES_PLACAS_USB.md. Evidencia: docs/VALIDATION_7_11_0.md. Pruebas con
serial/GPIO simulados, sin placas ni hubs físicos conectados.


## 7.10.2 — Pulsadores a GND y a positivo

E/S distingue «A GND · activo LOW · pull-up interno» de «A positivo · activo
HIGH · pull-down externo». La segunda usa INPUT sin pull-up: pulsador al positivo
de la placa y resistencia de 10 kΩ entre pin y GND. Cada fila explica su esquema
y tensión. Se pueden mezclar ambas polaridades en la misma placa. El antiguo
pullup-high se conserva como opción avanzada: HIGH con pull-up activa la entrada
al dejar el circuito abierto; no representa la pulsación a positivo.

Un contrato inputWiring compartido determina polaridad y pull-up en Firmata
(USB directo y Agente) y exportación .ino. Cambiar sólo el cableado vuelve a
verificar el mismo puerto. El monitor USB muestra valor lógico físico también
con el programa detenido, separado del nivel HIGH/LOW y de la fuente usada por
Ladder. Nano A6/A7 y GPIO sin pull-up ofrecen sólo polarización externa; al
cambiar de pin se conserva el sentido lógico. Los .ladder mantienen su cableado.
No se cambia firmware, HEX, GPIO asignado ni el significado de modos anteriores.

561/561 Node; 12 perfiles con 16 combinaciones de niveles y bobinas Ladder;
C++ del puente real y del .ino exportado ejecutados con GPIO simulado, 16 estados
idénticos. 14 compilaciones oficiales de placas modernas. Navegador local:
Uno, Mega, Nano ESP32 y UNO R4 WiFi en 1P/2P, entradas propias, aciertos, timers,
polaridad y puerto conservados, monitor detenido y revisión 390/1366 px. Sin
placa física conectada. Detalles: docs/VALIDATION_7_10_2.md.


Publicada el 05-11-2026: study-do `a590a8d1b47393dc` y zolvek-mx
`6740564644f3c26e`. 561/561 Node, 4/4 editoriales, build comercial de 585
archivos. Ambas URLs: cuatro recorridos mixtos de Uno/Nano ESP32 en 1P/2P,
Nano A6/A7, cambios de polaridad en el mismo puerto, Ladder/temporizador/GPIO/
acierto correctos y sin errores JS; USB simulado. Offline205, Worker/TOP6 y
Novedades correctos. Privados ausentes y portada comercial200. Sin prueba con
placa física. Evidencia: docs/VALIDATION_7_10_2.md.

## 7.10.0 — Arduino modernos con mapas específicos

Se añaden seis perfiles independientes: uno_r4_wifi, nano_esp32, nano_every,
nano_33_iot, nano_rp2040_connect y mkr_wifi_1010 (12 perfiles en total). Incluyen
pines de conector, tensión, RAM y núcleo/FQBN oficiales. Control en vivo por USB;
no se incorpora transporte Wi-Fi/Bluetooth. La preparación nativa del navegador
sigue siendo sólo Uno R3; los modelos nuevos se cargan con Agente local o IDE.

Puente 5.6.0 con ramas específicas antes de los perfiles genéricos ESP32/RP2040.
Nano ESP32 usa referencias D0–D13/A0–A7 (A0=17), excluye RGB interno y traduce
con constantes D/A para ambos modos de numeración del IDE. El .ino exportado
hace lo mismo. Nano Every permite A6/A7 como digitales; RP2040 Connect excluye
NINA/IMU/micrófono y A6/A7 del módulo, usa A4/A5 como digitales RP2040; MKR A0=15.

Palm Beat ofrece propuesta de GPIO compatible en todos los perfiles, conservando
asignaciones del alumno. Guía y dibujo muestran placa/pines/tensión reales.
USB muestra información del modelo y el método de preparación, sin confundir
radio integrada con un transporte inalámbrico de la aplicación.

547/547 Node; auditoría del fuente C++ contra los 12 perfiles más Nano ESP32
legacy; 14 compilaciones reales (puente + exportación de seis modelos, Nano
ESP32 en ambos modos) y cinco FQBN AVR anteriores. HEX Uno 3712 bytes y manifiesto
SHA-256 regenerados para el nuevo fuente. Sin placas físicas ni escrituras USB.
Evidencia y publicación: docs/VALIDATION_7_10_0.md.

Publicación 03-11-2026: study-do `c415811b574d93b0` y zolvek-mx
`5899648400396d1f`, después de exportación comercial, 4/4 editoriales y build de
585 archivos. La web principal supera los 12 recorridos de GPIO/temporizadores/
aciertos en los seis modelos, 1P/2P, con USB simulado. Vista comercial local
verificada a 390/1366 px con Nano ESP32 y MKR. Sin errores JS; Worker, TOP6,
Novedades y recarga offline con 205 recursos correctos en ambas webs.

Verificación pública final: cada web supera 12 recorridos (seis modelos,
1P/2P) con GPIO/temporizador/acierto y USB simulado, sin errores JS. 206 archivos
idénticos por destino, nueve rutas privadas ausentes y portada comercial HTTP 200.
Sin placas físicas conectadas. Evidencia: docs/VALIDATION_7_10_0.md.

## Auditoría de placas — 03-11-2026

La 7.9.1 ofrece seis perfiles concretos, sin compatibilidad universal. Auditoría
exhaustiva de índices GPIO 0–127 por perfil: fuente real del puente compilado con
GPIO simulado, capacidades binarias concordantes con project.js y Firmata,
modos/entradas/salidas y protección de ocupados/alias correctos. Puente compilado
con Arduino AVR 1.8.8 para Uno, Nano actual/antiguo, Mega y Leonardo. ESP32
WROOM-32 y Pico RP2040 comprobados con GPIO simulado; sin compilación específica
ni placa física. 38 pruebas de hardware dirigidas aprobadas. USB directo prepara
únicamente Uno clásico/R3; otros perfiles requieren Agente/núcleo o IDE. No se
modifica/publica la aplicación por esta auditoría. Detalles y evidencia:
docs/HARDWARE_AUDIT_2026_11_03.md. Repetible con
`node scripts/audit-board-mapping.cjs`; no abre puertos ni descarga núcleos.

## 7.9.1 — Variables y pines libres con Palm Beat

Se separa `canMapPin` (capacidad de asignación) de `physical`/`virtual` (origen
actual). Una %I o %Q propia sin pin puede recibir cualquier GPIO compatible
libre, también A0–A5 del Uno. Sólo las direcciones exactas de detectores,
pistones y estados/resultados del juego quedan sin GPIO; ya no se reservan
bytes enteros %I1/%I2. %I1.6/7, %I2.6/7 y las %Q libres admiten uso propio.
Las memorias %M, timers y contadores siguen siendo internos. Etiquetas de entrada,
salida, origen y ocupante explícitas; pinout y capacidad se actualizan al editar.
Se respetan alias de pines físicos y límites de entrada de cada placa. La nueva
variable usa las 128 direcciones I/Q/M admitidas, evitando las del contrato virtual.

El inicio deja de rechazar entradas propias con GPIO. En USB sólo exige los
pulsadores de la modalidad (dos o cuatro); LEDs y vibradores son opcionales.
El comprobador Worker recibe `recreation.game` para validar el contrato real.
Los resultados virtuales siguen siendo contactos de sólo lectura: por ejemplo,
ERROR → TP → bobina %Q propia con GPIO, junto a los circuitos de clasificación.

Preparar mapa sólo completa señales del juego sin pin, conservando cableado,
nombres y variables propias. Prioriza los pines sugeridos disponibles y después
otros compatibles libres. Abre un borrador; Aplicar usa la sincronización USB
existente y Cancelar no modifica el proyecto. Si no quedan pines, conserva todo
y señala las señales pendientes. No hay cambios de firmware ni dependencias.
Evidencia y publicación: docs/VALIDATION_7_9_1.md.

Publicada y verificada el 03-11-2026: study-do `5728f8a3f67cef50` y
zolvek-mx `9d7f23aad6864b99`. Check y 533/533 pruebas Node; 4/4 editoriales y
build comercial de 585 archivos. Ambas webs públicas superan altas I/Q/M,
asignación A0/A1/A2, circuitos guiados, GPIO adicional y ERROR → TP → GPIO con
Web Serial/Firmata reales y electricidad simulada, en 1P/2P. Aciertos con guantes
simulados correctos, dos entradas sin feedback opcional en 1P, propuesta aplicada
y cancelada sin perder pines y sin reabrir USB. Sin errores JS. Offline de 205
recursos, Worker, TOP6 y Novedades correctos. 206 archivos idénticos y nueve
rutas privadas ausentes por origen; portada comercial HTTP 200. Sin placa física.

## 7.9.0 — Inicio con scroll y márgenes de derrota

Inicio usa altura de contenido y scroll nativo; se elimina el recorte interno
que impedía alcanzar controles al100% de zoom. Preview acotado, región con foco
para Home/End y scroll por rueda/tacto, también en vistas combinadas/fullscreen.

Presupuesto confirmado por el usuario: en PERFECTOS cada fallo consume1 unidad
del margen lives; un BIEN es válido, no consume margen ni suma PERFECTO. En puntos
se configuran lossPoints (presupuesto) y errorPoints (coste por fallo),1–10000000;
no se reducen score/perfect ganados. Infinito usa sólo errorStreak contra lives;
cualquier acierto reinicia racha y acumulación gráfica. misses conserva el total
histórico de errores. lossProgress() es la fuente de margen restante, HUD, barra,
sonido y alertas. El TOP6 incluye lossProtocol y los parámetros de la categoría.

PERDER_AMARILLO/ROJO/VERDE/BLANCO Q5.0–3 dan pulsos150 ms por fallo relacionado
con el color: objeto esperado sin clasificar y guante incorrecto/anticipado.
Combinación fallada carga una sola penalización y activa sus colores. Alertas
CASI_PERDER_50/30/10/5 Q5.4–7 se mantienen cuando queda <=ese% del presupuesto;
son acumulativas y usan enteros para no redondear umbrales. Pausa conserva
alertas pero limpia pulsos. Ganar, terminar manualmente, parar/reiniciar limpian
avisos; en derrota por presupuesto quedan activos con PERDER. Resultados sólo
lectura, sin GPIO; imagen Q real, monitor, contactos y40 elementos de planta.

Sin dependencia ni cambio de firmware/pines/circuitos privados. Evidencia:
docs/VALIDATION_7_9_0.md. Se conserva el agradecimiento a Sairus.


Publicación 03-11-2026: study-do `08b4c2fa37403928` y zolvek-mx
`34c66a5a77947c27`, tras exportación comercial. 528/528 pruebas Node, 4/4
editoriales y build comercial de 585 archivos. En cada web pública se comprobaron
32 combinaciones de menú (cuatro anchos, 1P/2P y cuatro vistas), scroll táctil,
rueda/teclado y fullscreen, además de los tres modos de presupuesto con Q5 y TP
reales en Ladder; sin errores JS. Offline de 205 recursos, Worker, TOP6 y avisos
de Novedades correctos. 206 archivos idénticos y nueve rutas privadas ausentes
por origen; portada comercial HTTP 200. Evidencia: docs/VALIDATION_7_9_0.md.

## 7.8.0 — Dos Palm Beat, resultados por color y pantalla completa

Recreativo muestra Palm Beat · 1 jugador y Palm Beat · 2 jugadores. Los alias
palmbeat-1p/2p crean proyectos canónicos game=palmbeat con playersLocked y
programa vacío,2/4 guantes respectivamente. Guardan ajustes por modalidad;
se conserva lectura de los archivos y ajustes compartidos anteriores.

Resultados virtuales de sólo lectura sin GPIO: GANAR_AMARILLO/ROJO/VERDE/BLANCO
%Q4.0–3 (pulso150 ms en cualquier acierto), PERFECT_AMARILLO/ROJO/VERDE/BLANCO
%Q4.4–7 (sólo PERFECTO). Una combinación activa sus colores, errores no activan
éxitos. Se reflejan en la imagen Q real, monitor, nombres/señales y32 elementos
de planta. El alumno los lee como contactos para sus bobinas/timers/LED/motores.

Inicio y Ajustes ofrecen goalMode perfect/score/infinite; perfectTarget1–999 y
scoreTarget1–10000000 por nivel. Las actividades nuevas generan hasta la meta
sin límite de tiempo; GANAR Q3.0 queda activo y completan la partida al cumplirla.
Infinito continúa hasta perder/terminar, con GANAR0. Se separa generación endless
de finishOnGoal: los archivos sin los campos nuevos conservan su anterior
hito de PERFECTOS (y duración si era finito) hasta elegir un modo. El ranking
incluye modo, meta y modalidad en su categoría. Reiniciar/paro limpian estados.

Cierre explícito antes de resetear la vista, descarte de hidratación de sesiones
anteriores y cambios de vista sin cerrar/reabrir el diálogo modeless. Se eliminan
fitGame diferidos de Palm y se guardan por dueño los de los demás juegos. No se
reprodujo consistentemente el negro anterior; se endurecen estas transiciones
y se comprueba20 aperturas alternadas sin recargar, con píxeles/frames reales.

Fullscreen promueve sólo workspace-content: el editor queda fuera. Mantiene
vista Juego/Ladder+Juego/Planta+Juego/triple, pausa/reinicio/salida, selector legible
y E/S opcionales dentro. Lienzo >85% de la altura en Juego y controles táctiles
superpuestos. En móvil la pausa no depende de una barra que queda fuera del área.
Evidencia: docs/VALIDATION_7_8_0.md.

Publicada7.8.0 y verificada: study-do `fc47ac9a8af27a20`, zolvek-mx
`bc4cdd33abb7fe21`. Check y520/520 Node,4/4 editoriales, build585. Ambas URLs:
20 reaperturas alternadas sin recarga, metas3 modos/Q4/TP reales, fullscreen
vistas/E/S/pausa/móvil y cierres desde fullscreen; cero errores JS. HTTP200,
206 archivos idénticos por origen, privados ausentes, offline205 recursos,
Worker/TOP6/Novedades correctos y portada Zolvek200. USB simulado21/21 y audio
real con Worker correctos. No se probó placa física ni se cambió su firmware.
 Sin dependencias nuevas ni cambio de firmware.


## 7.7.2 — Movimiento Ladder sin falsas superposiciones

La validación anterior exigía112 px entre símbolos, pero los programas privados
usan contactos separados110 px. Además comprobaba todo el plano al mover una
sola pieza, bloqueando incluso bobinas alejadas de esos contactos. Ahora se
compara el rectángulo real100×72 compartido por dibujo y selección. Arrastre y
flechas pasan los elementos que se mueven: sólo se valida el grupo contra las
piezas externas; no se penaliza geometría previa entre piezas que no se mueven
ni se altera la distribución interna del grupo. Insertar usa la misma geometría.

Superposición real con otra pieza restaura el movimiento. Se conservan cables,
referencias y GPIO; mover no reconecta una bobina que el usuario haya desconectado.
Sin migración de archivos ni cambios de PLC, Palm Beat o hardware. Evidencia:
docs/VALIDATION_7_7_2.md.

Publicada7.7.2: study-do `1ca12857f03d03f6`; zolvek-mx `6fad2230977206d2`.
Check y511/511 Node,4/4 editoriales, build585. Ambas URLs: edición real1P/2P
con arrastre/teclado/grupo/colisión/zoom/undo-redo/recarga, cables y GPIO
conservados, programa válido y cero errores JS;1884/390 px. Offline205 recursos,
Worker/TOP6/Novedades correctos. Sólo Hosting; los privados no se modifican.



## 7.7.1 — Detectores visibles y actualización pendiente

Se comprobó la versión7.7.0 con los .ladder privados reales en infinito: el
barril cierra su detector NA sin pulsar, en1P/2P y los cuatro colores. La captura
del usuario indicaba7.6.3 durante cuenta atrás. No se atribuye retrospectivamente
su fallo a una causa no observada; la prueba confirma la señal en la versión
actual y se mejora su legibilidad.

El contacto cerrado sin corriente tiene marco/fondo azul, puente grueso y placa
CERRADO. El contacto con corriente conserva verde. La cabecera del plano muestra
la leyenda en RUN y recupera los atajos en edición; no cambian la imagen I/Q,
los criterios ni la duración de señales. También aplica a otras prácticas.

El estado de copia offline es un botón nativo para buscar actualizaciones.
Si hay una pendiente muestra Actualizar CodeGO, incluso al cerrar Más tarde o
cambiar online/offline. Reabre la confirmación existente, guarda y actualiza
sólo con acción del usuario. Se conserva la caché coherente y el trabajo local.
Evidencia: docs/VALIDATION_7_7_1.md.

Publicada7.7.1: study-do `a06f13b0ca9a3cdb`; zolvek-mx `364d860642cebe8f`.
Check y508/508 Node,4/4 editoriales, build585. Ambas URLs: cierre en infinito
con .ladder reales1P/2P y cuatro colores sin pulsar (24/48 muestras por origen),
cero errores JS,390–1872 px;206 recursos idénticos, privados ausentes, offline205,
Worker/TOP6/Novedades correctos y portada comercial200. Actualización con dos
service workers reales: aviso persistente, sin recarga forzada, guardado y offline.



## 7.7.0 — Uno USB directo y recuperación de Palm Beat

El panel USB permite preparar el Uno clásico / R3 ATmega328P desde Web Serial,
con selección/permiso de puerto y confirmación de reemplazo del sketch. El cliente
STK500v1 propio comprueba chip, excluye bootloader y verifica cada byte leído.
HEX de 3712 bytes compilado con AVR 1.8.8 desde el fuente publicado; manifiesto
SHA-256, instrucciones y procedencia en public/firmware/UNO_BRIDGE.txt. No sirve
para Uno R4/WiFi Rev2. El botón Arduino de Palm abre control en vivo; exportar
un .ino autónomo no conecta sus sensores virtuales. La firma autónoma se explica
como conexión pendiente y ofrece preparar USB, sin falso estado conectado.

Al verificar USB, Palm migra teclado/tacto a mixto y guarda el ajuste; indicadores
y aciertos usan esa fuente. Entradas físicas mantenidas se restauran cada scan
tras parar/arrancar el PLC. Lecturas UART recuperables admiten un stream renovado,
con límite de intentos y guardas para que una sesión vieja no cierre otra nueva.
Puente 5.5.3: muestreo 2 ms, estabilidad 5 ms, cambios inmediatos y heartbeat50 ms;
no cambia el watchdog2 s ni la lógica/mapeo del alumno. Fuente y HEX concordantes.

Errores de Canvas y contextlost pausan la partida y muestran recuperación HTML;
se conserva puntuación, programa y vista. El rAF continúa tras una excepción,
los observadores ignoran lienzos viejos y se liberan bitmaps al cambiar de vista.
La recuperación usa Canvas normales para todos los cachés anidados conservando
resolución/efectos. Sin nuevas dependencias. Novedades conserva las gracias a Sairus.
Evidencia: docs/VALIDATION_7_7_0.md. No hay placa física conectada en este entorno.
Publicada7.7.0 y verificada: study-do `afa0c0464b0ae20e`, zolvek-mx
`2655d4d3b7927553`. 508/508 Node,9/9 carga nativa, cinco perfiles AVR compilados,
bucle C++ de GPIO/rebotes,4/4 editoriales y build585. Ambas webs:13 pruebas USB
simuladas (21/21 PERFECTOS 2P,3/3 aciertos1P,29 páginas verificadas, Canvas/UART),
HTTP200,206 archivos idénticos, nueve rutas privadas ausentes, offline205 recursos,
Worker/TOP6/Novedades correctos y cero errores JS. Portada Zolvek200.



La actividad representa una línea de clasificación industrial automatizada con un sistema de **una banda independiente por mano y otra para aplausos**, barriles cilíndricos de acero laminado de 200L, pórtico de escaneo óptico multiespectral, cilindros neumáticos pesados con amortiguación, retenedor hidráulico de fin de línea con compresión progresiva de barriles por atasco, consola de manos procedurales para 1 y 2 operadores, y tolvas de recepción por color.

El alumno programa en Ladder la lógica del PLC: cuando un objeto ingresa bajo el haz del detector óptico virtual, el operario debe activar el pulsador o combinación de guantes correspondiente en el instante exacto. El Ladder del alumno acciona el pistón neumático para desviar la pieza a su tolva. Si el operario no presiona a tiempo o presiona una combinación errónea, el barril continúa por la cinta hasta acumularse contra el tope de fin de línea, arrugándose y aplastándose progresivamente contra los anteriores hasta que se alcanza el límite máximo de vidas/capacidad y se produce el paro total por atasco.

## Programación del alumno

En **Programar** se eligen tres componentes mediante selectores de color: pulsador de guante, detector óptico virtual y pistón neumático virtual. El asistente compila exclusivamente la regla seleccionada directamente en el AST del editor Ladder del alumno; no inyecta soluciones cerradas ni plantillas ajenas. Cada circuito está formado por dos contactos normalmente abiertos (NO) en serie y una bobina estándar. Inicio, pausa, reinicio, evaluación, modo de jugadores los cuatro LED físicos de señalización y los cuatro vibradores pertenecen a la aplicación de control. No se requieren marcas intermedias, flancos de memoria ni confirmaciones complejas.

Existen dos proyectos independientes:
1. **1 Jugador (1P)**: el alumno programa las líneas Amarillo (%I0.0) y Rojo (%I0.1): 2 circuitos y 6 elementos Ladder.
2. **2 Jugadores (2P)**: los alumnos programan en equipo los cuatro colores (Amarillo %I0.0, Rojo %I0.1, Verde %I0.2 y Blanco %I0.3): 4 circuitos y 12 elementos Ladder. Ambos jugadores colaboran en la misma línea, compartiendo la puntuación y el límite de atasco/vidas.

| Color | Pulsador físico | Detector virtual | Pistón virtual | LED físico reservado | Vibrador ERM reservado |
| --- | --- | --- | --- | --- | --- |
| Amarillo | %I0.0 · D2 | %I0.4 | %Q0.0 | %Q1.0 · D8 | %Q2.0 · D6 (driver) |
| Rojo | %I0.1 · D3 | %I0.5 | %Q0.1 | %Q1.1 · D9 | %Q2.1 · D7 (driver) |
| Verde | %I0.2 · D4 | %I0.6 | %Q0.2 | %Q1.2 · D10 | %Q2.2 · D12 (driver) |
| Blanco | %I0.3 · D5 | %I0.7 | %Q0.3 | %Q1.3 · D11 | %Q2.3 · D13 (driver) |

Este contrato **sustituye el protocolo 6.x** de aceptar/listo/error/resetAck. Las plantillas públicas de inicio se distribuyen limpias sin elementos. Las soluciones oficiales de referencia se conservan exclusivamente en `private/` con permisos `600`, fuera del despliegue público de Hosting.

## Bandas por mano y barriles de acero laminado de 200L

Palm Beat 7.2.0 introduce una reingeniería visual y ergonómica completa para resolver de raíz el amontonamiento de piezas y garantizar una legibilidad visual instantánea:

### 1. Barriles Industriales de Acero (200L)
- **Proporciones esbeltas**: Ancho reducido en un 50% (`w = size * 0.52`, frente al antiguo `size * 0.94`), más que duplicando el espacio abierto entre objetos consecutivos en la banda.
- **Renderizado 2.5D de precisión**: Cuerpo cilíndrico metálico con gradiente especular horizontal, doble aro de rodadura laminado (chimes superior e inferior), tapa circular con tapón de llenado de 2" y tapón de venteo de 3/4", placa serigráfica central de clasificación por carril y costura de soldadura en el fondo.

### 2. Separación de gestos

- **Una mano en mesa:** un barril de su color sobre su propia banda.
- **Varias manos en mesa:** un barril por color, en bandas distintas. Comparten
  exactamente el mismo `note.at` y coordenada horizontal durante la aproximación,
  por lo que llegan al detector juntos. No hay portador ni barra de unión.
- **Un aplauso:** una pieza con dos mitades de color, correspondientes a los dos
  guantes que chocan. Su banda lleva la etiqueta APLAUSO. No equivale a apoyar
  ambas manos sobre la mesa.
- **1P:** dos bandas de mano (amarillo/rojo) y una de aplauso.
- **2P:** cuatro bandas de mano y una de aplauso. Los seis pares conservan sus
  dos colores. La animación de las manos las acerca entre sí al aplaudir.
- Tras acertar, las piezas de mesa van por separado a su tolva de color;
  el aplauso combinado va entero a COMBINADOS. Los contadores reflejan las piezas.

El contrato físico sigue usando sólo I0.0–I0.3; no se necesita I2 para aplaudir.
Cuatro pulsadores detectan colores simultáneos, no contacto físico entre guantes.

### 3. Fraseo rítmico anti-amontonamiento
- Los patrones se estructuran rigurosamente en **frases musicales de 4 compases (4-beat bars)** con silencios y pausas estratégicas de respiración.
- Separación temporal mínima garantizada ($\ge 340$ ms), eliminando micro-desplazamientos fraccionarios caóticos y permitiendo una lectura cómoda y natural de la partitura rítmica.
- Estructura de llamada y respuesta, con repetición, variaciones y dificultad gradual.

## Consola de Operador con Manos Procedurales (1P y 2P)

- **1 Jugador**: 2 manos procedurales anatómicas (Izquierda y Derecha) sobre la mesa de trabajo de titanio con strike pads de neopreno.
- **2 Jugadores**: 4 manos procedurales (P1 Izq, P1 Der, P2 Izq, P2 Der) alineadas perfectamente debajo de las 4 bandas correspondientes.
- **Cinemática en tiempo real**:
  - Respiración sutil en reposo.
  - Anticipación previa (elevación suave de la mano a menos de 220 ms del objetivo).
  - Golpe seco y aplanamiento elástico con ondas de choque expansivas en la mesa para notas de palma.
  - Elevación en el aire, rotación hacia el centro y colisión acústica de palmas para notas de aplauso.
  - Indicadores visuales de vibración háptica en la palma de cada guante.

## Acumulación y deformación de barriles por atasco (Barrel Crushing)

- Los barriles fallados continúan hasta el tope de fin de línea con retenedor hidráulico y baliza ámbar.
- Se arrugan y deforman en acordeón (`drawCrushedBarrel`) según la presión de atasco, con pliegues deformados, tapones de venteo botados y sellos de rechazo en cruz.
- Al alcanzar el número máximo de vidas (cajas/barriles configurados), se declara paro de emergencia por colapso de línea.

## Beat, armonía y sincronización

Batería PCM original de nueve instrumentos, bajo, acordes y pequeñas melodías
por color comparten una tonalidad estable por partida. La progresión Cm–Ab–Eb–Bb
se transporta según la semilla; cada fase usa su origen temporal real. Los golpes
musicales de las piezas coinciden con `note.at`, sin retocar los tiempos del juego.
La respuesta táctil al pulsar es inmediata; la respuesta melódica cae en la marca
del objeto o en la siguiente subdivisión de la fase. No se superponen escalas
independientes al conseguir combos. La música importada conserva sólo los efectos
percusivos del gesto, para no añadir otra tonalidad sobre una canción desconocida.

AudioContext y Worker mantienen 1.5 s de programación. La pausa cancela también
los ticks y tonos pendientes de la cuenta regresiva. Los efectos de error y el
reinicio se conservan. Las marcas visuales de la banda comparten el origen de fase.

## Verificación y pruebas

```sh
npm run check
npm test
node --test tests/palm-beat-stage.test.cjs tests/palm-beat.test.cjs tests/palm-sorter-audio.test.cjs
# Con playwright-core en NODE_PATH:
node scripts/browser/verify-palm720.cjs http://localhost:3000/
node scripts/browser/verify-palm720-audio.cjs http://localhost:3000/
node scripts/browser/verify-palm700.cjs http://localhost:3000/
```

Se conservan las mejoras visuales, el atasco, las vidas configurables y las
soluciones privadas de Gemini. La programación del alumno se conserva. Se añaden cuatro salidas reservadas
para vibradores ERM al mapa de cuatro entradas y cuatro LED. Validación:
docs/VALIDATION_7_3_0.md.
La prueba USB utiliza GPIO simulado; no se conectó una placa física. La muestra
original de 21 s y su análisis se guardan en output/audio/PalmBeat-7.2-Demo.wav y
output/audio/palm720-analysis.json; no contienen música de terceros.


## 7.3 — Recuperación, identidad e impactos

Una pulsación antes de la ventana del detector cuesta una vida, pero deja el
próximo objeto pendiente. Tras un rechazo se exige soltar todos los pulsadores;
una pulsación mantenida ya no encadena rechazos al llegar los siguientes objetos.
El atasco y fin por agotar vidas siguen vigentes. Los errores sin objeto no
crean un falso barril rechazado y se retira su recuadro rojo persistente.

Los aciertos dibujan anillos expansivos, chispas de los colores involucrados y
estelas de eyección. El efecto dura 760 ms, usa fórmulas sin partículas retenidas
y consulta como máximo 14 eventos recientes. Movimiento reducido conserva una
marca estática; efectos desactivados retiran los destellos. Se agregan buffers
PCM originales de impacto y brillo a la respuesta de percusión, sin descargas
ni dependencias nuevas. Prueba de mezcla y coste: verify-palm730-effects.cjs.

Cada persona necesita nombre; en 2P deben ser distintos incluso cambiando acentos,
mayúsculas o espacios. TOP 6 elige una mejor marca por persona/pareja y categoría;
el orden de los dos nombres no crea una pareja diferente. El historial/exportación
conserva las partidas válidas. Los nombres identifican localmente, sin cuentas
ni validación de identidad remota.

## Cuatro vibradores en planta y Arduino

Cada guante tiene un componente `vibration_motor` animado y su salida Q2.0–Q2.3.
La cabina emite 80 ms para un perfecto y 55 ms para un buen acierto, sólo en los
colores correctos. Guantes ofrece una prueba manual de 100 ms por canal. Pausa,
fin, paro del motor Ladder y cambio de proyecto cancelan la vibración del juego.
Los LED siguen reflejando el pulsador físico, independientemente del acierto.

D6/D7/D12/D13 controlan drivers de micromotores ERM; D8–D11 siguen siendo LED.
Ningún motor se alimenta directamente del GPIO. Usar alimentación según el motor,
tierra común y diodo en paralelo al motor (cátodo al positivo). Un LRA requiere
controlador específico. Fuente: [Arduino — Transistor motor control](https://docs.arduino.cc/learn/electronics/transistor-motor-control/).

Los proyectos anteriores reciben los cuatro símbolos y motores sin alterar sus
circuitos ni pines existentes; Guantes aplica el mapa nuevo sólo al pulsar
Preparar mapa. Las copias privadas ya tienen 12 GPIO mapeados; las plantillas
públicas conservan el Ladder vacío y pines sin asignar. Sólo se programa pulsador
+ detector → pistón: 2 circuitos 1P o 4 circuitos 2P. Q1 y Q2 son reservadas.

Las pruebas USB usan transporte simulado y el codec Firmata de producción. La
resolución de salida depende del scan real y del transporte, no se garantiza
un pulso eléctrico exacto de 55/80 ms sin medir el montaje físico.


## 7.4 — Reutilización visual y música con más cuerpo

Materiales y figuras se conservan en una caché acotada, sin bajar la resolución
del lienzo ni simplificar sus detalles. OffscreenCanvas produce imágenes
inmutables; los navegadores sin esa API conservan Canvas. La caché por contexto
admite 96 imágenes o 8 M píxeles; las expulsadas cierran su ImageBitmap. El fondo
ahora usa la resolución real del dispositivo. Menos reconstrucción de texturas,
brillos, manos y barriles en cada frame; pausa conserva el dibujo hasta cambiar
sus indicadores o tamaño. HUD y texto de la siguiente pieza sólo mutan al cambiar.

La respuesta visual de tecla/tacto ocurre antes del siguiente scan. Eso no
activa pistones ni valida golpes: el motor Ladder real conserva su evaluación.
Se mantienen debounce, reloj de audio, dificultad gradual, infinito y Arduino.

Cuatro patrones de bombo, acentos de caja/hi-hat, rellenos, bajo sincopado y
acordes cortos reemplazan el acompañamiento más vacío. La armonía avanza entre
fases iniciales cortas, en la misma tonalidad por semilla. Tres tablas armónicas
reutilizables alimentan una fuente por nota. Panorámica izquierda/derecha según
1P/2P y una breve reducción del acompañamiento al bombo dejan espacio al ataque.
El Worker sólo programa la porción nueva del horizonte de 1.5 s. Pausa cancela
fuentes, horizonte y automatizaciones; música importada no recibe otro bajo ni
armonía que podrían desafinar con ella. Pruebas: docs/VALIDATION_7_4_0.md.

## 7.5.0 — Tu parte completa la música y las señales explican su origen

El acompañamiento reserva el instrumento de cada objeto: bombo amarillo, caja
roja, tom verde y ride blanco. El gesto de aplauso dispara una palmada conjunta.
Percusión y notas de la misma armonía responden al acierto real del PLC; la
música ya no interpreta automáticamente la parte que el jugador ha fallado.
Se mantiene el reloj AudioContext y el horizonte incremental de 1.5 s. Las notas
de respuesta comienzan al aceptar el acierto, sin esperar otra rejilla lejana.
Cada ocho aciertos se completa una frase musical; el indicador de pulso muestra
la llegada de objetos y el juicio muestra adelanto/retraso. Pausa cancela también
las colas largas de los platillos. Se conserva la escena industrial, el DPR
nativo y las explosiones acotadas; no se incorpora ningún framework nuevo.

Nombres y señales ofrece cuatro vibradores Q2.0–Q2.3, renombrado compartido con
Ladder/planta y distinción entre entrada/salida Arduino, detector/pistón virtual
sin GPIO y memoria interna %M. El selector de variables y el editor de pines
muestran el mismo origen; éste impide asignar GPIO a los elementos gráficos.
Aplicar asignaciones conserva los comentarios. Mesa correcta: un pulso háptico;
aplauso correcto: dos pulsos, separados por semicorchea o corchea a tempos altos
para conservar un intervalo perceptible. El scan introduce su resolución física;
no se promete sincronización mecánica al milisegundo. Las ondas de los guantes
representan Q2, no cualquier pulsación errónea. Inicio/reset siguen en la cabina.

Referencias consultadas en GitHub y límites de incorporación:
docs/REFERENCES_PALM_BEAT_750.md. Evidencia: docs/VALIDATION_7_5_0.md.
Se conserva el agradecimiento a Sairus dentro de Prácticas revisadas.

Publicada y verificada 7.5.0: study-do `7b12ea81c218ada7`; zolvek-mx
`094efd9523f597e6`. Check y 492/492 Node; 4/4 editoriales y build comercial de
581 archivos. Ambos orígenes: HTTP200, offline201 recursos, 202 archivos idénticos
a su distribución y nueve rutas privadas ausentes. Novedades/leído, señales,
pines bloqueados para elementos virtuales y comentarios conservados en móvil y
escritorio; cero errores JS en los recorridos. Portada comercial HTTP200.
Prueba Arduino por protocolo simulado, no con placa física.


## 7.6.0 — Espacio de trabajo integrado y resultados programables

Un único selector ofrece Ladder, planta, Ladder+planta, juego, Ladder+juego,
planta+juego y los tres paneles. La biblioteca de componentes ya no cambia la
vista para Palm Beat; al elegir otra disposición se conservan zoom y posición.
Abrir menús o iniciar/reiniciar no cambia la disposición. Pantalla completa
amplía el documento completo. El adaptador móvil ya no sustituye una vista
combinada por planta al cambiar de tamaño; reutiliza el mismo selector en la
barra inferior. Se retiran accesos duplicados de cabina/planta y el control
Simular del PLC se oculta mientras la partida está activa sin pausar.

Monitor plegable de E/S: nombre, dirección, bit, GPIO/origen y función, con filtros
para pulsadores, detectores, pistones, LED, vibradores, resultados y todas las
señales. Proyectos nuevos incluyen el mapa Uno de cuatro entradas y ocho salidas.
Los anteriores conservan su configuración; los pines pendientes muestran la
propuesta. Pulsadores de planta, teclado y tacto alimentan el mismo antirrebote,
Ladder y evaluación según la fuente seleccionada.

| Salida virtual del juego | Lectura desde el Ladder |
| --- | --- |
| %Q3.0 GANAR | Enclavada al completar una partida finita con objetivo aprobado. Infinito no tiene victoria final. |
| %Q3.1 PERDER | Enclavada por atasco o por objetivo no aprobado. Finalizar manualmente no es derrota. |
| %Q3.2 ACIERTO | Pulso de150ms por clasificación correcta. |
| %Q3.3 ERROR | Pulso de150ms por error o pieza no clasificada. |

Son sólo lectura y sin GPIO: se usan como contactos, no como bobinas destino.
Los pulsos rápidos incluyen un intervalo bajo de40ms para conservar flancos.
Reiniciar limpia los resultados; el paro los borra. La cabina mantiene LED y
vibradores automáticos salvo que el alumno escriba una bobina para esa salida.
Entonces manda su Ladder: p.ej. ACIERTO → TP → VIBRADOR. El constructor gráfico
ofrece esas condiciones y salidas, protege resultados como destino y la
comprobación mantiene intacta la exigencia pulsador+detector→pistón.

El Ladder y sus timers continúan después de victoria/derrota. Pausa congela el
reloj y desactiva vibradores y salidas programadas; el LED automático sigue al pulsador. El paro limpia memoria. No se convierte una referencia
virtual en GPIO ni se cambia la solución 1P/2P. Evidencia: docs/VALIDATION_7_6_0.md.
Se conserva el agradecimiento a Sairus en Prácticas revisadas.

Publicada y comprobada7.6.0: study-do `5f6b30451924c674`; zolvek-mx
`3649c192dd112a13`. Check,495/495 Node,4/4 editoriales y build581 archivos.
Ambos sitios: HTTP200, recarga offline con201 recursos,202 archivos iguales a
su distribución y nueve rutas privadas ausentes. Recorridos reales en ambos:
siete vistas, bibliotecas, fullscreen, constructor TP sin cambiar vista/zoom,
pulsador de planta, resultados y timer tras derrota. Cero errores JS, Novedades
verificada en móvil y escritorio y portada comercial HTTP200. Hardware validado
por protocolo simulado; no hay placa física conectada. Evidencia detallada en
docs/VALIDATION_7_6_0.md.


## 7.6.1 — GANAR por objetivo de PERFECTOS

GANAR (%Q3.0) se activa al alcanzar los PERFECTOS acumulados configurados para
el nivel, tanto en infinito como en partidas finitas. No exige racha ni depende
de puntuación/precisión; los BIEN y errores no suman ni borran los perfectos.
El infinito continúa. La señal permanece activa incluso en pausa y se limpia
al reiniciar o parar. Una derrota posterior conserva el objetivo ya alcanzado;
PERDER sigue indicando el fin por atasco/objetivo finito no aprobado.

«Perfectos para GANAR» aparece junto a las vidas en Inicio y en Ajustes, acepta
1–999 y se guarda en el .ladder como levels[].perfectTarget. Los valores por
defecto son 10/20/30 para los tres niveles; el primero tiene suficientes objetos
para lograr 10. Los proyectos anteriores adquieren ese valor al normalizarse.
El HUD muestra progreso actual/meta y resalta el objetivo cumplido; un evento
único goal celebra el cruce sin detener el transporte ni cambiar la vista.
Los campos antiguos minScore/minAccuracy se conservan para leer archivos
anteriores, pero ya no determinan la victoria ni aparecen como criterios en UI.
La categoría del TOP 6 incluye el nivel con su objetivo.

Las salidas virtuales no usan GPIO y se leen como contactos para los timers del
alumno. Se mantienen control físico, LED/vibradores y códigos 1P/2P. Evidencia:
docs/VALIDATION_7_6_1.md. Se conserva el agradecimiento a Sairus.

Publicada y verificada 7.6.1: study-do `f2ae25fda902a204`; zolvek-mx
`e313b58387d110a9`. Check y 498/498 Node; 4/4 editoriales y build comercial de
581 archivos. Ambas URLs: HTTP200, offline201 recursos,202 archivos idénticos
a su distribución y nueve rutas privadas ausentes. El recorrido completo con
objetivo editable, cruce exacto, infinito, pausa/reinicio y HUD320–1366 aprobó
también en ambas webs publicadas, sin errores JS. Novedades móvil/escritorio
correcta, Sairus conservado y portada Zolvek HTTP200. No se ha probado placa
física; no se modificaron los circuitos de los .ladder privados.



## 7.6.2 — Desplazamiento del monitor E/S

Corregido el contenido del details inferior: sus hijos no recibían el espacio
flex esperado y la tabla crecía fuera del panel, recortada sin scroll interno.
Un cuerpo acotado separa los filtros de la tabla desplazable; conserva la
cabecera de columnas fija y admite rueda, teclado y tacto. En móvil mantiene
el desplazamiento horizontal dentro de la tabla. La región tiene nombre y
foco visible. Se aísla la capa del juego para que no tape los filtros en vistas
combinadas estrechas. Sin interceptores de gestos, dependencias nuevas ni cambios al
juego, Ladder o mapa de E/S. Evidencia: docs/VALIDATION_7_6_2.md.


Publicada y comprobada 7.6.2: study-do `4fba9280ae683fda`; zolvek-mx
`c9495d0a58147f72`. Check, 498/498 Node, 4/4 editoriales y build comercial de
581 archivos. Recorrido de scroll completo aprobado en ambas URLs públicas,
a 320/390/768/1366, con siete vistas, filtros, plegado, fullscreen, teclado,
rueda y gestos táctiles; cero errores JS. Ambos orígenes: HTTP 200, 202 archivos
idénticos a su distribución, nueve rutas privadas ausentes, recarga offline y
201 recursos precacheados. Novedades/leído verificados en ambos y portada
Zolvek HTTP 200. No se modifican los circuitos privados 1P/2P (permisos 600).



## 7.6.3 — Señales coherentes en juego, Ladder y planta

Cada contacto muestra su condición abierto/cerrado independientemente del flujo
que llegue desde la izquierda. Un puente une sus bornes cuando conduce; la
etiqueta y el tooltip explican NA/NC y valor. Se conserva el verde de la traza
real del PLC: cerrar un detector no energiza por sí solo el resto del circuito.
El cambio aplica también a las otras prácticas.

La planta Palm Beat se completa con 24 elementos: cuatro pulsadores, detectores
de color, pistones, LED y vibradores, más GANAR/PERDER/ACIERTO/ERROR. La migración
conserva circuitos, direcciones, pines e identidades/posiciones existentes; cambia
sólo los antiguos pilotos PISTON por cilindros. Los detectores virtuales leen
el juego y la planta no puede sobrescribirlos. Teclado, tacto y USB se reflejan
en los pulsadores de planta sin realimentar su estado como otra pulsación.

LED/vibración automáticos se sincronizan con la imagen Q del motor para que
puedan leerse como contactos, respetando las bobinas propias del alumno. Las
vistas visibles se pintan también cuando cambia la firma de bits/traza entre
ciclos de 20ms, conservando la actualización periódica de timers. No se alargan
pulsos lógicos. El escáner del juego lee la misma imagen de entradas del PLC;
planta y juego comparten el movimiento de retorno del pistón, mientras el
piloto de la bobina sólo sigue Q. Sin cambios de ritmo o criterios de acierto.

Los .ladder privados y de inicio reciben los elementos de planta; se preservan
sus circuitos y GPIO. Los públicos siguen vacíos. Evidencia: docs/VALIDATION_7_6_3.md.


Publicada y verificada 7.6.3: study-do `20f0bab44c9eba99`; zolvek-mx
`29e388a7467d0d35`. Check y 499/499 Node; 4/4 editoriales y build581 archivos.
Ambas URLs: recorrido real 1P/2P con contactos/detectores/pistones/LED/vibrador,
resultados, Timer propio y móvil, cero errores JS. HTTP200,202 archivos idénticos
por origen, nueve rutas privadas ausentes, recarga offline201 recursos, Worker
y TOP6 correctos; Novedades/leído verificados en ambos y portada comercial200.
USB/Firmata por protocolo simulado:21/21, sin placa física. Los tres privados
validan2/4/4 comprobaciones y conservan programa/GPIO/posiciones originales.

