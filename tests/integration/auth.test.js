// pruebas de integracion de autenticacion: login, /me, tokenVersion (logout global y cambio de clave),
// creacion de cuentas solo por admin y bloqueo progresivo por intentos fallidos.

import { ADMIN, CLAVE_PRUEBA, levantarServidor, login, crearCuentaYLogin } from "../helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { buscarUsuarioPorCorreo, actualizarUsuario } from "../../src/repositories/usuariosRepository.js";

let srv;
let tokenAdmin;

describe("autenticacion y cuentas", () => {
  before(async () => {
    srv = await levantarServidor();
    tokenAdmin = await login(srv, ADMIN.correo, ADMIN.password);
  });

  after(() => srv.cerrar());

  it("el admin inicial (desde variables de entorno) inicia sesion y /me renueva el token", async () => {
    assert.ok(tokenAdmin);

    const me = await srv.peticion("/api/v1/auth/me", { token: tokenAdmin });
    assert.equal(me.status, 200);
    assert.equal(me.datos.usuario.rol, "ADMIN");
    assert.equal(me.datos.usuario.passwordHash, undefined);
    assert.ok(me.datos.token);
  });

  it("rechaza credenciales invalidas (401), campos faltantes (400) y peticiones sin token (401)", async () => {
    const malo = await srv.peticion("/api/v1/auth/login", { metodo: "POST", body: { correo: ADMIN.correo, password: "incorrecta" } });
    assert.equal(malo.status, 401);

    const inexistente = await srv.peticion("/api/v1/auth/login", { metodo: "POST", body: { correo: "nadie@x.cl", password: "x" } });
    assert.equal(inexistente.status, 401);
    assert.equal(inexistente.datos.mensaje, malo.datos.mensaje);

    const incompleto = await srv.peticion("/api/v1/auth/login", { metodo: "POST", body: { correo: ADMIN.correo } });
    assert.equal(incompleto.status, 400);

    const sinToken = await srv.peticion("/api/v1/auth/me");
    assert.equal(sinToken.status, 401);

    const tokenFalso = await srv.peticion("/api/v1/auth/me", { token: "abc.def.ghi" });
    assert.equal(tokenFalso.status, 401);
  });

  it("solo ADMIN crea cuentas y se aplica la politica de contraseñas", async () => {
    const tokenTecnico = await crearCuentaYLogin(srv, tokenAdmin, "CUERPO_TECNICO", "tecnico@albometrics.test");
    assert.ok(tokenTecnico);

    const nueva = { nombre: "Otra Cuenta", correo: "otra@albometrics.test", password: CLAVE_PRUEBA, rol: "ANALISTA_LECTURA", cargo: "Scouting" };

    const prohibido = await srv.peticion("/api/v1/usuarios", { metodo: "POST", token: tokenTecnico, body: nueva });
    assert.equal(prohibido.status, 403);

    const debil = await srv.peticion("/api/v1/usuarios", { metodo: "POST", token: tokenAdmin, body: { ...nueva, password: "123456" } });
    assert.equal(debil.status, 400);

    const duplicada = await srv.peticion("/api/v1/usuarios", {
      metodo: "POST",
      token: tokenAdmin,
      body: { ...nueva, correo: "tecnico@albometrics.test" },
    });
    assert.equal(duplicada.status, 409);

    const lista = await srv.peticion("/api/v1/usuarios", { token: tokenAdmin });
    assert.equal(lista.status, 200);
    assert.ok(lista.datos.usuarios.every((u) => u.passwordHash === undefined));
  });

  it("logout global incrementa tokenVersion e invalida los tokens anteriores", async () => {
    const token = await crearCuentaYLogin(srv, tokenAdmin, "ANALISTA_LECTURA", "logout@albometrics.test");
    const otroDispositivo = await login(srv, "logout@albometrics.test", CLAVE_PRUEBA);

    const antes = await buscarUsuarioPorCorreo("logout@albometrics.test");
    const salida = await srv.peticion("/api/v1/auth/logout", { metodo: "POST", token });
    assert.equal(salida.status, 200);

    const despues = await buscarUsuarioPorCorreo("logout@albometrics.test");
    assert.equal(despues.tokenVersion, antes.tokenVersion + 1);

    assert.equal((await srv.peticion("/api/v1/auth/me", { token })).status, 401);
    assert.equal((await srv.peticion("/api/v1/jugadores", { token: otroDispositivo })).status, 401);

    // una sesion nueva vuelve a funcionar
    const nuevo = await login(srv, "logout@albometrics.test", CLAVE_PRUEBA);
    assert.equal((await srv.peticion("/api/v1/auth/me", { token: nuevo })).status, 200);
  });

  it("cambiar la contraseña invalida los tokens anteriores y entrega uno nuevo", async () => {
    const correo = "clave@albometrics.test";
    const tokenViejo = await crearCuentaYLogin(srv, tokenAdmin, "ANALISTA_LECTURA", correo);

    const claveIncorrecta = await srv.peticion("/api/v1/auth/password", {
      metodo: "PUT",
      token: tokenViejo,
      body: { passwordActual: "no-es-la-clave", passwordNueva: "NuevaClaveSegura2026" },
    });
    assert.equal(claveIncorrecta.status, 400);

    const cambio = await srv.peticion("/api/v1/auth/password", {
      metodo: "PUT",
      token: tokenViejo,
      body: { passwordActual: CLAVE_PRUEBA, passwordNueva: "NuevaClaveSegura2026" },
    });
    assert.equal(cambio.status, 200);

    assert.equal((await srv.peticion("/api/v1/auth/me", { token: tokenViejo })).status, 401);
    assert.equal((await srv.peticion("/api/v1/auth/me", { token: cambio.datos.token })).status, 200);
    assert.ok(await login(srv, correo, "NuevaClaveSegura2026"));
  });

  it("bloquea la cuenta tras 5 intentos fallidos, incluso con la clave correcta, y se libera al expirar", async () => {
    const correo = "bloqueo@albometrics.test";
    await crearCuentaYLogin(srv, tokenAdmin, "ANALISTA_LECTURA", correo);
    const intentar = (password) => srv.peticion("/api/v1/auth/login", { metodo: "POST", body: { correo, password } });

    for (let i = 0; i < 5; i += 1) {
      assert.equal((await intentar("clave-equivocada")).status, 401);
    }

    const bloqueado = await intentar(CLAVE_PRUEBA);
    assert.equal(bloqueado.status, 429);

    const fila = await buscarUsuarioPorCorreo(correo);
    assert.equal(fila.intentosFallidos, 5);
    assert.ok(new Date(fila.bloqueadoHasta).getTime() > Date.now());

    // simulamos que el bloqueo ya expiro
    await actualizarUsuario(fila.id, { bloqueadoHasta: new Date(Date.now() - 1000).toISOString() });

    const liberado = await intentar(CLAVE_PRUEBA);
    assert.equal(liberado.status, 200);

    const reiniciado = await buscarUsuarioPorCorreo(correo);
    assert.equal(reiniciado.intentosFallidos, 0);
    assert.equal(reiniciado.bloqueadoHasta, null);
  });
});
