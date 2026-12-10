# Validación de CodeGO Industrial 6.2.1

Fecha: 22 de octubre de 2026.

## Alcance

- Contexto ilustrado como vista inicial de «Mira el proceso».
- Planta 3D montada sólo al solicitarla y presentada como orientación espacial.
- Carrusel sin globos ni etiquetas superpuestos a la maquinaria.
- Controles manuales y temporales compactos en escritorio y móvil.
- Nueva identidad SVG CodeGO Industrial y nuevos iconos PWA 192/512.
- Versión, recursos con cache-busting, manifest, service worker y aviso PWA 6.2.1.

## Evidencia local

- `npm test`: 395/395 pruebas aprobadas.
- `scripts/browser/verify-storyboard61.cjs`: 40/40 prácticas aprobadas en Chromium.
- Responsive: P02 y P40 aprobadas a 390×844.
- Cada ficha abre en `comic`, no monta el canvas 3D antes de solicitarlo y cambia
  de escena manualmente sin desbordamiento.
- La barra del carrusel mide como máximo 44 px; la barra 3D, 50 px en escritorio
  y 74 px en móvil según la prueba automatizada.
- Inspección visual: `output/playwright/p14-context-default-clear-v621.png`,
  `output/playwright/p14-3d-controls-top-v621.png` y
  `output/playwright/codego-logo-v621.png`.

## Publicación

Publicada el 22 de octubre de 2026 sólo en Firebase Hosting, sin reglas ni
funciones:

- `study-do`: versión `f0c306b7fdb7bb0b`, verificada en
  `https://study-do.web.app/`.
- `zolvek-mx`: versión `caf40728e051390f`, verificada en
  `https://zolvek.com.mx/productos/codego-industrial/app/` después de sincronizar
  la copia comercial con `node scripts/export-zolvek.cjs`.

`scripts/verify-release590.cjs` confirmó que los 180 recursos PWA publicados
coinciden byte a byte con sus respectivas copias locales en ambos destinos, que
cuatro rutas privadas no se publicaron y que la portada de Zolvek responde HTTP
200. Chromium aprobó P14 «Brazo robótico de paletizado» en ambos dominios con el
contexto ilustrado inicial, cinco escenas, diez señales, 3D diferido y responsive.
