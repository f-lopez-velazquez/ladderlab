# Palm Beat · pistón combinado opcional (7.14.0)

**Inicio de Palm Beat → Ajustes → Aplauso y palmas en mesa → Pistón combinado
para aplausos**. Está desactivado por defecto. Activarlo y pulsar **Guardar
configuración** añade sus referencias y su representación en planta. Guardar
el `.ladder` conserva la opción para transportarla a otro equipo.

El ajuste es independiente de **Cómo reconocer el aplauso**: funciona tanto con
los pulsadores de colores del modo actual como con **Aplauso separado**. Para
identificar físicamente mesa frente a choque entre guantes sigue siendo necesario
el contacto adicional del modo separado; el nuevo pistón virtual no lo detecta.

| Referencia | Nombre predeterminado | Origen / función |
| --- | --- | --- |
| %I1.6 | APLAUSO | Entrada virtual. OR de parejas en modo separado; dos guantes pulsados en el modo actual. No tiene GPIO propio. |
| %I1.5 | DETECTOR_COMBINADO | Sensor virtual del barril de aplauso en el lector. Si esta referencia ya tenía nombre, se conserva. |
| %Q6.0 | PISTON_COMBINADO | Bobina virtual que programa el alumno. Clasifica el barril de aplauso en COMBINADOS. |

## Programa

Construir con dos contactos NA y una bobina:

`APLAUSO (%I1.6) — DETECTOR_COMBINADO (%I1.5) — (PISTON_COMBINADO %Q6.0)`

**Programar → Pistón de la banda de aplausos → Añadir este circuito combinado a
mi Ladder** permite añadir explícitamente esa regla desde la interfaz gráfica.
Sólo se añade al pulsar el botón; activar el ajuste no crea lógica oculta ni
modifica los circuitos anteriores. Si ya hay una bobina %Q6.0, el asistente pide
revisarla y no añade un escritor duplicado.

Con la opción activa:

- Barril combinado de aplauso: DETECTOR_COMBINADO = 1, detectores de color = 0;
  se necesita PISTON_COMBINADO y los pistones de color deben quedar en reposo.
- Piezas separadas y sincronizadas: detectores de color activos, detector
  combinado = 0; se siguen usando los circuitos de color existentes.
- La presencia de APLAUSO sin objeto no acciona el nuevo pistón con la regla
  indicada y produce el error anticipado del juego.
- Un aplauso de pareja equivocada o mantenido no obtiene acierto por encender
  la bobina. El motor conserva el control de flancos, gesto y sincronización.

El comprobador de Ladder revisa ambos tipos de objeto y todas las parejas de
la modalidad. Si falta la nueva regla se muestra **Pistón combinado** junto a
las referencias necesarias. No se acepta sustituirla por los dos pistones de
mesa cuando el ajuste está activo. La programación vacía o una bobina permanente
tampoco superan la comprobación.

## Planta, juego y E/S

Al activarlo aparece un sensor virtual y un cilindro nuevo en planta. Se ven
sus nombres y direcciones en **Nombres y señales** y el monitor **E/S en vivo →
Pistones/Detectores**. El cilindro adicional sobre la banda de aplausos lleva la
marca **PC** y se extiende conforme a la nueva salida; los pistones de color no
se animan como clasificación del aplauso cuando se utiliza ese cilindro.

Las tres referencias son virtuales, sin pin Arduino. Para accionar un actuador
físico el alumno puede añadir una salida %Q propia con GPIO libre y usar el
contacto de PISTON_COMBINADO, junto a los temporizadores que necesite. No se cambia
el firmware ni el cableado existente. Guantes, LEDs y vibradores siguen funcionando
con su configuración anterior, incluido el enlace con varias placas.

Si %I1.6 o %Q6.0 ya están ocupadas por una variable del alumno al activar por
primera vez, el guardado explica el conflicto y se cancela antes de cambiar el
proyecto. Hay que reasignar aquella variable y sus contactos a otra referencia
libre. Nunca se reemplaza un GPIO ni una variable existente automáticamente. Si
un nombre nuevo ya está en uso, se añade un sufijo para no duplicarlo.

## Desactivar

Quitar la marca y guardar restaura el uso de los dos pistones de color para los
barriles combinados. Se ocultan en modo Operar las piezas de planta que añadió esta opción. En edición
permanecen atenuadas para conservar y reconocer el trabajo.
Se conservan sus variables, nombres, circuitos y geometría para reactivarla sin
perder el trabajo; las referencias ya creadas se identifican como virtuales e
inactivas. Los elementos que existieran antes en %I1.5 no se ocultan por el ajuste.
La categoría TOP6 distingue los ejercicios con pistón combinado; las categorías
anteriores conservan su identificador cuando la opción está desactivada.

Evidencia: VALIDATION_7_14_0.md. Pruebas con motor Game, Ladder, render y codec
Firmata reales, usando puerto/GPIO simulados. Ninguna placa física conectada ni
programada durante esta actualización.
