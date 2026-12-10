# CodeGO Industrial 5.9.0 — 25 prácticas con El Supervisor, fluidos y conexiones con imán

Estado: **publicada el 2026-10-20 en study-do y zolvek-mx** (ver «Publicación»). Cambia el motor de planta (fluidos, elevador, tolva, elevador de pallets) y la interfaz; el ciclo de escaneo Ladder, el esquema `.ladder` 4.0.0, USB y el firmware no cambian. El pie sigue diciendo «Versión 5.0» por petición previa.

## Implementación

- **25 prácticas** (`scripts/course/practices/p01…p25.cjs`, ordenadas por complejidad: Básico 1–5, Intermedio 6–11, Avanzado 12–17, Experto 18–25). Cada una define escena (puertos acoplados con el kit `Scene`), programa de referencia **privado** (DSL `Ladder`), guion de El Supervisor y variantes saboteadas. Cubren todos los equipos industriales del catálogo (los de los recreativos se practican en los nueve juegos): motor, cochera, semáforo, torreta, bandas, tolva, sensores, desviadores, racks, rampa de descarte, cilindros, brazos, elevador de pallets, elevador de pasajeros/montacargas, bombas, válvulas, tuberías, depósitos, mezcladora y detector de color. La más compleja (P25) integra fluidos y banda: mezcla azul+amarillo, control de color, trasvase, llenado de latas bajo el depósito, desvío del rechazo a la rampa y paro de emergencia.
- **El Supervisor** (`supervisor.js`, `supervisor-ui.js`, `practice-supervisor.js`): sólo indicaciones de operador; grita ante motor quemado, bomba en seco, derrame, atasco, caja caída, paro ignorado, puerta de elevador abierta en movimiento o viaje con la puerta abierta, mezcladora en vacío, empuje contra el tope y reglas propias de desperdicio. Doce poses (enojo, rabia, susto, decepción, aplauso…), vigilancia genérica y reglas por práctica. Un grito ahora se queda 5 s en pantalla: los mensajes de paso o de aplauso esperan.
- **Fluidos** (`plant-engine.js`, `plant-visuals.js`, `plant-art.js`): capas con composición y mezcla de colores, `mixer`, `liquid_sensor`, entradas `in`/`in_top`, salida `out`, paredes y tapa como acoples; bomba sin líquido que se calienta y se quema con el tiempo; derrame al rebasar.
- **Imán de puertos** (`PORT_DEFS`, `LINK_RULES`, `magneticProbe`): atrae las bocas compatibles con sonido y rechaza las demás.
- **Asas ajustables** en la biblioteca (150–720 px) y el inspector (240–560 px), con doble clic para restablecer.
- **49 lecciones «i»** (`component-lessons.js`, generado desde `scripts/lessons/batches`), 39 equipos y 10 instrucciones, ejecutadas con los motores reales; el visor deja 22 unidades de aire arriba y 18 abajo para las etiquetas.
- **Cambios de física/semántica descubiertos al probar en el navegador real:** la tolva dosifica por avance de banda (con la banda detenida no suelta más cajas: antes se amontonaban y atascaban la entrega); el elevador de pallets entrega al llegar al final de carrera alto (antes entregaba a 0.985 y un programa natural nunca veía el final de carrera); las llamadas de elevador son un toque y el paro de emergencia borra las llamadas; El Supervisor en el simulador ve las cajas que sueltan las tolvas (`plantEditor.objects()`).
- **Versión.** 5.9.0 en `package.json`, caché del *service worker* (`ladderlab-5.9.0`), parámetros `?v=`, notas de «Novedades», aviso de actualización y `scripts/verify-release590.cjs`. Material de prácticas reconstruido: 25 starters, 25 demos, catálogo, portal, PDF de 54 páginas y ZIP.

## Validación local

- `npm run check` y **314 pruebas Node** (`practices59` valida las 25 prácticas con los motores reales, sus demos y lo publicado; `components570` las 49 lecciones; `fluids59`, `ports59`, `elevator59`, `supervisor59`, `dispenser59`).
- `check-practice.cjs`: las 25 referencias hacen que El Supervisor apruebe todo el guion sin gritar en ≤ 150 s simulados; 32 variantes saboteadas hacen gritar. Comprueba además que ninguna línea del Supervisor ni las notas de la demostración mencionen programación y que toda referencia del guion resuelva a un objeto real.
- **Navegador real** (Chromium del sistema, reloj falso de Playwright, alumno simulado):
  - `verify-practices59.cjs`: **25/25** referencias privadas aprobadas por El Supervisor en el simulador; ventana de prácticas (25 tarjetas, cargar, Ladder sin elementos, mismo escenario que la referencia, enlace directo, 768/390 px); portal con las 25 demostraciones recorridas (350 pasos).
  - `--variants`: las **32** variantes saboteadas hacen gritar en el simulador real y el grito sigue visible.
  - `verify-59.cjs`: asa de biblioteca, imán (atrae y rechaza), mezcla de colores con detector y las **43** ayudas visibles.
  - `verify-offline59.cjs`: *service worker* con 128 recursos; red cortada, demostración del portal, práctica con Supervisor, ayuda de la mezcladora y recreativo sin peticiones fallidas.
  - Recreativos: `verify-arcade556` (9 juegos, 186 pasos), `play-arcade556` (9 juegos con su programa privado, ratón y teclado), `stress-arcade59` (9 juegos × 90 s simulados con pulsaciones aleatorias, sin errores ni valores no numéricos) y `verify-visual560` (156 representaciones: 39 tipos × 4 orientaciones, cinco anchos).
- Revisión visual: contact sheets de las 25 escenas de práctica (se corrigieron encimados en P11, P13, P16, P20–P25) y de las lecciones de ayuda (cochera, desviador, depósito, elevador, elevador de pallets, brazo, mezcladora, detector, codo).
- Diferencias headless/navegador encontradas por estas pruebas y corregidas: caja del dispensador (P03), brazo de P24 con alcance fijo, acciones sostenidas de P12, `holds` de El Supervisor que no veía cajas de tolva (P22).

## Límites

- Son ejercicios didácticos: no certifican seguridad industrial ni todas las combinaciones. No se ensayó una placa Arduino física en esta entrega.
- Sólo se probó en Chromium. Las pruebas de navegador usan reloj falso: validan lógica y presentación, no el rendimiento en equipos lentos.
- Gemini se usó como redactor con la cuota del plan: sus textos y programas pasaron validadores automáticos, pero requirieron corrección manual en varias prácticas (P12, P14, P18, P19, P22, P24 y la reescritura de P25).
- Los programas de referencia (prácticas y recreativos) no se publican; `public/practicas/` no contiene Ladder resuelto (lo vigila `practices59.test.cjs`).

## Publicación

Publicados únicamente Hosting, en el orden de `CLAUDE.md`: `npm run deploy` (study-do: comprobación de sintaxis, 314 pruebas Node, paquete del agente USB y 136 archivos), exportación oficial con `scripts/export-zolvek.cjs` (tras respaldar la copia 5.8.0 en `tmp/respaldo-zolvek-app-5.8.0.tar.gz`) y, desde `../zolvek-mx`, `test:editorial` (4 pruebas), `build` (30 páginas, 22 rutas SEO, 452 archivos de distribución sin fuentes auxiliares ni credenciales) y `npm run deploy` (Hosting `zolvek-mx`).

- `scripts/verify-release590.cjs`: 129 recursos por destino idénticos byte a byte al build local (precaché del *service worker*, portal, catálogo, demos, PDF y ZIP); `private/…`, `tmp/…` y `scripts/…` no se sirven (HTTP 404); `https://zolvek.com.mx/` responde 200.
- En **ambos** dominios (`https://study-do.web.app/` y `https://zolvek.com.mx/productos/codego-industrial/app/`) pasaron contra la versión publicada: `verify-practices59` (25 prácticas en vivo con El Supervisor, ventana de prácticas con 25 tarjetas y portal con 350 pasos), `verify-59` (asa, imán, fluidos y 43 ayudas), `verify-offline59` (128 recursos en caché y recorrido sin red), `verify-arcade556` (9 juegos, 186 pasos) y `verify-visual560` (156 representaciones, cinco anchos). Un primer intento de `verify-offline59` contra study-do falló con `net::ERR_NETWORK_CHANGED` (cambio de red del equipo de pruebas) y pasó al repetirlo.
- La ficha comercial de CodeGO Industrial en zolvek.com.mx decía «12 prácticas guiadas»: se corrigió a 25 (con su fecha en `content/page-dates.json`). No se tocó ninguna otra página comercial.
- No se capturó el identificador de versión de Hosting: la CLI no lo imprime al terminar con éxito. La prueba de publicación es la igualdad byte a byte y la caché 5.9.0 activa.
- Los usuarios con 5.8.0 instalado reciben 5.9.0 automáticamente: el nuevo `sw.js` instala la caché nueva, elimina la anterior y recarga la página.
- Para revertir: `tmp/respaldo-zolvek-app-5.8.0.tar.gz` contiene la copia comercial 5.8.0 (descomprimir en `../zolvek-mx/stitch/site/productos/codego-industrial/`, ejecutar build y deploy de zolvek-mx). No hay respaldo de `public/` 5.8.0 para study-do (la carpeta no está en control de versiones; `tmp/respaldo-pre-diseno-5.7.0.tar.gz` es 5.7.0): revertir study-do exigiría reconstruirlo a partir de esa copia comercial.
