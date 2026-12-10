# Referencias de diseño musical y visual de Palm Beat 7.5.0

Consulta de fuentes primarias en GitHub, 29 de octubre de 2026. Son referencias
para decisiones de arquitectura; no se han instalado esos motores ni copiado
sus fuentes, juegos, sonidos o recursos gráficos a CodeGO.

- [Bemuse](https://github.com/bemusic/bemuse): el README describe música afectada
  por la ejecución del jugador. Aplicación propia: reservar la percusión y la
  melodía del objeto al acierto del PLC, en lugar de reproducirlas aun al fallar.
- [Tone.js · Transport](https://github.com/Tonejs/Tone.js/wiki/Transport),
  [Accurate Timing](https://github.com/Tonejs/Tone.js/wiki/Accurate-Timing) y
  [Performance](https://github.com/Tonejs/Tone.js/wiki/Performance): tiempo del
  contexto de audio y programación anticipada. Se conserva nuestro Worker y
  AudioContext nativo; la llegada de objetos y la armonía comparten fase y tempo.
  La respuesta del jugador se reproduce al confirmar el scan, sin introducir
  una espera artificial hasta el siguiente golpe.
- [PixiJS Particle Emitter](https://github.com/pixijs-userland/particle-emitter),
  especialmente su Emitter: vida finita, límites de partículas y liberación.
  Se conserva el renderer Canvas industrial existente, efectos analíticos
  acotados y texturas reutilizadas. No se incorpora Pixi ni otra escena.
- [jsfxr](https://github.com/chr15m/jsfxr) y
  [Phaser examples](https://github.com/phaserjs/examples) se examinaron como
  alternativas de síntesis y demostraciones. No se incorporan: nuestros sonidos
  siguen siendo síntesis/PCM originales; no se reutilizan activos cuya licencia
  difiera de la del código de un repositorio.

La novedad es la coordinación del juego, la música y la explicación de señales.
No se afirma superar a todos los juegos ni alcanzar 60 fps en cualquier equipo.
El motor mantiene su resolución nativa y no añade descargas o dependencias.
