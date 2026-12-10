# CodeGO Industrial 7.7.0

## Alcance y causas comprobadas

- Palm Beat dibujaba los guantes desde GPIO aunque `inputMode=keyboard` descartaba
  esos GPIO en `beforeScan`. La verificación USB migra teclado/tacto a mixto,
  persiste el ajuste y dibujo/adjudicación respetan la fuente configurada.
- `detener()` limpia entradas; Firmata puede no repetir un valor mantenido. Las
  prácticas reponen el snapshot físico mapeado cada scan, respetando las entradas
  que posee Palm Beat y las fuentes virtual/mixta.
- La firma autónoma no es un handshake Firmata. Ya no se muestra conexión en vivo
  verde; la preparación nativa del Uno permite resolver el caso sin Agente local.
- Una excepción del dibujo antes del siguiente rAF podía detener el lienzo.
  Se conserva el bucle y se ofrece recuperación HTML con la partida pausada.
  Esto cubre errores de Canvas/contextlost reproducidos por inyección; no demuestra
  cuál fue el fallo concreto del navegador del usuario.

## Preparación nativa Uno

`public/uno-upload.js`, sin dependencias, implementa STK500v1. Selección de puerto
con gesto del usuario, confirmación antes de grabar, SHA-256 del artefacto, parser
HEX con checksum/EOF/límites, identificación ATmega328P antes de escribir, páginas
128 bytes y lectura completa posterior. No hay órdenes de chip erase/fuses/EEPROM
ni escritura en bootloader. Fallos de escritura/lectura tienen plazos; no se
reintenta grabar automáticamente después de una escritura fallida. Tras preparar,
se reconecta el mismo objeto SerialPort y se verifican los pines mediante Firmata.
No se publica éxito en vivo sólo por haber enviado el HEX.

Artefacto: `public/firmware/uno-bridge.hex`, 3712 bytes con relleno a páginas.
Fuente: `LadderLabBridge.ino`5.5.3; Arduino AVR Boards1.8.8; RAM Uno455/2048 y
sketch3684/32256. Muestreo2 ms, estabilidad5 ms, envíos por cambio y heartbeat50 ms;
watchdog2 s conservado. No soporta Uno R4 ni WiFi Rev2.

## Validación local

- `node --test tests/uno-upload.test.cjs`:9/9. Hash de HEX/fuente, límites,
  checksum, fragmentación, carga/lectura, chip distinto sin grabación, corrupción
  sin falso éxito, alternativa57600, timeout de lectura/escritura, cierre de locks.
- `node scripts/check-bridge-inputs.cjs`: ejecuta el bucle C++ real del sketch
  con GPIO/reloj sintéticos: inicio, rebote, cambio estable en6 ms, cuatro
  pulsadores simultáneos, liberación, heartbeat y watchdog correctos.
- `CODEGO_ARDUINO_CLI=… npm run check:bridge`: compila Uno, Nano nuevo y viejo,
  Mega2560 y Leonardo, sin abrir puertos.
- `verify-uno770.cjs`: reproducción de `4aa8fb8e`, cancelación sin grabación,
  instalación29 páginas y29 lecturas, mismo puerto reconectado;21/21 PERFECTOS
  con los15 masks y6 choques;1P con3 aciertos; LED en16 combinaciones y en pausa;
  práctica ordinaria mantiene entrada tras dos paros/arranques sin otro flanco;
  UART recuperable renueva stream sin perder conexión. Error Canvas/contextlost
  recuperados sin recargar ni cambiar puntuación/programa; eventos viejos ignorados.
  AudioContext real con9 instrumentos y Worker avanza durante bloqueo700 ms.
  Sin errores JS. Puerto eléctrico/bootloader/Firmata simulados; nunca se abre USB real.
- `verify-palm763-signals.cjs`:1P4 y2P7 aciertos; detectores cierran sin pulsador,
  pulsos de pistón, LED legible como contacto, TP propio para vibrador, resultados;
  vistas hasta390/768/1366 px. Cero errores JS.
- `npm run check`: sintaxis correcta. `npm run deploy`:508/508 Node y paquete USB correctos.
- Comercial:4/4 editoriales, build585 archivos, revisión390/1366 px y recorrido
  USB completo sobre la copia local antes de publicarla.

Logs y capturas: `output/uno770-unit.log`, `output/bridge770-{compile,inputs}.log`,
`output/playwright/uno770-*` y `770-signals-local.log`.

## Publicación

Publicado y comprobado:

- study-do: `afa0c0464b0ae20e`.
- zolvek-mx: `2655d4d3b7927553`.
- https://study-do.web.app/ y
  https://zolvek.com.mx/productos/codego-industrial/app/:HTTP200, versión7.7.0.
  206 archivos por origen idénticos a su distribución; nueve rutas privadas
  ausentes. Portada https://zolvek.com.mx/:HTTP200.
- En ambas URLs publicadas:13 comprobaciones de `verify-uno770.cjs` aprobadas,
  incluida preparación/cancelación/verificación de29 páginas, 21 PERFECTOS 2P y
  tres aciertos1P, reinicio con entrada mantenida, recuperación UART/Canvas y
  audio real con Worker. Sin errores JS. Sólo puertos simulados.
- Recarga offline con205 recursos, Worker offline, modo infinito y TOP6 ordenado
  correctos en ambos orígenes. Novedades/leído/cambios de texto y móvil correctos.
- Informes: `output/770-release-files.log`,
  `output/playwright/uno770-{study,zolvek}-usb-verification.json`,
  `770-{study,zolvek}-{offline,notes}.log`; capturas por origen390/1366 px.
- El guard comercial rechazó un aviso público de firmware en Markdown. Se
  distribuye como `UNO_BRIDGE.txt`; el exportador retira únicamente ese nombre
  generado anterior. Se conservan las restricciones de archivos internos.

Se publican sólo los dos Hosting autorizados; no se modifican reglas ni funciones.
No hay Arduino físico conectado: la comprobación de cable, driver y placa real
queda pendiente en el equipo del usuario. No se afirma compatibilidad física
comprobada para todas las placas.
