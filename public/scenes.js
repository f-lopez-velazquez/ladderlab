(function (root) {
  const { create } = LadderPlant;
  function gameScene(kind) {
    const p = {
      version: "4.0.0",
      nombre:
        kind === "tictactoe"
          ? "Gato · dos jugadores"
          : kind === "simon"
            ? "Secuencia de cuatro colores"
            : "Contador de pulsaciones",
      board: "uno",
      tablaMapeo: {},
      rungs: [],
      plant: [],
      workspace: { plantWidth: 1100, plantHeight: 800 },
    };
    const addr = (prefix, i) => `%${prefix}${Math.floor(i / 8)}.${i % 8}`;
    const io = (a, nombre) => {
      p.tablaMapeo[a] = {
        nombre,
        pin: null,
        wiring: a.startsWith("%I") ? "pullup-low" : undefined,
      };
      return a;
    };
    const node = (tipo, direccion, patch = {}) => ({
      id: LadderProject.uid(),
      tipo,
      direccion,
      tag: p.tablaMapeo[direccion]?.nombre || direccion,
      presetMs: 1000,
      ...patch,
    });
    const no = (a) => node("contacto_no", a),
      nc = (a) => node("contacto_nc", a);
    const rung = (name, conditions, output) =>
      p.rungs.push({
        id: LadderProject.uid(),
        comentario: name,
        elementos: [...conditions, output],
        ramaParalela: [],
      });
    const or = (name, branches, output) => {
      const elements = branches.flat(),
        connections = [];
      for (const branch of branches) {
        branch.forEach((n, i) =>
          connections.push({ from: i ? branch[i - 1].id : "L", to: n.id }),
        );
        connections.push({ from: branch.at(-1)?.id || "L", to: output.id });
      }
      elements.push(output);
      connections.push({ from: output.id, to: "R" });
      elements.forEach((n, i) => {
        n.x = 64 + (i % 5) * 140;
        n.y = 40 + Math.floor(i / 5) * 100;
      });
      p.rungs.push({
        id: LadderProject.uid(),
        comentario: name,
        freeLayout: true,
        elementos: elements,
        ramaParalela: [],
        connections,
      });
    };
    const add = (type, patch) => p.plant.push(create(type, patch));
    const label = (text, y) =>
      add("label", { label: text, x: 70, y, width: 950, height: 35 });
    label(p.nombre.toUpperCase(), 25);
    const reset = io("%I7.7", "REINICIAR");
    add("button_no", {
      label: "Nueva partida / reiniciar",
      address: reset,
      x: 820,
      y: 180,
      color: "#dd7950",
    });
    if (kind === "tictactoe") {
      const prev = io("%M0.0", "PULSACION_ANTERIOR"),
        turn = io("%M0.1", "TURNO_O"),
        move = io("%M0.2", "JUGADA"),
        toO = io("%M0.3", "PASAR_A_O"),
        toX = io("%M0.4", "PASAR_A_X"),
        winX = io("%M0.5", "GANA_X"),
        winO = io("%M0.6", "GANA_O");
      const inputs = Array.from({ length: 9 }, (_, i) =>
          io(addr("I", i), `CASILLA_${i + 1}`),
        ),
        xs = inputs.map((_, i) => io(addr("Q", i), `X_${i + 1}`)),
        os = inputs.map((_, i) => io(addr("Q", i + 9), `O_${i + 1}`));
      inputs.forEach((a, i) =>
        add("game_cell", {
          label: `Casilla ${i + 1}`,
          address: a,
          xAddress: xs[i],
          oAddress: os[i],
          x: 90 + (i % 3) * 175,
          y: 115 + Math.floor(i / 3) * 175,
        }),
      );
      or(
        "Jugada válida: casilla libre y nueva pulsación",
        inputs.map((a, i) => [
          no(a),
          nc(prev),
          nc(xs[i]),
          nc(os[i]),
          nc(winX),
          nc(winO),
          nc(reset),
          ...inputs.filter((_, j) => j !== i).map(nc),
        ]),
        node("bobina", move),
      );
      inputs.forEach((a, i) => {
        rung(
          `Marca X ${i + 1}`,
          [no(move), no(a), nc(turn), nc(xs[i]), nc(os[i])],
          node("bobina_set", xs[i]),
        );
        rung(
          `Marca O ${i + 1}`,
          [no(move), no(a), no(turn), nc(xs[i]), nc(os[i])],
          node("bobina_set", os[i]),
        );
      });
      rung("Preparar cambio a O", [no(move), nc(turn)], node("bobina", toO));
      rung("Preparar cambio a X", [no(move), no(turn)], node("bobina", toX));
      rung("Turno O", [no(toO)], node("bobina_set", turn));
      rung("Turno X", [no(toX)], node("bobina_reset", turn));
      or(
        "Memorizar pulsación",
        inputs.map((a) => [no(a)]),
        node("bobina", prev),
      );
      const wins = [
        [0, 1, 2],
        [3, 4, 5],
        [6, 7, 8],
        [0, 3, 6],
        [1, 4, 7],
        [2, 5, 8],
        [0, 4, 8],
        [2, 4, 6],
      ];
      or(
        "Tres X en línea",
        wins.map((row) => row.map((i) => no(xs[i]))),
        node("bobina", winX),
      );
      or(
        "Tres O en línea",
        wins.map((row) => row.map((i) => no(os[i]))),
        node("bobina", winO),
      );
      for (const a of [...xs, ...os, turn, winX, winO])
        rung("Reiniciar partida", [no(reset)], node("bobina_reset", a));
      rung(
        "Número de jugadas",
        [no(move)],
        node("contador_ctu", "C0", { presetCount: 9, resetAddress: reset }),
      );
      add("score_display", {
        label: "Jugadas · nueve casillas",
        address: "C0",
        x: 690,
        y: 460,
      });
      add("lamp", {
        label: "Gana X",
        address: winX,
        x: 690,
        y: 290,
        color: "#2b99bb",
      });
      add("lamp", {
        label: "Gana O",
        address: winO,
        x: 820,
        y: 290,
        color: "#e38945",
      });
      add("lamp", {
        label: "Turno O · apagado = X",
        address: turn,
        x: 690,
        y: 165,
        color: "#e38945",
      });
      label(
        "Pulsa Simular. Alterna X / O; una victoria bloquea nuevas jugadas. Reiniciar limpia el tablero.",
        705,
      );
    } else if (kind === "simon") {
      const colors = ["#e15a59", "#24b99a", "#519de2", "#eab444"],
        names = ["ROJO", "VERDE", "AZUL", "AMARILLO"];
      const ins = names.map((n, i) => io(addr("I", i), n)),
        lights = names.map((n, i) => io(addr("Q", i), "LUZ_" + n)),
        steps = names.map((_, i) => io(addr("M", i), "PASO_" + i)),
        prev = io("%M1.0", "PULSACION_ANTERIOR"),
        valid = io("%M1.1", "ACIERTO"),
        wrong = io("%M1.2", "ERROR"),
        any = io("%M1.3", "TECLA_ACTIVA");
      ins.forEach((a, i) =>
        add("game_pad", {
          label: names[i],
          address: a,
          lightAddress: lights[i],
          color: colors[i],
          x: 100 + (i % 2) * 205,
          y: 140 + Math.floor(i / 2) * 205,
        }),
      );
      or(
        "Hay una tecla pulsada",
        ins.map((a) => [no(a)]),
        node("bobina", any),
      );
      // Snapshot acceptance before updating steps, so one press advances one step only.
      const expected = (i) => [
        no(ins[i]),
        nc(prev),
        nc(reset),
        ...steps.map((a, j) => (j < i ? no(a) : nc(a))),
        ...ins.filter((_, j) => j !== i).map(nc),
      ];
      or(
        "Secuencia correcta: rojo, verde, azul, amarillo",
        ins.map((_, i) => expected(i)),
        node("bobina", valid),
      );
      rung(
        "Pulsación incorrecta",
        [no(any), nc(prev), nc(valid), nc(steps[3]), nc(reset)],
        node("bobina", wrong),
      );
      for (let i = 3; i >= 0; i--)
        rung(
          "Memorizar color " + names[i],
          [no(valid), no(ins[i])],
          node("bobina_set", steps[i]),
        );
      for (const a of steps)
        or(
          "Reiniciar progreso",
          [[no(reset)], [no(wrong)]],
          node("bobina_reset", a),
        );
      ins.forEach((a, i) =>
        or(
          "Luz " + names[i],
          [[no(a)], [no(steps[i])]],
          node("bobina", lights[i]),
        ),
      );
      rung(
        "Contar aciertos",
        [no(valid)],
        node("contador_ctu", "C0", { presetCount: 4, resetAddress: reset }),
      );
      rung("Memoria de tecla", [no(any)], node("bobina", prev));
      add("score_display", {
        label: "Aciertos acumulados",
        address: "C0",
        x: 630,
        y: 390,
      });
      add("lamp", {
        label: "Secuencia completada",
        address: steps[3],
        x: 650,
        y: 210,
        color: "#24b99a",
      });
      rung(
        "Pulso acústico de error",
        [no(wrong)],
        node("temporizador_tp", "T1.0", { presetMs: 400 }),
      );
      add("buzzer", {
        label: "Sonido de error",
        address: "T1.0",
        x: 800,
        y: 530,
        frequency: 330,
        volume: 20,
      });
      label(
        "Secuencia fija: rojo → verde → azul → amarillo. Suelta entre pulsaciones. Un error reinicia la secuencia.",
        680,
      );
      label(
        "Ejemplo editable inspirado en Simon: cambia la secuencia en el Ladder. No genera secuencias aleatorias.",
        725,
      );
    } else {
      const input = io("%I0.0", "PULSADOR_D2"),
        light = io("%Q0.0", "LED_D13");
      p.tablaMapeo[input].pin = 2;
      p.tablaMapeo[light].pin = 13;
      rung("Pulsador a LED", [no(input)], node("bobina", light));
      rung(
        "Contar pulsaciones",
        [no(input)],
        node("contador_ctu", "C0", { presetCount: 5, resetAddress: reset }),
      );
      add("game_pad", {
        label: "Pulsar · D2 a GND",
        address: input,
        lightAddress: light,
        x: 130,
        y: 220,
        width: 210,
        height: 210,
      });
      add("score_display", {
        label: "Pulsaciones · C0",
        address: "C0",
        x: 460,
        y: 250,
      });
      add("lamp", {
        label: "Cinco pulsaciones alcanzadas",
        address: "C0",
        x: 720,
        y: 450,
      });
      label(
        "Pulsa Simular. Cada pulsación nueva suma uno; mantener pulsado no vuelve a contar.",
        100,
      );
      label(
        "Prueba Arduino: D2 ↔ GND con pull-up. El LED de D13 sigue al botón físico o al de pantalla.",
        650,
      );
    }
    return p;
  }

  function make(kind) {
    if (["counter", "simon", "tictactoe"].includes(kind))
      return gameScene(kind);
    if (["sorting", "pallet", "overflow", "arm"].includes(kind)) {
      const p = {
        version: "3.1.0",
        nombre: "",
        board: "uno",
        tablaMapeo: {},
        rungs: [],
        plant: [],
        background: "",
      };
      const io = (a, name) => {
        p.tablaMapeo[a] = {
          nombre: name,
          pin: null,
          tipo: a.startsWith("%I") ? "DI" : "DO",
          comentario: "",
        };
        return a;
      };
      const n = (tipo, direccion) => ({
        id: LadderProject.uid(),
        tipo,
        direccion,
        tag: p.tablaMapeo[direccion]?.nombre || direccion,
        presetMs: 1000,
      });
      const line = (name, items) =>
        p.rungs.push({
          id: LadderProject.uid(),
          comentario: name,
          elementos: items,
          ramaParalela: [],
        });
      const add = (type, patch) => {
        const o = create(type, patch);
        p.plant.push(o);
        return o;
      };
      const title = (text) =>
        add("label", { label: text, x: 60, y: 35, width: 950, height: 34 });
      const help = (text) =>
        add("label", { label: text, x: 60, y: 730, width: 1050, height: 35 });
      io("%I0.0", "MARCHA");
      io("%Q0.0", "MOTOR");
      add("switch", { label: "S1 · Marcha", x: 65, y: 125, address: "%I0.0" });
      if (kind === "sorting") {
        p.nombre = "Clasificación por color";
        title("05 / CLASIFICACIÓN Y ALMACENAMIENTO");
        help(
          "Activa Marcha. Las cajas rojas van al rack B; las demás, al rack A. Reiniciar repone las piezas.",
        );
        io("%I0.1", "ROJO");
        io("%Q0.1", "DESVIO");
        io("%Q0.2", "ALARMA");
        io("%I0.2", "RACK_A_LLENO");
        io("%I0.3", "RACK_B_LLENO");
        const a = add("rack", {
            label: "Rack A · otras piezas",
            x: 920,
            y: 190,
            width: 240,
            height: 200,
            slots: 6,
            fullAddress: "%I0.2",
          }),
          b = add("rack", {
            label: "Rack B · rojas",
            x: 920,
            y: 465,
            width: 240,
            height: 200,
            slots: 6,
            fullAddress: "%I0.3",
          });
        add("chute", {
          label: "CH1 · Rampa Rechazo",
          x: 920,
          y: 690,
          width: 200,
          height: 120,
        });
        const d = add("diverter", {
          label: "DV1 · Clasificador",
          x: 740,
          y: 340,
          address: "%Q0.1",
          destinationId: a.id,
          alternateId: b.id,
        });
        const belt = add("conveyor", {
          label: "C1 · Alimentación",
          x: 170,
          y: 390,
          width: 570,
          speed: 90,
          loop: false,
          address: "%Q0.0",
          destinationId: d.id,
        });
        [
          "#d85c56",
          "#5a91c2",
          "#d85c56",
          "#65a880",
          "#d85c56",
          "#5a91c2",
        ].forEach((color, i) => {
          const c = add("cargo", {
            label: "Caja " + (i + 1),
            x: 190 + i * 85,
            y: 342,
            width: 45,
            height: 48,
            color,
            beltId: belt.id,
          });
          LadderPlant.attach(c, belt);
        });
        add("dispenser", {
          label: "D1 · Dosificador de piezas",
          x: 200,
          y: 200,
          width: 100,
          height: 125,
          address: "",
          dispenseEnabled: false,
          dispenseInterval: 4.0,
          dispenseColors: ["#d85c56", "#5a91c2", "#65a880"],
          dispenseSize: "medium",
        });
        add("color_sensor", {
          label: "B1 · Detectar rojo",
          x: 660,
          y: 322,
          width: 90,
          height: 80,
          address: "%I0.1",
          detectColor: "#d85c56",
        });
        add("tower", {
          label: "TL1 · Estado",
          x: 760,
          y: 100,
          height: 180,
          address: "%Q0.2",
          greenAddress: "%Q0.0",
          soundAddress: "%Q0.2",
        });
        line("Marcha", [n("contacto_no", "%I0.0"), n("bobina", "%Q0.0")]);
        line("Separar rojas", [
          n("contacto_no", "%I0.1"),
          n("bobina", "%Q0.1"),
        ]);
        line("Rack lleno", [n("contacto_no", "%I0.3"), n("bobina", "%Q0.2")]);
      } else if (kind === "pallet") {
        p.nombre = "Transferencia de pallets";
        title("06 / CAÍDA · ELEVACIÓN · ALMACÉN");
        help(
          "Marcha alimenta la banda. La plataforma detecta una caja, sube, entrega al rack y vuelve a bajar.",
        );
        io("%I0.1", "PIEZA");
        io("%I0.2", "ARRIBA");
        io("%I0.3", "ABAJO");
        io("%I0.4", "LLENO");
        io("%Q0.1", "SUBIR");
        io("%Q0.2", "BAJAR");
        const rack = add("rack", {
          label: "R1 · Almacén",
          x: 880,
          y: 240,
          width: 250,
          height: 230,
          slots: 6,
          fullAddress: "%I0.4",
        });
        add("pallet_lift", {
          label: "PL1 · Elevador",
          x: 590,
          y: 300,
          width: 190,
          height: 340,
          travel: 2,
          address: "%Q0.1",
          reverseAddress: "%Q0.2",
          presenceAddress: "%I0.1",
          highAddress: "%I0.2",
          lowAddress: "%I0.3",
          destinationId: rack.id,
        });
        const belt = add("conveyor", {
          label: "C1 · Descarga por caída",
          x: 140,
          y: 340,
          width: 460,
          height: 110,
          speed: 50,
          loop: false,
          address: "%Q0.0",
        });
        [180, 340, 510].forEach((x, i) => {
          const c = add("cargo", {
            label: "Pieza " + (i + 1),
            x,
            y: 290,
            beltId: belt.id,
            color: ["#d85c56", "#5a91c2", "#65a880"][i],
          });
          LadderPlant.attach(c, belt);
        });
        add("traffic", {
          label: "SL1 · Transferencia",
          x: 1130,
          y: 460,
          width: 70,
          height: 170,
          address: "%I0.4",
          greenAddress: "%Q0.0",
        }).address = "%Q0.3";
        io("%Q0.3", "LLENO_LUZ");
        line("Alimentar cuando la plataforma espera", [
          n("contacto_no", "%I0.0"),
          n("contacto_nc", "%I0.1"),
          n("contacto_no", "%I0.3"),
          n("bobina", "%Q0.0"),
        ]);
        line("Elevar pieza", [
          n("contacto_no", "%I0.1"),
          n("contacto_nc", "%I0.4"),
          n("bobina", "%Q0.1"),
        ]);
        line("Retorno vacío", [
          n("contacto_nc", "%I0.1"),
          n("bobina", "%Q0.2"),
        ]);
        line("Lleno", [n("contacto_no", "%I0.4"), n("bobina", "%Q0.3")]);
      } else if (kind === "overflow") {
        p.nombre = "Llenado y derrame";
        title("07 / TRANSFERENCIA HIDRÁULICA");
        help(
          "Marcha bombea del tanque A al B. B puede derramarse; su detector activa la sirena. Usa Vaciado para drenar.",
        );
        io("%I0.1", "VACIAR");
        io("%I0.2", "DERRAME");
        io("%I0.3", "BAJO");
        io("%I0.4", "ALTO");
        io("%Q0.1", "DESAGUE");
        io("%Q0.2", "SIRENA");
        add("switch", {
          label: "S2 · Vaciado",
          x: 65,
          y: 290,
          address: "%I0.1",
        });
        const source = add("tank", {
            label: "TK1 · Suministro 200 L",
            x: 230,
            y: 190,
            width: 220,
            height: 320,
            capacity: 200,
            level: 100,
          }),
          tank = add("tank", {
            label: "TK2 · Abierto 50 L",
            x: 890,
            y: 210,
            width: 220,
            height: 300,
            capacity: 50,
            level: 50,
            overflow: true,
            rate: 25,
            reverseAddress: "%Q0.1",
            spillAddress: "%I0.2",
            lowAddress: "%I0.3",
            highAddress: "%I0.4",
          });
        const pipe = add("pipe", {
          label: "T1 · Impulsión",
          x: 700,
          y: 310,
          targetId: tank.id,
        });
        add("pump", {
          label: "P1 · 18 L/s",
          x: 530,
          y: 410,
          address: "%Q0.0",
          rate: 18,
          sourceId: source.id,
          targetId: pipe.id,
        });
        add("buzzer", {
          label: "BZ1 · Derrame",
          x: 1070,
          y: 100,
          address: "%Q0.2",
          volume: 20,
        });
        line("Bombeo", [n("contacto_no", "%I0.0"), n("bobina", "%Q0.0")]);
        line("Vaciado", [n("contacto_no", "%I0.1"), n("bobina", "%Q0.1")]);
        line("Aviso de derrame", [
          n("contacto_no", "%I0.2"),
          n("bobina", "%Q0.2"),
        ]);
      } else {
        p.nombre = "Brazo y empujador";
        title("08 / MANIPULACIÓN DE PIEZAS");
        help(
          "Activa Pinza para tomar la pieza. Mantén Giro para rotar y suelta Pinza sobre el rack. El vástago empuja la segunda caja.",
        );
        io("%I0.1", "MANDO_PINZA");
        io("%I0.2", "MANDO_RETORNO");
        io("%I0.3", "EMPUJAR");
        io("%Q0.1", "PINZA");
        io("%Q0.2", "RETORNO");
        io("%Q0.3", "EMPUJE");
        const sw = p.plant.find((o) => o.type === "switch");
        sw.label = "S1 · Girar";
        add("switch", { label: "S2 · Pinza", x: 65, y: 265, address: "%I0.1" });
        add("switch", {
          label: "S3 · Volver",
          x: 65,
          y: 405,
          address: "%I0.2",
        });
        add("switch", {
          label: "S4 · Empujar",
          x: 65,
          y: 545,
          address: "%I0.3",
        });
        const arm = add("arm", {
          label: "RB1 · Brazo con pinza",
          x: 390,
          y: 220,
          width: 240,
          height: 220,
          address: "%Q0.0",
          reverseAddress: "%Q0.2",
          gripAddress: "%Q0.1",
          travel: 3,
          angle: 110,
        });
        const theta = (-55 * Math.PI) / 180;
        add("cargo", {
          label: "Caja para pinza",
          x: arm.x + 120 + Math.cos(theta) * 156 - 26,
          y: arm.y + 110 + Math.sin(theta) * 156 - 24,
          color: "#d85c56",
        });
        const support = add("conveyor", {
          label: "Soporte de recogida",
          x: 550,
          y: 235,
          width: 200,
          height: 80,
          address: "%M0.0",
          speed: 0,
        });
        const c = p.plant.find((o) => o.type === "cargo");
        LadderPlant.attach(c, support);
        add("rack", {
          label: "Rack de entrega",
          x: 580,
          y: 485,
          width: 260,
          height: 220,
          slots: 6,
        });
        add("cylinder", {
          label: "A1 · Empujador",
          x: 900,
          y: 520,
          width: 240,
          height: 80,
          address: "%Q0.3",
          travel: 2,
        });
        const pushSupport = add("conveyor", {
          label: "Mesa de empuje",
          x: 1040,
          y: 582,
          width: 250,
          height: 80,
          address: "%M0.0",
          speed: 0,
        });
        const pushPiece = add("cargo", {
          label: "Pieza para empuje",
          x: 1050,
          y: 530,
          color: "#5a91c2",
        });
        LadderPlant.attach(pushPiece, pushSupport);
        [
          ["%I0.0", "%Q0.0"],
          ["%I0.1", "%Q0.1"],
          ["%I0.2", "%Q0.2"],
          ["%I0.3", "%Q0.3"],
        ].forEach(([i, q]) =>
          line(p.tablaMapeo[q].nombre, [n("contacto_no", i), n("bobina", q)]),
        );
      }
      return p;
    }

    if (kind === "mixing") {
      const L = LadderPlant;
      const p = { version: "4.0.0", nombre: "Mezcla de colores", board: "uno", tablaMapeo: {}, rungs: [], plant: [], background: "", workspace: { plantWidth: 1300, plantHeight: 780 } };
      const sym = (a, name) => (p.tablaMapeo[a] = { nombre: name, pin: null, tipo: a.startsWith("%I") ? "DI" : "DO", comentario: "", ...(a.startsWith("%I") ? { wiring: "pullup-low" } : {}) });
      const add = (type, label, address, x, y, patch = {}, name = "") => {
        const o = create(type, { label, address, x, y, ...patch });
        p.plant.push(o);
        if (address) sym(address, name || label.replace(/[^A-Za-z0-9 ]/g, "").trim().replace(/ +/g, "_").toUpperCase());
        return o;
      };
      // Acopla `b` a `a` por sus puertos (el mismo imán del editor) y enlaza.
      const dock = (a, ap, b, bp) => {
        const forward = L.ruleFor(a, ap, b, bp), rule = forward || L.ruleFor(b, bp, a, ap), pose = L.dockPose(b, bp, L.dockPort(a, ap), L.portDir(a, ap));
        Object.assign(b, { x: pose.x, y: pose.y, rotation: pose.rotation });
        const [owner, other] = forward ? [a, b] : [b, a];
        if (rule.key) (rule.owner === "to" ? other : owner)[rule.key] = rule.owner === "to" ? owner.id : other.id;
      };
      const node = (tipo, direccion) => ({ id: LadderProject.uid(), tipo, direccion, tag: p.tablaMapeo[direccion]?.nombre || direccion, presetMs: 1000 });
      const line = (name, items) => p.rungs.push({ id: LadderProject.uid(), comentario: name, elementos: items, ramaParalela: [] });
      add("label", "08 / MEZCLA DE COLORES", "", 60, 30, { width: 760, height: 36 });
      const tank = add("tank", "TK1 · Depósito de mezcla", "", 780, 170, { capacity: 100, level: 0, low: 50, high: 95, lowAddress: "%I0.4", highAddress: "%I0.5", reverseAddress: "%Q0.4", overflow: true });
      sym("%I0.4", "NIVEL_MEDIO"); sym("%I0.5", "NIVEL_ALTO"); sym("%Q0.4", "DESAGUE");
      const blue = add("water_source", "Líquido azul", "", 60, 130, { fluid: "blue", width: 170, height: 150 });
      const yellow = add("water_source", "Líquido amarillo", "", 60, 400, { fluid: "yellow", width: 170, height: 150 });
      const pumpB = add("pump", "B1 · Bomba azul", "%Q0.0", 0, 0, { rate: 12 }, "B1_AZUL");
      const pumpY = add("pump", "B2 · Bomba amarilla", "%Q0.1", 0, 0, { rate: 12 }, "B2_AMARILLO");
      dock(blue, "out", pumpB, "in"); dock(yellow, "out", pumpY, "in");
      pumpB.targetId = tank.id; pumpY.targetId = tank.id;
      const mixer = add("mixer", "M1 · Mezcladora", "%Q0.3", 0, 0, { mixTime: 5 }, "M1_MEZCLADORA");
      dock(tank, "top", mixer, "mount"); mixer.height = Math.round(tank.height * 0.78);
      const v = L.tankVessel(tank);
      const sensor = add("liquid_sensor", "QS1 · Detector de color", "%I0.6", tank.x - 120, tank.y + v.y + v.h * 0.55 - 42, { detectColor: L.FAMILY_SAMPLES.green }, "DETECTA_VERDE");
      dock(tank, "wallL", sensor, "mount");
      add("lamp", "H1 · Mezcla verde", "%Q0.5", 1060, 290, {}, "H1_VERDE");
      [["S1 · Azul", "%I0.0", "S1_AZUL"], ["S2 · Amarillo", "%I0.1", "S2_AMARILLO"], ["S3 · Mezclar", "%I0.2", "S3_MEZCLAR"], ["S4 · Desagüe", "%I0.3", "S4_DESAGUE"]].forEach(([label, a, name], i) => add("switch", label, a, 60 + i * 110, 600, {}, name));
      add("label", "Activa azul y amarillo: se llena en capas. Con S3 las paletas funden los colores y el detector avisa cuando es verde. S4 vacía por el piso.", "", 60, 735, { width: 1180, height: 34 });
      [["%I0.0", "%Q0.0"], ["%I0.1", "%Q0.1"], ["%I0.2", "%Q0.3"], ["%I0.3", "%Q0.4"], ["%I0.6", "%Q0.5"]].forEach(([i, q]) => line(p.tablaMapeo[q].nombre, [node("contacto_no", i), node("bobina", q)]));
      return p;
    }

    if (kind === "garage") {
      const p = make("elevator");
      p.nombre = "Puerta de garaje";
      const gate = p.plant.find((o) => o.type === "elevator");
      Object.assign(gate, {
        type: "garage",
        label: "G1 · Puerta de garaje",
        x: 430,
        y: 240,
        width: 430,
        height: 280,
        middleAddress: "",
        travel: 4,
      });
      p.plant
        .filter((o) => o.type === "button_no")
        .forEach((o, i) => {
          o.label = i ? "S2 · Cerrar (mantener)" : "S1 · Abrir (mantener)";
          o.x = 180;
          o.y = i ? 400 : 240;
        });
      const texts = p.plant.filter((o) => o.type === "label");
      texts[0].label = "04 / PUERTA DE GARAJE";
      texts[1].label =
        "Mantén Abrir o Cerrar. Los finales de carrera detienen la puerta.";
      const lamp = p.plant.find((o) => o.type === "lamp");
      lamp.label = "H1 · Puerta abierta";
      lamp.x = 940;
      p.rungs[2].elementos[0].direccion = "%I0.4";
      p.rungs[2].elementos[0].tag = "ABIERTA";
      p.rungs[2].comentario = "Indicación de puerta abierta";
      p.rungs[0].comentario = "Abrir hasta el final de carrera";
      p.rungs[1].comentario = "Cerrar hasta el final de carrera";
      for (const [a, name] of Object.entries({
        "%I0.0": "ABRIR",
        "%I0.1": "CERRAR",
        "%Q0.0": "ABRIR_PUERTA",
        "%Q0.1": "CERRAR_PUERTA",
      }))
        p.tablaMapeo[a].nombre = name;
      delete p.tablaMapeo["%I0.3"];
      p.tablaMapeo["%I0.2"].nombre = "CERRADA";
      p.tablaMapeo["%I0.4"].nombre = "ABIERTA";
      p.rungs.forEach((r) =>
        [...r.elementos, ...r.ramaParalela].forEach(
          (n) => (n.tag = p.tablaMapeo[n.direccion]?.nombre || n.tag),
        ),
      );
      return p;
    }

    const table = {};
    const symbol = (a, n) => {
      table[a] = {
        nombre: n,
        pin: null,
        tipo: a.startsWith("%I") ? "DI" : "DO",
        comentario: "",
      };
      return a;
    };
    const e = (type, a) => ({
      id: LadderProject.uid(),
      tipo: type,
      direccion: a,
      tag: table[a]?.nombre || a,
      presetMs: 1500,
    });
    const rung = (label, items, parallel = []) => ({
      id: LadderProject.uid(),
      comentario: label,
      elementos: items,
      ramaParalela: parallel,
    });
    const label = (text, x, y, width = 600) =>
      create("label", { label: text, x, y, width, height: 40 });
    let plant = [],
      rungs = [];
    if (kind === "tank") {
      symbol("%I0.0", "AUTO");
      symbol("%I0.1", "NIVEL_BAJO");
      symbol("%I0.2", "NIVEL_ALTO");
      symbol("%Q0.0", "BOMBA");
      symbol("%Q0.1", "VALVULA");
      symbol("%I0.0", "AUTOMATICO");
      symbol("%I0.1", "NIVEL_BAJO");
      symbol("%I0.2", "NIVEL_ALTO");
      symbol("%I0.3", "FALLO_TERMICO");
      symbol("%I0.4", "DERRAME");
      symbol("%Q0.0", "BOMBA");
      symbol("%Q0.1", "VALVULA_LLENADO");
      symbol("%Q0.2", "DESAGUE");
      symbol("%Q0.3", "ALARMA_AVERIA");

      const waterSource = create("water_source", {
        label: "RED · Suministro de red 4.5 bar",
        x: 100,
        y: 280,
        width: 140,
        height: 110,
      });
      const tank = create("tank", {
        label: "TK1 · Depósito de proceso 100 L",
        x: 770,
        y: 200,
        width: 240,
        height: 320,
        capacity: 100,
        level: 15,
        rate: 8,
        lowAddress: "%I0.1",
        highAddress: "%I0.2",
        reverseAddress: "%Q0.2",
      });
      const valve = create("valve", {
        label: "YV1 · Válvula de corte",
        x: 600,
        y: 290,
        address: "%Q0.1",
        targetId: tank.id,
      });
      const pipe = create("pipe", {
        label: "Línea de impulsión",
        x: 440,
        y: 290,
        width: 140,
        height: 90,
        targetId: valve.id,
      });
      const pump = create("pump", {
        label: "P1 · Bomba centrífuga 12 L/s",
        x: 270,
        y: 290,
        address: "%Q0.0",
        sourceId: waterSource.id,
        targetId: pipe.id,
        faultAddress: "%I0.3",
        rate: 12,
      });

      plant = [
        label("02 / CONTROL DE NIVEL Y PROTECCIÓN TÉRMICA", 65, 30, 950),
        label(
          "Fuente de agua conectada por tubería a bomba centrífuga y electroválvula. Llenado y vaciado automáticos.",
          65,
          65,
          1050,
        ),
        create("switch", {
          label: "S1 · Modo Automático",
          x: 90,
          y: 150,
          address: "%I0.0",
        }),
        waterSource,
        pump,
        pipe,
        valve,
        tank,
        create("lamp", {
          label: "H1 · Avería / Térmico",
          x: 1040,
          y: 270,
          address: "%Q0.3",
        }),
        label(
          "Activa Simular y el selector. El nivel alto inicia el vaciado; el bajo reinicia el llenado.",
          100,
          625,
          1000,
        ),
      ];

      rungs = [
        rung("Llenado hasta nivel alto", [
          e("contacto_no", "%I0.0"),
          e("contacto_nc", "%Q0.2"),
          e("contacto_nc", "%I0.2"),
          e("bobina", "%Q0.0"),
        ]),
        rung("Válvula de entrada", [
          e("contacto_no", "%Q0.0"),
          e("bobina", "%Q0.1"),
        ]),
        rung(
          "Vaciado con retención hasta nivel bajo",
          [
            e("contacto_no", "%I0.2"),
            e("contacto_no", "%I0.0"),
            e("contacto_no", "%I0.1"),
            e("bobina", "%Q0.2"),
          ],
          [e("contacto_no", "%Q0.2")],
        ),
      ];
    } else {
      symbol("%I0.0", "SUBIR");
      symbol("%I0.1", "BAJAR");
      symbol("%I0.2", "PLANTA_0");
      symbol("%I0.3", "PLANTA_1");
      symbol("%I0.4", "PLANTA_2");
      symbol("%Q0.0", "M_SUBIR");
      symbol("%Q0.1", "M_BAJAR");
      symbol("%Q0.2", "EN_PLANTA_1");

      plant = [
        label("03 / ELEVADOR DE TRES PLANTAS CON CABINA Y PISOS", 65, 30, 950),
        create("button_no", {
          label: "S1 · Subir (mantener)",
          x: 180,
          y: 220,
          address: "%I0.0",
        }),
        create("button_no", {
          label: "S2 · Bajar (mantener)",
          x: 180,
          y: 410,
          address: "%I0.1",
        }),
        create("elevator", {
          label: "E1 · Elevador 3P",
          x: 420,
          y: 120,
          width: 300,
          height: 480,
          address: "%Q0.0",
          reverseAddress: "%Q0.1",
          lowAddress: "%I0.2",
          middleAddress: "%I0.3",
          highAddress: "%I0.4",
          call0Address: "%I0.5",
          call1Address: "%I0.6",
          call2Address: "%I0.7",
          car0Address: "%I1.0",
          car1Address: "%I1.1",
          car2Address: "%I1.2",
          doorAddress: "%I1.3",
          travel: 6,
        }),
        create("lamp", {
          label: "H1 · Planta 1",
          x: 880,
          y: 300,
          address: "%Q0.2",
        }),
        label(
          "Haz clic en los botones de piso (P0, P1, P2) o dentro de la cabina. Finales de carrera limitan el recorrido.",
          100,
          630,
          1050,
        ),
      ];

      rungs = [
        rung("Subida limitada por final superior", [
          e("contacto_no", "%I0.0"),
          e("contacto_nc", "%I0.1"),
          e("contacto_nc", "%I0.4"),
          e("bobina", "%Q0.0"),
        ]),
        rung("Bajada limitada por final inferior", [
          e("contacto_no", "%I0.1"),
          e("contacto_nc", "%I0.0"),
          e("contacto_nc", "%I0.2"),
          e("bobina", "%Q0.1"),
        ]),
        rung("Indicación de piso intermedio", [
          e("contacto_no", "%I0.3"),
          e("bobina", "%Q0.2"),
        ]),
      ];
    }
    return {
      version: "3.1.0",
      nombre:
        kind === "tank" ? "Depósito y bombeo con protección" : "Elevador interactivo de 3 plantas",
      board: "uno",
      tablaMapeo: table,
      rungs,
      plant,
      background: "",
    };
  }
  root.LadderScenes = { make };
})(globalThis);
