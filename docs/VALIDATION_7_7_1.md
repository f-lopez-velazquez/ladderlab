# CodeGO Industrial 7.7.1

## Hallazgo y alcance

La captura del usuario muestra7.6.3 durante cuenta atrás. Se comprobó7.7.0 con
los .ladder privados reales de1P/2P, en infinito y sin pulsar: los detectores
correspondientes sí alcanzan1 y sus contactos NA CERRADO independientemente
del contacto anterior. Esto no prueba retrospectivamente qué sucedió en la
sesión del usuario. El cierre era visualmente muy discreto sin corriente.

Se refuerza esa representación: fondo/marco azul, puente grueso y etiqueta con
contraste. El verde sigue indicando flujo real; no se cambian las señales del
PLC ni se alargan pulsos para aparentar actividad. Se reutiliza la cabecera
del plano como leyenda durante RUN. El cambio cubre también contactos NC y
las prácticas generales; NC cerrado significa referencia0.

El estado offline permite buscar actualizaciones. Cuando existe una pendiente,
Actualizar CodeGO permanece visible al cerrar el banner y al cambiar de red.
Reabre la confirmación existente; no se fuerza recarga durante la partida.
La aceptación conserva el autoguardado antes de activar y recargar.

## Comprobaciones

- `verify-palm771-detectors.cjs`: usa los archivos privados sin modificar su
  programa/configuración; retira únicamente la huella en la copia de prueba para
  no adoptar su autoría. Infinito real,1P/2P sin pulsar, cuatro colores, bit/contacto
  y puente visibles en el instante del barril; vuelve a0/ABIERTO tras pasar.
  Capturas1872,390,768,1366. El ajuste del reloj de prueba tiene margen1000 ms
  para evitar pausar hacia el pasado por la latencia del canal de automatización.
- `verify-palm763-signals.cjs`:4 aciertos1P y7 en2P; detectores independientes
  del guante, PLC real, pistones/LED, TP de vibrador y resultados. Cero errores JS.
- `verify-pwa771-update.cjs`: dos service workers reales sobre un servidor local
  desechable. El aviso persiste después de Más tarde y del evento online; no hay
  navegación forzada. Al aceptar se conserva nombre/proyecto, se activa la caché
  nueva y la recarga offline funciona. Cero errores JS. No modifica Hosting.
- `npm run check`: correcto. Novedades conserva el agradecimiento a Sairus.

No se escriben los .ladder privados ni se cambia firmware, GPIO o comportamiento
del juego. Las comprobaciones se realizan con Chromium, sin una placa conectada.

## Publicación

Publicado y verificado:

- study-do: `a06f13b0ca9a3cdb`.
- zolvek-mx: `364d860642cebe8f`.
- `npm run deploy`:508/508 Node, check y paquete USB correctos.
- Comercial:4/4 editoriales, build585 archivos y revisión móvil/escritorio.
- Ambas URLs públicas: infinito con los .ladder privados reales,1P/2P y cuatro
  colores sin pulsar;24 muestras de contactos cerrados1P y48 en2P por origen,
  sin discrepancias entre entrada y contacto, y retorno a0 tras pasar. Capturas
  1872,390,768,1366; cero errores JS.
- HTTP200,206 recursos por origen idénticos a su distribución y nueve rutas
  privadas ausentes. Portada ZolvekHTTP200.
- Recarga offline con205 recursos, Worker/TOP6 correctos y Novedades/leído
  verificados en ambos orígenes, también móvil y movimiento reducido.
- Informes: `output/771-release-files.log`,
  `output/playwright/palm771-{study,zolvek}-detectors.json`,
  `771-{study,zolvek}-{offline,notes}.log`, `pwa771-update.json`.
  Captura de amarillo:CERRADO sin guante:
  `output/playwright/palm771-zolvek-1p-0.png`.

No se publicaron reglas ni funciones. Los .ladder privados no se modificaron.
Referencia del ciclo de actualización:
[Chrome: service worker lifecycle](https://developer.chrome.com/docs/workbox/service-worker-lifecycle).

