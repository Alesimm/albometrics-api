// reglas de la mesa de ayuda.
// privacidad: solo ADMIN ve todos los tickets; el resto de las cuentas ve unicamente los tickets que creo.

import * as repo from "../repositories/soporteRepository.js";
import { noEncontrado } from "../utils/errorHttp.js";
import { generarId, hoyIso } from "../utils/ids.js";

const RESPUESTA_INICIAL = "Ticket recibido en cola de atención. Asignado a especialista de Mesa de Ayuda.";

// el userId es interno: no se envia al cliente
const formatear = ({ userId, ...ticket }) => ticket; // eslint-disable-line no-unused-vars

export async function listarTickets(usuario, estado) {
  const filtro = usuario.rol === "ADMIN" ? { estado } : { estado, userId: usuario.id };
  return (await repo.listarTickets(filtro)).map(formatear);
}

export async function crearTicket(usuario, datos) {
  const nuevo = {
    id: generarId("tk"),
    userId: usuario.id,
    ...datos,
    email: datos.email || usuario.correo,
    fecha: hoyIso(),
    estado: "Abierto",
    respuestaTecnica: RESPUESTA_INICIAL,
  };
  await repo.insertarTicket(nuevo);
  return formatear(nuevo);
}

async function obtenerOFallar(id) {
  const ticket = await repo.buscarTicketPorId(id);
  if (!ticket) throw noEncontrado("Ticket no encontrado.");
  return ticket;
}

export async function actualizarEstado(id, { estado, respuestaTecnica }) {
  await obtenerOFallar(id);
  await repo.actualizarTicket(id, { estado, ...(respuestaTecnica !== undefined ? { respuestaTecnica } : {}) });
  return formatear(await repo.buscarTicketPorId(id));
}

export async function eliminarTicket(id) {
  await obtenerOFallar(id);
  await repo.eliminarTicket(id);
}
