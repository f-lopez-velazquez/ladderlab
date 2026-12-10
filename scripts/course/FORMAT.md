# Formato de una práctica (CodeGO Industrial 6.0)

Cada práctica es un módulo CommonJS `scripts/course/practices/pNN.cjs` que exporta un objeto. Modelo completo: `p01.cjs`. Todo se valida con
`node scripts/course/check-practice.cjs NN` (esquema + simulación con los motores reales + El Supervisor).

## Idea de la práctica
Una situación REAL de industria o comercio. El alumno recibe la planta armada y el Ladder en blanco. **Nunca se publica el Ladder**:
`reference(L)` es un programa de referencia PRIVADO que demuestra que el reto es realizable (el alumno nunca lo ve). Cada práctica es más difícil que
la anterior: más equipos sincronizados, más condiciones, más seguridad. El texto es claro y breve: un objetivo, qué debe lograr la máquina, y pistas
conceptuales que **no** dan el Ladder.

## Campos
| Campo | Regla |
|---|---|
| `id` | Número 1–40. |
| `title` | 10–70 caracteres, concreto (qué máquina o proceso). |
| `level` | `Básico`, `Intermedio`, `Avanzado`, `Experto` o `Maestría` (P26–P40). |
| `time` | Minutos estimados (30–180). |
| `scenario` | 40–220 caracteres: dónde estamos y qué ocurre en la vida real. |
| `objective` | 30–150 caracteres: UNA frase de lo que hay que lograr. |
| `goals` | 3–6 metas OBSERVABLES (qué hace la máquina), 20–170 c/u. Nunca instrucciones de programación. |
| `concepts` | 2–4 etiquetas cortas para el docente. |
| `roles` | `{ NOMBRE_SEÑAL: 'qué es y para qué sirve' }` para CADA señal de entrada/salida de la escena (≥ 12 caracteres). |
| `hints` | EXACTAMENTE 3 pistas conceptuales (Entender / Organizar / Comprobar). Ayudan a pensar (tablas de estados, qué significa cada señal, qué orden de eventos) sin decir qué bloques poner ni dónde. |
| `trouble` | 2–4 síntomas posibles y dónde mirar, sin dar la solución. |
| `questions` | 2–3 preguntas de análisis para el cuaderno. |
| `startState` / `endState` | (opcionales) frases del estado inicial y final de la planta. |
| `scene(S)` | Construye la planta (ver abajo). |
| `reference(L)` | Programa de referencia PRIVADO (ver abajo). |
| `supervisor` | Guion de El Supervisor (ver abajo). |
| `story` | **Historieta** (6.0): 4–8 viñetas que cuentan la situación en español coloquial; ver más abajo. |
| `variants` | (recomendado) `{ nombre: (L) => programa saboteado }` con un error típico. Cada variante lleva `expectShout` en `supervisorExpect` (ver check-practice). |

## scene(S)  — kit en `scripts/course/kit.cjs`
```js
scene(S) {
  S.note('TÍTULO DE ZONA', 60, 40, 640);                 // rótulo
  S.button('S1_MARCHA', '%I0.0', 150, 300);              // pulsador NA (también S.nc, S.switch, S.estop, S.breaker, S.lamp)
  const tk = S.add('tank', 'TK1_MEZCLA', '', 700, 160, { capacity: 100, level: 0, lowAddress: '%I0.4', highAddress: '%I0.5', reverseAddress: '%Q0.4' });
  const pump = S.add('pump', 'B1_AZUL', '%Q0.0', 0, 0, { rate: 12, faultAddress: '%I0.6' });
  S.dock(tk, 'in', pump, 'out');                         // mueve `pump` para que su puerto out encaje con tk.in y los enlaza
  S.mount(sensor, belt, 300);                            // monta sensor/alimentador sobre la banda a 300 px del inicio
  S.cargo('CAJA_1', belt, 40, { color: '#e53935' });     // caja apoyada en la banda
}
```
- `S.add(type, label, address, x, y, patch)`: crea el objeto y registra el símbolo (nombre = label). Entradas `%I0.0…%I1.7`, salidas `%Q0.0…%Q1.7`, marcas libres `%M8+`.
- **Los nombres (label) de las señales son únicos** y se usan en `roles`, en `reference` (`'@NOMBRE'`) y en `supervisor` (por nombre).
- Coloca primero lo grande y acopla lo pequeño con `S.dock(fijo, puertoFijo, movil, puertoMovil)`. Puertos y uniones válidas: `PORT_DEFS` y `LINK_RULES` de `public/plant-engine.js`.
  Tanque: entradas `in` (lateral) / `in_top` (arriba), salida `out`, tapa `top` (mezcladora), paredes `wallL`/`wallR` (detector de color). Bomba `in`/`out`. Banda `in`/`out`/`surface`. Desviador `in`/`out_a`/`out_b`.
- La escena cabe en 1400 × 800 px. Deja espacio para rótulos. Un `label` por zona ayuda a leer la planta.
- Líquidos: `water_source` con `fluid:'water'|'blue'|'yellow'|'red'|'green'`. Un depósito sin sensores de nivel no es controlable: pon `lowAddress`/`highAddress`.
- Física real: bomba sin líquido ≈ 5 s y se quema; bomba contra válvula cerrada se sobrecalienta; depósito lleno con `overflow:true` derrama; motor con marcha directa e inversa a la vez se quema; elevador/cilindro/garaje con dos órdenes opuestas fallan; una banda detenida no mueve cajas; una caja sin destino cae al piso.

## reference(L)  — DSL en `kit.cjs`
```js
L.coil('@M1', ['@S2_PARO', '@S1_MARCHA'], ['@S2_PARO', '@M1']);     // (PARO Y MARCHA) O (PARO Y M1)  → bobina normal
L.set('@Q', ['@a']);  L.reset('@Q', ['@b']);                        // bobinas SET / RESET
L.ton('T1.0', [['@S1']], 3000);  L.tof('T1.1', [['@S1']], 4000);  L.tp('T1.2', [['@S1']], 800);   // temporizadores (ms): se leen como contacto 'T1.0'
L.ctu('C0', [['@SENSOR']], 5, '@RESET_BIT');  L.ctd('C1', [['@X']], 5);  // contadores: se leen como contacto 'C0'
const e = L.rise('@S1');        // marca de un ciclo en el flanco de subida (L.fall para bajada)
const m = L.m();                // siguiente marca libre %M8.x
```
- Términos: `[[a, b], [c]]` = (a Y b) O c. `!x` = contacto NC. `'@NOMBRE'` = dirección del símbolo con ese nombre; también valen direcciones `'%I0.0'`, `'T1.0'`, `'C0'`.
- Un solo bloque escritor por temporizador/contador. Cada bobina normal con su condición completa; usa marcas `%M` para estados.
- Pulsador NC físico (`S.nc`): vale 1 en reposo y 0 apretado: el contacto «normal» de esa señal conduce en reposo.
- Todas las redes se evalúan de arriba abajo en cada ciclo; una escritura se ve en las redes siguientes.
- El programa de referencia debe hacer pasar TODO el guion de El Supervisor **sin que grite**.

## supervisor  — El personaje
```js
supervisor: {
  intro: 'Soy el Supervisor. Voy a probar tu … Tú sólo sigue mis indicaciones.',
  ready: 'Cuando … esté lista, pulsa SIMULAR y empezamos la prueba.',
  steps: [ Paso, … ],                       // 7–18 pasos
  rules: [ Regla, … ],                      // vigilancia propia de esta práctica (desperdicio, seguridad)
}
```
**Hablas SIEMPRE como operador/jefe de planta. El Supervisor JAMÁS menciona el programa, el Ladder, contactos, bobinas, temporizadores, contadores, marcas, flancos, SET/RESET, peldaños ni código.**
Sólo dice: «Aprieta el botón verde MARCHA», «Gira el selector», «Espera tres segundos y mira…», y reacciona a lo que ve en la máquina: quemado, derrame, puerta abierta en movimiento, riesgo, desperdicio.
Voz: mexicano de taller, directo, con humor; ok (aplaude), fail (se decepciona). Sin groserías ni emojis.

### Paso
```js
{ id: 'arranque', title: 'Arranque con un toque',                      // título corto para la demostración
  say: 'Aprieta el botón verde MARCHA y suéltalo.',                   // indicación (≤ 130 c.)
  act: { press: 'S1_MARCHA' },                                         // acto del alumno
  expect: { all: [ { sig: 'M1_VENTILADOR', is: true } ] },            // lo que debe ocurrir (condición)
  within: 3,                                                           // s de espera máxima tras el acto
  ok: '¡Arrancó!', fail: 'Apreté MARCHA y no arrancó.',                // frases del Supervisor (≤ 120 c.)
  note: 'Qué se observa y por qué (voz de maestro, sin código).',      // demostración
  avoid: 'Qué NO debe ocurrir.',                                       // demostración
  look: 'M1_VENTILADOR', nag: 'texto si tarda mucho', settle: 0.25 }  // opcionales
```
**Actos** (`act`): `{press:'Nombre'}` (pulsador: aprieta y suelta; selector: lo pone en 1), `{hold:'Nombre', s:4}` (mantiene s segundos), `{toggle:'Nombre'}` (selector a 1), `{toggleOff:'Nombre'}` (selector a 0),
`{release:'Nombre'}`, `{wait: 3}` (el alumno espera y mira), `{none:true}` (sólo observar), `{all:[ {hold:'A', s:4}, {press:'B', after:1.5} ]}` (varios a la vez; `after` en s).
Llamadas de elevador: `{press:'E1.call1Address'}`, `{press:'E1.car2Address'}`.
**Condiciones** (`expect`, `rules[].when`):
`{sig:'Nombre', is:true|false}` valor de una señal (por nombre de objeto/símbolo o dirección);
`{obj:'Nombre', key:'pct', op:'>=', value:80}` estado de un objeto (`key`: pct, volume, position, flow, temperature, stored, discarded, detected, active, burned, overheated, runningDry, fault, jammed, doorPosition, spilled, drained, reading, stirring…; `op`: `>=`,`<=`,`>`,`<`,`==`,`!=`,`between`);
`{holds:{ref:'RACK_A', color:'#e53935', notColor:'#43a047'}}` el rack guarda una pieza de ese color / de otro color;
`{all:[…]}`, `{any:[…]}`, `{not:…}`.
**Reglas propias**: `{ id:'bomba-llena', when:{…}, for:1.5, say:'¡…!', severity:'danger'|'waste'|'warn', mood:'angry', target:'Nombre' }`.
Ya vigila SOLO (no lo repitas): motor quemado/sobrecalentado/inversión brusca, bomba en seco/quemada/contra válvula cerrada/con tanque lleno, derrame, banda atascada, caja caída, paro de emergencia ignorado, elevador (puerta/movimiento), órdenes opuestas, mezcladora en vacío, empuje contra el tope.
Agrega reglas para desperdicios y riesgos propios de tu proceso (p. ej. «banda girando vacía 8 s», «válvula abierta con el tanque lleno», «caja mal clasificada»).

### Reglas del guion
- Los pasos prueban lo pedido, incluyendo al menos UN caso difícil (prioridades, simultaneidad, falla, paro de emergencia, cancelar a medias).
- Termina con la planta en reposo. Duración total de la demostración ≤ 150 s.
- Cada `expect` debe cumplirse con tu `reference` dentro de `within`.


## story — la historieta (6.0)
Cuenta la práctica como una historieta, con el arte real de la planta recortado alrededor de los equipos que importan, etiquetas de dirección (Q0.1, I0.2…) y El Supervisor comentando. Voz coloquial y cercana, como un maestro de taller que cuenta una anécdota; sin hablar de programación.
```js
story: [
  { kind: 'escena', title: 'Lunes por la mañana', text: 'Doña Rosa abre la cocina económica y el humo no sale…', focus: ['M1_VENTILADOR'], say: '¡Aquí huele a quemado!', boom: '¡ZZZ!' },
  { kind: 'maquina', title: 'Así funciona', text: '…', focus: ['S1_MARCHA', 'M1_VENTILADOR'], at: 'arranque' },   // `at`: paso del guion para tomar la foto de la planta en ese momento
  { kind: 'peligro', peligro: 'quemado', title: 'Lo que NO debe pasar', text: '…', focus: ['M1_VENTILADOR'], say: '¡Se quemó el motor!' },
  { kind: 'meta', title: 'Misión cumplida', text: '…', focus: ['M1_VENTILADOR', 'H1_PILOTO'], at: 'paro' },
]
```
- `kind`: `escena` (siempre la primera), `maquina`, `peligro` (con `peligro`: quemado, derrame, seco, atasco, choque, caida, puerta o general) y `meta` (siempre la última). Al menos una de `peligro`.
- `focus`: 1–4 etiquetas EXACTAS de equipos de la planta. Aparecen recortados, con su etiqueta y su dirección.
- `say`: lo que dice El Supervisor en la viñeta (≤ 110 c.); `boom`: onomatopeya corta (≤ 16 c.). Opcionales.
- Título 6–52 c., texto 60–320 c. Nada de código, Ladder, contactos, bobinas, temporizadores ni contadores.
