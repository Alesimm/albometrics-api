// acceso a datos de las formaciones tacticas de la pizarra.

import { consultarTodos, consultarUno, insertar, actualizarPorId, ejecutar } from "../database/db.js";

export const listarFormaciones = () =>
  consultarTodos("SELECT * FROM formaciones ORDER BY esOficial DESC, rowid ASC");

export const buscarFormacionPorId = (id) => consultarUno("SELECT * FROM formaciones WHERE id = ?", [id]);

export const insertarFormacion = (formacion) => insertar("formaciones", formacion);

export const actualizarFormacion = (id, cambios) => actualizarPorId("formaciones", id, cambios);

export const eliminarFormacion = (id) => ejecutar("DELETE FROM formaciones WHERE id = ?", [id]);
