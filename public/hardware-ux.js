/* A connection is successful only after a firmware reply and pin-mode readback. */
(function (root) {
  function diagnosis(error) {
    const text = error?.message || String(error);
    if (/stk500|not in sync|programmer is not responding|Failed to connect to ESP32|No device found on/i.test(text))
      return { title: "La placa no entró en modo de carga", action: "Comprueba modelo y puerto, cierra el monitor serie y reconecta el cable de datos. Nano clásico prueba ambos bootloaders automáticamente; en ESP32 puede ser necesario mantener BOOT durante el inicio de la carga. No cambies de perfil para ocultar el error.", retry:false };
    if (/Sketch too big|not enough memory|overflowed by|exceeds available space/i.test(text))
      return { title:"El programa no cabe en la placa", action:"Reduce el programa o utiliza una placa con más memoria. No se debe cargar un binario para otro modelo. Conserva el detalle de compilación para revisar qué recurso se agotó.", retry:false };
    if (/ENOTFOUND|ECONNRESET|download|descarga|checksum|SHA-256/i.test(text))
      return { title:"No se pudo obtener una descarga válida", action:"Comprueba Internet, proxy o antivirus y vuelve a preparar la placa. No omitas la verificación de integridad; las herramientas y el núcleo deben descargarse completos.", retry:false };
    if (/Actualiza.*agente/i.test(text))
      return {
        title: "Agente antiguo",
        action:
          "Actualiza la carpeta completa del agente CodeGO a la versión de esta web, cierra su terminal y vuelve a ejecutar npm start. Después pulsa Preparar / reparar placa. No hace falta Arduino IDE.",
        retry: false,
      };
    if (error?.code === "FIRMWARE_PIN_UNSUPPORTED" || /no admite.*(?:salida|entrada)/i.test(text))
      return {
        title: "El firmware no ofrece los pines asignados",
        action: "Comprueba que la placa física y el perfil coincidan. Si coinciden, el firmware instalado no ofrece esos pines o modos: abre Agente local, elige el puerto y pulsa Preparar / reparar placa una vez. Esto reemplaza el programa grabado. No cambies el cableado ni reasignes pines automáticamente. Con el puente compatible, las siguientes reasignaciones no requieren volver a cargarlo.",
        retry: false,
        prepare: true,
      };
    if (/LADDERLAB_PROGRAM:/.test(text))
      return {
        title: "Programa autónomo detectado",
        action:
          "La placa está ejecutando un programa LadderLab grabado; no es firmware Firmata.",
        retry: false,
      };
    if (/NotFoundError|cancelad/i.test(error?.name + " " + text))
      return {
        title: "Selección cancelada",
        action: "Pulsa Conectar y elige el puerto de tu placa.",
        retry: false,
      };
    if (
      /SecurityError|NotAllowed|permission|denied|EACCES|permiso/i.test(
        error?.name + " " + text,
      )
    )
      return {
        title: "Permiso USB bloqueado",
        action:
          "Permite acceso al dispositivo en el navegador. En Linux, comprueba los permisos del puerto. Puedes abrir la app desde el agente local.",
        retry: false,
      };
    if (/busy|lock|ocupad|in use|NetworkError|Failed to open/i.test(text))
      return {
        title: "No se pudo abrir el puerto",
        action:
          "Cierra el monitor serie, Arduino IDE si está cargando y otras pestañas que usen USB. Comprueba también cable y controlador, y reintenta.",
        retry: false,
      };
    if (/pull-up/i.test(text))
      return {
        title: "Firmware sin entrada pull-up",
        action:
          "Selecciona Agente local y pulsa Preparar / reparar placa. CodeGO cargará el puente actualizado y volverá a verificar los pines. Comprueba que el cableado de cada entrada coincida con E/S.",
        retry: false,
        prepare: true,
      };
    if (/Firmata|firmware|respond|confirmó|tiempo/i.test(text))
      return {
        title: "USB abierto, firmware sin confirmar",
        action:
          "Revisa perfil, puerto y velocidad. Si no responde, selecciona Agente local y pulsa Preparar / reparar placa para instalar y verificar el puente sin Arduino IDE.",
        retry: true,
      };
    if (/agente|fetch|network/i.test(text))
      return {
        title: "No se encuentra el agente",
        action:
          "Ejecuta npm start en este equipo y abre http://localhost:3000. Si este navegador admite USB directo, selecciónalo para conectar sin agente.",
        retry: false,
      };
    return { title: "Conexión pendiente", action: text, retry: false };
  }
  function normalizedPort(port = {}) {
    return {
      path: String(port.path || ""),
      manufacturer: String(port.manufacturer || ""),
      vendorId: String(port.vendorId || port.usbVendorId || "").toLowerCase(),
      productId: String(port.productId || port.usbProductId || "").toLowerCase(),
      serialNumber: String(port.serialNumber || ""),
    };
  }
  function selectRecoveryPort(ports, remembered = {}) {
    const candidates = ports.map(normalizedPort),
      previous = normalizedPort(remembered);
    if (!candidates.length) return null;
    const exact = previous.path
      ? candidates.find((port) => port.path === previous.path)
      : null;
    if (exact) return exact;
    const serial = previous.serialNumber
      ? candidates.find((port) => port.serialNumber === previous.serialNumber)
      : null;
    if (serial) return serial;
    const sameUsb =
      previous.vendorId && previous.productId
        ? candidates.filter(
            (port) =>
              port.vendorId === previous.vendorId &&
              port.productId === previous.productId,
          )
        : [];
    if (sameUsb.length === 1) return sameUsb[0];
    const usb = candidates.filter(
      (port) =>
        !/^\/dev\/ttyS\d+$/i.test(port.path) &&
        (port.vendorId ||
          /(?:tty(?:ACM|USB)|cu\.(?:usb|wch|SLAB)|usbmodem|usbserial)/i.test(
            port.path,
          )),
    );
    if (usb.length === 1) return usb[0];
    return null;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { diagnosis, normalizedPort, selectRecoveryPort };
    return;
  }
  let stage = 0,
    busy = false,
    preparing = false,
    lastVerification = null, directPort = null;
  let misses = 0,
    recoveryTimer = null,
    recoveryAttempt = 0,
    recoveryGeneration = 0;
  const RECOVERY_KEY = "codego-hardware-recovery-v1",
    recoveryDelays = [500, 1500, 3000, 5000, 8000];
  let remembered = {};
  try {
    remembered = JSON.parse(localStorage.getItem(RECOVERY_KEY) || "{}");
  } catch {}
  const steps = ["Puerto USB", "Firmware responde", "Pines verificados"];
  function recoveryLog(text) {
    $("hardware-recovery-log").textContent = text;
  }
  function provisioning(update = {}) {
    const percent = Math.max(0, Math.min(100, Number(update.percent) || 0)),
      bar = $("preparation-progress"),
      status = $("preparation-status");
    bar.hidden = false;
    bar.setAttribute("aria-valuenow", String(percent));
    bar.style.setProperty("--progress", `${percent}%`);
    status.dataset.state = update.phase === "error" ? "error" : "pending";
    status.textContent = update.message || "Preparando la placa…";
  }
  function rememberConnection(port, baud) {
    remembered = {
      transport,
      board: project.board,
      baudRate: baud,
      ...normalizedPort(port),
    };
    try {
      localStorage.setItem(RECOVERY_KEY, JSON.stringify(remembered));
    } catch {}
    recoveryAttempt = 0;
    recoveryLog(
      "Autodiagnóstico activo · puerto, firmware y pines confirmados.",
    );
  }
  function cancelRecovery(clearRemembered = false) {
    recoveryGeneration++;
    clearTimeout(recoveryTimer);
    recoveryTimer = null;
    recoveryAttempt = 0;
    if (clearRemembered) {
      remembered = {};
      try {
        localStorage.removeItem(RECOVERY_KEY);
      } catch {}
      recoveryLog("Autorecuperación cancelada por el usuario.");
    }
  }
  function progress() {
    $("hardware-progress").innerHTML = steps
      .map(
        (s, i) =>
          `<span class="${stage > i ? "complete" : stage === i ? "current" : ""}"><b>${stage > i ? ico("check") : i + 1}</b>${s}</span>`,
      )
      .join("");
  }
  function message(text) {
    $("hardware-status").dataset.state = connected
      ? "success"
      : connecting
        ? "pending"
        : "idle";
  }
  function verified(result) {
    stage = 3;
    lastVerification = Date.now();
    progress();
    if (result) feedback(result);
    hardwareMessage(
      "Placa lista · firmware y configuración de pines confirmados. Pulsa Simular.",
    );
    window.IOFeedback?.status("connected");
    $("connection-summary").textContent = "USB conectado · programa detenido";
    $("connect-board").textContent = "USB · verificada";
  }
  function feedback(result) {
    const v = result.verification || result;
    lastVerification = Date.now();
    const node = $("hardware-feedback");
    node.hidden = false;
    node.innerHTML = `<strong>Respuesta recibida · ${new Date(lastVerification).toLocaleTimeString()}</strong><span>Firmata ${esc(v.version || result.version || "confirmado")} · ${v.pins ?? 0} pines${v.recovery?.corrected ? ` · modos reparados en ${v.recovery.attempts} intentos` : ""}</span><div class="pin-feedback">${Object.entries(
      v.states || {},
    )
      .map(
        ([pin, s]) =>
          `<span>${esc(s.label || "Pin "+pin)} · ${s.mode === 1 ? "salida" : "entrada"} <b>${s.value}</b></span>`,
      )
      .join(
        "",
      )}</div><small>${v.firmware?.name ? `${esc(v.firmware.name)} · ` : ""}Estado declarado por el firmware; no mide el voltaje de una salida.</small>`;
    $("connect-board").title =
      "Placa respondió a las " +
      new Date(lastVerification).toLocaleTimeString();
  }
  function state(ok) {
    misses = 0;
    window.IOFeedback?.status(ok ? "connected" : "disconnected");
    if (!ok) {
      stage = 0;
      lastVerification = null;
      $("hardware-feedback").hidden = true;
    } else stage = 2;
    progress();
  }
  async function connect(options = {}) {
    if(LadderProject.devicesOf(project).length>1)return window.MultiHardware.connect(options);
    if (connecting) return false;
    if (connected) {
      verified();
      return true;
    }
    if (!options.recovery) cancelRecovery();
    connecting = true;
    busy = true;
    stop();
    stage = 0;
    progress();
    $("start-connection").disabled = true;
    $("hardware-remedy").hidden = true;
    let ticket = ++connectionAttempt,
      success = false,
      selectedRecord = null;
    try {
      validateMapping(project.tablaMapeo, project.board, project.devices, project.network);
      let selectedPort;
      if (transport === "serial") {
        if (!navigator.serial)
          throw new Error("USB directo no disponible; usa el agente.");
        if(options.port){selectedPort=options.port;selectedRecord={path:'webserial:0',...selectedPort.getInfo(),port:selectedPort};}
        else if (options.recovery) {
          const granted = (await navigator.serial.getPorts()).map(
              (port, index) => ({
                path: `webserial:${index}`,
                ...port.getInfo(),
                port,
              }),
            ),
            match = selectRecoveryPort(granted, {...remembered,path:''});
          selectedRecord = granted.find(record=>record.port===directPort)||(match
            ? granted.find((port) => port.path === match.path)
            : null);
          selectedPort = selectedRecord?.port;
          if (!selectedPort)
            throw new Error(
              "La placa USB directa todavía no reaparece entre los permisos concedidos.",
            );
        } else {
          // El selector del navegador siempre requiere un gesto; los reintentos reutilizan el permiso.
          selectedPort = await navigator.serial.requestPort();
          selectedRecord = {
            path: "webserial:0",
            ...selectedPort.getInfo(),
            port: selectedPort,
          };
        }
        directPort=selectedPort;
      } else {
        await connectAgent();
        const available = await rpc("listarPuertos");
        if (options.recovery) {
          selectedRecord = selectRecoveryPort(available.ports, remembered);
          if (selectedRecord) {
            if (
              ![...$("serial-port").options].some(
                (option) => option.value === selectedRecord.path,
              )
            )
              $("serial-port").add(
                new Option(selectedRecord.path, selectedRecord.path),
              );
            $("serial-port").value = selectedRecord.path;
          }
        } else if (!$("serial-port").value) {
          await $("refresh-ports").onclick();
        }
        if (!$("serial-port").value)
          throw new Error("Selecciona el puerto USB de tu placa.");
        selectedRecord ||= available.ports.find(
          (port) => port.path === $("serial-port").value,
        );
      }
      const preferred = Number($("baud-rate").value);
      for (const [index, baud] of [
        preferred,
        preferred === 57600 ? 115200 : 57600,
      ].entries()) {
        if (ticket !== connectionAttempt) return;
        try {
          stage = 1;
          progress();
          hardwareMessage(
            `${index ? "Segundo intento" : "Conectando"} · ${baud} baudios. Esperando firmware (hasta 10 s)…`,
          );
          if (transport === "serial") await connectSerial(selectedPort, baud);
          else {
            await rpc("conectarPlaca", {
              path: $("serial-port").value,
              baudRate: baud,
              board: project.board,
            });
            connectionState(true, "Firmware respondió. Verificando los pines…");
          }
          if (ticket !== connectionAttempt) {
            await disconnectHardware();
            return;
          }
          stage = 2;
          progress();
          let verification;
          if (transport === "agent")
            verification = await rpc("sincronizarLadder", LadderProject.ioProject(project));
          else {
            verification = await session.repair(project.tablaMapeo, {}, project.board);
          }
          if (transport === "agent" && !verification.verification)
            throw new Error(
              "Actualiza y reinicia el agente local: esta versión no confirma pines.",
            );
          if (ticket !== connectionAttempt) {
            await disconnectHardware();
            return;
          }
          hardwareSynced = true;
          $("baud-rate").value = String(baud);
          rememberConnection(selectedRecord || {}, baud);
          verified(verification);
          // Explicitly visible source: screen controls run the same logic as physical inputs.
          $("input-source").value = "mixed";
          $("input-source").dispatchEvent(new Event("change"));
          hardwareSynced = true;
          window.dispatchEvent(new CustomEvent('hardware-verified',{detail:{transport,board:project.board}}));
          notify(
            "Placa verificada. Pulsadores físicos y de pantalla activos; pulsa Simular para ejecutar las salidas.",
          );
          success = true;
          break;
        } catch (error) {
          if (ticket !== connectionAttempt) return;
          await disconnectHardware();
          ticket = connectionAttempt;
          if (index === 1 || !diagnosis(error).retry) throw error;
        }
      }
    } catch (error) {
      await disconnectHardware();
      const d = diagnosis(error);
      const signature = error.message.match(/LADDERLAB_PROGRAM:([0-9a-f]{8})/);
      if (signature) {
        let expected = "";
        try {
          expected = LadderArduino.signature(project);
        } catch {}
        const same = signature[1] === expected;
        hardwareMessage('Programa autónomo detectado · control en vivo sin conectar');
        $("hardware-status").dataset.state = 'pending';
        $("hardware-remedy").hidden = false;
        $("hardware-remedy").innerHTML =
          `<strong>Firma recibida: ${signature[1]}</strong><p>${same ? 'Coincide con el programa autónomo de este archivo.' : 'Es otro programa autónomo.'} Esta firma no conecta los pulsadores con la simulación. Para prácticas y juegos en vivo, instala el puente USB.</p>${project.board==='uno'&&transport==='serial'?'<p>Pulsa Preparar Uno desde USB en este panel.</p>':'<p>Usa Preparar / reparar placa en el Agente local o carga el firmware puente desde Arduino IDE.</p>'}`;
        return false;
      }
      $("hardware-status").dataset.state = "error";
      hardwareMessage(d.title);
      $("hardware-status").dataset.state = "error";
      $("hardware-remedy").hidden = false;
      $("hardware-remedy").innerHTML =
        `<strong>${esc(d.title)}</strong><p>${esc(error.message)}</p><p>${esc(d.action)}</p>${d.prepare || d.retry ? '<button type="button" id="show-board-preparation">Ir a preparación guiada</button><p>Alternativa manual: <a href="firmware/LadderLabBridge.ino" download="LadderLabBridge.ino">descargar firmware puente</a>.</p>' : ""}`;
      if ($("show-board-preparation")) $("show-board-preparation").onclick = () => {
        if(project.board==='uno'&&transport==='serial'){$('uno-direct-preparation').hidden=false;$('prepare-uno-direct').scrollIntoView({block:'center',behavior:'smooth'});$('prepare-uno-direct').focus();return;}
        const radio = document.querySelector('[name=transport][value=agent]');
        radio.checked = true;
        radio.dispatchEvent(new Event("change"));
        $("agent-settings").hidden = false;
        $("board-preparation").open = true;
        $("prepare-board").scrollIntoView({ block: "center", behavior: "smooth" });
        $("refresh-ports").focus();
      };
    } finally {
      connecting = false;
      busy = false;
      $("start-connection").disabled = false;
    }
    return success;
  }
  function recover(reason = "Se perdió la respuesta USB.") {
    if(LadderProject.devicesOf(project).length>1){recoveryLog(reason+" Revisa las placas indicadas y pulsa Conectar y verificar todas. La red no se reasigna automáticamente.");return;}
    if (!$("auto-recover-hardware").checked || !remembered.transport) return;
    if (remembered.board !== project.board) {
      recoveryLog(
        "La placa del proyecto cambió; se canceló la reconexión anterior.",
      );
      return;
    }
    if (connected || connecting || recoveryTimer) return;
    stop();
    const generation = recoveryGeneration,
      index = Math.min(recoveryAttempt, recoveryDelays.length - 1),
      delay = recoveryDelays[index];
    recoveryAttempt++;
    recoveryLog(
      `${reason} Salidas detenidas · autorecuperación ${recoveryAttempt}/${recoveryDelays.length} en ${Math.ceil(delay / 1000)} s.`,
    );
    recoveryTimer = setTimeout(async () => {
      recoveryTimer = null;
      if (
        generation !== recoveryGeneration ||
        connected ||
        !$("auto-recover-hardware").checked
      )
        return;
      transport = remembered.transport;
      const option = document.querySelector(
        `[name=transport][value=${transport}]`,
      );
      if (option) option.checked = true;
      $("agent-settings").hidden = transport !== "agent";
      recoveryLog(
        `Diagnosticando la misma placa · intento ${recoveryAttempt}/${recoveryDelays.length}…`,
      );
      const ok = await connect({ recovery: true });
      if (ok) {
        recoveryLog(
          "Placa recuperada automáticamente · pines verificados. El programa permanece detenido por seguridad.",
        );
        notify("Arduino recuperado y verificado. Pulsa Simular para continuar.");
      } else if (recoveryAttempt < recoveryDelays.length) {
        recover("La placa aún no está disponible.");
      } else {
        recoveryLog(
          "No fue posible recuperar la placa automáticamente. Revisa cable, controlador o firmware; el programa y las salidas siguen detenidos.",
        );
      }
    }, delay);
  }
  async function diagnose() {
    recoveryLog("Diagnosticando perfil, mapeo, transporte y puertos…");
    try {
      validateMapping(project.tablaMapeo, project.board, project.devices, project.network);
      if (transport === "agent") {
        await connectAgent();
        let report;
        try {
          report = await rpc("diagnosticarHardware");
        } catch {
          const legacy = await rpc("listarPuertos");
          report = {
            status: legacy.ports.length ? "available" : "no-port",
            ports: legacy.ports,
            connected: false,
            firmware: null,
            mapping: 0,
            legacy: true,
          };
        }
        const
          candidate = selectRecoveryPort(report.ports, remembered);
        if (candidate && !$("serial-port").value) {
          if (
            ![...$("serial-port").options].some(
              (option) => option.value === candidate.path,
            )
          )
            $("serial-port").add(new Option(candidate.path, candidate.path));
          $("serial-port").value = candidate.path;
        }
        const states = {
          ready: `Placa conectada · Firmata ${report.firmware || "confirmado"} · ${report.mapping} señal(es) configuradas.`,
          "firmware-silent":
            "El puerto sigue abierto, pero el firmware no responde recientemente. Se intentará reparar antes de reconectar.",
          available: candidate
            ? `Placa probable localizada en ${candidate.path}. Se probará Firmata a 57600 y 115200 baudios.`
            : `${report.ports.length} puertos disponibles; selecciona la placa porque no hay una coincidencia única segura.`,
          "no-port":
            "Agente disponible, sin puertos USB. Comprueba cable de datos, controlador y permisos.",
        };
        recoveryLog(
          (states[report.status] || "Diagnóstico del agente completado.") +
            (report.legacy
              ? " El agente es anterior; la conexión sigue disponible, pero actualízalo para el diagnóstico profundo."
              : ""),
        );
        return report;
      }
      if (!navigator.serial)
        throw new Error("Este navegador no ofrece USB directo; usa el agente local.");
      const granted = await navigator.serial.getPorts();
      recoveryLog(
        granted.length
          ? `${granted.length} puerto(s) USB con permiso previo. La conexión probará ambas velocidades y reparará los pines.`
          : "USB directo disponible, pero todavía no hay permiso para una placa. Pulsa Conectar una vez para elegirla.",
      );
      return { status: granted.length ? "available" : "permission-needed" };
    } catch (error) {
      const d = diagnosis(error);
      recoveryLog(`${d.title}: ${d.action}`);
      return { status: "error", error: error.message };
    }
  }
  async function prepare() {
    if (preparing || connecting) return false;
    if (transport !== "agent") {
      hardwareMessage(
        "La preparación automática usa el Agente local; selecciónalo primero.",
      );
      $("hardware-status").dataset.state = "error";
      return false;
    }
    preparing = true;
    $("board-preparation").open = true;
    busy = true;
    const button = $("prepare-board"),
      status = $("preparation-status");
    button.disabled = true;
    $("start-connection").disabled = true;
    $("hardware-remedy").hidden = true;
    provisioning({
      phase: "tool",
      message: "Comprobando el agente y el puerto USB…",
      percent: 1,
    });
    try {
      stop();
      if (connected) await disconnectHardware();
      await connectAgent();
      if (!$("serial-port").value) await $("refresh-ports").onclick();
      const selected = $("serial-port").value;
      if (!selected)
        throw new Error(
          "No hay una placa seleccionada. Conéctala por USB, pulsa Buscar puertos y elige el puerto correcto.",
        );
      // Never ask a stale desktop agent to flash its outdated bundled sketch.
      const agent = await rpc("diagnosticarHardware");
      const response = await fetch("firmware/LadderLabBridge.ino", { cache: "no-store" });
      if (!response.ok) throw new Error("No se pudo descargar el puente vigente. Comprueba Internet antes de preparar la placa.");
      const firmwareHash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await response.arrayBuffer())))
        .map((b) => b.toString(16).padStart(2, "0")).join("");
      if (!agent.bridgeHash || agent.bridgeHash !== firmwareHash)
        throw new Error("Actualiza y reinicia el agente local: su firmware puente no coincide con el de esta web. No se ha grabado nada en la placa.");
      if (!confirm(`Se reemplazará el programa grabado en ${BOARDS[project.board].name}, puerto ${selected}, por el puente CodeGO. Desconecta la alimentación de actuadores antes de continuar. ¿Preparar esta placa?`)) {
        status.textContent = "Preparación cancelada. No se grabó la placa.";
        return false;
      }
      const result = await rpc(
        "prepararPlaca",
        { path: selected, board: project.board, firmwareHash },
        30 * 60_000,
      );
      if (
        ![...$("serial-port").options].some(
          (option) => option.value === result.path,
        )
      )
        $("serial-port").add(new Option(result.path, result.path));
      $("serial-port").value = result.path;
      status.dataset.state = "success";
      status.textContent = `Puente cargado y verificado con ${result.fqbn}. Conectando para comprobar entradas y salidas…`;
      $("preparation-progress").setAttribute("aria-valuenow", "100");
      $("preparation-progress").style.setProperty("--progress", "100%");
      hardwareMessage("Firmware preparado. Verificando la comunicación USB…");
      notify("Firmware CodeGO cargado. Verificando la placa…");
      return true;
    } catch (error) {
      const d = diagnosis(error);
      provisioning({ phase: "error", message: `${d.title}: ${d.action}`, percent: 0 });
      $("hardware-status").dataset.state = "error";
      hardwareMessage("No se pudo preparar la placa.");
      $("hardware-status").dataset.state = "error";
      $("hardware-remedy").hidden = false;
      $("hardware-remedy").innerHTML = `<strong>Preparación detenida</strong><p>${esc(d.action)}</p><details><summary>Detalle técnico</summary><code>${esc(error.message)}</code></details>`;
      return false;
    } finally {
      preparing = false;
      busy = false;
      button.disabled = false;
      $("start-connection").disabled = false;
    }
  }
  function preparationOptions(){
    const serial=document.querySelector('[name=transport]:checked')?.value==='serial';
    $('uno-direct-preparation').hidden=!serial||project.board!=='uno'||!navigator.serial;
  }
  async function prepareUno(){
    if(preparing||connecting||busy)return false;
    if(project.board!=='uno'||transport!=='serial'||!navigator.serial)return false;
    preparing=true;busy=true;$('prepare-uno-direct').disabled=true;$('start-connection').disabled=true;
    stop();
    const status=$('uno-preparation-status');
    try{
      // Preserve the browser's user gesture for permission; all other work follows it.
      const port=directPort||await navigator.serial.requestPort();directPort=port;
      const image=await UnoUpload.fetchImage();
      if(!confirm('Se reemplazará el programa del Uno clásico / R3 (ATmega328P) por el puente USB de CodeGO. El Ladder se conserva en la web. Desconecta la alimentación de los actuadores antes de continuar. ¿Preparar este Uno?')){status.textContent='Preparación cancelada. No se grabó la placa.';return false;}
      cancelRecovery();await disconnectHardware();
      const result=await UnoUpload.flashUno(port,image,{onProgress:update=>{status.textContent=`${update.percent}% · ${update.message}`;}});
      status.textContent=`Puente verificado: ${result.bytes} bytes leídos y comprobados. Conectando entradas y salidas…`;
      $('baud-rate').value='57600';return port;
    }catch(error){status.textContent=error.name==='NotFoundError'?'No se seleccionó ningún puerto. No se grabó la placa.':error.name==='NetworkError'?'El puerto no está disponible. Cierra Arduino IDE y otros monitores serie y revisa el cable USB.':error.message;$('hardware-status').dataset.state='error';hardwareMessage('No se confirmó la preparación del Uno.');return false;}
    finally{preparing=false;busy=false;$('prepare-uno-direct').disabled=false;$('start-connection').disabled=false;}
  }
  $('prepare-uno-direct').onclick=async()=>{const port=await prepareUno();if(port)await connect({port});};
  document.querySelectorAll('[name=transport]').forEach(radio=>radio.addEventListener('change',preparationOptions));
  const open = $("connect-board").onclick;
  $("connect-board").onclick = () => {
    if (!connected && !connecting) {
      transport =
        (LadderProject.devicesOf(project).length>1&&window.MultiHardware?.preferredTransport) || (navigator.serial &&
        !["localhost", "127.0.0.1"].includes(location.hostname)
          ? "serial"
          : "agent");
      document.querySelector(`[name=transport][value=${transport}]`).checked =
        true;
      $("agent-settings").hidden = transport !== "agent";
    }
    $("hardware-profile-name").textContent = BOARDS[project.board].name;
    $("hardware-profile-detail").textContent = `${BOARDS[project.board].voltage} V · ${BOARDS[project.board].wireless ? BOARDS[project.board].wireless+' integrado. ' : ''}Control CodeGO por USB con firmware puente de este modelo. ${project.board==='uno'?'Puedes prepararlo desde USB directo.':'Para cargar el puente usa Agente local o Arduino IDE; después puedes conectar por USB directo.'}`;
    window.IOFeedback?.guide();
    open();
    window.MultiHardware?.renderConnection();
    preparationOptions();
    progress();
    void diagnose();
  };
  $("hardware-mapping").onclick = () => {
    $("hardware-dialog").close();
    openMapping();
  };
  setInterval(async () => {
    if (!connected || busy || connecting || document.hidden) return;
    busy = true;
    try {
      let result;
      try {
        result = transport === "agent"
          ? await rpc("comprobarPlaca") : await session.verify();
      } catch (error) {
        // Healthy supervision is read-only. Repair only after stopping the scan
        // and its outputs, never as a periodic reset of a running program.
        stop();
        if (!connected) throw error;
        result = transport === "agent"
          ? await rpc("sincronizarLadder", LadderProject.ioProject(project))
          : await session.repair(project.tablaMapeo, { attempts: 2 }, project.board);
        misses = Math.max(misses, 1);
      }
      if (connected) {
        const recovered = misses > 0;
        misses = 0;
        feedback(result);
        if (recovered) {
          hardwareMessage(
            "USB recuperado y pines verificados. El programa sigue detenido; pulsa Simular para continuar.",
          );
          notify("USB recuperado. Pulsa Simular cuando quieras continuar.");
        }
        window.IOFeedback?.status("connected");
      }
    } catch (error) {
      if (connected) {
        misses++;
        if (misses < 2) {
          stop();
          window.IOFeedback?.status("checking");
          hardwareMessage(
            "Respuesta USB tardía. Programa detenido; comprobando otra vez la misma conexión…",
          );
          $("hardware-status").dataset.state = "pending";
          return;
        }
        await disconnectHardware();
        hardwareMessage(
          "La placa dejó de responder. Ejecución detenida; no se puede confirmar el estado de las salidas. Vuelve a Conectar y verificar.",
        );
        $("hardware-status").dataset.state = "error";
        window.IOFeedback?.status("disconnected");
        notify(
          "Placa sin respuesta. Se detuvo la ejecución y comenzó el autodiagnóstico.",
        );
        recover("La placa dejó de responder.");
      }
    } finally {
      busy = false;
    }
  }, 3000);
  async function synchronize(task) {
    while (busy) await new Promise((resolve) => setTimeout(resolve, 30));
    busy = true;
    try {
      if (!connected)
        throw new Error(
          "La placa se desconectó. Conecta de nuevo antes de simular.",
        );
      return await task();
    } finally {
      busy = false;
    }
  }
  root.HardwareUX = {
    connect,
    diagnose,
    prepare,
    provisioning,
    recover,
    cancelRecovery,
    state,
    message,
    verified,
    diagnosis,
    synchronize,
    get lastReply() {
      return lastVerification;
    },
  };
  $("prepare-board").onclick = async () => {
    if (await prepare()) await connect();
  };
  $("auto-recover-hardware").onchange = () => {
    if (!$("auto-recover-hardware").checked) cancelRecovery();
    recoveryLog(
      $("auto-recover-hardware").checked
        ? "Autodiagnóstico y recuperación automática activados."
        : "Autorecuperación desactivada; las salidas se detendrán igualmente ante un fallo.",
    );
  };
  progress();
})(globalThis);
