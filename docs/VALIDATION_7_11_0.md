# CodeGO Industrial 7.11.0 — red de placas USB

Fecha de trabajo: 09-11-2026, America/Mexico_City.

## Implementación

Hasta ocho placas coordinadas por el equipo, por USB directo o Agente local.
Cada placa puede tener un solo USB; si el equipo tiene uno, se conecta un hub de
datos al equipo y cada placa al hub. Una imagen I/Q/M/T/C y un motor Ladder.
No se añade transporte físico entre Arduinos, ejecución autónoma distribuida,
Wi-Fi/Bluetooth ni soporte universal de placas/hubs. Se usan los 12 perfiles
concretos existentes. La guía y el diagrama explican las conexiones.

Proyecto devices[{id,name,board}], main retrocompatible, symbol.device opcional.
Validación de GPIO/alias por placa, guardado, disponibilidad y firma de hardware;
monitores, inspector y señales de Palm muestran el dueño. Propuesta Palm completa
pines en otras placas cuando una está llena y conserva los del alumno.

Group agrupa codecs Firmata independientes; preflight de todas las capacidades
antes de configurar, verificación completa, cancelación de respuestas tardías
y parada común. SerialLink posee puerto/reader/writer/cola y cierra con espera
acotada; recuperación de errores UART con sustitución de stream. AgentGroup
hace lo mismo por SerialPort, propiedad exclusiva y watchdog de latidos. El
servidor impide carreras de adquisición contra conexión simple/preparación.
Cambiar pines/polaridad verifica los mismos enlaces. Cambiar topología cierra.
Si falta la red, Simular exige conexión o elección explícita de Planta. La
exportación autónoma de una red se bloquea y dirige a Conectar placas.

Identificación por número/color/nombre/modelo/tensión y referencias asignadas.
Localizar por cable usa permisos/eventos USB y enumeración del agente; detecta
retiro/reconexión, placa incorrecta, hub retirado, cancelación, timeout y cambio
de puerto; no abre USB ni adivina clones. Etiquetas HTML locales imprimibles.
Actividad de entradas resalta la tarjeta. No se usa un parpadeo en GPIO que
pudiera activar accidentalmente una carga del alumno. Serial Number disponible
se compara antes de conectar/preparar; sin SN se requiere selección consciente.

Puente 5.6.0, fuente y HEX Uno permanecen idénticos. Agente empaquetado incluye
multi-board-agent.cjs y nuevos módulos públicos. Sin dependencia nueva ni
soluciones privadas publicadas. Se conserva el agradecimiento a Sairus.

## Pruebas

- npm run check correcto; npm test: 581/581, incluidas 20 pruebas nuevas.
- tests/multi-board7110.test.cjs: GPIO repetidos entre placas y ocupados locales,
  alias de Leonardo, Nano A6 analógico secundario, ESP32 input-only, guardado,
  nombres/IDs válidos, firma, routing bidireccional y anillo de ocho perfiles,
  preflight sin configurar parcialmente, respuesta tardía tras invalidar,
  pérdida de respuesta, rechazo de exportación autónoma y propuesta Palm.
- tests/multi-agent7110.test.cjs: dos puertos y sus entradas/salidas, propietarios,
  duplicados, número de serie cambiado, watchdog, desconexión y cancelación
  durante handshake. SerialPort simulado; ningún USB físico se abre.
- scripts/audit-board-mapping.cjs: C++ real del puente contra los 12 perfiles y
  Nano ESP32 por GPIO; capacidades coinciden con schema/Firmata y modos/E/S.
  El fuente y HEX de 5.6.0 conservan el SHA-256 del manifiesto de 7.10.0.
- scripts/browser/verify-multi7110.cjs: nueve comprobaciones con Web Serial y
  Firmata reales, dos puertos eléctricos simulados Uno/Nano ESP32. Alta/modelo/
  nombre de placa por interfaz, D2/D3 repetidos sólo entre placas, ocupados,
  guardado/reapertura, USB duplicado rechazado, diagrama directo/hub, etiquetas,
  localización cancelada, cable equivocado, hub retirado y retirada/reconexión
  correctos. Cuatro combinaciones de pulsadores con polaridad mixta cruzan a
  la otra salida mediante Ladder; cambio de polaridad verifica ambos USB sin
  reabrirlos. Desconectar una placa apaga la sana y bloquea iniciar con entradas
  físicas hasta verificar. Reabrir no reanuda solo. Palm Beat reconoce notas y
  aplauso con los guantes en dos USB diferentes. Ocho tarjetas siguen accesibles
  a 320/768/1366 px; también se comprueban 390 px y ausencia de overflow.
- scripts/browser/verify-multi-agent7110.cjs: servidor Node/Socket.IO y UI reales,
  SerialPort simulado en proceso hijo. Localización exacta del puerto por cable,
  entradas cruzadas, propiedad de otra pestaña rechazada, remapeo sin reabrir,
  salidas estables con supervisión, pérdida de USB y reconexión detenida.
- verify-palm791-pins.cjs: regresión de una placa Uno/Nano ESP32 en 1P/2P,
  polaridades mixtas, variables propias, timers/GPIO, acierto y remapeo correcto.
- Worker/TOP6/recarga offline con 207 recursos y Novedades hasta abrirlas,
  persistencia, móvil y reducción de movimiento correctos.

Evidencia local: output/test7110.log, check7110.log, multi7110-unit.log,
multi7110-board-audit.log; output/playwright/multi7110-layout8.log,
multi7110-agent-release-final.log, multi7110-single-final.log,
7110-offline-local.log y 7110-notes-local.log; capturas/reportes JSON
multi7110-*. No se ejecutaron cargas de firmware ni se instalaron núcleos.

Fuentes primarias consultadas: [Web Serial en Chrome](https://developer.chrome.com/docs/capabilities/serial)
y [especificación Web Serial](https://wicg.github.io/serial/). Las afirmaciones
de la app corresponden a su código y evidencia, no a una certificación externa.

## Límites de la verificación

Pruebas con codecs, puertos USB y GPIO simulados. Sin placas ni hubs físicos
conectados. El fallo de cable, alimentación, driver o firmware diferente puede
requerir diagnóstico físico. El sistema para clase no garantiza comunicación
infalible ni sincronización eléctrica exacta entre placas.

## Publicación

study-do publicado por npm run deploy (sólo Hosting), versión final
`8c01c66fe4ad11e1`, tras check y 581/581 pruebas. El ZIP del Agente se volvió a
empaquetar con el diagnóstico de grupos (puertos y conteo de señales) completo;
el servidor y los tres módulos nuevos del archivo coinciden byte a byte con
las fuentes validadas. ZIP probado íntegro, 227 archivos permitidos.

Se exportó con node scripts/export-zolvek.cjs tras la publicación principal.
Copia comercial: 4/4 editoriales y build/check de 587 archivos; recorrido completo
local a 320/390/768/1366 px con nueve comprobaciones y sin errores JS. Fuentes
comerciales generadas por exportación, sin edición a mano de la copia.

La web principal pública supera las nueve comprobaciones de verify-multi7110,
la regresión Uno 1P/2P con polaridad mixta, Worker/TOP6 y recarga offline207,
Novedades/persistencia/móvil/reducción de movimiento. Sin errores JS.

La 7.11.0 comercial se publicó en `7ca0bf18cad8ba83` y ambas webs
superaron las nueve comprobaciones públicas, offline207/Novedades y Agente
con permiso de red local concedido. 218/222 archivos idénticos y nueve rutas
privadas ausentes por destino. Esta revisión queda sustituida por la publicación
7.11.1, que incorpora la explicación de ese permiso. Ver VALIDATION_7_11_1.md.
