# CodeGO Industrial 7.10.2 — Polaridad de entradas

Fecha: 05-11-2026, America/Mexico_City.

## Hallazgo y alcance

El selector ofrecía «Pull-up · activo HIGH» junto a los demás modos sin explicar
que un pin con pull-up ya permanece HIGH en reposo. La ruta external-high del
codec anterior ya usaba INPUT y HIGH=1; no se observó un fallo del firmware que
exigiera volver a grabar placas. El informe del alumno no permite asegurar cuál
fue la causa eléctrica de su montaje, que no está conectado a este equipo.

Se corrige la ambigüedad del flujo y se unifica el contrato eléctrico en
project.inputWiring: pullup-low, external-high, external-low y pullup-high
conservan su semántica y sus valores guardados. Firmata y exportación consultan
el mismo contrato. Los modos principales indican GND o positivo; HIGH con
pull-up queda como opción avanzada para lógica inversa. Se muestra el esquema
con resistencia externa de 10 kΩ a GND para positivo, y el voltaje del modelo.
No se cambia firmware/HEX ni se fuerza una migración del cableado del alumno.

Nano A6/A7 no ofrecen un pull-up que su hardware no tiene. Cuando un GPIO sin
pull-up sustituye uno que sí lo tiene, se conserva la polaridad y se elige el
modo externo correspondiente. Las entradas virtuales continúan sin GPIO.

USB muestra HIGH/LOW y su valor lógico físico incluso sin ejecutar Ladder.
El texto distingue ese valor de la fuente seleccionada para la ejecución.
Aplicar sólo una polaridad usa la firma de hardware existente, reconfigura y
verifica el mismo puerto. Los pulsadores mixtos son válidos en juegos/prácticas.

## Validación

- npm run check correcto; npm test: 561/561.
- tests/input-polarity7101.test.cjs: 14 pruebas nuevas; 12 perfiles con las
  16 combinaciones de niveles para cuatro modos, codec → Ladder → bobinas,
  exportación y guardado/reapertura. Cambio de polaridad sin pin nuevo y Nano
  A6 con umbral HIGH/LOW comprobados.
- scripts/check-input-polarity.cjs compila y ejecuta el fuente C++ real del
  puente y un .ino exportado. Las 16 combinaciones producen los mismos valores
  en el puente/Firmata/Ladder y en la ejecución autónoma, con modos INPUT y
  INPUT_PULLUP verificados. No abre puertos.
- Auditoría C++ de los 12 mapas y Nano ESP32 en numeración GPIO correcta.
- 14 compilaciones con núcleos oficiales: puente y exportación para los seis
  modelos modernos, Nano ESP32 en ambos modos. Sin escritura de placas.
- scripts/browser/verify-palm791-pins.cjs con CODEGO_TEST_POLARITY=mixed:
  Uno, Mega, Nano ESP32 y UNO R4 WiFi locales en 1P/2P (ocho recorridos).
  Configuración gráfica de amarillo/verde y entrada propia a positivo, rojo y
  blanco a GND; modo 0/11 confirmado por el puerto simulado. Monitor detenido,
  Ladder, GPIO adicional, ERROR → TP → GPIO y acierto del juego correctos.
  Se cambia amarillo a GND, se verifica y recibe de nuevo sin reabrir USB;
  las demás polaridades se conservan. Sin errores JS.
- Revisadas capturas de la nueva explicación a 1366 y 390 px; tabla con scroll
  nativo, botones Aplicar/Cancelar accesibles.

Señales eléctricas/USB simulados; no es validación con botones ni Arduino reales.
El UNO requiere una resistencia externa a GND para el montaje a positivo. No se
incorpora un pull-down interno inexistente ni autodetección del cableado.

Fuentes primarias: [Arduino INPUT / INPUT_PULLUP](https://docs.arduino.cc/language-reference/en/variables/constants/inputOutputPullup/),
[Arduino Digital pins](https://docs.arduino.cc/learn/microcontrollers/digital-pins/),
[protocolo Firmata](https://github.com/firmata/protocol/blob/master/protocol.md).

Evidencia local: output/polarity7101-unit.log, polarity7101-cpp.log,
polarity7101-mapping.log, polarity7101-compile.log, test7101.log,
check7101.log y output/playwright/polarity7101-*.log/capturas.

Se conserva también la polaridad en la tabla al pasar una entrada pull-up
a Nano A6/A7: se ofrece external-low para LOW=1 y external-high para HIGH=1,
con la misma lectura lógica y la resistencia externa necesaria. Se verifican
ambos modos externos tras Aplicar, Cancelar y guardar/reabrir. El validador
rechaza intentar aplicar un pull-up a A6/A7; no se cambia ese rechazo.

## Publicación

La 7.10.1 se publicó inicialmente en study-do `d2c144ab1de9e55c` y se
exportó al repositorio comercial; la 7.10.2 completa el tratamiento de pines sin
pull-up y los recorridos de Nano A6/A7 y será la versión final en ambos destinos.

Publicada 05-11-2026, sólo Hosting:

- study-do: `a590a8d1b47393dc`, https://study-do.web.app/.
- zolvek-mx: `6740564644f3c26e`, https://zolvek.com.mx/productos/codego-industrial/app/.

`npm run deploy` principal: check y 561/561 Node, Agente 7.10.2 empaquetado.
Exportación comercial tras publicar study-do con scripts/export-zolvek.cjs.
4/4 pruebas editoriales, build/check de 585 archivos y revisión visual comercial
390/1366 px antes de su npm run deploy. Sin reglas ni funciones.

Cada destino público supera cuatro recorridos mixtos (Uno y Nano ESP32 en
1P/2P): señal propia → GPIO, ERROR → TP → GPIO, acierto de guante a positivo,
lectura USB detenida y cambio a GND verificado sin reabrir el puerto. Preserva
las demás polaridades y no registra errores JS. Cada web también supera
Nano A6/A7 externo HIGH/LOW: Aplicar, Cancelar, reapertura y cambio de pin
sin invertir el sentido. Web Serial/Firmata reales con electricidad simulada.

Ambas webs: Novedades pendientes hasta abrirlas, persistencia, móvil, reducción
de movimiento, TOP6 y Worker; recarga offline con 205 recursos, sin errores JS.
Comparación HTTP de todos los archivos públicos contra sus fuentes locales
respectivas, nueve rutas privadas ausentes por origen y portada comercial 200.
Recuento exacto: output/7102-release-files.log.

Evidencia pública: output/playwright/polarity7102-study.log,
polarity7102-zolvek.log, polarity7102-study-nano.log,
polarity7102-zolvek-nano.log, 7102-study-offline.log, 7102-zolvek-offline.log,
7102-study-notes.log y 7102-zolvek-notes.log. Despliegues registrados localmente
en output/deploy7102-study.log y deploy7102-commercial.log; no difundir logs
de Firebase. La prueba con hardware físico sigue pendiente.
