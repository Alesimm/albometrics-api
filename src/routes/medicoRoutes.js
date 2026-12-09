// rutas del centro medico (/api/v1/medico).
// solo admin y cuerpo tecnico por confidencialidad clinica (analista recibe 403); borrar es solo admin.

import { Router } from "express";
import * as c from "../controllers/medicoController.js";
import { verificarToken, autorizarRoles } from "../middlewares/auth.js";
import { validar } from "../middlewares/validar.js";
import { paramsId } from "../validators/comunes.js";
import { crearRegistroSchema, actualizarRegistroSchema } from "../validators/medicoValidator.js";

const router = Router();

router.use(verificarToken, autorizarRoles("ADMIN", "CUERPO_TECNICO"));
router.get("/", c.listarRegistrosMedicos);
router.post("/", validar({ body: crearRegistroSchema }), c.crearRegistroMedico);
router.put("/:id", validar({ params: paramsId, body: actualizarRegistroSchema }), c.actualizarRegistroMedico);
router.patch("/:id/alta", validar({ params: paramsId }), c.darAltaMedica);
router.delete("/:id", autorizarRoles("ADMIN"), validar({ params: paramsId }), c.eliminarRegistroMedico);

export default router;
