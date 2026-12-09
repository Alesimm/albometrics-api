// rutas de datos reales del club.
// /api/v1/club: tabla y noticias para cualquier sesion; estado y sincronizacion solo admin.
// /api/v1/publico: snapshot de solo lectura sin sesion (lo usa el modo demo visual del frontend).

import { Router } from "express";
import * as c from "../controllers/clubController.js";
import { verificarToken, autorizarRoles } from "../middlewares/auth.js";

export function crearClubRouter(limitadores) {
  const router = Router();
  const soloAdmin = autorizarRoles("ADMIN");

  router.use(verificarToken);
  router.get("/tabla", c.tabla);
  router.get("/noticias", c.noticias);
  router.get("/estado", soloAdmin, c.estado);
  router.post("/sincronizar", soloAdmin, limitadores.sincronizar, c.sincronizar);

  return router;
}

export const publicoRouter = Router();

publicoRouter.get("/snapshot", c.snapshotPublico);
