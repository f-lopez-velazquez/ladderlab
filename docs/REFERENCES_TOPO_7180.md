# Topo Loco 7.18.0 — referencias, procedencia y límites

## Qué es original

Todo lo que se ve y se oye es original de CodeGO y se genera con código, sin imágenes, sin muestras de audio, sin fuentes descargadas y sin red:

- **Escena** (`public/topo-stage.js`): carpa, banderines, noria, globos, valla, tablero de madera, madrigueras, el topo con casco numerado, el mazo, el polvo, las estrellas y el confeti son trazados de Canvas 2D. Las fuentes son las del sistema (`ui-rounded`, `Arial Rounded MT Bold`, `Trebuchet MS`, `system-ui`).
- **Música y sonidos** (`public/topo-audio.js`): una polca en Sol mayor escrita como datos (progresión I I IV I V V I V, ritmos y contornos melódicos) y tocada con el motor de síntesis que ya usa Palm Beat (`PalmBeatMedia.Audio`, kit `fair`, banco de voces `fair`: tuba, marimba, xilófono, glockenspiel y calíope). El juego no incorpora ningún archivo de audio.
- **Reglas, contrato y comprobación** (`public/topo-model.js`): contrato `topo-whack-v1` propio, generador pseudoaleatorio (mulberry32) y un comprobador que ejecuta el Ladder del alumno con el intérprete real.

## Qué se reutiliza de CodeGO (no es de terceros)

El intérprete Ladder, el cliente Web Serial/Firmata, el puente de Arduino (5.6.0), el kit y el banco de voces `fair` de Palm Beat, el almacenamiento local de récords y los diálogos de E/S y cableado. Los sintetizadores de voces (sustractivo, FM y Karplus-Strong) y los tambores vienen de `palm-beat-voices.js` y `palm-beat-sound.js` (7.16.0), cuyas referencias están en `docs/REFERENCES_PALM_BEAT_7160.md` y `docs/REFERENCES_PALM_BEAT_7170.md`.

## Terceros

No se incorporó código, imagen, sonido ni marca de terceros en esta versión. «Pegarle al topo» (whack-a-mole) es un concepto de juego genérico de feria; el topo con casco es un personaje original y no representa a ningún personaje existente.

## Límites que conviene decir con claridad

- **El audio no se pudo escuchar.** La evidencia es objetiva: render fuera de línea con la clase real (`scripts/browser/render-topo-audio.cjs`), sonoridad (EBU R128), pico verdadero, espectro y ausencia de recortes; y una prueba de la partitura que exige que toda nota esté en la escala o en el acorde de su compás. Falta la validación de oído del propietario.
- **No se probó con una placa física.** El Arduino se simuló sobre Web Serial y Firmata reales con una Uno simulada que responde al protocolo y guarda el nivel de cada pin (`scripts/browser/verify-topo-usb.cjs`). Cableado, resistencias, rebotes mecánicos y el driver del vibrador no se midieron.
- **La web no es un PLC de tiempo real.** El Ladder corre en el navegador cada 20 ms; la ventana de un topo es de cientos de milisegundos. Un cuadro detenido más de 120 ms (máquina muy cargada, pestaña limitada) alarga el plazo del topo que está arriba por el tiempo perdido (`stall`), pero no hay garantía de latencia.
- **Retirada de la edición con banda.** Las tarjetas «Topo Loco · 1 jugador» y «· 2 jugadores» de Palm Beat (7.17.0) ya no se ofrecen. El código de la edición `mole` se conserva para abrir proyectos y configuraciones guardados, y sus récords siguen en su categoría; no tiene archivo terminado nuevo.
