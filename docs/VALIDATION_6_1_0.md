# Validación 6.1.0 — fichas de práctica y modelo técnico 3D

Fecha: 22 de octubre de 2026. Esta entrega cambia presentación e interacción;
no cambia el motor Ladder, la física de planta, el esquema `.ladder`, USB o firmware.

## Alcance comprobado

- Las 40 fuentes `p01.cjs`–`p40.cjs` pasan `check-practice.cjs`: cada referencia
  privada completa todos los objetivos con el motor y El Supervisor reales, sin
  gritos; cada variante saboteada incumple lo que debe detectar.
- `scripts/course/build.cjs` regeneró las 40 plantillas con Ladder vacío, demos,
  catálogo, portal, PDF y ZIP. Ninguna solución privada se incorporó a `public/`.
- `tests/industrial3d61.test.cjs` construye y proyecta las 40 plantas en perspectiva,
  frente, lateral y planta; comprueba coordenadas finitas, separación de marcadores
  y que el visor no dependa de `ComicScene`/`Scenery`.
- `npm run check && npm test`: 394 pruebas, 394 aprobadas, 0 fallos.
- `scripts/browser/verify-storyboard61.cjs`: Chromium real en escritorio y móvil;
  abre las 40 fichas, cambia de escena, exige arte sin etiquetas superpuestas,
  monta el `canvas` 3D, prueba sus cuatro cámaras y coteja todas las señales.

## Decisiones visuales

La historieta y el modelo 3D son superficies distintas. La historieta conserva
las ilustraciones narrativas y muestra las señales en el texto lateral. El modelo
usa un `canvas` ortográfico generado a partir de los objetos reales de la práctica,
agrupa señales por equipo y coloca marcadores numéricos fuera del volumen. Esto
evita que una etiqueta oculte el control que intenta explicar.

La ficha queda limitada a 920 px y 88 dVH en escritorio, conserva las acciones
principales y usa una sola columna a 700 px o menos. El carrusel no avanza solo:
el alumno usa el selector «Cambiar escena», Anterior/Siguiente o las flechas.

## Límites

El modelo 3D es una representación didáctica ortográfica, no un cálculo de
colisiones, fuerzas, dimensiones de fabricación o seguridad industrial. Las
pruebas demuestran los recorridos definidos de las 40 prácticas, no todas las
combinaciones que un usuario podría construir ni hardware físico.

## Publicación

- `https://study-do.web.app`: Hosting `58759cfcc31a7701`.
- `https://zolvek.com.mx/productos/codego-industrial/app/`: Hosting
  `c2907eb11d00eb63` del sitio `zolvek-mx`.
- En ambos dominios, P02 y P40 aprobaron la ficha, todas sus señales, cuatro
  vistas 3D y responsive 390×844 en Chromium productivo.
- Los 177 recursos del precache coinciden byte a byte con su distribución local;
  cuatro rutas de soluciones o fuentes privadas no se publicaron.
