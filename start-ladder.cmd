@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto missing
where npm >nul 2>nul
if errorlevel 1 goto missing
node -e "if(Number(process.versions.node.split('.')[0])<20)process.exit(1)"
if errorlevel 1 goto missing
node -e "require('serialport');require('express');require('socket.io')" >nul 2>nul
if errorlevel 1 (
  call npm ci
  if errorlevel 1 goto failed
)
echo Abre http://localhost:3000 en tu navegador. Para terminar, pulsa Ctrl+C.
node server.js
goto end
:missing
echo Instala Node.js 20 o posterior desde https://nodejs.org y vuelve a ejecutar este archivo.
goto end
:failed
echo No se pudieron instalar las dependencias. Revisa la conexion y los mensajes anteriores.
:end
pause
