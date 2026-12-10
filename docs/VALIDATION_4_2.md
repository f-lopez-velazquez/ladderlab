# Validación 4.2 — 4 de octubre de 2026

## Alcance comprobado

- `npm run check`: sintaxis JavaScript de servidor y módulos públicos.
- `npm test`: 65 pruebas; motor, grafo, procesos, protocolo y agente con SerialPort simulado. Nuevas pruebas de pull-up/inversión con informes crudos, CTU/CTD/flancos/reset/saturación, conservación de conexión al parar, ESP32 sin pull-up en GPIO de solo entrada, escenarios recreativos, victoria/ocupación/pulsaciones simultáneas y secuencia de colores.
- Navegador Chromium, `scripts/browser/verify42.cjs`: Web Serial simulado mediante streams y respuestas Firmata. D2 LOW activa `%I0.0`, representación en planta/Ladder, `%Q0.0` y orden D13 HIGH; un contacto Ladder produce la misma salida; mantener pulsado cuenta una sola vez. Tres ciclos detener/reanudar mantienen el puerto abierto y el mapeo. Una verificación perdida se recupera manteniendo la ejecución detenida; dos pérdidas cierran la sesión. Sin excepciones de aplicación en esta prueba.
- Agente local con adaptador simulado: conexión y verificación, lectura HIGH → lógico 0 con pull-up, controles de planta → salida, parada y reinicio sin cerrar puerto, propiedad exclusiva y watchdog.
- UI: partida de gato completa con ratón, victoria X y cinco jugadas; propiedades CTU con objetivo y reinicio; rieles en X=410 y X=460, aunque los símbolos estén fuera. Diálogo USB a 390×844 dentro del viewport y sin desbordamiento horizontal del documento.

- PWA 4.2.0: 33 recursos precargados. Se detuvo el servidor de pruebas, se recargó la web desde el Service Worker y se pulsó la tecla: C0=1 con `/api/health` inaccesible. La edición/simulación local siguió disponible.

## Firmware compilado

Arduino CLI + núcleo Arduino AVR 1.8.8. El puente 4.2 compila para Uno, Nano clásico, Mega 2560 y Leonardo. Los tres escenarios exportados compilan para Uno; en los juegos se asignaron entradas/salidas de prueba para evitar optimizar toda la lógica como constantes. El contador D2/D13 utiliza INPUT_PULLUP y lectura invertida. No se grabó ninguna placa física.

| Puente | Flash | RAM estática |
| --- | ---: | ---: |
| Uno | 2998 B | 251 B |
| Nano clásico | 2998 B | 251 B |
| Mega | 3722 B | 331 B |
| Leonardo | 5158 B | 216 B |

Las compilaciones usan directorios de build separados: Arduino CLI reutiliza el mismo directorio para un sketch y no admite compilar ese sketch para distintas placas simultáneamente sobre la misma caché.

## Límites

La prueba no incluye el Arduino ni el cableado del usuario. ESP32/Pico conservan soporte de código y perfiles, sin compilación ni prueba física en esta entrega. El estado de salida comunicado por Firmata no mide voltaje real. Los contadores detectan flancos lógicos; no implementan filtrado de rebote mecánico. El navegador de pruebas reportó un error de dispositivo WebAudio: la síntesis está implementada, pero no se confirmó sonido audible en este entorno.

La secuencia de colores es fija y editable; no es un Simon aleatorio. El gato bloquea pulsaciones simultáneas, casillas ocupadas y jugadas tras victoria. Nueve casillas ocupadas impiden nuevas jugadas; el marcador permite ver el empate, sin indicador adicional específico.

## Publicación

`npm run deploy` terminó correctamente en Firebase Hosting **study-do**. Versión Hosting `32a6f8dcf4d8922d`, publicada el 2026-10-04 a las 22:32:43 UTC.

Se verificó https://study-do.web.app: HTML, Service Worker, codec Firmata, guía USB, estilos recreativos, escenarios y firmware responden HTTP 200 y coinciden byte a byte con los archivos locales. El navegador tenía 4.1.1 en caché: **Actualizar app** activó 4.2.0 y eliminó la caché anterior. En el sitio publicado, una pulsación elevó C0 a 1; la biblioteca registra 30 tipos y el diálogo muestra la guía Uno/pull-up y USB directo como opción predeterminada compatible.


## Corrección 4.2.1 y Zolvek

El cambio de mapeo ya no llama a desconectar. Configura/verifica el puerto existente y restaura el mapeo previo si falla. Prueba navegador: D2→D3, modo 11 confirmado, `closed=0`; duplicado rechazado sin pérdida de conexión. Agente probado con cambio de pin y perfil Uno→Nano en la misma sesión. 65 pruebas pasan.

Publicado en study-do (`1fb17c6781d4e0c9`) y como CodeGO Industrial en zolvek.com.mx (`d328d0774303b900`). Verificación de navegación, cabeceras, PWA aislada y Web Serial simulado también en el dominio público.
