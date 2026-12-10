# CodeGO Industrial / LadderLab 4.3.6 — 8 octubre 2026

## Corrección de temporizadores en serie

El diagnóstico confundía todo bloque no-contacto con una bobina terminal. Ahora solo las bobinas deben terminar en el riel derecho. Los bloques TON, TOF, TP y contadores pueden alimentar otras instrucciones con su salida Q. El evaluador del navegador y el firmware generado transmiten el mismo estado; TOF conserva Q durante su retardo aun sin conducción en su entrada. Se mantienen la prohibición de ciclos y las comprobaciones de referencias únicas.

El indicador de TON muestra tiempo transcurrido; TOF y TP muestran tiempo restante. La barra sigue el estado del motor de simulación, sin temporización visual independiente. Se distingue un bloque temporizando de su salida activa.

## Evidencias reproducibles

- `npm run check` y `npm test`: regresiones de motor, planta, referencias/pines, comunicaciones y doce prácticas.
- `tests/timer-chain.test.cjs`: TON/TOF/TP en grafo y serie, flancos, cancelación, ramificación, ciclos y restricciones de bobinas. Compila el firmware generado mediante g++ con un stub de Arduino y contrasta D2/D13 con el motor JavaScript. No equivale a compilar para todas las arquitecturas de placa.
- `scripts/browser/verify436.cjs`: arrastre real del terminal de timer al de bobina, retardo de la salida, avance visible y apertura de los doce archivos vacíos en un contexto desechable.
- `scripts/browser/verify421.cjs`: Firmata simulado; pulsador D2 activo LOW reflejado en Ladder/planta, control virtual de D13, detener/reanudar sin cerrar, renombrar/reasignar manteniendo puerto, rechazo de duplicados, recuperación tras silencio temporal y aviso de desconexión persistente.
- `scripts/browser/verify-site436.cjs`: Inicio, Productos, CodeGO, Industrial y NexoCesta a 360, 390, 768, 1024 y 1440 px. Menú accesible, cierre con Escape, anclas existentes, sin desbordamientos ni errores JavaScript.

## Material de alumnos

`public/practicas/` contiene doce escenarios sin instrucciones Ladder ni código Arduino, una guía PDF de 28 páginas en tamaño Carta y el ZIP de distribución. Las prácticas ascienden desde enclavamiento y exclusión hasta control de procesos; las dos últimas son Duelo de reflejos y Simon de secuencia fija. La tercera página explica referencias compartidas, pines y temporizadores. PDF revisado con extracción de texto y renderización de las 28 páginas; sin glifos ausentes.

Los programas de comprobación están exclusivamente en `scripts/course/reference.cjs`, fuera de los directorios publicados. Los ZIP no incluyen soluciones. Los ensayos cubren los parámetros y requisitos documentados; no certifican todos los programas posibles ni instalaciones eléctricas reales.

## Interfaz y sitios

Paleta de instrucciones con etiquetas legibles, superficies compactas, diálogo de variables, feedback de tiempos y crédito de Francisco López Velázquez. En Zolvek: encabezado compartido de productos, navegación local, menú móvil que no queda desplazado por el CTA, contenidos visibles sin esperar animaciones de scroll e ilustraciones SVG del catálogo etiquetadas como vistas conceptuales. Las capturas reales siguen disponibles en las fichas. Inspiración aplicada: apple-design (Emil Kowalski) y ui-ux-pro-max (nextlevelbuilder); no se necesita una dependencia de animación.

La aplicación y los materiales de prácticas se han comprobado sin red tras instalar la caché. Las pruebas de hardware de esta sesión utilizan un transporte simulado; no se ha conectado una placa física.

## Publicación verificada

- `npm run deploy`: Hosting `study-do`, versión `81868e69e018e49e`; 123/123 pruebas aprobadas, ninguna omitida.
- Exportación y build de Zolvek: 22 páginas comprobadas y 200 archivos de distribución. Hosting `zolvek-mx`, versión `5642079afab207b4`.
- `https://study-do.web.app` y `https://zolvek.com.mx/productos/codego-industrial/app/` sirven 4.3.6. Comparación binaria HTTP de código, estilos y PDF con las fuentes publicadas.
- Navegación comercial móvil en producción: cinco rutas responden 200, menú dentro de pantalla y sin errores JavaScript.
- Caché instalada y prueba sin red en ambos orígenes: portal de prácticas, PDF y archivos de inicio disponibles. El ZIP contiene exactamente doce proyectos sin código, PDF y LEEME.
