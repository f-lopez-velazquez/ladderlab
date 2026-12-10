# Validación 7.6.3 — señales compartidas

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

## Comprobaciones

- Nueva prueba unitaria de migración: 24 elementos, tipos y direcciones
  correctos, idempotencia y conservación de programa/GPIO/identidades/posición.
- verify-palm763-signals: reabre plantas anteriores con pilotos y sin nuevos
  sensores; 1P obtiene 4 aciertos y 2P 7. Detector NA cerrado con el pulsador
  previo abierto, NC inverso, puente, etiqueta y cable sin corriente. Plantas y
  E/S coinciden, el Canvas recibe la misma imagen de detectores. Un observador
  del pintado captura el pulso real Q0 de 20ms en ese mismo ciclo. LED automático
  también leído por una memoria real del PLC; TP del alumno controla el motor.
  GANAR/ACIERTO/ERROR/PERDER coinciden en lámparas y memoria. Sin errores JS.
  Se instala el reloj de la prueba antes de cargar la app para controlar todos
  los intervalos; no se modifican señales/outputs para fabricar el resultado.
- Capturas de planta completa, detector sin pulsador, resultado y tamaños
  390/768/1366; revisadas a 390 y escritorio. Los elementos nuevos se colocan
  fuera de la cabecera y de las posiciones de los anteriores.
- verify-palm762-scroll: siete vistas y 320/390/768/1366, filtros, rueda,
  tacto, teclado y fullscreen conservados, sin errores JS.
- verify-palm760-usb: programación gráfica, 16 máscaras físicas de entrada,
  indicadores en pausa y 21/21 clasificaciones (15 combinaciones y seis choques)
  por Web Serial/Firmata simulados. AudioContext real con Worker y nueve
  instrumentos conserva voces programadas durante 700ms de bloqueo de hilo.
- .ladder privados 1P/2P/propietario actualizados sólo en planta y símbolos de
  resultados virtuales. Circuitos y GPIO comparados antes/después e intactos,
  permisos 600. Los tres archivos públicos de inicio conservan Ladder vacío.

## Publicación

- study-do Hosting `20f0bab44c9eba99`: npm run deploy completó check,
  499/499 Node y empaquetado USB antes de publicar sólo Hosting.
- Tras exportar,4/4 editoriales y build comercial581 archivos. Recorrido
  verify-palm763-signals en copia local3017 aprobado antes de desplegar.
  Hosting zolvek-mx `29e388a7467d0d35`. El comando realizó su respaldo privado
  de Salamanca y verificó reglas publicadas; no se desplegaron reglas/funciones.
- verify-palm763-signals aprobado en ambos destinos reales:4 aciertos1P y7 en
  2P, cierre independiente, NC, Canvas/PLC, pintado del pulso20ms, planta,
  lectura de LED en Ladder, TP propio, resultados y tamaño390/768/1366.
  Cero errores JS. Capturas de planta y detector sin pulsador revisadas.
- verify-release590:202 archivos byte a byte por origen; nueve rutas privadas
  ausentes. Portada Zolvek HTTP200.
- verify-palm-release:HTTP200,7.6.3, offline201 recursos y Worker offline,
  TOP6 ordenado y programa vacío bloqueado en ambas webs, sin errores JS.
- Novedades/leído, contenido nuevo, móvil y movimiento reducido aprobados en
  ambas URLs. Se conserva Sairus.
- Validación de los archivos privados reales:2/4/4 comprobaciones aprobadas
  para1P/2P/propietario; programa, GPIO e identidades/posiciones originales
  comparados contra respaldo previo e intactos. Permisos600 conservados.

Evidencias locales: output/palm763-deploy-{study,commercial}.log (contienen
metadatos Firebase: no compartir sin filtrar), output/palm763-live-bytes.log,
output/playwright/palm763-signals-{layout-final,commercial-local,live-study,
live-commercial}.log, palm763-{usb-local,scroll-local,news-live-study,
news-live-commercial,offline-live}.log y capturas palm763-*.

No hay Arduino físico conectado; USB se comprobó por protocolo
simulado. El navegador conserva su resolución de scan, no es un PLC de tiempo real.
