// acceso a datos de la tabla usuarios (solo sql, sin reglas de negocio).

import { consultarUno, consultarTodos, insertar, actualizarPorId, ejecutar } from "../database/db.js";

export const buscarUsuarioPorId = (id) => consultarUno("SELECT * FROM usuarios WHERE id = ?", [id]);

export const buscarUsuarioPorCorreo = (correo) => consultarUno("SELECT * FROM usuarios WHERE correo = ?", [correo]);

export const listarUsuarios = () =>
  consultarTodos("SELECT id, nombre, correo, rol, cargo, creadoEn FROM usuarios ORDER BY creadoEn ASC");

export const insertarUsuario = (usuario) => insertar("usuarios", usuario);

export const actualizarUsuario = (id, cambios) => actualizarPorId("usuarios", id, cambios);

// sube la version del token: todos los jwt emitidos antes dejan de ser validos
export const incrementarTokenVersion = (id) =>
  ejecutar("UPDATE usuarios SET tokenVersion = tokenVersion + 1 WHERE id = ?", [id]);
