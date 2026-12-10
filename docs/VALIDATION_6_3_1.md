# Validación de CodeGO Industrial 6.3.1

Fecha: 23 de octubre de 2026.

## Alcance

- Reproductor de demostraciones rediseñado como barra compacta de iconos.
- Tarjetas de prácticas con acciones contenidas en escritorio y móvil.
- Aviso rojo «Experimental» en toda entrada y superficie del visor 3D.
- Menú contextual propio para Ladder, planta, prácticas, 3D, enlaces y texto.
- Arranque PWA con marca CodeGO, movimiento reducido y salida de seguridad;
  icono normal y variante `maskable` de 512 px para instalación.
- Versión, recursos con cache-busting, portal, service worker y aviso PWA 6.3.1.

## Evidencia local

- `npm run check`: sintaxis correcta.
- `npm test`: 400/400 pruebas aprobadas.
- `scripts/browser/verify-storyboard61.cjs`: 40/40 prácticas y P02/P40 a
  390×844 aprobadas en Chromium.
- `scripts/browser/verify-ux63.cjs`: 40 tarjetas contenidas en 1440×900 y
  390×844; barras de demostración sin desbordamiento; menús contextuales de
  práctica, planta, Ladder y texto; avisos 3D experimentales visibles.
- `scripts/browser/verify-pwa631.cjs`: portada completa a 390×844, marca
  cargada, manifest correcto, icono recortable accesible y taller listo antes
  de 1.8 s.
- La barra mide 30–32 px en escritorio y usa dos filas de 34 px en móvil; todos
  sus botones conservan nombre accesible y tooltip.
- Inspección visual:
  `output/playwright/practice-cards-no-overflow-v630.png`,
  `output/playwright/compact-demo-controls-v630.png`,
  `output/playwright/practice-cards-mobile-v630.png` y
  `output/playwright/3d-experimental-v630.png`; portada instalada en
  `output/playwright/pwa-splash-v631.png` y menú en
  `output/playwright/context-menu-practice-final-v630.png`.

## Publicación

- `study-do`: versión Hosting `e82faf3580fb91a0`.
- `zolvek-mx`: versión Hosting `529f5c1d57b6ed9b`.
- `verify-release590.cjs`: 185 recursos coinciden byte a byte en
  `https://study-do.web.app/` y
  `https://zolvek.com.mx/productos/codego-industrial/app/`; cuatro rutas
  privadas continúan sin publicarse y la portada de Zolvek responde HTTP 200.
- `verify-ux63.cjs` aprobó en ambas URLs las 40 tarjetas, controles de
  demostración, menús contextuales y avisos 3D en escritorio y móvil.
- `verify-pwa631.cjs` aprobó en ambas URLs el arranque, manifest, marca e icono
  `maskable` a 390×844.

Se publicó únicamente Firebase Hosting: primero `study-do`, luego la copia
comercial sincronizada con `scripts/export-zolvek.cjs` y Hosting `zolvek-mx`.
No se publicaron reglas, funciones ni sitios adicionales.
