// pruebas de integracion de privacidad en soporte:
// solo ADMIN ve todos los tickets; cada cuenta ve unicamente los suyos y nunca emails ajenos.

import { ADMIN, levantarServidor, login, crearCuentaYLogin } from "../helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

let srv;
let tokenAdmin;
let tokenTecnico;
let tokenAnalista;

const TICKET = { nombreSolicitante: "Nicolás Córdova", asunto: "Prueba automatica", descripcion: "Ticket generado desde la suite de pruebas." };

describe("soporte: privacidad por dueño", () => {
  before(async () => {
    srv = await levantarServidor();
    tokenAdmin = await login(srv, ADMIN.correo, ADMIN.password);
    tokenTecnico = await crearCuentaYLogin(srv, tokenAdmin, "CUERPO_TECNICO", "tecnico@albometrics.test");
    tokenAnalista = await crearCuentaYLogin(srv, tokenAdmin, "ANALISTA_LECTURA", "analista@albometrics.test");
  });

  after(() => srv.cerrar());

  it("cada cuenta ve solo sus tickets; el admin ve todos", async () => {
    const delAnalista = await srv.peticion("/api/v1/soporte", { metodo: "POST", token: tokenAnalista, body: TICKET });
    assert.equal(delAnalista.status, 201);
    assert.equal(delAnalista.datos.ticket.email, "analista@albometrics.test");
    assert.equal(delAnalista.datos.ticket.userId, undefined);

    const delTecnico = await srv.peticion("/api/v1/soporte", {
      metodo: "POST",
      token: tokenTecnico,
      body: { ...TICKET, email: "contacto.tecnico@albometrics.test", userId: "usr-falso" },
    });
    assert.equal(delTecnico.status, 201);

    const listaAnalista = await srv.peticion("/api/v1/soporte", { token: tokenAnalista });
    assert.equal(listaAnalista.status, 200);
    assert.deepEqual(listaAnalista.datos.tickets.map((t) => t.id), [delAnalista.datos.ticket.id]);
    assert.ok(listaAnalista.datos.tickets.every((t) => t.email === "analista@albometrics.test"));

    const listaTecnico = await srv.peticion("/api/v1/soporte", { token: tokenTecnico });
    assert.deepEqual(listaTecnico.datos.tickets.map((t) => t.id), [delTecnico.datos.ticket.id]);

    // el admin ve los 4 tickets de ejemplo + los 2 nuevos
    const listaAdmin = await srv.peticion("/api/v1/soporte", { token: tokenAdmin });
    assert.equal(listaAdmin.datos.total, 6);
  });

  it("el filtro por estado respeta la privacidad y valida valores", async () => {
    const abiertosAnalista = await srv.peticion("/api/v1/soporte?estado=Abierto", { token: tokenAnalista });
    assert.equal(abiertosAnalista.datos.total, 1);

    const abiertosAdmin = await srv.peticion("/api/v1/soporte?estado=Abierto", { token: tokenAdmin });
    assert.equal(abiertosAdmin.datos.total, 4);

    assert.equal((await srv.peticion("/api/v1/soporte?estado=Invalido", { token: tokenAnalista })).status, 400);
  });

  it("solo admin cambia estados y elimina tickets (403 para el resto)", async () => {
    const tk = await srv.peticion("/api/v1/soporte", { metodo: "POST", token: tokenAnalista, body: TICKET });
    const id = tk.datos.ticket.id;

    assert.equal((await srv.peticion(`/api/v1/soporte/${id}/estado`, { metodo: "PATCH", token: tokenAnalista, body: { estado: "Resuelto" } })).status, 403);
    assert.equal((await srv.peticion(`/api/v1/soporte/${id}`, { metodo: "DELETE", token: tokenTecnico })).status, 403);

    const patch = await srv.peticion(`/api/v1/soporte/${id}/estado`, { metodo: "PATCH", token: tokenAdmin, body: { estado: "Resuelto" } });
    assert.equal(patch.status, 200);
    assert.equal(patch.datos.ticket.estado, "Resuelto");

    assert.equal((await srv.peticion(`/api/v1/soporte/${id}`, { metodo: "DELETE", token: tokenAdmin })).status, 200);
  });

  it("valida el contenido del ticket (400)", async () => {
    const invalido = await srv.peticion("/api/v1/soporte", {
      metodo: "POST",
      token: tokenAnalista,
      body: { nombreSolicitante: "Al", email: "sin-arroba", asunto: "Corto", descripcion: "Muy corto" },
    });
    assert.equal(invalido.status, 400);
  });
});
