# Entrega 4.3 — Taller recreativo

Fecha: 6 de octubre de 2026.

## Alcance

Galería independiente en Recreativo; siete escenarios sin código Ladder ni Arduino: gato, Simon, objetivos, reflejos, carrera orbital, memoria y caja fuerte. Biblioteca básica NA/NC/TON/TOF/bobina, entradas y salidas editables, guía por escenario, propiedades de sonido/figura/efectos y tres temas. Recursos 2D vectoriales locales, sin dependencias nuevas.

Las naves y la compuerta solo simulan actuadores y sensores. El usuario programa reglas, victorias, secuencias y memoria. Simon usa secuencias fijas definidas en Ladder; no se promete generación aleatoria con este conjunto de instrucciones.

## Validación

- `npm run check`: correcto.
- `npm test`: 81 pruebas aprobadas (13 nuevas de recreativo).
- `scripts/browser/verify-arcade.cjs`: siete escenarios con cero instrucciones, paleta básica, entrada y salida sincronizadas desde planta y Ladder, notas disparadas con AudioContext activo, bloqueo de edición al simular, personalización y recarga persistente; sin errores de JavaScript.
- Vista real 1440×1000 y 390×844. Galería móvil sin desbordamiento horizontal. Tablero móvil con zoom al 60% y desplazamiento para conservar mandos utilizables.
- D2 a GND, entrada pull-up, bobina de luz y D13 probados mediante Firmata simulado. No se utilizó una placa física.
- Recarga con red bloqueada: abre los siete escenarios; petición de red de control falla. Los tres recursos arcade están en la caché de la versión 4.3.0.
- Zolvek: build de 21 páginas, distribución verificada sin archivos auxiliares de desarrollo.

## Publicación

- Firebase Hosting `study-do`: versión `94e21cb0d1740891`, mediante `npm run deploy`.
- Firebase Hosting `zolvek-mx`: versión `42364a0dea85f90d`, solo el sitio autorizado, conservando la ruta de CodeGO Industrial.
- HTML, motor, archivos recreativos y service worker publicados coinciden con sus fuentes/exportación; respuestas HTTP 200 en ambos dominios.
- Se comprobó el cambio de una instalación PWA anterior mediante **Actualizar app**, conservando el proyecto y activando la caché 4.3.0.

Capturas locales en `.playwright-mcp/arcade-*-final.png`, `arcade-gallery-mobile.png` y `arcade-signals-mobile.png`.
