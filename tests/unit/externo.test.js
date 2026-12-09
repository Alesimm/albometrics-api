// pruebas unitarias de las piezas de fuentes externas: circuit breaker, normalizadores (espn y noticias)
// y planificacion de la sincronizacion hibrida (sin base de datos ni red).

import "../helpers.js";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { CIRCUITO } from "../../src/config/fuentesExternas.js";
import { circuitoAbierto, registrarExito, registrarFallo, reiniciarCircuitos } from "../../src/external/circuito.js";
import { normalizarTabla, normalizarPartido, normalizarPlantel } from "../../src/external/espn.js";
import { normalizarNoticias } from "../../src/external/noticias.js";
import { planificarPlantel, planificarPartidos } from "../../src/services/clubService.js";
import { JUGADORES_SEED, PARTIDOS_SEED } from "../../src/database/datosBase.js";
import { TABLA_ESPN, RESULTADOS_ESPN, FIXTURE_ESPN, PLANTEL_ESPN, RSS_NOTICIAS } from "../fixtures/externas.js";

describe("circuit breaker", () => {
  beforeEach(() => reiniciarCircuitos());

  it("se abre tras 3 fallos seguidos y vuelve a permitir un intento al terminar la pausa", () => {
    const ahora = 1_000_000;
    registrarFallo("espn", ahora);
    registrarFallo("espn", ahora);
    assert.equal(circuitoAbierto("espn", ahora), false);

    registrarFallo("espn", ahora);
    assert.equal(circuitoAbierto("espn", ahora), true);
    assert.equal(circuitoAbierto("noticias", ahora), false);

    const trasLaPausa = ahora + CIRCUITO.pausaMs + 1;
    assert.equal(circuitoAbierto("espn", trasLaPausa), false);

    // un nuevo fallo tras la pausa lo abre de inmediato; un exito lo cierra del todo
    registrarFallo("espn", trasLaPausa);
    assert.equal(circuitoAbierto("espn", trasLaPausa), true);
    registrarExito("espn");
    assert.equal(circuitoAbierto("espn", trasLaPausa), false);
  });
});

describe("normalizadores de espn", () => {
  it("tabla: ordena por posicion, marca a colo-colo y usa el nombre oficial", () => {
    const tabla = normalizarTabla(TABLA_ESPN);
    assert.equal(tabla[0].equipo, "Colo-Colo");
    assert.equal(tabla[0].esColoColo, true);
    assert.deepEqual(
      { pj: tabla[0].pj, pg: tabla[0].pg, gf: tabla[0].gf, dif: tabla[0].dif, puntos: tabla[0].puntos },
      { pj: 30, pg: 20, gf: 64, dif: 31, puntos: 65 }
    );
    assert.equal(tabla[1].sigla, "UDEC");
    assert.throws(() => normalizarTabla({ children: [] }), /vacia/);
  });

  it("partido: convierte a hora de chile, calcula el resultado y distingue jugado de programado", () => {
    const derrota = normalizarPartido(RESULTADOS_ESPN.events[1], "Campeonato Nacional");
    assert.deepEqual(
      { ...derrota },
      {
        externalId: "espn-9002",
        tipo: "anterior",
        rival: "Cobresal",
        siglaRival: "COB",
        rivalEscudo: "https://a.espncdn.com/i/teamlogos/soccer/500/4133.png",
        condicion: "Visita",
        torneo: "Campeonato Nacional",
        fecha: "2026-12-06",
        hora: "18:00",
        estadio: "Estadio El Cobre",
        ciudad: "Santiago",
        estado: "Finalizado",
        golesColoColo: 0,
        golesRival: 1,
        resultado: "Derrota",
      }
    );

    const proximo = normalizarPartido(FIXTURE_ESPN.events[0], "Campeonato Nacional");
    assert.equal(proximo.tipo, "proximo");
    assert.equal(proximo.estado, "Programado");
    assert.equal(proximo.golesColoColo, undefined);

    // un partido en juego o suspendido no se clasifica
    const enJuego = structuredClone(FIXTURE_ESPN.events[0]);
    enJuego.competitions[0].status.type.state = "in";
    assert.equal(normalizarPartido(enJuego, "Campeonato Nacional"), null);
  });

  it("plantel: traduce posicion, convierte la altura a metros y deja en null lo que falta", () => {
    const plantel = normalizarPlantel(PLANTEL_ESPN);
    assert.deepEqual(plantel[0], {
      externalId: "espn-150072",
      nombre: "Fernando de Paul",
      dorsal: 1,
      posicion: "Arquero",
      edad: 35,
      altura: "1.83 m",
      partidos: 11,
    });
    const incompleto = plantel.at(-1);
    assert.deepEqual([incompleto.posicion, incompleto.edad, incompleto.altura, incompleto.partidos], [null, null, null, null]);
  });
});

describe("normalizador de noticias", () => {
  it("limpia entidades y html, quita la fuente del titulo, ordena por fecha y descarta enlaces no https", () => {
    const noticias = normalizarNoticias(RSS_NOTICIAS);
    assert.equal(noticias.length, 2);
    assert.equal(noticias[0].titulo, "Vidal renueva por una temporada");
    assert.equal(noticias[0].fuente, "DaleAlbo");
    assert.equal(noticias[1].titulo, "Colo-Colo cierra el año como campeón & prepara refuerzos");
    assert.equal(noticias[1].fecha, "2026-12-07T12:05:09.000Z");
    assert.ok(noticias.every((n) => n.enlace.startsWith("https://") && n.id.length === 12));
    assert.throws(() => normalizarNoticias("<rss></rss>"), /vacio/);
  });
});

describe("planificacion de la sincronizacion hibrida", () => {
  it("plantel: vincula por nombre o dorsal + apellido, crea los nuevos y reporta omitidos y sin vinculo", () => {
    const { sentencias, resumen } = planificarPlantel(normalizarPlantel(PLANTEL_ESPN), JUGADORES_SEED);

    assert.equal(resumen.actualizados, 3);
    assert.equal(resumen.creados, 1);
    assert.deepEqual(resumen.omitidos, [
      { nombre: "Juvenil Repetido", motivo: "dorsal repetido en la fuente" },
      { nombre: "Juvenil Incompleto", motivo: "datos incompletos en la fuente" },
    ]);
    assert.equal(sentencias.length, 4);

    // los 12 jugadores del seed que la fuente no reconoce quedan intactos y avisados
    assert.equal(resumen.sinVinculo.length, 12);
    const cortes = resumen.sinVinculo.find((j) => j.nombre === "Brayan Cortés");
    assert.equal(cortes.dorsalRepetido, true); // de paul paso al dorsal 1

    // la actualizacion solo toca datos objetivos (nunca rol, estado ni pie)
    const dePaul = sentencias.find((s) => s.args.includes("espn-150072"));
    assert.match(dePaul.sql, /UPDATE jugadores SET externalId = \?, dorsal = \?, posicion = \?, edad = \?, altura = \?, partidos = \?/);
  });

  it("plantel: una segunda pasada con los datos ya vinculados no genera cambios", () => {
    const externos = normalizarPlantel(PLANTEL_ESPN).slice(0, 2);
    const locales = externos.map((e, i) => ({ id: `jug-x${i}`, pie: "Derecho", rol: "Titular", estado: "Disponible", ...e }));
    const { sentencias, resumen } = planificarPlantel(externos, locales);
    assert.equal(sentencias.length, 0);
    assert.deepEqual([resumen.actualizados, resumen.creados, resumen.sinVinculo.length], [0, 0, 0]);
  });

  it("partidos: inserta los reales, retira los de ejemplo y actualiza un proximo que ya se jugo", () => {
    const reales = RESULTADOS_ESPN.events.map((e) => normalizarPartido(e, "Campeonato Nacional"));
    const primera = planificarPartidos(reales, PARTIDOS_SEED);
    assert.deepEqual(primera.resumen, { actualizados: 0, creados: 2, ejemplosRetirados: PARTIDOS_SEED.length });

    // el mismo partido estaba guardado como proximo y con notas propias
    const guardado = { ...reales[0], id: "part-1", tipo: "proximo", estado: "Programado", golesColoColo: null, golesRival: null, resultado: null, resumen: "nota interna" };
    const segunda = planificarPartidos([reales[0]], [guardado]);
    assert.deepEqual(segunda.resumen, { actualizados: 1, creados: 0, ejemplosRetirados: 0 });
    assert.ok(!segunda.sentencias[0].sql.includes("resumen"));

    // sin datos externos no se borra nada
    assert.equal(planificarPartidos([], PARTIDOS_SEED).sentencias.length, 0);
  });
});
