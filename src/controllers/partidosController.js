// controlador del calendario y fixture.

import * as servicio from "../services/partidosService.js";

export async function listarPartidos(req, res) {
  const partidos = await servicio.listarPartidos(req.validado.query.tipo);
  res.json({ ok: true, total: partidos.length, partidos });
}

export async function obtenerPartido(req, res) {
  const partido = await servicio.obtenerPartido(req.validado.params.id);
  res.json({ ok: true, partido });
}

export async function crearPartido(req, res) {
  const partido = await servicio.crearPartido(req.validado.body);
  res.status(201).json({ ok: true, mensaje: "Partido programado correctamente.", partido });
}

export async function actualizarPartido(req, res) {
  const partido = await servicio.actualizarPartido(req.validado.params.id, req.validado.body);
  res.json({ ok: true, mensaje: "Partido actualizado.", partido });
}

export async function eliminarPartido(req, res) {
  const partido = await servicio.eliminarPartido(req.validado.params.id);
  res.json({ ok: true, mensaje: `Partido ante ${partido.rival} eliminado.` });
}
