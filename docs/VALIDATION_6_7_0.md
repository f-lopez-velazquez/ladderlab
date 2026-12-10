# CodeGO Industrial 6.7.0 — Palmas, parejas y vistas

28 de octubre de 2026, America/Mexico_City.

## Comportamiento entregado

Palm Beat muestra manos de colores y distingue una palma, 2/3/4 palmas
simultáneas y seis choques entre parejas. El generador infinito incluye todos los
gestos. Conserva motivos rítmicos, variaciones, dificultad progresiva y TOP 6.

El propietario confirmó que dispone de cuatro pulsadores independientes. Por
ello la modalidad predeterminada `buttons` representa el choque con los dos
pulsadores indicados; no mide el contacto entre guantes. `%I1.5` informa la
consigna de choque. Para hardware que identifique parejas se admite `dedicated`
y seis entradas `%I2.0–%I2.5`. Nunca se deducen falsamente esos seis contactos a
partir de los cuatro pulsadores. Ambos contratos se comprueban con el motor
Ladder real.

El selector de disposición ofrece cabina, sólo juego en pantalla completa,
Ladder + juego, planta + juego y Ladder + planta + juego. El juego se traslada
entre contenedores manteniendo el mismo motor, estado, editor y planta; no usa
iframes ni diagrama duplicado. La pantalla completa emplea el documento y
reabre la cabina sobre la capa fullscreen para que el editor no la tape.

## Archivo exclusivo del propietario

`private/PalmBeat-Propietario.ladder` contiene el proyecto completo y el Ladder
resuelto. La variante de cuatro pulsadores se factoriza en 131 instrucciones,
con marcas de igualdad/ausencia y flancos por entrada. No introduce instrucciones
ajenas al editor. No falsifica nombre, firma, matrícula ni PIN; la importación
solicita la autoría por el flujo existente.

El archivo y sus instrucciones tienen permisos 600 y quedan fuera de Git,
Hosting, exportación comercial y paquete USB. El generador privado
`scripts/palm-beat-owner.cjs` se ejecuta únicamente en Node, fuera de `public/`.
Las actividades públicas siguen con Ladder vacío. El empaquetador USB usa una
lista explícita de scripts permitidos y no incorpora este generador.

## Comprobaciones

- `npm run check`: sintaxis correcta.
- Regresión completa: 459/459 pruebas Node, cero fallos en la primera ejecución
  integral de esta entrega. La publicación vuelve a ejecutar la regresión.
- Protocolo: palmas, seis choques, tipos de nota y diferencias entre pulsadores
  y contactos dedicados; guantes/parejas mantenidos, extras, equivocados,
  simultáneos incompletos y reloj suspendido. Se mantiene el intérprete real.
- Solución privada: cinco pruebas; esquema portable, comprobaciones públicas
  de ambos contratos, 15 combinaciones de palmas y seis parejas, y 200 segundos
  de juego continuo con al menos once etapas sin fallos.
- Chromium: ejecución de 13 gestos (cuatro individuales, 2/3/4 y seis parejas),
  teclado/pantalla, ambas modalidades de contacto, cambios de disposición,
  pausa, editor/planta reales y pantalla completa con prueba de hit-testing.
  Móvil 390×844 sin desbordamiento y con cierre visible. Las dos partidas de
  13 gestos completaron 13/13 PERFECT, cero fallos y 1.400 puntos. Cero errores
  JavaScript en el recorrido. Informe `output/playwright/palm67-verification.json`;
  capturas `palm67-triple.png`, `palm67-focus.png`, `palm67-claps.png`,
  `palm67-pair.png` y `palm67-mobile.png`, inspeccionadas visualmente.

## Archivos

Modelo/pruebas `palm-beat-model.js` y `palm-beat.test.cjs`; integración gráfica y
controles `palm-beat-ui.js` / `palm-beat.css`; registro y señales
`arcade-model.js`; enlace de vistas `main.js`; generador y pruebas privadas
`palm-beat-owner.cjs` / `palm-beat-owner.test.cjs`. Scripts de navegador
`verify-palm-claps.cjs`, `verify-palm-beat.cjs` y `verify-palm-release.cjs`.
Actualizados versión, referencias PWA, actividad vacía y contextos CLI.

## Publicación

- `npm run deploy`: Hosting `study-do`, versión `7bd938cfa931fed3`; regresión
  reiterada con 459/459 pruebas aprobadas.
- Exportación con `node scripts/export-zolvek.cjs`, 4/4 editoriales, build y
  `npm run deploy`: Hosting `zolvek-mx`, versión `2bc6c84d65435058`.
- Sólo Hosting. No reglas, funciones ni solución privada.
- Ambos orígenes devuelven HTTP 200 y aprueban cabina, infinito, Ladder vacío
  bloqueado, Neon con dos jugadores y recarga offline; 192 recursos en caché
  por dominio y cero errores JavaScript. Evidencia:
  `output/playwright/palm67-live-verification.json`.
- Sobre la URL comercial publicada, el recorrido completo de palmas/choques
  aprobó 13/13 PERFECT en ambas modalidades, cambios de vista, editor real,
  pantalla completa real con hit-testing y móvil sin desbordamiento.
  `output/playwright/palm67-verification.json` registra esa URL productiva.
- Los 193 archivos verificados coinciden byte a byte con ambos destinos; siete
  rutas privadas, incluidas la solución del propietario y su generador, no
  se publican. El ZIP USB contiene 211 archivos permitidos y cero entradas
  privadas. Inicio de Zolvek: HTTP 200.

## Alcance físico

No se conectó un Arduino real. La integración física reutiliza el puente y su
imagen de entradas. Cuatro pulsadores no identifican una colisión física entre
guantes. Los resultados visibles de las capturas son pruebas automatizadas con
la referencia privada, no resultados de alumnos reales.
