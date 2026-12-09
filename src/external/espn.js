// fuente espn (endpoints publicos, sin api key): tabla de posiciones, partidos y plantel de colo-colo.
// cada funcion descarga y normaliza los datos al formato propio de albometrics.

import { ESPN, ZONA_HORARIA } from "../config/fuentesExternas.js";
import { solicitar } from "./solicitud.js";

const POSICIONES = { G: "Arquero", D: "Defensa", M: "Mediocampista", F: "Delantero" };

const formatoFechaLocal = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_HORARIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// espn escribe "Colo Colo"; en la plataforma se usa el nombre oficial con guion
const nombreEquipo = (equipo) => (equipo.id === ESPN.equipoId ? "Colo-Colo" : equipo.displayName);

// solo se aceptan urls https (se usan en <img> del frontend)
const urlSegura = (url) => (typeof url === "string" && url.startsWith("https://") ? url : null);

const sigla = (equipo) =>
  (equipo.abbreviation || equipo.displayName || "")
    .normalize("NFD")
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 4)
    .toUpperCase();

// convierte la fecha utc de espn a fecha y hora de chile
function fechaYHora(evento) {
  if (evento.timeValid === false) return { fecha: evento.date.slice(0, 10), hora: "12:00", horaConfirmada: false };
  const partes = Object.fromEntries(formatoFechaLocal.formatToParts(new Date(evento.date)).map((p) => [p.type, p.value]));
  return { fecha: `${partes.year}-${partes.month}-${partes.day}`, hora: `${partes.hour}:${partes.minute}`, horaConfirmada: true };
}

export function normalizarTabla(respuesta) {
  const entradas = respuesta?.children?.[0]?.standings?.entries;
  if (!Array.isArray(entradas) || entradas.length === 0) throw new Error("la tabla de espn llego vacia");

  return entradas
    .map((entrada) => {
      const stats = Object.fromEntries(entrada.stats.map((s) => [s.name, s.value]));
      return {
        posicion: stats.rank,
        equipo: nombreEquipo(entrada.team),
        sigla: sigla(entrada.team),
        escudo: urlSegura(entrada.team.logos?.[0]?.href),
        pj: stats.gamesPlayed ?? 0,
        pg: stats.wins ?? 0,
        pe: stats.ties ?? 0,
        pp: stats.losses ?? 0,
        gf: stats.pointsFor ?? 0,
        gc: stats.pointsAgainst ?? 0,
        dif: stats.pointDifferential ?? 0,
        puntos: stats.points ?? 0,
        esColoColo: entrada.team.id === ESPN.equipoId,
      };
    })
    .sort((a, b) => a.posicion - b.posicion);
}

// convierte un evento de espn en un partido de albometrics; devuelve null si no se puede clasificar
export function normalizarPartido(evento, torneo) {
  const competencia = evento.competitions?.[0];
  const propio = competencia?.competitors?.find((c) => c.team?.id === ESPN.equipoId);
  const rival = competencia?.competitors?.find((c) => c.team?.id !== ESPN.equipoId);
  const estado = competencia?.status?.type;
  if (!propio || !rival || !estado) return null;

  const jugado = estado.completed === true;
  if (!jugado && estado.state !== "pre") return null;

  const { fecha, hora, horaConfirmada } = fechaYHora(evento);
  const base = {
    externalId: `espn-${evento.id}`,
    tipo: jugado ? "anterior" : "proximo",
    rival: nombreEquipo(rival.team),
    siglaRival: sigla(rival.team),
    rivalEscudo: urlSegura(rival.team.logos?.[0]?.href),
    condicion: propio.homeAway === "home" ? "Local" : "Visita",
    torneo,
    fecha,
    hora,
    estadio: competencia.venue?.fullName || "Por confirmar",
    ciudad: competencia.venue?.address?.city || null,
  };

  if (!jugado) return { ...base, estado: horaConfirmada ? "Programado" : "Horario por confirmar" };

  const golesColoColo = Number(propio.score?.value ?? propio.score ?? 0);
  const golesRival = Number(rival.score?.value ?? rival.score ?? 0);
  const resultado = golesColoColo > golesRival ? "Victoria" : golesColoColo < golesRival ? "Derrota" : "Empate";
  return { ...base, estado: "Finalizado", golesColoColo, golesRival, resultado };
}

export function normalizarPlantel(respuesta) {
  const atletas = respuesta?.athletes;
  if (!Array.isArray(atletas) || atletas.length === 0) throw new Error("el plantel de espn llego vacio");

  return atletas.map((a) => {
    const generales = a.statistics?.splits?.categories?.find((c) => c.name === "general")?.stats || [];
    const partidos = generales.find((s) => s.name === "appearances")?.value;
    const dorsal = Number.parseInt(a.jersey, 10);
    return {
      externalId: `espn-${a.id}`,
      nombre: a.displayName,
      dorsal: Number.isInteger(dorsal) ? dorsal : null,
      posicion: POSICIONES[a.position?.abbreviation] || null,
      edad: Number.isInteger(a.age) ? a.age : null,
      altura: a.height ? `${(a.height * 0.0254).toFixed(2)} m` : null,
      partidos: Number.isFinite(partidos) ? Math.round(partidos) : null,
    };
  });
}

export async function cargarTabla() {
  return normalizarTabla(await solicitar("espn", `${ESPN.baseTabla}/${ESPN.ligaPrincipal}/standings`));
}

export async function cargarPlantel() {
  return normalizarPlantel(await solicitar("espn", `${ESPN.base}/${ESPN.ligaPrincipal}/teams/${ESPN.equipoId}/roster`));
}

// resultados y fixture de todos los torneos; solo es obligatorio que responda el campeonato nacional
export async function cargarPartidos() {
  const consultas = ESPN.torneos.flatMap((torneo) => {
    const url = `${ESPN.base}/${torneo.liga}/teams/${ESPN.equipoId}/schedule`;
    return [
      { torneo, principal: torneo.liga === ESPN.ligaPrincipal, url },
      { torneo, principal: false, url: `${url}?fixture=true` },
    ];
  });

  const respuestas = await Promise.allSettled(consultas.map((c) => solicitar("espn", c.url)));
  const partidos = new Map();

  respuestas.forEach((respuesta, i) => {
    const { torneo, principal } = consultas[i];
    if (respuesta.status === "rejected") {
      if (principal) throw respuesta.reason;
      return;
    }
    for (const evento of respuesta.value?.events || []) {
      const partido = normalizarPartido(evento, torneo.nombre);
      if (partido) partidos.set(partido.externalId, partido);
    }
  });

  return [...partidos.values()].sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`));
}
