// genera ids cortos y aleatorios con prefijo legible (ej. "jug-1a2b3c4d").

import crypto from "node:crypto";

export const generarId = (prefijo) => `${prefijo}-${crypto.randomUUID().slice(0, 8)}`;

// fecha de hoy en formato AAAA-MM-DD
export const hoyIso = () => new Date().toISOString().slice(0, 10);
