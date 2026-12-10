# CodeGO Industrial · producto

Registro de diseño: **herramienta de trabajo** (operar y aprender), no una página de presentación. La interfaz sirve a la tarea; la marca se nota por la calidad del oficio, no por la decoración.

## Para quién
- **Alumnado de automatización** (bachillerato técnico, licenciatura, capacitación): programa lógica Ladder y observa el resultado en una planta 2D.
- **Docentes**: preparan prácticas guiadas, retos y juegos programables sin entregar la solución.
- **Aficionadas y aficionados con Arduino**: llevan el mismo Ladder a una placa real por USB (Firmata) o exportan un `.ino`.

## Qué debe transmitir
Un software de ingeniería sereno y preciso: instrumentos legibles, estados inequívocos, planta que se comporta como una máquina y no como una animación. Formal sin ser frío; premium por consistencia, no por brillo.

## Principios
1. **La planta es el protagonista.** Chrome discreto, planta con materiales, sombras y movimiento creíbles. El color de marca ocupa menos del 10 % de una pantalla; el resto es neutro frío.
2. **Un estado, una señal clara.** Activo, memoria/aviso y fallo se distinguen por forma, texto o icono, además de color.
3. **Movimiento con causa.** Cada animación explica algo (una pieza que cae, un eje que gira, una puerta que cierra). La interfaz responde en ≤ 300 ms; la simulación no se acelera ni se retrasa para «lucir».
4. **Honestidad técnica.** No es un PLC de tiempo real ni un simulador físico certificado. Los modelos son educativos y la app lo dice. No se prometen placas ni combinaciones que no se hayan probado.
5. **Una sola identidad.** La del sitio comercial («Zolvek · Cobalt»); no hay una marca de producto aparte. LadderLab permanece como nombre histórico en código.
6. **El trabajo del alumno es suyo.** Las prácticas llegan con el Ladder vacío; las soluciones y los programas de referencia no se publican. Los proyectos son archivos `.ladder` portables y locales.

## Fuera de alcance
Servicios en la nube para guardar proyectos, certificación de seguridad funcional, control de procesos reales sin supervisión, sustituir el criterio docente.

## Referencias
Reglas de interfaz y componentes: [DESIGN.md](DESIGN.md). Invariantes técnicos: [CLAUDE.md](CLAUDE.md). Evidencia de cada entrega: `docs/VALIDATION_*.md`.
