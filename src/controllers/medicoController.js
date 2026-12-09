// controlador del centro medico (fichas, fases y altas).

import * as servicio from "../services/medicoService.js";

export async function listarRegistrosMedicos(req, res) {
  const registros = await servicio.listarRegistros();
  res.json({ ok: true, total: registros.length, registros });
}

export async function crearRegistroMedico(req, res) {
  const registro = await servicio.crearRegistro(req.validado.body);
  res.status(201).json({ ok: true, mensaje: "Ficha medica registrada.", registro });
}

export async function actualizarRegistroMedico(req, res) {
  const registro = await servicio.actualizarRegistro(req.validado.params.id, req.validado.body);
  res.json({ ok: true, mensaje: "Ficha medica actualizada.", registro });
}

export async function darAltaMedica(req, res) {
  const { registro, jugadorNombre } = await servicio.darAlta(req.validado.params.id);
  res.json({ ok: true, mensaje: `Alta medica otorgada a ${jugadorNombre}.`, registro });
}

export async function eliminarRegistroMedico(req, res) {
  await servicio.eliminarRegistro(req.validado.params.id);
  res.json({ ok: true, mensaje: "Ficha medica eliminada." });
}
