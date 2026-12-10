# CodeGO Industrial 6.9.0 — validación

29 de octubre de 2026. Dos programas Palm Beat separados, batería sintetizada,
presentación renovada, autoría gráfica, pulsadores simultáneos y revisión del
feedback de Sairus. No se publican datos de contacto ni las soluciones privadas.

## Evidencia local

- 120 recorridos: las 40 prácticas con 0.35, 0.9 y 1.8 s de reacción, sin fallos
  ni gritos. La referencia usa el mismo motor de Ladder y de planta.
- Los programas privados tienen 75 instrucciones (1P) y 133 (2P); completan
  sus notas y rechazan la modalidad contraria. Permisos 600.
- Chromium: multitáctil real CDP, teclado simultáneo y Multimando con ratón;
  ambas entradas activan una bobina real y se liberan al terminar.
- Chromium: Circuito guiado añade un circuito real; la secuencia musical se
  crea y persiste con colores; sin editor JSON. Nueve sonidos en AudioContext.
- Escritorio 1366 y móvil 390 sin desbordamiento; cero errores JavaScript en
  estos recorridos. `output/playwright/palm69-interaction-final.log`.

- `npm run check`: sintaxis correcta. `npm test`: 471/471 aprobadas,
  incluyendo las 40 referencias y sus variantes saboteadas, 120 recorridos
  de tiempos humanos, ambos programas privados, CTU por flanco y PCM finito.
- `verify-palm-claps.cjs`: 13/13 PERFECT sin fallos tanto con cuatro pulsadores
  como con canales de pareja dedicados; pausa/fullscreen y tres disposiciones
  reales; móvil 390 sin desbordamiento y cero errores JS.
- Cuaderno PDF regenerado y páginas 19, 20 y 26 renderizadas con Poppler:
  tablas y texto legibles, sin solapamientos. La versión contiene el marcador
  C0 en P08 y el significado correcto de sensores en P09. Catálogo, 40 demos,
  40 actividades y ZIP regenerados. Actividades Palm Beat 1P/2P vacías.

- `verify-palm-beat.cjs`: los once recorridos de integración pasan: configuración,
  WAV/IndexedDB, teclado, multitáctil, pausa, bobina sostenida rechazada,
  persistencia, JSON/CSV, infinito 45 s sin fallos, ranking y tres viewports.
- Chromium productivo study-do: multitáctil, teclado simultáneo, Multimando,
  circuito gráfico real, secuencia persistida, AudioContext y móvil aprobados.
- PWA local: 199 recursos offline, arranque del Worker sin red, TOP 6 ordenado.
- Paquete USB 6.9: 218 archivos públicos; solución y generador privados ausentes.
- Copia comercial: 4/4 editoriales, build/SEO y distribución de 579 archivos.

## Publicación verificada

Se ejecutó npm run deploy en LadderLogic, después export-zolvek.cjs y las
validaciones/editoriales/build/npm run deploy de zolvek-mx. Sólo Hosting.

- study-do `25d7f8755311981d`.
- zolvek-mx `e7201af3493f32e5`.
- Comparación byte a byte: 200 archivos coincidentes por origen y nueve
  rutas privadas ausentes. Portada Zolvek HTTP 200.
- Ambas URLs HTTP 200; 199 recursos en caché, recarga offline, preflight del
  intérprete en Worker sin red y TOP 6 de inicio ordenado. Cero errores JS.
- Origen comercial: cada programa privado completa su propia modalidad;
  1P 5/5 y 2P 7/7 sin fallos, sin modificar las redes durante la partida.
  Los AST de ambas modalidades son distintos y se comprueban por separado.
- study-do: 19 rutas de trabajo aprobadas, cero incidencias y errores JS,
  apertura real del archivo privado, señales de aprendizaje, USB, paneles,
  pausa, reinicio con semilla nueva, resultado inmediato y móvil.
- Chromium productivo: operaciones de varios pulsadores, compilación gráfica,
  secuencia de notas persistida y kit de batería, sin errores de consola.

Artefactos de evidencia: output/palm69-byte-release.log,
output/playwright/palm69-production-offline.log,
output/playwright/palm69-commercial-players.log,
output/playwright/palm69-study-routes-final.log y
output/playwright/palm69-interaction-study.log.

No se conectó Arduino físico. Los tiempos humanos simulados y las pruebas
locales no garantizan una latencia determinada en todas las placas o equipos.
