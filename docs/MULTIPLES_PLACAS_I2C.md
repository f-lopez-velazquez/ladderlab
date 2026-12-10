# Un USB a la PC y varias placas por I²C · CodeGO 7.12.0

La PC ejecuta el Ladder. Una placa principal conecta su USB a la PC y coordina
hasta siete secundarias mediante SDA/SCL. Se conservan las referencias I/Q,
planta, señales virtuales y Palm Beat. No es ejecución autónoma ni carga de
firmware por el bus. La alternativa USB por placa/hub sigue disponible.

## Modelos admitidos en este modo

Uno clásico/R3, Nano clásico ATmega328P, Mega 2560 y Leonardo, todos de 5 V,
tanto principal como secundarias, combinables. No confundir Nano clásico con
Nano Every, Nano ESP32 o Nano 33. Los demás perfiles mantienen USB independiente;
no deben conectarse placas de 3,3 V a este bus de 5 V.

| Modelo | SDA | SCL | USB de ejecución |
| --- | --- | --- | --- |
| Uno clásico/R3 | A4 | A5 | Sólo si es principal |
| Nano clásico | A4 | A5 | Sólo si es principal |
| Mega 2560 | D20 | D21 | Sólo si es principal |
| Leonardo | D2 | D3 | Sólo si es principal |

SDA/SCL del conector dedicado son las mismas conexiones eléctricas. Usar esos
pines para el bus los reserva para todas las variables de esa placa. No se
mueven GPIO existentes automáticamente: si ya están ocupados, la interfaz pide
reasignarlos antes de aplicar. D2 de otra placa sigue siendo independiente.

## Montaje desde la interfaz

1. Con el programa detenido, abrir **E/S → Comunicación → Un USB + placas por
   I²C**. Se añade una secundaria si sólo había una placa.
2. Poner nombres reconocibles y elegir el modelo exacto de cada tarjeta. Añadir
   las placas necesarias, hasta ocho en total. La primera es la principal.
   Direcciones de secundarias 17–23 (0x11–0x17) asignadas automáticamente y
   conservadas en el .ladder. Etiquetar placa y cable con su número/rol/dirección.
3. En cada variable, elegir **placa + pin libre**. Aplicar asignaciones. Memorias,
   temporizadores y señales virtuales del juego conservan su origen sin GPIO.
4. Abrir **Conectar USB**. Preparar primero cada secundaria: desconectar bus y
   actuadores, conectar sólo esa placa temporalmente por USB, elegir el USB en
   su tarjeta y pulsar **Preparar secundaria**, con confirmación de reemplazo
   del sketch. La app carga su rol y dirección; no se edita código. Desconectar
   ese USB y repetir con la siguiente. Se puede reutilizar el mismo cable.
5. Conectar la principal a la PC, elegir su USB y pulsar **Preparar principal**.
   Dejar su USB conectado a la PC. Uno permite preparación nativa en Chrome/Edge.
   Nano/Mega/Leonardo usan el Agente actualizado o el `.ino` preparado que se
   descarga de la guía y se carga desde Arduino IDE con el modelo correcto.
6. Alimentar cada secundaria con 5 V, por ejemplo un cargador USB de 5 V que
   sólo la alimente. La principal se alimenta desde su USB de PC. Compartir GND;
   **no unir los positivos de fuentes USB distintas**. I²C no alimenta placas.
7. Con alimentación desconectada, unir SDA con SDA, SCL con SCL y GND con GND de
   todas, en paralelo. Instalar una sola pareja de resistencias de 4,7 kΩ: SDA a
   5 V y SCL a 5 V. El firmware desactiva los pull-up internos del bus. Empezar
   en protoboard, con cables cortos; este modo no está pensado para cables largos.
8. Alimentar todas. Pulsar **Conectar y verificar todas**. Para ejecutar sólo es
   necesario seleccionar el USB de la principal, a 115200 baudios (automático).
   Cada secundaria informa dirección, perfil y modos de sus GPIO. Revisar la
   actividad de entradas y pulsar **Simular**. No arranca si falta una placa.

Para volver a USB por placa, seleccionar ese modo en E/S y preparar cada placa
con el puente USB normal antes de conectarla. Un firmware de secundaria no acepta
control de GPIO por USB directo. Si se cambia dirección o rol hay que volver a
preparar esa placa por USB temporal. Nunca cargar el mismo archivo numerado a dos
secundarias: comparten modelo y la duplicación eléctrica de dirección no siempre
se puede distinguir de una sola placa. La configuración impide repetirla.

## Agente, recuperación y límites

Descargar el Agente actualizado desde la guía e iniciarlo con `npm start`.
Desde una web pública hay que conceder acceso a la red local si el navegador
lo solicita; alternativamente usar http://localhost:3000. Sólo hay un puerto
serie abierto para toda la red I²C. No abrir el monitor serie a la vez.

Un fallo de CRC, lectura, dirección, secuencia o sesión detiene el grupo; las
salidas accesibles reciben apagado y las secundarias tienen watchdog de dos
segundos sin órdenes de salida. El Ladder no se reanuda automáticamente: corregir
cableado/alimentación, conectar y verificar, y después Simular. Cambiar sólo un
GPIO o su polaridad verifica el mismo puerto USB, sin cargar firmware.

Bus a 100 kHz; consultas serializadas y confirmadas. Más placas añaden latencia;
no garantiza simultaneidad eléctrica. El antirrebote acepta 5 ms estables y
conserva una activación digital pendiente por pin hasta el siguiente sondeo.
Si ya se soltó, la web presenta un pulso lógico de 25–30 ms para que alcance un
ciclo PLC. No es un contador de pulsos rápidos: varias activaciones entre sondeos
pueden combinarse. A6/A7 del Nano clásico se consultan como entradas analógicas
con umbral lógico; no tienen captura de flancos ni pull-up interno.

La PC y la pestaña deben permanecer activas. La exportación de esta red como un
único .ino autónomo se rechaza con explicación. Las cuatro señales físicas de
guantes no identifican por sí mismas qué pareja hizo contacto: el patrón del
juego y los estados de sus pulsadores mantienen esa interpretación.

## Implementación y verificación reproducible

- `public/i2c-network.js`: router CRC-8/0x07, cola secuencial, sesiones/ACK,
  codecs por secundaria y Group compartido con USB independiente.
- `public/firmware/LadderLabBridge.ino`: rol 0 USB, 1 principal, 2 secundaria.
  Prefijos generados por `firmwarePrefix`; no se evalúa código de usuario.
- Wire utiliza mensajes de hasta 32 bytes y snapshots de 31 bytes. Timeout de
  controlador 2500 µs con recuperación y espera de ACK hasta 20 ms. Los callbacks
  de secundaria sólo copian buffers; las E/S se procesan en loop.
- Las imágenes constantes de salida se reenvían cada 250 ms, evitando saturar
  el bus con el mismo estado en cada ciclo PLC. Cambios se envían inmediatamente.
- `node scripts/build-i2c-bridge.cjs`: 14 compilaciones Arduino AVR 1.8.8;
  principal y siete direcciones Uno publicadas como HEX + manifiesto SHA-256.
  Ambos roles compilados también para Nano, Mega y Leonardo. Nunca programa USB.
- `node scripts/audit-i2c-firmware.cjs`: ejecuta el C++ real de ambos roles en
  los cuatro perfiles con GPIO/Wire simulados; comprueba CRC, errores, watchdog,
  pines reservados, polaridad, debounce, captura/consumo y consulta analógica.
- `node --test tests/i2c7120.test.cjs`: protocolo, mapa, Ladder cruzado, siete
  secundarias mixtas, fallo, Agente y manifiestos. Prueba de navegador:
  `scripts/browser/verify-i2c7120.cjs` (Web Serial, o CODEGO_I2C_AGENT=1).

Sin placas físicas conectadas durante el desarrollo. Compilar y simular no
sustituye la comprobación eléctrica del montaje real.

Referencias primarias: [Arduino Wire](https://docs.arduino.cc/learn/communication/wire/),
[Wire AVR: timeout y buffers](https://github.com/arduino/ArduinoCore-avr/blob/master/libraries/Wire/src/Wire.h),
[implementación Wire AVR](https://github.com/arduino/ArduinoCore-avr/blob/master/libraries/Wire/src/Wire.cpp).
