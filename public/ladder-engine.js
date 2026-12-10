/**
 * ============================================================================
 * LADDER ENGINE PRO - MOTOR DETERMINISTA DE EJECUCIÓN PLC
 * Ciclo de escaneo cíclico (Scan Cycle), resolución de ramas serie/paralelo,
 * temporizadores TON/TOF, biestables Set/Reset y tabla de símbolos I/Q/M/T.
 * ============================================================================
 */

const timerKey = (address) => {
  const canonical = /^T([1-8])\.([0-7])$/.exec(address || "");
  if (canonical) return address;
  const legacyDotted = /^T0\.([0-7])$/.exec(address || "");
  if (legacyDotted) return `T1.${legacyDotted[1]}`;
  const legacy = /^T(0|[1-9]\d*)$/.exec(address || "");
  const index = legacy ? Number(legacy[1]) : -1;
  return index >= 0 && index < 64
    ? `T${Math.floor(index / 8) + 1}.${index % 8}`
    : address;
};
const engineSchema = typeof module !== "undefined" && module.exports
  ? require("./project") : globalThis.LadderProject;

class LadderEngine {
  constructor() {
    // Tablas de memoria del autómata programable
    this.entradas = {}; // %I0.0 .. %I0.7
    this.salidas = {}; // %Q0.0 .. %Q0.7
    this.memorias = {}; // %M0.0 .. %M7.7
    this.temporizadores = {}; // T1.0 .. T8.7
    this.contadores = {}; // C0 .. C63

    // Mapeo físico de pines Arduino
    this.tablaMapeo = {
      "%I0.0": {
        pin: 2,
        nombre: "S1_MARCHA",
        tipo: "DI",
        wiring: "pullup-low",
        estado: false,
        comentario: "Pulsador NA Marcha",
      },
      "%I0.1": {
        pin: 3,
        nombre: "S2_PARO",
        tipo: "DI",
        wiring: "pullup-low",
        estado: false,
        comentario: "Pulsador NC Paro",
      },
      "%I0.2": {
        pin: 4,
        nombre: "FC1_SENSOR",
        tipo: "DI",
        wiring: "pullup-low",
        estado: false,
        comentario: "Final de Carrera",
      },
      "%Q0.0": {
        pin: 13,
        nombre: "KM1_MOTOR",
        tipo: "DO",
        estado: false,
        comentario: "Contactor Motor M1",
      },
      "%Q0.1": {
        pin: 12,
        nombre: "H1_PILOTO",
        tipo: "DO",
        estado: false,
        comentario: "Lámpara de Marcha",
      },
      "%Q0.2": {
        pin: 11,
        nombre: "H2_ALARMA",
        tipo: "DO",
        estado: false,
        comentario: "Lámpara de Falla",
      },
    };

    // Inicializar memoria
    this.inicializarMemoria();

    // Lista de Rungs (Peldaños) del programa activo
    this.rungs = [];
    this.cargarProgramaPorDefecto();

    // Métricas del ciclo de escaneo PLC
    this.ultimoTiempoEscaneo = 0;
    this.enEjecucion = true;
    this.tiempoInicio = Date.now();
  }

  inicializarMemoria() {
    this.entradas = {};
    this.salidas = {};
    this.memorias = {};
    this.temporizadores = {};
    this.contadores = {};
    for (let byte = 0; byte < 16; byte++) {
      for (let bit = 0; bit < 8; bit++) {
        this.entradas[`%I${byte}.${bit}`] = false;
        this.salidas[`%Q${byte}.${bit}`] = false;
        this.memorias[`%M${byte}.${bit}`] = false;
      }
    }
    for (let i = 0; i < 64; i++) {
      this.contadores[`C${i}`] = {
        valor: 0,
        completado: false,
        prev: false,
        initialized: false,
      };
    }
    for (let i = 0; i < 64; i++) {
      this.temporizadores[`T${Math.floor(i / 8) + 1}.${i % 8}`] = {
        entrada: false,
        activo: false,
        completado: false,
        prev: false,
        tiempoInicio: 0,
        presetMs: 3000,
        acumuladoMs: 0,
      };
    }
  }

  /**
   * Programa por defecto: Arranque y Paro con Autoenclavamiento + Piloto
   */
  cargarProgramaPorDefecto() {
    this.rungs = [
      {
        id: "rung-0",
        comentario: "Arranque y paro · enclavamiento del motor",
        elementos: [
          {
            id: "elem-s1",
            tipo: "contacto_no",
            direccion: "%I0.0",
            tag: "S1_MARCHA",
            descripcion: "Pulsador Marcha (Pin 2)",
          },
          {
            id: "elem-s2",
            tipo: "contacto_nc",
            direccion: "%I0.1",
            tag: "S2_PARO",
            descripcion: "Pulsador Paro (Pin 3)",
          },
          {
            id: "elem-km1",
            tipo: "bobina",
            direccion: "%Q0.0",
            tag: "KM1_MOTOR",
            descripcion: "Bobina Motor M1 (Pin 13)",
          },
        ],
        // Rama paralela para enclavamiento (OR de KM1 sobre S1)
        ramaParalela: [
          {
            id: "elem-km1-aux",
            tipo: "contacto_no",
            direccion: "%Q0.0",
            tag: "KM1_MOTOR",
            descripcion: "Contacto Auxiliar de Enclavamiento",
          },
        ],
      },
      {
        id: "rung-1",
        comentario: "Señalización de marcha",
        elementos: [
          {
            id: "elem-km1-piloto",
            tipo: "contacto_no",
            direccion: "%Q0.0",
            tag: "KM1_MOTOR",
            descripcion: "Contacto de mando para H1",
          },
          {
            id: "elem-h1",
            tipo: "bobina",
            direccion: "%Q0.1",
            tag: "H1_PILOTO",
            descripcion: "Piloto Luminoso Marcha",
          },
        ],
        ramaParalela: [],
      },
    ];
  }

  /**
   * Obtener valor booleano de cualquier dirección de memoria
   */
  leerValor(direccion) {
    if (direccion.startsWith("%I")) return Boolean(this.entradas[direccion]);
    if (direccion.startsWith("%Q")) return Boolean(this.salidas[direccion]);
    if (direccion.startsWith("%M")) return Boolean(this.memorias[direccion]);
    if (direccion.startsWith("T"))
      return Boolean(this.temporizadores[timerKey(direccion)]?.completado);
    if (direccion.startsWith("C"))
      return Boolean(this.contadores[direccion]?.completado);
    return false;
  }

  /**
   * Escribir valor booleano en una dirección de memoria
   */
  escribirValor(direccion, valor) {
    const valBool = Boolean(valor);
    if (direccion.startsWith("%I")) this.entradas[direccion] = valBool;
    else if (direccion.startsWith("%Q")) this.salidas[direccion] = valBool;
    else if (direccion.startsWith("%M")) this.memorias[direccion] = valBool;

    // Sincronizar en tabla de mapeo si existe
    if (this.tablaMapeo[direccion]) {
      this.tablaMapeo[direccion].estado = valBool;
    }
  }

  /**
   * Ejecuta un ciclo de escaneo PLC determinista
   * 1. Lectura de imagen de entradas
   * 2. Evaluación lógica peldaño a peldaño
   * 3. Actualización de imagen de salidas
   */
  ejecutarCiclo(ahora = performance.now()) {
    const tInicio = performance.now();
    this.trace = { L: true };
    this.inputTrace = {};

    this.rungs.forEach((rung) => {
      if (rung.connections) {
        const cache = new Map([["L", true]]), { ordered, inputs } = engineSchema.graphPlan(rung);
        for (const e of ordered) {
          const id = e.id;
          const flow = inputs.get(id).some(parent => cache.get(parent));
          let value = flow;
          if (e) {
            if (e.tipo.startsWith("contacto"))
              value = flow && this.evaluarElemento(e);
            else {
              this.inputTrace[e.id] = flow;
              this.aplicarSalida(e, flow, ahora);
              // Los bloques funcionales propagan Q. Las bobinas terminan el
              // peldaño y su flujo de salida sigue la condición de entrada;
              // SET puede conservar el bit aunque ya no exista flujo.
              value =
                e.tipo.startsWith("temporizador") ||
                e.tipo.startsWith("contador")
                  ? this.leerValor(e.direccion)
                  : flow;
            }
          }
          cache.set(id, value);
          this.trace[id] = value;
        }
        return;
      }
      let flow = true;
      rung.elementos.forEach((element, index) => {
        if (element.tipo.startsWith("contacto")) {
          let conducts = this.evaluarElemento(element);
          if (index === 0 && rung.ramaParalela?.length) {
            conducts ||= rung.ramaParalela.every((e) =>
              this.evaluarElemento(e),
            );
          }
          flow = flow && conducts;
        } else {
          this.inputTrace[element.id] = flow;
          this.aplicarSalida(element, flow, ahora);
          flow =
            element.tipo.startsWith("temporizador") ||
            element.tipo.startsWith("contador")
              ? this.leerValor(element.direccion)
              : flow;
        }
      });
    });

    this.ultimoTiempoEscaneo =
      Math.round((performance.now() - tInicio) * 100) / 100;
    return {
      motorActivo: this.salidas["%Q0.0"] === true,
      scanTimeMs: this.ultimoTiempoEscaneo,
      salidas: { ...this.salidas },
      entradas: { ...this.entradas },
    };
  }

  evaluarElemento(elemento) {
    const estadoLogico = this.leerValor(elemento.direccion);
    if (elemento.tipo === "contacto_no") {
      return estadoLogico === true;
    }
    if (elemento.tipo === "contacto_nc") {
      return estadoLogico === false; // Conduce cuando la entrada es 0
    }
    return false;
  }

  aplicarSalida(elemento, conduccion, ahora = performance.now()) {
    if (elemento.tipo === "bobina")
      this.escribirValor(elemento.direccion, conduccion);
    else if (elemento.tipo === "bobina_set" && conduccion)
      this.escribirValor(elemento.direccion, true);
    else if (elemento.tipo === "bobina_reset" && conduccion)
      this.escribirValor(elemento.direccion, false);
    else if (elemento.tipo.startsWith("contador")) {
      const c = this.contadores[elemento.direccion];
      if (!c) return;
      const down = elemento.tipo === "contador_ctd",
        preset = elemento.presetCount ?? 5;
      if (!c.initialized) {
        c.valor = down ? preset : 0;
        c.initialized = true;
      }
      if (elemento.resetAddress && this.leerValor(elemento.resetAddress))
        c.valor = down ? preset : 0;
      else if (conduccion && !c.prev)
        c.valor = Math.max(0, Math.min(65535, c.valor + (down ? -1 : 1)));
      c.prev = conduccion;
      c.completado = down ? c.valor === 0 : c.valor >= preset;
    } else if (elemento.tipo.startsWith("temporizador")) {
      const timer = this.temporizadores[timerKey(elemento.direccion)];
      if (!timer) return;
      const input = Boolean(conduccion),
        preset = elemento.presetMs ?? 3000,
        elapsed = () =>
          Math.min(preset, Math.max(0, ahora - timer.tiempoInicio));
      timer.entrada = input;
      timer.presetMs = preset;
      if (elemento.tipo === "temporizador_ton") {
        if (!input) {
          timer.activo = false;
          timer.completado = false;
          timer.acumuladoMs = 0;
        } else {
          if (!timer.activo) timer.tiempoInicio = ahora;
          timer.activo = true;
          timer.acumuladoMs = elapsed();
          timer.completado = timer.acumuladoMs >= preset;
        }
      } else if (elemento.tipo === "temporizador_tp") {
        if (input && !timer.prev && !timer.activo) {
          timer.activo = true;
          timer.tiempoInicio = ahora;
        }
        if (timer.activo) {
          timer.acumuladoMs = elapsed();
          if (timer.acumuladoMs >= preset) timer.activo = false;
        }
        timer.completado = timer.activo;
        timer.prev = input;
        if (!input && !timer.activo) timer.acumuladoMs = 0;
      } else {
        if (input) {
          timer.completado = true;
          timer.activo = false;
          timer.acumuladoMs = 0;
        } else if (timer.completado) {
          if (!timer.activo) {
            timer.tiempoInicio = ahora;
            timer.activo = true;
          }
          timer.acumuladoMs = elapsed();
          if (timer.acumuladoMs >= preset) {
            timer.completado = false;
            timer.activo = false;
          }
        }
      }
    }
  }

  detener() {
    this.trace = {};
    this.inputTrace = {};
    this.inicializarMemoria();
    for (const item of Object.values(this.tablaMapeo)) item.estado = false;
    this.enEjecucion = false;
  }

  /**
   * Forzar entrada digital (simulación o hardware)
   */
  forzarEntrada(direccion, valor) {
    this.escribirValor(direccion, valor);
  }

  /**
   * Agregar un nuevo Rung
   */
  agregarRung(comentario = "Nuevo Peldaño") {
    const nuevoId = `rung-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.rungs.push({
      id: nuevoId,
      comentario,
      elementos: [
        {
          id: `elem-${Date.now()}-1`,
          tipo: "contacto_no",
          direccion: "%I0.0",
          tag: "IN",
          descripcion: "Contacto NA",
        },
        {
          id: `elem-${Date.now()}-2`,
          tipo: "bobina",
          direccion: "%Q0.0",
          tag: "OUT",
          descripcion: "Bobina",
        },
      ],
      ramaParalela: [],
    });
  }

  /**
   * Eliminar un Rung por índice
   */
  eliminarRung(indice) {
    if (indice >= 0 && indice < this.rungs.length) {
      this.rungs.splice(indice, 1);
    }
  }

  /**
   * Exportar programa a JSON
   */
  exportarJSON() {
    return JSON.stringify(
      {
        version: "2.0.0",
        tablaMapeo: this.tablaMapeo,
        rungs: this.rungs,
      },
      null,
      2,
    );
  }

  /**
   * Cargar programa desde JSON
   */
  cargarJSON(jsonString) {
    try {
      const schema =
        typeof module !== "undefined" && module.exports
          ? require("./project.js")
          : window.LadderProject;
      const datos = schema.normalizeProject(
        typeof jsonString === "string" ? JSON.parse(jsonString) : jsonString,
      );
      this.detener();
      this.rungs = datos.rungs;
      this.tablaMapeo = datos.tablaMapeo;
      return true;
    } catch (e) {
      console.error("Error al cargar programa Ladder JSON:", e);
    }
    return false;
  }
}

// Exportación modular para navegador y compatibilidad Node.js
if (typeof module !== "undefined" && module.exports) {
  module.exports = { LadderEngine };
}
if (typeof window !== "undefined") {
  window.LadderEngine = LadderEngine;
}
