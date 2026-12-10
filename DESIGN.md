# CodeGO Industrial · sistema de diseño (5.8)

Identidad heredada de **Zolvek · Cobalt** (`../zolvek-mx/design-system/COLOR_AND_MOTION.md`): grafito, blanco frío y cobalto. No crear identidades por producto. Registro: herramienta de trabajo ([PRODUCT.md](PRODUCT.md)).

## Capas de CSS (orden de carga en `public/index.html`)
| Orden | Archivo | Responsabilidad |
|---|---|---|
| 1 | `tokens.css` | **Única fuente** de color, tipografía, radios, espacio, sombras y movimiento. Incluye alias de compatibilidad de las hojas antiguas (`--green`→cobalto, `--ink`, `--line`…); no añadir variables nuevas con esos nombres. |
| 2–11 | `style, plant-editor, studio, industrial, io-games, arcade, variables, polish, dialogs, engineering, machines` | CSS heredado, tokenizado. Reglas de dibujo antiguas de la planta ya podadas. |
| 12 | `practice-guide.css`, `plant-art.css` | Guía de práctica; variables y movimiento del arte de planta 5.8. |
| 13 | `skin.css` | **Última capa**: superficies del navegador, iconos, botones del chrome, cabecera, pestañas, diálogos, toasts, paleta y símbolos Ladder, ayuda «i». Secciones numeradas 0–24; añadir al final, no reabrir. |

| 14 | `mobile.css` (+ `mobile.js`) | **Carcasa de teléfono 6.0.** Sólo actúa con `html.is-mobile` (ancho ≤ 760 px, o alto ≤ 500 px con puntero táctil): barra inferior de pulgar (Planta, Ladder, Simular, Prácticas, Más), hoja «Más», Supervisor plegable, biblioteca como hoja inferior, diálogos a pantalla completa, barra de acciones de la selección (sustituye Supr, R y Ctrl C/V) y pellizco para acercar. Las reglas van siempre con prefijo `html.is-mobile`; los elementos del móvil no existen en escritorio. En horizontal (`is-short`) la barra pasa a riel lateral. Prueba: `verify-mobile60.cjs`. |

`workbench.css` existe pero **no se enlaza** (ni en `index.html` ni en `sw.js`, tampoco en 5.7.0); lo vivo de biblioteca y asas está en `studio.css`/`skin.css`.
El portal `public/practicas/` usa `tokens.css` + `curso.css`; su HTML y `portal.js` **se generan** desde `scripts/course/build.cjs` y `scripts/course/portal.js`.

## Tokens esenciales
- **Color.** Neutros fríos `--n-0…950`; cobalto `--accent-50…700` (`--accent-on-dark` sobre `#101B30`); estados `--ok/--warn/--fault` (+`-bg/-ink/-line`); fluido `--fluid`. Acento ≤ 10 % de la pantalla; neutros tintados, nunca gris puro.
- **Tipografía.** Manrope (UI, local, 400–800) e IBM Plex Mono (direcciones, telemetría, código). Escala fija `--fs-2xs…5xl` = 10, 11, 12, 13, 14, 16, 18, 20, 24, 28 px. Cifras tabulares globales.
- **Forma.** Radios `--r-xs 3 / sm 6 / md 10 / pill`. Bordes de 1 px; **sin franjas laterales de color mayores de 1 px**. Elevación `--sh-1…3` con sombra tintada.
- **Movimiento.** `--ease-out cubic-bezier(.23,1,.32,1)` por defecto; `--dur-1…4` = 100/150/220/300 ms (la interfaz nunca pasa de 300 ms). Sólo `transform` y `opacity`. `prefers-reduced-motion` desactiva animaciones y transiciones.

## Reglas de interfaz
1. **Sin emojis ni glifos Unicode como iconos.** Sprite propio `public/icons.js`: `ico("play")` devuelve `<svg class="i">`; `window.LadderIcons.names` lista los nombres. Los iconos son decorativos: el nombre accesible lo da el texto o `aria-label`.
2. **Símbolos Ladder vectoriales:** `LadderGeometry.symbolSvg(tipo)` (paleta e inserción) comparte el trazo con el lienzo.
3. Sin «kicker» sobre títulos salvo insignia de práctica y notas de versión. Sin tarjetas anidadas ni botones-icono con texto implícito.
4. Foco visible (`--focus`), objetivos de pulsación ≥ 28 px de alto en barras, estados deshabilitados con texto legible.
5. Ayuda solo con el botón «i»; nada de paneles grandes permanentes ni *hover* sobre el Ladder.
6. Modo oscuro sólo donde ya existe (cabecera, Recreativo, portal): se resuelve con `--z-panel*` y `--accent-on-dark`.

## Arte de planta (`plant-art.js`, `plant-art.css`)
- Elevación ortográfica 2D, luz arriba-izquierda, **SVG en píxeles reales** (no se deforma al redimensionar). Materiales compartidos en un único `<defs id="plant-defs">` (`pa-steel-v`, `pa-cyl-h`, `pa-fluid-v`, `pa-hazard`…); las escenas en *shadow DOM* reciben `LadderArt.defs()` y `:root, :host` para las variables `--pa-*`.
- API: `LadderArt.graphic(objeto)`, `.icon(tipo)`, `.defs()`. Cada tipo devuelve `<div class="machine-v58 machine-TIPO" data-art-version="5.8">`. Los 37 tipos del catálogo usan arte propio; un tipo desconocido cae en un módulo neutro.
- **Contrato geométrico con el motor** (no inventar coordenadas): la carga se apoya en el borde superior de la banda; las celdas del rack siguen `placeCargo`; los puertos salen de `LadderPlant.dockPort`; el brazo apunta a 0,65 × ancho; el pallet se eleva `alto − 40`; el desviador parte de su puerto de entrada con dos ramales rectos.
- **Ganchos** que JS y pruebas esperan (45 clases, p. ej. `belt-roller`, `tank-liquid`, `rack-cell.filled`, `limit-switch`, `physical-control`, `dock-port`, `motor-shaft-rotator`, `hall-call-btn`). Mantenerlos al modificar el arte; la prueba `components570` y `verify-visual560` los comprueban.
- Estado y movimiento llegan por **variables CSS por objeto** (`--shaft-angle`, `--flow-offset`, `--travel-position`, `--door-pos`…) y clases (`light-red`, `limit-active`…). El arte no calcula física.

## Dirección de movimiento (`plant-motion.js`, integrado en `plant-editor.js`)
Módulo **puro** de presentación: nunca cambia el estado del motor (`plant-engine.js`, ciclo de 20 ms). Entre ciclos, `paintMotion` (rAF) interpola variables continuas, desenvuelve ángulos del eje (`unwrap`), disuelve saltos discretos con un desfase que decae en ~110 ms (`decay`) y recorre las transferencias con `transitPose`: esquinas redondeadas (filete ≤ 14 px), caída acelerada, llegada suave al hueco e inclinación en rampas. Cubierto por `tests/plant-motion58.test.cjs`.

## Cómo verificar un cambio visual
1. `npm run check && npm test`.
2. Navegador real con Playwright (Chromium del sistema): `scripts/browser/verify-visual560, -components570, -help-behavior570, -arcade556` y `-tutorial556` (esta, desde `/practicas/`).
3. Regresión de píxeles al tocar CSS: capturas deterministas antes/después y diferencia por imagen (herramientas en `tmp/redeseno/herramientas/`, no se publican). El ruido entre ejecuciones idénticas es 0 %.
4. Movimiento: auditor por cuadro de saltos de cajas y trazado de trayectorias (mismas herramientas).
5. Revisar 1440, 1024, 768, 390 y 320 px, y movimiento reducido. En teléfono, `scripts/browser/verify-mobile60.cjs` toca de verdad (CDP): vistas, hoja «Más», biblioteca, pellizco, desplazamiento, Ladder con cables por toque y acciones de selección.
