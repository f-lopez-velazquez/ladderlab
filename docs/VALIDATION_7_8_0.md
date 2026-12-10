# CodeGO Industrial 7.8.0

## Comportamiento

Dos actividades visibles, un formato compatible: Palm Beat · 1 jugador y
Palm Beat · 2 jugadores. Abren código vacío y bloquean la modalidad de ese
archivo. `Arcade.make(palmbeat-1p/2p)` produce game=palmbeat, players1/2,
playersLocked=true; no se exige convertir los archivos existentes.
Los ajustes locales tienen clave por modalidad y leen como respaldo la antigua.

| Resultado | Dirección | Activación |
| --- | --- | --- |
| GANAR_AMARILLO / ROJO / VERDE / BLANCO | Q4.0–3 | Acierto BIEN o PERFECTO |
| PERFECT_AMARILLO / ROJO / VERDE / BLANCO | Q4.4–7 | Sólo PERFECTO |
| GANAR | Q3.0 | Meta global configurada alcanzada |

Los resultados por color duran150 ms y rearman con intervalo bajo si se solapan
eventos; pausa/paro/reinicio los limpian. Un aplauso/simultáneo válido activa
sus colores. Pulsar un color erróneo, mantenerlo o anticiparse no genera éxito.
Son sólo lectura, sin GPIO: el alumno lee sus contactos y controla sus propias
bobinas/TP/LED/vibradores. Hay32 objetos de planta, con nuevas lámparas de resultados.

La pantalla Inicio permite elegir PERFECTOS1–999, puntos1–10000000 o infinito
y conserva vidas configurables. Por meta termina al cumplirla y GANAR queda1
hasta reiniciar/parar. Infinito no tiene victoria final y conserva GANAR0.
La generación rítmica puede ser endless aunque la partida termine por objetivo.
Archivos antiguos mantienen su conducta de hito de PERFECTOS que no terminaba
el infinito; la selección explícita de un modo aplica la nueva regla. Se incluyen
modo/meta/modalidad en el hash de categoría del TOP6.

## Cierre y pantalla completa

Se comprobó el flujo anterior con ciclos de galería y reapertura sin reproducir
consistentemente el negro reportado. No se afirma una causa retrospectiva única.
Se retira la dependencia del evento close diferido: el botón cierra sesión/audio/
renderer de forma explícita y limpia; ese evento sólo atiende un diálogo todavía
cerrado dentro de su dueño. Cambiar entre vistas de juego no cierra el diálogo.
Se invalidan cargas de imágenes anteriores y se eliminan fitGame diferidos de
Palm; los otros escenarios comprueban que siguen perteneciendo al mismo proyecto.

Fullscreen nativo sobre workspace-content conserva la vista elegida y evita las
barras externas. Incluye pausa/reinicio/salida, selector de vistas y E/S opcional.
En Juego el canvas ocupa >85% de altura. Móvil mantiene pausa y selector con texto
visible; teclas/pulsadores quedan superpuestos y no reservan filas al pie.
Cerrar desde fullscreen sale sin dejar un área vacía bloqueando la aplicación.

## Validación local

- `tests/palm780.test.cjs`:9 pruebas de alias/modalidad,15 máscaras por color
  con PLC real, BIEN sin PERFECT, metas exactas de puntos/PERFECT, infinito,
  reset/pausa/error, reserva de resultados, compatibilidad y ajustes separados.
- Suite Node final520/520. Actualizado el contrato de planta24→32.
- `verify-palm780.cjs`:20 ciclos alternados desde galería sin recarga; verifica
  frames y diversidad de píxeles. Ejercita 1P por PERFECT,2P por puntos e infinito
  con entradas de teclado y Ladder real. Comprueba Q4 exactas y un TP propio
  alimentado por GANAR_AMARILLO. Metas y GANAR correctos; fullscreen, pausa,
  vistas triples/E/S opcional, móvil y cierre/reapertura tras partidas correctos.
  Tres cierres directos desde fullscreen y nuevas aperturas, sin errores JS.
- `verify-uno770.cjs`:protocolo USB simulado con21/21 PERFECTOS,15 simultáneos
  y6 aplausos; controles/LED/vibradores, pausa, UART recuperable y recuperación
  Canvas correctos. AudioContext real con9 instrumentos y Worker mantiene voces
  durante bloqueo700 ms. Firmware/bootloader/puerto simulados, sin placa física.
- Novedades/leído en móvil y escritorio y recorrido offline/Worker/TOP6.
  Evidencia en `output/playwright/palm780-*`, `780-*-local.log` y `check780.log`.

## Publicación

Publicado y verificado:

- study-do: `fc47ac9a8af27a20`.
- zolvek-mx: `bc4cdd33abb7fe21`.
- `npm run deploy`:check,520/520 Node y paquete USB correctos.
- Comercial:4/4 editoriales, build585 archivos, recorrido completo y capturas
  móvil/escritorio sobre la copia local antes de publicar.
- Ambas webs públicas:20 reaperturas alternadas, frames/píxeles activos sin
  recarga;5 comprobaciones principales aprobadas por origen, incluyendo tres
  modos, Q4 a través del PLC, TP del alumno, fullscreen con vistas/E/S/pausa,
  móvil y cierre directo desde fullscreen. Cero errores JS.
- HTTP200;206 archivos por origen idénticos a la distribución; nueve rutas
  privadas ausentes. Portada ZolvekHTTP200. Offline205 recursos y Worker,
  TOP6 y Novedades/leído correctos en ambos orígenes.
- En la revisión final se contextualizó una nota antigua sobre GANAR infinito
  para no contradecir el modo nuevo. Se actualizó el encabezado del SW y se
  publicaron/verificaron de nuevo los dos Hosting; estos son los IDs finales.
- Informes:`output/780-release-files.log`,
  `output/playwright/palm780-{study,zolvek}.json`,
  `780-{study,zolvek}-{offline,notes}.log` y capturas por origen.

Sólo Hosting autorizado. No se modifican reglas/funciones ni se publican las
soluciones privadas. No hay Arduino físico conectado; USB se probó por protocolo
simulado y el cambio no modifica el firmware del puente.

