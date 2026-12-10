# CodeGO Industrial 7.9.0

## Inicio y presupuestos

El scroll no alcanzaba los campos porque pb-start-screen fijaba height100%
y pb-start-main recortaba el desbordamiento con overflow:hidden. Ahora la
altura sigue al contenido; la preview mantiene un tamaño acotado y el scroll
reside en pb-content. Región con foco para teclado, rueda y pan vertical táctil;
sin interceptores de scroll ni dependencia de reducir zoom. Se mantienen todos
los controles y TOP6. Los textos de ayuda del margen son visibles en tamaños bajos.

El usuario confirmó el presupuesto de penalización, no una cuenta atrás:

- PERFECTOS: cada fallo consume1 unidad del margen configurado en lives.
  BIEN es válido y no consume margen; tampoco suma PERFECTO.
- Puntos: lossPoints es el presupuesto y errorPoints lo que consume cada fallo.
  Ambos1–10000000, por nivel. Se conserva el score/perfect real ganado.
- Infinito: sólo errorStreak contra lives. Cualquier acierto, incluso BIEN,
  reinicia racha y acumulación gráfica; misses conserva errores históricos.

lossProgress alimenta HUD, animación, sonido y salidas. El margen se limita a0
y el consumo visible no supera el presupuesto; penaltyPoints mantiene la
penalización bruta. Las categorías del TOP6 incluyen lossProtocol y parámetros.

## Señales virtuales

| Nombre | Dirección | Activación |
| --- | --- | --- |
| PERDER_AMARILLO/ROJO/VERDE/BLANCO | Q5.0–3 | Pulso150 ms por fallo de ese color |
| CASI_PERDER_50 | Q5.4 | Margen restante <=50% |
| CASI_PERDER_30 | Q5.5 | Margen restante <=30% |
| CASI_PERDER_10 | Q5.6 | Margen restante <=10% |
| CASI_PERDER_5 | Q5.7 | Margen restante <=5% |

Las alertas son acumulativas y estables, calculadas con productos enteros. En
derrota presupuestaria quedan activas junto a PERDER Q3.1. Se conservan durante
pausa; ganar, terminar manualmente o parar/reiniciar las limpian. Los pulsos de
color se limpian en pausa. Un error se atribuye al objeto esperado y al guante
incorrecto/anticipado. Una combinación fallada activa sus colores pero consume
una sola penalización. Son sólo lectura sin GPIO, visibles en Q real, contactos,
monitor y planta (40 objetos); el alumno puede leerlos para sus timers/actuadores.

## Validación

- tests/palm790.test.cjs:8 pruebas con PLC real; umbrales exactos de20 unidades
  y2000 puntos, límites/overshoot, derrota, score ganado intacto, infinito recuperado
  con PERFECTO/BIEN, atribución por color/combinación, pausa/victoria/reinicio y
  salidas reservadas. Contrato de migración de planta actualizado32→40.
- verify-palm790-scroll.cjs:32 combinaciones (320/390/768/1366,1P/2P,cuatro vistas),
  zoom100%, rueda/Home/End y gesto táctil. Fullscreen del menú en cada ancho.
  Superadas tanto en local como en las dos webs públicas; cero errores JS.
- verify-palm790-loss.cjs:partida real en tres modos; cambia límites desde Inicio,
  fuerza errores con teclado y observa Q5 en monitor y bobinas/M de Ladder.
  PERDER_ROJO acciona un TP del alumno. Umbrales exactos, pausa, derrota por ambos
  presupuestos e infinito que se recupera al acertar. Cero errores JS.
- verify-palm780.cjs:20 reaperturas alternadas, metas/victorias anteriores,
  fullscreen, móvil, vistas/E/S y cierres desde fullscreen siguen correctos.
- `npm run check` correcto y suite completa: 528/528 pruebas, sin fallos.
  La copia comercial supera 4/4 pruebas editoriales y build/check de 585 archivos.
- Navegador sobre las dos webs publicadas: los tres modos de derrota, Q5 leído
  desde Ladder, TP del alumno, pausa y recuperación en infinito; cero errores JS.
- Ambas webs conservan recarga y arranque de Worker sin conexión (205 recursos),
  TOP6 ordenado y Novedades persistentes con aviso hasta abrirlas; móvil y
  movimiento reducido correctos. No se prueba una placa Arduino física.

Evidencia: output/palm790-focused.log, output/check790.log,
output/playwright/palm790-* y palm790-reopen-local.log.

## Publicación

Publicada el 03-11-2026 mediante `npm run deploy` en `study-do`, versión Hosting
`08b4c2fa37403928`. Después, sincronización con `node scripts/export-zolvek.cjs`,
validación comercial y `npm run deploy` en `zolvek-mx`, versión Hosting
`34c66a5a77947c27`.

Destinos: https://study-do.web.app/ y
https://zolvek.com.mx/productos/codego-industrial/app/.
`scripts/verify-release590.cjs` comprueba 206 archivos idénticos por destino y
nueve rutas privadas ausentes en cada uno; portada comercial HTTP 200.
Evidencia pública: output/790-release-files.log,
output/playwright/palm790-scroll-study.log y palm790-scroll-zolvek.log,
palm790-loss-study.log y palm790-loss-zolvek.log,
790-study-offline.log y 790-zolvek-offline.log,
790-study-notes.log y 790-zolvek-notes.log.
Sólo Hosting autorizado; sin cambios de reglas/funciones ni publicación de privados.
Logs de publicación locales: output/deploy790-study.log y
output/deploy790-commercial.log. No publicar estos logs de Firebase.
