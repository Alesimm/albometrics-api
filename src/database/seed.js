// carga inicial de la base de datos.
// - inicializarBase(): crea las tablas, carga los datos base si el plantel esta vacio y asegura el admin inicial.
// - el unico admin se crea desde SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD (nunca hay contraseñas en el codigo).
// - "npm run seed" reinicia solo los datos deportivos de ejemplo; nunca borra cuentas de usuario.

import { ENV } from "../config/env.js";
import { initDb, consultarUno, ejecutarLote, sentenciaInsertar } from "./db.js";
import { buscarUsuarioPorCorreo } from "../repositories/usuariosRepository.js";
import { crearUsuario } from "../services/authService.js";
import { limpiarCuotasAntiguas } from "../external/cuota.js";
import {
  JUGADORES_SEED,
  DIRECTRICES_SEED,
  PARTIDOS_SEED,
  FORMACIONES_SEED,
  MEDICO_SEED,
  SOPORTE_SEED,
} from "./datosBase.js";

// "npm run seed" tambien borra la cache externa para que la proxima sincronizacion parta limpia
const TABLAS_DEPORTIVAS = ["external_cache", "directrices", "registros_medicos", "tickets_soporte", "formaciones", "partidos", "jugadores"];

// adapta partidos y formaciones a sus columnas json
function filaPartido({ goleadores, goleadoresRival, estadisticas, ...resto }) {
  return {
    ...resto,
    goleadoresJson: goleadores ? JSON.stringify(goleadores) : null,
    goleadoresRivalJson: goleadoresRival ? JSON.stringify(goleadoresRival) : null,
    estadisticasJson: estadisticas ? JSON.stringify(estadisticas) : null,
  };
}

function filaFormacion({ titulares, suplentes, ...resto }) {
  return { ...resto, titularesJson: JSON.stringify(titulares), suplentesJson: JSON.stringify(suplentes) };
}

// inserta los datos deportivos de ejemplo en una sola transaccion
export async function sembrarDatosBase({ forzar = false } = {}) {
  const hayJugadores = await consultarUno("SELECT COUNT(*) AS total FROM jugadores");
  if (!forzar && hayJugadores.total > 0) return false;

  const sentencias = [
    ...(forzar ? TABLAS_DEPORTIVAS.map((tabla) => `DELETE FROM ${tabla}`) : []),
    ...JUGADORES_SEED.map((j) => sentenciaInsertar("jugadores", j)),
    ...DIRECTRICES_SEED.map((d) => sentenciaInsertar("directrices", d)),
    ...PARTIDOS_SEED.map((p) => sentenciaInsertar("partidos", filaPartido(p))),
    ...FORMACIONES_SEED.map((f) => sentenciaInsertar("formaciones", filaFormacion(f))),
    ...MEDICO_SEED.map((m) => sentenciaInsertar("registros_medicos", m)),
    // los tickets de ejemplo no tienen dueño: solo los ve un ADMIN
    ...SOPORTE_SEED.map((t) => sentenciaInsertar("tickets_soporte", { ...t, userId: null })),
  ];

  await ejecutarLote(sentencias);
  return true;
}

// crea el admin inicial si esta configurado y aun no existe (no cambia la clave de uno existente)
export async function asegurarAdminInicial(config = ENV) {
  if (!config.SEED_ADMIN_EMAIL) return false;

  const correo = config.SEED_ADMIN_EMAIL.trim().toLowerCase();
  if (await buscarUsuarioPorCorreo(correo)) return false;

  await crearUsuario({
    nombre: config.SEED_ADMIN_NOMBRE,
    correo,
    password: config.SEED_ADMIN_PASSWORD,
    rol: "ADMIN",
    cargo: "Administración de la Plataforma",
  });
  return true;
}

export async function inicializarBase() {
  await initDb();
  const datosCargados = await sembrarDatosBase();
  const adminCreado = await asegurarAdminInicial();
  await limpiarCuotasAntiguas();

  if (ENV.NODE_ENV === "test") return;
  if (datosCargados) console.log("[seed] datos deportivos de ejemplo cargados.");
  if (adminCreado) console.log("[seed] cuenta ADMIN inicial creada desde SEED_ADMIN_EMAIL.");

  const totalUsuarios = await consultarUno("SELECT COUNT(*) AS total FROM usuarios");
  if (totalUsuarios.total === 0) {
    console.warn("[seed] no hay cuentas: define SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD para crear el admin inicial.");
  }
}

// "npm run seed": reinicia los datos deportivos de ejemplo y asegura el admin
if (process.argv[1]?.replace(/\\/g, "/").endsWith("src/database/seed.js")) {
  try {
    await initDb();
    await sembrarDatosBase({ forzar: true });
    await asegurarAdminInicial();
    console.log("[seed] datos deportivos reiniciados.");
    process.exit(0);
  } catch (error) {
    console.error("[seed] error al poblar la base de datos:", error.message);
    process.exit(1);
  }
}
