# CodeGO Industrial 5.7.0 — componentes y ayuda animada

## Implementación

- Representación individual de los 37 tipos de planta con un acabado 2D
  ortográfico común. SVG/DOM articulado para mandos, motores, bombas, tuberías,
  depósitos, cilindros, almacenamiento, transporte y manipulación. Los juegos
  conservan sus personalizaciones y reciben un acabado compartido de cabinas,
  pistas, puertas y resultados. Caja/polea reutilizan las imágenes originales
  documentadas en `ASSETS_5_6.md`; no se generaron nuevos bitmaps en esta entrega.
- `machines.css` se comparte con editor, prácticas y ayudas. No se incorporan
  dependencias de animación. `plant-art.js` conserva los controles y selectores
  de interacción existentes. Las imágenes del usuario siguen dentro del proyecto.
- Puertos en coordenadas del equipo, obtenidos de la misma función de acople
  que usa la física, incluso al girar. El vástago retraído no sobresale por detrás
  del cilindro. Escalas de depósito y cabezales de sensor se ajustan al espacio.
- Ejes de motor/bomba y marcas de fluido siguen fase simulada. El ascensor
  termina de cerrar puertas antes de consumir tiempo de desplazamiento.
  Caudales de varias bombas se suman en tramos compartidos y en la fuente;
  una bomba bloqueada no borra el caudal producido por otra.
- Biblioteca lateral de 120–520 px, por arrastre y flechas de teclado, también
  en escritorio compacto; el diseño móvil mantiene su organización apilada.
- Ayuda «i» para 37 tipos de planta y diez instrucciones Ladder. Cada ventana
  contiene escena con los mismos gráficos, conexiones, descripción de uso y
  límites, trazas de su demostración, pausa, avance de 1 s y reinicio.
  Motor independiente y silencioso; no toca proyecto, audio ni hardware.
  Timers/contadores se demuestran con un `LadderEngine` real independiente.
- Actualizados grabaciones de prácticas/recreativos, cuaderno PDF, ZIP,
  novedades, precaché y versiones de recursos a 5.7.0.

## Validación local

- Sintaxis y 286 pruebas Node aprobadas, incluidas 42 nuevas de catálogo,
  escenarios aislados, cierre de puertas, caudal compartido, conservación de
  volumen y coordenadas de puertos girados.
- Playwright: 148 representaciones (37 tipos × cuatro orientaciones), cinco
  anchos de 320–1440 px, movimiento de carga en 12 fotogramas, seis piezas
  clasificadas, pausa, imágenes y reducción de movimiento.
- Nueve programas privados de juegos: entradas por ratón/teclado y liberación;
  mantener el botón del hipódromo no produce avances repetidos. Sin hardware.
- Doce prácticas: 99 pasos y 50 gestos; cursor, estados esperados/prohibidos,
  escena completa, pausa, paso único y pantalla completa. Proyecto intacto.
- Nueve demostraciones recreativas: 186 pasos; señales, movimiento, marcas,
  puntuaciones, cierre y Escape. Sin excepciones de ejecución observadas.
- Navegación y reproducción sin red: doce grabaciones de prácticas, nueve de
  juegos y ayuda de bomba con caudal, utilizando la caché 5.7.0.
- Cuaderno reconstruido; portada 5.7.0 renderizada e inspeccionada.
- Ayudas: 47 recorridos completos sin modificar el proyecto, arrastre/teclado
  a 1440 y 1024 px y ventana visible a 390 px. Aserciones adicionales comprueban
  detectores que se activan y liberan, contacto NC, contador real y reinicio,
  apagado TON/TOF/TP, llegada al rack, coordenadas de puertos y limpieza al cerrar.

Scripts: `verify-components570.cjs`, `verify-help-behavior570.cjs` y los
recorridos reutilizados `verify-visual560.cjs`, `play-arcade556.cjs`,
`verify-tutorial556.cjs`, `verify-arcade556.cjs`, `verify-offline556.cjs`,
todos en `scripts/browser/`. Capturas: `output/playwright/component570-*.png`.

## Criterio de diseño y límites

Se aplicó frontend-design con auditoría de lo existente y verificación visual.
Taste se utilizó para coherencia y evitar decoraciones genéricas; sus pautas
de landing no se trasladan a un editor denso. Playwright validó la interfaz y
la skill PDF guio la inspección del cuaderno. Figma no está conectado.

El cilindro de doble efecto necesita órdenes en ambos sentidos; no se simula
una recuperación por muelle inexistente. Referencia: [Festo, cilindros
neumáticos](https://www.festo.com/us/en/c/products/actuators-and-drives/pneumatic-cylinders-id_pim135).
La condición de funcionamiento en seco se presenta como anomalía educativa,
no como protección física certificada. Referencia: [Grundfos, protección contra
funcionamiento en seco](https://www.grundfos.com/uk/learn/research-and-insights/dry-running-protection).

No es un solver de presión/caudales reales, fuerzas, óptica, planificación de
robots ni seguridad funcional. Conserva las reglas educativas de asociación,
volumen, cinemática y señales. Los límites se describen en cada ayuda.
No se ensayó una placa física, ni se afirma cubrir todas las combinaciones.
No cambia firmware, mapeo USB ni semántica del motor Ladder.

## Publicación

Publicados únicamente Hosting tras las validaciones y exportación oficial:

- study-do: `bc407bea972f89aa`.
- zolvek-mx: `e602c8df32a4fae9`.

`scripts/verify-release570.cjs` comprobó 39 recursos por destino, idénticos byte
a byte a su correspondiente build. Ambos proyectos privados responden HTTP 404;
la portada de Zolvek responde HTTP 200. Cuatro pruebas editoriales y build
comercial aprobados: 21 rutas SEO y 256 archivos de distribución.

En ambos sitios públicos pasaron los 47 recorridos de ayuda, los controles de
redimensionamiento, las aserciones de comportamiento y la navegación/reproducción
sin conexión con la caché 5.7.0. En ambos destinos también pasaron la matriz visual
de 148 representaciones, las doce prácticas/99 pasos y los nueve juegos/186 pasos.
No se publicaron programas resueltos privados, reglas ni funciones.
