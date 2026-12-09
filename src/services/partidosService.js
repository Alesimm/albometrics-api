// reglas del calendario: guarda goleadores y estadisticas como json y los entrega como objetos.

import * as repo from "../repositories/partidosRepository.js";
import { noEncontrado } from "../utils/errorHttp.js";
import { generarId } from "../utils/ids.js";

const COLUMNAS_JSON = { goleadores: "goleadoresJson", goleadoresRival: "goleadoresRivalJson", estadisticas: "estadisticasJson" };

function formatear(fila) {
  const { goleadoresJson, goleadoresRivalJson, estadisticasJson, ...resto } = fila;
  return {
    ...resto,
    rivalEscudoColor: fila.rivalEscudoColor || "#334155",
    goleadores: goleadoresJson ? JSON.parse(goleadoresJson) : [],
    goleadoresRival: goleadoresRivalJson ? JSON.parse(goleadoresRivalJson) : [],
    estadisticas: estadisticasJson ? JSON.parse(estadisticasJson) : null,
  };
}

// convierte los campos de lista/objeto del cliente a sus columnas json
function aColumnas(datos) {
  const columnas = { ...datos };
  for (const [campo, columna] of Object.entries(COLUMNAS_JSON)) {
    if (campo in columnas) {
      const valor = columnas[campo];
      delete columnas[campo];
      columnas[columna] = valor === null || valor === undefined ? null : JSON.stringify(valor);
    }
  }
  return columnas;
}

async function obtenerOFallar(id) {
  const fila = await repo.buscarPartidoPorId(id);
  if (!fila) throw noEncontrado("Partido no encontrado.");
  return fila;
}

export async function listarPartidos(tipo) {
  return (await repo.listarPartidos(tipo)).map(formatear);
}

export async function obtenerPartido(id) {
  return formatear(await obtenerOFallar(id));
}

export async function crearPartido(datos) {
  const nuevo = {
    id: generarId("part"),
    ...aColumnas(datos),
    siglaRival: datos.siglaRival || datos.rival.replace(/\s+/g, "").slice(0, 3).toUpperCase(),
    estado: datos.estado || "Programado",
    arbitro: datos.arbitro || "Por confirmar",
    rivalEscudoColor: datos.rivalEscudoColor || "#334155",
  };
  await repo.insertarPartido(nuevo);
  return formatear(await repo.buscarPartidoPorId(nuevo.id));
}

export async function actualizarPartido(id, cambios) {
  await obtenerOFallar(id);
  await repo.actualizarPartido(id, aColumnas(cambios));
  return formatear(await repo.buscarPartidoPorId(id));
}

export async function eliminarPartido(id) {
  const partido = await obtenerOFallar(id);
  await repo.eliminarPartido(id);
  return partido;
}
