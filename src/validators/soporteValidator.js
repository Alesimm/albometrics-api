// esquemas de la mesa de ayuda (tickets de soporte).

import { z, texto, correo } from "./comunes.js";

export const ESTADOS_TICKET = ["Abierto", "En Revisión", "Resuelto"];

export const crearTicketSchema = z.object({
  nombreSolicitante: texto(3, 80),
  // si no se envia, se usa el correo de la cuenta que crea el ticket
  email: correo("El correo de contacto no es valido.").optional(),
  departamento: texto(1, 60).default("General"),
  categoria: texto(1, 60).default("Incidencia Técnica"),
  prioridad: texto(1, 20).default("Media"),
  asunto: texto(5, 120),
  descripcion: texto(10, 2000),
});

export const actualizarEstadoTicketSchema = z.object({
  estado: z.enum(ESTADOS_TICKET, "El estado debe ser Abierto, En Revisión o Resuelto."),
  respuestaTecnica: z.string().trim().max(1000).optional(),
});

export const filtroTicketsSchema = z.object({
  estado: z.enum(ESTADOS_TICKET, "El estado debe ser Abierto, En Revisión o Resuelto.").optional(),
});
