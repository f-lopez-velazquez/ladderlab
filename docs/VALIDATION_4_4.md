# CodeGO Industrial / LadderLab 4.4.1 — revisión de interfaz

Fecha: 8 de octubre de 2026 (México).

## Cambios

- Selector de señales reconstruido: categorías compatibles con la instrucción, búsqueda, filas que no se comprimen, nombre y pin legibles, creación con validación de nombres. Lista desplazable; seis tamaños comprobados, incluido 390 × 500.
- Propiedades con cabecera fija, cuerpo desplazable, controles táctiles y una sola edición del nombre principal Ladder. El selector actualiza el nombre de la referencia elegida. Escape cierra únicamente el diálogo superior.
- Configuración de pines centralizada en E/S, usando el flujo existente que verifica la configuración y conserva el puerto USB. Eliminado el cambio directo de pin que omitía ese flujo. Renombrar señales desde planta usa historial y conserva la sincronización si no cambia la configuración física.
- Audio local de interfaz para selección, conexión de terminales, simulación, confirmación y avisos. Interruptores independientes de interfaz/planta, volumen y preferencias persistentes. No necesita recursos remotos; comienza tras interacción del usuario. El audio complementa el texto; no lo sustituye.
- Nueva portada Zolvek: composición clara, esquema interactivo de software/automatización/electrónica, catálogo y proceso de trabajo. Lenguaje visual compartido en páginas comerciales y fichas de producto. Arte vectorial existente y esquema nativo; no se añadieron imágenes de stock ni dependencias.

## Evidencia

- `npm run check`: correcto.
- `npm test`: 123 aprobadas, 0 fallidas, ejecutadas por `npm run deploy`.
- `scripts/browser/verify440.cjs`: 40 señales sin compresión; seis tamaños; tipos compatibles; búsqueda; nombres compartidos; creación; rechazo de duplicados; Escape sobre diálogos apilados; cinco diálogos adicionales sin desbordamiento; audio, silencio y persistencia. Sin errores JavaScript.
- `scripts/browser/verify-site440.cjs`: inicio, catálogo, CodeGO, Industrial y NexoCesta en 360, 390, 768, 1024 y 1440 px; menús y anclas, sin desbordamiento ni errores JavaScript.
- Regresión `verify436.cjs` apuntada al servidor actual: arrastrar terminal TON→bobina, progreso del temporizador, activación y liberación de salida, doce archivos de inicio sin programa ni soluciones.
- Zolvek `npm run build`: 22 páginas comprobadas, 204 archivos de distribución, sin enlaces internos rotos ni fuentes auxiliares publicadas.
- Verificación pública: portada nueva e interacción del esquema en `zolvek.com.mx`; selector móvil y recursos de la versión nueva en ambas aplicaciones. Caché de la aplicación cargada y recarga con red bloqueada; CSS y audio servidos por el service worker. El bloqueo de red de esta sesión de navegador no cambió `navigator.onLine`, por lo que se verificó también el fallo de una petición externa y `response.fromServiceWorker()`.
- Capturas de revisión en `.playwright-mcp/`: `public-home440-mobile.png`, `public-picker440-mobile.png`, `properties440-mobile-final2.png`, `audio441-mobile.png` y las capturas por página/tamaño.

## Límites

Las comprobaciones de navegador se ejecutaron en Chromium automatizado. No equivalen a probar todos los dispositivos físicos ni todas las combinaciones de programas. No se conectó una placa física en esta revisión; la suite de hardware usa Firmata simulado. La síntesis de audio se verificó mediante estado y eventos del navegador, no mediante una medición acústica. Los doce materiales estudiantiles conservan sus contenidos de 4.3.6, sin respuestas.

## Publicación

Fuente comercial: `../zolvek-mx/stitch/site/`. Copia industrial generada por `node scripts/export-zolvek.cjs`. Sólo Firebase Hosting; no se publicaron reglas, funciones ni servicios adicionales. El crédito de Francisco López Velázquez se conserva en el sitio y en la aplicación.

- study-do: versión Hosting `5fc2f13bb24c861f`.

- zolvek-mx: versión Hosting `f62425ca455049c9`.
