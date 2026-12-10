/* Publish a scoped, branded web build. Source projects and USB protocol stay compatible. */
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
require("./sync-release.cjs");
const codego = process.argv[2] === "--codego";
if (codego && !process.argv[3]) throw new Error("Indica el directorio de Hosting de CodeGO.");
const site = path.resolve(
  (codego ? process.argv[3] : process.argv[2]) || path.join(root, "../zolvek-mx/stitch/site"),
);
if (!codego && !fs.existsSync(path.join(site, "productos/codego/index.html")))
  throw new Error("El destino debe ser el sitio Zolvek que contiene CodeGO.");
const base = codego ? "/industrial/" : "/productos/codego-industrial/app/";
const origin = codego ? "https://codego-ide.web.app" : "https://zolvek.com.mx";
const dest = path.join(site, base);
fs.mkdirSync(dest, { recursive: true });
fs.cpSync(path.join(root, "public"), dest, { recursive: true });
// Firmware provenance is public plain text; retire the earlier generated Markdown filename.
fs.rmSync(path.join(dest,'firmware/UNO_BRIDGE.md'),{force:true});
const edit = (file, fn) => {
  const p = path.join(dest, file);
  fs.writeFileSync(p, fn(fs.readFileSync(p, "utf8")));
};
edit("index.html", (s) =>
  s
    .replace('<html lang="es">', '<html lang="es-MX">')
    .replace(
      "<head>",
      '<head>\n    <base href="' +
        base +
        '" />\n    <link rel="canonical" href="' + origin +
        base +
        '" />',
    )
    .replaceAll("LadderLab", "CodeGO Industrial")
    .replace(
      codego ? /href="\.\/" aria-label="CodeGO Industrial,? inicio"/ : 'href="./" aria-label="CodeGO Industrial inicio"',
      codego ? 'href="/" aria-label="Volver al selector de CodeGO"' : 'href="/productos/codego-industrial/" aria-label="CodeGO Industrial · información del producto"',
    )
    .replace(
      '<span class="edition">2D</span>',
      '<span class="edition">2D</span>',
    ),
);
edit("pwa.js", (s) =>
  s
    .replaceAll("LadderLab", "CodeGO Industrial")
    .replace(
      '.register("/sw.js",',
      '.register(new URL("sw.js", document.baseURI),',
    ),
);
edit("sw.js", (s) =>
  s
    .replaceAll("ladderlab-", "codego-industrial-")
    .replace(
      "const ASSETS = [",
      'const BASE = new URL(".", self.location.href);\nconst ASSETS = [',
    )
    .replace(
      "\n];",
      '\n].map(asset => new URL(asset.replace(/^\\/+/, ""), BASE).href);',
    )
    .replace(
      "url.origin !== self.location.origin ||",
      "url.origin !== self.location.origin ||\n    !url.pathname.startsWith(BASE.pathname) ||",
    )
    .replace('cache.match("/")', "cache.match(BASE.href)"),
);
edit("manifest.webmanifest", (s) => {
  const m = JSON.parse(s);
  Object.assign(m, {
    id: base,
    name: "CodeGO Industrial · Zolvek",
    short_name: "CodeGO Industrial",
    lang: "es-MX",
    start_url: base,
    scope: base,
  });
  m.icons.forEach((i) => (i.src = base + i.src.replace(/^\//, "")));
  m.file_handlers?.forEach((h) => (h.action = base));
  m.shortcuts?.forEach((sh) => (sh.url = base + sh.url.replace(/^\//, "")));
  return JSON.stringify(m, null, 2) + "\n";
});
// A readable two-part wordmark retains the compact toolbar on small screens.
edit("index.html", (s) =>
  s.replace(
    ">CodeGO Industrial</strong",
    '>CodeGO <span class="industrial-wordmark">Industrial</span></strong',
  ),
);
edit(
  "io-games.css",
  (s) =>
    s +
    "\n.brand .industrial-wordmark{font-weight:400;color:#9ccec6}.topbar .brand{white-space:nowrap}@media(max-width:650px){.topbar .brand strong{font-size:11px}.brand .industrial-wordmark{display:block;font-size:9px;line-height:1.1}.topbar .brand .edition{display:none}}\n",
);
edit("vendor/socket.io.min.js", (s) =>
  s.replace(/\/\/#\s*sourceMappingURL=[^\r\n]+/g, ""),
);
console.log("CodeGO Industrial exportado: " + dest);
