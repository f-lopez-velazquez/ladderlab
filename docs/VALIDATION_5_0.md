# CodeGO Industrial 5.0.2 — validación del 9 de octubre de 2026

## Alcance

- TON, TOF y TP respetan IN, PT y Q, se apagan según su semántica y se rearman en ciclos repetidos.
- CTU y CTD cuentan por flanco, admiten reset y usan `C0`–`C63` en proyecto, simulador, planta y firmware compacto.
- Los contactos pueden reutilizar la misma referencia y nombre que su bobina. SET y RESET de una misma referencia son una pareja válida; mezclar una bobina normal con otros escritores produce una advertencia concreta.
- Los timers canónicos son `T1.0`–`T8.7`. Los alias antiguos se migran y una colisión ambigua se rechaza con explicación.
- El editor y el importador de Planta comparten un único límite de 500 objetos.
- La barra de componentes ofrece una guía compacta bajo demanda: permanece cerrada ante hover/foco y sólo se abre con el botón `i`. Tiene cierre visible, Escape, teclado y tacto; las instrucciones colocadas no muestran animaciones y `prefers-reduced-motion` las inmoviliza.
- La simulación diferencia el flujo energizado en verde de una salida retenida por SET en ámbar. Un SET sin RESET avisa que el timer puede apagar Q aunque la salida continúe memorizada y propone bobina normal o RESET.
- Los errores de programa, navegador, almacenamiento, recursos, PWA y hardware incluyen causa y siguiente paso breve.
- El pie muestra `Versión 5.0` y los recursos/caché usan `5.0.2` para forzar la actualización.

## Proyecto privado de verificación

`private/cruce-cuatro-semaforos.ladder` contiene cuatro semáforos, planta terminada y una secuencia segura sin SET/RESET. Sus 51 instrucciones son exclusivamente contactos NA/NC, bobinas normales, cuatro TON y dos TOF. El generador valida el programa, genera firmware y recorre el ciclo completo comprobando los verdes, ámbares, periodos de todo rojo, repetición y paro seguro. `private/` está ignorado por Git y fuera de `public/`; el recurso devuelve HTTP 404 en ambos sitios publicados.

## Evidencia ejecutada

- `npm run check`: sintaxis correcta.
- `npm test`: 143/143 pruebas aprobadas.
- `npm run doctor`: diagnóstico no destructivo aprobado; no se identificó una placa USB física conectada durante esta revisión.
- Navegador Chromium local, `study-do` y Zolvek: programa válido, guía cerrada por defecto incluso con hover, apertura exclusiva mediante `i`, cierre y reducción de movimiento; cruce N/S verde y E/O rojo, cero excepciones y cero overflow a 1440×960 y 390×844.
- Reproducción del caso reportado `TOF → SET`: `T1.0 Q=0`, cable sin flujo, salida `Q=1` marcada como `MEMORIA` y diagnóstico con solución. La referencia intermedia `T0.0` se migró a `T1.0`.
- Zolvek: cuatro pruebas editoriales, build de 28 páginas y comprobación de 224 archivos aprobados.
- Comparación SHA-256 de HTML, motor de Planta, JavaScript principal y service worker contra ambos sitios publicados.

## Publicación

- `https://study-do.web.app`: Hosting `b08578caa39705ad`.
- `https://zolvek.com.mx/productos/codego-industrial/app/`: Hosting `951aef43342747da`.
- Ambos destinos responden HTTP 200 y `Cache-Control: no-cache, max-age=0, must-revalidate` para la aplicación.

## Límite de esta verificación

La lógica y el protocolo Arduino se probaron con dobles deterministas y firmware generado. No había una placa USB física identificable conectada, por lo que no se afirma una prueba eléctrica real en todos los modelos soportados.
