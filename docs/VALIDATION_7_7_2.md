# CodeGO Industrial 7.7.2 — Movimiento de símbolos Ladder

## Causa y corrección

Los archivos Palm privados sitúan pulsador y detector en x80/x190, separados
110 px, con símbolos de100×72. `validPlacement()` revisaba todo el plano y
rechazaba cualquier pareja a menos de112 px en X y80 px en Y. Por ello mover
una bobina lejana devolvía su posición por una pareja de contactos que no se
había movido. La captura del usuario coincide con este caso; no es un bloqueo
por modo RUN ni una restricción de Palm Beat.

Se añade al contrato de geometría la intersección de los rectángulos100×72 y
la validación de un grupo frente al resto del plano. CanvasSelection entrega
los elementos realmente movidos en arrastre y teclado. Una superposición real
contra otra pieza se rechaza y restaura la posición; una separación110 px ya
no es una falsa colisión. El grupo mantiene su distribución interna, incluida
geometría importada que el usuario necesita recolocar. Conflictos entre piezas
que no se mueven no bloquean el resto del editor. Insertar usa la misma geometría.

No se cambian conexiones, referencias, tabla de verdad, pines, firmware o juego.
Los archivos privados no se reescriben. Una bobina desconectada sigue así al
moverla; no se inventa cableado. No hay dependencias nuevas.

## Comprobación local

- `node --test tests/geometry.test.cjs tests/ladder-placement772.test.cjs`:10/10.
  Bordes exactos, separación110, colisión real, grupo e intersección heredada
  independiente. Los tests existentes conservan rutas y tabla de verdad.
- `verify-ladder772-move.cjs`: abre copias de los .ladder privados1P/2P en un
  contexto descartable. Arrastra la bobina de1000 a350 sin mover los contactos
  x80/x190, deshace/rehace, mueve con flechas, rechaza arrastre a220, prueba
  zoom100/80/150 y Shift+grupo. Cables y mapeo conservados. Autoguardado/recarga
  mantienen posiciones y topología; la validación exhaustiva real de Palm pasa.
  Después desconecta la bobina en la copia y verifica que siga siendo editable
  sin reconectarla. Cero errores JS. Capturas1884 y390 px.
- La normalización asigna IDs nuevos al reabrir: la prueba compara cables por
  referencias eléctricas y posiciones por elemento, no por IDs temporales.
  La tabla de mapeo se compara sin su campo de estado transitorio.
- `npm run check`: correcto. Novedades conserva el agradecimiento a Sairus.

Evidencia: `output/ladder772-geometry.log`,
`output/playwright/ladder772-local.{log,json}` y capturas
`ladder772-local-{1p,2p}-{moved,mobile}.png`.

## Publicación

- study-do: `1ca12857f03d03f6`.
- zolvek-mx: `6fad2230977206d2`.
- `npm run deploy`:check,511/511 Node y empaquetado USB correctos.
- Comercial:4/4 editoriales, build585 archivos y recorrido de edición completo
  sobre la distribución local en1884/390 px antes de publicar.

- Ambas URLs publicadas: recorrido completo de edición1P/2P aprobado, con
  arrastre, flechas, grupos, colisión real, tres zooms, undo/redo, conservación
  de cableado/pines y autoguardado/recarga. Validación exhaustiva del programa
  conectado correcta; bobinas desconectadas también se mueven sin cablearse solas.
  Cero errores JS. Capturas1884/390 por origen.
- HTTP200 en ambas URLs;206 archivos por origen idénticos a su distribución,
  nueve rutas privadas ausentes y portada comercialHTTP200.
- Offline:205 recursos, recarga y Worker correctos; juego infinito, TOP6 y
  Novedades/leído comprobados en ambos orígenes, también móvil/movimiento reducido.
- Informes:`output/playwright/ladder772-{study,zolvek}.json`,
  `772-{study,zolvek}-{offline,notes}.log`, `output/772-release-files.log`.

Sólo Hosting; no se publican reglas ni funciones. Los .ladder privados permanecen
fuera de la distribución y no se modifican.


