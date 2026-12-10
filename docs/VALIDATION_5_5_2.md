# Validación 5.5.2 — 17 de octubre de 2026

## Resultado y alcance

Publicada y verificada en ambos destinos, únicamente Hosting:

- `https://study-do.web.app/`, versión Hosting `7fa0f1554dddd084`.
- `https://zolvek.com.mx/productos/codego-industrial/app/`, versión Hosting `51ab53ad05c29db1`.

No hubo una placa física conectada durante estas pruebas. Esta entrega no
certifica tiempo real, seguridad industrial ni compatibilidad con cualquier
placa que comparta el nombre Arduino. Los perfiles cubren Uno R3, Nano clásico,
Mega 2560, Leonardo, ESP32 WROOM-32 y Pico RP2040; se conservan las restricciones
eléctricas, pines reservados, entradas exclusivas y capacidades del firmware.

## Correcciones comprobadas

- La vigilancia USB directa ya no llama a reparación cada tres segundos en
  conexiones sanas. Una reparación real detiene primero la ejecución y exige
  reanudar manualmente. Este defecto podía causar cortes físicos aun cuando la
  simulación se veía correcta.
- La imagen final de salidas se empaqueta una vez por puerto Firmata. No se
  transmiten estados intermedios por cada bobina del mismo puerto. Los puertos
  diferentes siguen transmitiéndose secuencialmente.
- Orden visual de circuitos y dependencias de cables compartido entre motor,
  diagnóstico y exportación. Advertencia, no prohibición, para contactos que
  leen un temporizador antes de ejecutar su bloque. Un solo reloj por scan.
- Limpieza de los 128 bits de cada banco I/Q/M; render separado del escaneo y
  aviso de retrasos sostenidos del navegador.
- Errores D14/D16 identifican A0/A2 y todas las asignaciones incompatibles.
  No se elude la validación de capacidades. Un puente antiguo de 14 pines debe
  actualizarse una vez; cambiar asignaciones compatibles no requiere grabarlo.
- Nano A6/A7 conservan lectura ADC por umbral sin modos digitales ni sobrescritura
  por reportes digitales. Leonardo evita asignar dos veces un mismo pin mediante
  sus alias y admite D0/D1 e ICSP accesibles, excluyendo LED USB internos.
- Preparación guiada, descarga del agente y comparación SHA-256 del puente antes
  de grabar. La confirmación identifica placa/puerto y advierte que sustituye el
  sketch. El proceso usa Arduino CLI, no requiere Arduino IDE.
- Descripciones de perfiles/pines y guía de señales I/Q/M/T/C; ayudas para los
  37 equipos de planta y los componentes Ladder existentes.

## Evidencia reproducible

- `npm run check`, `npm test`: 165 pruebas aprobadas.
- `npm run check:bridge`: compilación real AVR para Uno, Nano normal, Nano con
  bootloader antiguo, Mega y Leonardo. No se grabó ninguna placa. ESP32/Pico no
  se compilaron con sus núcleos en esta sesión.
- `tests/scan552.test.cjs`: 64 temporizadores, ocho semáforos con 24 TON,
  orden de ejecución, reinicio de bancos altos y equivalencia con C++ compilado.
- `tests/hardware552.test.cjs`: capacidades, alias, lecturas ADC, imagen de
  salidas, vigilancia sin cortes y errores estructurados.
- Pruebas del agente: firmware antiguo, preparación simulada, A0 disponible
  después de preparar y rechazo de un hash de puente desactualizado.
- Proyecto privado de cuatro semáforos: 120 segundos / 6.000 scans sin doble
  color ni verdes contrapuestos. Archivo no modificado ni publicado.
- `scripts/browser/verify-usb552.cjs`, Chromium con Web Serial simulado:
  TON y TOF controlan A0/A2; 7,2 segundos de vigilancia con al menos seis consultas
  de estado, sin reconfiguraciones ni apagados indebidos. Puente antiguo explica
  A0/A2 y abre preparación. Diálogo de escritorio/móvil sin desbordamiento ni
  excepciones JavaScript. No se utiliza USB físico.
- `scripts/browser/verify53.cjs` en ambos sitios públicos: novedades 5.5.2,
  pines analógicos, nueve escenarios, personalización de imágenes/audio,
  geometría de origen/meta, escritorio/móvil sin excepciones ni desbordamiento.
- `npm run package:agent` y prueba de integridad ZIP: paquete con lista explícita
  de archivos, sin proyectos privados, credenciales ni dependencias instaladas.
- Zolvek: cuatro pruebas editoriales; build y revisiones de sitio/SEO/distribución
  aprobados (28 páginas, 21 rutas SEO y 225 archivos de distribución).
- Ambos sitios: HTTP 200 y caché revalidable, HTML/SW 5.5.2; SHA-256 idéntico al
  origen para firmata.js, hardware-ux.js, project.js, ladder-engine.js, puente y
  ZIP del agente. Ruta privada del hipódromo responde 404.

## Comprobación necesaria en aula

Actualizar/reiniciar el agente local si se utiliza; Hosting no reemplaza archivos
del equipo ni firmware. Probar primero sin cargas peligrosas y revisar el orden
de secuencias antiguas que dependieran del orden de creación de instrucciones.
La lectura de estado de Firmata no mide voltaje ni detecta todos los problemas
de alimentación, cableado, interferencia o drivers de potencia. El navegador y
USB no garantizan plazos de un PLC de tiempo real. No se afirma cobertura de
todas las combinaciones posibles de programas o de todas las tarjetas existentes.
