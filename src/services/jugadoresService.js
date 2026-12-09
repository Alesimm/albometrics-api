// reglas del plantel y de las directrices tacticas (dorsal unico, promedio de calificaciones, etc).

import * as repo from "../repositories/jugadoresRepository.js";
import { ErrorHttp, noEncontrado } from "../utils/errorHttp.js";
import { generarId } from "../utils/ids.js";

const JUGADOR_NO_ENCONTRADO = "Jugador no encontrado.";

async function obtenerJugadorOFallar(id) {
  const jugador = await repo.buscarJugadorPorId(id);
  if (!jugador) throw noEncontrado(JUGADOR_NO_ENCONTRADO);
  return jugador;
}

async function validarDorsalLibre(dorsal, excluirId) {
  if (await repo.buscarJugadorPorDorsal(dorsal, excluirId)) {
    throw new ErrorHttp(400, `El dorsal ${dorsal} ya esta ocupado.`);
  }
}

// fecha corta legible que ya usa el frontend (ej. "13 nov 2026")
const fechaCortaHoy = () =>
  new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });

export const listarJugadores = () => repo.listarJugadores();

export const obtenerJugador = (id) => obtenerJugadorOFallar(id);

// version 2: cada jugador con sus directrices y el promedio de calificaciones
export async function listarJugadoresConDirectrices() {
  const [jugadores, directrices] = await Promise.all([repo.listarJugadores(), repo.listarDirectrices()]);

  return jugadores.map((jugador) => {
    const suyas = directrices.filter((d) => d.jugadorId === jugador.id);
    const suma = suyas.reduce((acc, d) => acc + Number(d.calificacion || 0), 0);
    return {
      ...jugador,
      totalDirectrices: suyas.length,
      promedioCalificacion: suyas.length > 0 ? Number((suma / suyas.length).toFixed(1)) : 0,
      directrices: suyas,
    };
  });
}

export async function crearJugador(datos) {
  await validarDorsalLibre(datos.dorsal);
  const nuevo = { id: generarId("jug"), ...datos };
  await repo.insertarJugador(nuevo);
  return repo.buscarJugadorPorId(nuevo.id);
}

export async function actualizarJugador(id, cambios) {
  const actual = await obtenerJugadorOFallar(id);
  // solo se valida si el dorsal realmente cambia (la sincronizacion externa puede dejar dorsales repetidos)
  if (cambios.dorsal !== undefined && cambios.dorsal !== actual.dorsal) await validarDorsalLibre(cambios.dorsal, id);
  await repo.actualizarJugador(id, cambios);
  return repo.buscarJugadorPorId(id);
}

export async function eliminarJugador(id) {
  const jugador = await obtenerJugadorOFallar(id);
  await repo.eliminarJugador(id);
  return jugador;
}

export async function listarDirectricesDeJugador(jugadorId) {
  await obtenerJugadorOFallar(jugadorId);
  return repo.listarDirectricesDeJugador(jugadorId);
}

export async function crearDirectriz(jugadorId, datos) {
  const jugador = await obtenerJugadorOFallar(jugadorId);
  const nueva = {
    id: generarId("dir"),
    jugadorId: jugador.id,
    jugadorNombre: jugador.nombre,
    ...datos,
    fecha: fechaCortaHoy(),
  };
  await repo.insertarDirectriz(nueva);
  return nueva;
}

export async function actualizarDirectriz(id, cambios) {
  if (!(await repo.buscarDirectrizPorId(id))) throw noEncontrado("Directriz no encontrada.");
  await repo.actualizarDirectriz(id, cambios);
  return repo.buscarDirectrizPorId(id);
}

export async function eliminarDirectriz(id) {
  if (!(await repo.buscarDirectrizPorId(id))) throw noEncontrado("Directriz no encontrada.");
  await repo.eliminarDirectriz(id);
}
