// controlador de formaciones tacticas de la pizarra.

import * as servicio from "../services/formacionesService.js";

export async function listarFormaciones(req, res) {
  const formaciones = await servicio.listarFormaciones();
  res.json({ ok: true, total: formaciones.length, formaciones });
}

export async function crearFormacion(req, res) {
  const formacion = await servicio.crearFormacion(req.validado.body);
  res.status(201).json({ ok: true, mensaje: "Formacion tactica guardada.", formacion });
}

export async function actualizarFormacion(req, res) {
  const formacion = await servicio.actualizarFormacion(req.validado.params.id, req.validado.body);
  res.json({ ok: true, mensaje: "Formacion actualizada.", formacion });
}

export async function eliminarFormacion(req, res) {
  await servicio.eliminarFormacion(req.validado.params.id);
  res.json({ ok: true, mensaje: "Formacion eliminada." });
}
