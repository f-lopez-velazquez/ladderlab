// Test-only serial adapter; no USB devices are opened by integration tests.
const { EventEmitter } = require("node:events");
class SerialPort extends EventEmitter {
  static async list() {
    return [
      {
        path: "/mock/CH340",
        manufacturer: "USB-SERIAL CH340",
        vendorId: "1a86",
        productId: "7523",
      },
    ];
  }
  constructor(options) {
    super();
    this.options = options;
    this.isOpen = false;
    this.modes = {};
    this.bits = {};
  }
  open(callback) {
    this.isOpen = true;
    setImmediate(() => callback());
  }
  write(bytes, callback) {
    if (bytes[0] === 0xf4) this.modes[bytes[1]] = bytes[2];
    if ((bytes[0] & 0xf0) === 0x90)
      this.bits[bytes[0] & 15] = bytes[1] | (bytes[2] << 7);
    if (bytes[0] === 0xf0 && bytes[1] === 0x6d) {
      const pin = bytes[2];
      setImmediate(() =>
        this.emit(
          "data",
          Buffer.from([
            0xf0,
            0x6e,
            pin,
            this.modes[pin] || 0,
            (this.bits[pin >> 3] >> (pin & 7)) & 1,
            0xf7,
          ]),
        ),
      );
    }
    if (bytes[0] === 0xf9)
      setImmediate(() => this.emit("data", Buffer.from([0xf9, 2, 5])));
    if (bytes[0] === 0xf0 && bytes[1] === 0x6b)
      setImmediate(() =>
        this.emit(
          "data",
          Buffer.from([
            0xf0,
            0x6c,
            ...Array.from({ length: global.__mockBridgePrepared ? 20 : 14 }, () => [
              0, 1, 1, 1, 11, 1, 0x7f,
            ]).flat(),
            0xf7,
          ]),
        ),
      );
    if ((bytes[0] & 0xf0) === 0x90)
      process.stdout.write("PIN_WRITE " + JSON.stringify([...bytes]) + "\n");
    if (bytes[0] === 0xd0 && bytes[1] === 1)
      setImmediate(() => this.emit("data", Buffer.from([0x90, 4, 0])));
    callback?.();
  }
  drain(callback) {
    callback();
  }
  close(callback) {
    this.isOpen = false;
    this.emit("close");
    callback?.();
  }
}
require.cache[require.resolve("serialport")] = { exports: { SerialPort } };
