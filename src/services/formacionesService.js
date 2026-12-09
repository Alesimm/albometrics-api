// reglas de la pizarra tactica: guarda titulares y suplentes como json y los entrega como arreglos.

import * as repo from "../repositories/formacionesRepository.js";
import { noEncontrado } from "../utils/errorHttp.js";
import { generarId } from "../utils/ids.js";

function formatear(fila) {
  const { titularesJson, suplentesJson, ...resto } = fila;
  return {
    ...resto,
    esOficial: Boolean(fila.esOficial),
    titulares: JSON.parse(titularesJson || "[]"),
    suplentes: JSON.parse(suplentesJson || "[]"),
  };
}

// pasa los arreglos del cliente a las columnas json de la tabla
function aColumnas({ titulares, suplentes, ...resto }) {
  return {
    ...resto,
    ...(titulares !== undefined ? { titularesJson: JSON.stringify(titulares) } : {}),
    ...(suplentes !== undefined ? { suplentesJson: JSON.stringify(suplentes) } : {}),
  };
}

async function obtenerOFallar(id) {
  const fila = await repo.buscarFormacionPorId(id);
  if (!fila) throw noEncontrado("Formacion no encontrada.");
  return fila;
}

export async function listarFormaciones() {
  return (await repo.listarFormaciones()).map(formatear);
}

export async function crearFormacion(datos) {
  const id = generarId("form");
  await repo.insertarFormacion({ id, esOficial: 0, ...aColumnas(datos) });
  return formatear(await repo.buscarFormacionPorId(id));
}

export async function actualizarFormacion(id, cambios) {
  await obtenerOFallar(id);
  await repo.actualizarFormacion(id, aColumnas(cambios));
  return formatear(await repo.buscarFormacionPorId(id));
}

export async function eliminarFormacion(id) {
  await obtenerOFallar(id);
  await repo.eliminarFormacion(id);
}
