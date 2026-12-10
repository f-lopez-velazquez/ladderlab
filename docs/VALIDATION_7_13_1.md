# CodeGO Industrial 7.13.1 — Ajustes visible en las vistas del alumno

12-11-2026. Reporte del alumno: recargó y no encuentra Ajustes para cambiar el
control de aplauso. Reproducido en la 7.13.0 pública de study-do: Solo juego
mostraba un botón dentro del contenido; Ladder + juego, planta + juego y triple
mostraban cero. No era necesario atribuir el fallo al caché del alumno.
Evidencia previa: output/playwright/palm7131-before.log y published-before.json.

## Corrección

Un único botón Ajustes con texto e icono en la cabecera del inicio de las cuatro
vistas con juego. Se retira el duplicado del contenido de Solo juego. Disponible
al alumno sin selector de Profesor; no aparece sobre la partida activa. Abre el
apartado de aplauso, lo despliega y enfoca el selector sin cambiar la disposición.
El scroll se realiza sólo dentro de pb-content para conservar la cabecera.

Se corrige la prioridad CSS de la disposición triple a ancho móvil: una regla
genérica con :not() tenía mayor especificidad y colocaba planta y juego en la
misma segunda fila, tapando sus controles. :where() deja prevalecer las filas
específicas de triple. No modifica la disposición desktop ni las demás vistas.

Las reglas, controles del juego, circuitos, pines, firmware y audio permanecen
iguales. Aplauso separado continúa desactivado por defecto. Sin dependencias
nuevas ni soluciones públicas. Se conserva el agradecimiento a Sairus.

## Validación local

- npm run check correcto. Suite completa: 598/598 en npm run deploy.
- Actividades públicas 1P/2P, sin solución privada ni navegación privilegiada:
  32 combinaciones (320/390/768/1366 px × cuatro vistas × dos modalidades).
  Un botón Ajustes visible sin recorrer el contenido, teclado y puntero; acceso
  directo al campo, disposición conservada y sin cambiar circuitos ni GPIO.
- Triple comprueba separación de los rectángulos de planta y juego. Guardar el
  control separado, recargar normalmente y reabrir desde Ladder + juego conserva
  la elección. Pantalla completa nativa: ocho combinaciones de ancho/layout,
  selector accesible y sin desborde horizontal.
- Regresión 7.13.0: cuatro comprobaciones completas; opción predeterminada,
  guardado/reapertura, GPIO/circuitos conservados, modo separado 1P/2P, planta,
  rechazo de gestos cruzados y USB/Firmata con GPIO simulados. Sin errores JS.
- Sin conexión: caché 224, Worker de comprobación, TOP6 y recarga correctos.

Scripts: scripts/browser/verify-palm7131.cjs, verify-palm7130.cjs,
verify-palm7131-update.cjs (iniciar antes de publicar), verify-palm-release.cjs.
Evidencia: output/playwright/palm7131-*. Puerto/GPIO de regresión simulados;
ninguna placa física conectada o programada.

## Publicación

Principal publicada en study-do `b4fe1f0ee0c1b5a3`, https://study-do.web.app/,
mediante npm run deploy. Check y 598/598 aprobados; Agente 7.13.1 empaquetado
con 244 archivos permitidos. Recorrido público completo aprobado (32 casos, guardado/recarga y ocho fullscreen),
sin errores JS. Offline 224, Worker/TOP6 y Novedades correctos. Copia comercial
exportada después, 4/4 editoriales y build/check 604; revisión local comercial de
las 32 combinaciones y fullscreen aprobada. Hosting comercial publicado: `67df55a9b1fdbf58`,
https://zolvek.com.mx/productos/codego-industrial/app/.

La actualización comercial se probó desde un contexto desechable que tenía
7.13.0 y caché real instalados antes de desplegar: recarga ordinaria, aviso de
actualización, consentimiento en «Actualizar ahora», 7.13.1, Ajustes accesible
y estructura del programa/pines conservados. Sin errores JS. El primer fixture
comparaba IDs transitorios del plano y se corrigió para comparar la estructura
semántica del programa; no hizo falta cambiar la app ni borrar almacenamiento.
Evidencia: output/playwright/palm7131-upgrade-commercial.log y update-report.json.

Comprobación pública comercial y comparación final de recursos registradas en
output/playwright/palm7131-commercial*.log y output/palm7131-public-files.log.
Sólo Hosting; sin reglas/funciones.


Verificación pública final: ambas webs completan 32 combinaciones alumno/vista/
ancho, guardado + recarga y ocho fullscreen nativos, sin errores JS. Offline 224
recursos, Worker/TOP6 y Novedades correctos por origen. 225 archivos coinciden
byte a byte en cada destino; nueve rutas privadas ausentes y portada comercial
HTTP 200. Publicaciones sólo Hosting, sin reglas/funciones.
