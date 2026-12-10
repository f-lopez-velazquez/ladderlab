# CodeGO Industrial 6.8.0 — validación

Revisión del 28 de octubre de 2026. Solicitud: simplificar Palm Beat, corregir
vistas combinadas, empezar muy fácil, mejorar fluidez y explicar la relación
con Ladder y Arduino. Se conserva la solución del propietario fuera de Hosting.

## Validación local

- `npm run check`: sintaxis correcta.
- `npm test`: 463/463 aprobadas; incluye progresión gradual, semillas distintas,
  secuencias manuales, todos los gestos, memoria acotada en 30 minutos y el
  controlador privado con el intérprete de producción.
- `verify-palm-claps.cjs`: 13/13 PERFECT, cero fallos con cuatro pulsadores y
  también con canales de pareja dedicados; teclado y toques CDP, cambios de
  paneles, pausa y pantalla completa; móvil 390 sin desbordamiento, cero errores JS.
- `verify-palm68.cjs`: apertura real del archivo privado desde Abrir → Disco,
  selectores con interacción nativa, paneles reales y señales de aprendizaje.
  19 rutas aprobadas, cero incidencias y cero errores JS. Reintento validado
  482 ms con semilla nueva, resultado manual 244 ms, Game Over automático
  3.6 ms hasta actualización DOM. Son mediciones Chromium local, no garantías
  universales de latencia. Ajustes se guardan después de perder y volver al menú.
  Evidencia detallada en `output/playwright/palm68-study-verification.json`.
- `verify-palm-beat.cjs`: 11 recorridos aprobados: personalización y WAV real en
  IndexedDB, descarga vacía, diagnósticos, persistencia, teclado, multitáctil,
  pausa/blur, salidas permanentemente altas bloqueadas, JSON/CSV, partida
  continua de 45 s con progresión y cero fallos, ranking ordenado y tres tamaños.
- `verify-palm-release.cjs` local: 195 recursos offline; recarga sin red y
  arranque de un programa válido con el Worker frío, sin errores JS.
- `palm-beat-owner.cjs`: referencia privada regenerada; 131 instrucciones,
  184 comprobaciones del motor aprobadas, permisos 600.
- Copia comercial: 4/4 pruebas editoriales, build, SEO de 22 páginas y
  distribución de 575 archivos aprobados antes de publicar.

La comprobación se realiza en perfiles Chromium desechables. No se conectó
Arduino físico. No se publican reglas, funciones ni una solución pública.

## Publicación

Se ejecutó `npm run deploy`, se exportó con `node scripts/export-zolvek.cjs` y
se ejecutaron las validaciones y `npm run deploy` en `../zolvek-mx`.

- `study-do`: Hosting `7b1188b8cdb3d642`.
- `zolvek-mx`: Hosting `2ff36c13196453bd`.
- `verify-release590.cjs`: 196 archivos coinciden byte a byte en cada origen;
  siete rutas privadas ausentes por origen; portada Zolvek HTTP 200.
- `verify-palm-release.cjs`: ambos orígenes HTTP 200; cabina, actividad vacía
  bloqueada, Neon 2P, recarga offline, 195 recursos y arranque offline con Worker
  y programa válido. TOP 6 del inicio verificado con ocho marcas de prueba:
  se muestran exactamente las seis mayores, ordenadas. Cero errores JavaScript.
- `verify-palm68.cjs` sobre `study-do`: 19 rutas reales aprobadas, sin incidencias
  ni errores JS; reintento 529 ms con semilla nueva. Evidencia independiente:
  `output/playwright/palm68-study-verification.json`.
- `verify-palm-claps.cjs` sobre la URL comercial: 13/13 PERFECT en cuatro
  pulsadores y 13/13 con canales de pareja; cero fallos, pausa y fullscreen
  con controles visibles, paneles reales, móvil 390 sin desbordamiento.
- El paquete USB contiene 214 archivos autorizados; no incluye la solución
  del propietario, su generador ni credenciales. Los archivos del propietario
  conservan permisos 600 fuera de las dos raíces públicas.

Enlaces comprobados: https://study-do.web.app/ y
https://zolvek.com.mx/productos/codego-industrial/app/.
Sólo se publicó Hosting. La conexión Arduino se revisó mediante sus diálogos y
el mapa real de E/S; no se conectó una placa física. Las cifras de reintento son
mediciones de los perfiles de prueba y dependen del dispositivo.
