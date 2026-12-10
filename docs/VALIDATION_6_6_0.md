# CodeGO Industrial 6.6.0 — Palm Beat

Fecha de entrega: 27 de octubre de 2026 (America/Mexico_City).

Palm Beat se integra en Recreativo con Ladder vacío. El modo predeterminado es
infinito: motivos de dos compases repetidos tres veces, variación sincopada,
BPM +12 por ronda hasta 220 y aumento de acordes, velocidad y precisión. La
memoria conserva sólo notas recientes y próximas. El TOP 6 muestra una sola
categoría comparable; los demás registros siguen disponibles para exportar.

## Integración y autenticidad

El intérprete, los contactos, temporizadores, contadores, firmware y esquema
`.ladder` mantienen su semántica. El adaptador publica guantes/detectores/estado
antes del scan y observa salidas después. Un punto necesita flanco nuevo, salida
previamente baja, guantes exactos recién pulsados, ventana, listo y confirmación
de reinicio. La prueba previa ejecuta el Ladder del alumno en otra instancia
del mismo motor y observa salidas sin los filtros del árbitro: detector ausente,
ventana cerrada, guantes extra/faltantes/mantenidos y respuestas repetidas.

La cabina funciona con teclado, mandos de pantalla y la imagen física del puente
Firmata existente. Pausa conserva memoria y reloj; paro del motor/USB exige
reiniciar. Los recursos grandes permanecen en IndexedDB de cada origen, y las
preferencias viajan en el `.ladder`. El ranking es local. Profesor/alumno son
vistas de trabajo locales; no se inventa una contraseña de administración.

## Validación local

- `npm run check`: sintaxis correcta.
- `npm test`: **445/445**, cero fallos.
- 25 pruebas de reglas Palm Beat con `LadderEngine` real y 10 de medios.
- Generación determinista de 30 minutos con uno/dos jugadores, notas acotadas,
  separaciones válidas, motivos repetidos y giros. Referencia real supera 90 s
  cruzando etapas. Ladder vacío, HIGH permanente y respuestas ciegas fallan.
- Chromium: galería, personalización, audio WAV real/archivo inválido, IndexedDB,
  `.ladder`, diagnóstico, partida con eventos de teclado y toques CDP, acordes,
  pausa/foco, exportación/importación JSON/CSV, ranking y movimiento reducido.
- Partida infinita Chromium: más de 42 s frente al antiguo límite de 4 s;
  ronda 5, 220 BPM, 137 aciertos, cero fallos, memoria acotada. Se termina y guarda
  mediante una acción del jugador. TOP 6: seis filas en orden descendente.
- Vistas 1366×768, 1920×1080, 768×1024 y 390×844; recarga/arranque offline con
  192 recursos precargados; cero errores JavaScript del recorrido.
- Zolvek: 4/4 pruebas editoriales, build aprobado, SEO de 22 páginas y distribución
  de 572 archivos validada.

Comandos reproducibles:

```sh
npm run check
npm test
NODE_PATH=/ruta/a/playwright-core node scripts/browser/verify-palm-beat.cjs http://localhost:3100/
NODE_PATH=/ruta/a/playwright-core node scripts/browser/verify-palm-release.cjs
node scripts/verify-release590.cjs
```

Evidencia: `output/playwright/palmbeat-verification.json`, capturas
`palmbeat-home.png`, `palmbeat-endless.png`, `palmbeat-neon.png`, `palmbeat-top6.png`
y `palmbeat-mobile.png`. Participantes y récords de las capturas son datos de
prueba; el programa de referencia permanece fuera de `public/`.

## Publicación

- `npm run deploy`: Hosting **study-do**, versión `b989da40cd7768ee`.
- `node scripts/export-zolvek.cjs`, validaciones comerciales y `npm run deploy`:
  Hosting **zolvek-mx**, versión `3052f14b277157b1`.
- Sólo Hosting. No se publicaron reglas, funciones ni sitios adicionales.
- Verificación HTTP inicial de study-do: 200, interfaz/modelo 6.6.0 disponibles.
- Ambas URLs públicas devolvieron HTTP 200 y aprobaron el recorrido Chromium:
  Recreativo → Palm Beat, modo infinito predeterminado, Ladder vacío bloqueado,
  Neon con dos jugadores y recarga offline. 192 recursos en caché por origen;
  cero errores JavaScript.
- `scripts/verify-release590.cjs`: 193 archivos coinciden byte a byte con cada
  destino; cuatro rutas privadas permanecen fuera de Hosting en cada uno.
  `https://zolvek.com.mx/` devuelve HTTP 200.
- Evidencia pública: `output/playwright/palmbeat-live-verification.json` y
  `palmbeat-live-0.png` / `palmbeat-live-1.png`.

## Límites

No se conectó Arduino físico durante esta entrega. Firmata y su integración de
E/S están probados con transporte simulado. La calibración no es una medida
certificada de USB/audio. El sintetizador es propio; no se incluyeron canciones
comerciales. Música importada requiere BPM y desplazamiento manuales; el bucle
usa compases completos y cambia tempo/altura al acelerar. El árbitro verifica
conducta observada, no constituye una prueba formal de cualquier programa ni
un sistema competitivo protegido contra manipular el navegador.
