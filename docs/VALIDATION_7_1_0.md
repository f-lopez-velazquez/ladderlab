# CodeGO Industrial 7.1.0 — Palm Beat 2.5D, pantalla completa, escáner de precisión y groove rítmico

29 de octubre de 2026. Palm Beat evoluciona a su versión 7.1.0 con un salto cualitativo integral:
- **Aprovechamiento de altura y pantalla completa (85%+)**: Escalamiento dinámico proporcional que aprovecha más del 85% del alto disponible en pantallas grandes y modo pantalla completa (`focus`), expandiendo la banda, cilindros neumáticos y tolvas sin bandas muertas.
- **Sistema de 3 bandas transportadoras sincronizadas**:
  - Banda Superior (`Track 0 / cy0`): Carril Amarillo (%I0.0 / %I0.2) con tracción vulcanizada independiente y pistones superiores alineados.
  - Banda Central de Fusión (`Track 1 / cy1`): Pista exclusiva para cápsulas combinadas de aplauso con núcleo dual de plasma y medallón dorado `[👏]`.
  - Banda Inferior (`Track 2 / cy2`): Carril Rojo (%I0.1 / %I0.3) con tracción vulcanizada y pistones alineados.
  - Separadores de canal de acero inoxidable pulido con franjas hazard y rodillos guía.
- **Claridad total de combinaciones de cajas**:
  - Cajas simultáneas ("1 rojo y 1 amarillo a la vez"): viajan en paralelo a la **misma coordenada horizontal (`cx = 0`)** sobre Banda Superior y Banda Inferior, acopladas a través de la Banda Central por una pesada barra cromada `[✋]═══[✋]`, franjas hazard y coupling badge con icono de palmas en mesa. Ambas cruzan el haz del láser en el idéntico milisegundo.
  - Color combinado ("aplaudir"): cápsula prismática octagonal fusionada con soldadura de plasma, medallón dorado de aplauso `[👏]` y placa `APLAUDIR · COMBINADO`, viajando sola por la Banda Central.
- **Manos animadas procedurales del operador (Live Operator Hands)**:
  - Estación de contacto con mesa de titanio y strike pads de neopreno.
  - Manos anatómicas vectoriales (cero emojis) con dedos articulados, pulgar oponible, muñequeras con LED del carril y vibromotor tipo moneda visible en la palma emitiendo ondas concéntricas `((( ~ )))`.
  - Cinemática viva: reposo con micro-respiración, elevación previa de anticipación (< 220 ms), azotamiento y compresión elástica en mesa con ondas de choque de compresión, doble azotamiento coordinado y elevación al aire con giro de 42° y aplauso central con estallido de rayos acústicos.
- **Feedback háptico en guantes (Mini Coin Motors & Web Vibration API)**:
  - Soporte de motores de vibración tipo moneda (ERM 1027/1030 3V o LRA) conectados a las salidas digitales D8–D11 (%Q1.0–%Q1.3) vía transistor NPN (2N2222) o MOSFET con diodo flyback 1N4148 hacia GND.
  - Web Vibration API (`navigator.vibrate`) integrada en `hitFX` y `missFX`.
  - Botón interactivo de prueba en cabina y ajustes (`⚡ Probar vibración háptica de guantes`).
- **Pórtico óptico de precisión**: Retículas en rieles superior (`▼ HIT ▼`) e inferior (`▲ HIT ▲`), marcas de guía de aproximación en la estera (-1, -1/2, -1/4 beat), corchetes HUD de fijación de blanco (`lock-on`) a $\le 250$ ms, ondas de choque radiales con chispas luminosas en cada acierto y carteles flotantes de calificación arcade (`¡PERFECTO!`, `¡BIEN!`, `VARIACIÓN`) con racha de combo.
- **Percusión y groove de estudio (Roland 808/909 PCM)**: Bombo con barrido de tono sub-grave (165 $\rightarrow$ 46 Hz) y saturación cálida, redoblante de doble cuerpo sintonizado (185 Hz y 280 Hz) con sizzle wire, y cluster metálico Roland de 6 osciladores para hi-hats y platillos.
- **Progresión rítmica ascendente y patrones desafiantes**: Patrones de doble golpe (corcheas `tap-tap`), galopes en tresillos (3 palmadas seguidas `tap-tap-tap`), dobles aplausos consecutivos (`clap-clap`) y cambios sincopados rítmicos que retan al jugador manteniendo la guarda física anti-traslape de 220 ms.
- **Groove musical enriquecido**: Conducción continua de hi-hat en 16avos, bombos sincopados (`slots 0, 8, 10, 14`), cajas fantasma (`ghost notes`), toms de relleno, caídas en platillos crash y campanas pentatónicas ascendentes según la racha de combo.
- **Aplastamiento progresivo por atasco (Box Crushing)**: Acumulación física y deformación en acordeón contra el tope de fin de línea con amortiguadores hidráulicos y parada de emergencia por atasco.
- **Vidas y capacidad personalizables**: Selector numérico y presets (3, 5, 8, 10) en la pantalla de bienvenida con sincronización inmediata.

## Comprobaciones locales y pruebas automatizadas

- **Sintaxis y coherencia de versiones**: `npm run check` aprobado; versión 7.1.0 sincronizada en `package.json`, `index.html`, `manifest.webmanifest`, `sw.js` y parámetros de caché.
- **Suite completa de pruebas de unidad (Node.js)**: 468/468 pruebas aprobadas en 53 suites de prueba (`npm test`).
  - Pruebas añadidas en `tests/palm-beat.test.cjs`: vidas configurables, atasco con deformación progresiva acotado a 64 cajas (sin fugas de memoria) y progresión por fases en orden estrictamente ascendente (Fase 1 individuales → Fase 2 palmas dobles en mesa → Fase 3 aplauso/combinado → Fase 4+ acordes/síncopas).
  - Pruebas añadidas en `tests/palm-sorter-audio.test.cjs`: estabilidad estricta del kit base de 9 tambores (`kit.size === 9`), síntesis y buffering de efectos táctiles PCM (`fxKit`: handclap, tableslap, pneumatic, jam-crunch, stick) e invocación segura de `hitFX` y `missFX`.
  - Smoke test headless en `tests/palm-beat-stage.test.cjs`: renderizado en Canvas virtual sin entorno DOM para 1P, 2P, cajas individuales, gemelas, cápsulas y cajas arrugadas en el retenedor.
- **Pruebas interactivas en Chromium (Playwright)**:
  - `scripts/browser/verify-palm710.cjs`: 15/15 comprobaciones superadas con 0 errores:
    1. Apertura correcta de cabina Palm Beat 7.1.0.
    2. Botones de presets (3, 5, 8, 10 vidas) actualizan vidas y texto explicativo dinámicamente.
    3. Entrada numérica personalizada actualiza el nivel activo inmediatamente.
    4. Pantalla de inicio conserva nombres independientes para 2 jugadores y barra de vidas.
    5. Cero desbordamiento horizontal en viewports de 1920x1080 (escritorio), 768x1024 (tableta) y 390x844 (móvil).
    6. Conteo pre-partida 3-2-1 sincronizado.
    7. HUD despliega vidas iniciales y contador `0/N` de cajas acumuladas.
    8. Clasificación correcta de caja cúbica 3D individual.
    9. Clasificación de segunda caja individual.
    10. Clasificación de cajas gemelas en paralelo sobre bandeja acoplada con consigna `2 PALMAS · MESA`.
    11. Clasificación de cápsula prismática octagonal combinada con consigna `APLAUDIR (COMBINADO)`.
    12. Fallo 1 registra caja retenida y actualiza contador de atasco a 1/N.
    13. Fallo 2 aplasta progresivamente la segunda caja contra la primera y activa alerta roja en el HUD.
    14. Fallo 3 llena la capacidad de la cinta (N/N), produciendo el paro total de emergencia por atasco.
    15. Pantalla de resultados refleja con precisión la proporción final de cajas acumuladas y capacidad.
  - `scripts/browser/verify-palm-claps.cjs`: 4/4 comprobaciones superadas (vistas reales, pausa, teclado/toque con 4 individuales, 2/3/4 simultáneas y 6 parejas, móvil 390 sin desbordamiento).
  - `scripts/browser/verify-palm-players.cjs`: 100% de aciertos en 1P y 2P completando sus secuencias sin fallos ni desincronización de AST.
  - `scripts/browser/verify-palm700.cjs`: 6/6 comprobaciones superadas (autoría visual de circuitos, asignación Uno D2–D5 / D8–D11, ledes en reposo y pausa sobre Web Serial simulado, clasificación de 21 objetos con 0 fallos y audio con Worker tolerante a bloqueo de 700 ms).

## Límites

- La prueba de atasco y aplastamiento progresa hasta el límite configurado de vidas (3 a 10 por defecto); internamente el buffer de cajas aplastadas está acotado a 64 unidades para prevenir fugas de memoria en partidas de duración prolongada.
- No se conecta hardware físico en este entorno; se valida rigurosamente el codec Firmata y el adaptador Web Serial con emulación de GPIO y flujos binarios.
- La distinción de gestos entre palmas en mesa y aplauso en el aire se fundamenta en la presentación gráfica y la consigna visual del juego; los pulsadores físicos registran cierres de circuito individuales o simultáneos a nivel eléctrico.

## Publicación y Despliegue Dual

Despliegue ejecutado conforme a las directrices oficiales:
1. `study-do`: Firebase Hosting versión `4c98351eb430878a`, URL: `https://study-do.web.app/` (212 archivos).
2. Sincronización comercial con `node scripts/export-zolvek.cjs` hacia `../zolvek-mx/stitch/site/productos/codego-industrial/app/`.
3. Validación y compilación de `../zolvek-mx`: `npm run test:editorial` (4/4 PASS), `npm run build` (581 archivos distribuidos).
4. Despliegue comercial en `zolvek-mx`: Firebase Hosting versión `96a40890327c20af`, URL: `https://zolvek-mx.web.app` / `https://zolvek.com.mx/productos/codego-industrial/app/`.
5. Verificación de producción con `scripts/browser/verify-palm-release.cjs` en ambos orígenes en vivo:
   - `https://study-do.web.app/`: HTTP 200, versión 7.1.0, endless true, blankLadderBlocked true, neonTwoPlayers true, offlineReload true, offlineWorkerStart true, homeTopSixSorted true, cachedResources 201, pageErrors 0.
   - `https://zolvek.com.mx/productos/codego-industrial/app/`: HTTP 200, versión 7.1.0, endless true, blankLadderBlocked true, neonTwoPlayers true, offlineReload true, offlineWorkerStart true, homeTopSixSorted true, cachedResources 201, pageErrors 0.
   - Portada `https://zolvek.com.mx/`: HTTP/2 200 OK.
