// construye la aplicacion express con todas las capas de seguridad.
// orden: helmet -> cors (lista blanca) -> health -> limite general -> json (100kb) -> rutas -> 404 -> errores.
// crearApp recibe opciones para que las pruebas usen limites bajos u otros origenes permitidos.

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { ENV } from "./config/env.js";
import { crearLimitadores } from "./middlewares/limitadores.js";
import { rutaNoEncontrada, manejadorErrores } from "./middlewares/errores.js";
import { crearRouterApi, estadoServicio } from "./routes/index.js";

export function crearApp({ limites = {}, origenesPermitidos = ENV.FRONTEND_URL } = {}) {
  const app = express();
  const limitadores = crearLimitadores(limites);

  app.set("trust proxy", ENV.TRUST_PROXY);
  app.disable("x-powered-by");

  // la api solo responde json: la politica csp mas estricta posible
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: "same-site" },
    })
  );

  // solo el frontend autorizado puede llamar a la api desde el navegador
  app.use(
    cors({
      origin: (origen, callback) => callback(null, !origen || origenesPermitidos.includes(origen)),
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
      maxAge: 600,
    })
  );

  app.get("/api/health", estadoServicio);

  app.use(limitadores.general);
  app.use(express.json({ limit: "100kb" }));

  app.use("/api", crearRouterApi(limitadores));

  app.use(rutaNoEncontrada);
  app.use(manejadorErrores);

  return app;
}
