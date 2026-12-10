# Validación 7.6.0 — vistas integradas y resultados desde el Ladder

## Alcance

Selector único de siete vistas; biblioteca independiente, fullscreen del espacio
completo y vistas preservadas al iniciar, cambiar tamaño y rotar. En móvil se
reutiliza el selector en la barra inferior; se corrige su antiguo cambio forzado
split→planta. Monitor E/S plegable con rol, GPIO y bits; nuevos proyectos Uno
preasignan D2–D5, D8–D11, D6/D7/D12/D13. Proyectos anteriores conservan sus pines.
Pulsadores de planta comparten la entrada real al juego. Salidas virtuales
Q3.0–Q3.3 sólo lectura: victoria, derrota, acierto y error. LED/vibrador siguen
su automatismo hasta que el alumno añade una bobina; entonces rige el Ladder.

El reloj de timers sigue al terminar, incluso en el camino de atasco por vidas.
Pausa congela el reloj y fuerza OFF los vibradores y las salidas programadas.
El LED automático conserva la indicación del pulsador físico. El paro las limpia.
Los resultados no se envían a GPIO incluso ante un mapeo externo erróneo; la
comprobación también rechaza ese mapeo y escribir bobinas en resultados.
Sin cambios de puntuación, ritmo, AST de las soluciones privadas o dependencias.

## Pruebas

- Unitarias: objetivos finitos y manual, resultado persistente, pulsos reales,
  reinicio, reloj después de victoria y derrota; TP con contacto de resultado;
  sólo lectura y mapa virtual rechazado; intervalo bajo en eventos rápidos.
- verify-palm760: las siete vistas reales, bibliotecas sin cerrar juego,
  fullscreen/Escape y monitor. Un TP de 600 ms y una bobina de vibrador se construyen
  con los selectores gráficos. Un clic real de ratón en planta consigue un
  acierto por el PLC; el pulso activa ese TP más allá del automatismo. Cuatro
  gestos, cero fallos. Victoria expuesta, reloj continúa, resultado estable.
  Derrota real por error prematuro: PERDER queda1, ERROR se apaga y un TP de 600 ms
  sobre PERDER termina mientras el juego ya está en gameover. Sin fabricar
  aciertos ni salidas. Capturas de 390/768/1366 y escritorio de 1440.
- verify-palm760-modes: cuatro aciertos 1P y siete 2P, cero fallos, AST conservado,
  división de vistas, fullscreen y anchos320/390/768/1366.
- verify-palm760-usb:21/21 objetos mediante el protocolo Web Serial/Firmata
  simulado, cuatro circuitos creados gráficamente,15 combinaciones y seis
  aplausos,16 combinaciones de LED y ocho GPIO de salida. Worker conserva audio
  programado durante bloqueo de 700 ms; pausa deja cero voces musicales.

## Límites

Arduino/motores no conectados físicamente. Se prueba protocolo, no latencia
mecánica ni precisión de tiempo real. El scan es 20 ms nominal. Los pulsos de
resultado duran 150 ms; si se solapan, la siguiente activación deja 40 ms bajos.
GANAR sólo existe al aprobar el objetivo de una partida finita; el modo infinito
no tiene victoria final. Las nuevas señales no requieren entradas adicionales.

## Publicación

- study-do Hosting `5f6b30451924c674`,212 archivos. npm run deploy ejecutó check,
  495/495 pruebas Node y empaquetado del agente USB antes de publicar.
- zolvek-mx Hosting `3649c192dd112a13`,581 archivos. Exportación después del primer
  despliegue,4/4 editoriales, build y verify-palm760 sobre3017 en móvil y escritorio
  aprobados antes del despliegue comercial.
- verify-palm760 completo sobre ambas URLs públicas: selector único, siete vistas,
  bibliotecas sin ocultar juego, fullscreen/Escape, monitor, constructor TP que
  conserva vista y zoom, ratón real sobre pulsador de planta, victoria, derrota,
  temporizador después de gameover. Cero errores JS.
- verify-palm-release: HTTP 200 y versión 7.6.0 en ambos sitios; recarga offline,
  arranque Worker offline, bloqueo del programa vacío y TOP 6 ordenado,201 recursos
  en cada origen y cero errores JS. El fixture elige explícitamente Juego para
  comprobar el menú/TOP 6 completo; no depende de una apertura forzada a pantalla
  completa ni del antiguo botón de acceso duplicado en planta.
- verify-release590:202 archivos byte a byte por sitio y nueve rutas privadas
  ausentes en cada origen; portada Zolvek HTTP 200.
- verify-release-notes: parpadea hasta abrir, conserva lectura tras recarga y
  vuelve a avisar si cambian notas; móvil y movimiento reducido en ambas URLs.
  Agradecimiento a Sairus conservado en Prácticas revisadas.

Logs locales output/palm760-deploy-{study,commercial}.log contienen datos de la
cuenta Firebase: no compartirlos sin filtrar. Evidencia funcional en
output/playwright/palm760-{final-integration,integrated-live-study,
integrated-live-commercial,commercial-local,offline-both,news-study,
news-commercial,modes,usb3}.log; capturas palm760-integrated-*.png; integridad en
output/palm760-live-bytes.log. Los .ladder privados mantienen sus circuitos y
permisos 600; la migración añade símbolos al abrir en la aplicación.
