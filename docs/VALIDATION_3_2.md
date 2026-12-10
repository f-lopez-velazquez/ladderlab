# Validación de LadderLab 3.2

4 de octubre de 2026. Linux, Node 26.1.0 y Chromium/Playwright.

## Automatizada

39 pruebas: las 32 de la revisión anterior más siete de geometría y comportamiento. Las nuevas comprueban coincidencia de símbolo/terminal/cable, equivalencia serie→grafo para las 16 combinaciones de cuatro entradas, rutas ortogonales, persistencia después de mover, traza de potencia, cajas apoyadas sobre bandas rotadas y extremos/conflictos de la puerta de garaje. El comando de despliegue ejecuta sintaxis y todas las pruebas antes de publicar.

## Navegador

- Pantallas 390 × 844, 768 × 620, 1280 × 620 y 1440 × 900: sin desbordamiento horizontal de la página; desplazamiento dentro del lienzo. En 1280 × 620 la vista dividida conserva 491 px para el Ladder y 470 px para la planta. La biblioteca se cierra al entrar en ancho móvil.
- Divisor por arrastre, restablecimiento con doble clic, vista única/dividida y foco F8.
- Cables por arrastre y por dos clics, también empezando por entrada. Previsualización y cancelación con Esc. Selección y Supr. Inserción real por arrastre desde biblioteca sobre un cable: seis→siete instrucciones y ocho→nueve conexiones, sin errores de diagnóstico; deshacer recupera el estado.
- Doble clic de instrucciones abre propiedades; cierre devuelve el inspector a su panel.
- Simulación de transporte: motor activo y cajas por encima de la banda. Depósito: selector activa bomba/válvula, caudal 12 L/s y volumen creciente. Puerta: pulsación Abrir incrementa posición y actualiza persiana.
- Corrección comprobada de cables verdes residuales al parar: cero cables activos después de detener y de repetir la actualización de pantalla.
- Agente aislado en puerto 3301, SerialPort CH340 simulado: enumeración, conexión, entradas virtuales, NA→Q0.0 y salida desactivada al detener. Log Firmata incluye `[145,32,0]` (D13 alto) y `[145,0,0]` (puerto bajo). Desconexión sin excepción.
- Sin excepciones JavaScript en los recorridos anteriores. Las imágenes finales se verificaron con transparencia real y revisión visual a escala de uso.

No se abrió hardware real ni se repitieron las compilaciones Arduino de la revisión 3.1, cuyo exportador no cambia. No se ejecutó esta revisión en Safari, Firefox, Windows o macOS. Estas pruebas no demuestran ausencia de errores para cualquier combinación posible.

## Publicación

`npm run deploy` terminó correctamente el 4 de octubre de 2026 a las 19:44 UTC. Firebase Hosting, proyecto `study-do`, versión `dac34db6db117139`. Sitio: https://study-do.web.app.

Verificación pública: HTTP 200 y SHA-256 idéntico al archivo local para HTML, CSS del estudio, editor Ladder, arte y ambos sprites. Chromium comprobó carga de imágenes, vista dividida a 1280 × 620 (491/470 px de altura útil), ausencia de desbordamiento de página y escenario de garaje: Abrir incrementó su posición; cero errores de diagnóstico y cero excepciones JavaScript.
