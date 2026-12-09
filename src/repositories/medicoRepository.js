// acceso a datos de las fichas del centro medico.

import { consultarTodos, consultarUno, insertar, actualizarPorId, ejecutar } from "../database/db.js";

export const listarRegistros = () => consultarTodos("SELECT * FROM registros_medicos ORDER BY rowid DESC");

export const buscarRegistroPorId = (id) => consultarUno("SELECT * FROM registros_medicos WHERE id = ?", [id]);

// devuelve una ficha sin alta del jugador (o null si no tiene bajas activas)
export const buscarBajaActiva = (jugadorId, estadoAlta) =>
  consultarUno("SELECT id FROM registros_medicos WHERE jugadorId = ? AND estado != ?", [jugadorId, estadoAlta]);

export const insertarRegistro = (registro) => insertar("registros_medicos", registro);

export const actualizarRegistro = (id, cambios) => actualizarPorId("registros_medicos", id, cambios);

export const eliminarRegistro = (id) => ejecutar("DELETE FROM registros_medicos WHERE id = ?", [id]);
