/* CodeGO 7.8.0: separate Palm activities, color results, explicit session lifecycle and native workspace fullscreen. Offline updates require the learner to accept. */
const CACHE = "ladderlab-7.22.0";
const ASSETS = [
  "/practicas/PalmBeat-1Jugador-inicio.ladder",
  "/practicas/PalmBeat-2Jugadores-inicio.ladder",
  "/palm-beat-clock.js?v=7.22.0",
  "/vendor/metronome.LICENSE.txt",
  "/palm-beat-fx.js?v=7.22.0",
  "/palm-beat-worlds.js?v=7.22.0",
  "/palm-beat-art.js?v=7.22.0",
  "/palm-beat-stage.js?v=7.22.0",
  "/ladder-builder.js?v=7.22.0",
  "/palm-beat-checker.js?v=7.22.0",
  "/vendor/palm-open-props.css?v=7.22.0",
  "/vendor/open-props.LICENSE.txt",
  "/palm-beat-model.js?v=7.22.0",
  "/palm-beat-identity.js?v=7.22.0",
  "/palm-beat-songs.js?v=7.22.0",
  "/palm-beat-voices.js?v=7.22.0",
  "/palm-beat-sound.js?v=7.22.0",
  "/palm-beat-media.js?v=7.22.0",
  "/palm-beat-ui.js?v=7.22.0",
  "/palm-beat.css?v=7.22.0",
  "/topo-model.js?v=7.22.0",
  "/recreation-games.js?v=7.22.0",
  "/topo-audio.js?v=7.22.0",
  "/topo-stage.js?v=7.22.0",
  "/topo-ui.js?v=7.22.0",
  "/topo-checker.js?v=7.22.0",
  "/topo.css?v=7.22.0",
  "/practicas/PalmBeat-inicio.ladder",
  "/machines.css?v=7.22.0",
  "/component-help.js?v=7.22.0",
  "/component-lessons.js?v=7.22.0",
  "/engineering.css?v=7.22.0",
  "/assets/components/crate-560.webp",
  "/assets/components/pulley-560.webp",
  "/practice-timeline.js?v=7.22.0",
  "/practice-plant.js?v=7.22.0",
  ...Array.from({length:40},(_,i)=>`/practicas/P${String(i+1).padStart(2,'0')}-demo.json`),
  ...Array.from({length:40},(_,i)=>`/practicas/P${String(i+1).padStart(2,'0')}-inicio.ladder`),
  ...['gato','simon','targets','reflex','race','memory','vault','horses','reactor'].map(k=>`/practicas/arcade-${k}-demo.json`),
  "/illustration.js?v=7.22.0",
  "/scenery.js?v=7.22.0",
  "/comic-scene.js?v=7.22.0",
  "/industrial-3d.js?v=7.22.0",
  "/vendor/three.module.js",
  "/vendor/three.core.js",
  "/vendor/three.LICENSE.txt",
  "/storyboard.js?v=7.22.0",
  "/storyboard.css?v=7.22.0",
  "/context-menu.css?v=7.22.0",
  "/context-menu.js?v=7.22.0",
  "/practice-guide.js?v=7.22.0",
  "/practice-guide.css?v=7.22.0",
  "/practicas/portal.js",
  "/dialogs.css?v=7.22.0",
  "/incident-report.css?v=7.22.0",
  "/incident-report-model.js?v=7.22.0",
  "/incident-report.js?v=7.22.0",
  "/ui-feedback.js?v=7.22.0",
  "/polish.css?v=7.22.0",
  "/variables-ui.js?v=7.22.0",
  "/variables.css?v=7.22.0",
  "/practicas/",
  "/verificador/",
  "/verificador/verificador.css?v=7.22.0",
  "/verificador/verificador.js?v=7.22.0",
  "/practicas/curso.css",
  "/practicas/catalogo.json",
  "/practicas/Cuaderno_40_practicas_CodeGO_Industrial.pdf",
  "/practicas/Materiales_40_practicas.zip",

  "/firmware/LadderLabBridge.ino",
  "/uno-upload.js?v=7.22.0",
  "/firmware/uno-bridge.hex",
  "/firmware/uno-bridge.json",
  "/firmware/UNO_BRIDGE.txt",
  "/",
  "/manifest.webmanifest",
  "/icon-192-v621.png",
  "/icon-512-v621.png",
  "/icon-maskable-512.png",
  "/mark.svg?v=7.22.0",
  "/boot.css?v=7.22.0",
  "/boot-ui.js?v=7.22.0",
  "/tokens.css?v=7.22.0",
  "/plant-art.css?v=7.22.0",
  "/skin.css?v=7.22.0",
  "/mobile.css?v=7.22.0",
  "/assets/fonts/manrope-latin.woff2",
  "/assets/fonts/plex-mono-latin-400.woff2",
  "/assets/fonts/plex-mono-latin-500.woff2",
  "/style.css?v=7.22.0",
  "/plant-editor.css?v=7.22.0",
  "/studio.css?v=7.22.0",
  "/industrial.css?v=7.22.0",
  "/vendor/socket.io.min.js?v=7.22.0",
  "/icons.js?v=7.22.0",
  "/plant-art.js?v=7.22.0",
  "/ladder-geometry.js?v=7.22.0",
  "/plant-engine.js?v=7.22.0",
  "/plant-visuals.js?v=7.22.0",
  "/resilience.js?v=7.22.0",
  "/autosave.js?v=7.22.0",
  "/dialog-kit.js?v=7.22.0",
  "/identity-ui.js?v=7.22.0",
  "/supervisor.js?v=7.22.0",
  "/supervisor-ui.js?v=7.22.0",
  "/practice-supervisor.js?v=7.22.0",
  "/comic-director.js?v=7.22.0",
  "/live-comic.js?v=7.22.0",
  "/mobile.js?v=7.22.0",
  "/plant-motion.js?v=7.22.0",
  "/arcade-model.js?v=7.22.0",
  "/arcade-ui.js?v=7.22.0",
  "/arcade.css?v=7.22.0",
  "/identity.js?v=7.22.0",
  "/project.js?v=7.22.0",
  "/firmata.js?v=7.22.0",
  "/ladder-engine.js?v=7.22.0",
  "/scenes.js?v=7.22.0",
  "/diagnostics.js?v=7.22.0",
  "/multi-board.js?v=7.22.0",
  "/i2c-network.js?v=7.22.0",
  "/multi-hardware-ui.js?v=7.22.0",
  "/firmware/uno-hub.json",
  "/firmware/uno-hub.hex",
  "/firmware/uno-node-17.json",
  "/firmware/uno-node-17.hex",
  "/firmware/uno-node-18.json",
  "/firmware/uno-node-18.hex",
  "/firmware/uno-node-19.json",
  "/firmware/uno-node-19.hex",
  "/firmware/uno-node-20.json",
  "/firmware/uno-node-20.hex",
  "/firmware/uno-node-21.json",
  "/firmware/uno-node-21.hex",
  "/firmware/uno-node-22.json",
  "/firmware/uno-node-22.hex",
  "/firmware/uno-node-23.json",
  "/firmware/uno-node-23.hex",
  "/main.js?v=7.22.0",
  "/canvas-selection.js?v=7.22.0",
  "/plant-editor.js?v=7.22.0",
  "/ladder-studio.js?v=7.22.0",
  "/plant-audio.js?v=7.22.0",
  "/workbench.js?v=7.22.0",
  "/arduino-export.js?v=7.22.0",
  "/hardware-ux.js?v=7.22.0",
  "/interaction.js?v=7.22.0",
  "/io-feedback.js?v=7.22.0",
  "/io-games.css?v=7.22.0",
  "/pwa.js?v=7.22.0",
  "/assets/components/motor-2d.webp",
  "/assets/components/pump-2d.webp",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      await (await caches.open(CACHE)).addAll(ASSETS);
      // La primera instalación se activa sola; una versión nueva espera a que el alumno acepte «Actualizar» (nunca recarga a la fuerza).
      if (!self.registration.active) self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const previous = (await caches.keys()).filter(
        (key) => key.startsWith("ladderlab-") && key !== CACHE,
      );
      for (const key of previous) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data === "ACTIVATE" || event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/socket.io") ||
    url.pathname.startsWith("/api/")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (event.request.mode === "navigate")
        return (await cache.match(event.request)) || (await cache.match(url.pathname)) || (await cache.match("/")) || fetch(event.request);
      const saved = await cache.match(event.request);
      return saved || fetch(event.request);
    })(),
  );
});
