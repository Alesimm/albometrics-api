// respaldo de datos del club para cuando la fuente externa nunca ha respondido (primer arranque sin internet).
// tabla: snapshot real del campeonato nacional 2026 tomado desde espn el 2026-12-09.

const escudo = (id) => `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`;

// [equipo, sigla, id espn, pj, pg, pe, pp, gf, gc, puntos]
const FILAS = [
  ["Colo-Colo", "COL", 2688, 30, 20, 5, 5, 64, 33, 65],
  ["Universidad de Chile", "UDEC", 4139, 30, 17, 6, 7, 53, 24, 57],
  ["Universidad Católica", "CDUC", 885, 30, 17, 4, 9, 61, 41, 55],
  ["Everton CD", "EVE", 4129, 30, 12, 8, 10, 49, 39, 44],
  ["Coquimbo Unido", "COQ", 8186, 30, 13, 5, 12, 45, 40, 44],
  ["Deportes Limache", "LIM", 19195, 30, 13, 4, 13, 51, 45, 43],
  ["La Serena", "LSE", 4137, 30, 10, 12, 8, 44, 45, 42],
  ["Ñublense", "NUB", 7427, 30, 11, 9, 10, 37, 44, 42],
  ["Deportes Concepcion", "CON", 8110, 30, 11, 6, 13, 31, 36, 39],
  ["Palestino", "PAL", 4422, 30, 11, 5, 14, 40, 44, 38],
  ["Huachipato", "HUA", 4134, 30, 10, 8, 12, 37, 44, 38],
  ["O'Higgins", "OHI", 6072, 30, 10, 5, 15, 36, 46, 35],
  ["Audax Italiano", "AUD", 4138, 30, 8, 10, 12, 32, 40, 34],
  ["Cobresal", "COB", 4133, 30, 9, 6, 15, 43, 54, 33],
  ["Unión La Calera", "ULC", 10144, 30, 9, 6, 15, 28, 44, 33],
  ["Universidad de Concepción", "UDEC", 5362, 30, 7, 5, 18, 25, 57, 26],
];

export const TABLA_RESPALDO = FILAS.map(([equipo, sigla, id, pj, pg, pe, pp, gf, gc, puntos], i) => ({
  posicion: i + 1,
  equipo,
  sigla,
  escudo: escudo(id),
  pj,
  pg,
  pe,
  pp,
  gf,
  gc,
  dif: gf - gc,
  puntos,
  esColoColo: id === 2688,
}));
