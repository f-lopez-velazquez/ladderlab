# CodeGO Industrial 7.0.0 — Palm Beat industrial

29 de octubre de 2026. El contrato palm-sorter-v4 sustituye el protocolo anterior.
Implementación y mapa: PALM_BEAT.md. Referencias/licencias:
REFERENCES_PALM_BEAT_700.md. No se conectó hardware físico.

## Comprobaciones locales

- Sintaxis: npm run check aprobado; versiones/cache sincronizadas desde package.json.
- Suite Node completa: 462/462 aprobadas, incluidas las regresiones de
  pulsación sin objeto final y pistón inactivo de 1P.
- Real LadderEngine: 29 pruebas específicas de modelo/solución aprobadas,
  15 máscaras de color + seis parejas, errores, pausas/reinicio, debounce,
  salidas cruzadas/mantenidas, programas vacíos, LEDs reservados y 1P/2P.
- Generación infinita: 30 minutos de evolución por modalidad y semillas
  reproducibles, memoria/espaciado acotados. Soluciones de 2/4 circuitos,
  6/12 elementos, ningún start/reset/modo/marca en código del alumno.
- Seis pruebas nuevas de hardware/audio: ocho pines explícitos, 16 imágenes
  de pulsadores con pull-up, cuatro LED independientes, una imagen de puerto
  atómica, liberación al parar/deshabilitar; frases/grillas musicales, acentos
  de objetos, deduplicación, reanudación sin ráfagas y memoria acotada.
- Chromium: Programar crea cuatro reglas exclusivamente con menús de colores;
  el AST resultante supera el comprobador real. Mapa Uno 4+4 preparado desde UI.
- Adaptador Web Serial real con GPIO/placa simulados: todas las 16 combinaciones
  iluminan los LED en inicio; LED siguen activos con reloj de partida pausado.
  Los 21 objetos/parejas se clasifican mediante el Ladder escrito en la UI:
  21 aciertos, cero fallos, contenedores [1,1,1,1,17,0]. No se simulan puntos.
- AudioContext real + Worker: nueve buffers PCM; se verificaron voces ya
  programadas a través de un bloqueo de 700 ms del hilo principal; el reloj
  de audio avanzó ~693 ms. Pausa deja cero voces musicales pendientes.
- Teclado/táctil: 13 objetos con cuatro individuales, simultáneos 2/3/4 y seis
  parejas, cero fallos. Vistas triple/Ladder/planta reutilizan los nodos reales;
  pausa conserva reloj; fullscreen conserva controles y puntuación.
- Dos programas separados: 1P completa cinco notas, 2P siete, sin fallos ni
  cambios del AST durante la partida. Móvil 390 sin desbordamiento horizontal.
- Sistema general: multitáctil, teclado simultáneo, Multimando, circuito
  gráfico real, secuencia gráfica persistida y kit de nueve tambores aprobados.
- Versión/Novedades: pie 7.0.0, aviso hasta abrir, lectura tras recargar,
  nuevas notas reactivan aviso, móvil y movimiento reducido; cero errores JS.

Evidencia: output/palm700-*.log y output/playwright/palm700-*.log/.png/.json,
output/playwright/release700-local.log. Los registros de fallo inicial del
nuevo recorrido USB se debieron a avanzar su reloj de prueba antes de entregar
los mensajes de ReadableStream; el recorrido espera ahora la recepción de GPIO
antes del avance y la finalización de la cola de escritura. Se mantiene el
protocolo real, sin forzar valores del modelo ni puntuaciones.

## Límites

No se certifica un montaje físico sin conectarlo. Los cuatro pulsadores no
identifican contacto entre guantes: los choques se resuelven como dos colores
simultáneos. El navegador con Firmata requiere pestaña visible, conexión
verificada y calibración de latencia según equipo; no es tiempo real duro.
El test de audio comprueba programación y reloj, no una medición acústica ni
respuestas a pulsaciones durante un bloqueo del hilo principal.

## Publicación

Publicación sólo Hosting, mediante los comandos autorizados:

- study-do: `e6e601da5d7968e7`, https://study-do.web.app/.
- zolvek-mx: `603e4c6dc165b784`,
  https://zolvek.com.mx/productos/codego-industrial/app/.
- npm run deploy: 462/462 Node, sintaxis y paquete USB de 220 archivos públicos.
- Exportación comercial desde LadderLogic, 4/4 pruebas editoriales,
  build/rutas/SEO y distribución de 581 archivos aprobados. Antes de publicar,
  Chromium recorre las dos modalidades y móvil sobre la copia comercial local.
- Ambos orígenes: HTTP 200, versión 7.0.0, Ladder vacío bloqueado, infinito,
  TOP 6 ordenado, 201 recursos offline, recarga y comienzo de partida con el
  comprobador Worker sin conexión, cero errores JavaScript.
- Ambos orígenes: Novedades pendiente hasta abrir, lectura persistente, contenido
  nuevo reactiva el aviso, móvil y movimiento reducido, cero errores JS.
- Los tres .ladder resueltos y la guía tienen permiso 600. Las tres plantillas
  públicas tienen cero elementos de código y contrato palm-sorter-v4.
- El ZIP del agente contiene el nuevo ticker y su licencia MIT; ninguna solución
  ni ruta privada. No se publicaron reglas, funciones ni otros sitios.

Evidencia: output/deploy700-study-final.log,
output/deploy700-commercial-editorial.log, output/deploy700-commercial-build.log,
output/deploy700-commercial.log; output/playwright/palm700-study-live.log,
palm700-commercial-live.log, palm700-commercial-local.log,
release700-study.log y release700-commercial.log. Los IDs se extrajeron de las
rutas de versión de los registros de Firebase, sin divulgar identidad ni tokens.
Comparación completada: 202 archivos coinciden byte a byte en cada origen;
nueve rutas privadas están ausentes. La portada https://zolvek.com.mx responde
HTTP 200. Evidencia: output/release700-bytes.log.
