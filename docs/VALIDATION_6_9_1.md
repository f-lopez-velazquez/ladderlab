# CodeGO Industrial 6.9.1 — pie y Novedades

29 de octubre de 2026. Se elimina el literal Versión 5.0. La versión se
sincroniza desde package.json antes de comprobar/exportar. El aviso de notas
pendientes se basa en versión y contenido y se desactiva sólo al abrirlas.

Validación local:

- npm run check: sintaxis correcta.
- Sincronizador ejecutado dos veces: index.html conserva el mismo SHA-256,
  una sola metadata de versión y el pie 6.9.1.
- 5/5 pruebas UX existentes aprobadas.
- Chromium escritorio: parpadeo antes de leer, continúa tras recarga, se apaga
  al abrir, permanece leído después de recargar y vuelve si cambian las notas.
- Chromium móvil 390: indicador en Más y Novedades; se desactiva al abrir.
- Movimiento reducido: aviso estático, sin animación; cero errores JS.

Evidencia: output/playwright/release691-local.log y capturas release691-*.png.
- npm run deploy: 471/471 Node, sintaxis y paquete USB aprobados.
- Copia comercial: exportada desde LadderLogic, 4/4 editoriales y distribución
  de 579 archivos aprobados antes de publicar.
- Chromium sobre study-do: pie 6.9.1, pendiente hasta abrir, lectura persistente,
  nuevo contenido vuelve a avisar, móvil y movimiento reducido; cero errores JS.

Publicación verificada, sólo Hosting:

- study-do: 75500bce3fa39d65.
- zolvek-mx: a1ea2263965c75a0.
- Ambos orígenes: HTTP 200; Chromium verifica pie 6.9.1 y todos los estados
  de lectura/aviso en escritorio y móvil, incluido movimiento reducido.
- Comparación: 200 archivos coinciden byte a byte en cada origen; nueve rutas
  privadas ausentes. Portada Zolvek HTTP 200.
- Ambos orígenes: 199 recursos offline, recarga e inicio de partida con Worker
  sin conexión y TOP 6 ordenado; cero errores JavaScript.
- La primera navegación Chromium al origen comercial agotó su tiempo de
  espera; la repetición con DOMContentLoaded y QUIC desactivado pasó completa.

Evidencia productiva: output/playwright/release691-study.log,
output/playwright/release691-commercial-retry.log,
output/playwright/release691-offline.log y output/release691-bytes.log.
