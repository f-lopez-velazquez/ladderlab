# CodeGO Industrial — referencia funcional y técnica

## 7.18.0 — Topo Loco, un juego aparte: ocho madrigueras, un topo al azar

Petición del propietario tras 7.17.0: «El de los topos debe ser de 8 topos y no deben haber combinados, solo 8 topos y 1 solo sale de manera aleatoria, así que también haz ese juego aparte de los otros y que se pueda programar bien en ladder, y que se vea muy bien y se juegue también con el teclado, hazlo muy bien para que se pueda programar en ladder con Arduino bien hecho», y volver a recibir **sólo él** los archivos completos de los juegos ya programados. Ladder, señales, pines, firmware y contrato `palm-sorter-v4` de Palm Beat no cambian.

**Un juego aparte, no una edición.** `recreation.game === 'topo'` (ajustes en `recreation.topo`, contrato `topo-whack-v1`). Tiene su propio modelo, escena, audio, cabina y tarjeta de Recreativo. La edición `mole` de Palm Beat (banda, dos o cuatro madrigueras) queda **retirada de la galería** (`PALM_EDITIONS.mole.retired`; la galería pasa de 21 a 20 tarjetas); su código se conserva para que los proyectos guardados sigan abriéndose y no tiene archivo terminado nuevo.

**Contrato `topo-whack-v1`** (`public/topo-model.js`, puro y determinista con semilla; `runSeed` para pruebas):

| Señal | Dirección | Notas |
| --- | --- | --- |
| PULSADOR_1…8 | `%I0.0–7` | físicas: Arduino D2–D9 a GND, `pullup-low` |
| TOPO_1…8_ARRIBA | `%I1.0–7` | virtuales (sin GPIO): el juego las escribe; 1 mientras el topo de esa madriguera está arriba |
| HAY_TOPO, PARTIDA_ACTIVA, CUENTA_ATRAS | `%I2.0–2` | virtuales |
| MARTILLO_1…8 | `%Q0.0–7` | bobinas virtuales del alumno: el juego juzga el golpe con ellas |
| LED_TOPO_1…8 | `%Q1.0–7` | físicas: D10–D13 y A0–A3 (A0 = D14); reflejan su topo salvo que el alumno escriba esa bobina |
| VIBRADOR | `%Q2.0` | física: A4 (driver ERM); pulso de 80/55 ms por golpe salvo bobina propia |
| GANAR, PERDER, ACIERTO, ERROR | `%Q3.0–3` | sólo lectura; ACIERTO/ERROR son pulsos de 150 ms |
| GOLPE_1…8 / FALLO_1…8 | `%Q4.0–7` / `%Q5.0–7` | sólo lectura; pulsos de 150 ms por madriguera |

**Reglas.** Un solo topo a la vez, en una madriguera elegida al azar y nunca la misma dos veces seguidas; sin objetos combinados ni aplausos. Un golpe exige una pulsación nueva en la madriguera del topo **y** que el `MARTILLO_n` de esa madriguera esté activo (lo decide el Ladder del alumno). Pulsar otra madriguera o ninguna con topo arriba es un solo fallo (un martillo que sube sin su topo se penaliza una vez, sin duplicar el de la pulsación); que el topo se escape también. Un cuadro detenido más de 120 ms alarga el plazo del topo por el tiempo perdido. Si el alumno pulsa bien y su martillo no baja, el modelo emite `nohammer` y el juego le dice qué circuito revisar. Tres niveles (Calentamiento, Feria, Topo loco) con meta de topos o infinito; la ventana del topo se acorta con cada golpe hasta un mínimo; combo y multiplicador hasta 4×; PERFECTO si la reacción es ≤ 45 % de la ventana. Cuenta atrás 3-2-1, pausa con Esc, desactivación del antirrebote ajustable (18 ms por omisión) y latencia compensable. El ranking tiene su propia categoría (`topo-whack-v1`).

**Se juega con** teclado (1–8; bloque Q W E R / A S D F, igual que la pantalla; A S D F · J K L Ñ; o teclas propias), toque o clic en las madrigueras y en los ocho botones, y ocho pulsadores Arduino; el modo Mixto los combina.

**Programar en Ladder** (`Programar` en la cabina): ocho circuitos iguales `PULSADOR_n + TOPO_n_ARRIBA → MARTILLO_n`. El Circuito guiado compila sólo lo que el alumno elige con tres menús y pasa a la madriguera siguiente (no instala la solución); el constructor paso a paso y «Comprobar mi programa» (`topo-checker.js` en un Worker, con intérprete de reserva en el hilo principal) ejecutan el Ladder con las 256 combinaciones de pulsadores y cada uno de los ocho topos, y avisan por martillo. Sin programa el juego se niega a empezar y muestra el informe. «Aprender» explica el flujo con indicadores en vivo; «Nombres y señales» renombra señales compartidas con Ladder y planta; la planta incluye 37 elementos (ocho pulsadores, detectores, cilindros-martillo y LED, vibrador y cuatro resultados).

**Arduino.** Mapa Uno/Nano ya guardado (8 entradas D2–D9; 9 salidas D10–D13, A0–A3 y A4). «Proponer pines» (`proposeHardwareMapping`) conserva lo asignado y completa lo que falta con los pines compatibles de cualquiera de los 12 perfiles de placa (prueba por perfil); la cabina dibuja el cableado con los pines reales de la placa del proyecto. Con USB, los LED siguen a su topo (nunca dos a la vez), el vibrador late una vez por golpe, pausa y fin apagan todo, y detener el motor deja todas las salidas en bajo.

**Música y escena.** Polca de feria en Sol mayor (`public/topo-audio.js`, tuba «oom», calíope «pah», xilófono y glockenspiel) que suma capas con el combo, acelera de 112 a 152 BPM y sube un tono cada 16 compases; cada topo golpeado toca la nota de su madriguera (sol la si re mi sol la si) sobre la rejilla. Reutiliza `PalmBeatMedia.Audio`, el kit `fair` y el banco `fair`. La escena (`public/topo-stage.js`): carpa, banderines, noria, valla, tablero y ocho madrigueras con anillo del color y número de la tecla; un topo con casco del color de su madriguera, mazo de madera que cae al pulsar (antes de que el PLC juzgue), polvo, estrellas, confeti en los PERFECTO, avisos de combo, día y noche, y movimiento reducido (sin sacudida ni partículas). Las capas estáticas se cachean por tamaño, tema y título.

**Integración.** `public/recreation-games.js` (nuevo, tras `topo-model.js`) dice qué módulo es dueño de las señales de un proyecto; main.js, la planta, el constructor, la exportación `.ino`, las tablas de variables y la barra móvil lo consultan en vez de preguntar «¿es Palm Beat?». `topo-ui.js` implementa el mismo contrato de anfitrión que Palm Beat (`beforeScan`, `afterScan`, `ladderTime`, `frozen`, `outputValue`, `hardwareValue`, `pistonPosition`, vistas y pantalla completa) y sustituye `window.PalmBeatUI` por un `Proxy` que habla con el juego del proyecto abierto. `interaction.js` ya no cierra la cabina al iniciar la simulación. Nuevos archivos (todos precacheados): `topo-model.js`, `recreation-games.js`, `topo-audio.js`, `topo-stage.js`, `topo-ui.js`, `topo-checker.js`, `topo.css`.

**Juegos terminados, sólo del propietario.** `node scripts/palm-beat-owner.cjs --all` escribe en `private/juegos-terminados-7.18.0/` (carpeta 700, archivos 600, ignorada por git, fuera de Hosting, del paquete USB y de la copia comercial) **17 `.ladder`**: los 16 de Palm Beat (Clásico, seis ediciones y Drum Session × 1P/2P) y `TopoLoco-8Madrigueras.ladder` (24 elementos, mapa Uno guardado), más un `LEEME.md`. Cada uno se valida con el motor real: Palm Beat con la comprobación exhaustiva y una sesión perfecta de 150 s; Topo Loco con las 256 combinaciones × 8 topos y una sesión perfecta de 120 s con las ocho madrigueras y 0 fallos. Las carpetas 7.15.0 y 7.17.0 no se tocaron. Nunca cargar estos archivos en un sitio publicado.

**Herramientas y pruebas.** `tests/topo-whack7180.test.cjs` (18: contrato, un topo a la vez y reparto, determinismo, golpe con martillo, fallo único, niveles, puntos y pulsos, pausa, parón, teclas, comprobador con controles negativos, mapa Arduino en los 12 perfiles, planta, registro, música con comprobación armónica, geometría de la escena y archivo del propietario); `scripts/browser/topo-lab.cjs` (la escena real a PNG), `verify-topo.cjs` (galería, programar desde cero y ganar, tres distribuciones de teclas, pantalla/clic, derrota, pausa, pantalla completa, movimiento reducido, teléfono), `verify-topo-usb.cjs` (Web Serial y Firmata reales con electricidad simulada), `render-topo-audio.cjs` (sonoridad, pico y espectro), y `verify-finished-games.cjs` abre los 17 archivos privados y los gana. Referencias y límites: docs/REFERENCES_TOPO_7180.md. Evidencia: docs/VALIDATION_7_18_0.md.
El audio no se puede escuchar aquí: la evidencia es objetiva (partitura con comprobación armónica, sonoridad, pico verdadero, espectro y render sin recortes). Sin placa física.

**Publicada y verificada el 21-11-2026** en study-do (249 archivos) y zolvek-mx (641; copia comercial exportada, 4/4 editoriales, distribución verificada), sólo Hosting, liberaciones completadas. 673/673 Node. En ambos orígenes: 239 archivos del precaché idénticos byte a byte, versión 7.18.0, nueve rutas privadas en 404, 238 recursos en caché (231 antes: los siete archivos nuevos), recarga y Worker sin conexión correctos, TOP 6 ordenado (`scripts/browser/verify-palm-release.cjs`), Novedades correcto, galería de 20 tarjetas con Topo Loco abriendo su propia cabina (`verify-palm7170-gallery.cjs`), y las 12 secciones de `verify-topo.cjs` (programar con el Circuito guiado y ganar, tres distribuciones de teclas, pantalla, clic, derrota, pausa, pantalla completa, movimiento reducido y teléfono: 0 fallos, cuadro p50 ≈ 16,7 ms) y las 3 sesiones de `verify-topo-usb.cjs` (Web Serial y Firmata reales con electricidad simulada). En local además: los 17 `.ladder` privados de `private/juegos-terminados-7.18.0/` ganados en la aplicación con 0 fallos, sesiones de Palm Beat sin cambios (p50 16,6–16,7 ms) y el audio fuera de línea (−17,8 LUFS, −1,7 dBTP, sin recortes). Sin placa física ni escucha humana.

**Incidencia del 22-11-2026 (resuelta).** El día después de publicar, otra sesión de Claude Code que trabaja en el rediseño de zolvek-mx publicó ese sitio varias veces (desde el 21-11 22:32; la última el 22-11 a las 04:46) desde una *copia limpia de lo confirmado en git* (su `firebase.deploy.json` ignora lo no confirmado). La copia comercial 7.18.0 estaba exportada pero **sin confirmar en git** de zolvek-mx, así que `zolvek.com.mx/productos/codego-industrial/app/` volvió a mostrar la 7.16.0 y devolvía 404 en `topo-ui.js`; study-do nunca se vio afectado. Con autorización del propietario se confirmó **sólo** `stitch/site/productos/codego-industrial/app` en el git de zolvek-mx (commit `9f7072c`, 38 archivos, sin push) y se publicó una copia limpia de HEAD con la misma configuración que estaba en vivo (8 redirecciones; sólo cambia la carpeta de la app; el resto del sitio quedó idéntico en 30 de 30 archivos muestreados). Verificado de nuevo en `https://zolvek.com.mx/productos/codego-industrial/app/`: 239 archivos del precaché idénticos a la compilación (también en study-do), versión 7.18.0, 238 recursos en caché, recarga y Worker sin conexión correctos, galería de 20 tarjetas y `verify-topo.cjs` (galería, programar y ganar, derrota y las tres vistas) con 0 fallos. **Lección:** tras `export-zolvek.cjs`, la copia comercial debe quedar confirmada en git de zolvek-mx (pedir permiso al propietario) y `scripts/verify-release590.cjs` se repite al día siguiente: puede haber otras publicaciones de zolvek-mx.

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


## 7.4.0 — Render reutilizable y beat con más cuerpo

Se conserva la escena industrial de Gemini y el programa del alumno 1P/2P.
Materiales de banda, franjas, caras de rodillos, manos, barriles y óptica se
rasterizan una vez por geometría/color a resolución del dispositivo. Se usan
ImageBitmap inmutables cuando hay OffscreenCanvas y Canvas como alternativa.
LRU de 96 imágenes / 8 M píxeles por contexto; fondo completo independiente,
ahora también nítido en DPR2. Redimensionar, colores y modalidad invalidan sus
imágenes. No se baja el DPR ni la frecuencia del juego. Contexto desincronizado
como sugerencia de baja latencia, sin depender de ella para funcionar.

Las teclas/tacto iluminan los controles inmediatamente; puntuar sigue exigiendo
el scan real, antirrebote y pulsador + detector → pistón. HUD sólo cambia texto
cuando cambia su valor y la fábrica pausada se conserva, con actualización de
LED físicos. Se retiran desenfoques de fondo en controles sobre la banda.

Batería con frases/accentos, bajo sincopado y acordes cortos; las fases iniciales
ya no reinician siempre los dos primeros acordes. Recompensa, bajo y melodía
comparten tonalidad/fase. Tres tablas armónicas pequeñas sustituyen pares de
osciladores; una fuente por voz, panoramización por guante y leve atenuación de
la armonía al golpe de bombo. Programador incremental de horizonte 1.5 s con
Worker existente; pausa cancela voces y automatizaciones. Música importada
conserva su tonalidad y sólo recibe los efectos percusivos del gesto.

Evidencia y límites: docs/VALIDATION_7_4_0.md. Gráficos comparados por píxeles
con 7.3.1 a DPR1/2; programación Ladder y mapa de 12 GPIO sin cambios. Se
conserva el agradecimiento expreso a Sairus en Prácticas revisadas.


Publicación 7.4.0: study-do `866f0a286fcce240`; zolvek-mx
`19188284e9857051`. Check y 487/487 Node, 4/4 editoriales y build comercial
aprobados. Mezcla estéreo real de 21 s sin saturación, 21/21 objetos por USB
simulado y revisión de modalidades, fullscreen y móvil. Resultados productivos
y límites del perfil sin GPU: docs/VALIDATION_7_4_0.md. Ambos sitios verificados
HTTP 200, offline con 201 recursos, controles/pausa/TOP 6 y Novedades móvil;
202 archivos coinciden en cada origen, nueve rutas privadas ausentes y cero
errores JS. Portada Zolvek HTTP 200.

## 7.3.1 — Agradecimiento a Sairus en Prácticas revisadas

Novedades agradece expresamente al alumno Sairus en el punto que explica las
correcciones de P08, P09, P11 y otras pruebas transitorias. Se conserva también
el agradecimiento de la introducción. La versión se actualiza para que la PWA
ofrezca el contenido corregido; Novedades vuelve a avisar hasta abrirse.
Publicación y validación: docs/VALIDATION_7_3_1.md.


Publicación 7.3.1: study-do `b92ecf65cd4025df`; zolvek-mx
`8b30a6331aa57451`. Check y 483/483 Node, 4/4 editoriales y build comercial
aprobados. Ambos HTML públicos coinciden con sus fuentes y muestran el
agradecimiento dentro de Prácticas revisadas; HTTP 200 y portada Zolvek 200.
Evidencia: docs/VALIDATION_7_3_1.md.

## 7.3.0 — Recuperación tras errores, impactos y cuatro vibradores

Corregida la invalidación anticipada de barriles: un error antes del detector
penaliza sin consumir el siguiente objeto. Un rechazo exige soltar antes de
rearmar; mantener una tecla no encadena rechazos. Se retira el recuadro rojo
persistente y los errores sin objeto no crean falsos barriles en el atasco.
El fin por agotar vidas se conserva.

Impactos Canvas con anillos, chispas por color y estelas de eyección, calculados
sin partículas retenidas (760 ms, hasta 14 eventos). Movimiento reducido conserva
un indicador estático. Buffers PCM originales de impacto/brillo se integran con
la batería y armonía existentes; sin dependencias nuevas. Prueba de mezcla de
21 s: sin saturación, nueve tambores, 363 eventos; render bajo carga de 12
impactos por frame: mediana 2 ms y P95 4 ms en el Chromium de validación.

Cuatro componentes vibration_motor en planta y salidas Q2.0–Q2.3 reservadas.
Pulso por acierto 80 ms perfecto / 55 ms bien; prueba manual 100 ms desde Guantes.
Pausa, fin, paro de simulación y cambio de proyecto cancelan los pulsos del juego.
LED Q1 siguen reflejando el contacto, incluso en pausa. Uno/Nano: I0.0–I0.3
D2–D5; LED Q1 D8–D11; drivers ERM Q2 D6/D7/D12/D13, 12 GPIO en total. Motor
con driver, alimentación nominal, GND común y diodo; nunca directo al GPIO.
LRA requiere controlador específico. El mapa se aplica explícitamente; migrar
proyectos añade símbolos/componentes sin cambiar circuitos ni pines existentes.

Nombres de 2P distintos tras normalizar acentos, mayúsculas y espacios; TOP 6
muestra una mejor marca por persona/pareja y categoría, con orden de integrantes
irrelevante. El historial válido se conserva. Ladder del alumno: 2/4 circuitos,
6/12 elementos; soluciones privadas y plantillas vacías actualizadas.
Gracias a Sairus por sus observaciones; correcciones de prácticas conservadas.

Validación y publicación real: docs/VALIDATION_7_3_0.md. Arduino físico no
conectado: codec Firmata y flujo Web Serial comprobados con GPIO simulado.
Mantener al día CLAUDE.md, CLI_README.md y docs/CONTEXTO_CLAUDE_CODE.md con el
estado real, pruebas y ambos despliegues sigue siendo obligatorio.


Publicación 7.3.0: study-do `32ed75741befb905`; zolvek-mx
`a227606d76858766`. 483/483 Node, 4/4 editoriales y build comercial de
581 archivos aprobados. Chromium productivo verifica recuperación tras errores,
nombres, TOP 6 y cuatro micromotores en escritorio/móvil sin errores JS.
Ambos sitios recargan y juegan sin red con 201 recursos; 202 archivos coinciden
en cada origen, nueve rutas privadas ausentes y portada Zolvek HTTP 200.
Evidencia: docs/VALIDATION_7_3_0.md.

## 7.2.0 — Bandas por mano, aplauso bicolor y beat armónico

Se conserva el escenario industrial 2.5D de Gemini (barriles, motor, escáner,
pistones, manos, atasco/aplastamiento y vidas configurables). Se corrige la
representación: 1P tiene dos bandas de mano + aplauso; 2P cuatro + aplauso.
Un golpe simultáneo muestra una pieza por color en bandas independientes con
igual note.at y x, sin soporte ni barra de unión. El aplauso muestra una sola
pieza con los dos colores; usa los mismos pulsadores I0.0–I0.3, no I2. Las piezas
de mesa se clasifican en sus tolvas propias; el aplauso va a COMBINADOS.

Beat con bajo, acordes y melodías por color en una tonalidad compartida por
semilla. Progresión Cm–Ab–Eb–Bb transportada por partida. El origen de fase rige
batería, acompañamiento, acentos de objetos, respuesta al acierto y marcas de
banda. La respuesta táctil sigue inmediata; la musical cae sobre note.at o la
siguiente subdivisión. Pausa cancela también el count-in ya programado. Música
importada no recibe armonía sintetizada que podría desafinar con su tonalidad.

Se conservan el Ladder de 2/4 circuitos (6/12 elementos), archivos privados
separados, cuatro entradas/cuatro LED, TOP 6 y juego infinito. Las instrucciones
privadas se actualizaron preservando su AST y mapeo. Sin dependencias nuevas.
Validación, límites e IDs reales de Hosting: docs/VALIDATION_7_2_0.md.
Mantener al día CLAUDE.md, CLI_README.md y docs/CONTEXTO_CLAUDE_CODE.md con el
estado real de implementación, pruebas y ambos despliegues sigue siendo obligatorio.


Publicación 7.2.0: study-do `6726c3bfb5349dd3`; zolvek-mx
`7be85aae25c0c555`. 474/474 Node, 4/4 editoriales y build comercial (581 archivos)
aprobados. Ambos orígenes HTTP 200, pie 7.2.0, 201 recursos offline, inicio sin
conexión, TOP 6 y Novedades; cero errores JS. 202 archivos coincidentes en cada
origen y nueve rutas privadas ausentes. Evidencia: docs/VALIDATION_7_2_0.md.

## 7.1.0 — Palm Beat: simulación 2.5D, aplastamiento progresivo, gestos y audio táctil

Evolución integral visual, motriz y sonora de Palm Beat para 1P y 2P.
- Renderizado Canvas 2.5D de perspectiva industrial con escala u dinámica y
  proporcional; rodillos con rayos giratorios según velocidad de cinta, cortinas
  plásticas oscilantes y cuadrícula de ritmo iluminada sobre la estera en lockstep.
- Retenedor hidráulico de fin de línea con baliza ámbar, resortes de compresión y
  aplastamiento progresivo en acordeón de cajas omitidas (`se va apachurrando todo`).
  Límite estricto acotado de 64 cajas retenidas en memoria para evitar fugas.
- Distinción visual estricta de gestos motrices: cajas cúbicas 3D individuales
  (1 palma mesa), cajas gemelas en paralelo sobre bandeja acoplada (2 palmas mesa),
  y cápsula prismática octagonal combinada con halo de plasma (aplaudir al aire).
- Pórtico de escaneo óptico multiespectral con emisor de zafiro, ledes %I0.4–%I0.7,
  abanico láser volumétrico y línea de corte proyectada sobre las caras de las cajas.
- Cilindros neumáticos pesados con tirantes inox, mangueras espiraladas PU,
  manómetro analógico, ledes de 24 V y bocanadas de niebla de escape en acción.
- Sincronización rítmica con cuenta regresiva 3-2-1 sobre AudioContext.currentTime,
  efectos táctiles PCM inmediatos (handclap, tableslap, pneumatic, jam-crunch) y
  cuantización a 1/16 de compás sin alterar el kit base de 9 tambores (kit.size === 9).
- Vidas personalizables directamente en pantalla de bienvenida (#pb-home-lives,
  presets 3, 5, 8, 10 y numérico) equivalentes a la capacidad máxima de atasco de línea.
- Progresión ascendente estricta: Fase 1 (individuales 60 BPM) → Fase 2 (2 palmas)
  → Fase 3 (aplausos combinados) → Fase 4+ (acordes y combo fiebre).
- Suite de pruebas de 468/468 tests Node aprobados; validación en Chromium con
  verify-palm710.cjs (15/15 checks), verify-palm-claps.cjs, verify-palm-players.cjs y
  verify-palm700.cjs sin errores; despliegue dual a study-do y zolvek-mx.
- Publicación 7.1.0: study-do `4c98351eb430878a`; zolvek-mx `96a40890327c20af`.
  Ambos orígenes en vivo verificados HTTP 200, versión 7.1.0, 201 recursos offline,
  y cero errores en consola.
- Documentación y evidencia: PALM_BEAT.md y docs/VALIDATION_7_1_0.md.

## 7.0.0 — Palm Beat: clasificador industrial con Arduino 4 + 4

Contrato vigente `palm-sorter-v4`, que sustituye aceptar/listo/resetAck de 6.x.
El alumno programa sólo pulsador del color + detector virtual → pistón virtual,
con dos contactos NO y una bobina por color. Programar lo construye mediante
menús de colores. Inicio, reinicio, modo y LED pertenecen a la aplicación.
Dos archivos privados separados: 1P tiene 2 circuitos/6 elementos, 2P tiene
4/12. Propietario.ladder conserva una copia de 2P. Permisos 600 y fuera de Hosting.
Plantillas públicas vacías regeneradas. Cambiar de modo con código exige abrir
el otro proyecto; no hay selector de modo dentro del código del alumno.

Mapa Uno/Nano clásico preparado desde Guantes: I0.0–I0.3 en D2–D5, pullup-low,
pulsadores a GND; Q1.0–Q1.3 reservadas en D8–D11, LEDs con resistencia de 330 Ω.
Los cuatro LED reflejan el pulsador físico incluso en inicio/pausa, independiente
del acierto. I0.4–I0.7 son detectores y Q0.0–Q0.3 pistones, todos sin pin físico.
El juego corre en el navegador con Firmata por Web Serial/agente, no como
firmware autónomo. Con cuatro botones los choques se representan pulsando sus
dos colores; no se identifica contacto físico entre guantes.

Canvas original: banda, rodillos, motor, sensor, cuatro cilindros, contenedores
y rechazo; objetos multicolor permanecen enteros y van a combinados. Los
aciertos dependen de las salidas del intérprete real. Infinito, progresión suave,
semilla nueva y TOP 6 comparable se conservan; vistas reales y fullscreen también.

Audio: kit PCM original precalculado, frases con variación y rellenos, acentos
exactamente en note.at. Worker de 25 ms mantiene 1.5 s programados sobre el reloj
de AudioContext; pausa cancela voces, cambio de lote conserva colas. Ticker
adaptado de cwilso/metronome con MIT local. Referencias: REFERENCES_PALM_BEAT_700.

Validación y estado real de publicación: docs/VALIDATION_7_0_0.md. Arduino físico
no disponible; se verifica codec Firmata y adaptador Web Serial con GPIO simulado.
Mantener siempre actualizados CLAUDE.md, CLI_README.md y docs/CONTEXTO_CLAUDE_CODE.md
con lo implementado, comprobaciones, límites y ambos despliegues.


Publicación 7.0.0: study-do `e6e601da5d7968e7`; zolvek-mx
`603e4c6dc165b784`. 462/462 Node, 4/4 editoriales, build comercial de 581 archivos
y paquete USB de 220 archivos aprobados. Ambos orígenes HTTP 200: versión 7.0.0,
201 recursos offline, arranque sin conexión, TOP 6 y estados de Novedades;
202 archivos coincidentes en cada origen, nueve rutas privadas ausentes y
cero errores JS. Evidencia completa: docs/VALIDATION_7_0_0.md.

## 6.9.1 — Versión del pie y Novedades pendientes

El pie toma la versión de package.json mediante scripts/sync-release.cjs,
ejecutado antes de check y de la exportación comercial. También se sincronizan
los parámetros de caché, el service worker y las versiones de diagnóstico.
El aviso de PWA utiliza la misma metadata y no marca las notas como leídas.

Novedades pulsa suavemente hasta abrir su diálogo. La lectura se conserva en
localStorage con una revisión de versión y contenido: un cambio de notas,
aunque mantenga la versión, vuelve a generar el aviso. Los cambios de lectura
se reflejan entre pestañas. En móvil se muestra un punto en Más y el aviso en
su entrada Novedades. Movimiento reducido conserva un aviso estático.

Verificación: Chromium escritorio y móvil, lectura persistente tras recarga,
notas modificadas y movimiento reducido; cero errores JS. Sincronización
idempotente. Evidencia: docs/VALIDATION_6_9_1.md.


Publicación 6.9.1: study-do `75500bce3fa39d65`; zolvek-mx
`a1ea2263965c75a0`. 471 pruebas Node y 4/4 editoriales aprobadas. Chromium
verifica versión del pie, parpadeo pendiente, lectura persistente, nuevas notas,
móvil y movimiento reducido. Evidencia: docs/VALIDATION_6_9_1.md.

## 6.9.0 — Palm Beat Drum Session y revisión de prácticas

Esta versión sustituye la decisión de 6.8.1: hay **dos programas privados**,
`private/PalmBeat-1Jugador.ladder` (75 instrucciones) y
`private/PalmBeat-2Jugadores.ladder` (133), con comprobación de modalidad en
I1.4. La copia anterior PalmBeat-Propietario.ladder es una copia de 2 jugadores.
Hay dos actividades públicas vacías, sin solución, para preparar cada proyecto.

Circuito guiado permite construir condiciones Y, contactos negados, bobinas,
pulsos, temporizadores y contadores eligiendo señales. Compila lo elegido al
mismo AST y al mismo motor; no instala una solución de Palm Beat. Programar
explica el recorrido en tres pasos. Las secuencias musicales se diseñan con
colores, gesto y tiempo; se retira la edición JSON. Ajustes avanzados plegados.

El nuevo renderer Canvas muestra zonas de golpe, manos iluminadas y respuesta
por carril con movimiento reducido respetado. El kit PCM original incluye
bombo, caja, dos toms, hi-hat cerrado/abierto, ride, crash y splash, programado
contra el reloj de audio, buffers reutilizados y compresor de mezcla.

Gracias a Sairus por observar los problemas de pulsadores, P08, P09 y P11.
No se publican sus datos de contacto. Los controles admiten multitáctil sin
soltar la primera entrada al cambiar foco; teclas 1–9 y Multimando permiten
combinar pulsadores. Blur, pestaña oculta y paro liberan los controles.

P08 explica CTU por flanco y muestra C0 en un marcador. P09 aclara el sentido
mojado 1/seco 0 de los sensores. P11 comprueba el retorno final después de
mantener y soltar, en lugar de exigir un avance transitorio prolongado. Se
corrigen pruebas temporales en P10, P14, P18, P21, P22, P24 y P26. El generador
harden.cjs rechaza nuevos casos que dependan de una única velocidad humana.
Las 40 prácticas se verifican a 0.35, 0.9 y 1.8 s de reacción: 120 recorridos.
Cuaderno, catálogo, demostraciones y ZIP se regeneran desde sus fuentes.

Evidencia, límites y publicación: `docs/VALIDATION_6_9_0.md`.


Publicación 6.9.0: study-do `25d7f8755311981d`; zolvek-mx
`e7201af3493f32e5`. 471 pruebas Node, 120 recorridos de 40 prácticas, 4/4
editoriales y build comercial aprobados. Ambos orígenes arrancan sin red,
con 199 recursos, TOP 6 ordenado y cero errores JS. Programas privados separados
y permiso 600. Evidencia: `docs/VALIDATION_6_9_0.md`.

## 6.8.1 — Un Ladder para una o dos personas

El selector del inicio muestra los guantes/teclas de cada jugador y explica
la puntuación cooperativa. Una persona utiliza los guantes 1–2 (amarillo/rojo,
A/S); dos personas incorporan los guantes 3–4 (verde/blanco, K/L) para el segundo
jugador. Se conserva una puntuación y vidas comunes, con categorías TOP 6
separadas por cantidad de jugadores. Los nombres y colores son configurables.

El **mismo programa Ladder privado** sirve para ambos modos, sin duplicar redes
ni cargar otra solución. La comparación exacta de los cuatro detectores y
cuatro guantes admite los canales inactivos en cero. `%I1.4 DOS_JUGADORES` vale
0/1 durante la partida y permite ramas específicas en otros diseños; es una
entrada virtual sin pin físico. Aprender explica ese contrato. La referencia
privada y sus instrucciones se actualizaron; la actividad pública sigue vacía.

La prueba de regresión ejecuta el mismo AST con uno y dos jugadores, verifica
I1.4, las combinaciones válidas y cero fallos. Ver `docs/VALIDATION_6_8_1.md`.


Publicación 6.8.1: `study-do` `d68f291868924bf7`; `zolvek-mx`
`75598f4d721b6767`. 464 pruebas Node aprobadas. Se comprueba el mismo programa
con una o dos personas mediante el scan real y la señal virtual I1.4.
Evidencia: `docs/VALIDATION_6_8_1.md`.

## 6.8.0 — Cabina simple, aprendizaje visible y progresión suave

Palm Beat abre como panel no modal. El selector superior y el de la cabina
permiten Sólo juego, Ladder + juego, Planta + juego y las tres vistas; el
lienzo ya aparece dentro del área visible aun antes de iniciar. Sólo pantalla
completa usa diálogo modal. La partida reserva una barra de 48 px para puntos,
combo, vidas, pausa, reinicio y vistas. El resultado y el reintento aparecen sin
una espera artificial. Volver al inicio detiene también el motor tras perder.
El inicio muestra seis marcas de la categoría comparable, o seis puestos vacíos.

El nivel inicial es 60 BPM, una palma cada dos tiempos, ventana de ±350 ms y
velocidad 0.6. Dos primeras etapas de 16 tiempos mantienen el tempo; después
sube 4 BPM por etapa. Los cuatro colores, las palmas dobles, parejas, triples,
cuádruples y variaciones se incorporan gradualmente. `palm-claps-v3` crea una
semilla nueva en cada inicio sin dividir el ranking por semilla. `runSeed` en
el constructor permite pruebas reproducibles y no se exporta como configuración.
Las secuencias manuales mantienen sus tiempos y gestos. La partida es infinita
por defecto y conserva memoria acotada.

Aprender conecta gesto → entrada física → detector → salida Ladder con valores
reales y botones de prueba. Guantes muestra el mapa real del proyecto, un
esquema de cuatro pulsadores a GND y acceso a los diálogos existentes de USB y
placa/pines. Con cuatro pulsadores, las parejas representan dos pulsaciones;
no se puede identificar el contacto físico entre dos guantes.

`palm-beat-checker.js` comprueba el programa con el mismo intérprete en un Worker
sin tocar USB. El resultado se reutiliza mientras programa, mapeo y modalidad
no cambien; cerrar cancela el trabajo. Se conservan los recursos de audio al
reintentar, se cachea el fondo y se evita repintar paneles ocultos. La semántica
del scan y las salidas `%Q` siguen perteneciendo al motor Ladder real.

Open Props aporta curvas CSS locales bajo MIT; Radix y MDN se consultaron como
referencias. Créditos: `docs/REFERENCES_PALM_BEAT_68.md`. La solución privada
regenerada permanece únicamente en `private/PalmBeat-Propietario.ladder`.
La plantilla pública sigue vacía. Evidencia: `docs/VALIDATION_6_8_0.md`.


Publicación 6.8.0 comprobada: `study-do` `7b1188b8cdb3d642`; `zolvek-mx`
`2ff36c13196453bd`. 463 pruebas Node; 196 archivos coincidentes en cada origen,
195 recursos offline y siete rutas privadas ausentes. Ambos orígenes arrancan
la comprobación del Ladder sin conexión; cero errores JS. Ver evidencia
`docs/VALIDATION_6_8_0.md`.

## 6.7.0 — Palmas, parejas y vistas de trabajo

Palm Beat distingue palmas individuales, simultáneas de 2/3/4 y seis choques
por pareja. Con los cuatro pulsadores del propietario el choque se representa
pulsando los dos indicados: no se afirma detectar contacto físico. `pairControl`
selecciona `buttons` (predeterminado) o `dedicated`. `%I1.5` indica solicitud de
choque y `%I2.0–%I2.5` quedan para seis contactos identificados, sin pin en la
plantilla. El generador infinito incluye todos los gestos y mantiene TOP 6.

El mismo juego se puede ver solo en pantalla completa, junto a Ladder, junto
a planta o en tres paneles simultáneos. Se trasladan los nodos reales, sin
reiniciar el motor al cambiar vista. La solución privada del propietario vive
sólo en `private/`, con permisos 600; no se incluye en Hosting, plantillas ni
paquete USB. `scripts/palm-beat-owner.cjs` genera y comprueba la referencia con
el motor real. Las fuentes privadas permanecen fuera de `public/`.

Consultar PALM_BEAT.md y la evidencia VALIDATION_6_7_0.md para mapa, controles,
pruebas y estado de ambos despliegues. Mantener actualizados este contexto,
CLAUDE.md, docs/CONTEXTO_CLAUDE_CODE.md y CLI_README.md sigue siendo obligatorio.


Publicación comprobada 6.7.0: `study-do` `7bd938cfa931fed3`, `zolvek-mx`
`2bc6c84d65435058`; 459 pruebas Node y recorridos Chromium local/productivo
aprobados. HTTP 200 y offline en ambos orígenes, 193 archivos coincidentes,
siete rutas privadas ausentes y ZIP USB sin solución. Evidencia:
[VALIDATION_6_7_0.md](VALIDATION_6_7_0.md).

## Integración 6.6.0: Palm Beat

Actualización solicitada: modo infinito predeterminado con motivos de dos
compases repetidos tres veces y giro sincopado; BPM +12 por ronda hasta 220,
progresión de acordes/velocidad y ventanas, memoria acotada. Se muestra sólo el
TOP 6 de una categoría comparable; se conservan los demás resultados para
exportar. Hay pausa libre, récord personal y «Terminar y guardar». Las canciones
locales repiten compases completos y ajustan su tasa al tempo de la ronda.


Palm Beat se añade a Recreativo con plantillas vacías y usa el `LadderEngine`
existente. `palm-beat-model.js` contiene el protocolo determinista; UI/CSS muestran
Conveyor o Neon sobre las mismas señales; `palm-beat-media.js` aporta síntesis
original, archivos de audio locales y persistencia. `main.js` intercala
`PalmBeatUI.beforeScan/afterScan` en el ciclo compartido sin cambiar la semántica
de contactos, bobinas, temporizadores o contadores. El juego exige un flanco nuevo
de `%Q0.0`, confirmación de reinicio, listo y coincidencia exacta de guantes
recién pulsados en ventana. Una salida alta permanente no se rearma.

El proyecto conserva ajustes bajo `recreation.palmBeat`; los medios grandes son
Blob locales de IndexedDB y requieren recargarse al trasladar el `.ladder` a otro
origen/equipo. Ranking local con categorías según reglas y JSON/CSV, hasta 1.000
resultados. Profesor/alumno son vistas locales, sin protección administrativa
ficticia. Se usa el puente USB existente y `pullup-low` para guantes momentáneos.

Referencia completa: [PALM_BEAT.md](../PALM_BEAT.md). Validación local: 445 pruebas Node y recorrido Chromium de configuración, audio,
controles, Ladder real, infinito, TOP 6 y persistencia. No se ha conectado hardware
real. Publicación y evidencia: [VALIDATION_6_6_0.md](VALIDATION_6_6_0.md).
La regla permanente de actualizar este contexto, `CLAUDE.md` y `CLI_README.md`
sigue siendo obligatoria.

Publicación comprobada: `study-do` `b989da40cd7768ee` y `zolvek-mx`
`3052f14b277157b1`; 193 archivos coinciden por origen y cuatro rutas privadas
siguen ausentes. Ambas URLs aprueban HTTP 200, cabina y recarga offline con
192 recursos, sin errores JavaScript.

Complemento de `../CLAUDE.md`. Estado: versión **6.7.0**, validada y publicada
el 28-10-2026; ver `VALIDATION_6_7_0.md` para la evidencia y publicación.
Lectura selectiva: secciones 1–3 producto; 4–5 componentes; 6 hardware;
7 archivos/arquitectura; 8 evolución; 9 mantenimiento y pruebas.

> **Regla permanente para cualquier CLI / Agente**:
> Cualquier CLI o agente que intervenga en este repositorio **debe mantener siempre actualizados estos archivos de contexto (`CLAUDE.md`, `docs/CONTEXTO_CLAUDE_CODE.md` y `CLI_README.md`)**, documentando con precisión qué se hizo, cómo se hizo, qué falta y el estado real del sistema. **Esta indicación la debe replicar cualquier CLI en sus notas y respuestas.**

## 1. Propósito y alcance

Laboratorio educativo inspirado en programación PLC/Ladder y simulación de
planta. El alumno resuelve procesos industriales y juegos con las mismas
instrucciones booleanas. El docente dispone de prácticas, criterios y ejemplos
privados. Puede utilizarse sin cuenta, sin Internet después de precargar la PWA
y sin placa. Con placa enlaza variables lógicas a entradas/salidas físicas.

Tres sistemas distintos: lógica Ladder, proceso simulado de planta y transporte
USB. Los gráficos muestran estados, no deben sustituir reglas del programa.
Planta tiene comportamientos propios (una caja se mueve con su cinta, una pista
avanza por flanco); la secuencia, permisos, ganador y tiempos los programa el
alumno. No es un PLC certificado ni una implementación completa de IEC 61131-3.

## 2. Secciones visibles

| Sección/control | Función |
|---|---|
| Nuevo / Abrir / Guardar / nombre | Proyecto vacío o ejemplo, importación/migración y archivo portable. Copia local automática y recientes. |
| Simular / Editar | Valida, ejecuta y bloquea edición; detener reinicia estados lógicos y salidas. |
| Ladder | Plano continuo con rieles, terminales, cables, ramas, selección, propiedades, zoom, ajustar y ampliar área. |
| Ladder + planta / Ladder + juego | Programa y proceso juntos; divisor ajustable. |
| Planta / Juego | Escena editable: equipos, cargas, controles, fondos, imágenes, rotación, escalado y conexiones. |
| Biblioteca izquierda | Catálogos Ladder/planta/recreativo, búsqueda, arrastrar/añadir, botón «i». Ancho ajustable con asa (150–720 px, doble clic restablece) y persistente con `position: relative !important;`. |
| Propiedades / Paneles | Edición del elemento, direcciones, geometría, apariencia, interacción; disposición y tamaño de paneles (el inspector también tiene asa, 240–560 px). |
| E/S / placa | Tabla de símbolos, nombres compartidos, perfil, pines, cableado y fuente física/virtual/mixta. |
| Conectar USB | Agente local o Web Serial, diagnóstico, preparación del puente y verificación de capacidades/modos. |
| Arduino | Generación de sketch autónomo y opciones/bibliotecas de exportación; descargar no equivale a grabar. |
| Prácticas / Ver misión | 40 problemas guiados con El Supervisor: objetivo, escenario, metas, pistas, señales, demostración animada, contexto ilustrado predeterminado sin globos sobre equipos, planta 3D opcional y materiales descargables. |
| Recreativo | 9 plantas de juegos personalizables; guía, nombres/señales, imágenes y sonidos. Requieren programar Ladder. |
| Audio / Ampliar | Audio de planta sujeto al navegador y vistas ampliadas. Las ayudas no emiten sonido. |
| Reportar | Formulario en dos pasos para incidencias; muestra el contexto técnico exacto, permite excluirlo y entrega una referencia `CG-…`. |
| Pie / diagnósticos / Novedades | Estado, tiempo de evaluación, errores/avisos cerrables con × o Escape y notas de actualización. |

Copiar/pegar y selección pertenecen al lienzo enfocado: no mezclar planta con
Ladder. Borrar/rotar/reinsertar debe conservar un editor utilizable sin recarga.
No confundir Ladder vacío pendiente con error de JavaScript. Una instrucción
realmente desconectada sí puede impedir ejecutar.

## 3. Lógica, scan y referencias

Flujo de `main.js` (objetivo 20 ms, no garantía de tiempo real):

```text
beforeScan: imagen de entradas físicas/virtuales
    → LadderEngine.ejecutarCiclo(reloj monotónico compartido)
    → PlantEngine.tick(dt): movimiento y señales del proceso
    → sendOutputs: imagen final hacia hardware
    → pintura desacoplada (actualización lógica visual ~50 ms + interpolación)
```

Las conexiones definen dependencias; redes se ordenan de arriba abajo. Una
escritura afecta lecturas posteriores; una lectura anterior al escritor ve el
estado previo. Eso permite realimentaciones entre scans. No permitir ciclos
de cables dentro del grafo ni confundir un cruce visual con un nodo conectado.
Las bobinas son terminales; timers/contadores pueden alimentar bloques posteriores
con su Q. Exportación Arduino, validación y simulación deben compartir el orden.

| Área | Rango actual | Uso |
|---|---|---|
| `%I` | `%I0.0`–`%I15.7` | 128 entradas BOOL; contactos leen imagen de entradas. |
| `%Q` | `%Q0.0`–`%Q15.7` | 128 salidas BOOL; pin opcional. |
| `%M` | `%M0.0`–`%M15.7` | 128 memorias internas; sin pin. |
| `T` | `T1.0`–`T8.7` | 64 instancias; leer T devuelve Q del timer. |
| `C` | `C0`–`C63` | 64 instancias; leer C devuelve condición completada. |

Dirección lógica no es número de pin. Los nombres pertenecen a la dirección:
todos sus contactos/bobinas comparten nombre. Distintas direcciones no deben
tener nombres ambiguos. Se permiten contactos repetidos y pares SET/RESET.
Escritores redundantes Q/M producen advertencias de prioridad; cada T/C debe
tener un solo bloque propietario. Reutilizar **contactos** T/C no declara bloques.
Los alias antiguos `T0`, `T1`, etc. y `T0.x` se normalizan; no volver al límite
de siete timers ni asignar siempre T0 al añadir.

### Diez instrucciones disponibles

| ID de código | Semántica |
|---|---|
| `contacto_no` | Conduce si la referencia es verdadera y llega flujo. |
| `contacto_nc` | Conduce si la referencia es falsa y llega flujo. No define el cableado físico del pulsador. |
| `bobina` | Escribe la condición en Q/M en cada evaluación; se apaga al perderla. |
| `bobina_set` | Escribe 1 cuando hay condición; conserva el bit al perderla. |
| `bobina_reset` | Escribe 0 cuando hay condición; no actúa cuando es falsa. |
| `temporizador_ton` | IN sostenida durante PT activa Q; perder IN reinicia tiempo y Q. |
| `temporizador_tof` | IN activa Q inmediatamente; perder IN mantiene Q durante PT y luego apaga. Reponer IN cancela la espera. |
| `temporizador_tp` | Flanco ascendente inicia pulso PT, no se extiende por mantener IN. Necesita otro flanco válido. |
| `contador_ctu` | Sube por flanco 0→1; Q cuando CV ≥ PV. Reset prioritario a cero. |
| `contador_ctd` | Inicializa en PV, baja por flanco; Q al llegar a cero. Reset prioritario a PV. |

Timers: PT 0–3 600 000 ms. Contadores: PV 1–65 535, CV saturado dentro del
rango implementado; `resetAddress` evita contar un falso flanco al soltar reset.
Detener borra memorias/instancias, incluidos bancos altos. SET encendido con
timer Q=0 es retención válida: cambiar por bobina normal si debe seguir al timer.

## 4. Catálogo de planta: 39 tipos

Fuente de propiedades/defaults: `plant-engine.js` (`CATALOG`, `create`). Ayuda
funcional actual: `component-help.js` (`descriptions`, `scenario`). No inventar
propiedades tomando únicamente esta tabla como esquema.

| ID | Qué hace / interacción principal |
|---|---|
| `button_no` | Pulsador: entrada 0 en reposo, 1 al presionar; libera al soltar. |
| `button_nc` | Pulsador inverso: entrada 1 en reposo, 0 presionado. |
| `switch` | Selector mantenido: cada acción cambia la entrada. |
| `emergency` | Paro enclavado; accionar/rearmar cambia entrada. No reemplaza seguridad física. |
| `breaker` | Palanca y disparo TRIP; entrega permiso/protección, sin cálculo de curvas eléctricas. |
| `lamp` | Piloto sigue salida; confirma orden, no funcionamiento físico del actuador. |
| `buzzer` | Sirena sigue salida; audio personalizable y permisos del navegador. |
| `tower` | Rojo/ámbar/verde y sirena con señales independientes; prioridades en Ladder. |
| `traffic` | Semáforo de tres luces independientes; no incorpora secuencia automática. |
| `motor` | Marcha/inversa, eje y modelo térmico/fallo/rearme; evitar sentidos simultáneos. |
| `conveyor` | Transporta cajas apoyadas, velocidad/dirección, cola/atasco y destino enlazado. |
| `cargo` | Pieza con tamaño/color y pose; sigue banda, traslado, rack o pinza. |
| `sensor` | Entrada al detectar pieza dentro de zona/haz orientado; puede montarse en banda. |
| `color_sensor` | Detecta color lógico configurado, no reconocimiento de píxeles de una imagen. |
| `dispenser` | Recurso autónomo: emite según intervalo/límite/variedad y espacio disponible; no consume Q. Tras la primera caja el intervalo cuenta sólo con la banda en marcha (`waitingBelt`): no amontona piezas junto a un sensor. |
| `diverter` | Selecciona destino A/B mediante Q; la pieza conserva la ruta elegida durante traslado. |
| `rack` | Almacena hasta capacidad, reserva hueco en tránsito, presencia/lleno al llegar. |
| `chute` | Rampa de descarte; deslizamiento aproximado y recuento al salir. |
| `pallet_lift` | Plataforma subida/bajada, extremos y carga acompañante; entrega la pieza a la banda de salida al llegar al final de carrera alto (posición 1). |
| `arm` | Giro/retorno y pinza separados; recoge dentro de alcance y libera sobre receptor. |
| `cylinder` | Doble efecto: avance/retorno y finales B0/B1; no retorna por muelle automáticamente. |
| `garage` | Abrir/cerrar y finales; obstáculos/permisos deben resolverse en el programa. |
| `elevator` | Cabina de tres plantas, llamadas externas/internas, puertas y señales de posición. Con `manualDoor` las puertas se mandan por `doorOpenAddress`/`doorCloseAddress` y hay sensor `doorClosedAddress`; abrir en movimiento o viajar con la puerta abierta es falla de seguridad (`hazard`). Las llamadas quedan registradas hasta atenderse; un paro de emergencia enclavado apaga la botonera y las borra. |
| `water_source` | Fuente ideal ilimitada de líquido (red o bidón) con color (`fluid`); no impone presión real. |
| `pump` | Extrae de origen y entrega por ruta al depósito; caudal y anomalía térmica/en seco educativas: sin líquido se calienta y se quema con el tiempo. |
| `valve` | Abre paso con salida; define siguiente tramo, no crea caudal. |
| `pipe` | Tramo con destino explícito; marcas de flujo sólo al circular líquido. |
| `pipe_elbow` | Codo rotatable con igual función lógica de conducción. |
| `tank` | Volumen/capacidad, sensores bajo/alto, vaciado y derrame; conservación de volumen. Guarda capas de líquidos de colores (`layers`, `mix`) que la mezcladora funde por el arco más corto del tono. Entradas `in` (lateral) e `in_top`, salida `out`, paredes `wallL/wallR` y `top` para acoples. |
| `mixer` | Mezcladora de paletas que se monta en `top` del depósito: con su orden activa y paletas cubiertas por líquido funde las capas (`mixTime`); en vacío es desperdicio. |
| `liquid_sensor` | Detector óptico de color de líquido: lee la capa de la pared del depósito a su altura (o el flujo de una tubería) y se activa con la familia de color elegida (`detectColor`). |
| `game_track` | Competidor en pista; avance continuo o por flanco, reinicio, origen/meta, imagen/pista propias. |
| `game_gate` | Compuerta abre con Q y cierra al retirarla; sensores de extremos. No verifica claves. |
| `game_signal` | Resultado visual/sonoro asignado; no decide el ganador. |
| `game_pad` | Entrada momentánea y luz de salida independientes; admite distintos estilos de tecla. |
| `game_cell` | Entrada de casilla, salidas X/O; ambas activas muestran conflicto `!`. |
| `score_display` | Lee CV de un contador C; no suma puntos por sí mismo. |
| `image` | Imagen embebida, ajuste al contenedor y efectos opcionales ligados a señal; no maquinaria con colisiones. |
| `label` | Texto/identificación con tamaño, color y rotación; sin lógica ni E/S. |

Acoples y enlaces **no** son sólo proximidad. Usar las propiedades del objeto y
funciones de acople: `sourceId`, `targetId`, `destinationId`, `alternateId`, etc.
La física usa coordenadas locales/rotadas compartidas con el dibujo. El traslado
toma tiempo; presencia al llegar, no al empezar. El render interpola poses,
no adelanta entradas ni reevalúa timers. SVG/DOM + sprites WebP permiten animar
partes reales; conservar selectores que `updateLive` y eventos necesitan.

## 5. Prácticas, recreativos y privacidad

**40 prácticas** (`scripts/course/practices/p01…p40.cjs`, ordenadas de menor a mayor
complejidad: Básico 1–5, Intermedio 6–11, Avanzado 12–17, Experto 18–25): campana con
arranque/paro, banda con fotocélula, banda con aviso previo, cochera con semáforo,
torreta de estado, clasificación por color, extractor de cabina, conteo por lote,
cisterna y tinaco, cruce peatonal, selladora con cilindro, línea con rack lleno, prensa
bimanual, brazo de paletizado, bombeo dúplex, mezcla de pintura, montacargas de tres
plantas, elevador de pallets con doble destino, jugo por lotes, centro de distribución de
tres destinos, estación de agua con clorador, almacén con brazo y elevador, elevador con
puertas por mando y planta integral de pintura (mezcla + llenado + rechazo). Cada módulo define escena (kit `Scene`: acopla con puertos), programa de
referencia **privado** (DSL `Ladder`), guion de **El Supervisor** (pasos «aprieta X /
haz Y», reglas de vigilancia, voz de operador) y variantes saboteadas que deben
hacerlo gritar. `check-practice.cjs` exige texto sin jerga de programación, referencias
que resuelvan a objetos reales, ≤150 s simulados, 0 gritos con la referencia y gritos
con cada variante. `build.cjs` genera starters (Ladder vacío), demos v3 con cuadros
delta (`PracticeTimeline.expand`), catálogo, portal, PDF y ZIP.

**El Supervisor:** `supervisor.js` lee señales/estados y vigila motor quemado,
bomba en seco, derrame, atasco, caja caída, paro ignorado, elevador (puerta en
movimiento/viaje con puerta abierta), mezcladora en vacío y empuje contra tope; cada
práctica añade reglas propias de desperdicio/riesgo. `supervisor-ui.js` dibuja
al personaje (estados: enojo, decepción, susto, aplauso…) y su panel arrastrable;
`practice-supervisor.js` lo adjunta al cargar una práctica (`PracticeSupervisor.view()`
expone el estado para pruebas). No modifica el proyecto ni escribe en Arduino.

**9 juegos (IDs):** `gato`, `simon`, `targets`, `reflex`, `race`, `memory`,
`vault`, `horses`, `reactor`. Plantillas editables, reglas Ladder del alumno,
personalización de nombres, figuras, imágenes, pistas y sonidos según componente.
Pilotos/motores/botones industriales pueden añadirse y mapearse a Arduino.

Hipódromo: 4 carriles; actualmente 150 avances, posiciones mostradas 1→151;
configurable 1–1000. Mantener la orden no repite avance: necesita flanco 0→1.
START, cuenta 3–2–1, sirena, ganador individual y REINICIAR. La solución privada
usa NA/NC, bobinas normales y TON, sin contadores, SET ni RESET.

Archivos personales, **fuera de Hosting y exportación comercial**:

- `private/cruce-cuatro-semaforos.ladder`: cruce sin SET/RESET, NA/NC, normales,
  TON/TOF, exclusión de verdes y periodo de todo rojo.
- `private/carrera-cuatro-caballos.ladder`: solución de hipódromo, portable.
- `private/build-*.cjs`: regeneración y pruebas privadas; no ejecutar para una
  mera consulta, pues podrían sobrescribir personalizaciones del propietario.

Los programas de referencia de `scripts/course/practices/` (`reference(L)`) y
`scripts/arcade/reference.cjs` generan evidencia, no deben distribuirse como
soluciones del alumno (`export-reference.cjs NN salida.ladder` los exporta a `tmp/`
para pruebas). Los JSON públicos `*-demo.json` guardan estados/señales/gestos/
explicaciones, no Ladder.
`practice-plant.js` dibuja, `practice-timeline.js` maneja cursor/pausas/pasos;
las pausas de lectura no consumen tiempo grabado. No se califica automáticamente
el programa del alumno por mostrar la demostración correcta.

`component-help.js` ejecuta las 49 lecciones de `component-lessons.js` (39 equipos
y 10 instrucciones; datos puros generados por `scripts/lessons/build.cjs` desde
`batches/*.js`, formato en `scripts/lessons/FORMAT.md`) con los motores reales y en
escenas aisladas: subtítulos, foco, pausa, avance y gráfica de tiempos; sin audio ni
hardware; cerrar destruye bucle/observador. `scripts/lessons/validate.cjs`
simula cada lección y exige que sus `checks` se cumplan. No modificar el proyecto
para demostrar.

## 6. Hardware: dos modos, no confundirlos

**Control en vivo:** navegador ejecuta Ladder; Firmata configura/lee/escribe
pines. Transporte A: Web Serial con permiso en navegador compatible.
Transporte B: agente local Node (`server.js`) + SerialPort/Socket.IO. El agente
no ejecuta el AST recibido. Sirve UI y `/api/health` en loopback por defecto.

**Autónomo:** `arduino-export.js` genera `.ino` con lógica y sólo instancias
T/C utilizadas para ahorrar RAM. Debe compilarse/grabarse; descargar no lo hace.
Su identificación `LADDERLAB_PROGRAM:<firma>` se compara con el proyecto. Este
firmware sustituye al puente Firmata; no es control en vivo simultáneo.

| Perfil actual (`project.js`) | Particularidades |
|---|---|
| `uno` | Uno R3/ATmega328P: D2–D13, A0–A5 digitales; A0=D14. D0/D1 reservados. No Uno R4. |
| `nano` | Nano clásico: como Uno; A6/A7 sólo entradas analógicas convertidas a BOOL por umbral 512, sin pull-up interno. No Every/Nano ESP32. |
| `mega` | Mega 2560: D2–D53, A0–A15; A0=D54. D0/D1 reservados. |
| `leonardo` | USB nativo libera D0/D1; ICSP D14/15/16. A6–A11 alias de D4/6/8/9/10/12: impedir asignaciones duplicadas. LED USB internos reservados. |
| `esp32` | DevKit WROOM-32, lista conservadora GPIO expuestos; 34/35/36/39 sólo entrada. No todas las variantes ESP32. |
| `pico` | RP2040, numeración GP, USB CDC; no Raspberry Pi Linux ni cualquier variante RP. |

Capacidades reales Firmata y perfil deben coincidir. No «solucionar» un error
D14/D16 inventando capacidad de firmware ni cambiando el perfil para tener más
pines. Reasignación sin regrabar sólo si el firmware ya admite el modo. Un puente
antiguo con 14 pines necesita actualizarse una vez. No controlar cargas de potencia
directamente desde GPIO; alimentación/etapas físicas no son simuladas.

Preparación sin IDE: acción confirmada en agente → Arduino CLI en caché privada
con checksum → núcleo/FQBN → compilar puente → grabar/verificar → reencontrar
puerto → handshake/capacidades/modos. Nano contempla bootloader antiguo. No
instalar herramientas globalmente ni grabar otra placa al recuperar conexión.

Handshake 57600/115200 según firmware. Monitor consulta, no reconfigura una
conexión sana. Imagen final de salidas por puerto, no por bobina. Agente vigila
ausencia de actualizaciones y respuesta; sólo una pestaña posee el puerto.
Fallo → detener y diagnosticar → recuperar misma placa → usuario reanuda.
Web Serial depende del navegador: no tiene watchdog independiente si éste se
bloquea. Ni HTTPS Hosting puede instalar drivers/actualizar agente local/grabar
firmware silenciosamente. Usar localhost si las políticas bloquean red local.

## 7. Archivos y arquitectura operativa

El mapa de archivos por tarea está en `../CLAUDE.md`. Relaciones importantes:

- `project.js` se comparte entre navegador/Node: esquema, migración, direcciones,
  perfiles, plan del grafo. Debe mantenerse consistente con engine/exportador.
- `plant-engine.js` es modelo; `plant-editor.js` maneja proyecto/interacción;
  `plant-art.js` genera gráfico; CSS define aspecto. No meter estados PLC en CSS.
- `scenes.js` aporta escenarios; `arcade-model.js` plantillas/personalización.
- `hardware-ux.js` guía preparación; `firmata.js` codec compartido; provisioner
  controla herramienta/compilación/carga. `server.js` posee puerto y watchdog.
- `diagnostics.js` separa programa, sistema, almacenamiento, firmware/USB,
  recursos y avisos como ResizeObserver. No silenciar excepciones reales.
- `pwa.js` detecta actualizaciones, guarda/detiene y recarga; `sw.js` mantiene
  recursos coherentes. Actualizar versión/queries/precaché juntos.
- `public/index.html` fija orden de CSS/scripts; varias capas CSS heredadas.
  Cambios visuales deben comprobar editor y Shadow DOM de demos/ayudas.
- No backend Firebase necesario para simular. `firebase-config.js` histórico
  no implica autenticación/nube para los proyectos actuales.

Proyecto JSON actual (esquema 4.0.0): `nombre`, `board`, `tablaMapeo`, `rungs`,
`plant`, `workspace`, `rails`, `background`, `ladderBackground`, `recreation`,
`arduino`. Instrucciones: `id`, `tipo`, `direccion` y propiedades específicas;
modo libre usa conexiones por terminal y `freeLayout`. Medios embebidos evitan
archivos auxiliares. Importar valida/migra antes de sustituir y evita colisiones
de ID. No cambiar esquema a 5.7 sólo porque cambió la app.

Límites explícitos actuales: plano libre hasta 1024 instrucciones y 4096
conexiones; legado hasta 256 peldaños/64 elementos por rama; 500 objetos planta;
archivo 12 MB. Hay límites por recurso multimedia. Consultar validadores antes
de ampliarlos: son protecciones reales, no capacidad infinita. Si cambias un
límite, sincroniza UI, importador, motor, exportación, mensajes y pruebas.

## 8. Evolución relevante y trampas históricas

| Entregas | Qué quedó resuelto/incorporado |
|---|---|
| 4.x | Editor continuo, archivos/mapeo compartidos, planta y agente Firmata; reemplaza implementación antigua de conexiones fijas y edición limitada. |
| 4.5–5.0 | 64 timers/contadores, referencias compartidas, semántica IN/Q, SET explícito, recuperación/preparación sin IDE y diagnóstico. |
| 5.0.2 | Ayuda sólo con «i»; cruce privado sin biestables. |
| 5.2–5.4.1 | Hipódromo, personalización portable y corrección de origen de imágenes; desde 5.3 públicos sin soluciones. |
| 5.5.1–5.5.2 | Pines analógicos/alias, capacidades reales, sin reparaciones periódicas que parpadeaban; imagen de salidas agrupada, scan/orden/reloj consistentes. |
| 5.5.3 | Errores al girar/borrar/acoplar, undo, imágenes asíncronas y pruebas combinatorias. |
| 5.5.4–5.5.6 | Prácticas más didácticas, demos reales con cursor/pasos y juegos, diagnósticos cerrables y ResizeObserver. |
| 5.6.0 | Imágenes originales caja/polea, acabado común, traslados continuos, reservas de rack, ejes locales e interpolación visual. |
| 5.7.0 | Revisión individual del catálogo, cabinas Arcade, ayuda con escenas, biblioteca ampliable, puertas/caudales/puertos/fases y material actualizado. |
| 5.9.0 | 25 prácticas con El Supervisor, fluidos de colores (mezcladora, detector), imán de puertos, asas de biblioteca/inspector, 49 lecciones «i», puertas de elevador por mando, tolva por avance de banda; pipeline de autoría `scripts/course` y `scripts/lessons`. |
| 5.8.0 | Rediseño visual sin cambios de motor: tokens únicos (`tokens.css`, `skin.css`), iconos SVG, símbolos Ladder vectoriales, arte de planta SVG de 37 tipos (`plant-art.js/css`), director de movimiento (`plant-motion.js`), portal de prácticas renovado y CSS muerto podado. Ver [DESIGN.md](../DESIGN.md). |
| 6.1.0 | Historieta manual compacta sin etiquetas sobre equipos; ficha de menor tamaño; `industrial-3d.js` genera modelos ortográficos propios para las 40 plantas con cuatro cámaras, giro, zoom y señales externas numeradas. |
| 6.2.0 | Three.js r186 local con reproducción de la línea de tiempo real, cargas creadas durante el ciclo y Canvas de respaldo; fichas en tres capas, glosario contextual y demostración 2D simplificada. |
| 6.2.1 | Contexto ilustrado predeterminado y sin globos sobre equipos; 3D diferido como vista espacial opcional; controles compactos y nueva identidad vectorial CodeGO Industrial con iconos PWA. |
| 6.3.1 | Barra de demostración compacta, acciones `.ladder` contenidas, aviso rojo 3D experimental, menú contextual propio y arranque PWA con icono recortable. |
| 6.4.0 | Piezas nacidas en simulación visibles y sincronizadas, ayuda `i` en cada equipo, Rack explicado y confirmación de guardado, resultados de demostración ligados al evento real. |
| 6.5.0 | Reporte contextual de incidencias en dos pasos, diagnóstico visible y opcional, colección Firestore de alta pública validada y lectura exclusivamente administrativa. |

No interpretar TODOs históricos como pendientes actuales sin comprobar código.
`CLI_README.md` conserva párrafos antiguos: 4.2 no es versión vigente; 5.2 decía
juego completo pero 5.3 lo sustituyó por planta vacía. `private/LEEME.md` conserva
50/51 del hipódromo antiguo; los archivos actuales tienen 150/151. El encabezado
del manual y el pie no son autoridad de versión. Nunca inferir una prueba física
por tener simulaciones Firmata o C++ compilado con stubs.

5.7.0 fue publicada: study-do `bc407bea972f89aa`; zolvek-mx
`e602c8df32a4fae9`. Estos IDs son evidencia histórica, no valores que deban
codificarse. Ver [VALIDATION_5_7_0.md](VALIDATION_5_7_0.md) y documentos anteriores
sólo si la tarea afecta aquella regresión.

## 9. Validar, regenerar y entregar sin desperdiciar contexto

1. Leer `CLAUDE.md`, solicitud actual y `git status`; preservar cambios ajenos.
2. Elegir módulos desde el mapa. Buscar símbolos con `rg` y leer funciones
   pertinentes, no el historial completo ni archivos base64.
3. Reproducir el fallo y añadir prueba específica antes de declarar corregido.
4. `npm run check` + `npm test`; para UI navegador real en escritorio/móvil,
   consola, teclas/tacto si corresponde y reducción de movimiento.
5. Cambios de lógica: equivalencia navegador/exportador, referencias repetidas,
   cancelar/reiniciar, múltiples timers, flancos, orden y estado de salidas.
6. Cambios de planta: 0/90/180/270°, resize, acoples, tránsito, capacidad,
   detener/reanudar, medios y deshacer; revisar también demos aisladas.
7. Regenerar materiales afectados; actualizar versión/novedades/caché si cambió
   runtime; publicar ambos destinos siguiendo `CLAUDE.md` y `AGENTS.md`.
8. Verificar recursos reales y estado publicado; registrar resultados y límites.

Regeneración de prácticas y juegos:

```sh
node scripts/course/check-practice.cjs NN     # una práctica (esquema + simulación + variantes)
NODE_PATH=…/playwright-core node scripts/course/build.cjs   # starters, demos, catálogo, portal, PDF y ZIP
node scripts/arcade/record.cjs                # demos de recreativos
```

`build.cjs` imprime el PDF con Chromium (no necesita ReportLab) y regenera ids
aleatorios en starters y demos: reconstruye siempre todo junto. `ONLY=1,2,9` compila
sólo esas prácticas para ensayos (no publicar ese resultado). Generación asistida:
`scripts/course/gemini-practice.cjs` y `scripts/lessons/gemini-run.cjs` piden el
texto a Gemini (`scripts/gemini/ask.cjs`, cuota del plan, nunca API de pago) y lo
validan en bucle; el resultado es dato no confiable hasta que pasa los validadores.

PDF/ZIP generados no se corrigen manualmente. Renderizar/inspeccionar PDF si
cambia. `npm run package:agent` empaqueta con lista permitida; `npm run deploy`
lo ejecuta después de check/tests. `npm run check:bridge` compila AVR sin grabar,
requiere toolchain previamente instalado. No conectar hardware sólo para tests.

Evidencia vigente (6.5.0): `practices59` valida las 40 prácticas,
sus demos y lo publicado; `components570` las 49 lecciones; `fluids59`, `ports59`,
`elevator59`, `supervisor59`, `dispenser59`; `industrial3d61` valida las 40 escenas,
la biblioteca 3D local, la línea de tiempo y las cargas dinámicas. Navegador (`scripts/browser/`, Node con
`playwright-core`):

- `verify-storyboard61.cjs`: las fichas de las 40 prácticas, cambio manual de escena,
  ausencia de etiquetas sobre el arte, WebGL propio, tiempo, vistas, señales y responsive.
- `verify-practices59.cjs`: las 40 referencias privadas en el simulador real con El
  Supervisor (reloj falso, alumno simulado), ventana de prácticas y portal.
- `verify-59.cjs`: asas, imán, fluidos con mezcla y las 43 ayudas visibles.
- `verify-offline59.cjs`: service worker, red cortada y recorrido de clase.
- `stress-arcade59.cjs`: 9 recreativos con pulsaciones aleatorias (requiere
  `tmp/arcade556`, privado y local).
- `verify-arcade556.cjs`, `play-arcade556.cjs`, `verify-visual560.cjs`: se ejecutan
  con `run-code.cjs` (formato `async (page) => …`); el segundo requiere `tmp/arcade556`.
- `verify-usb552.cjs`: sólo diagnóstico USB simulado.
- `verify-incidents65.cjs`: acceso de escritorio/móvil, validación, privacidad
  del payload, adaptación 390×844 y, con `--live`, escritura real en el buzón.

Los de formato `async (page) => …` se ejecutan con `run-code.cjs` o con Playwright
CLI `run-code`. Revisar precondiciones de URL y perfil; usar navegador desechable. Algunos
recorridos sustituyen el proyecto de prueba y limpian caché sólo en localhost.
No ejecutarlos sobre la sesión real del usuario. Los sufijos 556/560 no limitan
su uso a versiones antiguas. `scripts/verify-release590.cjs` compara el precaché
publicado con el build y exige que las soluciones privadas no se sirvan (los
`verify-release560/570/580` son las equivalentes históricas).

Última entrega terminada (6.5.0, 23-10-2026): botón de reporte inmediato,
formulario progresivo, diagnóstico técnico explícito sin proyecto/medios y
buzón Firestore privado con CLI administrativa. Detalle y estado de publicación:
`VALIDATION_6_5_0.md`. Publicación: ruleset
`07fa4ec1-5942-4b12-9c98-682e8dcbbab1`, `study-do`
`5ede7ac072f3ba8b` y `zolvek-mx` `994efcad280b82b5`; 188 recursos coinciden.

Entrega anterior (6.4.0, 23-10-2026): la vista viva sincroniza las cajas creadas
por tolvas; cada equipo y su inspector ofrecen ayuda `i`; el Rack explica y
confirma su configuración; las demostraciones esperan el resultado real.
Detalle: `VALIDATION_6_4_0.md`.

Entrega anterior (6.2.1, 22-10-2026): publicación `study-do`
`f0c306b7fdb7bb0b` y `zolvek-mx` `caf40728e051390f`; 180 recursos por destino
coincidieron byte a byte y cuatro rutas privadas siguieron ausentes. Detalle:
`VALIDATION_6_2_1.md`.

Entrega anterior (5.9.0, 20-10-2026): ambos dominios pasaron `verify-practices59`,
`verify-59`, `verify-offline59`, `verify-arcade556` y `verify-visual560` contra la versión
publicada; 129 recursos por dominio coincidieron byte a byte (`verify-release590.cjs`) y
los archivos privados devolvieron 404. No se capturó el ID de Hosting (ver
`VALIDATION_5_9_0.md`). Eso no certifica todas las combinaciones ni placas.
Documentación únicamente: no hace falta redeploy. Cambios de aplicación: sí, siempre ambos
Hosting tras validar, salvo instrucción contraria; al publicar, registrar la entrega en
`../zolvek-mx/CONTEXT.md` y corregir en la ficha comercial cualquier cifra que cambie.
