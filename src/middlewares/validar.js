// valida body, params y query con esquemas zod antes de llegar al controlador.
// los datos limpios quedan en req.validado; los campos desconocidos se descartan.

import { ErrorHttp } from "../utils/errorHttp.js";

// arma un mensaje legible con el primer problema encontrado
function mensajeDeError(issues) {
  const primero = issues[0];
  const campo = primero.path.join(".");
  return campo ? `${campo}: ${primero.message}` : primero.message;
}

export function validar(esquemas) {
  return (req, res, next) => {
    req.validado = {};

    for (const parte of ["params", "query", "body"]) {
      if (!esquemas[parte]) continue;

      const resultado = esquemas[parte].safeParse(req[parte] ?? {});
      if (!resultado.success) {
        const error = new ErrorHttp(400, mensajeDeError(resultado.error.issues));
        error.errores = resultado.error.issues.map((i) => ({ campo: i.path.join("."), mensaje: i.message }));
        throw error;
      }
      req.validado[parte] = resultado.data;
    }

    next();
  };
}
