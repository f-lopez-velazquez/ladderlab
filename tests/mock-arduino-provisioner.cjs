// Test-only provisioning adapter; never downloads tools or flashes hardware.
const path = require("node:path");
const modulePath = path.join(
  __dirname,
  "..",
  "scripts",
  "arduino-provisioner.cjs",
);
require.cache[require.resolve(modulePath)] = {
  exports: {
    provision: async ({ board, onProgress }) => {
      global.__mockBridgePrepared = true;
      onProgress({
        phase: "compile",
        message: "Compilando puente de prueba…",
        percent: 64,
      });
      return {
        cliVersion: "test",
        core: "arduino:avr",
        fqbn: `test:${board}`,
      };
    },
  },
};
