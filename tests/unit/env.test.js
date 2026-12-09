// pruebas unitarias de la validacion de variables de entorno (config/env.js).

import "../helpers.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cargarEnv } from "../../src/config/env.js";

const SECRETO_VALIDO = "x".repeat(40);

describe("cargarEnv", () => {
  it("usa valores por defecto seguros en desarrollo", () => {
    const env = cargarEnv({});
    assert.equal(env.NODE_ENV, "development");
    assert.equal(env.PORT, 3001);
    assert.equal(env.JWT_EXPIRES_IN, "2h");
    assert.deepEqual(env.FRONTEND_URL, ["http://localhost:5173"]);
    assert.equal(env.TRUST_PROXY, 0);
  });

  it("falla en produccion si falta JWT_SECRET", () => {
    assert.throws(() => cargarEnv({ NODE_ENV: "production", FRONTEND_URL: "https://a.app" }), /JWT_SECRET/);
  });

  it("falla en produccion si JWT_SECRET es demasiado corto", () => {
    assert.throws(
      () => cargarEnv({ NODE_ENV: "production", JWT_SECRET: "corto", FRONTEND_URL: "https://a.app" }),
      /JWT_SECRET/
    );
  });

  it("exige JWT_SECRET si la base de datos es remota aunque falte NODE_ENV", () => {
    assert.throws(() => cargarEnv({ DATABASE_URL: "libsql://demo.turso.io" }), /JWT_SECRET/);
  });

  it("falla en produccion si falta FRONTEND_URL", () => {
    assert.throws(() => cargarEnv({ NODE_ENV: "production", JWT_SECRET: SECRETO_VALIDO }), /FRONTEND_URL/);
  });

  it("acepta una configuracion de produccion completa y confia en 1 proxy", () => {
    const env = cargarEnv({
      NODE_ENV: "production",
      JWT_SECRET: SECRETO_VALIDO,
      FRONTEND_URL: "https://albometrics.vercel.app/, https://preview.vercel.app",
    });
    assert.equal(env.ES_PRODUCCION, true);
    assert.equal(env.TRUST_PROXY, 1);
    assert.deepEqual(env.FRONTEND_URL, ["https://albometrics.vercel.app", "https://preview.vercel.app"]);
  });

  it("exige que SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD vayan juntos y con clave larga", () => {
    assert.throws(() => cargarEnv({ SEED_ADMIN_EMAIL: "admin@test.cl" }), /deben definirse juntos/);
    assert.throws(() => cargarEnv({ SEED_ADMIN_EMAIL: "admin@test.cl", SEED_ADMIN_PASSWORD: "corta" }), /12 caracteres/);
  });
});
