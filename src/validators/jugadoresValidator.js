// esquemas del plantel y de las directrices tacticas por jugador.

import { z, texto, entero } from "./comunes.js";

const camposJugador = {
  nombre: texto(2, 80),
  dorsal: entero(1, 99),
  posicion: texto(1, 40),
  edad: entero(15, 60),
  altura: texto(1, 10),
  pie: texto(1, 20),
  rol: texto(1, 30),
  estado: texto(1, 40),
  partidos: entero(0, 500),
};

export const crearJugadorSchema = z.object({
  ...camposJugador,
  partidos: camposJugador.partidos.default(0),
});

// en la edicion todos los campos son opcionales (sin valores por defecto para no pisar datos)
export const actualizarJugadorSchema = z.object(camposJugador).partial();

const camposDirectriz = {
  area: texto(1, 40),
  prioridad: texto(1, 20),
  calificacion: z.coerce.number().min(1).max(10),
  indicacion: texto(1, 1000),
};

export const crearDirectrizSchema = z.object(camposDirectriz);
export const actualizarDirectrizSchema = z.object(camposDirectriz).partial();
