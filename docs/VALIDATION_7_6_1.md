# Validación 7.6.1 — objetivo configurable de PERFECTOS

## Cambio

GANAR depende del contador real perfect y de levels[].perfectTarget, con rango
1–999 y valores iniciales 10/20/30. No depende de combo, puntos o porcentaje.
Se activa justo al cruce, se mantiene en pausa y se limpia al reiniciar/parar.
Infinito continúa; un goal único sirve de celebración sin crear puntos/hits.
En modo finito el objetivo también decide el resultado al finalizar el tiempo.
PERDER puede estar activo después de que un infinito haya alcanzado su objetivo:
indica el atasco posterior; GANAR conserva la meta conseguida en esa partida.

Inicio, cabina dividida y Ajustes permiten editar la meta junto a las vidas.
HUD y resultado muestran perfectos/meta. Archivos anteriores reciben un valor
por defecto y la serialización conserva el configurado. No hay nuevos GPIO,
instrucciones obligatorias ni cambios de direcciones o soluciones privadas.

## Validación

- Unitarias nuevas: PERFECT frente a BIEN/error con racha rota; infinito 1P/2P
  permanece playing al llegar a meta; señal en pausa, reinicio y persistencia;
  límites y valores por defecto; partida finita que incumple la meta pierde
  aun con minScore/minAccuracy cero. Los 14 objetos del nivel inicial permiten
  conseguir su meta de 10 PERFECTOS.
- verify-palm761: edita 3 junto a vidas 5, persiste en proyecto, un clic real de
  planta clasifica con el PLC y contador 1/3. GANAR queda 0 con 1/2 perfectos y
  sube al tercero. Conserva siete vistas, biblioteca, fullscreen, TP gráfico y
  timer tras derrota. En infinito 1P con meta 1, el primer PERFECT activa Q3.0 sin
  terminar la partida; pausa conserva 1 y reiniciar limpia perfectos y GANAR.
  Capturas y validación de HUD activo a 320/390/768/1366.
- Se mantiene la suite completa, Novedades con Sairus, offline y ambos destinos.

## Publicación

- study-do: Hosting `f2ae25fda902a204`,212 archivos. npm run deploy ejecutó
  check,498/498 pruebas Node y empaquetado del agente USB antes de publicar.
- zolvek-mx: Hosting `e313b58387d110a9`,581 archivos. Exportado tras publicar
  study-do;4/4 editoriales, build y verify-palm761 sobre 3017 aprobados antes
  del despliegue comercial. Móvil y escritorio revisados mediante capturas.
- verify-palm761 sobre ambas URLs públicas: configuración/meta exacta, estado
  playing después de ganar en infinito, GANAR conservado en pausa y limpio al
  reiniciar. Sin errores JS. Sigue cubriendo vistas, fullscreen, TP gráfico,
  pulsador de planta, resultado finito y temporizador después de derrota.
- verify-palm760-modes con objetivo explícito:4 aciertos 1P y 7 en 2P, sin fallos,
  AST conservado y vistas/fullscreen/ancho 320–1366 correctos.
- verify-palm-release: HTTP 200,7.6.1, recarga offline, Worker offline, bloqueo
  del programa vacío y TOP 6 ordenado;201 recursos por origen y cero errores JS.
- verify-release590:202 archivos idénticos a la distribución por origen y nueve
  rutas privadas ausentes en cada uno; portada Zolvek HTTP 200.
- verify-release-notes: aviso hasta abrir, lectura conservada y aviso por cambio
  de contenido; móvil y movimiento reducido en ambas URLs. Sairus conservado.

Evidencias locales: output/palm761-deploy-{study,commercial}.log (contienen datos
de la cuenta Firebase; no compartirlos sin filtrar); output/palm761-live-bytes.log;
output/playwright/palm761-{final-local,commercial-local,live-study,live-commercial,
news-study,news-commercial,offline-study,offline-commercial,modes}.log y capturas
palm761-{goal-menu,endless-goal,goal-live-320,goal-live-390,goal-live-768,
goal-live-1366}.png. Los archivos privados 1P/2P conservan permisos 600.

## Límites

Arduino no conectado físicamente; el cambio usa salidas virtuales sin GPIO.
No se afirma validación mecánica ni de tiempo real por probarlo en navegador.
