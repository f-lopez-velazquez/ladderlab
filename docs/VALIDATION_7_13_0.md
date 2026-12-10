# CodeGO Industrial 7.13.0 — aplauso separado opcional

12-11-2026. Petición: distinguir juntar las palmas de apoyar ambas en mesa,
como opción desactivada por defecto, conservando el juego existente.
Guía de uso: [PALM_APLAUSO_SEPARADO.md](PALM_APLAUSO_SEPARADO.md).

## Alcance

`pairControl=buttons` sigue siendo el valor predeterminado y el comportamiento
anterior. `dedicated` acepta un control de pareja para el barril combinado;
los barriles separados conservan los pulsadores de color. Los gestos erróneos
fallan en ambos sentidos. La cabina comunica los dos colores lógicos del
aplauso a los circuitos existentes; no modifica las lecturas eléctricas reales.
No cambia el programa del alumno, gráficos, sonidos, ritmo, generación de notas,
firmware, HEX ni dependencias. La categoría TOP6 ya incluye `pairControl`.

Ajuste en Ajustes/Guantes, ayuda asociada al campo y guardado en `.ladder`.
Sólo al activarlo añade señales y pulsadores de planta %I2.0–%I2.5: una pareja
en 1P, seis en 2P. Admite teclado, pantalla, planta y GPIO. El inicio USB explica
las entradas de pareja faltantes según la secuencia/modalidad. Los cuatro
pulsadores de guante solos no distinguen el choque físico; la guía explica el
contacto adicional. Asignaciones y nombres previos se conservan, incluso al
desactivar. Los nombres nuevos evitan duplicados. Propuesta respeta GPIO libres,
placa y pines I²C reservados. LEDs y vibradores conservan su función.

## Validación local

- `npm run check`: sintaxis y sincronización de versión correctas.
- Siete pruebas nuevas del contrato opcional con Game/Ladder/Firmata reales:
  predeterminado compatible; seis parejas y 15 combinaciones de mesa; rechazo
  de gesto incorrecto; sin bypass con programa vacío/entrada mantenida; pausa
  y liberación; símbolos/planta/mapa/persistencia 1P/2P; LOW y HIGH físicos;
  nombres no repetidos. Puerto y GPIO simulados.
- Suite final completa: 598/598 en npm run deploy. Agente 7.13.0 empaquetado
  con 244 archivos públicos; firmware y protocolo físico sin cambios.
- Navegador: opción inicialmente desactivada; cambiar/guardar/reabrir; mismos
  circuitos y pines; una nueva entrada/planta 1P; lectura sin desborde a
  320/390/768/1366 px. Modo actual acepta ambos tipos con las dos teclas de color.
  Modo separado 1P/2P acepta aplauso por tecla de pareja y planta, y rechaza
  confundirlo con las palmas en mesa. USB directo/Firmata con entrada adicional
  confirma aciertos y rechazos, y bloquea inicio explicando el GPIO faltante.
  Sin errores JS. Fixture eléctrico; no abre USB físico ni escribe firmware.
- Propuesta adicional 2P con principal + secundaria I²C: mantiene los doce
  GPIO existentes, reserva A4/A5 de ambas placas y distribuye seis entradas de
  aplauso libres entre las dos sin dejar ninguna pendiente.
- Novedades: aviso hasta abrir, lectura persistente, cambios marcan no leído,
  móvil y reducción de movimiento correctos.
- Manifiestos de firmware anterior conservan sus SHA-256; no se recompilan.

Scripts: tests/palm7130.test.cjs, scripts/browser/verify-palm7130.cjs,
scripts/browser/verify-release-notes.cjs. Artefactos:
output/palm7130-{model,check,suite}.log y output/playwright/palm7130-*.
No se conectaron ni programaron placas físicas.

## Publicación

Principal publicada: study-do `37b99ef576562ad2`, https://study-do.web.app/.
Check y 598/598 Node aprobados. Recorrido público completo de los cuatro controles
nuevos aprobado, sin errores JS. Recarga offline con 224 recursos, inicio Worker,
TOP6 y Novedades correctos (leído persistente y reducción de movimiento).

Copia comercial exportada después con scripts/export-zolvek.cjs; 4/4 pruebas
editoriales y build/check de 604 archivos. Revisión comercial local completa de
los cuatro controles, incluyendo móvil/escritorio, entrada Arduino y ambos modos,
sin errores JS. Hosting comercial `c4fbdd1384e98362`,
https://zolvek.com.mx/productos/codego-industrial/app/. Publicación mediante npm run
deploy después de exportar y validar. Recorrido público completo de los cuatro
controles aprobado también en comercial, sin errores JS. Offline 224 recursos,
Worker/TOP6 y Novedades correctos en ambas webs. 225 archivos idénticos por destino, nueve rutas privadas ausentes y portada
comercial HTTP 200. Comparación final registrada en output/palm7130-public-files.log. Sólo Hosting, sin reglas/funciones.
