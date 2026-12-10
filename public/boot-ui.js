/* Retira la portada de arranque después de que todos los scripts deferidos
   terminaron de montar la interfaz. Incluye salida de seguridad. */
(function () {
  "use strict";
  const started = performance.now();
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    const splash = document.getElementById("app-boot");
    if (!splash) return;
    const reduced = matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const delay = reduced ? 0 : Math.max(0, 420 - (performance.now() - started));
    setTimeout(() => {
      splash.classList.add("is-complete");
      splash.setAttribute("aria-hidden", "true");
      document.documentElement.classList.add("codego-ready");
      window.dispatchEvent(new CustomEvent("codego-ready"));
      setTimeout(() => splash.remove(), reduced ? 0 : 240);
    }, delay);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(() => requestAnimationFrame(finish)), { once: true });
  else requestAnimationFrame(() => requestAnimationFrame(finish));
  setTimeout(finish, 5000);
})();
