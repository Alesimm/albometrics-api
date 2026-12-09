// fuente de noticias: rss publico de google news filtrado por "Colo-Colo" (sin api key).
// el rss se lee con expresiones regulares simples; solo se entregan titulo, fuente, fecha y enlace https.

import crypto from "node:crypto";
import { URL_NOTICIAS } from "../config/fuentesExternas.js";
import { solicitar } from "./solicitud.js";

const MAXIMO_NOTICIAS = 12;

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

// convierte entidades xml (&amp; &#39; ...) y quita cualquier etiqueta html
function textoPlano(valor = "") {
  return valor
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, codigo) => String.fromCodePoint(Number(codigo)))
    .replace(/&#x([0-9a-f]+);/gi, (_, codigo) => String.fromCodePoint(Number.parseInt(codigo, 16)))
    .replace(/&([a-z]+);/gi, (entidad, nombre) => ENTIDADES[nombre.toLowerCase()] ?? entidad)
    .replace(/<[^>]*>/g, "")
    .trim();
}

const etiqueta = (bloque, nombre) => bloque.match(new RegExp(`<${nombre}[^>]*>([\\s\\S]*?)</${nombre}>`))?.[1];

export function normalizarNoticias(xml) {
  const bloques = typeof xml === "string" ? xml.split("<item>").slice(1) : [];
  if (bloques.length === 0) throw new Error("el rss de noticias llego vacio");

  const vistas = new Set();
  const noticias = [];

  for (const bloque of bloques) {
    const fuente = textoPlano(etiqueta(bloque, "source")) || "Prensa";
    const enlace = textoPlano(etiqueta(bloque, "link"));
    const fecha = new Date(textoPlano(etiqueta(bloque, "pubDate")));
    // google news agrega " - Fuente" al final del titulo
    const titulo = textoPlano(etiqueta(bloque, "title")).replace(new RegExp(`\\s+-\\s+${fuente.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "");

    if (!titulo || !enlace.startsWith("https://") || Number.isNaN(fecha.getTime()) || vistas.has(titulo)) continue;
    vistas.add(titulo);

    noticias.push({
      id: crypto.createHash("sha1").update(enlace).digest("hex").slice(0, 12),
      titulo: titulo.slice(0, 200),
      fuente: fuente.slice(0, 60),
      fecha: fecha.toISOString(),
      enlace,
    });
  }

  return noticias.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, MAXIMO_NOTICIAS);
}

export async function cargarNoticias() {
  return normalizarNoticias(await solicitar("noticias", URL_NOTICIAS, "texto"));
}
