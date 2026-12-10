# CodeGO Industrial 7.9.1 — E/S propias en Palm Beat

## Problema y cambio

El selector interpretaba cualquier variable sin pin como una referencia virtual
fija y deshabilitaba su GPIO. Además reservaba todos los bytes %I1/%I2, aunque
parte de esas direcciones no pertenece al juego. El inicio rechazaba cualquier
entrada física adicional y Preparar mapa borraba todos los pines del alumno.

`PalmBeat.signalInfo` expone ahora `canMapPin` y `direction` independientes del
origen físico/virtual actual. Las I/Q propias sin pin sí admiten asignación; sólo
las direcciones exactas del contrato virtual quedan fijas. No se remapean los
detectores, pistones ni resultados del juego. Los resultados siguen siendo
contactos para las salidas reales del alumno. M/T/C no admiten GPIO.

El editor indica Entrada/Salida, ocupante de cada pin y uso del pinout en vivo,
con capacidad por conexión física única, incluidos alias de Leonardo. Nano A6/A7
conservan su restricción de entrada y pasan a cableado externo al seleccionarlos.
Las altas usan las 128 direcciones I/Q/M, sin tomar direcciones virtuales del juego.

Palm permite I/Q adicionales y sólo exige los dos/cuatro guantes de la modalidad
en modo USB; no exige LED/vibrador. El Worker recibe la identidad del juego para
aplicar sus comprobaciones de GPIO virtual. Aplicar asignaciones también rechaza
un GPIO indebido en una referencia fija, sin tocar el proyecto.

El mapa rápido prepara un borrador que conserva todas las asignaciones previas,
incluidos pines propios y nombres. Completa sólo las señales del juego sin pin,
primero en su sugerencia si está libre y después en otro compatible. Si no hay
espacio las deja pendientes. Cancelar no guarda; Aplicar usa la verificación de
pines en el puerto existente. No se modifica firmware ni ningún archivo privado.

## Pruebas

- `tests/palm791.test.cjs`: cinco pruebas con las 256 direcciones I/Q, los seis
  GPIO A0–A5 libres del Uno junto a las 12 señales físicas del juego, conservación
  al exportar/importar, entrada propia + contacto PERFECT + TP + GPIO mediante
  Ladder/Firmata reales, propuesta conservadora y placa llena sin pérdidas.
- Suite completa: 533/533 pruebas, sin fallos. `npm run check` correcto.
- `scripts/browser/verify-palm791-pins.cjs`: 1P/2P, altas de I/Q/M y pines en la
  interfaz real, protección de ocupados, uso de A0/A1/A2, etiquetas, móvil y
  escritorio. Circuitos adicionales creados mediante Circuito guiado. Web Serial
  y Firmata reales con GPIO eléctrico simulado: entrada A0 activa una salida A2;
  ERROR del juego activa TP 500 ms y salida A1, que se apaga al vencer. Pulsadores
  físicos simulados siguen registrando aciertos. 1P arranca con sólo dos entradas,
  sin LED/vibrador asignado. Propuesta cancelable y aplicación en el mismo USB.
- Regresión de señales fijas y presupuesto de derrota, arranque del Worker, TOP6
  y funcionamiento offline. Evidencias bajo output/playwright/palm791-* y
  output/playwright/791-*, pruebas unitarias en output/palm791-focused.log.

No se conecta una placa Arduino física; la prueba eléctrica usa GPIO simulado.

## Publicación

03-11-2026: `npm run deploy` publicó study-do con Hosting
`5728f8a3f67cef50`, tras check y 533/533 pruebas. Exportación comercial mediante
`node scripts/export-zolvek.cjs`, 4/4 pruebas editoriales y build/check de 585
archivos. Revisión visual comercial a 390 y 1366 px, y recorrido completo de E/S
con USB simulado, sin errores JS.

https://study-do.web.app/ supera el recorrido de E/S propias, temporizador,
acierto físico simulado y remapeo en el mismo puerto en 1P/2P. Novedades indica
7.9.1 y conserva aviso hasta abrirlo, también en móvil/movimiento reducido.

La copia comercial se publicó mediante `npm run deploy`, Hosting
`9d7f23aad6864b99`, en
https://zolvek.com.mx/productos/codego-industrial/app/.

Las dos URLs públicas superan el recorrido completo de E/S en 1P/2P, Novedades,
recarga offline con 205 recursos, inicio del Worker y TOP6. Sin errores JS.
`scripts/verify-release590.cjs` comprueba 206 archivos idénticos por destino,
nueve rutas privadas ausentes por origen y portada comercial HTTP 200.
Evidencia: output/791-release-files.log.
Logs: output/deploy791-study.log, output/deploy791-commercial.log,
output/playwright/palm791-pins-study.log y palm791-pins-zolvek.log,
791-study-offline.log y 791-zolvek-offline.log,
791-study-notes.log y 791-zolvek-notes.log. No publicar los logs de Firebase.
Sólo Hosting de study-do y copia comercial zolvek-mx, sin reglas ni funciones.
