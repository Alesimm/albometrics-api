// respuestas de ejemplo (recortadas) de las fuentes externas para probar sin salir a internet.

const equipo = (id, nombre, sigla) => ({
  id: String(id),
  displayName: nombre,
  abbreviation: sigla,
  logos: [{ href: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png` }],
});

const COLO_COLO = equipo(2688, "Colo Colo", "COL");

const fila = (team, rank, gp, w, t, l, gf, ga, pts) => ({
  team,
  stats: [
    { name: "rank", value: rank },
    { name: "gamesPlayed", value: gp },
    { name: "wins", value: w },
    { name: "ties", value: t },
    { name: "losses", value: l },
    { name: "pointsFor", value: gf },
    { name: "pointsAgainst", value: ga },
    { name: "pointDifferential", value: gf - ga },
    { name: "points", value: pts },
  ],
});

export const TABLA_ESPN = {
  children: [
    {
      standings: {
        entries: [
          fila(equipo(4139, "Universidad de Chile", "U. de Chile"), 2, 30, 17, 6, 7, 53, 24, 57),
          fila(COLO_COLO, 1, 30, 20, 5, 5, 64, 33, 65),
        ],
      },
    },
  ],
};

const evento = (id, fecha, rival, { local = true, completo = true, goles = [0, 0], estadio = "Estadio Monumental" } = {}) => ({
  id: String(id),
  date: fecha,
  timeValid: true,
  competitions: [
    {
      venue: { fullName: estadio, address: { city: "Santiago" } },
      status: { type: { completed: completo, state: completo ? "post" : "pre" } },
      competitors: [
        { homeAway: local ? "home" : "away", team: COLO_COLO, ...(completo ? { score: { value: goles[0] } } : {}) },
        { homeAway: local ? "away" : "home", team: rival, ...(completo ? { score: { value: goles[1] } } : {}) },
      ],
    },
  ],
});

export const RESULTADOS_ESPN = {
  events: [
    evento(9001, "2026-11-29T21:00Z", equipo(885, "Universidad Católica", "CDUC"), { goles: [3, 1] }),
    evento(9002, "2026-12-06T21:00Z", equipo(4133, "Cobresal", "COB"), { local: false, goles: [0, 1], estadio: "Estadio El Cobre" }),
  ],
};

export const FIXTURE_ESPN = {
  events: [evento(9003, "2027-01-24T23:30Z", equipo(4129, "Everton CD", "EVE"), { completo: false })],
};

const atleta = (id, nombre, dorsal, posicion, edad, altura, partidos) => ({
  id: String(id),
  displayName: nombre,
  ...(dorsal ? { jersey: String(dorsal) } : {}),
  position: { abbreviation: posicion },
  ...(edad ? { age: edad } : {}),
  ...(altura ? { height: altura } : {}),
  ...(partidos !== undefined
    ? { statistics: { splits: { categories: [{ name: "general", stats: [{ name: "appearances", value: partidos }] }] } } }
    : {}),
});

export const PLANTEL_ESPN = {
  athletes: [
    atleta(150072, "Fernando de Paul", 1, "G", 35, 72, 11), // existe en el seed con dorsal 30 -> se vincula por nombre
    atleta(100023, "Arturo Vidal", 23, "M", 39, 71, 26), // existe en el seed con el mismo dorsal
    atleta(100009, "Marcelo Correa", 9, "F", 34, 72, 19), // "Javier Correa" en el seed -> dorsal + apellido
    atleta(100019, "Maxi Romero", 19, "F", 27, 70, 25), // jugador nuevo
    atleta(100099, "Juvenil Repetido", 19, "F", 18, 69, 0), // dorsal repetido en la fuente
    atleta(100050, "Juvenil Incompleto", 50, "-", null, null), // sin posicion ni edad
  ],
};

export const RSS_NOTICIAS = `<?xml version="1.0" encoding="UTF-8"?><rss><channel>
<item><title>Colo-Colo cierra el a&#241;o como campe&#243;n &amp; prepara refuerzos - La Tercera</title><link>https://news.google.com/rss/articles/uno?oc=5</link><pubDate>Mon, 07 Dec 2026 12:05:09 GMT</pubDate><description>&lt;a href="https://x"&gt;texto&lt;/a&gt;</description><source url="https://www.latercera.com">La Tercera</source></item>
<item><title>Vidal renueva &lt;b&gt;por una temporada&lt;/b&gt; - DaleAlbo</title><link>https://news.google.com/rss/articles/dos?oc=5</link><pubDate>Tue, 08 Dec 2026 09:00:00 GMT</pubDate><source url="https://dalealbo.cl">DaleAlbo</source></item>
<item><title>Enlace inseguro - Sitio</title><link>javascript:alert(1)</link><pubDate>Tue, 08 Dec 2026 10:00:00 GMT</pubDate><source url="http://sitio">Sitio</source></item>
</channel></rss>`;

// responde segun la url pedida, como lo haria internet
export function responderFuente(url) {
  if (url.includes("/standings")) return TABLA_ESPN;
  if (url.includes("/roster")) return PLANTEL_ESPN;
  if (url.includes("news.google.com")) return RSS_NOTICIAS;
  if (url.includes("/chi.1/") && url.includes("fixture=true")) return FIXTURE_ESPN;
  if (url.includes("/chi.1/")) return RESULTADOS_ESPN;
  return { events: [] };
}
