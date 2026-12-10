# CodeGO Industrial 6.8.1 — modalidades de Palm Beat

Una persona: dos guantes. Dos personas: cuatro guantes y puntuación cooperativa.
Se conserva una sola solución Ladder para ambas modalidades. Los cambios
visuales identifican el reparto de guantes y teclas; Aprender explica I1.4.
No se modifica la semántica del motor ni la generación de notas.

La referencia privada conserva sus 131 instrucciones y añade la explicación
al archivo y su guía. No se publica el programa resuelto.

Validación local:

- `npm run check`: sintaxis correcta.
- `npm test` dentro de `npm run deploy`: 464/464 aprobadas.
- Regresión del propietario: el mismo AST completa ambos modos, verifica
  `%I1.4`, filtra guantes inactivos y pasa las pruebas de preflight de una persona.
- `verify-palm-players.cjs`: mismo programa real y mismo proyecto; selector,
  nombres y colores, explicación, señal I1.4, 5/5 notas en 1P y 7/7 en 2P,
  cero fallos y cero errores JS. Escritorio y móvil 390 sin desbordamiento.
  Evidencia: `output/playwright/palm681-players-local.log`.
- Referencia privada regenerada: 184 comprobaciones previas del motor,
  131 instrucciones y permisos 600. Nunca se publica la solución.

Publicación sólo Hosting:

- study-do: `d68f291868924bf7`.
- zolvek-mx: `75598f4d721b6767`.
- Copia comercial exportada con el script de origen; 4/4 editoriales, build y
  distribución de 575 archivos aprobados antes de su publicación.
- Ambas URLs: HTTP 200, 196 archivos coincidentes byte a byte y siete rutas
  privadas ausentes. Portada Zolvek HTTP 200.
- Ambas URLs: recarga offline, 195 recursos, arranque con Worker sin red,
  actividad vacía bloqueada, TOP 6 del inicio ordenado. Cero errores JS.
- `verify-palm-players.cjs` en ambos orígenes: el mismo AST completa 1P (5/5)
  y 2P (7/7), sin fallos ni modificación del programa; señal I1.4 correcta,
  nombres, guantes y explicación de modalidades; móvil sin desbordamiento.
  Evidencia: `output/playwright/palm681-players-study.log` y
  `output/playwright/palm681-players-commercial.log`.

La solución permanece en private/ con permisos 600. No se conectó Arduino
físico ni se publicaron reglas, funciones o sitios adicionales.
