# Validación 6.5.0 — buzón privado de incidencias

Fecha: 23 de octubre de 2026.

## Alcance

- Botón **Reportar** en la navegación de escritorio y en `Más` para móvil.
- Formulario breve en dos pasos: tipo, resumen, comportamiento observado,
  resultado esperado, reproducción y correo opcional.
- Vista previa explícita del diagnóstico técnico antes de enviarlo.
- Persistencia en la colección privada `codegoIncidents` de Firestore del
  proyecto `study-do`.
- Bandeja de revisión por CLI con consulta, cambio de estado y borrado explícito.

## Privacidad y controles

El reporte no adjunta el proyecto, redes Ladder, imágenes ni datos de Arduino.
El diagnóstico puede desactivarse y sólo incluye versión, ruta, vista, práctica,
estado general, tamaño de pantalla, navegador, cantidades de elementos y hasta
cinco mensajes recientes sin traza. El contacto es opcional.

Las reglas permiten únicamente crear documentos que cumplan el esquema,
longitudes, tipos, categorías, fecha de servidor e identificador esperado. El
público no puede listar, leer, modificar ni borrar reportes. La interfaz añade
campo señuelo y espera local de 90 segundos entre envíos; la administración usa
la sesión autenticada de Firebase CLI.

## Pruebas locales

- `node --test tests/incidents65.test.cjs`: contrato de identificadores,
  validación, exclusión de proyecto/medios y configuración.
- `npm run test:incident-rules`: emulador Firestore; alta válida aceptada,
  lectura/edición pública y campos extra rechazados, reglas anteriores intactas.
- `node scripts/browser/verify-incidents65.cjs`: escritorio 1440×900 y móvil
  390×844, validación, diálogo, navegación, carga simulada y ausencia de
  desbordamientos o errores.
- `npm run check`, `npm test` (**409/409**), `npm run package:agent` y
  `git diff --check`.
- `verify-storyboard61.cjs`: 40/40 fichas, incluido 390×844.
- `verify-practices59.cjs`: 40/40 soluciones dentro del simulador, 40 cargas
  desde la app y 40 demos/1,002 pasos del portal.

## Operación

```sh
npm run incidents
node scripts/incidents.cjs list --all
node scripts/incidents.cjs show CG-AAAAMMDD-XXXXXXXXXXXX
node scripts/incidents.cjs update CG-AAAAMMDD-XXXXXXXXXXXX reviewing "En revisión"
node scripts/incidents.cjs update CG-AAAAMMDD-XXXXXXXXXXXX resolved "Corregido en 6.x"
```

No existe lectura pública del buzón; estas órdenes requieren la sesión local de
Firebase CLI con acceso al proyecto.

## Publicación y prueba productiva

- Reglas Firestore: ruleset `07fa4ec1-5942-4b12-9c98-682e8dcbbab1`.
- Hosting `study-do`: versión `5ede7ac072f3ba8b`.
- Hosting `zolvek-mx`: versión `994efcad280b82b5`.
- `https://study-do.web.app/` y
  `https://zolvek.com.mx/productos/codego-industrial/app/` aprobaron el flujo
  real de envío, UX y PWA en escritorio y 390×844.
- La bandeja autenticada recuperó cada reporte con su origen correcto; una
  lectura pública por referencia devolvió HTTP 403.
- Las dos referencias creadas por la prueba se eliminaron después de comprobarlas;
  el buzón quedó sin incidencias nuevas.
- Los **188** recursos PWA coinciden byte a byte en ambos destinos y cuatro
  rutas privadas permanecen fuera de Hosting. La portada Zolvek respondió 200.
