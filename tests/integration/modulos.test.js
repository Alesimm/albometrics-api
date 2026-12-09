// pruebas de integracion de los modulos deportivos con RBAC:
// plantel v1/v2 y directrices, centro medico, formaciones, calendario y respuestas json de error.

import { ADMIN, levantarServidor, login, crearCuentaYLogin } from "../helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

let srv;
let tokenAdmin;
let tokenTecnico;
let tokenAnalista;

const JUGADOR = { nombre: "Juvenal Test", dorsal: 99, posicion: "Delantero", edad: 21, altura: "1.80 m", pie: "Derecho", rol: "Reserva", estado: "Disponible" };

describe("modulos deportivos y RBAC", () => {
  before(async () => {
    srv = await levantarServidor();
    tokenAdmin = await login(srv, ADMIN.correo, ADMIN.password);
    tokenTecnico = await crearCuentaYLogin(srv, tokenAdmin, "CUERPO_TECNICO", "tecnico@albometrics.test");
    tokenAnalista = await crearCuentaYLogin(srv, tokenAdmin, "ANALISTA_LECTURA", "analista@albometrics.test");
  });

  after(() => srv.cerrar());

  it("plantel: lectura para todos, escritura solo admin, dorsal unico y v2 con directrices", async () => {
    const v1 = await srv.peticion("/api/v1/jugadores", { token: tokenAnalista });
    assert.equal(v1.status, 200);
    assert.equal(v1.datos.total, 15);

    const v2 = await srv.peticion("/api/v2/jugadores", { token: tokenAnalista });
    const vidal = v2.datos.jugadores.find((j) => j.id === "jug-8");
    assert.equal(vidal.totalDirectrices, 2);
    assert.ok(vidal.promedioCalificacion > 0);

    const prohibido = await srv.peticion("/api/v1/jugadores", { metodo: "POST", token: tokenTecnico, body: JUGADOR });
    assert.equal(prohibido.status, 403);

    const invalido = await srv.peticion("/api/v1/jugadores", { metodo: "POST", token: tokenAdmin, body: { ...JUGADOR, edad: 70 } });
    assert.equal(invalido.status, 400);
    assert.ok(invalido.datos.errores.some((e) => e.campo === "edad"));

    const creado = await srv.peticion("/api/v1/jugadores", { metodo: "POST", token: tokenAdmin, body: JUGADOR });
    assert.equal(creado.status, 201);
    const id = creado.datos.jugador.id;

    const repetido = await srv.peticion("/api/v1/jugadores", { metodo: "POST", token: tokenAdmin, body: { ...JUGADOR, nombre: "Otro" } });
    assert.equal(repetido.status, 400);

    const editado = await srv.peticion(`/api/v1/jugadores/${id}`, { metodo: "PUT", token: tokenAdmin, body: { edad: 22 } });
    assert.equal(editado.status, 200);
    assert.equal(editado.datos.jugador.edad, 22);
    assert.equal(editado.datos.jugador.nombre, JUGADOR.nombre);

    // directriz del jugador nuevo y borrado del jugador (sus directrices se van con el)
    const dir = await srv.peticion(`/api/v1/jugadores/${id}/directrices`, {
      metodo: "POST",
      token: tokenTecnico,
      body: { area: "Táctica", prioridad: "Alta", calificacion: 8, indicacion: "Atacar el espacio." },
    });
    assert.equal(dir.status, 201);

    assert.equal((await srv.peticion(`/api/v1/jugadores/${id}`, { metodo: "DELETE", token: tokenAdmin })).status, 200);
    assert.equal((await srv.peticion(`/api/v1/jugadores/${id}`, { token: tokenAdmin })).status, 404);
    assert.equal((await srv.peticion(`/api/v1/directrices/${dir.datos.directriz.id}`, { metodo: "DELETE", token: tokenAdmin })).status, 404);
  });

  it("directrices: cuerpo tecnico edita, analista no", async () => {
    const put = await srv.peticion("/api/v1/directrices/dir-1", {
      metodo: "PUT",
      token: tokenTecnico,
      body: { calificacion: 9.1, indicacion: "Mantener presion alta coordinada." },
    });
    assert.equal(put.status, 200);
    assert.equal(put.datos.directriz.calificacion, 9.1);

    const analista = await srv.peticion("/api/v1/directrices/dir-1", { metodo: "PUT", token: tokenAnalista, body: { calificacion: 5 } });
    assert.equal(analista.status, 403);
  });

  it("centro medico: 403 para analista y sincroniza el estado del jugador", async () => {
    assert.equal((await srv.peticion("/api/v1/medico", { token: tokenAnalista })).status, 403);
    assert.equal((await srv.peticion("/api/v1/medico", { token: tokenTecnico })).status, 200);

    const ficha = await srv.peticion("/api/v1/medico", {
      metodo: "POST",
      token: tokenTecnico,
      body: { jugadorId: "jug-10", jugadorNombre: "Nombre falso", tipoLesion: "Muscular", diagnostico: "Contractura", gravedad: "Leve", medicoTratante: "Dr. Prueba" },
    });
    assert.equal(ficha.status, 201);
    assert.equal(ficha.datos.registro.jugadorNombre, "Carlos Palacios");

    const enRecuperacion = await srv.peticion("/api/v1/jugadores/jug-10", { token: tokenTecnico });
    assert.equal(enRecuperacion.datos.jugador.estado, "En recuperación");

    const alta = await srv.peticion(`/api/v1/medico/${ficha.datos.registro.id}/alta`, { metodo: "PATCH", token: tokenTecnico });
    assert.equal(alta.status, 200);

    const disponible = await srv.peticion("/api/v1/jugadores/jug-10", { token: tokenTecnico });
    assert.equal(disponible.datos.jugador.estado, "Disponible");

    const inexistente = await srv.peticion("/api/v1/medico", {
      metodo: "POST",
      token: tokenTecnico,
      body: { jugadorId: "jug-999", tipoLesion: "Muscular", diagnostico: "X", gravedad: "Leve", medicoTratante: "Dr." },
    });
    assert.equal(inexistente.status, 404);

    const borrarTecnico = await srv.peticion(`/api/v1/medico/${ficha.datos.registro.id}`, { metodo: "DELETE", token: tokenTecnico });
    assert.equal(borrarTecnico.status, 403);
  });

  it("formaciones: cuerpo tecnico crea y edita, solo admin elimina", async () => {
    const creada = await srv.peticion("/api/v1/formaciones", {
      metodo: "POST",
      token: tokenTecnico,
      body: { nombre: "4-1-4-1 Test", descripcion: "Esquema de prueba", titulares: [{ id: "jug-1", dorsal: 1, nombre: "B. Cortés", x: 50, y: 90 }] },
    });
    assert.equal(creada.status, 201);
    assert.equal(creada.datos.formacion.esOficial, false);
    assert.equal(creada.datos.formacion.titulares.length, 1);
    const id = creada.datos.formacion.id;

    const ajuste = await srv.peticion(`/api/v1/formaciones/${id}`, { metodo: "PUT", token: tokenTecnico, body: { alturaBloque: 80 } });
    assert.equal(ajuste.datos.formacion.alturaBloque, 80);
    assert.equal(ajuste.datos.formacion.titulares.length, 1);

    assert.equal((await srv.peticion(`/api/v1/formaciones/${id}`, { metodo: "DELETE", token: tokenTecnico })).status, 403);
    assert.equal((await srv.peticion(`/api/v1/formaciones/${id}`, { metodo: "DELETE", token: tokenAdmin })).status, 200);
  });

  it("calendario: filtra por tipo, valida fechas y solo admin programa partidos", async () => {
    const proximos = await srv.peticion("/api/v1/partidos?tipo=proximo", { token: tokenAnalista });
    assert.equal(proximos.datos.total, 4);

    const anterior = await srv.peticion("/api/v1/partidos/part-ant-1", { token: tokenAnalista });
    assert.deepEqual(anterior.datos.partido.goleadores, ["J. Correa 34'", "C. Palacios 78'"]);

    assert.equal((await srv.peticion("/api/v1/partidos?tipo=otro", { token: tokenAnalista })).status, 400);

    const partido = { rival: "Everton", condicion: "Local", torneo: "Campeonato Nacional", fecha: "2026-12-20", hora: "19:00", estadio: "Monumental" };
    assert.equal((await srv.peticion("/api/v1/partidos", { metodo: "POST", token: tokenTecnico, body: partido })).status, 403);

    const creado = await srv.peticion("/api/v1/partidos", { metodo: "POST", token: tokenAdmin, body: { ...partido, estado: null } });
    assert.equal(creado.status, 201);
    assert.equal(creado.datos.partido.siglaRival, "EVE");
    assert.equal(creado.datos.partido.estado, "Programado");

    const marcador = await srv.peticion(`/api/v1/partidos/${creado.datos.partido.id}`, {
      metodo: "PUT",
      token: tokenAdmin,
      body: { tipo: "anterior", golesColoColo: 3, golesRival: 0, goleadores: ["L. Cepeda 10'"] },
    });
    assert.equal(marcador.datos.partido.golesColoColo, 3);
    assert.deepEqual(marcador.datos.partido.goleadores, ["L. Cepeda 10'"]);

    assert.equal((await srv.peticion(`/api/v1/partidos/${creado.datos.partido.id}`, { metodo: "DELETE", token: tokenAdmin })).status, 200);
  });

  it("responde 404 json en rutas inexistentes, 400 con json malformado y 413 si el cuerpo es enorme", async () => {
    const noExiste = await srv.peticion("/api/v1/ruta-falsa");
    assert.equal(noExiste.status, 404);
    assert.equal(noExiste.datos.ok, false);

    const jsonMalo = await srv.peticion("/api/v1/jugadores", { metodo: "POST", token: tokenAdmin, body: "{json-roto" });
    assert.equal(jsonMalo.status, 400);
    assert.equal(jsonMalo.datos.ok, false);

    const enorme = await srv.peticion("/api/v1/soporte", { metodo: "POST", token: tokenAdmin, body: { descripcion: "x".repeat(200_000) } });
    assert.equal(enorme.status, 413);
  });
});
