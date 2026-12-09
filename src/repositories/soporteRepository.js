// acceso a datos de los tickets de soporte.
// listarTickets filtra por dueño cuando recibe userId (privacidad: cada cuenta ve solo lo suyo).

import { consultarTodos, consultarUno, insertar, actualizarPorId, ejecutar } from "../database/db.js";

export function listarTickets({ estado, userId } = {}) {
  const condiciones = [];
  const args = [];

  if (estado) {
    condiciones.push("estado = ?");
    args.push(estado);
  }
  if (userId) {
    condiciones.push("userId = ?");
    args.push(userId);
  }

  const where = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";
  return consultarTodos(`SELECT * FROM tickets_soporte ${where} ORDER BY rowid DESC`, args);
}

export const buscarTicketPorId = (id) => consultarUno("SELECT * FROM tickets_soporte WHERE id = ?", [id]);

export const insertarTicket = (ticket) => insertar("tickets_soporte", ticket);

export const actualizarTicket = (id, cambios) => actualizarPorId("tickets_soporte", id, cambios);

export const eliminarTicket = (id) => ejecutar("DELETE FROM tickets_soporte WHERE id = ?", [id]);
