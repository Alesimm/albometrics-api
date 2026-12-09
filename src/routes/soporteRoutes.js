// rutas de soporte (/api/v1/soporte).
// todos los roles crean y ven sus propios tickets; admin ve todos, cambia estados y elimina.

import { Router } from "express";
import * as c from "../controllers/soporteController.js";
import { verificarToken, autorizarRoles } from "../middlewares/auth.js";
import { validar } from "../middlewares/validar.js";
import { paramsId } from "../validators/comunes.js";
import { crearTicketSchema, actualizarEstadoTicketSchema, filtroTicketsSchema } from "../validators/soporteValidator.js";

const router = Router();

router.use(verificarToken);
router.get("/", validar({ query: filtroTicketsSchema }), c.listarTickets);
router.post("/", validar({ body: crearTicketSchema }), c.crearTicket);
router.patch("/:id/estado", autorizarRoles("ADMIN"), validar({ params: paramsId, body: actualizarEstadoTicketSchema }), c.actualizarEstadoTicket);
router.delete("/:id", autorizarRoles("ADMIN"), validar({ params: paramsId }), c.eliminarTicket);

export default router;
