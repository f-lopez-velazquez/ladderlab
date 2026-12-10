# Referencias de Palm Beat 7.16.0 — música compuesta, instrumentos y escena que responde

Consulta del 13 de noviembre de 2026. Son referencias para decisiones de diseño: no se instaló ningún motor, skill ni
dependencia, no se copió código, sonidos ni arte de terceros, y la aplicación sigue sin descargar nada al jugar.
Todo sonido, partitura e imagen de Palm Beat es original y se calcula por fórmulas.

## Código fuente consultado (GitHub)

| Repositorio | Licencia | Qué se leyó | Qué se hizo con ello |
| --- | --- | --- | --- |
| [Tonejs/Tone.js](https://github.com/Tonejs/Tone.js) · `MetalSynth.ts` | MIT | Seis osciladores cuadrados con razones inarmónicas `1, 1.483, 1.932, 2.546, 2.63, 3.897` y filtro paso alto que sube con la envolvente. | Los hi-hats de Spider-Beat, Fiesta Piñata, Santa Express y Squishy Beat usan ese banco metálico estilo 808 (`h808` en `palm-beat-sound.js`), con código propio. Las razones son datos publicados, no código. **Medido** (FFT del hi-hat de Spider-Beat): 93 % de la energía sobre 4 kHz (antes 99 %) y centroide 14,4 kHz (antes 13,9 kHz): el brillo global casi no cambia; cambia el carácter (parciales inarmónicos, anillo metálico). Si suena mejor lo decide el oído del propietario. |
| Tonejs/Tone.js · `MembraneSynth.ts`, `PluckSynth.ts` | MIT | Bombo/tom como un oscilador con barrido de tono; cuerda pulsada con filtro de peine. | Contraste conceptual con las recetas propias de bombos (barrido exponencial de tono, `sw`) y con el Karplus-Strong de `palm-beat-voices.js` (línea de retardo con promedio). Mismo principio; no se cambió nada ni se comparó espectralmente. |
| [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX), [johnnesky/beepbox](https://github.com/johnnesky/beepbox), [KilledByAPixel/LittleJS](https://github.com/KilledByAPixel/LittleJS) | MIT | Existencia, licencia y enfoque (efectos paramétricos, instrumentos de chip, emisores de partículas). | Sólo orientación: los instrumentos de Super Bloques (pulsos 12,5 / 25 %, triángulo, vibrato retardado) y los efectos analíticos de la escena se escribieron desde cero. |
| [bemusic/bemuse](https://github.com/bemusic/bemuse) | MIT | (7.5.0) La música cambia con la ejecución del jugador. | Base de la idea de «tu parte completa la canción», llevada ahora a una partitura derivada del riff. |

## Skills y MCP

- `npx skills find` (skills.sh) listó skills de audio y juegos. Se **leyó** su `SKILL.md` en una carpeta aislada, **sin instalarlos**:
  `game-audio` (OpusGameLabs/game-creator, MIT), `web-audio-api` (martinholovsky/claude-skills-generator, Unlicense),
  `disney-animation-rule-skill` (vibe-motion/skills), `godot-genre-rhythm` (thedivergentai/game-dev-agentic-skills, LGPL-3.0) y
  la ficha de `game-feel` (gamedev-skills/awesome-gamedev-agent-skills, Apache-2.0). Son genéricos: reafirmaron decisiones que ya estaban
  (reloj de audio con planificación anticipada, juzgar contra el tiempo de canción y no contra la posición en pantalla, ventanas más anchas
  para principiantes, capas de realimentación breves y exageradas) y no aportaron código ni datos. Nada de su contenido se ejecuta.
- **Context7** (`/websites/webaudio_github_io_web-audio-api`) confirmó contra la especificación el uso de `AudioParam`: una rampa exponencial
  no puede partir de 0 ni llegar a 0 (por eso toda envolvente usa 1e-4), `setTargetAtTime` continúa una rampa posterior y `createPeriodicWave`
  normaliza por defecto (nivel parejo entre pulsos de distinto ancho).
- `ffmpeg` (`ebur128`, `volumedetect`, `showspectrumpic`) mide sonoridad ponderada K, bandas y espectrogramas de los WAV renderizados fuera de línea.

## Límites honestos

- El audio **no se puede escuchar** en este entorno. La evidencia es objetiva: partitura impresa nota a nota con comprobación armónica,
  render fuera de línea con la clase real de producción, sonoridad por instrumento y por capa, espectrogramas. La opinión musical final es del propietario.
- No se afirma superar a ningún juego comercial ni copiar su estilo: las melodías, acordes y ritmos son composiciones originales dentro de
  géneros reconocibles (funk-swing, chiptune, cumbia-mariachi, swing navideño, taiko-escala *in*, future-pop).
