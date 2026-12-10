# Validación de Palm Beat 7.17.0 — Clásico con canción, Drum Session y Topo Loco

Fecha: 20 de noviembre de 2026. Alcance: canciones propias para «Turno nocturno» y «Doble turno» (Clásico) con la partitura aleatoria de siempre como opción,
dos versiones nuevas en Recreativo para una o dos personas (Drum Session y Topo Loco), sus kits, instrumentos, objetos, escenarios y efectos, y las tarjetas
del menú. Ladder, señales, pines, firmware y contrato `palm-sorter-v4` no cambian. Con `songs:false`, los generadores de Clásico siguen siendo idénticos a los de 7.14.0
(los mismos hashes, probado).

## Qué no se pudo comprobar

- **No se puede escuchar audio en este entorno.** Ninguna afirmación de esta nota dice que «suena bien»: dice qué se midió. Los WAV de `output/audio/PalmBeat-*-7.17-*.wav`
  se renderizaron con la clase de producción para que el propietario los escuche; `output/audio/LEEME-7.17.md` dice en qué segundo empieza cada sección.
- Sin placa Arduino física (como en todas las versiones desde 7.0.0).
- Los tiempos de cuadro se midieron con la máquina de desarrollo cargada por procesos ajenos (memoria de intercambio casi llena, carga media 3–4): son cotas, no marcas limpias.

## Decisiones y hallazgos

- **Clásico estrena canción por defecto y conserva la antigua.** El ajuste `songs` (por defecto `true`; Ajustes → «Música y ranking de esta versión») elige entre la canción y la partitura
  aleatoria. Con `songs:false` se resuelve la identidad de 7.15.0 (`LEGACY_CLASSIC`, `legacy:true`), no hay canción, ni ritmo propio, ni cubetas nuevas, y la categoría de ranking
  sigue siendo la de siempre (`categoryExtras` → `{}`), de modo que los récords anteriores se pueden seguir comparando. El ranking de Clásico con canción es aparte.
- **`SONG_TRIM` (1,35) alcanzaba a Clásico sin avisar.** Clásico no usaba esa ganancia; con canción sí, y salió 0,5–1,2 LU más alta con picos reales de +0,5 a +1,4 dBTP. Se compensó con
  su `mix` (0,88 y 0,78).
- **El riff de Drum Session sonaba ≈ 10 dB por debajo de una melodía de otra edición** (velocidad media 0,034 frente a 0,116 de Spider-Beat; las capas heredadas del arreglo antiguo no pasan
  por `ROLE_GAIN`). Se midió capa por capa (tabla más abajo) y se subió a 0,2; guitarras 0,07. Con dos personas la banda queda delgada a propósito porque el jugador toca casi toda la batería.
- **Ajustes guardados de otra versión se colaban al abrir una nueva.** La galería mezclaba la última configuración guardada (por modalidad, compartida entre versiones) con la tarjeta elegida:
  Drum Session se abría con el título «SPIDER-BEAT» y, al revés, Clásico podía abrirse con la edición guardada de otra versión. Ahora se conservan las preferencias (volumen, latencia, teclas)
  y la identidad de otra versión (edición, título, nombres de carril, colores) no se cuela. Control negativo: sin el arreglo, `verify-palm7170-gallery.cjs` falla con `'SPIDER-BEAT'` en lugar de `'DRUM SESSION'`.
- **El nombre «Drum Session» ya aparecía en las notas de 6.9.0** («Palm Beat Drum Session» era el título de aquella entrega). Se renombró ese punto histórico a «Palm Beat con batería original»
  para que no se lea como la misma versión.

## Evidencia

### Música y partitura (Node)

- `scripts/palm-beat-songs-report.cjs score classic1|classic2|mole`: los cuatro pilares de cada riff en cada celda (9 celdas × 2 repeticiones) son notas de su acorde y son distintos.
- `scripts/palm-beat-songs-report.cjs charts classic1|classic2|drums|mole`: 1P/2P × 3 niveles; separación ≥ 340 ms en todas las etapas, carriles válidos, ventana ≥ 60 ms,
  todos los carriles enseñados en la etapa 1, cada nota con su altura (o su tambor, en Drum Session).
- `tests/palm-beat-drums7170.test.cjs` (9 pruebas): forma completa y 32 pasos por groove, carriles (la caja y el tom son del primer jugador; el bombo y el hi-hat sólo existen con un segundo), reparto
  equilibrado entre jugadores en los estribillos, la banda toca lo que la carta no tiene sin duplicar al jugador, el solo del puente es más bajo que el estribillo, el golpe aceptado es el tambor de su carril
  (y el hito de racha cierra con platillo y relleno), Topo Loco y sus bancos, las dos canciones de Clásico y su ajuste, el módulo de mundos con lienzo simulado, las tarjetas 1P/2P y los juegos terminados.
- Las pruebas anteriores se ampliaron a diez identidades; la de «Clásico idéntico a 7.14.0» corre con `songs:false`.
- **Pruebas Node: 654/654** (645 anteriores + 9 nuevas), `npm run check` limpio.

### Audio fuera de línea (clase de producción, `render-palm-audio.cjs`)

Render fuera de línea con `PalmBeatMedia.Audio`, `Game` real, partida perfecta simulada (aciertos, hitos de racha, cuenta atrás de 3 pulsos), volúmenes por defecto (música 45 %, efectos 65 %). Medido con `ffmpeg`.

| Versión | Duración | Sonoridad | Rango | Pico de muestra | Pico real | Recortes | Aciertos / fallos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Turno nocturno (1P) | 110 s | −17,0 LUFS | 7,6 LU | 0,865 | 0,0 dBTP | 0 | 125 / 0 |
| Doble turno (2P) | 70 s | −17,1 LUFS | 8,2 LU | 0,879 | +0,2 dBTP | 0 | 56 / 0 |
| Drum Session 1P | 100 s | −17,3 LUFS | 9,5 LU | 0,871 | −0,6 dBTP | 0 | 79 / 0 |
| Drum Session 2P | 135 s | −16,3 LUFS | 7,8 LU | 0,881 | +0,5 dBTP | 0 | 191 / 0 |
| Topo Loco 1P | 125 s | −16,7 LUFS | 6,1 LU | 0,886 | −0,9 dBTP | 0 | 137 / 0 |
| Topo Loco 2P | 80 s | −17,4 LUFS | 6,3 LU | 0,884 | −0,9 dBTP | 0 | 70 / 0 |

- Ninguna versión recorta una sola muestra. El pico real (entre muestras) sólo supera 0 dBTP en Doble turno y Drum Session 2P (+0,2 y +0,5), muy por debajo de los +1,5/+1,8 que tenía Clásico en 7.16.0;
  el limitador común fija el pico de muestra (≈ 0,87–0,89 en todas) y sólo importaría si el audio se recodificara con pérdida.
- Sonoridad frente a 7.16.0: las ediciones medían −15,7 a −16,6 LUFS; Clásico con canción queda 0,5–1,2 LU por debajo de su nivel de entonces (−16,5/−15,9) y Topo Loco/Drum Session en el mismo rango.
- **Equilibrio por capas** (solo banda, Drum Session 2P, 100 s, RMS): batería de la banda 0,024 · bajo 0,017 · órgano 0,015 · guitarras 0,0075 · riff 0,0057 (primera medida, antes de subir el riff). Referencias de 7.16.0 con la misma medida:
  Spider-Beat batería 0,073 · bajo 0,050 · guitarras 0,012 · melodía 0,0135 · colchón 0,024; Fiesta Piñata 0,079 · 0,022 · 0,0094 · 0,0123 · 0,0046. Frente a la batería de su propia banda, las guitarras y el riff de Drum Session
  ya pesaban más que en esas canciones (0,31 y 0,24 frente a 0,12–0,17 y 0,16–0,18), y su nivel absoluto es bajo porque con dos personas el jugador toca casi todo el kit. Se subió el riff (0,034 → 0,2), las guitarras (0,05 → 0,07)
  y la banda de percusión (×1,35), y se bajó la velocidad de los golpes del jugador (1,0/0,8 → 0,7/0,55) para igualar el nivel de una y dos personas.
- Recortes de sonoridad: `measure-voices.cjs` midió los 29 parches nuevos (`factory`, `duo`, `rock`, `fair`); los 41 de 7.16.0 se conservaron tal como se publicaron. En la primera medición tres parches (`factory.bass`, `rock.bass`, `rock.guitar`) salieron al tope de −18 dB y
  otros tres (`factory.acid`, `rock.chug`, `rock.lead`) rondaban −15 a −17 dB: estaban saturados. Se bajó su ganancia de origen y se volvió a medir; ningún parche nuevo queda en el tope.
- Banda espectral (RMS por banda, dB): ver `output/audio/*.png` (espectrogramas) y la guía `LEEME-7.17.md`. Drum Session 2P: graves −22 dB, 150–600 Hz −26,5, 600–2400 Hz −33, 2,4–8 kHz −31, aire −28. Su banda de 600–2400 Hz queda al nivel de la de Clásico en 7.16.0 (−33,9/−31,2) y por debajo de las ediciones tonales (−23 a −29): es una mezcla de batería, con guitarras graves y apagadas, no de melodía.

### Escena (`art-lab.cjs`, escena real de producción sobre un lienzo real)

- **Barrido de 48 pasadas × 4 versiones = 192 renders sin un solo error**: ocho tamaños (320×568, 390×844, 600×300, 768×1024, 1024×600, 1366×768, 1920×1080 y 2560×1440), una y dos personas, tres instantes de la canción
  (intro, pre-estribillo, estribillo), con música simulada, aciertos recientes y racha. Es la comprobación de que ningún pintor nuevo lanza excepciones con radios o tamaños extremos (la escena pausaría la partida).
- Revisión visual de Drum Session (tarima con focos, bafles, público; caja, tom, bombo, hi-hat y platillo como cubetas), Topo Loco (carpa, noria, madrigueras con hierba), Turno nocturno (lámparas de sodio, tolva de acero)
  y Doble turno (focos A/B, módulo doble) a 1366×768 y 390×844. Se corrigieron: el bombo y el hi-hat se tapaban con la placa del nombre, la cubeta de Turno nocturno no tenía franjas laterales y el reloj tapaba los LED.
- Tarjetas del menú (`preview-lab.cjs`): Drum Session y Topo Loco, una y dos personas, en reposo y con la animación activa.

### Navegador real (`scripts/browser/verify-palm7170.cjs`)

Chromium de verificación con el teclado real y el banco eléctrico simulado (sin USB), jugador automático perfecto, informe completo en `output/playwright/palm7170-local-report.json`:

- **Matriz de 42 sesiones** (14 versiones × normal / pantalla completa 1920×1080 / movimiento reducido, 20 s): **356 aciertos y 0 fallos del jugador en las 42**. Las versiones con canción (Clásico con
  canción, las seis ediciones, Drum Session 1P/2P y Topo Loco 1P/2P) suenan *cada* nota aceptada por el camino de canción (`songHits` = aciertos, `plainHits` = 0) y la partitura aleatoria de Clásico
  (`classic1legacy`, `classic2legacy`) por el camino clásico (`songHits` = 0). La escena recibió las notas que suenan en 513–1040 cuadros por sesión en las versiones con canción. La acción de
  pulsar salió en todos los aciertos (≥ aciertos) y ninguna en movimiento reducido. En pantalla completa: banda de HUD en la escena (70 px), barra superior flotante, marcador oculto y capa de luz.
- **Cuadro (rAF real), cotas con la máquina cargada:** normal p50 16,6–16,9 ms · p95 17,9–25,8 · p99 19,4–36,3; pantalla completa p50 19,0–29,4 · p95 28,6–64,9 · p99 39–72;
  reducido p50 16,6–16,8 · p95 17,8–22,3. Durante la matriz la carga media de la máquina fue de 4,6 a 10,4 (16 núcleos, memoria de intercambio llena por las pruebas de otro proyecto): 29 de las 42
  sesiones superaron carga 6 y se registraron como cotas (`bound: true`) con límites holgados (p50 < 45, p95 < 100); las otras 13 pasaron los estrictos (p50 < 24, p95 < 45).
- **Un reintento** (anotado en el informe): Drum Session 1P en pantalla completa perdió una nota porque un cuadro de 564 ms (carga 9,4) cayó dentro de la ventana de 75 ms del jugador automático; la repetición
  pasó sin fallos. Historia de la matriz: la primera pasada llegó a 19 sesiones buenas y se detuvo por un cuadro de 601 ms en Fiesta Piñata (una versión sin cambios) en pantalla completa; la segunda se detuvo
  por el límite estricto de p95 (46,6 ms) en Doble turno con la máquina cargada. De ahí el reintento único por cuadro detenido ≥ 300 ms, el registro de carga y los límites de cota. La tercera pasada, sobre el
  código definitivo, es la que se informa.
- **Coste relativo en pantalla completa** (banco intercalado, tres rondas, mediana de p50/p95 frente a Spider-Beat de control en las mismas condiciones, carga 6–10): Drum Session 2P ×1,02 / ×1,03 ·
  Topo Loco 1P ×0,91 / ×0,84 · Topo Loco 2P ×0,93 / ×0,87 · Turno nocturno ×1,05 / ×0,99 · Doble turno ×0,80 / ×0,82 (absolutos con carga alta: p50 22–29 ms, p95 45–56 ms; Spider-Beat 27,9 / 54,9).
  Las versiones nuevas no cuestan más que las ediciones existentes; los números altos de la matriz eran carga de la máquina. (Una medición previa con carga 5,2 daba Drum Session 2P 23,2 / 47,1 frente a
  Spider-Beat 20,9 / 37 con carga 3,7: no eran comparables.)
- **Perfil por función** (`scripts/browser/profile-palm7170.cjs`, pantalla completa 1080p, 22 s, carga 3,2): dibujo de la escena 2,1 ms de media (p95 3,7) en Drum Session 2P frente a 1,6 ms (p95 2,6) en
  Spider-Beat; planificador de audio 0,11 ms; efectos 0,34 ms; ninguna llamada de más de 12 ms salvo el cambio a pantalla completa (dibujo de 49 ms, un cuadro de 413 ms durante la cuenta atrás, igual en
  Spider-Beat) y la precarga del kit de percusión al aplicar la identidad (205 ms en Drum Session, 187 ms en Spider-Beat). No hay trabajo caro periódico en el código nuevo.
- **Navegador independiente: Google Chrome 154** (binario distinto del Chromium 153 de las pruebas, con perfil temporal; el Chrome del MCP estaba ocupado por otra sesión y no se tocó): la galería pasó completa y
  las 12 sesiones reales (Turno nocturno, Doble turno, Drum Session 1P/2P y Topo Loco 1P/2P × normal y pantalla completa, 22 s) dieron **0 fallos** del jugador perfecto. La primera pasada se interrumpió en Drum Session 2P
  en pantalla completa por cuadros de hasta 1,3 s con la carga de la máquina en 14,8 (Doble turno en pantalla completa también necesitó un reintento); la repetición con menos carga pasó. Cuadro de Chrome bajo carga 8–11:
  normal p50 16,7–16,8 · p95 20,5–23,2; pantalla completa p50 28–34 · p95 54–61 (cotas).
- **Sobre los fallos intermitentes del historial** (Piñata y Spider-Beat, versiones sin cambios, además de las nuevas): siempre coincidieron con cuadros detenidos de 0,5–1,3 s mientras otro proyecto ejecutaba sus pruebas en la
  misma máquina (carga media 3–15, memoria de intercambio llena) y el jugador automático pierde su ventana de 75 ms; nunca ocurrieron con la máquina en calma. El perfil de Spider-Beat en pantalla completa (tres pasadas con carga 8–10)
  mostró cuadros de 80–780 ms en instantes distintos (cuenta atrás, 8,7 s, 12,3 s, 18,7 s, 19–22 s) y un fallo del jugador en dos de las tres: no hay un tirón sistemático en un instante de la partida.

### Galería de Recreativo y ajustes (`scripts/browser/verify-palm7170-gallery.cjs`)

- 21 tarjetas (17 anteriores + 4: `palmbeat-drums`, `palmbeat-drums-2p`, `palmbeat-mole`, `palmbeat-mole-2p`) con su nombre de modalidad y su miniatura de uno o dos jugadores.
- Cada tarjeta abre su versión con su título, sus nombres de carril (Caja/Tom/Bombo/Hi-hat; Topo Dorado/Rojo/Verde/Blanco), su identidad, modo infinito y **Ladder vacío**.
- Ajustes guardados de otra versión (Spider-Beat y un Clásico con `songs:false`) no cambian la edición, el título ni los carriles de la versión que se abre, y las preferencias personales (silencio, latencia) se conservan.
- Interruptor de canción de Clásico: activo por defecto (identidad `classic1`, categoría `{edition:'classic', songs:'palm-songs-v1'}`); al desactivarlo la identidad es la de 7.15.0 y la categoría es `{}`;
  se guarda en la configuración por modalidad y sobrevive a cerrar y reabrir.

### Juegos terminados privados

- `node scripts/palm-beat-owner.cjs --all` generó en `private/juegos-terminados-7.17.0/` (carpeta 700, archivos 600, ignorada por git, fuera de Hosting, del paquete USB y de la copia comercial) **18 archivos**
  (nueve juegos × 1P/2P: Clásico, las seis ediciones, Drum Session y Topo Loco) más `LEEME.md`. Cada uno se validó con el motor real: todas las combinaciones de pulsadores y detectores y una sesión perfecta
  de 150 s (3 comprobaciones en 1P y 5 en 2P; 6 y 12 elementos).
- `scripts/browser/verify-finished-games.cjs` (aplicación local, jugador perfecto por el teclado real; nunca contra un sitio publicado): **18 de 18 ganados** (GANAR %Q3.0 activo, 10 PERFECTOS, 0 fallos) y
  el control negativo (sin programa la app no empieza) correcto.
- Los dos Clásico de `private/juegos-terminados-7.15.0/` (guardados antes de que existieran las canciones, sin el campo `songs`) también se ganan con 0 fallos: tocan la canción por defecto.
  Los otros doce de 7.15.0 no se repitieron: son las mismas seis ediciones, cuyos equivalentes de 7.17.0 sí pasaron.

## Publicación

Publicada el 20 de noviembre de 2026, sólo Hosting, liberaciones completadas:

- **study-do** (`npm run deploy`: sintaxis, 654/654 Node, paquete del agente USB con 251 archivos públicos y `firebase deploy --only hosting`): 242 archivos.
- **zolvek-mx**: copia comercial exportada con `scripts/export-zolvek.cjs`, 4/4 pruebas editoriales, build (32 páginas, 24 con SEO único; «Distribución verificada: 624 archivos; sin fuentes auxiliares, mapas ni patrones de
  credenciales privadas») y `npm run deploy` (reglas compartidas de Firestore verificadas sin publicarlas): 624 archivos.

Verificación pública (sólo lectura, almacenamiento desechable):

- `scripts/verify-release590.cjs`: en ambos orígenes **232 archivos del precaché idénticos byte a byte** a lo construido, versión 7.17.0, **nueve rutas privadas ausentes (404)** y portada comercial HTTP 200
  (la primera ejecución dio un «fetch failed» transitorio de red; la repetición pasó).
- `scripts/browser/verify-palm-release.cjs`: en ambos, HTTP 200, versión 7.17.0, modo infinito, Ladder vacío bloqueado, ajuste neón con 2 jugadores, recarga y Worker de comprobación sin conexión, TOP 6 ordenado,
  231 recursos en caché (uno más: el módulo de mundos) y 0 errores de página.
- `scripts/browser/verify-release-notes.cjs`: en ambos, Novedades sin leer hasta abrirlas, lectura persistente tras recargar, las notas cambiadas vuelven a avisar, móvil y movimiento reducido, 0 errores.
- `scripts/browser/verify-palm7170-gallery.cjs`: en ambos, 21 tarjetas y las cuatro nuevas abren su versión con sus carriles y el Ladder vacío; los ajustes guardados de otra versión no se cuelan; el interruptor de canción de Clásico funciona y se guarda.
- **Sesiones reales por URL** (`verify-palm7170.cjs <url>`: Turno nocturno, Doble turno, Clásico aleatorio 1P, Drum Session 1P/2P, Topo Loco 1P/2P y Spider-Beat × normal y pantalla completa, 22 s, jugador perfecto):
  **zolvek 16/16 con 0 fallos** (tres reintentos por cuadros detenidos) y **study-do 15/16 en la pasada**; la restante (Spider-Beat en pantalla completa) falló dos veces por cuadros detenidos de 0,55–0,7 s con la carga en 10–11 y,
  repetida aparte, jugó con 10 aciertos y 0 fallos (en una repetición intermedia pasó el juego y sólo saltó el umbral estricto de cuadro con carga 5,9). Ambas URLs sirven los mismos archivos. Los tiempos de cuadro de estas
  sesiones son cotas con la máquina cargada.

Límites honestos: sin placa Arduino física ni escucha humana; los tiempos de cuadro son cotas (carga ajena, memoria de intercambio llena); el pico real de Doble turno y Drum Session 2P (+0,2/+0,5 dBTP) supera 0 dBTP sin recorte de muestras.
