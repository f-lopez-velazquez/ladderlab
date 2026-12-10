const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  BOARD_TARGETS,
  CLI_VERSION,
  cleanOutput,
  distribution,
} = require("../scripts/arduino-provisioner.cjs");

test("preparador Arduino usa destinos oficiales y variantes seguras", () => {
  assert.equal(CLI_VERSION, "1.5.1");
  assert.deepEqual(BOARD_TARGETS.uno.variants, ["arduino:avr:uno"]);
  assert.deepEqual(BOARD_TARGETS.nano.variants, [
    "arduino:avr:nano:cpu=atmega328",
    "arduino:avr:nano:cpu=atmega328old",
  ]);
  assert.equal(BOARD_TARGETS.mega.core, "arduino:avr");
  assert.equal(BOARD_TARGETS.leonardo.variants[0], "arduino:avr:leonardo");
  assert.equal(BOARD_TARGETS.esp32.core, "esp32:esp32");
  assert.match(BOARD_TARGETS.esp32.additionalUrl, /^https:\/\/espressif\.github\.io\//);
  assert.equal(BOARD_TARGETS.pico.variants[0], "arduino:mbed_rp2040:pico");
});

test("preparador selecciona el archivo correcto por sistema", () => {
  assert.equal(
    distribution("linux", "x64").filename,
    "arduino-cli_1.5.1_Linux_64bit.tar.gz",
  );
  assert.equal(
    distribution("darwin", "arm64").filename,
    "arduino-cli_1.5.1_macOS_ARM64.tar.gz",
  );
  assert.equal(
    distribution("win32", "x64").filename,
    "arduino-cli_1.5.1_Windows_64bit.zip",
  );
  assert.equal(distribution("win32", "x64").executable, "arduino-cli.exe");
  assert.throws(() => distribution("freebsd", "x64"), /no ofrece/);
});

test("preparador limpia colores, rutas privadas y limita el detalle", () => {
  const output = cleanOutput(
    "\u001b[31mError\u001b[0m /tmp/codego-industrial/arduino/config " +
      "x".repeat(4000),
  );
  assert.doesNotMatch(output, /\u001b/);
  assert.doesNotMatch(output, /\/tmp\/codego-industrial/);
  assert.ok(output.length <= 3000);
});
