// rutas de formaciones tacticas (/api/v1/formaciones).
// todos los roles leen; crear o editar es admin + cuerpo tecnico; borrar solo admin.

import { Router } from "express";
import * as c from "../controllers/formacionesController.js";
import { verificarToken, autorizarRoles } from "../middlewares/auth.js";
import { validar } from "../middlewares/validar.js";
import { paramsId } from "../validators/comunes.js";
import { crearFormacionSchema, actualizarFormacionSchema } from "../validators/formacionesValidator.js";

const router = Router();

router.use(verificarToken);
router.get("/", c.listarFormaciones);
router.post("/", autorizarRoles("ADMIN", "CUERPO_TECNICO"), validar({ body: crearFormacionSchema }), c.crearFormacion);
router.put("/:id", autorizarRoles("ADMIN", "CUERPO_TECNICO"), validar({ params: paramsId, body: actualizarFormacionSchema }), c.actualizarFormacion);
router.delete("/:id", autorizarRoles("ADMIN"), validar({ params: paramsId }), c.eliminarFormacion);

export default router;
