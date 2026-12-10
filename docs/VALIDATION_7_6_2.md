# Validación 7.6.2 — scroll del monitor E/S inferior

## Corrección

Reproducido en Chromium a 1366×768, vista triple y Todas las señales: el panel
medía 180 px y la tabla 1197 px, pero su scrollHeight era igual a clientHeight.
La rueda dejaba scrollTop=0; el contenedor exterior recortaba la tabla.

El contenido interno nativo de details no repartía altura con el flex del
panel. Se acota un cuerpo interior desde el summary hasta la base, con filtros
fijos y una tabla flex desplazable. Se conserva el encabezado sticky, se
contiene el overscroll y se añade foco/nombre accesible para usar teclado.
La tabla estrecha puede desplazarse horizontalmente sin desbordar la página.
En las vistas combinadas estrechas se reproducía también una superposición
del dialog del juego sobre el summary y los filtros. isolation:isolate en el
panel del juego contiene sus capas y conserva accesible todo el monitor E/S.
No hay listeners de scroll, motores/dependencias nuevos ni cambios al programa
Ladder, los archivos privados o las señales físicas/virtuales.

## Comprobaciones

- verify-palm762-scroll local: las siete vistas a 320, 390, 768 y 1366 px.
  Rueda real hasta la última fila y encabezado sticky en las 28 combinaciones;
  PageDown con foco en la región a 768/1366; gestos táctiles CDP y desplazamiento
  horizontal a 320/390. Filtros y summary accesibles sin superposición del juego,
  plegado/reapertura y pantalla completa conservando la vista. Cero errores JS.
  Se separan los gestos para no mezclar animaciones nativas de teclado, rueda y
  tacto. La emulación móvil se abre en contextos independientes por tamaño.
- Capturas revisadas a 320/390/1366 y generadas también a 768 px.
- npm run check: sintaxis correcta. verify-release-notes local: versión 7.6.2,
  parpadeo hasta abrir, estado leído tras recargar, contenido nuevo y móvil con
  movimiento reducido, sin errores JS. Se conserva el agradecimiento a Sairus.

## Publicación

- study-do: Hosting `4fba9280ae683fda`. npm run deploy completó check,
  498/498 pruebas Node y empaquetado USB antes de publicar sólo Hosting.
- Exportación comercial posterior; 4/4 editoriales y build (581 archivos).
  verify-palm762-scroll sobre la copia local 3017, móvil/escritorio, aprobado
  antes de publicar. Hosting zolvek-mx `c9495d0a58147f72`.
- El recorrido completo verify-palm762-scroll aprobó en ambas URLs productivas:
  siete vistas × cuatro tamaños, rueda hasta la última fila, cabeceras/filtros,
  PageDown, tacto y desplazamiento horizontal móvil, plegado y fullscreen sin
  cambiar la vista. Cero errores JS.
- verify-release590: HTTP 200 y 202 archivos byte a byte por origen; nueve
  rutas privadas ausentes por origen. Portada https://zolvek.com.mx: HTTP 200.
- verify-palm-release en ambas webs: 7.6.2, recarga offline con 201 recursos,
  Worker offline, Ladder vacío bloqueado y TOP 6 ordenado; cero errores JS.
- verify-release-notes en ambos destinos: aviso hasta abrir, leído conservado,
  cambios nuevos, móvil y movimiento reducido aprobados. Sairus conservado.
- Los .ladder privados 1P/2P no se modificaron y conservan permisos 600.

Evidencias locales: output/palm762-deploy-{study,commercial}.log (no compartir
sin filtrar: incluyen metadatos de la cuenta Firebase), output/palm762-live-bytes.log,
output/playwright/palm762-scroll-{local-final,commercial-local,live-study,
live-commercial}.log, palm762-news-{local,live-study,live-commercial}.log,
palm762-offline-live.log y capturas palm762-scroll-{320,390,768,1366}.png.
Los registros temporales de diagnóstico conservan las dificultades de la prueba
al mezclar gestos nativos; los recorridos finales separados están aprobados.
