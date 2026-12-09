// punto de entrada del servidor albometrics.
// valida la configuracion, prepara la base de datos (tablas + datos base + admin inicial) y levanta express.
// si la configuracion es invalida (ej. falta JWT_SECRET en produccion) termina con codigo 1 y un mensaje claro.

try {
  const { ENV } = await import("./config/env.js");
  const { inicializarBase } = await import("./database/seed.js");
  const { crearApp } = await import("./app.js");

  await inicializarBase();

  const server = crearApp().listen(ENV.PORT, () => {
    console.log(`[albometrics-api] escuchando en el puerto ${ENV.PORT} (${ENV.NODE_ENV})`);
  });

  // render envia SIGTERM al reiniciar: cerramos ordenadamente
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
} catch (error) {
  console.error(`[albometrics-api] no se pudo iniciar: ${error.message}`);
  process.exit(1);
}
