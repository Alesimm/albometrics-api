// rutas de autenticacion (/api/v1/auth) y de gestion de cuentas (/api/v1/usuarios, solo admin).
// no existe registro publico: las cuentas nuevas solo las crea un ADMIN.

import { Router } from "express";
import * as auth from "../controllers/authController.js";
import { verificarToken, autorizarRoles } from "../middlewares/auth.js";
import { validar } from "../middlewares/validar.js";
import { paramsId } from "../validators/comunes.js";
import { loginSchema, cambiarPasswordSchema, crearUsuarioSchema } from "../validators/authValidator.js";

export const authRouter = Router();

authRouter.post("/login", validar({ body: loginSchema }), auth.login);
authRouter.get("/me", verificarToken, auth.me);
authRouter.post("/logout", verificarToken, auth.logout);
authRouter.put("/password", verificarToken, validar({ body: cambiarPasswordSchema }), auth.cambiarPassword);

export const usuariosRouter = Router();

usuariosRouter.use(verificarToken, autorizarRoles("ADMIN"));
usuariosRouter.get("/", auth.listarUsuarios);
usuariosRouter.post("/", validar({ body: crearUsuarioSchema }), auth.crearUsuario);
usuariosRouter.delete("/:id", validar({ params: paramsId }), auth.eliminarUsuario);
