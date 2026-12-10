# PC_SIMU: inventario funcional y alcance de LadderLab 4.0

Revisión: 4 de octubre de 2026. Este inventario separa lo documentado sobre PC_SIMU de lo implementado aquí. **No es una afirmación de equivalencia completa ni una enumeración certificada de todas sus versiones.** No se reutilizan ejecutables, imágenes ni código de PC_SIMU.

## Fuentes y repositorios consultados

- [CanalPLC, página de PC_SIMU del autor](https://canalplc.blogspot.com/p/pcsimu.html): simulación de procesos, intercambio de E/S e integración con controladores. [Historial del autor](https://canalplc.blogspot.com/) describe ampliaciones de PC_SIMU 3, incluidas imágenes personalizadas, balizas, motor paso a paso, taponadora y etiquetadora. Las funciones cambian según versión.
- [Ayuda original reproducida: objetos de simulación](https://es.scribd.com/doc/225722246/11-Pc-simu-Objetos-Simulacion) y [manual reproducido](https://es.scribd.com/doc/237964602/Manual-PC-Simu): copias de consulta en un tercero, no distribución oficial verificada. Se usan para identificar familias y relaciones; deben contrastarse con la ayuda de la versión instalada antes de afirmar compatibilidad exacta.
- [OpenPLC Editor](https://github.com/Autonomy-Logic/openplc-editor), revisión `37cdb6add403d99791071bdac0e9ba3784015a6a`, GPL-3.0: inspección con Git de conexiones entre nodos, terminales y validación. Referencia de arquitectura; **no se ha incorporado su código**.
- [matiec](https://github.com/beremiz/matiec), revisión `3a41303bcb4e50403417bc39c63f88981d7d961e`: consulta de `lib/timer.txt`, cuyo encabezado declara LGPL, para contrastar estados de TON/TOF/TP. Implementación independiente y pruebas de límites, sin copiar el bloque de biblioteca.
- [Arduino CLI: inicio y compilación](https://docs.arduino.cc/arduino-cli/getting-started/), [repositorio](https://github.com/arduino/arduino-cli): diferencia entre simular, intercambiar E/S y compilar/cargar firmware; gestión de bibliotecas mediante el toolchain oficial.

Los clones de referencia se guardaron temporalmente fuera del proyecto. No se añadieron dependencias de estos editores ni se cambió la licencia del proyecto. Los gráficos del simulador son SVG/CSS propios y sprites 2D generados para motor/bomba y las imágenes del usuario se guardan dentro de su archivo.

## Mandos, sensores e indicación

| Familia documentada | Función e interacción | Estado en LadderLab |
| --- | --- | --- |
| Interruptor | Mantiene la entrada hasta una nueva operación. | Selector 0/I, estado inicial configurable. |
| Pulsador | Entrada momentánea durante pulsación; vuelve al soltar. | NA y NC; ratón, tacto, Espacio y Enter; liberación por pérdida de foco. |
| Selector | Selecciona posiciones estables. | Dos posiciones. Selector multiposición pendiente. |
| Teclado | Produce combinaciones de señales según tecla. | Pendiente. |
| Preselector | Introduce un valor numérico para el controlador. | Pendiente; memoria actual BOOL. |
| Final de carrera | Detecta fin de recorrido de un mecanismo. | Integrado en cilindro y elevador con direcciones independientes. |
| Proximidad | Detecta objetos dentro de una zona. | Sensor de presencia geométrica sobre cajas; sin discriminación de material. |
| Barrera emisor/receptor | Cambia una entrada al interrumpir el haz. | La zona de presencia permite el caso básico; emisor/receptor separados pendientes. |
| Reflexión / retroreflectivo | Detección con reflector o superficie. | Pendiente como modelo óptico diferenciado. |
| Detector analógico | Devuelve una magnitud continua. | El tanque calcula volumen continuo internamente; entradas analógicas al PLC pendientes. |
| Piloto / LED | Indica una salida. | Color, tamaño, dirección y estado luminoso configurables. |
| Visualizador / texto variable | Representa valores o mensajes. | Texto estático y volumen/posición de conjuntos; display numérico genérico pendiente. |
| Imagen / sonido | Representa o anuncia un estado. | PNG/JPEG/WebP libre con posición, escala y rotación; sonidos y conmutación entre imágenes pendientes. |
| Indicador de barra / potenciómetro | Presenta o fija una variable analógica. | Nivel del tanque; mando analógico genérico pendiente. |
| Protección | Representa interruptores y estados de protección. | Termomagnético con apertura, cierre, disparo manual y rearme; sin cálculo eléctrico térmico/magnético. |
| Paro de emergencia | Mantiene la cadena abierta hasta rearme. | Mando enclavado NC. Es simulación lógica, no certificación de una función de seguridad. |

## Actuadores, materiales y conjuntos

| Familia documentada | Función e interacción | Estado en LadderLab |
| --- | --- | --- |
| Motor | Movimiento asociado a salida de control. | Sprite 2D e indicador animado con referencia Q/M/T; comparte orden con bandas/bombas. Sin modelo de corriente, par o inercia. |
| Cinta transportadora | Desplaza objetos apoyados sobre ella. | Velocidad, reversa por signo, orientación, recirculación opcional; cajas asociadas y detección de presencia. |
| Cilindro doble efecto | Dos órdenes y posiciones extremas. | Extender/retraer, duración de recorrido y dos sensores; órdenes simultáneas detienen movimiento y muestran conflicto. |
| Cilindro sin vástago / giratorio | Traslada o gira objetos con límites. | Pendiente como componente diferenciado. |
| Ventosa | Sujeta y libera objetos. | Pendiente; el brazo usa una pinza lógica y el cilindro empuja cajas; no equivalen a un modelo de vacío. |
| Puerta de garaje | Apertura/cierre y finales de carrera. | Implementada: dos órdenes, duración de recorrido, finales abierto/cerrado asignables y bloqueo de órdenes opuestas. Escenario completo incluido. |
| Depósito | Acumula fluido; sensores cambian por nivel. | Capacidad, volumen inicial, caudal de vaciado, umbrales bajo/alto y direcciones internas. |
| Válvula | Permite/interrumpe circulación. | Electroválvula BOOL, referencia de salida y destino hidráulico. |
| Tubería | Une elementos del proceso. | Enlace dirigido entre bomba, tubería, válvula y tanque; trayecto automático y animación del caudal. |
| Generador de objetos | Crea piezas por orden o intervalo. | Cajas iniciales y duplicación manual; generador temporizado pendiente. |
| Caja / saco / áridos / botella / lata | Materiales transportables. | Caja; los demás requieren modelos nuevos. Una imagen decorativa no adquiere física automáticamente. |
| Piezas de metal/plástico/color | Materiales con propiedades detectables. | Caja con color editable; detector por color implementado, material pendiente. |
| Tope | Retiene objetos transportados. | Pendiente. |
| Motor paso a paso | Movimiento discreto. | Pendiente; no se presenta la animación del motor común como equivalente. |
| Baliza, taponadora y etiquetadora | Señalización y operaciones de producción. | Torreta de tres luces y sirena implementadas; taponadora y etiquetadora pendientes. |
| Elevador | Conjunto solicitado para LadderLab. | Tres plantas, órdenes de subir/bajar, sensores inferior/intermedio/superior y tiempo de recorrido. No se atribuye a PC_SIMU sin evidencia específica. |

## Contrato de interacción implementado

- Doble clic abre propiedades. El inspector permanece como alternativa; teclado y campos numéricos evitan depender exclusivamente del arrastre.
- Las entradas de mandos/sensores son `%I`; las salidas/órdenes son `%Q` o `%M`. Un mismo `%Q` puede accionar motor y banda. Dos fuentes de planta que escriban la misma entrada producen un error de diagnóstico.
- Una caja se asocia a la banda al soltarla sobre ella, o seleccionando la banda en propiedades. El movimiento modifica el estado de simulación, no la posición guardada. Hay caída vertical, recepción en superficies horizontales y transferencia a destinos declarados; no se resuelven colisiones entre cajas.
- Cada bomba tiene un origen opcional (tanque o suministro externo), caudal y destino. Se sigue su circuito hasta un tanque. Una válvula cerrada, un ciclo, falta de destino, tanque cerrado lleno o fuente vacía impide transferencia. Un tanque abierto recibe caudal y registra el exceso como derrame. Se conserva el volumen entre depósitos. No se calculan presión, pérdida de carga o cavitación.
- Los sensores de tanque usan `nivel >= umbral`. Los finales inferior/superior de los actuadores usan tolerancia del 1,5 % del recorrido; el sensor intermedio está en 50 % con tolerancia de 3 %.
- Al conectar una placa, la fuente predeterminada es su entrada física. Elegir **Planta → salidas físicas** hace que los mandos y sensores virtuales alimenten el mismo programa y que sus `%Q` se envíen a los pines asignados. Cambiar de fuente detiene antes la ejecución.
- El Ladder es un plano continuo de cableado libre acíclico; las redes serie/bypass anteriores se migran automáticamente. Las entradas múltiples de un nodo representan OR; un contacto agrega su condición AND. Una bobina/temporizador termina en el riel derecho. Se conserva el orden de evaluación del programa importado; arrastrar un símbolo no reordena las escrituras.
- TON, TOF y TP utilizan tiempo monótono; detención reinicia su estado. El scan del navegador y su pausa en segundo plano no equivalen a un PLC de tiempo real.

## Límites comprobables

Las pruebas incluyen tablas de verdad del circuito de prueba (ocho combinaciones), límites de los tres timers, ciclos de nivel, extremos de elevador, sensores, controles, volumen, persistencia, grafos inválidos y protocolo con USB simulado. Eso no demuestra ausencia de errores en toda combinación imaginable, toda biblioteca Arduino o todo equipo. Los modelos de proceso son didácticos; no sustituyen cálculos industriales ni el ensayo del hardware real.

## Referencia visual de la revisión 3.2

- [Ernesto Tolocka: simulación con PC_SIMU y CADe_SIMU](https://www.profetolocka.com.ar/2016/12/22/simulacion-con-pc_simu-y-cade_simu/), tutorial original con capturas de ambos programas y un ejemplo de puerta de garaje. Se inspeccionaron las capturas: barra superior compacta, biblioteca por símbolos, superficie de dibujo predominante y propiedades de entradas/salidas. Las capturas se usaron como referencia y no se distribuyen en esta aplicación.
- [SimulIDE: circuito](https://simulide.com/p/circuit/) y [lienzo](https://simulide.com/p/circuit-canvas/): documentación del editor para interacción entre componentes, pines y cables. La geometría Ladder es implementación propia: símbolo y puertos comparten coordenadas; los trazos llegan al extremo exacto del símbolo.

La remodelación adopta esas convenciones de taller: barras de 38 y 34 px, biblioteca lateral compacta, propiedades bajo demanda, paneles ajustables y dibujo 2D. No reproduce marcas, recursos gráficos ni código de los programas de referencia.


## Ampliación 4.0

Se añadieron sirena, torreta, semáforo, detector de color, desviador, elevador de pallets, rack y brazo giratorio con pinza. El catálogo tiene 27 tipos y ocho escenarios ejecutables. Estos modelos son propios; no se atribuye a PC_SIMU una equivalencia que no se haya documentado.

La sirena se implementa con Web Audio y se inicia después de una acción del usuario; se respetan las restricciones de reproducción del navegador. Referencias primarias: [W3C Web Audio](https://www.w3.org/TR/webaudio-1.0/) y [política de Web Audio de Chromium](https://developer.chrome.com/blog/web-audio-autoplay). La revisión visual mantiene la referencia del [tutorial original de Tolocka](https://www.profetolocka.com.ar/2016/12/22/simulacion-con-pc_simu-y-cade_simu/).

Límites explícitos: los racks no descargan automáticamente; el desviador transfiere lógicamente a un destino; la pinza sujeta por proximidad y no simula presión; la caída no incluye choques entre piezas; la física no se exporta al Arduino.
