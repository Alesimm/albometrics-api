// reglas del centro medico: los datos del jugador salen siempre del plantel (no del cliente)
// y el estado del jugador se sincroniza: con alguna baja activa queda "En recuperación", si no "Disponible".

import * as repo from "../repositories/medicoRepository.js";
import { buscarJugadorPorId, actualizarEstadoJugador } from "../repositories/jugadoresRepository.js";
import { noEncontrado } from "../utils/errorHttp.js";
import { generarId, hoyIso } from "../utils/ids.js";

export const ALTA = "Alta Médica";

async function sincronizarEstadoJugador(jugadorId) {
  const bajaActiva = await repo.buscarBajaActiva(jugadorId, ALTA);
  await actualizarEstadoJugador(jugadorId, bajaActiva ? "En recuperación" : "Disponible");
}

async function datosDelJugador(jugadorId) {
  const jugador = await buscarJugadorPorId(jugadorId);
  if (!jugador) throw noEncontrado("El jugador indicado no existe en el plantel.");
  return { jugadorId: jugador.id, jugadorNombre: jugador.nombre, dorsal: jugador.dorsal, posicion: jugador.posicion };
}

async function obtenerOFallar(id) {
  const registro = await repo.buscarRegistroPorId(id);
  if (!registro) throw noEncontrado("Ficha medica no encontrada.");
  return registro;
}

export const listarRegistros = () => repo.listarRegistros();

export async function crearRegistro(datos) {
  const nuevo = {
    id: generarId("med"),
    ...datos,
    ...(await datosDelJugador(datos.jugadorId)),
    fechaIngreso: datos.fechaIngreso || hoyIso(),
    diasRestantes: datos.diasRestantes ?? datos.diasRecuperacion,
  };

  await repo.insertarRegistro(nuevo);
  await sincronizarEstadoJugador(nuevo.jugadorId);
  return repo.buscarRegistroPorId(nuevo.id);
}

export async function actualizarRegistro(id, cambios) {
  const existente = await obtenerOFallar(id);
  const datosJugador = cambios.jugadorId !== undefined ? await datosDelJugador(cambios.jugadorId) : {};

  await repo.actualizarRegistro(id, { ...cambios, ...datosJugador });

  const actualizado = await repo.buscarRegistroPorId(id);
  // sincroniza al jugador actual y tambien al anterior si la ficha cambio de dueño
  await sincronizarEstadoJugador(actualizado.jugadorId);
  if (existente.jugadorId !== actualizado.jugadorId) {
    await sincronizarEstadoJugador(existente.jugadorId);
  }
  return actualizado;
}

export async function darAlta(id) {
  const existente = await obtenerOFallar(id);
  await repo.actualizarRegistro(id, { fase: ALTA, estado: ALTA, diasRestantes: 0 });
  await sincronizarEstadoJugador(existente.jugadorId);
  return { registro: await repo.buscarRegistroPorId(id), jugadorNombre: existente.jugadorNombre };
}

export async function eliminarRegistro(id) {
  const existente = await obtenerOFallar(id);
  await repo.eliminarRegistro(id);
  // si se borro una baja activa, el jugador puede volver a quedar disponible
  await sincronizarEstadoJugador(existente.jugadorId);
}
