// acceso a datos del plantel y de las directrices tacticas.

import { consultarTodos, consultarUno, insertar, actualizarPorId, ejecutar, ejecutarLote } from "../database/db.js";

export const listarJugadores = () => consultarTodos("SELECT * FROM jugadores ORDER BY dorsal ASC");

export const buscarJugadorPorId = (id) => consultarUno("SELECT * FROM jugadores WHERE id = ?", [id]);

// busca si otro jugador ya usa el dorsal (excluyendo al que se esta editando)
export const buscarJugadorPorDorsal = (dorsal, excluirId = "") =>
  consultarUno("SELECT id FROM jugadores WHERE dorsal = ? AND id != ?", [dorsal, excluirId]);

export const insertarJugador = (jugador) => insertar("jugadores", jugador);

export const actualizarJugador = (id, cambios) => actualizarPorId("jugadores", id, cambios);

export const actualizarEstadoJugador = (id, estado) =>
  ejecutar("UPDATE jugadores SET estado = ? WHERE id = ?", [estado, id]);

// borra el jugador y sus directrices en una sola transaccion
export const eliminarJugador = (id) =>
  ejecutarLote([
    { sql: "DELETE FROM directrices WHERE jugadorId = ?", args: [id] },
    { sql: "DELETE FROM jugadores WHERE id = ?", args: [id] },
  ]);

export const listarDirectrices = () => consultarTodos("SELECT * FROM directrices ORDER BY rowid DESC");

export const listarDirectricesDeJugador = (jugadorId) =>
  consultarTodos("SELECT * FROM directrices WHERE jugadorId = ? ORDER BY rowid DESC", [jugadorId]);

export const buscarDirectrizPorId = (id) => consultarUno("SELECT * FROM directrices WHERE id = ?", [id]);

export const insertarDirectriz = (directriz) => insertar("directrices", directriz);

export const actualizarDirectriz = (id, cambios) => actualizarPorId("directrices", id, cambios);

export const eliminarDirectriz = (id) => ejecutar("DELETE FROM directrices WHERE id = ?", [id]);
