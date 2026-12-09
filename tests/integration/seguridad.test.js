// pruebas de integracion de seguridad: headers de helmet, cors por lista blanca, /api/health sin datos internos,
// rate limit 429 (login, soporte y general) y arranque fallido sin JWT_SECRET en produccion.

import { ADMIN, levantarServidor, login, crearCuentaYLogin } from "../helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));

describe("seguridad http", () => {
  let srv;

  before(async () => {
    srv = await levantarServidor();
  });

  after(() => srv.cerrar());

  it("envia los headers de helmet con una csp estricta y sin x-powered-by", async () => {
    const { headers } = await srv.peticion("/api/health");
    assert.match(headers.get("content-security-policy"), /default-src 'none'/);
    assert.match(headers.get("content-security-policy"), /frame-ancestors 'none'/);
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(headers.get("x-frame-options"), "SAMEORIGIN");
    assert.ok(headers.get("strict-transport-security"));
    assert.equal(headers.get("x-powered-by"), null);
  });

  it("cors: permite solo el frontend configurado", async () => {
    const permitido = await srv.peticion("/api/health", { headers: { Origin: "http://localhost:5173" } });
    assert.equal(permitido.headers.get("access-control-allow-origin"), "http://localhost:5173");

    const ajeno = await srv.peticion("/api/health", { headers: { Origin: "https://sitio-malicioso.com" } });
    assert.equal(ajeno.headers.get("access-control-allow-origin"), null);
  });

  it("/api/health responde sin exponer conteos de usuarios ni datos internos", async () => {
    const health = await srv.peticion("/api/health");
    assert.equal(health.status, 200);
    assert.deepEqual(health.datos, { ok: true, servicio: "AlboMetrics API", version: "2.0.0", baseDeDatos: "conectada" });
  });

  it("swagger ya no esta expuesto en runtime", async () => {
    assert.equal((await srv.peticion("/api-docs")).status, 404);
  });
});

describe("rate limit (429)", () => {
  let srv;
  let tokenAnalista;

  before(async () => {
    srv = await levantarServidor({
      limites: { general: { maximo: 40 }, login: { maximo: 3 }, soporte: { maximo: 2 } },
    });
    // las sesiones se abren antes: una vez bloqueada la ip, ni siquiera un login correcto pasa
    const tokenAdmin = await login(srv, ADMIN.correo, ADMIN.password);
    tokenAnalista = await crearCuentaYLogin(srv, tokenAdmin, "ANALISTA_LECTURA", "spam@albometrics.test");
  });

  after(() => srv.cerrar());

  it("login: corta tras 3 intentos fallidos desde la misma ip", async () => {
    const intentar = () =>
      srv.peticion("/api/v1/auth/login", { metodo: "POST", body: { correo: "nadie@albometrics.test", password: "x" } });

    for (let i = 0; i < 3; i += 1) {
      assert.equal((await intentar()).status, 401);
    }
    const bloqueado = await intentar();
    assert.equal(bloqueado.status, 429);
    assert.equal(bloqueado.datos.ok, false);
    assert.ok(bloqueado.headers.get("ratelimit"));

    // con la ip bloqueada tampoco pasa la clave correcta
    const correcto = await srv.peticion("/api/v1/auth/login", { metodo: "POST", body: ADMIN });
    assert.equal(correcto.status, 429);
  });

  it("soporte: limita la creacion de tickets pero no la lectura", async () => {
    const token = tokenAnalista;
    const ticket = { nombreSolicitante: "Spam Test", asunto: "Ticket repetido", descripcion: "Intento de crear muchos tickets." };

    assert.equal((await srv.peticion("/api/v1/soporte", { metodo: "POST", token, body: ticket })).status, 201);
    assert.equal((await srv.peticion("/api/v1/soporte", { metodo: "POST", token, body: ticket })).status, 201);
    assert.equal((await srv.peticion("/api/v1/soporte", { metodo: "POST", token, body: ticket })).status, 429);
    assert.equal((await srv.peticion("/api/v1/soporte", { token })).status, 200);
  });

  it("general: corta cualquier ruta al superar el maximo por ventana, salvo el health check", async () => {
    let ultimo;
    for (let i = 0; i < 45; i += 1) {
      ultimo = await srv.peticion("/api/v1/auth/me");
    }
    assert.equal(ultimo.status, 429);

    // el hosting y el aviso de "despertando servidor" siempre pueden consultar el estado
    assert.equal((await srv.peticion("/api/health")).status, 200);
  });
});

describe("arranque del servidor", () => {
  it("termina con codigo 1 si falta JWT_SECRET en produccion", () => {
    const resultado = spawnSync(process.execPath, ["src/index.js"], {
      cwd: RAIZ,
      encoding: "utf8",
      timeout: 15_000,
      env: { PATH: process.env.PATH, NODE_ENV: "production", DATABASE_URL: ":memory:", FRONTEND_URL: "https://albometrics.app" },
    });
    assert.equal(resultado.status, 1);
    assert.match(resultado.stderr, /JWT_SECRET es obligatorio/);
  });
});
