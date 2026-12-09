// controlador de datos reales del club (tabla, noticias, sincronizacion y estado de las fuentes externas).

import * as servicio from "../services/clubService.js";

// get /api/v1/club/tabla -> tabla de posiciones del campeonato nacional
export async function tabla(req, res) {
  const { datos, meta } = await servicio.obtenerTabla();
  res.json({ ok: true, total: datos.length, tabla: datos, meta });
}

// get /api/v1/club/noticias -> ultimas noticias de colo-colo
export async function noticias(req, res) {
  const { datos, meta } = await servicio.obtenerNoticias();
  res.json({ ok: true, total: datos.length, noticias: datos, meta });
}

// get /api/v1/club/estado -> cuota, circuit breaker y cache de cada fuente (solo admin)
export async function estado(req, res) {
  res.json({ ok: true, ...(await servicio.obtenerEstadoFuentes()) });
}

// post /api/v1/club/sincronizar -> actualiza plantel y partidos desde la fuente externa (solo admin)
export async function sincronizar(req, res) {
  const resumen = await servicio.sincronizar({ forzar: true });
  res.json({ ok: true, mensaje: "Sincronizacion completada.", ...resumen });
}

// get /api/v1/publico/snapshot -> datos publicos de solo lectura para el modo demo visual
export async function snapshotPublico(req, res) {
  res.set("Cache-Control", "public, max-age=300");
  res.json({ ok: true, ...(await servicio.obtenerSnapshotPublico()) });
}
