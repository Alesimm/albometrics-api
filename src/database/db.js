// conexion a la base de datos con @libsql/client.
// en produccion apunta a turso (libsql://...), en desarrollo a un archivo local y en pruebas a :memory:.
// expone funciones cortas que devuelven objetos planos para que los repositorios no dependan del cliente.

import { createClient } from "@libsql/client";
import { ENV } from "../config/env.js";
import { SENTENCIAS_ESQUEMA } from "./schema.js";

export const db = createClient({
  url: ENV.DATABASE_URL,
  authToken: ENV.DATABASE_AUTH_TOKEN,
});

let inicializada = false;

// crea las tablas si no existen (idempotente) y activa las llaves foraneas
export async function initDb() {
  if (inicializada) return;
  await db.execute("PRAGMA foreign_keys = ON");
  await db.batch(SENTENCIAS_ESQUEMA, "write");
  inicializada = true;
}

// devuelve todas las filas como objetos planos
export async function consultarTodos(sql, args = []) {
  const resultado = await db.execute({ sql, args });
  return resultado.rows.map((fila) => ({ ...fila }));
}

// devuelve la primera fila o null
export async function consultarUno(sql, args = []) {
  const filas = await consultarTodos(sql, args);
  return filas[0] || null;
}

// ejecuta insert, update o delete y devuelve cuantas filas cambiaron
export async function ejecutar(sql, args = []) {
  const resultado = await db.execute({ sql, args });
  return resultado.rowsAffected;
}

// ejecuta varias escrituras en una sola transaccion (todo o nada)
export async function ejecutarLote(sentencias) {
  await db.batch(sentencias, "write");
}

// arma un insert a partir de un objeto; las columnas siempre vienen del codigo (datos ya validados con zod)
export function sentenciaInsertar(tabla, datos) {
  const columnas = Object.keys(datos);
  return {
    sql: `INSERT INTO ${tabla} (${columnas.join(", ")}) VALUES (${columnas.map(() => "?").join(", ")})`,
    args: columnas.map((c) => datos[c] ?? null),
  };
}

// arma un update por id con solo las columnas recibidas
export function sentenciaActualizar(tabla, id, cambios) {
  const columnas = Object.keys(cambios);
  return {
    sql: `UPDATE ${tabla} SET ${columnas.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`,
    args: [...columnas.map((c) => cambios[c] ?? null), id],
  };
}

export async function insertar(tabla, datos) {
  const { sql, args } = sentenciaInsertar(tabla, datos);
  await ejecutar(sql, args);
}

export async function actualizarPorId(tabla, id, cambios) {
  if (Object.keys(cambios).length === 0) return 0;
  const { sql, args } = sentenciaActualizar(tabla, id, cambios);
  return ejecutar(sql, args);
}
