// datos reales del club: tabla de posiciones, noticias y sincronizacion hibrida de plantel y partidos.
// modelo hibrido: la fuente externa aporta los datos objetivos (dorsal, edad, altura, fixture, resultados)
// vinculados por externalId; la gestion propia (directrices, formaciones, fichas medicas) nunca se toca.

import { FUENTES, TTL } from "../config/fuentesExternas.js";
import { obtenerRecurso } from "../external/cacheExterno.js";
import { estadoCircuitos } from "../external/circuito.js";
import { estadoCuotas } from "../external/cuota.js";
import { cargarTabla, cargarPartidos, cargarPlantel } from "../external/espn.js";
import { cargarNoticias } from "../external/noticias.js";
import { ejecutarLote, sentenciaInsertar, sentenciaActualizar } from "../database/db.js";
import { PARTIDOS_SEED } from "../database/datosBase.js";
import { TABLA_RESPALDO } from "../database/respaldoClub.js";
import { listarCache } from "../repositories/externoRepository.js";
import * as jugadoresRepo from "../repositories/jugadoresRepository.js";
import * as partidosRepo from "../repositories/partidosRepository.js";
import { generarId } from "../utils/ids.js";

const RECURSOS = {
  tabla: { clave: "espn:tabla", fuente: "espn", ttlMs: TTL.tabla, cargar: cargarTabla, respaldo: () => TABLA_RESPALDO },
  partidos: { clave: "espn:partidos", fuente: "espn", ttlMs: TTL.partidos, cargar: cargarPartidos, respaldo: () => [] },
  plantel: { clave: "espn:plantel", fuente: "espn", ttlMs: TTL.plantel, cargar: cargarPlantel, respaldo: () => [] },
  noticias: { clave: "noticias:colo-colo", fuente: "noticias", ttlMs: TTL.noticias, cargar: cargarNoticias, respaldo: () => [] },
};

export const obtenerTabla = () => obtenerRecurso(RECURSOS.tabla);
export const obtenerNoticias = () => obtenerRecurso(RECURSOS.noticias);

// ---------- sincronizacion del plantel ----------

// compara nombres sin tildes, mayusculas ni espacios sobrantes
const normalizar = (texto) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const apellido = (nombre) => normalizar(nombre).split(" ").at(-1);

const dorsalValido = (dorsal) => Number.isInteger(dorsal) && dorsal >= 1 && dorsal <= 99;

const rolSegunPartidos = (partidos) => (partidos >= 15 ? "Titular" : partidos >= 1 ? "Suplente" : "Reserva");

// busca el jugador local que corresponde a uno externo: por externalId, por nombre o por dorsal + apellido
function buscarLocal(externo, locales, yaVinculados) {
  const libres = locales.filter((j) => !yaVinculados.has(j.id));
  return (
    locales.find((j) => j.externalId === externo.externalId) ||
    libres.find((j) => !j.externalId && normalizar(j.nombre) === normalizar(externo.nombre)) ||
    libres.find((j) => !j.externalId && j.dorsal === externo.dorsal && apellido(j.nombre) === apellido(externo.nombre)) ||
    null
  );
}

// arma las sentencias y el resumen sin tocar la base (facil de probar)
export function planificarPlantel(externos, locales) {
  const resumen = { actualizados: 0, creados: 0, omitidos: [], sinVinculo: [] };
  const sentencias = [];
  const vinculados = new Set();
  const dorsalesAsignados = new Set();

  for (const externo of externos) {
    const local = buscarLocal(externo, locales, vinculados);
    const dorsalLibre = dorsalValido(externo.dorsal) && !dorsalesAsignados.has(externo.dorsal);

    if (local) {
      vinculados.add(local.id);
      const cambios = {
        externalId: externo.externalId,
        ...(dorsalLibre ? { dorsal: externo.dorsal } : {}),
        ...(externo.posicion ? { posicion: externo.posicion } : {}),
        ...(externo.edad !== null ? { edad: externo.edad } : {}),
        ...(externo.altura ? { altura: externo.altura } : {}),
        ...(externo.partidos !== null ? { partidos: externo.partidos } : {}),
      };
      dorsalesAsignados.add(dorsalLibre ? externo.dorsal : local.dorsal);
      if (Object.entries(cambios).some(([campo, valor]) => local[campo] !== valor)) {
        sentencias.push(sentenciaActualizar("jugadores", local.id, cambios));
        resumen.actualizados += 1;
      }
      continue;
    }

    const completo = externo.posicion && externo.edad >= 15 && externo.edad <= 60 && dorsalValido(externo.dorsal);
    if (!completo || !dorsalLibre) {
      resumen.omitidos.push({ nombre: externo.nombre, motivo: completo ? "dorsal repetido en la fuente" : "datos incompletos en la fuente" });
      continue;
    }

    dorsalesAsignados.add(externo.dorsal);
    const partidos = externo.partidos ?? 0;
    sentencias.push(
      sentenciaInsertar("jugadores", {
        id: generarId("jug"),
        externalId: externo.externalId,
        nombre: externo.nombre,
        dorsal: externo.dorsal,
        posicion: externo.posicion,
        edad: externo.edad,
        altura: externo.altura || "N/D",
        pie: "Derecho",
        rol: rolSegunPartidos(partidos),
        estado: "Disponible",
        partidos,
      })
    );
    resumen.creados += 1;
  }

  // jugadores locales que la fuente no reconoce: no se tocan, el admin decide que hacer con ellos
  resumen.sinVinculo = locales
    .filter((j) => !vinculados.has(j.id))
    .map((j) => ({ id: j.id, nombre: j.nombre, dorsal: j.dorsal, dorsalRepetido: dorsalesAsignados.has(j.dorsal) }));

  return { sentencias, resumen };
}

// ---------- sincronizacion de partidos ----------

const IDS_PARTIDOS_EJEMPLO = PARTIDOS_SEED.map((p) => p.id);

export function planificarPartidos(externos, locales) {
  const resumen = { actualizados: 0, creados: 0, ejemplosRetirados: 0 };
  const sentencias = [];
  const porExternalId = new Map(locales.filter((p) => p.externalId).map((p) => [p.externalId, p]));

  for (const externo of externos) {
    const local = porExternalId.get(externo.externalId);

    if (!local) {
      sentencias.push(sentenciaInsertar("partidos", { id: generarId("part"), arbitro: "Por confirmar", ...externo }));
      resumen.creados += 1;
      continue;
    }

    // solo se pisan los datos objetivos; resumen, goleadores y estadisticas propias se conservan
    if (Object.entries(externo).some(([campo, valor]) => local[campo] !== valor)) {
      sentencias.push(sentenciaActualizar("partidos", local.id, externo));
      resumen.actualizados += 1;
    }
  }

  // con fixture real ya no tiene sentido mostrar los partidos ficticios de ejemplo
  const ejemplos = locales.filter((p) => !p.externalId && IDS_PARTIDOS_EJEMPLO.includes(p.id));
  if (externos.length > 0 && ejemplos.length > 0) {
    sentencias.push(...ejemplos.map((p) => ({ sql: "DELETE FROM partidos WHERE id = ?", args: [p.id] })));
    resumen.ejemplosRetirados = ejemplos.length;
  }

  return { sentencias, resumen };
}

// ---------- orquestacion ----------

let sincronizacionEnCurso = null;

async function ejecutarSincronizacion(forzar) {
  const [plantel, partidos] = await Promise.all([
    obtenerRecurso(RECURSOS.plantel, { forzar }),
    obtenerRecurso(RECURSOS.partidos, { forzar }),
  ]);

  const planPlantel = planificarPlantel(plantel.datos, await jugadoresRepo.listarJugadores());
  const planPartidos = planificarPartidos(partidos.datos, await partidosRepo.listarPartidos());

  const sentencias = [...planPlantel.sentencias, ...planPartidos.sentencias];
  if (sentencias.length > 0) await ejecutarLote(sentencias);

  return {
    plantel: { ...planPlantel.resumen, meta: plantel.meta },
    partidos: { ...planPartidos.resumen, meta: partidos.meta },
  };
}

// sincroniza plantel y partidos con la fuente externa (una sola ejecucion a la vez).
// sin forzar respeta el ttl de la cache: llamarla seguido no gasta cuota.
export function sincronizar({ forzar = false } = {}) {
  if (!sincronizacionEnCurso) {
    sincronizacionEnCurso = ejecutarSincronizacion(forzar).finally(() => {
      sincronizacionEnCurso = null;
    });
  }
  return sincronizacionEnCurso;
}

// ---------- lecturas ----------

// datos objetivos de un partido (sin notas internas del cuerpo tecnico)
const partidoPublico = (p) =>
  p && {
    rival: p.rival,
    siglaRival: p.siglaRival,
    rivalEscudo: p.rivalEscudo,
    condicion: p.condicion,
    torneo: p.torneo,
    jornada: p.jornada,
    fecha: p.fecha,
    hora: p.hora,
    estadio: p.estadio,
    ciudad: p.ciudad,
    estado: p.estado,
    golesColoColo: p.golesColoColo,
    golesRival: p.golesRival,
    resultado: p.resultado,
  };

// snapshot de solo lectura para el modo demo visual: nunca incluye cuentas, soporte ni fichas medicas
export async function obtenerSnapshotPublico() {
  const [tabla, noticias, anteriores, proximos] = await Promise.all([
    obtenerTabla(),
    obtenerNoticias(),
    partidosRepo.listarPartidos("anterior"),
    partidosRepo.listarPartidos("proximo"),
  ]);

  return {
    tabla: tabla.datos,
    noticias: noticias.datos,
    ultimoPartido: partidoPublico(anteriores[0]) || null,
    proximoPartido: partidoPublico(proximos[0]) || null,
    meta: { tabla: tabla.meta, noticias: noticias.meta },
  };
}

// estado de las fuentes externas para el panel del admin
export async function obtenerEstadoFuentes() {
  const [cuotas, cache] = await Promise.all([estadoCuotas(), listarCache()]);
  const circuitos = estadoCircuitos(Object.keys(FUENTES));
  const ahora = Date.now();

  return {
    fuentes: Object.fromEntries(Object.keys(FUENTES).map((f) => [f, { ...cuotas[f], circuito: circuitos[f] }])),
    cache: cache.map((c) => ({ ...c, vigente: new Date(c.expiraEn).getTime() > ahora })),
  };
}
