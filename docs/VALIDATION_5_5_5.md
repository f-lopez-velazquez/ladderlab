# CodeGO Industrial 5.5.5 — planta real en las guías

## Implementación

Las doce prácticas reproducen los gráficos originales de Planta/Arcade y sus
estilos reales. Los fotogramas se registran cada 100 ms durante una ejecución
de los motores Ladder y Planta a pasos de 20 ms. Incluyen posición de piezas,
actuadores, nivel, almacenamiento, mandos y señales; no incluyen instrucciones
Ladder ni el programa privado de referencia. Los doce inicios siguen vacíos.

El reproductor está aislado en Shadow DOM y sólo reproduce datos: no accede al
proyecto, motor del alumno, audio ni transporte Arduino. Cuenta con reproducción,
pausa, reinicio, recorrido por teclado/tacto y ampliación. Cerrar la guía o
ocultar la pestaña pausa la reproducción; se cancelan escuchas y observadores
al reemplazarla. La información escrita y los valores 0/1 complementan el dibujo.
Las explicaciones de las transiciones se generan al observar el estado real.

Se corrigieron durante las pruebas la ausencia de los estilos de instrumentos
de studio.css y un primer timestamp de requestAnimationFrame anterior al clic,
que podía producir un índice negativo. El recorrido inyecta este caso límite.

## Validación

- Sintaxis y 201 pruebas Node aprobadas, incluidas 13 nuevas de grabaciones:
  doce estructuras completas sin soluciones; tiempos TON/TOF, movimiento y paro
  de caja, llenado/vaciado, prensa, clasificación, rack y ganadores.
- Playwright CLI: doce plantas, 36 estados comparados con la grabación, 64 fases
  escritas, imágenes cargadas, reproducción/pausa/cierre, ampliación y recorrido.
- Portal a 320/390/768/1366 px; editor a 390/1366 px, sin overflow del diálogo.
  Proyecto del alumno intacto y reducción de movimiento comprobada.
- Capturas: `output/playwright/plant555-*.png`. PDF reconstruido, portada
  renderizada con Poppler y revisada; ZIP actualizado con doce inicios y PDF.
- Versión web, caché, novedades y paquete del agente: 5.5.5. Firmware sin cambios.

Es una demostración grabada de cada ejercicio, no un evaluador de cualquier
Ladder ni una prueba de hardware. El tiempo visible corresponde al motor grabado;
el navegador puede retrasar la reproducción. No se afirma ausencia universal de
errores ni cobertura de todas las combinaciones posibles.

## Publicación

Publicados únicamente Hosting, con validaciones previas y exportación oficial:

- study-do: `10152925db64a120`.
- zolvek-mx: `3a07a5c472eff701`.

Ambos sitios aprobaron el recorrido público de doce plantas, 36 estados y 64
fases, cuatro anchos del portal y dos del editor, sin excepciones JavaScript
observadas. En la revisión final se retiraron los nombres duplicados sobre los
gráficos Arcade (el propio mando ya los muestra), evitando cruces con direcciones.

Verificación offline en ambos dominios: doce grabaciones en la caché 5.5.5,
portal navegable, planta original cargada y reproducción funcional con la red
desactivada. La prueba comprueba también el ajuste final de etiquetas Arcade.
Diecinueve recursos finales por dominio coinciden byte a byte con su distribución,
incluidos HTML, service worker, reproductor, catálogo, doce grabaciones y ZIP.
Aplicaciones y portada Zolvek: HTTP 200. Proyecto privado de carrera: HTTP 404
en ambos sitios. Cuatro pruebas editoriales y build comercial aprobados:
28 páginas, 21 rutas SEO, 241 archivos de distribución.
