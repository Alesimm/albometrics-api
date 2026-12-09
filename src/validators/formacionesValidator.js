// esquemas de la pizarra tactica: ajustes 0-100 y jugadores con coordenadas en porcentaje.

import { z, texto, entero } from "./comunes.js";

const jugadorPizarra = z.object({
  id: texto(1, 64),
  dorsal: entero(0, 99),
  nombre: texto(1, 80),
  posicion: z.string().trim().max(40).optional(),
  rol: z.string().trim().max(10).optional(),
  x: z.coerce.number().min(0).max(100).optional(),
  y: z.coerce.number().min(0).max(100).optional(),
  media: z.coerce.number().min(0).max(100).optional(),
});

const camposFormacion = {
  nombre: texto(1, 80),
  descripcion: texto(1, 500),
  alturaBloque: entero(0, 100),
  anchuraEquipo: entero(0, 100),
  intensidadPresion: entero(0, 100),
  ritmoPosesion: entero(0, 100),
  titulares: z.array(jugadorPizarra).max(11),
  suplentes: z.array(jugadorPizarra).max(30),
};

export const crearFormacionSchema = z.object({
  ...camposFormacion,
  alturaBloque: camposFormacion.alturaBloque.default(60),
  anchuraEquipo: camposFormacion.anchuraEquipo.default(60),
  intensidadPresion: camposFormacion.intensidadPresion.default(65),
  ritmoPosesion: camposFormacion.ritmoPosesion.default(55),
  titulares: camposFormacion.titulares.default([]),
  suplentes: camposFormacion.suplentes.default([]),
});

export const actualizarFormacionSchema = z.object(camposFormacion).partial();
