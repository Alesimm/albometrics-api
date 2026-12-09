// esquemas del calendario y fixture de colo-colo.

import { z, texto, textoOpcional, fechaIso, hora } from "./comunes.js";

const goles = z.union([z.null(), z.coerce.number().int().min(0).max(99)]).optional();
const listaGoleadores = z.array(z.string().trim().max(60)).max(30).nullable().optional();

// solo rutas internas (/photos/...) o https para evitar urls peligrosas en <img>
const urlEscudo = z
  .string()
  .trim()
  .max(300)
  .regex(/^(\/|https:\/\/)/, "Debe ser una ruta interna o una url https.")
  .nullable()
  .optional();

const camposPartido = {
  tipo: z.enum(["proximo", "anterior"]),
  rival: texto(1, 60),
  siglaRival: z.string().trim().max(10).transform((s) => s.toUpperCase().slice(0, 4)).optional(),
  rivalEscudo: urlEscudo,
  rivalEscudoColor: z.string().regex(/^#[0-9a-fA-F]{3,8}$/, "Debe ser un color hexadecimal.").nullable().optional(),
  condicion: texto(1, 20),
  torneo: texto(1, 60),
  fecha: fechaIso,
  hora,
  estadio: texto(1, 100),
  ciudad: textoOpcional(80),
  estado: textoOpcional(40),
  arbitro: textoOpcional(80),
  jornada: textoOpcional(60),
  clima: textoOpcional(60),
  relevancia: textoOpcional(160),
  golesColoColo: goles,
  golesRival: goles,
  resultado: textoOpcional(20),
  goleadores: listaGoleadores,
  goleadoresRival: listaGoleadores,
  estadisticas: z.record(z.string().max(40), z.union([z.number(), z.string().max(40)])).nullable().optional(),
  resumen: textoOpcional(1000),
};

export const crearPartidoSchema = z.object({
  ...camposPartido,
  tipo: camposPartido.tipo.default("proximo"),
});

export const actualizarPartidoSchema = z.object(camposPartido).partial();

export const filtroPartidosSchema = z.object({
  tipo: z.enum(["proximo", "anterior"]).optional(),
});
