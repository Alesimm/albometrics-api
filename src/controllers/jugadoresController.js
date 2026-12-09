// controlador del plantel (v1 y v2) y de las directrices tacticas.

import * as servicio from "../services/jugadoresService.js";

export async function listarJugadores(req, res) {
  const jugadores = await servicio.listarJugadores();
  res.json({ ok: true, total: jugadores.length, jugadores });
}

// get /api/v2/jugadores -> jugadores con directrices anidadas y promedio de calificacion
export async function listarJugadoresV2(req, res) {
  const jugadores = await servicio.listarJugadoresConDirectrices();
  res.json({ ok: true, version: "v2", total: jugadores.length, jugadores });
}

export async function obtenerJugador(req, res) {
  const jugador = await servicio.obtenerJugador(req.validado.params.id);
  res.json({ ok: true, jugador });
}

export async function crearJugador(req, res) {
  const jugador = await servicio.crearJugador(req.validado.body);
  res.status(201).json({ ok: true, mensaje: "Jugador fichado correctamente.", jugador });
}

export async function actualizarJugador(req, res) {
  const jugador = await servicio.actualizarJugador(req.validado.params.id, req.validado.body);
  res.json({ ok: true, mensaje: "Jugador actualizado correctamente.", jugador });
}

export async function eliminarJugador(req, res) {
  const jugador = await servicio.eliminarJugador(req.validado.params.id);
  res.json({ ok: true, mensaje: `Jugador ${jugador.nombre} dado de baja.` });
}

export async function listarDirectricesJugador(req, res) {
  const directrices = await servicio.listarDirectricesDeJugador(req.validado.params.id);
  res.json({ ok: true, total: directrices.length, directrices });
}

export async function crearDirectriz(req, res) {
  const directriz = await servicio.crearDirectriz(req.validado.params.id, req.validado.body);
  res.status(201).json({ ok: true, mensaje: "Directriz registrada.", directriz });
}

export async function actualizarDirectriz(req, res) {
  const directriz = await servicio.actualizarDirectriz(req.validado.params.id, req.validado.body);
  res.json({ ok: true, mensaje: "Directriz actualizada.", directriz });
}

export async function eliminarDirectriz(req, res) {
  await servicio.eliminarDirectriz(req.validado.params.id);
  res.json({ ok: true, mensaje: "Directriz eliminada." });
}
