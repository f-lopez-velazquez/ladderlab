# Validación 7.3.0 — recuperación, micromotores e impactos

Fecha de trabajo: 29 de octubre de 2026, México. Versión fuente: package.json.

## Evidencia local

- La regresión reproduce el bloqueo previo: dos pulsaciones anticipadas consumían
  futuros objetos y el recorrido terminaba con 0 aciertos de 3 posibles.
  Corregido: los tres objetos se pueden clasificar después de esos errores.
  Un pulsador incorrecto mantenido exige liberar antes de rearmar.
- Suite Node inicial: 483/483, output/palm730-tests.log; comprobación de fuentes
  aprobada, output/palm730-check.log. El despliegue vuelve a ejecutar ambas.
- Chromium verify-palm730.cjs: error de nombre duplicado (áNA/Ana), cuatro
  motores en planta, prueba 100 ms y caducidad, dos errores tempranos y cuatro
  aciertos posteriores, pulso por color, cancelación por pausa y final,
  TOP 6 con una mejor marca de pareja y anchos 390/768. Cero errores JS.
- verify-palm700.cjs: autoría mediante menús, 12 GPIO propuestos, todas las 16
  combinaciones de LED, LED activos en pausa, 15 conjuntos y seis parejas por
  GPIO simulado + Web Serial + codec Firmata + Ladder real. 21 perfectos,
  0 fallos. Cada acierto escribe los GPIO de vibración de sus guantes; al
  liberar y vencer el pulso vuelven a cero. Audio Worker mantiene programación
  durante un bloqueo de 700 ms; pausa elimina las voces musicales.
- verify-palm730-effects.cjs: mezcla PCM de 21 s con batería, armonía e impactos,
  363 eventos, pico 0.7186, RMS 0.08517, cero muestras saturadas, nueve buffers de
  batería y cinco de efectos utilizados. Doce impactos por frame (tres aciertos
  cuádruples recientes): mediana 2 ms, P95 4 ms en este equipo. Sin fugas de
  voces al terminar el render. No constituye un benchmark universal.
- Archivos privados 1P/2P/alias: AST conservado, 6/12/12 elementos, 4 vibradores
  cada uno, 12 pines válidos y permisos 600. Plantillas públicas: 0 elementos,
  4 vibradores y 0 pines físicos asignados.

Registros: output/playwright/palm730-final-browser.log,
palm730-usb-pulses.log, palm730-modes.log y output/audio-palm730-effects.log.
Capturas: output/playwright/palm730-impact-expanded.png, palm730-plant.png y
palm730-wiring[-390/-768].png. Mezcla: output/audio/PalmBeat-7.3-Impacts.wav,
output/audio/palm730-analysis.json. Referencia de hardware en PALM_BEAT.md.

## Límites

Sin placa ni micromotores físicos conectados. Los pulsos se verifican en la
salida real del codec sobre transporte simulado; la duración eléctrica depende
del scan, USB, firmware y driver reales. ERM requiere driver y alimentación
adecuados, GND común y protección; LRA necesita controlador específico.
El juego sigue en navegador, con sólo cuatro pulsadores; no identifica contacto
físico entre guantes. La identidad y las marcas se guardan localmente.

## Publicación

Publicado únicamente Hosting:
- study-do: `32ed75741befb905`, 212 archivos.
- zolvek-mx: `a227606d76858766`, 581 archivos.

`npm run deploy` repitió check y 483/483 Node sin fallos; paquete USB de 220
archivos. Exportación comercial desde la fuente, 4/4 editoriales y build
aprobados. Copia local comercial 1P/2P: 4/7 aciertos sin fallos, vistas y
fullscreen, anchos 320/390/768/1366. Novedades en ambos sitios: versión 7.3.0,
aviso hasta abrir, lectura persistente, contenido cambiado vuelve a avisar,
móvil y movimiento reducido. Sin errores JS.

Verify-palm730 en ambos orígenes: dos errores tempranos, cuatro aciertos después,
pulsos de vibración por color, cancelación por pausa y fin, pruebas manuales
posteriores, nombres únicos y mejor marca única de pareja. Sin errores JS.
Ambos orígenes: HTTP 200, 201 recursos offline, arranque y partida sin red,
TOP 6 ordenado y cero errores JS. Verificador de publicación terminó con
exit 0: 202 archivos coinciden byte a byte en cada origen, nueve rutas privadas
ausentes en ambos y portada Zolvek HTTP 200. Resultado:
output/release730-bytes.log.

Logs: output/deploy730-study.log, deploy730-commercial-editorial.log,
deploy730-commercial-build.log y deploy730-commercial.log. Navegador productivo:
output/playwright/palm730-study-live.log, palm730-commercial-live.log,
palm730-study-offline.log, palm730-commercial-offline.log, release730-study.log,
release730-commercial.log. Copia local: palm730-commercial-local.log y
palm730-commercial-modes.log.
No se publican reglas, funciones ni proyectos resueltos.
