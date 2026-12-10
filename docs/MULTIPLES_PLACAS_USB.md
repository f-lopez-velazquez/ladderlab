# Ampliar entradas y salidas con varias placas

Desde 7.12.0 existe también [Un USB + I²C](MULTIPLES_PLACAS_I2C.md) para
Uno/Nano clásicos, Mega 2560 y Leonardo. Esta guía describe el modo independiente
por USB/hub, que permanece disponible para todos los perfiles existentes.


CodeGO Industrial 7.11.1 permite entre una y ocho placas USB de sus perfiles
compatibles. Un solo programa Ladder se ejecuta en la computadora y combina
las entradas y salidas de todas. No se graba un Ladder distribuido autónomo. El proyecto conserva el límite
lógico del editor: 128 entradas y 128 salidas; ampliar GPIO no amplía el número
de direcciones %I/%Q.

## Elegir la conexión física

| Montaje | Conexión |
| --- | --- |
| Cada Arduino tiene un solo USB | Ese conector se usa para enlazarlo al equipo o al hub. No necesita otro. |
| La computadora sólo tiene un USB libre | Equipo → hub USB de datos → un cable USB por placa. |
| La computadora tiene varios USB libres | Un cable USB de datos del equipo a cada placa. |
| Se mezclan Uno/Nano/Mega u otros perfiles | Seleccionar el modelo exacto de cada placa y respetar su tensión. No unir sus positivos. |
| Varias placas/clones se llaman igual | Localizar el cable por retirada/reconexión y colocar etiquetas numeradas. |
| Hay dos USB en una placa | Usar sólo el conector que expone el puerto serie del puente con ese núcleo. |
| El equipo o navegador no ofrece USB directo | Agente local actualizado y un puerto por placa en las tarjetas. |
| Cambió el puerto después de reconectar | Buscar puertos y elegir/localizar otra vez. Sin identificación inequívoca no se reasigna por fabricante. |

El hub se conecta al equipo que ejecuta CodeGO. Un Uno/Nano como dispositivo
USB no puede coordinar un hub conectado a su propio conector con este puente.
El cable y el hub deben transmitir datos. Si un hub no alimenta de forma estable
todas las placas, usar uno con alimentación propia de acuerdo con sus límites.
Los motores y cargas conservan su alimentación y driver adecuados; las señales
se cablean al GPIO y GND de su propia placa. No se usa un enlace TX/RX o I²C para
esta ampliación y no se gastan pines adicionales en comunicación entre placas.

## Paso a paso

1. Abrir **E/S → Elegir placa y pines**. Pulsar **Añadir placa** para cada
   Arduino adicional. Poner nombres distintos (por ejemplo Mesa A y Mesa B) y
   elegir el modelo exacto. Cada placa tiene número y color de identificación.
2. En cada entrada o salida, elegir su **Placa USB** y después un **Pin físico**
   libre. El mismo D2 es válido en placas distintas. Dentro de la misma placa
   se bloquean los pines ocupados y sus alias. Seleccionar A GND o A positivo
   según el pulsador y su resistencia. Las señales virtuales quedan sin GPIO.
   Aplicar asignaciones. El cambio de placa de una variable deja su pin pendiente
   para evitar conservar accidentalmente un número de otro modelo.
3. Conectar un cable de datos por placa, al hub del equipo o directamente al
   equipo. Para identificar clones por primera vez, conectarlos de uno en uno
   y etiquetar sus cables. Abrir **Conectar USB**. USB directo solicita permiso
   de un puerto para cada tarjeta; Agente local usa **Buscar puertos** y un
   desplegable por tarjeta. Desde la web pública, permitir acceso a la red
   local si el navegador lo solicita para conectar al Agente de esa computadora.
   Si no se puede conceder, abrir la app desde http://localhost:3000. Seleccionar
   un USB distinto en cada tarjeta.
4. Pulsar **Localizar por cable** en la tarjeta que se desea reconocer. Sin un
   programa ejecutándose, retirar sólo el cable de esa placa y volverlo a
   conectar al mismo puerto. La tarjeta muestra Paso 1 y Paso 2. Si se retiró
   otra placa, indica su nombre/número; si desaparecen varias avisa que puede
   haberse retirado el hub. No altera el programa ni abre el puerto para esta
   comprobación. Cancelar conserva asignaciones. Si el sistema creó otro puerto,
   volver a elegirlo. **Descargar etiquetas** genera un HTML local para imprimir
   y colocar la misma etiqueta en placa y cable. No transmite esos datos.
5. Si falta el firmware puente, pulsar **Preparar** en su tarjeta. Confirmar
   placa y USB antes de reemplazar el programa grabado. Uno R3 puede prepararse
   con USB directo. Los demás modelos usan Agente actualizado o Arduino IDE con
   LadderLabBridge.ino y el núcleo/perfil exactos. El firmware 5.6.0 existente
   ya sirve para la red; no requiere volver a grabarlo por añadir placas.
6. Pulsar **Conectar y verificar todas**. Se comprueban firmware, capacidades
   y modos de cada pin por separado. Sólo se habilitan salidas cuando todas
   responden. Una conexión incompleta se cierra y deja el grupo detenido.
7. En **Lectura en vivo**, revisar HIGH/LOW y valor lógico. Al pulsar una entrada
   física su tarjeta muestra el pin/nombre y se resalta. El alumno puede comprobar
   qué placa recibe el pulsador sin inferirlo por el número de pin.
8. Pulsar **Simular**. Por ejemplo, %I0.0 en Placa 01 / D2 puede conducir una
   bobina %Q0.0 en Placa 02 / D8. La referencia sigue siendo una variable Ladder:
   su placa/pin son la conexión física, no un cambio en el programa.
9. Al acabar, detener el programa y desconectar desde la app antes de retirar
   cables. Si falla un USB durante la ejecución, la app detiene el motor y envía
   apagado a las placas disponibles. El puente CodeGO tiene un watchdog de dos
   segundos para órdenes de salida. Una placa sin enlace no puede confirmar su
   estado eléctrico; no se promete simultaneidad eléctrica ni disponibilidad de
   un hub/cable/driver concreto. Revisar y verificar todas, después Simular.

Los roles y GPIO se guardan en el archivo .ladder. Los permisos y objetos USB
no se guardan en el archivo ni se infieren por VID/PID de clones. Los números de
serie disponibles en el Agente se comparan para detectar un puerto reutilizado.
Si no hay identidad inequívoca, confirmar por cable. Mantener una sola pestaña
propietaria de la red, el monitor serie cerrado y el equipo encendido. Ocultar
la pestaña detiene la simulación. Para probar sin hardware, elegir explícitamente
Planta en Fuente de entradas.

## Validación disponible

La implementación se comprueba con Web Serial, Firmata, Socket.IO y motor Ladder
reales, pero con USB y electricidad simulados. Incluye dos puertos cruzados,
fallos y un anillo lógico de ocho perfiles. No se ha conectado ni programado un
Arduino o hub físico para esta versión. Ver VALIDATION_7_11_0.md.
