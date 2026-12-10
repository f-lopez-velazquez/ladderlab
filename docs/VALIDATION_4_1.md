# Validación 4.1 · conexión, modos, rieles y PWA

## Alcance y evidencia

58 pruebas Node aprobadas. Sintaxis JS y diff sin errores de formato. Pruebas en Linux/Chromium; no se abrió ningún dispositivo USB físico.

- Firmata: respuesta nueva de PIN_STATE_QUERY para cada pin, modos correctos, rechazo de modos incorrectos y tiempo agotado. Una tabla vacía sigue exigiendo una respuesta nueva de firmware.
- Agente con SerialPort simulado CH340: configuración, lectura de salida confirmada a 1, exclusión de otra pestaña, watchdog y desconexión.
- Web Serial simulado mediante ReadableStream/WritableStream: sin respuesta a 57600, reapertura del mismo dispositivo a 115200, verificación correcta y control habilitado. Nunca se probaron puertos reales. Pérdida de respuestas durante ejecución: se detiene y desconecta dentro de la siguiente comprobación, sin reanudar.
- Firma de firmware autónomo reconocida entre paquetes fragmentados; no se confunde con handshake Firmata. Exportar/reabrir conserva la firma; cambiar la lógica la modifica. La interfaz mostró programa grabado coincidente al recibir la firma por el transporte simulado.
- Perfiles con GPIO dispersos: se excluyen pines ESP32 no expuestos/reservados; 34/35/36/39 no admiten salidas. Pico admite GP0. Selector visual revisado con ESP32.
- Fuente mixta: NA/sensores usan OR entre planta y placa; NC/emergencia/protección usan AND. Una pulsación virtual no invalida un paro físico abierto.
- Contacto Ladder acciona el pulsador de planta y Q0.0; salidas seriales observadas en el agente simulado. Ratón/teclado y edición bloqueada durante simulación. Se comparó geometría completa y cableado antes/después de doble clic, Supr e intento de edición: sin cambio. Los estados de E/S sí cambian durante la ejecución.
- Arrastre del riel derecho de 976 a 831 px. Dos rieles continuos sin botones de conexión prefijados. Fondos y parámetros de imagen interactiva conservados por normalización.
- Imagen PNG configurada mediante radios: señal I0.0, giro e iluminación. Pulsar Marcha produjo iluminación y unos 45 grados de giro en 0.5 s; no altera las coordenadas guardadas.
- PWA: precarga completa y control por Service Worker. Tras detener el servidor local, `/api/health` deja de estar disponible, pero recargar abre la app, gráficos completos y permite Simular. La emulación de red por CDP se restablece al navegar en este entorno; la evidencia de apertura offline se hizo apagando realmente el servidor de prueba. No se simula soporte universal de instalación ni USB.
- Pantallas 1280×620 y 390×844, sin desbordamiento horizontal de página. Diálogo USB móvil de 360 px con acciones accesibles y scroll interior. Sin excepciones JavaScript en los recorridos indicados; las peticiones deliberadas al servidor apagado fallan como corresponde.

## Compilación Arduino CLI

Firmware autónomo con anuncio de firma, Uno: 2256 bytes flash, 320 bytes RAM. Puente USB LadderLab: compilado para Uno, Nano, Mega y Leonardo. Tras restringir las capacidades AVR a los pines digitales de sus perfiles, se repitió la compilación: Uno/Nano 2960 bytes flash y 251 RAM; Mega 3682/331; Leonardo 5116/216. No se realizó carga ni prueba eléctrica.

ESP32 WROOM y Raspberry Pi Pico tienen perfiles y ramas del puente implementados, pero no se instalaron sus cores ni se compiló/probó hardware de esas familias. No se implementa GPIO nativo de una Raspberry Pi con Linux; puede alojar el agente que controla una placa USB.

## Límites del feedback

La verificación de pines es el estado que devuelve el firmware, no una medición eléctrica independiente. Ante pérdida de respuesta no se afirma que las salidas físicas estén apagadas; la app solicita 0 y detiene su ejecución. El puente incluido tiene watchdog de dos segundos, StandardFirmata no se asume equivalente en este aspecto.

La firma identifica el firmware exportado que está ejecutándose; no demuestra montaje correcto ni funcionamiento de bibliotecas añadidas. El .ino se carga con Arduino IDE/CLI, no por el mero acto de descargar. Firmware autónomo y control Firmata en vivo son alternativas.

## Publicación

Publicado con `npm run deploy` en https://study-do.web.app. Revisión final 4.1.1, versión Hosting `6cab6103d75b1b12`, 4 de octubre de 2026, 21:39:41 UTC. El comando ejecutó de nuevo las 58 pruebas: aprobadas.

Comprobación pública HTTP 200 y SHA-256 coincidente para HTML, Service Worker, editor de planta, conexión, interacción, manifiesto y firmware puente. La interfaz pública mostró seis perfiles, el asistente USB y ningún punto prefijado en los rieles. Simular deshabilitó creación/edición.

Se verificó una actualización real de la PWA publicada: 4.1.0 → botón Actualizar app → 4.1.1. Después de recargar quedó solamente `ladderlab-4.1.1` en caché, todos los scripts versionados y el indicador Disponible sin Internet. El ajuste final evita duplicar la rotación inicial de imágenes: una imagen a 30° conserva 30° en el contenedor y 0° adicional cuando está inactiva. Sin excepciones JavaScript en estas comprobaciones.
