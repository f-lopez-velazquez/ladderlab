# Auditoría de perfiles de placa — 03-11-2026

Versión de aplicación: 7.9.1. No se modifica la aplicación ni el firmware y no
se publica una versión nueva por esta auditoría. No se conecta ni graba hardware.

## Alcance confirmado

La compatibilidad está limitada a los seis perfiles concretos de
`public/project.js`; no representa cualquier Arduino ni cualquier placa.

| Perfil | Referencias de entrada | Referencias de salida | Pines físicos distintos | Compilación del puente con núcleo real |
| --- | ---: | ---: | ---: | --- |
| Uno R3 / ATmega328P | 18 | 18 | 18 | Arduino AVR 1.8.8: correcta |
| Nano clásico / ATmega328P | 20 | 18 | 20 | AVR 1.8.8, bootloader actual y antiguo: correcta |
| Mega 2560 | 68 | 68 | 68 | Arduino AVR 1.8.8: correcta |
| Leonardo / ATmega32U4 | 29 | 29 | 23 | Arduino AVR 1.8.8: correcta |
| ESP32 DevKit WROOM-32 | 19 | 15 | 19 | No compilado en este entorno |
| Raspberry Pi Pico RP2040 | 26 | 26 | 26 | No compilado en este entorno |

Los recuentos de entrada y salida son capacidades alternativas del mismo pin,
no cantidades sumables. Los alias A6–A11 de Leonardo no añaden conexiones físicas:
no pueden asignarse a otra variable si su correspondiente D ya está ocupado.

- Uno/Nano/Mega reservan D0/D1 para serie; sus otros pines analógicos admitidos
  pueden usarse como digitales. Nano A6/A7 sólo son entradas analógicas por
  umbral, sin pull-up ni salida.
- Leonardo usa USB nativo; D0/D1 están disponibles y los alias compartidos se
  contabilizan por conexión física única.
- ESP32 WROOM-32: se excluyen flash/serie/arranque; GPIO34/35/36/39 sólo admiten
  entrada sin pull-up. El perfil no corresponde a ESP32-S3/C3 u otras familias.
- Pico: usa números GP, no posiciones del conector; GP0/GP1 están disponibles
  mediante USB CDC y se excluyen los GPIO internos/reservados.
- Los modos efectivos se verifican contra las capacidades anunciadas por el
  firmware y mediante lectura de estado del pin. Una incompatibilidad se rechaza.
- La carga nativa desde USB directo implementada en la web prepara únicamente
  Uno clásico/R3 ATmega328P. Los otros perfiles requieren el Agente local con el
  núcleo correspondiente o cargar el puente para esa placa con Arduino IDE.
  Control en vivo requiere firmware Firmata compatible; un `.ino` autónomo
  exportado no conecta la simulación/juego al navegador.

## Validación realizada

`node scripts/audit-board-mapping.cjs` compila y ejecuta el fuente real
`LadderLabBridge.ino` con GPIO/tiempo/serie simulados bajo cada rama de placa.
Consulta el mensaje binario de capacidades, lo procesa con `FirmataSession` y
contrasta todos los índices 0–127 con el esquema de E/S. Comprueba modos,
escritura/apagado de salidas, lectura de entradas y reportes digitales/analógicos.
También valida que un pin ocupado, incluido su alias, no pueda reutilizarse.
Los seis perfiles superan el recorrido. Esta compilación nativa con `g++` no
sustituye al compilador de ESP32/RP2040 ni a una prueba eléctrica real.

`CODEGO_ARDUINO_CLI=/ruta/a/arduino-cli npm run check:bridge` compila con Arduino
AVR 1.8.8 los cinco FQBN: Uno, Nano, Nano antiguo, Mega y Leonardo. Todas las
compilaciones completan. El entorno sólo tiene instalado el núcleo AVR; no se
instalan núcleos adicionales ni se afirma compilación de ESP32/Pico.

38 pruebas dirigidas pasan en `connection`, `hardware552`,
`arduino-provisioner`, `uno-upload` y `palm791`. Comprueban protocolos,
restricciones, preparación, GPIO libre y señales propias del alumno.

Evidencias locales:

- `output/board-audit-20261103-mapping.log`
- `output/board-audit-20261103-compile.log`
- `output/board-audit-20261103-tests.log`
- `output/board-audit-20261103-cores.log`

## Fuentes y límites

Se contrasta el modelo concreto; compartir la marca o formato físico no implica
compatibilidad. [Arduino compara Uno R3 y R4](https://support.arduino.cc/hc/en-us/articles/9350551575964-What-s-the-difference-between-UNO-R3-and-UNO-R4-boards):
ATmega328P y Renesas RA4M1 son plataformas distintas.
[La familia Nano](https://store.arduino.cc/pages/nano-family) incluye procesadores
distintos; Nano Every y Nano ESP32 no usan el perfil Nano clásico.

El [núcleo oficial Mbed para Pico](https://github.com/arduino/ArduinoCore-mbed/blob/main/boards.txt)
define `ARDUINO_ARCH_RP2040` para su FQBN, concordante con la rama del puente.
Su [numeración de pines](https://github.com/arduino/ArduinoCore-mbed/blob/main/variants/RASPBERRY_PI_PICO/pins_arduino.h)
sitúa A0/A1/A2 en GP26/27/28.
La [documentación de Espressif](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html)
documenta las restricciones de GPIO del ESP32 clásico.

No se garantiza toda placa, clon, controlador USB, cable o firmware externo.
Ninguna placa física se ha probado durante esta auditoría.
