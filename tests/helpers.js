// utilidades compartidas por las pruebas de integracion.
// configura el entorno de prueba (bd :memory:, secreto de prueba y admin inicial) ANTES de cargar el servidor,
// levanta la app en un puerto libre y ofrece atajos para peticiones, login y creacion de cuentas.

import { once } from "node:events";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = ":memory:";
process.env.JWT_SECRET = "secreto-de-pruebas-albometrics-0123456789";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.SEED_ADMIN_EMAIL = "admin@albometrics.test";
process.env.SEED_ADMIN_PASSWORD = "ClaveAdminPrueba2026";

export const ADMIN = { correo: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD };
export const CLAVE_PRUEBA = "ClaveCuentaPrueba2026";

// limites altos por defecto para que las pruebas funcionales no choquen con el rate limit
const LIMITES_HOLGADOS = {
  general: { maximo: 10_000 },
  login: { maximo: 1_000 },
  soporte: { maximo: 1_000 },
};

export async function levantarServidor({ limites = {}, ...opciones } = {}) {
  const { inicializarBase } = await import("../src/database/seed.js");
  const { crearApp } = await import("../src/app.js");
  await inicializarBase();

  const server = crearApp({ limites: { ...LIMITES_HOLGADOS, ...limites }, ...opciones }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;

  return {
    base,
    peticion: (ruta, opciones) => peticion(base, ruta, opciones),
    cerrar: () => new Promise((resolve) => server.close(resolve)),
  };
}

// peticion http que devuelve { status, datos, headers }
export async function peticion(base, ruta, { metodo = "GET", token, body, headers = {} } = {}) {
  const res = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
  });

  const esJson = (res.headers.get("content-type") || "").includes("application/json");
  return { status: res.status, datos: esJson ? await res.json() : await res.text(), headers: res.headers };
}

export async function login(srv, correo, password) {
  const res = await srv.peticion("/api/v1/auth/login", { metodo: "POST", body: { correo, password } });
  return res.datos.token;
}

// crea una cuenta con el admin y devuelve su token (helper limpio, sin contraseñas en el codigo de la app)
export async function crearCuentaYLogin(srv, tokenAdmin, rol, correo) {
  const res = await srv.peticion("/api/v1/usuarios", {
    metodo: "POST",
    token: tokenAdmin,
    body: { nombre: `Cuenta ${rol}`, correo, password: CLAVE_PRUEBA, rol, cargo: "Cuenta de prueba" },
  });
  if (res.status !== 201) throw new Error(`No se pudo crear la cuenta de prueba: ${res.datos.mensaje}`);
  return login(srv, correo, CLAVE_PRUEBA);
}
