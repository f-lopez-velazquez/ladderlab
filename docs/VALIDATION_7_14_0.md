# CodeGO Industrial 7.14.0 — pistón combinado opcional

12-11-2026. Petición del propietario: un pistón para el combinado sólo al activar
la opción en Ajustes. Guía: [PALM_PISTON_COMBINADO.md](PALM_PISTON_COMBINADO.md).

## Implementación

Checkbox «Pistón combinado para aplausos», normalizado a false por defecto.
Independiente de pairControl (pulsadores actuales / aplauso separado). Activo:
entrada virtual APLAUSO I1.6, detector virtual I1.5 y bobina virtual Q6.0.
Los barriles de aplauso sólo habilitan ese detector y requieren la bobina nueva;
las piezas de mesa mantienen sus señales/pistones de color. La cabina sigue
comprobando flancos, pareja, sincronía y pulsación anticipada, además de la salida
PLC; un cilindro automático sin pulsación nueva no obtiene acierto.

Guardar añade símbolos, sensor y cilindro de planta, sin código. Acción explícita
en Programar crea dos contactos NA y bobina; evita duplicar un escritor existente.
El intérprete y el comprobador Worker usan el mismo contrato, incluyendo entradas
sin objeto, combinaciones de mesa y todas las parejas de la modalidad. La nueva
salida se refleja en E/S, planta y un cilindro PC sobre la banda de aplausos.

Guardado se prepara en borrador: colisión de referencias nuevas I1.6/Q6.0 o GPIO
incompatible rechaza antes de mutar el proyecto. No reemplaza variables, pines ni
rungs anteriores. Nombres nuevos evitan duplicados. Señales preparadas y geometría
se guardan en el .ladder; al desactivar se ocultan las piezas que añadió la opción
y vuelven los dos pistones de color. Se conservan código, GPIO y geometría para
reactivar. Los elementos previos de I1.5 se respetan. Referencias nuevas continúan
sin GPIO para no convertirlas por error en hardware después de desactivar.

TOP6 añade sólo en el modo nuevo la clave combinedPiston, conservando el hash de
categorías anteriores al dejarlo desactivado. No hay cambios de firmware, HEX,
serial, Arduino/I²C, sonido ni dependencias. No se publican soluciones privadas.
Agradecimiento a Sairus conservado.

## Verificación local

- Siete pruebas nuevas de Game/Ladder/schema: default compatible; creación opt-in
  sin rungs ni pines cambiados; todas las combinaciones de mesa y seis parejas en
  1P/2P y ambos controles; rechazo de lógica anterior/stuck/wrong-output al activar;
  detector y liberación/pausa/reset; roundtrip y ocultación reversible; conflictos
  atómicos y nombres únicos. Motor real; ninguna E/S física abierta.
- Suite completa final: 605/605 en npm run deploy. Check/sincronización de versión
  correctos. Agente 7.14.0 empaquetado con 244 archivos públicos permitidos.
- Navegador real, cinco controles: activar desde Ajustes, conservar AST/GPIO y
  bloquear inicio sin nueva bobina; crear explícitamente por GUI y no duplicarla;
  guardar/reabrir/desactivar/reactivar; separación efectiva de los dos tipos de
  objeto en 1P/2P (todos los pares y ambos controles); lectura PLC, animación de
  cilindro y Web Serial/Firmata con contactos eléctricos simulados. La bobina Q6.0
  nunca se envía como GPIO a Arduino. Sin errores JS, sin panel de recuperación
  gráfica. Ajustes sin desborde a 320/390/768/1366 px.
- Regresión aplauso separado 7.13.0: cuatro controles completos, ambos gestos,
  1P/2P, planta, guardado y USB; sin errores JS.
- Regresión acceso 7.13.1: 32 combinaciones alumno/vista/ancho, teclado/puntero,
  recarga persistente y ocho fullscreen nativos; sin errores JS.
- Offline 224 recursos, inicio Worker, TOP6 y Novedades correctos. No placas
  físicas conectadas ni programadas.

Scripts: tests/palm7140.test.cjs; scripts/browser/verify-palm7140.cjs,
verify-palm7130.cjs, verify-palm7131.cjs, verify-palm-release.cjs,
verify-release-notes.cjs. Artefactos en output/palm7140-* y
output/playwright/palm7140-*.

## Publicación

Principal publicada: study-do `c289c7654ff0a1ba`, https://study-do.web.app/,
mediante npm run deploy. 605/605, check y paquete de Agente correctos. Cinco
controles nuevos aprobados desde la URL pública, sin errores JS, incluyendo
cilindro de planta en triple y la bobina real leída antes de cada acierto.
Offline 224, Worker/TOP6 y Novedades correctos.

Exportación comercial posterior con scripts/export-zolvek.cjs, 4/4 editoriales
y build/check 604. Revisión local comercial del recorrido nuevo y móvil/escritorio.
Hosting comercial publicado con npm run deploy: `72aa1910dbc33a87`,
https://zolvek.com.mx/productos/codego-industrial/app/.

Ambas webs públicas completan los cinco controles nuevos, incluyendo modo previo
compatible por defecto, opt-in/guardado y señales sin GPIO, creación explícita de
la regla, persistencia/ocultación reversible, 1P/2P y seis parejas con ambos modos
de entrada, detector y bobina reales y movimiento de planta en triple. Puerto y
GPIO simulados para Web Serial/Firmata; Q6.0 nunca se asignó a un pin. Sin errores
JS ni recuperación gráfica. Offline 224 por destino, Worker/TOP6 y Novedades
correctos. 225 archivos idénticos por origen, nueve rutas privadas ausentes y
portada comercial HTTP 200. No se conectaron ni programaron placas físicas.
Evidencia final: output/deploy7140-{study,commercial}.log,
output/playwright/palm7140-{study,commercial}*.log,
output/palm7140-public-files.log.
Sólo Hosting, sin reglas/funciones.
