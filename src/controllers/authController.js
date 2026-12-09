// controlador de autenticacion y cuentas: traduce http <-> authService.

import * as authService from "../services/authService.js";

// post /api/v1/auth/login -> { token, usuario }
export async function login(req, res) {
  const { correo, password } = req.validado.body;
  const sesion = await authService.iniciarSesion(correo, password);
  res.json({ ok: true, ...sesion });
}

// get /api/v1/auth/me -> valida la sesion activa y entrega un token renovado
export async function me(req, res) {
  const sesion = await authService.renovarSesion(req.usuario.id);
  res.json({ ok: true, ...sesion });
}

// post /api/v1/auth/logout -> cierre de sesion global (invalida todos los tokens de la cuenta)
export async function logout(req, res) {
  await authService.cerrarSesionGlobal(req.usuario.id);
  res.json({ ok: true, mensaje: "Sesion cerrada en todos los dispositivos." });
}

// put /api/v1/auth/password -> cambia la contraseña e invalida las demas sesiones
export async function cambiarPassword(req, res) {
  const { passwordActual, passwordNueva } = req.validado.body;
  const sesion = await authService.cambiarPassword(req.usuario.id, passwordActual, passwordNueva);
  res.json({ ok: true, mensaje: "Contraseña actualizada.", ...sesion });
}

// get /api/v1/usuarios -> lista de cuentas (solo admin)
export async function listarUsuarios(req, res) {
  const usuarios = await authService.obtenerUsuarios();
  res.json({ ok: true, total: usuarios.length, usuarios });
}

// post /api/v1/usuarios -> crea una cuenta nueva (solo admin, no hay registro publico)
export async function crearUsuario(req, res) {
  const usuario = await authService.crearUsuario(req.validado.body);
  res.status(201).json({ ok: true, mensaje: "Cuenta creada correctamente.", usuario });
}

// delete /api/v1/usuarios/:id -> elimina una cuenta (solo admin, nunca la propia)
export async function eliminarUsuario(req, res) {
  const usuario = await authService.eliminarUsuario(req.validado.params.id, req.usuario.id);
  res.json({ ok: true, mensaje: `Cuenta de ${usuario.nombre} eliminada.` });
}
