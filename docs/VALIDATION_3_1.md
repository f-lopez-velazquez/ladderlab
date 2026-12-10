# Validación de LadderLab 3.1

4 de octubre de 2026. Entorno de desarrollo: Linux, Node 26.1.0. Las pruebas no abren el Arduino real conectado al equipo.

## Automatizada

`npm run check` y `npm test`: 32 pruebas correctas. Incluyen motor Ladder, tablas de verdad del circuito de prueba, TON/TOF/TP, estados de mandos, caja/banda/sensor rotado, conservación de volumen, bloqueo de ciclos hidráulicos, múltiples llenados/vaciados, límites del elevador, conflictos de órdenes, importación y validación, generador de firmware y agente con SerialPort simulado.

## Navegador Chromium / Playwright

Comprobaciones realizadas contra el servidor local:

- Escenario de transporte y depósito; bomba activa y volumen creciente al operar el selector.
- Elevador: pulsación sostenida aumenta posición; liberación y parada.
- Doble clic abre propiedades; cambio de ancho; arrastre mueve la posición; deshacer restaura.
- Conversión de peldaño a grafo, eliminación de cable con error de terminal y reconexión que restaura el programa válido.
- Biblioteca superior, ocultación del inspector y restauración del espacio.
- Carga de una imagen PNG, serialización e importación que preservan el contenido y las referencias.
- Vista previa con Servo y descarga real de `LadderLab.ino`.
- Capturas renderizadas y comprobación de ancho de página a 390, 768, 1440 y 1920 px; sin desbordamiento horizontal de página. Los lienzos mantienen su desplazamiento interno.
- Agente aislado en puerto 31333 con CH340 simulado: selección de entradas virtuales, conexión, Simular, NA activa Q0.0 y NC la desactiva. El log serie contiene las escrituras Firmata de D13 HIGH y LOW.
- Sin excepciones JavaScript en estas rutas verificadas.

Se intentó WebKit local, pero no pudo arrancar por ausencia de `libicudata.so.74`. No se presenta como prueba aprobada de Safari. Firefox y SO distintos de Linux no se ejecutaron en esta revisión.

## Compilación Arduino real, sin carga a placa

Se descargó Arduino CLI del distribuidor oficial en un directorio temporal aislado; se instaló `arduino:avr@1.8.8` y Servo. Se compiló sin errores:

| Programa | Placa | Flash | RAM global |
| --- | --- | --- | --- |
| Depósito exportado, señales virtuales sin pines | Uno | 478 B | 73 B |
| Elevador exportado + Servo | Uno | 1494 B | 50 B |
| Grafo OR + TON + TOF + TP + GPIO | Uno | 1582 B | 225 B |
| Grafo OR + TON + TOF + TP + GPIO | Mega | 2206 B | 225 B |

En proyectos sin entradas físicas parte de la lógica puede ser eliminada por el optimizador. La compilación verifica el firmware generado para esos programas y configuraciones, no cualquier biblioteca ni el funcionamiento electromecánico de un montaje.
