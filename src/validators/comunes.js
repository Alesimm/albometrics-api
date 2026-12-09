// piezas zod reutilizables por todos los validadores (textos, numeros, fechas, ids y contraseñas).
// los mensajes por defecto de zod quedan en español.

import { z } from "zod";

z.config(z.locales.es());

export { z };

export const ROLES = ["ADMIN", "CUERPO_TECNICO", "ANALISTA_LECTURA"];

// texto obligatorio sin espacios sobrantes
export const texto = (min, max) => z.string().trim().min(min).max(max);

// texto opcional que acepta null (columnas que pueden quedar vacias)
export const textoOpcional = (max) => z.string().trim().max(max).nullable().optional();

// numero entero que tambien acepta strings numericos desde formularios
export const entero = (min, max) => z.coerce.number().int().min(min).max(max);

export const fechaIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Debe tener formato AAAA-MM-DD.");
export const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Debe tener formato HH:MM.");

export const paramsId = z.object({ id: z.string().trim().min(1).max(64) });

// politica de contraseñas: 12 a 72 caracteres (limite de bcrypt), con letras y numeros
export const passwordSegura = z
  .string()
  .min(12, "La contraseña debe tener al menos 12 caracteres.")
  .max(72, "La contraseña no puede superar 72 caracteres.")
  .regex(/[a-zA-Z]/, "La contraseña debe incluir al menos una letra.")
  .regex(/\d/, "La contraseña debe incluir al menos un numero.");

// correo sin espacios y en minusculas antes de validar el formato
export const correo = (mensaje = "El correo no es valido.") =>
  z.string().trim().toLowerCase().max(120).pipe(z.email(mensaje));
