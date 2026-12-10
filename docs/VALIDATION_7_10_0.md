# CodeGO Industrial 7.10.0 — seis Arduino modernos

## Modelos incorporados

Se incorporan los seis modelos confirmados por el usuario, además de los seis
perfiles existentes. No se declara compatibilidad universal con la marca Arduino.

| Perfil | Pines de conector utilizables | Tensión | Núcleo / destino |
| --- | --- | --- | --- |
| uno_r4_wifi | D0–D13, A0–A5; A0=14 | 5 V | arduino:renesas_uno:unor4wifi |
| nano_esp32 | D0–D13, A0–A7; A0=17 | 3.3 V | arduino:esp32:nano_nora |
| nano_every | D0–D13, A0–A7; A0=14 | 5 V | arduino:megaavr:nona4809 |
| nano_33_iot | D0–D13, A0–A7; A0=14 | 3.3 V | arduino:samd:nano_33_iot |
| nano_rp2040_connect | D0–D13, A0–A5 digitales; A0=14 | 3.3 V | arduino:mbed_nano:nanorp2040connect |
| mkr_wifi_1010 | D0–D14, A0–A6; A0=15 | 3.3 V | arduino:samd:mkrwifi1010 |

Todos se controlan por USB con el puente del modelo. No se implementa transporte
Wi-Fi/Bluetooth en esta versión. La radio integrada no equivale a conexión
inalámbrica con CodeGO. La carga nativa desde el navegador sigue siendo exclusiva
de Uno clásico/R3; los demás se preparan con Agente local o Arduino IDE y después
pueden conectarse por USB directo. Nano Every no tiene radio integrada.

## Implementación

- `project.js`: pines, nombres de conector, tensión, RAM, documentación y
  restricciones por perfil; los pines internos no se ofrecen como E/S externas.
- `arduino-provisioner.cjs`: núcleo y FQBN correctos, sin reutilizar el binario Uno.
- Puente 5.6.0: ramas de placa específicas antes de los genéricos ESP32/RP2040.
  Nano ESP32 conserva referencias del conector y traduce con D0/A0/etc. tanto
  en numeración Arduino como GPIO legacy. RGB interno 14–16 queda excluido.
- Exportador autónomo: constantes D/A en Nano ESP32; RAM base por modelo.
  Los ejemplos exportados se compilan con sus núcleos reales.
- Nano Every: A6/A7 digitales, sin heredar la restricción del Nano clásico.
- RP2040 Connect: 0–19 son referencias de conector Nano, no GP de Pico. A4/A5
  se acceden como digitales del RP2040; A6/A7, NINA, IMU y micrófono internos
  no se exponen como GPIO directos. No se incluye WiFiNINA ni se controla NINA.
- Palm Beat: propuesta de mapa para todos los perfiles, sin borrar asignaciones;
  dibujo, placa, tensión y nombres de pines corresponden al modelo elegido.
- USB: informa modelo, tensión, radio integrada y método real de preparación.
- HEX Uno de 3712 bytes recompilado y SHA-256 del binario/fuente regenerados.
  No se alteran proyectos privados ni circuitos del alumno.

## Validación

- `npm run check`, correcto; suite completa 547/547 sin fallos.
- `tests/boards7100.test.cjs`: ocho pruebas de mapas, tensión, RAM, destinos,
  entradas/salidas adicionales, pines ocupados, serialización, restricciones y
  exportación del Nano ESP32 con constantes de conector.
- `scripts/audit-board-mapping.cjs`: 12 perfiles más Nano ESP32 en modo legacy;
  C++ real del puente con GPIO simulado, índices 0–127, capacidades binarias,
  modo de pin, entrada, salida, parada y protección de alias. Todos correctos.
- `scripts/check-modern-boards.cjs`: 14 compilaciones reales del puente y de
  un Ladder exportado (seis placas y Nano ESP32 en ambos modos de numeración).
  Comprobaciones static_assert de cada constante D/A con el núcleo Nano real.
- `npm run check:bridge`: cinco FQBN AVR previos, correctos.
- Núcleos instalados para compilar: renesas_uno1.6.0, megaavr1.8.8, samd1.8.14,
  mbed_nano4.6.0, esp322.0.18-arduino.5 y AVR1.8.8.
- Navegador: `CODEGO_TEST_BOARDS=... verify-palm791-pins.cjs` verifica los seis
  perfiles en 1P/2P (12 recorridos): selección en E/S, altas I/Q/M, pines de
  conector, edición móvil/escritorio, ocupados y fijos protegidos, Circuito guiado,
  entrada física simulada → salida, ERROR → TP500 ms → salida, acierto de guante,
  propuesta cancelable y aplicada con verificación en el mismo puerto USB.
  Web Serial/Firmata reales, GPIO eléctrico simulado. Sin errores JS.
- Arranque offline, Worker, TOP6, versión y Novedades verificados.

No se conecta ni graba una placa real. Compilar y simular no sustituyen una
prueba eléctrica de los modelos, cables, firmware de fábrica y controladores.

Evidencia: output/boards7100-compile.log, boards7100-mapping.log,
boards7100-avr-compile.log, boards7100-uno-build.log, boards7100-focused.log,
test7100.log y check7100.log; capturas/reportes en output/playwright/.

## Fuentes primarias

- [UNO R4 WiFi / núcleo Renesas](https://github.com/arduino/ArduinoCore-renesas/tree/main/variants/UNOWIFIR4)
- [Nano ESP32: numeración oficial](https://support.arduino.cc/hc/en-us/articles/10483225565980-Select-pin-numbering-for-Nano-ESP32-in-Arduino-IDE)
- [Nano ESP32: variante oficial](https://github.com/espressif/arduino-esp32/tree/master/variants/arduino_nano_nora)
- [Nano Every / núcleo megaAVR](https://github.com/arduino/ArduinoCore-megaavr/tree/master/variants/nona4809)
- [Nano 33 IoT / núcleo SAMD](https://github.com/arduino/ArduinoCore-samd/tree/master/variants/nano_33_iot)
- [MKR WiFi 1010 / núcleo SAMD](https://github.com/arduino/ArduinoCore-samd/tree/master/variants/mkrwifi1010)
- [RP2040 Connect / variante](https://github.com/arduino/ArduinoCore-mbed/tree/main/variants/NANO_RP2040_CONNECT)

Los fuentes contrastados se conservan localmente en output/hardware-sources;
no se distribuyen esos archivos de investigación en Hosting.

## Publicación

03-11-2026: `npm run deploy` publicó study-do, Hosting `c415811b574d93b0`,
tras check y 547/547 pruebas. Se exportó con `node scripts/export-zolvek.cjs`;
copia comercial con 4/4 pruebas editoriales y build/check de 585 archivos.
Revisión visual y cuatro recorridos comerciales locales de Nano ESP32 y MKR,
1P/2P, móvil/escritorio y USB simulado, sin errores JS.

Destino principal: https://study-do.web.app/.
Versión, Novedades, Worker y recarga offline con 205 recursos correctos.
Comercial publicado con `npm run deploy`, Hosting `5899648400396d1f`, en
https://zolvek.com.mx/productos/codego-industrial/app/.

Cada URL pública supera 12 recorridos de los seis modelos en 1P/2P, con USB
simulado y sin errores JS. En Zolvek se verifican dos grupos de tres modelos;
los dos suman los mismos 12 casos. Ambas URLs superan Novedades, Worker/TOP6 y
recarga offline con 205 recursos. Comparación por HTTP: 206 archivos idénticos
por origen, nueve rutas privadas ausentes en cada uno; portada comercial HTTP 200.

Evidencias públicas:

- output/playwright/boards7100-study.log y palm791-study7100-pins.json
- output/playwright/boards7100-zolvek-a.log y boards7100-zolvek-b.log
- output/playwright/palm791-zolvek7100a-pins.json y palm791-zolvek7100b-pins.json
- output/playwright/7100-study-offline.log y 7100-zolvek-offline.log
- output/playwright/7100-study-notes.log y 7100-zolvek-notes.log
- output/7100-release-files.log

Logs locales de despliegue: output/deploy7100-study.log y
output/deploy7100-commercial.log. No publicar logs de Firebase.
Sólo Hosting study-do y su copia comercial; sin reglas ni funciones.
