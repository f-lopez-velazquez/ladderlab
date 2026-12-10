# Referencias de Palm Beat 7.17.0 — Drum Session, Topo Loco y las canciones de Clásico

Esta entrega no consultó repositorios, skills ni servicios nuevos. Reutiliza las técnicas y las referencias ya documentadas en
[REFERENCES_PALM_BEAT_7160.md](REFERENCES_PALM_BEAT_7160.md) (banco metálico estilo 808 de Tone.js MetalSynth, MIT; Karplus-Strong, FM y
síntesis sustractiva con código propio; `ffmpeg` para medir sonoridad, pico y espectro). No se copió código, sonido ni arte de terceros.

## Qué es original y cómo está hecho

- **Batería y Topo.** La partitura de batería (`kind: 'groove'` en `public/palm-beat-songs.js`), los kits `rock` y `fair`, los bancos de
  instrumentos, los objetos, los escenarios y los efectos están escritos desde cero y se pintan y suenan por fórmulas: no hay imágenes,
  muestras, tipografías incrustadas ni descargas.
- **El topo es un personaje original.** No es el Diglett de Pokémon ni ningún personaje con marca registrada: es un topo marrón de nariz rosa
  con casco de obra del color de su carril. Spider-Beat y Super Bloques siguen la misma regla de homenaje sin usar nombres ni personajes ajenos.
- **Géneros, no obras.** Rock con medio tiempo y estribillo, y una polca de feria («oom-pah») son géneros reconocibles; las progresiones,
  los patrones y las melodías son composiciones propias (E menor: Em–C–G–D; Sol mayor: I–IV–V–I).
- **Clásico.** «Turno nocturno» (La menor, electro industrial) y «Doble turno» (Re dórico, electro-funk a dúo) son composiciones nuevas. Sus
  kits (`factory`, `duo`) y sus parches (acid, campanas de acero, clavinet, bajo redondo) también.

## Límites honestos

- **El audio no se puede escuchar aquí.** La evidencia es objetiva: partitura impresa nota a nota con comprobación armónica
  (`scripts/palm-beat-songs-report.cjs`), render fuera de línea con la clase real de producción, sonoridad por parche (`measure-voices.cjs`),
  picos, espectro y sesiones reales de navegador. Que suene bien lo decide el oído del propietario.
- **Sin placa física.** Todo se verificó con Web Serial/Firmata simulado y con la planta eléctrica del navegador; ningún cambio toca el
  firmware, el protocolo, los pines ni el contrato `palm-sorter-v4`.
- **No se afirma superar a ningún videojuego ni a ninguna batería real.** La batería de Drum Session es un ritmo de juego: cada carril es un
  tambor y la partitura del jugador es la parte de batería; no enseña a tocar la batería.
