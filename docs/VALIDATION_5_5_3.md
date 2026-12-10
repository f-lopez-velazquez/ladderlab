# Validación 5.5.3 — editor, rotaciones y combinaciones

Publicación del 17 de octubre de 2026, únicamente Hosting:

- `https://study-do.web.app/`: versión `b57fa9c80591970f`.
- `https://zolvek.com.mx/productos/codego-industrial/app/`: versión `a189888c5b3d5713`.

Ambos HTML y service workers anuncian 5.5.3 y responden con caché revalidable.
SHA-256 de plant-engine.js, plant-editor.js, main.js, diagnostics.js,
ladder-studio.js, interaction.js y el ZIP del agente coincide con el origen.
Portada Zolvek: HTTP 200; ruta privada del hipódromo: 404 en ambos destinos.
Zolvek aprobó cuatro pruebas editoriales y build/checks de 28 páginas,
21 rutas SEO y 225 archivos de distribución.

## Fallo reproducido

En P03, arrastrar la manecilla del sensor producía repetidamente
`TypeError: Cannot read properties of undefined (reading 'id')` en
`showMagneticHUD`. El indicador compartido suponía que todo movimiento tenía
un destino de acoplamiento, incluso al girar. Se reprodujo con ratón real
automatizado antes de corregirlo. No se oculta la excepción globalmente.

## Correcciones

- Indicador de giro sin destino; nombres mostrados como texto, no HTML.
- Puertos y acoples calculados en coordenadas rotadas de ambos equipos, con
  geometría compartida entre líneas y acoplamiento magnético.
- Resize en ejes locales, anclado a la esquina visible; cajas montadas acompañan
  movimiento, giro y tamaño de la banda. Límites y selección incluyen rotación.
- Un giro de grupo es una operación de historial. Eliminado checkpoint doble.
- Lista común de 14 entradas internas para duplicación, diagnóstico y protección
  contra forzado manual; rechazo de referencias incompatibles y fuera de rango.
- Una asignación fallida revierte la transacción completa y conserva historial;
  copiar tras borrar un destino no conserva enlaces colgantes a ese destino.
- Imágenes/fondos: lectura, decodificación y tamaño comprobados; cancelación al
  cambiar de proyecto o empezar simulación. Giro de imagen preservado al reabrir.
- Prácticas sin instrucciones: «Ladder por programar». Los errores reales de
  sistema o referencias continúan visibles; no se silencian por estar vacío.

La guía ui-ux-pro-max orientó la recuperación sin perder trabajo, avisos concretos
y deshacer coherente; Playwright se utilizó para reproducir gestos reales.

## Cobertura ejecutada

- `npm run check` y `npm test`: **173 pruebas aprobadas**.
- `tests/combinations553.test.cjs`: 37 tipos × 37 tipos × 4 giros × 4 estados
  de señal = **21.904 casos de estabilidad del modelo**, con estado numérico
  finito, entradas booleanas y reinicio. Esto no prueba la corrección física de
  toda pareja arbitraria ni que toda pareja pueda conectarse.
- Cada tipo con ocho ángulos: coordenadas inversas, límites, resize anclado y
  reapertura. 64 pares de giros de cinta/caja.
- Doce pares de acople de material/fluidos × ocho ángulos de cada pieza × ambos
  sentidos de arrastre = **1.536 casos** de coincidencia de puertos y enlace.
- NA/NC × los cinco bloques temporizador/contador disponibles × contactos de
  memoria, con 120 scans por combinación y equivalencia al permutar el orden
  del array del grafo. Se conservan las pruebas semánticas previas de timers.
- `scripts/browser/verify553.cjs`: Chromium con ratón, teclado y archivos:
  37 tipos de planta (giro libre/rápido, resize, capas, duplicar, borrar grupo,
  deshacer/rehacer y reapertura); diez tipos Ladder con copiar/pegar/borrar;
  doce prácticas iniciales; duplicación de ascensor con todas sus entradas;
  agotamiento de 128 entradas con rollback; imagen y ambos fondos, archivos
  corruptos y lectura diferida tras cambiar proyecto. Cero excepciones JS.
  Repetido con éxito sobre ambas URLs públicas después de publicar, además de
  la ejecución local; no sólo sobre copias de desarrollo.
- `scripts/browser/verify53.cjs`: recreativos, imágenes propias de caballo y
  pista, sirena, geometría origen/meta y escritorio/móvil sin excepciones ni
  desbordamiento de documento. Capturas en `output/playwright/`.

## Límites y actualización

No se afirma haber ensayado todas las combinaciones posibles, secuencias de
gestos, navegadores o circuitos físicos. Los casos pareados cubren estabilidad;
las pruebas dirigidas verifican comportamientos concretos. No había hardware
físico conectado. Los errores de programas incompletos o conexiones inválidas
deben seguir diagnosticándose, no ejecutarse como si fueran correctos.

Release web y caché: 5.5.3. El firmware puente sigue siendo 5.5.2, sin cambios;
esta corrección del editor no requiere volver a grabar las placas. El despliegue
regenera el paquete de agente con los recursos web nuevos. Los proyectos privados
no forman parte de Hosting ni del paquete descargable.
