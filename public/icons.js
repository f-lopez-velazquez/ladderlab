/* Sistema de iconos de CodeGO Industrial: rejilla 20 × 20, trazo de 1.5 px, extremos redondeados.
   Un solo sprite para el estudio y el portal; los iconos heredan el color del texto (currentColor).
   Uso en HTML:   <svg class="i" aria-hidden="true"><use href="#i-play"/></svg>
   Uso en JS:     ico("play") devuelve el mismo marcado. Los iconos son decorativos: el nombre accesible lo da el texto o aria-label. */
(function (root) {
  "use strict";
  const solid = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
  const PATHS = {
    play: solid("M6.6 4.7v10.6a.5.5 0 0 0 .77.42l8.2-5.3a.5.5 0 0 0 0-.84l-8.2-5.3a.5.5 0 0 0-.77.42z"),
    stop: '<rect x="5.2" y="5.2" width="9.6" height="9.6" rx="1.6" fill="currentColor" stroke="none"/>',
    step: '<path d="M4.8 5v10"/>' + solid("M8.4 5.3v9.4a.4.4 0 0 0 .62.33l6.9-4.7a.4.4 0 0 0 0-.66L9 5a.4.4 0 0 0-.6.3z"),
    undo: '<path d="M7.6 4.4 3.6 8.4l4 4"/><path d="M4 8.4h7.4a4.6 4.6 0 0 1 0 9.2H8.6"/>',
    redo: '<path d="m12.4 4.4 4 4-4 4"/><path d="M16 8.4H8.6a4.6 4.6 0 0 0 0 9.2h2.8"/>',
    panel: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M8 4v12"/>',
    layout: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 9h14M9 9v7"/>',
    expand: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 8V5a1 1 0 0 0-1-1h-3M4 12v3a1 1 0 0 0 1 1h3M16 12v3a1 1 0 0 1-1 1h-3"/>',
    fit: '<path d="M4 7.5V5a1 1 0 0 1 1-1h2.5M12.5 4H15a1 1 0 0 1 1 1v2.5M16 12.5V15a1 1 0 0 1-1 1h-2.5M7.5 16H5a1 1 0 0 1-1-1v-2.5"/><path d="M7.8 10h4.4"/>',
    "rotate-cw": '<path d="M16 10a6 6 0 1 1-1.9-4.4"/><path d="M16.2 3.8v3.7h-3.7"/>',
    "rotate-ccw": '<path d="M4 10a6 6 0 1 0 1.9-4.4"/><path d="M3.8 3.8v3.7h3.7"/>',
    plus: '<path d="M10 4.5v11M4.5 10h11"/>',
    shield: '<path d="M10 3.2 4.6 5.2v4.4c0 3.3 2.3 5.9 5.4 7.2 3.1-1.3 5.4-3.9 5.4-7.2V5.2z"/><path d="m7.6 9.8 1.7 1.7 3.2-3.4"/>',
    minus: '<path d="M4.5 10h11"/>',
    x: '<path d="m5 5 10 10M15 5 5 15"/>',
    check: '<path d="m4.5 10.5 3.6 3.6 7.4-8"/>',
    info: '<circle cx="10" cy="10" r="7"/><path d="M10 9.2v4.6"/><path d="M10 6.4v.1" stroke-width="2"/>',
    warning: '<path d="M10 3.6 17.3 16H2.7z"/><path d="M10 8.5v3.3"/><path d="M10 14v.1" stroke-width="2"/>',
    external: '<path d="M8.5 4.5h-3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3"/><path d="M11.5 4.5h4v4M15.5 4.5 9 11"/>',
    download: '<path d="M10 3.8v8.4M6.4 8.8l3.6 3.6 3.6-3.6M4.5 15.8h11"/>',
    doc: '<path d="M6 3.5h5.2L15.5 8v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M11 3.7V8h4.3"/>',
    "doc-plus": '<path d="M6 3.5h5.2L15.5 8v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M11 3.7V8h4.3M10 10.5v4M8 12.5h4"/>',
    folder: '<path d="M3.5 6a1 1 0 0 1 1-1h3.4l1.6 2h6a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z"/>',
    save: '<path d="M4.5 4.5a1 1 0 0 1 1-1h7.6l2.4 2.4v9.6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/><path d="M7 3.6v3.4h5V3.6M7 16.4v-4.4h6v4.4"/>',
    package: '<path d="M10 3 16.5 6.5v7L10 17l-6.5-3.5v-7z"/><path d="M3.8 6.7 10 10l6.2-3.3M10 10v6.8"/>',
    book: '<path d="M4.5 15.5V4.5A1.5 1.5 0 0 1 6 3h9.5v11.5H6a1.5 1.5 0 0 0 0 3h9.5"/>',
    plug: '<path d="M7.5 3v4M12.5 3v4"/><path d="M5.5 7h9v2.5a4.5 4.5 0 0 1-9 0z"/><path d="M10 14v3"/>',
    volume: '<path d="M4 8v4h3l4 3V5L7 8z"/><path d="M13.5 7.3a3.6 3.6 0 0 1 0 5.4"/><path d="M15.8 5a6.8 6.8 0 0 1 0 10"/>',
    "volume-off": '<path d="M4 8v4h3l4 3V5L7 8z"/><path d="m14 8 4 4M18 8l-4 4"/>',
    clock: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4l2.5 1.5"/>',
    search: '<circle cx="9" cy="9" r="5"/><path d="m13 13 3.5 3.5"/>',
    chip: '<rect x="6" y="6" width="8" height="8" rx="1.5"/><path d="M8.5 3.5V6M11.5 3.5V6M8.5 14v2.5M11.5 14v2.5M3.5 8.5H6M3.5 11.5H6M14 8.5h2.5M14 11.5h2.5"/>',
    bulb: '<path d="M7 13.5c0-1-1.6-1.8-1.6-4.1a4.6 4.6 0 0 1 9.2 0c0 2.3-1.6 3.1-1.6 4.1z"/><path d="M7.9 16.5h4.2M8.7 14.9h2.6"/>',
    "chevron-down": '<path d="m5.5 8 4.5 4.5L14.5 8"/>',
    "chevron-up": '<path d="m5.5 12 4.5-4.5 4.5 4.5"/>',
    "arrow-left": '<path d="M16 10H4M8.5 5.5 4 10l4.5 4.5"/>',
    "arrow-right": '<path d="M4 10h12M11.5 5.5 16 10l-4.5 4.5"/>',
    lock: '<rect x="5" y="9" width="10" height="7.5" rx="1.5"/><path d="M7.5 9V6.7a2.5 2.5 0 0 1 5 0V9"/>',
    unlock: '<rect x="5" y="9" width="10" height="7.5" rx="1.5"/><path d="M7.5 9V6.7a2.5 2.5 0 0 1 4.8-1"/>',
    rungs: '<path d="M6 4v12M14 4v12M6 8h8M6 12h8"/>',
    "chevron-right": '<path d="m8 5.5 4.5 4.5L8 14.5"/>',
    grid: '<path d="M4 7h12M4 13h12M7 4v12M13 4v12"/>',
    layers: '<path d="M10 3.5 3.5 7 10 10.5 16.5 7z"/><path d="m3.5 10.5 6.5 3.5 6.5-3.5M3.5 14 10 17.5l6.5-3.5"/>',
    activity: '<path d="M3 10h3l2-5.5 4 11 2-5.5h3"/>',
    sliders: '<path d="M4 6h7M15 6h1M4 14h1M9 14h7"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/>',
    pencil: '<path d="m12.4 4.6 3 3L7.2 15.8 3.8 16.2l.4-3.4z"/>',
    trash: '<path d="M4.5 6h11M8 6V4.5h4V6M6 6l.6 9a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9L14 6"/>',
    copy: '<rect x="7" y="7" width="9" height="9" rx="1.5"/><path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7"/>',
    magnet: '<path d="M5 4v6a5 5 0 0 0 10 0V4"/><path d="M5 7.5h3M12 7.5h3"/>',
    gamepad: '<rect x="2.8" y="6.5" width="14.4" height="8" rx="3.5"/><path d="M6.5 9v3M5 10.5h3"/><path d="M12.8 10h.1M14.4 11.6h.1"/>',
    flag: '<path d="M5 17V4M5 4.5h8.5l-1.6 3 1.6 3H5"/>',
  };
  const svg = (name, extra = "") =>
    `<svg class="i${extra ? " " + extra : ""}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
  const sprite = () =>
    `<svg id="icon-sprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>${Object.entries(PATHS)
      .map(([n, d]) => `<symbol id="i-${n}" viewBox="0 0 20 20">${d}</symbol>`)
      .join("")}</defs></svg>`;
  const mount = () => {
    if (document.getElementById("icon-sprite")) return;
    document.body.insertAdjacentHTML("afterbegin", sprite());
  };
  if (typeof document !== "undefined") {
    if (document.body) mount();
    else document.addEventListener("DOMContentLoaded", mount, { once: true });
  }
  root.ico = svg;
  root.LadderIcons = { names: Object.keys(PATHS), svg, sprite };
})(globalThis);
