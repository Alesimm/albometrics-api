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

  // actualiza plantel y partidos en segundo plano; si la fuente falla el servidor sigue con lo que tiene
  if (ENV.SYNC_EXTERNO === "on") {
    const { sincronizar } = await import("./services/clubService.js");
    sincronizar()
      .then((r) => console.log(`[sync] plantel: +${r.plantel.creados} / ~${r.plantel.actualizados} | partidos: +${r.partidos.creados} / ~${r.partidos.actualizados}`))
      .catch((error) => console.warn(`[sync] no se pudo sincronizar con la fuente externa: ${error.message}`));
  }

  // render envia SIGTERM al reiniciar: cerramos ordenadamente
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
} catch (error) {
  console.error(`[albometrics-api] no se pudo iniciar: ${error.message}`);
  process.exit(1);
}
