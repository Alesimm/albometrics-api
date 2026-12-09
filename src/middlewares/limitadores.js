// limitadores de peticiones por ip (express-rate-limit).
// general: protege toda la api; login: solo cuenta intentos fallidos; soporte: frena el spam de tickets;
// sincronizar: evita gastar la cuota de las fuentes externas con sincronizaciones manuales seguidas.
// los limites se pueden ajustar al crear la app (las pruebas usan valores bajos).

import { rateLimit } from "express-rate-limit";

export const LIMITES_POR_DEFECTO = {
  general: { ventanaMs: 15 * 60 * 1000, maximo: 300 },
  login: { ventanaMs: 15 * 60 * 1000, maximo: 10 },
  soporte: { ventanaMs: 60 * 60 * 1000, maximo: 10 },
  sincronizar: { ventanaMs: 60 * 60 * 1000, maximo: 6 },
};

function crearLimitador({ ventanaMs, maximo }, mensaje, extra = {}) {
  return rateLimit({
    windowMs: ventanaMs,
    limit: maximo,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { ok: false, mensaje },
    ...extra,
  });
}

export function crearLimitadores(limites = {}) {
  const config = {
    general: { ...LIMITES_POR_DEFECTO.general, ...limites.general },
    login: { ...LIMITES_POR_DEFECTO.login, ...limites.login },
    soporte: { ...LIMITES_POR_DEFECTO.soporte, ...limites.soporte },
    sincronizar: { ...LIMITES_POR_DEFECTO.sincronizar, ...limites.sincronizar },
  };

  return {
    general: crearLimitador(config.general, "Demasiadas peticiones. Intenta nuevamente en unos minutos."),
    login: crearLimitador(config.login, "Demasiados intentos fallidos. Intenta nuevamente mas tarde.", {
      skipSuccessfulRequests: true,
    }),
    // solo limita la creacion de tickets, no la lectura
    soporte: crearLimitador(config.soporte, "Alcanzaste el maximo de tickets por hora. Intenta mas tarde.", {
      skip: (req) => req.method !== "POST",
    }),
    sincronizar: crearLimitador(config.sincronizar, "Alcanzaste el maximo de sincronizaciones por hora. Intenta mas tarde."),
  };
}
