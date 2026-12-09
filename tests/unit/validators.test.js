// pruebas unitarias de los esquemas zod (sin servidor ni base de datos).

import "../helpers.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { crearJugadorSchema, actualizarJugadorSchema } from "../../src/validators/jugadoresValidator.js";
import { crearUsuarioSchema, loginSchema } from "../../src/validators/authValidator.js";
import { crearTicketSchema, filtroTicketsSchema } from "../../src/validators/soporteValidator.js";
import { crearPartidoSchema } from "../../src/validators/partidosValidator.js";
import { crearFormacionSchema } from "../../src/validators/formacionesValidator.js";

const JUGADOR = { nombre: "Juvenal Test", dorsal: "99", posicion: "Delantero", edad: 21, altura: "1.80 m", pie: "Derecho", rol: "Reserva", estado: "Disponible" };

describe("validadores zod", () => {
  it("jugador: convierte numeros de formulario y aplica partidos = 0 por defecto", () => {
    const datos = crearJugadorSchema.parse(JUGADOR);
    assert.equal(datos.dorsal, 99);
    assert.equal(datos.partidos, 0);
  });

  it("jugador: rechaza dorsal fuera de rango y la edicion no inventa valores por defecto", () => {
    assert.equal(crearJugadorSchema.safeParse({ ...JUGADOR, dorsal: 120 }).success, false);
    assert.deepEqual(actualizarJugadorSchema.parse({ nombre: "Nuevo Nombre" }), { nombre: "Nuevo Nombre" });
  });

  it("usuario: aplica la politica de contraseñas (12+ caracteres, letras y numeros)", () => {
    const base = { nombre: "Ana Pérez", correo: "ANA@club.cl ", rol: "CUERPO_TECNICO", cargo: "Preparadora" };
    assert.equal(crearUsuarioSchema.safeParse({ ...base, password: "corta1" }).success, false);
    assert.equal(crearUsuarioSchema.safeParse({ ...base, password: "solamenteletras" }).success, false);
    const ok = crearUsuarioSchema.parse({ ...base, password: "ClaveSegura2026" });
    assert.equal(ok.correo, "ana@club.cl");
    assert.equal(crearUsuarioSchema.safeParse({ ...base, password: "ClaveSegura2026", rol: "SUPERUSUARIO" }).success, false);
  });

  it("login: normaliza el correo y exige ambos campos", () => {
    assert.equal(loginSchema.parse({ correo: " Admin@Club.CL ", password: "x" }).correo, "admin@club.cl");
    assert.equal(loginSchema.safeParse({ correo: "admin@club.cl" }).success, false);
  });

  it("soporte: valida largos minimos y descarta campos desconocidos como userId", () => {
    const ticket = crearTicketSchema.parse({
      nombreSolicitante: "Nicolás",
      asunto: "Problema real",
      descripcion: "Descripcion suficientemente larga",
      userId: "usr-intruso",
    });
    assert.equal(ticket.userId, undefined);
    assert.equal(ticket.prioridad, "Media");
    assert.equal(filtroTicketsSchema.safeParse({ estado: "Invalido" }).success, false);
  });

  it("partido: rechaza urls de escudo peligrosas y normaliza la sigla", () => {
    const base = { rival: "Everton", condicion: "Local", torneo: "Liga", fecha: "2026-11-28", hora: "19:00", estadio: "Monumental" };
    assert.equal(crearPartidoSchema.safeParse({ ...base, rivalEscudo: "javascript:alert(1)" }).success, false);
    assert.equal(crearPartidoSchema.parse({ ...base, siglaRival: "everton" }).siglaRival, "EVER");
    assert.equal(crearPartidoSchema.safeParse({ ...base, fecha: "28/11/2026" }).success, false);
  });

  it("formacion: limita titulares a 11 y aplica ajustes por defecto", () => {
    const jugador = { id: "jug-1", dorsal: 1, nombre: "B. Cortés", x: 50, y: 90 };
    const datos = crearFormacionSchema.parse({ nombre: "4-4-2", descripcion: "Bloque medio" });
    assert.equal(datos.alturaBloque, 60);
    assert.equal(crearFormacionSchema.safeParse({ ...datos, titulares: Array(12).fill(jugador) }).success, false);
  });
});
