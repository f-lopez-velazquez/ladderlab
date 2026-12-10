#!/usr/bin/env sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo 'Instala Node.js 20 o posterior desde https://nodejs.org y vuelve a ejecutar este archivo.'
  exit 1
fi
if ! node -e 'if(Number(process.versions.node.split(".")[0])<20)process.exit(1)'; then
  echo 'Se requiere Node.js 20 o posterior.'
  exit 1
fi
if ! node -e 'require("serialport"); require("express"); require("socket.io")' >/dev/null 2>&1; then
  npm ci
fi
echo 'Abre http://localhost:3000 en tu navegador. Para terminar, pulsa Ctrl+C.'
exec node server.js
