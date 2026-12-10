# Validación 7.4.0 — fluidez y beat

## Implementación y alcance

Caché visual de texturas/figuras/brillos a DPR nativo con límite por contexto,
ImageBitmap cuando está disponible, fondo DPR2 nítido y alternativa Canvas.
Controles inmediatos, HUD sin mutaciones idénticas, pausa sin rasterizar imágenes
iguales. Beat con mayor densidad rítmica, graves y armónicos, acordes cortos,
progresión entre fases, panorámica por guante y leve ducking al bombo.
Tres tablas de onda reutilizables, una fuente por voz y horizonte incremental.
Sin dependencias nuevas; AST y mapeo Arduino se conservan.

## Perfil y calidad visual

profile-palm740.cjs compara 7.3.1 (fuentes de tmp/palm740-baseline) y la versión
nueva con la misma escena real 1366×900, seis segundos por DPR, sin reloj falso
ni aciertos fabricados. Medianas de dibujo en el perfil final: DPR1 3.1 → 1.5 ms;
DPR2 3.1 → 1.6 ms. P95: 6.1 → 4.1 ms y 5.7 → 4.2 ms. En DPR2 las tareas largas
observadas pasan de 28 a 0. Sin reducir el lienzo: 1366×736 / 2732×1472 píxeles.

Límite material del entorno: Chromium headless informa Canvas/rasterización y
composición por software (SwiftShader), sin GPU acelerada. El perfil DPR2 sigue
limitado en frames/s pese a la reducción del trabajo JavaScript; no se certifican
60 fps en equipos reales ni reducción universal de consumo. El resto de procesos
del equipo también influye. No se presenta tiempo de dibujo como FPS completo.
Logs: output/playwright/palm740-profile-{baseline,updated}-final.log y perfiles
.cpuprofile. No se emplean los experimentos de clipping ni reducción de sombras.

verify-palm740-visual compara geometría/colores/impacto en 1P/2P y DPR1/2 con
7.3.1: diferencia media por canal 0.49–0.87 / 255 y 0.95–1.42% de píxeles con
cambio mayor de 45 sumado RGB, principalmente rasterización y fondo más nítido.
Capturas revisadas: output/playwright/palm740-{baseline,updated}-scene.png.

## Validación funcional, audio y publicación

- Unitarias nuevas: tres tablas periódicas distintas sin discontinuidad grande,
  90 voces con sólo tres tablas y una fuente por nota, liberación, horizonte
  exclusivo sin perder fronteras y avance de armonía/recompensa entre fases.
- verify-palm740: controles iluminados antes de avanzar el reloj PLC, pausa
  estable sin nuevas llamadas al renderer tras desvanecer el feedback, dos
  errores anticipados seguidos de cuatro aciertos, vibración correcta, nombres
  distintos y TOP 6. Anchos 390/768/1366 y cero errores JS.
- verify-palm720: 1P cuatro aciertos y 2P siete, cero fallos, AST conservado,
  tolvas correctas, fullscreen/vistas y anchos 320/390/768/1366.
- verify-palm700: 21/21 perfectos por GPIO simulado y Ladder real, LED y pulsos
  de vibradores por sus canales correctos. Worker mantiene voces programadas
  ante bloqueo de 700 ms; pausa deja cero voces musicales.
- Mezcla OfflineAudioContext estéreo de 21 s usando el mixer real y los
  hitFX reales con recompensas: 509 eventos, nueve tambores, pico 0.80121, RMS 0.10643, cero saturación y cero voces retenidas
  al finalizar. Doce impactos visuales simultáneos conservados.

Logs: output/palm740-targeted-final.log, output/palm740-audio-render-stereo.log y
output/playwright/palm740-{controls,usb,modes,visual}.log. Muestra original:
output/audio/PalmBeat-7.4-Power.wav. Check y 487/487 Node aprobados. Publicado sólo Hosting study-do:
`866f0a286fcce240` (212 archivos). Publicado sólo Hosting zolvek-mx: `19188284e9857051` (581 archivos), después de
exportar, comprobar 4/4 editoriales, build y revisar 1366/768/390. El fixture
comercial ahora espera cada decisión de scan para no soltar una tecla demasiado
pronto al avanzar su reloj simulado; no se modifica el juicio del juego.

Novedades en study-do verifica versión, aviso hasta abrir, lectura persistente,
contenido nuevo y móvil/reducción de movimiento. Test productivo verify-palm740
en study-do: recuperación, controles inmediatos, pausa retenida, vibradores,
nombres y TOP 6, sin errores JS. Las mismas comprobaciones pasan en la copia
comercial publicada. Ambos sitios: HTTP 200, versión 7.4.0, 201 recursos offline,
recarga y partida sin conexión, TOP 6 ordenado y Novedades con lectura persistente,
móvil y movimiento reducido. Sin errores JavaScript.

Verificador de publicación completado con exit 0: 202 archivos coinciden byte a
byte en cada origen; nueve rutas privadas ausentes en ambos. Portada Zolvek
HTTP 200. Las soluciones privadas y el firmware no se publican ni cambian.

Logs de publicación: output/deploy740-study.log, deploy740-commercial-editorial.log,
deploy740-commercial-build.log y deploy740-commercial.log. Logs productivos:
output/playwright/palm740-{study,commercial}-live.log, palm740-{study,commercial}-offline.log,
release740-{study,commercial}.log. Comparación: output/release740-bytes.log.
No se publicaron reglas, funciones ni soluciones privadas.
No se dispone de Arduino físico; el flujo USB utiliza GPIO simulados.
