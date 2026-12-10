# LadderLab Studio 4.2 — guía de uso, CLI e integración

## 7.22.0 — Fiesta Piñata con señales externas para el combinado

En **Recreativo → Fiesta Piñata · 1 jugador → Ajustes**, activa **Usar pistón combinado** y guarda. En **Guantes → Preparar mapa compatible**, revisa los pines y aplica la propuesta. En un Uno libre se proponen D4 para el tercer botón, D5 para el detector real, D10 para el controlador del pistón y D11 para un aviso opcional de detección virtual. El mapa conserva las asignaciones existentes y busca pines libres.

En Ladder, usa el flanco del botón y el detector externo para disparar un TP hacia la salida del pistón físico. El detector virtual sirve como contacto para el aviso externo. La cabina sigue evaluando la pieza bicolor mediante su detector y pistón gráficos. El juego prepara las señales en E/S y planta. El alumno construye los circuitos.

## 7.21.0 — Rondas con varios topos

Calentamiento tiene un topo por ronda. En Feria, la probabilidad de dos es 25 %
y la de tres es 10 %. En Topo Loco es 40 % para dos y 25 % para tres. Cada
aparición usa madrigueras distintas, con 220 ms adicionales de exposición por
cada topo extra. Cerca de la meta sólo salen los topos que hacen falta.

Los ocho circuitos y los pines de Arduino conservan sus direcciones. Cada
`TOPO_n_ARRIBA` y su LED se activan por separado. Golpear un topo deja vivos los
demás. `GOLPE_n` y `FALLO_n` distinguen cada madriguera incluso cuando coinciden
en un ciclo. Los contactos generales `ACIERTO` y `ERROR` emiten un pulso por ciclo
con el evento correspondiente. El comprobador ejecuta casos de hasta tres
sensores activos y el Top 6 de Feria y Topo Loco usa categorías para estas reglas.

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


Publicación verificada 12-11-2026: study-do c289c7654ff0a1ba y comercial
72aa1910dbc33a87. 605/605 Node; 4/4 editoriales y build 604. Ambas URLs superan los
cinco controles nuevos con motor/PLC reales y GPIO/serial simulados, sin errores
JS; cilindro de planta y banda, todas las parejas y ambos modos de entrada.
Offline 224, Worker/TOP6/Novedades correctos. 225 archivos idénticos por destino,
nueve privados ausentes y portada 200. Sólo Hosting. Sin placas físicas ni
escrituras de firmware. Detalles: docs/VALIDATION_7_14_0.md.


## 7.13.1 — Ajustes visible para el alumno en todas las vistas

Corrige el acceso que faltaba en Ladder + juego, planta + juego y triple.
Un único botón Ajustes en la cabecera del inicio del juego abre directamente
«Aplauso y palmas en mesa», conserva la disposición y enfoca el campo. Visible
sin recorrer el contenido, también en móvil/fullscreen y modo alumno. Retira
el duplicado al pie de Solo juego. El scroll afecta sólo al contenido del menú.
Corrige además la prioridad CSS de las filas de triple móvil: planta y juego
ya no se superponen. No cambia las reglas, controles, Ladder, GPIO ni firmware;
aplauso separado continúa desactivado por defecto.

Guía: docs/PALM_APLAUSO_SEPARADO.md. Evidencia y reproducción pública anterior:
docs/VALIDATION_7_13_1.md. Prueba real de las actividades públicas, 1P/2P y las
cuatro disposiciones con juego, a 320/390/768/1366 px; teclado/puntero y nativo
fullscreen. Actualización mediante los comandos de Hosting habituales.


Publicación verificada 12-11-2026: study-do b4fe1f0ee0c1b5a3 y comercial
67df55a9b1fdbf58. 598/598 Node; 4/4 editoriales y build 604. Ambas URLs completan
32 casos de vistas/alumnos/anchos y ocho fullscreen, sin errores JS. Offline 224,
Worker/TOP6/Novedades correctos; 225 archivos idénticos por destino, privados
ausentes y portada 200. Actualización comercial desde caché 7.13.0 comprobada
mediante recarga + «Actualizar ahora», sin perder programa/pines. Detalles:
docs/VALIDATION_7_13_1.md.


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


## 7.12.0 — Un USB + principal y secundarias I²C

E/S ofrece dos modos: USB por placa/hub, o un solo USB a la principal con hasta
siete secundarias por SDA/SCL/GND. Este nuevo modo admite Uno/Nano clásicos,
Mega 2560 y Leonardo de 5 V. Otros perfiles mantienen USB independiente.
Guía gráfica, roles numerados, direcciones automáticas y archivos preparados
por tarjeta. Preparación inicial por USB temporal; no carga a través del bus.
Placa + pin conserva las variables del Ladder, planta y Palm. SDA/SCL reservados
sin borrar cableado. Puente 5.7.0 con CRC, sesión, ACK, timeout y captura de pulsos
digitales; ante fallo se detiene el grupo y exige verificación explícita.
La PC ejecuta el programa; no es red autónoma. Sin dependencias nuevas.

Guía completa y límites: docs/MULTIPLES_PLACAS_I2C.md. Firmware real compilado
para ambos roles AVR y ejecutado con Wire/GPIO simulados. Pruebas de integración
con serial simulado; no se conectó ni programó hardware físico. Reproducir:
node scripts/build-i2c-bridge.cjs, node scripts/audit-i2c-firmware.cjs,
node --test tests/i2c7120.test.cjs. Evidencia: docs/VALIDATION_7_12_0.md.


Publicada y verificada en ambas webs el 09-11-2026: study-do 1f62806c861c3db1,
comercial 4af2fdb041227e2a. 591/591 Node; 4/4 editoriales y build 604. Ambas URLs:
ocho controles Web Serial con Palm1P/2P, siete de Agente local; GPIO/serial
simulados y sin errores JS. Offline 224, Worker/TOP6 y Novedades correctos;
225 archivos idénticos por destino, nueve privados ausentes, portada 200 y Agente
actualizado idéntico. Sin placas físicas conectadas. Detalle: VALIDATION_7_12_0.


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
verificada en móvil y escritorio y portada comercial HTTP 200. Hardware validado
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
escritorio; cero errores JS en los recorridos. Portada comercial HTTP 200.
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
[VALIDATION_6_7_0.md](docs/VALIDATION_6_7_0.md).

## Actualización 6.6.0: Palm Beat

Actualización solicitada: modo infinito predeterminado con motivos de dos
compases repetidos tres veces y giro sincopado; BPM +12 por ronda hasta 220,
progresión de acordes/velocidad y ventanas, memoria acotada. Se muestra sólo el
TOP 6 de una categoría comparable; se conservan los demás resultados para
exportar. Hay pausa libre, récord personal y «Terminar y guardar». Las canciones
locales repiten compases completos y ajustan su tasa al tempo de la ronda.


**Recreativo → Palm Beat** prepara una actividad de ritmo y colores con Ladder
vacío. El mismo motor real valida las entradas del detector y los guantes;
Conveyor y Neon comparten protocolo. Se integran uno/dos jugadores, controles
virtuales y el puente físico existente, configuración local del profesor,
niveles, audio sintetizado original/música propia y resultados persistentes.

Los módulos nuevos son `palm-beat-model.js`, `palm-beat-ui.js`,
`palm-beat-media.js` y `palm-beat.css`. El enlace conserva el scan y la semántica
Ladder existentes. Para acertar se exige un flanco nuevo de aceptar, guantes
exactos recién pulsados, ventana, listo y confirmación del reinicio. Las
plantillas públicas no incluyen solución. Los modos profesor/alumno son vistas
locales, sin autenticación ficticia.

La configuración se conserva en `.ladder`; audio/imágenes se guardan en
IndexedDB y sus archivos deben recargarse al trasladar el proyecto a otro
equipo/origen. Los récords son locales, exportables en JSON/CSV. No existe
ranking global ni sincronización automática entre los dos dominios.

Documentación técnica, contrato de E/S, cableado D2–D5 con pull-up y límites:
[PALM_BEAT.md](PALM_BEAT.md). Validación: 445 pruebas Node aprobadas; recorrido
Chromium de configuración, música/IndexedDB, teclado/toques, `.ladder`, infinito
y TOP 6. Evidencia y estado de publicación:
[VALIDATION_6_6_0.md](docs/VALIDATION_6_6_0.md). No se ha usado Arduino físico.
Mantener actualizados `CLAUDE.md`, `docs/CONTEXTO_CLAUDE_CODE.md` y este manual
con los resultados reales sigue siendo una regla permanente del repositorio.

Publicada y verificada en ambos destinos: `study-do` `b989da40cd7768ee`,
`zolvek-mx` `3052f14b277157b1`. Los 193 archivos verificados coinciden en ambos
orígenes; cuatro rutas privadas siguen fuera. Chromium aprobó acceso, Ladder
vacío bloqueado, modo infinito, Neon2P y recarga offline, sin errores JavaScript.

## Actualización 6.5.0: reporte privado y contextual de incidencias

La aplicación incluye **Reportar** en la barra principal y en el menú móvil. El
diálogo pide primero el síntoma y después el resultado esperado y los pasos para
repetirlo. El correo es opcional. Antes de enviar, el alumno puede inspeccionar o
desactivar el diagnóstico técnico que acompañará el reporte.

`public/incident-report-model.js` crea el identificador `CG-…`, valida y limita
el contenido y escribe mediante la API REST de Firestore. No serializa el
proyecto, redes, imágenes ni E/S de Arduino. `public/incident-report.js` contiene
el flujo y `incident-report.css` su presentación adaptable.

La colección `codegoIncidents` es de escritura pública estrictamente validada y
sin lectura pública. Las reglas se prueban en el emulador y se publican de forma
separada del Hosting:

```sh
npm run test:incident-rules
npm run deploy:incident-rules
npm run incidents                              # nuevos, hasta 50
node scripts/incidents.cjs list --all
node scripts/incidents.cjs show ID
node scripts/incidents.cjs update ID reviewing "nota opcional"
node scripts/incidents.cjs update ID resolved "nota opcional"
node scripts/incidents.cjs delete ID --confirm # sólo borrado explícito
```

La bandeja usa la sesión autenticada de Firebase CLI y no imprime ni guarda el
token en el repositorio. Evidencia: [docs/VALIDATION_6_5_0.md](docs/VALIDATION_6_5_0.md).

Publicada el 23-10-2026: ruleset Firestore
`07fa4ec1-5942-4b12-9c98-682e8dcbbab1`, Hosting `study-do`
`5ede7ac072f3ba8b` y copia comercial `zolvek-mx` `994efcad280b82b5`.
Ambos orígenes enviaron y recuperaron una incidencia real; esas referencias de
prueba se eliminaron después. Los 188 recursos PWA coinciden byte a byte.

## Actualización 6.4.0: piezas visibles y ayuda contextual verificable

El simulador ya no limita el DOM a `project.plant`: sincroniza también las
piezas vivas de `PlantEngine.objects`. Por ello una caja creada por la tolva se
dibuja desde su nacimiento, recorre la banda, activa sensores y llega al Rack con
el mismo estado que evalúa la simulación. `tests/ux64.test.cjs` protege ese enlace.

Cada equipo colocado en la planta y la cabecera de su inspector incluyen un
botón `i` que abre su lección animada. El Rack añade una explicación concreta de
entrada, presencia, lleno, ocupación y capacidad; al guardar muestra el valor que
realmente se aplicó.

`scripts/course/record.cjs` separa los pasos de observación demorados en una
instrucción y un resultado. El segundo se graba en el instante en que El
Supervisor recibe el evento `ok`, evitando afirmar un efecto antes de mostrarlo.
La regresión de P02 exige que la caja sea visible al confirmar la fotocélula.

Validación: `node scripts/course/build.cjs`, `npm run check`, `npm test` y los
recorridos de navegador documentados en
[docs/VALIDATION_6_4_0.md](docs/VALIDATION_6_4_0.md).

Publicada el 23-10-2026: Hosting `study-do` `2685b9e68c223875` y copia
comercial `zolvek-mx` `836303700e3f20ba`. Los 185 recursos PWA coinciden byte
a byte en ambos destinos, cuatro rutas privadas permanecen ausentes y P02/P14
aprobaron la comprobación productiva en Chromium.

## Actualización 6.3.1: controles de precisión, PWA y clic derecho contextual

El reproductor de las demostraciones deja los botones de texto grandes y usa una
barra de transporte de 30–32 px: Reproducir conserva texto; reinicio, ampliar y
pantalla completa usan iconos con nombre accesible. El cambio de paso comparte la
misma barra. En móvil se divide en dos filas de 34 px sin desbordamiento.

Las tarjetas de las 40 prácticas distribuyen Ver guía, Cargar y `.ladder` en una
rejilla que nunca rebasa su tarjeta. A 390 px la descarga pasa a icono, pero
conserva `aria-label` y tooltip. El portal generado usa los mismos recursos.

Toda vista 3D muestra «Experimental» en rojo tanto antes de abrirla como dentro
del visor. El contexto ilustrado sigue siendo la vista inicial y recomendada.

La instalación conserva el símbolo CodeGO en iconos `any` y `maskable`. Al abrir
la PWA aparece una portada breve de grafito y cobalto; no inventa porcentajes,
respeta movimiento reducido y se retira al terminar los scripts diferidos.

`public/context-menu.js` cancela el menú genérico del navegador y construye un
menú propio según el objetivo: propiedades/copiar/eliminar en Ladder;
propiedades/duplicar/girar/ayuda/eliminar en planta; abrir/cargar/descargar una
práctica; volver al contexto desde 3D; acciones de enlaces; y copiar, cortar,
pegar o seleccionar texto. Es operable con flechas, Inicio/Fin y Escape.

Validación local: 400 pruebas Node; `verify-storyboard61.cjs` aprobó las 40
prácticas; `verify-ux63.cjs` aprobó tarjetas, barras, avisos y menús en 1440×900
y 390×844; `verify-pwa631.cjs` comprobó arranque e instalación. Evidencia:
[docs/VALIDATION_6_3_1.md](docs/VALIDATION_6_3_1.md).

Publicada el 23-10-2026: Hosting `study-do` `e82faf3580fb91a0` y copia
comercial `zolvek-mx` `529f5c1d57b6ed9b`. Los 185 recursos PWA coinciden byte
a byte, cuatro rutas privadas permanecen fuera de Hosting y las pruebas UX/PWA
aprobaron sobre ambas URLs públicas.

## Actualización 6.2.1: contexto primero, controles compactos e identidad CodeGO

«Mira el proceso» abre siempre en **Contexto ilustrado**. La planta 3D queda como
vista espacial opcional y se monta sólo cuando el usuario la solicita. El texto
explica esa diferencia de forma explícita para no presentar el modelo 3D como la
demostración principal del ciclo.

El carrusel conserva el selector de escena y las flechas manuales en una barra de
30–44 px. Sus ilustraciones ya no muestran globos ni fichas encima de los equipos:
la narración vive en la columna lateral. La barra temporal 3D ocupa 46 px en
escritorio y hasta 70 px en móvil, está en la parte superior y no queda oculta por
el pie del diálogo.

La cabecera y la PWA usan una nueva identidad vectorial **CodeGO Industrial**:
símbolo de circuito CG, wordmark compacto y nuevos iconos 192/512. La aplicación
es la versión 6.2.1; se actualizó la caché offline y el aviso de versión.

Validación local: 395 pruebas Node y `verify-storyboard61.cjs` en Chromium para
las 40 prácticas, incluidas las vistas 390×844. La prueba comprueba ahora el
contexto como pestaña inicial, montaje diferido del 3D y alturas máximas de ambos
grupos de controles. Evidencia: [docs/VALIDATION_6_2_1.md](docs/VALIDATION_6_2_1.md).

Publicada el 22-10-2026: Hosting `study-do` `f0c306b7fdb7bb0b` y copia
comercial `zolvek-mx` `caf40728e051390f`. Los 180 recursos offline coinciden
byte a byte con ambos destinos, cuatro rutas privadas permanecen fuera de
Hosting y P14 fue comprobada en Chromium sobre las dos URLs públicas.

## Actualización 6.2.0: procesos 3D sincronizados y guías por capas

Las 40 fichas abren ahora con un resumen breve del reto, objetivos observables y
un glosario contextual. «Mira el proceso» contiene el ciclo animado y «Consulta
lo técnico» guarda el inventario, E/S, piezas Ladder y preguntas; así la primera
lectura ya no mezcla explicación, animación y tablas extensas. La historieta queda
como contexto opcional y conserva su selector manual de escena sin etiquetas
sobre la ilustración.

`public/industrial-3d.js` usa Three.js r186 servido localmente desde
`public/vendor/` y construye equipos 3D a partir de la planta real. Reproduce la
línea de tiempo grabada, permite pausar/recorrer, cambiar entre cuatro vistas y
localizar cada entrada o salida desde la lista externa. Si WebGL no está
disponible, conserva un renderizador Canvas de respaldo.

`scripts/course/record.cjs` registra también los objetos creados durante el ciclo,
no sólo los presentes al inicio. Por eso las cajas emitidas por tolvas aparecen,
se desplazan, quedan sujetas por brazos y llegan a racks. P14 tiene una regresión
específica que exige cajas en movimiento, una caja sostenida por el brazo y una
caja almacenada.

Validación:

```sh
node scripts/course/build.cjs
npm run check && npm test
NODE_PATH=.../node_modules node scripts/browser/verify-storyboard61.cjs http://localhost:3000/
NODE_PATH=.../node_modules node scripts/browser/verify-practices59.cjs http://localhost:3000/ --skip-live
```

Las 395 pruebas Node aprueban referencias, sabotajes, grabaciones y materiales de
las 40 prácticas. Chromium aprobó los 40 modelos 3D, 754 pasos narrados, las 40
cargas desde la app y los anchos 390×844/1280×720. Evidencia:
[docs/VALIDATION_6_2_0.md](docs/VALIDATION_6_2_0.md).

Publicada el 22-10-2026: Hosting `study-do` `0759100f5963577a` y copia
comercial `zolvek-mx` `be9991837c0fc90e`. Los 180 recursos offline coinciden
con ambos destinos y las rutas privadas comprobadas permanecen fuera de Hosting.

## Actualización 6.1.0: fichas compactas y modelos 3D de las 40 prácticas

La ficha de cada práctica separa la historieta del modelo técnico. La primera usa
un carrusel manual compacto (`public/storyboard.js`) y dibuja las señales junto al
texto, nunca encima del equipo. El segundo se genera desde la planta de la práctica
con `public/industrial-3d.js`: volúmenes ortográficos, profundidad, giro, zoom y
vistas Perspectiva/Frente/Lateral/Planta. Los marcadores numéricos remiten a una
lista externa con dirección, nombre y función para evitar oclusiones.

`public/practicas/curso.css` limita la ficha en escritorio y la adapta a una sola
columna en móvil. `scripts/course/build.cjs` incluye el renderizador en el portal y
`public/sw.js` lo precarga para uso sin conexión. La entrega no modifica el ciclo de
scan, el esquema `.ladder`, el motor de planta, USB ni el firmware.

Validación:

```sh
node scripts/course/build.cjs
npm run check && npm test
NODE_PATH="$(npm root -g)" node scripts/browser/verify-storyboard61.cjs http://localhost:3100/
```

Las 394 pruebas Node incluyen las referencias privadas de las 40 prácticas y los
modelos 3D de todas sus plantas. Evidencia y límites:
[docs/VALIDATION_6_1_0.md](docs/VALIDATION_6_1_0.md).

Publicada el 22-10-2026: Hosting `study-do` `58759cfcc31a7701` y copia comercial
`zolvek-mx` `c2907eb11d00eb63`. Los 177 recursos offline coinciden con ambos
destinos y las rutas privadas comprobadas permanecen fuera de Hosting.

## Actualización 5.9.0: 25 prácticas con El Supervisor, fluidos y conexiones con imán

El ciclo de escaneo, el esquema `.ladder` 4.0.0, USB y el firmware no cambian.
Reglas de trabajo y mapa de archivos: [CLAUDE.md](CLAUDE.md); detalle en
[docs/CONTEXTO_CLAUDE_CODE.md](docs/CONTEXTO_CLAUDE_CODE.md); evidencia en
[docs/VALIDATION_5_9_0.md](docs/VALIDATION_5_9_0.md).

- **Prácticas.** Cada `scripts/course/practices/pNN.cjs` exporta título, nivel, escenario,
  objetivo, metas, señales (`roles`), pistas, `scene(S)` (kit `Scene`, puertos acoplados),
  `reference(L)` (programa **privado**, DSL `Ladder`), `supervisor` (pasos, reglas) y
  `variants` (programas saboteados). `node scripts/course/check-practice.cjs NN` los
  valida con los motores reales; `node scripts/course/build.cjs` genera `public/practicas/`
  (starters con Ladder vacío, demos v3, catálogo, portal, PDF y ZIP). Formato:
  `scripts/course/FORMAT.md`. Una referencia exportada para pruebas:
  `node scripts/course/export-reference.cjs NN tmp/ref.ladder` (nunca a `public/`).
- **El Supervisor.** `public/supervisor.js` (cerebro puro), `supervisor-ui.js` (personaje,
  voz y panel) y `practice-supervisor.js`. Sólo da indicaciones de operador y grita ante
  quemaduras, derrames, riesgos y desperdicio; jamás habla de programación.
- **Fluidos.** Capas de líquido con composición y mezcla (`plant-engine.js`), `mixer` y
  `liquid_sensor`, pintor común `plant-visuals.js` (editor, demos y ayudas). Bomba sin
  líquido: se calienta y se quema; derrame al rebasar; entradas `in`/`in_top`, salida
  `out`, paredes `wallL`/`wallR` y `top`.
- **Imán.** `PORT_DEFS`/`LINK_RULES` y `magneticProbe`: al arrastrar, las bocas compatibles
  se iluminan y atraen (sonido y vuelo), las incompatibles repelen; el acople fija el
  enlace del objeto.
- **Ayudas «i».** `component-lessons.js` (generado por `scripts/lessons/build.cjs`,
  validado por `scripts/lessons/validate.cjs`) con 39 equipos y 10 instrucciones.
- **Asas.** Biblioteca (150–720 px) e inspector (240–560 px) ajustables, doble clic
  restablece, `localStorage` conserva el ancho.
- **Elevador y piezas.** `manualDoor` (puertas por mando, `doorClosedAddress`), paro de
  emergencia que borra llamadas, tolva por avance de banda y entrega del elevador de
  pallets al final de carrera alto.
- **Navegador.** `verify-practices59.cjs`, `verify-59.cjs`, `verify-offline59.cjs`,
  `stress-arcade59.cjs`, `run-code.cjs`; tras publicar, `scripts/verify-release590.cjs`.
- Generación asistida con Gemini (`scripts/gemini/ask.cjs`, `course/gemini-practice.cjs`,
  `lessons/gemini-run.cjs`): usa la cuota del plan, no la API de pago; su salida es dato
  no confiable hasta pasar los validadores.

## Actualización 5.8.0: identidad visual común y movimiento de planta

Rediseño de presentación; el motor (`ladder-engine.js`, `plant-engine.js`), el
esquema `.ladder`, USB y el firmware no cambian. Reglas completas en
[DESIGN.md](DESIGN.md); tono y principios en [PRODUCT.md](PRODUCT.md).

- `tokens.css` es la única fuente de color, tipografía (Manrope local + IBM Plex
  Mono para datos), radios, sombras y movimiento; `skin.css` es la última capa.
  Los iconos son SVG propios (`icons.js`, `ico("play")`); la paleta Ladder usa
  `LadderGeometry.symbolSvg`. Sin emojis ni glifos como iconos.
- `plant-art.js` + `plant-art.css` dibujan los 37 tipos en SVG con materiales
  compartidos y respetan el contrato geométrico del motor (carga sobre la banda,
  celdas del rack, `dockPort`). Ganchos de clase conservados para JS y pruebas.
- `plant-motion.js` (puro) y `paintMotion` en `plant-editor.js` deciden cómo se
  dibuja entre ciclos: caída acelerada, esquinas redondeadas del desviador,
  llegada suave al rack, ejes sin dar la vuelta entera y disolución de saltos.
  Nunca cambia el estado del motor. `tests/plant-motion58.test.cjs`.
- El portal `public/practicas/` comparte tokens y se genera con
  `scripts/course/build.cjs` y `portal.js`. Leyendas de bandas bajo la banda,
  vista dividida con herramientas en dos filas, pie del inspector siempre visible.
- Poda de CSS sin uso (−10 %) comprobada con 33 capturas idénticas.

Evidencia y límites: `docs/VALIDATION_5_8_0.md`.

## Actualización 5.7.0: componentes articulados y ayuda con planta

`plant-art.js` representa los 37 tipos del catálogo; `machines.css` aporta el
acabado ortográfico, piezas móviles y cabinas Arcade conservando imágenes propias.
Los puertos se obtienen de `LadderPlant.dockPort`, igual que los acoples girados.
Ejes y fluido siguen la fase del motor de planta, no un giro decorativo autónomo.
El ascensor consume el tiempo de cierre de puerta antes de mover la cabina.
Los circuitos con varias bombas suman el caudal de los tramos compartidos.

La biblioteca lateral admite 120–520 px por arrastre y teclado; se mantiene
redimensionable en escritorio compacto. La ayuda «i» conserva las gráficas y
añade `component-help.js`: 37 escenarios aislados con `PlantEngine({silent:true})`
y diez demostraciones Ladder con motor propio. Incluye reproducir/pausar, avance
de un segundo, reinicio, conexiones, uso y límites. No modifica el proyecto,
no toca USB y no reproduce audio. Respeta movimiento reducido y cierra sus
observadores y animación al salir. Gráficas de la propia demostración, no tiempos
inventados. Las anotaciones e imágenes siguen siendo elementos visuales.

Prácticas, recreativos, PDF/ZIP y caché se regeneran con esta versión. No cambia
el firmware ni requiere regrabar Arduino. Evidencia y límites de los modelos:
`docs/VALIDATION_5_7_0.md`. No es un simulador de fuerzas, presión o seguridad real.

## Actualización 5.6.0: planta y espacio de ingeniería

Acabado ortográfico compartido por editor y guías, imágenes originales de carga
y polea, interfaz más legible y biblioteca predeterminada de 216 px (no cambia
la preferencia guardada). `engineering.css` concentra el acabado de máquinas.

Las transferencias de piezas recorren los puntos del desviador y el destino a
350 px/s; el rack reserva un hueco mientras llega la carga y activa presencia y
lleno al terminar. Las rampas, los estantes y las plataformas usan coordenadas
locales al girar. Es una aproximación cinemática educativa, no un cálculo de
trayectorias industriales o colisiones de maquinaria. El movimiento entre
equipos añade tiempo físico de recorrido; los tiempos del programa Ladder no
cambian. En proyectos con sensores de llegada conviene comprobar la secuencia.

El avance acumulado de la banda gobierna su textura y poleas. El dibujo de
cargas interpola entre dos ciclos completados (un ciclo de retraso visual como
máximo en operación normal); no extrapola, no escribe entradas y no envía USB.
Las guías interpolan geometría entre muestras de 100 ms sin adelantar bits.
Movimiento reducido elimina el giro decorativo y la interpolación adicional.

Fuentes y límites: `docs/DESIGN_5_6.md`. Prompts y origen de recursos:
`docs/ASSETS_5_6.md`. No se necesita volver a grabar firmware por este cambio.

## Actualización 5.5.6: recorridos guiados y recreativos

Las prácticas y los nueve recreativos tienen una demostración de referencia
con la planta real, cursor que pulsa/suelta, pausas de lectura, selección de paso,
«Debe ocurrir», «No debe ocurrir» y pantalla completa. Las pausas no alteran el
tiempo grabado del proceso. El recorrido no modifica el proyecto ni envía órdenes
USB, no tiene audio y no evalúa automáticamente el programa del alumno.
Las plantillas públicas siguen sin Ladder; requieren programar sus reglas para jugar.

El panel Diagnóstico se cierra con × o Escape, conservando el indicador.
Un proyecto vacío se muestra como pendiente. Los avisos específicos de
ResizeObserver se distinguen de fallos de JavaScript/Arduino; los reajustes de
las guías se difieren al siguiente fotograma y sólo reaccionan a cambios de ancho.

Reconstrucción de materiales (programas de prueba no distribuidos):

```sh
node scripts/course/build.cjs
node scripts/arcade/record.cjs
python scripts/course/build_pdf.py
npm run check
npm test
```

Los datos públicos `practicas/*-demo.json` contienen estados y explicaciones,
no instrucciones Ladder. Véase `docs/VALIDATION_5_5_6.md` para pruebas y límites.

LadderLab es un editor Ladder con simulación local, proyectos portables y un agente USB Firmata. La interfaz vive en `public/`; no requiere un proceso de compilación. El programa Ladder se ejecuta en el navegador. El agente configura los pines, comunica entradas/salidas, supervisa la conexión y puede preparar el firmware puente sin abrir Arduino IDE. El panel **Arduino** sigue exportando firmware autónomo cuando el proyecto debe ejecutarse sin la web.

## Inicio rápido

Requisito del agente: Node.js 20 o posterior en una plataforma compatible con SerialPort. Utiliza una versión LTS vigente para instalaciones nuevas.

```sh
npm install
npm start
```

Abre <http://localhost:3000>. La simulación no necesita una placa, cuenta ni conexión a servicios externos. Los recursos de la aplicación, incluido Socket.IO, se sirven localmente.

También puedes utilizar los lanzadores desde la raíz del proyecto:

| Sistema | Lanzador                                          |
| ------- | ------------------------------------------------- |
| Windows | Doble clic en `start-ladder.cmd`                  |
| Linux   | `./start-ladder.sh`                               |
| macOS   | `./start-ladder.command` o abrirlo desde Terminal |

Los lanzadores comprueban Node y ejecutan `npm ci` si faltan dependencias. La primera instalación necesita Internet. Mantén abierta la terminal mientras usas el hardware; Ctrl+C termina el agente. No copies `node_modules` entre sistemas: instala las dependencias en cada máquina.

## Editor y archivos

- **Nuevo** crea un proyecto vacío o un ejemplo de arranque/paro con enclavamiento.
- Arrastra contactos, bobinas y temporizadores al lienzo Ladder. Soltar un contacto sobre un cable lo inserta en esa conexión. También puedes hacer clic en la biblioteca o en **+ Elemento** para añadir una instrucción al área visible.
- El Ladder es un único plano continuo: arrastra símbolos a cualquier posición, también entre circuitos; los cables conservan sus terminales. Las flechas mueven la instrucción seleccionada y las propiedades permiten introducir coordenadas.
- Selecciona un elemento para cambiar su tipo, variable, etiqueta y tiempo TON/TOF/TP. Las bobinas escriben `%Q` o `%M`; las 64 instancias de temporizador disponibles usan `T1.0`–`T8.7`. Un bloque temporizador se declara una vez y su salida se puede reutilizar en todos los contactos NA/NC necesarios.
- El cableado libre está activo desde el inicio, sin tarjetas ni contenedores de peldaño. Une los círculos en los extremos reales de los símbolos por arrastre o con dos clics, comenzando por entrada o salida. El cable provisional sigue el puntero y se ajusta al terminal cercano; Esc cancela. Clic selecciona el cable y Supr lo elimina. Puedes crear ramas OR; no se permiten ciclos ni salidas intermedias. **Validar** muestra errores y avisos; los errores impiden ejecutar. Los proyectos serie anteriores se convierten conservando su lógica.
- Arrastra sobre el fondo para seleccionar un grupo. **Shift+clic** suma o resta elementos; **Ctrl/Cmd+A** selecciona todos los del lienzo enfocado. Arrastra la selección o muévela con flechas; **Supr** elimina el grupo y **Ctrl/Cmd+Z** restaura. En planta, usa el modo **Editar**. **Área +** amplía cada plano y su tamaño se guarda en el archivo.
- **Guardar** crea un archivo `.ladder` JSON. Se usa escritura directa cuando el navegador la ofrece; en otros navegadores se descarga el archivo. Incluye nombre, diagrama, placa, asignaciones, objetos y fondo de planta.
- **Abrir** admite `.ladder`, `.json` y `.ld`, además de copias recientes. Se migran los formatos v2 `elementos/ramaParalela/tablaMapeo` y `ramas/tablaSimbolos` del README anterior.
- La copia automática local y las ocho copias recientes pertenecen al navegador/perfil actual. No son almacenamiento en la nube. Para llevar un proyecto a otro equipo, guarda su archivo.
- **Ctrl/Cmd+S** guarda; **Ctrl/Cmd+Z** deshace; **Ctrl/Cmd+Shift+Z** rehace. Ctrl/Cmd+C y Ctrl/Cmd+V copian y pegan en el último lienzo usado (Ladder o Planta) sin cruzar sus portapapeles. Supr elimina la selección y deja el editor listo para elegir otro elemento.
- **Simular** inicia la ejecución y bloquea modificaciones en ambos lienzos. **Editar** detiene y reinicia salidas, marcas y temporizadores. Los contactos `%I` se pueden pulsar con ratón, tacto o Espacio/Enter: accionan el mando de planta asociado. Un sensor de proceso no se fuerza desde su contacto.
- Los objetos de planta se añaden desde la vista Planta; se asignan a variables en el inspector y se mueven por arrastre o con flechas. Pulsadores y sensores momentáneos escriben entradas virtuales; al conectar se combinan las entradas físicas con los mandos virtuales por defecto. La selección **Planta → salidas físicas** permite usar mandos virtuales para controlar las salidas mapeadas.

El intervalo objetivo es de 20 ms (50 Hz), sujeto a la planificación del navegador y del sistema. No es un PLC de tiempo real estricto. La interfaz muestra el tiempo medido de evaluación del motor.

## Placas, clones y pines

En **E/S**, elige un perfil y asigna cada dirección a un pin digital. Los perfiles incluidos son:

| Perfil                               | Pines físicos configurables | Referencia                                                       |
| ------------------------------------ | --------------------------- | ---------------------------------------------------------------- |
| Uno R3 / compatible ATmega328P       | D2–D13 y A0–A5              | [Arduino Uno R3](https://docs.arduino.cc/hardware/uno-rev3/)     |
| Nano clásico / compatible ATmega328P | D2–D13 y A0–A7*             | [Arduino Nano](https://docs.arduino.cc/hardware/nano/)           |
| Mega 2560 / compatible ATmega2560    | D2–D53 y A0–A15             | [Arduino Mega 2560](https://docs.arduino.cc/hardware/mega-2560/) |

`*` En el Nano clásico A6 y A7 son entradas analógicas únicamente; se ofrecen
con resistencia externa y no como salidas. Firmata direcciona A0 como el pin
14, A1 como 15 y así sucesivamente. Reasignar una señal no requiere
volver a cargar un programa si el firmware instalado ya ofrece ese pin y modo.
Los puentes antiguos que anuncian sólo 14 pines necesitan una actualización inicial.
El editor verifica las capacidades
reales devueltas por Firmata antes de aplicar el mapeo y mantiene D0/D1
reservados para la comunicación USB.

D0 y D1 se reservan para Firmata/serie. Este editor trabaja con BOOL: A0–A5
(según la placa) se usan como E/S digitales mediante sus números Firmata y
conservan su etiqueta analógica en la interfaz. En el Nano, A6/A7 son la
excepción: Firmata los lee en modo ANALOG y CodeGO los convierte a BOOL con un
umbral de 512 (resistencia externa); nunca se ofrecen como salidas. `%M` y `T`
no tienen pin físico.

Un clon utiliza el perfil de la placa que emula. La búsqueda muestra todos los puertos, sin listas blancas de fabricante. Los adaptadores WCH, Silicon Labs y FTDI se etiquetan cuando se conoce su VID; si hay un único candidato USB, queda preseleccionado. El usuario confirma la conexión. No se abre ningún puerto al iniciar el servidor.

La aplicación impide direcciones y pines duplicados, pines reservados y valores fuera del perfil. Al conectar consulta también las capacidades reales de Firmata; rechaza un pin que el firmware no declare compatible. El perfil no se deduce solo del nombre USB: un adaptador CH340 no identifica el microcontrolador conectado.

## Conectar Arduino

1. Conecta la placa con un **cable USB de datos**, abre LadderLab desde `http://localhost:3000` y configura el perfil y los pines.
2. En **USB → Agente local**, pulsa **Buscar puertos** y selecciona el dispositivo.
3. Si la placa no tiene el puente CodeGO, pulsa **Preparar / reparar placa**. El agente instala Arduino CLI 1.5.1 en su caché privada, verifica la descarga oficial por SHA-256, instala el núcleo necesario, compila, carga y espera el reinicio de la placa. En Nano prueba automáticamente bootloader normal y antiguo.
4. Pulsa **Conectar y verificar**. El estado listo aparece sólo después de recibir la versión, comprobar capacidades y leer de vuelta los modos de pin.
5. Al iniciar **Simular**, se aplica el mapeo y se intercambian entradas/salidas físicas. El agente continúa vigilando el firmware aunque la pestaña quede en segundo plano.

La preparación es una acción explícita porque reemplaza el sketch actualmente grabado. No necesita Arduino IDE ni instala Arduino CLI globalmente. Los núcleos ESP32 y RP2040 son descargas oficiales grandes; la primera preparación puede tardar varios minutos. La alternativa manual `public/firmware/LadderLabBridge.ino` permanece disponible.

La velocidad predeterminada es 57600; puedes seleccionar 115200 si tu firmware usa esa velocidad. Los dos transportes usan el mismo protocolo binario Firmata; no se utilizan comandos de texto inventados.

### Compatibilidad real

| Vía              | Requisitos y alcance                                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agente local     | Navegador con JavaScript y Socket.IO, equipo con Node/SerialPort, acceso al puerto USB y firmware compatible. La API Web Serial del navegador no es necesaria. Es la vía prevista para escritorio Windows, macOS y Linux. |
| USB directo      | Navegador/contexto que exponga `navigator.serial`, permiso de usuario y StandardFirmata. Se detecta la disponibilidad en ejecución.                                                                                       |
| Teléfono/tableta | La simulación funciona con diseño adaptable. El acceso USB directo depende del navegador y el sistema; se necesita un equipo puente cuando no está disponible.                                                            |

No existe una conexión USB universal que ignore permisos, controladores, firmware o restricciones del navegador. [MDN documenta la disponibilidad limitada de Web Serial](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API). La matriz anterior describe la arquitectura prevista; las pruebas de esta revisión se ejecutaron en Linux/Chromium con el transporte físico simulado, no en todos los sistemas o modelos de placa.

El agente escucha solo en `127.0.0.1` de forma predeterminada. Su dirección se puede cambiar en el panel. Desde Firebase/HTTPS, el navegador puede pedir permisos de red local o bloquear HTTP/WebSocket local: **abre la interfaz servida por el agente en `http://localhost:3000`** para evitar depender de esas políticas.

Para un equipo puente de red, configura deliberadamente `HOST`, `PORT` y `ALLOWED_ORIGINS` en el entorno del servidor. No se habilita exposición LAN automáticamente. Un despliegue remoto necesita resolver autenticación, HTTPS y políticas de origen antes de exponer control de hardware fuera de un equipo de confianza.

### Diagnóstico

```sh
npm run doctor
```

Muestra sistema, versión de Node y puertos con VID/PID. No abre el hardware.

| Problema                           | Acción                                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No aparece ningún puerto           | Prueba un cable de datos, otro puerto y revisa la detección del dispositivo en el sistema.                                                                                     |
| Clon sin controlador               | Instala el controlador correspondiente al chip USB desde su fabricante (WCH, Silicon Labs o FTDI), si el sistema lo requiere.                                                  |
| Acceso denegado en Linux           | Revisa el propietario/grupo de `/dev/ttyUSB*` o `/dev/ttyACM*`; configura el acceso según tu distribución y vuelve a iniciar sesión. No se modifican permisos automáticamente. |
| Puerto ocupado                     | Cierra el monitor serie, otra instancia del agente o aplicaciones que usan la placa.                                                                                           |
| Puerto abre, Firmata no responde   | Selecciona el perfil y el puerto correctos y pulsa **Preparar / reparar placa**; después deja que CodeGO la conecte y verifique.                                             |
| Pin no admitido por firmware       | Confirma el perfil real. Si coincide, prepara el puente actualizado una vez; A0/D14 y A2/D16 del Uno no son pines diferentes. No se modifica el cableado automáticamente. |
| Error del módulo nativo SerialPort | Ejecuta la instalación en el equipo actual con una versión compatible de Node; no reutilices dependencias de otro SO.                                                          |

Referencias: [protocolo Firmata](https://github.com/firmata/protocol/blob/master/protocol.md), [SerialPort](https://serialport.io/docs/guide-usage/), [controlador Linux CH341 / ID 1a86:7523](https://github.com/torvalds/linux/blob/master/drivers/usb/serial/ch341.c).

## Arquitectura

```text
public/
  index.html          Interfaz: biblioteca, editor, inspector, planta y conexión
  style.css           Estilos base de controles y diálogos
  studio.css          Interfaz compacta 2D, lienzos y diseño adaptable
  plant-art.js        Arte SVG/CSS y sprites de motor/bomba
  assets/components/ Imágenes WebP con transparencia
  ladder-geometry.js Coordenadas compartidas por símbolo, terminal y cable
  main.js             Edición, historial, persistencia, simulación y conexiones
  project.js          Perfiles, validación y migración de archivos (navegador/Node)
  ladder-engine.js    Contactos NA/NC, bobinas, SET/RESET, TON/TOF, I/Q/M/T
  firmata.js          Codificador/analizador binario compartido (navegador/Node)
  vendor/             Cliente Socket.IO local y licencia
  firebase-config.js  Configuración preexistente; no necesaria para el editor local
server.js             Agente USB con SerialPort y Socket.IO; servidor estático
scripts/doctor.cjs    Diagnóstico USB sin apertura de puertos
scripts/arduino-provisioner.cjs Instalación privada de Arduino CLI, núcleos, compilación y carga del puente
scripts/check.cjs     Validación de sintaxis
start-ladder.*        Lanzadores Windows, macOS y Linux
tests/                Pruebas del motor, esquema, protocolo y agente con USB simulado
```

La implementación anterior tenía conexiones fijas en D2/D13, edición limitada al primer peldaño, botones sin acción, ramas invisibles, dependencia de Firebase/CDN al arrancar y un README que no coincidía con el AST. Esta versión sustituye esas rutas por un mapeo común y archivos validados; Johnny-Five deja de ser necesario y se usa SerialPort directamente para compartir el mismo codec Firmata con el navegador.

## Importación de archivos v3

```json
{
  "version": "3.0.0",
  "nombre": "Mi proyecto",
  "board": "uno",
  "tablaMapeo": {
    "%I0.0": {
      "nombre": "START",
      "pin": 2,
      "tipo": "DI",
      "comentario": "Marcha"
    },
    "%Q0.0": {
      "nombre": "MOTOR",
      "pin": 13,
      "tipo": "DO",
      "comentario": "Salida"
    }
  },
  "rungs": [
    {
      "id": "rung-1",
      "comentario": "Marcha directa",
      "elementos": [
        {
          "id": "contact-1",
          "tipo": "contacto_no",
          "direccion": "%I0.0",
          "tag": "START"
        },
        {
          "id": "coil-1",
          "tipo": "bobina",
          "direccion": "%Q0.0",
          "tag": "MOTOR"
        }
      ],
      "ramaParalela": []
    }
  ],
  "plant": [
    {
      "id": "motor-1",
      "type": "motor",
      "address": "%Q0.0",
      "label": "Motor",
      "x": 35,
      "y": 35
    }
  ],
  "background": ""
}
```

La importación valida antes de sustituir el proyecto activo. Los identificadores se regeneran al importar para evitar colisiones. El formato antiguo admite 256 peldaños de hasta 64 elementos por rama; el plano continuo 4.0 admite 1024 instrucciones y 4096 conexiones. Límites de recursos: 500 objetos de planta, 12 MB por archivo y fondo PNG/JPEG/WebP de hasta 2 MB en la interfaz. No se ejecutan HTML ni código importado en el navegador. La configuración Arduino puede contener C++ que solo se incorpora al firmware exportado.

## Protocolo del agente

Las solicitudes con respuesta usan acknowledgement Socket.IO: `{ ok: true, ... }` o `{ ok: false, error: "..." }`.

| Cliente → agente    | Datos / respuesta                                                                   |
| ------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------- |
| `listarPuertos`     | `{}` → `{ ok, ports: [{ path, manufacturer, vendorId, productId, serialNumber }] }` |
| `conectarPlaca`     | `{ path, board, baudRate }` → confirmación después del handshake                    |
| `desconectarPlaca`  | `{}` → apaga salidas y libera puerto                                                |
| `sincronizarLadder` | Proyecto completo → valida y configura pines; el AST no se ejecuta en el agente     |
| `diagnosticarHardware` | Estado del puerto, firmware, perfil, mapeo y última respuesta                     |
| `prepararPlaca`     | `{ path, board }` → instala herramientas/núcleo, compila, carga y espera el puerto |
| `escribirSalidas`   | `{ salidas: { "%Q0.0": true } }`; sin acknowledgement                               |
| `escribirPin`       | `{ pin, valor: 0                                                                    | 1 }`; solo pines de salida del mapeo de la sesión |
| `detener`           | Apaga salidas mapeadas; sin acknowledgement                                         |

| Agente → cliente | Datos                                                   |
| ---------------- | ------------------------------------------------------- |
| `estadoPlanta`   | `{ placaConectada: true, entradas: { "%I0.0": true } }` |
| `hardwareEstado` | `{ conectada: false, mensaje }` al cerrar/perder USB    |
| `preparacionArduino` | Fase, mensaje, porcentaje y detalle de la preparación solicitada |

Solo una pestaña puede ser propietaria del puerto o ejecutar una preparación. Se rechazan escrituras de otros clientes. El agente solicita salidas LOW al detener, desconectar o superar aproximadamente 2 segundos sin actualizaciones del navegador. También consulta el firmware cada 2 segundos aun si la pestaña está oculta; dos periodos prolongados sin respuesta detienen salidas, cierran el puerto e informan al cliente. No es un mecanismo de seguridad física independiente. USB directo detiene al ocultar/cerrar la pestaña, pero no tiene un watchdog independiente del navegador.

`GET /api/health` permite comprobar disponibilidad sin abrir un puerto. `HOST`, `PORT` y `ALLOWED_ORIGINS` controlan dirección de escucha y orígenes; por defecto se aceptan los orígenes locales del puerto y los dos dominios Firebase del proyecto.

## API del navegador

```javascript
const estado = window.CODEGO_BRIDGE.obtenerEstado();
// Devuelve copias del proyecto, rungs, mapeo, entradas/salidas, running y connected.

window.CODEGO_BRIDGE.establecerMotor(true); // Simulación solamente; false fuerza paro.

const ok = await window.CODEGO_BRIDGE.cargarProgramaLadder(jsonStringOrObject);
// Migración y validación completas, detención y desconexión antes de reemplazar.
```

## Validación y publicación

```sh
npm run check
npm test
npm run doctor
```

`npm test` usa `node:test`. La integración arranca un agente separado con un adaptador serie simulado; comprueba enumeración de clones, versión/capacidades, mapeo, entradas, propiedad exclusiva y timeout de salidas. No envía comandos a placas reales.

No hace falta build para Hosting: `firebase.json` sirve `public/`. Por instrucción permanente del usuario, las actualizaciones terminadas se despliegan en Firebase Hosting del proyecto **`study-do`**, salvo indicación contraria. `.firebaserc` fija ese proyecto como predeterminado y el comando de publicación lo especifica también explícitamente. El script comprueba la sintaxis y ejecuta las pruebas antes de publicar:

```sh
npm run deploy
```

Destino: <https://study-do.web.app>. Verifica el sitio después de publicar. Hosting publica el editor; el agente USB debe ejecutarse en el equipo que tiene conectada la placa.


## Estudio de planta y espacio de trabajo (4.0)

**Opciones → Abrir escenario** ofrece ocho proyectos completos: transporte, depósito automático, elevador de tres plantas, garaje, clasificación por color, pallets y almacén, fluidos con derrame, y brazo con empujador. Cambiar de escenario archiva una copia reciente y detiene/desconecta el anterior. Guarda un `.ladder` para una copia portátil independiente del navegador.

1. En **Editar**, arrastra equipos de la biblioteca o añádelos con un clic. Arrastra el equipo para moverlo y su esquina para redimensionarlo. El inspector también permite X/Y, tamaño, rotación, color y bloqueo.
2. Doble clic o Enter abre propiedades. Primero aparecen las señales y referencias, después el funcionamiento; posición, tamaño y apariencia quedan en una sección plegada al final. Tanques y actuadores exponen sus sensores internos; bombas, tuberías y válvulas permiten elegir sus conexiones. Los componentes nuevos con sensores integrados reciben entradas virtuales libres.
3. En **Simular / Operar**, pulsa los mandos. Las cajas se mueven sobre bandas y activan sensores; las válvulas condicionan el llenado; los finales de carrera limitan actuadores. **Reiniciar** restaura las posiciones y estados iniciales.
4. Puedes añadir PNG/JPEG/WebP como equipos visuales o fondo; se incluyen en el archivo. Capas, duplicación, bloqueo y ocultación están en el inspector. Ocultar un objeto mantiene su función lógica.
5. **Paneles** permite ocultar biblioteca/inspector, modificar sus anchos, poner la biblioteca arriba y ajustar proporción/orientación de la vista dividida. En escritorio también puedes arrastrar el borde de cada panel. Esta disposición se recuerda por navegador. El inspector aparece como panel superpuesto y empieza cerrado. En pantallas de hasta 650 px la biblioteca empieza oculta. **Propiedades** abre el panel; doble clic abre una ventana de edición. Arrastra el divisor entre los lienzos para repartir su espacio, o usa flechas con el divisor enfocado. **F8 / Ampliar** prioriza el espacio de trabajo; el botón de maximizar de cada lienzo alterna vista única/dividida.
6. **+ Elemento** abre el selector de instrucciones. **+ Circuito** añade una pareja contacto/bobina como punto de partida; no crea un contenedor ni limita el movimiento. Conecta ambos terminales de cada instrucción antes de ejecutar. **Ajustar** encuadra el diagrama; la planta se reajusta automáticamente al redimensionar sus paneles mientras no hayas cambiado manualmente su zoom.

Consulta el [inventario investigado de PC_SIMU](docs/PC_SIMU_RESEARCH.md) para el comportamiento de cada familia, fuentes, repositorios consultados y funciones todavía pendientes. Hay 27 tipos de planta; no se afirma paridad total con PC_SIMU.

## Bibliotecas Arduino y firmware autónomo

**Arduino** genera un `.ino` con el mismo programa booleano, cableado, TON/TOF/TP y mapeo digital. Permite añadir cabeceras (`Servo.h`), declaraciones, `setup()` y código al final del ciclo. El ejemplo Servo usa `Q[0]` para posicionar un servo conectado a D9. Deja D9 libre en el mapeo si la biblioteca lo usa. La tabla emplea `I[byte*8+bit]`, `Q[...]`, `M[...]` y `timers[n].q`.

Guarda `LadderLab.ino` dentro de una carpeta `LadderLab`, abre en Arduino IDE, instala las bibliotecas y selecciona la placa. Ejemplo con CLI instalado, desde el directorio padre de esa carpeta:

```sh
arduino-cli core update-index
arduino-cli core install arduino:avr
arduino-cli lib install Servo
arduino-cli compile --fqbn arduino:avr:uno LadderLab
# Solo cuando decidas grabar y hayas comprobado placa y puerto:
arduino-cli upload --fqbn arduino:avr:uno --port PUERTO LadderLab
```

La compilación determina si una biblioteca es compatible con la placa. El código de biblioteca no se emula en el navegador y no se comprueba como C++ en el editor; lo comprueba el compilador. Evita `delay()` para no bloquear el scan. El firmware exportado sustituye StandardFirmata: vuelve a cargar StandardFirmata para retomar el control en línea desde el navegador. Las entradas generadas respetan **E/S → Cableado**: `INPUT_PULLUP` para pulsadores a GND o `INPUT` cuando hay polarización externa. No se exporta la física de la planta: los sensores serán las entradas conectadas o las extensiones escritas por el usuario.

Nuevos módulos: `plant-engine.js` (procesos), `plant-editor.js` (escena), `scenes.js` (conjuntos), `ladder-studio.js` (cables), `diagnostics.js` (validación), `workbench.js` (paneles) y `arduino-export.js` (firmware). El archivo 3.1 añade parámetros de planta, `connections` y `arduino`, conservando importación 2.0/3.0.

## Arte y comprobación de la remodelación

El [registro de arte 2D](docs/ARTWORK_3_2.md) contiene los recursos generados y sus prompts. El [informe de validación 4.0](docs/VALIDATION_4_0.md) detalla las pruebas de esta revisión. La versión de aplicación 4.0 utiliza el esquema de archivo 4.0; importa versiones 2.0/3.0/3.1 automáticamente. Los archivos 4.0 necesitan la aplicación y el agente actualizados. Reinicia el agente después de actualizar sus archivos.


## Procesos e interacciones 4.0

| Equipo | Referencias y comportamiento |
| --- | --- |
| Tanque abierto | Capacidad, volumen inicial, umbrales bajo/alto, detector de derrame y orden de desagüe. Activa **Tanque abierto** para permitir desbordamiento. El balance cuenta volumen retenido, evacuado y derramado. |
| Bomba y tuberías | Entrada desde tanque o suministro externo; salida a tubería, válvula o tanque. La bomba mueve el líquido, la válvula cerrada lo bloquea. Los enlaces se dibujan automáticamente. |
| Banda | Velocidad con signo y destino de entrega. Sin destino y sin recirculación, las cajas caen por el extremo. |
| Desviador | Destino A con salida desactivada; destino B con salida activada. Un destino bloqueado retiene la pieza en la banda. |
| Caja / detector de color | Color de clasificación editable y detector con entrada propia. Se exige coincidencia del color seleccionado; no se simula un espectro óptico. |
| Elevador de pallets | Órdenes subir/bajar, finales inicial/extendido, sensor de pieza y destino de entrega. Recibe una caja al cruzar su plataforma por caída. |
| Rack | Número de celdas, sensores ocupado/lleno. Conserva las piezas recibidas hasta Reiniciar; no tiene extracción automática en esta versión. |
| Brazo | Dos sentidos de giro, duración, ángulo y orden independiente de pinza. Recoge una pieza cercana a la pinza; soltarla permite que caiga sobre otro equipo. |
| Cilindro | Extiende/retrae y empuja las cajas próximas a la punta del vástago. |
| Torreta / semáforo | Luces roja, ámbar y verde independientes. La torreta añade una orden de sirena. |
| Sirena | Sonido sintetizado real mediante Web Audio, frecuencia y volumen. Se habilita con Simular; **Sonido / Silenciado** controla las alarmas. Parada y pestaña oculta silencian el audio. |

El plano admite 1024 instrucciones y 4096 conexiones. Los objetos pueden colocarse hasta 20 000 px por eje; **Área +** tiene ese límite, además del crecimiento necesario para incluir los objetos. La planta conserva un único límite de 500 objetos compartido por importador y editor. El orden lógico de evaluación se conserva al mover símbolos: la posición visual no cambia el orden de escritura de bobinas ni temporizadores.

Son modelos didácticos 2D: no calculan colisiones entre cajas, fuerza, presión ni cinemática industrial completa. Las transferencias a destinos configurados son lógicas y se representan con interpolación visual; la caída es vertical y la recepción geométrica automática requiere superficies horizontales. Reiniciar restaura las piezas y volúmenes iniciales. Cada componente muestra una descripción breve en la biblioteca y en propiedades.

Pruebas, capturas y límites de esta revisión: [VALIDATION_4_0.md](docs/VALIDATION_4_0.md).


## Versión 4.1: conexión comprobada y uso sin Internet

- **USB → Conectar y verificar** elige USB directo por defecto en navegadores compatibles del sitio público, o el agente en localhost. Un solo puerto USB del agente queda preseleccionado. La app prueba 57600 y 115200 únicamente en el puerto elegido cuando hay falta de respuesta de firmware; no cambia de dispositivo ni reintenta permisos denegados.
- Tres pasos visibles: puerto, respuesta Firmata, lectura del modo de cada pin. El verde requiere respuesta real. Cada tres segundos se consultan los pines; la primera falta de respuesta detiene la ejecución y vuelve a comprobar el mismo puerto. Una segunda falta consecutiva desconecta. No se reanuda el movimiento automáticamente.
- **[Firmware puente LadderLab](public/firmware/LadderLabBridge.ino)**: descargar, abrir con Arduino IDE, seleccionar placa/puerto y subir. Implementa E/S BOOL, incluidos los pines analógicos Arduino usados como GPIO, capacidades, lectura de estado de pin y apagado de salidas tras dos segundos sin órdenes. Alternativa a StandardFirmata. Compilado aquí para Uno, Nano, Mega y Leonardo; ESP32 WROOM y Pico tienen ramas específicas, pendientes de compilación y montaje físico.
- Nuevos perfiles **Leonardo, ESP32 DevKit WROOM-32 y Raspberry Pi Pico RP2040**. ESP32 excluye flash, arranque y serie; 34/35/36/39 solo entrada. Pico usa numeración GP (incluye GP0), no posiciones del conector. Son 3.3 V. Raspberry Pi con Linux puede alojar el agente USB; su GPIO integrado no es un puerto Firmata y no se implementa control directo de ese GPIO.
- Conectar habilita **Planta + entradas físicas**: los mandos en pantalla y Ladder escriben la misma entrada lógica; el programa decide las salidas físicas. Una pulsación virtual no convierte un pin físico de entrada en salida. En Opciones se puede elegir leer entradas de la placa antes de simular. **Planta + entradas físicas** combina ambas fuentes: mandos NA y sensores usan OR; paros NC, emergencia y protección requieren que ambos lados estén cerrados (AND). Requiere entradas físicas cableadas y polarizadas; un paro físico abierto no se anula desde la pantalla.
- El programa exportado `.ino` anuncia `LADDERLAB_PROGRAM:<firma>` a 57600 cada segundo. Después de cargarlo con Arduino IDE, **Conectar y verificar** comprueba esa firma contra el proyecto actual. Una firma coincidente confirma que ese firmware está ejecutándose; descargar un archivo nunca se presenta como carga confirmada. El firmware autónomo sustituye a Firmata y no admite simultáneamente los mandos de control en vivo. Su señal de identificación reserva `Serial`; las bibliotecas no deben reutilizarlo o bloquear `loop()`.
- Reinicia el agente local después de actualizar estos archivos para que use la nueva verificación de pines.

### Webapp instalable

Tras abrir con Internet, espera **Disponible sin Internet**. El Service Worker guarda aplicación, gráficos y firmware puente. Entonces puedes cerrar, reabrir, editar y simular sin servidor ni Internet. **Instalar** aparece cuando el navegador permite instalar una PWA; también se puede usar su menú de instalación. Los permisos USB, firmware y agente local siguen siendo necesarios para hardware. El navegador puede eliminar almacenamiento local: conserva archivos `.ladder` de tus proyectos.

Las actualizaciones quedan pendientes en **Actualizar app**, sin interrumpir una simulación. Para aplicarlas hay que detener y desconectar. No se guardan respuestas del agente ni órdenes USB en la caché.

### Rieles, capas e imágenes

- Arrastra las pestañas **L/N** de los rieles, o muévelas con flechas. Los símbolos mantienen su posición y los cables siguen a los rieles; no se impone que los símbolos estén entre ellos. **Rieles** permite introducir ambas coordenadas. Conecta en cualquier altura de la línea, sin puntos prefijados.
- Los símbolos Ladder no se superponen al moverlos. Un movimiento inválido restaura la posición; al añadir, se busca espacio libre. Los cables son conexiones explícitas: cruzarlos visualmente no crea una unión.
- En planta, sensores y cajas pueden compartir el área de las bandas; imágenes y rótulos son capas sin colisión. **Alt+clic** recorre objetos superpuestos; la lista de capas permite seleccionarlos también. Al mover cajas, se destacan las bandas compatibles y se asocian al soltarlas sobre una.
- **Fondo** en Ladder importa una imagen decorativa con contraste reducido. Planta conserva su propio fondo. **Imagen → doble clic** permite elegir con radios entre decoración e imagen interactiva. Esta última puede iluminarse, girar o ambas cosas, siguiendo `%I`, `%Q`, `%M` o un temporizador. No tiene física de transporte. Su señal, efectos, dimensiones y datos de imagen se guardan en el proyecto.

Fuentes técnicas: [Firmata y PIN_STATE_QUERY](https://github.com/firmata/protocol/blob/master/protocol.md), [GPIO ESP32](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html), [Raspberry Pi Pico](https://www.raspberrypi.com/documentation/microcontrollers/pico-series.html), [Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).

## Versión 4.2: pulsadores, conexión persistente y juegos

### Prueba rápida del pulsador D2 ↔ GND

1. Actualiza la app con **Actualizar app**. Si usas el agente, actualiza sus archivos y reinicia `npm start`.
2. En Arduino IDE carga el [puente 4.2](public/firmware/LadderLabBridge.ino), o StandardFirmata con soporte INPUT_PULLUP. Cierra el monitor serie.
3. **Planta → Opciones → Escenario → Recreativo · contador de pulsos → Abrir escenario**. Archiva el proyecto anterior en copias recientes; para una copia independiente utiliza Guardar.
4. Conecta el pulsador entre D2 y GND. El ejemplo asigna `%I0.0` a D2 con **A GND · activo LOW · pull-up interno** y `%Q0.0` a D13.
5. **USB → Conectar y verificar → Simular ahora**. Pulsar físicamente o en pantalla enciende D13; soltar lo apaga. Cada pulsación nueva suma una cuenta. El botón Reiniciar pone C0 en cero.
6. **USB → Entradas y salidas**: sin pulsar debe aparecer `HIGH · 1` en lectura USB y `0` en Ladder; al pulsar, `LOW · 0` y `1`. Si cambia el pin pero no la salida de un proyecto propio, revisa los contactos y enclavamientos de su lógica.

NA/NC en Ladder es una operación lógica; no identifica si el pulsador físico está entre pin/GND o pin/alimentación. **E/S → Cableado de entrada** ofrece pull-up activo LOW, pull-up activo HIGH, y resistencia externa activa HIGH/LOW. El valor por defecto es pull-up activo LOW. Los archivos antiguos sin ese campo adoptan ese valor; revisa el mapeo si tu montaje usa polarización externa. GPIO 34–39 del ESP32 no tienen pull-up interno: se exige resistencia externa. Uno/Nano/Mega/Leonardo no ofrecen pull-down interno. Un contacto físico NC a GND con pull-up activo LOW vale 1 cerrado y 0 abierto; un contacto Ladder NA conduce mientras permanece cerrado.

El estado **USB conectado** está separado de **programa ejecutándose/detenido**. Detener apaga salidas y reinicia memoria, temporizadores y contadores, conservando puerto y modos de los pines. Las entradas siguen visibles en edición. El monitor no interrumpe una reconfiguración de pines. Una respuesta tardía detiene, conserva el puerto y vuelve a comprobar; si se recupera, el usuario decide cuándo simular. Dos verificaciones fallidas consecutivas cierran la sesión y muestran **USB desconectado**. Un desenchufe notificado por el transporte detiene inmediatamente. La reconexión tras cierre requiere **Conectar y verificar**, sin cambiar automáticamente a otro dispositivo.

### Contadores

- **CTU / C0–C63** incrementa en cada flanco 0→1; su contacto C se activa al alcanzar el objetivo.
- **CTD / C0–C63** comienza en el objetivo, decrementa por flanco y activa C al llegar a cero.
- Objetivo de 1 a 65535. El reinicio por una referencia configurable tiene prioridad y restaura cero (CTU) u objetivo (CTD). Mantener la entrada no cuenta varias veces; soltar reinicio mientras sigue pulsada tampoco cuenta un flanco nuevo.
- La biblioteca, propiedades, lectura actual, archivos y exportación Arduino incluyen contadores. `counters[0].value` y `counters[0].q` son sus valores en el firmware generado. Una dirección C admite un solo bloque contador escritor.

### Biblioteca Recreativo

| Componente | Referencias |
| --- | --- |
| Tecla luminosa | Entrada `%I` al pulsar y luz independiente `%Q`/`%M`. |
| Casilla de gato X/O | Entrada `%I` al pulsar; dos órdenes `%Q`/`%M` muestran X y O. Ambas simultáneas muestran `!` para identificar una lógica incompatible. |
| Marcador | Muestra el número actual de C0–C63. |

Tres escenarios editables: contador de pulsaciones, secuencia fija rojo/verde/azul/amarillo inspirada en Simon, y gato de dos jugadores con turnos, victoria y reinicio. Toda su lógica está en el Ladder. El ejemplo de colores no genera secuencias aleatorias; permite estudiar y modificar secuencias. Los juegos no asignan pines físicos automáticamente, salvo la prueba D2/D13: asigna sus entradas/salidas en **E/S** según los botones y pilotos que tengas.

Validación de esta entrega: [VALIDATION_4_2.md](docs/VALIDATION_4_2.md).

## CodeGO Industrial en Zolvek (4.2.1)

La aplicación se presenta como **CodeGO Industrial** en `https://zolvek.com.mx/productos/codego-industrial/`; el editor vive en `/productos/codego-industrial/app/`. La versión de `study-do` se conserva.

Para actualizar la copia de Zolvek desde este repositorio:

```sh
node scripts/export-zolvek.cjs
# En ../zolvek-mx:
npm run build
npx firebase deploy --project zolvek-mx --only hosting:zolvek-mx --non-interactive
```

El exportador adapta marca, ruta base, manifiesto y Service Worker. La caché `codego-industrial-*` y su scope sólo abarcan el editor; no interceptan la web comercial ni otros productos. Los archivos `.ladder` son compatibles entre ambos dominios, pero las copias locales pertenecen a cada origen: guarda y abre un archivo para trasladar proyectos. El agente admite el origen exacto `https://zolvek.com.mx`; hay que reiniciarlo después de actualizarlo.

**Cambio de mapeo sin desconexión:** Aplicar asignaciones detiene salidas, reconfigura el mismo puerto y verifica el modo de cada pin. El monitor de conexión espera a que finalice esa operación. Si el firmware rechaza el nuevo mapeo, se intenta restaurar el anterior y se muestra la causa; no se abre otro puerto ni se reanuda automáticamente. Un mapeo inválido se rechaza antes de tocar el hardware. Para continuar, pulsa Simular.

## 4.3 — Taller recreativo independiente

Abre **Recreativo** en la barra superior. La galería contiene siete escenarios preparados: **Gato, Simon, Golpea el objetivo, Duelo de reflejos, Carrera orbital, Memoria de parejas y Caja fuerte**. Se archiva el proyecto actual en **Abrir → Recientes** al preparar otro escenario; guarda un `.ladder` para conservarlo fuera del navegador.

Los escenarios nuevos **no incluyen código Ladder ni código Arduino**. Tienen elementos colocados y señales virtuales con nombres iniciales editables. Sus pines empiezan sin asignar. El botón Simular necesita primero un circuito válido; la galería es una vista del escenario, no un juego ya programado.

- **Guía del juego** explica qué hace cada elemento y cómo construir las reglas con NA, NC, TON, TOF y bobinas normales. La biblioteca recreativa muestra esas cinco instrucciones. Las marcas `%M` y contactos de realimentación permiten recordar estados sin bobinas SET/RESET ni contadores.
- **Nombres y señales** cambia los nombres usados por Ladder; doble clic en el componente permite elegir las referencias de entradas y salidas. **E/S** asigna pines físicos opcionalmente.
- **Personalizar** guarda tema, volumen, efectos y etiquetas. Cada tecla admite figura, color, tipo de presentación (pulsador, Simon, objetivo o carta), nota, timbre y efecto. El audio necesita interacción del usuario y respeta el botón Sonido. La reducción de movimiento del sistema tiene prioridad.
- En móvil se abre el tablero al 60% para conservar mandos grandes. Desliza para recorrerlo; **Ajustar** muestra el escenario completo. Guía del juego contiene también las pestañas de señales y apariencia.
- En **Simular**, los controles virtuales y físicos usan la misma ruta de entradas y salidas del resto de la aplicación. No se pueden modificar nombres, referencias ni estética durante la ejecución.

| Elemento | Entrada al Ladder | Salida del Ladder | Comportamiento visual / físico |
| --- | --- | --- | --- |
| Tecla / objetivo / carta | Pulsación momentánea `%I` | Luz / aparición / revelado `%Q` o `%M` | El objetivo informa pulsación incluso oculto; el programa decide si cuenta. La carta no compara parejas. |
| Casilla de gato | Pulsación `%I` | Mostrar X y mostrar O, independientes | No alterna turnos, bloquea casillas ni declara ganador. Si X y O se activan juntos muestra `!`. |
| Panel de resultado | — | Activación `%Q` o `%M` | Muestra el resultado que ordene el programa, con nota y efecto opcionales. |
| Nave y pista | Origen y llegada `%I` | Avanzar y reiniciar posición | Avanza mientras recibe la orden; se detiene al desactivarla. Reiniciar tiene prioridad. Recorrido configurable de 0.5 a 30 s. |
| Caja fuerte | Cerrado y abierto `%I` | Abrir | Se abre con la salida activa y se cierra al desactivarla. La combinación la evalúa el Ladder. |

Simon está preparado para secuencias **fijas programadas por el usuario**. No contiene aleatoriedad ni una lógica oculta que alargue la secuencia. Los demás escenarios tampoco calculan turnos, aciertos, puntuación o victorias automáticamente. Los efectos representan señales; las reglas pertenecen al programa.

Código: `public/arcade-model.js` (escenarios, metadatos y arte vectorial), `public/arcade-ui.js` (galería, configuración y feedback), `public/arcade.css` (presentación). Los actuadores se simulan en `plant-engine.js`; las señales siguen usando `LadderEngine` y Firmata. El service worker incluye todos los recursos nuevos para uso sin Internet después de descargar la versión.

Validación: `npm run check`, `npm test` y `scripts/browser/verify-arcade.cjs` con Playwright. Las pruebas incluyen proyectos vacíos, persistencia, temporizadores, sensores, pulsaciones por teclado en planta/Ladder, bloqueo de edición, audio iniciado y adaptación móvil. La integración D2→Ladder→D13 usa Firmata simulado; no se afirma una prueba con placa física.

## 4.3.6 — Temporizadores en serie y cuaderno de prácticas

El terminal derecho de TON/TOF/TP transmite Q y puede conectarse directamente a la entrada de otra instrucción. Las bobinas siguen siendo finales; no se permiten ciclos. TON muestra tiempo transcurrido; TOF/TP muestran restante. La exportación Arduino conserva esa lógica.

En E/S, la dirección de variable es estable y su nombre compartido se propaga a Ladder y a sus referencias en planta. La capacidad física se limita a los pines utilizables del perfil, uno por variable; las marcas y variables virtuales no ocupan pines. Renombrar no reconfigura pines; reasignarlos se verifica en el mismo puerto.

**Prácticas** abre doce actividades graduadas y archivos de inicio sin código. El cuaderno PDF de 28 páginas se imprime en Carta, blanco y negro, al 100%. Los dos últimos ejercicios son recreativos. Regeneración: `node scripts/course/build.cjs` y Python con ReportLab ejecutando `scripts/course/build_pdf.py`. Las referencias privadas de comprobación no se publican. Validación y límites: [VALIDATION_4_3_6.md](docs/VALIDATION_4_3_6.md).

## 4.4.1 — Interfaz y feedback

El selector **Conectar una señal** muestra únicamente tipos compatibles, permite buscar y crear nombres sin duplicados y conserva filas legibles en móvil. Las propiedades comparten una ventana con cuerpo desplazable. **Configurar placa y pin** abre E/S para aplicar cambios mediante la verificación de hardware existente. El panel **Audio** permite separar interfaz y planta/juegos, ajustar volumen y conservar el silencio entre sesiones. Los tonos se generan localmente tras una interacción.

La portada y las páginas comerciales Zolvek usan `atelier.css`, con esquema interactivo en `js/atelier.js`. La app mantiene los espacios compactos de edición. Ver pruebas y límites en [VALIDATION_4_4.md](docs/VALIDATION_4_4.md).

## 4.5.0 — Identidad Cobalt

Ventanas, selector y marco del editor usan grafito y cobalto, coherentes con Zolvek. La lógica y los colores operativos de las señales conservan su función. Se reforzó el contraste de textos secundarios; tokens y revisión comercial en `../zolvek-mx/design-system/COLOR_AND_MOTION.md` y `../zolvek-mx/docs/COLOR_REVIEW_450.md`.

## 4.5.1 — Edición Ladder robusta

El editor admite 64 temporizadores (`T1.0`–`T8.7`; los archivos antiguos `T0`–`T63` se migran automáticamente). Copiar y pegar recuerda si el último lienzo usado fue Ladder o Planta para no cruzar objetos entre ambos. Al borrar se limpian selección, cableado y gestos pendientes; la selección siguiente no requiere recargar. En simulación, cada instrucción muestra `ON`/`OFF` y el camino energizado utiliza verde de alto contraste.

## 4.5.2 — Modelo formal de variables y actualización obligatoria

Las direcciones se validan desde una única definición compartida. Contactos y bobinas pueden repetir una misma `%Q` o `%M` y conservan un único nombre de símbolo; los contactos de un timer pueden repetirse libremente. Sólo se rechaza declarar más de un bloque TON/TOF/TP escritor para la misma instancia, con un mensaje que indica cómo reutilizar su contacto. La aplicación busca versiones nuevas al abrir, recuperar foco, volver a estar en línea y cada minuto; guarda el proyecto, detiene de forma segura y recarga automáticamente al activarse una versión nueva.

## 4.5.3 — Conformidad temporal y estados IN/Q

TON, TOF y TP usan una máquina de estados explícita y comparten la misma semántica en simulación y firmware Arduino. TON activa Q después de PT mientras IN permanece activa; TOF activa Q con IN y la apaga PT después del flanco descendente; TP produce un pulso de duración PT y exige un nuevo flanco para repetirse. Cada bloque muestra por separado `IN` y `Q`, además del tiempo transcurrido o restante. Las pruebas incluyen reposo, expiración, cancelación, rearme, entradas mantenidas, tiempos de 0 a 3600000 ms y comparación del firmware compilado con el motor del navegador.

## 4.5.4 — Diagnóstico y recuperación Arduino

El panel USB diagnostica automáticamente el perfil, el mapeo, el agente, los puertos concedidos, la respuesta Firmata y los modos reales de pin. Si la respuesta se pierde, primero detiene el Ladder y las salidas; después intenta volver a localizar la misma placa por ruta, número de serie o VID/PID, prueba 57600 y 115200 baudios y vuelve a configurar y verificar los pines. Una recuperación nunca reanuda el programa automáticamente: el usuario confirma la puesta en marcha con **Simular**.

El firmware autónomo ya no reserva las 64 estructuras de timer en todas las placas. Conserva las 64 direcciones lógicas `T1.0`–`T8.7`, pero genera una tabla compacta sólo con las instancias usadas. Esto reduce considerablemente la RAM estática en Uno y Nano. El panel Arduino muestra una estimación base antes de descargar; la cifra final de Arduino IDE sigue siendo la autoridad porque las bibliotecas personalizadas también consumen memoria.

La aplicación puede reparar configuración de comunicación y pines, pero no puede instalar controladores del sistema ni sobrescribir firmware sin la autorización física exigida por el navegador y el bootloader. Cuando alguno de esos pasos es imprescindible, el diagnóstico muestra exactamente cuál es y conserva las salidas detenidas.

## 4.5.5 — Preparación Arduino sin IDE y supervisión permanente

El Agente local incorpora un preparador de firmware de un clic. Descarga Arduino CLI 1.5.1 desde la publicación oficial, verifica el archivo con el checksum SHA-256 oficial y lo conserva en una caché privada, sin modificar la instalación global del equipo. Instala sólo el núcleo requerido por el perfil, compila `LadderLabBridge.ino`, carga con verificación y vuelve a localizar el puerto tras el reinicio. Admite Uno, Nano clásico (incluido bootloader antiguo), Mega 2560, Leonardo, ESP32 Dev Module y Raspberry Pi Pico mediante sus FQBN oficiales.

La interfaz informa herramienta, núcleo, compilación, carga y reconexión con progreso y una ruta de recuperación concreta. La carga nunca se inicia en segundo plano: el botón advierte que reemplaza el sketch actual. Después, la verificación Firmata y el monitor independiente del agente mantienen feedback continuo y detienen de forma segura ante una respuesta perdida.

## 5.0.0 — Semántica Ladder, diagnóstico integral y ayudas animadas

TON, TOF y TP se verifican durante ciclos repetidos, cancelación, entrada sostenida y rearme, tanto en el motor del navegador como en el firmware generado. CTU y CTD disponen ahora de 64 instancias `C0`–`C63`, cuentan exclusivamente flancos 0→1 y reservan en Arduino sólo las estructuras realmente utilizadas. Un bloque temporizador o contador se declara una vez; sus contactos pueden repetirse en cualquier circuito. SET y RESET de una misma `%Q` o `%M` son un par válido, mientras que escritores redundantes muestran una advertencia de prioridad.

Los nombres pertenecen a la referencia, no a la figura: todos los contactos y bobinas que usan la misma dirección muestran el mismo nombre. Se rechazan nombres duplicados entre direcciones distintas y alias de timer ambiguos, indicando las referencias implicadas. El diagnóstico separa errores del programa de fallos del navegador, recursos, almacenamiento, actualización, agente y hardware, y muestra una solución breve cuando existe.

Al pasar el cursor o enfocar un componente de la biblioteca aparece su semántica y una demostración temporal animada; `prefers-reduced-motion` la inmoviliza. El pie identifica visiblemente **Versión 5.0**. El proyecto resuelto personal del cruce de cuatro semáforos vive en `private/cruce-cuatro-semaforos.ladder`; `private/` está excluido de Git, Hosting, service worker y Zolvek.

## 5.0.1 — Flujo real, SET explícito y guías en la biblioteca

Una bobina normal sigue la condición del circuito; SET conserva el bit aunque desaparezca el flujo y RESET lo borra. El monitor distingue ahora flujo activo en verde de una salida memorizada por SET en ámbar, y el cable posterior a SET ya no aparenta que el temporizador continúa energizado. Un SET sin RESET produce un aviso con dos soluciones válidas: cambiarlo por bobina normal o añadir el RESET correspondiente.

Los archivos intermedios que contengan `T0.0`–`T0.7` se migran a `T1.0`–`T1.7`. Las ayudas se retiraron de las instrucciones colocadas y viven en la barra de componentes, con diagramas animados IN/Q/ET o CU/CD/Q/CV para NA, NC, bobinas, TON, TOF, TP, CTU y CTD.

## 5.0.2 — Ayuda bajo demanda y cruce sin biestables

La guía de la biblioteca permanece cerrada por defecto y ya no reacciona al hover ni al foco del componente. Sólo se abre mediante el botón `i`, aparece como una tarjeta flotante compacta que no reduce la biblioteca y se cierra con su botón, Escape, al elegir un componente o al cambiar de vista. Conserva teclado, tacto y reducción de movimiento.

El proyecto privado del cruce de cuatro semáforos se reconstruyó sin SET ni RESET. Utiliza exclusivamente contactos NA/NC, bobinas normales, cuatro TON y dos TOF: los TON delimitan verdes y periodos de todo rojo, los TOF mantienen cada ámbar durante un segundo y el último TON reinicia naturalmente la secuencia. Un selector mantenido habilita el ciclo; al desactivarlo, ambas avenidas quedan en rojo.

## 5.2.0 — Hipódromo Ladder de cuatro carriles

**Recreativo → Hipódromo Ladder** abre un proyecto completo de cuatro caballos y 16 circuitos editables. Cada pista trabaja en modo de avance por flanco: una transición 0→1 de su bobina avanza exactamente una división, por lo que la salida debe soltarse antes de aceptar otro avance. La plantilla actual usa 150 avances: la posición mostrada comienza en 1 y el sensor de meta se activa al llegar a 151. Cada pista admite de 1 a 1000 avances.

El arbitraje no usa CTU ni CTD. Contactos NA/NC y bobinas normales realizan avance, confirmación de tecla, auto-retención del primer ganador, exclusión mutua y reinicio. Los cuatro competidores se detienen al declararse una victoria; **Reiniciar carrera** borra el resultado, devuelve las pistas a la posición 1 y exige soltar cualquier tecla mantenida antes de volver a avanzar.

Cada caballo y tecla admite nombre, color, figura, timbre, volumen, imagen y sonido propios. La imagen y el audio se codifican dentro del proyecto junto con el tablero, referencias y programa Ladder: **Guardar** produce un solo `.ladder` portable y **Abrir** lo restaura sin archivos auxiliares. El modo por pasos y su número de avances también pueden configurarse desde las propiedades de la pista.

## 5.3.0 — Plantas recreativas abiertas y carrera personalizable

Todos los juegos de **Recreativo** abren ahora exclusivamente una planta preparada y un Ladder vacío. No se entrega lógica oculta ni una solución preprogramada: el alumno construye las reglas del juego con los mismos contactos, bobinas, temporizadores y contadores del editor formal. La pestaña **Juego + planta** ofrece también el catálogo industrial completo, de modo que pilotos, pulsadores, sensores, zumbadores, motores y otros equipos pueden integrarse al escenario y asignarse a pines Arduino.

El hipódromo incluye en planta START, REINICIAR, tres pilotos de cuenta regresiva, piloto de carrera activa, sirena y cuatro pistas de 150 avances configurables. Cada caballo admite imagen propia y cada carril un fondo de pista independiente; los resultados, mandos, nombres, colores, tamaños, sonidos, posiciones y direcciones continúan editables. Los recursos se guardan embebidos en el mismo archivo `.ladder`.

La solución del hipódromo vive sólo en `private/carrera-cuatro-caballos.ladder`, fuera de Git, Hosting, el service worker y la exportación comercial. Usa contactos NA/NC, bobinas normales y TON, sin contadores ni bobinas SET/RESET, y su generador prueba automáticamente cuenta regresiva, flancos, ganador, interbloqueo, reinicio, segunda partida y exportación Arduino.

## 5.4.0 — Hipódromo personalizable y guía de señales

La carrera comienza con 150 avances por caballo y cada pista puede configurarse entre 1 y 1000. El personalizador aplica cada imagen o audio inmediatamente, muestra una confirmación por equipo y permite escuchar el archivo antes de simular. Caballos, fondos, mandos, resultados y sirena aceptan recursos propios; cada panel de ganador conserva además un tono independiente. El audio personalizado de la sirena sustituye al oscilador y se repite solamente mientras su salida permanece activa.

La guía del hipódromo documenta START, REINICIAR, cuenta regresiva, sirena, carrera activa y las seis referencias de cada carril. Explica de forma explícita que el pulsador entrega una entrada, que la bobina de avance es otra señal y que la pista cuenta exclusivamente flancos 0→1: mantener la salida no repite avances, soltarla rearma el siguiente pulso y no se necesita un temporizador oculto. Todos los recursos siguen embebidos en el mismo archivo `.ladder`.

## 5.4.1 — Geometría recreativa de imágenes

Las imágenes de competidores ya no heredan el tamaño general de las imágenes de planta. Tanto el caballo vectorial como una imagen cargada empiezan con su borde izquierdo exactamente sobre la línea de origen, recorren un punto medio proporcional y terminan con su borde delantero sobre el inicio de la meta. El mismo cálculo se conserva con el zoom del editor.

Los fondos personalizados cubren toda la pista; las imágenes de teclas permanecen recortadas y centradas dentro del mando; las imágenes de resultado se contienen completas en su panel. La verificación renderizada mide origen, mitad y meta para el competidor nativo y el personalizado, además de revisar los cuatro modos de imagen, el audio, los nueve escenarios y los anchos de escritorio y móvil.

## 5.5.1 — Pines analógicos Arduino disponibles

E/S y el selector de variables incluyen ahora A0, A1 y todos los pines
analógicos que la placa puede exponer como GPIO. Uno ofrece A0–A5, Nano
clásico A0–A7 (A6/A7 entrada analógica por umbral), Mega A0–A15 y Leonardo A0–A11. La tabla
usa las etiquetas de la placa, mientras Firmata conserva los números internos
14 en adelante; cambiar una asignación o reutilizar un pin no exige
cargar firmware nuevo cuando el instalado ya admite ese pin y modo. El agente consulta las capacidades reales y devuelve
un error específico si una placa o clon no admite el modo solicitado.

La actualización se activa con `skipWaiting`, elimina la caché anterior y
recarga las pestañas controladas cuando aparece una versión nueva. La barra de
estado muestra el aviso **Actualización aplicada · 5.5.1** y el botón
**Novedades** resume este cambio para los usuarios.

## 5.5.2 — USB estable, escaneo e identificación de firmware

La vigilancia periódica consulta modos de pin sin reconfigurar una conexión sana.
Antes la vía USB directa invocaba `repair()` cada tres segundos, apagando salidas
incluso con comunicación correcta. Ante un fallo real ahora se detiene el Ladder
antes de reparar y la reanudación exige Simular. La imagen de salidas se envía una
vez por puerto Firmata, no una vez por bobina. Esto elimina estados intermedios
producidos por el cliente; no implica simultaneidad eléctrica entre puertos USB.

Los circuitos conectados del plano se ordenan por su posición de arriba abajo;
dentro de cada circuito se respetan las dependencias de los cables. Simulador,
diagnóstico y exportador comparten este orden. Crear/reinsertar una instrucción
ya no cambia la secuencia ocultamente. Un contacto de timer situado antes de su
bloque sigue leyendo el ciclo anterior (válido para realimentaciones) y muestra
una advertencia, no una prohibición. Los proyectos anteriores deben comprobarse
en simulación antes de conectar cargas si dependían del orden de creación.

Todos los timers de un scan reciben el mismo reloj monotónico. Su resolución es
la del ciclo real, no una precisión garantizada de 20 ms. La interfaz separa el
intervalo real del tiempo de cálculo y avisa de retrasos sostenidos del navegador.
La prueba de 64 timers paralelos y ocho señales secuenciales comprueba límites de
tiempo, reinicio, exclusión de luces y equivalencia con C++ compilado. Los bancos
I/Q/M altos también se borran al detener. No se certifica como PLC de seguridad.

Los errores de capacidades incluyen referencia, etiqueta A y número Firmata;
no se fuerzan modos no anunciados. REPORT_FIRMWARE identifica el puente actual
sin confundirlo con la versión 2.5 del protocolo. Nano A6/A7 son ADC por umbral,
sin pinMode digital; reportes digitales no pisan sus valores. Los alias A6–A11
del Leonardo no se pueden asignar junto con su correspondiente D4/D6/D8/D9/D10/D12.
Leonardo permite D0/D1 por utilizar USB nativo, y D14/D15/D16 del conector ICSP;
no ofrece los LED USB internos D17/D30 como conexiones de usuario.

`npm run package:agent` genera `public/downloads/CodeGO-USB-Agent.zip` con una
lista explícita de archivos públicos y lanzadores, sin proyectos privados,
credenciales ni node_modules. Descárgalo desde Preparación automática, extrae en
una carpeta nueva, cierra la terminal antigua y ejecuta el lanzador de tu sistema
(Node.js 20+). Abre localhost:3000, confirma perfil/puerto y prepara la placa.
La web y el agente comparan el SHA-256 del puente antes de grabar para impedir
reinstalar una copia antigua; la grabación reemplaza el sketch tras confirmación.
Hosting no puede actualizar archivos locales ni firmware sin esa intervención.

`npm run check:bridge` compila sin grabar para Uno, ambas variantes Nano, Mega y
Leonardo usando Arduino CLI/núcleo AVR ya instalados en la caché del preparador.
Las pruebas USB usan un transporte simulado: falta comprobar el conjunto real
placa, alimentación, resistencias/drivers y cargas de cada aula.

Referencias: [protocolo Firmata](https://github.com/firmata/protocol/blob/master/protocol.md),
[orden de redes LAD, Siemens](https://docs.tia.siemens.cloud/r/en-us/v21/creating-lad-programs/rungs-in-lad/basic-information-on-rungs-in-lad),
[pines Leonardo, Arduino AVR](https://github.com/arduino/ArduinoCore-avr/blob/master/variants/leonardo/pins_arduino.h).

## 5.5.3 — Regresiones de edición y pruebas combinatorias

Corregido el `TypeError` al arrastrar la manecilla: el indicador de rotación
no requiere un destino de acople. Los puertos de acoplamiento y sus líneas
comparten coordenadas rotadas; redimensionar utiliza los ejes locales, y las
cajas montadas conservan su posición relativa al modificar la cinta. El giro
de un grupo se deshace en una sola operación. Las prácticas vacías se distinguen
de instrucciones realmente desconectadas.

Las imágenes/fondos pasan por decodificación y control de tamaño; una importación
pendiente se cancela si cambia el proyecto o comienza la simulación. Los efectos
de imagen se conservan al reabrir. Una lista común de entradas internas gobierna
la validación, duplicación y bloqueo de forzado manual. Fallos de asignación al
editar revierten la operación completa, conservando deshacer/rehacer.

Pruebas adicionales: `tests/combinations553.test.cjs` (1.369 pares de tipos,
cuatro rotaciones y cuatro estados, más geometría de ocho ángulos y acoples) y
`scripts/browser/verify553.cjs` con Playwright CLI (37 tipos, 12 prácticas,
arrastre de giro/resize, teclado, copiado/borrado, capas, imágenes y fondos).
Las matrices de estabilidad no prueban toda la física de cada combinación ni
sustituyen ensayos con placas/cargas reales. El firmware puente permanece en
5.5.2: estas correcciones del editor no requieren volver a grabar Arduino.

## 5.5.5 — Demostraciones de planta con componentes originales

Las doce guías incorporan una reproducción de la planta original, con pausa,
reinicio, recorrido temporal, ampliación y valores de E/S. Las grabaciones se
generan durante la construcción con los motores reales de Ladder y Planta
(`scripts/course/record.cjs`); no se publica el programa de referencia. El
reproductor `public/practice-plant.js` reutiliza gráficos y estilos de la app
en un Shadow DOM aislado, sin tocar el proyecto del alumno ni Arduino.

Reconstrucción de materiales: `node scripts/course/build.cjs`, seguido de
`python scripts/course/build_pdf.py` en un entorno con ReportLab. Este último
actualiza PDF y ZIP. Las demostraciones JSON se incluyen en la caché offline.
Pruebas: `tests/practice-plant555.test.cjs` y el recorrido de navegador
`scripts/browser/verify-practice-plant555.cjs` mediante Playwright CLI.

## Sitio comercial Zolvek y blog

El sitio comercial tiene su fuente en `../zolvek-mx`. Para presentar productos o crear entradas lee `../zolvek-mx/AGENTS.md`, `CLI_README.md` y `BLOG_CLI.md`. El blog se genera desde Markdown y JSON en `content/blog/`; no se edita su HTML generado. CognaGO se presenta en `/productos/cognago/`, con su aplicación independiente en cognago.web.app. Los cambios comerciales se validan y publican desde ese repositorio con `npm run deploy` (sólo Hosting zolvek-mx). Esta operación no sustituye el despliegue study-do de los cambios propios del simulador.
