// esquemas del centro medico; nombre, dorsal y posicion del jugador los pone el servidor desde el plantel.

import { z, texto, entero, fechaIso } from "./comunes.js";

const camposRegistro = {
  jugadorId: texto(1, 64),
  tipoLesion: texto(1, 40),
  diagnostico: texto(1, 500),
  gravedad: texto(1, 20),
  fechaIngreso: fechaIso,
  diasRecuperacion: entero(0, 365),
  diasRestantes: entero(0, 365),
  fase: texto(1, 40),
  estado: texto(1, 40),
  medicoTratante: texto(1, 80),
  observaciones: z.string().trim().max(1000),
};

export const crearRegistroSchema = z.object({
  ...camposRegistro,
  fechaIngreso: camposRegistro.fechaIngreso.optional(),
  diasRecuperacion: camposRegistro.diasRecuperacion.default(14),
  diasRestantes: camposRegistro.diasRestantes.optional(),
  fase: camposRegistro.fase.default("Evaluación Inicial"),
  estado: camposRegistro.estado.default("Baja Activa"),
  observaciones: camposRegistro.observaciones.default(""),
});

export const actualizarRegistroSchema = z.object(camposRegistro).partial();
