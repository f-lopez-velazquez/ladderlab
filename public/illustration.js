/* Ilustración · el mundo de la historieta: elenco de personajes, escenarios en perspectiva y efectos animados.
   Todo es SVG propio (sin imágenes, sin red) y se genera como texto, así que sirve a la aplicación, al portal y al cuaderno impreso.
   Los personajes comparten el esqueleto de El Supervisor (doce gestos de la cara y los brazos, ver supervisor-ui.js); aquí cambian la ropa,
   el peinado, los accesorios y el color de piel. Los escenarios son habitaciones o exteriores en perspectiva de un punto de fuga: el
   resultado se ve como un diorama sobre el que se colocan los equipos reales de la planta. */
(function (root) {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const n = (v) => Math.round(v * 10) / 10;

  // ── Elenco ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const SKIN = { claro: ["#f3d0b0", "#dba983"], medio: ["#e8b38a", "#cf9a72"], trigueno: ["#d79c6c", "#bb8052"], moreno: ["#b97a4c", "#9d6039"], oscuro: ["#7b4b2c", "#623a20"] };
  const HAIR = { negro: "#2a1d17", castano: "#5b3a22", canoso: "#b9bdc6", blanco: "#e9ebef", rubio: "#d6a542", rojizo: "#a8431f" };
  // Cada personaje: piel, pelo, peinado, cabeza (casco, gorra, cofia…), parte de arriba, colores, extras y objeto de la mano izquierda.
  const CAST = {
    sup: { name: "El Supervisor", skin: "medio", hair: "negro", style: "corto", head: "casco", hat: "#f2b705", top: "chaleco", shirt: "#4d6a99", vest: "#f26b1d", pants: "#2c3a55", extra: ["bigote"], item: "tablilla" },
    chuy: { name: "Don Chuy", skin: "trigueno", hair: "canoso", style: "corto", head: "gorra", cap: "#c9372c", top: "overol", shirt: "#d9d4c7", bib: "#2f5d8c", pants: "#2f5d8c", extra: ["bigote", "arrugas"], item: "llave" },
    rosa: { name: "Doña Rosa", skin: "moreno", hair: "canoso", style: "chongo", head: "redecilla", top: "mandil", shirt: "#e8e2d2", apron: "#cf5a3c", pants: "#4a3b52", extra: ["aretes"], item: "ninguno" },
    lupita: { name: "Lupita", skin: "medio", hair: "negro", style: "coleta", head: "casco", hat: "#f4f4f1", top: "chaleco", shirt: "#2f7f86", vest: "#d8e43a", pants: "#2b2f3a", extra: ["lentes"], item: "tablet" },
    beto: { name: "Beto", skin: "moreno", hair: "negro", style: "corto", head: "gorra", cap: "#2347d9", top: "playera", shirt: "#6d7487", pants: "#3b3f4c", extra: [], item: "ninguno" },
    tono: { name: "Toño", skin: "trigueno", hair: "castano", style: "corto", head: "gorra", cap: "#2e7d4f", top: "camisa", shirt: "#b65a3a", pants: "#3a4252", extra: ["barba"], item: "ninguno" },
    paty: { name: "Paty", skin: "claro", hair: "rojizo", style: "largo", head: "ninguno", top: "blusa", shirt: "#7a3fb0", pants: "#2b2f3a", extra: ["lentes"], item: "tablilla" },
    ramirez: { name: "Ing. Ramírez", skin: "medio", hair: "canoso", style: "corto", head: "ninguno", top: "camisa", shirt: "#f2f2ee", tie: "#c9372c", pants: "#2c3a55", extra: ["lentes"], item: "tablilla" },
    mari: { name: "Doña Mari", skin: "claro", hair: "blanco", style: "chongo", head: "ninguno", top: "blusa", shirt: "#d95d8c", pants: "#5b4a6b", extra: ["lentes", "arrugas"], item: "bolsa" },
    kevin: { name: "Kevin", skin: "trigueno", hair: "negro", style: "corto", head: "gorra", cap: "#e0702a", top: "playera", shirt: "#2f9e8a", pants: "#35507a", extra: [], item: "ninguno", back: "mochila", scale: 0.8 },
    pepe: { name: "Don Pepe", skin: "moreno", hair: "canoso", style: "corto", head: "paja", top: "overol", shirt: "#e8e2d2", bib: "#3c7a3a", pants: "#3c7a3a", extra: ["bigote", "arrugas"], item: "ninguno" },
    lety: { name: "Maestra Lety", skin: "claro", hair: "castano", style: "coleta", head: "redecilla", top: "bata", shirt: "#f7f7f4", pants: "#4a5568", extra: [], item: "tablilla" },
    memo: { name: "Memo", skin: "oscuro", hair: "negro", style: "corto", head: "casco", hat: "#e0372c", top: "chaleco", shirt: "#3a4a5f", vest: "#f2b705", pants: "#2a3446", extra: ["barba"], item: "ninguno" },
  };

  // Cabezas: cada una dibuja el grupo `.hat` (los gestos de rabia lo hacen volar).
  const HEAD = {
    casco: () => `<g class="hat"><path d="M49 54 Q49 28 80 26 Q111 28 111 54 Z" fill="var(--hat)" stroke="var(--hat-d)" stroke-width="1.6"/><rect x="76" y="26" width="8" height="26" rx="3" fill="var(--hat-d)" opacity=".55"/><rect x="42" y="50" width="76" height="9" rx="4.5" fill="var(--hat)" stroke="var(--hat-d)" stroke-width="1.4"/><path d="M60 36 Q66 31 72 31" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/></g>`,
    gorra: () => `<g class="hat"><path d="M50 57 Q50 29 80 27 Q110 29 110 57 Z" fill="var(--cap)" stroke="var(--cap-d)" stroke-width="1.6"/><path d="M48 57 Q80 49 112 57 Q122 64 104 66 Q80 58 56 66 Q38 64 48 57Z" fill="var(--cap)" stroke="var(--cap-d)" stroke-width="1.4"/><circle cx="80" cy="29" r="3.2" fill="var(--cap-d)"/><path d="M60 40 Q66 34 73 34" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".5"/></g>`,
    cofia: () => `<g class="hat"><rect x="54" y="44" width="52" height="13" rx="4" fill="#f4f4f1" stroke="#c4c9d3" stroke-width="1.4"/><path d="M50 46 Q36 32 54 24 Q58 8 80 12 Q102 8 106 24 Q124 32 110 46Z" fill="#fff" stroke="#c4c9d3" stroke-width="1.6"/></g>`,
    redecilla: () => `<g class="hat"><path d="M49 63 Q47 34 80 31 Q113 34 111 63 Q80 52 49 63Z" fill="#dfe6ee" opacity=".78" stroke="#aeb9c9" stroke-width="1.4"/><path d="M60 36 L66 56M72 33 L76 52M88 33 L84 52M100 36 L94 56M52 48 Q80 42 108 48" fill="none" stroke="#aeb9c9" stroke-width="1" opacity=".8"/></g>`,
    paja: () => `<g class="hat"><ellipse cx="80" cy="52" rx="58" ry="10" fill="#e5c67e" stroke="#b8944a" stroke-width="1.6"/><path d="M52 52 Q52 26 80 24 Q108 26 108 52 Z" fill="#edd391" stroke="#b8944a" stroke-width="1.6"/><rect x="52" y="42" width="56" height="8" fill="#b83a2b"/><path d="M44 52 Q80 60 116 52" fill="none" stroke="#b8944a" stroke-width="1.2" opacity=".7"/></g>`,
    ninguno: () => "",
  };
  // Pelo: `back` va detrás de la cabeza y `front` encima (antes de la cabeza puesta).
  const HAIRS = {
    corto: { front: `<path d="M50 64 Q47 35 80 32 Q113 35 110 64 Q103 47 80 46 Q57 47 50 64Z" fill="var(--hair)"/>` },
    largo: { back: `<path d="M45 62 Q43 28 80 26 Q117 28 115 62 L119 126 Q100 134 80 130 Q60 134 41 126Z" fill="var(--hair)"/>`, front: `<path d="M49 64 Q52 37 80 35 Q108 37 111 64 Q98 46 80 51 Q62 46 49 64Z" fill="var(--hair)"/>` },
    chongo: { back: `<circle cx="80" cy="24" r="14" fill="var(--hair)"/>`, front: `<path d="M50 64 Q47 36 80 33 Q113 36 110 64 Q103 47 80 46 Q57 47 50 64Z" fill="var(--hair)"/>` },
    coleta: { back: `<path d="M104 50 Q140 52 134 104 Q128 86 108 76Z" fill="var(--hair)"/>`, front: `<path d="M49 64 Q47 35 80 32 Q113 35 111 64 Q101 46 80 46 Q59 46 49 64Z" fill="var(--hair)"/>` },
    rizado: { front: `<g fill="var(--hair)"><circle cx="56" cy="50" r="10"/><circle cx="68" cy="40" r="11"/><circle cx="82" cy="37" r="11"/><circle cx="96" cy="40" r="11"/><circle cx="106" cy="50" r="10"/></g>` },
    calvo: { front: `<path d="M50 70 Q49 56 53 52 Q51 64 53 74Z M110 70 Q111 56 107 52 Q109 64 107 74Z" fill="var(--hair)"/>` },
  };
  // Parte de arriba del cuerpo (sobre el torso base de color `--shirt`).
  const TOPS = {
    chaleco: `<path d="M48 112 Q48 98 62 96 L74 96 L80 118 L86 96 L98 96 Q112 98 112 112 L112 158 L48 158Z" fill="var(--vest)"/><path d="M48 134h64M48 146h64" stroke="#f4f1e6" stroke-width="5" opacity=".92"/><g class="whistle"><path d="M72 98 Q80 112 88 98" fill="none" stroke="#d8dde6" stroke-width="1.5"/><rect x="76" y="108" width="9" height="6" rx="2" fill="#c9ced8"/></g>`,
    mandil: `<path d="M56 100 L104 100 L111 158 L49 158Z" fill="var(--apron)"/><path d="M62 98 Q80 112 98 98" fill="none" stroke="var(--apron)" stroke-width="4"/><rect x="64" y="130" width="32" height="18" rx="3" fill="#000" opacity=".14"/><path d="M62 98 L58 104M98 98 L102 104" stroke="var(--apron)" stroke-width="4" stroke-linecap="round"/>`,
    bata: `<path d="M50 100 L62 96 L72 96 L80 120 L88 96 L98 96 L110 100 L112 158 L48 158Z" fill="#fbfbf8" stroke="#d3d8e0" stroke-width="1.4"/><path d="M80 120 L80 158" stroke="#d3d8e0" stroke-width="1.6"/><circle cx="76" cy="132" r="1.8" fill="#aab2c0"/><circle cx="76" cy="146" r="1.8" fill="#aab2c0"/><rect x="88" y="130" width="14" height="14" rx="2" fill="none" stroke="#d3d8e0" stroke-width="1.4"/><path d="M62 96 L72 96 L80 110 L70 106Z M98 96 L88 96 L80 110 L90 106Z" fill="#fff" stroke="#d3d8e0" stroke-width="1.2"/>`,
    overol: `<path d="M60 114 L100 114 L102 158 L58 158Z" fill="var(--bib)"/><path d="M62 98 L62 116M98 98 L98 116" stroke="var(--bib)" stroke-width="8" stroke-linecap="round"/><rect x="68" y="124" width="24" height="16" rx="3" fill="#000" opacity=".14"/><circle cx="62" cy="116" r="2.6" fill="#e8d28a"/><circle cx="98" cy="116" r="2.6" fill="#e8d28a"/>`,
    playera: `<path d="M68 96 Q80 106 92 96" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3" stroke-linecap="round"/><path d="M48 128h64" stroke="#fff" stroke-width="5" opacity=".35"/>`,
    camisa: `<path d="M64 96 L80 112 L96 96 L90 94 L80 104 L70 94Z" fill="#fff" stroke="#d3d8e0" stroke-width="1.2"/><path d="M80 112 L80 158" stroke="#000" stroke-opacity=".18" stroke-width="1.5"/>`,
    blusa: `<path d="M64 96 Q80 120 96 96" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="3" stroke-linecap="round"/><path d="M48 134 Q80 146 112 134" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="4"/>`,
  };
  const ITEMS = {
    tablilla: `<g class="clip"><rect x="14" y="126" width="28" height="38" rx="3" fill="#8a5a2c"/><rect x="17" y="130" width="22" height="31" rx="1.5" fill="#fff"/><rect x="22" y="123" width="12" height="7" rx="2" fill="#aab4c5"/><path d="M20 138h16M20 144h16M20 150h11" stroke="#9aa6bb" stroke-width="1.4" stroke-linecap="round"/></g>`,
    tablet: `<g class="clip"><rect x="14" y="128" width="30" height="38" rx="4" fill="#27324a"/><rect x="17" y="132" width="24" height="30" rx="2" fill="#7cc4ff"/><path d="M20 140h16M20 147h12M20 154h14" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".85"/></g>`,
    llave: `<g class="clip"><path d="M30 150 L18 126" stroke="#8a93a3" stroke-width="5" stroke-linecap="round"/><path d="M13 122 Q10 114 18 114 L19 118 L23 118 L24 114 Q32 114 28 122Z" fill="#aab2c0" stroke="#6f7888" stroke-width="1.4"/></g>`,
    bolsa: `<g class="clip"><rect x="14" y="140" width="26" height="28" rx="3" fill="#e9b94a" stroke="#b98a22" stroke-width="1.4"/><path d="M20 140 Q27 126 34 140" fill="none" stroke="#b98a22" stroke-width="2.4"/></g>`,
    ninguno: "",
  };
  const BACKS = { mochila: `<rect x="38" y="98" width="24" height="46" rx="9" fill="var(--pack,#d9560f)"/><rect x="42" y="118" width="16" height="14" rx="3" fill="#000" opacity=".16"/>` };

  // Dibujo completo de un personaje (160 × 200). Mismos grupos que El Supervisor: los gestos de supervisor-ui.js lo mueven.
  function figure(c) {
    const extras = new Set(c.extra || []);
    const hair = HAIRS[c.style] || HAIRS.corto;
    const mustache = extras.has("bigote") || extras.has("barba") ? `<path d="M64 77 Q72 70 80 77 Q88 70 96 77 Q88 84 80 80 Q72 84 64 77Z" fill="var(--hair)"/>` : "";
    const beard = extras.has("barba") ? `<path d="M51 76 Q54 112 80 114 Q106 112 109 76 Q100 98 80 99 Q60 98 51 76Z" fill="var(--hair)"/>` : "";
    const glasses = extras.has("lentes") ? `<g fill="none" stroke="#2a2f3d" stroke-width="2.4"><circle cx="67" cy="68" r="10.5"/><circle cx="93" cy="68" r="10.5"/><path d="M77.5 67 L82.5 67M56.5 66 L49 63M103.5 66 L111 63" stroke-linecap="round"/></g><path d="M60 62 Q64 59 69 60" stroke="#fff" stroke-width="1.6" fill="none" opacity=".6"/>` : "";
    const wrinkles = extras.has("arrugas") ? `<path d="M58 52 Q80 47 102 52M56 90 Q60 94 63 91M104 90 Q100 94 97 91" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.6" stroke-linecap="round"/>` : "";
    const earrings = extras.has("aretes") ? `<circle cx="50" cy="81" r="3" fill="#f2c94c"/><circle cx="110" cy="81" r="3" fill="#f2c94c"/>` : "";
    const freckles = extras.has("pecas") ? `<g fill="#a8431f" opacity=".5"><circle cx="64" cy="79" r="1.2"/><circle cx="69" cy="82" r="1.2"/><circle cx="91" cy="82" r="1.2"/><circle cx="96" cy="79" r="1.2"/></g>` : "";
    return `
<svg viewBox="0 0 160 200" role="img" aria-label="${esc(c.name)}">
 <ellipse cx="80" cy="194" rx="46" ry="5" fill="#142036" opacity=".28"/>
 <g class="all">
  ${BACKS[c.back] || ""}
  <g class="legs">
   <rect x="58" y="146" width="18" height="40" rx="6" fill="var(--pants)"/>
   <rect x="84" y="146" width="18" height="40" rx="6" fill="var(--pants)"/>
   <rect x="54" y="180" width="26" height="12" rx="5" fill="#241a14"/>
   <g class="foot-r"><rect x="80" y="180" width="26" height="12" rx="5" fill="#241a14"/></g>
  </g>
  <g class="arm-l">
   <path d="M52 104 L36 140" stroke="var(--shirt)" stroke-width="15" stroke-linecap="round"/>
   <circle cx="36" cy="142" r="8" fill="var(--skin)"/>
   ${ITEMS[c.item] || ""}
  </g>
  <rect x="48" y="96" width="64" height="62" rx="16" fill="var(--shirt)"/>
  ${TOPS[c.top] || TOPS.playera}
  <path d="M97 100 L112 104 L112 156 L99 158 Q104 130 97 100Z" fill="#000" opacity=".11"/>
  <g class="arm-r">
   <path d="M108 104 L124 140" stroke="var(--shirt)" stroke-width="15" stroke-linecap="round"/>
   <circle cx="125" cy="142" r="8.5" fill="var(--skin)"/>
   <path class="finger" d="M127 134 L131 124" stroke="var(--skin)" stroke-width="5" stroke-linecap="round"/>
   <g class="venda"><rect x="116" y="136" width="19" height="13" rx="3" transform="rotate(-14 125 142)" fill="#fff" stroke="#d3d8e0"/><path d="M124 139v8M120 143h8" stroke="#d9342a" stroke-width="2" stroke-linecap="round" transform="rotate(-14 125 142)"/></g>
  </g>
  ${hair.back || ""}
  <g class="head">
   <circle cx="50" cy="72" r="6.5" fill="var(--skin-d)"/><circle cx="110" cy="72" r="6.5" fill="var(--skin-d)"/>
   ${earrings}
   <circle cx="80" cy="68" r="31" fill="var(--skin)"/>
   <path d="M56 50 Q49 68 56 88 Q45 70 56 50Z" fill="#fff" opacity=".2"/>
   ${beard}
   <g class="soot"><circle cx="80" cy="68" r="31" fill="#2b2420" opacity=".93"/><path d="M60 46 l-6 -10 M72 40 l-2 -12 M88 40 l2 -12 M100 46 l6 -10" stroke="#2b2420" stroke-width="5" stroke-linecap="round"/></g>
   <circle class="flush" cx="80" cy="68" r="31" fill="#d8342a"/>
   <ellipse cx="62" cy="80" rx="6" ry="3.6" fill="#e37a5f" opacity=".35"/><ellipse cx="98" cy="80" rx="6" ry="3.6" fill="#e37a5f" opacity=".35"/>
   ${freckles}${wrinkles}
   <g class="eyes">
    <g class="eye"><circle cx="67" cy="68" r="7.4" fill="#fff"/><circle cx="68" cy="69" r="3.3" fill="var(--ink)"/></g>
    <g class="eye"><circle cx="93" cy="68" r="7.4" fill="#fff"/><circle cx="92" cy="69" r="3.3" fill="var(--ink)"/></g>
    <g class="happy-eyes"><path d="M60 69 Q67 60 74 69" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><path d="M86 69 Q93 60 100 69" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/></g>
    <rect class="lid-l" x="57" y="55" width="22" height="14" fill="var(--skin)"/>
    <rect class="lid-r" x="83" y="55" width="22" height="14" fill="var(--skin)"/>
   </g>
   ${glasses}
   <rect class="brow-l" x="57" y="55" width="20" height="5.5" rx="2.7" fill="var(--hair)"/>
   <rect class="brow-r" x="83" y="55" width="20" height="5.5" rx="2.7" fill="var(--hair)"/>
   <ellipse cx="80" cy="76" rx="4.5" ry="3.4" fill="var(--skin-d)"/>
   <g class="mouth">
    <path class="m m-smile" d="M70 87 Q80 94 90 87" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>
    <path class="m m-flat" d="M72 88 L88 88" fill="none" stroke="var(--ink)" stroke-width="2.8" stroke-linecap="round"/>
    <path class="m m-frown" d="M70 92 Q80 83 90 92" fill="none" stroke="var(--ink)" stroke-width="2.8" stroke-linecap="round"/>
    <path class="m m-wavy" d="M69 89 Q73 85 77 89 T85 89 T91 89" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>
    <path class="m m-grin" d="M68 84 Q80 100 92 84 Z" fill="#7a1f1a" stroke="var(--ink)" stroke-width="2"/>
    <ellipse class="m m-o" cx="80" cy="90" rx="5" ry="6.5" fill="#6d1713" stroke="var(--ink)" stroke-width="2"/>
    <g class="m m-teeth"><rect x="68" y="84" width="24" height="10" rx="3.5" fill="#fff" stroke="var(--ink)" stroke-width="2"/><path d="M72 84v10M76 84v10M80 84v10M84 84v10M88 84v10" stroke="#9aa" stroke-width="1"/></g>
    <g class="m m-shout"><path d="M64 82 Q80 112 96 82 Q80 79 64 82Z" fill="#6d1713" stroke="var(--ink)" stroke-width="2.4"/><path d="M69 83 Q80 88 91 83 L89 88 Q80 91 71 88Z" fill="#fff"/><ellipse cx="80" cy="99" rx="8" ry="4.5" fill="#d9534a"/></g>
   </g>
   ${mustache}
   ${hair.front || ""}
   <g class="fx fx-vein"><path d="M97 44 q5 2 6 7M103 47 q-1 6 -6 8M97 51 q5 0 8 4" fill="none" stroke="#e0372c" stroke-width="2.4" stroke-linecap="round"/></g>
   <g class="fx fx-sweat"><path d="M104 58 q-3 6 0 8 q3 -2 0 -8z" fill="#5fb8f0"/><path d="M57 60 q-3 6 0 8 q3 -2 0 -8z" fill="#5fb8f0"/></g>
   <g class="fx fx-tear"><path d="M63 74 q-2 8 0 14 q3 -6 0 -14z" fill="#5fb8f0"/><path d="M97 74 q-2 8 0 14 q3 -6 0 -14z" fill="#5fb8f0"/></g>
   <g class="fx fx-sigh"><circle cx="62" cy="94" r="5" fill="#cfd6e2" opacity=".85"/><circle cx="54" cy="88" r="3.4" fill="#cfd6e2" opacity=".85"/></g>
  </g>
  ${(HEAD[c.head] || HEAD.ninguno)(c)}
 </g>
 <g class="fx fx-steam"><circle cx="46" cy="64" r="6" fill="#eef2f8" opacity=".9"/><circle cx="38" cy="58" r="5" fill="#eef2f8" opacity=".9"/><circle cx="114" cy="64" r="6" fill="#eef2f8" opacity=".9"/><circle cx="122" cy="58" r="5" fill="#eef2f8" opacity=".9"/></g>
 <g class="fx fx-sparks"><path d="M30 40l-12-8M34 60l-14 0M130 40l12-8M126 60l14 0M80 12l0-12M52 22l-8-9M108 22l8-9" stroke="#f2b705" stroke-width="3" stroke-linecap="round" fill="none"/></g>
 <g class="fx fx-dots"><circle cx="120" cy="26" r="3" fill="#6a7894"/><circle cx="130" cy="20" r="3.4" fill="#6a7894"/><circle cx="141" cy="13" r="3.8" fill="#6a7894"/></g>
 <g class="fx fx-stars"><path d="M30 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#f2b705"/><path d="M128 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#f2b705"/></g>
 <g class="fx fx-confetti"><rect x="30" y="10" width="6" height="10" fill="#e0372c"/><rect x="50" y="0" width="6" height="10" fill="#2347d9"/><rect x="70" y="8" width="6" height="10" fill="#f2b705"/><rect x="92" y="2" width="6" height="10" fill="#19a463"/><rect x="112" y="10" width="6" height="10" fill="#d83fa8"/><rect x="132" y="4" width="6" height="10" fill="#2fa8e0"/></g>
</svg>`;
  }

  // Un personaje listo para colocar: `who` es una clave del elenco; `o`: mood (cara), pose (cuerpo), flip, soot, bandage, scale.
  function person(who, o = {}) {
    const base = typeof who === "string" ? CAST[who] || CAST.sup : who;
    const c = { ...base, ...(o.look || {}) };
    const [skin, skinD] = SKIN[c.skin] || SKIN.medio;
    const hair = HAIR[c.hair] || c.hair || HAIR.negro;
    const vars = {
      skin, "skin-d": skinD, hair, hat: c.hat || "#f2b705", "hat-d": shade(c.hat || "#f2b705", -0.22), cap: c.cap || "#2347d9", "cap-d": shade(c.cap || "#2347d9", -0.22),
      shirt: c.shirt || "#4d6a99", vest: c.vest || "#f26b1d", apron: c.apron || "#cf5a3c", bib: c.bib || "#2f5d8c", pants: c.pants || "#2c3a55", tie: c.tie || "#c9372c", pack: c.pack || "#d9560f",
    };
    const style = Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(";");
    const scale = o.scale ?? c.scale ?? 1;
    return `<div class="sup ill-person" data-who="${esc(typeof who === "string" ? who : c.name)}" data-mood="${esc(o.mood || "idle")}" data-pose="${esc(o.pose || "stand")}"${o.soot ? " data-soot" : ""}${o.bandage ? " data-bandage" : ""} style="${style};${o.flip ? "transform:scaleX(-1);" : ""}${scale !== 1 ? `width:${n(160 * scale)}px;height:${n(200 * scale)}px;` : ""}">${figure(c)}</div>`;
  }
  // Oscurece (−) o aclara (+) un color #rrggbb.
  function shade(hex, amount) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const v = parseInt(m[1], 16), ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => clamp(Math.round(amount < 0 ? x * (1 + amount) : x + (255 - x) * amount), 0, 255));
    return `#${ch.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
  }

  // ── Efectos (se colocan sobre el equipo señalado; cada uno trae su propia animación en CSS) ───────────────────────────
  const BILL = (x, y, r, d) => `<g class="ill-bill" style="animation-delay:${d}s" transform="translate(${x} ${y}) rotate(${r})"><rect x="-17" y="-9" width="34" height="18" rx="2" fill="#6fcf97" stroke="#2f7d4f" stroke-width="1.6"/><circle r="5.5" fill="#bdeacd" stroke="#2f7d4f" stroke-width="1.2"/><text y="3.6" text-anchor="middle" font-size="9.5" font-weight="800" fill="#2f7d4f" font-family="Arial,sans-serif">$</text></g>`;
  const FX = {
    // Cada generador recibe el rectángulo del equipo en píxeles de la escena y devuelve { box, svg }: caja del efecto y su contenido (0–100 × 0–100).
    smoke: (b) => ({ box: [b.x - b.w * 0.1, b.y - b.h * 1.0, b.w * 1.2, b.h * 1.2], svg: [0, 1, 2, 3, 4].map((i) => `<circle class="ill-puff" style="animation-delay:${i * 0.45}s" cx="${[42, 56, 38, 60, 48][i]}" cy="86" r="${[11, 13, 10, 12, 14][i]}" fill="#4a4f5c"/>`).join("") }),
    fire: (b) => ({ box: [b.x + b.w * 0.15, b.y - b.h * 0.55, b.w * 0.7, b.h * 0.8], svg: [`<path class="ill-flame" style="animation-delay:0s" d="M50 100 C22 84 26 54 44 34 C46 50 58 52 56 36 C80 56 82 84 50 100Z" fill="#f2672a"/>`, `<path class="ill-flame" style="animation-delay:.18s" d="M50 100 C34 90 36 70 48 56 C50 66 58 68 58 58 C70 72 66 92 50 100Z" fill="#ffb02e"/>`, `<path class="ill-flame" style="animation-delay:.34s" d="M50 100 C42 94 44 84 50 76 C56 84 58 94 50 100Z" fill="#ffe27a"/>`].join("") }),
    sparks: (b) => ({ box: [b.x - b.w * 0.15, b.y - b.h * 0.3, b.w * 1.3, b.h * 0.9], svg: `<g class="ill-sparks" stroke-linecap="round" fill="none"><path d="M50 50 L20 16" stroke="#ffd23f" stroke-width="5"/><path d="M50 50 L82 12" stroke="#fff3a8" stroke-width="4"/><path d="M50 50 L92 46" stroke="#ffd23f" stroke-width="5"/><path d="M50 50 L10 54" stroke="#fff3a8" stroke-width="4"/><path d="M50 50 L28 90" stroke="#ffd23f" stroke-width="4"/><path d="M50 50 L78 88" stroke="#fff3a8" stroke-width="5"/></g>` }),
    puddle: (b, o) => ({ box: [b.x - b.w * 0.35, b.y + b.h - b.h * 0.12, b.w * 1.7, b.h * 0.42], svg: `<ellipse class="ill-puddle" cx="50" cy="50" rx="48" ry="36" fill="${o?.color || "#3b9ddd"}" opacity=".78"/><ellipse class="ill-puddle" style="animation-delay:.3s" cx="38" cy="42" rx="14" ry="6" fill="#fff" opacity=".5"/>` }),
    splash: (b, o) => ({ box: [b.x - b.w * 0.2, b.y - b.h * 0.35, b.w * 1.4, b.h * 0.7], svg: [12, 28, 46, 64, 80].map((x, i) => `<circle class="ill-drop" style="animation-delay:${i * 0.14}s" cx="${x}" cy="${[70, 40, 22, 40, 70][i]}" r="${[6, 7, 8, 7, 6][i]}" fill="${o?.color || "#3b9ddd"}"/>`).join("") }),
    money: (b) => ({ box: [b.x - b.w * 0.2, b.y - b.h * 0.9, b.w * 1.4, b.h * 1.1], svg: BILL(26, 70, -16, 0) + BILL(52, 52, 12, 0.5) + BILL(76, 66, 24, 1) }),
    warn: (b) => ({ box: [b.x + b.w * 0.5 - 34, b.y - 78, 68, 62], svg: `<g class="ill-warn"><path d="M50 8 L94 88 L6 88Z" fill="#ffd23f" stroke="#111b30" stroke-width="7" stroke-linejoin="round"/><rect x="45.5" y="34" width="9" height="30" rx="4" fill="#111b30"/><circle cx="50" cy="75" r="5.6" fill="#111b30"/></g>` }),
    lines: (b) => ({ box: [b.x - b.w * 0.4, b.y, b.w * 0.5, b.h], svg: `<g class="ill-lines" stroke="#111b30" stroke-width="4" stroke-linecap="round" opacity=".7"><path d="M80 20 L20 22"/><path d="M90 42 L10 44"/><path d="M80 64 L22 66"/><path d="M92 84 L30 86"/></g>` }),
    bolt: (b) => ({ box: [b.x + b.w * 0.15, b.y - b.h * 0.1, b.w * 0.7, b.h * 1.1], svg: `<path class="ill-bolt" d="M58 4 L28 54 L48 54 L36 96 L74 40 L54 40 L66 4Z" fill="#ffd23f" stroke="#111b30" stroke-width="4" stroke-linejoin="round"/>` }),
    steam: (b) => ({ box: [b.x + b.w * 0.1, b.y - b.h * 0.8, b.w * 0.8, b.h], svg: [0, 1, 2].map((i) => `<circle class="ill-puff ill-puff-light" style="animation-delay:${i * 0.5}s" cx="${[34, 54, 70][i]}" cy="86" r="${[12, 15, 11][i]}" fill="#eef2f8"/>`).join("") }),
    boxfall: (b) => ({ box: [b.x + b.w * 0.6, b.y - b.h * 0.9, 76, 120], svg: `<g class="ill-boxfall"><rect x="14" y="12" width="48" height="40" fill="#c99960" stroke="#111b30" stroke-width="3.5"/><path d="M14 12 L38 26 L62 12M38 26 L38 52" fill="none" stroke="#111b30" stroke-width="3"/><path d="M8 66 L8 98M30 74 L30 108M54 70 L54 102" stroke="#111b30" stroke-width="3.5" stroke-linecap="round" opacity=".55"/></g>` }),
    check: (b) => ({ box: [b.x + b.w * 0.5 - 30, b.y - 70, 60, 60], svg: `<g class="ill-pop"><circle cx="50" cy="50" r="42" fill="#19a463" stroke="#111b30" stroke-width="6"/><path d="M28 52 L44 68 L74 34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>` }),
    question: (b) => ({ box: [b.x + b.w * 0.5 - 28, b.y - 80, 56, 70], svg: `<g class="ill-warn"><text x="50" y="82" text-anchor="middle" font-size="96" font-weight="900" fill="#fff" stroke="#111b30" stroke-width="7" paint-order="stroke" font-family="Impact,Arial Black,sans-serif">?</text></g>` }),
    confetti: (b) => ({ box: [b.x - b.w * 0.2, b.y - b.h * 0.9, b.w * 1.4, b.h * 1.2], svg: ["#e0372c", "#2347d9", "#f2b705", "#19a463", "#d83fa8", "#2fa8e0", "#e0372c", "#f2b705"].map((c, i) => `<rect class="ill-conf" style="animation-delay:${i * 0.17}s" x="${8 + i * 11}" y="0" width="7" height="12" fill="${c}"/>`).join("") }),
    wave: (b) => ({ box: [b.x + b.w * 0.5 - 40, b.y - 56, 80, 56], svg: `<g class="ill-wave" fill="none" stroke="#111b30" stroke-width="5" stroke-linecap="round"><path d="M22 70 Q14 50 22 30"/><path d="M38 78 Q24 50 38 22"/><path d="M78 70 Q86 50 78 30"/><path d="M62 78 Q76 50 62 22"/></g>` }),
    zzz: (b) => ({ box: [b.x + b.w * 0.6, b.y - 70, 70, 70], svg: ["Z", "Z", "z"].map((z, i) => `<text class="ill-zzz" style="animation-delay:${i * 0.5}s" x="${14 + i * 22}" y="${80 - i * 24}" font-size="${40 - i * 8}" font-weight="900" fill="#fff" stroke="#111b30" stroke-width="5" paint-order="stroke" font-family="Impact,Arial Black,sans-serif">${z}</text>`).join("") }),
    drain: (b) => ({ box: [b.x - b.w * 0.1, b.y + b.h * 0.7, b.w * 1.2, b.h * 0.5], svg: `<g class="ill-drop" fill="#3b9ddd"><path d="M50 6 C34 28 32 40 50 46 C68 40 66 28 50 6Z"/></g><text x="50" y="86" text-anchor="middle" font-size="20" font-weight="900" fill="#fff" stroke="#111b30" stroke-width="4" paint-order="stroke" font-family="Impact,Arial Black,sans-serif">¡VACÍO!</text>` }),
  };
  // Devuelve el HTML de un efecto colocado en coordenadas de escena (`b` = {x, y, w, h} del equipo).
  function fx(name, b, o) {
    const make = FX[name];
    if (!make) return "";
    const { box, svg } = make(b, o);
    return `<div class="ill-fx ill-fx-${esc(name)}" style="left:${n(box[0])}px;top:${n(box[1])}px;width:${n(box[2])}px;height:${n(box[3])}px"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" overflow="visible" aria-hidden="true">${svg}</svg></div>`;
  }

  const CSS = `
.ill-person{position:absolute;left:0;top:0;width:160px;height:200px;transform-origin:50% 100%}
.ill-person svg{overflow:visible}
.sup .soot,.sup .venda{display:none}
.sup[data-soot] .soot{display:block}
.sup[data-soot] .eye circle:first-child{fill:#fff}
.sup[data-bandage] .venda{display:block}
.sup[data-bandage] .arm-r{--ar:-28deg}
/* cuerpo: gestos que los doce ánimos de la cara no cubren */
.sup[data-pose=press]{--ar:-72deg}
.sup[data-pose=press] .finger{display:block}
.sup[data-pose=press][data-mood]{--ar:-72deg}
.sup[data-pose=read]{--al:-44deg}
.sup[data-pose=read][data-mood]{--al:-44deg}
.sup[data-pose=wave]{--ar:-150deg}
.sup[data-pose=wave] .arm-r{animation:ill-wave-arm .5s ease-in-out infinite alternate}
.sup[data-pose=slip] .all{transform:rotate(-26deg) translateY(10px);transform-origin:80px 192px;animation:none}
.sup[data-pose=slip]{--ar:-150deg;--al:150deg}
.sup[data-pose=jump] .all{animation:ill-hop .55s ease-in-out infinite}
.sup[data-pose=back] .all{transform:translateX(-14px) rotate(8deg);transform-origin:80px 192px;animation:none}
.sup[data-pose=cover]{--ar:-170deg;--al:170deg}
.sup[data-pose=stand]{--ar:0deg}
@keyframes ill-wave-arm{to{transform:rotate(calc(var(--ar) + 22deg))}}
@keyframes ill-hop{0%,100%{transform:translateY(0)}45%{transform:translateY(-14px)}}
/* efectos */
.ill-fx{position:absolute;pointer-events:none;z-index:900}
.ill-fx svg{width:100%;height:100%;overflow:visible;display:block}
@media (prefers-reduced-motion:no-preference){
.ill-puff{transform-box:fill-box;transform-origin:center;animation:ill-puff 2.4s ease-out infinite;opacity:0}
.ill-flame{transform-box:fill-box;transform-origin:50% 100%;animation:ill-flame .5s ease-in-out infinite alternate}
.ill-sparks{transform-box:fill-box;transform-origin:center;animation:ill-sparks .38s steps(2) infinite}
.ill-puddle{transform-box:fill-box;transform-origin:center;animation:ill-puddle 3s ease-out infinite}
.ill-drop{transform-box:fill-box;transform-origin:center;animation:ill-drop 1.2s ease-in infinite}
.ill-bill{animation:ill-bill 2.6s ease-in infinite;opacity:0}
.ill-warn{transform-box:fill-box;transform-origin:50% 100%;animation:ill-warn .7s ease-in-out infinite alternate}
.ill-lines{animation:ill-lines .45s linear infinite}
.ill-bolt{transform-box:fill-box;transform-origin:center;animation:ill-sparks .3s steps(2) infinite}
.ill-boxfall{animation:ill-boxfall 1.1s ease-in infinite}
.ill-pop{transform-box:fill-box;transform-origin:center;animation:ill-pop .6s cubic-bezier(.3,1.6,.5,1) both}
.ill-conf{animation:ill-conf 2s linear infinite;opacity:0}
.ill-wave{animation:ill-wave 1.1s ease-in-out infinite}
.ill-zzz{animation:ill-zzz 2s ease-in-out infinite;opacity:0}
}
@keyframes ill-puff{0%{transform:translateY(0) scale(.4);opacity:0}20%{opacity:.8}100%{transform:translateY(-70px) scale(1.7);opacity:0}}
@keyframes ill-flame{from{transform:scaleY(.86) scaleX(1.05)}to{transform:scaleY(1.08) scaleX(.94)}}
@keyframes ill-sparks{50%{opacity:.35;transform:scale(1.12)}}
@keyframes ill-puddle{0%{transform:scale(.55);opacity:.4}70%,100%{transform:scale(1);opacity:.8}}
@keyframes ill-drop{0%{transform:translateY(-14px);opacity:0}30%{opacity:1}100%{transform:translateY(26px);opacity:0}}
@keyframes ill-bill{0%{transform:translateY(24px) rotate(0);opacity:0}15%{opacity:1}100%{transform:translateY(-70px) rotate(40deg);opacity:0}}
@keyframes ill-warn{to{transform:scale(1.14) rotate(-3deg)}}
@keyframes ill-lines{from{transform:translateX(0)}to{transform:translateX(-16px)}}
@keyframes ill-boxfall{0%{transform:translateY(-40px) rotate(-10deg)}100%{transform:translateY(70px) rotate(28deg)}}
@keyframes ill-pop{from{transform:scale(.1)}to{transform:scale(1)}}
@keyframes ill-conf{0%{transform:translateY(-10px) rotate(0);opacity:0}15%{opacity:1}100%{transform:translateY(90px) rotate(460deg);opacity:0}}
@keyframes ill-wave{50%{opacity:.35;transform:scale(1.08)}}
@keyframes ill-zzz{0%{transform:translateY(8px);opacity:0}30%{opacity:1}100%{transform:translateY(-14px);opacity:0}}
`;

  const POSES = ["stand", "press", "read", "wave", "slip", "jump", "back", "cover"];
  const MOODS = ["idle", "point", "happy", "cheer", "worry", "shock", "annoyed", "angry", "rage", "sad", "facepalm", "impatient"];
  const api = { CAST, SKIN, HAIR, POSES, MOODS, person, figure, fx, FX, CSS, shade, lerp, clamp, esc, n };
  root.Illustration = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
