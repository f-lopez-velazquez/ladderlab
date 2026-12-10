# CodeGO Industrial 5.8.0 — identidad visual y movimiento de planta

Estado: **publicada el 2026-10-19 en study-do y zolvek-mx** (ver «Publicación»). Rediseño de presentación: no cambia el motor Ladder ni el de planta, el esquema `.ladder`, USB ni el firmware.

## Implementación

- **Identidad única.** `tokens.css` concentra color, tipografía (Manrope y IBM Plex Mono locales), radios, espacio, sombras y movimiento a partir de «Zolvek · Cobalt». El CSS heredado se tokenizó con un codemod y `skin.css` (última capa) unifica cabecera, pestañas, barras, diálogos, avisos, paleta y ayudas. Reglas en [DESIGN.md](../DESIGN.md).
- **Sin glifos como iconos.** Sprite SVG propio (`icons.js`, `ico()`); paleta e inserción Ladder con `LadderGeometry.symbolSvg`; fuera los emojis del simulador y del portal.
- **Arte de planta.** `plant-art.js` + `plant-art.css`: los 37 tipos del catálogo en SVG a píxeles reales con materiales compartidos, respetando el contrato geométrico del motor (carga sobre la banda, celdas del rack, `dockPort`, brazo, pallet). Se conservan los 45 ganchos de clase que usan JS y pruebas. Las imágenes `.webp` de caja/polea/motor/bomba dejan de usarse; se conservan en `public/assets` por el precaché y las verificaciones heredadas.
- **Movimiento.** `plant-motion.js` (puro) integrado en `paintMotion`: caída acelerada, esquinas redondeadas del desviador y las rampas, llegada suave al hueco, ángulos de eje sin vuelta entera, disolución de saltos discretos y variables continuas a la frecuencia de pantalla. No altera el estado del motor ni los tiempos de simulación.
- **Interfaz.** Leyendas de bandas bajo la banda (no las tapan las piezas), vista dividida con herramientas en dos filas, pie del inspector siempre visible, ayuda «i» con jerarquía de lectura, asas de redimensionado discretas, cabecera de la tabla de símbolos sin saltos de línea, sin franjas laterales de color y contraste AA en los estados auditados.
- **Portal de prácticas.** `curso.css` reescrito sobre los tokens; HTML y `portal.js` portados a sus fuentes generadoras (`scripts/course/build.cjs`, `portal.js`) y comprobados por equivalencia byte a byte.
- **Versión.** 5.8.0 en `package.json`, caché del *service worker*, parámetros `?v=`, notas de «Novedades», aviso de actualización y `scripts/verify-release580.cjs`. ZIP de materiales reconstruido con `LEEME.txt` 5.8.0 (el PDF no cambia).
- **CSS sin uso.** Poda de 121 clases sin referencias en JS/HTML/JSON (reglas y 5 `@keyframes`): −28 KB, 0 píxeles de diferencia. CSS enlazado: 261 554 → 249 800 bytes pese a añadir tokens, arte y capa de acabado.

## Validación local

- `npm run check` y **294 pruebas Node** (286 previas + 8 del director de movimiento).
- Navegador real (Chromium, localhost): `verify-visual560` (148 representaciones: 37 tipos × 4 orientaciones, cinco anchos 320–1440 px, movimiento de carga, reducción de movimiento), `verify-components570` (37 ayudas de planta + 10 Ladder, aislamiento y redimensionado por puntero y teclado), `verify-help-behavior570`, `verify-arcade556` (9 juegos, 186 pasos, 1366/390/320 px), `verify-tutorial556` (12 prácticas, 99 pasos, 50 gestos) y `verify-offline556` (12 grabaciones de prácticas y 9 de juegos sin red, precaché 5.8.0 completo). Sin errores de página.
- `verify-practices554`, `verify-practice-plant555` y `verify-practice-offline555` fallan **igual** sobre una compilación 5.7.0 de control; no son regresiones de esta entrega (sus sucesores 556 pasan).
- Regresión visual: 33 capturas deterministas (sin animaciones). Ruido entre ejecuciones idénticas: 0 %. Poda de CSS: 0 px de diferencia. Tras subir la versión sólo cambiaron las notas y la etiqueta del portal; tras ajustar contrastes, ≤ 0,031 % por captura.
- Homogeneidad medida con estilos computados en 13 estados de la interfaz (sin arte de planta), 5.7.0 → 5.8.0: colores de texto 105 → 27; fondos 156 → 115; bordes 125 → 73; radios 19 → 6; familias tipográficas 6 → 2; tamaños de letra 19 → 11; sombras 69 → 61.
- Movimiento (muestreo por cuadro de las cajas en escena real, 14 s): *pallet* 7 saltos > 20 px (máximo 48 px) → 1 (21 px); *clasificación* y *brazo* sin saltos > 20 px; ninguna escena con teletransportes > 120 px. La escena *overflow* no produjo piezas en la ventana medida y no se evalúa.
- Contraste (WCAG AA) y foco: auditoría de contraste de texto en 12 estados del simulador y en el portal (escritorio y móvil) sin fallos tras corregir cinco combinaciones sobre fondos tintados; recorrido de 40 tabulaciones con foco visible (el campo del nombre del proyecto lo indica con el borde).
- Copia comercial: exportada a un sitio temporal con `<base href>`; el arte, los iconos y los degradados se ven idénticos con la URL limpia, con consulta, con `index.html` y con *hash* (Chromium).

## Criterio de diseño y límites

Se aplicaron las pautas de Impeccable (modo «Operate»: herramienta de trabajo, no página de presentación), Emil Kowalski (movimiento ≤ 300 ms, curvas con salida fuerte, sólo `transform`/`opacity`) y Taste (coherencia, sin decoración genérica). Playwright con el Chromium del sistema validó interfaz y movimiento. **Figma MCP no está conectado** (requiere inicio de sesión de la persona usuaria); no se usó. No se ejecutaron los *scripts* de las skills ni se instalaron dependencias nuevas.

- Es un cambio de presentación; no certifica el comportamiento físico ni la seguridad industrial. No se ensayó una placa Arduino física.
- Sólo se probó en Chromium. La copia comercial usa `<base href>`: las referencias `url(#id)` del arte y los iconos `<use>` no se comprobaron en Firefox ni Safari (en esos navegadores, una URL con consulta podría comportarse distinto a la limpia).
- El isotipo `mark.svg` (verde azulado) y el acento teal del rótulo comercial «Industrial» (inyectado por `export-zolvek.cjs`) no se modificaron: son identidad de marca, no superficies de la interfaz.
- La página comercial del producto (`zolvek-mx`, ficha de CodeGO) no forma parte de esta entrega; sólo cambia la copia de la aplicación al exportarla.

## Publicación

Publicados únicamente Hosting, en el orden de `CLAUDE.md`: `npm run deploy` (study-do), exportación oficial con `scripts/export-zolvek.cjs` y, desde `../zolvek-mx`, `test:editorial`, `build` y `npm run deploy` (zolvek-mx). El primer intento de `npm run deploy` fue denegado por el clasificador de permisos del entorno; se repitió tras la instrucción explícita de la persona usuaria. Antes de exportar se respaldó la copia comercial 5.7.0 (no está en git de zolvek-mx).

- Cuatro pruebas editoriales y build comercial aprobados: 28 páginas, 21 rutas SEO y 266 archivos de distribución.
- `scripts/verify-release580.cjs`: 50 recursos por destino idénticos byte a byte al build local (incluye `tokens.css`, `skin.css`, `plant-art.css`, `icons.js`, `plant-motion.js`, fuentes y portal); `/private/*` responde HTTP 404 en ambos; la portada de Zolvek responde HTTP 200.
- En **ambos** dominios (`https://study-do.web.app/` y `https://zolvek.com.mx/productos/codego-industrial/app/`) pasaron `verify-visual560`, `-components570`, `-help-behavior570`, `-arcade556`, `-offline556` (caché `…-5.8.0` completa) y `-tutorial556` (desde `practicas/`).
- No se capturó el identificador de versión de Hosting: la CLI borra su registro al terminar con éxito. La prueba de publicación es la igualdad byte a byte y la caché del *service worker* 5.8.0 activa en vivo.
- Los usuarios con 5.7.0 instalado reciben 5.8.0 automáticamente: el nuevo `sw.js` instala la caché nueva, elimina la anterior y recarga la página.
- Respaldo íntegro de 5.7.0 para revertir: `tmp/respaldo-pre-diseno-5.7.0.tar.gz` (fuente) y `tmp/redeseno/zolvek-app-5.7.0-respaldo.tar.gz` (copia comercial 5.7.0 previa a la exportación; descomprimir sobre `../zolvek-mx/stitch/site/productos/codego-industrial/`).
