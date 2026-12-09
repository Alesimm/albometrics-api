// rutas del plantel (/api/v1/jugadores), directrices sueltas (/api/v1/directrices) y v2 (/api/v2/jugadores).
// todas piden sesion; escribir jugadores es solo admin y las directrices admin + cuerpo tecnico.

import { Router } from "express";
import * as c from "../controllers/jugadoresController.js";
import { verificarToken, autorizarRoles } from "../middlewares/auth.js";
import { validar } from "../middlewares/validar.js";
import { paramsId } from "../validators/comunes.js";
import {
  crearJugadorSchema,
  actualizarJugadorSchema,
  crearDirectrizSchema,
  actualizarDirectrizSchema,
} from "../validators/jugadoresValidator.js";

const soloAdmin = autorizarRoles("ADMIN");
const tactico = autorizarRoles("ADMIN", "CUERPO_TECNICO");

export const jugadoresRouter = Router();

jugadoresRouter.use(verificarToken);
jugadoresRouter.get("/", c.listarJugadores);
jugadoresRouter.get("/:id", validar({ params: paramsId }), c.obtenerJugador);
jugadoresRouter.post("/", soloAdmin, validar({ body: crearJugadorSchema }), c.crearJugador);
jugadoresRouter.put("/:id", soloAdmin, validar({ params: paramsId, body: actualizarJugadorSchema }), c.actualizarJugador);
jugadoresRouter.delete("/:id", soloAdmin, validar({ params: paramsId }), c.eliminarJugador);
jugadoresRouter.get("/:id/directrices", validar({ params: paramsId }), c.listarDirectricesJugador);
jugadoresRouter.post("/:id/directrices", tactico, validar({ params: paramsId, body: crearDirectrizSchema }), c.crearDirectriz);

export const directricesRouter = Router();

directricesRouter.use(verificarToken, tactico);
directricesRouter.put("/:id", validar({ params: paramsId, body: actualizarDirectrizSchema }), c.actualizarDirectriz);
directricesRouter.delete("/:id", validar({ params: paramsId }), c.eliminarDirectriz);

export const jugadoresV2Router = Router();

jugadoresV2Router.get("/", verificarToken, c.listarJugadoresV2);
