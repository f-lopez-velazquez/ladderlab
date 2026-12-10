const os = require("node:os");
async function main() {
  console.log(
    `LadderLab · diagnóstico USB\nSistema: ${os.platform()} ${os.arch()}\nNode: ${process.version}`,
  );
  try {
    const { SerialPort } = require("serialport");
    const ports = await SerialPort.list();
    console.log(`\nPuertos encontrados: ${ports.length}`);
    for (const p of ports)
      console.log(
        `${p.path} | ${p.manufacturer || "Fabricante no informado"} | VID ${p.vendorId || "—"} PID ${p.productId || "—"}`,
      );
    if (!ports.length)
      console.log(
        "Comprueba el cable de datos USB, el controlador del adaptador y los permisos del sistema.",
      );
    console.log(
      "\nEste diagnóstico no abre puertos ni modifica la placa. Desde CodeGO puedes seleccionar el puerto y usar Preparar / reparar placa sin abrir Arduino IDE.",
    );
  } catch (error) {
    console.error(
      `No se pudo consultar USB: ${error.message}\nEjecuta npm install en este equipo. Se necesita Node.js 20 o posterior y soporte de SerialPort para la plataforma.`,
    );
    process.exitCode = 1;
  }
}
main();
