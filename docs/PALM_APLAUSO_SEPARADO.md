# Palm Beat · aplauso separado opcional (7.13.0)

Por defecto se conserva el comportamiento actual: tanto el barril combinado
como dos barriles separados y sincronizados se resuelven con los pulsadores de
sus colores. Ningún proyecto existente necesita activar la opción.

Desde 7.13.1 el botón **Ajustes** está arriba a la derecha en el inicio de
todas las vistas del juego, también combinado con Ladder o planta. Lo pueden
abrir los alumnos, sin cambiar de modalidad ni entrar como profesor. Abre
directamente **Aplauso y palmas en mesa → Cómo reconocer el aplauso →
Aplauso separado: juntar las palmas**. Pulsar
**Guardar configuración** y guardar el `.ladder` si se transportará a otro equipo.
El selector también aparece en Guantes.

| Objeto | Modo actual, por defecto | Aplauso separado |
| --- | --- | --- |
| Un barril de un color | Pulsar ese color | Igual |
| Barriles separados en bandas sincronizadas | Pulsar sus colores a la vez | Igual |
| Barril combinado con dos colores | Pulsar ambos colores | Control independiente de esa pareja |

En el modo separado, dos pulsadores de mesa no sustituyen el control de aplauso;
el aplauso tampoco sustituye las dos palmas en mesa. Se mantienen los gráficos,
ritmo, generación de patrones, sonido, puntuación, vistas y circuitos existentes.

## Teclado, pantalla y planta

Los controles de pareja están bajo **Choques de pareja**, con los nombres de
los dos colores. Usar el botón de la pareja o las teclas 1–6, si no están ya
asignadas a un guante. Las teclas habituales de color siguen siendo palmas en
mesa. Planta añade un pulsador APLAUSO por pareja activa. Puede utilizarse a la
vez que Ladder y juego, con la misma entrada lógica.

## Arduino

Los cuatro pulsadores originales sólo informan qué guantes están presionados;
no indican si chocaron entre sí o contra la mesa. Para distinguir el gesto con
hardware se necesita un contacto/sensor independiente por pareja, conectado a
una entrada libre. No se instala un detector físico inexistente por software.

| Entrada lógica | Contacto de aplauso |
| --- | --- |
| %I2.0 | Amarillo + rojo |
| %I2.1 | Amarillo + verde |
| %I2.2 | Amarillo + blanco |
| %I2.3 | Rojo + verde |
| %I2.4 | Rojo + blanco |
| %I2.5 | Verde + blanco |

Un jugador utiliza sólo %I2.0. Dos jugadores pueden usar las seis parejas. En
modo USB, el inicio comprueba las parejas de la secuencia finita o todas las de
la modalidad cuando la generación es infinita. En mixto se pueden combinar
pulsadores Arduino de mesa y botones/teclas de aplauso de la app.

**Guantes → Preparar mapa compatible** propone pines libres, conservando todos
los asignados. También se puede elegir placa + pin directamente en E/S. No se
reutilizan GPIO ocupados y se respetan los reservados para I²C. La preparación
no aplica cambios hasta confirmarlos en la tabla. Si faltan pines, las señales
pendientes se indican; se puede usar la ampliación de placas existente. LEDs y
vibradores siguen siendo opcionales. El puente y los HEX no cambian.

Cada contacto puede configurarse a GND/activo LOW o a positivo/activo HIGH con
la polarización correspondiente, igual que las demás entradas. El monitor USB
conserva su lectura eléctrica real por GPIO.

## Pistón opcional de la banda de aplausos

Desde 7.14.0 el mismo apartado de Ajustes ofrece **Pistón combinado para aplausos**,
desactivado por defecto. Si se habilita, se programa APLAUSO + DETECTOR_COMBINADO →
PISTON_COMBINADO y los detectores de color quedan sólo para las piezas de mesa.
Guía: [PALM_PISTON_COMBINADO.md](PALM_PISTON_COMBINADO.md).

## Relación con Ladder cuando el pistón combinado está desactivado

La señal APLAUSO es independiente de los pulsadores de mesa al juzgar el gesto.
Al activarla, la cabina comunica también sus dos colores lógicos a %I0.0–%I0.3;
por eso los circuitos **pulsador + detector → pistón** siguen funcionando sin
reescribirlos. Esa combinación lógica no modifica la lectura eléctrica de los
GPIO de mesa. E/S y Nombres y señales explican el origen; el alumno también puede
leer directamente los contactos %I2.0–%I2.5. Los detectores y pistones continúan
siendo virtuales.

Al desactivar la opción se restaura el comportamiento actual. Los pines y nombres
adicionales ya configurados se conservan; esos controles dejan de intervenir en
la partida. Pausa, reinicio y cambio de fuente exigen soltar los controles. El
TOP6 usa una categoría distinta para cada modalidad de control.

## Verificación

Pruebas con motor Game, intérprete Ladder, Web Serial y codec Firmata reales;
puerto y niveles eléctricos simulados. Se comprobaron ambos gestos válidos y
sus confusiones, seis parejas, 1P/2P, controles de planta, persistencia, ocupados,
liberación/pausa, programa vacío y entrada Arduino independiente. No se conectó
ni programó una placa física. Evidencia: VALIDATION_7_13_0.md.
