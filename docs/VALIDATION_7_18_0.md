# CodeGO Industrial 7.18.0 — Topo Loco, un juego aparte (validación)

Petición del propietario (21-nov-2026): que el de los topos sea de **ocho topos, sin combinados, con un solo topo al azar cada vez**; que sea **un juego aparte** de los otros, **bien programable en Ladder**, que **se vea muy bien**, se juegue **con el teclado** y esté **bien hecho para Arduino**; y volver a recibir **sólo él** los archivos completos de los juegos ya programados. Ladder, señales, pines, firmware y contrato `palm-sorter-v4` de Palm Beat no cambian.

## Qué se entrega

| Pieza | Archivo |
| --- | --- |
| Reglas, contrato `topo-whack-v1`, mapa Arduino, planta y comprobador (puro, determinista con semilla) | `public/topo-model.js` |
| Registro de juegos que corren sobre el Ladder real (Palm Beat y Topo Loco) | `public/recreation-games.js` |
| Escena Canvas 2D: feria de día y de noche, mazo, topo con casco numerado, polvo, estrellas, confeti | `public/topo-stage.js` |
| Música (polca en Sol mayor) y sonidos, sobre `PalmBeatMedia.Audio` con el kit y el banco `fair` | `public/topo-audio.js` |
| Cabina, contrato de anfitrión del bucle de scan y `Proxy` de `window.PalmBeatUI` | `public/topo-ui.js`, `public/topo.css` |
| Comprobación del Ladder fuera del hilo principal | `public/topo-checker.js` |
| Galería: tarjeta propia con la escena real; las tarjetas de «Topo Loco» con banda de Palm Beat se retiran (20 tarjetas) | `arcade-model.js`, `arcade-ui.js` |

## Pruebas Node: 673/673

`npm run check` y `npm test`: 673 pruebas (654 de 7.17.0 + 18 nuevas en `tests/topo-whack7180.test.cjs` + la prueba por juego de `arcade.test.cjs`, que ahora también recorre `topo`). Tres pruebas de 7.17.0 se adaptaron porque la edición `mole` de Palm Beat se retiró: `arcade.test.cjs` (mapa Uno de Topo Loco), `palm-beat-editions.test.cjs` (carga de `topo-model.js`) y `palm-beat-owner.test.cjs` / `palm-beat-drums7170.test.cjs` (16 archivos de Palm Beat + el de Topo Loco). Las 18 nuevas cubren: contrato (direcciones y nombres únicos, resultados de sólo lectura, qué señales no admiten GPIO); un solo topo a la vez (nunca dos, nunca la misma madriguera dos veces seguidas, reparto 8–17 % por madriguera en 300+ topos) y sin objetos combinados; determinismo por semilla; golpe con pulsación **y** martillo del Ladder; un fallo único por cada error (sin duplicar el de la pulsación); niveles, aceleración, GANAR/PERDER/infinito; puntos, multiplicador y pulsos de 150 ms por madriguera; pausa y reloj del Ladder monótono; parón de cuadros sin fallo injusto; teclas (tres distribuciones y personalizadas); comprobador con la solución y con controles negativos (sin detector, sin pulsador, pulsador cruzado, dependencia de un vecino, programa parcial, pin en una señal virtual, escribir un resultado); **mapa Arduino válido en los 12 perfiles de placa**, sin pines repetidos; planta de 37 elementos sin solapes; registro; música (toda nota de la melodía en la pentatónica, bajo en fundamental o quinta, acordes en tonos del acorde, reproducible, cadencias); geometría de la escena y de las poses del topo; y el archivo del propietario.

## Navegador (Chrome 154, escritorio y teléfono; almacenamiento desechable)

`scripts/browser/verify-topo.cjs` (12 secciones, archivo real del propietario cuando se indica `FINISHED_DIR`), todas con **0 fallos**:

- **Galería:** 20 tarjetas; la de Topo Loco pinta la escena real (vista previa viva); las de «Topo Loco» con banda ya no están; Palm Beat conserva sus 10; abre el proyecto vacío con 37 elementos de planta y el mapa Uno (17 pines).
- **Programar desde cero y ganar:** sin programa, la app se niega a empezar y muestra 8 «REVISAR»; con el Circuito guiado se construyen los ocho circuitos (el constructor avanza solo a la madriguera siguiente), «Comprobar» da 8 «APROBADO», y un bot por el teclado real gana el nivel 1 (12 topos, 0 fallos, GANAR activo, récord guardado).
- **Teclas:** las tres distribuciones (`1–8`, `Q W E R / A S D F`, `A S D F · J K L Ñ`) ganan con 12/12, y cada golpe dispara el sonido de pulsación, el de asomar y el del golpe.
- **Pantalla y clic:** los ocho botones y el clic directo sobre la madriguera ganan con 6/6.
- **Derrota:** sin pulsar, se agotan los 5 fallos, PERDER activo, pantalla de resultado y récord `gameover`; «Jugar otra vez» empieza limpio. **Pausa** (Esc y al perder el foco): el reloj y el Ladder se congelan.
- **Pantalla completa** (1920×1080), **movimiento reducido** y **teléfono** (390×844, objetivos táctiles de 50 px, sin desbordes): 8/8 con 0 fallos.
- **Coste de cuadro:** p50 16,6–16,7 ms y p95 17,2–18,5 ms en todas las sesiones (60 fps estables); un único cuadro largo al construir las capas de la escena durante la cuenta atrás.

Capturas de la escena y de cada pestaña de la cabina (escritorio y teléfono) revisadas a mano; sin desbordes horizontales ni errores de consola. La cabina también se probó acoplada junto al Ladder y la planta (tres paneles, Ladder + juego, planta + juego).

## Arduino (Web Serial + Firmata reales, electricidad simulada)

`scripts/browser/verify-topo-usb.cjs`: una Uno simulada responde al protocolo y guarda el nivel de cada pin. La app se conecta por su propia interfaz. Comprobado: D2–D9 quedan en `INPUT_PULLUP` y D10–D18 en `OUTPUT`; cada uno de los ocho botones, al bajar su pin, llega al Ladder como su `PULSADOR_n` (y sólo ése); un bot perfecto gana 8/8 sin fallos **bajando pines**; los LED siguen a su topo en 1739–1843 muestras (nunca dos a la vez, 4–7 LED distintos en el recorrido); el vibrador late **una vez por golpe** (8/8); una bobina del alumno (`ACIERTO → LED_TOPO_8`) toma el LED 8 y parpadea 8 veces mientras los otros siete siguen a sus topos; pausar apaga los nueve indicadores en menos de 350 ms; al terminar la partida y al detener el motor todas las salidas quedan en bajo. **No hay placa física**: cableado, resistencias, rebotes mecánicos y el driver del vibrador no se midieron.

## Juegos terminados (sólo del propietario)

`node scripts/palm-beat-owner.cjs --all` → `private/juegos-terminados-7.18.0/` (carpeta 700, archivos 600, ignorada por git, fuera de Hosting, del paquete USB y de la copia comercial): **17 archivos** — Palm Beat Clásico, Spider-Beat, Super Bloques, Fiesta Piñata, Santa Express, Dojo Impact, Squishy Beat y Drum Session × 1P/2P (16) más `TopoLoco-8Madrigueras.ladder` (24 elementos, mapa Uno guardado) — y un `LEEME.md`. Cada archivo pasa la comprobación exhaustiva y una sesión perfecta con el motor real (Topo Loco: 256 combinaciones × 8 topos y 120 s con las ocho madrigueras, 0 fallos). `scripts/browser/verify-finished-games.cjs` abre **los 17 archivos reales** en la aplicación local y los gana con un jugador perfecto por el teclado (**17/17, 0 fallos, GANAR activo**) y confirma el control negativo (sin programa, la app no empieza) en Palm Beat y en Topo Loco. Las carpetas 7.15.0 y 7.17.0 no se tocaron.

## Palm Beat no se rompió

- Galería (`verify-palm7170-gallery.cjs`): tarjetas de Drum Session, aislamiento de configuraciones guardadas entre versiones, interruptor de la canción de Clásico y Topo Loco abriendo su propia cabina con sus propios ajustes.
- Sesiones reales (`verify-palm7170.cjs`, modo normal): Clásico 1P y 2P, Spider-Beat, Drum Session 2P y la edición retirada `mole` 2P (que sigue abriéndose): 0 fallos, p50 16,6–16,7 ms, p95 17,8–18,1 ms (carga de la máquina 3–4,4).
- **Coste de la capa de Topo Loco en Palm Beat:** se comparó en entrelazado (4 rondas, con y sin `topo-ui.js`/`topo-stage.js`/`topo-audio.js` en pantalla completa bajo carga 4,5–5,5): p50 22,6 / 24,6 / 23,0 / 21,0 ms sin la capa frente a 20,9 / 24,4 / 24,1 ms con ella; sin diferencia atribuible. La ronda con la capa ya no recorre cada scan el `ensureConfig` de Topo Loco en otros proyectos (se corrigió en esta versión: antes llamaba al refresco del móvil en cada scan de un proyecto de Palm Beat).

## Audio (objetivo: no se pudo escuchar)

`scripts/browser/render-topo-audio.cjs` renderiza, con la clase real sobre un `OfflineAudioContext`, un partido de 70 s con polca, balanceo del mazo, asomar, nota de marimba por madriguera, escapes y pulsaciones erróneas:

| Escenario | Sonoridad | Pico verdadero | Recortes |
| --- | --- | --- | --- |
| Partido perfecto (53 topos) | −17,8 LUFS (LRA 2,6) | −1,7 dBFS | 0 |
| Con fallos (42/53 topos) | −17,9 LUFS | −1,5 dBFS | 0 |
| Banda sola (energía 3) | −22,3 LUFS | −6,7 dBFS | 0 |

La banda sola queda ≈ 4,5 LU por debajo de la mezcla con tus golpes: las notas del jugador mandan. Inclinación espectral suave (sub-grave −24,5, medios graves −26,3, medios −28,4, agudos −31,5, aire −38,2 dB). Se rebalanceó el arreglo tras la primera medida (tuba y bombo −15 %, melodía y calíope +25–30 %: la diferencia entre sub-grave y medios de la banda bajó de 16 a 13 dB). Falta la validación de oído del propietario.

## Hallazgos corregidos durante la verificación

- `interaction.js` cerraba **todos** los diálogos abiertos (salvo `#palm-beat` y `#hardware-dialog`) al iniciar la simulación: la cabina de Topo Loco se cerraba en silencio y `start()` salía por su guardia. Se excluyó `#topo` (y el atajo de teclas 1–9 del mismo archivo).
- `beforeScan` de Topo Loco llamaba a `ensureConfig` (y al refresco del móvil) en cada scan de cualquier proyecto que no fuera suyo: ahora sale primero.
- Un texto de ayuda sustituía el primer «1» (de «150 ms») por «n»; la guía de cableado solapaba sus cabeceras y no dibujaba el vibrador; los `code` quedaban blancos sobre blanco; el multiplicador del HUD se montaba sobre el contador de topos; el estado «Revisa tu Ladder…» no se limpiaba al aprobar; la reserva de gutter dejaba una franja en la partida.
- El presupuesto de píxeles del lienzo (≈ 5 Mpx) evita capas enormes en pantallas de alta densidad.

## Límites

Sin placa física, sin escucha humana del audio, y la web no es un PLC de tiempo real (ver docs/REFERENCES_TOPO_7180.md). La verificación de frames se hizo con una máquina que comparte carga con otros procesos (carga 3–5): los umbrales estrictos de 7.17.0 se aplican en calma y aquí se registran los números reales.

## Publicación

**21-11-2026**, sólo Hosting (sin reglas, funciones ni sitios hermanos): study-do (249 archivos) y zolvek-mx (641 archivos; copia comercial exportada con `scripts/export-zolvek.cjs`, 4/4 pruebas editoriales y distribución verificada: sin fuentes auxiliares, mapas ni credenciales). Liberaciones completadas. `npm run deploy` volvió a ejecutar `check` y las 673 pruebas antes de publicar.

Verificación pública (sólo lectura, almacenamiento desechable), idéntica en `https://study-do.web.app/` y `https://zolvek.com.mx/productos/codego-industrial/app/`:

- `scripts/verify-release590.cjs`: 239 archivos del precaché idénticos byte a byte a lo construido, versión 7.18.0, **nueve rutas privadas ausentes (404)**.
- `scripts/browser/verify-palm-release.cjs`: HTTP 200, versión 7.18.0, recarga y arranque del Worker sin conexión correctos, TOP 6 ordenado, **238 recursos en caché** (231 en 7.17.0 + los siete archivos nuevos) y sin errores de página.
- `verify-release-notes.cjs` (Novedades sin leer, persistencia, cambio de notas y móvil) y `verify-palm7170-gallery.cjs` (20 tarjetas; Topo Loco abre su propia cabina con sus propios ajustes): sin fallos.
- `verify-topo.cjs`: las **12 secciones** con sesiones reales por URL (programar con el Circuito guiado y ganar, tres distribuciones de teclas, pantalla, clic, derrota, pausa, pantalla completa, movimiento reducido y teléfono), 0 fallos, p50 ≈ 16,7 ms. `verify-topo-usb.cjs`: **3 sesiones** (automático, LED del alumno y pausa) con Web Serial y Firmata reales y electricidad simulada.
- Los archivos privados no se cargan en ningún sitio publicado: `verify-finished-games.cjs` sólo acepta `localhost`, y las sesiones públicas construyen el programa en memoria dentro de un navegador desechable, como en 7.17.0.

## Incidencia posterior (22-11-2026): la copia comercial fue sobrescrita y se restauró

El día después de publicar, otra sesión de Claude Code que trabaja en el rediseño de zolvek-mx publicó ese sitio varias veces (desde el 21-11 22:32; la última el 22-11 a las 04:46) desde una *copia limpia de lo confirmado en git* (su `firebase.deploy.json` ignora lo no confirmado). La copia comercial 7.18.0 estaba exportada pero **sin confirmar en git** de zolvek-mx, así que `zolvek.com.mx/productos/codego-industrial/app/` volvió a mostrar la 7.16.0 y devolvía 404 en `topo-ui.js`; study-do nunca se vio afectado. Con autorización del propietario se confirmó **sólo** `stitch/site/productos/codego-industrial/app` en el git de zolvek-mx (commit `9f7072c`, 38 archivos, sin push) y se publicó una copia limpia de HEAD con la misma configuración que estaba en vivo (8 redirecciones; sólo cambia la carpeta de la app; el resto del sitio quedó idéntico en 30 de 30 archivos muestreados). Verificado de nuevo en `https://zolvek.com.mx/productos/codego-industrial/app/`: 239 archivos del precaché idénticos a la compilación (también en study-do), versión 7.18.0, 238 recursos en caché, recarga y Worker sin conexión correctos, galería de 20 tarjetas y `verify-topo.cjs` (galería, programar y ganar, derrota y las tres vistas) con 0 fallos. **Lección:** tras `export-zolvek.cjs`, la copia comercial debe quedar confirmada en git de zolvek-mx (pedir permiso al propietario) y `scripts/verify-release590.cjs` se repite al día siguiente: puede haber otras publicaciones de zolvek-mx.
