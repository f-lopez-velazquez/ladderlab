# Recursos gráficos 2D — LadderLab 3.2

Generados con la herramienta integrada `image_gen`; no se utilizó la CLI de imágenes. Los dos sprites finales se inspeccionaron sobre el lienzo, se verificó su canal alfa y se codificaron como WebP manteniendo la transparencia. Se descartaron versiones con perspectiva y fondos de cuadros pintados.

| Recurso integrado                                            | Tamaño        | Uso                                                                       |
| ------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------- |
| [`motor-2d.webp`](../public/assets/components/motor-2d.webp) | 69 042 bytes  | Motor en elevación lateral; estado animado independiente.                 |
| [`pump-2d.webp`](../public/assets/components/pump-2d.webp)   | 120 192 bytes | Bomba frontal con bocas izquierda/derecha; circuito hidráulico conectado. |

El resto del catálogo usa SVG/CSS originales en `public/plant-art.js` y `public/studio.css`, para conservar nitidez y controlar estados sin una imagen distinta por cada fotograma. Los símbolos Ladder son SVG y comparten coordenadas con sus terminales en `public/ladder-geometry.js`. No se usan gráficos de PC_SIMU, CADe_SIMU o SimulIDE.

## Prompts finales

### Bomba

```text
Create a single professional 2D industrial SCADA sprite of a centrifugal pump, STRICT FLAT FRONT ELEVATION. Pump only, no motor attached. Circular blue volute casing centered, short horizontal intake flange extending left, short horizontal outlet flange extending right at SAME vertical center as intake. Two mounting feet at bottom as simple flat rectangles. Small circular silver axle centered with four thin impeller spokes, evenly spaced bolts around casing. Strict 2D vector-style engineering diagram with ONLY flat solid navy, slate blue, pale gray and white fills. Thin crisp dark outlines. NO shading, gradients, glow, texture, shadow, 3D depth, perspective or visible top faces. Actual transparent background. No labels or text. Centered single pump filling 86% canvas with even padding, landscape 3:2. Designed for sharp display at 130x90 px in a CAD editor; prioritize readable geometry, not tiny details.
```

### Motor

```text
A flat 2D icon asset for an industrial simulator: electric motor, strict side elevation, horizontal steel shaft to the right. Technical SVG-style illustration with simple solid colors and thin navy outlines, NO perspective and NO 3D rendering. Rectangular blue ribbed motor body, small rectangular terminal box on top, two rectangular feet with no visible upper faces, fan housing at left in side profile. Colors: muted medium blue, pale blue, silver, white, navy. No shadows, no glow, no texture. Centered on a genuinely transparent background. Do NOT draw a checkerboard. No text or symbols. Wide 3:2 composition. Make it crisp, professional, mechanically recognizable, and completely flat, like a drawing in an industrial HMI component library.
```
