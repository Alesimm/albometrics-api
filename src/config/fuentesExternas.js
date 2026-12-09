// configuracion de las fuentes externas gratuitas (sin api key ni tarjeta).
// cada fuente tiene un limite diario propio y solo se usa hasta el 80% (tope duro) para garantizar costo $0.
// los ttl definen cada cuanto se vuelve a consultar cada tipo de dato.

const HORA = 60 * 60 * 1000;

export const FUENTES = {
  espn: { nombre: "ESPN", limiteDiario: 200 },
  noticias: { nombre: "Google News", limiteDiario: 50 },
};

// nunca se usa mas de este porcentaje del limite diario
export const PORCENTAJE_TOPE = 0.8;

export const TTL = {
  tabla: 6 * HORA,
  partidos: 6 * HORA,
  plantel: 24 * HORA,
  noticias: 2 * HORA,
};

// tiempo maximo de espera por peticion externa
export const TIEMPO_ESPERA_MS = 8000;

// circuit breaker: tras 3 fallos seguidos la fuente descansa 10 minutos
export const CIRCUITO = { umbralFallos: 3, pausaMs: 10 * 60 * 1000 };

// identificador de colo-colo en espn y torneos que se consultan
export const ESPN = {
  equipoId: "2688",
  base: "https://site.api.espn.com/apis/site/v2/sports/soccer",
  baseTabla: "https://site.api.espn.com/apis/v2/sports/soccer",
  ligaPrincipal: "chi.1",
  torneos: [
    { liga: "chi.1", nombre: "Campeonato Nacional" },
    { liga: "chi.copa_chi", nombre: "Copa Chile" },
    { liga: "conmebol.libertadores", nombre: "Copa Libertadores" },
    { liga: "conmebol.sudamericana", nombre: "Copa Sudamericana" },
  ],
};

export const URL_NOTICIAS =
  "https://news.google.com/rss/search?q=%22Colo-Colo%22+when:7d&hl=es-419&gl=CL&ceid=CL:es-419";

export const ZONA_HORARIA = "America/Santiago";
