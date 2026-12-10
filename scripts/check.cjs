const { spawnSync } = require("node:child_process");
const { readdirSync } = require("node:fs");
for (const file of [
  "server.js",
  ...readdirSync("scripts")
    .filter((f) => f.endsWith(".cjs"))
    .map((f) => "scripts/" + f),
  ...readdirSync("public")
    .filter((f) => f.endsWith(".js"))
    .map((f) => "public/" + f),
]) {
  const result = spawnSync(process.execPath, ["--check", file], {
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log("Sintaxis correcta.");
