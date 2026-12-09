// respuestas finales de la api: 404 para rutas inexistentes y manejador central de errores.
// nunca filtra detalles internos (stack, sql) al cliente; el detalle solo queda en el log del servidor.

import { ErrorHttp } from "../utils/errorHttp.js";

export function rutaNoEncontrada(req, res) {
  res.status(404).json({ ok: false, mensaje: "Ruta no encontrada." });
}

// eslint-disable-next-line no-unused-vars
export function manejadorErrores(err, req, res, next) {
  if (err instanceof ErrorHttp) {
    return res.status(err.status).json({
      ok: false,
      mensaje: err.message,
      ...(err.errores ? { errores: err.errores } : {}),
    });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, mensaje: "El cuerpo de la peticion no es un json valido." });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({ ok: false, mensaje: "El cuerpo de la peticion es demasiado grande." });
  }

  console.error("[error inesperado]", err);
  res.status(500).json({ ok: false, mensaje: "Ocurrio un error inesperado en el servidor." });
}
