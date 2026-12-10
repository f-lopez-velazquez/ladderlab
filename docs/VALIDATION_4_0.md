# LadderLab 4.0 — validación

Entorno: Linux, Chromium/Playwright, Node 26.1.0. Publicación solo en Firebase Hosting `study-do`.

## Pruebas automatizadas

50 pruebas aprobadas. Se mantienen timers TON/TOF/TP, protocolo Firmata, agente con SerialPort simulado, validación y archivos. Once pruebas nuevas comprueban:

- Migración al plano único con equivalencia de lógica entre circuitos; coordenadas a 8500 px conservadas al reabrir.
- Clasificación completa de seis cajas, tres por cada rack, según color.
- Rack lleno retiene la siguiente pieza en la banda.
- Caída, elevación de tres piezas, entrega al almacén y retorno con programa Ladder.
- Conservación de volumen entre fuente, depósito abierto, derrame y vaciado.
- Luces y sirena con órdenes independientes.
- Pinza que recoge, gira y libera sin modificar geometría guardada.
- Destinos cíclicos bloqueados y persistencia de las nuevas referencias.
- Descripciones para los 27 tipos; validación de direcciones de sensores.
- Vástago que empuja una pieza y se detiene al retirar la orden.
- Dimensiones guardadas de ambos planos, con límites al importar.

La prueba anterior de banda sin recirculación se actualizó deliberadamente: ahora la pieza cae al final en lugar de permanecer bloqueada allí.

## Navegador e inspección visual

- Selección rectangular de once instrucciones; arrastre del grupo produce +40/+40 en todas. Ctrl+A, flechas, borrado de todas las instrucciones y deshacer.
- Selección de quince objetos de planta; movimiento de todos +10 px; borrado y recuperación. Shift+clic selecciona dos cajas.
- Cable eliminado y reconectado desde la entrada al riel, con previsualización y diagnóstico válido.
- Área Ladder 1000×800 → 1300×1400 y persistencia después de recargar.
- Doble clic de planta y Ladder; edición de una referencia de torreta y guardado. Tamaño y aspecto plegados al final. Adición de torreta/rack desde biblioteca asigna señales libres. Redimensionado de torreta sin excepciones.
- Escenarios de clasificador, pallets, brazo y derrame renderizados durante simulación. La pinza sujeta realmente la caja. El tanque muestra volumen, caudal, chorro y volumen derramado.
- Contexto Web Audio en estado `running`, señal de ganancia activa al sonar la alarma y control de silencio. No se certifica el volumen percibido de altavoces físicos desde el navegador automatizado.
- Pantallas 1440×900, 1280×620, 768×620 y 390×844, sin desbordamiento horizontal de página. Lienzos de 491/470 px de altura en 1280×620; disposición vertical en móvil. Propiedades de 366 px de ancho en pantalla de 390 px, con desplazamiento interior.
- Sin excepciones JavaScript en los recorridos verificados.

## Arduino

Agente aislado en puerto 3302, CH340 simulado: proyecto 4.0 con plano continuo, mapeo y entradas virtuales. NA activa Q0.0; el registro serie contiene `[145,32,0]` y apagado `[145,0,0]`. No se abrió una placa física.

El escenario de pallets migrado al plano continuo y con nueve pines físicos se exportó y compiló con Arduino CLI para Uno: 1224 bytes de flash, 137 bytes de RAM global. Compilar no equivale a probar el montaje.

## Límites

No se probaron Safari, Firefox, Windows ni macOS. No se afirma equivalencia completa con PC_SIMU ni ausencia de errores en toda combinación. Física didáctica con transferencia lógica, caída vertical y sin colisión caja/caja; recepción automática geométrica sobre superficies horizontales. El rack almacena hasta Reiniciar y no implementa extracción.

## Despliegue

Publicado con `npm run deploy` en https://study-do.web.app, versión Hosting `ca9670906d4aea77`, 4 de octubre de 2026, 20:39:58 UTC. El comando volvió a ejecutar comprobaciones y las 50 pruebas: todas aprobadas.

Se detectó caché HTTP de la interfaz anterior en un navegador existente. Se añadieron referencias versionadas `?v=4.0.0` a JS/CSS y encabezados `Cache-Control: no-cache, max-age=0, must-revalidate`. La verificación pública de diez archivos, incluido HTML, confirmó HTTP 200, encabezados nuevos y SHA-256 idéntico a los archivos locales. Un documento antiguo ya abierto requiere recargar; el enlace `https://study-do.web.app/?v=4.0.0` evita esa copia anterior.

Playwright sobre el sitio publicado comprobó versión de proyecto 4.0.0, un solo plano continuo, 27 componentes y ocho escenarios. En Fluidos y derrame, el botón Marcha activó la bomba a 18 L/s, llenó el tanque hasta 50 L y produjo más de 38 L derramados; la alarma activó Web Audio. Detener apagó la simulación. El selector público abrió Clasificación por color; doble clic en la torreta mostró cuatro referencias independientes y apariencia plegada. Sin excepciones JavaScript en estos recorridos.
