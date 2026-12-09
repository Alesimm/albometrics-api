// configuracion del servidor validada con zod al arrancar.
// en produccion (o si la base de datos es remota) exige JWT_SECRET y FRONTEND_URL y detiene el arranque si faltan.
// en desarrollo y pruebas usa valores por defecto pensados solo para trabajar en local.

import { z } from "zod";

const SECRETO_SOLO_DESARROLLO = "solo-desarrollo-albometrics-no-usar-en-produccion";

// convierte "a, b" en ["a", "b"], quita la barra final y descarta vacios
const listaSeparadaPorComas = z
  .string()
  .optional()
  .transform((valor) =>
    (valor || "")
      .split(",")
      .map((item) => item.trim().replace(/\/$/, ""))
      .filter(Boolean)
  );

const esquemaEnv = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3001),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default("2h"),
  DATABASE_URL: z.string().default("file:albometrics.db"),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  FRONTEND_URL: listaSeparadaPorComas,
  TRUST_PROXY: z.coerce.number().int().min(0).optional(),
  SEED_ADMIN_EMAIL: z.email("SEED_ADMIN_EMAIL debe ser un correo valido.").optional(),
  SEED_ADMIN_PASSWORD: z.string().min(12, "SEED_ADMIN_PASSWORD debe tener al menos 12 caracteres.").optional(),
  SEED_ADMIN_NOMBRE: z.string().default("Administrador AlboMetrics"),
  // on: al arrancar sincroniza plantel y partidos con las fuentes externas (respeta cache y cuota)
  SYNC_EXTERNO: z.enum(["on", "off"]).default("on"),
});

// lee y valida las variables de entorno; lanza un error claro si algo no cumple
export function cargarEnv(fuente = process.env) {
  // las variables vacias se tratan como no definidas
  const limpias = Object.fromEntries(Object.entries(fuente).filter(([, valor]) => valor !== ""));
  const resultado = esquemaEnv.safeParse(limpias);

  if (!resultado.success) {
    const detalle = resultado.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" | ");
    throw new Error(`Configuracion invalida -> ${detalle}`);
  }

  const env = resultado.data;
  const esProduccion = env.NODE_ENV === "production";
  const baseRemota = /^(libsql|https?|wss?):\/\//.test(env.DATABASE_URL);

  // red de seguridad: una base remota tambien exige secretos reales aunque falte NODE_ENV
  if (esProduccion || baseRemota) {
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
      throw new Error("Configuracion invalida -> JWT_SECRET es obligatorio en produccion y debe tener al menos 32 caracteres.");
    }
    if (env.FRONTEND_URL.length === 0) {
      throw new Error("Configuracion invalida -> FRONTEND_URL es obligatorio en produccion.");
    }
  }

  if (Boolean(env.SEED_ADMIN_EMAIL) !== Boolean(env.SEED_ADMIN_PASSWORD)) {
    throw new Error("Configuracion invalida -> SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD deben definirse juntos.");
  }

  return {
    ...env,
    ES_PRODUCCION: esProduccion,
    JWT_SECRET: env.JWT_SECRET || SECRETO_SOLO_DESARROLLO,
    FRONTEND_URL: env.FRONTEND_URL.length > 0 ? env.FRONTEND_URL : ["http://localhost:5173"],
    // detras del proxy de render hay que confiar en 1 salto para leer la ip real del visitante
    TRUST_PROXY: env.TRUST_PROXY ?? (esProduccion ? 1 : 0),
  };
}

export const ENV = cargarEnv();
