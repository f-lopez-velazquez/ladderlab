# CodeGO Industrial 5.5.4 — prácticas didácticas

## Alcance

Doce prácticas con problema concreto, 36 pistas progresivas, fallos frecuentes
y 64 pasos de resultado esperado. El reproductor SVG/HTML es ilustrativo:
no ejecuta ni corrige el Ladder del alumno ni se comunica con hardware.
No se publican soluciones. Las guías se comparten entre editor y portal.

Se corrigieron las direcciones descritas de P11/P12, la consigna TOF de P09,
el bloqueo de solicitudes de P02 y el papel del selector de vaciado de P06.
P09 incorpora caja y enlaces explícitos cinta → desviador → rampa; la referencia
privada corta todas las salidas al desactivar S1. La prueba recorre la planta.
PDF de 40 páginas y ZIP regenerados desde el mismo catálogo. La fuente del
controlador del portal es scripts/course/portal.js, sin JavaScript inline ejecutable.

## Validación local

- `npm run check`, comprobación de sintaxis del generador/controlador del curso.
- 188 pruebas Node aprobadas, incluidas 14 comprobaciones nuevas de guías y
  recorrido físico simulado de la caja P09. Sin placa conectada.
- Playwright: doce guías, 64 fases y valores de señales, pistas plegadas,
  reproducción, pausa, cierre, Escape, reducción de movimiento y proyecto intacto.
- Portal a 1366, 768, 390 y 320 px; guía en editor a 1366 y 390 px.
  Corregidos el mínimo de retícula del portal y el scroll horizontal accidental
  del cuerpo de la guía causado por la tabla E/S. La tabla conserva su propio scroll.
- Capturas en `output/playwright/practices554-*.png`; PDF renderizado con Poppler
  y revisado en páginas de introducción didáctica, tablas y juegos.
- Versionado web/cache 5.5.4; novedades y aviso de actualización alineados.
  Firmware puente sin cambios: esta mejora no requiere regrabar Arduino.

Las pruebas no certifican todas las combinaciones posibles ni instalaciones reales.
Los tiempos del reproductor están comprimidos y no sirven para medir el motor.

## Publicación

Publicados únicamente Hosting mediante los comandos del proyecto:

- study-do: `5a18003b3d64cce0`.
- zolvek-mx: `61cd4d4bfa454349`, sincronizado con export-zolvek.cjs.

Ambas aplicaciones y la portada comercial responden HTTP 200. JS/CSS de la
guía, catálogo, controlador del portal y ZIP coinciden por SHA-256 con el origen.
El ZIP contiene exactamente los doce inicios publicados sin instrucciones Ladder.
La ruta privada de carrera en Zolvek responde 404.

El mismo recorrido Playwright aprobó en los dos sitios públicos: 12 prácticas,
64 fases, cuatro anchos de portal, dos del editor, controles, reducción de
movimiento y proyecto sin modificaciones; cero excepciones JS observadas.
Zolvek aprobó 4 pruebas editoriales y su build: 28 páginas, 21 rutas SEO,
228 archivos de distribución. Cachés versionadas 5.5.4 con recursos de las guías.
