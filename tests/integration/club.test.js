// pruebas de integracion de las fuentes externas (red simulada): cache persistente con ttl, stale-while-revalidate,
// respaldo cuando la fuente cae, circuit breaker, tope de cuota, sincronizacion hibrida, snapshot publico y baja de cuentas.

import { ADMIN, levantarServidor, login, crearCuentaYLogin } from "../helpers.js";
import { describe, it, before, after, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { clienteHttp } from "../../src/external/solicitud.js";
import { reiniciarCircuitos } from "../../src/external/circuito.js";
import { esperarActualizaciones } from "../../src/external/cacheExterno.js";
import { topeDiario } from "../../src/external/cuota.js";
import { ejecutar, consultarUno } from "../../src/database/db.js";
import { hoyIso } from "../../src/utils/ids.js";
import { responderFuente, TABLA_ESPN } from "../fixtures/externas.js";

let srv;
let tokenAdmin;
let tokenAnalista;
let red;

// simula internet: por defecto responde bien; cada prueba puede cambiar el comportamiento
const simularRed = (implementacion = async (url) => responderFuente(url)) => {
  red.mock.mockImplementation(implementacion);
  red.mock.resetCalls();
};

const redCaida = async () => {
  throw new Error("sin conexion");
};

describe("fuentes externas", () => {
  before(async () => {
    red = mock.method(clienteHttp, "obtener", async (url) => responderFuente(url));
    srv = await levantarServidor({ limites: { sincronizar: { maximo: 1_000 } } });
    tokenAdmin = await login(srv, ADMIN.correo, ADMIN.password);
    tokenAnalista = await crearCuentaYLogin(srv, tokenAdmin, "ANALISTA_LECTURA", "analista@albometrics.test");
  });

  after(async () => {
    await esperarActualizaciones();
    mock.restoreAll();
    await srv.cerrar();
  });

  beforeEach(async () => {
    await esperarActualizaciones();
    reiniciarCircuitos();
    await ejecutar("DELETE FROM external_cache");
    await ejecutar("DELETE FROM api_quota");
    simularRed();
  });

  const pedirTabla = () => srv.peticion("/api/v1/club/tabla", { token: tokenAnalista });

  it("tabla: exige sesion, consulta la fuente una sola vez y despues responde desde la cache", async () => {
    assert.equal((await srv.peticion("/api/v1/club/tabla")).status, 401);

    const primera = await pedirTabla();
    assert.equal(primera.status, 200);
    assert.equal(primera.datos.meta.origen, "red");
    assert.equal(primera.datos.tabla[0].equipo, "Colo-Colo");

    const segunda = await pedirTabla();
    assert.equal(segunda.datos.meta.origen, "cache");
    assert.equal(segunda.datos.meta.fuente, "ESPN");
    assert.equal(red.mock.callCount(), 1);

    const cuota = await consultarUno("SELECT usadas FROM api_quota WHERE fuente = 'espn'");
    assert.equal(cuota.usadas, 1);
  });

  it("stale-while-revalidate: entrega el snapshot vencido al instante y lo renueva en segundo plano", async () => {
    await pedirTabla();
    await ejecutar("UPDATE external_cache SET expiraEn = ? WHERE clave = 'espn:tabla'", [new Date(Date.now() - 1000).toISOString()]);

    const renovada = structuredClone(TABLA_ESPN);
    renovada.children[0].standings.entries[1].stats.find((s) => s.name === "points").value = 68;
    simularRed(async () => renovada);

    const vencida = await pedirTabla();
    assert.equal(vencida.datos.meta.origen, "cache");
    assert.equal(vencida.datos.tabla[0].puntos, 65);

    await esperarActualizaciones();
    const fresca = await pedirTabla();
    assert.equal(fresca.datos.tabla[0].puntos, 68);
    assert.equal(red.mock.callCount(), 1);
  });

  it("fuente caida: sin cache usa el respaldo y con cache vencida sigue sirviendo el ultimo snapshot (nunca 500)", async () => {
    simularRed(redCaida);

    const sinCache = await pedirTabla();
    assert.equal(sinCache.status, 200);
    assert.equal(sinCache.datos.meta.origen, "respaldo");
    assert.equal(sinCache.datos.tabla.length, 16);

    const noticias = await srv.peticion("/api/v1/club/noticias", { token: tokenAnalista });
    assert.equal(noticias.status, 200);
    assert.deepEqual(noticias.datos.noticias, []);

    // con un snapshot guardado (aunque este vencido) se prefiere ese dato real antes que el respaldo
    reiniciarCircuitos();
    simularRed();
    await pedirTabla();
    await ejecutar("UPDATE external_cache SET expiraEn = ? WHERE clave = 'espn:tabla'", [new Date(Date.now() - 1000).toISOString()]);
    simularRed(redCaida);

    const conCache = await pedirTabla();
    await esperarActualizaciones();
    assert.equal(conCache.datos.meta.origen, "cache");
    assert.equal(conCache.datos.tabla.length, 2);
    assert.equal((await pedirTabla()).datos.meta.origen, "cache");
  });

  it("circuit breaker: tras 3 fallos seguidos deja de consultar la fuente", async () => {
    simularRed(redCaida);
    for (let i = 0; i < 5; i += 1) await pedirTabla();
    assert.equal(red.mock.callCount(), 3);

    const estado = await srv.peticion("/api/v1/club/estado", { token: tokenAdmin });
    assert.equal(estado.datos.fuentes.espn.circuito.abierto, true);
    assert.equal(estado.datos.fuentes.noticias.circuito.abierto, false);
  });

  it("cuota: al llegar al tope del 80% no sale ninguna peticion mas ese dia", async () => {
    await ejecutar("INSERT INTO api_quota (fuente, dia, usadas) VALUES ('espn', ?, ?)", [hoyIso(), topeDiario("espn")]);

    const respuesta = await pedirTabla();
    assert.equal(respuesta.datos.meta.origen, "respaldo");
    assert.equal(red.mock.callCount(), 0);

    const estado = await srv.peticion("/api/v1/club/estado", { token: tokenAdmin });
    assert.equal(estado.datos.fuentes.espn.disponibles, 0);
    assert.equal(estado.datos.fuentes.espn.tope, 160);
    assert.equal((await srv.peticion("/api/v1/club/estado", { token: tokenAnalista })).status, 403);
  });

  it("noticias: entrega titulares limpios desde el rss", async () => {
    const res = await srv.peticion("/api/v1/club/noticias", { token: tokenAnalista });
    assert.equal(res.datos.total, 2);
    assert.equal(res.datos.meta.fuente, "Google News");
    assert.deepEqual(Object.keys(res.datos.noticias[0]).sort(), ["enlace", "fecha", "fuente", "id", "titulo"]);
  });

  it("sincronizar: solo admin; vincula y crea jugadores, reemplaza los partidos de ejemplo y es idempotente", async () => {
    const prohibido = await srv.peticion("/api/v1/club/sincronizar", { metodo: "POST", token: tokenAnalista });
    assert.equal(prohibido.status, 403);

    const primera = await srv.peticion("/api/v1/club/sincronizar", { metodo: "POST", token: tokenAdmin });
    assert.equal(primera.status, 200);
    assert.deepEqual([primera.datos.plantel.actualizados, primera.datos.plantel.creados], [3, 1]);
    assert.deepEqual([primera.datos.partidos.creados, primera.datos.partidos.ejemplosRetirados], [3, 6]);

    const jugadores = (await srv.peticion("/api/v1/jugadores", { token: tokenAdmin })).datos.jugadores;
    const dePaul = jugadores.find((j) => j.nombre === "Fernando de Paul");
    assert.deepEqual([dePaul.id, dePaul.dorsal, dePaul.edad, dePaul.externalId], ["jug-2", 1, 35, "espn-150072"]);
    // la gestion propia no se toca: sigue con su estado clinico del seed
    assert.equal(dePaul.estado, "En recuperación");
    assert.ok(jugadores.some((j) => j.nombre === "Maxi Romero" && j.rol === "Titular"));

    // editar un jugador con dorsal repetido por la sincronizacion no queda bloqueado
    const cortes = jugadores.find((j) => j.nombre === "Brayan Cortés");
    const edicion = await srv.peticion(`/api/v1/jugadores/${cortes.id}`, { metodo: "PUT", token: tokenAdmin, body: { ...cortes, estado: "Cedido" } });
    assert.equal(edicion.status, 200);

    const partidos = (await srv.peticion("/api/v1/partidos", { token: tokenAdmin })).datos.partidos;
    assert.equal(partidos.length, 3);
    assert.ok(partidos.every((p) => p.externalId.startsWith("espn-")));
    assert.equal((await srv.peticion("/api/v1/partidos?tipo=anterior", { token: tokenAdmin })).datos.partidos[0].rival, "Cobresal");

    const segunda = await srv.peticion("/api/v1/club/sincronizar", { metodo: "POST", token: tokenAdmin });
    assert.deepEqual(
      [segunda.datos.plantel.actualizados, segunda.datos.plantel.creados, segunda.datos.partidos.actualizados, segunda.datos.partidos.creados],
      [0, 0, 0, 0]
    );
  });

  // usa los partidos que dejo la sincronizacion de la prueba anterior
  it("snapshot publico: responde sin sesion y solo con datos objetivos del club", async () => {
    const res = await srv.peticion("/api/v1/publico/snapshot");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /max-age=300/);
    assert.deepEqual(Object.keys(res.datos).sort(), ["meta", "noticias", "ok", "proximoPartido", "tabla", "ultimoPartido"]);
    assert.equal(res.datos.ultimoPartido.rival, "Cobresal");
    assert.equal(res.datos.ultimoPartido.resumen, undefined);

    const texto = JSON.stringify(res.datos);
    assert.ok(!texto.includes("@") && !texto.includes("passwordHash") && !texto.includes("diagnostico"));
  });

  it("sincronizar: respeta su propio rate limit", async () => {
    const limitado = await levantarServidor({ limites: { sincronizar: { maximo: 1 } } });
    try {
      assert.equal((await limitado.peticion("/api/v1/club/sincronizar", { metodo: "POST", token: tokenAdmin })).status, 200);
      assert.equal((await limitado.peticion("/api/v1/club/sincronizar", { metodo: "POST", token: tokenAdmin })).status, 429);
    } finally {
      await limitado.cerrar();
    }
  });
});

describe("baja de cuentas", () => {
  before(async () => {
    srv = await levantarServidor();
    tokenAdmin = await login(srv, ADMIN.correo, ADMIN.password);
  });

  after(() => srv.cerrar());

  it("solo admin elimina cuentas, nunca la propia, y los tickets de la cuenta quedan sin dueño", async () => {
    const tokenBaja = await crearCuentaYLogin(srv, tokenAdmin, "CUERPO_TECNICO", "baja@albometrics.test");
    const ticket = { nombreSolicitante: "Cuenta Baja", asunto: "Ticket que sobrevive", descripcion: "Debe quedar visible para el admin." };
    assert.equal((await srv.peticion("/api/v1/soporte", { metodo: "POST", token: tokenBaja, body: ticket })).status, 201);

    const usuarios = (await srv.peticion("/api/v1/usuarios", { token: tokenAdmin })).datos.usuarios;
    const admin = usuarios.find((u) => u.correo === ADMIN.correo);
    const baja = usuarios.find((u) => u.correo === "baja@albometrics.test");

    assert.equal((await srv.peticion(`/api/v1/usuarios/${admin.id}`, { metodo: "DELETE", token: tokenBaja })).status, 403);
    assert.equal((await srv.peticion(`/api/v1/usuarios/${admin.id}`, { metodo: "DELETE", token: tokenAdmin })).status, 400);
    assert.equal((await srv.peticion("/api/v1/usuarios/usr-inexistente", { metodo: "DELETE", token: tokenAdmin })).status, 404);

    const eliminada = await srv.peticion(`/api/v1/usuarios/${baja.id}`, { metodo: "DELETE", token: tokenAdmin });
    assert.equal(eliminada.status, 200);

    // su sesion deja de servir y su ticket sigue visible para el admin
    assert.equal((await srv.peticion("/api/v1/auth/me", { token: tokenBaja })).status, 401);
    const tickets = (await srv.peticion("/api/v1/soporte", { token: tokenAdmin })).datos.tickets;
    assert.ok(tickets.some((t) => t.asunto === "Ticket que sobrevive"));
  });
});
