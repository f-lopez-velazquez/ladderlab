# Planta industrial 2D · dirección de la revisión 5.6

Modo Operate: alumnos y docentes construyen, prueban y diagnostican procesos en
un aula con iluminación habitual. Se conserva el espacio claro, la marca, los
comandos y los archivos existentes. No se sustituye el editor por una landing.

## Dirección

Puesto de ingeniería legible: superficies de grafito y porcelana, un acento azul
para selección, verde reservado a ejecución y señales reales, ámbar para espera
y rojo para fallos. Tipografía del sistema; monoespaciada sólo en direcciones y
medidas. Escala compacta de 12/13/14/18/22 px, controles de 32 px y radios de 6 px.
Biblioteca con nombres completos, herramientas agrupadas y lienzo protagonista.
Variación visual 3/10; movimiento de interfaz 3/10; densidad 8/10.

La firma visual está en las máquinas: proyección ortográfica, material metálico,
poleas y cargas con imágenes originales, piezas articuladas separadas y geometría
común para dibujo y física. No se animan valores BOOL ni se suavizan señales USB.
El desplazamiento se calcula con el tiempo del proceso, nunca con un bucle CSS
independiente que siga girando cuando una guía está en pausa.

## Fuentes y decisiones

- Emil Kowalski: https://github.com/emilkowalski/skills
  Feedback breve, propiedades explícitas, movimiento con propósito.
- Impeccable: https://github.com/pbakaus/impeccable
  Referencias públicas Operate y craft-floor. Su lanzador no está instalado;
  no se ejecutaron generadores ni scripts remotos. Contexto leído directamente.
- Taste Skill: consultado a petición del usuario; excluye editores densos.
  Se aprovecha la auditoría y preservación, no sus patrones de landing.
- HyperFrames: https://github.com/heygen-com/hyperframes
  Orientado a renderizar vídeo. No se incorpora al runtime del simulador porque
  una película no debe sustituir estados, sensores e interacción en vivo.
- Figma: integración sugerida al usuario; pendiente de habilitación. No se
  atribuye trabajo ni validación a Figma sin conexión.
- Playwright: capturas y verificaciones de la interfaz real.

## Límites

No se migra de framework ni se añade una dependencia de animación. Se mantienen
los proyectos privados fuera de Hosting. Los mandos, posiciones e indicadores
deben funcionar también con movimiento reducido. El acabado no certifica
seguridad industrial ni temporización de tiempo real del navegador.
