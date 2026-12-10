# Validación de Palm Beat 7.16.0 — canciones, instrumentos y escena que responde

Fecha: 13 de noviembre de 2026. Alcance: música y partitura de las seis ediciones, instrumentos, mezcla, cubetas temáticas,
reacciones de la escena a las notas que suenan, drop de estribillo y banners de sección. Ladder, señales, pines, firmware y
contrato `palm-sorter-v4` no cambian. Modo Clásico conserva sus generadores (hashes de 7.14.0 idénticos, probado).

## Qué no se pudo comprobar

- **No se puede escuchar audio en este entorno.** Ninguna afirmación de esta nota dice que «suena bien»: dice qué se midió.
  Los WAV de `output/audio/PalmBeat-*-7.16-*.wav` se renderizaron con la clase de producción para que el propietario los escuche.
- Sin placa Arduino física (como en todas las versiones desde 7.0.0).
- Los tiempos de cuadro se midieron con la máquina de desarrollo cargada por procesos ajenos (carga media 4–6): son cotas, no marcas limpias.

## Hallazgo heredado de 7.15.0

`palm-beat-model.js` se carga antes que `palm-beat-identity.js` en `index.html`; el modelo resolvía la identidad al cargarse, así que en el
navegador era `undefined` y las ediciones **no tenían su curva de tempo, su swing ni sus anticipaciones** (sólo en las pruebas de Node,
donde `require` funciona). El audio sí usaba el swing de la identidad: ahora el reloj del juego y la música comparten la misma rejilla.
Corrección: resolución perezosa (`lazy`) en el modelo. Prueba: `tests/palm-beat-songs7160.test.cjs` (el modelo ya no resuelve su
hermano al cargar) y las sesiones de navegador (las ediciones suben BPM con su propio paso).

## Evidencia

### Música y partitura (Node)

- `scripts/palm-beat-songs-report.cjs score`: los cuatro pilares de cada riff en cada celda son notas de su acorde y son distintos
  (las seis canciones, 9 celdas cada una, 2 repeticiones).
- `scripts/palm-beat-songs-report.cjs charts`: 6 ediciones × 1P/2P × 3 niveles; separación ≥ 340 ms en todas las etapas, carriles
  válidos, ventana ≥ 60 ms, todos los carriles enseñados en la etapa 1 (dos jugadores), cada nota con su altura.
- Firma rítmica medida (notas de la etapa 4, 2 jugadores): ver `tests/palm-beat-songs7160.test.cjs` («rhythm signature»).

### Audio fuera de línea (clase de producción, `render-palm-audio.cjs`)

Render fuera de línea con `PalmBeatMedia.Audio` (la clase de producción), `Game` real, partida perfecta simulada con las pulsaciones, aciertos, hitos de racha y
cuenta atrás de 3 pulsos; volúmenes por defecto (música 45 %, efectos 65 %). Medido con `ffmpeg` (`ebur128`, `volumedetect`); WAV y espectrograma en `output/audio/`.

| Versión | Duración | Sonoridad | Rango | Pico de muestra | Pico real | Recortes | Aciertos / fallos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Clásico 1P | 60 s | −16,5 LUFS | 6,5 LU | 0,874 | +1,8 dBTP | 0 | 44 / 0 |
| Clásico 2P | 60 s | −15,9 LUFS | 5,1 LU | 0,875 | +1,5 dBTP | 0 | 44 / 0 |
| Spider-Beat | 125 s | −16,4 LUFS | 6,2 LU | 0,879 | −0,1 dBTP | 0 | 136 / 0 |
| Super Bloques | 125 s | −15,7 LUFS | 7,5 LU | 0,857 | −0,3 dBTP | 0 | 149 / 0 |
| Fiesta Piñata | 125 s | −16,1 LUFS | 5,6 LU | 0,871 | −0,3 dBTP | 0 | 109 / 0 |
| Santa Express | 125 s | −15,9 LUFS | 6,9 LU | 0,867 | −0,8 dBTP | 0 | 117 / 0 |
| Dojo Impact | 125 s | −16,5 LUFS | 8,9 LU | 0,867 | −0,9 dBTP | 0 | 112 / 0 |
| Squishy Beat | 125 s | −16,6 LUFS | 7,1 LU | 0,873 | −1,1 dBTP | 0 | 123 / 0 |

- Ninguna versión recorta una sola muestra. El pico real (entre muestras) de Clásico supera 0 dBTP: +1,5/+1,8 ahora frente a +0,3/+0,4 en los renders de 7.15.0 (mismo nivel
  de sonoridad, −16 LUFS). No hay recorte de muestras; sólo importaría si el audio se recodificara con pérdida. Quedó así porque Clásico no se tocó adrede salvo por los instrumentos
  nuevos de su capa superior y el limitador común; si se prefiere margen basta bajar el `mix` de `classic1`/`classic2` unos 1,5 dB. Super Bloques salió a −14,4 LUFS en la primera medida y se bajó su volumen de conjunto (`mix` 0,95 → 0,8).
- Equilibrio por bandas (RMS por banda, 125 s): los graves dominan menos que en la primera mezcla de la sesión (bajos y flauta de bambú estaban 9–17 dB por encima del resto antes de
  calibrar cada instrumento, según la tabla de recortes de `measure-voices.cjs`) y las ediciones tienen más energía de 600–2400 Hz (donde viven melodía y acordes) que Clásico: Spider −28,6 dB, Mario −23,4, Piñata −29,1, Santa −25,9,
  Squishy −27,2 frente a −33,9 / −31,2 de Clásico. Dojo es la más oscura por diseño (taiko y flauta de bambú: banda de 2,4–8 kHz en −38,7 dB).
- Aporte del jugador (medición anterior de 45 s, mezcla algo distinta de la final): tocar la partitura añade 1,7 LU (Spider) a 3,7 LU (Squishy) sobre la banda sola;
  sin el jugador la melodía queda incompleta a propósito.
- Coste de CPU del audio (render fuera de línea, máquina con carga ajena): 0,3–0,55 × tiempo real en el peor caso de 125 s; con la máquina en reposo Spider rindió 0,18 ×.
  Hay una válvula de voces (más de 40 notas vivas: arpegios, colchón y acordes ceden; melodía y jugador nunca).

### Navegador real (`scripts/browser/verify-palm7160.cjs`)

Chromium de verificación con el teclado real y el banco eléctrico simulado (sin USB), jugador automático perfecto:

- **Matriz de 24 sesiones** (8 versiones × normal / pantalla completa 1920×1080 / movimiento reducido, 16 s), repetida sobre el código definitivo: 0 fallos del jugador en
  las 24. Las seis ediciones suenan *cada* nota aceptada por el camino de canción (`songHits` = aciertos, `plainHits` = 0) y Clásico por el camino clásico
  (`songHits` = 0). La escena recibió las notas que suenan en 600–800 cuadros por sesión. Cuadro (rAF real): normal p50 16,6–16,7 ms · p95 17,7–18,2 · p99 ≤ 20,1;
  pantalla completa p50 18,4–20,2 · p95 27,6–33,3 · p99 ≤ 40,2 (Clásico, sin cambios visuales, es el más pesado: p50 20,2 · p95 33,3); reducido p50 16,6–16,7 · p95 ≤ 18,2.
  La primera pasada de la matriz (con la máquina cargada: 11 GB de swap en uso y procesos ajenos) dio pantalla completa p50 20,1–23,8 y p95 31,3–34,4: las cifras de reposo
  son las de arriba. En ambas pasadas hubo un único bloqueo largo (≈ 250–450 ms) en la cuenta atrás, al pasar a pantalla completa, también en Clásico.
- **Sesiones largas de 75 s** (Spider-Beat y Squishy Beat, normal): recorren intro → verso → pre-estribillo → estribillo (etapas 4–5) con
  58 y 54 aciertos, 0 fallos, p50 16,6–16,7 ms, p99 ≤ 19,3 ms. Es la comprobación real de la partitura de nivel 3 (nota en cada pulso, palmadas) contra el PLC.
- **Piñata en pantalla completa, 60 s:** 1 fallo del jugador automático ('Caja sin clasificar', etapa 4) en la primera pasada y otro más (más un cuadro p50 26 ms) en dos repeticiones inmediatas: coincidieron con la batería de pruebas de Node corriendo a la vez (carga media 5,8). Con la máquina en reposo: 5 sesiones seguidas, 0 fallos. Prueba A/B de la misma sesión de 60 s (1080p, sin GPU, una pasada por condición):

  | Condición | p50 | p95 | p99 | Fallos |
  | --- | --- | --- | --- | --- |
  | Todo activado | 22,6 ms | 36,1 ms | 45,9 ms | 0 |
  | Sin cubetas temáticas | 22,4 ms | 34,7 ms | 44,0 ms | 0 |
  | Sin reacciones a las notas | 22,0 ms | 32,1 ms | 41,8 ms | 0 |
  | Sin ninguna de las dos | 20,8 ms | 30,6 ms | 40,6 ms | 0 |

  Las capas visuales nuevas cuestan ≈ 2 ms de mediana y ≈ 5 ms de p95 en este peor caso (casi todo las reacciones). Por eso son lo primero que la
  calidad adaptable apaga (sólo con calidad completa). El único bloqueo ≥ 100 ms medido (≈ 450 ms) ocurre al cambiar a pantalla completa, en la
  cuenta atrás, con o sin las capas nuevas.

- **Los 14 `.ladder` privados** (carpeta de 7.15.0, sin regenerar) abiertos en la app 7.16.0 y jugados con el jugador por teclado: los 14 completan la
  partida con 10/10 PERFECTOS, 0 fallos, `GANAR` activo y `PERDER` apagado; sin programa, la app se niega a empezar. El servidor local devuelve 404 para `private/`.
- **Navegador independiente (MCP Chrome DevTools, otro perfil de Chrome):** Spider-Beat 1P, jugador automático, estribillo y verso siguiente: 53 aciertos
  (todos por el camino de canción), 0 fallos, cuadro p50 16,7 · p95 18,2 · p99 19,4 · máx. 25 ms, CLS 0,00, sin errores de consola (sólo el aviso conocido de
  `apple-mobile-web-app-capable`). Captura y traza en `output/playwright/mcp-*`.

### Pruebas

- `node --test tests/*.test.cjs`: **645/645** (633 de 7.15.0 + 12 nuevas en `tests/palm-beat-songs7160.test.cjs`: cancionero, partitura desde el riff, banda sin duplicar al
  jugador, notas aceptadas, Clásico intacto, Karplus-Strong y parches, tiempos de respuesta y tono de la banda, limitador y orden de carga, notas de paso sin choques,
  categoría del ranking, arranque sin melodía y válvula de voces). La prueba de los hash de Clásico de 7.14.0 sigue pasando.
- `npm run check` correcto. `scripts/palm-beat-songs-report.cjs charts`: invariantes de partitura correctas en 6 ediciones × 1P/2P × 3 niveles.
- Una prueba antigua (`palm-sorter-audio`: la respuesta de Clásico debe ser inmediata) detectó que adelantar también la respuesta de Clásico a la rejilla rompía su contrato:
  se revirtió. Una «corrección» para ráfagas tras una pausa resultó innecesaria (la ventana de programación ya descarta lo atrasado): se retiró.

## Publicación

`npm run deploy` (check, 645/645 pruebas, paquete del Agente USB, Hosting `study-do`: 241 archivos) y copia comercial: `node scripts/export-zolvek.cjs`, `npm --prefix ../zolvek-mx run test:editorial` (4/4),
`npm run deploy` de zolvek-mx (backup de Salamanca, build, SEO, distribución de 610 archivos verificada, reglas compartidas sin cambios, sólo Hosting `zolvek-mx`). Nada de `private/` viaja a Hosting.

Verificación pública sobre `https://study-do.web.app/` y `https://zolvek.com.mx/productos/codego-industrial/app/`:

- `scripts/verify-release590.cjs`: 231 archivos del precaché idénticos a la distribución en cada origen, versión 7.16.0, 9 rutas privadas en 404; portada de Zolvek HTTP 200.
- `scripts/browser/verify-palm-release.cjs`: HTTP 200, versión 7.16.0, 230 recursos en caché, recarga sin conexión y arranque del Worker sin conexión correctos, TOP 6 ordenado, Ladder en blanco bloqueado, sin errores de página.
- `scripts/browser/verify-release-notes.cjs`: Novedades sin leer hasta abrirlas, lectura persistente, notas cambiadas vuelven a avisar, móvil y movimiento reducido, sin errores.
- `scripts/browser/verify-palm7160.cjs` sobre ambas URLs (ocho versiones × normal y pantalla completa, 16 s): 16/16 sesiones por origen, 0 fallos del jugador; normal p50 16,6–16,7 ms, p95 ≤ 19,1;
  pantalla completa p50 19,4–23,2, p95 ≤ 44,9 (1080p sin GPU, máquina variable: cerca del límite de 45 ms que fija el propio verificador).
- Nota de herramientas: `verify-offline59.cjs` quedó fijado a 5.9.0 (nombre de caché y rutas) y falla con cualquier versión posterior; `verify-palm-release.cjs` es el verificador vigente.

## Archivos

Nuevos: `public/palm-beat-songs.js`, `public/palm-beat-voices.js`, `public/palm-beat-art.js`, `tests/palm-beat-songs7160.test.cjs`,
`scripts/browser/{render-palm-audio,measure-voices,art-lab,verify-palm7160}.cjs`, `scripts/palm-beat-songs-report.cjs`,
`docs/REFERENCES_PALM_BEAT_7160.md`. Modificados: `palm-beat-model.js`, `-sound.js`, `-media.js`, `-fx.js`, `-stage.js`, `-ui.js`,
`-identity.js`, `index.html`, `sw.js`, `package.json`, documentos de contexto.
