// error con codigo http para que los servicios avisen 400, 401, 403, 404 o 429
// sin depender de express; el manejador central lo convierte en respuesta json.

export class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}

export const noEncontrado = (mensaje) => new ErrorHttp(404, mensaje);
export const solicitudInvalida = (mensaje) => new ErrorHttp(400, mensaje);
