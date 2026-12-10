# Validación 6.2.0 — procesos 3D y guías de práctica

Fecha: 22-10-2026.

## Alcance

- Registro de cargas creadas durante la simulación, incluidas las cajas de las tolvas.
- Visor Three.js r186 local, sincronizado con cuadros y narración de cada práctica.
- Pausa, recorrido temporal y vistas Perspectiva/Frente/Lateral/Planta.
- Fichas divididas en reto, proceso y consulta técnica; glosario contextual.
- Demostración 2D más compacta y contexto ilustrado opcional sin etiquetas sobre equipos.
- Catálogo, portal, starters, 40 demos, PDF y ZIP regenerados.

## Pruebas automáticas

```text
npm run check
  Sintaxis correcta.

npm test
  395 pruebas, 395 aprobadas, 0 fallidas.
```

Cada una de las 40 referencias privadas termina aprobada por El Supervisor y
cada variante saboteada provoca el fallo esperado. Todas las grabaciones tienen
cuadros finitos y una línea temporal válida. La regresión de P14 confirma al
menos dos cajas, una sujeta por el brazo y una almacenada en el rack.

La auditoría de cargas dinámicas confirma cajas visibles y movimiento en P02,
P06, P08, P12, P14, P18, P20, P22, P25, P26, P31, P34, P35, P37, P38, P39 y P40.

## Navegador real

Chromium, service worker bloqueado durante la inspección local:

- `verify-storyboard61.cjs`: 40/40 fichas con WebGL, cuatro vistas, reproducción,
  señales externas, carrusel manual y cero desbordamientos; P02 y P40 también
  aprobaron a 390×844.
- `verify-practices59.cjs --skip-live --skip-ui`: 40 demos y 754 pasos narrados
  recorridos completos en el portal.
- `verify-practices59.cjs --skip-live --skip-portal`: 40 tarjetas abiertas y
  cargadas desde la app, con Ladder inicial vacío, misma planta/E/S que la
  referencia privada y enlaces directos/responsive válidos.
- Inspección manual de P14 a 1280×720 y 390×844: la caja aparece en la pinza,
  el brazo gira hacia la banda B y no existe desbordamiento horizontal.
- Consola: 0 errores y 0 advertencias de aplicación en las vistas inspeccionadas.

Capturas locales: `output/playwright/p14-3d-box-arm-v2.png`,
`output/playwright/p14-guide-mobile-v2.png` y
`output/playwright/p14-app-modal-process-v2.png`.

## Límites honestos

El 3D representa cinemática y estados educativos; no calcula fuerzas,
colisiones robóticas, presión ni seguridad funcional certificada. Las soluciones
Ladder privadas siguen fuera de `public/`. Three.js se distribuye localmente con
su licencia y el modo Canvas permite consultar el proceso si WebGL falla.

## Publicación

- `study-do`: versión Hosting `0759100f5963577a`.
- `zolvek-mx`: versión Hosting `be9991837c0fc90e`.
- `https://study-do.web.app/`: P14 y su proceso 3D aprobados en Chromium.
- `https://zolvek.com.mx/productos/codego-industrial/app/`: P14 y su proceso 3D aprobados en Chromium.
- 180 recursos del precache comparados byte a byte con cada distribución.
- Cuatro rutas de soluciones/archivos privados comprobadas como no publicadas.
