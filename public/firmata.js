(function (root) {
  "use strict";
  const schema = typeof module !== "undefined" && module.exports
    ? require("./project") : root.LadderProject;
  // Shared binary Firmata codec for Web Serial and the desktop agent.
  class FirmataSession {
    constructor(write, onInput = () => {}, onReady = () => {}) {
      this.write = write;
      this.onInput = onInput;
      this.onReady = onReady;
      this.mapping = {};
      this.ports = {};
      this.pending = [];
      this.command = null;
      this.sysex = false;
      this.ready = false;
      this.sysexBytes = [];
      this.capabilities = null;
      this.versionReceived = false;
      this.lastReply = 0;
      this.replyCount = 0;
      this.pinStates = {};
      this.waiters = new Set();
      this.textBuffer = "";
      this.board = "";
      this.firmware = null;
    }
    query() {
      this.write([0xf9]);
      this.write([0xf0, 0x6b, 0xf7]);
      this.write([0xf0, 0x79, 0xf7]);
    }
    checkReady() {
      if (!this.ready && this.versionReceived && this.capabilities) {
        this.ready = true;
        this.onReady();
      }
    }
    receive(bytes) {
      for (const byte of bytes) {
        if (!this.ready) {
          this.textBuffer = (this.textBuffer + String.fromCharCode(byte)).slice(
            -96,
          );
          const match = this.textBuffer.match(
            /LADDERLAB_PROGRAM:([0-9a-f]{8})[\r\n]/,
          );
          if (match) {
            this.autonomous = match[1];
            this.onAutonomous?.(match[1]);
            this.textBuffer = "";
          }
        }
        if (byte === 0xf0) {
          this.sysex = true;
          this.sysexBytes = [];
          this.command = null;
          continue;
        }
        if (byte === 0xf7) {
          if(this.sysex)this.onSysex?.(this.sysexBytes.slice());
          if (this.sysex && this.sysexBytes[0] === 0x79 && this.sysexBytes.length >= 3) {
            const [, major, minor, ...chars] = this.sysexBytes;
            let name = "";
            for (let i = 0; i + 1 < chars.length; i += 2)
              name += String.fromCharCode(chars[i] | (chars[i + 1] << 7));
            this.firmware = { name, version: `${major}.${minor}` };
          }
          if (
            this.sysex &&
            this.sysexBytes[0] === 0x6e &&
            this.sysexBytes.length >= 4
          ) {
            const [, pin, mode, ...parts] = this.sysexBytes;
            this.lastReply = Date.now();
            this.pinStates[pin] = {
              mode,
              value: parts.reduce((n, v, i) => n + v * 2 ** (7 * i), 0),
              at: this.lastReply,
            };
            for (const notify of this.waiters) notify();
          }
          if (this.sysex && this.sysexBytes[0] === 0x6c) {
            const pins = [];
            let modes = [],
              valid = true;
            for (let i = 1; i < this.sysexBytes.length; i++) {
              const mode = this.sysexBytes[i];
              if (mode === 0x7f) {
                pins.push(modes);
                modes = [];
              } else if (
                i + 1 < this.sysexBytes.length &&
                this.sysexBytes[i + 1] !== 0x7f
              ) {
                modes.push(mode);
                i++;
              } else {
                valid = false;
                break;
              }
            }
            if (valid && pins.length && this.sysexBytes.at(-1) === 0x7f) {
              this.capabilities = pins;
              this.checkReady();
            }
          }
          this.sysex = false;
          this.sysexBytes = [];
          continue;
        }
        if (this.sysex) {
          if (this.sysexBytes.length < 4096) this.sysexBytes.push(byte);
          continue;
        }
        if (byte & 0x80) {
          this.command = byte;
          this.pending = [];
          continue;
        }
        if (this.command === null) continue;
        this.pending.push(byte);
        if (this.pending.length !== 2) continue;
        if (this.command === 0xf9 && this.pending[0] >= 2) {
          this.versionReceived = true;
          this.version = this.pending.join(".");
          this.replyCount++;
          this.lastReply = Date.now();
          this.checkReady();
          for (const notify of this.waiters) notify();
        } else if ((this.command & 0xf0) === 0x90) {
          const port = this.command & 0x0f,
            bits = this.pending[0] | (this.pending[1] << 7);
          for (const [address, symbol] of Object.entries(this.mapping)) {
            if (
              address.startsWith("%I") &&
              symbol.pin != null &&
              this.mode(address, symbol) !== 2 &&
              symbol.pin >> 3 === port
            )
              this.input(
                address,
                symbol,
                Boolean(bits & (1 << (symbol.pin & 7))),
              );
          }
        } else if ((this.command & 0xf0) === 0xe0) {
          // Firmata reports analog channels as 10-bit values. Nano A6/A7
          // are analog-only, so expose them to Ladder as BOOL using the
          // configured threshold while preserving the raw value in feedback.
          const channel = this.command & 0x0f,
            value = this.pending[0] | (this.pending[1] << 7);
          for (const [address, symbol] of Object.entries(this.mapping)) {
            if (
              address.startsWith("%I") &&
              symbol.pin != null &&
              this.analogChannel(symbol) === channel
            ) {
              const threshold = Number.isFinite(Number(symbol.threshold))
                ? Math.max(1, Math.min(1022, Number(symbol.threshold)))
                : 512;
              this.input(address, symbol, value >= threshold, {
                rawValue: value,
                mode: 2,
              });
            }
          }
        }
        this.command = null;
        this.pending = [];
      }
    }
    async verify(timeout = 2200) {
      const expected = Object.entries(this.mapping).filter(
        ([a, s]) => /^%[IQ]/.test(a) && s.pin != null,
      );
      const replies = this.replyCount;
      const since = Date.now();
      for (const [, s] of expected) delete this.pinStates[s.pin];
      return new Promise((resolve, reject) => {
        const finish = () => {
          if (!expected.length && this.replyCount === replies) return;
          if (!expected.every(([, s]) => this.pinStates[s.pin]?.at >= since))
            return;
          clearTimeout(timer);
          this.waiters.delete(finish);
          const bad = expected.find(
            ([a, s]) => this.pinStates[s.pin].mode !== this.mode(a, s),
          );
          if (bad)
            reject(
              new Error(
                `El firmware no confirmó el modo de ${this.pinLabel(bad[1].pin)} (${bad[0]}). Revisa el perfil y vuelve a verificar.`,
              ),
            );
          else
            resolve({
              pins: expected.length,
              version: this.version,
              firmware: this.firmware,
              states: { ...this.pinStates },
            });
        };
        const timer = setTimeout(() => {
          this.waiters.delete(finish);
          reject(
            new Error(
              "El firmware no confirmó los pines. Actualiza Firmata: necesita PIN_STATE_QUERY.",
            ),
          );
        }, timeout);
        this.waiters.add(finish);
        if (!expected.length) this.query();
        for (const [, s] of expected) this.write([0xf0, 0x6d, s.pin, 0xf7]);
      });
    }
    async repair(mapping, options = {}, boardId = this.board) {
      const attempts = Math.max(1, Math.min(3, Number(options.attempts) || 3)),
        timeout = Math.max(50, Number(options.timeout) || 2200);
      let lastError;
      for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
          this.configure(mapping, boardId);
          const result = await this.verify(timeout);
          return {
            ...result,
            recovery: {
              attempts: attempt,
              corrected: attempt > 1,
            },
          };
        } catch (error) {
          lastError = error;
          this.stop();
          if (error.code === "FIRMWARE_PIN_UNSUPPORTED" || /no admite|no está disponible|pull-up/i.test(error.message))
            throw error;
          if (attempt < attempts) {
            this.query();
            await new Promise((resolve) => setTimeout(resolve, 120 * attempt));
          }
        }
      }
      throw lastError;
    }
    mode(address, symbol, boardId = this.board) {
      if (address.startsWith("%I") && this.analogChannel(symbol, boardId) >= 0)
        return 2;
      return address.startsWith("%Q")
        ? 1
        : schema.inputWiring(symbol.wiring).pullup
          ? 11
          : 0;
    }
    analogChannel(symbol, boardId = this.board) {
      if (symbol?.pin == null) return -1;
      // The only analog-only Arduino pins currently exposed by the profiles
      // are Nano A6/A7 (digital Firmata numbers 20/21).
      if (
        (boardId === "nano" || symbol.analogOnly) &&
        symbol.pin >= 20 &&
        symbol.pin <= 21
      )
        return symbol.pin - 14;
      if (!symbol.analogOnly) return -1;
      return -1;
    }
    input(address, symbol, raw, report = {}) {
      this.lastReply = Date.now();
      const logical = schema.inputWiring(symbol.wiring).activeLow
        ? !raw
        : raw;
      this.onInput(address, logical, {
        raw,
        ...(report.rawValue == null ? {} : { rawValue: report.rawValue }),
        ...(report.mode == null ? {} : { mode: report.mode }),
        at: this.lastReply,
      });
    }
    pinLabel(pin, board = this.board) {
      const label = schema?.BOARDS[board] ? schema.pinLabel(board, pin) : `D${pin}`;
      return label.startsWith("A") ? `${label} (D${pin})` : label;
    }
    checkMapping(mapping, boardId = this.board) {
      if(this.firmware?.name?.startsWith('CodeGONode-'))throw new Error('Esta placa está preparada como secundaria I²C. Conecta por USB sólo la principal, o prepárala de nuevo para USB independiente.');
      const requestedBoard = typeof boardId === "string" ? boardId : "";
      const unsupported = [];
      for (const [address, symbol] of Object.entries(mapping)) {
        if (symbol.pin == null || !/^%[IQ]/.test(address)) continue;
        const mode = this.mode(address, symbol, requestedBoard);
        if (this.capabilities && !this.capabilities[symbol.pin]?.includes(mode))
          unsupported.push({ address, pin: symbol.pin, label: this.pinLabel(symbol.pin, requestedBoard), mode,
            supportedModes: this.capabilities[symbol.pin] || [] });
      }
      if (unsupported.length) {
        const modes = { 0: "entrada", 1: "salida", 2: "entrada analógica", 11: "entrada con pull-up" };
        const details = unsupported.map((p) => `${p.label} como ${modes[p.mode]} (${p.address})`).join(", ");
        const error = new Error(`El firmware conectado no admite ${details}. El perfil seleccionado es ${schema?.BOARDS[requestedBoard]?.name || requestedBoard || "sin especificar"}; no se aplicó este mapeo.`);
        error.code = "FIRMWARE_PIN_UNSUPPORTED";
        error.details = { board: requestedBoard, firmware: this.firmware, unsupported };
        throw error;
      }
    }
    configure(mapping, boardId = this.board) {
      const requestedBoard = typeof boardId === "string" ? boardId : "";
      this.checkMapping(mapping, requestedBoard);
      this.stop();
      for (const [address, symbol] of Object.entries(this.mapping))
        if (/^%[IQ]/.test(address) && symbol.pin != null && this.mode(address, symbol) !== 2)
          this.write([0xf4, symbol.pin, 0]);
      this.board = requestedBoard;
      this.mapping = JSON.parse(JSON.stringify(mapping));
      this.pinStates = {};
      this.ports = {};
      const reports = new Set(),
        analogReports = new Set();
      for (const [address, symbol] of Object.entries(mapping)) {
        if (symbol.pin == null || !/^%[IQ]/.test(address)) continue;
        const mode = this.mode(address, symbol, this.board);
        this.write([0xf4, symbol.pin, mode]);
        if (address.startsWith("%I") && mode === 2)
          analogReports.add(this.analogChannel(symbol, this.board));
        else if (address.startsWith("%I")) reports.add(symbol.pin >> 3);
        else this.output(symbol.pin, false);
      }
      for (let port = 0; port < 16; port++)
        this.write([0xd0 | port, reports.has(port) ? 1 : 0]);
      for (let channel = 0; channel < 16; channel++)
        this.write([0xc0 | channel, analogReports.has(channel) ? 1 : 0]);
    }
    output(pin, value) {
      const port = pin >> 3,
        bit = 1 << (pin & 7);
      this.ports[port] = value
        ? (this.ports[port] || 0) | bit
        : (this.ports[port] || 0) & ~bit;
      this.write([
        0x90 | port,
        this.ports[port] & 0x7f,
        (this.ports[port] >> 7) & 0x7f,
      ]);
    }
    outputs(values) {
      // Commit the complete output image once per port. Sending one message
      // per coil exposed intermediate combinations (e.g. both traffic lights).
      const ports = {};
      for (const [address, symbol] of Object.entries(this.mapping))
        if (address.startsWith("%Q") && symbol.pin != null) {
          const port = symbol.pin >> 3;
          ports[port] = (ports[port] || 0) | (values[address] ? 1 << (symbol.pin & 7) : 0);
        }
      for (const [port, bits] of Object.entries(ports)) {
        this.ports[port] = bits;
        this.write([0x90 | Number(port), bits & 0x7f, (bits >> 7) & 0x7f]);
      }
    }
    stop() {
      this.outputs({});
    }
  }
  if (typeof module !== "undefined" && module.exports)
    module.exports = { FirmataSession };
  else root.FirmataSession = FirmataSession;
})(globalThis);
