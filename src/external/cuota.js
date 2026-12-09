// guardia de cuota diaria por fuente externa (persistida en la tabla api_quota).
// cada peticion real descuenta 1; al llegar al tope duro (80% del limite) no se consulta mas hasta el dia siguiente.

import { FUENTES, PORCENTAJE_TOPE } from "../config/fuentesExternas.js";
import * as repo from "../repositories/externoRepository.js";
import { hoyIso } from "../utils/ids.js";

export const topeDiario = (fuente) => Math.floor(FUENTES[fuente].limiteDiario * PORCENTAJE_TOPE);

// devuelve true si la peticion puede salir (y la deja contada); false si la cuota del dia se agoto
export async function consumirCuota(fuente, dia = hoyIso()) {
  const tope = topeDiario(fuente);
  if (tope < 1) return false;
  return (await repo.sumarUsoSiHayCupo(fuente, dia, tope)) > 0;
}

// resumen por fuente para el panel de estado (solo admin)
export async function estadoCuotas(dia = hoyIso()) {
  const usos = await repo.listarUsosDelDia(dia);
  return Object.fromEntries(
    Object.entries(FUENTES).map(([fuente, { nombre, limiteDiario }]) => {
      const usadas = usos.find((u) => u.fuente === fuente)?.usadas || 0;
      const tope = topeDiario(fuente);
      return [fuente, { nombre, limiteDiario, tope, usadas, disponibles: Math.max(tope - usadas, 0) }];
    })
  );
}

// borra contadores de dias anteriores (se ejecuta al arrancar)
export const limpiarCuotasAntiguas = (dia = hoyIso()) => repo.borrarUsosAnterioresA(dia);
