# CodeGO Industrial 5.6.0 — planta 2D y acabado de ingeniería

## Cambios

- Controles, biblioteca, tipografía y superficies más homogéneos, conservando
  navegación, proyectos, señales y preferencias guardadas.
- Dos imágenes originales integradas: carga y polea, con alpha y WebP. Prompts
  completos en `ASSETS_5_6.md`; decisiones y fuentes en `DESIGN_5_6.md`.
- Trayectorias de traslado a velocidad constante, puntos de entrada/salida de
  desviadores y reserva de huecos de almacenamiento. Sensores de llegada se
  activan al llegar, no al iniciar el traslado. Las colisiones de banda no
  reposicionan una caja mientras la transferencia controla su trayectoria.
- Racks, rampas y plataformas respetan ejes locales al girar. La carga sigue la
  orientación de la pinza. Poleas y bandas siguen el desplazamiento real.
- Interpolación visual de cargas y mecanismos entre ciclos ya completados,
  sin modificar bits, temporizadores ni mensajes USB. Guías comparten acabado,
  imágenes y pausa. Reducción de movimiento conserva estados y controles.
- Grabaciones, PDF/ZIP, novedades y caché actualizados a 5.6.0.

## Validación local

- `npm run check` y 244 pruebas Node aprobadas.
- Catorce pruebas nuevas: cinco orientaciones de rack, plataforma y rampa;
  capacidad reservada, sensores de llegada, ruta enclavada por pieza,
  continuidad, fase de banda, parada/reinicio, grabación y pinza giratoria.
- Playwright CLI `verify-visual560.cjs`: 37 tipos × cuatro orientaciones,
  12 poses distintas de carga en 12 fotogramas, clasificación de seis piezas
  en dos racks, parada, decodificación de imágenes y movimiento reducido.
  Anchos reales 1440, 1024, 768, 390 y 320 px, sin desbordamiento de página.
- `verify-tutorial556.cjs`: doce prácticas, 99 pasos, 50 gestos; escena,
  cursor, pausa, paso único, pantalla completa y proyecto intacto.
- `verify-arcade556.cjs`: nueve recreativos, 186 pasos; estados de señales,
  movimiento, marcas, puntuaciones, cierre y diagnóstico.
- `play-arcade556.cjs`: nueve programas privados importados sólo localmente;
  iniciar, pulsar/soltar con ratón y teclado, sin repetición por mantener el
  botón del hipódromo. No se accionó hardware. Sin excepciones observadas.
- Caché 5.6.0: navegación y reproducción con red desactivada; doce grabaciones
  de prácticas y nueve recreativas. El perfil local de prueba se reinstaló tras
  vaciar su caché de desarrollo; no se borraron datos de usuarios.
- Cuaderno de 40 páginas reconstruido, portada 5.6.0 renderizada e inspeccionada;
  ZIP actualizado con los materiales de esta entrega.

Capturas: `output/playwright/visual560-*.png`. Scripts de navegador reutilizan
algunos nombres 556: sus comprobaciones también se ejecutaron contra 5.6.0.

## Límites

No certifica todas las combinaciones, navegadores ni placas reales. Sin ensayos
físicos de Arduino y sin cambios de firmware. Los traslados son cinemática
educativa, no planificación industrial con obstáculos. Su tiempo de recorrido
puede requerir revisar programas que antes suponían transferencias instantáneas.
No se rediseñaron individualmente todos los gráficos: el acabado compartido y
las principales cadenas de transporte son el alcance de esta entrega.
Figma no se conectó; HyperFrames se investigó pero no se añadió al runtime.

## Publicación

Publicados sólo Hosting, después de validar y exportar la copia comercial:

- study-do: `535d337b17e63dee`.
- zolvek-mx: `17db7d62f8a68f46`.

244 pruebas de LadderLogic y cuatro editoriales aprobadas. Build comercial:
254 archivos, sin fuentes auxiliares, mapas ni patrones de credenciales privadas.
`scripts/verify-release560.cjs` verifica 35 archivos por sitio, idénticos byte a
byte a sus fuentes de publicación. Portada Zolvek HTTP 200; ambos proyectos
privados HTTP 404 en ambos destinos.

Playwright en ambos destinos: matriz visual completa (148 renders por sitio),
doce prácticas/99 pasos, nueve recreativos/186 pasos, diagnóstico y modo offline
aprobados. Sin excepciones reales observadas. Captura comercial de clasificación
con las imágenes nuevas inspeccionada; novedades públicas muestran 5.6.0.
