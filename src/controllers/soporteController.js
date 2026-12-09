// controlador de la mesa de ayuda; la privacidad por dueño vive en soporteService.

import * as servicio from "../services/soporteService.js";

export async function listarTickets(req, res) {
  const tickets = await servicio.listarTickets(req.usuario, req.validado.query.estado);
  res.json({ ok: true, total: tickets.length, tickets });
}

export async function crearTicket(req, res) {
  const ticket = await servicio.crearTicket(req.usuario, req.validado.body);
  res.status(201).json({ ok: true, mensaje: "Ticket de soporte registrado correctamente.", ticket });
}

export async function actualizarEstadoTicket(req, res) {
  const ticket = await servicio.actualizarEstado(req.validado.params.id, req.validado.body);
  res.json({ ok: true, mensaje: "Estado del ticket actualizado.", ticket });
}

export async function eliminarTicket(req, res) {
  await servicio.eliminarTicket(req.validado.params.id);
  res.json({ ok: true, mensaje: "Ticket eliminado." });
}
