# CodeGO Industrial 7.11.1 — publicación final de ampliación USB

09-11-2026. Conserva íntegra la función de hasta ocho placas descrita en
[VALIDATION_7_11_0.md](VALIDATION_7_11_0.md). Añade a la guía y al mensaje de
conexión del Agente la explicación del permiso de red local del navegador y
la alternativa de abrir http://localhost:3000. No modifica transporte, firmware,
mapas ni dependencias. Versión y caché avanzan para actualizar la ayuda pública.

## Hallazgo

Chromium 153 desde https público bloqueó la enumeración del agente local en el
contexto desechable sin permiso. Al conceder el permiso con la API de permisos
del navegador de prueba, ambas webs completaron los seis controles de red por
Agente, puerto simulado. No se deshabilitó seguridad del navegador ni se consultó
navigator.permissions con nombres experimentales. El consentimiento real sigue
correspondiendo al usuario del navegador.

Fuente primaria: [Chrome Local Network Access](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access).

## Validación y publicación

Publicada mediante npm run deploy (sólo Hosting) y exportación comercial:

- study-do: `644895e330f70786`, https://study-do.web.app/.
- zolvek-mx: `dd86fce38a5f55f0`, https://zolvek.com.mx/productos/codego-industrial/app/.

Principal: check y 581/581 pruebas Node; Agente 7.11.1 empaquetado con 227
archivos permitidos. Exportación comercial posterior con scripts/export-zolvek.cjs,
4/4 editoriales y build/check de 587 archivos. Revisión comercial local de las
nueve comprobaciones gráficas a 320/390/768/1366 px; sin errores JS.

Ambas webs superan las seis comprobaciones con Agente local y dos SerialPort
simulados, después de conceder permiso de red local en el navegador desechable:
localización del cable, todas las combinaciones cruzadas, propiedad exclusiva,
remapeo sin reabrir puertos, supervisión estable, retirada y reconexión detenida.
La prueba sin permiso en study-do comprueba mensaje con «red local» y alternativa
localhost:3000; no se abrió ningún USB y la conexión quedó sin activar.

La 7.11.0 previa superó las nueve comprobaciones Web Serial en ambas webs y la
regresión de una placa Uno 1P/2P; estas funciones permanecen sin cambios en
7.11.1. La comercial 7.11.1 repite las nueve comprobaciones: configuración
por interfaz, GPIO repetidos entre placas/ocupados locales, guardado/reapertura,
hub/directo, etiquetas, localización cancelada/equivocada/hub retirado/correcta,
routing de pulsadores de ambas polaridades a la otra placa por Ladder, remapeo
sin reabrir, retirada/reconexión, Palm con palmas y aplauso entre placas, ocho
tarjetas accesibles. Cero errores JS. Navegador/Firmata/Ladder reales; USB y
GPIO simulados. No se conectó ni programó hardware físico.

Ambas 7.11.1: Novedades pendientes hasta abrir, persistencia, móvil y reducción
de movimiento; Worker/TOP6 y recarga offline207. Comparación byte a byte de
218 archivos en study-do y 222 en comercial, nueve rutas privadas ausentes por
origen y portada Zolvek HTTP200. No se publican reglas, funciones ni soluciones.

Evidencia:

- output/deploy7111-study.log, export7111-commercial.log y deploy7111-commercial.log
- output/7111-commercial-editorial.log, 7111-commercial-build.log y 7111-release-files.log
- output/playwright/multi7111-study-agent.log y multi7111-study-denied.log
- output/playwright/multi7111-commercial-local.log y multi7111-zolvek.log
- output/playwright/multi7111-zolvek-agent.log
- output/playwright/7111-study-offline.log y 7111-zolvek-offline.log
- output/playwright/7111-study-notes.log y 7111-zolvek-notes.log

No distribuir logs de Firebase. La validación funcional completa, arquitectura
y límites físicos se documentan en VALIDATION_7_11_0.md.
