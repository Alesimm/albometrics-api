// une todas las rutas de la api bajo /api y aplica los limitadores especificos
// (login y creacion de tickets) antes de llegar a cada modulo.

import { Router } from "express";
import { authRouter, usuariosRouter } from "./authRoutes.js";
import { jugadoresRouter, directricesRouter, jugadoresV2Router } from "./jugadoresRoutes.js";
import formacionesRouter from "./formacionesRoutes.js";
import medicoRouter from "./medicoRoutes.js";
import partidosRouter from "./partidosRoutes.js";
import soporteRouter from "./soporteRoutes.js";
import { db } from "../database/db.js";

export function crearRouterApi(limitadores) {
  const api = Router();

  // estado publico del servicio (sin conteos ni datos internos)
  api.get("/health", async (req, res) => {
    let baseDeDatos = "conectada";
    try {
      await db.execute("SELECT 1");
    } catch {
      baseDeDatos = "sin conexion";
    }
    const ok = baseDeDatos === "conectada";
    res.status(ok ? 200 : 503).json({ ok, servicio: "AlboMetrics API", version: "2.0.0", baseDeDatos });
  });

  api.use("/v1/auth/login", limitadores.login);
  api.use("/v1/auth", authRouter);
  api.use("/v1/usuarios", usuariosRouter);
  api.use("/v1/jugadores", jugadoresRouter);
  api.use("/v1/directrices", directricesRouter);
  api.use("/v1/formaciones", formacionesRouter);
  api.use("/v1/medico", medicoRouter);
  api.use("/v1/partidos", partidosRouter);
  api.use("/v1/soporte", limitadores.soporte, soporteRouter);
  api.use("/v2/jugadores", jugadoresV2Router);

  return api;
}
