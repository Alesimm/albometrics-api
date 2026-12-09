// pruebas unitarias del calculo de bloqueo progresivo por intentos fallidos.

import "../helpers.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calcularBloqueo, MAX_INTENTOS } from "../../src/services/authService.js";

const AHORA = Date.UTC(2026, 11, 8, 12, 0, 0);
const minutosDeBloqueo = (intentos) => (new Date(calcularBloqueo(intentos, AHORA)).getTime() - AHORA) / 60000;

describe("calcularBloqueo", () => {
  it("no bloquea antes del limite de intentos", () => {
    assert.equal(calcularBloqueo(MAX_INTENTOS - 1, AHORA), null);
  });

  it("duplica el tiempo de bloqueo en cada fallo extra", () => {
    assert.equal(minutosDeBloqueo(MAX_INTENTOS), 15);
    assert.equal(minutosDeBloqueo(MAX_INTENTOS + 1), 30);
    assert.equal(minutosDeBloqueo(MAX_INTENTOS + 2), 60);
  });

  it("nunca bloquea mas de 24 horas", () => {
    assert.equal(minutosDeBloqueo(MAX_INTENTOS + 20), 24 * 60);
  });
});
