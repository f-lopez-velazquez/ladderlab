# CodeGO Industrial 7.15.0 — identidad por versión, acciones al pulsar y pantalla completa inmersiva

13-11-2026. Petición del propietario: que cada versión de Palm Beat tenga más
personalidad (efectos y sonidos acordes a su temática, animaciones profesionales,
música realmente sincronizada, ritmo de juego propio), que cada una lance su
**acción propia al pulsar el botón** (en Spider-Beat, una telaraña que atrape el
objeto), que la pantalla completa sea mucho más inmersiva y que el juego se
sienta mejor. «Versiones» = Clásico 1P/2P y las seis ediciones de arcade-model.js.
Documentación técnica: [CLAUDE.md](../CLAUDE.md), [CLI_README.md](../CLI_README.md),
[PALM_BEAT.md](../PALM_BEAT.md) y [CONTEXTO_CLAUDE_CODE.md](CONTEXTO_CLAUDE_CODE.md).

## Implementación

**Identidad.** public/palm-beat-identity.js define ocho registros de datos
(classic1, classic2, spiderman, mario, pinata, santa, martial, plush): paleta,
ritmo, partitura, kit y voces, frases y efectos. Se resuelven con
`PalmBeatIdentity.resolve(cfg)`. Sin dependencias ni recursos de terceros.

**Acción al pulsar.** Al bajar un guante (flanco inmediato del indicador, o el
acierto si la entrada no tiene flanco) sale la acción de la versión desde la
posición real del guante hacia el objeto de su ventana, con su sonido
(`Audio.press`) antes de que el PLC juzgue. Spider-Beat: telaraña que se pega,
envuelve el objeto, lo sigue hasta su contenedor y se mantiene tensa mientras el
botón sigue abajo; Super Bloques: bola de poder con arco y estela; Fiesta
Piñata: palo con cintas y abanico de movimiento; Santa Express: bastón de
caramelo cuyo gancho se cierra sobre el regalo; Dojo Impact: puño de energía con
imágenes residuales que agrieta la tabla; Squishy Beat: brazo elástico con
patita que aplasta; Turno nocturno: brazo telescópico con garra; Doble turno:
dos rayos trenzados. Si no hay objeto, o el acierto se invalida, la acción falla
y se retrae. Las tarjetas del menú y el Inicio muestran la acción.

**Música sincronizada.** `PalmBeatSound.identityEvents` genera, por ventanas
exactas sobre el reloj de audio, un arreglo por energía (etapa + combo por
compás), con swing propio, rellenos cada cuatro compases, subida antes de cada
etapa, gancho ajustado a los acordes y huecos para el instrumento de cada
objeto. Cada versión tiene su kit sintetizado por capas (los nueve tambores y de siete a nueve acentos propios), instrumentos,
tonalidad, reverb, eco al tempo y profundidad de sidechain; sonidos de acierto,
perfecto, pareja, fallo, hito de combo, etapa, inicio y pulsación propios.
Clásico conserva su groove (modo overlay) y sólo suma capas superiores.

**Ritmo de edición** (modelo): curva de tempo, swing y anticipaciones propios
por edición; la primera etapa enseña siempre a tiempo. Clásico idéntico a 7.14.0.

**Visual.** Cámara con impacto, ambientes al pulso (ocho), ráfagas y fallos
temáticos, anillos de aproximación, palabras, banners de racha/etapa, fiesta de
victoria y capa de luz CSS. **Pantalla completa:** HUD dentro de la escena con el
estilo de cada versión (puntos, combo, racha de frase, margen y barra de meta),
barra de controles translúcida, estadísticas DOM visualmente ocultas pero
accesibles, título cinematográfico en la cuenta atrás y deriva suave de cámara.
La calidad se adapta al tiempo real de cuadro; movimiento reducido omite
cámara, ambiente y acciones y conserva los avisos.

## Verificación local

- **Node:** 629/629 (606 antes; 23 nuevas en tests/palm-beat-identity7150.test.cjs
  y un test de ediciones ampliado). Cubren: identidades completas y resueltas;
  swing monótono y fijo en cada beat; todo patrón/riff/gancho/receta referenciado
  válido; recetas finitas, audibles y rápidas; arreglos deterministas, de ventanas
  exactas y sobre la rejilla con swing de cada versión; capas por energía y hueco
  del instrumento del objeto; gancho siempre sobre el acorde; hashes de Clásico
  idénticos a la línea base; curva de tempo, 340 ms y rejilla de las ediciones;
  motor de audio con contexto rico y con contexto mínimo; ráfagas dentro de
  presupuesto; seguimiento de pulsaciones (flanco, objetivo, sostén, caducidad,
  reinicio, acierto sin flanco); las ocho acciones en todas sus fases; trayectoria
  de objeto igual a la del escenario; anclajes de guantes; HUD sólo en pantalla
  completa; calidad adaptativa; sonido de pulsación y capa CSS.
- **Audio** (render fuera de línea en Chromium por `Audio.sequence`/`hitFX`/
  `milestone`, 30 s por versión, con y sin combo alto): 16 renders, 0 muestras
  recortadas, picos 0,63–0,84, RMS 0,06–0,12 (Dojo Impact se recortó de 0,175 a
  0,08 con un trim propio). Preparar el kit de una versión tarda 44–153 ms. WAV
  para escuchar: output/audio/PalmBeat-<versión>-7.15-{intro,fever}.wav.
- **Navegador real** (scripts/browser/verify-palm7150.cjs, bot perfecto por el
  teclado real, 16 s por sesión, Chromium sin GPU): 24 sesiones (8 versiones ×
  normal 1366×800, pantalla completa 1920×1080 y movimiento reducido): 0 errores
  de consola, 0 fallos, cada pulsación disparó su sonido y su acción (≥ 308
  dibujos de acción por sesión; 0 en movimiento reducido), `data-edition`
  correcto, banda de HUD de 70 px y barra translúcida sólo en pantalla completa.
  Intervalo real entre cuadros: normal p50 16,7 ms / p95 ≤ 18,4 ms; pantalla
  completa 1080p p50 ≤ 17,7 ms / p95 ≤ 26,7 ms; reducido p95 ≤ 17,9 ms. Con las
  capas desactivadas el mismo 1080p mide p50 16,6 ms / p95 ≈ 21 ms: el coste de
  la capa es de 1–3 ms en el peor caso (renderizado por software).
- Capturas de cada acción, de las ocho versiones y de pantalla completa:
  output/playwright/palm7150-*.png.

## Límites conocidos

- Nadie pudo **escuchar** el audio en este entorno: la mezcla se comprobó con
  métricas (picos, RMS, recorte, tiempos de inicio) y de forma estructural; el
  timbre y la música deben revisarse de oído.
- Verificación gráfica en Chromium sin GPU (peor caso). No se probó hardware
  físico ni Arduino; ningún cambio toca pines, firmware, serial ni dependencias.
- Spider-Beat y Super Bloques conservan los nombres editoriales del propietario;
  todo el dibujo y la música son originales y procedimentales (sin logotipos,
  imágenes ni temas de terceros).
- Delegación a Gemini (agy-ask): se pidió un mapa de seis archivos; el primer
  intento falló (el modo sin interfaz deniega comandos de shell) y el segundo
  tardó 311 s; el código ya se había leído, por lo que no hubo ahorro neto.

## Publicación

Principal: `npm run deploy` (check, 629/629, paquete de Agente y Hosting
`study-do`); liberación completada. 228 archivos del precaché idénticos byte a
byte con el build, cinco rutas privadas ausentes, release 7.15.0, HTTP 200.

Comercial: `node scripts/export-zolvek.cjs`, 4/4 editoriales y build de 607
archivos; `npm run deploy` de zolvek-mx (sólo Hosting); liberación completada.
228 archivos idénticos byte a byte con la exportación, cinco rutas privadas
ausentes, release 7.15.0; portada y ficha comercial HTTP 200.

Sesiones reales sobre ambas URLs públicas (bot perfecto, ocho versiones en
normal 1366×800 y pantalla completa 1920×1080, 14 s por sesión, Chromium sin GPU):
16/16 en https://study-do.web.app/ y 16/16 en
https://zolvek.com.mx/productos/codego-industrial/app/. 0 errores de consola,
0 fallos, cada pulsación con su sonido y su acción (≥ 251 dibujos de acción por
sesión), banda de HUD de 70 px sólo en pantalla completa. Intervalo entre
cuadros: normal p50 ≤ 16,7 ms / p95 ≤ 18,2 ms; pantalla completa p50 ≤ 17,5 ms /
p95 ≤ 26,3 ms (study-do) y p50 ≤ 16,9 ms / p95 ≤ 25,9 ms (comercial).
No se conectaron ni programaron placas físicas; Web Serial/Firmata no se tocó.
Sólo Hosting, sin reglas ni funciones.
Evidencia: output/deploy7150-{study,commercial}.log, output/export7150-zolvek.log,
output/editorial7150.log, output/build7150-zolvek.log,
output/palm7150-{study,commercial}.log y
output/playwright/palm7150-{local,study,commercial}-report.json.

## Juegos terminados privados (entrega aparte, 13-11-2026)

Petición del propietario: el .ladder de cada juego ya terminado, sólo para él y sin publicarlo. Se generan con
`node scripts/palm-beat-owner.cjs --all` en `private/juegos-terminados-7.15.0/` (14 archivos .ladder + LEEME.md;
carpeta 700, archivos 600). No se desplegó nada: `public/` no tiene archivos más nuevos que el último despliegue,
ni la carpeta ni ningún nombre de estos archivos aparece en `public/` o en la copia comercial, y git ignora `private/`.

| Juego | 1 jugador | 2 jugadores |
| --- | --- | --- |
| Palm Beat clásico | PalmBeat-Clasico-1Jugador.ladder | PalmBeat-Clasico-2Jugadores.ladder |
| Spider-Beat | PalmBeat-SpiderBeat-1Jugador.ladder | PalmBeat-SpiderBeat-2Jugadores.ladder |
| Super Bloques | PalmBeat-SuperBloques-1Jugador.ladder | PalmBeat-SuperBloques-2Jugadores.ladder |
| Fiesta Piñata | PalmBeat-FiestaPinata-1Jugador.ladder | PalmBeat-FiestaPinata-2Jugadores.ladder |
| Santa Express | PalmBeat-SantaExpress-1Jugador.ladder | PalmBeat-SantaExpress-2Jugadores.ladder |
| Dojo Impact | PalmBeat-DojoImpact-1Jugador.ladder | PalmBeat-DojoImpact-2Jugadores.ladder |
| Squishy Beat | PalmBeat-SquishyBeat-1Jugador.ladder | PalmBeat-SquishyBeat-2Jugadores.ladder |

**Decisión de diseño.** Una primera versión daba cuatro circuitos a las ediciones para elegir 1P/2P en el inicio.
Se descartó al leer palm-beat-ui.js: la app **no permite cambiar de modalidad en un proyecto con código**
(«Abre la actividad separada para cambiar de modalidad»). Por eso hay un archivo por juego y modalidad, con el
número de jugadores fijado; los archivos de 1P tienen 2 reglas (6 elementos) y los de 2P 4 (12 elementos).
No se alteró la configuración de cada versión: es su inicio público más `playersLocked` y el programa.

**Verificación.**
- Node: 629 + 4 pruebas nuevas en tests/palm-beat-owner.test.cjs (9 en el archivo): estructura de los 14 archivos
  (inicio público de su versión, sólo contactos NA + bobinas de pistón, mapa Uno y planta conservados, sin huella);
  comprobación exhaustiva + sesión perfecta de 150 s que clasifica los 2/4 colores; **controles negativos** (2P con
  circuitos de 1P, programa vacío, cableado cruzado, bobina sin guante) que el validador rechaza; guardas de
  privacidad (rutas fuera de private/ rechazadas, carpeta ignorada por git, ningún nombre en public/, plantillas
  públicas de Palm Beat siguen vacías, permisos sólo del propietario).
- Los 14 archivos **leídos de disco** superan de nuevo el validador estricto (150–216 aciertos, 0 fallos).
- Navegador real (scripts/browser/verify-finished-games.cjs, sólo localhost): los 14 archivos se abren tal como se
  guardaron, muestran su modalidad fija, y se **ganan** (estado complete, 10/10 PERFECTOS, 0 fallos, GANAR %Q3.0
  activo y PERDER apagado, sin errores de consola). Control: sin programa, la app muestra «REVISAR» y no empieza.
  Un archivo (Clásico 1P) necesitó 15 aciertos para sumar 10 PERFECTOS por jitter del bot; los demás 10 de 10.
- Normalización: reabrir y normalizar un archivo sólo regenera identificadores aleatorios (UUID y ids de planta).
  El .ladder anterior PalmBeat-1Jugador.ladder (30-10-2026) no es estable ni siquiera salvo ids: se migra al
  abrirlo; los nuevos ya están en la forma actual.

**Ediciones en 2 jugadores (hueco de la matriz 7.15.0).** La matriz original probó las ediciones sólo en 1P. Al
generar los archivos de 2P se probaron las seis en 2P en navegador real (normal 1366×800 y pantalla completa
1920×1080, 14 s, bot perfecto): 12 sesiones sin errores de consola, con su acción propia en cada pulsación
(≥ 165 dibujos de acción por sesión) y banda de HUD de 70 px en pantalla completa. Una sesión de Fiesta Piñata 2P
en pantalla completa tuvo **1 fallo del bot** mientras otro proyecto (vitest de CognaGo) saturaba la CPU
(load average ≈ 7–8 en 16 núcleos); repetida 7 veces (4 con el arnés de captura y 3 con el verificador) no se
reprodujo. Con ese equipo cargado y sin GPU, el cuadro en 2P a pantalla completa 1080p fue más lento que en 1P:
mediana 23–25 ms (≈ 40 fps) y p95 36–50 ms; en tamaño normal mediana 16,7–16,8 ms y p95 ≤ 21,7 ms. Sin mis
efectos el mismo caso medía p50 18 ms / p95 29 ms, es decir, ese coste ya existía antes y es mayor en 2P. Medido
en un equipo ocupado, no es un dato limpio: conviene repetirlo con la máquina libre y con GPU.
