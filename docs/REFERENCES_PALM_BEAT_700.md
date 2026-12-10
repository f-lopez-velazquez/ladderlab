# Palm Beat 7.0 — referencias y licencias

Consultas del 29-10-2026. Se conservaron Canvas, CSS, Web Audio y el sistema de
componentes existente; no se añadieron frameworks ni dependencias remotas.

- **Incorporado con adaptación:** [cwilso/metronome](https://github.com/cwilso/metronome).
  El pequeño ticker del Worker se adaptó a start/stop cada 25 ms. El planificador
  de Palm Beat es propio: fases infinitas, frases de batería, objetos, acentos,
  deduplicación, pausa y horizonte de 1.5 s. La atribución de Chris Wilson y la
  licencia MIT completa están en public/palm-beat-clock.js y
  public/vendor/metronome.LICENSE.txt. Se consultaron metronome.js y
  metronomeworker.js; no se incorporaron interfaz ni muestras del repositorio.
- **Referencia técnica, sin código/medios copiados:**
  [GoogleChromeLabs/web-audio-samples](https://github.com/GoogleChromeLabs/web-audio-samples).
  Referencia para uso de buffers y reloj Web Audio. No se redistribuyen muestras.
- **Referencia de componentes, sin nuevos archivos copiados:**
  [google/material-design-icons](https://github.com/google/material-design-icons).
  Se conserva la biblioteca de iconos ya presente en CodeGO para mantener
  consistencia; no se añadió otra dependencia gráfica.
- **Cableado consultado:** [Arduino Button](https://docs.arduino.cc/built-in-examples/digital/Button/).
  El mapa específico de esta actividad utiliza INPUT_PULLUP, pulsadores a GND
  y LEDs con resistencia en serie. El manual de Palm Beat distingue entradas
  físicas de detectores/pistones virtuales.

La banda, paquetes de colores, sensores, cilindros, motor y contenedores son
ilustración original programada en Canvas en public/palm-beat-stage.js. El kit
PCM de nueve instrumentos es síntesis original local, sin muestras descargadas.
Open Props local y sus créditos previos se conservan. La consulta de un
repositorio no se presenta como adopción de su código ni como un aval.

Skills aplicadas: frontend-design para dirección industrial, diseño adaptable y
comprobación visual; Playwright para recorridos reales en Chromium. Evidencia:
VALIDATION_7_0_0.md y output/playwright/palm700-*.png.
