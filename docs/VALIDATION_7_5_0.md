# Validación 7.5.0 — música interactiva, vibración y señales

## Cambio

Cada acierto real completa la parte musical del objeto, con instrumentos por
color, aplauso propio y notas de la armonía actual. El fondo reserva ese espacio.
Pulso visible y frases de ocho aciertos; vibración simple/doble según gesto.
Nombres compartidos y roles físicos/virtuales/%M en cabina, selector y pines.
Pausa cancela las voces musicales y también las colas de los efectos.

## Comprobación local

- Unitarias: reserva de instrumentos, aciertos con respuesta inmediata, armonía
  entre fases y orígenes, rejilla y equivalencia de intervalos del programador;
  clasificación de señales; dos pulsos con intervalo OFF y subdivisión musical;
  máscaras Firmata de ambos pulsos y apagado; música importada y cancelación de
  platillos. Check correcto y 492/492 pruebas Node aprobadas durante el despliegue.
- verify-palm750: botón real Nombres y señales, cuatro vibradores, renombrado
  Ladder/planta, nombres únicos, errores anticipados recuperables, pausa y TOP 6.
- verify-palm750-signals: pines de elementos virtuales bloqueados, GPIO de los
  vibradores editable y comentarios conservados al aplicar; señales móvil390.
- verify-palm720: 1P/2P, 4/7 aciertos, cero fallos, fullscreen, división de vistas
  y anchos 320/390/768/1366.
- verify-palm750-usb: 15 combinaciones y seis aplausos; 21 aciertos por protocolo
  Web Serial/Firmata simulado y PLC real, LED y vibración correctos. Worker
  conserva voces durante bloqueo de700 ms; pausa deja cero voces musicales.
  La prueba deja finalizar ambos pulsos antes de comprobar OFF y espera la cola
  de escritura serial, en vez de asumir la duración antigua del pulso simple.
- Mezcla real OfflineAudioContext estéreo de 21 s, con mesa1/2/3/4 colores y aplausos:
  380 eventos, pico 0.75202, RMS 0.10096, cero muestras saturadas, nueve tambores,
  cuatro buffers de impacto y cero voces retenidas al finalizar. Archivo local
  output/audio/PalmBeat-7.5-Interactivo.wav. Doce impactos visuales simultáneos;
  dibujo mediano 0.8ms y P95 2.3ms en esta pasada; no equivale a FPS total.

## Límites

No hay placa ni motores físicos conectados. Las pruebas verifican protocolo,
scan y salidas lógicas, no el tiempo de respuesta mecánico del ERM. Pulsos de
35–80 ms; segundo onset de aplauso en semicorchea, o corchea si la semicorchea es
menor de 85 ms. Scan de 20 ms y transporte añaden resolución/latencia. Sólo cuatro
pulsadores no identifican físicamente qué guantes han chocado: la pareja la
propone la secuencia y se comprueban ambas entradas. El entorno headless usa
composición por software; no se certifican 60 fps ni superioridad universal.

Fuentes: REFERENCES_PALM_BEAT_750.md. Sin dependencias ni activos nuevos ajenos.
Los .ladder privados conservan su AST y permanecen fuera de Hosting.

## Publicación

- study-do: Hosting `7b12ea81c218ada7`, publicado con npm run deploy tras check,
  492 pruebas y empaquetado del agente USB.
- zolvek-mx: Hosting `094efd9523f597e6`, exportado después del primer despliegue;
  4/4 editoriales, build de 581 archivos y recorridos de cabina/señales/pines a 390,
  768 y 1366 antes de ejecutar su npm run deploy.
- Ambos destinos públicos HTTP 200 y versión 7.5.0. verify-palm-release confirma
  recarga offline, inicio con Worker offline, bloqueo de programa vacío y TOP 6;
  201 recursos almacenados en cada origen, cero errores JS.
- verify-release590: 202 archivos idénticos a su distribución por sitio; nueve
  rutas privadas ausentes en cada uno. Portada https://zolvek.com.mx HTTP 200.
- verify-release-notes: aviso nuevo hasta abrir, lectura conservada tras recarga,
  contenido cambiado vuelve a avisar, menú móvil y movimiento reducido correctos
  en ambos orígenes. Agradecimiento a Sairus en Prácticas revisadas conservado.
- verify-palm750-signals aprobado también sobre cada URL pública: GPIO virtual
  bloqueado, cuatro GPIO de vibradores editables, metadatos conservados y móvil.

Evidencias locales: output/palm750-deploy-{study,commercial}.log (no compartir
los logs de Firebase sin filtrar identidad), output/palm750-live-bytes.log,
output/playwright/palm750-{offline,news,signals-live}-{study,commercial}.log,
output/playwright/palm750-commercial-{local,signals}.log, capturas palm750-*.png
y output/audio/palm750-analysis.json. Los tres archivos privados .ladder siguen
con permiso 600 y no se han cambiado sus circuitos para esta actualización.
