// rutas del calendario (/api/v1/partidos).
// todos los roles consultan el fixture; crear, editar o eliminar es solo admin.

import { Router } from "express";
import * as c from "../controllers/partidosController.js";
import { verificarToken, autorizarRoles } from "../middlewares/auth.js";
import { validar } from "../middlewares/validar.js";
import { paramsId } from "../validators/comunes.js";
import { crearPartidoSchema, actualizarPartidoSchema, filtroPartidosSchema } from "../validators/partidosValidator.js";

const soloAdmin = autorizarRoles("ADMIN");
const router = Router();

router.use(verificarToken);
router.get("/", validar({ query: filtroPartidosSchema }), c.listarPartidos);
router.get("/:id", validar({ params: paramsId }), c.obtenerPartido);
router.post("/", soloAdmin, validar({ body: crearPartidoSchema }), c.crearPartido);
router.put("/:id", soloAdmin, validar({ params: paramsId, body: actualizarPartidoSchema }), c.actualizarPartido);
router.delete("/:id", soloAdmin, validar({ params: paramsId }), c.eliminarPartido);

export default router;
