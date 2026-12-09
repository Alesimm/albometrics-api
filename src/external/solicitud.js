// unica puerta de salida hacia internet: toda peticion externa pasa por aqui.
// orden: circuit breaker -> cuota diaria -> peticion con tiempo maximo de espera.
// clienteHttp es un objeto para que las pruebas puedan reemplazar "obtener" sin tocar la red.

import { TIEMPO_ESPERA_MS } from "../config/fuentesExternas.js";
import { circuitoAbierto, registrarExito, registrarFallo } from "./circuito.js";
import { consumirCuota } from "./cuota.js";

export const clienteHttp = {
  async obtener(url, tipo = "json") {
    const respuesta = await fetch(url, {
      signal: AbortSignal.timeout(TIEMPO_ESPERA_MS),
      headers: { Accept: tipo === "json" ? "application/json" : "application/rss+xml, text/xml", "User-Agent": "AlboMetrics/2.0" },
    });
    if (!respuesta.ok) throw new Error(`la fuente respondio ${respuesta.status}`);
    return tipo === "json" ? respuesta.json() : respuesta.text();
  },
};

// error propio para distinguir "no se consulto" (circuito o cuota) de un fallo real de red
export class FuenteNoDisponible extends Error {
  constructor(motivo) {
    super(motivo);
    this.motivo = motivo;
  }
}

export async function solicitar(fuente, url, tipo = "json") {
  if (circuitoAbierto(fuente)) throw new FuenteNoDisponible("circuito abierto");
  if (!(await consumirCuota(fuente))) throw new FuenteNoDisponible("cuota diaria agotada");

  try {
    const datos = await clienteHttp.obtener(url, tipo);
    registrarExito(fuente);
    return datos;
  } catch (error) {
    registrarFallo(fuente);
    throw error;
  }
}
