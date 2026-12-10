# Formato de las lecciones de la ayuda «i» (CodeGO Industrial)

Cada lección es un objeto JavaScript de datos. Se asigna así, dentro de un lote:

```js
plant.tank = { ... };            // componente de planta (clave = id de plant-engine.js CATALOG)
ladder.temporizador_ton = { ... };   // instrucción Ladder (clave = id de código)
```

## Campos

| Campo | Regla |
|---|---|
| `title` | 6–56 caracteres. Frase útil, no el nombre pelón. Ej.: «Depósito: llenar, medir y vaciar». |
| `what` | 20–170 caracteres. Una frase: qué es y para qué sirve. |
| `how` | 3–4 viñetas (12–130 c/u): cómo se conecta y se usa, en lenguaje de operador y de aprendiz. |
| `warn` | 0–2 viñetas (12–130): error típico o cuidado real (sin exagerar). |
| `duration` | 8–30 segundos de animación. |
| `scene` | Objetos de la escena aislada de **600 × 270 px** (ver abajo). |
| `dock` | Acoples por puerto (opcional, recomendado en fluidos y bandas). |
| `program` | Mini Ladder de la escena (opcional): lista de peldaños. |
| `watch` | (Ladder, obligatorio ≥ 2) señales que se dibujan como diagrama de tiempos. |
| `timeline` | 4–9 subtítulos (3–9 en Ladder). `at` crece; el primero en `at:0`; el último ≤ `duration − 1.5`. |
| `checks` | ≥ 1 comprobación que la simulación debe cumplir (demuestra que lo que dices pasa). |
| `allowFault` | Sólo `true` si la lección muestra una avería a propósito (bomba en seco, etc.). |

### scene
```js
{ id: 'tk', type: 'tank', x: 330, y: 20, w: 170, h: 238, label: 'Depósito', ...propiedades }
```
- `id` propio de la lección (único). `type` = id del catálogo. `w`/`h` = ancho/alto. Todo debe caber en 600×270 (el validador lo comprueba; se permite una holgura de ~12 px).
- Las propiedades de enlace (`sourceId`, `targetId`, `destinationId`, `alternateId`, `beltId`) llevan **ids de la lección** y se traducen solas.
- Mandos: `switch` (queda en 1 o 0), `button_no`/`button_nc` (momentáneos). Dales `address: '%I0.n'`.
- Salidas (motor, lámpara, bomba, válvula, mezcladora, banda…): `address: '%Q0.n'`. Sensores de nivel de depósito: `lowAddress`, `highAddress` (`%I`). Final de carrera de cilindro/elevador/garaje: `lowAddress`, `highAddress`, `middleAddress`.
- Líquidos: `water_source` con `fluid: 'water'|'blue'|'yellow'|'red'|'green'`; `tank` con `fluid`, `capacity`, `level` (%), `low`, `high`, `reverseAddress` (desagüe), `overflow` (true derrama).
- Bandas: `conveyor` (`speed`, `address`), cajas `cargo` con `beltId`. Alimentador `dispenser` (`dispenseInterval`, `dispenseLimit`, `dispenseColorMode`). Sensores se montan con `dock`.
- Elevador: llamadas con `act: { press: 'e1', field: 'call1Address' }` o `car2Address` (ver `component-help.js`).

### dock
`dock: [['pump','out','tk','in'], ['src','out','pump','in']]` = «mueve `pump` para que su puerto `out` encaje con el puerto `in` de `tk`; luego mueve `src`…». Quien se mueve va primero. Un quinto valor opcional entre 0 y 1 fija la altura sobre una pared corrediza del depósito (0 = fondo, 1 = tope): `['qs','mount','tk','wallL', 0.2]` deja el detector cerca del fondo. Los puertos válidos están en `PORT_DEFS` de `public/plant-engine.js`. Las uniones válidas están en `LINK_RULES`. El acople también fija el enlace (sourceId/targetId/destinationId…). **Coloca primero el objeto grande y mueve los pequeños hacia él** para que todo quepa.

### program
```js
program: [
  { out: '%Q0.0', terms: [['%I0.0', '!%I0.2'], ['%Q0.0']] },          // bobina normal: (I0.0 Y NO I0.2) O Q0.0
  { out: '%Q0.1', terms: [['%I0.1']], type: 'bobina_set' },           // también bobina_reset
  { out: 'T1.0',  terms: [['%I0.0']], type: 'temporizador_ton', ms: 2000 },   // temporizador_tof, temporizador_tp
  { out: 'C0',    terms: [['%I0.0']], type: 'contador_ctu', pv: 3, reset: '%I0.1' },  // contador_ctd
]
```
`!` = contacto normalmente cerrado. Un temporizador/contador se lee después como contacto: `'T1.0'`, `'C0'`. Usa `%I0.0–%I0.7`, `%Q0.0–%Q0.7`, `%M0.n`.

### timeline
```js
timeline: [
  { at: 0, say: 'Frase corta que explica lo que se ve.', focus: 'tk' },
  { at: 2, act: { toggle: 'sw' }, say: '…', focus: 'pump' },
  { at: 9, acts: [{ toggleOff: 'sw' }, { toggle: 'sw2' }], say: '…' },
]
```
Actos: `press` (pulsa y suelta solo), `hold` (+ `s`), `toggle` (switch a 1), `toggleOff` (switch a 0), `release`. Los subtítulos (`say`) son frases cortas (≤ 150 c.) que describen **lo que ocurre en ese momento**, nunca código. `focus` resalta un objeto con un aro.

### checks
```js
checks: [
  { at: 9,  obj: 'tk', key: 'pct', op: '>=', value: 79 },     // estado de un objeto: pct, volume, position, flow, temperature, stored, detected, active, burned…
  { at: 3,  sig: '%Q0.0', value: true },                      // valor de una señal
]
```

## Reglas de contenido
- Español de México, claro, breve, para estudiantes de bachillerato técnico. Sin emojis. Sin prometer seguridad industrial certificada.
- Describe lo que **se ve y por qué importa en la vida real**; cuida la coherencia física (un líquido no sube solo; una bomba sin líquido se quema; una banda detenida no mueve cajas).
- No inventes propiedades ni puertos: usa sólo los de `public/plant-engine.js`.
- La animación debe demostrar el uso principal y un cuidado importante, sin averiar nada (salvo `allowFault`).
- Las lecciones Ladder muestran el ejemplo mínimo con un mando y un piloto (o lo que haga falta) y un diagrama de tiempos (`watch`).
- El signo `!` es sólo notación de este formato (`terms`). En la app, el contacto normalmente cerrado es otro símbolo de la paleta Ladder: **no** digas que se escribe un signo de exclamación.
- No describas pasos de la interfaz que no puedas comprobar en el código (menús, atajos, ventanas). Habla del comportamiento del componente y de la planta.
- No uses «bit», «scan», «flanco» ni jerga sin explicarla en la misma frase: el público es principiante.
