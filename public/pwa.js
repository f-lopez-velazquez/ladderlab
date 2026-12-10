(() => {
  const RELEASE = document.querySelector('meta[name="codego-release"]')?.content || "unknown";
  const button = document.createElement("button");
  button.id = "app-install";
  button.textContent = "Instalar";
  button.title = "Instalar CodeGO Industrial para abrirlo sin Internet";
  button.hidden = true;
  const status = document.createElement("button");
  status.id = "offline-status";
  status.type="button";status.disabled=true;
  status.setAttribute("aria-live", "polite");
  status.title = "La placa USB no depende de Internet";
  document.querySelector(".workspace-tabs").append(status, button);
  let ready = false,
    installEvent,
    updating = false, pendingUpdate = null, registration = null;
  function paint() {
    if(pendingUpdate){status.textContent='Actualizar CodeGO';status.title='Hay una actualización pendiente. Guardar y actualizar.';status.disabled=false;status.classList.add('has-update');return;}
    status.textContent = ready
      ? navigator.onLine
        ? "Disponible sin Internet"
        : "Sin Internet · todo funciona"
      : navigator.onLine
        ? "Preparando copia sin Internet…"
        : "Sin Internet · copia pendiente";
    status.disabled=!registration;status.title='Buscar actualizaciones de CodeGO Industrial';
  }
  function announceRelease() {
    try {
      if (localStorage.getItem("codego-last-release") === RELEASE) return;
      localStorage.setItem("codego-last-release", RELEASE);
      setTimeout(() => window.notify?.(`Actualización ${RELEASE} aplicada. Abre Novedades para conocer los cambios.`), 450);
    } catch {}
  }
  // Aviso de versión nueva: nunca recarga solo. El trabajo se guarda antes y el alumno elige cuándo actualizar.
  function banner(id, message, actions) {
    document.getElementById(id)?.remove();
    const bar = document.createElement("div");
    bar.id = id;
    bar.className = "update-banner";
    bar.setAttribute("role", "status");
    const text = document.createElement("span");
    text.textContent = message;
    bar.append(text);
    for (const [label, run, primary] of actions) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      if (primary) b.className = "primary";
      b.onclick = () => run(b, bar);
      bar.append(b);
    }
    document.body.append(bar);
    return bar;
  }
  function offerUpdate(worker) {
    pendingUpdate=()=>offerUpdate(worker);paint();
    banner("update-banner", "Hay una versión nueva de CodeGO Industrial. Tu trabajo se guarda antes de actualizar.", [
      ["Actualizar ahora", async (b) => {
        b.disabled = true;
        updating = true;
        try { stop(); } catch {}
        try { await window.Autosave?.flush(); } catch {}
        worker.postMessage({ type: "SKIP_WAITING" });
      }, true],
      ["Más tarde", (b, bar) => bar.remove()],
    ]);
  }
  function offerReload() {
    pendingUpdate=offerReload;paint();
    banner("update-banner", "CodeGO Industrial se actualizó en segundo plano. Recarga cuando termines lo que estás haciendo.", [
      ["Recargar", async () => { try { stop(); } catch {} try { await window.Autosave?.flush(); } catch {} location.reload(); }, true],
      ["Más tarde", (b, bar) => bar.remove()],
    ]);
  }
  paint();
  status.onclick=()=>{if(pendingUpdate)pendingUpdate();else registration?.update().catch(()=>{});};
  addEventListener("online", paint);
  addEventListener("offline", paint);
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e;
    button.hidden = false;
  });
  button.onclick = async () => {
    if (installEvent) {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") button.hidden = true;
      installEvent = null;
    }
  };
  addEventListener("appinstalled", () => {
    button.hidden = true;
    notify(
      "LadderLab instalada. Tus proyectos se guardan en este dispositivo.",
    );
  });
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        registration=reg;paint();
        navigator.serviceWorker.ready.then(() => {
          ready = true;
          paint();
          announceRelease();
        });
        const watch = () => {
          const worker = reg.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) offerUpdate(worker);
            if (worker.state === "redundant" && !ready) {
              status.textContent = "Copia sin Internet pendiente";
              status.title =
                "No se pudieron guardar todos los recursos. Recarga con Internet y espacio de almacenamiento disponible.";
              window.LadderDiagnostics?.reportRuntime(
                "browser-update",
                "El navegador no pudo instalar la actualización completa.",
                "Conéctate a Internet, libera espacio del sitio y recarga una vez.",
                "warning",
              );
            }
          });
        };
        watch();
        reg.addEventListener("updatefound", watch);
        // Si una versión nueva quedó esperando desde la visita anterior, se ofrece de inmediato.
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        let controlled = Boolean(navigator.serviceWorker.controller);
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (!controlled) {
            controlled = true;
            return;
          }
          if (updating) {
            status.textContent = "Actualización lista · recargando…";
            location.reload();
          } else offerReload();
        });
        const checkUpdate = () => {
          if (navigator.onLine && document.visibilityState === "visible")
            reg.update().catch(() => {});
        };
        checkUpdate();
        addEventListener("online", checkUpdate);
        addEventListener("focus", checkUpdate);
        document.addEventListener("visibilitychange", checkUpdate);
        setInterval(checkUpdate, 60000);
      })
      .catch(() => {
        status.textContent = "Copia sin Internet no disponible";
        status.title =
          "Recarga con Internet y comprueba el almacenamiento permitido en este navegador.";
        window.LadderDiagnostics?.reportRuntime(
          "browser-service-worker",
          "La copia sin Internet no pudo activarse en este navegador.",
          "Usa la versión HTTPS, permite almacenamiento para el sitio y recarga.",
          "warning",
        );
      });
})();
