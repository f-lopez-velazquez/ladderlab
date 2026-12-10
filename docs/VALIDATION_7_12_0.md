# CodeGO Industrial 7.12.0 — un USB y red I²C

09-11-2026. Nueva opción solicitada por el propietario: principal con USB a PC,
hasta siete secundarias I²C, asignación gráfica placa + pin. Conserva el modo
USB independiente. Alcance, preparación, instalación eléctrica y límites:
[MULTIPLES_PLACAS_I2C.md](MULTIPLES_PLACAS_I2C.md).

## Cambios

Proyecto portable `network.mode=usb|i2c`, direcciones automáticas únicas 17–23,
firma de hardware incluye topología. Reservas SDA/SCL por perfil, sin reemplazar
pines ocupados. Principal/secundarias admiten Uno/Nano clásicos, Mega 2560 y
Leonardo de 5 V. Otros perfiles mantienen USB independiente. Guía de ocho pasos,
identidad visual numerada, etiquetas y descarga de sketch con rol/dirección.
Uno carga imágenes verificadas por Web Serial; otros modelos, Agente/Arduino IDE.
Preparación siempre por USB temporal con confirmación; no se carga por I²C.

Puente 5.7.0: controlador Wire 100 kHz, timeout 2500 µs/ACK 20 ms; secundaria con
callbacks de copia y GPIO en loop, CRC-8/0x07, sesión y secuencia. Captura de
activación digital pendiente y pulso PLC de 25–30 ms si ya se soltó. No contador
rápido; varias pulsaciones entre sondeos pueden combinarse. Nano A6/A7 analógicos
no capturan flancos. Imágenes iguales de salida limitadas a un envío cada 250 ms.
Watchdog físico 2 s sin órdenes de salida. Bus y USB fallidos invalidan el grupo,
apagan salidas accesibles y exigen verificación antes de Simular. Sin dependencias
nuevas, secretos ni proyectos resueltos públicos. Gracias a Sairus conservadas.

## Validación local

- C++ real de ambos roles ejecutado en Uno, Nano, Mega y Leonardo (8/8) con
  GPIO/Wire simulados. CRC erróneo, NACK, lectura corta, rechazo de comando,
  timeout ACK, pines reservados, consulta ADC, polaridad, debounce, consumo de
  captura y watchdog. Detectó y corrigió apagado local ante rechazo de secundaria.
- 14 compilaciones reales Arduino AVR 1.8.8: ocho Uno (principal +7 direcciones),
  dos Nano, dos Mega y dos Leonardo. Uno principal 7200 B flash/755 B RAM y
  secundaria 5860 B/750 B. HEX + manifiestos SHA-256 de fuente/imagen comprobados.
  Puente Uno normal compilado 3712 B. Ningún puerto abierto por estos comandos.
- Auditoría GPIO/capacidades del puente USB normal, 12 perfiles más Nano ESP32
  en modo GPIO:13/13. Puente y exportación de los seis modelos modernos:14/14
  compilaciones, incluido Nano ESP32 en ambos modos de numeración.
- Diez pruebas nuevas: protocolo/CRC/sesión/secuencia; persistencia y reservas;
  Ladder cruzado HIGH/LOW; pulso soltado antes del sondeo; límite de envíos de
  imagen constante; modelo/rol erróneos; Nano A6; siete secundarias mixtas en
  anillo; propiedad y cierre del Agente; integridad de las ocho imágenes Uno.
  30/30 pruebas dirigidas con USB multiplaca anterior. Suite completa:591/591,
  npm run check correcto; registrada en output/deploy7120-study.log.
- Navegador local Web Serial: ocho controles; selector gráfico, reservas,
  archivo preparado, vista 320/390/768/1366, un USB a 115200, Ladder cruzado,
  remapeo sin reabrir, fallo y reconexión detenida. Palm Beat 1P/2P con guantes
  repartidos en principal/secundaria: aciertos individuales y choques, detectores
  virtuales, Ladder y puntuación reales. Sin errores JS.
- Agente local real con Socket.IO y serialport simulado: siete controles, un
  puerto USB para ambas placas, remapeo, fallo/reconexión y supervisión estables.
- Regresión USB independiente: nueve controles, localización de cable/hub,
  modelos distintos, Ladder cruzado, polaridad, remapeo, pérdida/reconexión,
  Palm entre placas y ocho tarjetas alcanzables. Sin errores JS.

Reproducibles: scripts/audit-i2c-firmware.cjs, build-i2c-bridge.cjs,
audit-board-mapping.cjs, check-modern-boards.cjs, tests/i2c7120.test.cjs,
scripts/browser/verify-i2c7120.cjs (CODEGO_I2C_AGENT=1 para Agente),
scripts/browser/verify-multi7110.cjs. Artefactos en output/i2c7120-* y
output/playwright/i2c7120-*.

No se conectó ni programó hardware físico. La validez eléctrica, la calidad de
los cables y la latencia del montaje real requieren comprobación en placas.
No se afirma simultaneidad eléctrica, compatibilidad universal ni cero fallos.

## Publicación

Publicación terminada mediante npm run deploy, sólo Hosting:

- study-do: `1f62806c861c3db1`, https://study-do.web.app/.
- zolvek-mx: `4af2fdb041227e2a`, https://zolvek.com.mx/productos/codego-industrial/app/.

Exportación comercial con scripts/export-zolvek.cjs después de publicar study-do;
4/4 pruebas editoriales, build/check 604 archivos y revisión local móvil/escritorio.
Agente 7.12.0 empaquetado con 244 archivos permitidos; ZIP 4800453 bytes idéntico en
ambos destinos (SHA-256 e3cf8e75bd35e4c5895a3378e70c8a5bb883dc8439a0fea7521b2a57b97a5416).

Ambas webs públicas superan los ocho controles Web Serial, incluyendo Palm1P/2P,
y los siete controles con Agente local real + serial/GPIO simulados. Permiso de
red local concedido en contexto de navegador desechable para Agente. Sin errores
JS. En comercial se ejecutó el fixture por el evaluador del navegador, compatible
con CSP sin habilitar scripts inline ni modificar la política de la web. Para
Palm se pulsa dentro del mismo frame al llegar al objeto, eliminando el retraso
de dos viajes al controlador de pruebas; el motor, USB y PLC usan tiempo real.

Offline 224 recursos por destino, inicio con Worker, TOP6 ordenado y Novedades
correctos con estado leído persistente y reducción de movimiento.225 archivos
comparados byte a byte por destino, nueve rutas privadas ausentes y portada
comercial HTTP 200. Sin reglas, funciones, cambios de seguridad ni sitios extra.
Evidencia: output/i2c7120-public-files.log, output/deploy7120-{study,commercial}.log,
output/playwright/i2c7120-{study,commercial}-{serial,agent,offline,notes}*.log.
