# Validación 6.4.0 — piezas visibles y ayuda contextual

Fecha: 23 de octubre de 2026.

## Alcance

- Sincronización visual de las cajas que las tolvas crean durante la simulación.
- Botón `i` en cada equipo colocado y en su inspector.
- Explicación y confirmación de guardado específicas para el Rack.
- Narración separada entre instrucción y resultado comprobado en las 40 prácticas.

## Evidencia local

- `node scripts/course/build.cjs`: 40 prácticas, portal, cuaderno PDF y materiales regenerados.
- `tests/practices59.test.cjs`: las 40 soluciones privadas fueron aprobadas por los motores reales sin gritos; las variantes saboteadas fallaron; todas las demostraciones fueron finitas, completas y sin soluciones publicadas.
- Regresión P02: en la instrucción todavía no hay caja; en `Resultado · Detección de primera caja` la caja ya está visible ante la fotocélula.
- `tests/components570.test.cjs`: 39 equipos de planta y 10 instrucciones Ladder conservan lección, arte y demostración aislada.
- Chromium local: el Rack guardó capacidad `3` y mostró `0 / 3`; su `i` abrió la guía; una tolva de P02 creó un nodo visible `cargo` y el contador pasó a `1 piezas en escena`.
- `verify-practices59.cjs`: 40/40 soluciones privadas aprobadas en Chromium real. El robot de prueba mantiene los pulsadores hasta que El Supervisor confirma la estabilización, como se pide al alumno.
- `verify-storyboard61.cjs`: 40/40 fichas aprobadas; también P02 y P40 a 390×844.
- `verify-ux63.cjs`: 40 tarjetas, controles compactos, menús contextuales y avisos 3D aprobados en escritorio y móvil.
- Capturas: `output/playwright/p02-box-after.png` y `output/playwright/p02-live-dynamic-box.png`.

## Publicación

- Firebase Hosting `study-do`: versión `2685b9e68c223875`.
- Firebase Hosting comercial `zolvek-mx`: versión `836303700e3f20ba`.
- `verify-release590.cjs`: 185 recursos PWA coinciden byte a byte con cada
  distribución; cuatro rutas privadas permanecen fuera de ambos Hosting; la
  portada de Zolvek responde HTTP 200.
- `verify-ux63.cjs` y `verify-pwa631.cjs`: versión 6.4.0, 40 tarjetas,
  escritorio/móvil, menús contextuales, aviso 3D experimental, portada de
  arranque, manifiesto e icono `maskable` aprobados en ambos dominios.
- `verify-storyboard61.cjs`: P02 y P14 aprobadas en ambos dominios; P02 también
  aprobó a 390×844.
- `verify-practices59.cjs`: P02 completó sus 14 pasos y 19 s simulados en cada
  dominio público, incluida la creación y detección visible de la caja.

URLs verificadas el 23 de octubre de 2026:

- `https://study-do.web.app/`
- `https://zolvek.com.mx/productos/codego-industrial/app/`
