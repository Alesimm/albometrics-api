// esquemas de autenticacion y gestion de cuentas (solo admin crea usuarios).

import { z, texto, correo, passwordSegura, ROLES } from "./comunes.js";

export const loginSchema = z.object({
  correo: z.string().trim().toLowerCase().min(1, "Debes enviar correo y contraseña.").max(120),
  password: z.string().min(1, "Debes enviar correo y contraseña.").max(200),
});

export const cambiarPasswordSchema = z.object({
  passwordActual: z.string().min(1).max(200),
  passwordNueva: passwordSegura,
});

export const crearUsuarioSchema = z.object({
  nombre: texto(3, 80),
  correo: correo(),
  password: passwordSegura,
  rol: z.enum(ROLES),
  cargo: texto(2, 80),
});
