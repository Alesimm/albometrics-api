// guardias de seguridad para las rutas privadas.
// verificarToken valida el jwt y ademas compara su tokenVersion con la base de datos:
// si el usuario cerro sesion global o cambio su contraseña, los tokens antiguos dejan de servir (401).
// autorizarRoles revisa si el rol del usuario tiene permiso para la accion (403).

import jwt from "jsonwebtoken";
import { ENV } from "../config/env.js";
import { buscarUsuarioPorId } from "../repositories/usuariosRepository.js";
import { usuarioPublico } from "../services/authService.js";
import { ErrorHttp } from "../utils/errorHttp.js";

export async function verificarToken(req, res, next) {
  const [tipo, token] = (req.headers.authorization || "").split(" ");

  if (tipo !== "Bearer" || !token) {
    throw new ErrorHttp(401, "Falta el token de acceso.");
  }

  let payload;
  try {
    payload = jwt.verify(token, ENV.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (error) {
    const mensaje = error.name === "TokenExpiredError" ? "La sesion expiro, inicia sesion de nuevo." : "Token invalido.";
    throw new ErrorHttp(401, mensaje);
  }

  // el usuario se lee siempre desde la bd: asi un cambio de rol o una revocacion aplica al instante
  const fila = await buscarUsuarioPorId(payload.sub);
  if (!fila || fila.tokenVersion !== payload.tv) {
    throw new ErrorHttp(401, "La sesion ya no es valida, inicia sesion de nuevo.");
  }

  req.usuario = { ...usuarioPublico(fila), tokenVersion: fila.tokenVersion };
  next();
}

export function autorizarRoles(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
      throw new ErrorHttp(403, "No tienes permiso para realizar esta accion.");
    }
    next();
  };
}
