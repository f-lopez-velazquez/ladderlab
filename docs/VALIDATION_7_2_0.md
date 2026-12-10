# CodeGO Industrial 7.2.0 — gestos separados y beat armónico

29 de octubre de 2026. Se conserva el trabajo visual de Gemini: barriles 2.5D,
rodillos, escáner multiespectral, pistones, manos, vidas configurables y atasco
progresivo. Se corrigen las bandas de los gestos y se amplía el acompañamiento.

## Resultado implementado

- Mesa: cada color tiene una pieza y una banda propias. Las piezas de un gesto
  simultáneo comparten note.at y x de aproximación; no existe portador ni barra
  de unión. Se soportan dos, tres y cuatro manos según modalidad.
- Aplauso: una pieza con dos mitades cromáticas, en la banda APLAUSO; las manos
  se acercan entre sí. En 1P hay dos bandas de mano más aplauso; en 2P cuatro
  más aplauso. Los seis pares conservan sus colores.
- Las piezas de mesa acertadas viajan a sus tolvas individuales; el aplauso
  queda entero en COMBINADOS. Los contadores se corresponden con esas piezas.
- Bajo, acordes y melodía por color siguen una tonalidad por semilla y una
  progresión Cm–Ab–Eb–Bb transportada. Batería, objetos, respuesta melódica y
  marcas de cinta usan el origen temporal de cada fase al cambiar BPM.
- El contacto percusivo es inmediato; su respuesta melódica se programa en
  note.at o en la siguiente subdivisión de la fase. Se eliminan las escalas
  independientes de los combos. La música importada sólo recibe percusión
  de contacto, para no imponerle una tonalidad que se desconoce.
- Pausar cancela también los ticks y tonos pendientes del count-in. Se mantiene
  el Worker y el horizonte de audio de 1.5 s, con alternativa si falla el Worker.
- No cambian el código Ladder 1P/2P, mapa Arduino, interpretación PLC ni juicio
  temporal. Se actualizaron las instrucciones de las tres copias privadas,
  preservando su AST, modalidad y mapeo, y las tres plantillas públicas vacías.

## Comprobaciones locales

- Suite completa de publicación: 474/474 Node aprobadas, incluida la nueva
  regresión de cancelación del count-in. Sintaxis y paquete USB aprobados.
  Las diez pruebas de audio específicas también pasan por separado.
- Geometría: dos pruebas nuevas verifican piezas independientes, mismo tiempo,
  bandas distintas, uno a cuatro colores y los seis aplausos bicolor.
- Música: clave compartida entre acompañamiento/acento/respuesta, origen de
  fase no cero, cambios a 137 BPM, ausencia de eventos repetidos/fuera de rejilla,
  pausa, música importada y count-in. No se cambió el tiempo de juicio del juego.
- Chromium verify-palm720: 1P completa cuatro gestos y 2P siete, cero fallos,
  mismo AST antes/después. Tolvas [2,2,0,0,1,0] y [4,3,2,2,2,0]. Capturas de
  mesa 2/3/4, aplauso, clasificación, fullscreen, pausa y vistas reales.
  Anchos 320, 390, 768 y 1366 sin desbordamiento horizontal.
- Chromium verify-palm710: conserva los 15 controles de vidas, modalidades,
  proporciones, clasificación y atasco/aplastamiento hasta gameover; cero errores.
- Chromium verify-palm700: autoría gráfica real y GPIO simulado por el adaptador
  Web Serial/Firmata de producción. Las 16 combinaciones activan LED; funciona
  también en reposo/pausa. 15 máscaras y seis parejas: 21 aciertos y cero fallos,
  tolvas [8,8,8,8,6,0]. AudioContext real, nueve buffers PCM, Worker, voces
  programadas a través de bloqueo de 700 ms, cero voces pendientes tras pausa.
- OfflineAudioContext: muestra original de 21 s, 363 eventos, 24 kHz, nueve
  buffers reutilizados, pico 0.4501, RMS 0.0592 y cero muestras recortadas.
  El render no deja voces vivas. No se usaron canciones ni muestras de terceros.
- Benchmark Canvas local, 90 dibujos 1366×768: mediana ~1.6 ms, p95 ~2.9 ms.
  Es una medición de dibujo en este equipo, no una garantía de FPS en otros.
- Soluciones privadas comprobadas con el intérprete real: 1P 6 elementos,
  2P/Propietario 12, todas aprobadas, permisos 600. No se publica ninguna.

Evidencia: output/palm720-*.log; output/playwright/palm720-browser.log,
palm720-final-browser.log, palm720-jam.log, palm720-usb-audio.log y capturas
palm720-*.png; output/audio-palm720.log, output/audio/palm720-analysis.json y
output/audio/PalmBeat-7.2-Demo.wav. El primer intento de la muestra offline
comprobaba nueve buffers sin precalentar los dos no usados en ese fragmento;
se corrigió el montaje de la prueba para precalentarlos como hace unlock real.

## Límites

Cuatro pulsadores sólo miden colores simultáneos, no si los guantes chocaron.
La consigna y animación diferencian el gesto esperado; no se inventa una medida
física de contacto. No se conectó Arduino físico en esta sesión. El análisis
PCM verifica síntesis, niveles y reloj, no constituye una prueba acústica del
montaje real. El navegador y USB no son un controlador de tiempo real duro.

## Publicación

study-do publicado mediante npm run deploy, sólo Hosting:
`6726c3bfb5349dd3`, https://study-do.web.app/. 474 pruebas, sintaxis y paquete
USB de 220 archivos públicos aprobados. Se exportó la copia comercial desde
LadderLogic; 4/4 editoriales y build de 581 archivos aprobados.

La copia comercial local completó verify-palm720 en 1P/2P sin fallos, con vistas
reales, fullscreen y anchos 320/390/768/1366; cero errores JavaScript. study-do
ya responde HTTP 200, versión 7.2.0, TOP 6 ordenado, 201 recursos offline,
recarga e inicio con Worker sin conexión. Novedades vuelve a avisar por el nuevo
contenido y mantiene lectura persistente; móvil y movimiento reducido aprobados.

Copia comercial publicada mediante npm run deploy, sólo Hosting:
`7be85aae25c0c555`, https://zolvek.com.mx/productos/codego-industrial/app/.

Ambos orígenes responden HTTP 200 y muestran versión 7.2.0. verify-palm-release
aprueba infinito, Ladder vacío bloqueado, TOP 6 ordenado, recarga y comienzo
con el comprobador Worker sin red y 201 recursos offline; cero errores JS.
verify-release-notes aprueba aviso pendiente, lectura persistente, aviso de
contenido nuevo, móvil y movimiento reducido en ambos orígenes.

Las soluciones continúan fuera del Hosting y ZIP; plantillas públicas vacías.
No se publicaron reglas, funciones ni sitios adicionales. Comparación completada:
202 archivos coinciden byte a byte en cada origen; nueve rutas privadas ausentes.
Portada Zolvek HTTP 200. Resultado en output/release720-bytes.log.

Registros de publicación: output/deploy720-study.log,
output/deploy720-commercial-editorial.log, output/deploy720-commercial-build.log,
output/deploy720-commercial.log. Verificaciones productivas:
output/playwright/palm720-study-live.log, palm720-commercial-live.log,
release720-study.log y release720-commercial.log. Revisión comercial previa:
output/playwright/palm720-commercial-local.log/.json.
