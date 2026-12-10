# CodeGO Industrial 5.5.6 — guías paso a paso y recreativos

## Alcance

- Doce prácticas, 99 pasos: cursor que se aproxima, pulsa y suelta controles
  reales; cuatro segundos de lectura por explicación sin consumir tiempo PLC.
  Selección, anterior/siguiente, reproducción completa, pausa y pantalla completa.
- Nueve recreativos, 186 pasos. Grabaciones generadas por los motores reales
  con programas de prueba privados. No se publican instrucciones ni se modifica
  el Ladder del alumno. Se mantiene la apertura de plantillas sin programa.
- Gato: turnos, casillas ocupadas, victoria y bloqueo; Simon: acierto y error;
  objetivos: seis golpes válidos y tiempo agotado; reflejos: anticipación y ganador;
  orbital: movimiento continuo, llegada y reinicio; memoria: fallo temporizado y
  tres parejas; caja fuerte: error de clave, apertura y cierre TOF; reactor: ventanas,
  12 flancos, pulsación mantenida y error; hipódromo: cuenta, 150 avances sin
  contadores, llegada en posición 151, bloqueo y reinicio.
- El renderer compartido representa marcas X/O, movimiento de pista/puerta,
  marcador, señales y posición discreta. Simon incluye panel Error en la planta
  pública, sin cambiar las direcciones existentes ni añadir programación.
- Diagnósticos: × y Escape, retorno de foco, estado conservado en resumen;
  avisos idénticos no reabren el panel. Ladder vacío es informativo, no suma un
  error de ejecución. No se suprimen excepciones distintas de los dos mensajes
  específicos de reajuste de ResizeObserver, que siguen visibles como aviso.
- Reajuste circular: callback de guía responde sólo al ancho y difiere la escritura
  con requestAnimationFrame; workbench no reescribe orientaciones sin cambios.
  Referencia: [MDN, errores de observación](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver#observation_errors).

## Validación local

- `npm run check`; 230 pruebas Node aprobadas. Incluye 29 pruebas nuevas de
  tiempos didácticos, metadatos, conservación de estados y reglas de juegos.
- Playwright CLI, `verify-tutorial556.cjs`: 12 prácticas, 99 pasos, 50 gestos;
  cursor, escena completa, tiempo congelado, pausa, paso único, pantalla completa,
  reducción de movimiento y proyecto intacto. Portal 320/390/768/1366 px y editor
  390/1366 px. Sin excepciones observadas.
- `verify-arcade556.cjs`: nueve juegos, 186 pasos, señales, movimiento, X/O y
  marcador contrastados con las grabaciones; 320/390/1366 px; pestañas, cierre,
  aviso inyectado, deduplicación y error nuevo comprobados. Sin errores reales.
- `play-arcade556.cjs`: importación de nueve programas privados en el navegador,
  iniciar/simular, entrada y salida, pulsación/liberación con ratón y Espacio.
  Comprobado avance único al mantener el carril del hipódromo. Sin excepciones.
- PDF y ZIP regenerados; portada 5.5.6 renderizada e inspeccionada.
- Evidencia visual en `output/playwright/tutorial556-*.png` y `arcade556-*.png`.

## Límites

Son demostraciones grabadas de una solución de referencia, sin audio, no un juego
oculto ni un evaluador de todo Ladder posible. Las reglas del proyecto que juegue
el alumno dependen de su programa. La comprobación no certifica todas las
combinaciones, todos los navegadores ni hardware físico. No cambió el firmware.
Las partidas se comprobaron sin conectar ni accionar placas reales.

## Publicación

Publicados exclusivamente Hosting, tras validar y exportar la copia comercial:

- study-do: `a458f0ad8c726bdb`.
- zolvek-mx: `cdbcd692f642cb5f`.

230 pruebas de LadderLogic, cuatro pruebas editoriales y build comercial
aprobados (28 páginas, 21 rutas SEO, 251 archivos). Treinta y un recursos por
dominio coinciden byte a byte, incluidos reproductor, datos de las 21 guías,
diagnósticos, HTML, service worker y ZIP. Portada Zolvek HTTP 200; las rutas de
proyectos privados devuelven HTTP 404 en ambos sitios.

Ambos sitios aprobaron los recorridos de doce prácticas (99 pasos y 50 gestos)
y nueve recreativos (186 pasos). Verificados señales, marcas X/O, puntuación,
movimiento, cursor, pausa, paso único, pantalla completa, reducción de movimiento,
cierre de diagnósticos y proyecto intacto, sin excepciones observadas. En las
pruebas temporizadas se espera el estado real del reproductor y se restaura
`prefers-reduced-motion` entre recorridos, evitando falsos fallos por un perfil
reutilizado o por retrasos al ejecutar varios navegadores simultáneamente.

Offline comprobado en ambos dominios: caché 5.5.6 con doce grabaciones de
prácticas y nueve de recreativos; navegación a Simon y reproducción del
hipódromo con la red desactivada. Sin errores observados.
