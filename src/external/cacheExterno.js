// cache persistente de recursos externos con estrategia stale-while-revalidate y respaldo.
// - dato vigente: se entrega desde la bd sin salir a internet.
// - dato vencido: se entrega de inmediato y se actualiza en segundo plano.
// - sin dato o fuente caida: se intenta la red y, si falla, se entrega el respaldo (ultimo snapshot o seed).
// la api nunca rompe la respuesta por culpa de una fuente externa.

import { FUENTES } from "../config/fuentesExternas.js";
import * as repo from "../repositories/externoRepository.js";

// evita lanzar dos actualizaciones del mismo recurso al mismo tiempo
const enCurso = new Map();

const estaVigente = (fila, ahora) => new Date(fila.expiraEn).getTime() > ahora;

function respuesta(datos, fuente, origen, actualizadoEn) {
  return { datos, meta: { fuente: FUENTES[fuente].nombre, origen, actualizadoEn } };
}

// consulta la fuente y guarda el resultado; comparte la promesa si ya hay una actualizacion en curso
function actualizar({ clave, fuente, ttlMs, cargar }) {
  if (enCurso.has(clave)) return enCurso.get(clave);

  const tarea = (async () => {
    const datos = await cargar();
    const ahora = Date.now();
    const actualizadoEn = new Date(ahora).toISOString();
    await repo.guardarCache({
      clave,
      fuente,
      datosJson: JSON.stringify(datos),
      actualizadoEn,
      expiraEn: new Date(ahora + ttlMs).toISOString(),
    });
    return respuesta(datos, fuente, "red", actualizadoEn);
  })().finally(() => enCurso.delete(clave));

  enCurso.set(clave, tarea);
  return tarea;
}

// recurso = { clave, fuente, ttlMs, cargar, respaldo }. con forzar se ignora el ttl (sincronizacion manual).
export async function obtenerRecurso(recurso, { forzar = false } = {}) {
  const { clave, fuente, respaldo } = recurso;
  const fila = await repo.buscarCache(clave);
  const guardado = fila ? () => respuesta(JSON.parse(fila.datosJson), fuente, "cache", fila.actualizadoEn) : null;

  if (fila && !forzar) {
    if (!estaVigente(fila, Date.now())) {
      // vencido: se actualiza en segundo plano y mientras tanto sirve el ultimo snapshot
      actualizar(recurso).catch(() => {});
    }
    return guardado();
  }

  try {
    return await actualizar(recurso);
  } catch {
    if (guardado) return guardado();
    return respuesta(await respaldo(), fuente, "respaldo", null);
  }
}

// espera las actualizaciones en segundo plano (lo usan las pruebas y el cierre ordenado)
export const esperarActualizaciones = () => Promise.allSettled([...enCurso.values()]);
