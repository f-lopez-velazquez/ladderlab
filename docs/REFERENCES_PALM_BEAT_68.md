# Palm Beat 6.8 — referencias y créditos

Registro de investigación y recursos externos de la revisión del 28 de octubre
de 2026. Distingue los archivos incorporados al proyecto de las fuentes que se
consultaron para tomar decisiones. Las verificaciones de funcionamiento y
publicación se documentan por separado; esta lista no las sustituye.

## Open Props: curvas CSS incorporadas

Se incorporó una copia local de las propiedades de aceleración de
[Open Props, `src/props.easing.css`](https://github.com/argyleink/open-props/blob/main/src/props.easing.css)
en `public/vendor/palm-open-props.css`. El selector se restringe a
`:where(#palm-beat)` para que esas variables pertenezcan a la experiencia de
Palm Beat. No se instala el paquete ni se necesita cargar un CDN.

El proyecto publica ese código bajo [licencia MIT](https://github.com/argyleink/open-props/blob/main/LICENSE),
con crédito a Adam Argyle, 2021. Se conserva una copia completa del aviso en
`public/vendor/open-props.LICENSE.txt` y la referencia en la cabecera del CSS
adaptado. Las curvas disponibles sirven como recursos de movimiento; su mera
presencia no significa que todas se utilicen en cada animación.

## Radix Primitives: investigación de interacción

Se consultó [Radix Primitives](https://github.com/radix-ui/primitives), que
presenta componentes destinados a sistemas de interfaz accesibles, para revisar
decisiones de interacción, foco y separación entre controles y contenido.
Su repositorio declara [licencia MIT](https://github.com/radix-ui/primitives/blob/main/LICENSE).

No se copiaron componentes React de Radix ni se agregó React o Radix como
dependencia. CodeGO mantiene su implementación nativa en HTML, CSS y JavaScript.
Las conclusiones de diseño se materializan en código propio y deben comprobarse
en el navegador real, especialmente al pasar entre diálogo, paneles y pantalla
completa. Consultar una biblioteca no implica cumplir automáticamente sus
contratos de accesibilidad.

## MDN: Web Audio y programación temporal

Se consultaron los [ejemplos de Web Audio de MDN en GitHub](https://github.com/mdn/webaudio-examples)
y la guía [Creating and sequencing audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Advanced_techniques).
El repositorio de ejemplos declara [CC0 1.0](https://github.com/mdn/webaudio-examples/blob/main/LICENSE).
No se incorporaron sus pistas ni archivos de demostración al juego.

La referencia respalda la separación entre programar eventos sonoros con el
reloj de audio y dibujar con `requestAnimationFrame`. En CodeGO,
`public/palm-beat-media.js` administra el contexto y los recursos sonoros;
`palm-beat-ui.js` obtiene ese reloj para la partida. La síntesis, el protocolo
Ladder y la lógica de presentación son implementación del proyecto. Esta
arquitectura no convierte al navegador ni al enlace USB en un sistema de tiempo
real certificado.

La música de práctica y los efectos sintetizados son originales. Los archivos
personales se cargan explícitamente desde el equipo del usuario y se conservan
en el almacenamiento local del navegador; no se distribuyen canciones
comerciales como parte de estos recursos.
