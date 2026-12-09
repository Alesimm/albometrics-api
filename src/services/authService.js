// reglas de autenticacion: login con bloqueo progresivo, emision de jwt con tokenVersion,
// cierre de sesion global, cambio de contraseña y alta / baja de cuentas (solo admin).

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { ENV } from "../config/env.js";
import {
  buscarUsuarioPorId,
  buscarUsuarioPorCorreo,
  insertarUsuario,
  actualizarUsuario,
  incrementarTokenVersion,
  listarUsuarios,
  eliminarUsuario as borrarUsuario,
} from "../repositories/usuariosRepository.js";
import { ErrorHttp, noEncontrado } from "../utils/errorHttp.js";
import { generarId } from "../utils/ids.js";

const RONDAS_BCRYPT = 10;
export const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO_BASE = 15;
const MINUTOS_BLOQUEO_MAXIMO = 24 * 60;
const MENSAJE_CREDENCIALES = "Correo o contraseña incorrectos.";
const MENSAJE_BLOQUEO = "Demasiados intentos fallidos. Intenta nuevamente mas tarde.";

// hash de relleno para comparar aunque el correo no exista (mismo tiempo de respuesta)
const HASH_RELLENO = bcrypt.hashSync("relleno-para-tiempo-constante", RONDAS_BCRYPT);

// datos del usuario que se pueden mostrar (nunca el hash ni los contadores internos)
export function usuarioPublico(fila) {
  return { id: fila.id, nombre: fila.nombre, correo: fila.correo, rol: fila.rol, cargo: fila.cargo };
}

// bloqueo progresivo: desde el 5to fallo bloquea 15, 30, 60... minutos (maximo 24 h)
export function calcularBloqueo(intentosFallidos, ahora = Date.now()) {
  if (intentosFallidos < MAX_INTENTOS) return null;
  const minutos = Math.min(MINUTOS_BLOQUEO_BASE * 2 ** (intentosFallidos - MAX_INTENTOS), MINUTOS_BLOQUEO_MAXIMO);
  return new Date(ahora + minutos * 60 * 1000).toISOString();
}

function firmarToken(fila) {
  return jwt.sign({ sub: fila.id, rol: fila.rol, tv: fila.tokenVersion }, ENV.JWT_SECRET, {
    expiresIn: ENV.JWT_EXPIRES_IN,
    algorithm: "HS256",
  });
}

export async function iniciarSesion(correo, password) {
  const fila = await buscarUsuarioPorCorreo(correo);

  if (!fila) {
    await bcrypt.compare(password, HASH_RELLENO);
    throw new ErrorHttp(401, MENSAJE_CREDENCIALES);
  }

  if (fila.bloqueadoHasta && new Date(fila.bloqueadoHasta).getTime() > Date.now()) {
    throw new ErrorHttp(429, MENSAJE_BLOQUEO);
  }

  const coincide = await bcrypt.compare(password, fila.passwordHash);

  if (!coincide) {
    const intentos = fila.intentosFallidos + 1;
    await actualizarUsuario(fila.id, { intentosFallidos: intentos, bloqueadoHasta: calcularBloqueo(intentos) });
    throw new ErrorHttp(401, MENSAJE_CREDENCIALES);
  }

  if (fila.intentosFallidos > 0 || fila.bloqueadoHasta) {
    await actualizarUsuario(fila.id, { intentosFallidos: 0, bloqueadoHasta: null });
  }

  return { token: firmarToken(fila), usuario: usuarioPublico(fila) };
}

// renueva el token de una sesion valida (el middleware ya verifico tokenVersion)
export async function renovarSesion(idUsuario) {
  const fila = await buscarUsuarioPorId(idUsuario);
  return { token: firmarToken(fila), usuario: usuarioPublico(fila) };
}

// cierre de sesion global: invalida todos los tokens emitidos para la cuenta
export async function cerrarSesionGlobal(idUsuario) {
  await incrementarTokenVersion(idUsuario);
}

export async function cambiarPassword(idUsuario, passwordActual, passwordNueva) {
  const fila = await buscarUsuarioPorId(idUsuario);

  if (!(await bcrypt.compare(passwordActual, fila.passwordHash))) {
    throw new ErrorHttp(400, "La contraseña actual no es correcta.");
  }

  await actualizarUsuario(idUsuario, {
    passwordHash: await bcrypt.hash(passwordNueva, RONDAS_BCRYPT),
    tokenVersion: fila.tokenVersion + 1,
  });

  // entrega un token nuevo para que la sesion actual siga activa
  return renovarSesion(idUsuario);
}

export async function crearUsuario({ nombre, correo, password, rol, cargo }) {
  if (await buscarUsuarioPorCorreo(correo)) {
    throw new ErrorHttp(409, "Ya existe una cuenta con ese correo.");
  }

  const nuevo = {
    id: generarId("usr"),
    nombre,
    correo,
    passwordHash: await bcrypt.hash(password, RONDAS_BCRYPT),
    rol,
    cargo,
    creadoEn: new Date().toISOString(),
  };

  await insertarUsuario(nuevo);
  return usuarioPublico(nuevo);
}

export const obtenerUsuarios = () => listarUsuarios();

// baja de una cuenta: un admin no puede eliminarse a si mismo (siempre queda al menos un admin)
export async function eliminarUsuario(id, idSolicitante) {
  if (id === idSolicitante) throw new ErrorHttp(400, "No puedes eliminar tu propia cuenta.");
  const fila = await buscarUsuarioPorId(id);
  if (!fila) throw noEncontrado("Cuenta no encontrada.");
  await borrarUsuario(id);
  return usuarioPublico(fila);
}
