/* Separate electrical feedback, execution state and the selected source. */
(() => {
  let connection = "disconnected",
    wasConnected = false;
  const badge = $("connect-board");
  badge.setAttribute("aria-live", "polite");
  function status(value) {
    connection = value;
    if (value === "connected") wasConnected = true;
    render();
  }
  function guide() {
    if(LadderProject.devicesOf(project).length>1){
      $("board-guide").innerHTML='<p>Usa las tarjetas numeradas de esta ventana y abre «Cómo conectar varias placas · paso a paso». Cada tarjeta muestra su modelo, tensión, puerto y pines. El hub va conectado a la computadora; cada Arduino usa su único USB. Localizar por cable y las etiquetas ayudan a confirmar los roles. No se infieren identidades por el nombre de un clon.</p>';
      return;
    }
    const b = BOARDS[project.board];
    $("board-guide").innerHTML =
      `<ol class="board-steps"><li><strong>Confirma ${esc(b.name)} en «Elegir placa y pines».</strong><p>${esc(b.note || "Comprueba el modelo exacto y el voltaje de sus señales.")}</p></li><li><strong>Conecta con un cable USB de datos y pulsa «Conectar y verificar».</strong><p>USB directo usa el selector del navegador. Agente local usa el puerto elegido en Buscar puertos. Si la placa responde y confirma sus pines, no hay que grabar nada.</p></li><li><strong>¿Falta el puente? Abre «Primera conexión o firmware incompatible».</strong><p>Descarga el agente actualizado, descomprime y ejecuta su lanzador. Desde localhost:3000 elige perfil/puerto y pulsa «Preparar / reparar placa». Instala herramientas y núcleo, compila y carga sin Arduino IDE. Confirma sólo después de verificar la placa y desconectar la alimentación de actuadores.</p></li><li><strong>Revisa las entradas en vivo y pulsa Simular.</strong><p>%I recibe pulsadores/sensores; %Q manda salidas; %M, T y C son variables internas sin pin. Un contacto lee el valor de su referencia y una bobina normal copia el flujo. Contactos y bobinas pueden compartir la misma variable, pero dos variables no deben reservar el mismo pin físico.</p></li></ol><details><summary>Cableado, límites y seguridad de las señales</summary><p class="hint">Elige el cableado real en E/S. «A GND» usa pull-up interno. «A positivo» usa INPUT sin pull-up: pulsador al positivo de la placa y resistencia de 10 kΩ entre pin y GND (pull-down). Ambas opciones dan 0 suelto y 1 pulsado; se pueden combinar en la misma placa. Positivo: ${b.voltage} V. «Avanzado · HIGH = 1 con pull-up» da 1 con el circuito abierto; no es la opción de pulsación a positivo. NA/NC en Ladder invierte la condición lógica, no cambia el cableado. No dejes entradas flotantes.</p><p class="hint">Los pines son señales lógicas de ${b.voltage} V, no alimentación de motores, relés ni focos de potencia. Usa resistencias para LED y la interfaz de potencia adecuada para la carga. CodeGO comprueba respuestas del firmware, no voltaje, corriente, cableado ni seguridad eléctrica. Un fallo físico puede requerir revisión del equipo.</p></details><p class="hint">Preparar reemplaza el sketch guardado; las siguientes reasignaciones compatibles no lo requieren. Nano clásico prueba ambos bootloaders automáticamente. La primera descarga de núcleos ESP32/Pico puede tardar varios minutos. Alternativa manual: <a href="firmware/LadderLabBridge.ino" download="LadderLabBridge.ino">firmware puente</a>.</p>`;
  }
  function render() {
    const state = connecting
      ? "checking"
      : !connected
        ? "disconnected"
        : connection;
    const text =
      state === "checking"
        ? "USB · comprobando"
        : state === "connected"
          ? "USB · conectado"
          : wasConnected
            ? "USB · desconectado"
            : "Conectar USB";
    if (badge.textContent !== text) badge.textContent = text;
    badge.classList.toggle(
      "usb-lost",
      wasConnected && state === "disconnected",
    );
    badge.dataset.connection = state;
    $("connection-summary").textContent =
      state === "connected"
        ? `USB conectado · ${running ? "programa ejecutándose" : "programa detenido"}`
        : state === "checking"
          ? "Comprobando respuesta USB"
          : wasConnected
            ? "USB desconectado · abre USB para reconectar"
            : "Simulación local · sin placa";
    $("hardware-run").hidden = !connected || running || state !== "connected";
    $("start-connection").hidden = connected;
    $("disconnect-hardware").disabled = !connected && !connecting;
    if (!$("hardware-dialog").open) return;
    $("io-execution").textContent =
      `${running ? "Programa ejecutándose" : "Programa detenido · las entradas se siguen leyendo"}. Fuente: ${$("input-source").selectedOptions[0]?.textContent || "planta"}.`;
    $("io-live").innerHTML = Object.entries(project.tablaMapeo)
      .filter(([a, s]) => /^%[IQ]/.test(a) && s.pin != null)
      .map(([a, s]) => {
        const report = window.physicalReports[a],
          input = a.startsWith("%I");
        const raw = !connected
          ? "Sin conexión"
          : input
            ? report?.raw == null
              ? "Esperando lectura"
              : report.raw
                ? "HIGH · 1"
                : "LOW · 0"
            : hardwareSynced
              ? `Orden: ${engine.leerValor(a) ? "HIGH" : "LOW"}`
              : "Pendiente de configurar";
        const logical = input ? window.physicalInputs[a] : engine.leerValor(a);
        const wiring = input ? `<small>${esc(LadderProject.inputWiring(s.wiring).label)}</small>` : "";
        return `<tr><td>${esc(a)}<small>${esc(s.nombre)}</small></td><td>${esc(LadderProject.pinBinding(project, a))}${wiring}</td><td>${raw}</td><td><b class="io-value ${logical ? "on" : ""}">${input && report?.raw == null ? "—" : Number(Boolean(logical))}</b></td></tr>`;
      })
      .join("");
  }
  $("hardware-run").onclick = () => {
    $("hardware-dialog").close();
    $("toggle-run").click();
  };
  window.IOFeedback = { status, guide };
  window.addEventListener("simulation-mode", render);
  setInterval(render, 250);
  guide();
  render();
})();
