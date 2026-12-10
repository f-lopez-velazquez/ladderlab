/* Procedural Web Audio synthesizer for industrial plant: motors, pumps, elevators, fluids, pneumatics, and alarms. */
(() => {
  const oneShots = new Set();
  const samples = new Set();
  const sampleLoops = new Map();
  const stopTones = () => { for (const osc of oneShots) { try { osc.stop(); } catch {} } oneShots.clear(); for (const audio of samples) { try { audio.pause(); audio.currentTime = 0; } catch {} } samples.clear(); for (const audio of sampleLoops.values()) { try { audio.pause(); audio.currentTime = 0; } catch {} } sampleLoops.clear(); };
  window.addEventListener("simulation-mode", () => { if (!running) stopTones(); });
  let context,
    masterGain,
    alarmGain,
    alarmOsc,
    motorGain,
    motorOsc,
    pumpGain,
    pumpNoise,
    spillGain,
    muted = false;

  const button = document.createElement("button");
  button.id = "plant-sound";
  button.textContent = "Sonido: ON";
  button.title = "Activar o silenciar los efectos sonoros de la simulación";
  button.setAttribute("aria-pressed", "true");
  document.querySelector(".plant-toolbar")?.append(button);

  async function initAudio() {
    try {
      if (!context) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        context = new AudioCtx();
        masterGain = context.createGain();
        masterGain.gain.value = window.UIFeedback?.state.volume ?? .3;
        masterGain.connect(context.destination);

        // 1. Canal de alarmas
        alarmGain = context.createGain();
        alarmGain.gain.value = 0;
        alarmGain.connect(masterGain);

        alarmOsc = context.createOscillator();
        alarmOsc.type = "sawtooth";
        alarmOsc.frequency.value = 660;
        alarmOsc.connect(alarmGain);
        alarmOsc.start();

        // 2. Canal de motor (zumbido de inducción electromagnética)
        motorGain = context.createGain();
        motorGain.gain.value = 0;
        motorGain.connect(masterGain);

        motorOsc = context.createOscillator();
        motorOsc.type = "triangle";
        motorOsc.frequency.value = 85;
        const motorFilter = context.createBiquadFilter();
        motorFilter.type = "lowpass";
        motorFilter.frequency.value = 220;
        motorOsc.connect(motorFilter);
        motorFilter.connect(motorGain);
        motorOsc.start();

        // 3. Canal de bomba / fluidos (ruido filtrado)
        pumpGain = context.createGain();
        pumpGain.gain.value = 0;
        pumpGain.connect(masterGain);

        // Generador de buffer de ruido blanco para fluidos y aire
        const bufferSize = context.sampleRate * 2;
        const noiseBuffer = context.createBuffer(1, bufferSize, context.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }

        pumpNoise = context.createBufferSource();
        pumpNoise.buffer = noiseBuffer;
        pumpNoise.loop = true;
        const pumpFilter = context.createBiquadFilter();
        pumpFilter.type = "bandpass";
        pumpFilter.frequency.value = 650;
        pumpFilter.Q.value = 1.2;
        pumpNoise.connect(pumpFilter);
        pumpFilter.connect(pumpGain);
        pumpNoise.start();

        // 4. Canal de derrame / cascada de agua
        spillGain = context.createGain();
        spillGain.gain.value = 0;
        spillGain.connect(masterGain);

        const spillNoise = context.createBufferSource();
        spillNoise.buffer = noiseBuffer;
        spillNoise.loop = true;
        const spillFilter = context.createBiquadFilter();
        spillFilter.type = "lowpass";
        spillFilter.frequency.value = 450;
        spillNoise.connect(spillFilter);
        spillFilter.connect(spillGain);
        spillNoise.start();
      }
      if (context.state === "suspended") {
        await context.resume();
      }
    } catch {
      button.textContent = "Audio no disponible";
    }
  }

  function setPreferences({enabled,volume}) {
    muted=!enabled;
    button.textContent=muted?'Planta: silencio':'Planta: sonido';
    button.setAttribute('aria-pressed',String(!muted));
    if(masterGain)masterGain.gain.setValueAtTime(muted?0:volume,context.currentTime);
    if(muted)stopTones();
  }
  button.onclick=()=>{
    if(window.UIFeedback)window.UIFeedback.setPlant(muted);
    else setPreferences({enabled:muted,volume:.3});
    if(!muted)initAudio();
  };

  document.getElementById("toggle-run")?.addEventListener("click", initAudio);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopTones();
      if (alarmGain) alarmGain.gain.value = 0;
      if (motorGain) motorGain.gain.value = 0;
      if (pumpGain) pumpGain.gain.value = 0;
      if (spillGain) spillGain.gain.value = 0;
    }
  });

  // Funciones de un solo disparo (One-shot SFX)
  function playTone(freq, duration = 0.15, type = "sine", vol = 0.08) {
    if (muted || document.hidden || !context || context.state !== "running" || oneShots.size >= 16 || !(vol > 0)) return;
    try {
      const osc = context.createOscillator();
      const g = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, context.currentTime);
      g.gain.setValueAtTime(vol, context.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      osc.connect(g);
      g.connect(masterGain);
      oneShots.add(osc);
      osc.start();
      osc.stop(context.currentTime + duration);
      osc.onended = () => { oneShots.delete(osc); osc.disconnect(); g.disconnect(); };
    } catch {}
  }

  // Tono con deslizamiento de frecuencia (zumbidos, «boing», trombón triste).
  function slideTone(from, to, duration = 0.2, type = "sawtooth", vol = 0.08) {
    if (muted || document.hidden || !context || context.state !== "running" || oneShots.size >= 16 || !(vol > 0)) return;
    try {
      const osc = context.createOscillator();
      const g = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, context.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), context.currentTime + duration);
      g.gain.setValueAtTime(vol, context.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      osc.connect(g);
      g.connect(masterGain);
      oneShots.add(osc);
      osc.start();
      osc.stop(context.currentTime + duration);
      osc.onended = () => { oneShots.delete(osc); osc.disconnect(); g.disconnect(); };
    } catch {}
  }

  function playSample(source, vol = 0.25) {
    if (muted || document.hidden || !/^data:audio\/(mpeg|wav|ogg|webm|mp4);base64,/.test(source || "") || !(vol > 0) || samples.size >= 8) return;
    try {
      const audio = new Audio(source);
      audio.volume = Math.min(1, Math.max(0, vol));
      samples.add(audio);
      const done = () => { samples.delete(audio); audio.removeEventListener("ended", done); audio.removeEventListener("error", done); };
      audio.addEventListener("ended", done);
      audio.addEventListener("error", done);
      audio.play().catch(done);
    } catch {}
  }

  function syncSampleLoops(objects, states, active) {
    const wanted = new Set();
    const recreationSound = typeof project === "undefined" || project.recreation?.sound !== false;
    const recreationVolume = typeof project === "undefined" ? 1 : (project.recreation?.volume ?? 100) / 100;
    if (active && !muted && !document.hidden && recreationSound) {
      for (const o of objects) {
        const state = states.get(o.id);
        if (o.type !== "buzzer" || !state?.sounding || !/^data:audio\/(mpeg|wav|ogg|webm|mp4);base64,/.test(o.arcadeSound || "")) continue;
        wanted.add(o.id);
        let audio = sampleLoops.get(o.id);
        if (!audio || audio.src !== o.arcadeSound) {
          if (audio) { try { audio.pause(); } catch {} }
          audio = new Audio(o.arcadeSound);
          audio.loop = true;
          sampleLoops.set(o.id, audio);
          audio.play().catch(() => sampleLoops.delete(o.id));
        }
        audio.volume = Math.min(1, Math.max(0, ((o.volume || 0) / 100) * recreationVolume));
      }
    }
    for (const [id,audio] of sampleLoops) if (!wanted.has(id)) {
      try { audio.pause(); audio.currentTime = 0; } catch {}
      sampleLoops.delete(id);
    }
  }

  window.PlantAudio = {
    setPreferences,
    tone: playTone,
    slide: slideTone,
    // Crea/reanuda el audio con un gesto del usuario (también al editar: los acoples suenan sin simular).
    wake: initAudio,
    sample: playSample,
    // Clic mecánico táctil (pulsadores, interruptores)
    soundClick() {
      playTone(1800, 0.03, "sine", 0.05);
      setTimeout(() => playTone(800, 0.04, "triangle", 0.04), 20);
    },

    // Acople magnético ("clic magnético")
    soundDock() {
      playTone(1400, 0.04, "sine", 0.08);
      setTimeout(() => playTone(980, 0.06, "triangle", 0.06), 25);
    },

    // La pieza entra en el campo de un acople válido: dos notas suaves ascendentes
    soundAttract() {
      playTone(520, 0.05, "sine", 0.05);
      setTimeout(() => playTone(780, 0.07, "sine", 0.05), 45);
    },

    // Imán cerrado: «clac» metálico con cuerpo grave
    soundMagnet() {
      playTone(1250, 0.03, "square", 0.05);
      setTimeout(() => playTone(310, 0.1, "triangle", 0.11), 18);
      setTimeout(() => playTone(880, 0.06, "sine", 0.06), 70);
    },

    // Rechazo: zumbido descendente y golpe sordo (no encajan)
    soundRepel() {
      slideTone(340, 110, 0.24, "sawtooth", 0.07);
      setTimeout(() => playTone(90, 0.1, "sine", 0.12), 170);
    },

    // Un acople se despega: «pop» descendente
    soundUnlink() {
      slideTone(760, 280, 0.12, "triangle", 0.08);
    },

    // El Supervisor grita: bocinazo doble, grave y áspero
    soundHorn() {
      slideTone(330, 300, 0.2, "square", 0.07);
      setTimeout(() => slideTone(300, 250, 0.3, "square", 0.07), 230);
    },

    // Susto: silbato agudo con vibrato
    soundWhistle() {
      slideTone(1500, 2500, 0.22, "sine", 0.08);
      setTimeout(() => slideTone(2500, 1700, 0.25, "sine", 0.07), 220);
    },

    // Decepción: trombón triste (cuatro notas que caen)
    soundSadTrombone() {
      [[233, 0], [220, 260], [208, 520]].forEach(([f, t]) => setTimeout(() => playTone(f, 0.28, "sawtooth", 0.05), t));
      setTimeout(() => slideTone(196, 120, 0.7, "sawtooth", 0.06), 800);
    },

    // Fanfarria corta de aprobación
    soundTada() {
      [[523.25, 0], [659.25, 110], [783.99, 220], [1046.5, 360]].forEach(([f, t]) => setTimeout(() => playTone(f, 0.22, "triangle", 0.09), t));
    },

    // «Boing» de impaciencia
    soundBoing() {
      slideTone(260, 620, 0.16, "sine", 0.08);
      setTimeout(() => slideTone(620, 240, 0.22, "sine", 0.06), 150);
    },

    // Confirmación positiva armónica (al guardar o acoplar)
    soundSuccess() {
      if (muted || !context || context.state !== "running") return;
      playTone(523.25, 0.12, "sine", 0.08); // Do
      setTimeout(() => playTone(659.25, 0.2, "sine", 0.09), 80); // Mi
    },

    // Impacto sordo (cajas cayendo o acopladas)
    soundThud() {
      playTone(120, 0.1, "sine", 0.12);
      setTimeout(() => playTone(80, 0.08, "triangle", 0.08), 30);
    },

    // Ráfaga neumática de pistón / cilindro ("pssshhh-clack")
    soundPiston() {
      if (muted || !context || context.state !== "running") return;
      try {
        const dur = 0.18;
        const b = context.createBuffer(1, context.sampleRate * dur, context.sampleRate);
        const data = b.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const s = context.createBufferSource();
        s.buffer = b;
        const f = context.createBiquadFilter();
        f.type = "highpass";
        f.frequency.value = 1400;
        const g = context.createGain();
        g.gain.setValueAtTime(0.12, context.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, context.currentTime + dur);
        s.connect(f);
        f.connect(g);
        g.connect(masterGain);
        s.start();
        setTimeout(() => playTone(240, 0.06, "square", 0.06), 70);
      } catch {}
    },

    // Campana de piso de ascensor ("ding-dong")
    soundElevatorChime() {
      if (muted || !context || context.state !== "running") return;
      playTone(783.99, 0.4, "sine", 0.12); // Sol (G5)
      setTimeout(() => playTone(659.25, 0.55, "sine", 0.1), 220); // Mi (E5)
    },

    // Chispazo de falla eléctrica / cortocircuito
    soundSpark() {
      if (muted || !context || context.state !== "running") return;
      playTone(2800, 0.05, "sawtooth", 0.15);
      setTimeout(() => playTone(1400, 0.08, "square", 0.12), 40);
    },

    // Bucle continuo sincronizado con la simulación
    update(objects, states, elapsed, active) {
      syncSampleLoops(objects, states, active);
      if (!context || context.state !== "running" || muted || document.hidden || !active) {
        if (alarmGain) alarmGain.gain.value = 0;
        if (motorGain) motorGain.gain.value = 0;
        if (pumpGain) pumpGain.gain.value = 0;
        if (spillGain) spillGain.gain.value = 0;
        return;
      }

      // 1. Motores activos
      const hasMotor = objects.some((o) => {
        const s = states.get(o.id);
        return s && (o.type === "motor" || o.type === "conveyor") && s.active && !s.burned;
      });
      const motorTarget = hasMotor ? 0.06 : 0;
      motorGain.gain.setTargetAtTime(motorTarget, context.currentTime, 0.04);

      // 2. Bombas activas
      const hasPump = objects.some((o) => {
        const s = states.get(o.id);
        return s && o.type === "pump" && s.active && !s.burned;
      });
      const hasDryPump = objects.some((o) => {
        const s = states.get(o.id);
        return s && o.type === "pump" && s.active && s.runningDry;
      });
      const pumpTarget = hasPump ? (hasDryPump ? 0.14 : 0.08) : 0;
      pumpGain.gain.setTargetAtTime(pumpTarget, context.currentTime, 0.05);

      // 3. Tanques con derrame activo
      const hasSpill = objects.some((o) => {
        const s = states.get(o.id);
        return s && o.type === "tank" && s.spillRate > 0;
      });
      const spillTarget = hasSpill ? 0.1 : 0;
      spillGain.gain.setTargetAtTime(spillTarget, context.currentTime, 0.05);

      // 4. Alarmas y sirenas
      const alarm = objects.find((o) => {
        const s = states.get(o.id);
        return s && ((s.sounding && !o.arcadeSound) || s.burned || (o.type === "tank" && s.spillRate > 0));
      });
      if (alarm) {
        const beep = Math.floor(elapsed * 4) % 2 === 0;
        const vol = beep ? 0.09 : 0;
        alarmGain.gain.setTargetAtTime(vol, context.currentTime, 0.015);
        alarmOsc.frequency.setTargetAtTime(alarm.frequency || 750, context.currentTime, 0.02);
      } else {
        alarmGain.gain.setTargetAtTime(0, context.currentTime, 0.02);
      }
    },

    get state() {
      return {
        available: !!context,
        status: context?.state,
        muted,
      };
    },
  };
})();
