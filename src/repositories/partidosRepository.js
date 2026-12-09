// acceso a datos del calendario de partidos.

import { consultarTodos, consultarUno, insertar, actualizarPorId, ejecutar } from "../database/db.js";

export function listarPartidos(tipo) {
  if (tipo === "proximo") {
    return consultarTodos("SELECT * FROM partidos WHERE tipo = ? ORDER BY fecha ASC", [tipo]);
  }
  if (tipo === "anterior") {
    return consultarTodos("SELECT * FROM partidos WHERE tipo = ? ORDER BY fecha DESC", [tipo]);
  }
  return consultarTodos("SELECT * FROM partidos ORDER BY rowid ASC");
}

export const buscarPartidoPorId = (id) => consultarUno("SELECT * FROM partidos WHERE id = ?", [id]);

export const insertarPartido = (partido) => insertar("partidos", partido);

export const actualizarPartido = (id, cambios) => actualizarPorId("partidos", id, cambios);

export const eliminarPartido = (id) => ejecutar("DELETE FROM partidos WHERE id = ?", [id]);
